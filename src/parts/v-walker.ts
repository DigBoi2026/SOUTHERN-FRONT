// Golem: the Meridian Pact's walking tank. Fictional.
// Read at a distance by: a wide hunched slab of a body carried far forward on bird legs, a long twin-rail cannon for a right arm, a stubby spinning laser for a left, and one red eye sunk between the shoulders.
// Joints are where render/stride.ts expects them, and the legs are drawn as they stand at rest.
import { Geo, MAT, type Model } from '../render/kit';
import { LEG, REST } from '../render/stride';

export const budget = 12000;

type V = [number, number, number];
const PACT = 0x6d6f70, PALE = 0x7b7d7c, DEEP = 0x565a5c, STEEL = 0x3a3d42, BRIGHT = 0x8b9095, BLACK = 0x1b1c1f, ORANGE = 0xe0672a, HOSE = 0x232427, ARC = 0x7cc4ff, BURN = 0xff9a4a, EYE = 0xff2a1c;

/** Convex polygon wound to face away from ctr. */
function face(g: Geo, p: V[], ctr: V): void {
  const [a, b, c] = p, n: V = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
  const q = n[0] * (a[0] - ctr[0]) + n[1] * (a[1] - ctr[1]) + n[2] * (a[2] - ctr[2]) < 0 ? [...p].reverse() : p; for (let i = 1; i < q.length - 1; i++) g.tri(q[0], q[i], q[i + 1]);
}
/** Faceted solid through rings of points, all rings the same length. */
function hull(g: Geo, rings: V[][]): void {
  const all = rings.flat(), c = all.reduce<V>((s, p) => [s[0] + p[0] / all.length, s[1] + p[1] / all.length, s[2] + p[2] / all.length], [0, 0, 0]), n = rings[0].length;
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; face(g, [rings[k][i], rings[k][j], rings[k + 1][j]], c); face(g, [rings[k][i], rings[k + 1][j], rings[k + 1][i]], c); }
  face(g, rings[0], c); face(g, rings[rings.length - 1], c);
}
/** Flat ring at height y: half width at the front, middle and back, and where those lie, corners cut. */
const plan = (y: number, zf: number, zb: number, wf: number, wm: number, wb: number, zm = (zf + zb) / 2): V[] => [[wf, y, zf], [wm, y, zm + (zf - zm) * 0.45], [wm, y, zm + (zb - zm) * 0.5], [wb, y, zb], [-wb, y, zb], [-wm, y, zm + (zb - zm) * 0.5], [-wm, y, zm + (zf - zm) * 0.45], [-wf, y, zf]];
/** Round bar from a to b, thinner or thicker at the end if r1 is given. */
function rod(g: Geo, a: V, b: V, r: number, seg = 8, r1 = r, caps = false): void { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(dy / L), Math.atan2(dx, dz)).cyl(0, 0, 0, r, r1, L, 'z', seg, caps).pop(); }
/** Hydraulic ram: fat sleeve at a, bright rod to b, an eye at each end. */
function ram(g: Geo, a: V, b: V, r: number, k = 0.58): void { const m: V = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; g.mat(MAT.METAL, STEEL); rod(g, a, m, r, 7, r, true); g.mat(MAT.METAL, BRIGHT); rod(g, m, b, r * 0.52, 5); g.mat(MAT.METAL, BLACK); for (const p of [a, b]) g.cyl(p[0], p[1], p[2], r * 1.15, r * 1.15, r * 2.3, 'x', 6); g.mat(MAT.FLAT, ORANGE); const q = (t: number): V => [a[0] + (m[0] - a[0]) * t, a[1] + (m[1] - a[1]) * t, a[2] + (m[2] - a[2]) * t]; rod(g, q(0.82), q(0.94), r * 1.1, 7); }
/** Armoured hose through points, bent smoothly. */
function hose(g: Geo, p: V[], r: number, n = 3, seg = 5, c = HOSE): void {
  g.mat(MAT.RUBBER, c); const at = (i: number): V => p[Math.max(0, Math.min(p.length - 1, i))], pt = (i: number, t: number): V => [0, 1, 2].map(k => { const a = at(i - 1)[k], b = at(i)[k], d = at(i + 1)[k], e = at(i + 2)[k]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); }) as V; let q = p[0];
  for (let i = 0; i < p.length - 1; i++) for (let j = 1; j < n; j++) { const s = pt(i, j / (n - 1)); rod(g, q, s, r, seg); q = s; } g.mat(MAT.METAL, STEEL); for (const [a, b] of [[p[0], p[1]], [p[p.length - 1], p[p.length - 2]]]) { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), k = (r * 2.4) / l; rod(g, a, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], r * 1.45, seg); }
}
/** Pact chevron pointing forward, on a surface that faces +X (s 1) or -X (s -1) at x. */
function chevron(g: Geo, x: number, y: number, z: number, h: number, t: number, s: number): void { g.mat(MAT.FLAT, ORANGE); for (const e of [1, -1]) face(g, [[x, y, z + h * 0.8], [x, y, z + h * 0.8 - t], [x, y + e * h, z - t], [x, y + e * h, z]], [x - s, y, z]); }
/** Bolt heads along a line. */
function bolts(g: Geo, a: V, b: V, n: number, axis: 'x' | 'y' | 'z', r = 0.035): void { g.mat(MAT.METAL, BLACK); for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; g.cyl(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, r, r, 0.04, axis, 4); } }

