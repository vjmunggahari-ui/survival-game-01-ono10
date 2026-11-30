// Lantern Tide — end-to-end playtest (Playwright).
//
// Plays the game for real: starts, gathers wood/stone/berries, builds a
// campfire, eats a berry, survives a night with a scripted wisp encounter,
// and reaches dawn of Day 2 alive. Reports seed, gathered, built, survived.
//
// Usage: node tools/sim.mjs [--seed 20261201]
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(HERE);
const GAME_DIR = join(ROOT, 'game');
const SEED = parseInt(process.argv.find((a) => a.startsWith('--seed='))?.split('=')[1] || '20261201', 10);
const WIN = process.argv.includes('--win');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

function serve() {
  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        let path = decodeURIComponent(url.pathname);
        if (path === '/') path = '/index.html';
        const data = await readFile(join(GAME_DIR, path));
        res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end('not found');
      }
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const server = await serve();
  const port = server.address().port;
  const browser = await chromium.launch();
  const errors = [];
  const log = [];
  let result = { seed: SEED, ok: false };
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(`http://127.0.0.1:${port}/index.html?seed=${SEED}&muted=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__LT && window.__LT.G, null, { timeout: 10000 });
    await page.click('#start-btn');
    await sleep(500);

    const state = () => page.evaluate(() => {
      const G = window.__LT.G;
      return {
        day: G.day, t: Math.round(G.t * 10) / 10, phase: G.phase, state: G.state,
        hp: Math.round(G.player.hp), hunger: Math.round(G.player.hunger),
        inv: { ...G.inv }, score: G.score, wisps: G.wisps.length,
        builds: G.world.builds.map((b) => b.kind), gathered: G.gathered, kills: G.kills,
        px: Math.round(G.player.x), py: Math.round(G.player.y),
      };
    });

    const nearestNode = () => page.evaluate(() => {
      const G = window.__LT.G;
      let best = null;
      let bestD = Infinity;
      for (const n of G.world.nodes) {
        if (!n.alive) continue;
        const d = (n.x - G.player.x) ** 2 + (n.y - G.player.y) ** 2;
        if (d < bestD) { bestD = d; best = { kind: n.kind, x: n.x, y: n.y, d: Math.sqrt(bestD) }; }
      }
      return best;
    });

    const moveToward = async (tx, ty) => {
      const p = await page.evaluate(() => ({ x: window.__LT.G.player.x, y: window.__LT.G.player.y }));
      const dx = tx - p.x;
      const dy = ty - p.y;
      const keys = [];
      if (Math.abs(dx) > 12) keys.push(dx > 0 ? 'd' : 'a');
      if (Math.abs(dy) > 12) keys.push(dy > 0 ? 's' : 'w');
      for (const k of keys) await page.keyboard.down(k);
      await sleep(280);
      for (const k of keys) await page.keyboard.up(k);
      const p2 = await page.evaluate(() => ({ x: window.__LT.G.player.x, y: window.__LT.G.player.y }));
      return Math.hypot(p2.x - p.x, p2.y - p.y);
    };

    // Phase 1 — gather: wood >= 6, stone >= 3, berry >= 2.
    let stuck = 0;
    for (let i = 0; i < 90; i++) {
      const s = await state();
      if (s.inv.wood >= 6 && s.inv.stone >= 3 && s.inv.berry >= 2) break;
      const need = s.inv.wood < 6 ? 'tree' : s.inv.stone < 3 ? 'rock' : 'bush';
      const node = await page.evaluate((kind) => {
        const G = window.__LT.G;
        let best = null;
        let bestD = Infinity;
        for (const n of G.world.nodes) {
          if (!n.alive || n.kind !== kind) continue;
          const d = (n.x - G.player.x) ** 2 + (n.y - G.player.y) ** 2;
          if (d < bestD) { bestD = d; best = { x: n.x, y: n.y, d: Math.sqrt(bestD) }; }
        }
        return best;
      }, need);
      if (!node) { log.push('no ' + need + ' node left'); break; }
      if (node.d > 46) {
        const moved = await moveToward(node.x, node.y);
        if (moved < 4) {
          stuck++;
          if (stuck >= 2) {
            // Sidestep perpendicular to get unstuck.
            await page.keyboard.down('a');
            await sleep(350);
            await page.keyboard.up('a');
            stuck = 0;
          }
        } else stuck = 0;
      } else {
        await page.keyboard.press('e');
        await sleep(550);
      }
    }
    const afterGather = await state();
    log.push('after gather: ' + JSON.stringify(afterGather.inv) + ' score=' + afterGather.score + ' gathered=' + afterGather.gathered);
    result.gathered = afterGather.gathered;
    result.inv = afterGather.inv;

    // Phase 2 — build a campfire on clear ground near the player.
    const placed = await page.evaluate(() => {
      const G = window.__LT.G;
      const offs = [[70, 0], [-70, 0], [0, 70], [0, -70], [90, 60], [-90, -60], [110, 0], [0, 110]];
      for (const [dx, dy] of offs) {
        const x = G.player.x + dx;
        const y = G.player.y + dy;
        if (!LT.world.isLand(x, y)) continue;
        if (LT.world.nearestBuild(G.world, x, y, 70)) continue;
        if (LT.world.nodeAt(G.world, x, y, 60)) continue;
        return { x, y };
      }
      return null;
    });
    if (!placed) throw new Error('no clear ground for a campfire');
    await page.keyboard.press('b');
    await sleep(300);
    await page.click('.recipe[data-kind="campfire"]');
    await sleep(200);
    const screen = await page.evaluate((pt) => {
      const G = window.__LT.G;
      return { x: pt.x - G.camera.x, y: pt.y - G.camera.y };
    }, placed);
    await page.mouse.click(screen.x, screen.y);
    await sleep(1200);
    const afterBuild = await state();
    result.built = afterBuild.builds;
    log.push('after build: builds=' + JSON.stringify(afterBuild.builds) + ' inv=' + JSON.stringify(afterBuild.inv));
    if (!afterBuild.builds.includes('campfire')) throw new Error('campfire was not built');

    // Phase 2b — eat a berry.
    if (afterBuild.inv.berry > 0) {
      const before = afterBuild.hunger;
      await page.keyboard.press('q');
      await sleep(300);
      const s2 = await state();
      result.ateBerry = s2.hunger > before;
      log.push('ate berry: hunger ' + before + ' -> ' + s2.hunger);
    }

    // Phase 3 — night with a scripted wisp encounter, then dawn.
    await page.evaluate(() => { window.__LT.G.t = 68; });
    await sleep(9000); // dusk -> night, natural spawn at nightfall
    const nightState = await state();
    log.push('night: phase=' + nightState.phase + ' wisps=' + nightState.wisps + ' hp=' + nightState.hp);
    result.naturalWisps = nightState.wisps;
    // Scripted encounter: a charger right next to the player, by the fire.
    await page.evaluate(() => {
      const G = window.__LT.G;
      G.wisps.push({
        x: G.player.x + 130, y: G.player.y - 40, hp: 2, mode: 'charger',
        state: 'windup', t: 0, angle: 0, orbitAngle: 0, dartT: 0,
        lungeX: G.player.x, lungeY: G.player.y, attackCd: 0, flash: 0.5,
      });
    });
    await sleep(6000);
    const midNight = await state();
    log.push('mid-night: hp=' + midNight.hp + ' wisps=' + midNight.wisps + ' kills=' + midNight.kills + ' state=' + midNight.state);
    result.encounterHp = midNight.hp;
    // Deterministic axe test: move the player away from the fire, put a
    // charger in swing range, and click it until it dies. The fire is 600px
    // away (repel radius 205), so a kill here can only be the axe.
    const axe = await page.evaluate(() => {
      const G = window.__LT.G;
      G.player.x = 600;
      G.player.y = 400;
      G.wisps.push({
        x: 640, y: 400, hp: 2, mode: 'charger', test: true,
        state: 'windup', t: 0, angle: 0, orbitAngle: 0, dartT: 0,
        lungeX: 600, lungeY: 400, attackCd: 0, flash: 0.5,
      });
      return { before: G.kills };
    });
    for (let i = 0; i < 3; i++) {
      const w = await page.evaluate(() => {
        const G = window.__LT.G;
        const t = G.wisps.find((x) => x.test);
        if (!t) return null;
        return { x: t.x - G.camera.x, y: t.y - G.camera.y };
      });
      if (!w) break;
      await page.mouse.click(Math.max(10, Math.min(1270, w.x)), Math.max(10, Math.min(710, w.y)));
      await sleep(650);
    }
    const axeAfter = await page.evaluate(() => window.__LT.G.kills);
    result.axeKill = axeAfter > axe.before;
    log.push('axe test: kills ' + axe.before + ' -> ' + axeAfter);
    if (!result.axeKill) throw new Error('axe did not kill a wisp in range');
    // Flare test: grant one ember, put a wisp in flare range, press F.
    // The flare must consume the ember, appear, and push the wisp away
    // (repel, not necessarily kill — the axe and the fire do the killing).
    const flareBefore = await page.evaluate(() => {
      const G = window.__LT.G;
      G.inv.ember = 1;
      G.wisps.push({
        x: G.player.x + 100, y: G.player.y, hp: 2, mode: 'lurker', test: true,
        state: 'seek', t: 0, angle: 0, orbitAngle: 0, dartT: 0,
        lungeX: 0, lungeY: 0, attackCd: 0, flash: 0,
      });
      const t = G.wisps.find((x) => x.test);
      return { ember: G.inv.ember, kills: G.kills, dist: Math.hypot(t.x - G.player.x, t.y - G.player.y) };
    });
    await page.keyboard.press('f');
    await sleep(2500);
    const flareAfter = await page.evaluate(() => {
      const G = window.__LT.G;
      const t = G.wisps.find((x) => x.test);
      return {
        ember: G.inv.ember, flares: G.flares.length, kills: G.kills,
        dist: t ? Math.hypot(t.x - G.player.x, t.y - G.player.y) : null,
      };
    });
    result.flare = flareAfter.ember === 0 && flareAfter.flares === 1 &&
      (flareAfter.dist === null || flareAfter.dist > flareBefore.dist + 30);
    log.push('flare: ember ' + flareBefore.ember + ' -> ' + flareAfter.ember + ', flares=' + flareAfter.flares +
      ', kills ' + flareBefore.kills + ' -> ' + flareAfter.kills +
      ', wisp dist ' + flareBefore.dist + ' -> ' + flareAfter.dist);
    if (!result.flare) throw new Error('flare did not burn an ember and repel the wisp');
    await page.evaluate(() => { window.__LT.G.t = 89.2; });
    await sleep(2500);
    const dawn = await state();
    result.survived = dawn.day === 2 && dawn.state === 'play';
    result.day = dawn.day;
    result.score = dawn.score;
    result.hp = dawn.hp;
    log.push('dawn: day=' + dawn.day + ' state=' + dawn.state + ' hp=' + dawn.hp + ' score=' + dawn.score + ' kills=' + dawn.kills);
    result.ok = result.survived && result.built.includes('campfire') && result.gathered >= 8 && result.axeKill === true && result.flare === true;
    if (WIN) {
      // Full real-time run to the rescue: play on until dawn of Day 4.
      // Day: gather berries while low. Night/dusk: stand by the campfire.
      result.winMode = true;
      const winStart = Date.now();
      let won = false;
      let lastDay = dawn.day;
      while (Date.now() - winStart < 420000) {
        const s = await state();
        if (s.state === 'win') { won = true; break; }
        if (s.state === 'over') throw new Error('died on day ' + s.day + ' (hp ' + s.hp + ', hunger ' + s.hunger + ')');
        if (s.day !== lastDay) {
          lastDay = s.day;
          log.push('win run: reached day ' + s.day + ' hp=' + s.hp + ' hunger=' + s.hunger + ' score=' + s.score + ' berries=' + s.inv.berry);
        }
        if (s.hunger < 55 && s.inv.berry > 0) { await page.keyboard.press('q'); await sleep(300); continue; }
        if (s.phase === 'night' || s.phase === 'dusk') {
          const fire = await page.evaluate(() => {
            const G = window.__LT.G;
            const b = G.world.builds.find((x) => x.kind === 'campfire');
            return b ? { x: b.x, y: b.y } : null;
          });
          if (fire) {
            const d = Math.hypot(s.px - fire.x, s.py - fire.y);
            if (d > 80) {
              const moved = await moveToward(fire.x, fire.y);
              if (moved < 4) { await page.keyboard.down('a'); await sleep(350); await page.keyboard.up('a'); }
            } else await sleep(1200);
          } else await sleep(1200);
        } else if (s.inv.berry < 4) {
          const node = await page.evaluate(() => {
            const G = window.__LT.G;
            let best = null;
            let bestD = Infinity;
            for (const n of G.world.nodes) {
              if (!n.alive || n.kind !== 'bush') continue;
              const d = (n.x - G.player.x) ** 2 + (n.y - G.player.y) ** 2;
              if (d < bestD) { bestD = d; best = { x: n.x, y: n.y, d: Math.sqrt(bestD) }; }
            }
            return best;
          });
          if (node) {
            if (node.d > 46) {
              const moved = await moveToward(node.x, node.y);
              if (moved < 4) { await page.keyboard.down('a'); await sleep(350); await page.keyboard.up('a'); }
            } else { await page.keyboard.press('e'); await sleep(550); }
          } else await sleep(1000);
        } else {
          await sleep(1500);
        }
      }
      const winOverlay = await page.evaluate(() => !document.getElementById('win-overlay').classList.contains('hidden'));
      const finalState = await state();
      result.win = won && winOverlay && finalState.day >= 4;
      result.winDay = finalState.day;
      result.winScore = finalState.score;
      result.winHp = finalState.hp;
      log.push('win run: won=' + won + ' overlay=' + winOverlay + ' day=' + finalState.day + ' hp=' + finalState.hp + ' score=' + finalState.score + ' kills=' + finalState.kills);
      if (!result.win) throw new Error('win run did not reach the rescue (day ' + finalState.day + ', state ' + finalState.state + ')');
      result.ok = result.ok && result.win;
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('PLAYTEST seed=' + SEED);
  for (const l of log) console.log('  ' + l);
  if (errors.length > 0) {
    console.log('PAGE ERRORS:');
    for (const e of errors) console.log('  ' + e);
  }
  console.log('RESULT ' + JSON.stringify(result));
  if (!result.ok || errors.length > 0) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
