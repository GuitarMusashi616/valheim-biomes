// Terrain, vegetation and landmarks for each island.
import * as THREE from 'three';
import { Kit } from './models.js';

export const R = 23; // island radius
const TAU = Math.PI * 2;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
const fbm = (x, y) => noise(x, y) * 0.6 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.12;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const back = (z) => smooth(2, -15, z); // 0 on the open front, 1 at the back

/** Height and colours per biome. h(x,z) is before the shoreline falloff. */
const LAND = {
  meadows: { h: (x, z) => 0.9 + fbm(x * 0.09, z * 0.09) * 1.1 + back(z) * 1.8 * fbm(x * 0.1 + 5, z * 0.1), c: ['#76a03f', '#86b04a', '#5f8c38'], shore: '#cdbb84', rock: '#7d8272' },
  blackforest: { h: (x, z) => 0.9 + fbm(x * 0.1, z * 0.1) * 1.4 + back(z) * 3.2 * fbm(x * 0.12 + 9, z * 0.12), c: ['#3d5a34', '#466a3a', '#324a2e'], shore: '#8a8468', rock: '#5c6660' },
  swamp: { h: (x, z) => 0.18 + (fbm(x * 0.17 + 3, z * 0.17) - 0.45) * 1.7, c: ['#4d4a2c', '#5a5532', '#3d3a26'], shore: '#3a3524', rock: '#4a4a3c' },
  mountain: { h: (x, z) => 1.6 + fbm(x * 0.12, z * 0.12) * 1.0 + back(z) ** 1.3 * (15 * Math.exp(-((x + 3) ** 2) / 95) + 8 * Math.exp(-((x - 11) ** 2) / 42)) * (0.75 + 0.45 * fbm(x * 0.25, z * 0.25)), c: ['#e9f0f4', '#f6fafc', '#cddbe4'], shore: '#8d979e', rock: '#6d7880' },
  plains: { h: (x, z) => 1.0 + fbm(x * 0.07, z * 0.07) * 1.1 + back(z) * 1.2 * fbm(x * 0.09, z * 0.09), c: ['#cfa948', '#dcb957', '#b8923b'], shore: '#d9c58c', rock: '#8f8a78' },
  mistlands: { h: (x, z) => 0.9 + fbm(x * 0.12, z * 0.12) * 1.6 + back(z) * 7 * Math.max(0, fbm(x * 0.16 + 2, z * 0.16) - 0.32), c: ['#3f5a4c', '#4a6a58', '#33463f'], shore: '#4a5250', rock: '#2f3638' },
  ashlands: { h: (x, z) => 1.0 + fbm(x * 0.11, z * 0.11) * 1.3 + back(z) * 5 * Math.max(0, fbm(x * 0.14 + 7, z * 0.14) - 0.3), c: ['#4a3432', '#5c3d37', '#392a2a'], shore: '#7a4a3a', rock: '#2f2527' },
  deepnorth: { h: (x, z) => 0.8 + fbm(x * 0.08, z * 0.08) * 0.9 + back(z) * 2.4 * fbm(x * 0.1 + 4, z * 0.1), c: ['#dfeaf1', '#edf5f9', '#c3d6e2'], shore: '#a9c8d8', rock: '#7e93a2' },
  ocean: { h: () => -3, c: ['#000', '#000', '#000'], shore: '#000', rock: '#000' },
};
const LAVA = [[-13, -7, 3.2], [12, -9, 3.6], [2, -16, 3]], TAR = [[13.5, -4, 3]], POND = [[-13, -3, 3.4]];
const dent = (list, x, z, d) => { let v = 0; for (const [a, b, r] of list) v = Math.max(v, 1 - smooth(r * 0.75, r * 1.35, Math.hypot(x - a, z - b))); return v * d; };

export function height(id, x, z) {
  if (id === 'ocean') return -3;
  const d = Math.hypot(x, z), edge = R * (0.93 + 0.12 * noise(Math.atan2(z, x) * 2.2 + 8, id.length)), f = 1 - smooth(edge - 5, edge, d);
  let h = LAND[id].h(x, z);
  if (id === 'ashlands') h = h * (1 - dent(LAVA, x, z, 1)) + dent(LAVA, x, z, 0.35);
  if (id === 'plains') h = h * (1 - dent(TAR, x, z, 1)) + dent(TAR, x, z, 0.5);
  if (id === 'deepnorth') h = h * (1 - dent(POND, x, z, 1)) + dent(POND, x, z, 0.5);
  return h * f - (1 - f) * 2.4;
}

export function terrain(id) {
  const rings = 34, seg = 84, pos = [], idx = [], L = LAND[id];
  for (let r = 0; r <= rings; r++) for (let s = 0; s < seg; s++) {
    const q = (r / rings) ** 0.85 * (R + 2), a = (s + (r % 2) * 0.5) / seg * TAU, x = Math.sin(a) * q, z = Math.cos(a) * q;
    pos.push(x, height(id, x, z), z);
    if (r < rings) { const A = r * seg + s, B = r * seg + (s + 1) % seg, C = A + seg, D = B + seg; idx.push(...(r % 2 ? [A, C, D, A, D, B] : [A, C, B, B, C, D])); }
  }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3), c = new THREE.Color(), cs = L.c.map((x) => new THREE.Color(x)), sh = new THREE.Color(L.shore), rk = new THREE.Color(L.rock);
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, t = noise(x * 0.35, z * 0.35);
    c.copy(cs[0]).lerp(t > 0.5 ? cs[1] : cs[2], Math.abs(t - 0.5) * 1.8);
    if (n.getY(i) < 0.72) c.lerp(rk, 0.85); if (y < 0.42) c.lerp(sh, Math.min(1, (0.42 - y) * 2.4));
    c.multiplyScalar(0.95 + hash(i, 3) * 0.1);
    for (let j = 0; j < 3; j++) c.toArray(col, (i + j) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: id === 'mountain' || id === 'deepnorth' ? 0.7 : 0.95 })); m.receiveShadow = true; return m;
}

