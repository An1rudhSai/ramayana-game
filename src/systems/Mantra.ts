/**
 * Mantra rhythm input — pure logic, no Phaser imports.
 * The scene schedules beats against AudioContext.currentTime and feeds
 * timestamps in here for judging.
 */
import { MANTRA } from '../config/balance';
import type { MantraParams } from './Dharma';

export type MantraKey = 'W' | 'A' | 'S' | 'D';
export type Judgement = 'perfect' | 'good' | 'miss';
export type AstraId = 'agneya' | 'vayavya';

export interface Syllable {
  glyph: string; // Devanagari
  roman: string; // transliteration
  key: MantraKey;
  /** Beat time in ms (relative to sequence start). */
  timeMs: number;
}

export interface MantraSequence {
  astra: AstraId;
  syllables: Syllable[];
  params: MantraParams;
  /** Total duration from start to last beat. */
  durationMs: number;
}

const ASTRA_SYLLABLES: Record<AstraId, Array<[string, string]>> = {
  agneya: [
    ['ॐ', 'Om'],
    ['अ', 'A'],
    ['ग्नि', 'gni'],
    ['स्वा', 'svā'],
  ],
  vayavya: [
    ['ॐ', 'Om'],
    ['वा', 'Vā'],
    ['यु', 'yu'],
    ['हा', 'hā'],
  ],
};

export const ASTRA_NAMES: Record<AstraId, string> = {
  agneya: 'Agneyastra',
  vayavya: 'Vayavyastra',
};

/** Deterministic key pattern for a seed so the same mantra feels learnable but not identical every time. */
export function keysForSeed(seed: number, count = MANTRA.syllableCount): MantraKey[] {
  const pool: MantraKey[] = ['W', 'A', 'S', 'D'];
  const keys: MantraKey[] = [];
  let s = Math.abs(Math.floor(seed)) + 1;
  let last: MantraKey | null = null;
  for (let i = 0; i < count; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    let k = pool[s % pool.length];
    if (k === last) k = pool[(s + 1) % pool.length]; // avoid immediate repeats
    keys.push(k);
    last = k;
  }
  return keys;
}

export function createMantraSequence(astra: AstraId, params: MantraParams, seed = 0): MantraSequence {
  const defs = ASTRA_SYLLABLES[astra];
  const keys = keysForSeed(seed, defs.length);
  const lead = MANTRA.leadInMs + MANTRA.countInBeats * params.beatMs;
  const syllables: Syllable[] = defs.map(([glyph, roman], i) => ({
    glyph,
    roman,
    key: keys[i],
    timeMs: lead + i * params.beatMs,
  }));
  return {
    astra,
    syllables,
    params,
    durationMs: syllables[syllables.length - 1].timeMs,
  };
}

/** Judge a single input against its expected beat. */
export function judgeTiming(expectedMs: number, actualMs: number, params: MantraParams): Judgement {
  const err = Math.abs(actualMs - expectedMs);
  if (err <= params.perfectMs) return 'perfect';
  if (err <= params.goodMs) return 'good';
  return 'miss';
}

export function judgementScore(j: Judgement): number {
  if (j === 'perfect') return MANTRA.perfectScore;
  if (j === 'good') return MANTRA.goodScore;
  return MANTRA.missScore;
}

/** Quality 0..1 = average of all syllable scores. */
export function mantraQuality(judgements: Judgement[]): number {
  if (judgements.length === 0) return 0;
  const total = judgements.reduce((acc, j) => acc + judgementScore(j), 0);
  return total / judgements.length;
}

export function mantraFizzles(quality: number): boolean {
  return quality < MANTRA.fizzleThreshold;
}

export interface MantraRunState {
  sequence: MantraSequence;
  judgements: Judgement[];
  /** Index of the next syllable awaiting input. */
  index: number;
}

export function startMantraRun(sequence: MantraSequence): MantraRunState {
  return { sequence, judgements: [], index: 0 };
}

export interface InputResult {
  state: MantraRunState;
  judgement: Judgement | null; // null when input was ignored
  syllableIndex: number;
}

/**
 * Handle a key press at time `nowMs` (relative to sequence start).
 * Too-early presses (more than goodMs before the beat) are ignored so a
 * nervous early tap doesn't burn the syllable.
 * Wrong key within the window counts as a miss.
 */
export function handleMantraInput(state: MantraRunState, key: MantraKey, nowMs: number): InputResult {
  const { sequence, index } = state;
  if (index >= sequence.syllables.length) {
    return { state, judgement: null, syllableIndex: index };
  }
  const syl = sequence.syllables[index];
  if (nowMs < syl.timeMs - sequence.params.goodMs) {
    return { state, judgement: null, syllableIndex: index };
  }
  let judgement = judgeTiming(syl.timeMs, nowMs, sequence.params);
  if (key !== syl.key) judgement = 'miss';
  const next: MantraRunState = {
    sequence,
    judgements: [...state.judgements, judgement],
    index: index + 1,
  };
  return { state: next, judgement, syllableIndex: index };
}

/**
 * Call every frame: any syllable whose window has passed without input is a miss.
 * Returns the (possibly advanced) state and how many were auto-missed.
 */
export function advanceMantraTime(state: MantraRunState, nowMs: number): { state: MantraRunState; missed: number } {
  let s = state;
  let missed = 0;
  while (s.index < s.sequence.syllables.length) {
    const syl = s.sequence.syllables[s.index];
    if (nowMs > syl.timeMs + s.sequence.params.goodMs) {
      s = { sequence: s.sequence, judgements: [...s.judgements, 'miss'], index: s.index + 1 };
      missed++;
    } else break;
  }
  return { state: s, missed };
}

export function mantraComplete(state: MantraRunState): boolean {
  return state.index >= state.sequence.syllables.length;
}

/** 0..1 how far a syllable has travelled toward the centre ring (1 = on the beat). */
export function syllableProgress(syl: Syllable, nowMs: number, params: MantraParams): number {
  const travel = params.beatMs * 2; // syllables appear two beats before their hit
  return Math.max(0, Math.min(1.3, (nowMs - (syl.timeMs - travel)) / travel));
}
