/**
 * Combat maths — pure logic, no Phaser imports.
 */
import { ARCHERY, ASSIST, ENEMY, SWORD } from '../config/balance';

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/** Draw level 0..1 after holding for `heldMs`. */
export function drawLevel(heldMs: number): number {
  return clamp01(heldMs / ARCHERY.drawTimeMs);
}

/** Perfect release: released within the window right as the draw reaches full. */
export function isPerfectRelease(heldMs: number): boolean {
  return heldMs >= ARCHERY.drawTimeMs && heldMs <= ARCHERY.drawTimeMs + ARCHERY.perfectWindowMs;
}

export interface ArrowShot {
  damage: number;
  speed: number;
  perfect: boolean;
  pierce: number; // enemies it may pass through
}

export function arrowShot(heldMs: number): ArrowShot {
  const level = drawLevel(heldMs);
  const perfect = isPerfectRelease(heldMs);
  let damage = ARCHERY.baseDamage + ARCHERY.drawDamage * level;
  if (perfect) damage *= ARCHERY.perfectDamageMultiplier;
  const speed = ARCHERY.minSpeed + (ARCHERY.maxSpeed - ARCHERY.minSpeed) * level;
  return { damage: Math.round(damage), speed, perfect, pierce: perfect ? 1 : 0 };
}

export function applyWeakPoint(damage: number, hitWeakPoint: boolean): number {
  return hitWeakPoint ? Math.round(damage * ARCHERY.weakPointMultiplier) : damage;
}

export function swordDamage(comboIndex: number): number {
  const i = Math.max(0, Math.min(SWORD.comboDamage.length - 1, comboIndex));
  return SWORD.comboDamage[i];
}

export function nextComboIndex(current: number, sinceLastMs: number): number {
  if (sinceLastMs > SWORD.comboWindowMs) return 0;
  return (current + 1) % SWORD.comboDamage.length;
}

/** Damage Rama takes after assist mode. */
export function damageTaken(raw: number, assistMode: boolean): number {
  return Math.max(1, Math.round(assistMode ? raw * ASSIST.damageTakenMultiplier : raw));
}

/** Whether an enemy brought below the surrender threshold decides to yield. */
export function shouldSurrender(health: number, maxHealth: number, chance: number, roll: number): boolean {
  if (health <= 0) return false;
  if (health > maxHealth * ENEMY.surrender.healthFraction) return false;
  return roll < chance;
}

export interface HitResult {
  health: number;
  dead: boolean;
  crossedSurrenderThreshold: boolean;
}

export function applyHit(health: number, maxHealth: number, damage: number): HitResult {
  const threshold = maxHealth * ENEMY.surrender.healthFraction;
  const next = Math.max(0, health - damage);
  return {
    health: next,
    dead: next <= 0,
    crossedSurrenderThreshold: health > threshold && next <= threshold && next > 0,
  };
}

/** Astra power scales with mantra quality: 0 → fizzle, 1 → full. */
export function astraDamage(baseDamage: number, quality: number): number {
  return Math.round(baseDamage * (0.35 + 0.65 * clamp01(quality)));
}
