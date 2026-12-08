// Effects chain shared by live playback and offline render.

export const dbToGain = (db) => Math.pow(10, db / 20);

export const DEFAULT_FX = {
  enabled: false,
  volume: 0, pan: 0, hp: 0, low: 0, mid: 0, high: 0,
  comp: 0, drive: 0, filter: 20000, pitch: 0,
  reverb: 0, delay: 0, feedback: 0.3, delayDiv: 4,
  gate: 0, gateDiv: 4, doubler: 0,
};

export const FX_SPEC = [
  { k: 'volume', label: 'مستوى', min: -24, max: 12, step: 1, unit: 'dB' },
  { k: 'pan', label: 'يمين / شمال', min: -1, max: 1, step: 0.05, unit: '' },
  { k: 'hp', label: 'قص الواطي', min: 0, max: 400, step: 5, unit: 'Hz' },
  { k: 'low', label: 'بيس', min: -15, max: 15, step: 1, unit: 'dB' },
  { k: 'mid', label: 'وسط', min: -15, max: 15, step: 1, unit: 'dB' },
  { k: 'high', label: 'عالي', min: -15, max: 15, step: 1, unit: 'dB' },
  { k: 'comp', label: 'ضغط', min: 0, max: 1, step: 0.05, unit: '' },
  { k: 'drive', label: 'تشويش', min: 0, max: 1, step: 0.02, unit: '' },
  { k: 'filter', label: 'فلتر', min: 400, max: 20000, step: 100, unit: 'Hz' },
  { k: 'pitch', label: 'بيتش', min: -12, max: 12, step: 1, unit: 'نغمة' },
  { k: 'reverb', label: 'ريفيرب', min: 0, max: 1, step: 0.02, unit: '' },
  { k: 'delay', label: 'إيكو', min: 0, max: 1, step: 0.02, unit: '' },
  { k: 'feedback', label: 'تكرار الإيكو', min: 0, max: 0.85, step: 0.02, unit: '' },
  { k: 'gate', label: 'قطّاعة', min: 0, max: 1, step: 0.02, unit: '' },
  { k: 'gateDiv', label: 'سرعة القطّاعة', min: 1, max: 8, step: 1, unit: '' },
  { k: 'doubler', label: 'دبل الصوت', min: 0, max: 1, step: 0.05, unit: '' },
];

export const FX_PRESETS = [
  { name: 'نضيف', fx: {} },
  { name: 'مهرجان', fx: { drive: 0.35, gate: 0.45, gateDiv: 4, delay: 0.18, reverb: 0.15, high: 3, comp: 0.5 } },
  { name: 'راب', fx: { low: 3, drive: 0.5, comp: 0.6, delay: 0.12, reverb: 0.08, high: -2 } },
  { name: 'تليفون', fx: { hp: 500, filter: 3200, drive: 0.4, comp: 0.7, reverb: 0.05 } },
  { name: 'صوت ناعم', fx: { hp: 120, reverb: 0.35, delay: 0.1, comp: 0.3 } },
  { name: 'وحش', fx: { pitch: -5, reverb: 0.3, drive: 0.2, gate: 0.2 } },
  { name: 'دبل قوي', fx: { doubler: 0.8, reverb: 0.2, delay: 0.15 } },
];

export function makeImpulse(ctx, seconds = 2.2, decay = 2.6) {
  const sr = ctx.sampleRate;
  const len = Math.max(1, Math.floor(sr * seconds));
  const buf = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
    }
  }
  return buf;
}

export function squashCurve(amount) {
  const n = 2048;
  const curve = new Float32Array(n);
  const e = 1 / (1 + 2 * Math.max(0, Math.min(1, amount)));
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.sign(x) * Math.pow(Math.abs(x), e);
  }
  return curve;
}

export function softClipCurve() {
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(1.3 * x) / Math.tanh(1.3) * 0.97;
  }
  return curve;
}

export function driveCurve(amount) {
  const n = 1024;
  const curve = new Float32Array(n);
  if (amount <= 0.001) {
    for (let i = 0; i < n; i++) curve[i] = (i / (n - 1)) * 2 - 1;
    return curve;
  }
  const k = 1 + amount * 8;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(k * x) / Math.tanh(k);
  }
  return curve;
}

