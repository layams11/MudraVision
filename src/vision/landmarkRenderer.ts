import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { TrackedHandState } from '../types/handFeatures';
import type { DetectedHandData, OverlayRenderOptions } from '../types/vision';
import { DirtyRectTracker } from './dirtyRect';
import {
  clearDirtyRegionsOnly,
  drawHandFrameWithDirtyRects,
  FINGER_ANGLE_JOINTS,
  hasAnyVisibleOverlay,
  type RenderFramePayload,
  type RenderHandPayload,
} from './landmarkDrawCore';
import type { LandmarkWorkerInMessage } from './landmarkRenderWorker';

export type RenderBackendMode = 'worker-offscreen' | 'main-buffer';

interface ManagedWorkerSession {
  worker: Worker;
  mode: 'worker-offscreen';
}

// WeakMap prevents calling transferControlToOffscreen() twice on the same
// <canvas> node (critical for React 19 StrictMode remounts).
const transferredCanvasSessions = new WeakMap<
  HTMLCanvasElement,
  ManagedWorkerSession
>();
const canvasesWith2dContext = new WeakSet<HTMLCanvasElement>();

function canUseOffscreenWorker(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function'
  );
}

/**
 * Convert detected + tracked hands into compact, transferable typed-array
 * payloads so worker posts avoid deep object graphs and GC churn.
 */
export function buildRenderFramePayload(
  videoWidth: number,
  videoHeight: number,
  hands: DetectedHandData[],
  options: OverlayRenderOptions,
  trackedHands?: TrackedHandState[]
): RenderFramePayload {
  const payloadHands: RenderHandPayload[] = [];

  for (let hIdx = 0; hIdx < hands.length; hIdx++) {
    const hand = hands[hIdx];
    const tracked = trackedHands?.[hIdx];
    const landmarks: ReadonlyArray<NormalizedLandmark> =
      options.smoothLandmarks &&
      tracked?.smoothedLandmarks &&
      tracked.smoothedLandmarks.length === hand.landmarks.length
        ? tracked.smoothedLandmarks
        : hand.landmarks;

    const count = Math.min(21, landmarks.length);
    const coords = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      coords[i * 2] = landmarks[i].x;
      coords[i * 2 + 1] = landmarks[i].y;
    }

    const tiPinch = tracked?.features.relationships.thumbIndexPinch;
    const tmPinch = tracked?.features.relationships.thumbMiddlePinch;

    let fingerAnglesDeg: Float32Array | null = null;
    if (options.showFingerAngles && tracked?.features.valid) {
      fingerAnglesDeg = new Float32Array(FINGER_ANGLE_JOINTS.length);
      for (let j = 0; j < FINGER_ANGLE_JOINTS.length; j++) {
        const angle =
          tracked.features.fingers[FINGER_ANGLE_JOINTS[j].finger].angles
            .pipOrIpAngleDeg;
        fingerAnglesDeg[j] = angle === null ? Number.NaN : angle;
      }
    }

    payloadHands.push({
      handedness: hand.handedness,
      coords,
      landmarkCount: count,
      thumbIndexPinch: tiPinch
        ? {
            active: tiPinch.active,
            nearProximity: tiPinch.nearProximity,
            normalizedDistance: tiPinch.normalizedDistance,
          }
        : null,
      thumbMiddlePinch: tmPinch
        ? {
            active: tmPinch.active,
            nearProximity: tmPinch.nearProximity,
            normalizedDistance: tmPinch.normalizedDistance,
          }
        : null,
      fingerAnglesDeg,
    });
  }

  return {
    videoWidth,
    videoHeight,
    hands: payloadHands,
    options: {
      showLandmarks: options.showLandmarks,
      showConnections: options.showConnections,
      showIndices: options.showIndices,
      showFingertipLabels: options.showFingertipLabels,
      showFingerAngles: options.showFingerAngles,
      showPinchLines: options.showPinchLines,
      smoothLandmarks: options.smoothLandmarks,
      mirrorHorizontal: options.mirrorHorizontal,
      framingMode: options.framingMode,
      selectedLandmarkIndex: options.selectedLandmarkIndex,
    },
  };
}

/**
 * Collect transferable ArrayBuffers from a RenderFramePayload for zero-copy
 * Worker postMessage handoff.
 */
function collectTransferables(frame: RenderFramePayload): Transferable[] {
  const transfers: Transferable[] = [];
  for (let i = 0; i < frame.hands.length; i++) {
    transfers.push(frame.hands[i].coords.buffer);
    if (frame.hands[i].fingerAnglesDeg) {
      transfers.push(frame.hands[i].fingerAnglesDeg!.buffer);
    }
  }
  return transfers;
}

