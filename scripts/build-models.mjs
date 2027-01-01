// Converts the Z-Anatomy FBX models into compressed, web-ready GLB files
// and writes a parts index for each layer.
//
// Usage:
//   node scripts/build-models.mjs <path-to-Z-Anatomy/Resources/Models/FBX> [layer…]
//
// Output:
//   public/models/<layer>.glb   meshopt-compressed model, one node per part
//   public/data/<layer>.json    parts index (id, name, side, kind, region, groups)

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, PropertyType, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, meshopt, mergeDocuments, prune, simplify, transformMesh, unpartition, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const require = createRequire(import.meta.url);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.argv[2];
if (!SRC) {
  console.error('Usage: node scripts/build-models.mjs <Z-Anatomy Resources/Models/FBX folder>');
  process.exit(1);
}
const TMP = join(ROOT, '.cache');
mkdirSync(TMP, { recursive: true });
mkdirSync(join(ROOT, 'public/models'), { recursive: true });
mkdirSync(join(ROOT, 'public/data'), { recursive: true });

const LAYERS = [
  { id: 'skeleton', fbx: 'SkeletalSystem100', ratio: 0.45 },
  { id: 'muscles', fbx: 'MuscularSystem100', ratio: 0.3 },
  { id: 'nerves', fbx: 'NervousSystem100', ratio: 0.3 },
  // triradiate cartilage exists only in children
  { id: 'joints', fbx: 'Joints100', ratio: 0.5, skip: /^Triradiate cartilage/ },
  {
    id: 'organs',
    fbx: 'VisceralSystem100',
    ratio: 0.25,
    // the liver segments fill the same space as the whole liver
    skip: /segment of liver|vein of/,
    extra: [
      { fbx: 'LymphoidOrgans100', only: /thymus|^Spleen|tonsil/ },
      { fbx: 'CardioVascular41', only: /atrium|ventricle|leaflet/ },
    ],
  },
].filter((l) => process.argv.length < 4 || process.argv.includes(l.id, 3));

