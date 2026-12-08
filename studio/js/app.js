import * as U from './util.js?v=8';
import { Engine } from './engine.js?v=8';
import { DEFAULT_FX, FX_SPEC, FX_PRESETS } from './chain.js?v=8';
import { LANES, STEPS, emptyPattern, patternFromPreset, PRESETS } from './drums.js?v=8';
import { renderMix, renderDemoBeat } from './export.js?v=8';

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

// ---------------- state ----------------
const newTrack = (name) => ({ id: U.uid(), name, fx: { ...DEFAULT_FX }, takes: [], activeTake: -1 });

let project = {
  name: 'أغنية جديدة',
  bpm: 100,
  lyrics: '',
  beat: { name: '', buffer: null, gain: -3, muted: false, offset: 0, srcData: null },
  drums: { on: false, gain: -6, pattern: patternFromPreset('مهرجان') },
  tracks: [newTrack('غناء 1'), newTrack('دبل'), newTrack('أدليب')],
  activeTrack: 0,
};

let engine = new Engine(project);
let playhead = 0;
let undoStack = [];
let saveTimer = null;
let dirty = false;

const take = () => project.tracks[project.activeTrack]?.takes[project.tracks[project.activeTrack].activeTake] || null;

function status(msg, ms = 2600) {
  const el = $('#status');
  el.textContent = msg;
  if (ms) setTimeout(() => { if (el.textContent === msg) el.textContent = ''; }, ms);
}

function markDirty() {
  dirty = true;
  $('#saveState').textContent = 'بيتحفظ…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { save().catch(() => {}); }, 900);
}

// ---------------- waveform view ----------------
class Wave {
  constructor(canvas, opts = {}) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.opts = opts;
    this.buf = null;
    this.pk = null;
    this.sel = null;
    this.trim = null;
    this.playhead = 0;
    this.drag = null;
    this.bind();
    this.resize();
  }
  setBuffer(buf) {
    this.buf = buf;
    this.pk = buf ? U.peaks(buf, 700) : null;
    this.sel = null;
    this.trim = buf ? [0, buf.duration] : null;
    this.playhead = 0;
    this.draw();
  }
  resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = this.c.clientWidth || 300;
    const h = this.c.clientHeight || 120;
    this.c.width = Math.round(w * dpr);
    this.c.height = Math.round(h * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = w; this.h = h;
    this.draw();
  }
  tToX(t) { return this.buf ? (t / this.buf.duration) * this.w : 0; }
  xToT(x) { return this.buf ? U.clamp((x / this.w) * this.buf.duration, 0, this.buf.duration) : 0; }
  draw() {
    const g = this.g, w = this.w, h = this.h;
    if (!w || !h) return;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#0e131b';
    g.fillRect(0, 0, w, h);
    const mid = h / 2;
    g.strokeStyle = '#26303f';
    g.beginPath(); g.moveTo(0, mid); g.lineTo(w, mid); g.stroke();
    if (this.pk && this.buf) {
      const n = this.pk.length / 2;
      g.fillStyle = '#33e0a1';
      for (let i = 0; i < n; i++) {
        const x = (i / n) * w;
        const lo = this.pk[i * 2], hi = this.pk[i * 2 + 1];
        const y1 = mid - hi * (h / 2 - 2);
        const y2 = mid - lo * (h / 2 - 2);
        g.fillRect(x, y1, Math.max(1, w / n), Math.max(1, y2 - y1));
      }
    }
    if (this.sel) {
      const a = this.tToX(Math.min(this.sel[0], this.sel[1]));
      const b = this.tToX(Math.max(this.sel[0], this.sel[1]));
      g.fillStyle = 'rgba(43,166,255,.28)';
      g.fillRect(a, 0, b - a, h);
    }
    if (this.trim) {
      g.fillStyle = 'rgba(0,0,0,.45)';
      const a = this.tToX(this.trim[0]), b = this.tToX(this.trim[1]);
      g.fillRect(0, 0, a, h);
      g.fillRect(b, 0, w - b, h);
      g.strokeStyle = '#ffb454'; g.lineWidth = 2;
      for (const x of [a, b]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      g.lineWidth = 1;
    }
    if (this.marker != null && this.buf) {
      const mx = this.tToX(this.marker);
      g.strokeStyle = '#ffd166'; g.lineWidth = 2; g.setLineDash([5, 4]);
      g.beginPath(); g.moveTo(mx, 0); g.lineTo(mx, h); g.stroke();
      g.setLineDash([]); g.lineWidth = 1;
    }
    const px = this.tToX(this.playhead);
    g.strokeStyle = '#ff4d6a'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(px, 0); g.lineTo(px, h); g.stroke();
    g.lineWidth = 1;
  }
  bind() {
    const pos = (e) => {
      const r = this.c.getBoundingClientRect();
      return { x: e.clientX - r.left, t: this.xToT(e.clientX - r.left) };
    };
    this.c.addEventListener('pointerdown', (e) => {
      if (!this.buf) return;
      this.c.setPointerCapture(e.pointerId);
      const p = pos(e);
      const near = (t) => Math.abs(this.tToX(t) - p.x) < 18;
      if (this.trim && near(this.trim[0])) this.drag = 'h1';
      else if (this.trim && near(this.trim[1])) this.drag = 'h2';
      else { this.drag = 'sel'; this.sel = [p.t, p.t]; }
      this.draw();
    });
    this.c.addEventListener('pointermove', (e) => {
      if (!this.drag) return;
      const p = pos(e);
      if (this.drag === 'h1') { this.trim[0] = Math.min(p.t, this.trim[1] - 0.05); }
      else if (this.drag === 'h2') { this.trim[1] = Math.max(p.t, this.trim[0] + 0.05); }
      else if (this.drag === 'sel') { this.sel[1] = p.t; }
      this.draw();
    });
    const up = (e) => {
      if (!this.drag) return;
      const mode = this.drag;
      this.drag = null;
      if (mode === 'sel' && this.sel && Math.abs(this.sel[1] - this.sel[0]) < 0.06) {
        const t = this.sel[1];
        this.sel = null;
        this.playhead = t;
        if (this.opts.onSeek) this.opts.onSeek(t);
      }
      this.draw();
    };
    this.c.addEventListener('pointerup', up);
    this.c.addEventListener('pointercancel', up);
  }
}

