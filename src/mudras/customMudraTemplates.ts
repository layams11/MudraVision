import type {
  ExtractedHandFeatures,
  FingerExtensionState,
  FingerJointAnglesDeg,
  FingerName,
  FingertipDistances,
  PalmDirectionLabel,
} from '../types/handFeatures';

export type CustomHandednessHint = 'any' | 'Left' | 'Right';

export const CUSTOM_TEMPLATE_STORAGE_KEY = 'mudravision.customMudraTemplates.v1';
export const MAX_CUSTOM_TEMPLATES = 40;
export const DEFAULT_ANGLE_TOLERANCE_DEG = 24;
export const DEFAULT_DISTANCE_TOLERANCE_NORM = 0.28;
export const DEFAULT_MATCH_THRESHOLD = 0.72;

export const FINGER_NAMES: ReadonlyArray<FingerName> = [
  'thumb',
  'index',
  'middle',
  'ring',
  'pinky',
];

export const DISTANCE_KEYS: ReadonlyArray<keyof FingertipDistances> = [
  'thumbIndex',
  'thumbMiddle',
  'thumbRing',
  'thumbPinky',
  'indexMiddle',
  'middleRing',
  'ringPinky',
];

export const DISTANCE_LABELS: Record<keyof FingertipDistances, string> = {
  thumbIndex: 'Thumb–Index',
  thumbMiddle: 'Thumb–Middle',
  thumbRing: 'Thumb–Ring',
  thumbPinky: 'Thumb–Pinky',
  indexMiddle: 'Index–Middle',
  middleRing: 'Middle–Ring',
  ringPinky: 'Ring–Pinky',
};

const DISTANCE_WEIGHTS: Record<keyof FingertipDistances, number> = {
  thumbIndex: 1.4,
  thumbMiddle: 1.25,
  thumbRing: 1.15,
  thumbPinky: 1.1,
  indexMiddle: 0.9,
  middleRing: 0.85,
  ringPinky: 0.85,
};

export interface CustomMudraSignature {
  anglesDeg: Record<FingerName, FingerJointAnglesDeg>;
  pinchDistances: FingertipDistances;
  extensionRatios: Record<FingerName, number>;
  averageAdjacentGapNorm: number;
  palmDirection: PalmDirectionLabel;
  fingerStates: Record<FingerName, FingerExtensionState>;
}

export interface CustomMudraSampleVariance {
  avgAngleSpreadDeg: number;
  avgDistanceSpreadNorm: number;
}

export interface CustomMudraTemplate extends CustomMudraSignature {
  id: string;
  name: string;
  sanskrit: string;
  description: string;
  handednessHint: CustomHandednessHint;
  capturedAtIso: string;
  sampleCount: number;
  angleToleranceDeg: number;
  distanceToleranceNorm: number;
  matchThreshold: number;
  enabled: boolean;
  sampleVariance: CustomMudraSampleVariance;
}

export interface CustomMudraTemplateInput {
  name: string;
  sanskrit?: string;
  description?: string;
  handednessHint?: CustomHandednessHint;
  angleToleranceDeg?: number;
  distanceToleranceNorm?: number;
  matchThreshold?: number;
}

export interface FingerAngleDelta {
  mcpDeltaDeg: number | null;
  pipOrIpDeltaDeg: number | null;
  dipDeltaDeg: number | null;
  abductionDeltaDeg: number | null;
}

export interface CustomMudraEvaluation {
  templateId: string;
  name: string;
  sanskrit: string;
  matched: boolean;
  handednessCompatible: boolean;
  overallScore: number;
  angleScore: number;
  distanceScore: number;
  maxAngleDiffDeg: number;
  maxDistanceDiffNorm: number;
  angleDeltasDeg: Record<FingerName, FingerAngleDelta>;
  distanceDeltasNorm: Record<keyof FingertipDistances, number>;
}

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundOrNull(value: number | null | undefined, decimals = 1): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }
  return roundTo(value, decimals);
}

