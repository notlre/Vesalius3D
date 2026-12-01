import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../context/useAuth'
import { useExploreState } from '../hooks/useExploreState'
import { useExploreSounds } from '../audio/useExploreSounds'
import { useChat } from '../hooks/useChat'
import SystemToggle from '../components/ui/SystemToggle'
import PenIcon from '../components/ui/PenIcon'
import { LockIcon } from '../components/ui/Icons'
import RegionList from '../components/explore/RegionList'
import Wordmark from '../components/ui/Wordmark'
import LoadingScreen from '../components/viewer/LoadingScreen'
import Rings from '../components/viewer/Rings'
import NotebookWindow from '../components/notes/NotebookWindow'
import { useNotes } from '../hooks/useNotes'
import { useLearn } from '../hooks/useLearn'
import LearnPanel from '../components/explore/LearnPanel'
import LearnExitDialog from '../components/explore/LearnExitDialog'
import './explore.css'

const Viewer = lazy(() => import('../components/viewer/Viewer'))
const InfoPanel = lazy(() => import('../components/explore/InfoPanel'))

function ExploreContent() {
  const navigate = useNavigate()
  const {
    system,
    panelOpen,
    togglePanel,
    framedRegion,
    isolatedRegion,
    toggleIsolation,
    part,
    selectedGroup,
    focusGroup,
    clearGroup,
    navigationRevision,
    showFascia,
    toggleFascia,
    resetToken,
    setSystem,
    selectRegion,
    selectPart,
    focusAnatomy,
    resetView,
    refitView,
  } = useExploreState()
  // Keep the accent tied to the active system instead of exposing another
  // control users have to learn.
  const highlightColor = system === 'muscular' ? '#ffca67' : '#dc2626'
  const panelTrigger = useRef(null)
  const notesTrigger = useRef(null)
  const learnTrigger = useRef(null)
  const missingRegionTimer = useRef(null)
  const openingLearn = useRef(false)
  const pendingLearnExit = useRef(null)
  const learnExitTrigger = useRef(null)
  const [notebookOpen, setNotebookOpen] = useState(false)
  const [notebookMinimized, setNotebookMinimized] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [missingRegion, setMissingRegion] = useState(false)
  const [learnExitOpen, setLearnExitOpen] = useState(false)
  const { user, openAuthModal, signOut } = useAuth()
  const notes = useNotes(user)
  const learn = useLearn(user)
  const sounds = useExploreSounds()
  const { playAction, playCorrect, playIncorrect } = sounds
  const closeLearnSession = learn.close
  const learnExitGuarded = Boolean(learn.session && learn.session.phase !== 'results')
  const queueLearnExit = useCallback((action = null, sound = playAction) => {
    pendingLearnExit.current = { action, sound }
    learnExitTrigger.current = document.activeElement
    setLearnExitOpen(true)
  }, [playAction])
  const runExploreAction = useCallback((action, sound = playAction) => {
    if (learnExitGuarded) {
      queueLearnExit(action, sound)
      return
    }
    if (learn.active) closeLearnSession()
    sound?.()
    void action?.()
  }, [closeLearnSession, learn.active, learnExitGuarded, playAction, queueLearnExit])
  const continueLearning = useCallback(() => {
    pendingLearnExit.current = null
    setLearnExitOpen(false)
    playAction()
    requestAnimationFrame(() => {
      const answer = document.querySelector('#learn-answer')
      if (answer) answer.focus({ preventScroll: true })
      else if (learnExitTrigger.current?.isConnected) learnExitTrigger.current.focus({ preventScroll: true })
    })
  }, [playAction])
  const leaveLearning = useCallback(() => {
    const pending = pendingLearnExit.current
    pendingLearnExit.current = null
    setLearnExitOpen(false)
    closeLearnSession()
    requestAnimationFrame(() => {
      pending?.sound?.()
      if (pending?.action) void pending.action()
      else learnTrigger.current?.focus({ preventScroll: true })
    })
  }, [closeLearnSession])
  const selectRegionWithSound = useCallback((id) => {
    runExploreAction(() => selectRegion(id))
  }, [runExploreAction, selectRegion])
  const selectPartWithSound = useCallback((piece) => {
    playAction()
    selectPart(piece)
  }, [playAction, selectPart])
  const focusAnatomyWithSound = useCallback((target) => {
    playAction()
    focusAnatomy(target)
  }, [playAction, focusAnatomy])
  const focusGroupWithSound = useCallback((target) => {
    playAction()
    focusGroup(target)
  }, [playAction, focusGroup])
  const closePanel = () => {
    playAction()
    togglePanel()
    requestAnimationFrame(() => panelTrigger.current?.focus())
  }
  const openChatNow = async () => {
    if (notebookOpen) {
      if (!await notes.flush()) return false
      setNotebookOpen(false)
    }
    setChatOpen(true)
    playAction()
    return true
  }
  const openChat = async () => {
    if (!user) {
      openAuthModal({
        reason: 'Sign in to ask Vesalius anatomy questions.',
        onSuccess: () => openChatNow(),
      })
      return false
    }
    return openChatNow()
  }
  const closeChat = () => {
    setChatOpen(false)
    playAction()
  }
  const openNotebookNow = async () => {
    if (notebookOpen) {
      if (await notes.flush()) {
        setNotebookOpen(false)
      }
      return
    }
    setChatOpen(false)
    setNotebookMinimized(false)
    setNotebookOpen(true)
  }
  const openNotebook = () => {
    if (!user) {
      openAuthModal({
        reason: 'Sign in to save and sync your study notes.',
        onSuccess: () => runExploreAction(openNotebookNow),
      })
      return
    }
    runExploreAction(openNotebookNow)
  }
  const closeNotebook = () => {
    setNotebookOpen(false)
    playAction()
  }
  const closeLearn = useCallback(() => {
    closeLearnSession()
    playAction()
    requestAnimationFrame(() => learnTrigger.current?.focus())
  }, [closeLearnSession, playAction])
  const requestCloseLearn = useCallback(() => {
    if (learnExitGuarded) queueLearnExit()
    else closeLearn()
  }, [closeLearn, learnExitGuarded, queueLearnExit])
  const openLearnNow = async () => {
    if (learn.active || openingLearn.current) return
    if (!framedRegion) {
      setMissingRegion(true)
      clearTimeout(missingRegionTimer.current)
      missingRegionTimer.current = setTimeout(() => setMissingRegion(false), 2000)
      return
    }
    openingLearn.current = true
    try {
      if (notebookOpen) {
        if (!await notes.flush()) return
        setNotebookOpen(false)
      }
      setChatOpen(false)
      setMissingRegion(false)
      clearGroup()
      learn.open(system, framedRegion)
      playAction()
    } finally {
      openingLearn.current = false
    }
  }
  const openLearn = async () => {
    if (!user) {
      openAuthModal({
        onSuccess: () => openLearnNow(),
      })
      return
    }
    await openLearnNow()
  }
  const requestChatAuth = useCallback(() => {
    openAuthModal({ reason: 'Sign in again to continue asking Vesalius.' })
  }, [openAuthModal])
  const chat = useChat({ system }, focusAnatomy, focusGroup, navigationRevision, requestChatAuth)
  const [authUserId, setAuthUserId] = useState(user?.id ?? null)
  const nextAuthUserId = user?.id ?? null
  if (authUserId !== nextAuthUserId) {
    setAuthUserId(nextAuthUserId)
    if (!nextAuthUserId) {
      setNotebookOpen(false)
      setChatOpen(false)
      setLearnExitOpen(false)
    }
  }
  const handleSignOut = async () => {
    if (!await notes.flush()) {
      setNotebookMinimized(false)
      setNotebookOpen(true)
      return
    }
    const result = await signOut()
    if (result?.error) return
    chat.clear()
  }

  // Esc returns the camera to the whole body
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return
      if (learnExitOpen) return
      if (learn.active) {
        e.preventDefault()
        requestCloseLearn()
      } else if (!notebookOpen && !chatOpen) resetView()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [resetView, notebookOpen, chatOpen, learn.active, learnExitOpen, requestCloseLearn])

  useEffect(() => () => clearTimeout(missingRegionTimer.current), [])

  const viewerLayout = 'explore-viewer-stage app:col-span-2 viewer:col-span-2 viewer:col-start-2 viewer:row-span-3 viewer:row-start-1 viewer:min-h-0'

  // Phones: one column (logo, text, 3D view, system switch, regions, panel).
  // Tablet: the same, with the regions and the panel side by side at the bottom.
  // Desktop: regions on the left, 3D view in the middle, panel on the right,
  // all filling the screen (there is no site header on this page).
  return (
    <main
      id="main"
      data-viewer-page
      data-panel-open={panelOpen}
      data-learning={learn.active}
      style={{ '--model-highlight': highlightColor, '--explore-left-width': 'clamp(13rem,16vw,17.6rem)' }}
      className="explore-shell grid flex-1 grid-cols-[minmax(0,1fr)] content-start [--explore-panel-width:clamp(15rem,22vw,21.6rem)] motion-safe:animate-explore-in app:grid-cols-2 viewer:isolate viewer:h-dvh viewer:flex-none viewer:grid-cols-[clamp(13rem,16vw,17.6rem)_minmax(0,1fr)_var(--explore-panel-width)] viewer:grid-rows-[auto_auto_minmax(0,1fr)] viewer:overflow-hidden"
    >
      <h1 className="sr-only">Explore the human body in 3D</h1>

      <div className="explore-heading flex items-center gap-4 app:col-span-2 viewer:pointer-events-none viewer:z-10 viewer:col-span-1 viewer:col-start-1 viewer:row-start-1 viewer:[&>*]:pointer-events-auto">
        <Link
          to="/"
          aria-label="Vesalius3D home"
          onClick={(event) => {
            if (!learn.active) return
            event.preventDefault()
            runExploreAction(() => navigate('/'))
          }}
          className="motion-text motion-safe:animate-info-in font-sans text-xl font-bold tracking-tight text-ink app:text-2xl"
        >
          <Wordmark />
        </Link>
      </div>

      <p className="explore-intro motion-safe:animate-info-in motion-safe:[animation-delay:var(--motion-step)] m-0 max-w-[34ch] font-sans text-sm leading-[1.4] text-mut app:col-span-2 app:text-sm viewer:pointer-events-none viewer:z-10 viewer:col-span-1 viewer:col-start-1 viewer:row-start-2">
        A digital anatomy textbook.
      </p>

      <div className={viewerLayout}>
        <Suspense fallback={
        <div className="explore-viewer-fallback relative h-full w-full min-h-0">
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
          framedPart={learn.active ? null : part?.id ?? null}
          framedParts={learn.active ? learn.activeModelPartIds : selectedGroup?.partIds ?? null}
          resetToken={resetToken}
          onReset={learn.active ? refitView : resetView}
          onSelectRegion={selectRegionWithSound}
          onSelectPart={selectPartWithSound}
          onLearnPick={(piece) => {
            const correct = learn.submitFind(piece.id)
            if (correct === true) playCorrect()
            else if (correct === false) playIncorrect()
          }}
          learnActive={learn.active}
          forceLabelsOff={learn.active}
          showFascia={showFascia}
          onToggleFascia={toggleFascia}
          sounds={sounds}
          className="h-full w-full min-h-0"
        />
        </Suspense>
        <LearnPanel learn={learn} onClose={requestCloseLearn} sounds={sounds} paused={learnExitOpen} />
      </div>

      <div className="explore-controls-and-panel grid grid-cols-[minmax(0,1fr)] app:col-span-2 app:grid-cols-2 viewer:contents">
        <div className="explore-controls viewer:pointer-events-auto viewer:z-10 viewer:col-start-1 viewer:row-start-3 viewer:min-h-0 viewer:overflow-y-auto viewer:[&_button]:pointer-events-auto">
          <section className="explore-card" aria-labelledby="regions-heading">
            <div className="explore-card-header">
              <h2 id="regions-heading" className="explore-card-title">Regions</h2>
              <SystemToggle system={system} onChange={(nextSystem) => runExploreAction(() => setSystem(nextSystem), () => sounds.playSwitch(nextSystem === 'muscular'))} className="explore-card-system" />
            </div>
            <RegionList system={system} region={framedRegion} onSelect={selectRegionWithSound} progressForRegion={learn.regionProgress} />
          </section>

          <section className="explore-card" aria-labelledby="study-heading">
            <div className="explore-card-header">
              <h2 id="study-heading" className="explore-card-title">Study</h2>
              {user ? (
                <button type="button" className="explore-account-action" onClick={() => void handleSignOut()}>
                  Sign out
                </button>
              ) : (
                <button type="button" className="explore-account-action" onClick={() => openAuthModal()}>
                  Sign in
                </button>
              )}
            </div>
            {(user?.user_metadata?.username?.trim() || user?.email?.split('@')[0]) && (
              <p
                className="explore-account-email"
                title={user.user_metadata?.username?.trim() || user.email?.split('@')[0]}
              >
                {user.user_metadata?.username?.trim() || user.email?.split('@')[0]}
              </p>
            )}
            <div className="explore-study-list">
              <button ref={learnTrigger} type="button" className="explore-study-row" data-locked={!user} aria-expanded={learn.active} aria-controls="learn-panel" disabled={learn.active} onClick={openLearn}>
                <span className="explore-card-icon">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="8" />
                    <circle cx="12" cy="12" r="2.5" />
                    <path d="M12 1v3m0 16v3M1 12h3m16 0h3" />
                  </svg>
                </span>
                <span>Learn</span>
                {!user && <span className="explore-study-lock" aria-hidden="true"><LockIcon size={14} /></span>}
              </button>
              {missingRegion && <p className="learn-region-notice" role="status" aria-live="polite">Select a region first.</p>}
              <button type="button" ref={notesTrigger} className="explore-study-row" data-locked={!user} aria-expanded={notebookOpen} aria-controls="my-notes-dialog" onClick={openNotebook}>
                <span className="explore-card-icon">
                  <PenIcon size={20} />
                </span>
                <span>My notes</span>
                {!user
                  ? <span className="explore-study-lock" aria-hidden="true"><LockIcon size={14} /></span>
                  : notes.notes.length > 0 && <span className="explore-study-count" aria-label={`${notes.notes.length} saved notes`}>{notes.notes.length}</span>}
              </button>
            </div>
          </section>
        </div>

        <div className="explore-panel-dock viewer:z-10 viewer:col-start-3 viewer:row-span-3 viewer:row-start-1">
          <button ref={panelTrigger} type="button" className="viewer-panel-toggle" data-open={panelOpen} inert={panelOpen} aria-label="Open panel" title="Open panel" aria-expanded={panelOpen} aria-controls="model-information" onClick={() => { playAction(); togglePanel() }}>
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
                  <InfoPanel system={system} region={framedRegion} part={part} selectedGroup={selectedGroup} onFocusGroup={focusGroupWithSound} showFascia={showFascia} onSelectPart={selectPartWithSound} chat={chat} chatLocked={!user} onFocus={focusAnatomyWithSound} visible={panelOpen} onClose={closePanel} chatOpen={chatOpen} onCloseChat={closeChat} onOpenChat={openChat} learnActive={learn.active} />
                </Suspense>
            </div>
          </div>
        </div>
        </div>
      </div>

      <NotebookWindow
        open={notebookOpen}
        onClose={closeNotebook}
        triggerRef={notesTrigger}
        notes={notes}
        system={system}
        region={framedRegion}
        part={part}
        onFocusPart={focusAnatomyWithSound}
        otherDialogOpen={chatOpen}
        minimized={notebookMinimized}
        onMinimizedChange={setNotebookMinimized}
      />
      <LearnExitDialog open={learnExitOpen} onContinue={continueLearning} onLeave={leaveLearning} />
    </main>
  )
}

export default function Explore() {
  return <ExploreContent />
}
