import { registerWorklets } from './worklets.js?v=8';
import { buildChain, dbToGain, softClipCurve } from './chain.js?v=8';
import { DrumPlayer, STEPS } from './drums.js?v=8';
import { clamp } from './util.js?v=8';

export class Engine {
  constructor(project) {
    this.project = project;
    this.ctx = null;
    this.ready = false;
    this.playing = false;
    this.recording = false;
    this.pos0 = 0;
    this.t0 = 0;
    this.sources = [];
    this.chains = [];
    this.micStream = null;
    this.recNode = null;
    this.recChunks = [];
    this.recDone = null;
    this.drums = null;
    this.clickTimer = null;
    this.metronome = false;
    this.monitorNode = null;
    this.onStep = null;
  }

  async init() {
    if (this.ready) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC({ latencyHint: 'interactive' });
    await registerWorklets(this.ctx);
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    const clip = this.ctx.createWaveShaper();
    clip.curve = softClipCurve();
    this.master.connect(clip);
    clip.connect(this.ctx.destination);
    this.bus = this.ctx.createGain();
    this.bus.connect(this.master);
    this.beatGain = this.ctx.createGain();
    this.beatGain.connect(this.bus);
    this.drumGain = this.ctx.createGain();
    this.drumGain.connect(this.bus);
    this.drums = new DrumPlayer(this.ctx, this.drumGain);
    this.drums.onStep = (s, t) => { if (this.onStep) this.onStep(s, t); };
    this.ready = true;
    return this.ctx;
  }

  async resume() {
    await this.init();
    if (this.ctx.state !== 'running') { try { this.ctx.resume().catch(() => {}); } catch (e) {} }
    return this.ctx;
  }

  get now() { return this.ctx ? this.ctx.currentTime : 0; }

  get position() {
    if (!this.playing) return this.pos0;
    return this.pos0 + Math.max(0, this.ctx.currentTime - this.t0);
  }

  duration() {
    const p = this.project;
    let d = 0;
    if (p.beat.buffer) d = Math.max(d, p.beat.offset + p.beat.buffer.duration);
    for (const tr of p.tracks) {
      const t = tr.takes[tr.activeTake];
      if (t && t.buffer) d = Math.max(d, t.offset + (t.nudge || 0) / 1000 + t.buffer.duration);
    }
    if (p.drums.on) {
      const bar = (60 / p.bpm) * 4;
      d = Math.max(d, bar * Math.max(2, Math.ceil(d / bar)));
    }
    return d;
  }

  chainFor(i) {
    const tr = this.project.tracks[i];
    if (!tr) return null;
    let c = this.chains[i];
    const bypass = !tr.fx.enabled;
    const needsPitch = !bypass && Math.abs(tr.fx.pitch) > 0.01;
    if (c && (c.hasPitch !== needsPitch || !!c.bypass !== bypass)) { c.dispose(); c = null; this.chains[i] = null; }
    if (!c) {
      c = buildChain(this.ctx, tr.fx, this.project.bpm, bypass);
      c.hasPitch = needsPitch;
      c.output.connect(this.bus);
      this.chains[i] = c;
    } else {
      c.apply(tr.fx);
    }
    return c;
  }

  applyFx(i) {
    if (!this.ready) return;
    const c = this.chainFor(i);
    if (c) c.apply(this.project.tracks[i].fx);
  }

  applyFxAll() {
    if (!this.ready) return;
    for (let i = 0; i < this.project.tracks.length; i++) this.chainFor(i);
    this.beatGain.gain.value = this.project.beat.muted ? 0 : dbToGain(this.project.beat.gain);
    this.drumGain.gain.value = dbToGain(this.project.drums.gain);
  }

  stopSources() {
    for (const s of this.sources) { try { s.stop(); } catch (e) {} try { s.disconnect(); } catch (e) {} }
    this.sources = [];
    if (this.drums) this.drums.stop();
    if (this.clickTimer) { clearInterval(this.clickTimer); this.clickTimer = null; }
  }

  stop() {
    this.suppressExtras = false;
    this.stopSources();
    this.playing = false;
    this.pos0 = 0;
  }

  // ---- playback ----
  async play(from = 0) {
    await this.resume();
    this.stopSources();
    const d = this.duration();
    if (from >= d - 0.05) from = 0;
    this.scheduleFrom(from, { metronome: false });
  }

