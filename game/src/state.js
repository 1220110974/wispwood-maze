// The run itself: player, lantern oil, timer, steps, explored map and
// every rule that changes them. Rendering reads this state; input
// feeds it intentions; neither reaches inside the other.

import { TUNING, levelSpec } from './config.js';
import { generateMaze, findPath, cellAt, DIRS } from './maze.js';
import { makeRng, hashSeed } from './rng.js';

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

export function createRun(seedText) {
  return {
    screen: 'title',
    seedText,
    levelIndex: 0,
    score: 0,
    totalFireflies: 0,
    totalTime: 0,
    message: '',
    messageUntil: 0,
    onEvent: () => {},
  };
}

// Grow a fresh hedge and put the fox at its start, lantern full.
export function startLevel(run, levelIndex) {
  const spec = levelSpec(levelIndex);
  const rng = makeRng(hashSeed(`${run.seedText}-hedge-${levelIndex}`));
  run.levelIndex = levelIndex;
  run.spec = spec;
  run.maze = generateMaze(spec, rng);
  run.player = {
    x: run.maze.start.x + 0.5,
    y: run.maze.start.y + 0.5,
    facing: 1,
    walkPhase: 0,
    moving: false,
  };
  run.keysHeld = 0;
  run.firefliesGot = 0;
  run.oil = TUNING.oilMax;
  run.time = 0;
  run.steps = 0;
  run.lastCell = { ...run.maze.start };
  run.explored = new Set();
  run.path = [];
  run.hoverPath = [];
  run.hintPath = [];
  run.hintUntil = 0;
  run.shake = 0;
  run.bumpAt = -1;
  run.oilWarned = false;
  run.clearStats = null;
  revealAround(run);
  say(run, `Find the Moon Gate — ${spec.name}`, 3.2);
}

export function say(run, text, seconds = 2.4) {
  run.message = text;
  run.messageUntil = run.time + seconds;
}

export function revealAround(run) {
  const { maze, player } = run;
  const r = TUNING.exploreRadius;
  const cx = Math.floor(player.x);
  const cy = Math.floor(player.y);
  for (let y = cy - 3; y <= cy + 3; y++) {
    for (let x = cx - 3; x <= cx + 3; x++) {
      if (!cellAt(maze, x, y)) continue;
      const d = Math.hypot(x + 0.5 - player.x, y + 0.5 - player.y);
      if (d <= r) run.explored.add(`${x},${y}`);
    }
  }
}

// Wall and closed-gate rectangles near the player, in cell units.
function solidRects(run) {
  const { maze, player } = run;
  const t = TUNING.wallThickness / 2;
  const rects = [];
  const cx = Math.floor(player.x);
  const cy = Math.floor(player.y);
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      const cell = cellAt(maze, x, y);
      if (!cell) continue;
      if (cell.walls.n) rects.push({ x0: x - t, y0: y - t, x1: x + 1 + t, y1: y + t });
      if (cell.walls.s) rects.push({ x0: x - t, y0: y + 1 - t, x1: x + 1 + t, y1: y + 1 + t });
      if (cell.walls.w) rects.push({ x0: x - t, y0: y - t, x1: x + t, y1: y + 1 + t });
      if (cell.walls.e) rects.push({ x0: x + 1 - t, y0: y - t, x1: x + 1 + t, y1: y + 1 + t });
    }
  }
  for (const gate of maze.gates.values()) {
    if (gate.open) continue;
    if (Math.abs(gate.x - cx) > 1 || Math.abs(gate.y - cy) > 1) continue;
    if (gate.dir === 'e') rects.push({ x0: gate.x + 1 - t, y0: gate.y - t, x1: gate.x + 1 + t, y1: gate.y + 1 + t, gate });
    else rects.push({ x0: gate.x - t, y0: gate.y + 1 - t, x1: gate.x + 1 + t, y1: gate.y + 1 + t, gate });
  }
  return rects;
}

