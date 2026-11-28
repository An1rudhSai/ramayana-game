/**
 * Shared gameplay scene: world/parallax building, Rama + companions, arrows,
 * enemies, Dhyana slow-motion, hit-stop, mantra/astra flow, Dharma events,
 * surrender/spare prompts, checkpoints, death and pause.
 * Level scenes extend this and implement buildLevel().
 */
import Phaser from 'phaser';
import { CSS, PALETTE as P } from '../art/palette';
import { ASTRA, DHARMA, ENEMY, JUICE, SCREEN, TAPAS } from '../config/balance';
import { KEYS } from '../config/controls';
import { Synth } from '../audio/synth';
import { GameState } from '../state/GameState';
import { Rama, type RamaKeys } from '../entities/Rama';
import { Arrow, type ArrowOwner } from '../entities/Arrow';
import { Lakshmana } from '../entities/Lakshmana';
import { Enemy } from '../entities/enemies/Enemy';
import { Npc } from '../entities/Npc';
import { Animal } from '../entities/Animal';
import { IllusionDeer } from '../entities/enemies/IllusionDeer';
import { createDhyanaMeter, dhyanaFraction, refillDhyana, tickDhyana, worldTimeScale, type DhyanaMeter } from '../systems/Dhyana';
import { DHYANA } from '../config/balance';
import { dharmaTier, mantraParamsFor, type DharmaEvent, type DharmaTier } from '../systems/Dharma';
import { astraDamage } from '../systems/Combat';
import { saveCheckpoint } from '../systems/Checkpoint';
import { MantraOverlay } from '../ui/MantraOverlay';
import { SpeechBubble } from '../ui/SpeechBubble';
import { makeFrame, textStyle } from '../ui/Ui';
import { LINES, TUTORIAL } from '../data/dialogue';
import type { AstraId } from '../systems/Mantra';

export interface LevelInitData {
  checkpointIndex?: number;
}

export type Theme = 'day' | 'dusk' | 'deep';

export abstract class BaseLevelScene extends Phaser.Scene {
  rama!: Rama;
  lakshmana: Lakshmana | null = null;
  platforms!: Phaser.Physics.Arcade.StaticGroup;
  arrows!: Phaser.Physics.Arcade.Group;
  enemyArrows!: Phaser.Physics.Arcade.Group;
  enemies: Enemy[] = [];
  npcs: Npc[] = [];
  animals: Animal[] = [];
  deer: IllusionDeer[] = [];
  /** NPCs currently under Rama's protection (hurting them costs Dharma). */
  protectedNpcs = new Set<Npc>();

  worldWidth = 4000;
  groundY = 640;
  checkpointIndex = 0;
  /** Scaled (Dhyana) delta in ms and accumulated world time. */
  worldDt = 16;
  worldNow = 0;
  dhyana: DhyanaMeter = createDhyanaMeter();
  dhyanaActive = false;
  mantra!: MantraOverlay;
  dying = false;
  levelComplete = false;

  protected keys!: RamaKeys;
  protected extraKeys!: Record<'pause' | 'astra' | 'spare' | 'cmd' | 'swap', Phaser.Input.Keyboard.Key>;
  /** Edge-triggered presses captured from key events (a tap shorter than a frame is never lost). */
  protected pressed = { pause: false, astra: false, spare: false, cmd: false, swap: false };
  protected theme: Theme = 'day';
  private hitStopUntil = 0;
  private frozen = false;
  private resumedAt = 0;
  private vignette!: Phaser.GameObjects.Image;
  private colorMatrix: Phaser.FX.ColorMatrix | null = null;
  private dhyanaBlend = 0;
  private lastSafe = { x: 0, y: 0 };
  private bubbles: SpeechBubble[] = [];
  private spareTarget: Enemy | null = null;
  private spareHintShown = false;
  private lastTier: DharmaTier = 'mid';
  private shownMantraHelp = false;
  private tutorialSeen = new Set<string>();
  private bgTrees: Phaser.GameObjects.Image[] = [];
  private bgHills: Phaser.GameObjects.Image[] = [];
  private sky!: Phaser.GameObjects.Image;
  private perfectCount = 0;
  private firstPerfect = true;
  private lastEnemyHitAt = 0;

  abstract readonly levelKey: string;
  protected abstract buildLevel(): void;
  protected abstract spawnPoint(checkpointIndex: number): { x: number; y: number };

  init(data: LevelInitData): void {
    this.checkpointIndex = data?.checkpointIndex ?? 0;
  }

