import muscular from '../../src/data/muscularDescriptions.json' with { type: 'json' }
import skeletal from '../../src/data/skeletalDescriptions.json' with { type: 'json' }
import { buildChunks, partById } from './catalog.js'

// Fixed reviewed snapshots. Runtime source edits must fail validation rather than silently
// changing the meaning of an already-reviewed edge.
const attachmentQuotes = Object.freeze({
  'Deep part of masseter': 'Runs from the zygomatic arch to the upper outer mandibular ramus.',
  'Sternocleidomastoid muscle': 'Runs from the sternum and medial clavicle to the mastoid process and superior nuchal line.',
  'Superficial part of masseter': 'Runs from the zygomatic arch to the outer angle and ramus of the mandible.',
  'Temporalis muscle': 'Runs from the temporal fossa to the coronoid process of the mandible.',
  'Abdominal part of pectoralis major muscle': 'Arises from the external oblique aponeurosis and joins the common humeral insertion.',
  'Clavicular head of pectoralis major muscle': 'Runs from the medial clavicle toward the upper humerus.',
  Diaphragm: 'Arises from the lower ribs, sternum, and lumbar region and converges on a central tendon.',
  'Infraspinatus muscle': 'Runs from the infraspinous fossa to the greater tubercle of the humerus.',
  'Latissimus dorsi muscle': 'Arises broadly from the lower trunk and pelvis and inserts on the humerus.',
  'Serratus anterior muscle': 'Runs from the upper ribs to the anterior surface of the medial scapular border.',
  'Sternocostal head of pectoralis major muscle': 'Arises from the sternum and upper costal cartilages and inserts on the humerus.',
  'Subscapularis muscle': 'Runs from the subscapular fossa to the lesser tubercle of the humerus.',
  'Supraspinatus muscle': 'Runs from the supraspinous fossa to the greater tubercle of the humerus.',
  'Teres minor muscle': 'Runs from the lateral scapular border to the greater tubercle of the humerus.',
  'Quadratus lumborum muscle': 'Connects the iliac crest with the twelfth rib and lumbar transverse processes.',
  'Rectus abdominis muscle': 'Runs from the pubis to the xiphoid process and costal cartilages of ribs 5–7.',
  'Acromial part of deltoid muscle': 'Runs from the acromion to the deltoid tuberosity of the humerus.',
  'Brachialis muscle': 'Runs from the anterior humerus to the ulna.',
  'Clavicular part of deltoid muscle': 'Runs from the lateral clavicle to the deltoid tuberosity.',
  'Flexor digitorum profundus': 'Its four tendons reach the distal phalanges of the fingers.',
  'Lateral head of triceps brachii': 'Arises from the posterior humerus above the radial groove and joins the olecranon insertion.',
  'Long head of biceps brachii': 'Arises near the supraglenoid tubercle; its tendon passes through the shoulder joint.',
  'Long head of triceps brachii': 'Runs from the infraglenoid tubercle of the scapula to the common triceps tendon at the olecranon.',
  'Medial head of triceps brachii': 'Arises from the posterior humerus below the radial groove and joins the olecranon insertion.',
  'Scapular spinal part of deltoid muscle': 'Runs from the scapular spine to the deltoid tuberosity.',
  'Short head of biceps brachii': 'Arises from the coracoid process and joins the common biceps insertion on the radius.',
  'Gluteus maximus muscle': 'Arises from the posterior pelvis and sacral region and inserts into the iliotibial tract and femur.',
  'Gluteus medius muscle': 'Runs from the outer ilium to the greater trochanter.',
  'Gluteus minimus muscle': 'Runs from the outer ilium to the greater trochanter.',
  'Iliacus muscle': 'Runs from the iliac fossa toward the lesser trochanter.',
  'Lateral head of gastrocnemius': 'Arises above the lateral femoral condyle and joins the calcaneal tendon.',
  'Long head of biceps femoris': 'Runs from the ischial tuberosity toward the fibular head.',
  'Medial head of gastrocnemius': 'Arises above the medial femoral condyle and joins the calcaneal tendon.',
  'Plantar aponeurosis': 'Extends from the heel toward the toes.',
  'Psoas major': 'Runs from the lumbar vertebrae to the lesser trochanter.',
  'Rectus femoris muscle': 'Runs from the anterior pelvis into the quadriceps tendon, which connects through the patella and patellar ligament to the tibia.',
  'Semimembranosus muscle': 'Runs from the ischial tuberosity to the posterior medial tibial condyle.',
  'Semitendinosus muscle': 'Runs from the ischial tuberosity to the upper medial tibia.',
  'Short head of biceps femoris': 'Runs from the posterior femur toward the fibular head.',
  'Soleus muscle': 'Runs from the posterior tibia and fibula into the calcaneal tendon.',
  'Tibialis anterior muscle': 'Runs from the anterior lateral tibia to the medial cuneiform and first metatarsal.',
  'Tibialis posterior muscle': 'Its tendon passes behind the medial ankle to the navicular and other midfoot bones.',
  'Vastus lateralis muscle': 'Runs from the femur into the quadriceps tendon and extensor mechanism of the knee.',
})

