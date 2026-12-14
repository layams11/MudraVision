import assert from 'node:assert/strict';
import test from 'node:test';
import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { DEFAULT_GESTURE_CONFIG } from '../gestures/gestureConfig';
import { GestureEngine } from '../gestures/gestureEngine';
import {
  ASAMYUTA_MUDRAS,
  LIVE_SUPPORTED_MUDRAS,
  type LiveSupportedMudraId,
} from '../mudras/asamyutaCatalog';
import { defaultMudraClassifier } from '../mudras/mudraClassifier';
import { extractHandFeatures } from '../vision/featureExtraction';
import { MultiHandLandmarkSmoother } from '../vision/landmarkSmoother';
import {
  computeDisplayedVideoRect,
  projectNormalizedLandmarkToStage,
} from '../vision/videoFraming';
import {
  createSyntheticClosedFist,
  createSyntheticOpenPalm,
  createSyntheticPinchWithTipGap,
  createSyntheticPointingUp,
  createSyntheticThumbsDown,
  createSyntheticThumbsUp,
  createSyntheticVictorySign,
} from './syntheticLandmarks';

function extendFinger(
  hand: NormalizedLandmark[],
  mcpIdx: number,
  tipX: number,
  tipYOffset: number
): void {
  const mcp = hand[mcpIdx];
  hand[mcpIdx + 1] = {
    x: mcp.x + (tipX - mcp.x) * 0.36,
    y: mcp.y + tipYOffset * 0.36,
    z: 0,
    visibility: 1,
  };
  hand[mcpIdx + 2] = {
    x: mcp.x + (tipX - mcp.x) * 0.68,
    y: mcp.y + tipYOffset * 0.68,
    z: 0,
    visibility: 1,
  };
  hand[mcpIdx + 3] = {
    x: tipX,
    y: mcp.y + tipYOffset,
    z: 0,
    visibility: 1,
  };
}

function tuckThumbInward(hand: NormalizedLandmark[]): void {
  const wrist = hand[0];
  hand[1] = { x: wrist.x - 0.04, y: wrist.y - 0.04, z: -0.01, visibility: 1 };
  hand[2] = { x: wrist.x - 0.055, y: wrist.y - 0.09, z: -0.015, visibility: 1 };
  hand[3] = { x: wrist.x - 0.04, y: wrist.y - 0.135, z: -0.02, visibility: 1 };
  hand[4] = { x: wrist.x - 0.015, y: wrist.y - 0.155, z: -0.025, visibility: 1 };
}

function createJoinedFourFingersBase(): NormalizedLandmark[] {
  const hand = createSyntheticClosedFist();
  extendFinger(hand, 5, 0.46, -0.19);
  extendFinger(hand, 9, 0.495, -0.21);
  extendFinger(hand, 13, 0.53, -0.195);
  extendFinger(hand, 17, 0.562, -0.165);
  return hand;
}

function rotateLandmarks2D(
  landmarks: NormalizedLandmark[],
  angleDeg: number
): NormalizedLandmark[] {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = landmarks[0].x;
  const cy = landmarks[0].y;
  return landmarks.map((lm) => {
    const dx = lm.x - cx;
    const dy = lm.y - cy;
    return {
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos,
      z: lm.z,
      visibility: lm.visibility,
    };
  });
}

function curlFingerDown(hand: NormalizedLandmark[], mcpIdx: number): void {
  const mcp = hand[mcpIdx];
  const wrist = hand[0];
  hand[mcpIdx + 1] = { x: mcp.x, y: mcp.y - 0.03, z: -0.04, visibility: 1 };
  hand[mcpIdx + 2] = {
    x: (mcp.x + wrist.x) / 2,
    y: mcp.y + 0.04,
    z: -0.05,
    visibility: 1,
  };
  hand[mcpIdx + 3] = {
    x: wrist.x + (mcp.x - wrist.x) * 0.4,
    y: wrist.y - 0.04,
    z: -0.03,
    visibility: 1,
  };
}

function mirrorLandmarksX(hand: NormalizedLandmark[]): NormalizedLandmark[] {
  return hand.map((lm) => ({ ...lm, x: 1 - lm.x }));
}

