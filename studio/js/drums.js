// Synthesised drum kit + step sequencer. Works with both live AudioContext and
// OfflineAudioContext, so the same pattern lands in the exported file.

export const LANES = [
  { id: 'kick', name: 'كيك' },
  { id: 'clap', name: 'كلاب' },
  { id: 'snare', name: 'سنير' },
  { id: 'hat', name: 'هاي هات' },
  { id: 'ohat', name: 'هات مفتوح' },
  { id: 'bass', name: '808' },
  { id: 'riq', name: 'رق' },
  { id: 'stab', name: 'ستاب' },
];

export const STEPS = 16;

export const PRESETS = {
  'مهرجان': {
    kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0],
    clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    snare:[0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,1],
    hat:  [1,1,0,1, 1,1,0,1, 1,1,0,1, 1,1,1,1],
    ohat: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
    bass: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0],
    riq:  [0,1,0,1, 0,1,0,1, 0,1,0,1, 0,1,1,1],
    stab: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
  },
  'راب': {
    kick: [1,0,0,1, 0,0,1,0, 1,0,0,0, 0,0,1,0],
    clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    snare:[0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:  [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    ohat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,1],
    bass: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    riq:  [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    stab: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
  },
  'شعبي': {
    kick: [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,0,1,0],
    clap: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,1,0],
    snare:[0,0,1,0, 0,0,0,0, 0,0,1,0, 0,0,0,1],
    hat:  [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
    ohat: [0,0,0,1, 0,0,0,1, 0,0,0,1, 0,0,0,1],
    bass: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    riq:  [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1],
    stab: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0],
  },
  'فاضي': {
    kick: [], clap: [], snare: [], hat: [], ohat: [], bass: [], riq: [], stab: [],
  },
};

export function emptyPattern() {
  const p = {};
  for (const l of LANES) p[l.id] = new Array(STEPS).fill(0);
  return p;
}

export function patternFromPreset(name) {
  const p = emptyPattern();
  const src = PRESETS[name];
  if (!src) return p;
  for (const l of LANES) {
    const arr = src[l.id] || [];
    for (let i = 0; i < STEPS; i++) p[l.id][i] = arr[i] ? 1 : 0;
  }
  return p;
}

function noiseBuffer(ctx, seconds = 0.5) {
  const n = Math.floor(ctx.sampleRate * seconds);
  const b = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

let noiseCache = new WeakMap();
function noise(ctx) {
  let b = noiseCache.get(ctx);
  if (!b) { b = noiseBuffer(ctx, 0.6); noiseCache.set(ctx, b); }
  return b;
}

// Play one drum hit at time t into destination.
export function playHit(ctx, dest, lane, t, velocity = 1) {
  const v = velocity;
  if (lane === 'kick') {
    const o = ctx.createOscillator(); o.type = 'sine';
    const g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1.0 * v, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + 0.35);
  } else if (lane === 'bass') {
    const o = ctx.createOscillator(); o.type = 'sine';
    const g = ctx.createGain();
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.4);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.9 * v, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + 0.6);
  } else if (lane === 'clap' || lane === 'snare' || lane === 'hat' || lane === 'ohat' || lane === 'riq') {
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    if (lane === 'clap') {
      f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 1.2;
      g.gain.setValueAtTime(0.0001, t);
      for (let i = 0; i < 3; i++) {
        const tt = t + i * 0.012;
        g.gain.setValueAtTime(0.85 * v, tt);
        g.gain.exponentialRampToValueAtTime(0.15 * v, tt + 0.011);
      }
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
    } else if (lane === 'snare') {
      f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.7;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.7 * v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    } else if (lane === 'hat') {
      f.type = 'highpass'; f.frequency.value = 8500;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.45 * v, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    } else if (lane === 'ohat') {
      f.type = 'highpass'; f.frequency.value = 7500;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.4 * v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    } else {
      f.type = 'bandpass'; f.frequency.value = 6200; f.Q.value = 2.5;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35 * v, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    }
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t); src.stop(t + 0.7);
  } else if (lane === 'stab') {
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 2400;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22 * v, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    const freqs = [220, 277.18, 329.63];
    for (const fr of freqs) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr;
      o.connect(f); o.start(t); o.stop(t + 0.32);
    }
    f.connect(g); g.connect(dest);
  }
}

export function scheduleStep(ctx, dest, pattern, step, t, gain = 1) {
  for (const l of LANES) {
    const arr = pattern[l.id];
    if (arr && arr[step]) playHit(ctx, dest, l.id, t, gain);
  }
}

// Live sequencer loop for the running transport.
export class DrumPlayer {
  constructor(ctx, dest) {
    this.ctx = ctx; this.dest = dest;
    this.timer = null; this.step = 0; this.next = 0;
    this.bpm = 100; this.pattern = emptyPattern(); this.on = true; this.gain = 0.7;
    this.onStep = null;
  }
  start(atTime, bpm, pattern, startStep = 0) {
    this.stop();
    this.bpm = bpm; this.pattern = pattern; this.step = startStep;
    this.next = atTime;
    this.timer = setInterval(() => this.tick(), 25);
    this.tick();
  }
  tick() {
    if (!this.on) return;
    const ahead = this.ctx.currentTime + 0.12;
    const spb = 60 / this.bpm / 4;
    let guard = 0;
    while (this.next < ahead && guard++ < 64) {
      scheduleStep(this.ctx, this.dest, this.pattern, this.step, this.next, this.gain);
      if (this.onStep) this.onStep(this.step, this.next);
      this.step = (this.step + 1) % STEPS;
      this.next += spb;
    }
  }
  setBpm(bpm) { this.bpm = bpm; }
  setPattern(p) { this.pattern = p; }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; }
}
