import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CaretRight, WarningOctagon } from '@phosphor-icons/react'
import PageLayout from '../../components/layout/pageLayout/pageLayout.jsx'
import PageSection from '../../components/ui/pageSection/pageSection.jsx'
import Modal from '../../components/ui/modal/modal.jsx'
import { useAuth } from '../../context/authContext.jsx'
import api from '../../api/apiClient.js'
import {
  clearAccountBrowserData,
  isDeleteConfirmationValid,
  runAccountDeletion,
} from '../../utils/deleteAccount.js'
import { APP_VERSION, WHATS_NEW } from '../../version.js'
import styles from './settingsPage.module.css'

const settingsSections = [
  {
    title: 'Organisation',
    description: 'Manage your organisation identity and general preferences.',
    items: [
      {
        id: 'workspace',
        title: 'Organisation settings',
        description: 'Organisation name, branding, and general information.',
        icon: '▦',
        to: '/settings/workspace',
      },
      {
        id: 'profile',
        title: 'Profile',
        description: 'Manage your personal information and account details.',
        icon: '◉',
        to: '/settings/profile',
      },
    ],
  },
  {
    title: 'Communication',
    description: 'Control how Rayern keeps you informed.',
    items: [
      {
        id: 'notifications',
        title: 'Notifications',
        description: 'Choose which activity and client updates you receive.',
        icon: '◌',
        to: '/settings/notifications',
      },
    ],
  },
  {
    title: 'Billing',
    description: 'Manage your Rayern subscription and payments.',
    items: [
      {
        id: 'billing',
        title: 'Billing & subscription',
        description: 'Manage your plan, payment method, invoices, and usage.',
        icon: '$',
        to: '/settings/billing',
      },
    ],
  },
]

export default function SettingsPage() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [typedEmail, setTypedEmail] = useState('')
  const [password, setPassword] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  const accountEmail = user?.email ?? ''

  const canDelete =
    !isDeleting &&
    isDeleteConfirmationValid({
      typedEmail,
      accountEmail,
      password,
    })

  const closeDelete = () => {
    if (isDeleting) {
      return
    }

    setIsDeleteOpen(false)
    setTypedEmail('')
    setPassword('')
    setDeleteError('')
  }

  const handleDelete = async (event) => {
    event.preventDefault()

    if (!canDelete) {
      return
    }

    setIsDeleting(true)
    setDeleteError('')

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
      // Keep the session and the modal open, show what the server said.
      setDeleteError(result.error)
      setIsDeleting(false)
      return
    }

    // Nothing is left to sign out of. This only resets in-memory state so
    // no part of the app still thinks it has a user.
    await logout()

    navigate('/account-deleted', { replace: true })
  }

  return (
    <PageLayout
      title="Settings"
      subtitle="Organisation preferences"
    >
      <PageSection>
        <div className={styles.page}>
          <section className={styles.intro}>
            <div className={styles.introCopy}>
              <span className={styles.eyebrow}>
                Settings
              </span>

              <h2>
                Configure your Rayern organisation
              </h2>

              <p>
                Manage your organisation, account,
                notifications, and subscription from
                one place.
              </p>
            </div>
          </section>

          <div className={styles.sections}>
            {settingsSections.map((section) => (
              <section
                className={styles.section}
                key={section.title}
              >
                <div className={styles.sectionHeader}>
                  <div>
                    <span className={styles.eyebrow}>
                      {section.title}
                    </span>

                    <h2>{section.title}</h2>

                    <p>
                      {section.description}
                    </p>
                  </div>
                </div>

                <div className={styles.settingsGrid}>
                  {section.items.map((item) => (
                    <Link
                      className={styles.settingsCard}
                      to={item.to}
                      key={item.id}
                    >
                      <div className={styles.cardIcon}>
                        {item.icon}
                      </div>

                      <div className={styles.cardContent}>
                        <h3>{item.title}</h3>

                        <p>
                          {item.description}
                        </p>
                      </div>

                      <span
                        className={styles.arrow}
                        aria-hidden="true"
                      >
                        <CaretRight
                          size={16}
                          weight="bold"
                        />
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Account deletion is deliberately separate from the
              normal settings cards: it is permanent and needs a clear
              warning. The delete step itself is a modal. */}
          <section
            className={styles.dangerZone}
            aria-labelledby="danger-zone-title"
          >
            <div className={styles.dangerCopy}>
              <span className={styles.eyebrow}>Danger zone</span>

              <h2 id="danger-zone-title">Delete account</h2>

              <p>
                Permanently delete your account and everything in your
                organisation. This cannot be undone.
              </p>
            </div>

            <button
              className={styles.dangerLink}
              type="button"
              onClick={() => setIsDeleteOpen(true)}
            >
              Delete account
            </button>
          </section>

          <section
            className={styles.section}
            aria-label="What's new in Rayern"
          >
            <div className={styles.sectionHeader}>
              <div>
                <span className={styles.eyebrow}>
                  What&apos;s new
                </span>

                <h2>What&apos;s new</h2>

                <p>
                  The latest improvements in
                  Rayern.
                </p>
              </div>

              <span className={styles.versionBadge}>
                v{APP_VERSION}
              </span>
            </div>

            <div className={styles.whatsNewCard}>
              <ul className={styles.whatsNewList}>
                {WHATS_NEW[0].items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      </PageSection>

      <Modal
        open={isDeleteOpen}
        onClose={closeDelete}
        title="Delete your account"
        subtitle="Permanent action"
        footer={
          <>
            <button
              className="ghost-btn"
              type="button"
              onClick={closeDelete}
              disabled={isDeleting}
            >
              Cancel
            </button>

            <button
              className={styles.deleteButton}
              type="submit"
              form="delete-account-form"
              disabled={!canDelete}
            >
              {isDeleting
                ? 'Deleting your account…'
                : 'Delete my account'}
            </button>
          </>
        }
      >
        <form
          id="delete-account-form"
          className={styles.deleteForm}
          onSubmit={handleDelete}
          autoComplete="off"
          noValidate
        >
          <div className={styles.deleteWarning} role="alert">
            <div
              className={styles.deleteWarningIcon}
              aria-hidden="true"
            >
              <WarningOctagon size={20} weight="fill" />
            </div>

            <p>
              <strong>This cannot be undone.</strong> We cannot recover a
              deleted account or its data.
            </p>
          </div>

          <div className={styles.deleteField}>
            <label htmlFor="deleteEmail">
              Type your account email
            </label>

            <input
              id="deleteEmail"
              name="deleteEmail"
              type="email"
              autoComplete="off"
              placeholder="you@example.com"
              value={typedEmail}
              onChange={(event) => setTypedEmail(event.target.value)}
              disabled={isDeleting}
            />
          </div>

          <div className={styles.deleteField}>
            <label htmlFor="deletePassword">
              Your current password
            </label>

            <input
              id="deletePassword"
              name="deletePassword"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={isDeleting}
            />
          </div>

          {deleteError ? (
            <p className={styles.deleteError} role="alert">
              {deleteError}
            </p>
          ) : null}

          <p className={styles.deleteHint}>
            The button stays disabled until the email and password both
            match. If your organisation has other members, remove them first.
            The only admin account cannot be deleted.
          </p>
        </form>
      </Modal>
    </PageLayout>
  )
}
