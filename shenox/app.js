// SHENOX: 3D-конфигуратор здания из сэндвич-панелей. Демонстрация, цены условные.
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NB = ' ';
const rad = d => d * Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmt = n => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, NB);
const fmt1 = n => (Math.round(n * 10) / 10).toLocaleString('ru-RU', { minimumFractionDigits: n % 1 ? 1 : 0, maximumFractionDigits: 1 });
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ data */
const INS = {
  mw: { name: 'минеральная вата', short: 'минвата', lambda: 0.042, kg: t => 9.4 + t * 0.105, color: 0xcbb85c },
  pir: { name: 'PIR', short: 'PIR', lambda: 0.022, kg: t => 9.4 + t * 0.04, color: 0xead9a6 },
  pps: { name: 'пенополистирол', short: 'ППС', lambda: 0.038, kg: t => 9.4 + t * 0.018, color: 0xf2f2ec },
};
const PRICE = { // ₽ за м², стеновая панель; условные цены
  mw: { 60: 1980, 80: 2150, 100: 2310, 120: 2480, 150: 2740, 180: 3010, 200: 3190, 250: 3640, 300: 4090 },
  pir: { 60: 2590, 80: 2890, 100: 3190, 120: 3490, 150: 3940, 180: 4390, 200: 4690 },
  pps: { 60: 1690, 80: 1820, 100: 1950, 120: 2080, 150: 2280, 180: 2470, 200: 2600, 250: 2930, 300: 3260 },
};
const ROOF_ADD = { mw: 220, pir: 150, pps: 200 };
const DOBOR = 420; // ₽ за п. м
const RAL = {
  9003: ['#ecece7', 'сигнальный белый'], 9006: ['#a3a5a6', 'бело-алюминиевый'], 7004: ['#8f9296', 'сигнальный серый'],
  7024: ['#474a50', 'графитовый серый'], 5005: ['#0b4f8a', 'сигнальный синий'], 3003: ['#8d1d2c', 'рубиново-красный'],
  6005: ['#17402f', 'зелёный мох'], 1014: ['#dccb9d', 'слоновая кость'], 8017: ['#45302a', 'шоколадно-коричневый'],
};
const PROF = { trap: 'трапеция', wave: 'волна', micro: 'накатка', flat: 'гладкая', rib5: '5 рёбер', falz: 'фальцевая' };
const ROOFN = { gable: 'двускатная', mono: 'односкатная', flat: 'плоская' };
const GATE = { w: 4.0, h: 4.2 }, DOOR = { w: 1.0, h: 2.1 };

const P = { W: 24, L: 48, H: 7.2, roof: 'gable', wIns: 'mw', wT: 120, wM: 1190, wProf: 'trap', rIns: 'mw', rT: 150, rProf: 'rib5',
  wCol: 9003, rCol: 5005, tCol: 7024, gates: 2, doors: 1, win: true, frame: true, mont: false };
const KEYS = { w: 'W', l: 'L', h: 'H', r: 'roof', wi: 'wIns', wt: 'wT', wm: 'wM', wp: 'wProf', ri: 'rIns', rt: 'rT', rp: 'rProf', wc: 'wCol', rc: 'rCol', tc: 'tCol', g: 'gates', d: 'doors', win: 'win', fr: 'frame', mo: 'mont' };
function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  for (const [k, key] of Object.entries(KEYS)) {
    if (!q.has(k)) continue;
    const v = q.get(k), cur = P[key];
    if (typeof cur === 'boolean') P[key] = v === '1';
    else if (typeof cur === 'number') { const n = Number(v); if (isFinite(n)) P[key] = n; }
    else P[key] = v;
  }
  P.W = clamp(Math.round(P.W), 6, 36); P.L = clamp(Math.round(P.L), 12, 96); P.H = clamp(Math.round(P.H / 0.3) * 0.3, 3, 12);
  if (!ROOFN[P.roof]) P.roof = 'gable';
  if (!INS[P.wIns]) P.wIns = 'mw'; if (!INS[P.rIns]) P.rIns = 'mw';
  if (!PRICE[P.wIns][P.wT]) P.wT = 120; if (!PRICE[P.rIns][P.rT]) P.rT = 150;
  if (![1000, 1190].includes(P.wM)) P.wM = 1190;
  if (!['trap', 'wave', 'micro', 'flat'].includes(P.wProf)) P.wProf = 'trap';
  if (!['rib5', 'falz'].includes(P.rProf)) P.rProf = 'rib5';
  for (const k of ['wCol', 'rCol', 'tCol']) if (!RAL[P[k]]) P[k] = 9003;
  P.gates = clamp(Math.round(P.gates), 0, 3); P.doors = clamp(Math.round(P.doors), 0, 4);
}
let hashT = 0;
function writeHash() {
  clearTimeout(hashT);
  hashT = setTimeout(() => {
    const q = new URLSearchParams();
    for (const [k, key] of Object.entries(KEYS)) { const v = P[key]; q.set(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(Math.round(v * 10) / 10 === v || typeof v !== 'number' ? v : Math.round(v * 10) / 10)); }
    history.replaceState(null, '', '#' + q.toString());
  }, 250);
}

