// Deterministic screenshot scenes: ?shot=start|play|goal|fulltime&seed=1
// Each scene builds a fixed world state and tells main.js when it is ready
// to photograph (window.__shotReady). The scenes never run the live loop.

import { createWorld, resetKickoff, stepWorld } from './world.js';
import { PITCH } from './config.js';

const CENTRE = { x: (PITCH.left + PITCH.right) / 2, y: (PITCH.top + PITCH.bottom) / 2 };

/** Run the world forward with the autopilot for `seconds` of play. */
function simulate(world, seconds) {
  const steps = Math.round(seconds * 60);
  world.phase = 'play';
  for (let i = 0; i < steps; i++) {
    stepWorld(world, 1 / 60, null);
    if (world.phase !== 'play') break;
  }
}

function placeForPlay(world) {
  // A lively mid-match moment: ball loose near the Ember box, both teams
  // closing in, clock at 1:24, score 1-0 to Azure.
  world.score.azure = 1;
  world.score.ember = 0;
  world.clock = 84;
  world.ball.owner = null;
  world.ball.x = 1020;
  world.ball.y = 380;
  world.ball.vx = -140;
  world.ball.vy = 60;
  const azureFw = world.players.find((p) => p.team === 'azure' && p.role === 'FW' && p.index === 3);
  azureFw.x = 980;
  azureFw.y = 400;
  azureFw.facing = { x: 1, y: 0 };
  const azureFw2 = world.players.find((p) => p.team === 'azure' && p.role === 'FW' && p.index === 4);
  azureFw2.x = 940;
  azureFw2.y = 300;
  const emberDf = world.players.find((p) => p.team === 'ember' && p.role === 'DF' && p.index === 1);
  emberDf.x = 1060;
  emberDf.y = 360;
  const emberDf2 = world.players.find((p) => p.team === 'ember' && p.role === 'DF' && p.index === 2);
  emberDf2.x = 1040;
  emberDf2.y = 470;
  const emberGk = world.players.find((p) => p.team === 'ember' && p.role === 'GK');
  emberGk.x = 1170;
  emberGk.y = 392;
  const azureDf = world.players.find((p) => p.team === 'azure' && p.role === 'DF' && p.index === 1);
  azureDf.x = 700;
  azureDf.y = 280;
  const azureDf2 = world.players.find((p) => p.team === 'azure' && p.role === 'DF' && p.index === 2);
  azureDf2.x = 690;
  azureDf2.y = 520;
  const azureGk = world.players.find((p) => p.team === 'azure' && p.role === 'GK');
  azureGk.x = 110;
  azureGk.y = 400;
  const emberFw = world.players.find((p) => p.team === 'ember' && p.role === 'FW' && p.index === 3);
  emberFw.x = 820;
  emberFw.y = 440;
  const emberFw2 = world.players.find((p) => p.team === 'ember' && p.role === 'FW' && p.index === 4);
  emberFw2.x = 860;
  emberFw2.y = 250;
  world.controlled = azureFw;
  for (const p of world.players) p.controlled = p === azureFw;
}

/**
 * Build the world for a shot scene. Returns { world, phase, countdown } for
 * main.js to display, or null when no ?shot= is present.
 */
export function buildShotScene(params) {
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number(params.get('seed') || '1');
  const world = createWorld(seed);

  if (shot === 'start') {
    resetKickoff(world, 'azure');
    return { world, phase: 'title', countdown: 3 };
  }
  if (shot === 'play') {
    simulate(world, 6);
    placeForPlay(world);
    world.phase = 'play';
    return { world, phase: 'play', countdown: 3 };
  }
  if (shot === 'goal') {
    simulate(world, 6);
    placeForPlay(world);
    world.phase = 'play';
    world.score.azure = 2;
    world.score.ember = 0;
    world.stats.azure.goals = 2;
    world.stats.azure.shots = 5;
    world.stats.ember.shots = 3;
    world.clock = 61;
    world.goalScorer = 'azure';
    world.phase = 'goal';
    world.goalTimer = 2.0;
    world.ball.x = PITCH.right + 14;
    world.ball.y = CENTRE.y + 6;
    world.ball.vx = 40;
    world.ball.vy = 0;
    world.ball.owner = null;
    return { world, phase: 'goal', countdown: 3 };
  }
  if (shot === 'fulltime') {
    simulate(world, 6);
    placeForPlay(world);
    world.phase = 'play';
    world.score.azure = 2;
    world.score.ember = 1;
    world.stats.azure.goals = 2;
    world.stats.ember.goals = 1;
    world.stats.azure.shots = 9;
    world.stats.ember.shots = 7;
    world.stats.azure.passes = 14;
    world.stats.ember.passes = 11;
    world.stats.azure.saves = 3;
    world.stats.ember.saves = 4;
    world.clock = 0;
    world.phase = 'fulltime';
    return { world, phase: 'fulltime', countdown: 3 };
  }
  return null;
}
