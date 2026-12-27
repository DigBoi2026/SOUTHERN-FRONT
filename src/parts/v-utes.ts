// The cheap end of both motor pools.
// Ours: a farm HiLux, an old single-cab tray-back and a flat-nosed farm truck, each with a gun bolted on and years of rust under it.
// Theirs: one family of low unmanned vehicles, clean and angular, carrying a gun mast, a missile box or a radar-laid twin gun.
// The cheap gun scout still rolls on six wheels; the missile and flak robots hover on ducted fans.
import { Geo, MAT, type Model } from '../render/kit';
import { ARC, bolts, duct } from './v-m113';

export const budget = 6000;

type V = [number, number, number];
type Q = [V, V, V, V];
type P2 = [number, number];
type R = () => number;

// Civilian paint is FLAT, so the team camouflage does not cover it. Shields and mounts are PAINT and carry the team pattern.
const RUST = 0x7a4122, RUST_LT = 0xa0602f, RUST_DK = 0x4a2a1b, PRIMER = 0x7f7d76;
const BLACK = 0x1c1c1b, SEAL = 0x23241f, STEEL = 0x3b3b36, GUN = 0x2b2c2c, GLASS = 0x26343a, FRAME = 0x2a2825, WHITE = 0xd8d8cc;
const GREEN = 0x6f6d4e, DARK = 0x5d5c42, CANVAS = 0x67613f, TIMBER = 0x7d6a4e, BRASS = 0xa98a42;
const GREY = 0x6d6f70, GREY_LT = 0x7a7d7e, GREY_DK = 0x5a5d5f, PDARK = 0x26282a, PSTEEL = 0x3b3d3e, ORANGE = 0xe0672a;

// ---- helpers ----
const mx = (p: V): V => [-p[0], p[1], p[2]];
const lerp = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Point on a four-cornered face: u runs corner 0 to 1, v from that edge up to the opposite one. Corners counter-clockwise from outside. */
const on = (q: Q, u: number, v: number): V => lerp(lerp(q[0], q[1], u), lerp(q[3], q[2], u), v);
const sub = (q: Q, u0: number, u1: number, v0: number, v1: number): Q => [on(q, u0, v0), on(q, u1, v0), on(q, u1, v1), on(q, u0, v1)];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const normal = (a: V, b: V, c: V): V => unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
/** Raised plate lying on a face, h metres thick. */
function plate(g: Geo, q: Q, h: number): void {
  const n = normal(q[0], q[1], q[2]), t = q.map((p): V => [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]) as Q;
  g.quad(t[0], t[1], t[2], t[3]);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(q[i], q[j], t[j], t[i]); }
}
/** Window: dark rubber seal with the glass standing just proud of it. */
function pane(g: Geo, q: Q, u0: number, u1: number, v0: number, v1: number, h = 0.012): void {
  const f = 0.025;
  g.mat(MAT.FLAT, SEAL); plate(g, sub(q, u0 - f, u1 + f, v0 - f * 1.6, v1 + f * 1.6), h);
  g.mat(MAT.GLASS, GLASS); plate(g, sub(q, u0, u1, v0, v1), h + 0.01);
}
/** Straight round bar between two points. */
function bar(g: Geo, a: V, b: V, r: number, seg = 6): void {
  const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
  g.push(a[0], a[1], a[2], -Math.asin(d[1] / l), Math.atan2(d[0], d[2])).cyl(0, 0, l / 2, r, r, l, 'z', seg).pop();
}
const arc = (zc: number, yc: number, r: number, a0: number, a1: number, n: number): P2[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [zc + Math.cos(a) * r, yc + Math.sin(a) * r]; });
/** Arch outline over a wheel, rear to front, ending level with height low. */
function archCut(zc: number, yc: number, r: number, low: number, n = 8): P2[] { const a = Math.asin((low - yc) / r); return arc(zc, yc, r, Math.PI - a, a, n); }
/** Guard lip round an arch, standing out from the +X flank. */
function lip(g: Geo, zc: number, yc: number, r0: number, r1: number, low: number, xIn: number, xOut: number, n = 8): void {
  const A = archCut(zc, yc, r0, low, n), B = archCut(zc, yc, r1, low, n);
  for (let i = 0; i < n; i++) {
    const P = (p: P2, x: number): V => [x, p[1], p[0]];
    g.quad(P(A[i + 1], xOut), P(A[i], xOut), P(B[i], xOut), P(B[i + 1], xOut));                                    // face
    g.quad(P(B[i + 1], xIn), P(B[i + 1], xOut), P(B[i], xOut), P(B[i], xIn));                                      // top
    g.quad(P(A[i], xIn), P(A[i], xOut), P(A[i + 1], xOut), P(A[i + 1], xIn));                                      // underside
  }
}

// ---- rust ----
/** Rust creeping along an edge. o is one end, U runs along the edge (full length), W is the way it creeps (unit), counter-clockwise U then W from outside. */
function creep(g: Geo, r: R, o: V, U: V, W: V, h: number, gaps = 0.18): void {
  const L = Math.hypot(...U), n = Math.max(3, Math.round(L / 0.15)), N = unit(cross(U, W));
  const hs = Array.from({ length: n + 1 }, (_, i) => i === 0 || i === n ? 0.02 : r() < gaps ? 0.012 : h * (0.3 + 0.7 * r()));
  const P = (i: number, k: number, off: number): V => [0, 1, 2].map(j => o[j] + (U[j] * i) / n + W[j] * k + N[j] * off) as V;
  for (const [col, f, off] of [[RUST_LT, 1, 0.006], [RUST, 0.62, 0.011]] as const) {
    g.mat(MAT.FLAT, col);
    for (let i = 0; i < n; i++) g.quad(P(i, 0, off), P(i + 1, 0, off), P(i + 1, hs[i + 1] * f, off), P(i, hs[i] * f, off));
  }
}
/** A blistered patch lying on a plane. U and W are unit axes, counter-clockwise from outside. */
function patch(g: Geo, r: R, c: V, U: V, W: V, hu: number, hw: number, hole = false): void {
  const N = unit(cross(U, W)), n = 9, k = Array.from({ length: n }, () => 0.62 + 0.38 * r());
  const layers: [number, number, number][] = [[RUST_LT, 1, 0.006], [RUST, 0.68, 0.011]]; if (hole) layers.push([RUST_DK, 0.34, 0.015]);
  for (const [col, f, off] of layers) {
    const P = (i: number): V => { const a = (i / n) * Math.PI * 2, q = k[i % n] * f; return [0, 1, 2].map(j => c[j] + U[j] * Math.cos(a) * hu * q + W[j] * Math.sin(a) * hw * q + N[j] * off) as V; };
    const m = c.map((v, j) => v + N[j] * off) as V; g.mat(MAT.FLAT, col); for (let i = 0; i < n; i++) g.tri(m, P(i), P(i + 1));
  }
}
/** Rust eating outward from the lip of an arch, on the +X flank. */
function archRust(g: Geo, r: R, zc: number, yc: number, r0: number, low: number, x: number, h: number): void {
  const n = 10, A = archCut(zc, yc, r0, low, n), hs = A.map(() => (r() < 0.25 ? 0.01 : h * (0.35 + 0.65 * r())));
  for (const [col, f, off] of [[RUST_LT, 1, 0.006], [RUST, 0.6, 0.011]] as const) {
    g.mat(MAT.FLAT, col);
    const O = (i: number): V => { const d = Math.hypot(A[i][0] - zc, A[i][1] - yc), q = 1 + (hs[i] * f) / d; return [x + off, yc + (A[i][1] - yc) * q, zc + (A[i][0] - zc) * q]; }, I = (i: number): V => [x + off, A[i][1], A[i][0]];
    for (let i = 0; i < n; i++) g.quad(I(i + 1), I(i), O(i), O(i + 1));
  }
}
const FWD: V = [0, 0, 1], BACK: V = [0, 0, -1], UP: V = [0, 1, 0], DOWN: V = [0, -1, 0], LEFT: V = [1, 0, 0], RIGHT: V = [-1, 0, 0];

// ---- shared bits ----
/** Road tyre with shoulders and a dished steel rim. x is the tyre centre, on the +X side. */
function tyre(g: Geo, x: number, z: number, r: number, w: number, rim: number, cap = 0.6, hub = RUST_DK): void {
  const h = w / 2;
  g.mat(MAT.RUBBER, 0x1b1b1c).cyl(x, r, z, r, r, w - 0.07, 'x', 16, false).cyl(x + h - 0.02, r, z, r, r * 0.9, 0.04, 'x', 16, false).cyl(x - h + 0.02, r, z, r * 0.9, r, 0.04, 'x', 16);
  const st: [number, number, number, number][] = [[h, r * 0.9, 0, 0], [h, r * cap, MAT.RUBBER, 0x202021], [h - 0.045, r * cap * 0.9, MAT.METAL, rim], [h - 0.02, r * 0.26, MAT.METAL, rim], [h + 0.03, r * 0.22, MAT.METAL, hub], [h + 0.03, 0, MAT.METAL, STEEL]];
  for (let k = 1; k < st.length; k++) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2, P = (q: number, s: number[]): V => [x + s[0], r + Math.cos(q) * s[1], z + Math.sin(q) * s[1]];
    g.mat(st[k][2], st[k][3]).tri(P(a, st[k - 1]), P(b, st[k - 1]), P(b, st[k])).tri(P(a, st[k - 1]), P(b, st[k]), P(a, st[k]));
  }
}
function axle(g: Geo, z: number, r: number, half: number): void {
  g.mat(MAT.METAL, FRAME).cyl(0, r, z, 0.055, 0.055, half * 2, 'x', 6).sphere(0.12, r, z, 0.15, 0.15, 0.17, 7, 4);
  g.mirror(() => g.box(half * 0.62, r + 0.1, z, 0.07, 0.05, 1.05));
}
function jerry(g: Geo, x: number, y: number, z: number, col: number, ry = 0): void {
  g.push(x, y, z, 0, ry).mat(MAT.FLAT, col).box(0, 0.22, 0, 0.17, 0.44, 0.34, { bevel: 0.03 }).mat(MAT.METAL, STEEL).box(0, 0.47, -0.04, 0.04, 0.05, 0.2).cyl(0, 0.46, 0.12, 0.03, 0.03, 0.05, 'y', 6).pop();
}
function bag(g: Geo, x: number, y: number, z: number, ry: number, col = 0x9a8a63): void { g.mat(MAT.FLAT, col).box(x, y + 0.075, z, 0.44, 0.15, 0.25, { bevel: 0.055, ry }); }
function whip(g: Geo, x: number, y: number, z: number, len: number, lean = -0.1): void {
  g.push(x, y, z, lean).mat(MAT.FLAT, BLACK).cyl(0, 0.06, 0, 0.035, 0.025, 0.12, 'y', 6).cyl(0, 0.12 + len / 2, 0, 0.012, 0.006, len, 'y', 4, false).pop();
}
function mirrorArm(g: Geo, x: number, y: number, z: number, out: number, h = 0.24): void {
  g.mat(MAT.FLAT, BLACK).box(x + out / 2, y - 0.04, z, out, 0.03, 0.03).box(x + out + 0.05, y + 0.02, z, 0.17, h, 0.07, { bevel: 0.02 }).mat(MAT.GLASS, 0x8a979b).box(x + out + 0.05, y + 0.02, z - 0.04, 0.13, h - 0.05, 0.01);
}
function numberPlate(g: Geo, x: number, y: number, z: number): void {
  const s = Math.sign(z); g.mat(MAT.FLAT, WHITE).box(x, y, z, 0.37, 0.13, 0.015).mat(MAT.FLAT, BLACK); for (let i = 0; i < 6; i++) g.box(x - 0.125 + i * 0.05, y, z + s * 0.01, 0.028, 0.065, 0.006);
}

