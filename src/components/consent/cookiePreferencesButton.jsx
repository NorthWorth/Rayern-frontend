import { useConsent } from '../../context/consentContext.jsx'

/**
 * Lasting entry point to the cookie choices. A button in the footer or
 * the sidebar opens the banner again, showing the saved choice, so
 * consent can be withdrawn long after it was given.
 */
export default function CookiePreferencesButton({ className = '', children }) {
  const { openPreferences } = useConsent()

  return (
    <button
      type="button"
      className={className}
      onClick={openPreferences}
    >
      {children ?? 'Cookie preferences'}
    </button>
  )
}
