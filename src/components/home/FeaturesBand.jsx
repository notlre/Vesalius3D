import { Link } from 'react-router'
import Reveal from '../ui/Reveal'
import { ArrowRightIcon } from '../ui/Icons'
import { POSES } from '../../config/figures'

const TOOLS = [
  ['Take parts apart', 'Use the slider to separate parts of a selected region.', 'chest-and-upper-back'],
  ['Isolate a region', 'Hide the rest of the body to study one region at a time.', 'arm-and-hand'],
  ['Label parts', 'Show the names of structures on the model.', 'head-and-neck'],
]

export default function FeaturesBand() {
  return (
    <section id="features" className="landing-section landing-split landing-features" aria-labelledby="features-title">
      <Reveal once distance={16}>
        <p className="landing-kicker">Key features</p>
        <h2 id="features-title" className="landing-title">More than a <em>3D model</em></h2>
        <ul className="landing-tools">
          {TOOLS.map(([name, text, region], index) => (
            <li key={name}>
              <Link to={`/explore?system=muscular&region=${region}`}>
                <span className="landing-tool-number" aria-hidden="true">0{index + 1}</span>
                <span><strong>{name}</strong><small>{text}</small></span>
                <ArrowRightIcon size={18} />
              </Link>
            </li>
          ))}
        </ul>
      </Reveal>
      <Reveal once distance={20} className="landing-art landing-profile">
        <img src={POSES.profile.src} alt={POSES.profile.alt} width="1024" height="1536" loading="lazy" decoding="async" />
      </Reveal>
    </section>
  )
}
