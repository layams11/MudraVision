import type {
  ExtractedHandFeatures,
  FingerAnalysis,
  GestureEngineConfig,
} from '../types/handFeatures';
import { clamp, magnitude3D, subtractVectors } from '../vision/geometry';
import {
  MUDRA_MAP,
  type AsamyutaMudraId,
  type LiveSupportedMudraId,
} from './asamyutaCatalog';

export interface MudraCandidateEvaluation {
  mudraId: LiveSupportedMudraId;
  name: string;
  matched: boolean;
  /** Weighted geometric feature-matching score in [0, 1]. */
  score: number;
  passedChecks: string[];
  rejectionReasons: string[];
}

export interface MudraClassificationResult {
  mudraId: AsamyutaMudraId;
  name: string;
  sanskrit: string;
  devanagari: string;
  category: 'Asamyuta Hasta (Single-Hand)' | 'Unclassified';
  traditionalUsage: string;
  isSupported: boolean;
  /** Weighted geometric feature-matching score in [0, 1] when matched; null when unknown. */
  heuristicMatchScore: number | null;
  /** Reserved for future trained ML classifier probabilities; always null in rule-based engine. */
  modelConfidence: number | null;
  matchedRulePrecedence: number | null;
  reason: string;
  /** Top candidate evaluations sorted by weighted score descending for Diagnostic Mode. */
  candidates: MudraCandidateEvaluation[];
}

export interface MudraRuleEvaluator {
  id: LiveSupportedMudraId;
  precedence: number;
  evaluate: (
    features: ExtractedHandFeatures,
    config: GestureEngineConfig
  ) => MudraCandidateEvaluation;
}

export function buildMatchedMudraResult(
  id: LiveSupportedMudraId,
  score: number,
  precedence: number,
  reason: string,
  candidates: MudraCandidateEvaluation[]
): MudraClassificationResult {
  const meta = MUDRA_MAP[id];
  return {
    mudraId: id,
    name: meta.name,
    sanskrit: `${meta.sanskrit} · ${meta.devanagari}`,
    devanagari: meta.devanagari,
    category: meta.category,
    traditionalUsage: meta.traditionalUsage,
    isSupported: true,
    heuristicMatchScore: clamp(score, 0, 1),
    modelConfidence: null,
    matchedRulePrecedence: precedence,
    reason,
    candidates,
  };
}

export function buildUnknownMudraResult(
  reason: string,
  candidates: MudraCandidateEvaluation[] = []
): MudraClassificationResult {
  return {
    mudraId: 'unknown',
    name: 'Unknown Mudra',
    sanskrit: 'Unrecognized Posture',
    devanagari: '',
    category: 'Unclassified',
    traditionalUsage:
      'Posture does not reliably match Pataka, Tripataka, Ardhapataka, Mushti, Shikhara, or Suchi.',
    isSupported: false,
    heuristicMatchScore: null,
    modelConfidence: null,
    matchedRulePrecedence: null,
    reason,
    candidates,
  };
}

function fingerStraightnessDeg(finger: FingerAnalysis): number | null {
  const pip = finger.angles.pipOrIpAngleDeg;
  const dip = finger.angles.dipAngleDeg;
  if (pip !== null && dip !== null) {
    return pip * 0.68 + dip * 0.32;
  }
  return pip;
}

/**
 * Continuous extension fit in [0, 1] driven by configurable extension threshold,
 * geometric extensionRatio, and MCP-to-tip reach so natural pinky arch does not collapse score.
 */
function scoreExtendedFinger(
  finger: FingerAnalysis,
  config: GestureEngineConfig,
  reachTarget = 0.56
): number {
  const deg = fingerStraightnessDeg(finger);
  const targetDeg = config.fingerExtensionThresholdDeg;
  const angleScore =
    deg !== null ? clamp((deg - (targetDeg - 42)) / 52, 0, 1) : finger.extensionRatio;
  const reachScore = clamp((finger.tipToMcpNorm - 0.32) / reachTarget, 0, 1);
  return clamp(0.68 * angleScore + 0.32 * reachScore, 0, 1);
}

/**
 * Continuous curl fit in [0, 1] combining PIP/DIP bend angle with palm/MCP tuck distance.
 * Resilient to MediaPipe self-occlusion where DIP straightens even though the tip rests on the palm.
 */
