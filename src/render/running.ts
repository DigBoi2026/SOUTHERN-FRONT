// Running gear that really runs: track links that go round the wheels, road wheels that turn, steer and ride over bumps while the hull rocks above them,
// fans that spin, and the loose parts (skirts, bins, mirrors, wheels, fan ducts) that a vehicle can lose. All of a vehicle's moving gear is one mesh, posed
// in the vertex shader, so it costs one draw call however many wheels there are. Drawing only: nothing here is seen by the rules.
import * as THREE from 'three';
import { Geo, MAT, type Model } from './kit';
import { vehicleMat } from './shaders';

type P2 = [z: number, y: number];
/** A set of wheels on one axle line: between x0 and x1 out from the middle, radius r, centres at height y. */
interface Wheels { x: [number, number]; r: number; y: number; z: number[]; /** axles that steer */ steer?: number[]; /** on a sprung arm, so it follows the ground */ road?: boolean }
/** A piece that can come off. Box in hull space. With `both` it is one piece on each side, given for +X; `one` keeps only that side. */
interface Loose { b: [number, number, number, number, number, number]; both?: boolean; one?: 1 | -1 }
interface Spec { wheels?: Wheels[]; loop?: P2[]; track?: { x: number; w: number }; fans?: { x: number; y: number; z: number; r: number; /** a pusher: turns about Z */ aft?: boolean }[]; blade?: number; loose?: Loose[]; /** wheels that may be thrown when it blows up: side, z */ thrown?: [1 | -1, number][]; drop?: Loose['b'][] }

