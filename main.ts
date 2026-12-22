// Lantern Kart Grand Prix — entry hand-in program (Node 22, stdlib only).
//
// The game is the static site under game/ (index.html plus plain
// canvas modules, no build step, no network). This program copies
// game/ and screenshots/ beside itself into /output — or into
// MAKEFUN_OUTPUT_DIR when run outside the grader — and writes
// dossier.json with the vendored make.fun library, so the judge
// reads exactly the screenshots and source that ship here.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: cd game && python3 -m http.server 8931

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: the dossier text budget shapes the bytes,
// the rest refuse an entry the gate would refuse (screenshot count
// and size, game file count, total size and path length).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Lantern Kart Grand Prix: game/, screenshots/ and dossier.json written to ' + out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written: ' + err.message);
  process.exitCode = 1;
}
