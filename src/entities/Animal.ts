/**
 * Forest animals (deer, peacocks, birds) wander the levels. Harming one costs
 * Dharma; the animal flees rather than dying.
 */
import Phaser from 'phaser';
import type { BaseLevelScene } from '../scenes/BaseLevelScene';

export type AnimalKind = 'deer' | 'peacock' | 'bird';

export class Animal extends Phaser.Physics.Arcade.Sprite {
  level: BaseLevelScene;
  kind: AnimalKind;
  harmed = false;
  private homeX: number;
  private wanderUntil = 0;
  private dir = 1;
  private baseY: number;

  constructor(level: BaseLevelScene, x: number, y: number, kind: AnimalKind) {
    super(level, x, y, kind === 'deer' ? 'deer_brown0' : kind === 'peacock' ? 'peacock0' : 'bird0');
    this.level = level;
    this.kind = kind;
    this.homeX = x;
    this.baseY = y;
    level.add.existing(this);
    level.physics.add.existing(this);
    this.setOrigin(0.5, 1).setDepth(14);
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (kind === 'bird') {
      body.setAllowGravity(false);
      body.setSize(20, 16).setOffset(6, 8);
      this.play('bird_fly');
    } else if (kind === 'deer') {
      body.setSize(60, 50).setOffset(26, 32);
      this.play('deer_brown_run');
      this.anims.pause();
    } else {
      body.setSize(40, 40).setOffset(28, 30);
      this.play('peacock_idle');
    }
    body.setCollideWorldBounds(true);
  }

  updateAnimal(worldDt: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const now = this.level.time.now;
    if (this.harmed) {
      // flee fast then vanish off screen
      if (this.kind === 'bird') {
        body.setVelocity(this.dir * 320, -160);
      } else {
        body.setVelocityX(this.dir * 330);
        if (this.kind === 'deer') this.anims.resume();
      }
      this.setFlipX(this.dir > 0);
      if (Math.abs(this.x - this.level.rama.x) > 900) this.destroy();
      return;
    }
    if (this.kind === 'bird') {
      this.y = this.baseY + Math.sin(now / 600 + this.homeX) * 14;
      const dx = this.homeX - this.x;
      if (Math.abs(dx) > 160) this.dir = Math.sign(dx);
      body.setVelocityX(this.dir * 60);
      this.setFlipX(this.dir > 0);
      // birds startle when Rama runs underneath
      if (Math.abs(this.level.rama.x - this.x) < 60 && Math.abs(this.level.rama.y - this.y) < 120 && now > this.wanderUntil) {
        this.wanderUntil = now + 3000;
        body.setVelocityY(-80);
        this.level.time.delayedCall(600, () => this.active && body.setVelocityY(0));
      }
      return;
    }
    if (now > this.wanderUntil) {
      this.wanderUntil = now + Phaser.Math.Between(1200, 3200);
      const r = Math.random();
      if (r < 0.5 || Math.abs(this.x - this.homeX) > 140) {
        this.dir = this.x > this.homeX ? -1 : 1;
        body.setVelocityX(this.dir * (this.kind === 'deer' ? 60 : 35));
        if (this.kind === 'deer') this.anims.resume();
      } else {
        body.setVelocityX(0);
        if (this.kind === 'deer') this.anims.pause();
      }
    }
    if (body.velocity.x !== 0) this.setFlipX(body.velocity.x > 0);
    // Startle away from Rama
    if (Math.abs(this.level.rama.x - this.x) < 90 && this.kind !== 'peacock') {
      this.dir = this.level.rama.x > this.x ? -1 : 1;
      body.setVelocityX(this.dir * 140);
      this.wanderUntil = now + 800;
    }
    void worldDt;
  }

  /** Struck by Rama. */
  harm(fromX: number): void {
    if (this.harmed) return;
    this.harmed = true;
    this.dir = this.x > fromX ? 1 : -1;
    this.level.onAnimalHarmed(this);
  }
}
