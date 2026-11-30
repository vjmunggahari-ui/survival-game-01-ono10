var LT = window.LT || (window.LT = {});

(function () {
  const C = LT.CONFIG;

  function params() {
    const q = new URLSearchParams(window.location.search);
    const seedRaw = q.get('seed');
    const seed = seedRaw ? parseInt(seedRaw, 10) >>> 0 : (Math.floor(Math.random() * 0x7fffffff) + 1);
    return { seed: seed, shot: q.get('shot') || null, muted: q.get('muted') === '1' };
  }

  function createGame(seed) {
    const world = LT.world.build(seed);
    const G = {
      seed: seed,
      world: world,
      day: 1,
      t: 12,
      phase: 'day',
      elapsed: 0,
      state: 'title',
      player: LT.entities.createPlayer(world.spawn),
      inv: { wood: 0, stone: 0, berry: 0, fiber: 0, torch: 0, ember: 0 },
      selected: 0,
      wisps: [],
      particles: [],
      floats: [],
      embers: [],
      flares: [],
      score: 0,
      kills: 0,
      gathered: 0,
      builtCount: 0,
      camera: { x: world.spawn.x - 640, y: world.spawn.y - 360, tx: world.spawn.x - 640, ty: world.spawn.y - 360, trauma: 0 },
      buildMenuOpen: false,
      buildChannel: null,
      placing: null,
      placingValid: false,
      spawnT: 0,
      overCause: '',
      playSeconds: 0,
    };
    return G;
  }

  let G = null;
  let lastTs = 0;
  let acc = 0;
  const STEP = 1 / 60;

  function startGame() {
    LT.audio.noteGesture();
    LT.audio.ensure();
    G.state = 'play';
    LT.ui.hideOverlays();
    LT.ui.refreshInventory(G);
    LT.ui.toast('Day 1. Gather wood and stone before dusk.');
  }

  function restart(newIsland) {
    const seed = newIsland ? (Math.floor(Math.random() * 0x7fffffff) + 1) : G.seed;
    G = createGame(seed);
    G.state = 'play';
    LT.ui.hideOverlays();
    LT.ui.refreshInventory(G);
    LT.ui.toast(newIsland ? 'A new island. Day 1.' : 'Day 1. The lantern is lit again.');
    LT.audio.stopDrone();
  }

  function pauseGame() {
    if (G.state !== 'play') return;
    G.state = 'pause';
    LT.ui.showPause();
  }

  function resumeGame() {
    if (G.state !== 'pause') return;
    G.state = 'play';
    LT.ui.hideOverlays();
  }

  function toggleMute() {
    const m = !LT.audio.isMuted();
    LT.audio.setMuted(m);
    LT.ui.updateMute(m);
    if (!m) { LT.audio.noteGesture(); LT.audio.ensure(); }
  }

  function onPhaseEnter(next) {
    if (next === 'dusk') {
      LT.ui.toast('Dusk falls. Build a fire before dark.');
      LT.audio.sfx.dusk();
    } else if (next === 'night') {
      LT.ui.toast('Night falls. The gloam wakes.');
      LT.audio.startDrone();
      LT.entities.spawnWisp(G);
      G.spawnT = 0;
    }
  }

  function onDawn() {
    G.day += 1;
    G.t -= C.cycleSeconds;
    if (G.t < 0) G.t = 0;
    for (let i = G.wisps.length - 1; i >= 0; i--) {
      const w = G.wisps[i];
      LT.entities.spawnParticles(G, w.x, w.y, { n: 18, color: '#8b7ff0', speed: 120, gravity: 20 });
      G.wisps.splice(i, 1);
    }
    LT.world.resetNodesAtDawn(G.world);
    LT.audio.stopDrone();
    LT.audio.sfx.dawn();
    if (G.day >= 4) {
      G.state = 'win';
      LT.entities.addScore(G, C.score.win);
      LT.audio.sfx.win();
      LT.ui.showWin(G);
      return;
    }
    LT.entities.addScore(G, C.score.night);
    LT.ui.toast('Dawn breaks. Night ' + (G.day - 1) + ' survived. +50');
  }

  function update(dt) {
    if (G.state !== 'play') return;
    G.elapsed += dt;
    G.playSeconds += dt;
    const prevT = G.t;
    G.t += dt;
    if (G.t >= C.cycleSeconds) {
      onDawn();
      if (G.state !== 'play') return;
    }
    const phase = LT.world.phaseAt(G.t);
    if (phase !== G.phase) {
      G.phase = phase;
      onPhaseEnter(phase);
    }
    if (LT.world.isNight(G.t)) {
      G.spawnT += dt;
      if (G.spawnT >= C.wisp.spawnIntervalSeconds) {
        G.spawnT = 0;
        LT.entities.spawnWisp(G);
      }
      LT.audio.musicTick(true);
    } else {
      LT.audio.musicTick(false);
    }
    handleInput(dt);
    LT.entities.updatePlayer(G, dt);
    if (G.state !== 'play') return;
    LT.entities.updateFlares(G, dt);
    LT.entities.updateWisps(G, dt);
    if (G.state !== 'play') return;
    LT.entities.updateParticles(G, dt);
    LT.ui.refreshStats(G);
    LT.input.endFrame();
  }

  function handleInput(dt) {
    const p = G.player;
    if (LT.input.wasPressed('e')) {
      LT.entities.tryGather(G);
    }
    if (LT.input.wasPressed(' ') || LT.input.mouse.clicked) {
      if (G.placing) {
        const wp = LT.render.screenToWorld(G, LT.input.mouse.x, LT.input.mouse.y);
        const kind = G.placing;
        G.placing = null;
        LT.entities.tryBuild(G, kind, wp.x, wp.y);
      } else {
        const wx = LT.input.mouse.clicked ? LT.input.mouse.clickX : LT.input.mouse.x;
        const wy = LT.input.mouse.clicked ? LT.input.mouse.clickY : LT.input.mouse.y;
        const wp = LT.render.screenToWorld(G, wx, wy);
        LT.entities.tryAttack(G, wp.x, wp.y);
      }
    }
    if (LT.input.wasPressed('q')) LT.entities.tryEat(G);
    if (LT.input.wasPressed('f')) LT.entities.tryFlare(G);
    if (LT.input.wasPressed('b')) {
      LT.ui.setBuildMenu(G, !G.buildMenuOpen);
      if (!G.buildMenuOpen) G.placing = null;
    }
    if (LT.input.wasPressed('m')) toggleMute();
    if (LT.input.wasPressed('p') || LT.input.wasPressed('escape')) pauseGame();
    for (let i = 0; i < 6; i++) {
      if (LT.input.wasPressed(String(i + 1))) {
        if (G.buildMenuOpen && i < 3) {
          const kind = Object.keys(C.builds)[i];
          onBuild(kind);
        } else {
          G.selected = i;
          LT.ui.refreshInventory(G);
        }
      }
    }
    if (G.placing) {
      const wp = LT.render.screenToWorld(G, LT.input.mouse.x, LT.input.mouse.y);
      const def = C.builds[G.placing];
      G.placingValid = LT.world.isLand(wp.x, wp.y) &&
        !LT.world.nearestBuild(G.world, wp.x, wp.y, 70) &&
        !LT.world.nodeAt(G.world, wp.x, wp.y, 60) &&
        LT.entities.canAfford(G, def.cost);
    }
  }

  function onBuild(kind) {
    const def = C.builds[kind];
    if (!def) return;
    if (kind === 'torch') {
      LT.entities.tryBuild(G, kind, 0, 0);
      return;
    }
    if (!LT.entities.canAfford(G, def.cost)) {
      LT.ui.toast('Not enough materials for a ' + def.name + '.');
      LT.audio.sfx.error();
      return;
    }
    G.placing = kind;
    G.buildMenuOpen = false;
    LT.ui.setBuildMenu(G, false);
    LT.ui.toast('Click the ground to place the ' + def.name + '. Right-click or B to cancel.');
  }

  function loop(ts) {
    requestAnimationFrame(loop);
    if (!lastTs) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      update(STEP);
      acc -= STEP;
      steps++;
    }
    if (steps === 5) acc = 0;
    LT.render.draw(G);
  }

  function stageShot(shot) {
    const def = C.SHOTS[shot];
    if (!def) return;
    G.state = 'play';
    G.t = def.t;
    G.phase = LT.world.phaseAt(def.t);
    G.inv = Object.assign({ wood: 0, stone: 0, berry: 0, fiber: 0, torch: 0, ember: 0 }, def.inv || {});
    G.score = def.score || 0;
    if (def.campfire) {
      G.world.builds.push({ kind: 'campfire', x: def.campfire.x, y: def.campfire.y, hp: 0, flicker: 1.3 });
    }
    if (def.fence) {
      G.world.builds.push({ kind: 'fence', x: def.fence.x, y: def.fence.y, hp: 30, flicker: 0 });
    }
    if (def.player) {
      G.player.x = def.player.x;
      G.player.y = def.player.y;
      G.player.hp = def.hp || C.player.maxHp;
      G.player.hunger = def.hunger || C.player.maxHunger;
    }
    if (def.wisps) {
      def.wisps.forEach(function (w, i) {
        G.wisps.push({
          x: w.x, y: w.y, hp: C.wisp.hp, mode: w.mode || (i % 2 === 0 ? 'lurker' : 'charger'),
          state: w.state || 'seek', t: w.t || 0, angle: 0, orbitAngle: 0,
          dartT: 0, lungeX: G.player.x, lungeY: G.player.y, attackCd: 0, flash: w.state === 'windup' ? 0.5 : 0,
        });
      });
    }
    if (def.buildMenu) LT.ui.setBuildMenu(G, true);
    if (def.swing) {
      G.player.swingT = 0.3;
      G.player.swingDur = 0.45;
      G.player.swingAngle = def.swing;
      G.player.dir = def.swing;
    }
    if (LT.world.isNight(def.t)) LT.audio.startDrone();
    G.camera.x = G.player.x - LT.render.viewSize().w / 2;
    G.camera.y = G.player.y - LT.render.viewSize().h / 2;
    LT.ui.hideOverlays();
    LT.ui.refreshInventory(G);
    LT.ui.refreshStats(G);
  }

  function boot() {
    const p = params();
    G = createGame(p.seed);
    if (p.muted) LT.audio.setMuted(true);
    LT.render.init({ world: 'game', light: 'light', minimap: 'minimap' });
    LT.ui.init(G, {
      onStart: startGame,
      onRestart: restart,
      onResume: resumeGame,
      onPause: pauseGame,
      onMute: toggleMute,
      onBuild: onBuild,
      onSelectSlot: function (i) { G.selected = i; LT.ui.refreshInventory(G); },
      onEat: function () { LT.entities.tryEat(G); },
      onFlare: function () { LT.entities.tryFlare(G); },
    });
    LT.input.attach(document.getElementById('game'));
    LT.ui.showTitle();
    LT.ui.refreshStats(G);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && G.state === 'play') pauseGame();
    });
    window.__LT = { G: G, start: startGame, stageShot: stageShot, restart: restart, CONFIG: C };
    if (p.shot) {
      stageShot(p.shot);
    }
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
