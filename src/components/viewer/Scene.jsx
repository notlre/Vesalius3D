import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { NormalBlending, Vector2 } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import CameraRig from './CameraRig'
import ModelView from './ModelView'

const INWARD_OUTLINE_FRAGMENT_SHADER = `
  varying vec2 vUv;
  uniform sampler2D maskTexture;
  uniform sampler2D edgeTexture1;
  uniform sampler2D edgeTexture2;
  uniform sampler2D patternTexture;
  uniform float edgeStrength;
  uniform float edgeGlow;
  uniform bool usePatternTexture;

  void main() {
    vec4 edgeValue1 = texture2D(edgeTexture1, vUv);
    vec4 edgeValue2 = texture2D(edgeTexture2, vUv);
    vec4 maskColor = texture2D(maskTexture, vUv);
    vec4 edgeValue = edgeValue1 + edgeValue2 * edgeGlow;
    float insideMask = 1.0 - maskColor.r;
    float line = edgeStrength * insideMask * edgeValue1.a;
    float glow = edgeGlow * edgeValue2.a * mix(0.45, 1.0, insideMask);
    float alpha = clamp(line + glow, 0.0, 1.0);
    vec3 color = edgeValue.a > 0.0001 ? edgeValue.rgb / edgeValue.a : vec3(0.0);
    gl_FragColor = vec4(color, alpha);
  }
`

function OutlineRenderer({ objectsBySystem, system, color }) {
  const { camera, gl, scene, size } = useThree()
  const outlineRef = useRef(null)
  const { composer, outline } = useMemo(() => {
    const composer = new EffectComposer(gl)
    composer.addPass(new RenderPass(scene, camera))
    const outline = new OutlinePass(new Vector2(size.width, size.height), scene, camera)
    outline.edgeStrength = 8.4
    outline.edgeThickness = 6.3
    outline.edgeGlow = 0.65
    outline.downSampleRatio = 1
    outline.pulsePeriod = 0
    outline.usePatternTexture = false
    // Mask to the interior (1 - mask.r) with normal blending so the thickened
    // outline grows inward into the part without washing out bright bone.
    outline.overlayMaterial.blending = NormalBlending
    outline.overlayMaterial.fragmentShader = INWARD_OUTLINE_FRAGMENT_SHADER
    outline.overlayMaterial.needsUpdate = true
    composer.addPass(outline)
    return { composer, outline }
  }, [camera, gl, scene, size.height, size.width])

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
    composer.dispose()
  }, [composer, outline])

  useFrame((_, delta) => {
    const pass = outlineRef.current
    if (!pass) return
    pass.edgeThickness = system === 'skeletal' ? 1.7 : 2.4
    pass.edgeStrength = system === 'skeletal' ? 3.8 : 4.8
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
  learnActive,
  framedPart,
  framedParts,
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
        framedParts={framedParts}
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
                learnActive={learnActive}
                framedPart={framedPart}
                framedParts={framedParts}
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
