// Kestrel Jump Jet: the Meridian Pact's top attack aircraft.
// Drawn from the bird: a hooked beak, hooded eyes under a hard brow, dark "tear" stripes down the cheeks, hunched shoulders over two big intakes,
// drooped wings hung with boxes of missiles, claw feet and a splayed twin-fin tail. It stands on four swivelling nozzles, two ahead of the wing and two behind it, where the camera sees them.
import { Geo, MAT, type Model } from '../render/kit';
import { FRAMES, JET, airman, panel } from '../render/airframe';
export const budget = 12000;

type V = [number, number, number];
const GREY = 0x6d6f70, GREY_D = 0x5b5d5f, GREY_L = 0x7b7d7c, STEEL = 0x3b3d3f, SEAM = 0x37393b, BRONZE = 0x5d4a38, BLUED = 0x3f444e, DARK = 0x1b1c1e, ORANGE = 0xe0672a, TEAR = 0x2b2d30, SOOT = 0x2a2826, GLOW = 0xff8a3c, CORE = 0xffd9a0;

/** One cross-section of the fuselage: half widths and heights of an eight-sided ring. */
interface Sec { z: number; wt: number; yt: number; wm: number; yu: number; yl: number; wb: number; yb: number }
const sec = (z: number, wt: number, yt: number, wm: number, yu: number, yl: number, wb: number, yb: number): Sec => ({ z, wt, yt, wm, yu, yl, wb, yb });
const ring = (s: Sec): V[] => [[s.wb, s.yb, s.z], [s.wm, s.yl, s.z], [s.wm, s.yu, s.z], [s.wt, s.yt, s.z], [-s.wt, s.yt, s.z], [-s.wm, s.yu, s.z], [-s.wm, s.yl, s.z], [-s.wb, s.yb, s.z]];

/** Convex polygon, wound to face away from ctr. */
function face(g: Geo, p: V[], ctr: V): void {
  const [a, b, c] = p;
  const n: V = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
  const m: V = [0, 0, 0]; for (const q of p) for (let i = 0; i < 3; i++) m[i] += q[i] / p.length;
  const q = n[0] * (m[0] - ctr[0]) + n[1] * (m[1] - ctr[1]) + n[2] * (m[2] - ctr[2]) < 0 ? [...p].reverse() : p;
  for (let i = 1; i < q.length - 1; i++) g.tri(q[0], q[i], q[i + 1]);
}
const middle = (...l: V[][]): V => { const f = l.flat(), m: V = [0, 0, 0]; for (const q of f) for (let i = 0; i < 3; i++) m[i] += q[i] / f.length; return m; };
/** Solid between two polygons with the same number of corners. */
function solid(g: Geo, a: V[], b: V[]): void {
  const c = middle(a, b); face(g, a, c); face(g, b, c);
  for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; face(g, [a[i], a[j], b[j], b[i]], c); }
}
/** Flat-faceted skin through a row of sections, front to back, with both ends closed. */
function loft(g: Geo, ss: Sec[]): void {
  for (let i = 0; i < ss.length - 1; i++) {
    const a = ring(ss[i]), b = ring(ss[i + 1]), c = middle(a, b);
    for (let k = 0; k < 8; k++) { const j = (k + 1) % 8; face(g, [a[k], a[j], b[j], b[k]], c); }
  }
  const f = ring(ss[0]), e = ring(ss[ss.length - 1]); face(g, f, middle(f, ring(ss[1]))); face(g, e, middle(e, ring(ss[ss.length - 2])));
}
/** Square bar between two points: canopy frames, struts, braces. */
function bar(g: Geo, a: V, b: V, w: number, h = w): void {
  const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(d[1] / L), Math.atan2(d[0], d[2])).box(0, 0, 0, w, h, L).pop();
}

/** The other way round: seen from inside, for ducts and bores. */
const inner = (g: Geo, p: V[], ctr: V): void => { const m = middle(p); face(g, p, [2 * m[0] - ctr[0], 2 * m[1] - ctr[1], 2 * m[2] - ctr[2]]); };
/** Skin between rows of points, ends left open. */
function wrap(g: Geo, rs: V[][]): void { for (let i = 0; i < rs.length - 1; i++) { const a = rs[i], b = rs[i + 1], c = middle(a, b); for (let k = 0; k < a.length; k++) { const j = (k + 1) % a.length; face(g, [a[k], a[j], b[j]], c); face(g, [a[k], b[j], b[k]], c); } } }
/** Surface turned round an axis from an open outline of [radius, height]; paint picks the surface of edge i, segment j. */
function turned(g: Geo, pts: [number, number][], seg: number, paint: (i: number, j: number) => void): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const [r0, y0] = pts[i], [r1, y1] = pts[i + 1], l = Math.hypot(r1 - r0, y1 - y0), nr = (y1 - y0) / l, ny = -(r1 - r0) / l;   // outline runs up the outside
    for (let j = 0; j < seg; j++) {
      const a = j / seg * Math.PI * 2, b = (j + 1) / seg * Math.PI * 2, P = (t: number, r: number, y: number): V => [Math.sin(t) * r, y, Math.cos(t) * r], na = P(a, nr, ny), nb = P(b, nr, ny);
      paint(i, j); if (r0 > 0) g.tri(P(a, r0, y0), P(b, r0, y0), P(b, r1, y1), na, nb, nb); if (r1 > 0) g.tri(P(a, r0, y0), P(b, r1, y1), P(a, r1, y1), na, nb, na);
    }
  }
}

