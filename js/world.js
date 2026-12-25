// The 3D map: nine islands, their creatures, weather, camera and picking.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { BIOMES } from './data/biomes.js';
import { CREATURES } from './data/creatures.js';
import { FISH } from './data/fish.js';
import { creatureModel, animate, footprint } from './models.js';
import { terrain, cover, landmarks, height, R } from './props.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ENV = { // sky top, horizon, fog near/far, sun colour/intensity, ambient sky/ground/intensity, weather, sea
  world: ['#4d8fc4', '#cfe3e8', 170, 420, '#fff1d6', 2.6, '#d5e8f5', '#6f7a5c', 1.5, null, '#2f7296'],
  meadows: ['#4f9ad6', '#d6ebee', 60, 190, '#fff0cf', 2.8, '#d8ecf8', '#7f8f55', 1.5, 'pollen', '#3a86a6'],
  blackforest: ['#4a7386', '#a3b8b0', 34, 125, '#f3e3bd', 1.9, '#a9c4c4', '#3f5238', 1.35, 'pollen', '#2f6478'],
  swamp: ['#3a4838', '#6f7c5e', 24, 95, '#d3dca4', 1.9, '#a8b894', '#5a5a3c', 2.1, 'rain', '#3f4a34'],
  mountain: ['#6fa3cc', '#e2eef4', 42, 150, '#ffffff', 2.5, '#dcecf8', '#8fa3b3', 1.4, 'snow', '#3c7394'],
  plains: ['#6aaad6', '#f5e3b4', 60, 190, '#ffe0a0', 3.0, '#f3ead0', '#a08a4a', 1.4, 'pollen', '#3a86a6'],
  mistlands: ['#4c5c62', '#8b9a9c', 17, 66, '#cfe0dc', 1.25, '#a3b8b8', '#33413c', 1.55, 'mist', '#33505a'],
  ashlands: ['#4a1a18', '#c4573a', 34, 125, '#ffc49a', 2.9, '#e8a888', '#6a4038', 1.9, 'ember', '#7a3a30'],
  deepnorth: ['#33527c', '#c6dcea', 44, 155, '#eaf4ff', 2.0, '#c8dcf0', '#7f95ab', 1.55, 'snow', '#2f5f80'],
  ocean: ['#3f7fae', '#bfd9e2', 55, 200, '#fff4dd', 2.4, '#c8e2f0', '#2f5f78', 1.4, null, '#1f5f86'],
};