/** Steel cab on the lower body: glasshouse, roof skin and panes. All sizes on the +X half. */
interface Cab { x0: number; x1: number; y0: number; y1: number; zf: number; zr: number; rf: number; rr: number; }
function glasshouse(g: Geo, c: Cab, paint: number, roof: number): { side: Q; front: Q; back: Q } {
  const F: V = [c.x0, c.y0, c.zf], B: V = [c.x0, c.y0, c.zr], TF: V = [c.x1, c.y1, c.rf], TB: V = [c.x1, c.y1, c.rr];
  const side: Q = [F, B, TB, TF], front: Q = [mx(F), F, TF, mx(TF)], back: Q = [B, mx(B), mx(TB), TB];
  g.mat(MAT.FLAT, paint).quad(...front).quad(...back).quad(mx(TF), TF, TB, mx(TB)).mirror(() => g.quad(...side));
  g.mat(MAT.FLAT, roof).box(0, c.y1 + 0.015, (c.rf + c.rr) / 2, c.x1 * 2 + 0.05, 0.075, c.rf - c.rr + 0.07, { bevel: 0.03 });
  return { side, front, back };
}

// =====================================================================================================
// Ours
// =====================================================================================================

function ute(r: R): Model {
  const g = new Geo(), PAINT = 0xc6c0aa, PALE = 0xd0cbb8, CHALK = 0xb5ae96, ODD = 0x5e7a86, TR = 0.41, FZ = 1.62, RZ = -1.5, X = 0.9;
  const RIM = 0x8b8779, FLOOR = 0.82, T0 = -0.93, T1 = -2.62;
  // frame, axles, sump, tyres
  g.mat(MAT.METAL, FRAME).box(0, 0.6, -0.1, 0.95, 0.2, 4.9).box(0, 0.46, 0.85, 0.5, 0.2, 0.9).box(0, 0.75, FZ, 1.1, 0.4, 1.1).box(0, 0.68, RZ, 1.15, 0.24, 1.1);
  for (const z of [FZ, RZ]) { axle(g, z, TR, 0.7); g.mirror(() => tyre(g, 0.8, z, TR, 0.25, RIM)); }
  g.mat(MAT.METAL, 0x53402f).cyl(-0.62, 0.5, -2.2, 0.04, 0.04, 0.9, 'z', 7).cyl(-0.45, 0.52, -0.6, 0.1, 0.1, 0.6, 'z', 8);

  // cab and front guards, flat flanked, with the arch cut out
  g.mat(MAT.FLAT, PAINT).profile([[-0.88, 0.5], ...archCut(FZ, TR, 0.5, 0.5), [2.3, 0.56], [2.32, 1.0], [2.2, 1.06], [1.0, 1.14], [0.95, 1.18], [-0.88, 1.18]], 0, X * 2);
  // bonnet: raised centre with a chalky, sun-burnt top
  const lid: Q = [[-0.74, 1.05, 2.3], [0.74, 1.05, 2.3], [0.77, 1.17, 1.0], [-0.77, 1.17, 1.0]];
  g.mat(MAT.FLAT, PALE); plate(g, lid, 0.05); g.mat(MAT.FLAT, CHALK); plate(g, sub(lid, 0.2, 0.8, 0.12, 0.9), 0.065);
  // nose: grille, lamps, bumper behind the bull bar
  g.mat(MAT.FLAT, PAINT).box(0, 0.84, 2.35, 1.76, 0.36, 0.2, { bevel: 0.05 }).mat(MAT.FLAT, 0x56544c).box(0, 0.6, 2.38, 1.74, 0.2, 0.26, { bevel: 0.05 });
  g.mat(MAT.FLAT, BLACK).box(0, 0.88, 2.45, 0.92, 0.2, 0.03).mat(MAT.METAL, 0x6d6b64); for (const y of [0.83, 0.93]) g.box(0, y, 2.47, 0.92, 0.025, 0.02);
  g.mat(MAT.LIGHT, 0xfff2cf).box(0.65, 0.89, 2.445, 0.3, 0.16, 0.04).mat(MAT.FLAT, 0x77766c).box(-0.65, 0.89, 2.445, 0.3, 0.16, 0.04);   // the right lamp died years ago
  g.mirror(() => g.mat(MAT.LIGHT, 0xe08a2a).box(0.845, 0.89, 2.4, 0.09, 0.15, 0.07));
  // bull bar: hoops, uprights, channel, winch, spotlights, plate
  g.mat(MAT.METAL, 0x4a4943).box(0, 0.62, 2.6, 1.72, 0.2, 0.12, { bevel: 0.03 });
  g.mirror(() => {
    g.mat(MAT.METAL, 0x4a4943).box(0.42, 0.86, 2.62, 0.05, 0.46, 0.09); bar(g, [0.42, 1.1, 2.6], [0.8, 0.98, 2.52], 0.028); bar(g, [0.8, 0.98, 2.52], [0.86, 0.66, 2.5], 0.028); bar(g, [0.42, 0.88, 2.6], [0.83, 0.84, 2.5], 0.022);
    g.mat(MAT.FLAT, BLACK).cyl(0.24, 1.22, 2.6, 0.1, 0.115, 0.1, 'z', 10).mat(MAT.LIGHT, 0xfff2cf).cyl(0.24, 1.22, 2.655, 0.095, 0.095, 0.015, 'z', 10);
  });
  g.mat(MAT.METAL, 0x4a4943); bar(g, [-0.42, 1.1, 2.62], [0.42, 1.1, 2.62], 0.03); g.mat(MAT.METAL, STEEL).cyl(0, 0.64, 2.67, 0.055, 0.055, 0.34, 'x', 7); numberPlate(g, -0.22, 0.86, 2.68);
  creep(g, r, [-0.86, 0.53, 2.665], [1.72, 0, 0], UP, 0.08);

  // glasshouse: dual cab
  const H = glasshouse(g, { x0: 0.85, x1: 0.67, y0: 1.17, y1: 1.8, zf: 0.98, zr: -0.88, rf: 0.3, rr: -0.74 }, PAINT, CHALK);
  pane(g, H.front, 0.07, 0.93, 0.12, 0.88); pane(g, H.back, 0.14, 0.86, 0.22, 0.84);
  g.mat(MAT.FLAT, BLACK); plate(g, sub(H.front, 0.12, 0.44, 0.06, 0.1), 0.04); plate(g, sub(H.front, 0.52, 0.84, 0.06, 0.1), 0.04);
  let s = 1;
  g.mirror(() => {
    // doors: the left front came off a blue one, the right rear is still in primer
    const front = s > 0 ? ODD : PAINT, rear = s > 0 ? PAINT : PRIMER;
    g.mat(MAT.FLAT, front); plate(g, [[X, 0.56, 0.98], [X, 0.56, 0.1], [X, 1.17, 0.1], [X, 1.17, 0.98]], 0.022); plate(g, sub(H.side, 0.1, 0.475, 0, 0.95), 0.014);
    g.mat(MAT.FLAT, rear); plate(g, [[X, 0.56, 0.07], [X, 0.56, -0.8], [X, 1.17, -0.8], [X, 1.17, 0.07]], 0.022); plate(g, sub(H.side, 0.5, 0.96, 0, 0.95), 0.014);
    g.mat(MAT.FLAT, SEAL); plate(g, [[X, 0.56, 0.1], [X, 0.56, 0.07], [X, 1.17, 0.07], [X, 1.17, 0.1]], 0.006);
    const sd = H.side.map((p): V => [p[0] + 0.014, p[1] + 0.004, p[2]]) as Q; pane(g, sd, 0.2, 0.46, 0.15, 0.84); pane(g, sd, 0.53, 0.88, 0.15, 0.84);
    g.mat(MAT.FLAT, BLACK).box(X + 0.03, 1.07, 0.22, 0.03, 0.035, 0.15).box(X + 0.03, 1.07, -0.66, 0.03, 0.035, 0.15);
    mirrorArm(g, 0.86, 1.3, 0.8, 0.13);
    // lips, side steps, mud flaps
    g.mat(MAT.FLAT, 0x34342f); lip(g, FZ, TR, 0.49, 0.555, 0.5, X - 0.03, X + 0.045); lip(g, RZ, TR, 0.49, 0.555, 0.56, X - 0.03, X + 0.045);
    g.mat(MAT.METAL, STEEL).box(0.92, 0.43, 0.08, 0.16, 0.04, 1.75).mat(MAT.RUBBER, 0x1d1d1d).box(0.8, 0.46, RZ - 0.56, 0.27, 0.34, 0.02);
    // rust: sills, both arches, door bottoms, front guard
    creep(g, r, [X, 0.5, 1.1], [0, 0, -1.96], UP, 0.09); creep(g, r, [X + 0.022, 0.56, 0.96], [0, 0, -0.84], UP, 0.15); creep(g, r, [X + 0.022, 0.56, 0.05], [0, 0, -0.84], UP, 0.13);
    archRust(g, r, FZ, TR, 0.555, 0.52, X, 0.1); archRust(g, r, RZ, TR, 0.555, 0.58, X, 0.14);
    patch(g, r, s > 0 ? [X, 0.93, 2.16] : [X, 0.98, 1.3], BACK, UP, 0.11, 0.06, true);
    s = -1;
  });
  // rust on the bonnet lip and where the roof gutter lets go
  creep(g, r, [-0.72, 1.1, 2.3], [1.44, 0, 0], unit([0, 0.09, -1]), 0.16); patch(g, r, [0.42, 1.873, -0.42], LEFT, BACK, 0.17, 0.12); patch(g, r, [-0.5, 1.873, 0.12], LEFT, BACK, 0.1, 0.13, true);

  // snorkel up the right-hand pillar
  g.mat(MAT.FLAT, BLACK).box(-0.93, 1.05, 1.22, 0.07, 0.12, 0.34, { bevel: 0.02 }); bar(g, [-0.9, 1.1, 1.08], [-0.76, 1.88, 0.36], 0.045, 7); g.box(-0.76, 1.95, 0.37, 0.13, 0.17, 0.14, { bevel: 0.03 });
  // low roof rack with a light bar at the front and a rolled swag
  g.mat(MAT.METAL, STEEL); for (const z of [0.16, -0.24, -0.62]) g.box(0, 1.93, z, 1.26, 0.03, 0.04); g.mirror(() => { g.box(0.62, 1.95, -0.23, 0.035, 0.035, 0.9); for (const z of [0.16, -0.62]) g.box(0.62, 1.89, z, 0.05, 0.07, 0.06); });
  g.mat(MAT.FLAT, BLACK).box(0, 1.99, 0.25, 1.0, 0.09, 0.07).mat(MAT.LIGHT, 0xfff2cf).box(0, 1.99, 0.29, 0.94, 0.055, 0.015);

  // tray: dented steel tub. The left side has met a gatepost.
  const dent = (side: number, z: number, y: number) => side > 0 ? 0.075 * Math.exp(-(((z + 2.12) / 0.2) ** 2) - ((y - 1.18) / 0.17) ** 2) : 0.05 * Math.exp(-(((z + 1.2) / 0.16) ** 2) - ((y - 1.08) / 0.1) ** 2);
  s = 1;
  g.mat(MAT.FLAT, 0x6b675b).box(0, FLOOR - 0.03, (T0 + T1) / 2, 1.62, 0.06, T0 - T1).mat(MAT.FLAT, PAINT).box(0, 1.03, T0 - 0.025, 1.7, 0.48, 0.05);
  g.mat(MAT.FLAT, 0x5b574c); for (let i = 0; i < 6; i++) g.box(-0.5 + i * 0.2, FLOOR + 0.006, -1.78, 0.06, 0.014, 1.6);
  g.mirror(() => {
    const side = s, body = side > 0 ? PAINT : PALE;
    g.mat(MAT.FLAT, body).profile([[T1, 0.62], ...archCut(RZ, TR, 0.5, 0.56), [T0, 0.56], [T0, 0.98], [T1, 0.98]], X - 0.05, 0.1);
    g.box(0.79, 1.06, (T0 + T1) / 2, 0.05, 0.5, T0 - T1); g.mat(MAT.FLAT, FRAME).box(0.825, 0.83, RZ, 0.02, 0.24, 1.1).mat(MAT.FLAT, body);
    const nz = 13, ny = 3, P = (i: number, j: number): V => { const z = T0 + ((T1 - T0) * i) / nz, y = 0.97 + (0.32 * j) / ny; return [X - dent(side, z, y), y, z]; };
    for (let i = 0; i < nz; i++) { for (let j = 0; j < ny; j++) g.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)); const a = P(i, ny), b = P(i + 1, ny); g.quad(a, b, [0.765, 1.29, b[2]], [0.765, 1.29, a[2]]); }
    g.quad([0.8, 0.97, T0], [X, 0.97, T0], [X, 1.29, T0], [0.8, 1.29, T0]).quad([X, 0.97, T1], [0.8, 0.97, T1], [0.8, 1.29, T1], [X, 1.29, T1]);
    // rub rail kinks with the dent
    g.mat(MAT.METAL, 0x57554d); for (let i = 0; i < 4; i++) { const z0 = T0 + ((T1 - T0) * i) / 4, z1 = T0 + ((T1 - T0) * (i + 1)) / 4; bar(g, [X - dent(side, z0, 1.29) - 0.03, 1.31, z0], [X - dent(side, z1, 1.29) - 0.03, 1.31, z1], 0.022, 5); }
    creep(g, r, [X, 0.62, T1 + 0.5], [0, 0, -0.5], UP, 0.17, 0.05); creep(g, r, [X + 0.001, 1.29, T1], [0, 0, 1.6], DOWN, 0.1);
    patch(g, r, [X - (side > 0 ? 0.03 : 0), 1.12, side > 0 ? -1.7 : -2.3], BACK, UP, 0.14, 0.07, true);
    g.mat(MAT.LIGHT, 0xb5231a).box(0.85, 1.05, T1 - 0.03, 0.11, 0.22, 0.03).mat(MAT.LIGHT, 0xd9832b).box(0.85, 0.89, T1 - 0.03, 0.11, 0.08, 0.03);
    s = -1;
  });
  // tailgate off a darker truck, step bumper, plate
  g.mat(MAT.FLAT, 0x9a9077).box(0, 1.02, T1 + 0.01, 1.56, 0.48, 0.06).mat(MAT.FLAT, 0x8a8069).box(0, 1.02, T1 - 0.025, 1.3, 0.26, 0.015).mat(MAT.FLAT, BLACK).box(0, 1.17, T1 - 0.035, 0.2, 0.05, 0.02);
  creep(g, r, [0.76, 0.78, T1 - 0.02], [-1.52, 0, 0], UP, 0.12); patch(g, r, [0.34, 1.0, T1 - 0.033], RIGHT, UP, 0.13, 0.08);
  g.mat(MAT.METAL, 0x57554d).box(0, 0.6, T1 - 0.07, 1.6, 0.14, 0.16, { bevel: 0.03 }).mat(MAT.METAL, STEEL).cyl(0, 0.7, T1 - 0.12, 0.03, 0.03, 0.1, 'y', 6); numberPlate(g, 0.4, 0.62, T1 - 0.16);
  // load: sandbags round the post, cans against the cab, ammunition
  for (const [x, z, a] of [[0.52, -1.2, 1.5], [0.52, -1.66, 1.62], [0.53, -2.1, 1.52], [-0.52, -1.42, 1.6], [-0.54, -1.88, 1.5], [-0.3, -2.38, 0.05], [0.18, -2.4, -0.06]] as const) bag(g, x, FLOOR, z, a, x > 0 ? 0x9a8a63 : 0x8d8060);
  for (const [x, z, a] of [[0.55, -1.42, 1.55], [0.54, -1.88, 1.6], [-0.05, -2.38, 0.02]] as const) bag(g, x, FLOOR + 0.13, z, a, 0xa39470);
  jerry(g, -0.58, FLOOR, -1.13, 0x5f6242); jerry(g, -0.38, FLOOR, -1.13, 0x8b2f22); jerry(g, -0.18, FLOOR, -1.13, 0x5f6242);
  g.mat(MAT.FLAT, 0x55583c).box(0.17, FLOOR + 0.1, -1.1, 0.32, 0.2, 0.17); whip(g, 0.8, 1.13, 1.12, 1.4, -0.16);

  // mount: post on a foot plate, yoke, home-cut shield
  const t = new Geo().mat(MAT.METAL, 0x4a4137).cyl(0, 0.02, 0, 0.24, 0.24, 0.04, 'y', 12).cyl(0, 0.62, 0, 0.055, 0.045, 1.2, 'y', 8).cyl(0, 1.2, 0, 0.075, 0.075, 0.1, 'y', 8);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; bar(t, [Math.sin(a) * 0.21, 0.04, Math.cos(a) * 0.21], [Math.sin(a) * 0.04, 0.46, Math.cos(a) * 0.04], 0.018, 5); }
  t.mat(MAT.METAL, STEEL).box(0, 1.28, 0, 0.26, 0.05, 0.2).mirror(() => t.box(0.115, 1.38, 0, 0.03, 0.2, 0.14).box(0.1, 1.27, 0.24, 0.035, 0.05, 0.4));
  t.mirror(() => {
    const q: Q = [[0.1, 1.08, 0.46], [0.56, 1.08, 0.34], [0.54, 1.76, 0.25], [0.1, 1.84, 0.37]];
    t.mat(MAT.PAINT, GREEN); plate(t, q, 0.014); const b = [q[1], q[0], q[3], q[2]] as Q; t.mat(MAT.METAL, 0x4a4137); plate(t, b, 0.006);
    creep(t, r, lerp(q[0], q[0], 0).map((v, i) => v + [0, 0, 0.015][i]) as V, [0.46, 0, -0.12], unit([0, 0.99, -0.13]), 0.1);
    t.mat(MAT.METAL, STEEL); for (const v of [0.2, 0.85]) for (const u of [0.15, 0.85]) { const p = on(q, u, v); t.box(p[0], p[1], p[2] + 0.018, 0.03, 0.03, 0.02); }
  });
  t.mat(MAT.PAINT, DARK).box(0, 1.17, 0.435, 0.22, 0.18, 0.02);
  // .50 calibre: receiver, jacket, long barrel, spade grips, belt from a can on the left
  const m = new Geo().mat(MAT.METAL, GUN).box(0, 0, -0.12, 0.11, 0.15, 0.62, { bevel: 0.012 }).box(0, 0.085, -0.14, 0.09, 0.03, 0.42).cyl(0, 0.015, 0.33, 0.045, 0.04, 0.3, 'z', 8).cyl(0, 0.015, 0.92, 0.024, 0.019, 0.95, 'z', 8).cyl(0, 0.015, 1.42, 0.032, 0.032, 0.1, 'z', 8).box(0, 0.075, 1.36, 0.012, 0.06, 0.02);
  m.cyl(0, -0.02, 0, 0.03, 0.03, 0.24, 'x', 6).box(0, -0.02, -0.47, 0.2, 0.03, 0.04).mirror(() => m.box(0.09, 0.0, -0.52, 0.03, 0.14, 0.035)).box(-0.08, 0.02, -0.02, 0.06, 0.03, 0.05);
  m.mat(MAT.FLAT, 0x55583c).box(0.24, -0.1, -0.06, 0.17, 0.2, 0.3).mat(MAT.FLAT, BRASS).box(0.12, 0.035, -0.06, 0.14, 0.02, 0.12, { rz: -0.4 });
  return { parts: [{ name: 'hull', geo: g }, { name: 'turret', geo: t, pivot: [0, FLOOR, -1.72] }, { name: 'gun', geo: m, pivot: [0, 1.44, 0], parent: 'turret' }], muzzles: [{ part: 'gun', at: [0, 0.015, 1.49] }], exhaust: [-0.62, 0.5, -2.7] };
}

