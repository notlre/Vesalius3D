import { Component, useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { MODEL_PATHS } from '../../config/models'
import { useModelDownload } from '../../hooks/useModelDownload'
import Scene from './Scene'
import Rings from './Rings'
import ViewerToolbar from './ViewerToolbar'
import LoadingScreen from './LoadingScreen'

const CAN_FULLSCREEN = typeof document !== 'undefined' && document.fullscreenEnabled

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
  framedRegion,
  framedPart,
  resetToken,
  onReset,
  className = '',
}) {
  const [wantMuscular, setWantMuscular] = useState(system === 'muscular')
  if (system === 'muscular' && !wantMuscular) setWantMuscular(true)

  const skeletal = useModelDownload(MODEL_PATHS.skeletal)
  const muscular = useModelDownload(wantMuscular ? MODEL_PATHS.muscular : null)
  const current = system === 'skeletal' ? skeletal : muscular

  const box = useRef(null)
  const [command, setCommand] = useState(null)
  const [autoRotate, setAutoRotate] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === box.current)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else box.current?.requestFullscreen()
  }

  const [ready, setReady] = useState({})
  const handleReady = useCallback(
    (name) => setReady((r) => (r[name] ? r : { ...r, [name]: true })),
    [],
  )

  return (
    <div
      ref={box}
      // On phones a vertical swipe scrolls the page (the controls would otherwise block it)
      className={`relative overflow-hidden rounded-[1.1rem] [&:fullscreen]:rounded-none [&:fullscreen]:bg-bg bg-[radial-gradient(ellipse_at_50%_45%,var(--pan),transparent_72%)] max-app:[&_canvas]:touch-pan-y! ${className}`}
    >
      <Rings />
      <ViewerBoundary fallback={<LoadingScreen system={system} error />}>
        <Canvas
          role="img"
          aria-label={`Interactive 3D model of the human ${system} system`}
          dpr={[1, 2]}
          flat
          camera={{ fov: 35, near: 0.01, far: 20, position: [0, 0.95, 3.3] }}
          gl={{ antialias: true, alpha: true }}
          className="relative z-[5] cursor-grab active:cursor-grabbing"
        >
          <Scene
            urls={{ skeletal: skeletal.blobUrl, muscular: muscular.blobUrl }}
            system={system}
            framedRegion={framedRegion}
            framedPart={framedPart}
            resetToken={resetToken}
            command={command}
            autoRotate={autoRotate}
            onModelReady={handleReady}
          />
        </Canvas>
        <LoadingScreen
          system={system}
          progress={current.progress}
          ready={Boolean(ready[system])}
          error={current.error}
        />
      </ViewerBoundary>
      <ViewerToolbar
        onReset={onReset}
        onZoom={(factor) => setCommand({ type: 'zoom', factor })}
        onView={({ x, z }) => setCommand({ type: 'view', x, z })}
        autoRotate={autoRotate}
        onAutoRotate={() => setAutoRotate((v) => !v)}
        canFullscreen={CAN_FULLSCREEN}
        fullscreen={fullscreen}
        onFullscreen={toggleFullscreen}
      />
    </div>
  )
}