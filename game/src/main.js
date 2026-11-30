// Lantern Tide — game state machine, fixed-timestep loop, and the survival rules.
import { CONFIG, RECIPES } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld } from './world.js';
import { createPlayer, createWisp, createParticles, createFloatTexts } from './entities.js';
import { createRenderer } from './render.js';
import { createUI } from './ui.js';

const FIXED_DT = 1 / 60;
const SEED = 'lantern-tide-01';

export function bootGame() {
  const canvas = document.getElementById('game-canvas');
  const renderer = createRenderer(canvas);
  const input = createInput(canvas);
  const audio = createAudio();
  const world = createWorld(SEED);
  const player = createPlayer(CONFIG.islandCenterX, CONFIG.islandCenterY + 60);
  const particles = createParticles(CONFIG.particleCap);
  const floats = createFloatTexts(CONFIG.floatCap);

  const game = {
    state: 'menu',
    day: 1,
    cycleTime: 0,
    isNight: false,
    wisps: [],
    wispsBanished: 0,
    nightsSurvived: 0,
    trauma: 0,
    buildOpen: false,
    muted: false,
    elapsed: 0,
    time: 0,
    startedAt: 0,
  };

  const ui = createUI({
    onStart: () => startGame(),
    onHowTo: () => ui.showToast('Gather by day, build before dusk, hold three nights. E gathers, B builds, Q eats, F flares.'),
    onResume: () => setPaused(false),
    onRestart: () => resetRun(),
    onMenu: () => toMenu(),
    onMute: () => toggleMute(),
    onCloseBuild: () => setBuildOpen(false),
    onSlotClick: (index) => useSlot(index),
    onBuildChoice: (index) => tryBuild(index),
  });

  function lanternRadius() {
    return player.inv.torch > 0 ? CONFIG.torchLanternRadius : CONFIG.lanternRadius;
  }

  function score() {
    return game.wispsBanished * CONFIG.scorePerWisp + game.nightsSurvived * CONFIG.scorePerNight;
  }

  function finalScore() {
    return score() + player.inv.ember * CONFIG.scorePerEmberKept;
  }

  function clockText() {
    const daySpan = 12 * 60;
    let minutes;
    if (!game.isNight) {
      minutes = 6 * 60 + (game.cycleTime / CONFIG.daySeconds) * daySpan;
    } else {
      const nightT = game.cycleTime - CONFIG.daySeconds;
      minutes = 18 * 60 + (nightT / CONFIG.nightSeconds) * daySpan;
    }
    minutes = Math.floor(minutes) % (24 * 60);
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function objectiveText() {
    if (game.state === 'won') return 'Rescue boat at dawn — you made it';
    if (!game.isNight) {
      return game.day === 1
        ? 'Gather wood and stone — build a campfire before dusk'
        : `Day ${game.day}: gather, repair, ready for night ${game.day}`;
    }
    return `Night ${game.day} of 3 — stay in the firelight`;
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.resize(w, h, window.devicePixelRatio || 1);
  }
  window.addEventListener('resize', resize);
  resize();

  function startGame() {
    audio.unlock();
    audio.startMusic();
    audio.click();
    game.state = 'playing';
    ui.showScreen('none');
    ui.showToast('Day 1 — gather wood and stone before dusk');
  }

  function resetRun() {
    player.x = CONFIG.islandCenterX;
    player.y = CONFIG.islandCenterY + 60;
    player.hp = CONFIG.playerMaxHp;
    player.hunger = CONFIG.playerMaxHunger;
    player.inv = { wood: 0, stone: 0, berry: 0, fiber: 0, torch: 0, ember: 0 };
    player.selectedSlot = 0;
    player.flareTimer = 0;
    player.hurtTimer = 0;
    player.swingTimer = 0;
    world.campfires.length = 0;
    world.spikes.length = 0;
    world.regrowAtDawn();
    game.wisps = [];
    game.wispsBanished = 0;
    game.nightsSurvived = 0;
    game.day = 1;
    game.cycleTime = 0;
    game.isNight = false;
    game.trauma = 0;
    game.buildOpen = false;
    ui.showBuildMenu(false);
    game.state = 'playing';
    ui.showScreen('none');
  }

  function toMenu() {
    game.state = 'menu';
    game.buildOpen = false;
    ui.showBuildMenu(false);
    ui.showScreen('menu');
  }

  function setPaused(paused) {
    if (game.state !== 'playing' && game.state !== 'paused') return;
    game.state = paused ? 'paused' : 'playing';
    ui.showScreen(paused ? 'pause' : 'none');
    ui.showBuildMenu(false);
    game.buildOpen = false;
  }

  function toggleMute() {
    game.muted = !game.muted;
    audio.setMuted(game.muted);
    ui.setMuted(game.muted);
  }

  function useSlot(index) {
    if (game.state !== 'playing') return;
    player.selectedSlot = index;
    if (index === 2) eatBerry();
    if (index === 5) lightFlare();
  }

  function eatBerry() {
    if (player.inv.berry <= 0) { ui.showToast('No berries — gather from bushes'); return; }
    if (player.hunger >= CONFIG.playerMaxHunger) { ui.showToast('Already full'); return; }
    player.inv.berry--;
    player.hunger = Math.min(CONFIG.playerMaxHunger, player.hunger + CONFIG.berryHunger);
    floats.spawn(player.x, player.y - 10, '+30 hunger', '#a8d97a');
    audio.eat();
  }

  function lightFlare() {
    if (player.inv.ember <= 0) { ui.showToast('No embers — banish a wisp to earn one'); return; }
    if (player.flareTimer > 0) return;
    player.inv.ember--;
    player.flareTimer = CONFIG.flareSeconds;
    audio.flare();
    particles.spawn(player.x, player.y, 26, '#f5a623', 120, 0.7);
    ui.showToast('Ember flare — 6 seconds of light');
  }

  function setBuildOpen(open) {
    game.buildOpen = open;
    if (open) ui.renderBuildMenu(player.inv);
    ui.showBuildMenu(open);
  }

  function tryBuild(index) {
    const recipe = RECIPES[index];
    if (!recipe) return;
    const canAfford = Object.entries(recipe.cost).every(([item, amount]) => player.inv[item] >= amount);
    if (!canAfford) { ui.showToast(`Need ${Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ')}`); return; }
    for (const [item, amount] of Object.entries(recipe.cost)) player.inv[item] -= amount;
    if (recipe.key === 'torch') {
      player.inv.torch++;
      ui.showToast('Torch crafted — your lantern light widens');
    } else if (recipe.key === 'campfire') {
      const px = player.x + Math.cos(player.facing) * 52;
      const py = player.y + Math.sin(player.facing) * 52;
      const clamped = world.clampToIsland(px, py, 20);
      world.campfires.push({ x: clamped.x, y: clamped.y });
      ui.showToast('Campfire lit — wisps burn in its light');
    } else {
      const px = player.x + Math.cos(player.facing) * 52;
      const py = player.y + Math.sin(player.facing) * 52;
      const clamped = world.clampToIsland(px, py, 20);
      world.spikes.push({ x: clamped.x, y: clamped.y });
      ui.showToast('Spike cluster set — wisps cannot cross it');
    }
    audio.build();
    particles.spawn(player.x, player.y, 18, '#c9a86a', 90, 0.6);
    setBuildOpen(false);
  }

  function swingAxe() {
    if (player.swingTimer > 0) return;
    player.swingTimer = CONFIG.swingCooldown;
    player.swingAngle = Math.atan2(
      input.mouseY + renderer.cameraY - player.y,
      input.mouseX + renderer.cameraX - player.x,
    );
    player.facing = player.swingAngle;
    const node = world.nearestNodeInRange(player.x, player.y, CONFIG.gatherRange);
    if (!node) {
      audio.chop();
      return;
    }
    node.hitsLeft--;
    const yieldItem = world.nodeYield(node.type);
    player.inv[yieldItem] = (player.inv[yieldItem] || 0) + CONFIG.gatherYield;
    const label = { wood: 'Wood', stone: 'Stone', berry: 'Berry', fiber: 'Fiber' }[yieldItem];
    floats.spawn(node.x, node.y, `+${CONFIG.gatherYield} ${label}`, '#f7f3e8');
    particles.spawn(node.x, node.y, 10, yieldItem === 'wood' ? '#c9a86a' : '#9aa0a8', 80, 0.5);
    audio.chop();
    if (node.hitsLeft <= 0) {
      node.depleted = true;
      floats.spawn(node.x, node.y - 20, 'Depleted — regrows at dawn', '#c9c2b4');
    }
  }

  function spawnNightWisps() {
    const count = game.day + 1;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random();
      const x = CONFIG.islandCenterX + Math.cos(angle) * CONFIG.islandRadiusX * 0.85;
      const y = CONFIG.islandCenterY + Math.sin(angle) * CONFIG.islandRadiusY * 0.85;
      const kind = i % 2 === 0 ? 'lurker' : 'charger';
      game.wisps.push(createWisp(kind, x, y, game.day));
    }
  }

  function burnWispsAtDawn() {
    for (const wisp of game.wisps) {
      wisp.dying = true;
      particles.spawn(wisp.x, wisp.y, 22, '#8b7ff0', 130, 0.8);
    }
    game.wisps = [];
  }

  function banishWisp(wisp, index) {
    game.wisps.splice(index, 1);
    game.wispsBanished++;
    particles.spawn(wisp.x, wisp.y, 26, '#8b7ff0', 150, 0.8);
    floats.spawn(wisp.x, wisp.y, '+15', '#8b7ff0');
    audio.wispDie();
    if (Math.random() < CONFIG.emberDropChance) {
      player.inv.ember++;
      floats.spawn(player.x, player.y - 24, '+1 Ember', '#f5a623');
      ui.showToast('A banished wisp dropped an ember');
    }
  }

  function updateWisp(wisp, index, dt) {
    const dx = player.x - wisp.x;
    const dy = player.y - wisp.y;
    const dist = Math.hypot(dx, dy) || 1;
    const inFirelight = world.isInFirelight(wisp.x, wisp.y) || player.flareTimer > 0 && dist < CONFIG.flareRadius;
    if (inFirelight) {
      wisp.hp -= CONFIG.wispBurnDps * dt;
      particles.spawn(wisp.x, wisp.y, 2, '#e86a1f', 60, 0.4);
      if (wisp.hp <= 0) { banishWisp(wisp, index); return; }
    }
    // Spikes block wisps: a wisp touching a cluster is shoved back and hurt.
    for (const spike of world.spikes) {
      const sdx = wisp.x - spike.x;
      const sdy = wisp.y - spike.y;
      const sd = Math.hypot(sdx, sdy);
      if (sd < 46 && sd > 0.01) {
        wisp.x = spike.x + (sdx / sd) * 46;
        wisp.y = spike.y + (sdy / sd) * 46;
        wisp.hp -= 10 * dt;
        if (wisp.hp <= 0) { banishWisp(wisp, index); return; }
      }
    }
    wisp.stateTimer -= dt;
    if (wisp.kind === 'lurker') {
      if (wisp.state === 'orbit') {
        wisp.orbitAngle += CONFIG.lurkerOrbitSpeed * dt;
        const ox = player.x + Math.cos(wisp.orbitAngle) * wisp.orbitRadius;
        const oy = player.y + Math.sin(wisp.orbitAngle) * wisp.orbitRadius;
        wisp.x += (ox - wisp.x) * 2 * dt;
        wisp.y += (oy - wisp.y) * 2 * dt;
        if (wisp.stateTimer <= 0 && dist < 240) {
          wisp.state = 'dart';
          wisp.stateTimer = 0.6;
          wisp.targetX = player.x;
          wisp.targetY = player.y;
        }
      } else {
        wisp.x += ((wisp.targetX - wisp.x) / dist) * CONFIG.lurkerDartSpeed * dt;
        wisp.y += ((wisp.targetY - wisp.y) / dist) * CONFIG.lurkerDartSpeed * dt;
        if (wisp.stateTimer <= 0) {
          wisp.state = 'orbit';
          wisp.stateTimer = 2 + Math.random() * 2;
        }
      }
    } else {
      if (wisp.state === 'orbit') {
        wisp.x += (dx / dist) * 120 * dt;
        wisp.y += (dy / dist) * 120 * dt;
        if (wisp.stateTimer <= 0 && dist < 320) {
          wisp.state = 'windup';
          wisp.stateTimer = CONFIG.chargerWindupSeconds;
          wisp.lungeX = player.x;
          wisp.lungeY = player.y;
        }
      } else if (wisp.state === 'windup') {
        if (wisp.stateTimer <= 0) {
          wisp.state = 'lunge';
          wisp.stateTimer = CONFIG.chargerLungeSeconds;
        }
      } else if (wisp.state === 'lunge') {
        const lx = wisp.lungeX - wisp.x;
        const ly = wisp.lungeY - wisp.y;
        const ld = Math.hypot(lx, ly) || 1;
        wisp.x += (lx / ld) * CONFIG.chargerLungeSpeed * dt;
        wisp.y += (ly / ld) * CONFIG.chargerLungeSpeed * dt;
        if (wisp.stateTimer <= 0) {
          wisp.state = 'orbit';
          wisp.stateTimer = 1.5 + Math.random();
        }
      }
    }
    // Contact damage, once per invulnerability window.
    if (dist < player.radius + wisp.radius && player.hurtTimer <= 0) {
      player.hp -= CONFIG.contactDamage;
      player.hurtTimer = CONFIG.hurtInvulnSeconds;
      game.trauma = Math.min(1, game.trauma + 0.55);
      audio.hurt();
      particles.spawn(player.x, player.y, 16, '#e5484d', 120, 0.5);
      const push = 26;
      player.x += (player.x - wisp.x) / dist * push;
      player.y += (player.y - wisp.y) / dist * push;
      const clamped = world.clampToIsland(player.x, player.y, player.radius);
      player.x = clamped.x;
      player.y = clamped.y;
    }
  }

  function update(dt) {
    game.time += dt;
    // Pause/mute must be handled before the playing-only early return:
    // otherwise P can pause the game but never resume it (update stops
    // running while paused) and M is dead while paused.
    if (input.pausePressed) {
      if (game.state === 'playing') setPaused(true);
      else if (game.state === 'paused') setPaused(false);
    }
    if (input.mutePressed) toggleMute();
    if (game.state !== 'playing') return;

    // Day / night clock.
    const wasNight = game.isNight;
    game.cycleTime += dt;
    if (game.cycleTime >= CONFIG.cycleSeconds) {
      game.cycleTime -= CONFIG.cycleSeconds;
      game.day++;
      game.isNight = false;
      game.nightsSurvived = game.day - 1;
      world.regrowAtDawn();
      burnWispsAtDawn();
      audio.dawn();
      if (game.day > CONFIG.totalNights) {
        endRun(true);
        return;
      }
      ui.showToast(`Dawn of Day ${game.day} — the island regrows`);
    } else if (!wasNight && game.cycleTime >= CONFIG.daySeconds) {
      game.isNight = true;
      audio.setNight(true);
      audio.dusk();
      spawnNightWisps();
      ui.showToast('Night falls — wisps are coming. Stay in the firelight.');
    }
    if (!game.isNight) audio.setNight(false);

    // Movement.
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const moving = mx !== 0 || my !== 0;
    player.moving = moving;
    if (moving) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
      const speed = input.run ? CONFIG.runSpeed : CONFIG.walkSpeed;
      player.x += mx * speed * dt;
      player.y += my * speed * dt;
      player.facing = Math.atan2(my, mx);
      player.bobPhase += dt * 10;
      const clamped = world.clampToIsland(player.x, player.y, player.radius);
      player.x = clamped.x;
      player.y = clamped.y;
    }

    // Hunger and starvation.
    const drain = game.isNight ? CONFIG.hungerDrainNight : CONFIG.hungerDrainDay;
    player.hunger = Math.max(0, player.hunger - drain * dt);
    if (player.hunger <= 0) player.hp -= CONFIG.starveHpDrain * dt;
    if (world.isNearCampfire(player.x, player.y) && player.hp < CONFIG.playerMaxHp) {
      player.hp = Math.min(CONFIG.playerMaxHp, player.hp + CONFIG.campfireHeal * dt);
    }
    if (player.flareTimer > 0) {
      player.flareTimer -= dt;
      if (player.hp < CONFIG.playerMaxHp) {
        player.hp = Math.min(CONFIG.playerMaxHp, player.hp + CONFIG.flareHeal * dt);
      }
    }

    if (player.swingTimer > 0) player.swingTimer -= dt;
    if (player.hurtTimer > 0) player.hurtTimer -= dt;
    game.trauma = Math.max(0, game.trauma - CONFIG.shakeDecay * dt);

    // Actions.
    if (input.gatherPressed || input.swingPressed) swingAxe();
    if (input.buildPressed) setBuildOpen(!game.buildOpen);
    if (input.eatPressed) eatBerry();
    if (input.flarePressed) lightFlare();
    if (input.slotPressed >= 0) {
      if (game.buildOpen && input.slotPressed <= 2) {
        tryBuild(input.slotPressed);
      } else {
        useSlot(input.slotPressed);
      }
    }
    // Pause/mute are handled at the top of update() (they must work while paused).

    // Wisps.
    for (let i = game.wisps.length - 1; i >= 0; i--) updateWisp(game.wisps[i], i, dt);

    particles.update(dt);
    floats.update(dt);

    if (player.hp <= 0) {
      player.hp = 0;
      endRun(false);
    }
  }

  function endRun(won) {
    game.state = won ? 'won' : 'over';
    ui.showBuildMenu(false);
    game.buildOpen = false;
    if (won) audio.win(); else audio.lose();
    const stats = [
      ['Result', won ? 'Survived 3 nights — rescued at dawn' : 'Fell on the island'],
      ['Score', String(finalScore())],
      ['Days survived', String(game.nightsSurvived + (won ? 1 : 0))],
      ['Wisps banished', String(game.wispsBanished)],
      ['Embers kept', String(player.inv.ember)],
      ['Wood gathered', String(player.inv.wood)],
    ];
    ui.showEnd(won, stats);
  }

  function renderFrame() {
    ui.setBars(player.hp, player.hunger);
    ui.setHotbar(player.inv, player.selectedSlot);
    ui.setClock(game.day, clockText(), game.isNight, objectiveText());
    ui.setScore(score());
    ui.setWispWarning(game.isNight && game.wisps.length > 0);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    renderer.updateCamera(player, reduced ? 0 : game.trauma);
    renderer.render({
      world,
      player,
      wisps: game.wisps,
      particles,
      floats,
      isNight: game.isNight,
      flareActive: player.flareTimer > 0,
      lanternRadius: lanternRadius(),
    }, game.time);
  }

  let lastTime = performance.now();
  let accumulator = 0;
  let simSpeed = 1;

  function frame(now) {
    const frameDt = Math.min(0.25, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += frameDt * simSpeed;
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 8) {
      update(FIXED_DT);
      input.consumeFrame();
      accumulator -= FIXED_DT;
      steps++;
    }
    if (steps >= 8) accumulator = 0;
    renderFrame();
    requestAnimationFrame(frame);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.state === 'playing') setPaused(true);
  });

  // Shot driver: deterministic frozen scenes for screenshots (?shot=day|night|build|threat).
  function setupShot(name) {
    resetRun();
    game.state = 'playing';
    ui.showScreen('none');
    player.inv = { wood: 6, stone: 4, berry: 3, fiber: 5, torch: 1, ember: 1 };
    if (name === 'day') {
      game.cycleTime = 8;
      const tree = world.nodes.find((n) => n.type === 'tree');
      player.x = tree.x - 52;
      player.y = tree.y + 10;
      player.facing = 0;
      player.swingTimer = CONFIG.swingCooldown * 0.6;
      player.swingAngle = 0;
      floats.spawn(tree.x, tree.y - 10, '+2 Wood', '#f7f3e8');
    } else if (name === 'night') {
      game.cycleTime = CONFIG.daySeconds + 12;
      game.isNight = true;
      world.campfires.push({ x: player.x + 70, y: player.y + 30 });
      game.wisps.push(createWisp('lurker', player.x - 190, player.y - 110, 1));
      const charger = createWisp('charger', player.x + 220, player.y - 90, 1);
      charger.state = 'windup';
      charger.stateTimer = 0.4;
      game.wisps.push(charger);
    } else if (name === 'build') {
      game.cycleTime = 20;
      world.campfires.push({ x: player.x + 70, y: player.y + 30 });
      world.spikes.push({ x: player.x - 90, y: player.y + 60 });
      setBuildOpen(true);
    } else if (name === 'threat') {
      game.cycleTime = CONFIG.daySeconds + 20;
      game.isNight = true;
      player.hp = 30;
      player.hunger = 42;
      player.inv.ember = 2;
      const charger = createWisp('charger', player.x + 60, player.y - 40, 2);
      charger.state = 'lunge';
      charger.lungeX = player.x;
      charger.lungeY = player.y;
      game.wisps.push(charger);
      game.wisps.push(createWisp('lurker', player.x - 200, player.y + 80, 2));
    }
    // Frozen frame: keep rendering, stop the clock.
    game.state = 'frozen';
  }

  // Self-test driver (?selftest=1): scripted checks written into #selftest-report.
  // Deterministic: each key event is followed by explicit fixed steps, so the
  // test does not depend on how fast requestAnimationFrame happens to run.
  async function runSelfTest() {
    const results = [];
    const check = (name, ok, detail) => results.push({ name, ok: !!ok, detail: detail || '' });
    const key = (code, type) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
    const stepFrames = (n) => { for (let i = 0; i < n; i++) { update(FIXED_DT); input.consumeFrame(); } };
    try {
      check('boot', game.state === 'menu' && !!canvas, `state=${game.state}`);
      document.getElementById('start-button').click();
      stepFrames(2);
      check('start', game.state === 'playing', `state=${game.state}`);
      const y0 = player.y;
      key('KeyW', 'keydown');
      stepFrames(30);
      key('KeyW', 'keyup');
      check('movement', player.y < y0 - 5, `y ${y0.toFixed(1)} -> ${player.y.toFixed(1)}`);
      const tree = world.nodes.find((n) => n.type === 'tree' && !n.depleted);
      player.x = tree.x - 50;
      player.y = tree.y;
      const wood0 = player.inv.wood;
      key('KeyE', 'keydown');
      key('KeyE', 'keyup');
      stepFrames(5);
      check('gather', player.inv.wood >= wood0 + 2, `wood ${wood0} -> ${player.inv.wood}`);
      key('KeyB', 'keydown');
      key('KeyB', 'keyup');
      stepFrames(2);
      check('build-menu', game.buildOpen && !ui.buildMenu.hidden, `open=${game.buildOpen}`);
      key('KeyB', 'keydown');
      key('KeyB', 'keyup');
      stepFrames(2);
      key('KeyP', 'keydown');
      key('KeyP', 'keyup');
      stepFrames(2);
      check('pause', game.state === 'paused', `state=${game.state}`);
      document.getElementById('resume-button').click();
      stepFrames(2);
      check('resume', game.state === 'playing', `state=${game.state}`);
    } catch (err) {
      results.push({ name: 'exception', ok: false, detail: String(err && err.message) });
    }
    const passed = results.every((r) => r.ok);
    const report = { passed, results, score: score(), day: game.day };
    const el = document.getElementById('selftest-report');
    el.textContent = JSON.stringify(report, null, 2);
    document.title = passed ? 'SELFTEST PASS' : 'SELFTEST FAIL';
  }

  // Sim driver (?sim=1): a simple bot plays and reports into #sim-report.
  async function runSim() {
    resetRun();
    simSpeed = 4;
    const report = { seed: SEED, result: 'timeout', score: 0, day: 1, wood: 0, wisps: 0, log: [] };
    const t0 = performance.now();
    const log = (msg) => report.log.push(`${(game.time).toFixed(1)}s ${msg}`);
    let built = false;
    const bot = setInterval(() => {
      if (game.state !== 'playing') return;
      input.up = input.down = input.left = input.right = false;
      input.run = true;
      if (player.hunger < 35 && player.inv.berry > 0) eatBerry();
      if (game.isNight) {
        // Night strategy: hold the firelight. Wisps burn at 60 dps inside
        // campfire light (radius 235) and die in 0.5 s, so standing near the
        // campfire beats running from them (the old flee-away bot died N1).
        if (player.hp < 45 && player.inv.ember > 0 && player.flareTimer <= 0) {
          lightFlare();
          log('flare lit at low hp');
        }
        const fire = world.campfires[0];
        if (fire) {
          const fd = Math.hypot(fire.x - player.x, fire.y - player.y);
          const nearestWisp = game.wisps[0];
          const wd = nearestWisp ? Math.hypot(nearestWisp.x - player.x, nearestWisp.y - player.y) : 9999;
          if (wd < 55) {
            // Sidestep a wisp that closed in anyway; stay near the fire.
            steer(Math.atan2(player.y - nearestWisp.y, player.x - nearestWisp.x));
            return;
          }
          if (fd > 90) {
            steer(Math.atan2(fire.y - player.y, fire.x - player.x));
            return;
          }
          return; // Hold position in the firelight.
        }
        const nearestWisp = game.wisps[0];
        if (nearestWisp && Math.hypot(nearestWisp.x - player.x, nearestWisp.y - player.y) < 180) {
          steer(Math.atan2(player.y - nearestWisp.y, player.x - nearestWisp.x));
          return;
        }
        return;
      }
      if (!built && player.inv.wood >= 5 && player.inv.stone >= 2) {
        tryBuild(0);
        built = true;
        log('built campfire');
        return;
      }
      const node = world.nodes.filter((n) => !n.depleted).sort((a, b) =>
        Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
      if (!node) return;
      const d = Math.hypot(node.x - player.x, node.y - player.y);
      if (d < CONFIG.gatherRange - 10) {
        input.swingPressed = true;
      } else {
        steer(Math.atan2(node.y - player.y, node.x - player.x));
      }
    }, 120);
    function steer(angle) {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      if (s < -0.4) input.up = true;
      if (s > 0.4) input.down = true;
      if (c < -0.4) input.left = true;
      if (c > 0.4) input.right = true;
    }
    const watch = setInterval(() => {
      if (game.state === 'won' || game.state === 'over' || performance.now() - t0 > 240000) {
        clearInterval(bot);
        clearInterval(watch);
        report.result = game.state === 'won' ? 'win' : game.state === 'over' ? 'lose' : 'timeout';
        report.score = finalScore();
        report.day = game.day;
        report.wood = player.inv.wood;
        report.wisps = game.wispsBanished;
        log(`end: ${report.result} score=${report.score}`);
        const el = document.getElementById('sim-report');
        el.textContent = JSON.stringify(report, null, 2);
        document.title = `SIM ${report.result.toUpperCase()}`;
      }
    }, 500);
  }

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const selftest = params.get('selftest');
  const sim = params.get('sim');
  if (shot) setupShot(shot);
  else if (selftest) { setTimeout(runSelfTest, 300); }
  else if (sim) { startGame(); setTimeout(runSim, 300); }

  // Frozen shot frames still render through the same loop.
  const frozenFrame = (now) => {
    if (game.state === 'frozen') {
      game.time += 1 / 60;
      renderFrame();
      requestAnimationFrame(frozenFrame);
      return;
    }
    frame(now);
  };

  window.__lanternTide = { game, player, world, input, ui, renderer };
  // In ?shot= mode setupShot already hid every screen; showing the menu here
  // would cover the frozen scene (this is why the first renders were just
  // the title screen). Sim/selftest start from the menu as before.
  if (!shot) ui.showScreen('menu');
  ui.setMuted(false);
  requestAnimationFrame(frozenFrame);
}

bootGame();
