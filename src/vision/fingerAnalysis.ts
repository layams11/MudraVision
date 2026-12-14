import type {
  FingerAnalysis,
  FingerExtensionState,
  FingerJointAnglesDeg,
  FingerName,
  GestureEngineConfig,
  Point3D,
  ThumbPositionLabel,
} from '../types/handFeatures';
import {
  angleBetweenVectorsDeg,
  calculateJointAngleDeg,
  clamp,
  distance3D,
  normalizeVector,
  subtractVectors,
} from './geometry';

interface FingerJointIndices {
  name: FingerName;
  label: string;
  mcp: number;
  pip: number;
  dip: number;
  tip: number;
}

const NON_THUMB_FINGERS: FingerJointIndices[] = [
  { name: 'index', label: 'Index', mcp: 5, pip: 6, dip: 7, tip: 8 },
  { name: 'middle', label: 'Middle', mcp: 9, pip: 10, dip: 11, tip: 12 },
  { name: 'ring', label: 'Ring', mcp: 13, pip: 14, dip: 15, tip: 16 },
  { name: 'pinky', label: 'Pinky', mcp: 17, pip: 18, dip: 19, tip: 20 },
];

function classifyFingerStateWithHysteresis(
  straightnessDeg: number | null,
  pipAngleDeg: number | null,
  tipToWristRatio: number,
  tipToMcpNorm: number,
  tipToPalmNorm: number,
  previousState: FingerExtensionState | undefined,
  config: GestureEngineConfig
): FingerExtensionState {
  if (straightnessDeg === null || !Number.isFinite(straightnessDeg)) {
    return 'uncertain';
  }

  const h = config.fingerHysteresisDeg;
  const extThresh = config.fingerExtensionThresholdDeg;
  const curlThresh = config.fingerCurlThresholdDeg;

  const enterExtendedDeg =
    previousState === 'extended' ? extThresh - h : extThresh;
  const enterCurledDeg = previousState === 'curled' ? curlThresh + h : curlThresh;

  if (
    straightnessDeg >= enterExtendedDeg &&
    tipToWristRatio >= 1.1 &&
    tipToMcpNorm >= 0.44
  ) {
    return 'extended';
  }

  const pipFlexedIntoPalm =
    pipAngleDeg !== null &&
    pipAngleDeg <= enterCurledDeg - 6 &&
    tipToMcpNorm <= 0.56;
  const tuckedNearPalm =
    tipToPalmNorm <= 0.55 && straightnessDeg < enterExtendedDeg - 12;

  if (
    straightnessDeg <= enterCurledDeg ||
    pipFlexedIntoPalm ||
    tuckedNearPalm ||
    tipToWristRatio <= 0.96 ||
    tipToMcpNorm <= 0.38
  ) {
    return 'curled';
  }

  return 'partially-bent';
}

