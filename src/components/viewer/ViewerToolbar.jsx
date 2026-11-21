function Icon({ children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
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
      className={`grid size-11 shrink-0 place-items-center rounded-full transition-colors disabled:opacity-40 ${
        pressed ? 'bg-ink text-bg' : 'text-mut enabled:hover:bg-line enabled:hover:text-acc'
      }`}
    >
      {children}
    </button>
  )
}

const Divider = () => <span aria-hidden="true" className="mx-1 h-5 w-px bg-line" />

/**
 * Floating bar at the bottom of the viewer: reset, zoom and region controls.
 */
export default function ViewerToolbar({
  onReset,
  onZoom,
  zoomLocked,
  onToggleZoomLock,
  spreadKey,
  canSpread,
  isolated,
  onToggleIsolation,
  onSpread,
  onSpreadCommit,
  labels,
  labelsDisabled = false,
  onToggleLabels,
  showFascia,
  onToggleFascia,
}) {
  return (
    <div
      role="toolbar"
      aria-label="3D view tools"
      className="viewer-toolbar pointer-events-auto absolute bottom-3 left-1/2 z-20 flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap items-center justify-center rounded-[.8rem] border border-line bg-pan/90 p-1 backdrop-blur-md app:bottom-4"
    >
      <Tool label="Reset view" onClick={onReset}>
        <Icon>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </Icon>
      </Tool>
      <Tool label="Zoom out" disabled={zoomLocked} onClick={() => onZoom(1.3)}>
        <Icon>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5M8 11h6" />
        </Icon>
      </Tool>
      <Tool label="Zoom in" disabled={zoomLocked} onClick={() => onZoom(1 / 1.3)}>
        <Icon>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5M8 11h6M11 8v6" />
        </Icon>
      </Tool>
      <Tool label="Lock camera zoom" pressed={zoomLocked} onClick={onToggleZoomLock}>
        <Icon>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d={zoomLocked ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V7a4 4 0 0 1 7.7-1.5'} />
        </Icon>
      </Tool>
      <Divider />
      <Tool label="Isolate region" pressed={isolated} disabled={!canSpread} onClick={onToggleIsolation}>
        <Icon>
          <path d="M9 4H4v5m11-5h5v5m0 6v5h-5m-6 0H4v-5" />
          <circle cx="12" cy="12" r="3" />
        </Icon>
      </Tool>
      <div className="flex min-w-0 flex-wrap items-center justify-center gap-x-2 px-1.5 text-[10px] text-ink">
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
            className="viewer-accent-control w-16 disabled:opacity-40"
          />
        </label>
        <label className="flex min-h-9 items-center gap-1.5">
          <input type="checkbox" checked={labels} disabled={labelsDisabled} onChange={onToggleLabels} className="viewer-accent-control" />
          Labels
        </label>
        {onToggleFascia && (
          <label className="flex min-h-9 items-center gap-1.5">
            <input type="checkbox" checked={showFascia} onChange={onToggleFascia} className="viewer-accent-control" />
            Show fascia
          </label>
        )}
      </div>
    </div>
  )
}
