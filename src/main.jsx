import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import App from './app.jsx'

import { AuthProvider } from './context/authContext.jsx'
import { ConsentProvider } from './context/consentContext.jsx'

import './index.css'

// Visit measurement runs from the mounted route (App for "app", the
// LandingPage for "landing") after analytics consent, so it cannot
// mislabel a landing visit and never delays render or auth restore.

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