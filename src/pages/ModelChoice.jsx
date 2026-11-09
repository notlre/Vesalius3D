import { Link } from 'react-router'
import CroppedFigure from '../components/home/CroppedFigure'
import '../components/home/landing.css'
import './model-choice.css'

const SYSTEMS = [
  { id: 'skeletal', pose: 'skeleton', name: 'Skeletal system', description: 'Study the bones and joints that give the body its structure.' },
  { id: 'muscular', pose: 'muscle', name: 'Muscular system', description: 'See where muscles sit and how they connect across the body.' },
]

export default function ModelChoice() {
  return (
    <main id="main" className="landing flex-1">
      <section className="landing-section model-choice" aria-labelledby="model-choice-title">
        <header className="model-choice-intro">
          <h1 id="model-choice-title" className="landing-title">Choose an <em>anatomy view</em></h1>
          <p className="landing-copy">Pick a body system to open it in the interactive 3D viewer.</p>
        </header>
        <div className="model-choice-grid">
          {SYSTEMS.map(({ id, pose, name, description }) => (
            <Link key={id} to={`/explore?system=${id}`} className="model-choice-card" aria-label={`Explore ${name.toLowerCase()}`}>
              <CroppedFigure pose={pose} priority className="model-choice-figure" />
              <div className="model-choice-details">
                <h2>{name}</h2>
                <p>{description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  )
}
