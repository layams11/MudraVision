import type {
  ExtractedHandFeatures,
  GestureClassification,
  GestureEngineConfig,
} from '../types/handFeatures';
import { GESTURE_LABELS, ORDERED_GESTURE_RULES } from './gestureRules';

export function classifyHandGesture(
  features: ExtractedHandFeatures,
  config: GestureEngineConfig
): GestureClassification {
  if (!features.valid) {
    return {
      gesture: 'unknown',
      label: GESTURE_LABELS.unknown,
      uncalibratedScore: 0,
      isCalibratedProbability: false,
      matchedRulePrecedence: null,
      reason: 'Insufficient or invalid hand landmark geometry.',
    };
  }

  for (const rule of ORDERED_GESTURE_RULES) {
    const match = rule.evaluate(features, config);
    if (match) {
      return match;
    }
  }

  return {
    gesture: 'unknown',
    label: GESTURE_LABELS.unknown,
    uncalibratedScore: 0,
    isCalibratedProbability: false,
    matchedRulePrecedence: null,
    reason: 'Hand posture does not reliably satisfy any configured gesture rule.',
  };
}
