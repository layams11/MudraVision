import { useCallback, useRef, useState } from 'react';
import {
  clearSavedGestureConfig,
  loadSavedGestureConfig,
  saveGestureConfig,
  validateGestureConfig,
} from '../gestures/gestureConfig';
import { GestureEngine } from '../gestures/gestureEngine';
import {
  createEmptyAnalyticsSnapshot,
  SessionAnalyticsTracker,
  type SessionAnalyticsSnapshot,
} from '../gestures/sessionAnalytics';
import type { AsamyutaMudraId, SupportedMudraId } from '../mudras/asamyutaCatalog';
import type {
  GestureEngineConfig,
  GestureEvent,
  GestureId,
  GestureTestingState,
  TrackedHandState,
} from '../types/handFeatures';
import type { FrameProcessedPayload } from './useHandTracking';

const GESTURE_UI_THROTTLE_MS = 125;
const ANALYTICS_UI_THROTTLE_MS = 500;

export interface MudraPracticeState {
  targetMudraId: SupportedMudraId;
  isMatching: boolean;
  holdDurationMs: number;
  confirmedSuccess: boolean;
  confirmedAtIso: string | null;
}

export interface UseGestureEngineReturn {
  trackedHands: TrackedHandState[];
  selectedHandId: string | null;
  activeHand: TrackedHandState | null;
  events: GestureEvent[];
  config: GestureEngineConfig;
  configErrors: string[];
  testingState: GestureTestingState;
  practiceState: MudraPracticeState;
  analytics: SessionAnalyticsSnapshot;
  processFrame: (payload: FrameProcessedPayload) => TrackedHandState[];
  resetEngine: () => void;
  resetAnalytics: () => void;
  clearEvents: () => void;
  setSelectedHandId: (handId: string | null) => void;
  updateConfig: (patch: Partial<GestureEngineConfig>) => {
    valid: boolean;
    errors: string[];
  };
  resetConfigToDefaults: () => void;
  setTargetTestGesture: (gesture: Exclude<GestureId, 'unknown'>) => void;
  resetTestConfirmation: () => void;
  setTargetPracticeMudra: (mudraId: SupportedMudraId) => void;
  resetPracticeConfirmation: () => void;
}

