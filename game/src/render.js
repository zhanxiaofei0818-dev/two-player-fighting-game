// Everything on screen: the arena, the two fighters (vector-drawn, posed per state),
// the HUD (health, timer, rounds, meter) and the title / select / pause overlays.
// The renderer only paints `state`; it never changes it.

import { ALT_PALETTE, ATTACKS, CHARS, FIELD, FIGHTER, LADDER_STAGES, PALETTE, FONT } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_KO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SELECT = 'select';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_PAUSED = 'paused';

const CHAR_ORDER = ['ember', 'gale', 'volt'];

function aiLabel(level) {
  return level === 'weak' ? 'EASY' : level === 'brutal' ? 'HARD' : 'NORMAL';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x0, y0, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** Draw one fighter. (x, y) is the feet position; `scale` zooms the figure. */
export function drawFighter(ctx, f, time, scale = 1) {
  const d = f.facing;
  const p = f.palette;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(d * scale, scale);
  if (f.state === 'ko') {
    // Lying flat: rotate the standing figure onto the ground.
    ctx.translate(0, -10);
    ctx.rotate(-Math.PI / 2 + 0.06);
    ctx.translate(0, 0);
  }
  const bob = f.state === 'idle' ? Math.sin(time * 3 + f.index * 2) * 2 : 0;
  const bounce = f.state === 'win' ? Math.abs(Math.sin(time * 5)) * -6 : 0;
  const lean = f.state === 'hit' ? -12 : f.state === 'attack' && f.attack?.kind === 'heavy' ? 8 : 0;
  const crouch = f.state === 'block' ? 8 : 0;
  const hipY = -78 + crouch - bob * 0.4 + bounce;
  const shoulderY = -122 + crouch - bob + bounce;
  const headY = -140 + crouch - bob + bounce;

  // Shadow is drawn by the caller (needs unrotated space); here is the body.
  const swing = f.state === 'walk' ? Math.sin(f.walkPhase) * 16 : 0;
  const airTuck = f.state === 'jump' ? 1 : 0;

  // Back leg.
  limb(ctx, 0, hipY, -10 - swing * 0.6, -40 + airTuck * 18, -16 - swing, airTuck ? -18 : 0, 13, p.giDark);
  // Back arm (guard).
  limb(ctx, 0, shoulderY, -12, shoulderY + 22, -6, shoulderY + 6, 11, p.giDark);

  // Torso: gi top, slightly leaned.
  ctx.fillStyle = p.gi;
  ctx.beginPath();
  ctx.moveTo(-16, hipY + 4);
  ctx.quadraticCurveTo(-20 + lean, (hipY + shoulderY) / 2, -14 + lean, shoulderY);
  ctx.lineTo(14 + lean, shoulderY);
  ctx.quadraticCurveTo(20 + lean, (hipY + shoulderY) / 2, 16, hipY + 4);
  ctx.closePath();
  ctx.fill();
  // Belt.
  ctx.fillStyle = p.trim;
  ctx.fillRect(-17, hipY - 2, 34, 7);
  // Chest trim.
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lean * 0.4, shoulderY + 4);
  ctx.lineTo(lean * 0.4 + 4, hipY - 8);
  ctx.stroke();

  // Head.
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(2 + lean * 0.3, headY, 15, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: a determined slit facing forward.
  ctx.fillStyle = '#241d33';
  ctx.fillRect(8, headY - 3, 6, 3);
  // Hair.
  ctx.fillStyle = p.hair;
  if (f.charId === 'ember') {
    ctx.beginPath();
    ctx.moveTo(-12, headY - 8);
    ctx.lineTo(-16, headY - 26);
    ctx.lineTo(-6, headY - 16);
    ctx.lineTo(-2, headY - 30);
    ctx.lineTo(4, headY - 17);
    ctx.lineTo(12, headY - 26);
    ctx.lineTo(14, headY - 10);
    ctx.lineTo(16, headY - 4);
    ctx.lineTo(-12, headY - 2);
    ctx.closePath();
    ctx.fill();
    // Headband.
    ctx.fillStyle = p.trim;
    ctx.fillRect(-13, headY - 12, 28, 4);
  } else if (f.charId === 'volt') {
    // Spiky lightning hair.
    ctx.beginPath();
    ctx.moveTo(-14, headY - 6);
    ctx.lineTo(-18, headY - 24);
    ctx.lineTo(-8, headY - 16);
    ctx.lineTo(-6, headY - 32);
    ctx.lineTo(0, headY - 16);
    ctx.lineTo(6, headY - 30);
    ctx.lineTo(10, headY - 16);
    ctx.lineTo(18, headY - 24);
    ctx.lineTo(14, headY - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.trim;
    ctx.fillRect(-13, headY - 12, 28, 4);
  } else {
    ctx.beginPath();
    ctx.arc(0, headY - 4, 15, Math.PI, Math.PI * 2);
    ctx.fill();
    // Ponytail flowing back.
    ctx.beginPath();
    ctx.moveTo(-12, headY - 8);
    ctx.quadraticCurveTo(-34, headY - 6 + Math.sin(time * 4) * 4, -30, headY + 26);
    ctx.quadraticCurveTo(-20, headY + 10, -12, headY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.trim;
    ctx.fillRect(-13, headY - 12, 28, 4);
  }

  // Front leg.
  if (f.state === 'attack' && f.attack?.kind === 'heavy' && f.attack.t >= ATTACKS.heavy.startup) {
    limb(ctx, 0, hipY, 34, -52, 96, -92, 14, p.gi);
  } else {
    limb(ctx, 0, hipY, 12 + swing * 0.6, -40 + airTuck * 18, 18 + swing, airTuck ? -18 : 0, 13, p.gi);
  }
  // Front arm.
  if (f.state === 'attack' && f.attack?.kind === 'light' && f.attack.t >= ATTACKS.light.startup) {
    limb(ctx, 0, shoulderY, 34, shoulderY + 2, 78, shoulderY - 4, 12, p.skin);
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(82, shoulderY - 4, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'attack' && f.attack?.kind === 'special') {
    const charge = f.attack.t < 0.18 ? f.attack.t / 0.18 : 1;
    limb(ctx, 0, shoulderY, 26, shoulderY + 6, 52, shoulderY - 8, 11, p.skin);
    limb(ctx, 0, shoulderY + 4, 22, shoulderY + 14, 48, shoulderY + 2, 11, p.skin);
    if (!f.attack.spawned) {
      const r = 6 + charge * 12;
      const glow = ctx.createRadialGradient(58, shoulderY - 4, 0, 58, shoulderY - 4, r * 2.2);
      glow.addColorStop(0, p.glow);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(58, shoulderY - 4, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8e0';
      ctx.beginPath();
      ctx.arc(58, shoulderY - 4, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (f.state === 'block') {
    limb(ctx, 0, shoulderY, 20, shoulderY - 6, 26, shoulderY - 34, 11, p.skin);
    limb(ctx, 0, shoulderY + 6, 16, shoulderY - 2, 22, shoulderY - 26, 11, p.skin);
  } else if (f.state === 'hit') {
    limb(ctx, 0, shoulderY, -14, shoulderY - 18, -26, shoulderY - 34, 11, p.skin);
    limb(ctx, 0, shoulderY + 4, 10, shoulderY - 14, 16, shoulderY - 30, 11, p.skin);
  } else if (f.state === 'win') {
    limb(ctx, 0, shoulderY, 10, shoulderY - 26, 12, shoulderY - 52, 11, p.skin);
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(12, shoulderY - 56, 8, 0, Math.PI * 2);
    ctx.fill();
    limb(ctx, 0, shoulderY + 4, 14, shoulderY + 18, 22, shoulderY + 8, 11, p.skin);
  } else {
    // Guard: fists up in front of the chest.
    limb(ctx, 0, shoulderY, 18, shoulderY + 12, 24, shoulderY - 12, 11, p.skin);
  }

  // Hit flash: a white wash over the body.
  if (f.hitFlash > 0 && f.state !== 'ko') {
    ctx.globalAlpha = Math.min(0.75, f.hitFlash * 3.5);
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, -20, headY - 18, 46, -hipY + 24, 12);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let view = { scale: 1, ox: 0, oy: 0, w: 1280, h: 720, dpr: 1 };
  const stars = [];
  {
    let s = 1234567;
    const rnd = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 60; i += 1) {
      stars.push({ x: rnd() * FIELD.width, y: rnd() * 200, r: 0.6 + rnd() * 1.4, tw: rnd() * Math.PI * 2 });
    }
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    view = { scale, ox: (w - FIELD.width * scale) / 2, oy: (h - FIELD.height * scale) / 2, w, h, dpr };
  }
  window.addEventListener('resize', resize);
  resize();

  function drawArena(state, time) {
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 0.6 : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    // Sky.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.groundY + 20);
    // Stars.
    for (const st of stars) {
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time * 1.5 + st.tw);
      ctx.fillStyle = '#fff4d6';
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Setting sun.
    const sun = ctx.createRadialGradient(980, 168, 8, 980, 168, 130);
    sun.addColorStop(0, 'rgba(255, 190, 90, 0.95)');
    sun.addColorStop(0.4, 'rgba(255, 150, 70, 0.55)');
    sun.addColorStop(1, 'rgba(255, 150, 70, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(980, 168, 130, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(980, 168, 52, 0, Math.PI * 2);
    ctx.fill();
    // Mountains.
    ctx.fillStyle = PALETTE.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.lineTo(180, 430);
    ctx.lineTo(340, 540);
    ctx.lineTo(520, 400);
    ctx.lineTo(700, 540);
    ctx.lineTo(880, 430);
    ctx.lineTo(1060, 550);
    ctx.lineTo(1280, 460);
    ctx.lineTo(1280, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.lineTo(240, 520);
    ctx.lineTo(470, 600);
    ctx.lineTo(760, 500);
    ctx.lineTo(1020, 600);
    ctx.lineTo(1280, 530);
    ctx.lineTo(1280, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    // Platform.
    ctx.fillStyle = PALETTE.platform;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.lineTo(0, FIELD.height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.platformTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    ctx.fillStyle = PALETTE.platformEdge;
    ctx.fillRect(0, FIELD.groundY + 10, FIELD.width, 4);
    // Stone seams.
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (const x of [220, 480, 760, 1040]) {
      ctx.beginPath();
      ctx.moveTo(x, FIELD.groundY + 14);
      ctx.lineTo(x - 24, FIELD.height);
      ctx.stroke();
    }
    // Lantern poles and flags.
    drawLantern(96, FIELD.groundY, time, 0);
    drawLantern(1184, FIELD.groundY, time, 1.7);
    // Drifting embers.
    for (const e of state.embers) {
      ctx.globalAlpha = Math.max(0, Math.min(0.8, e.life / 4));
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawLantern(x, groundY, time, phase) {
    ctx.strokeStyle = '#241d33';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x, groundY - 190);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, groundY - 190);
    ctx.lineTo(x + 44, groundY - 178);
    ctx.stroke();
    const sway = Math.sin(time * 1.2 + phase) * 3;
    const lx = x + 44 + sway;
    const ly = groundY - 158;
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
    glow.addColorStop(0, 'rgba(255, 207, 92, 0.5)');
    glow.addColorStop(1, 'rgba(255, 207, 92, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9d5c';
    roundRect(ctx, lx - 13, ly - 18, 26, 36, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.lantern;
    ctx.fillRect(lx - 13, ly - 6, 26, 12);
    ctx.fillStyle = '#241d33';
    ctx.fillRect(lx - 8, ly - 22, 16, 4);
    ctx.fillRect(lx - 8, ly + 18, 16, 4);
  }

  function drawShadows(state) {
    for (const f of state.fighters) {
      if (f.state === 'ko') continue;
      const airK = f.onGround ? 1 : Math.max(0.4, 1 - (FIELD.groundY - f.y) / 500);
      ctx.fillStyle = `rgba(0, 0, 0, ${0.35 * airK})`;
      ctx.beginPath();
      ctx.ellipse(f.x, FIELD.groundY + 12, 46 * airK, 9 * airK, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius * 3);
      glow.addColorStop(0, '#fff8e0');
      glow.addColorStop(0.35, p.color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8e0';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const k = 1 - p.life / p.maxLife;
      ctx.globalAlpha = Math.max(0, k);
      if (p.kind === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.8;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * k + 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function healthBar(x, y, w, h, frac, ghostFrac, flip, color) {
    ctx.fillStyle = PALETTE.hpBack;
    roundRect(ctx, x, y, w, h, 5);
    ctx.fill();
    const gx = flip ? x + w * (1 - ghostFrac) : x;
    ctx.fillStyle = PALETTE.hpGhost;
    roundRect(ctx, gx, y + 2, Math.max(0, w * ghostFrac - 4), h - 4, 4);
    ctx.fill();
    const fx = flip ? x + w * (1 - frac) : x;
    ctx.fillStyle = color;
    roundRect(ctx, fx, y + 2, Math.max(0, w * frac - 4), h - 4, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 5);
    ctx.stroke();
  }

  function drawHUD(state, ui) {
    const [f0, f1] = state.fighters;
    ctx.textBaseline = 'alphabetic';
    // Names.
    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.fillText(f0.name.toUpperCase(), 60, 66);
    ctx.textAlign = 'right';
    ctx.fillText(f1.name.toUpperCase(), 1220, 66);
    // Health bars in each fighter's own colour: P1's remaining health anchors
    // left, P2's anchors right, so each bar drains toward the centre timer.
    healthBar(60, 78, 480, 22, f0.hp / FIGHTER.maxHp, f0.displayHp / FIGHTER.maxHp, false, f0.palette.accent);
    healthBar(740, 78, 480, 22, f1.hp / FIGHTER.maxHp, f1.displayHp / FIGHTER.maxHp, true, f1.palette.accent);
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < f0.roundsWon ? PALETTE.gold : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(78 + i * 26, 118, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i < f1.roundsWon ? PALETTE.gold : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(1202 - i * 26, 118, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Timer.
    ctx.fillStyle = '#241d33';
    ctx.beginPath();
    ctx.arc(640, 92, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.timerRing;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(640, 92, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = state.timer <= 10 && state.phase === PHASE_FIGHT ? '#ff5340' : PALETTE.text;
    ctx.font = `800 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(0, Math.ceil(state.timer))), 640, 102);
    // Round label.
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(state.suddenDeath ? 'SUDDEN DEATH' : `ROUND ${state.round}`, 640, 142);
    // Meter bars.
    meterBar(60, 668, 300, f0, false);
    meterBar(920, 668, 300, f1, true);
    // Combo callouts.
    for (const f of state.fighters) {
      if (f.combo >= 2) {
        ctx.font = `800 26px ${FONT}`;
        ctx.fillStyle = f.palette.accent;
        ctx.textAlign = f.index === 0 ? 'left' : 'right';
        ctx.fillText(`${f.combo} HITS!`, f.index === 0 ? 60 : 1220, 200);
      }
    }
    // Mode + mute line.
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    const modeText = state.mode === 'cpu'
      ? `ARCADE · STAGE ${state.ladderStage + 1}/3 · ${aiLabel(state.fighters[1].aiLevel)}  ·  P pause  ·  M mute`
      : '2 PLAYERS  ·  P pause  ·  M mute';
    ctx.fillText(modeText, 60, 706);
    ctx.textAlign = 'right';
    ctx.fillText(ui.muted ? 'MUTED' : '', 1220, 706);
  }

  function meterBar(x, y, w, f, right) {
    ctx.fillStyle = PALETTE.meterBack;
    roundRect(ctx, x, y, w, 12, 6);
    ctx.fill();
    const frac = f.meter / FIGHTER.maxMeter;
    const ready = f.meter >= 25;
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, f.palette.accent);
    grad.addColorStop(1, f.palette.glow);
    ctx.fillStyle = grad;
    const fx = right ? x + w * (1 - frac) : x;
    roundRect(ctx, fx, y + 1, Math.max(0, w * frac - 2), 10, 5);
    ctx.fill();
    if (ready) {
      ctx.font = `700 12px ${FONT}`;
      ctx.fillStyle = f.palette.accent;
      ctx.textAlign = right ? 'right' : 'left';
      ctx.fillText(`${f.specialName.toUpperCase()} READY`, right ? x + w : x, y - 6);
    }
  }

  function drawBanner(state) {
    const b = state.banner;
    if (!b) return;
    const pop = Math.min(1, b.t / 0.12);
    const fade = b.dur > 2 ? 1 : Math.max(0, 1 - Math.max(0, b.t - (b.dur - 0.25)) / 0.25);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(640, 330);
    ctx.scale(0.8 + 0.2 * pop, 0.8 + 0.2 * pop);
    ctx.font = `900 84px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 6;
    const grad = ctx.createLinearGradient(0, -60, 0, 20);
    if (b.text === 'K.O.!') {
      grad.addColorStop(0, '#ffd27f');
      grad.addColorStop(1, '#ff5340');
    } else {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#ffd27f');
    }
    ctx.fillStyle = grad;
    ctx.fillText(b.text, 0, 0);
    ctx.shadowColor = 'transparent';
    if (b.sub) {
      ctx.font = `600 22px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(b.sub, 0, 44);
    }
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 16);
    ctx.stroke();
  }

  function drawTitle(state, ui, time) {
    // Idle fighters posing behind the menu.
    drawShadows(state);
    for (const f of state.fighters) drawFighter(ctx, f, time);
    ctx.fillStyle = 'rgba(12, 8, 22, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `900 96px ${FONT}`;
    const grad = ctx.createLinearGradient(0, 130, 0, 230);
    grad.addColorStop(0, '#ffd27f');
    grad.addColorStop(0.5, '#ff7a1a');
    grad.addColorStop(1, '#c62f2f');
    ctx.fillStyle = grad;
    ctx.shadowColor = 'rgba(255, 90, 0, 0.45)';
    ctx.shadowBlur = 32;
    ctx.fillText('EMBER CLASH', 640, 218);
    ctx.shadowColor = 'transparent';
    ctx.font = `600 24px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('Three fighters, one screen, no mercy.', 640, 262);
    panel(340, 310, 600, 150);
    ctx.font = `800 30px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('1 — ARCADE LADDER (VS CPU)', 640, 362);
    ctx.fillText('2 — TWO PLAYERS', 640, 412);
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('or click / press Enter for two players · 1/2/3 picks your ladder stage', 640, 440);
    // Controls.
    panel(240, 500, 800, 150);
    ctx.font = `800 19px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.fillText('PLAYER 1', 280, 534);
    ctx.textAlign = 'right';
    ctx.fillText('PLAYER 2', 1000, 534);
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    ctx.fillText('A / D move · W jump · S block', 280, 566);
    ctx.fillText('F punch · G kick · H special', 280, 594);
    ctx.textAlign = 'right';
    ctx.fillText('← / → move · ↑ jump · ↓ block', 1000, 566);
    ctx.fillText('K punch · L kick · ; special', 1000, 594);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    const rec = ui.record || {};
    const recText = `CPU wins: ${rec.cpuWins || 0}   ·   Arcade best: stage ${rec.arcadeBest || 0}/3   ·   Versus matches: ${rec.versusPlayed || 0}   ·   M mute`;
    ctx.fillText(recText, 640, 626);
    ctx.fillText('Ember · Gale · Volt — each with its own special · best of 3 rounds · 60 seconds a round', 640, 692);
  }

  function drawSelect(state, ui, time) {
    drawShadows(state);
    for (const f of state.fighters) drawFighter(ctx, f, time);
    ctx.fillStyle = 'rgba(12, 8, 22, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `900 52px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('CHOOSE YOUR FIGHTER', 640, 96);
    if (ui.mode === 'cpu') {
      ctx.font = `600 18px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Arcade ladder — stage ${ui.ladderStage + 1} (${LADDER_STAGES[ui.ladderStage].label}) · press 1 / 2 / 3 to start at another stage`, 640, 126);
    }
    const picks = ui.picks;
    for (let i = 0; i < 2; i += 1) {
      const cx = i === 0 ? 320 : 960;
      const char = CHARS[CHAR_ORDER[picks[i].cursor]];
      const locked = picks[i].locked;
      panel(cx - 220, 140, 440, 420);
      if (locked) {
        ctx.strokeStyle = char.accent;
        ctx.lineWidth = 4;
        roundRect(ctx, cx - 220, 140, 440, 420, 16);
        ctx.stroke();
      }
      // Preview figure.
      const fake = {
        ...state.fighters[i],
        charId: char.id,
        palette: picks[i].alt ? { ...char, ...ALT_PALETTE[char.id] } : char,
        x: cx, y: 480, facing: i === 0 ? 1 : -1, state: 'idle', stateT: 0, hitFlash: 0, walkPhase: 0, index: i,
        attack: null,
      };
      ctx.save();
      ctx.translate(0, 0);
      drawFighter(ctx, fake, time, 1.2);
      ctx.restore();
      ctx.textAlign = 'center';
      ctx.font = `900 40px ${FONT}`;
      ctx.fillStyle = char.accent;
      ctx.fillText(char.name.toUpperCase(), cx, 205);
      ctx.font = `600 18px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(char.title, cx, 232);
      ctx.font = `600 16px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      wrapText(char.desc, cx, 508, 380, 22);
      ctx.font = `800 18px ${FONT}`;
      ctx.fillStyle = locked ? '#7ee787' : PALETTE.gold;
      const hint = i === 1 && ui.mode === 'cpu'
        ? (locked ? '✓ LOCKED IN' : 'CPU — awaits your pick')
        : locked ? '✓ LOCKED IN' : (i === 0 ? 'P1: A/D choose · F lock' : 'P2: ←/→ choose · K lock');
      ctx.fillText(hint, cx, 552);
    }
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Esc — back to title', 640, 600);
  }

  function wrapText(text, cx, y, maxW, lineH) {
    const words = text.split(' ');
    let line = '';
    let yy = y;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, cx, yy);
        line = w;
        yy += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, cx, yy);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(12, 8, 22, 0.7)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `900 64px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('PAUSED', 640, 330);
    ctx.font = `600 20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('P / Esc — resume · Q — quit to title · M — mute', 640, 380);
  }

  function draw(state, screen, ui, time) {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.ox, view.dpr * view.oy);
    drawArena(state, time);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, ui, time);
      return;
    }
    if (screen === SCREEN_SELECT) {
      drawSelect(state, ui, time);
      return;
    }
    drawShadows(state);
    for (const f of state.fighters) drawFighter(ctx, f, time);
    drawProjectiles(state);
    drawParticles(state);
    drawHUD(state, ui);
    drawBanner(state);
    if (state.phase === PHASE_MATCH_END) {
      ctx.textAlign = 'center';
      ctx.font = `600 22px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      let line = 'Enter — rematch · Esc — title';
      if (state.mode === 'cpu') {
        if (state.matchWinner === 0) {
          line = ui.ladderComplete
            ? 'LADDER CLEAR! Enter — run it again · Esc — title'
            : 'STAGE CLEAR! Enter — next opponent · Esc — title';
        } else {
          line = 'Enter — try this stage again · Esc — title';
        }
      }
      ctx.fillText(line, 640, 470);
    }
    if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw, CHAR_ORDER };
}
