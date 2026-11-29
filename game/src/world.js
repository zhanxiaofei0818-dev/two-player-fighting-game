// The fight itself: two fighters, fixed-step simulation, rounds, timer, projectiles,
// particles, and a CPU opponent. Everything here is pure logic over `state` — the
// renderer only paints it, so the same code drives live play and the staged shots.

import {
  ALT_PALETTE, ATTACKS, CHARS, FIELD, FIGHTER, GRAVITY, JUMP_VELOCITY, MAX_ROUNDS,
  PROJECTILE, ROUNDS_TO_WIN, ROUND_TIME, STEP, SUDDEN_DEATH_TIME, WALK_SPEED,
} from './config.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_KO = 'ko';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const SPAWN_X = [400, 880];

function makeFighter(index, charId, alt, cpu) {
  const base = CHARS[charId];
  const palette = alt ? { ...base, ...ALT_PALETTE[charId] } : base;
  return {
    index,
    charId,
    name: base.name,
    title: base.title,
    specialName: base.specialName,
    palette,
    cpu: !!cpu,
    speedMult: base.speed || 1,
    specialDef: base.special,
    x: SPAWN_X[index],
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing: index === 0 ? 1 : -1,
    hp: FIGHTER.maxHp,
    displayHp: FIGHTER.maxHp,
    meter: 0,
    roundsWon: 0,
    state: 'idle',
    stateT: 0,
    stun: 0,
    attack: null,
    onGround: true,
    walkPhase: 0,
    hitFlash: 0,
    blockedHit: false,
    combo: 0,
    comboT: 0,
    aiT: 0,
    aiPlan: { move: 0, block: false, jump: false, attack: null },
    aiLevel: 'strong',
  };
}

