import Phaser from 'phaser';
import { CSS, PALETTE as P } from '../art/palette';
import { Synth } from '../audio/synth';
import { GameState } from '../state/GameState';
import { loadCheckpoint } from '../systems/Checkpoint';
import { makeButton, makeFrame, textStyle } from '../ui/Ui';
import { buildControlsPanel, buildSettingsPanel } from '../ui/SettingsPanel';
import { STORY } from '../data/dialogue';

export class TitleScene extends Phaser.Scene {
  private panel: Phaser.GameObjects.Container | null = null;
  private droneStarted = false;

  constructor() {
    super('TitleScene');
  }

  create(): void {
    const cam = this.cameras.main;
    const W = cam.width;
    const H = cam.height;

    this.add.image(0, 0, 'sky_day').setOrigin(0).setDisplaySize(W, H);
    for (let i = 0; i < 4; i++) this.add.image(i * 420 - 100, H - 180, 'hill').setOrigin(0.5, 1).setAlpha(0.8);
    for (let i = 0; i < 7; i++) this.add.image(i * 230 - 40, H + 30, 'tree').setOrigin(0.5, 1).setScale(0.9).setAlpha(0.95);
    this.add.tileSprite(W / 2, H - 20, W, 40, 'river').setAlpha(0.9);
    this.add.tileSprite(W / 2, H - 50, W, 64, 'ground').setOrigin(0.5, 1);
    this.add.image(W / 2 - 320, H - 50, 'rama_idle0').setOrigin(0.5, 1).setScale(1.6);
    this.add.image(W / 2 - 400, H - 50, 'lak_idle0').setOrigin(0.5, 1).setScale(1.5);
    this.add.image(W / 2 + 380, H - 50, 'sita_idle0').setOrigin(0.5, 1).setScale(1.6);
    this.add.image(W / 2 + 480, H - 50, 'deer_gold0').setOrigin(0.5, 1).setScale(1.1).setFlipX(true);

    makeFrame(this, W / 2 - 330, 60, 660, 150);
    this.add.text(W / 2, 110, 'RAMA', textStyle(64, CSS.gold)).setOrigin(0.5);
    this.add.text(W / 2, 170, 'Path of Dharma', textStyle(30, CSS.ivory)).setOrigin(0.5);
    this.add.text(W / 2, 236, 'Aranya Kanda · The Forest Chapter', textStyle(18, CSS.saffron)).setOrigin(0.5).setAlpha(0.9);

    const cp = loadCheckpoint();
    let y = 300;
    makeButton(this, W / 2, y, 'Begin', () => this.begin());
    y += 64;
    if (cp) {
      makeButton(this, W / 2, y, 'Continue', () => {
        GameState.resetRun();
        GameState.loadFromCheckpoint(cp);
        this.startDrone();
        this.scene.start(cp.scene, { checkpointIndex: cp.index });
      });
      y += 64;
    }
    makeButton(this, W / 2, y, 'Controls', () => this.openPanel(buildControlsPanel(this, () => this.closePanel())));
    y += 64;
    makeButton(this, W / 2, y, 'Settings', () => this.openPanel(buildSettingsPanel(this, () => this.closePanel())));

    this.add
      .text(W / 2, H - 16, 'All art and sound are generated in code. Click anywhere to enable audio.', textStyle(14, CSS.ivory))
      .setOrigin(0.5, 1)
      .setAlpha(0.7);

    this.input.once('pointerdown', () => this.startDrone());
    this.input.keyboard?.once('keydown', () => this.startDrone());
    this.cameras.main.fadeIn(600, 0x1b, 0x10, 0x35);
  }

  private startDrone(): void {
    if (this.droneStarted) return;
    Synth.unlock();
    if (!Synth.ready) return;
    this.droneStarted = true;
    Synth.startDrone(130.81, 0);
  }

  private begin(): void {
    GameState.resetRun();
    this.startDrone();
    this.cameras.main.fadeOut(400, 0x1b, 0x10, 0x35);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('StoryScene', { pages: STORY.intro, next: 'PanchavatiScene', nextData: { checkpointIndex: 0 } });
    });
  }

  private openPanel(p: Phaser.GameObjects.Container): void {
    this.closePanel();
    this.panel = p;
  }

  private closePanel(): void {
    this.panel?.destroy();
    this.panel = null;
  }
}

// Keep palette import used for potential tinting in future tweaks.
void P;
