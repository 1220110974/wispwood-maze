// Growing the hedge: maze generation, item placement and pathfinding.
// A maze is a grid of cells; each cell knows its four walls. Brass gates
// sit on chosen edges of the solution path, and every key is planted
// where the fox can reach it before meeting its gate.

import { shuffle } from './rng.js';

export const DIRS = [
  { name: 'n', dx: 0, dy: -1, opposite: 's' },
  { name: 'e', dx: 1, dy: 0, opposite: 'w' },
  { name: 's', dx: 0, dy: 1, opposite: 'n' },
  { name: 'w', dx: -1, dy: 0, opposite: 'e' },
];

export function cellAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return maze.cells[y * maze.cols + x];
}

// Canonical name of the edge between two neighbouring cells, so a gate
// can be looked up from either side.
export function edgeKey(x, y, dirName) {
  if (dirName === 'e') return `${x},${y},e`;
  if (dirName === 'w') return `${x - 1},${y},e`;
  if (dirName === 's') return `${x},${y},s`;
  return `${x},${y - 1},s`; // 'n'
}

export function gateOnEdge(maze, x, y, dirName) {
  return maze.gates.get(edgeKey(x, y, dirName)) || null;
}

function blankGrid(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  return cells;
}

// Iterative recursive-backtracker: carves a perfect maze (one route
// between any two cells) starting from the fox's corner.
function carvePerfectMaze(maze, rng) {
  const stack = [cellAt(maze, maze.start.x, maze.start.y)];
  stack[0].visited = true;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: cellAt(maze, cell.x + d.dx, cell.y + d.dy) }))
      .filter(({ next }) => next && !next.visited);
    if (!options.length) {
      stack.pop();
      continue;
    }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cell.walls[d.name] = false;
    next.walls[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
}

