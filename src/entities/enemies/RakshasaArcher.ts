import { ENEMY } from '../../config/balance';
import type { BaseLevelScene } from '../../scenes/BaseLevelScene';
import { Enemy } from './Enemy';

/** Ranged demon: keeps distance and shoots dark arrows at Rama. */
export class RakshasaArcher extends Enemy {
  private cfg = ENEMY.archer;
  private fireAt = 0;
  private aiming = false;
  /** Stationary archers (on high branches) don't reposition. */
  stationary = false;

  constructor(level: BaseLevelScene, x: number, y: number) {
    super(level, x, y, 'archer', ENEMY.archer.health);
    this.surrenderChance = ENEMY.archer.surrenderChance;
    this.tapasReward = ENEMY.archer.tapas;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(30, 78).setOffset(21, 14);
    this.weakPoint = { dx: 3, dy: -80, r: 11 };
    this.fireAt = level.worldNow + 1200;
  }

  protected updateAI(_worldDt: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const now = this.level.worldNow;
    const rama = this.level.rama;
    const dx = rama.x - this.x;
    const dist = Math.abs(dx);

    if (dist > this.cfg.aggroRange) {
      this.state = 'idle';
      body.setVelocityX(0);
      this.playAnim('idle');
      return;
    }
    this.state = 'chase';
    this.face(dx);

    if (!this.stationary) {
      if (dist < this.cfg.preferredRange * 0.6) {
        body.setVelocityX(-Math.sign(dx) * 70);
        this.playAnim('run');
      } else if (dist > this.cfg.preferredRange * 1.3) {
        body.setVelocityX(Math.sign(dx) * 70);
        this.playAnim('run');
      } else {
        body.setVelocityX(0);
        if (!this.aiming) this.playAnim('idle');
      }
    } else {
      body.setVelocityX(0);
    }

    if (now >= this.fireAt - 350 && !this.aiming) {
      this.aiming = true;
      this.anims.stop();
      this.setTexture('archer_draw');
    }
    if (now >= this.fireAt) {
      this.aiming = false;
      this.fireAt = now + this.cfg.fireCooldownMs + Math.random() * 500;
      // Lead the shot slightly toward where Rama is heading.
      const tx = rama.x + (rama.body as Phaser.Physics.Arcade.Body).velocity.x * 0.25;
      const ty = rama.y - 40;
      const angle = Math.atan2(ty - (this.y - 60), tx - this.x);
      this.level.fireEnemyArrow(this.x + this.facing * 20, this.y - 60, angle, this.cfg.arrowSpeed, this.cfg.damage);
      this.playAnim('idle');
    }
  }
}