function pelvis(): Geo {
  const g = new Geo(), y = LEG.hip[1];
  g.mat(MAT.PAINT, DEEP); hull(g, [plan(y - 0.52, 0.42, -0.5, 0.3, 0.48, 0.34), plan(y - 0.12, 0.72, -0.78, 0.5, 0.78, 0.56), plan(y + 0.34, 0.7, -0.74, 0.56, 0.8, 0.6)]);
  g.mat(MAT.PAINT, PALE); hull(g, [[[-0.34, y + 0.3, 0.72], [0.34, y + 0.3, 0.72], [0.34, y + 0.3, 0.86], [-0.34, y + 0.3, 0.86]], [[-0.4, y - 0.1, 0.72], [0.4, y - 0.1, 0.72], [0.36, y - 0.1, 0.98], [-0.36, y - 0.1, 0.98]], [[-0.18, y - 0.82, 0.42], [0.18, y - 0.82, 0.42], [0.16, y - 0.82, 0.6], [-0.16, y - 0.82, 0.6]]]);
  g.mat(MAT.FLAT, ORANGE).box(0, y + 0.1, 0.935, 0.5, 0.07, 0.03, { rx: -0.3 }); bolts(g, [-0.27, y - 0.02, 0.965], [0.27, y - 0.02, 0.965], 4, 'z');
  g.mat(MAT.PAINT, PACT); hull(g, [[[-0.42, y + 0.3, -0.76], [0.42, y + 0.3, -0.76], [0.42, y + 0.3, -0.9], [-0.42, y + 0.3, -0.9]], [[-0.46, y - 0.2, -0.74], [0.46, y - 0.2, -0.74], [0.42, y - 0.2, -1.02], [-0.42, y - 0.2, -1.02]], [[-0.24, y - 0.62, -0.5], [0.24, y - 0.62, -0.5], [0.2, y - 0.62, -0.72], [-0.2, y - 0.62, -0.72]]]);
  for (let i = 0; i < 3; i++) g.mat(MAT.METAL, BLACK).box(0, y + 0.18 - i * 0.13, -0.955 - i * 0.035, 0.56, 0.05, 0.05);
  g.mat(MAT.METAL, STEEL).cyl(0, y, 0, 0.3, 0.3, LEG.hip[0] * 2 - 0.5, 'x', 14); g.mirror(() => { g.mat(MAT.METAL, BLACK).cyl(0.8, y, 0, 0.42, 0.42, 0.12, 'x', 14).mat(MAT.METAL, BRIGHT).cyl(0.88, y, 0, 0.24, 0.24, 0.14, 'x', 8); ram(g, [0.52, y + 0.2, -0.62], [0.74, y - 0.42, -0.42], 0.085); hose(g, [[0.5, y + 0.32, 0.5], [0.78, y + 0.42, 0.42], [0.86, y + 0.08, 0.36], [0.72, y - 0.2, 0.3]], 0.045, 3); g.mat(MAT.PAINT, PACT).box(0.62, y + 0.36, 0, 0.34, 0.14, 0.9, { bevel: 0.04 }); });
  g.mat(MAT.METAL, STEEL).cyl(0, y + 0.42, 0, 0.72, 0.66, 0.2, 'y', 14).mat(MAT.METAL, BLACK).cyl(0, y + 0.55, 0, 0.6, 0.6, 0.1, 'y', 14); return g;
}

