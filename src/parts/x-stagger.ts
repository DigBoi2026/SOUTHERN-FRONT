// What a stagger looks and sounds like. The rule is in sim/stagger.ts, how every kind of vehicle and aircraft rocks in render/jolt.ts, and the diving squads and skidding dogs in render/drill.ts.
// Here: dust squeezed out from under it and thrown up as it comes down again, an engine that coughs and catches, a burst tyre with its rubber on the road and that corner down on the rim, a hover craft scraping the ground, an aircraft thrown about.
import type { Batch, ViewApi } from '../render/extview';
import type { Emitter } from '../render/fxtypes';
import type { Ext } from '../sim/ext';
import type { Unit, World } from '../sim/world';
import type { Reel } from '../sim/stagger';
import { WAYS, blows, type Frame } from '../render/jolt'; import { gearOf } from '../render/running'; import { WALKER, hovers } from '../sim/sides';
import { ACT, tag, watch } from './x-tags';
import type * as THREE from 'three';
import { GEAR, bare, stopped, strip } from './x-tracks';

interface St { n: Record<Reel, number>; side: [number, number] }
/** Rubber left on the road: seconds it lies there, pieces a tyre leaves, tyres at once. */
const LIE = 25, BITS = 5, ROOM = 10;
const left = (w: World, u: Unit) => Math.max(1, Math.ceil(u.stag!.end - w.time));
const flat = (w: World, u: Unit) => !!u.stag && u.stag.k === 'tyre' && u.stag.end > w.time && !stopped(w, u);
const seenBy = (w: World, u: Unit, team: number) => team < 0 || u.team === team || u.seenT > w.time;

export const fx: Record<string, Emitter[]> = {
  x_stag_cough: [{ sprite: 'puff', n: 4, life: [0.9, 1.9], size: [0.22, 1.25], speed: [1.2, 3], dir: 'up', spread: 0.4, drag: 1.7, wind: 0.8, grav: -0.6, radius: 0.2, color: [[0, 0x1c1a18, 0], [0.08, 0x1f1d1a, 0.75], [0.5, 0x3c3934, 0.4], [1, 0x5e5a54, 0]] }],
  /** dirt squeezed out flat from under one edge */
  x_stag_squeeze: [{ sprite: 'dust', n: 11, life: [0.8, 2], size: [0.7, 3], speed: [6, 13], dir: 'fwd', spread: 0.5, drag: 3.2, wind: 0.5, grav: -0.05, radius: 0.9, floor: true, earth: 0.6, color: [[0, 0xb8a27a, 0.2], [0.1, 0xb8a27a, 0.8], [1, 0xc8b894, 0]] }],
  /** the raised side coming down */
  x_stag_slam: [
    { sprite: 'dust', n: 16, life: [0.9, 2.3], size: [0.9, 3.8], speed: [5, 12], dir: 'disc', spread: 0.25, drag: 3, wind: 0.5, radius: 1.3, floor: true, earth: 0.6, color: [[0, 0xb8a27a, 0.2], [0.08, 0xb8a27a, 0.85], [1, 0xc8b894, 0]] },
    { sprite: 'debris', n: 7, life: [0.4, 1], size: [0.14, 0.14], speed: [3, 8], dir: 'hemi', spread: 0.7, grav: 9.8, spin: 9, bounce: 0.2, earth: 0.8, radius: 1.2, color: [[0, 0x4a3c2c, 1], [0.85, 0x4a3c2c, 1], [1, 0x4a3c2c, 0]] },
  ],
  /** a dog's claws ploughing through the dirt */
  x_stag_skid: [{ sprite: 'dust', n: 3, life: [0.5, 1.2], size: [0.3, 1.3], speed: [1.5, 4], dir: 'hemi', spread: 0.8, drag: 2.6, wind: 0.5, radius: 0.5, floor: true, earth: 0.6, color: [[0, 0xb8a27a, 0], [0.1, 0xb8a27a, 0.6], [1, 0xc8b894, 0]] }],
  x_stag_pop: [
    { sprite: 'dust', n: 7, life: [0.5, 1.2], size: [0.2, 1.1], speed: [2.5, 6], dir: 'disc', spread: 0.5, drag: 3, wind: 0.5, radius: 0.2, earth: 0.4, color: [[0, 0xb9ab92, 0.7], [1, 0xc8bda8, 0]] },
    { sprite: 'debris', n: 9, life: [0.7, 1.5], size: [0.07, 0.07], speed: [3, 8], dir: 'hemi', spread: 0.9, drag: 0.5, grav: 9.8, spin: 9, color: [[0, 0x1b1b1d, 1], [0.85, 0x1b1b1d, 1], [1, 0x1b1b1d, 0]] },
  ],
};
/** starts and ends at silence */
const edge = (d: Float32Array, sr: number) => { const n = Math.floor(sr * 0.004); for (let i = 0; i < n; i++) { d[i] *= i / n; d[d.length - 1 - i] *= i / n; } return d; };
export const sounds: Record<string, (sr: number, rnd: () => number) => Float32Array> = {
  // a flat bang and the air going out of it
  x_stag_pop: (sr, r) => { const d = new Float32Array(Math.floor(sr * 0.7)); let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, n = r() * 2 - 1; a += (n - a) * 0.35; b += (n - b) * 0.06; d[i] = Math.tanh(a * 2.6 * Math.exp(-t * 55) + b * 3.2 * Math.exp(-t * 26) + (n - a) * 0.16 * Math.exp(-t * 6)) * 0.8; } return edge(d, sr); },
  // a diesel missing three beats, then catching
  x_stag_cough: (sr, r) => { const d = new Float32Array(Math.floor(sr * 1.5)), at = [0.02, 0.2, 0.46, 0.86, 1.0, 1.11, 1.2]; let a = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; let v = 0; at.forEach((q, k) => { const s = t - q; if (s > 0) v += Math.exp(-s * (k < 3 ? 17 : 24)) * Math.min(1, s * 260) * (k < 3 ? 1 : 0.7) * (Math.sin(s * 6.283 * (62 + k * 4)) + a * 1.6); }); a += (r() * 2 - 1 - a) * 0.12; d[i] = Math.tanh(v * 0.9) * 0.7 * Math.min(1, (1.5 - t) * 8); } return edge(d, sr); },
};

