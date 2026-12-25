// Low-poly models built from primitives. Everything here is original geometry; no game assets.
import * as THREE from 'three';
import { mergeGeometries } from './../vendor/three/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0.02 });
const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
const jelly = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.25, transparent: true, opacity: 0.78 });
const MATS = { solid, glow, jelly };

/** Collects coloured primitives into named, pivoted parts, then merges each part to one mesh per material. */
export class Kit {
  constructor() { this.parts = {}; this.pivots = {}; this.cur = 'body'; this.mat = 'solid'; this.seed = 1; }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  part(name, x = 0, y = 0, z = 0) { this.cur = name; if (!this.pivots[name]) this.pivots[name] = V(x, y, z); return this; }
  put(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], mat = this.mat) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V(...scale)));
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) {
      const k = mat === 'glow' ? 1 : 0.93 + this.rnd() * 0.14;
      for (let j = 0; j < 3; j++) { a[(i + j) * 3] = c.r * k; a[(i + j) * 3 + 1] = c.g * k; a[(i + j) * 3 + 2] = c.b * k; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (mat !== 'glow') g.computeVertexNormals();
    ((this.parts[this.cur] ||= {})[mat] ||= []).push(g);
    return this;
  }
  ball(c, p, s, rot, mat, detail = 1) { return this.put(new THREE.IcosahedronGeometry(1, detail), c, p, rot, Array.isArray(s) ? s : [s, s, s], mat); }
  box(c, p, s, rot, mat) { return this.put(new THREE.BoxGeometry(1, 1, 1), c, p, rot, s, mat); }
  cone(c, p, r, h, rot, mat, seg = 6) { return this.put(new THREE.ConeGeometry(r, h, seg), c, p, rot, [1, 1, 1], mat); }
  cyl(c, p, r1, r2, h, rot, mat, seg = 7) { return this.put(new THREE.CylinderGeometry(r1, r2, h, seg), c, p, rot, [1, 1, 1], mat); }
  /** Tapered limb between two points. */
  limb(c, a, b, r1, r2 = r1, mat, seg = 6) {
    const A = V(...a), B = V(...b), d = B.clone().sub(A), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
    return this.put(new THREE.CylinderGeometry(r2, r1, d.length(), seg), c, A.add(B).multiplyScalar(0.5).toArray(), [e.x, e.y, e.z], [1, 1, 1], mat);
  }
  /** Chain of limbs. */
  chain(c, pts, r1, r2 = r1, mat) {
    for (let i = 0; i < pts.length - 1; i++) { const f = i / (pts.length - 1), g = (i + 1) / (pts.length - 1); this.limb(c, pts[i], pts[i + 1], r1 + (r2 - r1) * f, r1 + (r2 - r1) * g, mat); }
    return this;
  }
  eyes(c, x, y, z, s = 0.05) { this.ball(c, [x, y, z], s, undefined, 'glow', 0); return this.ball(c, [-x, y, z], s, undefined, 'glow', 0); }
  geometry() { // single static geometry, for instancing
    const all = Object.values(this.parts).flatMap((m) => Object.values(m).flat());
    return mergeGeometries(all.map((g) => { if (!g.attributes.normal) g.computeVertexNormals(); return g; }));
  }
  build() {
    const root = new THREE.Group(); root.userData.parts = {};
    for (const [n, mats] of Object.entries(this.parts)) {
      const holder = new THREE.Group(), pv = this.pivots[n] || V(0, 0, 0);
      holder.position.copy(pv); root.add(holder); root.userData.parts[n] = holder;
      for (const [m, gs] of Object.entries(mats)) {
        const g = mergeGeometries(gs.map((x) => { if (!x.attributes.normal) x.computeVertexNormals(); return x; }));
        g.translate(-pv.x, -pv.y, -pv.z);
        const mesh = new THREE.Mesh(g, MATS[m]); mesh.castShadow = m === 'solid'; holder.add(mesh);
      }
    }
    return root;
  }
}
const both = (f) => { f(1, 'L'); f(-1, 'R'); };

/* ---------- held things ---------- */
function hold(k, w, x, y, z, s = 1, metal = '#9aa3a6') {
  const wood = '#6b4a2f';
  const f = {
    sword: () => { k.limb(wood, [x, y - 0.1 * s, z], [x, y + 0.1 * s, z + 0.03 * s], 0.035 * s); k.box('#5a4630', [x, y + 0.12 * s, z + 0.04 * s], [0.24 * s, 0.05 * s, 0.08 * s]); k.box(metal, [x, y + 0.62 * s, z + 0.14 * s], [0.1 * s, 1 * s, 0.035 * s], [0.16, 0, 0]); },
    axe: () => { k.limb(wood, [x, y - 0.3 * s, z], [x, y + 0.75 * s, z + 0.1 * s], 0.035 * s); k.box(metal, [x, y + 0.65 * s, z + 0.22 * s], [0.05 * s, 0.32 * s, 0.28 * s], [0.1, 0, 0]); },
    greataxe: () => { k.limb(wood, [x, y - 0.6 * s, z], [x, y + 1.1 * s, z + 0.1 * s], 0.045 * s); k.box(metal, [x, y + 0.95 * s, z + 0.3 * s], [0.06 * s, 0.5 * s, 0.36 * s]); k.box(metal, [x, y + 0.95 * s, z - 0.15 * s], [0.06 * s, 0.36 * s, 0.24 * s]); },
    club: () => k.limb(wood, [x, y - 0.1 * s, z], [x, y + 0.75 * s, z + 0.2 * s], 0.05 * s, 0.13 * s),
    log: () => k.limb('#5b4632', [x, y - 0.6 * s, z - 0.1], [x, y + 1.7 * s, z + 0.7 * s], 0.14 * s, 0.26 * s),
    mace: () => { k.limb(wood, [x, y - 0.1 * s, z], [x, y + 0.6 * s, z + 0.1 * s], 0.035 * s); k.ball(metal, [x, y + 0.68 * s, z + 0.11 * s], 0.16 * s, undefined, undefined, 0); },
    spear: () => { k.limb(wood, [x, y - 0.7 * s, z], [x, y + 1.0 * s, z], 0.03 * s); k.cone(metal, [x, y + 1.14 * s, z], 0.07 * s, 0.3 * s); },
    bow: () => k.chain(wood, [[x, y - 0.6 * s, z - 0.12 * s], [x, y - 0.3 * s, z + 0.1 * s], [x, y, z + 0.16 * s], [x, y + 0.3 * s, z + 0.1 * s], [x, y + 0.6 * s, z - 0.12 * s]], 0.03 * s),
    staff: () => { k.limb(wood, [x, y - 0.7 * s, z], [x, y + 0.9 * s, z], 0.035 * s); k.ball(metal, [x, y + 1 * s, z], 0.12 * s, undefined, 'glow', 0); },
    torch: () => { k.limb(wood, [x, y - 0.1 * s, z], [x, y + 0.5 * s, z + 0.1 * s], 0.04 * s); k.cone('#ff8a2b', [x, y + 0.68 * s, z + 0.13 * s], 0.1 * s, 0.34 * s, undefined, 'glow'); },
    crossbow: () => { k.box(wood, [x, y, z + 0.25 * s], [0.08 * s, 0.08 * s, 0.7 * s]); k.box('#8a8f90', [x, y, z + 0.5 * s], [0.7 * s, 0.04 * s, 0.06 * s]); },
  };
  f[w]?.();
}