export function createWorld(canvas, on) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const small = innerWidth < 760;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 2)); renderer.shadowMap.enabled = !small; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.5, 900), ctl = new OrbitControls(camera, canvas);
  ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.maxPolarAngle = 1.46; ctl.minPolarAngle = 0.15; ctl.zoomSpeed = 0.7; ctl.rotateSpeed = 0.6;
  scene.fog = new THREE.Fog('#fff', 100, 300);
  const sun = new THREE.DirectionalLight('#fff', 2.5), amb = new THREE.HemisphereLight('#fff', '#888', 1.5); scene.add(sun, sun.target, amb);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  const skyU = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 top,low;void main(){float t=smoothstep(-.02,.55,p.y);gl_FragColor=vec4(mix(low,top,t),1.);\n#include <colorspace_fragment>\n}' })); scene.add(sky);

  // sea
  const seaG = new THREE.PlaneGeometry(420, 420, 110, 110).rotateX(-Math.PI / 2), sea = new THREE.Mesh(seaG, new THREE.MeshStandardMaterial({ color: '#2f7296', roughness: 0.32, metalness: 0.08, flatShading: true, transparent: true, opacity: 0.94 })); scene.add(sea);
  const far = new THREE.Mesh(new THREE.CircleGeometry(880, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.08 })); far.position.y = -1.6; far.material.color = sea.material.color; scene.add(far); // flat water out to the horizon
  const sp = seaG.attributes.position, sx = Float32Array.from({ length: sp.count }, (_, i) => sp.getX(i)), sz = Float32Array.from({ length: sp.count }, (_, i) => sp.getZ(i));
  let swell = 0.22;
  const waveAt = (x, z, t) => (Math.sin(x * 0.22 + t * 1.1) * 0.5 + Math.sin(z * 0.31 - t * 0.8) * 0.35 + Math.sin((x + z) * 0.13 + t * 0.6) * 0.6) * swell - 0.12;

  /* ---------- islands ---------- */
  const islands = {}, targets = [];
  const roster = (id) => [...CREATURES.filter((c) => c.biomes.includes(id)).map((c) => ({ c, id: c.id })), ...FISH.filter((f) => f.biomes.includes(id)).map((f) => ({ f, id: f.name.toLowerCase().replace(/ /g, '-') }))];
  const WATER = new Set(['serpent', 'bonemaw', 'leviathan', 'leech']);

  function layout(id) {
    const list = roster(id), out = [];
    const wet = list.filter((e) => e.f || WATER.has(e.id)), dry = list.filter((e) => !wet.includes(e)).sort((a, b) => footprint(a.id) - footprint(b.id));
    // land: rows from the front (small) to the back (large)
    let z = 14.5; const rows = [];
    while (dry.length) {
      const row = []; let w = 0; const half = Math.min(12.2, Math.sqrt(Math.max(0, (R - 5) ** 2 - z * z)));
      while (dry.length && row.length < 6) { const r = footprint(dry[0].id) * 1.12 + 0.55; if (row.length && w + r * 2 > half * 2) break; w += r * 2; row.push([dry.shift(), r]); }
      const depth = Math.max(...row.map((e) => e[1])); z -= depth; const gap = Math.min(1.8, (half * 2 - w) / (row.length + 1)); let x = -(w + gap * (row.length - 1)) / 2;
      row.forEach(([e, r], i) => { x += r; rows.push([e, x + (rows.length % 2 ? 0.3 : -0.3), z + ((i % 2) - 0.5) * 0.9, r]); x += r + gap; }); z -= depth * 0.8;
    }
    const shift = Math.max(0, -7.2 - (rows.at(-1)?.[2] ?? 0)); // keep the last row in front of the landmarks
    rows.forEach(([e, x, zz, r]) => out.push({ e, x, z: Math.min(zz + shift * 0.8, 16), r }));
    wet.forEach((e, i) => {
      if (id === 'ocean') { const spot = { serpent: [-9, 7], leviathan: [-1, -7] }[e.id] || [2 + i * 2.6 - 5, 14.5 - (i % 2) * 2.2]; out.push({ e, x: spot[0], z: spot[1], r: footprint(e.id), wet: 1 }); return; }
      if (e.id === 'leech') { out.push({ e, x: -9, z: 9, r: 1, wet: 1 }); return; }
      const big = e.id === 'bonemaw', a = big ? 0.95 : -0.62 + i * 0.3, q = big ? R + 3 : R + 0.7; out.push({ e, x: Math.sin(a) * q, z: Math.cos(a) * q, r: footprint(e.id), wet: 1 });
    });
    return out;
  }

  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  for (const b of BIOMES) {
    const g = new THREE.Group(), id = b.id; g.position.set(b.pos[0], 0, b.pos[1]); scene.add(g);
    const isl = (islands[id] = { b, g, critters: [], built: false, spots: layout(id), y: 0, sink: 0 });
    if (id !== 'ocean') g.add(terrain(id));
    g.add(cover(id, isl.spots.filter((s) => !s.wet).map((s) => [s.x, s.z, s.r]))); isl.marks = landmarks(id); g.add(isl.marks);
    isl.marks.children.forEach((o) => { if (o.userData.place) { o.userData.biome = id; targets.push(o); } });
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 9, 20), hitMat); hit.position.y = 3; hit.userData.island = id; g.add(hit); isl.hit = hit;
  }
  // Creature meshes are built the first time an island is visited.
  function populate(id) {
    const isl = islands[id]; if (isl.built) return; isl.built = true;
    for (const s of isl.spots) {
      const m = creatureModel(s.e.id), a = m.userData.anim, flies = a === 'fly', h = s.wet ? -0.1 : Math.max(height(id, s.x, s.z), id === 'swamp' ? 0.02 : 0);
      m.position.set(s.x, h + (flies ? (s.r > 2 ? 0.6 : 0.7) : 0), s.z); m.rotation.y = -s.x * 0.035 + (s.x > 0 ? -0.25 : 0.25) + (s.e.id === 'leviathan' ? 0.5 : 0);
      const box = m.userData.box, size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(size.x, 0.9), Math.max(size.y, 0.9), Math.max(size.z, 0.9)), hitMat); hit.position.copy(mid); m.add(hit);
      const cr = { m, hit, s, id: s.e.id, home: m.position.clone(), face: m.rotation.y, t0: Math.random() * 20, walk: 0, goal: null, wait: Math.random() * 6, top: Math.min(box.max.y, 9), roam: s.wet || ['sway', 'perch', 'still', 'turret'].includes(a) || s.r > 2.6 ? 0 : 0.55 };
      hit.userData.critter = cr; cr.biome = id; isl.critters.push(cr); isl.g.add(m);
    }
  }

  // selection ring
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false })); ring.visible = false; scene.add(ring);

  /* ---------- weather ---------- */
  const N = small ? 700 : 1500, wp = new Float32Array(N * 3), wv = new Float32Array(N); for (let i = 0; i < N; i++) { wp[i * 3] = (Math.random() - 0.5) * 60; wp[i * 3 + 1] = Math.random() * 26; wp[i * 3 + 2] = (Math.random() - 0.5) * 60; wv[i] = 0.6 + Math.random() * 0.8; }
  const tex = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); return new THREE.CanvasTexture(c); };
  const dot = tex((x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.4, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const streak = tex((x) => { const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.9)'); x.fillStyle = g; x.fillRect(31, 0, 2, 64); });
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); const wm = new THREE.PointsMaterial({ size: 0.2, map: dot, transparent: true, depthWrite: false, sizeAttenuation: true }), weather = new THREE.Points(wg, wm); weather.visible = false; weather.frustumCulled = false; scene.add(weather);
  const WX = { rain: ['#b8c8b8', 0.9, streak, 26, 0.4, 0.55, 1], snow: ['#ffffff', 0.17, dot, 2.4, 1.2, 0.9, 1], ember: ['#ff8a3a', 0.2, dot, -1.8, 1.6, 0.95, 0.35], pollen: ['#fff6c8', 0.09, dot, 0.12, 0.6, 0.6, 0.18], mist: ['#d8e6e4', 0.1, dot, 0.05, 0.4, 0.5, 0.2] };
  let wx = null;
  const setWeather = (k) => { wx = WX[k] || null; weather.visible = !!wx; if (!wx) return; wm.color.set(wx[0]); wm.size = wx[1]; wm.map = wx[2]; wm.opacity = wx[5]; wm.blending = k === 'ember' ? THREE.AdditiveBlending : THREE.NormalBlending; wm.needsUpdate = true; wg.setDrawRange(0, Math.floor(N * wx[6])); };
  const fogSprites = new THREE.Group(); { const cloud = tex((x) => { for (let i = 0; i < 9; i++) { const a = 14 + Math.random() * 36, b = 22 + Math.random() * 20, r = 10 + Math.random() * 12, g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); } }); const [mx, mz] = BIOMES.find((b) => b.id === 'mistlands').pos; for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloud, color: '#c3d2d2', transparent: true, opacity: 0.5, depthWrite: false })); const a = i * 2.4, q = 7 + (i % 6) * 3; s.position.set(mx + Math.sin(a) * q, 2 + (i % 5) * 1.1, mz + Math.cos(a) * q * (Math.cos(a) > 0 ? 0.35 : 1) - 5); s.scale.set(15 + (i % 4) * 4, 7 + (i % 3) * 2, 1); s.userData.x = s.position.x; fogSprites.add(s); } } scene.add(fogSprites);

  /* ---------- environment and camera ---------- */
  const cur = { top: new THREE.Color(ENV.world[0]), low: new THREE.Color(ENV.world[1]), near: 170, far: 420, sun: new THREE.Color(ENV.world[4]), si: 2.6, as: new THREE.Color(ENV.world[6]), ag: new THREE.Color(ENV.world[7]), ai: 1.5, sea: new THREE.Color(ENV.world[10]) };
  let env = ENV.world, active = null, tween = null, pad = { left: 0, right: 0, top: 0, bottom: 0 }, hovered = null, selected = null, matches = null;
  const c1 = new THREE.Color();
  function lerpEnv(k) {
    const e = env; cur.top.lerp(c1.set(e[0]), k); cur.low.lerp(c1.set(e[1]), k); cur.near += (e[2] - cur.near) * k; cur.far += (e[3] - cur.far) * k; cur.sun.lerp(c1.set(e[4]), k); cur.si += (e[5] - cur.si) * k; cur.as.lerp(c1.set(e[6]), k); cur.ag.lerp(c1.set(e[7]), k); cur.ai += (e[8] - cur.ai) * k; cur.sea.lerp(c1.set(e[10]), k);
    skyU.top.value.copy(cur.top); skyU.low.value.copy(cur.low); scene.fog.color.copy(cur.low); const zoomOut = Math.max(1, camera.position.distanceTo(ctl.target) / (active ? 42 : 180)); scene.fog.near = cur.near * zoomOut; scene.fog.far = cur.far * zoomOut;
    sun.color.copy(cur.sun); sun.intensity = cur.si; amb.color.copy(cur.as); amb.groundColor.copy(cur.ag); amb.intensity = cur.ai; sea.material.color.copy(cur.sea);
  }
  const aspect = () => { const w = innerWidth - pad.right - pad.left, h = innerHeight - pad.bottom - pad.top; return w / h; };
  // The camera fov covers the full canvas, so a short free area needs extra distance.
  const frameScale = () => Math.max(1, (0.72 * innerHeight) / (innerHeight - pad.bottom - pad.top));
  function fly(pos, look, ms = 1700) {
    if (still) ms = 0; if (!ms) { camera.position.copy(pos); ctl.target.copy(look); tween = null; ctl.update(); return; }
    tween = { p0: camera.position.clone(), t0: ctl.target.clone(), p1: pos, t1: look, at: 0, ms, lift: Math.min(26, camera.position.distanceTo(pos) * 0.16) };
  }
  function shot(id) {
    if (!id) { const k = Math.max(1.16, 1.62 / aspect()) * Math.min(2.2, frameScale()); return [new THREE.Vector3(0, 132 * k, 122 * k), new THREE.Vector3(0, 0, 5)]; }
    const [x, z] = islands[id].b.pos, k = Math.min(2.3, Math.max(1, 1.25 / aspect()) * frameScale()); return [new THREE.Vector3(x, 11.8 * k, z + 30.5 * k), new THREE.Vector3(x, 1.7, z + 1)];
  }
  function go(id, instant) {
    active = id; env = ENV[id || 'world']; selected = null; hovered = null; ring.visible = false; setWeather(env[9]); swell = id === 'ocean' ? 0.75 : id === 'swamp' ? 0.1 : 0.24;
    if (id) { populate(id); const [x, z] = islands[id].b.pos; weather.position.set(x, 0, z); sun.position.set(x + 16, 34, z + 22); sun.target.position.set(x, 0, z); ctl.minDistance = 4; ctl.maxDistance = 95; ctl.enablePan = false; } else { sun.position.set(40, 90, 60); sun.target.position.set(0, 0, 0); ctl.minDistance = 60; ctl.maxDistance = 620; }
    for (const [k, i] of Object.entries(islands)) i.critters.forEach((c) => (c.m.visible = k === id || (!id && k === 'ocean')));
    fogSprites.visible = !id || id === 'mistlands'; fogSprites.children.forEach((s) => (s.material.opacity = id ? 0.34 : 0.6));
    const [p, l] = shot(id); fly(p, l, instant ? 0 : 1700); if (instant) lerpEnv(1);
  }
  function focus(cid) {
    const isl = islands[active], c = isl?.critters.find((x) => x.id === cid); selected = c || null; ring.visible = !!c; if (!c) { if (active) fly(...shot(active), 1000); return; }
    const w = c.home.clone().add(isl.g.position), h = Math.max(1, c.top), d = Math.max(5.4, h * 2.45, c.s.r * 3.7) * Math.max(1, 0.95 / aspect()) * frameScale(), dir = new THREE.Vector3(Math.sin(c.face) * 0.6 + 0.12, 0.3, 1).normalize();
    const look = w.clone(); look.y += h * 0.48; fly(look.clone().addScaledVector(dir, d), look, 1000);
  }
  function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; const w = innerWidth, h = innerHeight; camera.setViewOffset(w, h, (pad.right - pad.left) / 2, (pad.bottom - pad.top) / 2, w, h); camera.updateProjectionMatrix(); }
  addEventListener('resize', resize);

  /* ---------- picking ---------- */
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null;
  function pick(ev) {
    mouse.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1); ray.setFromCamera(mouse, camera);
    if (!active) { const h = ray.intersectObjects(Object.values(islands).map((i) => i.hit))[0]; return h ? { island: h.object.userData.island } : null; }
    const h = ray.intersectObjects(islands[active].critters.map((c) => c.hit))[0]; const p = ray.intersectObjects(islands[active].marks.children, true)[0];
    let po = p?.object; while (po && !po.userData.place) po = po.parent;
    if (h && !(po && p.distance < h.distance - 1.5)) return { critter: h.object.userData.critter }; return po ? { place: po.userData.place } : null;
  }
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' || e.buttons) return; const p = pick(e); hovered = p?.critter || null; canvas.style.cursor = p && (p.critter || p.island) ? 'pointer' : 'grab'; on.hover(p, e.clientX, e.clientY); });
  canvas.addEventListener('pointerleave', () => { hovered = null; on.hover(null); });
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; tween = null; });
  canvas.addEventListener('pointerup', (e) => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; on.click(pick(e), e.clientX, e.clientY, e.pointerType); });
  canvas.addEventListener('wheel', () => { tween = null; }, { passive: true });

  // During a close-up, creatures standing between the camera and the subject step out of view.
  const va = new THREE.Vector3(), vb = new THREE.Vector3();
  const blocks = (c) => { const g = islands[active].g.position; va.copy(selected.m.position).add(g).sub(camera.position); vb.copy(c.m.position).add(g).sub(camera.position); va.y = vb.y = 0; const d = va.length(), a = vb.dot(va) / d; return a < d - 0.5 && Math.sqrt(Math.max(0, vb.lengthSq() - a * a)) < c.s.r + selected.s.r + 0.8; };
  // Lift the ring over the bumps it covers so slopes do not cut it.
  const ringY = (c) => { const { x, z } = c.m.position, r = footprint(c.id) * 1.15; let y = height(c.biome, x, z); for (let i = 0; i < 8; i++) y = Math.max(y, height(c.biome, x + Math.sin(i * 0.785) * r, z + Math.cos(i * 0.785) * r)); return y; };

  /* ---------- frame ---------- */
  const clock = new THREE.Clock(), v = new THREE.Vector3(); let T = 0;
  function frame() {
    if (document.hidden) return; const dt = Math.min(0.05, clock.getDelta()); T += dt; const t = still ? 0 : T;
    if (tween) { tween.at += dt * 1000; const q = Math.min(1, tween.at / tween.ms), e = q < 0.5 ? 4 * q ** 3 : 1 - (-2 * q + 2) ** 3 / 2; camera.position.lerpVectors(tween.p0, tween.p1, e); camera.position.y += Math.sin(q * Math.PI) * tween.lift; ctl.target.lerpVectors(tween.t0, tween.t1, e); if (q === 1) tween = null; }
    ctl.update(); lerpEnv(1 - Math.exp(-dt * 2.6)); sky.position.copy(camera.position);
    if (!still || T < 0.2) { for (let i = 0; i < sp.count; i++) sp.array[i * 3 + 1] = waveAt(sx[i], sz[i], t); sp.needsUpdate = true; }
    if (wx && !still) { const [, , , fall, sway] = wx, m = wg.drawRange.count; for (let i = 0; i < m; i++) { let y = wp[i * 3 + 1] - fall * wv[i] * dt; if (y < 0) y += 26; if (y > 26) y -= 26; wp[i * 3 + 1] = y; wp[i * 3] += Math.sin(t * 0.9 + i) * sway * dt; } wg.attributes.position.needsUpdate = true; }
    if (fogSprites.visible) fogSprites.children.forEach((s, i) => (s.position.x = s.userData.x + Math.sin(t * 0.12 + i) * 2.5));
    for (const [id, isl] of Object.entries(islands)) { // "Where am I?" sinks islands that do not match
      const want = active ? (id === active ? 0 : -42) : matches && !matches.includes(id) ? -9 : 0; isl.y += (want - isl.y) * (still ? 1 : Math.min(1, dt * 3.2)); isl.g.position.y = isl.y; isl.g.visible = isl.y > -36;
    }
    {
      const here = active || 'ocean', isl = islands[here]; // the ocean also moves on the overview
      isl.marks.children.forEach((o) => { if (o.userData.make === 'ship' || o.userData.make === 'berg') { const w = waveAt(o.position.x + isl.g.position.x, o.position.z + isl.g.position.z, t); o.position.y = w + 0.1; o.rotation.z = Math.sin(t * 0.8) * 0.05; } });
      for (const c of isl.critters) {
        const m = c.m, hold = c === hovered || c === selected; c.wait -= dt;
        if (active) m.visible = !selected || c === selected || !blocks(c);
        if (c.roam && !still && !hold) {
          if (!c.goal && c.wait < 0) { const a = Math.random() * 6.28, r = Math.random() * c.roam * c.s.r; c.goal = [c.home.x + Math.sin(a) * r, c.home.z + Math.cos(a) * r]; }
          if (c.goal) { const dx = c.goal[0] - m.position.x, dz = c.goal[1] - m.position.z, d = Math.hypot(dx, dz); if (d < 0.06) { c.goal = null; c.wait = 2 + Math.random() * 6; } else { const sp2 = Math.min(d, dt * 0.55), want = Math.atan2(dx, dz); m.position.x += (dx / d) * sp2; m.position.z += (dz / d) * sp2; if (m.userData.anim !== 'fly') m.position.y = Math.max(height(here, m.position.x, m.position.z), here === 'swamp' ? 0.02 : 0); let da = want - m.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); m.rotation.y += da * Math.min(1, dt * 4); } }
        }
        if (!c.goal || hold) { let da = c.face - m.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); m.rotation.y += da * Math.min(1, dt * 1.5); }
        c.walk += ((c.goal && !hold ? 1 : 0) - c.walk) * Math.min(1, dt * 6);
        if (c.s.wet) m.position.y = waveAt(m.position.x + isl.g.position.x, m.position.z + isl.g.position.z, t) + (c.s.e.f ? 0.42 + Math.sin(t * 1.3 + c.t0) * 0.35 : 0); if (c.id === 'leech') m.position.y = Math.max(0.09, height(here, m.position.x, m.position.z)) + 0.08;
        animate(m, t + c.t0, c.walk);
        if (c === selected || (c === hovered && !selected)) { ring.visible = true; ring.position.set(m.position.x + isl.g.position.x, (c.s.wet ? 0.25 : ringY(c)) + 0.1, m.position.z + isl.g.position.z); ring.scale.setScalar(footprint(c.id) * 1.15 + 0.1); ring.material.opacity = c === selected ? 0.9 : 0.55; }
      }
      if (!hovered && !selected) ring.visible = false;
    }
    renderer.render(scene, camera); on.frame?.();
  }
  resize(); populate('ocean'); go(null, true);

  const project = (x, y, z) => { v.set(x, y, z).project(camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, front: v.z < 1, d: camera.position.distanceTo(v.set(x, y, z)) }; };
  return {
    go, focus, start: () => renderer.setAnimationLoop(frame), stop: () => renderer.setAnimationLoop(null),
    get active() { return active; }, setPad(p) { if (Object.keys(p).every((k) => p[k] === pad[k])) return; pad = p; resize(); }, refit() { if (!selected) fly(...shot(active), 600); },
    setMatches(m) { matches = m; }, hover(id) { hovered = id && active ? islands[active].critters.find((c) => c.id === id) || null : null; },
    zoom(f) { tween = null; const d = camera.position.clone().sub(ctl.target).multiplyScalar(f); camera.position.copy(ctl.target).add(d); }, turn(a) { tween = null; const d = camera.position.clone().sub(ctl.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), a); camera.position.copy(ctl.target).add(d); },
    islandLabels: () => BIOMES.map((b) => ({ id: b.id, sunk: islands[b.id].y < -4, ...project(b.pos[0], islands[b.id].y + (b.id === 'mountain' ? 17 : 8), b.pos[1]) })),
    critterLabels: () => (active ? islands[active].critters.map((c) => ({ id: c.id, sel: c === selected, ...project(c.m.position.x + islands[active].g.position.x, c.m.position.y + c.top + 0.35, c.m.position.z + islands[active].g.position.z) })) : []),
    critterPoint(id) { const c = islands[active]?.critters.find((x) => x.id === id); return c && project(c.m.position.x + islands[active].g.position.x, c.m.position.y + c.top * 0.6, c.m.position.z + islands[active].g.position.z); },
    info: () => renderer.info.render,
  };
}

