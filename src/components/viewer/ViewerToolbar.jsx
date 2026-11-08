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

function Tool({ label, pressed, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={`grid size-10 shrink-0 place-items-center rounded-full transition-colors ${
        pressed ? 'bg-ink text-bg' : 'text-mut hover:bg-line hover:text-ink'
      }`}
    >
      {children}
    </button>
  )
}

const Divider = () => <span aria-hidden="true" className="mx-1 h-5 w-px bg-line" />

/**
 * Floating bar at the bottom of the viewer: reset, zoom, view presets,
 * auto-rotate and fullscreen.
 */
export default function ViewerToolbar({
  onReset,
  onZoom,
  onView,
  autoRotate,
  onAutoRotate,
  canFullscreen,
  fullscreen,
  onFullscreen,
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
      className="absolute bottom-3 left-1/2 z-20 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center rounded-full border border-line bg-pan/80 p-1 backdrop-blur-md app:bottom-4"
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
      <Tool label="Auto-rotate" pressed={autoRotate} onClick={onAutoRotate}>
        <Icon>
          <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
          <path d="M21 3v5h-5" />
        </Icon>
      </Tool>
      {canFullscreen && (
        <Tool
          label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          pressed={fullscreen}
          onClick={onFullscreen}
        >
          <Icon>
            {fullscreen ? (
              <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
            ) : (
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            )}
          </Icon>
        </Tool>
      )}
    </div>
  )
}