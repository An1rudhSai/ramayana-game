/**
 * Base enemy: health, flash/hit-stop hooks, weak-point glow, surrender/spare
 * flow, death-into-smoke. Subclasses implement updateAI().
 */
import Phaser from 'phaser';
import { ENEMY, JUICE } from '../../config/balance';
import { PALETTE as P } from '../../art/palette';
import { applyHit, applyWeakPoint, shouldSurrender } from '../../systems/Combat';
import type { BaseLevelScene } from '../../scenes/BaseLevelScene';
import { Synth } from '../../audio/synth';

export type EnemyState = 'idle' | 'chase' | 'attack' | 'hurt' | 'surrender' | 'flee' | 'dead' | 'stunned';

export interface HitSource {
  x: number;
  y: number;
  /** World point where the hit landed, used for weak-point check. */
  hitX?: number;
  hitY?: number;
  kind: 'arrow' | 'sword' | 'astra';
  perfect?: boolean;
}

export interface HitOutcome {
  applied: boolean;
  damage: number;
  weakPoint: boolean;
  killed: boolean;
}

export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  level: BaseLevelScene;
  hp: number;
  maxHp: number;
  state: EnemyState = 'idle';
  prefix: string;
  tapasReward = 6;
  surrenderChance = 0.5;
  /** Illusions only take damage during Dhyana or when dispelled. */
  illusion = false;
  dispelledUntil = 0;
  weakPoint = { dx: 0, dy: -70, r: 12 };
  /** Bosses expose the weak point only during wind-ups. */
  weakPointActive = true;
  weakGlow: Phaser.GameObjects.Arc;
  protected stateUntil = 0;
  protected hurtUntil = 0;
  protected hasSurrenderedOnce = false;
  protected facing: 1 | -1 = -1;
  private surrenderPromptShown = false;
  private flashTimer: Phaser.Time.TimerEvent | null = null;

  constructor(level: BaseLevelScene, x: number, y: number, prefix: string, hp: number) {
    super(level, x, y, `${prefix}_idle0`);
    this.level = level;
    this.prefix = prefix;
    this.hp = hp;
    this.maxHp = hp;
    level.add.existing(this);
    level.physics.add.existing(this);
    this.setOrigin(0.5, 1).setDepth(18);
    this.setCollideWorldBounds(true);
    this.weakGlow = level.add.circle(x, y - 70, 12, P.gold, 0.18).setDepth(17);
    this.weakGlow.setStrokeStyle(1, P.gold, 0.35);
    level.tweens.add({ targets: this.weakGlow, alpha: 0.35, scale: 1.2, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.easeInOut' });
    this.playAnim('idle');
  }

  get alive(): boolean {
    return this.state !== 'dead' && this.active;
  }

  get yielding(): boolean {
    return this.state === 'surrender' || this.state === 'flee';
  }

  get canBeDamaged(): boolean {
    if (!this.illusion) return true;
    return this.level.dhyanaActive || this.level.worldNow < this.dispelledUntil;
  }

  protected playAnim(name: string, force = false): void {
    const key = `${this.prefix}_${name}`;
    if (this.scene.anims.exists(key)) this.play(key, !force);
    else this.setTexture(`${this.prefix}_${name}0`);
  }

  protected face(dir: number): void {
    if (dir === 0) return;
    this.facing = dir > 0 ? 1 : -1;
    this.setFlipX(this.facing > 0);
  }

  /** Weak point in world coordinates. */
  weakPointWorld(): { x: number; y: number; r: number } {
    return { x: this.x + this.weakPoint.dx * (this.flipX ? -1 : 1), y: this.y + this.weakPoint.dy, r: this.weakPoint.r };
  }

  takeHit(rawDamage: number, src: HitSource): HitOutcome {
    const none: HitOutcome = { applied: false, damage: 0, weakPoint: false, killed: false };
    if (!this.alive) return none;
    if (!this.canBeDamaged) {
      this.level.floatText(this.x, this.y - 90, 'illusion', P.dusk);
      this.setAlpha(0.3);
      this.scene.time.delayedCall(120, () => this.setAlpha(0.8));
      return none;
    }
    const wp = this.weakPointWorld();
    const hitX = src.hitX ?? src.x;
    const hitY = src.hitY ?? src.y;
    const weak = this.weakPointActive && src.kind === 'arrow' && Phaser.Math.Distance.Between(hitX, hitY, wp.x, wp.y) <= wp.r + 10;
    const damage = applyWeakPoint(rawDamage, weak);
    const wasYielding = this.yielding;
    const result = applyHit(this.hp, this.maxHp, damage);
    this.hp = result.health;

    // Juice
    this.setTintFill(0xffffff);
    this.flashTimer?.remove(false);
    this.flashTimer = this.scene.time.delayedCall(JUICE.flashMs, () => this.clearTint());
    const dir = this.x < src.x ? -1 : 1;
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.state !== 'surrender') body.setVelocityX(dir * (src.kind === 'sword' ? 220 : 120));
    this.level.showDamageNumber(this.x, this.y - 100, damage, weak ? P.gold : src.perfect ? P.saffron : P.ivory, weak);
    Synth.thud(weak || !!src.perfect);

    if (wasYielding) {
      this.level.onYieldingEnemyAttacked(this);
    }

    if (result.dead) {
      this.die();
      return { applied: true, damage, weakPoint: weak, killed: true };
    }

    if (!wasYielding) {
      if (
        !this.hasSurrenderedOnce &&
        result.crossedSurrenderThreshold &&
        shouldSurrender(this.hp, this.maxHp, this.surrenderChance, Math.random())
      ) {
        this.surrender();
      } else if (this.state !== 'stunned') {
        this.state = 'hurt';
        this.hurtUntil = this.level.worldNow + 260;
        this.anims.stop();
        this.setTexture(`${this.prefix}_hurt`);
      }
    }
    return { applied: true, damage, weakPoint: weak, killed: false };
  }

  surrender(): void {
    this.hasSurrenderedOnce = true;
    this.state = 'surrender';
    this.stateUntil = this.level.worldNow + ENEMY.surrender.promptMs;
    this.anims.stop();
    this.setTexture(`${this.prefix}_kneel`);
    (this.body as Phaser.Physics.Arcade.Body).setVelocityX(0);
    this.weakGlow.setVisible(false);
    // Drop weapon
    const club = this.scene.add.image(this.x + this.facing * 20, this.y - 40, 'pixel').setTint(P.earthDark).setDisplaySize(6, 28).setDepth(17);
    this.scene.tweens.add({ targets: club, y: this.y - 4, angle: 80, duration: 300, ease: 'Bounce.easeOut' });
    this.scene.tweens.add({ targets: club, alpha: 0, delay: 2500, duration: 600, onComplete: () => club.destroy() });
    this.surrenderPromptShown = true;
    this.level.onEnemySurrender(this);
  }

  /** Player chose mercy. */
  spare(): void {
    if (this.state !== 'surrender') return;
    this.state = 'flee';
    this.stateUntil = this.level.worldNow + 4000;
    this.level.onEnemySpared(this);
    this.playAnim('run');
    this.scene.tweens.add({ targets: this, alpha: 0, delay: 1800, duration: 900, onComplete: () => this.vanish() });
  }

  /** 3 s passed without mercy: gets back up and fights on. */
  protected riseFromSurrender(): void {
    this.state = 'chase';
    this.weakGlow.setVisible(true);
    this.level.onSurrenderExpired(this);
    this.surrenderPromptShown = false;
  }

  stun(ms: number): void {
    if (!this.alive || this.yielding) return;
    this.state = 'stunned';
    this.stateUntil = this.level.worldNow + ms;
    (this.body as Phaser.Physics.Arcade.Body).setVelocityX(0);
    this.anims.stop();
    this.setTexture(`${this.prefix}_hurt`);
  }

  knockback(fromX: number, force: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const dir = this.x < fromX ? -1 : 1;
    body.setVelocity(dir * force, -force * 0.4);
  }

  die(): void {
    if (this.state === 'dead') return;
    this.state = 'dead';
    this.level.onEnemyKilled(this);
    Synth.smoke();
    this.level.smokeBurst(this.x, this.y - 40, 1.2, P.smoke);
    (this.body as Phaser.Physics.Arcade.Body).enable = false;
    this.weakGlow.destroy();
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleY: 0.6,
      y: this.y + 10,
      duration: ENEMY.deathSmokeMs,
      onComplete: () => this.destroy(),
    });
  }

  vanish(): void {
    if (this.weakGlow.active) this.weakGlow.destroy();
    this.destroy();
  }

  /** Called by the level each frame with a (Dhyana-scaled) delta. */
  updateEnemy(worldDt: number): void {
    if (!this.alive) return;
    const now = this.level.worldNow;
    const body = this.body as Phaser.Physics.Arcade.Body;
    this.weakGlow.setPosition(this.weakPointWorld().x, this.weakPointWorld().y);

    if (this.state === 'surrender') {
      body.setVelocityX(0);
      if (now > this.stateUntil) this.riseFromSurrender();
      return;
    }
    if (this.state === 'flee') {
      const dir = this.x < this.level.rama.x ? -1 : 1;
      body.setVelocityX(dir * ENEMY.surrender.fleeSpeed);
      this.face(dir);
      if (body.blocked.left || body.blocked.right) this.vanish();
      return;
    }
    if (this.state === 'stunned') {
      if (now > this.stateUntil) this.state = 'chase';
      else return;
    }
    if (this.state === 'hurt') {
      if (now > this.hurtUntil) this.state = 'chase';
      else return;
    }
    this.updateAI(worldDt);
  }

  protected abstract updateAI(worldDt: number): void;

  destroy(fromScene?: boolean): void {
    this.flashTimer?.remove(false);
    if (this.weakGlow?.active) this.weakGlow.destroy();
    super.destroy(fromScene);
  }

  get surrenderPromptActive(): boolean {
    return this.state === 'surrender' && this.surrenderPromptShown;
  }
}
