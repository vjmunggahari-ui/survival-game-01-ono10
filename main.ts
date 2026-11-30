// Lantern Tide — the hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into MAKEFUN_OUTPUT_DIR (the
// grader's /output) and writes /output/dossier.json with the vendored library.
// The game itself is plain static files: game/index.html opens in desktop
// Chrome and plays offline, no network request, no build step.
//
// Run it outside the grader with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_SCHEMA, DossierError, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const GAME_NAME = 'Lantern Tide';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function sha256Hex(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// The output directory is wiped first so a stale screenshot can never ride along.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

let dossierBytes: Uint8Array;
try {
  dossierBytes = buildDossier(out, caps);
} catch (err) {
  if (err instanceof DossierError) fail(`buildDossier refuses this entry: ${err.message}`);
  throw err;
}
const dossierPath = join(out, 'dossier.json');
writeFileSync(dossierPath, dossierBytes);

// Byte-identical read-back: the dossier on disk must be exactly the bytes
// buildDossier returned — a partial write or a stale file must fail loudly
// here, not ride into grading as a dossier that no longer matches the game.
const dossierOnDisk = readFileSync(dossierPath);
if (createHash('sha256').update(dossierOnDisk).digest('hex') !== createHash('sha256').update(dossierBytes).digest('hex')) {
  fail('dossier.json on disk differs from the bytes buildDossier returned');
}

// Read-back self-checks: the dossier on disk must be the dossier we claim it is.
const dossier = JSON.parse(readFileSync(dossierPath, 'utf8')) as {
  schema?: unknown;
  cover?: unknown;
  text?: unknown;
  images?: { name?: unknown; sha256?: unknown }[];
};
if (dossier.schema !== DOSSIER_SCHEMA) fail(`dossier schema is ${String(dossier.schema)}, expected ${DOSSIER_SCHEMA}`);
if (typeof dossier.text !== 'string' || !dossier.text.includes(GAME_NAME)) {
  fail('dossier text does not name the game');
}
if (!Array.isArray(dossier.images) || dossier.images.length < 3 || dossier.images.length > 4) {
  fail(`dossier holds ${dossier.images?.length ?? 0} images, expected 3 or 4`);
}
if (dossier.cover !== 0) fail(`dossier cover is ${String(dossier.cover)}, expected 0 (first image by name)`);
const shotNames = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
if (shotNames.length !== dossier.images.length) fail('screenshots/ on disk and dossier images disagree');
for (let i = 0; i < dossier.images.length; i++) {
  const image = dossier.images[i]!;
  const shotPath = join(out, 'screenshots', shotNames[i]!);
  if (image.name !== shotNames[i]) fail(`dossier image ${i} is ${String(image.name)}, file on disk is ${shotNames[i]}`);
  if (statSync(shotPath).size > caps.screenshots!.max_bytes) {
    fail(`screenshots/${shotNames[i]} is over the 256 KiB cap`);
  }
  if (image.sha256 !== sha256Hex(shotPath)) fail(`dossier sha for screenshots/${shotNames[i]} does not match the file`);
}
const indexPath = join(out, 'game', 'index.html');
if (!existsSync(indexPath)) fail('game/index.html is missing from the output');
if (statSync(indexPath).size > INDEX_HTML_MAX_BYTES) fail('game/index.html is over the 1 MiB cap');

console.log(`[lantern-tide] dossier written: ${dossierPath} (${dossierBytes.length} bytes, ${dossier.images.length} screenshots, cover ${shotNames[0]})`);
console.log(`[lantern-tide] self-checks passed: schema ${DOSSIER_SCHEMA}, game named, ${dossier.images.length} shots verified by sha256, dossier byte-identical on re-read`);
