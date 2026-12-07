// ===== الشارع الحقيقي: عمارات وعربيات وميدان =====
(async () => {
  const waitReady = () => new Promise(r => { const t = setInterval(() => { if (window.__ready === true) { clearInterval(t); setTimeout(r, 900); } }, 200); });
  await waitReady();
  try {
    const T = await import('./vendor/three.module.js');
    const { GLTFLoader } = await import('./vendor/loaders/GLTFLoader.js');
    const scene = window.__player.parent;
    const L = new GLTFLoader();
    const load = (id) => L.loadAsync('flat/models/' + id + '.glb').then(g => g.scene);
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
    const [city, frame, paris, mosque] = await Promise.all([load('bldg-city'), load('bldg-frame'), load('bldg-paris'), load('mosque')]);
    // الصف: عمارات حقيقية على خط المباني (z=26) على يمين وشمال بلوك المحلات
    const rowX = [];
    for (let x = -104; x <= 46; x += 13.2) { if (x > -80 && x < -56) continue; rowX.push(x); }
    const tints = [1.0, 0.93, 1.06, 0.97, 1.02, 0.9, 1.05, 0.95, 1.02, 0.9, 1.08];
    rowX.forEach((x, i) => {
      const src = (i === 3 || i === 7) ? frame : (i === rowX.length - 1 ? paris : city);
      const o = src.clone(true);
      place(o, x, 26, 0, 10.2, tints[i % tints.length]);
    });
    // الميدان خلف الصف
    const m = mosque.clone(true);
    place(m, -74, 62, 0.35, 10, 1.0);
    // عربيات على الرصيف
    const cars = ['car-1970s-compact-hatchback-9a020b72', 'car-1990s-family-sedan-9fa3a073'];
    const carG = await Promise.all(cars.map(load));
    let k = 0;
    for (let x = -104; x <= -34; x += 7.3) {
      const src = carG[k % carG.length];
      const o = src.clone(true);
      place(o, x, 12.2 + (k % 2) * 0.3, (k % 3) * 0.04, 2.05, [1, 0.88, 1.08, 0.95][k % 4]);
      k++;
    }
    window.__realStreet = grp;
    console.log('REALSTREET meshes', calls);
  } catch (e) { console.warn('REALSTREET failed', e && e.message); }
})();
