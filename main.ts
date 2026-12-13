// Emberdeep — The Foxfire Descent: entry program for make.fun's
// best-maze-game-20261212-1200 bounty (Node 22, standard library only).
//
// The game itself is the game/ folder: plain static files a desktop browser
// loads offline (game/index.html plus its ES modules, no library, no network
// request). This program hands it in: it copies game/ and screenshots/ from
// beside this file into the output directory and writes dossier.json there
// with the kit's vendored buildDossier, byte for byte as the scorer expects.
//
// Play it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps for this bounty: the dossier text budget shapes the bytes;
// the rest refuse an entry the scorer would refuse (more than 4 screenshots or
// one over 256 KiB, an oversized game tree), so passing them makes this
// program fail locally, where the refusal can still be read and fixed.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Emberdeep: game/, screenshots/ and dossier.json written to ' + out);
} catch (err) {
  console.error('Emberdeep: no dossier.json written: ' + (err as Error).message);
  console.error('Check screenshots/ holds 3-4 PNG/JPEG images of at most 256 KiB each,');
  console.error('and that game/index.html exists with every file it loads under game/.');
  process.exitCode = 1;
}
