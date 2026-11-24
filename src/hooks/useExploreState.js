import { useCallback, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import regionData from '../data/regions.json'
import { partById } from '../utils/parts'
import { validateFocusGroup, validateFocusTarget } from '../utils/anatomyTargets'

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
  const [navigation, setNavigation] = useState(() => ({ locationKey: location.key, revision: 0 }))
  const bumpNavigation = useCallback(() => setNavigation((current) => ({
    ...current,
    revision: current.revision + 1,
  })), [])

  // A history entry can be revisited, so compare with the last key rather than a
  // set of keys already seen. This also makes away-and-back a new navigation.
  if (navigation.locationKey !== location.key) {
    setNavigation((current) => ({ locationKey: location.key, revision: current.revision + 1 }))
  }
  const navigationRevision = navigation.revision

  const system = SYSTEMS.includes(params.get('system'))
    ? params.get('system')
    : 'skeletal'

  const raw = params.get('region')
  const hasRegion = REGION_IDS.includes(raw)
  const requestedGroup = validateFocusGroup(location.state?.chatFocusGroup)
  const focusedGroup = requestedGroup?.system === system && requestedGroup.region === raw
    ? requestedGroup : null
  const requested = focusedGroup ? null : validateFocusTarget(location.state?.chatFocus)
  const focusedPart = requested?.system === system && requested?.region === raw
    && Number.isInteger(requested.partId) ? partById(system, requested.partId) : null
  // Region shown in the right panel
  const region = hasRegion ? raw : DEFAULT_REGION
  const [selection, setSelection] = useState(() => ({
    key: location.key,
    panelOpen: hasRegion && !location.state?.collapseExplorePanel,
    part: focusedPart,
    group: focusedGroup,
    isolated: false,
    dismissed: Boolean(location.state?.dismissExploreRegion),
  }))
  if (selection.key !== location.key) {
    setSelection({
      key: location.key,
      panelOpen: hasRegion && !location.state?.collapseExplorePanel,
      part: focusedPart,
      group: focusedGroup,
      isolated: false,
      dismissed: Boolean(location.state?.dismissExploreRegion),
    })
  }
  const { panelOpen, part, group: selectedGroup, dismissed, isolated } = selection
  const groupHasFascia = selectedGroup?.system === system
    && selectedGroup.partIds.some((id) => partById(system, id)?.kind === 'fascia')
  const visibleFascia = showFascia || groupHasFascia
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
  const replaceLocationState = useCallback((changes) => {
    update({}, { replace: true, state: { ...location.state, ...changes } })
  }, [location.state, update])

  const setSystem = useCallback(
    (next) => {
      if (next === system) return
      bumpNavigation()
      setSelection((current) => ({ ...current, group: null }))
      update({ system: next }, { state: { collapseExplorePanel: true, dismissExploreRegion: dismissed } })
    },
    [bumpNavigation, dismissed, system, update, setSelection],
  )

  const selectRegion = useCallback(
    (id) => {
      if (!REGION_IDS.includes(id)) return
      bumpNavigation()
      if (id === raw) {
        if (location.state?.chatFocusGroup || location.state?.chatFocus) {
          replaceLocationState({ chatFocusGroup: null, chatFocus: null, collapseExplorePanel: false, dismissExploreRegion: false })
        }
        setSelection((current) => ({ ...current, panelOpen: true, part: null, group: null, dismissed: false }))
      } else {
        setSelection((current) => ({ ...current, group: null }))
        update({ region: id })
      }
      setResetToken((t) => t + 1)
    },
    [bumpNavigation, raw, update, setSelection, location.state, replaceLocationState],
  )

  // Click a part to highlight it and frame it; click it again to let go
  const selectPart = useCallback((piece) => {
    bumpNavigation()
    const nextPart = part?.id === piece?.id ? null : piece
    if (location.state?.chatFocusGroup || location.state?.chatFocus) {
      replaceLocationState({
        chatFocusGroup: null,
        chatFocus: nextPart ? { system, region: nextPart.region, partId: nextPart.id } : null,
      })
    }
    setSelection((current) => {
      const part = current.part?.id === piece?.id ? null : piece
      return { ...current, panelOpen: true, part, group: null, dismissed: false }
    })
  }, [bumpNavigation, setSelection, part, location.state, replaceLocationState, system])

  const focusAnatomy = useCallback((rawTarget) => {
    const target = validateFocusTarget(rawTarget)
    if (!target) return
    const piece = target.partId == null ? null : partById(target.system, target.partId)
    bumpNavigation()
    if (piece?.kind === 'fascia') setShowFascia(true)
    // Carry the full focus through navigation so URL changes cannot clear the selected part.
    if (target.system !== system || target.region !== raw) {
      update({ system: target.system, region: target.region }, { state: { chatFocus: target } })
    } else {
      if (location.state?.chatFocusGroup || location.state?.chatFocus) {
        replaceLocationState({ chatFocusGroup: null, chatFocus: target })
      }
      setSelection((current) => ({ ...current, panelOpen: true, part: piece, group: null, dismissed: false, isolated: false }))
    }
    setResetToken((value) => value + 1)
  }, [bumpNavigation, system, raw, update, setSelection, location.state, replaceLocationState])

  const focusGroup = useCallback((rawGroup) => {
    const nextGroup = validateFocusGroup(rawGroup)
    if (!nextGroup) return
    bumpNavigation()
    if (nextGroup.partIds.some((id) => partById(nextGroup.system, id)?.kind === 'fascia')) setShowFascia(true)
    if (nextGroup.system !== system || nextGroup.region !== raw) {
      update({ system: nextGroup.system, region: nextGroup.region }, { state: { chatFocusGroup: nextGroup } })
    } else {
      replaceLocationState({
        chatFocus: null,
        chatFocusGroup: nextGroup,
        collapseExplorePanel: false,
        dismissExploreRegion: false,
      })
      setSelection((current) => ({
        ...current,
        panelOpen: true,
        part: null,
        group: nextGroup,
        dismissed: false,
        isolated: false,
      }))
    }
    setResetToken((value) => value + 1)
  }, [bumpNavigation, system, raw, update, replaceLocationState, setSelection])

  const clearGroup = useCallback(() => {
    bumpNavigation()
    if (location.state?.chatFocusGroup) replaceLocationState({ chatFocusGroup: null, chatFocus: null })
    setSelection((current) => current.group ? { ...current, group: null } : current)
  }, [bumpNavigation, setSelection, location.state, replaceLocationState])

  const toggleFascia = useCallback(() => {
    bumpNavigation()
    const nextVisible = !(showFascia || groupHasFascia)
    setShowFascia(nextVisible)
    if (groupHasFascia && !nextVisible && location.state?.chatFocusGroup) {
      replaceLocationState({ chatFocusGroup: null, chatFocus: null })
    }
    setSelection((current) => ({
      ...current,
      part: current.part?.kind === 'fascia' && !nextVisible ? null : current.part,
      group: groupHasFascia && !nextVisible ? null : current.group,
    }))
  }, [bumpNavigation, showFascia, groupHasFascia, setSelection, location.state, replaceLocationState])

  const toggleIsolation = useCallback(() => {
    if (!framedRegion) return
    bumpNavigation()
    setSelection((current) => ({ ...current, isolated: !current.isolated }))
  }, [bumpNavigation, framedRegion, setSelection])

  // Back to the whole-body view while keeping the region link
  const resetView = useCallback(() => {
    bumpNavigation()
    if (location.state?.chatFocusGroup || location.state?.chatFocus) {
      replaceLocationState({ chatFocusGroup: null, chatFocus: null, collapseExplorePanel: true, dismissExploreRegion: true })
    }
    setSelection((current) => ({ ...current, panelOpen: false, part: null, group: null, dismissed: true, isolated: false }))
    setResetToken((t) => t + 1)
  }, [bumpNavigation, setSelection, location.state, replaceLocationState])

  const refitView = useCallback(() => {
    bumpNavigation()
    setResetToken((t) => t + 1)
  }, [bumpNavigation])

  return {
    system,
    region,
    hasRegion,
    panelOpen,
    togglePanel: () => setSelection((current) => ({ ...current, panelOpen: !current.panelOpen })),
    framedRegion,
    isolatedRegion: isolated ? framedRegion : null,
    toggleIsolation,
    part,
    selectedGroup,
    showFascia: visibleFascia,
    toggleFascia,
    resetToken,
    setSystem,
    selectRegion,
    selectPart,
    focusAnatomy,
    focusGroup,
    clearGroup,
    navigationRevision,
    resetView,
    refitView,
  }
}
