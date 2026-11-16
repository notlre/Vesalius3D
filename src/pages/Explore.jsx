import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useExploreState } from '../hooks/useExploreState'
import { useChat } from '../hooks/useChat'
import SystemToggle from '../components/ui/SystemToggle'
import RegionList from '../components/explore/RegionList'
import ThemeToggle from '../components/ui/ThemeToggle'
import Wordmark from '../components/ui/Wordmark'
import LoadingScreen from '../components/viewer/LoadingScreen'
import Rings from '../components/viewer/Rings'
import './explore.css'

const Viewer = lazy(() => import('../components/viewer/Viewer'))
const InfoPanel = lazy(() => import('../components/explore/InfoPanel'))

export default function Explore() {
  const {
    system,
    region,
    hasRegion,
    panelOpen,
    togglePanel,
    framedRegion,
    isolatedRegion,
    toggleIsolation,
    part,
    showFascia,
    toggleFascia,
    resetToken,
    setSystem,
    selectRegion,
    selectPart,
    focusAnatomy,
    resetView,
  } = useExploreState()
  const [highlightColor, setHighlightColor] = useState('#ffca67')
  const chat = useChat({ system, region: hasRegion ? region : null, partId: part?.id ?? null }, focusAnatomy)

  // Esc returns the camera to the whole body
  useEffect(() => {
    const onKeyDown = (e) => e.key === 'Escape' && resetView()
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [resetView])

  const viewerLayout = 'h-[clamp(20rem,60vh,32rem)] app:col-span-2 min-[1100px]:col-span-2 min-[1100px]:col-start-2 min-[1100px]:row-span-4 min-[1100px]:row-start-1 min-[1100px]:h-auto min-[1100px]:min-h-0'

  // Phones: one column (logo, text, 3D view, system switch, regions, panel).
  // Tablet: the same, with the regions and the panel side by side at the bottom.
  // Desktop: regions on the left, 3D view in the middle, panel on the right,
  // all filling the screen (there is no site header on this page).
  return (
    <main
      id="main"
      data-viewer-page
      data-panel-open={panelOpen}
      style={{ '--model-highlight': highlightColor }}
      className="gutter grid flex-1 grid-cols-[minmax(0,1fr)] content-start gap-x-8 gap-y-5 py-5 [--explore-panel-width:clamp(18rem,26vw,27rem)] motion-safe:animate-explore-in app:grid-cols-2 min-[1100px]:isolate min-[1100px]:h-dvh min-[1100px]:flex-none min-[1100px]:grid-cols-[clamp(15rem,20vw,22rem)_minmax(0,1fr)_var(--explore-panel-width)] min-[1100px]:grid-rows-[auto_auto_auto_minmax(0,1fr)] min-[1100px]:overflow-hidden min-[1100px]:py-6"
    >
      <h1 className="sr-only">Explore the human body in 3D</h1>

      <div className="flex items-center gap-4 app:col-span-2 min-[1100px]:pointer-events-none min-[1100px]:z-10 min-[1100px]:col-span-1 min-[1100px]:col-start-1 min-[1100px]:row-start-1 min-[1100px]:[&>*]:pointer-events-auto">
        <Link
          to="/"
          aria-label="Vesalius3D home"
          className="motion-text motion-safe:animate-info-in font-sans text-xl font-bold tracking-tight text-ink app:text-2xl"
        >
          <Wordmark />
        </Link>
        <ThemeToggle />
        <Link to="/" aria-label="Back to home" title="Back to home" className="viewer-icon-button">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m12 5-7 7 7 7M5 12h14" /></svg>
        </Link>
      </div>

      <p className="motion-safe:animate-info-in motion-safe:[animation-delay:var(--motion-step)] m-0 max-w-[34ch] font-sans text-base leading-[1.4] text-mut app:col-span-2 app:text-[clamp(0.95rem,1.2vw,1.1rem)] min-[1100px]:pointer-events-none min-[1100px]:z-10 min-[1100px]:col-span-1 min-[1100px]:col-start-1 min-[1100px]:row-start-2">
        A digital anatomy textbook. Pick a region on the model or from the list.
      </p>

      <Suspense fallback={
        <div className={`relative ${viewerLayout}`}>
          <Rings />
          <LoadingScreen system={system} />
        </div>
      }>
        <Viewer
          system={system}
          highlightColor={highlightColor}
          framedRegion={framedRegion}
          isolatedRegion={isolatedRegion}
          onToggleIsolation={toggleIsolation}
          framedPart={part?.id ?? null}
          resetToken={resetToken}
          onReset={resetView}
          onSelectRegion={selectRegion}
          onSelectPart={selectPart}
          showFascia={showFascia}
          onToggleFascia={toggleFascia}
          className={viewerLayout}
        />
      </Suspense>

      <div className="app:col-span-2 min-[1100px]:pointer-events-none min-[1100px]:z-10 min-[1100px]:col-span-1 min-[1100px]:col-start-1 min-[1100px]:row-start-3 min-[1100px]:[&>*]:pointer-events-auto">
        <SystemToggle system={system} onChange={setSystem} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-8 app:col-span-2 app:grid-cols-2 min-[1100px]:contents">
        <div className="min-[1100px]:pointer-events-none min-[1100px]:z-10 min-[1100px]:col-start-1 min-[1100px]:row-start-4 min-[1100px]:min-h-0 min-[1100px]:overflow-y-auto min-[1100px]:[&_button]:pointer-events-auto">
          <RegionList system={system} region={framedRegion} onSelect={selectRegion} />
          <fieldset className="viewer-highlights">
            <legend>Model highlight</legend>
            <div className="flex flex-wrap gap-2">
              {[['Gold', '#ffca67'], ['Bright purple', '#a855f7'], ['Cyan', '#22d3ee']].map(([label, color]) => (
                <button key={color} type="button" aria-label={`${label} highlight`} aria-pressed={highlightColor === color} onClick={() => setHighlightColor(color)} className="viewer-color-option" style={{ '--swatch': color }}>
                  <span aria-hidden="true">{highlightColor === color ? '✓' : ''}</span><span>{label}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <button type="button" className="viewer-panel-toggle" aria-expanded={panelOpen} aria-controls="model-information" onClick={togglePanel}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M15 4v16" /></svg>
            <span>{panelOpen ? 'Hide information' : 'Model information'}</span>
          </button>
        </div>

        <div
          id="model-information"
          data-explore-panel
          data-open={panelOpen}
          inert={!panelOpen}
          className={`explore-panel-reveal grid min-h-0 self-start min-[1100px]:z-10 min-[1100px]:col-start-3 min-[1100px]:row-span-4 min-[1100px]:row-start-1 min-[1100px]:grid-rows-[minmax(0,1fr)] min-[1100px]:self-stretch ${panelOpen ? 'grid-rows-[1fr] opacity-100' : 'pointer-events-none grid-rows-[0fr] opacity-0'}`}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="max-app:pt-5 min-[1100px]:h-full">
                <Suspense fallback={<p role="status" className="text-sm text-mut">Loading region details…</p>}>
                  <InfoPanel system={system} region={framedRegion} part={part} showFascia={showFascia} onSelectPart={selectPart} chat={chat} onFocus={focusAnatomy} visible={panelOpen} />
                </Suspense>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