function scoreCurledFinger(
  finger: FingerAnalysis,
  config: GestureEngineConfig
): number {
  const deg = fingerStraightnessDeg(finger);
  const pip = finger.angles.pipOrIpAngleDeg;
  const curlDeg = config.fingerCurlThresholdDeg;

  const avgAngleScore =
    deg !== null ? clamp((curlDeg + 35 - deg) / 68, 0, 1) : finger.bendRatio;
  const pipAngleScore =
    pip !== null ? clamp((curlDeg + 25 - pip) / 65, 0, 1) : avgAngleScore;
  const palmTuckScore = clamp((0.86 - finger.tipToPalmNorm) / 0.44, 0, 1);
  const mcpTuckScore = clamp((0.68 - finger.tipToMcpNorm) / 0.36, 0, 1);

  const jointCurl = Math.max(avgAngleScore, pipAngleScore * 0.95);
  const spatialCurl = 0.55 * palmTuckScore + 0.45 * mcpTuckScore;
  return clamp(Math.max(0.6 * jointCurl + 0.4 * spatialCurl, spatialCurl * 0.92), 0, 1);
}

function makeEval(
  id: LiveSupportedMudraId,
  passedChecks: string[],
  rejectionReasons: string[],
  score: number,
  config: GestureEngineConfig
): MudraCandidateEvaluation {
  const clampedScore = clamp(score, 0, 1);
  const extraReasons = [...rejectionReasons];
  if (extraReasons.length === 0 && clampedScore < config.mudraMatchThreshold) {
    extraReasons.push(
      `Weighted score ${clampedScore.toFixed(2)} below match threshold ${config.mudraMatchThreshold.toFixed(2)}`
    );
  }
  return {
    mudraId: id,
    name: MUDRA_MAP[id].name,
    matched: extraReasons.length === 0,
    score: clampedScore,
    passedChecks,
    rejectionReasons: extraReasons,
  };
}

/**
 * Active foundational mudra evaluators (6 total: Pataka, Tripataka, Ardhapataka, Mushti, Shikhara, Suchi).
 * Uses verified Bharatanatyam Abhinaya Darpana geometry with weighted feature matching
 * and minimal anatomical sanity guards so natural hand variation succeeds reliably
 * while truly mismatched or ambiguous poses remain "Unknown Mudra".
 */
