import { useCallback, useLayoutEffect, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import {
  BackSide, Box3, Color, DoubleSide, MathUtils, Matrix3, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, NotEqualStencilFunc, Raycaster, ReplaceStencilOp, ShaderMaterial, Vector2, Vector3,
} from 'three'
import { partById } from '../../utils/parts'
import { useModelLabels } from './useModelLabels'

const BONE_COLOR = '#e2d6b8'
const noRaycast = () => {}

function buildPieces(scene, parser, system) {
  const pieces = []
  const groups = new Map()
  const hits = new WeakMap()
  scene.updateMatrixWorld(true)

  scene.traverse((node) => {
    const part = partById(system, parser.associations.get(node)?.nodes)
    if (!part) return

    const box = new Box3().setFromObject(node)
    const center = box.getCenter(new Vector3())
    const meshes = []
    const materials = new Map()
    node.traverse((mesh) => {
      if (!mesh.isMesh) return
      const original = mesh.material
      if (!materials.has(original)) {
        const material = system === 'skeletal'
          ? new MeshStandardMaterial({ color: BONE_COLOR, roughness: 0.55 })
          : original.clone()
        if (original.name === 'Muscle') {
          material.color.g *= 0.55
          material.color.b *= 0.55
        }
        // Preserve double-sided anatomy with the prototype's one-pass blending.
        material.forceSinglePass = true
        materials.set(original, material)
      }
      meshes.push({ mesh, original, raycast: mesh.raycast })
      mesh.material = materials.get(original)
      hits.set(mesh, part)
    })

    const piece = {
      part, node, box, center, meshes, materials: [...materials.values()],
      base: node.position.clone(), worldOffset: new Vector3(), offset: new Vector3(),
      amount: 0, opacity: 1,
    }
    pieces.push(piece)
    const limb = part.region === 'arm-and-hand' || part.region === 'leg-and-foot'
    const key = limb ? part.region + (center.x >= 0 ? ':right' : ':left') : part.region
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(piece)
  })

  for (const group of groups.values()) {
    const center = new Vector3()
    group.forEach((piece) => center.add(piece.center))
    center.divideScalar(group.length)
    for (const piece of group) {
      const limb = piece.part.region === 'arm-and-hand' || piece.part.region === 'leg-and-foot'
      const factor = system === 'muscular' ? 2 : limb ? 1.7 : 1.6
      piece.worldOffset.copy(piece.center).sub(center).multiplyScalar(factor)
      const inverse = new Matrix3().setFromMatrix4(piece.node.parent.matrixWorld).invert()
      piece.offset.copy(piece.worldOffset).applyMatrix3(inverse)
    }
  }
  const piecesById = new Map()
  const piecesByRegion = new Map()
  const meshesByRegion = new Map()
  const pickMeshes = []
  for (const piece of pieces) {
    const { id, region } = piece.part
    piecesById.set(id, piece)
    if (!piecesByRegion.has(region)) {
      piecesByRegion.set(region, [])
      meshesByRegion.set(region, [])
    }
    piecesByRegion.get(region).push(piece)
    for (const { mesh } of piece.meshes) {
      pickMeshes.push(mesh)
      meshesByRegion.get(region).push(mesh)
    }
  }
  return { pieces, hits, pickMeshes, piecesById, piecesByRegion, meshesByRegion }
}

function tintRegion(pieces, region, selected, accent) {
  for (const piece of pieces) {
    const tinted = piece.part.region === region
    for (const material of piece.materials) {
      material.emissive.copy(accent).multiplyScalar(tinted ? 1 : 0)
      material.emissiveIntensity = tinted ? (piece.part.id === selected ? 0.52 : 0.23) : 0
    }
  }
}

function readHoveredPart(pointer, built, canvas, camera, region) {
  if (!pointer.inside) return null
  // Coalesce pointer events so the muscular model isn't raycast for every event.
  const now = performance.now()
  if (!pointer.dirty || now - pointer.lastPick < 33) return pointer.part
  pointer.dirty = false
  pointer.lastPick = now
  const rect = canvas.getBoundingClientRect()
  if (!rect.width || !rect.height) return null
  pointer.ndc.set(2 * (pointer.x - rect.left) / rect.width - 1, 1 - 2 * (pointer.y - rect.top) / rect.height)
  camera.updateMatrixWorld()
  pointer.raycaster.setFromCamera(pointer.ndc, camera)
  const candidates = region ? built.meshesByRegion.get(region) : built.pickMeshes
  if (!candidates) return null
  const hit = pointer.raycaster.intersectObjects(candidates, false)[0]
  return hit ? built.hits.get(hit.object) ?? null : null
}

function applyOpacity(piece, modelOpacity) {
  const opacity = piece.opacity * modelOpacity
  for (const material of piece.materials) {
    const transparent = opacity < 1
    if (material.transparent !== transparent) {
      material.transparent = transparent
      material.needsUpdate = true
    }
    material.opacity = opacity
    material.depthWrite = !transparent
  }
}

// Draw back faces with a thin screen-space expansion.
function outlineMaterial() {
  return new ShaderMaterial({
    side: BackSide,
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: NotEqualStencilFunc,
    stencilWriteMask: 0,
    uniforms: { pixelSize: { value: [0, 0] }, accent: { value: new Color() } },
    vertexShader: `
      uniform vec2 pixelSize;
      void main() {
        vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec2 direction = (projectionMatrix * vec4(normalMatrix * normal, 0.0)).xy;
        clip.xy += direction / max(length(direction), 0.0001) * pixelSize * clip.w;
        gl_Position = clip;
      }
    `,
    fragmentShader: `
      uniform vec3 accent;
      void main() {
        gl_FragColor = vec4(accent, 1.0);
      }
    `,
  })
}

function updateOutline(built, selectedPart, hoveredPart, outlinedRegion, showFascia) {
  built.outlineMeshes.forEach((mesh) => mesh.removeFromParent())
  built.outlineMeshes.length = 0
  const pieces = outlinedRegion
    ? built.piecesByRegion.get(outlinedRegion) ?? []
    : [built.piecesById.get(selectedPart), built.piecesById.get(hoveredPart)].filter(Boolean)

  for (const { part, meshes } of pieces) {
    if (!showFascia && part.kind === 'fascia') continue
    for (const { mesh } of meshes) {
      // Mask the interior of the whole highlighted silhouette, including translucent pieces.
      const mask = new Mesh(mesh.geometry, built.outlineMask)
      mask.renderOrder = 1
      mask.raycast = noRaycast
      const border = new Mesh(mesh.geometry, part.id === hoveredPart ? built.hoverOutline : built.outline)
      border.renderOrder = 2
      border.raycast = noRaycast
      mesh.add(mask, border)
      built.outlineMeshes.push(mask, border)
    }
  }
}

function updateModel(built, framedRegion, showFascia, isolatedRegion, amount, selectionChanged, instant, delta, modelOpacity, fadeChanged) {
  if (selectionChanged) {
    for (const piece of built.pieces) {
      const fasciaVisible = showFascia || piece.part.kind !== 'fascia'
      const pickable = fasciaVisible && (!isolatedRegion || piece.part.region === isolatedRegion)
      piece.node.visible = fasciaVisible && (pickable || piece.opacity > 0)
      for (const { mesh, raycast } of piece.meshes) {
        mesh.raycast = pickable ? raycast : noRaycast
      }
      const baseOpacity = piece.part.kind === 'fascia' ? 0.55 : 1
      const outsideRegion = framedRegion && piece.part.region !== framedRegion
      piece.targetOpacity = pickable ? baseOpacity * (outsideRegion ? 0.15 : 1) : 0
    }
  }

  let animating = false
  for (const piece of built.pieces) {
    if (!piece.node.visible) continue
    const targetAmount = piece.part.region === framedRegion ? amount : 0
    if (piece.amount !== targetAmount) {
      piece.amount = instant || Math.abs(piece.amount - targetAmount) < 0.002
        ? targetAmount
        : MathUtils.damp(piece.amount, targetAmount, 13, delta)
      piece.node.position.copy(piece.base).addScaledVector(piece.offset, piece.amount)
    }
    if (piece.opacity !== piece.targetOpacity || selectionChanged) {
      piece.opacity = instant || Math.abs(piece.opacity - piece.targetOpacity) < 0.005
        ? piece.targetOpacity
        : MathUtils.damp(piece.opacity, piece.targetOpacity, 5, delta)
      applyOpacity(piece, modelOpacity)
    } else if (fadeChanged) {
      applyOpacity(piece, modelOpacity)
    }
    if (piece.targetOpacity === 0 && piece.opacity === 0) piece.node.visible = false
    animating ||= piece.amount !== targetAmount || piece.opacity !== piece.targetOpacity
  }
  return animating
}

export default function ModelView({
  system,
  url,
  active,
  hold,
  framedRegion,
  isolatedRegion,
  framedPart,
  spread,
  showFascia,
  labels,
  labelLayer,
  frame,
  onPick,
  onSelectPart,
  onBounds,
  onReady,
}) {
  const { scene, parser } = useGLTF(url, false)
  const model = useRef(null)
  const group = useRef(null)
  const visual = useRef(null)
  const moving = useRef(false)
  const syncMaterials = useRef(true)
  const fade = useRef({ progress: 0, duration: 0 })
  const canvas = useThree((state) => state.gl.domElement)
  const pointer = useRef(null)

  useLayoutEffect(() => {
    if (!active) return
    const input = {
      inside: false, dirty: false, part: null, lastPick: -Infinity,
      x: 0, y: 0, ndc: new Vector2(), raycaster: new Raycaster(),
    }
    pointer.current = input
    const clear = () => { input.inside = false }
    const move = (event) => {
      if (event.pointerType === 'touch' || event.buttons) {
        clear()
        return
      }
      input.inside = true
      input.dirty = true
      input.x = event.clientX
      input.y = event.clientY
    }
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerleave', clear)
    canvas.addEventListener('pointerdown', clear)
    canvas.addEventListener('pointercancel', clear)
    return () => {
      pointer.current = null
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerleave', clear)
      canvas.removeEventListener('pointerdown', clear)
      canvas.removeEventListener('pointercancel', clear)
    }
  }, [active, canvas, framedRegion])

  useLayoutEffect(() => {
    const built = buildPieces(scene, parser, system)
    built.outline = outlineMaterial()
    built.hoverOutline = outlineMaterial()
    built.accent = new Color()
    const syncBrand = () => {
      const accent = getComputedStyle(canvas).getPropertyValue('--acc').trim()
      built.accent.set(accent)
      built.outline.uniforms.accent.value.set(accent).convertLinearToSRGB()
      built.hoverOutline.uniforms.accent.value.set(accent).convertLinearToSRGB()
      syncMaterials.current = true
    }
    syncBrand()
    const themeObserver = new MutationObserver(syncBrand)
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    const colorScheme = window.matchMedia('(prefers-color-scheme: dark)')
    colorScheme.addEventListener('change', syncBrand)
    built.outlineMask = new MeshBasicMaterial({
      side: DoubleSide, colorWrite: false, depthWrite: false,
      stencilWrite: true, stencilRef: 1, stencilZPass: ReplaceStencilOp,
    })
    built.outlineMeshes = []
    model.current = built
    const duration = getComputedStyle(canvas).getPropertyValue('--duration-model').trim()
    fade.current = { progress: 0, duration: parseFloat(duration) / (duration.endsWith('ms') ? 1000 : 1) }
    syncMaterials.current = true
    let cached
    onBounds(system, (region, id, amount, fascia) => {
      if (cached && cached.region === region && cached.id === id && cached.amount === amount && cached.fascia === fascia) {
        return cached.box
      }
      const box = new Box3()
      const moved = new Box3()
      const displacement = new Vector3()
      for (const piece of built.pieces) {
        const { part } = piece
        if (part.region !== region || (id !== null && part.id !== id) || (!fascia && part.kind === 'fascia')) continue
        box.union(moved.copy(piece.box).translate(displacement.copy(piece.worldOffset).multiplyScalar(amount)))
      }
      cached = { region, id, amount, fascia, box: box.isEmpty() ? null : box }
      return cached.box
    })
    onReady?.(system)
    return () => {
      themeObserver.disconnect()
      colorScheme.removeEventListener('change', syncBrand)
      built.outlineMeshes.forEach((mesh) => mesh.removeFromParent())
      built.outline.dispose()
      built.hoverOutline.dispose()
      built.outlineMask.dispose()
      for (const piece of built.pieces) {
        piece.node.position.copy(piece.base)
        piece.node.visible = true
        for (const { mesh, original, raycast } of piece.meshes) {
          mesh.material = original
          mesh.raycast = raycast
        }
        piece.materials.forEach((material) => material.dispose())
      }
      model.current = null
      onBounds(system, null)
    }
  }, [scene, parser, system, onBounds, onReady, canvas])

  useLayoutEffect(() => {
    syncMaterials.current = true
  }, [active])

  useFrame(({ size, camera }, delta) => {
    const built = model.current
    if (!built) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const transition = fade.current
    const before = transition.progress
    const target = active || (hold && before > 0) ? 1 : 0
    const step = reduced || !transition.duration ? 1 : delta / transition.duration
    transition.progress = before < target ? Math.min(target, before + step) : Math.max(target, before - step)
    const fadeChanged = transition.progress !== before
    const modelOpacity = MathUtils.smoothstep(transition.progress, 0, 1)
    if (group.current) group.current.visible = transition.progress > 0

    if (!active) {
      if (built.outlineMeshes.length) updateOutline(built, null, null, null, false)
      if (fadeChanged) {
        for (const piece of built.pieces) {
          if (piece.node.visible) applyOpacity(piece, modelOpacity)
        }
      }
      return
    }

    const previous = visual.current
    const selectionChanged = syncMaterials.current || previous?.region !== framedRegion
      || previous?.part !== framedPart || previous?.fascia !== showFascia || previous?.isolated !== isolatedRegion
    const input = pointer.current
    if (input) {
      if (selectionChanged) input.dirty = true
      input.part = readHoveredPart(input, built, canvas, camera, framedRegion)
    }
    const picked = input?.part
    const hover = framedRegion ? null : picked?.region ?? null
    const hoveredPart = framedRegion && picked && picked.id !== framedPart
      && (showFascia || picked.kind !== 'fascia') ? picked.id : null
    const tint = framedRegion ?? hover
    if (selectionChanged || tint !== previous?.tint) tintRegion(built.pieces, tint, framedPart, built.accent)
    if (selectionChanged || hover !== previous?.hover || hoveredPart !== previous?.hoveredPart) {
      const outlinedRegion = framedPart === null && hoveredPart === null ? tint : null
      updateOutline(built, framedPart, hoveredPart, outlinedRegion, showFascia)
    }
    if (built.outlineMeshes.length && size.width && size.height) {
      const thickness = framedPart !== null ? 9 : framedRegion ? 7 : 4
      built.outline.uniforms.pixelSize.value[0] = thickness / size.width
      built.outline.uniforms.pixelSize.value[1] = thickness / size.height
      built.hoverOutline.uniforms.pixelSize.value[0] = 4 / size.width
      built.hoverOutline.uniforms.pixelSize.value[1] = 4 / size.height
    }
    const amount = spread.current.value
    const spreadChanged = previous?.amount !== amount
    if (!selectionChanged && !spreadChanged && !moving.current && !fadeChanged) {
      previous.tint = tint
      previous.hover = hover
      previous.hoveredPart = hoveredPart
      return
    }

    const instant = syncMaterials.current || reduced
    moving.current = updateModel(built, framedRegion, showFascia, isolatedRegion, amount, selectionChanged, instant, delta, modelOpacity, fadeChanged)
    visual.current = { region: framedRegion, part: framedPart, fascia: showFascia, isolated: isolatedRegion, amount, tint, hover, hoveredPart }
    syncMaterials.current = false
  })

  const getPieces = useCallback(() => model.current?.pieces, [])
  useModelLabels({ getPieces, active, labels, labelLayer, frame, framedRegion, framedPart, showFascia, onSelectPart })

  return (
    <group ref={group} visible={false}>
      <primitive
        object={scene}
        onClick={active ? (event) => {
          if (event.delta > 5) return
          const piece = model.current?.hits.get(event.object)
          if (!piece || (piece.kind === 'fascia' && !showFascia)) return
          if (isolatedRegion && piece.region !== isolatedRegion) return
          event.stopPropagation()
          onPick(piece)
        } : undefined}
      />
    </group>
  )
}
