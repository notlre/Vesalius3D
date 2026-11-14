import { useEffect, useRef, useState } from 'react'
import regionData from '../../data/regions.json'
import skeletalDescriptions from '../../data/skeletalDescriptions.json'
import muscularDescriptions from '../../data/muscularDescriptions.json'
import { partsOf } from '../../utils/parts'

const descriptions = { skeletal: skeletalDescriptions, muscular: muscularDescriptions }

function AskVesalius({ system }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-2xl border border-line">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="ask-vesalius"
        onClick={() => setOpen((o) => !o)}
        className="flex h-12 w-full items-center gap-3 px-4 text-left font-sans text-[15px] font-medium text-ink"
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
        </svg>
        <span className="flex-1">Ask Vesalius</span>
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`text-mut transition-transform ${open ? '' : '-rotate-90'}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div id="ask-vesalius" className="px-4 pb-4">
          <p className="m-0 font-sans text-sm leading-[1.5] text-mut">
            Have any questions about the {system} system? Ask me anything.
          </p>
          <p className="m-0 mt-2 font-sans text-xs text-mut">
            The chat helper is coming soon.
          </p>
        </div>
      )}
    </div>
  )
}

/** Search box, region text and the selectable list of parts. Remounted per region, which clears the search. */
function RegionBody({ system, region, part, showFascia, onSelectPart }) {
  const [query, setQuery] = useState('')
  const selectedRow = useRef(null)
  const selectedId = part?.id
  const text = regionData.regions.find((r) => r.id === region)[system]
  const content = descriptions[system]
  const description = part ? content.parts[part.structure] : null
  const source = description && content.sources[description.source]
  const all = partsOf(system, region, showFascia)
  const q = query.trim().toLowerCase()
  const shown = q ? all.filter(({ id, label }) => id === selectedId || label.toLowerCase().includes(q)) : all

  useEffect(() => {
    const row = selectedRow.current
    if (!row) return
    let cancelled = false
    // On small screens the panel can still be expanding when selection changes.
    const transitions = row.closest('[data-explore-panel]')?.getAnimations() ?? []
    Promise.allSettled(transitions.map((transition) => transition.finished)).then(() => {
      if (cancelled) return
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      row.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'instant' : 'smooth' })
    })
    return () => { cancelled = true }
  }, [selectedId])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative">
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mut"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search parts"
          aria-label={`Search ${text.label} parts`}
          className="h-11 w-full rounded-full border border-line bg-bg pl-10 pr-4 font-sans text-sm text-ink placeholder:text-mut focus-visible:border-mut"
        />
      </div>

      <h2 className="m-0 mt-5 shrink-0 font-sans text-[clamp(1.5rem,2.2vw,2.1rem)] font-bold leading-[1.05] tracking-tight text-ink">
        {text.label}
      </h2>

      <div key={selectedId ?? 'region'} className="viewer-scrollbar mt-5 min-[1100px]:max-h-[32dvh] min-[1100px]:shrink-0 min-[1100px]:overflow-y-auto">
        {part ? (
          <section aria-labelledby="selected-part-heading">
            <p className="m-0 font-sans text-xs uppercase tracking-wide text-acc">Selected part</p>
            <h3 id="selected-part-heading" className="mb-0 mt-2 font-sans text-lg font-semibold leading-snug text-ink">
              {part.label}
            </h3>
            <p className="mb-0 mt-3 font-sans text-sm leading-[1.5] text-mut">
              {description?.description ?? 'A description for this part is being prepared.'}
            </p>
            {description?.details && (
              <dl className="mb-0 mt-4 space-y-3 font-sans text-sm leading-[1.5]">
                {Object.entries(description.details).map(([label, value]) => (
                  <div key={label}>
                    <dt className="font-medium text-ink">{label}</dt>
                    <dd className="m-0 mt-1 text-mut">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {source && (
              <a
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-block font-sans text-xs text-mut underline underline-offset-2 hover:text-ink"
              >
                {source.title}
              </a>
            )}
          </section>
        ) : (
          <>
            <p className="m-0 font-sans text-sm leading-[1.5] text-mut">
              {text.description}
            </p>
            <p className="mb-0 mt-4 font-sans text-xs uppercase tracking-wide text-acc">
              {system === 'skeletal' ? 'Muscles acting here' : 'What they do'}
            </p>
            <p className="mb-0 mt-2 font-sans text-sm leading-[1.5] text-mut">{text.detail}</p>
            <p className="mb-0 mt-4 font-sans text-xs uppercase tracking-wide text-acc">
              Worth knowing
            </p>
            <ul className="mt-2 mb-0 list-disc pl-4 font-sans text-sm leading-[1.5] text-mut">
              {text.facts.map((fact) => <li key={fact}>{fact}</li>)}
            </ul>
          </>
        )}
      </div>

      <div className="mt-6 flex items-baseline justify-between">
        <p className="m-0 font-sans text-xs uppercase tracking-wide text-acc">
          Parts · {q ? `${shown.length} of ${all.length}` : all.length}
        </p>
        {part && (
          <button
            type="button"
            onClick={() => onSelectPart(part)}
            className="font-sans text-xs text-mut underline-offset-2 hover:text-ink hover:underline"
          >
            Clear selection
          </button>
        )}
      </div>

      <ul
        aria-label={`${text.label} parts`}
        className="viewer-scrollbar m-0 mt-2 max-h-72 min-h-0 list-none overflow-y-auto p-0 app:max-h-96 min-[1100px]:max-h-none min-[1100px]:flex-1"
      >
        {shown.map((piece) => {
          const active = part?.id === piece.id
          return (
            <li key={piece.id}>
              <button
                ref={active ? selectedRow : undefined}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectPart(piece)}
                className={`relative w-full rounded-lg py-2 pl-3 pr-3 text-left font-sans text-[13px] leading-snug transition-colors before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-acc before:transition-opacity ${
                  active
                    ? 'bg-linear-to-r from-acc/25 via-acc/10 to-transparent font-semibold text-ink before:opacity-100'
                    : 'text-mut before:opacity-0 hover:bg-linear-to-r hover:from-line hover:to-transparent hover:text-ink'
                }`}
              >
                {piece.label}
              </button>
            </li>
          )
        })}
        {shown.length === 0 && (
          <li className="py-3 font-sans text-sm text-mut">
            No parts match “{query.trim()}”.
          </li>
        )}
      </ul>
    </div>
  )
}

/** Right-hand panel: the selected region, its parts, and the chat helper. */
export default function InfoPanel({ system, region, part, showFascia, onSelectPart }) {
  return (
    <aside className="flex min-h-0 flex-col gap-5 rounded-[1.1rem] border border-line bg-pan p-5 min-[1100px]:h-full">
      <RegionBody
        key={`${system}-${region}`}
        system={system}
        region={region}
        part={part}
        showFascia={showFascia}
        onSelectPart={onSelectPart}
      />
      <AskVesalius system={system} />
    </aside>
  )
}
