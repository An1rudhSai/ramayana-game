/**
 * ALL tunable numbers for the game live here.
 * Nothing in entities/scenes should hard-code a gameplay constant.
 */

export const SCREEN = {
  width: 1280,
  height: 720,
};

export const RAMA = {
  runSpeed: 220,
  jumpVelocity: 520,
  gravity: 1200,
  coyoteMs: 100,
  jumpBufferMs: 100,
  maxHealth: 100,
  dodge: {
    durationMs: 350,
    speed: 260,
    invulnMs: 250,
    cooldownMs: 800,
  },
  hurtInvulnMs: 500,
  knockback: 180,
};

export const ARCHERY = {
  drawTimeMs: 600,
  perfectWindowMs: 120,
  baseDamage: 8,
  drawDamage: 22,
  minSpeed: 600,
  maxSpeed: 1400,
  perfectDamageMultiplier: 1.5,
  weakPointMultiplier: 2,
  arrowGravityFactor: 0.3, // fraction of world gravity applied to arrows
  arrowLifetimeMs: 2500,
  minDrawToFire: 0.08,
  aimLineBaseLength: 60,
  aimLineFullLength: 220,
  aimWobbleMax: 0.12, // radians of wobble at draw level 0
};

export const SWORD = {
  comboDamage: [10, 10, 18],
  range: 64,
  comboWindowMs: 450,
  swingMs: 180,
  knockback: 220,
};

export const JUICE = {
  hitStopMs: 40,
  perfectShakeIntensity: 0.004,
  perfectShakeMs: 120,
  hurtShakeIntensity: 0.006,
  hurtShakeMs: 160,
  flashMs: 80,
  damageNumberRiseMs: 700,
};

export const DHYANA = {
  worldTimeScale: 0.3,
  meterMaxMs: 4000,
  refillPerSecondMs: 400, // meter regained per real second while not focusing
  perfectReleaseRefillMs: 1200,
  minToActivateMs: 300,
};

export const TAPAS = {
  max: 100,
  astraCost: 100,
  perHit: 6,
  perPerfect: 10,
  perHonourableAct: 25,
  highDharmaMultiplier: 1.25,
  lowDharmaMultiplier: 0.6,
};

export const MANTRA = {
  syllableCount: 4,
  countInBeats: 2,
  baseBeatMs: 600,
  highDharmaBeatMs: 720,
  lowDharmaBeatMs: 480,
  perfectMs: 60,
  goodMs: 140,
  highDharmaWindowMultiplier: 1.4,
  lowDharmaWindowMultiplier: 0.7,
  assistWindowMultiplier: 1.6,
  lowDharmaJitterPx: 10,
  perfectScore: 1,
  goodScore: 0.6,
  missScore: 0,
  fizzleThreshold: 0.01,
  leadInMs: 700,
};

export const ASTRA = {
  agneya: {
    arrowSpeed: 1100,
    baseDamage: 60,
    radius: 150,
    knockback: 320,
  },
  vayavya: {
    baseDamage: 25,
    range: 420,
    knockback: 520,
    dispelDurationMs: 6000,
  },
};

export const DHARMA = {
  start: 60,
  min: 0,
  max: 100,
  highThreshold: 75,
  lowThreshold: 40,
  events: {
    spare: 5,
    attackSurrendering: -10,
    protectNpc: 8,
    npcHurt: -3,
    harmAnimal: -5,
    promiseQuest: 10,
  },
  blessingHeal: 50,
};

export const ENEMY = {
  rakshasa: {
    health: 50,
    speed: 90,
    damage: 12,
    attackRange: 56,
    attackCooldownMs: 1100,
    windupMs: 400,
    aggroRange: 420,
    surrenderChance: 0.5,
    tapas: 6,
  },
  archer: {
    health: 35,
    damage: 10,
    arrowSpeed: 420,
    fireCooldownMs: 2200,
    preferredRange: 320,
    aggroRange: 560,
    surrenderChance: 0.4,
    tapas: 6,
  },
  shadow: {
    health: 40,
    speed: 130,
    damage: 10,
    attackRange: 50,
    attackCooldownMs: 1000,
    aggroRange: 380,
  },
  surrender: {
    healthFraction: 0.25,
    promptMs: 3000,
    fleeSpeed: 200,
  },
  deathSmokeMs: 600,
};

export const LAKSHMANA = {
  followDistance: 120,
  speed: 230,
  jumpVelocity: 520,
  fireCooldownMs: 1600,
  damageFraction: 0.5,
  arrowSpeed: 900,
  range: 480,
  maxHealth: 80,
  kneelMs: 5000,
  stuckTeleportMs: 3000,
  offscreenMargin: 200,
};

export const BOSS = {
  totalHealth: 600,
  phase1Health: 150,
  phase2Health: 150,
  phase3Health: 300,
  phase1: {
    dashSpeed: 620,
    dashWindupMs: 700,
    stunMs: 1500,
    dashDamage: 18,
  },
  phase2: {
    copies: 4,
    orbSpeed: 260,
    orbDamage: 12,
    orbCooldownMs: 1800,
    shuffleMs: 6000,
  },
  phase3: {
    walkSpeed: 70,
    slamDamage: 22,
    slamRange: 140,
    windupMs: 1100,
    attackCooldownMs: 2600,
    staggerMs: 2500,
    shadowSummonCooldownMs: 9000,
    shadowsPerSummon: 2,
    weakPointMultiplier: 2,
    staggerBonusDamage: 40,
  },
};

export const LEVEL = {
  panchavati: {
    width: 6400,
    checkpointX: 3200,
    sageWaves: 3,
    sageWaveEnemies: [2, 3, 4],
  },
  deerChase: {
    width: 7200,
    checkpointX: 3600,
    deerLeadDistance: 420,
    deerSpeed: 200,
  },
  boss: {
    arenaWidth: 1600,
  },
};

export const ASSIST = {
  damageTakenMultiplier: 0.5,
};
