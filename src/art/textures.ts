/**
 * Procedural sprite generation. Every texture in the game is drawn here with
 * Phaser Graphics (flat shapes, bold outlines, gold accents) and baked to a
 * texture at boot. No files are loaded.
 */
import Phaser from 'phaser';
import { PALETTE as P } from './palette';

type G = Phaser.GameObjects.Graphics;

function gfx(scene: Phaser.Scene): G {
  return scene.make.graphics({ x: 0, y: 0 }, false);
}

function bake(g: G, key: string, w: number, h: number): void {
  g.generateTexture(key, w, h);
  g.destroy();
}

function shade(color: number, amt: number): number {
  const c = Phaser.Display.Color.IntegerToColor(color);
  const f = amt < 0 ? 1 + amt : 1;
  const add = amt > 0 ? amt * 255 : 0;
  const r = Math.min(255, Math.round(c.red * f + add));
  const gg = Math.min(255, Math.round(c.green * f + add));
  const b = Math.min(255, Math.round(c.blue * f + add));
  return Phaser.Display.Color.GetColor(r, gg, b);
}

const OUT = P.outline;
const LW = 2;

function circle(g: G, x: number, y: number, r: number, fill: number, outline = OUT, alpha = 1): void {
  g.fillStyle(fill, alpha);
  g.lineStyle(LW, outline, alpha);
  g.fillCircle(x, y, r);
  g.strokeCircle(x, y, r);
}

function rrect(g: G, x: number, y: number, w: number, h: number, r: number, fill: number, outline = OUT, alpha = 1): void {
  g.fillStyle(fill, alpha);
  g.lineStyle(LW, outline, alpha);
  g.fillRoundedRect(x, y, w, h, r);
  g.strokeRoundedRect(x, y, w, h, r);
}

function poly(g: G, pts: number[], fill: number, outline = OUT, alpha = 1): void {
  const points = [];
  for (let i = 0; i < pts.length; i += 2) points.push(new Phaser.Geom.Point(pts[i], pts[i + 1]));
  g.fillStyle(fill, alpha);
  g.lineStyle(LW, outline, alpha);
  g.fillPoints(points, true);
  g.strokePoints(points, true);
}

/** Thick limb with outline, round caps. */
function limb(g: G, x1: number, y1: number, x2: number, y2: number, w: number, fill: number, alpha = 1): void {
  g.lineStyle(w + LW * 2, OUT, alpha);
  g.lineBetween(x1, y1, x2, y2);
  g.fillStyle(OUT, alpha);
  g.fillCircle(x1, y1, (w + LW * 2) / 2);
  g.fillCircle(x2, y2, (w + LW * 2) / 2);
  g.lineStyle(w, fill, alpha);
  g.lineBetween(x1, y1, x2, y2);
  g.fillStyle(fill, alpha);
  g.fillCircle(x1, y1, w / 2);
  g.fillCircle(x2, y2, w / 2);
}

// ---------------------------------------------------------------------------
// Humanoid characters
// ---------------------------------------------------------------------------

export interface HumanoidStyle {
  skin: number;
  cloth: number; // lower garment
  clothAccent: number; // sash / trim
  hair: number;
  upper?: number; // upper garment (undefined = bare chest w/ sash)
  scale?: number;
  horns?: boolean;
  glowEyes?: boolean;
  crown?: boolean; // small gold crown/tiara
  beard?: boolean;
  longDress?: boolean; // sari
  robe?: boolean; // sage robe (full)
  child?: boolean;
  alpha?: number; // for shadow illusions
  armlets?: boolean;
  club?: boolean; // rakshasa weapon in attack frames
  bowOnBack?: boolean;
}

type PoseName =
  | 'idle0'
  | 'idle1'
  | 'run0'
  | 'run1'
  | 'run2'
  | 'run3'
  | 'draw'
  | 'hurt'
  | 'roll'
  | 'kneel'
  | 'attack0'
  | 'attack1'
  | 'pray'
  | 'wave';

interface Pose {
  bodyDy: number;
  lean: number; // horizontal shift of head/torso
  legL: [number, number]; // foot offsets from hip
  legR: [number, number];
  armL: [number, number]; // hand offsets from shoulder (back arm)
  armR: [number, number]; // (front arm)
  kneel?: boolean;
  roll?: boolean;
}

