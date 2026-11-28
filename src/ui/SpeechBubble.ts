import Phaser from 'phaser';
import { CSS, PALETTE as P } from '../art/palette';
import { textStyle } from './Ui';

/** A short speech bubble that follows a target and fades. */
export class SpeechBubble {
  private container: Phaser.GameObjects.Container;
  private target: Phaser.GameObjects.Components.Transform;
  private until: number;
  destroyed = false;

  constructor(scene: Phaser.Scene, target: Phaser.GameObjects.Components.Transform, text: string, ms: number, offsetY = -110) {
    this.target = target;
    this.until = scene.time.now + ms;
    const t = scene.add.text(0, 0, text, textStyle(15, CSS.night, { stroke: undefined, strokeThickness: 0, wordWrap: { width: 260 } })).setOrigin(0.5, 1);
    const w = t.width + 20;
    const h = t.height + 14;
    const g = scene.add.graphics();
    g.fillStyle(P.ivory, 0.95);
    g.lineStyle(2, P.gold, 1);
    g.fillRoundedRect(-w / 2, -h - 8, w, h, 8);
    g.strokeRoundedRect(-w / 2, -h - 8, w, h, 8);
    g.fillTriangle(-6, -8, 6, -8, 0, 0);
    t.setY(-14);
    this.container = scene.add.container(target.x, target.y + offsetY, [g, t]).setDepth(45);
    this.offsetY = offsetY;
    scene.tweens.add({ targets: this.container, alpha: 0, delay: Math.max(0, ms - 300), duration: 300 });
  }
  private offsetY: number;

  update(now: number): boolean {
    if (this.destroyed) return false;
    if (!(this.target as unknown as Phaser.GameObjects.GameObject).active || now > this.until) {
      this.destroy();
      return false;
    }
    this.container.setPosition(this.target.x, this.target.y + this.offsetY);
    return true;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.container.destroy();
  }
}
