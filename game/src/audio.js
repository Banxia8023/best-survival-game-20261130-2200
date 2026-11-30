// Synthesized sound effects for Ember Isle — WebAudio oscillators and
// filtered noise only, no audio files, no network. Silent until the first
// user gesture creates the AudioContext.
let ctx = null;
let master = null;

export function ensureAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return true;
  } catch {
    return false;
  }
}

function tone(freq, dur, type = 'sine', slideTo = null, when = 0) {
  if (!ctx || !master) return;
  try {
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.9, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  } catch { /* audio is best-effort */ }
}

function noise(dur, filterFreq, when = 0, gainValue = 0.7) {
  if (!ctx || !master) return;
  try {
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainValue, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
  } catch { /* audio is best-effort */ }
}

export const sfx = {
  chop() { noise(0.09, 900); tone(140, 0.08, 'triangle', 70); },
  mine() { tone(420, 0.07, 'square', 180); noise(0.06, 2400, 0, 0.4); },
  pickup() { tone(660, 0.07, 'sine', 990); },
  eat() { tone(300, 0.09, 'sine', 180); tone(240, 0.12, 'sine', 150, 0.1); },
  build() { tone(220, 0.1, 'triangle', 330); noise(0.14, 1200, 0.02, 0.5); tone(330, 0.12, 'triangle', 440, 0.1); },
  hurt() { tone(160, 0.22, 'sawtooth', 60); noise(0.15, 500); },
  slay() { tone(520, 0.1, 'square', 780); tone(780, 0.14, 'square', 1040, 0.08); },
  howl() { tone(380, 0.9, 'sine', 620); tone(392, 0.9, 'sine', 640, 0.05); },
  cook() { noise(0.3, 700, 0, 0.5); tone(500, 0.2, 'sine', 700, 0.05); },
  dawn() { tone(392, 0.25, 'sine'); tone(523, 0.3, 'sine', null, 0.15); tone(659, 0.35, 'sine', null, 0.3); },
  over() { tone(220, 0.5, 'sawtooth', 110); tone(165, 0.7, 'sawtooth', 82, 0.25); },
};
