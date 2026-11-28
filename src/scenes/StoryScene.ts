/**
 * Reusable narrated cutscene: painted-gradient sky, stylised figures
 * (optionally silhouetted), and a typewriter text box. Click / Space / Enter
 * to advance, Esc to skip.
 */
import Phaser from 'phaser';
import { CSS, PALETTE as P } from '../art/palette';
import type { Backdrop, Figure, StoryPage } from '../data/dialogue';
import { makeFrame, textStyle } from '../ui/Ui';
import { Synth } from '../audio/synth';

export interface StoryData {
  pages: StoryPage[];
  next: string;
  nextData?: object;
  /** Optional drone root/mood change for the sequence. */
  mood?: number;
}

const SKY: Record<Backdrop, string> = {
  ashram: 'sky_day',
  forest: 'sky_day',
  dusk: 'sky_dusk',
  sky: 'sky_dusk',
  night: 'sky_night',
  vision: 'sky_vision',
  deep: 'sky_forest_deep',
};

const FIGURE_TEX: Record<Figure['kind'], string> = {
  rama: 'rama_idle0',
  lakshmana: 'lak_idle0',
  sita: 'sita_idle0',
  sage: 'sage_idle0',
  deer: 'deer_gold0',
  ravana: 'ravana_idle0',
  mendicant: 'ravana_idle0',
  chariot: 'chariot',
  vulture: 'vulture',
  hut: 'hut',
  rekha: 'rekha',
  maricha: 'maricha_idle0',
};

export class StoryScene extends Phaser.Scene {
  private data_!: StoryData;
  private index = 0;
  private layer!: Phaser.GameObjects.Container;
  private textObj!: Phaser.GameObjects.Text;
  private speakerObj!: Phaser.GameObjects.Text;
  private fullText = '';
  private shown = 0;
  private typeTimer = 0;
  private advancing = false;

  constructor() {
    super('StoryScene');
  }

  init(data: StoryData): void {
    this.data_ = data;
    this.index = 0;
  }

  create(): void {
    const cam = this.cameras.main;
    const W = cam.width;
    const H = cam.height;
    this.layer = this.add.container(0, 0);

    makeFrame(this, 80, H - 200, W - 160, 160);
    this.speakerObj = this.add.text(110, H - 186, '', textStyle(22, CSS.saffron));
    this.textObj = this.add.text(110, H - 150, '', textStyle(24, CSS.ivory, { wordWrap: { width: W - 220 } }));
    this.add.text(W - 100, H - 56, 'Click or Space to continue · Esc to skip', textStyle(14, CSS.gold)).setOrigin(1, 0.5).setAlpha(0.8);

    this.input.on('pointerdown', () => this.advance());
    this.input.keyboard?.on('keydown-SPACE', () => this.advance());
    this.input.keyboard?.on('keydown-ENTER', () => this.advance());
    this.input.keyboard?.on('keydown-ESC', () => this.finish());

    if (this.data_.mood !== undefined && Synth.ready) Synth.startDrone(this.data_.mood > 0.5 ? 98 : 130.81, this.data_.mood);

    this.showPage();
    cam.fadeIn(500, 0x1b, 0x10, 0x35);
  }

  private showPage(): void {
    const page = this.data_.pages[this.index];
    const cam = this.cameras.main;
    const W = cam.width;
    const H = cam.height;
    this.layer.removeAll(true);

    this.layer.add(this.add.image(0, 0, SKY[page.backdrop]).setOrigin(0).setDisplaySize(W, H));
    const groundY = H - 230;
    const night = page.backdrop === 'night' || page.backdrop === 'deep';
    const hillColor = night ? 0x2a1a4a : page.backdrop === 'dusk' ? 0x52307a : P.hills;
    for (let i = 0; i < 4; i++) {
      this.layer.add(this.add.image(i * 420 - 60, groundY + 10, 'hill').setOrigin(0.5, 1).setTint(hillColor).setAlpha(0.85));
    }
    if (page.backdrop !== 'vision' && page.backdrop !== 'sky') {
      for (let i = 0; i < 7; i++) {
        const t = this.add.image(i * 230 - 60, groundY + 20, night ? 'tree_dark' : 'tree').setOrigin(0.5, 1).setScale(0.75);
        if (page.backdrop === 'dusk') t.setTint(0x6a4a7a);
        this.layer.add(t);
      }
      const ground = this.add.rectangle(W / 2, groundY + 20, W, 60, night ? 0x2a1a3a : P.darkLeaf).setOrigin(0.5, 0);
      this.layer.add(ground);
    } else if (page.backdrop === 'vision') {
      const glow = this.add.circle(W / 2, H * 0.4, 220, P.ivory, 0.35);
      this.layer.add(glow);
      this.tweens.add({ targets: glow, scale: 1.15, alpha: 0.5, yoyo: true, repeat: -1, duration: 1800, ease: 'Sine.easeInOut' });
    }

    for (const f of page.figures ?? []) {
      const tex = FIGURE_TEX[f.kind];
      const x = f.x * W;
      const y = f.y !== undefined ? f.y * H : groundY + 20;
      const img = this.add.image(x, y, tex).setOrigin(0.5, 1);
      const baseScale = (f.scale ?? 1) * (f.kind === 'hut' ? 1.2 : f.kind === 'maricha' ? 0.9 : 1.5);
      img.setScale(baseScale);
      if (f.flip) img.setFlipX(true);
      if (f.silhouette) img.setTint(P.night);
      if (f.kind === 'mendicant') img.setTint(f.silhouette ? P.night : 0x9a7a5a);
      this.layer.add(img);
      if (f.kind === 'chariot') {
        this.tweens.add({ targets: img, y: y - 80, x: x + 120, duration: 6000, ease: 'Sine.easeInOut' });
      }
      if (f.kind === 'vulture') {
        this.tweens.add({ targets: img, x: x + 160, y: y - 40, duration: 5000, ease: 'Sine.easeInOut' });
      }
      if (f.kind === 'deer') {
        this.tweens.add({ targets: img, alpha: 0.75, yoyo: true, repeat: -1, duration: 700 });
      }
    }

    this.speakerObj.setText(page.speaker ?? '');
    this.fullText = page.text;
    this.shown = 0;
    this.typeTimer = 0;
    this.textObj.setText('');
    this.advancing = false;
  }

  update(_: number, delta: number): void {
    if (this.shown < this.fullText.length) {
      this.typeTimer += delta;
      while (this.typeTimer > 18 && this.shown < this.fullText.length) {
        this.typeTimer -= 18;
        this.shown++;
      }
      this.textObj.setText(this.fullText.slice(0, this.shown));
    }
  }

  private advance(): void {
    if (this.advancing) return;
    Synth.unlock();
    if (this.shown < this.fullText.length) {
      this.shown = this.fullText.length;
      this.textObj.setText(this.fullText);
      return;
    }
    Synth.uiClick();
    this.index++;
    if (this.index >= this.data_.pages.length) this.finish();
    else this.showPage();
  }

  private finish(): void {
    if (this.advancing) return;
    this.advancing = true;
    this.cameras.main.fadeOut(400, 0x1b, 0x10, 0x35);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start(this.data_.next, this.data_.nextData ?? {});
    });
  }
}
