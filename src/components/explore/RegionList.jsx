import regionData from '../../data/regions.json'
import { ArrowRightIcon } from '../ui/Icons'

const thumb = (system, id) => `/images/thumbs/${system}-${id}.webp`

/**
 * The five regions plus "whole body". Rows on tablet and desktop,
 * a horizontal strip of chips on phones.
 */
export default function RegionList({ system, region, onSelect, onWhole }) {
  const whole = regionData.whole[system]

  return (
    <div className="flex flex-col gap-3">
      <ul
        aria-label="Regions"
        className="m-0 flex list-none gap-2 overflow-x-auto p-0 pb-1 app:flex-col app:gap-3 app:overflow-visible app:pb-0"
      >
        {regionData.regions.map(({ id, [system]: text }) => {
          const active = region === id
          return (
            <li key={id} className="shrink-0 app:shrink">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(id)}
                className={`flex h-11 w-full items-center gap-2 rounded-full border pl-1.5 pr-4 text-left font-sans text-[13px] font-medium transition-colors app:h-14 app:gap-3 app:pl-2 app:pr-2.5 app:text-[15px] ${
                  active
                    ? 'border-ink bg-ink text-bg'
                    : 'border-line bg-pan text-ink hover:border-mut'
                }`}
              >
                <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-line app:size-11">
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
                <span className="whitespace-nowrap app:flex-1">{text.label}</span>
                <span
                  className={`hidden size-9 shrink-0 place-items-center rounded-full app:grid ${
                    active
                      ? 'bg-white text-black'
                      : 'border border-line text-ink'
                  }`}
                >
                  <ArrowRightIcon size={17} />
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <button
        type="button"
        aria-pressed={region === null}
        onClick={onWhole}
        className={`flex h-11 items-center gap-3 rounded-2xl border pl-2 pr-4 text-left font-sans text-[13px] font-medium text-ink transition-colors app:mt-2 app:h-14 ${
          region === null
            ? 'border-ink bg-pan'
            : 'border-line bg-pan hover:border-mut'
        }`}
      >
        <span className="grid size-8 shrink-0 place-items-center app:size-10">
          <img
            src={thumb(system, 'whole')}
            alt=""
            width="256"
            height="256"
            loading="lazy"
            decoding="async"
            className="size-full object-contain"
          />
        </span>
        <span className="flex-1">{whole.label}</span>
        <ArrowRightIcon size={17} className="text-mut" />
      </button>
    </div>
  )
}