// Thrown tracks and blown tyres. One hard hit, or a mine, can leave a ground vehicle standing where it is for about 14 seconds, guns still working.
// What you see: the track really comes off the hull and lies out behind it with the road wheels bare, or a corner sits down on its rim with the tyre beside it.
// A shed track bends only at its pins, up and down, so it lies almost straight. It does not curl sideways like a rope.
import type * as THREE from 'three';
import { Geo, MAT } from '../render/kit';
import type { ViewApi, Batch } from '../render/extview';
import type { Ext } from '../sim/ext';
import { ACT, tag, clear, watch } from './x-tags';
import type { Unit, World } from '../sim/world';
import type { Rng } from '../sim/core';
import { DT, dist, wrap } from '../sim/core';
import { hovers, WALKER } from '../sim/sides';

/** Seconds to fix alone, how many times faster with help beside it, reach of that help (same as the game's own repairs), and the wait before the same vehicle can break again. */
const FIX = 14, HELP = 4, REACH = 17, AGAIN = 90;
/** A single blow must take this share of full health to count, and leave the vehicle with at least FIT of it: one that is nearly gone has enough troubles. At most MOST vehicles down per side at once. */
const HARD = 0.15, FIT = 0.35, MOST = 2;

/** Running gear as modelled, metres. Tracked: centre line, width, rear and front of the run on the ground. Wheeled: centre line, tyre radius, rear and front axle. */
type Gear = [kind: 'track' | 'tyre', x: number, size: number, back: number, front: number];
export const GEAR: Record<string, [Gear, Gear]> = {
  abrams: [['track', 1.42, 0.64, -2.51, 2.37], ['track', 1.45, 0.58, -2.7, 2.65]], m1a1: [['track', 1.42, 0.64, -2.51, 2.37], ['track', 1.45, 0.58, -2.7, 2.65]],
  redback: [['track', 1.42, 0.5, -3.12, 2.92], ['track', 1.5, 0.5, -3.14, 3.1]], m113: [['track', 1.11, 0.38, -2.02, 1.82], ['track', 1.2, 0.42, -2.2, 1.75]],
  huntsman: [['track', 1.42, 0.54, -2.72, 2.58], ['track', 1.46, 0.54, -3.51, 3.51]], as10: [['track', 1.43, 0.5, -3.27, 3.21], ['track', 1.46, 0.54, -3.51, 3.51]], hercules: [['track', 1.46, 0.7, -3.44, 3.16], ['track', 1.46, 0.66, -3.35, 3.25]],
  bushmaster: [['tyre', 1.03, 0.6, -1.58, 2.32], ['tyre', 1.12, 0.56, -2.15, 1.95]], hawkei: [['tyre', 0.97, 0.51, -1.72, 1.9], ['tyre', 1.13, 0.51, -1.62, 1.62]], nasams: [['tyre', 0.97, 0.51, -1.72, 1.9], ['tyre', 1.13, 0.51, -1.62, 1.62]],
  swarm: [['tyre', 1.04, 0.62, -3.7, 3.35], ['tyre', 1.04, 0.62, -3.7, 3.35]], boxer: [['tyre', 1.23, 0.66, -2.1, 2.6], ['tyre', 1.19, 0.57, -2.63, 2.72]],
};
/** what carries it: tracks, tyres, lift fans, or the legs of the Pact's robot */
export type Runs = 'track' | 'tyre' | 'fan' | 'leg';
const gear = (u: Unit): Gear => GEAR[u.def.id]?.[u.team] ?? ['tyre', u.def.radius * 0.33, 0.5, -u.def.radius * 0.5, u.def.radius * 0.5];
export const runs = (u: Unit): Runs => (hovers(u.def) ? 'fan' : (u.def.pact && u.def.id === 'ute') || u.def.id === WALKER ? 'leg' : gear(u)[0]);
/** Vehicles stopped by aimed fire come on top of MOST. Room to draw this many of each kind. */
const ROOM = 8;

