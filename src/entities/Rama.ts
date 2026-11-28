/**
 * Rama: movement (coyote time, jump buffer), dodge roll, bow aim/draw/release
 * with perfect-release window, sword combo, hurt/invulnerability.
 * Emits: 'shoot' (shot, x, y, angle), 'sword' (hitbox, damage, comboIndex),
 *        'perfect', 'hurt', 'death', 'dodge'
 */
import Phaser from 'phaser';
import { ARCHERY, RAMA, SWORD } from '../config/balance';
import { KEYS } from '../config/controls';
import { PALETTE as P } from '../art/palette';
import { arrowShot, damageTaken, drawLevel, nextComboIndex, swordDamage, type ArrowShot } from '../systems/Combat';
import { Synth } from '../audio/synth';
import { GameState } from '../state/GameState';

export interface RamaKeys {
  left: Phaser.Input.Keyboard.Key;
  right: Phaser.Input.Keyboard.Key;
  jump: Phaser.Input.Keyboard.Key;
  dodge: Phaser.Input.Keyboard.Key;
  sword: Phaser.Input.Keyboard.Key;
  dhyana: Phaser.Input.Keyboard.Key;
}

export class Rama extends Phaser.Physics.Arcade.Sprite {
  hp = RAMA.maxHealth;
  maxHp = RAMA.maxHealth;
  facing: 1 | -1 = 1;
  controlsEnabled = true;
  /** Set by the level when a surrender prompt or interaction is available. */
  readonly bow: Phaser.GameObjects.Image;
  private readonly bowGfx: Phaser.GameObjects.Graphics;
  private keys: RamaKeys;

  // movement
  private lastGroundedAt = 0;
  private jumpPressedAt = -Infinity;
  private jumpHeld = false;
  // Edge-triggered inputs are captured from key events so a tap shorter than a
  // frame is never lost (Phaser clears `_justDown` on key-up).
  private dodgeQueued = false;
  private swordQueued = false;
  private keyListeners: Array<[string, () => void]> = [];

  // dodge
  private dodgeUntil = 0;
  private dodgeCooldownUntil = 0;
  private dodgeDir: 1 | -1 = 1;

  // bow
  private drawing = false;
  private drawHeldMs = 0;
  private aimAngle = 0;
  private lastCreakAt = 0;
  private wobbleT = 0;
  private mouseWasDown = false;

  // sword
  private comboIndex = -1;
  private lastSwordAt = -Infinity;
  private swordBusyUntil = 0;

  // hurt
  private invulnUntil = 0;
  private hurtUntil = 0;
  dead = false;

  constructor(scene: Phaser.Scene, x: number, y: number, keys: RamaKeys) {
    super(scene, x, y, 'rama_idle0');
    this.keys = keys;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(26, 70).setOffset(19, 12);
    body.setMaxVelocityY(1400);
    this.setCollideWorldBounds(true);
    this.setDepth(20);

    this.bow = scene.add.image(x, y - 44, 'bow').setOrigin(0.9, 0.5).setDepth(21);
    this.bowGfx = scene.add.graphics().setDepth(22);
    this.play('rama_idle');

    const kb = scene.input.keyboard!;
    const listen = (ev: string, fn: () => void) => {
      kb.on(ev, fn);
      this.keyListeners.push([ev, fn]);
    };
    listen(`keydown-${KEYS.jump}`, () => (this.jumpPressedAt = scene.time.now));
    listen(`keydown-${KEYS.dodge}`, () => (this.dodgeQueued = true));
    listen(`keydown-${KEYS.sword}`, () => (this.swordQueued = true));
  }

  get isDodging(): boolean {
    return this.scene.time.now < this.dodgeUntil;
  }

  get isInvulnerable(): boolean {
    const t = this.scene.time.now;
    return t < this.invulnUntil || (this.isDodging && t < this.dodgeUntil - (RAMA.dodge.durationMs - RAMA.dodge.invulnMs));
  }

  get isDrawing(): boolean {
    return this.drawing;
  }

