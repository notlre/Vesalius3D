let audioContext
const decodedAudio = new Map()
const activeSounds = new Map()
const channelVersions = new Map()
const typingSources = new Set()
const typingNoiseBuffers = new WeakMap()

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
  if (channel === 'typing') {
    typingSources.forEach((source) => {
      try { source.stop() } catch { /* Already stopped. */ }
    })
    typingSources.clear()
  }
}

function getTypingNoiseBuffer(context) {
  let buffer = typingNoiseBuffers.get(context)
  if (buffer) return buffer

  const sampleRate = context.sampleRate || 44100
  const length = Math.round(sampleRate * 0.09)
  buffer = context.createBuffer(1, length, sampleRate)
  const samples = buffer.getChannelData(0)
  for (let index = 0; index < samples.length; index += 1) {
    samples[index] = (Math.random() * 2 - 1) * (1 - index / samples.length)
  }
  typingNoiseBuffers.set(context, buffer)
  return buffer
}

export function playCreamyTypingSound({ volume = 0.12, channel = 'typing' } = {}) {
  const context = getAudioContext()
  if (!context?.createOscillator || !context?.createBiquadFilter || !context?.createBuffer) return Promise.resolve(null)

  const version = channelVersions.get(channel) ?? 0

  const resume = context.state === 'suspended'
    ? context.resume().catch(() => {})
    : Promise.resolve()

  return resume.then(() => {
    if (channelVersions.get(channel) !== version) return null

    const noise = context.createBufferSource()
    const filter = context.createBiquadFilter()
    const noiseGain = context.createGain()
    const body = context.createOscillator()
    const bodyGain = context.createGain()
    const now = context.currentTime
    const sources = [noise, body]

    noise.buffer = getTypingNoiseBuffer(context)
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(1450 + Math.random() * 250, now)
    filter.Q.setValueAtTime(0.65, now)
    noiseGain.gain.setValueAtTime(0.0001, now)
    noiseGain.gain.linearRampToValueAtTime(volume, now + 0.003)
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07)
    noise.connect(filter)
    filter.connect(noiseGain)
    noiseGain.connect(context.destination)

    body.type = 'sine'
    body.frequency.setValueAtTime(190 + Math.random() * 35, now)
    body.frequency.exponentialRampToValueAtTime(135, now + 0.055)
    bodyGain.gain.setValueAtTime(0.0001, now)
    bodyGain.gain.linearRampToValueAtTime(volume * 0.38, now + 0.004)
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065)
    body.connect(bodyGain)
    bodyGain.connect(context.destination)

    sources.forEach((source) => {
      typingSources.add(source)
      source.onended = () => typingSources.delete(source)
    })

    try {
      sources.forEach((source) => {
        source.start(now)
        source.stop(now + 0.075)
      })
    } catch {
      sources.forEach((source) => typingSources.delete(source))
      return null
    }

    return sources
  }).catch(() => null)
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
