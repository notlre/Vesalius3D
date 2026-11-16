import regionData from '../../data/regions.json'

const thumb = (system, id) => `/images/thumbs/${system}-${id}.webp`

/**
 * The five regions. Floating pill controls match the landing page's region labels.
 */
export default function RegionList({ system, region, onSelect }) {
  return (
    <ul
      aria-label="Regions"
      className="m-0 flex list-none gap-1 overflow-x-auto p-0 pb-1 app:flex-col app:overflow-visible app:pb-0"
    >
      {regionData.regions.map(({ id, [system]: text }, index) => {
        const active = region === id
        return (
          <li key={id} style={{ animationDelay: `${index * 45}ms` }} className="motion-safe:animate-region-in shrink-0 app:shrink">
            <button
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(id)}
              className="explore-region-button"
            >
              <span className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-white app:size-8">
                <img
                  src={thumb(system, id)}
                  alt=""
                  width="256"
                  height="256"
                  loading="lazy"
                  decoding="async"
                  className="size-full object-contain"
                />
              </span>
              <span className="whitespace-nowrap">{text.label}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
