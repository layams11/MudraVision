import { classifyHandGesture } from './gestureClassifier';
import { GestureEventLogBuffer, createGestureEvent } from './gestureEvents';
import { GestureTemporalStabilizer } from './gestureSmoothing';
import {
  defaultMudraClassifier,
  type MudraClassifier,
} from '../mudras/mudraClassifier';
import { MudraTemporalStabilizer } from '../mudras/mudraSmoothing';
import {
  extractHandFeatures,
  type PreviousPinchMemory,
} from '../vision/featureExtraction';
import { computePalmCenter } from '../vision/geometry';
import {
  HandIdentityTracker,
  type HandDetectionCandidate,
} from '../vision/handIdentity';
import {
  computeHandMotion,
  type HandMotionHistory,
} from '../vision/handMotion';
import { MultiHandLandmarkSmoother } from '../vision/landmarkSmoother';
import type {
  FingerExtensionState,
  FingerName,
  GestureEngineConfig,
  GestureEvent,
  TrackedHandState,
} from '../types/handFeatures';
import type { DetectedHandData } from '../types/vision';

interface PerHandInternalMemory {
  stabilizer: GestureTemporalStabilizer;
  mudraStabilizer: MudraTemporalStabilizer;
  motionHistory?: HandMotionHistory;
  pinchMemory: PreviousPinchMemory;
  fingerStates: Partial<Record<FingerName, FingerExtensionState>>;
}

export interface GestureFrameAnalysisOutput {
  trackedHands: TrackedHandState[];
  newEvents: GestureEvent[];
  allEvents: GestureEvent[];
  timestampMs: number;
}

export interface ProcessFrameOptions {
  smoothLandmarks?: boolean;
}

/**
 * Pure, React-independent multi-hand gesture and mudra analysis engine.
 * Processes MediaPipe hand landmark frames using real timestamps and maintains
 * per-hand identity, One-Euro landmark smoothing, motion, feature extraction,
 * rule/ML mudra classification, and temporal stabilization.
 */
export class GestureEngine {
  private identityTracker = new HandIdentityTracker();
  private landmarkSmoother = new MultiHandLandmarkSmoother();
  private handMemory = new Map<string, PerHandInternalMemory>();
  private eventLog = new GestureEventLogBuffer();
  private mudraClassifier: MudraClassifier;

  constructor(mudraClassifier: MudraClassifier = defaultMudraClassifier) {
    this.mudraClassifier = mudraClassifier;
  }

  public setMudraClassifier(classifier: MudraClassifier): void {
    this.mudraClassifier = classifier;
  }

  public getMudraClassifier(): MudraClassifier {
    return this.mudraClassifier;
  }

  public reset(): void {
    this.identityTracker.reset();
    this.landmarkSmoother.reset();
    this.handMemory.clear();
  }

  public clearEventLog(): void {
    this.eventLog.clear();
  }

  public getEvents(): GestureEvent[] {
    return this.eventLog.getAll();
  }

