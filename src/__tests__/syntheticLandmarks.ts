import type { Landmark, NormalizedLandmark } from '@mediapipe/tasks-vision';

/**
 * SYNTHETIC LANDMARK FIXTURES FOR AUTOMATED UNIT TESTS ONLY.
 * Never import or feed these fixtures into live webcam application paths.
 */

export function toNormalizedLandmarks(
  points: Array<{ x: number; y: number; z: number }>
): NormalizedLandmark[] {
  return points.map((p) => ({
    x: p.x,
    y: p.y,
    z: p.z,
    visibility: 1,
  }));
}

export function toWorldLandmarks(
  points: Array<{ x: number; y: number; z: number }>
): Landmark[] {
  return points.map((p) => ({
    x: (p.x - 0.5) * 0.25,
    y: (p.y - 0.5) * 0.25,
    z: p.z * 0.25,
    visibility: 1,
  }));
}

/**
 * Generates an upright Open Palm synthetic hand in MediaPipe image space (-Y is up).
 */
export function createSyntheticOpenPalm(offsetX = 0.5, offsetY = 0.72): NormalizedLandmark[] {
  const raw = [
    // 0: Wrist
    { x: offsetX, y: offsetY, z: 0 },
    // 1..4: Thumb (extended up-left)
    { x: offsetX - 0.05, y: offsetY - 0.04, z: -0.01 },
    { x: offsetX - 0.09, y: offsetY - 0.09, z: -0.015 },
    { x: offsetX - 0.13, y: offsetY - 0.14, z: -0.02 },
    { x: offsetX - 0.17, y: offsetY - 0.19, z: -0.025 },
    // 5..8: Index (extended straight up)
    { x: offsetX - 0.05, y: offsetY - 0.16, z: 0 },
    { x: offsetX - 0.06, y: offsetY - 0.24, z: 0 },
    { x: offsetX - 0.065, y: offsetY - 0.30, z: 0 },
    { x: offsetX - 0.07, y: offsetY - 0.36, z: 0 },
    // 9..12: Middle (extended straight up)
    { x: offsetX, y: offsetY - 0.17, z: 0 },
    { x: offsetX, y: offsetY - 0.26, z: 0 },
    { x: offsetX, y: offsetY - 0.33, z: 0 },
    { x: offsetX, y: offsetY - 0.39, z: 0 },
    // 13..16: Ring (extended straight up)
    { x: offsetX + 0.045, y: offsetY - 0.16, z: 0 },
    { x: offsetX + 0.055, y: offsetY - 0.24, z: 0 },
    { x: offsetX + 0.06, y: offsetY - 0.30, z: 0 },
    { x: offsetX + 0.065, y: offsetY - 0.35, z: 0 },
    // 17..20: Pinky (extended straight up)
    { x: offsetX + 0.085, y: offsetY - 0.14, z: 0 },
    { x: offsetX + 0.10, y: offsetY - 0.20, z: 0 },
    { x: offsetX + 0.11, y: offsetY - 0.25, z: 0 },
    { x: offsetX + 0.12, y: offsetY - 0.29, z: 0 },
  ];
  return toNormalizedLandmarks(raw);
}

function curlFinger(
  mcp: { x: number; y: number; z: number },
  wrist: { x: number; y: number; z: number }
) {
  return [
    mcp,
    { x: mcp.x, y: mcp.y - 0.03, z: -0.04 },
    { x: (mcp.x + wrist.x) / 2, y: mcp.y + 0.04, z: -0.05 },
    { x: wrist.x + (mcp.x - wrist.x) * 0.4, y: wrist.y - 0.04, z: -0.03 },
  ];
}

export function createSyntheticClosedFist(offsetX = 0.5, offsetY = 0.72): NormalizedLandmark[] {
  const wrist = { x: offsetX, y: offsetY, z: 0 };
  const raw = [
    wrist,
    // Curled thumb tucked across palm near index/middle MCP
    { x: offsetX - 0.04, y: offsetY - 0.04, z: -0.01 },
    { x: offsetX - 0.04, y: offsetY - 0.09, z: -0.025 },
    { x: offsetX - 0.01, y: offsetY - 0.11, z: -0.04 },
    { x: offsetX + 0.02, y: offsetY - 0.10, z: -0.05 },
    ...curlFinger({ x: offsetX - 0.05, y: offsetY - 0.16, z: 0 }, wrist),
    ...curlFinger({ x: offsetX, y: offsetY - 0.17, z: 0 }, wrist),
    ...curlFinger({ x: offsetX + 0.045, y: offsetY - 0.16, z: 0 }, wrist),
    ...curlFinger({ x: offsetX + 0.085, y: offsetY - 0.14, z: 0 }, wrist),
  ];
  return toNormalizedLandmarks(raw);
}

