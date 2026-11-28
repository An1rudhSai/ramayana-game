import Phaser from 'phaser';
import { ENEMY } from '../../config/balance';
import type { BaseLevelScene } from '../../scenes/BaseLevelScene';
import { Enemy } from './Enemy';

/** Base melee demon: chases, winds up, swings a club. */
export class Rakshasa extends Enemy {
  protected cfg = ENEMY.rakshasa;
  private attackCooldownUntil = 0;
  private windupUntil = 0;
  private swinging = false;
  /** Optional guard target (e.g. attack the sages rather than Rama). */
  target: Phaser.GameObjects.Components.Transform | null = null;
  /** Patrol bounds when idle. */
  homeX: number;
  /** Encounter enemies hunt their target from any distance. */
  alwaysAggro = false;

  constructor(level: BaseLevelScene, x: number, y: number, prefix = 'rak', hp = ENEMY.rakshasa.health) {
    super(level, x, y, prefix, hp);
    this.homeX = x;
    this.surrenderChance = ENEMY.rakshasa.surrenderChance;
    this.tapasReward = ENEMY.rakshasa.tapas;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(34, 84).setOffset(23, 14);
    this.weakPoint = { dx: 4, dy: -86, r: 12 };
  }

  protected pickTarget(): Phaser.GameObjects.Components.Transform {
    const rama = this.level.rama;
    if (this.target && (this.target as Phaser.GameObjects.Sprite).active) {
      // Prefer the guarded NPC unless Rama is much closer.
      const dT = Math.abs(this.target.x - this.x);
      const dR = Math.abs(rama.x - this.x);
      if (dR < dT * 0.5 && dR < 160) return rama;
      return this.target;
    }
    return rama;
  }

  protected updateAI(_worldDt: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const now = this.level.worldNow;
    const target = this.pickTarget();
    const dx = target.x - this.x;
    const dist = Math.abs(dx);
    const dy = Math.abs(target.y - this.y);

    if (this.swinging) {
      if (now > this.windupUntil) {
        this.swinging = false;
        this.attackCooldownUntil = now + this.cfg.attackCooldownMs;
        this.state = 'chase';
        this.playAnim('idle');
      }
      return;
    }

    if (this.state === 'attack') {
      body.setVelocityX(0);
      if (now > this.windupUntil) {
        // swing
        this.swinging = true;
        this.windupUntil = now + 220;
        this.setTexture(`${this.prefix}_attack1`);
        const hitX = this.x + this.facing * this.cfg.attackRange * 0.6;
        this.level.enemyMeleeHit(this, hitX, this.y - 40, this.cfg.attackRange * 0.7, this.cfg.damage);
      }
      return;
    }

    if (this.alwaysAggro || (dist < this.cfg.aggroRange && dy < 220)) {
      this.state = 'chase';
      this.face(dx);
      if (dist > this.cfg.attackRange * 0.8) {
        body.setVelocityX(Math.sign(dx) * this.cfg.speed);
        this.playAnim('run');
        // hop small obstacles / up to platforms
        if ((body.blocked.left || body.blocked.right) && body.blocked.down) body.setVelocityY(-420);
        if (target.y < this.y - 60 && body.blocked.down && dist < 160) body.setVelocityY(-520);
      } else {
        body.setVelocityX(0);
        if (now >= this.attackCooldownUntil) {
          this.state = 'attack';
          this.windupUntil = now + this.cfg.windupMs;
          this.anims.stop();
          this.setTexture(`${this.prefix}_attack0`);
        } else {
          this.playAnim('idle');
        }
      }
    } else {
      this.state = 'idle';
      // Patrol gently around home
      const toHome = this.homeX - this.x;
      if (Math.abs(toHome) > 40) {
        body.setVelocityX(Math.sign(toHome) * this.cfg.speed * 0.5);
        this.face(toHome);
        this.playAnim('run');
      } else {
        body.setVelocityX(0);
        this.playAnim('idle');
      }
    }
  }
}