function utegun(r: R): Model {
  const g = new Geo(), BEIGE = 0xa8946b, SUN = 0xb8a67f, DEEP = 0x978460, TR = 0.42, FZ = 1.6, RZ = -1.55, X = 0.86, DECK = 1.02, T0 = -0.62, T1 = -2.66, TW = 0.94;
  g.mat(MAT.METAL, FRAME).mirror(() => g.box(0.4, 0.66, -0.12, 0.09, 0.17, 5.0)).box(0, 0.62, 1.35, 0.72, 0.42, 1.2).box(0, 0.66, -2.55, 0.8, 0.1, 0.1).box(0, 0.66, -0.9, 0.8, 0.1, 0.1);
  for (const z of [FZ, RZ]) { axle(g, z, TR, 0.7); g.mirror(() => tyre(g, 0.79, z, TR, 0.24, 0xa39a80, 0.62)); }
  g.mat(MAT.METAL, 0x53402f).cyl(0.62, 0.56, -1.05, 0.045, 0.045, 0.7, 'z', 7);

  // square cab and guards
  g.mat(MAT.FLAT, BEIGE).profile([[-0.5, 0.52], [1.0, 0.52], [1.08, 0.86], [1.02, 1.26], [-0.5, 1.26]], 0, X * 2 - 0.06);
  // bonnet stands between separate front guards, as on the old trucks
  g.mat(MAT.FLAT, BEIGE).box(0, 1.03, 1.68, 1.18, 0.42, 1.36);
  const lid: Q = [[-0.6, 1.2, 2.38], [0.6, 1.2, 2.38], [0.68, 1.27, 0.98], [-0.68, 1.27, 0.98]];
  g.mat(MAT.FLAT, SUN); plate(g, lid, 0.055); g.mat(MAT.FLAT, DEEP).box(0, 1.285, 1.5, 0.42, 0.05, 0.5, { bevel: 0.015, rx: 0.05 }).mat(MAT.FLAT, BLACK).box(0, 1.29, 1.755, 0.36, 0.03, 0.02);
  // nose: upright slatted grille and round lamps
  g.mat(MAT.FLAT, DEEP).box(0, 1.0, 2.37, 1.5, 0.38, 0.07, { bevel: 0.015 }).mat(MAT.FLAT, BLACK).box(0, 1.01, 2.41, 0.78, 0.25, 0.02).mat(MAT.FLAT, 0x8d8468); for (let i = 0; i < 7; i++) g.box(-0.33 + i * 0.11, 1.01, 2.425, 0.03, 0.25, 0.02);
  g.mirror(() => g.mat(MAT.METAL, 0x77756c).cyl(0.56, 1.02, 2.42, 0.115, 0.115, 0.04, 'z', 12).mat(MAT.LIGHT, 0xfff2cf).cyl(0.56, 1.02, 2.445, 0.095, 0.095, 0.02, 'z', 12).mat(MAT.LIGHT, 0xe08a2a).box(0.79, 1.06, 2.35, 0.09, 0.09, 0.06));
  // straight steel bumper with a hoop
  g.mat(MAT.METAL, 0x5a4a3a).box(0, 0.68, 2.5, 1.76, 0.17, 0.12).mirror(() => { bar(g, [0.42, 0.74, 2.54], [0.42, 1.24, 2.54], 0.028); g.box(0.6, 0.68, 2.58, 0.05, 0.13, 0.08); }); bar(g, [-0.42, 1.24, 2.54], [0.42, 1.24, 2.54], 0.028); numberPlate(g, 0.2, 0.82, 2.57);
  creep(g, r, [-0.86, 0.6, 2.56], [1.72, 0, 0], UP, 0.13, 0.08);

  const H = glasshouse(g, { x0: 0.8, x1: 0.68, y0: 1.25, y1: 1.88, zf: 0.94, zr: -0.5, rf: 0.6, rr: -0.44 }, BEIGE, SUN);
  pane(g, H.front, 0.07, 0.93, 0.12, 0.88); pane(g, H.back, 0.2, 0.8, 0.24, 0.8);
  g.mat(MAT.FLAT, BLACK); plate(g, sub(H.front, 0.12, 0.42, 0.06, 0.1), 0.035); plate(g, sub(H.front, 0.52, 0.82, 0.06, 0.1), 0.035);
  let s = 1;
  g.mirror(() => {
    // the right guard is a wrecker's-yard one, still red oxide
    const guard = s > 0 ? BEIGE : 0x7b4a3b, x0 = 0.56, x1 = 0.88;
    g.mat(MAT.FLAT, guard).profile([[1.02, 0.6], ...archCut(FZ, TR, 0.5, 0.56), [2.33, 0.62], [2.36, 1.1], [2.26, 1.17], [1.02, 1.2]], (x0 + x1) / 2, x1 - x0);
    g.mat(MAT.FLAT, 0x3a3832); lip(g, FZ, TR, 0.495, 0.54, 0.56, x1 - 0.02, x1 + 0.05);
    const dx = X - 0.03; g.mat(MAT.FLAT, s > 0 ? SUN : BEIGE); plate(g, [[dx, 0.6, 0.9], [dx, 0.6, -0.4], [dx, 1.25, -0.4], [dx, 1.25, 0.9]], 0.024); plate(g, sub(H.side, 0.04, 0.93, 0, 0.95), 0.012);
    const sd = H.side.map((p): V => [p[0] + 0.012, p[1] + 0.003, p[2]]) as Q; pane(g, sd, 0.12, 0.27, 0.14, 0.76); pane(g, sd, 0.33, 0.86, 0.14, 0.84);
    g.mat(MAT.FLAT, BLACK).box(dx + 0.035, 1.14, -0.24, 0.03, 0.035, 0.14).box(dx + 0.03, 0.75, 0.88, 0.03, 0.07, 0.05).box(dx + 0.03, 1.1, 0.88, 0.03, 0.07, 0.05);
    mirrorArm(g, 0.82, 1.48, 0.8, 0.2, 0.3);
    g.mat(MAT.METAL, STEEL).box(0.84, 0.44, 0.2, 0.18, 0.04, 1.1);
    creep(g, r, [dx + 0.024, 0.6, 0.88], [0, 0, -1.26], UP, 0.17); archRust(g, r, FZ, TR, 0.54, 0.6, x1, 0.12); creep(g, r, [x1, 0.62, 2.33], [0, 0, -0.2], UP, 0.13, 0); patch(g, r, [x1, 1.05, 1.16], BACK, UP, 0.1, 0.08, true);
    creep(g, r, [dx + 0.024, 1.245, -0.38], [0, 0, 1.24], DOWN, 0.05);
    s = -1;
  });
  creep(g, r, [-0.58, 1.262, 2.36], [1.16, 0, 0], unit([0, 0.05, -1]), 0.2); patch(g, r, [0.36, 1.955, 0.2], LEFT, BACK, 0.2, 0.14); patch(g, r, [-0.4, 1.955, -0.25], LEFT, BACK, 0.13, 0.12, true);
  // spare snorkel-style ram head and whip on the left guard
  g.mat(MAT.FLAT, BLACK); bar(g, [-0.86, 1.18, 1.1], [-0.78, 1.92, 0.68], 0.04, 7); g.cyl(-0.78, 1.99, 0.67, 0.085, 0.085, 0.14, 'y', 9); whip(g, 0.74, 1.2, 1.12, 1.4, -0.18);

  // flat steel tray: bearers, checker deck, rope rail, low headboard, mudguards
  g.mat(MAT.METAL, 0x54483a); for (const z of [-0.85, -1.4, -1.95, -2.5]) g.box(0, DECK - 0.13, z, 1.74, 0.1, 0.08); g.mirror(() => g.box(0.4, DECK - 0.22, (T0 + T1) / 2, 0.08, 0.1, T0 - T1));
  g.mat(MAT.FLAT, 0x7d7462).box(0, DECK - 0.04, (T0 + T1) / 2, TW * 2, 0.08, T0 - T1).mat(MAT.FLAT, 0x6e6555); for (let i = 0; i < 6; i++) g.box(0, DECK + 0.004, -0.85 - i * 0.32, 1.76, 0.01, 0.05);
  g.mirror(() => {
    g.mat(MAT.FLAT, DEEP).box(TW, DECK - 0.03, (T0 + T1) / 2, 0.035, 0.13, T0 - T1);
    g.mat(MAT.METAL, 0x5e5140); bar(g, [TW + 0.03, DECK - 0.09, T0], [TW + 0.03, DECK - 0.09, T1], 0.016, 5);
    g.mat(MAT.FLAT, 0x3a3832); lip(g, RZ, TR, 0.49, 0.515, 0.46, 0.66, 0.92); g.mat(MAT.RUBBER, 0x1d1d1d).box(0.79, 0.5, RZ - 0.55, 0.26, 0.36, 0.02);
    g.mat(MAT.METAL, 0x5e5140); bar(g, [0.86, DECK, T0 - 0.04], [0.86, 1.78, T0 - 0.04], 0.025, 6);
    creep(g, r, [TW + 0.018, DECK - 0.095, T0], [0, 0, T1 - T0], UP, 0.13, 0.1);
    g.mat(MAT.LIGHT, 0xb5231a).box(0.72, DECK - 0.17, T1 - 0.02, 0.2, 0.1, 0.03).mat(MAT.LIGHT, 0xd9832b).box(0.56, DECK - 0.17, T1 - 0.02, 0.09, 0.1, 0.03);
    // under-tray toolbox
    g.mat(MAT.FLAT, 0x6b665a).box(0.76, 0.75, -0.84, 0.3, 0.26, 0.34).mat(MAT.FLAT, BLACK).box(0.915, 0.8, -0.84, 0.015, 0.04, 0.08);
  });
  g.mat(MAT.METAL, 0x5e5140); for (const y of [1.32, 1.55, 1.78]) bar(g, [-0.86, y, T0 - 0.04], [0.86, y, T0 - 0.04], 0.022, 6); for (const x of [-0.3, 0.3]) bar(g, [x, DECK, T0 - 0.04], [x, 1.78, T0 - 0.04], 0.016, 5);
  creep(g, r, [TW, DECK - 0.09, T1 - 0.001], [-TW * 2, 0, 0], UP, 0.08, 0.1); for (const [x, z, a, b] of [[0.62, -2.35, 0.2, 0.16], [-0.6, -0.95, 0.17, 0.14], [0.1, -2.45, 0.22, 0.09]] as const) patch(g, r, [x, DECK + 0.004, z], LEFT, BACK, a, b, true);
  numberPlate(g, -0.1, DECK - 0.17, T1 - 0.03);
  // rounds: timber crates, one open, loose fibre tubes; strapped blanket roll and water
  const crate = (x: number, y: number, z: number, ry: number, open: boolean) => {
    g.push(x, y, z, 0, ry).mat(MAT.FLAT, TIMBER).box(0, 0.12, 0, 0.3, 0.24, 1.1).mat(MAT.FLAT, 0x68573f); for (const q of [-0.38, 0.38]) g.box(0, 0.125, q, 0.32, 0.26, 0.06);
    if (open) { g.mat(MAT.FLAT, 0x3a3226).box(0, 0.243, 0, 0.24, 0.006, 0.64); for (const q of [-0.06, 0.06]) g.mat(MAT.FLAT, 0x5f6242).cyl(q, 0.235, -0.06, 0.05, 0.05, 0.42, 'z', 8).mat(MAT.FLAT, BRASS).cyl(q, 0.235, 0.22, 0.05, 0.012, 0.16, 'z', 8); }
    g.pop();
  };
  crate(-0.74, DECK, -1.95, 0.02, true); crate(-0.74, DECK, -0.92 - 0.35, -0.02, false); crate(0.75, DECK, -1.35, 0, false); crate(0.75, DECK + 0.25, -1.33, 0.05, false);
  jerry(g, 0.76, DECK, -2.16, 0x5f6242); jerry(g, 0.76, DECK, -2.5, 0x31536b);
  g.mat(MAT.FABRIC, CANVAS).cyl(0, DECK + 0.13, -0.8, 0.12, 0.12, 0.8, 'x', 9);

  // ring and tripod
  const t = new Geo().mat(MAT.METAL, 0x5a4a3a).cyl(0, 0.035, 0, 0.5, 0.5, 0.05, 'y', 20).mat(MAT.METAL, STEEL).cyl(0, 0.08, 0, 0.12, 0.12, 0.1, 'y', 10);
  for (const [x, z] of [[0, 0.42], [0.38, -0.26], [-0.38, -0.26]] as const) { t.mat(MAT.PAINT, DARK); bar(t, [x, 0.06, z], [x * 0.16, 0.86, z * 0.16], 0.035, 7); t.mat(MAT.METAL, STEEL).box(x, 0.075, z, 0.13, 0.04, 0.13); }
  t.mat(MAT.PAINT, GREEN).cyl(0, 0.92, 0, 0.12, 0.1, 0.18, 'y', 10).box(0, 1.03, 0, 0.32, 0.07, 0.36, { bevel: 0.02 }).mirror(() => t.box(0.15, 1.2, 0, 0.045, 0.36, 0.24, { taper: [1, 0.7] }));
  t.mat(MAT.METAL, STEEL).cyl(0.24, 0.98, -0.1, 0.09, 0.09, 0.025, 'x', 10).cyl(0.2, 0.98, -0.1, 0.018, 0.018, 0.12, 'x', 5).box(-0.26, 0.72, -0.34, 0.3, 0.04, 0.26); bar(t, [-0.05, 0.62, -0.1], [-0.26, 0.7, -0.34], 0.02, 5);
  // 106 mm recoilless rifle: long thin tube, fat vented chamber, bell breech, spotting rifle on top
  const m = new Geo().mat(MAT.PAINT, GREEN).cyl(0, 0, 0.86, 0.076, 0.072, 2.1, 'z', 12, false).cyl(0, 0, -0.32, 0.115, 0.115, 0.52, 'z', 12).cyl(0, 0, -0.01, 0.115, 0.076, 0.1, 'z', 12, false);
  m.mat(MAT.METAL, GUN).cyl(0, 0, 1.93, 0.085, 0.085, 0.07, 'z', 12).mat(MAT.FLAT, 0x0d0d0d).cyl(0, 0, 1.972, 0.055, 0.055, 0.012, 'z', 10);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; m.push(0, 0, -0.32, 0, 0, a).mat(MAT.FLAT, 0x151514).box(0.113, 0, 0, 0.012, 0.045, 0.34).pop(); }
  m.mat(MAT.METAL, STEEL).cyl(0, 0, -0.63, 0.13, 0.1, 0.12, 'z', 12).cyl(0, 0, -0.78, 0.16, 0.09, 0.2, 'z', 12).mat(MAT.FLAT, 0x0d0d0d).cyl(0, 0, -0.884, 0.125, 0.125, 0.012, 'z', 12).mat(MAT.METAL, STEEL).cyl(0, 0, 0.02, 0.04, 0.04, 0.36, 'x', 8);
  m.mat(MAT.METAL, GUN).box(0, 0.14, 0.0, 0.05, 0.075, 0.5).cyl(0, 0.145, 0.62, 0.016, 0.014, 0.8, 'z', 6).box(0, 0.1, 0.9, 0.04, 0.09, 0.05).box(0.13, 0.12, -0.12, 0.09, 0.12, 0.2, { bevel: 0.015 }).mat(MAT.GLASS, 0x35566b).cyl(0.13, 0.13, -0.225, 0.03, 0.03, 0.02, 'z', 7);
  m.mat(MAT.FLAT, RUST).cyl(0, 0, 0.42, 0.0785, 0.078, 0.07, 'z', 12, false).mat(MAT.FLAT, RUST_LT).cyl(0, 0, 1.62, 0.0765, 0.076, 0.1, 'z', 12, false);
  return { parts: [{ name: 'hull', geo: g }, { name: 'turret', geo: t, pivot: [0, DECK, -1.58] }, { name: 'gun', geo: m, pivot: [0, 1.37, 0], parent: 'turret' }], muzzles: [{ part: 'gun', at: [0, 0, 2.0] }], exhaust: [0.62, 0.56, -1.45] };
}

