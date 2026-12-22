export type TalaPresetId = 'adi' | 'rupaka' | 'misra' | 'tisra' | 'simple';

export type BeatAccentLevel = 'samam' | 'accent' | 'regular';

export interface TalaPreset {
  id: TalaPresetId;
  name: string;
  shortLabel: string;
  beats: number;
  /** 0-indexed positions (after beat 0 samam) that receive secondary angam accents. */
  accentIndices: ReadonlyArray<number>;
  description: string;
}

export const TALA_PRESETS: ReadonlyArray<TalaPreset> = [
  {
    id: 'adi',
    name: 'Adi Tala',
    shortLabel: 'Adi · 8',
    beats: 8,
    accentIndices: [4, 6],
    description: 'Laghu (4) + Drutam (2) + Drutam (2)',
  },
  {
    id: 'rupaka',
    name: 'Rupaka Tala',
    shortLabel: 'Rupaka · 6',
    beats: 6,
    accentIndices: [2],
    description: 'Drutam (2) + Laghu (4)',
  },
  {
    id: 'misra',
    name: 'Misra Chapu',
    shortLabel: 'Misra · 7',
    beats: 7,
    accentIndices: [3, 5],
    description: '3 + 2 + 2 asymmetric cycle',
  },
  {
    id: 'tisra',
    name: 'Tisra',
    shortLabel: 'Tisra · 3',
    beats: 3,
    accentIndices: [],
    description: '3-beat triplet cadence',
  },
  {
    id: 'simple',
    name: '4/4 Pulse',
    shortLabel: '4/4 · 4',
    beats: 4,
    accentIndices: [2],
    description: 'Even four-beat holding guide',
  },
];

export const TALA_MAP: Record<TalaPresetId, TalaPreset> = Object.fromEntries(
  TALA_PRESETS.map((t) => [t.id, t])
) as Record<TalaPresetId, TalaPreset>;

export const MIN_BPM = 40;
export const MAX_BPM = 180;

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return 72;
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));
}

export function getBeatAccentLevel(
  talaId: TalaPresetId,
  beatIndex: number
): BeatAccentLevel {
  const tala = TALA_MAP[talaId];
  const normalized =
    ((beatIndex % tala.beats) + tala.beats) % tala.beats;
  if (normalized === 0) return 'samam';
  if (tala.accentIndices.includes(normalized)) return 'accent';
  return 'regular';
}

/**
 * Consonant Carnatic-inspired frequency anchor (C4 = Sa, E4 = Ga, G4 = Pa, C5 = upper Sa).
 * Maps steady hold progress [0..1] smoothly across the octave so the dancer hears
 * rising harmonic resolution as the target mudra hold completes.
 */
const SA_FREQ_HZ = 261.63; // C4
const UPPER_SA_FREQ_HZ = 523.25; // C5
const HOLDING_OFF_TARGET_HZ = 220.0; // A3 soft warning drone

export function computeFeedbackPitchHz(
  progressRatio: number,
  isMatching: boolean,
  heuristicScore: number | null
): number {
  if (!isMatching) {
    return HOLDING_OFF_TARGET_HZ;
  }

  const p = Number.isFinite(progressRatio)
    ? Math.min(1, Math.max(0, progressRatio))
    : 0;
  const s =
    heuristicScore !== null && Number.isFinite(heuristicScore)
      ? Math.min(1, Math.max(0, heuristicScore))
      : 0.75;

  // Exponential octave climb weighted cleanly by hold progress + subtle score intonation.
  const blended = Math.min(1, Math.max(0, p * 0.85 + s * 0.15));
  const freq = SA_FREQ_HZ * Math.pow(UPPER_SA_FREQ_HZ / SA_FREQ_HZ, blended);
  return Math.round(freq * 100) / 100;
}

export function describePitchSvara(freqHz: number): string {
  if (freqHz < 245) return 'Low';
  if (freqHz < 295) return 'Sa';
  if (freqHz < 360) return 'Ga';
  if (freqHz < 455) return 'Pa';
  return 'Sa′';
}

/**
 * Low-latency Web Audio API synthesizer for Bharatanatyam rhythmic tala clicks,
 * continuous hold pitch feedback tone, and soft confirmation chimes.
 */
