import type { FingerName } from '../types/handFeatures';
import type { OverlayRenderOptions } from '../types/vision';
import {
  computeBoundsDirtyRect,
  type DirtyRect,
  type DirtyRectDiff,
  type DirtyRectTracker,
} from './dirtyRect';

export type AnyCanvas2DContext =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D;

export interface SerializablePinchState {
  active: boolean;
  nearProximity: boolean;
  normalizedDistance: number;
}

/**
 * Compact, structured-clone-friendly hand frame payload shared by both the
 * OffscreenCanvas Web Worker and the main-thread fallback renderer.
 */
export interface RenderHandPayload {
  handedness: 'Left' | 'Right' | 'Unknown';
  /** Flat [x0, y0, x1, y1, ...] normalized coordinates (length = 2 * landmarkCount). */
  coords: Float32Array;
  landmarkCount: number;
  thumbIndexPinch: SerializablePinchState | null;
  thumbMiddlePinch: SerializablePinchState | null;
  /** Optional rounded joint angles indexed by FINGER_ANGLE_JOINTS order; NaN if unavailable. */
  fingerAnglesDeg: Float32Array | null;
}

export interface RenderFramePayload {
  videoWidth: number;
  videoHeight: number;
  hands: RenderHandPayload[];
  options: OverlayRenderOptions;
}

export interface RenderFrameResult {
  diff: DirtyRectDiff;
  renderMs: number;
}

/**
 * Standard MediaPipe 21-landmark hand bone topology.
 * Kept static here so the OffscreenCanvas Web Worker never pulls in WASM.
 */
export const STATIC_HAND_CONNECTIONS: ReadonlyArray<readonly [number, number]> =
  [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [0, 5],
    [5, 6],
    [6, 7],
    [7, 8],
    [5, 9],
    [9, 10],
    [10, 11],
    [11, 12],
    [9, 13],
    [13, 14],
    [14, 15],
    [15, 16],
    [13, 17],
    [0, 17],
    [17, 18],
    [18, 19],
    [19, 20],
  ];

interface HandPalette {
  connectorStroke: string;
  haloStroke: string;
  jointFill: string;
  jointHalo: string;
  selectedRing: string;
  labelBg: string;
  labelText: string;
  pinchActiveStroke: string;
  pinchNearStroke: string;
}

const TURQUOISE_HAND_PALETTE: HandPalette = {
  connectorStroke: 'rgba(46, 230, 184, 0.94)',
  haloStroke: 'rgba(46, 230, 184, 0.22)',
  jointFill: '#DCFFF6',
  jointHalo: 'rgba(46, 230, 184, 0.28)',
  selectedRing: '#FFFFFF',
  labelBg: 'rgba(9, 12, 18, 0.9)',
  labelText: '#DCFFF6',
  pinchActiveStroke: '#2EE6B8',
  pinchNearStroke: 'rgba(46, 230, 184, 0.42)',
};

const CORAL_HAND_PALETTE: HandPalette = {
  connectorStroke: 'rgba(255, 122, 89, 0.94)',
  haloStroke: 'rgba(255, 122, 89, 0.22)',
  jointFill: '#FFE0D6',
  jointHalo: 'rgba(255, 122, 89, 0.28)',
  selectedRing: '#FFFFFF',
  labelBg: 'rgba(9, 12, 18, 0.9)',
  labelText: '#FFE0D6',
  pinchActiveStroke: '#FF7A59',
  pinchNearStroke: 'rgba(255, 122, 89, 0.42)',
};

const FINGERTIP_INDICES = new Set([4, 8, 12, 16, 20]);

const FINGERTIP_LABELS: Record<number, string> = {
  4: 'THM',
  8: 'IDX',
  12: 'MID',
  16: 'RNG',
  20: 'PNK',
};

export const FINGER_ANGLE_JOINTS: ReadonlyArray<{
  finger: FingerName;
  jointIndex: number;
}> = [
  { finger: 'thumb', jointIndex: 3 },
  { finger: 'index', jointIndex: 6 },
  { finger: 'middle', jointIndex: 10 },
  { finger: 'ring', jointIndex: 14 },
  { finger: 'pinky', jointIndex: 18 },
];