let wave, beatWave, recWave;

// the beat plays while he sings, and only comes back in مونتاج when he asks for it
let beatInEdit = false;

function beatIsOn() {
  return document.body.dataset.screen === 'studio' || beatInEdit;
}
function applyBeatGain() {
  if (!engine.ready) return;
  const on = beatIsOn() && !!project.beat.buffer && !project.beat.muted;
  engine.beatGain.gain.value = on ? Math.pow(10, project.beat.gain / 20) : 0;
}
function renderBeatPanel() {
  const add = $('#btnAddBeat'), panel = $('#beatPanel');
  if (!add || !panel) return;
  const has = !!project.beat.buffer;
  add.classList.toggle('hidden', has && beatInEdit);
  panel.classList.toggle('hidden', !(has && beatInEdit));
  add.textContent = has ? '＋ إضافة اللحن' : '＋ حطّ لحن من ملفاتك';
  const nm = $('#editBeatName');
  if (nm) nm.textContent = has ? `${project.beat.name || 'لحن'} · ${U.fmtTime(project.beat.buffer.duration)}` : 'مفيش لحن';
  const off = $('#beatOffset');
  if (off) {
    if (has) off.max = project.beat.buffer.duration.toFixed(1);
    off.value = has ? (project.beat.offset || 0) : 0;
    $('#beatOffsetV').textContent = U.fmtTime(has ? (project.beat.offset || 0) : 0);
  }
  if (wave) { wave.marker = has && beatInEdit ? (project.beat.offset || 0) : null; wave.draw(); }
}

// ---------------- persistence ----------------
function bufToData(buf) {
  if (!buf) return null;
  const ch = [];
  for (let c = 0; c < buf.numberOfChannels; c++) ch.push(buf.getChannelData(c).slice());
  return { sr: buf.sampleRate, len: buf.length, ch };
}
function dataToBuf(d) {
  if (!d) return null;
  const b = new AudioBuffer({ numberOfChannels: d.ch.length, length: d.len, sampleRate: d.sr });
  for (let c = 0; c < d.ch.length; c++) b.copyToChannel(d.ch[c], c);
  return b;
}

function bufToWav(buf) {
  if (!buf) return null;
  const chs = buf.numberOfChannels, len = buf.length, sr = buf.sampleRate;
  const bytes = len * chs * 2;
  const ab = new ArrayBuffer(44 + bytes);
  const v = new DataView(ab);
  const ws = (o, str) => { for (let i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
  ws(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); ws(8, 'WAVE'); ws(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, chs, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * chs * 2, true); v.setUint16(32, chs * 2, true);
  v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, bytes, true);
  const ch = [];
  for (let c = 0; c < chs; c++) ch.push(buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < chs; c++) {
      const x = Math.max(-1, Math.min(1, ch[c][i]));
      v.setInt16(o, x < 0 ? x * 0x8000 : x * 0x7fff, true);
      o += 2;
    }
  }
  return ab;
}

// his beat is stored as the original file bytes (a few MB), not as raw float channels

async function save() {
  const data = {
    v: 7,
    name: project.name,
    bpm: project.bpm,
    lyrics: project.lyrics,
    activeTrack: project.activeTrack,
    beat: { name: project.beat.name, gain: project.beat.gain, muted: project.beat.muted, offset: project.beat.offset, raw: project.beat.srcData || null, buf: project.beat.srcData ? null : bufToData(project.beat.buffer) },
    drums: { on: project.drums.on, gain: project.drums.gain, pattern: project.drums.pattern },
    tracks: project.tracks.map((tr) => ({
      id: tr.id, name: tr.name, fx: tr.fx, activeTake: tr.activeTake,
      takes: tr.takes.map((t) => ({
        id: t.id, name: t.name, offset: t.offset, nudge: t.nudge || 0, gain: t.gain || 0,
        fadeIn: t.fadeIn || 0, fadeOut: t.fadeOut || 0, muted: !!t.muted, wav: bufToWav(t.buffer),
      })),
    })),
  };
  try {
    await U.kvSet('project', data);
    dirty = false;
    $('#saveState').textContent = 'محفوظ';
  } catch (e) {
    $('#saveState').textContent = 'مش بيتحفظ';
  }
}

