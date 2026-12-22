import {
  LIVE_SUPPORTED_MUDRAS,
  type AsamyutaMudraId,
  type LiveSupportedMudraId,
} from '../mudras/asamyutaCatalog';
import type { TrackedHandState } from '../types/handFeatures';

export interface AnalyticsTrendPoint {
  timeLabel: string;
  elapsedSec: number;
  stabilityPct: number;
  matchScorePct: number;
  recognitionRatePct: number;
  activeHoldSec: number;
  activeMudraName: string;
  fps: number;
}

export interface MudraHoldSummary {
  mudraId: LiveSupportedMudraId;
  name: string;
  totalHoldMs: number;
  totalHoldSec: number;
  holdCount: number;
  longestHoldMs: number;
  avgMatchScorePct: number;
  isCurrentlyHeld: boolean;
}

export interface SessionAnalyticsSnapshot {
  sessionElapsedMs: number;
  totalFrames: number;
  framesWithHands: number;
  recognizedFrames: number;
  /** Latest frame stability score [0..100] from temporal consistency + hand steadiness. */
  currentStabilityPct: number;
  /** Session average stability score [0..100] across frames with hands. */
  avgStabilityPct: number;
  /** Latest heuristic match score [0..100] (null when no mudra matched). */
  currentMatchScorePct: number | null;
  /** Average heuristic match score [0..100] across recognized frames. */
  avgMatchScorePct: number;
  /** Rolling recognition rate [0..100] (% of hand-present frames matching a supported mudra). */
  rollingRecognitionRatePct: number;
  /** Cumulative recognition rate [0..100] across the session. */
  overallRecognitionRatePct: number;
  /** Current continuous hold duration in ms for the active recognized mudra. */
  currentHoldMs: number;
  /** Currently held mudra label (or null when idle / unknown). */
  currentMudraId: AsamyutaMudraId;
  currentMudraName: string;
  /** Best single continuous mudra hold duration achieved in this session. */
  longestHoldMs: number;
  longestHoldMudraName: string | null;
  /** Cumulative time across all recognized mudras. */
  totalRecognizedHoldMs: number;
  /** Number of recognized mudra transitions during this session. */
  transitionCount: number;
  /** Time-series samples capped for smooth Recharts rendering. */
  timeline: AnalyticsTrendPoint[];
  /** Per-mudra holding duration breakdown for all 6 live supported mudras. */
  mudraBreakdown: MudraHoldSummary[];
}

interface MudraAccumulator {
  totalHoldMs: number;
  holdCount: number;
  longestHoldMs: number;
  scoreSum: number;
  scoreSamples: number;
}

interface WindowSample {
  timestampMs: number;
  recognized: boolean;
  mudraId: AsamyutaMudraId;
}

const STABILITY_WINDOW_MS = 3000;
const RECOGNITION_WINDOW_MS = 15000;
const MAX_TIMELINE_POINTS = 90;
const SAMPLE_INTERVAL_MS = 500;
const MAX_FRAME_DT_MS = 500;
const STEADY_SPEED_SATURATION = 1.1; // norm-units/s where kinematic steadiness reaches 0

function isLiveSupportedMudra(id: AsamyutaMudraId): id is LiveSupportedMudraId {
  return LIVE_SUPPORTED_MUDRAS.some((m) => m.id === id);
}

