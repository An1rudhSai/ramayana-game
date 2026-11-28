/**
 * Lakshmana: AI companion. Follows ~120 px behind Rama, jumps gaps, shoots
 * his own bow at half damage, never fires on a surrendering enemy, kneels for
 * 5 s at 0 HP instead of dying, and teleports behind Rama if stuck off-screen.
 */
import Phaser from 'phaser';
import { ARCHERY, LAKSHMANA } from '../config/balance';
import type { BaseLevelScene } from '../scenes/BaseLevelScene';
import { LINES } from '../data/dialogue';
import { Synth } from '../audio/synth';
import { GameState } from '../state/GameState';

export type CompanionMode = 'follow' | 'hold';

export class Lakshmana extends Phaser.Physics.Arcade.Sprite {
  level: BaseLevelScene;
  mode: CompanionMode = 'follow';
  hp = LAKSHMANA.maxHealth;
  kneelingUntil = 0;
  private holdX = 0;
  private lastShotAt = 0;
  private offscreenSince: number | null = null;
  private hurtInvulnUntil = 0;
  private drawingUntil = 0;

  constructor(level: BaseLevelScene, x: number, y: number) {
    super(level, x, y, 'lak_idle0');
    this.level = level;
    level.add.existing(this);
    level.physics.add.existing(this);
    this.setOrigin(0.5, 1).setDepth(19);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(26, 70).setOffset(19, 12);
    body.setCollideWorldBounds(true);
    this.play('lak_idle');
  }

  get kneeling(): boolean {
    return this.level.worldNow < this.kneelingUntil;
  }

  toggleMode(): void {
    this.mode = this.mode === 'follow' ? 'hold' : 'follow';
    this.holdX = this.x;
    this.level.say(this, this.mode === 'hold' ? LINES.lakshmana.hold : LINES.lakshmana.follow, 1600);
    GameState.events.emit('lakshmana', `Lakshmana: ${this.mode === 'hold' ? 'holding position' : 'following'}`);
  }

  takeDamage(dmg: number, fromX: number): void {
    if (this.kneeling || this.level.worldNow < this.hurtInvulnUntil) return;
    this.hurtInvulnUntil = this.level.worldNow + 600;
    this.hp = Math.max(0, this.hp - dmg);
    this.setTintFill(0xffffff);
    this.level.time.delayedCall(80, () => this.clearTint());
    const dir = this.x < fromX ? -1 : 1;
    (this.body as Phaser.Physics.Arcade.Body).setVelocityX(dir * 140);
    if (this.hp <= 0) {
      this.kneelingUntil = this.level.worldNow + LAKSHMANA.kneelMs;
      this.level.say(this, LINES.lakshmana.kneel, 1800);
      this.anims.stop();
      this.setTexture('lak_kneel');
      this.level.time.delayedCall(LAKSHMANA.kneelMs, () => {
        if (!this.active) return;
        this.hp = Math.round(LAKSHMANA.maxHealth * 0.6);
        this.level.say(this, LINES.lakshmana.rise, 1600);
      });
    }
  }

  updateLak(worldDt: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const rama = this.level.rama;
    const now = this.level.worldNow;
    void worldDt;

    if (this.kneeling) {
      body.setVelocityX(0);
      return;
    }

    // Stuck / off-screen rescue
    const cam = this.level.cameras.main.worldView;
    const offscreen = this.x < cam.x - LAKSHMANA.offscreenMargin || this.x > cam.right + LAKSHMANA.offscreenMargin || this.y > this.level.groundY + 40;
    if (offscreen && this.mode === 'follow') {
      if (this.offscreenSince === null) this.offscreenSince = now;
      else if (now - this.offscreenSince > LAKSHMANA.stuckTeleportMs) {
        this.setPosition(rama.x - rama.facing * 60, rama.y - 4);
        body.setVelocity(0, 0);
        this.offscreenSince = null;
        this.level.smokeBurst(this.x, this.y - 40, 0.6, 0xffffff);
      }
    } else this.offscreenSince = null;

    // Movement
    let targetX = this.mode === 'hold' ? this.holdX : rama.x - rama.facing * LAKSHMANA.followDistance;
    if (this.mode === 'follow' && Math.abs(rama.x - this.x) > LAKSHMANA.followDistance * 2.2) targetX = rama.x - rama.facing * 60;
    const dx = targetX - this.x;
    const shooting = now < this.drawingUntil;
    if (Math.abs(dx) > 24 && !shooting) {
      body.setVelocityX(Math.sign(dx) * LAKSHMANA.speed);
      this.setFlipX(dx < 0);
      this.play('lak_run', true);
      // Jump if blocked or Rama is above and near
      if (body.blocked.down) {
        if (body.blocked.left || body.blocked.right) body.setVelocityY(-LAKSHMANA.jumpVelocity);
        else if (this.mode === 'follow' && rama.y < this.y - 50 && Math.abs(rama.x - this.x) < 220) body.setVelocityY(-LAKSHMANA.jumpVelocity);
        else if (this.gapAhead(Math.sign(dx))) body.setVelocityY(-LAKSHMANA.jumpVelocity);
      }
    } else {
      body.setVelocityX(0);
      if (!shooting) this.play('lak_idle', true);
    }

    // Shooting
    const target = this.level.nearestHostile(this.x, this.y, LAKSHMANA.range);
    if (target && now - this.lastShotAt > LAKSHMANA.fireCooldownMs) {
      this.lastShotAt = now;
      this.drawingUntil = now + 320;
      this.setFlipX(target.x < this.x);
      this.anims.stop();
      this.setTexture('lak_draw');
      this.level.time.delayedCall(300, () => {
        if (!this.active || this.kneeling || !target.active || target.yielding) return;
        const sx = this.x + (this.flipX ? -10 : 10);
        const sy = this.y - 44;
        const angle = Math.atan2(target.y - 50 - sy, target.x - sx) - 0.04;
        const dmg = Math.round((ARCHERY.baseDamage + ARCHERY.drawDamage) * LAKSHMANA.damageFraction);
        this.level.fireFriendlyArrow('lakshmana', sx, sy, angle, LAKSHMANA.arrowSpeed, dmg, false);
        Synth.whoosh(0.5);
      });
    }
  }

  private gapAhead(dir: number): boolean {
    const probeX = this.x + dir * 48;
    const probeY = this.y + 8;
    const bodies = this.level.physics.overlapRect(probeX - 4, probeY, 8, 24, true, true);
    return bodies.length === 0;
  }
}