function finiteOrDefault(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function sanitizeToleranceDeg(value: number | undefined): number {
  return roundTo(clamp(finiteOrDefault(value, DEFAULT_ANGLE_TOLERANCE_DEG), 8, 45), 0);
}

function sanitizeDistanceTolerance(value: number | undefined): number {
  return roundTo(
    clamp(finiteOrDefault(value, DEFAULT_DISTANCE_TOLERANCE_NORM), 0.08, 0.65),
    2
  );
}

function sanitizeMatchThreshold(value: number | undefined): number {
  return roundTo(clamp(finiteOrDefault(value, DEFAULT_MATCH_THRESHOLD), 0.5, 0.95), 2);
}

function generateTemplateId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  const rand = Math.random().toString(36).slice(2, 7);
  return `custom-${slug || 'mudra'}-${Date.now().toString(36)}-${rand}`;
}

/**
 * Extracts a clean, serializable angle and pinch-distance signature from live hand features.
 * Returns null if features are invalid or contain non-finite pinch distances.
 */
export function extractTemplateSignature(
  features: ExtractedHandFeatures
): CustomMudraSignature | null {
  if (!features || !features.valid) {
    return null;
  }

  for (const key of DISTANCE_KEYS) {
    if (!Number.isFinite(features.relationships.distances[key])) {
      return null;
    }
  }

  const anglesDeg = {} as Record<FingerName, FingerJointAnglesDeg>;
  const extensionRatios = {} as Record<FingerName, number>;
  const fingerStates = {} as Record<FingerName, FingerExtensionState>;

  for (const finger of FINGER_NAMES) {
    const f = features.fingers[finger];
    if (!f || !Number.isFinite(f.extensionRatio)) {
      return null;
    }
    anglesDeg[finger] = {
      mcpAngleDeg: roundOrNull(f.angles.mcpAngleDeg, 1),
      pipOrIpAngleDeg: roundOrNull(f.angles.pipOrIpAngleDeg, 1),
      dipAngleDeg: roundOrNull(f.angles.dipAngleDeg, 1),
      abductionAngleDeg: roundOrNull(f.angles.abductionAngleDeg, 1),
    };
    extensionRatios[finger] = roundTo(clamp(f.extensionRatio, 0, 1), 3);
    fingerStates[finger] = f.state;
  }

  const pinchDistances: FingertipDistances = {
    thumbIndex: roundTo(features.relationships.distances.thumbIndex, 3),
    thumbMiddle: roundTo(features.relationships.distances.thumbMiddle, 3),
    thumbRing: roundTo(features.relationships.distances.thumbRing, 3),
    thumbPinky: roundTo(features.relationships.distances.thumbPinky, 3),
    indexMiddle: roundTo(features.relationships.distances.indexMiddle, 3),
    middleRing: roundTo(features.relationships.distances.middleRing, 3),
    ringPinky: roundTo(features.relationships.distances.ringPinky, 3),
  };

  return {
    anglesDeg,
    pinchDistances,
    extensionRatios,
    averageAdjacentGapNorm: roundTo(
      finiteOrDefault(features.relationships.averageAdjacentGapNorm, 0),
      3
    ),
    palmDirection: features.orientation.palmDirection,
    fingerStates,
  };
}

function meanAndSpread(values: number[]): { mean: number | null; spread: number } {
  const finite = values.filter((v) => Number.isFinite(v));
  if (finite.length === 0) return { mean: null, spread: 0 };
  const mean = finite.reduce((sum, v) => sum + v, 0) / finite.length;
  if (finite.length === 1) return { mean, spread: 0 };
  const variance =
    finite.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / finite.length;
  return { mean, spread: Math.sqrt(variance) };
}

/**
 * Averages one or more captured signatures into a noise-reduced template signature
 * and reports the average standard deviation across angles and pinch distances.
 */