/**
 * Offloaded dirty-rect hand overlay renderer.
 * - Prefers a dedicated OffscreenCanvas Web Worker (zero-copy ArrayBuffer transfers
 *   + worker-side rAF latest-frame coalescing + dirty-rect clears).
 * - Automatically falls back to a main-thread offscreen backbuffer with
 *   dirty-rect clear + dirty-rect blit when OffscreenCanvas transfer isn't available.
 */
export class OffloadedLandmarkRenderer {
  private canvas: HTMLCanvasElement | null = null;
  private workerSession: ManagedWorkerSession | null = null;
  private mode: RenderBackendMode = 'main-buffer';

  // Main-thread offscreen backbuffer fallback (still uses dirty-rect clears & blits!)
  private visibleCtx: CanvasRenderingContext2D | null = null;
  private backBuffer: OffscreenCanvas | HTMLCanvasElement | null = null;
  private backBufferCtx:
    | OffscreenCanvasRenderingContext2D
    | CanvasRenderingContext2D
    | null = null;
  private dirtyTracker = new DirtyRectTracker();

  attach(canvas: HTMLCanvasElement): RenderBackendMode {
    if (this.canvas === canvas) {
      return this.mode;
    }

    this.detach();
    this.canvas = canvas;

    // 1. Reuse existing transferred worker session on React StrictMode remounts.
    const existingWorker = transferredCanvasSessions.get(canvas);
    if (existingWorker) {
      this.workerSession = existingWorker;
      this.mode = 'worker-offscreen';
      return this.mode;
    }

    // 2. Transfer canvas to dedicated OffscreenCanvas worker if supported.
    if (canUseOffscreenWorker() && !canvasesWith2dContext.has(canvas)) {
      try {
        const offscreen = canvas.transferControlToOffscreen();
        const worker = new Worker(
          new URL('./landmarkRenderWorker.ts', import.meta.url),
          { type: 'module' }
        );
        const initMsg: LandmarkWorkerInMessage = {
          type: 'init',
          canvas: offscreen,
        };
        worker.postMessage(initMsg, [offscreen]);

        const session: ManagedWorkerSession = {
          worker,
          mode: 'worker-offscreen',
        };
        transferredCanvasSessions.set(canvas, session);
        this.workerSession = session;
        this.mode = 'worker-offscreen';
        return this.mode;
      } catch {
        // Gracefully fall back to offscreen backbuffer dirty-rect blitting.
      }
    }

    // 3. Fallback: main-thread offscreen backbuffer + dirty-rect clear/blit.
    this.mode = 'main-buffer';
    this.visibleCtx = canvas.getContext('2d', {
      alpha: true,
      desynchronized: true,
    });
    if (!this.visibleCtx) {
      this.visibleCtx = canvas.getContext('2d');
    }
    if (this.visibleCtx) {
      canvasesWith2dContext.add(canvas);
    }
    this.dirtyTracker.reset();
    return this.mode;
  }

  getMode(): RenderBackendMode {
    return this.mode;
  }

  private ensureBackBuffer(
    width: number,
    height: number
  ): OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null {
    if (!this.backBuffer) {
      if (typeof OffscreenCanvas !== 'undefined') {
        this.backBuffer = new OffscreenCanvas(width, height);
      } else {
        const el = document.createElement('canvas');
        el.width = width;
        el.height = height;
        this.backBuffer = el;
      }
      this.backBufferCtx = this.backBuffer.getContext('2d', {
        alpha: true,
      }) as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
      this.dirtyTracker.invalidateAll();
    } else if (
      this.backBuffer.width !== width ||
      this.backBuffer.height !== height
    ) {
      this.backBuffer.width = width;
      this.backBuffer.height = height;
      this.dirtyTracker.invalidateAll();
    }

    return this.backBufferCtx;
  }

