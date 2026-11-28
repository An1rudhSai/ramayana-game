/**
 * Friendly NPCs: sages (can be hurt; −3 Dharma per hit), the child, Sita,
 * the goat. They never die; at 0 HP a sage kneels until the encounter ends.
 */
import Phaser from 'phaser';
import type { BaseLevelScene } from '../scenes/BaseLevelScene';
import { Synth } from '../audio/synth';
import { PALETTE as P } from '../art/palette';

export type NpcKind = 'sage' | 'child' | 'sita' | 'goat';

export class Npc extends Phaser.Physics.Arcade.Sprite {
  level: BaseLevelScene;
  kind: NpcKind;
  hp = 30;
  maxHp = 30;
  hurtCount = 0;
  down = false;
  /** Goat: follows Rama once found. */
  following = false;
  private hurtInvulnUntil = 0;

  constructor(level: BaseLevelScene, x: number, y: number, kind: NpcKind) {
    const tex = kind === 'goat' ? 'goat' : `${kind}_idle0`;
    super(level, x, y, tex);
    this.level = level;
    this.kind = kind;
    level.add.existing(this);
    level.physics.add.existing(this);
    this.setOrigin(0.5, 1).setDepth(15);
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (kind === 'goat') body.setSize(40, 40).setOffset(12, 14);
    else body.setSize(26, 70).setOffset(19, 12);
    body.setCollideWorldBounds(true);
    if (kind !== 'goat') this.play(`${kind}_idle`);
    if (kind === 'sage') {
      this.anims.stop();
      this.setTexture('sage_pray');
    }
  }

  /** Called when an enemy strikes the NPC. Returns true if damage counted. */
  takeHit(dmg: number, fromX: number): boolean {
    if (this.down || this.level.time.now < this.hurtInvulnUntil) return false;
    this.hurtInvulnUntil = this.level.time.now + 700;
    this.hp = Math.max(0, this.hp - dmg);
    this.hurtCount++;
    this.setTintFill(0xffffff);
    this.level.time.delayedCall(80, () => this.clearTint());
    Synth.hurt();
    this.level.showDamageNumber(this.x, this.y - 90, dmg, P.vermilion, false);
    const dir = this.x < fromX ? -1 : 1;
    (this.body as Phaser.Physics.Arcade.Body).setVelocityX(dir * 120);
    if (this.hp <= 0) {
      this.down = true;
      this.anims.stop();
      this.setTexture(this.kind === 'sage' ? 'sage_kneel' : `${this.kind}_idle0`);
      this.setAlpha(0.7);
    } else if (this.kind === 'sage') {
      this.anims.stop();
      this.setTexture('sage_hurt');
      this.level.time.delayedCall(400, () => {
        if (!this.down) this.setTexture('sage_pray');
      });
    }
    return true;
  }

  recover(): void {
    this.down = false;
    this.hp = this.maxHp;
    this.setAlpha(1);
    if (this.kind === 'sage') this.setTexture('sage_pray');
  }

  updateNpc(): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.kind === 'goat' && this.following) {
      const rama = this.level.rama;
      const dx = rama.x - this.x;
      if (Math.abs(dx) > 70) {
        body.setVelocityX(Math.sign(dx) * 190);
        this.setFlipX(dx < 0);
        if (body.blocked.down && (body.blocked.left || body.blocked.right || rama.y < this.y - 50)) body.setVelocityY(-480);
      } else body.setVelocityX(0);
    } else if (body.blocked.down) {
      body.setVelocityX(body.velocity.x * 0.8);
    }
  }
}
