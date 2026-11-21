import { partsOf } from './parts.js'

const group = (name, structures, aliases = []) => ({ name, structures, aliases })

const learnCatalog = {
  skeletal: {
    'head-and-neck': [
      group('Frontal bone', ['Frontal bone']),
      group('Parietal bones', ['Parietal bone'], ['Parietal bone']),
      group('Temporal bones', ['Temporal bone'], ['Temporal bone']),
      group('Occipital bone', ['Occipital bone']),
      group('Nasal bones', ['Nasal bone'], ['Nasal bone']),
      group('Zygomatic bones', ['Zygomatic bone'], ['Zygomatic bone']),
      group('Maxilla', ['Maxilla']),
      group('Mandible', ['Mandible']),
      group('Hyoid bone', ['Hyoid bone']),
      group('Atlas (C1)', ['Atlas (C1)'], ['Atlas', 'C1', 'first cervical vertebra']),
      group('Axis (C2)', ['Axis (C2)'], ['C2', 'second cervical vertebra']),
      group('Cervical vertebrae C3–C7', ['Vertebra C3', 'Vertebra C4', 'Vertebra C5', 'Vertebra C6', 'Vertebra C7'], ['Cervical vertebra', 'C3', 'C4', 'C5', 'C6', 'C7']),
    ],
    'chest-and-upper-back': [
      group('Clavicles', ['Clavicle'], ['Clavicle']),
      group('Scapulae', ['Scapula'], ['Scapula']),
      group('Ribs', ['First rib', 'Second rib', 'Third rib', 'Fourth rib', 'Fifth rib', 'Sixth rib', 'Seventh rib', 'Eighth rib', 'Ninth rib', 'Tenth rib', 'Eleventh rib', 'Twelfth rib'], ['Rib']),
      group('Manubrium', ['Manubrium of sternum']),
      group('Body of sternum', ['Body of sternum']),
      group('Xiphoid process', ['Xiphoid process']),
      group('Thoracic vertebrae', ['Vertebra T1', 'Vertebra T2', 'Vertebra T3', 'Vertebra T4', 'Vertebra T5', 'Vertebra T6', 'Vertebra T7', 'Vertebra T8', 'Vertebra T9', 'Vertebra T10', 'Vertebra T11', 'Vertebra T12'], ['Thoracic vertebra']),
    ],
    'abdomen-and-lower-back': [
      group('Hip bones', ['Hip bone'], ['Hip bone']),
      group('Sacrum', ['Sacrum']),
      group('Coccyx', ['Coccyx']),
      group('Lumbar vertebrae', ['Vertebra L1', 'Vertebra L2', 'Vertebra L3', 'Vertebra L4', 'Vertebra L5'], ['Lumbar vertebra']),
    ],
    'arm-and-hand': [
      group('Humerus', ['Humerus']),
      group('Radius', ['Radius']),
      group('Ulna', ['Ulna']),
      group('Carpals', ['Capitate bone', 'Hamate bone', 'Lunate bone', 'Pisiform bone', 'Scaphoid bone', 'Trapezium bone', 'Trapezoid bone', 'Triquetrum bone'], ['Carpal bone']),
      group('Metacarpals', ['First metacarpal bone', 'Second metacarpal bone', 'Third metacarpal bone', 'Fourth metacarpal bone', 'Fifth metacarpal bone'], ['Metacarpal bone']),
      group('Proximal hand phalanges', ['Proximal phalanx of first finger of hand', 'Proximal phalanx of second finger of hand', 'Proximal phalanx of third finger of hand', 'Proximal phalanx of fourth finger of hand', 'Proximal phalanx of fifth finger of hand'], ['Proximal phalanx']),
      group('Middle hand phalanges', ['Middle phalanx of second finger of hand', 'Middle phalanx of third finger of hand', 'Middle phalanx of fourth finger of hand', 'Middle phalanx of fifth finger of hand'], ['Middle phalanx']),
      group('Distal hand phalanges', ['Distal phalanx of first finger of hand', 'Distal phalanx of second finger of hand', 'Distal phalanx of third finger of hand', 'Distal phalanx of fourth finger of hand', 'Distal phalanx of fifth finger of hand'], ['Distal phalanx']),
    ],
    'leg-and-foot': [
      group('Femur', ['Femur']),
      group('Patella', ['Patella']),
      group('Tibia', ['Tibia']),
      group('Fibula', ['Fibula']),
      group('Talus', ['Talus']),
      group('Calcaneus', ['Calcaneus']),
      group('Navicular', ['Navicular bone']),
      group('Cuboid', ['Cuboid bone']),
      group('Cuneiforms', ['Medial cuneiform bone', 'Intermediate cuneiform bone', 'Lateral cuneiform bone'], ['Cuneiform bone']),
      group('Metatarsals', ['First metatarsal bone', 'Second metatarsal bone', 'Third metatarsal bone', 'Fourth metatarsal bone', 'Fifth metatarsal bone'], ['Metatarsal bone']),
      group('Toe phalanges', [
        'Proximal phalanx of first finger of foot', 'Proximal phalanx of second finger of foot', 'Proximal phalanx of third finger of foot', 'Proximal phalanx of fourth finger of foot', 'Proximal phalanx of fifth finger of foot',
        'Middle phalanx of second finger of foot', 'Middle phalanx of third finger of foot', 'Middle phalanx of fourth finger of foot', 'Middle phalanx of fifth finger of foot',
        'Distal phalanx of first finger of foot', 'Distal phalanx of second finger of foot', 'Distal phalanx of third finger of foot', 'Distal phalanx of fourth finger of foot', 'Distal phalanx of fifth finger of foot',
      ], ['Toe phalanx', 'Phalanges of the toes']),
    ],
  },
  muscular: {
    'head-and-neck': [
      group('Frontalis', ['Frontalis muscle']),
      group('Occipitalis', ['Occipitalis muscle']),
      group('Temporalis', ['Temporalis muscle']),
      group('Masseter', ['Deep part of masseter', 'Superficial part of masseter']),
      group('Orbicularis oculi', ['Orbital part of orbicularis oculi', 'Palpebral part of orbicularis oculi']),
      group('Orbicularis oris', ['Orbicularis oris muscle']),
      group('Buccinator', ['Bucinator'], ['Bucinator']),
      group('Zygomaticus', ['Zygomaticus major muscle', 'Zygomaticus minor muscle']),
      group('Platysma', ['Platysma']),
      group('Sternocleidomastoid', ['Sternocleidomastoid muscle']),
      group('Scalenes', ['Scalenus anterior muscle', 'Scalenus medius muscle', 'Scalenus posterior muscle'], ['Scalene']),
      group('Splenius capitis', ['Splenius capitis muscle']),
    ],
    'chest-and-upper-back': [
      group('Pectoralis major', ['Abdominal part of pectoralis major muscle', 'Clavicular head of pectoralis major muscle', 'Sternocostal head of pectoralis major muscle']),
      group('Pectoralis minor', ['Pectoralis minor muscle']),
      group('Trapezius', ['Ascending part of trapezius muscle', 'Descending part of trapezius muscle', 'Transverse part of trapezius muscle']),
      group('Latissimus dorsi', ['Latissimus dorsi muscle']),
      group('Serratus anterior', ['Serratus anterior muscle']),
      group('Rhomboids', ['Rhomboid major muscle', 'Rhomboid minor muscle'], ['Rhomboid']),
      group('Levator scapulae', ['Levator scapulae']),
      group('Supraspinatus', ['Supraspinatus muscle']),
      group('Infraspinatus', ['Infraspinatus muscle']),
      group('Subscapularis', ['Subscapularis muscle']),
      group('Teres minor', ['Teres minor muscle']),
      group('Diaphragm', ['Diaphragm']),
      group('Intercostals', ['External intercostal muscles', 'Internal intercostal muscles', 'Innermost intercostal muscles'], ['Intercostal muscle']),
    ],
    'abdomen-and-lower-back': [
      group('Rectus abdominis', ['Rectus abdominis muscle']),
      group('External oblique', ['External abdominal oblique muscle'], ['External abdominal oblique']),
      group('Internal oblique', ['Internal abdominal oblique muscle'], ['Internal abdominal oblique']),
      group('Transversus abdominis', ['Transversus abdominis muscle']),
      group('Quadratus lumborum', ['Quadratus lumborum muscle']),
      group('Iliocostalis lumborum', ['Iliocostalis lumborum muscle']),
      group('Multifidus lumborum', ['Multifidus lumborum muscle']),
      group('Pelvic floor', ['Coccygeus muscle', 'Iliococcygeus muscle', 'Pubo-analis muscle', 'Pubococcygeus muscle', 'External anal sphincter']),
    ],
    'arm-and-hand': [
      group('Deltoid', ['Acromial part of deltoid muscle', 'Clavicular part of deltoid muscle', 'Scapular spinal part of deltoid muscle']),
      group('Biceps brachii', ['Long head of biceps brachii', 'Short head of biceps brachii']),
      group('Triceps brachii', ['Lateral head of triceps brachii', 'Long head of triceps brachii', 'Medial head of triceps brachii']),
      group('Brachialis', ['Brachialis muscle']),
      group('Brachioradialis', ['Brachioradialis muscle']),
      group('Flexor digitorum', ['Flexor digitorum profundus', 'Humero-ulnar head of flexor digitorum superficialis', 'Radial head of flexor digitorum superficialis']),
      group('Extensor digitorum', ['Extensor digitorum']),
      group('Flexor carpi radialis', ['Flexor carpi radialis']),
      group('Flexor carpi ulnaris', ['Humeral head of flexor carpi ulnaris', 'Ulnar head of flexor carpi ulnaris']),
      group('Extensor carpi radialis', ['Extensor carpi radialis brevis', 'Extensor carpi radialis longus']),
      group('Extensor carpi ulnaris', ['Humeral head of extensor carpi ulnaris', 'Ulnar head of extensor carpi ulnaris']),
      group('Supinator', ['Supinator']),
    ],
    'leg-and-foot': [
      group('Gluteus maximus', ['Gluteus maximus muscle']),
      group('Gluteus medius', ['Gluteus medius muscle']),
      group('Gluteus minimus', ['Gluteus minimus muscle']),
      group('Iliopsoas', ['Iliacus muscle', 'Psoas major']),
      group('Adductors', ['Adductor brevis', 'Adductor longus', 'Adductor magnus', 'Adductor minimus'], ['Adductor']),
      group('Sartorius', ['Sartorius muscle']),
      group('Quadriceps', ['Rectus femoris muscle', 'Vastus intermedius muscle', 'Vastus lateralis muscle', 'Vastus medialis muscle']),
      group('Hamstrings', ['Long head of biceps femoris', 'Short head of biceps femoris', 'Semimembranosus muscle', 'Semitendinosus muscle'], ['Hamstring']),
      group('Gastrocnemius', ['Lateral head of gastrocnemius', 'Medial head of gastrocnemius']),
      group('Soleus', ['Soleus muscle']),
      group('Tibialis anterior', ['Tibialis anterior muscle']),
      group('Fibularis muscles', ['Fibularis brevis muscle', 'Fibularis longus muscle', 'Fibularis tertius muscle'], ['Fibularis muscle']),
      group('Calcaneal tendon', ['Calcaneal tendon'], ['Achilles tendon']),
    ],
  },
}

