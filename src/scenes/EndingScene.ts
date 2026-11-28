/**
 * Results screen after the ending cutscene.
 */
import Phaser from 'phaser';
import { CSS, PALETTE as P } from '../art/palette';
import { GameState } from '../state/GameState';
import { accuracy, clearCheckpoint, formatTime } from '../systems/Checkpoint';
import { endingLine } from '../systems/Dharma';
import { makeButton, makeFrame, textStyle } from '../ui/Ui';
import { RESULTS } from '../data/dialogue';
import { Synth } from '../audio/synth';

export class EndingScene extends Phaser.Scene {
  constructor() {
    super('EndingScene');
  }

  create(): void {
    const cam = this.cameras.main;
    const W = cam.width;
    const H = cam.height;
    clearCheckpoint();
    this.add.image(0, 0, 'sky_night').setOrigin(0).setDisplaySize(W, H);
    for (let i = 0; i < 7; i++) this.add.image(i * 230 - 60, H + 10, 'tree_dark').setOrigin(0.5, 1).setScale(0.8).setAlpha(0.8);
    this.add.image(W / 2 - 300, H - 40, 'rama_idle0').setOrigin(0.5, 1).setScale(1.5).setTint(P.night);
    this.add.image(W / 2 - 380, H - 40, 'lak_idle0').setOrigin(0.5, 1).setScale(1.4).setTint(P.night);

    makeFrame(this, W / 2 - 320, 70, 640, 500);
    this.add.text(W / 2, 112, RESULTS.title, textStyle(38, CSS.gold)).setOrigin(0.5);

    const s = GameState.stats;
    const rows: Array<[string, string]> = [
      [RESULTS.labels.time, formatTime(s.timeMs)],
      [RESULTS.labels.accuracy, `${Math.round(accuracy(s) * 100)}%  (${s.hits} / ${s.shots})`],
      [RESULTS.labels.perfects, `${s.perfects}`],
      [RESULTS.labels.spared, `${s.spared}`],
      [RESULTS.labels.dharma, `${Math.round(GameState.dharma)}`],
    ];
    rows.forEach(([label, value], i) => {
      const y = 180 + i * 48;
      this.add.text(W / 2 - 260, y, label, textStyle(24, CSS.ivory)).setOrigin(0, 0.5);
      this.add.text(W / 2 + 260, y, value, textStyle(24, CSS.saffron)).setOrigin(1, 0.5);
    });
    const flame = this.add.image(W / 2, 450, 'flame').setScale(1.2 + GameState.dharma / 100);
    this.tweens.add({ targets: flame, scaleX: flame.scaleX * 1.05, scaleY: flame.scaleY * 0.95, yoyo: true, repeat: -1, duration: 300 });
    this.add.text(W / 2, 505, endingLine(GameState.dharma), textStyle(24, CSS.gold, { fontStyle: 'italic', wordWrap: { width: 580 }, align: 'center' })).setOrigin(0.5);
    this.add.text(W / 2, 545, RESULTS.thanks, textStyle(15, CSS.ivory)).setOrigin(0.5).setAlpha(0.8);

    makeButton(this, W / 2, 630, 'Return to title', () => {
      Synth.stopDrone(0.6);
      this.scene.start('TitleScene');
    });
    cam.fadeIn(800, 0x1b, 0x10, 0x35);
  }
}