export function averageTemplateSignatures(
  samples: ReadonlyArray<CustomMudraSignature>
): { signature: CustomMudraSignature; variance: CustomMudraSampleVariance } | null {
  if (samples.length === 0) return null;

  const angleSpreads: number[] = [];
  const distanceSpreads: number[] = [];

  const anglesDeg = {} as Record<FingerName, FingerJointAnglesDeg>;
  const extensionRatios = {} as Record<FingerName, number>;
  const fingerStates = {} as Record<FingerName, FingerExtensionState>;

  for (const finger of FINGER_NAMES) {
    const mcpStats = meanAndSpread(
      samples
        .map((s) => s.anglesDeg[finger].mcpAngleDeg)
        .filter((v): v is number => v !== null)
    );
    const pipStats = meanAndSpread(
      samples
        .map((s) => s.anglesDeg[finger].pipOrIpAngleDeg)
        .filter((v): v is number => v !== null)
    );
    const dipStats = meanAndSpread(
      samples
        .map((s) => s.anglesDeg[finger].dipAngleDeg)
        .filter((v): v is number => v !== null)
    );
    const abdStats = meanAndSpread(
      samples
        .map((s) => s.anglesDeg[finger].abductionAngleDeg)
        .filter((v): v is number => v !== null)
    );

    if (mcpStats.mean !== null) angleSpreads.push(mcpStats.spread);
    if (pipStats.mean !== null) angleSpreads.push(pipStats.spread);
    if (dipStats.mean !== null) angleSpreads.push(dipStats.spread);
    if (abdStats.mean !== null) angleSpreads.push(abdStats.spread);

    anglesDeg[finger] = {
      mcpAngleDeg: roundOrNull(mcpStats.mean, 1),
      pipOrIpAngleDeg: roundOrNull(pipStats.mean, 1),
      dipAngleDeg: roundOrNull(dipStats.mean, 1),
      abductionAngleDeg: roundOrNull(abdStats.mean, 1),
    };

    const extStats = meanAndSpread(samples.map((s) => s.extensionRatios[finger]));
    extensionRatios[finger] = roundTo(clamp(extStats.mean ?? 0, 0, 1), 3);

    // Majority vote for finger extension state
    const counts = new Map<FingerExtensionState, number>();
    for (const sample of samples) {
      const state = sample.fingerStates[finger];
      counts.set(state, (counts.get(state) ?? 0) + 1);
    }
    let bestState: FingerExtensionState = samples[0].fingerStates[finger];
    let bestCount = -1;
    counts.forEach((count, state) => {
      if (count > bestCount) {
        bestCount = count;
        bestState = state;
      }
    });
    fingerStates[finger] = bestState;
  }

  const pinchDistances = {} as FingertipDistances;
  for (const key of DISTANCE_KEYS) {
    const stats = meanAndSpread(samples.map((s) => s.pinchDistances[key]));
    pinchDistances[key] = roundTo(stats.mean ?? 0, 3);
    distanceSpreads.push(stats.spread);
  }

  const gapStats = meanAndSpread(samples.map((s) => s.averageAdjacentGapNorm));

  // Majority vote for palm direction
  const palmCounts = new Map<PalmDirectionLabel, number>();
  for (const sample of samples) {
    palmCounts.set(
      sample.palmDirection,
      (palmCounts.get(sample.palmDirection) ?? 0) + 1
    );
  }
  let bestPalm: PalmDirectionLabel = samples[0].palmDirection;
  let bestPalmCount = -1;
  palmCounts.forEach((count, dir) => {
    if (count > bestPalmCount) {
      bestPalmCount = count;
      bestPalm = dir;
    }
  });

  const avgAngleSpreadDeg =
    angleSpreads.length > 0
      ? roundTo(angleSpreads.reduce((a, b) => a + b, 0) / angleSpreads.length, 1)
      : 0;
  const avgDistanceSpreadNorm =
    distanceSpreads.length > 0
      ? roundTo(
          distanceSpreads.reduce((a, b) => a + b, 0) / distanceSpreads.length,
          3
        )
      : 0;

  return {
    signature: {
      anglesDeg,
      pinchDistances,
      extensionRatios,
      averageAdjacentGapNorm: roundTo(gapStats.mean ?? 0, 3),
      palmDirection: bestPalm,
      fingerStates,
    },
    variance: {
      avgAngleSpreadDeg,
      avgDistanceSpreadNorm,
    },
  };
}

