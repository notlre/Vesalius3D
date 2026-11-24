import { countPartsByRegion } from './catalog.js'
import { formatCitations } from './citations.js'
import { canonicalizeAnatomyTerms, regionScopeTerms } from './anatomyTerms.js'

const normalized = (question) => canonicalizeAnatomyTerms(question).toLowerCase()

const explicitSystem = (question) => {
  const text = normalized(question)
  const skeletal = /\b(skeletal|bones?)\b/i.test(text)
  const muscular = /\b(muscular|muscles?)\b/i.test(text)
  return skeletal === muscular ? null : skeletal ? 'skeletal' : 'muscular'
}

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function regionScope(question, context = {}) {
  const text = normalized(question)
  const regions = Object.entries(regionScopeTerms)
    .flatMap(([id, terms]) => terms.map((term) => ({ id, term })))
    .sort((a, b) => b.term.length - a.term.length)
  for (const { id, term } of regions) {
    const phrase = term.split(/\s+(?:and|&)\s+/).map(escapeRegex).join('\\s+(?:and|&)\\s+').replace(/\s+/g, '\\s+')
    if (new RegExp(`\\b(?:in|within|inside|of)\\s+(?:(?:the|this|that|your|my|a|an)\\s+)?(?:(?:left|right)\\s+)?${phrase}\\b`, 'i').test(text)
      || new RegExp(`\\b${phrase}\\s+region\\b`, 'i').test(text)) return { id, term }
  }
  if (context.region && /\b(?:this|that|selected)\s+(?:body\s+)?region\b|\b(?:here|this area|that area)\b/i.test(text)) {
    return { id: context.region, term: regionScopeTerms[context.region]?.[0] ?? context.region }
  }
  return null
}

export function detectRegionScope(question, context = {}) {
  return regionScope(question, context)?.id ?? null
}

function regionCountIntent(question, fallbackSystem, scopeRegion) {
  const text = normalized(question)
  const region = /\bregions?\b/i.test(text)
  const modelParts = /\b(parts?|structures?|entries|items)\b/i.test(text)
  const anatomyParts = /\b(bones?|muscles?)\b/i.test(text)
  const ranking = /\b(most|maximum|greatest|highest|fewest|least|lowest|number|count)\b/i.test(text)
  const modelRanking = /\b(most|maximum|greatest|highest|largest|biggest|fewest|least|lowest|smallest)\b/i.test(text)
  if (!region || scopeRegion || !(modelParts && modelRanking || anatomyParts && ranking)) return null
  return { type: 'region-count', system: explicitSystem(text) ?? fallbackSystem }
}

function scopedPartCountIntent(question, system, scope) {
  const text = normalized(question)
  if (!scope || !/\b(how many|number of|count of)\b/i.test(text)
    || !/\b(parts?|structures?|entries|items|bones?|muscles?)\b/i.test(text)) return null
  return { type: 'region-part-count', system, region: scope.id, scopeTerm: scope.term }
}

function superlativeIntent(question) {
  const text = normalized(question)
  const term = text.match(/\b(biggest|largest|longest|heaviest|strongest|smallest|shortest|weakest|most|least|greatest|highest|lowest)\b/)?.[1]
  if (!term) return null
  if (/\b(parts?|structures?|entries|items)\b/i.test(text) && ['most', 'least', 'greatest', 'highest', 'lowest'].includes(term)) return null
  const bone = /\b(bone|bones)\b/i.test(text)
  const muscle = /\b(muscle|muscles)\b/i.test(text)
  if (bone === muscle) return null
  return { type: 'superlative', entity: bone ? 'bone' : 'muscle', term }
}

function isFollowup(question) {
  return /^\s*(?:and\s+)?(?:how about|what about|in|for)\b/i.test(normalized(question))
}

function adaptSuperlative(intent, system, scope) {
  return {
    type: 'superlative',
    entity: system === 'skeletal' ? 'bone' : 'muscle',
    term: intent.term,
    scopeRegion: scope?.id ?? intent.scopeRegion,
    scopeTerm: scope?.term ?? intent.scopeTerm,
  }
}

