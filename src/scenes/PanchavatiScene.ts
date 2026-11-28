/**
 * Level 1 — Panchavati: tutorial + core loop, sage defence, optional goat quest.
 */
import Phaser from 'phaser';
import { BaseLevelScene } from './BaseLevelScene';
import { LEVEL, DHARMA, TAPAS } from '../config/balance';
import { PALETTE as P } from '../art/palette';
import { GameState } from '../state/GameState';
import { Rama } from '../entities/Rama';
import { Rakshasa } from '../entities/enemies/Rakshasa';
import { RakshasaArcher } from '../entities/enemies/RakshasaArcher';
import { Dummy } from '../entities/enemies/Dummy';
import type { Npc } from '../entities/Npc';
import { LINES, STORY } from '../data/dialogue';
import { sagesWillBless } from '../systems/Dharma';
import { Synth } from '../audio/synth';
import type { AstraId } from '../systems/Mantra';

type Step = 'move' | 'draw' | 'aim' | 'perfect' | 'sword' | 'dodge' | 'dhyana' | 'astra' | 'done';

export class PanchavatiScene extends BaseLevelScene {
  readonly levelKey = 'PanchavatiScene';
  private step: Step = 'move';
  private stepAt = 0;
  private dummies: Dummy[] = [];
  private tutorialRak: Rakshasa | null = null;
  private astraTargetsSpawned = false;
  private dodged = false;
  private lamp!: Phaser.GameObjects.Image;

  // quest
  private child!: Npc;
  private goat!: Npc;
  private questState: 'none' | 'given' | 'goat' | 'done' = 'none';
  private goatPromptShown = false;

  /** R with no surrender target: call the goat when standing beside it. */
  protected onInteract(): void {
    if (this.goatPromptShown && this.questState === 'given') {
      this.questState = 'goat';
      this.goat.following = true;
      this.goatPromptShown = false;
      this.showPrompt(null);
      this.sparkleBurst(this.goat.x, this.goat.y - 20, P.gold, 6);
      this.setObjective('Bring the goat back to the child');
    }
  }

  // sages
  private sages: Npc[] = [];
  private sageState: 'idle' | 'fighting' | 'saved' = 'idle';
  private wave = 0;
  private waveSpawnedAt = 0;
  private waveCleared = false;
  private friendSpawned = false;

  constructor() {
    super('PanchavatiScene');
  }

  protected spawnPoint(cp: number): { x: number; y: number } {
    return cp >= 1 ? { x: LEVEL.panchavati.checkpointX + 60, y: this.groundY } : { x: 220, y: this.groundY };
  }

  protected buildLevel(): void {
    this.worldWidth = LEVEL.panchavati.width;
    this.buildBackdrop('day');

    // Terrain
    this.addGround(0, 1500);
    this.addGround(1620, 2600);
    this.addGround(2760, 3900);
    this.addGround(4040, this.worldWidth);
    this.addPlatform(1100, 560, 'stone');
    this.addPlatform(2680, 580, 'log');
    this.addPlatform(3970, 590, 'log');
    // Quest path: rising stones to a high ledge with the goat
    this.addPlatform(2600, 520, 'stone');
    this.addPlatform(2760, 430, 'stone');
    this.addPlatform(2920, 340, 'stone');
    this.addPlatform(3090, 280, 'log');
    this.addPlatform(2300, 480, 'vine');
    // Sage arena archer perches
    this.addPlatform(4150, 470, 'stone');
    this.addPlatform(4870, 470, 'stone');
    this.addPlatform(5400, 540, 'log');

    // Ashram
    this.addDecor('hut', 420, this.groundY, 9, 1);
    this.addNpc(540, this.groundY, 'sita');
    this.addCheckpointLamp(240);
    this.lamp = this.addCheckpointLamp(LEVEL.panchavati.checkpointX);
    this.addDecor('altar', 4500, this.groundY, 12);
    this.addDecor('fern', 760, this.groundY, 12, 1.1);

    // Animals
    this.addAnimal(680, this.groundY, 'peacock');
    this.addAnimal(1000, 420, 'bird');
    this.addAnimal(2200, this.groundY, 'deer');
    this.addAnimal(3500, this.groundY, 'peacock');
    this.addAnimal(3300, 380, 'bird');
    this.addAnimal(5700, this.groundY, 'deer');
    this.addAnimal(5100, 400, 'bird');

    // Training dummies
    this.dummies.push(this.addEnemy(new Dummy(this, 900, this.groundY)));
    this.dummies.push(this.addEnemy(new Dummy(this, 1280, this.groundY)));
    this.dummies.push(this.addEnemy(new Dummy(this, 1430, this.groundY)));

    // Quest NPCs
    this.child = this.addNpc(2450, this.groundY, 'child');
    this.goat = this.addNpc(3090, 264, 'goat');
    if (GameState.questDone) {
      this.goat.destroy();
      this.questState = 'done';
    }

    // Sages
    for (const x of [4420, 4500, 4580]) this.sages.push(this.addNpc(x, this.groundY, 'sage'));

    // Rama & Lakshmana
    const spawn = this.spawnPoint(this.checkpointIndex);
    this.rama = new Rama(this, spawn.x, spawn.y, this.keys);
    this.addLakshmana(spawn.x - 70, spawn.y);

    if (this.checkpointIndex >= 1) {
      this.step = 'done';
      this.lamp.setAlpha(1);
      this.setObjective('Answer the sages\' call: head east →');
    } else {
      this.setObjective('Walk the forest path with Lakshmana →');
    }
    this.time.delayedCall(900, () => this.lakshmana && this.say(this.lakshmana, LINES.lakshmana.start, 2000));
  }

