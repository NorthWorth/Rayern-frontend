import { useEffect } from 'react'

import Navbar from './components/Navbar/Navbar.jsx'
import Hero from './components/Hero/Hero.jsx'
import AboutRayern from './components/AboutRayern/AboutRayern.jsx'
import Problem from './components/Problem/Problem.jsx'
import Features from './components/Features/Features.jsx'
import HowItWorks from './components/HowItWorks/HowItWorks.jsx'
import Benefits from './components/Benefits/Benefits.jsx'
import ProductPreview from './components/ProductPreview/ProductPreview.jsx'
import CTA from './components/CTA/CTA.jsx'
import Footer from './components/Footer/Footer.jsx'

import { useConsent } from '../../context/consentContext.jsx'
import { recordVisit } from '../../utils/visitorMeasurement.js'

import styles from './LandingPage.module.css'

export default function LandingPage() {
  const { analytics } = useConsent()

  // First-party visitor measurement: fire-and-forget visit beacon with
  // surface "landing" so the dashboard can distinguish landing-page
  // visitors from SPA visitors. Re-runs when the banner enables
  // analytics; the once-per-day guard prevents duplicates.
  useEffect(() => {
    if (analytics) {
      recordVisit('landing')
    }
  }, [analytics])

  return (
    <div className={styles.page}>
      <Navbar />

      <main>
        <Hero />
        <AboutRayern />
        <Problem />
        <Features />
        <HowItWorks />
        <Benefits />
        <ProductPreview />
        <CTA />
      </main>

      <Footer />
    </div>
  )
}