function analyzeNonThumbFinger(
  landmarks: ReadonlyArray<Point3D>,
  palmCenter: Point3D,
  palmScale: number,
  spec: FingerJointIndices,
  previousState: FingerExtensionState | undefined,
  config: GestureEngineConfig
): FingerAnalysis {
  const wrist = landmarks[0];
  const mcp = landmarks[spec.mcp];
  const pip = landmarks[spec.pip];
  const dip = landmarks[spec.dip];
  const tip = landmarks[spec.tip];

  const mcpAngleDeg = calculateJointAngleDeg(wrist, mcp, pip);
  const pipOrIpAngleDeg = calculateJointAngleDeg(mcp, pip, dip);
  const dipAngleDeg = calculateJointAngleDeg(pip, dip, tip);

  const angles: FingerJointAnglesDeg = {
    mcpAngleDeg,
    pipOrIpAngleDeg,
    dipAngleDeg,
    abductionAngleDeg: null,
  };

  const tipToMcpNorm = distance3D(tip, mcp) / palmScale;
  const tipToWristNorm = distance3D(tip, wrist) / palmScale;
  const mcpToWristNorm = Math.max(0.25, distance3D(mcp, wrist) / palmScale);
  const tipToWristRatio = tipToWristNorm / mcpToWristNorm;
  const tipToPalmNorm = distance3D(tip, palmCenter) / palmScale;

  // Exclude lateral MCP abduction from straightness so fanned-out fingers (Alapadma)
  // still register true PIP+DIP extension accurately.
  let straightnessDeg: number | null = null;
  if (pipOrIpAngleDeg !== null && dipAngleDeg !== null) {
    straightnessDeg = pipOrIpAngleDeg * 0.68 + dipAngleDeg * 0.32;
  } else if (pipOrIpAngleDeg !== null) {
    straightnessDeg = pipOrIpAngleDeg;
  }

  const state = classifyFingerStateWithHysteresis(
    straightnessDeg,
    pipOrIpAngleDeg,
    tipToWristRatio,
    tipToMcpNorm,
    tipToPalmNorm,
    previousState,
    config
  );

  const extensionRatio =
    straightnessDeg !== null
      ? clamp((straightnessDeg - 65) / (175 - 65), 0, 1)
      : 0;
  const bendRatio = clamp(1 - extensionRatio, 0, 1);

  return {
    finger: spec.name,
    label: spec.label,
    state,
    angles,
    extensionRatio,
    bendRatio,
    tipToMcpNorm,
    tipToWristNorm,
    tipToPalmNorm,
    direction: normalizeVector(subtractVectors(tip, mcp)),
  };
}

function deriveThumbPositionLabel(
  state: FingerExtensionState,
  thumbToIndexMcpNorm: number,
  thumbToPinkyMcpNorm: number,
  thumbToMiddlePipNorm: number,
  thumbToIndexTipNorm: number,
  abductionAngleDeg: number | null
): ThumbPositionLabel {
  if (thumbToIndexTipNorm <= 0.42) {
    return 'Opposed / Pinching';
  }
  if (
    state === 'extended' &&
    thumbToIndexMcpNorm >= 0.48 &&
    (thumbToIndexMcpNorm >= 0.72 ||
      abductionAngleDeg === null ||
      abductionAngleDeg >= 20)
  ) {
    return 'Extended Outward';
  }
  if (thumbToPinkyMcpNorm < 0.65 || thumbToMiddlePipNorm < 0.52) {
    return 'Wrapped Across Palm';
  }
  if (thumbToIndexMcpNorm < 0.56) {
    return 'Tucked Beside Palm';
  }
  return 'Neutral / Bent';
}

