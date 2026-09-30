import { Suspense, useRef } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils } from 'three'
import { useAppStore, selectHasSelection } from '../../store/useAppStore'
import SkeletonModel from './SkeletonModel'

const HOME_TARGET = [0, 0.85, 0]
const RAIL_WIDTH = 250 // floating menu on the left (desktop)
const PANEL_WIDTH = 390 // right panel when open (desktop)
const SHEET_SHIFT = 0.22 // bottom sheet covers part of the screen (phones)

/**
 * Keeps the model centered in the free space between the rail and the panel,
 * like the prototype's setViewOffset, and eases when the panel opens/closes.
 * Runs on every size change too, so resizing never stretches the model.
 */
function ViewOffset() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const current = useRef(null)
  const applied = useRef('')

  useFrame((_, delta) => {
    const { width: w, height: h } = size
    const selected = selectHasSelection(useAppStore.getState())
    const mobile = window.innerWidth < 820

    const targetX = mobile ? 0 : ((selected ? PANEL_WIDTH : 0) - RAIL_WIDTH) / 2
    const targetY = mobile && selected ? h * SHEET_SHIFT : 0

    if (!current.current) current.current = { x: targetX, y: targetY }
    const c = current.current
    c.x = MathUtils.damp(c.x, targetX, 6, delta)
    c.y = MathUtils.damp(c.y, targetY, 6, delta)

    const key = `${w}|${h}|${c.x.toFixed(2)}|${c.y.toFixed(2)}`
    if (key === applied.current) return
    applied.current = key
    camera.setViewOffset(w, h, c.x, c.y, w, h)
    camera.updateProjectionMatrix()
  })

  return null
}

export default function Scene({ modelUrl, onModelReady }) {
  // Intensities are multiplied by PI: current three.js lights are physically
  // based, so this matches the brightness of the prototype's older three.js.
  return (
    <>
      <hemisphereLight color="#ffffff" groundColor="#556677" intensity={0.9 * Math.PI} />
      <directionalLight color="#ffffff" intensity={1.1 * Math.PI} position={[1.5, 2.5, 3]} />
      <directionalLight color="#aaccff" intensity={0.4 * Math.PI} position={[-2, 1, -2]} />

      <OrbitControls
        makeDefault
        enableDamping
        minDistance={0.15}
        maxDistance={5}
        target={HOME_TARGET}
      />
      <ViewOffset />

      {modelUrl && (
        <Suspense fallback={null}>
          <SkeletonModel url={modelUrl} onReady={onModelReady} />
        </Suspense>
      )}
    </>
  )
}