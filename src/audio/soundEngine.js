let audioContext
const decodedAudio = new Map()
const activeSounds = new Map()
const channelVersions = new Map()

function getAudioContext() {
  if (audioContext) return audioContext
  const AudioContextConstructor = globalThis.AudioContext ?? globalThis.webkitAudioContext
  if (!AudioContextConstructor) return null
  try {
    audioContext = new AudioContextConstructor()
  } catch {
    return null
  }
  return audioContext
}

export function decodeSound(sound) {
  const { dataUri } = sound ?? {}
  if (!dataUri) return Promise.resolve(null)

  const cached = decodedAudio.get(dataUri)
  if (cached) return cached

  const context = getAudioContext()
  if (!context) return Promise.resolve(null)

  const decoding = (async () => {
    const encoded = dataUri.split(',')[1]
    const binary = atob(encoded)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index)
    }
    return context.decodeAudioData(bytes.buffer.slice(0))
  })()

  decodedAudio.set(dataUri, decoding)
  decoding.catch(() => {
    if (decodedAudio.get(dataUri) === decoding) decodedAudio.delete(dataUri)
  })
  return decoding
}

function stopActiveSound(channel) {
  const playback = activeSounds.get(channel)
  if (!playback) return
  activeSounds.delete(channel)
  try {
    playback.source.stop()
  } catch {
    // A sound may have ended between the stop request and this call.
  }
}

export function stopSound(channel) {
  channelVersions.set(channel, (channelVersions.get(channel) ?? 0) + 1)
  stopActiveSound(channel)
}

export function playSound(sound, { volume = 1, playbackRate = 1, channel, interrupt = false } = {}) {
  const context = getAudioContext()
  if (!context) return Promise.resolve(null)

  let version
  if (channel && interrupt) {
    version = (channelVersions.get(channel) ?? 0) + 1
    channelVersions.set(channel, version)
    stopActiveSound(channel)
  }

  const resume = context.state === 'suspended'
    ? context.resume().catch(() => {})
    : Promise.resolve()

  return Promise.all([decodeSound(sound), resume]).then(([buffer]) => {
    if (!buffer || (channel && interrupt && channelVersions.get(channel) !== version)) return null

    const source = context.createBufferSource()
    const gain = context.createGain()
    source.buffer = buffer
    source.playbackRate.value = playbackRate
    gain.gain.value = volume
    source.connect(gain)
    gain.connect(context.destination)
    source.onended = () => {
      if (channel && activeSounds.get(channel)?.source === source) activeSounds.delete(channel)
    }

    if (channel) activeSounds.set(channel, { source, version })
    try {
      source.start(0)
    } catch {
      if (channel && activeSounds.get(channel)?.source === source) activeSounds.delete(channel)
      return null
    }

    return {
      stop: () => {
        if (channel && activeSounds.get(channel)?.source === source) stopSound(channel)
        else {
          try { source.stop() } catch { /* Already stopped. */ }
        }
      },
    }
  }).catch(() => null)
}
