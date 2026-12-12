// A small particle pool: pickup sparkles, gate dust, win confetti and
// the ambient motes that drift through the lantern light. Positions
// are in cell units so particles live in the world, not on the screen.

const pool = [];
const MAX = 420;

export function spawnBurst(x, y, { count = 14, color = '#ffd76a', speed = 1.6, life = 0.7, size = 0.05, gravity = -0.4 } = {}) {
  for (let i = 0; i < count && pool.length < MAX; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    pool.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 0.4,
      life: life * (0.6 + Math.random() * 0.7),
      age: 0,
      size: size * (0.7 + Math.random() * 0.8),
      color,
      gravity,
      drift: false,
    });
  }
}

export function spawnMote(x, y) {
  if (pool.length >= MAX) return;
  pool.push({
    x, y,
    vx: (Math.random() - 0.5) * 0.12,
    vy: -0.05 - Math.random() * 0.1,
    life: 2.6 + Math.random() * 2,
    age: 0,
    size: 0.025 + Math.random() * 0.03,
    color: '#ffe9a8',
    gravity: 0,
    drift: true,
  });
}

export function updateParticles(dt) {
  for (let i = pool.length - 1; i >= 0; i--) {
    const p = pool[i];
    p.age += dt;
    if (p.age >= p.life) {
      pool.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    if (p.drift) p.vx += Math.sin(p.age * 2.1 + p.y * 3) * 0.05 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

// toScreen converts world cell units to canvas pixels.
export function drawParticles(ctx, toScreen, cellPx) {
  for (const p of pool) {
    const fade = 1 - p.age / p.life;
    const { sx, sy } = toScreen(p.x, p.y);
    ctx.globalAlpha = Math.min(1, fade * 1.4) * 0.9;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(1, p.size * cellPx), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function clearParticles() {
  pool.length = 0;
}