/** Dirt at the moments the hull asks for it. Aircraft shed none: they are in the air. */
function dust(v: ViewApi, w: World, u: Unit, dt: number) {
  const L = blows(u); if (!L.length || u.def.cls === 'air' || !v.see(u)) return; const vis = v.visual(u.id); if (!vis?.group?.visible) return; const [x, y, z, rot] = v.pos(u); if (v.far(x, y, z) > 280) { for (const b of L) b.mark = 9; return; }
  const G = gearOf(u.def.id + (u.team ? '_e' : '')), f: Frame = u.def.id === WALKER ? 'leg' : hovers(u.def) ? 'hover' : G?.tracked ? 'track' : 'tyre', X = f === 'hover' ? u.def.radius * 0.5 : G?.back[0] || u.def.radius * 0.36, Z = Math.abs(G?.back[1] || u.def.radius * 0.6), c = Math.cos(rot), s = Math.sin(rot);
  // the point of the edge that lies furthest along a, b in the hull's own axes, and that way in the world
  const edge = (a: number, b: number): [number, number, number, number] => { const m = 1 / Math.max(Math.abs(a) / X, Math.abs(b) / Z, 0.05), p = a * m, q = b * m; return [x + p * c + q * s, z - p * s + q * c, a * c + b * s, b * c - a * s]; };
  for (const b of L) {
    const W = WAYS[f]; if (b.mark < 1) { b.mark = 1; if (b.age < 0.3 && f !== 'hover' && f !== 'leg') { const [px, pz, dx, dz] = edge(-b.lx, -b.lz); v.fx('x_stag_squeeze', px, y + 0.2, pz, 0.7 + b.k * 0.6, [dx, 0.12, dz], b.k); } }
    if (b.mark < 2 && b.age >= W.slam) { b.mark = 2; if (b.age < W.slam + 0.3 && f !== 'leg') { const [px, pz] = edge(b.lx, b.lz); v.fx('x_stag_slam', px, y + 0.15, pz, 0.6 + b.k * 0.6, undefined, b.k); if (f === 'hover' && b.k > 0.7) v.fx('hit_metal', px, y + 0.3, pz, 1); const far = v.far(x, y, z); if (far < 90) v.shake(0.14 * b.k * (1 - far / 90)); } }
    // the dead corner of a hover craft ploughs along until the lift takes hold again
    if (f === 'hover' && b.age > W.slam && b.age < 1 && v.every('scrape' + u.id, 0.07, dt)) { const [px, pz, dx, dz] = edge(b.lx, b.lz); v.fx('x_stag_squeeze', px, y + 0.15, pz, 0.8, [dx, 0.2, dz], 0.35 * b.k); if (Math.random() < 0.4 * b.k) v.fx('hit_small', px, y + 0.2, pz, 0.9); }
  }
}
function skid(v: ViewApi, w: World, u: Unit, dt: number) { const g = u.stag, age = g ? w.time - g.t : 9; if (age > 0.6 || u.state !== 'active' || !v.see(u) || !v.every('skid' + u.id, 0.08, dt)) return; for (const m of v.visual(u.id)?.men ?? []) if (v.far(m.x, m.y, m.z) < 220) v.fx('x_stag_skid', m.x, m.y + 0.15, m.z, u.team ? 1.3 : 0.9); }

