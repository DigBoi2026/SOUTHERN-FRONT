// Landmarks for The High Country. The map places them itself (src/parts/bigranges.ts), so there is no dressing pass here.
import { Geo, MAT, type Model } from '../render/kit';
type R = () => number;
const { FLAT, METAL, TIMBER, CORRUGATED, CONCRETE } = MAT, GALV = 0x9aa0a0, GREY = 0x8a8478, RUST = 0x7a4a34;
const one = (geo: Geo): Model => ({ parts: [{ name: 'hull', geo }] });
/** A strut between two points. */
const rod = (g: Geo, a: number[], b: number[], t: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); g.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, t, t, L, { ry: Math.atan2(dx, dz), rx: -Math.asin(dy / L) }); };

/** The old mill's waste burner: a steel cone with a spark dome, cold for years, rusting from the seams. */
function burner(r: R): Model {
  const g = new Geo(), n = 16, H = 15, R0 = 5.4, R1 = 2.3;
  for (let k = 0; k < 6; k++) for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, y0 = k / 6 * H, y1 = (k + 1) / 6 * H, p = R0 + (R1 - R0) * k / 6, q = R0 + (R1 - R0) * (k + 1) / 6; if (k === 0 && i === 3) continue; g.mat(CORRUGATED, r() < 0.3 ? 0x5d3a2b : r() < 0.4 ? 0x6b6460 : RUST).quad([Math.sin(a) * p, y0, Math.cos(a) * p], [Math.sin(b) * p, y0, Math.cos(b) * p], [Math.sin(b) * q, y1, Math.cos(b) * q], [Math.sin(a) * q, y1, Math.cos(a) * q]); }
  g.mat(METAL, 0x4a403a); for (let k = 1; k < 6; k++) g.cyl(0, k / 6 * H, 0, R0 + (R1 - R0) * k / 6 + 0.07, R0 + (R1 - R0) * k / 6 + 0.05, 0.14, 'y', n, false);
  g.mat(METAL, 0x57504a).sphere(0, H, 0, R1 + 0.05, 1.9, R1 + 0.05, 12, 6); g.mat(FLAT, 0x141210).cyl(0, 0.1, 0, R0 - 0.2, R0 - 0.2, 0.06, 'y', n);
  g.mat(METAL, 0x5a5148); rod(g, [5, 0.3, -9], [2.6, 11.5, -1.5], 0.5); rod(g, [6, 0, -7], [4.1, 5, -5], 0.2); rod(g, [4, 0, -7], [4.1, 5, -5], 0.2);
  return one(g);
}
/** Gate house on the dam crest: two leaves in a concrete frame, winches above. Stands across X. */
function gates(): Model {
  const g = new Geo(); g.mat(CONCRETE, 0xa9a598); for (const x of [-4.6, 0, 4.6]) g.box(x, 1.7, -8.4, 0.8, 6.6, 2.4, { bevel: 0.05 });
  g.mat(CONCRETE, 0x9b978d).box(0, 5.1, -8.4, 10.4, 0.4, 3); g.mat(METAL, 0x47616c); for (const x of [-2.3, 2.3]) { g.box(x, 0.9, -8.8, 3.7, 4.4, 0.16); for (let i = 0; i < 4; i++) g.box(x, -0.7 + i * 1.1, -8.62, 3.7, 0.14, 0.22); g.box(x, 5.75, -8.4, 1.1, 0.9, 0.8).cyl(x + 0.9, 5.75, -8.4, 0.3, 0.3, 0.5, 'x', 10); g.box(x - 1, 4, -8.7, 0.06, 2.4, 0.06).box(x + 1, 4, -8.7, 0.06, 2.4, 0.06); }
  g.mat(METAL, 0xc9a227); for (const z of [-7, -9.8]) { g.box(0, 6.3, z, 10.2, 0.06, 0.06).box(0, 5.8, z, 10.2, 0.05, 0.05); for (let i = 0; i < 6; i++) g.box(-5 + i * 2, 5.8, z, 0.05, 1.1, 0.05); }
  return one(g);
}
/** Twin pipes down the rockfill on concrete saddles. +Z is downhill; it drops 14 m in 34. */
function penstock(): Model {
  const g = new Geo(), a = Math.atan2(13.8, 34), L = 37; g.push(0, 0.9, 0, a);
  for (const x of [-1.3, 1.3]) { g.mat(METAL, 0x6f7f74).cyl(x, 0, 0, 0.85, 0.85, L, 'z', 12); g.mat(METAL, 0x55625a); for (let i = 0; i < 8; i++) g.cyl(x, 0, -16 + i * 4.6, 0.96, 0.96, 0.16, 'z', 12); }
  g.mat(CONCRETE, 0x9d998e); for (let i = 0; i < 7; i++) g.box(0, -0.8, -15 + i * 5, 4.6, 1.3, 0.9); g.mat(METAL, GALV).box(2.9, 0.2, 0, 0.7, 0.06, L - 1).box(3.25, 1, 0, 0.05, 0.05, L - 1); for (let i = 0; i < 10; i++) g.box(3.25, 0.6, -17 + i * 3.7, 0.05, 0.85, 0.05); g.pop();
  return one(g);
}
/** Fire tower: four braced legs, a ladder and a cabin with glass on every side. */
function tower(): Model {
  const g = new Geo(), H = 14, leg = (sx: number, sz: number, y: number) => { const w = 2.6 - 1.1 * y / H; return [sx * w, y, sz * w]; };
  g.mat(TIMBER, GREY); for (const x of [-1, 1]) for (const z of [-1, 1]) rod(g, leg(x, z, -0.6), leg(x, z, H), 0.3);
  for (let k = 0; k < 4; k++) { const a = k * H / 4 + 0.3, b = (k + 1) * H / 4; for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { rod(g, leg(p[0], p[1], a), leg(q[0], q[1], b), 0.13); rod(g, leg(q[0], q[1], a), leg(p[0], p[1], b), 0.13); rod(g, leg(p[0], p[1], b), leg(q[0], q[1], b), 0.16); } }
  g.mat(TIMBER, 0x7b6f5e).box(0, H + 0.1, 0, 4.8, 0.2, 4.8); g.mat(CORRUGATED, 0xb9b6aa).box(0, H + 0.75, 0, 3.4, 1.1, 3.4); g.mat(MAT.GLASS, 0x2b3a40).box(0, H + 1.8, 0, 3.3, 1, 3.3); g.mat(TIMBER, 0xd8d3c4); for (const x of [-1.68, 1.68]) for (const z of [-1.68, 1.68]) g.box(x, H + 1.3, z, 0.14, 2.2, 0.14);
  g.mat(CORRUGATED, 0x8a3b2c).box(0, H + 2.8, 0, 4.3, 0.9, 4.3, { taper: [0.12, 0.12] }); g.mat(METAL, GALV); for (const s of [-1, 1]) { g.box(s * 2.35, H + 1.2, 0, 0.05, 0.05, 4.7).box(0, H + 1.2, s * 2.35, 4.7, 0.05, 0.05); for (const q of [-2.35, 0, 2.35]) g.box(s * 2.35, H + 0.7, q, 0.05, 1.05, 0.05).box(q, H + 0.7, s * 2.35, 0.05, 1.05, 0.05); }
  g.cyl(1.2, H + 4.6, 1.2, 0.03, 0.03, 3.6, 'y', 5); for (const x of [-0.22, 0.22]) rod(g, [x, 0, 3.4], [x, H, 2.1], 0.06); for (let i = 1; i < 28; i++) g.box(0, i * 0.5, 3.4 - i * 0.5 * 1.3 / H, 0.44, 0.04, 0.04);
  return one(g);
}
/** One side of the Bridge Street truss, 36 m along Z, painted council green a long time ago. */
function truss(): Model {
  const g = new Geo(), P = 6, n = 6, z = (i: number) => (i - n / 2) * P, H = 4.4; g.mat(METAL, 0x4d6a58);
  g.box(0, 0.35, 0, 0.32, 0.4, n * P + 0.4).box(0, H, 0, 0.32, 0.34, (n - 2) * P + 0.3); for (let i = 1; i < n; i++) g.box(0, H / 2, z(i), 0.2, H, 0.24); rod(g, [0, 0.35, z(0)], [0, H, z(1)], 0.3); rod(g, [0, 0.35, z(n)], [0, H, z(n - 1)], 0.3);
  for (let i = 1; i < n - 1; i++) { const u = i < n / 2; rod(g, [0, u ? H : 0.35, z(i)], [0, u ? 0.35 : H, z(i + 1)], 0.15); } g.mat(METAL, RUST); for (let i = 1; i < n; i++) g.box(0, H, z(i), 0.4, 0.5, 0.6).box(0, 0.35, z(i), 0.4, 0.55, 0.6);
  g.mat(CONCRETE, 0x9d998e).box(0, -1.4, z(0), 1.4, 3.2, 1.6).box(0, -1.4, z(n), 1.4, 3.2, 1.6); return one(g);
}
export const models: Record<string, (r: R) => Model> = { bigranges_burner: burner, bigranges_gates: gates, bigranges_penstock: penstock, bigranges_tower: tower, bigranges_truss: truss };
export const budget = 1800;
