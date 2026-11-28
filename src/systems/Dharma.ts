/**
 * Dharma system — pure logic, no Phaser imports.
 * Dharma runs 0..100 and shapes the mantra, Tapas gain and blessings.
 */
import { DHARMA, MANTRA, TAPAS } from '../config/balance';

export type DharmaEvent =
  | 'spare'
  | 'attackSurrendering'
  | 'protectNpc'
  | 'npcHurt'
  | 'harmAnimal'
  | 'promiseQuest';

export type DharmaTier = 'high' | 'mid' | 'low';

export interface DharmaChange {
  value: number;
  delta: number;
  reason: string;
}

export const DHARMA_REASONS: Record<DharmaEvent, string> = {
  spare: 'mercy shown',
  attackSurrendering: 'struck one who yielded',
  protectNpc: 'the sages were protected',
  npcHurt: 'one under your protection was hurt',
  harmAnimal: 'a forest creature was harmed',
  promiseQuest: 'a promise kept',
};

export function clampDharma(value: number): number {
  return Math.max(DHARMA.min, Math.min(DHARMA.max, value));
}

export function applyDharmaEvent(current: number, event: DharmaEvent): DharmaChange {
  const delta = DHARMA.events[event];
  const next = clampDharma(current + delta);
  return { value: next, delta: next - current, reason: DHARMA_REASONS[event] };
}

export function dharmaTier(value: number): DharmaTier {
  if (value >= DHARMA.highThreshold) return 'high';
  if (value < DHARMA.lowThreshold) return 'low';
  return 'mid';
}

/** Multiplier applied to Tapas gained from hits and honourable acts. */
export function tapasMultiplier(value: number): number {
  const tier = dharmaTier(value);
  if (tier === 'high') return TAPAS.highDharmaMultiplier;
  if (tier === 'low') return TAPAS.lowDharmaMultiplier;
  return 1;
}

export interface MantraParams {
  /** Milliseconds between beats. */
  beatMs: number;
  /** |error| ≤ perfectMs → Perfect. */
  perfectMs: number;
  /** |error| ≤ goodMs → Good. */
  goodMs: number;
  /** Pixel jitter applied to syllables (0 = steady). */
  jitterPx: number;
}

/** Dharma shapes the mantra: high Dharma = slower, wider, steady. Low = fast, tight, jittery. */
export function mantraParamsFor(dharma: number, assistMode = false): MantraParams {
  const tier = dharmaTier(dharma);
  let beatMs = MANTRA.baseBeatMs;
  let windowMul = 1;
  let jitterPx = 0;
  if (tier === 'high') {
    beatMs = MANTRA.highDharmaBeatMs;
    windowMul = MANTRA.highDharmaWindowMultiplier;
  } else if (tier === 'low') {
    beatMs = MANTRA.lowDharmaBeatMs;
    windowMul = MANTRA.lowDharmaWindowMultiplier;
    jitterPx = MANTRA.lowDharmaJitterPx;
  }
  if (assistMode) windowMul *= MANTRA.assistWindowMultiplier;
  return {
    beatMs,
    perfectMs: Math.round(MANTRA.perfectMs * windowMul),
    goodMs: Math.round(MANTRA.goodMs * windowMul),
    jitterPx,
  };
}

/** Flame brightness 0..1 for the HUD. */
export function dharmaBrightness(value: number): number {
  return clampDharma(value) / DHARMA.max;
}

/** Whether sages will bless (heal) Rama at this Dharma. */
export function sagesWillBless(value: number): boolean {
  return dharmaTier(value) === 'high';
}

export function endingLine(value: number): string {
  const tier = dharmaTier(value);
  if (tier === 'high') return 'Your arrows were guided by Dharma.';
  if (tier === 'low') return 'Strength without restraint is not the way of Rama.';
  return 'The path of Dharma is long. Walk it with care.';
}
