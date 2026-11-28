/**
 * Save data + settings in localStorage, wrapped in try/catch.
 * Pure helpers are separated from storage access so they can be unit tested.
 */
import type { AstraId } from './Mantra';

export interface RunStats {
  timeMs: number;
  shots: number;
  hits: number;
  perfects: number;
  spared: number;
  killed: number;
}

export interface Checkpoint {
  scene: string;
  index: number; // 0 = level start, 1 = midway
  dharma: number;
  tapas: number;
  stats: RunStats;
  unlockedAstras: AstraId[];
  questDone: boolean;
}

export interface Settings {
  master: number;
  music: number;
  sfx: number;
  screenShake: boolean;
  assist: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  master: 0.8,
  music: 0.6,
  sfx: 0.9,
  screenShake: true,
  assist: false,
};

export function emptyStats(): RunStats {
  return { timeMs: 0, shots: 0, hits: 0, perfects: 0, spared: 0, killed: 0 };
}

export function accuracy(stats: RunStats): number {
  if (stats.shots === 0) return 0;
  return stats.hits / stats.shots;
}

export function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function serializeCheckpoint(cp: Checkpoint): string {
  return JSON.stringify(cp);
}

export function parseCheckpoint(raw: string | null): Checkpoint | null {
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw);
    if (typeof obj !== 'object' || obj === null) return null;
    if (typeof obj.scene !== 'string' || typeof obj.index !== 'number') return null;
    if (typeof obj.dharma !== 'number') return null;
    return {
      scene: obj.scene,
      index: obj.index,
      dharma: obj.dharma,
      tapas: typeof obj.tapas === 'number' ? obj.tapas : 0,
      stats: { ...emptyStats(), ...(obj.stats ?? {}) },
      unlockedAstras: Array.isArray(obj.unlockedAstras) ? obj.unlockedAstras : ['agneya'],
      questDone: !!obj.questDone,
    };
  } catch {
    return null;
  }
}

export function parseSettings(raw: string | null): Settings {
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    const obj = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...(typeof obj === 'object' && obj ? obj : {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

const CP_KEY = 'rama.checkpoint.v1';
const SETTINGS_KEY = 'rama.settings.v1';

function storage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function saveCheckpoint(cp: Checkpoint): void {
  try {
    storage()?.setItem(CP_KEY, serializeCheckpoint(cp));
  } catch {
    /* ignore quota / private mode */
  }
}

export function loadCheckpoint(): Checkpoint | null {
  try {
    return parseCheckpoint(storage()?.getItem(CP_KEY) ?? null);
  } catch {
    return null;
  }
}

export function clearCheckpoint(): void {
  try {
    storage()?.removeItem(CP_KEY);
  } catch {
    /* ignore */
  }
}

export function saveSettings(s: Settings): void {
  try {
    storage()?.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

export function loadSettings(): Settings {
  try {
    return parseSettings(storage()?.getItem(SETTINGS_KEY) ?? null);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