const BODY: Sec[] = [
  sec(6.95, .08, 1.66, .13, 1.5, 1.24, .06, 1.08),    // the hook
  sec(6.45, .22, 1.95, .35, 1.72, 1.38, .19, 1.22),
  sec(5.5, .42, 2.24, .66, 1.9, 1.47, .38, 1.18),
  sec(4.5, .58, 2.38, .82, 2.03, 1.5, .5, 1.12),
  sec(3.1, .76, 2.54, .93, 2.14, 1.5, .6, 1.05),
  sec(1.9, .78, 2.64, .98, 2.2, 1.5, .66, 1.04),
  sec(-1.2, .8, 2.68, 1.0, 2.25, 1.5, .7, 1.08),
  sec(-3.4, .72, 2.72, .95, 2.42, 1.66, .6, 1.34),
  sec(-5.0, .5, 2.74, .76, 2.52, 1.92, .48, 1.68),
  sec(-6.1, .36, 2.7, .5, 2.52, 2.05, .34, 1.88),
];
/** Spine from the back of the canopy to the tail. */
const SPINE: Sec[] = [sec(1.95, .4, 3.44, .62, 3.24, 2.7, .84, 2.5), sec(.6, .36, 3.48, .62, 3.2, 2.7, .88, 2.5), sec(-1.5, .3, 3.32, .56, 3.1, 2.7, .82, 2.5), sec(-4.0, .2, 3.08, .38, 2.94, 2.66, .6, 2.5), sec(-6.1, .1, 2.84, .22, 2.76, 2.6, .34, 2.5)];
/** Half width of the flank at z. */
const flank = (z: number): number => { for (let i = 1; i < BODY.length; i++) { const a = BODY[i - 1], b = BODY[i]; if (z >= b.z) return a.wm + (b.wm - a.wm) * (a.z - z) / (a.z - b.z); } return BODY[BODY.length - 1].wm; };
/** Thin plate lying on both flanks. Points are [z, y]. */
const onFlank = (g: Geo, pts: [number, number][], out = 0.012): void => { g.mirror(() => face(g, pts.map(([z, y]): V => [flank(z) + out, y, z]), [0, 2, 0])); };

/** Left engine trunk: from the intake lip back past both nozzle seats. z, inboard x, outboard x, bottom, top, chamfer, and how far the top leans forward. */
const TRUNK: [number, number, number, number, number, number, number][] = [[3.4, 1.02, 1.96, 1.42, 2.66, .16, .5], [2.75, .9, 1.98, 1.32, 2.76, .2, 0], [2.15, .8, 1.62, 1.32, 2.8, .2, 0], [1.05, .8, 1.6, 1.32, 2.84, .2, 0], [-1.2, .8, 1.5, 1.32, 2.82, .2, 0], [-2.6, .8, 1.32, 1.4, 2.8, .2, 0], [-3.65, .7, 1.27, 1.54, 2.78, .2, 0], [-4.95, .4, .72, 1.9, 2.72, .14, 0]];
const trunk = ([z, xi, xo, yb, yt, c, k]: typeof TRUNK[number], q = 0): V[] => ([[xi + q, yb + q], [xo - c, yb + q], [xo - q, yb + c], [xo - q, yt - c], [xo - c * 1.4, yt - q], [xi + q, yt - q]] as [number, number][]).map(([x, y]): V => [x, y, z + (y - 2) * k]);
const side = (z: number): number => { for (let i = 1; i < TRUNK.length; i++) { const a = TRUNK[i - 1], b = TRUNK[i]; if (z >= b[0]) return a[2] + (b[2] - a[2]) * (a[0] - z) / (a[0] - b[0]); } return .72; };
/** Thin plate on both engine trunks. Points are [z, y]. */
const onTrunk = (g: Geo, pts: [number, number][], out = .012): void => { g.mirror(() => { const v = pts.map(([z, y]): V => [side(z) + out, y, z]); for (let i = 1; i < v.length - 1; i++) face(g, [v[0], v[i], v[i + 1]], [0, 2, 0]); }); };

/** Left wing at x: height, leading edge, half thickness. The hinge line behind it is straight, so the flaps can turn about X. */
const HINGE = -1.78, TE = -2.4, FLAP: [number, number] = [2.36, 4.58];
const wingAt = (x: number): { y: number; f: number; t: number } => x < 3.55 ? { y: 2.68 - (x - 1.4) * .079, f: 1.05 - (x - 1.4) * .63, t: .17 - (x - 1.4) * .019 } : { y: 2.51 - (x - 3.55) * .11, f: -.14 - (x - 3.55) * .76, t: .13 - (x - 3.55) * .035 };
const cut = (x: number, o = wingAt(x)): V[] => { const L = o.f - HINGE, z = o.f - L * .3; return [[x, o.y, o.f], [x, o.y + o.t, z], [x, o.y + o.t * .55, HINGE], [x, o.y - o.t * .55, HINGE], [x, o.y - o.t * .7, z]]; };
/** Thin plate on top of both wings. Points are [x, z]. */
const onWing = (g: Geo, pts: [number, number][], out = .014): void => { g.mirror(() => face(g, pts.map(([x, z]): V => { const o = wingAt(x), m = o.f - (o.f - HINGE) * .3, k = z > m ? (o.f - z) / (o.f - m) : 1 - .45 * (m - z) / (m - HINGE); return [x, o.y + o.t * k + out, z]; }), [3, 0, -.5])); };

/** Hinge of each nozzle on the left side: ahead of the wing and behind it. */
const NOZ_F: V = [2.06, 1.98, 1.6], NOZ_R: V = [1.76, 2.06, -3.1];
/** Tubes on the left, straight from the rails that flight.ts hangs the missiles on, sorted into the inner and the outer pod. */
const TUBES = FRAMES.apache_e.rails.filter(q => q.at[0] > 0).map(q => q.at), PODS = [TUBES.filter(q => q[0] < 3.6), TUBES.filter(q => q[0] > 3.6)].map(t => ({ t, c: middle(t) }));
const NOSE = .33;                                                                          // from a missile's middle to the front of its pod
const CANT = .5, FIN: V = [.46, 2.66, 0], RUD: V = [FIN[0] + 1.08 * Math.sin(CANT), FIN[1] + 1.08 * Math.cos(CANT), -6.12];
const ELV: V = [.74, 2.3, -5.6], CMP: V = [1.49, 2.04, 2.78];