export class RhythmAudioEngine {
  private ctx: AudioContext | null = null;
  private pitchOscMain: OscillatorNode | null = null;
  private pitchOscHarm: OscillatorNode | null = null;
  private pitchGain: GainNode | null = null;
  private pitchActive = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Ignore resume rejections when blocked before user gesture.
      });
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  /**
   * Play a crisp Nattuvangam-inspired tala pulse click.
   * - Samam (beat 1): resonant dual-harmonic bell click
   * - Accent: medium warm metallic tap
   * - Regular: soft percussive pulse
   */
  playBeat(accent: BeatAccentLevel, volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const vol = Math.min(1, Math.max(0, volume));
    if (vol <= 0.001) return;

    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (accent === 'samam') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1174.66, now); // D6 bell attack
      osc.frequency.exponentialRampToValueAtTime(880.0, now + 0.09);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.28, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      // Subtle metallic shimmer overtone
      const overtone = ctx.createOscillator();
      const overGain = ctx.createGain();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(2349.32, now);
      overGain.gain.setValueAtTime(0.0001, now);
      overGain.gain.linearRampToValueAtTime(vol * 0.09, now + 0.003);
      overGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      overtone.connect(overGain);
      overGain.connect(ctx.destination);
      overtone.start(now);
      overtone.stop(now + 0.16);
    } else if (accent === 'accent') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(659.25, now); // E5
      osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.055);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.19, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440.0, now); // A4 soft click
      osc.frequency.exponentialRampToValueAtTime(360.0, now + 0.035);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.12, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (accent === 'samam' ? 0.24 : 0.12));
  }

  /**
   * Smoothly update continuous pitch feedback tone tracking hold progress.
   */
  updatePitchTone(
    enabled: boolean,
    isMatching: boolean,
    hasHand: boolean,
    freqHz: number,
    volume: number
  ): void {
    if (!enabled || (!isMatching && !hasHand)) {
      this.silencePitchTone();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const vol = Math.min(1, Math.max(0, volume));
    if (vol <= 0.001) {
      this.silencePitchTone();
      return;
    }

    const now = ctx.currentTime;
    if (!this.pitchOscMain || !this.pitchOscHarm || !this.pitchGain) {
      this.pitchOscMain = ctx.createOscillator();
      this.pitchOscHarm = ctx.createOscillator();
      this.pitchGain = ctx.createGain();

      this.pitchOscMain.type = 'sine';
      this.pitchOscHarm.type = 'triangle';
      const harmGain = ctx.createGain();
      harmGain.gain.value = 0.22;

      this.pitchGain.gain.setValueAtTime(0.0001, now);

      this.pitchOscMain.connect(this.pitchGain);
      this.pitchOscHarm.connect(harmGain);
      harmGain.connect(this.pitchGain);
      this.pitchGain.connect(ctx.destination);

      this.pitchOscMain.start(now);
      this.pitchOscHarm.start(now);
    }

    const safeFreq = Number.isFinite(freqHz) ? Math.max(120, Math.min(1200, freqHz)) : SA_FREQ_HZ;
    this.pitchOscMain.frequency.setTargetAtTime(safeFreq, now, 0.045);
    this.pitchOscHarm.frequency.setTargetAtTime(safeFreq * 1.5, now, 0.045); // soft fifth drone

    const targetGain = isMatching ? vol * 0.14 : vol * 0.035;
    this.pitchGain.gain.setTargetAtTime(targetGain, now, 0.06);
    this.pitchActive = true;
  }

  silencePitchTone(): void {
    if (!this.pitchActive || !this.ctx || !this.pitchGain) return;
    const now = this.ctx.currentTime;
    this.pitchGain.gain.setTargetAtTime(0.0001, now, 0.05);
    this.pitchActive = false;
  }

  /**
   * Play a serene harmonic bell chord confirming a completed mudra hold interval.
   */
  playConfirmationChime(volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const vol = Math.min(1, Math.max(0, volume));
    if (vol <= 0.001) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 consonant triad
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.05;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(vol * 0.14, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }

  dispose(): void {
    this.silencePitchTone();
    try {
      this.pitchOscMain?.stop();
      this.pitchOscHarm?.stop();
      this.pitchOscMain?.disconnect();
      this.pitchOscHarm?.disconnect();
      this.pitchGain?.disconnect();
    } catch {
      // Ignore already-stopped nodes.
    }
    this.pitchOscMain = null;
    this.pitchOscHarm = null;
    this.pitchGain = null;

    if (this.ctx) {
      void this.ctx.close().catch(() => {
        // Ignore close errors.
      });
      this.ctx = null;
    }
  }
}
