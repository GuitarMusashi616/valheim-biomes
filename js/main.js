import { BIOMES, BIOME, CLUES } from './data/biomes.js';
import { CREATURES } from './data/creatures.js';
import { FISH } from './data/fish.js';
import { WEAPONS } from './data/weapons.js';
import { FOODS } from './data/foods.js';
import { ITEMS } from './data/items.js';
import { MECHANICS } from './data/mechanics.js';
import { PORTRAITS } from './data/portraits.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const num = (n) => n.toLocaleString('en-US');
const TYPES = ['Blunt', 'Slash', 'Pierce', 'Fire', 'Frost', 'Lightning', 'Poison', 'Spirit'];
const CR = Object.fromEntries(CREATURES.map((c) => [c.id, c]));
const canvas = $('#scene'), panel = $('#panel'), sheet = $('#sheet'), card = $('#card'), labels = $('#labels'), rail = $('#rail');

/* ---------- saved preferences ---------- */
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('tw-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tw-' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const you = { hp: 100, armor: 20, ...store.get('you', {}) }; let stars = 0;

/* ---------- game maths ---------- */
export const mult = (c, t) => (c.immune.includes(t) ? 0 : c.vweak.includes(t) ? 2 : c.weak.includes(t) ? 1.5 : c.vresist.includes(t) ? 0.25 : c.resist.includes(t) ? 0.5 : 1);
const reduce = (d, a) => (a <= 0 ? d : a < d / 2 ? d - a : (d * d) / (4 * a));
const sum = (d) => Object.entries(d).reduce((n, [t, v]) => n + (t === 'Pickaxe' ? 0 : v), 0);
const starDmg = [1, 1.5, 2], starHp = [1, 2, 3];
const canStar = (c) => c.kind !== 'boss' && c.kind !== 'miniboss';
const worst = (c) => c.attacks.reduce((m, a) => Math.max(m, sum(a.d)), 0) * (canStar(c) ? starDmg[stars] : 1);
function verdict(c) {
  const w = worst(c); if (!w) return null; const t = reduce(w, you.armor), n = Math.ceil(you.hp / t);
  return { taken: Math.round(t), hits: n, text: n <= 1 ? 'Kills you in one hit' : `Kills you in ${n} hits`, bad: n <= 1 ? 3 : n <= 3 ? 2 : n <= 6 ? 1 : 0 };
}
const vsWeapon = (w, c) => Object.entries(w.d).reduce((n, [t, v]) => n + v * (t === 'Pickaxe' ? (c.vweak.includes('Pickaxe') ? 2 : 0) : mult(c, t)), 0);

/* ---------- shared pieces ---------- */
const pic = (id, s = 44) => { const i = PORTRAITS.indexOf(id); return i < 0 ? '' : `<span class="pic" style="--s:${s}px;--x:${i % 10};--y:${Math.floor(i / 10)};--rows:${Math.ceil(PORTRAITS.length / 10)}" aria-hidden="true"></span>`; };
const ICON = { Blunt: 'M3 9h7V4h3v9h-3', Slash: 'M3 13 13 3', Pierce: 'M8 14V3M5 6l3-4 3 4', Fire: 'M8 14c-4 0-5-4-2-7 0 2 1 2 1 2 0-3 1-5 3-7 0 3 3 4 3 8 0 2-2 4-5 4z', Frost: 'M8 2v12M3 5l10 6M13 5 3 11', Lightning: 'M9 2 4 9h4l-1 5 5-7H8z', Poison: 'M8 2c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8z', Spirit: 'M4 14V7a4 4 0 0 1 8 0v7l-2-2-2 2-2-2z' };
const icon = (t) => `<svg class="ti" viewBox="0 0 16 16" aria-hidden="true"><path d="${ICON[t] || ''}"/></svg>`;
const MULT = { 2: ['×2', 'great'], 1.5: ['×1.5', 'good'], 1: ['×1', 'even'], 0.5: ['×½', 'poor'], 0.25: ['×¼', 'poor'], 0: ['0', 'none'] };
const WORD = { 2: 'very weak', 1.5: 'weak', 1: 'normal', 0.5: 'resists', 0.25: 'strongly resists', 0: 'immune' };
const strip = (c) => `<ul class="strip" aria-label="Damage multipliers">${TYPES.map((t) => { const m = mult(c, t); return `<li class="${MULT[m][1]} t-${t}" title="${t}: ${WORD[m]}">${icon(t)}<b>${t}</b><i>${MULT[m][0]}</i></li>`; }).join('')}</ul>`;
function weakLine(c) {
  const w = [...c.vweak.map((t) => t + ' ×2'), ...c.weak.map((t) => (TYPES.includes(t) ? t + ' ×1.5' : t))];
  if (w.length) return `<p class="weak"><b>Weak to</b> ${w.map((x) => `<span class="tag t-${x.split(' ')[0]}">${TYPES.includes(x.split(' ')[0]) ? icon(x.split(' ')[0]) : ''}${x}</span>`).join(' ')}</p>`;
  const bad = TYPES.filter((t) => mult(c, t) < 1); if (c.kind === 'passive' && !bad.length) return '';
  return `<p class="weak none"><b>No weakness.</b> ${bad.length ? `Avoid ${bad.join(', ').toLowerCase()}.` : 'Everything does normal damage.'}</p>`;
}
const dmgText = (d, k = 1) => Object.entries(d).map(([t, v]) => `<span class="dt t-${t}">${icon(t)}${Math.round(v * k)} ${t.toLowerCase()}</span>`).join(' ') || '<span class="dt">No damage</span>';
const KIND = { hostile: 'Hostile', neutral: 'Neutral until attacked', passive: 'Harmless', boss: 'Boss', miniboss: 'Miniboss', minion: 'Summoned' };
const skulls = (n) => `<span class="danger d${n}" title="Danger ${n} of 5"><span class="sr">Danger ${n} of 5</span>${'<i></i>'.repeat(5)}</span>`;
const hpText = (c) => (c.hp ? num(c.hp * (canStar(c) ? starHp[stars] : 1)) : 'None');
const bname = (id) => BIOME[id].name;
const homeOf = (c, here) => (here && c.biomes.includes(here) ? here : c.biomes[0]);
const link = (c, here) => `#/b/${homeOf(c, here)}/${c.id}`;
const youBar = () => `<fieldset class="you"><legend>You</legend><label>Health <input type="number" inputmode="numeric" min="25" max="500" step="5" data-you="hp" value="${you.hp}"></label><label>Armor <input type="number" inputmode="numeric" min="0" max="250" step="2" data-you="armor" value="${you.armor}"></label></fieldset>`;
document.addEventListener('input', (e) => { const k = e.target.dataset?.you; if (!k) return; const v = Math.max(0, +e.target.value || 0); you[k] = k === 'hp' ? Math.max(1, v) : v; store.set('you', you); $$('[data-verdict]').forEach((el) => { el.outerHTML = verdictHtml(CR[el.dataset.verdict]); }); });
const verdictHtml = (c) => { const v = verdict(c); return `<p class="verdict v${v ? v.bad : 0}" data-verdict="${c.id}">${v ? `<b>${v.text}</b><span>${v.taken} damage from its hardest hit, unblocked, with ${you.hp} health and ${you.armor} armor</span>` : '<b>Cannot hurt you</b>'}</p>`; };

/* ---------- hover card ---------- */
let cardFor = null, lastXY = [0, 0];
const cardHtml = (c) => { const v = verdict(c); return `
  <header><h3>${esc(c.name)}</h3><span>${KIND[c.kind]}</span></header>
  <p class="facts"><b>${c.hp ? hpText(c) : 'No'}</b> health${v ? ` <em class="v${v.bad}">${v.text}</em>` : ''}</p>
  ${weakLine(c)}${c.kind === 'passive' && !c.weak.length ? '' : strip(c)}${c.weakpoint ? `<p class="wp"><b>Weak point</b> ${esc(c.weakpoint)}</p>` : ''}
  <ul class="tips">${c.tips.slice(0, 2).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
  ${c.attacks.length ? `<p class="hit"><b>Hardest hit</b> ${(() => { const a = c.attacks.reduce((m, x) => (sum(x.d) > sum(m.d) ? x : m)); return `${esc(a.n)}: ${dmgText(a.d)}`; })()}</p>` : ''}
  ${c.drops.length ? `<p class="drops"><b>Drops</b> ${c.drops.map((d) => esc(d[0])).join(', ')}</p>` : ''}
  <footer>Click for everything</footer>`; };
const fishHtml = (f) => `<header><h3>${esc(f.name)}</h3><span>Fish</span></header><p class="facts">Takes <b>${esc(f.bait)}</b></p><p class="drops"><b>May also hold</b> ${esc(f.bonus)}</p>`;
function showCard(html, key, x, y) {
  if (key !== cardFor) { card.innerHTML = html; cardFor = key; } card.hidden = false; lastXY = [x, y];
  const w = card.offsetWidth, h = card.offsetHeight, pad = 14, right = innerWidth - (panel.hidden || innerWidth < 860 ? 0 : panel.offsetWidth + 24);
  let l = x + 22, t = y - h * 0.35; if (l + w > right - pad) l = x - w - 22; l = Math.max(pad, Math.min(l, innerWidth - w - pad)); t = Math.max(68, Math.min(t, innerHeight - h - pad));
  card.style.transform = `translate(${Math.round(l)}px,${Math.round(t)}px)`;
}
function hideCard() { card.hidden = true; cardFor = null; }

/* ---------- the 3D world (optional: the guide still works without WebGL) ---------- */
let world = null, W = null;
try {
  W = await import('./world.js');
  world = W.createWorld(canvas, {
    hover(p, x, y) {
      if (!p) return hideCard();
      if (p.critter) { const c = CR[p.critter.id]; return showCard(c ? cardHtml(c) : fishHtml(p.critter.s.e.f), p.critter.id, x, y); }
      if (p.place) return showCard(`<header><h3>${esc(p.place.name)}</h3><span>Place</span></header><p>${esc(p.place.note)}</p>`, p.place.name, x, y);
      if (p.island) { const b = BIOME[p.island]; return showCard(`<header><h3>${b.name}</h3><span>${esc(b.range)}</span></header><p>${esc(b.tell)}</p>`, p.island, x, y); }
    },
    click(p, x, y, type) {
      hideCard(); if (!p) return; if (p.island) return void (location.hash = `#/b/${p.island}`);
      if (p.critter) { const c = CR[p.critter.id]; if (c) location.hash = `#/b/${world.active}/${c.id}`; else showCard(fishHtml(p.critter.s.e.f), p.critter.id, x, y); }
      if (p.place && type === 'touch') showCard(`<header><h3>${esc(p.place.name)}</h3><span>Place</span></header><p>${esc(p.place.note)}</p>`, p.place.name, x, y);
    },
    frame: drawLabels,
  });
} catch (err) { console.error(err); document.body.classList.add('no3d'); labels.innerHTML = '<p class="no3d-note">3D is not available in this browser. Pick a biome from the list and everything else still works.</p>'; }
$('#cam').addEventListener('click', (e) => { const k = e.target.dataset.cam; if (!k || !world) return; ({ left: () => world.turn(-0.4), right: () => world.turn(0.4), in: () => world.zoom(0.8), out: () => world.zoom(1.25) })[k](); });

/* ---------- floating names ---------- */
let labelKey = '', tags = new Map();
function drawLabels() {
  const id = world.active, key = id || 'world'; let tick = false;
  if (key !== labelKey) { labelKey = key; labels.innerHTML = ''; tags = new Map(); tick = true; }
  const list = id ? world.critterLabels() : world.islandLabels(), used = [], side = !panel.hidden && innerWidth >= 860 ? panel.offsetWidth : 0;
  if (id) list.sort((a, b) => (b.sel - a.sel) || (cardFor === b.id) - (cardFor === a.id) || a.d - b.d);
  for (const p of list) {
    let el = tags.get(p.id);
    if (!el) { if (id) { el = document.createElement('span'); el.textContent = CR[p.id]?.name || FISH.find((f) => slug(f.name) === p.id)?.name; if (CR[p.id]?.kind === 'boss') el.className = 'boss'; } else { const b = BIOME[p.id]; el = document.createElement('a'); el.href = `#/b/${p.id}`; el.innerHTML = `<b>${b.name}</b>`; el.style.setProperty('--b', `var(--${p.id})`); el.tabIndex = -1; } labels.append(el); el._w = el.offsetWidth; el._h = el.offsetHeight; tags.set(p.id, el); }
    const l = p.x - el._w / 2, t = p.y - el._h, r = [l - 3, t - 1, l + el._w + 3, t + el._h + 1];
    const show = p.front && !p.sunk && p.y > (innerWidth < 860 ? 150 : 76) && p.y < innerHeight && r[0] > 0 && r[2] < innerWidth - side && (!id || p.sel || !used.some((u) => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])) && !(id && location.hash.split('/')[3] && !p.sel);
    el.style.opacity = show ? 1 : 0; el.style.pointerEvents = show && !id ? 'auto' : 'none'; if (show) { used.push(r); el.style.transform = `translate(${l.toFixed(1)}px,${t.toFixed(1)}px)`; }
  }
  if (tick) labels.dataset.mode = id ? 'critters' : 'world';
}