function buildPod(g: Geo, t: V[], c: V): void {
  const f = c[2] + NOSE, W = .56, H = .8, w = W / 2, h = H / 2, k = .09;
  const rim = (q: number, z: number): V[] => ([[-w + k, -h], [w - k, -h], [w, -h + k], [w, h - k], [w - k, h], [-w + k, h], [-w, h - k], [-w, -h + k]] as [number, number][]).map(([x, y]): V => [c[0] + x * q, c[1] + y * q, z]);
  g.mat(MAT.PAINT, GREY); wrap(g, [rim(1, f), rim(1, f - 1.45), rim(.8, f - 1.72)]);
  g.mat(MAT.PAINT, GREY_L); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, a = rim(1, f), b = rim(.9, f + .015), d = rim(.88, f - .22); face(g, [a[i], a[j], b[j], b[i]], [c[0], c[1], f - 1]); inner(g, [b[i], b[j], d[j], d[i]], [c[0], c[1], f - .1]); }
  g.mat(MAT.FLAT, 0x0c0d0e); face(g, rim(.9, f - .2), [c[0], c[1], f - 1]); face(g, rim(.8, f - 1.72), c);
  for (const [x, y] of t) {                                                                 // six launch tubes with bright mouths, and their blow-out ports at the back
    g.push(x, y, f, Math.PI / 2).mat(MAT.FLAT, DARK); turned(g, [[.088, .03], [.088, -.2]], 8, () => g.mat(MAT.FLAT, 0x141516));
    turned(g, [[.108, -.2], [.108, .03], [.088, .03]], 8, i => g.mat(MAT.METAL, i ? 0x9a9c9a : STEEL)); g.pop();
    g.mat(MAT.METAL, SOOT).cyl(c[0] + (x - c[0]) * .8, c[1] + (y - c[1]) * .8, f - 1.75, .07, .085, .08, 'z', 6);
  }
  for (const [z, d, m] of [[f - .3, .07, ORANGE], [f - 1.3, .03, SEAM], [f - .78, .025, SEAM]] as const) { g.mat(MAT.FLAT, m); wrap(g, [rim(1.012, z), rim(1.012, z - d)]); }
  g.mat(MAT.PAINT, GREY_D).box(c[0], c[1] + h + .02, f - .8, .26, .1, 1.1, { bevel: .03 }); g.mat(MAT.METAL, STEEL); for (const z of [-.5, -1.1]) g.box(c[0], c[1] + h + .08, f + z, .34, .07, .1);   // strongback and sway braces
  g.mat(MAT.FLAT, 0xc9c6b4).box(c[0] + w + .004, c[1] + .12, f - .56, .012, .1, .2).mat(MAT.LIGHT, GLOW).box(c[0] + w + .006, c[1] - .16, f - .5, .014, .05, .12);
  const o = wingAt(c[0]); g.mat(MAT.PAINT, GREY_D);                                          // pylon, raked forward
  solid(g, [[c[0] - .055, c[1] + h, f - .3], [c[0] + .055, c[1] + h, f - .3], [c[0] + .055, c[1] + h, f - 1.4], [c[0] - .055, c[1] + h, f - 1.4]], [[c[0] - .055, o.y, Math.min(f - .5, o.f - .12)], [c[0] + .055, o.y, Math.min(f - .5, o.f - .12)], [c[0] + .055, o.y - .03, f - 1.62], [c[0] - .055, o.y - .03, f - 1.62]]);
}