export const FOUNDATIONAL_MUDRA_EVALUATORS: MudraRuleEvaluator[] = [
  {
    id: 'pataka',
    precedence: 1,
    evaluate: (features, config) => {
      const passed: string[] = [];
      const rejected: string[] = [];
      const { thumb, index, middle, ring, pinky } = features.fingers;
      const { distances, averageAdjacentGapNorm } = features.relationships;

      const idxFit = scoreExtendedFinger(index, config, 0.54);
      const midFit = scoreExtendedFinger(middle, config, 0.58);
      const rngFit = scoreExtendedFinger(ring, config, 0.54);
      const pnkFit = scoreExtendedFinger(pinky, config, 0.44);
      const fourExtFit = (idxFit + midFit + rngFit + pnkFit) / 4;

      const nonThumbStates = [
        ['Index', index],
        ['Middle', middle],
        ['Ring', ring],
        ['Pinky', pinky],
      ] as const;

      const extendedCount = nonThumbStates.filter(
        ([, f]) => f.state === 'extended'
      ).length;
      const curledFingers = nonThumbStates
        .filter(([, f]) => f.state === 'curled')
        .map(([name]) => name);

      const idxDeg = fingerStraightnessDeg(index) ?? 150;
      const midDeg = fingerStraightnessDeg(middle) ?? 150;
      const rngDeg = fingerStraightnessDeg(ring) ?? 150;
      const pnkDeg = fingerStraightnessDeg(pinky) ?? 150;
      const ringDropFromNeighbors = Math.min(midDeg, pnkDeg) - rngDeg;
      const bothUlnarBent =
        ring.state !== 'extended' &&
        pinky.state !== 'extended' &&
        (midDeg - rngDeg > 20 || midDeg - pnkDeg > 20);

      if (curledFingers.length > 0) {
        rejected.push(
          `${curledFingers.join(', ')} curled (all 4 fingers must extend for Pataka)`
        );
      } else if (bothUlnarBent) {
        rejected.push(
          `Ring & Pinky bent relative to Index/Middle (resembles Ardhapataka)`
        );
      } else if (ringDropFromNeighbors > 24 && rngFit < 0.65) {
        rejected.push(
          `Ring bent ${Math.round(ringDropFromNeighbors)}° below Middle/Pinky (resembles Tripataka)`
        );
      } else if (extendedCount < 3 && fourExtFit < 0.65) {
        rejected.push(
          `Only ${extendedCount}/4 fingers extended (4-finger extension fit=${fourExtFit.toFixed(2)})`
        );
      } else {
        passed.push(
          `4 fingers extended (${extendedCount}/4 straight, fit=${fourExtFit.toFixed(2)})`
        );
      }

      // Adduction score: fingers held reasonably close together (without brittle cutoff at 0.31)
      const adductionFit = clamp(
        1 - Math.max(0, averageAdjacentGapNorm - 0.25) / 0.34,
        0,
        1
      );
      if (averageAdjacentGapNorm > 0.52) {
        rejected.push(
          `Fingers splayed too wide for Pataka (avg gap=${averageAdjacentGapNorm.toFixed(2)} > 0.52)`
        );
      } else {
        passed.push(
          `Fingers held together (avg gap=${averageAdjacentGapNorm.toFixed(2)})`
        );
      }

      // Thumb position: bent/tucked along radial palm/index base, not pinching index tip, not abducted wide outward
      const abduction = thumb.angles.abductionAngleDeg ?? 25;
      const thumbToIdxMcp = thumb.thumbToIndexMcpNorm ?? 0.6;
      const thumbMcpFit = clamp(1 - Math.max(0, thumbToIdxMcp - 0.34) / 0.65, 0, 1);
      const thumbAbductFit = clamp(1 - Math.max(0, abduction - 20) / 40, 0, 1);
      const thumbTuckFit = 0.55 * thumbMcpFit + 0.45 * thumbAbductFit;

      const isPinchingIndex = distances.thumbIndex < 0.36;
      const isWideAbducted =
        thumb.thumbPositionLabel === 'Extended Outward' &&
        abduction > 44 &&
        thumbToIdxMcp > 0.8;

      if (isPinchingIndex) {
        rejected.push(
          `Thumb pinching index tip (dist=${distances.thumbIndex.toFixed(2)} < 0.36)`
        );
      } else if (isWideAbducted) {
        rejected.push(
          `Thumb abducted wide outward (${Math.round(abduction)}°, toIdxMCP=${thumbToIdxMcp.toFixed(2)})`
        );
      } else {
        passed.push(
          `Thumb aligned beside palm (${thumb.thumbPositionLabel ?? thumb.state})`
        );
      }

      const score =
        0.52 * fourExtFit + 0.24 * adductionFit + 0.24 * thumbTuckFit;

      return makeEval('pataka', passed, rejected, score, config);
    },
  },
  {
    id: 'tripataka',
    precedence: 2,
    evaluate: (features, config) => {
      const passed: string[] = [];
      const rejected: string[] = [];
      const { thumb, index, middle, ring, pinky } = features.fingers;
      const { distances } = features.relationships;

      const idxFit = scoreExtendedFinger(index, config, 0.54);
      const midFit = scoreExtendedFinger(middle, config, 0.58);
      const pnkFit = scoreExtendedFinger(pinky, config, 0.44);
      const threeExtFit = (idxFit + midFit + pnkFit) / 3;

      const idxDeg = fingerStraightnessDeg(index) ?? 150;
      const midDeg = fingerStraightnessDeg(middle) ?? 150;
      const pnkDeg = fingerStraightnessDeg(pinky) ?? 150;
      const rngDeg = fingerStraightnessDeg(ring) ?? 120;

      const extTriplet = [
        ['Index', index, idxFit],
        ['Middle', middle, midFit],
        ['Pinky', pinky, pnkFit],
      ] as const;

      const curledExt = extTriplet
        .filter(([, f]) => f.state === 'curled')
        .map(([name]) => name);
      const extendedExtCount = extTriplet.filter(
        ([, f]) => f.state === 'extended'
      ).length;

      if (curledExt.length > 0) {
        rejected.push(
          `${curledExt.join(', ')} curled (Index, Middle & Pinky must stay extended)`
        );
      } else if (pnkFit < 0.52 && pnkDeg < midDeg - 22) {
        rejected.push(
          `Pinky bent downward with Ring (pinky=${Math.round(pnkDeg)}°, resembles Ardhapataka)`
        );
      } else if (extendedExtCount < 2 && threeExtFit < 0.64) {
        rejected.push(
          `Index/Middle/Pinky insufficient extension (fit=${threeExtFit.toFixed(2)})`
        );
      } else {
        passed.push(
          `Index, Middle & Pinky extended (fit=${threeExtFit.toFixed(2)})`
        );
      }

      const refExtDeg = Math.min(idxDeg, midDeg, pnkDeg);
      const ringDropDeg = refExtDeg - rngDeg;
      const ringBentFit = Math.max(
        scoreCurledFinger(ring, config),
        clamp((ringDropDeg - 14) / 38, 0, 1)
      );

      const ringDistinctlyBent =
        ring.state === 'curled' ||
        ((ring.state === 'partially-bent' || ring.bendRatio >= 0.34) &&
          (ringDropDeg >= 20 || ring.bendRatio >= 0.44));

      if (ringDistinctlyBent) {
        passed.push(
          `Ring bent downward (${Math.round(rngDeg)}°, drop=${Math.round(ringDropDeg)}°)`
        );
      } else {
        rejected.push(
          `Ring too straight for Tripataka (${Math.round(rngDeg)}°, drop=${Math.round(ringDropDeg)}°)`
        );
      }

      // Thumb bent/tucked beside palm (shared Pataka thumb posture)
      const abduction = thumb.angles.abductionAngleDeg ?? 25;
      const thumbToIdxMcp = thumb.thumbToIndexMcpNorm ?? 0.6;
      const thumbMcpFit = clamp(1 - Math.max(0, thumbToIdxMcp - 0.34) / 0.65, 0, 1);
      const thumbAbductFit = clamp(1 - Math.max(0, abduction - 20) / 40, 0, 1);
      const thumbTuckFit = 0.55 * thumbMcpFit + 0.45 * thumbAbductFit;

      if (distances.thumbIndex < 0.36) {
        rejected.push(
          `Thumb pinching index tip (dist=${distances.thumbIndex.toFixed(2)} < 0.36)`
        );
      } else if (
        thumb.thumbPositionLabel === 'Extended Outward' &&
        abduction > 44 &&
        thumbToIdxMcp > 0.8
      ) {
        rejected.push(
          `Thumb abducted wide outward (${Math.round(abduction)}°)`
        );
      } else {
        passed.push(
          `Thumb tucked beside palm (${thumb.thumbPositionLabel ?? thumb.state})`
        );
      }

      if (distances.indexMiddle > 0.44) {
        rejected.push(
          `Index–Middle spread too wide (${distances.indexMiddle.toFixed(2)} > 0.44)`
        );
      }

      const score =
        0.44 * threeExtFit + 0.36 * ringBentFit + 0.2 * thumbTuckFit;

      return makeEval('tripataka', passed, rejected, score, config);
    },
  },
  {
    id: 'ardhapataka',
    precedence: 3,
    evaluate: (features, config) => {
      const passed: string[] = [];
      const rejected: string[] = [];
      const { thumb, index, middle, ring, pinky } = features.fingers;
      const { distances } = features.relationships;

      const idxFit = scoreExtendedFinger(index, config, 0.54);
      const midFit = scoreExtendedFinger(middle, config, 0.58);
      const twoExtFit = (idxFit + midFit) / 2;

      const idxDeg = fingerStraightnessDeg(index) ?? 150;
      const midDeg = fingerStraightnessDeg(middle) ?? 150;
      const rngDeg = fingerStraightnessDeg(ring) ?? 110;
      const pnkDeg = fingerStraightnessDeg(pinky) ?? 110;
      const refExtDeg = Math.min(idxDeg, midDeg);

      if (
        index.state === 'curled' ||
        middle.state === 'curled' ||
        (index.state !== 'extended' && idxFit < 0.62) ||
        (middle.state !== 'extended' && midFit < 0.62)
      ) {
        rejected.push(
          `Index (${index.state}) & Middle (${middle.state}) must both extend for Ardhapataka`
        );
      } else {
        passed.push(
          `Index & Middle extended (fit=${twoExtFit.toFixed(2)})`
        );
      }

      if (distances.indexMiddle > 0.36) {
        rejected.push(
          `Index–Middle spread V (${distances.indexMiddle.toFixed(2)} > 0.36, resembles Kartarimukha)`
        );
      } else {
        passed.push(
          `Index & Middle held together (gap=${distances.indexMiddle.toFixed(2)})`
        );
      }
      const joinFit = clamp(1 - Math.max(0, distances.indexMiddle - 0.18) / 0.22, 0, 1);

      const ringDropDeg = refExtDeg - rngDeg;
      const pinkyDropDeg = refExtDeg - pnkDeg;
      const ringBent =
        ring.state === 'curled' ||
        ((ring.state === 'partially-bent' || ring.bendRatio >= 0.34) &&
          (ringDropDeg >= 20 || ring.bendRatio >= 0.44));
      const pinkyBent =
        pinky.state === 'curled' ||
        ((pinky.state === 'partially-bent' || pinky.bendRatio >= 0.34) &&
          (pinkyDropDeg >= 20 || pinky.bendRatio >= 0.44));

      if (!ringBent || !pinkyBent) {
        rejected.push(
          `Both Ring (${ring.state}, ${Math.round(rngDeg)}°) & Pinky (${pinky.state}, ${Math.round(pnkDeg)}°) must bend`
        );
      } else {
        passed.push(
          `Ring (${Math.round(rngDeg)}°) & Pinky (${Math.round(pnkDeg)}°) bent downward`
        );
      }

      const ringBentFit = Math.max(
        scoreCurledFinger(ring, config),
        clamp((ringDropDeg - 14) / 38, 0, 1)
      );
      const pinkyBentFit = Math.max(
        scoreCurledFinger(pinky, config),
        clamp((pinkyDropDeg - 14) / 38, 0, 1)
      );
      const ulnarBentFit = (ringBentFit + pinkyBentFit) / 2;

      const abduction = thumb.angles.abductionAngleDeg ?? 25;
      const thumbToIdxMcp = thumb.thumbToIndexMcpNorm ?? 0.6;
      const thumbMcpFit = clamp(1 - Math.max(0, thumbToIdxMcp - 0.34) / 0.65, 0, 1);
      const thumbAbductFit = clamp(1 - Math.max(0, abduction - 20) / 40, 0, 1);
      const thumbTuckFit = 0.55 * thumbMcpFit + 0.45 * thumbAbductFit;

      if (distances.thumbIndex < 0.36) {
        rejected.push(
          `Thumb pinching index tip (dist=${distances.thumbIndex.toFixed(2)} < 0.36)`
        );
      } else if (
        thumb.thumbPositionLabel === 'Extended Outward' &&
        abduction > 44 &&
        thumbToIdxMcp > 0.8
      ) {
        rejected.push(
          `Thumb abducted wide outward (${Math.round(abduction)}°)`
        );
      } else {
        passed.push(
          `Thumb tucked beside palm (${thumb.thumbPositionLabel ?? thumb.state})`
        );
      }

      const score =
        0.36 * twoExtFit +
        0.34 * ulnarBentFit +
        0.16 * joinFit +
        0.14 * thumbTuckFit;

      return makeEval('ardhapataka', passed, rejected, score, config);
    },
  },
  {
    id: 'mushti',
    precedence: 2,
    evaluate: (features, config) => {
      const passed: string[] = [];
      const rejected: string[] = [];
      const { thumb, index, middle, ring, pinky } = features.fingers;

      const idxCurl = scoreCurledFinger(index, config);
      const midCurl = scoreCurledFinger(middle, config);
      const rngCurl = scoreCurledFinger(ring, config);
      const pnkCurl = scoreCurledFinger(pinky, config);
      const fourCurlFit = (idxCurl + midCurl + rngCurl + pnkCurl) / 4;

      const nonThumb = [
        ['Index', index],
        ['Middle', middle],
        ['Ring', ring],
        ['Pinky', pinky],
      ] as const;

      const extendedFingers = nonThumb
        .filter(([, f]) => f.state === 'extended')
        .map(([name]) => name);
      const curledCount = nonThumb.filter(([, f]) => f.state === 'curled').length;

      if (extendedFingers.length > 0) {
        rejected.push(
          `${extendedFingers.join(', ')} extended (all 4 fingers must curl into fist)`
        );
      } else if (curledCount < 2 && fourCurlFit < 0.62) {
        rejected.push(
          `Fingers not sufficiently curled into palm (curl fit=${fourCurlFit.toFixed(2)})`
        );
      } else {
        passed.push(
          `Fingers curled into fist (${curledCount}/4 tight, fit=${fourCurlFit.toFixed(2)})`
        );
      }

      // Thumb wrapped across or folded over curled fingers (reject Shikhara / thumbs-up)
      const abduction = thumb.angles.abductionAngleDeg ?? 25;
      const toMiddlePip = thumb.thumbToMiddlePipNorm ?? 0.65;
      const toPinkyMcp = thumb.thumbToPinkyMcpNorm ?? 0.75;

      let thumbPalmUpY = 0;
      if (features.palmRelativeLandmarks.length === 21) {
        const tv = subtractVectors(
          features.palmRelativeLandmarks[4],
          features.palmRelativeLandmarks[2]
        );
        const tMag = magnitude3D(tv);
        thumbPalmUpY = tMag > 1e-5 ? tv.y / tMag : 0;
      }

      const thumbWrapFit = Math.max(
        clamp(1 - Math.max(0, toMiddlePip - 0.18) / 0.85, 0, 1),
        clamp(1 - Math.max(0, toPinkyMcp - 0.28) / 0.85, 0, 1),
        clamp(thumb.bendRatio / 0.55, 0, 1)
      );

      const isThumbExtendedClear =
        thumb.state === 'extended' &&
        (toMiddlePip > 0.72 || thumbPalmUpY >= 0.3 || abduction > 34);

      if (isThumbExtendedClear) {
        rejected.push(
          `Thumb extended clear of fist (${thumb.thumbPositionLabel ?? thumb.state}, upY=${thumbPalmUpY.toFixed(2)})`
        );
      } else {
        passed.push(
          `Thumb wrapped across fist (${thumb.thumbPositionLabel ?? thumb.state})`
        );
      }

      const score = 0.66 * fourCurlFit + 0.34 * thumbWrapFit;

      return makeEval('mushti', passed, rejected, score, config);
    },
  },
  {
    id: 'shikhara',
    precedence: 5,
    evaluate: (features, config) => {
      const passed: string[] = [];
      const rejected: string[] = [];
      const { thumb, index, middle, ring, pinky } = features.fingers;

      const idxCurl = scoreCurledFinger(index, config);
      const midCurl = scoreCurledFinger(middle, config);
      const rngCurl = scoreCurledFinger(ring, config);
      const pnkCurl = scoreCurledFinger(pinky, config);
      const fourCurlFit = (idxCurl + midCurl + rngCurl + pnkCurl) / 4;

      const nonThumb = [
        ['Index', index],
        ['Middle', middle],
        ['Ring', ring],
        ['Pinky', pinky],
      ] as const;

      const extendedFingers = nonThumb
        .filter(([, f]) => f.state === 'extended')
        .map(([name]) => name);
      const curledCount = nonThumb.filter(([, f]) => f.state === 'curled').length;

      if (extendedFingers.length > 0) {
        rejected.push(
          `${extendedFingers.join(', ')} extended (all 4 fingers must curl for Shikhara)`
        );
      } else if (curledCount < 2 && fourCurlFit < 0.62) {
        rejected.push(
          `Fingers not sufficiently curled into fist (curl fit=${fourCurlFit.toFixed(2)})`
        );
      } else {
        passed.push(
          `4 fingers curled into fist (${curledCount}/4 tight, fit=${fourCurlFit.toFixed(2)})`
        );
      }

      // Thumb must be extended upward along palm axis (+Y = Wrist -> Middle MCP)
      let thumbPalmUpY = 0;
      if (features.palmRelativeLandmarks.length === 21) {
        const thumbVec = subtractVectors(
          features.palmRelativeLandmarks[4],
          features.palmRelativeLandmarks[2]
        );
        const mag = magnitude3D(thumbVec);
        thumbPalmUpY = mag > 1e-5 ? thumbVec.y / mag : 0;
      }

      const toMiddlePip = thumb.thumbToMiddlePipNorm ?? 0.65;
      const toIndexMcp = thumb.thumbToIndexMcpNorm ?? 0.5;
      const thumbStraightDeg =
        thumb.angles.mcpAngleDeg !== null && thumb.angles.pipOrIpAngleDeg !== null
          ? thumb.angles.mcpAngleDeg * 0.45 + thumb.angles.pipOrIpAngleDeg * 0.55
          : 120;

      const thumbExtendedUp =
        (thumb.state === 'extended' ||
          (thumbStraightDeg >= 132 && toIndexMcp >= 0.65 && toMiddlePip >= 0.72)) &&
        thumbPalmUpY >= 0.32;

      if (!thumbExtendedUp) {
        if (thumbPalmUpY < 0.32) {
          rejected.push(
            `Thumb not pointing upright along palm axis (palmRelY=${thumbPalmUpY.toFixed(2)} < 0.32)`
          );
        } else {
          rejected.push(
            `Thumb is ${thumb.state} (must extend upward clear of fist)`
          );
        }
      } else {
        passed.push(
          `Thumb extended upright along palm axis (palmRelY=${thumbPalmUpY.toFixed(2)})`
        );
      }

      const thumbFit = clamp(
        0.5 * thumb.extensionRatio +
          0.5 * clamp((thumbPalmUpY - 0.25) / 0.7, 0, 1),
        0,
        1
      );
      const score = 0.46 * fourCurlFit + 0.54 * thumbFit;

      return makeEval('shikhara', passed, rejected, score, config);
    },
  },
  {
    id: 'suchi',
    precedence: 6,
    evaluate: (features, config) => {
      const passed: string[] = [];
      const rejected: string[] = [];
      const { thumb, index, middle, ring, pinky } = features.fingers;
      const { distances } = features.relationships;

      const indexExtFit = scoreExtendedFinger(index, config, 0.54);
      if (index.state === 'curled' || (index.state !== 'extended' && indexExtFit < 0.62)) {
        rejected.push(
          `Index is ${index.state} (fit=${indexExtFit.toFixed(2)}, expected extended)`
        );
      } else {
        passed.push(`Index extended (fit=${indexExtFit.toFixed(2)})`);
      }

      const midCurl = scoreCurledFinger(middle, config);
      const rngCurl = scoreCurledFinger(ring, config);
      const pnkCurl = scoreCurledFinger(pinky, config);
      const threeCurlFit = (midCurl + rngCurl + pnkCurl) / 3;

      const others = [
        ['Middle', middle],
        ['Ring', ring],
        ['Pinky', pinky],
      ] as const;

      const extendedOthers = others
        .filter(([, f]) => f.state === 'extended')
        .map(([name]) => name);
      const curledOthersCount = others.filter(
        ([, f]) => f.state === 'curled'
      ).length;

      if (extendedOthers.length > 0) {
        rejected.push(
          `${extendedOthers.join(', ')} extended (middle, ring, pinky must curl)`
        );
      } else if (curledOthersCount < 2 && threeCurlFit < 0.62) {
        rejected.push(
          `Middle/Ring/Pinky not sufficiently curled (fit=${threeCurlFit.toFixed(2)})`
        );
      } else {
        passed.push(
          `Middle, Ring & Pinky curled (${curledOthersCount}/3 tight, fit=${threeCurlFit.toFixed(2)})`
        );
      }

      const abduction = thumb.angles.abductionAngleDeg ?? 25;
      const toMiddlePip = thumb.thumbToMiddlePipNorm ?? 0.65;
      const thumbFoldFit = Math.max(
        clamp(1 - Math.max(0, toMiddlePip - 0.18) / 0.9, 0, 1),
        clamp(thumb.bendRatio / 0.55, 0, 1)
      );

      if (distances.thumbIndex < 0.4) {
        rejected.push(
          `Thumb too close to index tip (${distances.thumbIndex.toFixed(2)} < 0.40)`
        );
      } else if (
        thumb.state === 'extended' &&
        abduction > 44 &&
        distances.thumbIndex > 0.95
      ) {
        rejected.push(
          `Thumb extended wide outward (${Math.round(abduction)}°, resembles Chandrakala)`
        );
      } else {
        passed.push(
          `Thumb folded across palm (${thumb.thumbPositionLabel ?? thumb.state})`
        );
      }

      const score =
        0.46 * indexExtFit + 0.34 * threeCurlFit + 0.2 * thumbFoldFit;

      return makeEval('suchi', passed, rejected, score, config);
    },
  },
];
