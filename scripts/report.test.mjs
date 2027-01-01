import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { findMentions } from '../src/report.ts';

const index = Object.fromEntries(
  ['skeleton', 'joints', 'muscles', 'nerves', 'organs'].map((l) => [
    l,
    JSON.parse(readFileSync(new URL(`../public/data/${l}.json`, import.meta.url), 'utf8')),
  ]),
);
const labels = (text) => findMentions(text, index).map((m) => m.label).sort();

test('spine levels: a disc finding names the disc, others name the bones too', () => {
  assert.deepEqual(labels('Disc bulge at L4/5 and L5-S1.'), ['Intervertebral disc L4-L5', 'Intervertebral disc L5-S1']);
  assert.deepEqual(labels('Degenerative change at C5-C6.'), ['Intervertebral disc C5-C6', 'Vertebra C5', 'Vertebra C6']);
  assert.deepEqual(labels('Normal height of L1-L4.'), ['Vertebra L1', 'Vertebra L4']);
});
test('knee ligaments and menisci, by everyday names', () => {
  assert.deepEqual(labels('MRI LEFT KNEE. Complete ACL tear. Tear of the medial meniscus. MCL and PCL intact.'), [
    'Anterior cruciate ligament (left)',
    'Medial collateral ligament (left)',
    'Medial meniscus (left)',
    'Posterior cruciate ligament (left)',
  ]);
});
test('the labrum depends on the joint', () => {
  assert.deepEqual(labels('Right hip: labral tear. Prominent AIIS.'), ['Acetabular labrum (right)', 'Hip bone (right)']);
  assert.deepEqual(labels('Left shoulder: labral tear.'), ['Glenoid labrum (left)']);
});
test('a deltoid ligament is not the deltoid muscle', () => {
  assert.deepEqual(labels('Ankle: deltoid ligament intact.'), ['Deltoid ligament of ankle']);
});
test('organs', () => {
  assert.deepEqual(labels('The liver, gall bladder, spleen and urinary bladder are normal. Left renal cyst.'), [
    'Gallbladder', 'Kidney (left)', 'Liver', 'Spleen', 'Urinary bladder',
  ]);
  assert.deepEqual(labels('Nodule in the right upper lobe. Left lung is clear.'), ['Left lung', 'Superior lobe of right lung']);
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
