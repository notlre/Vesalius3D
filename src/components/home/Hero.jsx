import Button from '../ui/Button'
import CroppedFigure from './CroppedFigure'

export default function Hero() {
  return (
    <section aria-labelledby="hero-title" className="landing-section landing-split landing-hero">
      <div className="landing-hero-copy">
        <p className="landing-kicker">Interactive 3D anatomy</p>
        <h1 id="hero-title" className="landing-title">Explore human anatomy <em>in 3D</em></h1>
        <p className="landing-copy">Rotate, isolate, and take apart the skeletal and muscular systems in an interactive 3D viewer.</p>
        <Button to="/explore" className="landing-action">Start exploring</Button>
      </div>
      <div className="landing-art landing-hero-art">
        <CroppedFigure pose="half" priority className="w-full" />
      </div>
    </section>
  )
}
