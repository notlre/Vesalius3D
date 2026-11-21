export const LEARN_PROGRESS_KEY = 'vesalius-learn-progress:v1'
export const LEARN_MODES = ['nameIt', 'findIt']

const SYSTEMS = ['skeletal', 'muscular']
const emptyProgress = () => ({ version: 1, systems: { skeletal: {}, muscular: {} } })
const validScore = (score) => score && Number.isInteger(score.correct) && Number.isInteger(score.total)
  && score.total > 0 && score.correct >= 0 && score.correct <= score.total

function getStorage() {
  try { return globalThis.localStorage ?? null } catch { return null }
}

export function loadLearnProgress() {
  const storage = getStorage()
  if (!storage) return emptyProgress()
  try {
    const parsed = JSON.parse(storage.getItem(LEARN_PROGRESS_KEY) ?? 'null')
    if (parsed?.version !== 1 || !parsed.systems || typeof parsed.systems !== 'object') return emptyProgress()
    const progress = emptyProgress()
    for (const system of SYSTEMS) {
      const regions = parsed.systems[system]
      if (!regions || typeof regions !== 'object') continue
      for (const [region, modes] of Object.entries(regions)) {
        if (!modes || typeof modes !== 'object') continue
        const scores = {}
        for (const mode of LEARN_MODES) {
          if (validScore(modes[mode])) scores[mode] = { correct: modes[mode].correct, total: modes[mode].total }
        }
        if (Object.keys(scores).length) progress.systems[system][region] = scores
      }
    }
    return progress
  } catch { return emptyProgress() }
}

export function getModeBest(progress, system, region, mode, total) {
  const score = progress?.systems?.[system]?.[region]?.[mode]
  return validScore(score) && score.total === total ? score : null
}

export function getRegionBest(progress, system, region, total) {
  const modes = Object.fromEntries(LEARN_MODES.map((mode) => [
    mode,
    getModeBest(progress, system, region, mode, total),
  ]))
  const best = LEARN_MODES.map((mode) => modes[mode]).filter(Boolean)
    .sort((left, right) => right.correct - left.correct)[0] ?? null
  return {
    modes,
    best,
    correct: best?.correct ?? 0,
    total,
    percentage: best ? Math.round((best.correct / total) * 100) : 0,
    started: Boolean(best),
  }
}

export function saveLearnBest(progress, system, region, mode, score) {
  const previous = getModeBest(progress, system, region, mode, score.total)
  if (previous && previous.correct >= score.correct) return { progress, persisted: true, improved: false }

  const next = {
    version: 1,
    systems: {
      ...progress.systems,
      [system]: {
        ...progress.systems[system],
        [region]: {
          ...progress.systems[system][region],
          [mode]: { correct: score.correct, total: score.total },
        },
      },
    },
  }
  const storage = getStorage()
  if (!storage) return { progress: next, persisted: false, improved: true }
  try {
    storage.setItem(LEARN_PROGRESS_KEY, JSON.stringify(next))
    return { progress: next, persisted: true, improved: true }
  } catch { return { progress: next, persisted: false, improved: true } }
}
