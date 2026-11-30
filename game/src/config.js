// Lantern Tide — every tunable number lives here so balance changes happen in one place.
export const CONFIG = {
  // World
  worldWidth: 1680,
  worldHeight: 1180,
  islandRadiusX: 780,
  islandRadiusY: 520,
  islandCenterX: 840,
  islandCenterY: 590,

  // Day / night — one full cycle is 90 s: 45 s of day, 45 s of night.
  cycleSeconds: 90,
  daySeconds: 45,
  nightSeconds: 45,
  totalNights: 3,

  // Player
  playerRadius: 15,
  walkSpeed: 170,
  runSpeed: 265,
  playerMaxHp: 100,
  playerMaxHunger: 100,
  hungerDrainDay: 0.9,
  hungerDrainNight: 1.9,
  starveHpDrain: 3,
  berryHunger: 30,
  campfireHeal: 2,
  flareHeal: 2,
  gatherRange: 78,
  swingCooldown: 0.38,
  swingArc: 1.9,
  contactDamage: 12,
  hurtInvulnSeconds: 1.0,

  // Gathering — +2 per hit, 3 hits deplete a node, nodes regrow at dawn.
  gatherYield: 2,
  nodeHits: 3,
  nodeCount: { tree: 14, rock: 10, bush: 12, grass: 16 },

  // Building
  campfireCost: { wood: 5, stone: 2 },
  campfireLightRadius: 235,
  spikeCost: { wood: 3, stone: 1 },
  torchCost: { wood: 1, fiber: 1 },
  lanternRadius: 150,
  torchLanternRadius: 215,
  flareRadius: 320,
  flareSeconds: 6,

  // Wisps
  wispRadius: 14,
  lurkerOrbitRadius: 150,
  lurkerOrbitSpeed: 0.9,
  lurkerDartSpeed: 260,
  chargerWindupSeconds: 0.5,
  chargerLungeSpeed: 420,
  chargerLungeSeconds: 0.55,
  wispBurnDps: 60,
  emberDropChance: 0.4,

  // Score — every point comes from something that really happened in play.
  scorePerWisp: 15,
  scorePerNight: 100,
  scorePerEmberKept: 10,

  // Feel
  shakeDecay: 2.4,
  particleCap: 420,
  floatCap: 24,
};

export const RECIPES = [
  { key: 'campfire', name: 'Campfire', cost: CONFIG.campfireCost, blurb: 'Light 235. Repels wisps. Heals 2/s.' },
  { key: 'spikes', name: 'Spike cluster', cost: CONFIG.spikeCost, blurb: 'Wooden stakes. Wisps cannot cross.' },
  { key: 'torch', name: 'Torch', cost: CONFIG.torchCost, blurb: 'Widens your lantern light.' },
];

export const SLOT_DEFS = [
  { key: 'wood', label: 'Wood' },
  { key: 'stone', label: 'Stone' },
  { key: 'berry', label: 'Berry' },
  { key: 'fiber', label: 'Fiber' },
  { key: 'torch', label: 'Torch' },
  { key: 'ember', label: 'Ember' },
];
