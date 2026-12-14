import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useAuth } from '../../context/authContext.jsx'
import api from '../../api/apiClient.js'
import PageLayout from '../../components/layout/pageLayout/pageLayout.jsx'
import PageSection from '../../components/ui/pageSection/pageSection.jsx'
import Avatar from '../../components/ui/avatar/avatar.jsx'
import Toast from '../../components/ui/toast/toast.jsx'
import styles from './profileSettingsPage.module.css'

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  role: '',
  timezone: 'Africa/Lagos',
}

const SUPPORTED_TIMEZONES = [
  'Africa/Lagos',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
]

export default function ProfileSettingsPage() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const [isSigningOut, setIsSigningOut] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isSendingVerification, setIsSendingVerification] =
    useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const [formErrors, setFormErrors] = useState({})

  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    ...(user
      ? {
          firstName: user.firstName ?? '',
          lastName: user.lastName ?? '',
          email: user.email ?? '',
        }
      : {}),
  }))

  const [serverUser, setServerUser] = useState(null)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!user) {
      return
    }

    let active = true

    // /profile is the authoritative account record: it includes the
    // optional settings fields (phone, role, timezone) that the
    // session payload does not carry.
    api
      .get('/profile')
      .then((response) => {
        if (!active) {
          return
        }

        const profile = response?.data?.user

        if (!profile) {
          throw new Error('Invalid session response.')
        }

        setServerUser(profile)
        setForm((current) => ({
          ...current,
          firstName: profile.firstName ?? '',
          lastName: profile.lastName ?? '',
          email: profile.email ?? '',
          phone: profile.phone ?? '',
          role: profile.role ?? '',
          timezone:
            profile.timezone || current.timezone,
        }))
      })
      .catch(() => {
        if (!active) {
          return
        }

        setServerUser(null)
        setToast(
          'Unable to load your account settings. Reload the page before saving changes.',
        )

        setForm((current) => ({
          ...current,
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          role: '',
        }))
      })

    return () => {
      active = false
    }
  }, [user])

  const change = (event) => {
    const { name, value } = event.target

    setForm((current) => ({
      ...current,
      [name]: value,
    }))

    setFormErrors((current) => {
      if (!current[name]) {
        return current
      }

      const next = { ...current }
      delete next[name]
      return next
    })
  }

  const validate = () => {
    const errors = {}

    if (!form.firstName.trim()) {
      errors.firstName = 'First name is required.'
    }

    if (!form.lastName.trim()) {
      errors.lastName = 'Last name is required.'
    }

    if (form.role.trim().length > 80) {
      errors.role = 'Role must not exceed 80 characters.'
    }

    if (!form.timezone) {
      errors.timezone = 'Select a timezone.'
    }

    return errors
  }

  const handleSave = async (event) => {
    event.preventDefault()

    if (isSaving) {
      return
    }

    const errors = validate()

    setFormErrors(errors)

    if (Object.keys(errors).length > 0) {
      return
    }

    setIsSaving(true)
    setToast('')

    try {
      const response = await api.patch('/profile', {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim(),
        role: form.role.trim(),
        timezone: form.timezone,
      })

      const updated = response?.data?.user

      if (!updated) {
        throw new Error('Invalid profile response.')
      }

      setServerUser(updated)
      setForm((current) => ({
        ...current,
        firstName: updated.firstName ?? '',
        lastName: updated.lastName ?? '',
        phone: updated.phone ?? '',
        role: updated.role ?? '',
        timezone:
          updated.timezone || current.timezone,
      }))

      setToast('Account settings saved.')
    } catch (requestError) {
      // Field messages from the server's error envelope win over a toast.
      if (
        requestError?.fields &&
        Object.keys(requestError.fields).length > 0
      ) {
        setFormErrors(requestError.fields)
      } else {
        setToast(
          requestError?.message || 'Unable to save profile changes.'
        )
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleVerifyEmail = async () => {
    if (isSendingVerification) {
      return
    }

    setIsSendingVerification(true)
    setToast('')

    try {
      // The resend endpoint is unauthenticated and replies with the same
      // body for every address, so the page only reports what it knows
      // locally: whether this account's address is already verified.
      const response = await api.post('/auth/resend-verification', {
        email: form.email,
      })

      const result = response?.data ?? {}

      if (result.alreadyVerified || serverUser?.emailVerified) {
        setServerUser((current) =>
          current
            ? { ...current, emailVerified: true }
            : current,
        )
        setToast('This email address is already verified.')
      } else {
        setToast(
          'Verification email sent. Open the link in that email to verify this address.',
        )
      }
    } catch (verificationError) {
      setToast(
        verificationError?.message ||
          'Unable to send a verification email right now.',
      )
    } finally {
      setIsSendingVerification(false)
    }
  }

  const handlePasswordChange = () => {
    setToast(
      'Password changes are managed separately. Use Sign out and sign in again if you need a different account.'
    )
  }

  // Downloads the account export as one JSON file. The API sends it as an
  // attachment; the browser saves the blob with a matching dated name.
  const handleDownloadData = async () => {
    if (isExporting) {
      return
    }

    setIsExporting(true)
    setExportError('')

    try {
      const blob = await api.download('/account/export')

      const url = window.URL.createObjectURL(blob)
      const link = window.document.createElement('a')
      const date = new Date().toISOString().slice(0, 10)

      link.href = url
      link.download = `rayern-account-export-${date}.json`

      window.document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (downloadError) {
      setExportError(
        downloadError?.message ||
          'Your data could not be downloaded. Please try again.',
      )
    } finally {
      setIsExporting(false)
    }
  }

  const handleSignOut = async () => {
    if (isSigningOut) {
      return
    }

    setIsSigningOut(true)

    await logout()

    navigate('/login', {
      replace: true,
    })
  }

  const isLoading =
    !serverUser && user && !isSaving && !isSigningOut

  const verified = serverUser?.emailVerified === true

  return (
    <PageLayout
      title="Profile"
      subtitle="Account settings"
    >
      <PageSection>
        <div className={styles.page}>
          <section className={styles.profileHero}>
            <div className={styles.identity}>
              <Avatar
                name={`${form.firstName} ${form.lastName}`}
                size="lg"
                color="indigo"
              />

              <div className={styles.identityCopy}>
                <span className={styles.eyebrow}>
                  Your account
                </span>

                <h2>
                  {form.firstName || '—'} {form.lastName || ''}
                </h2>

                <p>{form.email || '—'}</p>
              </div>
            </div>

            {isLoading ? (
              <div className={styles.accountBadgeLoading}>
                <span className={styles.statusDotPulse} />
                Loading
              </div>
            ) : verified ? (
              <div className={styles.accountBadge}>
                <span className={styles.statusDot} />
                Email verified
              </div>
            ) : (
              <div className={styles.accountBadgeUnverified}>
                <span className={styles.statusDotMuted} />
                Email not verified
              </div>
            )}
          </section>

          <form onSubmit={handleSave}>
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <div>
                  <span className={styles.eyebrow}>
                    Personal information
                  </span>

                  <h2>Profile details</h2>

                  <p>
                    Update the information associated with
                    your Rayern account.
                  </p>
                </div>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label htmlFor="firstName">
                    First name
                  </label>

                  <input
                    id="firstName"
                    name="firstName"
                    value={form.firstName}
                    onChange={change}
                    placeholder="First name"
                    required
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="lastName">
                    Last name
                  </label>

                  <input
                    id="lastName"
                    name="lastName"
                    value={form.lastName}
                    onChange={change}
                    placeholder="Last name"
                    required
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="email">
                    Email address
                  </label>

                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={change}
                    placeholder="you@example.com"
                    disabled
                  />

                  <span className={styles.helpText}>
                    Email is managed separately. Change it
                    from the account security section.
                  </span>
                </div>

                <div className={styles.field}>
                  <label htmlFor="phone">
                    Phone number
                  </label>

                  <input
                    id="phone"
                    name="phone"
                    value={form.phone}
                    onChange={change}
                    placeholder="Optional"
                    autoComplete="tel"
                    inputMode="tel"
                    aria-invalid={
                      Boolean(formErrors.phone) ||
                      undefined
                    }
                  />

                  {formErrors.phone ? (
                    <span
                      className={styles.fieldError}
                      role="alert"
                    >
                      {formErrors.phone}
                    </span>
                  ) : (
                    <span className={styles.helpText}>
                      Saved to your account. Leave empty to
                      remove it.
                    </span>
                  )}
                </div>

                <div className={styles.field}>
                  <label htmlFor="role">
                    Role
                  </label>

                  <input
                    id="role"
                    name="role"
                    value={form.role}
                    onChange={change}
                    placeholder="e.g. Founder, Designer"
                    maxLength={80}
                    aria-invalid={
                      Boolean(formErrors.role) ||
                      undefined
                    }
                  />

                  {formErrors.role ? (
                    <span
                      className={styles.fieldError}
                      role="alert"
                    >
                      {formErrors.role}
                    </span>
                  ) : (
                    <span className={styles.helpText}>
                      How you describe your role. Saved to
                      your account.
                    </span>
                  )}
                </div>

                <div className={styles.field}>
                  <label htmlFor="timezone">
                    Timezone
                  </label>

                  <select
                    id="timezone"
                    name="timezone"
                    value={form.timezone}
                    onChange={change}
                    aria-invalid={
                      Boolean(formErrors.timezone) ||
                      undefined
                    }
                  >
                    {(SUPPORTED_TIMEZONES.includes(
                      form.timezone,
                    )
                      ? SUPPORTED_TIMEZONES
                      : [
                          form.timezone,
                          ...SUPPORTED_TIMEZONES,
                        ]
                    )
                      .filter(Boolean)
                      .map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                  </select>

                  {formErrors.timezone ? (
                    <span
                      className={styles.fieldError}
                      role="alert"
                    >
                      {formErrors.timezone}
                    </span>
                  ) : (
                    <span className={styles.helpText}>
                      Used to display dates in your local
                      time.
                    </span>
                  )}
                </div>
              </div>

              <div className={styles.formActions}>
                <button
                  className="primary-btn"
                  type="submit"
                  disabled={isSaving}
                >
                  {isSaving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </section>
          </form>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <div>
                <span className={styles.eyebrow}>
                  Security
                </span>

                <h2>Account security</h2>

                <p>
                  Manage how you access your Rayern
                  account.
                </p>
              </div>
            </div>

            <div className={styles.securityList}>
              <div className={styles.securityItem}>
                <div>
                  <strong>Password</strong>

                  <span>
                    Change your account password.
                  </span>
                </div>

                <button
                  className="ghost-btn"
                  type="button"
                  onClick={handlePasswordChange}
                >
                  Change password
                </button>
              </div>

              <div className={styles.securityItem}>
                <div>
                  <strong>Email address</strong>

                  <span>{form.email || '—'}</span>

                  {!verified && serverUser && (
                    <span>
                      Verification status: not verified.
                      Verify the address to confirm it is
                      yours.
                    </span>
                  )}
                </div>

                {verified ? (
                  <span className={styles.verifiedBadge}>
                    Verified
                  </span>
                ) : (
                  <div className={styles.verifyActions}>
                    <span className={styles.unverifiedBadge}>
                      Not verified
                    </span>

                    <button
                      className="ghost-btn"
                      type="button"
                      onClick={handleVerifyEmail}
                      disabled={
                        isSendingVerification ||
                        !serverUser
                      }
                    >
                      {isSendingVerification
                        ? 'Sending...'
                        : 'Verify email'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <div>
                <span className={styles.eyebrow}>
                  Sessions
                </span>

                <h2>Active sessions</h2>

                <p>
                  Devices currently signed into your
                  account.
                </p>
              </div>
            </div>

            <div className={styles.sessionCard}>
              <div className={styles.sessionIcon}>
                💻
              </div>

              <div className={styles.sessionInfo}>
                <strong>
                  Current browser session
                </strong>

                <span>
                  Windows · Chrome
                </span>

                <small>
                  Active now
                </small>
              </div>

              <span className={styles.currentSession}>
                Current
              </span>
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <div>
                <span className={styles.eyebrow}>
                  Your data
                </span>

                <h2>Download my data</h2>

                <p>
                  Get a copy of your account and workspace data as one
                  JSON file.
                </p>
              </div>
            </div>

            <div className={styles.securityItem}>
              <div>
                <strong>Account export</strong>

                <span>
                  Clients, projects, tasks, documents, meetings,
                  notifications and billing records you own.
                </span>
              </div>

              <button
                className="ghost-btn"
                type="button"
                onClick={handleDownloadData}
                disabled={isExporting}
              >
                {isExporting ? 'Preparing…' : 'Download my data'}
              </button>
            </div>

            {exportError ? (
              <p className={styles.fieldError} role="alert">
                {exportError}
              </p>
            ) : null}
          </section>

          <section className={styles.dangerZone}>
            <div>
              <span className={styles.eyebrow}>
                Danger zone
              </span>

              <h2>Account actions</h2>

              <p>
                Signing out will end your current
                Rayern session.
              </p>
            </div>

            <button
              className={styles.dangerButton}
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
            >
              {isSigningOut ? 'Signing out...' : 'Sign out'}
            </button>
          </section>
        </div>
      </PageSection>

      <Toast
        title="Profile"
        message={toast}
        visible={Boolean(toast)}
        onClose={() => setToast('')}
      />
    </PageLayout>
  )
}
