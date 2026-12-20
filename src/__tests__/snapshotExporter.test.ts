import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_GESTURE_CONFIG } from '../gestures/gestureConfig';
import { GestureEngine } from '../gestures/gestureEngine';
import {
  buildResearchSnapshotRecord,
  buildSnapshotFilename,
  type SnapshotRenderSettings,
} from '../vision/snapshotExporter';
import {
  createSyntheticOpenPalm,
  toWorldLandmarks,
} from './syntheticLandmarks';

const SAMPLE_SETTINGS: SnapshotRenderSettings = {
  scale: 2,
  includeTelemetryOverlay: true,
  includeHandSkeleton: true,
  includeJointAngles: true,
  includeIndices: false,
  includeTipLabels: false,
  includePinchLines: true,
};

test('buildSnapshotFilename generates deterministic sanitized filenames for PNG and JSON', () => {
  const stamp = new Date(2026, 11, 20, 9, 3, 8);
  assert.equal(
    buildSnapshotFilename(
      stamp,
      [{ stableMudraId: 'pataka' }],
      2,
      'png'
    ),
    'mudravision-pataka-20261220-090308-2x.png'
  );
  assert.equal(
    buildSnapshotFilename(
      stamp,
      [{ stableMudraId: 'unknown' }],
      1,
      'json'
    ),
    'mudravision-frame-20261220-090308-1x.json'
  );
  assert.equal(
    buildSnapshotFilename(stamp, [], 2, 'json'),
    'mudravision-frame-20261220-090308-2x.json'
  );
});

test('buildResearchSnapshotRecord captures complete landmark coordinates, telemetry, and config cleanly', () => {
  const engine = new GestureEngine();
  const landmarks = createSyntheticOpenPalm();
  const worldLandmarks = toWorldLandmarks(landmarks);

  const trackedHands = engine.processFrame(
    [
      {
        handIndex: 0,
        handedness: 'Left',
        confidence: 0.96,
        landmarks,
        worldLandmarks,
      },
    ],
    1000,
    DEFAULT_GESTURE_CONFIG,
    { smoothLandmarks: true }
  ).trackedHands;

  const capturedAt = new Date('2026-12-20T09:03:08.000Z');
  const record = buildResearchSnapshotRecord(
    {
      videoWidth: 1280,
      videoHeight: 720,
      capturedAt,
      metrics: {
        processingFps: 30.4,
        inferenceTimeMs: 11.2,
        frameTimestampMs: 1000,
        videoWidth: 1280,
        videoHeight: 720,
        detectedHandCount: 1,
        hands: [],
      },
      computeDelegate: 'GPU',
      trackedHands,
      renderOptions: {
        showLandmarks: true,
        showConnections: true,
        showIndices: false,
        showFingertipLabels: false,
        showFingerAngles: true,
        showPinchLines: true,
        smoothLandmarks: true,
        mirrorHorizontal: true,
        framingMode: 'fit',
        selectedLandmarkIndex: 8,
      },
      engineConfig: DEFAULT_GESTURE_CONFIG,
    },
    SAMPLE_SETTINGS,
    2560,
    2044
  );

  // Verify JSON round-trip with zero NaN/undefined corruption.
  const parsed = JSON.parse(JSON.stringify(record)) as typeof record;
  assert.equal(parsed.schemaVersion, '1.0.0');
  assert.equal(parsed.app, 'MudraVision');
  assert.equal(parsed.capturedAtIso, '2026-12-20T09:03:08.000Z');
  assert.equal(parsed.camera.nativeWidth, 1280);
  assert.equal(parsed.camera.outputWidth, 2560);
  assert.equal(parsed.camera.computeDelegate, 'GPU');
  assert.equal(parsed.camera.detectedHandCount, 1);
  assert.equal(parsed.hands.length, 1);

  const hand = parsed.hands[0];
  assert.equal(hand.handedness, 'Left');
  assert.equal(hand.landmarks.raw.length, 21);
  assert.equal(hand.landmarks.smoothed.length, 21);
  assert.equal(hand.landmarks.world.length, 21);
  assert.ok(hand.features.valid);
  assert.ok(hand.classification.topCandidates.length >= 3);
  assert.equal(typeof hand.features.fingers.index.pipOrIpAngleDeg, 'number');
  assert.equal(typeof hand.features.relationships.distances.thumbIndex, 'number');
  assert.equal(
    parsed.engineConfig.mudraMatchThreshold,
    DEFAULT_GESTURE_CONFIG.mudraMatchThreshold
  );
});
