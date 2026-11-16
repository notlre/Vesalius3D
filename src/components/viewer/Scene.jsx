import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { OrbitControls } from '@react-three/drei'
import CameraRig from './CameraRig'
import ModelView from './ModelView'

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
                highlightColor={highlightColor}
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
                onBounds={handleBounds}
                onReady={onModelReady}
              />
            </Suspense>
          ),
      )}
    </>
  )
}
