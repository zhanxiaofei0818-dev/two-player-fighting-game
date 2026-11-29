// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 640, minX: 70, maxX: 1210 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const GRAVITY = 2400;
export const JUMP_VELOCITY = 880;
export const WALK_SPEED = 330;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_ROUNDS = 5;
export const SUDDEN_DEATH_TIME = 30;

export const FIGHTER = {
  height: 150,
  halfWidth: 30,
  minGap: 62,
  maxHp: 100,
  maxMeter: 100,
  specialCost: 25,
};

/** Attacks: times in seconds, ranges in pixels, damage in HP. */
export const ATTACKS = {
  light:   { startup: 0.07, active: 0.09, recover: 0.13, damage: 7,  range: 102, knockback: 170, stun: 0.32, meterGain: 9 },
  heavy:   { startup: 0.16, active: 0.10, recover: 0.26, damage: 13, range: 118, knockback: 330, stun: 0.50, meterGain: 13 },
  special: { startup: 0.18, active: 0.05, recover: 0.30, damage: 12, range: 0,   knockback: 260, stun: 0.45, meterGain: 0 },
};

export const PROJECTILE = { speed: 540, radius: 15, life: 2.2 };

export const CHARS = {
  ember: {
    id: 'ember',
    name: 'Ember',
    title: 'The Cinder Fist',
    specialName: 'Ember Bolt',
    desc: 'A brawler who fights with wildfire. Fast fists, a heavy boot, and a bolt of flame.',
    skin: '#f0c297',
    gi: '#c62f2f',
    giDark: '#8e1f1f',
    trim: '#ffb347',
    hair: '#ff7a1a',
    accent: '#ff9d00',
    glow: '#ff6a00',
    speed: 1.0,
    special: { speed: 540, damage: 12, radius: 15, count: 1 },
  },
  gale: {
    id: 'gale',
    name: 'Gale',
    title: 'The Storm Dancer',
    specialName: 'Gale Shot',
    desc: 'A swift striker who rides the wind. Long reach, quick feet, and a cutting gust.',
    skin: '#eec39a',
    gi: '#1f7a8c',
    giDark: '#14586a',
    trim: '#7fe3d0',
    hair: '#2e4a6b',
    accent: '#37c8e8',
    glow: '#2ec4ff',
    speed: 1.08,
    special: { speed: 620, damage: 10, radius: 13, count: 1 },
  },
  volt: {
    id: 'volt',
    name: 'Volt',
    title: 'The Storm Dynamo',
    specialName: 'Volt Surge',
    desc: 'A live wire who fights at full voltage. Fastest on his feet, and his surge throws two bolts at once.',
    skin: '#eec39a',
    gi: '#d9a400',
    giDark: '#8a6d00',
    trim: '#2e2a4a',
    hair: '#ffe14d',
    accent: '#ffd21a',
    glow: '#ffe14d',
    speed: 1.15,
    special: { speed: 760, damage: 8, radius: 11, count: 2 },
  },
};

/** Arcade ladder: stage opponent + CPU level. Stage 1 is Easy, 2 Normal, 3 Hard. */
export const LADDER_STAGES = [
  { char: 'gale', ai: 'weak', label: 'EASY' },
  { char: 'volt', ai: 'strong', label: 'NORMAL' },
  { char: 'ember', ai: 'brutal', label: 'HARD' },
];

/** Alt palette used when both players pick the same fighter. */
export const ALT_PALETTE = {
  ember: { gi: '#7a3fd1', giDark: '#542a94', trim: '#e8b4ff', hair: '#c9a0ff', accent: '#b06bff', glow: '#a55cff' },
  gale: { gi: '#b3541e', giDark: '#7d3712', trim: '#ffd27f', hair: '#5b3a1e', accent: '#ff8c42', glow: '#ff7b24' },
  volt: { gi: '#0e7a6b', giDark: '#095144', trim: '#ffd27f', hair: '#7fe3d0', accent: '#2ec4b6', glow: '#2ec4b6' },
};

export const PALETTE = {
  backdrop: '#14101c',
  skyTop: '#241a33',
  skyMid: '#4a2b4a',
  skyLow: '#8a4636',
  sun: '#ffb347',
  mountainFar: '#2c2140',
  mountainNear: '#1d1530',
  platform: '#3a3348',
  platformTop: '#4d4560',
  platformEdge: '#241d33',
  lantern: '#ffcf5c',
  text: '#f5efe6',
  muted: '#b9aec9',
  panel: 'rgba(20, 14, 32, 0.82)',
  panelEdge: '#6b5a8c',
  hpBack: '#2a2138',
  hpGhost: '#ffffff',
  meterBack: '#241c33',
  timerRing: '#ffd27f',
  ko: '#ff5340',
  gold: '#ffd27f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'ember-clash.record';
