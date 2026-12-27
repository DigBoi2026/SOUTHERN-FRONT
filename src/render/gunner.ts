// The roof gunner: an Australian soldier from the waist up, in a slouch hat, hands on the spade grips of a .50 cal; plus the gun, its ring and the hatch lid.
// Waist at y = 0, facing +Z, left is +X. About 10% over life size so that he reads from the game camera.
import { Geo, MAT } from './kit';

type V = [number, number, number];
interface Ring { c: V; a: number; b: number; }
const { FABRIC, FLAT, METAL, GLASS, PAINT } = MAT;
const CAMO = [0x8b8660, 0x646c44, 0xa39a72, 0x6d563a], SKIN = 0xc98a62, BURNT = 0xc47455, STUBBLE = 0xa97250, WEB = 0x6f6846, WEB_D = 0x4b4731, FELT = 0xc2a36c, FELT_D = 0x9a7d4e, PUG = 0x6b5230, PUG_L = 0xdcc795;
/** Height of the gun's bore line, and where the grips are, in ring space. */
const BORE = 0.43, GRIP_Z = 0.33, BACK = -0.06;
export const ROOFGUN_MUZZLE: V = [0, BORE + 0.01, 1.87];

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** Tube through elliptical rings: a across (X), b the other way. A palette gives each facet its own blotch. */
function tube(g: Geo, m: number, col: number | number[], rs: Ring[], seg: number, capA = false, capB = false, seed = 0): void {
  const P = rs.map((r, i) => {
    const t = unit(sub(rs[Math.min(rs.length - 1, i + 1)].c, rs[Math.max(0, i - 1)].c)); let u: V = [1 - t[0] * t[0], -t[0] * t[1], -t[0] * t[2]]; if (Math.hypot(...u) < 0.2) u = [-t[1] * t[0], 1 - t[1] * t[1], -t[1] * t[2]]; u = unit(u); const v = cross(t, u);
    return Array.from({ length: seg }, (_, k) => { const a = (k / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), n = unit([(u[0] * c) / r.a + (v[0] * s) / r.b, (u[1] * c) / r.a + (v[1] * s) / r.b, (u[2] * c) / r.a + (v[2] * s) / r.b]); return { p: [0, 1, 2].map(q => r.c[q] + u[q] * c * r.a + v[q] * s * r.b) as V, n }; });
  });
  for (let j = 0; j < rs.length - 1; j++) for (let k = 0; k < seg; k++) {
    const h = Math.sin((j + 1) * 12.99 + k * 78.23 + seed * 37.7) * 43758.5, f = h - Math.floor(h); g.mat(m, Array.isArray(col) ? col[f < 0.34 ? 0 : f < 0.6 ? 1 : f < 0.82 ? 2 : 3] : col);
    const a = P[j][k], b = P[j][(k + 1) % seg], c = P[j + 1][(k + 1) % seg], d = P[j + 1][k]; g.tri(a.p, b.p, c.p, a.n, b.n, c.n).tri(a.p, c.p, d.p, a.n, c.n, d.n);
  }
  g.mat(m, Array.isArray(col) ? col[0] : col);
  for (let k = 1; k < seg - 1; k++) { if (capA) g.tri(P[0][0].p, P[0][k + 1].p, P[0][k].p); if (capB) { const q = P[rs.length - 1]; g.tri(q[0].p, q[k].p, q[k + 1].p); } }
}
const rod = (g: Geo, m: number, col: number, a: V, b: V, r: number, seg = 4) => tube(g, m, col, [{ c: a, a: r, b: r }, { c: b, a: r, b: r }], seg, true, true);

