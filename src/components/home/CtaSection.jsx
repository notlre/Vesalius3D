import Button from '../ui/Button'
import FigureSlot from './FigureSlot'

// Counts come from the 3D models (the muscular model also holds tendons and fascia)
const STATS = [
  { label: 'Bones', value: '216' },
  { label: 'Muscles', value: '462' },
  { label: 'Regions', value: '5' },
]

export default function CtaSection({ travel }) {
  return (
    <section aria-labelledby="cta-title" className="gutter grid gap-8 py-14 app:grid-cols-2 app:items-center">
      <div className="max-w-xl">
        <p className="m-0 mb-1 font-sans text-xs uppercase tracking-[0.14em] text-mut app:text-sm">Ready to explore?</p>
        <h2
          id="cta-title"
          className="m-0 font-sans text-[clamp(1.9rem,3.4vw,3rem)] font-bold uppercase leading-[0.98] tracking-tight text-ink"
        >
          Your anatomy
          <br /> journey starts here
        </h2>
        <p className="mb-7 mt-4 max-w-[34ch] font-sans text-base leading-[1.35] text-mut app:text-[clamp(0.95rem,1.2vw,1.1rem)]">
          Get started with Vesalius3D and experience a new way to learn anatomy.
        </p>
        <Button to="/explore">Get started</Button>

        <dl className="m-0 mt-10 grid max-w-md grid-cols-3">
          {STATS.map(({ label, value }, i) => (
            <div key={label} className={`pr-4 ${i < STATS.length - 1 ? 'border-r border-line' : ''} ${i > 0 ? 'pl-5' : ''}`}>
              <dt className="font-sans text-xs uppercase tracking-wide text-mut">{label}</dt>
              <dd className="m-0 font-sans text-3xl font-bold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex justify-center">
        <FigureSlot
          name="cta"
          pose="half"
          travel={travel}
          imgClassName="opacity-60"
          className="h-[22rem] app:h-[clamp(24rem,32vw,30rem)]"
        />
      </div>
    </section>
  )
}