  render(
    canvas: HTMLCanvasElement,
    videoWidth: number,
    videoHeight: number,
    hands: DetectedHandData[],
    options: OverlayRenderOptions,
    trackedHands?: TrackedHandState[]
  ): number {
    if (videoWidth <= 0 || videoHeight <= 0) return 0;

    if (this.canvas !== canvas) {
      this.attach(canvas);
    }

    const startMs = performance.now();
    const frame = buildRenderFramePayload(
      videoWidth,
      videoHeight,
      hands,
      options,
      trackedHands
    );

    if (this.workerSession) {
      const transfers = collectTransferables(frame);
      const msg: LandmarkWorkerInMessage = { type: 'render', frame };
      this.workerSession.worker.postMessage(msg, transfers);
      return performance.now() - startMs;
    }

    // Main-thread offscreen backbuffer with dirty-rect clear + dirty-rect blit.
    const visibleCtx = this.visibleCtx;
    if (!visibleCtx) return 0;

    if (canvas.width !== videoWidth || canvas.height !== videoHeight) {
      canvas.width = videoWidth;
      canvas.height = videoHeight;
      this.dirtyTracker.invalidateAll();
    }

    const bufferCtx = this.ensureBackBuffer(videoWidth, videoHeight);
    if (!bufferCtx || !this.backBuffer) return 0;

    const { diff } = drawHandFrameWithDirtyRects(
      bufferCtx,
      frame,
      this.dirtyTracker
    );

    if (diff.isEmpty) {
      return performance.now() - startMs;
    }

    // Clear ONLY previous dirty regions on the visible canvas.
    for (let i = 0; i < diff.clearRects.length; i++) {
      const r = diff.clearRects[i];
      visibleCtx.clearRect(r.x, r.y, r.width, r.height);
    }

    // Blit ONLY updated hand regions from the offscreen backbuffer.
    if (frame.hands.length > 0 && hasAnyVisibleOverlay(frame.options)) {
      for (let i = 0; i < diff.drawRects.length; i++) {
        const r = diff.drawRects[i];
        visibleCtx.drawImage(
          this.backBuffer,
          r.x,
          r.y,
          r.width,
          r.height,
          r.x,
          r.y,
          r.width,
          r.height
        );
      }
    }

    return performance.now() - startMs;
  }

  clear(canvas?: HTMLCanvasElement): void {
    const target = canvas ?? this.canvas;
    if (!target) return;

    if (this.workerSession) {
      const msg: LandmarkWorkerInMessage = { type: 'clear' };
      this.workerSession.worker.postMessage(msg);
      return;
    }

    if (this.visibleCtx) {
      clearDirtyRegionsOnly(
        this.visibleCtx,
        this.dirtyTracker,
        target.width,
        target.height
      );
    }
    if (this.backBufferCtx && this.backBuffer) {
      this.backBufferCtx.clearRect(
        0,
        0,
        this.backBuffer.width,
        this.backBuffer.height
      );
    }
  }

  detach(): void {
    if (this.workerSession) {
      const msg: LandmarkWorkerInMessage = { type: 'clear' };
      this.workerSession.worker.postMessage(msg);
      this.workerSession = null;
    }
    this.visibleCtx = null;
    this.backBufferCtx = null;
    this.backBuffer = null;
    this.dirtyTracker.reset();
    this.canvas = null;
  }
}

// Backwards-compatible functional helpers using shared dirty-rect core.
const legacyTrackers = new WeakMap<HTMLCanvasElement, DirtyRectTracker>();

export function clearLandmarkCanvas(canvas: HTMLCanvasElement): void {
  const session = transferredCanvasSessions.get(canvas);
  if (session) {
    const msg: LandmarkWorkerInMessage = { type: 'clear' };
    session.worker.postMessage(msg);
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const tracker = legacyTrackers.get(canvas);
  if (tracker) {
    clearDirtyRegionsOnly(ctx, tracker, canvas.width, canvas.height);
  } else {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

/**
 * Legacy helper retained for direct callers; routes to the transferred worker
 * if present, otherwise renders with dirty-rect clears.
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

  const session = transferredCanvasSessions.get(canvas);
  if (session) {
    const frame = buildRenderFramePayload(
      videoWidth,
      videoHeight,
      hands,
      options,
      trackedHands
    );
    session.worker.postMessage(
      { type: 'render', frame } satisfies LandmarkWorkerInMessage,
      collectTransferables(frame)
    );
    return;
  }

  if (canvas.width !== videoWidth || canvas.height !== videoHeight) {
    canvas.width = videoWidth;
    canvas.height = videoHeight;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let tracker = legacyTrackers.get(canvas);
  if (!tracker) {
    tracker = new DirtyRectTracker();
    legacyTrackers.set(canvas, tracker);
  }

  const frame = buildRenderFramePayload(
    videoWidth,
    videoHeight,
    hands,
    options,
    trackedHands
  );
  drawHandFrameWithDirtyRects(ctx, frame, tracker);
}
