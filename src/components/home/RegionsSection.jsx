import { Link } from 'react-router'
import Reveal from '../ui/Reveal'
import { ArrowRightIcon } from '../ui/Icons'
import { POSES } from '../../config/figures'
import { LANDING_REGIONS } from '../../data/landingRegions'

// Crop a figure image so the point (cx, cy) sits in the middle of the card picture.
// The picture area is 142:146, and the image is 2:3, so the vertical offset uses 1.5 * 142/146.
function cropStyle({ cx, cy, zoom }) {
  return {
    width: `${zoom * 100}%`,
    left: `${50 - cx * zoom * 100}%`,
    top: `${50 - cy * zoom * 100 * 1.5 * (142 / 146)}%`,
  }
}

export default function RegionsSection() {
  return (
    <section aria-labelledby="regions-title" className="gutter border-t border-line py-12">
      <Reveal className="mb-8 flex flex-col gap-4 app:flex-row app:items-center app:justify-between">
        <div>
          <p className="m-0 mb-1 font-sans text-xs uppercase tracking-[0.14em] text-mut app:text-sm">Anatomy regions</p>
          <h2
            id="regions-title"
            className="m-0 font-sans text-[clamp(2rem,3.8vw,3.4rem)] font-bold uppercase leading-none tracking-tight text-ink"
          >
            Learn by region
          </h2>
        </div>
        <p className="m-0 max-w-[24ch] font-sans text-sm leading-[1.55] text-mut app:text-[clamp(0.875rem,1.05vw,1rem)]">
          Jump to a specific region of the full anatomy model.
        </p>
        <Link
          to="/explore"
          aria-label="Open the full anatomy model"
          className="hidden items-center text-ink app:flex"
        >
          <span className="h-px w-36 bg-ink/50" />
          <ArrowRightIcon size={18} className="-ml-2" />
        </Link>
      </Reveal>

      <ul className="m-0 flex list-none snap-x gap-4 overflow-x-auto p-0 pb-2 md:grid md:grid-cols-3 md:overflow-visible lg:grid-cols-5">
        {LANDING_REGIONS.map((region, i) => (
          <Reveal as="li" key={region.id} delay={i * 100} className="w-[58%] shrink-0 snap-start sm:w-[38%] md:w-auto">
            <Link
              to={`/explore?region=${region.id}`}
              className="group block overflow-hidden rounded-[1.1rem] border border-line bg-bg transition-shadow hover:shadow-[0_10px_30px_-12px_rgb(11_18_25/0.25)]"
            >
              <div className="relative aspect-[142/146] overflow-hidden">
                <img
                  src={POSES[region.pose].src}
                  alt=""
                  width="1024"
                  height="1536"
                  loading="lazy"
                  decoding="async"
                  className="absolute max-w-none transition-transform duration-500 group-hover:scale-105"
                  style={cropStyle(region)}
                />
              </div>
              <div className="flex h-14 items-center justify-between pl-4 pr-3">
                <span className="font-sans text-sm font-bold text-ink">{region.label}</span>
                <span className="grid size-8 place-items-center rounded-full border border-line bg-white text-black">
                  <ArrowRightIcon size={15} />
                </span>
              </div>
            </Link>
          </Reveal>
        ))}
      </ul>
    </section>
  )
}