/* ---------- two-legged ---------- */
function biped(o) {
  const k = new Kit(), s = {
    leg: 0.8, torso: 0.7, w: 0.3, arm: 0.75, limb: 0.09, head: 0.2, skin: '#8a7a60', hunch: 0, eye: null, depth: 0.7, ...o,
  };
  const hip = s.float ? s.float : s.leg, sh = hip + s.torso, dark = s.dark || s.skin, fz = s.hunch;
  k.part('body');
  if (s.ribs) {
    k.limb(s.skin, [0, hip, 0], [0, sh, fz], 0.05 * s.w * 4);
    for (let i = 0; i < 3; i++) k.put(new THREE.TorusGeometry(s.w * (0.72 - i * 0.08), 0.03, 4, 8), s.skin, [0, sh - 0.1 - i * s.torso * 0.22, fz * (1 - i * 0.25)], [Math.PI / 2, 0, 0], [1, 0.7, 1]);
    k.box(s.skin, [0, sh, fz], [s.w * 1.9, 0.07, 0.1]); k.box(s.skin, [0, hip, 0], [s.w * 1.2, 0.13, 0.16]);
  } else {
    k.cyl(s.shirt || s.skin, [0, hip + s.torso * 0.5, fz * 0.5], s.w * 1.15, s.w * (s.belly || 0.85), s.torso, [Math.atan2(fz, s.torso), 0, 0], undefined, 8);
    k.ball(s.shirt || s.skin, [0, sh - s.w * 0.12, fz], [s.w * 1.25, s.w * 0.6, s.w * s.depth * 1.1]);
    if (s.belly > 1) k.ball(s.skin, [0, hip + s.torso * 0.35, fz * 0.4 + s.w * 0.25], [s.w * s.belly, s.torso * 0.45, s.w * s.belly * 0.9]);
  }
  if (s.kilt) k.cyl(s.kilt, [0, hip - s.leg * 0.12, 0], s.w * 0.95, s.w * 1.2, s.leg * 0.45, undefined, undefined, 8);
  if (s.robe) k.cyl(s.robe, [0, hip / 2 + 0.05, 0], s.w * 0.9, s.w * 1.7, hip, undefined, undefined, 8);
  if (s.pauldron) both((d) => k.ball(s.pauldron, [d * s.w * 1.3, sh + 0.02, fz], [s.w * 0.55, s.w * 0.42, s.w * 0.55]));
  if (s.belt) k.cyl(s.belt, [0, hip + 0.03, 0], s.w * 0.98, s.w * 0.98, 0.09, undefined, undefined, 8);
  if (s.moss) for (let i = 0; i < 9; i++) { const a = i * 2.4; k.cone(s.moss, [Math.sin(a) * s.w * 1.05, sh - (i % 3) * s.torso * 0.25, fz + Math.cos(a) * s.w * 0.9], s.w * 0.32, s.w * 0.8, [Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1]); }
  if (s.cape) k.box(s.cape, [0, sh - s.torso * 0.75, fz - s.w * 1.05], [s.w * 2.1, s.torso * 1.7, 0.05], [0.14, 0, 0]);
  if (s.tail) k.chain(s.skin, [[0, hip, -s.w * 0.6], [0, hip - 0.2, -s.w * 2], [0, hip - 0.3, -s.w * 3.2]], s.w * 0.3, 0.03);
  // head
  const hy = sh + s.head * (s.neck ?? 0.95), hz = fz * 1.25 + s.head * 0.2;
  k.part('head', 0, sh, fz);
  k.ball(s.face || s.skin, [0, hy, hz], [s.head * 0.9, s.head, s.head * 0.95]);
  if (s.snout) { k.box(s.face || s.skin, [0, hy - s.head * 0.2, hz + s.head * 1.1], [s.head * 0.8, s.head * 0.6, s.head * 1.3]); k.box('#2a2220', [0, hy - s.head * 0.02, hz + s.head * 1.76], [s.head * 0.4, s.head * 0.25, s.head * 0.1]); }
  if (s.nose) k.ball(s.nose === true ? s.skin : s.nose, [0, hy - s.head * 0.1, hz + s.head * 1.05], [s.head * 0.28, s.head * 0.34, s.head * 0.45]);
  if (s.jaw) k.box(s.jaw, [0, hy - s.head * 0.75, hz + s.head * 0.35], [s.head * 1.1, s.head * 0.45, s.head * 0.9]);
  if (s.eye) k.eyes(s.eye, s.head * 0.38, hy + s.head * 0.12, hz + s.head * (s.snout ? 0.85 : 0.86), s.head * (s.eyeSize || 0.17));
  if (s.ears) both((d) => k.cone(s.skin, [d * s.head * (s.ears === 'up' ? 0.5 : 1.25), hy + s.head * (s.ears === 'up' ? 1.1 : 0.2), hz], s.head * 0.28, s.head * 1.05, s.ears === 'up' ? undefined : [0, 0, -d * 1.35]));
  if (s.beard) k.cone(s.beard, [0, hy - s.head * 1.05, hz + s.head * 0.5], s.head * 0.7, s.head * 1.7, [Math.PI, 0, 0]);
  if (s.hair) { k.ball(s.hair, [0, hy + s.head * 0.35, hz - s.head * 0.3], [s.head, s.head * 0.85, s.head * 0.95]); if (s.longHair) both((d) => k.box(s.hair, [d * s.head * 0.8, hy - s.head * 0.7, hz - s.head * 0.2], [s.head * 0.35, s.head * 2, s.head * 0.7])); }
  if (s.helm) { k.cyl(s.helm, [0, hy + s.head * 0.5, hz], s.head * 0.55, s.head * 1.08, s.head * 0.9, undefined, undefined, 8); k.box(s.helm, [0, hy, hz + s.head * 0.95], [s.head * 0.18, s.head * 0.8, s.head * 0.12]); }
  if (s.hood) { k.cone(s.hood, [0, hy + s.head * 0.45, hz - s.head * 0.25], s.head * 1.35, s.head * 2.4, [-0.25, 0, 0], undefined, 8); }
  if (s.horns) both((d) => k.chain(s.horns, [[d * s.head * 0.7, hy + s.head * 0.5, hz], [d * s.head * 1.5, hy + s.head * 0.9, hz], [d * s.head * 1.7, hy + s.head * 1.9, hz + s.head * 0.2]], s.head * 0.22, 0.02));
  if (s.crown) for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; k.cone(s.crown, [Math.sin(a) * s.head * 0.85, hy + s.head * 1.05, hz + Math.cos(a) * s.head * 0.85], s.head * 0.2, s.head * 0.85); }
  if (s.branches) for (let i = 0; i < 7; i++) { const a = i * 0.9 - 2.7; k.chain(s.branches, [[Math.sin(a) * s.head * 0.5, hy + s.head * 0.6, hz], [Math.sin(a) * s.head * 1.4, hy + s.head * (1.6 + i % 2 * 0.6), hz - 0.1], [Math.sin(a) * s.head * 2.1, hy + s.head * (2.4 + i % 3 * 0.4), hz]], s.head * 0.16, 0.02); }
  if (s.flame) for (let i = 0; i < 5; i++) k.cone(i % 2 ? '#ffd45a' : s.flame, [(i - 2) * s.head * 0.4, hy + s.head * (1.1 + (i === 2 ? 0.4 : 0)), hz - 0.02], s.head * 0.35, s.head * 1.3, undefined, 'glow');
  // limbs
  if (!s.float) both((d, n) => {
    k.part('leg' + n, d * s.w * 0.55, hip, 0);
    k.limb(s.pants || dark, [d * s.w * 0.55, hip, 0], [d * s.w * 0.65, hip * 0.5, 0.05], s.limb * 1.35, s.limb);
    k.limb(s.boot || s.pants || dark, [d * s.w * 0.65, hip * 0.5, 0.05], [d * s.w * 0.65, 0.06, 0], s.limb, s.limb * 0.85);
    k.box(s.boot || dark, [d * s.w * 0.65, 0.05, s.limb * 0.7], [s.limb * 1.9, 0.1, s.limb * 3.2]);
  });
  both((d, n) => {
    const sx = d * s.w * 1.3, ex = d * (s.w * 1.5 + 0.02), ey = sh - s.arm * 0.5, hx = ex, hyy = sh - s.arm * (s.reach ?? 0.92), hzz = fz + s.arm * 0.28;
    k.part('arm' + n, sx, sh, fz);
    k.limb(s.sleeve || s.skin, [sx, sh, fz], [ex, ey, fz + 0.02], s.limb * (s.armBulk || 1.15), s.limb);
    k.limb(s.skin, [ex, ey, fz + 0.02], [hx, hyy, hzz], s.limb, s.limb * (s.fist || 1));
    k.ball(s.skin, [hx, hyy, hzz], s.limb * 1.35 * (s.fist || 1), undefined, undefined, 0);
    if (s.claws) for (let i = -1; i < 2; i++) k.cone(s.claws, [hx + i * s.limb * 0.8, hyy - s.limb * 1.6, hzz + s.limb * 0.6], s.limb * 0.32, s.limb * 2.6, [Math.PI - 0.3, 0, 0], undefined, 4);
    const w = n === 'R' ? s.weapon : s.off;
    if (w === 'shield') { k.cyl(s.shieldC || '#7a4a34', [hx + d * 0.08, hyy + 0.1, hzz + 0.08], 0.36 * (s.wS || 1), 0.36 * (s.wS || 1), 0.06, [Math.PI / 2, 0, d * 0.4], undefined, 12); k.ball('#8b8f8c', [hx + d * 0.1, hyy + 0.1, hzz + 0.13], 0.09); } else if (w) hold(k, w, hx, hyy, hzz + 0.03, s.wS || 1, s.metal);
  });
  s.more?.(k, { hip, sh, hy, hz, ...s });
  return k;
}

/* ---------- four-legged ---------- */
function quad(o) {
  const s = { len: 0.9, w: 0.28, h: 0.55, leg: 0.5, limb: 0.07, head: 0.2, c: '#7a5a3c', neck: 0.25, neckY: 0.15, ...o }, k = new Kit(), y = s.leg + s.h * 0.45, dark = s.dark || s.c, belly = s.belly || s.c;
  k.part('body');
  k.ball(s.c, [0, y, 0], [s.w, s.h * 0.5, s.len * 0.55], undefined, undefined, 1);
  k.ball(s.c, [0, y + s.h * (s.hump || 0.06), s.len * 0.3], [s.w * 1.08, s.h * 0.55, s.len * 0.32]);
  k.ball(belly, [0, y - s.h * 0.15, 0], [s.w * 0.88, s.h * 0.42, s.len * 0.48]);
  if (s.mane) for (let i = 0; i < 8; i++) k.cone(s.mane, [((i % 3) - 1) * s.w * 0.5, y + s.h * 0.5, s.len * (0.55 - i * 0.12)], s.w * 0.35, s.h * 0.55, [-0.5, 0, ((i % 3) - 1) * -0.5]);
  if (s.shag) for (let i = 0; i < 16; i++) { const d = i % 2 ? 1 : -1; k.cone(s.shag, [d * s.w * 0.92, y - s.h * 0.2, s.len * (0.45 - Math.floor(i / 2) * 0.125)], s.w * 0.28, s.h * 0.75, [Math.PI, 0, d * 0.15]); }
  if (s.ribsC) for (let i = 0; i < 4; i++) k.put(new THREE.TorusGeometry(s.w * 1.02, 0.04 * s.len, 4, 9), s.ribsC, [0, y, s.len * (0.35 - i * 0.18)], undefined, [1, s.h * 0.55 / s.w, 1]);
  if (s.spikes) for (let i = 0; i < 7; i++) k.cone(s.spikes, [0, y + s.h * 0.62, s.len * (0.5 - i * 0.16)], s.w * 0.2, s.h * 0.6, [-0.5, 0, 0], undefined, 4);
  // tail
  if (s.tail === 'bushy') k.limb(s.c, [0, y + s.h * 0.2, -s.len * 0.5], [0, y - s.h * 0.35, -s.len * 0.92], s.w * 0.3, s.w * 0.12);
  else if (s.tail === 'long') k.chain(s.c, [[0, y, -s.len * 0.45], [0, y - s.h * 0.2, -s.len * 0.85], [0, y - s.h * 0.4, -s.len * 1.35]], s.w * 0.55, 0.04);
  else if (s.tail !== 'none') k.limb(dark, [0, y + s.h * 0.25, -s.len * 0.52], [0, y, -s.len * 0.62], 0.03 + s.w * 0.06, 0.02);
  // head
  const nz = s.len * 0.5, hz = nz + s.neck, hy = y + s.h * 0.1 + s.neckY;
  k.part('head', 0, y + s.h * 0.1, nz * 0.8);
  k.limb(s.c, [0, y + s.h * 0.1, nz * 0.7], [0, hy, hz], s.w * 0.72, s.head * 0.75);
  k.ball(s.face || s.c, [0, hy, hz], [s.head * 0.85, s.head * 0.85, s.head]);
  const sl = s.snout || 1.2;
  k.limb(s.face || s.c, [0, hy - s.head * 0.15, hz + s.head * 0.4], [0, hy - s.head * 0.35, hz + s.head * (0.6 + sl)], s.head * 0.6, s.head * 0.38);
  k.ball('#241d1b', [0, hy - s.head * 0.3, hz + s.head * (0.65 + sl)], s.head * 0.24, undefined, undefined, 0);
  k.eyes(s.eye || '#1b1412', s.head * 0.55, hy + s.head * 0.25, hz + s.head * 0.62, s.head * 0.15);
  if (s.ears !== 0) both((d) => k.cone(s.c, [d * s.head * 0.6, hy + s.head * 0.9, hz - s.head * 0.2], s.head * 0.25, s.head * (s.ears || 0.7), [0, 0, -d * 0.35], undefined, 4));
  if (s.jaw) k.box(s.jaw, [0, hy - s.head * 0.8, hz + s.head * 0.8], [s.head * 0.8, s.head * 0.25, s.head * 1.5], [0.2, 0, 0]);
  if (s.tusks) both((d) => k.cone(s.tusks, [d * s.head * 0.45, hy - s.head * 0.25, hz + s.head * 1.3], s.head * 0.12, s.head * 0.75, [0.3, 0, -d * 0.4], undefined, 4));
  if (s.antler) both((d) => {
    const c = s.antler, u = s.head * (s.antlerS || 1), bx = d * s.head * 0.4, by = hy + s.head * 0.7;
    k.chain(c, [[bx, by, hz], [bx + d * u * 0.9, by + u * 1.2, hz - u * 0.4], [bx + d * u * 1.5, by + u * 2.8, hz - u * 0.1]], u * 0.16, 0.02);
    [[0.75, 1.0, 0.8], [1.1, 1.8, 0.9], [0.95, 1.4, -0.9]].forEach(([a, b, z]) => k.limb(c, [bx + d * u * a, by + u * b, hz - u * 0.3], [bx + d * u * (a + 0.35), by + u * (b + 0.8), hz + u * z * 0.7], u * 0.1, 0.015));
  });
  if (s.palm) both((d) => { const u = s.head; k.limb(s.palm, [d * u * 0.5, hy + u * 0.6, hz], [d * u * 1.7, hy + u * 1.0, hz], u * 0.18, u * 0.2); k.box(s.palm, [d * u * 2.5, hy + u * 1.7, hz - u * 0.1], [u * 1.7, u * 1.1, u * 0.18], [0.3, 0, d * 0.5]); for (let i = 0; i < 4; i++) k.cone(s.palm, [d * u * (1.9 + i * 0.5), hy + u * (2.1 + i * 0.28), hz], u * 0.13, u * 0.9, [0.2, 0, -d * 0.1 * i], undefined, 4); });
  if (s.horns) both((d) => k.chain(s.horns, [[d * s.head * 0.7, hy + s.head * 0.5, hz], [d * s.head * 1.7, hy + s.head * 0.6, hz + 0.1 * s.head], [d * s.head * 1.9, hy + s.head * 1.5, hz + s.head * 0.7]], s.head * 0.26, 0.03));
  // legs
  [['L', 1], ['R', -1]].forEach(([n, d]) => [['F', 1], ['B', -1]].forEach(([m, e]) => {
    const x = d * s.w * 0.68, z = e * s.len * 0.34;
    k.part('leg' + n + m, x, s.leg, z);
    k.limb(s.c, [x, s.leg + s.h * 0.15, z], [x * 1.05, s.leg * 0.45, z - e * 0.04], s.limb * 1.6, s.limb);
    k.limb(dark, [x * 1.05, s.leg * 0.45, z - e * 0.04], [x * 1.05, 0.04, z], s.limb, s.limb * 0.8);
    k.box(s.hoof || dark, [x * 1.05, 0.05, z + s.limb * 0.4], [s.limb * 2, 0.1, s.limb * 2.6]);
    if (s.claws) for (let i = -1; i < 2; i++) k.cone(s.claws, [x * 1.05 + i * s.limb * 0.7, 0.05, z + s.limb * 2], s.limb * 0.25, s.limb * 1.4, [Math.PI / 2, 0, 0], undefined, 4);
  }));
  s.more?.(k, { y, hy, hz, ...s });
  return k;
}

