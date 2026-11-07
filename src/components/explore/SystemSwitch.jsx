const OPTIONS = [
  { id: 'skeletal', label: 'Skeletal' },
  { id: 'muscular', label: 'Muscular' },
]

/** Segmented control: switches between the skeletal and muscular models. */
export default function SystemSwitch({ system, onChange }) {
  return (
    <div
      role="radiogroup"
      aria-label="Body system"
      className="inline-flex rounded-full border border-line bg-pan p-0.5"
    >
      {OPTIONS.map(({ id, label }) => {
        const selected = system === id
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(id)}
            className={`h-11 rounded-full px-6 font-sans text-[13px] font-medium transition-colors ${
              selected ? 'bg-ink text-bg' : 'text-mut hover:text-ink'
            }`}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}