  scheduleFrom(from, opts = {}) {
    const p = this.project;
    const startAt = opts.at && opts.at > this.ctx.currentTime ? opts.at : this.ctx.currentTime + 0.12;
    this.pos0 = from;
    this.t0 = startAt;
    this.playing = true;
    this.applyFxAll();

    // beat
    const b = p.beat;
    if (b.buffer && !b.muted) {
      const bStart = b.offset || 0;
      const bEnd = bStart + b.buffer.duration;
      if (from < bEnd) {
        const src = this.ctx.createBufferSource();
        src.buffer = b.buffer;
        const g = this.ctx.createGain();
        g.gain.value = dbToGain(b.gain);
        src.connect(g); g.connect(this.bus);
        const when = startAt + Math.max(0, bStart - from);
        const off = Math.max(0, from - bStart);
        src.start(when, off);
        this.sources.push(src);
      }
    }

    // vocals
    p.tracks.forEach((tr, i) => {
      const take = tr.takes[tr.activeTake];
      if (!take || !take.buffer || take.muted) return;
      const chain = this.chainFor(i);
      const start = take.offset + (take.nudge || 0) / 1000;
      const end = start + take.buffer.duration;
      if (end <= from) return;
      const when = startAt + Math.max(0, start - from);
      const off = Math.max(0, from - start);
      const dur = take.buffer.duration - off;
      const vol = dbToGain(take.gain || 0);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, when);
      if (take.fadeIn > 0) {
        g.gain.setValueAtTime(0, when);
        g.gain.linearRampToValueAtTime(vol, when + Math.min(take.fadeIn, dur));
      }
      if (take.fadeOut > 0) {
        const f = Math.min(take.fadeOut, dur);
        g.gain.setValueAtTime(vol, when + dur - f);
        g.gain.linearRampToValueAtTime(0, when + dur);
      }
      g.connect(chain.input);
      const src = this.ctx.createBufferSource();
      src.buffer = take.buffer;
      src.connect(g);
      src.start(when, off, dur);
      this.sources.push(src);

      // doubler voices
      const dbl = tr.fx.doubler || 0;
      if (dbl > 0.01) {
        const cfg = [[-14, 0.012, -0.7], [16, 0.021, 0.7]];
        for (const [cents, delay, pan] of cfg) {
          const s2 = this.ctx.createBufferSource();
          s2.buffer = take.buffer;
          s2.detune.value = cents;
          const g2 = this.ctx.createGain();
          g2.gain.value = vol * dbl * 0.5;
          const pn = this.ctx.createStereoPanner();
          pn.pan.value = pan;
          s2.connect(g2); g2.connect(pn); pn.connect(chain.input);
          s2.start(when + delay, off, Math.max(0.05, dur - delay));
          this.sources.push(s2);
        }
      }
    });

    // drums
    if (p.drums.on && !this.suppressExtras) {
      const spb = 60 / p.bpm / 4;
      const step = Math.round(from / spb) % STEPS;
      this.drums.setBpm(p.bpm);
      this.drums.gain = 1;
      this.drumGain.gain.value = dbToGain(p.drums.gain);
      this.drums.start(startAt, p.bpm, p.drums.pattern, step);
    }