/* ---------- soft, winged, crawling ---------- */
function blob(o) {
  const s = { r: 0.55, c: '#6f8f3a', core: '#c8e06a', drips: 7, ...o }, k = new Kit(); k.part('body'); k.mat = s.opaque ? 'solid' : 'jelly';
  k.ball(s.c, [0, s.r * 0.72, 0], [s.r, s.r * 0.75, s.r], undefined, undefined, 2);
  for (let i = 0; i < s.drips; i++) { const a = i / s.drips * 6.28, r = s.r * (0.75 + (i % 3) * 0.14); k.ball(s.c, [Math.sin(a) * r, s.r * 0.2, Math.cos(a) * r], [s.r * 0.36, s.r * 0.22, s.r * 0.36]); }
  k.mat = 'solid';
  k.ball(s.core, [s.r * 0.1, s.r * 0.7, 0], s.r * 0.34, undefined, 'glow', 0);
  for (let i = 0; i < 5; i++) k.ball(s.bits || s.core, [Math.sin(i * 2.1) * s.r * 0.6, s.r * (0.45 + i * 0.16), Math.cos(i * 1.7) * s.r * 0.6], s.r * 0.12, undefined, undefined, 0);
  s.more?.(k, s);
  return k;
}
function bird(o) {
  const s = { r: 0.16, c: '#ddd', wing: '#aaa', span: 0.6, beak: '#d8a03a', ...o }, k = new Kit(), y = s.y ?? s.r * 2.2;
  k.part('body'); k.ball(s.c, [0, y, 0], [s.r * 0.85, s.r * 0.8, s.r * 1.6]);
  k.ball(s.head || s.c, [0, y + s.r * 0.75, s.r * 1.6], s.r * 0.62); k.cone(s.beak, [0, y + s.r * 0.65, s.r * 2.5], s.r * 0.24, s.r * 1.1, [Math.PI / 2, 0, 0], undefined, 4);
  k.eyes(s.eye || '#111', s.r * 0.35, y + s.r * 0.95, s.r * 2, s.r * 0.12);
  k.cone(s.wing, [0, y, -s.r * 2], s.r * 0.7, s.r * 1.6, [Math.PI / 2, 0, 0], undefined, 4);
  if (s.feet !== 0) both((d) => k.limb(s.beak, [d * s.r * 0.4, y - s.r * 0.6, 0], [d * s.r * 0.4, y - s.r * 2, s.r * 0.2], s.r * 0.12, s.r * 0.08));
  both((d, n) => { k.part('wing' + n, d * s.r * 0.6, y + s.r * 0.25, 0); k.box(s.wing, [d * (s.r * 0.6 + s.span * 0.27), y + s.r * 0.3, 0], [s.span * 0.55, s.r * 0.2, s.r * 1.7]); k.box(s.wing, [d * (s.r * 0.6 + s.span * 0.75), y + s.r * 0.3, -s.r * 0.35], [s.span * 0.5, s.r * 0.14, s.r * 1.1], [0, d * 0.3, 0]); });
  s.more?.(k, { ...s, y });
  return k;
}
function dragon(o) {
  const s = { S: 1, c: '#5f86a8', belly: '#c4d8e2', wing: '#3e5f80', eye: '#aef', y: 1.2, legs: false, ...o }, k = new Kit(), u = s.S, y = s.y;
  k.part('body');
  k.ball(s.c, [0, y, 0], [0.32 * u, 0.32 * u, 0.7 * u]); k.ball(s.belly, [0, y - 0.09 * u, 0.05 * u], [0.27 * u, 0.27 * u, 0.6 * u]);
  k.chain(s.c, [[0, y, -0.5 * u], [0, y - 0.1 * u, -1.1 * u], [0, y + 0.02 * u, -1.7 * u], [0, y + 0.18 * u, -2.2 * u]], 0.22 * u, 0.03);
  for (let i = 0; i < 7; i++) k.cone(s.wing, [0, y + 0.33 * u - i * 0.03 * u, (0.4 - i * 0.3) * u], 0.06 * u, 0.26 * u, [-0.5, 0, 0], undefined, 4);
  both((d) => k.limb(s.c, [d * 0.2 * u, y - 0.2 * u, -0.1 * u], [d * 0.25 * u, y - 0.6 * u, 0.1 * u], 0.1 * u, 0.05 * u));
  if (s.legs) both((d) => { k.limb(s.c, [d * 0.25 * u, y - 0.1 * u, -0.2 * u], [d * 0.4 * u, 0.1, 0], 0.17 * u, 0.1 * u); k.box(s.wing, [d * 0.4 * u, 0.07, 0.1 * u], [0.26 * u, 0.14, 0.4 * u]); });
  k.part('head', 0, y + 0.1 * u, 0.5 * u);
  k.chain(s.c, [[0, y + 0.08 * u, 0.5 * u], [0, y + 0.4 * u, 0.85 * u], [0, y + 0.62 * u, 1.05 * u]], 0.2 * u, 0.13 * u);
  k.ball(s.c, [0, y + 0.66 * u, 1.15 * u], [0.17 * u, 0.15 * u, 0.23 * u]); k.box(s.c, [0, y + 0.63 * u, 1.45 * u], [0.18 * u, 0.11 * u, 0.4 * u]); k.box(s.belly, [0, y + 0.53 * u, 1.4 * u], [0.15 * u, 0.05 * u, 0.36 * u], [0.12, 0, 0]);
  k.eyes(s.eye, 0.13 * u, y + 0.73 * u, 1.27 * u, 0.035 * u); both((d) => k.cone(s.wing, [d * 0.11 * u, y + 0.84 * u, 1.02 * u], 0.05 * u, 0.34 * u, [-0.8, 0, 0], undefined, 4));
  both((d, n) => {
    k.part('wing' + n, d * 0.22 * u, y + 0.15 * u, 0.1 * u);
    k.limb(s.c, [d * 0.2 * u, y + 0.15 * u, 0.15 * u], [d * 0.95 * u, y + 0.5 * u, 0.2 * u], 0.08 * u, 0.05 * u); k.limb(s.c, [d * 0.95 * u, y + 0.5 * u, 0.2 * u], [d * 1.9 * u, y + 0.35 * u, -0.1 * u], 0.05 * u, 0.02 * u);
    k.box(s.wing, [d * 0.62 * u, y + 0.28 * u, -0.2 * u], [0.85 * u, 0.025, 0.8 * u], [0.05, 0, d * 0.42]); k.box(s.wing, [d * 1.4 * u, y + 0.38 * u, -0.28 * u], [0.85 * u, 0.025, 0.7 * u], [0.05, -d * 0.3, -d * 0.15]);
  });
  s.more?.(k, s);
  return k;
}
function serpent(o) {
  const s = { S: 1, c: '#3c6a5c', belly: '#9fb79a', fin: '#24463e', eye: '#ffd45a', ...o }, k = new Kit(), u = s.S;
  const pts = [[0, -0.5, -3.4], [0, 0.35, -2.7], [0, 0.75, -2.1], [0, 0.1, -1.4], [0, -0.5, -0.9], [0, 0.1, -0.35], [0, 0.95, 0], [0, 1.55, 0.35]].map((p) => p.map((v) => v * u));
  k.part('body'); k.chain(s.c, pts.slice(0, 6), 0.1 * u, 0.32 * u); pts.slice(1, 6).forEach((p, i) => k.ball(s.c, p, (0.16 + i * 0.045) * u));
  pts.slice(1, 4).forEach((p) => k.cone(s.fin, [p[0], p[1] + 0.33 * u, p[2]], 0.12 * u, 0.4 * u, [-0.4, 0, 0], undefined, 4));
  k.part('head', 0, 0, -0.35 * u); k.chain(s.c, pts.slice(5), 0.32 * u, 0.24 * u); k.limb(s.belly, [0, 0.2 * u, -0.15 * u], [0, 1.4 * u, 0.45 * u], 0.22 * u, 0.16 * u); k.ball(s.c, pts[6], 0.29 * u);
  k.ball(s.c, [0, 1.65 * u, 0.5 * u], [0.27 * u, 0.24 * u, 0.36 * u]); k.box(s.c, [0, 1.66 * u, 0.95 * u], [0.36 * u, 0.15 * u, 0.6 * u]); k.box(s.belly, [0, 1.46 * u, 0.88 * u], [0.3 * u, 0.08 * u, 0.55 * u], [0.22, 0, 0]);
  for (let i = 0; i < 6; i++) k.cone('#efe9d2', [(i % 2 ? 1 : -1) * 0.14 * u, 1.55 * u, (0.8 + Math.floor(i / 2) * 0.15) * u], 0.03 * u, 0.13 * u, [Math.PI, 0, 0], undefined, 4);
  k.eyes(s.eye, 0.2 * u, 1.76 * u, 0.74 * u, 0.05 * u); both((d) => k.cone(s.fin, [d * 0.3 * u, 1.75 * u, 0.35 * u], 0.13 * u, 0.6 * u, [-0.9, 0, -d * 0.9], undefined, 4)); k.cone(s.fin, [0, 2 * u, 0.3 * u], 0.12 * u, 0.55 * u, [-0.7, 0, 0], undefined, 4);
  s.more?.(k, s);
  return k;
}
function bug(o) {
  const s = { S: 1, c: '#4a4a2c', shell: '#6e5a34', eye: '#ffb43a', wings: false, y: 0.75, ...o }, k = new Kit(), u = s.S, y = s.y * u;
  k.part('body'); k.ball(s.shell, [0, y, -0.45 * u], [0.36 * u, 0.32 * u, 0.6 * u]); k.ball(s.c, [0, y + 0.08 * u, 0.2 * u], [0.27 * u, 0.26 * u, 0.33 * u]);
  for (let i = 0; i < 4; i++) k.box(s.shell, [0, y + 0.27 * u - i * 0.04 * u, (-0.15 - i * 0.2) * u], [(0.52 - i * 0.06) * u, 0.08 * u, 0.17 * u], [-0.35, 0, 0]);
  k.part('head', 0, y, 0.4 * u); k.ball(s.shell, [0, y + 0.14 * u, 0.56 * u], [0.21 * u, 0.18 * u, 0.24 * u]); k.eyes(s.eye, 0.14 * u, y + 0.2 * u, 0.7 * u, 0.055 * u);
  both((d) => { k.chain(s.c, [[d * 0.1 * u, y + 0.05 * u, 0.72 * u], [d * 0.2 * u, y - 0.02 * u, 0.95 * u], [d * 0.05 * u, y - 0.03 * u, 1.12 * u]], 0.05 * u, 0.015); k.chain(s.c, [[d * 0.08 * u, y + 0.28 * u, 0.62 * u], [d * 0.22 * u, y + 0.62 * u, 0.85 * u], [d * 0.3 * u, y + 0.6 * u, 1.2 * u]], 0.02 * u, 0.01); });
  if (s.horn) k.cone(s.horn, [0, y + 0.45 * u, 0.75 * u], 0.1 * u, 0.6 * u, [0.7, 0, 0], undefined, 5);
  both((d, n) => {
    k.part('leg' + n, d * 0.2 * u, y, 0);
    [0.3, 0, -0.3].forEach((z, i) => k.chain(s.c, [[d * 0.2 * u, y, z * u], [d * 0.62 * u, y + 0.25 * u, (z + (1 - i) * 0.15) * u], [d * 0.85 * u, 0.02, (z + (1 - i) * 0.32) * u]], 0.06 * u, 0.02 * u));
  });
  if (s.claws) both((d, n) => { k.part('arm' + n, d * 0.2 * u, y + 0.1 * u, 0.35 * u); k.chain(s.shell, [[d * 0.22 * u, y + 0.1 * u, 0.35 * u], [d * 0.52 * u, y + 0.42 * u, 0.62 * u], [d * 0.35 * u, y + 0.08 * u, 1.12 * u]], 0.085 * u, 0.02 * u); });
  if (s.wings) both((d, n) => { k.part('wing' + n, d * 0.12 * u, y + 0.3 * u, 0.05 * u); k.put(new THREE.BoxGeometry(1, 1, 1), s.wingC || '#b9c79c', [d * 0.55 * u, y + 0.42 * u, -0.45 * u], [0, d * 0.5, d * 0.25], [0.95 * u, 0.015, 0.32 * u], 'jelly'); });
  s.more?.(k, { ...s, u, yy: y });
  return k;
}
function fish(c, fin, r = 0.22) {
  const k = new Kit(); k.part('body'); k.ball(c, [0, 0, 0], [r * 0.5, r * 0.72, r * 1.35]); k.cone(fin, [0, r * 0.8, -r * 0.1], r * 0.3, r * 0.8, [-0.5, 0, 0], undefined, 4); k.eyes('#111', r * 0.35, r * 0.15, r * 0.95, r * 0.12);
  k.part('tail', 0, 0, -r * 1.2); k.cone(fin, [0, 0, -r * 1.6], r * 0.7, r, [Math.PI / 2, 0, 0], undefined, 4); return k;
}
function roots(c, n, r, h, k = new Kit(), th = 0.12) {
  for (let i = 0; i < n; i++) { const a = i / n * 6.28 + 0.3, x = Math.sin(a), z = Math.cos(a); k.chain(c, [[x * r * 0.2, h, z * r * 0.2], [x * r * 0.75, h * 1.15, z * r * 0.75], [x * r, h * 0.45, z * r], [x * r * 1.15, 0, z * r * 1.15]], th, th * 0.45); }
  return k;
}
const spark = (k, n, c, r, y, h, s = 0.05) => { for (let i = 0; i < n; i++) { const a = i * 2.4, q = r * (0.7 + (i % 3) * 0.2); k.ball(c, [Math.sin(a) * q, y + (i / n) * h, Math.cos(a) * q], s, undefined, 'glow', 0); } };
const icicles = (k, c, n, r, y, l) => { for (let i = 0; i < n; i++) { const a = i / n * 6.28; k.cone(c, [Math.sin(a) * r, y, Math.cos(a) * r * 0.8], l * 0.16, l, [Math.PI, 0, 0], undefined, 4); } };

