export type CameraFramingMode = 'fit' | 'fill';

export interface Size2D {
  width: number;
  height: number;
}

export interface DisplayedVideoRect {
  displayWidth: number;
  displayHeight: number;
  offsetX: number;
  offsetY: number;
  scale: number;
}

/**
 * Computes the exact pixel box where an HTMLVideoElement renders inside a container
 * while preserving the webcam's native aspect ratio.
 * - 'fit' matches object-fit: contain (full frame visible, dark letterbox/pillarbox margins)
 * - 'fill' matches object-fit: cover (fills viewport, may crop outer edges)
 */
export function computeDisplayedVideoRect(
  stageSize: Size2D,
  videoSize: Size2D,
  framingMode: CameraFramingMode
): DisplayedVideoRect {
  const safeStageW = Math.max(1, stageSize.width);
  const safeStageH = Math.max(1, stageSize.height);
  const safeVideoW = videoSize.width > 0 ? videoSize.width : 1280;
  const safeVideoH = videoSize.height > 0 ? videoSize.height : 720;

  const scaleX = safeStageW / safeVideoW;
  const scaleY = safeStageH / safeVideoH;
  const scale =
    framingMode === 'fit' ? Math.min(scaleX, scaleY) : Math.max(scaleX, scaleY);

  const displayWidth = Math.round(safeVideoW * scale);
  const displayHeight = Math.round(safeVideoH * scale);
  const offsetX = Math.round((safeStageW - displayWidth) / 2);
  const offsetY = Math.round((safeStageH - displayHeight) / 2);

  return {
    displayWidth,
    displayHeight,
    offsetX,
    offsetY,
    scale,
  };
}

/**
 * Projects a normalized [0..1] MediaPipe landmark onto stage pixel coordinates
 * accounting for aspect-ratio Fit/Fill sizing, letterbox/pillarbox offsets, and mirroring.
 */
export function projectNormalizedLandmarkToStage(
  landmark: { x: number; y: number },
  rect: DisplayedVideoRect,
  mirrorHorizontal: boolean
): { x: number; y: number } {
  const nx = mirrorHorizontal ? 1 - landmark.x : landmark.x;
  return {
    x: rect.offsetX + nx * rect.displayWidth,
    y: rect.offsetY + landmark.y * rect.displayHeight,
  };
}
