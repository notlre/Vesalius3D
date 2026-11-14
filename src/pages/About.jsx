import Reveal from '../components/ui/Reveal'
import { ArrowRightIcon, GithubIcon } from '../components/ui/Icons'
import '../components/home/landing.css'
import './about.css'

const COVERAGE = [
  { value: '216', label: 'Skeletal structures' },
  { value: '563', label: 'Muscular-system parts', detail: '462 muscles, 14 tendons, and 87 fascia pieces' },
  { value: '05', label: 'Anatomical regions' },
]

export default function About() {
  return (
    <main id="main" className="landing about">
      <section className="about-hero" aria-labelledby="about-title">
        <div className="about-hero-grid">
          <div className="about-hero-copy">
            <Reveal once distance={16}>
              <p className="landing-kicker">About Vesalius3D</p>
            </Reveal>
            <Reveal once distance={16} delay={80}>
              <h1 id="about-title">An atlas built around <em>observation.</em></h1>
            </Reveal>
            <Reveal once distance={16} delay={160}>
              <p className="about-lede">
                Named after Andreas Vesalius, Vesalius3D treats anatomy as something to inspect from every angle—not only memorize from a page.
              </p>
            </Reveal>
          </div>

          <Reveal once distance={0} className="about-mark" aria-hidden="true">
            <span>V</span>
          </Reveal>
        </div>
      </section>

      <section className="about-section" aria-labelledby="namesake-title">
        <p className="about-section-number" aria-hidden="true">01</p>
        <div className="about-section-copy">
          <Reveal once distance={16}>
            <p className="landing-kicker">Why Vesalius</p>
            <h2 id="namesake-title">Look closely. Then understand.</h2>
          </Reveal>
          <Reveal once distance={16} delay={80}>
            <p>
              Andreas Vesalius helped place direct observation at the centre of anatomical study. His work asked learners to examine the body itself instead of relying only on inherited descriptions.
            </p>
            <p>
              Vesalius3D carries that principle into a digital space. Changing perspective helps turn separate structures into a clearer mental map of the whole body.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="about-section about-coverage" aria-labelledby="coverage-title">
        <p className="about-section-number" aria-hidden="true">02</p>
        <div>
          <Reveal once distance={16}>
            <p className="landing-kicker">Inside the atlas</p>
            <h2 id="coverage-title">Coverage, stated plainly.</h2>
          </Reveal>
          <dl className="about-ledger">
            {COVERAGE.map(({ value, label, detail }, index) => (
              <Reveal as="div" once distance={16} delay={index * 80} className="about-ledger-row" key={label}>
                <dt>{label}</dt>
                <dd className="about-ledger-value">{value}</dd>
                {detail && <dd className="about-ledger-detail">{detail}</dd>}
              </Reveal>
            ))}
          </dl>
        </div>
      </section>

      <section className="about-section" aria-labelledby="limits-title">
        <p className="about-section-number" aria-hidden="true">03</p>
        <div className="about-section-copy about-limit-grid">
          <div>
            <Reveal once distance={16}>
              <p className="landing-kicker">Designed with limits in view</p>
              <h2 id="limits-title">A learning model, not a clinical tool.</h2>
            </Reveal>
            <Reveal once distance={16} delay={80}>
              <p>
                Digital models simplify real anatomy so structures remain readable and useful for study. They cannot represent every individual variation or clinical condition.
              </p>
              <p>
                Vesalius3D does not provide medical advice, diagnosis, or a substitute for clinical training.
              </p>
              <p>
                Ask Vesalius is an anatomy study helper for adults. It retrieves this site's descriptions and can give
                incomplete or incorrect answers. Reference links identify background reading; linked pages are not
                automatically included in its knowledge base.
              </p>
              <p>
                Questions, recent conversation context, and the selected anatomy are sent to Google's Gemini API.
                Its unpaid service may use inputs and responses to improve Google products and may involve human review.
                Avoid personal or sensitive information. Vesalius3D keeps chat history in memory until you clear it
                or leave the page. Temporary usage counters, including a hashed network identifier, help limit abuse.
              </p>
            </Reveal>
          </div>
          <Reveal as="aside" once distance={16} delay={160} className="about-credit-note" aria-labelledby="credits-title">
            <h3 id="credits-title">Credits and sources</h3>
            <p>Model and image attribution is being verified and will be published here before release.</p>
          </Reveal>
        </div>
      </section>

      <section className="about-section about-development" aria-labelledby="development-title">
        <p className="about-section-number" aria-hidden="true">04</p>
        <div className="about-section-copy">
          <Reveal once distance={16}>
            <p className="landing-kicker">Open development</p>
            <h2 id="development-title">Built in the browser, improved in public.</h2>
          </Reveal>
          <Reveal once distance={16} delay={80}>
            <p>
              Vesalius3D is built with React and Three.js. Its source, development progress, and issue tracker are available on GitHub.
            </p>
            <a
              className="about-github"
              href="https://github.com/notlre/Vesalius3D"
              target="_blank"
              rel="noreferrer"
            >
              <GithubIcon size={20} />
              <span>View the project on GitHub</span>
              <ArrowRightIcon size={18} />
            </a>
          </Reveal>
        </div>
      </section>
    </main>
  )
}