interface Down { id: number; track: boolean; runs: Runs; /** seconds it takes in all */ of: number; /** stopped by aimed fire */ aimed?: boolean; /** +1 is the vehicle's left */ side: 1 | -1; front: boolean; t: number; /** seconds of work left for the crew alone */ left: number; help: boolean; helper: number; aided: number; face?: number }
interface St { down: Down[]; hp: Map<number, number>; ready: Map<number, number>; n: { hits: number; tracks: number; tyres: number; mines: number; fixed: number; helped: number; lost: number; secs: number; side: [number, number] } }
const find = (s: St, u: Unit) => { for (const b of s.down) if (b.id === u.id) return b; return undefined; };
const secs = (b: Down) => Math.max(1, Math.ceil(b.left / (b.help ? HELP : 1)));
const WORDS: Record<Runs, string> = { track: 'Track off', tyre: 'Tyre blown', fan: 'Lift out', leg: 'Leg hit' };
const label = (b: Down) => `${WORDS[b.runs]}, ${secs(b)} s`;

function look(w: World, u: Unit, b: Down) {
  b.help = false; for (const q of w.list) if (q.def.repair && q !== u && q.team === u.team && q.state === 'active' && q.emp <= 0 && Math.abs(q.speed) < 3 && dist(q.x, q.z, u.x, u.z) <= REACH) { b.help = true; b.helper = q.owner; return; }
}
function snap(w: World, s: St, u: Unit, side: 1 | -1, front: boolean, left = FIX, aimed = false) {
  const r = runs(u), b: Down = { id: u.id, track: r === 'track', runs: r, of: left, ...(aimed ? { aimed } : {}), side, front, t: w.time, left, help: false, helper: -1, aided: 0 }; look(w, u, b); s.down.push(b);
  s.n[b.track ? 'tracks' : 'tyres']++; s.n.side[u.team]++; if (w.cmds[u.owner]?.human && (r === 'track' || r === 'tyre')) w.radio(b.track ? 'x_tracks_track' : 'x_tracks_tyre', u.owner, u.team, { name: String(secs(b)) }, 0, u.x, u.z);
}
/** Aimed fire has done its work: stopped for this many seconds, whatever else is going on. False if it already stands still, or the rule is switched off. */
export function stopIt(w: World, u: Unit, side: 1 | -1, front: boolean, secs: number): boolean { const s = w.ext<St>('tracks'); if (!s || u.state !== 'active' || find(s, u)) return false; snap(w, s, u, side, front, secs, true); return true; }
/** standing still with something broken */
export const stopped = (w: World, u: Unit) => { const s = w.ext<St>('tracks'); return !!s && !!find(s, u); };
function mayBreak(w: World, s: St, u: Unit) {
  if (u.script || u.state !== 'active' || !GEAR[u.def.id] || (s.ready.get(u.id) ?? 0) > w.time) return false;
  let n = 0; for (const b of s.down) { if (b.id === u.id) return false; if (!b.aimed && w.units.get(b.id)?.team === u.team) n++; } return n < MOST;
}
function hit(w: World, s: St, u: Unit, r: Rng) {
  s.n.hits++; const a = w.units.get(u.lastAttacker), known = !!a && w.time - a.firedT < 6, q = known ? wrap(Math.atan2(a.x - u.x, a.z - u.z) - u.rot) : r.range(-Math.PI, Math.PI);
  // Running gear is on the flanks: a hit from the side is about three times as likely to break it as one on the nose.
  if (r.chance(0.015 + 0.03 * Math.abs(Math.sin(q)))) snap(w, s, u, Math.sin(q) >= 0 ? 1 : -1, Math.cos(q) >= 0);
}