  // ------------------------------------------------------------------ update

  protected updateLevel(_time: number, _worldDt: number): void {
    if (this.dying || this.levelComplete) return;
    const rx = this.rama.x;
    this.updateTutorial(rx);
    this.updateQuest(rx);
    this.updateSages(rx);

    if (rx > LEVEL.panchavati.checkpointX - 20 && this.checkpointIndex < 1) this.reachCheckpoint(1, this.lamp);

    // A spared rakshasa returns to warn about the ambush.
    if (!this.friendSpawned && GameState.sparedCount > 0 && rx > 3700 && this.sageState === 'idle') {
      this.friendSpawned = true;
      const friend = this.add.sprite(3860, this.groundY, 'rak_idle0').setOrigin(0.5, 1).setDepth(15).setFlipX(true).setAlpha(0.95);
      friend.play('rak_idle');
      this.say(friend, LINES.rakshasa.returned, 5000);
      this.floatText(friend.x, friend.y - 130, LINES.spareReward, P.gold, 2600);
      this.time.delayedCall(5500, () => {
        this.smokeBurst(friend.x, friend.y - 50, 1, P.smoke);
        friend.destroy();
      });
    }

    if (this.sageState === 'saved' && rx > this.worldWidth - 260) {
      this.finishLevel('StoryScene', { pages: STORY.level1End, next: 'DeerChaseScene', nextData: { checkpointIndex: 0 }, mood: 0.3 });
    }
  }

  // ------------------------------------------------------------------ tutorial

  private setStep(s: Step): void {
    this.step = s;
    this.stepAt = this.worldNow;
  }

  private updateTutorial(rx: number): void {
    const stats = GameState.stats;
    // Positional triggers are independent of the prompt sequence so a player
    // who runs ahead never locks the level.
    if (!this.tutorialRak && rx > 1700) this.spawnTutorialRakshasa();
    if (!this.astraTargetsSpawned && rx > 2050) {
      this.astraTargetsSpawned = true;
      for (const x of [2280, 2340, 2410]) this.addEnemy(new Rakshasa(this, x, this.groundY));
      if (this.step === 'astra') this.setObjective('Rakshasas ahead. Invoke the Agneyastra (E)');
    }
    switch (this.step) {
      case 'move':
        this.tutorial('move', 6000);
        if (rx > 700) {
          this.setStep('draw');
          this.tutorial('draw', 7000);
          this.setObjective('Practise at the training dummies');
        }
        break;
      case 'draw':
        if (stats.shots > 0) {
          this.setStep('aim');
          this.tutorial('aim', 4500);
        }
        break;
      case 'aim':
        if (this.worldNow - this.stepAt > 4500 || stats.shots >= 3) {
          this.setStep('perfect');
          this.tutorial('perfect', 8000);
        }
        break;
      case 'perfect':
        if (stats.perfects > 0) {
          this.showPrompt(null);
          this.tutorial('perfectDone', 3500);
          this.time.delayedCall(3600, () => this.tutorial('weakPoint', 4500));
          this.setStep('sword');
        } else if (rx > 1380) {
          this.setStep('sword');
        }
        break;
      case 'sword':
        if (rx > 1380) {
          this.tutorial('sword', 6000);
          this.setObjective('Continue east →');
        }
        if (this.tutorialRak) this.setStep('dodge');
        break;
      case 'dodge':
        if (this.tutorialRak && this.tutorialRak.alive && this.worldNow - this.stepAt > 800) this.tutorial('dodge', 5000);
        if (this.dodged || this.worldNow - this.stepAt > 7000) {
          this.setStep('dhyana');
          this.tutorial('dhyana', 6000);
        }
        break;
      case 'dhyana':
        if (!this.tutorialRak || !this.tutorialRak.alive || this.tutorialRak.yielding || rx > 2050) {
          if (this.worldNow - this.stepAt > 1500) {
            this.setStep('astra');
            GameState.gainTapas(TAPAS.max / (GameState.dharma >= DHARMA.highThreshold ? TAPAS.highDharmaMultiplier : GameState.dharma < DHARMA.lowThreshold ? TAPAS.lowDharmaMultiplier : 1));
            this.tutorial('astra', 8000);
            if (this.astraTargetsSpawned) this.setObjective('Rakshasas ahead. Invoke the Agneyastra (E)');
          }
        }
        break;
      case 'astra':
        break;
      case 'done':
        break;
    }
  }

