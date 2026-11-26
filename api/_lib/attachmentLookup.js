import { attachmentEdges, attachmentSourceChunks } from './attachmentEvidence.js'
import { hasLocationIntent } from './anatomyTerms.js'
import { formatCitations } from './citations.js'
import { MEDICAL_REPLY, NOT_COVERED } from './prompt.js'
import { groupTargets } from '../../src/utils/anatomyTargets.js'

const positiveRelation = /\b(?:attach(?:es|ed|ing|ment|ments)?|connect(?:s|ed|ing)?|link(?:s|ed)?|join(?:s|ed)?|anchor(?:s|ed)?|origin(?:s)?|originat(?:e|es|ed|ing)\s+from|arise(?:s|n|d|ing)?\s+from|insertion(?:s)?|insert(?:s|ed|ing)?)\b/i
const explicitShow = /\b(?:show|display|highlight|locate|find|point(?:\s+out)?|see)\b/i
const extraExplanation = /\b(?:explain|why|how|function|functions|action|actions|movement|stabiliz\w*|rotate|rotation|move|moves|work|works|compare|difference)\b/i
const unsupportedRelation = /\b(?:movement|stabiliz\w*|innervat\w*|nerve|nerves|tendon|tendons|ligament|ligaments|fascia|cartilage|joint|joints|organ|organs|vessel|vessels)\b/i
const negatedRelation = (question) => /\b(?:not|never|without|don't|doesn't|do not|does not)\s+(?:(?:really|directly|actually|to)\s+)?(?:attach(?:es|ed|ing|ment|ments)?|connect(?:s|ed|ing)?|link(?:s|ed)?|join(?:s|ed|ing)?|anchor(?:s|ed|ing)?|origin(?:s)?|originat(?:e|es|ed|ing)|aris(?:e|es|en|ing)|insert(?:s|ed|ing|ion|ions)?)\b/i.test(question)
const negatedDisplay = (question) => /\b(?:not|never|don't|doesn't|do not|does not)\s+(?:(?:please|just)\s+)?(?:show|display|highlight|locate|find|point(?:\s+out)?|see)\b/i.test(question)
const normalize = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const simpleUnsupportedQuestion = (question) => !/[?].*[?]/s.test(question) && !/[;\n]/.test(question)
  && !/\b(?:and|also)\s+(?:what|which|why|how|where|explain|describe|tell me|can you)\b/i.test(question)
const boundedQuestion = (question) => !extraExplanation.test(question)
  && !/;|\n|\b(?:and|also)\s+(?:what|which|why|how|where|explain|describe|tell me|can you)\b/i.test(question)
const explicitShowIntent = (question) => explicitShow.test(question) && !negatedDisplay(question)
const boundedExplicitShowRequest = (question) => explicitShowIntent(question) && boundedQuestion(question)
const explicitRole = (question) => {
  const roles = []
  if (/\b(?:origins?|arises?|arising|originat(?:e|es|ed|ing))\b/i.test(question)) roles.push('origin')
  if (/\b(?:insertion|insertions|inserts?|inserted|inserting)\b/i.test(question)) roles.push('insertion')
  return roles
}

const catalogTarget = (chunk) => ({ system: chunk.system, region: chunk.region, partId: chunk.partId })
const label = (chunk) => chunk.title
const sourceKey = (source) => source.target?.partId != null
  ? `${source.target.system}:part:${source.target.partId}`
  : source.url

function subjectParts(subject) {
  return [...(subject.targets ?? []).filter(({ kind }) => kind === 'part'), ...(subject.models ?? [])]
}

function expandedTargets(subject) {
  const requested = subjectParts(subject)
  const all = attachmentEdges.flatMap(({ muscle, bone }) => [muscle, bone])
  for (const target of subject.targets ?? []) {
    if (target.kind === 'region') all.filter((part) => part.system === target.system && part.region === target.region)
      .forEach((part) => requested.push(part))
  }
  const available = new Set(all.map(({ id }) => id))
  const models = (subject.models ?? []).map(({ system }) => system)
  for (const system of models) {
    for (const part of all) if (part.system === system && !requested.some(({ id }) => id === part.id)) requested.push(part)
  }
  return { requested: requested.filter((part) => available.has(part.id)), modelSystems: models }
}

function candidateEdges(subject, roles) {
  const { requested, modelSystems } = expandedTargets(subject)
  const muscles = new Set(requested.filter(({ system }) => system === 'muscular').map(({ id }) => id))
  const bones = new Set(requested.filter(({ system }) => system === 'skeletal').map(({ id }) => id))
  const hasBoth = muscles.size && bones.size
  const filtered = attachmentEdges.filter((edge) => {
    const sourceMatch = hasBoth
      ? muscles.has(edge.muscle.id) && bones.has(edge.bone.id)
      : muscles.size ? muscles.has(edge.muscle.id) : bones.size ? bones.has(edge.bone.id)
        : modelSystems.includes(edge.muscle.system) || modelSystems.includes(edge.bone.system)
    return sourceMatch && (!roles.length || roles.includes(edge.endpointRole))
  })
  return filtered
}