  get drawFraction(): number {
    return drawLevel(this.drawHeldMs);
  }

  /** Point where arrows leave the bow (world coordinates). */
  get bowPoint(): { x: number; y: number } {
    return { x: this.x + this.facing * 10, y: this.y - 44 };
  }

  /**
   * @param realDelta  unscaled ms (used for drawing the bow, so Dhyana does not slow the draw)
   * @param pointer    world-space aim point
   * @param mouseDown  left button
   * @param swordDown  right button or F
   */
  updateRama(realDelta: number, pointer: { x: number; y: number }, mouseDown: boolean, swordPressed: boolean): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const now = this.scene.time.now;
    const grounded = body.blocked.down || body.touching.down;
    if (grounded) this.lastGroundedAt = now;

    if (this.dead) {
      body.setVelocityX(0);
      this.updateBowVisual(false);
      return;
    }

    const stunned = now < this.hurtUntil;
    const canAct = this.controlsEnabled && !stunned;

    // ---------------------------------------------------------------- aim
    const bp = this.bowPoint;
    this.aimAngle = Math.atan2(pointer.y - bp.y, pointer.x - bp.x);

    // ---------------------------------------------------------------- dodge
    const dodgePressed = this.dodgeQueued;
    this.dodgeQueued = false;
    if (canAct && dodgePressed && now >= this.dodgeCooldownUntil && !this.isDodging) {
      this.dodgeDir = this.keys.left.isDown && !this.keys.right.isDown ? -1 : this.keys.right.isDown ? 1 : this.facing;
      this.dodgeUntil = now + RAMA.dodge.durationMs;
      this.dodgeCooldownUntil = now + RAMA.dodge.durationMs + RAMA.dodge.cooldownMs;
      this.cancelDraw();
      Synth.roll();
      this.emit('dodge');
    }

    if (this.isDodging) {
      body.setVelocityX(this.dodgeDir * RAMA.dodge.speed);
      this.facing = this.dodgeDir;
      this.setTexture('rama_roll');
      this.anims.stop();
      this.setFlipX(this.facing < 0);
      this.setAlpha(0.85);
      this.updateBowVisual(false);
      return;
    }
    this.setAlpha(1);

    // ---------------------------------------------------------------- move
    let move = 0;
    if (canAct) {
      if (this.keys.left.isDown) move -= 1;
      if (this.keys.right.isDown) move += 1;
    }
    const speed = this.drawing ? RAMA.runSpeed * 0.55 : RAMA.runSpeed;
    body.setVelocityX(move * speed);
    if (move !== 0 && !this.drawing) this.facing = move > 0 ? 1 : -1;
    if (this.drawing) this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;

    // ---------------------------------------------------------------- jump (coyote + buffer)
    const wantsJump = canAct && now - this.jumpPressedAt <= RAMA.jumpBufferMs;
    const canCoyote = now - this.lastGroundedAt <= RAMA.coyoteMs;
    if (canAct && wantsJump && canCoyote && body.velocity.y >= -10) {
      body.setVelocityY(-RAMA.jumpVelocity);
      this.jumpPressedAt = -Infinity;
      this.lastGroundedAt = -Infinity;
      this.jumpHeld = true;
      Synth.jump();
    }
    if (this.jumpHeld && !this.keys.jump.isDown && now - this.jumpPressedAt > 40) {
      this.jumpHeld = false;
      if (body.velocity.y < -200) body.setVelocityY(body.velocity.y * 0.55); // variable jump height
    }

    // ---------------------------------------------------------------- bow
    const swordBusy = now < this.swordBusyUntil;
    if (canAct && !swordBusy) {
      if (mouseDown && !this.mouseWasDown) {
        this.drawing = true;
        this.drawHeldMs = 0;
        this.lastCreakAt = 0;
      }
      if (this.drawing && mouseDown) {
        this.drawHeldMs += realDelta;
        if (this.drawHeldMs - this.lastCreakAt > 110 && this.drawHeldMs < ARCHERY.drawTimeMs + 60) {
          this.lastCreakAt = this.drawHeldMs;
          Synth.drawCreak(this.drawFraction);
        }
      }
      if (this.drawing && !mouseDown) this.release();
    } else if (this.drawing && !mouseDown) {
      this.cancelDraw();
    }
    this.mouseWasDown = mouseDown;

