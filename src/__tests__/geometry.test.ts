import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_GESTURE_CONFIG } from '../gestures/gestureConfig';
import { extractHandFeatures } from '../vision/featureExtraction';
import {
  angleBetweenVectorsDeg,
  calculateJointAngleDeg,
  computePalmScale,
  distance3D,
  normalizeVector,
  transformToPalmRelativeCoordinates,
} from '../vision/geometry';
import { createSyntheticOpenPalm } from './syntheticLandmarks';

test('calculateJointAngleDeg computes exact 180°, 90°, and 0° angles', () => {
  const straight = calculateJointAngleDeg(
    { x: 0, y: 0, z: 0 },
    { x: 1, y: 0, z: 0 },
    { x: 2, y: 0, z: 0 }
  );
  assert.ok(straight !== null);
  assert.ok(Math.abs(straight - 180) < 1e-6);

  const right = calculateJointAngleDeg(
    { x: 0, y: 1, z: 0 },
    { x: 0, y: 0, z: 0 },
    { x: 1, y: 0, z: 0 }
  );
  assert.ok(right !== null);
  assert.ok(Math.abs(right - 90) < 1e-6);

  const folded = calculateJointAngleDeg(
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
    { x: 2, y: 0, z: 0 }
  );
  assert.ok(folded !== null);
  assert.ok(Math.abs(folded - 0) < 1e-6);
});

test('geometry utilities guard against degenerate vectors and invalid coordinates', () => {
  assert.equal(normalizeVector({ x: 0, y: 0, z: 0 }), null);
  assert.equal(
    angleBetweenVectorsDeg({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }),
    null
  );
  assert.equal(
    calculateJointAngleDeg(
      { x: Number.NaN, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 }
    ),
    null
  );
  assert.equal(computePalmScale([]), null);
});

test('distance normalization and palm-relative transform are invariant to uniform scaling', () => {
  const baseHand = createSyntheticOpenPalm();
  const scaledHand = baseHand.map((pt) => ({
    ...pt,
    x: pt.x * 2.5,
    y: pt.y * 2.5,
    z: pt.z * 2.5,
  }));

  const baseScale = computePalmScale(baseHand)!;
  const scaledScale = computePalmScale(scaledHand)!;

  assert.ok(Math.abs(scaledScale / baseScale - 2.5) < 1e-6);

  const baseNormalizedTipDist =
    distance3D(baseHand[4], baseHand[8]) / baseScale;
  const scaledNormalizedTipDist =
    distance3D(scaledHand[4], scaledHand[8]) / scaledScale;

  assert.ok(Math.abs(baseNormalizedTipDist - scaledNormalizedTipDist) < 1e-6);

  const relBase = transformToPalmRelativeCoordinates(baseHand, baseScale);
  const relScaled = transformToPalmRelativeCoordinates(scaledHand, scaledScale);
  assert.equal(relBase.length, 21);
  assert.ok(Math.abs(relBase[8].y - relScaled[8].y) < 1e-5);
});

test('extractHandFeatures safely handles invalid/missing/NaN landmarks', () => {
  const broken = createSyntheticOpenPalm().slice(0, 15);
  const resShort = extractHandFeatures(
    broken,
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(resShort.valid, false);
  assert.equal(resShort.extendedFingerCount, 0);

  const nanHand = createSyntheticOpenPalm();
  nanHand[8] = { x: Number.NaN, y: 0.2, z: 0, visibility: 1 };
  const resNaN = extractHandFeatures(
    nanHand,
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(resNaN.valid, false);
});
