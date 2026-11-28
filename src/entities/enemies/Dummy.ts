import type { BaseLevelScene } from '../../scenes/BaseLevelScene';
import { Enemy, type HitOutcome, type HitSource } from './Enemy';

/** Training dummy: takes hits (damage numbers, flash, wobble) but never dies or surrenders. */
export class Dummy extends Enemy {
  hitsTaken = 0;
  weakHits = 0;
  perfectHits = 0;

  constructor(level: BaseLevelScene, x: number, y: number) {
    super(level, x, y, 'dummy', 999999);
    this.surrenderChance = 0;
    this.tapasReward = 0;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(36, 90).setOffset(14, 20);
    body.setImmovable(true);
    body.setAllowGravity(false);
    this.weakPoint = { dx: 0, dy: -56, r: 12 };
  }

  takeHit(rawDamage: number, src: HitSource): HitOutcome {
    const out = super.takeHit(rawDamage, src);
    if (out.applied) {
      this.hitsTaken++;
      if (out.weakPoint) this.weakHits++;
      if (src.perfect) this.perfectHits++;
      this.hp = this.maxHp; // never wears down
      this.state = 'idle';
      this.setTexture('dummy_idle0');
      (this.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      this.scene.tweens.add({ targets: this, angle: src.x < this.x ? 8 : -8, duration: 80, yoyo: true, ease: 'Sine.easeInOut' });
    }
    return out;
  }

  protected updateAI(): void {
    (this.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
  }
}