function uteaa(r: R): Model {
  const g = new Geo(), SAGE = 0x7c8560, FADE = 0x929975, DEEP = 0x69704f, TR = 0.53, FZ = 1.72, RZ = -1.55, X = 1.0, DECK = 1.3, T0 = 0.92, T1 = -2.86, TW = 1.08;
  g.mat(MAT.METAL, FRAME).mirror(() => g.box(0.42, 0.88, -0.1, 0.1, 0.22, 5.2)).box(0, 0.86, 1.6, 0.8, 0.4, 1.3).box(0, 0.88, -2.7, 0.84, 0.14, 0.12).cyl(0, 0.62, 0.1, 0.09, 0.09, 2.6, 'z', 7);
  for (const z of [FZ, RZ]) { axle(g, z, TR, 0.8); g.mirror(() => { tyre(g, 0.9, z, TR, 0.3, 0x9a4a36, 0.56); g.mat(MAT.METAL, STEEL).cyl(0.62, 0.86, z, 0.075, 0.075, 0.36, 'y', 8); }); }

  // flat-nosed cab: one slab front, short doors over the wheel
  g.mat(MAT.FLAT, SAGE).profile([[1.02, 0.96], ...archCut(FZ, TR, 0.64, 0.96), [2.52, 0.86], [2.6, 1.0], [2.58, 1.62], [1.02, 1.62]], 0, X * 2);
  const H = glasshouse(g, { x0: 0.98, x1: 0.86, y0: 1.61, y1: 2.32, zf: 2.56, zr: 1.03, rf: 2.34, rr: 1.08 }, SAGE, FADE);
  pane(g, H.front, 0.06, 0.485, 0.1, 0.86); pane(g, H.front, 0.515, 0.94, 0.1, 0.86); pane(g, H.back, 0.28, 0.72, 0.3, 0.76);
  g.mat(MAT.FLAT, BLACK); plate(g, sub(H.front, 0.12, 0.36, 0.05, 0.085), 0.04); plate(g, sub(H.front, 0.56, 0.8, 0.05, 0.085), 0.04);
  // face: pressed panel, wide mesh grille, round lamps, heavy bumper, roof beacon
  g.mat(MAT.FLAT, FADE).box(0, 1.3, 2.6, 1.72, 0.5, 0.04, { bevel: 0.012 }).mat(MAT.FLAT, BLACK).box(0, 1.29, 2.625, 0.86, 0.34, 0.02).mat(MAT.FLAT, DEEP); for (let i = 0; i < 5; i++) g.box(0, 1.16 + i * 0.065, 2.64, 0.86, 0.022, 0.02);
  g.mirror(() => g.mat(MAT.METAL, 0x77756c).cyl(0.65, 1.24, 2.635, 0.13, 0.13, 0.05, 'z', 12).mat(MAT.LIGHT, 0xfff2cf).cyl(0.65, 1.24, 2.665, 0.105, 0.105, 0.02, 'z', 12).mat(MAT.LIGHT, 0xe08a2a).box(0.9, 1.47, 2.6, 0.12, 0.07, 0.05).mat(MAT.METAL, STEEL).box(0.5, 0.78, 2.76, 0.07, 0.15, 0.1));
  g.mat(MAT.METAL, 0x5a4a3a).box(0, 0.8, 2.66, 2.0, 0.24, 0.16, { bevel: 0.03 }); numberPlate(g, 0, 0.82, 2.75); creep(g, r, [-0.97, 0.7, 2.742], [1.94, 0, 0], UP, 0.12);
  creep(g, r, [-0.84, 1.06, 2.62], [1.68, 0, 0], UP, 0.13); patch(g, r, [-0.62, 1.49, 2.62], LEFT, UP, 0.16, 0.05, true); patch(g, r, [0.3, 1.51, 2.62], LEFT, UP, 0.14, 0.04);
  let s = 1;
  g.mirror(() => {
    // door: left one is off a yellow council truck
    g.mat(MAT.FLAT, s > 0 ? 0xa98d45 : SAGE); plate(g, [[X, 1.2, 2.2], [X, 1.2, 1.14], [X, 1.61, 1.14], [X, 1.61, 2.2]], 0.022); plate(g, sub(H.side, 0.2, 0.93, 0, 0.94), 0.013);
    const sd = H.side.map((p): V => [p[0] + 0.013, p[1] + 0.002, p[2]]) as Q; pane(g, sd, 0.28, 0.86, 0.12, 0.82);
    g.mat(MAT.FLAT, BLACK).box(X + 0.035, 1.5, 1.28, 0.03, 0.035, 0.15).box(X + 0.03, 1.3, 2.16, 0.03, 0.07, 0.05);
    mirrorArm(g, 0.95, 1.86, 2.34, 0.2, 0.38);
    g.mat(MAT.FLAT, 0x34342f); lip(g, FZ, TR, 0.63, 0.7, 0.96, X - 0.03, X + 0.07); g.mat(MAT.METAL, STEEL).box(0.95, 0.72, 1.0, 0.16, 0.04, 0.26).box(0.95, 0.85, 1.0, 0.04, 0.26, 0.05);
    archRust(g, r, FZ, TR, 0.7, 0.98, X, 0.11); creep(g, r, [X + 0.022, 1.2, 2.18], [0, 0, -1.02], UP, 0.15); patch(g, r, [X, 1.42, 2.4], BACK, UP, 0.1, 0.12, true); creep(g, r, [X, 1.61, 2.21], [0, 0, 0.34], DOWN, 0.08);
    s = -1;
  });
  patch(g, r, [0.5, 2.374, 1.5], LEFT, BACK, 0.24, 0.17); patch(g, r, [-0.45, 2.374, 2.0], LEFT, BACK, 0.18, 0.14, true); creep(g, r, [-0.8, 2.374, 2.33], [1.6, 0, 0], BACK, 0.12);
  g.mat(MAT.FLAT, BLACK).cyl(0.55, 2.4, 2.15, 0.07, 0.07, 0.05, 'y', 8).mat(MAT.LIGHT, 0xe08a2a).cyl(0.55, 2.47, 2.15, 0.06, 0.05, 0.1, 'y', 8);
  // upright exhaust behind the cab on the right, tank and air cleaner below
  g.mat(MAT.METAL, 0x5b3c28).cyl(-0.98, 1.72, 0.97, 0.05, 0.05, 1.5, 'y', 8).mat(MAT.METAL, 0x6b675b).cyl(-0.98, 1.75, 0.97, 0.085, 0.085, 0.6, 'y', 9);
  g.mat(MAT.FLAT, 0x57554a).cyl(0.78, 0.86, 0.25, 0.24, 0.24, 0.8, 'z', 12).mat(MAT.METAL, STEEL).box(0.78, 0.86, 0.45, 0.5, 0.5, 0.04).box(0.78, 0.86, 0.05, 0.5, 0.5, 0.04).mat(MAT.FLAT, DEEP).box(-0.8, 0.86, 0.2, 0.4, 0.4, 0.6, { bevel: 0.03 });

  // flatbed: timber deck on steel bearers, drop sides up, tailgate let down
  g.mat(MAT.METAL, 0x54483a); for (const z of [0.7, -0.2, -0.75, -2.35]) g.box(0, DECK - 0.15, z, 2.0, 0.12, 0.09);
  g.mat(MAT.FLAT, 0x4a4234).box(0, DECK - 0.055, (T0 + T1) / 2, TW * 2, 0.07, T0 - T1); const PLK = [0x85745a, 0x7a6a50, 0x8d7d63, 0x74644b];
  for (let i = 0; i < 9; i++) g.mat(MAT.FLAT, PLK[Math.floor(r() * 4)]).box(-0.95 + i * 0.2375, DECK - 0.01, (T0 + T1) / 2, 0.222, 0.03, T0 - T1 - 0.04);
  g.mat(MAT.FLAT, FADE).box(0, DECK + 0.33, T0, 2.12, 0.66, 0.05).mat(MAT.FLAT, DEEP); for (const x of [-0.7, 0, 0.7]) g.box(x, DECK + 0.33, T0 - 0.035, 0.07, 0.64, 0.03);
  s = 1;
  g.mirror(() => {
    for (const [a, b, col] of [[T0 - 0.03, -0.94, FADE], [-0.99, T1, s > 0 ? SAGE : 0x8a6f58]] as const) {
      const z = (a + b) / 2, L = a - b; g.mat(MAT.FLAT, col).box(TW, DECK + 0.17, z, 0.045, 0.38, L).mat(MAT.FLAT, DEEP).box(TW + 0.028, DECK + 0.1, z, 0.015, 0.05, L - 0.1).box(TW + 0.028, DECK + 0.25, z, 0.015, 0.05, L - 0.1);
      creep(g, r, [TW + 0.0225, DECK - 0.02, a], [0, 0, -L], UP, 0.12); creep(g, r, [TW + 0.0225, DECK + 0.36, b], [0, 0, L], DOWN, 0.09);
    }
    g.mat(MAT.METAL, STEEL); for (const z of [T0 - 0.02, -0.965, T1 + 0.03]) g.box(TW + 0.005, DECK + 0.18, z, 0.07, 0.44, 0.06);
    g.mat(MAT.FLAT, 0x34342f); lip(g, RZ, TR, 0.61, 0.635, 0.62, 0.72, 1.07); g.mat(MAT.RUBBER, 0x1d1d1d).box(0.9, 0.66, RZ - 0.67, 0.32, 0.42, 0.02);
    g.mat(MAT.LIGHT, 0xb5231a).box(0.8, 1.0, T1 + 0.08, 0.2, 0.11, 0.03).mat(MAT.LIGHT, 0xd9832b).box(0.63, 1.0, T1 + 0.08, 0.1, 0.11, 0.03);
    g.mat(MAT.METAL, FRAME).box(0.72, 1.08, T1 + 0.12, 0.4, 0.06, 0.06); s = -1;
  });
  // tailgate hangs down and out on its chains
  g.push(0, DECK - 0.04, T1 - 0.02, 0.18).mat(MAT.FLAT, FADE).box(0, -0.18, 0, 2.0, 0.36, 0.045).mat(MAT.FLAT, DEEP).box(0, -0.12, -0.03, 1.9, 0.05, 0.015).box(0, -0.26, -0.03, 1.9, 0.05, 0.015); creep(g, r, [0.98, -0.35, -0.023], [-1.96, 0, 0], UP, 0.14); g.pop();
  // spare wheel stood against the headboard, ammunition, sandbags
  g.push(-0.5, DECK + 0.46, 0.68, 0.12, Math.PI / 2); g.mat(MAT.RUBBER, 0x1b1b1c).cyl(0, 0, 0, 0.46, 0.46, 0.2, 'x', 16).cyl(0.12, 0, 0, 0.46, 0.4, 0.04, 'x', 16).cyl(-0.12, 0, 0, 0.4, 0.46, 0.04, 'x', 16).mat(MAT.METAL, 0x9a4a36).cyl(0, 0, 0, 0.27, 0.27, 0.29, 'x', 12).mat(MAT.METAL, RUST_DK).cyl(0, 0, 0, 0.09, 0.09, 0.31, 'x', 8).pop();
  for (const [x, y, z] of [[0.4, 0, 0.62], [0.78, 0, 0.62], [0.6, 0.23, 0.6]] as const) g.mat(MAT.FLAT, 0x5f6242).box(x, DECK + 0.115 + y, z, 0.34, 0.22, 0.42).mat(MAT.FLAT, BRASS).box(x, DECK + 0.14 + y, z - 0.215, 0.16, 0.035, 0.01);
  for (const [x, z, a] of [[0.86, -2.3, 1.55], [0.86, -2.66, 1.6], [-0.86, -2.4, 1.5], [0.4, -2.68, 0.05], [-0.1, -2.68, -0.04]] as const) bag(g, x, DECK, z, a);
  jerry(g, -0.92, DECK, -0.02, 0x8b2f22);

  // twin 23 mm: low cross carriage, slewing ring, cheeks, seats, ammunition boxes either side
  const t = new Geo().mat(MAT.METAL, 0x4d4a42).cyl(0, 0.05, 0, 0.42, 0.42, 0.1, 'y', 18).mat(MAT.PAINT, DARK).box(0, 0.05, 0, 0.16, 0.09, 1.5).box(0, 0.05, 0, 1.3, 0.09, 0.16).cyl(0, 0.2, 0, 0.3, 0.24, 0.22, 'y', 14);
  t.mat(MAT.PAINT, GREEN).box(0, 0.36, -0.04, 0.62, 0.12, 0.62, { bevel: 0.025 }).mirror(() => {
    t.mat(MAT.PAINT, GREEN).profile([[-0.3, 0.38], [0.28, 0.38], [0.13, 1.04], [-0.12, 1.04]], 0.3, 0.05);
    t.mat(MAT.PAINT, DARK).box(0.54, 0.86, 0.02, 0.24, 0.36, 0.46, { bevel: 0.02 }).box(0.37, 0.8, 0, 0.12, 0.08, 0.2).mat(MAT.METAL, STEEL).box(0.54, 1.05, 0.02, 0.2, 0.02, 0.4);
    t.mat(MAT.METAL, STEEL); bar(t, [0.24, 0.36, -0.28], [0.3, 0.4, -0.72], 0.025, 5); t.mat(MAT.FLAT, 0x4a3b2c).box(0.3, 0.45, -0.76, 0.32, 0.06, 0.28, { bevel: 0.015 }).box(0.3, 0.63, -0.9, 0.3, 0.26, 0.04, { rx: -0.15 });
  });
  creep(t, r, [-0.3, 0.3, 0.273], [0.6, 0, 0], UP, 0.09);
  // sight on its arm, handwheel
  t.mat(MAT.METAL, STEEL); bar(t, [0.33, 0.95, -0.1], [0.3, 1.28, -0.42], 0.018, 5); t.cyl(0.3, 1.3, -0.44, 0.075, 0.075, 0.02, 'z', 10).cyl(-0.36, 0.72, -0.34, 0.1, 0.1, 0.025, 'z', 10);
  // Barrels rest about 15 degrees up; the view only adds aiming on top of that.
  const m = new Geo(), tilt = -0.26; m.mat(MAT.METAL, STEEL).cyl(0, 0, 0, 0.055, 0.055, 0.66, 'x', 8).push(0, 0, 0, tilt).mat(MAT.PAINT, DARK).box(0, -0.06, 0.05, 0.44, 0.1, 0.8, { bevel: 0.02 });
  m.mirror(() => {
    m.mat(MAT.METAL, GUN).box(0.13, 0.05, -0.08, 0.13, 0.17, 0.95, { bevel: 0.015 }).cyl(0.13, 0.05, 0.6, 0.05, 0.044, 0.42, 'z', 8).cyl(0.13, 0.05, 1.32, 0.029, 0.024, 1.05, 'z', 8).cyl(0.13, 0.05, 1.9, 0.034, 0.06, 0.2, 'z', 9).mat(MAT.FLAT, 0x0d0d0d).cyl(0.13, 0.05, 2.003, 0.045, 0.045, 0.008, 'z', 8);
    m.mat(MAT.FLAT, BRASS).box(0.25, 0.06, 0.02, 0.12, 0.03, 0.18);
  });
  m.mat(MAT.METAL, STEEL).box(0, 0.05, 0.78, 0.36, 0.06, 0.05).pop();
  const c = Math.cos(tilt), n = Math.sin(tilt), at = (x: number): V => [x, 0.05 * c - 2.02 * n, 0.05 * n + 2.02 * c];
  return { parts: [{ name: 'hull', geo: g }, { name: 'turret', geo: t, pivot: [0, DECK, -1.15] }, { name: 'gun', geo: m, pivot: [0, 1.0, 0], parent: 'turret' }], muzzles: [{ part: 'gun', at: at(0.13) }, { part: 'gun', at: at(-0.13) }], exhaust: [-0.98, 2.5, 0.97] };
}

