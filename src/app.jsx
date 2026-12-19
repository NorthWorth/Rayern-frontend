import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { Analytics } from '@vercel/analytics/react'
import './app.css'

import ProtectedRoute from './components/routing/protectedRoute/protectedRoute.jsx'
import PublicRoute from './components/routing/publicRoute/publicRoute.jsx'
import RouteDataProviders from './components/routing/routeDataProviders/routeDataProviders.jsx'
import CookieBanner from './components/consent/cookieBanner.jsx'
import { useConsent } from './context/consentContext.jsx'
import { DeliverableProvider } from './context/deliverableContext.jsx'
import { recordVisit } from './utils/visitorMeasurement.js'

const DashboardPage = lazy(() => import('./pages/dashboardPage/dashboardPage.jsx'))
const ClientsPage = lazy(() => import('./pages/clientsPage/clientsPage.jsx'))
const ClientProfilePage = lazy(() => import('./pages/clientProfilePage/clientProfilePage.jsx'))
const LeadsPage = lazy(() => import('./pages/leadsPage/leadsPage.jsx'))
const LeadsProfilePage = lazy(() => import('./pages/leadsProfilePage/leadsProfilePage.jsx'))
const ProjectsPage = lazy(() => import('./pages/projectsPage/projectsPage.jsx'))
const TasksPage = lazy(() => import('./pages/tasksPage/tasksPage.jsx'))
const DocumentsPage = lazy(() => import('./pages/documentsPage/documentsPage.jsx'))
const SettingsPage = lazy(() => import('./pages/settingsPage/settingsPage.jsx'))
const DeliverablesPage = lazy(() => import('./pages/deliverablesPage/deliverablesPage.jsx'))
const ReviewPage = lazy(() => import('./pages/reviewPage/reviewPage.jsx'))
const PublicReviewPage = lazy(() => import('./pages/reviewPage/publicReviewPage.jsx'))
const BillingPage = lazy(() => import('./pages/billingsPage/billingsPage.jsx'))
const NotificationsPage = lazy(() => import('./pages/notificationsPage/notificationsPage.jsx'))
const ProfileSettingsPage = lazy(() => import('./pages/profileSettingsPage/profileSettingsPage.jsx'))
const WorkspaceSettingsPage = lazy(() => import('./pages/workspaceSettingsPage/workspaceSettingsPage.jsx'))
const MeetingsPage = lazy(() => import('./pages/meetingsPage/meetingsPage.jsx'))
const MeetingProvider = lazy(() => import('./context/meetingContext.jsx'))
const ProjectProfilePage = lazy(() => import('./pages/projectProfilePage/projectProfilePage.jsx'))
const TaskProfilePage = lazy(() => import('./pages/taskProfilePage/taskProfilePage.jsx'))
const LoginPage = lazy(() => import('./pages/loginPage/loginPage.jsx'))
const SignupPage = lazy(() => import('./pages/signupPage/signupPage.jsx'))
const ForgotPasswordPage = lazy(() => import('./pages/forgotPasswordPage/forgotPasswordPage.jsx'))
const ResetPasswordPage = lazy(() => import('./pages/resetPasswordPage/resetPasswordPage.jsx'))
const VerifyEmailPage = lazy(() => import('./pages/verifyEmailPage/verifyEmailPage.jsx'))
const NotificationSettingsPage = lazy(() => import('./pages/notificationSettingsPage/notificationSettingsPage.jsx'))
const AdminWaitlistPage = lazy(() => import('./pages/adminWaitlistPage/adminWaitlistPage.jsx'))
const ActionCenterPage = lazy(() => import('./pages/actionCenterPage/actionCenterPage.jsx'))
const FollowUpsPage = lazy(() => import('./pages/followUpsPage/followUpsPage.jsx'))
const AccountDeletedPage = lazy(() => import('./pages/accountDeletedPage/accountDeletedPage.jsx'))
const UnsubscribePage = lazy(() => import('./pages/unsubscribePage/unsubscribePage.jsx'))

import HomeRoute from './components/routing/homeRoute/homeRoute.jsx'