const xiphoidQuote = 'Small lower tip of the breastbone that provides attachment for the diaphragm and abdominal tissues.'

const scapulaProof = {
  system: 'skeletal', structure: 'Scapula',
  quote: 'The glenoid cavity receives the humeral head; the spine, acromion, and coracoid provide attachments.',
}
const humerusProof = {
  system: 'skeletal', structure: 'Humerus',
  quote: 'The greater and lesser tubercles provide muscle attachments.',
}
const mandibleProof = {
  system: 'skeletal', structure: 'Mandible',
  quote: 'The body carries the teeth; the rami rise toward the jaw joints.',
}
const ulnaProof = {
  system: 'skeletal', structure: 'Ulna',
  quote: 'The olecranon forms the elbow tip and provides attachment for the triceps tendon.',
}
const femurProof = {
  system: 'skeletal', structure: 'Femur',
  quote: 'The neck joins the head to the shaft; the trochanters anchor hip muscles.',
}

// Reviewed against every muscular Attachments field in muscularDescriptions.json.
// Each target is a canonical bone structure, never a guessed model ID.
const muscleReviews = {
  'Deep part of masseter': {
    edges: [{ bone: 'Mandible', proof: mandibleProof }],
    omissions: ['The zygomatic arch has no approved mapping to a catalog bone.'],
  },
  'Sternocleidomastoid muscle': {
    edges: [{ bone: 'Clavicle' }],
    omissions: ['The source names the sternum, but the catalog has only separate manubrium and body parts.', 'Mastoid process and superior nuchal line lack approved bone mappings.'],
  },
  'Superficial part of masseter': {
    edges: [{ bone: 'Mandible', proof: mandibleProof }],
    omissions: ['The zygomatic arch has no approved mapping to a catalog bone.'],
  },
  'Temporalis muscle': {
    edges: [{ bone: 'Mandible', endpointRole: 'insertion' }],
    omissions: ['The temporal fossa has no approved mapping to a catalog bone.'],
  },
  'Abdominal part of pectoralis major muscle': {
    edges: [{ bone: 'Humerus', endpointRole: 'insertion' }],
    omissions: ['The external oblique aponeurosis is not a bone.'],
  },
  'Clavicular head of pectoralis major muscle': {
    edges: [{ bone: 'Clavicle' }],
    omissions: ['The phrase “toward the upper humerus” does not establish a specific humeral attachment.'],
  },
  'Diaphragm': {
    edges: [],
    omissions: ['“Lower ribs” is plural and does not identify exact catalog entries.', 'The sternum has no single catalog target; “lumbar region” is not a bone.'],
  },
  'Infraspinatus muscle': {
    edges: [{ bone: 'Humerus', proof: humerusProof }],
    omissions: ['The infraspinous fossa has no approved mapping to a catalog bone.'],
  },
  'Latissimus dorsi muscle': {
    edges: [{ bone: 'Humerus', endpointRole: 'insertion' }],
    omissions: ['“Lower trunk and pelvis” do not identify a single canonical bone.'],
  },
  'Serratus anterior muscle': {
    edges: [{ bone: 'Scapula' }],
    omissions: ['“Upper ribs” is plural and does not identify exact catalog entries.'],
  },
  'Sternocostal head of pectoralis major muscle': {
    edges: [{ bone: 'Humerus', endpointRole: 'insertion' }],
    omissions: ['Sternum has no single catalog target; costal cartilages are not bones.'],
  },
  'Subscapularis muscle': {
    edges: [{ bone: 'Humerus', proof: humerusProof }],
    omissions: ['The subscapular fossa has no approved mapping to a catalog bone.'],
  },
  'Supraspinatus muscle': {
    edges: [{ bone: 'Humerus', proof: humerusProof }],
    omissions: ['The supraspinous fossa has no approved mapping to a catalog bone.'],
  },
  'Teres minor muscle': {
    edges: [{ bone: 'Scapula' }, { bone: 'Humerus', proof: humerusProof }],
    omissions: [],
  },
  'Quadratus lumborum muscle': {
    edges: [{ bone: 'Twelfth rib' }],
    omissions: ['Iliac crest and lumbar transverse processes lack approved mappings to exact catalog bones.'],
  },
  'Rectus abdominis muscle': {
    edges: [{ bone: 'Xiphoid process' }],
    omissions: ['Pubis lacks an approved mapping to a catalog bone; costal cartilages are not bones.'],
  },
  'Acromial part of deltoid muscle': {
    edges: [{ bone: 'Scapula', proof: scapulaProof }],
    omissions: ['The deltoid tuberosity has no approved mapping to a catalog bone.'],
  },
  'Brachialis muscle': {
    edges: [{ bone: 'Humerus' }, { bone: 'Ulna' }],
    omissions: [],
  },
  'Clavicular part of deltoid muscle': {
    edges: [{ bone: 'Clavicle' }],
    omissions: ['The deltoid tuberosity has no approved mapping to a catalog bone.'],
  },
  'Flexor digitorum profundus': {
    edges: [],
    omissions: ['“Distal phalanges of the fingers” is plural and does not identify exact catalog entries.'],
  },
  'Lateral head of triceps brachii': {
    edges: [
      { bone: 'Humerus', endpointRole: 'origin' },
      { bone: 'Ulna', endpointRole: 'insertion', proof: ulnaProof },
    ],
    omissions: [],
  },
  'Long head of biceps brachii': {
    edges: [],
    omissions: ['Supraglenoid tubercle and radial tuberosity lack approved mappings to catalog bones; the insertion detail is separately recorded below.'],
  },
  'Long head of triceps brachii': {
    edges: [
      { bone: 'Scapula' },
      { bone: 'Ulna', proof: ulnaProof },
    ],
    omissions: [],
  },
  'Medial head of triceps brachii': {
    edges: [
      { bone: 'Humerus', endpointRole: 'origin' },
      { bone: 'Ulna', endpointRole: 'insertion', proof: ulnaProof },
    ],
    omissions: [],
  },
  'Scapular spinal part of deltoid muscle': {
    edges: [{ bone: 'Scapula', proof: scapulaProof }],
    omissions: ['The deltoid tuberosity has no approved mapping to a catalog bone.'],
  },
  'Short head of biceps brachii': {
    edges: [
      { bone: 'Scapula', endpointRole: 'origin', proof: scapulaProof },
      { bone: 'Radius', endpointRole: 'insertion' },
    ],
    omissions: [],
  },
  'Gluteus maximus muscle': {
    edges: [{ bone: 'Femur', endpointRole: 'insertion' }],
    omissions: ['Posterior pelvis and sacral region do not identify exact catalog bones; iliotibial tract is not a bone.'],
  },
  'Gluteus medius muscle': {
    edges: [{ bone: 'Femur', proof: femurProof }],
    omissions: ['The outer ilium lacks an approved mapping to a catalog bone.'],
  },
  'Gluteus minimus muscle': {
    edges: [{ bone: 'Femur', proof: femurProof }],
    omissions: ['The outer ilium lacks an approved mapping to a catalog bone.'],
  },
  'Iliacus muscle': {
    edges: [],
    omissions: ['The iliac fossa lacks an approved mapping to a catalog bone; “toward the lesser trochanter” does not establish a direct attachment.'],
  },
  'Lateral head of gastrocnemius': {
    edges: [],
    omissions: ['Femoral condyle lacks an approved mapping to a catalog bone; the calcaneal tendon is a mediated tendon endpoint.'],
  },
  'Long head of biceps femoris': {
    edges: [],
    omissions: ['Ischial tuberosity and fibular head lack approved mappings to exact catalog bones.'],
  },
  'Medial head of gastrocnemius': {
    edges: [],
    omissions: ['Femoral condyle lacks an approved mapping to a catalog bone; the calcaneal tendon is a mediated tendon endpoint.'],
  },
  'Plantar aponeurosis': {
    edges: [],
    omissions: ['This is fascia, not a muscle; “heel” and “toes” do not identify exact bone attachments.'],
  },
  'Psoas major': {
    edges: [{ bone: 'Femur', proof: femurProof }],
    omissions: ['“Lumbar vertebrae” does not identify exact catalog entries.'],
  },
  'Rectus femoris muscle': {
    edges: [],
    omissions: ['The description routes through the quadriceps tendon, patella, and patellar ligament to the tibia; this is a mediated chain, not a direct muscle–tibia edge. The anterior pelvis has no exact catalog mapping.'],
  },
  'Semimembranosus muscle': {
    edges: [],
    omissions: ['Ischial tuberosity and tibial condyle lack approved mappings to exact catalog bones.'],
  },
  'Semitendinosus muscle': {
    edges: [{ bone: 'Tibia' }],
    omissions: ['Ischial tuberosity lacks an approved mapping to a catalog bone.'],
  },
  'Short head of biceps femoris': {
    edges: [{ bone: 'Femur' }],
    omissions: ['Fibular head lacks an approved mapping to a catalog bone.'],
  },
  'Soleus muscle': {
    edges: [{ bone: 'Tibia' }, { bone: 'Fibula' }],
    omissions: ['The calcaneal tendon is a mediated tendon endpoint.'],
  },
  'Tibialis anterior muscle': {
    edges: [
      { bone: 'Tibia' },
      { bone: 'Medial cuneiform bone' },
      { bone: 'First metatarsal bone' },
    ],
    omissions: [],
  },
  'Tibialis posterior muscle': {
    edges: [],
    omissions: ['The source describes a tendon path to the navicular but does not explicitly establish a muscle–bone attachment; “other midfoot bones” also does not identify exact catalog entries.'],
  },
  'Vastus lateralis muscle': {
    edges: [{ bone: 'Femur' }],
    omissions: ['“Extensor mechanism of the knee” does not identify a single bone.'],
  },
}

