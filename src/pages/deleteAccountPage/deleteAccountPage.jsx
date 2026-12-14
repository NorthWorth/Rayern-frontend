import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { WarningOctagon } from '@phosphor-icons/react'

import { useAuth } from '../../context/authContext.jsx'
import api from '../../api/apiClient.js'
import PageLayout from '../../components/layout/pageLayout/pageLayout.jsx'
import PageSection from '../../components/ui/pageSection/pageSection.jsx'
import {
  clearAccountBrowserData,
  isDeleteConfirmationValid,
  runAccountDeletion,
} from '../../utils/deleteAccount.js'
import styles from './deleteAccountPage.module.css'

export default function DeleteAccountPage() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const [typedEmail, setTypedEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  const accountEmail = user?.email ?? ''
  const canDelete =
    !isDeleting &&
    isDeleteConfirmationValid({
      typedEmail,
      accountEmail,
      password,
    })

  const handleDelete = async () => {
    if (!canDelete) {
      return
    }

    setIsDeleting(true)
    setError('')

    const result = await runAccountDeletion({
      typedEmail,
      accountEmail,
      password,
      // The API takes the password only; the account is always the
      // signed-in caller.
      requestDelete: ({ password: currentPassword }) =>
        api.delete('/account', {
          body: JSON.stringify({ password: currentPassword }),
        }),
      clearData: () => clearAccountBrowserData(),
    })

    if (!result.ok) {
      // Stay on the page, keep the session, show what the server said.
      setError(result.error)
      setIsDeleting(false)
      return
    }

    // Nothing is left to sign out of. This only resets in-memory state so
    // no part of the app still thinks it has a user.
    await logout()

    navigate('/account-deleted', { replace: true })
  }

  return (
    <PageLayout title="Delete account" subtitle="Account settings">
      <PageSection>
        <div className={styles.page}>
          <Link className={styles.back} to="/settings">
            ← Back to settings
          </Link>

          <section className={styles.warningCard}>
            <div className={styles.warningIcon} aria-hidden="true">
              <WarningOctagon size={22} weight="fill" />
            </div>

            <div className={styles.warningCopy}>
              <span className={styles.eyebrow}>Permanent action</span>

              <h2>Delete your account and everything in it</h2>

              <p>
                This deletes your Rayern account and the workspace you own.
                It cannot be undone and the account cannot be restored.
              </p>
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <span className={styles.eyebrow}>What will be deleted</span>

              <h2>All of your data, immediately</h2>
            </div>

            <ul className={styles.list}>
              <li>Your account: name, email address and password.</li>
              <li>Your workspace, its settings and its member records.</li>
              <li>Clients, leads, projects and tasks.</li>
              <li>Deliverables, reviews and review comments.</li>
              <li>Documents and uploaded files, including the stored files.</li>
              <li>Meetings and follow-ups.</li>
              <li>Notifications, feedback you sent and activity history.</li>
              <li>Your sign-in sessions and the browser records for them.</li>
            </ul>

            <p className={styles.note}>
              Payment records are kept for the platform&apos;s accounts, with
              your personal details removed. Anonymous visit counts stay as
              numbers and are not linked to you.
            </p>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <span className={styles.eyebrow}>Confirm</span>

              <h2>Prove it is you</h2>

              <p>
                Type your account email and your current password. The button
                stays disabled until both match.
              </p>
            </div>

            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label htmlFor="confirmEmail">
                  Type your account email
                </label>

                <input
                  id="confirmEmail"
                  name="confirmEmail"
                  type="email"
                  autoComplete="off"
                  placeholder={accountEmail || 'you@example.com'}
                  value={typedEmail}
                  onChange={(event) => setTypedEmail(event.target.value)}
                  disabled={isDeleting}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="confirmPassword">
                  Your current password
                </label>

                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={isDeleting}
                />
              </div>
            </div>

            {error ? (
              <p className={styles.error} role="alert">
                {error}
              </p>
            ) : null}

            <div className={styles.actions}>
              <button
                className={styles.deleteButton}
                type="button"
                onClick={handleDelete}
                disabled={!canDelete}
              >
                {isDeleting
                  ? 'Deleting your account…'
                  : 'Delete my account permanently'}
              </button>

              <Link className="ghost-btn" to="/settings">
                Keep my account
              </Link>
            </div>

            <p className={styles.hint}>
              If your workspace has other members, remove them first. The only
              admin account cannot be deleted.
            </p>
          </section>
        </div>
      </PageSection>
    </PageLayout>
  )
}
