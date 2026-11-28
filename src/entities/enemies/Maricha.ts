/**
 * Maricha, the shape-shifting rakshasa.
 * Phase 1 — golden deer: dashes across the arena, stunned after each dash.
 * Phase 2 — four copies throw dark orbs; Dhyana or the wind astra reveals the real one.
 * Phase 3 — true form: slams, summons shadows, chest weak point glows during wind-up.
 */
import Phaser from 'phaser';
import { BOSS } from '../../config/balance';
import { PALETTE as P } from '../../art/palette';
import type { MarichaBossScene } from '../../scenes/MarichaBossScene';
import { Enemy, type HitOutcome, type HitSource } from './Enemy';
import { Synth } from '../../audio/synth';
import { LINES } from '../../data/dialogue';
import { GameState } from '../../state/GameState';

type P1 = 'pace' | 'windup' | 'dash' | 'stun';
type P3 = 'walk' | 'windup' | 'slam' | 'stagger' | 'recover';

export class Maricha extends Enemy {
  boss: MarichaBossScene;
  phase: 1 | 2 | 3 = 1;
  phaseHp = BOSS.phase1Health;
  transitioningUntil = 0;
  decoys: Phaser.GameObjects.Sprite[] = [];
  private p1: P1 = 'pace';
  private p3: P3 = 'walk';
  private timer = 0;
  private dashDir = 1;
  private dashHitDone = false;
  private orbTimer = 0;
  private shuffleTimer = 0;
  private summonTimer = 0;
  private revealedUntil = 0;
  defeated = false;

  constructor(boss: MarichaBossScene, x: number, y: number) {
    super(boss, x, y, 'maricha', BOSS.totalHealth);
    this.boss = boss;
    this.surrenderChance = 0;
    this.tapasReward = 8;
    this.setDepth(18);
    this.enterDeerForm();
    this.timer = this.level.worldNow + 1500;
  }

  get totalRemaining(): number {
    if (this.phase === 1) return this.phaseHp + BOSS.phase2Health + BOSS.phase3Health;
    if (this.phase === 2) return this.phaseHp + BOSS.phase3Health;
    return this.phaseHp;
  }

  private enterDeerForm(): void {
    this.anims.stop();
    this.setTexture('deer_gold0');
    this.play('deer_gold_run');
    this.anims.pause();
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(80, 60).setOffset(16, 22);
    body.setAllowGravity(true);
    this.weakPoint = { dx: 38, dy: -62, r: 12 };
    this.weakPointActive = false;
    this.weakGlow.setVisible(false);
  }

  private enterTrueForm(): void {
    this.anims.stop();
    this.setTexture('maricha_idle0');
    this.play('maricha_idle');
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(80, 200).setOffset(50, 18);
    this.weakPoint = { dx: 0, dy: -130, r: 18 };
    this.weakPointActive = false;
    this.weakGlow.setVisible(false).setRadius(18);
  }

  takeHit(rawDamage: number, src: HitSource): HitOutcome {
    const none: HitOutcome = { applied: false, damage: 0, weakPoint: false, killed: false };
    if (this.defeated || this.level.worldNow < this.transitioningUntil) return none;
    if (this.phase === 2 && !this.revealed && Math.random() < 0.5 && src.kind === 'arrow') {
      // A shot at the unrevealed real body still lands, but the copies absorb half of untargeted fire.
    }
    const before = this.hp;
    const out = super.takeHit(rawDamage, src);
    if (!out.applied) return out;
    const dealt = before - this.hp;
    this.phaseHp -= dealt;
    this.state = this.state === 'dead' ? 'dead' : 'chase';
    this.clearStateAfterHit();

    // Perfect golden arrow into the exposed weak point staggers the true form.
    if (this.phase === 3 && out.weakPoint && src.perfect && this.p3 === 'windup') {
      this.phaseHp -= BOSS.phase3.staggerBonusDamage;
      this.hp -= BOSS.phase3.staggerBonusDamage;
      this.level.showDamageNumber(this.x, this.y - 160, BOSS.phase3.staggerBonusDamage, P.gold, true);
      this.stagger();
    }

    GameState.events.emit('boss', 'Maricha', this.totalRemaining, BOSS.totalHealth);
    if (this.phaseHp <= 0) this.nextPhase();
    return { ...out, killed: false };
  }