const structureKey = (value) => String(value).toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function learnPartsFor(system, region) {
  const candidates = partsOf(system, region, true)
  const byStructure = new Map()
  for (const part of candidates) {
    const key = structureKey(part.structure)
    if (!byStructure.has(key)) byStructure.set(key, [])
    byStructure.get(key).push(part)
  }

  return (learnCatalog[system]?.[region] ?? []).map((definition) => {
    const parts = definition.structures.flatMap((name) => byStructure.get(structureKey(name)) ?? [])
    const partIds = [...new Set(parts.map(({ id }) => id))]
    const sideIds = Object.fromEntries(['left', 'right', 'midline'].map((side) => [
      side,
      parts.filter((part) => part.side === side).map(({ id }) => id),
    ]))
    const sides = ['left', 'right'].filter((side) => sideIds[side].length)

    return {
      id: `${system}:${region}:${structureKey(definition.name).replaceAll(' ', '-')}`,
      system,
      region,
      name: definition.name,
      structures: definition.structures,
      aliases: definition.aliases,
      parts,
      partIds,
      sideIds,
      sides,
    }
  })
}

export function validateLearnCatalog() {
  const issues = []
  for (const [system, regions] of Object.entries(learnCatalog)) {
    for (const [region, definitions] of Object.entries(regions)) {
      const assigned = new Map()
      for (const definition of definitions) {
        const resolved = learnPartsFor(system, region).find(({ name }) => name === definition.name)
        for (const structure of definition.structures) {
          if (!resolved?.parts.some((part) => structureKey(part.structure) === structureKey(structure))) {
            issues.push(`Missing ${system}/${region} structure: ${structure}`)
          }
        }
        if (!resolved?.partIds.length) issues.push(`Empty Learn group: ${system}/${region}/${definition.name}`)
        for (const id of resolved?.partIds ?? []) {
          const owner = assigned.get(id)
          if (owner) issues.push(`Part ${id} belongs to both ${owner} and ${definition.name}`)
          else assigned.set(id, definition.name)
        }
      }
    }
  }
  return issues
}