// ---- part filtering --------------------------------------------------------
// Z-Anatomy suffixes: .r / .l = right / left side, none = midline structure.
// Other suffixes (.j .t .i .s .g, muscle attachment areas .o1r .e2l ...) are
// labels, groups or helper meshes, not anatomical parts.
function partInfo(name) {
  const m = name.match(/^(.*)\.(r|l)$/);
  if (m) return { base: m[1].trim(), side: m[2] === 'r' ? 'right' : 'left' };
  if (/\.[a-z0-9']+$/i.test(name)) return null;
  return { base: name.trim(), side: null };
}

// ---- kinds & colours -------------------------------------------------------
const KIND_COLORS = {
  bone: [0.91, 0.86, 0.75],
  cartilage: [0.72, 0.82, 0.86],
  suture: [0.78, 0.7, 0.55],
  tooth: [0.97, 0.96, 0.92],
  'tooth root': [0.9, 0.82, 0.6],
  muscle: [0.72, 0.2, 0.17],
  tendon: [0.93, 0.9, 0.82],
  fascia: [0.86, 0.84, 0.8],
  bursa: [0.62, 0.78, 0.9],
  ligament: [0.85, 0.8, 0.66],
  nerve: [0.96, 0.8, 0.25],
  brain: [0.9, 0.68, 0.66],
  'white matter': [0.95, 0.92, 0.86],
  nucleus: [0.88, 0.5, 0.35],
  cerebellum: [0.84, 0.58, 0.6],
  ventricle: [0.4, 0.65, 0.95],
  eye: [0.95, 0.95, 0.97],
  vessel: [0.8, 0.2, 0.22],
  gland: [0.9, 0.7, 0.5],
  mucosa: [0.92, 0.6, 0.62],
  capsule: [0.8, 0.84, 0.86],
  fat: [0.95, 0.84, 0.5],
  membrane: [0.9, 0.82, 0.68],
  lung: [0.88, 0.62, 0.62],
  airway: [0.74, 0.84, 0.88],
  heart: [0.74, 0.22, 0.22],
  'heart valve': [0.93, 0.88, 0.8],
  liver: [0.52, 0.22, 0.17],
  gallbladder: [0.38, 0.58, 0.3],
  spleen: [0.48, 0.2, 0.28],
  kidney: [0.62, 0.26, 0.22],
  urinary: [0.9, 0.78, 0.5],
  digestive: [0.87, 0.62, 0.55],
  genital: [0.84, 0.64, 0.6],
  meninges: [0.8, 0.78, 0.72],
};

/** First match wins. Anything else in the organs layer is a gland. */
const ORGAN_KINDS = [
  ['heart valve', /leaflet/],
  ['heart', /atrium|ventricle/],
  ['membrane', /pleura|omentum|mesocolon|meso-appendix/],
  ['airway', /bronch|trachea|epiglottis/],
  ['lung', /lobe of (right|left) lung/],
  ['liver', /^liver/],
  ['gallbladder', /gallbladder|bile duct/],
  ['spleen', /spleen/],
  ['kidney', /^kidney/],
  ['urinary', /ureter|urethra|urinary|renal pelvis/],
  ['genital', /testis|epididymis|penis|ductus deferens|ejaculatory/],
  ['mucosa', /mucosa|gingiva|palate|tongue|tonsil/],
  ['digestive', /pharynx|oesophagus|stomach|duodenum|jejunum|colon|appendix|taenia/],
];

function kindFor(layer, matName, partName) {
  const m = (matName || '').toLowerCase();
  const p = partName.toLowerCase();
  if (layer === 'skeleton') {
    if (m.startsWith('teeth-roots')) return 'tooth root';
    if (m.startsWith('teeth') || m.startsWith('dentine')) return 'tooth';
    if (m.startsWith('suture')) return 'suture';
    if (m.startsWith('cartilage')) return /cartilage|disc|meniscus/.test(p) ? 'cartilage' : 'bone';
    return 'bone';
  }
  if (layer === 'muscles') {
    if (m.startsWith('tendon')) return /aponeurosis|tendon|linea|ring|trochlea/.test(p) ? 'tendon' : 'tendon';
    if (m.startsWith('fascia')) return 'fascia';
    if (m.startsWith('bursa')) return 'bursa';
    if (m.startsWith('articular capsule') || m.startsWith('ligament')) return 'ligament';
    if (m.startsWith('cartilage')) return 'cartilage';
    return 'muscle';
  }
  if (layer === 'joints') {
    if (m.startsWith('articular capsule')) return 'capsule';
    if (m.startsWith('cartilage')) return 'cartilage';
    return m.startsWith('fat') ? 'fat' : 'ligament';
  }
  if (layer === 'organs') return ORGAN_KINDS.find(([, re]) => re.test(p))?.[0] ?? 'gland';
  // nervous system
  if (m.startsWith('nerve') || m === 'bone-4') return 'nerve';
  if (m.startsWith('white matter')) return 'white matter';
  if (m.startsWith('nucleus')) return 'nucleus';
  if (m.startsWith('cerebellum')) return 'cerebellum';
  if (m === 'lcr') return 'ventricle';
  if (/^(eye|cornea|iris)/.test(m)) return 'eye';
  if (m.startsWith('artery')) return 'vessel';
  if (m.startsWith('gland')) return 'gland';
  if (m.startsWith('mucosa')) return 'mucosa';
  if (m.startsWith('fascia') || m.startsWith('cartilage') || m.startsWith('ligament')) return 'meninges';
  if (m.startsWith('bone')) return 'bone';
  if (m.startsWith('orbicularis')) return 'ligament';
  return 'brain';
}

// ---- regions ---------------------------------------------------------------
const REGION_RULES = [
  ['trunk', /^spinal|spinal cord|spinal dura|vertebra|cauda equina|conus medullaris|filum terminale/],
  ['lower-limb', /lower limb|thigh|\bleg\b|\bfoot\b|\btoe|tarsal|of foot\b|metatars|femur|femoral|tibia|fibula|patella|hip bone|\bilium|ischium|pubi|pubic|gluteal|gluteus|plantar|hallucis|calcane|talus|knee|ankle|sciatic|lumbosacral plexus|popliteal|crural|sartorius|gracilis|adductor (longus|brevis|magnus|minimus)|obturator|piriformis|gemellus|quadratus femoris|tensor fasciae latae|iliotibial|peroneus|fibularis|soleus|gastrocnemius|digiti minimi of foot|of foot|tibial|saphenous|cuboid|navicular|cuneiform|hamstring|vastus|rectus femoris|pectineus|iliacus|psoas|iliopsoas|pelvic girdle|coxal|sacrotuberous|sacrospinous/],
  ['upper-limb', /upper limb|\barm\b|forearm|\bhand\b|finger|thumb|carp|metacarp|wrist|humer|radius|radial|\bulna|ulnar|scapul|clavic|pectoral girdle|brachial|brachii|brachialis|\baxill|elbow|shoulder|deltoid|triceps|pollicis|palmar|antebrachial|digits of hand|cubital|supinator|pronator|teres|supraspinatus|infraspinatus|subscapularis|coracobrachialis|anconeus|lumbrical muscles of hand|interossei muscles of hand|musculocutaneous|median nerve/],
  ['head-neck', /muscles of head|fasciae of head|of head$|^head$|cran|skull|face|facial|mandib|maxill|teeth|tooth|incisor|molar|canine|eye|eyeball|ocular|orbit|\bear\b|auditory|tympan|cochle|vestibul|semicircular|ossicle|malleus|incus|stapes|brain|cerebr|cerebell|gyrus|sulcus|lobe|thalam|ventricle|meninge|dura|falx|tentorium|pons|medulla|midbrain|neck|cervical|hyoid|pharyn|laryn|tongue|glossus|palat|nasal|nose|lacrimal|temporal|occipital|frontal|parietal|sphenoid|ethmoid|zygomatic|vomer|concha|masticat|masseter|pterygoid|buccinator|platysma|sternocleidomastoid|scalen|digastric|mylohyoid|stylo|thyro|crico|aryten|epiglott|olfactory|optic|oculomotor|trochlear|trigeminal|abducens|vestibulocochlear|glossopharyngeal|vagus|hypoglossal|accessory nerve|lens|retina|sclera|iris|cornea|vitreous|capitis|amygdal|hippocamp|caudate|putamen|globus|fornix|septal|commissure|corpus callosum|insula|cingulate|choroid|lingual|uvula|vermis|flocculus|tonsil|limbic|pineal|hypothal|mamillary|olive|pyramid|colliculus|peduncle|orbicularis|zygomaticus|levator labii|levator anguli|depressor|risorius|mentalis|procerus|corrugator|nasalis|epicranial|auricular|tarsus/],
  ['trunk', /thora|thorax|chest|abdom|pelvi|perine|back|spin|vertebra|sacr|coccy|lumbar|rib|costa|stern|diaphragm|intercostal|trapezius|latissimus|rhomboid|serratus|erector|iliocostalis|longissimus|multifidus|rotatores|semispinalis|oblique|rectus abdominis|transversus|pyramidalis|cremaster|quadratus lumborum|levator ani|coccygeus|sphincter|linea alba|inguinal|sympathetic|splanchnic|celiac|pectoralis|subclavius|xiphoid|manubrium|cauda equina|conus|filum|spinal cord|spinal dura/],
];

function regionFor(layer, base, chain, center, bodyBox) {
  // organs: everything above the collar bones is neck or head
  if (layer === 'organs') return center[1] > 1.43 ? 'head-neck' : 'trunk';
  // nearest anatomical group first (most reliable), then the part's own name
  const texts = [...chain.map((c) => c.toLowerCase()), base.toLowerCase()];
  if (REGION_RULES[0][1].test(base.toLowerCase())) return REGION_RULES[0][0];
  for (const t of texts) {
    for (const [region, re] of REGION_RULES) if (re.test(t)) return region;
  }
  // geometric fallback (Y up)
  const [minX, minY] = bodyBox.min;
  const [maxX, maxY] = bodyBox.max;
  const h = (center[1] - minY) / (maxY - minY);
  const w = Math.abs(center[0] - (minX + maxX) / 2) / ((maxX - minX) / 2);
  if (h > 0.83) return 'head-neck';
  if (h < 0.47) return 'lower-limb';
  if (w > 0.42) return 'upper-limb';
  return 'trunk';
}

function stripGroup(n) {
  return n.replace(/\.[a-z]$/, '').trim();
}

// ---- main ------------------------------------------------------------------
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder,
});

