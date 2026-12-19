import { Link } from 'react-router-dom'

import PageLayout from '../../components/layout/pageLayout/pageLayout.jsx'
import PageSection from '../../components/ui/pageSection/pageSection.jsx'
import styles from './accountDeletedPage.module.css'

// Plain, signed-out confirmation. Deliberately outside every protected
// route, so it never sends the visitor back into the dashboard.
export default function AccountDeletedPage() {
  return (
    <PageLayout title="Account deleted" subtitle="Rayern">
      <PageSection>
        <div className={styles.page}>
          <span className={styles.eyebrow}>Done</span>

          <h2>Your account has been deleted</h2>

          <p>
            Your account, your organisation and its data are gone. This cannot
            be undone.
          </p>

          <p>
            We sent a message to the account email address as a record of the
            deletion.
          </p>

          <Link className="primary-btn" to="/login">
            Go to sign in
          </Link>
        </div>
      </PageSection>
    </PageLayout>
  )
}
