import { Component, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { MODEL_PATHS } from '../../config/models'
import { useModelDownload } from '../../hooks/useModelDownload'
import Scene from './Scene'
import Rings from './Rings'
import ViewerToolbar from './ViewerToolbar'
import LoadingScreen from './LoadingScreen'

// Catches model parsing errors so the whole app doesn't go blank
class ViewerBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/**
 * The 3D canvas with its decoration and floating toolbar. The skeletal model loads right
 * away. The muscular model (the bigger file) is only downloaded the first time
 * it is selected, and both stay in memory afterwards.
 */
export default function Viewer({
  system,
  highlightColor,
  framedRegion,
  isolatedRegion,
  onToggleIsolation,
  framedPart,
  framedParts = null,
  resetToken,
  onReset,
  onSelectRegion,
  onSelectPart,
  onLearnPick,
  learnActive = false,
  forceLabelsOff = false,
  showFascia,
  onToggleFascia,
  sounds,
  className = '',
}) {
  const [wantMuscular, setWantMuscular] = useState(system === 'muscular')
  if (system === 'muscular' && !wantMuscular) setWantMuscular(true)

  const skeletal = useModelDownload(MODEL_PATHS.skeletal)
  const muscular = useModelDownload(wantMuscular ? MODEL_PATHS.muscular : null)
  const current = system === 'skeletal' ? skeletal : muscular

  const frame = useRef(null)
  const labelLayer = useRef(null)
  const spreadKey = `${system}:${framedRegion ?? ''}`
  const spread = useRef({ value: 0, changing: false })
  const [fitRequest, setFitRequest] = useState({ key: spreadKey, value: 0 })
  if (fitRequest.key !== spreadKey) setFitRequest({ key: spreadKey, value: 0 })
  useLayoutEffect(() => {
    spread.current = { value: 0, changing: false }
  }, [spreadKey])
  const [labels, setLabels] = useState(true)
  const labelsVisible = labels && !forceLabelsOff
  const gesture = useRef({ pointers: new Set(), x: 0, y: 0, moved: false })
  const [command, setCommand] = useState(null)
  const [zoomLocked, setZoomLocked] = useState(false)

  const [ready, setReady] = useState({})
  const [canvas, setCanvas] = useState(null)
  const [canvasKey, setCanvasKey] = useState(0)
  const [contextStatus, setContextStatus] = useState('ready')
  const attemptedRecovery = useRef(false)
  const restartCanvas = useCallback(() => {
    setReady({})
    setCanvas(null)
    setCanvasKey((key) => key + 1)
    setContextStatus('ready')
  }, [])

  useEffect(() => {
    if (!canvas) return
    let timeout
    const handleLoss = (event) => {
      event.preventDefault()
      clearTimeout(timeout)
      setContextStatus('restoring')
      timeout = setTimeout(() => {
        if (attemptedRecovery.current) {
          setContextStatus('failed')
          return
        }
        attemptedRecovery.current = true
        restartCanvas()
      }, 1500)
    }
    const handleRestore = () => {
      clearTimeout(timeout)
      attemptedRecovery.current = false
      setContextStatus('ready')
    }
    canvas.addEventListener('webglcontextlost', handleLoss)
    canvas.addEventListener('webglcontextrestored', handleRestore)
    return () => {
      clearTimeout(timeout)
      canvas.removeEventListener('webglcontextlost', handleLoss)
      canvas.removeEventListener('webglcontextrestored', handleRestore)
    }
  }, [canvas, restartCanvas])

  const handleReady = useCallback(
    (name) => setReady((r) => (r[name] ? r : { ...r, [name]: true })),
    [],
  )
  const modelReady = Boolean(ready[system]) && contextStatus === 'ready'
  const canvasReady = Object.values(ready).some(Boolean) && contextStatus === 'ready'
  const retryCanvas = () => {
    attemptedRecovery.current = false
    restartCanvas()
  }
  const commitSpread = () => {
    if (!spread.current.changing) return
    spread.current.changing = false
    sounds.playAction()
    setFitRequest({ key: spreadKey, value: spread.current.value, committed: true })
  }

  return (
    <div
      data-viewer-root
      className={`relative overflow-hidden rounded-[1.1rem] viewer:overflow-visible viewer:rounded-none viewer:pointer-events-none [&_[role=status]_button]:pointer-events-auto ${className}`}
    >
      <div className="viewer-plane-content pointer-events-none absolute inset-0">
        <Rings />
      </div>
      <div ref={frame} className="viewer-plane-content pointer-events-none absolute inset-0 z-10">
        <div ref={labelLayer} className="pointer-events-none absolute inset-0 z-10 overflow-hidden" />
      </div>
      <ViewerToolbar
        onReset={onReset}
        onZoom={(factor) => setCommand({ factor })}
        zoomLocked={zoomLocked}
        onToggleZoomLock={() => {
          setCommand(null)
          setZoomLocked((locked) => !locked)
        }}
        spreadKey={spreadKey}
        canSpread={Boolean(framedRegion)}
        isolated={Boolean(isolatedRegion)}
        onToggleIsolation={onToggleIsolation}
        onSpread={(value) => {
          spread.current.value = value
          spread.current.changing = true
        }}
        onSpreadCommit={commitSpread}
        labels={labelsVisible}
        labelsDisabled={forceLabelsOff}
        onToggleLabels={() => setLabels((value) => !value)}
        showFascia={showFascia}
        onToggleFascia={system === 'muscular' ? onToggleFascia : undefined}
        sounds={sounds}
      />
      <ViewerBoundary key={canvasKey} fallback={
        <LoadingScreen system={system} error onRetry={canvasKey > 0 ? retryCanvas : undefined} />
      }>
        {/* OrbitControls sets touch-action inline on the Canvas event wrapper. */}
        <div
          className={`pointer-events-auto absolute inset-0 z-0 [&>div]:touch-pan-y! viewer:[&>div]:touch-none! viewer:fixed motion-safe:transition-opacity motion-safe:duration-(--duration-model) motion-safe:ease-soft motion-reduce:transition-none ${canvasReady ? 'opacity-100' : 'opacity-0'}`}
          onPointerDownCapture={({ pointerId, clientX, clientY }) => {
            const input = gesture.current
            input.moved = input.pointers.size > 0
            input.pointers.add(pointerId)
            input.x = clientX
            input.y = clientY
          }}
          onPointerMoveCapture={({ pointerId, clientX, clientY }) => {
            const input = gesture.current
            if (input.pointers.has(pointerId) && Math.hypot(clientX - input.x, clientY - input.y) > 5) {
              input.moved = true
            }
          }}
          onPointerUpCapture={({ pointerId }) => gesture.current.pointers.delete(pointerId)}
          onPointerCancelCapture={({ pointerId }) => {
            gesture.current.pointers.delete(pointerId)
            gesture.current.moved = true
          }}
        >
          <Canvas
            onCreated={({ gl }) => setCanvas(gl.domElement)}
            role="img"
            aria-label={`Interactive 3D model of the human ${system} system`}
            dpr={[1, 2]}
            flat
            camera={{ fov: 35, near: 0.01, far: 20, position: [0, 0.95, 3.3] }}
            gl={{ antialias: true, alpha: true, stencil: true }}
            className="cursor-grab active:cursor-grabbing"
          >
            <Scene
              urls={{ skeletal: skeletal.blobUrl, muscular: muscular.blobUrl }}
              system={system}
              highlightColor={highlightColor}
              modelReady={modelReady}
              framedRegion={framedRegion}
              isolatedRegion={isolatedRegion}
              learnActive={learnActive}
              framedPart={framedPart}
              framedParts={framedParts}
              resetToken={resetToken}
              command={command}
              zoomLocked={zoomLocked}
              frame={frame}
              spread={spread}
              fitRequest={fitRequest}
              showFascia={showFascia}
              labels={labelsVisible}
              labelLayer={labelLayer}
              onSelectPart={onSelectPart}
              onPick={(piece) => {
                if (gesture.current.moved) return
                if (learnActive) {
                  if (piece.region === framedRegion) onLearnPick?.(piece)
                  return
                }
                if (piece.region === framedRegion) onSelectPart(piece)
                else onSelectRegion(piece.region)
              }}
              onModelReady={handleReady}
            />
          </Canvas>
        </div>
        <LoadingScreen
          system={system}
          progress={current.progress}
          ready={modelReady}
          error={current.error || contextStatus === 'failed'}
          restoring={contextStatus === 'restoring'}
          onRetry={contextStatus === 'failed' ? retryCanvas : undefined}
        />
      </ViewerBoundary>

    </div>
  )
}
