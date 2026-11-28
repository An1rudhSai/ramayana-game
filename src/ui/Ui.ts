/**
 * Small UI kit: decorative frames with a lotus/paisley border drawn in code,
 * buttons, sliders and toggles. Used by Title, Pause, HUD and Story scenes.
 */
import Phaser from 'phaser';
import { CSS, PALETTE as P } from '../art/palette';
import { Synth } from '../audio/synth';

export const FONT = 'Georgia, "Times New Roman", "Noto Serif", serif';
export const FONT_DEVA = '"Noto Sans Devanagari", "Devanagari Sangam MN", "Kohinoor Devanagari", "Mangal", sans-serif';

export function textStyle(size: number, color = CSS.ivory, extra: Phaser.Types.GameObjects.Text.TextStyle = {}): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color,
    stroke: CSS.night,
    strokeThickness: Math.max(2, Math.round(size / 9)),
    ...extra,
  };
}

export interface FrameOptions {
  fill?: number;
  fillAlpha?: number;
  border?: number;
  motif?: boolean; // paisley/lotus motif along the edge
  radius?: number;
}

/** Draw a decorative frame into a Graphics object (already positioned by the caller). */
export function drawFrame(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, opts: FrameOptions = {}): void {
  const fill = opts.fill ?? P.night;
  const fillAlpha = opts.fillAlpha ?? 0.88;
  const border = opts.border ?? P.gold;
  const radius = opts.radius ?? 10;
  g.fillStyle(fill, fillAlpha);
  g.fillRoundedRect(x, y, w, h, radius);
  g.lineStyle(3, border, 1);
  g.strokeRoundedRect(x, y, w, h, radius);
  g.lineStyle(1, border, 0.6);
  g.strokeRoundedRect(x + 6, y + 6, w - 12, h - 12, Math.max(2, radius - 4));
  if (opts.motif !== false) {
    // Lotus-bud motif: small teardrops along top and bottom edges, dots on sides.
    g.fillStyle(border, 0.9);
    const step = 22;
    for (let px = x + 18; px < x + w - 12; px += step) {
      g.fillEllipse(px, y + 3, 6, 5);
      g.fillTriangle(px - 3, y + 3, px + 3, y + 3, px, y - 3);
      g.fillEllipse(px, y + h - 3, 6, 5);
      g.fillTriangle(px - 3, y + h - 3, px + 3, y + h - 3, px, y + h + 3);
    }
    for (let py = y + 18; py < y + h - 12; py += step) {
      g.fillCircle(x + 3, py, 2.5);
      g.fillCircle(x + w - 3, py, 2.5);
    }
    // Corner lotuses
    for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
      g.fillStyle(P.vermilion, 1);
      g.fillCircle(cx, cy, 7);
      g.fillStyle(border, 1);
      g.fillCircle(cx, cy, 4);
    }
  }
}

export function makeFrame(scene: Phaser.Scene, x: number, y: number, w: number, h: number, opts: FrameOptions = {}): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  drawFrame(g, x, y, w, h, opts);
  return g;
}

export interface Button {
  container: Phaser.GameObjects.Container;
  setLabel(text: string): void;
  setEnabled(on: boolean): void;
  destroy(): void;
}