async function load() {
  let d = null;
  try { d = await U.kvGet('project'); } catch (e) { return; }
  if (!d) return;
  project.name = d.name || project.name;
  project.bpm = d.bpm || 100;
  project.lyrics = d.lyrics || '';
  project.activeTrack = d.activeTrack || 0;
  if (d.beat) {
    project.beat = { name: d.beat.name || '', gain: d.beat.gain || 0, muted: !!d.beat.muted, offset: d.beat.offset || 0, buffer: null, srcData: d.beat.raw || null };
    if (d.beat.raw) {
      try { const c = await ensureCtx(); project.beat.buffer = await c.decodeAudioData(d.beat.raw.slice(0)); } catch (e) { project.beat.buffer = null; }
    } else {
      project.beat.buffer = dataToBuf(d.beat.buf);
    }
  }
  if (d.drums) project.drums = { on: d.drums.on === true, gain: d.drums.gain ?? -6, pattern: d.drums.pattern || patternFromPreset('مهرجان') };
  if (!(d.v >= 6)) project.drums.on = false; // projects from before v6 had drums on by default
  if (d.tracks) {
    const ctx = await ensureCtx().catch(() => null);
    const out = [];
    for (const t of d.tracks) {
      const takes = [];
      for (const k of (t.takes || [])) {
        let buffer = null;
        if (k.wav && ctx) { try { buffer = await ctx.decodeAudioData(k.wav.slice(0)); } catch (e) { buffer = null; } }
        else buffer = dataToBuf(k.buf);
        takes.push({
          id: k.id || U.uid(), name: k.name || 'تسجيل', offset: k.offset || 0,
          nudge: k.nudge || 0, gain: k.gain || 0, fadeIn: k.fadeIn || 0, fadeOut: k.fadeOut || 0,
          muted: !!k.muted, buffer,
        });
      }
      out.push({
        id: t.id || U.uid(), name: t.name,
        fx: Object.assign({}, DEFAULT_FX, t.fx || {}, { enabled: d.v >= 6 ? !!(t.fx && t.fx.enabled) : false }),
        activeTake: typeof t.activeTake === 'number' ? t.activeTake : -1,
        takes,
      });
    }
    project.tracks = out;
  }
}

// ---------------- UI: tracks ----------------
function renderTracks() {
  const box = $('#trackChips');
  box.innerHTML = '';
  project.tracks.forEach((tr, i) => {
    const b = document.createElement('button');
    b.className = 'chip' + (i === project.activeTrack ? ' active' : '');
    const has = tr.takes[tr.activeTake] ? '●' : '';
    b.innerHTML = `${tr.name}<span class="dot"></span>`;
    b.onclick = () => { project.activeTrack = i; renderTracks(); renderTakes(); renderFx(); markDirty(); };
    box.appendChild(b);
  });
}

function renderTakes() {
  const tr = project.tracks[project.activeTrack];
  const list = $('#takeList');
  list.innerHTML = '';
  $('#takeCount').textContent = String(tr.takes.length);
  if (!tr.takes.length) {
    list.innerHTML = '<div class="muted">مفيش تسجيلات في التراك ده</div>';
  }
  tr.takes.forEach((t, i) => {
    const row = document.createElement('div');
    row.className = 'take' + (i === tr.activeTake ? ' active' : '');
    const dur = t.buffer ? t.buffer.duration.toFixed(1) + 'ث' : '—';
    row.innerHTML = `<span class="nm">${t.name} · ${dur}</span>`;
    const sel = document.createElement('button');
    sel.className = 'mini'; sel.textContent = i === tr.activeTake ? 'مختار' : 'اختار';
    sel.onclick = () => { tr.activeTake = i; refreshTake(); markDirty(); };
    const del = document.createElement('button');
    del.className = 'mini danger'; del.textContent = '×';
    del.onclick = () => {
      tr.takes.splice(i, 1);
      if (tr.activeTake >= tr.takes.length) tr.activeTake = tr.takes.length - 1;
      refreshTake(); markDirty();
    };
    row.appendChild(sel); row.appendChild(del);
    list.appendChild(row);
  });
  refreshTake();
}

function refreshTake() {
  const t = take();
  renderTakesLight();
  wave.setBuffer(t ? t.buffer : null);
  if (t) {
    $('#takeInfo').textContent = `${t.buffer.duration.toFixed(1)} ث · عند ${U.fmtTime(t.offset)}`;
    $('#tkGain').value = t.gain || 0; $('#tkGainV').textContent = (t.gain || 0) + 'dB';
    $('#tkNudge').value = t.nudge || 0; $('#tkNudgeV').textContent = (t.nudge || 0) + 'ms';
    $('#tkFadeIn').value = t.fadeIn || 0; $('#tkFadeInV').textContent = (t.fadeIn || 0) + 's';
    $('#tkFadeOut').value = t.fadeOut || 0; $('#tkFadeOutV').textContent = (t.fadeOut || 0) + 's';
  } else {
    $('#takeInfo').textContent = '—';
  }
  renderTakesListOnly();
}