// =====================================================================================================
// Meridian Pact: unmanned vehicles
// =====================================================================================================

/** Pact recognition mark: an open chevron pointing along +v on a face. */
function chevron(g: Geo, q: Q, h = 0.012): void {
  g.mat(MAT.FLAT, ORANGE);
  plate(g, [on(q, 0, 0), on(q, 0.5, 0.58), on(q, 0.5, 1), on(q, 0, 0.42)], h); plate(g, [on(q, 0.5, 0.58), on(q, 1, 0), on(q, 1, 0.42), on(q, 0.5, 1)], h);
}
/** Driving camera pair behind a guard. Faces +Z in local space. */
function eyes(g: Geo, x: number, y: number, z: number, ry = 0): void {
  g.push(x, y, z, 0, ry).mat(MAT.PAINT, GREY_DK).box(0, 0, -0.03, 0.26, 0.13, 0.12, { bevel: 0.02 }).mat(MAT.FLAT, PDARK).box(0, 0, 0.033, 0.21, 0.085, 0.01).mat(MAT.GLASS, 0x3c5a66).cyl(-0.055, 0, 0.042, 0.03, 0.03, 0.014, 'z', 8).mat(MAT.GLASS, 0x5a2320).cyl(0.055, 0, 0.042, 0.022, 0.022, 0.014, 'z', 8).pop();
}
interface Ugv { zf: number; zr: number; x: number; deck: number; /** no wheels: slimmer body with a wider nose, closed belly. The caller hangs the fans on it. */ hover: boolean; }
/** Low sealed hull with nobody in it: wedge nose, flat deck, hybrid power pack at the back. */
function robot(o: Ugv): Geo {
  const g = new Geo(), { zf, zr, x, deck, hover } = o, body = hover ? x - 0.2 : x - 0.4, belly = 0.46, sp = x - 0.02;
  g.mat(MAT.PAINT, GREY_DK).profile([[zr + 0.12, belly + 0.12], [zr + 0.34, belly], [zf - 0.62, belly], [zf - 0.12, belly + 0.3], [zf - 0.2, deck - 0.22], [zr + 0.06, deck - 0.22]], 0, body * 2);
  if (hover) {
    // lit repulsor keel along the belly, cable run and ribs up the lower flank
    g.mat(MAT.RUBBER, 0x222427).box(0, 0.43, (zf + zr) / 2 - 0.1, body * 1.5, 0.1, zf - zr - 1.3, { bevel: 0.02 }).mat(MAT.LIGHT, ARC).box(0, 0.365, (zf + zr) / 2 - 0.1, body * 1.1, 0.05, zf - zr - 1.6);
    g.mirror(() => { g.mat(MAT.PAINT, GREY); for (let z = zr + 0.6; z < zf - 0.7; z += 0.62) g.box(body, 0.68, z, 0.05, 0.36, 0.1, { bevel: 0.015 }); g.mat(MAT.RUBBER, 0x303234); bar(g, [body + 0.03, 0.8, zr + 0.4], [body + 0.03, 0.8, zf - 0.8], 0.025, 5); });
  }
  else {
    const R0 = 0.44; for (const z of [1.62, 0, -1.62]) g.mirror(() => {
      tyre(g, x - 0.16, z, R0, 0.3, 0x55585a, 0.62, PSTEEL); g.mat(MAT.METAL, PSTEEL).box(body + 0.02, R0 + 0.05, z - 0.2, 0.12, 0.13, 0.5, { rx: -0.25 }).cyl(body + 0.03, R0, z, 0.11, 0.11, 0.12, 'x', 8);
    });
  }
  // upper hull: sponsons over the lower body, creased along the shoulder
  const low = deck - 0.24, S0: V = [sp, low, zf - 0.5], S1: V = [sp, low, zr + 0.04], M0: V = [sp, deck - 0.09, zf - 0.62], M1: V = [sp, deck - 0.09, zr + 0.04], D0: V = [sp - 0.17, deck, zf - 0.82], D1: V = [sp - 0.17, deck, zr + 0.12], N: V = [sp - (hover ? 0.18 : 0.36), low - 0.02, zf], NB: V = [sp - (hover ? 0.24 : 0.42), low - 0.2, zf - 0.12], slim = hover ? (sp - 0.17) / 0.62 : 1;
  g.mat(MAT.PAINT, GREY).quad(mx(N), N, D0, mx(D0)).quad(mx(D0), D0, D1, mx(D1)).quad(S1, mx(S1), mx(M1), M1).quad(M1, mx(M1), mx(D1), D1).quad(mx(NB), NB, N, mx(N)).quad(mx(S1), S1, S0, mx(S0)).tri(mx(S0), S0, N).tri(mx(S0), N, mx(N)).quad(mx(S0), S0, NB, mx(NB));
  g.mirror(() => { g.mat(MAT.PAINT, GREY).quad(S0, S1, M1, M0).quad(M0, M1, D1, D0).tri(N, S0, M0).tri(N, M0, D0).tri(NB, S0, N); });
  const nose: Q = [mx(N), N, D0, mx(D0)], side: Q = [S0, S1, M1, M0], L = S0[2] - S1[2];
  // nose: service panel, chevron facing the sky, slit lamps, cameras, bumper and tow eyes
  g.mat(MAT.PAINT, GREY_LT); plate(g, sub(nose, 0.14, 0.86, 0.12, 0.9), 0.02); chevron(g, sub(nose, 0.37, 0.63, 0.26, 0.76).map((p): V => [p[0], p[1] + 0.021, p[2] + 0.008]) as Q);
  eyes(g, 0, low + 0.0, zf + 0.05); g.mirror(() => {
    g.mat(MAT.FLAT, PDARK).box(N[0] - 0.16, low - 0.1, zf - 0.05, 0.3, 0.1, 0.06).mat(MAT.LIGHT, 0xfff0cf).box(N[0] - 0.13, low - 0.1, zf - 0.015, 0.2, 0.035, 0.02);
    g.mat(MAT.METAL, PSTEEL).box(0.36, belly + 0.26, zf - 0.1, 0.06, 0.13, 0.16).mat(MAT.FLAT, 0x8c3a22).box(0.36, belly + 0.24, zf - 0.01, 0.04, 0.08, 0.06);
    // flanks: access panels, handles, chevron, corner cameras
    g.mat(MAT.PAINT, GREY_LT); for (const [a, b] of [[0.09, 0.33], [0.36, 0.6]] as const) plate(g, sub(side, a, b, 0.12, 0.9), 0.016);
    g.mat(MAT.METAL, PDARK); for (const u of [0.21, 0.48]) plate(g, sub(side, u - 0.02, u + 0.02, 0.5, 0.66), 0.03);
    const cu = 0.15 / L; chevron(g, [on(side, 0.72 + cu, 0.02), on(side, 0.72 + cu, 0.98), on(side, 0.72 - cu, 0.98), on(side, 0.72 - cu, 0.02)], 0.014);
    g.mat(MAT.LIGHT, 0xc3241a).box(sp - 0.2, low + 0.08, zr + 0.03, 0.22, 0.045, 0.03);
    g.mat(MAT.METAL, PSTEEL).box(sp - 0.3, deck + 0.02, zf - 1.0, 0.05, 0.05, 0.1).box(sp - 0.3, deck + 0.02, zr + 0.24, 0.05, 0.05, 0.1);
  });
  // tail: radiator louvres, exhaust slot, stop button, rear camera
  g.mat(MAT.FLAT, PDARK).box(0, low + 0.085, zr + 0.03, hover ? 0.44 : 1.0, 0.13, 0.03).mat(MAT.PAINT, GREY_DK); for (let i = 0; i < 3; i++) g.box(0, low + 0.045 + i * 0.042, zr + 0.01, hover ? 0.44 : 1.0, 0.014, 0.02);
  g.mat(MAT.FLAT, 0xb0281c).cyl(sp - 0.42, low + 0.085, zr + 0.02, 0.04, 0.04, 0.05, 'z', 8); eyes(g, 0, low - 0.1, zr + 0.06, Math.PI);
  g.mat(MAT.PAINT, GREY_LT).box(0, deck + 0.05, zr + 0.52, hover ? 1.1 * slim * 0.85 : 1.1, 0.1, 0.66, { bevel: 0.025 }).mat(MAT.FLAT, PDARK); for (let i = 0; i < 5; i++) g.box(0, deck + 0.102, zr + 0.3 + i * 0.11, hover ? 0.9 * slim * 0.85 : 0.9, 0.012, 0.05);
  // battery hatches and deck seams
  g.mirror(() => g.mat(MAT.PAINT, GREY_LT).box(hover ? 0.3 * slim : 0.33, deck + 0.012, zr + 1.17, hover ? 0.52 * slim : 0.58, 0.03, 0.46, { bevel: 0.01 }).mat(MAT.METAL, PDARK).box(hover ? 0.3 * slim : 0.33, deck + 0.035, zr + 1.02, 0.16, 0.02, 0.03));
  g.mat(MAT.FLAT, PDARK); for (const z of [zr + 0.91, zf - 1.12]) g.box(0, deck + 0.003, z, (sp - 0.2) * 2, 0.008, 0.02);
  // two data-link aerials and a satellite puck; the machine is flown from somewhere else
  g.mirror(() => g.mat(MAT.RUBBER, 0x303234).cyl(sp - 0.26, deck + 0.05, zr + 0.36, 0.035, 0.028, 0.1, 'y', 6).cyl(sp - 0.26, deck + 0.62, zr + 0.36, 0.013, 0.007, 1.05, 'y', 4, false));
  return g;
}
const DUCT = { paint: GREY, pale: GREY_LT, dark: GREY_DK };
/** Fan pod at +X on a faired arm from the body side at xi. */
function rotor(g: Geo, xi: number, x: number, y: number, z: number, R: number, h: number, blades = 6): void {
  const a = x - R * 0.94, w = a - xi; g.mat(MAT.PAINT, GREY_DK).box(xi + w / 2, y, z, w + 0.12, h * 0.62, R * 0.95, { bevel: 0.03 }).mat(MAT.PAINT, GREY_LT).box(xi + w / 2, y + h * 0.33, z, w + 0.08, 0.03, R * 0.6);
  g.mat(MAT.METAL, PSTEEL); bar(g, [xi - 0.02, y - 0.28, z], [x - R * 0.9, y - h * 0.3, z], 0.035); g.push(x, y, z); duct(g, R, h, { ...DUCT, blades, seg: 16, tick: Math.PI / 2 }); g.pop();
}
const ring = (t: Geo, r0: number): Geo => t.mat(MAT.METAL, PSTEEL).cyl(0, 0.035, 0, r0, r0 - 0.02, 0.07, 'y', 16);