function requestedResultSystem(question) {
  const match = question.match(/^\s*(?:(?:can you|please)\s+)?(?:(?:show|list|name|find|identify)\s+(?:me\s+)?|(?:which|what)\s+)(?:the\s+)?(muscles?|muscular|bones?|skeletal)\b/i)
  if (!match) return null
  return /muscl|muscular/i.test(match[1]) ? 'muscular' : 'skeletal'
}

function resultRows(edges, subject, cap = 12) {
  const byTarget = new Map()
  const systems = new Set([...(subject.targets ?? []).map(({ system }) => system), ...(subject.models ?? []).map(({ system }) => system)])
  for (const edge of edges) {
    const resultChunks = systems.size === 1
      ? [systems.has('skeletal') ? edge.muscle : edge.bone]
      : [edge.muscle, edge.bone]
    for (const chunk of resultChunks) {
      const target = catalogTarget(chunk)
      const key = `${target.system}:${target.partId}`
      if (!byTarget.has(key)) byTarget.set(key, { target, label: label(chunk), relation: 'attachment', sourceIds: new Set() })
      for (const id of edge.sourceIds) byTarget.get(key).sourceIds.add(id)
    }
  }
  const allRows = [...byTarget.values()].sort((a, b) => a.target.region.localeCompare(b.target.region)
    || a.label.localeCompare(b.label) || a.target.system.localeCompare(b.target.system))
  return { rows: allRows.slice(0, cap), truncated: allRows.length > cap }
}

function relatedSources(rows, initialSources = []) {
  const sources = [...initialSources]
  const numberByKey = new Map(sources.map((source) => [sourceKey(source), source.number]))
  const sourceNumberById = new Map()
  for (const row of rows) {
    for (const id of row.sourceIds) {
      const chunk = attachmentSourceChunks.get(id)
      const key = `${chunk.system}:part:${chunk.partId}`
      let number = numberByKey.get(key)
      if (!number) {
        number = sources.length + 1
        const source = {
          ...chunk.source, number, type: 'website',
          title: chunk.source.title.replace(/^Vesalius3D · /, ''),
          ...(chunk.reference ? { reference: chunk.reference } : {}),
          target: catalogTarget(chunk),
        }
        sources.push(source)
        numberByKey.set(key, number)
      }
      sourceNumberById.set(id, number)
    }
  }
  const related = rows.map(({ target, label: resultLabel, relation, sourceIds }) => ({
    target, label: resultLabel, relation,
    sourceNumbers: [...new Set([...sourceIds].map((id) => sourceNumberById.get(id)))].filter(Number.isInteger).sort((a, b) => a - b),
  }))
  return { sources, related }
}

function groupFocus(related) {
  return groupTargets(related.map(({ target }) => target))[0] ?? null
}

function sideNote(question, subject) {
  const explicitSideFor = (target) => {
    const name = normalize(target.structure ?? target.title).replace(/ (?:muscle|bone)$/, '')
    const phrase = name.split(' ').map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')
    return new RegExp(`\\b(?:left|right)\\s+${phrase}\\b|\\b${phrase}\\s+(?:(?:on|from)\\s+)?(?:left|right)\\b`, 'i').test(normalize(question))
  }
  const referencedIds = new Set(subject.referenceIds ?? [])
  const referencedSides = [...new Set((subject.targets ?? [])
    .filter((target) => referencedIds.has(target.id) && ['left', 'right'].includes(target.side) && !explicitSideFor(target))
    .map(({ side }) => side))]
  const defaulted = (subject.targets ?? []).some(({ id }) => subject.defaultedSidePartIds?.includes(id))
  const notes = []
  if (referencedSides.length === 1) notes.push(`Using the referenced ${referencedSides[0]} side.`)
  else if (referencedSides.length > 1) notes.push(`Using the referenced ${referencedSides.join(' and ')} sides.`)
  if (defaulted) notes.push('Using the right side for unsided paired anatomy.')
  return notes.length ? `${notes.join(' ')} ` : ''
}

function answerRows(question, subject, rows, related, truncated) {
  const note = sideNote(question, subject)
  const items = rows.map((row, index) => {
    const numbers = related[index].sourceNumbers.map((number) => `[${number}]`).join(' ')
    return `${row.label} ${numbers}`
  })
  const opening = `The current reviewed sources support these muscle–bone attachments: ${items.join('; ')}.`
  return `${note}${opening} These are examples supported by current sources, not a complete list.${truncated ? ' The displayed list is limited to 12 results.' : ''}`
}

