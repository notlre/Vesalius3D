import { useState } from 'react'
import regionData from '../../data/regions.json'

function AskVesalius({ system }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="rounded-2xl border border-line">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="ask-vesalius"
        onClick={() => setOpen((o) => !o)}
        className="flex h-14 w-full items-center gap-3 px-4 text-left font-sans text-[15px] font-medium text-ink"
      >
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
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

/** Right-hand card: the selected region (or the whole body) and a short fact. */
export default function InfoCard({ system, region }) {
  const text = region
    ? regionData.regions.find((r) => r.id === region)[system]
    : regionData.whole[system]

  return (
    <aside
      aria-live="polite"
      className="flex flex-col rounded-[1.1rem] border border-line bg-pan p-5 app:p-7"
    >
      {/* Re-keyed so the text fades in again when the selection changes */}
      <div key={`${system}-${region}`} className="animate-info-in">
        <span className="mb-5 grid size-20 place-items-center overflow-hidden rounded-xl bg-line app:mb-6 app:size-24">
          <img
            src={`/images/thumbs/${system}-${region ?? 'whole'}.webp`}
            alt=""
            width="256"
            height="256"
            className="size-full object-contain"
          />
        </span>
        <h2 className="m-0 font-sans text-[clamp(1.75rem,2.6vw,2.4rem)] font-bold leading-[1.05] tracking-tight text-ink">
          {text.label}
        </h2>
        <p className="mb-0 mt-4 font-sans text-base leading-[1.45] text-mut app:text-[clamp(0.95rem,1.2vw,1.1rem)]">
          {text.description}
        </p>
        <p className="mb-0 mt-8 font-sans text-xs uppercase tracking-wide text-acc">
          Worth knowing
        </p>
        <p className="mb-0 mt-3 font-sans text-base leading-[1.45] text-mut app:text-[clamp(0.95rem,1.2vw,1.1rem)]">
          {text.fact}
        </p>
      </div>

      <div className="mt-auto pt-8">
        <AskVesalius system={system} />
      </div>
    </aside>
  )
}