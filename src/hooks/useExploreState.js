import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router'
import regionData from '../data/regions.json'

const SYSTEMS = ['skeletal', 'muscular']
const REGION_IDS = regionData.regions.map((r) => r.id)
const DEFAULT_REGION = REGION_IDS[0]

/**
 * Explore page state. The system and region live in the URL, so links and the
 * back button work:
 *   ?system=skeletal|muscular
 *   ?region=<region id>   frames that region
 *   (no region)           opening state: whole body, details panel hidden
 * The selected part is not in the URL. It resets when the region or system changes.
 */
export function useExploreState() {
  const [params, setParams] = useSearchParams()
  // Region whose camera framing was cancelled with the reset button
  const [dismissed, setDismissed] = useState(null)
  // Bumped on every reset so the camera returns home even if nothing else changed
  const [resetToken, setResetToken] = useState(0)
  // Name of the selected part (null = none)
  const [part, setPart] = useState(null)

  const system = SYSTEMS.includes(params.get('system'))
    ? params.get('system')
    : 'skeletal'

  const raw = params.get('region')
  const hasRegion = REGION_IDS.includes(raw)
  // Region shown in the right panel
  const region = hasRegion ? raw : DEFAULT_REGION
  // Region the camera is framing (others are dimmed): null means whole body
  const framedRegion = hasRegion && raw !== dismissed ? raw : null

  const update = useCallback(
    (changes) => {
      setParams((prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(changes)) {
          if (value == null) next.delete(key)
          else next.set(key, value)
        }
        return next
      })
    },
    [setParams],
  )

  const setSystem = useCallback(
    (next) => {
      setPart(null)
      update({ system: next })
    },
    [update],
  )

  const selectRegion = useCallback(
    (id) => {
      setDismissed(null)
      setPart(null)
      setResetToken((t) => t + 1)
      update({ region: id })
    },
    [update],
  )

  // Click a part to highlight it and frame it; click it again to let go
  const selectPart = useCallback(
    (name) => {
      setDismissed(null)
      setPart((current) => (current === name ? null : name))
      update({ region })
    },
    [update, region],
  )

  // Back to the whole-body view without changing what the panel shows
  const resetView = useCallback(() => {
    setDismissed(hasRegion ? raw : null)
    setPart(null)
    setResetToken((t) => t + 1)
  }, [hasRegion, raw])

  return {
    system,
    region,
    hasRegion,
    framedRegion,
    part,
    resetToken,
    setSystem,
    selectRegion,
    selectPart,
    resetView,
  }
}
