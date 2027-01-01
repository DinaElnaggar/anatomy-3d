import { GROUPS } from './groups.ts';
import type { LayerId, LayerIndex, PartRef } from './types';

/** A structure named in a report, with the sentence that names it. */
export interface Mention {
  label: string;
  refs: PartRef[];
  sentence: string;
}

/** Words reports use for structures the atlas lists under another name. */
const ALIASES: [RegExp, string][] = [
  [/\b(ilium|iliac (?:bone|crest|wing)|ischium|ischial tuberosity|pubis|pubic (?:bone|ramus|rami)|acetabulum|acetabular)\b/g, 'Hip bone'],
  [/\b(femoral (?:head|neck|shaft|condyles?|trochlea)|(?:greater|lesser) trochanter)\b/g, 'Femur'],
  [/\b(tibial (?:plateau|shaft|tuberosity|spines?|plafond)|medial malleolus)\b/g, 'Tibia'],
  [/\b(fibular (?:head|neck|shaft)|lateral malleolus)\b/g, 'Fibula'],
  [/\b(humeral (?:head|neck|shaft)|(?:greater|lesser) tuberosity)\b/g, 'Humerus'],
  [/\b(acromion|glenoid|coracoid(?: process)?)\b/g, 'Scapula'],
  [/\b(radial (?:head|neck|shaft|styloid)|distal radial)\b/g, 'Radius'],
  [/\b(olecranon|ulnar (?:shaft|styloid))\b/g, 'Ulna'],
  [/\b(patellar? (?:cartilage|facets?)|kneecap)\b/g, 'Patella'],
  [/\b(achilles(?: tendon)?)\b/g, 'Calcaneal tendon'],
  [/\b(talar dome)\b/g, 'Talus'],
  [/\b(dens|odontoid(?: process)?)\b/g, 'Axis (C2)'],
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "Scaphoid bone" -> "scaphoid", "Vertebra L4" -> "l4", "Axis (C2)" -> "c2". */
function shortName(name: string): string {
  const vertebra = name.match(/^(?:Vertebra |Atlas \(|Axis \()([CTL]\d+)/);
  if (vertebra) return vertebra[1].toLowerCase();
  return name.toLowerCase().replace(/\s*\(.*\)$/, '').replace(/ (muscle|bone)$/, '');
}

// T1 and T2 are vertebrae in a spine report but image types in every MRI report.
const MRI_WORDS = /weighted|signal|intens|sequence|images?\b|flair|stir|sagittal|axial|coronal|t[12]w/;
const SPINE_WORDS = /vertebra|spine|spinal|thoracic|disc|disk|level/;

function sidesIn(text: string): Set<string> {
  return new Set(text.match(/\b(right|left|bilateral|both)\b/g) ?? []);
}

/** Find the atlas structures that a report names. Finds words only: it does not judge findings. */
export function findMentions(text: string, index: Partial<Record<LayerId, LayerIndex>>): Mention[] {
  const byName = new Map<string, PartRef[]>();
  for (const [layer, idx] of Object.entries(index) as [LayerId, LayerIndex][]) {
    idx.parts.forEach((p, pid) => byName.set(p.name, [...(byName.get(p.name) ?? []), { layer, pid }]));
  }

  const terms: { re: RegExp; len: number; label: string; refs: PartRef[] }[] = [];
  const add = (label: string, words: string, names: string[]) => {
    const refs = names.flatMap((n) => byName.get(n) ?? []);
    if (refs.length) terms.push({ re: new RegExp(`\\b${escape(words)}s?\\b`, 'g'), len: words.length, label, refs });
  };
  for (const name of byName.keys()) add(name, shortName(name), [name]);
  for (const g of GROUPS) {
    for (const w of [g.name, ...g.aliases]) if (w.length > 4) add(g.name, w.toLowerCase(), g.members);
  }
  // longest first, so "sacral nerve" is not also read as a shorter name inside it
  terms.sort((a, b) => b.len - a.len);
  for (const [re, name] of ALIASES) {
    const refs = byName.get(name);
    if (refs) terms.unshift({ re, len: 0, label: name, refs });
  }

  const found = new Map<string, Mention>();
  const reportSides = sidesIn(text.toLowerCase());
  const sentences = text
    .replace(/\r/g, '')
    .replace(/\n(?=[a-z])/g, ' ') // a line that goes on is the same sentence
    .split(/\n+|(?<=[.;])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const sentence of sentences) {
    // "L4/5" and "L4-5" name both L4 and L5
    let rest = sentence
      .toLowerCase()
      .replace(/\bperone(al|us)\b/g, (_, end) => (end === 'al' ? 'fibular' : 'fibularis'))
     .replace(/\b([ctl])(\d{1,2})\s*[-–/]\s*(\d{1,2})\b/g, '$1$2 $1$3');
    const own = sidesIn(rest);
    const sides = own.size ? own : reportSides;
    const side = sides.size === 1 && (sides.has('left') ? 'left' : sides.has('right') && 'right');
    if (MRI_WORDS.test(rest) || !SPINE_WORDS.test(rest)) rest = rest.replace(/\bt[12]\b/g, ' ');
    for (const t of terms) {
      const next = rest.replace(t.re, ' | ');
      if (next === rest) continue;
      rest = next;
      const refs = side
        ? t.refs.filter((r) => [null, side].includes(index[r.layer]!.parts[r.pid].side))
        : t.refs;
      const label = side && refs.length < t.refs.length ? `${t.label} (${side})` : t.label;
      if (refs.length && !found.has(label)) found.set(label, { label, refs, sentence });
    }
  }
  return [...found.values()];
}
