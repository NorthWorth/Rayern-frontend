import {
  USER_KEY,
  SESSION_EXPIRED_EVENT,
  EMAIL_VERIFICATION_REQUIRED_EVENT,
  clearStoredTokens,
  migrateLegacySessionKeys,
} from '../utils/sessionKeys.js'
import {
  reportApiFailure,
  validateApiConfig,
} from '../utils/errorReporter.js'

const API_URL =
  import.meta.env.VITE_API_URL ||
  'https://rayern-backend.onrender.com'

// An unusable API base URL is a reportable configuration problem —
// surfaces in the dashboard even before any request is attempted.
validateApiConfig(API_URL)

// ---------------------------------------------------------------------------
// Token handling.
//
// ACCESS TOKEN: memory only, for this tab and this page lifetime. It is
// never written to localStorage, so script (and any XSS payload) cannot
// read a long-lived credential from storage.
//
// REFRESH TOKEN: never present in JS. The API sets it as an httpOnly,
// Secure, SameSite cookie scoped to /api/v1/auth. A page reload therefore
// carries no token; the client restores the session by asking the API to
// refresh from the cookie.
// ---------------------------------------------------------------------------

let accessToken = null

export function setAccessToken(token) {
  accessToken = typeof token === 'string' && token ? token : null
}

export function clearAccessToken() {
  accessToken = null
}

export function getAccessToken() {
  return accessToken
}

// One-time cleanup of tokens older builds stored in localStorage.
migrateLegacySessionKeys()

// Shared in-flight refresh promise so that concurrent 401s trigger
// exactly ONE /api/v1/auth/refresh request.
let refreshPromise = null

function clearStoredSession() {
  clearAccessToken()
  clearStoredTokens()

  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(USER_KEY)
  }
}

async function performRefresh() {
  // The cookie is the credential. `credentials: include` sends it on a
  // cross-origin request; CORS on the API already allows the SPA origin
  // with credentials.
  const response = await fetch(
    `${API_URL}/api/v1/auth/refresh`,
    {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: '{}',
    },
  )

  const data = await response
    .json()
    .catch(() => ({}))

  if (!response.ok) {
    const error = new Error(
      data?.error?.message ||
        data?.message ||
        'Unable to refresh session.',
    )

    error.status = response.status
    error.code = data?.error?.code

    throw error
  }

  const result = data?.data || data

  if (!result?.accessToken) {
    const error = new Error(
      'Refresh succeeded but no access token was returned.',
    )

    error.status = response.status

    throw error
  }

  setAccessToken(result.accessToken)

  return result.accessToken
}

// Shared single-flight entry point. AuthContext awaits this same
// promise during session restoration so concurrent 401s from data
// providers and /api/v1/auth/me trigger exactly one rotating refresh
// instead of racing.
export function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = performRefresh()
      .catch((error) => {
        // A rejected refresh means the cookie is gone/invalid/expired.
        // Transient failures (network, 5xx) keep the page state so the
        // next request can retry.
        if (error.status === 401 || error.status === 403) {
          clearStoredSession()

          window.dispatchEvent(
            new CustomEvent(SESSION_EXPIRED_EVENT),
          )
        }

        throw error
      })
      .finally(() => {
        refreshPromise = null
      })
  }

  return refreshPromise
}

