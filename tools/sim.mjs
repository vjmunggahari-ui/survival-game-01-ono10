// sim.mjs — headless playtest: a bot plays a full run and reports win/lose and score.
// Usage: node tools/sim.mjs [--port 8123]
// Serves game/ on a throwaway port, loads ?sim=1 in the cached headless shell
// (or Playwright when installed), and prints the JSON report from #sim-report.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const port = process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : '8123';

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

function dumpDom(binary, url) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, [
      '--headless', '--disable-gpu', '--no-sandbox',
      '--virtual-time-budget=300000',
      '--dump-dom', url,
    ]);
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(err || `exit ${code}`))));
  });
}

const server = spawn('node', [join(here, 'serve.mjs'), '--port', port], { stdio: 'ignore' });
await new Promise((resolve) => setTimeout(resolve, 800));

try {
  let report = null;
  let playwrightAvailable = false;
  try {
    await import('playwright');
    playwrightAvailable = true;
  } catch {
    playwrightAvailable = false;
  }
  const url = `http://127.0.0.1:${port}/index.html?sim=1`;
  if (playwrightAvailable) {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => {
      const el = document.getElementById('sim-report');
      return el && el.textContent.trim().length > 2;
    }, undefined, { timeout: 300000 });
    report = JSON.parse(await page.$eval('#sim-report', (el) => el.textContent));
    await browser.close();
  } else {
    const shell = findHeadlessShell();
    if (!shell) throw new Error('no Playwright and no cached headless-shell binary found');
    const dom = await dumpDom(shell, url);
    const match = dom.match(/<pre id="sim-report"[^>]*>([\s\S]*?)<\/pre>/);
    if (!match) throw new Error('no sim report in the dumped DOM — the sim may have failed to start');
    report = JSON.parse(match[1].trim());
  }
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.result === 'win' ? 0 : 1;
} finally {
  server.kill();
}
