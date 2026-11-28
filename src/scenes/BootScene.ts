import Phaser from 'phaser';
import { createAnimations, generateAllTextures } from '../art/textures';
import { Synth } from '../audio/synth';
import { GameState } from '../state/GameState';
import { CSS } from '../art/palette';
import { textStyle } from '../ui/Ui';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create(): void {
    const cam = this.cameras.main;
    this.add.text(cam.width / 2, cam.height / 2, 'Preparing the forest…', textStyle(26, CSS.gold)).setOrigin(0.5);

    // Audio can only start after a user gesture; unlock on the first one anywhere.
    const unlock = () => Synth.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    Synth.setSettings(GameState.settings);

    // Generate everything on the next tick so the loading text is visible.
    this.time.delayedCall(10, () => {
      generateAllTextures(this);
      createAnimations(this);
      this.scene.start('TitleScene');
    });
  }
}
