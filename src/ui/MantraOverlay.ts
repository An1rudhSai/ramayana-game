/**
 * The mantra rhythm prompt. The world freezes, a ring appears around Rama and
 * four Devanagari syllables travel inward on a drum beat. Beats are scheduled on
 * the AudioContext clock and syllable positions are computed from that same
 * clock, so sound and picture cannot drift apart.
 */
import Phaser from 'phaser';
import { CSS, PALETTE as P } from '../art/palette';
import { MANTRA } from '../config/balance';
import { Synth } from '../audio/synth';
import type { MantraParams } from '../systems/Dharma';
import {
  ASTRA_NAMES,
  advanceMantraTime,
  createMantraSequence,
  handleMantraInput,
  mantraComplete,
  mantraQuality,
  startMantraRun,
  syllableProgress,
  type AstraId,
  type Judgement,
  type MantraKey,
  type MantraRunState,
  type Syllable,
} from '../systems/Mantra';
import { FONT_DEVA, textStyle } from './Ui';
import { TUTORIAL } from '../data/dialogue';

const DIR: Record<MantraKey, [number, number]> = { W: [0, -1], A: [-1, 0], S: [0, 1], D: [1, 0] };
const RING_R = 92;
const START_R = 380;

interface SylView {
  data: Syllable;
  node: Phaser.GameObjects.Container;
  judged: Judgement | null;
  judgedAt: number;
}

export class MantraOverlay {
  active = false;
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container | null = null;
  private ring!: Phaser.GameObjects.Graphics;
  private syls: SylView[] = [];
  private run!: MantraRunState;
  private t0 = 0;
  private cx = 0;
  private cy = 0;
  private onDone: ((quality: number) => void) | null = null;
  private finishing = false;
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;
  private resultText: Phaser.GameObjects.Text | null = null;
  private beatFlashUntil = 0;
  private lastBeatIndex = -1;
  private beatTimes: number[] = [];
  private jitter = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  start(astra: AstraId, params: MantraParams, screenX: number, screenY: number, onDone: (q: number) => void, showHelp: boolean): void {
    if (this.active) return;
    this.active = true;
    this.finishing = false;
    this.onDone = onDone;
    this.cx = screenX;
    this.cy = screenY;
    this.jitter = params.jitterPx;
    const seq = createMantraSequence(astra, params, Math.floor(Math.random() * 100000));
    this.run = startMantraRun(seq);

    const cam = this.scene.cameras.main;
    this.root = this.scene.add.container(0, 0).setScrollFactor(0).setDepth(300);
    const dim = this.scene.add.rectangle(cam.width / 2, cam.height / 2, cam.width, cam.height, P.night, 0.55);
    this.root.add(dim);
    this.ring = this.scene.add.graphics();
    this.root.add(this.ring);

    const title = this.scene.add.text(cam.width / 2, 80, ASTRA_NAMES[astra], textStyle(34, CSS.gold)).setOrigin(0.5);
    this.root.add(title);
    if (showHelp) {
      this.root.add(this.scene.add.text(cam.width / 2, 122, TUTORIAL.mantra, textStyle(18, CSS.ivory)).setOrigin(0.5));
    }

    for (const s of seq.syllables) {
      const glyph = this.scene.add
        .text(0, -6, s.glyph, { fontFamily: FONT_DEVA, fontSize: '44px', color: CSS.ivory, stroke: CSS.night, strokeThickness: 5 })
        .setOrigin(0.5, 1);
      const roman = this.scene.add.text(0, 0, s.roman, textStyle(16, CSS.saffron)).setOrigin(0.5, 0);
      const keyBg = this.scene.add.graphics();
      keyBg.fillStyle(P.indigo, 1);
      keyBg.fillRoundedRect(-16, 24, 32, 28, 6);
      keyBg.lineStyle(2, P.gold);
      keyBg.strokeRoundedRect(-16, 24, 32, 28, 6);
      const key = this.scene.add.text(0, 38, s.key, textStyle(20, CSS.ivory)).setOrigin(0.5);
      const node = this.scene.add.container(this.cx, this.cy, [glyph, roman, keyBg, key]).setAlpha(0);
      this.root.add(node);
      this.syls.push({ data: s, node, judged: null, judgedAt: 0 });
    }

    // Schedule drums on the audio clock.
    Synth.unlock();
    this.t0 = Synth.now() + 0.05;
    this.beatTimes = [];
    for (let i = 0; i < MANTRA.countInBeats; i++) {
      const t = MANTRA.leadInMs / 1000 + (i * params.beatMs) / 1000;
      Synth.drum(this.t0 + t, 'na', 0.7);
      this.beatTimes.push(t * 1000);
    }
    for (const s of seq.syllables) {
      Synth.drum(this.t0 + s.timeMs / 1000, 'dha', 1);
      this.beatTimes.push(s.timeMs);
    }

    this.keyHandler = (e: KeyboardEvent) => {
      const k = e.key.toUpperCase();
      if (k !== 'W' && k !== 'A' && k !== 'S' && k !== 'D') return;
      if (this.finishing) return;
      const nowMs = (Synth.now() - this.t0) * 1000;
      const res = handleMantraInput(this.run, k as MantraKey, nowMs);
      if (res.judgement === null) return;
      this.run = res.state;
      this.markJudged(res.syllableIndex, res.judgement);
    };
    window.addEventListener('keydown', this.keyHandler);
  }