function scout(): Model {
  const g = robot({ zf: 2.55, zr: -2.4, x: 1.0, deck: 1.16, hover: false }), DECK = 1.16;
  g.mat(MAT.PAINT, GREY_DK).box(0, DECK + 0.04, 0.1, 0.9, 0.08, 0.9, { bevel: 0.025 });
  // lidar drum on the nose, smoke tubes on the shoulders
  g.mat(MAT.METAL, PSTEEL).cyl(0, DECK + 0.05, 1.3, 0.09, 0.08, 0.1, 'y', 9).mat(MAT.FLAT, 0x17191b).cyl(0, DECK + 0.14, 1.3, 0.085, 0.085, 0.08, 'y', 12).mat(MAT.PAINT, GREY_LT).cyl(0, DECK + 0.195, 1.3, 0.09, 0.08, 0.03, 'y', 12);
  g.mirror(() => { for (let i = 0; i < 3; i++) g.push(0.72, DECK + 0.06, 1.0 - i * 0.14, 0.6, 0.5).mat(MAT.METAL, PDARK).cyl(0, 0.06, 0, 0.04, 0.04, 0.18, 'y', 7).pop(); });
  // mast: slim column, yoke, sight block to the right, ammunition to the left
  const t = ring(new Geo(), 0.34); t.mat(MAT.PAINT, GREY).box(0, 0.36, -0.04, 0.3, 0.62, 0.34, { bevel: 0.05, taper: [0.72, 0.78] }).mat(MAT.PAINT, GREY_DK).box(0, 0.7, 0, 0.56, 0.1, 0.38, { bevel: 0.025 }).mirror(() => t.mat(MAT.PAINT, GREY).profile([[-0.19, 0.7], [0.19, 0.7], [0.24, 0.92], [0.06, 1.08], [-0.16, 1.02]], 0.17, 0.06));
  t.mat(MAT.PAINT, GREY_LT).box(-0.36, 0.92, 0.04, 0.26, 0.3, 0.38, { bevel: 0.035 }).mat(MAT.FLAT, PDARK).box(-0.36, 0.92, 0.235, 0.21, 0.24, 0.01).mat(MAT.GLASS, 0x3c5a66).cyl(-0.4, 0.96, 0.245, 0.06, 0.06, 0.02, 'z', 10).mat(MAT.GLASS, 0x5a2320).cyl(-0.31, 0.86, 0.245, 0.035, 0.035, 0.02, 'z', 8);
  t.mat(MAT.PAINT, GREY).box(0.36, 0.9, -0.04, 0.26, 0.3, 0.44, { bevel: 0.035 }).mat(MAT.METAL, PSTEEL).box(0.22, 0.98, 0.0, 0.1, 0.05, 0.14).mat(MAT.RUBBER, 0x303234).cyl(-0.36, 1.13, -0.08, 0.05, 0.04, 0.12, 'y', 8);
  const m = new Geo().mat(MAT.METAL, 0x303234).box(0, 0, -0.04, 0.14, 0.17, 0.72, { bevel: 0.018 }).cyl(0, 0, 0, 0.035, 0.035, 0.34, 'x', 7).cyl(0, 0.01, 0.52, 0.046, 0.042, 0.42, 'z', 8).cyl(0, 0.01, 1.02, 0.026, 0.022, 0.62, 'z', 8).box(0, 0.01, 1.36, 0.07, 0.07, 0.12, { bevel: 0.012 }).mat(MAT.FLAT, 0x101112).cyl(0, 0.01, 1.424, 0.018, 0.018, 0.01, 'z', 6);
  return { parts: [{ name: 'hull', geo: g }, { name: 'turret', geo: t, pivot: [0, DECK + 0.08, 0.1] }, { name: 'gun', geo: m, pivot: [0, 0.92, 0.02], parent: 'turret' }], muzzles: [{ part: 'gun', at: [0, 0.01, 1.44] }], exhaust: [0, 1.0, -2.45] };
}

