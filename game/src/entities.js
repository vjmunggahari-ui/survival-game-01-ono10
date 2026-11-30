var LT = window.LT || (window.LT = {});

LT.entities = (function () {
  const C = LT.CONFIG;

  function createPlayer(spawn) {
    return {
      x: spawn.x, y: spawn.y, vx: 0, vy: 0, dir: -Math.PI / 2,
      hp: C.player.maxHp, hunger: C.player.maxHunger,
      swingT: 0, swingDur: 0, swingAngle: 0, swingHitDone: false, swingTarget: null,
      iframe: 0, gatherT: 0, dead: false, moving: false, running: false,
    };
  }

  function solids(G) {
    const list = [];
    for (let i = 0; i < G.world.nodes.length; i++) {
      const n = G.world.nodes[i];
      if (n.alive) list.push({ x: n.x, y: n.y, r: n.r });
    }
    for (let i = 0; i < G.world.builds.length; i++) {
      const b = G.world.builds[i];
      list.push({ x: b.x, y: b.y, r: b.kind === 'campfire' ? 26 : 26 });
    }
    for (let i = 0; i < G.world.stoneCircle.length; i++) {
      const s = G.world.stoneCircle[i];
      list.push({ x: s.x, y: s.y, r: s.r });
    }
    return list;
  }

  function resolveCircle(G, ent, r) {
    const list = solids(G);
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const dx = ent.x - s.x;
      const dy = ent.y - s.y;
      const d2 = dx * dx + dy * dy;
      const min = r + s.r;
      if (d2 < min * min && d2 > 0.01) {
        const d = Math.sqrt(d2);
        ent.x = s.x + (dx / d) * min;
        ent.y = s.y + (dy / d) * min;
      }
    }
    if (!LT.world.isLand(ent.x, ent.y)) {
      const cx = LT.world.center.x;
      const cy = LT.world.center.y;
      const dx = ent.x - cx;
      const dy = ent.y - cy;
      const ex = dx / 1150;
      const ey = dy / 750;
      const len = Math.sqrt(ex * ex + ey * ey) || 1;
      ent.x = cx + (ex / len) * 1140;
      ent.y = cy + (ey / len) * 740;
    }
  }

  function addScore(G, n) {
    G.score += n;
  }

  function addFloat(G, x, y, text, color) {
    G.floats.push({ x: x, y: y - 18, text: text, color: color || '#f7f3e8', life: 1.1, maxLife: 1.1 });
  }

  function spawnParticles(G, x, y, opts) {
    const n = opts.n || 8;
    for (let i = 0; i < n; i++) {
      if (G.particles.length >= C.particles.cap) return;
      const a = Math.random() * Math.PI * 2;
      const sp = (opts.speed || 90) * (0.4 + Math.random() * 0.8);
      G.particles.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up || 0),
        life: 0.5 + Math.random() * 0.5, maxLife: 1,
        size: 2 + Math.random() * (opts.size || 3),
        color: opts.color || '#f7f3e8',
        gravity: opts.gravity === undefined ? 160 : opts.gravity,
      });
    }
  }

  function updateParticles(G, dt) {
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        G.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = G.floats.length - 1; i >= 0; i--) {
      const f = G.floats[i];
      f.life -= dt;
      f.y -= 26 * dt;
      if (f.life <= 0) G.floats.splice(i, 1);
    }
  }

  function damagePlayer(G, amount, fromX, fromY, cause) {
    const p = G.player;
    if (p.iframe > 0 || p.dead || G.state !== 'play') return;
    p.hp -= amount;
    p.iframe = C.player.iframeSeconds;
    const a = LT.angleTo(fromX, fromY, p.x, p.y);
    p.x += Math.cos(a) * 22;
    p.y += Math.sin(a) * 22;
    resolveCircle(G, p, C.player.radius);
    G.camera.trauma = Math.min(1, G.camera.trauma + 0.55);
    LT.audio.sfx.hurt();
    LT.ui.flashHurt();
    addFloat(G, p.x, p.y, '-' + amount, '#e5484d');
    if (p.hp <= 0) {
      p.hp = 0;
      p.dead = true;
      G.state = 'over';
      G.overCause = cause || 'A gloam wisp caught you in the dark.';
      LT.audio.sfx.lose();
      LT.audio.stopDrone();
      LT.ui.showGameOver(G);
    }
  }

  function tryGather(G) {
    const p = G.player;
    if (p.swingT > 0 || G.state !== 'play') return;
    const node = LT.world.nodeAt(G.world, p.x, p.y, C.player.gatherRange);
    if (!node) return;
    p.swingT = C.gather.swingSeconds;
    p.swingDur = C.gather.swingSeconds;
    p.swingAngle = LT.angleTo(p.x, p.y, node.x, node.y);
    p.swingTarget = node;
    p.swingHitDone = false;
    p.dir = p.swingAngle;
    LT.audio.sfx.swing();
  }

  function resolveSwing(G) {
    const p = G.player;
    if (p.swingHitDone || !p.swingTarget) return;
    p.swingHitDone = true;
    const node = p.swingTarget;
    if (!node.alive) return;
    if (LT.dist2(p.x, p.y, node.x, node.y) > (C.player.gatherRange + 14) * (C.player.gatherRange + 14)) return;
    node.hp -= 1;
    const yieldN = C.gather.yields[node.kind] || 1;
    G.inv[node.kind === 'tree' ? 'wood' : node.kind === 'rock' ? 'stone' : node.kind === 'bush' ? 'berry' : 'fiber'] += yieldN;
    G.gathered += yieldN;
    addScore(G, yieldN * C.score.gather);
    const label = node.kind === 'tree' ? 'Wood' : node.kind === 'rock' ? 'Stone' : node.kind === 'bush' ? 'Berry' : 'Fiber';
    addFloat(G, node.x, node.y, '+' + yieldN + ' ' + label, '#f7f3e8');
    const colors = { tree: '#a9713f', rock: '#9a9a92', bush: '#c2404f', grass: '#b7a86a' };
    spawnParticles(G, node.x, node.y, { n: 10, color: colors[node.kind], speed: 110, up: 40 });
    if (node.kind === 'rock') LT.audio.sfx.clink();
    else if (node.kind === 'tree') LT.audio.sfx.chop();
    else LT.audio.sfx.rustle();
    if (node.hp <= 0) {
      node.alive = false;
      spawnParticles(G, node.x, node.y, { n: 16, color: colors[node.kind], speed: 150, up: 60 });
      addFloat(G, node.x, node.y - 14, 'Depleted — regrows at dawn', '#c9c2b4');
    }
    LT.ui.refreshInventory(G);
  }

  function tryAttack(G, wx, wy) {
    const p = G.player;
    if (p.swingT > 0 || G.state !== 'play') return;
    p.swingT = C.player.swingCooldown;
    p.swingDur = C.player.swingCooldown;
    p.swingAngle = LT.angleTo(p.x, p.y, wx, wy);
    p.swingTarget = null;
    p.swingHitDone = false;
    p.dir = p.swingAngle;
    LT.audio.sfx.swing();
    for (let i = 0; i < G.wisps.length; i++) {
      const w = G.wisps[i];
      const d = Math.sqrt(LT.dist2(p.x, p.y, w.x, w.y));
      if (d > C.player.swingRange + 16) continue;
      const a = LT.angleTo(p.x, p.y, w.x, w.y);
      let diff = Math.abs(a - p.swingAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > C.player.swingArc / 2 + 0.35) continue;
      w.hp -= C.player.axeDamage;
      const ka = LT.angleTo(p.x, p.y, w.x, w.y);
      w.x += Math.cos(ka) * 26;
      w.y += Math.sin(ka) * 26;
      spawnParticles(G, w.x, w.y, { n: 12, color: '#8b7ff0', speed: 140, gravity: 40 });
      addFloat(G, w.x, w.y, '-1', '#8b7ff0');
      if (w.hp <= 0) killWisp(G, w);
    }
  }

  function killWisp(G, w) {
    const idx = G.wisps.indexOf(w);
    if (idx >= 0) G.wisps.splice(idx, 1);
    G.kills += 1;
    addScore(G, C.score.wisp);
    addFloat(G, w.x, w.y, 'Banished +10', '#f5a623');
    spawnParticles(G, w.x, w.y, { n: 22, color: '#8b7ff0', speed: 170, gravity: 20 });
    LT.audio.sfx.wispDie();
    G.camera.trauma = Math.min(1, G.camera.trauma + 0.18);
    if (Math.random() < C.wisp.emberChance) {
      G.embers.push({ x: w.x, y: w.y, t: 0 });
    }
  }

  function tryEat(G) {
    const p = G.player;
    if (G.state !== 'play') return;
    if (G.inv.berry <= 0) {
      LT.ui.toast('No berries. Gather them from bushes.');
      LT.audio.sfx.error();
      return;
    }
    if (p.hunger >= C.player.maxHunger) {
      LT.ui.toast('Hunger is already full.');
      return;
    }
    G.inv.berry -= 1;
    p.hunger = Math.min(C.player.maxHunger, p.hunger + C.berry.hunger);
    p.hp = Math.min(C.player.maxHp, p.hp + C.berry.heal);
    spawnParticles(G, p.x, p.y - 10, { n: 8, color: '#c2404f', speed: 60, up: 30 });
    addFloat(G, p.x, p.y, '+30 Hunger', '#7da05c');
    LT.audio.sfx.eat();
    LT.ui.refreshInventory(G);
  }

  function tryFlare(G) {
    if (G.state !== 'play') return;
    if (G.inv.ember < C.flare.emberCost) {
      LT.ui.toast('No embers. Banish a wisp to earn one.');
      LT.audio.sfx.error();
      return;
    }
    G.inv.ember -= C.flare.emberCost;
    G.flares.push({ x: G.player.x, y: G.player.y, t: 0, dur: C.flare.durationSeconds });
    spawnParticles(G, G.player.x, G.player.y, { n: 24, color: '#f5a623', speed: 180, up: 60 });
    spawnParticles(G, G.player.x, G.player.y, { n: 12, color: '#8b7ff0', speed: 140, gravity: 30 });
    addFloat(G, G.player.x, G.player.y, 'Flare lit', '#f5a623');
    LT.audio.sfx.flare();
    LT.ui.toast('Flare lit — the gloam recoils for ' + C.flare.durationSeconds + ' seconds.');
    LT.ui.refreshInventory(G);
  }

  function updateFlares(G, dt) {
    for (let i = G.flares.length - 1; i >= 0; i--) {
      const f = G.flares[i];
      f.t += dt;
      if (f.t >= f.dur) {
        G.flares.splice(i, 1);
        continue;
      }
      if (Math.random() < dt * 14) {
        spawnParticles(G, f.x + (Math.random() * 2 - 1) * 20, f.y + (Math.random() * 2 - 1) * 12,
          { n: 1, color: Math.random() < 0.5 ? '#f5a623' : '#8b7ff0', speed: 40, up: 30, gravity: -20 });
      }
      for (let j = G.wisps.length - 1; j >= 0; j--) {
        const w = G.wisps[j];
        if (LT.dist2(w.x, w.y, f.x, f.y) > C.flare.repelRadius * C.flare.repelRadius) continue;
        w.hp -= C.flare.damagePerSec * dt;
        const a = LT.angleTo(f.x, f.y, w.x, w.y);
        w.x += Math.cos(a) * 200 * dt;
        w.y += Math.sin(a) * 200 * dt;
        if (w.hp <= 0) killWisp(G, w);
      }
    }
  }

  function canAfford(G, cost) {
    for (const k in cost) {
      if ((G.inv[k] || 0) < cost[k]) return false;
    }
    return true;
  }

  function payCost(G, cost) {
    for (const k in cost) G.inv[k] -= cost[k];
    LT.ui.refreshInventory(G);
  }

  function tryBuild(G, kind, x, y) {
    const def = C.builds[kind];
    if (!def) return;
    if (G.state !== 'play') return;
    if (kind === 'torch') {
      if (!canAfford(G, def.cost)) {
        LT.ui.toast('Need ' + def.cost.wood + ' wood and ' + def.cost.fiber + ' fiber for a torch.');
        LT.audio.sfx.error();
        return;
      }
      payCost(G, def.cost);
      G.inv.torch += 1;
      LT.audio.sfx.build();
      addFloat(G, G.player.x, G.player.y, 'Torch crafted', '#f5a623');
      LT.ui.toast('Torch crafted. Your light reaches further.');
      return;
    }
    if (!canAfford(G, def.cost)) {
      LT.ui.toast('Not enough materials for a ' + def.name + '.');
      LT.audio.sfx.error();
      return;
    }
    if (!LT.world.isLand(x, y)) {
      LT.ui.toast('Build on the island, not in the water.');
      return;
    }
    if (LT.world.nearestBuild(G.world, x, y, 70)) {
      LT.ui.toast('Too close to another build.');
      return;
    }
    if (LT.world.nodeAt(G.world, x, y, 60)) {
      LT.ui.toast('Clear ground needed — no resource node here.');
      return;
    }
    G.buildChannel = { kind: kind, x: x, y: y, t: 0, dur: def.channelSeconds };
    LT.audio.sfx.build();
  }

  function finishBuild(G) {
    const ch = G.buildChannel;
    if (!ch) return;
    const def = C.builds[ch.kind];
    payCost(G, def.cost);
    const b = { kind: ch.kind, x: ch.x, y: ch.y, hp: ch.kind === 'fence' ? def.hp : 0, flicker: Math.random() * 10 };
    G.world.builds.push(b);
    G.builtCount += 1;
    spawnParticles(G, ch.x, ch.y, { n: 18, color: ch.kind === 'campfire' ? '#f5a623' : '#a9713f', speed: 120, up: 50 });
    addFloat(G, ch.x, ch.y, def.name + ' built', '#f5a623');
    LT.audio.sfx.build();
    LT.ui.toast(def.name + ' built. ' + (ch.kind === 'campfire' ? 'Its light holds the gloam back.' : 'It will block the wisps.'));
    G.buildChannel = null;
    G.buildMenuOpen = false;
    LT.ui.setBuildMenu(G, false);
  }

  function spawnWisp(G) {
    const night = G.day;
    const cap = Math.min(C.wisp.cap, C.wisp.baseCount + C.wisp.perNight * night);
    if (G.wisps.length >= cap) return;
    const a = Math.random() * Math.PI * 2;
    const x = LT.world.center.x + Math.cos(a) * 1080;
    const y = LT.world.center.y + Math.sin(a) * 700;
    if (!LT.world.isLand(x, y)) return;
    if (LT.world.campfireNear(G.world, x, y, 260)) return;
    const variant = G.wisps.length % 2 === 0 ? 'lurker' : 'charger';
    G.wisps.push({
      x: x, y: y, hp: C.wisp.hp, mode: variant,
      state: 'seek', t: 0, angle: a, orbitAngle: Math.random() * Math.PI * 2,
      dartT: 0, lungeX: 0, lungeY: 0, attackCd: 0, flash: 0,
    });
    LT.audio.sfx.hiss();
  }

  function updateWisps(G, dt) {
    const p = G.player;
    const fire = C.builds.campfire;
    for (let i = G.wisps.length - 1; i >= 0; i--) {
      const w = G.wisps[i];
      w.t += dt;
      w.flash = Math.max(0, w.flash - dt);
      w.attackCd = Math.max(0, w.attackCd - dt);
      const dPlayer = Math.sqrt(LT.dist2(w.x, w.y, p.x, p.y));
      const nearFire = LT.world.campfireNear(G.world, w.x, w.y, fire.repelRadius);
      if (nearFire) {
        w.hp -= C.wisp.fireDamagePerSec * dt;
        const fa = LT.angleTo(nearFire.x, nearFire.y, w.x, w.y);
        w.x += Math.cos(fa) * 130 * dt;
        w.y += Math.sin(fa) * 130 * dt;
        if (w.hp <= 0) {
          killWisp(G, w);
          continue;
        }
      }
      if (w.mode === 'lurker') {
        if (w.state === 'seek') {
          w.orbitAngle += 0.55 * dt;
          const tx = p.x + Math.cos(w.orbitAngle) * C.wisp.orbitRadius;
          const ty = p.y + Math.sin(w.orbitAngle) * C.wisp.orbitRadius;
          const a = LT.angleTo(w.x, w.y, tx, ty);
          w.x += Math.cos(a) * C.wisp.lurkerSpeed * dt;
          w.y += Math.sin(a) * C.wisp.lurkerSpeed * dt;
          if (w.t > 4 + (i % 3)) {
            w.state = 'dart';
            w.t = 0;
          }
        } else if (w.state === 'dart') {
          const a = LT.angleTo(w.x, w.y, p.x, p.y);
          w.x += Math.cos(a) * 205 * dt;
          w.y += Math.sin(a) * 205 * dt;
          if (w.t > 0.8) {
            w.state = 'retreat';
            w.t = 0;
          }
        } else {
          const a = LT.angleTo(p.x, p.y, w.x, w.y);
          w.x += Math.cos(a) * 120 * dt;
          w.y += Math.sin(a) * 120 * dt;
          if (w.t > 1) {
            w.state = 'seek';
            w.t = 0;
          }
        }
      } else {
        if (w.state === 'seek') {
          const a = LT.angleTo(w.x, w.y, p.x, p.y);
          w.x += Math.cos(a) * C.wisp.chargerSpeed * dt;
          w.y += Math.sin(a) * C.wisp.chargerSpeed * dt;
          if (dPlayer < 185) {
            w.state = 'windup';
            w.t = 0;
            w.flash = C.wisp.windupSeconds;
            w.lungeX = p.x;
            w.lungeY = p.y;
          }
        } else if (w.state === 'windup') {
          if (w.t > C.wisp.windupSeconds) {
            w.state = 'lunge';
            w.t = 0;
          }
        } else if (w.state === 'lunge') {
          const a = LT.angleTo(w.x, w.y, w.lungeX, w.lungeY);
          w.x += Math.cos(a) * C.wisp.lungeSpeed * dt;
          w.y += Math.sin(a) * C.wisp.lungeSpeed * dt;
          if (w.t > C.wisp.lungeSeconds) {
            w.state = 'recover';
            w.t = 0;
          }
        } else {
          if (w.t > C.wisp.recoverSeconds) {
            w.state = 'seek';
            w.t = 0;
          }
        }
      }
      if (dPlayer < 30 && w.attackCd <= 0) {
        w.attackCd = 1.1;
        damagePlayer(G, C.wisp.contactDamage, w.x, w.y, 'A gloam wisp caught you in the dark.');
        if (G.state !== 'play') return;
      }
      for (let j = 0; j < G.world.builds.length; j++) {
        const b = G.world.builds[j];
        if (b.kind !== 'fence' || b.hp <= 0) continue;
        if (LT.dist2(w.x, w.y, b.x, b.y) < 44 * 44 && w.attackCd <= 0) {
          w.attackCd = 1.1;
          b.hp -= 5;
          spawnParticles(G, b.x, b.y, { n: 8, color: '#a9713f', speed: 100 });
          if (b.hp <= 0) {
            G.world.builds.splice(j, 1);
            addFloat(G, b.x, b.y, 'Spike cluster destroyed', '#e5484d');
            LT.ui.toast('A spike cluster was destroyed.');
          }
          break;
        }
      }
    }
  }

  function updatePlayer(G, dt) {
    const p = G.player;
    if (p.dead || G.state !== 'play') return;
    const ax = LT.input.axis();
    const running = (LT.input.isDown('shift')) && (ax.x !== 0 || ax.y !== 0);
    const speed = running ? C.player.runSpeed : C.player.walkSpeed;
    p.moving = ax.x !== 0 || ax.y !== 0;
    p.running = running;
    p.x += ax.x * speed * dt;
    p.y += ax.y * speed * dt;
    if (p.moving) p.dir = Math.atan2(ax.y, ax.x);
    resolveCircle(G, p, C.player.radius);
    if (p.swingT > 0) {
      p.swingT -= dt;
      if (!p.swingHitDone && p.swingTarget && p.swingT <= p.swingDur - 0.18) resolveSwing(G);
      if (p.swingT <= 0) {
        p.swingT = 0;
        p.swingTarget = null;
      }
    }
    if (p.iframe > 0) p.iframe -= dt;
    const night = LT.world.isNight(G.t);
    p.hunger -= (night ? C.player.hungerDrainNight : C.player.hungerDrainDay) * dt;
    if (running) p.hunger -= C.player.runHungerPerSec * dt;
    if (p.hunger < 0) p.hunger = 0;
    if (p.hunger <= 0) {
      p.hp -= C.player.starveHpPerSec * dt;
      if (p.hp <= 0) {
        p.hp = 0;
        p.dead = true;
        G.state = 'over';
        G.overCause = 'Hunger took the keeper before the dark could.';
        LT.audio.sfx.lose();
        LT.audio.stopDrone();
        LT.ui.showGameOver(G);
        return;
      }
    } else {
      const nearFire = LT.world.campfireNear(G.world, p.x, p.y, C.builds.campfire.healRadius);
      if (p.hunger > C.player.regenHungerAbove && (!night || nearFire)) {
        p.hp = Math.min(C.player.maxHp, p.hp + C.player.regenHpPerSec * dt);
      }
      if (nearFire) {
        p.hp = Math.min(C.player.maxHp, p.hp + C.builds.campfire.healPerSec * dt);
      }
    }
    for (let i = G.embers.length - 1; i >= 0; i--) {
      const e = G.embers[i];
      e.t += dt;
      if (LT.dist2(p.x, p.y, e.x, e.y) < 30 * 30) {
        G.embers.splice(i, 1);
        G.inv.ember += 1;
        addScore(G, C.score.ember);
        addFloat(G, p.x, p.y, 'Ember +10', '#8b7ff0');
        spawnParticles(G, e.x, e.y, { n: 10, color: '#8b7ff0', speed: 90, gravity: 30 });
        LT.audio.sfx.pickup();
        LT.ui.refreshInventory(G);
      }
    }
    if (G.buildChannel) {
      const ch = G.buildChannel;
      ch.t += dt;
      if (ax.x !== 0 || ax.y !== 0) {
        G.buildChannel = null;
        LT.ui.toast('Building stopped — you moved.');
      } else if (ch.t >= ch.dur) {
        finishBuild(G);
      }
    }
  }

  return {
    createPlayer: createPlayer,
    resolveCircle: resolveCircle,
    addScore: addScore,
    addFloat: addFloat,
    spawnParticles: spawnParticles,
    updateParticles: updateParticles,
    damagePlayer: damagePlayer,
    tryGather: tryGather,
    tryAttack: tryAttack,
    tryEat: tryEat,
    tryFlare: tryFlare,
    updateFlares: updateFlares,
    canAfford: canAfford,
    tryBuild: tryBuild,
    finishBuild: finishBuild,
    spawnWisp: spawnWisp,
    updateWisps: updateWisps,
    updatePlayer: updatePlayer,
  };
})();