export function buildCustomMudraTemplate(
  input: CustomMudraTemplateInput,
  samples: ReadonlyArray<CustomMudraSignature>,
  existingId?: string
): { ok: true; template: CustomMudraTemplate } | { ok: false; error: string } {
  const trimmedName = input.name.trim().slice(0, 48);
  if (!trimmedName) {
    return { ok: false, error: 'Enter a name for this custom mudra template.' };
  }

  const averaged = averageTemplateSignatures(samples);
  if (!averaged) {
    return {
      ok: false,
      error: 'Hold a valid hand in view before capturing a template.',
    };
  }

  const handednessHint: CustomHandednessHint =
    input.handednessHint === 'Left' || input.handednessHint === 'Right'
      ? input.handednessHint
      : 'any';

  const template: CustomMudraTemplate = {
    id: existingId ?? generateTemplateId(trimmedName),
    name: trimmedName,
    sanskrit: (input.sanskrit ?? '').trim().slice(0, 48),
    description: (input.description ?? '').trim().slice(0, 140),
    handednessHint,
    capturedAtIso: new Date().toISOString(),
    sampleCount: samples.length,
    angleToleranceDeg: sanitizeToleranceDeg(input.angleToleranceDeg),
    distanceToleranceNorm: sanitizeDistanceTolerance(input.distanceToleranceNorm),
    matchThreshold: sanitizeMatchThreshold(input.matchThreshold),
    enabled: true,
    sampleVariance: averaged.variance,
    ...averaged.signature,
  };

  return { ok: true, template };
}

/**
 * Smooth tolerance-based similarity kernel:
 * returns 1.0 when diff === 0, ~0.72 at 1× tolerance, and smoothly decays toward 0 at 2.5× tolerance.
 */
function toleranceSimilarity(absDiff: number, tolerance: number): number {
  const safeTol = Math.max(1e-4, tolerance);
  const ratio = absDiff / safeTol;
  if (ratio <= 0.15) return 1;
  return clamp(Math.exp(-0.33 * Math.pow(ratio, 2)), 0, 1);
}

/**
 * Compares live hand features against a user-defined mudra template using
 * weighted joint-angle similarity (60%) and normalized pinch/gap distance similarity (40%).
 */
