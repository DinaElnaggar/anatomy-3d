import { GROUPS } from './groups.ts';
import type { LayerId, LayerIndex, PartRef } from './types';

/** A structure named in a report, with the sentence that names it. */
export interface Mention {
  label: string;
  refs: PartRef[];
  sentence: string;
}

interface Alias {
  re: RegExp;
  /** Exact part names, or a test for them. */
  parts: string[] | RegExp;
  label?: string;
  /** Use this alias only when the whole report matches: some words depend on the joint. */
  only?: RegExp;
}

const KNEE = /knee|menisc|cruciate|patell|popliteal/;
const HIP = /\bhips?\b|acetabul|femoral head|\baiis\b/;
const SHOULDER = /shoulder|glenoid|glenohumeral|rotator cuff|supraspinatus/;
const ANKLE = /ankle|talus|talar|talofibular|malleol/;
const WRIST = /wrist|carpal|scaphoid|lunate|radio-?ulnar/;

/** Words reports use for structures the atlas lists under another name. */
const ALIASES: Alias[] = [
  // bones
  { re: /\b(ilium|iliac (?:bone|crest|wing|spines?)|a[is]is|anterior (?:inferior|superior) iliac spines?|ischium|ischial tuberosity|pubis|pubic (?:bone|ramus|rami)|acetabulum|acetabular)\b/g, parts: ['Hip bone'] },
  { re: /\b(femoral (?:head|neck|shaft|condyles?|trochlea)|(?:greater|lesser) trochanter)\b/g, parts: ['Femur'] },
  { re: /\b(tibial (?:plateau|shaft|tuberosity|spines?|plafond)|medial malleolus)\b/g, parts: ['Tibia'] },
  { re: /\b(fibular (?:head|neck|shaft)|lateral malleolus)\b/g, parts: ['Fibula'] },
  { re: /\b(humeral (?:head|neck|shaft)|(?:greater|lesser) tuberosity)\b/g, parts: ['Humerus'] },
  { re: /\b(acromion|glenoid|coracoid(?: process)?)\b/g, parts: ['Scapula'] },
  { re: /\b(radial (?:head|neck|shaft|styloid)|distal radial)\b/g, parts: ['Radius'] },
  { re: /\b(olecranon|ulnar (?:shaft|styloid))\b/g, parts: ['Ulna'] },
  { re: /\b(patellar? (?:cartilage|facets?)|kneecap)\b/g, parts: ['Patella'] },
  { re: /\b(talar dome)\b/g, parts: ['Talus'] },
  { re: /\b(dens|odontoid(?: process)?)\b/g, parts: ['Axis (C2)'] },
  // joints
  { re: /\bacl\b/g, parts: ['Anterior cruciate ligament'], only: KNEE },
  { re: /\bpcl\b/g, parts: ['Posterior cruciate ligament'], only: KNEE },
  { re: /\bcruciate ligaments\b/g, parts: ['Anterior cruciate ligament', 'Posterior cruciate ligament'], label: 'Cruciate ligaments' },
  { re: /\b(mcl|(?:medial|tibial) collateral ligament)\b/g, parts: ['Superficial part of tibial collateral ligament', 'Deep part of tibial collateral ligament'], label: 'Medial collateral ligament', only: KNEE },
  { re: /\b(lcl|lateral collateral ligament)\b/g, parts: ['Fibular collateral ligament'], only: KNEE },
  { re: /\bmenisc(?:i|us|al)\b/g, parts: ['Medial meniscus', 'Lateral meniscus'], label: 'Menisci' },
  { re: /\b(hoffa'?s? fat pad)\b/g, parts: ['Infrapatellar fat pad'] },
  { re: /\blabr(?:um|al)\b/g, parts: ['Acetabular labrum'], only: HIP },
  { re: /\blabr(?:um|al)\b/g, parts: ['Glenoid labrum'], only: SHOULDER },
  { re: /\bligamentum teres\b/g, parts: ['Ligament of head of femur'], only: HIP },
  { re: /\biliofemoral ligament\b/g, parts: /part of iliofemoral ligament$/, label: 'Iliofemoral ligament' },
  { re: /\bjoint capsule\b/g, parts: ['Articular capsule of hip joint'], only: HIP },
  { re: /\batfl\b/g, parts: ['Anterior talofibular ligament'] },
  { re: /\bptfl\b/g, parts: ['Posterior talofibular ligament'] },
  { re: /\bcfl\b/g, parts: ['Calcaneofibular ligament'] },
  { re: /\bdeltoid ligament\b/g, parts: ['Tibiocalcaneal ligament', 'Tibionavicular ligament', 'Posterior tibiotalar ligament'], label: 'Deltoid ligament of ankle' },
  { re: /\bsyndesmosis\b/g, parts: ['Anterior tibiofibular ligament', 'Posterior tibiofibular ligament'], label: 'Ankle syndesmosis', only: ANKLE },
  { re: /\b(tfcc|triangular fibrocartilage(?: complex)?)\b/g, parts: ['Articular disc of distal radio-ulnar joint'] },
  { re: /\bscapholunate(?: ligament)?\b/g, parts: ['Scapholunate interosseous ligament'], only: WRIST },
  { re: /\bligamentum flavum\b/g, parts: ['Ligamenta flava'] },
  // muscles and tendons
  { re: /\bachilles(?: tendon)?\b/g, parts: ['Calcaneal tendon'] },
  { re: /\bplantar fascia\b/g, parts: ['Plantar aponeurosis'] },
  { re: /\b(iliotibial band|itb)\b/g, parts: ['Iliotibial tract'] },
  // organs
  { re: /\b(heart|cardiac)\b/g, parts: /^(Left|Right) (atrium|ventricle)$/, label: 'Heart' },
  { re: /\b(aortic valve)\b/g, parts: /coronary leaflet$/, label: 'Aortic valve' },
  { re: /\b(tricuspid valve)\b/g, parts: /leaflet of right atrioventricular valve$/, label: 'Tricuspid valve' },
  { re: /\b(pulmonary valve)\b/g, parts: /leaflet of pulmonary valve$/, label: 'Pulmonary valve' },
  { re: /\blungs?\b/g, parts: /lobe of (right|left) lung$/, label: 'Lungs' },
  { re: /\bright lung\b/g, parts: /lobe of right lung$/, label: 'Right lung' },
  { re: /\bleft lung\b/g, parts: /lobe of left lung$/, label: 'Left lung' },
  { re: /\bright upper lobe\b/g, parts: ['Superior lobe of right lung'] },
  { re: /\b(?:right )?middle lobe\b/g, parts: ['Middle lobe of right lung'] },
  { re: /\bright lower lobe\b/g, parts: ['Inferior lobe of right lung'] },
  { re: /\bleft upper lobe\b/g, parts: ['Superior lobe of left lung'] },
  { re: /\bleft lower lobe\b/g, parts: ['Inferior lobe of left lung'] },
  { re: /\bpleural\b/g, parts: ['Pleura'] },
  { re: /\bhepatic\b/g, parts: ['Liver'] },
  { re: /\bgall ?bladder\b/g, parts: ['Gallbladder'] },
  { re: /\b(common bile duct|cbd)\b/g, parts: ['Bile duct'] },
  { re: /\bpancreatic\b/g, parts: ['Pancreas'] },
  { re: /\bsplenic\b/g, parts: ['Spleen'] },
  { re: /\brenal\b/g, parts: ['Kidney'] },
  { re: /\badrenals?(?: glands?)?\b/g, parts: ['Suprarenal gland'] },
  { re: /\bbladder\b/g, parts: ['Urinary bladder'] },
  { re: /\bprostatic\b/g, parts: ['Prostate'] },
  { re: /\bseminal vesicles?\b/g, parts: ['Seminal gland'] },
  { re: /\b(testes|testicles?|testicular)\b/g, parts: ['Testis'] },
  { re: /\bthyroid\b/g, parts: ['Thyroid gland'] },
  { re: /\b(pituitary(?: gland)?|hypophysis)\b/g, parts: ['Adenohypophysis', 'Neurohypophysis'], label: 'Pituitary gland' },
  { re: /\bthymus\b/g, parts: /lobe of thymus$/, label: 'Thymus' },
  { re: /\bgastric\b/g, parts: ['Stomach'] },
  { re: /\bappendix\b/g, parts: ['Vermiform appendix'] },
  { re: /\bcolon\b/g, parts: /^(Ascending|Transverse|Descending|Sigmoid) colon$/, label: 'Colon' },
  { re: /\boesophageal\b/g, parts: ['Oesophagus'] },
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "Scaphoid bone" -> "scaphoid", "Vertebra L4" -> "l4", "Intervertebral disc L4-L5" -> "disc l4-l5". */
function shortName(name: string): string {
  const vertebra = name.match(/^(?:Vertebra |Atlas \(|Axis \()([CTL]\d+)/);
  if (vertebra) return vertebra[1].toLowerCase();
  return name.toLowerCase().replace(/^intervertebral disc/, 'disc').replace(/\s*\(.*\)$/, '').replace(/ (muscle|bone)$/, '').replace(/s$/, '');
}

// T1 and T2 are vertebrae in a spine report but image types in every MRI report.
const MRI_WORDS = /weighted|signal|intens|sequence|images?\b|flair|stir|sagittal|axial|coronal|t[12]w/;
const SPINE_WORDS = /vertebra|spine|spinal|thoracic|disc|disk|level/;
const DISC_WORDS = /\b(disc|disk|bulg|protru|hernia|extru|nucleus|annul)/;

/** Spelling and older names, as the atlas writes them. Spine levels become "disc l4-l5". */
function normalise(sentence: string): string {
  const s = sentence
    .toLowerCase()
    .replace(/\bperone(al|us)\b/g, (_, end) => (end === 'al' ? 'fibular' : 'fibularis'))
    .replace(/\besophag/g, 'oesophag');
  const aboutDisc = DISC_WORDS.test(s);
  return s.replace(/\b([ctls])(\d{1,2})\s*[-–/]\s*([ctls]?)(\d{1,2})\b/g, (_, l1, n1, l2, n2) => {
    // "L5/1" means L5-S1
    const second = l2 || (l1 === 'l' && n1 === '5' ? 's' : l1);
    const bones = `${l1}${n1} ${second}${n2}`;
    const disc = `disc ${l1}${n1}-${second}${n2}`;
    const neighbours = second !== l1 || +n2 === +n1 + 1;
    return !neighbours ? bones : aboutDisc ? disc : `${disc} , ${bones}`;
  });
}

function sidesIn(text: string): Set<string> {
  return new Set(text.match(/\b(right|left|bilateral|both)\b/g) ?? []);
}

interface Term {
  re: RegExp;
  label: string;
  refs: PartRef[];
}

function buildTerms(index: Partial<Record<LayerId, LayerIndex>>, report: string): Term[] {
  const byName = new Map<string, PartRef[]>();
  for (const [layer, idx] of Object.entries(index) as [LayerId, LayerIndex][]) {
    idx.parts.forEach((p, pid) => byName.set(p.name, [...(byName.get(p.name) ?? []), { layer, pid }]));
  }
  const names = [...byName.keys()];
  const terms: Term[] = [];
  const add = (re: RegExp, label: string, members: string[]) => {
    const refs = members.flatMap((n) => byName.get(n) ?? []);
    if (refs.length) terms.push({ re, label, refs });
  };
  const word = (w: string) => new RegExp(`\\b${escape(w)}s?\\b`, 'g');
  for (const name of names) add(word(shortName(name)), name, [name]);
  for (const g of GROUPS) {
    for (const w of [g.name, ...g.aliases]) if (w.length > 4) add(word(w.toLowerCase()), g.name, g.members);
  }
  for (const a of ALIASES) {
    if (a.only && !a.only.test(report)) continue;
    const members = Array.isArray(a.parts) ? a.parts : names.filter((n) => (a.parts as RegExp).test(n));
    add(a.re, a.label ?? members[0], members);
  }
  return terms;
}

/** Find the atlas structures that a report names. Finds words only: it does not judge findings. */
export function findMentions(text: string, index: Partial<Record<LayerId, LayerIndex>>): Mention[] {
  if (!text.trim()) return [];
  const lower = text.toLowerCase();
  const terms = buildTerms(index, lower);
  const reportSides = sidesIn(lower);
  const found = new Map<string, Mention>();
  const sentences = text
    .replace(/\r/g, '')
    .replace(/\n(?=[a-z])/g, ' ') // a line that goes on is the same sentence
    .split(/\n+|(?<=[.;])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const sentence of sentences) {
    let s = normalise(sentence);
    const own = sidesIn(s);
    const sides = own.size ? own : reportSides;
    const side = sides.size === 1 && (sides.has('left') ? 'left' : sides.has('right') && 'right');
    if (MRI_WORDS.test(s) || !SPINE_WORDS.test(s)) s = s.replace(/\bt[12]\b(?!-)/g, '  ');

    // the longest name wins, so "femoral nerve" is not also read as a shorter name inside it
    const hits = terms.flatMap((term) => [...s.matchAll(term.re)].map((m) => ({ term, from: m.index, to: m.index + m[0].length })));
    hits.sort((a, b) => b.to - b.from - (a.to - a.from));
    const taken: typeof hits = [];
    for (const h of hits) {
      // the same words may name two things in the same place only if both are equally long
      if (!taken.some((t) => h.from < t.to && t.from < h.to && !(h.from === t.from && h.to === t.to))) taken.push(h);
    }
    taken.sort((a, b) => a.from - b.from);

    for (const { term } of taken) {
      const refs = side
        ? term.refs.filter((r) => [null, side].includes(index[r.layer]!.parts[r.pid].side))
        : term.refs;
      const label = side && refs.length < term.refs.length ? `${term.label} (${side})` : term.label;
      if (refs.length && !found.has(label)) found.set(label, { label, refs, sentence });
    }
  }
  return [...found.values()];
}