export function createWorld(random, sound) {
  const state = {
    phase: PHASE_INTRO,
    phaseT: 0,
    mode: 'versus',
    ladderStage: 0,
    round: 1,
    draws: 0,
    timer: ROUND_TIME,
    suddenDeath: false,
    fighters: [makeFighter(0, 'ember', false, false), makeFighter(1, 'gale', false, false)],
    projectiles: [],
    particles: [],
    embers: [],
    shake: 0,
    slowmoT: 0,
    banner: null,
    winner: null,
    matchWinner: null,
    time: 0,
    stats: { hitsLanded: [0, 0], damageDealt: [0, 0], specials: [0, 0] },
    hitStop: 0,
  };

  function spawnEmbers() {
    for (let i = 0; i < 26; i += 1) {
      state.embers.push({
        x: random() * FIELD.width,
        y: random() * FIELD.height,
        vy: -(12 + random() * 26),
        vx: (random() - 0.5) * 14,
        size: 1.5 + random() * 2.5,
        life: 4 + random() * 6,
        color: random() < 0.6 ? '#ffb347' : '#7fe3d0',
      });
    }
  }
  spawnEmbers();

  function addParticles(kind, x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({
        kind,
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - (kind === 'dust' ? 20 : 0),
        life: 0,
        maxLife: kind === 'spark' ? 0.28 + random() * 0.15 : 0.5 + random() * 0.3,
        size: kind === 'spark' ? 2 + random() * 3 : 3 + random() * 5,
        color,
        grav: kind === 'dust' ? -30 : 500,
      });
    }
  }

  function setBanner(text, sub, dur) {
    state.banner = { text, sub: sub || '', t: 0, dur };
  }

  function resetPositions() {
    state.fighters.forEach((f, i) => {
      f.x = SPAWN_X[i];
      f.y = FIELD.groundY;
      f.vx = 0;
      f.vy = 0;
      f.facing = i === 0 ? 1 : -1;
      f.hp = FIGHTER.maxHp;
      f.displayHp = FIGHTER.maxHp;
      f.meter = 0;
      f.state = 'idle';
      f.stateT = 0;
      f.attack = null;
      f.onGround = true;
      f.hitFlash = 0;
      f.combo = 0;
      f.comboT = 0;
    });
    state.projectiles = [];
  }

  function startRound() {
    resetPositions();
    state.timer = state.suddenDeath ? SUDDEN_DEATH_TIME : ROUND_TIME;
    state.phase = PHASE_INTRO;
    state.phaseT = 0;
    state.winner = null;
    setBanner(state.suddenDeath ? 'SUDDEN DEATH' : `ROUND ${state.round}`, state.suddenDeath ? 'First hit wins' : '', 1.2);
    if (sound) sound.round();
  }

  function reset(mode, picks, opts = {}) {
    state.mode = mode;
    state.ladderStage = opts.ladderStage || 0;
    state.round = 1;
    state.draws = 0;
    state.suddenDeath = false;
    state.matchWinner = null;
    state.winner = null;
    state.projectiles = [];
    state.particles = [];
    state.shake = 0;
    state.slowmoT = 0;
    state.hitStop = 0;
    state.stats = { hitsLanded: [0, 0], damageDealt: [0, 0], specials: [0, 0] };
    state.fighters = [
      makeFighter(0, picks[0].char, picks[0].alt, false),
      makeFighter(1, picks[1].char, picks[1].alt, mode === 'cpu'),
    ];
    if (mode === 'cpu') state.fighters[1].aiLevel = opts.aiLevel || 'strong';
    startRound();
  }

  function endRound(winnerIndex) {
    state.winner = winnerIndex;
    state.fighters[winnerIndex].roundsWon += 1;
    const winner = state.fighters[winnerIndex];
    if (winner.roundsWon >= ROUNDS_TO_WIN) {
      state.matchWinner = winnerIndex;
      state.phase = PHASE_MATCH_END;
      state.phaseT = 0;
      winner.state = 'win';
      winner.stateT = 0;
      setBanner(`${winner.name.toUpperCase()} WINS!`, 'Press Enter for a rematch', 999);
    } else {
      state.round += 1;
      state.phase = PHASE_ROUND_END;
      state.phaseT = 0;
      winner.state = 'win';
      winner.stateT = 0;
      setBanner(`${winner.name.toUpperCase()} TAKES ROUND ${state.round - 1}`, '', 2.0);
    }
  }

  function endRoundDraw() {
    state.draws += 1;
    if (state.draws >= 2) {
      state.suddenDeath = true;
      state.phase = PHASE_ROUND_END;
      state.phaseT = 0;
      setBanner('DRAW', 'Sudden death next round', 2.0);
    } else {
      state.phase = PHASE_ROUND_END;
      state.phaseT = 0;
      setBanner('DRAW', 'Round replayed', 2.0);
    }
  }

  function knockOut(loserIndex) {
    const loser = state.fighters[loserIndex];
    const winnerIndex = 1 - loserIndex;
    loser.hp = 0;
    loser.state = 'ko';
    loser.stateT = 0;
    loser.vx = 0;
    const winnerFighter = state.fighters[winnerIndex];
    winnerFighter.state = 'win';
    winnerFighter.stateT = 0;
    state.phase = PHASE_KO;
    state.phaseT = 0;
    state.slowmoT = 0.9;
    state.shake = 16;
    setBanner('K.O.!', '', 1.7);
    if (sound) sound.ko();
    state.winner = winnerIndex;
  }

  function applyHit(attacker, defender, attackDef, isProjectile) {
    const facingAttacker = Math.sign(attacker.x - defender.x) || 1;
    const defenderFacesAttacker = defender.facing === facingAttacker;
    const blocked = defender.state === 'block' && defender.onGround && defenderFacesAttacker;
    const dir = Math.sign(defender.x - attacker.x) || 1;

    if (blocked) {
      defender.hp = Math.max(1, defender.hp - 1);
      defender.state = 'hit';
      defender.stateT = 0;
      defender.stun = 0.22;
      defender.blockedHit = true;
      defender.vx = dir * 110;
      defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + 4);
      attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + attackDef.meterGain * 0.5);
      addParticles('spark', defender.x - defender.facing * 34, defender.y - 95, '#7fb8ff', 8, 260);
      if (sound) sound.block();
      return;
    }

    defender.hp = Math.max(0, defender.hp - attackDef.damage);
    defender.state = 'hit';
    defender.stateT = 0;
    defender.stun = attackDef.stun;
    defender.blockedHit = false;
    defender.hitFlash = 0.2;
    defender.vx = dir * attackDef.knockback;
    defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + attackDef.damage * 0.5);
    attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + attackDef.meterGain);
    attacker.combo = attacker.comboT > 0 ? attacker.combo + 1 : 1;
    attacker.comboT = 1.2;
    state.stats.hitsLanded[attacker.index] += 1;
    state.stats.damageDealt[attacker.index] += attackDef.damage;
    state.hitStop = 0.05;
    state.shake = Math.max(state.shake, attackDef.damage >= 13 ? 9 : 5);
    addParticles('spark', defender.x - defender.facing * 34, defender.y - 95, attacker.palette.accent, 14, 420);
    addParticles('spark', defender.x, defender.y - 110, '#ffffff', 5, 300);
    if (sound) {
      if (attackDef.damage >= 13) sound.kick();
      else sound.punch();
    }

    if (state.suddenDeath) {
      knockOut(defender.index);
      return;
    }
    if (defender.hp <= 0) knockOut(defender.index);
  }

  function hitTest(attacker, attackDef) {
    const defender = state.fighters[1 - attacker.index];
    if (defender.state === 'ko') return;
    const reach = ATTACKS[attacker.attack.kind].range;
    const front = attacker.x + attacker.facing * FIGHTER.halfWidth;
    const x0 = attacker.facing > 0 ? front : front - reach;
    const x1 = attacker.facing > 0 ? front + reach : front;
    const y0 = attacker.y - 140;
    const y1 = attacker.y - 20;
    const dx0 = defender.x - FIGHTER.halfWidth;
    const dx1 = defender.x + FIGHTER.halfWidth;
    const dy0 = defender.y - FIGHTER.height;
    const dy1 = defender.y;
    if (x0 < dx1 && x1 > dx0 && y0 < dy1 && y1 > dy0) {
      applyHit(attacker, defender, attackDef, false);
    }
  }

  function startAttack(f, kind) {
    const def = ATTACKS[kind];
    if (kind === 'special') {
      if (f.meter < FIGHTER.specialCost) return false;
      f.meter -= FIGHTER.specialCost;
      state.stats.specials[f.index] += 1;
    }
    f.state = 'attack';
    f.stateT = 0;
    f.attack = { kind, t: 0, hasHit: false, spawned: false };
    f.vx = 0;
    if (kind !== 'special' && sound) sound.whoosh();
    return true;
  }

  function spawnProjectile(f) {
    // Each fighter's special is its own: Volt's surge throws two quick bolts.
    const spec = f.specialDef || { speed: PROJECTILE.speed, damage: 12, radius: PROJECTILE.radius, count: 1 };
    const y = f.y - 100;
    for (let i = 0; i < spec.count; i += 1) {
      state.projectiles.push({
        owner: f.index,
        x: f.x + f.facing * (52 - i * 30),
        y,
        vx: f.facing * spec.speed,
        radius: spec.radius,
        life: PROJECTILE.life,
        damage: spec.damage,
        color: f.palette.glow,
        accent: f.palette.accent,
      });
    }
    if (sound) sound.fireball();
  }

  function think(f, foe) {
    const level = f.aiLevel || 'strong';
    f.aiT = level === 'brutal' ? 0.06 + random() * 0.06
      : level === 'weak' ? 0.16 + random() * 0.12
      : 0.12 + random() * 0.1;
    const weak = level === 'weak';
    const brutal = level === 'brutal';
    const blockP = weak ? 0 : brutal ? 0.6 : 0.45;
    const attackP = weak ? 0.25 : brutal ? 0.72 : 0.55;
    const specialP = weak ? 0 : brutal ? 0.35 : 0.28;
    const jumpP = brutal ? 0.15 : 0.06;
    const dist = Math.abs(foe.x - f.x);
    const toward = Math.sign(foe.x - f.x) || 1;
    const plan = { move: 0, block: false, jump: false, attack: null };
    const r = random;
    // Brutal punishes a whiffed attack up close instead of blocking it.
    if (brutal && foe.state === 'attack' && foe.attack && foe.attack.t >= 0.2 && dist < 160 && r() < 0.55) {
      plan.attack = 'heavy';
    } else if (!weak && foe.state === 'attack' && dist < 190 && r() < blockP) {
      plan.block = true;
    } else if (dist > 250) {
      plan.move = toward;
      if (!weak && f.meter >= FIGHTER.specialCost && r() < specialP) plan.attack = 'special';
      else if (r() < jumpP) plan.jump = true;
    } else if (dist > 135) {
      plan.move = toward;
      if (r() < 0.08) plan.jump = true;
    } else {
      plan.move = r() < 0.7 ? toward : 0;
      if (foe.state === 'block' && r() < 0.3) {
        plan.jump = true;
      } else {
        const roll = r();
        if (roll < attackP) {
          plan.attack = r() < 0.62 ? 'light' : 'heavy';
        } else if (!weak && f.meter >= FIGHTER.specialCost && roll < attackP + 0.12) {
          plan.attack = 'special';
        }
      }
    }
    f.aiPlan = plan;
  }

  function updateFighter(f, foe, input, dt) {
    f.stateT += dt;
    if (f.hitFlash > 0) f.hitFlash -= dt;
    if (f.comboT > 0) {
      f.comboT -= dt;
      if (f.comboT <= 0) f.combo = 0;
    }
    // Ghost health bar trails the real one.
    if (f.displayHp > f.hp) f.displayHp = Math.max(f.hp, f.displayHp - 28 * dt);

    if (f.cpu) {
      f.aiT -= dt;
      if (f.aiT <= 0) think(f, foe);
      input = {
        move: f.aiPlan.move,
        jump: f.aiPlan.jump,
        block: f.aiPlan.block,
        light: f.aiPlan.attack === 'light',
        heavy: f.aiPlan.attack === 'heavy',
        special: f.aiPlan.attack === 'special',
      };
      f.aiPlan.jump = false;
      f.aiPlan.attack = null;
    }

    // Face the opponent whenever free on the ground.
    if (f.onGround && (f.state === 'idle' || f.state === 'walk' || f.state === 'block')) {
      f.facing = foe.x >= f.x ? 1 : -1;
    }

    switch (f.state) {
      case 'ko':
      case 'win':
        f.vx *= 0.8;
        break;
      case 'hit': {
        f.vx *= Math.pow(0.02, dt);
        if (f.stateT >= f.stun) {
          f.state = 'idle';
          f.stateT = 0;
        }
        break;
      }
      case 'attack': {
        const atk = f.attack;
        atk.t += dt;
        const def = ATTACKS[atk.kind];
        if (atk.kind === 'special' && !atk.spawned && atk.t >= def.startup) {
          atk.spawned = true;
          spawnProjectile(f);
        }
        if (!atk.hasHit && atk.kind !== 'special'
          && atk.t >= def.startup && atk.t < def.startup + def.active) {
          atk.hasHit = true;
          hitTest(f, def);
        }
        if (atk.t >= def.startup + def.active + def.recover) {
          f.state = 'idle';
          f.stateT = 0;
          f.attack = null;
        }
        break;
      }
      case 'jump':
      case 'idle':
      case 'walk':
      case 'block': {
        if (input.block && f.onGround && f.state !== 'jump') {
          f.state = 'block';
          f.vx = 0;
        } else if (input.jump && f.onGround) {
          f.vy = -JUMP_VELOCITY;
          f.onGround = false;
          f.state = 'jump';
          addParticles('dust', f.x, FIELD.groundY, '#8a7fa8', 6, 120);
          if (sound) sound.jump();
        } else if (input.light && f.onGround) {
          startAttack(f, 'light');
        } else if (input.heavy && f.onGround) {
          startAttack(f, 'heavy');
        } else if (input.special && f.onGround) {
          startAttack(f, 'special');
        } else {
          f.vx = input.move * WALK_SPEED * f.speedMult;
          if (f.onGround) {
            f.state = input.move !== 0 ? 'walk' : 'idle';
            if (input.move !== 0) f.walkPhase += dt * 11;
          }
        }
        break;
      }
      default:
        break;
    }

    // Gravity and ground.
    if (!f.onGround || f.vy !== 0) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y >= FIELD.groundY) {
        f.y = FIELD.groundY;
        f.vy = 0;
        if (!f.onGround) {
          addParticles('dust', f.x, FIELD.groundY, '#8a7fa8', 5, 100);
        }
        f.onGround = true;
        if (f.state === 'jump') {
          f.state = 'idle';
          f.stateT = 0;
        }
      }
    }
    f.x += f.vx * dt;
    if (f.x < FIELD.minX) f.x = FIELD.minX;
    if (f.x > FIELD.maxX) f.x = FIELD.maxX;
  }

  function updateProjectiles(dt) {
    const list = state.projectiles;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.x += p.vx * dt;
      p.life -= dt;
      if (Math.random() < 0.6) {
        state.particles.push({
          kind: 'trail', x: p.x - Math.sign(p.vx) * 14, y: p.y + (random() - 0.5) * 18,
          vx: -p.vx * 0.05, vy: (random() - 0.5) * 30, life: 0, maxLife: 0.3,
          size: 3 + random() * 3, color: p.accent, grav: 0,
        });
      }
      let dead = p.life <= 0 || p.x < 20 || p.x > FIELD.width - 20;
      if (!dead) {
        const foe = state.fighters[1 - p.owner];
        const owner = state.fighters[p.owner];
        if (foe.state !== 'ko'
          && Math.abs(p.x - foe.x) < FIGHTER.halfWidth + p.radius
          && p.y > foe.y - FIGHTER.height && p.y < foe.y) {
          applyHit(owner, foe, {
            damage: p.damage, stun: ATTACKS.special.stun,
            knockback: ATTACKS.special.knockback, meterGain: 0,
          }, true);
          dead = true;
        }
      }
      if (!dead) {
        for (let j = list.length - 1; j >= 0; j -= 1) {
          if (j === i) continue;
          const q = list[j];
          if (q.owner !== p.owner && Math.abs(p.x - q.x) < p.radius + q.radius + 6
            && Math.abs(p.y - q.y) < 30) {
            addParticles('spark', (p.x + q.x) / 2, (p.y + q.y) / 2, '#ffffff', 16, 380);
            addParticles('spark', (p.x + q.x) / 2, (p.y + q.y) / 2, '#ffd27f', 10, 260);
            if (sound) sound.clash();
            list.splice(j, 1);
            dead = true;
            break;
          }
        }
      }
      if (dead) list.splice(i, 1);
    }
  }

  function updateParticles(dt) {
    const list = state.particles;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.life += dt;
      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life >= p.maxLife) list.splice(i, 1);
    }
    for (const e of state.embers) {
      e.y += e.vy * dt;
      e.x += e.vx * dt + Math.sin(state.time * 0.7 + e.y * 0.02) * 8 * dt;
      e.life -= dt;
      if (e.life <= 0 || e.y < -10) {
        e.x = random() * FIELD.width;
        e.y = FIELD.height + 10;
        e.life = 4 + random() * 6;
      }
    }
  }

  function step(dt, inputs) {
    state.time += dt;
    if (state.banner) {
      state.banner.t += dt;
      if (state.banner.t >= state.banner.dur) state.banner = null;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 30 * dt);
    if (state.slowmoT > 0) state.slowmoT -= dt;
    if (state.hitStop > 0) {
      state.hitStop -= dt;
      updateParticles(dt);
      return;
    }
    const scale = state.slowmoT > 0 ? 0.35 : 1;
    const sdt = dt * scale;

    updateParticles(dt);

    if (state.phase === PHASE_INTRO) {
      state.phaseT += dt;
      if (state.phaseT >= 0.8 && state.phaseT - dt < 0.8) setBanner('FIGHT!', '', 0.5);
      if (state.phaseT >= 1.25) {
        state.phase = PHASE_FIGHT;
        state.phaseT = 0;
      }
      return;
    }
    if (state.phase === PHASE_KO) {
      state.phaseT += dt;
      updateFighter(state.fighters[0], state.fighters[1], { move: 0, jump: false, block: false, light: false, heavy: false, special: false }, sdt);
      updateFighter(state.fighters[1], state.fighters[0], { move: 0, jump: false, block: false, light: false, heavy: false, special: false }, sdt);
      updateProjectiles(sdt);
      if (state.phaseT >= 1.7) endRound(state.winner);
      return;
    }
    if (state.phase === PHASE_ROUND_END) {
      state.phaseT += dt;
      if (state.phaseT >= 2.0) {
        if (state.matchWinner !== null) {
          state.phase = PHASE_MATCH_END;
          state.phaseT = 0;
        } else {
          startRound();
        }
      }
      return;
    }
    if (state.phase === PHASE_MATCH_END) return;
    if (state.phase !== PHASE_FIGHT) return;

    state.timer -= dt;
    updateFighter(state.fighters[0], state.fighters[1], inputs[0], sdt);
    updateFighter(state.fighters[1], state.fighters[0], inputs[1], sdt);

    // Bodies never overlap: push them apart.
    const [a, b] = state.fighters;
    const gap = b.x - a.x;
    if (Math.abs(gap) < FIGHTER.minGap) {
      const push = (FIGHTER.minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      a.x = Math.max(FIELD.minX, a.x - push * dir);
      b.x = Math.min(FIELD.maxX, b.x + push * dir);
    }

    updateProjectiles(sdt);

    if (state.timer <= 0) {
      state.timer = 0;
      const [f0, f1] = state.fighters;
      if (f0.hp === f1.hp) endRoundDraw();
      else {
        const w = f0.hp > f1.hp ? 0 : 1;
        state.fighters[1 - w].hp = 0;
        state.fighters[1 - w].state = 'ko';
        knockOut(1 - w);
      }
    }
  }

  return {
    state,
    reset,
    step,
    startRound,
    /** Advance only the ambient bits (embers, particles, clock) — used on menu screens. */
    ambient(dt) {
      state.time += dt;
      updateParticles(dt);
    },
    /** Small read-only snapshot for tests and the HUD. */
    snapshot() {
      return {
        phase: state.phase,
        round: state.round,
        timer: Math.ceil(state.timer),
        hp: [state.fighters[0].hp, state.fighters[1].hp],
        meter: [Math.round(state.fighters[0].meter), Math.round(state.fighters[1].meter)],
        roundsWon: [state.fighters[0].roundsWon, state.fighters[1].roundsWon],
        mode: state.mode,
        ladderStage: state.ladderStage,
        aiLevel: state.fighters[1].aiLevel,
        chars: [state.fighters[0].charId, state.fighters[1].charId],
        winner: state.winner,
        matchWinner: state.matchWinner,
        stats: state.stats,
      };
    },
  };
}
