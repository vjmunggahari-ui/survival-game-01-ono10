var LT = window.LT || (window.LT = {});

LT.world = (function () {
  const C = LT.CONFIG;
  const CX = C.world.width / 2;
  const CY = C.world.height / 2;
  const RX = 1150;
  const RY = 750;

  function phaseAt(t) {
    if (t < C.phases.dawnEnd) return 'dawn';
    if (t < C.phases.dayEnd) return 'day';
    if (t < C.phases.duskEnd) return 'dusk';
    return 'night';
  }

  function isNight(t) {
    return t >= C.phases.dayEnd;
  }

  function clockString(day, t) {
    const hours = C.dayStartHour + (t / C.cycleSeconds) * 24;
    const h = Math.floor(hours) % 24;
    const m = Math.floor((hours - Math.floor(hours)) * 60);
    const hh = String(h).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    return 'Day ' + day + '  ' + hh + ':' + mm;
  }

  function darkness(t) {
    const p = phaseAt(t);
    if (p === 'day') return 0;
    if (p === 'dawn') return 0.45 * (1 - t / C.phases.dawnEnd);
    if (p === 'dusk') {
      const k = (t - C.phases.dayEnd) / (C.phases.duskEnd - C.phases.dayEnd);
      return 0.18 + 0.37 * k;
    }
    return 0.62;
  }

  function isLand(x, y) {
    const dx = (x - CX) / RX;
    const dy = (y - CY) / RY;
    return dx * dx + dy * dy <= 1;
  }

  function randomLandPoint(rng) {
    for (let tries = 0; tries < 60; tries++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * 0.94;
      const x = CX + Math.cos(a) * RX * r;
      const y = CY + Math.sin(a) * RY * r;
      if (isLand(x, y)) return { x: x, y: y };
    }
    return { x: CX, y: CY };
  }

  function buildGround(seed) {
    const rng = LT.mulberry32(seed ^ 0x9e3779b9);
    const cv = document.createElement('canvas');
    cv.width = C.world.width;
    cv.height = C.world.height;
    const g = cv.getContext('2d');
    g.fillStyle = '#2f6d72';
    g.fillRect(0, 0, cv.width, cv.height);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = rng() < 0.5 ? 'rgba(38, 94, 100, 0.5)' : 'rgba(72, 138, 140, 0.45)';
      g.beginPath();
      g.ellipse(rng() * cv.width, rng() * cv.height, 60 + rng() * 160, 40 + rng() * 100, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    g.beginPath();
    g.ellipse(CX, CY, RX, RY, 0, 0, Math.PI * 2);
    g.fillStyle = '#e8d9a8';
    g.fill();
    g.save();
    g.beginPath();
    g.ellipse(CX, CY, RX, RY, 0, 0, Math.PI * 2);
    g.clip();
    for (let i = 0; i < 46; i++) {
      const p = randomLandPoint(rng);
      g.fillStyle = rng() < 0.5 ? 'rgba(125, 160, 92, 0.55)' : 'rgba(143, 174, 107, 0.5)';
      g.beginPath();
      g.ellipse(p.x, p.y, 90 + rng() * 220, 60 + rng() * 140, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 900; i++) {
      const p = randomLandPoint(rng);
      g.fillStyle = rng() < 0.5 ? 'rgba(120, 96, 52, 0.25)' : 'rgba(255, 244, 200, 0.28)';
      g.fillRect(p.x, p.y, 2 + rng() * 3, 2 + rng() * 3);
    }
    g.beginPath();
    g.ellipse(CX, CY, 150, 110, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(120, 96, 52, 0.22)';
    g.fill();
    g.restore();
    g.beginPath();
    g.ellipse(CX, CY, RX, RY, 0, 0, Math.PI * 2);
    g.lineWidth = 26;
    g.strokeStyle = 'rgba(242, 230, 189, 0.85)';
    g.stroke();
    g.beginPath();
    g.ellipse(CX, CY, RX + 14, RY + 14, 0, 0, Math.PI * 2);
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    g.stroke();
    return cv;
  }

  function build(seed) {
    const rng = LT.mulberry32(seed);
    const nodes = [];
    let id = 0;
    const kinds = [
      ['tree', 26, 20],
      ['rock', 16, 22],
      ['bush', 14, 18],
      ['grass', 20, 14],
    ];
    const placed = [];
    kinds.forEach(function (entry) {
      const kind = entry[0];
      const count = entry[1];
      const r = entry[2];
      for (let i = 0; i < count; i++) {
        let p = null;
        for (let tries = 0; tries < 40; tries++) {
          const cand = randomLandPoint(rng);
          const farFromSpawn = LT.dist2(cand.x, cand.y, CX, CY) > 150 * 150;
          const farFromOthers = placed.every(function (q) { return LT.dist2(cand.x, cand.y, q.x, q.y) > 85 * 85; });
          if (farFromSpawn && farFromOthers) {
            p = cand;
            break;
          }
        }
        if (!p) p = randomLandPoint(rng);
        placed.push(p);
        nodes.push({ id: id++, kind: kind, x: p.x, y: p.y, r: r, hp: C.gather.hitsPerNode, maxHp: C.gather.hitsPerNode, alive: true, variant: rng(), sway: rng() * Math.PI * 2 });
      }
    });
    const stoneCircle = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      stoneCircle.push({ x: CX + Math.cos(a) * 120, y: CY + Math.sin(a) * 82, r: 16, variant: rng() });
    }
    return {
      seed: seed,
      nodes: nodes,
      builds: [],
      stoneCircle: stoneCircle,
      ground: buildGround(seed),
      spawn: { x: CX, y: CY + 190 },
    };
  }

  function nodeAt(world, x, y, maxDist) {
    let best = null;
    let bestD = maxDist * maxDist;
    for (let i = 0; i < world.nodes.length; i++) {
      const n = world.nodes[i];
      if (!n.alive) continue;
      const d = LT.dist2(x, y, n.x, n.y);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  function nearestBuild(world, x, y, maxDist) {
    let best = null;
    let bestD = maxDist * maxDist;
    for (let i = 0; i < world.builds.length; i++) {
      const b = world.builds[i];
      const d = LT.dist2(x, y, b.x, b.y);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  function campfireNear(world, x, y, radius) {
    for (let i = 0; i < world.builds.length; i++) {
      const b = world.builds[i];
      if (b.kind !== 'campfire') continue;
      if (LT.dist2(x, y, b.x, b.y) < radius * radius) return b;
    }
    return null;
  }

  function resetNodesAtDawn(world) {
    for (let i = 0; i < world.nodes.length; i++) {
      const n = world.nodes[i];
      n.hp = n.maxHp;
      n.alive = true;
    }
  }

  return {
    build: build,
    phaseAt: phaseAt,
    isNight: isNight,
    clockString: clockString,
    darkness: darkness,
    isLand: isLand,
    nodeAt: nodeAt,
    nearestBuild: nearestBuild,
    campfireNear: campfireNear,
    resetNodesAtDawn: resetNodesAtDawn,
    center: { x: CX, y: CY },
  };
})();
