import Button from '../ui/Button'
import Reveal from '../ui/Reveal'
import CroppedFigure from './CroppedFigure'

export default function Hero() {
  return (
    <section aria-labelledby="hero-title" className="landing-section landing-split landing-hero">
      <Reveal className="landing-hero-copy landing-sequence">
        <p className="landing-kicker">Interactive 3D anatomy</p>
        <h1 id="hero-title" className="landing-title">
          <span>Explore</span><br />
          <span>Human Anatomy</span><br />
          <em>in 3D</em>
        </h1>
        <p className="landing-copy">A digital anatomy textbook that brings the human body to life. Discover the skeletal and muscular systems in an interactive 3D model.</p>
        <Button to="/choose-model" className="landing-action">Start Exploring</Button>
      </Reveal>
      <Reveal distance={18} style={{ "--reveal-duration": "var(--duration-model)" }} className="landing-art landing-hero-art">
        <CroppedFigure pose="half" priority className="w-full" />
      </Reveal>
    </section>
  )
}
