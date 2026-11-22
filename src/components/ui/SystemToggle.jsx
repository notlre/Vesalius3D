export default function SystemToggle({ system, onChange, onSoundSwitch, className = '', disabled = false }) {
  const muscular = system === 'muscular'

  return (
    <button
      type="button"
      role="switch"
      aria-label="Muscular model"
      aria-checked={muscular}
      disabled={disabled}
      onClick={() => {
        onSoundSwitch?.(!muscular)
        onChange(muscular ? 'skeletal' : 'muscular')
      }}
      className={`inline-flex min-h-11 touch-manipulation items-center gap-2.5 rounded-full px-2 font-sans text-[13px] font-medium text-ink disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full border border-line bg-pan">
        <span
          className={`absolute left-0.5 top-0.5 size-[18px] rounded-full bg-ink motion-safe:transition-[translate,scale] motion-safe:duration-250 motion-safe:ease-soft ${muscular ? 'translate-x-5' : 'translate-x-0'}`}
        />
      </span>
      <span aria-hidden="true" className="grid text-left">
        <span className={`col-start-1 row-start-1 motion-safe:transition-opacity motion-safe:duration-200 ${muscular ? 'opacity-0' : 'opacity-100'}`}>Skeletal</span>
        <span className={`col-start-1 row-start-1 motion-safe:transition-opacity motion-safe:duration-200 ${muscular ? 'opacity-100' : 'opacity-0'}`}>Muscular</span>
      </span>
    </button>
  )
}