/* ------------------------------------------------------------ geometry maths */
function roofInfo() {
  const { W, H } = P;
  if (P.roof === 'gable') { const a = rad(12), rise = W / 2 * Math.tan(a); return { type: 'gable', a, rise, top: x => H + rise * (1 - Math.abs(x) / (W / 2)), slope: W / 2 / Math.cos(a), slopes: 2, hmax: H + rise }; }
  if (P.roof === 'mono') { const a = rad(6), rise = W * Math.tan(a); return { type: 'mono', a, rise, top: x => H + rise * (x + W / 2) / W, slope: W / Math.cos(a), slopes: 1, hmax: H + rise }; }
  return { type: 'flat', a: 0, rise: 0, par: 0.6, top: () => H + 0.6, slope: W, slopes: 1, hmax: H + 0.6 };
}
function layout() {
  const { W, L } = P, m = P.wM / 1000, R = roofInfo();
  let nEnd = Math.ceil(W / m - 1e-6); if (R.type === 'gable' && nEnd % 2) nEnd++;
  const nSide = Math.ceil(L / m - 1e-6);
  const nRoof = Math.ceil(L / 1.0 - 1e-6);
  const gates = Math.min(P.gates, Math.max(0, Math.floor((W - 1) / (GATE.w + 1))));
  const gh = Math.min(GATE.h, P.H - 0.5), gateOn = gh >= 2.4 ? gates : 0;
  const winOn = P.win && P.H >= 4.2;
  return { R, m, nEnd, nSide, nRoof, gates: gateOn, gh, winOn, winLen: Math.round(L * 0.7), winH: 1.0 };
}
function calc() {
  const { W, L, H } = P, Y = layout(), R = Y.R;
  const endArea = R.type === 'gable' ? W * H + W * R.rise / 2 : R.type === 'mono' ? W * H + W * R.rise / 2 : W * (H + R.par);
  const sideArea = R.type === 'mono' ? L * H + L * (H + R.rise) : R.type === 'flat' ? 2 * L * (H + R.par) : 2 * L * H;
  const openA = Y.gates * GATE.w * Y.gh + P.doors * DOOR.w * DOOR.h + (Y.winOn ? 2 * Y.winLen * Y.winH : 0);
  const wallA = Math.max(0, 2 * endArea + sideArea - openA);
  const ov = R.type === 'flat' ? 0 : 0.3;
  const roofLen = R.type === 'flat' ? W : R.slope + ov / Math.cos(R.a) * (R.type === 'mono' ? 2 : 1);
  const roofA = roofLen * (L + (R.type === 'flat' ? 0 : 0.5)) * R.slopes;
  const hSide = R.type === 'flat' ? H + R.par : H;
  const dobor = 4 * R.hmax + 2 * (W + L) + (R.type === 'gable' ? L + 2 * L + 4 * R.slope : R.type === 'mono' ? 2 * L + 2 * R.slope : 2 * (W + L))
    + Y.gates * (GATE.w + 2 * Y.gh) + P.doors * (DOOR.w + 2 * DOOR.h) + (Y.winOn ? 2 * (2 * Y.winLen + 2 * Y.winH) : 0);
  const pw = PRICE[P.wIns][P.wT], pr = PRICE[P.rIns][P.rT] + ROOF_ADD[P.rIns];
  const sWall = Math.round(wallA * pw / 100) * 100, sRoof = Math.round(roofA * pr / 100) * 100, sDob = Math.round(dobor * DOBOR / 100) * 100, total = sWall + sRoof + sDob;
  const kg = wallA * INS[P.wIns].kg(P.wT) + roofA * INS[P.rIns].kg(P.rT);
  const vol = (wallA * P.wT + roofA * P.rT) / 1000 * 1.15;
  const trucks = Math.max(1, Math.ceil(kg / 20000), Math.ceil(vol / 82));
  const cntWall = 2 * Y.nSide + 2 * Y.nEnd, cntRoof = Y.nRoof * R.slopes;
  const endMin = R.type === 'flat' ? H + R.par : H, endMax = R.hmax;
  const rows = [
    { n: `Стеновая панель, ${INS[P.wIns].short} ${P.wT} мм`, d: `${PROF[P.wProf]}, ширина ${P.wM} мм, RAL ${P.wCol} · боковые ${fmt1(hSide)}${R.type === 'mono' ? ' и ' + fmt1(H + R.rise) : ''} м, торцевые от ${fmt1(endMin)} до ${fmt1(endMax)} м`, q: `${cntWall} шт.`, a: wallA, s: sWall },
    { n: `Кровельная панель, ${INS[P.rIns].short} ${P.rT} мм`, d: `${PROF[P.rProf]}, ширина 1000 мм, RAL ${P.rCol} · длина ${fmt1(roofLen)} м, кровля ${ROOFN[P.roof]}`, q: `${cntRoof} шт.`, a: roofA, s: sRoof },
    { n: 'Доборные элементы', d: `нащельники, углы, конёк, отливы, обрамление проёмов · RAL ${P.tCol}`, q: `${fmt(dobor)} п. м`, a: null, s: sDob },
  ];
  if (Y.gates) rows.push({ n: 'Ворота секционные', d: `${fmt1(GATE.w)} × ${fmt1(Y.gh)} м, проём учтён в раскладке`, q: `${Y.gates} шт.`, a: null, s: null });
  if (P.frame) rows.push({ n: 'Металлокаркас здания', d: `пролёт ${W} м, шаг рам около 6 м, ${Math.round(L / 6) + 1} рам`, q: 'по проекту', a: null, s: null });
  if (P.mont) rows.push({ n: 'Монтаж панелей', d: 'бригада завода', q: `${fmt(wallA + roofA)} м²`, a: null, s: null });
  return { Y, R, wallA, roofA, dobor, total, kg, trucks, cnt: cntWall + cntRoof, rVal: P.wT / 1000 / INS[P.wIns].lambda, rows, pw, pr, floor: W * L };
}

/* ------------------------------------------------------------------ three */
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xdfe6ee, 200, 900);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
scene.environmentIntensity = 0.55;
const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 3000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.07; controls.enablePan = false;
controls.maxPolarAngle = rad(86); controls.minPolarAngle = rad(18); controls.autoRotate = !reduced; controls.autoRotateSpeed = 0.45;
controls.addEventListener('start', () => { controls.autoRotate = false; $('#tip').classList.add('off'); });

scene.add(new THREE.HemisphereLight(0xeaf2fb, 0xb9b3a8, 1.15));
const sun = new THREE.DirectionalLight(0xfff3e0, 2.7);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target);

