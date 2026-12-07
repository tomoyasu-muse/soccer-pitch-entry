// Synthesised sound only — no audio files, no network. Every sound is built
// from oscillators and filtered noise, and the whole module stays silent
// until the player first interacts (browsers block audio before a gesture).

let ctx = null;
let muted = false;

function audio() {
  if (muted) return null;
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, when = 0, slideTo = null) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain, filterFreq, when = 0, slideTo = null) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, t0);
  if (slideTo !== null) filter.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

/** Short thump when a foot meets the ball; louder for harder kicks. */
export function playKick(power) {
  tone(150 + power * 60, 0.09, 'sine', 0.25 + power * 0.3, 0, 60);
  noise(0.06, 0.12 + power * 0.12, 900);
}

/** A pass is a softer, higher tap than a shot. */
export function playPass() {
  tone(220, 0.07, 'triangle', 0.18, 0, 110);
}

/** The referee's whistle: two short blasts, or one long one for full time. */
export function playWhistle(long = false) {
  const blasts = long ? [0, 0.55] : [0, 0.22];
  for (const at of blasts) {
    tone(2350, long ? 0.5 : 0.16, 'square', 0.07, at);
    tone(2480, long ? 0.5 : 0.16, 'square', 0.05, at);
    noise(long ? 0.5 : 0.16, 0.04, 2400, at);
  }
}

/** Crowd roar that swells after a goal. */
export function playCheer() {
  noise(1.6, 0.28, 700, 0, 1400);
  noise(1.2, 0.18, 500, 0.15, 1100);
  tone(523, 0.5, 'triangle', 0.06, 0.05);
  tone(659, 0.5, 'triangle', 0.06, 0.15);
  tone(784, 0.7, 'triangle', 0.07, 0.25);
}

/** A soft click for menu moves. */
export function playClick() {
  tone(660, 0.06, 'triangle', 0.12);
}

/** A low groan when the other side scores. */
export function playGroan() {
  noise(0.9, 0.14, 300, 0, 180);
  tone(196, 0.5, 'sawtooth', 0.05, 0, 130);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}
