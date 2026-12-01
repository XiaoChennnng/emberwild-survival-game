// Keyboard and pointer input for Emberwild. Held keys steer; one-shot presses
// (start, pause, eat, build, attack, mute) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost or counted twice.
// The mouse aims the axe and picks build spots.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_BUILD_FIRE = 8;
export const ACTION_BUILD_SHELTER = 16;
export const ACTION_BUILD_WALL = 32;
export const ACTION_ATTACK = 64;
export const ACTION_MUTE = 128;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let gather = false;
  let actions = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseDown = false;

  function key(code, isDown, repeat) {
    if (UP.has(code)) up = isDown;
    else if (DOWN.has(code)) down = isDown;
    else if (LEFT.has(code)) left = isDown;
    else if (RIGHT.has(code)) right = isDown;
    else if (code === 'KeyE') gather = isDown;
    else if (isDown && !repeat) {
      if (CONFIRM.has(code)) actions |= ACTION_CONFIRM;
      else if (PAUSE.has(code)) actions |= ACTION_PAUSE;
      else if (code === 'KeyQ') actions |= ACTION_EAT;
      else if (code === 'Digit1') actions |= ACTION_BUILD_FIRE;
      else if (code === 'Digit2') actions |= ACTION_BUILD_SHELTER;
      else if (code === 'Digit3') actions |= ACTION_BUILD_WALL;
      else if (code === 'KeyM') actions |= ACTION_MUTE;
    }
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      // Space is both confirm and attack; the loop decides by screen.
      actions |= ACTION_ATTACK;
    }
    key(event.code, true, event.repeat);
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code) || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => key(event.code, false));
  window.addEventListener('blur', () => {
    up = down = left = right = gather = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const r = canvas.getBoundingClientRect();
    mouseX = event.clientX - r.left;
    mouseY = event.clientY - r.top;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const r = canvas.getBoundingClientRect();
    mouseX = event.clientX - r.left;
    mouseY = event.clientY - r.top;
    mouseDown = true;
    actions |= ACTION_CONFIRM | ACTION_ATTACK;
  });
  canvas.addEventListener('pointerup', () => { mouseDown = false; });

  return {
    move() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    gatherHeld() { return gather; },
    mouse() { return { x: mouseX, y: mouseY, down: mouseDown }; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
