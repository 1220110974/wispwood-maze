// Keyboard and mouse, translated into intentions. The fox walks with
// WASD/arrows or by clicking a spot in the hedge; the hover preview
// shows the route she would take before you commit to it.

const KEY_DIRS = {
  KeyW: { x: 0, y: -1 },
  ArrowUp: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

export function createInput(canvas, { onAction, onClickCell, onHoverCell }) {
  const held = new Set();

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code] || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    onAction(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      px: ((event.clientX - rect.left) / rect.width) * canvas.width,
      py: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const { px, py } = canvasPoint(event);
    onClickCell(px, py);
  });
  canvas.addEventListener('pointermove', (event) => {
    const { px, py } = canvasPoint(event);
    onHoverCell(px, py);
  });

  return {
    // Current walk intention from held keys, or null when idle.
    intent() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const dir = KEY_DIRS[code];
        if (dir) {
          x += dir.x;
          y += dir.y;
        }
      }
      return x || y ? { x, y } : null;
    },
  };
}