const BONE = '#d8d0b4', ROT = '#77805a', FULING = '#6f8a45', FUL = { leg: 0.42, torso: 0.45, w: 0.2, arm: 0.6, limb: 0.055, head: 0.2, skin: FULING, ears: 'out', eye: '#ffdf4a', nose: true, kilt: '#7a5a38', hunch: 0.1 };
const CHAR = { leg: 0.95, torso: 0.72, w: 0.27, arm: 0.85, limb: 0.07, head: 0.19, skin: '#3b3230', eye: '#ff7a2a', jaw: '#2a2322', ribs: true, metal: '#6b6a70' };
const DVE = { leg: 0.42, torso: 0.5, w: 0.27, arm: 0.6, limb: 0.085, head: 0.21, skin: '#b48f78', shirt: '#3c4a5c', pants: '#2c323c', beard: '#a8552e', nose: true, eye: '#1a1410', eyeSize: 0.12, belt: '#c9a24a' };

/** id -> [builder, animation, footprint radius] */
const SPEC = {
  boar: [() => quad({ len: 0.95, h: 0.5, leg: 0.32, w: 0.26, c: '#6b4c34', dark: '#3c2b20', mane: '#3c2b20', head: 0.2, neck: 0.12, neckY: -0.02, tusks: '#efe6cb', ears: 0.6 }), 'walk', 0.8],
  neck: [() => quad({ len: 0.85, h: 0.26, leg: 0.16, w: 0.2, c: '#5f8a4c', belly: '#b9c08a', head: 0.19, neck: 0.1, neckY: 0.04, snout: 1, ears: 0, tail: 'long', spikes: '#3f6b38', eye: '#ffd84a', limb: 0.05 }), 'walk', 0.8],
  greyling: [() => biped({ leg: 0.42, torso: 0.42, w: 0.17, arm: 0.55, limb: 0.055, head: 0.17, skin: '#8a8168', eye: '#7fd4ff', moss: '#5f7a3c', hunch: 0.1 }), 'walk', 0.6],
  greydwarf: [() => biped({ leg: 0.62, torso: 0.6, w: 0.25, arm: 0.85, limb: 0.08, head: 0.2, skin: '#75694f', eye: '#8fe0ff', moss: '#4d6b35', hunch: 0.18, fist: 1.2 }), 'walk', 0.75],
  'greydwarf-brute': [() => biped({ leg: 0.75, torso: 0.95, w: 0.45, arm: 1.2, limb: 0.15, head: 0.25, skin: '#665a42', eye: '#8fe0ff', moss: '#43602f', hunch: 0.35, fist: 1.6, belly: 1 }), 'walk', 1.1],
  'greydwarf-shaman': [() => biped({ leg: 0.6, torso: 0.6, w: 0.23, arm: 0.8, limb: 0.07, head: 0.2, skin: '#6e6a48', eye: '#a6ff6a', moss: '#6a8a35', hunch: 0.15, weapon: 'staff', metal: '#9bff5a', branches: '#5a4c36' }), 'walk', 0.8],
  deer: [() => quad({ len: 1.05, h: 0.45, leg: 0.68, w: 0.21, c: '#a06f45', belly: '#d9bf9a', head: 0.15, neck: 0.32, neckY: 0.45, antler: '#d8c7a0', antlerS: 0.95, limb: 0.045 }), 'walk', 0.9],
  gull: [() => bird({ c: '#f0f0ea', wing: '#a9b4ba' }), 'fly', 0.7], crow: [() => bird({ c: '#23252b', wing: '#17181d', beak: '#4a4a4a', eye: '#ddd' }), 'fly', 0.7], 'ash-crow': [() => bird({ c: '#4a4040', wing: '#2b2525', beak: '#8a3c24', eye: '#ff7a2a' }), 'fly', 0.7],
  eikthyr: [() => quad({ len: 2.1, h: 0.95, leg: 1.35, w: 0.44, c: '#4c4a4e', belly: '#77757a', head: 0.29, neck: 0.55, neckY: 0.85, antler: '#c8d8e6', antlerS: 1.5, limb: 0.1, eye: '#8fe3ff', mane: '#2f2e33', more: (k, s) => { spark(k, 12, '#9fe8ff', 0.75, 1.0, 2.2, 0.045); k.chain('#777', [[-0.2, s.hy + 0.9, s.hz], [0, s.hy + 0.65, s.hz + 0.15], [0.2, s.hy + 0.9, s.hz]], 0.03); } }), 'walk', 2],
  skeleton: [() => biped({ leg: 0.8, torso: 0.6, w: 0.24, arm: 0.72, limb: 0.045, head: 0.18, skin: BONE, eye: '#1a1410', ribs: true, jaw: BONE, weapon: 'sword', off: 'shield', eyeSize: 0.24 }), 'walk', 0.8],
  'rancid-remains': [() => biped({ leg: 0.82, torso: 0.66, w: 0.28, arm: 0.76, limb: 0.055, head: 0.2, skin: '#a7ad7a', eye: '#b8ff4a', ribs: true, jaw: '#a7ad7a', weapon: 'mace', metal: '#7d8a4a', moss: '#6f8a35' }), 'walk', 0.9],
  ghost: [() => { const k = biped({ float: 0.85, torso: 0.6, w: 0.24, arm: 0.7, limb: 0.05, head: 0.18, skin: '#a8d0d8', robe: '#86b4c0', eye: '#fff', hood: '#86b4c0' }); jellify(k); return k; }, 'float', 0.8],
  troll: [() => biped({ leg: 1.35, torso: 1.85, w: 0.78, arm: 2.35, limb: 0.27, head: 0.44, skin: '#5f7f96', hunch: 0.75, belly: 1.1, eye: '#ffe27a', nose: '#8a7f92', hair: '#c9b04a', fist: 1.5, kilt: '#6b543a', weapon: 'log', wS: 1.3, ears: 'out' }), 'walk', 2.2],
  bear: [() => quad({ len: 1.7, h: 0.95, leg: 0.6, w: 0.48, c: '#4b3426', dark: '#33241b', head: 0.3, neck: 0.26, neckY: 0.02, snout: 0.9, ears: 0.4, limb: 0.13, claws: '#d8cfb6', hump: 0.16 }), 'walk', 1.4],
  vile: [() => quad({ len: 1.8, h: 1.0, leg: 0.66, w: 0.5, c: '#4c4a40', dark: '#2d2c27', head: 0.32, neck: 0.28, neckY: 0.02, snout: 0.95, ears: 0.3, limb: 0.13, claws: '#e6dfc4', ribsC: BONE, eye: '#ff4a3a', jaw: BONE, hump: 0.16 }), 'walk', 1.5],
  'the-elder': [() => biped({ leg: 2.2, torso: 2.1, w: 0.72, arm: 2.8, limb: 0.22, head: 0.46, skin: '#5a4a34', hunch: 0.35, eye: '#ff8a3a', moss: '#4f6f2f', branches: '#4a3c2a', beard: '#5f7f38', claws: '#3f3324' }), 'sway', 2.5],
  root: [() => { const k = new Kit(); k.part('body'); k.chain('#54442f', [[0, 0, 0], [0.1, 0.6, 0.1], [-0.05, 1.2, 0], [0.25, 1.75, 0.3], [0.5, 1.7, 0.75]], 0.2, 0.05); return roots('#4a3c2a', 5, 0.5, 0.22, k, 0.08); }, 'sway', 0.8],
  brenna: [() => biped({ leg: 1, torso: 0.8, w: 0.33, arm: 0.9, limb: 0.07, head: 0.23, skin: '#cfa884', eye: '#ffb03a', ribs: true, jaw: '#cfa884', weapon: 'sword', metal: '#ff9a3a', wS: 1.4, flame: '#ff6a1a', kilt: '#5a2f24', more: (k) => spark(k, 9, '#ff9a3a', 0.5, 0.3, 1.6) }), 'walk', 1.2],
  draugr: [() => biped({ leg: 0.8, torso: 0.72, w: 0.32, arm: 0.82, limb: 0.09, head: 0.22, skin: ROT, shirt: '#59563f', kilt: '#453f30', eye: '#ffe04a', beard: '#4a4a38', weapon: 'axe', hunch: 0.12, belly: 1.05 }), 'walk', 0.9],
  'draugr-elite': [() => biped({ leg: 0.95, torso: 0.9, w: 0.4, arm: 0.98, limb: 0.11, head: 0.25, skin: '#6a7658', shirt: '#4a4d46', kilt: '#3b352a', eye: '#ffcf3a', helm: '#6a6a62', horns: '#cbbf9b', beard: '#3f4234', weapon: 'sword', wS: 1.5, pauldron: '#5b5b55', hunch: 0.12 }), 'walk', 1.1],
  blob: [() => blob({}), 'hop', 0.8], oozer: [() => blob({ r: 0.95, c: '#8a8a35', core: '#e8d85a', bits: BONE }), 'hop', 1.3],
  growth: [() => blob({ r: 0.75, c: '#1e1c1e', core: '#4a4550', bits: '#3a3338', opaque: true, more: (k) => k.eyes('#cbbf8a', 0.22, 0.75, 0.62, 0.06) }), 'hop', 1.1],
  'lava-blob': [() => blob({ r: 0.75, c: '#7a2a14', core: '#ffd04a', bits: '#2a1a16', more: (k) => spark(k, 10, '#ff8a2a', 0.62, 0.2, 0.9, 0.08) }), 'hop', 1.1],
  'frost-blob': [() => blob({ r: 0.55, c: '#8fc8e6', core: '#f2fbff', bits: '#d6f0fb', more: (k) => { for (let i = 0; i < 6; i++) k.cone('#d6f0fb', [Math.sin(i) * 0.3, 0.8, Math.cos(i) * 0.3], 0.07, 0.4, [Math.cos(i) * 0.6, 0, -Math.sin(i) * 0.6], undefined, 4); } }), 'hop', 0.8],
  'shapeless-pulp': [() => blob({ r: 0.6, c: '#8a4a6a', core: '#ffb0d0', bits: '#5a2c44' }), 'hop', 0.9], 'tiny-pulp': [() => blob({ r: 0.3, c: '#a85c80', core: '#ffc6de', bits: '#6b3450', drips: 5 }), 'hop', 0.6],
  leech: [() => { const k = new Kit(); k.part('body'); k.chain('#4a3038', [[0, 0, -0.75], [0.12, 0.05, -0.4], [-0.08, 0.06, 0], [0.05, 0.1, 0.4]], 0.07, 0.17); k.ball('#5c3a44', [0.05, 0.12, 0.5], [0.18, 0.15, 0.2]); k.cyl('#b0505a', [0.05, 0.12, 0.68], 0.12, 0.09, 0.05, [Math.PI / 2, 0, 0]); return k; }, 'swim', 0.8],
  surtling: [() => biped({ leg: 0.4, torso: 0.42, w: 0.18, arm: 0.55, limb: 0.05, head: 0.17, skin: '#3a2420', eye: '#ffe25a', flame: '#ff6a1a', claws: '#ff9a3a', more: (k) => spark(k, 8, '#ff8a2a', 0.26, 0.35, 0.7, 0.05) }), 'walk', 0.6],
  wraith: [() => { const k = biped({ float: 1.15, torso: 0.8, w: 0.3, arm: 1.1, limb: 0.055, head: 0.22, skin: '#5f7f8a', robe: '#2c3c48', shirt: '#2c3c48', eye: '#9ff4ff', hood: '#22303a', claws: '#b8d8d8', face: '#12181c', hunch: 0.15 }); return k; }, 'float', 1.1],
  abomination: [() => { const k = roots('#5a4c38', 6, 1.7, 1.5, new Kit(), 0.26); k.part('body'); k.cyl('#4f4230', [0, 1.75, 0], 0.55, 0.95, 1.3); k.cyl('#6a5a42', [0, 2.42, 0], 0.4, 0.55, 0.15); k.part('head', 0, 1.6, 0.6); k.chain('#5a4c38', [[0, 1.7, 0.6], [0, 2.3, 1.3], [0, 1.7, 2], [0, 0.9, 2.3]], 0.28, 0.12); for (let i = 0; i < 6; i++) k.ball('#8fae2f', [Math.sin(i * 2) * 0.7, 1.4 + i * 0.13, Math.cos(i * 2) * 0.7], 0.15, undefined, undefined, 0); return k; }, 'sway', 2.3],
  writhan: [() => { const k = roots('#4b4a30', 7, 0.8, 0.5, new Kit(), 0.1); k.part('head', 0, 0.4, 0); k.chain('#5a5a38', [[0, 0.4, 0], [0, 1.1, 0.1], [0, 1.4, 0.5]], 0.28, 0.2); k.ball('#6a6a42', [0, 1.45, 0.62], [0.28, 0.24, 0.34]); k.box('#2a1f1c', [0, 1.36, 0.9], [0.34, 0.14, 0.14]); for (let i = -2; i < 3; i++) k.cone('#e2dab8', [i * 0.07, 1.42, 0.95], 0.03, 0.14, [Math.PI, 0, 0], undefined, 4); k.eyes('#c6ff5a', 0.15, 1.58, 0.86, 0.045); return k; }, 'sway', 1.1],
  kvastur: [() => { const k = new Kit(); k.part('body'); k.limb('#7a5636', [0, 0.5, 0], [0, 1.9, 0], 0.05); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; k.limb('#b0884a', [Math.sin(a) * 0.06, 0.62, Math.cos(a) * 0.06], [Math.sin(a) * 0.28, 0.02, Math.cos(a) * 0.28], 0.04, 0.02); } k.cyl('#8a3c2c', [0, 0.58, 0], 0.1, 0.12, 0.1); return k; }, 'hop', 0.6],
  bonemass: [() => { const k = new Kit(); k.part('body'); k.mat = 'jelly'; k.ball('#5f7a2c', [0, 1.7, 0], [1.7, 1.9, 1.4], undefined, undefined, 2); k.ball('#6f8a35', [0, 3.2, 0.3], [0.9, 0.8, 0.8]); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; k.ball('#5f7a2c', [Math.sin(a) * 1.6, 0.25, Math.cos(a) * 1.4], [0.6, 0.3, 0.6]); } both((d, n) => { k.part('arm' + n, d * 1.4, 2.6, 0.2); k.chain('#6f8a35', [[d * 1.3, 2.6, 0.2], [d * 2.1, 1.9, 0.5], [d * 2.1, 0.8, 1]], 0.5, 0.42); }); k.mat = 'solid'; k.part('body'); for (let i = 0; i < 22; i++) { const a = i * 2.4, y = 0.5 + (i % 8) * 0.36, r = 1.55 * Math.sin(Math.min(1, y / 1.7) * 1.57) * (y > 2 ? 0.8 : 1); if (i % 3) k.limb(BONE, [Math.sin(a) * r, y, Math.cos(a) * r * 0.85], [Math.sin(a + 0.4) * r * 1.05, y + 0.45, Math.cos(a + 0.4) * r * 0.9], 0.06); else { k.ball(BONE, [Math.sin(a) * r, y, Math.cos(a) * r * 0.85], 0.19); } } k.eyes('#d8ff4a', 0.32, 3.35, 1.02, 0.11); return k; }, 'sway', 2.6],
  wolf: [() => quad({ len: 1.2, h: 0.5, leg: 0.52, w: 0.24, c: '#8b9299', belly: '#d2d6d8', dark: '#5e666e', head: 0.19, neck: 0.26, neckY: 0.2, tail: 'bushy', mane: '#6d757d', eye: '#ffd24a', limb: 0.06 }), 'walk', 1],
  drake: [() => dragon({ S: 0.85, y: 0.9 }), 'fly', 1.7], moder: [() => dragon({ S: 2.1, y: 1.7, c: '#58707f', belly: '#b7c9cf', wing: '#33475a', eye: '#bff4ff', legs: true, more: (k) => icicles(k, '#d8f2ff', 9, 0.6, 1.1, 0.6) }), 'perch', 3.6],
  fenring: [() => biped({ leg: 1.05, torso: 0.95, w: 0.38, arm: 1.25, limb: 0.1, head: 0.23, skin: '#3b3a40', eye: '#ffb83a', snout: true, ears: 'up', claws: '#e6dfc4', hunch: 0.35, tail: true, kilt: '#5a4a38' }), 'walk', 1.1],
  ulv: [() => quad({ len: 1.05, h: 0.5, leg: 0.5, w: 0.26, c: '#6d5a4e', dark: '#40342d', head: 0.21, neck: 0.22, neckY: 0.12, mane: '#33291f', eye: '#ff6a3a', tail: 'bushy', limb: 0.07, claws: '#ddd2b4' }), 'walk', 1],
  cultist: [() => biped({ leg: 0.95, torso: 0.85, w: 0.33, arm: 1.05, limb: 0.08, head: 0.22, skin: '#5a4638', eye: '#ffb03a', snout: true, robe: '#7c2620', shirt: '#7c2620', hood: '#8f2c24', claws: '#ffb03a', hunch: 0.2 }), 'walk', 1],
  geirrhafa: [() => biped({ leg: 1.35, torso: 1.2, w: 0.48, arm: 1.5, limb: 0.12, head: 0.3, skin: '#7f97a8', eye: '#c8f6ff', snout: true, robe: '#3f6a88', shirt: '#3f6a88', hood: '#527e9c', claws: '#d8f4ff', hunch: 0.3, more: (k) => spark(k, 10, '#c8f2ff', 0.9, 0.4, 2) }), 'walk', 1.5],
  'stone-golem': [() => { const k = biped({ leg: 1.0, torso: 1.4, w: 0.8, arm: 1.9, limb: 0.24, head: 0.34, skin: '#8a8f93', eye: '#7fe0ff', hunch: 0.35, fist: 1.8, neck: 0.4 }); k.part('body'); for (let i = 0; i < 9; i++) { const a = i * 2.4; k.box(i % 3 ? '#777c81' : '#a4a9ac', [Math.sin(a) * 0.8, 1.2 + (i % 5) * 0.35, Math.cos(a) * 0.6], [0.55, 0.5, 0.5], [a, a * 0.7, 0]); } for (let i = 0; i < 5; i++) k.cone('#a8e6ff', [(i - 2) * 0.3, 2.6 + (i % 2) * 0.2, -0.3], 0.1, 0.55, [-0.4, 0, (2 - i) * 0.2], undefined, 5); return k; }, 'walk', 1.9],
  bat: [() => bird({ r: 0.14, c: '#2f2a30', wing: '#463a44', span: 0.7, beak: '#2f2a30', eye: '#ff4a3a', feet: 0, y: 0.3, more: (k, s) => both((d) => k.cone('#2f2a30', [d * 0.07, s.y + 0.24, 0.2], 0.04, 0.16, undefined, undefined, 4)) }), 'fly', 0.8],
  deathsquito: [() => { const k = bug({ S: 0.75, c: '#4a3a2a', shell: '#8a5a2f', eye: '#ff4a3a', wings: true, wingC: '#cfe0e6', y: 0.8 }); k.part('head'); k.limb('#2a201a', [0, 0.65, 0.55], [0, 0.45, 1.35], 0.045, 0.01); return k; }, 'fly', 0.9],
  fuling: [() => biped({ ...FUL, weapon: 'spear', metal: '#4f5a58' }), 'walk', 0.8], 'fuling-shaman': [() => biped({ ...FUL, robe: '#5a3f66', weapon: 'staff', metal: '#6ab8ff', branches: '#d8cfb0', skin: '#7f9a50' }), 'walk', 0.9],
  'fuling-berserker': [() => biped({ leg: 1.05, torso: 1.35, w: 0.62, arm: 1.75, limb: 0.2, head: 0.33, skin: '#5f7a3c', ears: 'out', eye: '#ffcf3a', nose: true, kilt: '#6b4a2f', belt: '#c4b48a', hunch: 0.4, belly: 1.15, weapon: 'log', wS: 1.0, fist: 1.3, pauldron: '#4f4a40' }), 'walk', 1.7],
  lox: [() => quad({ len: 2.6, h: 1.55, leg: 0.8, w: 0.85, c: '#6b4a32', dark: '#4a4a3e', shag: '#7f5a3c', head: 0.45, neck: 0.45, neckY: -0.12, face: '#6a7060', horns: '#d2c7a4', ears: 0.4, limb: 0.2, hump: 0.2, tail: 'long' }), 'walk', 2.2],
  'zil-thungr': [() => { const k = biped({ leg: 1.15, torso: 1.5, w: 0.72, arm: 1.9, limb: 0.23, head: 0.34, skin: '#557038', ears: 'out', eye: '#ff9a3a', nose: true, kilt: '#5a3a2a', belt: '#c9a24a', hunch: 0.42, belly: 1.15, weapon: 'log', pauldron: '#8a7a4a', fist: 1.3 }); k.part('body'); const y = 3.15; k.ball('#7f9a50', [0, y, -0.25], [0.24, 0.34, 0.2]); k.ball('#7f9a50', [0, y + 0.5, -0.18], 0.22); both((d) => k.cone('#7f9a50', [d * 0.33, y + 0.52, -0.18], 0.06, 0.3, [0, 0, -d * 1.3])); k.eyes('#ffdf4a', 0.08, y + 0.55, 0.02, 0.035); hold(k, 'staff', -0.4, y + 0.1, 0, 0.8, '#ff8a3a'); return k; }, 'walk', 2],
  yagluth: [() => { const k = biped({ float: 0.55, torso: 2.3, w: 0.85, arm: 2.6, limb: 0.17, head: 0.55, skin: '#c9b98c', ribs: true, jaw: '#b5a57a', eye: '#ff8a2a', eyeSize: 0.22, crown: '#d8a63a', reach: 1.02, hunch: 0.7, claws: '#8a7a55' }); spark(k, 14, '#ff9a3a', 1.1, 0.3, 2.6, 0.07); k.part('body'); for (let i = 0; i < 9; i++) k.box('#8a7f66', [Math.sin(i * 0.7) * 1.3, 0.15, Math.cos(i * 0.7) * 1.2], [0.8, 0.5, 0.7], [i, i * 0.5, 0]); return k; }, 'sway', 2.4],
  seeker: [() => bug({ S: 1.15, claws: true, wings: true, c: '#3f4a3a', shell: '#6e5f3a', y: 0.85 }), 'fly', 1.4], 'seeker-brood': [() => bug({ S: 0.45, c: '#5a5a3c', shell: '#a08a54', y: 0.6 }), 'walk', 0.6],
  'seeker-soldier': [() => bug({ S: 2, claws: true, c: '#33392f', shell: '#59502f', horn: '#8a7a45', y: 0.72, more: (k, s) => { k.part('body'); k.ball('#ffb84a', [0, s.yy, -1.02 * s.u], [0.24 * s.u, 0.22 * s.u, 0.12 * s.u], undefined, 'glow'); } }), 'walk', 2.2],
  tick: [() => bug({ S: 0.5, c: '#4a2f3a', shell: '#8a3c4a', eye: '#ffd84a', y: 0.5 }), 'walk', 0.6],
  gjall: [() => { const k = new Kit(); k.part('body'); k.ball('#6a4a52', [0, 2.2, 0], [1.25, 1.15, 1.6], undefined, undefined, 2); k.ball('#8a5a5c', [0, 1.75, 0.2], [1.0, 0.85, 1.3]); k.ball('#503740', [0, 2.0, 1.55], [0.55, 0.5, 0.45]); k.cone('#c96a3a', [0, 1.85, 2.05], 0.28, 0.4, [-Math.PI / 2, 0, 0], 'glow'); k.eyes('#ffcf5a', 0.38, 2.25, 1.85, 0.08); for (let i = 0; i < 5; i++) k.ball('#ffb04a', [Math.sin(i * 1.26) * 0.5, 0.95, Math.cos(i * 1.26) * 0.6], [0.24, 0.32, 0.24], undefined, 'glow'); both((d) => { for (let i = 0; i < 3; i++) k.chain('#3f2c34', [[d * 1.0, 1.7, 0.8 - i * 0.8], [d * 1.6, 1.2, 0.9 - i * 0.8], [d * 1.45, 0.3, 1 - i * 0.8]], 0.09, 0.03); }); for (let i = 0; i < 6; i++) k.cone('#4a333b', [0, 3.35 - Math.abs(i - 2) * 0.12, 0.9 - i * 0.42], 0.12, 0.5, undefined, undefined, 4); return k; }, 'fly', 2.2],
  'dvergr-rogue': [() => biped({ ...DVE, weapon: 'crossbow', helm: '#8a7a55' }), 'walk', 0.8], 'dvergr-mage': [() => biped({ ...DVE, robe: '#7a2f2a', shirt: '#7a2f2a', weapon: 'staff', metal: '#ff8a3a', hood: '#8f3a30', beard: '#d8cdb8' }), 'walk', 0.8],
  'ashlands-dvergr': [() => biped({ ...DVE, shirt: '#4a3a3a', weapon: 'crossbow', helm: '#6a5a4a', beard: '#3a2a26', pauldron: '#7a6a4a' }), 'walk', 0.8],
  hare: [() => quad({ len: 0.5, h: 0.28, leg: 0.16, w: 0.13, c: '#8f8a7a', belly: '#d8d2c0', head: 0.11, neck: 0.08, neckY: 0.12, snout: 0.7, ears: 2.4, limb: 0.035 }), 'hop', 0.5],
  'the-queen': [() => bug({ S: 3.2, claws: true, c: '#2f3a34', shell: '#6a5a3a', eye: '#ffcf5a', horn: '#a8935a', y: 0.72, more: (k, s) => { k.part('body'); k.ball('#8a7448', [0, s.yy + 0.05 * s.u, -1.25 * s.u], [0.5 * s.u, 0.42 * s.u, 0.65 * s.u]); for (let i = 0; i < 7; i++) k.cone('#a8935a', [(i - 3) * 0.11 * s.u, s.yy + (0.5 - Math.abs(i - 3) * 0.06) * s.u, 0.5 * s.u], 0.05 * s.u, 0.42 * s.u, [0.2, 0, (3 - i) * 0.22], undefined, 4); spark(k, 10, '#ffcf6a', 1.5, 1.6, 1.2, 0.09); } }), 'sway', 4],
  'charred-warrior': [() => biped({ ...CHAR, leg: 1.05, w: 0.34, helm: '#55525a', pauldron: '#4a474e', weapon: 'sword', wS: 1.6, kilt: '#4a2a22' }), 'walk', 1.1], 'charred-marksman': [() => biped({ ...CHAR, weapon: 'bow', wS: 1.3, hood: '#4a2a24' }), 'walk', 0.9],
  'charred-warlock': [() => biped({ ...CHAR, robe: '#4a221c', weapon: 'staff', metal: '#ff7a2a', horns: '#c0b08a', flame: '#ff5a1a' }), 'walk', 1], 'charred-twitcher': [() => biped({ ...CHAR, leg: 0.7, torso: 0.55, arm: 0.95, w: 0.2, hunch: 0.3, claws: '#8a7a68' }), 'walk', 0.8],
  'summoned-twitcher': [() => biped({ ...CHAR, leg: 0.6, torso: 0.5, arm: 0.85, w: 0.18, hunch: 0.3, claws: '#8a7a68', eye: '#7aff8a', skin: '#33403a' }), 'walk', 0.7],
  asksvin: [() => quad({ len: 1.9, h: 0.85, leg: 0.72, w: 0.42, c: '#5a4a48', belly: '#a87a5a', head: 0.36, neck: 0.4, neckY: 0.12, snout: 1.1, ears: 0, tail: 'long', spikes: '#2f2626', eye: '#ffb03a', limb: 0.12, claws: '#d8cfb6', jaw: '#8a5a4a' }), 'walk', 1.7],
  volture: [() => bird({ r: 0.3, c: '#5a3a34', wing: '#33262a', span: 1.5, head: '#c06a58', beak: '#d8b05a', eye: '#ffdf4a', y: 0.8 }), 'fly', 1.5],
  morgen: [() => quad({ len: 2.3, h: 1.35, leg: 0.9, w: 0.7, c: '#4a3a3c', dark: '#2f2628', head: 0.42, neck: 0.3, neckY: 0.1, snout: 0.8, ears: 0, ribsC: '#c8bc9c', jaw: '#c8bc9c', eye: '#ff5a2a', limb: 0.19, claws: '#d8cfb6', spikes: '#c8bc9c', tail: 'none' }), 'walk', 2],
  'fallen-valkyrie': [() => { const k = biped({ float: 1.3, torso: 1, w: 0.34, arm: 1.15, limb: 0.08, head: 0.24, skin: '#8a8478', shirt: '#6a5a40', robe: '#4a4038', eye: '#ff6a3a', helm: '#8a7a4a', hair: '#3a322c', longHair: true, claws: '#cfc4a6' }); both((d, n) => { k.part('wing' + n, d * 0.2, 2.2, -0.25); k.limb('#6a6055', [d * 0.2, 2.2, -0.25], [d * 1.3, 2.9, -0.4], 0.07, 0.05); for (let i = 0; i < 7; i++) k.box(i % 2 ? '#7a7064' : '#5a5148', [d * (0.45 + i * 0.27), 1.95 + i * 0.1, -0.35], [0.24, 1.25 + i * 0.07, 0.03], [0, 0, d * (0.1 + i * 0.05)]); }); return k; }, 'fly', 2],
  bonemaw: [() => serpent({ S: 1.15, c: '#8a7f6c', belly: '#d8cdb0', fin: '#3a2f2c', eye: '#ff6a2a' }), 'swim', 2.2], serpent: [() => serpent({ S: 1.5 }), 'swim', 3],
  skugg: [() => { const k = new Kit(); k.part('body'); roots(BONE, 4, 0.7, 0.8, k, 0.09); k.part('head', 0, 1, 0); k.box('#4a3a34', [0, 1.1, 0], [0.3, 0.28, 1.8]); both((d) => k.chain(BONE, [[0, 1.15, 0.7], [d * 0.7, 1.2, 0.5], [d * 1.15, 1.2, 0]], 0.09, 0.05)); k.limb('#d8d0b4', [0, 1.3, -0.6], [0, 1.3, 1.3], 0.04); k.cone('#8a8a90', [0, 1.3, 1.4], 0.1, 0.3, [Math.PI / 2, 0, 0]); k.ball(BONE, [0, 1.35, -0.7], [0.2, 0.22, 0.22]); k.eyes('#ff7a2a', 0.08, 1.4, -0.5, 0.05); return k; }, 'turret', 1.4],
  'lord-reto': [() => biped({ ...CHAR, leg: 1.6, torso: 1.25, w: 0.52, arm: 1.45, limb: 0.12, head: 0.3, helm: '#5f5a66', horns: '#c0b08a', pauldron: '#55505c', weapon: 'sword', wS: 2.3, metal: '#8a8792', kilt: '#5a2420', cape: '#5a1f1a' }), 'walk', 1.8],
  fader: [() => quad({ len: 4.4, h: 1.9, leg: 1.9, w: 0.95, c: '#3a3530', dark: '#2a2622', ribsC: '#b8ab8c', head: 0.62, neck: 1.2, neckY: 1.2, snout: 1.6, ears: 0, horns: '#c4b896', jaw: '#b8ab8c', eye: '#6aff8a', spikes: '#b8ab8c', tail: 'long', limb: 0.24, claws: '#d8cfb6', more: (k) => { k.part('body'); spark(k, 16, '#6aff8a', 1.1, 1.6, 2, 0.1); both((d) => k.chain('#8f846a', [[d * 0.7, 3.7, 0.8], [d * 2.1, 4.9, 0.1], [d * 2.6, 3.9, -1.3]], 0.13, 0.05)); } }), 'sway', 4],
  moose: [() => quad({ len: 2, h: 1.05, leg: 1.2, w: 0.44, c: '#4f3b2c', dark: '#a8957a', head: 0.3, neck: 0.45, neckY: 0.35, snout: 1.6, palm: '#d2bf96', limb: 0.09, hump: 0.2, more: (k, s) => { k.part('head'); k.cone('#3a2b20', [0, s.hy - 0.55, s.hz + 0.05], 0.12, 0.5, [Math.PI, 0, 0]); } }), 'walk', 1.8],
  seal: [() => seal(1, '#7f8b94'), 'still', 1], 'baby-seal': [() => seal(0.55, '#e8ebe8'), 'still', 0.7],
  barka: [() => biped({ leg: 1.9, torso: 1.9, w: 0.66, arm: 2.6, limb: 0.2, head: 0.4, skin: '#7f8f96', hunch: 0.4, eye: '#8ff0ff', moss: '#e8f2f6', branches: '#6a7a82', claws: '#c8e6f0', more: (k) => icicles(k, '#d8f2ff', 8, 0.65, 2.2, 0.8) }), 'sway', 2.4],
  gammeltroll: [() => { const k = biped({ leg: 1.9, torso: 2.7, w: 1.2, arm: 3.3, limb: 0.42, head: 0.62, skin: '#76808a', hunch: 1.15, belly: 1.1, eye: '#c8f4ff', nose: '#8f98a0', beard: '#dfe8ec', hair: '#dfe8ec', fist: 1.5, ears: 'out' }); k.part('body'); for (let i = 0; i < 10; i++) { const a = i * 2.4; k.box(i % 2 ? '#8b959c' : '#eef4f6', [Math.sin(a) * 1.1, 3 + (i % 5) * 0.38, 0.4 + Math.cos(a) * 0.7], [0.7, 0.45, 0.6], [a, a * 0.6, 0]); } return k; }, 'walk', 3.2],
  elaking: [() => biped({ leg: 0.6, torso: 0.6, w: 0.24, arm: 1.05, limb: 0.065, head: 0.22, skin: '#b8b0a4', eye: '#fff2b0', eyeSize: 0.26, hunch: 0.35, claws: '#4a4038', ears: 'out', hair: '#d8d2c4', longHair: true, kilt: '#6a5a48' }), 'walk', 0.9],
  'eyeless-one': [() => biped({ leg: 0.95, torso: 1.35, w: 0.62, arm: 1.95, limb: 0.17, head: 0.34, skin: '#c2aea4', hunch: 0.75, claws: '#3f342e', fist: 1.4, jaw: '#a08a80', belly: 1.05, more: (k, s) => { k.part('head'); k.box('#6a2a2a', [0, s.hy - 0.16, s.hz + 0.33], [0.42, 0.12, 0.08]); for (let i = -2; i < 3; i++) k.cone('#efe6cb', [i * 0.08, s.hy - 0.14, s.hz + 0.38], 0.03, 0.16, [Math.PI, 0, 0], undefined, 4); } }), 'walk', 1.7],
  krigen: [() => biped({ leg: 1.4, torso: 1.2, w: 0.52, arm: 1.4, limb: 0.14, head: 0.28, skin: '#8fa6b4', shirt: '#4a4f58', pants: '#3a3f48', kilt: '#5a4636', eye: '#c8f0ff', helm: '#6f7680', horns: '#d8d0b8', beard: '#c9d4d8', pauldron: '#5f6670', weapon: 'greataxe', wS: 1.7, belt: '#c94a3a' }), 'walk', 1.8],
  hexen: [() => biped({ float: 1.7, torso: 1, w: 0.36, arm: 1.2, limb: 0.08, head: 0.25, skin: '#9fb4c0', robe: '#3c3458', shirt: '#4a4068', eye: '#ffe25e', hair: '#e6eaec', longHair: true, branches: '#8a7f9a', weapon: 'staff', metal: '#ffe25e', wS: 1.3, more: (k) => spark(k, 9, '#ffe98a', 0.75, 1, 1.8, 0.05) }), 'float', 1.4],
  'fallen-warrior': [() => biped({ leg: 0.9, torso: 0.7, w: 0.3, arm: 0.82, limb: 0.08, head: 0.21, skin: '#7f9a9a', shirt: '#5f7078', pants: '#48545c', eye: '#d9c4ff', helm: '#8a8f92', beard: '#aebcbc', weapon: 'axe', off: 'shield', shieldC: '#4a5f7a', cape: '#5a5a78', wS: 1.2, more: (k) => spark(k, 8, '#d9c4ff', 0.5, 0.2, 1.6, 0.035) }), 'walk', 1],
  'kall-fimbulbringer': [() => biped({ leg: 2.7, torso: 2.6, w: 1.05, arm: 3.1, limb: 0.33, head: 0.6, skin: '#7f9cb0', kilt: '#3a4652', pants: '#46525e', eye: '#c8f6ff', eyeSize: 0.2, beard: '#eef6fa', hair: '#dfeaf0', longHair: true, crown: '#bfeaff', pauldron: '#5a6a78', belt: '#8a939a', fist: 1.3, hunch: 0.4, more: (k, s) => { both((d, n) => { k.part('arm' + n); for (let i = 0; i < 9; i++) k.put(new THREE.TorusGeometry(0.2, 0.06, 4, 8), '#6f7880', [d * (1.65 + i * 0.05), s.sh - 2.8 - i * 0.24, 1.2 + i * 0.14], [0, i % 2 ? 1.57 : 0, 0]); }); k.part('body'); icicles(k, '#d8f2ff', 12, 1.15, s.hip + 0.2, 1); spark(k, 12, '#c8f2ff', 1.7, 1.5, 4, 0.09); } }), 'sway', 3.8],
  leviathan: [() => { const k = new Kit(); k.part('body'); k.ball('#5a6a60', [0, -0.6, 0], [6.4, 2.6, 5], undefined, undefined, 2); k.ball('#6f7f58', [0.4, 0.4, -0.4], [4.6, 1.9, 3.6], undefined, undefined, 2); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 2 + (i % 4) * 0.75; k.cone('#c9c0a8', [Math.sin(a) * r, 2.0 - r * 0.24, Math.cos(a) * r * 0.8], 0.3, 0.55, undefined, undefined, 6); } for (let i = 0; i < 6; i++) { const x = Math.sin(i * 1.9) * 2, z = Math.cos(i * 1.9) * 1.6; k.limb('#5a4632', [x, 1.6, z], [x, 2.6, z], 0.08); k.cone('#3f5f35', [x, 3.1, z], 0.5, 1.4); } k.eyes('#ffd84a', 2.2, 0.7, 4.0, 0.2); return k; }, 'swim', 6.5],
  perch: [() => fish('#a8a04a', '#c2603a'), 'fish', 0.6], pike: [() => fish('#6f8a55', '#4a5f38', 0.28), 'fish', 0.6], trollfish: [() => fish('#4f8aa8', '#c9b04a', 0.3), 'fish', 0.6], 'giant-herring': [() => fish('#8f9f8a', '#5a6a4a', 0.32), 'fish', 0.6], tetra: [() => fish('#7fd8f0', '#e85a7a'), 'fish', 0.6], grouper: [() => fish('#b0803a', '#6a4a24', 0.34), 'fish', 0.6], anglerfish: [() => { const k = fish('#4a4050', '#2f2838', 0.34); k.chain('#4a4050', [[0, 0.2, 0.2], [0, 0.5, 0.45], [0, 0.4, 0.7]], 0.02); k.ball('#9ff4ff', [0, 0.38, 0.72], 0.06, undefined, 'glow', 0); return k; }, 'fish', 0.6], pufferfish: [() => { const k = fish('#d8b45a', '#a8803a', 0.28); for (let i = 0; i < 14; i++) { const a = i * 2.4, y = i / 7 - 1; k.cone('#efe2b8', [Math.sin(a) * 0.17, y * 0.17, Math.cos(a) * 0.28], 0.02, 0.14, [Math.cos(a) * 1.57, 0, -Math.sin(a) * 1.57], undefined, 4); } return k; }, 'fish', 0.6], magmafish: [() => fish('#3a2a28', '#ff6a2a', 0.32), 'fish', 0.6], 'northern-salmon': [() => fish('#c9d6dc', '#e8806a', 0.36), 'fish', 0.6], tuna: [() => fish('#4a6a8a', '#e0c04a', 0.45), 'fish', 0.8], 'coral-cod': [() => fish('#d87a5a', '#f0b08a', 0.38), 'fish', 0.8],
};
function jellify(k) { for (const p of Object.values(k.parts)) if (p.solid) { p.jelly = [...(p.jelly || []), ...p.solid]; delete p.solid; } }
function seal(u, c) {
  const k = new Kit(); k.part('body'); k.ball(c, [0, 0.35 * u, 0], [0.4 * u, 0.36 * u, 0.85 * u]); k.ball(c, [0, 0.55 * u, 0.6 * u], [0.3 * u, 0.36 * u, 0.32 * u]); k.cone(c, [0, 0.2 * u, -0.95 * u], 0.22 * u, 0.5 * u, [-Math.PI / 2, 0, 0]);
  both((d) => { k.box(c, [d * 0.42 * u, 0.12 * u, 0.4 * u], [0.45 * u, 0.06 * u, 0.24 * u], [0, d * 0.4, -d * 0.35]); k.box(c, [d * 0.16 * u, 0.12 * u, -1.2 * u], [0.22 * u, 0.05 * u, 0.4 * u], [0, -d * 0.4, 0]); });
  k.part('head', 0, 0.7 * u, 0.6 * u); k.ball(c, [0, 0.95 * u, 0.78 * u], [0.24 * u, 0.22 * u, 0.28 * u]); k.ball('#d8dad6', [0, 0.88 * u, 1.02 * u], [0.13 * u, 0.1 * u, 0.1 * u]); k.ball('#1a1716', [0, 0.93 * u, 1.12 * u], 0.045 * u, undefined, undefined, 0); k.eyes('#14110f', 0.13 * u, 1.02 * u, 0.98 * u, 0.045 * u); return k;
}

