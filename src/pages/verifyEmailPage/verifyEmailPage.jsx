import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from '@phosphor-icons/react'

import api from '../../api/apiClient.js'
import { useAuth } from '../../context/authContext.jsx'

import styles from '../loginPage/loginPage.module.css'

// Email verification screen.
//
// Two entry points:
//   /verify-email?token=…  the link from the verification email.
//   /verify-email?email=…  the screen right after signup, where the user
//                          can request another link.
//
// The token is consumed exactly once server-side; the page never
// stores it.
export default function VerifyEmailPage() {
  const navigate = useNavigate()
  const { acceptSession } = useAuth()

  const [searchParams] = useSearchParams()

  const token = (searchParams.get('token') || '').trim()
  const emailFromQuery = (searchParams.get('email') || '').trim()

  const [status, setStatus] = useState(token ? 'checking' : 'idle')
  const [error, setError] = useState('')
  const [email, setEmail] = useState(emailFromQuery)
  const [notice, setNotice] = useState('')
  const [isResending, setIsResending] = useState(false)

  const attemptedToken = useRef('')

  useEffect(() => {
    if (!token || attemptedToken.current === token) {
      return
    }

    attemptedToken.current = token

    let active = true

    api
      .post('/auth/verify-email', { token })
      .then((response) => {
        // The verified token opens a normal session, so the user lands
        // inside the app already signed in.
        acceptSession(response?.data || response)

        if (active) {
          setStatus('verified')
        }
      })
      .catch((verifyError) => {
        if (!active) {
          return
        }

        setStatus('error')
        setError(
          verifyError?.message ||
            'This verification link is invalid or has expired.',
        )
      })

    return () => {
      active = false
    }
  }, [token, acceptSession])

  const handleResend = async (event) => {
    event.preventDefault()

    if (isResending) {
      return
    }

    setNotice('')
    setError('')

    if (!email.trim()) {
      setError('Enter the email address you signed up with.')
      return
    }

    setIsResending(true)

    try {
      const response = await api.post('/auth/resend-verification', {
        email: email.trim(),
      })

      setNotice(
        response?.data?.message ||
          'If this address needs verification, a new verification email has been sent.',
      )
    } catch (resendError) {
      setError(
        resendError?.message ||
          'Unable to send a verification email right now. Please try again.',
      )
    } finally {
      setIsResending(false)
    }
  }

  const showResend = status !== 'verified'

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <section className={styles.brandPanel}>
          <div className={styles.brand}>
            <div className={styles.brandMark} aria-hidden="true">
              <img
                src="/rayern-favicons.webp"
                alt=""
                className={styles.brandMarkIcon}
              />
            </div>

            <div>
              <strong>Rayern</strong>
              <span>Client workspace</span>
            </div>
          </div>

          <div className={styles.brandContent}>
            <span className={styles.eyebrow}>One last step</span>

            <h1>
              Confirm your email
              <span> to secure your account.</span>
            </h1>

            <p>
              Verification proves the address belongs to you.
              You can keep using Rayern while you wait.
            </p>
          </div>

          <div className={styles.brandFooter}>
            <span>Built for modern service businesses.</span>
          </div>
        </section>

        <section className={styles.formPanel}>
          <div className={styles.formContainer}>
            <div className={styles.mobileBrand}>
              <div className={styles.brandMark} aria-hidden="true">
                <img
                  src="/rayern-favicons.webp"
                  alt=""
                  className={styles.brandMarkIcon}
                />
              </div>

              <div>
                <strong>Rayern</strong>
                <span>Client workspace</span>
              </div>
            </div>

            {status === 'checking' && (
              <div className={styles.formHeader}>
                <span className={styles.eyebrow}>Verifying</span>
                <h2>Checking your link…</h2>
                <p>This takes a moment.</p>
              </div>
            )}

            {status === 'verified' && (
              <>
                <div className={styles.formHeader}>
                  <span className={styles.eyebrow}>Email verified</span>
                  <h2>You are all set</h2>
                  <p>
                    Your email address is confirmed. You are signed in and
                    ready to continue.
                  </p>
                </div>

                <button
                  className={styles.submitButton}
                  type="button"
                  onClick={() => navigate('/dashboard', { replace: true })}
                >
                  Continue to Rayern
                </button>
              </>
            )}

            {showResend && status !== 'checking' && (
              <>
                <div className={styles.formHeader}>
                  <span className={styles.eyebrow}>
                    {status === 'error' ? 'Link problem' : 'Verify email'}
                  </span>
                  <h2>
                    {status === 'error'
                      ? 'This link did not work'
                      : 'Check your inbox'}
                  </h2>
                  <p>
                    {status === 'error'
                      ? 'This verification link is invalid, expired or already used. Request a new one below.'
                      : 'We sent a verification link to your email address. Open it to finish setup. Nothing arrived? Send a new link below.'}
                  </p>
                </div>

                <form className={styles.form} onSubmit={handleResend} noValidate>
                  {notice && (
                    <div className={styles.error} role="status">
                      {notice}
                    </div>
                  )}

                  {error && (
                    <div className={styles.error} role="alert">
                      {error}
                    </div>
                  )}

                  <div className={styles.field}>
                    <label htmlFor="verify-email">Email address</label>
                    <input
                      id="verify-email"
                      name="email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="johndoe@example.com"
                      autoComplete="email"
                      disabled={isResending}
                    />
                  </div>

                  <button
                    className={styles.submitButton}
                    type="submit"
                    disabled={isResending}
                  >
                    {isResending ? 'Sending…' : 'Resend verification email'}
                  </button>
                </form>
              </>
            )}

            <div className={styles.signupPrompt}>
              <span>Already verified?</span>
              <Link to="/login">
                <ArrowLeft size={15} weight="bold" aria-hidden="true" />
                Back to sign in
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