/** Slouch hat, sweatband at the origin. The left side of the brim is pinned up against the crown, badge on it. */
function slouchHat(g: Geo): void {
  const N = 20, C = 12, A = 0.1, B = 0.122, H = 0.15;
  // crown: slightly tapered, with a fore-and-aft crease and a pinched front
  const crown = (t: number, k: number): V => { const a = (k / C) * Math.PI * 2, s = 1 - 0.13 * t * t; let x = Math.cos(a) * A * s; const z = Math.sin(a) * B * s; if (z > 0.04) x *= 1 - 0.28 * t * (z / B); return [x, t * H + (t === 1 ? -0.012 * (z / B) : 0), z]; };
  const ring = (y0: number, y1: number, out: number, col: number) => { g.mat(FABRIC, col); for (let k = 0; k < C; k++) { const P = (y: number, i: number): V => { const p = crown(y / H, i); return [p[0] * out, p[1], p[2] * out]; }; g.quad(P(y0, k + 1), P(y0, k), P(y1, k), P(y1, k + 1)); } };
  ring(0, H, 1, FELT); ring(0.0, 0.052, 1.06, PUG); ring(0.018, 0.034, 1.085, PUG_L);
  for (let k = 0; k < C; k++) { const a = crown(1, k), b = crown(1, k + 1), d = (p: V): V => [p[0] * 0.4, H - 0.034, p[2] * 0.66]; g.mat(FABRIC, FELT).quad(b, a, [a[0] * 0.8, a[1] + 0.006, a[2] * 0.86], [b[0] * 0.8, b[1] + 0.006, b[2] * 0.86]).mat(FABRIC, FELT_D).quad([b[0] * 0.8, b[1] + 0.006, b[2] * 0.86], [a[0] * 0.8, a[1] + 0.006, a[2] * 0.86], d(a), d(b)).tri(d(b), d(a), [0, H - 0.036, 0]); }
  // brim: flat with a gentle dip front and back; folds up towards +X
  const brim = (t: number, k: number, lift: number): V => {
    const a = (k / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = Math.min(1, Math.max(0, (c - 0.3) / 0.5)), w = q * q * (3 - 2 * q);
    const flat: V = [c * (A + 0.13 * t), 0.006 - 0.02 * t * s * s + 0.014 * t * t * c * c, s * (B + 0.135 * t)], up: V = [c * A * 1.1 + 0.012 + 0.016 * Math.sin(t * Math.PI), 0.004 + 0.168 * t, s * (B * 1.12 + 0.03 * t)], p = mix(flat, up, w); return [p[0] + lift * w, p[1] - lift * (1 - w), p[2]];
  };
  for (let k = 0; k < N; k++) for (const [t0, t1] of [[0, 0.5], [0.5, 1]]) {
    g.mat(FABRIC, t1 === 1 ? 0xcdb07a : FELT).quad(brim(t0, k + 1, 0), brim(t0, k, 0), brim(t1, k, 0), brim(t1, k + 1, 0)); const up = Math.cos(((k + 0.5) / N) * Math.PI * 2) > 0.55; g.mat(FABRIC, up ? 0xb39560 : FELT_D).quad(brim(t0, k, 0.006), brim(t0, k + 1, 0.006), brim(t1, k + 1, 0.006), brim(t1, k, 0.006));
  }
  // rising sun badge on the turned-up side
  const bx = A * 1.1 + 0.034; g.mat(METAL, 0xe0b23c); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI, b = ((i + 0.8) / 6) * Math.PI; g.tri([bx, 0.075, 0], [bx, 0.075 + Math.sin(a) * 0.055, -Math.cos(a) * 0.055], [bx, 0.075 + Math.sin(b) * 0.055, -Math.cos(b) * 0.055]); } g.box(bx, 0.07, 0, 0.008, 0.014, 0.075);
}

