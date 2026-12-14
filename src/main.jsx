import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import App from './app.jsx'

import { AuthProvider } from './context/authContext.jsx'
import { ConsentProvider } from './context/consentContext.jsx'
import { recordVisit } from './utils/visitorMeasurement.js'

import './index.css'

// Application-side visit beacon (surface "app"): one per browser per
// UTC day, fire-and-forget, never awaited so it cannot delay render
// or block the auth flow. The landing page records itself separately
// with surface "landing".
//
// Gated inside the module: with no analytics consent it sends nothing.
recordVisit()

// Register the PWA service worker in production builds only, after
// the app has rendered, so it can never delay or break first load.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // A failed registration must never affect the app itself.
    })
  })
}

ReactDOM.createRoot(
  document.getElementById('root'),
).render(
  <StrictMode>
    <BrowserRouter>
      <ConsentProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ConsentProvider>
    </BrowserRouter>
  </StrictMode>,
)