const POSES: Record<PoseName, Pose> = {
  idle0: { bodyDy: 0, lean: 0, legL: [-4, 26], legR: [5, 26], armL: [-4, 20], armR: [6, 20] },
  idle1: { bodyDy: 1.5, lean: 0, legL: [-4, 25], legR: [5, 25], armL: [-4, 19], armR: [6, 19] },
  run0: { bodyDy: -1, lean: 3, legL: [-12, 22], legR: [12, 24], armL: [10, 14], armR: [-10, 14] },
  run1: { bodyDy: 1, lean: 3, legL: [-3, 26], legR: [4, 24], armL: [2, 18], armR: [-2, 18] },
  run2: { bodyDy: -1, lean: 3, legL: [12, 24], legR: [-12, 22], armL: [-10, 14], armR: [10, 14] },
  run3: { bodyDy: 1, lean: 3, legL: [4, 24], legR: [-3, 26], armL: [-2, 18], armR: [2, 18] },
  draw: { bodyDy: 0, lean: 1, legL: [-8, 26], legR: [8, 26], armL: [16, 2], armR: [-2, 2] },
  hurt: { bodyDy: 1, lean: -5, legL: [-6, 26], legR: [8, 25], armL: [-8, 6], armR: [10, 4] },
  roll: { bodyDy: 14, lean: 0, legL: [-6, 8], legR: [6, 8], armL: [-6, 6], armR: [6, 6], roll: true },
  kneel: { bodyDy: 14, lean: 0, legL: [-8, 10], legR: [8, 10], armL: [-6, 14], armR: [6, 14], kneel: true },
  attack0: { bodyDy: 0, lean: -2, legL: [-8, 26], legR: [8, 26], armL: [-4, 20], armR: [-6, -14] },
  attack1: { bodyDy: 1, lean: 4, legL: [-6, 26], legR: [10, 25], armL: [-6, 18], armR: [18, 6] },
  pray: { bodyDy: 14, lean: 0, legL: [-10, 10], legR: [10, 10], armL: [4, 10], armR: [2, 10], kneel: true },
  wave: { bodyDy: 0, lean: 0, legL: [-4, 26], legR: [5, 26], armL: [-4, 20], armR: [10, -8] },
};

/** Draw a humanoid facing right into a w×h frame, feet at the bottom. */
function humanoid(g: G, style: HumanoidStyle, poseName: PoseName, w: number, h: number): void {
  const pose = POSES[poseName];
  const s = (style.scale ?? 1) * (style.child ? 0.7 : 1);
  const a = style.alpha ?? 1;
  const cx = w / 2;
  const footY = h - 3;
  const hipY = footY - 26 * s + pose.bodyDy * s;
  const shoulderY = hipY - 22 * s;
  const headR = 9 * s;
  const headY = shoulderY - headR - 3 * s;
  const lean = pose.lean * s;
  const limbW = 6 * s;

  if (pose.roll) {
    // Curled ball: cloth circle with head peeking.
    circle(g, cx, footY - 16 * s, 16 * s, style.cloth, OUT, a);
    circle(g, cx + 8 * s, footY - 22 * s, headR * 0.9, style.skin, OUT, a);
    return;
  }

  // Back arm
  limb(g, cx + lean - 6 * s, shoulderY + 2 * s, cx + lean - 6 * s + pose.armL[0] * s, shoulderY + 2 * s + pose.armL[1] * s, limbW, style.skin, a);

  // Legs
  if (pose.kneel) {
    // Folded legs
    rrect(g, cx - 14 * s, footY - 10 * s, 28 * s, 10 * s, 4 * s, style.cloth, OUT, a);
  } else if (style.longDress) {
    poly(g, [cx - 9 * s + lean, hipY, cx + 9 * s + lean, hipY, cx + 14 * s, footY, cx - 14 * s, footY], style.cloth, OUT, a);
    g.lineStyle(2, style.clothAccent, a);
    g.lineBetween(cx - 12 * s, footY - 4 * s, cx + 12 * s, footY - 4 * s);
  } else if (style.robe) {
    poly(g, [cx - 9 * s + lean, hipY, cx + 9 * s + lean, hipY, cx + 12 * s, footY, cx - 12 * s, footY], style.cloth, OUT, a);
  } else {
    limb(g, cx + lean - 3 * s, hipY, cx + pose.legL[0] * s, hipY + pose.legL[1] * s, limbW, style.skin, a);
    limb(g, cx + lean + 3 * s, hipY, cx + pose.legR[0] * s, hipY + pose.legR[1] * s, limbW, style.skin, a);
    // Dhoti
    rrect(g, cx + lean - 10 * s, hipY - 4 * s, 20 * s, 14 * s, 4 * s, style.cloth, OUT, a);
    g.fillStyle(style.clothAccent, a);
    g.fillRect(cx + lean - 10 * s, hipY + 6 * s, 20 * s, 3 * s);
  }

  // Torso
  const torsoColor = style.upper ?? style.skin;
  rrect(g, cx + lean - 9 * s, shoulderY - 2 * s, 18 * s, 24 * s, 6 * s, torsoColor, OUT, a);
  if (style.upper === undefined) {
    // sash across chest
    g.lineStyle(3 * s, style.clothAccent, a);
    g.lineBetween(cx + lean - 8 * s, shoulderY + 2 * s, cx + lean + 8 * s, shoulderY + 18 * s);
  } else {
    g.lineStyle(2, style.clothAccent, a);
    g.lineBetween(cx + lean - 8 * s, shoulderY + 10 * s, cx + lean + 8 * s, shoulderY + 10 * s);
  }
  if (style.bowOnBack) {
    g.lineStyle(3, P.earthDark, a);
    g.beginPath();
    g.arc(cx + lean - 14 * s, shoulderY + 10 * s, 26 * s, -1.2, 1.2, false);
    g.strokePath();
  }

  // Front arm
  const armStartX = cx + lean + 6 * s;
  const armStartY = shoulderY + 2 * s;
  const handX = armStartX + pose.armR[0] * s;
  const handY = armStartY + pose.armR[1] * s;
  limb(g, armStartX, armStartY, handX, handY, limbW, style.skin, a);
  if (style.armlets) {
    g.lineStyle(3, P.gold, a);
    const mx = (armStartX + handX) / 2;
    const my = (armStartY + handY) / 2;
    g.lineBetween(mx - 3 * s, my - 3 * s, mx + 3 * s, my + 3 * s);
  }
  if (style.club && poseName.startsWith('attack')) {
    const dx = handX - armStartX;
    const dy = handY - armStartY;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    limb(g, handX, handY, handX + ux * 26 * s, handY + uy * 26 * s, 7 * s, P.earthDark, a);
    circle(g, handX + ux * 28 * s, handY + uy * 28 * s, 7 * s, P.earthDark, OUT, a);
  }

  // Head
  circle(g, cx + lean, headY, headR, style.skin, OUT, a);
  // Hair
  g.fillStyle(style.hair, a);
  g.slice(cx + lean, headY - 1 * s, headR + 1, Math.PI, 2 * Math.PI, false);
  g.fillPath();
  if (style.crown) {
    g.fillStyle(P.gold, a);
    g.fillTriangle(cx + lean - 7 * s, headY - headR + 1, cx + lean + 7 * s, headY - headR + 1, cx + lean, headY - headR - 8 * s);
  }
  if (style.beard) {
    g.fillStyle(P.ivory, a);
    g.fillTriangle(cx + lean - 6 * s, headY + 4 * s, cx + lean + 6 * s, headY + 4 * s, cx + lean, headY + 18 * s);
  }
  if (style.horns) {
    poly(g, [cx + lean - 6 * s, headY - 6 * s, cx + lean - 12 * s, headY - 20 * s, cx + lean - 2 * s, headY - 9 * s], P.ivory, OUT, a);
    poly(g, [cx + lean + 6 * s, headY - 6 * s, cx + lean + 12 * s, headY - 20 * s, cx + lean + 2 * s, headY - 9 * s], P.ivory, OUT, a);
  }
  // Eye (facing right)
  if (style.glowEyes) {
    g.fillStyle(P.glowEye, a);
    g.fillCircle(cx + lean + 4 * s, headY - 1 * s, 2.5 * s);
    g.fillCircle(cx + lean - 1 * s, headY - 1 * s, 2 * s);
  } else {
    g.fillStyle(OUT, a);
    g.fillCircle(cx + lean + 4 * s, headY - 1 * s, 1.5 * s);
  }
}

