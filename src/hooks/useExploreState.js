import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router'
import regionData from '../data/regions.json'

const SYSTEMS = ['skeletal', 'muscular']
const REGION_IDS = regionData.regions.map((r) => r.id)
const DEFAULT_REGION = REGION_IDS[0]

/**
 * Explore page state. It lives in the URL, so links and the back button work:
 *   ?system=skeletal|muscular
 *   ?region=<region id>   frames that region
 *   ?region=all           whole body
 *   (no region)           opening state: whole body, Head & Neck on the card
 */
export function useExploreState() {
  const [params, setParams] = useSearchParams()
  // Region whose camera framing was cancelled with the reset button
  const [dismissed, setDismissed] = useState(null)
  // Bumped on every reset so the camera returns home even if nothing else changed
  const [resetToken, setResetToken] = useState(0)

  const system = SYSTEMS.includes(params.get('system'))
    ? params.get('system')
    : 'skeletal'

  const raw = params.get('region')
  const hasRegion = REGION_IDS.includes(raw)
  // Region shown on the card: null means "whole body"
  const region = raw === 'all' ? null : hasRegion ? raw : DEFAULT_REGION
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

  const setSystem = useCallback((next) => update({ system: next }), [update])

  const selectRegion = useCallback(
    (id) => {
      setDismissed(null)
      update({ region: id })
    },
    [update],
  )

  const showWhole = useCallback(() => {
    setDismissed(null)
    setResetToken((t) => t + 1)
    update({ region: 'all' })
  }, [update])

  // Back to the whole-body view without changing what the card shows
  const resetView = useCallback(() => {
    setDismissed(hasRegion ? raw : null)
    setResetToken((t) => t + 1)
  }, [hasRegion, raw])

  return {
    system,
    region,
    framedRegion,
    resetToken,
    setSystem,
    selectRegion,
    showWhole,
    resetView,
  }
}