function explicitNamedShow(question, subject) {
  if (!boundedExplicitShowRequest(question)) return null
  const parts = (subject.targets ?? []).filter(({ kind, partId }) => kind === 'part' && partId != null)
  if (!parts.length || parts.length > 12) return null
  let chunks = [...new Map(parts.map((part) => [part.id, part])).values()]
  if (chunks.length === 1 && subject.defaultedSidePartIds?.includes(chunks[0].id) && ['left', 'right'].includes(chunks[0].side)) {
    const ordinal = chunks[0].title.match(/ #\d+$/)?.[0] ?? ''
    const pair = [...attachmentSourceChunks.values()].filter((chunk) => chunk.kind === 'part'
      && chunk.system === chunks[0].system && chunk.structure === chunks[0].structure
      && chunk.region === chunks[0].region && ['left', 'right'].includes(chunk.side)
      && (chunk.title.match(/ #\d+$/)?.[0] ?? '') === ordinal)
    if (pair.length === 2) chunks = pair.sort((a, b) => a.partId - b.partId)
  }
  if (!chunks.length) return null
  const sentence = `Showing ${chunks.map((chunk, i) => `${chunk.title} [${i + 1}]`).join('; ')}.`
  const formatted = formatCitations(sentence, chunks.map((chunk) => ({ chunk })))
  if (chunks.length === 1) return { answer: formatted.answer, sources: formatted.sources, focus: catalogTarget(chunks[0]) }
  return { answer: formatted.answer, sources: formatted.sources, focus: null, focusGroup: groupFocus(chunks.map((chunk) => ({ target: catalogTarget(chunk) }))) }
}

export function planAttachmentLookup(question, subject) {
  const hasTargets = (subject.targets?.length ?? 0) > 0 || (subject.models?.length ?? 0) > 0
  const relationalQuery = /\b(?:which|what|show|list|name)\b.{0,40}\b(?:muscles?|bones?)\b/i.test(question)
  if (negatedRelation(question)) {
    return hasTargets && relationalQuery ? { kind: 'unsupported', pure: boundedQuestion(question) && simpleUnsupportedQuestion(question) } : null
  }
  const attachmentRequested = positiveRelation.test(question)
  const singleRequest = simpleUnsupportedQuestion(question)
  if (unsupportedRelation.test(question) && !attachmentRequested) {
    return hasTargets && relationalQuery ? { kind: 'unsupported', pure: singleRequest } : null
  }
  if (unsupportedRelation.test(question) && attachmentRequested
    && !/\b(?:movement|stabiliz\w*)\b/i.test(question)) {
    return hasTargets ? { kind: 'unsupported', pure: singleRequest } : null
  }
  if (!attachmentRequested) return null
  const subjectSystems = new Set([...(subject.targets ?? []).map(({ system }) => system), ...(subject.models ?? []).map(({ system }) => system)])
  const requestedSystem = requestedResultSystem(question)
  if (requestedSystem && subjectSystems.size === 1 && subjectSystems.has(requestedSystem)) {
    return { kind: 'unsupported', pure: boundedQuestion(question) }
  }
  const requestedRoles = explicitRole(question)
  const edges = candidateEdges(subject, requestedRoles)
  const { rows, truncated } = resultRows(edges, subject)
  const pure = boundedQuestion(question) && !/[?].*[?]/s.test(question)
  return { kind: 'attachment', pure, rows, truncated, subject, requestedRoles, hasExplicitShow: hasLocationIntent(question) }
}

export function attachmentReply(plan) {
  if (plan.kind === 'unsupported') return { answer: 'The current reviewed lookup supports explicit muscle–bone attachments, not that relationship or a non-attachment claim.', sources: [], focus: null }
  if (!plan.rows.length) return {
    answer: 'The current reviewed sources do not establish a supported muscle–bone attachment for the requested structure or role.',
    sources: [], focus: null,
  }
  const { sources, related } = relatedSources(plan.rows)
  const answer = answerRows(plan.question ?? '', plan.subject, plan.rows, related, plan.truncated)
  const result = { answer, sources, focus: null, related }
  if (plan.hasExplicitShow && related.length) {
    result.focusGroup = groupFocus(related)
  }
  return result
}

export function attachmentClarification() {
  return { answer: 'Name or attach a bone or muscle reference so I can look up its supported muscle–bone attachments.', sources: [], focus: null }
}

export function directAttachmentResult(question, subject) {
  const plan = planAttachmentLookup(question, subject)
  if (plan) {
    plan.question = question
    return plan.pure ? attachmentReply(plan) : { plan }
  }
  const show = explicitNamedShow(question, subject)
  return show
}

export function addAttachmentEvidence(result, plan) {
  if (!plan?.rows?.length) return result
  if (result.answer === NOT_COVERED || result.answer === MEDICAL_REPLY || !result.sources?.length) return result
  const { sources, related } = relatedSources(plan.rows, result.sources)
  const citation = related.map(({ label: name, sourceNumbers }) => `${name} ${sourceNumbers.map((number) => `[${number}]`).join(' ')}`).join('; ')
  const sentence = `The reviewed sources support these attachment examples: ${citation}. These are examples from current sources, not a complete list.${plan.truncated ? ' The displayed list is limited to 12 results.' : ''}`
  const next = { ...result, answer: `${result.answer} ${sentence}`, sources, related }
  if (plan.hasExplicitShow) {
    next.focus = null
    if (related.length) next.focusGroup = groupFocus(related)
  }
  return next
}
