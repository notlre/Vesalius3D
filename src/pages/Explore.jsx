import { lazy, Suspense, useEffect } from 'react'
import { Link } from 'react-router'
import { useExploreState } from '../hooks/useExploreState'
import { useChat } from '../hooks/useChat'
import SystemToggle from '../components/ui/SystemToggle'
import RegionList from '../components/explore/RegionList'
import ThemeToggle from '../components/ui/ThemeToggle'
import LoadingScreen from '../components/viewer/LoadingScreen'
import Rings from '../components/viewer/Rings'

const Viewer = lazy(() => import('../components/viewer/Viewer'))
const InfoPanel = lazy(() => import('../components/explore/InfoPanel'))

export default function Explore() {
  const {
    system,
    region,
    hasRegion,
    panelOpen,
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
  const chat = useChat({ system, region: hasRegion ? region : null, partId: part?.id ?? null }, focusAnatomy)

  // Esc returns the camera to the whole body
  useEffect(() => {
    const onKeyDown = (e) => e.key === 'Escape' && resetView()
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [resetView])

  const viewerLayout = `h-[clamp(20rem,60vh,32rem)] app:col-span-2 min-[1100px]:col-span-2 min-[1100px]:col-start-2 min-[1100px]:row-span-4 min-[1100px]:row-start-1 min-[1100px]:h-auto min-[1100px]:min-h-0 motion-safe:transition-[margin-right] motion-safe:duration-(--duration-text) motion-safe:ease-soft motion-reduce:transition-none ${panelOpen ? 'min-[1100px]:mr-[calc(var(--explore-panel-width)+2rem)]' : ''}`

  // Phones: one column (logo, text, 3D view, system switch, regions, panel).
  // Tablet: the same, with the regions and the panel side by side at the bottom.
  // Desktop: regions on the left, 3D view in the middle, panel on the right,
  // all filling the screen (there is no site header on this page).
  return (
    <main
      id="main"
      data-viewer-page
      className="gutter grid flex-1 grid-cols-[minmax(0,1fr)] content-start gap-x-8 gap-y-5 py-5 [--explore-panel-width:clamp(18rem,26vw,27rem)] motion-safe:animate-explore-in app:grid-cols-2 min-[1100px]:isolate min-[1100px]:h-dvh min-[1100px]:flex-none min-[1100px]:grid-cols-[clamp(15rem,20vw,22rem)_minmax(0,1fr)_var(--explore-panel-width)] min-[1100px]:grid-rows-[auto_auto_auto_minmax(0,1fr)] min-[1100px]:overflow-hidden min-[1100px]:py-6"
    >
      <h1 className="sr-only">Explore the human body in 3D</h1>

      <div className="flex items-center gap-4 app:col-span-2 min-[1100px]:pointer-events-none min-[1100px]:z-10 min-[1100px]:col-span-1 min-[1100px]:col-start-1 min-[1100px]:row-start-1 min-[1100px]:[&>*]:pointer-events-auto">
        <Link
          to="/"
          aria-label="Vesalius3D home"
          className="motion-text motion-safe:animate-info-in font-sans text-xl font-bold tracking-tight text-ink app:text-2xl"
        >
          Vesalius<span className="landing-brand-accent">3D</span>
        </Link>
        <ThemeToggle />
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
        <div className="min-[1100px]:pointer-events-none min-[1100px]:z-10 min-[1100px]:col-start-1 min-[1100px]:row-start-4 min-[1100px]:min-h-0 min-[1100px]:overflow-y-auto min-[1100px]:[&_button]:pointer-events-auto min-[1100px]:[&_button]:bg-pan/90">
          <RegionList system={system} region={framedRegion} onSelect={selectRegion} />
        </div>

        <div
          data-explore-panel
          inert={!panelOpen}
          className={`grid min-h-0 self-start motion-safe:transition-[grid-template-rows] motion-safe:duration-(--duration-text) motion-safe:ease-soft motion-reduce:transition-none min-[1100px]:z-10 min-[1100px]:col-start-3 min-[1100px]:row-span-4 min-[1100px]:row-start-1 min-[1100px]:grid-rows-[minmax(0,1fr)] min-[1100px]:self-stretch ${panelOpen ? 'grid-rows-[1fr] opacity-100' : 'pointer-events-none grid-rows-[0fr] opacity-0'}`}
        >
          <div className="min-h-0 overflow-hidden">
            {hasRegion && (
              <div className="max-app:pt-5 min-[1100px]:h-full">
                <Suspense fallback={<p role="status" className="text-sm text-mut">Loading region details…</p>}>
                  <InfoPanel system={system} region={region} part={part} showFascia={showFascia} onSelectPart={selectPart} chat={chat} onFocus={focusAnatomy} visible={panelOpen} />
                </Suspense>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}
