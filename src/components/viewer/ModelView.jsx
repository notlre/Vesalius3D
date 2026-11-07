import { useLayoutEffect, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Box3, MathUtils, MeshStandardMaterial } from 'three'

const BONE_COLOR = '#e2d6b8'
const DIMMED = 0.1 // opacity of the regions that are not selected

// The region/kind tags sit on the model's nodes. A node with two materials
// becomes a group of meshes, so look up the tree for the tag.
function tagOf(object) {
  let node = object
  while (node && !node.userData.region) node = node.parent
  return node ? node.userData : {}
}

/**
 * One loaded model (skeletal or muscular). Fascia is hidden. Each region gets
 * its own materials so the regions that are not selected can fade out.
 * It also records each region's bounding box so the camera can frame it.
 */
export default function ModelView({
  system,
  url,
  active,
  framedRegion,
  onBounds,
  onReady,
}) {
  // false = no Draco decoder (our files use meshopt, which drei handles itself)
  const { scene } = useGLTF(url, false)
  const regions = useRef(new Map())

  useLayoutEffect(() => {
    const byRegion = new Map()
    const made = new Map()
    const bounds = {}
    scene.updateMatrixWorld(true)

    scene.traverse((obj) => {
      if (!obj.isMesh) return
      const { region, kind } = tagOf(obj)
      if (kind === 'fascia') {
        obj.visible = false
        return
      }

      const key = `${region}|${obj.material.uuid}`
      let material = made.get(key)
      if (!material) {
        material =
          system === 'skeletal'
            ? new MeshStandardMaterial({
                color: BONE_COLOR,
                roughness: 0.55,
                metalness: 0,
              })
            : obj.material.clone()
        material.transparent = true
        made.set(key, material)
        if (!byRegion.has(region)) byRegion.set(region, { level: 1, materials: [] })
        byRegion.get(region).materials.push(material)
      }
      obj.material = material

      if (region) bounds[region] = (bounds[region] ?? new Box3()).expandByObject(obj)
    })

    regions.current = byRegion
    onBounds(system, bounds)
    onReady?.(system)

    return () => {
      made.forEach((m) => m.dispose())
      onBounds(system, null)
    }
  }, [scene, system, onBounds, onReady])

  // Fade the regions that are not selected
  useFrame((_, delta) => {
    if (!active) return
    regions.current.forEach((entry, region) => {
      const target = framedRegion && region !== framedRegion ? DIMMED : 1
      if (entry.level === target) return
      entry.level =
        Math.abs(entry.level - target) < 0.005
          ? target
          : MathUtils.damp(entry.level, target, 8, delta)
      entry.materials.forEach((m) => {
        m.opacity = entry.level
        m.depthWrite = entry.level > 0.98
      })
    })
  })

  return <primitive object={scene} visible={active} />
}