function pushOutOfRects(run, rects) {
  const p = run.player;
  const r = TUNING.playerRadius;
  let touchedGate = null;
  let bumped = false;
  for (const rect of rects) {
    const nearX = Math.max(rect.x0, Math.min(p.x, rect.x1));
    const nearY = Math.max(rect.y0, Math.min(p.y, rect.y1));
    const dx = p.x - nearX;
    const dy = p.y - nearY;
    const distSq = dx * dx + dy * dy;
    if (distSq >= r * r) continue;
    if (rect.gate) touchedGate = rect.gate;
    bumped = true;
    if (distSq > 1e-9) {
      const dist = Math.sqrt(distSq);
      p.x = nearX + (dx / dist) * r;
      p.y = nearY + (dy / dist) * r;
    } else {
      // Centre inside the rect: leave by the shallowest side.
      const exits = [
        { d: p.x - rect.x0, x: rect.x0 - r, y: p.y },
        { d: rect.x1 - p.x, x: rect.x1 + r, y: p.y },
        { d: p.y - rect.y0, x: p.x, y: rect.y0 - r },
        { d: rect.y1 - p.y, x: p.x, y: rect.y1 + r },
      ].sort((a, b) => a.d - b.d);
      p.x = exits[0].x;
      p.y = exits[0].y;
    }
  }
  return { touchedGate, bumped };
}

function tryGate(run, gate) {
  if (!gate || gate.open) return;
  if (run.keysHeld > 0) {
    gate.open = true;
    run.keysHeld -= 1;
    run.score += 15;
    say(run, 'The brass gate swings open');
    run.onEvent('unlock', { x: gate.x + (gate.dir === 'e' ? 1 : 0.5), y: gate.y + (gate.dir === 's' ? 1 : 0.5) });
  } else if (run.time - run.bumpAt > 1.6) {
    run.bumpAt = run.time;
    say(run, 'Locked. A brass key is hiding somewhere in the hedge.');
    run.onEvent('denied', {});
  }
}

function collectItems(run) {
  const p = run.player;
  const near = (item) => !item.taken && Math.hypot(item.x + 0.5 - p.x, item.y + 0.5 - p.y) < 0.48;
  for (const fly of run.maze.fireflies) {
    if (!near(fly)) continue;
    fly.taken = true;
    run.firefliesGot += 1;
    run.totalFireflies += 1;
    run.score += TUNING.fireflyScore;
    run.onEvent('firefly', { x: fly.x + 0.5, y: fly.y + 0.5 });
  }
  for (const key of run.maze.keys) {
    if (!near(key)) continue;
    key.taken = true;
    run.keysHeld += 1;
    run.score += TUNING.keyScore;
    say(run, 'Brass key! It will open one gate.');
    run.onEvent('key', { x: key.x + 0.5, y: key.y + 0.5 });
  }
  for (const flask of run.maze.flasks) {
    if (!near(flask)) continue;
    flask.taken = true;
    run.oil = Math.min(TUNING.oilMax, run.oil + TUNING.oilFlaskRefill);
    say(run, 'Lantern oil topped up');
    run.onEvent('flask', { x: flask.x + 0.5, y: flask.y + 0.5 });
  }
}

function checkExit(run) {
  const { maze, player } = run;
  const d = Math.hypot(maze.exit.x + 0.5 - player.x, maze.exit.y + 0.5 - player.y);
  if (d > 0.42) return;
  const par = maze.solution.length * 1.9;
  const flyShare = run.maze.fireflies.length ? run.firefliesGot / run.maze.fireflies.length : 1;
  let stars = 1;
  if (run.time <= par && flyShare >= 0.4) stars = 2;
  if (run.time <= par * 0.72 && flyShare >= 0.75) stars = 3;
  run.score += TUNING.levelClearScore + stars * 50;
  run.totalTime += run.time;
  run.clearStats = {
    time: run.time,
    steps: run.steps,
    fireflies: run.firefliesGot,
    firefliesTotal: run.maze.fireflies.length,
    stars,
    score: run.score,
  };
  run.screen = run.levelIndex >= 3 ? 'gameClear' : 'levelClear';
  run.onEvent('win', { x: maze.exit.x + 0.5, y: maze.exit.y + 0.5 });
}

