// Every Lock You Open CRUSHES the Room Smaller — entry program.
// Node 22, standard library only. The game is the static site under game/
// (canvas + ES modules, zero network requests); this program hands it in:
// it validates the entry against the scorer's caps in sorted order, copies
// game/ and screenshots/ beside the output, and writes dossier.json with
// the vendored make.fun library, byte for byte as the gate rebuilds it.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:    node serve.ts   then open the printed local address.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, refused here first with a readable list.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function walkSorted(root: string): string[] {
  const found: string[] = [];
  const visit = (dir: string): void => {
    const entries = readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.isFile()) found.push(relative(root, path));
    }
  };
  visit(root);
  return found.sort();
}

function validateEntry(): string[] {
  const problems: string[] = [];
  const gameDir = join(here, 'game');
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing');
  if (!existsSync(join(here, 'vendor', 'makefun-game.ts'))) problems.push('vendor/makefun-game.ts is missing');
  if (!existsSync(join(here, 'LICENSE'))) problems.push('LICENSE is missing');

  const gameFiles = existsSync(gameDir) ? walkSorted(gameDir) : [];
  let gameBytes = 0;
  for (const rel of gameFiles) {
    const path = join(gameDir, rel);
    gameBytes += statSync(path).size;
    if (Buffer.byteLength(rel) > (caps.game_path_max_bytes ?? 1000)) {
      problems.push(`game/${rel} path is over ${caps.game_path_max_bytes} bytes`);
    }
    if (/\.(?:html|js|mjs|css)$/.test(rel)) {
      const text = readFileSync(path, 'utf8');
      if (/https?:\/\//.test(text)) problems.push(`game/${rel} references the network`);
    }
  }
  if (gameFiles.length > (caps.game_max_files ?? 993)) problems.push(`game/ holds ${gameFiles.length} files`);
  if (gameBytes > (caps.game_max_bytes ?? 50331648)) problems.push(`game/ holds ${gameBytes} bytes`);

  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  if (shots.length < 3 || shots.length > (caps.screenshots?.max ?? 4)) {
    problems.push(`screenshots/ holds ${shots.length} images (want 3 or 4)`);
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > (caps.screenshots?.max_bytes ?? 262144)) {
      problems.push(`screenshots/${name} is ${bytes} bytes (over the cap)`);
    }
    if (!/\.(?:jpg|jpeg|png)$/i.test(name)) problems.push(`screenshots/${name} is not a JPEG or PNG`);
  }
  return problems;
}

const problems = validateEntry();
if (problems.length > 0) {
  console.error('main.ts: entry validation failed:');
  for (const problem of problems) console.error(`  ${problem}`);
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log(`dossier.json written to ${out}`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
