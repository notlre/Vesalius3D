import { useEffect } from 'react'
import { Link } from 'react-router'
import { useExploreState } from '../hooks/useExploreState'
import SystemSwitch from '../components/explore/SystemSwitch'
import RegionList from '../components/explore/RegionList'
import InfoPanel from '../components/explore/InfoPanel'
import ThemeToggle from '../components/ui/ThemeToggle'
import Viewer from '../components/viewer/Viewer'

export default function Explore() {
  const {
    system,
    region,
    hasRegion,
    framedRegion,
    part,
    resetToken,
    setSystem,
    selectRegion,
    selectPart,
    resetView,
  } = useExploreState()

  // Esc returns the camera to the whole body
  useEffect(() => {
    const onKeyDown = (e) => e.key === 'Escape' && resetView()
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [resetView])

  // Phones: one column (logo, text, 3D view, system switch, regions, panel).
  // Tablet: the same, with the regions and the panel side by side at the bottom.
  // Desktop: regions on the left, 3D view in the middle, panel on the right,
  // all filling the screen (there is no site header on this page).
  return (
    <main
      id="main"
      className="gutter grid flex-1 grid-cols-[minmax(0,1fr)] content-start gap-x-8 gap-y-5 py-5 app:grid-cols-2 min-[1100px]:isolate min-[1100px]:h-dvh min-[1100px]:flex-none min-[1100px]:grid-cols-[clamp(15rem,20vw,22rem)_minmax(0,1fr)_clamp(18rem,26vw,27rem)] min-[1100px]:grid-rows-[auto_auto_auto_minmax(0,1fr)] min-[1100px]:overflow-hidden min-[1100px]:py-6"
    >
      <h1 className="sr-only">Explore the human body in 3D</h1>

      <div className="flex items-center gap-4 app:col-span-2 min-[1100px]:pointer-events-none min-[1100px]:z-10 min-[1100px]:col-span-1 min-[1100px]:col-start-1 min-[1100px]:row-start-1 min-[1100px]:[&>*]:pointer-events-auto">
        <Link
          to="/"
          aria-label="Vesalius3D home"
          className="font-sans text-xl font-bold tracking-tight text-ink app:text-2xl"
        >
          VESALIUS3D
        </Link>
        <ThemeToggle />
      </div>

      <p className="m-0 max-w-[34ch] font-sans text-base leading-[1.4] text-mut app:col-span-2 app:text-[clamp(0.95rem,1.2vw,1.1rem)] min-[1100px]:pointer-events-none min-[1100px]:z-10 min-[1100px]:col-span-1 min-[1100px]:col-start-1 min-[1100px]:row-start-2">
        A digital anatomy textbook. Pick a region to take it apart.
      </p>

      <Viewer
        system={system}
        framedRegion={framedRegion}
        framedPart={part}
        resetToken={resetToken}
        onReset={resetView}
        className="h-[clamp(20rem,60vh,32rem)] app:col-span-2 min-[1100px]:col-span-1 min-[1100px]:col-start-2 min-[1100px]:row-span-4 min-[1100px]:row-start-1 min-[1100px]:h-auto min-[1100px]:min-h-0"
      />

      <div className="app:col-span-2 min-[1100px]:pointer-events-none min-[1100px]:z-10 min-[1100px]:col-span-1 min-[1100px]:col-start-1 min-[1100px]:row-start-3 min-[1100px]:[&>*]:pointer-events-auto">
        <SystemSwitch system={system} onChange={setSystem} />
      </div>

      <div className="min-[1100px]:pointer-events-none min-[1100px]:z-10 min-[1100px]:col-start-1 min-[1100px]:row-start-4 min-[1100px]:min-h-0 min-[1100px]:overflow-y-auto min-[1100px]:[&_button]:pointer-events-auto min-[1100px]:[&_button]:bg-pan/90">
        <RegionList system={system} region={hasRegion ? region : null} onSelect={selectRegion} />
      </div>

      {hasRegion && (
        <div className="flex min-h-0 flex-col min-[1100px]:z-10 min-[1100px]:col-start-3 min-[1100px]:row-span-4 min-[1100px]:row-start-1">
          <InfoPanel
            system={system}
            region={region}
            part={part}
            onSelectPart={selectPart}
          />
        </div>
      )}
    </main>
  )
}
