import { DirtyRectTracker } from './dirtyRect';
import {
  clearDirtyRegionsOnly,
  drawHandFrameWithDirtyRects,
  type RenderFramePayload,
} from './landmarkDrawCore';

export type LandmarkWorkerInMessage =
  | { type: 'init'; canvas: OffscreenCanvas }
  | { type: 'render'; frame: RenderFramePayload }
  | { type: 'clear' }
  | { type: 'dispose' };

interface WorkerScopeLike {
  onmessage: ((event: MessageEvent<LandmarkWorkerInMessage>) => void) | null;
  requestAnimationFrame?: (callback: (time: number) => void) => number;
  cancelAnimationFrame?: (handle: number) => void;
}

const workerScope = self as unknown as WorkerScopeLike;

let offscreenCanvas: OffscreenCanvas | null = null;
let offscreenCtx: OffscreenCanvasRenderingContext2D | null = null;
const dirtyTracker = new DirtyRectTracker();

let pendingFrame: RenderFramePayload | null = null;
let pendingRafHandle: number | null = null;

function cancelScheduledPaint(): void {
  if (pendingRafHandle !== null && workerScope.cancelAnimationFrame) {
    workerScope.cancelAnimationFrame(pendingRafHandle);
  }
  pendingRafHandle = null;
}

function flushPendingFrame(): void {
  pendingRafHandle = null;
  const frame = pendingFrame;
  pendingFrame = null;

  if (!frame || !offscreenCanvas || !offscreenCtx) return;

  if (
    offscreenCanvas.width !== frame.videoWidth ||
    offscreenCanvas.height !== frame.videoHeight
  ) {
    offscreenCanvas.width = frame.videoWidth;
    offscreenCanvas.height = frame.videoHeight;
    dirtyTracker.invalidateAll();
  }

  drawHandFrameWithDirtyRects(offscreenCtx, frame, dirtyTracker);
}

function schedulePaint(): void {
  if (pendingRafHandle !== null) return;

  if (typeof workerScope.requestAnimationFrame === 'function') {
    pendingRafHandle = workerScope.requestAnimationFrame(flushPendingFrame);
  } else {
    flushPendingFrame();
  }
}

workerScope.onmessage = (event: MessageEvent<LandmarkWorkerInMessage>) => {
  const msg = event.data;

  switch (msg.type) {
    case 'init': {
      offscreenCanvas = msg.canvas;
      offscreenCtx = msg.canvas.getContext('2d', {
        alpha: true,
        desynchronized: true,
      });
      if (!offscreenCtx) {
        offscreenCtx = msg.canvas.getContext('2d');
      }
      dirtyTracker.reset();
      break;
    }

    case 'render': {
      // Latest-frame coalescing: overwrite any un-painted frame to eliminate backlog.
      pendingFrame = msg.frame;
      schedulePaint();
      break;
    }

    case 'clear': {
      pendingFrame = null;
      cancelScheduledPaint();
      if (offscreenCanvas && offscreenCtx) {
        clearDirtyRegionsOnly(
          offscreenCtx,
          dirtyTracker,
          offscreenCanvas.width,
          offscreenCanvas.height
        );
      }
      break;
    }

    case 'dispose': {
      pendingFrame = null;
      cancelScheduledPaint();
      if (offscreenCanvas && offscreenCtx) {
        offscreenCtx.clearRect(
          0,
          0,
          offscreenCanvas.width,
          offscreenCanvas.height
        );
      }
      dirtyTracker.reset();
      offscreenCtx = null;
      offscreenCanvas = null;
      break;
    }
  }
};
