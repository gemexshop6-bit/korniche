(async () => {
  const waitReady = () => new Promise(r => { const t = setInterval(() => { if (window.__ready === true) { clearInterval(t); setTimeout(r, 600); } }, 200); });
  await waitReady();

  const T = await import('./vendor/three.module.js');
  const { GLTFLoader } = await import('./vendor/loaders/GLTFLoader.js');
  const { mergeGeometries } = await import('./vendor/utils/BufferGeometryUtils.js');
  const scene = window.__player.parent;
  const loader = new GLTFLoader();
  const GROUND = 0.30, FRONT = 19.5, CX = -68;
  const M = (o) => new T.MeshStandardMaterial(o);
  const cvs = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };

  // ================= الشارع =================
  const gameObjs = [];
  scene.children.slice().forEach(o => {
    if (o === window.__player || o.isLight) return;
    let hi = 0; try { const bb = new T.Box3().setFromObject(o); hi = bb.max.y; } catch (e) { hi = 0; }
    if (hi < 50) gameObjs.push(o);   // نخفي الشارع والأرض ونبقي قبة السما
  });
  const street = new T.Group(); street.name = 'streetKit'; scene.add(street);
  const bj = await loader.loadAsync('kblocks/building-j.glb');
  const root = bj.scene;
  const bb0 = new T.Box3().setFromObject(root); const s0 = new T.Vector3(); bb0.getSize(s0);
  const k = 18 / s0.y; root.scale.setScalar(k);
  const bb = new T.Box3().setFromObject(root); const sz = new T.Vector3(); bb.getSize(sz);
  root.position.set(CX - (bb.min.x + bb.max.x) / 2, GROUND - bb.min.y, FRONT - bb.min.z);
  root.updateMatrixWorld(true); street.add(root);
  const JW = sz.x, JC = CX, ENTRY_W = 2.4;
  const UW = (JW - ENTRY_W) / 3;
  const x0 = JC - JW / 2;
  const slot = (i) => { const s = x0 + (i === 0 ? 0 : UW * i + ENTRY_W); return [s, s + UW]; };
  const plasterTex = cvs(256, 256, (g, w, h) => { g.fillStyle = '#a8906b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1200; i++) { g.fillStyle = 'rgba(' + (Math.random() > 0.5 ? '255,250,240,' : '90,75,55,') + (0.02 + Math.random() * 0.05) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 7, 2 + Math.random() * 7); } });
  const wallMatS = M({ map: plasterTex, roughness: 0.92 });
  const darkM = M({ color: 0x1d1d1d, roughness: 0.7 });
  const mullM = M({ color: 0x8f8a7e, roughness: 0.5, metalness: 0.35 });
  const glassM = M({ color: 0xbcd2dc, roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.3 });
  const sbox = (w, h, d, mat, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; street.add(m); return m; };
  const SHOPS = [['مخبز الإسكندرية', '#8d2a1f', '#f4e3c1'], ['صيدلية النور', '#123c52', '#e8f1f4'], ['بقالة البحر', '#2f4a2a', '#eee8d5']];
  SHOPS.forEach((s, i) => {
    const [a, b2] = slot(i), cx2 = (a + b2) / 2, openW = UW - 0.9;
    sbox(0.42, 4.3, 0.4, wallMatS, a, GROUND + 2.15, FRONT - 0.45);
    sbox(0.42, 4.3, 0.4, wallMatS, b2, GROUND + 2.15, FRONT - 0.45);
    sbox(openW, 0.42, 0.4, wallMatS, cx2, GROUND + 2.5, FRONT - 0.45);
    const back = new T.Mesh(new T.PlaneGeometry(openW + 0.4, 2.4), new T.MeshStandardMaterial({ color: 0xe6d3b0, roughness: 1, emissive: 0xffe6b8, emissiveIntensity: 0.35 }));
    back.position.set(cx2, GROUND + 1.2, FRONT + 1.6); back.rotation.y = Math.PI; street.add(back);
    const gl = new T.Mesh(new T.PlaneGeometry(openW, 2.3), glassM);
    gl.position.set(cx2, GROUND + 1.2, FRONT - 0.22); gl.rotation.y = Math.PI; street.add(gl);
    for (let m2 = 0; m2 <= 3; m2++) sbox(0.12, 2.34, 0.1, mullM, cx2 - openW / 2 + (openW / 3) * m2, GROUND + 1.2, FRONT - 0.3);
    const signTex = cvs(512, 96, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, s[1]); gr.addColorStop(1, 'rgba(0,0,0,0.3)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillText(s[0], w / 2 + 3, h / 2 + 6); g.fillStyle = s[2]; g.fillText(s[0], w / 2, h / 2 + 2); });
    const sb = sbox(openW + 0.2, 0.72, 0.16, darkM, cx2, GROUND + 3.1, FRONT - 0.62);
    const face = new T.Mesh(new T.PlaneGeometry(openW, 0.62), new T.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.5, roughness: 0.8 }));
    face.position.set(cx2, GROUND + 3.1, FRONT - 0.71); face.rotation.y = Math.PI; street.add(face);
  });
  // ---- مدخل سكني بين محلين ----
  const ecx = x0 + UW + ENTRY_W / 2;
  const stoneM = M({ color: 0x9c9488, roughness: 0.9 });
  sbox(0.34, 3.0, 0.5, wallMatS, ecx - ENTRY_W / 2 + 0.17, GROUND + 1.5, FRONT - 0.5);
  sbox(0.34, 3.0, 0.5, wallMatS, ecx + ENTRY_W / 2 - 0.17, GROUND + 1.5, FRONT - 0.5);
  sbox(ENTRY_W, 0.5, 0.5, wallMatS, ecx, GROUND + 2.85, FRONT - 0.5);
  sbox(ENTRY_W - 0.6, 2.5, 0.06, darkM, ecx, GROUND + 1.3, FRONT + 0.1);
  sbox(ENTRY_W - 0.5, 0.12, 0.7, stoneM, ecx, GROUND + 0.06, FRONT - 0.3);
  const doorM = M({ color: 0x5a3a22, roughness: 0.6, metalness: 0.15 });
  const streetDoor = new T.Group(); streetDoor.position.set(ecx - 0.58, GROUND, FRONT - 0.34); street.add(streetDoor);
  const leaf = new T.Mesh(new T.BoxGeometry(1.14, 2.34, 0.07), doorM); leaf.position.set(0.57, 1.17, 0); streetDoor.add(leaf);
  const plate = new T.Mesh(new T.BoxGeometry(0.22, 0.28, 0.03), M({ color: 0xc9b26a, metalness: 0.6, roughness: 0.4 })); plate.position.set(0.9, 1.9, -0.06); streetDoor.add(plate);
  // ---- مدخل العمارة مضاء: لمبة فوق الباب، بركة نور على الأرض، ولوحة رقم مضيئة ----
  const glowTex = cvs(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,226,176,1)');
    gr.addColorStop(0.45, 'rgba(255,190,120,0.45)');
    gr.addColorStop(1, 'rgba(255,170,90,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const glowMat = new T.MeshBasicMaterial({ map: glowTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
  const lampGlowMat = new T.MeshBasicMaterial({ color: 0xffe6bc });
  const hood = new T.Mesh(new T.BoxGeometry(0.52, 0.11, 0.36), M({ color: 0x26262a, roughness: 0.55, metalness: 0.45 }));
  hood.position.set(ecx, GROUND + 2.64, FRONT - 0.60); street.add(hood);
  const bulb = new T.Mesh(new T.BoxGeometry(0.36, 0.06, 0.22), lampGlowMat);
  bulb.position.set(ecx, GROUND + 2.57, FRONT - 0.60); street.add(bulb);
  const halo = new T.Mesh(new T.PlaneGeometry(2.8, 2.8), glowMat);
  halo.position.set(ecx, GROUND + 2.35, FRONT - 0.70); halo.rotation.y = Math.PI; street.add(halo);
  const pool = new T.Mesh(new T.PlaneGeometry(4.0, 4.0), glowMat);
  pool.rotation.x = -Math.PI / 2; pool.position.set(ecx, GROUND + 0.03, FRONT - 1.0); street.add(pool);
  const numTex = cvs(128, 128, (g, w, h) => {
    g.fillStyle = '#0c0e12'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8c877'; g.lineWidth = 7; g.strokeRect(7, 7, w - 14, h - 14);
    g.fillStyle = '#ffe9b0'; g.font = 'bold 72px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('٣', w / 2, h / 2 + 4);
  });
  const numPlate = new T.Mesh(new T.PlaneGeometry(0.36, 0.36), new T.MeshBasicMaterial({ map: numTex }));
  numPlate.position.set(ecx + 1.02, GROUND + 1.9, FRONT - 0.73); numPlate.rotation.y = Math.PI; street.add(numPlate);
  const entSign = cvs(256, 64, (g, w, h) => {
    g.fillStyle = '#12303a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffe9b0'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('مدخل العمارة', w / 2, h / 2 + 2);
  });
  const entSignMesh = new T.Mesh(new T.PlaneGeometry(1.5, 0.36), new T.MeshBasicMaterial({ map: entSign }));
  entSignMesh.position.set(ecx, GROUND + 2.98, FRONT - 0.73); entSignMesh.rotation.y = Math.PI; street.add(entSignMesh);

  // ================= الداخل =================
  const intGrp = new T.Group(); intGrp.name = 'interiorKit'; scene.add(intGrp);
  const fx = new T.Group(); fx.name = 'interiorFx'; scene.add(fx);
  const st = [];
  const bx = (w, h, d, mat, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; intGrp.add(m); st.push(m); return m; };
  const TL = new T.TextureLoader();
  const TEX = await (await fetch('flat/tex2/index.json')).json();
  const tload = (rel, srgb) => { const t = TL.load('flat/tex2/' + rel); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const surf = (id, tile, color, extra) => {
    const e = TEX[id] || {};
    const m = new T.MeshStandardMaterial(Object.assign({ color: color === undefined ? 0xffffff : color }, extra || {}));
    if (e.diff) m.map = tload(e.diff, true);
    if (e.nor) m.normalMap = tload(e.nor, false);
    if (e.rough) m.roughnessMap = tload(e.rough, false);
    m.userData.tile = e.tile || tile || 1;
    return m;
  };
  const wallC = surf('beige_wall_001', 3.0, 0xf7f0e3, { side: T.DoubleSide });
  const ceilM = M({ color: 0xf6f1e7, roughness: 1, side: T.DoubleSide });
  const parquet = surf('herringbone_parquet', 3.4, 0xffffff);
  const ceramic = surf('Tiles141', 2.0, 0xf8f4ed);
  const skirtM = M({ color: 0x8b8378, roughness: 0.8 });
  const alum = M({ color: 0xf2f2ee, roughness: 0.4, metalness: 0.25 });
  const winGlass = M({ color: 0xcfe4ee, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.18 });

  // ---- الردهة والسلّم ----
  const LX1 = ecx - 1.1, LX2 = ecx + 1.1;
  bx(LX2 - LX1, 0.06, 1.9, ceramic, ecx, 0.33, 21.1);
  bx(0.12, 2.7, 1.9, wallC, LX1, 1.67, 21.1);
  bx(0.12, 2.7, 1.9, wallC, LX2, 1.67, 21.1);
  bx(LX2 - LX1, 0.12, 1.9, ceilM, ecx, 3.0, 21.1);
  // صناديق بريد
  bx(0.1, 0.6, 0.5, M({ color: 0x7d8288, metalness: 0.4, roughness: 0.5 }), LX1 + 0.1, 1.55, 21.2);
  const RISE = 0.177, RUN = 0.267, SX1 = ecx - 0.6, SX2 = ecx + 0.6, SZ0 = 22.0, STEPS = 24;
  for (let i = 0; i < STEPS; i++) {
    const hh = RISE * (i + 1);
    bx(SX2 - SX1, hh, RUN, ceramic, ecx, 0.32 + hh / 2, SZ0 + RUN * (i + 0.5));
  }
  const SZEND = SZ0 + RUN * STEPS;
  bx(0.12, 7.1, SZEND + 2.0 - 21.9, wallC, SX1 - 0.12, 0.32 + 3.55, (21.9 + SZEND + 2.0) / 2);
  bx(0.12, 7.1, 27.1 - 21.9, wallC, SX2 + 0.12, 0.32 + 3.55, (21.9 + 27.1) / 2);
  bx(0.12, 7.1, SZEND + 2.0 - 28.5, wallC, SX2 + 0.12, 0.32 + 3.55, (28.5 + SZEND + 2.0) / 2);
  bx(0.12, 0.72, 1.4, wallC, SX2 + 0.12, 7.06, 27.8);
  bx(SX2 - SX1 + 0.4, 0.12, SZEND + 2.0 - 21.9, ceilM, ecx, 7.46, (21.9 + SZEND + 2.0) / 2);
  // قفل بيت السلّم من قدام (فوق سقف الردهة) ومن ورا (ورا البسطة)
  bx(SX2 - SX1 + 0.4, 4.5, 0.12, wallC, ecx, 5.25, 21.96);
  bx(SX2 - SX1 + 0.4, 7.2, 0.12, wallC, ecx, 3.92, 30.34);
  // سد الفراغ بين سقف الردهة وأول درجة
  bx(SX2 - SX1 + 0.4, 0.12, 0.9, ceilM, ecx, 3.0, 21.5);
  // درابزين
  const RAILZ0 = 22.3, RAILZ1 = 27.4, RAILRUN = RAILZ1 - RAILZ0, RAILRISE = RAILRUN / RUN * RISE;
  const rail = new T.Mesh(new T.BoxGeometry(0.05, 0.05, Math.hypot(RAILRUN, RAILRISE)), M({ color: 0x4a4a4a, metalness: 0.6, roughness: 0.4 }));
  rail.position.set(SX2 - 0.06, 0.32 + RAILRISE / 2 + 0.95, (RAILZ0 + RAILZ1) / 2);
  rail.rotation.x = -Math.atan2(RISE, RUN); fx.add(rail);
  // بسطة
  bx(SX2 - SX1 + 0.4, 0.12, 1.7, ceramic, ecx, 4.50, SZEND + 0.85);

  // ---- الشقة: أرضية على 4.56 (شرق السلّم) ----
  const FY = 4.56, WT = 7.14, FX1 = -70.3, FX2 = -61.0, FZ1 = 20.6, FZ2 = 28.4;
  const fbox = (x1, x2, z1, z2, mat) => bx(x2 - x1, 0.06, z2 - z1, mat, (x1 + x2) / 2, FY - 0.03, (z1 + z2) / 2);
  fbox(FX1, FX2, FZ1, 25.2, parquet);
  fbox(FX1, -68.6, 25.2, FZ2, parquet);
  fbox(-68.6, FX2, 25.2, FZ2, ceramic);
  bx(FX2 - FX1, 0.12, FZ2 - FZ1, ceilM, (FX1 + FX2) / 2, WT + 0.06, (FZ1 + FZ2) / 2);
  const wallZ = (x1, x2, z, ops) => {
    let cur = x1;
    (ops || []).slice().sort((p, q) => p[0] - q[0]).forEach(([o1, o2, yb, yt]) => {
      if (o1 > cur) bx(o1 - cur, WT - FY, 0.14, wallC, (cur + o1) / 2, (FY + WT) / 2, z);
      bx(o2 - o1, yb - FY, 0.14, wallC, (o1 + o2) / 2, (FY + yb) / 2, z);
      bx(o2 - o1, WT - yt, 0.14, wallC, (o1 + o2) / 2, (yt + WT) / 2, z);
      cur = o2;
    });
    if (cur < x2) bx(x2 - cur, WT - FY, 0.14, wallC, (cur + x2) / 2, (FY + WT) / 2, z);
  };
  const wallX = (z1, z2, x, ops) => {
    let cur = z1;
    (ops || []).slice().sort((p, q) => p[0] - q[0]).forEach(([o1, o2, yb, yt]) => {
      if (o1 > cur) bx(0.14, WT - FY, o1 - cur, wallC, x, (FY + WT) / 2, (cur + o1) / 2);
      bx(0.14, yb - FY, o2 - o1, wallC, x, (FY + yb) / 2, (o1 + o2) / 2);
      bx(0.14, WT - yt, o2 - o1, wallC, x, (yt + WT) / 2, (o1 + o2) / 2);
      cur = o2;
    });
    if (cur < z2) bx(0.14, WT - FY, z2 - cur, wallC, x, (FY + WT) / 2, (cur + z2) / 2);
  };
  const WINF = [[-68.4, -66.9, 5.50, 6.90], [-65.4, -63.9, 5.50, 6.90]];
  const WINB = [[-67.4, -66.2, 5.60, 6.60], [-64.6, -63.4, 5.70, 6.50]];
  wallZ(FX1, FX2, FZ1, WINF);
  wallZ(FX1, FX2, FZ2, WINB);
  wallX(FZ1, FZ2, FX1, [[27.15, 28.4, FY, 6.7]]);
  wallX(FZ1, FZ2, FX2, []);
  wallZ(FX1, FX2, 24.2, [[-67.6, -66.4, FY, 6.7]]);
  wallZ(-68.6, FX2, 25.2, [[-68.05, -67.2, FY, 6.7], [-65.0, -64.2, FY, 6.7], [-62.2, -61.6, FY, 6.7]]);
  wallX(25.2, FZ2, -68.6, []);
  wallX(25.2, FZ2, -65.2, []);
  wallX(25.2, FZ2, -62.6, []);
  const winSet = (list, z, inward) => list.forEach(([a2, b2, yb, yt]) => {
    const cx2 = (a2 + b2) / 2, w = b2 - a2, h = yt - yb, cy = (yb + yt) / 2;
    bx(w + 0.12, 0.1, 0.18, alum, cx2, yt + 0.05, z + inward * 0.02);
    bx(w + 0.12, 0.1, 0.18, alum, cx2, yb - 0.05, z + inward * 0.02);
    bx(0.1, h, 0.18, alum, a2 - 0.05, cy, z + inward * 0.02);
    bx(0.1, h, 0.18, alum, b2 + 0.05, cy, z + inward * 0.02);
    bx(0.07, h, 0.12, alum, cx2, cy, z + inward * 0.02);
    const gl = new T.Mesh(new T.PlaneGeometry(w, h), winGlass); gl.position.set(cx2, cy, z + inward * 0.01); gl.rotation.y = inward > 0 ? 0 : Math.PI; fx.add(gl);
    bx(w + 0.3, 0.08, 0.26, alum, cx2, yb - 0.12, z + inward * 0.06);
  });
  winSet(WINF, FZ1, 1);
  winSet(WINB, FZ2, -1);
  const sk = (x1, x2, z) => bx(x2 - x1, 0.1, 0.03, skirtM, (x1 + x2) / 2, FY + 0.05, z);
  sk(FX1 + 0.05, FX2 - 0.05, FZ1 + 0.09); sk(FX1 + 0.05, FX2 - 0.05, FZ2 - 0.09);
  // باب الشقة على البسطة
  const dFrame = M({ color: 0xe8e4da, roughness: 0.7 });
  bx(0.2, 2.2, 0.1, dFrame, FX1 + 0.05, FY + 1.1, 27.1);
  bx(0.2, 2.2, 0.1, dFrame, FX1 + 0.05, FY + 1.1, 28.45);
  bx(0.2, 0.1, 1.4, dFrame, FX1 + 0.05, FY + 2.18, 27.8);
  const flatDoor = new T.Group(); flatDoor.position.set(FX1 - 0.02, FY, 27.15); fx.add(flatDoor);
  const fdl = new T.Mesh(new T.BoxGeometry(0.06, 2.12, 1.24), doorM); fdl.position.set(0, 1.06, 0.62); flatDoor.add(fdl);
  // ---- إضاءة ----
  const amb = new T.AmbientLight(0xffe3c0, 0.95); fx.add(amb);
  const amb2 = new T.AmbientLight(0xfff6e8, 0.35); fx.add(amb2);
  [wallC, ceilM, parquet, ceramic, skirtM].forEach(m => { m.envMapIntensity = 0.28; });
  [[-64.0, 22.4, 22], [-69.4, 26.8, 10], [-66.9, 26.9, 9], [-63.9, 26.9, 8], [-61.8, 26.9, 7]].forEach(([x, z, i2]) => {
    const L = new T.PointLight(0xffd9a8, i2, 9, 2); L.position.set(x, FY + 2.02, z); fx.add(L);
    const d = new T.Mesh(new T.CircleGeometry(0.2, 16), new T.MeshBasicMaterial({ color: 0xfff2d0 }));
    d.rotation.x = Math.PI / 2; d.position.set(x, FY + 2.26, z); fx.add(d);
  });
  // ضوء دافي عند الشباك يعمل كأنه نور نهار داخل
  const winL = new T.PointLight(0xfff0d4, 16, 7, 2); winL.position.set(-65.6, FY + 1.7, 21.3); fx.add(winL);
  // ---- أثاث أساسي ----
  const sofa = await loader.loadAsync('flat/polyhaven-furniture/Sofa_01/Sofa_01_1k.gltf');
  const arm = await loader.loadAsync('flat/polyhaven-furniture/ArmChair_01/ArmChair_01_1k.gltf');
  const ctab = await loader.loadAsync('flat/polyhaven-furniture/CoffeeTable_01/CoffeeTable_01_1k.gltf');
  const shelf = await loader.loadAsync('flat/polyhaven-furniture/Shelf_01/Shelf_01_1k.gltf');
  const bed = await loader.loadAsync('flat/kenney-furniture/bedDouble.glb');
  const tub = await loader.loadAsync('flat/kenney-furniture/bathtub.glb');
  const kc = await loader.loadAsync('flat/kenney-furniture/kitchenCabinet.glb');
  const tv = await loader.loadAsync('flat/kenney-furniture/cabinetTelevision.glb');
  const put = (g, x, z, rotY, th, tl) => {
    const o = g.scene.clone(true);
    const b1 = new T.Box3().setFromObject(o); const s1 = new T.Vector3(); b1.getSize(s1);
    let kk = 1; if (th && s1.y > 0.001) kk = th / s1.y; if (tl && s1.x > 0.001) kk = tl / s1.x;
    o.scale.setScalar(kk);
    const b2 = new T.Box3().setFromObject(o);
    o.position.set(x - (b2.min.x + b2.max.x) / 2, FY - b2.min.y, z - (b2.min.z + b2.max.z) / 2);
    o.rotation.y = rotY; o.updateMatrixWorld(true);
    o.userData.kitFurn = true;
    o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; st.push(m); } });
    intGrp.add(o);
  };
  put(sofa, -69.5, 22.2, -Math.PI / 2, 0.82);
  put(arm, -64.2, 23.5, Math.PI, 1.0);
  put(ctab, -66.6, 22.4, 0, 0.42);
  put(shelf, -61.6, 22.2, -Math.PI / 2, 2.05);
  put(tv, -61.5, 21.3, -Math.PI / 2, 0.5, 1.6);
  put(bed, -67.0, 27.0, 0, 0.55, 2.0);
  put(tub, -61.8, 27.6, 0, 0.55, 1.7);
  for (let i = 0; i < 4; i++) put(kc, -65.0 + i * 0.62, 27.9, 0, 0.9, 0.62);
  // ---- دمج الداخل ----
  intGrp.updateMatrixWorld(true);
  st.forEach(o => {
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const tile = m.userData && m.userData.tile; if (!tile) return;
    const pr = o.geometry.parameters; const uv = o.geometry.attributes.uv;
    if (!pr || !uv) return;
    const dims = [pr.width, pr.height, pr.depth];
    const thin = dims.indexOf(Math.min.apply(null, dims));
    const u = thin === 0 ? pr.depth : pr.width;
    const v = thin === 1 ? pr.depth : pr.height;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u / tile, uv.getY(i) * v / tile);
    uv.needsUpdate = true;
  });
  const byMat = new Map();
  st.forEach(o => {
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!byMat.has(m.uuid)) byMat.set(m.uuid, { m, list: [] });
    let g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    for (const kk of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(kk)) g.deleteAttribute(kk);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) { const n = g.attributes.position.count; g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); }
    byMat.get(m.uuid).list.push(g);
  });
  const merged = new T.Group(); merged.name = 'interiorMerged';
  let nm = 0, failed = 0;
  byMat.forEach(({ m, list }) => {
    let g = null;
    try { g = list.length > 1 ? mergeGeometries(list, false) : list[0]; } catch (e) { g = null; }
    if (!g) { failed++; return; }
    const mesh = new T.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = true; merged.add(mesh); nm++;
  });
  // إخفاء الأصل واستبدال المدمج (الأثاث يبقى كما هو)
  intGrp.visible = false;
  scene.add(merged);
  if (window.__addBlk) window.__addBlk(merged.children);

  // ===== دمج أرضيات السلّم والشقة كأسطح للمشي =====
  const walkMats = [parquet, ceramic];
  const walkList = [];
  st.forEach(o => { if (walkMats.includes(Array.isArray(o.material) ? o.material[0] : o.material)) {
    let g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    for (const kk of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(kk)) g.deleteAttribute(kk);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) { const n = g.attributes.position.count; g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); }
    walkList.push(g);
  } });
  const walkGrp = new T.Group(); walkGrp.name = 'flatWalk';
  try { const wg = mergeGeometries(walkList, false); if (wg) { const wm = new T.Mesh(wg, parquet); wm.visible = false; walkGrp.add(wm); scene.add(walkGrp); } } catch (e) {}
  (window.__walkables = window.__walkables || []).push(...walkGrp.children);

  // ===== فتحة المدخل في الحواجز =====
  const CO = window.__COLLIDERS || [];
  const ex1 = ecx - 1.35, ex2 = ecx + 1.35;
  for (let i = CO.length - 1; i >= 0; i--) {
    const c = CO[i];
    if (c.hw === undefined) continue;
    const minx = c.x - c.hw, maxx = c.x + c.hw, minz = c.z - c.hd, maxz = c.z + c.hd;
    if (maxx <= ex1 || minx >= ex2 || maxz < 19.0 || minz > 23.0) continue;
    CO.splice(i, 1);
    if (minx < ex1 - 0.01) CO.push({ x: (minx + ex1) / 2, z: c.z, hw: (ex1 - minx) / 2, hd: c.hd });
    if (maxx > ex2 + 0.01) CO.push({ x: (ex2 + maxx) / 2, z: c.z, hw: (maxx - ex2) / 2, hd: c.hd });
  }
  // ===== المنطقة والأبواب =====
  window.__street = street; window.__int = intGrp; window.__fx = fx; window.__merged = merged;
  const inStair = (p) => p.x > -72.4 && p.x < -70.35 && p.z > 20.0 && p.z < 30.2;
  const inFlat = (p) => p.x > -72.7 && p.x < -60.8 && p.z > 20.4 && p.z < 33.8 && p.y > 4.2;
  let zoneState = null;
  window.__flatTick = (dt, p) => {
    const inside = inStair(p) || inFlat(p);
    if (inside !== zoneState) {
      zoneState = inside;
      window.__camMin = inside ? 0.78 : 0.25;
      window.__stairCam = false;
      street.visible = !inside;
      merged.visible = inside;
      gameObjs.forEach(o => { o.visible = !inside; });
    }
    window.__stairCam = inStair(p) && p.y < 4.45 && p.z > 21.6;
    window.__stairX = ecx;
    const nearDoor = Math.hypot(p.x - ecx, p.z - (FRONT - 0.34)) < 3.0;
    const nearFlat = Math.hypot(p.x - (FX1 - 0.4), p.z - 27.8) < 2.6 && p.y > 4.0;
    const want1 = nearDoor ? 1.45 : 0, want2 = nearFlat ? 2.75 : 0;
    streetDoor.rotation.y += (want1 - streetDoor.rotation.y) * Math.min(1, dt * 5);
    flatDoor.rotation.y += (want2 - flatDoor.rotation.y) * Math.min(1, dt * 5);
  };
  window.__noCollide = (p) => inStair(p) || inFlat(p);
  window.__zCap = (p) => ((p.x > -72.6 && p.x < -70.2) || (p.x > -70.5 && p.x < -60.4 && p.y > 4.2)) ? 34 : 18;
  window.__flatZone = (v) => { zoneState = v; window.__camMin = v ? 0.78 : 0.25; street.visible = !v; merged.visible = v; gameObjs.forEach(o => { o.visible = !v; }); };

  // ===== الشقة الحقيقية: flat-two-room.glb =====
  try {
    const fg = await loader.loadAsync('flat/models/flat-two-room.glb');
    const root = fg.scene;
    const SC = 0.90;
    root.scale.setScalar(SC);
    root.position.set(-65.65, FY - 0.06 * SC, 22.85);
    root.updateMatrixWorld(true);
    intGrp.children.forEach(o => { if (o.userData && o.userData.kitFurn) o.visible = false; });
    const wood = surf('dark_wooden_planks', 0.9, 0xffffff);
    const cloth = surf('caban', 0.27, 0xffffff);
    const cloth2 = surf('floral_jacquard', 0.32, 0xffffff);
    const byName = { oak: wood, walnut: wood, carcass: wood, linen: cloth, fabricGrey: cloth, fabricBlue: cloth2, mustard: cloth2, sage: cloth, clay: cloth };
    const cache = new Map();
    const pick = (pm, nm) => {
      const low = (nm || '').toLowerCase();
      if (low.indexOf('floor') >= 0) return parquet;
      if (low.indexOf('wall') >= 0) return wallC;
      const base = byName[pm.name];
      if (!base) return pm;
      const key = pm.name + '|' + pm.color.getHexString();
      if (!cache.has(key)) { const c = base.clone(); c.color = pm.color.clone(); cache.set(key, c); }
      return cache.get(key);
    };
    const byKey = new Map();
    const REPL = ['double-bed-upholstered', 'wardrobe-2-door', 'sofa-three-seat', 'armchair-lounge', 'dining-table-6seat', 'dining-chair-timber', 'dining-chair-upholstered', 'dining-bench', 'chest-of-drawers-6', 'tallboy-5-drawer', 'dressing-table', 'dressing-mirror-round', 'bookcase-5-shelf'];
    const replaced = (o) => { let q = o; while (q) { const nm = q.name || ''; if (REPL.some(r => nm.indexOf(r) === 0)) return true; q = q.parent; } return false; };
    root.traverse(o => {
      if (!o.isMesh) return;
      if (replaced(o)) return;
      const pm = Array.isArray(o.material) ? o.material[0] : o.material;
      const mat = pick(pm, o.name);
      const key = mat.uuid;
      if (!byKey.has(key)) byKey.set(key, { m: mat, list: [] });
      let g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
      if (g.index) g = g.toNonIndexed();
      for (const k of Object.keys(g.attributes)) if (['position', 'normal', 'uv'].indexOf(k) < 0) g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      // uv إسقاط من الإحداثيات العالمية (الموديل الأصلي مالوش uv)
      {
        const pos = g.attributes.position, nor = g.attributes.normal;
        const cnt = pos.count; const uvArr = new Float32Array(cnt * 2);
        const tl = (mat.userData && mat.userData.tile) || 2.0;
        for (let i = 0; i < cnt; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          let nx = 0, ny = 1, nz = 0;
          if (nor) { nx = nor.getX(i); ny = nor.getY(i); nz = nor.getZ(i); }
          let u, v;
          if (Math.abs(ny) >= Math.abs(nx) && Math.abs(ny) >= Math.abs(nz)) { u = x; v = z; }
          else if (Math.abs(nx) >= Math.abs(nz)) { u = z; v = y; }
          else { u = x; v = y; }
          uvArr[i * 2] = u / tl; uvArr[i * 2 + 1] = v / tl;
        }
        g.setAttribute('uv', new T.BufferAttribute(uvArr, 2));
      }
      byKey.get(key).list.push(g);
    });
    const grp = new T.Group(); grp.name = 'realFlat';
    let ok = 0, bad = 0;
    byKey.forEach(({ m, list }) => {
      let g = null;
      try { g = list.length > 1 ? mergeGeometries(list, false) : list[0]; } catch (e) { g = null; }
      if (!g) { bad++; return; }
      if (m && 'envMapIntensity' in m) m.envMapIntensity = 0.3;
      const me = new T.Mesh(g, m); me.castShadow = true; me.receiveShadow = true; grp.add(me); ok++;
    });
    scene.add(grp);
    if (window.__addBlk) window.__addBlk(grp.children);
    window.__realFlat = grp;
    // ===== الأثاث الحقيقي المعتمد =====
    const pcs = [
      ['sofa', 0.86, -66.3, 22.6, Math.PI / 2],
      ['bed', 1.05, -69.1, 27.2, Math.PI],
      ['wardrobe', 2.05, -69.9, 25.9, Math.PI / 2],
      ['dining', 0.76, -62.6, 27.4, 0],
      ['tv', 0.62, -60.95, 22.6, -Math.PI / 2, FY + 0.72],
      ['coffee', 0.42, -64.6, 22.6, Math.PI / 2],
      ['nightstand', 0.56, -70.0, 27.9, Math.PI / 2],
      ['bedlamp', 0.48, -70.0, 27.9, 0, FY + 0.56],
      ['floorlamp', 1.65, -69.5, 20.95, 0],
      ['fridge', 1.85, -62.95, 28.05, Math.PI],
      ['stove', 0.88, -64.0, 28.05, Math.PI],
      ['painting', 0.62, -64.2, 24.62, Math.PI, 'wall'],
      ['poster', 0.72, -62.2, 24.62, Math.PI, 'wall'],
      ['picframe', 0.30, -70.0, 27.75, 0, FY + 0.56]
    ];
    for (const [id, th, x, z, rot, yArg] of pcs) {
      try {
        const gg = await loader.loadAsync('flat/models/' + id + '.glb');
        const o = gg.scene;
        o.rotation.y = rot;
        o.updateMatrixWorld(true);
        const b1 = new T.Box3().setFromObject(o); const s1 = new T.Vector3(); b1.getSize(s1);
        const k = th / Math.max(0.001, s1.y);
        o.scale.setScalar(k);
        const b2 = new T.Box3().setFromObject(o);
        const yBase = (yArg === 'wall') ? (FY + 1.5 - (b2.max.y - b2.min.y) / 2) : (typeof yArg === 'number' ? yArg : FY);
        o.position.set(x - (b2.min.x + b2.max.x) / 2, yBase - b2.min.y, z - (b2.min.z + b2.max.z) / 2);
        o.updateMatrixWorld(true);
        o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; if (m.material && 'envMapIntensity' in m.material) m.material.envMapIntensity = 0.35; } });
        // صندوق تصادم لكل قطعة أثاث عشان مايعديش جواها
        if (id !== 'tv' && id !== 'painting' && id !== 'poster' && id !== 'picframe') {
          const bb = new T.Box3().setFromObject(o);
          (window.__COLLIDERS = window.__COLLIDERS || []).push({
            x: (bb.min.x + bb.max.x) / 2, z: (bb.min.z + bb.max.z) / 2,
            hw: Math.max(0.12, (bb.max.x - bb.min.x) / 2), hd: Math.max(0.12, (bb.max.z - bb.min.z) / 2)
          });
        }
        scene.add(o);
        if (window.__addBlk) window.__addBlk(o.children);
        console.log('MINT', id, JSON.stringify([+s1.x.toFixed(2), +s1.y.toFixed(2), +s1.z.toFixed(2)]));
      } catch (e) { console.warn('MINT fail', id, e && e.message); }
    }

    console.log('REALFLAT meshes', ok, 'failed', bad);
  } catch (e) { console.warn('REALFLAT failed', e && e.message); }

  window.__flatReady = true;
})();
