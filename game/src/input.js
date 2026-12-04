// Keyboard and pointer input. Held keys give a thrust vector; one-shot
// presses (start, restart, pause, scan) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never
// counted twice. A click on the map sets the autopilot target; a click on a
// site in scan range scans it.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_RESTART = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const SCAN = new Set(['KeyE']);

export function createInput(canvas, onTarget) {
  const keys = { up: false, down: false, left: false, right: false };
  let actions = 0;
  let pointer = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) keys.up = true;
    else if (DOWN.has(event.code)) keys.down = true;
    else if (LEFT.has(event.code)) keys.left = true;
    else if (RIGHT.has(event.code)) keys.right = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (RESTART.has(event.code)) { if (!event.repeat) actions |= ACTION_RESTART; }
    else if (SCAN.has(event.code)) { if (!event.repeat) actions |= ACTION_SCAN; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) keys.up = false;
    else if (DOWN.has(event.code)) keys.down = false;
    else if (LEFT.has(event.code)) keys.left = false;
    else if (RIGHT.has(event.code)) keys.right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    keys.up = false; keys.down = false; keys.left = false; keys.right = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    pointer = { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
    if (onTarget) onTarget(pointer.x, pointer.y);
    else actions |= ACTION_CONFIRM;
  });

  return {
    keys,
    /** The held-key thrust vector, or null when no key is held. */
    thrustVector() {
      const x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      const mag = Math.hypot(x, y);
      if (mag === 0) return null;
      return { x: x / mag, y: y / mag };
    },
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last pointer position in field coordinates, or null. */
    takePointer() {
      const taken = pointer;
      pointer = null;
      return taken;
    },
    /** Queue a scan from the S key (S is also "down" — scan wins on keyup). */
    queueScan() { actions |= ACTION_SCAN; },
  };
}
