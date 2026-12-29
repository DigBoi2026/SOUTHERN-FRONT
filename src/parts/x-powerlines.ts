// Powerlines. Wires sag between neighbouring map poles, come down when a big blast lands beside a pole, and hum only while the grid is up.
// Engineers who put in 40 s at a substation bring the power back for everybody on the map, both sides alike.
import * as THREE from 'three';
import { Geo, MAT } from '../render/kit';
import type { Emitter } from '../render/fxtypes';
import type { ViewApi } from '../render/extview';
import { clamp, dist, smooth, type Team } from '../sim/core';
import { extent } from '../sim/nav'; import { BIG, REACH as SPAN } from '../sim/pit';
import type { Ext } from '../sim/ext';
import { ACT, JOB, tag, clear } from './x-tags';
import type { Building, Unit, World } from '../sim/world';
import { poleWires } from './p-street';

interface Pole { x: number; y: number; z: number; r: number; s: number; lamp: boolean; up: boolean }
interface Site { b: number; /** seconds of work done */ work: number; /** engineers on the job this second */ crew: number; owner: number }
interface St {
  poles: Pole[]; /** pairs of pole indices */ spans: [number, number][];
  /** poles in the order they came down */ downs: { p: number; t: number }[];
  sites: Site[]; /** tick a substation or a nuke went */ fell: number; /** the story switched the lights off, so leave them */ story: boolean; since: number; told: boolean;
  /** temporary transformer beside a wrecked substation */ box: { x: number; z: number; r: number } | null;
  /** AI engineers sent to the job, one a side */ sent: [number, number]; retry: [number, number];
  cuts: number; restored: number; workSecs: number; jobs: number;
}
const NEED = 40, REACH = 9, MAXSPANS = 160, LONGEST = 48;
const out = (w: World, s: St) => !w.powered && !s.story && s.sites.length > 0;
/** metres from a point to the edge of a building */
const gap = (b: Building, x: number, z: number) => { const [ew, ed] = extent(b); return Math.hypot(Math.max(0, Math.abs(x - b.x) - ew / 2), Math.max(0, Math.abs(z - b.z) - ed / 2)); };
const fixer = (u?: Unit) => !!u && (u.def.id === 'engineer' || u.def.id === 'hercules');
const isCrew = (u: Unit) => fixer(u) && u.state === 'active';
const busy = (w: World, u: Unit) => w.time - u.hitT < 3 || w.time - u.firedT < 3 || u.emp > 0;
const siteOf = (w: World, u: Unit, s: St) => s.sites.find(q => gap(w.buildings[q.b], u.x, u.z) < REACH);

/** Join each pole to the next one along its own line, never across the road and never through a roof. */
function string(w: World, P: Pole[]): [number, number][] {
  const C: { a: number; b: number; k: number }[] = [], L: [number, number][] = [], used: number[][] = P.map(() => []);
  for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) {
    const p = P[a], q = P[b], d = dist(p.x, p.z, q.x, q.z); if (d > LONGEST || d < 11) continue;
    const along = (o: Pole) => Math.abs((Math.sin(o.r) * (q.x - p.x) + Math.cos(o.r) * (q.z - p.z)) / d), u = along(p), v = along(q); if (Math.max(u, v) < 0.8) continue;
    let clear = true; for (let i = 1; i < 10 && clear; i++) { const f = i / 10, x = p.x + (q.x - p.x) * f, z = p.z + (q.z - p.z) * f; for (const o of w.buildings) if (o.h > 5 && gap(o, x, z) < 0.8) { clear = false; break; } }
    if (clear) C.push({ a, b, k: d * (3 - u - v) * (p.lamp === q.lamp ? 1 : 1.5) + (Math.min(u, v) < 0.8 ? 100 : 0) }); // straight runs first, corners with what is left
  }
  C.sort((x, y) => x.k - y.k || x.a - y.a || x.b - y.b);
  for (const c of C) {
    if (L.length >= MAXSPANS) break; const fits = (i: number, j: number) => used[i].length < 2 && used[i].every(o => { const p = P[i], m = P[o], n = P[j]; return ((m.x - p.x) * (n.x - p.x) + (m.z - p.z) * (n.z - p.z)) / (dist(m.x, m.z, p.x, p.z) * dist(n.x, n.z, p.x, p.z)) < 0.1; });
    if (fits(c.a, c.b) && fits(c.b, c.a)) { used[c.a].push(c.b); used[c.b].push(c.a); L.push([c.a, c.b]); }
  }
  return L;
}

