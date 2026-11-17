const words = (text) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

// Edit distance includes adjacent swapped letters, a common typing mistake.
function distance(a, b) {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i])
  rows[0] = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (a[i - 1] !== b[j - 1]))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1)
      }
    }
  }
  return rows[a.length][b.length]
}

export function searchParts(parts, query) {
  const terms = words(query)
  if (!terms.length) return parts
  return parts.map((part) => {
    const tokens = words(part.label)
    const scores = terms.map((term) => Math.min(...tokens.map((token) => {
      if (term === token) return 0
      // Side and number constraints must remain precise; short queries use prefixes only.
      if (/^\d+$/.test(term) || ['left', 'right'].includes(term)) return Infinity
      if (term.length >= 2 && token.startsWith(term)) return 1
      if (term.length < 4 || ['left', 'right'].includes(token) || /^\d+$/.test(token)) return Infinity
      const edits = distance(term, token)
      return edits <= (term.length >= 7 ? 2 : 1) ? 2 + edits : Infinity
    })))
    const score = scores.reduce((sum, value) => sum + value, 0)
    return { part, score }
  }).filter(({ score }) => Number.isFinite(score))
    .sort((a, b) => a.score - b.score)
    .map(({ part }) => part)
}