  private markJudged(index: number, j: Judgement): void {
    const v = this.syls[index];
    if (!v || v.judged) return;
    v.judged = j;
    v.judgedAt = Synth.now();
    Synth.chime(j);
    const label = j === 'perfect' ? 'Perfect' : j === 'good' ? 'Good' : 'Miss';
    const color = j === 'perfect' ? CSS.gold : j === 'good' ? CSS.saffron : CSS.vermilion;
    const t = this.scene.add.text(v.node.x, v.node.y - 70, label, textStyle(22, color)).setOrigin(0.5);
    this.root!.add(t);
    this.scene.tweens.add({ targets: t, y: t.y - 30, alpha: 0, duration: 600, onComplete: () => t.destroy() });
    if (j === 'perfect') this.beatFlashUntil = Synth.now() + 0.15;
  }

  update(): void {
    if (!this.active || !this.root) return;
    const nowMs = (Synth.now() - this.t0) * 1000;
    const params = this.run.sequence.params;

    if (!this.finishing) {
      const adv = advanceMantraTime(this.run, nowMs);
      if (adv.missed > 0) {
        const startIdx = this.run.index;
        this.run = adv.state;
        for (let i = 0; i < adv.missed; i++) this.markJudged(startIdx + i, 'miss');
      }
      if (mantraComplete(this.run)) this.finish();
    }

    // Beat pulse on the ring
    let beatIdx = -1;
    for (let i = 0; i < this.beatTimes.length; i++) if (nowMs >= this.beatTimes[i]) beatIdx = i;
    if (beatIdx !== this.lastBeatIndex) {
      this.lastBeatIndex = beatIdx;
      this.beatFlashUntil = Math.max(this.beatFlashUntil, Synth.now() + 0.1);
    }
    const flash = Synth.now() < this.beatFlashUntil;
    this.ring.clear();
    this.ring.lineStyle(flash ? 6 : 3, flash ? P.gold : P.saffron, 0.95);
    this.ring.strokeCircle(this.cx, this.cy, RING_R + (flash ? 6 : 0));
    this.ring.lineStyle(1, P.gold, 0.4);
    this.ring.strokeCircle(this.cx, this.cy, RING_R + 18);
    this.ring.strokeCircle(this.cx, this.cy, START_R);
    // lotus marks at the four approach directions
    for (const [k, [dx, dy]] of Object.entries(DIR) as Array<[MantraKey, [number, number]]>) {
      void k;
      this.ring.fillStyle(P.gold, 0.6);
      this.ring.fillCircle(this.cx + dx * (RING_R + 18), this.cy + dy * (RING_R + 18), 4);
    }

    for (const v of this.syls) {
      const p = syllableProgress(v.data, nowMs, params);
      if (p <= 0) {
        v.node.setAlpha(0);
        continue;
      }
      const [dx, dy] = DIR[v.data.key];
      const r = START_R - (START_R - RING_R) * Math.min(p, 1);
      const jx = this.jitter ? (Math.random() - 0.5) * this.jitter * 2 : 0;
      const jy = this.jitter ? (Math.random() - 0.5) * this.jitter * 2 : 0;
      v.node.setPosition(this.cx + dx * r + jx, this.cy + dy * r + jy);
      const near = 1 - Math.min(1, Math.abs(1 - p) * 3);
      v.node.setScale(0.8 + 0.4 * near);
      if (v.judged) {
        const since = Synth.now() - v.judgedAt;
        v.node.setAlpha(Math.max(0, 1 - since * 3));
        v.node.setScale(1 + since * 2);
      } else {
        v.node.setAlpha(Math.min(1, p * 3));
      }
    }
  }

  private finish(): void {
    if (this.finishing) return;
    this.finishing = true;
    const quality = mantraQuality(this.run.judgements);
    const cam = this.scene.cameras.main;
    const label = quality >= 0.95 ? 'Flawless' : quality >= 0.6 ? 'Steady' : quality > 0 ? 'Wavering' : 'The mantra fizzles';
    const color = quality >= 0.95 ? CSS.gold : quality > 0 ? CSS.saffron : CSS.vermilion;
    this.resultText = this.scene.add.text(cam.width / 2, cam.height - 140, label, textStyle(30, color)).setOrigin(0.5);
    this.root!.add(this.resultText);
    if (quality > 0) Synth.drum(Synth.now() + 0.05, 'tin', 1);
    this.scene.time.delayedCall(650, () => this.end(quality));
  }

  private end(quality: number): void {
    if (this.keyHandler) window.removeEventListener('keydown', this.keyHandler);
    this.keyHandler = null;
    this.root?.destroy();
    this.root = null;
    this.syls = [];
    this.active = false;
    this.lastBeatIndex = -1;
    const cb = this.onDone;
    this.onDone = null;
    cb?.(quality);
  }

  /** Abort (e.g. scene shutdown). */
  dispose(): void {
    if (this.keyHandler) window.removeEventListener('keydown', this.keyHandler);
    this.keyHandler = null;
    this.root?.destroy();
    this.root = null;
    this.active = false;
  }
}
