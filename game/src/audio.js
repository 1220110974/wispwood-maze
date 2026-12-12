// Procedural sound: no audio files, just oscillators shaped into
// chimes, thuds and a soft night pad. Everything starts on the first
// user gesture, as browsers require, and M mutes the lot.

let ctx = null;
let master = null;
let muted = false;
let padStarted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startNightPad();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, { type = 'sine', at = 0, dur = 0.25, gain = 0.18, slideTo = null } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function startNightPad() {
  if (!ctx || padStarted) return;
  padStarted = true;
  const padGain = ctx.createGain();
  padGain.gain.value = 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  padGain.connect(filter).connect(master);
  for (const freq of [196, 294, 392]) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.detune.value = (Math.random() - 0.5) * 8;
    osc.connect(padGain);
    osc.start();
  }
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 140;
  lfo.connect(lfoGain).connect(filter.frequency);
  lfo.start();
}

export const sfx = {
  step() {
    tone(140 + Math.random() * 40, { type: 'triangle', dur: 0.07, gain: 0.03 });
  },
  bump() {
    tone(90, { type: 'sine', dur: 0.12, gain: 0.1, slideTo: 55 });
  },
  firefly() {
    tone(1318, { dur: 0.18, gain: 0.1 });
    tone(1975, { at: 0.06, dur: 0.22, gain: 0.08 });
  },
  key() {
    tone(880, { type: 'triangle', dur: 0.16, gain: 0.12 });
    tone(1174, { type: 'triangle', at: 0.09, dur: 0.2, gain: 0.12 });
    tone(1568, { type: 'triangle', at: 0.18, dur: 0.3, gain: 0.1 });
  },
  unlock() {
    tone(160, { type: 'square', dur: 0.1, gain: 0.05, slideTo: 90 });
    tone(659, { type: 'triangle', at: 0.1, dur: 0.3, gain: 0.12 });
    tone(988, { type: 'triangle', at: 0.2, dur: 0.4, gain: 0.1 });
  },
  flask() {
    tone(520, { dur: 0.2, gain: 0.1, slideTo: 780 });
  },
  hint() {
    tone(1046, { dur: 0.35, gain: 0.07 });
    tone(1046, { at: 0.22, dur: 0.35, gain: 0.05 });
  },
  denied() {
    tone(220, { type: 'triangle', dur: 0.16, gain: 0.09 });
    tone(185, { type: 'triangle', at: 0.13, dur: 0.22, gain: 0.09 });
  },
  win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) =>
      tone(f, { type: 'triangle', at: i * 0.13, dur: 0.55, gain: 0.13 }));
  },
};
