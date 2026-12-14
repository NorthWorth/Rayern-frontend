import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import api from '../../api/apiClient.js'

import styles from './unsubscribePage.module.css'

// Marketing-email unsubscribe page.
//
// Campaign email links point at `${CLIENT_URL}/unsubscribe?token=…`.
// The token is the one the API signs in marketingConsentService.js, and
// only the API can verify it — this page just passes it through to
// GET /api/v1/marketing-consent/unsubscribe, which opts the account out.
// The link works without a session, so the page sits outside every
// auth guard.
export default function UnsubscribePage() {
  const [searchParams] = useSearchParams()

  const token = (searchParams.get('token') || '').trim()

  const [status, setStatus] = useState(token ? 'working' : 'invalid')

  const [message, setMessage] = useState('')

  const attemptedToken = useRef('')

  useEffect(() => {
    if (!token || attemptedToken.current === token) {
      return
    }

    attemptedToken.current = token

    let active = true

    api
      .get(`/marketing-consent/unsubscribe?token=${encodeURIComponent(token)}`)
      .then((response) => {
        if (!active) {
          return
        }

        setStatus('done')
        setMessage(
          response?.data?.message ||
            'You have been unsubscribed from promotional emails.',
        )
      })
      .catch((error) => {
        if (!active) {
          return
        }

        setStatus('invalid')
        setMessage(
          error?.message || 'This unsubscribe link is invalid or has expired.',
        )
      })

    return () => {
      active = false
    }
  }, [token])

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true">
            R
          </span>
          <strong>Rayern</strong>
        </div>

        {status === 'working' && (
          <>
            <h1>Unsubscribing…</h1>
            <p>One moment.</p>
          </>
        )}

        {status === 'done' && (
          <>
            <h1>You are unsubscribed</h1>
            <p>{message}</p>
            <p>
              We will still send service and security email, such as password
              resets.
            </p>
          </>
        )}

        {status === 'invalid' && (
          <>
            <h1>This link did not work</h1>
            <p>{message}</p>
            <p>
              Sign in and turn off promotional email in your notification
              settings.
            </p>
            <Link className="primary-btn" to="/login">
              Go to sign in
            </Link>
          </>
        )}

        {status === 'done' && (
          <Link className="primary-btn" to="/">
            Go to Rayern
          </Link>
        )}
      </div>
    </main>
  )
}
