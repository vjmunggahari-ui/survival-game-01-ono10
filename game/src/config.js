var LT = window.LT || (window.LT = {});

LT.CONFIG = {
  gameName: 'Lantern Tide',
  seedDefault: 7,
  world: { width: 2400, height: 1600, tile: 40, shore: 90 },
  cycleSeconds: 90,
  dayStartHour: 6,
  phases: { dawnEnd: 5, dayEnd: 45, duskEnd: 55, nightEnd: 90 },
  player: {
    radius: 14, walkSpeed: 175, runSpeed: 245, runHungerPerSec: 0.8,
    maxHp: 100, maxHunger: 100,
    hungerDrainDay: 0.9, hungerDrainNight: 1.9,
    starveHpPerSec: 3, regenHpPerSec: 1.5, regenHungerAbove: 60,
    swingCooldown: 0.45, swingArc: 1.9, swingRange: 58, axeDamage: 1,
    iframeSeconds: 0.8, gatherRange: 78, buildRange: 210, lightRadius: 95,
  },
  gather: { hitsPerNode: 3, swingSeconds: 0.35, yields: { tree: 2, rock: 2, bush: 2, grass: 2 } },
  berry: { hunger: 30, heal: 5 },
  // Ember flare: burn one ember (dropped by a banished wisp) for a burst of
  // light that repels and burns wisps. The spend-vs-hoard choice: an ember
  // kept is +10 score, an ember burned is 6 seconds of safety.
  flare: { lightRadius: 300, durationSeconds: 6, repelRadius: 220, damagePerSec: 2, emberCost: 1 },
  builds: {
    campfire: { name: 'Campfire', cost: { wood: 5, stone: 2 }, lightRadius: 235, repelRadius: 205, healPerSec: 2, healRadius: 150, channelSeconds: 0.6, desc: 'Light that holds the gloam back. Heals you nearby.' },
    fence: { name: 'Spike Cluster', cost: { wood: 3, stone: 1 }, hp: 30, radius: 26, channelSeconds: 0.6, desc: 'Wooden spikes that block and wound wisps.' },
    torch: { name: 'Torch', cost: { wood: 1, fiber: 1 }, lightRadius: 175, desc: 'Carried flame. Your lantern light reaches further.' },
  },
  wisp: {
    hp: 2, contactDamage: 12, lurkerSpeed: 95, chargerSpeed: 120, lungeSpeed: 330,
    orbitRadius: 135, windupSeconds: 0.5, lungeSeconds: 0.5, recoverSeconds: 0.9,
    spawnIntervalSeconds: 6, baseCount: 1, perNight: 1, cap: 6,
    fireDamagePerSec: 1, burnAtDawn: true, score: 10, emberChance: 0.5,
  },
  score: { gather: 1, wisp: 10, ember: 10, night: 50, win: 100 },
  winNight: 3,
  particles: { cap: 600 },
  camera: { lead: 26, shakeDecay: 1.6, shakeMax: 9 },
  audio: { master: 0.5, sfx: 0.9 },
  ITEMS: {
    wood: { name: 'Wood', color: '#a9713f' },
    stone: { name: 'Stone', color: '#9a9a92' },
    berry: { name: 'Berry', color: '#c2404f' },
    fiber: { name: 'Fiber', color: '#b7a86a' },
    torch: { name: 'Torch', color: '#f5a623' },
    ember: { name: 'Ember', color: '#8b7ff0' },
  },
  SLOTS: ['wood', 'stone', 'berry', 'fiber', 'torch', 'ember'],
  // Screenshot driver states (?shot=day|night|build|threat). Positions are
  // absolute world coordinates; spawn is (1200, 990).
  SHOTS: {
    day: {
      t: 24, inv: { wood: 4, stone: 2, berry: 2, fiber: 1, torch: 1 },
      player: { x: 1200, y: 990 }, swing: -1.2,
    },
    night: {
      t: 78, inv: { wood: 8, stone: 5, berry: 4, fiber: 2, torch: 1 }, score: 120,
      campfire: { x: 1150, y: 960 }, player: { x: 1150, y: 1030 },
      wisps: [
        { x: 1020, y: 900, mode: 'lurker', state: 'seek', t: 2 },
        { x: 1290, y: 950, mode: 'charger', state: 'windup', t: 0.2 },
      ],
    },
    build: {
      t: 50, inv: { wood: 6, stone: 4, berry: 3, fiber: 2, torch: 1 },
      campfire: { x: 1150, y: 960 }, fence: { x: 1240, y: 940 },
      player: { x: 1150, y: 1030 }, buildMenu: true,
    },
    threat: {
      t: 82, inv: { wood: 1, stone: 0, berry: 0, fiber: 0, ember: 2 }, score: 160,
      hp: 54, hunger: 41,
      campfire: { x: 1150, y: 960 },
      player: { x: 1330, y: 1080 },
      wisps: [
        { x: 1260, y: 1010, mode: 'charger', state: 'windup', t: 0.2 },
        { x: 1420, y: 990, mode: 'lurker', state: 'dart', t: 0.3 },
      ],
    },
  },
};