function makeHumanoidFrames(scene: Phaser.Scene, prefix: string, style: HumanoidStyle, poses: PoseName[], w: number, h: number): void {
  for (const p of poses) {
    const g = gfx(scene);
    humanoid(g, style, p, w, h);
    bake(g, `${prefix}_${p}`, w, h);
  }
}

export const STYLES: Record<string, HumanoidStyle> = {
  rama: { skin: P.ramaSkin, cloth: P.saffron, clothAccent: P.gold, hair: 0x1c1430, armlets: true, crown: true },
  lakshmana: { skin: P.fairSkin, cloth: P.leaf, clothAccent: P.gold, hair: 0x2b1a12, armlets: true, bowOnBack: true },
  sita: { skin: P.fairSkin, cloth: P.sitaRed, clothAccent: P.gold, hair: 0x1c1430, upper: P.sitaRed, longDress: true },
  sage: { skin: 0xd9a77a, cloth: P.ivory, clothAccent: P.saffron, hair: 0xe8e0d0, upper: P.ivory, robe: true, beard: true },
  child: { skin: 0xc98c5a, cloth: P.teal, clothAccent: P.saffron, hair: 0x2b1a12, child: true },
  rakshasa: { skin: P.rakshasaPurple, cloth: P.rakshasaRed, clothAccent: P.gold, hair: 0x2a1030, horns: true, glowEyes: true, scale: 1.15, club: true },
  archer: { skin: 0x5a2a4a, cloth: 0x3b1538, clothAccent: P.vermilion, hair: 0x1a0a20, horns: true, glowEyes: true, scale: 1.05, bowOnBack: true },
  shadow: { skin: P.shadow, cloth: P.shadow, clothAccent: 0x4a2a66, hair: P.shadow, horns: true, glowEyes: true, scale: 1.1, alpha: 0.8 },
  maricha: { skin: 0x3a1544, cloth: 0x7a1020, clothAccent: P.gold, hair: 0x1a0a20, horns: true, glowEyes: true, scale: 2.4, club: true },
  ravana: { skin: 0x5a3a2a, cloth: P.saffron, clothAccent: P.gold, hair: 0x1a0a20, robe: true, upper: 0x8a5a2a, beard: true },
};

