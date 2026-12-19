export interface DirtyRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DirtyRectDiff {
  /** Regions drawn on the previous frame that must be cleared. */
  clearRects: DirtyRect[];
  /** Regions that will be painted on the current frame. */
  drawRects: DirtyRect[];
  /** Merged regions covering both clears and draws for dirty-rect blitting. */
  blitRects: DirtyRect[];
  /** Total pixel area touched by blitRects. */
  dirtyAreaPx: number;
  /** Fraction of the full canvas area touched (0..1). */
  dirtyAreaRatio: number;
  /** True when neither the previous nor current frame has any drawable pixels. */
  isEmpty: boolean;
}

export interface FrameThrottleOptions {
  /** Minimum interval between processed frames in ms (e.g. 16.67 for 60 FPS cap). */
  minIntervalMs?: number;
  /** Maximum adaptive backoff interval in ms (e.g. 100 for 10 FPS floor). */
  maxIntervalMs?: number;
  /** Ratio of frame budget (0..1) above which adaptive throttling widens interval. */
  targetBudgetRatio?: number;
  /** Smoothing factor (0..1) for the exponential moving average of frame cost. */
  emaAlpha?: number;
}

export interface FrameThrottleSnapshot {
  targetIntervalMs: number;
  ewmaFrameCostMs: number;
  throttledSkips: number;
  hiddenSkips: number;
  processedFrames: number;
}

const DEFAULT_MERGE_GAP_PX = 8;

/**
 * Clamp a rectangle to integer pixel coordinates within [0, canvasWidth] × [0, canvasHeight].
 * Returns null if the clamped rect has zero or negative area.
 */