const TWO_PI = Math.PI * 2;
const MAX_HANDS = 4;

// Pre-allocated projected coordinate buffers to avoid per-frame allocations.
const projectedXBuffers: Float32Array[] = Array.from(
  { length: MAX_HANDS },
  () => new Float32Array(21)
);
const projectedYBuffers: Float32Array[] = Array.from(
  { length: MAX_HANDS },
  () => new Float32Array(21)
);

function selectHandPalette(
  handedness: 'Left' | 'Right' | 'Unknown',
  index: number
): HandPalette {
  if (handedness === 'Left') return TURQUOISE_HAND_PALETTE;
  if (handedness === 'Right') return CORAL_HAND_PALETTE;
  return index === 0 ? TURQUOISE_HAND_PALETTE : CORAL_HAND_PALETTE;
}

function drawBadgeText(
  ctx: AnyCanvas2DContext,
  text: string,
  x: number,
  y: number,
  bgColor: string,
  textColor: string,
  baseScale: number
): void {
  const padX = 5 * baseScale;
  const textWidth = ctx.measureText(text).width;
  const boxW = textWidth + padX * 2;
  const boxH = 16 * baseScale;
  const boxY = y - boxH * 0.5;

  ctx.fillStyle = bgColor;
  ctx.fillRect(x, boxY, boxW, boxH);

  ctx.fillStyle = textColor;
  ctx.fillText(text, x + padX, y);
}

export function hasAnyVisibleOverlay(options: OverlayRenderOptions): boolean {
  return (
    options.showLandmarks ||
    options.showConnections ||
    options.showPinchLines ||
    options.showFingerAngles ||
    options.showFingertipLabels
  );
}

/**
 * Compute per-hand projected pixel buffers and tight dirty bounding rects
 * with dynamic padding matching enabled strokes, rings, and text badges.
 */
function projectHandsAndComputeRects(
  payload: RenderFramePayload
): {
  handCount: number;
  baseScale: number;
  counts: number[];
  rects: DirtyRect[];
} {
  const { videoWidth: w, videoHeight: h, hands, options } = payload;
  const baseScale = Math.max(0.75, Math.min(w, h) / 720);
  const mirror = options.mirrorHorizontal;

  // Dynamic padding strictly accounts for rendered strokes/rings/badges so
  // dirty-rect clearing never leaves trailing pixel artifacts.
  const hasLeftBadge = options.showFingerAngles;
  const hasRightBadge =
    options.showPinchLines ||
    (options.showIndices && options.showLandmarks) ||
    options.showFingertipLabels;
  const basePad = 14 * baseScale;
  const padLeft = hasLeftBadge ? 52 * baseScale : basePad;
  const padRight = hasRightBadge ? 96 * baseScale : basePad;
  const padTop = options.showFingertipLabels ? 28 * baseScale : basePad;
  const padBottom = basePad;

  const handCount = Math.min(hands.length, MAX_HANDS);
  const counts: number[] = [];
  const rects: DirtyRect[] = [];

  for (let hIdx = 0; hIdx < handCount; hIdx++) {
    const hand = hands[hIdx];
    const count = Math.min(21, hand.landmarkCount, Math.floor(hand.coords.length / 2));
    const xs = projectedXBuffers[hIdx];
    const ys = projectedYBuffers[hIdx];

    for (let i = 0; i < count; i++) {
      const lx = hand.coords[i * 2];
      const ly = hand.coords[i * 2 + 1];
      xs[i] = (mirror ? 1 - lx : lx) * w;
      ys[i] = ly * h;
    }

    counts.push(count);
    const rect = computeBoundsDirtyRect(
      xs,
      ys,
      count,
      w,
      h,
      padLeft,
      padRight,
      padTop,
      padBottom
    );
    if (rect) {
      rects.push(rect);
    }
  }

  return { handCount, baseScale, counts, rects };
}

/**
 * Draw projected hands onto any 2D context (Canvas or OffscreenCanvas) using
 * dirty-rect clears to avoid wiping the entire frame every tick.
 */
