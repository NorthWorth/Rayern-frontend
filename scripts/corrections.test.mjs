/**
 * Rayern UX & functional corrections — client regression checks.
 *
 * Static/source-level assertions for the parts that are purely
 * presentational or wiring:
 *   1. Quick Actions opens a modal of existing destinations, and
 *      Meetings is an explicit, non-navigating "Coming soon" entry.
 *   2. Workspace branding UI reflects server entitlement state instead
 *      of a hard-coded "Enabled".
 *   3. Account settings persist phone/role/timezone and offer a real
 *      verification action; the verification link route exists.
 *   5/6. Review pages consume submitted images and never print a real
 *      client name.
 *
 * Run: node --test scripts/corrections.test.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const clientRoot = path.resolve(__dirname, '..')

const read = (relative) =>
  readFileSync(path.join(clientRoot, relative), 'utf8')

const dashboard = read('src/pages/dashboardPage/dashboardPage.jsx')
const app = read('src/app.jsx')
const profile = read('src/pages/profileSettingsPage/profileSettingsPage.jsx')
const workspace = read(
  'src/pages/workspaceSettingsPage/workspaceSettingsPage.jsx',
)
const publicReview = read('src/pages/reviewPage/publicReviewPage.jsx')
const review = read('src/pages/reviewPage/reviewPage.jsx')
const deliverables = read('src/pages/deliverablesPage/deliverablesPage.jsx')
const main = read('src/main.jsx')
const landing = read('src/pages/LandingPage/LandingPage.jsx')
const notificationSettings = read(
  'src/pages/notificationSettingsPage/notificationSettingsPage.jsx',
)
const signup = read('src/pages/signupPage/signupPage.jsx')

test('Quick Actions opens a modal instead of navigating to Add Client', () => {
  const buttonBlock = dashboard.slice(
    dashboard.indexOf('aria-label="Open quick actions"'),
    dashboard.indexOf('aria-label="Open quick actions"') + 400,
  )

  assert.match(buttonBlock, /setIsQuickActionsOpen\(true\)/)
  assert.doesNotMatch(buttonBlock, /navigate\('\/clients\?create=1'\)/)
  assert.match(dashboard, /<Modal[\s\S]*?title="Quick actions"/)
  assert.match(dashboard, /subtitle="Get started"/)
})

test('Quick Actions lists all eight entries from the brief', () => {
  for (const label of [
    'Add client',
    'Meetings',
    'New task',
    'New project',
    'Create deliverable',
    'Review deliverables',
    'Upload document',
    'View clients',
  ]) {
    assert.ok(
      dashboard.includes(`label: '${label}'`),
      `missing quick action: ${label}`,
    )
  }
})

test('each available quick action targets an existing route', () => {
  const targets = [
    ...dashboard.matchAll(/to: '([^']+)'/g),
  ].map((match) => match[1])

  assert.ok(targets.length >= 7, `expected destinations, got ${targets.length}`)

  for (const target of targets) {
    const route = target.split('?')[0]

    assert.ok(
      app.includes(`path="${route}"`),
      `quick action target ${target} has no route`,
    )
  }
})

test('Meetings is marked coming soon and cannot navigate', () => {
  const meetingsBlock = dashboard.slice(
    dashboard.indexOf("label: 'Meetings'"),
    dashboard.indexOf("label: 'Meetings'") + 200,
  )

  assert.match(meetingsBlock, /comingSoon: true/)
  assert.match(meetingsBlock, /to: null/)
  assert.match(meetingsBlock, /Coming soon to Rayern/)
  assert.match(dashboard, /disabled=\{Boolean\(action\.comingSoon\)\}/)
  assert.match(dashboard, /if \(!action\.to\) \{\s*return/)
})

test('workspace branding UI is driven by server entitlement state', () => {
  assert.doesNotMatch(
    workspace,
    /<span className=\{styles\.enabledBadge\}>\s*Enabled\s*<\/span>/,
    'branding still renders a hard-coded Enabled badge',
  )
  assert.match(workspace, /brandingAvailable/)
  assert.match(workspace, /brandingEnabled: next/)
  assert.match(workspace, /\.get\('\/workspace'\)/)
  assert.match(workspace, /disabled=\{[\s\S]*?!branding\.available/)
  assert.match(workspace, /Upgrade required/)
})

test('account settings no longer claim to save locally', () => {
  assert.doesNotMatch(profile, /Saved locally for now/)
})

test('account settings persist phone, role and timezone through the API', () => {
  const patchBlock = profile.slice(
    profile.indexOf("api.patch('/profile'"),
    profile.indexOf("api.patch('/profile'") + 400,
  )

  for (const field of ['firstName', 'lastName', 'phone', 'role', 'timezone']) {
    assert.match(
      patchBlock,
      new RegExp(`${field}:`),
      `save payload is missing ${field}`,
    )
  }

  assert.match(profile, /\.get\('\/profile'\)/)
  assert.match(profile, /Saved to your account/)
})

test('account settings offers a real verify-email action', () => {
  assert.match(profile, /\/auth\/resend-verification/)
  assert.match(profile, /Verify email/)
  assert.match(profile, /alreadyVerified/)
})

test('the verification link route and page exist', () => {
  assert.match(app, /path="\/verify-email"/)

  const verifyPagePath = path.join(
    clientRoot,
    'src/pages/verifyEmailPage/verifyEmailPage.jsx',
  )

  assert.ok(existsSync(verifyPagePath), 'verification page is missing')

  const verifyPage = readFileSync(verifyPagePath, 'utf8')

  assert.match(verifyPage, /\.post\('\/auth\/verify-email'/)

  // Success is only shown after the API confirms the token, and the token
  // is never persisted client-side.
  assert.ok(
    verifyPage.indexOf("setStatus('verified')") >
      verifyPage.indexOf(".post('/auth/verify-email'"),
    'the page must not report success before the API confirms the token',
  )
  assert.doesNotMatch(verifyPage, /localStorage|sessionStorage/)
})

test('public review page never prints the client name', () => {
  assert.doesNotMatch(
    publicReview,
    /client\?\.name/,
    'public review still reads client.name',
  )
  assert.doesNotMatch(publicReview, /Prepared for\{' '\}\s*<strong>\s*\{/, 'client name still rendered')
  assert.match(publicReview, /Prepared for <strong>Client<\/strong>/)
  assert.doesNotMatch(
    publicReview,
    /document\.title/,
    'public page must not set a client-derived title',
  )
})

test('public review page renders submitted images and keeps the empty state', () => {
  assert.match(publicReview, /deliverable\.images\.filter/)
  assert.match(publicReview, /images\.map/)
  assert.match(publicReview, /No images were attached to this submission/)
})

test('internal review page renders images from the submission or live record', () => {
  assert.match(review, /submission\.images/)
  assert.match(review, /displayImages\.length > 0/)
})

test('a failed image upload is reported instead of silently dropped', () => {
  assert.match(deliverables, /the image could not be uploaded/)
  assert.doesNotMatch(
    deliverables,
    /catch \{\s*\/\/ The deliverable itself saved successfully;/,
    'upload failures are still swallowed',
  )
})

test('public review shows workspace branding only when the API sends it', () => {
  assert.match(publicReview, /workspaceBranding\?\.name/)
  assert.match(publicReview, /: 'Rayern'/)
})

test('signup uses the Rayern brand, not RATERN', () => {
  assert.doesNotMatch(signup, /RATERN/)
  assert.match(signup, /<strong>Rayern<\/strong>/)
})

test('notification settings do not pretend to save preferences', () => {
  assert.doesNotMatch(notificationSettings, /preferences saved/i)
  assert.match(notificationSettings, /cannot be saved/)
  assert.match(notificationSettings, /not connected yet/)
  assert.match(notificationSettings, /disabled/)
  assert.doesNotMatch(notificationSettings, /<form\b/)
})

test('visit beacons use the mounted route surface, not an app default', () => {
  assert.doesNotMatch(main, /recordVisit\(/)
  assert.match(app, /location\.pathname !== '\/'/)
  assert.match(app, /recordVisit\('app'\)/)
  assert.match(landing, /recordVisit\('landing'\)/)
  assert.match(landing, /analytics/)
})
