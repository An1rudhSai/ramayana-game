/**
 * All audio is synthesized with the Web Audio API. No files.
 * - tanpura-like drone (detuned saws + sines, slow filter sweep)
 * - tabla/mridangam-ish percussion (pitched noise + sine thump)
 * - bow twang (Karplus–Strong-ish plucked string), whoosh, thuds, bell
 * Mantra beats are scheduled on AudioContext.currentTime for exact sync.
 */
import type { Settings } from '../systems/Checkpoint';

type Ctx = AudioContext;

class SynthEngine {
  private ctx: Ctx | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private drone: { nodes: AudioNode[]; gain: GainNode; filter: BiquadFilterNode; lfo: OscillatorNode } | null = null;
  private dhyanaDrone: { osc: OscillatorNode; gain: GainNode } | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private settings: Settings = { master: 0.8, music: 0.6, sfx: 0.9, screenShake: true, assist: false };
  private unlocked = false;

  /** Create the context lazily; browsers require a user gesture before sound. */
  ensure(): Ctx | null {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.music = this.ctx.createGain();
      this.sfx = this.ctx.createGain();
      this.music.connect(this.master);
      this.sfx.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.applyVolumes();
      this.noiseBuffer = this.makeNoise();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  /** Call from a pointer/key handler. */
  unlock(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    this.unlocked = true;
  }

  get ready(): boolean {
    return !!this.ctx && this.unlocked && this.ctx.state === 'running';
  }

  now(): number {
    return this.ctx ? this.ctx.currentTime : performance.now() / 1000;
  }

  setSettings(s: Settings): void {
    this.settings = s;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    this.master.gain.value = this.settings.master;
    this.music.gain.value = this.settings.music;
    this.sfx.gain.value = this.settings.sfx;
  }

  private makeNoise(): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 1.0, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // ---------------------------------------------------------------- drone

  /** Tanpura-like drone. mood 0 = warm forest, 1 = dark/eerie. */
  startDrone(rootHz = 130.81, mood = 0): void {
    const ctx = this.ensure();
    if (!ctx) return;
    this.stopDrone(0.5);
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 600;
    filter.Q.value = 1.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 250;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();

    const nodes: AudioNode[] = [];
    const intervals = mood > 0.5 ? [1, 1.5, 2, 0.5, 1.189] : [1, 1.5, 2, 0.5, 2.0];
    intervals.forEach((ratio, i) => {
      const osc = ctx.createOscillator();
      osc.type = i < 2 ? 'sawtooth' : 'sine';
      osc.frequency.value = rootHz * ratio;
      osc.detune.value = (i % 2 === 0 ? 1 : -1) * (3 + i * 2);
      const g = ctx.createGain();
      g.gain.value = i < 2 ? 0.12 : 0.18;
      osc.connect(g).connect(filter);
      osc.start();
      nodes.push(osc);
    });
    filter.connect(gain).connect(this.music);
    gain.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 2.5);
    this.drone = { nodes, gain, filter, lfo };
  }

  stopDrone(fade = 1): void {
    if (!this.drone || !this.ctx) return;
    const d = this.drone;
    const t = this.ctx.currentTime;
    d.gain.gain.cancelScheduledValues(t);
    d.gain.gain.setValueAtTime(d.gain.gain.value, t);
    d.gain.gain.linearRampToValueAtTime(0, t + fade);
    setTimeout(() => {
      d.nodes.forEach((n) => (n as OscillatorNode).stop());
      d.lfo.stop();
      d.gain.disconnect();
    }, fade * 1000 + 50);
    this.drone = null;
  }