/* ---------- rail ---------- */
rail.innerHTML = `<ol>${BIOMES.map((b) => `<li><a href="#/b/${b.id}" data-b="${b.id}" style="--b:var(--${b.id})"><span>${b.name}</span></a></li>`).join('')}</ol>`;

/* ---------- biome panel ---------- */
let tab = 'about';
const TABS = [['about', 'Identify'], ['creatures', 'Creatures'], ['items', 'Items'], ['prep', 'Survive']];
const inBiome = (id) => CREATURES.filter((c) => c.biomes.includes(id));
const row = (c, here) => `<li><a class="crow" href="${link(c, here)}" data-c="${c.id}">${pic(c.id)}<span class="n"><b>${esc(c.name)}</b><small>${c.vweak.concat(c.weak).length ? 'Weak to ' + c.vweak.concat(c.weak).join(', ').toLowerCase() : c.kind === 'passive' ? 'Harmless' : 'No weakness'}</small></span>${c.night ? '<em title="Only at night">Night</em>' : ''}${skulls(c.danger)}</a></li>`;
function biomePanel(id) {
  const b = BIOME[id], list = inBiome(id), i = BIOMES.indexOf(b), prev = BIOMES[i - 1], next = BIOMES[i + 1];
  const groups = [['Bosses', ['boss', 'miniboss']], ['Hostile', ['hostile', 'minion']], ['Neutral', ['neutral']], ['Harmless', ['passive']]];
  const body = {
    about: () => `<p class="tell">${esc(b.tell)}</p><dl class="signs">${b.signs.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}<dt>Where</dt><dd>${esc(b.range)}</dd></dl><h3>Easy to confuse with</h3><p>${esc(b.confused)}</p><h3>Places</h3><ul class="pairs">${b.places.map(([n, d]) => `<li><b>${esc(n)}</b> ${esc(d)}</li>`).join('')}</ul>`,
    creatures: () => groups.map(([n, k]) => { const l = list.filter((c) => k.includes(c.kind)).sort((x, y) => x.danger - y.danger); return l.length ? `<h3>${n}</h3><ul class="clist">${l.map((c) => row(c, id)).join('')}</ul>` : ''; }).join('') + fishList(id),
    items: () => `<h3>Gather</h3><ul class="pairs">${b.gather.map(([n, d]) => `<li><b>${esc(n)}</b> ${esc(d)}</li>`).join('')}</ul><h3>Dropped by creatures</h3><ul class="pairs">${list.filter((c) => c.drops.length).map((c) => `<li><a href="${link(c, id)}">${esc(c.name)}</a> ${c.drops.map((d) => esc(d[0]) + (d[1] ? ` <small>${esc(d[1])}</small>` : '')).join(', ')}</li>`).join('')}</ul><p><a class="more" href="#/items/${id}">All ${b.name} items</a></p>`,
    prep: () => `<h3>What kills people here</h3><ul class="bul">${b.hazards.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><h3>Bring</h3><ul class="bul">${b.prep.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${typeAdvice(id)}${foodFor(id)}<h3>Then what?</h3><p>${esc(b.gate)}</p>`,
  };
  panel.style.setProperty('--b', `var(--${id})`);
  panel.innerHTML = `<div class="phead"><a class="back" href="#/">All biomes</a><h2>${b.name}</h2><p class="line">${esc(b.line)}</p></div>
    <div class="tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" id="tab-${k}" aria-controls="pbody" aria-selected="${k === tab}" tabindex="${k === tab ? 0 : -1}" data-tab="${k}">${n}</button>`).join('')}</div>
    <div class="pbody" id="pbody" role="tabpanel" aria-labelledby="tab-${tab}">${body[tab]()}<nav class="pn">${prev ? `<a href="#/b/${prev.id}">← ${prev.name}</a>` : '<span></span>'}${next ? `<a href="#/b/${next.id}">${next.name} →</a>` : ''}</nav></div>`;
}
const fishList = (id) => { const f = FISH.filter((x) => x.biomes.includes(id)); return f.length ? `<h3>Fish</h3><ul class="pairs">${f.map((x) => `<li><b>${x.name}</b> ${x.bait}. May hold ${x.bonus.toLowerCase()}</li>`).join('')}</ul>` : ''; };
function typeAdvice(id) { // average multiplier over everything hostile in the biome
  const l = inBiome(id).filter((c) => ['hostile', 'boss', 'miniboss'].includes(c.kind)); if (l.length < 2) return '';
  const s = TYPES.map((t) => [t, l.reduce((n, c) => n + mult(c, t), 0) / l.length]).sort((a, b) => b[1] - a[1]), max = 2;
  return `<h3>Damage that works here</h3><p class="hint">Average against the ${l.length} hostile creatures in this biome.</p><ul class="bars">${s.map(([t, v]) => `<li class="t-${t}"><span>${icon(t)}${t}</span><i style="--v:${(v / max) * 100}%"></i><b>×${v.toFixed(2)}</b></li>`).join('')}</ul>`;
}
function foodFor(id) {
  const t = BIOMES.indexOf(BIOME[id]) + 1, ok = FOODS.filter((f) => BIOME[f[4]].order <= (id === 'ocean' ? 3 : Math.max(1, t - (t > 1 ? 1 : 0)))), best = (k) => [...ok].sort((a, b) => b[k] - a[k])[0];
  const l = [['Health', best(1), 1], ['Stamina', best(2), 2], ['Eitr', best(3), 3]].filter((x) => x[1][x[2]] > 0);
  return `<h3>Best food you can have by now</h3><ul class="pairs">${l.map(([n, f, k]) => `<li><b>${esc(f[0])}</b> ${f[k]} ${n.toLowerCase()}</li>`).join('')}</ul>`;
}

/* ---------- creature detail ---------- */
function creaturePanel(c, here) {
  const best = bestWeapons(c), s = canStar(c); if (!s) stars = 0;
  panel.style.setProperty('--b', `var(--${here})`);
  panel.innerHTML = `<div class="phead"><a class="back" href="#/b/${here}">${bname(here)}</a><h2>${esc(c.name)}</h2><p class="line">${KIND[c.kind]}. ${esc(c.where)}.</p></div>
  <div class="pbody solo">
    ${weakLine(c)}${strip(c)}${c.weakpoint ? `<p class="wp"><b>Weak point</b> ${esc(c.weakpoint)}</p>` : ''}
    <h3>How not to die</h3><ul class="tips">${c.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    ${c.attacks.length ? `<div class="live">${verdictHtml(c)}${youBar()}</div>` : ''}
    ${s && c.kind !== 'passive' ? `<div class="seg" role="group" aria-label="Star level">${['No star', '★', '★★'].map((n, i) => `<button type="button" data-star="${i}" aria-pressed="${i === stars}" aria-label="${i} stars">${n}</button>`).join('')}</div>` : ''}
    <dl class="stat"><dt>Health</dt><dd>${hpText(c)}${c.hpNote ? ` <small>${esc(c.hpNote)}</small>` : ''}</dd>${c.stagger ? `<dt>Staggers at</dt><dd>${c.stagger} of its health</dd>` : c.immune.includes('Stagger') ? '<dt>Stagger</dt><dd>Cannot be staggered</dd>' : ''}${c.tame ? `<dt>Tame with</dt><dd>${esc(c.tame)}</dd>` : ''}${c.night ? '<dt>Active</dt><dd>Mostly at night</dd>' : ''}</dl>
    ${c.attacks.length ? `<h3>Attacks</h3><table class="atk"><thead><tr><th>Attack</th><th>Damage</th><th>Every</th></tr></thead><tbody>${c.attacks.map((a) => `<tr><td>${esc(a.n)}</td><td>${dmgText(a.d, s ? starDmg[stars] : 1)}</td><td>${a.t || '–'}</td></tr>`).join('')}</tbody></table>` : ''}
    ${c.drops.length ? `<h3>Drops</h3><ul class="dropsl">${c.drops.map(([n, q]) => `<li><span>${esc(n)}</span><b>${esc(q)}</b></li>`).join('')}</ul>` : ''}
    ${c.kind !== 'passive' && best.length ? `<h3>Best weapons by biome</h3><ul class="pairs">${best.map(([w, v]) => `<li><b>${esc(w.name)}</b> ${Math.round(v)} damage <small>${bname(w.tier)}</small></li>`).join('')}</ul><p><a class="more" href="#/armory/vs/${c.id}">Rank every weapon against it</a></p>` : ''}
    ${c.biomes.length > 1 ? `<p class="hint">Also found in ${c.biomes.filter((x) => x !== here).map((x) => `<a href="#/b/${x}/${c.id}">${bname(x)}</a>`).join(', ')}.</p>` : ''}
  </div>`;
}
const MELEE = new Set(['Sword', 'Greatsword', 'Knife', 'Axe', 'Dual axes', 'Battleaxe', 'Club', 'Sledge', 'Spear', 'Atgeir', 'Fists', 'Bow', 'Crossbow', 'Staff']);
function bestWeapons(c) { // strongest option from the creature's own tier and the one before it
  const t = BIOME[c.biomes.find((x) => x !== 'ocean') || 'swamp'].order; return [t - 1, t].filter((x) => x > 0).map((o) => WEAPONS.filter((w) => MELEE.has(w.cls) && BIOME[w.tier].order === o).map((w) => [w, vsWeapon(w, c)]).sort((a, b) => b[1] - a[1]).slice(0, 2)).flat();
}

/* ---------- pages ---------- */
let viewer = null;
const setFilter = (el, attr, v) => $$(`[data-${attr}]`, el).forEach((b) => b.setAttribute('aria-pressed', b.dataset[attr] === v));
const biomeChips = (attr, sel) => `<div class="chips" role="group" aria-label="Biome"><button type="button" data-${attr}="" aria-pressed="${!sel}">All biomes</button>${BIOMES.map((b) => `<button type="button" data-${attr}="${b.id}" aria-pressed="${sel === b.id}" style="--b:var(--${b.id})">${b.name}</button>`).join('')}</div>`;

function creaturesPage() {
  const f = { b: '', w: '', q: '' };
  sheet.innerHTML = `<div class="page"><h1>Creatures</h1><p class="lead">All ${CREATURES.length}, with what hurts them. Filter by the damage type you carry to see who is weak to it.</p>
    <div class="filters"><input type="search" data-q placeholder="Filter by name" aria-label="Filter by name"><div class="chips" role="group" aria-label="Weak to"><button type="button" data-w="" aria-pressed="true">Any weakness</button>${TYPES.map((t) => `<button type="button" class="t-${t}" data-w="${t}" aria-pressed="false">${icon(t)}${t}</button>`).join('')}</div>${biomeChips('fb', '')}</div><p class="count" role="status"></p><ul class="beasts"></ul></div>`;
  const draw = () => { const l = CREATURES.filter((c) => (!f.b || c.biomes.includes(f.b)) && (!f.w || mult(c, f.w) > 1) && c.name.toLowerCase().includes(f.q)); $('.count', sheet).textContent = l.length ? `${l.length} creature${l.length > 1 ? 's' : ''}` : 'Nothing matches. Clear a filter to see more.';
    $('.beasts', sheet).innerHTML = l.map((c) => `<li><a href="${link(c, f.b)}" data-c="${c.id}" style="--b:var(--${homeOf(c, f.b)})">${pic(c.id, 76)}<span class="n"><b>${esc(c.name)}</b><small>${c.biomes.map(bname).join(', ')}</small></span><span class="h">${c.hp ? num(c.hp) : '–'}<small>health</small></span>${skulls(c.danger)}${strip(c)}</a></li>`).join(''); };
  sheet.onclick = (e) => { const t = e.target.closest('button'); if (!t) return; if (t.dataset.w !== undefined) { f.w = t.dataset.w; setFilter(sheet, 'w', f.w); } if (t.dataset.fb !== undefined) { f.b = t.dataset.fb; setFilter(sheet, 'fb', f.b); } draw(); };
  sheet.oninput = (e) => { if (e.target.dataset.q !== undefined) { f.q = e.target.value.toLowerCase(); draw(); } }; draw();
}

const CLASSES = [['Melee', ['Sword', 'Greatsword', 'Knife', 'Axe', 'Dual axes', 'Battleaxe', 'Club', 'Sledge', 'Spear', 'Atgeir', 'Fists']], ['Ranged', ['Bow', 'Crossbow', 'Arrow', 'Bolt', 'Bomb']], ['Magic', ['Staff']], ['Shields', ['Buckler', 'Round shield', 'Tower shield']], ['Tools', ['Pickaxe']]];
const groupOf = (w) => CLASSES.find(([, l]) => l.includes(w.cls))[0];
function armoryPage(args) {
  const f = { g: 'Melee', t: '', b: '', vs: args[0] === 'vs' && CR[args[1]] ? args[1] : '', sort: 'power' }; let pickd = args[0] && args[0] !== 'vs' ? WEAPONS.find((w) => slug(w.name) === args[0]) : null; if (pickd) f.g = groupOf(pickd);
  const foes = CREATURES.filter((c) => c.kind !== 'passive' && c.hp);
  sheet.innerHTML = `<div class="page wide"><h1>Armory</h1><p class="lead">Every weapon and shield with its damage by type and block value, at quality 1. Choose a target and the list re-ranks by what actually lands.</p>
    <div class="filters"><label class="vs">Fighting <select data-vs><option value="">nobody in particular</option>${BIOMES.map((b) => `<optgroup label="${b.name}">${foes.filter((c) => c.biomes[0] === b.id).map((c) => `<option value="${c.id}"${c.id === f.vs ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <div class="chips" role="group" aria-label="Kind">${CLASSES.map(([g]) => `<button type="button" data-g="${g}" aria-pressed="${g === f.g}">${g}</button>`).join('')}</div>
    <div class="chips" role="group" aria-label="Damage type"><button type="button" data-t="" aria-pressed="true">Any damage</button>${TYPES.map((t) => `<button type="button" class="t-${t}" data-t="${t}" aria-pressed="false">${icon(t)}${t}</button>`).join('')}</div>${biomeChips('fb', '')}</div>
    <div class="vsbox"></div><div class="arm"><div class="stand"><canvas aria-hidden="true"></canvas><div class="info" aria-live="polite"></div></div><div><p class="count" role="status"></p><ul class="weps"></ul></div></div></div>`;
  const cv = $('.stand canvas', sheet); try { viewer = W?.createViewer(cv) || null; } catch { viewer = null; } if (!viewer) cv.hidden = true;
  const power = (w) => (f.vs ? vsWeapon(w, CR[f.vs]) : sum(w.d));
  const show = (w) => { pickd = w; import('./models.js').then((m) => viewer?.show(m.weaponModel(w))).catch(() => {});
    const hurts = Object.keys(w.d).length && MELEE.has(w.cls) ? foes.filter((c) => ['hostile', 'boss', 'miniboss'].includes(c.kind)).map((c) => [c, vsWeapon(w, c) / (sum(w.d) || 1)]).sort((a, b) => b[1] - a[1] || Math.abs(BIOME[a[0].biomes[0]].order - BIOME[w.tier].order) - Math.abs(BIOME[b[0].biomes[0]].order - BIOME[w.tier].order)) : [];
    const good = hurts.filter((x) => x[1] > 1.05).slice(0, 5), bad = hurts.filter((x) => x[1] < 0.6 && Math.abs(BIOME[x[0].biomes[0]].order - BIOME[w.tier].order) <= 1).slice(0, 5);
    $('.info', sheet).innerHTML = `<h2>${esc(w.name)}</h2><p class="line">${w.cls}, ${bname(w.tier)}</p>${Object.keys(w.d).length ? `<p class="big">${dmgText(w.d)}</p>` : ''}<dl class="stat">${w.block ? `<dt>Block</dt><dd>${w.block}${w.parry ? ` <small>${Math.round(w.block * w.parry)} when parrying (×${w.parry})</small>` : w.parry === 0 ? ' <small>cannot parry</small>' : ''}</dd>` : ''}${w.cost ? `<dt>Cost</dt><dd>${w.cost} per attack</dd>` : ''}${w.at ? `<dt>Made at</dt><dd>${esc(w.at)}</dd>` : ''}${w.make ? `<dt>Needs</dt><dd>${esc(w.make)}</dd>` : ''}</dl>${w.note ? `<p>${esc(w.note)}.</p>`.replace('..', '.') : ''}${good.length ? `<p><b>Strong against</b> ${good.map(([c]) => `<a href="${link(c)}">${esc(c.name)}</a>`).join(', ')}</p>` : ''}${bad.length ? `<p><b>Weak against</b> ${bad.map(([c]) => `<a href="${link(c)}">${esc(c.name)}</a>`).join(', ')}</p>` : ''}`; $$('.weps button', sheet).forEach((b) => b.setAttribute('aria-pressed', b.dataset.n === w.name)); };
  const draw = (keep) => {
    const sh = f.g === 'Shields', l = WEAPONS.filter((w) => groupOf(w) === f.g && (sh || !f.t || w.d[f.t]) && (!f.b || w.tier === f.b)).sort((a, b) => (sh ? b.block - a.block : power(b) - power(a) || BIOME[b.tier].order - BIOME[a.tier].order)), max = Math.max(1, ...l.map((w) => (sh ? w.block : power(w))));
    const c = CR[f.vs]; $('.vsbox', sheet).innerHTML = c ? `<div class="target">${pic(c.id, 64)}<div><b>${esc(c.name)}</b> <small>${num(c.hp)} health</small>${weakLine(c)}</div>${strip(c)}</div>` : '';
    $('.count', sheet).textContent = l.length ? `${l.length} ${f.g === 'Shields' ? 'shields, by block' : f.g === 'Tools' ? 'pickaxes' : 'weapons, by ' + (c ? 'damage to this target' : 'total damage')}${f.g === 'Ranged' ? '. Bow and arrow damage add together' : ''}` : 'Nothing matches. Clear a filter to see more.';
    $('.weps', sheet).innerHTML = l.map((w) => { const p = power(w), seg = Object.entries(w.d).filter(([t]) => t !== 'Pickaxe').map(([t, v]) => [t, v * (c ? mult(c, t) : 1)]).filter((x) => x[1]);
      return `<li><button type="button" data-n="${esc(w.name)}" aria-pressed="false" style="--b:var(--${w.tier})"><span class="n"><b>${esc(w.name)}</b><small>${w.cls}, ${bname(w.tier)}</small></span><span class="bar" aria-hidden="true">${sh ? `<i class="blk" style="width:${(w.block / max) * 100}%"></i>` : seg.map(([t, v]) => `<i class="t-${t}" style="width:${(v / max) * 100}%"></i>`).join('')}</span><span class="v">${sh ? `${w.block} <small>block</small>` : Object.keys(w.d).length ? `${Math.round(p)}${c ? ` <small>of ${sum(w.d)}</small>` : ''}` : '<small>Effect</small>'}</span><span class="ds">${sh ? (w.parry ? `Parry ×${w.parry}` : 'Cannot parry') : dmgText(w.d)}${!sh && w.block ? `<span class="dt">Block ${w.block}</span>` : ''}</span></button></li>`; }).join('');
    if (l.length) show(keep && l.includes(pickd) ? pickd : l[0]);
  };
  sheet.onclick = (e) => { const t = e.target.closest('button'); if (!t) return; const d = t.dataset; if (d.n) return show(WEAPONS.find((w) => w.name === d.n)); if (d.g) { f.g = d.g; setFilter(sheet, 'g', f.g); } if (d.t !== undefined) { f.t = d.t; setFilter(sheet, 't', f.t); } if (d.fb !== undefined) { f.b = d.fb; setFilter(sheet, 'fb', f.b); } draw(); };
  sheet.oninput = (e) => { if (e.target.dataset.vs !== undefined) { f.vs = e.target.value; draw(); } }; draw(true);
}

const DROPPED = {}; for (const c of CREATURES) for (const [n, q] of c.drops) (DROPPED[n.toLowerCase()] ||= []).push([c, q]);
const known = new Set(ITEMS.map((i) => i[0].toLowerCase()));
const TROPHIES = Object.entries(DROPPED).filter(([n]) => /trophy/.test(n)).map(([n, l]) => [n[0].toUpperCase() + n.slice(1), l[0][0].biomes[0], l[0][0].name, { 'deer trophy': 'Two summon Eikthyr' }[n] || (l[0][0].kind === 'boss' ? 'Hang at spawn for its power' : 'Decoration, some recipes'), 1]);
const EXTRA = Object.entries(DROPPED).filter(([n]) => !known.has(n) && !/trophy|two blobs/.test(n)).map(([n, l]) => [n[0].toUpperCase() + n.slice(1), l[0][0].biomes[0], l[0][0].name, '', null]);
const ALL_ITEMS = [...ITEMS, ...EXTRA, ...TROPHIES];
function itemsPage([b]) {
  const f = { b: BIOME[b] ? b : '', q: '', k: b === 'food' ? 'food' : 'all' };
  sheet.innerHTML = `<div class="page"><h1>Items</h1><p class="lead">What it is, where it comes from, who drops it and what it is for.</p><div class="filters"><div class="chips" role="group" aria-label="Kind"><button type="button" data-k="all" aria-pressed="${f.k === 'all'}">Materials and drops</button><button type="button" data-k="food" aria-pressed="${f.k === 'food'}">Food</button></div><input type="search" data-q placeholder="Filter items" aria-label="Filter items">${biomeChips('fb', f.b)}</div><p class="count" role="status"></p><div class="scroll"><table class="items"></table></div></div>`;
  const from = (i) => { const d = DROPPED[i[0].toLowerCase()]; if (!d) return esc(i[2]); const names = d.map(([c]) => c.name.toLowerCase()), other = i[2].split(/, (?:and )?/).filter((x) => !names.some((n) => x.toLowerCase().replace(/s$/, '') === n || n.startsWith(x.toLowerCase().replace(/s$/, '')))).join(', '); return d.map(([c, q]) => `<a href="${link(c, i[1])}">${esc(c.name)}</a>${q ? ` <small>${esc(q)}</small>` : ''}`).join(', ') + (other ? `<br><small>Also: ${esc(other)}</small>` : ''); };
  const bd = (id) => `<span class="bd" style="--b:var(--${id})">${bname(id)}</span>`;
  const draw = () => {
    const food = f.k === 'food', l = food ? FOODS.filter((i) => (!f.b || i[4] === f.b) && i[0].toLowerCase().includes(f.q)).sort((x, y) => y[1] + y[2] + y[3] - x[1] - x[2] - x[3]) : ALL_ITEMS.filter((i) => (!f.b || i[1] === f.b) && (i[0] + i[2] + i[3]).toLowerCase().includes(f.q));
    $('.count', sheet).textContent = l.length ? `${l.length} ${food ? 'foods, strongest first' : 'items'}` : 'Nothing matches. Clear a filter or try a shorter word.';
    $('.items', sheet).innerHTML = !l.length ? '' : food ? `<thead><tr><th>Food</th><th>Available from</th><th>Health</th><th>Stamina</th><th>Eitr</th></tr></thead><tbody>${l.map((i) => `<tr><th scope="row">${esc(i[0])}</th><td>${bd(i[4])}</td><td>${i[1]}</td><td>${i[2]}</td><td>${i[3] || '–'}</td></tr>`).join('')}</tbody>`
      : `<thead><tr><th>Item</th><th>Biome</th><th>From</th><th>Used for</th><th>Portal</th></tr></thead><tbody>${l.map((i) => `<tr><th scope="row">${esc(i[0])}</th><td>${bd(i[1])}</td><td>${from(i)}</td><td>${esc(i[3])}</td><td>${i[4] === 1 ? 'Yes' : i[4] === 0 ? '<b class="no">No</b>' : '<span title="Not confirmed yet">?</span>'}</td></tr>`).join('')}</tbody>`;
  };
  sheet.onclick = (e) => { const d = e.target.closest('button')?.dataset; if (!d) return; if (d.fb !== undefined) { f.b = d.fb; setFilter(sheet, 'fb', f.b); } if (d.k) { f.k = d.k; setFilter(sheet, 'k', f.k); } draw(); }; sheet.oninput = (e) => { if (e.target.dataset.q !== undefined) { f.q = e.target.value.toLowerCase(); draw(); } }; draw();
}

function mechanicsPage([id]) {
  const tbl = (h, r) => `<div class="scroll"><table><thead><tr>${h.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${r.map((x) => `<tr>${x.map((y, i) => (i ? `<td>${esc(y)}</td>` : `<th scope="row">${esc(y)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
  const calc = () => `<form class="calc" onsubmit="return false"><div class="in"><label>Incoming hit <input type="number" data-k="hit" value="90" min="1" max="999"></label><label>Your health <input type="number" data-k="hp" value="${you.hp}" min="25" max="500"></label><label>Your armor <input type="number" data-k="ar" value="${you.armor}" min="0" max="250"></label><label>Shield block <select data-k="sh"><option value="0">No shield</option>${WEAPONS.filter((w) => groupOf(w) === 'Shields').sort((a, b) => a.block - b.block).map((w) => `<option value="${w.block}|${w.parry}">${esc(w.name)} (${w.block})</option>`).join('')}</select></label><label>Blocking skill <input type="number" data-k="sk" value="10" min="0" max="100"></label></div><div class="out" aria-live="polite"></div></form>`;
  const blk = ([k, a, b]) => ({ p: () => `<p>${esc(a)}</p>`, list: () => `<ul class="bul">${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`, table: () => tbl(a, b), calc })[k]();
  sheet.innerHTML = `<div class="page mech"><nav class="toc" aria-label="Mechanics">${MECHANICS.map((g) => `<b>${g.group}</b>${g.items.map((i) => `<a href="#/mechanics/${i.id}">${i.name}</a>`).join('')}`).join('')}</nav><div><h1>Mechanics</h1><p class="lead">How the game actually works, in the order it will try to kill you.</p>${MECHANICS.map((g) => `<h2 class="grp">${g.group}</h2>${g.items.map((i) => `<section id="m-${i.id}"><h3>${i.name}</h3><p class="short">${esc(i.short)}</p>${i.body.map(blk).join('')}</section>`).join('')}`).join('')}<section id="m-sources"><h3>Sources</h3><p>Stats come from the <a href="https://valheim.fandom.com">Valheim Wiki</a> (CC BY-SA) and <a href="https://valheim-guides.com">Valheim Guides</a>, checked in December 2026 for version 1.0 on Normal difficulty. Deep North numbers are newer and less tested than the rest. This is a fan project. It is not affiliated with Iron Gate or Coffee Stain, and uses none of their art.</p></section></div></div>`;
  const run = () => { const v = Object.fromEntries($$('.calc [data-k]', sheet).map((e) => [e.dataset.k, e.value])), hit = +v.hit || 0, hp = Math.max(1, +v.hp || 1), ar = +v.ar || 0, [bl, pa] = String(v.sh).split('|').map(Number), res = (p) => { const left = reduce(hit, p); return left >= hp * 0.4 ? { t: reduce(hit, ar), broke: true } : { t: reduce(left, ar) }; };
    const line = (n, r) => { const t = Math.round(r.t * 10) / 10, k = Math.ceil(hp / Math.max(0.1, r.t)); return `<li><span>${n}</span><b>${t}</b><small>${r.broke ? 'Block broken, full hit. ' : ''}${k <= 1 ? 'You die.' : `${k} hits to kill you.`}</small></li>`; }, sk = 1 + 0.5 * Math.min(100, +v.sk || 0) / 100;
    $('.calc .out', sheet).innerHTML = `<ul>${line('No block', { t: reduce(hit, ar) })}${bl ? line('Block', res(bl * sk)) : ''}${bl && pa ? line('Parry', res(bl * sk * pa)) : ''}</ul>`; };
  sheet.oninput = run; run(); if (id) requestAnimationFrame(() => $(`#m-${CSS.escape(id)}`)?.scrollIntoView());
}

/* ---------- where am I ---------- */
let answers = {};
function wherePanel() {
  const n = Object.keys(answers).length, score = Object.fromEntries(BIOMES.map((b) => [b.id, 0])); for (const [q, a] of Object.entries(answers)) CLUES[q].a[a][1].forEach((id) => score[id]++);
  const fit = BIOMES.filter((b) => n && score[b.id] === n), near = fit.length ? fit : BIOMES.filter((b) => n && score[b.id] === Math.max(...Object.values(score)) && score[b.id] > 0);
  world?.setMatches(n ? near.map((b) => b.id) : null); panel.style.setProperty('--b', near.length === 1 ? `var(--${near[0].id})` : 'var(--gold)');
  panel.innerHTML = `<div class="phead"><h2>Where am I?</h2><p class="line">Tell me what you see. Biomes that do not fit sink into the sea.</p></div><div class="pbody solo">
    <div class="ans" role="status">${!n ? '<p>Answer any question to start.</p>' : near.length === 1 ? `<p>${fit.length ? 'You are in the' : 'Closest match:'} <b>${near[0].name}</b></p><p>${esc(near[0].tell)}</p><p class="wp"><b>Watch out</b> ${esc(near[0].hazards[0])}.</p><p><a class="more" href="#/b/${near[0].id}">Open the ${near[0].name}</a></p>` : `<p>${fit.length ? 'Could be' : 'No exact match. Closest'}: ${near.map((b) => `<a href="#/b/${b.id}">${b.name}</a>`).join(', ')}</p>`}</div>
    ${CLUES.map((c, i) => `<h3>${c.q}</h3><div class="chips" role="group" aria-label="${c.q}">${c.a.map(([t], j) => `<button type="button" data-ans="${i}:${j}" aria-pressed="${answers[i] === j}">${t}</button>`).join('')}</div>`).join('')}${n ? '<p><button type="button" class="more" data-ans="clear">Start over</button></p>' : ''}</div>`;
}

/* ---------- panel events ---------- */
panel.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.tab) { tab = d.tab; biomePanel(world?.active || cur.biome); $(`[data-tab="${tab}"]`, panel).focus(); }
  if (d.star) { stars = +d.star; creaturePanel(CR[cur.creature], cur.biome); $(`[data-star="${stars}"]`, panel).focus({ preventScroll: true }); }
  if (d.ans) { if (d.ans === 'clear') answers = {}; else { const [q, a] = d.ans.split(':').map(Number); if (answers[q] === a) delete answers[q]; else answers[q] = a; } const y = $('.pbody', panel).scrollTop; wherePanel(); $('.pbody', panel).scrollTop = y; $(`[data-ans="${d.ans}"]`, panel)?.focus({ preventScroll: true }); }
});
panel.addEventListener('keydown', (e) => { if (e.target.role !== 'tab' && e.target.getAttribute('role') !== 'tab') return; const i = TABS.findIndex((t) => t[0] === tab), n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!n) return; e.preventDefault(); tab = TABS[(i + n + TABS.length) % TABS.length][0]; biomePanel(cur.biome); $(`[data-tab="${tab}"]`, panel).focus(); });
const peek = (e) => { const a = e.target.closest?.('[data-c]'); if (!a || matchMedia('(hover: none)').matches) return; world?.hover(a.dataset.c); const r = a.getBoundingClientRect(); showCard(cardHtml(CR[a.dataset.c]), a.dataset.c, panel.contains(a) ? r.left - 10 : r.right, r.top + r.height / 2); };
for (const el of [panel, sheet]) { el.addEventListener('mouseover', peek); el.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) peek(e); }); el.addEventListener('mouseout', (e) => { if (e.target.closest('[data-c]') && !e.relatedTarget?.closest?.('[data-c]')) { hideCard(); world?.hover(null); } }); el.addEventListener('focusout', hideCard); el.addEventListener('scroll', hideCard, true); }