/** Missile robot: a slim spine slung between four fans, like an outsized drone. */
function hunter(): Model {
  const g = robot({ zf: 2.55, zr: -2.4, x: 0.76, deck: 1.16, hover: true }), DECK = 1.16;
  g.mirror(() => {
    for (const z of [1.55, -1.55]) rotor(g, 0.7, 1.2, 0.96, z, 0.52, 0.34);
    // battery pannier amidships, tying the two arms together
    g.mat(MAT.PAINT, GREY).box(0.8, 0.95, 0, 0.36, 0.4, 1.75, { bevel: 0.06 }).mat(MAT.PAINT, GREY_LT).box(0.985, 0.96, 0, 0.03, 0.24, 1.4, { bevel: 0.01 }).mat(MAT.LIGHT, ARC).box(0.86, 0.735, 0, 0.18, 0.05, 1.5); bolts(g, [1.0, 1.04, -0.6], [1.0, 1.04, 0.6], 4, 0.03);
    g.mat(MAT.FLAT, PDARK); for (let i = 0; i < 4; i++) g.box(1.002, 0.94, -0.24 + i * 0.16, 0.012, 0.14, 0.05);
    g.mat(MAT.METAL, 0x8f9192).box(0.95, 1.145, 0, 0.02, 0.02, 1.6);
  });
  g.mat(MAT.PAINT, GREY_DK).box(0, DECK + 0.04, -0.35, 1.1, 0.08, 1.1, { bevel: 0.025 }).mirror(() => g.mat(MAT.PAINT, GREY_LT).box(0.62, DECK + 0.07, 0.75, 0.32, 0.14, 0.7, { bevel: 0.03 }).mat(MAT.METAL, PDARK).box(0.62, DECK + 0.145, 0.75, 0.05, 0.02, 0.2));
  const t = ring(new Geo(), 0.42); t.mat(MAT.PAINT, GREY).box(0, 0.2, -0.05, 0.62, 0.28, 0.7, { bevel: 0.04, taper: [0.8, 0.8] }).mirror(() => t.profile([[-0.3, 0.2], [0.26, 0.2], [0.14, 0.78], [-0.18, 0.78]], 0.13, 0.07));
  // sight head stands above the middle of the two boxes
  t.mat(MAT.METAL, PSTEEL).box(0, 0.86, -0.16, 0.1, 0.34, 0.12).mat(MAT.PAINT, GREY_LT).box(0, 1.13, -0.08, 0.36, 0.24, 0.34, { bevel: 0.035 }).mat(MAT.FLAT, PDARK).box(0, 1.13, 0.095, 0.3, 0.18, 0.01).mat(MAT.GLASS, 0x3c5a66).cyl(-0.06, 1.14, 0.105, 0.065, 0.065, 0.02, 'z', 10).mat(MAT.GLASS, 0x5a2320).cyl(0.08, 1.12, 0.105, 0.035, 0.035, 0.02, 'z', 8);
  const m = new Geo().mat(MAT.METAL, PSTEEL).cyl(0, 0, 0, 0.06, 0.06, 0.6, 'x', 8), muzzles: { part: string; at: V }[] = [], w = 0.36, h = 0.4, z0 = -0.7, z1 = 0.92;
  for (const x of [0.42, -0.42]) {
    m.mat(MAT.PAINT, GREY_LT).box(x, 0.02, (z0 + z1) / 2, w, h, z1 - z0, { bevel: 0.035 }).mat(MAT.PAINT, GREY_DK); for (const z of [-0.45, 0.62]) m.box(x, 0.02, z, w + 0.035, h + 0.035, 0.08, { bevel: 0.035 });
    m.mat(MAT.FLAT, PDARK).box(x, 0.02, z1 + 0.003, w - 0.07, h - 0.07, 0.02).mat(MAT.FLAT, 0xb3b1a6).cyl(x, 0.02, z1 + 0.018, 0.13, 0.13, 0.02, 'z', 12).mat(MAT.FLAT, 0x8d8b82).box(x, 0.02, z1 + 0.032, 0.24, 0.02, 0.01).box(x, 0.02, z1 + 0.032, 0.02, 0.24, 0.01);
    m.mat(MAT.METAL, PDARK).cyl(x, 0.02, z0 - 0.02, 0.12, 0.12, 0.05, 'z', 10); muzzles.push({ part: 'gun', at: [x, 0.02, z1 + 0.05] });
  }
  m.mirror(() => chevron(m, [[0.6, -0.1, 0.1], [0.6, 0.14, 0.1], [0.6, 0.14, 0.34], [0.6, -0.1, 0.34]]));
  return { parts: [{ name: 'hull', geo: g }, { name: 'turret', geo: t, pivot: [0, DECK + 0.08, -0.35] }, { name: 'gun', geo: m, pivot: [0, 0.68, 0], parent: 'turret' }], muzzles, exhaust: [0, 1.0, -2.45] };
}

