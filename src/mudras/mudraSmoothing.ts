import type { AsamyutaMudraId } from './asamyutaCatalog';
import { MUDRA_MAP } from './asamyutaCatalog';
import type { GestureEngineConfig } from '../types/handFeatures';

interface MudraSample {
  timestampMs: number;
  mudraId: AsamyutaMudraId;
}

export interface StabilizedMudraState {
  smoothedCandidate: AsamyutaMudraId;
  stableMudraId: AsamyutaMudraId;
  stableMudraName: string;
  stableMudraSanskrit: string;
  stableMudraUsage: string;
  holdDurationMs: number;
}

/**
 * Timestamp-driven temporal stabilizer for Bharatanatyam Asamyuta Hasta predictions.
 */
export class MudraTemporalStabilizer {
  private windowSamples: MudraSample[] = [];
  private candidateId: AsamyutaMudraId = 'unknown';
  private candidateStartedAtMs = 0;
  private stableId: AsamyutaMudraId = 'unknown';
  private stableConfirmedAtMs = 0;

  public update(
    rawMudraId: AsamyutaMudraId,
    timestampMs: number,
    config: GestureEngineConfig
  ): StabilizedMudraState {
    this.windowSamples.push({ timestampMs, mudraId: rawMudraId });
    const cutoff = timestampMs - config.smoothingWindowMs;
    while (
      this.windowSamples.length > 0 &&
      this.windowSamples[0].timestampMs < cutoff
    ) {
      this.windowSamples.shift();
    }

    const smoothedCandidate = this.computeModalMudra();

    if (smoothedCandidate !== this.candidateId) {
      this.candidateId = smoothedCandidate;
      this.candidateStartedAtMs = timestampMs;
    }

    const candidateDurationMs = Math.max(
      0,
      timestampMs - this.candidateStartedAtMs
    );

    if (
      this.candidateId !== this.stableId &&
      candidateDurationMs >= config.stabilizationDurationMs
    ) {
      this.stableId = this.candidateId;
      this.stableConfirmedAtMs = timestampMs;
    }

    const holdDurationMs =
      this.stableConfirmedAtMs > 0
        ? Math.max(0, timestampMs - this.stableConfirmedAtMs)
        : 0;

    if (this.stableId === 'unknown') {
      return {
        smoothedCandidate,
        stableMudraId: 'unknown',
        stableMudraName: 'Unknown Mudra',
        stableMudraSanskrit: 'Unrecognized Posture',
        stableMudraUsage:
          'Posture does not reliably match any of the 6 supported foundational Asamyuta Hastas.',
        holdDurationMs,
      };
    }

    const def = MUDRA_MAP[this.stableId];
    return {
      smoothedCandidate,
      stableMudraId: this.stableId,
      stableMudraName: def.name,
      stableMudraSanskrit: `${def.sanskrit} · ${def.devanagari}`,
      stableMudraUsage: def.traditionalUsage,
      holdDurationMs,
    };
  }

  private computeModalMudra(): AsamyutaMudraId {
    if (this.windowSamples.length === 0) return 'unknown';

    const counts = new Map<AsamyutaMudraId, number>();
    for (const sample of this.windowSamples) {
      counts.set(sample.mudraId, (counts.get(sample.mudraId) ?? 0) + 1);
    }

    let bestId: AsamyutaMudraId = this.stableId;
    let bestCount = -1;
    for (const [id, count] of counts.entries()) {
      if (count > bestCount || (count === bestCount && id === this.stableId)) {
        bestCount = count;
        bestId = id;
      }
    }
    return bestId;
  }
}