    // ---------------------------------------------------------------- sword
    const swordNow = swordPressed || this.swordQueued;
    this.swordQueued = false;
    if (canAct && swordNow && !swordBusy) {
      this.cancelDraw();
      this.comboIndex = nextComboIndex(this.comboIndex, now - this.lastSwordAt);
      if (now - this.lastSwordAt > SWORD.comboWindowMs) this.comboIndex = 0;
      this.lastSwordAt = now;
      this.swordBusyUntil = now + SWORD.swingMs;
      const dmg = swordDamage(this.comboIndex);
      const hit = new Phaser.Geom.Rectangle(
        this.facing > 0 ? this.x : this.x - SWORD.range,
        this.y - 70,
        SWORD.range,
        76,
      );
      Synth.sword();
      this.emit('sword', hit, dmg, this.comboIndex);
      this.setTexture(this.comboIndex === 2 ? 'rama_attack1' : 'rama_attack0');
    }

    // ---------------------------------------------------------------- animation
    this.setFlipX(this.facing < 0);
    if (stunned) {
      this.anims.stop();
      this.setTexture('rama_hurt');
    } else if (now < this.swordBusyUntil) {
      this.anims.stop();
    } else if (this.drawing) {
      this.anims.stop();
      this.setTexture('rama_draw');
    } else if (!grounded) {
      this.anims.stop();
      this.setTexture(body.velocity.y < 0 ? 'rama_run1' : 'rama_run3');
    } else if (move !== 0) {
      this.play('rama_run', true);
    } else {
      this.play('rama_idle', true);
    }

