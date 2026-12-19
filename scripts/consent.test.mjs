/**
 * Cookie and tracking consent.
 *
 * These checks pin the rules the feature exists for:
 *   * nothing optional runs before a choice and nothing optional runs
 *     after a rejection;
 *   * Accept all turns analytics on;
 *   * the choice survives a reload;
 *   * withdrawing later turns it off and clears its stored data;
 *   * no referral source, UTM value or landing path is ever recorded;
 *   * a rejection blocks optional error reports but never touches
 *     the session cookie;
 *   * the signup question "How did you hear about Rayern?" still
 *     appears and is still submitted unchanged.
 *
 * Run: node scripts/consent.test.mjs
 */
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'

const consent = await import('../src/utils/consent.js')
const measurement = await import('../src/utils/visitorMeasurement.js')

const API = 'https://rayern-backend.onrender.com'
const VISIT_URL = `${API}/api/v1/visitors/visit`
const SIGNUP_URL = `${API}/api/v1/auth/signup-intent`
const ERRORS_URL = `${API}/api/v1/telemetry/client-errors`

let passed = 0
const failures = []

function makeStorage(entries = {}) {
  const map = new Map(Object.entries(entries))

  return {
    map,
    get length() {
      return map.size
    },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      map.set(key, String(value))
    },
    removeItem: (key) => {
      map.delete(key)
    },
  }
}

// Browser-shaped environment with a recording fetch. The location and
// the referrer deliberately carry campaign and referral evidence, so
// any leak of them into storage or into a beacon would show up.
function installEnv({ stored = {} } = {}) {
  const storage = makeStorage(stored)
  const session = makeStorage()
  const calls = []
  const cookieJar = { value: 'rayern_refresh=refresh-token-value' }

  globalThis.localStorage = storage
  globalThis.sessionStorage = session
  globalThis.location = {
    search: '?utm_source=newsletter&utm_medium=email&utm_campaign=launch',
    pathname: '/login',
  }
  globalThis.document = {
    referrer: 'https://example.com/page?secret=1',
    get cookie() {
      return cookieJar.value
    },
    set cookie(value) {
      cookieJar.value = value
    },
  }
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init })

    return { ok: true, status: 202 }
  }

  return { storage, session, calls, cookieJar }
}

function consentRecord({ analytics, version = consent.CONSENT_POLICY_VERSION }) {
  return JSON.stringify({
    version,
    choice: analytics ? 'all' : 'rejected',
    analytics,
    decidedAt: '2026-12-12T10:00:00.000Z',
  })
}

function beacons(calls) {
  return calls.filter(
    (call) => call.url === VISIT_URL || call.url === SIGNUP_URL,
  )
}

// There is no attribution record: not in storage, not in a beacon.
function assertNoAttribution({ storage, calls }) {
  assert.equal(storage.getItem('rayern_attribution'), null)

  for (const call of beacons(calls)) {
    const body = JSON.parse(call.init.body)

    assert.deepEqual(
      Object.keys(body).sort(),
      ['surface', 'visitorId'],
      'a beacon carries only the visitor id and the surface',
    )
  }
}

async function check(label, fn) {
  try {
    await fn()
    passed += 1
    console.log(`  ok   ${label}`)
  } catch (error) {
    failures.push(`${label}: ${error.message}`)
    console.log(`  FAIL ${label}\n       ${error.message}`)
  }
}

console.log('== No choice yet ==')

await check('no optional storage is written and no beacon is sent', async () => {
  const env = installEnv()

  measurement.getVisitorId()
  measurement.getRegistrationVisitorId()
  measurement.recordVisit()
  measurement.recordVisit('landing')
  await measurement.recordSignupIntent()

  assert.equal(beacons(env.calls).length, 0, 'no beacon before a choice')
  assert.equal(env.storage.getItem('rayern_visitor_id'), null)
  assert.equal(env.storage.getItem('rayern_visitor_beacon_day'), null)
  assert.equal(env.session.getItem('rayern_signup_intent_sent'), null)
  assert.equal(consent.readConsent(env.storage), null)
  assertNoAttribution(env)
})

await check('the registration sends no visitor id without a choice', () => {
  installEnv()

  assert.equal(measurement.getRegistrationVisitorId(), null)
})

console.log('\n== Rejection ==')