const fbx2gltf = join(dirname(require.resolve('fbx2gltf/package.json')), 'bin', process.platform === 'linux' ? 'Linux' : process.platform === 'darwin' ? 'Darwin' : 'Windows_NT', process.platform === 'win32' ? 'FBX2glTF.exe' : 'FBX2glTF');

function readFbx(fbx) {
  const raw = join(TMP, `raw_${fbx}.glb`);
  if (!existsSync(raw)) {
    console.log(`converting ${fbx}…`);
    execFileSync(fbx2gltf, ['-b', '-i', join(SRC, `${fbx}.fbx`), '-o', raw.replace(/\.glb$/, '')], { stdio: 'inherit' });
  }
  return io.read(raw);
}

for (const layer of LAYERS) {
  const doc = await readFbx(layer.fbx);
  const root = doc.getRoot();
  for (const { fbx, only } of layer.extra ?? []) {
    const other = await readFbx(fbx);
    for (const n of other.getRoot().listNodes()) if (n.getMesh() && !only.test(n.getName())) n.setMesh(null);
    mergeDocuments(doc, other);
    const [scene, added] = root.listScenes();
    for (const n of added.listChildren()) scene.addChild(n);
    added.dispose();
  }

  // parent chain for every node (before flattening)
  const parent = new Map();
  for (const n of root.listNodes()) for (const c of n.listChildren()) parent.set(c, n);
  const chainOf = (n) => {
    const out = [];
    for (let p = parent.get(n); p; p = parent.get(p)) {
      const nm = p.getName();
      if (nm && nm !== 'RootNode' && !/\.(t|j|s|i)$/.test(nm)) out.push(stripGroup(nm));
    }
    return out;
  };

  const keep = new Map(); // node -> info
  for (const n of root.listNodes()) {
    if (!n.getMesh()) continue;
    const info = partInfo(n.getName());
    if (!info || layer.skip?.test(info.base)) continue;
    keep.set(n, { ...info, chain: chainOf(n) });
  }

  await doc.transform(flatten());
  for (const n of root.listNodes()) {
    if (!keep.has(n)) {
      n.setMesh(null);
      n.dispose();
    }
  }

  // materials: one shared material per kind
  const mats = new Map();
  const matFor = (kind) => {
    if (!mats.has(kind)) {
      const c = KIND_COLORS[kind] ?? [0.8, 0.8, 0.8];
      mats.set(kind, doc.createMaterial(kind).setBaseColorFactor([...c, 1]).setRoughnessFactor(0.65).setMetallicFactor(0));
    }
    return mats.get(kind);
  };

  // make every mesh unique to its node (so parts can be highlighted separately)
  const seenMesh = new Set();
  for (const n of keep.keys()) {
    let mesh = n.getMesh();
    if (seenMesh.has(mesh)) {
      mesh = mesh.clone();
      n.setMesh(mesh);
    }
    seenMesh.add(mesh);
  }

  // Bake each part's world transform into its vertices. Left-side parts are
  // often mirrored copies of the right side (negative scale), which the
  // quantization step below does not handle, so every node ends up identity.
  for (const n of keep.keys()) {
    const m = n.getWorldMatrix();
    transformMesh(n.getMesh(), m);
    n.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  }

  const usedIds = new Map();
  const parts = [];
  const kindCount = {};
  for (const [n, info] of keep) {
    const kinds = {};
    for (const prim of n.getMesh().listPrimitives()) {
      for (const sem of prim.listSemantics()) if (sem !== 'POSITION' && sem !== 'NORMAL') prim.setAttribute(sem, null);
      const kind = kindFor(layer.id, prim.getMaterial()?.getName(), info.base);
      prim.setMaterial(matFor(kind));
      const cnt = prim.getIndices()?.getCount() ?? 0;
      kinds[kind] = (kinds[kind] ?? 0) + cnt;
    }
    let kind = Object.entries(kinds).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'other';
    // A muscle drawn with a long tendon (e.g. semitendinosus) is still a muscle.
    const total = Object.values(kinds).reduce((a, b) => a + b, 0);
    if (kind === 'tendon' && (kinds.muscle ?? 0) > total * 0.2) kind = 'muscle';
    kindCount[kind] = (kindCount[kind] ?? 0) + 1;

    let id = n.getName();
    if (usedIds.has(id)) {
      usedIds.set(id, usedIds.get(id) + 1);
      id = `${id}#${usedIds.get(id)}`;
    } else usedIds.set(id, 1);
    n.setName(id);
    n.getMesh().setName(id);
    parts.push({ node: n, id, base: info.base, side: info.side, kind, chain: info.chain });
  }

  await doc.transform(
    prune({ keepLeaves: false }),
    dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MATERIAL] }),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: layer.ratio, error: 0.0015 }),
    prune({ keepLeaves: false }),
  );

  // bounds for region fallback
  const scene = root.listScenes()[0];
  const bodyBox = getBounds(scene);
  const index = [];
  for (const p of parts) {
    if (p.node.isDisposed() || !p.node.getMesh()) continue;
    const b = getBounds(p.node);
    const center = [0, 1, 2].map((i) => (b.min[i] + b.max[i]) / 2);
    // GLTFLoader copies extras into Object3D.userData: the app uses `pid` to
    // find the part entry for a tapped mesh.
    p.node.setExtras({ pid: index.length });
    index.push({
      id: p.id,
      name: p.base,
      side: p.side,
      kind: p.kind,
      region: regionFor(layer.id, p.base, p.chain, center, bodyBox),
      groups: p.chain.slice(0, 4),
    });
  }

  await doc.transform(unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  const out = join(ROOT, 'public/models', `${layer.id}.glb`);
  await io.write(out, doc);
  writeFileSync(join(ROOT, 'public/data', `${layer.id}.json`), JSON.stringify({ bounds: bodyBox, parts: index }));

  const regions = {};
  for (const p of index) regions[p.region] = (regions[p.region] ?? 0) + 1;
  console.log(`[${layer.id}] ${index.length} parts, ${(statSync(out).size / 1e6).toFixed(1)} MB`, { regions, kinds: kindCount, bounds: bodyBox });
}