    if (opts.metronome && !this.suppressExtras) this.startClick(startAt, from);
  }

  startClick(t0, from) {
    const spb = 60 / this.project.bpm;
    let beat = Math.ceil(from / spb);
    let next = t0 + (beat * spb - from);
    const click = (t, accent) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.frequency.value = accent ? 1600 : 1100;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      o.connect(g); g.connect(this.bus);
      o.start(t); o.stop(t + 0.08);
    };
    this.clickTimer = setInterval(() => {
      const ahead = this.ctx.currentTime + 0.2;
      while (next < ahead) {
        click(next, beat % 4 === 0);
        beat++; next += spb;
      }
    }, 40);
  }

  // ---- mic + recording ----
  getMicLevel() {
    if (!this.micAnalyser) return 0;
    this.micAnalyser.getByteTimeDomainData(this._micBuf);
    let sum = 0;
    for (let i = 0; i < this._micBuf.length; i += 2) {
      const v = (this._micBuf[i] - 128) / 128;
      sum += v * v;
    }
    return Math.min(1, Math.sqrt(sum / (this._micBuf.length / 2)) * 3.2);
  }

  releaseMic() {
    if (this.micStream) {
      try { this.micStream.getTracks().forEach((t) => t.stop()); } catch (e) {}
      this.micStream = null;
    }
  }

  async ensureMic(clean = false) {
    if (this.micStream && this._micClean === clean) return this.micStream;
    if (this.micStream) this.releaseMic();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('المتصفح مش بيدعم الميكروفون');
    }
    const strict = clean
      ? { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false }
      : { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }, video: false };
    try {
      this.micStream = await navigator.mediaDevices.getUserMedia(strict);
    } catch (e) {
      this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    }
    this._micClean = clean;
    try {
      const ms = this.ctx.createMediaStreamSource(this.micStream);
      this.micAnalyser = this.ctx.createAnalyser();
      this.micAnalyser.fftSize = 512;
      ms.connect(this.micAnalyser);
      this._micBuf = new Uint8Array(this.micAnalyser.fftSize);
    } catch (e) { this.micAnalyser = null; }
    return this.micStream;
  }

  micLevelSetup(on) {
    if (!on) {
      if (this.monitorNode) { try { this.monitorNode.disconnect(); } catch (e) {} this.monitorNode = null; }
      return;
    }
    if (this.monitorNode || !this.micStream) return;
    const src = this.ctx.createMediaStreamSource(this.micStream);
    const g = this.ctx.createGain();
    g.gain.value = 0.9;
    src.connect(g); g.connect(this.bus);
    this.monitorNode = g;
  }

  async startRecord(trackIdx, opts = {}) {
    await this.resume();
    // while recording, only the beat he imported may play
    this.suppressExtras = true;
    await this.ensureMic(!!opts.cleanMic);
    const p = this.project;
    const spb = 60 / p.bpm;
    const countIn = opts.countIn ? spb * 4 : 0;
    const now = this.ctx.currentTime;
    const recStartCtx = now;
    const t0 = now + 0.05 + countIn;

    // recorder worklet
    const src = this.ctx.createMediaStreamSource(this.micStream);
    this.recNode = new AudioWorkletNode(this.ctx, 'recorder', {
      numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
    });
    this.recChunks = [];
    this.recDone = new Promise((res) => { this._recResolve = res; });
    this.recNode.port.onmessage = (e) => {
      if (e.data && e.data.pcm) this.recChunks.push(e.data.pcm);
      if (e.data && e.data.done) { if (this._recResolve) this._recResolve(true); }
    };
    src.connect(this.recNode);
    this._recSrc = src;
    this.recNode.port.postMessage('start');

    if (opts.monitor) this.micLevelSetup(true);

    // count-in clicks then playback + record
    const from = opts.from || 0;
    if (countIn > 0) {
      this.playCountIn(now + 0.05, spb, 4);
      this.playing = false;
      this.pos0 = from;
    }
    const delayMs = Math.max(0, (t0 - this.ctx.currentTime) * 1000 - 90);
    setTimeout(() => {
      if (!this.recNode) return;
      this.scheduleFrom(from, { metronome: !!opts.click, at: t0 });
    }, delayMs);

    this.recording = true;
    this._recStartCtx = recStartCtx;
    this._recT0 = t0;
    this._recFrom = from;
    return true;
  }

  playCountIn(at, spb, beats) {
    for (let i = 0; i < beats; i++) {
      const t = at + i * spb;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.frequency.value = i === 0 ? 1600 : 1100;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.28, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      o.connect(g); g.connect(this.bus);
      o.start(t); o.stop(t + 0.09);
    }
  }

  async stopRecord() {
    this.suppressExtras = false;
    if (!this.recNode) return null;
    this.recording = false;
    const sr = this.ctx.sampleRate;
    const lead = Math.max(0, (this._recT0 - this._recStartCtx));
    this.recNode.port.postMessage('stop');
    await Promise.race([this.recDone, new Promise((r) => setTimeout(r, 1200))]);
    this.stopSources();
    this.playing = false;
    const node = this.recNode;
    this.recNode = null;
    try { node.disconnect(); } catch (e) {}
    try { if (this._recSrc) this._recSrc.disconnect(); } catch (e) {}
    this._recSrc = null;
    this.micLevelSetup(false);
    this.micAnalyser = null; this._micBuf = null; // idle meter must read zero, not the last take

    const chunks = this.recChunks;
    this.recChunks = [];
    let total = 0;
    for (const c of chunks) total += c.length;
    if (!total) return null;
    const all = new Float32Array(total);
    let o = 0;
    for (const c of chunks) { all.set(c, o); o += c.length; }
    const skip = Math.min(all.length - 1, Math.floor(lead * sr));
    const pcm = all.subarray(skip);
    const buf = this.ctx.createBuffer(1, Math.max(1, pcm.length), sr);
    buf.copyToChannel(pcm, 0);
    return { buffer: buf, offset: this._recFrom || 0 };
  }

  // quick audition of a buffer through a track chain
  async audition(buffer, trackIdx = 0) {
    await this.resume();
    const chain = this.chainFor(trackIdx);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(chain.input);
    src.start();
    return src;
  }

  stopAll() {
    this.stopSources();
    this.playing = false;
    this.recording = false;
  }
}
