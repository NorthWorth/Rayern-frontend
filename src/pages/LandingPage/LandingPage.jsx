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

import { recordVisit } from '../../utils/visitorMeasurement.js'

import styles from './LandingPage.module.css'

export default function LandingPage() {
  // First-party visitor measurement: fire-and-forget visit beacon with
  // surface "landing" so the dashboard can distinguish landing-page
  // visitors from SPA visitors. Never blocks rendering.
  useEffect(() => {
    recordVisit('landing')
  }, [])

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
