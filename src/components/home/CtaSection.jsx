import Button from '../ui/Button'
import Reveal from '../ui/Reveal'

export default function CtaSection() {
  return (
    <section className="landing-section landing-closing" aria-labelledby="cta-title">
      <Reveal once distance={14}>
        <h2 id="cta-title" className="landing-title">Begin Your <em>Anatomy Journey</em></h2>
        <p className="landing-copy">Explore, learn, and understand the human body in a more visual and interactive way.</p>
        <Button to="/explore" className="landing-action">Get Started</Button>
      </Reveal>
    </section>
  )
}