/** Thigh, along local -Y from the hip. s: which side is out. */
function thigh(s: number): Geo {
  const g = new Geo(), L = LEG.thigh; g.push(0, 0, 0, REST[0]);
  g.mat(MAT.METAL, STEEL).cyl(0, 0, 0, 0.4, 0.4, 0.62, 'x', 14).mat(MAT.PAINT, PACT).cyl(0.36 * s, 0, 0, 0.5, 0.5, 0.16, 'x', 14).mat(MAT.FLAT, ORANGE).cyl(0.445 * s, 0, 0, 0.37, 0.37, 0.02, 'x', 14).mat(MAT.PAINT, DEEP).cyl(0.455 * s, 0, 0, 0.31, 0.31, 0.03, 'x', 14).mat(MAT.METAL, BLACK).cyl(0.48 * s, 0, 0, 0.12, 0.12, 0.05, 'x', 8);
  const r = (y: number, w: number, f: number, b: number): V[] => [[w, y, f - 0.12], [w - 0.1, y, f], [-w + 0.1, y, f], [-w, y, f - 0.12], [-w, y, b + 0.1], [-w + 0.1, y, b], [w - 0.1, y, b], [w, y, b + 0.1]];
  g.mat(MAT.PAINT, DEEP); hull(g, [r(-0.12, 0.3, 0.36, -0.36), r(-0.55, 0.36, 0.48, -0.4), r(-L + 0.42, 0.3, 0.32, -0.26), r(-L + 0.18, 0.24, 0.24, -0.2)]);
  // armour over the front and the outside
  g.mat(MAT.PAINT, PALE); hull(g, [[[-0.26, -0.28, 0.42], [0.26, -0.28, 0.42], [0.22, -0.3, 0.55], [-0.22, -0.3, 0.55]], [[-0.34, -0.62, 0.46], [0.34, -0.62, 0.46], [0.28, -0.62, 0.64], [-0.28, -0.62, 0.64]], [[-0.22, -1.2, 0.28], [0.22, -1.2, 0.28], [0.17, -1.18, 0.43], [-0.17, -1.18, 0.43]]]);
  g.push(0.4 * s, -0.72, 0.03); g.mat(MAT.PAINT, PACT); hull(g, [[[-0.05 * s, 0.34, 0.3], [-0.05 * s, 0.42, -0.28], [-0.05 * s, -0.38, -0.2], [-0.05 * s, -0.46, 0.18]], [[0.1 * s, 0.27, 0.24], [0.1 * s, 0.34, -0.22], [0.1 * s, -0.31, -0.15], [0.1 * s, -0.38, 0.13]]]); chevron(g, 0.106 * s, 0, -0.04, 0.17, 0.09, s); bolts(g, [0.1 * s, 0.24, -0.16], [0.1 * s, -0.24, -0.11], 3, 'x'); g.pop();
  ram(g, [0.14, -0.16, -0.46], [0.14, -L + 0.12, -0.32], 0.085); ram(g, [-0.14, -0.16, -0.46], [-0.14, -L + 0.12, -0.32], 0.085); hose(g, [[-0.34 * s, -0.1, 0.12], [-0.44 * s, -0.5, 0.2], [-0.42 * s, -1, 0.06], [-0.3 * s, -L + 0.1, 0.1]], 0.05, 3); hose(g, [[-0.34 * s, -0.1, -0.06], [-0.46 * s, -0.55, 0.02], [-0.42 * s, -1.05, -0.1], [-0.3 * s, -L + 0.12, -0.06]], 0.04, 3);
  // the knee: a fork with the axle through it
  for (const e of [1, -1]) g.mat(MAT.PAINT, DEEP).box(0.27 * e, -L + 0.12, 0, 0.1, 0.62, 0.42, { bevel: 0.05 }); g.mat(MAT.METAL, STEEL).cyl(0, -L, 0, 0.25, 0.25, 0.7, 'x', 14).mat(MAT.METAL, BRIGHT).cyl(0, -L, 0, 0.13, 0.13, 0.78, 'x', 10); return g.pop();
}
/** Shin, from the knee back and down to the hock. */
function shin(s: number): Geo {
  const g = new Geo(), L = LEG.shin; g.push(0, 0, 0, REST[1]); g.mat(MAT.PAINT, PALE); hull(g, [[[-0.24, 0.26, 0.28], [0.24, 0.26, 0.28], [0.2, 0.2, 0.44], [-0.2, 0.2, 0.44]], [[-0.32, -0.08, 0.26], [0.32, -0.08, 0.26], [0.26, -0.08, 0.52], [-0.26, -0.08, 0.52]], [[-0.22, -0.42, 0.2], [0.22, -0.42, 0.2], [0.16, -0.4, 0.36], [-0.16, -0.4, 0.36]]]); g.mat(MAT.FLAT, ORANGE).box(0, 0.05, 0.505, 0.34, 0.08, 0.03, { rx: -0.35 });
  g.mat(MAT.METAL, STEEL).cyl(0, 0, 0, 0.21, 0.21, 0.42, 'x', 12); const r = (y: number, w: number, f: number, b: number): V[] => [[w, y, f - 0.08], [w - 0.07, y, f], [-w + 0.07, y, f], [-w, y, f - 0.08], [-w, y, b + 0.08], [-w + 0.07, y, b], [w - 0.07, y, b], [w, y, b + 0.08]];
  g.mat(MAT.PAINT, PACT); hull(g, [r(0.12, 0.19, 0.28, -0.2), r(-0.3, 0.25, 0.3, -0.28), r(-0.85, 0.2, 0.2, -0.24), r(-L + 0.2, 0.15, 0.16, -0.15)]); for (const e of [1, -1]) { g.mat(MAT.PAINT, DEEP).box(0.24 * e, -0.62, -0.02, 0.07, 0.86, 0.26); bolts(g, [0.285 * e, -0.3, -0.02], [0.285 * e, -0.94, -0.02], 3, 'x'); }
  ram(g, [0, -0.2, -0.4], [0, -L + 0.06, -0.3], 0.1); hose(g, [[-0.2 * s, -0.1, 0.2], [-0.36 * s, -0.55, 0.24], [-0.3 * s, -1.1, 0.16], [-0.18 * s, -L + 0.08, 0.14]], 0.045, 3);
  for (const e of [1, -1]) g.mat(MAT.PAINT, DEEP).box(0.2 * e, -L + 0.1, 0, 0.08, 0.48, 0.32, { bevel: 0.04 }); g.mat(MAT.METAL, STEEL).cyl(0, -L, 0, 0.2, 0.2, 0.52, 'x', 12).mat(MAT.METAL, BRIGHT).cyl(0, -L, 0, 0.1, 0.1, 0.6, 'x', 8); return g.pop();
}
/** Shank, from the hock forward and down to the ankle. */
function shank(s: number): Geo {
  const g = new Geo(), L = LEG.shank; g.push(0, 0, 0, REST[2]); g.mat(MAT.METAL, STEEL).cyl(0, 0, 0, 0.17, 0.17, 0.32, 'x', 12).box(0, -L / 2, 0, 0.2, L - 0.1, 0.24, { bevel: 0.04 });
  g.mat(MAT.PAINT, PACT); hull(g, [[[-0.17, 0.2, -0.2], [0.17, 0.2, -0.2], [0.14, 0.24, -0.34], [-0.14, 0.24, -0.34]], [[-0.24, -0.25, -0.1], [0.24, -0.25, -0.1], [0.18, -0.25, -0.32], [-0.18, -0.25, -0.32]], [[-0.19, -0.92, -0.1], [0.19, -0.92, -0.1], [0.14, -0.92, -0.24], [-0.14, -0.92, -0.24]]]); // a plate behind, like a greave worn backwards
  g.mat(MAT.PAINT, DEEP); hull(g, [[[-0.2, -0.36, 0.1], [0.2, -0.36, 0.1], [0.15, -0.4, 0.22], [-0.15, -0.4, 0.22]], [[-0.25, -0.98, 0.1], [0.25, -0.98, 0.1], [0.19, -0.98, 0.27], [-0.19, -0.98, 0.27]], [[-0.2, -1.2, 0.1], [0.2, -1.2, 0.1], [0.15, -1.18, 0.2], [-0.15, -1.18, 0.2]]]); g.mat(MAT.FLAT, ORANGE).box(0, -0.86, 0.262, 0.28, 0.06, 0.03, { rx: 0.08 });
  for (const e of [1, -1]) ram(g, [0.17 * e, -0.2, 0.06], [0.17 * e, -L + 0.02, 0.12], 0.06); hose(g, [[-0.1 * s, -0.1, -0.22], [-0.26 * s, -0.5, -0.12], [-0.24 * s, -1, -0.06], [-0.12 * s, -L, -0.14]], 0.036, 3); g.mat(MAT.METAL, STEEL).cyl(0, -L, 0, 0.19, 0.19, 0.46, 'x', 12).mat(MAT.METAL, BRIGHT).cyl(0, -L, 0, 0.09, 0.09, 0.54, 'x', 8); return g.pop();
}
/** Foot: three toes spread wide in front and a spur behind, on rubber. Its pivot is the ankle. */
function foot(): Geo {
  const g = new Geo(), F = -LEG.ankle; g.mat(MAT.PAINT, DEEP); hull(g, [[[0.36, F + 0.1, 0.36], [0.44, F + 0.1, -0.2], [0.2, F + 0.1, -0.46], [-0.2, F + 0.1, -0.46], [-0.44, F + 0.1, -0.2], [-0.36, F + 0.1, 0.36]], [[0.24, F + 0.42, 0.2], [0.28, F + 0.42, -0.12], [0.14, F + 0.42, -0.26], [-0.14, F + 0.42, -0.26], [-0.28, F + 0.42, -0.12], [-0.24, F + 0.42, 0.2]]]); for (const e of [1, -1]) g.mat(MAT.METAL, STEEL).box(0.27 * e, F + 0.42, 0, 0.07, 0.3, 0.3, { bevel: 0.04 });
  g.mat(MAT.RUBBER, 0x17171a); hull(g, [[[0.34, F, 0.34], [0.42, F, -0.2], [0.18, F, -0.44], [-0.18, F, -0.44], [-0.42, F, -0.2], [-0.34, F, 0.34]], [[0.36, F + 0.1, 0.36], [0.44, F + 0.1, -0.2], [0.2, F + 0.1, -0.46], [-0.2, F + 0.1, -0.46], [-0.44, F + 0.1, -0.2], [-0.36, F + 0.1, 0.36]]]);
  const toe = (yaw: number, z0: number, len: number, w: number, pale: boolean) => { g.push(0, F, 0, 0, yaw); const a = z0, b = z0 + len; g.mat(MAT.RUBBER, 0x17171a); hull(g, [[[-w * 0.46, 0, a], [w * 0.46, 0, a], [w * 0.36, 0, b], [-w * 0.36, 0, b]], [[-w * 0.5, 0.09, a], [w * 0.5, 0.09, a], [w * 0.4, 0.09, b + 0.03], [-w * 0.4, 0.09, b + 0.03]]]); g.mat(MAT.PAINT, pale ? PALE : PACT); hull(g, [[[-w * 0.5, 0.09, a], [w * 0.5, 0.09, a], [w * 0.4, 0.09, b + 0.03], [-w * 0.4, 0.09, b + 0.03]], [[-w * 0.46, 0.24, a], [w * 0.46, 0.24, a], [w * 0.34, 0.15, b], [-w * 0.34, 0.15, b]], [[-w * 0.26, 0.37, a + 0.03], [w * 0.26, 0.37, a + 0.03], [w * 0.16, 0.24, b - 0.18], [-w * 0.16, 0.24, b - 0.18]]]); g.mat(MAT.METAL, BLACK).cyl(0, 0.24, a + 0.02, 0.12, 0.12, w * 1.02, 'x', 8); g.mat(MAT.METAL, STEEL).box(0, 0.09, b + 0.02, w * 0.62, 0.16, 0.16); if (pale) g.mat(MAT.FLAT, ORANGE).box(0, 0.285, b - 0.24, w * 0.44, 0.03, 0.1, { rx: 0.22 }); g.pop(); };
  toe(0, 0.36, 0.86, 0.46, true); toe(0.62, 0.34, 0.72, 0.4, false); toe(-0.62, 0.34, 0.72, 0.4, false); toe(Math.PI, 0.4, 0.42, 0.42, false); g.mat(MAT.METAL, BRIGHT); for (const a of [0, 0.62, -0.62]) rod(g, [Math.sin(a) * 0.2, F + 0.46, Math.cos(a) * 0.2], [Math.sin(a) * 0.62, F + 0.34, Math.cos(a) * 0.62], 0.045, 6); return g;
}