function decideSuperlative(intent) {
  if (!intent.scopeRegion && intent.entity === 'bone' && ['biggest', 'largest', 'longest', 'heaviest', 'strongest'].includes(intent.term)) {
    return { type: 'fact', fact: 'largest-bone' }
  }
  if (!intent.scopeRegion && intent.entity === 'muscle' && ['biggest', 'largest'].includes(intent.term)) {
    return { type: 'fact', fact: 'largest-muscle' }
  }
  if (intent.entity === 'muscle' && intent.term === 'strongest') {
    return {
      type: 'reply',
      answer: '“Strongest muscle” depends on the measure—such as total force or force relative to size. Which measure do you mean?',
    }
  }
  return {
    type: 'rag',
    scopeRegion: intent.scopeRegion ?? null,
    scopeTerm: intent.scopeTerm ?? null,
    comparisonTerm: intent.term,
    comparisonEntity: intent.entity,
    context: {
      system: intent.entity === 'bone' ? 'skeletal' : 'muscular',
      region: intent.scopeRegion ?? null,
      partId: null,
    },
  }
}

function regionSource(system, id, label, text) {
  return {
    id: `catalog:${system}:${id}`, kind: 'region', system, region: id, partId: null,
    title: label, text,
    source: { title: `Vesalius3D · ${label}`, url: `/explore?system=${system}&region=${id}` },
  }
}

function documentSource(title, url, text) {
  return { id: url, kind: 'document', title, text, source: { title, url } }
}

function citedReply(answer, chunks) {
  const result = formatCitations(answer, chunks.map((chunk) => ({ chunk })))
  return { answer: result.answer, sources: result.sources, focus: null }
}

function countReply(system) {
  const ranked = countPartsByRegion(system).sort((a, b) => b.count - a.count)
  const leaders = ranked.filter(({ count }) => count === ranked[0].count)
  const runnerUp = ranked.find(({ count }) => count < ranked[0].count)
  const citedRegions = runnerUp ? [...leaders, runnerUp] : leaders
  const sentence = leaders.length > 1
    ? `${leaders.map(({ label }) => label).join(' and ')} tie for the most listed ${system} part entries (${leaders[0].count} each).`
    : `${leaders[0].label} has the most listed ${system} part entries (${leaders[0].count}), followed by ${runnerUp.label} (${runnerUp.count}).`
  const chunks = citedRegions.map(({ id, label, count }) => regionSource(
    system, id, label, `${label} has ${count} listed ${system} part entries in the Vesalius3D model.`,
  ))
  const citations = chunks.map((_, index) => `[${index + 1}]`).join(' ')
  return citedReply(`${sentence} Left and right parts count separately. ${citations}`, chunks)
}

function scopedCountReply(system, regionId, scopeTerm) {
  const region = countPartsByRegion(system).find(({ id }) => id === regionId)
  const normalizeName = (value) => value.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim()
  const fullRegionNames = regionScopeTerms[regionId]?.slice(0, 2) ?? [region.label]
  const groupedSubregion = scopeTerm && !fullRegionNames.some((name) => normalizeName(name) === normalizeName(scopeTerm))
  const grouping = groupedSubregion
    ? `Vesalius3D groups the ${scopeTerm} under ${region.label}. [1] ` : ''
  const chunk = regionSource(system, region.id, region.label,
    `${region.label} has ${region.count} listed ${system} part entries. Left and right entries count separately.`)
  return citedReply(`${grouping}${region.label} has ${region.count} listed ${system} part entries in the viewer. [1] Left and right entries count separately. [1]`, [chunk])
}

function factReply(fact) {
  if (fact === 'largest-bone') {
    return citedReply(
      'The femur is the body’s longest, heaviest, and strongest bone. [1] Vesalius3D lists it in Leg & Foot. [2]',
      [
        documentSource('OpenStax Biology 2e · Types of Skeletal Systems', 'https://openstax.org/books/biology-2e/pages/38-1-types-of-skeletal-systems', 'The femur is the longest, heaviest, and strongest bone in the body.'),
        regionSource('skeletal', 'leg-and-foot', 'Leg & Foot', 'The Vesalius3D skeletal catalog lists the femur in Leg & Foot.'),
      ],
    )
  }
  return citedReply(
    'The gluteus maximus is the body’s biggest and strongest muscle. [1] Vesalius3D lists it in Leg & Foot. [2]',
    [
      documentSource('Cleveland Clinic · Gluteal Muscles', 'https://my.clevelandclinic.org/health/body/gluteal-muscles-glutes', 'The gluteus maximus is the biggest and strongest muscle in the body.'),
      regionSource('muscular', 'leg-and-foot', 'Leg & Foot', 'The Vesalius3D muscular catalog lists the gluteus maximus in Leg & Foot.'),
    ],
  )
}

