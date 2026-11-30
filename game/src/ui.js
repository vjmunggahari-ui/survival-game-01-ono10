var LT = window.LT || (window.LT = {});

LT.ui = (function () {
  const C = LT.CONFIG;
  const SLOT_COLORS = { wood: '#a9713f', stone: '#9a9a92', berry: '#c2404f', fiber: '#b7a86a', torch: '#f5a623', ember: '#8b7ff0' };
  const SLOT_LABELS = { wood: 'Wood', stone: 'Stone', berry: 'Berry', fiber: 'Fiber', torch: 'Torch', ember: 'Ember' };
  let el = {};
  let callbacks = {};

  function $(id) {
    return document.getElementById(id);
  }

  function costText(cost) {
    const parts = [];
    if (cost.wood) parts.push(cost.wood + ' wood');
    if (cost.stone) parts.push(cost.stone + ' stone');
    if (cost.fiber) parts.push(cost.fiber + ' fiber');
    return parts.join(' + ');
  }

  function init(G, cb) {
    callbacks = cb || {};
    el = {
      clock: $('clock'), phase: $('phase-chip'), objective: $('objective'), score: $('score'),
      hpFill: $('hp-fill'), hpText: $('hp-text'), hungerFill: $('hunger-fill'), hungerText: $('hunger-text'),
      threat: $('threat-badge'), hotbar: $('hotbar'), buildMenu: $('build-menu'), toasts: $('toasts'),
      hurt: $('hurt-flash'), title: $('title-overlay'), pause: $('pause-overlay'),
      over: $('over-overlay'), win: $('win-overlay'),
      minimapWrap: $('minimap-wrap'),
      overCause: $('over-cause'), overStats: $('over-stats'), winStats: $('win-stats'),
      muteBtn: $('mute-btn'), pauseBtn: $('pause-btn'),
    };
    buildHotbar(G);
    buildMenu(G);
    const startBtn = $('start-btn');
    if (startBtn) startBtn.addEventListener('click', function () { LT.audio.noteGesture(); LT.audio.ensure(); if (callbacks.onStart) callbacks.onStart(); });
    const resumeBtn = $('resume-btn');
    if (resumeBtn) resumeBtn.addEventListener('click', function () { if (callbacks.onResume) callbacks.onResume(); });
    const restartBtn = $('restart-btn');
    if (restartBtn) restartBtn.addEventListener('click', function () { if (callbacks.onRestart) callbacks.onRestart(false); });
    const newIslandBtn = $('new-island-btn');
    if (newIslandBtn) newIslandBtn.addEventListener('click', function () { if (callbacks.onRestart) callbacks.onRestart(true); });
    const restartWinBtn = $('restart-btn-win');
    if (restartWinBtn) restartWinBtn.addEventListener('click', function () { if (callbacks.onRestart) callbacks.onRestart(false); });
    if (el.muteBtn) el.muteBtn.addEventListener('click', function () { if (callbacks.onMute) callbacks.onMute(); });
    if (el.pauseBtn) el.pauseBtn.addEventListener('click', function () { if (callbacks.onPause) callbacks.onPause(); });
    updateMute(LT.audio.isMuted());
  }

  function buildHotbar(G) {
    el.hotbar.innerHTML = '';
    C.SLOTS.forEach(function (key, i) {
      const slot = document.createElement('div');
      slot.className = 'slot' + (G.selected === i ? ' selected' : '');
      slot.dataset.slot = key;
      slot.innerHTML = '<span class="slot-key">' + (i + 1) + '</span>' +
        '<span class="slot-icon" style="background:' + SLOT_COLORS[key] + '"></span>' +
        '<span class="slot-label">' + SLOT_LABELS[key] + '</span>' +
        '<span class="slot-count">' + (G.inv[key] || 0) + '</span>';
      slot.addEventListener('click', function () {
        if (key === 'berry') {
          if (callbacks.onEat) callbacks.onEat();
        } else if (key === 'ember') {
          if (callbacks.onFlare) callbacks.onFlare();
        } else if (callbacks.onSelectSlot) {
          callbacks.onSelectSlot(i);
        }
      });
      if (key === 'ember') slot.title = 'Burn an ember as a flare (F) — repels wisps';
      if (key === 'berry') slot.title = 'Eat a berry (Q) — +30 hunger';
      el.hotbar.appendChild(slot);
    });
  }

  function buildMenu(G) {
    el.buildMenu.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'build-title';
    title.textContent = 'Build  (B)';
    el.buildMenu.appendChild(title);
    Object.keys(C.builds).forEach(function (kind, i) {
      const def = C.builds[kind];
      const btn = document.createElement('button');
      btn.className = 'recipe';
      btn.dataset.kind = kind;
      btn.innerHTML = '<span class="recipe-key">' + (i + 1) + '</span>' +
        '<span class="recipe-name">' + def.name + '</span>' +
        '<span class="recipe-cost">' + costText(def.cost) + '</span>' +
        '<span class="recipe-desc">' + def.desc + '</span>';
      btn.addEventListener('click', function () {
        if (callbacks.onBuild) callbacks.onBuild(kind);
      });
      el.buildMenu.appendChild(btn);
    });
    refreshBuildMenu(G);
  }

  function refreshBuildMenu(G) {
    if (!el.buildMenu) return;
    const btns = el.buildMenu.querySelectorAll('.recipe');
    btns.forEach(function (btn) {
      const def = C.builds[btn.dataset.kind];
      const ok = LT.entities.canAfford(G, def.cost);
      btn.classList.toggle('cant', !ok);
    });
  }

  function refreshInventory(G) {
    if (!el.hotbar) return;
    const slots = el.hotbar.querySelectorAll('.slot');
    slots.forEach(function (slot, i) {
      const key = C.SLOTS[i];
      const count = slot.querySelector('.slot-count');
      if (count) count.textContent = G.inv[key] || 0;
      slot.classList.toggle('selected', G.selected === i);
      slot.classList.toggle('empty', (G.inv[key] || 0) === 0);
    });
    refreshBuildMenu(G);
  }

  function objectiveFor(G) {
    const phase = LT.world.phaseAt(G.t);
    const hasFire = G.world.builds.some(function (b) { return b.kind === 'campfire'; });
    if (G.day >= 4) return 'The rescue boat comes at dawn.';
    if (phase === 'night') {
      return hasFire ? 'Hold the dark. Stay near the fire until dawn.' : 'No fire. The gloam is hunting — run for the stone circle.';
    }
    if (phase === 'dusk') {
      return hasFire ? 'Dusk. The fire is lit — gather berries before dark.' : 'Dusk. Build a campfire before night falls.';
    }
    if (!hasFire) return 'Gather wood and stone. Build a campfire before dusk.';
    return 'Fire built. Gather berries and fiber, then hold the night.';
  }

  function refreshStats(G) {
    if (el.clock) el.clock.textContent = LT.world.clockString(G.day, G.t);
    if (el.phase) {
      const phase = LT.world.phaseAt(G.t);
      el.phase.textContent = phase.toUpperCase();
      el.phase.className = 'phase-chip phase-' + phase;
    }
    if (el.objective) el.objective.textContent = objectiveFor(G);
    if (el.score) el.score.textContent = 'Score ' + G.score;
    const hpPct = Math.max(0, Math.round((G.player.hp / C.player.maxHp) * 100));
    const huPct = Math.max(0, Math.round((G.player.hunger / C.player.maxHunger) * 100));
    if (el.hpFill) el.hpFill.style.width = hpPct + '%';
    if (el.hpText) el.hpText.textContent = Math.ceil(G.player.hp) + ' HP';
    if (el.hungerFill) el.hungerFill.style.width = huPct + '%';
    if (el.hungerText) el.hungerText.textContent = Math.floor(G.player.hunger) + ' Hunger';
    if (el.threat) {
      let nearest = Infinity;
      let count = 0;
      for (let i = 0; i < G.wisps.length; i++) {
        const d = Math.sqrt(LT.dist2(G.player.x, G.player.y, G.wisps[i].x, G.wisps[i].y));
        if (d < nearest) nearest = d;
        if (d < 280) count++;
      }
      if (count > 0) {
        el.threat.style.display = 'block';
        el.threat.textContent = count > 1 ? 'WISPS NEAR ×' + count : 'WISP NEAR';
      } else {
        el.threat.style.display = 'none';
      }
    }
  }

  function toast(msg) {
    if (!el.toasts) return;
    while (el.toasts.children.length >= 3) el.toasts.removeChild(el.toasts.firstChild);
    const div = document.createElement('div');
    div.className = 'toast';
    div.textContent = msg;
    el.toasts.appendChild(div);
    setTimeout(function () {
      if (div.parentNode) div.parentNode.removeChild(div);
    }, 3600);
  }

  function flashHurt() {
    if (!el.hurt) return;
    el.hurt.classList.add('on');
    setTimeout(function () { el.hurt.classList.remove('on'); }, 200);
  }

  function setBuildMenu(G, open) {
    G.buildMenuOpen = open;
    if (el.buildMenu) el.buildMenu.classList.toggle('open', open);
    if (el.minimapWrap) el.minimapWrap.classList.toggle('hidden', open);
    if (open) refreshBuildMenu(G);
  }

  function hideOverlays() {
    ['title', 'pause', 'over', 'win'].forEach(function (k) {
      if (el[k]) el[k].classList.add('hidden');
    });
  }

  function showTitle() {
    hideOverlays();
    if (el.title) el.title.classList.remove('hidden');
  }

  function showPause() {
    hideOverlays();
    if (el.pause) el.pause.classList.remove('hidden');
  }

  function statsLine(G) {
    return 'Nights survived: ' + Math.max(0, G.day - 1) + ' of 3   ·   Score: ' + G.score +
      '   ·   Gathered: ' + G.gathered + '   ·   Built: ' + G.builtCount + '   ·   Wisps banished: ' + G.kills;
  }

  function showGameOver(G) {
    hideOverlays();
    if (el.overCause) el.overCause.textContent = G.overCause;
    if (el.overStats) el.overStats.textContent = statsLine(G);
    if (el.over) el.over.classList.remove('hidden');
  }

  function showWin(G) {
    hideOverlays();
    if (el.winStats) el.winStats.textContent = statsLine(G) + '   ·   The boat is here.';
    if (el.win) el.win.classList.remove('hidden');
  }

  function updateMute(muted) {
    if (el.muteBtn) el.muteBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
  }

  return {
    init: init,
    toast: toast,
    flashHurt: flashHurt,
    refreshInventory: refreshInventory,
    refreshStats: refreshStats,
    refreshBuildMenu: refreshBuildMenu,
    setBuildMenu: setBuildMenu,
    hideOverlays: hideOverlays,
    showTitle: showTitle,
    showPause: showPause,
    showGameOver: showGameOver,
    showWin: showWin,
    updateMute: updateMute,
  };
})();
