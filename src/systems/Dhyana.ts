/**
 * Dhyana (focus) meter — pure logic.
 */
import { DHYANA } from '../config/balance';

export interface DhyanaMeter {
  ms: number; // remaining focus time in ms
  active: boolean;
}

export function createDhyanaMeter(): DhyanaMeter {
  return { ms: DHYANA.meterMaxMs, active: false };
}

export function canActivateDhyana(m: DhyanaMeter): boolean {
  return m.ms >= DHYANA.minToActivateMs;
}

/** Tick with real (unscaled) delta. `wantActive` = player is holding Q. */
export function tickDhyana(m: DhyanaMeter, realDeltaMs: number, wantActive: boolean): DhyanaMeter {
  let active = m.active;
  let ms = m.ms;
  if (wantActive) {
    if (!active && canActivateDhyana(m)) active = true;
    if (active) {
      ms = Math.max(0, ms - realDeltaMs);
      if (ms <= 0) active = false;
    }
  } else {
    active = false;
  }
  if (!active) {
    ms = Math.min(DHYANA.meterMaxMs, ms + (DHYANA.refillPerSecondMs * realDeltaMs) / 1000);
  }
  return { ms, active };
}

export function refillDhyana(m: DhyanaMeter, amountMs: number): DhyanaMeter {
  return { ...m, ms: Math.min(DHYANA.meterMaxMs, m.ms + amountMs) };
}

export function dhyanaFraction(m: DhyanaMeter): number {
  return m.ms / DHYANA.meterMaxMs;
}

export function worldTimeScale(m: DhyanaMeter): number {
  return m.active ? DHYANA.worldTimeScale : 1;
}
