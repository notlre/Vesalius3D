import regionData from '../../data/regions.json'

const regionIcons = {
  'head-and-neck': '/images/regions/head-and-neck.png',
  'chest-and-upper-back': '/images/regions/chest-and-upper-back.png',
  'abdomen-and-lower-back': '/images/regions/pelvis-and-lower-back.svg',
  'arm-and-hand': '/images/regions/arm-and-hand.svg',
  'leg-and-foot': '/images/regions/leg-and-foot.svg',
}

/**
 * The five regions, presented as compact rows inside the Regions card.
 */
export default function RegionList({ system, region, onSelect }) {
  return (
    <ul
      aria-label="Regions"
      className="explore-region-list m-0 flex list-none gap-1 overflow-x-auto p-0 pb-1 app:flex-col app:overflow-visible app:pb-0"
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
              <span className="explore-card-icon">
                <img
                  src={regionIcons[id]}
                  alt=""
                  width="128"
                  height="128"
                  decoding="async"
                  className="explore-region-icon"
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
