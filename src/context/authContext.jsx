import {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react'

import api, {
  clearAccessToken,
  getAccessToken,
  refreshAccessToken,
  setAccessToken,
} from '../api/apiClient.js'

import {
  USER_KEY,
  SESSION_EXPIRED_EVENT,
  clearStoredTokens,
} from '../utils/sessionKeys.js'
import { getRegistrationVisitorId } from '../utils/visitorMeasurement.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [workspace, setWorkspace] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  const clearStoredSession = () => {
    clearAccessToken()
    clearStoredTokens()

    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(USER_KEY)
    }
  }

  // Only the access token (memory) and the non-secret display profile
  // are stored here. The refresh token is an httpOnly cookie the API
  // already set; JS never sees it.
  const storeSession = ({
    accessToken,
    user,
    workspace,
  }) => {
    if (accessToken) {
      setAccessToken(accessToken)
    }

    if (user) {
      localStorage.setItem(
        USER_KEY,
        JSON.stringify(user),
      )

      setUser(user)
    }

    setWorkspace(workspace || null)
  }

  useEffect(() => {
    const restoreSession = async () => {
      try {
        // No token in storage: ask the API to refresh from the httpOnly
        // cookie. A missing/expired cookie is a normal signed-out load.
        await refreshAccessToken()

        const response = await api.get('/auth/me')

        const authenticatedUser =
          response?.data?.user || null

        const authenticatedWorkspace =
          response?.data?.workspace || null

        if (!authenticatedUser) {
          throw new Error(
            'Invalid session response.',
          )
        }

        setUser(authenticatedUser)
        setWorkspace(authenticatedWorkspace)

        localStorage.setItem(
          USER_KEY,
          JSON.stringify(authenticatedUser),
        )
      } catch (error) {
        const signedOut =
          error.status === 401 ||
          error.status === 403 ||
          !getAccessToken()

        if (!signedOut) {
          // Transient failure (network, 5xx): keep whatever local
          // profile exists, but there is no usable session yet.
          console.error(
            'Session restoration failed:',
            error,
          )
        }

        setUser(null)
        setWorkspace(null)

        if (signedOut) {
          clearStoredSession()
        }
      } finally {
        setIsLoading(false)
      }
    }

    restoreSession()
  }, [])

  // The apiClient clears the in-memory token when a refresh fails and
  // notifies via event so auth state resets without a circular import.
  useEffect(() => {
    const handleSessionExpired = () => {
      clearStoredSession()

      setUser(null)
      setWorkspace(null)
      setIsLoading(false)
    }

    window.addEventListener(
      SESSION_EXPIRED_EVENT,
      handleSessionExpired,
    )

    return () => {
      window.removeEventListener(
        SESSION_EXPIRED_EVENT,
        handleSessionExpired,
      )
    }
  }, [])

  const login = async ({
    email,
    password,
  }) => {
    const response = await api.post(
      '/auth/login',
      {
        email,
        password,
      },
    )

    const result =
      response?.data ||
      response

    if (!result?.accessToken) {
      throw new Error(
        'Authentication succeeded but no access token was returned.',
      )
    }

    storeSession({
      accessToken: result.accessToken,
      user: result.user || null,
      workspace: result.workspace || null,
    })

    return {
      user: result.user || null,
      workspace: result.workspace || null,
    }
  }

  const signup = async ({
    firstName,
    lastName,
    email,
    password,
    workspaceName,
    referralSource,
  }) => {
    // First-party visitor join for the visits → signups measure. Sent
    // only with analytics consent; when null the payload omits it.
    const visitorId = getRegistrationVisitorId()

    const response = await api.post(
      '/auth/register',
      {
        firstName,
        lastName,
        email,
        password,
        workspaceName,
        // Optional self-reported source; omitted when the user skips it.
        ...(referralSource ? { referralSource } : {}),
        ...(visitorId ? { visitorId } : {}),
      },
    )

    const result =
      response?.data ||
      response

    if (!result?.accessToken) {
      throw new Error(
        'Account created but no access token was returned.',
      )
    }

    storeSession({
      accessToken: result.accessToken,
      user: result.user || null,
      workspace: result.workspace || null,
    })

    return {
      user: result.user || null,
      workspace: result.workspace || null,
    }
  }

  // Used by the verification screen: the verify endpoint returns a
  // normal session, which is stored exactly like a sign-in.
  const acceptSession = (result) => {
    if (!result?.accessToken) {
      throw new Error(
        'Verification succeeded but no access token was returned.',
      )
    }

    storeSession({
      accessToken: result.accessToken,
      user: result.user || null,
      workspace: result.workspace || null,
    })

    return {
      user: result.user || null,
      workspace: result.workspace || null,
    }
  }

  const logout = async () => {
    try {
      if (getAccessToken()) {
        await api.post('/auth/logout')
      }
    } catch {
      // Local logout still happens if the server request fails.
    }

    clearStoredSession()

    setUser(null)
    setWorkspace(null)
  }

  const value = {
    user,
    workspace,
    isLoading,
    isAuthenticated: Boolean(user),
    login,
    signup,
    acceptSession,
    logout,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- hooks live beside their provider by project convention
export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error(
      'useAuth must be used inside AuthProvider',
    )
  }

  return context
}
