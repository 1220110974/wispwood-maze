// Drawing Wispwood: moonlit hedges, a lantern-lit fox, the parchment
// map that inks itself in as you explore, and every screen around the
// run. Pure canvas shapes — the game ships no image files at all.

import { VIEW, PALETTE, TUNING, CONTROLS_TEXT } from './config.js';
import { formatTime } from './state.js';
import { drawParticles } from './particles.js';

const SERIF = "Georgia, 'Iowan Old Style', 'Times New Roman', serif";
const SANS = "'Segoe UI', system-ui, -apple-system, sans-serif";

function speckle(x, y, i) {
  let h = (x * 374761393 + y * 668265263 + i * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = {
    x: 0,
    y: VIEW.hudHeight,
    w: VIEW.width - VIEW.panelWidth,
    h: VIEW.height - VIEW.hudHeight,
  };
  let camX = 0;
  let camY = 0;

  function updateCamera(run) {
    const cell = VIEW.cell;
    const mazeW = run.maze.cols;
    const mazeH = run.maze.rows;
    const viewCellsW = view.w / cell;
    const viewCellsH = view.h / cell;
    const wantX = run.player.x - viewCellsW / 2;
    const wantY = run.player.y - viewCellsH / 2;
    camX = mazeW <= viewCellsW ? (mazeW - viewCellsW) / 2
      : Math.max(-0.4, Math.min(mazeW - viewCellsW + 0.4, wantX));
    camY = mazeH <= viewCellsH ? (mazeH - viewCellsH) / 2
      : Math.max(-0.4, Math.min(mazeH - viewCellsH + 0.4, wantY));
  }

  function toScreen(wx, wy) {
    const shake = 0; // shake is applied as a whole-canvas offset in draw()
    return {
      sx: view.x + (wx - camX) * VIEW.cell + shake,
      sy: view.y + (wy - camY) * VIEW.cell,
    };
  }

  // Inverse of toScreen, for mouse clicks. Returns cell coordinates.
  function screenToCell(px, py) {
    return {
      x: Math.floor(camX + (px - view.x) / VIEW.cell),
      y: Math.floor(camY + (py - view.y) / VIEW.cell),
      inView: px >= view.x && px < view.x + view.w && py >= view.y && py < view.y + view.h,
    };
  }

  function drawNightSky(now) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, PALETTE.night);
    grad.addColorStop(1, PALETTE.nightDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (let i = 0; i < 90; i++) {
      const sx = speckle(i, 7, 1) * VIEW.width;
      const sy = speckle(i, 7, 2) * VIEW.height;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(now * 0.7 + i * 1.7));
      ctx.globalAlpha = 0.5 * tw;
      ctx.fillStyle = '#cfe0ff';
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  function drawFloors(run) {
    const cell = VIEW.cell;
    for (const c of run.maze.cells) {
      const { sx, sy } = toScreen(c.x, c.y);
      if (sx + cell < view.x || sy + cell < view.y || sx > view.x + view.w || sy > view.y + view.h) continue;
      const explored = run.explored.has(`${c.x},${c.y}`);
      ctx.fillStyle = explored ? PALETTE.floorExplored
        : (c.x + c.y) % 2 ? PALETTE.floorA : PALETTE.floorB;
      ctx.fillRect(sx, sy, cell + 1, cell + 1);
      // Worn stepping stones, same stones every visit.
      for (let i = 0; i < 2; i++) {
        const ox = 6 + speckle(c.x, c.y, i) * (cell - 14);
        const oy = 6 + speckle(c.x, c.y, i + 5) * (cell - 14);
        ctx.fillStyle = PALETTE.pathStone;
        ctx.globalAlpha = explored ? 0.55 : 0.3;
        ctx.beginPath();
        ctx.ellipse(sx + ox, sy + oy, 5, 3.4, speckle(c.x, c.y, i + 9) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function hedgeEdge(x0, y0, x1, y1, seedX, seedY) {
    const a = toScreen(x0, y0);
    const b = toScreen(x1, y1);
    const width = TUNING.wallThickness * VIEW.cell;
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.hedgeShadow;
    ctx.lineWidth = width + 5;
    ctx.beginPath(); ctx.moveTo(a.sx, a.sy + 3); ctx.lineTo(b.sx, b.sy + 3); ctx.stroke();
    ctx.strokeStyle = PALETTE.hedge;
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
    ctx.strokeStyle = PALETTE.hedgeTop;
    ctx.lineWidth = width * 0.55;
    ctx.beginPath(); ctx.moveTo(a.sx, a.sy - 2); ctx.lineTo(b.sx, b.sy - 2); ctx.stroke();
    // Leaf speckles along the top of the hedge.
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.5) / 5 + (speckle(seedX, seedY, i) - 0.5) * 0.12;
      const lx = a.sx + (b.sx - a.sx) * t + (speckle(seedX, seedY, i + 20) - 0.5) * 7;
      const ly = a.sy + (b.sy - a.sy) * t - 3 + (speckle(seedX, seedY, i + 30) - 0.5) * 5;
      ctx.fillStyle = speckle(seedX, seedY, i + 40) > 0.72 ? PALETTE.hedgeLight : PALETTE.hedgeTop;
      ctx.beginPath();
      ctx.arc(lx, ly, 2.6 + speckle(seedX, seedY, i + 50) * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHedges(run) {
    for (const c of run.maze.cells) {
      if (c.walls.n) hedgeEdge(c.x, c.y, c.x + 1, c.y, c.x, c.y * 2);
      if (c.walls.w) hedgeEdge(c.x, c.y, c.x, c.y + 1, c.x * 2, c.y);
      if (c.x === run.maze.cols - 1 && c.walls.e) hedgeEdge(c.x + 1, c.y, c.x + 1, c.y + 1, c.x * 2 + 1, c.y);
      if (c.y === run.maze.rows - 1 && c.walls.s) hedgeEdge(c.x, c.y + 1, c.x + 1, c.y + 1, c.x, c.y * 2 + 1);
    }
  }

  function drawGate(gate, now) {
    const cell = VIEW.cell;
    const horiz = gate.dir === 's';
    const cx = gate.x + (horiz ? 0.5 : 1);
    const cy = gate.y + (horiz ? 1 : 0.5);
    const { sx, sy } = toScreen(cx, cy);
    ctx.save();
    ctx.translate(sx, sy);
    if (!horiz) ctx.rotate(Math.PI / 2);
    if (gate.open) ctx.globalAlpha = 0.35;
    // Brass bars across the gap.
    ctx.fillStyle = PALETTE.brassDark;
    ctx.fillRect(-cell / 2, -3, cell, 6);
    ctx.fillStyle = PALETTE.brass;
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(i * (cell / 5) - 2, -11, 4, 22);
      ctx.beginPath();
      ctx.arc(i * (cell / 5), -13, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!gate.open) {
      const pulse = 1 + Math.sin(now * 3) * 0.06;
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#5b4514';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.brass;
      ctx.beginPath(); ctx.arc(0, 0, 7.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5b4514';
      ctx.beginPath(); ctx.arc(0, -1.6, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-1.3, -1, 2.6, 4.6);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function glow(sx, sy, radius, color, alpha) {
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawMoonGate(run, now) {
    const { exit } = run.maze;
    const { sx, sy } = toScreen(exit.x + 0.5, exit.y + 0.5);
    const pulse = 0.85 + Math.sin(now * 2.2) * 0.15;
    glow(sx, sy, 74 * pulse, 'rgba(255,215,106,0.55)', 0.8);
    // Stone arch.
    ctx.strokeStyle = '#8d9bb8';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(sx, sy + 12, 17, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx - 17, sy + 12); ctx.lineTo(sx - 17, sy + 19);
    ctx.moveTo(sx + 17, sy + 12); ctx.lineTo(sx + 17, sy + 19);
    ctx.stroke();
    // The moon itself, waiting in the arch.
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath(); ctx.arc(sx, sy - 2, 11.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(214,178,94,0.5)';
    ctx.beginPath(); ctx.arc(sx - 4, sy - 5, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 4.5, sy + 2, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `700 11px ${SANS}`;
    ctx.textAlign = 'center';
    const labelX = Math.max(view.x + 42, Math.min(view.x + view.w - 42, sx));
    ctx.fillText('MOON GATE', labelX, sy + 34);
  }

  function drawItems(run, now) {
    for (const fly of run.maze.fireflies) {
      if (fly.taken) continue;
      const bob = Math.sin(now * 2.6 + fly.phase) * 0.09;
      const { sx, sy } = toScreen(fly.x + 0.5 + Math.cos(now * 1.7 + fly.phase) * 0.14, fly.y + 0.5 + bob);
      glow(sx, sy, 19, 'rgba(142,246,255,0.75)', 0.9);
      ctx.fillStyle = 'rgba(220,250,255,0.55)';
      ctx.beginPath(); ctx.ellipse(sx - 4.2, sy - 3.4, 3.8, 1.7, -0.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sx + 4.2, sy - 3.4, 3.8, 1.7, 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d9fbff';
      ctx.beginPath(); ctx.arc(sx, sy, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(sx, sy, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    for (const key of run.maze.keys) {
      if (key.taken) continue;
      const { sx, sy } = toScreen(key.x + 0.5, key.y + 0.5 + Math.sin(now * 2.4) * 0.05);
      glow(sx, sy, 26, 'rgba(255,200,80,0.55)', 0.8);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.6 + Math.sin(now * 2) * 0.08);
      ctx.strokeStyle = PALETTE.brass;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(-7, 0, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(13, 0); ctx.stroke();
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(8, 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(13, 8); ctx.stroke();
      ctx.restore();
    }
    for (const flask of run.maze.flasks) {
      if (flask.taken) continue;
      const { sx, sy } = toScreen(flask.x + 0.5, flask.y + 0.56);
      glow(sx, sy - 4, 22, 'rgba(255,157,92,0.5)', 0.7);
      ctx.fillStyle = '#7a4a21';
      ctx.fillRect(sx - 3, sy - 17, 6, 6);
      ctx.fillStyle = PALETTE.oil;
      ctx.beginPath();
      ctx.ellipse(sx, sy - 2, 8.5, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,243,196,0.85)';
      ctx.beginPath();
      ctx.ellipse(sx - 3, sy - 6, 2.6, 4.6, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPathDots(cells, color, radius, alpha) {
    ctx.fillStyle = color;
    for (const c of cells) {
      const { sx, sy } = toScreen(c.x + 0.5, c.y + 0.5);
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFox(run, now) {
    const p = run.player;
    const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 0.055 : Math.sin(now * 2) * 0.02;
    const { sx, sy } = toScreen(p.x, p.y - bob);
    const f = p.facing;
    // Lantern light pool under the fox.
    glow(sx, sy + 8, 56, 'rgba(255,184,77,0.4)', 0.85);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(f, 1);
    // Tail, cream-tipped, swaying as she walks.
    const sway = Math.sin(p.walkPhase * 0.7 + now * 1.4) * 0.16;
    ctx.save();
    ctx.translate(-11, 6);
    ctx.rotate(0.7 + sway);
    ctx.fillStyle = PALETTE.fox;
    ctx.beginPath(); ctx.ellipse(0, 10, 6.5, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.foxCream;
    ctx.beginPath(); ctx.ellipse(0, 19, 5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Body and head.
    ctx.fillStyle = PALETTE.fox;
    ctx.beginPath(); ctx.ellipse(0, 7, 12.5, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.foxCream;
    ctx.beginPath(); ctx.ellipse(3.5, 10.5, 7.5, 6.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.fox;
    ctx.beginPath(); ctx.arc(4, -6, 10.5, 0, Math.PI * 2); ctx.fill();
    // Ears with dark tips.
    for (const ex of [-3.5, 8.5]) {
      ctx.fillStyle = PALETTE.fox;
      ctx.beginPath();
      ctx.moveTo(ex - 4.4, -12.5); ctx.lineTo(ex + 1, -23); ctx.lineTo(ex + 5, -12);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = PALETTE.foxDark;
      ctx.beginPath();
      ctx.moveTo(ex - 1.4, -17.6); ctx.lineTo(ex + 1, -23); ctx.lineTo(ex + 3.2, -17.2);
      ctx.closePath(); ctx.fill();
    }
    // Muzzle, nose, eye.
    ctx.fillStyle = PALETTE.foxCream;
    ctx.beginPath(); ctx.ellipse(11.5, -2.5, 6.4, 4.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#38220f';
    ctx.beginPath(); ctx.arc(17, -4, 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(7.5, -8, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(8.1, -8.7, 0.65, 0, Math.PI * 2); ctx.fill();
    // Scarf.
    ctx.fillStyle = '#2e8f86';
    ctx.beginPath(); ctx.ellipse(3, 2.4, 9.6, 3.6, 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-6.5, 2, 5, 10 + Math.sin(now * 3) * 1.2);
    // The lantern, held ahead.
    const lx = 19;
    const ly = 9 + Math.sin(now * 2.6 + p.walkPhase * 0.5) * 1.4;
    ctx.strokeStyle = PALETTE.foxDark;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(10, 6); ctx.lineTo(lx, ly - 8); ctx.stroke();
    glow(lx, ly, 30, 'rgba(255,210,110,0.85)', 0.95);
    ctx.fillStyle = '#4a3418';
    ctx.fillRect(lx - 5.5, ly - 8, 11, 3);
    ctx.fillRect(lx - 5.5, ly + 6, 11, 3);
    ctx.fillStyle = PALETTE.lanternCore;
    ctx.fillRect(lx - 4, ly - 5, 8, 11);
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath();
    ctx.ellipse(lx, ly + 1, 2.7, 4.2 + Math.sin(now * 9) * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDarkness(run, now) {
    const p = run.player;
    const { sx, sy } = toScreen(p.x, p.y);
    const share = run.oil / TUNING.oilMax;
    const radius = TUNING.lightRadiusEmpty
      + (TUNING.lightRadiusFull - TUNING.lightRadiusEmpty) * Math.pow(share, 0.7)
      + Math.sin(now * 7.3) * 5;
    ctx.save();
    ctx.beginPath();
    ctx.rect(view.x, view.y, view.w, view.h);
    ctx.clip();
    const grad = ctx.createRadialGradient(sx, sy, radius * 0.25, sx, sy, radius);
    grad.addColorStop(0, 'rgba(5,8,20,0)');
    grad.addColorStop(0.62, 'rgba(5,8,20,0.08)');
    grad.addColorStop(1, 'rgba(5,8,20,0.44)');
    ctx.fillStyle = grad;
    ctx.fillRect(view.x, view.y, view.w, view.h);
    ctx.restore();
    // Beacons shine through the dark so the goal is never lost.
    const exit = toScreen(run.maze.exit.x + 0.5, run.maze.exit.y + 0.5);
    glow(exit.sx, exit.sy, 46, 'rgba(255,215,106,0.5)', 0.65);
    for (const fly of run.maze.fireflies) {
      if (fly.taken) continue;
      const s = toScreen(fly.x + 0.5, fly.y + 0.5);
      glow(s.sx, s.sy, 12, 'rgba(142,246,255,0.55)', 0.6);
    }
  }

  function hudChip(x, label, value, color = PALETTE.ink) {
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.inkDim;
    ctx.font = `600 10px ${SANS}`;
    ctx.fillText(label, x, 21);
    ctx.fillStyle = color;
    ctx.font = `700 19px ${SANS}`;
    ctx.fillText(value, x, 44);
    return x + Math.max(64, ctx.measureText(value).width + 30);
  }

  function drawHud(run) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, VIEW.width, VIEW.hudHeight);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, VIEW.hudHeight - 2, VIEW.width, 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.moon;
    ctx.font = `700 19px ${SERIF}`;
    ctx.fillText('Wispwood Maze', 16, 36);
    let x = 196;
    x = hudChip(x, `HEDGE ${run.levelIndex + 1}`, run.spec.name);
    x = hudChip(x, 'TIME', formatTime(run.time));
    x = hudChip(x, 'STEPS', String(run.steps));
    x = hudChip(x, 'FIREFLIES', `${run.firefliesGot}/${run.maze.fireflies.length}`, PALETTE.firefly);
    x = hudChip(x, 'BRASS KEYS', run.keysHeld ? `${run.keysHeld} in paw` : 'none yet', PALETTE.brass);
    // Lantern oil bar.
    ctx.fillStyle = PALETTE.inkDim;
    ctx.font = `600 10px ${SANS}`;
    ctx.fillText('LANTERN OIL', x, 21);
    const barW = 118;
    ctx.fillStyle = '#0c1428';
    ctx.beginPath(); ctx.roundRect(x, 29, barW, 13, 6); ctx.fill();
    const share = run.oil / TUNING.oilMax;
    ctx.fillStyle = share < 0.22 ? PALETTE.danger : PALETTE.lantern;
    if (share > 0.01) {
      ctx.beginPath(); ctx.roundRect(x + 2, 31, (barW - 4) * share, 9, 4); ctx.fill();
    }
    x += barW + 26;
    hudChip(x, 'SCORE', String(run.score), PALETTE.moon);
  }

  function drawMinimap(run) {
    const px = VIEW.width - VIEW.panelWidth;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(px, VIEW.hudHeight, VIEW.panelWidth, VIEW.height - VIEW.hudHeight);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(px, VIEW.hudHeight, 2, VIEW.height - VIEW.hudHeight);
    const mx = px + 18;
    const my = VIEW.hudHeight + 40;
    const mw = VIEW.panelWidth - 36;
    const mh = 216;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `700 14px ${SERIF}`;
    ctx.fillText('Parchment Map', mx, VIEW.hudHeight + 26);
    const pct = Math.round((run.explored.size / (run.maze.cols * run.maze.rows)) * 100);
    ctx.fillStyle = PALETTE.inkDim;
    ctx.font = `600 11px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${pct}% explored`, mx + mw, VIEW.hudHeight + 26);
    ctx.textAlign = 'left';
    // Parchment sheet.
    ctx.fillStyle = PALETTE.parchment;
    ctx.beginPath(); ctx.roundRect(mx - 5, my - 5, mw + 10, mh + 10, 8); ctx.fill();
    ctx.strokeStyle = '#c9ae72';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Fit the hedge's true shape inside the parchment, centred.
    const cellPx = Math.min(mw / run.maze.cols, mh / run.maze.rows);
    const cw = cellPx;
    const ch = cellPx;
    const ox = mx + (mw - cw * run.maze.cols) / 2;
    const oy = my + (mh - ch * run.maze.rows) / 2;
    // Faint dots where the fox has not yet been; ink where she has.
    ctx.fillStyle = 'rgba(91,74,38,0.28)';
    for (const c of run.maze.cells) {
      if (run.explored.has(`${c.x},${c.y}`)) continue;
      ctx.beginPath();
      ctx.arc(ox + (c.x + 0.5) * cw, oy + (c.y + 0.5) * ch, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const c of run.maze.cells) {
      if (!run.explored.has(`${c.x},${c.y}`)) continue;
      ctx.fillStyle = '#e6d29c';
      ctx.fillRect(ox + c.x * cw, oy + c.y * ch, cw + 0.6, ch + 0.6);
    }
    // Compass rose in the parchment's corner.
    ctx.save();
    ctx.translate(mx + 17, my + 17);
    ctx.strokeStyle = 'rgba(91,74,38,0.65)';
    ctx.fillStyle = 'rgba(91,74,38,0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(3.4, 0); ctx.lineTo(0, 11); ctx.lineTo(-3.4, 0);
    ctx.closePath(); ctx.fill();
    ctx.font = `700 9px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -14);
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.strokeStyle = PALETTE.parchmentInk;
    ctx.lineWidth = Math.max(1.4, cw * 0.16);
    ctx.lineCap = 'round';
    for (const c of run.maze.cells) {
      if (!run.explored.has(`${c.x},${c.y}`)) continue;
      const x0 = ox + c.x * cw;
      const y0 = oy + c.y * ch;
      ctx.beginPath();
      if (c.walls.n) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cw, y0); }
      if (c.walls.w) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + ch); }
      if (c.walls.e) { ctx.moveTo(x0 + cw, y0); ctx.lineTo(x0 + cw, y0 + ch); }
      if (c.walls.s) { ctx.moveTo(x0, y0 + ch); ctx.lineTo(x0 + cw, y0 + ch); }
      ctx.stroke();
    }
    // Gates, keys, fireflies the fox has actually seen.
    for (const gate of run.maze.gates.values()) {
      if (!run.explored.has(`${gate.x},${gate.y}`)) continue;
      ctx.fillStyle = gate.open ? '#b7a06a' : '#8a5a12';
      const gx = ox + (gate.x + (gate.dir === 'e' ? 1 : 0.5)) * cw;
      const gy = oy + (gate.y + (gate.dir === 's' ? 1 : 0.5)) * ch;
      ctx.fillRect(gx - 3, gy - 3, 6, 6);
    }
    for (const key of run.maze.keys) {
      if (key.taken || !run.explored.has(`${key.x},${key.y}`)) continue;
      ctx.fillStyle = '#b07d10';
      ctx.beginPath();
      ctx.arc(ox + (key.x + 0.5) * cw, oy + (key.y + 0.5) * ch, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // The Moon Gate is always inked in — the way out is marked.
    const ex = ox + (run.maze.exit.x + 0.5) * cw;
    const ey = oy + (run.maze.exit.y + 0.5) * ch;
    ctx.fillStyle = '#d99a16';
    ctx.beginPath(); ctx.arc(ex, ey, 6.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.parchment;
    ctx.beginPath(); ctx.arc(ex + 2.6, ey - 1.8, 5, 0, Math.PI * 2); ctx.fill();
    // The fox.
    const fx = ox + run.player.x * cw;
    const fy = oy + run.player.y * ch;
    ctx.fillStyle = '#e07b24';
    ctx.strokeStyle = '#fff7e8';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(fx, fy, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    let ty = my + mh + 38;
    ctx.fillStyle = PALETTE.moon;
    ctx.font = `700 13px ${SERIF}`;
    ctx.fillText('Tonight’s errand', mx, ty);
    ty += 19;
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `13px ${SANS}`;
    const closed = [...run.maze.gates.values()].filter((g) => !g.open).length;
    const lines = [
      'Reach the Moon Gate (gold moon).',
      closed ? `${closed} brass gate${closed > 1 ? 's' : ''} still locked — find keys.` : 'Every gate stands open.',
      'Fireflies and oil hide in dead ends.',
      'Wrong turns burn lantern oil.',
    ];
    for (const line of lines) {
      ctx.fillText(line, mx, ty);
      ty += 18;
    }
    ty += 8;
    ctx.fillStyle = PALETTE.moon;
    ctx.font = `700 13px ${SERIF}`;
    ctx.fillText('Controls', mx, ty);
    ty += 19;
    ctx.font = `12.5px ${SANS}`;
    for (const [keys, what] of CONTROLS_TEXT) {
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(keys, mx, ty);
      ctx.fillStyle = PALETTE.inkDim;
      ctx.fillText(what, mx + 118, ty);
      ty += 17;
    }
  }

  function drawMessage(run) {
    if (!run.message || run.time > run.messageUntil) return;
    ctx.font = `600 15px ${SANS}`;
    const w = ctx.measureText(run.message).width + 36;
    const x = view.x + (view.w - w) / 2;
    const y = view.y + 12;
    ctx.fillStyle = 'rgba(10,16,34,0.88)';
    ctx.beginPath(); ctx.roundRect(x, y, w, 36, 18); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.fillText(run.message, view.x + view.w / 2, y + 23);
    ctx.textAlign = 'left';
  }

  function drawTitle(run, now) {
    drawNightSky(now);
    // Big moon and hedge silhouette.
    glow(800, 128, 190, 'rgba(255,233,168,0.5)', 0.9);
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath(); ctx.arc(800, 128, 62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(214,178,94,0.45)';
    ctx.beginPath(); ctx.arc(778, 108, 11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(826, 148, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.hedgeShadow;
    for (let i = 0; i < 26; i++) {
      const hx = i * 42 + speckle(i, 3, 1) * 18;
      const hh = 92 + speckle(i, 3, 2) * 66;
      ctx.beginPath();
      ctx.ellipse(hx, VIEW.height - hh / 2 + 26, 40, hh / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.hedge;
    for (let i = 0; i < 26; i++) {
      const hx = i * 42 + 20 + speckle(i, 9, 1) * 16;
      const hh = 66 + speckle(i, 9, 2) * 48;
      ctx.beginPath();
      ctx.ellipse(hx, VIEW.height - hh / 2 + 30, 34, hh / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Drifting fireflies.
    for (let i = 0; i < 34; i++) {
      const fx = (speckle(i, 21, 1) * VIEW.width + Math.sin(now * 0.4 + i) * 22 + VIEW.width) % VIEW.width;
      const fy = 90 + speckle(i, 21, 2) * 400 + Math.cos(now * 0.6 + i * 2) * 14;
      glow(fx, fy, 13, 'rgba(142,246,255,0.6)', 0.7);
      ctx.fillStyle = '#eaffff';
      ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.moon;
    ctx.font = `700 76px ${SERIF}`;
    ctx.fillText('Wispwood Maze', 430, 168);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `italic 20px ${SERIF}`;
    ctx.fillText('A little fox, a lantern, and the way out of the hedge', 430, 206);
    ctx.font = `16px ${SANS}`;
    ctx.fillStyle = PALETTE.inkDim;
    const lines = [
      'Find the Moon Gate before your lantern oil runs dry.',
      'Brass keys open gates · fireflies hide in dead ends · the map inks itself as you explore.',
      'W A S D or arrows to walk — or click where the fox should go.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 430, 262 + i * 27));
    // The fox, waiting with her lantern (reuse the world sprite).
    const keep = { ...run.player };
    run.player = { x: 0, y: 0, facing: 1, walkPhase: 0, moving: false };
    const savedCam = { camX, camY };
    camX = -430 / VIEW.cell;
    camY = -(VIEW.hudHeight + 356) / VIEW.cell;
    ctx.save();
    ctx.translate(430, 0);
    ctx.scale(2.1, 2.1);
    ctx.translate(-430, -196);
    drawFox(run, now);
    ctx.restore();
    camX = savedCam.camX;
    camY = savedCam.camY;
    run.player = keep;
    const pulse = 0.72 + Math.sin(now * 3) * 0.28;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.lanternCore;
    ctx.font = `700 22px ${SANS}`;
    ctx.fillText('Press ENTER or click to begin', 430, 508);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function star(cx, cy, r, filled) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 ? r * 0.46 : r;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = filled ? PALETTE.moonGlow : 'rgba(169,184,216,0.35)';
    ctx.fill();
  }

  function drawClearCard(run, now, isGame) {
    ctx.fillStyle = 'rgba(6,10,24,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const stats = run.clearStats;
    const cardW = 470;
    const cardH = isGame ? 408 : 372;
    const x = (VIEW.width - cardW) / 2;
    const y = (VIEW.height - cardH) / 2;
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 18); ctx.fill();
    ctx.strokeStyle = PALETTE.moonGlow;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.moon;
    ctx.font = `700 34px ${SERIF}`;
    ctx.fillText(isGame ? 'The Moon Is Yours' : 'Through the Hedge!', VIEW.width / 2, y + 58);
    ctx.fillStyle = PALETTE.inkDim;
    ctx.font = `italic 15px ${SERIF}`;
    ctx.fillText(
      isGame ? 'Four hedges crossed — the deepwood still beckons.'
        : `${run.spec.name} crossed. The next hedge grows taller…`,
      VIEW.width / 2, y + 86);
    for (let i = 0; i < 3; i++) {
      star(VIEW.width / 2 + (i - 1) * 62, y + 128, 24, stats && i < stats.stars);
    }
    const rows = [
      ['Time', formatTime(stats.time)],
      ['Steps', String(stats.steps)],
      ['Fireflies', `${stats.fireflies} / ${stats.firefliesTotal}`],
      ['Score', String(stats.score)],
    ];
    if (isGame) rows.push(['All hedges', `${formatTime(run.totalTime)} · ${run.totalFireflies} fireflies`]);
    ctx.font = `16px ${SANS}`;
    rows.forEach(([label, value], i) => {
      const ry = y + 182 + i * 32;
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.inkDim;
      ctx.fillText(label, x + 86, ry);
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `700 16px ${SANS}`;
      ctx.fillText(value, x + cardW - 86, ry);
      ctx.font = `16px ${SANS}`;
    });
    const pulse = 0.75 + Math.sin(now * 3) * 0.25;
    ctx.globalAlpha = pulse;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.lanternCore;
    ctx.font = `700 18px ${SANS}`;
    ctx.fillText(isGame ? 'ENTER — wander the Deepwood' : 'ENTER — next hedge', VIEW.width / 2, y + cardH - 30);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6,10,24,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.moon;
    ctx.font = `700 44px ${SERIF}`;
    ctx.fillText('Paused', VIEW.width / 2, VIEW.height / 2 - 8);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `16px ${SANS}`;
    ctx.fillText('The lantern waits. Press P to walk on.', VIEW.width / 2, VIEW.height / 2 + 28);
    ctx.textAlign = 'left';
  }

  function draw(run, now) {
    if (run.screen === 'title') {
      drawTitle(run, now);
      return;
    }
    updateCamera(run);
    drawNightSky(now);
    ctx.save();
    if (run.shake > 0.02) {
      ctx.translate((Math.random() - 0.5) * run.shake * 5, (Math.random() - 0.5) * run.shake * 5);
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(view.x, view.y, view.w, view.h);
    ctx.clip();
    drawFloors(run);
    if (run.hoverPath && run.hoverPath.length > 1) {
      drawPathDots(run.hoverPath.slice(1), '#ffffff', 3.4, 0.4);
    }
    if (run.path && run.path.length) {
      drawPathDots(run.path, PALETTE.lanternCore, 3.8, 0.75);
    }
    if (run.hintPath && run.time < run.hintUntil) {
      const fade = Math.min(1, (run.hintUntil - run.time) / 0.6);
      run.hintPath.forEach((c, i) => {
        const tw = 0.55 + 0.45 * Math.sin(now * 6 - i * 0.7);
        drawPathDots([c], PALETTE.firefly, 4.6, 0.85 * fade * tw);
      });
    }
    drawItems(run, now);
    drawHedges(run);
    drawMoonGate(run, now);
    for (const gate of run.maze.gates.values()) drawGate(gate, now);
    drawFox(run, now);
    drawDarkness(run, now);
    drawParticles(ctx, toScreen, VIEW.cell);
    ctx.restore();
    ctx.restore();
    drawHud(run);
    drawMinimap(run);
    drawMessage(run);
    if (run.screen === 'paused') drawPaused();
    if (run.screen === 'levelClear') drawClearCard(run, now, false);
    if (run.screen === 'gameClear') drawClearCard(run, now, true);
  }

  return { draw, screenToCell };
}