/* ---------- search ---------- */
const dlg = $('#search'), INDEX = [
  ...BIOMES.map((b) => [b.name, 'Biome', `#/b/${b.id}`]), ...CREATURES.map((c) => [c.name, `Creature, ${bname(c.biomes[0])}`, link(c)]), ...WEAPONS.map((w) => [w.name, `${w.cls}, ${bname(w.tier)}`, `#/armory/${slug(w.name)}`]),
  ...ALL_ITEMS.map((i) => [i[0], `Item, ${bname(i[1])}`, DROPPED[i[0].toLowerCase()] ? link(DROPPED[i[0].toLowerCase()][0][0]) : `#/items/${i[1]}`]), ...MECHANICS.flatMap((g) => g.items.map((m) => [m.name, 'Mechanic', `#/mechanics/${m.id}`])), ...FOODS.filter((f) => !ALL_ITEMS.some((i) => i[0].toLowerCase() === f[0].toLowerCase())).map((f) => [f[0], `Food, ${bname(f[4])}`, '#/items/food']), ...FISH.map((f) => [f.name, `Fish, ${bname(f.biomes[0])}`, `#/b/${f.biomes[0]}`])];
function find() { const q = $('input', dlg).value.trim().toLowerCase(), l = q ? INDEX.map((x) => [x, x[0].toLowerCase().indexOf(q)]).filter((x) => x[1] >= 0).sort((a, b) => a[1] - b[1] || a[0][0].length - b[0][0].length).slice(0, 12) : []; $('.results', dlg).innerHTML = l.length ? l.map(([x]) => `<a href="${x[2]}"><b>${esc(x[0])}</b><small>${x[1]}</small></a>`).join('') : `<p>${q ? `Nothing called “${esc(q)}”.` : 'Try “troll”, “iron” or “parry”.'}</p>`; }
const openSearch = () => { if (dlg.open) return; hideCard(); dlg.showModal(); $('input', dlg).value = ''; find(); };
$('#find').onclick = openSearch; $('input', dlg).oninput = find;
dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('a')) dlg.close(); });
dlg.addEventListener('keydown', (e) => { const l = $$('.results a', dlg), i = l.indexOf(document.activeElement); if (e.key === 'ArrowDown') { e.preventDefault(); l[Math.min(i + 1, l.length - 1)]?.focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); i <= 0 ? $('input', dlg).focus() : l[i - 1].focus(); } if (e.key === 'Enter' && e.target.matches('input') && l[0]) { location.hash = l[0].getAttribute('href'); dlg.close(); } });
addEventListener('keydown', (e) => { if (e.key === '/' && !e.target.matches('input,select,textarea')) { e.preventDefault(); openSearch(); } if (e.key === 'Escape' && !dlg.open) { if (cur.creature) location.hash = `#/b/${cur.biome}`; else if (cur.biome || cur.page) location.hash = '#/'; } });