const ground = new THREE.Mesh(new THREE.CircleGeometry(1400, 64), new THREE.MeshStandardMaterial({ color: 0xe1e6ec, roughness: 1, metalness: 0 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.21; ground.receiveShadow = true; scene.add(ground);
const grid = new THREE.GridHelper(1200, 200, 0x0e1b2c, 0x0e1b2c);
grid.material.transparent = true; grid.material.opacity = 0.07; grid.material.depthWrite = false; grid.position.y = -0.2; scene.add(grid);

/* profile textures: one panel across U */
const texCache = {};
function profile(kind, u) {
  const per = (n, f) => f((u * n) % 1);
  if (kind === 'trap') return per(5, p => p < 0.30 ? 0.22 : p < 0.38 ? 0.22 + 0.78 * (p - 0.30) / 0.08 : p < 0.62 ? 1 : p < 0.70 ? 1 - 0.78 * (p - 0.62) / 0.08 : 0.22);
  if (kind === 'wave') return 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 7);
  if (kind === 'micro') return 0.5 + 0.35 * Math.sin(u * Math.PI * 2 * 34);
  if (kind === 'rib5') return per(5, p => { const d = Math.abs(p - 0.5); return d < 0.07 ? 1 : d < 0.13 ? 1 - 0.8 * (d - 0.07) / 0.06 : 0.2; });
  if (kind === 'falz') { const d = Math.min(u, 1 - u); const m = Math.min(Math.abs(u - 0.34), Math.abs(u - 0.66)); return d < 0.035 ? 1 : d < 0.06 ? 1 - 0.7 * (d - 0.035) / 0.025 : m < 0.012 ? 0.5 : 0.3; }
  return 0.6;
}
function profTex(kind) {
  if (texCache[kind]) return texCache[kind];
  const w = 512, mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = 4; return c; };
  const cb = mk(), cm = mk(), xb = cb.getContext('2d'), xm = cm.getContext('2d');
  for (let i = 0; i < w; i++) {
    const u = (i + 0.5) / w, h = profile(kind, u), seam = Math.min(u, 1 - u) < 0.008;
    const b = Math.round(255 * (seam ? 0 : h)); xb.fillStyle = `rgb(${b},${b},${b})`; xb.fillRect(i, 0, 1, 4);
    const a = Math.round(255 * (seam ? 0.5 : 0.84 + 0.16 * h)); xm.fillStyle = `rgb(${a},${a},${a})`; xm.fillRect(i, 0, 1, 4);
  }
  const tb = new THREE.CanvasTexture(cb), tm = new THREE.CanvasTexture(cm);
  tm.colorSpace = THREE.SRGBColorSpace;
  for (const t of [tb, tm]) { t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.generateMipmaps = true; }
  return (texCache[kind] = { bump: tb, map: tm });
}

const col = n => new THREE.Color(RAL[n][0]);
const M = {
  wall: new THREE.MeshStandardMaterial({ metalness: 0.5, roughness: 0.46, bumpScale: 2.6 }),
  roof: new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.42, bumpScale: 3.2 }),
  inner: new THREE.MeshStandardMaterial({ color: 0xeeeeea, metalness: 0.35, roughness: 0.6 }),
  coreW: new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }),
  coreR: new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }),
  trim: new THREE.MeshStandardMaterial({ metalness: 0.5, roughness: 0.5 }),
  gate: new THREE.MeshStandardMaterial({ metalness: 0.45, roughness: 0.5 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x1c2f45, metalness: 0.95, roughness: 0.06, envMapIntensity: 2.2 }),
  frame: new THREE.MeshStandardMaterial({ color: 0x8b4634, metalness: 0.3, roughness: 0.7 }),
  slab: new THREE.MeshStandardMaterial({ color: 0xb7bcc3, roughness: 0.95, metalness: 0 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x1b222c, roughness: 0.8, metalness: 0.2 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf2f3f4, roughness: 0.6, metalness: 0.2 }),
  blue: new THREE.MeshStandardMaterial({ color: 0x1f489b, roughness: 0.45, metalness: 0.4 }),
  vest: new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.8 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xe8c9a8, roughness: 0.9 }),
  dimLine: new THREE.LineBasicMaterial({ color: 0xff5a1f }),
};
function gateTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 256);
  for (let i = 1; i < 6; i++) { x.fillStyle = 'rgba(0,0,0,.42)'; x.fillRect(0, i * 256 / 6 - 2, 64, 3); x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(0, i * 256 / 6 - 14, 64, 2); x.fillRect(0, i * 256 / 6 + 12, 64, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
M.gate.map = gateTex();
function applyMaterials(tweenMs = 0) {
  const tw = profTex(P.wProf), tr = profTex(P.rProf);
  M.wall.map = tw.map; M.wall.bumpMap = tw.bump; M.wall.needsUpdate = true;
  M.roof.map = tr.map; M.roof.bumpMap = tr.bump; M.roof.needsUpdate = true;
  M.coreW.color.set(INS[P.wIns].color); M.coreR.color.set(INS[P.rIns].color);
  const set = (mat, c) => { if (tweenMs && !reduced) { const a = mat.color.clone(); tween(tweenMs, t => mat.color.copy(a).lerp(c, t)); } else mat.color.copy(c); };
  set(M.wall, col(P.wCol)); set(M.roof, col(P.rCol)); set(M.trim, col(P.tCol)); set(M.gate, col(P.tCol).lerp(new THREE.Color(0xffffff), 0.12));
}

/* panel prism: x width, y from 0, z thickness, outside is +z; groups: 0 edges (core), 1 outside (skin), 2 inside */
function panelGeo(w, hL, hR, t) {
  const x0 = -w / 2, x1 = w / 2, z0 = -t / 2, z1 = t / 2;
  const pos = [], nor = [], uv = [], idx = []; const g = new THREE.BufferGeometry(); let v = 0;
  const quad = (a, b, c, d, n, uvs) => { for (const p of [a, b, c, d]) pos.push(...p); for (let i = 0; i < 4; i++) nor.push(...n); uv.push(...uvs); idx.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; };
  const st = idx.length;
  quad([x0, 0, z0], [x0, 0, z1], [x0, hL, z1], [x0, hL, z0], [-1, 0, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
  quad([x1, 0, z1], [x1, 0, z0], [x1, hR, z0], [x1, hR, z1], [1, 0, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
  quad([x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], [0, -1, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
  const tn = new THREE.Vector3(-(hR - hL), w, 0).normalize();
  quad([x0, hL, z1], [x1, hR, z1], [x1, hR, z0], [x0, hL, z0], [tn.x, tn.y, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
  g.addGroup(st, idx.length - st, 0); const s1 = idx.length;
  quad([x0, 0, z1], [x1, 0, z1], [x1, hR, z1], [x0, hL, z1], [0, 0, 1], [0, 0, 1, 0, 1, hR / 4, 0, hL / 4]);
  g.addGroup(s1, idx.length - s1, 1); const s2 = idx.length;
  quad([x1, 0, z0], [x0, 0, z0], [x0, hL, z0], [x1, hR, z0], [0, 0, -1], [0, 0, 1, 0, 1, hL / 4, 0, hR / 4]);
  g.addGroup(s2, idx.length - s2, 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

/* ------------------------------------------------------------- tiny tweens */
const tweens = [];
const ease = { out: t => 1 - Math.pow(1 - t, 3), inout: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, back: t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2) };
function tween(ms, fn, { delay = 0, e = ease.out, done } = {}) { const tw = { t0: performance.now() + delay, ms, fn, e, done }; tweens.push(tw); return tw; }
function runTweens(now) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i]; if (now < tw.t0) continue;
    const t = clamp((now - tw.t0) / tw.ms, 0, 1); tw.fn(tw.e(t), t);
    if (t >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
  }
}

/* ------------------------------------------------------------ the building */
let B = null; // { root, roofG, frontG, parts[], dims }
const geos = new Set();
function track(g) { geos.add(g); return g; }
function disposeBuilding() { if (!B) return; scene.remove(B.root); for (const g of geos) g.dispose(); geos.clear(); B = null; }
const box = (w, h, d, mat) => { const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat); m.castShadow = m.receiveShadow = true; return m; };

function build(mode = 'instant') {
  // drop running assembly tweens of the old building
  for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].asm) tweens.splice(i, 1);
  disposeBuilding();
  const { W, L, H } = P, Y = layout(), R = Y.R, tw = P.wT / 1000, tr = P.rT / 1000, m = Y.m;
  const root = new THREE.Group(), wallsG = new THREE.Group(), frontG = new THREE.Group(), roofG = new THREE.Group(), frameG = new THREE.Group(), extraG = new THREE.Group();
  const frontPivot = new THREE.Group(); frontPivot.position.z = L / 2; frontG.position.z = -L / 2; frontPivot.add(frontG);
  root.add(frameG, wallsG, frontPivot, roofG, extraG);
  const wallMats = [M.coreW, M.wall, M.inner], roofMats = [M.trim, M.roof, M.inner];
  const seq = { frame: [], wall: [], roof: [], extra: [] };
  const add = (grp, mesh, list) => { mesh.castShadow = mesh.receiveShadow = true; grp.add(mesh); list.push(mesh); return mesh; };

  const slab = box(W + 1.4, 0.2, L + 1.4, M.slab); slab.position.y = -0.1; slab.castShadow = false; root.add(slab);

  // frame: columns, rafters, purlins
  if (P.frame) {
    const nF = Math.max(2, Math.round(L / 6) + 1), xi = W / 2 - tw - 0.22;
    for (let i = 0; i < nF; i++) {
      const z = -L / 2 + 0.3 + (L - 0.6) * i / (nF - 1);
      for (const s of [-1, 1]) { const h = R.top(s * W / 2) - (R.type === 'flat' ? R.par + 0.25 : 0.25); const c = add(frameG, box(0.26, h, 0.26, M.frame), seq.frame); c.position.set(s * xi, h / 2, z); }
      if (R.type === 'gable') for (const s of [-1, 1]) { const len = xi / Math.cos(R.a); const r = add(frameG, box(len, 0.34, 0.2, M.frame), seq.frame); r.position.set(s * xi / 2, R.top(s * xi / 2) - 0.45, z); r.rotation.z = -s * R.a; }
      else { const len = 2 * xi / Math.cos(R.a); const r = add(frameG, box(len, 0.36, 0.2, M.frame), seq.frame); r.position.set(0, (R.type === 'mono' ? R.top(0) : H) - 0.45, z); r.rotation.z = R.a; }
    }
    const nP = Math.max(2, Math.round((R.type === 'gable' ? W / 2 : W) / 2.4));
    for (const s of (R.type === 'gable' ? [-1, 1] : [1])) for (let k = 1; k <= nP; k++) {
      const f = k / (nP + 1); let x, y;
      x = R.type === 'gable' ? s * xi * (1 - f) : -xi + 2 * xi * f; y = (R.type === 'flat' ? H : R.top(x)) - 0.2;
      const p = add(frameG, box(0.1, 0.16, L - 0.4, M.frame), seq.frame); p.position.set(x, y, 0);
    }
  }

  // walls: front (z+), right (x+), back (z-), left (x-) so the assembly runs around the perimeter
  const sideGeo = {};
  const wallPanel = (grp, w, hL, hR, x, z, ry, key) => {
    const g = key ? (sideGeo[key] || (sideGeo[key] = track(panelGeo(w, hL, hR, tw)))) : track(panelGeo(w, hL, hR, tw));
    const p = add(grp, new THREE.Mesh(g, wallMats), seq.wall); p.position.set(x, 0, z); p.rotation.y = ry; return p;
  };
  const we = W / Y.nEnd, ws = L / Y.nSide;
  for (let i = 0; i < Y.nEnd; i++) { const xc = -W / 2 + we * (i + 0.5); wallPanel(frontG, we, R.top(xc - we / 2), R.top(xc + we / 2), xc, L / 2 - tw / 2, 0); }
  for (let i = 0; i < Y.nSide; i++) { const zc = L / 2 - ws * (i + 0.5), h = R.top(W / 2); wallPanel(wallsG, ws, h, h, W / 2 - tw / 2, zc, Math.PI / 2, 'R'); }
  for (let i = 0; i < Y.nEnd; i++) { const xc = W / 2 - we * (i + 0.5); wallPanel(wallsG, we, R.top(xc + we / 2), R.top(xc - we / 2), xc, -L / 2 + tw / 2, Math.PI); }
  for (let i = 0; i < Y.nSide; i++) { const zc = -L / 2 + ws * (i + 0.5), h = R.top(-W / 2); wallPanel(wallsG, ws, h, h, -W / 2 + tw / 2, zc, -Math.PI / 2, 'L'); }

  // roof strips
  const ov = R.type === 'flat' ? 0 : 0.3, ovz = R.type === 'flat' ? -tw : 0.25, Lr = L + 2 * ovz, wr = Lr / Y.nRoof;
  const strip = (len, origin, X, Yv, Z, key) => {
    const g = sideGeo[key] || (sideGeo[key] = track(panelGeo(wr, len, len, tr)));
    for (let i = 0; i < Y.nRoof; i++) {
      const p = add(roofG, new THREE.Mesh(g, roofMats), seq.roof); const zc = Lr / 2 - wr * (i + 0.5);
      const mat = new THREE.Matrix4().makeBasis(X, Yv, Z); p.quaternion.setFromRotationMatrix(mat);
      p.position.copy(origin).addScaledVector(Z, tr / 2); p.position.z = zc; p.userData.i = i;
    }
  };
  if (R.type === 'gable') {
    const len = (W / 2 + ov) / Math.cos(R.a), c = Math.cos(R.a), s = Math.sin(R.a);
    strip(len, new THREE.Vector3(W / 2 + ov, H - ov * Math.tan(R.a), 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-c, s, 0), new THREE.Vector3(s, c, 0), 'r+');
    strip(len, new THREE.Vector3(-W / 2 - ov, H - ov * Math.tan(R.a), 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(c, s, 0), new THREE.Vector3(-s, c, 0), 'r-');
    for (const sg of [-1, 1]) { const cap = add(roofG, box(0.42, 0.03, Lr + 0.1, M.trim), seq.extra); cap.position.set(sg * 0.2 * c, H + R.rise + tr / c - 0.2 * s + 0.03, 0); cap.rotation.z = -sg * R.a; }
  } else if (R.type === 'mono') {
    const len = (W + 2 * ov) / Math.cos(R.a), c = Math.cos(R.a), s = Math.sin(R.a);
    strip(len, new THREE.Vector3(-W / 2 - ov, H - ov * Math.tan(R.a), 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(c, s, 0), new THREE.Vector3(-s, c, 0), 'r');
  } else {
    strip(W - 2 * tw, new THREE.Vector3(-W / 2 + tw, H + 0.08, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), 'r');
    for (const [w, d, x, z] of [[W + 0.1, tw + 0.1, 0, L / 2 - tw / 2], [W + 0.1, tw + 0.1, 0, -L / 2 + tw / 2], [tw + 0.1, L + 0.1, W / 2 - tw / 2, 0], [tw + 0.1, L + 0.1, -W / 2 + tw / 2, 0]]) {
      const cap = add(z > 0 ? frontG : wallsG, box(w, 0.06, d, M.trim), seq.extra); cap.position.set(x, H + R.par + 0.03, z);
    }
  }

  // trims: corners and base
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const h = R.top(sx * W / 2); const c = add(sz > 0 ? frontG : wallsG, box(0.16, h, 0.16, M.trim), seq.extra); c.position.set(sx * (W / 2 - 0.05), h / 2, sz * (L / 2 - 0.05)); }
  for (const [w, d, x, z, grp] of [[W + 0.06, 0.05, 0, L / 2 + 0.005, frontG], [W + 0.06, 0.05, 0, -L / 2 - 0.005, wallsG], [0.05, L + 0.06, W / 2 + 0.005, 0, wallsG], [0.05, L + 0.06, -W / 2 - 0.005, 0, wallsG]]) {
    const b = add(grp, box(w, 0.18, d, M.trim), seq.extra); b.position.set(x, 0.09, z);
  }

  // openings
  for (let k = 0; k < Y.gates; k++) {
    const x = -W / 2 + W * (k + 1) / (Y.gates + 1), g = add(frontG, box(GATE.w, Y.gh, 0.07, M.gate), seq.extra); g.position.set(x, Y.gh / 2, L / 2 + 0.04);
    for (const [w, h, dx, dy] of [[0.14, Y.gh + 0.14, -GATE.w / 2 - 0.07, Y.gh / 2 + 0.07], [0.14, Y.gh + 0.14, GATE.w / 2 + 0.07, Y.gh / 2 + 0.07], [GATE.w + 0.28, 0.14, 0, Y.gh + 0.07]]) { const f = add(frontG, box(w, h, 0.1, M.dark), seq.extra); f.position.set(x + dx, dy, L / 2 + 0.05); }
  }
  for (let k = 0; k < P.doors; k++) {
    const z = L / 2 - 2.5 - k * Math.max(4, (L - 5) / Math.max(1, P.doors)); if (z < -L / 2 + 1) break;
    const d = add(wallsG, box(0.06, DOOR.h, DOOR.w, M.gate), seq.extra); d.position.set(W / 2 + 0.035, DOOR.h / 2, z);
    const f = add(wallsG, box(0.08, DOOR.h + 0.1, DOOR.w + 0.2, M.dark), seq.extra); f.position.set(W / 2 + 0.02, DOOR.h / 2 + 0.05, z);
  }
  if (Y.winOn) for (const s of [-1, 1]) {
    const y = Math.min(H - 1.5, H * 0.62) + 0.5, len = Y.winLen;
    const gl = add(wallsG, box(0.05, Y.winH, len, M.glass), seq.extra); gl.position.set(s * (W / 2 + 0.03), y, 0);
    const nm = Math.round(len / 1.5);
    for (let i = 0; i <= nm; i++) { const mu = add(wallsG, box(0.07, Y.winH + 0.1, 0.07, M.dark), seq.extra); mu.position.set(s * (W / 2 + 0.035), y, -len / 2 + len * i / nm); }
    for (const dy of [-1, 1]) { const rail = add(wallsG, box(0.07, 0.07, len + 0.07, M.dark), seq.extra); rail.position.set(s * (W / 2 + 0.035), y + dy * (Y.winH / 2 + 0.03), 0); }
  }

  // a person for scale
  const man = new THREE.Group();
  const body = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.2, 0.95, 4, 10)), M.vest); body.position.y = 0.9; body.castShadow = true;
  const legs = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17, 0.15, 0.6, 10)), M.dark); legs.position.y = 0.3; legs.castShadow = true;
  const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 12, 10)), M.skin); head.position.y = 1.68; head.castShadow = true;
  man.add(body, legs, head); man.position.set(W / 2 + 1.3, 0, L / 2 - 4.4); extraG.add(man);

  // dimension lines
  const pts = [], seg = (a, b) => pts.push(...a, ...b), o = 2.4, y0 = 0.03;
  seg([-W / 2, y0, L / 2 + o], [W / 2, y0, L / 2 + o]); for (const sx of [-1, 1]) { seg([sx * W / 2, y0, L / 2 + 0.3], [sx * W / 2, y0, L / 2 + o + 0.6]); seg([sx * W / 2 - 0.35, y0, L / 2 + o - 0.35], [sx * W / 2 + 0.35, y0, L / 2 + o + 0.35]); }
  seg([W / 2 + o, y0, -L / 2], [W / 2 + o, y0, L / 2]); for (const sz of [-1, 1]) { seg([W / 2 + 0.3, y0, sz * L / 2], [W / 2 + o + 0.6, y0, sz * L / 2]); seg([W / 2 + o - 0.35, y0, sz * L / 2 - 0.35], [W / 2 + o + 0.35, y0, sz * L / 2 + 0.35]); }
  const hx = W / 2 + 0.9, hz = L / 2 + 0.9; seg([hx, 0, hz], [hx, H, hz]); for (const yy of [0, H]) seg([hx - 0.35, yy, hz - 0.35], [hx + 0.35, yy, hz + 0.35]);
  const dg = track(new THREE.BufferGeometry()); dg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const dims = new THREE.LineSegments(dg, M.dimLine); extraG.add(dims);

  scene.add(root);
  B = { root, roofG, frontG, frontPivot, wallsG, frameG, extraG, seq, R, Y, tags: [[0, 0, L / 2 + o, `${W}${NB}м`], [W / 2 + o, 0, 0, `${L}${NB}м`], [hx, H / 2, hz, `${fmt1(H)}${NB}м`]] };
  fitShadow(); applyView(false);
  if (mode === 'assemble' && !reduced) assemble();
  else if (mode === 'pop' && !reduced) { root.scale.setScalar(0.985); tween(260, t => root.scale.setScalar(0.985 + 0.015 * t), { e: ease.back }); }
}

