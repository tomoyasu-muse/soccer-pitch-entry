// Keyboard and mouse state, read once per frame. Keys are tracked by code
// so WASD and arrows both work, and a mouse click is queued as a shot.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    /** Mouse position in logical pitch coordinates (updated on move). */
    mouseX: 640,
    mouseY: 360,
    /** True for one frame after a click. */
    clicked: false,
    /** Edge-triggered presses, consumed by the game loop each frame. */
    pressed: new Set(),
  };

  const KEYMAP = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    Space: 'shoot',
    KeyX: 'pass',
    ShiftLeft: 'sprint',
    ShiftRight: 'sprint',
    KeyP: 'pause',
    KeyR: 'restart',
    KeyM: 'mute',
    Enter: 'confirm',
  };

  function codeOf(e) {
    return KEYMAP[e.code] ?? null;
  }

  window.addEventListener('keydown', (e) => {
    const action = codeOf(e);
    if (!action) return;
    if (action === 'shoot' || action === 'confirm') e.preventDefault();
    if (!e.repeat) state.pressed.add(action);
    keys.add(action);
  });
  window.addEventListener('keyup', (e) => {
    const action = codeOf(e);
    if (action) keys.delete(action);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    state.mouseX = (e.clientX - rect.left) * scaleX;
    state.mouseY = (e.clientY - rect.top) * scaleY;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    state.mouseX = (e.clientX - rect.left) * (1280 / rect.width);
    state.mouseY = (e.clientY - rect.top) * (720 / rect.height);
    state.clicked = true;
    state.pressed.add('confirm');
  });

  return state;
}

/** Direction from the movement keys, normalised, or null when idle. */
export function moveDirection(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('left')) x -= 1;
  if (input.keys.has('right')) x += 1;
  if (input.keys.has('up')) y -= 1;
  if (input.keys.has('down')) y += 1;
  if (x === 0 && y === 0) return null;
  const len = Math.hypot(x, y);
  return { x: x / len, y: y / len };
}

/** True once for a key pressed since the last frame; consumes the press. */
export function wasPressed(input, action) {
  if (!input.pressed.has(action)) return false;
  input.pressed.delete(action);
  return true;
}

/** Clear all edge presses at the end of a frame. */
export function endFrame(input) {
  input.pressed.clear();
  input.clicked = false;
}
