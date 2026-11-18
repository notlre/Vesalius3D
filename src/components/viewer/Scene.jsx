import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector2 } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import CameraRig from './CameraRig'
import ModelView from './ModelView'

function OutlineRenderer({ objectsBySystem, system, color }) {
  const { camera, gl, scene, size } = useThree()
  const outlineRef = useRef(null)
  const { composer, outline, output } = useMemo(() => {
    const composer = new EffectComposer(gl)
    composer.addPass(new RenderPass(scene, camera))
    const outline = new OutlinePass(new Vector2(size.width, size.height), scene, camera)
    outline.edgeStrength = 4
    outline.edgeThickness = system === 'skeletal' ? 3.25 : 3
    outline.downSampleRatio = 2
    outline.pulsePeriod = 0
    outline.usePatternTexture = false
    composer.addPass(outline)
    const output = new OutputPass()
    composer.addPass(output)
    return { composer, outline, output }
  }, [camera, gl, scene, size.height, size.width, system])

  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio())
    composer.setSize(size.width, size.height)
  }, [composer, gl, size.height, size.width])

  useEffect(() => {
    outlineRef.current = outline
    outline.visibleEdgeColor.set(color)
    outline.hiddenEdgeColor.set(color)
  }, [color, outline])

  useEffect(() => () => {
    outline.dispose()
    output.dispose()
    composer.dispose()
  }, [composer, outline, output])

  useFrame((_, delta) => {
    const pass = outlineRef.current
    if (!pass) return
    pass.selectedObjects = objectsBySystem.current[system] ?? []
    composer.render(delta)
  }, 1)

  return null
}

export default function Scene({
  urls,
  system,
  highlightColor,
  modelReady,
  framedRegion,
  isolatedRegion,
  framedPart,
  resetToken,
  command,
  zoomLocked,
  frame,
  spread,
  fitRequest,
  showFascia,
  labels,
  labelLayer,
  onPick,
  onSelectPart,
  onModelReady,
}) {
  // Bounding box of every region and part, per system, filled in by ModelView
  const registry = useRef({})
  const outlineObjects = useRef({})
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = (event) => setReducedMotion(event.matches)
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])
  const handleBounds = useCallback((name, bounds) => {
    if (bounds) registry.current[name] = { bounds }
    else delete registry.current[name]
  }, [])
  const handleOutlineObjects = useCallback((name, objects) => {
    outlineObjects.current[name] = objects
  }, [])

  // Intensities are multiplied by PI: current three.js lights are physically
  // based, so this matches the brightness of the prototype's older three.js.
  return (
    <>
      <hemisphereLight color="#ffffff" groundColor="#556677" intensity={0.9 * Math.PI} />
      <directionalLight color="#ffffff" intensity={1.1 * Math.PI} position={[1.5, 2.5, 3]} />
      <directionalLight color="#aaccff" intensity={0.4 * Math.PI} position={[-2, 1, -2]} />

      <OrbitControls
        makeDefault
        enableDamping={!reducedMotion}
        enablePan
        enableZoom={!zoomLocked}
        minDistance={zoomLocked ? 0 : 0.2}
        maxDistance={zoomLocked ? Infinity : fitRequest.value > 0 ? 10 : 5}
        target={[0, 0.88, 0]}
      />
      <CameraRig
        system={system}
        framedRegion={framedRegion}
        framedPart={framedPart}
        resetToken={resetToken}
        command={command}
        zoomLocked={zoomLocked}
        registry={registry}
        frame={frame}
        spread={spread}
        fitRequest={fitRequest}
        showFascia={showFascia}
      />

      {Object.entries(urls).map(
        ([name, url]) =>
          url && (
            <Suspense key={name} fallback={null}>
              <ModelView
                system={name}
                url={url}
                active={name === system && modelReady}
                hold={!modelReady}
                framedRegion={framedRegion}
                isolatedRegion={isolatedRegion}
                framedPart={framedPart}
                spread={spread}
                showFascia={showFascia}
                labels={labels}
                labelLayer={labelLayer}
                frame={frame}
                onPick={onPick}
                onSelectPart={onSelectPart}
                onOutlineObjects={handleOutlineObjects}
                onBounds={handleBounds}
                onReady={onModelReady}
              />
            </Suspense>
          ),
      )}
      <OutlineRenderer objectsBySystem={outlineObjects} system={system} color={highlightColor} />
    </>
  )
}
