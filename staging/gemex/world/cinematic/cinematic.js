// ============================================================
// المقدمة: مشهد افتتاحي 52 ثانية مبني على world/cinematic/cues.json
// بيتشغّل بعد التحميل. ?cine=0 بيقفله، و?cine=1 بيجبره.
// ============================================================
const P = new URLSearchParams(location.search);
if (P.get('cine') !== '0') boot();

async function boot() {
  let cues = null;
  try {
    const r = await fetch('world/cinematic/cues.json', { cache: 'no-store' });
    cues = await r.json();
  } catch (e) { return; }
  if (!cues || !cues.lines || !cues.lines.length) return;
  const wait = setInterval(() => {
    if (window.__ready && window.__cam && window.__player) { clearInterval(wait); arm(cues); }
  }, 150);
}

const smooth = (x) => x * x * (3 - 2 * x);
const V = (x, y, z) => ({ x, y, z });
const lerpV = (a, b, k) => V(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);

function arm(cues) {
  const wrap = document.createElement('div');
  wrap.id = 'cineGoWrap';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:80;display:none;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:radial-gradient(circle at 50% 35%,rgba(20,26,32,.72),rgba(8,10,13,.94));color:#fff;font-family:Cairo,system-ui,sans-serif;text-align:center';
  wrap.innerHTML = '<div style="font:800 30px Tajawal,Cairo,system-ui;letter-spacing:3px;color:#f4c964">GEMEX GAME</div>'
    + '<div style="font:400 15px Cairo,system-ui;opacity:.75;max-width:78%">الإسكندرية، قبل وبعد</div>'
    + '<button id="cineGo" style="margin-top:8px;padding:14px 34px;border-radius:40px;border:1px solid rgba(255,255,255,.45);background:rgba(255,255,255,.12);color:#fff;font:600 20px Cairo,system-ui">▶ اتفرج</button>';
  document.body.appendChild(wrap);

  const state = { on: false, t0: 0, audios: [], fired: [], ended: false };
  const hud = ['joy', 'run', 'act', 'hint', 'fps', 'glbanner', 'setbtn', 'gpu'].map((id) => document.getElementById(id)).filter(Boolean);
  // وكمان: أي حاجة في الصفحة مش الكانفس ومش زرار التخطي تتشال، عشان مفيش ولا عنصر واجهة فوق الفيلم
  const canvasEl = document.querySelector('canvas');
  const extraHidden = [];
  function hideAllUI(hide) {
    if (hide) {
      for (const el of Array.from(document.body.children)) {
        if (!el || el === canvasEl || el.contains(canvasEl)) continue;
        if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
        if (el.id === 'cineSkip' || el.id === 'cineGoWrap') continue;
        extraHidden.push([el, el.style.getPropertyValue('display'), el.style.getPropertyPriority('display')]);
        el.style.setProperty('display', 'none', 'important');
      }
    } else {
      for (const [el, d, pr] of extraHidden) { if (d) el.style.setProperty('display', d, pr); else el.style.removeProperty('display'); }
      extraHidden.length = 0;
    }
  }

  function start() {
    wrap.remove();
    hud.forEach((e) => { e.style.setProperty('display', 'none', 'important'); e.style.setProperty('visibility', 'hidden', 'important'); });
    hideAllUI(true);
    state.audios = cues.lines.map((l) => {
      const a = new Audio(l.file);
      a.preload = 'auto';
      a.volume = 1;
      return a;
    });
    state.fired = cues.lines.map(() => false);
    window.__camLock = true;
    const sk = document.createElement('button');
    sk.id = 'cineSkip';
    sk.textContent = 'تخطي';
    sk.style.cssText = 'position:fixed;top:14px;right:14px;z-index:81;padding:9px 18px;border-radius:30px;border:1px solid rgba(255,255,255,.4);background:rgba(0,0,0,.45);color:#fff;font:600 15px Cairo,system-ui';
    sk.onclick = () => finish();
    document.body.appendChild(sk);
    state.on = true;
    state.t0 = performance.now();
    window.__cineStart = true;
    requestAnimationFrame(loop);
  }

  function finish() {
    if (state.ended) return;
    state.ended = true;
    state.on = false;
    state.audios.forEach((a) => { try { a.pause(); } catch (e) {} });
    const sk = document.getElementById('cineSkip');
    if (sk) sk.remove();
    hideAllUI(false);
    hud.forEach((e) => { e.style.removeProperty('display'); e.style.removeProperty('visibility'); });
    window.__camLock = false;
    window.__cineStart = false;
    grade(false);
    if (window.__dressPast) window.__dressPast.visible = true;
    if (window.__sit) window.__sit(false);
    if (window.__player) window.__player.position.set(-71.3, 0.32, 17.4);
  }

  document.getElementById('cineGo').onclick = start;
  window.__cineTo = (t) => { state.t0 = performance.now() - t * 1000; };

  // ٤ كادرات للحي زمان: واسع من البحر، واطية على العمارات، كادر على القهوة، وواسع من الناحية التانية
  const SHOTS18 = [
    { t0: 0.0, t1: 4.2, p: [-92, 1.05, -8.5], p2: [-84, 1.2, -8.0], l: [-58, 7.0, 19], l2: [-56, 6.4, 19] },
    { t0: 4.2, t1: 8.4, p: [-86, 0.85, 8.0], p2: [-83, 0.95, 9.5], l: [-70, 15, 20], l2: [-68, 13, 20] },
    { t0: 8.4, t1: 12.8, p: [-63.5, 1.75, 13.0], p2: [-65.5, 1.7, 13.4], l: [-74.5, 2.8, 18.4], l2: [-73.5, 2.6, 18.4] },
    { t0: 12.8, t1: 18.0, p: [-44, 2.4, 1.5], p2: [-52, 2.2, 2.0], l: [-92, 4.5, 15], l2: [-88, 4.2, 15] }
  ];

  // ---------- الكاميرا: كل لقطة من وإلى ----------
  function cam(t) {
    const player = window.__player;
    if (t < 18) {
      // الحي زمان: مش دوللي واحد، ده ٤ كادرات مقطوعة على بعض، كل واحد زاوية مختلفة
      player.position.set(-71.3, 0.32, 40);
      const S = SHOTS18;
      let i = 0;
      while (i < S.length - 1 && t >= S[i].t1) i++;
      const sh = S[i];
      const k = Math.min(1, (t - sh.t0) / Math.max(0.001, sh.t1 - sh.t0));
      const p0 = V(sh.p[0], sh.p[1], sh.p[2]), p1 = V(sh.p2[0], sh.p2[1], sh.p2[2]);
      const l0 = V(sh.l[0], sh.l[1], sh.l[2]), l1 = V(sh.l2[0], sh.l2[1], sh.l2[2]);
      return { p: lerpV(p0, p1, smooth(k)), l: lerpV(l0, l1, smooth(k)) };
    }
    if (t < 22) {
      player.position.set(-71.3, 0.32, 40);
      return { p: V(-74.2, 1.55, 5.2), l: V(-71.3, 3.4, 18.4) };
    }
    if (t < 34) {
      const k = smooth(Math.min(1, (t - 22) / 12));
      const pz = 10.4 + 7.0 * k;
      player.position.set(-71.3, 0.32, pz);
      player.rotation.y = 0;
      return { p: V(-70.6, 1.86, pz - 4.4), l: V(-71.3, 1.4, pz + 0.6) };
    }
    if (t < 37) {
      player.position.set(-71.3, 0.32, 17.15);
      player.rotation.y = 0;
      const k = smooth(Math.min(1, (t - 34) / 3));
      return { p: V(-71.3, 1.42, 14.4), l: lerpV(V(-71.3, 3.4, 18.3), V(-71.3, 10.5, 18.3), k) };
    }
    if (t < 41) {
      // كلوز على وشه، هو باصص للعمارة والكاميرا قصاده
      player.position.set(-71.3, 0.32, 17.2);
      player.rotation.y = Math.PI;
      const k = smooth(Math.min(1, (t - 37) / 3));
      return { p: lerpV(V(-71.3, 1.58, 14.6), V(-71.28, 1.6, 14.95), k), l: V(-71.3, 1.62, 17.2) };
    }
    player.position.set(-71.3, 0.32, 17.25);
    player.rotation.y = Math.PI;
    const k = smooth(Math.min(1, (t - 41) / 2.5));
    return { p: lerpV(V(-71.28, 1.6, 14.95), V(-70.75, 1.42, 14.1), k), l: V(-71.3, 1.42, 17.25) };
  }

  // درجة لون الماضي: شمس أوطى وأدفى، ضباب خفيف — بترجع زي ما كانت عند القطع
  const sunL = window.__sun, hemiL = window.__hemi;
  const base = sunL ? { c: sunL.color.getHex(), i: sunL.intensity, p: sunL.position.clone() } : null;
  const baseHemi = hemiL ? hemiL.intensity : null;
  let graded = false;
  function grade(past) {
    if (!sunL) return;
    if (past && !graded) {
      graded = true;
      sunL.color.setHex(0xffcf94); sunL.intensity = 3.9;
      sunL.position.set(-40, 14, 26);
      if (hemiL) hemiL.intensity = 0.42;
      if (window.__scene) window.__scene.fog = new THREE.Fog(0xe7c9a4, 180, 1100);
    } else if (!past && graded) {
      graded = false;
      sunL.color.setHex(base.c); sunL.intensity = base.i; sunL.position.copy(base.p);
      if (hemiL && baseHemi !== null) hemiL.intensity = baseHemi;
      if (window.__scene) window.__scene.fog = new THREE.Fog(0xc9d6da, 260, 1500);
    }
  }

  let sitting = false;
  // درجة السلم اللي بيقعد عليها قدام باب العمارة
  let stepMesh = null;
  function stepOn(on) {
    if (!stepMesh) {
      const sc = window.__scene; if (!sc) return;
      const g = new THREE.BoxGeometry(0.66, 0.56, 0.58);
      const m = new THREE.MeshStandardMaterial({ color: 0xb9ab96, roughness: 0.95 });
      stepMesh = new THREE.Mesh(g, m);
      stepMesh.position.set(-71.34, 0.32 + 0.28, 17.56);
      stepMesh.castShadow = true; stepMesh.receiveShadow = true;
      sc.add(stepMesh);
    }
    stepMesh.visible = on;
  }
  window.__stepOn = stepOn;
  const HO = cues.ending && cues.ending.handover_at ? cues.ending.handover_at : 49.5;
  const cam3 = window.__cam;

  function loop() {
    if (!state.on) return;
    const t = (performance.now() - state.t0) / 1000;
    cues.lines.forEach((l, i) => {
      if (state.fired[i] || !l.file) return;
      if (t >= l.t) {
        state.fired[i] = true;
        try { state.audios[i].play().catch(() => {}); } catch (e) {}
      }
    });
    try {
      grade(t < 18);
      // القعدة على السلم: بنقطع على الوضع النهائي مباشرة
      if (t >= 41) stepOn(true); else stepOn(false);
      if (window.__sit && window.__sitReady) {
        if (t >= 41 && !sitting) { sitting = true; window.__sit(true); }
        else if (t < 41 && sitting) { sitting = false; window.__sit(false); }
      }
      if (window.__dressPast) window.__dressPast.visible = (t < 18);
      const s = cam(t);
      cam3.position.set(s.p.x, s.p.y, s.p.z);
      cam3.lookAt(s.l.x, s.l.y, s.l.z);
      if (cam3.fov !== 46) { cam3.fov = 46; cam3.updateProjectionMatrix(); }
    } catch (e) { finish(); return; }
    if (t >= HO) { finish(); return; }
    requestAnimationFrame(loop);
  }
}
