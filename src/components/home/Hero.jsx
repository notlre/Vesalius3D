import Button from '../ui/Button'
import CroppedFigure from './CroppedFigure'

export default function Hero() {
  return (
    <section aria-labelledby="hero-title" className="landing-section landing-split landing-hero">
      <div className="landing-hero-copy">
        <p className="landing-kicker">Interactive 3D anatomy</p>
        <h1 id="hero-title" className="landing-title">
          Explore<br />
          Human Anatomy<br />
          <em>in 3D</em>
        </h1>
        <p className="landing-copy">A digital anatomy textbook that brings the human body to life. Discover the skeletal and muscular systems in an interactive 3D model.</p>
        <Button to="/explore" className="landing-action">Start Exploring</Button>
      </div>
      <div className="landing-art landing-hero-art">
        <CroppedFigure pose="half" priority className="w-full" />
      </div>
    </section>
  )
}
