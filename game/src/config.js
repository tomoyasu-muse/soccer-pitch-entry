// Azure Strikers — every tuning number and colour in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A full match lasts two minutes of play. */
export const MATCH_SECONDS = 120;

/** The pitch, inside the HUD bar at the top and the crowd border. */
export const PITCH = {
  left: 64,
  right: 1216,
  top: 104,
  bottom: 688,
};

/** Goal mouths, centred on the pitch's middle line. */
export const GOAL = {
  halfHeight: 62,
  depth: 26,
  postRadius: 5,
};

export const BALL = {
  radius: 7,
  /** Ball speed decays this much per second while rolling free. */
  friction: 1.15,
  /** Loose-ball top speed after a full-power shot. */
  maxShotSpeed: 820,
  minShotSpeed: 380,
  passSpeed: 430,
};

export const PLAYER = {
  radius: 13,
  maxSpeed: 235,
  sprintSpeed: 305,
  /** Top speed while dribbling — slower than a sprint, so a press can catch you. */
  dribbleSpeed: 245,
  accel: 1500,
  /** How close a player must be to take control of a loose ball. */
  controlRadius: 24,
  /** How long an opponent must stay glued to the carrier to steal. */
  tackleTime: 0.24,
  /** Seconds after a steal or kick before the ball can be taken again. */
  kickCooldown: 0.25,
};

export const TEAMS = {
  azure: {
    name: 'AZURE',
    fullName: 'Azure Strikers',
    shirt: '#19b8e6',
    trim: '#eafcff',
    shorts: '#0b5f7d',
    attacksRight: true,
  },
  ember: {
    name: 'EMBER',
    fullName: 'Ember Rovers',
    shirt: '#ff5a3c',
    trim: '#ffe9d6',
    shorts: '#7d1e0b',
    attacksRight: false,
  },
};

/** Squad numbers, in formation order: keeper, two defenders, two forwards. */
export const SQUAD_NUMBERS = [1, 4, 5, 9, 10];

export const PALETTE = {
  pitchA: '#2f9e4f',
  pitchB: '#2a8f47',
  pitchLine: '#eaf7ee',
  crowd: '#101a26',
  board: '#0d1622',
  panel: '#0f1c2b',
  text: '#f2f7fa',
  muted: '#9fb4c0',
  gold: '#ffd23e',
  ball: '#f8fafc',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'azure-strikers.best';
