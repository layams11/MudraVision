import type { Point2D, Point3D } from '../types/handFeatures';

const EPSILON = 1e-6;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function isValidPoint2D(point: Partial<Point2D> | undefined | null): point is Point2D {
  return (
    Boolean(point) &&
    typeof point?.x === 'number' &&
    typeof point?.y === 'number' &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y)
  );
}

export function isValidPoint3D(point: Partial<Point3D> | undefined | null): point is Point3D {
  return (
    isValidPoint2D(point) &&
    typeof (point as Partial<Point3D>).z === 'number' &&
    Number.isFinite((point as Partial<Point3D>).z as number)
  );
}

export function isValidLandmarkList(
  landmarks: ReadonlyArray<Partial<Point3D>> | undefined | null,
  expectedCount = 21
): landmarks is ReadonlyArray<Point3D> {
  if (!Array.isArray(landmarks) || landmarks.length < expectedCount) {
    return false;
  }
  for (let i = 0; i < expectedCount; i++) {
    if (!isValidPoint3D(landmarks[i])) {
      return false;
    }
  }
  return true;
}

export function subtractVectors(a: Point3D, b: Point3D): Point3D {
  return {
    x: a.x - b.x,
    y: a.y - b.y,
    z: a.z - b.z,
  };
}

export function addVectors(a: Point3D, b: Point3D): Point3D {
  return {
    x: a.x + b.x,
    y: a.y + b.y,
    z: a.z + b.z,
  };
}

export function scaleVector(v: Point3D, scalar: number): Point3D {
  if (!Number.isFinite(scalar)) {
    return { x: 0, y: 0, z: 0 };
  }
  return {
    x: v.x * scalar,
    y: v.y * scalar,
    z: v.z * scalar,
  };
}

export function magnitude2D(v: Point2D): number {
  return Math.hypot(v.x, v.y);
}

export function magnitude3D(v: Point3D): number {
  return Math.hypot(v.x, v.y, v.z);
}

