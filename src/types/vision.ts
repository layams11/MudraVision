import type { Landmark, NormalizedLandmark } from '@mediapipe/tasks-vision';

export type ModelLoadStatus = 'uninitialized' | 'loading' | 'ready' | 'error';

export type CameraStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'stopped'
  | 'permission-denied'
  | 'error';

export type ComputeDelegate = 'GPU' | 'CPU';

export interface DetectedHandData {
  handIndex: number;
  handedness: 'Left' | 'Right' | 'Unknown';
  confidence: number;
  landmarks: NormalizedLandmark[];
  worldLandmarks: Landmark[];
}

export interface VisionRuntimeMetrics {
  processingFps: number;
  inferenceTimeMs: number;
  frameTimestampMs: number;
  videoWidth: number;
  videoHeight: number;
  detectedHandCount: number;
  hands: DetectedHandData[];
}

export interface LandmarkDescriptor {
  index: number;
  name: string;
  shortLabel: string;
  group: 'Wrist' | 'Thumb' | 'Index' | 'Middle' | 'Ring' | 'Pinky';
}

export const HAND_LANDMARK_DESCRIPTORS: LandmarkDescriptor[] = [
  { index: 0, name: 'Wrist', shortLabel: 'WRIST', group: 'Wrist' },
  { index: 1, name: 'Thumb CMC', shortLabel: 'THM_CMC', group: 'Thumb' },
  { index: 2, name: 'Thumb MCP', shortLabel: 'THM_MCP', group: 'Thumb' },
  { index: 3, name: 'Thumb IP', shortLabel: 'THM_IP', group: 'Thumb' },
  { index: 4, name: 'Thumb Tip', shortLabel: 'THM_TIP', group: 'Thumb' },
  { index: 5, name: 'Index Finger MCP', shortLabel: 'IDX_MCP', group: 'Index' },
  { index: 6, name: 'Index Finger PIP', shortLabel: 'IDX_PIP', group: 'Index' },
  { index: 7, name: 'Index Finger DIP', shortLabel: 'IDX_DIP', group: 'Index' },
  { index: 8, name: 'Index Finger Tip', shortLabel: 'IDX_TIP', group: 'Index' },
  { index: 9, name: 'Middle Finger MCP', shortLabel: 'MID_MCP', group: 'Middle' },
  { index: 10, name: 'Middle Finger PIP', shortLabel: 'MID_PIP', group: 'Middle' },
  { index: 11, name: 'Middle Finger DIP', shortLabel: 'MID_DIP', group: 'Middle' },
  { index: 12, name: 'Middle Finger Tip', shortLabel: 'MID_TIP', group: 'Middle' },
  { index: 13, name: 'Ring Finger MCP', shortLabel: 'RNG_MCP', group: 'Ring' },
  { index: 14, name: 'Ring Finger PIP', shortLabel: 'RNG_PIP', group: 'Ring' },
  { index: 15, name: 'Ring Finger DIP', shortLabel: 'RNG_DIP', group: 'Ring' },
  { index: 16, name: 'Ring Finger Tip', shortLabel: 'RNG_TIP', group: 'Ring' },
  { index: 17, name: 'Pinky MCP', shortLabel: 'PNK_MCP', group: 'Pinky' },
  { index: 18, name: 'Pinky PIP', shortLabel: 'PNK_PIP', group: 'Pinky' },
  { index: 19, name: 'Pinky DIP', shortLabel: 'PNK_DIP', group: 'Pinky' },
  { index: 20, name: 'Pinky Tip', shortLabel: 'PNK_TIP', group: 'Pinky' },
];

export const KEY_LANDMARK_INDICES = [0, 4, 8, 12, 16, 20] as const;

import type { CameraFramingMode } from '../vision/videoFraming';

export interface OverlayRenderOptions {
  showLandmarks: boolean;
  showConnections: boolean;
  showIndices: boolean;
  showFingertipLabels: boolean;
  showFingerAngles: boolean;
  showPinchLines: boolean;
  smoothLandmarks: boolean;
  mirrorHorizontal: boolean;
  framingMode: CameraFramingMode;
  selectedLandmarkIndex: number;
}
