import type { Landmark, NormalizedLandmark } from '@mediapipe/tasks-vision';
import type {
  CoordinateSystemKind,
  ExtractedHandFeatures,
  FingerCrossingCandidate,
  FingerExtensionState,
  FingerName,
  FingerRelationshipAnalysis,
  FingertipDistances,
  GestureEngineConfig,
  PinchState,
  Point3D,
} from '../types/handFeatures';
import { analyzeAllFingers } from './fingerAnalysis';
import {
  computePalmCenter,
  computePalmScale,
  distance3D,
  isValidLandmarkList,
  transformToPalmRelativeCoordinates,
} from './geometry';
import { estimatePalmOrientation } from './handOrientation';

export interface PreviousPinchMemory {
  thumbIndex: boolean;
  thumbMiddle: boolean;
}

function createEmptyFeatures(): ExtractedHandFeatures {
  const emptyFinger = (finger: FingerName, label: string) => ({
    finger,
    label,
    state: 'uncertain' as const,
    angles: {
      mcpAngleDeg: null,
      pipOrIpAngleDeg: null,
      dipAngleDeg: null,
      abductionAngleDeg: null,
    },
    extensionRatio: 0,
    bendRatio: 0,
    tipToMcpNorm: 0,
    tipToWristNorm: 0,
    tipToPalmNorm: 0,
    direction: null,
  });

  return {
    valid: false,
    coordinateSystemUsed: 'normalized-image',
    palmScale: 0,
    palmCenter: { x: 0, y: 0, z: 0 },
    palmRelativeLandmarks: [],
    fingers: {
      thumb: emptyFinger('thumb', 'Thumb'),
      index: emptyFinger('index', 'Index'),
      middle: emptyFinger('middle', 'Middle'),
      ring: emptyFinger('ring', 'Ring'),
      pinky: emptyFinger('pinky', 'Pinky'),
    },
    extendedFingerCount: 0,
    relationships: {
      distances: {
        thumbIndex: 0,
        thumbMiddle: 0,
        thumbRing: 0,
        thumbPinky: 0,
        indexMiddle: 0,
        middleRing: 0,
        ringPinky: 0,
      },
      thumbIndexPinch: { active: false, nearProximity: false, normalizedDistance: 0 },
      thumbMiddlePinch: { active: false, nearProximity: false, normalizedDistance: 0 },
      proximityPairs: [],
      spreadStatus: 'uncertain',
      averageAdjacentGapNorm: 0,
      crossingCandidates: [],
      proximityDisclaimer:
        'Landmark proximity reflects geometric closeness, not confirmed skin contact.',
    },
    orientation: {
      palmNormal: null,
      palmDirection: 'Uncertain',
      wristOrientationRad: null,
      handRollDeg: null,
      handCenterImage: { x: 0, y: 0 },
      isApproximate: true,
    },
  };
}

function evaluatePinchHysteresis(
  normalizedDistance: number,
  wasActive: boolean,
  config: GestureEngineConfig
): PinchState {
  const active = wasActive
    ? normalizedDistance <= config.pinchReleaseDistance
    : normalizedDistance <= config.pinchActivateDistance;

  return {
    active,
    nearProximity: normalizedDistance <= config.proximityThreshold,
    normalizedDistance,
  };
}

function detectCrossingCandidates(
  palmRelativeLandmarks: Point3D[],
  fingers: ExtractedHandFeatures['fingers']
): FingerCrossingCandidate[] {
  if (palmRelativeLandmarks.length < 21) return [];
  const candidates: FingerCrossingCandidate[] = [];

  // In palm-relative coordinates, +X points from Pinky MCP (#17) toward Index MCP (#5).
  // Uncrossed upright fingers normally follow: index.x > middle.x > ring.x > pinky.x.
  const checkPair = (
    pair: FingerCrossingCandidate['pair'],
    label: string,
    radialFinger: FingerName,
    ulnarFinger: FingerName,
    radialTipIdx: number,
    ulnarTipIdx: number
  ) => {
    const fA = fingers[radialFinger];
    const fB = fingers[ulnarFinger];
    if (fA.state === 'curled' || fB.state === 'curled') return;

    const radialX = palmRelativeLandmarks[radialTipIdx].x;
    const ulnarX = palmRelativeLandmarks[ulnarTipIdx].x;
    const overlap = ulnarX - radialX;
    if (overlap > 0.08) {
      candidates.push({
        pair,
        label,
        lateralOverlapNorm: overlap,
      });
    }
  };

  checkPair('index-middle', 'Index / Middle', 'index', 'middle', 8, 12);
  checkPair('middle-ring', 'Middle / Ring', 'middle', 'ring', 12, 16);
  checkPair('ring-pinky', 'Ring / Pinky', 'ring', 'pinky', 16, 20);

  return candidates;
}

