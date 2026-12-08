// AudioWorklet sources, registered from blob URLs so the app is plain static files.

export const PITCH_SRC = `
class PitchShift extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{ name: 'semitones', defaultValue: 0, minValue: -24, maxValue: 24, automationRate: 'a-rate' }];
  }
  constructor() {
    super();
    this.L = 8192;
    this.G = 2048;          // grain length in samples
    this.bufL = new Float32Array(this.L);
    this.bufR = new Float32Array(this.L);
    this.wp = 0;
    this.d = 0;             // current delay (samples)
  }
  process(inputs, outputs, params) {
    const inp = inputs[0], out = outputs[0];
    if (!out || !out.length) return true;
    const n = out[0].length;
    const inL = inp && inp[0] ? inp[0] : null;
    const inR = inp && inp[1] ? inp[1] : inL;
    const outL = out[0];
    const outR = out[1] || out[0];
    const semiP = params.semitones;
    const L = this.L, G = this.G, half = G / 2;
    const bL = this.bufL, bR = this.bufR;
    for (let i = 0; i < n; i++) {
      bL[this.wp] = inL ? inL[i] : 0;
      bR[this.wp] = inR ? inR[i] : 0;
      const semi = semiP.length > 1 ? semiP[i] : semiP[0];
      const ratio = Math.pow(2, semi / 12);
      this.d += (1 - ratio);
      if (this.d >= G) this.d -= G;
      if (this.d < 0) this.d += G;
      const d1 = this.d;
      let d2 = d1 + half;
      if (d2 >= G) d2 -= G;
      let g1 = 1 - Math.abs(d1 / half - 1);
      if (g1 < 0) g1 = 0; if (g1 > 1) g1 = 1;
      const g2 = 1 - g1;
      // read tap
      const read = (buf, delay) => {
        let p = this.wp - 1 - delay;
        while (p < 0) p += L;
        const i0 = Math.floor(p);
        const frac = p - i0;
        const i1 = (i0 + 1) % L;
        return buf[i0] * (1 - frac) + buf[i1] * frac;
      };
      outL[i] = g1 * read(bL, d1) + g2 * read(bL, d2);
      if (out.length > 1) outR[i] = g1 * read(bR, d1) + g2 * read(bR, d2);
      this.wp = (this.wp + 1) % L;
    }
    return true;
  }
}
registerProcessor('pitch-shift', PitchShift);
`;

export const RECORDER_SRC = `
class Recorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = false;
    this.buf = [];
    this.count = 0;
    this.port.onmessage = (e) => {
      const d = e.data;
      if (d === 'start') { this.buf = []; this.count = 0; this.on = true; }
      else if (d === 'stop') { this.on = false; this.flush(); this.port.postMessage({ done: true, frames: this.count }); }
    };
  }
  flush() {
    if (!this.buf.length) return;
    let total = 0;
    for (const b of this.buf) total += b.length;
    const out = new Float32Array(total);
    let o = 0;
    for (const b of this.buf) { out.set(b, o); o += b.length; }
    this.buf = [];
    this.port.postMessage({ pcm: out }, [out.buffer]);
  }
  process(inputs) {
    const inp = inputs[0];
    if (this.on && inp && inp[0]) {
      const ch = inp[0];
      this.buf.push(new Float32Array(ch));
      this.count += ch.length;
      if (this.buf.length >= 300) this.flush();
    }
    return true;
  }
}
registerProcessor('recorder', Recorder);
`;

export const METER_SRC = `
class Meter extends AudioWorkletProcessor {
  constructor() { super(); this.peak = 0; }
  process(inputs) {
    const inp = inputs[0];
    if (inp && inp[0]) {
      let p = 0;
      const d = inp[0];
      for (let i = 0; i < d.length; i += 8) { const v = Math.abs(d[i]); if (v > p) p = v; }
      this.port.postMessage(p);
    }
    return true;
  }
}
registerProcessor('meter', Meter);
`;

export async function registerWorklets(ctx) {
  const mods = [PITCH_SRC, RECORDER_SRC];
  for (const src of mods) {
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
  }
}
