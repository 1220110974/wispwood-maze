// Wispwood Maze hand-in program.
//
// Copies the playable game (game/) and its screenshots (screenshots/)
// into the output directory, then writes dossier.json exactly as the
// kit's library builds it, so the judge's view matches byte for byte.
// Runs on Node 22 with the standard library only; the output directory
// is /output in the grader and $MAKEFUN_OUTPUT_DIR anywhere else.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outputDir, { recursive: true });
for (const part of ['game', 'screenshots']) {
  cpSync(join(repoRoot, part), join(outputDir, part), {
    recursive: true,
    dereference: false,
    force: true,
  });
}

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`Wispwood Maze handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${outputDir}`);
