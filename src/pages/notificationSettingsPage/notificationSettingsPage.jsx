import { Link } from 'react-router-dom'
import { ArrowLeft } from '@phosphor-icons/react'

import PageLayout from '../../components/layout/pageLayout/pageLayout.jsx'
import PageSection from '../../components/ui/pageSection/pageSection.jsx'

import styles from './notificationSettingsPage.module.css'

const DEFAULT_PREFERENCES = {
  taskUpdates: true,
  projectUpdates: true,
  clientActivity: true,
  paymentReminders: true,
  meetingReminders: true,
  workspaceNotifications: true,
  inApp: true,
  email: false,
}

const CATEGORY_SECTIONS = [
  {
    eyebrow: 'Delivery',
    title: 'Delivery channels',
    description:
      'Choose how Rayern reaches you when something needs your attention.',
    items: [
      {
        name: 'inApp',
        label: 'In-app notifications',
        description:
          'Show notifications inside the Rayern workspace.',
      },
      {
        name: 'email',
        label: 'Email notifications',
        description:
          'Send notification summaries to your account email.',
      },
    ],
  },
  {
    eyebrow: 'Workspace activity',
    title: 'What to notify me about',
    description:
      'Select the client work that should trigger notifications.',
    items: [
      {
        name: 'taskUpdates',
        label: 'Task updates',
        description:
          'Task status changes, completions, and due-date reminders.',
      },
      {
        name: 'projectUpdates',
        label: 'Project updates',
        description:
          'Project status changes and progress milestones.',
      },
      {
        name: 'clientActivity',
        label: 'Client activity',
        description:
          'New clients, profile changes, and review feedback.',
      },
      {
        name: 'paymentReminders',
        label: 'Payment reminders',
        description:
          'Follow-ups for outstanding invoices and payments.',
      },
      {
        name: 'meetingReminders',
        label: 'Meeting reminders',
        description:
          'Upcoming client meetings and schedule changes.',
      },
      {
        name: 'workspaceNotifications',
        label: 'General workspace notifications',
        description:
          'Other important updates about your workspace.',
      },
    ],
  },
]

export default function NotificationSettingsPage() {
  return (
    <PageLayout
      title="Notification Settings"
      subtitle="Stay informed"
    >
      <PageSection>
        <div className={styles.page}>
          <Link
            to="/settings"
            className={styles.backButton}
          >
            <ArrowLeft size={15} weight="bold" aria-hidden="true" />
            Back to settings
          </Link>

          <div role="status">
            <p className={styles.localHint}>
              Notification preferences are not connected yet.
              These controls are shown for preview only and
              cannot be saved.
            </p>
          </div>

          {CATEGORY_SECTIONS.map(
            (section) => (
              <section
                className={styles.section}
                key={section.title}
              >
                <div
                  className={
                    styles.sectionHeader
                  }
                >
                  <div>
                    <span
                      className={
                        styles.eyebrow
                      }
                    >
                      {section.eyebrow}
                    </span>

                    <h2>
                      {section.title}
                    </h2>

                    <p>
                      {
                        section.description
                      }
                    </p>
                  </div>
                </div>

                <div
                  className={
                    styles.preferencesList
                  }
                >
                  {section.items.map(
                    (item) => (
                      <label
                        className={
                          styles.preferenceRow
                        }
                        key={item.name}
                        htmlFor={`preference-${item.name}`}
                      >
                        <div
                          className={
                            styles.preferenceCopy
                          }
                        >
                          <strong>
                            {item.label}
                          </strong>

                          <span>
                            {
                              item.description
                            }
                          </span>
                        </div>

                        <input
                          id={`preference-${item.name}`}
                          type="checkbox"
                          name={item.name}
                          defaultChecked={
                            DEFAULT_PREFERENCES[
                              item.name
                            ]
                          }
                          disabled
                          className={
                            styles.toggleInput
                          }
                        />

                        <span
                          className={
                            styles.toggle
                          }
                          aria-hidden="true"
                        />
                      </label>
                    ),
                  )}
                </div>
              </section>
            ),
          )}

          <section
            className={styles.section}
          >
            <p
              className={styles.localHint}
            >
              Notification delivery is not connected yet.
              Nothing on this page is saved.
            </p>

            <div
              className={
                styles.formActions
              }
            >
              <button
                className="ghost-btn"
                type="button"
                disabled
              >
                Reset to defaults
              </button>

              <button
                className="primary-btn"
                type="button"
                disabled
              >
                Save Changes
              </button>
            </div>
          </section>
        </div>
      </PageSection>
    </PageLayout>
  )
}
