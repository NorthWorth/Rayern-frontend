/**
 * Unsubscribe page: route + rendering.
 *
 * Campaign email links point at `${CLIENT_URL}/unsubscribe?token=…`.
 * Before this test existed, that path fell through to the dashboard
 * catch-all because the SPA had no route for it.
 *
 * Run: node scripts/unsubscribePage.test.mjs
 */
import { createServer } from 'vite'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement as h } from 'react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const clientRoot = path.resolve(__dirname, '..')

// The API client reads localStorage at module scope.
globalThis.localStorage ??= {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
  clear: () => {},
}
globalThis.window ??= globalThis
globalThis.window.addEventListener ??= () => {}
globalThis.window.removeEventListener ??= () => {}
globalThis.window.dispatchEvent ??= () => {}

let passed = 0
const failures = []

function check(label, fn) {
  try {
    fn()
    passed += 1
    console.log(`  ok   ${label}`)
  } catch (error) {
    failures.push(`${label}: ${error.message}`)
    console.log(`  FAIL ${label}\n       ${error.message}`)
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `expected ${expected}, got ${actual}`)
  }
}

const vite = await createServer({
  root: clientRoot,
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
})

try {
  console.log('\n== Routes ==')

  const app = readFileSync(path.join(clientRoot, 'src/app.jsx'), 'utf8')

  check('the SPA registers /unsubscribe', () => {
    assertEqual(/path="\/unsubscribe"/.test(app), true, 'no /unsubscribe route')
  })

  check('the route is not inside the protected block', () => {
    const routeIndex = app.indexOf('path="/unsubscribe"')
    const protectedIndex = app.indexOf('<Route element={<ProtectedRoute />}>')
    assertEqual(routeIndex >= 0 && routeIndex < protectedIndex, true,
      '/unsubscribe must sit before the protected routes')
  })

  console.log('\n== Rendering ==')

  const { default: UnsubscribePage } = await vite.ssrLoadModule(
    '/src/pages/unsubscribePage/unsubscribePage.jsx',
  )
  const cssModule = await vite.ssrLoadModule(
    '/src/pages/unsubscribePage/unsubscribePage.module.css',
  )
  const classes = cssModule.default ?? cssModule

  function renderAt(entry) {
    return renderToStaticMarkup(
      h(
        MemoryRouter,
        { initialEntries: [entry] },
        h(
          Routes,
          null,
          h(Route, {
            path: '/unsubscribe',
            element: h(UnsubscribePage),
          }),
          h(Route, {
            path: '*',
            element: h('div', null, 'dashboard catch-all'),
          }),
        ),
      ),
    )
  }

  const withToken = renderAt('/unsubscribe?token=abc.def')

  check('a token renders the page, not the catch-all', () => {
    assertEqual(withToken.includes('dashboard catch-all'), false, 'fell through')
    assertEqual(withToken.includes(`class="${classes.page}"`), true, 'page class missing')
    assertEqual(/Unsubscribing/.test(withToken), true, 'working copy missing')
  })

  const withoutToken = renderAt('/unsubscribe')

  check('a missing token renders the plain failure state', () => {
    assertEqual(/This link did not work/.test(withoutToken), true, 'failure copy missing')
    assertEqual(withoutToken.includes('/login'), true, 'no sign-in link')
  })

  check('the page calls the existing token endpoint', () => {
    const jsx = readFileSync(
      path.join(clientRoot, 'src/pages/unsubscribePage/unsubscribePage.jsx'),
      'utf8',
    )
    assertEqual(
      jsx.includes('/marketing-consent/unsubscribe?token='),
      true,
      'endpoint path missing',
    )
  })
} finally {
  await vite.close()
}

console.log(`\n${passed} passed, ${failures.length} failed`)

if (failures.length > 0) {
  for (const failure of failures) {
    console.error(failure)
  }
  process.exit(1)
}
