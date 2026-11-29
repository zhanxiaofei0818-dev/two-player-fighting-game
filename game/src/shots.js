// The screenshot scenes behind ?shot=start|select|play|special|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by the same CPU
// opponent real players face, so the frame is what a short game really looks like and the
// same seed always gives the same frame.
import { STEP } from './config.js';
import { PHASE_FIGHT, PHASE_KO, PHASE_MATCH_END } from './world.js';
import { SCREEN_FIGHT, SCREEN_SELECT, SCREEN_TITLE } from './render.js';

const IDLE = { move: 0, jump: false, block: false, light: false, heavy: false, special: false };
const PLAY_SECONDS = 9;

/** Skip the round intro and go straight to fighting. */
function skipIntro(world) {
  world.state.phase = PHASE_FIGHT;
  world.state.phaseT = 0;
  world.state.banner = null;
}

/** Set `world` to the named scene and return the screen to draw and the select-screen UI. */
export function stageShot(name, world) {
  const picks = [{ char: 'ember', alt: false }, { char: 'gale', alt: false }];
  if (name === 'select') {
    world.reset('versus', picks);
    return {
      screen: SCREEN_SELECT,
      ui: {
        picks: [
          { cursor: 2, locked: true, char: 'volt', alt: false },
          { cursor: 1, locked: false, char: 'gale', alt: false },
        ],
      },
    };
  }
  if (name === 'play') {
    world.reset('versus', [{ char: 'volt', alt: false }, { char: 'gale', alt: false }]);
    world.state.fighters[0].cpu = true;
    world.state.fighters[1].cpu = true;
    skipIntro(world);
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      world.step(STEP, [IDLE, IDLE]);
      if (world.state.phase === PHASE_MATCH_END) break;
    }
    return { screen: SCREEN_FIGHT, ui: null };
  }
  if (name === 'special') {
    world.reset('versus', [{ char: 'volt', alt: false }, { char: 'gale', alt: false }]);
    skipIntro(world);
    // Walk both fighters to mid-range, then have them loose their specials together.
    // (Driven by hand here, not by the CPU: a CPU fighter ignores crafted input.)
    // Volt's surge throws two bolts at once.
    const f0 = world.state.fighters[0];
    const f1 = world.state.fighters[1];
    f0.x = 470;
    f1.x = 810;
    f0.meter = 100;
    f1.meter = 100;
    const special = { ...IDLE, special: true };
    world.step(STEP, [special, special]);
    for (let i = 0; i < 16; i += 1) world.step(STEP, [IDLE, IDLE]);
    return { screen: SCREEN_FIGHT, ui: null };
  }
  if (name === 'end') {
    world.reset('versus', picks);
    world.state.fighters[0].cpu = true;
    world.state.fighters[1].cpu = true;
    world.state.fighters[1].aiLevel = 'weak';
    skipIntro(world);
    for (let i = 0; i < 600 / STEP; i += 1) {
      world.step(STEP, [IDLE, IDLE]);
      if (world.state.phase === PHASE_KO || world.state.phase === PHASE_MATCH_END) break;
    }
    return { screen: SCREEN_FIGHT, ui: null };
  }
  // Default: the title screen, fighters posing on the platform.
  world.reset('versus', picks);
  return { screen: SCREEN_TITLE, ui: null };
}
