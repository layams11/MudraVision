import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampDirtyRect,
  computeBoundsDirtyRect,
  DirtyRectTracker,
  FrameThrottleController,
  mergeDirtyRectList,
} from '../vision/dirtyRect';

test('clampDirtyRect snaps to integer pixels and rejects empty or invalid rects', () => {
  assert.deepEqual(
    clampDirtyRect({ x: -10.2, y: 12.4, width: 50.5, height: 30.2 }, 1280, 720),
    { x: 0, y: 12, width: 41, height: 31 }
  );
  assert.deepEqual(
    clampDirtyRect({ x: 1260, y: 700, width: 100, height: 50 }, 1280, 720),
    { x: 1260, y: 700, width: 20, height: 20 }
  );
  assert.equal(clampDirtyRect({ x: 1300, y: 10, width: 50, height: 50 }, 1280, 720), null);
  assert.equal(clampDirtyRect({ x: 10, y: 10, width: 0, height: 50 }, 1280, 720), null);
  assert.equal(
    clampDirtyRect({ x: Number.NaN, y: 10, width: 50, height: 50 }, 1280, 720),
    null
  );
});

test('mergeDirtyRectList merges overlapping/adjacent rects while keeping distant hands separate', () => {
  const merged = mergeDirtyRectList(
    [
      { x: 100, y: 100, width: 120, height: 140 },
      { x: 224, y: 120, width: 80, height: 100 }, // within 8px gap -> merge
      { x: 900, y: 200, width: 130, height: 160 }, // distant right hand -> separate
    ],
    1280,
    720,
    8
  );

  assert.equal(merged.length, 2);
  assert.deepEqual(merged[0], { x: 100, y: 100, width: 204, height: 140 });
  assert.deepEqual(merged[1], { x: 900, y: 200, width: 130, height: 160 });
});

test('computeBoundsDirtyRect applies directional padding around landmarks', () => {
  const xs = new Float32Array([200, 260, 230]);
  const ys = new Float32Array([300, 340, 280]);

  const rect = computeBoundsDirtyRect(xs, ys, 3, 1280, 720, 10, 20, 12, 14);
  assert.deepEqual(rect, { x: 190, y: 268, width: 90, height: 86 });
});

test('DirtyRectTracker clears only previous rects, skips empty frames, and invalidates on resize', () => {
  const tracker = new DirtyRectTracker();

  // First frame at 1280×720 forces initial full clear and records hand A.
  const first = tracker.computeDiff(
    [{ x: 100, y: 100, width: 120, height: 140 }],
    1280,
    720
  );
  assert.equal(first.isEmpty, false);
  assert.deepEqual(first.clearRects, [{ x: 0, y: 0, width: 1280, height: 720 }]);
  assert.deepEqual(first.drawRects, [{ x: 100, y: 100, width: 120, height: 140 }]);

  // Moving hand to distant rect B clears ONLY rect A and touches a small fraction of canvas.
  const second = tracker.computeDiff(
    [{ x: 400, y: 220, width: 120, height: 140 }],
    1280,
    720
  );
  assert.equal(second.isEmpty, false);
  assert.deepEqual(second.clearRects, [{ x: 100, y: 100, width: 120, height: 140 }]);
  assert.deepEqual(second.drawRects, [{ x: 400, y: 220, width: 120, height: 140 }]);
  assert.ok(second.dirtyAreaRatio < 0.05);

  // Hand leaves frame -> clears rect B once.
  const third = tracker.computeDiff([], 1280, 720);
  assert.equal(third.isEmpty, false);
  assert.deepEqual(third.clearRects, [{ x: 400, y: 220, width: 120, height: 140 }]);
  assert.deepEqual(third.drawRects, []);

  // Consecutive empty frame -> completely skipped.
  const fourth = tracker.computeDiff([], 1280, 720);
  assert.equal(fourth.isEmpty, true);
  assert.equal(fourth.dirtyAreaPx, 0);

  // Resizing canvas triggers a full clear on the next frame.
  const resized = tracker.computeDiff(
    [{ x: 50, y: 50, width: 80, height: 80 }],
    640,
    480
  );
  assert.deepEqual(resized.clearRects, [{ x: 0, y: 0, width: 640, height: 480 }]);
});

test('FrameThrottleController throttles high-refresh ticks, pauses when hidden, and adapts to load', () => {
  const throttle = new FrameThrottleController({
    minIntervalMs: 16,
    maxIntervalMs: 100,
    targetBudgetRatio: 0.5,
    emaAlpha: 0.5,
  });

  // First tick always processes.
  assert.equal(throttle.shouldProcess(0, false), true);
  // 8ms later (120Hz) is throttled.
  assert.equal(throttle.shouldProcess(8, false), false);
  // 16ms later processes.
  assert.equal(throttle.shouldProcess(16, false), true);
  // Hidden tab pauses processing even after long gap.
  assert.equal(throttle.shouldProcess(500, true), false);

  // Heavy frame cost (40ms) widens interval adaptively toward 80ms without exceeding 100ms.
  const initialInterval = throttle.getTargetIntervalMs();
  throttle.recordFrameCost(40);
  throttle.recordFrameCost(40);
  throttle.recordFrameCost(40);
  const loadedInterval = throttle.getTargetIntervalMs();
  assert.ok(loadedInterval > initialInterval + 20);
  assert.ok(loadedInterval <= 100);

  // Light frame cost recovers smoothly downward.
  for (let i = 0; i < 25; i++) {
    throttle.recordFrameCost(2);
  }
  assert.ok(throttle.getTargetIntervalMs() < loadedInterval);

  const snapshot = throttle.getSnapshot();
  assert.equal(snapshot.processedFrames, 2);
  assert.equal(snapshot.throttledSkips, 1);
  assert.equal(snapshot.hiddenSkips, 1);

  throttle.reset();
  assert.equal(throttle.getTargetIntervalMs(), 16);
  assert.equal(throttle.getSnapshot().processedFrames, 0);
});
