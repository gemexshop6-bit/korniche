import { registerWorklets } from './worklets.js?v=8';
import { buildChain, dbToGain, softClipCurve } from './chain.js?v=8';
import { normalizeBuffer } from './util.js?v=8';
import { scheduleStep, STEPS, LANES } from './drums.js?v=8';

const SR = 44100;

function totalDuration(project, vocalsOnly) {
  let d = 0;
  if (!vocalsOnly && project.beat.buffer) d = Math.max(d, (project.beat.offset || 0) + project.beat.buffer.duration);
  for (const tr of project.tracks) {
    const t = tr.takes[tr.activeTake];
    if (t && t.buffer) d = Math.max(d, t.offset + (t.nudge || 0) / 1000 + t.buffer.duration);
  }
  if (!vocalsOnly && project.drums.on) {
    const bar = (60 / project.bpm) * 4;
    d = Math.max(d, bar * Math.max(2, Math.ceil(d / bar)));
  }
  return d;
}

export async function renderMix(project, opts = {}) {
  const vocalsOnly = !!opts.vocalsOnly;
  const dur = totalDuration(project, vocalsOnly);
  if (dur < 0.5) throw new Error('مفيش حاجة تتصدّر — سجّل حاجة الأول');
  const len = Math.ceil((dur + 1.2) * SR);
  const ctx = new OfflineAudioContext(2, len, SR);
  await registerWorklets(ctx);

  const master = ctx.createGain();
  master.gain.value = 0.55;
  const clip = ctx.createWaveShaper();
  clip.curve = softClipCurve();
  master.connect(clip); clip.connect(ctx.destination);

  // beat
  if (!vocalsOnly && project.beat.buffer && !project.beat.muted) {
    const src = ctx.createBufferSource();
    src.buffer = project.beat.buffer;
    const g = ctx.createGain();
    g.gain.value = dbToGain(project.beat.gain);
    src.connect(g); g.connect(master);
    src.start(Math.max(0, project.beat.offset || 0));
  }

  // drums
  if (!vocalsOnly && project.drums.on) {
    const dg = ctx.createGain();
    dg.gain.value = dbToGain(project.drums.gain);
    dg.connect(master);
    const spb = 60 / project.bpm / 4;
    const steps = Math.ceil(dur / spb) + 1;
    for (let i = 0; i < steps; i++) {
      scheduleStep(ctx, dg, project.drums.pattern, i % STEPS, i * spb, 1);
    }
  }

  // vocals
  project.tracks.forEach((tr) => {
    const take = tr.takes[tr.activeTake];
    if (!take || !take.buffer || take.muted) return;
    const chain = buildChain(ctx, tr.fx, project.bpm, !tr.fx.enabled);
    chain.output.connect(master);
    const start = Math.max(0, take.offset + (take.nudge || 0) / 1000);
    const vol = dbToGain(take.gain || 0);
    const dur2 = take.buffer.duration;

    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, start);
    if (take.fadeIn > 0) {
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(vol, start + Math.min(take.fadeIn, dur2));
    }
    if (take.fadeOut > 0) {
      const f = Math.min(take.fadeOut, dur2);
      g.gain.setValueAtTime(vol, start + dur2 - f);
      g.gain.linearRampToValueAtTime(0, start + dur2);
    }
    g.connect(chain.input);
    const src = ctx.createBufferSource();
    src.buffer = take.buffer;
    src.connect(g);
    src.start(start);

    const dbl = tr.fx.doubler || 0;
    if (dbl > 0.01) {
      const cfg = [[-14, 0.012, -0.7], [16, 0.021, 0.7]];
      for (const [cents, delay, pan] of cfg) {
        const s2 = ctx.createBufferSource();
        s2.buffer = take.buffer;
        s2.detune.value = cents;
        const g2 = ctx.createGain();
        g2.gain.value = vol * dbl * 0.5;
        const pn = ctx.createStereoPanner();
        pn.pan.value = pan;
        s2.connect(g2); g2.connect(pn); pn.connect(chain.input);
        s2.start(start + delay);
      }
    }
  });

  return ctx.startRendering();
}

// ---------- built-in demo beat (no files needed) ----------
function bassNote(ctx, dest, t, freq, dur, vol = 0.5) {
  const o = ctx.createOscillator();
  o.type = 'sine';
  const g = ctx.createGain();
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.setValueAtTime(vol, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest);
  o.start(t); o.stop(t + dur + 0.05);
}

function leadNote(ctx, dest, t, freq, dur, vol = 0.16) {
  const o = ctx.createOscillator();
  o.type = 'square';
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 2200;
  const g = ctx.createGain();
  const lfo = ctx.createOscillator();
  const lg = ctx.createGain();
  lfo.frequency.value = 5.5; lg.gain.value = 6;
  lfo.connect(lg); lg.connect(o.frequency);
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f); f.connect(g); g.connect(dest);
  o.start(t); o.stop(t + dur + 0.05);
  lfo.start(t); lfo.stop(t + dur + 0.05);
}

export async function renderDemoBeat(bpm = 100, bars = 8) {
  const spb = 60 / bpm;
  const bar = spb * 4;
  const len = Math.ceil((bar * bars + 0.6) * SR);
  const ctx = new OfflineAudioContext(2, len, SR);
  const master = ctx.createGain();
  master.gain.value = 0.85;
  master.connect(ctx.destination);
  const dg = ctx.createGain(); dg.gain.value = 0.9; dg.connect(master);

  const pat = {
    kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    snare:[0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,1],
    hat:  [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1],
    ohat: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
    bass: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    riq:  [0,1,0,1, 0,1,0,1, 0,1,0,1, 0,1,1,1],
    stab: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
  };
  const stepDur = spb / 4;
  const totalSteps = bars * 16;
  for (let i = 0; i < totalSteps; i++) {
    scheduleStep(ctx, dg, pat, i % 16, i * stepDur, 1);
  }

  // roots: A minor-ish movement, 2 bars each
  const roots = [55.0, 43.65, 49.0, 41.2];
  const melody = [
    [440, 0, 2], [523.25, 2, 1], [493.88, 3, 1],
    [440, 4, 2], [392, 6, 2],
    [349.23, 8, 2], [440, 10, 1], [493.88, 11, 1],
    [523.25, 12, 2], [440, 14, 2],
  ];
  for (let b = 0; b < bars; b++) {
    const t0 = b * bar;
    const root = roots[Math.floor(b / 2) % roots.length];
    // bass: dotted rhythm
    for (let k = 0; k < 4; k++) bassNote(ctx, master, t0 + k * spb, root, spb * 0.6, 0.45);
    // melody over the whole loop
    if (b % 2 === 0) {
      for (const [f, beat, dur] of melody) {
        leadNote(ctx, master, t0 + beat * spb, f, dur * spb * 0.9, 0.14);
      }
    }
  }
  const buf = await ctx.startRendering();
  normalizeBuffer(buf, 0.9);
  return buf;
}
