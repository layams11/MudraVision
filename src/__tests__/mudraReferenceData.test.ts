import assert from 'node:assert/strict';
import test from 'node:test';
import { ASAMYUTA_MUDRAS } from '../mudras/asamyutaCatalog';
import {
  ALL_MUDRA_REFERENCES,
  ASAMYUTA_REFERENCES,
  findMudraReferenceById,
  SAMYUTA_REFERENCES,
} from '../mudras/mudraReferenceData';

test('Reference archive covers all 18 Asamyuta and 12 Samyuta mudras with unique IDs', () => {
  assert.equal(ASAMYUTA_REFERENCES.length, ASAMYUTA_MUDRAS.length);
  assert.equal(ASAMYUTA_REFERENCES.length, 18);
  assert.equal(SAMYUTA_REFERENCES.length, 12);
  assert.equal(ALL_MUDRA_REFERENCES.length, 30);

  const ids = new Set(ALL_MUDRA_REFERENCES.map((entry) => entry.id));
  assert.equal(ids.size, 30);
});

test('Every reference entry includes complete shloka verses and numbered anatomical breakdowns', () => {
  for (const entry of ALL_MUDRA_REFERENCES) {
    assert.ok(entry.shloka.devanagari.trim().length > 10, `${entry.id} missing devanagari`);
    assert.ok(entry.shloka.transliteration.trim().length > 10, `${entry.id} missing transliteration`);
    assert.ok(entry.shloka.translation.trim().length > 15, `${entry.id} missing translation`);
    assert.ok(entry.shloka.source.includes('Abhinaya Darpana'), `${entry.id} missing source`);
    assert.ok(entry.anatomicalSteps.length >= 3, `${entry.id} needs at least 3 steps`);

    entry.anatomicalSteps.forEach((step, idx) => {
      assert.equal(step.step, idx + 1, `${entry.id} step numbering mismatch`);
      assert.ok(step.region.trim().length > 0);
      assert.ok(step.instruction.trim().length > 15);
      assert.ok(step.jointCue.trim().length > 0);
    });
  }
});

test('Live-supported flags and lookup helper stay consistent with Asamyuta catalog', () => {
  const liveCount = ASAMYUTA_REFERENCES.filter(
    (entry) => entry.supportedInLiveClassifier
  ).length;
  assert.equal(liveCount, 6);

  const pataka = findMudraReferenceById('pataka');
  assert.ok(pataka);
  assert.equal(pataka.classification, 'asamyuta');

  const anjali = findMudraReferenceById('anjali');
  assert.ok(anjali);
  assert.equal(anjali.classification, 'samyuta');
  assert.equal(anjali.leftHandBase, 'Pataka');
  assert.equal(anjali.rightHandBase, 'Pataka');

  assert.equal(findMudraReferenceById('nonexistent'), undefined);
});
