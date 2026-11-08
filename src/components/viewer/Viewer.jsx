import { Component, useCallback, useRef, useState } from 'react'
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

  const frame = useRef(null)
  const [command, setCommand] = useState(null)
  const [autoRotate, setAutoRotate] = useState(false)

  const [ready, setReady] = useState({})
  const handleReady = useCallback(
    (name) => setReady((r) => (r[name] ? r : { ...r, [name]: true })),
    [],
  )

  return (
    <div
      ref={frame}
      className={`relative max-[1100px]:overflow-hidden max-[1100px]:rounded-[1.1rem] min-[1100px]:pointer-events-none [&_[role=status]_button]:pointer-events-auto ${className}`}
    >
      <Rings />
      <ViewerBoundary fallback={<LoadingScreen system={system} error />}>
        {/* OrbitControls sets touch-action inline on the Canvas event wrapper. */}
        <div className="pointer-events-auto absolute inset-0 z-0 max-[1100px]:[&>div]:touch-pan-y! min-[1100px]:fixed">
          <Canvas
            role="img"
            aria-label={`Interactive 3D model of the human ${system} system`}
            dpr={[1, 2]}
            flat
            camera={{ fov: 35, near: 0.01, far: 20, position: [0, 0.95, 3.3] }}
            gl={{ antialias: true, alpha: true }}
            className="cursor-grab active:cursor-grabbing"
          >
            <Scene
              urls={{ skeletal: skeletal.blobUrl, muscular: muscular.blobUrl }}
              system={system}
              framedRegion={framedRegion}
              framedPart={framedPart}
              resetToken={resetToken}
              command={command}
              autoRotate={autoRotate}
              frame={frame}
              onModelReady={handleReady}
            />
          </Canvas>
        </div>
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
      />
    </div>
  )
}