function renderTakesLight() {
  const tr = project.tracks[project.activeTrack];
  $('#takeCount').textContent = String(tr.takes.length);
}

function renderTakesListOnly() {
  const tr = project.tracks[project.activeTrack];
  const list = $('#takeList');
  list.innerHTML = '';
  if (!tr.takes.length) { list.innerHTML = '<div class="muted">مفيش تسجيلات في التراك ده</div>'; return; }
  tr.takes.forEach((t, i) => {
    const row = document.createElement('div');
    row.className = 'take' + (i === tr.activeTake ? ' active' : '');
    const dur = t.buffer ? t.buffer.duration.toFixed(1) + 'ث' : '—';
    row.innerHTML = `<span class="nm">${t.name} · ${dur}</span>`;
    const sel = document.createElement('button');
    sel.className = 'mini'; sel.textContent = i === tr.activeTake ? 'مختار' : 'اختار';
    sel.onclick = () => { tr.activeTake = i; refreshTake(); markDirty(); };
    const del = document.createElement('button');
    del.className = 'mini danger'; del.textContent = '×';
    del.onclick = () => {
      tr.takes.splice(i, 1);
      if (tr.activeTake >= tr.takes.length) tr.activeTake = tr.takes.length - 1;
      refreshTake(); markDirty();
    };
    row.appendChild(sel); row.appendChild(del);
    list.appendChild(row);
  });
}

// ---------------- UI: fx ----------------
function renderFx() {
  const tr = project.tracks[project.activeTrack];
  $('#fxTrackName').textContent = tr.name;
  const on = !!tr.fx.enabled;
  $('#fxOn').checked = on;
  const sect = $('#fxSliders') && $('#fxSliders').closest('details');
  if (sect) sect.classList.toggle('off', !on);
  $('#fxState').textContent = on
    ? 'المؤثرات شغالة على التراك ده. اللي سايبه على صفر من غير تأثير.'
    : 'المؤثرات مقفولة: صوتك بيتسجل وبيتسمع زي ما هو بالظبط، من غير أي تعديل.';
  const box = $('#fxSliders');
  box.innerHTML = '';
  for (const s of FX_SPEC) {
    const label = document.createElement('label');
    const name = document.createElement('span');
    name.textContent = s.label;
    name.style.minWidth = '76px';
    const inp = document.createElement('input');
    inp.type = 'range'; inp.min = s.min; inp.max = s.max; inp.step = s.step;
    inp.value = tr.fx[s.k] ?? DEFAULT_FX[s.k];
    const val = document.createElement('b');
    val.textContent = inp.value;
    inp.oninput = () => {
      tr.fx[s.k] = parseFloat(inp.value);
      val.textContent = inp.value;
      engine.applyFx(project.activeTrack);
      markDirty();
    };
    label.appendChild(name); label.appendChild(inp); label.appendChild(val);
    box.appendChild(label);
  }
}

function renderFxPresets() {
  const box = $('#fxPresets');
  box.innerHTML = '';
  for (const p of FX_PRESETS) {
    const b = document.createElement('button');
    b.className = 'mini';
    b.textContent = p.name;
    b.onclick = () => {
      const tr = project.tracks[project.activeTrack];
      tr.fx = Object.assign({}, DEFAULT_FX, p.fx);
      tr.fx.enabled = Object.keys(p.fx).length > 0;
      engine.applyFx(project.activeTrack);
      renderFx();
      markDirty();
      status(tr.fx.enabled ? 'اتطبق: ' + p.name : 'رجّعنا الصوت نضيف');
    };
    box.appendChild(b);
  }
}

// ---------------- UI: drums ----------------
let drumCells = {};
function renderDrums() {
  const grid = $('#drumGrid');
  grid.innerHTML = '';
  drumCells = {};
  for (const lane of LANES) {
    const row = document.createElement('div');
    row.className = 'lane';
    const ln = document.createElement('div');
    ln.className = 'ln'; ln.textContent = lane.name;
    row.appendChild(ln);
    drumCells[lane.id] = [];
    for (let i = 0; i < STEPS; i++) {
      const c = document.createElement('button');
      c.className = 'step' + (project.drums.pattern[lane.id]?.[i] ? ' on' : '');
      c.onclick = () => {
        const p = project.drums.pattern[lane.id];
        p[i] = p[i] ? 0 : 1;
        c.classList.toggle('on', !!p[i]);
        markDirty();
      };
      drumCells[lane.id].push(c);
      row.appendChild(c);
    }
    grid.appendChild(row);
  }
}

function renderDrumPresets() {
  const box = $('#drumPresets');
  box.innerHTML = '';
  for (const name of Object.keys(PRESETS)) {
    const b = document.createElement('button');
    b.className = 'mini'; b.textContent = name;
    b.onclick = () => {
      project.drums.pattern = patternFromPreset(name);
      renderDrums();
      markDirty();
      status('إيقاع: ' + name);
    };
    box.appendChild(b);
  }
}