export const hasModel = (id) => id in SPEC;
export const footprint = (id) => SPEC[id]?.[2] ?? 1;
export function creatureModel(id) {
  const [make, anim, r] = SPEC[id] || SPEC.boar;
  const g = make().build(); g.userData.anim = anim; g.userData.r = r;
  const b = new THREE.Box3().setFromObject(g); g.userData.height = b.max.y; g.userData.box = b;
  return g;
}

/** Idle motion. `walk` 0..1 is how much it is currently moving. */
export function animate(g, t, walk = 0) {
  const p = g.userData.parts, a = g.userData.anim, s = Math.sin;
  if (a === 'walk') {
    const w = s(t * 6) * 0.45 * walk;
    if (p.legLF) { p.legLF.rotation.x = w; p.legRB && (p.legRB.rotation.x = w); p.legRF.rotation.x = -w; p.legLB.rotation.x = -w; } else if (p.legL) { p.legL.rotation.x = w; p.legR.rotation.x = -w; }
    if (p.armL) { p.armL.rotation.x = -w * 0.8 + s(t * 1.3) * 0.05; p.armR.rotation.x = w * 0.5 + s(t * 1.3 + 1) * 0.05; }
    if (p.head) p.head.rotation.x = s(t * 1.1) * 0.05;
    if (p.head) p.head.rotation.y = s(t * 0.5) * 0.18;
  } else if (a === 'fly') {
    const f = g.userData.r > 1.8 ? 3 : 9, w = s(t * f) * 0.5;
    if (p.wingL) { p.wingL.rotation.z = w; p.wingR.rotation.z = -w; }
    p.body && Object.values(p).forEach((h) => { h.userData.y0 ??= h.position.y; h.position.y = h.userData.y0 + s(t * 1.6) * 0.12; });
  } else if (a === 'float') {
    Object.values(p).forEach((h) => { h.userData.y0 ??= h.position.y; h.position.y = h.userData.y0 + s(t * 1.4) * 0.1; });
    if (p.armL) { p.armL.rotation.x = -0.35 + s(t * 1.1) * 0.15; p.armR.rotation.x = -0.35 + s(t * 1.1 + 1) * 0.15; }
  } else if (a === 'hop') { const q = Math.abs(s(t * 2.2)) * (0.3 + walk * 0.7); g.scale.set(1 + (1 - q) * 0.05, 1 - (1 - q) * 0.1 + q * 0.06, 1 + (1 - q) * 0.05); Object.values(p).forEach((h) => { h.userData.y0 ??= h.position.y; h.position.y = h.userData.y0 + q * 0.18; }); }
  else if (a === 'swim' || a === 'fish') { p.body && (p.body.rotation.y = s(t * 1.8) * 0.12); p.tail && (p.tail.rotation.y = s(t * 7) * 0.4); p.head && (p.head.rotation.y = s(t * 1.2) * 0.15); } else if (a === 'turret') p.head.rotation.y = s(t * 0.7) * 0.8;
  else { p.head && (p.head.rotation.y = s(t * 0.6) * 0.16); p.armL && (p.armL.rotation.x = s(t * 0.9) * 0.1); p.armR && (p.armR.rotation.x = s(t * 0.9 + 1.5) * 0.1); p.wingL && ((p.wingL.rotation.z = s(t * 1.2) * 0.12), (p.wingR.rotation.z = -s(t * 1.2) * 0.12)); }
}