const structuralReviews = {
  'Hyoid bone': { reason: 'Names a general group of muscles, not a specific muscle–bone pair.' },
  Malleus: { reason: 'This is a bone-to-eardrum connection, not a muscle–bone attachment.' },
  'Body of sternum': { reason: 'Names the rib cage generally, not a specific muscle–bone pair.' },
  Scapula: { reason: 'Reviewed as mapping evidence only for the spine, acromion, and coracoid named in the exact key-feature quote; it does not map fossae or other subdivisions.' },
  'Xiphoid process': { reason: 'Exact source statement supports the diaphragm edge recorded below.' },
  Coccyx: { reason: 'Names pelvic-floor muscles as a group, not specific muscle–bone pairs.' },
  'Hamate bone': { reason: 'Names muscles generically, not a specific muscle–bone pair.' },
  Humerus: { reason: 'Mapping evidence only for greater and lesser tubercles; it does not map the deltoid tuberosity.' },
  Ulna: { reason: 'The olecranon quote is used only as proof for the explicit triceps-head endpoint.' },
  Calcaneus: { reason: 'Names the Achilles tendon rather than a direct muscle–bone edge.' },
  Femur: { reason: 'Mapping evidence only for the trochanters named in the exact key-feature quote.' },
  Fibula: { reason: 'Names muscle anchoring generally, not a specific muscle–bone pair.' },
  Tibia: { reason: 'Reviewed as a mapping statement for the patellar ligament; no direct muscle–tibia edge is inferred from it.' },
  'Eleventh rib': { reason: 'This is a rib-to-spine/sternum statement, not a specific muscle–bone pair.' },
  'Twelfth rib': { reason: 'This is a rib-to-spine/sternum statement, not a specific muscle–bone pair.' },
}

