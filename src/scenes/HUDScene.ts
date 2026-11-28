/**
 * HUD overlay. Runs in parallel with gameplay scenes and listens to GameState.events.
 */
import Phaser from 'phaser';
import { CSS, PALETTE as P } from '../art/palette';
import { RAMA, TAPAS } from '../config/balance';
import { GameState } from '../state/GameState';
import { dharmaBrightness } from '../systems/Dharma';
import { ASTRA_NAMES, type AstraId } from '../systems/Mantra';
import { drawFrame, textStyle } from '../ui/Ui';

export class HUDScene extends Phaser.Scene {
  private petals: Phaser.GameObjects.Image[] = [];
  private flame!: Phaser.GameObjects.Image;
  private flameGlow!: Phaser.GameObjects.Arc;
  private dharmaText!: Phaser.GameObjects.Text;
  private dhyanaBar!: Phaser.GameObjects.Graphics;
  private tapasBar!: Phaser.GameObjects.Graphics;
  private astraText!: Phaser.GameObjects.Text;
  private astraHint!: Phaser.GameObjects.Text;
  private promptFrame!: Phaser.GameObjects.Graphics;
  private promptText!: Phaser.GameObjects.Text;
  private promptTimer: Phaser.Time.TimerEvent | null = null;
  private objectiveText!: Phaser.GameObjects.Text;
  private bossFrame!: Phaser.GameObjects.Graphics;
  private bossBar!: Phaser.GameObjects.Graphics;
  private bossName!: Phaser.GameObjects.Text;
  private lakText!: Phaser.GameObjects.Text;
  private dhyanaFrac = 1;
  private dhyanaActive = false;
  private tapasVal = 0;
  private handlers: Array<[string, (...args: unknown[]) => void]> = [];

  constructor() {
    super('HUDScene');
  }

  create(): void {
    const cam = this.cameras.main;
    const W = cam.width;

    // Health lotus: 10 petals in an arc
    const bg = this.add.graphics();
    drawFrame(bg, 14, 14, 330, 92, { fillAlpha: 0.55, motif: true });
    for (let i = 0; i < 10; i++) {
      const petal = this.add.image(42 + i * 22, 44, 'petal').setScale(0.9);
      this.petals.push(petal);
    }
    this.add.text(42, 68, 'Rama', textStyle(14, CSS.ivory)).setOrigin(0, 0.5).setAlpha(0.8);

    // Dharma flame
    this.flameGlow = this.add.circle(300, 50, 24, P.saffron, 0.25);
    this.flame = this.add.image(300, 56, 'flame').setOrigin(0.5, 0.8);
    this.dharmaText = this.add.text(300, 88, 'Dharma 60', textStyle(13, CSS.gold)).setOrigin(0.5);
    this.tweens.add({ targets: this.flame, scaleX: 1.06, scaleY: 0.96, yoyo: true, repeat: -1, duration: 260, ease: 'Sine.easeInOut' });

    // Dhyana + Tapas meters
    this.add.text(42, 118, 'Dhyana', textStyle(13, CSS.ivory)).setOrigin(0, 0.5).setAlpha(0.8);
    this.dhyanaBar = this.add.graphics();
    this.add.text(42, 146, 'Tapas', textStyle(13, CSS.ivory)).setOrigin(0, 0.5).setAlpha(0.8);
    this.tapasBar = this.add.graphics();
    this.astraText = this.add.text(300, 146, ASTRA_NAMES[GameState.selectedAstra], textStyle(13, CSS.saffron)).setOrigin(0, 0.5);
    this.astraHint = this.add.text(290, 166, 'E to invoke · Tab to switch', textStyle(12, CSS.gold)).setOrigin(1, 0.5).setAlpha(0);
    this.lakText = this.add.text(42, 180, '', textStyle(13, CSS.leaf)).setOrigin(0, 0.5).setAlpha(0.9);

    // Prompt (bottom centre)
    this.promptFrame = this.add.graphics().setAlpha(0);
    this.promptText = this.add.text(W / 2, cam.height - 70, '', textStyle(20, CSS.ivory)).setOrigin(0.5).setAlpha(0);

    // Objective (top right)
    this.objectiveText = this.add.text(W - 24, 24, '', textStyle(17, CSS.gold, { align: 'right', wordWrap: { width: 380 } })).setOrigin(1, 0);

    // Boss bar (top centre)
    this.bossFrame = this.add.graphics().setVisible(false);
    this.bossBar = this.add.graphics().setVisible(false);
    this.bossName = this.add.text(W / 2, 26, '', textStyle(18, CSS.vermilion)).setOrigin(0.5).setVisible(false);

    this.redrawMeters();
    this.setHealth(RAMA.maxHealth, RAMA.maxHealth);
    this.setDharma(GameState.dharma);
    this.tapasVal = GameState.tapas;
    this.redrawMeters();

    const on = (ev: string, fn: (...args: unknown[]) => void) => {
      GameState.events.on(ev, fn);
      this.handlers.push([ev, fn]);
    };
    on('health', (hp, max) => this.setHealth(hp as number, max as number));
    on('dharma', (v, d, reason) => this.onDharma(v as number, d as number, reason as string));
    on('tapas', (v) => {
      this.tapasVal = v as number;
      this.redrawMeters();
    });
    on('dhyana', (frac, active) => {
      this.dhyanaFrac = frac as number;
      this.dhyanaActive = active as boolean;
      this.redrawMeters();
    });
    on('astra', (sel) => this.astraText.setText(ASTRA_NAMES[sel as AstraId]));
    on('prompt', (text, ms) => this.showPrompt(text as string | null, ms as number | undefined));
    on('objective', (text) => this.objectiveText.setText((text as string | null) ?? ''));
    on('boss', (name, hp, max) => this.setBoss(name as string | null, hp as number, max as number));
    on('lakshmana', (text) => this.lakText.setText((text as string) ?? ''));

    this.events.once('shutdown', () => {
      for (const [ev, fn] of this.handlers) GameState.events.off(ev, fn);
      this.handlers = [];
    });
  }