await check('a rejection leaves every optional path off', async () => {
  const env = installEnv()

  consent.saveConsent({ analytics: false })

  measurement.recordVisit()
  await measurement.recordSignupIntent()

  assert.equal(beacons(env.calls).length, 0)
  assert.equal(measurement.getRegistrationVisitorId(), null)
  assertNoAttribution(env)
})

await check('rejecting clears data written under an earlier choice', () => {
  const { storage, session } = installEnv({
    stored: {
      rayern_consent: consentRecord({ analytics: true }),
      rayern_visitor_id: 'visitorid123456',
      rayern_attribution: JSON.stringify({
        source: 'newsletter',
        referrerHost: 'example.com',
      }),
      rayern_visitor_beacon_day: '2026-12-12',
    },
  })

  session.setItem('rayern_signup_intent_sent', '1')

  consent.saveConsent({ analytics: false }, { storage, session })

  assert.equal(storage.getItem('rayern_visitor_id'), null)
  assert.equal(storage.getItem('rayern_visitor_beacon_day'), null)
  assert.equal(session.getItem('rayern_signup_intent_sent'), null)

  // The removed marketing record is gone too.
  assert.equal(storage.getItem('rayern_attribution'), null)
})

console.log('\n== Accept all ==')

await check('accepting turns the visit and signup measurement on', async () => {
  const env = installEnv()

  consent.saveConsent({ analytics: true })

  await measurement.recordVisit()
  await measurement.recordSignupIntent()

  assert.equal(consent.hasConsent('analytics', env.storage), true)
  assert.ok(env.storage.getItem('rayern_visitor_id'), 'visitor id stored')
  assert.ok(env.storage.getItem('rayern_visitor_beacon_day'), 'day marked')
  assert.equal(env.session.getItem('rayern_signup_intent_sent'), '1')

  assert.equal(
    env.calls.filter((call) => call.url === VISIT_URL).length,
    1,
    'one visit beacon',
  )
  assert.equal(
    env.calls.filter((call) => call.url === SIGNUP_URL).length,
    1,
    'one signup-intent beacon',
  )
  assertNoAttribution(env)

  const visitorId = measurement.getRegistrationVisitorId()

  assert.match(visitorId, /^[A-Za-z0-9_-]{8,64}$/)
  assert.equal(visitorId, env.storage.getItem('rayern_visitor_id'))
})

await check('no UTM, referrer or landing path survives anywhere', async () => {
  const env = installEnv()

  consent.saveConsent({ analytics: true })
  await measurement.recordVisit('landing')

  const stored = [...env.storage.map.values()].join(' ')

  for (const leak of [
    'newsletter',
    'email',
    'launch',
    'example.com',
    '/login',
    'referrer',
    'campaign',
  ]) {
    assert.equal(
      stored.includes(leak),
      false,
      `"${leak}" must not be stored`,
    )
  }

  assertNoAttribution(env)
})

await check('the old marketing record is not read when analytics is on', async () => {
  const env = installEnv({
    stored: {
      rayern_consent: consentRecord({ analytics: true }),
      rayern_attribution: JSON.stringify({
        source: 'newsletter',
        referrerHost: 'example.com',
        landingPath: '/login',
      }),
    },
  })

  await measurement.recordVisit()

  const body = JSON.parse(
    env.calls.find((call) => call.url === VISIT_URL).init.body,
  )

  assert.deepEqual(Object.keys(body).sort(), ['surface', 'visitorId'])
  assert.equal(JSON.stringify(body).includes('example.com'), false)
})

console.log('\n== The choice survives a reload ==')

await check('a fresh load reads the stored choice', async () => {
  const { storage } = installEnv()

  consent.saveConsent({ analytics: true })

  const reloaded = await import('../src/utils/consent.js?reload=1')
  const record = reloaded.readConsent(storage)

  assert.ok(record, 'the choice is still there')
  assert.equal(record.analytics, true)
  assert.equal(record.choice, 'all')
  assert.equal(record.version, reloaded.CONSENT_POLICY_VERSION)
  assert.equal(record.decidedAt, new Date(record.decidedAt).toISOString())
})

await check('a record from the old marketing policy asks again', () => {
  const { storage } = installEnv({
    stored: {
      rayern_consent: JSON.stringify({
        version: 1,
        choice: 'all',
        analytics: true,
        marketing: true,
        decidedAt: '2026-12-12T10:00:00.000Z',
      }),
    },
  })

  assert.equal(consent.readConsent(storage), null)
  assert.equal(consent.hasConsent('analytics', storage), false)
})