  /** Low drone under Dhyana slow-motion. */
  setDhyana(on: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (on && !this.dhyanaDrone) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 55;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(gain).connect(this.sfx);
      osc.start();
      gain.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 0.15);
      this.dhyanaDrone = { osc, gain };
      if (this.drone) this.drone.filter.frequency.setTargetAtTime(220, ctx.currentTime, 0.1);
    } else if (!on && this.dhyanaDrone) {
      const d = this.dhyanaDrone;
      d.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      setTimeout(() => {
        d.osc.stop();
        d.gain.disconnect();
      }, 300);
      this.dhyanaDrone = null;
      if (this.drone) this.drone.filter.frequency.setTargetAtTime(600, ctx.currentTime, 0.2);
    }
  }

  // ---------------------------------------------------------------- sfx helpers

  private env(gain: GainNode, t: number, a: number, peak: number, d: number): void {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + a);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  private noise(t: number, dur: number, peak: number, filterHz: number, q = 1, type: BiquadFilterType = 'bandpass'): void {
    const ctx = this.ctx!;
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterHz;
    f.Q.value = q;
    const g = ctx.createGain();
    this.env(g, t, 0.005, peak, dur);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  private tone(
    t: number,
    freq: number,
    dur: number,
    peak: number,
    type: OscillatorType = 'sine',
    freqEnd?: number,
    dest: AudioNode = this.sfx,
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    const g = ctx.createGain();
    this.env(g, t, 0.004, peak, dur);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  // ---------------------------------------------------------------- game sfx

  /** Bowstring creak while drawing, pitched by draw level. */
  drawCreak(level: number): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    this.noise(t, 0.06, 0.03 + level * 0.03, 900 + level * 1600, 6);
  }

  /** Plucked-string twang on release. */
  twang(power: number): void {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    // Karplus-Strong style: short noise burst through a feedback delay.
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer!;
    const burst = ctx.createGain();
    burst.gain.setValueAtTime(1, t);
    burst.gain.exponentialRampToValueAtTime(0.0001, t + 0.015);
    const delay = ctx.createDelay();
    const freq = 140 + power * 90;
    delay.delayTime.value = 1 / freq;
    const fb = ctx.createGain();
    fb.gain.value = 0.93;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2200;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.5, t);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    src.connect(burst).connect(delay);
    delay.connect(lp).connect(fb).connect(delay);
    delay.connect(out).connect(this.sfx);
    src.start(t);
    src.stop(t + 0.05);
    setTimeout(() => out.disconnect(), 1200);
    this.whoosh(power);
  }

  whoosh(power = 1): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    this.noise(t, 0.18 + power * 0.1, 0.25, 1200 + power * 1000, 1.2);
  }

  /** Arrow / sword impact thud. */
  thud(heavy = false): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    this.tone(t, heavy ? 120 : 180, 0.12, 0.6, 'sine', 40);
    this.noise(t, 0.08, 0.3, heavy ? 500 : 1500, 0.8);
  }

  /** Soft bell for perfect release. */
  bell(): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    [1046.5, 1568, 2093].forEach((f, i) => this.tone(t + i * 0.01, f, 0.7 - i * 0.15, 0.18 - i * 0.04));
  }

  /** Mantra judgement chime. */
  chime(quality: 'perfect' | 'good' | 'miss'): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    if (quality === 'perfect') {
      this.tone(t, 880, 0.3, 0.25);
      this.tone(t, 1320, 0.3, 0.15);
    } else if (quality === 'good') {
      this.tone(t, 660, 0.25, 0.2);
    } else {
      this.tone(t, 160, 0.25, 0.25, 'square', 90);
    }
  }

  sword(): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    this.noise(t, 0.14, 0.3, 2800, 2, 'highpass');
    this.tone(t, 900, 0.08, 0.1, 'triangle', 300);
  }

  hurt(): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    this.tone(t, 220, 0.25, 0.4, 'triangle', 90);
    this.noise(t, 0.12, 0.3, 700, 1);
  }

  smoke(): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    this.noise(t, 0.5, 0.25, 400, 0.7, 'lowpass');
  }

  roll(): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    this.noise(t, 0.2, 0.15, 500, 0.8, 'lowpass');
  }

  jump(): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    this.tone(t, 300, 0.12, 0.08, 'triangle', 520);
  }

  explosion(): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    this.tone(t, 90, 0.6, 0.8, 'sine', 30);
    this.noise(t, 0.7, 0.6, 300, 0.5, 'lowpass');
    this.noise(t, 0.3, 0.3, 3000, 0.5, 'highpass');
  }

  gust(): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    this.noise(t, 1.1, 0.5, 600, 0.6, 'bandpass');
    this.noise(t + 0.1, 0.9, 0.3, 1800, 0.8, 'bandpass');
  }

  shimmer(): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    [1760, 2217, 2637, 3520].forEach((f, i) => this.tone(t + i * 0.06, f, 0.35, 0.08));
  }

  uiClick(): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    this.tone(t, 700, 0.08, 0.12, 'triangle', 500);
  }

  bless(): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(t + i * 0.12, f, 0.8, 0.15));
  }

  roar(): void {
    if (!this.ready) return;
    const t = this.ctx!.currentTime;
    this.tone(t, 110, 0.8, 0.5, 'sawtooth', 60);
    this.noise(t, 0.8, 0.4, 250, 0.6, 'lowpass');
  }

  // ---------------------------------------------------------------- percussion

  /**
   * Tabla / mridangam-style hit at an absolute AudioContext time.
   * kind: 'dha' (low resonant), 'na' (high crisp), 'tin' (ring)
   */
  drum(at: number, kind: 'dha' | 'na' | 'tin' = 'dha', vol = 1): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = Math.max(at, ctx.currentTime);
    if (kind === 'dha') {
      this.tone(t, 160, 0.28, 0.7 * vol, 'sine', 70, this.music);
      this.noise(t, 0.05, 0.25 * vol, 900, 1);
    } else if (kind === 'na') {
      this.tone(t, 520, 0.09, 0.35 * vol, 'triangle', 380, this.music);
      this.noise(t, 0.04, 0.3 * vol, 2500, 2);
    } else {
      this.tone(t, 740, 0.35, 0.3 * vol, 'sine', 720, this.music);
      this.noise(t, 0.03, 0.15 * vol, 3000, 3);
    }
  }
}

export const Synth = new SynthEngine();
