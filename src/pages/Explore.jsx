import { useEffect } from 'react'
import { useExploreState } from '../hooks/useExploreState'
import SystemSwitch from '../components/explore/SystemSwitch'
import RegionList from '../components/explore/RegionList'
import InfoCard from '../components/explore/InfoCard'
import Viewer from '../components/viewer/Viewer'

export default function Explore() {
  const {
    system,
    region,
    framedRegion,
    resetToken,
    setSystem,
    selectRegion,
    showWhole,
    resetView,
  } = useExploreState()

  // Esc returns the camera to the whole body
  useEffect(() => {
    const onKeyDown = (e) => e.key === 'Escape' && resetView()
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [resetView])

  // Phones: one column (title, 3D view, system switch, regions, card).
  // Tablet: the same, with the regions and the card side by side at the bottom.
  // Desktop: regions on the left, 3D view in the middle, card on the right.
  return (
    <main
      id="main"
      className="gutter grid min-h-[calc(100dvh-var(--header-h))] flex-1 grid-cols-[minmax(0,1fr)] content-start gap-x-8 gap-y-5 py-6 app:grid-cols-2 min-[1100px]:grid-cols-[clamp(15rem,20vw,22rem)_minmax(0,1fr)_clamp(17rem,24vw,25rem)] min-[1100px]:grid-rows-[auto_auto_1fr] min-[1100px]:py-8"
    >
      <div className="app:col-span-2 min-[1100px]:col-span-1 min-[1100px]:col-start-1 min-[1100px]:row-start-1">
        <p className="m-0 mb-1 font-sans text-xs uppercase tracking-[0.14em] text-mut app:text-sm">
          Explore
        </p>
        <h1 className="m-0 font-sans text-[clamp(1.75rem,2.6vw,2.8rem)] font-bold uppercase leading-[0.98] tracking-tight text-ink">
          Interactive
          <br /> 3D anatomy
        </h1>
        <p className="mb-0 mt-4 hidden max-w-[34ch] font-sans text-base leading-[1.4] text-mut app:block app:text-[clamp(0.95rem,1.2vw,1.1rem)]">
          Rotate, zoom, and explore the human body in stunning detail. Select a
          region to learn more about its anatomy.
        </p>
      </div>

      <Viewer
        system={system}
        framedRegion={framedRegion}
        resetToken={resetToken}
        onSystemChange={setSystem}
        onReset={resetView}
        className="h-[clamp(20rem,60vh,32rem)] app:col-span-2 min-[1100px]:col-span-1 min-[1100px]:col-start-2 min-[1100px]:row-span-3 min-[1100px]:row-start-1 min-[1100px]:h-auto min-[1100px]:min-h-[34rem]"
      />

      <div className="app:col-span-2 min-[1100px]:col-span-1 min-[1100px]:col-start-1 min-[1100px]:row-start-2">
        <SystemSwitch system={system} onChange={setSystem} />
      </div>

      <div className="min-[1100px]:col-start-1 min-[1100px]:row-start-3">
        <RegionList
          system={system}
          region={region}
          onSelect={selectRegion}
          onWhole={showWhole}
        />
      </div>

      <div className="flex flex-col min-[1100px]:col-start-3 min-[1100px]:row-span-3 min-[1100px]:row-start-1 [&>aside]:flex-1">
        <InfoCard system={system} region={region} />
      </div>
    </main>
  )
}