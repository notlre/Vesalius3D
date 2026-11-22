import { useEffect, useRef, useState } from 'react'

const VIEWER_LAYOUT = '(min-width: 1100px) and (pointer: fine), (orientation: landscape) and (min-width: 768px) and (min-height: 600px)'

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

/** Floating 3D-view controls; the desktop layout places them beside Regions. */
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
  sounds,
}) {
  const [vertical, setVertical] = useState(false)
  const toolbarRef = useRef(null)
  const { enabled: soundEnabled, toggleEnabled, playAction, playSwitch } = sounds

  useEffect(() => {
    const media = window.matchMedia(VIEWER_LAYOUT)
    const update = () => setVertical(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const toolbar = toolbarRef.current
    if (!vertical || !toolbar) return undefined

    const viewer = toolbar.closest('[data-viewer-root]')
    const regionCard = document.querySelector('#regions-heading')?.closest('.explore-card')
    if (!viewer || !regionCard) return undefined

    const alignToRegions = () => {
      const top = regionCard.getBoundingClientRect().top - viewer.getBoundingClientRect().top 
      toolbar.style.top = `${Math.max(0, top)}px`
    }

    alignToRegions()
    const observer = new ResizeObserver(alignToRegions)
    observer.observe(viewer)
    observer.observe(regionCard)
    const heading = document.querySelector('.explore-heading')
    const intro = document.querySelector('.explore-intro')
    if (heading) observer.observe(heading)
    if (intro) observer.observe(intro)
    window.addEventListener('resize', alignToRegions)

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', alignToRegions)
      toolbar.style.removeProperty('top')
    }
  }, [vertical])

  return (
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-label="3D view tools"
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      className="viewer-toolbar pointer-events-auto absolute bottom-3 left-1/2 z-20 flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap items-center justify-center rounded-[.8rem] border border-line bg-pan/90 p-1 backdrop-blur-md app:bottom-4"
    >
      <Tool label="Reset view" onClick={() => { playAction(); onReset() }}>
        <Icon>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </Icon>
      </Tool>
      <Tool label="Zoom out" disabled={zoomLocked} onClick={() => { playAction(); onZoom(1.3) }}>
        <Icon>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5M8 11h6" />
        </Icon>
      </Tool>
      <Tool label="Zoom in" disabled={zoomLocked} onClick={() => { playAction(); onZoom(1 / 1.3) }}>
        <Icon>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5M8 11h6M11 8v6" />
        </Icon>
      </Tool>
      <Tool label="Lock camera zoom" pressed={zoomLocked} onClick={() => { playSwitch(!zoomLocked); onToggleZoomLock() }}>
        <Icon>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d={zoomLocked ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V7a4 4 0 0 1 7.7-1.5'} />
        </Icon>
      </Tool>
      <Tool label="Isolate region" pressed={isolated} disabled={!canSpread} onClick={() => { playSwitch(!isolated); onToggleIsolation() }}>
        <Icon>
          <path d="M9 4H4v5m11-5h5v5m0 6v5h-5m-6 0H4v-5" />
          <circle cx="12" cy="12" r="3" />
        </Icon>
      </Tool>
      <div className="viewer-toolbar-settings flex min-w-0 flex-wrap items-center justify-center gap-x-2 px-1.5 text-[10px] text-ink">
        <label className="viewer-toolbar-setting viewer-toolbar-spread flex min-h-9 items-center gap-2">
          <span>Take apart</span>
          <input
            key={spreadKey}
            type="range"
            aria-orientation={vertical ? 'vertical' : 'horizontal'}
            min="0"
            max="100"
            defaultValue="0"
            disabled={!canSpread}
            onInput={(event) => onSpread(event.currentTarget.valueAsNumber / 100)}
            onPointerUp={onSpreadCommit}
            onPointerCancel={onSpreadCommit}
            onKeyUp={onSpreadCommit}
            onBlur={onSpreadCommit}
            className="viewer-accent-control viewer-toolbar-range w-16 disabled:opacity-40"
          />
        </label>
        <label className="viewer-toolbar-setting viewer-toolbar-check-setting flex min-h-9 items-center gap-1.5">
          <input type="checkbox" checked={labels} disabled={labelsDisabled} onChange={() => { playSwitch(!labels); onToggleLabels() }} className="viewer-accent-control" />
          <span>Labels</span>
        </label>
        <label className="viewer-toolbar-setting viewer-toolbar-check-setting flex min-h-9 items-center gap-1.5">
          <input type="checkbox" aria-label="Sound" checked={soundEnabled} onChange={toggleEnabled} className="viewer-accent-control" />
          <span>Sound</span>
        </label>
        {onToggleFascia && (
          <label className="viewer-toolbar-setting viewer-toolbar-fascia flex min-h-9 items-center gap-1.5">
            <input type="checkbox" checked={showFascia} onChange={() => { playSwitch(!showFascia); onToggleFascia() }} className="viewer-accent-control" />
            <span>Show fascia</span>
          </label>
        )}
      </div>
    </div>
  )
}
