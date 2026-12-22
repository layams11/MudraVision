import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createEmptyAnalyticsSnapshot,
  SessionAnalyticsTracker,
} from '../gestures/sessionAnalytics';
import type { AsamyutaMudraId } from '../mudras/asamyutaCatalog';
import type { TrackedHandState } from '../types/handFeatures';

function makeMockTrackedHand(
  mudraId: AsamyutaMudraId,
  name: string,
  score: number | null,
  smoothedSpeedNormPerSec = 0.02
): TrackedHandState {
  return {
    handId: 'hand-0',
    handedness: 'Left',
    handednessConfidence: 0.95,
    rawLandmarks: [],
    smoothedLandmarks: [],
    worldLandmarks: [],
    features: {
      valid: true,
      coordinateSystemUsed: 'world-meters',
      palmScale: 0.1,
      palmCenter: { x: 0, y: 0, z: 0 },
      palmRelativeLandmarks: [],
      extendedFingerCount: 4,
      relationships: {
        distances: {
          thumbIndex: 0.5,
          thumbMiddle: 0.6,
          thumbRing: 0.7,
          thumbPinky: 0.8,
          indexMiddle: 0.2,
          middleRing: 0.2,
          ringPinky: 0.2,
        },
        thumbIndexPinch: { active: false, nearProximity: false, normalizedDistance: 0.5 },
        thumbMiddlePinch: { active: false, nearProximity: false, normalizedDistance: 0.6 },
        proximityPairs: [],
        spreadStatus: 'held-together',
        averageAdjacentGapNorm: 0.2,
        crossingCandidates: [],
        proximityDisclaimer: '',
      },
      orientation: {
        palmNormal: null,
        palmDirection: 'Facing Camera',
        wristOrientationRad: 0,
        handRollDeg: 0,
        handCenterImage: { x: 0.5, y: 0.5 },
        isApproximate: true,
      },
      fingers: {} as TrackedHandState['features']['fingers'],
    },
    motion: {
      speedNormPerSec: smoothedSpeedNormPerSec,
      smoothedSpeedNormPerSec,
      velocityVectorNorm: { x: 0, y: 0 },
      movementDirection: smoothedSpeedNormPerSec > 0.2 ? 'Right' : 'Stationary',
      isMoving: smoothedSpeedNormPerSec > 0.2,
      relativeHandScale: 0.2,
      speedUnit: 'norm-units/s',
    },
    currentGesture: {
      gesture: 'open_palm',
      label: 'Open Palm',
      uncalibratedScore: 0.9,
      isCalibratedProbability: false,
      matchedRulePrecedence: 1,
      reason: 'test',
    },
    stableGesture: 'open_palm',
    stableGestureLabel: 'Open Palm',
    gestureHoldDurationMs: 0,
    currentMudra: {
      mudraId,
      name,
      sanskrit: '',
      devanagari: '',
      category: mudraId === 'unknown' ? 'Unclassified' : 'Asamyuta Hasta (Single-Hand)',
      traditionalUsage: '',
      isSupported: mudraId !== 'unknown',
      heuristicMatchScore: score,
      modelConfidence: null,
      matchedRulePrecedence: null,
      reason: '',
      candidates: [],
    },
    stableMudraId: mudraId,
    stableMudraName: name,
    stableMudraSanskrit: '',
    stableMudraUsage: '',
    mudraHoldDurationMs: 0,
    pinchActive: false,
    lastSeenTimestampMs: 0,
  };
}

test('createEmptyAnalyticsSnapshot initializes zeroed metrics without fake data', () => {
  const empty = createEmptyAnalyticsSnapshot();
  assert.equal(empty.totalFrames, 0);
  assert.equal(empty.currentStabilityPct, 0);
  assert.equal(empty.currentMatchScorePct, null);
  assert.equal(empty.timeline.length, 0);
  assert.equal(empty.mudraBreakdown.length, 6);
});

test('SessionAnalyticsTracker tracks hold durations, transitions, stability, and gap clamping', () => {
  const tracker = new SessionAnalyticsTracker();

  // Steady Pataka hold for 1.0s (steps of 250ms)
  for (let t = 0; t <= 1000; t += 250) {
    tracker.recordFrame(makeMockTrackedHand('pataka', 'Pataka', 0.88, 0.02), t, 30);
  }

  let snap = tracker.getSnapshot();
  assert.equal(snap.currentMudraId, 'pataka');
  assert.equal(snap.currentHoldMs, 1000);
  assert.equal(snap.longestHoldMs, 1000);
  assert.equal(snap.longestHoldMudraName, 'Pataka');
  assert.ok(snap.currentStabilityPct >= 95);
  assert.equal(snap.currentMatchScorePct, 88);
  assert.equal(snap.overallRecognitionRatePct, 100);

  // Switch to Mushti with high motion & simulate a 20s tab pause (must clamp dt to 500ms!)
  tracker.recordFrame(makeMockTrackedHand('mushti', 'Mushti', 0.76, 1.0), 21000, 28);
  tracker.recordFrame(makeMockTrackedHand('mushti', 'Mushti', 0.78, 0.9), 21200, 28);
  tracker.recordFrame(makeMockTrackedHand('unknown', 'Unknown', null, 0.8), 21400, 28);

  snap = tracker.getSnapshot();
  assert.equal(snap.transitionCount, 1);
  assert.equal(snap.currentHoldMs, 0);
  assert.equal(snap.longestHoldMs, 1000);
  assert.ok(snap.currentStabilityPct < 70);
  assert.ok(snap.overallRecognitionRatePct < 100);

  // Rapid flicker drives stability clearly below 60%
  tracker.recordFrame(makeMockTrackedHand('pataka', 'Pataka', 0.72, 0.95), 21500, 28);
  tracker.recordFrame(makeMockTrackedHand('suchi', 'Suchi', 0.7, 0.95), 21600, 28);
  tracker.recordFrame(makeMockTrackedHand('unknown', 'Unknown', null, 0.95), 21700, 28);
  assert.ok(tracker.getSnapshot().currentStabilityPct < 45);

  const pataka = snap.mudraBreakdown.find((m) => m.mudraId === 'pataka')!;
  const mushti = snap.mudraBreakdown.find((m) => m.mudraId === 'mushti')!;
  assert.equal(pataka.totalHoldMs, 1000);
  assert.equal(pataka.holdCount, 1);
  assert.equal(mushti.totalHoldMs, 200);
  assert.equal(mushti.holdCount, 1);

  tracker.reset();
  assert.equal(tracker.getSnapshot().totalFrames, 0);
  assert.equal(tracker.getSnapshot().longestHoldMs, 0);
});

test('SessionAnalyticsTracker caps timeline length at 90 samples for smooth charting', () => {
  const tracker = new SessionAnalyticsTracker();
  for (let i = 0; i < 140; i++) {
    tracker.recordFrame(
      makeMockTrackedHand('suchi', 'Suchi', 0.82, 0.05),
      i * 600,
      30
    );
  }
  const snap = tracker.getSnapshot();
  assert.equal(snap.timeline.length, 90);
  assert.equal(snap.currentMudraId, 'suchi');
  assert.ok(snap.totalRecognizedHoldMs > 0);
});
