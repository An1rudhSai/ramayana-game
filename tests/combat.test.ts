import { describe, expect, it } from 'vitest';
import {
  applyHit,
  applyWeakPoint,
  arrowShot,
  astraDamage,
  damageTaken,
  drawLevel,
  isPerfectRelease,
  nextComboIndex,
  shouldSurrender,
  swordDamage,
} from '../src/systems/Combat';
import { ARCHERY, SWORD } from '../src/config/balance';
import { createDhyanaMeter, refillDhyana, tickDhyana } from '../src/systems/Dhyana';
import { DHYANA } from '../src/config/balance';
import { accuracy, emptyStats, formatTime, parseCheckpoint, parseSettings } from '../src/systems/Checkpoint';

describe('archery', () => {
  it('draw level ramps over 0.6 s and clamps', () => {
    expect(drawLevel(0)).toBe(0);
    expect(drawLevel(300)).toBeCloseTo(0.5);
    expect(drawLevel(600)).toBe(1);
    expect(drawLevel(2000)).toBe(1);
  });

  it('damage = 8 + 22 * drawLevel, speed 600..1400', () => {
    expect(arrowShot(0).damage).toBe(8);
    expect(arrowShot(0).speed).toBe(600);
    expect(arrowShot(300).damage).toBe(19);
    const held = ARCHERY.drawTimeMs + ARCHERY.perfectWindowMs + 50; // full but late
    expect(arrowShot(held).damage).toBe(30);
    expect(arrowShot(held).speed).toBe(1400);
    expect(arrowShot(held).perfect).toBe(false);
  });

  it('perfect release only inside the 120 ms window after full draw', () => {
    expect(isPerfectRelease(599)).toBe(false);
    expect(isPerfectRelease(600)).toBe(true);
    expect(isPerfectRelease(720)).toBe(true);
    expect(isPerfectRelease(721)).toBe(false);
    const shot = arrowShot(650);
    expect(shot.perfect).toBe(true);
    expect(shot.damage).toBe(45); // 30 * 1.5
    expect(shot.pierce).toBe(1);
  });

  it('weak points double damage', () => {
    expect(applyWeakPoint(30, true)).toBe(60);
    expect(applyWeakPoint(30, false)).toBe(30);
  });
});

describe('sword', () => {
  it('3-hit combo 10 / 10 / 18', () => {
    expect(swordDamage(0)).toBe(10);
    expect(swordDamage(1)).toBe(10);
    expect(swordDamage(2)).toBe(18);
  });
  it('combo resets when too slow', () => {
    expect(nextComboIndex(0, 100)).toBe(1);
    expect(nextComboIndex(2, 100)).toBe(0);
    expect(nextComboIndex(1, SWORD.comboWindowMs + 1)).toBe(0);
  });
});

describe('damage and surrender', () => {
  it('assist mode halves damage taken, minimum 1', () => {
    expect(damageTaken(12, false)).toBe(12);
    expect(damageTaken(12, true)).toBe(6);
    expect(damageTaken(1, true)).toBe(1);
  });

  it('surrender is only possible under 25% health', () => {
    expect(shouldSurrender(30, 100, 1, 0)).toBe(false);
    expect(shouldSurrender(20, 100, 0.5, 0.4)).toBe(true);
    expect(shouldSurrender(20, 100, 0.5, 0.6)).toBe(false);
    expect(shouldSurrender(0, 100, 1, 0)).toBe(false);
  });

  it('applyHit reports death and threshold crossing', () => {
    expect(applyHit(50, 50, 30)).toMatchObject({ health: 20, dead: false, crossedSurrenderThreshold: false });
    expect(applyHit(20, 50, 10)).toMatchObject({ health: 10, dead: false, crossedSurrenderThreshold: true });
    expect(applyHit(10, 50, 30)).toMatchObject({ health: 0, dead: true, crossedSurrenderThreshold: false });
  });

  it('astra damage scales with quality', () => {
    expect(astraDamage(100, 1)).toBe(100);
    expect(astraDamage(100, 0)).toBe(35);
    expect(astraDamage(100, 0.5)).toBeGreaterThan(35);
  });
});

describe('dhyana meter', () => {
  it('drains while held, refills when released, refills on perfect', () => {
    let m = createDhyanaMeter();
    expect(m.ms).toBe(DHYANA.meterMaxMs);
    m = tickDhyana(m, 1000, true);
    expect(m.active).toBe(true);
    expect(m.ms).toBe(DHYANA.meterMaxMs - 1000);
    m = tickDhyana(m, 1000, false);
    expect(m.active).toBe(false);
    expect(m.ms).toBe(DHYANA.meterMaxMs - 1000 + DHYANA.refillPerSecondMs);
    m = refillDhyana(m, 99999);
    expect(m.ms).toBe(DHYANA.meterMaxMs);
  });

  it('cannot activate when nearly empty, deactivates when drained', () => {
    let m = { ms: 100, active: false };
    m = tickDhyana(m, 16, true);
    expect(m.active).toBe(false);
    m = { ms: 500, active: true };
    m = tickDhyana(m, 600, true);
    expect(m.active).toBe(false);
    expect(m.ms).toBeGreaterThanOrEqual(0);
  });
});

describe('save data', () => {
  it('parses valid checkpoints and rejects garbage', () => {
    expect(parseCheckpoint(null)).toBeNull();
    expect(parseCheckpoint('not json')).toBeNull();
    expect(parseCheckpoint('{"scene":1}')).toBeNull();
    const cp = parseCheckpoint(
      JSON.stringify({ scene: 'PanchavatiScene', index: 1, dharma: 72, stats: { shots: 3 } }),
    );
    expect(cp).not.toBeNull();
    expect(cp!.stats.shots).toBe(3);
    expect(cp!.stats.hits).toBe(0);
    expect(cp!.unlockedAstras).toEqual(['agneya']);
  });

  it('settings fall back to defaults', () => {
    expect(parseSettings(null).assist).toBe(false);
    expect(parseSettings('{"assist":true}').assist).toBe(true);
    expect(parseSettings('{bad').master).toBe(0.8);
  });

  it('stats helpers', () => {
    const s = { ...emptyStats(), shots: 10, hits: 7 };
    expect(accuracy(s)).toBeCloseTo(0.7);
    expect(accuracy(emptyStats())).toBe(0);
    expect(formatTime(65000)).toBe('1:05');
  });
});
