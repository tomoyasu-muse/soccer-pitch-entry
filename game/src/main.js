// Azure Strikers — the game loop: states, input, sounds and the clock.
// A 2-minute 5-a-side football match. You control the ringed Azure player
// (it switches to the Azure player nearest the ball). First to the final
// whistle with more goals wins.

import { BEST_KEY, MATCH_SECONDS, STEP, VIEW } from './config.js';
import { createInput, endFrame, moveDirection, wasPressed } from './input.js';
import { createWorld, clockText, resetKickoff, resultText, stepWorld } from './world.js';
import { render } from './render.js';
import { buildShotScene } from './shots.js';
import {
  isMuted,
  playCheer,
  playClick,
  playGroan,
  playKick,
  playPass,
  playWhistle,
  toggleMute,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale);
  canvas.height = Math.round(VIEW.height * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
  ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
}

const input = createInput(canvas);
const params = new URLSearchParams(window.location.search);
const shotScene = buildShotScene(params);

const game = {
  world: shotScene ? shotScene.world : createWorld(1),
  phase: shotScene ? shotScene.phase : 'title',
  countdown: 3,
  countdownTimer: 0,
  charge: 0,
  charging: false,
  time: 0,
  bestLine: loadBestLine(),
  shotMode: Boolean(shotScene),
};

function loadBestLine() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return null;
    const best = JSON.parse(raw);
    return `Best result: AZURE ${best.azure} — ${best.ember} EMBER (${best.when})`;
  } catch {
    return null;
  }
}

function saveBest() {
  const w = game.world;
  const prev = loadBestLine();
  const better =
    !prev ||
    w.score.azure - w.score.ember > 0 ||
    (w.score.azure - w.score.ember === 0 && w.score.azure > 0);
  if (!better && prev) return;
  try {
    window.localStorage.setItem(
      BEST_KEY,
      JSON.stringify({
        azure: w.score.azure,
        ember: w.score.ember,
        when: new Date().toLocaleDateString(),
      }),
    );
    game.bestLine = loadBestLine();
  } catch {
    // Private mode: the match still counts, it just is not remembered.
  }
}

function setPhase(phase) {
  game.phase = phase;
  game.world.phase = phase === 'paused' ? 'play' : phase;
  if (phase === 'countdown') {
    game.countdown = 3;
    game.countdownTimer = 3.2;
    playWhistle();
  }
  if (phase === 'fulltime') {
    saveBest();
    playWhistle(true);
  }
  announce();
}

function announce() {
  const w = game.world;
  const lines = {
    title: 'Azure Strikers. Press Enter to kick off.',
    countdown: 'Kick-off in 3, 2, 1.',
    play: `Playing. Azure ${w.score.azure}, Ember ${w.score.ember}, ${clockText(w)} left.`,
    goal: `Goal! Azure ${w.score.azure}, Ember ${w.score.ember}.`,
    paused: 'Paused.',
    fulltime: `Full time. ${resultText(w)} Azure ${w.score.azure}, Ember ${w.score.ember}.`,
  };
  statusEl.textContent = lines[game.phase] ?? '';
}

function startMatch() {
  game.world = createWorld((Math.random() * 1e9) | 0);
  resetKickoff(game.world, 'azure');
  game.charge = 0;
  game.charging = false;
  setPhase('countdown');
}

/** Build this frame's command for the controlled player from the input. */
function humanCommand(dt) {
  const move = moveDirection(input);
  const cmd = {
    move,
    sprint: input.keys.has('sprint'),
    shoot: null,
    pass: wasPressed(input, 'pass'),
  };
  if (input.keys.has('shoot') && game.world.ball.owner === game.world.controlled) {
    game.charging = true;
    game.charge = Math.min(1, game.charge + dt / 0.9);
  } else if (game.charging) {
    game.charging = false;
    const power = Math.max(0.25, game.charge);
    game.charge = 0;
    if (game.world.ball.owner === game.world.controlled) {
      cmd.shoot = { power };
    }
  } else {
    game.charge = 0;
  }
  if (input.clicked && game.world.ball.owner === game.world.controlled) {
    cmd.shoot = { power: 0.75, target: { x: input.mouseX, y: input.mouseY } };
    game.charging = false;
    game.charge = 0;
  }
  return cmd;
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'goal') {
      game.phase = 'goal';
      announce();
      if (e.team === 'azure') playCheer();
      else playGroan();
      playWhistle();
    } else if (e.type === 'kick') {
      playKick(e.power);
    } else if (e.type === 'pass') {
      playPass();
    } else if (e.type === 'fulltime') {
      setPhase('fulltime');
    }
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = STEP;
  game.time += dt;

  if (game.shotMode) {
    render(ctx, game.world, {
      phase: game.phase,
      time: game.time,
      charge: 0,
      countdown: 3,
      bestLine: game.bestLine,
    });
    return;
  }

  if (wasPressed(input, 'mute')) {
    toggleMute();
    playClick();
  }

  if (game.phase === 'title') {
    if (wasPressed(input, 'confirm')) {
      playClick();
      startMatch();
    }
  } else if (game.phase === 'countdown') {
    game.countdownTimer -= dt;
    game.countdown = Math.max(1, Math.ceil(game.countdownTimer - 0.2));
    if (game.countdownTimer <= 0) setPhase('play');
  } else if (game.phase === 'play') {
    if (wasPressed(input, 'pause')) {
      setPhase('paused');
      playClick();
    } else if (wasPressed(input, 'restart')) {
      startMatch();
    } else {
      const cmd = humanCommand(dt);
      const events = stepWorld(game.world, dt, cmd);
      if (game.world.phase === 'goal') game.phase = 'goal';
      handleEvents(events);
    }
  } else if (game.phase === 'goal') {
    const events = stepWorld(game.world, dt, null);
    if (game.world.phase === 'play') {
      game.phase = 'play';
      announce();
    }
    handleEvents(events);
  } else if (game.phase === 'paused') {
    if (wasPressed(input, 'pause')) {
      setPhase('play');
      playClick();
    } else if (wasPressed(input, 'restart')) {
      startMatch();
    }
  } else if (game.phase === 'fulltime') {
    if (wasPressed(input, 'restart') || wasPressed(input, 'confirm')) {
      playClick();
      startMatch();
    }
  }

  render(ctx, game.world, {
    phase: game.phase,
    time: game.time,
    charge: game.charge,
    countdown: game.countdown,
    bestLine: game.bestLine,
  });
  endFrame(input);
}

fitCanvas();
window.addEventListener('resize', fitCanvas);
announce();
requestAnimationFrame(frame);

// Test hooks: the playtest and the screenshot script read these.
window.__game = game;
window.__shotReady = Boolean(shotScene);
if (shotScene) {
  // One still frame is enough; the scene is already posed.
  render(ctx, game.world, {
    phase: game.phase,
    time: 0.5,
    charge: 0,
    countdown: 3,
    bestLine: game.bestLine,
  });
}