// ---------------- transport ----------------
function updatePlayBtn() {
  const b = $('#btnPlay');
  b.textContent = engine.playing ? '❚❚' : '▶';
  b.classList.toggle('playing', engine.playing);
}

function pause() {
  playhead = engine.playing ? engine.position : playhead;
  engine.stopSources();
  engine.playing = false;
  engine.pos0 = playhead;
  updatePlayBtn();
}

async function togglePlay() {
  try {
    if (engine.recording) { await stopRecording(); return; }
    if (engine.playing) { pause(); return; }
    await engine.play(playhead);
    updatePlayBtn();
    if (engine.duration() < 0.2) status('مفيش حاجة تتشغل — هات لحن أو سجّل');
  } catch (e) {
    status('مشكلة في التشغيل: ' + e.message, 5000);
  }
}

async function toggleRecord() {
  const btn = $('#btnRecord');
  try {
    if (engine.recording) { await stopRecording(); return; }
    const from = engine.playing ? engine.position : playhead;
    await engine.startRecord(project.activeTrack, {
      countIn: $('#optCountIn').checked,
      click: $('#optClick').checked,
      monitor: $('#optMonitor').checked,
      cleanMic: $('#optCleanMic').checked,
      from,
    });
    btn.classList.add('on');
    $('#micLabel').textContent = 'وقّف التسجيل';
    $('#recState').textContent = 'بيتسجل…';
    $('#recDot').classList.remove('hidden');
    $('#micHint').textContent = 'بيتسجل… دوس المايك تاني لما تخلص.';
    setTimeout(updatePlayBtn, 400);
  } catch (e) {
    btn.classList.remove('on');
    $('#micLabel').textContent = 'اضغط وسجّل';
    $('#recState').textContent = 'الميكروفون مقفول';
    $('#micHint').textContent = 'الميكروفون مش مفتوح: ' + (e && e.message ? e.message : 'مرفوض') + ' — لازم توافق على إذن الميكروفون من إعدادات المتصفح.';
  }
}

async function stopRecording() {
  const btn = $('#btnRecord');
  status('بيجهّز التسجيل…');
  const res = await engine.stopRecord();
  btn.classList.remove('on');
  $('#micLabel').textContent = 'اضغط وسجّل';
  $('#recState').textContent = 'جاهز';
  $('#recDot').classList.add('hidden');
  updatePlayBtn();
  if (!res || !res.buffer || res.buffer.duration < 0.1) {
    status('التسجيل طلع فاضي — اتأكد من إذن الميكروفون');
    return;
  }
  const tr = project.tracks[project.activeTrack];
  tr.takes.push({
    id: U.uid(), name: 'تسجيل ' + (tr.takes.length + 1), buffer: res.buffer,
    offset: res.offset, nudge: 0, gain: 0, fadeIn: 0, fadeOut: 0, muted: false,
  });
  tr.activeTake = tr.takes.length - 1;
  refreshTake();
  markDirty();
  $('#micHint').textContent = 'اتسجل ' + res.buffer.duration.toFixed(1) + ' ثانية. اسمعه ولو مش مظبوط على اللحن حرّك «مزامنة».';
  status('اتسجل ✔');
}

// ---------------- tick loop ----------------
function tick() {
  const p = engine.playing ? engine.position : playhead;
  const posEl = $('#pos'); if (posEl) posEl.textContent = U.fmtTime(p);
  const rt = $('#recTime');
  if (rt) {
    rt.textContent = U.fmtTime(engine.recording ? Math.max(0, p) : p);
    const m = $('#micMeter');
    if (m) m.style.width = Math.round((engine.recording ? engine.getMicLevel() : (engine.micAnalyser ? engine.getMicLevel() : 0)) * 100) + '%';
  }
  if (wave) { wave.playhead = engine.playing ? p : wave.playhead; wave.draw(); }
  if (engine.playing) {
    const d = engine.duration();
    if (d > 0.3 && p > d + 0.4) { pause(); }
  }
  requestAnimationFrame(tick);
}

// ---------------- actions ----------------
function pushUndo() {
  const t = take();
  if (!t || !t.buffer) return;
  undoStack.push({ buffer: U.copyBuffer(engine.ctx || new OfflineAudioContext(1, 1, 44100), t.buffer), offset: t.offset });
  if (undoStack.length > 12) undoStack.shift();
}

function replaceTakeBuffer(buf, offsetDelta = 0) {
  const t = take();
  if (!t) return;
  t.buffer = buf;
  t.offset = Math.max(0, t.offset + offsetDelta);
  refreshTake();
  markDirty();
}

async function ensureCtx() { await engine.init(); applyBeatGain(); return engine.ctx; }