  create(): void {
    this.enemies = [];
    this.npcs = [];
    this.animals = [];
    this.deer = [];
    this.protectedNpcs.clear();
    this.bubbles = [];
    this.dying = false;
    this.levelComplete = false;
    this.frozen = false;
    this.worldNow = 0;
    this.dhyana = createDhyanaMeter();
    this.lastTier = dharmaTier(GameState.dharma);

    this.platforms = this.physics.add.staticGroup();
    this.arrows = this.physics.add.group({ classType: Arrow, maxSize: 80, runChildUpdate: true });
    this.enemyArrows = this.physics.add.group({ classType: Arrow, maxSize: 40, runChildUpdate: true });

    this.keys = Rama.createKeys(this);
    const kb = this.input.keyboard!;
    this.extraKeys = {
      pause: kb.addKey(KEYS.pause),
      astra: kb.addKey(KEYS.astra),
      spare: kb.addKey(KEYS.spare),
      cmd: kb.addKey(KEYS.commandLakshmana),
      swap: kb.addKey(KEYS.swapAstra),
    };
    this.pressed = { pause: false, astra: false, spare: false, cmd: false, swap: false };
    kb.on(`keydown-${KEYS.pause}`, () => (this.pressed.pause = true));
    kb.on(`keydown-${KEYS.astra}`, () => (this.pressed.astra = true));
    kb.on(`keydown-${KEYS.spare}`, () => (this.pressed.spare = true));
    kb.on(`keydown-${KEYS.commandLakshmana}`, () => (this.pressed.cmd = true));
    kb.on(`keydown-${KEYS.swapAstra}`, () => (this.pressed.swap = true));
    this.anims.globalTimeScale = 1;
    this.dhyanaBlend = 0;

    this.mantra = new MantraOverlay(this);

    // Subclass builds world (sets worldWidth, theme, platforms, entities).
    this.buildLevel();

    this.physics.world.setBounds(0, -400, this.worldWidth, SCREEN.height + 400);
    this.cameras.main.setBounds(0, 0, this.worldWidth, SCREEN.height);
    const spawn = this.spawnPoint(this.checkpointIndex);
    if (!this.rama) this.rama = new Rama(this, spawn.x, spawn.y, this.keys);
    this.lastSafe = { x: this.rama.x, y: this.rama.y };
    this.cameras.main.startFollow(this.rama, true, 0.1, 0.1, 0, 110);
    this.cameras.main.setDeadzone(120, 80);

    // Vignette (Dhyana) and colour matrix
    this.vignette = this.add.image(SCREEN.width / 2, SCREEN.height / 2, 'vignette').setDisplaySize(SCREEN.width, SCREEN.height).setScrollFactor(0).setDepth(100).setAlpha(0);
    const cam = this.cameras.main as Phaser.Cameras.Scene2D.Camera & { postFX?: Phaser.GameObjects.Components.FX };
    if (cam.postFX && this.renderer.type === Phaser.WEBGL) {
      try {
        this.colorMatrix = cam.postFX.addColorMatrix();
      } catch {
        this.colorMatrix = null;
      }
    }

    this.setupCollisions();
    this.wireRama();

    this.scene.launch('HUDScene');
    GameState.events.emit('health', this.rama.hp, this.rama.maxHp);
    GameState.events.emit('tapas', GameState.tapas, TAPAS.max);
    GameState.events.emit('astra', GameState.selectedAstra, GameState.unlockedAstras);
    GameState.events.emit('boss', null, 0, 1);
    GameState.events.emit('lakshmana', this.lakshmana ? 'Lakshmana: following' : '');

    this.events.on('resume', () => {
      kb.resetKeys();
      this.pressed = { pause: false, astra: false, spare: false, cmd: false, swap: false };
      this.resumedAt = performance.now();
    });
    this.events.once('shutdown', () => this.shutdownLevel());
    this.cameras.main.fadeIn(500, 0x1b, 0x10, 0x35);
    if (Synth.ready) Synth.startDrone(this.theme === 'deep' ? 98 : this.theme === 'dusk' ? 110 : 130.81, this.theme === 'deep' ? 1 : 0);
  }

  private shutdownLevel(): void {
    this.mantra?.dispose();
    this.bubbles.forEach((b) => b.destroy());
    this.bubbles = [];
    this.scene.stop('HUDScene');
    // Plugins may already be torn down by the time this runs; guard each one.
    if (this.physics?.world) this.physics.world.timeScale = 1;
    if (this.time) this.time.timeScale = 1;
    if (this.tweens) this.tweens.timeScale = 1;
    if (this.anims) this.anims.globalTimeScale = 1;
    this.colorMatrix?.reset();
    Synth.setDhyana(false);
  }