async function request(
  path,
  options = {},
  hasRetried = false,
) {
  const token = accessToken

  const headers = {
    ...(options.body instanceof FormData ||
    options.rawBody
      ? {}
      : {
          'Content-Type': 'application/json',
        }),
    ...(options.headers || {}),
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  // rawBody is an internal marker only — never forwarded to fetch.
  const fetchOptions = { ...options }

  delete fetchOptions.rawBody

  let response

  try {
    response = await fetch(
      `${API_URL}/api/v1${path}`,
      {
        ...fetchOptions,
        // Sends the httpOnly refresh cookie to the auth routes.
        credentials: 'include',
        headers,
      },
    )
  } catch (fetchError) {
    // Network-level failure: offline, DNS, CORS, connection reset.
    // No message: a browser network error string is not ours to send.
    reportApiFailure({
      kind: 'network_error',
      endpoint: path,
      method: options.method || 'GET',
    })

    throw fetchError
  }

  const methodLabel = options.method || 'GET'

  // A JSON API answering with HTML is the classic signature of an
  // incorrect API base URL (the request landed on a web server /
  // proxy instead of the API). Reported once per path per session.
  if (
    !options.responseType &&
    (response.headers.get('content-type') || '')
      .toLowerCase()
      .includes('text/html')
  ) {
    reportApiFailure({
      kind: 'unexpected_response',
      endpoint: path,
      method: methodLabel,
      status: response.status,
      message: 'Expected JSON from the API but received HTML.',
    })
  }

  let data = null

  let blob = null

  if (options.responseType === 'blob') {
    if (response.ok) {
      blob = await response.blob()
    }
  } else {
    try {
      data = await response.json()
    } catch {
      // Non-JSON body — keep data as null.
    }
  }

  // On 401 (never for auth endpoints, never twice for the same
  // request): attempt a single shared refresh, then retry the
  // original request exactly once.
  if (
    response.status === 401 &&
    !hasRetried &&
    !path.startsWith('/auth/')
  ) {
    try {
      await refreshAccessToken()
    } catch {
      // Session cleared + event dispatched; fall through to surface
      // the original 401 once, without looping.
    }

    if (getAccessToken()) {
      return request(path, options, true)
    }
  }

  if (!response.ok) {
    // Failed API request. 401 is excluded: the shared refresh flow
    // owns it (an expired token is normal operation, not a failure
    // worth reporting). Everything else — including 5xx and
    // unexpected 4xx — is surfaced, bounded by the per-session cap.
    if (
      response.status !== 401 &&
      !path.startsWith('/telemetry/')
    ) {
      reportApiFailure({
        kind: 'api_error',
        endpoint: path,
        method: methodLabel,
        status: response.status,
        code: data?.error?.code,
        message: data?.error?.message,
      })
    }

    let errorData = data

    if (options.responseType === 'blob' && !errorData) {
      // The failed response body was not read in blob mode — try to
      // recover the JSON error.
      try {
        errorData = await response.clone().json()
      } catch {
        // Keep null; the status fallback covers it.
      }
    }

    // The API returns ONE envelope: { success:false, error:{ code,
    // message, fields?, requestId } }. Read that shape only.
    const apiError = errorData?.error || null

    const message =
      apiError?.message ||
      errorData?.message ||
      `Request failed with status ${response.status}`

    const error = new Error(message)

    error.status = response.status
    error.code = apiError?.code || errorData?.code

    // The verification grace period is over. The reminder modal
    // listens for this and removes the dismiss option.
    if (error.code === 'EMAIL_VERIFICATION_REQUIRED') {
      window.dispatchEvent(
        new CustomEvent(EMAIL_VERIFICATION_REQUIRED_EVENT),
      )
    }
    error.fields = apiError?.fields || errorData?.fields
    error.requestId = apiError?.requestId || null

    throw error
  }

  if (options.responseType === 'blob') {
    return blob
  }

  return data
}

export const api = {
  get(path, options = {}) {
    return request(path, {
      ...options,
      method: 'GET',
    })
  },

  // Raw binary upload: sends the Blob/File as the
  // request body with its own content type.
  upload(path, file, options = {}) {
    return request(path, {
      ...options,
      method: 'POST',
      rawBody: true,
      body: file,
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        ...(options.headers || {}),
      },
    })
  },

  download(path) {
    return request(path, {
      method: 'GET',
      responseType: 'blob',
    })
  },

  post(path, body, options = {}) {
    return request(path, {
      ...options,
      method: 'POST',
      body:
        body instanceof FormData
          ? body
          : JSON.stringify(body),
    })
  },

  put(path, body, options = {}) {
    return request(path, {
      ...options,
      method: 'PUT',
      body:
        body instanceof FormData
          ? body
          : JSON.stringify(body),
    })
  },

  patch(path, body, options = {}) {
    return request(path, {
      ...options,
      method: 'PATCH',
      body:
        body instanceof FormData
          ? body
          : JSON.stringify(body),
    })
  },

  delete(path, options = {}) {
    return request(path, {
      ...options,
      method: 'DELETE',
    })
  },
}

export default api