  /**
   * The base class swaps to `${prefix}_hurt` (the 180×220 true-form frame). In
   * deer form that frame would shift the body and drop the boss through the
   * floor, so restore the phase's own texture immediately.
   */
  private clearStateAfterHit(): void {
    if (this.phase === 1) {
      this.setTexture(this.p1 === 'stun' ? 'deer_gold1' : 'deer_gold0');
    } else if (this.phase === 3 && this.p3 === 'windup') {
      this.setTexture('maricha_attack0');
    }
  }

  get revealed(): boolean {
    return this.level.dhyanaActive || this.level.worldNow < this.revealedUntil || this.level.worldNow < this.dispelledUntil;
  }

  reveal(ms: number): void {
    this.revealedUntil = this.level.worldNow + ms;
  }

  private nextPhase(): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    this.transitioningUntil = this.level.worldNow + 1600;
    Synth.roar();
    this.level.smokeBurst(this.x, this.y - 60, 2.2, P.dusk);
    this.level.shake(0.01, 400);
    this.clearDecoys();
    if (this.phase === 1) {
      this.phase = 2;
      this.phaseHp = BOSS.phase2Health;
      this.hp = this.phaseHp + BOSS.phase3Health;
      this.enterTrueForm();
      this.setScale(0.75);
      this.level.time.delayedCall(900, () => this.spawnDecoys());
      this.level.say(this, LINES.maricha.phase2, 2600);
      this.boss.onPhase(2);
    } else if (this.phase === 2) {
      this.phase = 3;
      this.phaseHp = BOSS.phase3Health;
      this.hp = this.phaseHp;
      this.setScale(1);
      this.setAlpha(1);
      this.enterTrueForm();
      this.p3 = 'walk';
      this.summonTimer = this.level.worldNow + 4000;
      this.level.say(this, LINES.maricha.phase3, 2400);
      this.boss.onPhase(3);
    } else {
      this.defeat();
    }
    GameState.events.emit('boss', 'Maricha', this.totalRemaining, BOSS.totalHealth);
  }

  private defeat(): void {
    if (this.defeated) return;
    this.defeated = true;
    this.state = 'dead';
    this.weakGlow.setVisible(false);
    this.anims.stop();
    this.setTexture('maricha_kneel');
    (this.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    this.clearDecoys();
    this.boss.onBossDefeated();
  }

  die(): void {
    // Never dissolves like a normal enemy; the ending handles it.
    this.defeat();
  }

  // ---------------------------------------------------------------- decoys

  private spawnDecoys(): void {
    this.clearDecoys();
    const n = BOSS.phase2.copies;
    const arenaW = this.boss.worldWidth;
    const slots = Array.from({ length: n }, (_, i) => 240 + ((arenaW - 480) * i) / (n - 1));
    Phaser.Utils.Array.Shuffle(slots);
    this.setPosition(slots[0], this.level.groundY);
    for (let i = 1; i < n; i++) {
      const d = this.level.add.sprite(slots[i], this.level.groundY, 'maricha_idle0').setOrigin(0.5, 1).setScale(0.75).setDepth(18);
      d.play('maricha_idle');
      this.decoys.push(d);
      this.level.smokeBurst(d.x, d.y - 60, 1.4, P.dusk);
    }
    this.level.smokeBurst(this.x, this.y - 60, 1.4, P.dusk);
    this.orbTimer = this.level.worldNow + 1500;
    this.shuffleTimer = this.level.worldNow + BOSS.phase2.shuffleMs;
  }

  clearDecoys(): void {
    for (const d of this.decoys) {
      if (d.active) {
        this.level.smokeBurst(d.x, d.y - 60, 1.2, P.dusk);
        d.destroy();
      }
    }
    this.decoys = [];
  }

  /** A decoy was struck: it bursts and (after a moment) all copies reshuffle. */
  decoyHit(d: Phaser.GameObjects.Sprite): void {
    if (!d.active) return;
    this.level.smokeBurst(d.x, d.y - 60, 1.4, P.dusk);
    this.level.floatText(d.x, d.y - 170, 'an illusion', P.dusk);
    Synth.smoke();
    d.destroy();
    this.decoys = this.decoys.filter((x) => x !== d);
    if (this.decoys.length === 0) this.shuffleTimer = Math.min(this.shuffleTimer, this.level.worldNow + 1200);
  }

  // ---------------------------------------------------------------- AI

  protected updateAI(worldDt: number): void {
    const now = this.level.worldNow;
    if (this.defeated || now < this.transitioningUntil) {
      (this.body as Phaser.Physics.Arcade.Body).setVelocityX(0);
      return;
    }
    if (this.phase === 1) this.updatePhase1(now);
    else if (this.phase === 2) this.updatePhase2(now);
    else this.updatePhase3(now, worldDt);
  }

  private updatePhase1(now: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const rama = this.level.rama;
    const cfg = BOSS.phase1;
    switch (this.p1) {
      case 'pace': {
        this.weakPointActive = false;
        this.weakGlow.setVisible(false);
        const dx = rama.x - this.x;
        body.setVelocityX(Math.abs(dx) > 420 ? Math.sign(dx) * 120 : -Math.sign(dx) * 90);
        this.setFlipX(body.velocity.x < 0);
        this.anims.resume();
        if (now > this.timer) {
          this.p1 = 'windup';
          this.timer = now + cfg.dashWindupMs;
          body.setVelocityX(0);
          this.anims.pause();
          this.setFlipX(rama.x < this.x);
          this.setTint(0xffd27a);
          this.level.floatText(this.x, this.y - 100, '!', P.saffron, 600);
        }
        break;
      }
      case 'windup':
        body.setVelocityX(0);
        // Telegraph: quiver and brighten before the dash.
        this.setScale(1 + Math.sin(now / 40) * 0.04, 1 - Math.sin(now / 40) * 0.04);
        if (now > this.timer - 10) this.setScale(1);
        if (now > this.timer) {
          this.p1 = 'dash';
          this.setScale(1);
          this.dashDir = rama.x >= this.x ? 1 : -1;
          this.dashHitDone = false;
          this.clearTint();
          this.setFlipX(this.dashDir < 0);
          Synth.whoosh(1);
          this.timer = now + 2500;
        }
        break;
      case 'dash': {
        body.setVelocityX(this.dashDir * cfg.dashSpeed);
        this.anims.resume();
        this.level.sparkle(this.x - this.dashDir * 30, this.y - 30, P.gold);
        if (!this.dashHitDone && Math.abs(rama.x - this.x) < 60 && Math.abs(rama.y - this.y) < 80) {
          this.dashHitDone = true;
          if (rama.takeDamage(cfg.dashDamage, this.x)) this.boss.onRamaHitByBoss();
        }
        const atWall = (this.dashDir > 0 && this.x > this.boss.worldWidth - 120) || (this.dashDir < 0 && this.x < 120) || body.blocked.left || body.blocked.right;
        if (atWall || now > this.timer) {
          this.p1 = 'stun';
          this.timer = now + cfg.stunMs;
          body.setVelocityX(0);
          this.anims.pause();
          this.setTexture('deer_gold1');
          this.weakPointActive = true;
          this.weakGlow.setVisible(true);
          this.level.floatText(this.x, this.y - 100, 'stunned', P.gold, 900);
        }
        break;
      }
      case 'stun':
        body.setVelocityX(0);
        if (now > this.timer) {
          this.p1 = 'pace';
          this.timer = now + 1200 + Math.random() * 800;
          this.weakPointActive = false;
          this.weakGlow.setVisible(false);
        }
        break;
    }
  }

  private updatePhase2(now: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocityX(0);
    const rama = this.level.rama;
    const rev = this.revealed;
    // Real one glows when revealed; copies fade.
    this.setAlpha(rev ? 1 : 0.92);
    this.setTint(rev ? 0xffe9a0 : 0xffffff);
    this.weakPointActive = rev;
    this.weakGlow.setVisible(rev);
    for (const d of this.decoys) {
      d.setAlpha(rev ? 0.25 : 0.92);
      d.setFlipX(rama.x > d.x);
    }
    this.setFlipX(rama.x > this.x);

    if (now > this.orbTimer) {
      this.orbTimer = now + BOSS.phase2.orbCooldownMs;
      const shooters: Array<{ x: number; y: number }> = [this, ...this.decoys.filter((d) => d.active)];
      for (const s of shooters) {
        const angle = Math.atan2(rama.y - 50 - (s.y - 120), rama.x - s.x);
        this.boss.fireOrb(s.x, s.y - 120, angle, BOSS.phase2.orbSpeed, BOSS.phase2.orbDamage);
      }
    }
    if (now > this.shuffleTimer) this.spawnDecoys();
  }

  private updatePhase3(now: number, _worldDt: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const rama = this.level.rama;
    const cfg = BOSS.phase3;
    const dx = rama.x - this.x;

    if (now > this.summonTimer && this.p3 !== 'stagger') {
      this.summonTimer = now + cfg.shadowSummonCooldownMs;
      this.boss.summonShadows(cfg.shadowsPerSummon);
      Synth.roar();
    }

    switch (this.p3) {
      case 'walk':
        this.weakPointActive = false;
        this.weakGlow.setVisible(false);
        this.setFlipX(dx > 0);
        if (Math.abs(dx) > cfg.slamRange * 0.8) {
          body.setVelocityX(Math.sign(dx) * cfg.walkSpeed);
          this.play('maricha_run', true);
        } else {
          body.setVelocityX(0);
          this.p3 = 'windup';
          this.timer = now + cfg.windupMs;
          this.anims.stop();
          this.setTexture('maricha_attack0');
          this.weakPointActive = true;
          this.weakGlow.setVisible(true).setFillStyle(P.gold, 0.45);
        }
        break;
      case 'windup':
        body.setVelocityX(0);
        if (now > this.timer) {
          this.p3 = 'slam';
          this.timer = now + 350;
          this.setTexture('maricha_attack1');
          this.weakPointActive = false;
          this.weakGlow.setVisible(false);
          this.level.shake(0.008, 200);
          Synth.thud(true);
          const hx = this.x + (this.flipX ? 1 : -1) * cfg.slamRange * 0.6;
          this.level.enemyMeleeHit(this, hx, this.y - 40, cfg.slamRange * 0.7, cfg.slamDamage);
          for (let i = 0; i < 5; i++) this.level.smokeBurst(hx + Phaser.Math.Between(-60, 60), this.y, 1, P.earth);
        }
        break;
      case 'slam':
        if (now > this.timer) {
          this.p3 = 'recover';
          this.timer = now + cfg.attackCooldownMs - 350;
          this.play('maricha_idle', true);
        }
        break;
      case 'recover':
        body.setVelocityX(0);
        if (now > this.timer) this.p3 = 'walk';
        break;
      case 'stagger':
        body.setVelocityX(0);
        if (now > this.timer) {
          this.p3 = 'recover';
          this.timer = now + 600;
          this.clearTint();
          this.play('maricha_idle', true);
        }
        break;
    }
  }

  private stagger(): void {
    this.p3 = 'stagger';
    this.timer = this.level.worldNow + BOSS.phase3.staggerMs;
    this.anims.stop();
    this.setTexture('maricha_hurt');
    this.setTint(0xffd27a);
    this.weakPointActive = true;
    this.weakGlow.setVisible(true);
    this.level.say(this, LINES.maricha.stagger, 1000);
    this.level.shake(0.01, 300);
    Synth.roar();
  }

  destroy(fromScene?: boolean): void {
    this.clearDecoys();
    super.destroy(fromScene);
  }
}
