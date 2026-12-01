export const LEARN_MODES = ['nameIt', 'findIt']

const SYSTEMS = ['skeletal', 'muscular']

export const emptyProgress = () => ({ version: 1, systems: { skeletal: {}, muscular: {} } })

const validScore = (score) => score && Number.isInteger(score.correct) && Number.isInteger(score.total)
  && score.total > 0 && score.correct >= 0 && score.correct <= score.total

export function progressFromRows(rows = []) {
  const progress = emptyProgress()
  for (const row of rows ?? []) {
    if (!SYSTEMS.includes(row?.system) || !LEARN_MODES.includes(row?.mode) || typeof row?.region !== 'string') continue
    const score = { correct: Number(row.correct), total: Number(row.total) }
    if (!validScore(score)) continue
    progress.systems[row.system][row.region] = {
      ...progress.systems[row.system][row.region],
      [row.mode]: score,
    }
  }
  return progress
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

export function mergeLearnBest(progress, system, region, mode, score) {
  const previous = getModeBest(progress, system, region, mode, score.total)
  if (previous && previous.correct >= score.correct) return { progress, improved: false }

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
  return { progress: next, improved: true }
}
