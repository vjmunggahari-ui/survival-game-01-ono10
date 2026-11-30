// Entities: the keeper, the gloam wisps, and the transient effects around them.
import { CONFIG } from './config.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    radius: CONFIG.playerRadius,
    hp: CONFIG.playerMaxHp,
    hunger: CONFIG.playerMaxHunger,
    facing: 0,
    moving: false,
    swingTimer: 0,
    swingAngle: 0,
    hurtTimer: 0,
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, torch: 0, ember: 0 },
    selectedSlot: 0,
    flareTimer: 0,
    bobPhase: 0,
  };
}

export function createWisp(kind, x, y, night) {
  return {
    kind,
    x,
    y,
    radius: CONFIG.wispRadius,
    hp: 30,
    night,
    state: 'orbit',
    stateTimer: 2 + Math.random() * 2,
    orbitAngle: Math.random() * Math.PI * 2,
    orbitRadius: CONFIG.lurkerOrbitRadius + Math.random() * 40,
    targetX: x,
    targetY: y,
    lungeX: 0,
    lungeY: 0,
    pulsePhase: Math.random() * Math.PI * 2,
    dying: false,
  };
}

export function createParticles(cap) {
  const pool = [];
  for (let i = 0; i < cap; i++) {
    pool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#f5a623' });
  }
  let cursor = 0;
  return {
    spawn(x, y, count, color, speed, life) {
      for (let n = 0; n < count; n++) {
        const p = pool[cursor];
        cursor = (cursor + 1) % pool.length;
        const angle = Math.random() * Math.PI * 2;
        const v = speed * (0.4 + Math.random() * 0.8);
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * v;
        p.vy = Math.sin(angle) * v;
        p.life = life * (0.6 + Math.random() * 0.7);
        p.maxLife = p.life;
        p.size = 2 + Math.random() * 3;
        p.color = color;
      }
    },
    update(dt) {
      for (const p of pool) {
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) { p.active = false; continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.98;
        p.vy *= 0.98;
      }
    },
    each(fn) {
      for (const p of pool) if (p.active) fn(p);
    },
  };
}

export function createFloatTexts(cap) {
  const pool = [];
  for (let i = 0; i < cap; i++) {
    pool.push({ active: false, x: 0, y: 0, life: 0, text: '', color: '#f7f3e8' });
  }
  let cursor = 0;
  return {
    spawn(x, y, text, color) {
      const f = pool[cursor];
      cursor = (cursor + 1) % pool.length;
      f.active = true;
      f.x = x + (Math.random() * 16 - 8);
      f.y = y - 18;
      f.life = 1.1;
      f.text = text;
      f.color = color || '#f7f3e8';
    },
    update(dt) {
      for (const f of pool) {
        if (!f.active) continue;
        f.life -= dt;
        f.y -= 34 * dt;
        if (f.life <= 0) f.active = false;
      }
    },
    each(fn) {
      for (const f of pool) if (f.active) fn(f);
    },
  };
}
