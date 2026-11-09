import Hero from '../components/home/Hero'
import RegionsSection from '../components/home/RegionsSection'
import FeaturesBand from '../components/home/FeaturesBand'
import CtaSection from '../components/home/CtaSection'
import '../components/home/landing.css'

export default function Home() {
  return (
    <main id="main" className="landing flex-1">
      <Hero />
      <RegionsSection />
      <FeaturesBand />
      <CtaSection />
    </main>
  )
}