export function normalizeLearnAnswer(value) {
  const words = String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter((word) => word && word !== 'left' && word !== 'right')

  while (['bone', 'bones', 'muscle', 'muscles'].includes(words.at(-1))) words.pop()
  if (!words.length) return ''
  const last = words.at(-1)
  if (last.length > 3 && last.endsWith('ies')) words[words.length - 1] = `${last.slice(0, -3)}y`
  else if (last.length > 3 && last.endsWith('s') && !/(ss|us|is)$/.test(last)) words[words.length - 1] = last.slice(0, -1)
  return words.join(' ')
}

export function answerMatchesLearnPart(learnPart, answer) {
  const expected = normalizeLearnAnswer(answer)
  if (!expected) return false
  return [learnPart.name, ...learnPart.aliases, ...learnPart.structures]
    .some((candidate) => normalizeLearnAnswer(candidate) === expected)
}

export function createLearnQuestions(system, region, random = Math.random) {
  const questions = learnPartsFor(system, region).map((learnPart) => {
    const sides = learnPart.sides
    const side = sides.length ? sides[Math.floor(random() * sides.length)] : null
    const practiceIds = side
      ? [...learnPart.sideIds[side], ...learnPart.sideIds.midline]
      : learnPart.partIds
    return { ...learnPart, side, practiceIds }
  })

  for (let index = questions.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    ;[questions[index], questions[other]] = [questions[other], questions[index]]
  }
  return questions
}