/* ---------- plants and rocks (each returns a Kit) ---------- */
const K = () => new Kit().part('body');
const PLANT = {
  birch: () => { const k = K(); k.limb('#ece8dc', [0, 0, 0], [0.12, 3.4, 0], 0.15, 0.08); [0.8, 1.5, 2.2].forEach((y) => k.box('#4a4640', [0.03 * y, y, 0.1], [0.16, 0.07, 0.12])); k.ball('#8fb84a', [0.1, 3.6, 0], [1.0, 1.2, 1.0]); k.ball('#a3c85a', [0.55, 3.0, 0.3], [0.65, 0.7, 0.65]); k.ball('#7fa843', [-0.45, 3.1, -0.2], [0.65, 0.75, 0.65]); return k; },
  birchGold: () => { const k = K(); k.limb('#ece8dc', [0, 0, 0], [0.15, 3.2, 0], 0.15, 0.08); k.ball('#d8a53a', [0.1, 3.5, 0], [1.0, 1.1, 1.0]); k.ball('#e3b84e', [0.55, 2.9, 0.3], [0.6, 0.6, 0.6]); return k; },
  beech: () => { const k = K(); k.limb('#7a6650', [0, 0, 0], [0, 2.1, 0], 0.22, 0.13); k.ball('#5f9438', [0, 3.0, 0], [1.4, 1.25, 1.4]); k.ball('#6fa642', [0.75, 2.5, 0.35], [0.8, 0.75, 0.8]); k.ball('#528430', [-0.7, 2.6, -0.3], [0.85, 0.8, 0.85]); return k; },
  oak: () => { const k = K(); k.limb('#5f4c38', [0, 0, 0], [0.1, 2.4, 0], 0.62, 0.42); [[1.7, 3.8, 0.4], [-1.6, 3.7, -0.4], [0.2, 4.4, -1.2], [0.3, 4, 1.4]].forEach((p) => { k.limb('#5f4c38', [0.1, 2.2, 0], p, 0.3, 0.12); k.ball('#4f8030', p, [1.6, 1.15, 1.5]); }); k.ball('#5f9438', [0, 5, 0], [1.9, 1.2, 1.8]); return k; },
  pine: () => { const k = K(); k.limb('#5a4434', [0, 0, 0], [0, 5.4, 0], 0.2, 0.06); [[1.9, 1.35, 1.7], [2.9, 1.15, 1.6], [3.9, 0.9, 1.5], [4.9, 0.6, 1.4]].forEach(([y, r, h], i) => k.cone(i % 2 ? '#2f5236' : '#28472f', [0, y + 0.2, 0], r, h, [0, i, 0], undefined, 7)); return k; },
  firSnow: () => { const k = K(); k.limb('#5a4a3e', [0, 0, 0], [0, 3.8, 0], 0.16, 0.05); [[1.1, 1.15, 1.4], [2.0, 0.92, 1.3], [2.9, 0.66, 1.2], [3.7, 0.4, 1]].forEach(([y, r, h], i) => { k.cone('#3f6354', [0, y, 0], r, h, [0, i, 0], undefined, 7); k.cone('#f4f9fb', [0, y + h * 0.2, 0], r * 0.72, h * 0.72, [0, i, 0], undefined, 7); }); return k; },
  timber: () => { const k = K(); k.limb('#6f6258', [0, 0, 0], [0, 4.6, 0], 0.22, 0.07); [[1.7, 1.0, 1.1], [2.6, 0.95, 1.1], [3.5, 0.75, 1.1], [4.4, 0.5, 1.2]].forEach(([y, r, h], i) => { k.cone('#7f9aa8', [0, y, 0], r, h * 0.7, [0, i, 0], undefined, 6); k.cone('#ffffff', [0, y + 0.17, 0], r * 0.85, h * 0.55, [0, i, 0], undefined, 6); }); return k; },
  ancient: () => { const k = K(); k.chain('#4c4434', [[0, 0, 0], [0.1, 2, 0.1], [-0.1, 4.6, 0], [0.2, 7, 0.2]], 0.85, 0.3); for (let i = 0; i < 6; i++) { const a = i * 1.05; k.chain('#4c4434', [[Math.sin(a) * 0.5, 0.9, Math.cos(a) * 0.5], [Math.sin(a) * 1.3, 0.3, Math.cos(a) * 1.3], [Math.sin(a) * 1.9, -0.3, Math.cos(a) * 1.9]], 0.3, 0.12); k.chain('#574e3c', [[0, 5 + i * 0.35, 0], [Math.sin(a) * 1.5, 6.1 + i * 0.35, Math.cos(a) * 1.5], [Math.sin(a) * 2.6, 6.2 + i * 0.4, Math.cos(a) * 2.6]], 0.2, 0.04); } k.ball('#9bd84a', [0.7, 3.2, 0.5], 0.24, undefined, 'glow', 0); for (let i = 0; i < 5; i++) k.limb('#5f6a3a', [Math.sin(i * 1.7) * 1.7, 6.2, Math.cos(i * 1.7) * 1.7], [Math.sin(i * 1.7) * 1.7, 4.4, Math.cos(i * 1.7) * 1.7], 0.05, 0.015); return k; },
  ygg: () => { const k = K(); k.chain('#5a5a52', [[0, 0, 0], [0.7, 1.4, 0.2], [0.2, 2.8, -0.2], [1.1, 4.2, 0.2]], 0.34, 0.12); k.chain('#5a5a52', [[0.5, 2, 0], [-0.6, 3, 0.4], [-0.9, 4.1, 0.2]], 0.16, 0.06); [[1.1, 4.4, 0.2], [-0.9, 4.2, 0.2]].forEach(([x, y, z]) => { k.ball('#5f8a5a', [x, y, z], [0.9, 0.4, 0.8]); for (let i = 0; i < 4; i++) k.ball('#ffd87a', [x + Math.sin(i * 1.6) * 0.6, y - 0.28, z + Math.cos(i * 1.6) * 0.5], 0.09, undefined, 'glow', 0); }); return k; },
  scorch: () => { const k = K(); k.chain('#2a2120', [[0, 0, 0], [0.1, 1.6, 0], [-0.15, 3, 0.1], [0.1, 4.2, 0]], 0.28, 0.06); [[0.9, 2.9, 0.3], [-1, 3.2, -0.2], [0.6, 3.9, -0.5]].forEach((p) => k.limb('#2a2120', [0, p[1] - 0.9, 0], p, 0.1, 0.02)); k.ball('#ff6a1a', [0.12, 0.9, 0.2], [0.09, 0.4, 0.07], undefined, 'glow', 0); return k; },
  rock: () => { const k = K(); k.ball('#7c8278', [0, 0.3, 0], [0.9, 0.65, 0.75], [0.3, 0.5, 0]); k.ball('#8b9186', [0.7, 0.15, 0.3], [0.45, 0.35, 0.4]); return k; },
  copper: () => { const k = K(); k.ball('#5f6b60', [0, 0.5, 0], [1.6, 1.1, 1.4], [0.2, 0.7, 0]); for (let i = 0; i < 7; i++) k.ball(i % 2 ? '#c8803a' : '#4fa088', [Math.sin(i * 2.4) * 1.25, 0.6 + (i % 3) * 0.3, Math.cos(i * 2.4) * 1.05], 0.22, undefined, undefined, 0); return k; },
  spire: () => { const k = K(); k.cone('#262c2e', [0, 2.6, 0], 1.3, 6.2, [0.05, 0, 0.08], undefined, 5); k.cone('#30383a', [1.0, 1.5, 0.3], 0.8, 3.8, [0, 0.5, -0.12], undefined, 5); k.cone('#262c2e', [-0.8, 1.1, -0.4], 0.8, 3, [0, 0.9, 0.16], undefined, 5); return k; },
  obsidian: () => { const k = K(); for (let i = 0; i < 5; i++) k.cone('#1f2026', [Math.sin(i * 1.3) * 0.4, 0.4, Math.cos(i * 1.3) * 0.35], 0.22, 1.1 + (i % 3) * 0.3, [Math.cos(i) * 0.4, 0, Math.sin(i) * 0.4], undefined, 4); return k; },
  ashRock: () => { const k = K(); k.cone('#2f2628', [0, 0.9, 0], 0.9, 2.6, [0.1, 0, 0.12], undefined, 5); k.ball('#3a2c2c', [0.7, 0.2, 0.2], [0.6, 0.45, 0.5]); k.box('#ff6a1a', [0.1, 0.5, 0.55], [0.05, 0.7, 0.05], [0, 0, 0.3], 'glow'); return k; },
  iceRock: () => { const k = K(); k.cone('#bfe2f2', [0, 0.8, 0], 0.8, 2.3, [0.08, 0, -0.1], undefined, 5); k.cone('#d8f0fa', [0.6, 0.4, 0.3], 0.45, 1.3, [0, 0, -0.3], undefined, 5); return k; },
  grass: () => { const k = K(); for (let i = 0; i < 5; i++) k.cone('#8fbf4a', [Math.sin(i * 2.3) * 0.13, 0.17, Math.cos(i * 2.3) * 0.13], 0.035, 0.42, [Math.cos(i) * 0.3, 0, Math.sin(i) * 0.3], undefined, 3); return k; },
  tallGrass: () => { const k = K(); for (let i = 0; i < 6; i++) k.cone(i % 2 ? '#e6c75f' : '#cda03f', [Math.sin(i * 2.3) * 0.18, 0.4, Math.cos(i * 2.3) * 0.18], 0.045, 0.95, [Math.cos(i) * 0.25, 0, Math.sin(i) * 0.25], undefined, 3); return k; },
  fern: () => { const k = K(); for (let i = 0; i < 6; i++) { const a = i * 1.05; k.cone('#4f7f3f', [Math.sin(a) * 0.24, 0.16, Math.cos(a) * 0.24], 0.09, 0.55, [Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1], undefined, 3); } return k; },
  reed: () => { const k = K(); for (let i = 0; i < 5; i++) k.limb('#7a7a42', [Math.sin(i * 2.3) * 0.18, 0, Math.cos(i * 2.3) * 0.18], [Math.sin(i * 2.3) * 0.26, 1 + (i % 3) * 0.2, Math.cos(i * 2.3) * 0.26], 0.025, 0.012); return k; },
  berry: (c = '#d8334a') => { const k = K(); k.ball('#4a7a34', [0, 0.32, 0], [0.5, 0.38, 0.5]); for (let i = 0; i < 9; i++) k.ball(c, [Math.sin(i * 2.4) * 0.42, 0.28 + (i % 4) * 0.1, Math.cos(i * 2.4) * 0.42], 0.075, undefined, undefined, 0); return k; },
  mushroom: (c = '#d8402f') => { const k = K(); [[0, 0, 1], [0.22, 0.1, 0.7], [-0.16, 0.16, 0.55]].forEach(([x, z, s]) => { k.limb('#efe6d0', [x, 0, z], [x, 0.2 * s, z], 0.05 * s); k.cone(c, [x, 0.27 * s, z], 0.16 * s, 0.17 * s, undefined, undefined, 7); }); return k; },
  thistle: () => { const k = K(); for (let i = 0; i < 3; i++) { const x = Math.sin(i * 2.1) * 0.13, z = Math.cos(i * 2.1) * 0.13; k.limb('#4a7a5a', [x, 0, z], [x * 1.4, 0.5, z * 1.4], 0.025); k.ball('#6ab4ff', [x * 1.4, 0.56, z * 1.4], 0.08, undefined, 'glow', 0); } return k; },
  flower: () => { const k = K(); k.limb('#5f8a3a', [0, 0, 0], [0, 0.25, 0], 0.015); k.ball('#ffd83a', [0, 0.28, 0], [0.08, 0.05, 0.08], undefined, undefined, 0); return k; },
  fiddle: () => { const k = K(); k.chain('#a83a3a', [[0, 0, 0], [0.05, 0.4, 0], [0.22, 0.58, 0], [0.32, 0.45, 0], [0.22, 0.36, 0]], 0.05, 0.03); return k; },
  bone: () => { const k = K(); for (let i = 0; i < 4; i++) k.chain('#d8d0b4', [[i * 0.35, 0, 0], [i * 0.35, 0.8, 0.35], [i * 0.35, 1.1, 0.95]], 0.07, 0.03); return k; },
};
const berry = (c) => () => PLANT.berry(c), shroom = (c) => () => PLANT.mushroom(c);

