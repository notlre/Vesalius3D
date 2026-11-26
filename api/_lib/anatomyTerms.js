const aliases = [
  [/\bcancellous bone\b/gi, 'spongy bone'],
  [/\bhaversian system\b/gi, 'osteon'],
  [/\bgrowth plate\b/gi, 'epiphyseal plate'],
  [/\bmuscle wasting\b/gi, 'muscular atrophy'],
  [/\bmusuclar\b/gi, 'muscular'],
  [/\bmuscluar\b/gi, 'muscular'],
  [/\bmuscullar\b/gi, 'muscular'],
  [/\bfumer\b/gi, 'femur'],
  [/\bthighbone\b/gi, 'femur'],
  [/\bcollarbone\b|\bcollar bone\b/gi, 'clavicle'],
  [/\bshoulder blade\b/gi, 'scapula'],
  [/\bkneecap\b|\bknee cap\b/gi, 'patella'],
  [/\bbreastbone\b/gi, 'sternum'],
  [/\bjawbone\b|\bjaw bone\b/gi, 'mandible'],
  [/\btailbone\b|\btail bone\b/gi, 'coccyx'],
  [/\bshinbone\b|\bshin bone\b/gi, 'tibia'],
  [/\bheel bone\b/gi, 'calcaneus'],
  [/\bachilles tendon\b/gi, 'calcaneal tendon'],
]

export function canonicalizeAnatomyTerms(text) {
  return aliases.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), text)
}

export const regionScopeTerms = {
  'head-and-neck': ['head and neck', 'head & neck', 'head', 'neck', 'skull', 'cranial', 'facial'],
  'chest-and-upper-back': ['chest and upper back', 'chest & upper back', 'chest', 'upper back', 'thorax', 'thoracic'],
  'abdomen-and-lower-back': ['abdomen and lower back', 'abdomen & lower back', 'abdomen', 'lower back', 'pelvis', 'pelvic'],
  'arm-and-hand': ['arm and hand', 'arm & hand', 'arm', 'hand', 'forearm', 'wrist', 'upper limb'],
  'leg-and-foot': ['leg and foot', 'leg & foot', 'leg', 'foot', 'thigh', 'knee', 'ankle', 'lower limb'],
}

export const LOCATION_INTENT = /\b(?:where|show|display|highlight|locate|find|point(?:\s+out)?|see)\b/i
export const NEGATED_LOCATION_INTENT = /\b(?:not|never|without|don't|doesn't|do not|does not)\b.{0,50}\b(?:where|show|display|highlight|locate|find|point(?:\s+out)?|see)\b/i
export const hasLocationIntent = (text) => LOCATION_INTENT.test(text) && !NEGATED_LOCATION_INTENT.test(text)