const ring = (z: number, y: number, r: number): P2[] => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [z + Math.cos(a) * r, y + Math.sin(a) * r]; });
const B = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Loose['b'] => [x0, x1, y0, y1, z0, z1];
const pair = (...b: Loose['b']): Loose => ({ b, both: true }), solo = (...b: Loose['b']): Loose => ({ b });
const M1Z = Array.from({ length: 7 }, (_, i) => 2.22 - i * 0.7625), SKIRT = [3.5, 2.62, 1.7, 0.78, -0.14, -1.06, -1.98, -2.68], HSK = [-3.9, -2.62, -1.34, -0.06, 1.22, 2.5, 3.5];
const abrams: Spec = {
  track: { x: 1.4225, w: 0.635 }, loop: [...ring(M1Z[0], 0.3925, 0.3925), ...ring(M1Z[6], 0.3925, 0.3925), ...ring(3.12, 0.715, 0.385), ...ring(-3.13, 0.7, 0.385)],
  wheels: [{ x: [1.14, 1.74], r: 0.3175, y: 0.3925, z: M1Z, road: true }, { x: [1.14, 1.74], r: 0.31, y: 0.715, z: [3.12] }, { x: [1.14, 1.76], r: 0.355, y: 0.7, z: [-3.13] }],
  loose: [...[1, 3, 4, 6].map(i => pair(1.74, 1.87, 0.6, 1.47, SKIRT[i + 1] - 0.02, SKIRT[i] + 0.12)), pair(1.05, 1.8, 0.75, 1.2, 3.6, 3.8), pair(1.05, 1.8, 0.75, 1.2, -3.95, -3.8)], drop: [B(1.74, 1.77, 0.6, 1.4, -2.7, 1.8)],
};
const HLOOP: P2[] = (() => { const b = -4, f = 3.72, t = 1.24; return [[b + t * 0.45, 0], [f - t * 0.45, 0], [f - 0.05, t * 0.52], [f - 0.18, t * 0.88], [f - 0.5, t], [b + 0.5, t], [b + 0.18, t * 0.88], [b + 0.05, t * 0.52]] as P2[]; })();
const SPEC: Record<string, Spec> = {
  abrams, m1a1: { ...abrams, loose: [] },
  hercules: {
    track: { x: 1.47, w: 0.71 }, loop: HLOOP, wheels: [{ x: [1.106, 1.85], r: 0.33, y: 0.41, z: Array.from({ length: 6 }, (_, i) => -3.342 + (i * 6.404) / 5), road: true }, { x: [1.106, 1.85], r: 0.281, y: 0.744, z: [3.3, -3.58] }],
    loose: [...[0, 2, 3, 5].map(i => pair(1.815, 1.94, 0.85, 1.43, HSK[i], HSK[i + 1])), solo(1.15, 1.7, 2.1, 2.55, -1.65, -0.92), solo(-1.65, -1.2, 2.1, 2.62, -2.9, -2.24), solo(0.35, 1.1, 1.7, 2.05, -3.6, -2.85)],
  },
  boxer: {
    wheels: [{ x: [1.0, 1.56], r: 0.66, y: 0.66, z: [2.6, 1.15, -0.65, -2.1], steer: [2.6, 1.15], road: true }], thrown: [[1, 2.6], [-1, -2.1]],
    loose: [pair(1.25, 1.6, 1.86, 2.42, -2.82, -1.74), pair(1.25, 1.6, 1.86, 2.42, -0.66, 0.4), pair(1.2, 1.76, 1.85, 2.42, 2.2, 2.42), pair(0.8, 1.44, 1.27, 1.83, -4.16, -3.88), solo(-0.9, 0.9, 2.39, 2.72, -3.8, -3.45)],
  },
  ute: {
    wheels: [{ x: [0.6, 1.02], r: 0.41, y: 0.41, z: [1.62, -1.5], steer: [1.62], road: true }], thrown: [[1, 1.62], [-1, -1.5]],
    loose: [solo(-0.92, 0.92, 0.74, 1.32, -2.7, -2.57), solo(-0.98, 0.98, 0.5, 1.4, 2.46, 2.8), solo(-0.72, 0.72, 1.87, 2.1, -0.75, 0.36), solo(-1.02, -0.64, 0.95, 2.1, 0.25, 1.45), pair(0.8, 1.2, 1.1, 1.6, 0.64, 0.97), solo(-0.75, -0.05, 0.8, 1.42, -1.28, -0.98)],
  },
  ute_e: { wheels: [{ x: [0.68, 1.08], r: 0.44, y: 0.44, z: [1.62, 0, -1.62], road: true }], thrown: [[-1, 1.62], [1, 0]], loose: [pair(0.6, 0.86, 1.15, 2.5, -2.12, -1.94), pair(0.5, 0.98, 1.14, 1.42, 0.55, 1.2), solo(-0.62, 0.62, 1.15, 1.32, -2.3, -1.5)] },
  nasams: {
    wheels: [{ x: [0.78, 1.24], r: 0.51, y: 0.51, z: [1.9, -1.72], steer: [1.9], road: true }], thrown: [[-1, 1.9], [1, -1.72]],
    loose: [pair(1.06, 1.46, 1.5, 1.95, 0.94, 1.1), pair(0.7, 1.2, 1.18, 1.52, -2.06, -1.2), pair(0.6, 0.93, 0.45, 1.26, -2.98, -2.7), pair(0.45, 0.98, 2.13, 2.52, 0.2, 0.62), solo(-0.66, 0.66, 1.3, 1.62, 1.25, 2.46)],
  },
  swarm: {
    wheels: [{ x: [0.84, 1.33], r: 0.62, y: 0.62, z: [-3.7, -2.3, 1.95, 3.35], steer: [1.95, 3.35], road: true }], thrown: [[1, 3.35], [-1, -2.3]],
    loose: [pair(0.65, 1.25, 0.55, 1.16, -1.2, 1.2), pair(0.01, 1.2, 1.3, 3.65, -4.92, -4.69), pair(1.2, 1.7, 2.2, 2.62, 4.2, 4.5), solo(-1.3, 1.3, 0.75, 1.2, 4.5, 4.9)],
  },
  abrams_e: {
    loose: [...[1, 2, 3].map(i => pair(1.6, 2.08, 0.66, 1.46, 3.3 - 0.98 * (i + 1) - 0.01, 3.3 - 0.98 * i + 0.01))],
  },
  m1a1_e: { fans: [2.55, -2.95].map(z => ({ x: 2.4664, y: 0.98, z, r: 0.72 })), blade: 0x777b7f },
  hawkei_e: { fans: [{ x: 1.5941, y: 0.82, z: 1.68, r: 0.43 }, { x: 1.6724, y: 0.82, z: -1.66, r: 0.52 }], blade: 0x777b7f },
  bushmaster_e: { fans: [1.95, -2.1].map(z => ({ x: 2.24, y: 0.8, z, r: 0.5 })), blade: 0x777b7f },
  huntsman_e: { fans: [2.1, -2.35].map(z => ({ x: 2.76, y: 0.84, z, r: 0.6 })), blade: 0x777b7f },
  as10_e: { fans: [2.95, -0.15, -3.2].map(z => ({ x: 2.2, y: 0.82, z, r: 0.6 })), blade: 0x777b7f },
  aegis_e: { fans: [-2.5, 2.3].map(z => ({ x: 2.56, y: 0.88, z, r: 0.56 })), blade: 0x777b7f },
  m113_e: { fans: [{ x: 1.8, y: 1.13, z: 1.62, r: 0.43 }, { x: 1.17, y: 1.72, z: -3.4, r: 0.53, aft: true }], blade: 0x777b7f },
  utegun_e: { fans: [1.55, -1.55].map(z => ({ x: 1.2, y: 0.96, z, r: 0.52 })), blade: 0x777b7f },
  uteaa_e: { fans: [{ x: 1.49, y: 0.98, z: -0.2, r: 0.7 }, { x: 1.08, y: 1.0, z: -2.5, r: 0.32, aft: true }], blade: 0x777b7f },
  boxer_e: {
    fans: [2.0, -2.02].flatMap(z => [-0.47, 0.47].map(s => ({ x: 1.71, y: 1.0, z: z + s, r: 0.27 }))), blade: 0x6d7175,
    loose: [pair(1.965, 2.1, 0.6, 1.0, 2.08, 2.82), pair(1.965, 2.1, 0.6, 1.0, -2.82, -2.06), pair(0.9, 1.16, 1.3, 1.75, -4.03, -3.7), pair(1.13, 1.49, 1.32, 1.74, -3.15, -1.85), pair(1.15, 1.66, 1.6, 2.2, 1.95, 2.3)],
  },
  nasams_e: { fans: [{ x: 1.6056, y: 0.56, z: 1.7, r: 0.52 }, { x: 1.668, y: 0.56, z: -1.72, r: 0.6 }], blade: 0x777b7f, loose: [pair(1.1, 1.5, 1.3, 1.7, 0.9, 1.1), pair(1.2, 1.32, 0.73, 1.26, -0.46, 0.68), pair(0.98, 1.2, 1.18, 1.46, 0.9, 1.66)] },
  hercules_e: {
    fans: [3.02, -3.05].map(z => ({ x: 2.27, y: 1.74, z, r: 0.72 })), blade: 0x777b7f,
    loose: [...[0, 1, 2].map(i => pair(1.77, 1.89, 0.74, 1.35, -1.99 + i * 1.33, -0.66 + i * 1.33)), { b: B(1.42, 3.2, 1.46, 2.05, 2.15, 3.9), one: -1 }, { b: B(1.42, 3.2, 1.46, 2.05, -3.95, -2.15), one: 1 }],
  },
};

