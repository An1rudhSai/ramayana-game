import Phaser from 'phaser';
import { RAMA, SCREEN } from './config/balance';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { StoryScene } from './scenes/StoryScene';
import { PanchavatiScene } from './scenes/PanchavatiScene';
import { DeerChaseScene } from './scenes/DeerChaseScene';
import { MarichaBossScene } from './scenes/MarichaBossScene';
import { EndingScene } from './scenes/EndingScene';
import { HUDScene } from './scenes/HUDScene';
import { PauseScene } from './scenes/PauseScene';
import { PALETTE } from './art/palette';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: SCREEN.width,
  height: SCREEN.height,
  backgroundColor: PALETTE.night,
  antialias: true,
  roundPixels: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: RAMA.gravity },
      debug: false,
    },
  },
  disableContextMenu: true,
  scene: [BootScene, TitleScene, StoryScene, PanchavatiScene, DeerChaseScene, MarichaBossScene, EndingScene, HUDScene, PauseScene],
};

const game = new Phaser.Game(config);

// Dev-only hook used by the automated play-test harness (see DECISIONS.md).
if (import.meta.env.DEV) {
  Promise.all([import('./state/GameState'), import('./audio/synth')]).then(([{ GameState }, { Synth }]) => {
    (window as unknown as { __RAMA__: unknown }).__RAMA__ = { game, GameState, Synth };
  });
}