/** [maker, count, minScale, maxScale, zone] zones: back = scenery behind creatures, any, water = shoreline */
const COVER = {
  meadows: [[PLANT.birch, 26, 0.9, 1.35, 'back'], [PLANT.beech, 22, 0.8, 1.3, 'back'], [PLANT.oak, 2, 0.9, 1.1, 'back'], [PLANT.grass, 420, 0.7, 1.4, 'any'], [PLANT.flower, 60, 0.8, 1.4, 'any'], [berry(), 12, 0.8, 1.2, 'any'], [PLANT.mushroom, 16, 0.9, 1.4, 'any'], [PLANT.rock, 7, 0.4, 0.9, 'any']],
  blackforest: [[PLANT.pine, 78, 0.85, 1.6, 'back'], [PLANT.fern, 230, 0.7, 1.5, 'any'], [PLANT.thistle, 24, 0.9, 1.4, 'any'], [berry('#4a5ad8'), 14, 0.7, 1.1, 'any'], [PLANT.rock, 16, 0.6, 1.4, 'any'], [PLANT.copper, 3, 0.9, 1.2, 'back']],
  swamp: [[PLANT.ancient, 11, 0.8, 1.25, 'back'], [PLANT.reed, 170, 0.8, 1.5, 'any'], [PLANT.bone, 7, 0.7, 1.2, 'any'], [PLANT.rock, 7, 0.4, 0.8, 'any'], [PLANT.thistle, 10, 0.8, 1.2, 'any']],
  mountain: [[PLANT.firSnow, 40, 0.7, 1.3, 'back'], [PLANT.obsidian, 10, 0.7, 1.3, 'any'], [PLANT.rock, 16, 0.6, 1.5, 'any']],
  plains: [[PLANT.birchGold, 8, 0.9, 1.3, 'back'], [PLANT.tallGrass, 620, 0.6, 1.2, 'any'], [berry('#ff9a3a'), 16, 0.6, 0.9, 'any'], [PLANT.rock, 9, 0.6, 1.8, 'back']],
  mistlands: [[PLANT.ygg, 17, 0.9, 1.4, 'back'], [PLANT.spire, 17, 0.7, 1.7, 'back'], [PLANT.fern, 130, 0.7, 1.3, 'any'], [shroom('#e86aa8'), 26, 1, 1.8, 'any'], [shroom('#f0a04a'), 20, 1, 1.7, 'any'], [PLANT.rock, 8, 0.5, 1.1, 'any']],
  ashlands: [[PLANT.scorch, 26, 0.8, 1.5, 'back'], [PLANT.ashRock, 20, 0.7, 1.6, 'back'], [PLANT.fiddle, 34, 0.8, 1.4, 'any'], [PLANT.bone, 12, 0.7, 1.3, 'any'], [shroom('#8a8480'), 18, 0.9, 1.5, 'any']],
  deepnorth: [[PLANT.timber, 34, 0.8, 1.4, 'back'], [PLANT.iceRock, 16, 0.6, 1.4, 'any'], [berry('#d8334a'), 16, 0.6, 0.9, 'any'], [PLANT.rock, 7, 0.5, 1.1, 'any']],
  ocean: [],
};
const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
const lamp = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, emissive: '#ffffff', emissiveIntensity: 0 });