/** One loose piece, cut out of the model: its own shape about its middle, where that sits on the hull, and which way it is thin. */
export interface Piece { id: number; at: THREE.Vector3; geo: THREE.BufferGeometry; thin: 0 | 1 | 2; half: number; wheel: boolean }
interface Gear { run: number[]; go: number[]; next: number[]; near?: THREE.BufferGeometry; pieces: Piece[]; pitch: number; tracked: boolean; fans: boolean; /** where dirt is thrown from: x, z */ back: [number, number]; base: number }
const gears = new Map<string, Gear>();
export const gearOf = (key: string): Gear | undefined => gears.get(key);

/** Convex outline, anticlockwise with z to the right, so that it starts along the ground towards the front. */
function hull(p: P2[]): P2[] {
  const s = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (l: P2[]) => { const h: P2[] = []; for (const q of l) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], q) <= 1e-6) h.pop(); h.push(q); } h.pop(); return h; }; return [...half(s), ...half([...s].reverse())];
}
/** Evenly spaced places round the loop in the direction the links travel when driving forward: back along the ground, up over the sprocket, forward along the top. */
function slots(loop: P2[]): { at: [y: number, z: number, a: number][]; pitch: number } {
  const L = hull(loop).reverse(), n = L.length, len = L.map((p, i) => Math.hypot(L[(i + 1) % n][0] - p[0], L[(i + 1) % n][1] - p[1])), all = len.reduce((a, b) => a + b, 0), N = Math.round(all / 0.19), pitch = all / N;
  const pos = (s: number): P2 => { s = ((s % all) + all) % all; for (let i = 0; i < n; i++) { if (s <= len[i]) { const k = s / len[i], a = L[i], b = L[(i + 1) % n]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; } s -= len[i]; } return L[0]; };
  return { pitch, at: Array.from({ length: N }, (_, i) => { const a = pos((i - 0.5) * pitch), b = pos((i + 0.5) * pitch); return [(a[1] + b[1]) / 2, (a[0] + b[0]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0])]; }) };
}
/** One link lying flat: outward is up, the way it travels is +Z. Shoe, two worn rubber pads, pin ends and the guide horn that runs between the wheels. */
function link(w: number, p: number): Geo {
  const g = new Geo(); g.mat(MAT.METAL, 0x3d3931).box(0, -0.05, 0, w, 0.036, p * 0.8); g.mat(MAT.METAL, 0x6a6459).box(0, -0.03, p * 0.43, w * 0.97, 0.034, p * 0.2);
  g.mat(MAT.RUBBER, 0x211f1c).box(-w * 0.245, -0.016, -p * 0.04, w * 0.42, 0.034, p * 0.56).box(w * 0.245, -0.016, -p * 0.04, w * 0.42, 0.034, p * 0.56);
  g.mat(MAT.METAL, 0x57524a).box(0, -0.115, 0, 0.05, 0.1, p * 0.42, { taper: [1, 1.5] }); return g;
}

