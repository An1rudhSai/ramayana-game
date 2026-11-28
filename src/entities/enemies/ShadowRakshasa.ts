import { ENEMY } from '../../config/balance';
import type { BaseLevelScene } from '../../scenes/BaseLevelScene';
import { Rakshasa } from './Rakshasa';

/** Illusion enemy: only harmed during Dhyana or after the wind astra dispels it. */
export class ShadowRakshasa extends Rakshasa {
  constructor(level: BaseLevelScene, x: number, y: number) {
    super(level, x, y, 'shadow', ENEMY.shadow.health);
    this.cfg = { ...ENEMY.rakshasa, ...ENEMY.shadow, windupMs: 350, surrenderChance: 0, tapas: 5 };
    this.illusion = true;
    this.surrenderChance = 0; // illusions have no will to surrender
    this.tapasReward = 5;
    this.setAlpha(0.8);
    level.tweens.add({ targets: this, alpha: 0.55, yoyo: true, repeat: -1, duration: 500, ease: 'Sine.easeInOut' });
    this.weakGlow.setFillStyle(0xb080ff, 0.2);
  }

  protected updateAI(worldDt: number): void {
    // Shadows look solid during Dhyana / dispel, faint otherwise.
    const vulnerable = this.canBeDamaged;
    this.setTint(vulnerable ? 0xffffff : 0x9a7acc);
    super.updateAI(worldDt);
  }
}
