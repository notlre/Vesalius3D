const targetFor = (chunk) => chunk.kind === 'document' ? null : {
  system: chunk.system, region: chunk.region ?? null, partId: chunk.partId ?? null,
}

/** Consolidate displayed sources without discarding the original excerpt-level evidence. */
export function formatCitations(answer, matches) {
  const sources = []
  const groups = new Map()
  const rewritten = answer.replace(/\[(\d+)\]/g, (_, number) => {
    const chunk = matches[Number(number) - 1].chunk
    // Distinct parts can share a region URL: retain their individual viewer targets.
    const key = chunk.kind === 'part' ? `${chunk.system}:part:${chunk.partId}` : chunk.source.url
    let source = groups.get(key)
    if (!source) {
      const type = chunk.kind === 'document' ? 'document' : 'website'
      source = {
        ...chunk.source, number: sources.length + 1, type,
        title: type === 'website'
          ? chunk.source.title.replace(/^Vesalius3D · /, '')
          : chunk.source.title,
        reference: chunk.reference, target: targetFor(chunk),
      }
      groups.set(key, source)
      sources.push(source)
    }
    return `[${source.number}]`
  }).replace(/\[\d+\](?:[ \t]*,?[ \t]*\[\d+\])+/g, (group) => [...new Set(group.match(/\[\d+\]/g))].join(' '))
  return { answer: rewritten, sources }
}