    this.updateBowVisual(true, realDelta);
  }

  private release(): void {
    const held = this.drawHeldMs;
    this.drawing = false;
    if (held < ARCHERY.minDrawToFire * ARCHERY.drawTimeMs) {
      this.bowGfx.clear();
      return;
    }
    const shot: ArrowShot = arrowShot(held);
    const bp = this.bowPoint;
    Synth.twang(drawLevel(held));
    if (shot.perfect) {
      Synth.bell();
      this.emit('perfect');
    }
    this.emit('shoot', shot, bp.x, bp.y, this.aimAngle);
    GameState.stats.shots++;
  }

  cancelDraw(): void {
    this.drawing = false;
    this.drawHeldMs = 0;
    this.bowGfx.clear();
  }

  private updateBowVisual(visible: boolean, realDelta = 16): void {
    this.bowGfx.clear();
    if (!visible) {
      this.bow.setVisible(false);
      return;
    }
    const bp = this.bowPoint;
    const level = this.drawing ? this.drawFraction : 0;
    this.bow.setVisible(true).setPosition(bp.x, bp.y);
    const angle = this.drawing ? this.aimAngle : this.facing > 0 ? -0.25 : Math.PI + 0.25;
    this.bow.setRotation(angle);
    this.bow.setFlipY(Math.cos(angle) < 0);

    // Bowstring: tips at local (-21, ±42); nock pulled back by draw.
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const local = (lx: number, ly: number) => ({ x: bp.x + lx * cos - ly * sin, y: bp.y + lx * sin + ly * cos });
    const tipA = local(-21, -42);
    const tipB = local(-21, 42);
    const nock = local(-21 - 34 * level, 0);
    this.bowGfx.lineStyle(2, P.ivory, 0.95);
    this.bowGfx.lineBetween(tipA.x, tipA.y, nock.x, nock.y);
    this.bowGfx.lineBetween(nock.x, nock.y, tipB.x, tipB.y);

    if (!this.drawing) return;

    // Nocked arrow
    const arrowTail = nock;
    const arrowHead = local(24 - 34 * level + 20, 0);
    this.bowGfx.lineStyle(3, level >= 1 ? P.gold : P.earth, 1);
    this.bowGfx.lineBetween(arrowTail.x, arrowTail.y, arrowHead.x, arrowHead.y);

    // Aim line: longer and steadier as the draw completes.
    this.wobbleT += realDelta / 1000;
    const wobble = Math.sin(this.wobbleT * 13) * ARCHERY.aimWobbleMax * (1 - level) * (1 - level);
    const a = angle + wobble;
    const len = ARCHERY.aimLineBaseLength + (ARCHERY.aimLineFullLength - ARCHERY.aimLineBaseLength) * level;
    const full = this.drawHeldMs >= ARCHERY.drawTimeMs;
    const inPerfect = full && this.drawHeldMs <= ARCHERY.drawTimeMs + ARCHERY.perfectWindowMs;
    const color = inPerfect ? P.gold : full ? P.saffron : P.ivory;
    const alpha = 0.25 + 0.55 * level;
    const sx = bp.x + Math.cos(a) * 30;
    const sy = bp.y + Math.sin(a) * 30;
    const ex = bp.x + Math.cos(a) * (30 + len);
    const ey = bp.y + Math.sin(a) * (30 + len);
    this.bowGfx.lineStyle(inPerfect ? 2.5 : 1.5, color, alpha);
    // dashed line
    const segs = 8;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 0.55) / segs;
      this.bowGfx.lineBetween(
        Phaser.Math.Linear(sx, ex, t0),
        Phaser.Math.Linear(sy, ey, t0),
        Phaser.Math.Linear(sx, ex, t1),
        Phaser.Math.Linear(sy, ey, t1),
      );
    }
    // draw ring at the tip grows with level; flashes gold in the perfect window
    this.bowGfx.lineStyle(2, color, alpha + 0.2);
    this.bowGfx.strokeCircle(ex, ey, 4 + 6 * (1 - level));
    if (inPerfect) {
      this.bowGfx.fillStyle(P.gold, 0.6);
      this.bowGfx.fillCircle(ex, ey, 5);
    }
  }

  /** Returns true if damage was applied. */
  takeDamage(raw: number, fromX: number): boolean {
    if (this.dead || this.isInvulnerable) return false;
    const dmg = damageTaken(raw, GameState.settings.assist);
    this.hp = Math.max(0, this.hp - dmg);
    const now = this.scene.time.now;
    this.invulnUntil = now + RAMA.hurtInvulnMs;
    this.hurtUntil = now + 220;
    this.cancelDraw();
    const dir = this.x < fromX ? -1 : 1;
    (this.body as Phaser.Physics.Arcade.Body).setVelocity(dir * RAMA.knockback, -160);
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(80, () => this.clearTint());
    Synth.hurt();
    GameState.events.emit('health', this.hp, this.maxHp);
    this.emit('hurt', dmg);
    if (this.hp <= 0) {
      this.dead = true;
      this.emit('death');
    }
    return true;
  }

  heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
    GameState.events.emit('health', this.hp, this.maxHp);
  }

  resetHealth(): void {
    this.hp = this.maxHp;
    this.dead = false;
    GameState.events.emit('health', this.hp, this.maxHp);
  }

  destroy(fromScene?: boolean): void {
    const kb = this.scene?.input?.keyboard;
    if (kb) for (const [ev, fn] of this.keyListeners) kb.off(ev, fn);
    this.keyListeners = [];
    this.bow?.destroy();
    this.bowGfx?.destroy();
    super.destroy(fromScene);
  }

  static createKeys(scene: Phaser.Scene): RamaKeys {
    const kb = scene.input.keyboard!;
    return {
      left: kb.addKey(KEYS.left),
      right: kb.addKey(KEYS.right),
      jump: kb.addKey(KEYS.jump),
      dodge: kb.addKey(KEYS.dodge),
      sword: kb.addKey(KEYS.sword),
      dhyana: kb.addKey(KEYS.dhyana),
    };
  }
}
