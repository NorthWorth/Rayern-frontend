// Session storage keys.
//
// Bearer tokens are NOT stored in localStorage any more. The refresh
// token lives in an httpOnly cookie set by the API; the access token
// lives in memory in apiClient.js. What remains here:
//
//   * USER_KEY   non-secret display profile for fast first paint
//   * the one-time cleanup of tokens written by older versions
//   * the cross-tab session-expired event name

export const USER_KEY = 'rayern_user'

export const SESSION_EXPIRED_EVENT = 'rayern:session-expired'

// The API answered 403 EMAIL_VERIFICATION_REQUIRED: the grace period is
// over, so the reminder becomes a mandatory verification modal.
export const EMAIL_VERIFICATION_REQUIRED_EVENT =
  'rayern:email-verification-required'

// Token keys written by earlier versions (Rayern and the pre-rebrand
// KlientBond names). They are removed on load; the value is never read.
export const LEGACY_TOKEN_KEYS = [
  'rayern_access_token',
  'rayern_refresh_token',
  'klientbond_access_token',
  'klientbond_refresh_token',
]

const LEGACY_USER_KEYS = {
  klientbond_user: USER_KEY,
}

export function clearStoredTokens() {
  if (typeof localStorage === 'undefined') {
    return
  }

  for (const key of LEGACY_TOKEN_KEYS) {
    localStorage.removeItem(key)
  }
}

// Removes any token left by an older build and copies the legacy user
// profile forward. Safe to run on every load.
export function migrateLegacySessionKeys() {
  if (typeof localStorage === 'undefined') {
    return
  }

  clearStoredTokens()

  Object.entries(LEGACY_USER_KEYS).forEach(
    ([legacyKey, currentKey]) => {
      const legacyValue = localStorage.getItem(legacyKey)

      if (legacyValue === null) {
        return
      }

      if (localStorage.getItem(currentKey) === null) {
        localStorage.setItem(currentKey, legacyValue)
      }

      localStorage.removeItem(legacyKey)
    },
  )
}
