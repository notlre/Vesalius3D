import { Component, useCallback, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { MODEL_PATHS } from '../../config/models'
import { useModelDownload } from '../../hooks/useModelDownload'
import Scene from './Scene'
import Rings from './Rings'
import ViewerControls from './ViewerControls'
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
 * The 3D canvas with its decoration and buttons. The skeletal model loads right
 * away. The muscular model (the bigger file) is only downloaded the first time
 * it is selected, and both stay in memory afterwards.
 */
export default function Viewer({
  system,
  framedRegion,
  resetToken,
  onSystemChange,
  onReset,
  className = '',
}) {
  const [wantMuscular, setWantMuscular] = useState(system === 'muscular')
  if (system === 'muscular' && !wantMuscular) setWantMuscular(true)

  const skeletal = useModelDownload(MODEL_PATHS.skeletal)
  const muscular = useModelDownload(wantMuscular ? MODEL_PATHS.muscular : null)
  const current = system === 'skeletal' ? skeletal : muscular

  const [ready, setReady] = useState({})
  const handleReady = useCallback(
    (name) => setReady((r) => (r[name] ? r : { ...r, [name]: true })),
    [],
  )

  return (
    <div
      // On phones a vertical swipe scrolls the page (the controls would otherwise block it)
      className={`relative overflow-hidden rounded-[1.1rem] bg-[radial-gradient(ellipse_at_50%_45%,var(--pan),transparent_72%)] max-app:[&_canvas]:touch-pan-y! ${className}`}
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
            resetToken={resetToken}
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
      <ViewerControls
        system={system}
        onSystemChange={onSystemChange}
        onReset={onReset}
      />
    </div>
  )
}