const otherMuscleStatements = [
  { structure: 'Common tendinous ring', field: 'description', quote: 'Fibrous ring at the rear of the eye socket anchoring the four rectus eye muscles.', reason: 'A fascia-to-muscle relationship, not a muscle–bone pair.' },
  { structure: 'Serratus posterior superior muscle', field: 'description', quote: 'Thin upper-back muscle attached to upper ribs, traditionally described as assisting rib elevation.', reason: '“Upper ribs” is plural and does not identify exact catalog entries.' },
  { structure: 'Middle layer of thoracolumbar fascia', field: 'description', quote: 'Fascial layer between deep back muscles and quadratus lumborum that provides muscle attachments.', reason: 'A fascia-to-muscle statement, with no named bone pair.' },
  { structure: 'Serratus posterior inferior muscle', field: 'description', quote: 'Thin lower-back muscle attached to lower ribs, traditionally described as assisting rib depression.', reason: '“Lower ribs” is plural and does not identify exact catalog entries.' },
  { structure: 'Tendinous arch of levator ani', field: 'description', quote: 'Thickened pelvic fascia along obturator internus that provides an origin for levator ani.', reason: 'A fascia origin, not a bone attachment.' },
  { structure: 'Long head of biceps brachii', field: 'Insertion', quote: 'Joins the common biceps insertion at the radial tuberosity and bicipital aponeurosis.', reason: 'Radial tuberosity has no separate approved mapping to a catalog bone; aponeurosis is not a bone.' },
  { structure: 'Palmar aponeurosis', field: 'description', quote: 'Strong triangular fascial sheet in the palm protecting deeper structures and anchoring the skin.', reason: 'A fascia-to-skin statement, not a muscle–bone pair.' },
  { structure: 'Adductor magnus', field: 'Muscle group', quote: 'Has adductor and hamstring portions with different attachments.', reason: 'Does not name attachment bones or exact endpoints.' },
  { structure: 'Pubococcygeus muscle', field: 'description', quote: 'Levator ani portion extending from pubis toward coccyx that supports pelvic organs.', reason: '“Toward coccyx” does not establish a direct attachment, and pubis has no approved mapping to an exact catalog bone.' },
]

