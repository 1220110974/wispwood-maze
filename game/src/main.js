// Wispwood Maze — boot, screens and the game loop. The rules live in
// state.js, the drawing in render.js; this file wires them to the
// keyboard, the mouse, the speakers and each other.

import { VIEW } from './config.js';
import { createRun, startLevel, updateRun, walkTo, previewPath, askHint, revealAround, say } from './state.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { ensureAudio, toggleMute, isMuted, sfx } from './audio.js';
import { spawnBurst, spawnMote, updateParticles, clearParticles } from './particles.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const renderer = createRenderer(canvas);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedText = params.get('seed') || `wisp-${Date.now().toString(36)}`;
const run = createRun(seedText);
startLevel(run, 0);
run.screen = 'title';

run.onEvent = (name, at) => {
  if (name === 'firefly') {
    sfx.firefly();
    spawnBurst(at.x, at.y, { count: 12, color: '#8ef6ff', speed: 1.3, life: 0.6 });
  } else if (name === 'key') {
    sfx.key();
    spawnBurst(at.x, at.y, { count: 16, color: '#ffd76a', speed: 1.5, life: 0.8 });
  } else if (name === 'unlock') {
    sfx.unlock();
    spawnBurst(at.x, at.y, { count: 20, color: '#e8b64c', speed: 1.8, life: 0.9, gravity: 1.6 });
  } else if (name === 'flask') {
    sfx.flask();
    spawnBurst(at.x, at.y, { count: 12, color: '#ff9d5c', speed: 1.1, life: 0.7 });
  } else if (name === 'win') {
    sfx.win();
    for (const color of ['#ffd76a', '#8ef6ff', '#7be495', '#ffb84d']) {
      spawnBurst(at.x, at.y - 0.3, { count: 26, color, speed: 2.6, life: 1.4, gravity: 1.1 });
    }
  } else if (sfx[name]) {
    sfx[name]();
  }
};

function beginRun() {
  ensureAudio();
  run.score = 0;
  run.totalFireflies = 0;
  run.totalTime = 0;
  clearParticles();
  startLevel(run, 0);
  run.screen = 'playing';
}

function advance() {
  ensureAudio();
  clearParticles();
  startLevel(run, run.levelIndex + 1);
  run.screen = 'playing';
}

function handleAction(code) {
  if (code === 'KeyM') {
    ensureAudio();
    say(run, toggleMute() ? 'Sound off' : 'Sound on', 1.2);
    return;
  }
  if (run.screen === 'title' && (code === 'Enter' || code === 'Space')) beginRun();
  else if ((run.screen === 'levelClear' || run.screen === 'gameClear')
    && (code === 'Enter' || code === 'Space')) advance();
  else if (code === 'KeyP' || code === 'Escape') {
    if (run.screen === 'playing') run.screen = 'paused';
    else if (run.screen === 'paused') run.screen = 'playing';
  } else if (run.screen === 'playing' && code === 'KeyR') {
    clearParticles();
    startLevel(run, run.levelIndex);
    run.screen = 'playing';
  } else if (run.screen === 'playing' && code === 'KeyH') {
    ensureAudio();
    askHint(run);
  }
}

const input = createInput(canvas, {
  onAction: handleAction,
  onClickCell(px, py) {
    ensureAudio();
    if (run.screen === 'title') return beginRun();
    if (run.screen === 'levelClear' || run.screen === 'gameClear') return advance();
    if (run.screen !== 'playing') return;
    const cell = renderer.screenToCell(px, py);
    if (cell.inView && !walkTo(run, cell.x, cell.y)) {
      say(run, 'No path there — a gate may bar the way.', 1.6);
    }
  },
  onHoverCell(px, py) {
    if (run.screen !== 'playing') {
      run.hoverPath = [];
      return;
    }
    const cell = renderer.screenToCell(px, py);
    run.hoverPath = cell.inView ? previewPath(run, cell.x, cell.y) : [];
  },
});

