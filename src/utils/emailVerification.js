// Email verification grace period, counted from the account creation
// date the API holds. Plain code constant on purpose: this is a product
// rule, not a deployment value. Must match the server.
export const EMAIL_VERIFICATION_GRACE_DAYS = 30

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Days left to verify, or null when the API did not send a usable
 * creation date. Day 0 returns the full grace period; day 29 returns 1;
 * day 30 returns 0, which means verification is required.
 */
export function emailVerificationDaysLeft(createdAt, now = Date.now()) {
  const created = new Date(createdAt).getTime()

  if (!Number.isFinite(created)) {
    return null
  }

  const elapsedDays = Math.floor(
    Math.max(0, now - created) / DAY_MS,
  )

  return Math.max(0, EMAIL_VERIFICATION_GRACE_DAYS - elapsedDays)
}

export function isEmailVerificationExpired(createdAt, now = Date.now()) {
  return emailVerificationDaysLeft(createdAt, now) === 0
}