export function distance2D(a: Point2D, b: Point2D): number {
  if (!isValidPoint2D(a) || !isValidPoint2D(b)) return 0;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function distance3D(a: Point3D, b: Point3D): number {
  if (!isValidPoint3D(a) || !isValidPoint3D(b)) return 0;
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function dotProduct(a: Point3D, b: Point3D): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function crossProduct(a: Point3D, b: Point3D): Point3D {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function normalizeVector(v: Point3D): Point3D | null {
  const mag = magnitude3D(v);
  if (!Number.isFinite(mag) || mag < EPSILON) {
    return null;
  }
  return {
    x: v.x / mag,
    y: v.y / mag,
    z: v.z / mag,
  };
}

export function angleBetweenVectorsRad(a: Point3D, b: Point3D): number | null {
  const magA = magnitude3D(a);
  const magB = magnitude3D(b);
  if (
    !Number.isFinite(magA) ||
    !Number.isFinite(magB) ||
    magA < EPSILON ||
    magB < EPSILON
  ) {
    return null;
  }
  const cosTheta = clamp(dotProduct(a, b) / (magA * magB), -1, 1);
  return Math.acos(cosTheta);
}

export function angleBetweenVectorsDeg(a: Point3D, b: Point3D): number | null {
  const rad = angleBetweenVectorsRad(a, b);
  if (rad === null) return null;
  return (rad * 180) / Math.PI;
}

/**
 * Calculates the interior joint angle ∠ABC in degrees (0° = fully folded back, 180° = straight line).
 * Returns null if points are invalid or vectors BA/BC are degenerate.
 */
export function calculateJointAngleDeg(
  pointA: Point3D,
  vertexB: Point3D,
  pointC: Point3D
): number | null {
  if (
    !isValidPoint3D(pointA) ||
    !isValidPoint3D(vertexB) ||
    !isValidPoint3D(pointC)
  ) {
    return null;
  }
  const ba = subtractVectors(pointA, vertexB);
  const bc = subtractVectors(pointC, vertexB);
  return angleBetweenVectorsDeg(ba, bc);
}

/**
 * Computes a rotation-resilient palm scale from MediaPipe landmarks:
 * Combines Wrist (#0) -> Middle MCP (#9) and Index MCP (#5) -> Pinky MCP (#17).
 * Returns null if the hand geometry is degenerate.
 */
export function computePalmScale(landmarks: ReadonlyArray<Point3D>): number | null {
  if (!isValidLandmarkList(landmarks, 21)) {
    return null;
  }
  const wristToMiddleMcp = distance3D(landmarks[0], landmarks[9]);
  const palmBreadth = distance3D(landmarks[5], landmarks[17]);
  const scale = Math.max(wristToMiddleMcp, palmBreadth);
  if (!Number.isFinite(scale) || scale < EPSILON) {
    return null;
  }
  return scale;
}

export function computePalmCenter(landmarks: ReadonlyArray<Point3D>): Point3D {
  // Average of Wrist (0), Index MCP (5), Middle MCP (9), Ring MCP (13), Pinky MCP (17)
  const indices = [0, 5, 9, 13, 17];
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  let count = 0;
  for (const idx of indices) {
    const pt = landmarks[idx];
    if (isValidPoint3D(pt)) {
      sumX += pt.x;
      sumY += pt.y;
      sumZ += pt.z;
      count++;
    }
  }
  if (count === 0) {
    return { x: 0, y: 0, z: 0 };
  }
  return {
    x: sumX / count,
    y: sumY / count,
    z: sumZ / count,
  };
}

/**
 * Transforms 21 landmarks into an orthonormal, scale-normalized palm-relative frame:
 * - Origin: palm center (mean of wrist + 4 MCP knuckles)
 * - Y-axis: unit vector from Wrist (#0) toward Middle MCP (#9)
 * - X-axis: unit vector across palm from Pinky MCP (#17) toward Index MCP (#5), orthogonalized
 * - Z-axis: cross(X, Y) normal to the palm plane
 * - Scale: divided by palmScale
 */
export function transformToPalmRelativeCoordinates(
  landmarks: ReadonlyArray<Point3D>,
  palmScale: number,
  handedness: 'Left' | 'Right' | 'Unknown' = 'Unknown'
): Point3D[] {
  if (!isValidLandmarkList(landmarks, 21) || palmScale < EPSILON) {
    return [];
  }

  const origin = computePalmCenter(landmarks);
  const yRaw = subtractVectors(landmarks[9], landmarks[0]);
  const yAxis = normalizeVector(yRaw);
  const acrossRaw = subtractVectors(landmarks[5], landmarks[17]);

  if (!yAxis) {
    return landmarks.map((pt) =>
      scaleVector(subtractVectors(pt, origin), 1 / palmScale)
    );
  }

  // Orthogonalize across vector against yAxis (+X points from ulnar pinky toward radial index)
  const proj = dotProduct(acrossRaw, yAxis);
  const xOrtho = subtractVectors(acrossRaw, scaleVector(yAxis, proj));
  const xAxis = normalizeVector(xOrtho);

  if (!xAxis) {
    return landmarks.map((pt) =>
      scaleVector(subtractVectors(pt, origin), 1 / palmScale)
    );
  }

  const rawZ =
    handedness === 'Right'
      ? crossProduct(yAxis, xAxis)
      : crossProduct(xAxis, yAxis);
  const zAxis = normalizeVector(rawZ) ?? {
    x: 0,
    y: 0,
    z: 1,
  };

  return landmarks.map((pt) => {
    const rel = subtractVectors(pt, origin);
    return {
      x: dotProduct(rel, xAxis) / palmScale,
      y: dotProduct(rel, yAxis) / palmScale,
      z: dotProduct(rel, zAxis) / palmScale,
    };
  });
}