/** Everything above the waist but the arms. Origin at the waist ring. */
function torso(): Geo {
  const g = new Geo(); g.mat(MAT.METAL, STEEL).cyl(0, 0.02, 0, 0.56, 0.6, 0.18, 'y', 14);
  // belly: three bands that overlap like a lobster's tail, hoses either side
  for (let i = 0; i < 3; i++) { g.mat(MAT.PAINT, i % 2 ? PACT : DEEP); const y = 0.1 + i * 0.2, k = i * 0.07; hull(g, [plan(y, 0.5 + k * 1.6, -0.56 - k, 0.34, 0.62 + k, 0.4), plan(y + 0.24, 0.66 + k * 1.8, -0.62 - k, 0.42, 0.72 + k, 0.46)]); }
  g.mirror(() => { hose(g, [[0.42, 0.02, 0.38], [0.74, 0.18, 0.56], [0.86, 0.5, 0.66], [0.72, 0.86, 0.62]], 0.06, 3); hose(g, [[0.46, 0.02, -0.36], [0.82, 0.2, -0.46], [0.94, 0.55, -0.56], [0.8, 0.9, -0.6]], 0.07, 3); ram(g, [0.62, 0.08, 0.02], [0.96, 0.82, 0.08], 0.08); });
  // chest: narrow at the waist, far wider and further forward at the shoulders
  g.mat(MAT.PAINT, PACT); hull(g, [plan(0.68, 0.74, -0.78, 0.5, 0.86, 0.6), plan(1.12, 1.36, -1.08, 0.72, 1.38, 0.86, 0.1), plan(1.72, 1.62, -1.2, 0.66, 1.5, 0.98, 0.15), plan(2.18, 1.12, -1.14, 0.5, 1.32, 0.96, 0), plan(2.4, 0.56, -0.98, 0.42, 1, 0.84, -0.2)]);
  // breastplates, one each side of the eye's trench
  g.mirror(() => {
    g.mat(MAT.PAINT, PALE); hull(g, [[[0.3, 0.98, 1.2], [0.72, 1, 1.24], [1.26, 1.06, 0.76], [1.1, 1, 0.5]], [[0.34, 1.12, 1.52], [0.78, 1.14, 1.46], [1.46, 1.2, 0.86], [1.32, 1.16, 0.6]], [[0.36, 1.66, 1.74], [0.72, 1.68, 1.66], [1.52, 1.72, 0.9], [1.36, 1.7, 0.6]], [[0.38, 1.84, 1.5], [0.68, 1.86, 1.44], [1.36, 1.88, 0.86], [1.24, 1.86, 0.56]]]);
    g.mat(MAT.FLAT, ORANGE); face(g, [[0.8, 1.24, 1.5], [0.93, 1.25, 1.38], [1.0, 1.6, 1.39], [0.87, 1.6, 1.525]], [0.8, 1.4, 0]); bolts(g, [0.46, 1.24, 1.585], [0.46, 1.54, 1.69], 2, 'z', 0.045);
    g.mat(MAT.METAL, BLACK); for (let i = 0; i < 4; i++) g.box(1.46, 1.24 + i * 0.13, -0.42, 0.1, 0.05, 0.56, { rz: -0.1 }); // cooling louvres in the flank
    g.mat(MAT.PAINT, DEEP).box(0.62, 2.3, 0.5, 0.56, 0.16, 0.9, { bevel: 0.05, rx: 0.42 }).mat(MAT.METAL, STEEL).cyl(0.62, 2.36, 0.4, 0.17, 0.17, 0.12, 'y', 8); // hatch over the shoulder motors
    g.mat(MAT.METAL, STEEL).cyl(1.5, 1.78, 0.02, 0.42, 0.42, 0.44, 'x', 14).mat(MAT.METAL, BLACK).cyl(1.72, 1.78, 0.02, 0.32, 0.32, 0.12, 'x', 14); hose(g, [[1.0, 1.34, -1.0], [1.52, 1.2, -0.92], [1.86, 1.42, -0.5], [1.78, 1.66, -0.24]], 0.07, 4); hose(g, [[1.0, 1.54, -1.06], [1.6, 1.44, -0.98], [1.94, 1.62, -0.52], [1.82, 1.8, -0.26]], 0.05, 4);
  });
  // the trench the head sits in, with a cowl over it
  g.mat(MAT.METAL, BLACK).box(0, 1.66, 1.42, 0.66, 0.5, 0.5, { bevel: 0.05 }); g.mat(MAT.PAINT, DEEP); hull(g, [[[-0.5, 2.0, 0.9], [0.5, 2.0, 0.9], [0.4, 1.94, 1.78], [-0.4, 1.94, 1.78]], [[-0.44, 2.2, 0.8], [0.44, 2.2, 0.8], [0.3, 2.06, 1.72], [-0.3, 2.06, 1.72]]]); g.mat(MAT.PAINT, PACT); hull(g, [[[-0.36, 1.02, 1.3], [0.36, 1.02, 1.3], [0.3, 1.04, 1.5], [-0.3, 1.04, 1.5]], [[-0.38, 1.4, 1.4], [0.38, 1.4, 1.4], [0.32, 1.38, 1.76], [-0.32, 1.38, 1.76]]]); g.mat(MAT.LIGHT, ARC); for (let i = 0; i < 3; i++) g.box(0, 1.1 + i * 0.1, 1.55 + i * 0.075, 0.34, 0.035, 0.03);
  // the hump: power stack, burners, radiators, all off centre
  g.mat(MAT.PAINT, DEEP); hull(g, [plan(0.98, -0.82, -1.5, 0.7, 0.76, 0.52), plan(1.4, -0.86, -1.9, 0.88, 0.94, 0.66), plan(2.2, -0.7, -1.86, 0.9, 0.96, 0.68), plan(2.62, -0.5, -1.5, 0.62, 0.72, 0.5)]); g.mat(MAT.PAINT, PACT).box(0.34, 2.56, -1.02, 0.6, 0.2, 0.76, { bevel: 0.06, rx: -0.06 }); g.mat(MAT.FLAT, ORANGE).box(0.34, 2.665, -0.78, 0.5, 0.02, 0.08, { rx: -0.06 });
  g.push(-0.42, 2.5, -1.24, -0.42); g.mat(MAT.METAL, STEEL).cyl(-0.19, 0.24, 0, 0.17, 0.15, 0.7, 'y', 12).cyl(0.2, 0.18, 0, 0.17, 0.15, 0.6, 'y', 12).mat(MAT.LIGHT, BURN).cyl(-0.19, 0.592, 0, 0.11, 0.11, 0.02, 'y', 10).cyl(0.2, 0.482, 0, 0.11, 0.11, 0.02, 'y', 10).mat(MAT.METAL, BLACK).cyl(-0.19, 0.44, 0, 0.19, 0.19, 0.07, 'y', 12).cyl(0.2, 0.34, 0, 0.19, 0.19, 0.07, 'y', 12); g.pop();
  for (let i = 0; i < 6; i++) g.mat(MAT.METAL, i % 2 ? STEEL : BLACK).box(0, 1.34 + i * 0.14, -1.87 - (i < 5 ? 0.02 : 0), 1.02, 0.07, 0.1); g.mirror(() => { g.mat(MAT.METAL, STEEL).cyl(0.78, 1.74, -1.62, 0.15, 0.15, 0.9, 'y', 8).mat(MAT.LIGHT, ARC).cyl(0.78, 1.74, -1.62, 0.158, 0.158, 0.1, 'y', 8).mat(MAT.METAL, BLACK).cyl(0.78, 2.22, -1.62, 0.1, 0.1, 0.1, 'y', 8).cyl(0.78, 1.26, -1.62, 0.1, 0.1, 0.1, 'y', 8); });
  g.mat(MAT.METAL, BLACK); rod(g, [0.78, 2.4, -1.3], [0.86, 3.3, -1.5], 0.018, 5, 0.008); rod(g, [0.62, 2.45, -1.4], [0.64, 2.98, -1.55], 0.016, 5, 0.008);
  return g;
}
/** The head: a wedge no bigger than a man's chest, one red eye off centre and two small ones beside it. */
function head(): Geo { const g = new Geo(); g.mat(MAT.PAINT, DEEP); hull(g, [[[-0.27, -0.16, -0.1], [0.27, -0.16, -0.1], [0.18, -0.14, 0.32], [-0.18, -0.14, 0.32]], [[-0.3, 0.06, -0.12], [0.3, 0.06, -0.12], [0.22, 0.03, 0.4], [-0.22, 0.03, 0.4]], [[-0.22, 0.19, -0.1], [0.22, 0.19, -0.1], [0.16, 0.13, 0.28], [-0.16, 0.13, 0.28]]]); g.mat(MAT.METAL, BLACK).cyl(-0.05, -0.02, 0.37, 0.12, 0.13, 0.12, 'z', 14).mat(MAT.LIGHT, EYE).cyl(-0.05, -0.02, 0.432, 0.09, 0.08, 0.02, 'z', 14).mat(MAT.METAL, BLACK).box(0.14, 0.0, 0.35, 0.11, 0.17, 0.1).mat(MAT.LIGHT, EYE).box(0.14, 0.04, 0.405, 0.05, 0.04, 0.02).box(0.14, -0.05, 0.4, 0.05, 0.04, 0.02).mat(MAT.METAL, STEEL).cyl(0, -0.02, -0.2, 0.13, 0.13, 0.24, 'z', 10); return g; }

