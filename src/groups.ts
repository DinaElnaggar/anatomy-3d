import type { LayerId, LayerIndex, PartRef } from './types';

/**
 * Functional muscle groups. A group has no mesh of its own: choosing it
 * highlights all its members together (both sides).
 *
 * Summaries are short, standard textbook facts written for this app.
 * They have not been reviewed by a medical professional yet.
 */
export interface MuscleGroup {
  id: string;
  name: string;
  /** Extra words that should find this group in search. */
  aliases: string[];
  layer: LayerId;
  /** Exact part names (as in public/data/<layer>.json), both sides included. */
  members: string[];
  summary: string[];
  /** Optional full article in public/desc (slug). */
  desc?: string;
}

export const GROUPS: MuscleGroup[] = [
  {
    id: 'hip-flexors',
    name: 'Hip flexors',
    aliases: ['hip flexor', 'flexors of hip', 'hip flexion'],
    layer: 'muscles',
    members: ['Psoas major', 'Iliacus muscle', 'Rectus femoris muscle', 'Sartorius muscle', 'Tensor fasciae latae', 'Pectineus muscle'],
    summary: [
      'The hip flexors bend the hip: they lift the thigh forwards (for example when climbing stairs or raising the knee) and, when the legs are fixed, bend the trunk forwards, as in a sit-up.',
      'The strongest hip flexor is the iliopsoas, made of psoas major and iliacus. It lies deep in the back of the abdomen and pelvis and inserts on the lesser trochanter of the femur, which is why it is hidden behind the abdominal muscles.',
      'Rectus femoris (part of the quadriceps), sartorius, tensor fasciae latae and pectineus help. The adductor longus and brevis also assist in some positions.',
      'Nerve supply: psoas major from the anterior rami of the lumbar nerves (L1–L3); iliacus, rectus femoris, sartorius and pectineus from the femoral nerve; tensor fasciae latae from the superior gluteal nerve.',
    ],
  },
  {
    id: 'iliopsoas',
    name: 'Iliopsoas',
    aliases: ['iliopsoas muscle', 'psoas'],
    layer: 'muscles',
    members: ['Psoas major', 'Iliacus muscle'],
    summary: [
      'Psoas major and iliacus share a common tendon onto the lesser trochanter of the femur and are together called the iliopsoas, the main flexor of the hip.',
    ],
    desc: 'iliopsoas-muscle',
  },
  {
    id: 'quadriceps',
    name: 'Quadriceps femoris',
    aliases: ['quadriceps', 'quads', 'knee extensors', 'thigh front'],
    layer: 'muscles',
    members: ['Rectus femoris muscle', 'Vastus lateralis muscle', 'Vastus medialis muscle', 'Vastus intermedius muscle'],
    summary: [
      'The quadriceps femoris is the large muscle group at the front of the thigh, with four heads: rectus femoris and the three vasti (lateralis, medialis and intermedius).',
      'The heads join in the quadriceps tendon, which encloses the patella and continues as the patellar ligament to the tibial tuberosity. Together they extend (straighten) the knee. Rectus femoris also crosses the hip and helps to flex it.',
      'Nerve supply: femoral nerve (L2–L4).',
    ],
  },
  {
    id: 'hamstrings',
    name: 'Hamstrings',
    aliases: ['hamstring', 'knee flexors', 'thigh back'],
    layer: 'muscles',
    members: ['Long head of biceps femoris', 'Short head of biceps femoris', 'Semitendinosus muscle', 'Semimembranosus muscle'],
    summary: [
      'The hamstrings lie at the back of the thigh. They flex the knee and extend the hip.',
      'Semitendinosus, semimembranosus and the long head of biceps femoris arise from the ischial tuberosity and cross both hip and knee. The short head of biceps femoris arises from the femur and only acts on the knee, so strictly it is not a true hamstring.',
      'Nerve supply: sciatic nerve: the tibial part, except the short head of biceps femoris (common fibular part).',
    ],
  },
  {
    id: 'gluteal',
    name: 'Gluteal muscles',
    aliases: ['glutes', 'buttock', 'hip extensors', 'hip abductors'],
    layer: 'muscles',
    members: ['Gluteus maximus muscle', 'Gluteus medius muscle', 'Gluteus minimus muscle'],
    summary: [
      'Gluteus maximus is the main extensor of the hip, used when rising from a chair, climbing or running. Gluteus medius and minimus abduct the hip and keep the pelvis level when standing on one leg.',
      'Nerve supply: gluteus maximus from the inferior gluteal nerve; gluteus medius and minimus from the superior gluteal nerve.',
    ],
  },
  {
    id: 'deep-hip-rotators',
    name: 'Deep hip rotators',
    aliases: ['deep gluteal muscles', 'lateral rotators of hip', 'short external rotators'],
    layer: 'muscles',
    members: ['Piriformis muscle', 'Superior gemellus muscle', 'Obturator internus', 'Inferior gemellus muscle', 'Quadratus femoris muscle', 'Obturator externus'],
    summary: [
      'Small muscles under gluteus maximus that rotate the thigh laterally and hold the head of the femur in the acetabulum.',
    ],
    desc: 'deep-gluteal-muscles',
  },
  {
    id: 'hip-adductors',
    name: 'Hip adductors',
    aliases: ['adductors', 'inner thigh', 'groin muscles'],
    layer: 'muscles',
    members: ['Adductor longus', 'Adductor brevis', 'Adductor magnus', 'Adductor minimus', 'Gracilis muscle', 'Pectineus muscle'],
    summary: [
      'The adductors on the inner thigh pull the thigh towards the midline and help stabilise the pelvis.',
      'Nerve supply: mainly the obturator nerve. Pectineus is usually supplied by the femoral nerve, and the hamstring part of adductor magnus by the tibial part of the sciatic nerve.',
    ],
  },
  {
    id: 'calf',
    name: 'Calf muscles (triceps surae)',
    aliases: ['calf', 'triceps surae', 'plantar flexors'],
    layer: 'muscles',
    members: ['Medial head of gastrocnemius', 'Lateral head of gastrocnemius', 'Soleus muscle'],
    summary: [
      'Gastrocnemius and soleus join in the calcaneal (Achilles) tendon and point the foot down (plantar flexion), as when standing on tiptoe or pushing off in walking. Gastrocnemius also helps flex the knee.',
      'Nerve supply: tibial nerve.',
    ],
  },
  {
    id: 'rotator-cuff',
    name: 'Rotator cuff',
    aliases: ['rotator cuff muscles', 'shoulder stabilisers', 'sits'],
    layer: 'muscles',
    members: ['Supraspinatus muscle', 'Infraspinatus muscle', 'Teres minor muscle', 'Subscapularis muscle'],
    summary: [
      'Four muscles from the scapula whose tendons blend with the shoulder joint capsule and hold the head of the humerus in the glenoid cavity.',
      'Supraspinatus starts abduction of the arm; infraspinatus and teres minor rotate it laterally; subscapularis rotates it medially.',
      'Nerve supply: suprascapular nerve (supraspinatus, infraspinatus), axillary nerve (teres minor), upper and lower subscapular nerves (subscapularis).',
    ],
    desc: 'rotator-cuff-muscle',
  },
  {
    id: 'elbow-flexors',
    name: 'Elbow flexors',
    aliases: ['biceps', 'arm flexors', 'elbow flexion'],
    layer: 'muscles',
    members: ['Long head of biceps brachii', 'Short head of biceps brachii', 'Brachialis muscle', 'Brachioradialis muscle'],
    summary: [
      'Biceps brachii, brachialis and brachioradialis bend the elbow. Biceps is also the strongest supinator of the forearm (turning the palm up).',
      'Nerve supply: biceps and brachialis from the musculocutaneous nerve (brachialis also receives a small branch of the radial nerve); brachioradialis from the radial nerve.',
    ],
    desc: 'biceps-brachii-muscle',
  },
  {
    id: 'triceps',
    name: 'Triceps brachii',
    aliases: ['triceps', 'elbow extensors'],
    layer: 'muscles',
    members: ['Long head of triceps brachii', 'Lateral head of triceps brachii', 'Medial head of triceps brachii'],
    summary: [
      'The three heads of triceps brachii, at the back of the arm, join on the olecranon of the ulna and straighten (extend) the elbow. The long head also crosses the shoulder.',
      'Nerve supply: radial nerve.',
    ],
  },
  {
    id: 'deltoid',
    name: 'Deltoid',
    aliases: ['deltoid muscle', 'shoulder muscle', 'delts'],
    layer: 'muscles',
    members: ['Clavicular part of deltoid muscle', 'Acromial part of deltoid muscle', 'Scapular spinal part of deltoid muscle'],
    summary: [
      'The deltoid forms the rounded outline of the shoulder. Its acromial (middle) part abducts the arm; the clavicular (front) part flexes and medially rotates it; the spinal (back) part extends and laterally rotates it.',
      'Nerve supply: axillary nerve.',
    ],
    desc: 'deltoid-muscle',
  },
];

/** All parts (both sides) that belong to a group. */
export function groupRefs(g: MuscleGroup, index: Partial<Record<LayerId, LayerIndex>>): PartRef[] {
  const parts = index[g.layer]?.parts ?? [];
  const names = new Set(g.members);
  const refs: PartRef[] = [];
  parts.forEach((p, pid) => {
    if (names.has(p.name)) refs.push({ layer: g.layer, pid });
  });
  return refs;
}
