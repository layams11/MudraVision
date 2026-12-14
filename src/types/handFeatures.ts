import type { Landmark, NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { AsamyutaMudraId } from '../mudras/asamyutaCatalog';
import type { MudraClassificationResult } from '../mudras/mudraRules';

export interface Point2D {
  x: number;
  y: number;
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export type CoordinateSystemKind =
  | 'world-meters'
  | 'normalized-image'
  | 'palm-relative';

export type FingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';

export type FingerExtensionState =
  | 'extended'
  | 'partially-bent'
  | 'curled'
  | 'uncertain';

export interface FingerJointAnglesDeg {
  /** Angle at the proximal joint (CMC-MCP-IP for thumb; Wrist-MCP-PIP for other fingers). */
  mcpAngleDeg: number | null;
  /** Angle at the middle joint (MCP-IP-Tip for thumb; MCP-PIP-DIP for other fingers). */
  pipOrIpAngleDeg: number | null;
  /** Angle at the distal joint (PIP-DIP-Tip for non-thumb fingers; null for thumb). */
  dipAngleDeg: number | null;
  /** Thumb-only abduction angle between Thumb CMC->Tip and Wrist->Index MCP. */
  abductionAngleDeg: number | null;
}

export type ThumbPositionLabel =
  | 'Extended Outward'
  | 'Tucked Beside Palm'
  | 'Wrapped Across Palm'
  | 'Opposed / Pinching'
  | 'Neutral / Bent';

export interface FingerAnalysis {
  finger: FingerName;
  label: string;
  state: FingerExtensionState;
  angles: FingerJointAnglesDeg;
  /** Continuous [0, 1] extension estimate derived from PIP/DIP joint geometry (1 = straight, 0 = curled). */
  extensionRatio: number;
  /** Continuous [0, 1] bending estimate (0 = straight, 1 = tightly curled). */
  bendRatio: number;
  /** Normalized distance from fingertip to its own MCP/CMC joint divided by palm scale. */
  tipToMcpNorm: number;
  /** Normalized distance from fingertip to wrist divided by palm scale. */
  tipToWristNorm: number;
  /** Normalized distance from fingertip to palm center divided by palm scale. */
  tipToPalmNorm: number;
  /** Thumb-only: normalized distance from thumb tip (#4) to pinky MCP (#17). */
  thumbToPinkyMcpNorm?: number;
  /** Thumb-only: normalized distance from thumb tip (#4) to index MCP (#5). */
  thumbToIndexMcpNorm?: number;
  /** Thumb-only: normalized distance from thumb tip (#4) to middle PIP (#10). */
  thumbToMiddlePipNorm?: number;
  /** Thumb-only: semantic thumb posture derived from 3D joint angles and palm distances. */
  thumbPositionLabel?: ThumbPositionLabel;
  /** Directional unit vector from finger MCP (or CMC for thumb) to fingertip in analysis space. */
  direction: Point3D | null;
}

export interface FingertipDistances {
  thumbIndex: number;
  thumbMiddle: number;
  thumbRing: number;
  thumbPinky: number;
  indexMiddle: number;
  middleRing: number;
  ringPinky: number;
}

export interface PinchState {
  active: boolean;
  /** True when fingertips are within the near-proximity band even if pinch hysteresis has not engaged. */
  nearProximity: boolean;
  normalizedDistance: number;
}

export interface FingerCrossingCandidate {
  pair: 'index-middle' | 'middle-ring' | 'ring-pinky';
  label: string;
  lateralOverlapNorm: number;
}

export interface FingerRelationshipAnalysis {
  distances: FingertipDistances;
  thumbIndexPinch: PinchState;
  thumbMiddlePinch: PinchState;
  /** Pairs whose normalized tip distance falls below the proximity threshold. */
  proximityPairs: string[];
  spreadStatus: 'spread-apart' | 'neutral' | 'held-together' | 'uncertain';
  averageAdjacentGapNorm: number;
  crossingCandidates: FingerCrossingCandidate[];
  /** Explicit reminder that landmark proximity does not prove physical skin contact. */
  proximityDisclaimer: string;
}

export type PalmDirectionLabel =
  | 'Facing Camera'
  | 'Facing Away'
  | 'Tilted Left'
  | 'Tilted Right'
  | 'Tilted Up'
  | 'Tilted Down'
  | 'Uncertain';

export interface PalmOrientationEstimate {
  /** Approximate unit normal pointing outward from the palm surface in analysis space. */
  palmNormal: Point3D | null;
  palmDirection: PalmDirectionLabel;
  /** Approximate in-plane rotation angle (radians) of the wrist-to-middle-MCP axis in image space. */
  wristOrientationRad: number | null;
  /** Approximate in-plane hand roll (degrees, 0 = upright middle finger pointing up). */
  handRollDeg: number | null;
  /** Hand center in raw normalized image coordinates [0..1] (unmirrored classification space). */
  handCenterImage: Point2D;
  /** Indicates orientation values are geometric approximations without camera intrinsics calibration. */
  isApproximate: true;
}

export type MovementDirectionLabel =
  | 'Stationary'
  | 'Up'
  | 'Down'
  | 'Left'
  | 'Right'
  | 'Up-Left'
  | 'Up-Right'
  | 'Down-Left'
  | 'Down-Right';

export interface HandMotionMetrics {
  /** Instantaneous speed in normalized image units per second (not physical m/s). */
  speedNormPerSec: number;
  /** Exponentially smoothed speed in normalized image units per second. */
  smoothedSpeedNormPerSec: number;
  velocityVectorNorm: Point2D;
  movementDirection: MovementDirectionLabel;
  isMoving: boolean;
  /** Relative hand scale in normalized image coordinates (palm span / frame diagonal). */
  relativeHandScale: number;
  /** Explicit unit indicator distinguishing normalized displacement from calibrated meters/sec. */
  speedUnit: 'norm-units/s';
}

export interface ExtractedHandFeatures {
  valid: boolean;
  coordinateSystemUsed: CoordinateSystemKind;
  palmScale: number;
  palmCenter: Point3D;
  /** 21 landmarks transformed into wrist/palm-centered, scale-normalized palm-relative coordinates. */
  palmRelativeLandmarks: Point3D[];
  fingers: Record<FingerName, FingerAnalysis>;
  extendedFingerCount: number;
  relationships: FingerRelationshipAnalysis;
  orientation: PalmOrientationEstimate;
}

export type GestureId =
  | 'open_palm'
  | 'closed_fist'
  | 'pointing_up'
  | 'victory_sign'
  | 'thumb_index_pinch'
  | 'thumbs_up'
  | 'thumbs_down'
  | 'unknown';

export interface GestureClassification {
  gesture: GestureId;
  label: string;
  /** Heuristic rule match strength in [0, 1]. Not a calibrated statistical probability. */
  uncalibratedScore: number;
  isCalibratedProbability: false;
  matchedRulePrecedence: number | null;
  reason: string;
}

export type GestureEventType =
  | 'hand_detected'
  | 'gesture_changed'
  | 'gesture_confirmed'
  | 'gesture_hold'
  | 'gesture_ended'
  | 'pinch_started'
  | 'pinch_released'
  | 'hand_lost';

export interface GestureEvent {
  id: string;
  timestampMs: number;
  wallTimeIso: string;
  handId: string;
  handedness: 'Left' | 'Right' | 'Unknown';
  type: GestureEventType;
  gesture: GestureId;
  previousGesture?: GestureId;
  holdDurationMs?: number;
  detail: string;
}

export interface TrackedHandState {
  handId: string;
  handedness: 'Left' | 'Right' | 'Unknown';
  handednessConfidence: number;
  rawLandmarks: NormalizedLandmark[];
  smoothedLandmarks: NormalizedLandmark[];
  worldLandmarks: Landmark[];
  features: ExtractedHandFeatures;
  motion: HandMotionMetrics;
  currentGesture: GestureClassification;
  stableGesture: GestureId;
  stableGestureLabel: string;
  gestureHoldDurationMs: number;
  currentMudra: MudraClassificationResult;
  stableMudraId: AsamyutaMudraId;
  stableMudraName: string;
  stableMudraSanskrit: string;
  stableMudraUsage: string;
  mudraHoldDurationMs: number;
  pinchActive: boolean;
  lastSeenTimestampMs: number;
}

export interface GestureEngineConfig {
  /** Minimum joint extension ratio [0..1] (or angle threshold) to enter/confirm extended finger state. */
  fingerExtensionThresholdDeg: number;
  /** Maximum joint angle [deg] below which a finger is considered curled. */
  fingerCurlThresholdDeg: number;
  /** Hysteresis deadband in degrees applied around finger extension/curl thresholds. */
  fingerHysteresisDeg: number;
  /** Normalized tip-to-tip distance below which a pinch activates. */
  pinchActivateDistance: number;
  /** Normalized tip-to-tip distance above which an active pinch releases (must exceed pinchActivateDistance). */
  pinchReleaseDistance: number;
  /** Normalized tip-to-tip distance below which proximity (near touching) is flagged. */
  proximityThreshold: number;
  /** Minimum time in milliseconds a candidate gesture must persist before becoming stable. */
  stabilizationDurationMs: number;
  /** Rolling prediction window duration in milliseconds used for majority smoothing. */
  smoothingWindowMs: number;
  /** Normalized coordinate speed threshold (norm-units/s) above which the hand is marked moving. */
  movementSensitivity: number;
  /** Minimum geometric rule-fit score [0.40..0.95] required to accept a mudra candidate. */
  mudraMatchThreshold: number;
  /** Minimum gap required between top-1 and top-2 mudra scores to reject ambiguous blends. */
  mudraAmbiguityMargin: number;
}

export interface GestureConfigValidationResult {
  valid: boolean;
  errors: string[];
  sanitized: GestureEngineConfig;
}

export interface GestureTestingState {
  targetGesture: Exclude<GestureId, 'unknown'>;
  isMatching: boolean;
  holdDurationMs: number;
  confirmedSuccess: boolean;
  confirmedAtIso: string | null;
}