function bindActions() {
  // transport
  $('#btnPlay').onclick = togglePlay;
  $('#btnStop').onclick = () => { engine.stopAll(); playhead = 0; updatePlayBtn(); };
  $('#btnRecord').onclick = toggleRecord;

  // two screens
  $$('#screenswitch button').forEach((b) => {
    b.onclick = () => {
      $$('#screenswitch button').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      $$('.screen').forEach((sc) => sc.classList.remove('active'));
      $('#screen-' + b.dataset.screen).classList.add('active');
      document.body.dataset.screen = b.dataset.screen;
      if (b.dataset.screen === 'edit') { renderFx(); beatInEdit = false; }
      applyBeatGain();
      renderBeatPanel();
      const d = $('#expDur');
      if (d) d.textContent = engine.ready ? U.fmtTime(engine.duration()) : '—';
      window.scrollTo(0, 0);
      setTimeout(() => { wave.resize(); beatWave.resize(); recWave.resize(); }, 40);
    };
  });

  // اللحن في المونتاج
  $('#btnAddBeat').onclick = () => {
    if (!project.beat.buffer) { $('#beatFile').click(); return; }
    beatInEdit = true; applyBeatGain(); renderBeatPanel(); status('اللحن رجع ✔');
  };
  $('#btnBeatHide').onclick = () => {
    beatInEdit = false; applyBeatGain(); renderBeatPanel(); status('اللحن اتشال');
  };
  $('#beatOffset').oninput = (e) => {
    project.beat.offset = Math.max(0, parseFloat(e.target.value) || 0);
    $('#beatOffsetV').textContent = U.fmtTime(project.beat.offset);
    if (wave) { wave.marker = project.beat.offset; wave.draw(); }
    markDirty();
  };

  // project name
  $('#projName').oninput = (e) => { project.name = e.target.value; markDirty(); };

  // wave tools
  $$('.wavebar button').forEach((b) => {
    b.onclick = async () => {
      const t = take();
      if (!t) { status('مفيش تسجيل مختار'); return; }
      const ctx = await ensureCtx();
      const act = b.dataset.wa;
      if (act === 'play') {
        await engine.audition(t.buffer, project.activeTrack);
        return;
      }
      if (act === 'undo') {
        const u = undoStack.pop();
        if (!u) { status('مفيش حاجة ترجع'); return; }
        t.buffer = u.buffer; t.offset = u.offset;
        refreshTake(); markDirty(); status('رجّع ✔');
        return;
      }
      pushUndo();
      if (act === 'trim') {
        const [a, b2] = wave.trim || [0, t.buffer.duration];
        if (b2 - a < 0.1) { status('المسافة صغيرة'); return; }
        const nb = U.sliceBuffer(ctx, t.buffer, a, b2);
        t.buffer = nb;
        t.offset = t.offset + a;
        refreshTake(); markDirty(); status('اتقص ✔');
      } else if (act === 'del') {
        const sel = wave.sel;
        if (!sel) { status('اسحب على الموجة الأول عشان تحدد'); return; }
        const a = Math.min(sel[0], sel[1]), b2 = Math.max(sel[0], sel[1]);
        if (b2 - a < 0.03) { status('التحديد صغير'); return; }
        const parts = [];
        if (a > 0.01) parts.push(U.sliceBuffer(ctx, t.buffer, 0, a));
        if (b2 < t.buffer.duration - 0.01) parts.push(U.sliceBuffer(ctx, t.buffer, b2, t.buffer.duration));
        if (!parts.length) { status('ده بيمسح كل حاجة'); return; }
        t.buffer = U.concatBuffers(ctx, parts);
        refreshTake(); markDirty(); status('اتمسح ✔');
      } else if (act === 'cutBefore' || act === 'cutAfter') {
        const t2 = wave.playhead;
        if (t2 < 0.05 || t2 > t.buffer.duration - 0.05) { status('حرّك المؤشر جوّه الموجة'); return; }
        if (act === 'cutBefore') t.buffer = U.sliceBuffer(ctx, t.buffer, t2, t.buffer.duration);
        else t.buffer = U.sliceBuffer(ctx, t.buffer, 0, t2);
        refreshTake(); markDirty(); status('اتقطع ✔');
      }
    };
  });

  // take sliders
  const bindTake = (id, key, unit) => {
    const el = $(id);
    el.oninput = () => {
      const t = take(); if (!t) return;
      t[key] = parseFloat(el.value);
      $(id + 'V').textContent = el.value + unit;
      markDirty();
    };
  };
  bindTake('#tkGain', 'gain', 'dB');
  bindTake('#tkNudge', 'nudge', 'ms');
  bindTake('#tkFadeIn', 'fadeIn', 's');
  bindTake('#tkFadeOut', 'fadeOut', 's');

  $('#btnNormalize').onclick = async () => {
    const t = take(); if (!t) return;
    pushUndo();
    U.normalizeBuffer(t.buffer, 0.92);
    refreshTake(); markDirty(); status('اتظبط ✔');
  };
  $('#btnReverse').onclick = async () => {
    const t = take(); if (!t) return;
    pushUndo();
    U.reverseBuffer(t.buffer);
    refreshTake(); markDirty(); status('اتعكس ✔');
  };
  $('#btnDupTake').onclick = async () => {
    const t = take(); if (!t) return;
    const ctx = await ensureCtx();
    const tr = project.tracks[project.activeTrack];
    tr.takes.push({ ...t, id: U.uid(), name: t.name + ' (نسخة)', buffer: U.copyBuffer(ctx, t.buffer) });
    tr.activeTake = tr.takes.length - 1;
    refreshTake(); markDirty(); status('نسخة جديدة ✔');
  };
  $('#btnDeleteTake').onclick = () => {
    const tr = project.tracks[project.activeTrack];
    if (tr.activeTake < 0) return;
    tr.takes.splice(tr.activeTake, 1);
    tr.activeTake = tr.takes.length - 1;
    refreshTake(); markDirty();
  };

  $('#btnBeatPlay').onclick = async () => {
    if (engine.playing) { pause(); return; }
    try { await ensureCtx(); await engine.play(playhead); updatePlayBtn(); } catch (e) { status('مشكلة في التشغيل: ' + e.message, 5000); }
  };
  $('#btnBeatStop').onclick = () => { pause(); playhead = 0; engine.pos0 = 0; updatePlayBtn(); };
  $('#btnBeatDel').onclick = () => {
    beatInEdit = false;
    try { localStorage.setItem('studio_no_default', '1'); } catch (e) {}
    project.beat = { name: '', buffer: null, gain: project.beat.gain, muted: false, offset: 0, srcData: null };
    refreshBeat(); markDirty(); status('اللحن اتشال');
  };

  // beat
  $('#btnImportBeat').onclick = () => $('#beatFile').click();
  $('#btnImportBeat2').onclick = () => $('#beatFile2').click();
  const onBeatFile = async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    status('بيحمّل اللحن…');
    try {
      const ctx = await ensureCtx();
      const ab = await f.arrayBuffer();
      const buf = await ctx.decodeAudioData(ab.slice(0));
      project.beat = { name: f.name, buffer: buf, gain: project.beat.gain, muted: false, offset: 0, srcData: ab };
      if (document.body.dataset.screen === 'edit') beatInEdit = true;
      refreshBeat(); markDirty();
      status('اللحن اتحمّل: ' + buf.duration.toFixed(1) + ' ث');
    } catch (err) {
      status('الملف مش مقروء: ' + (err.message || err), 6000);
    }
    e.target.value = '';
  };
  $('#beatFile').onchange = onBeatFile;
  $('#beatFile2').onchange = onBeatFile;
  $('#btnDemoBeat').onclick = async () => {
    status('بيعمل لحن…');
    try {
      const buf = await renderDemoBeat(project.bpm, 8);
      project.beat = { name: 'لحن تجريبي', buffer: buf, gain: -2, muted: false, offset: 0, srcData: null };
      refreshBeat(); markDirty();
      status('اللحن التجريبي جاهز ✔');
    } catch (err) { status('فشل: ' + err.message, 5000); }
  };
  const setBeatGain = (v) => {
    project.beat.gain = parseFloat(v);
    $('#beatGain').value = v; $('#beatGainV').textContent = v;
    applyBeatGain();
    markDirty();
  };
  $('#beatGain').oninput = (e) => setBeatGain(e.target.value);
  $('#bpm').oninput = (e) => {
    project.bpm = parseInt(e.target.value, 10);
    $('#bpmV').textContent = e.target.value;
    if (engine.drums) engine.drums.setBpm(project.bpm);
    markDirty();
  };
  $('#btnBeatMute').onclick = () => {
    project.beat.muted = !project.beat.muted;
    applyBeatGain();
    $('#btnBeatMute').textContent = project.beat.muted ? 'شغّل اللحن' : 'اكتم اللحن';
    markDirty();
  };
  $('#btnBeatTrim').onclick = () => {
    if (!project.beat.buffer) { status('مفيش لحن'); return; }
    const t = wave.playhead;
    project.beat.offset = Math.max(0, t);
    status('اللحن هيبدأ من ' + U.fmtTime(t));
    markDirty();
  };
  $('#btnBeatReset').onclick = () => {
    beatInEdit = false;
    try { localStorage.setItem('studio_no_default', '1'); } catch (e) {}
    project.beat = { name: '', buffer: null, gain: 0, muted: false, offset: 0, srcData: null };
    refreshBeat(); markDirty(); status('اتشال');
  };

  $('#fxOn').onchange = (e) => {
    const tr = project.tracks[project.activeTrack];
    tr.fx.enabled = e.target.checked;
    engine.applyFx(project.activeTrack);
    renderFx();
    markDirty();
    status(tr.fx.enabled ? 'المؤثرات شغالة' : 'صوتك رجع نضيف');
  };

  // drums
  $('#drumOn').onchange = (e) => { project.drums.on = e.target.checked; markDirty(); };
  $('#drumGain').oninput = (e) => {
    project.drums.gain = parseFloat(e.target.value);
    $('#drumGainV').textContent = e.target.value;
    if (engine.ready) engine.drumGain.gain.value = Math.pow(10, project.drums.gain / 20);
    markDirty();
  };

  // lyrics
  const setLyrics = (v, from) => {
    project.lyrics = v;
    const a = $('#lyricsText'), b = $('#recLyrics');
    if (from !== 'a' && a && a.value !== v) a.value = v;
    if (from !== 'b' && b && b.value !== v) b.value = v;
    markDirty();
  };
  if ($('#lyricsText')) $('#lyricsText').oninput = (e) => setLyrics(e.target.value, 'a');
  if ($('#recLyrics')) $('#recLyrics').oninput = (e) => setLyrics(e.target.value, 'b');
  $('#lyricsSize').oninput = (e) => { $('#teleText').style.fontSize = e.target.value + 'px'; };
  $('#btnTele').onclick = () => openTele();
  $('#btnTele2').onclick = () => openTele();
  $('#teleClose').onclick = () => $('#tele').classList.add('hidden');
  $('#telePlay').onclick = async () => { if (!engine.playing) { await engine.play(playhead); updatePlayBtn(); } };
  const teleStep = (dir) => {
    const el = $('#teleText');
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 40;
    el.scrollBy({ top: dir * lh, behavior: 'smooth' });
  };
  $('#telePrev').onclick = () => teleStep(-1);
  $('#teleNext').onclick = () => teleStep(1);

  // export
  $('#btnMix').onclick = async () => {
    const btn = $('#btnMix');
    btn.disabled = true;
    $('#mixState').textContent = 'بيعمل الميكس… استنى شوية';
    try {
      await engine.init();
      const buf = await renderMix(project, { vocalsOnly: $('#expVocalsOnly').checked });
      $('#mixState').textContent = 'خلص، بينزّل…';
      const blob = U.wavBlob(buf);
      const name = (project.name || 'اغنية').replace(/[\\/:*?"<>|]/g, '_') + '.wav';
      U.downloadBlob(blob, name);
      const out = $('#mixOut');
      out.innerHTML = '';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.textContent = '⬇ نزّل الملف تاني (' + (blob.size / 1048576).toFixed(1) + ' ميجا)';
      out.appendChild(a);
      if (navigator.canShare && navigator.canShare({ files: [new File([blob], name, { type: 'audio/wav' })] })) {
        const sh = document.createElement('button');
        sh.className = 'mini'; sh.textContent = '📤 ابعتها واتساب / شارك';
        sh.style.marginTop = '8px'; sh.style.width = '100%';
        sh.onclick = async () => {
          try {
            await navigator.share({ files: [new File([blob], name, { type: 'audio/wav' })], title: project.name });
          } catch (e) {}
        };
        out.appendChild(sh);
      }
      $('#mixState').textContent = 'الميكس جاهز: ' + U.fmtTime(buf.duration);
      status('التصدير خلص ✔');
    } catch (e) {
      $('#mixState').textContent = 'فشل التصدير: ' + (e.message || e);
    }
    btn.disabled = false;
  };
}

function refreshBeat() {
  const b = project.beat;
  const label = b.buffer ? `${b.name || 'لحن'} · ${b.buffer.duration.toFixed(1)} ث` : 'مفيش لحن';
  beatWave.setBuffer(b.buffer);
  recWave.setBuffer(b.buffer);
  $('#beatInfo').textContent = label;
  $('#recBeatInfo').textContent = label;
  $('#beatGain').value = b.gain; $('#beatGainV').textContent = b.gain;
  $('#btnBeatMute').textContent = b.muted ? 'شغّل اللحن' : 'اكتم اللحن';
  renderBeatPanel();
  applyBeatGain();
}

function openTele() {
  const el = $('#tele');
  el.classList.remove('hidden');
  const lines = (project.lyrics || 'اكتب الكلمات من تاب «الكلمات»').split('\n').filter((l) => l.trim());
  $('#teleText').textContent = lines.join('\n');
}

// ---------------- boot ----------------
async function boot() {
  document.body.dataset.screen = 'studio';
  wave = new Wave($('#wave'), { onSeek: (t) => { playhead = t; } });
  beatWave = new Wave($('#beatWave'), { onSeek: (t) => { playhead = t; } });
  recWave = new Wave($('#recBeatWave'), { onSeek: (t) => { playhead = t; } });
  bindActions();
  renderTracks();
  renderDrumPresets();
  renderDrums();
  renderFxPresets();
  renderFx();

  await load();
  $('#projName').value = project.name;
  $('#bpm').value = project.bpm; $('#bpmV').textContent = project.bpm;
  if ($('#lyricsText')) $('#lyricsText').value = project.lyrics;
  if ($('#recLyrics')) $('#recLyrics').value = project.lyrics;
  $('#drumOn').checked = project.drums.on;
  $('#drumGain').value = project.drums.gain; $('#drumGainV').textContent = project.drums.gain;
  renderDrums();
  refreshBeat();
  renderTakes();
  renderFx();

  window.addEventListener('resize', () => { wave.resize(); beatWave.resize(); recWave.resize(); });
  window.addEventListener('pagehide', () => { if (dirty) save(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && dirty) save(); });
  requestAnimationFrame(tick);
  window.__studio = { engine, project };
  $('#saveState').textContent = 'محفوظ';
}

boot();