function buildHull(r: () => number, glass: Geo): Geo {
  const g = new Geo().mat(MAT.PAINT, GREY);
  loft(g, BODY); loft(g, SPINE);
  g.mat(MAT.FLAT, TEAR);                                                                    // dark horn of the beak, hooked down
  loft(g, [sec(7.1, .035, 1.44, .06, 1.32, 1.08, .025, .94), sec(6.99, .095, 1.67, .145, 1.5, 1.2, .07, 1.0), sec(6.6, .19, 1.89, .31, 1.68, 1.33, .165, 1.17)]);

  // --- head: two in tandem under hooded glass ---
  const c: V = [0, 2.5, 3], N: V = [0, 2.28, 5.3], T: V = [0, 3.05, 4.32], cb: V = [.56, 2.36, 4.62], ct: V = [.36, 3.03, 4.14], mb: V = [.75, 2.53, 3.1], mt: V = [.45, 3.39, 3.02], rb: V = [.76, 2.62, 1.92], rt: V = [.42, 3.44, 1.92];
  g.mirror(() => {
    glass.mat(MAT.GLASS, 0x1d2b31); for (const f of [[N, cb, ct], [N, ct, T], [cb, mb, mt], [cb, mt, ct], [mb, rb, rt], [mb, rt, mt]]) { face(glass, f, c); face(glass, f.map(([x, y, z]): V => [-x, y, z]), c); }
    g.mat(MAT.PAINT, GREY_D); bar(g, cb, ct, .07, .08); bar(g, mb, mt, .1, .09); bar(g, ct, mt, .08, .07); bar(g, mt, rt, .08, .07); bar(g, N, cb, .08, .08); bar(g, [0, 3.05, 4.3], [.35, 3.045, 4.12], .06, .09);
    // the brow: overhangs the windscreen, low in the middle and high at the temple, so the machine glares
    g.mat(MAT.PAINT, GREY_L); solid(g, [[0, 3.0, 4.62], [.47, 3.1, 4.02], [.52, 3.4, 3.0], [0, 3.42, 3.0]], [[0, 3.13, 4.44], [.36, 3.2, 3.96], [.38, 3.5, 3.0], [0, 3.53, 3.0]]);
    solid(g, [[0, 3.42, 3.0], [.52, 3.4, 3.0], [.48, 3.43, 1.85], [0, 3.46, 1.85]], [[0, 3.53, 3.0], [.38, 3.5, 3.0], [.36, 3.5, 1.85], [0, 3.55, 1.85]]);
    // armoured sill below the side glass
    g.mat(MAT.PAINT, GREY_D); solid(g, [[.6, 2.26, 4.75], [.9, 2.16, 3.1], [.97, 2.24, 1.85], [.6, 2.4, 1.85], [.55, 2.3, 3.1]], [[.55, 2.42, 4.62], [.8, 2.62, 3.1], [.82, 2.72, 1.85], [.6, 2.72, 1.85], [.55, 2.6, 3.1]]);
    g.mat(MAT.METAL, DARK); bar(g, [.12, 2.4, 5.12], [.3, 2.84, 4.46], .022);
  });
  g.mat(MAT.PAINT, GREY_D); bar(g, N, T, .09, .09);
  g.mat(MAT.FLAT, 0x121416).box(0, 2.62, 2.0, 1.2, .5, .05).box(0, 2.56, 3.35, 1.0, .5, .06); panel(g, 2.46, 4.52, .8, 0xff8a3c); g.push(0, .3, 0); panel(g, 2.46, 3.28, .84, 0xff8a3c); g.pop();
  airman(g, 0, 2.84, 3.88, .12, 'pact', .12); airman(g, 0, 3.12, 2.58, -.25, 'pact', .12);

  // tear stripes down the cheeks, the orange chevron on the beak, sensors
  g.mat(MAT.FLAT, TEAR); onFlank(g, [[4.95, 1.965], [4.42, 2.02], [4.02, 1.51], [4.6, 1.5]]);
  g.mirror(() => face(g, [[.77, 1.985, 4.95], [.53, 2.335, 4.95], [.62, 2.39, 4.42], [.845, 2.05, 4.42]], [0, 2, 4.6]));
  g.mat(MAT.FLAT, ORANGE); g.mirror(() => { const y = (z: number): number => 1.95 + (6.45 - z) / .95 * .29 + .014; face(g, [[0, y(6.3), 6.3], [0, y(6.06), 6.06], [.34, y(5.62), 5.62], [.35, y(5.86), 5.86]], [0, 1.5, 6]); });
  g.mirror(() => {
    g.push(.33, 1.6, 6.22, 0, .5).mat(MAT.PAINT, GREY_D).box(.05, 0, 0, .3, .26, .3, { bevel: .04 }).mat(MAT.GLASS, 0x3a1d14).box(.05, 0, .155, .2, .16, .02).pop();
    g.mat(MAT.LIGHT, 0xfff0cf).cyl(.44, 1.32, 5.5, .07, .07, .1, 'z', 8);
    g.mat(MAT.METAL, STEEL); bar(g, [.24, 1.84, 6.45], [.27, 1.87, 7.3], .022);              // pitot probes
  });
  g.mat(MAT.METAL, STEEL).cyl(0, 1.08, 4.2, .36, .44, .16, 'y', 14);                        // chin ring that carries the gun

  // --- engine trunks: raked mouths, ducts you can see down, seats and scorched heat shields for the nozzles ---
  g.mirror(() => {
    const L = trunk(TRUNK[0]), I = trunk(TRUNK[0], .07), D = trunk([2.72, 1.02, 1.96, 1.42, 2.66, .16, 0], .07), m: V = [1.49, 2.04, 3];
    g.mat(MAT.PAINT, GREY); wrap(g, TRUNK.map(q => trunk(q)));
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; g.mat(MAT.FLAT, i === 2 ? ORANGE : TEAR); face(g, [L[i], L[j], I[j], I[i]], [1.49, 2.04, 0]); g.mat(MAT.METAL, 0x2a2c2e); inner(g, [I[i], I[j], D[j]], m); inner(g, [I[i], D[j], D[i]], m); }
    g.mat(MAT.FLAT, 0x0a0b0c); face(g, D, [1.49, 2.04, 0]);
    g.mat(MAT.METAL, STEEL).box(1.49, 2.04, 3.0, .8, .035, .1).box(1.49, 1.74, 2.98, .8, .03, .08).box(1.49, 2.34, 3.02, .8, .03, .08);   // struts across the duct
    // splitter plate standing off the cheek, on two stays
    g.mat(MAT.PAINT, GREY_L); solid(g, [[.99, 1.4, 3.0], [.99, 1.42, 3.5], [.99, 1.86, 4.12], [.99, 2.68, 4.0], [.99, 2.7, 3.0]], [[1.035, 1.4, 3.0], [1.035, 1.42, 3.46], [1.035, 1.86, 4.06], [1.035, 2.68, 3.95], [1.035, 2.7, 3.0]]);
    g.mat(MAT.METAL, STEEL).box(.93, 1.62, 3.4, .16, .05, .16).box(.93, 2.1, 3.6, .16, .05, .16);
    // canard: a barb behind the lip
    g.mat(MAT.PAINT, GREY_D); solid(g, [[1.9, 2.5, 3.15], [1.9, 2.58, 2.85], [1.9, 2.5, 2.42]], [[2.95, 2.62, 2.5], [2.95, 2.65, 2.4], [2.95, 2.62, 2.22]]);
    g.mat(MAT.FLAT, ORANGE); solid(g, [[2.72, 2.585, 2.66], [2.72, 2.64, 2.5], [2.72, 2.59, 2.25]], [[2.98, 2.62, 2.5], [2.98, 2.66, 2.4], [2.98, 2.62, 2.2]]);
    for (const [p, o] of [[NOZ_F, 1.62], [NOZ_R, 1.32]] as const) {
      g.mat(MAT.METAL, STEEL).cyl(o, p[1], p[2], .54, .5, .14, 'x', 16, false).cyl(o + .05, p[1], p[2], .5, .44, .1, 'x', 16);
      g.mat(MAT.FLAT, 0x8b8d8c); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + .2; g.box(o + .1, p[1] + Math.sin(a) * .47, p[2] + Math.cos(a) * .47, .03, .05, .05); }
    }
    // cooling louvres over each seat, blade aerial, grab points and hatch latches along the top edge
    g.mat(MAT.FLAT, DARK); for (const z of [2.0, -2.75]) for (let i = 0; i < 4; i++) g.box(1.12, z > 0 ? 2.815 : 2.795, z - i * .17, .34, .03, .09, { rx: .25 });
    g.mat(MAT.PAINT, GREY_L).box(1.13, 2.84, .55, .46, .04, .8, { bevel: .015 }); g.mat(MAT.METAL, STEEL); for (const z of [.3, .8]) g.box(1.32, 2.87, z, .05, .03, .1);
    for (const [z, y] of [[2.55, 2.45], [.55, 2.5], [-.4, 2.5], [-1.9, 2.46]] as const) { g.box(side(z) + .03, y, z, .035, .035, .22).box(side(z) + .01, y, z - .1, .05, .035, .03).box(side(z) + .01, y, z + .1, .05, .035, .03); }
    g.mat(MAT.LIGHT, 0xff4a30).box(side(2.6) + .005, 2.2, 2.6, .03, .06, .2);
  });
  // stained metal where the exhaust sweeps back
  g.mat(MAT.METAL, 0x4b4844); onTrunk(g, [[1.05, 2.36], [-.1, 2.44], [-.1, 1.62], [1.05, 1.56]]); g.mat(MAT.FLAT, SOOT); onTrunk(g, [[.95, 2.24], [-.62, 2.24], [-.4, 1.98], [-.62, 1.76], [.95, 1.7]], .02);
  g.mat(MAT.METAL, 0x4b4844); onTrunk(g, [[-3.62, 2.42], [-4.55, 2.4], [-4.55, 1.98], [-3.62, 1.76]]); g.mat(MAT.FLAT, SOOT); onTrunk(g, [[-3.6, 2.28], [-4.75, 2.28], [-4.6, 2.12], [-4.75, 2.04], [-3.6, 1.88]], .02);
  // seams, doors and chevrons on the trunks
  g.mat(MAT.FLAT, SEAM); for (const z of [-.75, -1.55]) onTrunk(g, [[z, 2.62], [z - .035, 2.62], [z - .035, 1.52], [z, 1.52]]); onTrunk(g, [[-.75, 1.72], [-1.55, 1.72], [-1.55, 1.69], [-.75, 1.69]]); onTrunk(g, [[2.72, 2.1], [2.2, 2.1], [2.2, 2.07], [2.72, 2.07]]);
  g.mat(MAT.FLAT, ORANGE); for (const [y0, y1] of [[2.4, 2.12], [1.84, 2.12]] as const) onTrunk(g, [[-1.95, y0], [-2.2, y0], [-1.98, y1], [-1.73, y1]]);

  // --- spine: overlapping back plates like a wasp's abdomen, vents, aerials ---
  const ridge = (z: number): number => { for (let i = 1; i < SPINE.length; i++) { const a = SPINE[i - 1], b = SPINE[i]; if (z >= b.z) return a.yt + (b.yt - a.yt) * (a.z - z) / (a.z - b.z); } return SPINE[4].yt; };
  for (let i = 0; i < 6; i++) {
    const z = .9 - i * .98, w = .37 - i * .043, p = (h: number): V[] => ([[-w, -.1], [0, .26], [w, -.1], [w * .75, -.66], [-w * .75, -.66]] as [number, number][]).map(([x, q]): V => [x, ridge(z + q) + h, z + q]);
    g.mat(MAT.PAINT, i % 2 ? GREY_L : TEAR); solid(g, p(.05), p(-.12));
  }
  g.mirror(() => { g.mat(MAT.METAL, DARK); for (let i = 0; i < 5; i++) g.box(.52, 3.3 - i * .012, 1.5 - i * .24, .2, .025, .13, { rz: -.78 }); for (let i = 0; i < 3; i++) g.box(.45, 3.08 - i * .03, -2.1 - i * .24, .18, .025, .13, { rz: -.75 }); });
  g.mat(MAT.PAINT, GREY_D); for (const [y, z, h] of [[3.56, 1.45, .3], [3.32, -1.78, .26]] as const) solid(g, [[-.02, y - .12, z + .2], [.02, y - .12, z + .2], [.02, y - .12, z - .2], [-.02, y - .12, z - .2]], [[-.012, y + h, z - .1], [.012, y + h, z - .1], [.012, y + h, z - .3], [-.012, y + h, z - .3]]);
  g.mat(MAT.LIGHT, 0xff4a30).cyl(0, 3.5, .06, .06, .04, .1, 'y', 8);

  // --- wings: shoulder high, drooped, a dogtooth half way, straight hinge line ---
  g.mirror(() => {
    g.mat(MAT.PAINT, GREY); solid(g, cut(1.4), cut(3.549)); solid(g, cut(3.55), cut(5.02));
    const tail = (a: number, b: number): void => { const s = (x: number): V[] => { const o = wingAt(x); return [[x, o.y + o.t * .55, HINGE + .01], [x, o.y - o.t * .55, HINGE + .01], [x, o.y - .012, TE], [x, o.y + .012, TE]]; }; solid(g, s(a), s(b)); };
    g.mat(MAT.PAINT, GREY_D); tail(1.4, FLAP[0] - .02); tail(FLAP[1] + .02, 5.02);
    g.mat(MAT.FLAT, TEAR);                                                                   // dark leading edges
    for (const [a, b] of [[2.0, 3.53], [3.58, 5.02]]) { const s = (x: number): V[] => { const o = wingAt(x); return [[x, o.y, o.f + .035], [x, o.y + o.t * .42, o.f - .16], [x, o.y - o.t * .34, o.f - .16]]; }; solid(g, s(a), s(b)); }
    // wingtip rail with one slim missile
    g.mat(MAT.METAL, STEEL).box(5.06, wingAt(5.02).y, -1.72, .1, .1, 1.5, { bevel: .03 });
    const y = wingAt(5.02).y, x = 5.2; g.mat(MAT.FLAT, 0xa9abaa).cyl(x, y, -1.45, .07, .07, 2.1, 'z', 8, false).mat(MAT.FLAT, ORANGE).cyl(x, y, -.75, .074, .074, .08, 'z', 8, false).mat(MAT.GLASS, 0x20272b).cyl(x, y, -.3, .07, .02, .2, 'z', 8).mat(MAT.FLAT, SOOT).cyl(x, y, -2.52, .055, .07, .04, 'z', 8);
    g.mat(MAT.FLAT, TEAR); for (const q of [Math.PI / 4, -Math.PI / 4]) g.push(x, y, 0, 0, 0, q).box(0, 0, -2.3, .46, .014, .3, { taper: [1, 1] }).box(0, 0, -.62, .3, .014, .13).pop();
    g.mat(MAT.LIGHT, 0xff4a30).box(5.09, y + .07, -1.2, .06, .04, .14);
    // flap track fairings
    g.mat(MAT.PAINT, GREY_L); for (const q of [2.62, 3.58, 4.4]) g.box(q, wingAt(q).y - .1, HINGE + .02, .09, .12, .6, { bevel: .035 });
    for (const p of PODS) buildPod(g, p.t, p.c);
  });
  g.mat(MAT.FLAT, ORANGE); onWing(g, [[2.1, -.62], [3.1, -1.26], [3.1, -1.56], [2.1, -.92]]); onWing(g, [[4.1, -1.0], [3.1, -1.26], [3.1, -1.56], [4.1, -1.3]]);
  g.mat(MAT.FLAT, SEAM); onWing(g, [[2.36, .2], [2.39, .2], [2.39, -1.76], [2.36, -1.76]]); onWing(g, [[3.0, -.33], [3.03, -.33], [3.03, -1.76], [3.0, -1.76]]); onWing(g, [[4.55, -1.24], [4.58, -1.24], [4.58, -1.76], [4.55, -1.76]]); onWing(g, [[1.7, -1.62], [5.0, -1.7], [5.0, -1.73], [1.7, -1.65]]);
  g.mat(MAT.PAINT, GREY_L); onWing(g, [[2.5, -.18], [2.9, -.38], [2.9, -.6], [2.5, -.44]]); onWing(g, [[3.75, -.86], [4.3, -1.08], [4.3, -1.22], [3.75, -1.1]]);

  // --- claw feet: one under the chin, two on armoured thighs ---
  const claw = (x: number, z: number, k: number): void => {                                   // sole on the ground, three toes forward, one spur
    g.mat(MAT.METAL, STEEL).box(x, .11, z, .24 * k, .2, .34 * k, { taper: [.7, .7] });
    for (const a of [-.5, 0, .5]) g.push(x, 0, z, 0, a).box(0, .06, .38 * k, .11 * k, .12, .5 * k, { taper: [.6, .8] }).pop();
    g.box(x, .06, z - .3 * k, .1 * k, .12, .34 * k, { taper: [.6, .8] });
  };
  g.mat(MAT.METAL, STEEL); bar(g, [0, 1.1, 2.35], [0, .16, 2.6], .16); claw(0, 2.6, 1);
  g.mat(MAT.PAINT, GREY); solid(g, [[-.18, 1.06, 2.1], [.18, 1.06, 2.1], [.15, 1.06, 2.65], [-.15, 1.06, 2.65]], [[-.12, .44, 2.4], [.12, .44, 2.4], [.1, .44, 2.7], [-.1, .44, 2.7]]);
  g.mat(MAT.PAINT, GREY_D).box(0, 1.02, 2.4, .4, .16, .9, { bevel: .05 });
  g.mirror(() => {
    g.mat(MAT.PAINT, GREY_D); solid(g, [[.8, 1.5, -.1], [.8, 1.5, -1.4], [1.44, 1.42, -1.2], [1.44, 1.42, -.3]], [[.82, .98, -.05], [.8, 1.04, -1.6], [1.36, 1.0, -1.4], [1.36, .98, -.2]]);
    g.mat(MAT.PAINT, GREY); solid(g, [[1.06, 1.1, -.3], [1.06, 1.1, -1.0], [1.3, 1.1, -1.0], [1.3, 1.1, -.3]], [[1.27, .2, -1.15], [1.27, .16, -1.37], [1.43, .16, -1.37], [1.43, .2, -1.15]]);
    g.mat(MAT.METAL, 0x8a8c8c); bar(g, [1.14, 1.05, -1.35], [1.35, .3, -1.42], .07); claw(1.35, -1.25, 1);
    g.mat(MAT.PAINT, GREY_D).box(.36, 1.07, .75, .5, .05, 1.3, { bevel: .015 });             // belly doors
  });

  // --- tail: splayed fins, stubs for the tailplanes, and the cruise nozzle between them ---
  g.mirror(() => {
    g.push(...FIN, 0, 0, -CANT);
    const e = (x: number, p: [number, number][]): V[] => p.map(([y, z]): V => [x, y, z]), low: [number, number][] = [[-.12, -3.7], [.34, -4.3], [.34, -6.1], [.34, -6.62], [-.12, -6.3]], mid: [number, number][] = [[.34, -4.3], [1.9, -5.66], [1.9, -6.1], [.34, -6.1]], tip: [number, number][] = [[1.9, -5.66], [2.12, -5.98], [2.12, -6.98], [1.9, -6.85]];
    g.mat(MAT.PAINT, GREY); solid(g, e(-.07, low), e(.07, low)); solid(g, e(-.055, mid), e(.055, mid)); g.mat(MAT.FLAT, TEAR); solid(g, e(-.04, tip), e(.04, tip));
    g.mat(MAT.FLAT, ORANGE); for (const x of [-.062, .062]) { const q: V = [0, 1, -5.6]; face(g, e(x, [[1.62, -5.62], [1.12, -5.18], [1.12, -5.46], [1.62, -5.9]]), q); face(g, e(x, [[.62, -5.62], [1.12, -5.18], [1.12, -5.46], [.62, -5.9]]), q); }
    g.mat(MAT.METAL, STEEL); for (const y of [.55, 1.08, 1.62]) g.box(0, y, -6.1, .15, .07, .16);   // rudder hinges
    g.mat(MAT.LIGHT, 0xff4a30).box(0, 2.13, -6.5, .07, .06, .22); g.pop();
    g.mat(MAT.METAL, STEEL).cyl(.67, ELV[1], ELV[2], .17, .12, .38, 'x', 10);
    g.mat(MAT.PAINT, GREY_D); solid(g, [[.4, 1.95, -4.5], [.5, 1.95, -4.5], [.5, 1.98, -5.5], [.4, 1.98, -5.5]], [[.82, 1.32, -5.3], [.87, 1.32, -5.3], [.87, 1.32, -5.95], [.82, 1.32, -5.95]]);   // ventral fins
    g.mat(MAT.PAINT, GREY_L).box(.88, 2.3, -4.5, .14, .34, .5, { bevel: .03, ry: .16 }); g.mat(MAT.FLAT, DARK); for (let i = 0; i < 6; i++) g.box(.975 - Math.floor(i / 2) * .024, 2.38 - (i % 2) * .16, -4.35 - Math.floor(i / 2) * .15, .03, .11, .1, { ry: .16 });   // flare dispenser
  });
  g.push(0, 2.29, -6.0); g.mat(MAT.METAL, STEEL).cyl(0, 0, -.1, .44, .5, .3, 'z', 14).mat(MAT.LIGHT, GLOW).cyl(0, 0, -.36, .34, .34, .04, 'z', 14).mat(MAT.LIGHT, CORE).cyl(0, 0, -.44, .16, .2, .16, 'z', 10);
  for (let i = 0; i < 12; i++) g.push(0, 0, -.22, 0, 0, i / 12 * Math.PI * 2).mat(MAT.METAL, i % 2 ? BRONZE : 0x4b4844).box(0, .41, -.3, .235, .045, .66, { rx: .12 }).pop();
  g.pop();

  // --- small fittings ---
  g.mirror(() => { g.mat(MAT.PAINT, GREY_L).box(.88, 2.24, 5.0 - .75, .12, .13, .18, { bevel: .03 }).mat(MAT.GLASS, 0x20272b).cyl(.95, 2.24, 4.25, .05, .045, .03, 'x', 8); });   // warning receivers
  g.mat(MAT.LIGHT, 0xff4a30).cyl(0, 1.03, .1, .07, .05, .06, 'y', 8);
  g.push(0, 1.4, -3.6).mat(MAT.PAINT, GREY_D).box(0, -.16, 0, .035, .34, .26, { taper: [1, 1.4] }).pop();
  for (let i = 0; i < 5; i++) { const z = -.1 - 2.2 * r(), y = 2.3 + r() * .1, w = .16 + r() * .2, h = .1 + r() * .1; g.mat(MAT.PAINT, r() > .5 ? GREY_L : GREY_D); onTrunk(g, [[z, y + h], [z - w, y + h], [z - w, y], [z, y]], .008); }   // patched panels: every airframe has flown before
  return g;
}

