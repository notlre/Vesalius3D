import Button from '../ui/Button'
import Reveal from '../ui/Reveal'
import CroppedFigure from './CroppedFigure'
import { SYSTEM_POSE } from '../../config/figures'

const OPTIONS = [
  { id: 'skeletal', label: 'Skeletal System' },
  { id: 'muscular', label: 'Muscular System' },
]

function SystemSwitch({ system, onChange }) {
  return (
    <div
      role="radiogroup"
      aria-label="Body system"
      className="relative z-10 mb-4 flex flex-col gap-2 self-start app:absolute app:right-0 app:top-12 app:mb-0"
    >
      {OPTIONS.map(({ id, label }) => {
        const selected = system === id
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(id)}
            className="flex h-10 w-52 items-center gap-3 rounded-full border border-line bg-bg px-2.5 font-sans text-[13px] font-bold text-ink transition-colors hover:border-mut hover:bg-pan"
          >
            <span className="grid size-5 place-items-center rounded-full border border-ink/40">
              <span className={`size-2.5 rounded-full ${selected ? 'bg-ink' : 'bg-transparent'}`} />
            </span>
            {label}
            <span aria-hidden="true" className="ml-auto size-6 rounded-full border border-line bg-white" />
          </button>
        )
      })}
    </div>
  )
}

export default function SystemsSection({ system, onSystemChange }) {
  return (
    <section
      aria-labelledby="systems-title"
      className="gutter grid gap-8 overflow-x-clip border-t border-line pt-12 app:grid-cols-2 app:pt-12"
    >
      <div className="max-w-xl pb-4 app:self-center app:pb-12">
        <Reveal as="p" className="m-0 mb-1 font-sans text-xs uppercase tracking-[0.14em] text-mut app:text-sm">
          Explore
        </Reveal>
        <Reveal delay={80}>
          <h2
            id="systems-title"
            className="m-0 font-sans text-[clamp(2rem,3.6vw,3.25rem)] font-bold uppercase leading-[0.96] tracking-tight text-ink"
          >
            Skeletal &amp;
            <br /> muscular systems
          </h2>
        </Reveal>
        <Reveal
          as="p"
          delay={160}
          className="mb-8 mt-5 max-w-[36ch] font-sans text-base leading-[1.35] text-mut app:text-[clamp(1rem,1.35vw,1.25rem)]"
        >
          Dive into the detailed structures of the human body. Rotate, zoom, and select parts of the 3D model to learn
          their names, functions, locations, and more.
        </Reveal>
        <Reveal delay={240}>
          <Button to="/explore">Explore the 3D model</Button>
        </Reveal>
      </div>

      <Reveal from="right" distance={80} delay={150} className="relative flex flex-col items-center self-end">
        <SystemSwitch system={system} onChange={onSystemChange} />
        {/* Both figures share one cell; the chosen one slides in, the other slides out to its own side */}
        <div className="grid w-full justify-items-center">
          {OPTIONS.map(({ id }, i) => {
            const active = system === id
            return (
              <div
                key={id}
                aria-hidden={!active}
                data-state={active ? 'in' : i === 0 ? 'left' : 'right'}
                style={{ '--reveal-dist': '60px' }}
                className="reveal col-start-1 row-start-1"
              >
                <CroppedFigure pose={SYSTEM_POSE[id]} className="w-full max-w-sm app:h-[clamp(22rem,33vw,34rem)] app:w-auto app:shrink-0 app:max-w-none" />
              </div>
            )
          })}
        </div>
      </Reveal>
    </section>
  )
}