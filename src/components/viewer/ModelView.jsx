import { useLayoutEffect, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Box3, MathUtils, MeshStandardMaterial } from 'three'

const BONE_COLOR = '#e2d6b8'
const OTHER_REGION = 0.1 // opacity of the regions that are not selected
const OTHER_PART = 0.22 // opacity of the other parts in the selected region
const OTHER_REGION_WITH_PART = 0.06

// The region/structure tags sit on the model's nodes. A node with two materials
// becomes a group of meshes, so look up the tree for the tag.
function tagOf(object) {
  let node = object
  while (node && !node.userData.region) node = node.parent
  return node ? node.userData : {}
}

function targetOpacity(entry, framedRegion, framedPart) {
  if (!framedRegion) return 1
  if (framedPart) {
    if (entry.region !== framedRegion) return OTHER_REGION_WITH_PART
    return entry.part === framedPart ? 1 : OTHER_PART
  }
  return entry.region === framedRegion ? 1 : OTHER_REGION
}

/**
 * One loaded model (skeletal or muscular). Fascia is hidden. Each part gets
 * its own materials so everything that is not selected can fade out.
 * It also records the bounding box of every region and part so the camera
 * can frame them. Bounds are stored under "<region>" and "<region>|<part>".
 */
export default function ModelView({
  system,
  url,
  active,
  framedRegion,
  framedPart,
  onBounds,
  onReady,
}) {
  // false = no Draco decoder (our files use meshopt, which drei handles itself)
  const { scene } = useGLTF(url, false)
  const entries = useRef([])

  useLayoutEffect(() => {
    const byPart = new Map()
    const made = new Map()
    const bounds = {}
    scene.updateMatrixWorld(true)

    scene.traverse((obj) => {
      if (!obj.isMesh) return
      const { region, kind, structure } = tagOf(obj)
      if (kind === 'fascia') {
        obj.visible = false
        return
      }

      const partKey = `${region}|${structure}`
      const key = `${partKey}|${obj.material.uuid}`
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
        if (!byPart.has(partKey)) {
          byPart.set(partKey, { region, part: structure, level: 1, materials: [] })
        }
        byPart.get(partKey).materials.push(material)
      }
      obj.material = material

      if (region) {
        bounds[region] = (bounds[region] ?? new Box3()).expandByObject(obj)
        bounds[partKey] = (bounds[partKey] ?? new Box3()).expandByObject(obj)
      }
    })

    entries.current = [...byPart.values()]
    onBounds(system, bounds)
    onReady?.(system)

    return () => {
      made.forEach((m) => m.dispose())
      onBounds(system, null)
    }
  }, [scene, system, onBounds, onReady])

  // Fade whatever is not selected
  useFrame((_, delta) => {
    if (!active) return
    entries.current.forEach((entry) => {
      const target = targetOpacity(entry, framedRegion, framedPart)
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