export function scoreCustomMudraTemplate(
  template: CustomMudraTemplate,
  features: ExtractedHandFeatures,
  handedness: 'Left' | 'Right' | 'Unknown' = 'Unknown'
): CustomMudraEvaluation {
  const handednessCompatible =
    template.handednessHint === 'any' ||
    handedness === 'Unknown' ||
    template.handednessHint === handedness;

  const emptyAngleDeltas = {} as Record<FingerName, FingerAngleDelta>;
  const emptyDistanceDeltas = {} as Record<keyof FingertipDistances, number>;
  for (const finger of FINGER_NAMES) {
    emptyAngleDeltas[finger] = {
      mcpDeltaDeg: null,
      pipOrIpDeltaDeg: null,
      dipDeltaDeg: null,
      abductionDeltaDeg: null,
    };
  }
  for (const key of DISTANCE_KEYS) {
    emptyDistanceDeltas[key] = 0;
  }

  if (!features || !features.valid) {
    return {
      templateId: template.id,
      name: template.name,
      sanskrit: template.sanskrit,
      matched: false,
      handednessCompatible,
      overallScore: 0,
      angleScore: 0,
      distanceScore: 0,
      maxAngleDiffDeg: 0,
      maxDistanceDiffNorm: 0,
      angleDeltasDeg: emptyAngleDeltas,
      distanceDeltasNorm: emptyDistanceDeltas,
    };
  }

  let angleWeightedSum = 0;
  let angleWeightTotal = 0;
  let maxAngleDiffDeg = 0;

  const angleDeltasDeg = {} as Record<FingerName, FingerAngleDelta>;
  const angleTol = Math.max(8, template.angleToleranceDeg);

  for (const finger of FINGER_NAMES) {
    const saved = template.anglesDeg[finger];
    const live = features.fingers[finger].angles;

    const jointChecks: Array<{
      key: keyof FingerAngleDelta;
      savedVal: number | null;
      liveVal: number | null;
      weight: number;
    }> = [
      { key: 'mcpDeltaDeg', savedVal: saved.mcpAngleDeg, liveVal: live.mcpAngleDeg, weight: 0.9 },
      {
        key: 'pipOrIpDeltaDeg',
        savedVal: saved.pipOrIpAngleDeg,
        liveVal: live.pipOrIpAngleDeg,
        weight: 1.5,
      },
      { key: 'dipDeltaDeg', savedVal: saved.dipAngleDeg, liveVal: live.dipAngleDeg, weight: 1.2 },
      {
        key: 'abductionDeltaDeg',
        savedVal: saved.abductionAngleDeg,
        liveVal: live.abductionAngleDeg,
        weight: finger === 'thumb' ? 1.1 : 0,
      },
    ];

    const deltaEntry: FingerAngleDelta = {
      mcpDeltaDeg: null,
      pipOrIpDeltaDeg: null,
      dipDeltaDeg: null,
      abductionDeltaDeg: null,
    };

    for (const check of jointChecks) {
      if (
        check.weight <= 0 ||
        check.savedVal === null ||
        check.liveVal === null ||
        !Number.isFinite(check.savedVal) ||
        !Number.isFinite(check.liveVal)
      ) {
        continue;
      }
      const diff = check.liveVal - check.savedVal;
      const absDiff = Math.abs(diff);
      deltaEntry[check.key] = roundTo(diff, 1);
      if (absDiff > maxAngleDiffDeg) {
        maxAngleDiffDeg = absDiff;
      }
      angleWeightedSum += toleranceSimilarity(absDiff, angleTol) * check.weight;
      angleWeightTotal += check.weight;
    }

    angleDeltasDeg[finger] = deltaEntry;
  }

  let distWeightedSum = 0;
  let distWeightTotal = 0;
  let maxDistanceDiffNorm = 0;
  const distanceDeltasNorm = {} as Record<keyof FingertipDistances, number>;
  const distTol = Math.max(0.08, template.distanceToleranceNorm);

  for (const key of DISTANCE_KEYS) {
    const savedVal = template.pinchDistances[key];
    const liveVal = features.relationships.distances[key];
    if (!Number.isFinite(savedVal) || !Number.isFinite(liveVal)) {
      distanceDeltasNorm[key] = 0;
      continue;
    }
    const diff = liveVal - savedVal;
    const absDiff = Math.abs(diff);
    distanceDeltasNorm[key] = roundTo(diff, 3);
    if (absDiff > maxDistanceDiffNorm) {
      maxDistanceDiffNorm = absDiff;
    }
    const w = DISTANCE_WEIGHTS[key];
    distWeightedSum += toleranceSimilarity(absDiff, distTol) * w;
    distWeightTotal += w;
  }

  const angleScore = angleWeightTotal > 0 ? angleWeightedSum / angleWeightTotal : 0;
  const distanceScore = distWeightTotal > 0 ? distWeightedSum / distWeightTotal : 0;
  const overallScore = roundTo(angleScore * 0.6 + distanceScore * 0.4, 3);

  const matched =
    handednessCompatible &&
    template.enabled &&
    overallScore >= template.matchThreshold;

  return {
    templateId: template.id,
    name: template.name,
    sanskrit: template.sanskrit,
    matched,
    handednessCompatible,
    overallScore,
    angleScore: roundTo(angleScore, 3),
    distanceScore: roundTo(distanceScore, 3),
    maxAngleDiffDeg: roundTo(maxAngleDiffDeg, 1),
    maxDistanceDiffNorm: roundTo(maxDistanceDiffNorm, 3),
    angleDeltasDeg,
    distanceDeltasNorm,
  };
}