function buildGun(): Geo {
  const g = new Geo().mat(MAT.PAINT, GREY_D);
  g.box(0, .02, -.08, .34, .3, .95, { bevel: .06, taper: [.8, .9] });
  g.mirror(() => g.box(.25, .06, 0, .09, .36, .42, { bevel: .03, taper: [1, .7] }));
  g.mat(MAT.METAL, STEEL).cyl(0, -.02, .62, .12, .085, .5, 'z', 10).cyl(0, -.02, 1.45, .052, .046, 1.4, 'z', 8);
  g.cyl(0, -.02, 2.24, .085, .1, .26, 'z', 8).mat(MAT.LIGHT, GLOW).cyl(0, -.02, 2.375, .062, .05, .02, 'z', 8);                    // the one beam lens
  g.mat(MAT.METAL, 0x55564f); for (let i = 0; i < 3; i++) g.cyl(0, -.02, .98 + i * .1, .075, .075, .035, 'z', 8);
  for (let i = 0; i < 5; i++) g.box(.24 + .03 * i, .0 + .03 * i, -.3 - .02 * i, .1, .12, .1, { rz: .4 });                                            // feed chute
  return g;
}

/** The same part for the other side of the aircraft. */
function flip(a: Geo): Geo {
  const g = new Geo();
  for (let i = 0; i < a.mats.length; i += 3) for (const k of [i, i + 2, i + 1]) {
    g.pos.push(-a.pos[k * 3], a.pos[k * 3 + 1], a.pos[k * 3 + 2]); g.nor.push(-a.nor[k * 3], a.nor[k * 3 + 1], a.nor[k * 3 + 2]); g.uvs.push(a.uvs[k * 2], a.uvs[k * 2 + 1]);
    g.col.push(a.col[k * 3], a.col[k * 3 + 1], a.col[k * 3 + 2]); g.mats.push(a.mats[k]);
  }
  return g;
}


