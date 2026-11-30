var LT = window.LT || (window.LT = {});

LT.render = (function () {
  const C = LT.CONFIG;
  let worldCv = null;
  let lightCv = null;
  let miniCv = null;
  let wctx = null;
  let lctx = null;
  let mctx = null;
  let vw = 1280;
  let vh = 720;
  let dpr = 1;

  function init(ids) {
    worldCv = document.getElementById(ids.world);
    lightCv = document.getElementById(ids.light);
    miniCv = document.getElementById(ids.minimap);
    wctx = worldCv.getContext('2d');
    lctx = lightCv.getContext('2d');
    mctx = miniCv.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
  }

  function resize() {
    const rect = worldCv.getBoundingClientRect();
    vw = Math.max(320, Math.floor(rect.width));
    vh = Math.max(240, Math.floor(rect.height));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    [worldCv, lightCv].forEach(function (cv) {
      cv.width = Math.floor(vw * dpr);
      cv.height = Math.floor(vh * dpr);
    });
    miniCv.width = 264;
    miniCv.height = 176;
  }

  function viewSize() {
    return { w: vw, h: vh };
  }

  function cameraFor(G) {
    const p = G.player;
    const view = viewSize();
    const tx = Math.max(0, Math.min(C.world.width - view.w, p.x - view.w / 2));
    const ty = Math.max(0, Math.min(C.world.height - view.h, p.y - view.h / 2));
    G.camera.tx = tx;
    G.camera.ty = ty;
    G.camera.x += (tx - G.camera.x) * 0.12;
    G.camera.y += (ty - G.camera.y) * 0.12;
    G.camera.trauma = Math.max(0, G.camera.trauma - 0.03);
    const sh = G.camera.trauma * G.camera.trauma * 13;
    return {
      x: G.camera.x + (Math.random() * 2 - 1) * sh,
      y: G.camera.y + (Math.random() * 2 - 1) * sh,
    };
  }

  function screenToWorld(G, sx, sy) {
    return { x: sx + G.camera.x, y: sy + G.camera.y };
  }

  function drawGroundShadow(g, x, y, r) {
    g.fillStyle = 'rgba(30, 22, 12, 0.28)';
    g.beginPath();
    g.ellipse(x, y + r * 0.55, r * 0.9, r * 0.32, 0, 0, Math.PI * 2);
    g.fill();
  }

  function drawNode(g, n, t) {
    const sway = Math.sin(t * 1.1 + n.sway) * 2;
    if (n.kind === 'tree') {
      drawGroundShadow(g, n.x, n.y, n.r);
      if (!n.alive) {
        g.fillStyle = '#8a6a42';
        g.beginPath();
        g.ellipse(n.x, n.y, 12, 8, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#b08d5e';
        g.beginPath();
        g.ellipse(n.x, n.y - 2, 9, 6, 0, 0, Math.PI * 2);
        g.fill();
        return;
      }
      g.fillStyle = '#6e4a26';
      g.fillRect(n.x - 4, n.y - 16, 8, 22);
      g.fillStyle = '#4e7a3a';
      g.beginPath();
      g.arc(n.x + sway, n.y - 30, 20, 0, Math.PI * 2);
      g.arc(n.x - 12 + sway, n.y - 18, 13, 0, Math.PI * 2);
      g.arc(n.x + 12 + sway, n.y - 18, 13, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#5d8a44';
      g.beginPath();
      g.arc(n.x - 4 + sway, n.y - 34, 11, 0, Math.PI * 2);
      g.fill();
      return;
    }
    if (n.kind === 'rock') {
      drawGroundShadow(g, n.x, n.y, n.r);
      if (!n.alive) {
        g.fillStyle = '#7d7d74';
        g.beginPath();
        g.ellipse(n.x, n.y, 16, 7, 0, 0, Math.PI * 2);
        g.fill();
        return;
      }
      const v = n.variant;
      g.fillStyle = '#8d8d84';
      g.beginPath();
      g.moveTo(n.x - 18, n.y + 8);
      g.lineTo(n.x - 10 - v * 6, n.y - 14 - v * 6);
      g.lineTo(n.x + 8, n.y - 18);
      g.lineTo(n.x + 18, n.y + 2);
      g.lineTo(n.x + 10, n.y + 10);
      g.closePath();
      g.fill();
      g.fillStyle = '#a8a8a0';
      g.beginPath();
      g.moveTo(n.x - 10 - v * 6, n.y - 14 - v * 6);
      g.lineTo(n.x + 8, n.y - 18);
      g.lineTo(n.x + 2, n.y - 4);
      g.closePath();
      g.fill();
      return;
    }
    if (n.kind === 'bush') {
      drawGroundShadow(g, n.x, n.y, n.r);
      if (!n.alive) {
        g.strokeStyle = '#7a5a34';
        g.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          g.beginPath();
          g.moveTo(n.x - 8 + i * 5, n.y + 4);
          g.lineTo(n.x - 10 + i * 6, n.y - 10 - (i % 2) * 4);
          g.stroke();
        }
        return;
      }
      g.fillStyle = '#3f6b2e';
      g.beginPath();
      g.arc(n.x - 8, n.y - 4, 10, 0, Math.PI * 2);
      g.arc(n.x + 8, n.y - 4, 10, 0, Math.PI * 2);
      g.arc(n.x, n.y - 12, 12, 0, Math.PI * 2);
      g.fill();
      const berries = Math.ceil((n.hp / n.maxHp) * 5);
      g.fillStyle = '#c2404f';
      for (let i = 0; i < berries; i++) {
        const bx = n.x - 10 + i * 5 + (i % 2) * 3;
        const by = n.y - 14 + (i % 3) * 5;
        g.beginPath();
        g.arc(bx, by, 2.6, 0, Math.PI * 2);
        g.fill();
      }
      return;
    }
    const sw = Math.sin(t * 1.6 + n.sway) * 3;
    g.strokeStyle = n.alive ? '#6d8a45' : '#a89a6a';
    g.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      const bx = n.x + i * 5;
      const h = n.alive ? 16 : 7;
      g.beginPath();
      g.moveTo(bx, n.y + 2);
      g.quadraticCurveTo(bx + sw * 0.4, n.y - h * 0.6, bx + sw, n.y - h);
      g.stroke();
    }
  }

  function drawBuild(g, b, t) {
    if (b.kind === 'campfire') {
      drawGroundShadow(g, b.x, b.y, 26);
      g.fillStyle = '#8d8d84';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        g.beginPath();
        g.arc(b.x + Math.cos(a) * 20, b.y + Math.sin(a) * 12, 4.5, 0, Math.PI * 2);
        g.fill();
      }
      g.strokeStyle = '#6e4a26';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(b.x - 12, b.y - 4);
      g.lineTo(b.x + 12, b.y + 4);
      g.moveTo(b.x + 12, b.y - 4);
      g.lineTo(b.x - 12, b.y + 4);
      g.stroke();
      const fl = Math.sin(t * 9 + b.flicker) * 2.5 + Math.sin(t * 13 + b.flicker * 2) * 1.5;
      g.fillStyle = 'rgba(245, 166, 35, 0.85)';
      g.beginPath();
      g.ellipse(b.x, b.y - 8 + fl * 0.3, 9, 13 + fl, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#e8862e';
      g.beginPath();
      g.ellipse(b.x, b.y - 6, 6, 9 + fl * 0.7, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffd97a';
      g.beginPath();
      g.ellipse(b.x, b.y - 4, 3.4, 5.5 + fl * 0.5, 0, 0, Math.PI * 2);
      g.fill();
      return;
    }
    drawGroundShadow(g, b.x, b.y, 24);
    g.fillStyle = '#9a7a4a';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      const sx = b.x + Math.cos(a) * 14;
      const sy = b.y + Math.sin(a) * 9;
      g.beginPath();
      g.moveTo(sx - 5, sy + 8);
      g.lineTo(sx, sy - 14);
      g.lineTo(sx + 5, sy + 8);
      g.closePath();
      g.fill();
    }
    g.fillStyle = '#6e4a26';
    g.beginPath();
    g.arc(b.x, b.y, 5, 0, Math.PI * 2);
    g.fill();
  }

  function drawWisp(g, w, t) {
    const pulse = 1 + Math.sin(t * 5 + w.x * 0.01) * 0.08;
    const glowR = 34 * pulse;
    const grad = g.createRadialGradient(w.x, w.y, 2, w.x, w.y, glowR);
    grad.addColorStop(0, 'rgba(139, 127, 240, 0.55)');
    grad.addColorStop(1, 'rgba(139, 127, 240, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(w.x, w.y, glowR, 0, Math.PI * 2);
    g.fill();
    if (w.state === 'windup') {
      const k = w.t / C.wisp.windupSeconds;
      g.strokeStyle = 'rgba(229, 72, 77, ' + (0.4 + 0.6 * k) + ')';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(w.x, w.y, 26 + (1 - k) * 26, 0, Math.PI * 2);
      g.stroke();
    }
    const bob = Math.sin(t * 3 + w.y * 0.02) * 3;
    const by = w.y + bob;
    g.fillStyle = '#2a2340';
    g.beginPath();
    g.moveTo(w.x, by - 18);
    g.bezierCurveTo(w.x + 12, by - 10, w.x + 11, by + 8, w.x, by + 14);
    g.bezierCurveTo(w.x - 11, by + 8, w.x - 12, by - 10, w.x, by - 18);
    g.fill();
    g.strokeStyle = 'rgba(139, 127, 240, 0.9)';
    g.lineWidth = 1.6;
    g.stroke();
    if (w.mode === 'lurker') {
      g.strokeStyle = 'rgba(139, 127, 240, 0.55)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(w.x, by + 12);
      g.quadraticCurveTo(w.x + 8 + Math.sin(t * 6) * 4, by + 20, w.x - 2, by + 26);
      g.stroke();
    } else {
      g.fillStyle = '#8b7ff0';
      g.beginPath();
      g.moveTo(w.x, by - 24);
      g.lineTo(w.x - 4, by - 14);
      g.lineTo(w.x + 4, by - 14);
      g.closePath();
      g.fill();
    }
    g.fillStyle = '#a5f3fc';
    g.beginPath();
    g.arc(w.x - 4.5, by - 4, 2.4, 0, Math.PI * 2);
    g.arc(w.x + 4.5, by - 4, 2.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.9)';
    g.beginPath();
    g.arc(w.x - 4.5, by - 4.6, 1, 0, Math.PI * 2);
    g.arc(w.x + 4.5, by - 4.6, 1, 0, Math.PI * 2);
    g.fill();
  }

  function drawPlayer(g, p, t) {
    drawGroundShadow(g, p.x, p.y, 14);
    if (p.iframe > 0 && Math.floor(t * 14) % 2 === 0) {
      g.globalAlpha = 0.45;
    }
    const bob = p.moving ? Math.sin(t * 11) * 1.5 : Math.sin(t * 2) * 0.8;
    const by = p.y + bob * 0.4;
    g.fillStyle = '#5a3520';
    g.beginPath();
    g.arc(p.x, by - 2, 13, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e8c39a';
    g.beginPath();
    g.arc(p.x, by - 5, 8.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#5a3520';
    g.beginPath();
    g.arc(p.x, by - 8, 8.5, Math.PI, 0);
    g.fill();
    const lx = p.x + Math.cos(p.dir) * 20;
    const ly = by + Math.sin(p.dir) * 14 - 2;
    g.strokeStyle = '#4a2c18';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(p.x + Math.cos(p.dir) * 10, by);
    g.lineTo(lx, ly);
    g.stroke();
    const lg = g.createRadialGradient(lx, ly, 1, lx, ly, 12);
    lg.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
    lg.addColorStop(1, 'rgba(245, 166, 35, 0)');
    g.fillStyle = lg;
    g.beginPath();
    g.arc(lx, ly, 12, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3a2412';
    g.beginPath();
    g.arc(lx, ly, 3.4, 0, Math.PI * 2);
    g.fill();
    if (p.swingT > 0) {
      const k = 1 - p.swingT / p.swingDur;
      const a0 = p.swingAngle - C.player.swingArc / 2 + k * C.player.swingArc;
      g.strokeStyle = 'rgba(247, 243, 232, ' + (0.85 * (1 - k * 0.6)) + ')';
      g.lineWidth = 4.5;
      g.beginPath();
      g.arc(p.x, by, 44, p.swingAngle - C.player.swingArc / 2, a0);
      g.stroke();
      const hx = p.x + Math.cos(a0) * 44;
      const hy = by + Math.sin(a0) * 44;
      g.strokeStyle = '#6e4a26';
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(p.x, by);
      g.lineTo(hx, hy);
      g.stroke();
      g.fillStyle = '#c9c9c0';
      g.beginPath();
      g.arc(hx, hy, 6, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  function draw(G) {
    const t = G.elapsed;
    const cam = cameraFor(G);
    wctx.setTransform(1, 0, 0, 1, 0, 0);
    wctx.clearRect(0, 0, worldCv.width, worldCv.height);
    wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wctx.save();
    wctx.translate(-cam.x, -cam.y);
    wctx.drawImage(G.world.ground, 0, 0);
    for (let i = 0; i < G.world.stoneCircle.length; i++) {
      const s = G.world.stoneCircle[i];
      wctx.fillStyle = '#7d7d74';
      wctx.beginPath();
      wctx.ellipse(s.x, s.y, 9, 16, 0, 0, Math.PI * 2);
      wctx.fill();
      wctx.fillStyle = '#9a9a92';
      wctx.beginPath();
      wctx.ellipse(s.x - 2, s.y - 4, 5, 10, 0, 0, Math.PI * 2);
      wctx.fill();
    }
    const drawables = [];
    for (let i = 0; i < G.world.nodes.length; i++) drawables.push({ y: G.world.nodes[i].y, kind: 'node', ref: G.world.nodes[i] });
    for (let i = 0; i < G.world.builds.length; i++) drawables.push({ y: G.world.builds[i].y, kind: 'build', ref: G.world.builds[i] });
    for (let i = 0; i < G.embers.length; i++) drawables.push({ y: G.embers[i].y, kind: 'ember', ref: G.embers[i] });
    for (let i = 0; i < G.wisps.length; i++) drawables.push({ y: G.wisps[i].y, kind: 'wisp', ref: G.wisps[i] });
    drawables.push({ y: G.player.y, kind: 'player', ref: G.player });
    drawables.sort(function (a, b) { return a.y - b.y; });
    for (let i = 0; i < drawables.length; i++) {
      const d = drawables[i];
      if (d.kind === 'node') drawNode(wctx, d.ref, t);
      else if (d.kind === 'build') drawBuild(wctx, d.ref, t);
      else if (d.kind === 'wisp') drawWisp(wctx, d.ref, t);
      else if (d.kind === 'player') drawPlayer(wctx, d.ref, t);
      else {
        const e = d.ref;
        const bobY = Math.sin(t * 4 + e.t * 3) * 3;
        const grad = wctx.createRadialGradient(e.x, e.y + bobY, 1, e.x, e.y + bobY, 12);
        grad.addColorStop(0, 'rgba(139, 127, 240, 0.9)');
        grad.addColorStop(1, 'rgba(139, 127, 240, 0)');
        wctx.fillStyle = grad;
        wctx.beginPath();
        wctx.arc(e.x, e.y + bobY, 12, 0, Math.PI * 2);
        wctx.fill();
        wctx.fillStyle = '#c9b8ff';
        wctx.save();
        wctx.translate(e.x, e.y + bobY);
        wctx.rotate(Math.PI / 4);
        wctx.fillRect(-4, -4, 8, 8);
        wctx.restore();
      }
    }
    for (let i = 0; i < G.particles.length; i++) {
      const p = G.particles[i];
      wctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      wctx.fillStyle = p.color;
      wctx.beginPath();
      wctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      wctx.fill();
    }
    wctx.globalAlpha = 1;
    for (let i = 0; i < G.flares.length; i++) {
      const f = G.flares[i];
      const remain = 1 - f.t / f.dur;
      const fr = C.flare.lightRadius * (0.35 + 0.65 * remain);
      const grad = wctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, fr);
      grad.addColorStop(0, 'rgba(255, 214, 120, ' + (0.85 * remain + 0.1) + ')');
      grad.addColorStop(0.45, 'rgba(245, 166, 35, ' + (0.4 * remain) + ')');
      grad.addColorStop(1, 'rgba(139, 127, 240, 0)');
      wctx.fillStyle = grad;
      wctx.beginPath();
      wctx.arc(f.x, f.y, fr, 0, Math.PI * 2);
      wctx.fill();
      wctx.fillStyle = '#fff3c9';
      wctx.beginPath();
      wctx.arc(f.x, f.y - 4, 6 + Math.sin(t * 12) * 1.5, 0, Math.PI * 2);
      wctx.fill();
    }
    if (G.buildChannel) {
      const ch = G.buildChannel;
      const k = ch.t / ch.dur;
      wctx.strokeStyle = 'rgba(247, 243, 232, 0.9)';
      wctx.lineWidth = 4;
      wctx.beginPath();
      wctx.arc(ch.x, ch.y - 30, 16, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
      wctx.stroke();
      wctx.fillStyle = '#f7f3e8';
      wctx.font = 'bold 12px sans-serif';
      wctx.textAlign = 'center';
      wctx.fillText('Building…', ch.x, ch.y - 52);
    }
    if (G.placing) {
      const wp = screenToWorld(G, LT.input.mouse.x, LT.input.mouse.y);
      const valid = G.placingValid;
      wctx.strokeStyle = valid ? 'rgba(125, 160, 92, 0.95)' : 'rgba(229, 72, 77, 0.95)';
      wctx.fillStyle = valid ? 'rgba(125, 160, 92, 0.18)' : 'rgba(229, 72, 77, 0.18)';
      wctx.lineWidth = 2;
      wctx.beginPath();
      wctx.arc(wp.x, wp.y, 26, 0, Math.PI * 2);
      wctx.fill();
      wctx.stroke();
    }
    wctx.font = 'bold 13px sans-serif';
    wctx.textAlign = 'center';
    for (let i = 0; i < G.floats.length; i++) {
      const f = G.floats[i];
      wctx.globalAlpha = Math.max(0, Math.min(1, f.life / f.maxLife));
      wctx.strokeStyle = 'rgba(20, 16, 24, 0.8)';
      wctx.lineWidth = 3;
      wctx.strokeText(f.text, f.x, f.y);
      wctx.fillStyle = f.color;
      wctx.fillText(f.text, f.x, f.y);
    }
    wctx.globalAlpha = 1;
    wctx.restore();
    const phase = LT.world.phaseAt(G.t);
    if (phase === 'dusk') {
      wctx.fillStyle = 'rgba(245, 120, 60, 0.07)';
      wctx.fillRect(0, 0, vw, vh);
    } else if (phase === 'dawn') {
      wctx.fillStyle = 'rgba(255, 190, 110, 0.06)';
      wctx.fillRect(0, 0, vw, vh);
    }
    drawLight(G, cam);
    drawMinimap(G);
  }

  function punchHole(g, x, y, r, alpha) {
    const grad = g.createRadialGradient(x, y, 4, x, y, r);
    grad.addColorStop(0, 'rgba(0, 0, 0, ' + alpha + ')');
    grad.addColorStop(0.7, 'rgba(0, 0, 0, ' + alpha * 0.55 + ')');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  function drawLight(G, cam) {
    const dark = LT.world.darkness(G.t);
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, lightCv.width, lightCv.height);
    if (dark <= 0.001) return;
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lctx.fillStyle = 'rgba(8, 10, 26, ' + dark + ')';
    lctx.fillRect(0, 0, vw, vh);
    lctx.globalCompositeOperation = 'destination-out';
    const p = G.player;
    const lightR = G.inv.torch > 0 ? C.builds.torch.lightRadius : C.player.lightRadius;
    punchHole(lctx, p.x - cam.x, p.y - cam.y, lightR, 1);
    for (let i = 0; i < G.world.builds.length; i++) {
      const b = G.world.builds[i];
      if (b.kind !== 'campfire') continue;
      const fl = Math.sin(G.elapsed * 9 + b.flicker) * 8;
      punchHole(lctx, b.x - cam.x, b.y - cam.y, C.builds.campfire.lightRadius + fl, 1);
    }
    for (let i = 0; i < G.wisps.length; i++) {
      const w = G.wisps[i];
      punchHole(lctx, w.x - cam.x, w.y - cam.y, 30, 0.6);
    }
    for (let i = 0; i < G.embers.length; i++) {
      const e = G.embers[i];
      punchHole(lctx, e.x - cam.x, e.y - cam.y, 20, 0.55);
    }
    for (let i = 0; i < G.flares.length; i++) {
      const f = G.flares[i];
      const remain = 1 - f.t / f.dur;
      const fl = Math.sin(G.elapsed * 11 + f.t * 3) * 12;
      punchHole(lctx, f.x - cam.x, f.y - cam.y, C.flare.lightRadius * (0.35 + 0.65 * remain) + fl, 1);
    }
    lctx.globalCompositeOperation = 'source-over';
  }

  function drawMinimap(G) {
    const mw = 132;
    const mh = 88;
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.clearRect(0, 0, miniCv.width, miniCv.height);
    mctx.setTransform(2, 0, 0, 2, 0, 0);
    mctx.drawImage(G.world.ground, 0, 0, mw, mh);
    const sx = mw / C.world.width;
    const sy = mh / C.world.height;
    for (let i = 0; i < G.world.builds.length; i++) {
      const b = G.world.builds[i];
      mctx.fillStyle = b.kind === 'campfire' ? '#f5a623' : '#a9713f';
      mctx.beginPath();
      mctx.arc(b.x * sx, b.y * sy, 3, 0, Math.PI * 2);
      mctx.fill();
    }
    for (let i = 0; i < G.wisps.length; i++) {
      const w = G.wisps[i];
      mctx.fillStyle = '#8b7ff0';
      mctx.beginPath();
      mctx.arc(w.x * sx, w.y * sy, 2.4, 0, Math.PI * 2);
      mctx.fill();
    }
    mctx.fillStyle = '#f7f3e8';
    mctx.strokeStyle = '#141018';
    mctx.lineWidth = 1;
    mctx.beginPath();
    mctx.arc(G.player.x * sx, G.player.y * sy, 3.2, 0, Math.PI * 2);
    mctx.fill();
    mctx.stroke();
    const view = viewSize();
    mctx.strokeStyle = 'rgba(247, 243, 232, 0.75)';
    mctx.lineWidth = 1;
    mctx.strokeRect(G.camera.x * sx, G.camera.y * sy, view.w * sx, view.h * sy);
  }

  return {
    init: init,
    resize: resize,
    viewSize: viewSize,
    draw: draw,
    screenToWorld: screenToWorld,
  };
})();
