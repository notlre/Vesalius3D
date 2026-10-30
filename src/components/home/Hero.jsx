import Button from '../ui/Button'
import FigureSlot from './FigureSlot'

export default function Hero({ travel }) {
  return (
    <section
      aria-labelledby="hero-title"
      className="gutter grid gap-6 py-10 app:h-[clamp(34rem,calc(100dvh-var(--header-h)),50rem)] app:grid-cols-2 app:py-0"
    >
      <div className="relative z-10 max-w-xl app:self-center">
        <p className="m-0 font-sans text-xs uppercase tracking-[0.14em] text-mut app:text-sm">Interactive 3D anatomy</p>
        <h1
          id="hero-title"
          className="m-0 font-sans text-[clamp(2.75rem,6.5vw,6rem)] font-extrabold leading-[1.05] tracking-tight text-ink"
        >
          VESALIUS3D
        </h1>
        <p className="m-0 mt-3 font-sans text-lg uppercase leading-[1.3] text-ink app:text-[clamp(1.1rem,1.7vw,1.5rem)]">
          Explore the human body
          <br className="hidden app:inline" /> in 3D. Learn the skeletal and
          <br className="hidden app:inline" /> muscular systems, interactively.
        </p>
        <p className="mb-8 mt-5 max-w-[32ch] font-sans text-base leading-[1.4] text-mut app:text-[clamp(0.95rem,1.15vw,1.1rem)]">
          Vesalius3D is a digital textbook that combines traditional anatomy knowledge with an interactive 3D model.
          Rotate, zoom, and explore the human body in stunning detail.
        </p>
        <Button to="/explore">Start exploring</Button>
      </div>

      <div className="flex justify-center app:items-center app:self-stretch app:py-4">
        <FigureSlot name="hero" pose="half" travel={travel} priority className="h-[26rem] app:h-[min(100%,58vw)]" />
      </div>
    </section>
  )
}