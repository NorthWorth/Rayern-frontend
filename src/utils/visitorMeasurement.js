// First-party visitor measurement.
//
// One random visitor id per browser, created only with analytics consent.
// It counts one visit per UTC day and joins the visitor to a later
// signup, so the admin dashboard can report visits → signups.
//
// Nothing here collects where a visitor came from: no UTM values, no
// referrer hostname, no landing path. The signup form asks the user
// "How did you hear about Rayern?" and that answer is sent on its own.
//
// Two beacons leave this module, both first-party and anonymous:
//   recordVisit()        POST /visitors/visit  — once per UTC day,
//                        surface "app" (the landing page sends its own
//                        beacon with surface "landing");
//   recordSignupIntent() POST /auth/signup-intent — once per session.
// Both send the visitor id and the surface only. Neither may ever block
// or surface to the user, and neither runs without analytics consent.

import { hasConsent } from './consent.js'

const VISITOR_ID_KEY = 'rayern_visitor_id'
const SIGNUP_INTENT_KEY = 'rayern_signup_intent_sent'

// Day bucket for the once-per-day app visit beacon. Keyed on the UTC
// day, matching the server's visitor-day rows, so "already sent" here
// and "one row per visitor/day" there agree across time zones.
const VISIT_BEACON_DAY_KEY = 'rayern_visitor_beacon_day'

// Same pattern the server accepts: [A-Za-z0-9_-]{8,64}.
const VALID_VISITOR_ID = /^[A-Za-z0-9_-]{8,64}$/

function safeGet(storage, key) {
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(storage, key, value) {
  try {
    storage.setItem(key, value)
  } catch {
    // Storage unavailable — the session simply behaves as unknown.
  }
}

// VITE_API_URL is inlined by Vite at build time. It is read inside a
// try so the literal `import.meta.env.VITE_API_URL` still gets
// replaced during the build, while importing this module outside Vite
// (a plain Node test) throws here instead of at module load and falls
// back to the documented default.
function resolveApiBase() {
  try {
    const configured = import.meta.env.VITE_API_URL

    if (configured) return configured
  } catch {
    // Not bundled by Vite — use the default base below.
  }

  return 'https://rayern-backend.onrender.com'
}

// UTC day bucket (YYYY-MM-DD), identical to the server's visitor day.
function currentUtcDay() {
  return new Date().toISOString().slice(0, 10)
}

function randomVisitorId() {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID().replace(/-/g, '')
    }
  } catch {
    // Fall through to the entropy fallback.
  }

  const random = Math.random().toString(36).slice(2)
  const time = Date.now().toString(36)

  return `v${time}${random}`.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32)
}

/**
 * Stable anonymous visitor id for this origin. A `vid` URL parameter
 * (appended by the landing page when it links here) takes precedence,
 * so the same visitor joins across origins.
 *
 * Returns null and writes nothing without analytics consent: the id
 * exists only to count a visit or to join a signup.
 */
export function getVisitorId() {
  if (!hasConsent('analytics')) return null

  const fromUrl =
    typeof location !== 'undefined'
      ? new URLSearchParams(location.search).get('vid')
      : null

  if (fromUrl && VALID_VISITOR_ID.test(fromUrl)) {
    safeSet(localStorage, VISITOR_ID_KEY, fromUrl)
    return fromUrl
  }

  const existing = safeGet(localStorage, VISITOR_ID_KEY)

  if (existing && VALID_VISITOR_ID.test(existing)) {
    return existing
  }

  const created = randomVisitorId()

  safeSet(localStorage, VISITOR_ID_KEY, created)

  return created
}

/**
 * The visitor id sent with /auth/register, or null. This is the funnel
 * join: the server stamps this visitor's open rows as converted. It is
 * the only field sent — no source, no campaign, no referrer, no path.
 */
export function getRegistrationVisitorId() {
  if (!hasConsent('analytics')) return null

  const visitorId = getVisitorId()

  if (!visitorId || !VALID_VISITOR_ID.test(visitorId)) return null

  return visitorId
}

/**
 * Body both beacons POST. Returns null when analytics is off or no
 * usable visitor id exists — callers must not send a payload the
 * server is known to reject.
 */
function beaconBody(surface) {
  if (!hasConsent('analytics')) return null

  const visitorId = getVisitorId()

  if (!visitorId) return null

  return { visitorId, surface }
}

/**
 * POST /auth/signup-intent — records that the signup page was reached
 * (funnel step). Once per browser session, fire-and-forget, never
 * throws, never blocks navigation.
 */
export async function recordSignupIntent() {
  try {
    if (!hasConsent('analytics')) return

    if (typeof sessionStorage === 'undefined') return

    if (safeGet(sessionStorage, SIGNUP_INTENT_KEY)) return

    safeSet(sessionStorage, SIGNUP_INTENT_KEY, '1')

    const body = beaconBody('app')

    if (!body) return

    fetch(`${resolveApiBase()}/api/v1/auth/signup-intent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: true,
      credentials: 'omit',
      mode: 'cors',
    }).catch(() => {
      // Funnel instrumentation must never surface to the user.
    })
  } catch {
    // Same contract: swallow.
  }
}

/**
 * POST /visitors/visit — page-visit beacon for a first-party surface.
 *
 * `surface` selects which first-party surface sent the beacon:
 *   "landing" — the Rayern app landing page (client/src/pages/LandingPage)
 *   "app"     — the Rayern SPA (default)
 *
 * The two surfaces share one visitor-day row per visitor per UTC day, so
 * a landing→app transition on the same day does not double-count the
 * visit — but the FIRST beacon of the day wins the surface label.
 *
 * Contract:
 *   * at most ONE attempt per browser per UTC day — the server stores
 *     one visitor-day row, so a per-load send would be pure noise;
 *   * the day key is written ONLY after the server accepts the beacon
 *     (2xx). A network error, a 429 from the analytics limiter or a
 *     5xx therefore retries on the next page load instead of losing
 *     the day silently;
 *   * fire-and-forget: never throws, never blocks rendering.
 */
export async function recordVisit(surface = 'app') {
  try {
    if (!hasConsent('analytics')) return

    if (typeof localStorage === 'undefined') return

    const today = currentUtcDay()

    if (safeGet(localStorage, VISIT_BEACON_DAY_KEY) === today) return

    const body = beaconBody(surface)

    // visitorId is required by the server, so never send a payload that
    // is guaranteed to be rejected.
    if (!body) return

    const response = await fetch(`${resolveApiBase()}/api/v1/visitors/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: true,
      credentials: 'omit',
      mode: 'cors',
    })

    if (response.ok) {
      safeSet(localStorage, VISIT_BEACON_DAY_KEY, today)
    }
  } catch {
    // Instrumentation must never surface to the user.
  }
}
