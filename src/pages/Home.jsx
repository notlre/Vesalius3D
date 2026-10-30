import { useState } from 'react'
import { useMediaQuery } from '../hooks/useMediaQuery'
import TravelFigure from '../components/home/TravelFigure'
import Hero from '../components/home/Hero'
import SystemsSection from '../components/home/SystemsSection'
import RegionsSection from '../components/home/RegionsSection'
import FeaturesBand from '../components/home/FeaturesBand'
import CtaSection from '../components/home/CtaSection'

export default function Home() {
  // Muscular first, as in the design
  const [system, setSystem] = useState('muscular')

  // The travelling figure is for wide screens and people who have not asked for less motion.
  // Everywhere else each section just shows its own static image.
  const wide = useMediaQuery('(min-width: 820px)')
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const travel = wide && !reduced

  return (
    <main id="main" className="flex-1">
      {travel && <TravelFigure system={system} />}
      <Hero travel={travel} />
      <SystemsSection travel={travel} system={system} onSystemChange={setSystem} />
      <RegionsSection />
      <FeaturesBand travel={travel} />
      <CtaSection travel={travel} />
    </main>
  )
}