export function planQuestion(question, context, messages = []) {
  const system = explicitSystem(question)
  const scope = regionScope(question, context)
  const scopeRegion = scope?.id ?? null
  if (!scope && /\b(?:this|that|selected)\s+(?:body\s+)?(?:region|area)\b/i.test(normalized(question))) {
    return { type: 'rag', context: { system: system ?? context.system, region: null, partId: null }, scopeRegion: null, scopeTerm: null }
  }
  const scopedCount = scopedPartCountIntent(question, system ?? context.system, scope)
  if (scopedCount) return scopedCount
  const directCount = regionCountIntent(question, system ?? context.system, scopeRegion)
  if (directCount) return directCount

  const directSuperlative = superlativeIntent(question)
  if (directSuperlative) return decideSuperlative({ ...directSuperlative, scopeRegion, scopeTerm: scope?.term })

  const previousQuestion = messages.slice(0, -1).filter(({ role }) => role === 'user').at(-1)?.content
  if (previousQuestion && isFollowup(question)) {
    const previousScope = regionScope(previousQuestion, context)
    const previousCount = regionCountIntent(previousQuestion, context.system, previousScope?.id)
    if (previousCount) return { ...previousCount, system: system ?? previousCount.system }

    const previousSuperlative = superlativeIntent(previousQuestion)
    if (previousSuperlative) {
      return decideSuperlative(adaptSuperlative(previousSuperlative, system ?? context.system, scope))
    }
  }

  const refersToSelection = /\b(this|that|it|its|these|those|selected|here|there)\b/i.test(normalized(question))
  const requestedSystem = system ?? context.system
  let queryContext = context
  if (scopeRegion) queryContext = { system: requestedSystem, region: scopeRegion, partId: null }
  else if (system && system !== context.system) queryContext = { system, region: refersToSelection ? context.region : null, partId: null }
  else if (system && !refersToSelection) queryContext = { system, region: null, partId: null }
  return { type: 'rag', context: queryContext, scopeRegion, scopeTerm: scope?.term ?? null }
}

const comparisonWords = {
  biggest: ['biggest', 'largest'], largest: ['largest', 'biggest'],
  longest: ['longest'], heaviest: ['heaviest'], strongest: ['strongest'],
  smallest: ['smallest'], shortest: ['shortest'], weakest: ['weakest'],
  most: ['most'], least: ['least'], greatest: ['greatest'], highest: ['highest'], lowest: ['lowest'],
}

const scopeEquivalents = {
  arm: ['arm', 'upper arm', 'upper limb'],
  leg: ['leg', 'lower limb'],
  head: ['head'], neck: ['neck'], chest: ['chest', 'thorax'],
  'upper back': ['upper back'], abdomen: ['abdomen'], pelvis: ['pelvis'],
  'lower back': ['lower back'], hand: ['hand'], forearm: ['forearm'], wrist: ['wrist'],
  thigh: ['thigh'], knee: ['knee'], ankle: ['ankle'], foot: ['foot'],
}

export function hasComparativeEvidence(matches, term, entity, scopeTerm = null) {
  const words = comparisonWords[term] ?? [term]
  const comparison = new RegExp(`\\b(?:${words.join('|')})\\b`, 'i')
  const subject = entity === 'bone' ? /\bbones?\b/i : /\bmuscles?\b/i
  const allowedScope = scopeTerm
    ? (scopeEquivalents[scopeTerm] ?? [scopeTerm]).map((phrase) => new RegExp(`\\b${escapeRegex(phrase).replace(/\s+/g, '\\s+')}\\b`, 'i'))
    : []
  return matches.some(({ chunk }) => chunk.text.split(/(?<=[.!?])\s+/).some((sentence) =>
    comparison.test(sentence) && subject.test(sentence) && (!scopeTerm || allowedScope.some((pattern) => pattern.test(sentence))))
  )
}

export function answerPlannedQuestion(plan) {
  if (plan.type === 'region-count') return countReply(plan.system)
  if (plan.type === 'region-part-count') return scopedCountReply(plan.system, plan.region, plan.scopeTerm)
  if (plan.type === 'fact') return factReply(plan.fact)
  if (plan.type === 'reply') return { answer: plan.answer, sources: [], focus: null }
  return null
}
