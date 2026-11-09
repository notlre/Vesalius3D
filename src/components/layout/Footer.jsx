import { Link } from 'react-router'
import { GithubIcon } from '../ui/Icons'

const LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Explore', to: '/explore' },
  { label: 'Features', to: '/#features' },
  { label: 'About', to: '/about' },
]

/** Site footer: wordmark, links, GitHub and copyright (as in the Figma footer row). */
export default function Footer({ compact = false }) {
  return (
    <footer className="gutter border-t border-line py-6 app:py-0">
      <div className="flex flex-col items-center gap-5 app:h-[4.5rem] app:grid app:grid-cols-[1fr_auto_1fr] app:gap-0">
        <Link to="/" className="justify-self-start font-sans text-xl font-bold tracking-tight text-ink">
          {compact ? <>Vesalius<span className="landing-brand-accent">3D</span></> : "VESALIUS3D"}
        </Link>

        {!compact && <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-[clamp(1.5rem,3.6vw,3.25rem)] gap-y-2">
          {LINKS.map(({ label, to }) => (
            <Link
              key={label}
              to={to}
              className="font-sans text-xs font-bold uppercase tracking-wide text-mut transition-colors hover:text-ink"
            >
              {label}
            </Link>
          ))}
        </nav>}

        <div className={`flex items-center gap-4 justify-self-end text-mut ${compact ? "app:col-start-3" : ""}`}>
          <a
            href="https://github.com/notlre/Vesalius3D"
            target="_blank"
            rel="noreferrer"
            aria-label="Vesalius3D on GitHub"
            className="transition-colors hover:text-ink"
          >
            <GithubIcon />
          </a>
          <p className="m-0 font-sans text-xs">© 2026 Vesalius3D. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}
