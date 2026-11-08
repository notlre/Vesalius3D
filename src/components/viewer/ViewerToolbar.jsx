import { useState } from 'react'

// Camera positions for the "view" button, as a direction from the model
const VIEWS = [
  { label: 'Front', x: 0, z: 1 },
  { label: 'Right', x: 1, z: 0 },
  { label: 'Back', x: 0, z: -1 },
  { label: 'Left', x: -1, z: 0 },
]

function Icon({ children }) {
  return (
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
      {children}
    </svg>
  )
}

function Tool({ label, pressed, disabled, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={`grid size-10 shrink-0 place-items-center rounded-full transition-colors disabled:opacity-40 ${
        pressed ? 'bg-ink text-bg' : 'text-mut enabled:hover:bg-line enabled:hover:text-ink'
      }`}
    >
      {children}
    </button>
  )
}

const Divider = () => <span aria-hidden="true" className="mx-1 h-5 w-px bg-line" />

/**
 * Floating bar at the bottom of the viewer: reset, zoom, view presets and region controls.
 */
export default function ViewerToolbar({
  onReset,
  onZoom,
  onView,
  spreadKey,
  canSpread,
  isolated,
  onToggleIsolation,
  onSpread,
  onSpreadCommit,
  labels,
  onToggleLabels,
  showFascia,
  onToggleFascia,
}) {
  const [view, setView] = useState(0)

  const nextView = () => {
    // Start from "Right" the first time, because the opening view is the front
    const next = (view + 1) % VIEWS.length
    setView(next)
    onView(VIEWS[next])
  }

  const reset = () => {
    setView(0)
    onReset()
  }

  return (
    <div
      role="toolbar"
      aria-label="3D view tools"
      className="pointer-events-auto absolute bottom-3 left-1/2 z-20 flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap items-center justify-center rounded-2xl border border-line bg-pan/90 p-1 backdrop-blur-md app:bottom-4"
    >
      <Tool label="Reset view" onClick={reset}>
        <Icon>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </Icon>
      </Tool>
      <Tool label="Zoom out" onClick={() => onZoom(1.3)}>
        <Icon>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5M8 11h6" />
        </Icon>
      </Tool>
      <Tool label="Zoom in" onClick={() => onZoom(1 / 1.3)}>
        <Icon>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5M8 11h6M11 8v6" />
        </Icon>
      </Tool>
      <Divider />
      <button
        type="button"
        onClick={nextView}
        aria-label={`Change view (now ${VIEWS[view].label.toLowerCase()})`}
        title="Change view"
        className="flex h-10 shrink-0 items-center gap-1.5 rounded-full px-2.5 font-sans text-[13px] text-mut transition-colors hover:bg-line hover:text-ink"
      >
        <Icon>
          <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" />
          <path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
        </Icon>
        <span className="w-9 text-left">{VIEWS[view].label}</span>
      </button>
      <Divider />
      <Tool label="Isolate region" pressed={isolated} disabled={!canSpread} onClick={onToggleIsolation}>
        <Icon>
          <path d="M9 4H4v5m11-5h5v5m0 6v5h-5m-6 0H4v-5" />
          <circle cx="12" cy="12" r="3" />
        </Icon>
      </Tool>
      <div className="flex min-w-0 flex-wrap items-center justify-center gap-x-3 px-2 text-xs text-ink">
        <label className="flex min-h-9 items-center gap-2">
          Take apart
          <input
            key={spreadKey}
            type="range"
            min="0"
            max="100"
            defaultValue="0"
            disabled={!canSpread}
            onInput={(event) => onSpread(event.currentTarget.valueAsNumber / 100)}
            onPointerUp={onSpreadCommit}
            onPointerCancel={onSpreadCommit}
            onKeyUp={onSpreadCommit}
            onBlur={onSpreadCommit}
            className="w-20 accent-acc disabled:opacity-40"
          />
        </label>
        <label className="flex min-h-9 items-center gap-1.5">
          <input type="checkbox" checked={labels} onChange={onToggleLabels} className="accent-acc" />
          Labels
        </label>
        {onToggleFascia && (
          <label className="flex min-h-9 items-center gap-1.5">
            <input type="checkbox" checked={showFascia} onChange={onToggleFascia} className="accent-acc" />
            Show fascia
          </label>
        )}
      </div>
    </div>
  )
}
