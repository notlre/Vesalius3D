import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useExploreState } from '../hooks/useExploreState'
import { useChat } from '../hooks/useChat'
import SystemToggle from '../components/ui/SystemToggle'
import RegionList from '../components/explore/RegionList'
import Wordmark from '../components/ui/Wordmark'
import LoadingScreen from '../components/viewer/LoadingScreen'
import Rings from '../components/viewer/Rings'
import NotebookWindow from '../components/notes/NotebookWindow'
import { useNotes } from '../hooks/useNotes'
import './explore.css'

const Viewer = lazy(() => import('../components/viewer/Viewer'))
const InfoPanel = lazy(() => import('../components/explore/InfoPanel'))

export default function Explore() {
  const {
    system,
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
  // Keep the accent tied to the active system instead of exposing another
  // control users have to learn.
  const highlightColor = system === 'muscular' ? '#ffca67' : '#7c3aed'
  const panelTrigger = useRef(null)
  const notesTrigger = useRef(null)
  const [notebookOpen, setNotebookOpen] = useState(false)
  const [notebookMinimized, setNotebookMinimized] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const notes = useNotes()
  const closePanel = () => {
    togglePanel()
    requestAnimationFrame(() => panelTrigger.current?.focus())
  }
  const openChat = async () => {
    if (notebookOpen) {
      if (!await notes.flush()) return false
      setNotebookOpen(false)
    }
    setChatOpen(true)
    return true
  }
  const closeChat = () => setChatOpen(false)
  const openNotebook = async () => {
    if (notebookOpen) {
      if (await notes.flush()) setNotebookOpen(false)
      return
    }
    setChatOpen(false)
    setNotebookMinimized(false)
    setNotebookOpen(true)
  }
  const chat = useChat({ system, region: framedRegion, partId: part?.id ?? null }, focusAnatomy)

  // Esc returns the camera to the whole body
  useEffect(() => {
    const onKeyDown = (e) => e.key === 'Escape' && !notebookOpen && !chatOpen && resetView()
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [resetView, notebookOpen, chatOpen])

  const viewerLayout = 'explore-viewer h-[clamp(20rem,60vh,32rem)] app:col-span-2 viewer:col-span-2 viewer:col-start-2 viewer:row-span-3 viewer:row-start-1 viewer:h-auto viewer:min-h-0'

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
      className="explore-shell grid flex-1 grid-cols-[minmax(0,1fr)] content-start [--explore-panel-width:clamp(15rem,22vw,21.6rem)] motion-safe:animate-explore-in app:grid-cols-2 viewer:isolate viewer:h-dvh viewer:flex-none viewer:grid-cols-[clamp(13rem,16vw,17.6rem)_minmax(0,1fr)_var(--explore-panel-width)] viewer:grid-rows-[auto_auto_minmax(0,1fr)] viewer:overflow-hidden"
    >
      <h1 className="sr-only">Explore the human body in 3D</h1>

      <div className="explore-heading flex items-center gap-4 app:col-span-2 viewer:pointer-events-none viewer:z-10 viewer:col-span-1 viewer:col-start-1 viewer:row-start-1 viewer:[&>*]:pointer-events-auto">
        <Link
          to="/"
          aria-label="Vesalius3D home"
          className="motion-text motion-safe:animate-info-in font-sans text-xl font-bold tracking-tight text-ink app:text-2xl"
        >
          <Wordmark />
        </Link>
      </div>

      <p className="explore-intro motion-safe:animate-info-in motion-safe:[animation-delay:var(--motion-step)] m-0 max-w-[34ch] font-sans text-sm leading-[1.4] text-mut app:col-span-2 app:text-sm viewer:pointer-events-none viewer:z-10 viewer:col-span-1 viewer:col-start-1 viewer:row-start-2">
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

      <div className="explore-controls-and-panel grid grid-cols-[minmax(0,1fr)] app:col-span-2 app:grid-cols-2 viewer:contents">
        <div className="explore-controls viewer:pointer-events-none viewer:z-10 viewer:col-start-1 viewer:row-start-3 viewer:min-h-0 viewer:overflow-y-auto viewer:[&_button]:pointer-events-auto">
          <section className="explore-card" aria-labelledby="regions-heading">
            <div className="explore-card-header">
              <h2 id="regions-heading" className="explore-card-title">Regions</h2>
              <SystemToggle system={system} onChange={setSystem} className="explore-card-system" />
            </div>
            <RegionList system={system} region={framedRegion} onSelect={selectRegion} />
          </section>

          <section className="explore-card" aria-labelledby="study-heading">
            <div className="explore-card-header">
              <h2 id="study-heading" className="explore-card-title">Study</h2>
            </div>
            <div className="explore-study-list">
              <button type="button" className="explore-study-row" disabled>
                <span className="explore-card-icon">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="8" />
                    <circle cx="12" cy="12" r="3" />
                    <path d="M12 4V2m8 10h2m-10 8v2M4 12H2" />
                  </svg>
                </span>
                <span>Test</span>
              </button>
              <button type="button" ref={notesTrigger} className="explore-study-row" aria-expanded={notebookOpen} aria-controls="my-notes-dialog" onClick={openNotebook}>
                <span className="explore-card-icon">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 3h9l3 3v15H6z" />
                    <path d="M14 3v4h4M9 11h6m-6 4h6" />
                  </svg>
                </span>
                  <span>My notes</span>
                  {notes.notes.length > 0 && <span className="explore-study-count" aria-label={`${notes.notes.length} saved notes`}>{notes.notes.length}</span>}
              </button>
            </div>
          </section>
        </div>

        <div className="explore-panel-dock viewer:z-10 viewer:col-start-3 viewer:row-span-3 viewer:row-start-1">
          <button ref={panelTrigger} type="button" className="viewer-panel-toggle" data-open={panelOpen} inert={panelOpen} aria-label="Open panel" title="Open panel" aria-expanded={panelOpen} aria-controls="model-information" onClick={togglePanel}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l-3 3V11.5A7.5 7.5 0 0 1 9.5 4h3A7.5 7.5 0 0 1 20 11.5Z" />
              <path d="M7 10h8M7 14h5" />
            </svg>
          </button>

        <div
          id="model-information"
          data-explore-panel
          data-open={panelOpen}
          inert={!panelOpen}
          className={`explore-panel-reveal grid min-h-0 self-start viewer:h-full viewer:grid-rows-[minmax(0,1fr)] ${panelOpen ? 'grid-rows-[1fr] opacity-100' : 'pointer-events-none grid-rows-[0fr] opacity-0'}`}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="max-app:pt-5 viewer:h-full">
                <Suspense fallback={<p role="status" className="text-sm text-mut">Loading region details…</p>}>
                  <InfoPanel system={system} region={framedRegion} part={part} showFascia={showFascia} onSelectPart={selectPart} chat={chat} onFocus={focusAnatomy} visible={panelOpen} onClose={closePanel} chatOpen={chatOpen} onCloseChat={closeChat} onOpenChat={openChat} />
                </Suspense>
            </div>
          </div>
        </div>
        </div>
      </div>

      <NotebookWindow
        open={notebookOpen}
        onClose={() => setNotebookOpen(false)}
        triggerRef={notesTrigger}
        notes={notes}
        system={system}
        region={framedRegion}
        part={part}
        onFocusPart={focusAnatomy}
        otherDialogOpen={chatOpen}
        minimized={notebookMinimized}
        onMinimizedChange={setNotebookMinimized}
      />
    </main>
  )
}
