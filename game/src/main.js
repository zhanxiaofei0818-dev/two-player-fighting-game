// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, character select, fight and paused.
//
// ?seed=N fixes the CPU's decisions. ?shot=start|select|play|special|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { RECORD_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, PHASE_FIGHT, PHASE_MATCH_END } from './world.js';
import {
  ACTION_BACK, ACTION_CONFIRM, ACTION_MODE_CPU, ACTION_MODE_VERSUS, ACTION_MUTE,
  ACTION_PAUSE, createInput,
} from './input.js';
import { createSound } from './sound.js';
import { createRenderer, SCREEN_FIGHT, SCREEN_PAUSED, SCREEN_SELECT, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
const CHAR_ORDER = ['ember', 'gale'];

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const sound = createSound();
const world = createWorld(createRandom(seed), sound);
const renderer = createRenderer(canvas);
const input = createInput(canvas);

function readRecord() {
  try {
    return JSON.parse(window.localStorage.getItem(RECORD_KEY) ?? '{}') || {};
  } catch {
    return {};
  }
}

function saveRecord(record) {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(record));
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

// Screen readers (and anyone watching the page's text) hear the screen changes.
function announce(message) {
  status.textContent = message;
}

const ui = {
  mode: 'versus',
  picks: [
    { cursor: 0, locked: false, char: 'ember', alt: false },
    { cursor: 1, locked: false, char: 'gale', alt: false },
  ],
  record: readRecord(),
  muted: false,
};

let screen = SCREEN_TITLE;
let prevMove = [0, 0];
let lastPhase = world.state.phase;

function syncPicks() {
  for (let i = 0; i < 2; i += 1) {
    ui.picks[i].char = CHAR_ORDER[ui.picks[i].cursor];
  }
  ui.picks[1].alt = ui.picks[0].char === ui.picks[1].char;
  ui.picks[0].alt = false;
}

function startMatch() {
  syncPicks();
  const picks = ui.picks.map((p) => ({ char: p.char, alt: p.alt }));
  world.reset(ui.mode, picks);
  screen = SCREEN_FIGHT;
  lastPhase = world.state.phase;
  announce(`Round 1. ${world.state.fighters[0].name} versus ${world.state.fighters[1].name}. Fight!`);
}

function toTitle() {
  screen = SCREEN_TITLE;
  world.reset('versus', [{ char: 'ember', alt: false }, { char: 'gale', alt: false }]);
  announce('Ember Clash title screen.');
}

function toSelect(mode) {
  ui.mode = mode;
  ui.picks = [
    { cursor: 0, locked: false, char: 'ember', alt: false },
    { cursor: 1, locked: false, char: 'gale', alt: false },
  ];
  prevMove = [0, 0];
  if (mode === 'cpu') {
    // The CPU takes the other fighter automatically.
    ui.picks[1].cursor = 1;
    ui.picks[1].locked = true;
  }
  screen = SCREEN_SELECT;
  announce(mode === 'cpu' ? 'Choose your fighter. The CPU takes the other.' : 'Choose your fighters.');
}

function recordResult() {
  const rec = ui.record;
  if (world.state.mode === 'cpu') {
    if (world.state.matchWinner === 0) rec.cpuWins = (rec.cpuWins || 0) + 1;
  } else {
    rec.versusPlayed = (rec.versusPlayed || 0) + 1;
  }
  ui.record = rec;
  saveRecord(rec);
}

function runShot(name) {
  const scene = stageShot(name, world);
  if (scene.ui) ui.picks = scene.ui.picks;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, ui, world.state.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();

  window.addEventListener('keydown', () => sound.ensure(), { once: false });
  window.addEventListener('pointerdown', () => sound.ensure(), { once: false });
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyQ' && screen === SCREEN_PAUSED) toTitle();
  });

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const [p0, p1] = input.sample();
    const actions = input.takeActions();

    if (actions & ACTION_MUTE) {
      ui.muted = sound.toggleMute();
    }

    if (screen === SCREEN_TITLE) {
      world.ambient(elapsed);
      if (actions & ACTION_MODE_CPU) {
        sound.select();
        toSelect('cpu');
      } else if (actions & ACTION_MODE_VERSUS || actions & ACTION_CONFIRM) {
        sound.select();
        toSelect('versus');
      }
    } else if (screen === SCREEN_SELECT) {
      world.ambient(elapsed);
      const moves = [p0.move, p1.move];
      for (let i = 0; i < 2; i += 1) {
        if (ui.picks[i].locked) continue;
        if (moves[i] !== 0 && prevMove[i] === 0) {
          ui.picks[i].cursor = (ui.picks[i].cursor + (moves[i] > 0 ? 1 : CHAR_ORDER.length - 1)) % CHAR_ORDER.length;
          sound.select();
        }
        prevMove[i] = moves[i];
      }
      if (!ui.picks[0].locked && p0.light) {
        ui.picks[0].locked = true;
        sound.select();
      }
      if (!ui.picks[1].locked && ui.mode === 'versus' && p1.light) {
        ui.picks[1].locked = true;
        sound.select();
      }
      if (actions & ACTION_BACK) toTitle();
      if (ui.picks[0].locked && ui.picks[1].locked) startMatch();
    } else if (screen === SCREEN_FIGHT) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else {
        accumulator += elapsed;
        while (accumulator >= STEP) {
          world.step(STEP, [p0, p1]);
          accumulator -= STEP;
          if (world.state.phase !== lastPhase) {
            if (world.state.phase === PHASE_FIGHT && lastPhase !== PHASE_FIGHT) announce('Fight!');
            if (world.state.phase === PHASE_MATCH_END) {
              const w = world.state.fighters[world.state.matchWinner];
              announce(`${w.name} wins the match! Press Enter for a rematch.`);
              recordResult();
            }
            lastPhase = world.state.phase;
          }
        }
        if (world.state.phase === PHASE_MATCH_END) {
          if (actions & ACTION_CONFIRM) startMatch();
          else if (actions & ACTION_BACK) toTitle();
        }
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & ACTION_PAUSE || actions & ACTION_BACK || actions & ACTION_CONFIRM) {
        screen = SCREEN_FIGHT;
        last = performance.now();
        announce('Resumed.');
      }
    }

    renderer.draw(world.state, screen, ui, now / 1000);
  }

  requestAnimationFrame(frame);
}

if (shot) {
  runShot(shot);
} else {
  runGame();
}

// Tests and the shot scripts drive the game through this handle.
window.__game = {
  world,
  get state() { return world.state; },
  get screen() { return screen; },
  startMatch,
  toTitle,
  toSelect,
  version: 'ember-clash-1.0',
};