function createCoreMudraFixture(id: LiveSupportedMudraId): NormalizedLandmark[] {
  switch (id) {
    case 'pataka': {
      const h = createJoinedFourFingersBase();
      tuckThumbInward(h);
      return h;
    }
    case 'tripataka': {
      const h = createJoinedFourFingersBase();
      tuckThumbInward(h);
      curlFingerDown(h, 13);
      return h;
    }
    case 'ardhapataka': {
      const h = createJoinedFourFingersBase();
      tuckThumbInward(h);
      curlFingerDown(h, 13);
      curlFingerDown(h, 17);
      return h;
    }
    case 'mushti':
      return createSyntheticClosedFist();
    case 'shikhara':
      return createSyntheticThumbsUp();
    case 'suchi':
      return createSyntheticPointingUp();
  }
}

test('Catalog supports all 6 core mudras while keeping remaining 12 mudras disabled', () => {
  assert.equal(ASAMYUTA_MUDRAS.length, 18);
  assert.equal(LIVE_SUPPORTED_MUDRAS.length, 6);
  assert.deepEqual(
    LIVE_SUPPORTED_MUDRAS.map((m) => m.id),
    ['pataka', 'tripataka', 'ardhapataka', 'mushti', 'shikhara', 'suchi']
  );
});

test('RuleBasedMudraClassifier recognizes all 6 supported mudras on both Left and Right hands with zero fake confidence', () => {
  assert.equal(defaultMudraClassifier.supportsCalibratedConfidence, false);

  for (const mudra of LIVE_SUPPORTED_MUDRAS) {
    for (const handedness of ['Right', 'Left'] as const) {
      const base = createCoreMudraFixture(mudra.id);
      const landmarks = handedness === 'Left' ? mirrorLandmarksX(base) : base;
      const features = extractHandFeatures(
        landmarks,
        undefined,
        handedness,
        DEFAULT_GESTURE_CONFIG
      );
      const result = defaultMudraClassifier.classify(
        features,
        DEFAULT_GESTURE_CONFIG
      );

      assert.equal(
        result.mudraId,
        mudra.id,
        `Expected ${mudra.id} (${handedness}), got ${result.mudraId} (${result.reason})`
      );
      assert.equal(result.isSupported, true);
      assert.equal(result.modelConfidence, null);
      assert.equal(result.candidates.length, 6);
    }
  }
});

