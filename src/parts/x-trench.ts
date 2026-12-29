// What a trench looks like: a kinked slot three men deep in spoil, boards along the front wall, sandbags on the lip. On a road or a yard there is no digging, so it is bags only.
// The rules live in sim/trench.ts and the men are stood in it by render/drill.ts; nothing here changes a fight.
import { Geo, MAT } from '../render/kit';
import type { Emitter } from '../render/fxtypes';
import type { Batch } from '../render/extview';
import type { Ext } from '../sim/ext';
import { SIZE, clamp } from '../sim/core';
import { TRENCH, trenchOf, type Trench } from '../sim/trench';
import type { World } from '../sim/world';
import { GOOD, JOB, tag } from './x-tags';
import { SFX_KIT } from './a-sfx';

type V = [number, number, number];
const HALF = 5.1, rnd = (i: number) => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
/** The line it follows: two shallow kinks, so that one burst cannot rake the whole length. */
const kink = (x: number) => 0.34 * Math.sin((x / HALF) * 2.9);
function bags(g: Geo, z0: number, y0: number, rows: number, from: number, to: number) {
  for (let r = 0; r < rows; r++) for (let i = 0, x = from + (r % 2) * 0.34; x < to; i++, x += 0.7) { const k = i * 7 + r * 31 + z0 * 13; g.mat(MAT.FLAT, [0x9c8b68, 0x8f8062, 0xa5946f, 0x86785a][(rnd(k) * 4) | 0]).push(x, y0 + r * 0.2, kink(x) + z0 + (rnd(k + 1) - 0.5) * 0.08 - r * 0.04, 0, (rnd(k + 2) - 0.5) * 0.18, (rnd(k + 3) - 0.5) * 0.07).sphere(0, 0.1, 0, 0.38, 0.13, 0.23, 6, 4).pop(); }
}
/** +Z is the way it faces. y = 0 is the ground it was dug in. */
export function trench(soft: boolean): Geo {
  const g = new Geo(); if (!soft) { bags(g, 0.72, 0, 4, -4.6, 4.6); for (const e of [-1, 1]) for (let r = 0; r < 3; r++) for (let j = 0; j < 3; j++) g.mat(MAT.FLAT, 0x94855f).push(e * 4.75, r * 0.2, kink(e * 4.75) + 0.3 - j * 0.62, 0, Math.PI / 2, 0).sphere(0, 0.1, 0, 0.38, 0.13, 0.23, 6, 4).pop(); return g; }
  const soil = [0x5a4934, 0x64523a, 0x51412d, 0x6b5840], N = 26, X = (i: number) => (i / N) * 2 * HALF - HALF;
  // cross-section, back to front: spoil heap, lip, dark floor, front wall, parapet, long outer slope
  const rib = (i: number): V[] => { const x = X(i), z = kink(x), end = Math.min(1, (HALF - Math.abs(x)) / 0.9 + 0.12), a = rnd(i), b = rnd(i + 50); return [[x, -0.3, z - 2.3 - a * 0.5], [x, (0.42 + a * 0.18) * end, z - 1.3 - b * 0.15], [x, 0.3 * end, z - 0.72], [x, 0.04, z - 0.56], [x, 0.04, z + 0.52], [x, (0.62 + b * 0.1) * end, z + 0.62], [x, (0.66 + a * 0.14) * end, z + 1.35 + b * 0.2], [x, -0.35, z + 2.9 + a * 0.7]]; };
  // shared normals along the bank, so it reads as heaped earth and not as folded card
  const nrm = (i: number, k: number): V => { const a = rib(Math.max(0, i - 1))[k], b = rib(Math.min(N, i + 1))[k], c = rib(i)[Math.max(0, k - 1)], d = rib(i)[Math.min(7, k + 1)], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], n: V = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
  for (let i = 0; i < N; i++) { const p = rib(i), q = rib(i + 1); for (let k = 0; k < 7; k++) { g.mat(MAT.FLAT, k === 3 ? 0x1d1610 : k === 2 || k === 4 ? 0x3a2c1d : soil[(rnd(i * 9 + k) * 4) | 0]); if (k >= 2 && k <= 4) g.quad(p[k], p[k + 1], q[k + 1], q[k]); else g.tri(p[k], p[k + 1], q[k + 1], nrm(i, k), nrm(i, k + 1), nrm(i + 1, k + 1)).tri(p[k], q[k + 1], q[k], nrm(i, k), nrm(i + 1, k + 1), nrm(i + 1, k)); } }
  for (let i = 0; i < 9; i++) { const x = -4.3 + i * 1.07; g.mat(MAT.FLAT, i % 2 ? 0x74603f : 0x665436).push(x, 0.34, kink(x) + 0.52, 0.08, -0.12 * Math.cos((x / HALF) * 2.9), 0).box(0, 0, 0, 1.02, 0.52, 0.05).pop(); }
  bags(g, 0.92, 0.64, 2, -4.3, 4.2); for (let i = 0; i < 30; i++) { const d = 0.09 + rnd(i + 70) * 0.1; g.mat(MAT.FLAT, soil[i % 4]).sphere((rnd(i + 80) - 0.5) * 10, i % 3 ? 0.03 : 0.3, (i % 2 ? 2.5 : -2.2) + (rnd(i + 90) - 0.5) * 1.6, d, d * 0.7, d, 5, 3); };
  return g;
}
export const budget = 5200;
export const models = { x_trench: () => ({ parts: [{ name: 'hull', geo: trench(true) }] }), x_trench_bags: () => ({ parts: [{ name: 'hull', geo: trench(false) }] }) };
export const fx: Record<string, Emitter[]> = {
  /** spades going hard */
  x_trench_dig: [
    { sprite: 'debris', n: 7, life: [0.5, 0.9], size: [0.07, 0.06], speed: [2.4, 5], dir: 'up', spread: 0.6, grav: 9.8, spin: 6, height: 0.2, color: [[0, 0x5e4a33, 1], [0.85, 0x5e4a33, 1], [1, 0x5e4a33, 0]] },
    { sprite: 'dust', n: 2, life: [0.8, 1.6], size: [0.4, 1.5], speed: [0.6, 1.6], dir: 'up', spread: 0.7, drag: 2, wind: 0.5, grav: 0.1, color: [[0, 0x9a8467, 0.32], [1, 0x9a8467, 0]] },
  ],
};
const { Take, dec, ad, flat, glide, LP, BP, HP } = SFX_KIT;
export const sounds = {
  /** two and a half seconds of men digging for their lives: blades biting, soil thrown, nothing else */
  x_trench_dig: (sr: number, r: () => number) => {
    const k = new Take(sr, r, 2.7); for (let t = 0.03; t < 2.35; t += k.u(0.13, 0.24)) { const g = k.u(0.6, 1); k.noise(t, 0.09, BP, 0.9, glide(k.u(1300, 2100), 500, 0.02), dec(0.018, g)).noise(t, 0.14, LP, 0.8, flat(k.u(150, 230)), dec(0.035, g * 1.5)); const th = t + k.u(0.1, 0.17); k.noise(th, 0.22, BP, 0.7, glide(1500, 700, 0.08), ad(0.03, 0.05, g * 0.5)).grit(th + 0.05, 0.25, () => 90, () => g * 0.18, 200, 900, 0.003, 0.012).noise(th, 0.1, HP, 0.7, flat(3000), ad(0.02, 0.03, g * 0.06)); }
    return k.space(0.06, 0.25, 1500, 0.7).out(1.4, 0.2, 40);
  },
};
interface Seat { y: number; rx: number; rz: number }
/** Sit it on the slope it was dug in. */
function sit(w: World, t: Trench): Seat { const s = Math.sin(t.rot), c = Math.cos(t.rot), g = (a: number, b: number) => w.ground(clamp(a, 0, SIZE), clamp(b, 0, SIZE)), R = 3; return { y: g(t.x, t.z), rx: -Math.atan((g(t.x + s * 2, t.z + c * 2) - g(t.x - s * 2, t.z - c * 2)) / 4), rz: Math.atan((g(t.x + c * R, t.z - s * R) - g(t.x - c * R, t.z + s * R)) / (2 * R)) }; }