// --- Photo mode -----------------------------------------------------
// ?shot=cover|gate|win|title stages a representative moment with a
// fixed seed so screenshots of the game are reproducible. The state
// is reached by the same rules a player follows: walk the solution
// path, ink the map along the way, gather what lies on it.
function stageWalk(fraction) {
  const path = run.maze.solution;
  const upto = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i <= upto && i < path.length; i++) {
    run.player.x = path[i].x + 0.5;
    run.player.y = path[i].y + 0.5;
    revealAround(run);
    for (const fly of run.maze.fireflies) {
      if (!fly.taken && Math.abs(fly.x - path[i].x) + Math.abs(fly.y - path[i].y) <= 1) {
        fly.taken = true;
        run.firefliesGot += 1;
      }
    }
    for (const key of run.maze.keys) {
      if (!key.taken && key.x === path[i].x && key.y === path[i].y) {
        key.taken = true;
        run.keysHeld += 1;
      }
    }
  }
  const here = path[Math.min(upto, path.length - 1)];
  const next = path[Math.min(upto + 1, path.length - 1)];
  run.player.facing = next.x >= here.x ? 1 : -1;
  run.steps = upto + 14;
  return here;
}

function stageShot(name) {
  run.seedText = 'wispwood-photo';
  if (name === 'title') {
    startLevel(run, 0);
    run.screen = 'title';
    return;
  }
  if (name === 'cover') {
    startLevel(run, 0);
    run.screen = 'playing';
    stageWalk(0.46);
    run.keysHeld = Math.max(run.keysHeld, 1);
    run.time = 47.3;
    run.oil = 71;
    run.score = 340;
    run.message = '';
    spawnBurst(run.player.x + 0.6, run.player.y - 0.4,
      { count: 10, color: '#8ef6ff', speed: 0.9, life: 1.6 });
  } else if (name === 'hint' || name === 'gate') {
    startLevel(run, 1);
    run.screen = 'playing';
    // Deep in the second hedge, wisps sparkling the way onward.
    const here = stageWalk(0.52);
    const path = run.maze.solution;
    const at = path.findIndex((c) => c.x === here.x && c.y === here.y);
    run.hintPath = path.slice(Math.max(0, at));
    run.time = 83.6;
    run.hintUntil = run.time + 999;
    run.keysHeld = Math.max(run.keysHeld, 1);
    run.oil = 58;
    run.score = 615;
    say(run, 'The wisps sparkle toward the Moon Gate…', 99);
    run.messageUntil = 9999;
  } else if (name === 'win') {
    startLevel(run, 0);
    run.screen = 'playing';
    stageWalk(0.97);
    run.player.x = run.maze.exit.x + 0.5;
    run.player.y = run.maze.exit.y + 0.5;
    revealAround(run);
    run.firefliesGot = Math.max(run.firefliesGot, 8);
    run.time = 96.4;
    run.steps = 118;
    run.oil = 44;
    run.score = 890;
    run.totalTime = 96.4;
    run.totalFireflies = run.firefliesGot;
    run.clearStats = {
      time: 96.4, steps: 118,
      fireflies: run.firefliesGot, firefliesTotal: run.maze.fireflies.length,
      stars: 3, score: 890,
    };
    run.screen = 'levelClear';
    run.message = '';
  }
}

if (shot) stageShot(shot);

// --- Loop ------------------------------------------------------------
let last = performance.now();
let moteTimer = 0;
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) updateRun(run, dt, input.intent());
  updateParticles(dt);
  moteTimer -= dt;
  if (moteTimer <= 0 && run.screen !== 'title') {
    moteTimer = 0.22;
    spawnMote(
      run.player.x + (Math.random() - 0.5) * 7,
      run.player.y + (Math.random() - 0.5) * 5,
    );
  }
  renderer.draw(run, nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A handle for curious players (and automated play-tests) in devtools.
window.wispwood = { run, isMuted };
