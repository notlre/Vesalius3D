import { useCallback, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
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
  const location = useLocation()
  // Bumped on every reset so the camera returns home even if nothing else changed
  const [resetToken, setResetToken] = useState(0)
  const [showFascia, setShowFascia] = useState(false)

  const system = SYSTEMS.includes(params.get('system'))
    ? params.get('system')
    : 'skeletal'

  const raw = params.get('region')
  const hasRegion = REGION_IDS.includes(raw)
  // Region shown in the right panel
  const region = hasRegion ? raw : DEFAULT_REGION
  const [selection, setSelection] = useState(() => ({
    key: location.key,
    panelOpen: hasRegion && !location.state?.collapseExplorePanel,
    part: null,
    isolated: false,
    dismissed: Boolean(location.state?.dismissExploreRegion),
  }))
  if (selection.key !== location.key) {
    setSelection({
      key: location.key,
      panelOpen: hasRegion && !location.state?.collapseExplorePanel,
      part: null,
      isolated: false,
      dismissed: Boolean(location.state?.dismissExploreRegion),
    })
  }
  const { panelOpen, part, dismissed, isolated } = selection
  // Region the camera is framing (others are dimmed): null means whole body
  const framedRegion = hasRegion && !dismissed ? raw : null

  const update = useCallback(
    (changes, options) => {
      setParams((prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(changes)) {
          if (value == null) next.delete(key)
          else next.set(key, value)
        }
        return next
      }, options)
    },
    [setParams],
  )

  const setSystem = useCallback(
    (next) => {
      if (next === system) return
      update({ system: next }, { state: { collapseExplorePanel: true, dismissExploreRegion: dismissed } })
    },
    [dismissed, system, update],
  )

  const selectRegion = useCallback(
    (id) => {
      if (!REGION_IDS.includes(id)) return
      if (id === raw) {
        setSelection((current) => ({ ...current, panelOpen: true, part: null, dismissed: false }))
      } else {
        update({ region: id })
      }
      setResetToken((t) => t + 1)
    },
    [raw, update],
  )

  // Click a part to highlight it and frame it; click it again to let go
  const selectPart = useCallback((piece) => {
    setSelection((current) => {
      const part = current.part?.id === piece?.id ? null : piece
      return { ...current, panelOpen: part !== null, part, dismissed: false }
    })
  }, [])

  const toggleFascia = useCallback(() => {
    setShowFascia((current) => !current)
    setSelection((current) => current.part?.kind === 'fascia'
      ? { ...current, part: null }
      : current)
  }, [])

  const toggleIsolation = useCallback(() => {
    if (!framedRegion) return
    setSelection((current) => ({ ...current, isolated: !current.isolated }))
  }, [framedRegion])

  // Back to the whole-body view while keeping the region link
  const resetView = useCallback(() => {
    setSelection((current) => ({ ...current, panelOpen: false, part: null, dismissed: true, isolated: false }))
    setResetToken((t) => t + 1)
  }, [])

  return {
    system,
    region,
    hasRegion,
    panelOpen,
    framedRegion,
    isolatedRegion: isolated ? framedRegion : null,
    toggleIsolation,
    part,
    showFascia,
    toggleFascia,
    resetToken,
    setSystem,
    selectRegion,
    selectPart,
    resetView,
  }
}