function analyzeRelationships(
  landmarks: ReadonlyArray<Point3D>,
  palmScale: number,
  palmRelativeLandmarks: Point3D[],
  fingers: ExtractedHandFeatures['fingers'],
  previousPinch: PreviousPinchMemory | undefined,
  config: GestureEngineConfig
): FingerRelationshipAnalysis {
  const distances: FingertipDistances = {
    thumbIndex: distance3D(landmarks[4], landmarks[8]) / palmScale,
    thumbMiddle: distance3D(landmarks[4], landmarks[12]) / palmScale,
    thumbRing: distance3D(landmarks[4], landmarks[16]) / palmScale,
    thumbPinky: distance3D(landmarks[4], landmarks[20]) / palmScale,
    indexMiddle: distance3D(landmarks[8], landmarks[12]) / palmScale,
    middleRing: distance3D(landmarks[12], landmarks[16]) / palmScale,
    ringPinky: distance3D(landmarks[16], landmarks[20]) / palmScale,
  };

  const thumbIndexPinch = evaluatePinchHysteresis(
    distances.thumbIndex,
    previousPinch?.thumbIndex ?? false,
    config
  );
  const thumbMiddlePinch = evaluatePinchHysteresis(
    distances.thumbMiddle,
    previousPinch?.thumbMiddle ?? false,
    config
  );

  const proximityPairs: string[] = [];
  const namedPairs: Array<[string, number]> = [
    ['Thumb–Index', distances.thumbIndex],
    ['Thumb–Middle', distances.thumbMiddle],
    ['Thumb–Ring', distances.thumbRing],
    ['Thumb–Pinky', distances.thumbPinky],
    ['Index–Middle', distances.indexMiddle],
    ['Middle–Ring', distances.middleRing],
    ['Ring–Pinky', distances.ringPinky],
  ];

  for (const [label, dist] of namedPairs) {
    if (dist <= config.proximityThreshold) {
      proximityPairs.push(label);
    }
  }

  const averageAdjacentGapNorm =
    (distances.indexMiddle + distances.middleRing + distances.ringPinky) / 3;

  let spreadStatus: FingerRelationshipAnalysis['spreadStatus'] = 'neutral';
  const nonThumbExtended =
    (fingers.index.state === 'extended' ? 1 : 0) +
    (fingers.middle.state === 'extended' ? 1 : 0) +
    (fingers.ring.state === 'extended' ? 1 : 0) +
    (fingers.pinky.state === 'extended' ? 1 : 0);

  if (nonThumbExtended < 2) {
    spreadStatus = 'uncertain';
  } else if (averageAdjacentGapNorm >= 0.42) {
    spreadStatus = 'spread-apart';
  } else if (averageAdjacentGapNorm <= 0.27) {
    spreadStatus = 'held-together';
  }

  const crossingCandidates = detectCrossingCandidates(
    palmRelativeLandmarks,
    fingers
  );

  return {
    distances,
    thumbIndexPinch,
    thumbMiddlePinch,
    proximityPairs,
    spreadStatus,
    averageAdjacentGapNorm,
    crossingCandidates,
    proximityDisclaimer:
      'Landmark proximity indicates geometric closeness only, not verified physical contact.',
  };
}

/**
 * Extracts structured 3D hand features from MediaPipe landmarks.
 * Coordinate system policy:
 * - Prefers MediaPipe `worldLandmarks` (metric 3D meters) for angles, palm scale, and tip distances.
 * - Falls back to normalized `imageLandmarks` when `worldLandmarks` are unavailable or invalid.
 * - Keeps orientation & image-center metrics anchored in unmirrored image space so display mirroring never alters classification.
 */
export function extractHandFeatures(
  imageLandmarks: ReadonlyArray<NormalizedLandmark>,
  worldLandmarks: ReadonlyArray<Landmark> | undefined,
  handedness: 'Left' | 'Right' | 'Unknown',
  config: GestureEngineConfig,
  previousState?: {
    pinch?: PreviousPinchMemory;
    fingerStates?: Partial<Record<FingerName, FingerExtensionState>>;
  }
): ExtractedHandFeatures {
  const hasValidImage = isValidLandmarkList(imageLandmarks, 21);
  if (!hasValidImage) {
    return createEmptyFeatures();
  }

  const hasValidWorld =
    isValidLandmarkList(worldLandmarks, 21) &&
    computePalmScale(worldLandmarks) !== null;

  const analysisLandmarks: ReadonlyArray<Point3D> = hasValidWorld
    ? worldLandmarks!
    : imageLandmarks;
  const coordinateSystemUsed: CoordinateSystemKind = hasValidWorld
    ? 'world-meters'
    : 'normalized-image';

  const palmScale = computePalmScale(analysisLandmarks);
  if (palmScale === null) {
    return createEmptyFeatures();
  }

  const palmCenter = computePalmCenter(analysisLandmarks);
  const palmRelativeLandmarks = transformToPalmRelativeCoordinates(
    analysisLandmarks,
    palmScale,
    handedness
  );

  const fingers = analyzeAllFingers(
    analysisLandmarks,
    palmCenter,
    palmScale,
    config,
    previousState?.fingerStates
  );

  const extendedFingerCount = (
    Object.values(fingers) as Array<ExtractedHandFeatures['fingers'][FingerName]>
  ).filter((f) => f.state === 'extended').length;

  const relationships = analyzeRelationships(
    analysisLandmarks,
    palmScale,
    palmRelativeLandmarks,
    fingers,
    previousState?.pinch,
    config
  );

  const orientation = estimatePalmOrientation(
    analysisLandmarks,
    imageLandmarks,
    handedness
  );

  return {
    valid: true,
    coordinateSystemUsed,
    palmScale,
    palmCenter,
    palmRelativeLandmarks,
    fingers,
    extendedFingerCount,
    relationships,
    orientation,
  };
}
