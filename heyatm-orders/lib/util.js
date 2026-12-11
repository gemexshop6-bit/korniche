const crypto = require('crypto');

const SECRET = process.env.APP_SECRET || 'heyatm-dev-secret';

function token(bytes = 12) {
  return crypto.randomBytes(bytes).toString('base64url').replace(/[-_]/g, '').slice(0, 16);
}

function sign(value) {
  return crypto.createHmac('sha256', SECRET).update(value).digest('base64url');
}

function makeCookie(name, value, maxAgeSeconds) {
  const v = encodeURIComponent(value);
  const sig = sign(value);
  return `${name}=${v}.${sig}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function verifyCookie(req, name) {
  const raw = readCookie(req, name);
  if (!raw) return null;
  const idx = raw.lastIndexOf('.');
  if (idx < 0) return null;
  const value = raw.slice(0, idx);
  const sig = raw.slice(idx + 1);
  const expected = sign(value);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  return value;
}

function digits(s) { return String(s || '').replace(/\D/g, ''); }

function waNumber(num) {
  let d = digits(num);
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '20' + d.slice(1);
  else if (!d.startsWith('20')) d = '20' + d;
  return d;
}

function waLink(num, text) {
  const n = waNumber(num);
  if (!n) return '';
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text || '');
}

function money(n) {
  const v = Number(n || 0);
  return (Math.round(v * 100) / 100).toLocaleString('en-US') + ' ج.م';
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function validPhone(p) { return /^01[0125]\d{8}$/.test(digits(p)); }

function fmtTime(d) {
  if (!d) return '';
  const dt = new Date(d);
  const pad = n => String(n).padStart(2, '0');
  return `${dt.getDate()}/${dt.getMonth() + 1} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function orderNumber() {
  return String(1000000 + crypto.randomInt(0, 9000000));
}

function publicId() {
  return 'HY-' + Date.now().toString(36).toUpperCase().slice(-6) + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
}

module.exports = { token, sign, makeCookie, readCookie, verifyCookie, digits, waNumber, waLink, money, esc, validPhone, fmtTime, publicId, orderNumber };
