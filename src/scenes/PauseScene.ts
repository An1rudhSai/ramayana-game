import Phaser from 'phaser';
import { CSS } from '../art/palette';
import { GameState } from '../state/GameState';
import { makeButton, makeDim, makeFrame, textStyle } from '../ui/Ui';
import { buildControlsPanel, buildSettingsPanel } from '../ui/SettingsPanel';
import { Synth } from '../audio/synth';

export interface PauseData {
  level: string;
}

export class PauseScene extends Phaser.Scene {
  private level = '';
  private panel: Phaser.GameObjects.Container | null = null;
  private menu!: Phaser.GameObjects.Container;

  constructor() {
    super('PauseScene');
  }

  init(data: PauseData): void {
    this.level = data.level;
  }

  create(): void {
    const cam = this.cameras.main;
    makeDim(this, 0.55);
    const frame = makeFrame(this, -170, -230, 340, 460);
    const title = this.add.text(0, -190, 'Paused', textStyle(34, CSS.gold)).setOrigin(0.5);
    const buttons = [
      makeButton(this, 0, -120, 'Resume', () => this.resume()),
      makeButton(this, 0, -56, 'Restart from checkpoint', () => this.restart(), 260, 52),
      makeButton(this, 0, 8, 'Controls', () => this.open(buildControlsPanel(this, () => this.close()))),
      makeButton(this, 0, 72, 'Volume & settings', () => this.open(buildSettingsPanel(this, () => this.close()))),
      makeButton(this, 0, 136, 'Quit to title', () => this.quit()),
    ];
    this.menu = this.add.container(cam.width / 2, cam.height / 2, [frame, title, ...buttons.map((b) => b.container)]);
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.panel) this.close();
      else this.resume();
    });
  }

  private open(p: Phaser.GameObjects.Container): void {
    this.close();
    this.panel = p;
    this.menu.setVisible(false);
  }

  private close(): void {
    this.panel?.destroy();
    this.panel = null;
    this.menu.setVisible(true);
  }

  private resume(): void {
    this.scene.resume(this.level);
    this.scene.stop();
  }

  private restart(): void {
    const cp = GameState.checkpoint;
    this.scene.stop(this.level);
    this.scene.stop('HUDScene');
    this.scene.start(this.level, { checkpointIndex: cp?.index ?? 0 });
    this.scene.stop();
  }

  private quit(): void {
    Synth.stopDrone(0.5);
    this.scene.stop(this.level);
    this.scene.stop('HUDScene');
    this.scene.start('TitleScene');
    this.scene.stop();
  }
}