  private setHealth(hp: number, max: number): void {
    const frac = Phaser.Math.Clamp(hp / max, 0, 1);
    this.petals.forEach((p, i) => {
      const threshold = (i + 1) / this.petals.length;
      const on = frac >= threshold - 0.0001;
      const partial = !on && frac > i / this.petals.length;
      p.setAlpha(on ? 1 : partial ? 0.55 : 0.18);
      p.setTint(on || partial ? 0xffffff : 0x777777);
    });
  }

  private setDharma(v: number): void {
    const b = dharmaBrightness(v);
    this.flame.setAlpha(0.45 + 0.55 * b).setScale(0.7 + 0.6 * b);
    this.flameGlow.setAlpha(0.08 + 0.35 * b).setRadius(14 + 22 * b);
    const tint = v >= 75 ? 0xffffff : v < 40 ? 0x9a7a9a : 0xe8d8c0;
    this.flame.setTint(tint);
    this.dharmaText.setText(`Dharma ${Math.round(v)}`);
  }

  private onDharma(v: number, delta: number, reason: string): void {
    this.setDharma(v);
    if (delta === 0) return;
    const sign = delta > 0 ? '+' : '−';
    const color = delta > 0 ? CSS.gold : CSS.vermilion;
    const t = this.add.text(300, 100, `${sign}${Math.abs(delta)} Dharma — ${reason}`, textStyle(16, color)).setOrigin(0.5, 0);
    this.tweens.add({ targets: t, y: 150, alpha: 0, duration: 2400, ease: 'Sine.easeOut', onComplete: () => t.destroy() });
    this.tweens.add({ targets: this.flameGlow, scale: 1.6, yoyo: true, duration: 200 });
  }

  private redrawMeters(): void {
    const w = 190;
    const x = 100;
    this.dhyanaBar.clear();
    this.dhyanaBar.fillStyle(P.night, 0.6);
    this.dhyanaBar.fillRoundedRect(x, 112, w, 12, 5);
    this.dhyanaBar.fillStyle(this.dhyanaActive ? P.gold : P.teal, 1);
    this.dhyanaBar.fillRoundedRect(x, 112, Math.max(6, w * this.dhyanaFrac), 12, 5);
    this.dhyanaBar.lineStyle(1, P.gold, 0.8);
    this.dhyanaBar.strokeRoundedRect(x, 112, w, 12, 5);

    const tf = Phaser.Math.Clamp(this.tapasVal / TAPAS.max, 0, 1);
    this.tapasBar.clear();
    this.tapasBar.fillStyle(P.night, 0.6);
    this.tapasBar.fillRoundedRect(x, 140, w, 12, 5);
    this.tapasBar.fillStyle(tf >= 1 ? P.gold : P.saffron, 1);
    this.tapasBar.fillRoundedRect(x, 140, Math.max(6, w * tf), 12, 5);
    this.tapasBar.lineStyle(1, P.gold, 0.8);
    this.tapasBar.strokeRoundedRect(x, 140, w, 12, 5);
    this.astraHint.setAlpha(tf >= 1 ? 1 : 0);
  }

  private showPrompt(text: string | null, ms?: number): void {
    this.promptTimer?.remove(false);
    this.promptTimer = null;
    if (!text) {
      this.tweens.add({ targets: [this.promptFrame, this.promptText], alpha: 0, duration: 200 });
      return;
    }
    this.promptText.setText(text);
    const w = this.promptText.width + 60;
    const h = 56;
    const cam = this.cameras.main;
    this.promptFrame.clear();
    drawFrame(this.promptFrame, cam.width / 2 - w / 2, cam.height - 70 - h / 2, w, h, { fillAlpha: 0.75, motif: false });
    this.promptFrame.setAlpha(0);
    this.promptText.setAlpha(0);
    this.tweens.add({ targets: [this.promptFrame, this.promptText], alpha: 1, duration: 200 });
    if (ms && ms > 0) {
      this.promptTimer = this.time.delayedCall(ms, () => this.showPrompt(null));
    }
  }

  private setBoss(name: string | null, hp: number, max: number): void {
    const show = !!name;
    this.bossFrame.setVisible(show);
    this.bossBar.setVisible(show);
    this.bossName.setVisible(show);
    if (!show) return;
    const cam = this.cameras.main;
    const w = 520;
    const x = cam.width / 2 - w / 2;
    this.bossName.setText(name!);
    this.bossFrame.clear();
    this.bossFrame.fillStyle(P.night, 0.6);
    this.bossFrame.fillRoundedRect(x, 44, w, 16, 6);
    this.bossFrame.lineStyle(2, P.gold);
    this.bossFrame.strokeRoundedRect(x, 44, w, 16, 6);
    this.bossBar.clear();
    this.bossBar.fillStyle(P.vermilion);
    this.bossBar.fillRoundedRect(x + 2, 46, Math.max(0, (w - 4) * Phaser.Math.Clamp(hp / max, 0, 1)), 12, 5);
  }
}