const explicitMuscleReviews = [
  { structure: 'Hyoglossus muscle', quote: 'Thin muscle from the hyoid to the tongue that helps depress the tongue.', edges: [{ bone: 'Hyoid bone' }], omissions: ['The tongue is not a bone target.'] },
  { structure: 'Sternohyoid muscle', quote: 'Strap muscle from sternum to hyoid that lowers the hyoid after swallowing.', edges: [{ bone: 'Hyoid bone' }], omissions: ['The sternum is split across catalog entries, so no specific sternum part is inferred.'] },
  { structure: 'Levator scapulae', quote: 'Muscle from the upper neck to the scapula that raises the shoulder blade.', edges: [{ bone: 'Scapula' }], omissions: ['The upper neck does not identify an exact catalog bone.'] },
  { structure: 'Teres major muscle', quote: 'Muscle from the lower scapula that extends, adducts, and internally rotates the upper arm.', edges: [{ bone: 'Scapula' }], omissions: ['The actions on the upper arm do not establish a humerus attachment.'] },
  { structure: 'Rectus posterior major capitis muscle', quote: 'Deep muscle from axis to skull that extends and rotates the head toward the same side.', edges: [{ bone: 'Axis (C2)' }], omissions: ['Skull does not identify one exact catalog bone.'] },
  { structure: 'Rectus posterior minor capitis muscle', quote: 'Deep muscle from atlas to skull that extends and stabilizes the head.', edges: [{ bone: 'Atlas (C1)' }], omissions: ['Skull does not identify one exact catalog bone.'] },
]