/** Flak robot: two large fans on the beam carry the weight of the turret, two small thrusters at the tail push it along. */
function flak(): Model {
  const DECK = 1.22, g = robot({ zf: 2.75, zr: -2.7, x: 0.88, deck: DECK, hover: true });
  g.mirror(() => {
    rotor(g, 0.8, 1.49, 0.98, -0.2, 0.7, 0.4, 8);
    // swept strakes fore and aft of the fan, lit along the lower edge
    for (const [z0, z1] of [[2.1, 0.5], [-0.95, -2.3]] as const) { g.mat(MAT.PAINT, GREY_LT).profile([[z0, 1.0], [z1, 1.0], [z1, 0.86], [z0, 0.86]], 0.97, 0.34, { inset: z => z === 2.1 || z === -2.3 ? 0.1 : 0 }); g.mat(MAT.LIGHT, ARC).box(0.99, 0.845, (z0 + z1) / 2, 0.14, 0.03, z0 - z1 - 0.3); g.mat(MAT.METAL, 0x8f9192).box(1.06, 1.005, (z0 + z1) / 2, 0.05, 0.02, z0 - z1 - 0.3); bolts(g, [0.94, 1.01, z0 - 0.2], [0.94, 1.01, z1 + 0.2], 4, 0.03); }
    g.push(1.08, 1.0, -2.5, Math.PI / 2); duct(g, 0.32, 0.4, { ...DUCT, blades: 5, seg: 12, back: 'vanes' }); g.pop(); g.mat(MAT.PAINT, GREY_DK).box(0.86, 0.98, -2.45, 0.2, 0.18, 0.26);
  });
  g.mat(MAT.PAINT, GREY_DK).box(0, DECK + 0.05, -0.2, 1.3, 0.1, 1.4, { bevel: 0.03 }).mirror(() => { for (let i = 0; i < 3; i++) g.push(0.66, DECK + 0.03, 1.25 - i * 0.14, 0.6, 0.5).mat(MAT.METAL, PDARK).cyl(0, 0.06, 0, 0.04, 0.04, 0.18, 'y', 7).pop(); });
  // turret: faceted centre block, guns outboard on trunnions, radar panel upright at the back
  const t = ring(new Geo(), 0.56); t.mat(MAT.PAINT, GREY).profile([[-0.66, 0.07], [0.56, 0.07], [0.7, 0.26], [0.36, 0.66], [-0.5, 0.72], [-0.72, 0.4]], 0, 0.84, { inset: (_z, y) => y > 0.6 ? 0.12 : y < 0.1 ? 0.06 : 0 });
  t.mat(MAT.PAINT, GREY_LT).box(0, 0.71, -0.16, 0.5, 0.04, 0.46, { bevel: 0.015 });
  t.mat(MAT.METAL, PSTEEL).box(0, 0.86, -0.42, 0.16, 0.34, 0.16).push(0, 1.24, -0.36, -0.2).mat(MAT.PAINT, GREY_LT).box(0, 0, 0, 0.86, 0.56, 0.12, { bevel: 0.035 }).mat(MAT.FLAT, 0x3f4446).box(0, 0, 0.064, 0.76, 0.46, 0.012).mat(MAT.FLAT, 0x505659); for (let i = 0; i < 4; i++) t.box(0, -0.15 + i * 0.1, 0.073, 0.72, 0.012, 0.008);
  t.mat(MAT.METAL, PDARK); for (let i = 0; i < 4; i++) t.box(-0.27 + i * 0.18, 0, -0.075, 0.06, 0.4, 0.04); t.pop();
  t.mat(MAT.PAINT, GREY_DK).box(0, 0.42, 0.62, 0.32, 0.26, 0.16, { bevel: 0.025 }).mat(MAT.GLASS, 0x3c5a66).cyl(-0.06, 0.43, 0.71, 0.06, 0.06, 0.02, 'z', 10).mat(MAT.GLASS, 0x5a2320).cyl(0.08, 0.43, 0.71, 0.035, 0.035, 0.02, 'z', 8);
  const tilt = -0.2, m = new Geo().mat(MAT.METAL, PSTEEL).cyl(0, 0, 0, 0.075, 0.075, 1.12, 'x', 9).push(0, 0, 0, tilt);
  m.mirror(() => {
    m.mat(MAT.PAINT, GREY).box(0.6, 0, 0.02, 0.24, 0.32, 0.92, { bevel: 0.04 }).mat(MAT.METAL, 0x303234).cyl(0.6, 0.02, 0.62, 0.06, 0.055, 0.32, 'z', 9).cyl(0.6, 0.02, 1.2, 0.036, 0.03, 0.9, 'z', 8).cyl(0.6, 0.02, 1.68, 0.05, 0.05, 0.16, 'z', 8).mat(MAT.FLAT, 0x101112).cyl(0.6, 0.02, 1.763, 0.028, 0.028, 0.01, 'z', 7);
    // one short-range missile tube over each gun
    m.mat(MAT.PAINT, GREY_LT).cyl(0.6, 0.27, 0.05, 0.085, 0.085, 1.35, 'z', 10).mat(MAT.FLAT, 0xb3b1a6).cyl(0.6, 0.27, 0.73, 0.07, 0.07, 0.02, 'z', 10).mat(MAT.METAL, PSTEEL).box(0.6, 0.18, -0.2, 0.1, 0.08, 0.08).box(0.6, 0.18, 0.3, 0.1, 0.08, 0.08);
  }).pop();
  const c = Math.cos(tilt), n = Math.sin(tilt), at = (x: number): V => [x, 0.02 * c - 1.78 * n, 0.02 * n + 1.78 * c];
  return { parts: [{ name: 'hull', geo: g }, { name: 'turret', geo: t, pivot: [0, DECK + 0.1, -0.2] }, { name: 'gun', geo: m, pivot: [0, 0.46, 0], parent: 'turret' }], muzzles: [{ part: 'gun', at: at(0.6) }, { part: 'gun', at: at(-0.6) }], exhaust: [0, 1.05, -2.75] };
}

export const models: Record<string, (r: () => number) => Model> = { ute, utegun, uteaa, ute_e: scout, utegun_e: hunter, uteaa_e: flak };
