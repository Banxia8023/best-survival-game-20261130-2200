// Ember Isle — tuning constants for the survival game.
// All numbers are in world pixels / seconds; the world is 1600 x 1200.
export const WORLD = {
  width: 1600,
  height: 1200,
  seed: 20261130,
};

export const VIEW = { width: 1280, height: 950 };

export const PLAYER = {
  radius: 16,
  speed: 175, // px per second
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainPerSec: 100 / 260, // empty stomach after ~4m20s
  starveDamagePerSec: 2,
  gatherRange: 78,
  swingRange: 62,
  swingArc: Math.PI * 0.62,
  swingCooldown: 0.34,
  wolfBiteDamage: 9,
  biteCooldown: 1.1,
};

export const DAY = {
  cycleSeconds: 120, // one full day+night
  daySeconds: 72, // daylight within the cycle
  duskSeconds: 12, // dusk/dawn blend at each edge
};

// Gathering yields and costs.
export const YIELD = {
  treeHits: 3,
  woodPerHit: 1,
  woodPerTreeBonus: 2, // extra wood when a tree falls
  rockHits: 3,
  stonePerHit: 2,
  bushBerries: 3,
  berryRegrowSeconds: 45,
  wolfMeat: 2,
  wolfHealth: 3,
};

export const COST = {
  campfire: { wood: 5, stone: 3 },
  shelter: { wood: 8, stone: 0 },
};

export const FOOD = {
  berryHunger: 14,
  meatHunger: 10, // raw
  cookedHunger: 34,
  berryHeal: 0,
  cookedHeal: 6,
};

export const WOLVES = {
  speed: 96,
  radius: 15,
  health: 3,
  spawnPerNight: 2, // +1 every second night
  fireKeepOut: 150, // wolves circle outside the campfire light
  attackRange: 34,
};

export const COLORS = {
  grassA: '#5d8a46',
  grassB: '#547e3f',
  grassC: '#679a4e',
  sand: '#d9c27a',
  water: '#2f6f8f',
  waterDeep: '#245a75',
  pine: '#2e5d33',
  pineDark: '#24492a',
  oak: '#4d7a2e',
  trunk: '#6b4a2f',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berry: '#c0392b',
  leaf: '#3f7a34',
  fire: '#ff9a2a',
  fireCore: '#ffd23e',
  night: 'rgba(8, 16, 48, 0.72)',
  dusk: 'rgba(64, 32, 64, 0.28)',
};