export const ext: Ext<St> = {
  id: 'stagger', name: 'Staggers', blurb: 'Big hits make engines cough, tyres burst and squads dive. Nobody freezes.',
  state: () => ({ n: { dive: 0, stall: 0, tyre: 0, lurch: 0, slew: 0, wobble: 0 }, side: [0, 0] }),
  sim: { second(w, s) { for (const u of w.list) if (u.stag && u.stag.t > w.time - 1) { s.n[u.stag.k]++; s.side[u.team]++; } } },
  view: {
    init(v) { v.mem.bits = v.batch(strip(), ROOM * BITS, true); v.root.add(v.mem.bits.mesh); v.mem.done = new Map<number, number>(); v.mem.lay = []; v.mem.swap = new Map(); },
    frame(v, w, _s, dt) {
      const done = v.mem.done as Map<number, number>, lay = v.mem.lay as { t: number; at: [number, number, number, number, number][] }[], bits = v.mem.bits as Batch, swap = v.mem.swap as Map<number, { mesh: THREE.Mesh; geo: THREE.BufferGeometry; mine: THREE.BufferGeometry; t: number }>;
      // the wheel goes back on when it is changed, before x-tracks can take this hull for a whole one; only if the hull is still the one put there
      for (const [id, q] of swap) { const u = w.units.get(id); if (u && u.state === 'active' && flat(w, u) && u.stag!.t === q.t) continue; if (u && u.state !== 'dead' && q.mesh.geometry === q.mine) q.mesh.geometry = q.geo; swap.delete(id); }
      for (const u of w.list) { if (u.def.cls === 'inf') { if (u.def.beast) skid(v, w, u, dt); } else if (u.def.cls !== 'struct') dust(v, w, u, dt); }
      for (const u of w.list) {
        const g = u.stag; if (!g || g.k === 'dive' || u.state !== 'active' || g.end <= w.time || !v.see(u)) continue; const vis = v.visual(u.id), G = vis?.group; if (!G?.visible) continue;
        const [x, y, z, rot] = v.pos(u), age = w.time - g.t, dur = g.until - g.t, k = Math.max(0, 1 - age / dur), R = u.def.radius, sr = Math.sin(rot), cr = Math.cos(rot), at = (lx: number, lz: number): [number, number] => [x + lx * cr + lz * sr, z - lx * sr + lz * cr], near = v.far(x, y, z) < 280, fresh = done.get(u.id) !== g.t; if (fresh) done.set(u.id, g.t); const first = fresh && age < 0.6 && near;
        const cough = (s: number) => { const [a, b] = at(R * 0.2, -R * 0.86); v.fx('x_stag_cough', a, y + (u.def.cls === 'heavy' ? 2 : 2.5), b, s * 1.35); };
        if (g.k === 'stall') { if (first) cough(1); if (near && k > 0 && v.every('cough' + u.id, 0.42, dt)) cough(0.8); G.rotateZ(Math.sin(age * 41) * 0.009 * k); G.rotateX(Math.sin(age * 33 + 1) * 0.006 * k); }
        else if (g.k === 'lurch') { if (first && u.def.id !== WALKER) cough(1.1); }
        else if (g.k === 'tyre' && !stopped(w, u)) {
          const q = GEAR[u.def.id]?.[u.team], [, X, r, back, front] = q && q[0] === 'tyre' ? q : (['tyre', R * 0.33, 0.5, -R * 0.5, R * 0.5] as const), lz = g.front ? front : back, run = vis!.parts.run; const hull = vis!.parts.hull as THREE.Mesh | undefined; if (run) run.userData.off = { t: v.time, m: 2, side: g.side, z: lz }; else if (q && q[0] === 'tyre' && hull?.isMesh && !swap.has(u.id)) { const geo = hull.geometry, mine = bare(v, geo, q, g.side, g.front); hull.geometry = mine; swap.set(u.id, { mesh: hull, geo, mine, t: g.t }); }
          const S = Math.max(0, Math.min(1, age * 5, (g.end - w.time) * 2)), D = r * 0.42 * S, e = g.front ? 1 : -1, flap = Math.abs(u.speed) > 1 ? Math.sin(v.time * 19 + u.id) * 0.012 * S : 0; G.position.y -= 0.35 * D; G.rotateX((e * 0.3 * D) / Math.abs(lz)); G.rotateZ((-g.side * 0.35 * D) / X + flap);
          const [a, b] = at(X * g.side, lz); if (first) { v.fx('x_stag_pop', a, y + 0.4, b, 1.2); lay.push({ t: w.time, at: Array.from({ length: BITS }, (_, i) => { const [p, o] = at((X + 0.3 + ((i * 0.47) % 1.1)) * g.side, lz - 0.5 - i * 0.55); return [p, v.ground(p, o), o, rot + i * 1.9, 0.45 + (i % 3) * 0.2]; }) }); if (lay.length > ROOM) lay.shift(); }
          if (near && Math.abs(u.speed) > 1.5 && v.every('rim' + u.id, 0.16, dt)) v.fx('dust_wheel', a, y + 0.15, b, 0.8); }
      }
      while (lay.length && w.time - lay[0].t > LIE) lay.shift(); let n = 0; for (const l of lay) for (const [x, y, z, a, s] of l.at) bits.set(n++, x, y, z, a, s); if (n || bits.mesh.count) bits.commit(n); if (done.size > 200) for (const id of done.keys()) if (!w.units.has(id)) done.delete(id);
    },
  },
  sound: { frame(a, w) { const old = (a.mem.t ??= new Map()) as Map<number, number>; for (const u of w.list) { const g = u.stag; if (!g || old.get(u.id) === g.t) continue; old.set(u.id, g.t); if (w.time - g.t > 0.6 || !seenBy(w, u, a.team)) continue; const o = { x: u.x, y: u.y + 1, z: u.z, ref: 40 }; if (g.k === 'tyre') a.play('x_stag_pop', 0.7, o); else if (g.k === 'stall') a.play('x_stag_cough', 0.6, o); else if (g.k === 'slew') a.play('metal_hit', 0.45, { ...o, rate: 0.5 }); } } },
  hud: {
    // the game shows a tag only over a selected unit. Nothing floats over the others.
    draw(h) { watch(h); },
    tag: tag('stagger', ACT, (w, u) => (flat(w, u) ? `Tyre gone, ${left(w, u)} s` : '')),
    tip: (w, u) => ((u.shaken ?? 0) > w.time ? `Shaken by a low pass: slower and less accurate fire for ${Math.ceil(u.shaken! - w.time)} s` : ''),
  },
  probe: (w, s) => ({ minutes: Math.round(w.time / 60), ...s.n, ours: s.side[0], theirs: s.side[1] }),
};