/** Moves the wheels, tracks, fan blades and loose parts of a model out of its hull into a part called `run`. Call once the model is complete. */
export function outfit(key: string, m: Model): void {
  const S = SPEC[key]; if (!S) return; const h = m.parts.find(p => p.name === 'hull'); if (!h) return; const g = h.geo, out = new Geo(), keep = new Geo(), n = g.mats.length / 3, col = new THREE.Color(S.blade ?? 0), run: number[] = [], go: number[] = [], next: number[] = [];
  const L: { b: Loose['b']; side: 0 | 1 | -1; id: number }[] = []; let id = 1; for (const q of S.loose ?? []) if (q.both) L.push({ b: q.b, side: 1, id: id++ }, { b: q.b, side: -1, id: id++ }); else L.push({ b: q.b, side: q.one ?? 0, id: id++ });
  const T = (S.thrown ?? []).map(([side, z]) => ({ side, z, id: id++ })), wheelIds = new Set(T.map(t => t.id)), list = new Map<number, number[]>();
  const copy = (d: Geo, t: number) => { for (let k = t * 9; k < t * 9 + 9; k++) { d.pos.push(g.pos[k]); d.nor.push(g.nor[k]); d.col.push(g.col[k]); } for (let k = t * 6; k < t * 6 + 6; k++) d.uvs.push(g.uvs[k]); for (let k = t * 3; k < t * 3 + 3; k++) d.mats.push(g.mats[k]); };
  const inside = (t: number, b: number[], side: number) => { for (let k = t * 9; k < t * 9 + 9; k += 3) { const x = side ? g.pos[k] * side : g.pos[k]; if (x < b[0] || x > b[1] || g.pos[k + 1] < b[2] || g.pos[k + 1] > b[3] || g.pos[k + 2] < b[4] || g.pos[k + 2] > b[5]) return false; } return true; };
  const round = (t: number, u: number, v: number, cu: number, cv: number, r: number) => { for (let k = t * 9; k < t * 9 + 9; k += 3) if (Math.hypot(g.pos[k + u] - cu, g.pos[k + v] - cv) > r) return false; return true; };
  tri: for (let t = 0; t < n; t++) {
    const mt = g.mats[t * 3], side = g.pos[t * 9] + g.pos[t * 9 + 3] + g.pos[t * 9 + 6] > 0 ? 1 : -1, put = (a: number[], b: number[], c: number[]) => { copy(out, t); for (let i = 0; i < 3; i++) { run.push(...a); go.push(...b); next.push(...c); } if (b[3]) { const q = list.get(b[3]); if (q) q.push(t); else list.set(b[3], [t]); } };
    for (const b of S.drop ?? []) if (inside(t, b, side)) continue tri;
    if (S.track && mt === MAT.TRACK) { put([0, 0, 0, 0], [0, side, 0, 0], [0, 0, 0, 0]); continue; }
    for (const w of S.wheels ?? []) for (const z of w.z) if (round(t, 2, 1, z, w.y, w.r * 1.045) && inside(t, [w.x[0], w.x[1], -1, 9, -99, 99], side)) { put([((w.x[0] + w.x[1]) / 2) * side, w.y, z, w.r], [1, side, w.steer?.includes(z) ? 1 : 0, T.find(q => q.side === side && q.z === z)?.id ?? 0], [w.road ? 1 : 0, 0, 0, 0]); continue tri; }
    let lost = 0; for (const q of L) if (inside(t, q.b, q.side)) { lost = q.id; break; }
    if (S.fans && mt === MAT.METAL && Math.abs(g.col[t * 9] - col.r) + Math.abs(g.col[t * 9 + 1] - col.g) + Math.abs(g.col[t * 9 + 2] - col.b) < 0.003) for (const f of S.fans) if (f.aft ? Math.abs(g.pos[t * 9 + 2] - f.z) < 0.4 && round(t, 0, 1, f.x * side, f.y, f.r) : round(t, 0, 2, f.x * side, f.z, f.r)) { put([f.x * side, f.y, f.z, side * (f.z > 0 ? 1 : -1)], [3, side, f.aft ? 1 : 0, lost], [0, 0, 0, 0]); continue tri; }
    if (lost) put([0, 0, 0, 0], [0, side, 0, lost], [0, 0, 0, 0]); else copy(keep, t);
  }
  if (!out.mats.length) return; h.geo = keep; m.parts.push({ name: 'run', geo: out, pivot: [0, 0, 0], parent: 'hull' });
  const pieces: Piece[] = [...list].map(([i, ts]) => {
    const d = new Geo(); for (const t of ts) copy(d, t); const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; d.pos.forEach((v, k) => { lo[k % 3] = Math.min(lo[k % 3], v); hi[k % 3] = Math.max(hi[k % 3], v); }); const at = lo.map((v, k) => (v + hi[k]) / 2), ext = lo.map((v, k) => (hi[k] - v) / 2), thin = ext.indexOf(Math.min(...ext)) as 0 | 1 | 2;
    d.pos = d.pos.map((v, k) => v - at[k % 3]); return { id: i, at: new THREE.Vector3(...at), geo: d.toBuffer(), thin, half: ext[thin], wheel: wheelIds.has(i) };
  });
  const zs = (S.wheels ?? []).flatMap(w => w.z), G: Gear = { run, go, next, pieces, pitch: 0.19, tracked: !!S.track, fans: !!S.fans, back: [S.track?.x ?? (S.wheels ? (S.wheels[0].x[0] + S.wheels[0].x[1]) / 2 : 1.2), zs.length ? Math.min(...zs) : 0], base: zs.length ? Math.max(...zs) - Math.min(...zs) : 4 };
  if (S.track && S.loop) { // the near shape: the plain band replaced by real links
    const q = new Geo(), r2: number[] = [], g2: number[] = [], n2: number[] = [], { at, pitch } = slots(S.loop), one = link(S.track.w, pitch), zr = S.wheels![0].z, z0 = Math.min(...zr) - 0.1, z1 = Math.max(...zr) + 0.1; G.pitch = pitch;
    for (let t = 0; t < out.mats.length / 3; t++) if (out.mats[t * 3] !== MAT.TRACK) { q.pos.push(...out.pos.slice(t * 9, t * 9 + 9)); q.nor.push(...out.nor.slice(t * 9, t * 9 + 9)); q.col.push(...out.col.slice(t * 9, t * 9 + 9)); q.uvs.push(...out.uvs.slice(t * 6, t * 6 + 6)); q.mats.push(...out.mats.slice(t * 3, t * 3 + 3)); r2.push(...run.slice(t * 12, t * 12 + 12)); g2.push(...go.slice(t * 12, t * 12 + 12)); n2.push(...next.slice(t * 12, t * 12 + 12)); }
    for (const s of [1, -1]) at.forEach((a, i) => { const b = at[(i + 1) % at.length], da = Math.atan2(Math.sin(b[2] - a[2]), Math.cos(b[2] - a[2])), low = a[0] < 0.12 && a[1] > z0 && a[1] < z1 ? 1 : 0; for (let k = 0; k < one.pos.length; k += 3) { q.pos.push(one.pos[k] + S.track!.x * s, one.pos[k + 1], one.pos[k + 2]); r2.push(a[0], a[1], a[2], low); g2.push(2, s, 0, 0); n2.push(b[0], b[1], da, pitch); } q.nor.push(...one.nor); q.uvs.push(...one.uvs); q.col.push(...one.col); q.mats.push(...one.mats); });
    G.near = dress(q.toBuffer(), r2, g2, n2); const c = h.geo.toBuffer(); G.near.boundingSphere = c.boundingSphere; G.near.boundingBox = c.boundingBox;
  }
  gears.set(key, G);
}
const dress = (b: THREE.BufferGeometry, run: number[], go: number[], next: number[]) => { b.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 4)); b.setAttribute('aGo', new THREE.Float32BufferAttribute(go, 4)); b.setAttribute('aNext', new THREE.Float32BufferAttribute(next, 4)); return b; };