/** Idle AI engineers near the job get sent to it, one squad a side, and only while it is quiet. */
function detail(w: World, s: St, T: Team) {
  const id = s.sent[T], cur = id ? w.units.get(id) : undefined;
  if (cur) {
    const q = s.sites[0] && nearest(w, s, cur);
    if (!isCrew(cur) || !q || w.time - cur.hitT < 5 || w.time - cur.firedT < 5) { s.sent[T] = 0; s.retry[T] = w.time + 30; return; }
    const b = w.buildings[q.b], o = cur.orders[0];
    if (gap(b, cur.x, cur.z) < REACH - 2) { if (o) w.issue(cur.owner, { k: 'stop', ids: [cur.id] }, false); }
    else if (!o || o.k !== 'move' || gap(b, o.x, o.z) >= REACH) go(w, cur, b);
    return;
  }
  if (w.time < s.retry[T] || w.time - s.since < 12) return;
  let best: Unit | null = null, bd = 190;
  for (const u of w.list) {
    if (u.team !== T || !fixer(u) || (u.state !== 'active' && u.state !== 'garrison') || u.script || u.repairing >= 0 || u.owner < 0 || w.cmds[u.owner].human) continue;
    if (w.time - u.hitT < 8 || w.time - u.firedT < 8 || u.hp < u.def.hp * 0.5 || (u.orders.length && u.orders[0].k === 'repair')) continue;
    if (w.points.some(p => p.circles.some(c => dist(c.x, c.z, u.x, u.z) < c.r + 6))) continue; // holding ground comes first
    const q = nearest(w, s, u); if (!q) continue; const b = w.buildings[q.b], d = dist(b.x, b.z, u.x, u.z); if (d < bd) { bd = d; best = u; }
  }
  s.retry[T] = w.time + 4; if (!best) return;
  s.sent[T] = best.id; s.jobs++; go(w, best, w.buildings[nearest(w, s, best)!.b]);
}
/** Closest substation that is not irradiated and has no enemy in sight of this side. */
function nearest(w: World, s: St, u: Unit): Site | null {
  let r: Site | null = null, bd = 1e9;
  for (const q of s.sites) { const b = w.buildings[q.b], d = dist(b.x, b.z, u.x, u.z); if (d >= bd || w.zones.some(z => z.kind === 'rad' && dist(z.x, z.z, b.x, b.z) < z.r + 10) || w.list.some(e => e.team !== u.team && e.def.cls !== 'air' && (e.state === 'active' || e.state === 'garrison') && w.spotted(e, u.team) && dist(e.x, e.z, b.x, b.z) < 60)) continue; bd = d; r = q; }
  return r;
}
function go(w: World, u: Unit, b: Building) { const a = Math.atan2(u.x - b.x, u.z - b.z), [ew, ed] = extent(b), R = Math.min(ew / 2 / Math.max(0.01, Math.abs(Math.sin(a))), ed / 2 / Math.max(0.01, Math.abs(Math.cos(a)))) + 4, p = w.nav.nearest(0, b.x + Math.sin(a) * R, b.z + Math.cos(a) * R, 6); if (p) w.issue(u.owner, { k: 'order', ids: [u.id], o: { k: 'move', x: p[0], z: p[1] } }, false); }
const tell = (w: World, id: string) => { for (const T of [0, 1] as const) { const c = w.cmds.find(q => q.team === T); if (c) w.radio(id, c.id, T, undefined, 60); } };

