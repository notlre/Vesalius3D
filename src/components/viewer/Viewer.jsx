import { Component, useCallback, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { SKELETON_MODEL_PATH } from '../../config/models'
import { useModelDownload } from '../../hooks/useModelDownload'
import Scene from './Scene'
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
 * Full-screen 3D canvas. Stays mounted (but hidden and paused) while the
 * muscular placeholder is shown, so the camera and model are kept.
 */
export default function Viewer({ active = true }) {
  const { progress, blobUrl, error } = useModelDownload(SKELETON_MODEL_PATH)
  const [ready, setReady] = useState(false)
  const handleReady = useCallback(() => setReady(true), [])

  return (
    <div className={`absolute inset-0 ${active ? '' : 'invisible'}`}>
      <ViewerBoundary fallback={<LoadingScreen error />}>
        <Canvas
          role="img"
          aria-label="Interactive 3D human skeleton"
          frameloop={active ? 'always' : 'never'}
          dpr={[1, 2]}
          flat
          camera={{ fov: 35, near: 0.01, far: 20, position: [0, 0.95, 3.1] }}
          gl={{ antialias: true, alpha: true }}
          className="cursor-grab active:cursor-grabbing"
          style={{ touchAction: 'none' }}
        >
          <Scene modelUrl={blobUrl} onModelReady={handleReady} />
        </Canvas>
        <LoadingScreen progress={progress} ready={ready} error={error} />
      </ViewerBoundary>
    </div>
  )
}