function assemble() {
  const { seq } = B; let t0 = 0;
  const run = (list, budget, dur, from) => {
    list.forEach((m, i) => {
      const home = m.position.clone(), sc = m.scale.clone(), d = t0 + budget * i / Math.max(1, list.length);
      const off = from(m, i); m.position.add(off); m.scale.multiplyScalar(0.001); m.visible = false;
      const tw = tween(dur, t => { m.visible = true; m.position.copy(home).addScaledVector(off, 1 - t); m.scale.copy(sc).multiplyScalar(0.001 + 0.999 * Math.min(1, t * 1.6)); }, { delay: d, e: ease.out });
      tw.asm = true;
    });
    t0 += budget;
  };
  run(seq.frame, 520, 520, () => new THREE.Vector3(0, -3, 0)); t0 += 120;
  run(seq.wall, 1300, 560, m => { const n = new THREE.Vector3(0, 0, 1).applyQuaternion(m.quaternion); return n.multiplyScalar(3.5).add(new THREE.Vector3(0, 7, 0)); }); t0 += 60;
  const nr = B.Y.nRoof; seq.roof.forEach(m => { m.userData.ord = m.userData.i ?? 0; });
  const roofSorted = [...seq.roof].sort((a, b) => a.userData.ord - b.userData.ord); seq.roof.length = 0; seq.roof.push(...roofSorted);
  run(seq.roof, 950, 600, () => new THREE.Vector3(0, 9, 0)); t0 += 40;
  run(seq.extra, 360, 420, () => new THREE.Vector3(0, 0.6, 0));
  void nr;
}