export function cover(id, avoid) {
  const g = new THREE.Group(), d = new THREE.Object3D(); let seed = id.length * 97 + 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [make, count, lo, hi, zone] of COVER[id]) {
    const m = new THREE.InstancedMesh(make().geometry(), propMat, count); let n = 0;
    for (let t = 0; n < count && t < count * 14; t++) {
      const a = rnd() * TAU, q = Math.sqrt(rnd()) * (R - 2.5), x = Math.sin(a) * q, z = Math.cos(a) * q, h = height(id, x, z), s = lo + rnd() * (hi - lo);
      if (h < (id === 'swamp' ? (zone === 'back' ? -0.4 : -0.1) : 0.45)) continue;
      if (zone === 'back' && z > -4 && !(Math.abs(x) > 15.5 && z < 7)) continue;
      if (zone === 'back' && Math.abs(x) < 3 && z > -9) continue;
      const small = count > 100; // ground cover can sit close to creatures
      if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar * (small ? 0.55 : 1) + (zone === 'back' ? 0.9 : 0.25))) continue;
      if (id === 'ashlands' && dent(LAVA, x, z, 1) > 0.1) continue; if (id === 'plains' && dent(TAR, x, z, 1) > 0.1) continue; if (id === 'deepnorth' && dent(POND, x, z, 1) > 0.1) continue;
      d.position.set(x, h - 0.06, z); d.rotation.set((rnd() - 0.5) * 0.1, rnd() * TAU, (rnd() - 0.5) * 0.1); d.scale.setScalar(s); d.updateMatrix(); m.setMatrixAt(n++, d.matrix);
    }
    m.count = n; m.castShadow = count < 100; m.receiveShadow = true; m.frustumCulled = false; g.add(m);
  }
  return g;
}

