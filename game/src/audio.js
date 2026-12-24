// Synthesised sound for Emberfall Vale: no audio files, just WebAudio
// oscillators and filtered noise. Everything is created lazily on the
// first user gesture, and M mutes the lot.

let ctx = null;
let master = null;
let muted = false;
let ambienceTimer = 0;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain = 0.12, cutoff = 1200, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const env = ctx.createGain();
  env.gain.value = gain;
  src.connect(filter).connect(env).connect(master);
  src.start(t0);
}

export const sfx = {
  swing() { noiseBurst(0.14, 0.07, 2600); tone(620, 0.12, 'triangle', 0.04, 180); },
  hit() { noiseBurst(0.1, 0.14, 700); tone(150, 0.12, 'square', 0.07, 70); },
  hurt() { tone(220, 0.22, 'sawtooth', 0.1, 110); },
  beastDown() { tone(330, 0.3, 'triangle', 0.12, 55); noiseBurst(0.25, 0.08, 500); },
  coin() { tone(988, 0.09, 'sine', 0.12); tone(1319, 0.16, 'sine', 0.12, null, 0.07); },
  shard() {
    tone(784, 0.18, 'sine', 0.12);
    tone(1175, 0.22, 'sine', 0.11, null, 0.09);
    tone(1568, 0.3, 'sine', 0.09, null, 0.18);
  },
  heal() { tone(523, 0.25, 'sine', 0.1, 784); },
  quest() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.13, null, i * 0.11));
  },
  beacon() {
    [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.6, 'sine', 0.12, null, i * 0.13));
    noiseBurst(0.8, 0.05, 900, 0.1);
  },
  talk() { tone(440, 0.08, 'triangle', 0.07); tone(554, 0.1, 'triangle', 0.07, null, 0.08); },
  mount() { tone(196, 0.16, 'triangle', 0.1, 262); noiseBurst(0.12, 0.05, 600, 0.05); },
  splash() { noiseBurst(0.3, 0.06, 900); },
  levelUp() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, null, i * 0.09)); },
  victory() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.5, 'triangle', 0.13, null, i * 0.16));
  },
};

// Gentle daytime birdsong / night crickets, called once a frame with dt.
export function ambience(dt, isNight) {
  if (!ctx || muted) return;
  ambienceTimer -= dt;
  if (ambienceTimer > 0) return;
  ambienceTimer = 2.5 + Math.random() * 5;
  if (isNight) {
    for (let i = 0; i < 3; i += 1) tone(4200, 0.05, 'sine', 0.015, 3800, i * 0.12);
  } else {
    const base = 2100 + Math.random() * 900;
    tone(base, 0.12, 'sine', 0.025, base * 1.25);
    tone(base * 1.1, 0.1, 'sine', 0.02, base * 0.9, 0.16);
  }
}