/* view: outside or opened */
let view = 'out', viewT = 0;
function applyView(animate = true) {
  if (!B) return; const target = view === 'in' ? 1 : 0, from = viewT;
  const set = t => { viewT = t; B.roofG.position.y = t * (B.R.hmax * 0.55 + 3); B.frontPivot.rotation.x = t * (Math.PI / 2 - 0.015); };
  if (!animate || reduced) return set(target);
  tween(900, t => set(from + (target - from) * t), { e: ease.inout });
}

/* trucks */
const trucksG = new THREE.Group(); scene.add(trucksG); let trucksN = -1;
function truckTex() { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f3f4f5'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#1f489b'; x.font = '800 78px "Sofia Sans Extra Condensed","Arial Narrow",sans-serif'; x.textBaseline = 'middle'; x.fillText('SHENOX', 36, 68); x.fillRect(0, 118, 512, 10); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
let truckMat = null; const truckGeos = {};
function makeTruck() {
  truckMat = truckMat || new THREE.MeshStandardMaterial({ map: truckTex(), roughness: 0.55, metalness: 0.2 });
  const G = truckGeos, bx = (k, w, h, d) => G[k] || (G[k] = new THREE.BoxGeometry(w, h, d));
  const g = new THREE.Group(), mk = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  mk(bx('tr', 2.5, 2.7, 13.6), [truckMat, truckMat, M.white, M.white, M.white, M.white], 0, 2.55, -1.2);
  mk(bx('ch', 2.3, 0.3, 13.2), M.dark, 0, 1.05, -1.2);
  mk(bx('cab', 2.45, 2.7, 2.3), M.blue, 0, 2.0, 7.2); mk(bx('gl', 2.3, 0.9, 0.06), M.glass, 0, 2.6, 8.37);
  G.wh = G.wh || new THREE.CylinderGeometry(0.52, 0.52, 0.34, 16);
  for (const z of [7.3, 5.6, -5.2, -6.5, -7.8]) for (const s of [-1, 1]) { const w = mk(G.wh, M.dark, s * 1.1, 0.52, z); w.rotation.z = Math.PI / 2; }
  return g;
}
function setTrucks(n, animate) {
  const show = Math.min(n, 3); const x = P.W / 2 + 14, zk = k => P.L / 2 - 9 - k * 4.6;
  if (show === trucksN) { trucksG.children.forEach((t, k) => { t.position.z = zk(k); if (!t.userData.moving) t.position.x = x; }); return; }
  trucksN = show; trucksG.clear();
  for (let k = 0; k < show; k++) {
    const t = makeTruck(); t.rotation.y = -Math.PI / 2; t.position.set(x, -0.2, zk(k)); trucksG.add(t);
    if (animate && !reduced) { t.userData.moving = true; t.position.x = x + 160; tween(1800, e => { t.position.x = x + 160 * (1 - e); }, { delay: 250 + k * 220, e: ease.out, done: () => { t.userData.moving = false; } }); }
  }
}

/* camera fit */
function radius() { const R = roofInfo(); return 0.5 * Math.hypot(P.W + 6, P.L + 6, R.hmax); }
function fitDist() {
  const w = canvas.clientWidth, h = canvas.clientHeight, wide = innerWidth > 980;
  const free = wide ? Math.max(320, w - 348 - 306 - 110) : w, vf = rad(camera.fov), hf = 2 * Math.atan(Math.tan(vf / 2) * free / h);
  return radius() / Math.sin(Math.min(vf, hf) / 2) * (wide ? 0.8 : 0.9);
}
function frameCamera(animate) {
  const d = fitDist(), tgt = new THREE.Vector3(0, roofInfo().hmax * 0.42, 0);
  controls.minDistance = d * 0.45; controls.maxDistance = d * 1.9;
  scene.fog.near = d * 1.5; scene.fog.far = d * 5.5;
  const dir = camera.position.clone().sub(controls.target); if (dir.lengthSq() < 1) dir.set(1, 0.55, 1.25);
  const to = tgt.clone().add(dir.normalize().multiplyScalar(d));
  if (!animate || reduced) { camera.position.copy(to); controls.target.copy(tgt); return; }
  const a = camera.position.clone(), b = controls.target.clone();
  tween(600, t => { camera.position.lerpVectors(a, to, t); controls.target.lerpVectors(b, tgt, t); }, { e: ease.inout });
}
function fitShadow() {
  const r = radius() * 1.25, c = sun.shadow.camera; c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 1; c.far = r * 6; c.updateProjectionMatrix();
  sun.position.set(r * 1.5, r * 2.3, r * 0.9); sun.target.position.set(0, 0, 0);
}

/* dimension tags in HTML */
const tagEls = [0, 1, 2].map(i => { const e = document.createElement('div'); e.className = 'tag' + (i === 2 ? ' h' : ''); $('#tags').append(e); return e; });
const v3 = new THREE.Vector3();
function placeTags() {
  if (!B) return; const w = canvas.clientWidth, h = canvas.clientHeight;
  B.tags.forEach((t, i) => {
    v3.set(t[0], t[1], t[2]).project(camera); const el = tagEls[i];
    if (v3.z > 1 || viewT > 0.5 && i === 0) { el.style.opacity = 0; return; }
    if (el.textContent !== t[3]) el.textContent = t[3];
    el.style.opacity = 1; el.style.transform = `translate(${(v3.x * 0.5 + 0.5) * w}px,${(-v3.y * 0.5 + 0.5) * h}px) translate(-50%,-50%)`;
  });
}

/* ------------------------------------------------------ panel anatomy view */
const anat = (() => {
  const cv = $('#anat'); const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const sc = new THREE.Scene(); sc.environment = scene.environment; sc.environmentIntensity = 0.7;
  sc.add(new THREE.HemisphereLight(0xffffff, 0xb0b6bd, 1.2)); const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(2, 3, 4); sc.add(d);
  const cam = new THREE.PerspectiveCamera(26, 2, 0.1, 50); const g = new THREE.Group(); sc.add(g);
  const outer = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 0.014), [M.inner, M.inner, M.inner, M.inner, M.wall, M.inner]);
  const core = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 1), M.coreW);
  const inner = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 0.014), M.inner);
  g.add(outer, core, inner); let gap = 0.16, tNow = 0.12, active = false;
  const lay = () => { core.scale.z = tNow; outer.position.z = tNow / 2 + gap; inner.position.z = -tNow / 2 - gap; };
  const size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  return {
    set active(v) { active = v; if (v) size(); }, get active() { return active; },
    update() { const to = P.wT / 1000, from = tNow; if (reduced) { tNow = to; lay(); } else tween(420, t => { tNow = from + (to - from) * t; gap = 0.16 + 0.1 * Math.sin(Math.PI * t); lay(); }, { e: ease.inout });
      $('#anatL').innerHTML = `<li style="--c:${RAL[P.wCol][0]}">сталь, RAL ${P.wCol}, ${PROF[P.wProf]}</li><li style="--c:#${INS[P.wIns].color.toString(16).padStart(6, '0')}">${INS[P.wIns].name}, ${P.wT} мм</li><li style="--c:#eeeeea">сталь, замок Z-lock</li>`; },
    render(now) { if (!active) return; g.rotation.y = -0.75 + Math.sin(now / 2600) * 0.22; g.rotation.x = 0.16; cam.position.set(-0.55, 0.25, 3.7 + tNow * 1.5); cam.lookAt(-0.55, -0.06, 0); r.render(sc, cam); },
    size, lay,
  };
})();
anat.lay();

