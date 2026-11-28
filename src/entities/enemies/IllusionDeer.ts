/**
 * The golden deer. `real` deer runs ahead of Rama along a waypoint path,
 * leaving golden footprints; fake deer stand still and burst into smoke
 * when approached or shot.
 */
import Phaser from 'phaser';
import { LEVEL } from '../../config/balance';
import { PALETTE as P } from '../../art/palette';
import type { BaseLevelScene } from '../../scenes/BaseLevelScene';
import { LINES } from '../../data/dialogue';
import { Synth } from '../../audio/synth';

export class IllusionDeer extends Phaser.GameObjects.Sprite {
  level: BaseLevelScene;
  real: boolean;
  private path: Array<{ x: number; y: number }> = [];
  private pathIndex = 0;
  private lastPrintX: number;
  private sparkleT = 0;
  finished = false;
  gone = false;

  constructor(level: BaseLevelScene, x: number, y: number, real: boolean) {
    super(level, x, y, 'deer_gold0');
    this.level = level;
    this.real = real;
    level.add.existing(this);
    this.setOrigin(0.5, 1).setDepth(16);
    this.lastPrintX = x;
    this.play('deer_gold_run');
    if (!real) {
      this.anims.stop();
      this.setTexture('deer_gold0');
      this.setAlpha(0.92);
    }
  }

  setPath(points: Array<{ x: number; y: number }>): void {
    this.path = points;
    this.pathIndex = 0;
  }

  updateDeer(worldDt: number): void {
    if (this.gone) return;
    const rama = this.level.rama;
    this.sparkleT += worldDt;
    if (this.sparkleT > 140) {
      this.sparkleT = 0;
      this.level.sparkle(this.x + Phaser.Math.Between(-30, 30), this.y - Phaser.Math.Between(10, 60), P.gold);
    }

    if (!this.real) {
      const d = Phaser.Math.Distance.Between(rama.x, rama.y, this.x, this.y);
      if (d < 150) this.dispel(true);
      return;
    }

    if (this.pathIndex >= this.path.length) {
      this.finished = true;
      this.anims.stop();
      this.setTexture('deer_gold0');
      this.setFlipX(rama.x > this.x);
      return;
    }
    const target = this.path[this.pathIndex];
    const lead = this.x - rama.x;
    // Wait for Rama if too far ahead.
    if (lead > LEVEL.deerChase.deerLeadDistance) {
      this.anims.stop();
      this.setTexture('deer_gold0');
      this.setFlipX(true);
      return;
    }
    this.play('deer_gold_run', true);
    this.setFlipX(false);
    const speed = LEVEL.deerChase.deerSpeed * (lead < 160 ? 1.5 : 1);
    const step = (speed * worldDt) / 1000;
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= step) {
      this.setPosition(target.x, target.y);
      this.pathIndex++;
    } else {
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
    }
    if (this.x - this.lastPrintX > 44) {
      this.lastPrintX = this.x;
      this.level.footprint(this.x - 20, this.y - 2);
    }
  }

  /** Fake deer vanish into smoke. Returns true if it was an illusion. */
  dispel(byProximity = false): boolean {
    if (this.real || this.gone) return false;
    this.gone = true;
    Synth.smoke();
    this.level.smokeBurst(this.x, this.y - 30, 1.4, P.dusk);
    this.level.floatText(this.x, this.y - 90, 'an illusion', P.dusk);
    if (byProximity) this.level.say(this.level.rama, LINES.rama.illusion, 1500);
    this.destroy();
    return true;
  }

  /** Arrow hit: fake deer vanish; the real one is unharmed (and this costs no Dharma: it is no animal). */
  onShot(): void {
    if (!this.real) this.dispel(false);
    else this.level.floatText(this.x, this.y - 90, 'it does not bleed…', P.gold);
  }
}