export function useGestureEngine(): UseGestureEngineReturn {
  const engineRef = useRef<GestureEngine>(new GestureEngine());
  const analyticsTrackerRef = useRef<SessionAnalyticsTracker>(
    new SessionAnalyticsTracker()
  );

  const [config, setConfig] = useState<GestureEngineConfig>(() =>
    loadSavedGestureConfig()
  );
  const [configErrors, setConfigErrors] = useState<string[]>([]);
  const configRef = useRef<GestureEngineConfig>(config);
  configRef.current = config;

  const [trackedHands, setTrackedHands] = useState<TrackedHandState[]>([]);
  const [selectedHandId, setSelectedHandId] = useState<string | null>(null);
  const selectedHandIdRef = useRef<string | null>(selectedHandId);
  selectedHandIdRef.current = selectedHandId;

  const [events, setEvents] = useState<GestureEvent[]>([]);
  const [analytics, setAnalytics] = useState<SessionAnalyticsSnapshot>(() =>
    createEmptyAnalyticsSnapshot()
  );

  const [testingState, setTestingState] = useState<GestureTestingState>({
    targetGesture: 'open_palm',
    isMatching: false,
    holdDurationMs: 0,
    confirmedSuccess: false,
    confirmedAtIso: null,
  });
  const testingTargetRef = useRef<Exclude<GestureId, 'unknown'>>(
    testingState.targetGesture
  );
  testingTargetRef.current = testingState.targetGesture;

  const [practiceState, setPracticeState] = useState<MudraPracticeState>({
    targetMudraId: 'pataka',
    isMatching: false,
    holdDurationMs: 0,
    confirmedSuccess: false,
    confirmedAtIso: null,
  });
  const practiceTargetRef = useRef<SupportedMudraId>(
    practiceState.targetMudraId
  );
  practiceTargetRef.current = practiceState.targetMudraId;

  const testMatchStartMsRef = useRef<number | null>(null);
  const testConfirmedRef = useRef<boolean>(false);
  const practiceMatchStartMsRef = useRef<number | null>(null);
  const practiceConfirmedRef = useRef<boolean>(false);
  const lastUiSyncMsRef = useRef<number>(0);
  const lastAnalyticsSyncMsRef = useRef<number>(0);
  const lastHandCountRef = useRef<number>(0);
  const lastPrimaryStableGestureRef = useRef<GestureId>('unknown');
  const lastPrimaryStableMudraRef = useRef<AsamyutaMudraId>('unknown');

  const processFrame = useCallback(
    (payload: FrameProcessedPayload): TrackedHandState[] => {
      const output = engineRef.current.processFrame(
        payload.hands,
        payload.timestampMs,
        configRef.current,
        { smoothLandmarks: payload.smoothLandmarks }
      );

      // Determine inspected hand for Practice / Testing / Analytics
      const inspectedHand =
        output.trackedHands.find(
          (h) => h.handId === selectedHandIdRef.current
        ) ??
        output.trackedHands[0] ??
        null;

      analyticsTrackerRef.current.recordFrame(
        inspectedHand,
        payload.timestampMs,
        payload.processingFps
      );

      const target = testingTargetRef.current;
      const isMatchingNow =
        inspectedHand !== null && inspectedHand.stableGesture === target;

      let holdDurationMs = 0;
      let confirmedSuccess = testConfirmedRef.current;
      let confirmedAtIso: string | null = null;

      if (isMatchingNow) {
        if (testMatchStartMsRef.current === null) {
          testMatchStartMsRef.current = payload.timestampMs;
        }
        holdDurationMs = Math.max(
          0,
          payload.timestampMs - testMatchStartMsRef.current
        );
        if (
          !testConfirmedRef.current &&
          holdDurationMs >= configRef.current.stabilizationDurationMs
        ) {
          testConfirmedRef.current = true;
          confirmedSuccess = true;
          confirmedAtIso = new Date().toISOString();
        }
      } else {
        testMatchStartMsRef.current = null;
      }

      // Mudra Practice tracking (check across any visible hand, prioritizing active hand)
      const targetMudra = practiceTargetRef.current;
      const matchingMudraHand =
        (inspectedHand && inspectedHand.stableMudraId === targetMudra
          ? inspectedHand
          : output.trackedHands.find((h) => h.stableMudraId === targetMudra)) ??
        null;
      const isPracticeMatching = matchingMudraHand !== null;

      let practiceHoldMs = 0;
      let practiceConfirmed = practiceConfirmedRef.current;
      let practiceConfirmedAtIso: string | null = null;

      if (isPracticeMatching) {
        if (practiceMatchStartMsRef.current === null) {
          practiceMatchStartMsRef.current = payload.timestampMs;
        }
        practiceHoldMs = Math.max(
          0,
          payload.timestampMs - practiceMatchStartMsRef.current
        );
        if (
          !practiceConfirmedRef.current &&
          practiceHoldMs >= configRef.current.stabilizationDurationMs
        ) {
          practiceConfirmedRef.current = true;
          practiceConfirmed = true;
          practiceConfirmedAtIso = new Date().toISOString();
        }
      } else {
        practiceMatchStartMsRef.current = null;
      }

      const now = performance.now();
      const handCountChanged =
        output.trackedHands.length !== lastHandCountRef.current;
      const primaryStable = inspectedHand?.stableGesture ?? 'unknown';
      const primaryMudra = inspectedHand?.stableMudraId ?? 'unknown';
      const stableChanged =
        primaryStable !== lastPrimaryStableGestureRef.current ||
        primaryMudra !== lastPrimaryStableMudraRef.current;
      const hasImportantEvents = output.newEvents.length > 0;

      if (
        handCountChanged ||
        stableChanged ||
        hasImportantEvents ||
        now - lastUiSyncMsRef.current >= GESTURE_UI_THROTTLE_MS
      ) {
        lastUiSyncMsRef.current = now;
        lastHandCountRef.current = output.trackedHands.length;
        lastPrimaryStableGestureRef.current = primaryStable;
        lastPrimaryStableMudraRef.current = primaryMudra;

        setTrackedHands(output.trackedHands);
        if (hasImportantEvents) {
          setEvents(output.allEvents);
        }

        // Auto-select first valid hand if selected hand disappeared
        if (
          selectedHandIdRef.current &&
          output.trackedHands.length > 0 &&
          !output.trackedHands.some(
            (h) => h.handId === selectedHandIdRef.current
          )
        ) {
          setSelectedHandId(output.trackedHands[0].handId);
        } else if (
          !selectedHandIdRef.current &&
          output.trackedHands.length > 0
        ) {
          setSelectedHandId(output.trackedHands[0].handId);
        }

        setTestingState((prev) => {
          const nextConfirmed = prev.confirmedSuccess || confirmedSuccess;
          const nextAtIso =
            confirmedAtIso ?? (confirmedSuccess ? prev.confirmedAtIso : null);
          const roundedHold = Math.round(holdDurationMs / 25) * 25;
          if (
            prev.isMatching === isMatchingNow &&
            prev.confirmedSuccess === nextConfirmed &&
            prev.confirmedAtIso === nextAtIso &&
            Math.round(prev.holdDurationMs / 25) * 25 === roundedHold
          ) {
            return prev;
          }
          return {
            targetGesture: prev.targetGesture,
            isMatching: isMatchingNow,
            holdDurationMs,
            confirmedSuccess: nextConfirmed,
            confirmedAtIso: nextAtIso,
          };
        });

        setPracticeState((prev) => {
          const nextConfirmed = prev.confirmedSuccess || practiceConfirmed;
          const nextAtIso =
            practiceConfirmedAtIso ??
            (practiceConfirmed ? prev.confirmedAtIso : null);
          const roundedHold = Math.round(practiceHoldMs / 25) * 25;
          if (
            prev.isMatching === isPracticeMatching &&
            prev.confirmedSuccess === nextConfirmed &&
            prev.confirmedAtIso === nextAtIso &&
            Math.round(prev.holdDurationMs / 25) * 25 === roundedHold
          ) {
            return prev;
          }
          return {
            targetMudraId: prev.targetMudraId,
            isMatching: isPracticeMatching,
            holdDurationMs: practiceHoldMs,
            confirmedSuccess: nextConfirmed,
            confirmedAtIso: nextAtIso,
          };
        });
      }

      if (
        stableChanged ||
        now - lastAnalyticsSyncMsRef.current >= ANALYTICS_UI_THROTTLE_MS
      ) {
        lastAnalyticsSyncMsRef.current = now;
        setAnalytics(analyticsTrackerRef.current.getSnapshot());
      }

      return output.trackedHands;
    },
    []
  );

  const resetEngine = useCallback(() => {
    engineRef.current.reset();
    testMatchStartMsRef.current = null;
    testConfirmedRef.current = false;
    practiceMatchStartMsRef.current = null;
    practiceConfirmedRef.current = false;
    lastHandCountRef.current = 0;
    lastPrimaryStableGestureRef.current = 'unknown';
    lastPrimaryStableMudraRef.current = 'unknown';
    setTrackedHands([]);
    setSelectedHandId(null);
    setEvents(engineRef.current.getEvents());
    setTestingState((prev) => ({
      ...prev,
      isMatching: false,
      holdDurationMs: 0,
      confirmedSuccess: false,
      confirmedAtIso: null,
    }));
    setPracticeState((prev) => ({
      ...prev,
      isMatching: false,
      holdDurationMs: 0,
      confirmedSuccess: false,
      confirmedAtIso: null,
    }));
  }, []);

  const resetAnalytics = useCallback(() => {
    analyticsTrackerRef.current.reset();
    lastAnalyticsSyncMsRef.current = 0;
    setAnalytics(createEmptyAnalyticsSnapshot());
  }, []);

  const clearEvents = useCallback(() => {
    engineRef.current.clearEventLog();
    setEvents([]);
  }, []);

  const updateConfig = useCallback(
    (patch: Partial<GestureEngineConfig>) => {
      const candidate: GestureEngineConfig = {
        ...configRef.current,
        ...patch,
      };
      const validation = validateGestureConfig(candidate);
      if (validation.valid) {
        configRef.current = validation.sanitized;
        setConfig(validation.sanitized);
        setConfigErrors([]);
        saveGestureConfig(validation.sanitized);
      } else {
        setConfigErrors(validation.errors);
      }
      return {
        valid: validation.valid,
        errors: validation.errors,
      };
    },
    []
  );

  const resetConfigToDefaults = useCallback(() => {
    const defaults = clearSavedGestureConfig();
    configRef.current = defaults;
    setConfig(defaults);
    setConfigErrors([]);
  }, []);

  const setTargetTestGesture = useCallback(
    (gesture: Exclude<GestureId, 'unknown'>) => {
      testMatchStartMsRef.current = null;
      testConfirmedRef.current = false;
      setTestingState({
        targetGesture: gesture,
        isMatching: false,
        holdDurationMs: 0,
        confirmedSuccess: false,
        confirmedAtIso: null,
      });
    },
    []
  );

  const resetTestConfirmation = useCallback(() => {
    testMatchStartMsRef.current = null;
    testConfirmedRef.current = false;
    setTestingState((prev) => ({
      ...prev,
      isMatching: false,
      holdDurationMs: 0,
      confirmedSuccess: false,
      confirmedAtIso: null,
    }));
  }, []);

  const setTargetPracticeMudra = useCallback((mudraId: SupportedMudraId) => {
    practiceMatchStartMsRef.current = null;
    practiceConfirmedRef.current = false;
    practiceTargetRef.current = mudraId;
    setPracticeState({
      targetMudraId: mudraId,
      isMatching: false,
      holdDurationMs: 0,
      confirmedSuccess: false,
      confirmedAtIso: null,
    });
  }, []);

  const resetPracticeConfirmation = useCallback(() => {
    practiceMatchStartMsRef.current = null;
    practiceConfirmedRef.current = false;
    setPracticeState((prev) => ({
      ...prev,
      isMatching: false,
      holdDurationMs: 0,
      confirmedSuccess: false,
      confirmedAtIso: null,
    }));
  }, []);

  const activeHand =
    trackedHands.find((h) => h.handId === selectedHandId) ??
    trackedHands[0] ??
    null;

  return {
    trackedHands,
    selectedHandId,
    activeHand,
    events,
    config,
    configErrors,
    testingState,
    practiceState,
    analytics,
    processFrame,
    resetEngine,
    resetAnalytics,
    clearEvents,
    setSelectedHandId,
    updateConfig,
    resetConfigToDefaults,
    setTargetTestGesture,
    resetTestConfirmation,
    setTargetPracticeMudra,
    resetPracticeConfirmation,
  };
}
