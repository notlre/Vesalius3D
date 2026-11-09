const OPTIONS = [
  { id: 'skeletal', label: 'Skeletal' },
  { id: 'muscular', label: 'Muscular' },
]

export default function SegmentedPill({ system, onChange, className = '' }) {
  function moveSelection(event) {
    const keys = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'Home', 'End']
    if (!keys.includes(event.key)) return
    event.preventDefault()
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : system === 'skeletal' ? 1 : 0
    onChange(OPTIONS[index].id)
    event.currentTarget.querySelectorAll('[role="radio"]')[index].focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label="Body system"
      onKeyDown={moveSelection}
      className={`relative inline-grid grid-cols-2 rounded-full border border-line bg-pan p-0.5 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-full bg-ink motion-safe:transition-transform motion-safe:duration-(--duration-thumb) motion-safe:ease-soft ${system === 'muscular' ? 'translate-x-full' : ''}`}
      />
      {OPTIONS.map(({ id, label }) => {
        const selected = system === id
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(id)}
            className={`relative h-11 rounded-full px-6 font-sans text-[13px] font-medium ${selected ? 'text-bg' : 'text-mut hover:text-ink'}`}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}