// ------------------------------------------------------------------ wires
const SEG = 8, WIRES = 3, VERTS = SEG * 18, THIN = 0.02, THICK = 0.05;
type P3 = [number, number, number];
/** Where wire i sits on a pole. flip turns the crossarm round so wires never cross mid-span. */
function pin(p: Pole, i: number, flip: boolean, single: boolean): P3 { const q: readonly number[] = p.lamp ? [0, 7.35, 0] : poleWires[single ? 1 : (flip ? [3, 2, 0] : [0, 1, 3])[i]], c = Math.cos(p.r), n = Math.sin(p.r); return [p.x + (q[0] * c + q[2] * n) * p.s, p.y + q[1] * p.s, p.z + (q[2] * c - q[0] * n) * p.s]; }
const wiresIn = (a: Pole, b: Pole) => (a.lamp || b.lamp ? 1 : WIRES);
/** Points along one wire of a span as it should hang now: up, one end down, or both. */
function shape(v: ViewApi, A: Pole, B: Pole, i: number, o: Float32Array, at: number) {
  const n = wiresIn(A, B), flip = Math.cos(A.r - B.r) < 0, a = pin(A, i, false, n === 1), b = pin(B, i, flip, n === 1), L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, dx = (b[0] - a[0]) / L, dz = (b[2] - a[2]) / L, sag = 0.35 + L * 0.03;
  for (let k = 0; k <= SEG; k++) {
    const f = k / SEG; let x: number, y: number, z: number;
    if (A.up && B.up) { x = a[0] + (b[0] - a[0]) * f; y = a[1] + (b[1] - a[1]) * f - sag * 4 * f * (1 - f); z = a[2] + (b[2] - a[2]) * f; }
    else {
      const w = Math.sin(k * 2.1 + i * 1.9) * 0.7; // slack wire lies in loose curves
      if (A.up || B.up) { // half the points drop from the standing pole, the rest trail along the ground
        const q = A.up ? a : b, m = A.up ? 1 : -1, j = A.up ? k : SEG - k, H = SEG / 2, g = Math.min(1, j / H), run = 3.4 * g * g + (j > H ? ((j - H) / H) * Math.max(1, L - q[1] + v.ground(q[0], q[2]) - 1) : 0), kk = j > H ? w : 0;
        x = q[0] + dx * m * run - dz * kk; z = q[2] + dz * m * run + dx * kk; const gy = v.ground(x, z) + 0.06; y = j >= H ? gy : q[1] + (gy - q[1]) * g;
      } else { const kk = k === 0 || k === SEG ? 0 : w; x = a[0] + (b[0] - a[0]) * f - dz * kk; z = a[2] + (b[2] - a[2]) * f + dx * kk; y = v.ground(x, z) + 0.06; }
    }
    o[at + k * 3] = x; o[at + k * 3 + 1] = y; o[at + k * 3 + 2] = z;
  }
}
/** Skin a wire's points with a three-sided tube. */
function skin(pos: Float32Array, nor: Float32Array, P: Float32Array, at: number, base: number, R: number) {
  let o = base * 3;
  for (let k = 0; k < SEG; k++) {
    const p = at + k * 3, q = p + 3, dx = P[q] - P[p], dy = P[q + 1] - P[p + 1], dz = P[q + 2] - P[p + 2], h = Math.hypot(dx, dz), l = Math.hypot(h, dy) || 1, ux = h > 1e-4 ? dz / h : 1, uz = h > 1e-4 ? -dx / h : 0; // u is level and square to the wire
    const vx = (uz * dy) / l, vy = (ux * dz - uz * dx) / l, vz = (-ux * dy) / l; // v is square to both, on the upper side
    for (let e = 0; e < 3; e++) {
      const c0 = Math.cos(1.571 + e * 2.0944), s0 = Math.sin(1.571 + e * 2.0944), c1 = Math.cos(1.571 + (e + 1) * 2.0944), s1 = Math.sin(1.571 + (e + 1) * 2.0944), n0 = [ux * c0 + vx * s0, vy * s0, uz * c0 + vz * s0], n1 = [ux * c1 + vx * s1, vy * s1, uz * c1 + vz * s1];
      const put = (i: number, n: number[]) => { pos[o] = P[i] + n[0] * R; pos[o + 1] = P[i + 1] + n[1] * R; pos[o + 2] = P[i + 2] + n[2] * R; nor[o] = n[0]; nor[o + 1] = n[1]; nor[o + 2] = n[2]; o += 3; };
      put(p, n0); put(p, n1); put(q, n1); put(p, n0); put(q, n1); put(q, n0);
    }
  }
}
/** Padmount transformer on a skid: what a crew really leaves behind. */
const skid = () => { const g = new Geo();
  g.mat(MAT.FLAT, 0x9a9a92).box(0, 0.12, 0, 3, 0.24, 2.1).mat(MAT.FLAT, 0x4d6650).box(0, 1.05, 0, 2.3, 1.6, 1.4, { bevel: 0.05 }).mat(MAT.FLAT, 0x425845).box(0, 1.89, 0, 2.45, 0.08, 1.55);
  for (let i = -3; i <= 3; i++) g.box(i * 0.28, 1.1, -0.8, 0.05, 1.1, 0.24);
  g.mat(MAT.FLAT, 0x2f3f31).box(0, 1.05, 0.71, 0.03, 1.4, 0.02).mat(MAT.FLAT, 0xe0b51f).box(-0.55, 1.3, 0.715, 0.36, 0.36, 0.02).box(0.55, 1.3, 0.715, 0.36, 0.36, 0.02).mat(MAT.LIGHT, 0xffb050).box(0.9, 1.98, 0.5, 0.14, 0.12, 0.14);
  g.mat(MAT.FLAT, 0x7a5c3c).cyl(2.5, 0.6, 0.2, 0.6, 0.6, 0.08, 'x', 12).cyl(3.1, 0.6, 0.2, 0.6, 0.6, 0.08, 'x', 12).mat(MAT.FLAT, 0x1d1d1c).cyl(2.8, 0.6, 0.2, 0.36, 0.36, 0.56, 'x', 10).box(1.9, 0.05, 0.5, 1.6, 0.07, 0.07); return g; };

