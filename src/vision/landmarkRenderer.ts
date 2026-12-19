import { HandLandmarker, type NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { FingerName, TrackedHandState } from '../types/handFeatures';
import type { DetectedHandData, OverlayRenderOptions } from '../types/vision';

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

const FINGER_ANGLE_JOINTS: Array<{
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
const HAND_CONNECTIONS = HandLandmarker.HAND_CONNECTIONS;

function selectHandPalette(
  hand: DetectedHandData,
  index: number
): HandPalette {
  if (hand.handedness === 'Left') return TURQUOISE_HAND_PALETTE;
  if (hand.handedness === 'Right') return CORAL_HAND_PALETTE;
  return index === 0 ? TURQUOISE_HAND_PALETTE : CORAL_HAND_PALETTE;
}

function drawBadgeText(
  ctx: CanvasRenderingContext2D,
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

export function clearLandmarkCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

// Reusable coordinate scratch buffer to avoid 42 object allocations per frame.
const scratchX = new Float32Array(21);
const scratchY = new Float32Array(21);

/**
 * High-performance Canvas 2D hand skeleton renderer.
 * Eliminates expensive ctx.shadowBlur filters and per-landmark save/restore calls
 * by using batched paths and two-pass soft vector halos for lag-free 60fps overlays.
 */
export function renderHandLandmarks(
  canvas: HTMLCanvasElement,
  videoWidth: number,
  videoHeight: number,
  hands: DetectedHandData[],
  options: OverlayRenderOptions,
  trackedHands?: TrackedHandState[]
): void {
  if (videoWidth <= 0 || videoHeight <= 0) return;

  if (canvas.width !== videoWidth || canvas.height !== videoHeight) {
    canvas.width = videoWidth;
    canvas.height = videoHeight;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (
    hands.length === 0 ||
    (!options.showLandmarks &&
      !options.showConnections &&
      !options.showPinchLines &&
      !options.showFingerAngles &&
      !options.showFingertipLabels)
  ) {
    return;
  }

  const baseScale = Math.max(0.75, Math.min(w, h) / 720);
  const mirror = options.mirrorHorizontal;
  const fontSize = Math.round(10.5 * baseScale);
  ctx.font = `500 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'middle';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let hIdx = 0; hIdx < hands.length; hIdx++) {
    const hand = hands[hIdx];
    const tracked = trackedHands?.[hIdx];
    const palette = selectHandPalette(hand, hIdx);
    const landmarks: ReadonlyArray<NormalizedLandmark> =
      options.smoothLandmarks &&
      tracked?.smoothedLandmarks &&
      tracked.smoothedLandmarks.length === hand.landmarks.length
        ? tracked.smoothedLandmarks
        : hand.landmarks;

    const count = Math.min(21, landmarks.length);
    for (let i = 0; i < count; i++) {
      const lm = landmarks[i];
      scratchX[i] = (mirror ? 1 - lm.x : lm.x) * w;
      scratchY[i] = lm.y * h;
    }

    // 1. Batched skeleton connections (fast two-pass halo + crisp core, zero shadowBlur)
    if (options.showConnections) {
      ctx.beginPath();
      for (let c = 0; c < HAND_CONNECTIONS.length; c++) {
        const conn = HAND_CONNECTIONS[c];
        if (conn.start >= count || conn.end >= count) continue;
        ctx.moveTo(scratchX[conn.start], scratchY[conn.start]);
        ctx.lineTo(scratchX[conn.end], scratchY[conn.end]);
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

      const tiPinch = tracked?.features.relationships.thumbIndexPinch;
      const tmPinch = tracked?.features.relationships.thumbMiddlePinch;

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

    // 3. Batched landmark dots (2 draw calls total instead of 42!)
    if (options.showLandmarks) {
      // Halo pass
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

      // Core dot pass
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

      // Selected landmark highlight ring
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
          scratchX[tipIdx] + (options.showIndices && options.showLandmarks ? 28 * baseScale : 8 * baseScale),
          scratchY[tipIdx] - (options.showLandmarks ? 10 * baseScale : 0),
          palette.labelBg,
          palette.labelText,
          baseScale
        );
      }
    }

    // 5. Optional joint angle badges
    if (options.showFingerAngles && tracked?.features.valid) {
      for (let j = 0; j < FINGER_ANGLE_JOINTS.length; j++) {
        const { finger, jointIndex } = FINGER_ANGLE_JOINTS[j];
        if (jointIndex >= count) continue;
        const angleDeg = tracked.features.fingers[finger].angles.pipOrIpAngleDeg;
        if (angleDeg === null) continue;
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
}