/** Right arm: from the shoulder down to the elbow and forward into a railgun as long as the machine is wide. */
function cannon(): Geo {
  const g = new Geo(), Y = -1.12, X = -0.34; g.mat(MAT.METAL, STEEL).cyl(-0.12, 0, 0, 0.36, 0.36, 0.5, 'x', 14);
  // shoulder: one great slab, hanging lower outside
  g.mat(MAT.PAINT, PACT); hull(g, [[[0.16, 0.4, 0.62], [0.16, 0.44, -0.62], [-0.5, 0.36, -0.72], [-0.5, 0.32, 0.7]], [[0.12, 0.62, 0.42], [0.12, 0.64, -0.44], [-0.5, 0.56, -0.54], [-0.5, 0.52, 0.5]]]); hull(g, [[[-0.46, 0.44, 0.76], [-0.46, 0.5, -0.78], [-0.62, -0.42, -0.6], [-0.62, -0.5, 0.54]], [[-0.62, 0.42, 0.68], [-0.62, 0.48, -0.7], [-0.78, -0.36, -0.52], [-0.78, -0.44, 0.46]]]);
  g.push(-0.715, 0.03, 0, 0, 0, -0.18); chevron(g, -0.012, 0.02, -0.08, 0.27, 0.14, -1); g.pop(); bolts(g, [-0.66, 0.34, 0.5], [-0.66, 0.38, -0.54], 4, 'x', 0.045);
  // upper arm
  g.mat(MAT.PAINT, DEEP).box(X + 0.02, -0.56, -0.12, 0.46, 0.86, 0.6, { bevel: 0.08 }); ram(g, [X - 0.12, -0.2, 0.3], [X - 0.12, Y + 0.24, 0.52], 0.085); ram(g, [X + 0.14, -0.2, 0.3], [X + 0.14, Y + 0.24, 0.52], 0.085); hose(g, [[X + 0.1, -0.16, -0.42], [X + 0.18, -0.6, -0.66], [X + 0.1, Y + 0.1, -0.86], [X, Y + 0.3, -0.7]], 0.075, 4); hose(g, [[X - 0.12, -0.16, -0.42], [X - 0.16, -0.55, -0.7], [X - 0.16, Y + 0.2, -0.96], [X - 0.1, Y + 0.3, -0.66]], 0.055, 4);
  g.mat(MAT.METAL, STEEL).cyl(X, Y + 0.12, -0.1, 0.3, 0.3, 0.78, 'x', 14).mat(MAT.METAL, BRIGHT).cyl(X, Y + 0.12, -0.1, 0.13, 0.13, 0.88, 'x', 10);
  // breech: capacitor block with rows of cells
  g.mat(MAT.PAINT, PACT); const ring = (z: number, w: number, h: number, c: number): V[] => [[X + w, Y + h - c, z], [X + w - c, Y + h, z], [X - w + c, Y + h, z], [X - w, Y + h - c, z], [X - w, Y - h + c, z], [X - w + c, Y - h, z], [X + w - c, Y - h, z], [X + w, Y - h + c, z]]; hull(g, [ring(-1.06, 0.26, 0.26, 0.09), ring(-0.86, 0.42, 0.42, 0.14), ring(0.72, 0.46, 0.46, 0.15), ring(1.06, 0.33, 0.35, 0.11)]);
  for (const e of [1, -1]) for (let i = 0; i < 4; i++) { g.mat(MAT.METAL, BLACK).box(X + 0.44 * e, Y - 0.02, -0.62 + i * 0.34, 0.07, 0.36, 0.22).mat(MAT.LIGHT, ARC).box(X + 0.478 * e, Y - 0.02, -0.62 + i * 0.34, 0.015, 0.26, 0.05); } g.mat(MAT.PAINT, PALE).box(X, Y + 0.47, 0.06, 0.5, 0.1, 1.2, { bevel: 0.04 }).mat(MAT.FLAT, ORANGE).box(X, Y + 0.525, 0.42, 0.42, 0.02, 0.12); g.mat(MAT.METAL, BLACK).cyl(X, Y, -1.1, 0.2, 0.16, 0.14, 'z', 12).mat(MAT.LIGHT, ARC).cyl(X, Y, -1.175, 0.1, 0.1, 0.02, 'z', 10);
  // rails, above and below a gap that glows
  for (const e of [1, -1]) { g.mat(MAT.METAL, 0x4a4e54); hull(g, [[[X - 0.13, Y + e * 0.07, 0.9], [X + 0.13, Y + e * 0.07, 0.9], [X + 0.13, Y + e * 0.27, 0.9], [X - 0.13, Y + e * 0.27, 0.9]], [[X - 0.1, Y + e * 0.07, 3.36], [X + 0.1, Y + e * 0.07, 3.36], [X + 0.1, Y + e * 0.18, 3.36], [X - 0.1, Y + e * 0.18, 3.36]]]); g.mat(MAT.PAINT, DEEP).box(X, Y + e * 0.29, 1.5, 0.2, 0.06, 1.1); }
  g.mat(MAT.LIGHT, ARC).box(X, Y, 2.0, 0.05, 0.05, 2.5); for (let i = 0; i < 5; i++) { const z = 1.24 + i * 0.44, k = 1 - i * 0.07; g.mat(i % 2 ? MAT.METAL : MAT.PAINT, i % 2 ? STEEL : PALE); for (const e of [1, -1]) g.box(X + 0.19 * k * e, Y, z, 0.09, 0.52 * k, 0.16); g.box(X, Y + 0.28 * k, z, 0.42 * k, 0.07, 0.16).box(X, Y - 0.28 * k, z, 0.42 * k, 0.07, 0.16); }
  g.mat(MAT.PAINT, PACT); for (const e of [1, -1]) g.box(X, Y + e * 0.17, 3.26, 0.34, 0.16, 0.34, { bevel: 0.04 }); g.mat(MAT.METAL, BLACK).box(X + 0.15, Y, 3.26, 0.05, 0.4, 0.2).box(X - 0.15, Y, 3.26, 0.05, 0.4, 0.2).mat(MAT.FLAT, ORANGE).box(X, Y + 0.255, 3.3, 0.24, 0.02, 0.1);
  g.mat(MAT.METAL, STEEL).cyl(X + 0.36, Y + 0.34, 1.0, 0.1, 0.1, 0.5, 'z', 10).mat(MAT.LIGHT, EYE).cyl(X + 0.36, Y + 0.34, 1.26, 0.07, 0.07, 0.02, 'z', 10); hose(g, [[X - 0.3, Y - 0.36, 0.5], [X - 0.36, Y - 0.56, 0.9], [X - 0.24, Y - 0.5, 1.4], [X - 0.08, Y - 0.32, 1.7]], 0.045, 4); return g;
}
/** Left arm: thinner, all rams and hoses, with the drive for the spinning laser where a hand would be. */
function rotary(): Geo {
  const g = new Geo(), Y = -1.2, X = 0.3; g.mat(MAT.METAL, STEEL).cyl(0.12, 0, 0, 0.34, 0.34, 0.44, 'x', 14);
  g.mat(MAT.PAINT, DEEP); hull(g, [[[-0.12, 0.4, 0.5], [-0.12, 0.42, -0.5], [0.42, 0.3, -0.56], [0.42, 0.28, 0.54]], [[-0.1, 0.56, 0.34], [-0.1, 0.58, -0.36], [0.36, 0.46, -0.4], [0.36, 0.44, 0.38]]]); g.mat(MAT.PAINT, PALE); hull(g, [[[0.38, 0.36, 0.56], [0.38, 0.38, -0.58], [0.5, -0.24, -0.4], [0.5, -0.28, 0.36]], [[0.5, 0.34, 0.48], [0.5, 0.36, -0.5], [0.62, -0.2, -0.34], [0.62, -0.24, 0.3]]]); g.mat(MAT.FLAT, ORANGE); for (const z of [-0.2, -0.05]) g.box(0.578, 0.08, z, 0.02, 0.44, 0.07, { rz: 0.2 });
  // bare upper arm: a spine and three rams
  g.mat(MAT.METAL, 0x4a4e54).box(X, -0.6, -0.04, 0.22, 0.9, 0.26, { bevel: 0.05 }); ram(g, [X, -0.16, 0.28], [X, Y + 0.26, 0.42], 0.1); ram(g, [X + 0.2, -0.2, -0.06], [X + 0.22, Y + 0.12, 0.0], 0.065); ram(g, [X - 0.2, -0.2, -0.06], [X - 0.22, Y + 0.12, 0.0], 0.065); hose(g, [[X + 0.08, -0.14, -0.24], [X + 0.2, -0.6, -0.5], [X + 0.16, Y + 0.06, -0.62], [X + 0.1, Y + 0.02, -0.4]], 0.065, 4); hose(g, [[X - 0.1, -0.14, -0.24], [X - 0.14, -0.62, -0.46], [X - 0.12, Y + 0.1, -0.58], [X - 0.08, Y + 0.04, -0.38]], 0.05, 4);
  g.mat(MAT.METAL, STEEL).cyl(X, Y + 0.06, 0, 0.24, 0.24, 0.62, 'x', 12).mat(MAT.METAL, BRIGHT).cyl(X, Y + 0.06, 0, 0.1, 0.1, 0.72, 'x', 8);
  g.mat(MAT.PAINT, PACT); const ring = (z: number, r: number): V[] => Array.from({ length: 8 }, (_, i): V => { const a = ((i + 0.5) / 8) * Math.PI * 2; return [X + Math.cos(a) * r, Y + Math.sin(a) * r, z]; }); hull(g, [ring(-0.46, 0.24), ring(-0.3, 0.36), ring(0.42, 0.4), ring(0.62, 0.32)]); g.mat(MAT.METAL, BLACK).cyl(X, Y, 0.68, 0.3, 0.3, 0.14, 'z', 16).mat(MAT.FLAT, ORANGE).cyl(X, Y, 0.3, 0.405, 0.405, 0.07, 'z', 8);
  g.mat(MAT.METAL, STEEL).cyl(X + 0.36, Y - 0.24, 0.06, 0.2, 0.2, 0.5, 'z', 12).mat(MAT.LIGHT, EYE).cyl(X + 0.36, Y - 0.24, 0.322, 0.09, 0.09, 0.02, 'z', 10).mat(MAT.PAINT, DEEP).box(X, Y + 0.42, 0.12, 0.3, 0.12, 0.62, { bevel: 0.04 }).mat(MAT.METAL, BLACK).cyl(X, Y, -0.5, 0.17, 0.13, 0.12, 'z', 10); return g;
}
/** Six barrels round a glowing heart, in three collars. Turned about Z by the view. */
function barrels(): Geo { const g = new Geo(), R = 0.18, L = 1.5; g.mat(MAT.METAL, 0x34383c); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.cyl(Math.cos(a) * R, Math.sin(a) * R, L / 2, 0.055, 0.055, L, 'z', 6); } g.mat(MAT.METAL, 0x5b6066); for (const q of [0.05, 0.45, 0.92]) g.cyl(0, 0, L * q, R + 0.08, R + 0.08, 0.09, 'z', 12); g.mat(MAT.LIGHT, 0xff3040).cyl(0, 0, L * 0.4, R * 0.42, R * 0.42, L * 0.76, 'z', 8); return g; }