export function makeButton(scene: Phaser.Scene, x: number, y: number, label: string, onClick: () => void, width = 260, height = 52): Button {
  const g = scene.add.graphics();
  const draw = (hover: boolean) => {
    g.clear();
    g.fillStyle(hover ? P.saffron : P.indigo, 0.95);
    g.fillRoundedRect(-width / 2, -height / 2, width, height, 10);
    g.lineStyle(2, P.gold, 1);
    g.strokeRoundedRect(-width / 2, -height / 2, width, height, 10);
    g.fillStyle(P.gold, 1);
    g.fillCircle(-width / 2 + 12, 0, 3);
    g.fillCircle(width / 2 - 12, 0, 3);
  };
  draw(false);
  const text = scene.add.text(0, 0, label, textStyle(24, CSS.ivory)).setOrigin(0.5);
  const container = scene.add.container(x, y, [g, text]);
  const zone = scene.add.zone(0, 0, width, height).setInteractive({ useHandCursor: true });
  container.add(zone);
  let enabled = true;
  zone.on('pointerover', () => enabled && draw(true));
  zone.on('pointerout', () => draw(false));
  zone.on('pointerdown', () => {
    if (!enabled) return;
    Synth.unlock();
    Synth.uiClick();
    onClick();
  });
  return {
    container,
    setLabel: (t) => text.setText(t),
    setEnabled: (on) => {
      enabled = on;
      container.setAlpha(on ? 1 : 0.4);
    },
    destroy: () => container.destroy(),
  };
}

export function makeSlider(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  value: number,
  onChange: (v: number) => void,
  width = 200,
  labelX = -width / 2 - 250,
): Phaser.GameObjects.Container {
  const lbl = scene.add.text(labelX, 0, label, textStyle(20)).setOrigin(0, 0.5);
  const track = scene.add.graphics();
  track.fillStyle(P.ivory, 0.25);
  track.fillRoundedRect(-width / 2, -4, width, 8, 4);
  const fill = scene.add.graphics();
  const knob = scene.add.circle(0, 0, 11, P.gold).setStrokeStyle(2, P.night);
  const redraw = (v: number) => {
    fill.clear();
    fill.fillStyle(P.saffron, 1);
    fill.fillRoundedRect(-width / 2, -4, width * v, 8, 4);
    knob.x = -width / 2 + width * v;
  };
  redraw(value);
  const container = scene.add.container(x, y, [lbl, track, fill, knob]);
  const zone = scene.add.zone(0, 0, width + 24, 32).setInteractive({ useHandCursor: true });
  container.add(zone);
  let dragging = false;
  const setFromPointer = (p: Phaser.Input.Pointer) => {
    const local = p.x - (container.x + container.parentContainer?.x || container.x);
    const v = Phaser.Math.Clamp((local + width / 2) / width, 0, 1);
    redraw(v);
    onChange(v);
  };
  zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
    dragging = true;
    setFromPointer(p);
  });
  scene.input.on('pointermove', (p: Phaser.Input.Pointer) => dragging && setFromPointer(p));
  scene.input.on('pointerup', () => (dragging = false));
  return container;
}

export function makeToggle(scene: Phaser.Scene, x: number, y: number, label: string, value: boolean, onChange: (v: boolean) => void, labelX = -350): Phaser.GameObjects.Container {
  const lbl = scene.add.text(labelX, 0, label, textStyle(20)).setOrigin(0, 0.5);
  const box = scene.add.graphics();
  const draw = (v: boolean) => {
    box.clear();
    box.fillStyle(v ? P.saffron : P.indigo, 1);
    box.fillRoundedRect(-24, -14, 48, 28, 8);
    box.lineStyle(2, P.gold);
    box.strokeRoundedRect(-24, -14, 48, 28, 8);
    box.fillStyle(P.ivory);
    box.fillCircle(v ? 10 : -10, 0, 9);
  };
  draw(value);
  const container = scene.add.container(x, y, [lbl, box]);
  const zone = scene.add.zone(0, 0, 60, 36).setInteractive({ useHandCursor: true });
  container.add(zone);
  let v = value;
  zone.on('pointerdown', () => {
    v = !v;
    draw(v);
    Synth.uiClick();
    onChange(v);
  });
  return container;
}

/** A dimming full-screen rectangle at scroll factor 0. */
export function makeDim(scene: Phaser.Scene, alpha = 0.6): Phaser.GameObjects.Rectangle {
  const cam = scene.cameras.main;
  return scene.add.rectangle(cam.width / 2, cam.height / 2, cam.width, cam.height, P.night, alpha).setScrollFactor(0);
}
