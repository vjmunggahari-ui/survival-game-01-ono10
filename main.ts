// Lantern Tide — grader entry point.
//
// Copies the pre-rendered game/ and screenshots/ into MAKEFUN_OUTPUT_DIR
// and writes the dossier buildDossier produces there. No Chrome, no network,
// no writes outside the output directory. Runs in well under 2 seconds.
//
// Usage: node main.ts            (writes to $MAKEFUN_OUTPUT_DIR or ./output)
import { buildDossier } from './vendor/makefun-game.ts';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR || join(ROOT, 'output');
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};
const DOSSIER_MAX_BYTES = 1572864;
const SHOT_MAX_BYTES = 262144;
const INDEX_MAX_BYTES = 1048576;

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function fail(message: string): never {
  console.error('main.ts: ' + message);
  process.exit(1);
}

function main(): void {
  const gameSrc = join(ROOT, 'game');
  const shotsSrc = join(ROOT, 'screenshots');
  if (!existsSync(gameSrc)) fail('game/ is missing from the entry');
  if (!existsSync(shotsSrc)) fail('screenshots/ is missing from the entry');
  mkdirSync(OUT, { recursive: true });
  const gameOut = join(OUT, 'game');
  const shotsOut = join(OUT, 'screenshots');
  rmSync(gameOut, { recursive: true, force: true });
  rmSync(shotsOut, { recursive: true, force: true });
  cpSync(gameSrc, gameOut, { recursive: true });
  cpSync(shotsSrc, shotsOut, { recursive: true });

  const dossier = buildDossier(OUT, CAPS);
  writeFileSync(join(OUT, 'dossier.json'), dossier);

  // Self-check: the dossier must be exactly what buildDossier wrote, and it
  // must describe this game and these screenshots.
  const parsed = JSON.parse(new TextDecoder().decode(dossier)) as {
    schema: string;
    cover: number;
    text: string;
    images: { name: string; media_type: string; sha256: string; base64: string }[];
  };
  if (parsed.schema !== 'makefun/dossier/v1') fail('dossier schema is not makefun/dossier/v1');
  if (dossier.length > DOSSIER_MAX_BYTES) fail('dossier.json is ' + dossier.length + ' bytes, over the 1.5 MiB cap');
  if (!parsed.text.includes('Lantern Tide')) fail('dossier text does not name the game');
  if (parsed.images.length < 3 || parsed.images.length > 4) fail('dossier holds ' + parsed.images.length + ' screenshots, need 3 or 4');
  if (parsed.cover !== 0) fail('dossier cover index is ' + parsed.cover + ', not the first image');
  for (const image of parsed.images) {
    const file = join(shotsOut, image.name);
    if (!existsSync(file)) fail('screenshot ' + image.name + ' is listed but missing');
    const bytes = readFileSync(file);
    if (bytes.length > SHOT_MAX_BYTES) fail('screenshot ' + image.name + ' is ' + bytes.length + ' bytes, over the 256 KiB cap');
    if (sha256Hex(new Uint8Array(bytes)) !== image.sha256) fail('screenshot ' + image.name + ' sha256 does not match the dossier');
    const isJpeg = image.name.toLowerCase().endsWith('.jpg') || image.name.toLowerCase().endsWith('.jpeg');
    const isPng = image.name.toLowerCase().endsWith('.png');
    if (isJpeg && image.media_type !== 'image/jpeg') fail('screenshot ' + image.name + ' media_type is not image/jpeg');
    if (isPng && image.media_type !== 'image/png') fail('screenshot ' + image.name + ' media_type is not image/png');
    if (!isJpeg && !isPng) fail('screenshot ' + image.name + ' is neither JPEG nor PNG');
  }
  const indexBytes = statSync(join(gameOut, 'index.html')).size;
  if (indexBytes > INDEX_MAX_BYTES) fail('game/index.html is ' + indexBytes + ' bytes, over the 1 MiB cap');

  console.log(
    'Lantern Tide dossier: ' + dossier.length + ' bytes, sha256 ' + sha256Hex(dossier) +
    ', ' + parsed.images.length + ' screenshots, cover ' + parsed.images[parsed.cover].name,
  );
}

main();
