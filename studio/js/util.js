// ---------- small helpers ----------
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const uid = () => Math.random().toString(36).slice(2, 9);

export function fmtTime(s) {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  const d = Math.floor((s * 10) % 10);
  return `${m}:${String(sec).padStart(2, '0')}.${d}`;
}

// ---------- buffers ----------
export function sliceBuffer(ctx, buf, t0, t1) {
  const sr = buf.sampleRate;
  const a = Math.max(0, Math.floor(t0 * sr));
  const b = Math.min(buf.length, Math.floor(t1 * sr));
  const n = Math.max(1, b - a);
  const out = new AudioBuffer({ numberOfChannels: buf.numberOfChannels, length: n, sampleRate: sr });
  for (let c = 0; c < buf.numberOfChannels; c++) {
    out.copyToChannel(buf.getChannelData(c).subarray(a, a + n), c);
  }
  return out;
}

export function concatBuffers(ctx, bufs) {
  const ch = Math.max(...bufs.map((b) => b.numberOfChannels));
  const sr = bufs[0].sampleRate;
  const len = bufs.reduce((s, b) => s + b.length, 0);
  const out = new AudioBuffer({ numberOfChannels: ch, length: Math.max(1, len), sampleRate: sr });
  for (let c = 0; c < ch; c++) {
    const dst = out.getChannelData(c);
    let o = 0;
    for (const b of bufs) {
      const src = b.numberOfChannels > c ? b.getChannelData(c) : b.getChannelData(0);
      dst.set(src, o);
      o += src.length;
    }
  }
  return out;
}

export function copyBuffer(ctx, buf) {
  return sliceBuffer(ctx, buf, 0, buf.length / buf.sampleRate);
}

export function normalizeBuffer(buf, target = 0.95) {
  let peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; }
  }
  if (peak < 1e-5) return 1;
  const g = target / peak;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] *= g;
  }
  return g;
}

export function reverseBuffer(buf) {
  for (let c = 0; c < buf.numberOfChannels; c++) buf.getChannelData(c).reverse();
  return buf;
}

// ---------- waveform peaks ----------
export function peaks(buf, buckets = 400) {
  const n = Math.max(1, buckets);
  const out = new Float32Array(n * 2);
  const chs = buf.numberOfChannels;
  const per = buf.length / n;
  for (let i = 0; i < n; i++) {
    let lo = 0, hi = 0;
    const s = Math.floor(i * per), e = Math.min(buf.length, Math.floor((i + 1) * per));
    for (let c = 0; c < chs; c++) {
      const d = buf.getChannelData(c);
      for (let j = s; j < e; j += 1) {
        const v = d[j];
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    out[i * 2] = lo; out[i * 2 + 1] = hi;
  }
  return out;
}

// ---------- WAV encode ----------
export function wavBlob(buffer) {
  const ch = buffer.numberOfChannels;
  const sr = buffer.sampleRate;
  const len = buffer.length;
  const bytes = 44 + len * ch * 2;
  const ab = new ArrayBuffer(bytes);
  const v = new DataView(ab);
  const wstr = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  wstr(0, 'RIFF'); v.setUint32(4, bytes - 8, true); wstr(8, 'WAVE');
  wstr(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, ch, true); v.setUint32(24, sr, true);
  v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true);
  wstr(36, 'data'); v.setUint32(40, len * ch * 2, true);
  const chans = [];
  for (let c = 0; c < ch; c++) chans.push(buffer.getChannelData(c));
  let o = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < ch; c++) {
      let s = chans[c][i];
      s = s < -1 ? -1 : s > 1 ? 1 : s;
      v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([ab], { type: 'audio/wav' });
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return url;
}

// ---------- IndexedDB ----------
const DB_NAME = 'studio-db';
let dbp = null;
export function db() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}

export async function kvSet(key, val) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction('kv', 'readwrite');
    tx.objectStore('kv').put(val, key);
    tx.oncomplete = () => res(true);
    tx.onerror = () => rej(tx.error);
  });
}

export async function kvGet(key) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction('kv', 'readonly');
    const rq = tx.objectStore('kv').get(key);
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}

export async function kvDel(key) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction('kv', 'readwrite');
    tx.objectStore('kv').delete(key);
    tx.oncomplete = () => res(true);
    tx.onerror = () => rej(tx.error);
  });
}
