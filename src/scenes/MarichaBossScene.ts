/**
 * Boss arena: Maricha in three phases, then the cry in Rama's voice.
 */
import Phaser from 'phaser';
import { BaseLevelScene } from './BaseLevelScene';
import { BOSS, LEVEL } from '../config/balance';
import { PALETTE as P } from '../art/palette';
import { GameState } from '../state/GameState';
import { Rama } from '../entities/Rama';
import { Maricha } from '../entities/enemies/Maricha';
import { ShadowRakshasa } from '../entities/enemies/ShadowRakshasa';
import { Arrow } from '../entities/Arrow';
import { STORY } from '../data/dialogue';
import { Synth } from '../audio/synth';
import { clearCheckpoint } from '../systems/Checkpoint';

export class MarichaBossScene extends BaseLevelScene {
  readonly levelKey = 'MarichaBossScene';
  private maricha!: Maricha;
  private orbs!: Phaser.Physics.Arcade.Group;

  constructor() {
    super('MarichaBossScene');
  }

  protected spawnPoint(): { x: number; y: number } {
    return { x: 200, y: this.groundY };
  }

  protected buildLevel(): void {
    this.worldWidth = LEVEL.boss.arenaWidth;
    this.buildBackdrop('deep');
    this.addGround(0, this.worldWidth);
    this.addPlatform(300, 500, 'stone');
    this.addPlatform(this.worldWidth - 300, 500, 'stone');
    this.addPlatform(this.worldWidth / 2, 420, 'vine');

    // Arena walls (invisible) so dashes bounce back
    const wallL = this.add.rectangle(-20, 300, 40, 900, 0, 0);
    const wallR = this.add.rectangle(this.worldWidth + 20, 300, 40, 900, 0, 0);
    this.platforms.add(wallL);
    this.platforms.add(wallR);

    this.orbs = this.physics.add.group({ classType: Arrow, maxSize: 40, runChildUpdate: true });

    const spawn = this.spawnPoint();
    this.rama = new Rama(this, spawn.x, spawn.y, this.keys);
    this.maricha = this.addEnemy(new Maricha(this, this.worldWidth - 400, this.groundY));

    // Save a checkpoint at the boss so dying restarts here.
    GameState.checkpoint = GameState.toCheckpoint(this.levelKey, 0);
    this.setObjective('The deer is no deer. Strike when it is stunned.');
    this.time.delayedCall(400, () => GameState.events.emit('boss', 'Maricha', BOSS.totalHealth, BOSS.totalHealth));

    this.physics.add.collider(this.orbs, this.platforms, (o) => (o as Arrow).kill());
    this.physics.add.overlap(this.orbs, this.rama, (_r, o) => {
      const orb = o as Arrow;
      if (!orb.active) return;
      if (this.rama.takeDamage(orb.damage, orb.x)) this.onRamaHitByBoss();
      this.smokeBurst(orb.x, orb.y, 0.7, P.dusk);
      orb.kill();
    });
  }

  fireOrb(x: number, y: number, angle: number, speed: number, damage: number): void {
    const orb = this.orbs.get(x, y) as Arrow | null;
    if (!orb) return;
    orb.fire(x, y, angle, speed, { owner: 'enemy', damage, texture: 'orb', gravity: false, lifetimeMs: 5000 });
    orb.setRotation(0);
    Synth.whoosh(0.3);
  }

  onRamaHitByBoss(): void {
    this.shake(0.008, 180);
    this.hitStop();
  }

  summonShadows(n: number): void {
    for (let i = 0; i < n; i++) {
      const x = i % 2 === 0 ? 140 : this.worldWidth - 140;
      const s = this.addEnemy(new ShadowRakshasa(this, x, this.groundY));
      this.smokeBurst(s.x, s.y - 50, 1.2, P.dusk);
    }
    this.floatText(this.maricha.x, this.maricha.y - 220, 'shadows gather', P.dusk);
  }

  onPhase(phase: 2 | 3): void {
    if (phase === 2) this.setObjective('Four Marichas. Dhyana (Q) or the wind (E) shows the true one.');
    else this.setObjective('His chest glows as he winds up. A perfect golden arrow there will stagger him.');
  }

  onBossDefeated(): void {
    this.setObjective(null);
    GameState.events.emit('boss', null, 0, 1);
    for (const e of [...this.enemies]) if (e !== this.maricha && e.alive) e.die();
    this.rama.controlsEnabled = false;
    this.rama.cancelDraw();
    this.cameras.main.zoomTo(1.25, 1200, 'Sine.easeInOut');
    this.time.delayedCall(900, () => {
      const t = this.add.text(this.maricha.x, this.maricha.y - 240, '"Ha Sita! Ha Lakshmana!"', { fontFamily: 'Georgia, serif', fontSize: '30px', color: '#f6efd9', stroke: '#1b1035', strokeThickness: 5, fontStyle: 'italic' }).setOrigin(0.5).setDepth(50);
      this.tweens.add({ targets: t, y: t.y - 30, duration: 2500 });
      Synth.roar();
    });
    clearCheckpoint();
    GameState.checkpoint = null;
    this.finishLevel('StoryScene', { pages: [...STORY.bossDefeat, ...STORY.ending], next: 'EndingScene', nextData: {}, mood: 1 }, 3800);
  }

  protected updateLevel(): void {
    if (this.dying || this.levelComplete) return;
    // Arrows striking decoys in phase 2.
    if (this.maricha.phase === 2 && this.maricha.decoys.length > 0) {
      for (const arrow of this.arrows.getChildren() as Arrow[]) {
        if (!arrow.active || arrow.stuck) continue;
        for (const d of this.maricha.decoys) {
          if (!d.active) continue;
          if (Math.abs(arrow.x - d.x) < 40 && arrow.y < d.y && arrow.y > d.y - 170) {
            if (arrow.explosive) {
              // explosion handled by ground/enemy contact; decoys just burst
            }
            this.maricha.decoyHit(d);
            arrow.kill();
            break;
          }
        }
      }
    }
  }

  protected onAstraImpact(astra: 'agneya' | 'vayavya'): void {
    if (astra === 'vayavya') {
      this.maricha.reveal(BOSS.phase2.shuffleMs);
      for (const d of [...this.maricha.decoys]) this.maricha.decoyHit(d);
      this.maricha.dispelledUntil = this.worldNow + 6000;
    }
  }
}

void Phaser;