export function createSyntheticPointingUp(offsetX = 0.5, offsetY = 0.72): NormalizedLandmark[] {
  const fist = createSyntheticClosedFist(offsetX, offsetY);
  // Extend index finger straight up (indices 5..8)
  fist[5] = { x: offsetX - 0.05, y: offsetY - 0.16, z: 0, visibility: 1 };
  fist[6] = { x: offsetX - 0.055, y: offsetY - 0.24, z: 0, visibility: 1 };
  fist[7] = { x: offsetX - 0.058, y: offsetY - 0.31, z: 0, visibility: 1 };
  fist[8] = { x: offsetX - 0.06, y: offsetY - 0.38, z: 0, visibility: 1 };
  return fist;
}

export function createSyntheticVictorySign(offsetX = 0.5, offsetY = 0.72): NormalizedLandmark[] {
  const pointing = createSyntheticPointingUp(offsetX, offsetY);
  // Spread index slightly left and extend middle slightly right
  pointing[6] = { x: offsetX - 0.07, y: offsetY - 0.24, z: 0, visibility: 1 };
  pointing[7] = { x: offsetX - 0.09, y: offsetY - 0.31, z: 0, visibility: 1 };
  pointing[8] = { x: offsetX - 0.11, y: offsetY - 0.37, z: 0, visibility: 1 };

  pointing[9] = { x: offsetX, y: offsetY - 0.17, z: 0, visibility: 1 };
  pointing[10] = { x: offsetX + 0.02, y: offsetY - 0.25, z: 0, visibility: 1 };
  pointing[11] = { x: offsetX + 0.035, y: offsetY - 0.32, z: 0, visibility: 1 };
  pointing[12] = { x: offsetX + 0.05, y: offsetY - 0.39, z: 0, visibility: 1 };
  return pointing;
}

export function createSyntheticThumbsUp(offsetX = 0.5, offsetY = 0.72): NormalizedLandmark[] {
  const fist = createSyntheticClosedFist(offsetX, offsetY);
  // Thumb extended straight upward
  fist[1] = { x: offsetX - 0.04, y: offsetY - 0.06, z: 0, visibility: 1 };
  fist[2] = { x: offsetX - 0.06, y: offsetY - 0.14, z: 0, visibility: 1 };
  fist[3] = { x: offsetX - 0.065, y: offsetY - 0.22, z: 0, visibility: 1 };
  fist[4] = { x: offsetX - 0.07, y: offsetY - 0.30, z: 0, visibility: 1 };
  return fist;
}

export function createSyntheticThumbsDown(offsetX = 0.5, offsetY = 0.4): NormalizedLandmark[] {
  const fist = createSyntheticClosedFist(offsetX, offsetY);
  // Thumb extended straight downward (+Y)
  fist[1] = { x: offsetX - 0.04, y: offsetY + 0.04, z: 0, visibility: 1 };
  fist[2] = { x: offsetX - 0.06, y: offsetY + 0.11, z: 0, visibility: 1 };
  fist[3] = { x: offsetX - 0.065, y: offsetY + 0.18, z: 0, visibility: 1 };
  fist[4] = { x: offsetX - 0.07, y: offsetY + 0.26, z: 0, visibility: 1 };
  return fist;
}

/**
 * Creates an Open Palm variant where thumb tip (#4) and index tip (#8) are separated by a controllable normalized distance.
 * palmScale for this synthetic hand is ~0.17 (wrist 0 to middle MCP 9).
 */
export function createSyntheticPinchWithTipGap(
  gapNormalizedToPalm: number,
  offsetX = 0.5,
  offsetY = 0.72
): NormalizedLandmark[] {
  const palm = createSyntheticOpenPalm(offsetX, offsetY);
  // Set pinch meeting midpoint around (offsetX - 0.08, offsetY - 0.24)
  const palmScale = 0.17;
  const worldGap = gapNormalizedToPalm * palmScale;
  const midX = offsetX - 0.08;
  const midY = offsetY - 0.24;

  // Adjust thumb joints toward midpoint
  palm[2] = { x: offsetX - 0.07, y: offsetY - 0.10, z: -0.01, visibility: 1 };
  palm[3] = { x: offsetX - 0.08, y: offsetY - 0.17, z: -0.01, visibility: 1 };
  palm[4] = { x: midX - worldGap / 2, y: midY, z: 0, visibility: 1 };

  // Adjust index joints toward midpoint (middle, ring, pinky stay extended)
  palm[6] = { x: offsetX - 0.055, y: offsetY - 0.21, z: -0.02, visibility: 1 };
  palm[7] = { x: offsetX - 0.068, y: offsetY - 0.23, z: -0.01, visibility: 1 };
  palm[8] = { x: midX + worldGap / 2, y: midY, z: 0, visibility: 1 };
  return palm;
}