// buildChain(ctx, fx, bpm, bypass) -> { input, output, apply(fx), dispose() }
// bypass = true routes input straight to the output: the take plays exactly as recorded.
export function buildChain(ctx, fxIn, bpm = 100, bypass = false) {
  let fx = Object.assign({}, DEFAULT_FX, fxIn);
  const input = ctx.createGain();

  if (bypass) {
    const panB = ctx.createStereoPanner();
    const outB = ctx.createGain();
    outB.gain.value = dbToGain(fx.volume || 0);
    input.connect(panB); panB.connect(outB);
    return {
      input, output: outB, bypass: true,
      apply(next) {
        fx = Object.assign({}, fx, next);
        panB.pan.value = fx.pan || 0;
        outB.gain.value = dbToGain(fx.volume || 0);
      },
      dispose() { try { outB.disconnect(); } catch (e) {} },
      get fx() { return fx; },
    };
  }

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = fx.hp; hp.Q.value = 0.7;

  const low = ctx.createBiquadFilter();
  low.type = 'lowshelf'; low.frequency.value = 200; low.gain.value = fx.low;

  const mid = ctx.createBiquadFilter();
  mid.type = 'peaking'; mid.frequency.value = 1600; mid.Q.value = 1.0; mid.gain.value = fx.mid;

  const high = ctx.createBiquadFilter();
  high.type = 'highshelf'; high.frequency.value = 6000; high.gain.value = fx.high;

  const squash = ctx.createWaveShaper();
  squash.curve = squashCurve(fx.comp);

  const shaper = ctx.createWaveShaper();
  shaper.curve = driveCurve(fx.drive); shaper.oversample = '2x';

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = fx.filter; lp.Q.value = 0.8;

  const gate = ctx.createGain();
  const gateOsc = ctx.createOscillator();
  gateOsc.type = 'square';
  const gateDepth = ctx.createGain();
  gateDepth.gain.value = 0;
  gateOsc.connect(gateDepth);
  gateDepth.connect(gate.gain);
  gate.gain.value = 1;

  const pan = ctx.createStereoPanner();
  const out = ctx.createGain();
  out.gain.value = dbToGain(fx.volume);

  input.connect(hp); hp.connect(low); low.connect(mid); mid.connect(high);
  high.connect(squash); squash.connect(shaper); shaper.connect(lp);

  let pitchNode = null;
  let tailFrom = lp;
  if (Math.abs(fx.pitch) > 0.01) {
    try {
      pitchNode = new AudioWorkletNode(ctx, 'pitch-shift', {
        numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2],
      });
      pitchNode.parameters.get('semitones').value = fx.pitch;
      lp.connect(pitchNode);
      tailFrom = pitchNode;
    } catch (e) { pitchNode = null; tailFrom = lp; }
  }
  tailFrom.connect(gate);
  gate.connect(pan); pan.connect(out);

  // reverb send
  const revIn = ctx.createGain();
  const conv = ctx.createConvolver();
  conv.buffer = makeImpulse(ctx, 2.2, 2.6);
  const revOut = ctx.createGain();
  gate.connect(revIn); revIn.connect(conv); conv.connect(revOut); revOut.connect(out);

  // delay send
  const delIn = ctx.createGain();
  const delay = ctx.createDelay(2.0);
  const fb = ctx.createGain();
  const delOut = ctx.createGain();
  gate.connect(delIn); delIn.connect(delay);
  delay.connect(fb); fb.connect(delay);
  delay.connect(delOut); delOut.connect(out);

  const gateHz = () => (bpm / 60) * (fx.gateDiv || 4);

  function apply(next) {
    fx = Object.assign({}, fx, next);
    if (fx.hp <= 1) { hp.type = 'allpass'; } else { hp.type = 'highpass'; hp.frequency.value = fx.hp; }
    low.gain.value = fx.low;
    mid.gain.value = fx.mid;
    high.gain.value = fx.high;
    squash.curve = squashCurve(fx.comp);
    shaper.curve = driveCurve(fx.drive);
    if (fx.filter >= 19000) { lp.type = 'allpass'; } else { lp.type = 'lowpass'; lp.frequency.value = fx.filter; }
    if (pitchNode) pitchNode.parameters.get('semitones').value = fx.pitch;
    pan.pan.value = fx.pan;
    out.gain.value = dbToGain(fx.volume);
    revIn.gain.value = fx.reverb * 0.9;
    revOut.gain.value = 0.38;
    delIn.gain.value = fx.delay * 0.8;
    delOut.gain.value = 0.38;
    fb.gain.value = fx.feedback;
    delay.delayTime.value = (60 / bpm) * (4 / (fx.delayDiv || 4)) * 0.5;
    gateDepth.gain.value = fx.gate * 0.5;
    gate.gain.value = 1 - fx.gate * 0.5;
    gateOsc.frequency.value = gateHz();
  }
  apply({});

  gateOsc.start(0);

  function dispose() {
    try { gateOsc.stop(); } catch (e) {}
    try { out.disconnect(); } catch (e) {}
  }

  return { input, output: out, apply, dispose, get fx() { return fx; } };
}
