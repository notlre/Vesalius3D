import { countPartsByRegion } from './catalog.js'
import { formatCitations } from './citations.js'

const explicitSystem = (question) => {
  const skeletal = /\b(skeletal|bones?)\b/i.test(question)
  const muscular = /\b(muscular|muscles?)\b/i.test(question)
  return skeletal === muscular ? null : skeletal ? 'skeletal' : 'muscular'
}

function regionCountIntent(question, fallbackSystem) {
  const region = /\b(regions?|areas?)\b/i.test(question)
  const modelParts = /\b(parts?|structures?|entries|items)\b/i.test(question)
  const anatomyParts = /\b(bones?|muscles?)\b/i.test(question)
  const ranking = /\b(most|maximum|greatest|highest|fewest|least|lowest|number|count)\b/i.test(question)
  const modelRanking = /\b(most|maximum|greatest|highest|largest|biggest|fewest|least|lowest|smallest)\b/i.test(question)
  if (!region || !(modelParts && modelRanking || anatomyParts && ranking)) return null
  return { type: 'region-count', system: explicitSystem(question) ?? fallbackSystem }
}

function superlativeIntent(question) {
  const term = question.toLowerCase().match(/\b(biggest|largest|longest|heaviest|strongest|smallest|shortest|weakest|most|least|greatest|highest|lowest)\b/)?.[1]
  if (!term) return null
  if (/\b(parts?|structures?|entries|items)\b/i.test(question) && ['most', 'least', 'greatest', 'highest', 'lowest'].includes(term)) return null
  const bone = /\b(bone|bones)\b/i.test(question)
  const muscle = /\b(muscle|muscles)\b/i.test(question)
  if (bone === muscle) return null
  return { type: 'superlative', entity: bone ? 'bone' : 'muscle', term }
}

function isFollowup(question) {
  return /^\s*(?:and\s+)?(?:how about|what about|in|for)\b/i.test(question)
}

function adaptSuperlative(intent, system) {
  return { type: 'superlative', entity: system === 'skeletal' ? 'bone' : 'muscle', term: intent.term }
}

function decideSuperlative(intent) {
  if (intent.entity === 'bone' && ['biggest', 'largest', 'longest', 'heaviest', 'strongest'].includes(intent.term)) {
    return { type: 'fact', fact: 'largest-bone' }
  }
  if (intent.entity === 'muscle' && ['biggest', 'largest'].includes(intent.term)) {
    return { type: 'fact', fact: 'largest-muscle' }
  }
  if (intent.entity === 'muscle' && intent.term === 'strongest') {
    return {
      type: 'reply',
      answer: '“Strongest muscle” depends on the measure—such as total force or force relative to size. Which measure do you mean?',
    }
  }
  return {
    type: 'reply',
    answer: 'I don’t have a verified source for that comparison in the current materials. I can explain a named structure or compare a supported feature.',
  }
}

export function planQuestion(question, context, messages) {
  const system = explicitSystem(question)
  const directCount = regionCountIntent(question, system ?? context.system)
  if (directCount) return directCount

  const directSuperlative = superlativeIntent(question)
  if (directSuperlative) return decideSuperlative(directSuperlative)

  const previousQuestion = messages.slice(0, -1).filter(({ role }) => role === 'user').at(-1)?.content
  if (previousQuestion && isFollowup(question)) {
    const previousCount = regionCountIntent(previousQuestion, context.system)
    if (previousCount) return { ...previousCount, system: system ?? previousCount.system }

    const previousSuperlative = superlativeIntent(previousQuestion)
    if (previousSuperlative) {
      return decideSuperlative(adaptSuperlative(previousSuperlative, system ?? context.system))
    }
  }

  const refersToSelection = /\b(this|that|it|its|these|those|selected|here|there)\b/i.test(question)
  const queryContext = system && !refersToSelection
    ? { system, region: null, partId: null }
    : context
  return { type: 'rag', context: queryContext }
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

export function answerPlannedQuestion(plan) {
  if (plan.type === 'region-count') return countReply(plan.system)
  if (plan.type === 'fact') return factReply(plan.fact)
  if (plan.type === 'reply') return { answer: plan.answer, sources: [], focus: null }
  return null
}
