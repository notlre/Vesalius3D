import Button from '../ui/Button'
import Reveal from '../ui/Reveal'
import CroppedFigure from './CroppedFigure'

// Counts come from the 3D models (the muscular model also holds tendons and fascia)
const STATS = [
  { label: 'Bones', value: '216' },
  { label: 'Muscles', value: '462' },
  { label: 'Regions', value: '5' },
]

export default function CtaSection() {
  return (
    <section aria-labelledby="cta-title" className="gutter grid gap-8 overflow-x-clip pt-14 app:grid-cols-2 app:pt-0">
      <div className="max-w-xl pb-4 app:self-center app:py-14">
        <Reveal as="p" className="m-0 mb-1 font-sans text-xs uppercase tracking-[0.14em] text-mut app:text-sm">
          Ready to explore?
        </Reveal>
        <Reveal delay={80}>
          <h2
            id="cta-title"
            className="m-0 font-sans text-[clamp(1.9rem,3.4vw,3rem)] font-bold uppercase leading-[0.98] tracking-tight text-ink"
          >
            Your anatomy
            <br /> journey starts here
          </h2>
        </Reveal>
        <Reveal
          as="p"
          delay={160}
          className="mb-7 mt-4 max-w-[34ch] font-sans text-base leading-[1.35] text-mut app:text-[clamp(0.95rem,1.2vw,1.1rem)]"
        >
          Get started with Vesalius3D and experience a new way to learn anatomy.
        </Reveal>
        <Reveal delay={240}>
          <Button to="/explore">Get started</Button>
        </Reveal>

        <dl className="m-0 mt-10 grid max-w-md grid-cols-3">
          {STATS.map(({ label, value }, i) => (
            <Reveal
              key={label}
              delay={320 + i * 100}
              className={`pr-4 ${i < STATS.length - 1 ? 'border-r border-line' : ''} ${i > 0 ? 'pl-5' : ''}`}
            >
              <dt className="font-sans text-xs uppercase tracking-wide text-mut">{label}</dt>
              <dd className="m-0 font-sans text-3xl font-bold text-ink">{value}</dd>
            </Reveal>
          ))}
        </dl>
      </div>

      {/* Same waist-up figure as the hero, bleeding off the bottom */}
      <Reveal from="right" distance={80} delay={150} className="flex justify-center self-end">
        <CroppedFigure pose="half" className="w-full max-w-sm app:h-[clamp(22rem,36vw,36rem)] app:w-auto app:shrink-0 app:max-w-none" />
      </Reveal>
    </section>
  )
}