// Ask the wisps: sparkle the way to the Moon Gate, or to the nearest
// key when a gate you cannot open bars the path. Costs lantern oil.
export function askHint(run) {
  if (run.screen !== 'playing') return;
  if (run.oil <= TUNING.hintOilCost) {
    say(run, 'Not enough oil for a hint — find a flask.');
    run.onEvent('denied', {});
    return;
  }
  const here = { x: Math.floor(run.player.x), y: Math.floor(run.player.y) };
  let path = findPath(run.maze, here, run.maze.exit, () => run.keysHeld > 0);
  if (!path) {
    const keys = run.maze.keys.filter((k) => !k.taken);
    let best = null;
    for (const key of keys) {
      const p = findPath(run.maze, here, key, () => false);
      if (p && (!best || p.length < best.length)) best = p;
    }
    path = best;
    if (path) say(run, 'The wisps point to a brass key…');
  } else {
    say(run, 'The wisps sparkle toward the Moon Gate…');
  }
  if (!path) return;
  run.oil -= TUNING.hintOilCost;
  run.hintPath = path;
  run.hintUntil = run.time + TUNING.hintSeconds;
  run.onEvent('hint', {});
}

// One simulation step. intent is {x, y} in -1..1 from the keyboard, or
// null to follow the click-to-move path instead.
export function updateRun(run, dt, intent) {
  if (run.screen !== 'playing') return;
  run.time += dt;
  run.oil = Math.max(0, run.oil - TUNING.oilDrainPerSecond * dt);
  if (run.oil === 0 && !run.oilWarned) {
    run.oilWarned = true;
    say(run, 'The lantern is dry — the dark closes in. Find oil!');
    run.onEvent('denied', {});
  }
  run.shake = Math.max(0, run.shake - dt * 3);

  const p = run.player;
  let vx = 0;
  let vy = 0;
  if (intent && (intent.x || intent.y)) {
    run.path = [];
    const len = Math.hypot(intent.x, intent.y);
    vx = intent.x / len;
    vy = intent.y / len;
  } else if (run.path.length) {
    const target = run.path[0];
    const dx = target.x + 0.5 - p.x;
    const dy = target.y + 0.5 - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.09) run.path.shift();
    else {
      vx = dx / dist;
      vy = dy / dist;
    }
  }

  const speed = TUNING.playerSpeed * (run.oil > 0 ? 1 : 0.78);
  p.moving = Boolean(vx || vy);
  if (p.moving) {
    if (vx) p.facing = vx > 0 ? 1 : -1;
    p.walkPhase += dt * 11;
    p.x += vx * speed * dt;
    p.y += vy * speed * dt;
    const rects = solidRects(run);
    const first = pushOutOfRects(run, rects);
    pushOutOfRects(run, rects);
    if (first.touchedGate) tryGate(run, first.touchedGate);
    else if (first.bumped && run.time - run.bumpAt > 0.45) {
      run.bumpAt = run.time;
      run.shake = Math.min(1, run.shake + 0.35);
      run.onEvent('bump', {});
    }
    const cell = { x: Math.floor(p.x), y: Math.floor(p.y) };
    if (cell.x !== run.lastCell.x || cell.y !== run.lastCell.y) {
      run.lastCell = cell;
      run.steps += 1;
      run.onEvent('step', {});
    }
  }

  revealAround(run);
  collectItems(run);
  checkExit(run);
}

// Click-to-move: path to a cell, through gates only with a key in paw.
export function walkTo(run, cellX, cellY) {
  const target = cellAt(run.maze, cellX, cellY);
  if (!target) return false;
  const here = { x: Math.floor(run.player.x), y: Math.floor(run.player.y) };
  const path = findPath(run.maze, here, target, () => run.keysHeld > 0);
  if (!path || path.length < 2) return false;
  run.path = path.slice(1);
  return true;
}

export function previewPath(run, cellX, cellY) {
  const target = cellAt(run.maze, cellX, cellY);
  if (!target) return [];
  const here = { x: Math.floor(run.player.x), y: Math.floor(run.player.y) };
  return findPath(run.maze, here, target, () => run.keysHeld > 0) || [];
}

export { DIRS };