// ---------------------------------------------------------------------------
// Other sprites
// ---------------------------------------------------------------------------

function deer(g: G, w: number, h: number, body: number, antler: number, pose: number, golden: boolean): void {
  const cx = w / 2;
  const footY = h - 3;
  const bodyY = footY - 30;
  // legs
  const legOffsets = pose === 0 ? [-20, -10, 12, 22] : [-26, -4, 6, 26];
  for (const lx of legOffsets) {
    limb(g, cx + lx * 0.6, bodyY + 8, cx + lx, footY, 5, shade(body, -0.15));
  }
  // body
  g.fillStyle(body);
  g.lineStyle(LW, OUT);
  g.fillEllipse(cx, bodyY, 56, 28);
  g.strokeEllipse(cx, bodyY, 56, 28);
  // neck + head
  limb(g, cx + 22, bodyY - 4, cx + 36, bodyY - 26, 9, body);
  circle(g, cx + 38, bodyY - 30, 8, body);
  rrect(g, cx + 40, bodyY - 30, 14, 8, 3, shade(body, -0.1));
  // antlers
  g.lineStyle(3, antler);
  g.lineBetween(cx + 36, bodyY - 36, cx + 30, bodyY - 50);
  g.lineBetween(cx + 30, bodyY - 50, cx + 24, bodyY - 54);
  g.lineBetween(cx + 30, bodyY - 50, cx + 34, bodyY - 58);
  g.lineBetween(cx + 40, bodyY - 36, cx + 46, bodyY - 50);
  g.lineBetween(cx + 46, bodyY - 50, cx + 52, bodyY - 54);
  g.lineBetween(cx + 46, bodyY - 50, cx + 44, bodyY - 58);
  // eye
  g.fillStyle(OUT);
  g.fillCircle(cx + 41, bodyY - 32, 1.6);
  // spots
  g.fillStyle(golden ? P.ivory : shade(body, 0.25), 0.8);
  g.fillCircle(cx - 10, bodyY - 4, 3);
  g.fillCircle(cx + 2, bodyY + 4, 3);
  g.fillCircle(cx - 2, bodyY - 8, 2.5);
  if (golden) {
    g.fillStyle(P.white, 0.9);
    g.fillCircle(cx + 12, bodyY - 12, 2);
    g.fillCircle(cx - 20, bodyY + 2, 1.5);
  }
}

function peacock(g: G, w: number, h: number, fan: boolean): void {
  const cx = w / 2;
  const footY = h - 3;
  if (fan) {
    for (let i = -3; i <= 3; i++) {
      const ang = -Math.PI / 2 + i * 0.28;
      const x2 = cx - 10 + Math.cos(ang) * 36;
      const y2 = footY - 24 + Math.sin(ang) * 36;
      limb(g, cx - 10, footY - 24, x2, y2, 6, P.leaf);
      circle(g, x2, y2, 4, P.teal, P.gold);
    }
  } else {
    poly(g, [cx - 8, footY - 20, cx - 40, footY - 14, cx - 38, footY - 4, cx - 6, footY - 12], P.teal, OUT);
  }
  limb(g, cx - 2, footY - 14, cx - 4, footY, 3, P.earthDark);
  limb(g, cx + 6, footY - 14, cx + 8, footY, 3, P.earthDark);
  g.fillStyle(P.teal);
  g.lineStyle(LW, OUT);
  g.fillEllipse(cx + 2, footY - 20, 26, 18);
  g.strokeEllipse(cx + 2, footY - 20, 26, 18);
  limb(g, cx + 10, footY - 26, cx + 16, footY - 44, 6, P.indigo);
  circle(g, cx + 17, footY - 46, 5, P.indigo);
  g.fillStyle(P.gold);
  g.fillTriangle(cx + 21, footY - 46, cx + 28, footY - 45, cx + 21, footY - 43);
  g.lineStyle(2, P.gold);
  g.lineBetween(cx + 17, footY - 51, cx + 15, footY - 57);
  g.lineBetween(cx + 17, footY - 51, cx + 19, footY - 58);
}

function bird(g: G, w: number, h: number, wingUp: boolean): void {
  const cx = w / 2;
  const cy = h / 2;
  g.fillStyle(P.vermilion);
  g.lineStyle(LW, OUT);
  g.fillEllipse(cx, cy, 16, 10);
  g.strokeEllipse(cx, cy, 16, 10);
  const wy = wingUp ? -10 : 8;
  poly(g, [cx - 4, cy, cx + 4, cy, cx, cy + wy], P.saffron);
  circle(g, cx + 8, cy - 2, 4, P.vermilion);
  g.fillStyle(P.gold);
  g.fillTriangle(cx + 11, cy - 2, cx + 16, cy - 1, cx + 11, cy);
}