test('Weighted matcher handles real-world variations (Pataka thumb alongside index, occluded fist DIP, tilted Suchi)', () => {
  // 1. Real-world Pataka: straight thumb held neatly beside radial palm edge + slight pinky bend
  const realisticPataka = createJoinedFourFingersBase();
  const w = realisticPataka[0];
  realisticPataka[1] = { x: w.x - 0.045, y: w.y - 0.045, z: -0.01, visibility: 1 };
  realisticPataka[2] = { x: w.x - 0.065, y: w.y - 0.10, z: -0.01, visibility: 1 };
  realisticPataka[3] = { x: w.x - 0.068, y: w.y - 0.155, z: -0.01, visibility: 1 };
  realisticPataka[4] = { x: w.x - 0.066, y: w.y - 0.205, z: -0.01, visibility: 1 };
  // Slight natural curve on pinky
  realisticPataka[19] = { x: 0.585, y: 0.43, z: -0.015, visibility: 1 };
  realisticPataka[20] = { x: 0.578, y: 0.39, z: -0.025, visibility: 1 };

  const patakaResult = defaultMudraClassifier.classify(
    extractHandFeatures(realisticPataka, undefined, 'Left', DEFAULT_GESTURE_CONFIG),
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(
    patakaResult.mudraId,
    'pataka',
    `Expected realistic Pataka, got ${patakaResult.mudraId}: ${patakaResult.reason}`
  );

  // 2. Real-world Mushti: fingertips tucked into mid-palm with slightly straighter occluded DIP
  const realisticMushti = createSyntheticClosedFist();
  realisticMushti[7] = { x: 0.455, y: 0.58, z: -0.04, visibility: 1 };
  realisticMushti[8] = { x: 0.46, y: 0.605, z: -0.03, visibility: 1 };
  const mushtiResult = defaultMudraClassifier.classify(
    extractHandFeatures(realisticMushti, undefined, 'Right', DEFAULT_GESTURE_CONFIG),
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(
    mushtiResult.mudraId,
    'mushti',
    `Expected realistic Mushti, got ${mushtiResult.mudraId}: ${mushtiResult.reason}`
  );

  // 3. Tilted Suchi under 45-deg wrist rotation
  const tiltedSuchi = rotateLandmarks2D(createCoreMudraFixture('suchi'), 45);
  const suchiResult = defaultMudraClassifier.classify(
    extractHandFeatures(tiltedSuchi, undefined, 'Left', DEFAULT_GESTURE_CONFIG),
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(
    suchiResult.mudraId,
    'suchi',
    `Expected tilted Suchi, got ${suchiResult.mudraId}: ${suchiResult.reason}`
  );

  // 4. Realistic Tripataka: Ring finger bent forward ~115° (not fully tucked to wrist)
  const partialTripataka = createJoinedFourFingersBase();
  tuckThumbInward(partialTripataka);
  partialTripataka[14] = { x: 0.545, y: 0.50, z: -0.025, visibility: 1 };
  partialTripataka[15] = { x: 0.545, y: 0.52, z: -0.068, visibility: 1 };
  partialTripataka[16] = { x: 0.545, y: 0.555, z: -0.105, visibility: 1 };
  const partialTriResult = defaultMudraClassifier.classify(
    extractHandFeatures(partialTripataka, undefined, 'Right', DEFAULT_GESTURE_CONFIG),
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(
    partialTriResult.mudraId,
    'tripataka',
    `Expected partial-bend Tripataka, got ${partialTriResult.mudraId}: ${partialTriResult.reason}`
  );

  // 5. Realistic Ardhapataka: Both Ring & Pinky bent forward ~115° while Index & Middle remain together
  const partialArdha = createJoinedFourFingersBase();
  tuckThumbInward(partialArdha);
  partialArdha[14] = { x: 0.545, y: 0.50, z: -0.025, visibility: 1 };
  partialArdha[15] = { x: 0.545, y: 0.52, z: -0.068, visibility: 1 };
  partialArdha[16] = { x: 0.545, y: 0.555, z: -0.105, visibility: 1 };
  partialArdha[18] = { x: 0.585, y: 0.52, z: -0.025, visibility: 1 };
  partialArdha[19] = { x: 0.585, y: 0.54, z: -0.062, visibility: 1 };
  partialArdha[20] = { x: 0.585, y: 0.57, z: -0.095, visibility: 1 };
  const partialArdhaResult = defaultMudraClassifier.classify(
    extractHandFeatures(partialArdha, undefined, 'Right', DEFAULT_GESTURE_CONFIG),
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(
    partialArdhaResult.mudraId,
    'ardhapataka',
    `Expected partial-bend Ardhapataka, got ${partialArdhaResult.mudraId}: ${partialArdhaResult.reason}`
  );
});

test('Classifier rejects invalid/NaN features and preserves top-3 closest-candidate trace on Unknown Mudra', () => {
  const emptyFeatures = extractHandFeatures(
    [],
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG
  );
  const invalidResult = defaultMudraClassifier.classify(
    emptyFeatures,
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(invalidResult.mudraId, 'unknown');
  assert.equal(invalidResult.candidates.length, 0);

  // Inject NaN into an otherwise valid feature object
  const validFeatures = extractHandFeatures(
    createCoreMudraFixture('pataka'),
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG
  );
  validFeatures.fingers.index.extensionRatio = Number.NaN;
  const nanResult = defaultMudraClassifier.classify(
    validFeatures,
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(nanResult.mudraId, 'unknown');
  assert.match(nanResult.reason, /NaN/i);

  // Unsupported V-spread (Victory / Kartarimukha) must reject as Unknown Mudra with top-3 candidates populated
  const spreadVictoryFeatures = extractHandFeatures(
    createSyntheticVictorySign(),
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG
  );
  const victoryResult = defaultMudraClassifier.classify(
    spreadVictoryFeatures,
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(victoryResult.mudraId, 'unknown');
  assert.equal(victoryResult.candidates.length, 6);
  assert.ok(victoryResult.candidates[0].rejectionReasons.length > 0);

  // Tilted Shikhara under 55-deg wrist tilt remains Shikhara (and does not conflict with Mushti)
  const tiltedShikhara = rotateLandmarks2D(createCoreMudraFixture('shikhara'), 55);
  const tiltedShikharaResult = defaultMudraClassifier.classify(
    extractHandFeatures(tiltedShikhara, undefined, 'Left', DEFAULT_GESTURE_CONFIG),
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(tiltedShikharaResult.mudraId, 'shikhara');

  // Thumbs down must reject as Unknown Mudra (not Shikhara or Mushti)
  const thumbsDownFeatures = extractHandFeatures(
    createSyntheticThumbsDown(),
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(
    defaultMudraClassifier.classify(thumbsDownFeatures, DEFAULT_GESTURE_CONFIG)
      .mudraId,
    'unknown'
  );

  // Pinching Hamsasya must reject as Unknown Mudra
  const pinchFeatures = extractHandFeatures(
    createSyntheticPinchWithTipGap(0.2),
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(
    defaultMudraClassifier.classify(pinchFeatures, DEFAULT_GESTURE_CONFIG)
      .mudraId,
    'unknown'
  );
});

test('GestureEngine stabilizes core mudra predictions and smooths landmark jitter', () => {
  const engine = new GestureEngine();
  const config = {
    ...DEFAULT_GESTURE_CONFIG,
    smoothingWindowMs: 180,
    stabilizationDurationMs: 160,
  };
  const pataka = createCoreMudraFixture('pataka');

  for (let i = 0; i < 6; i++) {
    const out = engine.processFrame(
      [
        {
          handIndex: 0,
          handedness: 'Left',
          confidence: 0.99,
          landmarks: pataka,
          worldLandmarks: [],
        },
      ],
      1000 + i * 45,
      config,
      { smoothLandmarks: true }
    );

    if (i === 5) {
      assert.equal(out.trackedHands[0].stableMudraId, 'pataka');
      assert.equal(out.trackedHands[0].stableMudraName, 'Pataka');
      assert.equal(out.trackedHands[0].smoothedLandmarks.length, 21);
    }
  }
});

test('MultiHandLandmarkSmoother dampens frame-to-frame jitter and resets cleanly', () => {
  const smoother = new MultiHandLandmarkSmoother();
  const base = createSyntheticOpenPalm();

  const jittered = base.map((lm, idx) =>
    idx === 8 ? { ...lm, x: lm.x + 0.04, y: lm.y - 0.04 } : lm
  );

  smoother.smoothNormalizedLandmarks('hand-1', base, 100, true);
  const smoothed = smoother.smoothNormalizedLandmarks(
    'hand-1',
    jittered,
    116,
    true
  );

  const deltaFromBase = Math.abs(smoothed[8].x - base[8].x);
  assert.ok(deltaFromBase > 0 && deltaFromBase < 0.035);

  smoother.reset();
  const afterReset = smoother.smoothNormalizedLandmarks(
    'hand-1',
    jittered,
    132,
    true
  );
  assert.equal(afterReset[8].x, jittered[8].x);
});

test('computeDisplayedVideoRect preserves native aspect ratio in Fit mode with accurate letterbox offsets and projection', () => {
  const fitRect = computeDisplayedVideoRect(
    { width: 800, height: 1000 },
    { width: 1280, height: 720 },
    'fit'
  );
  assert.equal(fitRect.displayWidth, 800);
  assert.equal(fitRect.displayHeight, 450);
  assert.equal(fitRect.offsetX, 0);
  assert.equal(fitRect.offsetY, 275);

  const centerStage = projectNormalizedLandmarkToStage(
    { x: 0.5, y: 0.5 },
    fitRect,
    true
  );
  assert.equal(centerStage.x, 400);
  assert.equal(centerStage.y, 500);

  const mirroredCorner = projectNormalizedLandmarkToStage(
    { x: 0.1, y: 0.0 },
    fitRect,
    true
  );
  assert.equal(mirroredCorner.x, 720);
  assert.equal(mirroredCorner.y, 275);
});