/* ------------------------------------------------------------------- UI */
let priceShown = 0, lastCalc = null;
function countTo(el, to, ms = 520) { const from = priceShown; if (reduced) { priceShown = to; el.textContent = fmt(to); $('#barP').textContent = fmt(to) + NB + '₽'; return; } tween(ms, t => { priceShown = from + (to - from) * t; el.textContent = fmt(priceShown); $('#barP').textContent = fmt(priceShown) + NB + '₽'; }, { e: ease.out }); }
function renderNumbers(animateTrucks) {
  const c = lastCalc = calc();
  countTo($('#price'), c.total);
  $('#perm2').textContent = `${fmt(c.total / c.floor)}${NB}₽ за м² площади здания ${fmt(c.floor)}${NB}м²`;
  $('#kWall').textContent = `${fmt(c.wallA)}${NB}м²`; $('#kRoof').textContent = `${fmt(c.roofA)}${NB}м²`; $('#kCnt').textContent = `${c.cnt}${NB}шт.`;
  $('#kR').textContent = `R${NB}=${NB}${fmt1(c.rVal)}`; $('#kKg').textContent = `${fmt1(c.kg / 1000)}${NB}т`;
  const n = c.trucks, w = n % 10 === 1 && n % 100 !== 11 ? 'машина' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'машины' : 'машин';
  $('#kTr').textContent = n; $('#kTrT').textContent = `${w} привезут панели на объект. Доставка своим транспортом по России.`;
  $('#rows').innerHTML = c.rows.map(r => `<tr><td>${r.n}<small>${r.d}</small></td><td>${r.q}</td><td>${r.a == null ? '' : fmt(r.a) + NB + 'м²'}</td><td>${r.s == null ? 'по расчёту' : fmt(r.s) + NB + '₽'}</td></tr>`).join('');
  $('#total').textContent = fmt(c.total) + NB + '₽';
  setTrucks(n, animateTrucks);
}
function syncUI() {
  for (const k of ['W', 'L', 'H']) { const i = $('#' + k); i.value = P[k]; i.style.setProperty('--p', ((P[k] - i.min) / (i.max - i.min) * 100) + '%'); $('#o' + k).innerHTML = `${fmt1(P[k])}<i>м</i>`; }
  $$('.seg[data-key]').forEach(s => { const key = s.dataset.key;
    if (key === 'wT' || key === 'rT') { const ins = key === 'wT' ? P.wIns : P.rIns, list = Object.keys(PRICE[ins]); if (s.dataset.for !== ins) { s.dataset.for = ins; s.innerHTML = list.map(t => `<button type="button" data-v="${t}">${t}</button>`).join(''); } }
    $$('button', s).forEach(b => b.setAttribute('aria-pressed', String(String(P[key]) === b.dataset.v))); });
  $$('.sw[data-key]').forEach(s => { const key = s.dataset.key; if (!s.children.length) s.innerHTML = Object.entries(RAL).map(([n, [hex, name]]) => `<button type="button" data-v="${n}" style="background:${hex}" title="RAL ${n}, ${name}" aria-label="RAL ${n}, ${name}"></button>`).join('');
    $$('button', s).forEach(b => b.setAttribute('aria-pressed', String(String(P[key]) === b.dataset.v))); });
  $('#ralW').textContent = `RAL ${P.wCol} · ${RAL[P.wCol][1]}`; $('#ralR').textContent = `RAL ${P.rCol} · ${RAL[P.rCol][1]}`; $('#ralT').textContent = `RAL ${P.tCol} · ${RAL[P.tCol][1]}`;
  $$('.num[data-key]').forEach(n => { $('b', n).textContent = P[n.dataset.key]; });
  $$('.tg[data-key]').forEach(t => t.setAttribute('aria-pressed', String(!!P[t.dataset.key])));
  $$('.views [data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
}
let pending = null;
function changed(kind) { // kind: size | shape | look | open
  syncUI(); writeHash();
  if (kind === 'look') { applyMaterials(320); anat.update(); renderNumbers(false); return; }
  pending = pending === 'assemble' ? pending : kind;
  requestAnimationFrame(() => { if (!pending) return; const k = pending; pending = null; applyMaterials(0); build(k === 'shape' ? 'assemble' : k === 'open' ? 'pop' : 'instant'); renderNumbers(k !== 'size'); anat.update(); if (k !== 'open') frameCamera(k === 'shape'); });
}
for (const k of ['W', 'L', 'H']) $('#' + k).addEventListener('input', e => { P[k] = Number(e.target.value); changed('size'); });
for (const k of ['W', 'L', 'H']) $('#' + k).addEventListener('change', () => { renderNumbers(true); });
document.addEventListener('click', e => {
  const b = e.target.closest('button, a'); if (!b) return;
  const seg = b.closest('.seg[data-key]'), sw = b.closest('.sw[data-key]'), num = b.closest('.num[data-key]');
  if (b.dataset.tab) { $$('.tabs button').forEach(t => t.setAttribute('aria-selected', String(t === b))); $$('.page').forEach(p => { p.hidden = p.dataset.page !== b.dataset.tab; }); anat.active = b.dataset.tab === 'wall'; return; }
  if (b.dataset.preset) { const [w, l, h] = b.dataset.preset.split(',').map(Number); P.W = w; P.L = l; P.H = h; changed('shape'); return; }
  if (seg && b.dataset.v != null) { const key = seg.dataset.key; P[key] = 'num' in seg.dataset ? Number(b.dataset.v) : b.dataset.v;
    if (key === 'wIns' && !PRICE[P.wIns][P.wT]) P.wT = 200; if (key === 'rIns' && !PRICE[P.rIns][P.rT]) P.rT = 200;
    changed(key === 'roof' ? 'shape' : key === 'wM' || key === 'wT' || key === 'rT' ? 'open' : 'look'); if (key === 'wProf' || key === 'rProf') build('instant'); return; }
  if (sw && b.dataset.v) { P[sw.dataset.key] = Number(b.dataset.v); changed('look'); return; }
  if (num) { const key = num.dataset.key, d = b === num.firstElementChild ? -1 : 1; P[key] = clamp(P[key] + d, +num.dataset.min, +num.dataset.max); changed('open'); return; }
  if (b.classList.contains('tg')) { P[b.dataset.key] = !P[b.dataset.key]; changed(b.dataset.key === 'mont' ? 'look' : 'open'); return; }
  if (b.dataset.view) { view = b.dataset.view; controls.autoRotate = false; syncUI(); applyView(true);
    if (view === 'in') { const d = fitDist(), a = camera.position.clone(), to = new THREE.Vector3(P.W * 0.55, roofInfo().hmax * 1.5 + d * 0.28, P.L / 2 + d * 0.62); if (reduced) camera.position.copy(to); else tween(900, t => camera.position.lerpVectors(a, to, t), { e: ease.inout }); }
    return; }
  if (b.id === 'rebuild') { view = 'out'; syncUI(); build('assemble'); return; }
  if (b.id === 'share') { const done = () => { b.textContent = 'Ссылка скопирована'; setTimeout(() => b.textContent = 'Скопировать ссылку на проект', 1700); }; clearTimeout(hashT); writeHash(); setTimeout(() => (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(done, () => prompt('Ссылка на проект', location.href)), 300); return; }
  if (b.id === 'send') { const c = $('#contact').value.trim(); if (!c) { $('#err').hidden = false; $('#contact').focus(); return; } $('#err').hidden = true; $('#dlgT').textContent = requestText(); $('#dlg').showModal(); return; }
  if (b.id === 'close') { $('#dlg').close(); return; }
  if (b.id === 'copy') { const done = () => { b.textContent = 'Скопировано'; setTimeout(() => b.textContent = 'Скопировать', 1500); }; (navigator.clipboard ? navigator.clipboard.writeText($('#dlgT').textContent) : Promise.reject()).then(done, () => {}); return; }
  if (b.id === 'print') { print(); return; }
  if (b.id === 'csv') { const c = lastCalc, rows = [['Позиция', 'Описание', 'Количество', 'Площадь, м²', 'Сумма, ₽']].concat(c.rows.map(r => [r.n, r.d, r.q, r.a == null ? '' : Math.round(r.a), r.s == null ? 'по расчёту' : Math.round(r.s)]), [['Ориентировочно', '', '', '', Math.round(c.total)]]);
    const csv = '﻿' + rows.map(r => r.map(x => `"${String(x).replace(/"/g, '""').replace(/ /g, ' ')}"`).join(';')).join('\r\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `SHENOX_${P.W}x${P.L}x${fmt1(P.H)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); return; }
});
$('#contact').addEventListener('input', () => { $('#err').hidden = true; });
$('#dlg').addEventListener('click', e => { if (e.target === $('#dlg')) $('#dlg').close(); });
function requestText() {
  const c = lastCalc; const L = [`Заявка с конфигуратора SHENOX`, ``, `Здание ${P.W} × ${P.L} м, высота стен ${fmt1(P.H)} м, кровля ${ROOFN[P.roof]}`, ``];
  c.rows.forEach((r, i) => L.push(`${i + 1}. ${r.n}: ${r.q}${r.a == null ? '' : ', ' + fmt(r.a) + ' м²'}${r.s == null ? ', по расчёту' : ', ' + fmt(r.s) + ' ₽'}\n   ${r.d}`));
  L.push(``, `Ориентировочно: ${fmt(c.total)} ₽`, `Вес партии ${fmt1(c.kg / 1000)} т, машин: ${c.trucks}`, `Контакт: ${$('#contact').value.trim()}`);
  if ($('#comment').value.trim()) L.push(`Комментарий: ${$('#comment').value.trim()}`); L.push(`Проект: ${location.href}`);
  return L.join('\n').replace(/ /g, ' ');
}

/* reveal on scroll + counters */
const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; e.target.classList.add('in'); io.unobserve(e.target);
  $$('[data-count]', e.target).forEach(el => { const to = +el.dataset.count, pre = el.dataset.pre || '', suf = el.dataset.suf || ''; if (reduced) return; tween(1100, t => { el.textContent = pre + Math.round(to * t) + suf; }, { delay: 250, e: ease.out }); }); }), { threshold: 0.25 });
$$('.band').forEach(b => io.observe(b));

/* ------------------------------------------------------------------ loop */
function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); anat.size(); }
new ResizeObserver(() => { resize(); frameCamera(false); }).observe(canvas);
addEventListener('hashchange', () => { readHash(); applyMaterials(0); syncUI(); build('instant'); renderNumbers(false); frameCamera(true); });
let visible = true; new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(canvas);
function loop(now) {
  requestAnimationFrame(loop); runTweens(now);
  if (visible) { controls.update(); renderer.render(scene, camera); placeTags(); }
  anat.render(now);
}

readHash(); resize(); applyMaterials(0); syncUI();
if (innerWidth <= 980) canvas.style.touchAction = 'pan-y';
camera.position.set(1, 0.55, 1.25); frameCamera(false);
build('instant'); renderNumbers(false); anat.update();
const start = () => {
  $('#veil').classList.add('off'); document.body.classList.add('in'); $('#stage').classList.add('in');
  if (!reduced) { const d = fitDist(), to = camera.position.clone(), from = to.clone().multiplyScalar(1.45).add(new THREE.Vector3(0, d * 0.35, 0)); camera.position.copy(from); tween(2600, t => camera.position.lerpVectors(from, to, t), { e: ease.inout }); build('assemble'); trucksN = -1; setTrucks(lastCalc.trucks, true); }
};
requestAnimationFrame(loop);
(document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1200))]) : Promise.resolve()).then(() => setTimeout(start, 350));
window.__shenox = { P, calc, build };
