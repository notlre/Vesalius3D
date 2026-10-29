import { useEffect, useLayoutEffect } from 'react'
import { useAppStore, selectHasSelection } from '../../store/useAppStore'
import SideMenu from './SideMenu'
import RightPanel from './RightPanel'
import Viewer from '../viewer/Viewer'
import MuscularPlaceholder from '../viewer/MuscularPlaceholder'

/**
 * Full-screen layout like the prototype: the viewer fills the window,
 * the rail floats over it on the left, and the panel slides in on selection.
 */
export default function AppShell() {
  const theme = useAppStore((s) => s.theme)
  const activeSystem = useAppStore((s) => s.activeSystem)
  const clearSelection = useAppStore((s) => s.clearSelection)
  const hasSelection = useAppStore(selectHasSelection)

  // Keep <html data-theme="..."> in sync with the store
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  // Escape goes back to the whole skeleton
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') clearSelection()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [clearSelection])

  return (
    <div className="relative h-full overflow-hidden">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-pan focus:px-3 focus:py-2 focus:font-sans focus:text-sm"
      >
        Skip to the 3D viewer
      </a>

      <main id="main" className="absolute inset-0">
        <Viewer active={activeSystem === 'skeletal'} />
        {activeSystem === 'muscular' && <MuscularPlaceholder />}
      </main>

      <SideMenu />

      <p className={`pointer-events-none absolute bottom-[22px] left-[250px] right-0 z-[1] m-0 text-center font-sans text-[13px] text-mut transition-opacity duration-300 max-app:left-0 ${
          hasSelection || activeSystem !== 'skeletal' ? 'opacity-0' : 'opacity-100'
        }`}>
        Drag to rotate · scroll to zoom · click a region of the skeleton to open it
      </p>

      <RightPanel />
    </div>
  )
}