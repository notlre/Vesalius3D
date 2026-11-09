import regionData from '../../data/regions.json'

const thumb = (system, id) => `/images/thumbs/${system}-${id}.webp`

/**
 * The five regions. A column of fading rows on tablet and desktop,
 * a horizontal strip on phones. The selected row has an accent fade and bar.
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
          <li key={id} style={{ animationDelay: `calc(${index + 2} * var(--motion-step))` }} className="motion-text motion-safe:animate-info-in shrink-0 app:shrink">
            <button
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(id)}
              className={`relative flex h-10 w-full items-center gap-3 rounded-xl pl-2 pr-5 text-left font-sans text-[13px] transition-colors before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-acc before:transition-opacity app:h-11 app:text-sm ${
                active
                  ? 'bg-linear-to-r from-acc/25 via-acc/10 to-transparent font-semibold text-ink before:opacity-100'
                  : 'font-medium text-mut before:opacity-0 hover:bg-linear-to-r hover:from-line hover:to-transparent hover:text-ink'
              }`}
            >
              <span className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-line app:size-8">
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