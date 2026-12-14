import type {
  ExtractedHandFeatures,
  GestureClassification,
  GestureEngineConfig,
  GestureId,
} from '../types/handFeatures';
import { clamp } from '../vision/geometry';

export const GESTURE_LABELS: Record<GestureId, string> = {
  open_palm: 'Open Palm',
  closed_fist: 'Closed Fist',
  pointing_up: 'Pointing Up',
  victory_sign: 'Victory Sign',
  thumb_index_pinch: 'Thumb-Index Pinch',
  thumbs_up: 'Thumbs Up',
  thumbs_down: 'Thumbs Down',
  unknown: 'Unknown Gesture',
};

export const TESTABLE_GESTURES: Array<{
  id: Exclude<GestureId, 'unknown'>;
  label: string;
  cue: string;
}> = [
  {
    id: 'open_palm',
    label: 'Open Palm',
    cue: 'Extend all five fingers upright with relaxed spread.',
  },
  {
    id: 'closed_fist',
    label: 'Closed Fist',
    cue: 'Curl all four fingers and tuck the thumb across the palm.',
  },
  {
    id: 'pointing_up',
    label: 'Pointing Up',
    cue: 'Extend the index finger upward while curling middle, ring, and pinky.',
  },
  {
    id: 'victory_sign',
    label: 'Victory Sign',
    cue: 'Extend and separate index and middle fingers; curl ring and pinky.',
  },
  {
    id: 'thumb_index_pinch',
    label: 'Thumb-Index Pinch',
    cue: 'Bring thumb and index tips close together while keeping other fingers open or relaxed.',
  },
  {
    id: 'thumbs_up',
    label: 'Thumbs Up',
    cue: 'Curl all four fingers and point the extended thumb upward.',
  },
  {
    id: 'thumbs_down',
    label: 'Thumbs Down',
    cue: 'Curl all four fingers and point the extended thumb downward.',
  },
];

export interface GestureRuleDefinition {
  id: Exclude<GestureId, 'unknown'>;
  precedence: number;
  evaluate: (
    features: ExtractedHandFeatures,
    config: GestureEngineConfig
  ) => GestureClassification | null;
}

function makeClassification(
  gesture: GestureId,
  uncalibratedScore: number,
  matchedRulePrecedence: number | null,
  reason: string
): GestureClassification {
  return {
    gesture,
    label: GESTURE_LABELS[gesture],
    uncalibratedScore: clamp(uncalibratedScore, 0, 1),
    isCalibratedProbability: false,
    matchedRulePrecedence,
    reason,
  };
}

/**
 * Rule precedence prevents contradictory overlaps:
 * 1. Thumbs Up
 * 2. Thumbs Down
 * 3. Thumb-Index Pinch
 * 4. Closed Fist
 * 5. Pointing Up
 * 6. Victory Sign
 * 7. Open Palm
 */
