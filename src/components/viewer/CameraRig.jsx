import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'

const HOME_CENTER = new Vector3(0, 0.88, 0)
const HOME_SIZE = new Vector3(0.85, 1.78, 0.3) // roughly the whole body
const PADDING = 1.1

// Camera distance that fits a box of this size in view
function fitDistance(size, fov, aspect) {
  const t = Math.tan((fov * Math.PI) / 360)
  const vertical = (size.y / 2 / t) * PADDING
  const horizontal = (size.x / 2 / (t * aspect)) * PADDING
  return Math.max(vertical, horizontal) + size.z / 2
}

function goalFor(center, size, fov, aspect) {
  const distance = fitDistance(size, fov, aspect)
  return {
    target: center.clone(),
    position: new Vector3(center.x, center.y + distance * 0.05, center.z + distance),
  }
}

/**
 * Moves the camera to the framed region (or back to the whole body) whenever
 * the system, the region or the reset token changes. Dragging cancels the move.
 */
export default function CameraRig({ system, framedRegion, resetToken, registry }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  const aspect = useThree((s) => s.size.width / s.size.height)
  const goal = useRef(null)
  const pending = useRef(true)

  // A new request: work out the goal as soon as the model's bounds are known
  useEffect(() => {
    pending.current = true
    goal.current = null
  }, [system, framedRegion, resetToken])

  // The user took over: stop moving
  useEffect(() => {
    if (!controls) return undefined
    const stop = () => {
      pending.current = false
      goal.current = null
    }
    controls.addEventListener('start', stop)
    return () => controls.removeEventListener('start', stop)
  }, [controls])

  useFrame((_, delta) => {
    if (!controls) return

    if (pending.current) {
      let next
      if (framedRegion) {
        const box = registry.current[system]?.bounds[framedRegion]
        if (!box) return // model still loading
        next = goalFor(box.getCenter(new Vector3()), box.getSize(new Vector3()), camera.fov, aspect)
      } else {
        next = goalFor(HOME_CENTER, HOME_SIZE, camera.fov, aspect)
      }
      pending.current = false

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        camera.position.copy(next.position)
        controls.target.copy(next.target)
        controls.update()
        return
      }
      goal.current = next
    }

    const g = goal.current
    if (!g) return
    const k = 1 - Math.exp(-5 * delta)
    camera.position.lerp(g.position, k)
    controls.target.lerp(g.target, k)
    controls.update()
    if (camera.position.distanceTo(g.position) < 0.002) goal.current = null
  })

  return null
}