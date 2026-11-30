// DOM HUD and screens — kept out of the canvas so text stays crisp and keyboard-reachable.
import { CONFIG, RECIPES, SLOT_DEFS } from './config.js';

export function createUI(callbacks) {
  const $ = (id) => document.getElementById(id);
  const ui = {
    dayLabel: $('day-label'),
    clockLabel: $('clock-label'),
    objectiveLabel: $('objective-label'),
    scoreLabel: $('score-label'),
    hpFill: $('hp-fill'),
    hpText: $('hp-text'),
    hungerFill: $('hunger-fill'),
    hungerText: $('hunger-text'),
    hotbar: $('hotbar'),
    wispBadge: $('wisp-badge'),
    toast: $('toast'),
    buildMenu: $('build-menu'),
    buildList: $('build-list'),
    menuScreen: $('menu-screen'),
    pauseScreen: $('pause-screen'),
    endScreen: $('end-screen'),
    endTitle: $('end-title'),
    endStats: $('end-stats'),
    muteButton: $('mute-button'),
    lastHp: -1,
    lastHunger: -1,
    lastScore: -1,
  };

  // Hotbar slots, one button each so they are keyboard-focusable and clickable.
  SLOT_DEFS.forEach((def, index) => {
    const slot = document.createElement('button');
    slot.className = 'slot';
    slot.type = 'button';
    slot.setAttribute('aria-label', `${def.label} slot ${index + 1}`);
    slot.innerHTML = `<span class="slot-key">${index + 1}</span><span class="slot-name">${def.label}</span><span class="slot-count">0</span>`;
    slot.addEventListener('click', () => callbacks.onSlotClick(index));
    ui.hotbar.appendChild(slot);
  });
  ui.slots = Array.from(ui.hotbar.children);

  ui.setHotbar = function setHotbar(inv, selected) {
    SLOT_DEFS.forEach((def, i) => {
      const slot = ui.slots[i];
      slot.querySelector('.slot-count').textContent = String(inv[def.key] || 0);
      slot.classList.toggle('selected', i === selected);
      slot.classList.toggle('empty', (inv[def.key] || 0) === 0);
    });
  };

  ui.setBars = function setBars(hp, hunger) {
    const hpRound = Math.round(hp);
    const hungerRound = Math.round(hunger);
    if (hpRound !== ui.lastHp) {
      ui.hpFill.style.width = `${Math.max(0, hpRound)}%`;
      ui.hpText.textContent = `${hpRound} HP`;
      ui.hpFill.classList.toggle('low', hpRound <= 30);
      ui.lastHp = hpRound;
    }
    if (hungerRound !== ui.lastHunger) {
      ui.hungerFill.style.width = `${Math.max(0, hungerRound)}%`;
      ui.hungerText.textContent = `${hungerRound} Hunger`;
      ui.hungerFill.classList.toggle('low', hungerRound <= 25);
      ui.lastHunger = hungerRound;
    }
  };

  ui.setClock = function setClock(day, clockText, isNight, objective) {
    ui.dayLabel.textContent = `Day ${day}`;
    ui.clockLabel.textContent = clockText;
    ui.clockLabel.classList.toggle('night', isNight);
    ui.objectiveLabel.textContent = objective;
  };

  ui.setScore = function setScore(score) {
    if (score !== ui.lastScore) {
      ui.scoreLabel.textContent = `Score ${score}`;
      ui.lastScore = score;
    }
  };

  ui.setWispWarning = function setWispWarning(near) {
    ui.wispBadge.hidden = !near;
  };

  let toastTimer = null;
  ui.showToast = function showToast(text) {
    ui.toast.textContent = text;
    ui.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { ui.toast.hidden = true; }, 2600);
  };

  ui.renderBuildMenu = function renderBuildMenu(inv) {
    ui.buildList.innerHTML = '';
    RECIPES.forEach((recipe, index) => {
      const canAfford = Object.entries(recipe.cost).every(([item, amount]) => (inv[item] || 0) >= amount);
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'build-item';
      item.disabled = !canAfford;
      const costText = Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
      item.innerHTML = `<span class="build-key">${index + 1}</span><span class="build-name">${recipe.name}</span><span class="build-cost">${costText}</span><span class="build-blurb">${recipe.blurb}</span>`;
      item.addEventListener('click', () => callbacks.onBuildChoice(index));
      ui.buildList.appendChild(item);
    });
  };

  ui.showBuildMenu = function showBuildMenu(show) {
    ui.buildMenu.hidden = !show;
  };

  ui.showScreen = function showScreen(name) {
    ui.menuScreen.hidden = name !== 'menu';
    ui.pauseScreen.hidden = name !== 'pause';
    ui.endScreen.hidden = name !== 'end';
  };

  ui.showEnd = function showEnd(won, stats) {
    ui.endTitle.textContent = won ? 'Rescue at dawn' : 'The tide took the light';
    ui.endStats.innerHTML = stats.map(([label, value]) => `<div class="stat-row"><span>${label}</span><strong>${value}</strong></div>`).join('');
    ui.showScreen('end');
  };

  ui.setMuted = function setMuted(muted) {
    ui.muteButton.textContent = muted ? 'Sound: off (M)' : 'Sound: on (M)';
    ui.muteButton.setAttribute('aria-pressed', String(muted));
  };

  $('start-button').addEventListener('click', () => callbacks.onStart());
  $('howto-button').addEventListener('click', () => callbacks.onHowTo());
  $('resume-button').addEventListener('click', () => callbacks.onResume());
  $('restart-button').addEventListener('click', () => callbacks.onRestart());
  $('menu-button').addEventListener('click', () => callbacks.onMenu());
  $('end-restart-button').addEventListener('click', () => callbacks.onRestart());
  $('end-menu-button').addEventListener('click', () => callbacks.onMenu());
  ui.muteButton.addEventListener('click', () => callbacks.onMute());
  $('close-build-button').addEventListener('click', () => callbacks.onCloseBuild());

  return ui;
}