export function drawHandFrameWithDirtyRects(
  ctx: AnyCanvas2DContext,
  payload: RenderFramePayload,
  tracker: DirtyRectTracker
): RenderFrameResult {
  const startMs =
    typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { videoWidth: w, videoHeight: h, hands, options } = payload;

  if (w <= 0 || h <= 0) {
    return {
      diff: {
        clearRects: [],
        drawRects: [],
        blitRects: [],
        dirtyAreaPx: 0,
        dirtyAreaRatio: 0,
        isEmpty: true,
      },
      renderMs: 0,
    };
  }

  const shouldDraw = hands.length > 0 && hasAnyVisibleOverlay(options);
  const projected = shouldDraw
    ? projectHandsAndComputeRects(payload)
    : { handCount: 0, baseScale: 1, counts: [], rects: [] };

  const diff = tracker.computeDiff(projected.rects, w, h);

  // Skip Canvas commands completely when both previous and current frames are empty.
  if (diff.isEmpty) {
    const endMs =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    return { diff, renderMs: endMs - startMs };
  }

  // Clear ONLY the previous frame's dirty rectangles (or full canvas on resize).
  for (let i = 0; i < diff.clearRects.length; i++) {
    const r = diff.clearRects[i];
    ctx.clearRect(r.x, r.y, r.width, r.height);
  }

  if (!shouldDraw || projected.handCount === 0) {
    const endMs =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    return { diff, renderMs: endMs - startMs };
  }

  const { baseScale, handCount, counts } = projected;
  const fontSize = Math.round(10.5 * baseScale);
  ctx.font = `500 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'middle';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let hIdx = 0; hIdx < handCount; hIdx++) {
    const hand = hands[hIdx];
    const count = counts[hIdx];
    if (count === 0) continue;

    const palette = selectHandPalette(hand.handedness, hIdx);
    const scratchX = projectedXBuffers[hIdx];
    const scratchY = projectedYBuffers[hIdx];

    // 1. Batched skeleton connections (fast two-pass halo + crisp core)
    if (options.showConnections) {
      ctx.beginPath();
      for (let c = 0; c < STATIC_HAND_CONNECTIONS.length; c++) {
        const [start, end] = STATIC_HAND_CONNECTIONS[c];
        if (start >= count || end >= count) continue;
        ctx.moveTo(scratchX[start], scratchY[start]);
        ctx.lineTo(scratchX[end], scratchY[end]);
      }

      ctx.strokeStyle = palette.haloStroke;
      ctx.lineWidth = 5.5 * baseScale;
      ctx.stroke();

      ctx.strokeStyle = palette.connectorStroke;
      ctx.lineWidth = 1.7 * baseScale;
      ctx.stroke();
    }

    // 2. Pinch proximity vectors
    if (options.showPinchLines && count >= 13) {
      const tx = scratchX[4];
      const ty = scratchY[4];
      const ix = scratchX[8];
      const iy = scratchY[8];
      const mx = scratchX[12];
      const my = scratchY[12];

      const tiPinch = hand.thumbIndexPinch;
      const tmPinch = hand.thumbMiddlePinch;

      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(ix, iy);
      if (tiPinch?.active) {
        ctx.setLineDash([]);
        ctx.strokeStyle = palette.haloStroke;
        ctx.lineWidth = 6 * baseScale;
        ctx.stroke();

        ctx.strokeStyle = palette.pinchActiveStroke;
        ctx.lineWidth = 2.4 * baseScale;
        ctx.stroke();
      } else {
        ctx.setLineDash([4 * baseScale, 4 * baseScale]);
        ctx.strokeStyle = palette.pinchNearStroke;
        ctx.lineWidth = 1.2 * baseScale;
        ctx.stroke();
      }

      if (tiPinch?.active || tiPinch?.nearProximity) {
        drawBadgeText(
          ctx,
          tiPinch.active
            ? `PINCH ${tiPinch.normalizedDistance.toFixed(2)}`
            : tiPinch.normalizedDistance.toFixed(2),
          (tx + ix) * 0.5 + 6 * baseScale,
          (ty + iy) * 0.5,
          palette.labelBg,
          palette.labelText,
          baseScale
        );
      }

      if (tmPinch?.active || tmPinch?.nearProximity) {
        ctx.setLineDash(tmPinch.active ? [] : [4 * baseScale, 4 * baseScale]);
        ctx.strokeStyle = tmPinch.active
          ? palette.pinchActiveStroke
          : palette.pinchNearStroke;
        ctx.lineWidth = (tmPinch.active ? 2 : 1.1) * baseScale;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(mx, my);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // 3. Batched landmark dots (2 draw calls total)
    if (options.showLandmarks) {
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const px = scratchX[i];
        const py = scratchY[i];
        const haloR =
          (i === options.selectedLandmarkIndex
            ? 8.5
            : FINGERTIP_INDICES.has(i) || i === 0
              ? 6.2
              : 4.5) * baseScale;
        ctx.moveTo(px + haloR, py);
        ctx.arc(px, py, haloR, 0, TWO_PI);
      }
      ctx.fillStyle = palette.jointHalo;
      ctx.fill();

      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        if (i === options.selectedLandmarkIndex) continue;
        const px = scratchX[i];
        const py = scratchY[i];
        const r = (FINGERTIP_INDICES.has(i) || i === 0 ? 3.2 : 2.3) * baseScale;
        ctx.moveTo(px + r, py);
        ctx.arc(px, py, r, 0, TWO_PI);
      }
      ctx.fillStyle = palette.jointFill;
      ctx.fill();

      const selIdx = options.selectedLandmarkIndex;
      if (selIdx >= 0 && selIdx < count) {
        const px = scratchX[selIdx];
        const py = scratchY[selIdx];
        const r = 4.2 * baseScale;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, TWO_PI);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(px, py, r + 4.2 * baseScale, 0, TWO_PI);
        ctx.strokeStyle = palette.selectedRing;
        ctx.lineWidth = 1.5 * baseScale;
        ctx.stroke();
      }
    }

    // 4. Optional index & tip badges
    if (options.showIndices && options.showLandmarks) {
      for (let i = 0; i < count; i++) {
        drawBadgeText(
          ctx,
          String(i),
          scratchX[i] + 7 * baseScale,
          scratchY[i],
          palette.labelBg,
          palette.labelText,
          baseScale
        );
      }
    }

    if (options.showFingertipLabels) {
      for (const tipIdx of FINGERTIP_INDICES) {
        if (tipIdx >= count) continue;
        const code = FINGERTIP_LABELS[tipIdx];
        if (!code) continue;
        drawBadgeText(
          ctx,
          code,
          scratchX[tipIdx] +
            (options.showIndices && options.showLandmarks
              ? 28 * baseScale
              : 8 * baseScale),
          scratchY[tipIdx] - (options.showLandmarks ? 10 * baseScale : 0),
          palette.labelBg,
          palette.labelText,
          baseScale
        );
      }
    }

    // 5. Optional joint angle badges
    if (options.showFingerAngles && hand.fingerAnglesDeg) {
      for (let j = 0; j < FINGER_ANGLE_JOINTS.length; j++) {
        const { jointIndex } = FINGER_ANGLE_JOINTS[j];
        if (jointIndex >= count) continue;
        const angleDeg = hand.fingerAnglesDeg[j];
        if (!Number.isFinite(angleDeg)) continue;
        drawBadgeText(
          ctx,
          `${Math.round(angleDeg)}°`,
          scratchX[jointIndex] - 34 * baseScale,
          scratchY[jointIndex],
          palette.labelBg,
          '#F3F5F8',
          baseScale
        );
      }
    }
  }

  const endMs =
    typeof performance !== 'undefined' ? performance.now() : Date.now();
  return { diff, renderMs: endMs - startMs };
}

/**
 * Clear only the regions touched by the previous frame rather than wiping the
 * entire canvas buffer.
 */
export function clearDirtyRegionsOnly(
  ctx: AnyCanvas2DContext,
  tracker: DirtyRectTracker,
  canvasWidth: number,
  canvasHeight: number
): void {
  const prev = tracker.consumePrevRects();
  if (prev.length === 0) return;

  for (let i = 0; i < prev.length; i++) {
    const r = prev[i];
    const x = Math.max(0, r.x);
    const y = Math.max(0, r.y);
    const w = Math.min(canvasWidth - x, r.width);
    const h = Math.min(canvasHeight - y, r.height);
    if (w > 0 && h > 0) {
      ctx.clearRect(x, y, w, h);
    }
  }
}
