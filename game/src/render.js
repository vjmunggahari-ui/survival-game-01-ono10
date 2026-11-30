// Canvas rendering: terrain, nodes, structures, keeper, wisps, and the night light mask.
// Night is a flat dark overlay with real light holes cut out of it — never a gradient wash.
import { CONFIG } from './config.js';

const DAY_SKY = '#f2d8a0';
const DAY_GRASS = '#7d9b4a';
const DAY_SAND = '#e3c98f';
const NIGHT_OVERLAY = 'rgba(16, 14, 46, 0.82)';
const AMBER = '#f5a623';
const WISP_VIOLET = '#8b7ff0';
const WISP_CYAN = '#6fd3e7';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const renderer = {
    canvas,
    ctx,
    viewWidth: 1280,
    viewHeight: 720,
    cameraX: 0,
    cameraY: 0,
    shakeX: 0,
    shakeY: 0,
  };

  renderer.resize = function resize(cssWidth, cssHeight, dpr) {
    const scale = Math.min(dpr || 1, 2);
    renderer.viewWidth = cssWidth;
    renderer.viewHeight = cssHeight;
    canvas.width = Math.round(cssWidth * scale);
    canvas.height = Math.round(cssHeight * scale);
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  };

  renderer.updateCamera = function updateCamera(player, trauma) {
    const targetX = player.x - renderer.viewWidth / 2;
    const targetY = player.y - renderer.viewHeight / 2;
    renderer.cameraX += (targetX - renderer.cameraX) * 0.12;
    renderer.cameraY += (targetY - renderer.cameraY) * 0.12;
    renderer.cameraX = Math.max(0, Math.min(CONFIG.worldWidth - renderer.viewWidth, renderer.cameraX));
    renderer.cameraY = Math.max(0, Math.min(CONFIG.worldHeight - renderer.viewHeight, renderer.cameraY));
    const shake = trauma * trauma * 14;
    renderer.shakeX = (Math.random() * 2 - 1) * shake;
    renderer.shakeY = (Math.random() * 2 - 1) * shake;
  };

  function drawGround(world, isNight, time) {
    ctx.fillStyle = '#1d2f4d';
    ctx.fillRect(0, 0, renderer.viewWidth, renderer.viewHeight);
    const cx = CONFIG.islandCenterX - renderer.cameraX;
    const cy = CONFIG.islandCenterY - renderer.cameraY;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, CONFIG.islandRadiusX, CONFIG.islandRadiusY, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = isNight ? '#3d4a2e' : DAY_GRASS;
    ctx.fillRect(cx - CONFIG.islandRadiusX, cy - CONFIG.islandRadiusY, CONFIG.islandRadiusX * 2, CONFIG.islandRadiusY * 2);
    // Sand ring near the shore.
    ctx.strokeStyle = isNight ? '#6b6242' : DAY_SAND;
    ctx.lineWidth = 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, CONFIG.islandRadiusX - 20, CONFIG.islandRadiusY - 20, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Scattered grass tufts for texture, seeded positions so they never jump.
    ctx.strokeStyle = isNight ? '#55683a' : '#6b8a3e';
    ctx.lineWidth = 2;
    for (let i = 0; i < 90; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = (i * 0.37) % 0.92;
      const gx = cx + Math.cos(a) * r * CONFIG.islandRadiusX;
      const gy = cy + Math.sin(a) * r * CONFIG.islandRadiusY;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 3, gy - 7);
      ctx.moveTo(gx + 5, gy);
      ctx.lineTo(gx + 8, gy - 6);
      ctx.stroke();
    }
    ctx.restore();
    // Tide line.
    ctx.strokeStyle = isNight ? 'rgba(111, 211, 231, 0.25)' : 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, CONFIG.islandRadiusX + 6, CONFIG.islandRadiusY + 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawNode(node, isNight, time) {
    const x = node.x - renderer.cameraX;
    const y = node.y - renderer.cameraY;
    if (x < -80 || y < -80 || x > renderer.viewWidth + 80 || y > renderer.viewHeight + 80) return;
    const wobble = node.depleted ? 0 : Math.sin(time * 1.4 + node.wobble) * 2;
    if (node.type === 'tree') {
      ctx.fillStyle = isNight ? '#4a3823' : '#6b4a26';
      ctx.fillRect(x - 5, y - 6, 10, 26);
      ctx.fillStyle = node.depleted ? (isNight ? '#2e4423' : '#5c7a3a') : (isNight ? '#3f5a2e' : '#4e7a33');
      ctx.beginPath();
      ctx.arc(x, y - 22 + wobble, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isNight ? '#4a6a36' : '#5d8a3e';
      ctx.beginPath();
      ctx.arc(x - 12, y - 12 + wobble, 14, 0, Math.PI * 2);
      ctx.arc(x + 12, y - 12 + wobble, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.type === 'rock') {
      ctx.fillStyle = isNight ? '#4c4a55' : '#8d8a94';
      ctx.beginPath();
      ctx.moveTo(x - 22, y + 10);
      ctx.lineTo(x - 14, y - 14);
      ctx.lineTo(x + 8, y - 18);
      ctx.lineTo(x + 22, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = isNight ? '#5d5a68' : '#a5a2ad';
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 8);
      ctx.lineTo(x + 4, y - 14);
      ctx.lineTo(x + 14, y - 2);
      ctx.closePath();
      ctx.fill();
    } else if (node.type === 'bush') {
      ctx.fillStyle = node.depleted ? (isNight ? '#3a3f2a' : '#6f7f45') : (isNight ? '#4a5a34' : '#7a8f3e');
      for (const [dx, dy, r] of [[-10, 0, 12], [8, -2, 13], [0, -10, 12]]) {
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!node.depleted) {
        ctx.fillStyle = '#c94f5e';
        for (const [dx, dy] of [[-12, -6], [4, -12], [12, 2]]) {
          ctx.beginPath();
          ctx.arc(x + dx, y + dy, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      ctx.strokeStyle = isNight ? '#7a8a4a' : '#a8b45a';
      ctx.lineWidth = 2.5;
      for (const dx of [-12, -4, 5, 12]) {
        ctx.beginPath();
        ctx.moveTo(x + dx, y + 8);
        ctx.quadraticCurveTo(x + dx + 2, y - 8, x + dx + 6, y - 14 + wobble);
        ctx.stroke();
      }
    }
    if (node.depleted) {
      ctx.fillStyle = 'rgba(247, 243, 232, 0.55)';
      ctx.font = '11px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('regrows at dawn', x, y + 30);
    }
  }

  function drawCampfire(fire, time) {
    const x = fire.x - renderer.cameraX;
    const y = fire.y - renderer.cameraY;
    ctx.fillStyle = '#5a4632';
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3d2f22';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 8);
    ctx.lineTo(x + 14, y + 8);
    ctx.moveTo(x + 14, y - 8);
    ctx.lineTo(x - 14, y + 8);
    ctx.stroke();
    const flick = Math.sin(time * 9 + fire.x) * 3 + Math.sin(time * 13) * 2;
    ctx.fillStyle = '#e86a1f';
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 4);
    ctx.quadraticCurveTo(x - 12, y - 26 - flick, x, y - 34 - flick);
    ctx.quadraticCurveTo(x + 12, y - 26 - flick, x + 10, y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 4);
    ctx.quadraticCurveTo(x - 7, y - 18 - flick, x, y - 24 - flick);
    ctx.quadraticCurveTo(x + 7, y - 18 - flick, x + 6, y - 4);
    ctx.closePath();
    ctx.fill();
  }

  function drawSpikes(spike) {
    const x = spike.x - renderer.cameraX;
    const y = spike.y - renderer.cameraY;
    ctx.strokeStyle = '#8a6b42';
    ctx.lineWidth = 4;
    for (const [dx, dy, h] of [[-12, 6, 22], [0, -8, 28], [12, 6, 22], [-4, 10, 18], [6, 12, 16]]) {
      ctx.beginPath();
      ctx.moveTo(x + dx - 5, y + dy + 8);
      ctx.lineTo(x + dx, y + dy - h);
      ctx.lineTo(x + dx + 5, y + dy + 8);
      ctx.closePath();
      ctx.stroke();
    }
  }

  function drawPlayer(player, time, isNight) {
    const x = player.x - renderer.cameraX;
    const y = player.y - renderer.cameraY;
    const bob = player.moving ? Math.sin(player.bobPhase) * 2 : Math.sin(time * 2) * 1;
    const hurtFlash = player.hurtTimer > 0.6;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 16, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = hurtFlash ? '#c94f5e' : '#3e5a78';
    ctx.beginPath();
    ctx.moveTo(-12, 14);
    ctx.quadraticCurveTo(-14, -6, -6, -10);
    ctx.lineTo(6, -10);
    ctx.quadraticCurveTo(14, -6, 12, 14);
    ctx.closePath();
    ctx.fill();
    // Head + hood.
    ctx.fillStyle = '#e8c9a0';
    ctx.beginPath();
    ctx.arc(0, -16, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c4a66';
    ctx.beginPath();
    ctx.arc(0, -18, 10, Math.PI, 0);
    ctx.fill();
    // Lantern arm: the lantern swings toward the facing direction.
    const lx = Math.cos(player.facing) * 20;
    const ly = Math.sin(player.facing) * 12 - 2;
    ctx.strokeStyle = '#2c4a66';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    ctx.fillStyle = '#2b2118';
    ctx.fillRect(lx - 5, ly - 6, 10, 12);
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Axe swing arc.
    if (player.swingTimer > 0) {
      const progress = 1 - player.swingTimer / CONFIG.swingCooldown;
      const angle = player.swingAngle - 0.9 + progress * 1.8;
      ctx.strokeStyle = 'rgba(247, 243, 232, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 34, angle - 0.35, angle + 0.35);
      ctx.stroke();
      const hx = Math.cos(angle) * 34;
      const hy = Math.sin(angle) * 34;
      ctx.fillStyle = '#9aa0a8';
      ctx.beginPath();
      ctx.arc(hx, hy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWisp(wisp, time) {
    const x = wisp.x - renderer.cameraX;
    const y = wisp.y - renderer.cameraY;
    const pulse = 0.5 + Math.sin(time * 5 + wisp.pulsePhase) * 0.5;
    if (wisp.kind === 'charger' && wisp.state === 'windup') {
      ctx.strokeStyle = '#e5484d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 34 + pulse * 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    const aura = wisp.kind === 'charger' ? WISP_CYAN : WISP_VIOLET;
    ctx.globalAlpha = 0.35 + pulse * 0.25;
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, 26 + pulse * 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#241f2a';
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x - 5, y - 2, 2.5, 0, Math.PI * 2);
    ctx.arc(x + 5, y - 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Wisp tail.
    ctx.strokeStyle = aura;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y + 10);
    ctx.quadraticCurveTo(x + Math.sin(time * 4 + wisp.pulsePhase) * 8, y + 26, x, y + 34);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  renderer.render = function render(state, time) {
    const { world, player, wisps, particles, floats, isNight, flareActive, lanternRadius } = state;
    ctx.clearRect(0, 0, renderer.viewWidth, renderer.viewHeight);
    ctx.save();
    ctx.translate(renderer.shakeX, renderer.shakeY);
    drawGround(world, isNight, time);
    for (const spike of world.spikes) drawSpikes(spike);
    for (const node of world.nodes) drawNode(node, isNight, time);
    for (const fire of world.campfires) drawCampfire(fire, time);
    for (const wisp of wisps) drawWisp(wisp, time);
    drawPlayer(player, time, isNight);
    particles.each((p) => {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - renderer.cameraX, p.y - renderer.cameraY, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    floats.each((f) => {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.color;
      ctx.font = '700 15px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x - renderer.cameraX, f.y - renderer.cameraY);
    });
    ctx.globalAlpha = 1;
    ctx.restore();

    // Night light mask: a flat dark overlay with holes cut where light actually falls.
    // The mask canvas is reused across frames instead of allocated per frame.
    if (isNight) {
      if (!renderer._nightMask) {
        renderer._nightMask = document.createElement('canvas');
      }
      const mask = renderer._nightMask;
      if (mask.width !== renderer.viewWidth || mask.height !== renderer.viewHeight) {
        mask.width = renderer.viewWidth;
        mask.height = renderer.viewHeight;
      }
      const mctx = mask.getContext('2d');
      mctx.globalCompositeOperation = 'source-over';
      mctx.clearRect(0, 0, renderer.viewWidth, renderer.viewHeight);
      mctx.fillStyle = NIGHT_OVERLAY;
      mctx.fillRect(0, 0, renderer.viewWidth, renderer.viewHeight);
      mctx.globalCompositeOperation = 'destination-out';
      function cutLight(wx, wy, radius, strength) {
        const sx = wx - renderer.cameraX;
        const sy = wy - renderer.cameraY;
        const g = mctx.createRadialGradient(sx, sy, radius * 0.15, sx, sy, radius);
        g.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        mctx.fillStyle = g;
        mctx.beginPath();
        mctx.arc(sx, sy, radius, 0, Math.PI * 2);
        mctx.fill();
      }
      cutLight(player.x, player.y, flareActive ? CONFIG.flareRadius : lanternRadius, 0.96);
      for (const fire of world.campfires) cutLight(fire.x, fire.y, CONFIG.campfireLightRadius, 0.95);
      ctx.drawImage(mask, 0, 0);
    }
  };

  return renderer;
}