export function evaluateCustomMudraTemplates(
  templates: ReadonlyArray<CustomMudraTemplate>,
  features: ExtractedHandFeatures | null,
  handedness: 'Left' | 'Right' | 'Unknown' = 'Unknown'
): {
  evaluations: CustomMudraEvaluation[];
  bestMatch: CustomMudraEvaluation | null;
} {
  if (!features || !features.valid || templates.length === 0) {
    return { evaluations: [], bestMatch: null };
  }

  const evaluations = templates
    .map((tpl) => scoreCustomMudraTemplate(tpl, features, handedness))
    .sort((a, b) => {
      if (a.matched !== b.matched) return a.matched ? -1 : 1;
      return b.overallScore - a.overallScore;
    });

  const bestMatch = evaluations.find((e) => e.matched) ?? null;
  return { evaluations, bestMatch };
}

function sanitizeImportedTemplate(raw: unknown): CustomMudraTemplate | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.name !== 'string' || !obj.name.trim()) return null;

  const rawAngles = obj.anglesDeg as Record<string, Record<string, unknown>> | undefined;
  const rawDistances = obj.pinchDistances as Record<string, unknown> | undefined;
  if (!rawAngles || typeof rawAngles !== 'object' || !rawDistances || typeof rawDistances !== 'object') {
    return null;
  }

  const anglesDeg = {} as Record<FingerName, FingerJointAnglesDeg>;
  const extensionRatios = {} as Record<FingerName, number>;
  const fingerStates = {} as Record<FingerName, FingerExtensionState>;
  const rawExt = (obj.extensionRatios ?? {}) as Record<string, unknown>;
  const rawStates = (obj.fingerStates ?? {}) as Record<string, unknown>;

  for (const finger of FINGER_NAMES) {
    const a = rawAngles[finger];
    if (!a || typeof a !== 'object') return null;
    anglesDeg[finger] = {
      mcpAngleDeg: roundOrNull(a.mcpAngleDeg as number | null, 1),
      pipOrIpAngleDeg: roundOrNull(a.pipOrIpAngleDeg as number | null, 1),
      dipAngleDeg: roundOrNull(a.dipAngleDeg as number | null, 1),
      abductionAngleDeg: roundOrNull(a.abductionAngleDeg as number | null, 1),
    };
    extensionRatios[finger] = roundTo(clamp(finiteOrDefault(rawExt[finger], 0.5), 0, 1), 3);
    const st = rawStates[finger];
    fingerStates[finger] =
      st === 'extended' || st === 'partially-bent' || st === 'curled' || st === 'uncertain'
        ? st
        : 'uncertain';
  }

  const pinchDistances = {} as FingertipDistances;
  for (const key of DISTANCE_KEYS) {
    const val = rawDistances[key];
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
      return null;
    }
    pinchDistances[key] = roundTo(clamp(val, 0, 8), 3);
  }

  const palmRaw = obj.palmDirection;
  const validPalms: ReadonlyArray<PalmDirectionLabel> = [
    'Facing Camera',
    'Facing Away',
    'Tilted Left',
    'Tilted Right',
    'Tilted Up',
    'Tilted Down',
    'Uncertain',
  ];
  const palmDirection: PalmDirectionLabel = validPalms.includes(palmRaw as PalmDirectionLabel)
    ? (palmRaw as PalmDirectionLabel)
    : 'Uncertain';

  const handednessHint: CustomHandednessHint =
    obj.handednessHint === 'Left' || obj.handednessHint === 'Right'
      ? obj.handednessHint
      : 'any';

  const rawVar = (obj.sampleVariance ?? {}) as Record<string, unknown>;
  const name = obj.name.trim().slice(0, 48);

  return {
    id:
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().slice(0, 64)
        : generateTemplateId(name),
    name,
    sanskrit: typeof obj.sanskrit === 'string' ? obj.sanskrit.trim().slice(0, 48) : '',
    description:
      typeof obj.description === 'string' ? obj.description.trim().slice(0, 140) : '',
    handednessHint,
    capturedAtIso:
      typeof obj.capturedAtIso === 'string' && obj.capturedAtIso
        ? obj.capturedAtIso
        : new Date().toISOString(),
    sampleCount: Math.max(1, Math.round(finiteOrDefault(obj.sampleCount, 1))),
    angleToleranceDeg: sanitizeToleranceDeg(
      typeof obj.angleToleranceDeg === 'number' ? obj.angleToleranceDeg : undefined
    ),
    distanceToleranceNorm: sanitizeDistanceTolerance(
      typeof obj.distanceToleranceNorm === 'number'
        ? obj.distanceToleranceNorm
        : undefined
    ),
    matchThreshold: sanitizeMatchThreshold(
      typeof obj.matchThreshold === 'number' ? obj.matchThreshold : undefined
    ),
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : true,
    sampleVariance: {
      avgAngleSpreadDeg: roundTo(Math.max(0, finiteOrDefault(rawVar.avgAngleSpreadDeg, 0)), 1),
      avgDistanceSpreadNorm: roundTo(
        Math.max(0, finiteOrDefault(rawVar.avgDistanceSpreadNorm, 0)),
        3
      ),
    },
    anglesDeg,
    pinchDistances,
    extensionRatios,
    averageAdjacentGapNorm: roundTo(
      Math.max(0, finiteOrDefault(obj.averageAdjacentGapNorm, 0)),
      3
    ),
    palmDirection,
    fingerStates,
  };
}