/** nearest live wire to the camera, for the hum. Drawing side only. */
let ear = 999;
const arc: Emitter[] = [
  { sprite: 'flash', n: 1, life: [0.05, 0.1], size: [0.9, 1.4], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xf2f7ff, 1], [1, 0x86b0ff, 0]], glow: 14 },
  { sprite: 'spark', n: 14, life: [0.25, 0.8], size: [0.3, 0.12], speed: [3, 11], dir: 'hemi', spread: 1, grav: 9.8, drag: 0.8, color: [[0, 0xf4f8ff, 1], [0.35, 0xffd79a, 1], [1, 0xff7a2a, 0]], glow: 9 },
];
export const fx: Record<string, Emitter[]> = { x_powerlines_arc: arc };
export const sounds: Record<string, (sr: number, rnd: () => number) => Float32Array> = {
  // a flat crack and a thump, then the fault tearing at the air until the fuse goes
  x_powerlines_snap: (sr, rnd) => { const n = Math.round(sr * 0.7), d = new Float32Array(n); let a = 0, b = 0, g = 1, pk = 1e-6; for (let i = 0; i < n; i++) { const t = i / sr; if (i % 160 === 0) g = 0.15 + 0.85 * rnd() * rnd(); a += (rnd() * 2 - 1 - a) * 0.3; b += (a - b) * 0.04; d[i] = ((a - b) * (3.4 * Math.exp(-t * 110) + 0.8 * g * (t < 0.42 ? 1 : Math.exp(-(t - 0.42) * 30))) + 0.9 * Math.sin(6.283 * 82 * t) * Math.exp(-t * 26)) * Math.min(1, i / 12) * Math.min(1, (n - 1 - i) / 400); pk = Math.max(pk, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] *= 0.75 / pk; return d; },
};
export const loops: Record<string, (sr: number, rnd: () => number) => Float32Array> = {
  x_powerlines_hum: (sr, rnd) => { let n1 = 0; const n = sr * 2, d = new Float32Array(n); /* wet insulators spitting at mains rate, hardly a note in it */ for (let i = 0; i < n; i++) { const p = (i / sr) * Math.PI * 200; const c = Math.abs(Math.sin(p / 2)); n1 += (rnd() * 2 - 1 - n1) * 0.12; d[i] = 0.1 * Math.sin(p / 2) + 0.05 * Math.sin(p) + 0.4 * n1 * c * c * c; } return d; },
};
export const radio = {
  x_powerlines_job: { who: 'hq', pri: 1, own: false,
    calm: ['A repair crew can get that substation going. About forty seconds on site.', 'If you\'ve got a repair crew spare, the substation needs them.', 'The power can be fixed. Get a repair crew to the substation.'],
    hard: ['Substation can still be patched. It needs a repair crew and forty quiet seconds.', 'Anyone with a repair crew left, we could use some light.', 'Get a repair crew to the substation when you can. Only if it\'s quiet.'] },
  x_powerlines_on: { who: 'hq', pri: 2, own: false,
    calm: ['Power\'s back. Somebody did good work there.', 'Mains are on again. That\'s the substation patched.', 'Lights are coming back on across the area.', 'We\'ve got power again. Generator\'s off.'],
    hard: ['Lights are on. I\'d forgotten what the room looked like.', 'Power\'s back. Thank whoever did that.', 'That\'s the mains. Good. Keep going.', 'We\'ve got lights again. Small mercies.'] },
};

export const ext: Ext<St> = {
  id: 'powerlines', name: 'Powerlines', blurb: 'Wires come down in the shelling. Repair crews can restore a dead substation.',
  state: w => {
    const poles: Pole[] = w.map.props.filter(p => p.k === 'pole' || p.k === 'light').map(p => ({ x: p.x, y: w.ground(p.x, p.z), z: p.z, r: p.r, s: p.s === undefined ? 1 : p.s >= 1 ? p.s : 0.95 + p.s * 0.1, lamp: p.k === 'light', up: true }));
    return { poles, spans: string(w, poles), downs: [], sites: w.buildings.filter(b => b.kind === 'substation').map(b => ({ b: b.id, work: 0, crew: 0, owner: -1 })), fell: -9, story: false, since: 0, told: false, box: null, sent: [0, 0], retry: [0, 0], cuts: 0, restored: 0, workSecs: 0, jobs: 0 };
  },
  sim: {
    on(w, e, s) {
      if (e.t === 'boom') {
        if (e.size === 'nuke') s.fell = w.tick; if (e.size === 'air' || e.size === 'small') return;
        // what the blast throws about on the ground, and a bit further for the big stuff
        const big = e.size === 'arty' || e.size === 'bomb', R = e.r * (e.size === 'nuke' ? 1.3 : e.size === 'deep' ? 0.9 : big ? 0.8 : 0.55);
        for (let i = 0; i < s.poles.length; i++) { const p = s.poles[i]; if (p.up && Math.abs(p.x - e.x) < R && dist(p.x, p.z, e.x, e.z) < R) { p.up = false; s.downs.push({ p: i, t: w.time }); } }
        if (s.box && big && w.powered && dist(s.box.x, s.box.z, e.x, e.z) < R) { s.fell = w.tick; w.powered = false; w.ev({ t: 'power', on: false }); w.radio('power_out', 0, 0, undefined, 30); }
      } else if (e.t === 'crater') { for (const p of s.poles) if (dist(p.x, p.z, e.x, e.z) < e.r * SPAN) p.y = w.ground(p.x, p.z); /* it stands, or lies, on the ground as it is now */ }
      else if (e.t === 'collapse') { if (w.buildings[e.b].kind === 'substation') s.fell = w.tick; }
      else if (e.t === 'power') {
        if (e.on) { s.story = false; return; }
        s.story = !!w.mission && w.tick - s.fell > 1; s.since = w.time; s.box = null; s.cuts++; s.sent = [0, 0]; for (const q of s.sites) q.work = 0;
      }
    },
    second(w, s) {
      if (!out(w, s)) return; for (const q of s.sites) q.crew = 0;
      if (!s.told && w.time - s.since > 14) { s.told = true; if (w.mission) tell(w, 'x_powerlines_job'); } // the recorded line asks for engineers, who only serve in missions
      if (!w.mission) { detail(w, s, 0); detail(w, s, 1); }
      for (const u of w.list) { if (!isCrew(u) || Math.abs(u.speed) > 0.6 || busy(w, u)) continue; const q = siteOf(w, u, s); if (q && !q.crew) { q.crew = u.id; q.owner = u.owner; q.work++; s.workSecs++; } }
      for (const q of s.sites) if (q.work >= NEED) {
        const b = w.buildings[q.b], u = w.units.get(q.crew)!, a = Math.atan2(u.x - b.x, u.z - b.z), [ew, ed] = extent(b);
        w.powered = true; s.restored++; w.ev({ t: 'power', on: true }); w.award(q.owner, 24, 'repairs', b.x, b.z, 'Power restored'); w.moment('Repair crew gets the lights back on', 2); tell(w, 'x_powerlines_on');
        if (b.dead) { const side = Math.abs(Math.sin(a)) * ed > Math.abs(Math.cos(a)) * ew; s.box = side ? { x: b.x + Math.sign(Math.sin(a)) * (ew / 2 + 2), z: b.z, r: Math.sign(Math.sin(a)) * Math.PI / 2 } : { x: b.x, z: b.z + Math.sign(Math.cos(a)) * (ed / 2 + 2), r: Math.cos(a) > 0 ? 0 : Math.PI }; }
        for (const k of s.sites) { k.work = 0; k.crew = 0; } s.sent = [0, 0]; break;
      }
    },
  },
  view: {
    init(v, w, s) {
      ear = 999; const n = s.spans.length; v.mem.seen = 0; v.mem.fall = []; v.mem.arcs = []; if (!n) return;
      const verts = n * WIRES * VERTS, make = (R: number) => { const g = new Geo(); g.pos = new Array(verts * 3).fill(0); g.nor = new Array(verts * 3).fill(0); g.uvs = new Array(verts * 2).fill(0); g.col = new Array(verts * 3).fill(0.02); g.mats = new Array(verts).fill(MAT.FLAT); const m = v.mesh(g, 2, 0.5); m.frustumCulled = false; m.layers.set(1); m.userData.R = R; v.root.add(m); return m; }; // layer 1: no shadow, wire that thin only flickers
      v.mem.near = make(THIN); v.mem.far = make(THICK); v.mem.far.visible = false; const P = v.mem.P = new Float32Array(n * WIRES * (SEG + 1) * 3);
      s.spans.forEach(([a, b], i) => { for (let k = 0; k < wiresIn(s.poles[a], s.poles[b]); k++) shape(v, s.poles[a], s.poles[b], k, P, (i * WIRES + k) * (SEG + 1) * 3); });
      v.mem.draw = (i: number) => { const [a, b] = s.spans[i]; for (const m of [v.mem.near, v.mem.far] as THREE.Mesh[]) { const p = m.geometry.attributes.position as THREE.BufferAttribute, q = m.geometry.attributes.normal as THREE.BufferAttribute; for (let k = 0; k < wiresIn(s.poles[a], s.poles[b]); k++) skin(p.array as Float32Array, q.array as Float32Array, P, (i * WIRES + k) * (SEG + 1) * 3, (i * WIRES + k) * VERTS, m.userData.R); p.needsUpdate = true; q.needsUpdate = true; } };
      for (let i = 0; i < n; i++) v.mem.draw(i);
    },
    event(v, _w, e, s) { // wires that hung from or lay on ground that moved
      if (e.t !== 'crater' || e.r < BIG || !v.mem.P) return; const W = (SEG + 1) * 3; s.spans.forEach(([a, b], i) => { const A = s.poles[a], B = s.poles[b]; if (Math.min(dist(A.x, A.z, e.x, e.z), dist(B.x, B.z, e.x, e.z)) > e.r * 2.2) return; const F = v.mem.fall as { i: number }[], j = F.findIndex(f => f.i === i); if (j >= 0) F.splice(j, 1); for (let k = 0; k < wiresIn(A, B); k++) shape(v, A, B, k, v.mem.P, (i * WIRES + k) * W); v.mem.draw(i); });
    },
    frame(v, w, s, dt) {
      const M = v.mem, W = (SEG + 1) * 3, F = M.fall as { i: number; t: number; from: Float32Array; to: Float32Array }[], A = M.arcs as { x: number; z: number; end: number }[];
      for (; M.seen < s.downs.length; M.seen++) {
        const d = s.downs[M.seen], p = s.poles[d.p]; v.smash(p.x, p.z, 0.3); v.smash(p.x, p.z, 0.3); // the first knock marks it, the second always lays it down
        for (let i = 0; i < s.spans.length; i++) {
          const [a, b] = s.spans[i]; if (a !== d.p && b !== d.p) continue; const at = i * WIRES * W, from = (M.P as Float32Array).slice(at, at + WIRES * W), to = from.slice(); for (let k = 0; k < wiresIn(s.poles[a], s.poles[b]); k++) shape(v, s.poles[a], s.poles[b], k, to, k * W);
          const k = F.findIndex(f => f.i === i); if (k >= 0) F.splice(k, 1); F.push({ i, t: 0, from, to });
          const o = s.poles[a === d.p ? b : a]; if (!w.powered || !o.up || w.time - d.t > 1) continue; const L = dist(o.x, o.z, p.x, p.z), h = o.lamp ? 7.35 : 9.6;
          if (v.far(o.x, o.y + h, o.z) < 260) v.fx('x_powerlines_arc', o.x, o.y + h, o.z, 1.2); if (A.length < 6) A.push({ x: o.x + ((p.x - o.x) / L) * 3.4, z: o.z + ((p.z - o.z) / L) * 3.4, end: v.time + 6 + Math.random() * 5 });
        }
      }
      if (F.length) { for (let j = F.length - 1; j >= 0; j--) { const f = F[j]; f.t += dt / 0.9; const k = Math.min(1, f.t * f.t), at = f.i * WIRES * W; for (let q = 0; q < f.from.length; q++) M.P[at + q] = f.from[q] + (f.to[q] - f.from[q]) * k; M.draw(f.i); if (k >= 1) F.splice(j, 1); } }
      // live ends spit for a few seconds, then the fuse goes
      if (A.length) { if (!w.powered) A.length = 0; for (let j = A.length - 1; j >= 0; j--) if (A[j].end < v.time) A.splice(j, 1); if (A.length && v.every('arc', 0.7, dt)) { const q = A[(Math.random() * A.length) | 0], y = v.ground(q.x, q.z) + 0.15; if (v.far(q.x, y, q.z) < 160 && v.seeGround(q.x, q.z)) { v.fx('x_powerlines_arc', q.x, y, q.z, 0.8); v.light(q.x, y + 0.5, q.z, 9, [2.4, 3, 4.5], 0.09); } } }
      if (M.near && v.every('lod', 0.25, dt)) {
        const c = v.cam.position; let e = 999; for (const [a, b] of s.spans) { const p = s.poles[a], q = s.poles[b], L = dist(p.x, p.z, q.x, q.z), f = clamp(((c.x - p.x) * (q.x - p.x) + (c.z - p.z) * (q.z - p.z)) / (L * L), 0, 1), d = Math.hypot(c.x - p.x - (q.x - p.x) * f, c.y - p.y - 8.5, c.z - p.z - (q.z - p.z) * f); if (p.up && q.up && d < e) e = d; }
        ear = w.powered ? e : 999; const h = c.y - v.ground(c.x, c.z), high = M.far.visible ? h > 22 : h > 28; M.far.visible = high; M.near.visible = !high; // a real 4 cm wire vanishes from the air, so draw it heavier up there
      }
      if (out(w, s)) for (const q of s.sites) { const u = q.crew ? w.units.get(q.crew) : undefined; if (!u || !v.see(u)) continue; const b = w.buildings[q.b], [ew, ed] = extent(b); v.ring(b.x, b.z, Math.hypot(ew, ed) / 2 + 5, 0.4, [1, 0.76, 0.3, 0.55], 3); if (v.every('weld' + q.b, 2.2, dt)) { const [x, y, z] = v.pos(u); if (v.far(x, y, z) < 150) v.fx('x_powerlines_arc', x + (b.x - x) * 0.15, y + 0.6, z + (b.z - z) * 0.15, 0.4, undefined, 0.6); } }
      if (s.box && !M.box) { M.box = v.mesh(skid(), 2, 0.4); v.root.add(M.box); } if (M.box) { const b = s.box; M.box.visible = !!b; if (b) { M.box.position.set(b.x, v.ground(b.x, b.z), b.z); M.box.rotation.y = b.r; } }
    },
  },
  sound: {
    frame(a, w, s) {
      a.mem.seen ??= s.downs.length; for (; a.mem.seen < s.downs.length; a.mem.seen++) { const d = s.downs[a.mem.seen], p = s.poles[d.p]; if (w.powered && w.time - d.t < 1 && a.far(p.x, p.z) < 200 && s.spans.some(q => q.includes(d.p))) a.play('x_powerlines_snap', 0.5, { x: p.x, y: p.y + 6, z: p.z, ref: 22, gap: 2 }); }
      a.loop('x_powerlines_hum', 0.07 * (1 - smooth(5, 20, ear)));
    },
  },
  hud: {
    draw(h, w, s) {
      if (!out(w, s)) return; let eng = false; for (const i of h.sel) if (fixer(w.units.get(i))) { eng = true; break; }
      for (const q of s.sites) {
        const b = w.buildings[q.b], u = q.crew ? w.units.get(q.crew) : undefined, ours = !!u && (h.team < 0 || w.spotted(u, h.team as Team)); if ((!eng && !ours) || (ours && u && h.sel.has(u.id))) continue; const p = h.project(b.x, w.ground(b.x, b.z) + (b.dead ? 4 : b.h + 2), b.z); if (!p.ok || !clear(h, p.x, p.y)) continue;
        h.text(ours ? `Restoring power, ${Math.max(1, NEED - q.work)} s` : 'A repair crew can restore power here', p.x, p.y, '#ffd27a', 13);
      }
    },
    tag: tag('powerlines', t => (t === 'Too hot to work' ? ACT : JOB), (w, u, s) => { if (!isCrew(u) || !out(w, s)) return ''; const q = siteOf(w, u, s); return !q ? '' : busy(w, u) ? 'Too hot to work' : q.crew === u.id ? `Restoring power, ${Math.max(1, NEED - q.work)} s` : ''; }),
    tip: (w, u, s) => (fixer(u) && out(w, s) ? `Can restore power at the substation in ${NEED} s${w.map.env.time === 'night' ? '. Everyone sees further with the lights on' : ''}` : ''),
  },
  probe: (_w, s) => ({ poles: s.poles.length, spans: s.spans.length, polesDown: s.downs.length, spansDown: s.spans.filter(([a, b]) => !s.poles[a].up || !s.poles[b].up).length, powerCuts: s.cuts, aiCrewsSent: s.jobs, secondsWorked: s.workSecs, restored: s.restored }),
};
