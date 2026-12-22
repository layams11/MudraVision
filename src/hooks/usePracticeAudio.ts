import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clampBpm,
  computeFeedbackPitchHz,
  describePitchSvara,
  getBeatAccentLevel,
  RhythmAudioEngine,
  TALA_MAP,
  type TalaPresetId,
} from '../audio/rhythmAudioEngine';
import type { MudraPracticeState } from './useGestureEngine';
import type { TrackedHandState } from '../types/handFeatures';

export interface PracticeAudioState {
  metronomeEnabled: boolean;
  pitchFeedbackEnabled: boolean;
  chimeEnabled: boolean;
  bpm: number;
  talaId: TalaPresetId;
  volume: number;
  currentBeat: number;
  totalBeats: number;
  currentPitchHz: number | null;
  currentSvara: string;
}

export interface UsePracticeAudioReturn extends PracticeAudioState {
  isAnyAudioActive: boolean;
  toggleMetronome: () => void;
  togglePitchFeedback: () => void;
  toggleChime: () => void;
  setBpm: (bpm: number) => void;
  setTalaId: (talaId: TalaPresetId) => void;
  setVolume: (volume: number) => void;
  muteAll: () => void;
}

export function usePracticeAudio(
  practiceState: MudraPracticeState,
  activeHand: TrackedHandState | null,
  requiredHoldMs: number,
  isCameraActive: boolean
): UsePracticeAudioReturn {
  const engineRef = useRef<RhythmAudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new RhythmAudioEngine();
  }

  const [metronomeEnabled, setMetronomeEnabled] = useState(false);
  const [pitchFeedbackEnabled, setPitchFeedbackEnabled] = useState(false);
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const [bpm, setBpmState] = useState(72);
  const [talaId, setTalaIdState] = useState<TalaPresetId>('adi');
  const [volume, setVolumeState] = useState(0.55);
  const [currentBeat, setCurrentBeat] = useState(-1);

  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const talaIdRef = useRef(talaId);
  talaIdRef.current = talaId;
  const beatIndexRef = useRef(0);
  const prevConfirmedRef = useRef(false);

  // Clean up Web Audio context on unmount.
  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
    };
  }, []);

  // Drift-resistant metronome interval loop.
  useEffect(() => {
    if (!metronomeEnabled) {
      setCurrentBeat(-1);
      beatIndexRef.current = 0;
      return;
    }

    const engine = engineRef.current;
    engine?.unlock();

    const intervalMs = 60000 / Math.max(1, bpm);
    const triggerBeat = () => {
      const tala = TALA_MAP[talaIdRef.current];
      const idx = beatIndexRef.current % tala.beats;
      beatIndexRef.current = idx + 1;
      setCurrentBeat(idx);
      engine?.playBeat(getBeatAccentLevel(tala.id, idx), volumeRef.current);
    };

    // Immediate first beat on activation for instant tactile feedback.
    triggerBeat();

    let nextTarget = performance.now() + intervalMs;
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (now >= nextTarget - 4) {
        triggerBeat();
        // Re-anchor cleanly without piling up missed ticks if tab lagged.
        nextTarget = now + intervalMs;
      }
    }, Math.max(15, Math.min(40, Math.round(intervalMs / 10))));

    return () => {
      window.clearInterval(timer);
    };
  }, [metronomeEnabled, bpm, talaId]);

  const progressRatio = Math.min(
    1,
    practiceState.holdDurationMs / Math.max(1, requiredHoldMs)
  );
  const score = activeHand?.currentMudra.heuristicMatchScore ?? null;
  const computedPitchHz =
    pitchFeedbackEnabled && isCameraActive && activeHand !== null
      ? computeFeedbackPitchHz(progressRatio, practiceState.isMatching, score)
      : null;

  // Continuous pitch feedback tone tied to live mudra matching & hold progress.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    if (!pitchFeedbackEnabled || !isCameraActive) {
      engine.silencePitchTone();
      return;
    }

    engine.updatePitchTone(
      pitchFeedbackEnabled,
      practiceState.isMatching,
      activeHand !== null,
      computedPitchHz ?? 261.63,
      volume
    );
  }, [
    pitchFeedbackEnabled,
    isCameraActive,
    practiceState.isMatching,
    activeHand,
    computedPitchHz,
    volume,
  ]);

  // Confirmation bell chord played once when holding interval completes.
  useEffect(() => {
    const justConfirmed =
      practiceState.confirmedSuccess && !prevConfirmedRef.current;
    prevConfirmedRef.current = practiceState.confirmedSuccess;

    if (justConfirmed && chimeEnabled && isCameraActive && (metronomeEnabled || pitchFeedbackEnabled)) {
      engineRef.current?.playConfirmationChime(volume);
    }
  }, [
    practiceState.confirmedSuccess,
    chimeEnabled,
    isCameraActive,
    metronomeEnabled,
    pitchFeedbackEnabled,
    volume,
  ]);

  const toggleMetronome = useCallback(() => {
    engineRef.current?.unlock();
    setMetronomeEnabled((prev) => !prev);
  }, []);

  const togglePitchFeedback = useCallback(() => {
    engineRef.current?.unlock();
    setPitchFeedbackEnabled((prev) => !prev);
  }, []);

  const toggleChime = useCallback(() => {
    setChimeEnabled((prev) => !prev);
  }, []);

  const setBpm = useCallback((next: number) => {
    setBpmState(clampBpm(next));
  }, []);

  const setTalaId = useCallback((next: TalaPresetId) => {
    beatIndexRef.current = 0;
    setTalaIdState(next);
  }, []);

  const setVolume = useCallback((next: number) => {
    setVolumeState(Math.min(1, Math.max(0, next)));
  }, []);

  const muteAll = useCallback(() => {
    setMetronomeEnabled(false);
    setPitchFeedbackEnabled(false);
    engineRef.current?.silencePitchTone();
  }, []);

  return {
    metronomeEnabled,
    pitchFeedbackEnabled,
    chimeEnabled,
    bpm,
    talaId,
    volume,
    currentBeat,
    totalBeats: TALA_MAP[talaId].beats,
    currentPitchHz: computedPitchHz,
    currentSvara:
      computedPitchHz !== null ? describePitchSvara(computedPitchHz) : '—',
    isAnyAudioActive: metronomeEnabled || pitchFeedbackEnabled,
    toggleMetronome,
    togglePitchFeedback,
    toggleChime,
    setBpm,
    setTalaId,
    setVolume,
    muteAll,
  };
}
