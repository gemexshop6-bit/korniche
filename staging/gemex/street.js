// ===== الشارع الحقيقي: عمارات وعربيات وميدان =====
(async () => {
  // الشارع بيبدأ يتبني أول ما المشهد يبقى موجود، مش بعد ما البوت كله يخلص:
  // الاتنين كانوا ورا بعض، ودلوقتي بيتشاركوا الوقت.
  const waitScene = () => new Promise(r => { const t = setInterval(() => { if (window.__player && window.__player.parent) { clearInterval(t); setTimeout(r, 400); } }, 100); });
  await waitScene();
  try {
    const T = await import('./vendor/three.module.js');
    const { GLTFLoader } = await import('./vendor/loaders/GLTFLoader.js');
  const { DRACOLoader } = await import('./vendor/loaders/DRACOLoader.js');
    const scene = window.__player.parent;
    const L = (() => { const l = new GLTFLoader(); const d = new DRACOLoader(); d.setDecoderPath('vendor/draco/gltf/'); l.setDRACOLoader(d); return l; })();
    // موديل واحد فاشل مايقفلش الشارع كله: بنرجّع null وبنكمّل
    const load = (id) => L.loadAsync('flat/models/' + id + '.glb')
      .then(g => g.scene || (g.scenes && g.scenes[0]) || null)
      .catch((e) => { console.warn('street asset failed ' + id + ' ' + (e && (e.message || e.type))); return null; });
    const grp = new T.Group(); grp.name = 'realStreet'; scene.add(grp);
    let calls = 0;
    const _tintCache = new Map();
    // ---- قياس وتقسيم البوت ----
    // البوت كان كتلة واحدة متصلة ٢٠+ ثانية: مفيش فريم بيرسم ولا شريط بيتحرك
    // طولها. بنقيس كل مرحلة ونسيب المهمة الرئيسية تتنفس بين المراحل.
    const _m = []; let _t0 = performance.now();
    const mark = (n) => { const t = performance.now(); const d = Math.round(t - _t0); _m.push(n + ' ' + d); _t0 = t; window.__streetMarks = _m.slice(); console.log('SMARK ' + n + ' ' + d + 'ms'); };
    // الفريم على الراسترايزر بيتكلف نص ثانية، فلو استنينا فريم بين كل خطوة
    // بنضيف عشرات الثواني. بنوقف الرسم ونستنى ميكروتاسك: الـ DOM بيرسم بره.
    const yld = () => new Promise(r => setTimeout(r, 0));
    const _wasFrozen = window.__frozen === true;
    const prog = (p) => { window.__streetProgress = p; };
    prog(0);
    const place = (o, x, z, rot, sc, tint) => {
      o.scale.setScalar(sc);
      o.rotation.y = rot || 0;
      o.position.set(x, 0, z);
      // البلوك المخبوز بييجي بجيونتري مضغوط: position مصفوفة Int16 مطبّعة.
      // الراسترايزر بيموت أول ما البلوك يبان في الكادر، فبنفكّ الضغط لـ float32
      // مرة واحدة وقت التحميل. القسمة على 32767 بس، نفس اللي three.js بيعمله
      // مع الـ normalized، فالشكل ما بيتغيرش.
      o.traverse(m => {
        if (!m.isMesh || !m.geometry) return;
        const gm = m.geometry;
        for (const key of ['position', 'normal', 'uv']) {
          const at = gm.attributes[key];
          if (!at || at.array.constructor === Float32Array) continue;
          const div = at.array.constructor === Int16Array ? 32767 : 65535;
          const arr = new Float32Array(at.count * at.itemSize);
          for (let i = 0; i < arr.length; i++) arr[i] = at.array[i] / div;
          gm.setAttribute(key, new T.BufferAttribute(arr, at.itemSize));
        }
      });
      o.updateMatrixWorld(true);
      const b = new T.Box3().setFromObject(o);
      o.position.y = -b.min.y + 0.02;
      o.userData._box = b;
      // كل لون بيتعمل مرة واحدة وبيتشارك: قبل كده كان بياخد material جديد
      // لكل ميش في كل عمارة، وده اللي كان بيولّد برامج شيدر بالمئات
      if (tint) o.traverse(m => {
        if (!m.isMesh || !m.material) return;
        const key = m.material.uuid + '|' + tint;
        let mt = _tintCache.get(key);
        if (!mt) { mt = m.material.clone(); mt.color.multiplyScalar(tint); _tintCache.set(key, mt); }
        m.material = mt;
      });
      o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; calls++; } });
      grp.add(o);
      return o;
    };
    // كل الموديلات بتتحمّل مرة واحدة قبل أي تركيب: مفيش أي حاجة بتتضاف واللاعب بيمشي
    const cars = ['car-1970s-compact-hatchback-9a020b72', 'car-1990s-family-sedan-9fa3a073'];
    // العربيات كانت متفرّقة جوّه نفس الـ Promise.all، فالـ destructuring
    // كان بياخد أول عربية على إنها مصفوفة: carG[NaN] = undefined ومن هنا كان
    // الـ throw اللي وقّف الشارع كله.
    window.__frozen = true;
    mark('start');
    const city = await load('bldg-city'); mark('load city'); prog(0.18); await yld();
    const frame = await load('bldg-frame'); mark('load frame'); prog(0.26); await yld();
    const paris = await load('bldg-paris'); mark('load paris'); prog(0.32); await yld();
    const mosque = await load('mosque'); mark('load mosque'); prog(0.38); await yld();
    const carG = [];
    for (const id of cars) { const g = await load(id); if (g) carG.push(g); await yld(); }
    mark('load cars'); prog(0.45); await yld();
    // الصف: عمارات حقيقية على خط المباني (z=26) على يمين وشمال بلوك المحلات
    const rowX = [];
    for (let x = -104; x <= 46; x += 13.2) { if (x > -80 && x < -56) continue; rowX.push(x); }
    const tints = [1.0, 0.93, 1.06, 0.97, 1.02, 0.9, 1.05, 0.95, 1.02, 0.9, 1.08];
    window.__streetPhase = 'بحمّل العمارات…';
    const rowBoxes = [];
    for (let i = 0; i < rowX.length; i++) {
      const x = rowX[i];
      // الناصية اللي اتبنت مع التحميل: بنسيبها، بس بناخد صندوقها عشان الشبابيك
      const pre = window.__preStreet && window.__preStreet[x];
      if (pre) { const pb = new T.Box3().setFromObject(pre); pb.userData = { pre: true }; rowBoxes.push(pb); prog(0.45 + 0.35 * (i / rowX.length)); await yld(); continue; }
      const src = (i === 3 || i === 7) ? frame : (i === rowX.length - 1 ? paris : city);
      if (!src) { await yld(); continue; }
      const o = src.clone(true);
      place(o, x, 26, 0, 10.2, tints[i % tints.length]);
      rowBoxes.push(o.userData._box || new T.Box3().setFromObject(o));
      prog(0.45 + 0.35 * (i / rowX.length));
      await yld();
    }
    mark('row ' + rowX.length + ' buildings');
    // الدور الأرضي كان صندوق أملس: واجهات محلات حقيقية على طول الصف
    // index.html لسه بيتبني، فبنسيب فرصة لـ__shopRow يبقى موجود قبل ما ننده عليه
    for (let w = 0; w < 120 && !window.__shopRow; w++) await new Promise(r => setTimeout(r, 100));
    try { if (window.__shopRow) { const nb = window.__shopRow(rowBoxes); console.log('SHOPROW bays ' + nb); } else { window.__shopRowMiss = true; } } catch (e) { window.__shopRowErr = String(e && e.message); console.warn('shoprow ' + (e && e.message)); }
    try { if (window.__facadeRow) { const nf = window.__facadeRow(rowBoxes); console.log('FACADEROW ' + nf + ' ' + JSON.stringify(window.__facadeStats)); } else { window.__facadeRowMiss = true; } } catch (e) { window.__facadeRowErr = String(e && e.message); console.warn('facaderow ' + (e && e.message)); }
    mark('facades row');
    mark('shops row');
    // الميدان خلف الصف
    if (mosque) { const m = mosque.clone(true); place(m, -74, 62, 0.35, 10, 1.0); }
    mark('mosque'); prog(0.82); await yld();

    // ================= بلوكات مخبوزة =================
    // ٨ عمارات في ميش واحد لكل بلوك، متخبوزة بره اللعبة: فيتش واحد ونداء واحد
    // بدل ٨ نسخ ودمج. ده اللي بيطوّل الشارع من غير ما يطوّل البوت.
    // البلكات المخبوزة: بلوكين (٢ بلوكات) في فيتشين ونداءين.
    // الصندوق اللي بنقيس عليه بيموت على ١٠٠ ثانية في أي حال (حتى من غير
    // بلكات)، فالحكم على الموبايل بتاعه مش من هنا: مقياس الفريم في الإعدادات
    // هو اللي هيقول. ?blocks=0 بيرجّع الشارع القديم بالظبط.
    const _blocksOn = !/[?&]blocks=0/.test(location.search);
    if (_blocksOn) {
    const { MeshoptDecoder } = await import('./vendor/libs/meshopt_decoder.module.js');
    await MeshoptDecoder.ready;
    L.setMeshoptDecoder(MeshoptDecoder);
    const blockPlan = [['block-paris', -168.0], ['block-city', 100.0]];
    for (let bi = 0; bi < blockPlan.length; bi++) {
      const g = await load(blockPlan[bi][0]);
      if (!g) continue;
      g.updateMatrixWorld(true);
      // البلوك المخبوز بييجي بجيونتري مضغوط: position مصفوفة Int16 مطبّعة،
      // والراسترايزر بيموت أول ما البلوك يبان في الكادر. بنفكّ الضغط لـ float32
      // مرة واحدة وقت التحميل. القسمة على 32767 بس، نفس اللي three.js بيعمله
      // مع الـ normalized، فالشكل ما بيتغيرش.
      g.traverse(m => {
        if (!m.isMesh || !m.geometry) return;
        const gm = m.geometry;
        for (const key of ['position', 'normal', 'uv']) {
          const at = gm.attributes[key];
          if (!at || at.array.constructor === Float32Array) continue;
          const dv = at.array.constructor === Int16Array ? 32767 : 65535;
          const arr = new Float32Array(at.count * at.itemSize);
          for (let i = 0; i < arr.length; i++) arr[i] = at.array[i] / dv;
          gm.setAttribute(key, new T.BufferAttribute(arr, at.itemSize));
        }
      });
      const b0 = new T.Box3().setFromObject(g);
      g.position.x = blockPlan[bi][1] - b0.min.x;
      g.position.y = -b0.min.y + 0.02;
      g.updateMatrixWorld(true);
      g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; calls++; } });
      grp.add(g);
      // (تجربة) من غير شبابيك للبلوكات
      prog(0.82 + 0.08 * ((bi + 1) / blockPlan.length));
      await yld();
    }
    mark('blocks ' + blockPlan.length);
    }
    // قلعة قايتباي: كيت مودولار من Poly Haven (CC0) متركّب فناء حقيقي على الماية،
    // في آخر الكورنيش الشرقي. القطع نفسها متباكة في fort_pieces.glb وكل قطعة
    // متوسّطة على قاعدة نفسها عند نقطة الصفر، فالتركيب هنا إحداثيات بس.
    // متسترة ورا ?fort=1 لحد ما التركيب يبقى صح.
    try {
      const fort = /[?&]fort=1/.test(location.search) ? await load('fort_pieces') : null;
      if (fort) {
        const K = 'modular_fort_01_';
        const g = new T.Group();
        g.position.set(430, 0.9, -60);
        g.scale.setScalar(2.08);
        const put = (n, x, z, ry) => {
          const src = fort.getObjectByName(K + n);
          if (!src) { window.__fortMissing = (window.__fortMissing || []).concat(n); return; }
          const c = src.clone(true);
          c.position.set(0, 0, 0);
          const wrap = new T.Group();
          wrap.position.set(x, 0, z);
          wrap.rotation.y = ry || 0;
          wrap.add(c);
          wrap.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
          g.add(wrap);
        };
        const L2 = 20.4, STR = 7.3, COR = 17.5;
        // الضلع البحري والضلعين الجانبيين: حواجز تخينة
        put('wall_thick_straight_01', -STR, -L2, Math.PI / 2);
        put('wall_thick_straight_02', STR, -L2, Math.PI / 2);
        for (const s of [-1, 1]) {
          put('wall_thick_straight_01', s * L2, -STR, 0);
          put('wall_thick_straight_02', s * L2, STR, 0);
        }
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) put('wall_thick_corner_01', sx * COR, sz * COR, 0);
        // برج مدوّر على الركن البحري الغربي، طالع من الماية
        put('tower_round', -COR, -COR, 0);
        // الضلع اللي بيقابل الكورنيش: بوابة في النص، بحاجز قصير على كل ناحية.
        // قبل كده كانت البوابة مركّبة على حيطة كاملة فما كانتش بتبان.
        put('wall_thin_straight_03', -9.05, L2, Math.PI / 2);
        put('wall_thin_straight_03', 9.05, L2, Math.PI / 2);
        put('wall_thin_gate_01', 0, L2, Math.PI / 2);
        // بيت البوابة: كتلتين تخينين على الجناب، وفتحة غامقة جوه، عشان المدخل
        // يتقرا مدخل مش حيطة. قبل كده البوابة كانت مدفونة في الحاجز.
        put('wall_thick_end_01', -5.6, L2, Math.PI / 2);
        put('wall_thick_end_01', 5.6, L2, Math.PI / 2);
        const dark = new T.Mesh(new T.BoxGeometry(3.8, 5.4, 1.4), new T.MeshStandardMaterial({ color: 0x0f0c0a, roughness: 1 }));
        dark.position.set(0, 2.7, L2 - 0.9);
        g.add(dark);
        grp.add(g);
        g.updateMatrixWorld(true);
        const bb = new T.Box3().setFromObject(g), bs = new T.Vector3(); bb.getSize(bs);
        window.__fortBox = { w: +bs.x.toFixed(1), h: +bs.y.toFixed(1), d: +bs.z.toFixed(1), top: +bb.max.y.toFixed(1), cx: +((bb.min.x + bb.max.x) / 2).toFixed(1), cz: +((bb.min.z + bb.max.z) / 2).toFixed(1) };
        // مصطبة حجرية: القلعة بتطلع من الماية مش مرميّة على الرمل.
        // خامة الحجر من الموديل نفسه عشان المصطبة تبقى نفس الصخر.
        let stone = null;
        fort.traverse(o => { if (!stone && o.isMesh && o.material && o.material.map) stone = o.material; });
        const am = stone ? stone.clone() : new T.MeshStandardMaterial({ color: 0xb9a98c, roughness: 1 });
        if (am.map) {
          am.map = am.map.clone(); am.map.needsUpdate = true;
          am.map.wrapS = am.map.wrapT = T.RepeatWrapping; am.map.repeat.set(8, 8);
        }
        const apron = new T.Mesh(new T.BoxGeometry(112, 3, 104), am);
        apron.position.set(430, -0.6, -68);
        apron.castShadow = true; apron.receiveShadow = true;
        grp.add(apron);
        const rim = new T.Mesh(new T.BoxGeometry(114, 1.0, 106), am);
        rim.position.set(430, 0.5, -68);
        rim.receiveShadow = true;
        grp.add(rim);
        mark('fort');
      }
    } catch (e) {
      // الأخطاء اللي بتتبلع بتضيّع نص يوم: بنكتبها في localStorage كمان عشان تتقري من المتصفح
      try { localStorage.setItem('gemex_err_fort', String((e && (e.stack || e.message)) || e)); } catch (_) {}
      console.warn('[fort] ' + (e && e.message));
    }
    // عربيات على الرصيف
    window.__streetPhase = 'بحمّل العربيات…';
    let k = 0;
    for (let x = -104; x <= -34; x += 7.3) {
      const src = carG[k % carG.length];
      if (!src) { k++; continue; }
      const o = src.clone(true);
      place(o, x, 12.2 + (k % 2) * 0.3, (k % 3) * 0.04, 2.05, [1, 0.88, 1.08, 0.95][k % 4]);
      k++;
      await yld();
    }
    mark('cars ' + k); prog(0.9); await yld();
    // ================= ليل إسكندرية =================
    // شبابيك مولعة على واجهات الصف
    const wins = [];
    for (const box of rowBoxes) {
      const w = box.max.x - box.min.x, h = box.max.y - box.min.y, zf = box.min.z - 0.07;
      const cols = Math.max(2, Math.floor(w / 2.7));
      const rows = Math.max(2, Math.floor((h - 4.4) / 2.9));
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          if (Math.random() > 0.6) continue;
          wins.push({ x: box.min.x + (c + 0.5) * (w / cols), y: 3.9 + r * 2.9, z: zf, k: Math.random() });
        }
      }
    }
    mark('window boxes');
    window.__streetPhase = 'بحمّل نوافذ الشارع…';
    prog(0.93); await yld();
    if (wins.length) {
      const winMat = new T.MeshBasicMaterial({ color: 0xffffff });
      const winMesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), winMat, wins.length);
      const m4 = new T.Matrix4(), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI);
      const sc = new T.Vector3(1.3, 1.55, 1), col = new T.Color();
      wins.forEach((v, i) => {
        m4.compose(new T.Vector3(v.x, v.y, v.z), q, sc);
        winMesh.setMatrixAt(i, m4);
        col.setHex(v.k > 0.78 ? 0xfff4da : (v.k > 0.4 ? 0xffd79b : 0xffb877));
        winMesh.setColorAt(i, col);
      });
      winMesh.instanceMatrix.needsUpdate = true;
      if (winMesh.instanceColor) winMesh.instanceColor.needsUpdate = true;
      grp.add(winMesh);
      // إطار غامق وحلق تحت كل شباك
      const frameMesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0x0d0d11 }), wins.length);
      const sillMesh = new T.InstancedMesh(new T.BoxGeometry(1, 0.12, 0.18), new T.MeshStandardMaterial({ color: 0x8a8579, roughness: 0.9 }), wins.length);
      const fs = new T.Vector3(1.74, 1.96, 1), ss = new T.Vector3(1.5, 1, 1);
      wins.forEach((v, i) => {
        m4.compose(new T.Vector3(v.x, v.y, v.z + 0.02), q, fs);
        frameMesh.setMatrixAt(i, m4);
        m4.compose(new T.Vector3(v.x, v.y - 0.86, v.z + 0.07), q, ss);
        sillMesh.setMatrixAt(i, m4);
      });
      frameMesh.instanceMatrix.needsUpdate = true;
      sillMesh.instanceMatrix.needsUpdate = true;
      grp.add(frameMesh); grp.add(sillMesh);
    }
    // أعمدة نور على الكورنيش - على نفس أماكن الأعمدة الحقيقية
    for (const [lx, lz] of [[-106, 11.0], [-58, 11.0], [-10, 11.0], [-94, -5.9], [-46, -5.9]]) {
      const pl = new T.PointLight(0xffb877, 42, 38, 2);
      pl.position.set(lx, 6.9, lz);
      grp.add(pl);
    }
    // الميدان والمسجد
    const mq1 = new T.PointLight(0xffd7a3, 90, 110, 2); mq1.position.set(-74, 24, 56); grp.add(mq1);
    const mq2 = new T.PointLight(0xffe3b0, 45, 70, 2); mq2.position.set(-60, 34, 62); grp.add(mq2);
    // نور المحلات اللي على الرصيف
    const shopL = new T.PointLight(0xffd9a0, 34, 26, 2); shopL.position.set(-65, 3.4, 17.5); grp.add(shopL);
    // موديلات الشارع: معظم GLB بتيجي metalness = 1 فتبقى سودة بالليل
    grp.traverse((o) => {
      if (o.isMesh && o.material && o.material.isMeshStandardMaterial) {
        const mt = o.material;
        if (mt.metalness > 0.5) mt.metalness = 0.25;
        mt.envMapIntensity = 0.6;
        mt.needsUpdate = true;
      }
    });
    // البحر والانعكاسات على وضع الليل
    // ألوان البحر لازم تمشي مع وضع النهار والليل. قبل كده كان فيه نسخة ليل
    // بس، بتتكتب كل ما الشارع يتبني، فالبحر كان بيفضل كحلي غامق في عز النهار.
    const seaColors = (on) => scene.traverse((o) => {
      const u = o.material && o.material.uniforms;
      if (!u || !u.uDeep) return;
      if (on) {
        u.uSky.value.setHex(0x0b1a2c); u.uFogColor.value.setHex(0x0d131d);
        u.uDeep.value.setHex(0x050b12); u.uMid.value.setHex(0x0a2233); u.uShallow.value.setHex(0x123c4a);
        u.uSunColor.value.setHex(0x3d5675);
        if (u.uNight) u.uNight.value = 1.0;
      } else {
        u.uSky.value.setHex(0xa8cfe8); u.uFogColor.value.setHex(0xd3dbe0);
        u.uDeep.value.setHex(0x072b38); u.uMid.value.setHex(0x0f5468); u.uShallow.value.setHex(0x2b8b99);
        u.uSunColor.value.setHex(0xfff0d2);
        if (u.uNight) u.uNight.value = 0.0;
      }
    });
    window.__seaSetNight = seaColors;
    const nightSea = () => seaColors(window.__isNight !== false);
    nightSea();
    // الشارع بقى بيبدأ قبل باقي البوت، فالبحر ممكن ميكونش اتضاف لسه:
    // بنعيد نفس الضبط لما البوت يخلص عشان مايضيعش.
    (function relight() {
      if (window.__ready === true) { nightSea(); setTimeout(nightSea, 1500); return; }
      setTimeout(relight, 200);
    })();
    mark('windows+lights');
    window.__frozen = _wasFrozen;
    window.__realStreet = grp;
    window.__streetPhase = null;
    prog(1);
    window.__streetDone = true;
    console.log('REALSTREET meshes', calls);
    console.log('STREETMARKS ' + JSON.stringify(_m));
  } catch (e) {
    console.warn('REALSTREET failed', e && e.message);
    // لو الشارع وقع، بنعلّم إنه خلص برضه: البوابة ماتستناش للأبد
    window.__frozen = _wasFrozen;
    window.__streetPhase = null;
    window.__streetDone = true;
    window.__streetFailed = String(e && e.message);
  }
})();
