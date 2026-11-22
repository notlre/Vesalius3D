import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { decodeSound, playSound, stopSound } from './soundEngine'
import { click003Sound } from './sounds/click-003'
import { clickSoftSound } from './sounds/click-soft'
import { errorBuzzSound } from './sounds/error-buzz'
import { successChimeSound } from './sounds/success-chime'
import { switchOffSound } from './sounds/switch-off'
import { switchOnSound } from './sounds/switch-on'

const SOUND_KEY = 'vesalius3d:explore-sound-enabled'

function readPreference() {
  try {
    const saved = globalThis.localStorage?.getItem(SOUND_KEY)
    return saved == null ? true : saved !== 'false'
  } catch {
    return true
  }
}

function savePreference(enabled) {
  try {
    globalThis.localStorage?.setItem(SOUND_KEY, String(enabled))
  } catch {
    // Audio remains available for this visit when storage is unavailable.
  }
}

const sounds = {
  action: { asset: clickSoftSound, volume: 0.14 },
  typing: { asset: click003Sound, volume: 0.06, channel: 'typing', interrupt: true },
  switchOn: { asset: switchOnSound, volume: 0.14, channel: 'switch', interrupt: true },
  switchOff: { asset: switchOffSound, volume: 0.13, channel: 'switch', interrupt: true },
  correct: { asset: successChimeSound, volume: 0.22, channel: 'feedback', interrupt: true },
  incorrect: { asset: errorBuzzSound, volume: 0.09, channel: 'feedback', interrupt: true },
}

export function useExploreSounds() {
  const [enabled, setEnabled] = useState(readPreference)
  const enabledRef = useRef(enabled)
  const lastTypingAt = useRef(-Infinity)

  useEffect(() => {
    enabledRef.current = enabled
  }, [enabled])

  useEffect(() => {
    if (!enabled) return
    void Promise.all(Object.values(sounds).map(({ asset }) => decodeSound(asset))).catch(() => {})
  }, [enabled])

  useEffect(() => () => {
    stopSound('typing')
    stopSound('feedback')
    stopSound('switch')
  }, [])

  const playCue = useCallback((name, force = false) => {
    if (!force && !enabledRef.current) return
    const cue = sounds[name]
    if (!cue) return
    void playSound(cue.asset, cue)
  }, [])

  const playAction = useCallback(() => playCue('action'), [playCue])
  const playSwitch = useCallback((nextEnabled, force = false) => {
    playCue(nextEnabled ? 'switchOn' : 'switchOff', force)
  }, [playCue])
  const playTyping = useCallback(() => {
    if (!enabledRef.current) return
    const now = globalThis.performance?.now?.() ?? Date.now()
    if (now - lastTypingAt.current < 40) return
    lastTypingAt.current = now
    playCue('typing')
  }, [playCue])
  const playCorrect = useCallback(() => playCue('correct'), [playCue])
  const playIncorrect = useCallback(() => playCue('incorrect'), [playCue])

  const toggleEnabled = useCallback(() => {
    const next = !enabledRef.current
    if (next) {
      enabledRef.current = true
      setEnabled(true)
      playSwitch(true, true)
    } else {
      playSwitch(false, true)
      stopSound('typing')
      stopSound('feedback')
      enabledRef.current = false
      setEnabled(false)
    }
    savePreference(next)
  }, [playSwitch])

  return useMemo(() => ({
    enabled,
    toggleEnabled,
    playAction,
    playSwitch,
    playTyping,
    playCorrect,
    playIncorrect,
  }), [enabled, toggleEnabled, playAction, playSwitch, playTyping, playCorrect, playIncorrect])
}
