// Azure Strikers — the match itself: players, ball, goals and the clock.
// Pure simulation, no DOM and no sound: main.js drives it and render.js
// draws it, and the headless balance sim imports this file in Node.

import { BALL, GOAL, MATCH_SECONDS, PITCH, PLAYER, SQUAD_NUMBERS, TEAMS } from './config.js';
import { makeRng, range } from './random.js';

const CENTRE = { x: (PITCH.left + PITCH.right) / 2, y: (PITCH.top + PITCH.bottom) / 2 };
const GOAL_CENTRE_Y = CENTRE.y;

/** Formation spots for a team attacking right (mirrored for the other). */
function formationSpots(attacksRight) {
  const dir = attacksRight ? 1 : -1;
  const gx = attacksRight ? PITCH.left + 56 : PITCH.right - 56;
  const dx = attacksRight ? PITCH.left + 300 : PITCH.right - 300;
  const fx = attacksRight ? PITCH.left + 500 : PITCH.right - 500;
  return [
    { role: 'GK', x: gx, y: CENTRE.y },
    { role: 'DF', x: dx, y: CENTRE.y - 140 },
    { role: 'DF', x: dx, y: CENTRE.y + 140 },
    { role: 'FW', x: fx, y: CENTRE.y - 76 },
    { role: 'FW', x: fx, y: CENTRE.y + 76 },
  ].map((spot) => ({ ...spot, dir }));
}

function makePlayer(teamKey, index, spot) {
  return {
    team: teamKey,
    index,
    number: SQUAD_NUMBERS[index],
    role: spot.role,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    facing: { x: spot.dir, y: 0 },
    home: { x: spot.x, y: spot.y },
    tackleTimer: 0,
    cooldown: 0,
    saveCooldown: 0,
    controlled: false,
  };
}

export function createWorld(seed = 1) {
  const rng = makeRng(seed);
  const world = {
    rng,
    seed,
    phase: 'title',
    clock: MATCH_SECONDS,
    score: { azure: 0, ember: 0 },
    stats: {
      azure: { shots: 0, goals: 0, saves: 0, passes: 0 },
      ember: { shots: 0, goals: 0, saves: 0, passes: 0 },
    },
    ball: { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, owner: null, kickCooldown: 0 },
    players: [],
    controlled: null,
    goalTimer: 0,
    goalScorer: null,
    /** Seconds after a kickoff during which the kicker cannot be tackled. */
    kickoffTimer: 0,
    /** Events this step, consumed by main.js (sounds, banners). */
    events: [],
    /** Seconds since kickoff, for the crowd and the shot scenes. */
    elapsed: 0,
  };
  for (const teamKey of ['azure', 'ember']) {
    const spots = formationSpots(TEAMS[teamKey].attacksRight);
    spots.forEach((spot, i) => world.players.push(makePlayer(teamKey, i, spot)));
  }
  resetKickoff(world, 'azure');
  return world;
}

/** Put everyone on their formation spots and give the ball to a forward. */
export function resetKickoff(world, teamWithBall) {
  for (const p of world.players) {
    p.x = p.home.x;
    p.y = p.home.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = { x: TEAMS[p.team].attacksRight ? 1 : -1, y: 0 };
    p.tackleTimer = 0;
    p.cooldown = 0;
  }
  const kicker = world.players.find((p) => p.team === teamWithBall && p.role === 'FW');
  world.ball.x = CENTRE.x;
  world.ball.y = CENTRE.y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.owner = kicker;
  world.ball.kickCooldown = 0.4;
  world.kickoffTimer = 1.2;
  world.controlled = pickControlled(world);
  if (world.controlled) world.controlled.controlled = true;
}