function goat(g: G, w: number, h: number): void {
  const cx = w / 2;
  const footY = h - 3;
  for (const lx of [-12, -5, 5, 12]) limb(g, cx + lx, footY - 14, cx + lx, footY, 4, P.ivory);
  rrect(g, cx - 18, footY - 26, 36, 16, 6, P.ivory);
  limb(g, cx + 14, footY - 22, cx + 22, footY - 34, 7, P.ivory);
  circle(g, cx + 24, footY - 36, 6, P.ivory);
  g.lineStyle(2, P.earthDark);
  g.lineBetween(cx + 22, footY - 41, cx + 18, footY - 48);
  g.lineBetween(cx + 26, footY - 41, cx + 28, footY - 48);
  g.fillStyle(OUT);
  g.fillCircle(cx + 26, footY - 37, 1.5);
  g.fillStyle(P.saffron);
  g.fillRect(cx + 20, footY - 32, 8, 3); // collar
}

// ---------------------------------------------------------------------------

export function generateAllTextures(scene: Phaser.Scene): void {
  const T = scene.textures;
  if (T.exists('rama_idle0')) return;

  // --- Characters
  const allPoses: PoseName[] = ['idle0', 'idle1', 'run0', 'run1', 'run2', 'run3', 'draw', 'hurt', 'roll', 'kneel', 'attack0', 'attack1', 'pray', 'wave'];
  makeHumanoidFrames(scene, 'rama', STYLES.rama, allPoses, 64, 84);
  makeHumanoidFrames(scene, 'lak', STYLES.lakshmana, allPoses, 64, 84);
  makeHumanoidFrames(scene, 'sita', STYLES.sita, ['idle0', 'idle1', 'wave'], 64, 84);
  makeHumanoidFrames(scene, 'sage', STYLES.sage, ['idle0', 'idle1', 'pray', 'hurt', 'kneel'], 64, 84);
  makeHumanoidFrames(scene, 'child', STYLES.child, ['idle0', 'idle1', 'wave'], 64, 84);
  makeHumanoidFrames(scene, 'rak', STYLES.rakshasa, allPoses, 80, 100);
  makeHumanoidFrames(scene, 'archer', STYLES.archer, allPoses, 72, 92);
  makeHumanoidFrames(scene, 'shadow', STYLES.shadow, allPoses, 80, 100);
  makeHumanoidFrames(scene, 'maricha', STYLES.maricha, ['idle0', 'idle1', 'attack0', 'attack1', 'hurt', 'kneel', 'run0', 'run2'], 180, 220);
  makeHumanoidFrames(scene, 'ravana', STYLES.ravana, ['idle0', 'wave'], 64, 84);

  // --- Deer
  for (const [key, body, antler, golden] of [
    ['deer_gold', P.gold, P.saffron, true],
    ['deer_brown', 0x9a6a3a, 0x5a3a24, false],
  ] as Array<[string, number, number, boolean]>) {
    for (let p = 0; p < 2; p++) {
      const g = gfx(scene);
      deer(g, 112, 84, body, antler, p, golden);
      bake(g, `${key}${p}`, 112, 84);
    }
  }

  // --- Animals
  for (let i = 0; i < 2; i++) {
    const g = gfx(scene);
    peacock(g, 96, 72, i === 1);
    bake(g, `peacock${i}`, 96, 72);
    const g2 = gfx(scene);
    bird(g2, 32, 32, i === 1);
    bake(g2, `bird${i}`, 32, 32);
  }
  {
    const g = gfx(scene);
    goat(g, 64, 56);
    bake(g, 'goat', 64, 56);
  }

  // --- Bow (vertical, string drawn at runtime)
  {
    const g = gfx(scene);
    g.lineStyle(5, P.earthDark);
    g.beginPath();
    g.arc(-14, 48, 52, -0.95, 0.95, false);
    g.strokePath();
    g.lineStyle(2, P.gold);
    g.beginPath();
    g.arc(-14, 48, 52, -0.95, 0.95, false);
    g.strokePath();
    g.fillStyle(P.gold);
    g.fillRect(28, 40, 6, 16);
    bake(g, 'bow', 40, 96);
  }

  // --- Arrows
  const arrow = (key: string, shaft: number, head: number, fletch: number, glow = false) => {
    const g = gfx(scene);
    if (glow) {
      g.fillStyle(P.gold, 0.35);
      g.fillEllipse(22, 6, 44, 12);
    }
    g.lineStyle(3, shaft);
    g.lineBetween(4, 6, 36, 6);
    g.fillStyle(head);
    g.fillTriangle(34, 2, 44, 6, 34, 10);
    g.fillStyle(fletch);
    g.fillTriangle(2, 2, 10, 6, 2, 10);
    bake(g, key, 46, 12);
  };
  arrow('arrow', P.earth, P.ivory, P.saffron);
  arrow('arrow_gold', P.gold, P.white, P.gold, true);
  arrow('arrow_fire', P.vermilion, P.saffron, P.vermilion, true);
  arrow('arrow_enemy', 0x3a2a46, P.vermilion, 0x5a3a66);
  arrow('arrow_lak', P.earth, P.ivory, P.leaf);

  // --- Orb (dark)
  {
    const g = gfx(scene);
    g.fillStyle(0x6a2a9a, 0.4);
    g.fillCircle(14, 14, 14);
    g.fillStyle(P.shadow);
    g.fillCircle(14, 14, 9);
    g.fillStyle(0xb060ff, 0.9);
    g.fillCircle(11, 11, 3);
    bake(g, 'orb', 28, 28);
  }

  // --- Particles
  {
    const g = gfx(scene);
    g.fillStyle(P.white);
    g.fillCircle(4, 4, 4);
    bake(g, 'particle', 8, 8);
    const g2 = gfx(scene);
    g2.fillStyle(P.white, 0.25);
    g2.fillCircle(16, 16, 16);
    g2.fillStyle(P.white, 0.35);
    g2.fillCircle(16, 16, 10);
    bake(g2, 'smoke', 32, 32);
    const g3 = gfx(scene);
    g3.fillStyle(P.white);
    g3.fillRect(0, 0, 2, 2);
    bake(g3, 'pixel', 2, 2);
    const g4 = gfx(scene);
    g4.fillStyle(P.gold, 0.9);
    g4.fillEllipse(8, 6, 7, 10);
    g4.fillEllipse(16, 6, 7, 10);
    bake(g4, 'footprint', 24, 14);
    const g5 = gfx(scene);
    g5.fillStyle(P.white);
    g5.fillTriangle(5, 0, 10, 5, 5, 10);
    g5.fillTriangle(5, 0, 0, 5, 5, 10);
    bake(g5, 'spark', 10, 10);
  }

  // --- HUD bits
  {
    const g = gfx(scene);
    poly(g, [10, 0, 19, 12, 10, 28, 1, 12], P.vermilion, P.gold);
    bake(g, 'petal', 20, 28);
    const g2 = gfx(scene);
    g2.fillStyle(P.saffron);
    g2.fillTriangle(12, 0, 24, 26, 0, 26);
    g2.fillStyle(P.vermilion);
    g2.fillEllipse(12, 26, 24, 14);
    g2.fillStyle(P.saffron);
    g2.fillEllipse(12, 26, 16, 9);
    g2.fillStyle(P.ivory);
    g2.fillEllipse(12, 28, 7, 5);
    bake(g2, 'flame', 24, 36);
  }

  // --- Environment
  {
    // ground tile: earth with grass top
    const g = gfx(scene);
    g.fillStyle(P.earth);
    g.fillRect(0, 0, 64, 64);
    g.fillStyle(P.earthDark, 0.5);
    g.fillCircle(14, 40, 5);
    g.fillCircle(44, 52, 4);
    g.fillCircle(52, 28, 3);
    g.fillStyle(P.leaf);
    g.fillRect(0, 0, 64, 12);
    g.fillStyle(P.paleLeaf);
    for (let x = 4; x < 64; x += 12) g.fillTriangle(x, 12, x + 4, 0, x + 8, 12);
    g.fillStyle(OUT, 0.5);
    g.fillRect(0, 11, 64, 2);
    bake(g, 'ground', 64, 64);

    // night ground
    const gn = gfx(scene);
    gn.fillStyle(0x3a2a46);
    gn.fillRect(0, 0, 64, 64);
    gn.fillStyle(0x4a3a7a);
    gn.fillRect(0, 0, 64, 12);
    gn.fillStyle(0x7a5aa6);
    for (let x = 4; x < 64; x += 12) gn.fillTriangle(x, 12, x + 4, 0, x + 8, 12);
    gn.fillStyle(OUT, 0.5);
    gn.fillRect(0, 11, 64, 2);
    bake(gn, 'ground_dark', 64, 64);

    // log platform
    const gl = gfx(scene);
    rrect(gl, 0, 6, 192, 26, 12, P.bark);
    gl.lineStyle(2, shade(P.bark, 0.15));
    gl.lineBetween(14, 16, 178, 16);
    gl.lineBetween(20, 24, 170, 24);
    gl.fillStyle(P.leaf);
    gl.fillEllipse(40, 6, 30, 10);
    gl.fillEllipse(140, 6, 30, 10);
    bake(gl, 'log', 192, 32);

    // stone platform
    const gs = gfx(scene);
    rrect(gs, 0, 2, 128, 22, 6, 0x8a8a7a);
    gs.fillStyle(P.leaf);
    gs.fillRect(6, 2, 116, 5);
    bake(gs, 'stone', 128, 24);

    // illusion platform (purple glow)
    const gi = gfx(scene);
    rrect(gi, 0, 2, 128, 22, 6, 0x5a3a8a, 0x9a6aff);
    gi.fillStyle(0xb080ff, 0.6);
    gi.fillRect(6, 2, 116, 4);
    bake(gi, 'illusion_platform', 128, 24);

    // tree (tall sal)
    const gt = gfx(scene);
    gt.fillStyle(P.bark);
    gt.fillRect(70, 160, 24, 300);
    gt.fillStyle(shade(P.bark, -0.3));
    gt.fillRect(70, 160, 6, 300);
    for (const [x, y, r] of [[82, 120, 70], [40, 160, 55], [124, 150, 58], [82, 70, 50], [60, 100, 45], [110, 95, 48]]) {
      gt.fillStyle(P.darkLeaf);
      gt.fillCircle(x, y + 6, r);
      gt.fillStyle(P.leaf);
      gt.fillCircle(x, y, r);
      gt.fillStyle(P.paleLeaf, 0.6);
      gt.fillCircle(x - r * 0.3, y - r * 0.3, r * 0.4);
    }
    bake(gt, 'tree', 164, 460);

    // dark tree
    const gd = gfx(scene);
    gd.fillStyle(0x2a1a3a);
    gd.fillRect(70, 160, 24, 300);
    for (const [x, y, r] of [[82, 120, 70], [40, 160, 55], [124, 150, 58], [82, 70, 50]]) {
      gd.fillStyle(0x2a1a4a);
      gd.fillCircle(x, y + 6, r);
      gd.fillStyle(0x3d2a66);
      gd.fillCircle(x, y, r);
    }
    bake(gd, 'tree_dark', 164, 460);

    // fern
    const gf = gfx(scene);
    for (let i = -3; i <= 3; i++) {
      const ang = -Math.PI / 2 + i * 0.32;
      gf.lineStyle(5, P.darkLeaf);
      gf.lineBetween(48, 62, 48 + Math.cos(ang) * 50, 62 + Math.sin(ang) * 50);
      gf.lineStyle(3, P.paleLeaf);
      gf.lineBetween(48, 62, 48 + Math.cos(ang) * 46, 62 + Math.sin(ang) * 46);
    }
    bake(gf, 'fern', 96, 64);

    // hill
    const gh = gfx(scene);
    gh.fillStyle(P.hills);
    gh.fillEllipse(256, 220, 520, 300);
    gh.fillStyle(shade(P.hills, 0.1));
    gh.fillEllipse(180, 230, 220, 160);
    bake(gh, 'hill', 512, 220);

    // hut
    const gu = gfx(scene);
    poly(gu, [20, 100, 110, 20, 200, 100], 0xc9a15a);
    gu.lineStyle(2, shade(0xc9a15a, -0.3));
    for (let y = 40; y < 100; y += 12) gu.lineBetween(110 - (y - 20) * 1.1, y, 110 + (y - 20) * 1.1, y);
    rrect(gu, 40, 100, 140, 70, 4, 0xe3c48a);
    rrect(gu, 92, 118, 36, 52, 6, P.earthDark);
    gu.fillStyle(P.saffron);
    gu.fillRect(40, 108, 140, 4);
    bake(gu, 'hut', 220, 176);

    // yagna altar + flame
    const ga = gfx(scene);
    rrect(ga, 10, 36, 76, 24, 4, 0x9a6a3a);
    ga.fillStyle(P.gold);
    ga.fillRect(10, 36, 76, 4);
    bake(ga, 'altar', 96, 64);

    // river tile
    const gr = gfx(scene);
    gr.fillStyle(P.river);
    gr.fillRect(0, 0, 256, 64);
    gr.lineStyle(3, P.riverLight, 0.7);
    for (let y = 10; y < 64; y += 18) {
      gr.beginPath();
      for (let x = 0; x <= 256; x += 8) {
        const yy = y + Math.sin((x / 256) * Math.PI * 4 + y) * 3;
        if (x === 0) gr.moveTo(x, yy);
        else gr.lineTo(x, yy);
      }
      gr.strokePath();
    }
    bake(gr, 'river', 256, 64);

    // training dummy (straw figure with a target on the chest); Enemy expects _idle0/_hurt/_kneel
    for (const key of ['dummy_idle0', 'dummy_hurt', 'dummy_kneel']) {
      const gm = gfx(scene);
      limb(gm, 32, 30, 32, 108, 8, P.bark);
      circle(gm, 32, 22, 14, 0xd8b36a);
      rrect(gm, 14, 36, 36, 44, 8, 0xd8b36a);
      limb(gm, 14, 44, 2, 70, 6, 0xd8b36a);
      limb(gm, 50, 44, 62, 70, 6, 0xd8b36a);
      circle(gm, 32, 56, 10, P.ivory, P.vermilion);
      circle(gm, 32, 56, 4, P.vermilion, P.vermilion);
      bake(gm, key, 64, 112);
    }

    // checkpoint lamp
    const gc = gfx(scene);
    limb(gc, 24, 30, 24, 76, 6, P.earthDark);
    rrect(gc, 8, 72, 32, 8, 3, 0x8a8a7a);
    rrect(gc, 14, 14, 20, 20, 4, P.gold);
    gc.fillStyle(P.saffron);
    gc.fillCircle(24, 24, 6);
    bake(gc, 'lamp', 48, 80);

    // vine (one-way thin platform)
    const gv = gfx(scene);
    for (let x = 0; x < 160; x += 20) {
      gv.lineStyle(4, P.darkLeaf);
      gv.lineBetween(x, 8, x + 20, 8);
      gv.fillStyle(P.leaf);
      gv.fillEllipse(x + 10, 12, 10, 8);
    }
    bake(gv, 'vine', 160, 16);

    // protective line (Lakshmana rekha) glyph
    const gx = gfx(scene);
    gx.lineStyle(4, P.gold, 0.9);
    gx.lineBetween(0, 4, 160, 4);
    bake(gx, 'rekha', 160, 8);

    // chariot silhouette
    const gch = gfx(scene);
    rrect(gch, 20, 50, 160, 40, 10, P.gold);
    poly(gch, [40, 50, 60, 20, 140, 20, 160, 50], P.saffron);
    circle(gch, 50, 92, 12, P.earthDark);
    circle(gch, 150, 92, 12, P.earthDark);
    bake(gch, 'chariot', 200, 110);

    // vulture (Jatayu)
    const gj = gfx(scene);
    poly(gj, [60, 30, 0, 10, 20, 34], 0x5a3a24);
    poly(gj, [60, 30, 120, 10, 100, 34], 0x5a3a24);
    circle(gj, 60, 30, 10, 0x6a4a34);
    circle(gj, 72, 26, 5, P.ivory);
    gj.fillStyle(P.saffron);
    gj.fillTriangle(76, 26, 84, 27, 76, 29);
    bake(gj, 'vulture', 120, 48);
  }

  // --- Canvas gradients (vignette + skies)
  canvasRadial(scene, 'vignette', 512, 288, [
    [0, 'rgba(244,163,0,0)'],
    [0.6, 'rgba(244,163,0,0.08)'],
    [1, 'rgba(120,70,0,0.75)'],
  ]);
  canvasVertical(scene, 'sky_day', [
    [0, '#5aa7d6'],
    [0.6, '#9fd0e8'],
    [1, '#f7d9a5'],
  ]);
  canvasVertical(scene, 'sky_dusk', [
    [0, '#2e3a87'],
    [0.5, '#8a4a8a'],
    [1, '#f4a300'],
  ]);
  canvasVertical(scene, 'sky_night', [
    [0, '#1b1035'],
    [0.6, '#2a1a4a'],
    [1, '#52307a'],
  ]);
  canvasVertical(scene, 'sky_vision', [
    [0, '#f6efd9'],
    [0.5, '#f4a300'],
    [1, '#d7263d'],
  ]);
  canvasVertical(scene, 'sky_forest_deep', [
    [0, '#1b1035'],
    [0.5, '#2e3a87'],
    [1, '#0f7173'],
  ]);
}

