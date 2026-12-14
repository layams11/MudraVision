import type {
  ExtractedHandFeatures,
  FingerAnalysis,
  GestureEngineConfig,
} from '../types/handFeatures';
import {
  FOUNDATIONAL_MUDRA_EVALUATORS,
  buildMatchedMudraResult,
  buildUnknownMudraResult,
  type MudraClassificationResult,
} from './mudraRules';

/**
 * Modular classifier interface designed so rule-based recognition can be
 * replaced seamlessly with a trained TensorFlow.js / ONNX / MediaPipe ML model.
 */
export interface MudraClassifier {
  readonly id: string;
  readonly supportsCalibratedConfidence: boolean;
  classify: (
    features: ExtractedHandFeatures,
    config: GestureEngineConfig
  ) => MudraClassificationResult;
}

function hasValidNumericFingerMetrics(finger: FingerAnalysis): boolean {
  return (
    Number.isFinite(finger.extensionRatio) &&
    Number.isFinite(finger.bendRatio) &&
    Number.isFinite(finger.tipToMcpNorm) &&
    Number.isFinite(finger.tipToWristNorm) &&
    Number.isFinite(finger.tipToPalmNorm)
  );
}

function hasValidExtractedFeatures(features: ExtractedHandFeatures): {
  ok: boolean;
  reason?: string;
} {
  if (!features || !features.valid) {
    return {
      ok: false,
      reason: 'Insufficient or invalid 21-point hand landmark geometry.',
    };
  }
  if (!Number.isFinite(features.palmScale) || features.palmScale <= 1e-6) {
    return {
      ok: false,
      reason: 'Degenerate palm scale detected; cannot normalize distances.',
    };
  }
  const fingerList = Object.values(features.fingers);
  for (const f of fingerList) {
    if (!hasValidNumericFingerMetrics(f)) {
      return {
        ok: false,
        reason: `Invalid or NaN feature values computed for ${f.label}.`,
      };
    }
  }
  const distances = Object.values(features.relationships.distances);
  if (distances.some((d) => !Number.isFinite(d))) {
    return {
      ok: false,
      reason: 'Invalid or NaN normalized fingertip distances.',
    };
  }
  return { ok: true };
}

export class RuleBasedMudraClassifier implements MudraClassifier {
  public readonly id = 'asamyuta-core-6-weighted-v4';
  public readonly supportsCalibratedConfidence = false;

  public classify(
    features: ExtractedHandFeatures,
    config: GestureEngineConfig
  ): MudraClassificationResult {
    const featureValidity = hasValidExtractedFeatures(features);
    if (!featureValidity.ok) {
      return buildUnknownMudraResult(
        featureValidity.reason ?? 'Invalid extracted hand features.',
        []
      );
    }

    const candidates = FOUNDATIONAL_MUDRA_EVALUATORS.map((rule) => ({
      rule,
      evalResult: rule.evaluate(features, config),
    }));

    // Always rank candidates by weighted score descending (then matched status & precedence)
    // so Diagnostic Mode reliably displays the Top 3 candidates and closest match.
    const orderedCandidates = [...candidates]
      .sort((a, b) => {
        if (b.evalResult.score !== a.evalResult.score) {
          return b.evalResult.score - a.evalResult.score;
        }
        if (a.evalResult.matched !== b.evalResult.matched) {
          return a.evalResult.matched ? -1 : 1;
        }
        return a.rule.precedence - b.rule.precedence;
      })
      .map((c) => c.evalResult);

    const passing = candidates
      .filter(
        (c) =>
          c.evalResult.matched &&
          c.evalResult.score >= config.mudraMatchThreshold
      )
      .sort((a, b) => {
        if (b.evalResult.score !== a.evalResult.score) {
          return b.evalResult.score - a.evalResult.score;
        }
        return a.rule.precedence - b.rule.precedence;
      });

    if (passing.length === 0) {
      const closest = orderedCandidates[0];
      const topReason =
        closest && !closest.matched
          ? `Closest (${closest.name} ${closest.score.toFixed(2)}): ${closest.rejectionReasons[0] ?? 'criteria unmet'}.`
          : closest
            ? `Closest (${closest.name}) scored ${closest.score.toFixed(2)} < threshold ${config.mudraMatchThreshold.toFixed(2)}.`
            : 'Hand posture does not match any of the 6 supported mudras.';
      return buildUnknownMudraResult(topReason, orderedCandidates);
    }

    const top1 = passing[0];
    const top2 = passing[1];

    if (
      top2 &&
      top1.evalResult.score - top2.evalResult.score <
        config.mudraAmbiguityMargin
    ) {
      return buildUnknownMudraResult(
        `Ambiguous posture between ${top1.evalResult.name} (${top1.evalResult.score.toFixed(2)}) and ${top2.evalResult.name} (${top2.evalResult.score.toFixed(2)}).`,
        orderedCandidates
      );
    }

    return buildMatchedMudraResult(
      top1.evalResult.mudraId,
      top1.evalResult.score,
      top1.rule.precedence,
      top1.evalResult.passedChecks.join(' · '),
      orderedCandidates
    );
  }
}

export const defaultMudraClassifier: MudraClassifier =
  new RuleBasedMudraClassifier();