export function gunnerGeo(): Geo {
  const g = new Geo();
  // shirt
  tube(g, FABRIC, CAMO, [{ c: [0, -0.06, 0], a: 0.165, b: 0.115 }, { c: [0, 0.1, 0.002], a: 0.172, b: 0.12 }, { c: [0, 0.27, 0.008], a: 0.2, b: 0.134 }, { c: [0, 0.4, 0], a: 0.208, b: 0.118 }, { c: [0, 0.465, -0.012], a: 0.155, b: 0.092 }, { c: [0, 0.505, -0.012], a: 0.072, b: 0.07 }], 10, false, true, 3);
  tube(g, FABRIC, CAMO[1], [{ c: [0, 0.485, -0.01], a: 0.086, b: 0.084 }, { c: [0, 0.525, -0.018], a: 0.078, b: 0.074 }], 8);
  // chest webbing: carrier, magazine pouches, straps, radio, drink pouch behind
  g.mat(FABRIC, WEB).box(0, 0.25, 0.128, 0.29, 0.27, 0.05, { taper: [0.8, 1] }).box(0, 0.25, -0.132, 0.29, 0.3, 0.05, { taper: [0.85, 1] }).box(0, 0.09, 0, 0.375, 0.075, 0.262);
  g.mirror(() => g.mat(FABRIC, WEB).box(0.105, 0.435, 0.075, 0.05, 0.02, 0.15, { rx: 0.75 }).box(0.105, 0.44, -0.075, 0.05, 0.02, 0.17, { rx: -0.5 }));
  for (const x of [-0.092, 0, 0.092]) g.mat(FABRIC, 0x7f7852).box(x, 0.19, 0.172, 0.08, 0.13, 0.045); g.mat(FABRIC, WEB_D).box(0, 0.245, 0.176, 0.272, 0.03, 0.05);
  g.mat(FLAT, 0x23241f).box(0.115, 0.34, 0.165, 0.055, 0.12, 0.04); rod(g, FLAT, 0x23241f, [0.13, 0.39, 0.16], [0.17, 0.62, 0.1], 0.005, 3); g.mat(FABRIC, WEB_D).box(0, 0.26, -0.18, 0.18, 0.24, 0.05);
  // arms: rolled sleeves, bare forearms, fists on the grips
  const arm = (s: number) => {
    const S: V = [s * 0.2, 0.425, -0.005], E: V = [s * 0.292, 0.235, 0.155], W: V = [s * 0.112, BORE - 0.012, GRIP_Z - BACK - 0.055], at = (k: number) => mix(S, E, k), fo = (k: number) => mix(E, W, k);
    tube(g, FABRIC, CAMO, [{ c: [s * 0.165, 0.45, -0.005], a: 0.05, b: 0.055 }, { c: at(0.12), a: 0.07, b: 0.074 }, { c: at(0.55), a: 0.064, b: 0.066 }, { c: at(0.86), a: 0.06, b: 0.06 }], 6, true, false, s + 5);
    tube(g, FABRIC, 0xa8a07a, [{ c: at(0.76), a: 0.068, b: 0.068 }, { c: at(0.92), a: 0.069, b: 0.069 }], 6, true, true);
    tube(g, FLAT, SKIN, [{ c: at(0.88), a: 0.05, b: 0.05 }, { c: E, a: 0.052, b: 0.052 }, { c: fo(0.3), a: 0.05, b: 0.052 }, { c: fo(0.98), a: 0.031, b: 0.034 }], 6);
    g.mat(FLAT, BURNT).box(s * 0.096, BORE - 0.002, GRIP_Z - BACK - 0.008, 0.066, 0.1, 0.08, { taper: [0.86, 0.86] }).box(s * 0.066, BORE + 0.03, GRIP_Z - BACK - 0.03, 0.05, 0.026, 0.03);
    if (s > 0) tube(g, FLAT, 0x1d1d1b, [{ c: fo(0.82), a: 0.041, b: 0.043 }, { c: fo(0.92), a: 0.04, b: 0.042 }], 6, true, true);
  };
  arm(1); arm(-1);
  g.mat(FLAT, 0x20356e).box(0.29, 0.372, 0.04, 0.03, 0.045, 0.07, { rz: 0.45, rx: -0.6 });   // flag patch on the left sleeve
  // neck and head, chin a little down over the sights
  tube(g, FLAT, BURNT, [{ c: [0, 0.48, -0.014], a: 0.062, b: 0.064 }, { c: [0, 0.665, -0.006], a: 0.058, b: 0.07 }], 8);
  g.push(0, 0.555, 0.012, 0.07);
  tube(g, FLAT, STUBBLE, [{ c: [0, -0.012, 0.045], a: 0.036, b: 0.04 }, { c: [0, 0.018, 0.028], a: 0.063, b: 0.076 }, { c: [0, 0.06, 0.012], a: 0.077, b: 0.095 }], 8, true);
  tube(g, FLAT, SKIN, [{ c: [0, 0.06, 0.012], a: 0.077, b: 0.095 }, { c: [0, 0.105, 0.004], a: 0.084, b: 0.105 }, { c: [0, 0.165, 0], a: 0.086, b: 0.11 }, { c: [0, 0.215, 0], a: 0.082, b: 0.105 }], 8);
  g.mat(FLAT, BURNT).tri([-0.02, 0.075, 0.1], [0.02, 0.075, 0.1], [0, 0.084, 0.142]).tri([0.02, 0.075, 0.1], [0, 0.145, 0.106], [0, 0.084, 0.142]).tri([-0.02, 0.075, 0.1], [0, 0.084, 0.142], [0, 0.145, 0.106]);
  g.mat(FLAT, 0x8a5a34).box(0, 0.064, 0.107, 0.062, 0.016, 0.018).mat(FLAT, 0x7d3f33).box(0, 0.044, 0.1, 0.044, 0.009, 0.01);
  g.mirror(() => { g.mat(GLASS, 0x141a20).box(0.038, 0.13, 0.102, 0.064, 0.042, 0.022, { ry: 0.35 }); }); g.mat(FLAT, 0x151515).box(0.087, 0.14, 0.035, 0.008, 0.014, 0.13);
  g.mat(FLAT, BURNT).box(0.092, 0.115, -0.008, 0.022, 0.058, 0.036, { ry: -0.3 });
  // headset over the right ear, boom to the mouth, band behind the head; chin strap
  g.mat(FLAT, 0x26271f).cyl(-0.1, 0.112, -0.004, 0.044, 0.04, 0.038, 'x', 7).box(0, 0.12, -0.112, 0.15, 0.018, 0.012); rod(g, FLAT, 0x26271f, [-0.1, 0.09, 0.02], [-0.03, 0.035, 0.12], 0.006, 3);
  g.mirror(() => { g.mat(FLAT, 0x5a3a22).quad([0.09, 0.2, 0.03], [0.09, 0.2, 0.046], [0.072, 0.03, 0.05], [0.072, 0.03, 0.032]).quad([0.072, 0.03, 0.032], [0.072, 0.03, 0.05], [0, -0.018, 0.06], [0, -0.018, 0.04]); });
  tube(g, FLAT, 0x6b4a2c, [{ c: [0, 0.075, -0.028], a: 0.076, b: 0.082 }, { c: [0, 0.19, -0.012], a: 0.09, b: 0.106 }], 8);   // hair at the back and sides
  g.push(0, 0.182, 0.002, -0.05, 0, 0.05); slouchHat(g); g.pop().pop();
  return g;
}