const HEAD = `attribute vec4 aRun,aGo,aNext; uniform vec4 uRoll,uRock,uOff; uniform float uFan; uniform int uLost;
float rn_bump(float s){ return sin(s*2.1)*0.5+sin(s*4.7+1.3)*0.3+sin(s*9.1)*0.2; }
float rn_sus(float x,float z){ return clamp(z*uRock.x-x*uRock.y-uRock.z+uRoll.w*rn_bump(z+uRock.w+x*3.0),-0.1,0.14); }
void rn_pose(inout vec3 p,inout vec3 n){ int id=int(aGo.w+0.5); if(id>0&&((uLost>>id)&1)==1){ p=vec3(0.0,0.6,0.0); return; }
 float s=aGo.y>0.0?uRoll.x:uRoll.y; bool mine=uOff.x>0.5&&aGo.y*uOff.y>0.0;
 if(aGo.x<0.5){ if(mine&&uOff.x<1.5&&mat>6.5&&mat<7.5) p=vec3(0.0,0.6,0.0); return; }
 if(aGo.x<1.5){ if(mine&&uOff.x>1.5&&abs(aRun.z-uOff.z)<0.45&&mat>0.5&&mat<1.5){ p=vec3(0.0,0.6,0.0); return; }
  float a=s/aRun.w,c=cos(a),d=sin(a); vec3 q=p-aRun.xyz; q=vec3(q.x,q.y*c-q.z*d,q.y*d+q.z*c); n=vec3(n.x,n.y*c-n.z*d,n.y*d+n.z*c);
  if(aGo.z>0.5){ c=cos(uRoll.z); d=sin(uRoll.z); q=vec3(q.x*c+q.z*d,q.y,q.z*c-q.x*d); n=vec3(n.x*c+n.z*d,n.y,n.z*c-n.x*d); }
  p=aRun.xyz+q; if(aNext.x>0.5) p.y+=rn_sus(aRun.x,aRun.z); return; }
 if(aGo.x<2.5){ if(mine&&uOff.x<1.5){ p=vec3(0.0,0.6,0.0); return; } float f=fract(s/aNext.w),a=aRun.z+aNext.z*f,c=cos(a),d=sin(a); vec2 o=mix(aRun.xy,aNext.xy,f);
  p=vec3(p.x,o.x+p.z*d+p.y*c,o.y+p.z*c-p.y*d); n=vec3(n.x,n.z*d+n.y*c,n.z*c-n.y*d); if(aRun.w>0.5) p.y+=rn_sus(aGo.y*1.4,o.y); return; }
 float a=uFan*aRun.w,c=cos(a),d=sin(a); vec3 q=p-aRun.xyz; if(aGo.z>0.5){ p=aRun.xyz+vec3(q.x*c-q.y*d,q.x*d+q.y*c,q.z); n=vec3(n.x*c-n.y*d,n.x*d+n.y*c,n.z); return; } p=aRun.xyz+vec3(q.x*c+q.z*d,q.y,q.z*c-q.x*d); n=vec3(n.x*c+n.z*d,n.y,n.z*c-n.x*d); }
void main(){`;
let mat: THREE.ShaderMaterial | undefined;
/** The vehicle paint with moving gear in the vertex stage. */
function gearMat(): THREE.ShaderMaterial {
  if (mat) return mat; const m = vehicleMat(); let s = m.vertexShader; const swap = (a: string, b: string) => { if (!s.includes(a)) console.error('running gear: the vehicle shader has changed, no "' + a + '"'); s = s.replace(a, b); };
  swap('void main(){', HEAD); swap('vec4 w=m*vec4(p,1.0);', 'vec3 rn=normal; rn_pose(p,rn); if(mat<6.5) vObj.w=0.0; vec4 w=m*vec4(p,1.0);'); swap('mat3(m)*normal', 'mat3(m)*rn'); m.vertexShader = s;
  Object.assign(m.uniforms, { uRoll: { value: new THREE.Vector4() }, uRock: { value: new THREE.Vector4() }, uOff: { value: new THREE.Vector4() }, uFan: { value: 0 }, uLost: { value: 0 } }); return (mat = m);
}
/** How one vehicle's gear stands. roll: metres rolled on the +X and -X sides, steering angle, bump height. rock: pitch, roll and lift of the hull on its springs, metres driven. off: 1 thrown track or 2 blown tyre, side, z. */
export interface Gait { roll: THREE.Vector4; rock: THREE.Vector4; off: THREE.Vector4; fan: number; lost: number; far: THREE.BufferGeometry; near?: THREE.BufferGeometry }
/** The mesh for a part called `run`. */
export function runMesh(key: string, geo: THREE.BufferGeometry, ob: THREE.Vector4): THREE.Mesh {
  const G = gears.get(key)!, m = gearMat(); if (!geo.attributes.aRun) dress(geo, G.run, G.go, G.next); const o = new THREE.Mesh(geo, m), R: Gait = { roll: new THREE.Vector4(), rock: new THREE.Vector4(), off: new THREE.Vector4(), fan: Math.random() * 6, lost: 0, far: geo, near: G.near }; o.userData.gait = R;
  o.onBeforeRender = () => { const u = m.uniforms; u.uObj.value = ob; u.uRoll.value = R.roll; u.uRock.value = R.rock; u.uOff.value = R.off; u.uFan.value = R.fan; u.uLost.value = R.lost; m.uniformsNeedUpdate = true; }; return o;
}
/** What is left of a model for a wreck: without the crew, the add-ons a unit earns by level, and everything that flies off when it goes up. */
export function husk(parts: Record<string, THREE.Object3D>): void {
  for (const k of ['kit', 'up1', 'up2', 'up3', 'gunner', 'gunlegs', 'lid']) parts[k]?.removeFromParent(); for (const k in parts) if (k.startsWith('mv_')) parts[k].removeFromParent(); const r = parts.run as THREE.Mesh | undefined, a = r?.geometry.attributes; if (!r || !a?.aGo) return;
  const ix: number[] = []; for (let i = 0; i < a.position.count; i += 3) if (a.aGo.getW(i) < 0.5) ix.push(i, i + 1, i + 2); const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv', 'color', 'mat']) { const s = a[k] as THREE.BufferAttribute, n = s.itemSize, o = new Float32Array(ix.length * n); ix.forEach((v, j) => { for (let q = 0; q < n; q++) o[j * n + q] = s.array[v * n + q]; }); g.setAttribute(k, new THREE.BufferAttribute(o, n)); } r.geometry = g;
}
