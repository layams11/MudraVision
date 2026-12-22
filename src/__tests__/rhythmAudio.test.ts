import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_BPM,
  MAX_BPM,
  TALA_PRESETS,
  TALA_MAP,
  clampBpm,
  getBeatAccentLevel,
  computeFeedbackPitchHz,
  describePitchSvara,
} from '../audio/rhythmAudioEngine.ts';

describe('TALA_PRESETS', () => {
  it('defines unique preset ids with valid positive beat counts and in-range accents', () => {
    const ids = new Set<string>();
    for (const preset of TALA_PRESETS) {
      assert.ok(!ids.has(preset.id), `Duplicate preset id: ${preset.id}`);
      ids.add(preset.id);
      assert.equal(TALA_MAP[preset.id], preset);
      assert.ok(preset.beats >= 2, `${preset.id} must have at least 2 beats`);
      for (const accentIdx of preset.accentIndices) {
        assert.ok(
          accentIdx > 0 && accentIdx < preset.beats,
          `${preset.id} accent index ${accentIdx} must be between 1 and ${preset.beats - 1}`
        );
      }
    }

    assert.equal(TALA_MAP.adi.beats, 8);
    assert.equal(TALA_MAP.rupaka.beats, 6);
    assert.equal(TALA_MAP.misra.beats, 7);
    assert.equal(TALA_MAP.tisra.beats, 3);
    assert.equal(TALA_MAP.simple.beats, 4);
  });
});

describe('clampBpm', () => {
  it('clamps out-of-range values and rounds decimals', () => {
    assert.equal(clampBpm(MIN_BPM - 20), MIN_BPM);
    assert.equal(clampBpm(MAX_BPM + 50), MAX_BPM);
    assert.equal(clampBpm(72.6), 73);
    assert.equal(clampBpm(95.2), 95);
  });

  it('defaults non-finite values to 72 BPM', () => {
    assert.equal(clampBpm(Number.NaN), 72);
    assert.equal(clampBpm(Number.POSITIVE_INFINITY), 72);
    assert.equal(clampBpm(Number.NEGATIVE_INFINITY), 72);
  });
});

describe('getBeatAccentLevel', () => {
  it('assigns samam, accent, and regular accurately for Adi Tala (8 beats)', () => {
    const levels = Array.from({ length: 8 }, (_, i) => getBeatAccentLevel('adi', i));
    assert.deepEqual(levels, [
      'samam',
      'regular',
      'regular',
      'regular',
      'accent',
      'regular',
      'accent',
      'regular',
    ]);
  });

  it('assigns accents accurately for Rupaka, Misra Chapu, Tisra, and 4/4', () => {
    assert.deepEqual(
      Array.from({ length: 6 }, (_, i) => getBeatAccentLevel('rupaka', i)),
      ['samam', 'regular', 'accent', 'regular', 'regular', 'regular']
    );
    assert.deepEqual(
      Array.from({ length: 7 }, (_, i) => getBeatAccentLevel('misra', i)),
      ['samam', 'regular', 'regular', 'accent', 'regular', 'accent', 'regular']
    );
    assert.deepEqual(
      Array.from({ length: 3 }, (_, i) => getBeatAccentLevel('tisra', i)),
      ['samam', 'regular', 'regular']
    );
    assert.deepEqual(
      Array.from({ length: 4 }, (_, i) => getBeatAccentLevel('simple', i)),
      ['samam', 'regular', 'accent', 'regular']
    );
  });

  it('wraps around cleanly for overflow and negative beat indices', () => {
    assert.equal(getBeatAccentLevel('adi', 8), 'samam');
    assert.equal(getBeatAccentLevel('adi', 12), 'accent');
    assert.equal(getBeatAccentLevel('adi', -8), 'samam');
    assert.equal(getBeatAccentLevel('adi', -4), 'accent');
    assert.equal(getBeatAccentLevel('tisra', -1), 'regular');
  });
});

describe('computeFeedbackPitchHz', () => {
  it('returns the low off-target tone (220 Hz) when not matching', () => {
    assert.equal(computeFeedbackPitchHz(0, false, 0), 220);
    assert.equal(computeFeedbackPitchHz(0.8, false, 0.9), 220);
  });

  it('climbs monotonically across [261.63, 523.25] Hz as hold progress advances', () => {
    const p0 = computeFeedbackPitchHz(0, true, 0);
    const p25 = computeFeedbackPitchHz(0.25, true, 0.8);
    const p50 = computeFeedbackPitchHz(0.5, true, 0.8);
    const p75 = computeFeedbackPitchHz(0.75, true, 0.8);
    const p100 = computeFeedbackPitchHz(1, true, 1);

    assert.equal(p0, 261.63);
    assert.equal(p100, 523.25);
    assert.ok(p0 < p25 && p25 < p50 && p50 < p75 && p75 < p100);
  });

  it('safely clamps out-of-range and non-finite inputs', () => {
    assert.equal(computeFeedbackPitchHz(-5, true, 0), 261.63);
    assert.equal(computeFeedbackPitchHz(5, true, 2), 523.25);
    const nanResult = computeFeedbackPitchHz(Number.NaN, true, Number.NaN);
    assert.ok(Number.isFinite(nanResult));
    assert.ok(nanResult >= 261.63 && nanResult <= 523.25);
  });
});

describe('describePitchSvara', () => {
  it('maps frequency bands to Low, Sa, Ga, Pa, and Sa′', () => {
    assert.equal(describePitchSvara(220), 'Low');
    assert.equal(describePitchSvara(261.63), 'Sa');
    assert.equal(describePitchSvara(329.63), 'Ga');
    assert.equal(describePitchSvara(392.0), 'Pa');
    assert.equal(describePitchSvara(523.25), 'Sa′');
  });
});
