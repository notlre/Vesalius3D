import Button from '../ui/Button'
import Reveal from '../ui/Reveal'
import CroppedFigure from './CroppedFigure'

export default function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="gutter grid gap-6 overflow-x-clip pt-10 app:h-[clamp(34rem,calc(100dvh-var(--header-h)),50rem)] app:grid-cols-2 app:pt-0"
    >
      <div className="relative z-10 max-w-xl pb-4 app:self-center app:pb-0">
        <Reveal as="p" className="m-0 font-sans text-xs uppercase tracking-[0.14em] text-mut app:text-sm">
          Interactive 3D anatomy
        </Reveal>
        <Reveal delay={80}>
          <h1
            id="hero-title"
            className="m-0 font-sans text-[clamp(2.75rem,6.5vw,6rem)] font-extrabold leading-[1.05] tracking-tight text-ink"
          >
            VESALIUS3D
          </h1>
        </Reveal>
        <Reveal
          as="p"
          delay={160}
          className="m-0 mt-3 font-sans text-lg uppercase leading-[1.3] text-ink app:text-[clamp(1.1rem,1.7vw,1.5rem)]"
        >
          Explore the human body
          <br className="hidden app:inline" /> in 3D. Learn the skeletal and
          <br className="hidden app:inline" /> muscular systems, interactively.
        </Reveal>
        <Reveal
          as="p"
          delay={240}
          className="mb-8 mt-5 max-w-[32ch] font-sans text-base leading-[1.4] text-mut app:text-[clamp(0.95rem,1.15vw,1.1rem)]"
        >
          Vesalius3D is a digital textbook that combines traditional anatomy knowledge with an interactive 3D model.
          Rotate, zoom, and explore the human body in stunning detail.
        </Reveal>
        <Reveal delay={320}>
          <Button to="/explore">Start exploring</Button>
        </Reveal>
      </div>

      {/* Waist-up figure, bleeding off the bottom of the hero */}
      <Reveal from="right" distance={80} delay={150} className="flex justify-center self-end app:h-full app:items-end app:self-stretch">
        <CroppedFigure pose="half" priority className="w-full max-w-sm app:h-[min(100%,40vw)] app:w-auto app:shrink-0 app:max-w-none" />
      </Reveal>
    </section>
  )
}