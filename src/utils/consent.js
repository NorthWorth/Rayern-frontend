// Cookie and tracking consent.
//
// One record holds the choice: whether analytics is on, when the choice
// was made, and the policy version it was made against. A single version
// constant (CONSENT_POLICY_VERSION) makes the next policy change ask
// everyone again: a stored record written against an older version
// counts as "no choice yet".
//
// Necessary storage is never gated here. The refresh cookie
// (rayern_refresh), the stored display profile (rayern_user) and the
// PWA cache keep the app working.
//
// Optional storage, owned by the analytics purpose: the random visitor
// id, the once-a-day beacon marker, the once-a-session signup-intent
// marker and the error-report session counter. The visitor id only
// exists so a visit can be counted and so a later signup can be joined
// to it; it carries no referral source, no campaign tag and no landing
// path.

export const CONSENT_STORAGE_KEY = 'rayern_consent'

// Bump this when the policy, the purposes or the categories change. The
// banner asks again on the next load.
export const CONSENT_POLICY_VERSION = 2

export const ANALYTICS_LOCAL_KEYS = [
  'rayern_visitor_id',
  'rayern_visitor_beacon_day',
]

export const ANALYTICS_SESSION_KEYS = [
  'rayern_signup_intent_sent',
  'rayern:error-report-count',
]

// Keys older builds wrote for the removed marketing-attribution purpose.
// They are deleted whenever a choice is saved, so no leftover record of
// how a visitor arrived stays in the browser.
export const LEGACY_LOCAL_KEYS = ['rayern_attribution']

function resolveStorage() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

function resolveSession() {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

function read(storage, key) {
  try {
    return storage?.getItem(key) ?? null
  } catch {
    return null
  }
}

function write(storage, key, value) {
  try {
    storage?.setItem(key, value)
    return true
  } catch {
    return false
  }
}

function remove(storage, key) {
  try {
    storage?.removeItem(key)
  } catch {
    // Storage refused (private mode). Nothing to remove.
  }
}

/**
 * The stored choice, or null when there is no usable choice: nothing
 * stored, unreadable JSON, missing fields, or a record from an older
 * policy version.
 */
export function readConsent(storage = resolveStorage()) {
  const raw = read(storage, CONSENT_STORAGE_KEY)

  if (!raw) return null

  let parsed

  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }

  if (!parsed || typeof parsed !== 'object') return null
  if (parsed.version !== CONSENT_POLICY_VERSION) return null
  if (typeof parsed.analytics !== 'boolean') return null
  if (typeof parsed.decidedAt !== 'string' || parsed.decidedAt === '') {
    return null
  }

  return {
    version: parsed.version,
    choice: parsed.analytics ? 'all' : 'rejected',
    analytics: parsed.analytics,
    decidedAt: parsed.decidedAt,
  }
}

/** True only when analytics is on under a current choice. */
export function hasConsent(purpose, storage = resolveStorage()) {
  const record = readConsent(storage)

  return Boolean(record && purpose === 'analytics' && record.analytics)
}

/**
 * Removes the stored data of the optional purpose when it is not on, and
 * always removes the legacy marketing-attribution keys. Called on every
 * save, so rejecting or withdrawing also clears what was written before.
 */
export function forgetUnconsentedStorage(
  { analytics = false } = {},
  { storage = resolveStorage(), session = resolveSession() } = {},
) {
  for (const key of LEGACY_LOCAL_KEYS) remove(storage, key)

  if (!analytics) {
    for (const key of ANALYTICS_LOCAL_KEYS) remove(storage, key)
    for (const key of ANALYTICS_SESSION_KEYS) remove(session, key)
  }
}

/**
 * Saves the choice: what was chosen, the time and the policy version.
 * Also forgets the stored data of analytics when it is off. Returns the
 * record that was written.
 */
export function saveConsent(
  { analytics = false } = {},
  {
    storage = resolveStorage(),
    session = resolveSession(),
    now = new Date(),
  } = {},
) {
  const grantedAnalytics = analytics === true

  const record = {
    version: CONSENT_POLICY_VERSION,
    choice: grantedAnalytics ? 'all' : 'rejected',
    analytics: grantedAnalytics,
    decidedAt:
      now instanceof Date ? now.toISOString() : String(now),
  }

  forgetUnconsentedStorage(record, { storage, session })
  write(storage, CONSENT_STORAGE_KEY, JSON.stringify(record))

  return record
}

/** Withdraws analytics and clears its stored data. */
export function withdrawConsent(options = {}) {
  return saveConsent({ analytics: false }, options)
}
