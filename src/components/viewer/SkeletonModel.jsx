import { useLayoutEffect } from 'react'
import { useGLTF } from '@react-three/drei'
import { MeshStandardMaterial } from 'three'

const BONE_COLOR = '#e2d6b8'
const CARTILAGE_COLOR = '#b9cfd8'

/**
 * Shows only bone meshes ('_Bone'). If you later switch to the bones +
 * cartilage model, '_Cartilage' meshes get their own pale blue-grey color.
 * Every other mesh is hidden. `url` is a blob URL from useModelDownload.
 */
export default function SkeletonModel({ url, onReady }) {
  // false = no Draco decoder (our file uses meshopt, which drei handles itself)
  const { scene } = useGLTF(url, false)

  useLayoutEffect(() => {
    const materials = []

    scene.traverse((obj) => {
      if (!obj.isMesh) return
      const isBone = obj.name.includes('_Bone')
      const isCartilage = obj.name.includes('_Cartilage')

      if (!isBone && !isCartilage) {
        obj.visible = false
        return
      }

      const material = new MeshStandardMaterial({
        color: isCartilage ? CARTILAGE_COLOR : BONE_COLOR,
        roughness: 0.55,
        metalness: 0,
        transparent: true,
      })
      obj.material = material
      materials.push(material)
    })

    onReady?.()
    return () => materials.forEach((m) => m.dispose())
  }, [scene, onReady])

  return <primitive object={scene} />
}