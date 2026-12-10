/* Gemex — صوت اللعبة، المجموعة الأولى (48 ملف)
   قواعد التحميل من ملاحظة الصوت:
   - AudioContext واحد، من أول لمسة، ومش بنعمل تاني.
   - مفيش فك تشفير وقت البوت: الحي اللي واقف فيه بس هو اللي بيتحمّل.
   - خطوات وواجهة وبلِبس بتتفك أول استخدام وبعدها بتقعد.
   - كلوب: مبيتفكش غير لما اللاعب يبقى قريب من الباب.
   - سقف الأصوات ١٢ في نفس اللحظة. */
(async () => {
  const T0 = performance.now();
  const db = (d) => Math.pow(10, d / 20);
  const log = (...a) => { try { console.log('[snd]', ...a); } catch (e) {} };
  const nowMs = () => performance.now() - T0;

  // ===== الملفات =====
  const F = {
    amb: { corniche: 'amb/corniche_day.ogg', street: 'amb/street_dense.ogg', market: 'amb/market.ogg', interior: 'amb/interior_quiet.ogg' },
    club: 'club/club_loop.ogg',
    clothes: 'foot/clothes_move.ogg',
    foot: {
      concrete: ['foot/foot_concrete_1.wav', 'foot/foot_concrete_2.wav', 'foot/foot_concrete_3.wav', 'foot/foot_concrete_4.wav'],
      gravel: ['foot/foot_gravel_1.wav', 'foot/foot_gravel_2.wav', 'foot/foot_gravel_3.wav'],
      sand: ['foot/foot_sand_1.wav', 'foot/foot_sand_2.wav', 'foot/foot_sand_3.wav'],
      tile: ['foot/foot_tile_1.wav', 'foot/foot_tile_2.wav', 'foot/foot_tile_3.wav']
    },
    footGain: { concrete: 0, gravel: -1.5, tile: -0.5, sand: 2.5 },
    ui: { tap: 'ui/ui_tap.wav', back: 'ui/ui_back.wav', confirm: 'ui/ui_confirm.wav', error: 'ui/ui_error.wav',
          cash_in: 'ui/ui_cash_in.wav', cash_out: 'ui/ui_cash_out.wav', phone_open: 'ui/ui_phone_open.wav',
          phone_close: 'ui/ui_phone_close.wav', notify: 'ui/ui_notify.wav' },
    car: { idle: 'car/engine_idle.ogg', cruise: 'car/engine_cruise.ogg', high: 'car/engine_high.ogg', tyre: 'car/tyre_loop.ogg' }
  };
  const vox = {};
  ['a', 'b', 'c', 'd'].forEach((c) => { vox[c] = ['vox/blip_' + c + '_1.wav', 'vox/blip_' + c + '_2.wav', 'vox/blip_' + c + '_3.wav']; });

  // ===== انتظار السياق (بيتعمل من أول لمسة) واللعبة =====
  const waitFor = (fn, ms) => new Promise((res) => {
    const t = setInterval(() => { let v = null; try { v = fn(); } catch (e) {} if (v) { clearInterval(t); res(v); } }, ms || 150);
  });
  const C = await waitFor(() => (window.__audioCtx && window.__audioCtx.ac && window.__audioCtx.master) ? window.__audioCtx : null, 120);
  const ac = C.ac, master = C.master;
  if (ac.state === 'suspended') { try { await ac.resume(); } catch (e) {} }
  log('context ready at ' + nowMs().toFixed(0) + 'ms, state ' + ac.state);
  await waitFor(() => window.__gmReady === true, 200);
  await new Promise((r) => setTimeout(r, 900));

  // ===== مخزن الأصوات =====
  const cache = new Map();
  const decoding = new Set();
  let voices = 0;
  const MAXV = 12;

  async function buf(name) {
    if (cache.has(name)) return cache.get(name);
    if (decoding.has(name)) return null;
    decoding.add(name);
    const t = performance.now();
    try {
      const r = await fetch('/korniche/gemex/audio/' + name);
      if (!r.ok) { log('MISS ' + name + ' ' + r.status); return null; }
      const b = await ac.decodeAudioData(await r.arrayBuffer());
      cache.set(name, b);
      const ms = performance.now() - t;
      log('decoded ' + name + ' ' + ms.toFixed(0) + 'ms' + (ms > 200 ? ' (SLOW)' : ''));
      return b;
    } catch (e) {
      log('FAIL ' + name + ' ' + (e && e.message));
      return null;
    } finally { decoding.delete(name); }
  }
  const pre = (name) => { if (!cache.has(name) && !decoding.has(name)) buf(name); };

  function start(name, o) {
    o = o || {};
    if (voices >= MAXV) return null;
    const b = cache.get(name);
    if (!b) return null;
    const s = ac.createBufferSource();
    s.buffer = b;
    s.loop = !!o.loop;
    s.playbackRate.value = o.rate || 1;
    const g = ac.createGain();
    g.gain.value = o.gain === undefined ? 1 : o.gain;
    let tail = g;
    let p = null;
    s.connect(g);
    if (o.pan !== undefined && ac.createStereoPanner) { p = ac.createStereoPanner(); p.pan.value = o.pan; g.connect(p); tail = p; }
    tail.connect(master);
    voices++;
    s.__g = g;
    s.onended = () => { voices = Math.max(0, voices - 1); try { s.disconnect(); g.disconnect(); if (p) p.disconnect(); } catch (e) {} };
    try { s.start(ac.currentTime + (o.delay || 0)); } catch (e) { voices = Math.max(0, voices - 1); return null; }
    return s;
  }
  // تشغيل فوري لو جاهز، وإلا يفك ويلعب أول ما يجهز
  function play(name, o) {
    if (cache.has(name)) return start(name, o);
    pre(name);
    buf(name).then((b) => { if (b && o && o.mustPlay !== false) start(name, o); });
    return null;
  }
  function stopSrc(s, fade) {
    if (!s) return;
    try {
      if (fade && s.__g) {
        const T = ac.currentTime;
        s.__g.gain.cancelScheduledValues(T);
        s.__g.gain.setValueAtTime(Math.max(0.0001, s.__g.gain.value), T);
        s.__g.gain.linearRampToValueAtTime(0.0001, T + fade);
        s.stop(T + fade + 0.05);
      } else s.stop();
    } catch (e) {}
  }

  // ===== الجو المحيط: سرير واحد في المرة، وتلاقي ١.٥ ثانية =====
  let bed = null, curAmb = null;

  let wantAmb = null;
  function setAmbience(key) {
    if (key === curAmb) return;
    if (!cache.has(F.amb[key])) { wantAmb = key; pre(F.amb[key]); return; }
    const prev = bed;
    curAmb = key;
    const s = ac.createBufferSource();
    s.buffer = cache.get(F.amb[key]);
    s.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 20000;
    const g = ac.createGain(); g.gain.value = 0.0001;
    s.connect(lp); lp.connect(g); g.connect(master);
    s.start();
    const T = ac.currentTime;
    g.gain.linearRampToValueAtTime(1, T + 1.5);
    bed = { key, s, lp, g };
    if (prev) {
      try {
        prev.g.gain.cancelScheduledValues(T);
        prev.g.gain.setValueAtTime(Math.max(0.0001, prev.g.gain.value), T);
        prev.g.gain.linearRampToValueAtTime(0.0001, T + 1.5);
        prev.s.stop(T + 1.7);
      } catch (e) {}
    }
    log('ambience -> ' + key);
  }
  // جوّه البيت: مش بنقطع الشارع، بنخنقه لـ٧٠٠ هرتز ونحط روم تون
  function indoorDuck(on) {
    if (!bed) return;
    const T = ac.currentTime;
    try {
      bed.lp.frequency.cancelScheduledValues(T);
      bed.lp.frequency.setTargetAtTime(on ? 700 : 20000, T, 0.25);
    } catch (e) {}
  }

  // ===== النادي =====
  let club = null, clubState = 'off';
  const CLUB_FAR = { lp: 450, g: db(-12) }, CLUB_NEAR = { lp: 18000, g: 1 };

  function clubInit() {
    if (club || !cache.has(F.club)) return;
    const s = ac.createBufferSource(); s.buffer = cache.get(F.club); s.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = CLUB_FAR.lp;
    const g = ac.createGain(); g.gain.value = CLUB_FAR.g;
    s.connect(lp); lp.connect(g); g.connect(master); s.start();
    club = { s, lp, g };
    log('club loop started, lowpassed outside the wall');
  }
  function clubSweep(inside) {
    clubInit();
    if (!club) return;
    const T = ac.currentTime;
    const tgt = inside ? CLUB_NEAR : CLUB_FAR;
    const tc = (inside ? 0.6 : 1.2) / 3;
    try {
      club.lp.frequency.cancelScheduledValues(T);
      club.g.gain.cancelScheduledValues(T);
      club.lp.frequency.setTargetAtTime(tgt.lp, T, tc);
      club.g.gain.setTargetAtTime(tgt.g, T, tc);
    } catch (e) {}
    clubState = inside ? 'in' : 'out';
    log('club -> ' + clubState);
  }

  // ===== الخطوات =====
  let lastVariant = -1, clothesS = null, clothesOn = false;
  const indoorNow = () => (window.__camMin || 0) > 0.5;   // flat.js بيرفع الكاميرا جوّه البيت
  function surfaceAt(p) {
    if (indoorNow() || p.x > 1500) return 'tile';
    if (p.z < -13.5) return 'sand';
    return 'concrete';
  }
  function step(surf, extraDb) {
    const arr = F.foot[surf] || F.foot.concrete;
    let i = Math.floor(Math.random() * arr.length);
    if (arr.length > 1 && i === lastVariant) i = (i + 1) % arr.length;
    lastVariant = i;
    play(arr[i], { gain: db(F.footGain[surf] + extraDb), rate: 0.95 + Math.random() * 0.1 });
  }

  // ===== الواجهة =====
  let lastTap = 0;
  document.addEventListener('pointerdown', (ev) => {
    const t = ev.target;
    if (!t || !t.closest) return;
    const el = t.closest('button, .sopt, [data-q], [data-c], #phoneBtn, #ovmute, #setBtn, [onclick]');
    if (!el) return;
    const n = performance.now();
    if (n - lastTap < 60) return;
    lastTap = n;
    play(F.ui.tap, { gain: db(-12) });
  }, true);

  let phoneOpen = null;
  function phoneCheck() {
    const ov = document.getElementById('phoneOv');
    if (!ov) return;
    const vis = ov.style.display !== 'none' && ov.offsetParent !== null;
    if (phoneOpen === null) { phoneOpen = vis; return; }
    if (vis !== phoneOpen) {
      phoneOpen = vis;
      play(vis ? F.ui.phone_open : F.ui.phone_close, { gain: db(-12) });
    }
  }

  let lastMoney = null, lastMoneyAt = 0;
  function moneyCheck() {
    const top = document.getElementById('top');
    if (!top) return;
    const txt = (top.textContent || '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
    const m = /(\d[\d,]*)/.exec(txt);
    if (!m) return;
    const v = parseInt(m[1].replace(/,/g, ''), 10);
    if (!isFinite(v)) return;
    if (lastMoney === null) { lastMoney = v; return; }
    const n = performance.now();
    if (v !== lastMoney && n - lastMoneyAt > 250) {
      lastMoneyAt = n;
      const up = v > lastMoney;
      play(up ? F.ui.cash_in : F.ui.cash_out, { gain: db(-12) });
    }
    lastMoney = v;
  }

  // ===== بلِبس الحوار =====
  let lastLine = '', blipAt = 0;
  function blipCheck() {
    const box = document.getElementById('gmbox');
    if (!box) return;
    const txt = (box.textContent || '').trim();
    if (txt === lastLine) return;
    const fresh = txt.length > lastLine.length && txt.indexOf(lastLine) === 0;
    const added = fresh ? txt.length - lastLine.length : 0;
    lastLine = txt;
    if (!fresh || added < 4) return;
    const n = performance.now();
    if (n - blipAt < 90) return;
    blipAt = n;
    const top = document.getElementById('top');
    const who = top ? (top.textContent || '').slice(0, 24) : '';
    let h = 0; for (let i = 0; i < who.length; i++) h = (h * 31 + who.charCodeAt(i)) & 1023;
    const ch = 'abcd'[h % 4];
    const v = /[؟?]\s*$/.test(txt) ? 2 : (/[.!…]\s*$/.test(txt) ? 0 : 1);
    play(vox[ch][v], { gain: db(-14), rate: 0.96 + Math.random() * 0.1 });
  }

  // ===== العربية =====
  let engS = null, tyreS = null, carLast = null;
  function carTick(dt) {
    const st = window.__carState ? window.__carState() : 'out';
    const car = window.__car;
    const inCar = st === 'in' && !!car;
    if (inCar && !engS) {
      if (!cache.has(F.car.idle)) pre(F.car.idle);
      if (!cache.has(F.car.tyre)) pre(F.car.tyre);
      if (cache.has(F.car.idle)) {
        engS = start(F.car.idle, { loop: true, gain: db(-14) });
        tyreS = cache.has(F.car.tyre) ? start(F.car.tyre, { loop: true, gain: 0.0001 }) : null;
        log('engine loop on');
      }
      return;
    }
    if (!inCar && engS) {
      stopSrc(engS, 0.3); stopSrc(tyreS, 0.3);
      engS = null; tyreS = null; carLast = null;
      log('engine loop off');
      return;
    }
    if (!inCar || !car || !engS) return;
    const p = car.position;
    let sp = 0;
    if (carLast) sp = Math.min(1, (Math.hypot(p.x - carLast.x, p.z - carLast.z) / Math.max(dt, 0.001)) / 22);
    carLast = { x: p.x, z: p.z };
    try { engS.playbackRate.value = 0.85 + sp * 0.75; } catch (e) {}
    if (tyreS) {
      try {
        tyreS.playbackRate.value = 0.9 + sp * 0.5;
        const g = sp > 0.08 ? db(-12) * Math.min(1, sp * 2) : 0.0001;
        tyreS.__g.gain.setTargetAtTime(g, ac.currentTime, 0.15);
      } catch (e) {}
    }
  }

  // ===== الحي =====
  function district(p) {
    if (indoorNow()) return 'interior';
    if (p.x > 1500) return 'interior';
    if (p.x > -80 && p.x < -56 && p.z > 12 && p.z < 24) return 'market';
    if (p.z < -13.5) return 'corniche';
    return 'street';
  }

  // ===== الحلقة =====
  let lastPos = null, acc = 0, ambTimer = 0, lastNow = 0;
  const dbg = { ticks: 0, steps: 0, speed: 0, d: 0, district: null, dDoor: null };
  window.__sndTick = function (dt) {
    const p = window.__player;
    if (!p) return;
    const pos = p.position;
    dbg.ticks++;

    const nowP = performance.now();
    const realDt = lastNow ? Math.max(0.001, (nowP - lastNow) / 1000) : Math.max(dt, 0.001);
    lastNow = nowP;
    if (lastPos) {
      const d = Math.hypot(pos.x - lastPos.x, pos.z - lastPos.z);
      const speed = d / Math.max(dt, 0.001);   // زمن اللعبة مش زمن الواقع
      const moving = speed > 0.6 && speed < 40;
      const run = speed > 3.2;
      dbg.speed = speed; dbg.d = d;
      if (moving) {
        acc += d;
        if (acc >= (run ? 1.15 : 0.78)) { acc = 0; dbg.steps++; step(surfaceAt(pos), run ? 1 : 0); }
      }
      if (moving && !clothesOn) {
        clothesOn = true;
        clothesS = play(F.clothes, { loop: true, gain: db(run ? -12 : -18) });
      } else if (!moving && clothesOn) {
        clothesOn = false;
        stopSrc(clothesS, 0.25);
        clothesS = null;
      } else if (moving && clothesS && clothesS.__g) {
        clothesS.__g.gain.setTargetAtTime(db(run ? -12 : -18), ac.currentTime, 0.2);
      }
    }
    lastPos = { x: pos.x, z: pos.z };

    if (nowP - ambTimer > 500) {
      ambTimer = nowP;
      const k = district(pos);
      dbg.district = k;
      if (k !== curAmb) setAmbience(k);
      if (wantAmb && cache.has(F.amb[wantAmb])) setAmbience(wantAmb);
      indoorDuck(indoorNow());
      phoneCheck();
      moneyCheck();
      blipCheck();
    }

    const C2 = window.__CLUB;
    if (C2 && C2.doorX !== undefined) {
      const dDoor = Math.hypot(pos.x - C2.doorX, pos.z - C2.doorZ);
      dbg.dDoor = +dDoor.toFixed(1);
      const inside = pos.x > 1500 || dDoor < 6;
      const near = inside || dDoor < 45;
      if (near && !cache.has(F.club)) pre(F.club);
      if (cache.has(F.club) && !club && near) clubInit();
      if (club) {
        if (inside && clubState !== 'in') clubSweep(true);
        else if (!inside && near && clubState !== 'out') clubSweep(false);
        if (!inside) {
          const k = dDoor < 20 ? 1 : Math.max(0, 1 - (dDoor - 20) / 25);
          try { club.g.gain.setTargetAtTime(Math.max(0.0001, CLUB_FAR.g * k), ac.currentTime, 0.2); } catch (e) {}
        }
        if (!near && dDoor > 70 && clubState !== 'off') {
          try { club.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.4); } catch (e) {}
          clubState = 'off';
        }
      }
    }

    carTick(dt);
  };

  ['__clubEnter', '__clubExit'].forEach((k) => {
    const f = window[k];
    if (typeof f !== 'function') return;
    window[k] = function () { try { clubSweep(k === '__clubEnter'); } catch (e) {} return f.apply(this, arguments); };
  });

  window.__sndOwnsMusic = true;   // البيت المولّد القديم بيقف، المجموعة دي بقت الصوت

  setTimeout(() => { pre(F.foot.concrete[0]); pre(F.ui.tap); pre(F.amb.street); }, 1200);

  window.__snd = {
    decoded: () => Array.from(cache.keys()),
    pending: () => Array.from(decoding),
    ambience: () => curAmb,
    club: () => ({ state: clubState, lp: club ? Math.round(club.lp.frequency.value) : null, gain: club ? +club.g.gain.value.toFixed(3) : null }),
    voices: () => voices,
    dbg: () => dbg,
    play: (n, o) => play(n, o)
  };
  log('engine ready at ' + nowMs().toFixed(0) + 'ms');
})();
