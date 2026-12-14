import type {
  GestureConfigValidationResult,
  GestureEngineConfig,
} from '../types/handFeatures';

const STORAGE_KEY = 'mudravision.gestureEngineConfig.v2';

export const DEFAULT_GESTURE_CONFIG: GestureEngineConfig = {
  fingerExtensionThresholdDeg: 140,
  fingerCurlThresholdDeg: 120,
  fingerHysteresisDeg: 6,
  pinchActivateDistance: 0.38,
  pinchReleaseDistance: 0.52,
  proximityThreshold: 0.58,
  stabilizationDurationMs: 180,
  smoothingWindowMs: 220,
  movementSensitivity: 0.14,
  mudraMatchThreshold: 0.62,
  mudraAmbiguityMargin: 0.08,
};

export function validateGestureConfig(
  candidate: GestureEngineConfig
): GestureConfigValidationResult {
  const errors: string[] = [];
  const sanitized: GestureEngineConfig = { ...candidate };

  if (
    !Number.isFinite(sanitized.fingerCurlThresholdDeg) ||
    sanitized.fingerCurlThresholdDeg < 45 ||
    sanitized.fingerCurlThresholdDeg > 145
  ) {
    errors.push('Finger curl threshold must be between 45° and 145°.');
  }

  if (
    !Number.isFinite(sanitized.fingerExtensionThresholdDeg) ||
    sanitized.fingerExtensionThresholdDeg < 120 ||
    sanitized.fingerExtensionThresholdDeg > 178
  ) {
    errors.push('Finger extension threshold must be between 120° and 178°.');
  }

  if (
    sanitized.fingerCurlThresholdDeg >=
    sanitized.fingerExtensionThresholdDeg - 10
  ) {
    errors.push(
      'Finger extension threshold must exceed curl threshold by at least 10°.'
    );
  }

  if (
    !Number.isFinite(sanitized.fingerHysteresisDeg) ||
    sanitized.fingerHysteresisDeg < 0 ||
    sanitized.fingerHysteresisDeg > 15
  ) {
    errors.push('Finger hysteresis must be between 0° and 15°.');
  }

  if (
    !Number.isFinite(sanitized.pinchActivateDistance) ||
    sanitized.pinchActivateDistance < 0.12 ||
    sanitized.pinchActivateDistance > 0.85
  ) {
    errors.push('Pinch activation distance must be between 0.12 and 0.85.');
  }

  if (
    !Number.isFinite(sanitized.pinchReleaseDistance) ||
    sanitized.pinchReleaseDistance < 0.18 ||
    sanitized.pinchReleaseDistance > 1.15
  ) {
    errors.push('Pinch release distance must be between 0.18 and 1.15.');
  }

  if (sanitized.pinchReleaseDistance <= sanitized.pinchActivateDistance + 0.04) {
    errors.push(
      'Pinch release distance must exceed activation distance by at least 0.04.'
    );
  }

  if (
    !Number.isFinite(sanitized.proximityThreshold) ||
    sanitized.proximityThreshold < sanitized.pinchActivateDistance ||
    sanitized.proximityThreshold > 1.4
  ) {
    errors.push(
      'Proximity threshold must be at least equal to pinch activation distance and <= 1.40.'
    );
  }

  if (
    !Number.isFinite(sanitized.stabilizationDurationMs) ||
    sanitized.stabilizationDurationMs < 40 ||
    sanitized.stabilizationDurationMs > 1500
  ) {
    errors.push('Stabilization duration must be between 40 ms and 1500 ms.');
  }

  if (
    !Number.isFinite(sanitized.smoothingWindowMs) ||
    sanitized.smoothingWindowMs < 60 ||
    sanitized.smoothingWindowMs > 1500
  ) {
    errors.push('Prediction smoothing window must be between 60 ms and 1500 ms.');
  }

  if (
    !Number.isFinite(sanitized.movementSensitivity) ||
    sanitized.movementSensitivity < 0.02 ||
    sanitized.movementSensitivity > 1.5
  ) {
    errors.push('Movement sensitivity must be between 0.02 and 1.50 norm/s.');
  }

  if (
    !Number.isFinite(sanitized.mudraMatchThreshold) ||
    sanitized.mudraMatchThreshold < 0.4 ||
    sanitized.mudraMatchThreshold > 0.95
  ) {
    errors.push('Mudra match threshold must be between 0.40 and 0.95.');
  }

  if (
    !Number.isFinite(sanitized.mudraAmbiguityMargin) ||
    sanitized.mudraAmbiguityMargin < 0 ||
    sanitized.mudraAmbiguityMargin > 0.35
  ) {
    errors.push('Mudra ambiguity margin must be between 0.00 and 0.35.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized,
  };
}

export function loadSavedGestureConfig(): GestureEngineConfig {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_GESTURE_CONFIG };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GESTURE_CONFIG };
    const parsed = JSON.parse(raw) as Partial<GestureEngineConfig>;
    const merged: GestureEngineConfig = {
      ...DEFAULT_GESTURE_CONFIG,
      ...parsed,
    };
    const validation = validateGestureConfig(merged);
    return validation.valid ? validation.sanitized : { ...DEFAULT_GESTURE_CONFIG };
  } catch {
    return { ...DEFAULT_GESTURE_CONFIG };
  }
}

export function saveGestureConfig(config: GestureEngineConfig): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

export function clearSavedGestureConfig(): GestureEngineConfig {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }
  return { ...DEFAULT_GESTURE_CONFIG };
}
