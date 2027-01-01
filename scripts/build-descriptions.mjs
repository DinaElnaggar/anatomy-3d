// Matches every part in public/data/<layer>.json to a Z-Anatomy description
// (text from Wikipedia, CC BY-SA) and writes one small JSON file per
// structure into public/desc/, split into sections.
//
// Usage:
//   node scripts/build-descriptions.mjs <path-to-Z-Anatomy/Resources/Descriptions/OriginalDescriptions>

import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.argv[2];
if (!SRC) {
  console.error('Usage: node scripts/build-descriptions.mjs <OriginalDescriptions folder>');
  process.exit(1);
}
const OUT = join(ROOT, 'public/desc');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

// Sections that are not useful for a human-anatomy atlas.
const DROP = /^(other (species|animals)|in (other )?animals|animals|see also|references|external links|gallery|additional images|further reading|notes|in art|culture|in culture|society and culture|other mammals|evolution|comparative anatomy)$/i;

// Readable names for a few cortical labels that come from the Destrieux atlas.
const NAME_FIX = {
  'Lat_Fis-post': 'Posterior ramus of lateral sulcus',
  'Lat_Fis-ant-Vertical': 'Ascending ramus of lateral sulcus',
  'Lat_Fis-ant-Horizont': 'Anterior ramus of lateral sulcus',
  'Sulcus interm_prim-Jensen': 'Intermediate sulcus of Jensen',
};

const norm = (s) => s.toLowerCase().replace(/[()*]/g, '').replace(/\s+/g, ' ').trim();
export const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const files = new Map();
for (const f of readdirSync(SRC)) if (f.endsWith('.txt')) files.set(norm(f.slice(0, -4)), f);

function parse(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  let source = null;
  const body = [];
  for (const l of lines) {
    const t = l.trim();
    if (/^https?:\/\/\S+$/.test(t)) source = t;
    else body.push(l);
  }
  const sections = [{ h: null, level: 1, paras: [] }];
  let title = null;
  let para = [];
  const flush = () => {
    const p = para
      .join(' ')
      .replace(/\s+/g, ' ')
      .replace(/:\s*\d+(–\d+)?\s*$/, '')
      // leftovers of removed pronunciation guides: "(, pl. x)" "( )"
      .replace(/\(\s*[,;]\s*/g, '(')
      .replace(/\(\s*\)\s*/g, '')
      .replace(/\s+([,.;:)])/g, '$1')
      .trim();
    if (p) sections[sections.length - 1].paras.push(p);
    para = [];
  };
  for (const raw of body) {
    const l = raw.trim();
    const h = l.match(/^(={2,4})\s*(.*?)\s*\1$/);
    if (h) {
      flush();
      sections.push({ h: h[2], level: h[1].length, paras: [] });
      continue;
    }
    if (!title && l && l === l.toUpperCase() && /[A-Z]/.test(l)) {
      title = l;
      continue;
    }
    if (!l) {
      flush();
      continue;
    }
    para.push(l);
  }
  flush();

  // drop unwanted sections (and their subsections)
  const out = [];
  let dropLevel = 0;
  for (const s of sections) {
    if (dropLevel && s.level > dropLevel) continue;
    dropLevel = 0;
    if (s.h && DROP.test(s.h)) {
      dropLevel = s.level;
      continue;
    }
    if (s.paras.length || s.h) out.push(s);
  }
  // remove headings with no content and no content below them
  const cleaned = out.filter((s, i) => s.paras.length || (out[i + 1] && out[i + 1].level > s.level && (out[i + 1].paras.length || true)));
  return {
    source,
    intro: cleaned[0]?.h === null ? cleaned[0].paras : [],
    sections: cleaned.filter((s) => s.h !== null).map((s) => ({ h: s.h, l: s.level, p: s.paras })),
  };
}

let total = 0;
let matched = 0;
const written = new Set();
for (const layer of ['skeleton', 'muscles', 'nerves', 'joints', 'organs']) {
  const file = join(ROOT, 'public/data', `${layer}.json`);
  const data = JSON.parse(readFileSync(file, 'utf8'));
  let lm = 0;
  for (const p of data.parts) {
    total++;
    const original = p.name;
    p.name = (NAME_FIX[original] ?? original).replace(/^\((.*)\)$/, '$1').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
    delete p.desc;
    delete p.descOf;

    // 1) exact match, 2) name without a trailing "(...)", 3) the tail after
    // " of " (e.g. "Humeral head of flexor carpi
    // ulnaris" -> "Flexor carpi ulnaris"), 4) the nearest named group. 3-4 are marked as "descOf".
    const candidates = [[original, false], [p.name, false], [p.name.replace(/\s*\(.*\)\s*$/, ''), false]];
    const ofParts = p.name.split(/ of /i);
    for (let i = 1; i < ofParts.length; i++) candidates.push([ofParts.slice(i).join(' of '), true]);
    for (const g of p.groups ?? []) candidates.push([g, true]);
    let f = null;
    let via = null;
    for (const [c, related] of candidates) {
      const hit = files.get(norm(c));
      if (hit) {
        f = hit;
        via = related && norm(c) !== norm(p.name) ? hit.slice(0, -4).replace(/^\((.*)\)$/, '$1') : null;
        break;
      }
    }
    if (!f) continue;
    const s = slug(f.slice(0, -4));
    if (!written.has(s)) {
      const parsed = parse(readFileSync(join(SRC, f), 'utf8'));
      if (!parsed.intro.length && !parsed.sections.length) continue;
      writeFileSync(join(OUT, `${s}.json`), JSON.stringify(parsed));
      written.add(s);
    }
    p.desc = s;
    if (via) p.descOf = via;
    matched++;
    lm++;
  }
  writeFileSync(file, JSON.stringify(data));
  console.log(`[${layer}] ${lm}/${data.parts.length} parts have a description`);
}
// Articles used by the muscle groups in src/groups.ts (no single part has them).
const EXTRA = ['Iliopsoas muscle', 'Deep gluteal muscles', 'Rotator cuff muscle', 'Biceps brachii muscle', 'Deltoid muscle'];
for (const name of EXTRA) {
  const f = files.get(norm(name));
  if (!f) {
    console.warn(`missing extra description: ${name}`);
    continue;
  }
  const s = slug(f.slice(0, -4));
  if (written.has(s)) continue;
  writeFileSync(join(OUT, `${s}.json`), JSON.stringify(parse(readFileSync(join(SRC, f), 'utf8'))));
  written.add(s);
}
console.log(`total ${matched}/${total}, ${written.size} description files`);
