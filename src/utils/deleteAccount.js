// Account deletion helpers.
//
// Kept out of the page component so the confirmation gate and the browser
// clean-up can be tested without a browser.
//
// Two rules matter here:
//
//   1. The button gate is strict: the typed email must equal the account
//      email (trimmed, case-insensitive) AND the password must be present.
//   2. Browser records are cleared ONLY after the server confirms the
//      delete. A failure leaves everything as it was, so the user stays
//      signed in and can try again.

import { USER_KEY, LEGACY_TOKEN_KEYS } from './sessionKeys.js'

// localStorage keys the app writes that belong to the person.
export const ACCOUNT_LOCAL_KEYS = [
  USER_KEY,
  'klientbond_user',
  'rayern_visitor_id',
  'rayern_visitor_beacon_day',
  'rayern_consent',
]

// Keys older builds wrote. One list, shared with the session cleanup.
export const LEGACY_LOCAL_KEYS = LEGACY_TOKEN_KEYS

// sessionStorage keys the app writes.
export const ACCOUNT_SESSION_KEYS = [
  'rayern_signup_intent_sent',
  'rayern:error-report-count',
]

// PWA cache names are prefixed with the app's cache version.
const CACHE_PREFIX = 'rayern-'

export function normalizeEmail(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
}

/**
 * True only when the user typed their own account email and their current
 * password. Everything else keeps the delete button disabled.
 */
export function isDeleteConfirmationValid({
  typedEmail,
  accountEmail,
  password,
}) {
  const expected = normalizeEmail(accountEmail)

  if (!expected) return false
  if (normalizeEmail(typedEmail) !== expected) return false
  if (typeof password !== 'string') return false

  return password.length > 0
}

function safeRemove(storage, key) {
  try {
    storage?.removeItem(key)
  } catch {
    // Storage unavailable (private mode). Nothing to clear.
  }
}

/**
 * Removes every browser record the app set for this person: the stored
 * profile, visitor id, attribution and beacon keys, the legacy token keys,
 * the app's sessionStorage keys and the service worker caches.
 *
 * Never throws: a storage refusal must not block the sign-out.
 */
export async function clearAccountBrowserData({
  storage,
  session,
  cacheStorage,
} = {}) {
  const local =
    storage ?? (typeof localStorage !== 'undefined' ? localStorage : null)
  const sessionStore =
    session ?? (typeof sessionStorage !== 'undefined' ? sessionStorage : null)
  const cachesApi =
    cacheStorage ?? (typeof caches !== 'undefined' ? caches : null)

  for (const key of [...ACCOUNT_LOCAL_KEYS, ...LEGACY_LOCAL_KEYS]) {
    safeRemove(local, key)
  }

  for (const key of ACCOUNT_SESSION_KEYS) {
    safeRemove(sessionStore, key)
  }

  // Catch any other key this app wrote under its own prefix.
  try {
    const keys = []

    for (let index = 0; index < local.length; index += 1) {
      keys.push(local.key(index))
    }

    for (const key of keys) {
      if (key && key.startsWith('rayern')) {
        safeRemove(local, key)
      }
    }
  } catch {
    // Storage shape unavailable — the explicit keys above already ran.
  }

  try {
    const cacheNames = cachesApi?.keys ? await cachesApi.keys() : []

    for (const name of cacheNames) {
      if (String(name).startsWith(CACHE_PREFIX)) {
        await cachesApi.delete(name)
      }
    }
  } catch {
    // Cache API unavailable — nothing to clear.
  }
}

/**
 * Runs the confirmation gate, calls the API, then clears the browser.
 *
 * Returns { ok: true } only after the server accepted the delete and the
 * records were cleared. On failure the browser records are untouched and
 * the server's message is returned.
 */
export async function runAccountDeletion({
  typedEmail,
  accountEmail,
  password,
  requestDelete,
  clearData,
}) {
  if (!isDeleteConfirmationValid({ typedEmail, accountEmail, password })) {
    return {
      ok: false,
      error: 'Type your account email and current password to confirm.',
    }
  }

  try {
    await requestDelete({
      email: normalizeEmail(accountEmail),
      password,
    })
  } catch (error) {
    return {
      ok: false,
      error:
        error?.message || 'Your account could not be deleted. Please try again.',
    }
  }

  await clearData()

  return { ok: true, error: null }
}