/** Left nozzle, pointing straight down. Origin on the swivel axis; -X is the hull side. */
function buildNozzle(): Geo {
  const g = new Geo(), M = JET.mouth, R = JET.r, seg = 16;
  g.mat(MAT.METAL, 0x55585a).cyl(-.24, 0, 0, .4, .37, .34, 'x', seg, false);                // elbow out of the bearing
  turned(g, [[R + .02, -M], [.415, -.5], [.44, -.46], [.445, -.12], [.4, .16], [.25, .34], [0, .4]], seg, (i, j) =>
    i === 0 ? g.mat(MAT.METAL, j % 2 ? BRONZE : BLUED) : i === 1 ? g.mat(MAT.METAL, DARK) : i === 2 ? g.mat(MAT.METAL, j % 4 ? 0x66605a : 0x56504a) : g.mat(MAT.PAINT, i === 3 ? GREY_L : GREY_D));
  turned(g, [[0, -.45], [.29, -.45], [R, -.57], [R, -M], [R + .02, -M]], seg, i => i < 1 ? g.mat(MAT.LIGHT, 0x7a2f12) : i < 3 ? g.mat(MAT.METAL, 0x17120f) : g.mat(MAT.METAL, 0x9a7a55));   // dark throat, ember at the bottom, bright lip
  g.mat(MAT.METAL, 0x3a322b); for (const z of [-.17, 0, .17]) g.box(0, -M + .12, z, 2 * Math.sqrt(R * R - z * z) - .01, .17, .025, { rx: .12 });   // turning vanes
  g.box(0, -M + .13, 0, .025, .15, 2 * R - .02);
  for (let i = 0; i < 8; i++) g.push(0, 0, 0, 0, (i + .5) / 8 * Math.PI * 2).mat(MAT.METAL, i % 2 ? 0x4f463d : 0x6a6259).box(0, -.6, .413, .19, .24, .03, { rx: .27, taper: [1.12, 1] }).pop();   // seal flaps
  g.mat(MAT.METAL, STEEL).cyl(.42, 0, 0, .21, .17, .1, 'x', 10).mat(MAT.FLAT, ORANGE).cyl(.475, 0, 0, .08, .08, .02, 'x', 8);
  g.mat(MAT.METAL, 0x8a8c8c); for (const z of [-.2, .2]) bar(g, [.4, -.02, z], [.41, -.5, z * .8], .045);   // actuators
  return g;
}

