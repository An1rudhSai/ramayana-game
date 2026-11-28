import { describe, expect, it } from 'vitest';
import {
  advanceMantraTime,
  createMantraSequence,
  handleMantraInput,
  judgeTiming,
  keysForSeed,
  mantraComplete,
  mantraFizzles,
  mantraQuality,
  startMantraRun,
  syllableProgress,
} from '../src/systems/Mantra';
import { mantraParamsFor } from '../src/systems/Dharma';
import { MANTRA } from '../src/config/balance';

const mid = mantraParamsFor(60);

describe('judgeTiming', () => {
  it('uses Perfect ≤ 60 ms, Good ≤ 140 ms, Miss beyond at middle Dharma', () => {
    expect(judgeTiming(1000, 1000, mid)).toBe('perfect');
    expect(judgeTiming(1000, 1060, mid)).toBe('perfect');
    expect(judgeTiming(1000, 939, mid)).toBe('good');
    expect(judgeTiming(1000, 1140, mid)).toBe('good');
    expect(judgeTiming(1000, 1141, mid)).toBe('miss');
    expect(judgeTiming(1000, 700, mid)).toBe('miss');
  });

  it('low Dharma tightens the windows so the same press can become a miss', () => {
    const low = mantraParamsFor(10);
    expect(judgeTiming(1000, 1130, mid)).toBe('good');
    expect(judgeTiming(1000, 1130, low)).toBe('miss');
  });

  it('high Dharma widens the windows', () => {
    const high = mantraParamsFor(90);
    expect(judgeTiming(1000, 1080, mid)).toBe('good');
    expect(judgeTiming(1000, 1080, high)).toBe('perfect');
  });
});

describe('mantraQuality', () => {
  it('averages the four inputs', () => {
    expect(mantraQuality(['perfect', 'perfect', 'perfect', 'perfect'])).toBe(1);
    expect(mantraQuality(['good', 'good', 'good', 'good'])).toBeCloseTo(MANTRA.goodScore);
    expect(mantraQuality(['perfect', 'miss', 'perfect', 'miss'])).toBeCloseTo(0.5);
  });

  it('all misses fizzle', () => {
    const q = mantraQuality(['miss', 'miss', 'miss', 'miss']);
    expect(q).toBe(0);
    expect(mantraFizzles(q)).toBe(true);
    expect(mantraFizzles(0.25)).toBe(false);
  });
});

describe('sequence', () => {
  it('has 4 syllables spaced one beat apart after the lead-in', () => {
    const seq = createMantraSequence('agneya', mid, 7);
    expect(seq.syllables).toHaveLength(4);
    for (let i = 1; i < 4; i++) {
      expect(seq.syllables[i].timeMs - seq.syllables[i - 1].timeMs).toBe(mid.beatMs);
    }
    expect(seq.syllables[0].glyph).toBe('ॐ');
    expect(seq.syllables[0].roman).toBe('Om');
    expect(seq.durationMs).toBe(seq.syllables[3].timeMs);
  });

  it('is slower at high Dharma', () => {
    const slow = createMantraSequence('agneya', mantraParamsFor(90));
    const fast = createMantraSequence('agneya', mantraParamsFor(10));
    expect(slow.durationMs).toBeGreaterThan(fast.durationMs);
  });

  it('keys are deterministic per seed, only WASD, no immediate repeats', () => {
    const a = keysForSeed(42);
    const b = keysForSeed(42);
    expect(a).toEqual(b);
    for (const k of a) expect(['W', 'A', 'S', 'D']).toContain(k);
    for (let i = 1; i < a.length; i++) expect(a[i]).not.toBe(a[i - 1]);
  });
});

describe('run state', () => {
  it('scores correct keys on the beat as perfect and completes', () => {
    const seq = createMantraSequence('agneya', mid, 1);
    let run = startMantraRun(seq);
    for (const syl of seq.syllables) {
      const r = handleMantraInput(run, syl.key, syl.timeMs + 10);
      expect(r.judgement).toBe('perfect');
      run = r.state;
    }
    expect(mantraComplete(run)).toBe(true);
    expect(mantraQuality(run.judgements)).toBe(1);
  });

  it('wrong key inside the window is a miss', () => {
    const seq = createMantraSequence('agneya', mid, 1);
    const run = startMantraRun(seq);
    const syl = seq.syllables[0];
    const wrong = syl.key === 'W' ? 'S' : 'W';
    const r = handleMantraInput(run, wrong, syl.timeMs);
    expect(r.judgement).toBe('miss');
    expect(r.state.index).toBe(1);
  });

  it('ignores presses far too early so they do not burn the syllable', () => {
    const seq = createMantraSequence('agneya', mid, 1);
    const run = startMantraRun(seq);
    const syl = seq.syllables[0];
    const r = handleMantraInput(run, syl.key, syl.timeMs - 1000);
    expect(r.judgement).toBeNull();
    expect(r.state.index).toBe(0);
  });

  it('auto-misses syllables whose window has passed', () => {
    const seq = createMantraSequence('agneya', mid, 1);
    const run = startMantraRun(seq);
    const after2 = seq.syllables[1].timeMs + mid.goodMs + 1;
    const r = advanceMantraTime(run, after2);
    expect(r.missed).toBe(2);
    expect(r.state.judgements).toEqual(['miss', 'miss']);
    const done = advanceMantraTime(r.state, seq.durationMs + 1000);
    expect(mantraComplete(done.state)).toBe(true);
    expect(mantraFizzles(mantraQuality(done.state.judgements))).toBe(true);
  });

  it('syllable progress reaches 1 on the beat', () => {
    const seq = createMantraSequence('agneya', mid, 1);
    const syl = seq.syllables[2];
    expect(syllableProgress(syl, syl.timeMs, mid)).toBeCloseTo(1);
    expect(syllableProgress(syl, syl.timeMs - mid.beatMs * 2, mid)).toBeCloseTo(0);
    expect(syllableProgress(syl, syl.timeMs - mid.beatMs * 5, mid)).toBe(0);
  });
});
