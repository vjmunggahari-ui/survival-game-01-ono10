// Lantern Tide — screenshot driver.
//
// Captures the 4 dossier screenshots (1280x480 JPEG, each <= 256 KiB) from the
// game's ?shot= driver states, seeded and deterministic. Serves game/ over
// localhost, waits for the scene to settle, stages the action a moment
// before capture (a gather swing for the day shot, a charger wind-up for the
// night/threat shots), and writes screenshots/01-day.jpg ... 04-threat.jpg.
//
// Usage: node tools/shots.mjs [--seed 20261201] [--out screenshots]
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(HERE);
const GAME_DIR = join(ROOT, 'game');
const SEED = parseInt(process.argv.find((a) => a.startsWith('--seed='))?.split('=')[1] || '20261201', 10);
const OUT = process.argv.find((a) => a.startsWith('--out='))?.split('=')[1] || join(ROOT, 'screenshots');
const MAX_BYTES = 262144;

const SHOTS = [
  { name: 'day', file: '01-day.jpg', settle: 1200 },
  { name: 'night', file: '02-night.jpg', settle: 1400 },
  { name: 'build', file: '03-build.jpg', settle: 1200 },
  { name: 'threat', file: '04-threat.jpg', settle: 1400 },
];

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

function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

async function stageAction(page, shot) {
  if (shot === 'day') {
    await page.evaluate(() => {
      const G = window.__LT.G;
      const node = G.world.nodes.find((n) => n.kind === 'tree' && n.alive);
      if (!node) return;
      G.player.x = node.x + 42;
      G.player.y = node.y + 28;
      LT.entities.tryGather(G);
    });
    await page.waitForTimeout(220);
  }
  if (shot === 'night' || shot === 'threat') {
    await page.evaluate(() => {
      const G = window.__LT.G;
      for (const w of G.wisps) {
        if (w.mode === 'charger') {
          w.state = 'windup';
          w.t = 0.15;
          w.flash = 0.5;
          w.lungeX = G.player.x;
          w.lungeY = G.player.y;
        }
      }
    });
    await page.waitForTimeout(120);
  }
}

async function main() {
  const server = await serve();
  const port = server.address().port;
  const browser = await chromium.launch();
  const errors = [];
  const results = [];
  try {
    await mkdir(OUT, { recursive: true });
    for (const shot of SHOTS) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 480 } });
      page.on('console', (m) => { if (m.type() === 'error') errors.push(shot.name + ' console: ' + m.text()); });
      page.on('pageerror', (e) => errors.push(shot.name + ' pageerror: ' + e.message));
      await page.goto(`http://127.0.0.1:${port}/index.html?shot=${shot.name}&seed=${SEED}&muted=1`, { waitUntil: 'load' });
      await page.waitForFunction(() => window.__LT && window.__LT.G, null, { timeout: 10000 });
      await page.waitForTimeout(shot.settle);
      await stageAction(page, shot.name);
      const outPath = join(OUT, shot.file);
      let quality = 80;
      for (let attempt = 0; attempt < 3; attempt++) {
        await page.screenshot({ path: outPath, type: 'jpeg', quality });
        const size = (await stat(outPath)).size;
        if (size <= MAX_BYTES) break;
        quality = quality === 80 ? 62 : 45;
      }
      const bytes = await readFile(outPath);
      const size = bytes.length;
      if (size > MAX_BYTES) throw new Error(shot.file + ' is ' + size + ' bytes even at quality ' + quality);
      results.push({ file: shot.file, bytes: size, sha256: sha256Hex(bytes) });
      console.log(shot.file + ': ' + size + ' bytes, sha256 ' + sha256Hex(bytes));
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (errors.length > 0) {
    console.error('PAGE ERRORS:\n' + errors.join('\n'));
    process.exit(1);
  }
  console.log('shots done: ' + results.length + ' files in ' + OUT);
}

main().catch((e) => { console.error(e); process.exit(1); });
