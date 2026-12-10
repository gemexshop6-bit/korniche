// ===== الشارع الحقيقي: عمارات وعربيات وميدان =====
(async () => {
  const waitReady = () => new Promise(r => { const t = setInterval(() => { if (window.__ready === true) { clearInterval(t); setTimeout(r, 900); } }, 200); });
  await waitReady();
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
    const place = (o, x, z, rot, sc, tint) => {
      o.scale.setScalar(sc);
      o.rotation.y = rot || 0;
      o.position.set(x, 0, z);
      o.updateMatrixWorld(true);
      const b = new T.Box3().setFromObject(o);
      o.position.y = -b.min.y + 0.02;
      if (tint) o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.multiplyScalar(tint); } });
      o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; calls++; } });
      grp.add(o);
      return o;
    };
    // كل الموديلات بتتحمّل مرة واحدة قبل أي تركيب: مفيش أي حاجة بتتضاف واللاعب بيمشي
    const cars = ['car-1970s-compact-hatchback-9a020b72', 'car-1990s-family-sedan-9fa3a073'];
    // العربيات كانت متفرّقة جوّه نفس الـ Promise.all، فالـ destructuring
    // كان بياخد أول عربية على إنها مصفوفة: carG[NaN] = undefined ومن هنا كان
    // الـ throw اللي وقّف الشارع كله.
    const [city, frame, paris, mosque] = await Promise.all([
      load('bldg-city'), load('bldg-frame'), load('bldg-paris'), load('mosque')
    ]);
    const carG = (await Promise.all(cars.map(load))).filter(Boolean);
    // الصف: عمارات حقيقية على خط المباني (z=26) على يمين وشمال بلوك المحلات
    const rowX = [];
    for (let x = -104; x <= 46; x += 13.2) { if (x > -80 && x < -56) continue; rowX.push(x); }
    const tints = [1.0, 0.93, 1.06, 0.97, 1.02, 0.9, 1.05, 0.95, 1.02, 0.9, 1.08];
    window.__streetPhase = 'بحمّل العمارات…';
    const rowBoxes = [];
    rowX.forEach((x, i) => {
      // الناصية اللي اتبنت مع التحميل: بنسيبها، بس بناخد صندوقها عشان الشبابيك
      const pre = window.__preStreet && window.__preStreet[x];
      if (pre) { rowBoxes.push(new T.Box3().setFromObject(pre)); return; }
      const src = (i === 3 || i === 7) ? frame : (i === rowX.length - 1 ? paris : city);
      if (!src) return;
      const o = src.clone(true);
      place(o, x, 26, 0, 10.2, tints[i % tints.length]);
      rowBoxes.push(new T.Box3().setFromObject(o));
    });
    // الميدان خلف الصف
    if (mosque) { const m = mosque.clone(true); place(m, -74, 62, 0.35, 10, 1.0); }
    // عربيات على الرصيف
    window.__streetPhase = 'بحمّل العربيات…';
    let k = 0;
    for (let x = -104; x <= -34; x += 7.3) {
      const src = carG[k % carG.length];
      if (!src) { k++; continue; }
      const o = src.clone(true);
      place(o, x, 12.2 + (k % 2) * 0.3, (k % 3) * 0.04, 2.05, [1, 0.88, 1.08, 0.95][k % 4]);
      k++;
    }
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
    window.__streetPhase = 'بحمّل نوافذ الشارع…';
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
    scene.traverse((o) => {
      const u = o.material && o.material.uniforms;
      if (u && u.uDeep) {
        u.uSky.value.setHex(0x0b1a2c); u.uFogColor.value.setHex(0x0d131d);
        u.uDeep.value.setHex(0x050b12); u.uMid.value.setHex(0x0a2233); u.uShallow.value.setHex(0x123c4a);
        u.uSunColor.value.setHex(0x3d5675);
      }

    });
    window.__realStreet = grp;
    window.__streetPhase = null;
    window.__streetDone = true;
    console.log('REALSTREET meshes', calls);
  } catch (e) {
    console.warn('REALSTREET failed', e && e.message);
    // لو الشارع وقع، بنعلّم إنه خلص برضه: البوابة ماتستناش للأبد
    window.__streetPhase = null;
    window.__streetDone = true;
    window.__streetFailed = String(e && e.message);
  }
})();
