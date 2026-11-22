import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Matrix4, Vector3 } from 'three'
import { isPlaneLayout } from '../../utils/viewerLayout'

const LABEL_GAP = 8

function positionLabels(current, camera, size, element, framedPart) {
  const { entries, point, corner, occupied } = current
  const amount = entries[0].piece.amount
  if (amount <= 0.35 && !(current.amount > 0.35)) return
  const toolbarOrientation = current.toolbar?.getAttribute('aria-orientation') ?? 'horizontal'
  camera.updateMatrixWorld()
  current.nextCamera.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  if (amount === current.amount && framedPart === current.selected
    && current.toolbarOrientation === toolbarOrientation && current.camera.equals(current.nextCamera)) return
  const selectionChanged = current.selected !== framedPart
  if (selectionChanged) {
    const selected = entries.find((entry) => entry.piece.part.id === framedPart)
    current.ordered = selected ? [selected, ...entries.filter((entry) => entry !== selected)] : entries
    for (const entry of entries) entry.button.dataset.selected = String(entry === selected)
  }
  current.camera.copy(current.nextCamera)
  current.amount = amount
  current.selected = framedPart
  current.toolbarOrientation = toolbarOrientation

  const rect = element.getBoundingClientRect()
  const desktop = isPlaneLayout(element)
  const left = desktop ? rect.left : 0
  const top = desktop ? rect.top : 0
  const verticalToolbar = current.toolbar?.getAttribute('aria-orientation') === 'vertical'
  const toolbarRect = verticalToolbar ? current.toolbar.getBoundingClientRect() : null
  const bottom = rect.height - (current.toolbar && !verticalToolbar ? current.toolbar.offsetHeight : 0) - 16
  occupied.length = 0
  if (toolbarRect) {
    occupied.push({
      x: toolbarRect.left - left,
      y: toolbarRect.top - top,
      width: toolbarRect.width,
      height: toolbarRect.height,
    })
  }

  for (const entry of current.ordered) {
    const { piece, button, width, height } = entry
    point.copy(piece.center).addScaledVector(piece.worldOffset, piece.amount).applyMatrix4(current.camera)
    const centerX = (point.x + 1) * size.width / 2 - left
    const y = Math.round((1 - point.y) * size.height / 2 - top - height / 2)
    let x
    if (amount > 0.35 && Math.abs(point.z) <= 1 && y >= 0 && y + height <= bottom) {
      // Use the projected edges so even wide parts have a gap beside their label.
      const { min, max } = piece.box
      let minX = centerX
      let maxX = centerX
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z)
          .addScaledVector(piece.worldOffset, piece.amount)
          .applyMatrix4(current.camera)
        const edge = (corner.x + 1) * size.width / 2 - left
        minX = Math.min(minX, edge)
        maxX = Math.max(maxX, edge)
      }
      const fits = (candidate) => candidate >= 0 && candidate + width <= rect.width
        && !occupied.some((other) => candidate < other.x + other.width + 3 && candidate + width + 3 > other.x
          && y < other.y + other.height + 3 && y + height + 3 > other.y)
      const leftX = Math.floor(minX - width - LABEL_GAP)
      const rightX = Math.ceil(maxX + LABEL_GAP)
      const preferLeft = centerX < rect.width / 2
      const preferred = preferLeft ? leftX : rightX
      const fallback = preferLeft ? rightX : leftX
      if (fits(preferred)) x = preferred
      else if (fits(fallback)) x = fallback
    }
    const visible = x !== undefined
    if (visible !== entry.visible) button.style.visibility = visible ? 'visible' : 'hidden'
    entry.visible = visible
    if (!visible) continue
    if (x !== entry.x || y !== entry.y) button.style.transform = `translate(${x}px, ${y}px)`
    entry.x = x
    entry.y = y
    occupied.push(entry)
  }
}

export function useModelLabels({
  getPieces, active, labels, labelLayer, frame, framedRegion, framedPart, showFascia, onSelectPart,
}) {
  const layout = useRef(null)

  useLayoutEffect(() => {
    if (!active || !labels || !framedRegion || !labelLayer.current) return
    const pieces = getPieces()
    if (!pieces) return
    const layer = labelLayer.current
    const fragment = document.createDocumentFragment()
    const entries = []
    for (const piece of pieces) {
      const { part } = piece
      if (part.region !== framedRegion || (part.kind === 'fascia' && !showFascia)) continue
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'explore-part-label'
      button.textContent = part.label
      // Every piece has a keyboard-accessible equivalent in the sidebar.
      button.tabIndex = -1
      button.onclick = () => onSelectPart(part)
      fragment.append(button)
      entries.push({ piece, button, width: 0, height: 0, visible: false, x: NaN, y: NaN })
    }
    layer.append(fragment)
    for (const entry of entries) {
      entry.width = entry.button.offsetWidth
      entry.height = entry.button.offsetHeight
    }
    layout.current = {
      entries, ordered: entries, camera: new Matrix4(), nextCamera: new Matrix4(), point: new Vector3(), corner: new Vector3(), occupied: [],
      amount: NaN, selected: undefined, toolbar: layer.closest('[data-viewer-root]')?.querySelector('[role="toolbar"]'), toolbarOrientation: null,
    }
    return () => {
      entries.forEach(({ button }) => button.remove())
      layout.current = null
    }
  }, [getPieces, active, labels, labelLayer, framedRegion, showFascia, onSelectPart])

  useFrame(({ camera, size }) => {
    const current = layout.current
    if (!current?.entries.length) return
    positionLabels(current, camera, size, frame.current, framedPart)
  })
}