// ------------------------------------------------------------------ shapes
/** One track shoe lying the way a run-off track lies: pads down, polished wheel paths and the guide horn up. 0.6 m wide, 0.19 m pitch. */
export const shoe = () => new Geo().mat(MAT.METAL, 0x5a5348).box(0, 0.045, 0, 0.6, 0.06, 0.15).mat(MAT.METAL, 0xa39c8c).box(-0.17, 0.08, 0, 0.16, 0.02, 0.15).box(0.17, 0.08, 0, 0.16, 0.02, 0.15).mat(MAT.METAL, 0x6b6456).box(0, 0.13, 0, 0.07, 0.12, 0.08, { taper: [0.6, 0.5] }).mat(MAT.METAL, 0x37332c).box(0, 0.045, 0.095, 0.64, 0.035, 0.04);
/** A burst tyre thrown clear, lying on its side with a gap torn in it. Radius 1. */
export const tyre = () => { const g = new Geo().mat(MAT.RUBBER, 0x202022); for (let i = 0; i < 13; i++) { const a = (i / 15) * Math.PI * 2, k = i === 0 || i === 12 ? 1.12 : 1; g.push(Math.sin(a) * 0.84 * k, 0.2 + (i % 3) * 0.03, Math.cos(a) * 0.84 * k, 0, a, i === 12 ? 0.5 : (i % 2) * 0.1).box(0, 0, 0, 0.38, 0.4, 0.26, { bevel: 0.04 }).pop(); } return g; };
/** Strip of tread. */
export const strip = () => new Geo().mat(MAT.RUBBER, 0x232325).box(0, 0.05, 0.16, 0.3, 0.05, 0.36, { rx: 0.2 }).box(0, 0.09, -0.16, 0.26, 0.05, 0.34, { rx: -0.35 });

