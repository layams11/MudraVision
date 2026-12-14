import type { Landmark, NormalizedLandmark } from '@mediapipe/tasks-vision';

class LowPassFilter {
  private initialized = false;
  private prevValue = 0;

  public filter(value: number, alpha: number): number {
    if (!this.initialized) {
      this.initialized = true;
      this.prevValue = value;
      return value;
    }
    const filtered = alpha * value + (1 - alpha) * this.prevValue;
    this.prevValue = filtered;
    return filtered;
  }

  public last(): number {
    return this.prevValue;
  }
}

/**
 * Velocity-adaptive One-Euro filter for a single scalar coordinate.
 * Suppresses high-frequency webcam jitter during steady mudra holds while
 * preserving responsive tracking during rapid hand movement.
 */
class OneEuroScalarFilter {
  private minCutoff: number;
  private beta: number;
  private dCutoff: number;
  private xFilter = new LowPassFilter();
  private dxFilter = new LowPassFilter();
  private lastTimestampMs: number | null = null;

  constructor(minCutoff = 1.8, beta = 0.035, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  private alpha(cutoffHz: number, dtSec: number): number {
    const tau = 1.0 / (2 * Math.PI * cutoffHz);
    return 1.0 / (1.0 + tau / dtSec);
  }

  public filter(value: number, timestampMs: number): number {
    if (this.lastTimestampMs === null) {
      this.lastTimestampMs = timestampMs;
      return this.xFilter.filter(value, 1);
    }

    const dtSec = Math.max(1e-3, (timestampMs - this.lastTimestampMs) / 1000);
    this.lastTimestampMs = timestampMs;

    const rawDerivative = (value - this.xFilter.last()) / dtSec;
    const edValue = this.dxFilter.filter(
      rawDerivative,
      this.alpha(this.dCutoff, dtSec)
    );
    const cutoff = this.minCutoff + this.beta * Math.abs(edValue);
    return this.xFilter.filter(value, this.alpha(cutoff, dtSec));
  }
}

interface LandmarkAxisFilters {
  x: OneEuroScalarFilter;
  y: OneEuroScalarFilter;
  z: OneEuroScalarFilter;
}

/**
 * Per-hand 21-landmark temporal smoother keyed by stable handId.
 */
export class MultiHandLandmarkSmoother {
  private handFilters = new Map<string, LandmarkAxisFilters[]>();

  public reset(): void {
    this.handFilters.clear();
  }

  public pruneMissingHands(activeHandIds: ReadonlySet<string>): void {
    for (const id of this.handFilters.keys()) {
      if (!activeHandIds.has(id)) {
        this.handFilters.delete(id);
      }
    }
  }

  public smoothNormalizedLandmarks(
    handId: string,
    landmarks: ReadonlyArray<NormalizedLandmark>,
    timestampMs: number,
    enabled: boolean
  ): NormalizedLandmark[] {
    if (!enabled || landmarks.length === 0) {
      return landmarks.map((lm) => ({ ...lm }));
    }

    let filters = this.handFilters.get(handId);
    if (!filters || filters.length !== landmarks.length) {
      filters = landmarks.map(() => ({
        x: new OneEuroScalarFilter(2.8, 0.75, 1.0),
        y: new OneEuroScalarFilter(2.8, 0.75, 1.0),
        z: new OneEuroScalarFilter(2.2, 0.5, 1.0),
      }));
      this.handFilters.set(handId, filters);
    }

    return landmarks.map((lm, idx) => {
      const f = filters![idx];
      return {
        x: f.x.filter(lm.x, timestampMs),
        y: f.y.filter(lm.y, timestampMs),
        z: f.z.filter(lm.z, timestampMs),
        visibility: lm.visibility,
      };
    });
  }

  public smoothWorldLandmarks(
    handId: string,
    worldLandmarks: ReadonlyArray<Landmark>,
    timestampMs: number,
    enabled: boolean
  ): Landmark[] {
    if (!enabled || worldLandmarks.length === 0) {
      return worldLandmarks.map((lm) => ({ ...lm }));
    }
    const key = `${handId}:world`;
    let filters = this.handFilters.get(key);
    if (!filters || filters.length !== worldLandmarks.length) {
      filters = worldLandmarks.map(() => ({
        x: new OneEuroScalarFilter(2.6, 0.65, 1.0),
        y: new OneEuroScalarFilter(2.6, 0.65, 1.0),
        z: new OneEuroScalarFilter(2.0, 0.4, 1.0),
      }));
      this.handFilters.set(key, filters);
    }

    return worldLandmarks.map((lm, idx) => {
      const f = filters![idx];
      return {
        x: f.x.filter(lm.x, timestampMs),
        y: f.y.filter(lm.y, timestampMs),
        z: f.z.filter(lm.z, timestampMs),
        visibility: lm.visibility,
      };
    });
  }
}
