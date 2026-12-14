import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { ComputeDelegate } from '../types/vision';

export const MEDIAPIPE_WASM_BASE_PATH = '/mediapipe-wasm';
export const HAND_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export interface HandLandmarkerInitResult {
  landmarker: HandLandmarker;
  delegate: ComputeDelegate;
  loadDurationMs: number;
}

async function createLandmarkerWithDelegate(
  visionFileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
  delegate: ComputeDelegate
): Promise<HandLandmarker> {
  return HandLandmarker.createFromOptions(visionFileset, {
    baseOptions: {
      modelAssetPath: HAND_LANDMARKER_MODEL_URL,
      delegate,
    },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

export async function initializeHandLandmarker(): Promise<HandLandmarkerInitResult> {
  const startTime = performance.now();

  const visionFileset = await FilesetResolver.forVisionTasks(
    MEDIAPIPE_WASM_BASE_PATH
  );

  let delegate: ComputeDelegate = 'GPU';
  let landmarker: HandLandmarker;

  try {
    landmarker = await createLandmarkerWithDelegate(visionFileset, 'GPU');
  } catch {
    delegate = 'CPU';
    landmarker = await createLandmarkerWithDelegate(visionFileset, 'CPU');
  }

  const loadDurationMs = Math.round(performance.now() - startTime);

  return {
    landmarker,
    delegate,
    loadDurationMs,
  };
}

export function disposeHandLandmarker(landmarker: HandLandmarker | null): void {
  if (!landmarker) return;
  try {
    landmarker.close();
  } catch {
    // Ignore already-closed MediaPipe task errors during teardown.
  }
}
