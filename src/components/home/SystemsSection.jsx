import Button from '../ui/Button'
import FigureSlot from './FigureSlot'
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
      className="relative z-10 mb-4 flex flex-col gap-2 self-start app:absolute app:right-0 app:top-3 app:mb-0"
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
            className="flex h-10 w-52 items-center gap-3 rounded-full border border-line bg-bg px-2.5 font-sans text-[13px] font-bold text-ink transition-colors hover:bg-white"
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

export default function SystemsSection({ travel, system, onSystemChange }) {
  return (
    <section
      aria-labelledby="systems-title"
      className="gutter grid gap-8 border-t border-line py-12 app:grid-cols-2 app:items-center"
    >
      <div className="max-w-xl">
        <p className="m-0 mb-1 font-sans text-xs uppercase tracking-[0.14em] text-mut app:text-sm">Explore</p>
        <h2
          id="systems-title"
          className="m-0 font-sans text-[clamp(2rem,3.6vw,3.25rem)] font-bold uppercase leading-[0.96] tracking-tight text-ink"
        >
          Skeletal &amp;
          <br /> muscular systems
        </h2>
        <p className="mb-8 mt-5 max-w-[36ch] font-sans text-base leading-[1.35] text-mut app:text-[clamp(1rem,1.35vw,1.25rem)]">
          Dive into the detailed structures of the human body. Rotate, zoom, and select parts of the 3D model to learn
          their names, functions, locations, and more.
        </p>
        <Button to="/explore">Explore the 3D model</Button>
      </div>

      <div className="relative flex flex-col items-center">
        <SystemSwitch system={system} onChange={onSystemChange} />
        <FigureSlot
          name="systems"
          pose={SYSTEM_POSE[system]}
          travel={travel}
          className="h-[26rem] app:h-[clamp(28rem,40vw,38rem)]"
        />
      </div>
    </section>
  )
}