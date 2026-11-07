const OPTIONS = [
  { id: 'skeletal', label: 'Skeletal' },
  { id: 'muscular', label: 'Muscular' },
]

/** Buttons floating on the canvas: the system pill (top right) and reset view (bottom left). */
export default function ViewerControls({ system, onSystemChange, onReset }) {
  return (
    <>
      <div
        role="radiogroup"
        aria-label="Show system"
        className="absolute right-3 top-3 z-20 flex rounded-full border border-line bg-pan px-1.5 py-1 app:right-4 app:top-4"
      >
        {OPTIONS.map(({ id, label }) => {
          const selected = system === id
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSystemChange(id)}
              className={`flex h-8 items-center gap-2 rounded-full px-2.5 font-sans text-[13px] transition-colors ${
                selected ? 'text-ink' : 'text-mut hover:text-ink'
              }`}
            >
              <span
                aria-hidden="true"
                className={`grid size-3.5 place-items-center rounded-full border ${
                  selected ? 'border-ink' : 'border-mut'
                }`}
              >
                <span className={`size-1.5 rounded-full ${selected ? 'bg-ink' : ''}`} />
              </span>
              {label}
            </button>
          )
        })}
      </div>

      <button
        type="button"
        onClick={onReset}
        aria-label="Reset view"
        title="Reset view"
        className="absolute bottom-3 left-3 z-20 grid size-11 place-items-center rounded-xl border border-line bg-pan text-mut transition-colors hover:border-mut hover:text-ink app:bottom-4 app:left-4"
      >
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" />
          <path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
        </svg>
      </button>
    </>
  )
}