export const ext: Ext<{ dug: number; used: number }> = {
  id: 'trench', name: 'Trenches', blurb: 'Chocos dig a trench in two and a half seconds. It stays, and any squad can fight from it.',
  state: () => ({ dug: 0, used: 0 }),
  sim: { on(_w, e, s) { if (e.t === 'ability' && e.id === 'entrench') s.dug++; }, second(w, s) { for (const t of w.trenches) if (t.done && t.u >= 0) s.used++; } },
  view: {
    init(v) { v.mem.b = [true, false].map(q => v.batch(trench(q), TRENCH.max, true)); for (const b of v.mem.b as Batch[]) v.root.add(b.mesh); v.mem.known = new Map<number, Seat & { k: number }>(); },
    event(v, _w, e) { if (e.t === 'crater') { for (const q of (v.mem.known as Map<number, Seat & { k: number }>).values()) if (q.k >= 1) q.k = 0.999; } },
    frame(v, w, _s, dt) {
      const K = v.mem.known as Map<number, Seat & { k: number }>, n = [0, 0], live = new Set<number>();
      for (const t of w.trenches) {
        live.add(t.id); const u = w.units.get(t.u), see = v.team < 0 || (u ? v.see(u) : v.seeGround(t.x, t.z)); let q = K.get(t.id); if (!q) { if (!see) continue; K.set(t.id, (q = { ...sit(w, t), k: 0 })); if (t.soft) v.splat(t.x, t.z, 4.5, 0, 0.6); }
        if (see) { const k = clamp((w.time - t.t0) / TRENCH.secs, 0, 1); if (q.k === 0.999) Object.assign(q, sit(w, t)); q.k = k; if (k < 1 && v.every('dig' + t.id, 0.11, dt)) { const a = (Math.random() - 0.5) * 8.5; v.fx('x_trench_dig', t.x + Math.cos(t.rot) * a, q.y + 0.1, t.z - Math.sin(t.rot) * a, 1); } }
        const i = t.soft ? 0 : 1; (v.mem.b[i] as Batch).set(n[i]++, t.x, q.y - 0.95 * (1 - q.k), t.z, t.rot, 1, q.rx, q.rz);
      }
      for (const id of [...K.keys()]) if (!live.has(id)) K.delete(id); v.mem.b[0].commit(n[0]); v.mem.b[1].commit(n[1]);
    },
  },
  sound: { event(a, w, e) { if (e.t === 'ability' && e.id === 'entrench') { const u = w.units.get(e.u); if (u) a.play('x_trench_dig', 0.7, { x: u.x, z: u.z, ref: 60 }); } } },
  hud: {
    tag: tag('trench', t => (t === 'In trench' ? GOOD : JOB), (w, u) => { const t = trenchOf(w, u); return !t ? '' : t.done ? 'In trench' : 'Digging'; }),
    tip(w, u) { const t = trenchOf(w, u); return t?.done ? `In a trench: ${Math.round((u.def.id === 'militia' ? TRENCH.chocos : TRENCH.other) * 100)}% less damage` : ''; },
  },
  probe: (w, s) => ({ trenchesDug: s.dug, secondsManned: s.used, standing: w.trenches.length }),
};
