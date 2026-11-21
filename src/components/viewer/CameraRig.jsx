import { useEffect, useLayoutEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Vector3 } from 'three'
import { isPlaneLayout } from '../../utils/viewerLayout'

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

function goalFor(center, size, fov, fit, direction = new Vector3(0, 0.05, 1)) {
  const distance = fitDistance(size, fov, fit)
  return {
    target: center.clone(),
    position: center.clone().addScaledVector(direction, distance),
  }
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function stopOrbitMomentum(camera, controls) {
  if (!controls.enableDamping) return
  // Drop leftover orbit momentum without advancing the displayed view.
  const position = camera.position.clone()
  const target = controls.target.clone()
  controls.enableDamping = false
  controls.update()
  camera.position.copy(position)
  controls.target.copy(target)
  controls.update()
  controls.enableDamping = true
}

/**
 * Moves the camera to the framed part or region (or back to the whole body)
 * whenever the system, the selection or the reset token changes. It also handles toolbar zoom.
 * Dragging cancels the move.
 */
export default function CameraRig({
  system,
  framedRegion,
  framedPart,
  framedParts,
  resetToken,
  command,
  zoomLocked,
  registry,
  frame,
  spread,
  fitRequest,
  showFascia,
}) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  const { width, height } = useThree((s) => s.size)
  const desktop = useRef(false)
  const projectFrame = useRef(null)
  const fit = useRef(null)
  const goal = useRef(null)
  const pending = useRef(true)
  const autoFit = useRef(true)
  const fitParts = useRef(null)
  const lockedDistance = useRef(null)

  useLayoutEffect(() => {
    desktop.current = isPlaneLayout(frame.current)
    projectFrame.current = null
    if (width <= 0 || height <= 0) {
      fit.current = null
      return
    }
    const fitCanvas = () => {
      camera.clearViewOffset()
      fit.current = { aspect: width / height, heightFraction: 1 }
      pending.current = autoFit.current
    }
    if (!desktop.current) {
      fitCanvas()
      return
    }
    const element = frame.current
    if (!element) return
    let previousRect
    const updateProjection = () => {
      const rect = element.getBoundingClientRect()
      if (previousRect && rect.width === previousRect.width && rect.height === previousRect.height
        && rect.left === previousRect.left && rect.top === previousRect.top) return
      previousRect = rect
      const left = rect.left
      const top = Math.max(0, rect.top)
      const visibleWidth = rect.width
      const visibleHeight = Math.min(height, rect.bottom) - top
      if (visibleWidth <= 0 || visibleHeight <= 0) {
        fitCanvas()
        return
      }
      // Keep the viewport drawable while placing the optical axis at the center of the viewer's grid area.
      camera.setViewOffset(
        width,
        height,
        (width - visibleWidth) / 2 - left,
        (height - visibleHeight) / 2 - top,
        width,
        height,
      )
      const nextFit = { aspect: visibleWidth / height, heightFraction: visibleHeight / height }
      if (fit.current?.aspect !== nextFit.aspect || fit.current?.heightFraction !== nextFit.heightFraction) {
        pending.current = autoFit.current
      }
      fit.current = nextFit
    }
    updateProjection()
    // CSS transforms do not trigger ResizeObserver; follow the animated frame each render.
    projectFrame.current = updateProjection
    return () => { projectFrame.current = null }
  }, [camera, frame, height, width])

  // A new request: work out the goal as soon as the model's bounds are known
  useEffect(() => {
    fitParts.current = framedParts?.length ? framedParts : framedPart != null ? [framedPart] : null
    autoFit.current = true
    pending.current = true
    goal.current = null
  }, [system, framedRegion, framedPart, framedParts, resetToken, showFascia])

  useEffect(() => {
    if (!fitRequest.committed) return
    fitParts.current = null
    autoFit.current = true
    pending.current = true
    goal.current = null
  }, [fitRequest])

  // Toolbar zoom in/out
  useEffect(() => {
    if (!command || !controls || zoomLocked) return
    const target = controls.target.clone()
    const offset = camera.position.clone().sub(target)
    const distance = MathUtils.clamp(offset.length() * command.factor, controls.minDistance, controls.maxDistance)
    const position = target.clone().add(offset.setLength(distance))
    autoFit.current = false
    pending.current = false
    if (reducedMotion()) {
      camera.position.copy(position)
      controls.update()
      goal.current = null
      return
    }
    goal.current = { target, position }
  }, [command, camera, controls, zoomLocked])

  useLayoutEffect(() => {
    if (!controls) return
    if (zoomLocked) stopOrbitMomentum(camera, controls)
    lockedDistance.current = zoomLocked ? camera.position.distanceTo(controls.target) : null
    goal.current = null
  }, [camera, controls, zoomLocked])

  // The user took over: stop moving
  useEffect(() => {
    if (!controls) return undefined
    const stop = () => {
      autoFit.current = false
      pending.current = false
      goal.current = null
    }
    controls.addEventListener('start', stop)
    return () => controls.removeEventListener('start', stop)
  }, [controls])

  useFrame((_, delta) => {
    projectFrame.current?.()
    const instant = reducedMotion()
    if (!controls || !fit.current || spread.current.changing) return

    if (desktop.current && controls.target.distanceToSquared(HOME_CENTER) > PAN_LIMIT ** 2) {
      camera.position.sub(controls.target)
      controls.target.sub(HOME_CENTER).setLength(PAN_LIMIT).add(HOME_CENTER)
      camera.position.add(controls.target)
    }

    if (pending.current) {
      let next
      if (framedRegion) {
        const box = registry.current[system]?.bounds(framedRegion, fitParts.current, fitRequest.value, showFascia)
        if (!box) return // model still loading
        const center = box.getCenter(new Vector3())
        if (fitParts.current !== null) {
          stopOrbitMomentum(camera, controls)
          camera.updateMatrixWorld()
          const size = box.clone().applyMatrix4(camera.matrixWorldInverse).getSize(new Vector3()).max(MIN_PART)
          const direction = camera.position.clone().sub(controls.target).normalize()
          next = goalFor(center, size, camera.fov, fit.current, direction)
        } else {
          next = goalFor(center, box.getSize(new Vector3()), camera.fov, fit.current)
        }
      } else {
        next = goalFor(HOME_CENTER, HOME_SIZE, camera.fov, fit.current)
      }
      pending.current = false

      if (lockedDistance.current !== null) {
        next.position.sub(next.target).setLength(lockedDistance.current).add(next.target)
      }

      if (instant) {
        camera.position.copy(next.position)
        controls.target.copy(next.target)
        controls.update()
        return
      }
      goal.current = next
    }

    const g = goal.current
    if (!g) return
    const k = instant ? 1 : 1 - Math.exp(-3.5 * delta)
    camera.position.lerp(g.position, k)
    controls.target.lerp(g.target, k)
    // A straight-line interpolation between two orbit angles cuts inside the orbit.
    if (lockedDistance.current !== null) {
      camera.position.sub(controls.target).setLength(lockedDistance.current).add(controls.target)
    }
    controls.update()
    if (camera.position.distanceTo(g.position) < 0.002) goal.current = null
  })

  return null
}