const documentReviews = [
  { id: 'pdf:tiu-musculoskeletal:2:0', quote: 'Whether muscles are attached to bones or to internal organs and blood vessels, their primary responsibility is movement.', reason: 'General attachment categories only; no specific pair.' },
  { id: 'pdf:tiu-musculoskeletal:4:0', quote: 'Attachments Muscles attach to bones by fleshy or fibrous attachments.', reason: 'General attachment definition only; no specific pair.' },
  { id: 'pdf:tiu-musculoskeletal:6:0', quote: 'Surfaces of bones are rarely smooth but rather consist of projections, depressions, and openings that provide sites for muscle and ligament attachment.', reason: 'Generic surface-feature statement; no specific pair.' },
  { id: 'pdf:tiu-musculoskeletal:7:2', quote: 'The temporal bone projects downward to form the mastoid process, which provides a point of attachment for several neck muscles.', reason: 'The passage does not name the neck muscles.' },
  { id: 'pdf:skeletal-perspective:2:2', quote: 'Flat bones: Protect vital organs (e.g., skull, ribs, scapula) and serve as muscle attachment sites.', reason: 'General bone category statement only; no specific pair.' },
  { id: 'pdf:muscle-essentials:4:0', quote: 'Most are attached by tendons to bones', reason: 'General muscle attachment statement only; no specific pair.' },
  { id: 'pdf:muscle-essentials:7:0', quote: 'Sites of muscle attachment • Bones • Cartilages • Connective tissue coverings', reason: 'General attachment categories only; no specific pair.' },
  { id: 'pdf:muscle-essentials:37:0', quote: 'Movement is attained due to a muscle moving an attached bone', reason: 'General movement statement only; no specific pair.' },
  { id: 'pdf:muscle-essentials:46:0', quote: 'Example: sterno (on the sternum)', reason: 'A word-root example, not a specific muscle–bone attachment.' },
  { id: 'pdf:baghdad-muscular:14:0', quote: 'Skeletal muscle are attached to bones by tendons', reason: 'General attachment statement only; no specific pair.' },
  { id: 'pdf:bjn-musculoskeletal:2:0', quote: 'Skeletal muscles are attached to the bones with the help of tendons.', reason: 'General attachment statement only; no specific pair.' },
]

const assertion = (condition, message) => { if (!condition) throw new Error(`Stale attachment evidence: ${message}`) }

function exactPart(chunks, system, structure, side, quote = null) {
  const candidates = chunks.filter((chunk) => chunk.system === system && chunk.kind === 'part'
    && chunk.structure === structure && (!side || chunk.side === side)
    && (!quote || chunk.text.includes(quote)))
  assertion(candidates.length === 1, `${system} ${structure}${side ? ` (${side})` : ''} resolved to ${candidates.length} parts`)
  return candidates[0]
}

function statementText(definition, field) {
  return field === 'description' ? definition.description : definition.details?.[field]
}

function assertCatalogPart(chunk, context) {
  const part = ['skeletal', 'muscular'].includes(chunk?.system) ? partById(chunk.system, chunk.partId) : null
  assertion(part && chunk.kind === 'part' && chunk.id === `${chunk.system}:part:${part.id}`
    && chunk.structure === part.structure && chunk.region === part.region
    && chunk.side === part.side && chunk.title === part.label,
  `invalid catalog identity for ${context}`)
}

