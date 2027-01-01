import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { findMentions } from '../src/report.ts';

const index = Object.fromEntries(
  ['skeleton', 'muscles', 'nerves'].map((l) => [
    l,
    JSON.parse(readFileSync(new URL(`../public/data/${l}.json`, import.meta.url), 'utf8')),
  ]),
);
const labels = (text) => findMentions(text, index).map((m) => m.label).sort();

test('vertebra pairs name both levels', () => {
  assert.deepEqual(labels('Disc bulge at L4/5 and L5-S1.'), ['Vertebra L4', 'Vertebra L5']);
});
test('T1 and T2 image types are not vertebrae', () => {
  assert.deepEqual(labels('Sagittal T1 and T2 weighted images. T2 hyperintense focus.'), []);
  assert.deepEqual(labels('Wedge fracture of the T2 vertebra.'), ['Vertebra T2']);
});
test('uses the side in the sentence, then the side of the report', () => {
  const text = 'MRI RIGHT SHOULDER\nFull thickness tear of the supraspinatus\ntendon. The humeral head is normal.';
  assert.deepEqual(labels(text), ['Humerus (right)', 'Supraspinatus muscle (right)']);
  assert.deepEqual(labels('The left femur is intact. Right tibia fracture.'), ['Femur (left)', 'Tibia (right)']);
});
test('no side means both sides; groups are found', () => {
  const [m] = findMentions('The rotator cuff is intact.', index);
  assert.equal(m.label, 'Rotator cuff');
  assert.equal(m.refs.length, 8);
});
test('older peroneal names are understood', () => {
  assert.deepEqual(labels('Common peroneal nerve and peroneus longus are normal.'), [
    'Common fibular nerve',
    'Fibularis longus muscle',
  ]);
});
test('a nerve is not also read as the bone in its name', () => {
  assert.deepEqual(labels('Normal femoral nerve.'), ['Femoral nerve']);
});