export const ORDERED_GESTURE_RULES: GestureRuleDefinition[] = [
  {
    id: 'thumbs_up',
    precedence: 1,
    evaluate: (features) => {
      const { thumb, index, middle, ring, pinky } = features.fingers;
      const fourCurled =
        index.state === 'curled' &&
        middle.state === 'curled' &&
        ring.state === 'curled' &&
        pinky.state === 'curled';
      if (!fourCurled || thumb.state !== 'extended' || !thumb.direction) {
        return null;
      }
      // In image/world coordinates, -Y points toward the top of the frame.
      if (thumb.direction.y > -0.55) {
        return null;
      }
      const verticality = clamp((-thumb.direction.y - 0.55) / 0.45, 0, 1);
      const score = 0.72 + 0.28 * verticality * thumb.extensionRatio;
      return makeClassification(
        'thumbs_up',
        score,
        1,
        'Thumb extended upward while index, middle, ring, and pinky are curled.'
      );
    },
  },
  {
    id: 'thumbs_down',
    precedence: 2,
    evaluate: (features) => {
      const { thumb, index, middle, ring, pinky } = features.fingers;
      const fourCurled =
        index.state === 'curled' &&
        middle.state === 'curled' &&
        ring.state === 'curled' &&
        pinky.state === 'curled';
      if (!fourCurled || thumb.state !== 'extended' || !thumb.direction) {
        return null;
      }
      if (thumb.direction.y < 0.55) {
        return null;
      }
      const verticality = clamp((thumb.direction.y - 0.55) / 0.45, 0, 1);
      const score = 0.72 + 0.28 * verticality * thumb.extensionRatio;
      return makeClassification(
        'thumbs_down',
        score,
        2,
        'Thumb extended downward while index, middle, ring, and pinky are curled.'
      );
    },
  },
  {
    id: 'thumb_index_pinch',
    precedence: 3,
    evaluate: (features, config) => {
      const { pinch } = { pinch: features.relationships.thumbIndexPinch };
      if (!pinch.active) return null;

      const { middle, ring, pinky } = features.fingers;
      const hasOpenSupportingFinger =
        middle.state !== 'curled' ||
        ring.state !== 'curled' ||
        pinky.state !== 'curled';

      // Avoid misclassifying a tight closed fist as a pinch.
      if (!hasOpenSupportingFinger) {
        return null;
      }

      const closeness = clamp(
        1 - pinch.normalizedDistance / Math.max(0.05, config.pinchReleaseDistance),
        0,
        1
      );
      const score = 0.68 + 0.32 * closeness;
      return makeClassification(
        'thumb_index_pinch',
        score,
        3,
        'Thumb-index tip distance within pinch hysteresis band with supporting fingers uncurled.'
      );
    },
  },
  {
    id: 'closed_fist',
    precedence: 4,
    evaluate: (features) => {
      const { thumb, index, middle, ring, pinky } = features.fingers;
      const fourCurled =
        index.state === 'curled' &&
        middle.state === 'curled' &&
        ring.state === 'curled' &&
        pinky.state === 'curled';
      if (!fourCurled) return null;

      // Allow tucked or partially bent thumb, or extended thumb only if horizontal (not thumbs up/down).
      if (
        thumb.state === 'extended' &&
        thumb.direction &&
        Math.abs(thumb.direction.y) >= 0.55
      ) {
        return null;
      }

      const curlAvg =
        1 -
        (index.extensionRatio +
          middle.extensionRatio +
          ring.extensionRatio +
          pinky.extensionRatio) /
          4;
      const score = 0.7 + 0.3 * clamp(curlAvg, 0, 1);
      return makeClassification(
        'closed_fist',
        score,
        4,
        'All four non-thumb fingers curled with thumb folded inward.'
      );
    },
  },
  {
    id: 'pointing_up',
    precedence: 5,
    evaluate: (features) => {
      const { index, middle, ring, pinky } = features.fingers;
      if (
        index.state !== 'extended' ||
        middle.state !== 'curled' ||
        ring.state !== 'curled' ||
        pinky.state !== 'curled' ||
        !index.direction
      ) {
        return null;
      }

      // Require upward index orientation (-Y in image/world space).
      if (index.direction.y > -0.35) {
        return null;
      }

      const upwardness = clamp((-index.direction.y - 0.35) / 0.65, 0, 1);
      const score = 0.72 + 0.28 * upwardness * index.extensionRatio;
      return makeClassification(
        'pointing_up',
        score,
        5,
        'Index finger extended upward with middle, ring, and pinky curled.'
      );
    },
  },
  {
    id: 'victory_sign',
    precedence: 6,
    evaluate: (features) => {
      const { index, middle, ring, pinky } = features.fingers;
      if (
        index.state !== 'extended' ||
        middle.state !== 'extended' ||
        ring.state !== 'curled' ||
        pinky.state !== 'curled'
      ) {
        return null;
      }

      if (features.relationships.distances.indexMiddle < 0.18) {
        return null;
      }

      const spreadFactor = clamp(
        (features.relationships.distances.indexMiddle - 0.18) / 0.35,
        0,
        1
      );
      const score =
        0.72 +
        0.28 *
          ((index.extensionRatio + middle.extensionRatio) * 0.5 * 0.6 +
            spreadFactor * 0.4);
      return makeClassification(
        'victory_sign',
        score,
        6,
        'Index and middle fingers extended and separated while ring and pinky remain curled.'
      );
    },
  },
  {
    id: 'open_palm',
    precedence: 7,
    evaluate: (features) => {
      const { thumb, index, middle, ring, pinky } = features.fingers;
      const fourExtended =
        index.state === 'extended' &&
        middle.state === 'extended' &&
        ring.state === 'extended' &&
        pinky.state === 'extended';

      if (!fourExtended) return null;
      if (thumb.state === 'curled' || thumb.state === 'uncertain') return null;
      if (features.relationships.thumbIndexPinch.active) return null;

      const avgExt =
        (thumb.extensionRatio +
          index.extensionRatio +
          middle.extensionRatio +
          ring.extensionRatio +
          pinky.extensionRatio) /
        5;
      const score = 0.72 + 0.28 * clamp(avgExt, 0, 1);
      return makeClassification(
        'open_palm',
        score,
        7,
        'All five digits open/extended without active thumb-index pinch.'
      );
    },
  },
];