export function buildAttachmentEvidence(chunks = buildChunks()) {
  const attachmentDefinitions = Object.entries(muscular.parts)
    .filter(([, definition]) => typeof definition.details?.Attachments === 'string')
  assertion(attachmentDefinitions.length === 43, `expected 43 muscular Attachments fields, found ${attachmentDefinitions.length}`)
  assertion(Object.keys(attachmentQuotes).length === 43, 'fixed quote snapshots do not cover all 43 Attachments fields')
  assertion(Object.keys(muscleReviews).length === attachmentDefinitions.length, 'review ledger does not cover every muscular Attachments field')
  const activeEdges = []
  const ledger = []
  const sourceChunks = new Map(chunks.map((chunk) => [chunk.id, chunk]))
  assertion(sourceChunks.size === chunks.length, 'duplicate source chunk identity')

  const addEdges = (structure, parts, reviewedEdges, field, quote, omissions) => {
    for (const reviewedEdge of reviewedEdges) {
      for (const muscle of parts) {
        const bones = chunks.filter((chunk) => chunk.system === 'skeletal' && chunk.kind === 'part'
          && chunk.structure === reviewedEdge.bone
          && (!['left', 'right'].includes(muscle.side) || !['left', 'right'].includes(chunk.side) || chunk.side === muscle.side))
        assertion(bones.length > 0, `missing catalog target ${reviewedEdge.bone} for ${structure}`)
        for (const bone of bones) {
          const evidence = [muscle]
          if (reviewedEdge.proof) {
            evidence.push(exactPart(chunks, reviewedEdge.proof.system, reviewedEdge.proof.structure, bone.side, reviewedEdge.proof.quote))
          }
          activeEdges.push({
            muscle, bone, endpointRole: reviewedEdge.endpointRole ?? 'attachment',
            sourceIds: [...new Set(evidence.map(({ id }) => id))],
            evidenceField: field, evidenceQuote: quote, omissions,
            evidenceStatements: [{ field, quote }],
          })
        }
      }
    }
  }

  for (const [structure, definition] of attachmentDefinitions) {
    const review = muscleReviews[structure]
    assertion(review, `missing review for ${structure}`)
    const quote = attachmentQuotes[structure]
    assertion(typeof quote === 'string', `missing fixed quote for ${structure}`)
    assertion(definition.details.Attachments === quote, `reviewed quote changed for muscular ${structure}.Attachments`)
    const parts = chunks.filter((chunk) => chunk.kind === 'part' && chunk.system === 'muscular' && chunk.structure === structure)
    assertion(parts.length > 0, `missing muscular catalog parts for ${structure}`)
    for (const source of parts) assertion(source.text.includes(quote), `fixed quote missing from source chunk ${source.id}`)
    ledger.push({
      system: 'muscular', structure, field: 'Attachments',
      sourceChunkIds: parts.map(({ id }) => id), quote,
      disposition: review.edges.length ? 'included or partial' : 'omitted',
      omissions: review.omissions,
    })
    addEdges(structure, parts, review.edges, 'Attachments', quote, review.omissions)
  }

  for (const [structure, review] of Object.entries(structuralReviews)) {
    const definition = skeletal.parts[structure]
    assertion(definition, `missing reviewed skeletal structure ${structure}`)
    const statements = [
      ['description', definition.description],
      ...Object.entries(definition.details ?? {}),
    ].filter(([, quote]) => /attach|anch(or|ors|ored|oring)/i.test(quote))
    assertion(statements.length > 0, `no attachment statement for reviewed skeletal structure ${structure}`)
    for (const [field, quote] of statements) {
      const sourceParts = chunks.filter((chunk) => chunk.kind === 'part' && chunk.system === 'skeletal' && chunk.structure === structure)
      assertion(sourceParts.length > 0, `missing skeletal catalog parts for ${structure}`)
      for (const source of sourceParts) assertion(source.text.includes(quote), `quote changed for ${source.id}`)
      ledger.push({
        system: 'skeletal', structure, field, sourceChunkIds: sourceParts.map(({ id }) => id), quote,
        disposition: 'mapping or omission reviewed', omissions: [review.reason],
      })
    }
  }

  for (const row of otherMuscleStatements) {
    const definition = muscular.parts[row.structure]
    const quote = statementText(definition ?? {}, row.field)
    assertion(quote === row.quote, `quote changed for muscular ${row.structure}.${row.field}`)
    const sources = chunks.filter((chunk) => chunk.kind === 'part' && chunk.system === 'muscular' && chunk.structure === row.structure)
    assertion(sources.length > 0, `missing source part for muscular ${row.structure}`)
    for (const source of sources) assertion(source.text.includes(row.quote), `quote changed for ${source.id}`)
    ledger.push({
      system: 'muscular', structure: row.structure, field: row.field,
      sourceChunkIds: sources.map(({ id }) => id), quote: row.quote,
      disposition: 'omitted', omissions: [row.reason],
    })
  }

  for (const row of explicitMuscleReviews) {
    const definition = muscular.parts[row.structure]
    assertion(statementText(definition ?? {}, 'description') === row.quote, `quote changed for muscular ${row.structure}.description`)
    const sources = chunks.filter((chunk) => chunk.kind === 'part' && chunk.system === 'muscular' && chunk.structure === row.structure)
    assertion(sources.length > 0, `missing source part for muscular ${row.structure}`)
    for (const source of sources) assertion(source.text.includes(row.quote), `fixed quote missing from source chunk ${source.id}`)
    ledger.push({
      system: 'muscular', structure: row.structure, field: 'description',
      sourceChunkIds: sources.map(({ id }) => id), quote: row.quote,
      disposition: row.edges.length ? 'included or partial' : 'omitted', omissions: row.omissions,
    })
    addEdges(row.structure, sources, row.edges, 'description', row.quote, row.omissions)
  }

  for (const row of documentReviews) {
    const source = chunks.find((chunk) => chunk.id === row.id && chunk.kind === 'document')
    assertion(source, `missing document chunk ${row.id}`)
    assertion(source.text.includes(row.quote), `quote changed for document ${row.id}`)
    ledger.push({
      system: source.system, structure: source.title, field: source.section,
      sourceChunkIds: [source.id], quote: row.quote,
      disposition: 'omitted', omissions: [row.reason],
    })
  }

  assertion(skeletal.parts['Xiphoid process'].description === xiphoidQuote, 'reviewed quote changed for skeletal Xiphoid process.description')
  const xiphoid = exactPart(chunks, 'skeletal', 'Xiphoid process', 'midline', xiphoidQuote)
  const diaphragm = exactPart(chunks, 'muscular', 'Diaphragm', 'midline')
  activeEdges.push({
    muscle: diaphragm, bone: xiphoid, endpointRole: 'attachment', sourceIds: [xiphoid.id],
    evidenceField: 'description', evidenceQuote: xiphoidQuote,
    evidenceStatements: [{ field: 'description', quote: xiphoidQuote }],
  })

  const uniqueEdgesByKey = new Map()
  for (const edge of activeEdges) {
    const key = `${edge.muscle.id}:${edge.bone.id}`
    const previous = uniqueEdgesByKey.get(key)
    if (!previous) uniqueEdgesByKey.set(key, edge)
    else {
      previous.sourceIds = [...new Set([...previous.sourceIds, ...edge.sourceIds])]
      previous.evidenceStatements = [...new Map([...previous.evidenceStatements, ...edge.evidenceStatements]
        .map((statement) => [`${statement.field}:${statement.quote}`, statement])).values()]
      previous.omissions = [...new Set([...(previous.omissions ?? []), ...(edge.omissions ?? [])])]
    }
  }
  const uniqueEdges = [...uniqueEdgesByKey.values()]
  for (const edge of uniqueEdges) {
    assertion(edge.muscle.system === 'muscular' && edge.muscle.kind === 'part', `invalid muscle endpoint ${edge.muscle.id}`)
    assertion(edge.bone.system === 'skeletal' && edge.bone.kind === 'part', `invalid bone endpoint ${edge.bone.id}`)
    assertCatalogPart(edge.muscle, `muscle endpoint ${edge.muscle.id}`)
    assertCatalogPart(edge.bone, `bone endpoint ${edge.bone.id}`)
    assertion(['attachment', 'origin', 'insertion'].includes(edge.endpointRole), `invalid endpoint role for ${edge.muscle.title} → ${edge.bone.title}`)
    assertion(edge.sourceIds.length > 0 && edge.sourceIds.every((id) => sourceChunks.has(id)), `invalid evidence source for ${edge.muscle.title} → ${edge.bone.title}`)
    assertion(edge.evidenceStatements?.length > 0 && edge.evidenceStatements.every(({ quote }) => typeof quote === 'string' && quote.length > 0
      && edge.sourceIds.some((id) => sourceChunks.get(id).text.includes(quote))), `missing exact quote for ${edge.muscle.title} → ${edge.bone.title}`)
    for (const sourceId of edge.sourceIds) {
      const source = sourceChunks.get(sourceId)
      if (source.kind === 'part') assertCatalogPart(source, `evidence source ${source.id}`)
    }
    if (['left', 'right'].includes(edge.muscle.side) && ['left', 'right'].includes(edge.bone.side)) {
      assertion(edge.muscle.side === edge.bone.side, `side mismatch for ${edge.muscle.title} → ${edge.bone.title}`)
    }
  }
  return { ledger, edges: uniqueEdges, sourceChunks }
}

const built = buildAttachmentEvidence()
export const attachmentEvidenceLedger = built.ledger
export const attachmentEdges = built.edges
export const attachmentSourceChunks = built.sourceChunks
export const attachmentEvidenceCounts = Object.freeze({
  muscularAttachmentDescriptions: attachmentDefinitionsCount(),
  reviewedStatements: attachmentEvidenceLedger.length,
  supportedEdges: attachmentEdges.length,
})

function attachmentDefinitionsCount() {
  return Object.values(muscular.parts).filter((definition) => typeof definition.details?.Attachments === 'string').length
}