/* ---------- landmarks ---------- */
const LM = {
  house(k) { const w = '#7a5a3a'; k.box('#6a4d32', [0, 0.1, 0], [3.4, 0.2, 2.6]); [[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.2], [1.6, 1.2]].forEach(([x, z]) => k.limb(w, [x, 0, z], [x, 1.7, z], 0.1)); k.box(w, [0, 0.9, -1.2], [3.2, 1.5, 0.1]); k.box(w, [-1.6, 0.8, 0], [0.1, 1.3, 2.4]); k.box('#b0955a', [0, 2.2, -0.75], [3.8, 0.14, 1.95], [-0.68, 0, 0]); k.box('#a88c50', [-0.9, 2.2, 0.75], [1.9, 0.14, 1.95], [0.68, 0, 0]); },
  stones(k) { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; k.box(i % 2 ? '#8b9186' : '#7c8278', [Math.sin(a) * 2.1, 0.9, Math.cos(a) * 2.1], [0.5, 2 + (i % 3) * 0.4, 0.4], [0.05 * i, a, 0.07]); } k.ball('#7c8278', [0, 0.2, 0], [0.7, 0.25, 0.7]); },
  altar(k) { k.cyl('#7f8580', [0, 0.15, 0], 2.2, 2.4, 0.3, undefined, undefined, 10); [[-1.4, -0.8], [1.4, -0.8]].forEach(([x, z]) => k.box('#8b918a', [x, 1.4, z], [0.6, 2.6, 0.5], [0, 0.2, 0.05])); k.box('#767c76', [0, 0.6, 0.2], [1.1, 0.7, 0.8]); k.box('#ff5a3a', [0, 0.98, 0.2], [0.5, 0.03, 0.35], undefined, 'glow'); },
  burial(k) { k.ball('#4a6638', [0, 0.2, -0.6], [3, 1.9, 2.7]); [[-0.85], [0.85]].forEach(([x]) => k.box('#6d756e', [x, 0.9, 1.7], [0.55, 1.9, 0.7])); k.box('#7a827a', [0, 2, 1.7], [2.5, 0.5, 0.9]); k.box('#0c0f0d', [0, 0.85, 1.65], [1.2, 1.7, 0.4]); k.ball('#d8d0b4', [0, 2.55, 1.9], 0.3); k.eyes('#7affc0', 0.11, 2.6, 2.17, 0.06); },
  tower(k) { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; const h = 2.2 + ((i * 7) % 5) * 0.75; k.box(i % 2 ? '#6f7770' : '#7c847c', [Math.sin(a) * 1.7, h / 2, Math.cos(a) * 1.7], [0.95, h, 0.4], [0, a, 0]); } },
  crypt(k) { k.box('#4f5648', [0, 1.2, -0.4], [4, 2.8, 3.2]); k.box('#5d6554', [0, 2.75, -0.4], [4.5, 0.4, 3.7]); k.box('#454c40', [0, 3.2, -0.4], [2.7, 0.6, 2.4]); [[-1.1], [1.1]].forEach(([x]) => { k.box('#5d6554', [x, 1.1, 1.4], [0.6, 2.4, 0.6]); k.cone('#7aff5a', [x * 1.5, 1.95, 1.6], 0.14, 0.5, undefined, 'glow'); k.limb('#4a3a28', [x * 1.5, 0, 1.6], [x * 1.5, 1.7, 1.6], 0.06); }); k.box('#0c100b', [0, 1, 1.22], [1.5, 2, 0.1]); for (let i = -2; i < 3; i++) k.limb('#8a7a5a', [i * 0.28, 0, 1.32], [i * 0.28, 2, 1.32], 0.04); },
  geyser(k) { k.cone('#3a2f28', [0, 0.25, 0], 1.3, 0.8, undefined, undefined, 8); k.cone('#ff7a1a', [0, 1.2, 0], 0.5, 1.9, undefined, 'glow'); k.cone('#ffd45a', [0, 0.95, 0], 0.28, 1.2, undefined, 'glow'); },
  cabin(k) { for (let i = 0; i < 6; i++) { k.limb('#5a4636', [-1.7, 0.2 + i * 0.32, -1.3], [1.7, 0.2 + i * 0.32, -1.3], 0.17); k.limb('#5a4636', [-1.6, 0.2 + i * 0.32, -1.4], [-1.6, 0.2 + i * 0.32, 1.4], 0.17); k.limb('#5a4636', [1.6, 0.2 + i * 0.32, -1.4], [1.6, 0.2 + i * 0.32, 1.4], 0.17); } k.box('#f2f8fb', [0, 2.75, -0.8], [4, 0.28, 2.1], [-0.72, 0, 0]); k.box('#e6f0f5', [0, 2.75, 0.8], [4, 0.28, 2.1], [0.72, 0, 0]); k.box('#ffb45a', [0, 0.95, 1.05], [0.7, 1.4, 0.05], undefined, 'glow'); },
  frostcave(k) { k.ball('#8a969e', [0, 1, -0.5], [2.6, 2.3, 2]); k.ball('#f2f8fb', [0, 2.4, -0.7], [2.1, 1.1, 1.6]); k.ball('#0d141a', [0, 0.8, 1.05], [1, 1.2, 0.6]); for (let i = 0; i < 6; i++) k.cone('#c8ecfa', [(i - 2.5) * 0.36, 1.85 - Math.abs(i - 2.5) * 0.16, 1.55], 0.09, 0.6, [Math.PI, 0, 0], undefined, 4); },
  nest(k) { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; k.limb('#6a5a4a', [Math.sin(a), 0.1, Math.cos(a)], [Math.sin(a + 0.7) * 1.1, 0.35, Math.cos(a + 0.7) * 1.1], 0.07); } k.ball('#a86ae8', [0, 0.5, 0], [0.34, 0.48, 0.34], undefined, 'glow'); },
  village(k) { [[0, 0, 0.3], [2.9, 0.9, -0.5], [-2.7, 1, 0.8]].forEach(([x, z, r]) => { k.cone('#a08050', [x, 1.2, z], 1.35, 2.4, [0, r, 0], undefined, 7); k.box('#2a2018', [x, 0.55, z + 1.02], [0.6, 1.1, 0.3]); for (let i = 0; i < 4; i++) k.limb('#6a4d32', [x, 2.1, z], [x + Math.sin(i * 1.57 + r) * 0.5, 3, z + Math.cos(i * 1.57 + r) * 0.5], 0.05, 0.03); }); k.limb('#6a4d32', [1.2, 0, 2.5], [1.2, 2.6, 2.5], 0.09); k.box('#d8d0b4', [1.2, 2.1, 2.5], [0.9, 0.12, 0.12]); k.ball('#d8d0b4', [1.2, 2.75, 2.5], 0.26); for (let i = 0; i < 9; i++) k.limb('#e6cf7a', [-1.2 + i * 0.28, 0, 3.2], [-1.2 + i * 0.28, 0.75, 3.2], 0.04, 0.02); [[-1.4, 2.3]].forEach(([x, z]) => { k.limb('#6a4d32', [x, 0, z], [x, 1.5, z], 0.06); k.cone('#ff8a2b', [x, 1.8, z], 0.16, 0.6, undefined, 'glow'); }); },
  henge(k) { [[-2, 0.1], [0, -0.3], [2, 0.1]].forEach(([x, r]) => k.box('#9a9484', [x, 2, 0], [0.9, 4.2, 0.7], [0, r, 0.02])); k.box('#a8a292', [-1, 4.3, 0], [3, 0.6, 0.8]); k.box('#8f897a', [3.2, 0.4, 1], [2.4, 0.7, 0.8], [0, 0.5, 0.1]); },
  dvergr(k) { k.cyl('#4a5254', [0, 2, 0], 1.1, 1.5, 4, undefined, undefined, 8); k.cyl('#6a4a34', [0, 4.2, 0], 1.7, 1.4, 0.5, undefined, undefined, 8); k.cone('#5a3a2e', [0, 5.6, 0], 1.7, 2, undefined, undefined, 8); for (let i = 0; i < 4; i++) k.ball('#ffcf6a', [Math.sin(i * 1.57) * 1.5, 3.7, Math.cos(i * 1.57) * 1.5], 0.17, undefined, 'glow', 0); k.box('#c9a24a', [0, 1, 1.42], [0.8, 1.7, 0.12]); },
  giantskull(k) { k.ball('#b8b29a', [0, 1.5, 0], [2, 1.7, 2.2]); k.box('#a8a28a', [0, 0.45, 1.5], [1.9, 0.9, 1.6]); [[-0.75], [0.75]].forEach(([x]) => k.ball('#1a1e1c', [x, 1.55, 1.72], [0.48, 0.5, 0.35])); k.cone('#1a1e1c', [0, 0.95, 2.05], 0.22, 0.5); for (let i = -3; i < 4; i++) k.box('#cfc9b0', [i * 0.25, 0.1, 2.25], [0.19, 0.45, 0.2]); },
  mine(k) { k.ball('#333a3a', [0, 1, -0.6], [2.8, 2.4, 2.1]); k.box('#0b0e0e', [0, 1, 1.2], [1.6, 2, 0.4]); [[-1.05], [1.05]].forEach(([x]) => { k.box('#565f60', [x, 1.2, 1.35], [0.5, 2.5, 0.5]); k.ball('#ffcf6a', [x, 2.2, 1.7], 0.14, undefined, 'glow', 0); }); k.box('#667072', [0, 2.6, 1.35], [2.8, 0.45, 0.6]); },
  fortress(k) { k.box('#4a4244', [0, 1.5, 0], [6.4, 3, 0.9]); for (let i = 0; i < 6; i++) k.box('#544b4c', [-2.75 + i * 1.1, 3.25, 0], [0.6, 0.6, 0.9]); [[-3.4], [3.4]].forEach(([x]) => { k.cyl('#3f383a', [x, 2.3, 0], 1.05, 1.25, 4.6, undefined, undefined, 7); for (let i = 0; i < 4; i++) k.cone('#d8d0b4', [x + Math.sin(i * 1.57) * 0.9, 4.9, Math.cos(i * 1.57) * 0.9], 0.13, 1.1); }); k.box('#1a1212', [0, 1.05, 0.42], [1.8, 2.1, 0.2]); k.box('#ff6a1a', [0, 0.95, 0.54], [1.2, 0.07, 0.04], undefined, 'glow'); for (let i = -2; i < 3; i++) k.limb('#7a6a5a', [i * 0.34, 0, 0.56], [i * 0.34, 2, 0.56], 0.06); },
  putrid(k) { k.cyl('#3a2a2a', [0, 0.3, 0], 1.7, 2.3, 0.8, undefined, undefined, 9); k.cyl('#0c0808', [0, 0.72, 0], 1.3, 1.3, 0.04, undefined, undefined, 9); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; k.chain('#d8d0b4', [[Math.sin(a) * 1.8, 0.3, Math.cos(a) * 1.8], [Math.sin(a) * 1.7, 1.7, Math.cos(a) * 1.7], [Math.sin(a) * 0.9, 2.3, Math.cos(a) * 0.9]], 0.13, 0.04); } },
  hall(k) { k.box('#5a4a40', [0, 1.3, 0], [3.3, 2.6, 5]); [1, -1].forEach((d) => { k.box('#6f8290', [d * 1.05, 3.4, 0], [0.22, 3, 5.8], [0, 0, d * 0.72]); k.box('#f6fbfd', [d * 1.18, 3.55, 0], [0.16, 2.7, 5.7], [0, 0, d * 0.72]); k.limb('#7a5f48', [d * 0.2, 4.4, 2.9], [-d * 0.7, 5.4, 3.1], 0.09, 0.05); k.limb('#4a3a30', [d * 1.4, 0, 2.6], [d * 1.4, 2.6, 2.6], 0.16); }); k.box('#ffb45a', [0, 0.95, 2.52], [0.95, 1.9, 0.05], undefined, 'glow'); k.box('#3a2c24', [0, 0.95, 2.56], [0.1, 1.9, 0.05]); },
  gates(k) { k.box('#66798a', [0, 2.4, -0.4], [5, 4.8, 1.2]); [[-2.6], [2.6]].forEach(([x]) => { k.box('#768a9a', [x, 3, 0], [1.3, 6, 1.6]); k.cone('#dceef7', [x, 6.7, 0], 0.95, 1.6, [0, 0.78, 0], undefined, 4); }); k.box('#141c24', [0, 1.8, 0.22], [2.6, 3.6, 0.1]); k.box('#7fd8ff', [0, 1.8, 0.29], [0.09, 3.3, 0.04], undefined, 'glow'); [0.9, 2.1, 3].forEach((y) => k.box('#7fd8ff', [0, y, 0.29], [1.3, 0.06, 0.04], [0, 0, 0.35], 'glow')); },
  memorial(k) { for (let i = 0; i < 5; i++) k.box('#8a9aa6', [(i - 2) * 1.05, 0.9 + (i === 2 ? 0.6 : 0), -Math.abs(i - 2) * -0.3], [0.65, 1.9 + (i === 2 ? 1.2 : 0), 0.35], [0, (2 - i) * 0.18, 0]); k.box('#d9c4ff', [0, 1.5, 0.2], [0.09, 1.7, 0.03], undefined, 'glow'); k.cyl('#6f7f8a', [0, 0.35, 1.5], 0.55, 0.7, 0.7, undefined, undefined, 7); k.cone('#b89aff', [0, 0.95, 1.5], 0.25, 0.7, undefined, 'glow'); },
  ship(k) { const w = '#7a5636'; for (let i = 0; i < 3; i++) k.chain(i % 2 ? '#8a6440' : w, [[0, 1.5 - i * 0.12, -3.6], [0.95 - i * 0.22, 0.75 - i * 0.28, -2], [1.15 - i * 0.25, 0.6 - i * 0.28, 0], [0.95 - i * 0.22, 0.75 - i * 0.28, 2], [0, 1.7 - i * 0.12, 3.6]], 0.16), k.chain(i % 2 ? '#8a6440' : w, [[0, 1.5 - i * 0.12, -3.6], [-0.95 + i * 0.22, 0.75 - i * 0.28, -2], [-1.15 + i * 0.25, 0.6 - i * 0.28, 0], [-0.95 + i * 0.22, 0.75 - i * 0.28, 2], [0, 1.7 - i * 0.12, 3.6]], 0.16); k.box('#6a4a2f', [0, 0.25, 0], [1.9, 0.12, 5]); k.chain(w, [[0, 1.6, 3.5], [0, 2.7, 3.95], [0, 3, 3.6]], 0.16, 0.12); k.limb(w, [0, 0.2, 0], [0, 5.2, 0], 0.11, 0.07); k.limb(w, [-1.9, 4.6, 0.1], [1.9, 4.6, 0.1], 0.07); for (let i = 0; i < 6; i++) k.box(i % 2 ? '#b8392f' : '#ece2c8', [-1.5 + i * 0.6, 3.2, 0.28], [0.6, 2.7, 0.06], [0.08, 0, 0]); for (let i = 0; i < 4; i++) [1, -1].forEach((d) => k.cyl(i % 2 ? '#b8392f' : '#d8a63a', [d * 1.32, 0.95, -1.5 + i], 0.36, 0.36, 0.07, [0, 0, Math.PI / 2], undefined, 10)); },
  berg(k) { k.cone('#cfe8f4', [0, 0.9, 0], 2.2, 3.6, [0.1, 0, 0.1], undefined, 6); k.cone('#e6f5fb', [1.4, 0.3, 0.6], 1.2, 2, [0, 0, -0.2], undefined, 5); },
};
/** [maker, x, z, rotation, scale, name, note] */
export const MARKS = {
  meadows: [['altar', 0, -9, 0, 1.15, "Eikthyr's altar", 'Hang two deer trophies to summon him.'], ['house', -14.5, 1, 0.6, 1.1, 'Abandoned house', 'Check the rafters for a bee nest: it gives you a queen bee.'], ['stones', 14.5, 0.5, 0, 0.95, 'Stone circle', 'Sometimes hides a runestone or buried treasure.']],
  blackforest: [['burial', -14.5, 0.5, 0.6, 1.05, 'Burial Chambers', 'Skeleton dungeon. The red stands inside hold surtling cores.'], ['tower', 15, 0, 0, 1.05, 'Abandoned outpost', 'Greydwarfs or skeletons, and usually a chest.'], ['altar', 0, -10.5, 0, 1.3, "The Elder's altar", 'Burn three ancient seeds.']],
  swamp: [['crypt', -13.5, -2.5, 0.5, 1.05, 'Sunken Crypt', 'Opens with the swamp key. Muddy scrap piles inside are your iron.'], ['geyser', 14, 0.5, 0, 1, 'Fire geyser', 'Spawns surtlings. Dig it below water and they die for you.']],
  mountain: [['cabin', -14.5, 2.5, 0.7, 1, 'Abandoned cabin', 'Shelter from the cold, often with onion seeds in a chest.'], ['frostcave', 14.5, 1.5, -0.6, 1.1, 'Frost Cave', 'Ulvs, cultists and bats. Source of Fenris hair and red jute.'], ['nest', 2, -8.5, 0, 1.3, 'Drake nest', 'Dragon eggs weigh 200 each. Three summon Moder.']],
  plains: [['village', -12.5, -5, 0.4, 1.15, 'Fuling village', 'Barley, flax and totems, guarded by everyone at once.'], ['henge', 2.5, -13, 0, 1.15, 'Stonehenge', 'Often holds a marker that shows where Yagluth is.']],
  mistlands: [['dvergr', -14.5, 0, 0.4, 1.05, 'Dvergr tower', 'Neutral guards. Do not hit anything they own.'], ['giantskull', 14.5, -1, -0.6, 1.1, 'Giant remains', 'Mine for black marble and soft tissue. Ticks nearby.'], ['mine', 1.5, -11.5, 0, 1.15, 'Infested Mine', 'Black cores and Sealbreaker fragments, full of seekers.']],
  ashlands: [['fortress', 0, -10.5, 0, 1.15, 'Charred Fortress', 'Break in with a catapult or ram. Gems, molten cores, bell fragments.'], ['putrid', -15.5, 2.5, 0, 0.95, 'Putrid Hole', 'A morgen sleeps at the bottom.']],
  deepnorth: [['gates', 1.5, -12.5, 0, 1.05, 'Gates of Mörkhalla', 'Jotun dungeon. Opens with an Intricate Key.'], ['hall', 15, -1.5, -0.7, 0.95, 'Deserted great hall', 'The hole in the floor leads down to the Winding Tunnels.'], ['memorial', -14.5, 4, 0.7, 0.9, 'Ancestral Memorial', 'Dig here for moulds. The altar calls Fallen Warriors.'], ['berg', -21, 15, 0, 0.9], ['berg', 23, 11, 1, 0.75]],
  ocean: [['ship', 9.5, 8.5, -0.8, 1.15, 'Longship', 'Fast enough to outrun a serpent with the wind behind it.']],
};
export function landmarks(id) {
  const g = new THREE.Group();
  for (const [make, x, z, rot, s, name, note] of MARKS[id]) {
    const k = K(); LM[make](k); const o = k.build(); o.position.set(x, Math.max(height(id, x, z), id === 'ocean' || make === 'berg' ? -0.15 : -0.2), z); o.rotation.y = rot; o.scale.setScalar(s);
    o.traverse((m) => { if (m.isMesh) m.receiveShadow = true; }); if (name) o.userData.place = { name, note }; o.userData.make = make; g.add(o);
  }
  const pool = (list, color, y, glow) => list.forEach(([x, z, r]) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r * 1.2, 24), glow ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshStandardMaterial({ color, roughness: 0.12, metalness: 0.1 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); g.add(m); });
  if (id === 'ashlands') pool(LAVA, '#ff6a1c', 0.62, true); if (id === 'plains') pool(TAR, '#0d0b0c', 0.75); if (id === 'deepnorth') pool(POND, '#a8d8ec', 0.78);
  if (id === 'swamp') { const m = new THREE.Mesh(new THREE.CircleGeometry(R - 1.5, 40), new THREE.MeshStandardMaterial({ color: '#3b3a20', roughness: 0.2, transparent: true, opacity: 0.86 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.09; g.add(m); }
  return g;
}
export { lamp };
