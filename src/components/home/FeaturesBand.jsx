import Reveal from '../ui/Reveal'
import { POSES } from '../../config/figures'

const iconProps = {
  viewBox: '0 0 24 24',
  width: 24,
  height: 24,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
}

const TOOLS = [
  {
    name: 'Take it apart',
    text: 'Click a region and its parts separate so you can see each one.',
    icon: (
      <svg {...iconProps}>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    name: 'Click any part',
    text: 'A label and short definition appear beside the model.',
    icon: (
      <svg {...iconProps}>
        <path d="M6 3l12 6.5-5.2 1.7L11 17z" />
        <path d="M13 13l4.5 5" />
      </svg>
    ),
  },
  {
    name: 'Ask Vesalius',
    text: 'A chat helper for the skeletal and muscular systems.',
    icon: (
      <svg {...iconProps}>
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
      </svg>
    ),
  },
]

export default function FeaturesBand() {
  return (
    <section
      id="features"
      aria-labelledby="features-title"
      className="relative flex flex-col overflow-clip bg-band text-band-ink app:h-[clamp(34rem,50vw,46rem)]"
    >
      <div className="gutter py-12 app:my-auto app:max-w-[52%] app:py-0">
        <Reveal as="p" className="m-0 mb-1 font-sans text-xs uppercase tracking-[0.14em] text-band-ink app:text-sm">
          Features
        </Reveal>
        <Reveal delay={80}>
          <h2
            id="features-title"
            className="m-0 font-sans text-[clamp(2rem,3.6vw,3.25rem)] font-bold uppercase leading-[0.94] tracking-tight text-white"
          >
            Built for
            <br /> better learning
          </h2>
        </Reveal>
        <Reveal
          as="p"
          delay={160}
          className="mb-8 mt-4 max-w-[38ch] font-sans text-base leading-[1.4] app:text-[clamp(0.95rem,1.2vw,1.1rem)]"
        >
          More than just a 3D model, Vesalius3D gives you the tools to understand anatomy in a deeper, more visual and
          interactive way.
        </Reveal>
        <ul className="m-0 flex max-w-[34ch] list-none flex-col gap-5 p-0 app:max-w-[40ch]">
          {TOOLS.map(({ name, text, icon }, i) => (
            <Reveal as="li" key={name} delay={240 + i * 120} className="flex gap-4">
              <span className="grid size-14 shrink-0 place-items-center rounded-full border border-band-ink/70 text-white app:size-16">
                {icon}
              </span>
              <span className="pt-1 font-sans">
                <span className="block text-base font-bold text-white">{name}</span>
                <span className="mt-0.5 block text-sm leading-[1.4]">{text}</span>
              </span>
            </Reveal>
          ))}
        </ul>
      </div>

      {/* Flush to the right and bottom edges: the side view is cut off there by design */}
      <Reveal
        from="right"
        distance={100}
        delay={150}
        className="ml-auto h-[24rem] app:absolute app:bottom-0 app:right-0 app:h-full"
      >
        <img
          src={POSES.profile.src}
          alt={POSES.profile.alt}
          width="1024"
          height="1536"
          loading="lazy"
          decoding="async"
          className="size-full object-contain object-bottom-right"
        />
      </Reveal>
    </section>
  )
}