/** The same hull without one track, or without one tyre. Shares every buffer with the original and only adds an index, so it costs next to nothing. Kept for as long as the original is. */
const made = new WeakMap<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>();
export const gone = (m: number, x: number, y: number, z: number, g: Gear, side: number, front: boolean) => x * side > 0.6 && (g[0] === 'track' ? m === MAT.TRACK && y < 1.35 : m === MAT.RUBBER && Math.hypot(z - (front ? g[4] : g[3]), y - g[2]) < g[2] * 1.08);
export function bare(v: ViewApi, src: THREE.BufferGeometry, g: Gear, side: number, front: boolean) {
  let L = made.get(src); if (!L) made.set(src, (L = new Map())); const key = side + (g[0] === 'track' ? '' : String(front)), old = L.get(key); if (old) return old;
  const P = src.attributes.position, M = src.attributes.mat, I: number[] = []; for (let i = 0; i < P.count; i += 3) if (!gone(M.getX(i), (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3, g, side, front)) I.push(i, i + 1, i + 2);
  const n = new v.THREE.BufferGeometry(); for (const k in src.attributes) n.setAttribute(k, src.attributes[k]); n.setIndex(I); n.boundingSphere = src.boundingSphere; n.boundingBox = src.boundingBox; L.set(key, n); return n;
}

const LINKS = 60, CURL = 7;
/** Lay the shed track from under the front road wheel straight back past the hull, drifting outward a little, the loose end folded up. Returns the next free copy. */
export function lay(set: (i: number, x: number, y: number, z: number, ry: number, s: number, rx: number) => void, ground: (x: number, z: number) => number, i: number, x: number, z: number, rot: number, g: Gear, side: number, age: number): number {
  const k = g[2] / 0.6, p = 0.19 * k, run = g[4] - g[3], n = Math.min(LINKS, Math.round(run / p + (LINKS - run / p) * Math.min(1, age / 1.2))), sr = Math.sin(rot), cr = Math.cos(rot); let lx = g[1] * side, lz = g[4], veer = 0, up = 0, px = 0, pz = 0, py = 0;
  for (let j = 0; j < n; j++) {
    const wx = x + lx * cr + lz * sr, wz = z - lx * sr + lz * cr, a = rot - veer * side, tail = j - (LINKS - CURL), y = ground(wx, wz); let rx = j ? Math.atan2(y - py, Math.hypot(wx - px, wz - pz)) : 0; px = wx; pz = wz; py = y;
    if (tail > 0) { const c = tail * 0.36; up += Math.sin(c) * p; rx += c; lx += Math.sin(veer) * side * p * Math.cos(c); lz -= Math.cos(veer) * p * Math.cos(c); } else { lx += Math.sin(veer) * side * p; lz -= Math.cos(veer) * p; }
    if (lz < g[3]) veer = Math.min(0.24, veer + 0.012); set(i++, wx, y + 0.01 + up, wz, a, k, rx);
  } return i;
}

export const radio = {
  x_tracks_track: { who: 'unit', pri: 2, own: true, calm: ['We\'ve thrown a track at {grid}. Need about {name} seconds.', 'Track\'s off. We can still shoot. {name} seconds to fix it.', 'Lost a track at {grid}. Give us {name} seconds.', 'We\'re not moving. Track\'s off. About {name} seconds.'], hard: ['Track\'s off. {name} seconds.', 'Thrown a track, {grid}. Cover us. {name} seconds.', 'Track\'s gone again. {name} seconds. Guns still work.'] },
  x_tracks_tyre: { who: 'unit', pri: 2, own: true, calm: ['Blown a tyre at {grid}. Need about {name} seconds.', 'Tyre\'s gone. We can still shoot. {name} seconds to change it.', 'We\'re down on one corner at {grid}. {name} seconds.', 'We\'re stopped. Tyre\'s shredded. About {name} seconds.'], hard: ['Tyre\'s gone. {name} seconds.', 'Lost a wheel, {grid}. Cover us. {name} seconds.', 'Stopped. Tyre\'s in pieces. {name} seconds.'] },
  x_tracks_fixed: { who: 'unit', pri: 1, own: true, calm: ['That\'s fixed. We can move again.', 'Back together. Ready to roll.', 'All done here. We\'re mobile.'], hard: ['Fixed. Moving when you are.', 'It\'ll hold. We can move.', 'Done. Let\'s not stay here.'] },
};

export const ext: Ext<St> = {
  id: 'tracks', name: 'Thrown tracks and blown tyres', blurb: 'Hard hits and mines can stop a vehicle until its crew, or engineers, fix it.',
  state: () => ({ down: [], hp: new Map(), ready: new Map(), n: { hits: 0, tracks: 0, tyres: 0, mines: 0, fixed: 0, helped: 0, lost: 0, secs: 0, side: [0, 0] } }),
  sim: {
    tick(w, s, r) {
      for (let i = s.down.length - 1; i >= 0; i--) {
        const b = s.down[i], u = w.units.get(b.id); if (!u || u.state !== 'active') { s.down.splice(i, 1); s.n.lost++; s.ready.set(b.id, w.time + AGAIN); continue; }
        if ((w.tick + b.id) % 20 === 0) look(w, u, b); const f = u as unknown as { face?: number }; if (f.face !== undefined) { b.face = f.face; f.face = undefined; }   // no pivoting on one track; finish the turn afterwards
        if (b.help) b.aided += DT; b.left -= DT * (b.help ? HELP : 1); if (u.hp - (s.hp.get(u.id) ?? u.hp) > u.def.hp * 0.3) b.left = 0;   // emergency repairs called in on top of it
        if (b.left > 0) continue; s.down.splice(i, 1); s.ready.set(b.id, w.time + AGAIN); s.n.fixed++; s.n.secs += w.time - b.t; if (b.face !== undefined && !u.path) f.face = b.face;
        if (b.aided > 2) { s.n.helped++; w.award(b.helper, 10, 'repairs', u.x, u.z, { track: 'Track refitted', tyre: 'Tyre changed', fan: 'Lift repaired', leg: 'Leg repaired' }[b.runs]); } if (w.cmds[u.owner]?.human) w.radio('x_tracks_fixed', u.owner, u.team, undefined, 0, u.x, u.z);
      }
      for (const u of w.list) { if (!GEAR[u.def.id]) continue; const was = s.hp.get(u.id); if (was === u.hp) continue; s.hp.set(u.id, u.hp); if (was !== undefined && u.hitT === w.time && was - u.hp >= u.def.hp * HARD && u.hp >= u.def.hp * FIT && mayBreak(w, s, u)) hit(w, s, u, r); }
    },
    on(w, e, s, r) {   // a mine under a vehicle that survives it always breaks something
      if (e.t !== 'boom' || e.size !== 'mine') return; let u: Unit | undefined, m = 3; for (const q of w.list) if (GEAR[q.def.id] && q.hitT === w.time) { const d = dist(q.x, q.z, e.x, e.z); if (d < m) { m = d; u = q; } }
      if (!u) return; const b = find(s, u); if (b) { if (b.t === w.time) s.n.mines++; } else if (mayBreak(w, s, u)) { s.n.mines++; snap(w, s, u, r.chance(0.5) ? 1 : -1, true); }
    },
    speed(_, u, s) { return s.down.length && find(s, u) ? 0 : 1; },
  },
  view: {
    init(v) { const m = v.mem; m.link = v.batch(shoe(), LINKS * ROOM, true); m.tyre = v.batch(tyre(), ROOM, true); m.strip = v.batch(strip(), ROOM * 5, true); for (const k of ['link', 'tyre', 'strip']) v.root.add(m[k].mesh); m.swap = new Map(); m.scar = new Set(); m.puff = new Set(); },
    frame(v, w, s, dt) {
      const m = v.mem, link = m.link as Batch, ring = m.tyre as Batch, bits = m.strip as Batch, swap = m.swap as Map<number, { mesh: THREE.Mesh; geo: THREE.BufferGeometry }>; let nl = 0, nt = 0, ns = 0;
      if (swap.size) for (const [id, q] of swap) { const u = w.units.get(id); if (!u || u.state === 'dead') swap.delete(id); else if (u.state !== 'disabled' && !find(s, u)) { q.mesh.geometry = q.geo; swap.delete(id); } }   // a wreck keeps its bare wheels
      for (const b of s.down) {
        const u = w.units.get(b.id); if (!u || u.state !== 'active') continue; const vis = v.visual(u.id), g = gear(u), hull = vis?.parts.hull as THREE.Mesh | undefined, age = w.time - b.t, key = b.id + ':' + b.t;
        if (b.runs === 'fan' || b.runs === 'leg') { // nothing falls off: that corner sinks, smokes and spits
          if (!v.see(u)) continue; const [x, , z, rot] = v.pos(u), G = vis?.group, k = Math.max(0, Math.min(1, age * 2, b.left * 2)), e = b.front ? 1 : -1, lx = b.side * u.def.radius * 0.36, lz = e * u.def.radius * 0.5, ax = x + lx * Math.cos(rot) + lz * Math.sin(rot), az = z - lx * Math.sin(rot) + lz * Math.cos(rot), y = v.ground(ax, az);
          if (G?.visible) { G.position.y -= 0.34 * k; G.rotateX(e * 0.045 * k); G.rotateZ(-b.side * (0.13 + (b.runs === 'fan' ? Math.sin(v.time * 23 + b.id) * 0.006 : 0)) * k); }
          if (!m.puff.has(key)) { m.puff.add(key); if (age < 1) { v.fx('hit_metal', ax, y + 0.7, az, 1.4); v.fx('dust_wheel', ax, y + 0.3, az, 2, undefined, 3); } }
          if (v.far(x, y, z) < 260) { if (v.every('fan' + b.id, 0.45, dt)) v.fx('dust_wheel', ax, y + 0.2, az, 1.3); if (v.every('spit' + b.id, 1.3, dt)) v.fx('hit_small', ax, y + 0.6, az, 0.8); } continue;
        }
        const run = vis?.parts.run; if (run) run.userData.off = { t: v.time, m: b.track ? 1 : 2, side: b.side, z: b.front ? g[4] : g[3] };   // its running gear is a part of its own and hides what came off
        else if (hull?.isMesh && !swap.has(u.id)) { swap.set(u.id, { mesh: hull, geo: hull.geometry }); hull.geometry = bare(v, hull.geometry, g, b.side, b.front); }
        if (!v.see(u)) continue; const [x, y, z, rot] = v.pos(u), sr = Math.sin(rot), cr = Math.cos(rot), at = (lx: number, lz: number): [number, number] => [x + lx * cr + lz * sr, z - lx * sr + lz * cr];
        if (!m.puff.has(key)) { m.puff.add(key); if (age < 1) { const [ax, az] = at(g[1] * b.side, b.track ? 0 : b.front ? g[4] : g[3]); v.fx('hit_metal', ax, y + 0.6, az, 1.3); v.fx('dust_wheel', ax, y + 0.3, az, 1.6, undefined, 2); } }
        if (b.track) {
          nl = lay((i, ax, ay, az, ry, k, rx) => link.set(i, ax, ay, az, ry, k, rx), (ax, az) => v.ground(ax, az), nl, x, z, rot, g, b.side, age);
          if (age > 1.6 && !m.scar.has(key)) { m.scar.add(key); for (let i = 0; i < 4; i++) { const [ax, az] = at((g[1] + i * 0.3) * b.side, g[3] - 0.6 - i * 1.5); v.splat(ax, az, 1.1, 0, 0.5); } }
        } else {
          // The corner drops by the height of the lost tyre wall; the other three take up most of the lean.
          const k = Math.max(0, Math.min(1, age * 2, b.left * 2)), D = g[2] * 0.42 * k, e = b.front ? 1 : -1, az = Math.abs(b.front ? g[4] : g[3]), G = vis?.group; if (G?.visible) { G.position.y -= 0.35 * D; G.rotateX((e * 0.3 * D) / az); G.rotateZ((-b.side * 0.35 * D) / g[1]); }
          const [tx, tz] = at((g[1] + 1.5) * b.side, (b.front ? g[4] : g[3]) - 0.7); ring.set(nt++, tx, v.ground(tx, tz), tz, rot + b.id, g[2]);
          for (let i = 0; i < 5; i++) { const [px, pz] = at((g[1] + ((i * 0.37) % 0.9) - 0.2) * b.side, (b.front ? g[4] : g[3]) - 1.6 - i * 1.25); bits.set(ns++, px, v.ground(px, pz), pz, rot + i * 1.9, 0.9 + (i % 3) * 0.3); }
        }
      }
      if (nl || link.mesh.count) link.commit(nl); if (nt || ring.mesh.count) { ring.commit(nt); bits.commit(ns); }
    },
  },
  sound: {
    frame(a, w, s) {   // one clank when it goes, one when your own is fixed
      const old = a.mem.ids as number[] | undefined; for (const b of s.down) { const u = w.units.get(b.id); if (u && old && !old.includes(b.id) && (a.team < 0 || u.team === a.team || u.seenT > w.time)) a.play('metal_hit', 0.8, { x: u.x, y: u.y + 1, z: u.z, rate: 0.55, ref: 45 }); }
      if (old) for (const id of old) { const u = w.units.get(id); if (u && u.owner === a.me && u.state === 'active' && !find(s, u)) a.play('repair', 0.45, { x: u.x, y: u.y + 1, z: u.z, ref: 45 }); } a.mem.ids = s.down.map(b => b.id);
    },
  },
  hud: {
    draw(h, w, s) {
      watch(h); for (const b of s.down) {
        const u = w.units.get(b.id); if (!u || u.state !== 'active' || !(h.team < 0 || u.team === h.team || u.seenT > w.time)) continue; const p = h.project(u.x, u.y + 4.4, u.z); if (!p.ok) continue;
        const col = u.owner === h.me ? '#f0d890' : u.team === (h.team < 0 ? 0 : h.team) ? h.us : h.them, busy = !!u.arty || u.emp > 0, y = p.y + (busy ? 27 : 13);
        if ((busy || !h.sel.has(u.id)) && (h.team < 0 || u.owner === h.me || (b.aimed && u.team !== h.team)) && clear(h, p.x, y)) h.text(label(b), p.x, y, col, 14);   // a selected unit already shows its tag there; other people's show only the bar, but whoever aimed for it sees that it worked
        h.c.fillStyle = 'rgba(12,13,10,.7)'; h.c.fillRect(p.x - 21, y + 9, 42, 4); h.c.fillStyle = col; h.c.fillRect(p.x - 20, y + 10, 40 * (1 - Math.max(0, b.left) / b.of), 2);
      }
    },
    tag: tag('tracks', ACT, (_, u, s) => { const b = find(s, u); return b ? label(b) : ''; }),
    tip(_, u, s) { const b = find(s, u); return !b ? '' : b.help ? `${label(b)}. Repair crew is helping` : `${label(b)}. A ${u.team ? 'recovery tractor' : 'Hercules'} beside it make it ${HELP} times faster`; },
  },
  probe: (w, s) => ({ minutes: Math.round(w.time / 60), hardHits: s.n.hits, tracks: s.n.tracks, tyres: s.n.tyres, byMine: s.n.mines, ours: s.n.side[0], theirs: s.n.side[1], fixed: s.n.fixed, withHelp: s.n.helped, destroyedWhileStuck: s.n.lost, averageFix: s.n.fixed ? Math.round((s.n.secs / s.n.fixed) * 10) / 10 : 0 }),
};