/** Small turntable viewer used in the bestiary and armory. */
export function createViewer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100), ctl = new OrbitControls(cam, canvas); ctl.enablePan = false; ctl.enableZoom = false; ctl.enableDamping = true; ctl.autoRotate = !still; ctl.autoRotateSpeed = 2.2;
  const key = new THREE.DirectionalLight('#fff2dc', 3.2), rim = new THREE.DirectionalLight('#9fd0ff', 2); key.position.set(3, 5, 4); rim.position.set(-4, 2, -4); scene.add(key, rim, new THREE.HemisphereLight('#dfeaf0', '#4a4a40', 1.5));
  let model = null, t = 0, live = false; const clock = new THREE.Clock();
  const loop = () => { const dt = Math.min(0.05, clock.getDelta()); t += dt; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const s = r.getSize(new THREE.Vector2()); if (s.x !== w || s.y !== h) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } if (model?.userData.anim && !still) animate(model, t, 0.6); ctl.update(); r.render(scene, cam); };
  return {
    show(m) {
      if (model) { scene.remove(model); model.traverse((o) => o.geometry?.dispose()); } model = m; scene.add(m); const b = new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); m.position.sub(c);
      const a = Math.min(1, (canvas.clientWidth || 1) / (canvas.clientHeight || 1)), d = Math.max(s.y, Math.hypot(s.x, s.z) * 0.85) * 0.5 / Math.tan(0.28) / a * 1.22 + 0.4; cam.position.set(d * 0.45, d * 0.22, d * 0.87); cam.near = d / 50; cam.far = d * 6; cam.updateProjectionMatrix(); ctl.target.set(0, 0, 0);
      if (!live) { live = true; r.setAnimationLoop(loop); }
    },
    stop() { live = false; r.setAnimationLoop(null); },
  };
}
