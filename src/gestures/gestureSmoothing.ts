import type {
  GestureEngineConfig,
  GestureEvent,
  GestureId,
} from '../types/handFeatures';
import { createGestureEvent } from './gestureEvents';
import { GESTURE_LABELS } from './gestureRules';

interface PredictionSample {
  timestampMs: number;
  gesture: GestureId;
}

export interface StabilizedGestureResult {
  smoothedCandidate: GestureId;
  stableGesture: GestureId;
  stableGestureLabel: string;
  holdDurationMs: number;
  pinchActive: boolean;
  events: GestureEvent[];
}

/**
 * Per-hand temporal stabilizer:
 * - Uses real timestamps (never assuming a fixed FPS).
 * - Smooths instantaneous predictions across a rolling time window.
 * - Requires a candidate gesture to persist for `stabilizationDurationMs` before confirming.
 * - Emits gesture lifecycle events (changed, confirmed, hold milestone, ended) and pinch transitions.
 */
export class GestureTemporalStabilizer {
  private readonly handId: string;
  private handedness: 'Left' | 'Right' | 'Unknown';
  private windowSamples: PredictionSample[] = [];
  private candidateGesture: GestureId = 'unknown';
  private candidateStartedAtMs = 0;
  private stableGesture: GestureId = 'unknown';
  private stableConfirmedAtMs = 0;
  private lastHoldEventAtMs = 0;
  private lastRawGesture: GestureId = 'unknown';
  private pinchActive = false;

  constructor(handId: string, handedness: 'Left' | 'Right' | 'Unknown') {
    this.handId = handId;
    this.handedness = handedness;
  }

  public update(
    rawGesture: GestureId,
    pinchActiveNow: boolean,
    timestampMs: number,
    config: GestureEngineConfig
  ): StabilizedGestureResult {
    const events: GestureEvent[] = [];

    if (rawGesture !== this.lastRawGesture) {
      events.push(
        createGestureEvent({
          timestampMs,
          handId: this.handId,
          handedness: this.handedness,
          type: 'gesture_changed',
          gesture: rawGesture,
          previousGesture: this.lastRawGesture,
          detail: `${this.handId} raw gesture -> ${GESTURE_LABELS[rawGesture]}`,
        })
      );
      this.lastRawGesture = rawGesture;
    }

    // Maintain rolling timestamped window.
    this.windowSamples.push({ timestampMs, gesture: rawGesture });
    const cutoff = timestampMs - config.smoothingWindowMs;
    while (
      this.windowSamples.length > 0 &&
      this.windowSamples[0].timestampMs < cutoff
    ) {
      this.windowSamples.shift();
    }

    const smoothedCandidate = this.computeModalGesture();

    if (smoothedCandidate !== this.candidateGesture) {
      this.candidateGesture = smoothedCandidate;
      this.candidateStartedAtMs = timestampMs;
    }

    const candidateDurationMs = Math.max(
      0,
      timestampMs - this.candidateStartedAtMs
    );

    if (
      this.candidateGesture !== this.stableGesture &&
      candidateDurationMs >= config.stabilizationDurationMs
    ) {
      const previousStable = this.stableGesture;
      const previousHoldMs =
        previousStable !== 'unknown'
          ? Math.max(0, timestampMs - this.stableConfirmedAtMs)
          : 0;

      if (previousStable !== 'unknown') {
        events.push(
          createGestureEvent({
            timestampMs,
            handId: this.handId,
            handedness: this.handedness,
            type: 'gesture_ended',
            gesture: previousStable,
            holdDurationMs: previousHoldMs,
            detail: `${GESTURE_LABELS[previousStable]} ended after ${(
              previousHoldMs / 1000
            ).toFixed(2)}s`,
          })
        );
      }

      this.stableGesture = this.candidateGesture;
      this.stableConfirmedAtMs = timestampMs;
      this.lastHoldEventAtMs = timestampMs;

      events.push(
        createGestureEvent({
          timestampMs,
          handId: this.handId,
          handedness: this.handedness,
          type: 'gesture_confirmed',
          gesture: this.stableGesture,
          previousGesture: previousStable,
          detail: `${GESTURE_LABELS[this.stableGesture]} confirmed (${this.handedness})`,
        })
      );
    }

    const holdDurationMs =
      this.stableConfirmedAtMs > 0
        ? Math.max(0, timestampMs - this.stableConfirmedAtMs)
        : 0;

    // Emit periodic hold milestone every 1500ms while a known gesture is actively held.
    if (
      this.stableGesture !== 'unknown' &&
      timestampMs - this.lastHoldEventAtMs >= 1500
    ) {
      this.lastHoldEventAtMs = timestampMs;
      events.push(
        createGestureEvent({
          timestampMs,
          handId: this.handId,
          handedness: this.handedness,
          type: 'gesture_hold',
          gesture: this.stableGesture,
          holdDurationMs,
          detail: `Holding ${GESTURE_LABELS[this.stableGesture]} (${(
            holdDurationMs / 1000
          ).toFixed(1)}s)`,
        })
      );
    }

    // Pinch state transition events.
    if (pinchActiveNow !== this.pinchActive) {
      this.pinchActive = pinchActiveNow;
      events.push(
        createGestureEvent({
          timestampMs,
          handId: this.handId,
          handedness: this.handedness,
          type: pinchActiveNow ? 'pinch_started' : 'pinch_released',
          gesture: this.stableGesture,
          detail: pinchActiveNow
            ? `Thumb-index pinch activated (${this.handId})`
            : `Thumb-index pinch released (${this.handId})`,
        })
      );
    }

    return {
      smoothedCandidate,
      stableGesture: this.stableGesture,
      stableGestureLabel: GESTURE_LABELS[this.stableGesture],
      holdDurationMs,
      pinchActive: this.pinchActive,
      events,
    };
  }

  public updateHandedness(handedness: 'Left' | 'Right' | 'Unknown'): void {
    if (handedness !== 'Unknown') {
      this.handedness = handedness;
    }
  }

  public getCurrentStableGesture(): GestureId {
    return this.stableGesture;
  }

  public getHoldDurationMs(timestampMs: number): number {
    if (this.stableConfirmedAtMs <= 0) return 0;
    return Math.max(0, timestampMs - this.stableConfirmedAtMs);
  }

  private computeModalGesture(): GestureId {
    if (this.windowSamples.length === 0) return 'unknown';

    const counts = new Map<GestureId, number>();
    for (const sample of this.windowSamples) {
      counts.set(sample.gesture, (counts.get(sample.gesture) ?? 0) + 1);
    }

    let bestGesture: GestureId = this.stableGesture;
    let bestCount = -1;

    for (const [gesture, count] of counts.entries()) {
      if (
        count > bestCount ||
        (count === bestCount && gesture === this.stableGesture)
      ) {
        bestCount = count;
        bestGesture = gesture;
      }
    }

    return bestGesture;
  }
}