await check('a broken record counts as no choice', () => {
  const { storage } = installEnv({
    stored: { rayern_consent: '{not json' },
  })

  assert.equal(consent.readConsent(storage), null)
  assert.equal(consent.hasConsent('analytics', storage), false)
})

console.log('\n== Withdrawing later ==')

await check('withdrawing turns analytics off and stops the beacons', async () => {
  const env = installEnv()

  consent.saveConsent({ analytics: true })
  await measurement.recordVisit()

  assert.equal(beacons(env.calls).length, 1)

  const record = consent.withdrawConsent()

  assert.equal(record.choice, 'rejected')
  assert.equal(record.analytics, false)
  assert.equal(consent.hasConsent('analytics', env.storage), false)
  assert.equal(env.storage.getItem('rayern_visitor_id'), null)

  // Nothing optional may run after the withdrawal.
  await measurement.recordVisit()
  await measurement.recordSignupIntent()

  assert.equal(beacons(env.calls).length, 1, 'no beacon after withdrawal')
  assert.equal(measurement.getRegistrationVisitorId(), null)
})

console.log('\n== Auth and error reporting with analytics rejected ==')

await check('the refresh cookie is never touched', () => {
  const { cookieJar, storage, session } = installEnv()

  consent.saveConsent({ analytics: false }, { storage, session })
  consent.withdrawConsent({ storage, session })

  assert.equal(cookieJar.value, 'rayern_refresh=refresh-token-value')
})

await check('a previous session profile is kept', () => {
  const { storage } = installEnv({
    stored: {
      rayern_user: JSON.stringify({ id: '1', email: 'owner@example.com' }),
    },
  })

  consent.saveConsent({ analytics: false })

  assert.ok(storage.getItem('rayern_user'))
  assert.ok(storage.getItem('rayern_consent'))
})

await check('error reports wait for analytics consent', async () => {
  const { calls } = installEnv()

  consent.saveConsent({ analytics: false })

  const reporter = await import('../src/utils/errorReporter.js')

  reporter.reportApiFailure({
    kind: 'api_error',
    endpoint: '/clients',
    method: 'GET',
    status: 500,
    message: 'Something went wrong',
  })

  assert.equal(
    calls.filter((call) => call.url === ERRORS_URL).length,
    0,
    'no error report before analytics consent',
  )

  consent.saveConsent({ analytics: true })

  reporter.reportApiFailure({
    kind: 'api_error',
    endpoint: '/clients',
    method: 'GET',
    status: 500,
    message: 'Something went wrong',
  })

  assert.equal(
    calls.filter((call) => call.url === ERRORS_URL).length,
    1,
    'error reporting works after analytics consent',
  )
})

console.log('\n== The signup question is unchanged ==')

await check('the question, its options and its submission are intact', async () => {
  const page = await readFile(
    new URL('../src/pages/signupPage/signupPage.jsx', import.meta.url),
    'utf8',
  )
  const auth = await readFile(
    new URL('../src/context/authContext.jsx', import.meta.url),
    'utf8',
  )

  assert.match(page, /How did you hear about Rayern\?/)
  assert.match(page, /id="referralSource"/)

  for (const option of [
    ['', 'Prefer not to say'],
    ['x', 'X (Twitter)'],
    ['whatsapp', 'WhatsApp'],
    ['facebook', 'Facebook'],
    ['instagram', 'Instagram'],
    ['linkedin', 'LinkedIn'],
    ['search', 'Search engine'],
    ['friend_colleague', 'A friend or colleague'],
    ['newsletter', 'Newsletter'],
    ['other', 'Other'],
  ]) {
    assert.equal(
      page.includes(`<option value="${option[0]}">${option[1]}</option>`),
      true,
      `option ${option[0] || '(empty)'}`,
    )
  }

  // The answer is still sent with the registration, unchanged.
  assert.equal(
    page.includes(
      '...(form.referralSource ? { referralSource: form.referralSource } : {})',
    ),
    true,
  )
  assert.equal(
    auth.includes('...(referralSource ? { referralSource } : {})'),
    true,
  )

  // The old automatic attribution is gone from both files.
  assert.equal(page.includes('attribution'), false)
  assert.equal(auth.includes('attribution'), false)
})

console.log(`\nConsent: ${passed} passed, ${failures.length} failed`)

if (failures.length > 0) {
  for (const failure of failures) {
    console.error(` - ${failure}`)
  }

  process.exitCode = 1
}