export function clampDirtyRect(
  rect: DirtyRect,
  canvasWidth: number,
  canvasHeight: number
): DirtyRect | null {
  if (
    canvasWidth <= 0 ||
    canvasHeight <= 0 ||
    !Number.isFinite(rect.x) ||
    !Number.isFinite(rect.y) ||
    !Number.isFinite(rect.width) ||
    !Number.isFinite(rect.height)
  ) {
    return null;
  }

  const x0 = Math.max(0, Math.floor(rect.x));
  const y0 = Math.max(0, Math.floor(rect.y));
  const x1 = Math.min(Math.ceil(canvasWidth), Math.ceil(rect.x + rect.width));
  const y1 = Math.min(Math.ceil(canvasHeight), Math.ceil(rect.y + rect.height));

  if (x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

export function dirtyRectsOverlap(
  a: DirtyRect,
  b: DirtyRect,
  gapPx = 0
): boolean {
  return !(
    a.x + a.width + gapPx < b.x ||
    b.x + b.width + gapPx < a.x ||
    a.y + a.height + gapPx < b.y ||
    b.y + b.height + gapPx < a.y
  );
}

export function mergeTwoDirtyRects(a: DirtyRect, b: DirtyRect): DirtyRect {
  const x0 = Math.min(a.x, b.x);
  const y0 = Math.min(a.y, b.y);
  const x1 = Math.max(a.x + a.width, b.x + b.width);
  const y1 = Math.max(a.y + a.height, b.y + b.height);
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/**
 * Clamp and coalesce overlapping or nearly adjacent rectangles so clears/blits
 * issue a minimal set of disjoint integer-snapped Canvas operations.
 */
export function mergeDirtyRectList(
  rects: ReadonlyArray<DirtyRect>,
  canvasWidth: number,
  canvasHeight: number,
  gapPx = DEFAULT_MERGE_GAP_PX
): DirtyRect[] {
  const merged: DirtyRect[] = [];

  for (let i = 0; i < rects.length; i++) {
    const clamped = clampDirtyRect(rects[i], canvasWidth, canvasHeight);
    if (!clamped) continue;
    merged.push(clamped);
  }

  let didMerge = true;
  while (didMerge && merged.length > 1) {
    didMerge = false;
    for (let i = 0; i < merged.length; i++) {
      for (let j = i + 1; j < merged.length; j++) {
        if (dirtyRectsOverlap(merged[i], merged[j], gapPx)) {
          merged[i] = mergeTwoDirtyRects(merged[i], merged[j]);
          merged.splice(j, 1);
          didMerge = true;
          break;
        }
      }
      if (didMerge) break;
    }
  }

  return merged;
}

/**
 * Compute a tight bounding DirtyRect around projected hand coordinates, padded
 * for halo strokes, joint dots, selection rings, and optional label badges.
 */
export function computeBoundsDirtyRect(
  xs: Float32Array | ReadonlyArray<number>,
  ys: Float32Array | ReadonlyArray<number>,
  count: number,
  canvasWidth: number,
  canvasHeight: number,
  paddingLeft: number,
  paddingRight: number,
  paddingTop: number,
  paddingBottom: number
): DirtyRect | null {
  if (count <= 0) return null;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < count; i++) {
    const x = xs[i];
    const y = ys[i];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  if (!Number.isFinite(minX)) return null;

  return clampDirtyRect(
    {
      x: minX - paddingLeft,
      y: minY - paddingTop,
      width: maxX - minX + paddingLeft + paddingRight,
      height: maxY - minY + paddingTop + paddingBottom,
    },
    canvasWidth,
    canvasHeight
  );
}

export function sumDirtyArea(rects: ReadonlyArray<DirtyRect>): number {
  let area = 0;
  for (let i = 0; i < rects.length; i++) {
    area += rects[i].width * rects[i].height;
  }
  return area;
}

/**
 * Tracks previous-frame dirty rectangles across renders so only changed regions
 * are cleared and blitted instead of wiping the entire 1280×720 canvas.
 */
export class DirtyRectTracker {
  private prevRects: DirtyRect[] = [];
  private canvasWidth = 0;
  private canvasHeight = 0;
  private forceFullClear = false;

  updateSize(width: number, height: number): boolean {
    if (width === this.canvasWidth && height === this.canvasHeight) {
      return false;
    }
    this.canvasWidth = width;
    this.canvasHeight = height;
    this.prevRects = [];
    this.forceFullClear = true;
    return true;
  }

  invalidateAll(): void {
    this.forceFullClear = true;
  }

  computeDiff(
    nextRects: ReadonlyArray<DirtyRect>,
    canvasWidth: number,
    canvasHeight: number
  ): DirtyRectDiff {
    this.updateSize(canvasWidth, canvasHeight);
    const totalArea = Math.max(1, canvasWidth * canvasHeight);

    const drawRects = mergeDirtyRectList(nextRects, canvasWidth, canvasHeight);
    const clearRects = this.forceFullClear
      ? canvasWidth > 0 && canvasHeight > 0
        ? [{ x: 0, y: 0, width: canvasWidth, height: canvasHeight }]
        : []
      : this.prevRects;

    this.forceFullClear = false;

    if (clearRects.length === 0 && drawRects.length === 0) {
      this.prevRects = [];
      return {
        clearRects: [],
        drawRects: [],
        blitRects: [],
        dirtyAreaPx: 0,
        dirtyAreaRatio: 0,
        isEmpty: true,
      };
    }

    const combined =
      clearRects.length === 0
        ? drawRects
        : drawRects.length === 0
          ? clearRects
          : [...clearRects, ...drawRects];

    const blitRects = mergeDirtyRectList(combined, canvasWidth, canvasHeight);
    const dirtyAreaPx = sumDirtyArea(blitRects);
    const dirtyAreaRatio = Math.min(1, dirtyAreaPx / totalArea);

    this.prevRects = drawRects;

    return {
      clearRects,
      drawRects,
      blitRects,
      dirtyAreaPx,
      dirtyAreaRatio,
      isEmpty: false,
    };
  }

  consumePrevRects(): DirtyRect[] {
    const rects = this.prevRects;
    this.prevRects = [];
    this.forceFullClear = false;
    return rects;
  }

  reset(): void {
    this.prevRects = [];
    this.forceFullClear = false;
  }
}

/**
 * Adaptive requestAnimationFrame throttle controller that caps unnecessary
 * high-refresh ticks (e.g. 120/144Hz), pauses while hidden, and backs off
 * gently when inference + rendering approaches the frame budget.
 */
export class FrameThrottleController {
  private readonly minIntervalMs: number;
  private readonly maxIntervalMs: number;
  private readonly targetBudgetRatio: number;
  private readonly emaAlpha: number;

  private lastProcessedMs = -Infinity;
  private ewmaFrameCostMs = 0;
  private targetIntervalMs: number;
  private throttledSkips = 0;
  private hiddenSkips = 0;
  private processedFrames = 0;

  constructor(options: FrameThrottleOptions = {}) {
    this.minIntervalMs = Math.max(8, options.minIntervalMs ?? 1000 / 60);
    this.maxIntervalMs = Math.max(
      this.minIntervalMs,
      options.maxIntervalMs ?? 100
    );
    this.targetBudgetRatio = Math.min(
      1,
      Math.max(0.25, options.targetBudgetRatio ?? 0.65)
    );
    this.emaAlpha = Math.min(1, Math.max(0.05, options.emaAlpha ?? 0.25));
    this.targetIntervalMs = this.minIntervalMs;
  }

  shouldProcess(nowMs: number, isHidden = false): boolean {
    if (isHidden) {
      this.hiddenSkips += 1;
      return false;
    }

    if (nowMs - this.lastProcessedMs < this.targetIntervalMs) {
      this.throttledSkips += 1;
      return false;
    }

    this.lastProcessedMs = nowMs;
    this.processedFrames += 1;
    return true;
  }

  /**
   * Update adaptive interval using the measured cost of inference + render.
   * When work consumes > targetBudgetRatio of the current interval, widen
   * interval slightly so the browser compositor stays responsive without drops.
   */
  recordFrameCost(frameCostMs: number): void {
    if (!Number.isFinite(frameCostMs) || frameCostMs < 0) return;

    this.ewmaFrameCostMs =
      this.ewmaFrameCostMs === 0
        ? frameCostMs
        : this.ewmaFrameCostMs * (1 - this.emaAlpha) +
          frameCostMs * this.emaAlpha;

    const desiredInterval = this.ewmaFrameCostMs / this.targetBudgetRatio;
    const clampedDesired = Math.min(
      this.maxIntervalMs,
      Math.max(this.minIntervalMs, desiredInterval)
    );

    if (clampedDesired > this.targetIntervalMs) {
      // Back off promptly to stop consecutive frame drops.
      this.targetIntervalMs = Math.min(
        this.maxIntervalMs,
        this.targetIntervalMs * 0.6 + clampedDesired * 0.4
      );
    } else {
      // Recover gradually to avoid oscillating refresh rates.
      this.targetIntervalMs = Math.max(
        this.minIntervalMs,
        this.targetIntervalMs * 0.9 + clampedDesired * 0.1
      );
    }
  }

  getTargetIntervalMs(): number {
    return this.targetIntervalMs;
  }

  getSnapshot(): FrameThrottleSnapshot {
    return {
      targetIntervalMs: this.targetIntervalMs,
      ewmaFrameCostMs: this.ewmaFrameCostMs,
      throttledSkips: this.throttledSkips,
      hiddenSkips: this.hiddenSkips,
      processedFrames: this.processedFrames,
    };
  }

  reset(): void {
    this.lastProcessedMs = -Infinity;
    this.ewmaFrameCostMs = 0;
    this.targetIntervalMs = this.minIntervalMs;
    this.throttledSkips = 0;
    this.hiddenSkips = 0;
    this.processedFrames = 0;
  }
}
