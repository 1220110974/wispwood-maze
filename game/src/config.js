// Wispwood Maze — tuning, palette and the level table.
// Everything visual or numeric that a designer might tweak lives here,
// so the other modules can stay about behaviour, not magic numbers.

export const VIEW = {
  width: 1024,
  height: 640,
  hudHeight: 56,
  panelWidth: 260,
  cell: 42, // pixels per maze cell in the world view
};

export const PALETTE = {
  night: '#10182e',
  nightDeep: '#0a0f20',
  floorA: '#26365c',
  floorB: '#223258',
  floorExplored: '#31497a',
  hedge: '#14532d',
  hedgeTop: '#1f7a44',
  hedgeLight: '#34a35c',
  hedgeShadow: '#0b3520',
  pathStone: '#2b3d63',
  lantern: '#ffb84d',
  lanternCore: '#fff3c4',
  fox: '#f59e4c',
  foxCream: '#fff1dd',
  foxDark: '#8a4b1d',
  moon: '#ffe9a8',
  moonGlow: '#ffd76a',
  firefly: '#8ef6ff',
  brass: '#e8b64c',
  brassDark: '#9a742a',
  oil: '#ff9d5c',
  ink: '#eef3ff',
  inkDim: '#a9b8d8',
  panel: '#131e38',
  panelEdge: '#2a3c66',
  parchment: '#f2e3bb',
  parchmentInk: '#5b4a26',
  danger: '#ff7a6b',
  good: '#7be495',
};

export const TUNING = {
  playerSpeed: 4.4, // cells per second
  playerRadius: 0.3, // in cell units
  wallThickness: 0.22, // in cell units, drawn and collided alike
  oilMax: 100,
  oilDrainPerSecond: 1.15,
  oilFlaskRefill: 45,
  lightRadiusFull: 430, // px, at full oil
  lightRadiusEmpty: 170, // px, when the lantern is dry
  exploreRadius: 2.3, // cells revealed on the map around the fox
  hintOilCost: 12,
  hintSeconds: 2.4,
  fireflyScore: 25,
  keyScore: 40,
  levelClearScore: 200,
};

// Four hand-tuned hedges, then the wood keeps growing (see levelSpec).
export const LEVELS = [
  { name: 'First Hedge', cols: 17, rows: 13, gates: 1, fireflies: 10, flasks: 2, braid: 0.35 },
  { name: 'Bramble Turns', cols: 21, rows: 15, gates: 2, fireflies: 14, flasks: 3, braid: 0.3 },
  { name: 'The Drowned Walk', cols: 25, rows: 17, gates: 2, fireflies: 18, flasks: 3, braid: 0.26 },
  { name: 'Moon Gate Deep', cols: 29, rows: 19, gates: 3, fireflies: 22, flasks: 4, braid: 0.22 },
];

export function levelSpec(index) {
  if (index < LEVELS.length) return LEVELS[index];
  const extra = index - LEVELS.length + 1;
  return {
    name: `Deepwood ${extra}`,
    cols: 29 + extra * 2,
    rows: 19 + extra * 2,
    gates: 3,
    fireflies: 22 + extra * 2,
    flasks: 4,
    braid: 0.2,
  };
}

export const CONTROLS_TEXT = [
  ['W A S D / Arrows', 'walk'],
  ['Mouse click', 'walk to a spot'],
  ['H', 'hint (costs oil)'],
  ['R', 'restart hedge'],
  ['P', 'pause'],
  ['M', 'sound on/off'],
];
