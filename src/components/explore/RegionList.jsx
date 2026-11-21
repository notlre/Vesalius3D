import regionData from '../../data/regions.json'
import { learnPartsFor } from '../../utils/learn'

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
export default function RegionList({ system, region, onSelect, progressForRegion, locked = false }) {
  return (
    <ul
      aria-label="Regions"
      className="explore-region-list m-0 flex list-none gap-1 overflow-x-auto p-0 pb-1 app:flex-col app:overflow-visible app:pb-0"
    >
      {regionData.regions.map(({ id, [system]: text }) => {
        const active = region === id
        const total = learnPartsFor(system, id).length
        const progress = progressForRegion(system, id, total)
        const status = progress.percentage === 100
          ? `All ${total} major parts`
          : progress.started ? `${progress.correct} of ${total} major parts` : 'Not started'
        return (
          <li key={id} className="shrink-0 app:shrink">
            <button
              type="button"
              aria-pressed={active}
              aria-label={`${text.label}, ${progress.percentage}% complete. ${status}.`}
              disabled={locked}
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
              <span className="explore-region-copy">
                <span className="explore-region-heading">
                  <span className="explore-region-name">{text.label}</span>
                  <span className="explore-region-percentage">{progress.percentage}%</span>
                  {progress.percentage === 100 && <span className="explore-region-complete" aria-label="Mastered"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg></span>}
                </span>
                <span className="explore-region-progress" role="progressbar" aria-label={`${text.label} Learn progress`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress.percentage} aria-valuetext={`${progress.percentage}% complete. ${status}`}>
                  <span style={{ width: `${progress.percentage}%` }} />
                </span>
                <span className="explore-region-status">{status}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
