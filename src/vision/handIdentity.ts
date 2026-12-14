import type { Point2D } from '../types/handFeatures';
import { distance2D } from './geometry';

export interface ActiveIdentityAnchor {
  handId: string;
  handedness: 'Left' | 'Right' | 'Unknown';
  center: Point2D;
  lastSeenTimestampMs: number;
}

export interface HandDetectionCandidate {
  detectionIndex: number;
  handedness: 'Left' | 'Right' | 'Unknown';
  center: Point2D;
}

export interface AssignedHandIdentity {
  detectionIndex: number;
  handId: string;
  isNew: boolean;
}

/**
 * Matches current frame detections to persistent hand IDs using handedness agreement
 * and spatial proximity, preventing index swaps when MediaPipe reorders its output list.
 */
export class HandIdentityTracker {
  private nextIdCounter = 1;
  private anchors = new Map<string, ActiveIdentityAnchor>();
  private readonly maxSpatialMatchDistance = 0.35;

  public reset(): void {
    this.nextIdCounter = 1;
    this.anchors.clear();
  }

  public assignIdentities(
    detections: HandDetectionCandidate[],
    timestampMs: number
  ): {
    assignments: AssignedHandIdentity[];
    lostAnchors: ActiveIdentityAnchor[];
  } {
    const existingAnchors = Array.from(this.anchors.values());
    const matchedAnchorIds = new Set<string>();
    const assignments: AssignedHandIdentity[] = new Array(detections.length);

    // Build scored candidate pairs (lower cost = better match).
    interface MatchPair {
      detectionIdx: number;
      anchor: ActiveIdentityAnchor;
      cost: number;
    }

    const pairs: MatchPair[] = [];
    for (let dIdx = 0; dIdx < detections.length; dIdx++) {
      const det = detections[dIdx];
      for (const anchor of existingAnchors) {
        const dist = distance2D(det.center, anchor.center);
        if (dist > this.maxSpatialMatchDistance) {
          continue;
        }
        const handednessPenalty =
          det.handedness !== 'Unknown' &&
          anchor.handedness !== 'Unknown' &&
          det.handedness !== anchor.handedness
            ? 0.4
            : 0;
        pairs.push({
          detectionIdx: dIdx,
          anchor,
          cost: dist + handednessPenalty,
        });
      }
    }

    pairs.sort((a, b) => a.cost - b.cost);

    const matchedDetections = new Set<number>();
    for (const pair of pairs) {
      if (
        matchedDetections.has(pair.detectionIdx) ||
        matchedAnchorIds.has(pair.anchor.handId)
      ) {
        continue;
      }
      matchedDetections.add(pair.detectionIdx);
      matchedAnchorIds.add(pair.anchor.handId);

      const det = detections[pair.detectionIdx];
      this.anchors.set(pair.anchor.handId, {
        handId: pair.anchor.handId,
        handedness:
          det.handedness !== 'Unknown' ? det.handedness : pair.anchor.handedness,
        center: det.center,
        lastSeenTimestampMs: timestampMs,
      });

      assignments[pair.detectionIdx] = {
        detectionIndex: det.detectionIndex,
        handId: pair.anchor.handId,
        isNew: false,
      };
    }

    // Any unmatched existing anchors have disappeared in this frame.
    const lostAnchors: ActiveIdentityAnchor[] = [];
    for (const anchor of existingAnchors) {
      if (!matchedAnchorIds.has(anchor.handId)) {
        lostAnchors.push(anchor);
        this.anchors.delete(anchor.handId);
      }
    }

    // Allocate fresh IDs for newly entered hands.
    for (let dIdx = 0; dIdx < detections.length; dIdx++) {
      if (matchedDetections.has(dIdx)) continue;
      const det = detections[dIdx];
      const handId = `hand-${this.nextIdCounter++}`;
      this.anchors.set(handId, {
        handId,
        handedness: det.handedness,
        center: det.center,
        lastSeenTimestampMs: timestampMs,
      });
      assignments[dIdx] = {
        detectionIndex: det.detectionIndex,
        handId,
        isNew: true,
      };
    }

    return { assignments, lostAnchors };
  }
}