export function exportCustomTemplatesJson(
  templates: ReadonlyArray<CustomMudraTemplate>
): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      app: 'MudraVision',
      exportedAtIso: new Date().toISOString(),
      templates,
    },
    null,
    2
  );
}

export function parseImportedCustomTemplatesJson(rawJson: string): {
  ok: true;
  templates: CustomMudraTemplate[];
} | {
  ok: false;
  error: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'File is not valid JSON.' };
  }

  const candidateList = Array.isArray(parsed)
    ? parsed
    : parsed &&
        typeof parsed === 'object' &&
        Array.isArray((parsed as { templates?: unknown }).templates)
      ? (parsed as { templates: unknown[] }).templates
      : null;

  if (!candidateList) {
    return {
      ok: false,
      error: 'Expected a MudraVision template export JSON containing a templates array.',
    };
  }

  const sanitized: CustomMudraTemplate[] = [];
  const seenIds = new Set<string>();
  for (const item of candidateList) {
    const clean = sanitizeImportedTemplate(item);
    if (!clean) continue;
    let uniqueId = clean.id;
    while (seenIds.has(uniqueId)) {
      uniqueId = generateTemplateId(clean.name);
    }
    seenIds.add(uniqueId);
    sanitized.push({ ...clean, id: uniqueId });
    if (sanitized.length >= MAX_CUSTOM_TEMPLATES) break;
  }

  if (sanitized.length === 0) {
    return {
      ok: false,
      error: 'No valid custom mudra templates were found in the file.',
    };
  }

  return { ok: true, templates: sanitized };
}

export function loadCustomMudraTemplates(): CustomMudraTemplate[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_TEMPLATE_STORAGE_KEY);
    if (!raw) return [];
    const result = parseImportedCustomTemplatesJson(raw);
    return result.ok ? result.templates : [];
  } catch {
    return [];
  }
}

export function saveCustomMudraTemplates(
  templates: ReadonlyArray<CustomMudraTemplate>
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      CUSTOM_TEMPLATE_STORAGE_KEY,
      JSON.stringify(templates.slice(0, MAX_CUSTOM_TEMPLATES))
    );
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}
