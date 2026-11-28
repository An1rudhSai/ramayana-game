/**
 * Level 2 — The Golden Deer chase. Rama alone; illusions, shadow rakshasas,
 * false paths, a stream crossing, and the Vayavyastra vision midway.
 */
import Phaser from 'phaser';
import { BaseLevelScene } from './BaseLevelScene';
import { LEVEL } from '../config/balance';
import { PALETTE as P } from '../art/palette';
import { GameState } from '../state/GameState';
import { Rama } from '../entities/Rama';
import { ShadowRakshasa } from '../entities/enemies/ShadowRakshasa';
import { IllusionDeer } from '../entities/enemies/IllusionDeer';
import { LINES, STORY } from '../data/dialogue';
import { Synth } from '../audio/synth';

export class DeerChaseScene extends BaseLevelScene {
  readonly levelKey = 'DeerChaseScene';
  private realDeer!: IllusionDeer;
  private lamp!: Phaser.GameObjects.Image;
  private illusionPlatforms: Phaser.GameObjects.Image[] = [];
  private visionDone = false;
  private shadowSpawns: Array<{ x: number; n: number; done: boolean }> = [];
  private streamZones: Array<[number, number]> = [];

  constructor() {
    super('DeerChaseScene');
  }

  protected spawnPoint(cp: number): { x: number; y: number } {
    return cp >= 1 ? { x: LEVEL.deerChase.checkpointX + 40, y: this.groundY } : { x: 220, y: this.groundY };
  }

  protected buildLevel(): void {
    this.worldWidth = LEVEL.deerChase.width;
    this.buildBackdrop('dusk');

    // Terrain: ground with gaps (streams) crossed by logs / vines / illusion bridges
    this.addGround(0, 1300);
    this.addGround(1440, 2200);
    // gap 2200–2520: the false bridge + a real route over vines above
    this.addGround(2520, 3300);
    // stream crossing 3300–3560
    this.streamZones.push([3300, 3560]);
    this.addGround(3560, 4800);
    this.addGround(4960, 5900);
    // stream 5900–6180
    this.streamZones.push([5900, 6180]);
    this.addGround(6180, this.worldWidth);

    this.addPlatform(1370, 590, 'log');
    this.addPlatform(1600, 500, 'stone');
    this.addPlatform(1500, 400, 'vine'); // lure ledge
    this.addPlatform(2160, 500, 'stone');
    this.addPlatform(2330, 420, 'vine');
    this.addPlatform(2480, 500, 'stone');
    this.illusionPlatforms.push(this.addPlatform(2300, 600, 'illusion_platform'));
    this.illusionPlatforms.push(this.addPlatform(2420, 600, 'illusion_platform'));
    this.addPlatform(3340, 590, 'log');
    this.addPlatform(3520, 560, 'log');
    this.addPlatform(4000, 520, 'stone');
    this.addPlatform(4200, 430, 'vine');
    this.addPlatform(4880, 580, 'log');
    this.addPlatform(5300, 500, 'stone');
    this.illusionPlatforms.push(this.addPlatform(5480, 500, 'illusion_platform'));
    this.addPlatform(5950, 590, 'log');
    this.addPlatform(6100, 560, 'log');
    this.addPlatform(6700, 520, 'stone');

    for (const [a, b] of this.streamZones) {
      this.add.tileSprite((a + b) / 2, this.groundY + 50, b - a, 100, 'river').setDepth(9).setAlpha(0.95).setTint(0x8a7adf);
    }

    this.addCheckpointLamp(240);
    this.lamp = this.addCheckpointLamp(LEVEL.deerChase.checkpointX);

    // Animals (fewer, darker forest)
    this.addAnimal(900, 420, 'bird');
    this.addAnimal(4300, 400, 'bird');
    this.addAnimal(1000, this.groundY, 'deer');

    // Fake deer lures
    this.addDeer(1500, 400, false);
    this.addDeer(3000, this.groundY, false);
    this.addDeer(5250, 500, false);
    this.addDeer(6400, this.groundY, false);

    // Shadow ambushes
    this.shadowSpawns = [
      { x: 1700, n: 1, done: false },
      { x: 2700, n: 2, done: false },
      { x: 4400, n: 2, done: false },
      { x: 5600, n: 2, done: false },
      { x: 6500, n: 2, done: false },
    ];

    // Rama alone
    const spawn = this.spawnPoint(this.checkpointIndex);
    this.rama = new Rama(this, spawn.x, spawn.y, this.keys);

    // The real deer and its path
    const path: Array<{ x: number; y: number }> = [];
    for (let x = 600; x <= 6800; x += 200) path.push({ x, y: this.groundY });
    const startX = Math.max(spawn.x + 380, 600);
    this.realDeer = this.addDeer(startX, this.groundY, true);
    this.realDeer.setPath(path.filter((p) => p.x > startX));

    if (this.checkpointIndex >= 1) {
      this.visionDone = true;
      this.lamp.setAlpha(1);
      if (!GameState.unlockedAstras.includes('vayavya')) GameState.unlockAstra('vayavya');
      this.tutorial('vayavya', 6000);
      this.setObjective('Follow the golden footprints →');
    } else {
      this.setObjective('Follow the golden deer →');
      this.time.delayedCall(1500, () => this.tutorial('footprints', 5000));
      this.time.delayedCall(800, () => this.say(this.rama, LINES.rama.deer, 1800));
    }
  }