/* ---------- routing ---------- */
const PAGES = { creatures: creaturesPage, armory: armoryPage, items: itemsPage, mechanics: mechanicsPage };
let cur = {};
function pads() { const on = !panel.hidden, wide = innerWidth >= 860; world?.setPad({ left: wide ? 170 : 0, right: on && wide ? panel.offsetWidth : 0, top: wide ? 56 : 132, bottom: on && !wide ? innerHeight * 0.52 : 0 }); }
function route() {
  const [p = '', a, b, ...rest] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/'), was = cur; hideCard(); viewer?.stop(); viewer = null; sheet.onclick = sheet.oninput = null;
  const biome = p === 'b' && BIOME[a] ? a : null, creature = biome && CR[b]?.biomes.includes(biome) ? b : null, page = PAGES[p] ? p : null, where = p === 'where'; cur = { biome, creature, page, where };
  document.body.dataset.view = page ? 'page' : where ? 'where' : biome ? 'biome' : 'world'; sheet.hidden = !page; panel.hidden = !(biome || where);
  document.title = `${creature ? CR[creature].name + ', ' : ''}${biome ? BIOME[biome].name : page ? page[0].toUpperCase() + page.slice(1) : where ? 'Where am I?' : 'Tenth World: a 3D guide to Valheim’s biomes'}${biome || page || where ? ' | Tenth World' : ''}`;
  $$('#nav a').forEach((x) => (x.dataset.nav === (page || (where ? 'where' : 'world')) ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current')));
  $$('a', rail).forEach((x) => { x.dataset.b === biome ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'); });
  if (page) { world?.stop(); PAGES[page]([a, b, ...rest].filter(Boolean)); if (was.page !== page) sheet.scrollTop = 0; if (was.page !== undefined || was.biome !== undefined) sheet.focus({ preventScroll: true }); return; }
  sheet.innerHTML = ''; if (creature) { if (was.creature !== creature) stars = 0; creaturePanel(CR[creature], biome); } else if (biome) { if (was.creature) tab = 'creatures'; else if (was.biome !== biome && !was.biome) tab = 'about'; biomePanel(biome); } else if (where) wherePanel();
  if (!where) world?.setMatches(null); pads(); world?.start();
  if (world && (world.active !== biome || was.biome === undefined || was.where !== where)) world.go(biome, was.biome === undefined && !biome); if (biome && (creature || was.creature)) world?.focus(creature);
  if (biome) $(`[data-b="${biome}"]`, rail)?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
addEventListener('hashchange', route); let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { pads(); world?.refit(); }, 150); });
route(); document.body.classList.add('ready');
if (new URLSearchParams(location.search).has('debug')) window.__tw = { world, CREATURES, WEAPONS, mult };
