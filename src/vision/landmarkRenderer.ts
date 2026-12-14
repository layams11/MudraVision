import { HandLandmarker, type NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { FingerName, TrackedHandState } from '../types/handFeatures';
import type { DetectedHandData, OverlayRenderOptions } from '../types/vision';

interface HandPalette {
  connectorStroke: string;
  glowColor: string;
  jointFill: string;
  jointStroke: string;
  selectedRing: string;
  labelBg: string;
  labelText: string;
  pinchActiveStroke: string;
  pinchNearStroke: string;
}

const TURQUOISE_HAND_PALETTE: HandPalette = {
  connectorStroke: 'rgba(50, 245, 200, 0.92)',
  glowColor: 'rgba(50, 245, 200, 0.58)',
  jointFill: '#C7FFF1',
  jointStroke: '#32F5C8',
  selectedRing: '#FFFFFF',
  labelBg: 'rgba(11, 14, 19, 0.84)',
  labelText: '#C7FFF1',
  pinchActiveStroke: '#32F5C8',
  pinchNearStroke: 'rgba(50, 245, 200, 0.48)',
};

const CORAL_HAND_PALETTE: HandPalette = {
  connectorStroke: 'rgba(255, 122, 89, 0.92)',
  glowColor: 'rgba(255, 122, 89, 0.58)',
  jointFill: '#FFD8CC',
  jointStroke: '#FF7A59',
  selectedRing: '#FFFFFF',
  labelBg: 'rgba(11, 14, 19, 0.84)',
  labelText: '#FFD8CC',
  pinchActiveStroke: '#FF7A59',
  pinchNearStroke: 'rgba(255, 122, 89, 0.48)',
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

function selectHandPalette(
  hand: DetectedHandData,
  index: number
): HandPalette {
  if (hand.handedness === 'Left') return TURQUOISE_HAND_PALETTE;
  if (hand.handedness === 'Right') return CORAL_HAND_PALETTE;
  return index === 0 ? TURQUOISE_HAND_PALETTE : CORAL_HAND_PALETTE;
}

function toCanvasPoint(
  landmark: NormalizedLandmark,
  width: number,
  height: number,
  mirrorHorizontal: boolean
): { x: number; y: number } {
  const normalizedX = mirrorHorizontal ? 1 - landmark.x : landmark.x;
  return {
    x: normalizedX * width,
    y: landmark.y * height,
  };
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
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.font = `500 ${Math.round(11 * baseScale)}px "JetBrains Mono", monospace`;
  const textMetrics = ctx.measureText(text);
  const padX = 5 * baseScale;
  const boxW = textMetrics.width + padX * 2;
  const boxH = 17 * baseScale;
  const boxY = y - boxH / 2;

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(x, boxY, boxW, boxH, 4 * baseScale);
  ctx.fill();

  ctx.fillStyle = textColor;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y);
  ctx.restore();
}

export function clearLandmarkCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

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

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const nothingVisible =
    !options.showLandmarks &&
    !options.showConnections &&
    !options.showPinchLines &&
    !options.showFingerAngles &&
    !options.showFingertipLabels;

  if (nothingVisible) {
    return;
  }

  const baseScale = Math.max(0.75, Math.min(videoWidth, videoHeight) / 720);
  const connections = HandLandmarker.HAND_CONNECTIONS;

  for (let hIdx = 0; hIdx < hands.length; hIdx++) {
    const hand = hands[hIdx];
    const tracked = trackedHands?.[hIdx];
    const palette = selectHandPalette(hand, hIdx);
    const landmarks =
      options.smoothLandmarks &&
      tracked?.smoothedLandmarks &&
      tracked.smoothedLandmarks.length === hand.landmarks.length
        ? tracked.smoothedLandmarks
        : hand.landmarks;

    if (options.showConnections) {
      ctx.save();
      ctx.lineWidth = 1.75 * baseScale;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = palette.connectorStroke;
      ctx.shadowColor = palette.glowColor;
      ctx.shadowBlur = 9 * baseScale;

      ctx.beginPath();
      for (const connection of connections) {
        const start = landmarks[connection.start];
        const end = landmarks[connection.end];
        if (!start || !end) continue;

        const p1 = toCanvasPoint(
          start,
          canvas.width,
          canvas.height,
          options.mirrorHorizontal
        );
        const p2 = toCanvasPoint(
          end,
          canvas.width,
          canvas.height,
          options.mirrorHorizontal
        );

        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    if (options.showPinchLines && landmarks.length >= 13) {
      const thumbTip = toCanvasPoint(
        landmarks[4],
        canvas.width,
        canvas.height,
        options.mirrorHorizontal
      );
      const indexTip = toCanvasPoint(
        landmarks[8],
        canvas.width,
        canvas.height,
        options.mirrorHorizontal
      );
      const middleTip = toCanvasPoint(
        landmarks[12],
        canvas.width,
        canvas.height,
        options.mirrorHorizontal
      );

      const tiPinch = tracked?.features.relationships.thumbIndexPinch;
      const tmPinch = tracked?.features.relationships.thumbMiddlePinch;

      ctx.save();
      ctx.lineCap = 'round';
      if (tiPinch?.active) {
        ctx.strokeStyle = palette.pinchActiveStroke;
        ctx.shadowColor = palette.glowColor;
        ctx.shadowBlur = 12 * baseScale;
        ctx.lineWidth = 2.8 * baseScale;
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = palette.pinchNearStroke;
        ctx.lineWidth = 1.4 * baseScale;
        ctx.setLineDash([5 * baseScale, 4 * baseScale]);
      }
      ctx.beginPath();
      ctx.moveTo(thumbTip.x, thumbTip.y);
      ctx.lineTo(indexTip.x, indexTip.y);
      ctx.stroke();

      if (tiPinch?.active || tiPinch?.nearProximity) {
        const midX = (thumbTip.x + indexTip.x) / 2;
        const midY = (thumbTip.y + indexTip.y) / 2;
        drawBadgeText(
          ctx,
          tiPinch.active
            ? `PINCH ${tiPinch.normalizedDistance.toFixed(2)}`
            : tiPinch.normalizedDistance.toFixed(2),
          midX + 6 * baseScale,
          midY,
          palette.labelBg,
          palette.labelText,
          baseScale
        );
      }

      if (tmPinch?.active || tmPinch?.nearProximity) {
        ctx.strokeStyle = tmPinch.active
          ? palette.pinchActiveStroke
          : palette.pinchNearStroke;
        ctx.lineWidth = tmPinch.active ? 2.2 * baseScale : 1.2 * baseScale;
        ctx.setLineDash(tmPinch.active ? [] : [4 * baseScale, 4 * baseScale]);
        ctx.beginPath();
        ctx.moveTo(thumbTip.x, thumbTip.y);
        ctx.lineTo(middleTip.x, middleTip.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (options.showLandmarks) {
      for (let i = 0; i < landmarks.length; i++) {
        const lm = landmarks[i];
        const point = toCanvasPoint(
          lm,
          canvas.width,
          canvas.height,
          options.mirrorHorizontal
        );
        const isTip = FINGERTIP_INDICES.has(i);
        const isWrist = i === 0;
        const isSelected = i === options.selectedLandmarkIndex;
        const radius =
          (isSelected ? 4.6 : isTip || isWrist ? 3.5 : 2.6) * baseScale;

        if (isSelected) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(point.x, point.y, radius + 4.5 * baseScale, 0, Math.PI * 2);
          ctx.strokeStyle = palette.selectedRing;
          ctx.lineWidth = 1.6 * baseScale;
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.shadowColor = palette.glowColor;
        ctx.shadowBlur = 8 * baseScale;
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? '#FFFFFF' : palette.jointFill;
        ctx.fill();
        ctx.restore();

        if (options.showIndices) {
          drawBadgeText(
            ctx,
            String(i),
            point.x + 7 * baseScale,
            point.y,
            palette.labelBg,
            palette.labelText,
            baseScale
          );
        }

        if (options.showFingertipLabels && isTip) {
          const tipCode = FINGERTIP_LABELS[i];
          if (tipCode) {
            drawBadgeText(
              ctx,
              tipCode,
              point.x + (options.showIndices ? 30 * baseScale : 8 * baseScale),
              point.y - 10 * baseScale,
              palette.labelBg,
              palette.labelText,
              baseScale
            );
          }
        }
      }
    } else if (options.showFingertipLabels) {
      for (const tipIdx of FINGERTIP_INDICES) {
        const lm = landmarks[tipIdx];
        if (!lm) continue;
        const point = toCanvasPoint(
          lm,
          canvas.width,
          canvas.height,
          options.mirrorHorizontal
        );
        drawBadgeText(
          ctx,
          FINGERTIP_LABELS[tipIdx],
          point.x + 8 * baseScale,
          point.y,
          palette.labelBg,
          palette.labelText,
          baseScale
        );
      }
    }

    if (options.showFingerAngles && tracked?.features.valid) {
      for (const { finger, jointIndex } of FINGER_ANGLE_JOINTS) {
        const lm = landmarks[jointIndex];
        const angleDeg = tracked.features.fingers[finger].angles.pipOrIpAngleDeg;
        if (!lm || angleDeg === null) continue;

        const point = toCanvasPoint(
          lm,
          canvas.width,
          canvas.height,
          options.mirrorHorizontal
        );
        drawBadgeText(
          ctx,
          `${Math.round(angleDeg)}°`,
          point.x - 36 * baseScale,
          point.y,
          palette.labelBg,
          '#F3F5F8',
          baseScale
        );
      }
    }
  }
}