function canvasRadial(scene: Phaser.Scene, key: string, w: number, h: number, stops: Array<[number, string]>): void {
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.6);
  for (const [o, c] of stops) grad.addColorStop(o, c);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  tex.refresh();
}

function canvasVertical(scene: Phaser.Scene, key: string, stops: Array<[number, string]>): void {
  const w = 16;
  const h = 256;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  for (const [o, c] of stops) grad.addColorStop(o, c);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  tex.refresh();
}

// ---------------------------------------------------------------------------
// Animations
// ---------------------------------------------------------------------------

function anim(scene: Phaser.Scene, key: string, frames: string[], frameRate: number, repeat = -1): void {
  if (scene.anims.exists(key)) return;
  scene.anims.create({
    key,
    frames: frames.map((f) => ({ key: f })),
    frameRate,
    repeat,
  });
}

export function createAnimations(scene: Phaser.Scene): void {
  for (const p of ['rama', 'lak', 'rak', 'archer', 'shadow']) {
    anim(scene, `${p}_idle`, [`${p}_idle0`, `${p}_idle1`], 2);
    anim(scene, `${p}_run`, [`${p}_run0`, `${p}_run1`, `${p}_run2`, `${p}_run3`], 10);
    anim(scene, `${p}_attack`, [`${p}_attack0`, `${p}_attack1`], 8, 0);
  }
  anim(scene, 'sita_idle', ['sita_idle0', 'sita_idle1'], 2);
  anim(scene, 'sage_idle', ['sage_idle0', 'sage_idle1'], 2);
  anim(scene, 'child_idle', ['child_idle0', 'child_idle1'], 2);
  anim(scene, 'maricha_idle', ['maricha_idle0', 'maricha_idle1'], 2);
  anim(scene, 'maricha_attack', ['maricha_attack0', 'maricha_attack1'], 6, 0);
  anim(scene, 'maricha_run', ['maricha_run0', 'maricha_run2'], 8);
  anim(scene, 'deer_gold_run', ['deer_gold0', 'deer_gold1'], 8);
  anim(scene, 'deer_brown_run', ['deer_brown0', 'deer_brown1'], 8);
  anim(scene, 'peacock_idle', ['peacock0', 'peacock1'], 1.5);
  anim(scene, 'bird_fly', ['bird0', 'bird1'], 8);
}
