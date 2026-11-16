import { Link } from 'react-router'
import { GithubIcon } from '../ui/Icons'

const LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Explore', to: '/choose-model' },
  { label: 'Features', to: '/#features' },
  { label: 'About', to: '/about' },
]

/** Site footer: wordmark, links, GitHub and copyright (as in the Figma footer row). */
export default function Footer({ compact = false }) {
  return (
    <footer className="gutter border-t border-line py-6">
      <div className={compact ? "flex min-h-11 items-center justify-center" : "flex flex-wrap items-center justify-between gap-x-8 gap-y-5 max-app:flex-col"}>
        {!compact && <Link to="/" className="justify-self-start font-sans text-xl font-bold tracking-tight text-ink">
          Vesalius<span className="landing-brand-accent">3D</span>
        </Link>}

        {!compact && <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-[clamp(1.5rem,3.6vw,3.25rem)] gap-y-2">
          {LINKS.map(({ label, to }) => (
            <Link
              key={label}
              to={to}
              className="flex min-h-11 items-center font-sans text-xs font-bold uppercase tracking-wide text-mut transition-colors hover:text-ink"
            >
              {label}
            </Link>
          ))}
        </nav>}

        <div className={`flex flex-wrap items-center justify-center gap-4 text-mut ${compact ? "justify-center" : ""}`}>
          <a
            href="https://github.com/notlre/Vesalius3D"
            target="_blank"
            rel="noreferrer"
            aria-label="Vesalius3D on GitHub"
            className="grid size-11 place-items-center transition-colors hover:text-ink"
          >
            <GithubIcon />
          </a>
          <p className="m-0 font-sans text-xs">© 2026 Vesalius3D. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}
