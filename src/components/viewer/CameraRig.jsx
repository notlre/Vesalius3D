import { useEffect, useLayoutEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Vector3 } from 'three'

const HOME_CENTER = new Vector3(0, 0.88, 0)
const HOME_SIZE = new Vector3(0.85, 1.78, 0.3) // roughly the whole body
const PADDING = 1.1
const MIN_PART = new Vector3(0.12, 0.12, 0.06) // keeps tiny parts (ear bones) from zooming in too far
const PAN_LIMIT = 8

// Camera distance that fits a box of this size in view
function fitDistance(size, fov, { aspect, heightFraction }) {
  const t = Math.tan((fov * Math.PI) / 360)
  const vertical = (size.y / 2 / (t * heightFraction)) * PADDING
  const horizontal = (size.x / 2 / (t * aspect)) * PADDING
  return Math.max(vertical, horizontal) + size.z / 2
}

function goalFor(center, size, fov, fit) {
  const distance = fitDistance(size, fov, fit)
  return {
    target: center.clone(),
    position: new Vector3(center.x, center.y + distance * 0.05, center.z + distance),
  }
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Moves the camera to the framed part or region (or back to the whole body)
 * whenever the system, the selection or the reset token changes. It also runs
 * the toolbar commands: { type: 'zoom', factor } and { type: 'view', x, z }.
 * Dragging cancels the move.
 */
export default function CameraRig({
  system,
  framedRegion,
  framedPart,
  resetToken,
  command,
  registry,
  frame,
}) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  const { width, height } = useThree((s) => s.size)
  const desktop = width >= 1100
  const fit = useRef(null)
  const goal = useRef(null)
  const pending = useRef(true)

  useLayoutEffect(() => {
    if (!desktop) {
      camera.clearViewOffset()
      fit.current = { aspect: width / height, heightFraction: 1 }
      return
    }
    const rect = frame.current.getBoundingClientRect()
    // Keep the whole viewport drawable while placing the optical axis in the middle column.
    camera.setViewOffset(
      width,
      height,
      (width - rect.width) / 2 - rect.left,
      (height - rect.height) / 2 - rect.top,
      width,
      height,
    )
    fit.current = { aspect: rect.width / height, heightFraction: rect.height / height }
  }, [camera, desktop, frame, height, width])

  // A new request: work out the goal as soon as the model's bounds are known
  useEffect(() => {
    pending.current = true
    goal.current = null
  }, [system, framedRegion, framedPart, resetToken, desktop])

  // Toolbar: zoom in/out or look from the front, side or back
  useEffect(() => {
    if (!command || !controls) return
    const target = controls.target.clone()
    const offset = camera.position.clone().sub(target)
    let position
    if (command.type === 'zoom') {
      const distance = MathUtils.clamp(
        offset.length() * command.factor,
        controls.minDistance,
        controls.maxDistance,
      )
      position = target.clone().add(offset.setLength(distance))
    } else {
      const distance = Math.max(offset.length(), controls.minDistance)
      position = target
        .clone()
        .add(new Vector3(command.x * distance, distance * 0.05, command.z * distance))
    }
    pending.current = false
    if (reducedMotion()) {
      camera.position.copy(position)
      controls.update()
      goal.current = null
      return
    }
    goal.current = { target, position }
  }, [command, camera, controls])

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
    if (!controls || !fit.current) return

    if (desktop && controls.target.distanceToSquared(HOME_CENTER) > PAN_LIMIT ** 2) {
      camera.position.sub(controls.target)
      controls.target.sub(HOME_CENTER).setLength(PAN_LIMIT).add(HOME_CENTER)
      camera.position.add(controls.target)
    }

    if (pending.current) {
      let next
      if (framedRegion) {
        const key = framedPart ? `${framedRegion}|${framedPart}` : framedRegion
        const box = registry.current[system]?.bounds[key]
        if (!box) return // model still loading
        const size = box.getSize(new Vector3())
        if (framedPart) size.max(MIN_PART)
        next = goalFor(box.getCenter(new Vector3()), size, camera.fov, fit.current)
      } else {
        next = goalFor(HOME_CENTER, HOME_SIZE, camera.fov, fit.current)
      }
      pending.current = false

      if (reducedMotion()) {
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
