import Button from '../ui/Button'
import Reveal from '../ui/Reveal'

export default function CtaSection() {
  return (
    <section className="landing-section landing-closing" aria-labelledby="cta-title">
      <Reveal once distance={14}>
        <h2 id="cta-title" className="landing-title">Begin your <em>anatomy study</em></h2>
        <p className="landing-copy">Start with the whole body, then zoom in on a structure.</p>
        <Button to="/explore" className="landing-action">Open the 3D viewer</Button>
      </Reveal>
    </section>
  )
}
