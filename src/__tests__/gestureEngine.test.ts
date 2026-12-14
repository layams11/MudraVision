import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyHandGesture } from '../gestures/gestureClassifier';
import {
  DEFAULT_GESTURE_CONFIG,
  validateGestureConfig,
} from '../gestures/gestureConfig';
import { GestureEngine } from '../gestures/gestureEngine';
import type { DetectedHandData } from '../types/vision';
import { extractHandFeatures } from '../vision/featureExtraction';
import {
  createSyntheticClosedFist,
  createSyntheticOpenPalm,
  createSyntheticPinchWithTipGap,
  createSyntheticPointingUp,
  createSyntheticThumbsDown,
  createSyntheticThumbsUp,
  createSyntheticVictorySign,
} from './syntheticLandmarks';

function makeDetectedHand(
  landmarks: ReturnType<typeof createSyntheticOpenPalm>,
  handedness: 'Left' | 'Right' = 'Right'
): DetectedHandData {
  return {
    handIndex: 0,
    handedness,
    confidence: 0.98,
    landmarks,
    worldLandmarks: [],
  };
}

test('gesture classifier identifies core rules and honors precedence (thumbs up/down over fist)', () => {
  const openPalm = extractHandFeatures(
    createSyntheticOpenPalm(),
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(
    classifyHandGesture(openPalm, DEFAULT_GESTURE_CONFIG).gesture,
    'open_palm'
  );

  const fist = extractHandFeatures(
    createSyntheticClosedFist(),
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(
    classifyHandGesture(fist, DEFAULT_GESTURE_CONFIG).gesture,
    'closed_fist'
  );

  const pointing = extractHandFeatures(
    createSyntheticPointingUp(),
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(
    classifyHandGesture(pointing, DEFAULT_GESTURE_CONFIG).gesture,
    'pointing_up'
  );

  const victory = extractHandFeatures(
    createSyntheticVictorySign(),
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(
    classifyHandGesture(victory, DEFAULT_GESTURE_CONFIG).gesture,
    'victory_sign'
  );

  const thumbsUp = extractHandFeatures(
    createSyntheticThumbsUp(),
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(
    classifyHandGesture(thumbsUp, DEFAULT_GESTURE_CONFIG).gesture,
    'thumbs_up'
  );

  const thumbsDown = extractHandFeatures(
    createSyntheticThumbsDown(),
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(
    classifyHandGesture(thumbsDown, DEFAULT_GESTURE_CONFIG).gesture,
    'thumbs_down'
  );
});

test('pinch hysteresis prevents flickering between activation and release thresholds', () => {
  // Default activate = 0.38, release = 0.52
  const tightPinch = createSyntheticPinchWithTipGap(0.25);
  const borderlinePinch = createSyntheticPinchWithTipGap(0.45);
  const releasedPinch = createSyntheticPinchWithTipGap(0.65);

  // Starting from NOT pinching, 0.45 should NOT trigger pinch
  const initialBorderline = extractHandFeatures(
    borderlinePinch,
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG,
    { pinch: { thumbIndex: false, thumbMiddle: false } }
  );
  assert.equal(initialBorderline.relationships.thumbIndexPinch.active, false);

  // Tight pinch (0.25) activates pinch and classifies thumb_index_pinch
  const engaged = extractHandFeatures(
    tightPinch,
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG,
    { pinch: { thumbIndex: false, thumbMiddle: false } }
  );
  assert.equal(engaged.relationships.thumbIndexPinch.active, true);
  assert.equal(
    classifyHandGesture(engaged, DEFAULT_GESTURE_CONFIG).gesture,
    'thumb_index_pinch'
  );

  // Moving into hysteresis deadband (0.45) while already active stays active
  const heldInDeadband = extractHandFeatures(
    borderlinePinch,
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG,
    { pinch: { thumbIndex: true, thumbMiddle: false } }
  );
  assert.equal(heldInDeadband.relationships.thumbIndexPinch.active, true);

  // Moving above release threshold (0.65) releases pinch
  const released = extractHandFeatures(
    releasedPinch,
    undefined,
    'Right',
    DEFAULT_GESTURE_CONFIG,
    { pinch: { thumbIndex: true, thumbMiddle: false } }
  );
  assert.equal(released.relationships.thumbIndexPinch.active, false);
});

test('temporal smoothing ignores brief flicker and confirms sustained gestures using real timestamps', () => {
  const engine = new GestureEngine();
  const config = {
    ...DEFAULT_GESTURE_CONFIG,
    smoothingWindowMs: 200,
    stabilizationDurationMs: 180,
  };

  const openPalm = makeDetectedHand(createSyntheticOpenPalm());
  const fist = makeDetectedHand(createSyntheticClosedFist());

  // Feed Open Palm for 240ms -> should confirm open_palm
  engine.processFrame([openPalm], 1000, config, { smoothLandmarks: false });
  engine.processFrame([openPalm], 1100, config, { smoothLandmarks: false });
  const confirmed = engine.processFrame([openPalm], 1220, config, {
    smoothLandmarks: false,
  });
  assert.equal(confirmed.trackedHands[0].stableGesture, 'open_palm');

  // Single 30ms flicker frame to closed_fist must NOT destabilize open_palm
  const flicker = engine.processFrame([fist], 1250, config, {
    smoothLandmarks: false,
  });
  assert.equal(flicker.trackedHands[0].stableGesture, 'open_palm');

  // Sustained closed_fist beyond smoothing + stabilization window confirms closed_fist
  engine.processFrame([fist], 1350, config, { smoothLandmarks: false });
  engine.processFrame([fist], 1480, config, { smoothLandmarks: false });
  const afterHold = engine.processFrame([fist], 1650, config, {
    smoothLandmarks: false,
  });
  assert.equal(afterHold.trackedHands[0].stableGesture, 'closed_fist');
});

test('hand disappearance emits hand_lost and resets per-hand temporal state', () => {
  const engine = new GestureEngine();
  const openPalm = makeDetectedHand(createSyntheticOpenPalm());

  engine.processFrame([openPalm], 100, DEFAULT_GESTURE_CONFIG);
  engine.processFrame([openPalm], 320, DEFAULT_GESTURE_CONFIG);

  // Hand disappears
  const emptyFrame = engine.processFrame([], 400, DEFAULT_GESTURE_CONFIG);
  assert.equal(emptyFrame.trackedHands.length, 0);
  assert.ok(emptyFrame.newEvents.some((e) => e.type === 'hand_lost'));
  assert.ok(emptyFrame.newEvents.some((e) => e.type === 'gesture_ended'));

  // Re-entering assigns a fresh identity and starts unconfirmed ('unknown')
  const reentered = engine.processFrame(
    [openPalm],
    500,
    DEFAULT_GESTURE_CONFIG
  );
  assert.equal(reentered.trackedHands[0].handId, 'hand-2');
  assert.equal(reentered.trackedHands[0].stableGesture, 'unknown');
});

test('validateGestureConfig rejects inverted thresholds', () => {
  const invalid = validateGestureConfig({
    ...DEFAULT_GESTURE_CONFIG,
    pinchActivateDistance: 0.6,
    pinchReleaseDistance: 0.4,
    fingerCurlThresholdDeg: 160,
    fingerExtensionThresholdDeg: 150,
  });

  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.length >= 2);
});
