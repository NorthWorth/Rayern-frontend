/**
 * Account deletion: the confirmation gate and the browser clean-up.
 *
 * The gate is the only thing between one click and an irreversible delete,
 * so it is pinned here: the button stays disabled until the typed email
 * matches the account email AND a password is present.
 *
 * The clean-up must run only after the server confirms. A failure has to
 * leave every record in place, because the user is still signed in.
 *
 * Run: node scripts/deleteAccount.test.mjs
 */
import assert from 'node:assert/strict'

const {
  ACCOUNT_LOCAL_KEYS,
  ACCOUNT_SESSION_KEYS,
  clearAccountBrowserData,
  isDeleteConfirmationValid,
  runAccountDeletion,
} = await import('../src/utils/deleteAccount.js')

let passed = 0
const failures = []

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

class FakeStorage {
  constructor(entries = {}) {
    this.entries = new Map(Object.entries(entries))
  }

  get length() {
    return this.entries.size
  }

  key(index) {
    return [...this.entries.keys()][index] ?? null
  }

  getItem(key) {
    return this.entries.has(key) ? this.entries.get(key) : null
  }

  setItem(key, value) {
    this.entries.set(key, String(value))
  }

  removeItem(key) {
    this.entries.delete(key)
  }

  keys() {
    return [...this.entries.keys()].sort()
  }
}

function makeCaches(names) {
  const store = new Map(names.map((name) => [name, true]))

  return {
    store,
    async keys() {
      return [...store.keys()]
    },
    async delete(name) {
      return store.delete(name)
    },
  }
}

function seededBrowser() {
  const storage = new FakeStorage({
    rayern_user: JSON.stringify({
      id: '1',
      email: 'owner@example.com',
      firstName: 'Owner',
    }),
    klientbond_user: JSON.stringify({ id: '1' }),
    rayern_visitor_id: 'visitorid123456',
    rayern_attribution: JSON.stringify({ visitorId: 'visitorid123456' }),
    rayern_visitor_beacon_day: '2026-12-10',
    rayern_access_token: 'legacy',
    rayern_refresh_token: 'legacy',
    klientbond_access_token: 'legacy',
    klientbond_refresh_token: 'legacy',
    'unrelated-key': 'keep me',
  })

  const session = new FakeStorage({
    rayern_signup_intent_sent: '1',
    'rayern:error-report-count': '3',
    'unrelated-session-key': 'keep me',
  })

  const caches = makeCaches(['rayern-v5-shell', 'rayern-v5-assets', 'other-app'])

  return { storage, session, caches }
}

const ACCOUNT_EMAIL = 'owner@example.com'

console.log('== Confirmation gate ==')

await check('disabled with no email and no password', () => {
  assert.equal(
    isDeleteConfirmationValid({
      typedEmail: '',
      accountEmail: ACCOUNT_EMAIL,
      password: '',
    }),
    false,
  )
})

await check('disabled when the email does not match', () => {
  assert.equal(
    isDeleteConfirmationValid({
      typedEmail: 'someone@example.com',
      accountEmail: ACCOUNT_EMAIL,
      password: 'correct-password-123',
    }),
    false,
  )
})

await check('disabled when the email is right but the password is empty', () => {
  assert.equal(
    isDeleteConfirmationValid({
      typedEmail: ACCOUNT_EMAIL,
      accountEmail: ACCOUNT_EMAIL,
      password: '',
    }),
    false,
  )
})

await check('disabled when the account email is unknown', () => {
  assert.equal(
    isDeleteConfirmationValid({
      typedEmail: ACCOUNT_EMAIL,
      accountEmail: null,
      password: 'correct-password-123',
    }),
    false,
  )
})

