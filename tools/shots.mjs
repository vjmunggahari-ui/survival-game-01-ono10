// shots.mjs — render the 4 screenshots from the game's own ?shot= driver states.
// Usage: node tools/shots.mjs [--out screenshots]
// Prefers Playwright when installed; otherwise falls back to the cached
// headless-shell binary and converts the PNG to JPEG with tools/shot_image.py.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const outDir = process.argv.includes('--out')
  ? process.argv[process.argv.indexOf('--out') + 1]
  : join(root, 'screenshots');
const width = 1280;
const height = 480;
const shots = ['day', 'night', 'build', 'threat'];
const names = { day: '01-day.jpg', night: '02-night.jpg', build: '03-build.jpg', threat: '04-threat.jpg' };

function findHeadlessShell() {
  if (process.env.CHROME_HEADLESS_SHELL && existsSync(process.env.CHROME_HEADLESS_SHELL)) {
    return process.env.CHROME_HEADLESS_SHELL;
  }
  const home = process.env.HOME || '';
  const cached = join(home, '.cache', 'ms-playwright');
  if (existsSync(cached)) {
    for (const entry of readdirSync(cached)) {
      const candidate = join(cached, entry, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
      if (existsSync(candidate)) return candidate;
    }
  }
  return null;
}

async function renderWithPlaywright(url, pngPath) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: pngPath });
  await browser.close();
}

function renderWithShell(binary, url, pngPath) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, [
      '--headless',
      '--disable-gpu',
      '--no-sandbox',
      `--window-size=${width},${height}`,
      '--virtual-time-budget=6000',
      `--screenshot=${pngPath}`,
      url,
    ]);
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`headless shell failed: ${stderr}`))));
  });
}

mkdirSync(outDir, { recursive: true });

const server = spawn('node', [join(here, 'serve.mjs'), '--port', '8123'], { stdio: 'ignore' });
await new Promise((resolve) => setTimeout(resolve, 800));

try {
  let playwrightAvailable = false;
  try {
    await import('playwright');
    playwrightAvailable = true;
  } catch {
    playwrightAvailable = false;
  }
  const shell = playwrightAvailable ? null : findHeadlessShell();
  if (!playwrightAvailable && !shell) {
    throw new Error('no Playwright and no cached headless-shell binary found; install Playwright or set CHROME_HEADLESS_SHELL');
  }
  for (const shot of shots) {
    const url = `http://127.0.0.1:8123/index.html?shot=${shot}`;
    const pngPath = join(outDir, `${names[shot]}.png`);
    if (playwrightAvailable) await renderWithPlaywright(url, pngPath);
    else await renderWithShell(shell, url, pngPath);
    execFileSync('python3', [join(here, 'shot_image.py'), pngPath, join(outDir, names[shot])], { stdio: 'inherit' });
    rmSync(pngPath, { force: true });
    console.log(`[shots] ${names[shot]} rendered`);
  }
} finally {
  server.kill();
}
console.log('[shots] done — view each shot full-size before handing over');