  public processFrame(
    detectedHands: ReadonlyArray<DetectedHandData>,
    timestampMs: number,
    config: GestureEngineConfig,
    options: ProcessFrameOptions = {}
  ): GestureFrameAnalysisOutput {
    const smoothEnabled = options.smoothLandmarks ?? true;
    const newEvents: GestureEvent[] = [];

    const candidates: HandDetectionCandidate[] = detectedHands.map(
      (hand, idx) => {
        const center = computePalmCenter(hand.landmarks);
        return {
          detectionIndex: idx,
          handedness: hand.handedness,
          center: { x: center.x, y: center.y },
        };
      }
    );

    const { assignments, lostAnchors } =
      this.identityTracker.assignIdentities(candidates, timestampMs);

    const activeHandIds = new Set(assignments.map((a) => a.handId));
    this.landmarkSmoother.pruneMissingHands(activeHandIds);

    // Emit hand_lost & gesture_ended for disappeared hands and purge state.
    for (const lost of lostAnchors) {
      const mem = this.handMemory.get(lost.handId);
      if (mem) {
        const lastStable = mem.stabilizer.getCurrentStableGesture();
        const holdDurationMs = mem.stabilizer.getHoldDurationMs(timestampMs);
        if (lastStable !== 'unknown') {
          newEvents.push(
            createGestureEvent({
              timestampMs,
              handId: lost.handId,
              handedness: lost.handedness,
              type: 'gesture_ended',
              gesture: lastStable,
              holdDurationMs,
              detail: `${lost.handId} lost while holding ${lastStable}`,
            })
          );
        }
        this.handMemory.delete(lost.handId);
      }

      newEvents.push(
        createGestureEvent({
          timestampMs,
          handId: lost.handId,
          handedness: lost.handedness,
          type: 'hand_lost',
          gesture: 'unknown',
          detail: `${lost.handId} (${lost.handedness}) left the frame`,
        })
      );
    }

    const trackedHands: TrackedHandState[] = [];

    for (let i = 0; i < detectedHands.length; i++) {
      const hand = detectedHands[i];
      const assignment = assignments[i];
      const handId = assignment.handId;

      let mem = this.handMemory.get(handId);
      if (!mem || assignment.isNew) {
        mem = {
          stabilizer: new GestureTemporalStabilizer(handId, hand.handedness),
          mudraStabilizer: new MudraTemporalStabilizer(),
          pinchMemory: { thumbIndex: false, thumbMiddle: false },
          fingerStates: {},
        };
        this.handMemory.set(handId, mem);

        newEvents.push(
          createGestureEvent({
            timestampMs,
            handId,
            handedness: hand.handedness,
            type: 'hand_detected',
            gesture: 'unknown',
            detail: `${handId} (${hand.handedness}) entered the frame`,
          })
        );
      } else {
        mem.stabilizer.updateHandedness(hand.handedness);
      }

      const smoothedLandmarks =
        this.landmarkSmoother.smoothNormalizedLandmarks(
          handId,
          hand.landmarks,
          timestampMs,
          smoothEnabled
        );
      const smoothedWorldLandmarks =
        hand.worldLandmarks.length > 0
          ? this.landmarkSmoother.smoothWorldLandmarks(
              handId,
              hand.worldLandmarks,
              timestampMs,
              smoothEnabled
            )
          : [];

      const features = extractHandFeatures(
        smoothedLandmarks,
        smoothedWorldLandmarks,
        hand.handedness,
        config,
        {
          pinch: mem.pinchMemory,
          fingerStates: mem.fingerStates,
        }
      );

      // Persist hysteresis states for the next frame.
      mem.pinchMemory = {
        thumbIndex: features.relationships.thumbIndexPinch.active,
        thumbMiddle: features.relationships.thumbMiddlePinch.active,
      };
      mem.fingerStates = {
        thumb: features.fingers.thumb.state,
        index: features.fingers.index.state,
        middle: features.fingers.middle.state,
        ring: features.fingers.ring.state,
        pinky: features.fingers.pinky.state,
      };

      const { metrics: motion, nextHistory } = computeHandMotion(
        features.orientation.handCenterImage,
        smoothedLandmarks,
        timestampMs,
        config.movementSensitivity,
        mem.motionHistory
      );
      mem.motionHistory = nextHistory;

      const classification = classifyHandGesture(features, config);
      const stabilized = mem.stabilizer.update(
        classification.gesture,
        features.relationships.thumbIndexPinch.active,
        timestampMs,
        config
      );

      if (stabilized.events.length > 0) {
        newEvents.push(...stabilized.events);
      }

      const currentMudra = this.mudraClassifier.classify(features, config);
      const stabilizedMudra = mem.mudraStabilizer.update(
        currentMudra.mudraId,
        timestampMs,
        config
      );

      trackedHands.push({
        handId,
        handedness: hand.handedness,
        handednessConfidence: hand.confidence,
        rawLandmarks: hand.landmarks,
        smoothedLandmarks,
        worldLandmarks:
          smoothedWorldLandmarks.length > 0
            ? smoothedWorldLandmarks
            : hand.worldLandmarks,
        features,
        motion,
        currentGesture: classification,
        stableGesture: stabilized.stableGesture,
        stableGestureLabel: stabilized.stableGestureLabel,
        gestureHoldDurationMs: stabilized.holdDurationMs,
        currentMudra,
        stableMudraId: stabilizedMudra.stableMudraId,
        stableMudraName: stabilizedMudra.stableMudraName,
        stableMudraSanskrit: stabilizedMudra.stableMudraSanskrit,
        stableMudraUsage: stabilizedMudra.stableMudraUsage,
        mudraHoldDurationMs: stabilizedMudra.holdDurationMs,
        pinchActive: stabilized.pinchActive,
        lastSeenTimestampMs: timestampMs,
      });
    }

    if (newEvents.length > 0) {
      this.eventLog.append(newEvents);
    }

    return {
      trackedHands,
      newEvents,
      allEvents: [...this.eventLog.getAll()],
      timestampMs,
    };
  }
}