/** Compressor face: raked blades round a spinner, turning about Z. */
function buildFace(): Geo {
  const g = new Geo(), n = 16, R = .39; g.mat(MAT.METAL, 0x15171a).cyl(0, 0, -.03, R, R, .02, 'z', n);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, P = (r: number, t: number, z: number): V => [Math.cos(a + t) * r, Math.sin(a + t) * r, z]; g.mat(MAT.METAL, i % 2 ? 0x8b8f92 : 0x74787b).quad(P(.12, 0, .06), P(R, .06, .05), P(R, .27, -.01), P(.12, .3, 0)); }
  g.mat(MAT.METAL, STEEL).cyl(0, 0, .08, .14, .03, .16, 'z', 10).mat(MAT.FLAT, ORANGE).box(.05, 0, .1, .06, .035, .1, { ry: .6 }); return g;
}

/** Left flap. Origin on the hinge at the middle of its span. */
function buildFlap(): Geo {
  const g = new Geo(), m = wingAt(3.47).y, s = (x: number, a = -.02, b = TE - HINGE): V[] => { const o = wingAt(x), t = (z: number): number => o.t * .55 + (.012 - o.t * .55) * z / (TE - HINGE); return [[x - 3.47, o.y - m + t(a), a], [x - 3.47, o.y - m - t(a), a], [x - 3.47, o.y - m - t(b), b], [x - 3.47, o.y - m + t(b), b]]; };
  g.mat(MAT.PAINT, GREY_L); solid(g, s(FLAP[0]), s(3.549)); solid(g, s(3.55), s(FLAP[1]));
  g.mat(MAT.FLAT, ORANGE); solid(g, s(FLAP[1] - .5, -.47, -.64), s(FLAP[1] + .001, -.47, -.64)); return g;
}
/** Left tailplane: one piece, on a spigot. */
function buildTailplane(): Geo {
  const g = new Geo(), s = (x: number, y: number, f: number, b: number, t: number): V[] => [[x, y, f], [x, y + t, f - (f - b) * .35], [x, y, b], [x, y - t, f - (f - b) * .35]];
  g.mat(MAT.PAINT, GREY); solid(g, s(.1, 0, .62, -.72, .06), s(1.55, -.12, -.36, -1.02, .035)); g.mat(MAT.FLAT, TEAR); solid(g, s(1.55, -.12, -.36, -1.04, .036), s(1.86, -.145, -.62, -1.08, .02));
  g.mat(MAT.FLAT, ORANGE); solid(g, s(1.22, -.094, -.13, -.95, .046), s(1.34, -.104, -.21, -.97, .044)); return g;
}
/** Left rudder, already leaning with its fin. Origin half way up the hinge. */
function buildRudder(): Geo {
  const g = new Geo().push(FIN[0] - RUD[0], FIN[1] - RUD[1], -RUD[2], 0, 0, -CANT), s = (y: number, b: number): V[] => [[-.045, y, -6.12], [.045, y, -6.12], [.01, y, b], [-.01, y, b]];
  g.mat(MAT.PAINT, GREY_L); solid(g, s(.36, -6.66), s(1.88, -6.84)); g.mat(MAT.FLAT, SEAM).box(0, .8, -6.45, .075, .02, .36).box(0, 1.4, -6.45, .07, .02, .4); return g.pop();
}