const WAIST = LEG.hip[1] + 0.6, SHOULDER = 1.78, down = (l: number, a: number): V => [0, -l * Math.cos(a), -l * Math.sin(a)];
/** Muzzle of the spinning laser in the space of its own arm (part `gat`). */
export const GAT: V = [0.3, -1.2, 2.3];
const golem = (): Model => ({
  parts: [
    { name: 'hull', geo: pelvis() }, { name: 'turret', geo: torso(), pivot: [0, WAIST, 0], parent: 'hull' }, { name: 'eye', geo: head(), pivot: [0, 1.68, 1.5], parent: 'turret' },
    { name: 'gun', geo: cannon(), pivot: [-1.86, SHOULDER, 0.02], parent: 'turret' }, { name: 'gat', geo: rotary(), pivot: [1.86, SHOULDER, 0.02], parent: 'turret' }, { name: 'spinG', geo: barrels(), pivot: [0.3, -1.2, 0.76], parent: 'gat' },
    ...([['L', 1], ['R', -1]] as const).flatMap(([k, s]) => [{ name: 'thigh' + k, geo: thigh(s), pivot: [LEG.hip[0] * s, LEG.hip[1], 0] as V, parent: 'hull' }, { name: 'shin' + k, geo: shin(s), pivot: down(LEG.thigh, REST[0]), parent: 'thigh' + k }, { name: 'shank' + k, geo: shank(s), pivot: down(LEG.shin, REST[1]), parent: 'shin' + k }, { name: 'foot' + k, geo: foot(), pivot: down(LEG.shank, REST[2]), parent: 'shank' + k }]),
  ], muzzles: [{ part: 'gun', at: [-0.34, -1.12, 3.46] }], exhaust: [-0.4, WAIST + 2.9, -1.5],
});
export const models = { walker_e: golem, walker: golem };
