// Keyboard input for two local players. Held keys give movement and blocking; presses
// (jump, attacks, menu keys) are queued as one-shot edges and taken once by the loop, so a
// press between two frames is never lost and never counted twice.
//
// Player 1: A/D move, W jump, S block, F punch, G kick, H special.
// Player 2: Arrow keys move/jump/block, K punch, L kick, Semicolon special.
// Shared: 1/2 choose a mode on the title screen, Enter confirm, P pause, M mute, Esc back.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_BACK = 8;
export const ACTION_MODE_CPU = 16;
export const ACTION_MODE_VERSUS = 32;
export const ACTION_DIFF_1 = 64;
export const ACTION_DIFF_2 = 128;
export const ACTION_DIFF_3 = 256;

const P1 = {
  left: new Set(['KeyA']),
  right: new Set(['KeyD']),
  jump: new Set(['KeyW']),
  block: new Set(['KeyS']),
  light: new Set(['KeyF']),
  heavy: new Set(['KeyG']),
  special: new Set(['KeyH']),
};

const P2 = {
  left: new Set(['ArrowLeft']),
  right: new Set(['ArrowRight']),
  jump: new Set(['ArrowUp']),
  block: new Set(['ArrowDown']),
  light: new Set(['KeyK']),
  heavy: new Set(['KeyL']),
  special: new Set(['Semicolon']),
};

const CONFIRM = new Set(['Enter', 'Space', 'NumpadEnter']);
const PAUSE = new Set(['KeyP']);
const MUTE = new Set(['KeyM']);
const BACK = new Set(['Escape']);
const MODE_CPU = new Set(['Digit1']);
const MODE_VERSUS = new Set(['Digit2']);
const DIFF_3 = new Set(['Digit3']);

function blankPlayer() {
  return { move: 0, jump: false, block: false, light: false, heavy: false, special: false };
}

export function createInput(target) {
  const held = [new Set(), new Set()];
  const pressed = [new Set(), new Set()];
  let actions = 0;

  function playerOf(code) {
    if (P1.left.has(code) || P1.right.has(code) || P1.jump.has(code) || P1.block.has(code)
      || P1.light.has(code) || P1.heavy.has(code) || P1.special.has(code)) return 0;
    if (P2.left.has(code) || P2.right.has(code) || P2.jump.has(code) || P2.block.has(code)
      || P2.light.has(code) || P2.heavy.has(code) || P2.special.has(code)) return 1;
    return -1;
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    const p = playerOf(code);
    if (p >= 0) {
      const map = p === 0 ? P1 : P2;
      if (map.left.has(code) || map.right.has(code) || map.block.has(code)) held[p].add(code);
      if (!event.repeat) {
        if (map.jump.has(code) || map.light.has(code) || map.heavy.has(code) || map.special.has(code)) {
          pressed[p].add(code);
        }
      }
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(code)) { if (!event.repeat) actions |= ACTION_CONFIRM; event.preventDefault(); }
    else if (PAUSE.has(code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (MUTE.has(code)) { if (!event.repeat) actions |= ACTION_MUTE; }
    else if (BACK.has(code)) { if (!event.repeat) actions |= ACTION_BACK; }
    else if (MODE_CPU.has(code)) { if (!event.repeat) actions |= ACTION_MODE_CPU | ACTION_DIFF_1; }
    else if (MODE_VERSUS.has(code)) { if (!event.repeat) actions |= ACTION_MODE_VERSUS | ACTION_DIFF_2; }
    else if (DIFF_3.has(code)) { if (!event.repeat) actions |= ACTION_DIFF_3; }
  });
  window.addEventListener('keyup', (event) => {
    const p = playerOf(event.code);
    if (p >= 0) held[p].delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held[0].clear();
    held[1].clear();
    pressed[0].clear();
    pressed[1].clear();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  function samplePlayer(p) {
    const map = p === 0 ? P1 : P2;
    const out = blankPlayer();
    const has = (set, code) => set.has(code);
    const left = [...held[p]].some((c) => map.left.has(c));
    const right = [...held[p]].some((c) => map.right.has(c));
    out.move = (right ? 1 : 0) - (left ? 1 : 0);
    out.block = [...held[p]].some((c) => map.block.has(c));
    out.jump = [...pressed[p]].some((c) => map.jump.has(c));
    out.light = [...pressed[p]].some((c) => map.light.has(c));
    out.heavy = [...pressed[p]].some((c) => map.heavy.has(c));
    out.special = [...pressed[p]].some((c) => map.special.has(c));
    pressed[p].clear();
    return out;
  }

  return {
    /** One snapshot for both players; edge presses are consumed by this call. */
    sample() {
      return [samplePlayer(0), samplePlayer(1)];
    },
    /** The one-shot menu presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
