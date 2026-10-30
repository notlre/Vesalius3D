import { useState } from 'react'
import Hero from '../components/home/Hero'
import SystemsSection from '../components/home/SystemsSection'
import RegionsSection from '../components/home/RegionsSection'
import FeaturesBand from '../components/home/FeaturesBand'
import CtaSection from '../components/home/CtaSection'

export default function Home() {
  // Muscular first, as in the design
  const [system, setSystem] = useState('muscular')

  return (
    <main id="main" className="flex-1">
      <Hero />
      <SystemsSection system={system} onSystemChange={setSystem} />
      <RegionsSection />
      <FeaturesBand />
      <CtaSection />
    </main>
  )
}