// The island: seeded node placement, structure slots, and dawn regrowth.
import { CONFIG } from './config.js';
import { makeRng } from './rng.js';

export function createWorld(seedText) {
  const rng = makeRng(seedText);
  const world = {
    seed: seedText,
    nodes: [],
    campfires: [],
    spikes: [],
  };

  function insideIsland(x, y) {
    const dx = (x - CONFIG.islandCenterX) / CONFIG.islandRadiusX;
    const dy = (y - CONFIG.islandCenterY) / CONFIG.islandRadiusY;
    return dx * dx + dy * dy < 0.92;
  }

  function scatter(type, count, radius) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard++;
      const x = CONFIG.islandCenterX + rng.range(-1, 1) * CONFIG.islandRadiusX * 0.92;
      const y = CONFIG.islandCenterY + rng.range(-1, 1) * CONFIG.islandRadiusY * 0.92;
      if (!insideIsland(x, y)) continue;
      if (Math.hypot(x - CONFIG.islandCenterX, y - CONFIG.islandCenterY) < 90) continue;
      if (world.nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 64)) continue;
      world.nodes.push({
        id: `${type}-${placed}`,
        type,
        x,
        y,
        radius,
        hitsLeft: CONFIG.nodeHits,
        maxHits: CONFIG.nodeHits,
        depleted: false,
        wobble: rng.range(0, Math.PI * 2),
      });
      placed++;
    }
  }

  scatter('tree', CONFIG.nodeCount.tree, 26);
  scatter('rock', CONFIG.nodeCount.rock, 24);
  scatter('bush', CONFIG.nodeCount.bush, 20);
  scatter('grass', CONFIG.nodeCount.grass, 16);

  // Dawn regrows every depleted node.
  world.regrowAtDawn = function regrowAtDawn() {
    for (const node of world.nodes) {
      node.hitsLeft = node.maxHits;
      node.depleted = false;
    }
  };

  world.nodeYield = function nodeYield(type) {
    if (type === 'tree') return 'wood';
    if (type === 'rock') return 'stone';
    if (type === 'bush') return 'berry';
    return 'fiber';
  };

  world.nearestNodeInRange = function nearestNodeInRange(x, y, range) {
    let best = null;
    let bestDist = range;
    for (const node of world.nodes) {
      if (node.depleted) continue;
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < bestDist + node.radius) {
        best = node;
        bestDist = d;
      }
    }
    return best;
  };

  world.isNearCampfire = function isNearCampfire(x, y) {
    return world.campfires.some((c) => Math.hypot(c.x - x, c.y - y) < CONFIG.campfireLightRadius * 0.8);
  };

  world.isInFirelight = function isInFirelight(x, y, lanternRadius) {
    if (world.campfires.some((c) => Math.hypot(c.x - x, c.y - y) < CONFIG.campfireLightRadius)) return true;
    return false;
  };

  world.clampToIsland = function clampToIsland(x, y, radius) {
    const dx = x - CONFIG.islandCenterX;
    const dy = y - CONFIG.islandCenterY;
    const nx = dx / CONFIG.islandRadiusX;
    const ny = dy / CONFIG.islandRadiusY;
    const len = Math.hypot(nx, ny);
    if (len > 0.96) {
      const s = 0.96 / len;
      return { x: CONFIG.islandCenterX + dx * s, y: CONFIG.islandCenterY + dy * s };
    }
    return { x, y };
  };

  return world;
}
