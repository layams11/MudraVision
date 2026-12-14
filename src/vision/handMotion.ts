import type {
  HandMotionMetrics,
  MovementDirectionLabel,
  Point2D,
  Point3D,
} from '../types/handFeatures';
import { computePalmScale, distance2D } from './geometry';

export interface HandMotionHistory {
  lastCenter: Point2D;
  lastTimestampMs: number;
  smoothedSpeed: number;
}

function classifyDirectionLabel(
  vx: number,
  vy: number,
  speed: number,
  threshold: number
): MovementDirectionLabel {
  if (speed < threshold) {
    return 'Stationary';
  }

  const angleDeg = (Math.atan2(vy, vx) * 180) / Math.PI;
  if (angleDeg >= -22.5 && angleDeg < 22.5) return 'Right';
  if (angleDeg >= 22.5 && angleDeg < 67.5) return 'Down-Right';
  if (angleDeg >= 67.5 && angleDeg < 112.5) return 'Down';
  if (angleDeg >= 112.5 && angleDeg < 157.5) return 'Down-Left';
  if (angleDeg >= 157.5 || angleDeg < -157.5) return 'Left';
  if (angleDeg >= -157.5 && angleDeg < -112.5) return 'Up-Left';
  if (angleDeg >= -112.5 && angleDeg < -67.5) return 'Up';
  return 'Up-Right';
}

/**
 * Computes hand movement metrics in normalized image coordinates per second.
 * Never reports physical m/s because webcam depth/intrinsics are uncalibrated.
 */
export function computeHandMotion(
  handCenterImage: Point2D,
  imageLandmarks: ReadonlyArray<Point3D>,
  timestampMs: number,
  movementSensitivity: number,
  previous: HandMotionHistory | undefined
): { metrics: HandMotionMetrics; nextHistory: HandMotionHistory } {
  const imagePalmScale = computePalmScale(imageLandmarks) ?? 0;
  // Relative scale compared to unit normalized image diagonal (sqrt(2)).
  const relativeHandScale = imagePalmScale / Math.SQRT2;

  if (!previous) {
    return {
      metrics: {
        speedNormPerSec: 0,
        smoothedSpeedNormPerSec: 0,
        velocityVectorNorm: { x: 0, y: 0 },
        movementDirection: 'Stationary',
        isMoving: false,
        relativeHandScale,
        speedUnit: 'norm-units/s',
      },
      nextHistory: {
        lastCenter: handCenterImage,
        lastTimestampMs: timestampMs,
        smoothedSpeed: 0,
      },
    };
  }

  const dtSec = (timestampMs - previous.lastTimestampMs) / 1000;
  if (!Number.isFinite(dtSec) || dtSec <= 0.001) {
    const isMoving = previous.smoothedSpeed >= movementSensitivity;
    return {
      metrics: {
        speedNormPerSec: previous.smoothedSpeed,
        smoothedSpeedNormPerSec: previous.smoothedSpeed,
        velocityVectorNorm: { x: 0, y: 0 },
        movementDirection: isMoving ? 'Stationary' : 'Stationary',
        isMoving,
        relativeHandScale,
        speedUnit: 'norm-units/s',
      },
      nextHistory: previous,
    };
  }

  const dx = handCenterImage.x - previous.lastCenter.x;
  const dy = handCenterImage.y - previous.lastCenter.y;
  const dist = distance2D(handCenterImage, previous.lastCenter);
  const speedNormPerSec = dist / dtSec;
  const vx = dx / dtSec;
  const vy = dy / dtSec;

  // Exponential smoothing with alpha adapted softly to frame delta
  const alpha = Math.min(0.65, Math.max(0.2, dtSec * 8));
  const smoothedSpeedNormPerSec =
    previous.smoothedSpeed * (1 - alpha) + speedNormPerSec * alpha;

  const isMoving = smoothedSpeedNormPerSec >= movementSensitivity;
  const movementDirection = classifyDirectionLabel(
    vx,
    vy,
    smoothedSpeedNormPerSec,
    movementSensitivity
  );

  return {
    metrics: {
      speedNormPerSec,
      smoothedSpeedNormPerSec,
      velocityVectorNorm: { x: vx, y: vy },
      movementDirection,
      isMoving,
      relativeHandScale,
      speedUnit: 'norm-units/s',
    },
    nextHistory: {
      lastCenter: handCenterImage,
      lastTimestampMs: timestampMs,
      smoothedSpeed: smoothedSpeedNormPerSec,
    },
  };
}