  /** Rama (or a companion) fell into a stream / off the world: bring them back. */
  private recoverFalls(): void {
    const limit = SCREEN.height + 60;
    const body = this.rama.body as Phaser.Physics.Arcade.Body;
    if (body.blocked.down && this.isSafeGround()) this.lastSafe = { x: this.rama.x, y: this.rama.y };
    if (this.rama.y > limit && !this.dying) {
      this.rama.takeDamage(12, this.rama.x + 1);
      this.rama.setPosition(this.lastSafe.x, this.lastSafe.y - 4);
      body.setVelocity(0, 0);
      this.floatText(this.lastSafe.x, this.lastSafe.y - 120, 'the water carries you back', P.riverLight);
      Synth.smoke();
    }
    if (this.lakshmana && this.lakshmana.y > this.groundY + 60) {
      this.lakshmana.setPosition(this.lastSafe.x - 60, this.lastSafe.y - 4);
      (this.lakshmana.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    }
    for (const n of this.npcs) {
      if (!n.active || n.kind !== 'goat' || !n.following) continue;
      const far = Math.abs(n.x - this.rama.x) > 520;
      if (far) n.setData('farSince', n.getData('farSince') ?? this.worldNow);
      else n.setData('farSince', null);
      const stuckFar = far && this.worldNow - (n.getData('farSince') as number) > 3000;
      if (n.y > this.groundY + 60 || stuckFar) {
        n.setPosition(this.lastSafe.x - 50, this.lastSafe.y - 4);
        (n.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
        n.setData('farSince', null);
        this.smokeBurst(n.x, n.y - 20, 0.5, 0xffffff);
      }
    }
    for (const e of this.enemies) if (e.active && e.y > limit + 100) e.vanish();
    this.enemies = this.enemies.filter((e) => e.active);
  }

  /** Levels can mark ground as unsafe for respawn purposes (e.g. illusion platforms). */
  protected isSafeGround(): boolean {
    return true;
  }

  // ------------------------------------------------------------------ world building

  protected buildBackdrop(theme: Theme): void {
    this.theme = theme;
    const skyKey = theme === 'day' ? 'sky_day' : theme === 'dusk' ? 'sky_dusk' : 'sky_forest_deep';
    this.sky = this.add.image(SCREEN.width / 2, SCREEN.height / 2, skyKey).setDisplaySize(SCREEN.width, SCREEN.height).setScrollFactor(0).setDepth(0);
    const hillTint = theme === 'day' ? 0xffffff : theme === 'dusk' ? 0x8a6aa0 : 0x3a2a5a;
    for (let i = 0; i < Math.ceil(this.worldWidth * 0.2 / 440) + 4; i++) {
      const h = this.add.image(i * 440 - 100, this.groundY + 30, 'hill').setOrigin(0.5, 1).setScrollFactor(0.2, 1).setDepth(1).setTint(hillTint).setAlpha(0.9);
      this.bgHills.push(h);
    }
    const river = this.add.tileSprite(this.worldWidth * 0.25, this.groundY + 40, this.worldWidth * 0.5 + SCREEN.width, 90, 'river').setScrollFactor(0.5, 1).setDepth(2).setAlpha(theme === 'deep' ? 0.5 : 0.9);
    if (theme !== 'day') river.setTint(theme === 'dusk' ? 0x6a4a9a : 0x2a2a5a);
    const treeKey = theme === 'deep' ? 'tree_dark' : 'tree';
    for (let i = 0; i < Math.ceil(this.worldWidth * 0.6 / 250) + 6; i++) {
      const t = this.add
        .image(i * 250 + ((i * 7919) % 90) - 40, this.groundY + 40, treeKey)
        .setOrigin(0.5, 1)
        .setScrollFactor(0.6, 1)
        .setDepth(3)
        .setScale(0.85 + ((i * 31) % 10) / 40)
        .setAlpha(0.92);
      if (theme === 'dusk') t.setTint(0x8a6a9a);
      this.bgTrees.push(t);
    }
    // Foreground ferns
    for (let x = 60; x < this.worldWidth; x += 330 + ((x * 13) % 140)) {
      const f = this.add.image(x, this.groundY + 6, 'fern').setOrigin(0.5, 1).setDepth(30).setAlpha(0.85).setScale(0.8 + ((x * 7) % 10) / 20);
      if (theme === 'deep') f.setTint(0x6a5a9a);
    }
  }

  /** Blend the backdrop toward the deep-forest palette (0 = theme colours, 1 = purple-blue). */
  protected setAmbient(t: number): void {
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.IntegerToColor(0xffffff),
      Phaser.Display.Color.IntegerToColor(0x6a5aa8),
      100,
      Math.round(Phaser.Math.Clamp(t, 0, 1) * 100),
    );
    const tint = Phaser.Display.Color.GetColor(c.r, c.g, c.b);
    for (const tr of this.bgTrees) tr.setTint(tint);
    for (const h of this.bgHills) h.setTint(tint);
    this.sky?.setTint(tint);
  }

  /** Solid ground from x1 to x2 whose top is at `top`. */
  protected addGround(x1: number, x2: number, top = this.groundY, dark = this.theme === 'deep'): void {
    const w = x2 - x1;
    const h = SCREEN.height + 80 - top;
    const ts = this.add.tileSprite(x1 + w / 2, top + h / 2, w, h, dark ? 'ground_dark' : 'ground').setDepth(10);
    this.platforms.add(ts);
    const body = ts.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(w, h);
    body.updateFromGameObject();
  }

  /** Floating platform. Vines are one-way (jump through from below). */
  protected addPlatform(x: number, y: number, kind: 'log' | 'stone' | 'vine' | 'illusion_platform' = 'log'): Phaser.GameObjects.Image {
    const img = this.add.image(x, y, kind).setDepth(10);
    this.platforms.add(img);
    const body = img.body as Phaser.Physics.Arcade.StaticBody;
    if (kind === 'vine') {
      body.setSize(img.width, 10).setOffset(0, 0);
      body.checkCollision.down = false;
      body.checkCollision.left = false;
      body.checkCollision.right = false;
    } else {
      body.setSize(img.width - 8, img.height - 8).setOffset(4, 4);
    }
    body.updateFromGameObject();
    return img;
  }

  protected addCheckpointLamp(x: number, y = this.groundY): Phaser.GameObjects.Image {
    return this.add.image(x, y, 'lamp').setOrigin(0.5, 1).setDepth(12).setAlpha(0.8);
  }

  protected addDecor(key: string, x: number, y: number, depth = 12, scale = 1): Phaser.GameObjects.Image {
    return this.add.image(x, y, key).setOrigin(0.5, 1).setDepth(depth).setScale(scale);
  }

  protected addEnemy<T extends Enemy>(e: T): T {
    this.enemies.push(e);
    this.physics.add.collider(e, this.platforms);
    return e;
  }

  protected addNpc(x: number, y: number, kind: Npc['kind']): Npc {
    const n = new Npc(this, x, y, kind);
    this.npcs.push(n);
    this.physics.add.collider(n, this.platforms);
    return n;
  }

  protected addAnimal(x: number, y: number, kind: Animal['kind']): Animal {
    const a = new Animal(this, x, y, kind);
    this.animals.push(a);
    if (kind !== 'bird') this.physics.add.collider(a, this.platforms);
    return a;
  }

  protected addDeer(x: number, y: number, real: boolean): IllusionDeer {
    const d = new IllusionDeer(this, x, y, real);
    this.deer.push(d);
    return d;
  }

  protected addLakshmana(x: number, y: number): Lakshmana {
    this.lakshmana = new Lakshmana(this, x, y);
    this.physics.add.collider(this.lakshmana, this.platforms);
    return this.lakshmana;
  }

  // ------------------------------------------------------------------ collisions

  private setupCollisions(): void {
    this.physics.add.collider(this.rama, this.platforms);
    this.physics.add.collider(this.arrows, this.platforms, (a) => this.arrowHitGround(a as Arrow));
    this.physics.add.collider(this.enemyArrows, this.platforms, (a) => (a as Arrow).stick());
    this.physics.add.overlap(this.enemyArrows, this.rama, (_r, a) => {
      const arrow = a as Arrow;
      if (!arrow.active || arrow.stuck) return;
      if (this.rama.takeDamage(arrow.damage, arrow.x)) this.onRamaHurt();
      arrow.kill();
    });
  }

  private arrowHitGround(arrow: Arrow): void {
    if (!arrow.active || arrow.stuck) return;
    if (arrow.explosive) {
      this.explodeAgneya(arrow.x, arrow.y, arrow.damage);
      arrow.kill();
      return;
    }
    arrow.stick();
  }

  private wireRama(): void {
    this.rama.on('shoot', (shot: { damage: number; speed: number; perfect: boolean; pierce: number }, x: number, y: number, angle: number) => {
      this.fireFriendlyArrow('rama', x, y, angle, shot.speed, shot.damage, shot.perfect, shot.pierce);
    });
    this.rama.on('perfect', () => {
      this.perfectCount++;
      GameState.stats.perfects++;
      this.dhyana = refillDhyana(this.dhyana, DHYANA.perfectReleaseRefillMs);
      GameState.gainTapas(TAPAS.perPerfect);
      this.shake(JUICE.perfectShakeIntensity, JUICE.perfectShakeMs);
      if (this.firstPerfect) {
        this.firstPerfect = false;
        this.say(this.rama, LINES.rama.perfectFirst, 1200);
      }
    });
    this.rama.on('sword', (box: Phaser.Geom.Rectangle, dmg: number) => this.swordSwing(box, dmg));
    this.rama.on('death', () => this.onRamaDeath());
  }

  // ------------------------------------------------------------------ projectiles

  fireFriendlyArrow(owner: ArrowOwner, x: number, y: number, angle: number, speed: number, damage: number, perfect: boolean, pierce = 0): Arrow | null {
    const arrow = this.arrows.get(x, y) as Arrow | null;
    if (!arrow) return null;
    arrow.fire(x, y, angle, speed, { owner, damage, perfect, pierce, texture: owner === 'lakshmana' ? 'arrow_lak' : undefined });
    return arrow;
  }

  fireEnemyArrow(x: number, y: number, angle: number, speed: number, damage: number): void {
    const arrow = this.enemyArrows.get(x, y) as Arrow | null;
    if (!arrow) return;
    arrow.fire(x, y, angle, speed, { owner: 'enemy', damage, texture: 'arrow_enemy', lifetimeMs: 4000 });
    Synth.whoosh(0.4);
  }

  /** Called from enemies when a melee swing lands at a point. */
  enemyMeleeHit(enemy: Enemy, cx: number, cy: number, radius: number, damage: number): void {
    const hit = (t: Phaser.Physics.Arcade.Sprite) => {
      const b = t.body as Phaser.Physics.Arcade.Body | null;
      if (!b) return false;
      return Phaser.Math.Distance.Between(cx, cy, b.center.x, b.center.y) < radius + Math.max(b.halfWidth, b.halfHeight);
    };
    if (hit(this.rama) && this.rama.takeDamage(damage, enemy.x)) this.onRamaHurt();
    if (this.lakshmana && hit(this.lakshmana)) this.lakshmana.takeDamage(damage, enemy.x);
    for (const n of this.npcs) {
      if (n.active && hit(n) && n.takeHit(damage, enemy.x)) {
        if (this.protectedNpcs.has(n)) this.applyDharma('npcHurt');
        if (n.kind === 'sage') this.say(n, LINES.sages.hurt, 700);
      }
    }
  }

  private onRamaHurt(): void {
    this.shake(JUICE.hurtShakeIntensity, JUICE.hurtShakeMs);
    this.hitStop();
    if (this.lakshmana && this.rama.hp < 30 && Math.random() < 0.3) this.say(this.lakshmana, LINES.lakshmana.hurt, 1200);
  }

  private swordSwing(box: Phaser.Geom.Rectangle, dmg: number): void {
    let hitAny = false;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const b = e.body as Phaser.Physics.Arcade.Body;
      if (Phaser.Geom.Intersects.RectangleToRectangle(box, new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height))) {
        const out = e.takeHit(dmg, { x: this.rama.x, y: this.rama.y, kind: 'sword' });
        if (out.applied) {
          hitAny = true;
          this.onEnemyHit(e, out, false);
        }
      }
    }
    for (const a of this.animals) {
      if (!a.active || a.harmed) continue;
      const b = a.body as Phaser.Physics.Arcade.Body;
      if (Phaser.Geom.Intersects.RectangleToRectangle(box, new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height))) a.harm(this.rama.x);
    }
    for (const d of this.deer) {
      if (d.active && Phaser.Geom.Rectangle.Contains(box, d.x, d.y - 30)) d.onShot();
    }
    if (hitAny) this.hitStop();
    this.onSwordUsed();
  }

  protected onSwordUsed(): void {}

  /** Arrow/enemy, arrow/animal, arrow/deer overlaps are resolved manually for pierce control. */
  private resolveArrowOverlaps(): void {
    const arrows = this.arrows.getChildren() as Arrow[];
    for (const arrow of arrows) {
      if (!arrow.active || arrow.stuck) continue;
      const ab = arrow.body as Phaser.Physics.Arcade.Body;
      const tip = { x: arrow.x + Math.cos(arrow.rotation) * 18, y: arrow.y + Math.sin(arrow.rotation) * 18 };
      for (const e of this.enemies) {
        if (!e.alive || arrow.hitTargets.has(e)) continue;
        const eb = e.body as Phaser.Physics.Arcade.Body;
        if (!Phaser.Geom.Intersects.RectangleToRectangle(new Phaser.Geom.Rectangle(ab.x, ab.y, ab.width, ab.height), new Phaser.Geom.Rectangle(eb.x, eb.y, eb.width, eb.height))) continue;
        arrow.hitTargets.add(e);
        if (arrow.owner === 'lakshmana' && e.yielding) {
          arrow.kill();
          break;
        }
        if (arrow.explosive) {
          this.explodeAgneya(arrow.x, arrow.y, arrow.damage);
          arrow.kill();
          break;
        }
        const out = e.takeHit(arrow.damage, { x: arrow.x - Math.cos(arrow.rotation) * 40, y: arrow.y, hitX: tip.x, hitY: tip.y, kind: 'arrow', perfect: arrow.perfect });
        if (out.applied) {
          if (arrow.owner === 'rama' && !arrow.getData('counted')) {
            arrow.setData('counted', true);
            GameState.stats.hits++;
          }
          this.onEnemyHit(e, out, arrow.owner === 'rama');
          if (arrow.pierce > 0) {
            arrow.pierce--;
            ab.velocity.scale(0.8);
          } else {
            arrow.kill();
            break;
          }
        } else if (e.illusion) {
          arrow.kill();
          break;
        }
      }
      if (!arrow.active) continue;
      if (arrow.owner === 'rama') {
        for (const a of this.animals) {
          if (!a.active || a.harmed) continue;
          const b = a.body as Phaser.Physics.Arcade.Body;
          if (b.hitTest(tip.x, tip.y)) {
            a.harm(arrow.x);
            arrow.kill();
            break;
          }
        }
        if (!arrow.active) continue;
        for (const d of this.deer) {
          if (!d.active) continue;
          if (Math.abs(tip.x - d.x) < 50 && tip.y < d.y && tip.y > d.y - 80) {
            d.onShot();
            arrow.kill();
            break;
          }
        }
      }
    }
    // Enemy arrows vs Lakshmana / NPCs
    for (const arrow of this.enemyArrows.getChildren() as Arrow[]) {
      if (!arrow.active || arrow.stuck) continue;
      const ab = arrow.body as Phaser.Physics.Arcade.Body;
      const rect = new Phaser.Geom.Rectangle(ab.x, ab.y, ab.width, ab.height);
      if (this.lakshmana && !this.lakshmana.kneeling) {
        const lb = this.lakshmana.body as Phaser.Physics.Arcade.Body;
        if (Phaser.Geom.Intersects.RectangleToRectangle(rect, new Phaser.Geom.Rectangle(lb.x, lb.y, lb.width, lb.height))) {
          this.lakshmana.takeDamage(arrow.damage, arrow.x);
          arrow.kill();
          continue;
        }
      }
      for (const n of this.npcs) {
        if (!n.active) continue;
        const nb = n.body as Phaser.Physics.Arcade.Body;
        if (Phaser.Geom.Intersects.RectangleToRectangle(rect, new Phaser.Geom.Rectangle(nb.x, nb.y, nb.width, nb.height))) {
          if (n.takeHit(arrow.damage, arrow.x) && this.protectedNpcs.has(n)) this.applyDharma('npcHurt');
          arrow.kill();
          break;
        }
      }
    }
  }

  protected onEnemyHit(e: Enemy, out: { damage: number; weakPoint: boolean; killed: boolean }, byRama: boolean): void {
    this.hitStop();
    if (out.weakPoint) this.shake(JUICE.perfectShakeIntensity, JUICE.perfectShakeMs);
    if (byRama) GameState.gainTapas(TAPAS.perHit);
    this.lastEnemyHitAt = this.worldNow;
    void e;
  }

  // ------------------------------------------------------------------ astras

  private tryInvokeAstra(): void {
    if (this.mantra.active || this.frozen || this.dying) return;
    if (!GameState.canInvokeAstra()) {
      this.floatText(this.rama.x, this.rama.y - 110, 'Tapas is not yet full', P.saffron);
      return;
    }
    const astra = GameState.selectedAstra;
    const params = mantraParamsFor(GameState.dharma, GameState.settings.assist);
    const cam = this.cameras.main;
    const sx = this.rama.x - cam.scrollX;
    const sy = this.rama.y - 50 - cam.scrollY;
    this.freezeWorld(true);
    this.rama.cancelDraw();
    this.mantra.start(astra, params, sx, sy, (quality) => this.onMantraDone(astra, quality), !this.shownMantraHelp);
    this.shownMantraHelp = true;
  }

  private onMantraDone(astra: AstraId, quality: number): void {
    this.freezeWorld(false);
    GameState.spendTapas(TAPAS.astraCost);
    if (quality <= 0) {
      this.floatText(this.rama.x, this.rama.y - 110, 'the mantra fizzles', P.dusk);
      this.smokeBurst(this.rama.x, this.rama.y - 60, 0.6, P.smoke);
      return;
    }
    if (astra === 'agneya') this.castAgneya(quality);
    else this.castVayavya(quality);
    this.onAstraCast(astra, quality);
  }

  protected onAstraCast(_astra: AstraId, _quality: number): void {}

  private castAgneya(quality: number): void {
    const bp = this.rama.bowPoint;
    const pointer = this.input.activePointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    const angle = Math.atan2(pointer.y - bp.y, pointer.x - bp.x);
    const dmg = astraDamage(ASTRA.agneya.baseDamage, quality);
    const arrow = this.arrows.get(bp.x, bp.y) as Arrow | null;
    if (!arrow) return;
    arrow.fire(bp.x, bp.y, angle, ASTRA.agneya.arrowSpeed, { owner: 'astra', damage: dmg, texture: 'arrow_fire', explosive: true, gravity: false, lifetimeMs: 1600 });
    arrow.setData('quality', quality);
    Synth.twang(1);
    this.rama.facing = Math.cos(angle) >= 0 ? 1 : -1;
    // flame trail
    const trail = this.time.addEvent({
      delay: 30,
      repeat: 50,
      callback: () => {
        if (!arrow.active) {
          trail.remove(false);
          return;
        }
        this.sparkle(arrow.x, arrow.y, Math.random() < 0.5 ? P.saffron : P.vermilion);
      },
    });
  }

  private explodeAgneya(x: number, y: number, damage: number): void {
    const radius = ASTRA.agneya.radius;
    Synth.explosion();
    this.shake(0.012, 260);
    this.hitStop();
    const ring = this.add.circle(x, y, 10, P.saffron, 0.7).setDepth(35);
    this.tweens.add({ targets: ring, radius, alpha: 0, duration: 420, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    for (let i = 0; i < 16; i++) {
      this.smokeBurst(x + Phaser.Math.Between(-40, 40), y + Phaser.Math.Between(-40, 40), 1.2, i % 2 ? P.saffron : P.vermilion);
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.y - 40);
      if (d <= radius) {
        const falloff = 1 - (d / radius) * 0.4;
        const out = e.takeHit(Math.round(damage * falloff), { x, y, kind: 'astra' });
        if (out.applied) {
          e.knockback(x, ASTRA.agneya.knockback);
          GameState.stats.hits++;
        }
      }
    }
    for (const a of this.animals) if (a.active && !a.harmed && Phaser.Math.Distance.Between(x, y, a.x, a.y) < radius) a.harm(x);
    this.onAstraImpact('agneya', x, y);
  }

  private castVayavya(quality: number): void {
    const range = ASTRA.vayavya.range * (0.7 + 0.3 * quality);
    const dir = this.rama.facing;
    Synth.gust();
    this.shake(0.006, 200);
    // wind streaks
    for (let i = 0; i < 14; i++) {
      const sy = this.rama.y - 90 + Math.random() * 90;
      const sx = this.rama.x + dir * (20 + Math.random() * 60);
      const streak = this.add.rectangle(sx, sy, 40 + Math.random() * 60, 3, P.ivory, 0.8).setDepth(35);
      this.tweens.add({ targets: streak, x: sx + dir * range, alpha: 0, duration: 450 + Math.random() * 250, ease: 'Cubic.easeOut', onComplete: () => streak.destroy() });
    }
    const dmg = astraDamage(ASTRA.vayavya.baseDamage, quality);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = e.x - this.rama.x;
      if (Math.sign(dx) !== dir && Math.abs(dx) > 60) continue;
      if (Math.abs(dx) > range || Math.abs(e.y - this.rama.y) > 220) continue;
      if (e.illusion) e.dispelledUntil = this.worldNow + ASTRA.vayavya.dispelDurationMs;
      const out = e.takeHit(dmg, { x: this.rama.x, y: this.rama.y, kind: 'astra' });
      if (out.applied) {
        e.knockback(this.rama.x, ASTRA.vayavya.knockback);
        e.stun(900);
      }
    }
    for (const d of [...this.deer]) if (d.active && Math.abs(d.x - this.rama.x) < range + 100) d.dispel(false);
    this.onAstraImpact('vayavya', this.rama.x, this.rama.y);
  }

  protected onAstraImpact(_astra: AstraId, _x: number, _y: number): void {}

  // ------------------------------------------------------------------ Dharma / events

  applyDharma(event: DharmaEvent): void {
    const r = GameState.applyDharma(event);
    void r;
    const tier = dharmaTier(GameState.dharma);
    if (tier !== this.lastTier) {
      this.lastTier = tier;
      if (tier === 'high') {
        this.floatText(this.rama.x, this.rama.y - 130, LINES.dharmaHigh, P.gold, 3200);
        if (this.lakshmana) this.say(this.lakshmana, LINES.lakshmana.highDharma, 2400);
      } else if (tier === 'low') {
        this.floatText(this.rama.x, this.rama.y - 130, LINES.dharmaLow, P.vermilion, 3200);
        if (this.lakshmana) this.say(this.lakshmana, LINES.lakshmana.lowDharma, 2600);
      }
    }
  }

  onEnemySurrender(e: Enemy): void {
    this.say(e, LINES.rakshasa.surrender, 1800);
    if (!this.spareHintShown) {
      this.spareHintShown = true;
      this.showPrompt(TUTORIAL.spare, 5000);
    }
  }

  onEnemySpared(e: Enemy): void {
    this.applyDharma('spare');
    GameState.stats.spared++;
    GameState.sparedCount++;
    GameState.gainTapas(TAPAS.perHonourableAct);
    this.say(this.rama, LINES.rama.spared, 1600);
    this.say(e, LINES.rakshasa.fleeing, 1500);
    this.sparkleBurst(e.x, e.y - 50, P.gold, 10);
    if (this.lakshmana && GameState.stats.spared === 2) this.say(this.lakshmana, LINES.lakshmana.enemySpared, 2200);
    if (this.spareTarget === e) {
      this.spareTarget = null;
      this.showPrompt(null);
    }
  }

  onSurrenderExpired(e: Enemy): void {
    this.floatText(e.x, e.y - 100, 'rises again', P.ivory);
    if (this.spareTarget === e) {
      this.spareTarget = null;
      this.showPrompt(null);
    }
  }

  onYieldingEnemyAttacked(e: Enemy): void {
    if (e.getData('punished')) return;
    e.setData('punished', true);
    this.applyDharma('attackSurrendering');
  }

  onEnemyKilled(e: Enemy): void {
    GameState.stats.killed++;
    this.enemies = this.enemies.filter((x) => x !== e);
    if (this.spareTarget === e) {
      this.spareTarget = null;
      this.showPrompt(null);
    }
  }

  onAnimalHarmed(a: Animal): void {
    this.applyDharma('harmAnimal');
    this.floatText(a.x, a.y - 60, 'the creature flees', P.vermilion);
  }

  nearestHostile(x: number, y: number, range: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = range;
    for (const e of this.enemies) {
      if (!e.alive || e.yielding || !e.canBeDamaged) continue;
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.y - 40);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  // ------------------------------------------------------------------ juice helpers

  hitStop(): void {
    this.hitStopUntil = performance.now() + JUICE.hitStopMs;
  }

  shake(intensity: number, ms: number): void {
    if (!GameState.settings.screenShake) return;
    this.cameras.main.shake(ms, intensity);
  }

  showDamageNumber(x: number, y: number, amount: number, color: number, big: boolean): void {
    const t = this.add.text(x + Phaser.Math.Between(-10, 10), y, `${amount}`, textStyle(big ? 26 : 20, '#' + color.toString(16).padStart(6, '0'))).setOrigin(0.5).setDepth(40);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: JUICE.damageNumberRiseMs, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
    if (big) this.tweens.add({ targets: t, scale: 1.4, yoyo: true, duration: 120 });
  }

  floatText(x: number, y: number, text: string, color: number, ms = 1600): void {
    const t = this.add.text(x, y, text, textStyle(17, '#' + color.toString(16).padStart(6, '0'))).setOrigin(0.5).setDepth(40);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: ms, ease: 'Sine.easeOut', onComplete: () => t.destroy() });
  }

  smokeBurst(x: number, y: number, scale: number, tint: number): void {
    for (let i = 0; i < 7; i++) {
      const s = this.add.image(x, y, 'smoke').setTint(tint).setDepth(35).setScale(scale * (0.6 + Math.random() * 0.6)).setAlpha(0.8);
      const ang = Math.random() * Math.PI * 2;
      const d = 20 + Math.random() * 40;
      this.tweens.add({ targets: s, x: x + Math.cos(ang) * d, y: y + Math.sin(ang) * d - 30, alpha: 0, scale: s.scale * 1.8, duration: 500 + Math.random() * 300, onComplete: () => s.destroy() });
    }
  }

  sparkle(x: number, y: number, tint: number): void {
    const s = this.add.image(x, y, 'spark').setTint(tint).setDepth(35).setScale(0.6 + Math.random() * 0.6);
    this.tweens.add({ targets: s, y: y - 20, alpha: 0, angle: 90, duration: 500, onComplete: () => s.destroy() });
  }

  sparkleBurst(x: number, y: number, tint: number, n: number): void {
    for (let i = 0; i < n; i++) this.sparkle(x + Phaser.Math.Between(-30, 30), y + Phaser.Math.Between(-40, 20), tint);
  }

  footprint(x: number, y: number): void {
    const f = this.add.image(x, y - 6, 'footprint').setDepth(11).setAlpha(1).setScale(1.5);
    const glow = this.add.circle(x, y - 6, 14, P.gold, 0.25).setDepth(11);
    this.tweens.add({ targets: [f, glow], alpha: 0, duration: 16000, onComplete: () => { f.destroy(); glow.destroy(); } });
    this.tweens.add({ targets: glow, scale: 1.5, yoyo: true, repeat: -1, duration: 800 });
  }

  say(target: Phaser.GameObjects.Components.Transform, text: string, ms = 2000): void {
    this.bubbles = this.bubbles.filter((b) => {
      if ((b as unknown as { target: unknown }).target === target) {
        b.destroy();
        return false;
      }
      return !b.destroyed;
    });
    this.bubbles.push(new SpeechBubble(this, target, text, ms));
  }

  showPrompt(text: string | null, ms?: number): void {
    GameState.events.emit('prompt', text, ms);
  }

  /** Show a tutorial prompt once per level. */
  protected tutorial(id: keyof typeof TUTORIAL, ms = 4500): boolean {
    if (this.tutorialSeen.has(id)) return false;
    this.tutorialSeen.add(id);
    this.showPrompt(TUTORIAL[id], ms);
    return true;
  }

  setObjective(text: string | null): void {
    GameState.events.emit('objective', text);
  }

  // ------------------------------------------------------------------ checkpoints / death

  protected reachCheckpoint(index: number, lamp?: Phaser.GameObjects.Image): void {
    if (index <= this.checkpointIndex && GameState.checkpoint?.scene === this.levelKey) return;
    this.checkpointIndex = index;
    const cp = GameState.toCheckpoint(this.levelKey, index);
    GameState.checkpoint = cp;
    saveCheckpoint(cp);
    this.showPrompt(TUTORIAL.checkpoint, 1800);
    Synth.shimmer();
    if (lamp) {
      lamp.setAlpha(1);
      const glow = this.add.circle(lamp.x, lamp.y - 56, 14, P.saffron, 0.5).setDepth(11);
      this.tweens.add({ targets: glow, alpha: 0.2, scale: 1.4, yoyo: true, repeat: -1, duration: 900 });
    }
    // Sages' blessing is granted per level at high Dharma; handled by levels.
  }

  private onRamaDeath(): void {
    if (this.dying) return;
    this.dying = true;
    this.rama.cancelDraw();
    this.rama.anims.stop();
    this.rama.setTexture('rama_kneel');
    Synth.setDhyana(false);
    const cam = this.cameras.main;
    const dim = this.add.rectangle(SCREEN.width / 2, SCREEN.height / 2, SCREEN.width, SCREEN.height, P.night, 0).setScrollFactor(0).setDepth(200);
    this.tweens.add({ targets: dim, fillAlpha: 0.85, duration: 1000 });
    this.time.delayedCall(1000, () => {
      const frame = makeFrame(this, SCREEN.width / 2 - 200, SCREEN.height / 2 - 70, 400, 140).setScrollFactor(0).setDepth(201);
      const t = this.add.text(SCREEN.width / 2, SCREEN.height / 2 - 20, 'Rise again', textStyle(36, CSS.gold)).setOrigin(0.5).setScrollFactor(0).setDepth(202);
      const sub = this.add.text(SCREEN.width / 2, SCREEN.height / 2 + 28, 'Click or press any key · Dharma is kept', textStyle(16, CSS.ivory)).setOrigin(0.5).setScrollFactor(0).setDepth(202);
      void frame;
      void t;
      void sub;
      const restart = () => {
        this.input.off('pointerdown', restart);
        this.input.keyboard?.off('keydown', restart);
        cam.fadeOut(300, 0x1b, 0x10, 0x35);
        cam.once('camerafadeoutcomplete', () => {
          const idx = GameState.checkpoint?.scene === this.levelKey ? GameState.checkpoint.index : 0;
          this.scene.restart({ checkpointIndex: idx });
        });
      };
      this.time.delayedCall(300, () => {
        this.input.once('pointerdown', restart);
        this.input.keyboard?.once('keydown', restart);
      });
    });
  }

  protected finishLevel(next: string, data: object, delayMs = 800): void {
    if (this.levelComplete) return;
    this.levelComplete = true;
    this.rama.controlsEnabled = false;
    this.rama.cancelDraw();
    Synth.setDhyana(false);
    this.time.delayedCall(delayMs, () => {
      this.cameras.main.fadeOut(600, 0x1b, 0x10, 0x35);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.stop('HUDScene');
        this.scene.start(next, data);
      });
    });
  }

  // ------------------------------------------------------------------ freeze / dhyana

  freezeWorld(on: boolean): void {
    this.frozen = on;
    if (on) {
      this.physics.world.pause();
      this.anims.pauseAll();
      this.tweens.pauseAll();
    } else {
      this.physics.world.resume();
      this.anims.resumeAll();
      this.tweens.resumeAll();
    }
  }

  private updateDhyana(realDelta: number): void {
    const want = this.keys.dhyana.isDown && this.rama.controlsEnabled && !this.dying;
    const prev = this.dhyana.active;
    this.dhyana = tickDhyana(this.dhyana, realDelta, want);
    this.dhyanaActive = this.dhyana.active;
    if (this.dhyanaActive !== prev) {
      Synth.setDhyana(this.dhyanaActive);
      if (this.dhyanaActive && !this.tutorialSeen.has('dhyanaLine')) {
        this.tutorialSeen.add('dhyanaLine');
        this.say(this.rama, LINES.rama.dhyana, 1200);
      }
    }
    const scale = worldTimeScale(this.dhyana);
    this.physics.world.timeScale = 1 / scale;
    this.time.timeScale = scale;
    this.tweens.timeScale = scale;
    this.anims.globalTimeScale = scale;
    const targetAlpha = this.dhyanaActive ? 1 : 0;
    this.vignette.alpha = Phaser.Math.Linear(this.vignette.alpha, targetAlpha, 0.15);
    this.dhyanaBlend = Phaser.Math.Linear(this.dhyanaBlend, targetAlpha, 0.15);
    if (this.dhyanaBlend < 0.01) this.dhyanaBlend = 0;
    if (this.colorMatrix) {
      this.colorMatrix.reset();
      if (this.dhyanaBlend > 0) {
        this.colorMatrix.saturate(-0.75 * this.dhyanaBlend, false);
        this.colorMatrix.brightness(1 - 0.08 * this.dhyanaBlend, true);
      }
    }
    GameState.events.emit('dhyana', dhyanaFraction(this.dhyana), this.dhyanaActive);
  }

  // ------------------------------------------------------------------ update

  update(time: number, delta: number): void {
    // Cap only pathological hitches; the bow draw is timed from this value so a
    // 20–30 fps machine must not shorten the player's draw.
    const realDelta = Math.min(delta, 100);

    if (this.mantra.active) {
      this.mantra.update();
      return;
    }
    if (this.frozen) return;

    // Pause (ignore the Esc that just resumed us)
    const pausePressed = this.pressed.pause;
    this.pressed.pause = false;
    if (pausePressed && !this.dying && performance.now() - this.resumedAt > 250) {
      this.scene.launch('PauseScene', { level: this.scene.key });
      this.scene.pause();
      return;
    }

    // Hit-stop
    const nowReal = performance.now();
    if (nowReal < this.hitStopUntil) {
      this.physics.world.isPaused = true;
      return;
    }
    if (this.physics.world.isPaused) this.physics.world.isPaused = false;

    this.updateDhyana(realDelta);
    const scale = worldTimeScale(this.dhyana);
    this.worldDt = realDelta * scale;
    this.worldNow += this.worldDt;
    GameState.stats.timeMs += realDelta;

    // Rama input
    const pointer = this.input.activePointer;
    const world = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    const mouseDown = pointer.leftButtonDown() && !this.dying;
    const rightDown = pointer.rightButtonDown();
    const swordPressed = rightDown && !this.rightWasDown;
    this.rightWasDown = rightDown;
    this.rama.updateRama(realDelta, { x: world.x, y: world.y }, mouseDown, swordPressed);

    const p = this.pressed;
    this.pressed = { ...p, astra: false, spare: false, cmd: false, swap: false };
    if (!this.dying && this.rama.controlsEnabled) {
      if (p.astra) this.tryInvokeAstra();
      if (p.swap && GameState.unlockedAstras.length > 1) GameState.cycleAstra();
      if (p.cmd && this.lakshmana) this.lakshmana.toggleMode();
      if (p.spare) this.trySpare();
    }
    this.recoverFalls();

    // Entities
    for (const e of this.enemies) if (e.active) e.updateEnemy(this.worldDt);
    for (const n of this.npcs) if (n.active) n.updateNpc();
    for (const a of this.animals) if (a.active) a.updateAnimal(this.worldDt);
    this.animals = this.animals.filter((a) => a.active);
    for (const d of this.deer) if (d.active) d.updateDeer(this.worldDt);
    this.deer = this.deer.filter((d) => d.active);
    this.lakshmana?.updateLak(this.worldDt);
    this.resolveArrowOverlaps();
    this.updateSparePrompt();
    this.bubbles = this.bubbles.filter((b) => b.update(this.time.now));

    this.updateLevel(time, this.worldDt);
  }

  /** Right-mouse edge detection (JustDown equivalent for the pointer). */
  private rightWasDown = false;

  private updateSparePrompt(): void {
    let best: Enemy | null = null;
    let bestD = 170;
    for (const e of this.enemies) {
      if (!e.active || e.state !== 'surrender') continue;
      const d = Phaser.Math.Distance.Between(this.rama.x, this.rama.y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (best !== this.spareTarget) {
      this.spareTarget = best;
      if (best) this.showPrompt('Spare (R)');
      else this.showPrompt(null);
    }
  }

  private trySpare(): void {
    if (this.spareTarget && this.spareTarget.state === 'surrender') {
      this.spareTarget.spare();
    } else {
      this.onInteract();
    }
  }

  /** R pressed with no surrender target: levels use this for quests. */
  protected onInteract(): void {}

  protected abstract updateLevel(time: number, worldDt: number): void;

  /** Count of enemies still alive and not yielding. */
  protected hostilesAlive(): number {
    return this.enemies.filter((e) => e.alive && !e.yielding).length;
  }

  protected get lowDharma(): boolean {
    return GameState.dharma < DHARMA.lowThreshold;
  }

  protected get surrenderPromptMs(): number {
    return ENEMY.surrender.promptMs;
  }

  protected get perfectReleases(): number {
    return this.perfectCount;
  }

  protected get timeSinceEnemyHit(): number {
    return this.worldNow - this.lastEnemyHitAt;
  }
}
