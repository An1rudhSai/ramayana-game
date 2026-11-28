import Phaser from 'phaser';
import { GameState } from '../state/GameState';
import { Synth } from '../audio/synth';
import { makeButton, makeFrame, makeSlider, makeToggle, textStyle } from './Ui';
import { CSS } from '../art/palette';
import { CONTROL_HELP } from '../config/controls';

/** Settings panel shared by Title and Pause. Returns a container to destroy on close. */
export function buildSettingsPanel(scene: Phaser.Scene, onClose: () => void): Phaser.GameObjects.Container {
  const cam = scene.cameras.main;
  const w = 620;
  const h = 460;
  const x = cam.width / 2;
  const y = cam.height / 2;
  const frame = makeFrame(scene, -w / 2, -h / 2, w, h, { fillAlpha: 0.97 });
  const title = scene.add.text(0, -h / 2 + 36, 'Settings', textStyle(32, CSS.gold)).setOrigin(0.5);
  const s = GameState.settings;
  const apply = () => Synth.setSettings(GameState.settings);
  const sx = 150; // slider/toggle column; labels sit in the left column
  const items = [
    makeSlider(scene, sx, -110, 'Master volume', s.master, (v) => {
      GameState.updateSettings({ master: v });
      apply();
    }),
    makeSlider(scene, sx, -50, 'Music volume', s.music, (v) => {
      GameState.updateSettings({ music: v });
      apply();
    }),
    makeSlider(scene, sx, 10, 'SFX volume', s.sfx, (v) => {
      GameState.updateSettings({ sfx: v });
      apply();
    }),
    makeToggle(scene, sx, 75, 'Screen shake', s.screenShake, (v) => GameState.updateSettings({ screenShake: v })),
    makeToggle(scene, sx, 125, 'Assist mode', s.assist, (v) => GameState.updateSettings({ assist: v })),
    scene.add.text(0, 160, 'Assist: wider mantra windows, half damage taken', textStyle(15, CSS.ivory)).setOrigin(0.5).setAlpha(0.8),
  ];
  const close = makeButton(scene, 0, h / 2 - 44, 'Back', onClose, 180, 44);
  const container = scene.add.container(x, y, [frame, title, ...items, close.container]);
  container.setScrollFactor(0).setDepth(2000);
  return container;
}

export function buildControlsPanel(scene: Phaser.Scene, onClose: () => void): Phaser.GameObjects.Container {
  const cam = scene.cameras.main;
  const w = 640;
  const h = 520;
  const frame = makeFrame(scene, -w / 2, -h / 2, w, h, { fillAlpha: 0.97 });
  const title = scene.add.text(0, -h / 2 + 36, 'Controls', textStyle(32, CSS.gold)).setOrigin(0.5);
  const rows: Phaser.GameObjects.GameObject[] = [];
  CONTROL_HELP.forEach(([key, action], i) => {
    const yy = -h / 2 + 80 + i * 30;
    rows.push(scene.add.text(-w / 2 + 40, yy, key, textStyle(18, CSS.saffron)).setOrigin(0, 0.5));
    rows.push(scene.add.text(w / 2 - 40, yy, action, textStyle(18)).setOrigin(1, 0.5));
  });
  const close = makeButton(scene, 0, h / 2 - 44, 'Back', onClose, 180, 44);
  const container = scene.add.container(cam.width / 2, cam.height / 2, [frame, title, ...rows, close.container]);
  container.setScrollFactor(0).setDepth(2000);
  return container;
}