await check('enabled when the email and password both match', () => {
  assert.equal(
    isDeleteConfirmationValid({
      typedEmail: ACCOUNT_EMAIL,
      accountEmail: ACCOUNT_EMAIL,
      password: 'correct-password-123',
    }),
    true,
  )

  // Typing the address with different case or spacing still matches.
  assert.equal(
    isDeleteConfirmationValid({
      typedEmail: '  Owner@Example.com ',
      accountEmail: ACCOUNT_EMAIL,
      password: 'x',
    }),
    true,
  )
})

console.log('\n== Browser clean-up ==')

await check('clears every record the app set, and nothing else', async () => {
  const { storage, session, caches } = seededBrowser()

  await clearAccountBrowserData({ storage, session, cacheStorage: caches })

  for (const key of ACCOUNT_LOCAL_KEYS) {
    assert.equal(storage.getItem(key), null, `localStorage ${key}`)
  }

  for (const key of ACCOUNT_SESSION_KEYS) {
    assert.equal(session.getItem(key), null, `sessionStorage ${key}`)
  }

  assert.equal(storage.getItem('rayern_access_token'), null)
  assert.equal(storage.getItem('klientbond_refresh_token'), null)

  assert.deepEqual([...caches.store.keys()], ['other-app'])

  // Records the app never wrote are left alone.
  assert.equal(storage.getItem('unrelated-key'), 'keep me')
  assert.equal(session.getItem('unrelated-session-key'), 'keep me')
})

console.log('\n== Deleting ==')

await check('a successful delete clears the records', async () => {
  const { storage, session, caches } = seededBrowser()
  const calls = []

  const result = await runAccountDeletion({
    typedEmail: ACCOUNT_EMAIL,
    accountEmail: ACCOUNT_EMAIL,
    password: 'correct-password-123',
    requestDelete: async (payload) => {
      calls.push(payload)
    },
    clearData: () => clearAccountBrowserData({ storage, session, cacheStorage: caches }),
  })

  assert.equal(result.ok, true)
  assert.equal(result.error, null)
  assert.deepEqual(calls, [
    { email: ACCOUNT_EMAIL, password: 'correct-password-123' },
  ])

  assert.equal(storage.getItem('rayern_user'), null)
  assert.equal(storage.getItem('rayern_visitor_id'), null)
  assert.deepEqual([...caches.store.keys()], ['other-app'])
})

await check('a failed delete keeps the user signed in and clears nothing', async () => {
  const { storage, session, caches } = seededBrowser()
  let cleared = false

  const result = await runAccountDeletion({
    typedEmail: ACCOUNT_EMAIL,
    accountEmail: ACCOUNT_EMAIL,
    password: 'wrong-password',
    requestDelete: async () => {
      const error = new Error('Current password is incorrect')
      error.status = 401
      error.code = 'INVALID_CURRENT_PASSWORD'
      throw error
    },
    clearData: () => {
      cleared = true
    },
  })

  assert.equal(result.ok, false)
  assert.equal(result.error, 'Current password is incorrect')
  assert.equal(cleared, false, 'nothing may be cleared on failure')

  // The session records are still there: the user stays signed in.
  assert.ok(storage.getItem('rayern_user'))
  assert.ok(storage.getItem('rayern_visitor_id'))
  assert.equal(session.getItem('rayern:error-report-count'), '3')
  assert.deepEqual([...caches.store.keys()].sort(), [
    'other-app',
    'rayern-v5-assets',
    'rayern-v5-shell',
  ])
})

await check('an invalid confirmation never calls the API', async () => {
  let called = false

  const result = await runAccountDeletion({
    typedEmail: 'wrong@example.com',
    accountEmail: ACCOUNT_EMAIL,
    password: 'correct-password-123',
    requestDelete: async () => {
      called = true
    },
    clearData: async () => {
      throw new Error('clearData must not run')
    },
  })

  assert.equal(result.ok, false)
  assert.equal(called, false)
  assert.match(result.error, /Type your account email/)
})

console.log(`\nDelete account: ${passed} passed, ${failures.length} failed`)

if (failures.length > 0) {
  for (const failure of failures) {
    console.error(` - ${failure}`)
  }

  process.exitCode = 1
}