  private spawnTutorialRakshasa(): void {
    this.tutorialRak = this.addEnemy(new Rakshasa(this, 1950, this.groundY));
    this.tutorialRak.surrenderChance = 1; // guaranteed surrender so mercy can be taught
    this.tutorialRak.alwaysAggro = true;
    // Sturdy enough that even a golden weak-point arrow (90) leaves it alive to yield.
    this.tutorialRak.hp = this.tutorialRak.maxHp = 120;
    if (this.step !== 'done') this.setStep('dodge');
    this.rama.once('dodge', () => (this.dodged = true));
  }

  protected onAstraCast(astra: AstraId): void {
    if (this.step === 'astra' && astra === 'agneya') {
      this.setStep('done');
      this.showPrompt(null);
      this.setObjective('Answer the sages\' call: head east →');
    }
  }

  // ------------------------------------------------------------------ goat quest

  private updateQuest(rx: number): void {
    if (this.questState === 'done') return;
    const nearChild = Math.abs(rx - this.child.x) < 120 && Math.abs(this.rama.y - this.child.y) < 80;
    if (this.questState === 'none' && nearChild) {
      this.questState = 'given';
      this.say(this.child, LINES.child.plea, 4500);
      this.floatText(this.child.x, this.child.y - 130, 'Optional: a promise to keep', P.gold, 2600);
      this.setObjective('Optional: find the lost goat on the high rocks');
    }
    const nearGoat = this.questState === 'given' && this.goat.active && Math.abs(rx - this.goat.x) < 110 && Math.abs(this.rama.y - this.goat.y) < 80;
    if (nearGoat !== this.goatPromptShown) {
      this.goatPromptShown = nearGoat;
      this.showPrompt(nearGoat ? 'Call the goat (R)' : null);
    }
    if (this.questState === 'goat' && Math.abs(this.goat.x - this.child.x) < 120 && Math.abs(rx - this.child.x) < 200) {
      this.questState = 'done';
      GameState.questDone = true;
      this.goat.following = false;
      this.applyDharma('promiseQuest');
      this.say(this.child, LINES.child.thanks, 3500);
      this.sparkleBurst(this.child.x, this.child.y - 50, P.gold, 12);
      Synth.bless();
      this.setObjective(this.step === 'done' ? 'Answer the sages\' call: head east →' : null);
    }
  }

  // ------------------------------------------------------------------ sage defence

  private updateSages(rx: number): void {
    if (this.sageState === 'idle' && rx > 4150) {
      this.sageState = 'fighting';
      for (const s of this.sages) this.protectedNpcs.add(s);
      this.say(this.sages[1], LINES.sages.plea, 3000);
      this.startWave(1);
      if (this.lakshmana) this.tutorial('lakshmana', 5000);
    }
    if (this.sageState !== 'fighting') return;

    const hostiles = this.hostilesAlive();
    if (!this.waveCleared && hostiles === 0 && this.worldNow - this.waveSpawnedAt > 1500) {
      this.waveCleared = true;
      if (this.wave < LEVEL.panchavati.sageWaves) {
        this.say(this.sages[0], LINES.sages.midwave, 2200);
        this.time.delayedCall(2200, () => this.startWave(this.wave + 1));
      } else {
        this.endSageEncounter();
      }
    }
  }

  private startWave(n: number): void {
    this.wave = n;
    this.waveCleared = false;
    this.waveSpawnedAt = this.worldNow;
    this.setObjective(`Defend the sages — wave ${n} of ${LEVEL.panchavati.sageWaves}`);
    const count = LEVEL.panchavati.sageWaveEnemies[n - 1] ?? 3;
    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      const x = fromLeft ? 4060 + i * 30 : 5250 - i * 30;
      if (n >= 2 && i === count - 1) {
        const archer = this.addEnemy(new RakshasaArcher(this, fromLeft ? 4150 : 4870, 450));
        archer.stationary = n === 2;
        continue;
      }
      const r = this.addEnemy(new Rakshasa(this, x, this.groundY));
      r.target = this.sages[(i + n) % this.sages.length];
      r.alwaysAggro = true;
      this.smokeBurst(x, this.groundY - 50, 1, P.smoke);
    }
  }

  private endSageEncounter(): void {
    this.sageState = 'saved';
    const anyDown = this.sages.some((s) => s.down);
    for (const s of this.sages) {
      this.protectedNpcs.delete(s);
      s.recover();
    }
    if (!anyDown) this.applyDharma('protectNpc');
    this.say(this.sages[1], LINES.sages.thanks, 4000);
    if (this.lakshmana) this.time.delayedCall(1200, () => this.lakshmana && this.say(this.lakshmana, LINES.lakshmana.sagesSaved, 2500));
    if (sagesWillBless(GameState.dharma)) {
      this.time.delayedCall(2500, () => {
        this.say(this.sages[2], LINES.sages.blessing, 3000);
        this.rama.heal(DHARMA.blessingHeal);
        this.sparkleBurst(this.rama.x, this.rama.y - 60, P.gold, 16);
        Synth.bless();
        this.time.delayedCall(1500, () => this.say(this.rama, LINES.rama.sageBlessing, 2000));
      });
    }
    this.setObjective('The yagna is safe. Follow the path home →');
  }
}
