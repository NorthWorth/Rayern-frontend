import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'

import {
  forgetUnconsentedStorage,
  readConsent,
  saveConsent,
  withdrawConsent,
} from '../utils/consent.js'
import { recordVisit } from '../utils/visitorMeasurement.js'

const ConsentContext = createContext(null)

export function ConsentProvider({ children }) {
  // Read once on load. A record from an older policy version reads as
  // null, so the banner asks again.
  const [record, setRecord] = useState(() => readConsent())
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false)
  const [status, setStatus] = useState('')

  // A browser that allowed analytics under an older policy still has its
  // id; a browser with no current choice keeps nothing optional. The
  // removed marketing-attribution keys are deleted here too.
  useEffect(() => {
    forgetUnconsentedStorage({ analytics: record?.analytics === true })
  }, [record])

  const decide = useCallback(({ analytics }) => {
    const saved = saveConsent({ analytics })

    setRecord(saved)
    setIsPreferencesOpen(false)
    setStatus(
      saved.analytics
        ? 'Your cookie choice is saved. Analytics is on.'
        : 'Your cookie choice is saved. Analytics is off.',
    )

    // Start the allowed measurement now, so the choice takes effect
    // without a reload. It is a no-op when analytics is not allowed.
    if (saved.analytics) {
      recordVisit()
    }
  }, [])

  const withdraw = useCallback(() => {
    const saved = withdrawConsent()

    setRecord(saved)
    setStatus('Analytics is off and its stored data is cleared.')
  }, [])

  const openPreferences = useCallback(() => {
    setIsPreferencesOpen(true)
  }, [])

  const value = useMemo(
    () => ({
      record,
      analytics: record?.analytics === true,
      isBannerVisible: !record || isPreferencesOpen,
      status,
      decide,
      withdraw,
      openPreferences,
    }),
    [record, isPreferencesOpen, status, decide, withdraw, openPreferences],
  )

  return (
    <ConsentContext.Provider value={value}>
      {children}
    </ConsentContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- hooks live beside their provider by project convention
export function useConsent() {
  const context = useContext(ConsentContext)

  if (!context) {
    throw new Error('useConsent must be used inside ConsentProvider')
  }

  return context
}