  protected updateLevel(): void {
    if (this.dying || this.levelComplete) return;
    const rx = this.rama.x;
    const body = this.rama.body as Phaser.Physics.Arcade.Body;

    this.setAmbient(Phaser.Math.Clamp((rx - 800) / (this.worldWidth - 1600), 0, 1));

    // False paths dissolve underfoot unless Dhyana reveals them
    for (const p of this.illusionPlatforms) {
      if (!p.active) continue;
      const pb = p.body as Phaser.Physics.Arcade.StaticBody;
      const standing = body.blocked.down && Math.abs(body.bottom - pb.top) < 6 && rx > pb.left - 10 && rx < pb.right + 10;
      p.setAlpha(this.dhyanaActive ? 0.35 : 1);
      if (standing && !this.dhyanaActive) this.dissolvePlatform(p);
    }

    // Shadow ambushes
    for (const s of this.shadowSpawns) {
      if (!s.done && rx > s.x - 420) {
        s.done = true;
        for (let i = 0; i < s.n; i++) this.addEnemy(new ShadowRakshasa(this, s.x + i * 90, this.groundY));
        this.tutorial('illusion', 5500);
      }
    }

    // Checkpoint + vision
    if (rx > LEVEL.deerChase.checkpointX - 20 && this.checkpointIndex < 1) this.reachCheckpoint(1, this.lamp);
    if (!this.visionDone && rx > LEVEL.deerChase.checkpointX + 120) {
      this.visionDone = true;
      GameState.unlockAstra('vayavya');
      GameState.checkpoint = GameState.toCheckpoint(this.levelKey, 1);
      this.finishLevel('StoryScene', { pages: STORY.agastyaVision, next: 'DeerChaseScene', nextData: { checkpointIndex: 1 }, mood: 0 }, 300);
      return;
    }

    // The clearing
    if (this.realDeer.finished && Math.abs(rx - this.realDeer.x) < 240) {
      this.finishLevel('StoryScene', { pages: STORY.bossIntro, next: 'MarichaBossScene', nextData: { checkpointIndex: 0 }, mood: 1 }, 600);
    }
  }

  protected isSafeGround(): boolean {
    return !this.onIllusionPlatform();
  }

  private onIllusionPlatform(): boolean {
    const body = this.rama.body as Phaser.Physics.Arcade.Body;
    return this.illusionPlatforms.some((p) => {
      if (!p.active) return false;
      const pb = p.body as Phaser.Physics.Arcade.StaticBody;
      return Math.abs(body.bottom - pb.top) < 6 && this.rama.x > pb.left - 10 && this.rama.x < pb.right + 10;
    });
  }

  private dissolvePlatform(p: Phaser.GameObjects.Image): void {
    this.smokeBurst(p.x, p.y, 1.2, P.dusk);
    this.floatText(p.x, p.y - 40, 'a false path', P.dusk);
    Synth.smoke();
    this.platforms.remove(p, true, true);
    this.illusionPlatforms = this.illusionPlatforms.filter((x) => x !== p);
  }

  protected onAstraImpact(astra: 'agneya' | 'vayavya'): void {
    if (astra !== 'vayavya') return;
    // The wind reveals false paths: they fade and vanish.
    for (const p of [...this.illusionPlatforms]) if (Math.abs(p.x - this.rama.x) < 600) this.dissolvePlatform(p);
    this.say(this.rama, LINES.rama.vayavyaGained, 1400);
  }
}