function formatTimeLabel(elapsedMs: number): string {
  const totalSec = Math.max(0, Math.floor(elapsedMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function createEmptyAnalyticsSnapshot(): SessionAnalyticsSnapshot {
  return {
    sessionElapsedMs: 0,
    totalFrames: 0,
    framesWithHands: 0,
    recognizedFrames: 0,
    currentStabilityPct: 0,
    avgStabilityPct: 0,
    currentMatchScorePct: null,
    avgMatchScorePct: 0,
    rollingRecognitionRatePct: 0,
    overallRecognitionRatePct: 0,
    currentHoldMs: 0,
    currentMudraId: 'unknown',
    currentMudraName: 'None',
    longestHoldMs: 0,
    longestHoldMudraName: null,
    totalRecognizedHoldMs: 0,
    transitionCount: 0,
    timeline: [],
    mudraBreakdown: LIVE_SUPPORTED_MUDRAS.map((m) => ({
      mudraId: m.id,
      name: m.name,
      totalHoldMs: 0,
      totalHoldSec: 0,
      holdCount: 0,
      longestHoldMs: 0,
      avgMatchScorePct: 0,
      isCurrentlyHeld: false,
    })),
  };
}

/**
 * Pure, framework-independent tracker computing live stability scores,
 * holding duration counters, and recognition accuracy trends strictly from
 * real MediaPipe hand tracking and mudra classification outputs.
 */
export class SessionAnalyticsTracker {
  private lastTimestampMs: number | null = null;
  private lastSampleTimestampMs: number | null = null;
  private sessionElapsedMs = 0;

  private totalFrames = 0;
  private framesWithHands = 0;
  private recognizedFrames = 0;

  private stabilitySum = 0;
  private matchScoreSum = 0;
  private matchScoreSamples = 0;

  private currentStabilityPct = 0;
  private currentMatchScorePct: number | null = null;
  private currentMudraId: AsamyutaMudraId = 'unknown';
  private currentMudraName = 'None';
  private currentHoldMs = 0;
  private longestHoldMs = 0;
  private longestHoldMudraName: string | null = null;
  private transitionCount = 0;

  private stabilityWindow: WindowSample[] = [];
  private recognitionWindow: WindowSample[] = [];
  private timeline: AnalyticsTrendPoint[] = [];
  private mudraStats = new Map<LiveSupportedMudraId, MudraAccumulator>();

  constructor() {
    this.initAccumulators();
  }

  private initAccumulators(): void {
    this.mudraStats.clear();
    for (const m of LIVE_SUPPORTED_MUDRAS) {
      this.mudraStats.set(m.id, {
        totalHoldMs: 0,
        holdCount: 0,
        longestHoldMs: 0,
        scoreSum: 0,
        scoreSamples: 0,
      });
    }
  }

  reset(): void {
    this.lastTimestampMs = null;
    this.lastSampleTimestampMs = null;
    this.sessionElapsedMs = 0;
    this.totalFrames = 0;
    this.framesWithHands = 0;
    this.recognizedFrames = 0;
    this.stabilitySum = 0;
    this.matchScoreSum = 0;
    this.matchScoreSamples = 0;
    this.currentStabilityPct = 0;
    this.currentMatchScorePct = null;
    this.currentMudraId = 'unknown';
    this.currentMudraName = 'None';
    this.currentHoldMs = 0;
    this.longestHoldMs = 0;
    this.longestHoldMudraName = null;
    this.transitionCount = 0;
    this.stabilityWindow = [];
    this.recognitionWindow = [];
    this.timeline = [];
    this.initAccumulators();
  }

  recordFrame(
    activeHand: TrackedHandState | null,
    timestampMs: number,
    processingFps = 0
  ): void {
    if (!Number.isFinite(timestampMs)) return;

    const rawDt =
      this.lastTimestampMs === null ? 0 : timestampMs - this.lastTimestampMs;
    const dtMs =
      rawDt > 0 ? Math.min(MAX_FRAME_DT_MS, rawDt) : 0;
    this.lastTimestampMs = timestampMs;

    this.sessionElapsedMs += dtMs;
    this.totalFrames += 1;

    const prevMudraId = this.currentMudraId;
    let nextMudraId: AsamyutaMudraId = 'unknown';
    let nextMudraName = 'None';
    let matchScorePct: number | null = null;
    let stabilityPct = 0;

    if (activeHand) {
      this.framesWithHands += 1;
      nextMudraId = activeHand.stableMudraId;
      const isRecognized = isLiveSupportedMudra(nextMudraId);

      if (isRecognized) {
        this.recognizedFrames += 1;
        nextMudraName = activeHand.stableMudraName;
        const score = activeHand.currentMudra.heuristicMatchScore;
        if (score !== null && Number.isFinite(score)) {
          matchScorePct = Math.round(Math.max(0, Math.min(1, score)) * 100);
          this.matchScoreSum += matchScorePct;
          this.matchScoreSamples += 1;
        }
      } else {
        nextMudraName = 'Unknown';
      }

      // Push into rolling windows and prune expired samples
      this.stabilityWindow.push({
        timestampMs,
        recognized: isRecognized,
        mudraId: activeHand.currentMudra.mudraId,
      });
      const stabilityCutoff = timestampMs - STABILITY_WINDOW_MS;
      while (
        this.stabilityWindow.length > 0 &&
        this.stabilityWindow[0].timestampMs < stabilityCutoff
      ) {
        this.stabilityWindow.shift();
      }

      this.recognitionWindow.push({
        timestampMs,
        recognized: isRecognized,
        mudraId: nextMudraId,
      });
      const recCutoff = timestampMs - RECOGNITION_WINDOW_MS;
      while (
        this.recognitionWindow.length > 0 &&
        this.recognitionWindow[0].timestampMs < recCutoff
      ) {
        this.recognitionWindow.shift();
      }

      // Temporal consistency from label transitions in the rolling window
      let windowTransitions = 0;
      for (let i = 1; i < this.stabilityWindow.length; i++) {
        if (
          this.stabilityWindow[i].mudraId !==
          this.stabilityWindow[i - 1].mudraId
        ) {
          windowTransitions += 1;
        }
      }
      const temporalConsistency = 1 - Math.min(1, windowTransitions / 6);

      // Kinematic steadiness from smoothed palm motion speed
      const speed = Number.isFinite(activeHand.motion.smoothedSpeedNormPerSec)
        ? Math.max(0, activeHand.motion.smoothedSpeedNormPerSec)
        : 0;
      const kinematicSteadiness = Math.max(
        0,
        Math.min(1, 1 - speed / STEADY_SPEED_SATURATION)
      );

      stabilityPct = Math.round(
        (temporalConsistency * 0.6 + kinematicSteadiness * 0.4) * 100
      );
      this.stabilitySum += stabilityPct;

      // Track holding duration counters for supported mudras
      if (isLiveSupportedMudra(nextMudraId)) {
        const stats = this.mudraStats.get(nextMudraId);
        if (nextMudraId !== prevMudraId) {
          if (prevMudraId !== 'unknown') {
            this.transitionCount += 1;
          }
          this.currentHoldMs = 0;
          if (stats) stats.holdCount += 1;
        } else {
          this.currentHoldMs += dtMs;
          if (stats) stats.totalHoldMs += dtMs;
        }

        if (stats) {
          if (this.currentHoldMs > stats.longestHoldMs) {
            stats.longestHoldMs = this.currentHoldMs;
          }
          if (matchScorePct !== null) {
            stats.scoreSum += matchScorePct;
            stats.scoreSamples += 1;
          }
        }

        if (this.currentHoldMs > this.longestHoldMs) {
          this.longestHoldMs = this.currentHoldMs;
          this.longestHoldMudraName = nextMudraName;
        }
      } else {
        this.currentHoldMs = 0;
      }
    } else {
      this.currentHoldMs = 0;
    }

    this.currentMudraId = nextMudraId;
    this.currentMudraName = nextMudraName;
    this.currentMatchScorePct = matchScorePct;
    this.currentStabilityPct = stabilityPct;

    // Sample compact time-series point at SAMPLE_INTERVAL_MS cadence for Recharts
    if (
      this.lastSampleTimestampMs === null ||
      timestampMs - this.lastSampleTimestampMs >= SAMPLE_INTERVAL_MS
    ) {
      this.lastSampleTimestampMs = timestampMs;
      const recPct = this.computeRollingRecognitionRate();

      this.timeline.push({
        timeLabel: formatTimeLabel(this.sessionElapsedMs),
        elapsedSec: Math.round((this.sessionElapsedMs / 1000) * 10) / 10,
        stabilityPct: this.currentStabilityPct,
        matchScorePct: this.currentMatchScorePct ?? 0,
        recognitionRatePct: recPct,
        activeHoldSec: Math.round((this.currentHoldMs / 1000) * 10) / 10,
        activeMudraName: this.currentMudraName,
        fps: Math.round(processingFps),
      });

      if (this.timeline.length > MAX_TIMELINE_POINTS) {
        this.timeline.shift();
      }
    }
  }

  private computeRollingRecognitionRate(): number {
    if (this.recognitionWindow.length === 0) return 0;
    let rec = 0;
    for (let i = 0; i < this.recognitionWindow.length; i++) {
      if (this.recognitionWindow[i].recognized) rec += 1;
    }
    return Math.round((rec / this.recognitionWindow.length) * 100);
  }

  getSnapshot(): SessionAnalyticsSnapshot {
    let totalRecognizedHoldMs = 0;
    const mudraBreakdown: MudraHoldSummary[] = LIVE_SUPPORTED_MUDRAS.map(
      (m) => {
        const stats = this.mudraStats.get(m.id);
        const totalHoldMs = stats?.totalHoldMs ?? 0;
        totalRecognizedHoldMs += totalHoldMs;
        return {
          mudraId: m.id,
          name: m.name,
          totalHoldMs,
          totalHoldSec: Math.round((totalHoldMs / 1000) * 10) / 10,
          holdCount: stats?.holdCount ?? 0,
          longestHoldMs: stats?.longestHoldMs ?? 0,
          avgMatchScorePct:
            stats && stats.scoreSamples > 0
              ? Math.round(stats.scoreSum / stats.scoreSamples)
              : 0,
          isCurrentlyHeld: this.currentMudraId === m.id,
        };
      }
    );

    return {
      sessionElapsedMs: this.sessionElapsedMs,
      totalFrames: this.totalFrames,
      framesWithHands: this.framesWithHands,
      recognizedFrames: this.recognizedFrames,
      currentStabilityPct: this.currentStabilityPct,
      avgStabilityPct:
        this.framesWithHands > 0
          ? Math.round(this.stabilitySum / this.framesWithHands)
          : 0,
      currentMatchScorePct: this.currentMatchScorePct,
      avgMatchScorePct:
        this.matchScoreSamples > 0
          ? Math.round(this.matchScoreSum / this.matchScoreSamples)
          : 0,
      rollingRecognitionRatePct: this.computeRollingRecognitionRate(),
      overallRecognitionRatePct:
        this.framesWithHands > 0
          ? Math.round((this.recognizedFrames / this.framesWithHands) * 100)
          : 0,
      currentHoldMs: this.currentHoldMs,
      currentMudraId: this.currentMudraId,
      currentMudraName: this.currentMudraName,
      longestHoldMs: this.longestHoldMs,
      longestHoldMudraName: this.longestHoldMudraName,
      totalRecognizedHoldMs,
      transitionCount: this.transitionCount,
      timeline: this.timeline.slice(),
      mudraBreakdown,
    };
  }
}
