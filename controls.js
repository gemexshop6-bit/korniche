// controls.js — وحدة التحكم: الجويستيك، سحب الكاميرا، اتجاه الحركة، وتثبيت الأرجل على الأرض
// كل الدوال هنا نقية (بدون three.js) عشان تتختبر لوحدها.

export const JOY_DEAD = 0.14;      // المنطقة الميتة حوالين مركز الجويستيك
export const LOOK_SENS_X = 0.005;  // راديان لكل بكسل أفقي
export const LOOK_SENS_Y = 0.003;  // راديان لكل بكسل رأسي
export const PITCH_MIN = -0.15;
export const PITCH_MAX = 0.75;

// ---------- الجويستيك ----------
// dx,dy بإحداثيات الشاشة (y موجب لتحت) بالنسبة لنصف قطر الجويستيك
export function stickVector(dx, dy, dead = JOY_DEAD) {
  const len = Math.hypot(dx, dy);
  if (len < dead) return { x: 0, y: 0, len: 0 };
  const k = Math.min(1, (len - dead) / (1 - dead));
  return { x: (dx / len) * k, y: (dy / len) * k, len };
}

export function knobOffset(dx, dy, radius) {
  const len = Math.hypot(dx, dy);
  const shown = Math.min(1, len);
  const ux = len ? dx / len : 0, uy = len ? dy / len : 0;
  return { x: ux * shown * radius * 0.32, y: uy * shown * radius * 0.32 };
}

export function createStick(joyEl, knobEl, dead = JOY_DEAD, onChange = null) {
  const state = { x: 0, y: 0, len: 0, active: false, touchId: null };
  const apply = (touch) => {
    const r = joyEl.getBoundingClientRect();
    const dx = (touch.clientX - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (touch.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const v = stickVector(dx, dy, dead);
    state.x = v.x; state.y = v.y; state.len = v.len;
    const o = knobOffset(dx, dy, r.width);
    knobEl.style.transform = `translate(${o.x}px, ${o.y}px)`;
    if (onChange) onChange(state);
  };
  const release = () => {
    state.x = 0; state.y = 0; state.len = 0; state.active = false; state.touchId = null;
    knobEl.style.transform = 'translate(0,0)';
    if (onChange) onChange(state);
  };
  joyEl.addEventListener('touchstart', (e) => {
    state.touchId = e.changedTouches[0].identifier; state.active = true;
    apply(e.changedTouches[0]); e.preventDefault();
  }, { passive: false });
  joyEl.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) if (t.identifier === state.touchId) apply(t);
    e.preventDefault();
  }, { passive: false });
  joyEl.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) if (t.identifier === state.touchId) release();
  }, { passive: false });
  joyEl.addEventListener('touchcancel', release);
  // لو الماوس اشتغل (للتجربة على الديسكتوب)
  joyEl.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') { state.active = true; apply(e); } });
  joyEl.addEventListener('pointermove', (e) => { if (state.active && e.pointerType !== 'touch') apply(e); });
  joyEl.addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') release(); });
  return state;
}

// ---------- سحب الكاميرا ----------
// بيرجع حالة السحب؛ الدلتا بتتطبق فورًا على yaw/pitch من غير تنعيم
export function createLookDrag(target, onChange) {
  const st = { dragging: false, lastX: 0, lastY: 0, movedAt: 0 };
  target.addEventListener('pointerdown', (e) => { st.dragging = true; st.lastX = e.clientX; st.lastY = e.clientY; });
  window.addEventListener('pointerup', () => { st.dragging = false; });
  window.addEventListener('pointercancel', () => { st.dragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (!st.dragging) return;
    const dx = e.clientX - st.lastX, dy = e.clientY - st.lastY;
    st.lastX = e.clientX; st.lastY = e.clientY;
    st.movedAt = performance.now();
    onChange(dx * LOOK_SENS_X, dy * LOOK_SENS_Y);
  });
  return st;
}

// ---------- اتجاه الحركة بالنسبة للكاميرا ----------
// yaw: زاوية الكاميرا حوالين اللاعب (الكاميرا عند cos(yaw), sin(yaw) منه)
// sx: يمين موجب، sy: لتحت موجب (يعني فوق = قدّام)
export function moveBasis(yaw) {
  const fx = -Math.cos(yaw), fz = -Math.sin(yaw);   // قدّام = من الكاميرا للاعب
  const rx = -fz, rz = fx;                          // يمين = (-fz, fx) — اليد اليمنى في three
  return { fx, fz, rx, rz };
}

export function moveDir(yaw, sx, sy) {
  const { fx, fz, rx, rz } = moveBasis(yaw);
  const fwd = -sy, right = sx;
  let dx = fx * fwd + rx * right;
  let dz = fz * fwd + rz * right;
  const len = Math.hypot(dx, dz);
  if (len < 1e-6) return { x: 0, z: 0, len: 0, facing: null };
  dx /= len; dz /= len;
  return { x: dx, z: dz, len: 1, facing: Math.atan2(dx, dz) };
}

// ---------- تثبيت الأرجل على الأرض ----------
// lowestFootY: أقل نقطة في باطن الرجل (عالمي)، groundY: سطح الأرض تحت اللاعب
export function createFootPlacer({ groundY = 0, soleGap = 0.012, smooth = 12 } = {}) {
  let offset = null;
  return {
    reset() { offset = null; },
    // بترجع الإزاحة المطلوبة على player.position.y
    update(dt, lowestFootY) {
      if (lowestFootY == null || !isFinite(lowestFootY)) return offset || 0;
      const want = groundY + soleGap - lowestFootY;
      if (offset == null) offset = want;
      else offset += (want - offset) * Math.min(1, dt * smooth);
      return offset;
    },
    get value() { return offset || 0; }
  };
}

// ---------- زاوية الدوران مع أقصر مسار ----------
export function turnToward(current, target, dt, rate) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, dt * rate);
}