/** The Azure outfielder nearest the ball becomes the human's player. */
export function pickControlled(world) {
  let best = null;
  let bestDist = Infinity;
  for (const p of world.players) {
    if (p.team !== 'azure' || p.role === 'GK') continue;
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function switchControlled(world) {
  const next = pickControlled(world);
  if (next && next !== world.controlled) {
    if (world.controlled) world.controlled.controlled = false;
    world.controlled = next;
    next.controlled = true;
  }
}

function attackGoalLineX(teamKey) {
  return TEAMS[teamKey].attacksRight ? PITCH.right : PITCH.left;
}

/** The goal line a team defends (the opposite end from the one it attacks). */
function ownGoalLineX(teamKey) {
  return TEAMS[teamKey].attacksRight ? PITCH.left : PITCH.right;
}

function attackDirection(teamKey) {
  return TEAMS[teamKey].attacksRight ? 1 : -1;
}

function clampToPitch(p, margin = PLAYER.radius) {
  p.x = Math.max(PITCH.left + margin, Math.min(PITCH.right - margin, p.x));
  p.y = Math.max(PITCH.top + margin, Math.min(PITCH.bottom - margin, p.y));
}

function steerPlayer(p, targetX, targetY, speed, dt) {
  const dx = targetX - p.x;
  const dy = targetY - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    p.vx *= Math.max(0, 1 - 8 * dt);
    p.vy *= Math.max(0, 1 - 8 * dt);
    return;
  }
  const want = Math.min(speed, dist * 6);
  const tx = (dx / dist) * want;
  const ty = (dy / dist) * want;
  p.vx += (tx - p.vx) * Math.min(1, 10 * dt);
  p.vy += (ty - p.vy) * Math.min(1, 10 * dt);
  if (Math.hypot(p.vx, p.vy) > 12) p.facing = { x: p.vx, y: p.vy };
  const fl = Math.hypot(p.facing.x, p.facing.y) || 1;
  p.facing = { x: p.facing.x / fl, y: p.facing.y / fl };
}

function movePlayer(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampToPitch(p);
}

/** Where a teammate should stand when their side has the ball. */
function supportSpot(world, p) {
  const ball = world.ball;
  const dir = attackDirection(p.team);
  const shift = 0.45 * (ball.x - p.home.x);
  let x = p.home.x + shift;
  let y = p.home.y + 0.3 * (ball.y - p.home.y);
  if (p.role === 'FW') x += dir * 60;
  if (p.role === 'DF') x = Math.min(x, p.home.x + dir * 120);
  return { x, y };
}

/** Where a player should stand when the other side has the ball. */
function defendSpot(world, p) {
  const ball = world.ball;
  const ownGoalX = ownGoalLineX(p.team) + (attackDirection(p.team) > 0 ? 70 : -70);
  const t = 0.55;
  return {
    x: p.home.x + (ownGoalX - p.home.x) * t * 0.4 + (ball.x - p.home.x) * 0.12,
    y: p.home.y + (ball.y - p.home.y) * 0.35,
  };
}

function keeperSpot(world, p) {
  const ball = world.ball;
  const lineX = ownGoalLineX(p.team) + (attackDirection(p.team) > 0 ? 34 : -34);
  const y = Math.max(
    GOAL_CENTRE_Y - GOAL.halfHeight - 30,
    Math.min(GOAL_CENTRE_Y + GOAL.halfHeight + 30, ball.y),
  );
  const distToBall = Math.hypot(ball.x - p.x, ball.y - p.y);
  const ballComingIn = ball.vx * attackDirection(p.team) < -120;
  if ((!world.ball.owner || world.ball.owner.team !== p.team) && distToBall < 130 && ballComingIn) {
    return { x: ball.x, y: ball.y, rush: true };
  }
  if (distToBall < 70 && !world.ball.owner) return { x: ball.x, y: ball.y, rush: true };
  return { x: lineX, y, rush: false };
}

function nearestOpponentToBall(world, teamKey) {
  let best = null;
  let bestDist = Infinity;
  for (const p of world.players) {
    if (p.team === teamKey) continue;
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function teamHasBall(world, teamKey) {
  return world.ball.owner !== null && world.ball.owner.team === teamKey;
}

/** Kick the ball from a player toward a point, with a given speed. */
export function kickBall(world, player, targetX, targetY, speed) {
  const dx = targetX - world.ball.x;
  const dy = targetY - world.ball.y;
  const len = Math.hypot(dx, dy) || 1;
  world.ball.vx = (dx / len) * speed;
  world.ball.vy = (dy / len) * speed;
  world.ball.owner = null;
  world.ball.kickCooldown = PLAYER.kickCooldown;
  player.cooldown = PLAYER.kickCooldown;
}

function shootAtGoal(world, player, power) {
  const targetX = attackGoalLineX(player.team);
  const keeper = world.players.find((p) => p.team !== player.team && p.role === 'GK');
  const farPost = keeper.y > GOAL_CENTRE_Y ? GOAL_CENTRE_Y - GOAL.halfHeight + 14 : GOAL_CENTRE_Y + GOAL.halfHeight - 14;
  const aimY = GOAL_CENTRE_Y + (farPost - GOAL_CENTRE_Y) * (0.55 + world.rng() * 0.45);
  const spread = (1 - power) * 26;
  const speed = BALL.minShotSpeed + power * (BALL.maxShotSpeed - BALL.minShotSpeed);
  kickBall(world, player, targetX, aimY + range(world.rng, -spread, spread), speed);
  world.stats[player.team].shots += 1;
  world.events.push({ type: 'kick', team: player.team, power });
}

function passToTeammate(world, player) {
  const mates = world.players.filter((p) => p.team === player.team && p !== player && p.role !== 'GK');
  if (mates.length === 0) return;
  const dir = attackDirection(player.team);
  const scored = mates.map((m) => {
    const dx = m.x - player.x;
    const dy = m.y - player.y;
    const forward = dx * dir;
    const alignment = forward > 0 ? forward : forward * 0.4;
    return { m, score: alignment - Math.hypot(dx, dy) * 0.35 };
  });
  scored.sort((a, b) => b.score - a.score);
  const target = scored[0].m;
  const lead = 0.35;
  kickBall(world, player, target.x + target.vx * lead, target.y + target.vy * lead, BALL.passSpeed);
  world.stats[player.team].passes += 1;
  world.events.push({ type: 'pass', team: player.team });
}

/** The AI brain for one non-controlled player, run every step. */
function aiThink(world, p, dt) {
  const ball = world.ball;
  const myGoal = teamHasBall(world, p.team);
  const oppHasBall = ball.owner !== null && ball.owner.team !== p.team;
  const speed = PLAYER.maxSpeed * 0.92;

  if (p.role === 'GK') {
    const spot = keeperSpot(world, p);
    steerPlayer(p, spot.x, spot.y, spot.rush ? PLAYER.sprintSpeed : 265, dt);
    return;
  }

  if (ball.owner === p) {
    // Dribbling: sprint up the pitch, shoot in range, pass when crowded.
    const targetX = attackGoalLineX(p.team);
    const distToGoal = Math.abs(targetX - p.x);
    const nearestFoe = nearestOpponentToBall(world, p.team);
    const foeDist = nearestFoe ? Math.hypot(nearestFoe.x - p.x, nearestFoe.y - p.y) : 999;
    if (distToGoal < 290 && Math.abs(p.y - GOAL_CENTRE_Y) < 170 && world.rng() < dt * 1.3) {
      shootAtGoal(world, p, 0.55 + world.rng() * 0.45);
      return;
    }
    if (foeDist < 34 && world.rng() < dt * 1.1) {
      passToTeammate(world, p);
      return;
    }
    const pushX = p.x + attackDirection(p.team) * 90;
    const weave = Math.sin(world.elapsed * 1.7 + p.index * 1.3) * 50;
    const pushY = CENTRE.y + (p.y - CENTRE.y) * 0.55 + weave;
    steerPlayer(p, pushX, pushY, PLAYER.dribbleSpeed, dt);
    return;
  }

  if (myGoal) {
    const spot = supportSpot(world, p);
    steerPlayer(p, spot.x, spot.y, speed * 0.85, dt);
    return;
  }

  if (oppHasBall) {
    const chaser = nearestOpponentToBall(world, p.team === 'azure' ? 'ember' : 'azure');
    // One presser at a time: if the human's player is already on the
    // carrier, the AI holds its shape instead of doubling up.
    const humanOnBall =
      world.controlled &&
      world.controlled.team === p.team &&
      Math.hypot(world.controlled.x - ball.owner.x, world.controlled.y - ball.owner.y) < 80;
    // The nearest outfielder presses the carrier, aiming ahead of them;
    // a defender drops goal-side to form a second line.
    const isChaser = chaser === p && p.role !== 'GK' && !humanOnBall;
    if (isChaser) {
      const carrier = ball.owner;
      steerPlayer(
        p,
        carrier.x + carrier.vx * 0.3,
        carrier.y + carrier.vy * 0.3,
        PLAYER.sprintSpeed * 0.96,
        dt,
      );
    } else if (p.role === 'DF') {
      const dir = attackDirection(p.team);
      const gx = Math.max(PITCH.left + 40, Math.min(PITCH.right - 40, ball.x - dir * 130));
      steerPlayer(p, gx, ball.y, speed, dt);
    } else {
      const spot = defendSpot(world, p);
      steerPlayer(p, spot.x, spot.y, speed * 0.85, dt);
    }
    return;
  }

  // Loose ball: the nearest player of each side chases it.
  const myNearest = world.players
    .filter((q) => q.team === p.team && q.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[0];
  if (myNearest === p) {
    steerPlayer(p, ball.x, ball.y, PLAYER.sprintSpeed, dt);
  } else {
    const spot = defendSpot(world, p);
    steerPlayer(p, spot.x, spot.y, speed * 0.8, dt);
  }
}

/** Human command for the controlled player this step (null = autopilot). */
function applyHuman(world, cmd, dt) {
  const p = world.controlled;
  if (!p) return;
  if (cmd && cmd.move) {
    const withBall = world.ball.owner === p;
    const speed = withBall ? PLAYER.dribbleSpeed : cmd.sprint ? PLAYER.sprintSpeed : PLAYER.maxSpeed;
    const tx = p.x + cmd.move.x * 60;
    const ty = p.y + cmd.move.y * 60;
    steerPlayer(p, tx, ty, speed, dt);
    p.facing = { x: cmd.move.x, y: cmd.move.y };
  } else {
    // No input: stop dead instead of sliding on. With the ball, face the goal.
    p.vx *= Math.max(0, 1 - 8 * dt);
    p.vy *= Math.max(0, 1 - 8 * dt);
    if (world.ball.owner === p) {
      const dir = attackDirection(p.team);
      p.facing = { x: dir, y: 0 };
    }
  }
  if (cmd && cmd.pass && world.ball.owner === p) passToTeammate(world, p);
  if (cmd && cmd.shoot && world.ball.owner === p) {
    const target = cmd.shoot.target ?? null;
    if (target) {
      const speed = BALL.minShotSpeed + cmd.shoot.power * (BALL.maxShotSpeed - BALL.minShotSpeed);
      kickBall(world, p, target.x, target.y, speed);
      world.stats[p.team].shots += 1;
      world.events.push({ type: 'kick', team: p.team, power: cmd.shoot.power });
    } else {
      shootAtGoal(world, p, cmd.shoot.power);
    }
  }
}

/** Autopilot for the controlled player, used by the balance sim and shot scenes. */
export function autopilotCommand(world) {
  const p = world.controlled;
  if (!p) return null;
  const ball = world.ball;
  if (ball.owner === p) {
    const targetX = attackGoalLineX(p.team);
    const distToGoal = Math.abs(targetX - p.x);
    if (distToGoal < 260 && Math.abs(p.y - GOAL_CENTRE_Y) < 170) {
      return { move: null, sprint: false, shoot: { power: 0.8 }, pass: false };
    }
    const dir = attackDirection(p.team);
    return { move: { x: dir, y: (CENTRE.y - p.y) * 0.002 }, sprint: true, shoot: null, pass: false };
  }
  if (!ball.owner || ball.owner.team !== p.team) {
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    return { move: { x: dx / len, y: dy / len }, sprint: true, shoot: null, pass: false };
  }
  const spot = supportSpot(world, p);
  const dx = spot.x - p.x;
  const dy = spot.y - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 10) return { move: null, sprint: false, shoot: null, pass: false };
  return { move: { x: dx / len, y: dy / len }, sprint: false, shoot: null, pass: false };
}

function bounceOffPosts(world) {
  const ball = world.ball;
  for (const gx of [PITCH.left, PITCH.right]) {
    for (const gy of [GOAL_CENTRE_Y - GOAL.halfHeight, GOAL_CENTRE_Y + GOAL.halfHeight]) {
      const dx = ball.x - gx;
      const dy = ball.y - gy;
      const d = Math.hypot(dx, dy);
      const min = BALL.radius + GOAL.postRadius;
      if (d > 0 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = gx + nx * min;
        ball.y = gy + ny * min;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.85;
          ball.vy *= 0.85;
          world.events.push({ type: 'post', team: null });
        }
      }
    }
  }
}

function stepBall(world, dt) {
  const ball = world.ball;
  if (ball.kickCooldown > 0) ball.kickCooldown -= dt;

  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.facing.x * (PLAYER.radius + BALL.radius + 2);
    ball.y = o.y + o.facing.y * (PLAYER.radius + BALL.radius + 2);
    ball.vx = o.vx;
    ball.vy = o.vy;
    return;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const decay = Math.exp(-BALL.friction * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  if (Math.hypot(ball.vx, ball.vy) < 8) {
    ball.vx = 0;
    ball.vy = 0;
  }

  // Walls: the ball stays in play except through a goal mouth.
  const inMouth = Math.abs(ball.y - GOAL_CENTRE_Y) < GOAL.halfHeight;
  if (ball.y < PITCH.top + BALL.radius) {
    ball.y = PITCH.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.7;
  }
  if (ball.y > PITCH.bottom - BALL.radius) {
    ball.y = PITCH.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.7;
  }
  if (ball.x < PITCH.left + BALL.radius && !inMouth) {
    ball.x = PITCH.left + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.7;
  }
  if (ball.x > PITCH.right - BALL.radius && !inMouth) {
    ball.x = PITCH.right - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.7;
  }
  bounceOffPosts(world);
}

function tryTakeBall(world) {
  const ball = world.ball;
  if (ball.owner || ball.kickCooldown > 0) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 460) return;
  let best = null;
  let bestDist = Infinity;
  for (const p of world.players) {
    if (p.cooldown > 0) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (best && bestDist < PLAYER.controlRadius) {
    ball.owner = best;
    ball.vx = 0;
    ball.vy = 0;
    if (best.team === 'azure') switchControlled(world);
  }
}

function tryTackles(world, dt) {
  const ball = world.ball;
  if (!ball.owner || world.kickoffTimer > 0) return;
  const owner = ball.owner;
  for (const p of world.players) {
    if (p.team === owner.team || p.cooldown > 0) continue;
    const d = Math.hypot(p.x - owner.x, p.y - owner.y);
    if (d < PLAYER.radius + 14) {
      p.tackleTimer += dt;
      if (p.tackleTimer >= PLAYER.tackleTime) {
        p.tackleTimer = 0;
        owner.cooldown = PLAYER.kickCooldown;
        ball.owner = p;
        ball.vx = p.vx;
        ball.vy = p.vy;
        p.cooldown = PLAYER.kickCooldown;
        world.events.push({ type: 'steal', team: p.team });
        if (p.team === 'azure') switchControlled(world);
        return;
      }
    } else {
      p.tackleTimer = Math.max(0, p.tackleTimer - dt * 2);
    }
  }
}

function tryKeeperSave(world) {
  const ball = world.ball;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 200) return;
  for (const gk of world.players.filter((p) => p.role === 'GK')) {
    if (gk.saveCooldown > 0) continue;
    // Only a ball actually travelling into this keeper's goal can be saved.
    const headingToGoal = ball.vx * attackDirection(gk.team) < 0;
    if (!headingToGoal) continue;
    const goalX = ownGoalLineX(gk.team);
    const nearGoal = Math.abs(ball.x - goalX) < 170;
    if (!nearGoal) continue;
    const d = Math.hypot(gk.x - ball.x, gk.y - ball.y);
    if (d < PLAYER.radius + BALL.radius + 24) {
      // Parry the ball away from the goal, out of the keeper's reach.
      let nx = ball.x - gk.x;
      let ny = ball.y - gk.y;
      const len = Math.hypot(nx, ny) || 1;
      nx /= len;
      ny /= len;
      if (nx * attackDirection(gk.team) > 0) nx = -nx;
      const parry = 430 + world.rng() * 120;
      ball.vx = nx * parry;
      ball.vy = ny * parry;
      ball.x = gk.x + nx * (PLAYER.radius + BALL.radius + 20);
      ball.y = gk.y + ny * (PLAYER.radius + BALL.radius + 20);
      ball.kickCooldown = 0.3;
      gk.saveCooldown = 0.35;
      world.stats[gk.team].saves += 1;
      world.events.push({ type: 'save', team: gk.team });
      return;
    }
  }
}

function checkGoal(world) {
  const ball = world.ball;
  if (ball.owner) return null;
  const inMouth = Math.abs(ball.y - GOAL_CENTRE_Y) < GOAL.halfHeight - 2;
  if (!inMouth) return null;
  if (ball.x < PITCH.left - 4) return 'ember';
  if (ball.x > PITCH.right + 4) return 'azure';
  return null;
}

/**
 * Advance the match one fixed step. `cmd` is the human command for the
 * controlled Azure player (or null for autopilot). Only call while the
 * phase is 'play'; goal celebrations and the clock live here too.
 */
export function stepWorld(world, dt, cmd) {
  world.events = [];
  if (world.phase === 'goal') {
    world.goalTimer -= dt;
    stepBall(world, dt);
    if (world.goalTimer <= 0) {
      const conceded = world.goalScorer === 'azure' ? 'ember' : 'azure';
      resetKickoff(world, conceded);
      world.phase = 'play';
      world.events.push({ type: 'kickoff', team: conceded });
    }
    return world.events;
  }
  if (world.phase !== 'play') return world.events;

  world.elapsed += dt;
  world.clock -= dt;
  if (world.kickoffTimer > 0) world.kickoffTimer -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.phase = 'fulltime';
    world.events.push({ type: 'fulltime', team: null });
    return world.events;
  }

  for (const p of world.players) {
    if (p.cooldown > 0) p.cooldown -= dt;
    if (p.saveCooldown > 0) p.saveCooldown -= dt;
  }

  // Controlled player: human command, or autopilot when cmd is null.
  const humanCmd = cmd === null ? autopilotCommand(world) : cmd;
  applyHuman(world, humanCmd, dt);
  for (const p of world.players) {
    if (p !== world.controlled) aiThink(world, p, dt);
  }
  for (const p of world.players) movePlayer(p, dt);

  stepBall(world, dt);
  tryKeeperSave(world);
  tryTakeBall(world);
  tryTackles(world, dt);

  const scorer = checkGoal(world);
  if (scorer) {
    world.score[scorer] += 1;
    world.stats[scorer].goals += 1;
    world.goalScorer = scorer;
    world.goalTimer = 2.6;
    world.phase = 'goal';
    world.ball.vx *= 0.25;
    world.ball.vy *= 0.25;
    world.events.push({ type: 'goal', team: scorer });
  }
  return world.events;
}

/** Human-readable clock: 2:00 counts down to 0:00. */
export function clockText(world) {
  const total = Math.max(0, Math.ceil(world.clock));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function resultText(world) {
  if (world.score.azure > world.score.ember) return 'YOU WIN!';
  if (world.score.azure < world.score.ember) return 'EMBER WIN';
  return 'DRAW';
}

export function bestResultKey() {
  return 'azure-strikers.best';
}