/* ---------- weapons for the armory stand ---------- */
const METAL = { meadows: '#8f8a7c', blackforest: '#b07a42', swamp: '#7d8286', mountain: '#cfd8dd', plains: '#3f5a4a', mistlands: '#5f6f78', ashlands: '#c25a34', deepnorth: '#b8463c', ocean: '#cfc7ae' };
const TINT = { Fire: '#ff7a3d', Frost: '#7fd4ff', Lightning: '#ffe25e', Poison: '#9fdc4a', Spirit: '#d9c4ff' };
export function weaponModel(w) {
  const k = new Kit(), m = METAL[w.tier], wood = '#6b4a2f', grip = '#3a2a20', el = Object.keys(w.d).find((t) => TINT[t] && w.d[t] > 0), e = el && TINT[el]; k.part('body');
  const blade = (x, y, h, b) => { k.box(m, [x, y + h / 2, 0], [b, h, 0.05]); k.cone(m, [x, y + h + b * 0.55, 0], b * 0.7, b * 1.2, [0, Math.PI / 4, 0], undefined, 4); if (e) k.box(e, [x, y + h / 2, 0], [b * 0.22, h * 0.9, 0.07], undefined, 'glow'); };
  const axeHead = (x, y, s, d = 1) => { k.box(m, [x + d * 0.14 * s, y, 0], [0.24 * s, 0.24 * s, 0.09]); k.box(m, [x + d * 0.36 * s, y, 0], [0.24 * s, 0.62 * s, 0.05]); if (e) k.box(e, [x + d * 0.49 * s, y, 0], [0.04 * s, 0.6 * s, 0.06], undefined, 'glow'); };
  const F = {
    Sword: () => { k.limb(grip, [0, -0.85, 0], [0, -0.5, 0], 0.05); k.ball(m, [0, -0.92, 0], 0.09); k.box(m, [0, -0.46, 0], [0.42, 0.08, 0.12]); blade(0, -0.42, 1.25, 0.15); },
    Greatsword: () => { k.limb(grip, [0, -1.15, 0], [0, -0.55, 0], 0.055); k.ball(m, [0, -1.22, 0], 0.1); k.box(m, [0, -0.5, 0], [0.6, 0.1, 0.13]); blade(0, -0.45, 1.6, 0.24); },
    Knife: () => { k.limb(grip, [0, -0.6, 0], [0, -0.2, 0], 0.055); k.box(m, [0, -0.17, 0], [0.24, 0.06, 0.1]); blade(0, -0.14, 0.65, 0.14); if (w.name === 'Skoll and Hati') { k.limb(grip, [0.5, -0.6, 0], [0.5, -0.2, 0], 0.055); blade(0.5, -0.14, 0.65, 0.14); } },
    Axe: () => { k.limb(wood, [0, -1, 0], [0, 0.8, 0], 0.05); axeHead(0, 0.55, 1); }, 'Dual axes': () => both((d) => { k.limb(wood, [d * 0.3, -0.9, 0], [d * 0.3, 0.7, 0], 0.045); axeHead(d * 0.3, 0.45, 0.9, d); }),
    Battleaxe: () => { k.limb(wood, [0, -1.2, 0], [0, 1.1, 0], 0.055); axeHead(0, 0.75, 1.25); axeHead(0, 0.75, 1.25, -1); },
    Club: () => { if (w.name === 'Club') return k.limb(wood, [0, -0.9, 0], [0, 0.9, 0], 0.06, 0.19); if (w.name === 'Torch') { k.limb(wood, [0, -0.9, 0], [0, 0.4, 0], 0.06, 0.08); k.cone('#ff8a2b', [0, 0.75, 0], 0.2, 0.75, undefined, 'glow'); return k; } k.limb(wood, [0, -0.95, 0], [0, 0.55, 0], 0.05); k.ball(m, [0, 0.65, 0], 0.28, undefined, undefined, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; k.cone(e || m, [Math.sin(a) * 0.32, 0.65, Math.cos(a) * 0.32], 0.08, 0.24, [Math.cos(a) * 1.57, 0, -Math.sin(a) * 1.57], e ? 'glow' : undefined, 4); } },
    Sledge: () => { k.limb(wood, [0, -1.25, 0], [0, 0.7, 0], 0.06); k.box(m, [0, 0.8, 0], [1.05, 0.5, 0.5]); both((d) => k.box(e || grip, [d * 0.38, 0.8, 0], [0.08, 0.54, 0.54], undefined, e ? 'glow' : undefined)); },
    Spear: () => { k.limb(wood, [0, -1.4, 0], [0, 0.8, 0], 0.04); k.cone(m, [0, 1.12, 0], 0.13, 0.65, undefined, undefined, 4); if (e) k.ball(e, [0, 0.78, 0], 0.09, undefined, 'glow', 0); },
    Atgeir: () => { k.limb(wood, [0, -1.5, 0], [0, 0.7, 0], 0.045); blade(0, 0.65, 0.65, 0.17); k.box(m, [0.2, 0.7, 0], [0.32, 0.12, 0.05], [0, 0, 0.5]); },
    Bow: () => { k.chain(m, [[-0.35, -1.15, 0], [0.1, -0.7, 0], [0.25, -0.2, 0], [0.25, 0.2, 0], [0.1, 0.7, 0], [-0.35, 1.15, 0]], 0.055); k.limb('#e8e2cf', [-0.35, -1.15, 0], [-0.35, 1.15, 0], 0.012); k.limb(grip, [0.25, -0.2, 0], [0.25, 0.2, 0], 0.075); if (e) both((d) => k.ball(e, [0.1, d * 0.7, 0], 0.09, undefined, 'glow', 0)); },
    Crossbow: () => { k.box(wood, [0, -0.2, 0], [0.18, 1.7, 0.16]); k.chain(m, [[-0.85, 0.2, 0], [-0.4, 0.5, 0], [0, 0.58, 0], [0.4, 0.5, 0], [0.85, 0.2, 0]], 0.06); k.limb('#e8e2cf', [-0.85, 0.2, 0], [0, -0.1, 0.1], 0.012); k.limb('#e8e2cf', [0.85, 0.2, 0], [0, -0.1, 0.1], 0.012); if (e) k.ball(e, [0, 0.62, 0.05], 0.1, undefined, 'glow', 0); },
    Fists: () => both((d) => { k.box(grip, [d * 0.35, -0.2, 0], [0.38, 0.5, 0.3]); for (let i = -1; i < 2; i++) k.cone(m, [d * 0.35 + i * 0.12, 0.35, 0], 0.05, 0.65, undefined, undefined, 4); if (e) k.ball(e, [d * 0.35, -0.2, 0.17], 0.08, undefined, 'glow', 0); }),
    Staff: () => { k.limb(wood, [0, -1.4, 0], [0, 0.7, 0], 0.05); for (let i = 0; i < 4; i++) { const a = i * 1.57; k.chain(m, [[0, 0.6, 0], [Math.sin(a) * 0.24, 0.85, Math.cos(a) * 0.24], [Math.sin(a) * 0.12, 1.2, Math.cos(a) * 0.12]], 0.04, 0.02); } k.ball(e || '#d8584a', [0, 0.95, 0], 0.15, undefined, 'glow'); },
    Pickaxe: () => { k.limb(wood, [0, -1.1, 0], [0, 0.75, 0], 0.055); k.chain(m, [[-0.8, 0.35, 0], [-0.35, 0.65, 0], [0, 0.72, 0], [0.35, 0.65, 0], [0.8, 0.35, 0]], 0.08); },
    Arrow: () => { k.limb(wood, [0, -1.2, 0], [0, 0.95, 0], 0.03); k.cone(e || m, [0, 1.12, 0], 0.09, 0.36, undefined, e ? 'glow' : undefined, 4); for (let i = 0; i < 3; i++) k.box('#e8e2cf', [Math.sin(i * 2.09) * 0.09, -1, Math.cos(i * 2.09) * 0.09], [0.015, 0.4, 0.16], [0, i * 2.09, 0]); },
    Bomb: () => { k.ball('#6a5a3c', [0, -0.1, 0], [0.5, 0.52, 0.5]); k.cyl(grip, [0, 0.45, 0], 0.14, 0.2, 0.2); k.ball(e || '#9fdc4a', [0, 0.62, 0], 0.09, undefined, 'glow', 0); },
    Buckler: () => shield(0.62), 'Round shield': () => shield(0.92),
    'Tower shield': () => { k.box(m, [0, 0, 0], [1.25, 2.2, 0.1]); k.box(wood, [0, 0, 0.04], [1.08, 2.02, 0.08]); k.box(m, [0, 0, 0.09], [0.16, 2.1, 0.06]); k.box(m, [0, 0.35, 0.09], [1.15, 0.14, 0.06]); k.ball(m, [0, 0.35, 0.13], 0.2); },
  };
  const shield = (r) => { k.cyl(m, [0, 0, 0], r, r, 0.1, [Math.PI / 2, 0, 0], undefined, 20); k.cyl(wood, [0, 0, 0.03], r * 0.88, r * 0.88, 0.1, [Math.PI / 2, 0, 0], undefined, 20); for (let i = 0; i < 4; i++) k.box(m, [0, 0, 0.085], [r * 1.75, 0.06, 0.02], [0, 0, i * 0.785]); k.ball(m, [0, 0, 0.1], r * 0.24); };
  F.Bolt = F.Arrow;
  (F[w.cls] || F.Sword)();
  return k.build();
}
