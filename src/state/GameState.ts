/**
 * Shared run state (Dharma, Tapas, stats, settings, unlocks) plus an event bus
 * the HUD listens to. Lives outside any scene so it survives scene restarts.
 */
import Phaser from 'phaser';
import { DHARMA, TAPAS } from '../config/balance';
import {
  type Checkpoint,
  type RunStats,
  type Settings,
  emptyStats,
  loadSettings,
  saveSettings,
} from '../systems/Checkpoint';
import { type DharmaEvent, applyDharmaEvent, tapasMultiplier } from '../systems/Dharma';
import type { AstraId } from '../systems/Mantra';

export type HudEvent =
  | 'health' // (hp, max)
  | 'dharma' // (value, delta, reason)
  | 'tapas' // (value, max)
  | 'dhyana' // (fraction, active)
  | 'astra' // (selected, unlocked[])
  | 'prompt' // (text | null, options)
  | 'float' // (text, color, x, y)
  | 'objective' // (text | null)
  | 'boss' // (name|null, hp, max)
  | 'lakshmana' // (hp,max,mode)
  | 'companionMode'; // (mode)

class GameStateStore {
  readonly events = new Phaser.Events.EventEmitter();
  dharma = DHARMA.start;
  tapas = 0;
  stats: RunStats = emptyStats();
  unlockedAstras: AstraId[] = ['agneya'];
  selectedAstra: AstraId = 'agneya';
  settings: Settings = loadSettings();
  questDone = false;
  /** A spared rakshasa who may return as a friend later. */
  sparedCount = 0;
  checkpoint: Checkpoint | null = null;
  levelStartTime = 0;

  resetRun(): void {
    this.dharma = DHARMA.start;
    this.tapas = 0;
    this.stats = emptyStats();
    this.unlockedAstras = ['agneya'];
    this.selectedAstra = 'agneya';
    this.questDone = false;
    this.sparedCount = 0;
    this.checkpoint = null;
  }

  loadFromCheckpoint(cp: Checkpoint): void {
    this.dharma = cp.dharma;
    this.tapas = cp.tapas;
    this.stats = { ...cp.stats };
    this.unlockedAstras = [...cp.unlockedAstras];
    this.selectedAstra = this.unlockedAstras.includes(this.selectedAstra)
      ? this.selectedAstra
      : this.unlockedAstras[0];
    this.questDone = cp.questDone;
    this.checkpoint = cp;
  }

  toCheckpoint(scene: string, index: number): Checkpoint {
    return {
      scene,
      index,
      dharma: this.dharma,
      tapas: this.tapas,
      stats: { ...this.stats },
      unlockedAstras: [...this.unlockedAstras],
      questDone: this.questDone,
    };
  }

  applyDharma(event: DharmaEvent): { delta: number; reason: string } {
    const r = applyDharmaEvent(this.dharma, event);
    this.dharma = r.value;
    this.events.emit('dharma', r.value, r.delta, r.reason);
    return { delta: r.delta, reason: r.reason };
  }

  gainTapas(base: number): void {
    const amt = base * tapasMultiplier(this.dharma);
    this.tapas = Math.min(TAPAS.max, this.tapas + amt);
    this.events.emit('tapas', this.tapas, TAPAS.max);
  }

  spendTapas(amount: number): boolean {
    if (this.tapas < amount) return false;
    this.tapas -= amount;
    this.events.emit('tapas', this.tapas, TAPAS.max);
    return true;
  }

  canInvokeAstra(): boolean {
    return this.tapas >= TAPAS.astraCost;
  }

  unlockAstra(id: AstraId): void {
    if (!this.unlockedAstras.includes(id)) this.unlockedAstras.push(id);
    this.selectedAstra = id;
    this.events.emit('astra', this.selectedAstra, this.unlockedAstras);
  }

  cycleAstra(): void {
    const i = this.unlockedAstras.indexOf(this.selectedAstra);
    this.selectedAstra = this.unlockedAstras[(i + 1) % this.unlockedAstras.length];
    this.events.emit('astra', this.selectedAstra, this.unlockedAstras);
  }

  updateSettings(patch: Partial<Settings>): void {
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.settings);
    this.events.emit('settings', this.settings);
  }
}

export const GameState = new GameStateStore();