// Braiding knocks down a few dead-end walls so the hedge has loops:
// a wrong turn can circle back instead of always ending in a wall.
function braidDeadEnds(maze, rng, share) {
  for (const cell of maze.cells) {
    const open = DIRS.filter((d) => !cell.walls[d.name]);
    if (open.length !== 1 || rng() > share) continue;
    const closed = DIRS.filter((d) => {
      const next = cellAt(maze, cell.x + d.dx, cell.y + d.dy);
      return next && cell.walls[d.name];
    });
    if (!closed.length) continue;
    const d = closed[Math.floor(rng() * closed.length)];
    cell.walls[d.name] = false;
    cellAt(maze, cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
  }
}

// Breadth-first distances from a cell. passGate(gate) decides whether a
// closed brass gate counts as walkable for this search.
export function distancesFrom(maze, fromPoint, passGate = () => false) {
  const from = cellAt(maze, fromPoint.x, fromPoint.y);
  const dist = new Map();
  const queue = [from];
  dist.set(`${from.x},${from.y}`, 0);
  while (queue.length) {
    const cell = queue.shift();
    const d0 = dist.get(`${cell.x},${cell.y}`);
    for (const d of DIRS) {
      if (cell.walls[d.name]) continue;
      const gate = gateOnEdge(maze, cell.x, cell.y, d.name);
      if (gate && !gate.open && !passGate(gate)) continue;
      const next = cellAt(maze, cell.x + d.dx, cell.y + d.dy);
      if (!next || dist.has(`${next.x},${next.y}`)) continue;
      dist.set(`${next.x},${next.y}`, d0 + 1);
      queue.push(next);
    }
  }
  return dist;
}

// Shortest cell path, or null when the hedge (or a gate) says no.
export function findPath(maze, fromPoint, to, passGate = () => false) {
  const from = cellAt(maze, fromPoint.x, fromPoint.y);
  const prev = new Map();
  const queue = [from];
  prev.set(`${from.x},${from.y}`, null);
  while (queue.length) {
    const cell = queue.shift();
    if (cell.x === to.x && cell.y === to.y) {
      const path = [];
      let cur = cell;
      while (cur) {
        path.unshift({ x: cur.x, y: cur.y });
        cur = prev.get(`${cur.x},${cur.y}`);
      }
      return path;
    }
    for (const d of DIRS) {
      if (cell.walls[d.name]) continue;
      const gate = gateOnEdge(maze, cell.x, cell.y, d.name);
      if (gate && !gate.open && !passGate(gate)) continue;
      const next = cellAt(maze, cell.x + d.dx, cell.y + d.dy);
      if (!next || prev.has(`${next.x},${next.y}`)) continue;
      prev.set(`${next.x},${next.y}`, cell);
      queue.push(next);
    }
  }
  return null;
}

function isDeadEnd(cell) {
  return DIRS.filter((d) => !cell.walls[d.name]).length === 1;
}

// Plant one key per gate inside the region reachable with every gate
// shut, favouring far dead ends: the detour is the point of the key.
function placeKeys(maze, rng, used) {
  const reachable = distancesFrom(maze, maze.start);
  const candidates = maze.cells
    .filter((c) => reachable.has(`${c.x},${c.y}`) && !used.has(`${c.x},${c.y}`))
    .map((c) => ({
      cell: c,
      weight: reachable.get(`${c.x},${c.y}`) + (isDeadEnd(c) ? 14 : 0) + rng() * 8,
    }))
    .sort((a, b) => b.weight - a.weight);
  const keys = [];
  for (const gate of maze.gates.values()) {
    const spot = candidates.find(({ cell }) => !used.has(`${cell.x},${cell.y}`));
    if (!spot) break;
    used.add(`${spot.cell.x},${spot.cell.y}`);
    keys.push({ x: spot.cell.x, y: spot.cell.y, gateId: gate.id, taken: false });
  }
  return keys;
}

function scatter(maze, rng, count, used, preferDeadEnds) {
  const pool = shuffle(rng, maze.cells.filter((c) => !used.has(`${c.x},${c.y}`)));
  pool.sort((a, b) => {
    const score = (c) => (preferDeadEnds && isDeadEnd(c) ? 1 : 0) + rng() * 0.6;
    return score(b) - score(a);
  });
  const items = [];
  for (const cell of pool) {
    if (items.length >= count) break;
    if (used.has(`${cell.x},${cell.y}`)) continue;
    used.add(`${cell.x},${cell.y}`);
    items.push({ x: cell.x, y: cell.y, taken: false, phase: rng() * Math.PI * 2 });
  }
  return items;
}

// Grow one hedge from a level spec. The exit is the far corner, the
// start the near one; gates guard the solution path at even intervals.
export function generateMaze(spec, rng) {
  const maze = {
    cols: spec.cols,
    rows: spec.rows,
    cells: blankGrid(spec.cols, spec.rows),
    start: { x: 0, y: spec.rows - 1 },
    exit: { x: spec.cols - 1, y: 0 },
    gates: new Map(),
    keys: [],
    fireflies: [],
    flasks: [],
    solution: [],
  };
  carvePerfectMaze(maze, rng);
  braidDeadEnds(maze, rng, spec.braid);
  maze.solution = findPath(maze, maze.start, maze.exit, () => true) || [];

  const path = maze.solution;
  for (let i = 0; i < spec.gates && path.length > 8; i++) {
    const at = Math.floor(((i + 1) / (spec.gates + 1)) * (path.length - 2)) + 1;
    const a = path[at];
    const b = path[at + 1];
    if (!a || !b) continue;
    const dirName = b.x > a.x ? 'e' : b.x < a.x ? 'w' : b.y > a.y ? 's' : 'n';
    const key = edgeKey(a.x, a.y, dirName);
    if (maze.gates.has(key)) continue;
    const [gx, gy, gdir] = key.split(',');
    maze.gates.set(key, { id: i, x: Number(gx), y: Number(gy), dir: gdir, open: false });
  }

  const used = new Set([`${maze.start.x},${maze.start.y}`, `${maze.exit.x},${maze.exit.y}`]);
  maze.keys = placeKeys(maze, rng, used);
  maze.fireflies = scatter(maze, rng, spec.fireflies, used, true);
  maze.flasks = scatter(maze, rng, spec.flasks, used, false);
  return maze;
}