/** Ring round a hatch of radius r with a .50 cal on a pintle in front. Origin at the ring's centre, on the roof or on a collar of height lift. */
export function roofgunGeo(r: number, lift = 0): Geo {
  const g = new Geo(), dark = 0x2b2c2a, steel = 0x44453d, body = 0x6a6a4c, z0 = GRIP_Z, p = r + 0.17, N = 18, o = r + 0.06;
  const at = (k: number, q: number, y: number): V => { const a = (k / N) * Math.PI * 2; return [Math.sin(a) * q, y, Math.cos(a) * q]; };
  for (let k = 0; k < N; k++) g.mat(METAL, steel).quad(at(k, o, -0.05), at(k + 1, o, -0.05), at(k + 1, o, 0.05), at(k, o, 0.05)).quad(at(k, o, 0.05), at(k + 1, o, 0.05), at(k + 1, r, 0.05), at(k, r, 0.05)).mat(FLAT, 0x0c0c0b).quad(at(k + 1, r, 0.02), at(k, r, 0.02), at(k, r, 0.05), at(k + 1, r, 0.05)).tri([0, 0.02, 0], at(k, r, 0.02), at(k + 1, r, 0.02));
  if (lift) g.mat(PAINT, 0x74724f).cyl(0, -0.03 - lift / 2, 0, o + 0.05, o + 0.01, lift + 0.06, 'y', 16);
  g.mat(PAINT, body).box(0, 0.035, r + 0.12, 0.2, 0.07, 0.26, { bevel: 0.015 }).mat(METAL, steel).cyl(0, 0.19, p, 0.042, 0.032, 0.28, 'y', 8).box(0, BORE - 0.09, p + 0.02, 0.17, 0.03, 0.3); g.mirror(() => g.box(0.075, BORE - 0.05, p + 0.02, 0.018, 0.1, 0.16));
  // receiver, feed cover, jacket, barrel, flash hider, sights
  g.mat(METAL, dark).box(0, BORE, z0 + 0.34, 0.105, 0.15, 0.6, { bevel: 0.012 }).box(0, BORE + 0.085, z0 + 0.36, 0.09, 0.03, 0.34).cyl(0, BORE + 0.01, z0 + 0.77, 0.05, 0.045, 0.28, 'z', 8).cyl(0, BORE + 0.01, z0 + 1.17, 0.028, 0.024, 0.58, 'z', 8, false).cyl(0, BORE + 0.01, 1.8, 0.04, 0.046, 0.14, 'z', 8);
  g.box(0, BORE + 0.12, z0 + 0.12, 0.05, 0.05, 0.012).box(0, BORE + 0.075, z0 + 0.88, 0.012, 0.05, 0.02).box(-0.075, BORE + 0.02, z0 + 0.3, 0.05, 0.022, 0.03);
  // spade grips and trigger
  g.mat(METAL, steel).box(0, BORE + 0.062, z0 + 0.012, 0.2, 0.018, 0.05).box(0, BORE - 0.06, z0 + 0.012, 0.2, 0.018, 0.05).box(0, BORE, z0 + 0.03, 0.05, 0.05, 0.03); g.mirror(() => g.mat(FLAT, 0x3d2c1c).cyl(0.092, BORE, z0, 0.018, 0.018, 0.13, 'y', 6));
  // ammunition can on the left with the belt running in
  g.mat(PAINT, 0x5d6040).box(0.185, BORE - 0.01, z0 + 0.36, 0.15, 0.15, 0.27, { bevel: 0.012 }).mat(METAL, steel).box(0.1, BORE - 0.1, z0 + 0.36, 0.06, 0.03, 0.12).mat(METAL, 0xc99a3c).box(0.1, BORE + 0.075, z0 + 0.38, 0.15, 0.022, 0.11, { rz: -0.12 });
  return g;
}