function App() {
  const { analytics, status } = useConsent()
  const location = useLocation()

  // App-side visit beacon for every route except the landing page,
  // which records its own "landing" surface after it mounts. The
  // once-per-day guard lives in recordVisit; consent is required.
  useEffect(() => {
    if (analytics && location.pathname !== '/') {
      recordVisit('app')
    }
  }, [analytics, location.pathname])

  return (
    <>
      <Suspense fallback={<div className="route-loading">Loading Rayern...</div>}>
        <Routes>
      {/* Root entry */}
      <Route
        path="/"
        element={<HomeRoute />}
      />

      {/* Public routes */}
      <Route element={<PublicRoute />}>
        <Route
          path="/login"
          element={<LoginPage />}
        />

        <Route
          path="/signup"
          element={<SignupPage />}
        />

        <Route
          path="/forgot-password"
          element={<ForgotPasswordPage />}
        />

        <Route
          path="/reset-password"
          element={<ResetPasswordPage />}
        />
      </Route>

      {/* Email verification. Deliberately outside PublicRoute: a freshly
          registered user is already holding a session, and must still be
          able to reach this screen (and its resend action). */}
      <Route
        path="/verify-email"
        element={<VerifyEmailPage />}
      />

      {/* Signed-out confirmation after an account deletion. Outside
          ProtectedRoute AND PublicRoute: it must never bounce the
          visitor back into the dashboard or the login redirect. */}
      <Route
        path="/account-deleted"
        element={<AccountDeletedPage />}
      />

      {/* Marketing-email unsubscribe. Outside PublicRoute AND ProtectedRoute:
          the link must work signed in or signed out, and must never land on
          the dashboard catch-all. */}
      <Route
        path="/unsubscribe"
        element={<UnsubscribePage />}
      />

      {/* Public client review */}
      <Route
        path="/public-review/:token"
        element={
          <DeliverableProvider loadOnMount={false}>
            <PublicReviewPage />
          </DeliverableProvider>
        }
      />

      {/* Protected routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RouteDataProviders />}>
        <Route
          path="/dashboard"
          element={<DashboardPage />}
        />

        <Route
          path="/clients/:id"
          element={<ClientProfilePage />}
        />

        <Route
          path="/clients"
          element={<ClientsPage />}
        />

        <Route
          path="/leads"
          element={<LeadsPage />}
        />

        <Route
          path="/leads/:id"
          element={<LeadsProfilePage />}
        />

        <Route
          path="/projects"
          element={<ProjectsPage />}
        />

        <Route
          path="/projects/:id"
          element={<ProjectProfilePage />}
        />

        <Route
          path="/tasks"
          element={<TasksPage />}
        />

        <Route
          path="/tasks/:id"
          element={<TaskProfilePage />}
        />

        <Route
          path="/meetings"
          element={
            <Suspense fallback={<div className="route-loading">Loading meetings...</div>}>
              <MeetingProvider>
                <MeetingsPage />
              </MeetingProvider>
            </Suspense>
          }
        />

        <Route
          path="/documents"
          element={<DocumentsPage />}
        />

        <Route
          path="/deliverables"
          element={<DeliverablesPage />}
        />

        <Route
          path="/review/:id"
          element={<ReviewPage />}
        />

        <Route
          path="/settings"
          element={<SettingsPage />}
        />

        <Route
          path="/settings/billing"
          element={<BillingPage />}
        />

        <Route
          path="/notifications"
          element={<NotificationsPage />}
        />

        <Route
          path="/settings/profile"
          element={<ProfileSettingsPage />}
        />

        <Route
          path="/settings/workspace"
          element={<WorkspaceSettingsPage />}
        />

        <Route
          path="/settings/notifications"
          element={<NotificationSettingsPage />}
        />

        <Route
          path="/admin/waitlist"
          element={<AdminWaitlistPage />}
        />

        <Route
          path="/action-center"
          element={<ActionCenterPage />}
        />

        <Route
          path="/follow-ups"
          element={<FollowUpsPage />}
        />

        <Route
          path="*"
          element={<DashboardPage />}
        />
        </Route>
      </Route>
        </Routes>
      </Suspense>

      {/* Vercel Analytics starts only after an analytics choice that
          allows it, and never after a rejection. */}
      {analytics ? <Analytics /> : null}

      <CookieBanner />

      {/* Announced to screen readers after a choice is saved. */}
      <p
        role="status"
        aria-live="polite"
        style={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          margin: '-1px',
          padding: 0,
          overflow: 'hidden',
          clip: 'rect(0 0 0 0)',
          whiteSpace: 'nowrap',
          border: 0,
        }}
      >
        {status}
      </p>
    </>
  )
}

export default App