const pair = (name: string, geo: Geo, [x, y, z]: V): Model['parts'] => [{ name: name + 'L', geo, pivot: [x, y, z], parent: 'hull' }, { name: name + 'R', geo: flip(geo), pivot: [-x, y, z], parent: 'hull' }];
export const models: Record<string, (r: () => number) => Model> = {
  apache_e: r => { const glass = new Geo(), noz = buildNozzle(), at = (q: V, s: number): { part: string; at: V } => ({ part: 'hull', at: [q[0] * s, q[1], q[2] + NOSE + .25] }), [a, b] = PODS.map(p => p.c); return {
    parts: [
      { name: 'hull', geo: buildHull(r, glass) }, { name: 'gun', geo: buildGun(), pivot: [0, .82, 4.2], parent: 'hull' },
      ...pair('nozF', noz, NOZ_F), ...pair('nozR', noz, NOZ_R), ...pair('ail', buildFlap(), [3.47, wingAt(3.47).y, HINGE]), ...pair('elv', buildTailplane(), ELV), ...pair('rud', buildRudder(), RUD), ...pair('cmp', buildFace(), CMP),
      { name: 'glass', geo: glass, parent: 'hull' },
    ],
    muzzles: [{ part: 'gun', at: [0, -.02, 2.4] }, at(a, 1), at(b, -1), at(b, 1), at(a, -1)],
    exhaust: [0, 2.29, -6.9],
  }; },
};
