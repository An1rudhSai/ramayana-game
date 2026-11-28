import Phaser from 'phaser';
import { ARCHERY, RAMA } from '../config/balance';

export type ArrowOwner = 'rama' | 'lakshmana' | 'enemy' | 'astra';

export interface ArrowOptions {
  owner: ArrowOwner;
  damage: number;
  perfect?: boolean;
  pierce?: number;
  texture?: string;
  /** Agneyastra: explode on first contact. */
  explosive?: boolean;
  gravity?: boolean;
  lifetimeMs?: number;
}

export class Arrow extends Phaser.Physics.Arcade.Sprite {
  owner: ArrowOwner = 'rama';
  damage = 0;
  perfect = false;
  pierce = 0;
  explosive = false;
  hitTargets = new Set<Phaser.GameObjects.GameObject>();
  private bornAt = 0;
  private lifetimeMs = ARCHERY.arrowLifetimeMs;
  stuck = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'arrow');
    this.setDepth(19);
  }

  fire(x: number, y: number, angle: number, speed: number, opts: ArrowOptions): void {
    this.enableBody(true, x, y, true, true);
    this.setActive(true).setVisible(true).setAlpha(1);
    this.owner = opts.owner;
    this.damage = opts.damage;
    this.perfect = !!opts.perfect;
    this.pierce = opts.pierce ?? 0;
    this.explosive = !!opts.explosive;
    this.hitTargets.clear();
    this.stuck = false;
    this.bornAt = this.scene.time.now;
    this.lifetimeMs = opts.lifetimeMs ?? ARCHERY.arrowLifetimeMs;
    this.setTexture(opts.texture ?? (this.perfect ? 'arrow_gold' : 'arrow'));
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(14, 6).setOffset(28, 3);
    body.setAllowGravity(true);
    const useGravity = opts.gravity !== false;
    body.setGravityY(useGravity ? -RAMA.gravity * (1 - ARCHERY.arrowGravityFactor) : -RAMA.gravity);
    body.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    this.setRotation(angle);
    this.setScale(this.perfect ? 1.15 : 1);
  }

  /** Stick into the ground/platform briefly, then fade. */
  stick(): void {
    if (this.stuck) return;
    this.stuck = true;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.stop();
    body.setAllowGravity(false);
    body.enable = false;
    this.scene.tweens.add({ targets: this, alpha: 0, duration: 600, delay: 400, onComplete: () => this.kill() });
  }

  kill(): void {
    this.disableBody(true, true);
    this.setActive(false).setVisible(false);
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (!this.active || this.stuck) return;
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (body.velocity.lengthSq() > 1) this.setRotation(Math.atan2(body.velocity.y, body.velocity.x));
    if (time - this.bornAt > this.lifetimeMs) this.kill();
    const wb = this.scene.physics.world.bounds;
    if (this.x < wb.x - 100 || this.x > wb.right + 100 || this.y > wb.bottom + 200) this.kill();
  }
}
