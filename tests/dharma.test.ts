import { describe, expect, it } from 'vitest';
import {
  applyDharmaEvent,
  clampDharma,
  dharmaTier,
  endingLine,
  mantraParamsFor,
  sagesWillBless,
  tapasMultiplier,
} from '../src/systems/Dharma';
import { DHARMA, MANTRA, TAPAS } from '../src/config/balance';

describe('Dharma events', () => {
  it('starts at 60 and sparing adds +5 with a reason', () => {
    const r = applyDharmaEvent(DHARMA.start, 'spare');
    expect(r.value).toBe(65);
    expect(r.delta).toBe(5);
    expect(r.reason).toMatch(/mercy/i);
  });

  it('applies the table from the spec', () => {
    expect(applyDharmaEvent(60, 'attackSurrendering').delta).toBe(-10);
    expect(applyDharmaEvent(60, 'protectNpc').delta).toBe(8);
    expect(applyDharmaEvent(60, 'npcHurt').delta).toBe(-3);
    expect(applyDharmaEvent(60, 'harmAnimal').delta).toBe(-5);
    expect(applyDharmaEvent(60, 'promiseQuest').delta).toBe(10);
  });

  it('clamps to 0..100 and reports the real delta', () => {
    expect(applyDharmaEvent(98, 'promiseQuest')).toMatchObject({ value: 100, delta: 2 });
    expect(applyDharmaEvent(4, 'attackSurrendering')).toMatchObject({ value: 0, delta: -4 });
    expect(clampDharma(-20)).toBe(0);
    expect(clampDharma(140)).toBe(100);
  });
});

describe('Dharma tiers', () => {
  it('maps thresholds correctly', () => {
    expect(dharmaTier(75)).toBe('high');
    expect(dharmaTier(100)).toBe('high');
    expect(dharmaTier(74)).toBe('mid');
    expect(dharmaTier(40)).toBe('mid');
    expect(dharmaTier(39)).toBe('low');
    expect(dharmaTier(0)).toBe('low');
  });

  it('Tapas fills faster at high Dharma and slower at low', () => {
    expect(tapasMultiplier(80)).toBe(TAPAS.highDharmaMultiplier);
    expect(tapasMultiplier(60)).toBe(1);
    expect(tapasMultiplier(20)).toBe(TAPAS.lowDharmaMultiplier);
  });

  it('only high Dharma earns the sages blessing', () => {
    expect(sagesWillBless(90)).toBe(true);
    expect(sagesWillBless(60)).toBe(false);
  });

  it('ending line depends on tier', () => {
    expect(endingLine(90)).toMatch(/guided by Dharma/);
    expect(endingLine(55)).toMatch(/long/);
    expect(endingLine(10)).toMatch(/restraint/);
  });
});

describe('Dharma shapes the mantra', () => {
  it('high Dharma = slower beat, wider windows, no jitter', () => {
    const p = mantraParamsFor(85);
    expect(p.beatMs).toBeGreaterThan(MANTRA.baseBeatMs);
    expect(p.perfectMs).toBeGreaterThan(MANTRA.perfectMs);
    expect(p.goodMs).toBeGreaterThan(MANTRA.goodMs);
    expect(p.jitterPx).toBe(0);
  });

  it('middle Dharma = spec defaults (60 / 140 ms)', () => {
    const p = mantraParamsFor(60);
    expect(p.beatMs).toBe(MANTRA.baseBeatMs);
    expect(p.perfectMs).toBe(60);
    expect(p.goodMs).toBe(140);
    expect(p.jitterPx).toBe(0);
  });

  it('low Dharma = faster beat, tighter windows, jitter', () => {
    const p = mantraParamsFor(20);
    expect(p.beatMs).toBeLessThan(MANTRA.baseBeatMs);
    expect(p.perfectMs).toBeLessThan(MANTRA.perfectMs);
    expect(p.goodMs).toBeLessThan(MANTRA.goodMs);
    expect(p.jitterPx).toBeGreaterThan(0);
  });

  it('assist mode widens windows on top of Dharma', () => {
    const normal = mantraParamsFor(20);
    const assist = mantraParamsFor(20, true);
    expect(assist.goodMs).toBeGreaterThan(normal.goodMs);
    expect(assist.beatMs).toBe(normal.beatMs);
  });
});
