import { useEffect, useRef, useState } from 'react'

import { useConsent } from '../../context/consentContext.jsx'
import styles from './cookieBanner.module.css'

/**
 * Cookie banner and preferences.
 *
 * A non-modal bottom bar: the page behind it stays usable, no scroll
 * lock and no focus trap. All three first-step choices are plain
 * buttons, reachable in tab order. Analytics is one checkbox with its
 * own label and a visible "On"/"Off" word, so nothing depends on colour
 * alone.
 */
export default function CookieBanner() {
  const {
    isBannerVisible,
    record,
    analytics,
    decide,
    openPreferences,
  } = useConsent()

  const [showPreferences, setShowPreferences] = useState(false)

  // null means "follow the saved choice". The toggle fills it in.
  const [draft, setDraft] = useState(null)

  const currentAnalytics = draft ?? analytics === true

  const headingRef = useRef(null)

  // Announce the banner and put the keyboard inside it. The heading is
  // focusable only for this purpose, so a screen reader reads the title
  // and the description.
  useEffect(() => {
    if (!isBannerVisible) return

    headingRef.current?.focus()
  }, [isBannerVisible])

  if (!isBannerVisible) {
    return null
  }

  const toggle = () => {
    setDraft((value) => !(value ?? analytics === true))
  }

  const save = () => {
    setDraft(null)
    setShowPreferences(false)
    decide({ analytics: currentAnalytics })
  }

  const statusText = record
    ? `You chose: analytics ${record.analytics ? 'on' : 'off'}.`
    : 'You have not made a choice yet.'

  return (
    <section
      className={styles.banner}
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-banner-title"
      aria-describedby="cookie-banner-description"
    >
      <div className={styles.inner}>
        <h2
          id="cookie-banner-title"
          className={styles.title}
          tabIndex={-1}
          ref={headingRef}
        >
          Your cookie choices
        </h2>

        <p
          id="cookie-banner-description"
          className={styles.description}
        >
          Rayern uses necessary storage to keep your account and
          essential features working. With your permission, we also use
          analytics to understand how our website is used.
        </p>

        <p className={styles.currentChoice}>{statusText}</p>

        {showPreferences ? (
          <div className={styles.preferences}>
            <fieldset className={styles.group}>
              <legend className={styles.legend}>
                Your choices
              </legend>

              <div className={`${styles.option} ${styles.staticOption}`}>
                <span className={styles.optionText}>
                  <strong>Necessary storage</strong>
                  <span>
                    Required for essential features such as
                    authentication, security and remembering your privacy
                    preferences.
                  </span>
                  <span className={styles.optionState}>Always on</span>
                </span>
              </div>

              <label className={styles.option} htmlFor="consent-analytics">
                <input
                  id="consent-analytics"
                  type="checkbox"
                  checked={currentAnalytics}
                  onChange={toggle}
                />

                <span className={styles.optionText}>
                  <strong>Analytics</strong>
                  <span>
                    Helps us understand how people use Rayern, including
                    website visits, page views, how many visitors go on
                    to create an account, and anonymous error reports.
                  </span>
                  <span className={styles.optionState}>
                    {currentAnalytics ? 'On' : 'Off'}
                  </span>
                </span>
              </label>
            </fieldset>

            <div className={styles.actions}>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={save}
              >
                Save preferences
              </button>

              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => {
                  setDraft(null)
                  setShowPreferences(false)
                }}
              >
                Back
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => decide({ analytics: true })}
            >
              Accept all
            </button>

            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => decide({ analytics: false })}
            >
              Reject optional
            </button>

            <button
              type="button"
              className={styles.quietButton}
              onClick={() => {
                openPreferences()
                setShowPreferences(true)
              }}
            >
              Customise
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
