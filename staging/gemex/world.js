import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const canvas = document.getElementById('c');
const msEl = document.getElementById('ms');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.62;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(58, 1, 0.08, 4000);

const sky = await new RGBELoader().loadAsync('/korniche/gemex/world/sky/sky.hdr');
sky.mapping = THREE.EquirectangularReflectionMapping;
scene.background = sky;
scene.environment = sky;
scene.fog = new THREE.Fog(0xc3d2d8, 140, 1100);

const sun = new THREE.DirectionalLight(0xfff2de, 3.1);
sun.position.set(-70, 95, 55);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0007;
const SC = sun.shadow.camera;
SC.left = -55; SC.right = 55; SC.top = 55; SC.bottom = -55; SC.near = 1; SC.far = 400;
SC.updateProjectionMatrix();
scene.add(sun);

const TL = new THREE.TextureLoader();
const [diff, nor, rough] = await Promise.all([
  TL.loadAsync('/korniche/gemex/world/tex/sand_diff_1k.jpg'),
  TL.loadAsync('/korniche/gemex/world/tex/sand_nor_1k.jpg'),
  TL.loadAsync('/korniche/gemex/world/tex/sand_rough_1k.jpg'),
]);
for (const t of [diff, nor, rough]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
diff.colorSpace = THREE.SRGBColorSpace;

const TILE = 3.6;
const SIZE = 760, SEG = 380;
const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
geo.rotateX(-Math.PI / 2);
const pos = geo.attributes.position;
const col = new Float32Array(pos.count * 3);
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), z = pos.getZ(i);
  const h = Math.sin(x * 0.020) * 0.55 + Math.cos(z * 0.017) * 0.45
          + Math.sin((x + z) * 0.0068) * 1.05 + Math.sin(x * 0.09 + z * 0.06) * 0.10;
  pos.setY(i, h);
  const v = 0.84 + 0.16 * Math.sin(x * 0.047) * Math.cos(z * 0.041);
  col[i * 3] = v; col[i * 3 + 1] = v * 0.985; col[i * 3 + 2] = v * 0.95;
}
geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
geo.computeVertexNormals();
const uv = geo.attributes.uv;
for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * SIZE / TILE, uv.getY(i) * SIZE / TILE);

const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
  map: diff, normalMap: nor, roughnessMap: rough, vertexColors: true,
  roughness: 1, metalness: 0, envMapIntensity: 0.55,
}));
ground.receiveShadow = true;
scene.add(ground);

const heightAt = (x, z) => Math.sin(x * 0.020) * 0.55 + Math.cos(z * 0.017) * 0.45
  + Math.sin((x + z) * 0.0068) * 1.05 + Math.sin(x * 0.09 + z * 0.06) * 0.10;

let yaw = 0.35, pitch = -0.04;
const EYE = 1.65;
const eye = new THREE.Vector3(0, heightAt(0, 0) + EYE, 0);

function applyCam() {
  cam.position.copy(eye);
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  cam.lookAt(eye.clone().add(dir));
}
let dragging = false, lx = 0, ly = 0;
canvas.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; });
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  yaw -= (e.clientX - lx) * 0.005;
  pitch = Math.max(-0.6, Math.min(0.5, pitch - (e.clientY - ly) * 0.004));
  lx = e.clientX; ly = e.clientY;
});
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointercancel', () => { dragging = false; });

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

let last = performance.now(), acc = 0, n = 0, prev = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!dragging) yaw += dt * 0.02;
  applyCam();
  renderer.render(scene, cam);
  acc += now - prev; prev = now; n++;
  if (n >= 20) { msEl.textContent = (acc / n).toFixed(0) + ' ms · ' + Math.round(1000 / (acc / n)) + ' fps'; acc = 0; n = 0; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__worldReady = true;
