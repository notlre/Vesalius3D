import Button from '../ui/Button'
import Reveal from '../ui/Reveal'
import SegmentedPill from '../ui/SegmentedPill'
import CroppedFigure from './CroppedFigure'
import { SYSTEM_POSE } from '../../config/figures'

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

      <Reveal distance={12} delay={100} style={{ "--reveal-duration": "var(--duration-model)" }} className="relative flex flex-col items-center self-end">
        <SegmentedPill system={system} onChange={onSystemChange} className="relative z-10 mb-4 self-start app:absolute app:right-0 app:top-12 app:mb-0" />
        {/* Both figures share one cell; the two figures crossfade */}
        <div className="grid w-full justify-items-center">
          {Object.keys(SYSTEM_POSE).map((id) => {
            const active = system === id
            return (
              <div
                key={id}
                aria-hidden={!active}
                className={`col-start-1 row-start-1 w-full app:w-auto motion-safe:transition-[opacity,scale] motion-safe:duration-(--duration-model) motion-safe:ease-soft ${active ? 'opacity-100' : 'pointer-events-none opacity-0 motion-safe:scale-[.98]'}`}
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