/** Hatch lid. Origin on the hinge at the back; closed it lies forward over a hole of radius r. */
export function lidGeo(r: number): Geo {
  const g = new Geo(), z = r + 0.05; g.mat(PAINT, 0x74724f).cyl(0, 0.012, z, r + 0.025, r + 0.005, 0.045, 'y', 16);
  g.mat(PAINT, 0x5b5a3f).cyl(0, -0.012, z, r - 0.05, r - 0.03, 0.02, 'y', 12).mat(METAL, 0x3a3b36).box(0, 0.045, z, 0.2, 0.024, 0.03).box(0, 0.045, z + r * 0.6, 0.1, 0.022, 0.04).cyl(0, 0, 0, 0.026, 0.026, 0.28, 'x', 8).box(0, 0.015, 0.06, 0.2, 0.025, 0.14);
  return g;
}
/** Where the man and the lid's hinge sit, from the ring's centre. */
export const GUNNER_AT: V = [0, 0, BACK], lidAt = (r: number): V => [0, 0.068, -r - 0.05];

// ---- the Pact's man: sealed grey armour, no face to see, and a twin-rail repeater behind a shield
const PLATE = 0x7c8388, PLATE_D = 0x4f575c, SUIT = 0x25282b, AMBER = 0xff9a3c, ARC = 0x9fd4ff;
/** Muzzle of the Pact's hand-worked roof gun, in ring space. */
export const PACTGUN_MUZZLE: V = [0, BORE + 0.02, 1.62];
export function pactGunnerGeo(): Geo {
  const g = new Geo();
  // undersuit, then plates standing off it
  tube(g, FLAT, SUIT, [{ c: [0, -0.06, 0], a: 0.17, b: 0.13 }, { c: [0, 0.12, 0], a: 0.17, b: 0.13 }, { c: [0, 0.36, 0], a: 0.2, b: 0.14 }, { c: [0, 0.5, -0.01], a: 0.12, b: 0.1 }, { c: [0, 0.58, -0.01], a: 0.075, b: 0.075 }], 10, false, true);
  g.mat(PAINT, PLATE).box(0, 0.33, 0.115, 0.36, 0.25, 0.11, { bevel: 0.035, taper: [1.08, 0.8] }).box(0, 0.33, -0.12, 0.37, 0.3, 0.1, { bevel: 0.03 }).mat(PAINT, PLATE_D).box(0, 0.14, 0.12, 0.27, 0.11, 0.08, { bevel: 0.02 }).box(0, 0.03, 0, 0.4, 0.09, 0.3, { bevel: 0.025 });
  g.mat(FLAT, 0xe0672a).box(0.1, 0.4, 0.172, 0.07, 0.02, 0.012); g.mat(MAT.LIGHT, AMBER).box(-0.11, 0.4, 0.172, 0.035, 0.018, 0.012);
  // power pack: two cells, a cooling slot, an aerial
  g.mat(PAINT, PLATE_D).box(0, 0.33, -0.225, 0.3, 0.34, 0.13, { bevel: 0.03 }).mat(METAL, 0x34383b).cyl(0.085, 0.33, -0.3, 0.05, 0.05, 0.28, 'y', 8).cyl(-0.085, 0.33, -0.3, 0.05, 0.05, 0.28, 'y', 8).mat(MAT.LIGHT, ARC).box(0, 0.33, -0.292, 0.022, 0.2, 0.012); rod(g, FLAT, 0x1a1c1e, [-0.13, 0.46, -0.24], [-0.15, 0.86, -0.27], 0.006, 3);
  const arm = (s: number) => {
    const S: V = [s * 0.225, 0.43, -0.005], E: V = [s * 0.315, 0.235, 0.15], W: V = [s * 0.112, BORE - 0.012, GRIP_Z - BACK - 0.05], at = (k: number) => mix(S, E, k), fo = (k: number) => mix(E, W, k);
    tube(g, FLAT, SUIT, [{ c: at(0), a: 0.07, b: 0.07 }, { c: E, a: 0.058, b: 0.058 }], 6, true, true); tube(g, FLAT, SUIT, [{ c: at(0.9), a: 0.055, b: 0.055 }, { c: fo(1), a: 0.04, b: 0.042 }], 6, true, true);
    tube(g, PAINT, PLATE, [{ c: at(0.38), a: 0.078, b: 0.08 }, { c: at(0.85), a: 0.074, b: 0.074 }], 6, true, true); tube(g, PAINT, PLATE, [{ c: fo(0.18), a: 0.066, b: 0.07 }, { c: fo(0.8), a: 0.052, b: 0.056 }], 6, true, true);
    g.mat(PAINT, PLATE).box(s * 0.248, 0.475, -0.005, 0.17, 0.12, 0.23, { bevel: 0.04, rz: s * -0.38, taper: [0.8, 0.85] }).mat(PAINT, PLATE_D).box(s * 0.29, 0.415, -0.005, 0.1, 0.05, 0.2, { rz: s * -0.6, bevel: 0.012 });
    g.mat(FLAT, 0x1b1d1f).box(s * 0.096, BORE - 0.002, GRIP_Z - BACK - 0.008, 0.072, 0.108, 0.088, { bevel: 0.015 });
  };
  arm(1); arm(-1); g.mat(FLAT, 0xe0672a).box(0.332, 0.5, 0.0, 0.012, 0.05, 0.1, { rz: -0.38 });
  // helmet: a smooth shell over a jutting filter, one dark visor right across, a collar that seals it to the chest
  tube(g, PAINT, PLATE_D, [{ c: [0, 0.5, -0.01], a: 0.135, b: 0.125 }, { c: [0, 0.57, -0.005], a: 0.11, b: 0.115 }], 10, false, true); g.push(0, 0.56, 0.005, 0.06);
  tube(g, PAINT, PLATE, [{ c: [0, 0.0, 0.012], a: 0.088, b: 0.105 }, { c: [0, 0.07, 0.008], a: 0.118, b: 0.142 }, { c: [0, 0.16, -0.002], a: 0.13, b: 0.155 }, { c: [0, 0.235, -0.01], a: 0.112, b: 0.135 }, { c: [0, 0.285, -0.018], a: 0.06, b: 0.078 }], 12, true, true);
  g.mat(GLASS, 0x16080a).box(0, 0.145, 0.108, 0.215, 0.07, 0.1, { bevel: 0.028, taper: [0.94, 0.8] }).mat(MAT.LIGHT, 0xff4a2a).box(0, 0.137, 0.1605, 0.13, 0.01, 0.008);
  g.mat(PAINT, PLATE_D).box(0, 0.055, 0.125, 0.12, 0.085, 0.09, { bevel: 0.025, taper: [1.15, 0.8] }).mat(FLAT, 0x111214).box(0, 0.045, 0.171, 0.07, 0.03, 0.01).mat(PAINT, PLATE_D).box(0, 0.262, -0.02, 0.05, 0.04, 0.22, { bevel: 0.012 });
  g.mirror(() => { g.mat(METAL, 0x34383b).cyl(0.128, 0.12, -0.005, 0.042, 0.036, 0.03, 'x', 8); rod(g, FLAT, 0x17191b, [0.05, 0.03, 0.12], [0.115, -0.05, -0.02], 0.014, 4); }); g.pop(); return g;
}
/** Collar round a hatch of radius r carrying the Pact's repeater, with a split shield. Same grips and height as the Australian mount, so the man fits either. */
export function pactRoofgunGeo(r: number, lift = 0): Geo {
  const g = new Geo(), N = 8, o = r + 0.09, p = r + 0.17, at = (k: number, q: number, y: number): V => { const a = ((k + 0.5) / N) * Math.PI * 2; return [Math.sin(a) * q, y, Math.cos(a) * q]; };
  for (let k = 0; k < N; k++) g.mat(PAINT, k % 2 ? PLATE : PLATE_D).quad(at(k, o + 0.03, -0.06), at(k + 1, o + 0.03, -0.06), at(k + 1, o - 0.02, 0.075), at(k, o - 0.02, 0.075)).quad(at(k, o - 0.02, 0.075), at(k + 1, o - 0.02, 0.075), at(k + 1, r, 0.06), at(k, r, 0.06)).mat(FLAT, 0x0b0c0d).tri([0, 0.02, 0], at(k, r + 0.01, 0.03), at(k + 1, r + 0.01, 0.03));
  if (lift) g.mat(PAINT, PLATE_D).cyl(0, -0.03 - lift / 2, 0, o + 0.06, o + 0.02, lift + 0.06, 'y', 8);
  g.mat(PAINT, PLATE_D).box(0, 0.05, r + 0.13, 0.24, 0.09, 0.24, { bevel: 0.02 }).box(0, 0.2, p + 0.02, 0.1, 0.28, 0.13, { bevel: 0.02 });
  // receiver, coil blocks, two rails with the charge between them, a cell on the right, grips
  g.mat(PAINT, PLATE_D).box(0, BORE, GRIP_Z + 0.32, 0.15, 0.19, 0.56, { bevel: 0.03 }).mat(METAL, 0x5b6066); for (const s of [1, -1]) g.box(0, BORE + 0.02 + s * 0.05, 1.12, 0.07, 0.034, 0.98); g.mat(MAT.LIGHT, ARC).box(0, BORE + 0.02, 1.1, 0.028, 0.03, 0.9); for (let i = 0; i < 3; i++) g.mat(PAINT, i % 2 ? PLATE_D : PLATE).box(0, BORE + 0.02, 0.94 + i * 0.25, 0.13, 0.165, 0.09, { bevel: 0.015 });
  g.mat(METAL, 0x34383b).cyl(-0.15, BORE - 0.01, GRIP_Z + 0.32, 0.065, 0.065, 0.34, 'z', 9).mat(MAT.LIGHT, ARC).cyl(-0.15, BORE - 0.01, GRIP_Z + 0.5, 0.05, 0.05, 0.02, 'z', 9).mat(GLASS, 0x5a2320).box(0.115, BORE + 0.09, GRIP_Z + 0.42, 0.07, 0.07, 0.1);
  g.mat(METAL, 0x44494d).box(0, BORE + 0.062, GRIP_Z + 0.02, 0.21, 0.02, 0.05).box(0, BORE - 0.062, GRIP_Z + 0.02, 0.21, 0.02, 0.05); g.mirror(() => g.mat(FLAT, 0x1b1d1f).cyl(0.092, BORE, GRIP_Z, 0.02, 0.02, 0.13, 'y', 6));
  g.mirror(() => { g.mat(PAINT, PLATE).box(0.27, BORE - 0.01, p + 0.17, 0.33, 0.36, 0.03, { ry: 0.32, bevel: 0.01, taper: [0.8, 1] }).mat(METAL, 0x44494d).box(0.16, BORE - 0.05, p + 0.12, 0.14, 0.03, 0.05); }); return g;
}
/** Legs for a man who stands in the open: hips at y = 0, boots at -0.98. */
export function legsGeo(): Geo {
  const g = new Geo(); for (const s of [1, -1]) { const f = s > 0 ? 0.1 : -0.1; tube(g, FABRIC, CAMO, [{ c: [s * 0.07, 0.02, 0], a: 0.105, b: 0.115 }, { c: [s * 0.1, -0.2, f * 0.5], a: 0.095, b: 0.105 }, { c: [s * 0.12, -0.48, f + 0.03], a: 0.072, b: 0.08 }, { c: [s * 0.13, -0.78, f], a: 0.062, b: 0.068 }], 8, true, false, s + 9); tube(g, FLAT, 0x5b4630, [{ c: [s * 0.13, -0.72, f], a: 0.06, b: 0.066 }, { c: [s * 0.13, -0.93, f], a: 0.056, b: 0.066 }], 7, true, true); g.mat(FLAT, 0x4c3a28).box(s * 0.135, -0.94, f + 0.05, 0.11, 0.08, 0.28, { bevel: 0.02 }); }
  g.mat(FABRIC, WEB_D).box(0.18, -0.16, 0.02, 0.05, 0.17, 0.14, { bevel: 0.01 }); return g;
}