function analyzeThumb(
  landmarks: ReadonlyArray<Point3D>,
  palmCenter: Point3D,
  palmScale: number,
  previousState: FingerExtensionState | undefined,
  config: GestureEngineConfig
): FingerAnalysis {
  const wrist = landmarks[0];
  const cmc = landmarks[1];
  const mcp = landmarks[2];
  const ip = landmarks[3];
  const tip = landmarks[4];
  const indexMcp = landmarks[5];
  const indexTip = landmarks[8];
  const middlePip = landmarks[10];
  const pinkyMcp = landmarks[17];

  const mcpAngleDeg = calculateJointAngleDeg(cmc, mcp, ip);
  const pipOrIpAngleDeg = calculateJointAngleDeg(mcp, ip, tip);
  const abductionAngleDeg = angleBetweenVectorsDeg(
    subtractVectors(tip, cmc),
    subtractVectors(indexMcp, wrist)
  );

  const angles: FingerJointAnglesDeg = {
    mcpAngleDeg,
    pipOrIpAngleDeg,
    dipAngleDeg: null,
    abductionAngleDeg,
  };

  const tipToMcpNorm = distance3D(tip, mcp) / palmScale;
  const tipToWristNorm = distance3D(tip, wrist) / palmScale;
  const tipToPalmNorm = distance3D(tip, palmCenter) / palmScale;
  const thumbToPinkyMcpNorm = distance3D(tip, pinkyMcp) / palmScale;
  const thumbToIndexMcpNorm = distance3D(tip, indexMcp) / palmScale;
  const thumbToMiddlePipNorm = distance3D(tip, middlePip) / palmScale;
  const thumbToIndexTipNorm = distance3D(tip, indexTip) / palmScale;

  let state: FingerExtensionState = 'uncertain';
  let extensionRatio = 0;

  if (mcpAngleDeg !== null && pipOrIpAngleDeg !== null) {
    const thumbStraightness = mcpAngleDeg * 0.45 + pipOrIpAngleDeg * 0.55;
    const extOffset = config.fingerExtensionThresholdDeg - 140;
    const curlOffset = config.fingerCurlThresholdDeg - 120;
    const h = config.fingerHysteresisDeg;

    const thumbExtDeg =
      (previousState === 'extended' ? 138 - h : 138) + extOffset * 0.45;
    const thumbCurlDeg =
      (previousState === 'curled' ? 124 + h : 124) + curlOffset * 0.45;

    const isClearAboveOrAbducted =
      thumbToIndexMcpNorm >= 0.72 ||
      abductionAngleDeg === null ||
      abductionAngleDeg >= 28;
    const isSeparatedFromPalm =
      thumbToPinkyMcpNorm > 0.78 &&
      thumbToIndexMcpNorm > 0.52 &&
      isClearAboveOrAbducted;
    const isTuckedBesideIndex =
      thumbToIndexMcpNorm <= 0.68 &&
      (abductionAngleDeg !== null && abductionAngleDeg < 28);
    const isTuckedAcrossPalm =
      thumbToPinkyMcpNorm < 0.66 || thumbToIndexMcpNorm < 0.38;

    if (thumbStraightness >= thumbExtDeg && isSeparatedFromPalm) {
      state = 'extended';
    } else if (thumbStraightness <= thumbCurlDeg || isTuckedAcrossPalm) {
      state = 'curled';
    } else if (isTuckedBesideIndex) {
      state = 'partially-bent';
    } else {
      state = 'partially-bent';
    }

    const angleScore = clamp((thumbStraightness - 95) / (172 - 95), 0, 1);
    const sepScore = clamp((thumbToPinkyMcpNorm - 0.45) / (1.25 - 0.45), 0, 1);
    extensionRatio = clamp(angleScore * 0.65 + sepScore * 0.35, 0, 1);
  }

  const bendRatio = clamp(1 - extensionRatio, 0, 1);
  const thumbPositionLabel = deriveThumbPositionLabel(
    state,
    thumbToIndexMcpNorm,
    thumbToPinkyMcpNorm,
    thumbToMiddlePipNorm,
    thumbToIndexTipNorm,
    abductionAngleDeg
  );

  return {
    finger: 'thumb',
    label: 'Thumb',
    state,
    angles,
    extensionRatio,
    bendRatio,
    tipToMcpNorm,
    tipToWristNorm,
    tipToPalmNorm,
    thumbToPinkyMcpNorm,
    thumbToIndexMcpNorm,
    thumbToMiddlePipNorm,
    thumbPositionLabel,
    direction: normalizeVector(subtractVectors(tip, cmc)),
  };
}

export function analyzeAllFingers(
  landmarks: ReadonlyArray<Point3D>,
  palmCenter: Point3D,
  palmScale: number,
  config: GestureEngineConfig,
  previousStates?: Partial<Record<FingerName, FingerExtensionState>>
): Record<FingerName, FingerAnalysis> {
  const thumb = analyzeThumb(
    landmarks,
    palmCenter,
    palmScale,
    previousStates?.thumb,
    config
  );

  const result = {
    thumb,
  } as Record<FingerName, FingerAnalysis>;

  for (const spec of NON_THUMB_FINGERS) {
    result[spec.name] = analyzeNonThumbFinger(
      landmarks,
      palmCenter,
      palmScale,
      spec,
      previousStates?.[spec.name],
      config
    );
  }

  return result;
}
