// Kestrel Jump Jet: the Meridian Pact's top attack aircraft.
// Drawn from the bird: a hooked beak, hooded eyes under a hard brow, dark "tear" stripes down the cheeks, hunched shoulders over two big intakes,
// thin wings that grow out of the shoulders, boxes of missiles faired in under them and a splayed twin-fin tail. It hangs on four swivelling nozzles, two ahead of the wing and two behind it, where the camera sees them.
// It is only ever seen flying, so the legs are up: their doors lie flush in the belly.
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
  sec(8.0, .06, 1.6, .09, 1.48, 1.3, .04, 1.18),      // the hook
  sec(7.3, .17, 1.83, .27, 1.64, 1.38, .15, 1.24),
  sec(6.2, .34, 2.06, .52, 1.8, 1.46, .32, 1.2),
  sec(5.3, .46, 2.2, .69, 1.92, 1.48, .42, 1.16),
  sec(4.5, .56, 2.32, .8, 2.0, 1.5, .5, 1.14),
  sec(3.1, .74, 2.46, .92, 2.1, 1.52, .6, 1.12),
  sec(1.9, .78, 2.54, .96, 2.15, 1.52, .66, 1.12),
  sec(-1.2, .8, 2.6, .98, 2.2, 1.54, .68, 1.16),
  sec(-3.4, .7, 2.64, .92, 2.36, 1.7, .58, 1.42),
  sec(-5.0, .5, 2.68, .74, 2.46, 1.94, .46, 1.74),
  sec(-6.1, .36, 2.68, .5, 2.52, 2.05, .34, 1.88),
];
/** The section at any z. */
const bodyAt = (z: number): Sec => { let i = 1; while (i < BODY.length - 1 && z < BODY[i].z) i++; const a = BODY[i - 1], b = BODY[i], k = (a.z - z) / (a.z - b.z), m = (n: keyof Sec): number => a[n] + (b[n] - a[n]) * k; return sec(z, m('wt'), m('yt'), m('wm'), m('yu'), m('yl'), m('wb'), m('yb')); };
/** Spine from the back of the canopy to the tail. */
const SPINE: Sec[] = [sec(1.95, .36, 3.07, .6, 2.9, 2.55, .82, 2.4), sec(.6, .33, 3.1, .58, 2.9, 2.55, .84, 2.4), sec(-1.5, .27, 3.03, .5, 2.86, 2.55, .78, 2.4), sec(-4.0, .18, 2.92, .34, 2.8, 2.55, .56, 2.4), sec(-6.1, .1, 2.8, .2, 2.73, 2.55, .32, 2.45)];
/** Half width of the flank at z. */
const flank = (z: number): number => bodyAt(z).wm;
/** Thin plate lying on both flanks. Points are [z, y]. */
const onFlank = (g: Geo, pts: [number, number][], out = 0.012): void => { g.mirror(() => face(g, pts.map(([z, y]): V => [flank(z) + out, y, z]), [0, 2, 0])); };

/** Plate lying flush under the belly, on both sides of the keel. Points are [x, z]. */
const onBelly = (g: Geo, pts: [number, number][], out = .008): void => { g.mirror(() => { const v = pts.map(([x, z]): V => [x, bodyAt(z).yb - out, z]); for (let i = 1; i < v.length - 1; i++) face(g, [v[0], v[i], v[i + 1]], [0, 9, 0]); }); };
/** A shut gear bay on each side: a door a shade off the paint, cut in two, inside a fine dark joint. */
const bay = (g: Geo, x0: number, x1: number, z0: number, z1: number): void => {
  const q = (a: number, b: number, c: number, d: number, out: number) => onBelly(g, [[a, c], [b, c], [b, d], [a, d]], out), m = z0 + (z1 - z0) * .6, t = .022;
  g.mat(MAT.FLAT, SEAM); q(x0 - t, x1 + t, z0 + t, z1 - t, .006); g.mat(MAT.PAINT, GREY_D); q(x0, x1, z0, m + t / 2, .01); q(x0, x1, m - t / 2, z1, .01); g.mat(MAT.FLAT, ORANGE); q(x1 - .1, x1 - .03, z0 - .05, z0 - .22, .013);
};

/** Left engine trunk: from the intake lip back past both nozzle seats. z, inboard x, outboard x, bottom, top, chamfer, and how far the top leans forward. */
const TRUNK: [number, number, number, number, number, number, number][] = [[3.6, 1.0, 1.82, 1.5, 2.52, .16, .6], [2.75, .9, 1.82, 1.42, 2.6, .16, 0], [2.15, .8, 1.62, 1.42, 2.64, .16, 0], [1.05, .8, 1.6, 1.42, 2.66, .16, 0], [-1.2, .8, 1.5, 1.42, 2.66, .16, 0], [-2.6, .8, 1.32, 1.48, 2.66, .16, 0], [-3.65, .7, 1.27, 1.6, 2.66, .16, 0], [-4.95, .4, .72, 1.92, 2.66, .14, 0]];
const trunk = ([z, xi, xo, yb, yt, c, k]: typeof TRUNK[number], q = 0): V[] => ([[xi + q, yb + q], [xo - c, yb + q], [xo - q, yb + c], [xo - q, yt - c], [xo - c * 1.4, yt - q], [xi + q, yt - q]] as [number, number][]).map(([x, y]): V => [x, y, z + (y - 2) * k]);
const side = (z: number): number => { for (let i = 1; i < TRUNK.length; i++) { const a = TRUNK[i - 1], b = TRUNK[i]; if (z >= b[0]) return a[2] + (b[2] - a[2]) * (a[0] - z) / (a[0] - b[0]); } return .72; };
/** Thin plate on both engine trunks. Points are [z, y]. */
const onTrunk = (g: Geo, pts: [number, number][], out = .012): void => { g.mirror(() => { const v = pts.map(([z, y]): V => [side(z) + out, y, z]); for (let i = 1; i < v.length - 1; i++) face(g, [v[0], v[i], v[i + 1]], [0, 2, 0]); }); };

/** Left wing at x: height, leading edge, half thickness. The hinge line behind it is straight, so the flaps can turn about X. */
const HINGE = -1.78, TE = -2.4, FLAP: [number, number] = [2.36, 4.58];
const wingAt = (x: number): { y: number; f: number; t: number } => x < 3.55 ? { y: 2.64 - (x - 1.4) * .054, f: 1.5 - (x - 1.4) * .95, t: .11 - (x - 1.4) * .018 } : { y: 2.524 - (x - 3.55) * .13, f: -.4 - (x - 3.55) * .56, t: .071 - (x - 3.55) * .02 };
const cut = (x: number, o = wingAt(x)): V[] => { const L = o.f - HINGE, z = o.f - L * .3; return [[x, o.y, o.f], [x, o.y + o.t, z], [x, o.y + o.t * .55, HINGE], [x, o.y - o.t * .55, HINGE], [x, o.y - o.t * .7, z]]; };
/** Thin plate on top of both wings, bent to follow the skin. Four corners, [x, z]. */
const onWing = (g: Geo, c: [number, number][], out = .012): void => {
  const at = (u: number, v: number): V => { const m = (i: 0 | 1): number => (c[0][i] * (1 - u) + c[1][i] * u) * (1 - v) + (c[3][i] * (1 - u) + c[2][i] * u) * v, x = m(0), z = m(1), o = wingAt(x), q = o.f - (o.f - HINGE) * .3, k = z > q ? (o.f - z) / (o.f - q) : 1 - .45 * (q - z) / (q - HINGE); return [x, o.y + o.t * k + out, z]; };
  const len = (a: [number, number], b: [number, number]): number => Math.max(1, Math.min(5, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / .22))), n = len(c[0], c[1]), h = len(c[1], c[2]);
  g.mirror(() => { for (let i = 0; i < n; i++) for (let j = 0; j < h; j++) { const a = at(i / n, j / h), b = at((i + 1) / n, j / h), d = at((i + 1) / n, (j + 1) / h), e = at(i / n, (j + 1) / h), q: V = [a[0], a[1] - 9, a[2]]; face(g, [a, b, d], q); face(g, [a, d, e], q); } });
};

/** Hinge of each nozzle on the left side: ahead of the wing and behind it. */
const NOZ_F: V = [1.94, 2.0, 1.6], NOZ_R: V = [1.64, 2.08, -3.1];
/** Tubes on the left, straight from the rails that flight.ts hangs the missiles on, sorted into the inner and the outer pod. */
const TUBES = FRAMES.apache_e.rails.filter(q => q.at[0] > 0).map(q => q.at), PODS = [TUBES.filter(q => q[0] < 3.6), TUBES.filter(q => q[0] > 3.6)].map(t => ({ t, c: middle(t) }));
const NOSE = .33;                                                                          // from a missile's middle to the front of its pod
const CANT = .58, FIN: V = [.46, 2.62, 0], RUD: V = [FIN[0] + .98 * Math.sin(CANT), FIN[1] + .98 * Math.cos(CANT), -6.12];
const ELV: V = [.74, 2.3, -5.6], CMP: V = [1.41, 2.0, 2.78];

function buildPod(g: Geo, t: V[], c: V): void {
  const f = c[2] + NOSE, w = .25, h = .37, k = .08;
  const rim = (q: number, z: number): V[] => ([[-w + k, -h], [w - k, -h], [w, -h + k], [w, h - k], [w - k, h], [-w + k, h], [-w, h - k], [-w, -h + k]] as [number, number][]).map(([x, y]): V => [c[0] + x * q, c[1] + y * q, z]);
  g.mat(MAT.PAINT, GREY); wrap(g, [rim(1, f), rim(1, f - 1.35), rim(.86, f - 1.72), rim(.58, f - 2.05)]);
  g.mat(MAT.PAINT, GREY_L); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, a = rim(1, f), b = rim(.9, f + .015), d = rim(.88, f - .22); face(g, [a[i], a[j], b[j], b[i]], [c[0], c[1], f - 1]); inner(g, [b[i], b[j], d[j], d[i]], [c[0], c[1], f - .1]); }
  g.mat(MAT.FLAT, 0x0c0d0e); face(g, rim(.9, f - .2), [c[0], c[1], f - 1]); face(g, rim(.58, f - 2.05), c);
  for (const [x, y] of t) {                                                                 // six launch tubes with bright mouths, and their blow-out ports at the back
    g.push(x, y, f, Math.PI / 2).mat(MAT.FLAT, DARK); turned(g, [[.088, .03], [.088, -.2]], 8, () => g.mat(MAT.FLAT, 0x141516));
    turned(g, [[.108, -.2], [.108, .03], [.088, .03]], 8, i => g.mat(MAT.METAL, i ? 0x9a9c9a : STEEL)); g.pop();
    g.mat(MAT.METAL, SOOT).cyl(c[0] + (x - c[0]) * .55, c[1] + (y - c[1]) * .58, f - 2.05, .045, .055, .04, 'z', 6);
  }
  for (const [z, d, m] of [[f - .3, .07, ORANGE], [f - 1.3, .03, SEAM], [f - .78, .025, SEAM]] as const) { g.mat(MAT.FLAT, m); wrap(g, [rim(1.012, z), rim(1.012, z - d)]); }
  g.mat(MAT.FLAT, 0xc9c6b4).box(c[0] + w + .004, c[1] + .12, f - .56, .012, .1, .2).mat(MAT.LIGHT, GLOW).box(c[0] + w + .006, c[1] - .16, f - .5, .014, .05, .12);
  // a broad saddle that narrows into the wing, so pod and wing are one shape with no daylight or braces between them
  const o = wingAt(c[0]), a = c[1] + h - .03, q = Math.min(f - .4, o.f - .1); g.mat(MAT.PAINT, GREY_D);
  solid(g, [[c[0] - .16, a, f - .25], [c[0] + .16, a, f - .25], [c[0] + .12, a, f - 1.6], [c[0] - .12, a, f - 1.6]], [[c[0] - .06, o.y, q], [c[0] + .06, o.y, q], [c[0] + .035, o.y - .02, f - 1.72], [c[0] - .035, o.y - .02, f - 1.72]]);
}

function buildHull(r: () => number, glass: Geo): Geo {
  const g = new Geo().mat(MAT.PAINT, GREY);
  loft(g, BODY); loft(g, SPINE);
  g.mat(MAT.FLAT, TEAR);                                                                    // dark horn of the beak, hooked down
  loft(g, [sec(8.2, .025, 1.42, .04, 1.33, 1.16, .02, 1.05), sec(8.04, .07, 1.61, .105, 1.48, 1.27, .05, 1.12), sec(7.5, .16, 1.8, .25, 1.63, 1.36, .14, 1.2)]);

  // --- head: two in tandem under hooded glass ---
  const lo = ([x, y, z]: V): V => [x, y > 2.4 ? 2.4 + (y - 2.4) * .66 : y, z];               // the whole canopy sits low, faired into the spine
  const c: V = [0, 2.4, 3], N: V = [0, 2.2, 5.75], T = lo([0, 3.0, 4.5]), cb: V = [.54, 2.28, 4.8], ct = lo([.33, 2.98, 4.24]), mb: V = [.74, 2.44, 3.1], mt = lo([.42, 3.39, 3.02]), rb: V = [.76, 2.52, 1.92], rt = lo([.39, 3.44, 1.92]);
  g.mirror(() => {
    glass.mat(MAT.GLASS, 0x1d2b31); for (const f of [[N, cb, ct], [N, ct, T], [cb, mb, mt], [cb, mt, ct], [mb, rb, rt], [mb, rt, mt]]) { face(glass, f, c); face(glass, f.map(([x, y, z]): V => [-x, y, z]), c); }
    g.mat(MAT.PAINT, GREY_D); bar(g, cb, ct, .07, .08); bar(g, mb, mt, .1, .09); bar(g, ct, mt, .08, .07); bar(g, mt, rt, .08, .07); bar(g, N, cb, .08, .08); bar(g, T, ct, .06, .07);
    // the brow: overhangs the windscreen, low in the middle and high at the temple, so the machine glares
    g.mat(MAT.PAINT, GREY_L); solid(g, ([[0, 2.96, 4.78], [.43, 3.05, 4.1], [.48, 3.4, 3.0], [0, 3.42, 3.0]] as V[]).map(lo), ([[0, 3.09, 4.56], [.32, 3.16, 4.02], [.34, 3.5, 3.0], [0, 3.53, 3.0]] as V[]).map(lo));
    solid(g, ([[0, 3.42, 3.0], [.48, 3.4, 3.0], [.44, 3.43, 1.85], [0, 3.46, 1.85]] as V[]).map(lo), ([[0, 3.53, 3.0], [.34, 3.5, 3.0], [.33, 3.48, 1.85], [0, 3.52, 1.85]] as V[]).map(lo));
    // armoured sill below the side glass
    g.mat(MAT.PAINT, GREY_D); solid(g, [[.56, 2.2, 4.95], [.88, 2.12, 3.1], [.95, 2.16, 1.85], [.6, 2.3, 1.85], [.5, 2.2, 3.1]], [[.52, 2.32, 4.8], [.79, 2.5, 3.1], [.81, 2.58, 1.85], [.6, 2.58, 1.85], [.5, 2.48, 3.1]]);
    g.mat(MAT.METAL, DARK); bar(g, [.1, 2.3, 5.5], [.26, 2.66, 4.72], .018);
  });
  g.mat(MAT.PAINT, GREY_D); bar(g, N, T, .09, .09);
  g.mat(MAT.FLAT, 0x121416).box(0, 2.56, 2.0, 1.1, .5, .05).box(0, 2.46, 3.35, .96, .44, .06); panel(g, 2.36, 4.6, .74, 0xff8a3c); panel(g, 2.6, 3.28, .74, 0xff8a3c);
  airman(g, 0, 2.6, 3.9, .12, 'pact', .12); airman(g, 0, 2.86, 2.56, -.25, 'pact', .12);

  // tear stripes down the cheeks, the orange chevron on the beak, sensors
  g.mat(MAT.FLAT, TEAR); onFlank(g, [[5.15, bodyAt(5.15).yu], [4.62, bodyAt(4.62).yu], [4.2, 1.52], [4.8, 1.51]]);
  g.mirror(() => { const e = (z: number, k: number): V => { const b = bodyAt(z); return [b.wm + (b.wt - b.wm) * k + .012, b.yu + (b.yt - b.yu) * k + .008, z]; }; face(g, [e(5.15, 0), e(5.15, 1), e(4.62, 1), e(4.62, 0)], [0, 2, 4.8]); });
  g.mat(MAT.FLAT, ORANGE); g.mirror(() => { const y = (z: number): number => bodyAt(z).yt + .014; face(g, [[0, y(7.1), 7.1], [0, y(6.86), 6.86], [.27, y(6.3), 6.3], [.24, y(6.58), 6.58]], [0, 1.5, 6.6]); });
  g.mirror(() => {
    g.push(.31, 1.56, 6.9, 0, .32).mat(MAT.PAINT, GREY_D).box(.02, 0, 0, .16, .2, .4, { bevel: .04 }).mat(MAT.GLASS, 0x3a1d14).box(.02, 0, .202, .1, .13, .02).pop();   // eyes, sunk in the cheeks
    g.mat(MAT.LIGHT, 0xfff0cf).cyl(.4, 1.33, 6.1, .05, .05, .1, 'z', 8);
    g.mat(MAT.METAL, STEEL); bar(g, [.13, 1.72, 7.5], [.14, 1.73, 8.35], .016);             // pitot probes
  });
  g.mat(MAT.METAL, STEEL).cyl(0, 1.12, 4.2, .3, .4, .1, 'y', 14);                           // chin ring that carries the gun

  // --- engine trunks: raked mouths, ducts you can see down, seats and scorched heat shields for the nozzles ---
  g.mirror(() => {
    const L = trunk(TRUNK[0]), I = trunk(TRUNK[0], .07), D = trunk([2.72, 1.0, 1.82, 1.46, 2.56, .16, 0], .07), m: V = [1.41, 2.0, 3];
    g.mat(MAT.PAINT, GREY); wrap(g, TRUNK.map(q => trunk(q)));
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; g.mat(MAT.FLAT, i === 2 ? ORANGE : TEAR); face(g, [L[i], L[j], I[j], I[i]], [1.41, 2.0, 0]); g.mat(MAT.METAL, 0x2a2c2e); inner(g, [I[i], I[j], D[j]], m); inner(g, [I[i], D[j], D[i]], m); }
    g.mat(MAT.FLAT, 0x0a0b0c); face(g, D, [1.41, 2.0, 0]);
    g.mat(MAT.METAL, STEEL).box(1.41, 2.0, 3.0, .72, .03, .1);   // strut across the duct
    // splitter plate, close against the cheek and raked to a point
    g.mat(MAT.PAINT, GREY_L); solid(g, [[.96, 1.46, 3.0], [.96, 1.48, 3.5], [.92, 1.9, 4.4], [.94, 2.5, 3.98], [.96, 2.54, 3.0]], [[1.01, 1.46, 3.0], [1.01, 1.48, 3.46], [.95, 1.9, 4.34], [.98, 2.5, 3.94], [1.01, 2.54, 3.0]]);
    // canard: a thin barb behind the lip
    g.mat(MAT.PAINT, GREY_D); solid(g, [[1.76, 2.3, 3.35], [1.76, 2.35, 2.95], [1.76, 2.3, 2.5]], [[2.72, 2.36, 2.52], [2.72, 2.375, 2.42], [2.72, 2.36, 2.2]]);
    g.mat(MAT.FLAT, ORANGE); solid(g, [[2.52, 2.346, 2.71], [2.52, 2.378, 2.52], [2.52, 2.346, 2.25]], [[2.74, 2.36, 2.52], [2.74, 2.382, 2.42], [2.74, 2.36, 2.19]]);
    // strake: carries the leading edge forward over the front nozzle to the intake, so wing and trunk run together
    const e = wingAt(2.75); g.mat(MAT.PAINT, GREY); solid(g, [[1.44, 2.6, 2.75], [1.72, 2.58, 2.3], [2.12, 2.58, 1.15], [2.75, e.y, e.f - .04], [2.75, e.y + .05, e.f - .5], [1.44, 2.66, .5]], [[1.44, 2.52, 2.75], [1.72, 2.55, 2.3], [2.12, 2.55, 1.15], [2.75, e.y - .012, e.f - .04], [2.75, e.y - .03, e.f - .5], [1.44, 2.5, .5]]);
    g.mat(MAT.FLAT, TEAR); solid(g, [[1.7, 2.595, 2.38], [1.7, 2.595, 2.24], [2.08, 2.592, 1.15], [2.13, 2.592, 1.22]], [[1.7, 2.535, 2.38], [1.7, 2.535, 2.24], [2.08, 2.538, 1.15], [2.13, 2.538, 1.22]]);
    for (const [p, o] of [[NOZ_F, 1.62], [NOZ_R, 1.32]] as const) {
      g.mat(MAT.METAL, STEEL).cyl(o - .03, p[1], p[2], .5, .47, .1, 'x', 16, false).cyl(o + .01, p[1], p[2], .47, .42, .06, 'x', 16);
    }
    // cooling louvres over each seat and a hatch between them, all flush
    g.mat(MAT.FLAT, DARK); for (const z of [2.0, -2.75]) for (let i = 0; i < 4; i++) g.box(1.1, 2.655, z - i * .17, .34, .025, .09, { rx: .2 });
    g.mat(MAT.PAINT, GREY_L).box(1.13, 2.663, .55, .4, .02, .8, { bevel: .008 });
    g.mat(MAT.LIGHT, 0xff4a30).box(side(2.6) + .005, 2.2, 2.6, .03, .06, .2);
  });
  // stained metal where the exhaust sweeps back
  g.mat(MAT.METAL, 0x4b4844); onTrunk(g, [[1.05, 2.36], [-.1, 2.44], [-.1, 1.62], [1.05, 1.56]]); g.mat(MAT.FLAT, SOOT); onTrunk(g, [[.95, 2.24], [-.62, 2.24], [-.4, 1.98], [-.62, 1.76], [.95, 1.7]], .02);
  g.mat(MAT.METAL, 0x4b4844); onTrunk(g, [[-3.62, 2.42], [-4.55, 2.4], [-4.55, 1.98], [-3.62, 1.76]]); g.mat(MAT.FLAT, SOOT); onTrunk(g, [[-3.6, 2.28], [-4.75, 2.28], [-4.6, 2.12], [-4.75, 2.04], [-3.6, 1.88]], .02);
  // seams, doors and chevrons on the trunks
  g.mat(MAT.FLAT, SEAM); for (const z of [-.75, -1.55]) onTrunk(g, [[z, 2.48], [z - .03, 2.48], [z - .03, 1.6], [z, 1.6]]); onTrunk(g, [[-.75, 1.74], [-1.55, 1.74], [-1.55, 1.715], [-.75, 1.715]]); onTrunk(g, [[2.72, 2.1], [2.2, 2.1], [2.2, 2.07], [2.72, 2.07]]);
  g.mat(MAT.FLAT, ORANGE); for (const [y0, y1] of [[2.4, 2.12], [1.84, 2.12]] as const) onTrunk(g, [[-1.95, y0], [-2.2, y0], [-1.98, y1], [-1.73, y1]]);

  // --- spine: overlapping back plates like a wasp's abdomen, vents, aerials ---
  const ridge = (z: number): number => { for (let i = 1; i < SPINE.length; i++) { const a = SPINE[i - 1], b = SPINE[i]; if (z >= b.z) return a.yt + (b.yt - a.yt) * (a.z - z) / (a.z - b.z); } return SPINE[4].yt; };
  for (let i = 0; i < 6; i++) {
    const z = .9 - i * .98, w = .37 - i * .043, p = (h: number): V[] => ([[-w, -.1], [0, .26], [w, -.1], [w * .75, -.66], [-w * .75, -.66]] as [number, number][]).map(([x, q]): V => [x, ridge(z + q) + h, z + q]);
    g.mat(MAT.PAINT, i % 2 ? GREY_L : TEAR); solid(g, p(.022), p(-.12));
  }
  g.mirror(() => { g.mat(MAT.METAL, DARK); for (let i = 0; i < 5; i++) g.box(.465, 3.0, 1.5 - i * .24, .18, .02, .13, { rz: -.66 }); for (let i = 0; i < 3; i++) g.box(.36, 2.93 - i * .01, -2.1 - i * .24, .16, .02, .13, { rz: -.62 }); });
  g.mat(MAT.PAINT, GREY_D); for (const [y, z, h] of [[3.1, -.9, .2]] as const) solid(g, [[-.02, y - .12, z + .2], [.02, y - .12, z + .2], [.02, y - .12, z - .2], [-.02, y - .12, z - .2]], [[-.012, y + h, z - .1], [.012, y + h, z - .1], [.012, y + h, z - .3], [-.012, y + h, z - .3]]);
  g.mat(MAT.LIGHT, 0xff4a30).cyl(0, 3.1, .06, .05, .035, .07, 'y', 8);

  // --- wings: shoulder high, drooped, a dogtooth half way, straight hinge line ---
  g.mirror(() => {
    g.mat(MAT.PAINT, GREY); solid(g, cut(1.4), cut(3.549)); solid(g, cut(3.55), cut(5.02));
    const tail = (a: number, b: number): void => { const s = (x: number): V[] => { const o = wingAt(x); return [[x, o.y + o.t * .55, HINGE + .01], [x, o.y - o.t * .55, HINGE + .01], [x, o.y - .012, TE], [x, o.y + .012, TE]]; }; solid(g, s(a), s(b)); };
    g.mat(MAT.PAINT, GREY_D); tail(1.4, FLAP[0] - .02); tail(FLAP[1] + .02, 5.02);
    g.mat(MAT.FLAT, TEAR);                                                                   // dark leading edges
    for (const [a, b] of [[2.75, 3.53], [3.58, 5.02]]) { const s = (x: number): V[] => { const o = wingAt(x); return [[x, o.y, o.f + .03], [x, o.y + o.t * .5 + .004, o.f - .13], [x, o.y - o.t * .4 - .004, o.f - .13]]; }; solid(g, s(a), s(b)); }
    // wingtip rail with one slim missile
    g.mat(MAT.METAL, STEEL).box(5.06, wingAt(5.02).y, -1.75, .08, .07, 1.3, { bevel: .025 });
    const y = wingAt(5.02).y, x = 5.17; g.mat(MAT.FLAT, 0xa9abaa).cyl(x, y, -1.45, .07, .07, 2.1, 'z', 8, false).mat(MAT.FLAT, ORANGE).cyl(x, y, -.75, .074, .074, .08, 'z', 8, false).mat(MAT.GLASS, 0x20272b).cyl(x, y, -.3, .07, .02, .2, 'z', 8).mat(MAT.FLAT, SOOT).cyl(x, y, -2.52, .055, .07, .04, 'z', 8);
    g.mat(MAT.FLAT, TEAR); for (const q of [Math.PI / 4, -Math.PI / 4]) g.push(x, y, 0, 0, 0, q).box(0, 0, -2.3, .34, .012, .3).box(0, 0, -.62, .24, .012, .13).pop();
    g.mat(MAT.LIGHT, 0xff4a30).box(5.09, y + .07, -1.2, .06, .04, .14);
    // flap track fairings
    g.mat(MAT.PAINT, GREY_L); for (const q of [2.62, 3.58, 4.4]) g.box(q, wingAt(q).y - .055, HINGE + .02, .07, .08, .66, { bevel: .03 });
    for (const p of PODS) buildPod(g, p.t, p.c);
  });
  g.mat(MAT.FLAT, ORANGE); onWing(g, [[2.1, -.62], [3.1, -1.26], [3.1, -1.56], [2.1, -.92]]); onWing(g, [[4.1, -1.0], [3.1, -1.26], [3.1, -1.56], [4.1, -1.3]]);
  g.mat(MAT.FLAT, SEAM); onWing(g, [[2.36, .2], [2.39, .2], [2.39, -1.76], [2.36, -1.76]]); onWing(g, [[3.0, -.33], [3.03, -.33], [3.03, -1.76], [3.0, -1.76]]); onWing(g, [[4.55, -1.24], [4.58, -1.24], [4.58, -1.76], [4.55, -1.76]]); onWing(g, [[1.7, -1.62], [5.0, -1.7], [5.0, -1.73], [1.7, -1.65]]);
  g.mat(MAT.PAINT, GREY_L); onWing(g, [[2.5, -.1], [2.9, -.3], [2.9, -.52], [2.5, -.36]]); onWing(g, [[3.75, -.86], [4.3, -1.05], [4.3, -1.2], [3.75, -1.08]]);

  // --- belly: the legs are up, one ahead and two amidships, with a pair of long doors between them ---
  bay(g, .03, .27, 3.55, 2.2); bay(g, .3, .62, -.1, -1.75); g.mat(MAT.FLAT, SEAM); onBelly(g, [[.02, 1.75], [.56, 1.75], [.56, 1.725], [.02, 1.725]]); onBelly(g, [[.02, .15], [.56, .15], [.56, .125], [.02, .125]]); onBelly(g, [[.535, 1.75], [.56, 1.75], [.56, .125], [.535, .125]]); onBelly(g, [[0, 1.75], [.012, 1.75], [.012, .125], [0, .125]]);

  // --- tail: splayed fins, stubs for the tailplanes, and the cruise nozzle between them ---
  g.mirror(() => {
    g.push(...FIN, 0, 0, -CANT);
    const e = (x: number, p: [number, number][]): V[] => p.map(([y, z]): V => [x, y, z]), low: [number, number][] = [[-.12, -3.3], [.34, -4.1], [.34, -6.1], [.34, -6.62], [-.12, -6.3]], mid: [number, number][] = [[.34, -4.1], [1.62, -5.72], [1.62, -6.1], [.34, -6.1]], tip: [number, number][] = [[1.62, -5.72], [1.86, -6.12], [1.86, -7.12], [1.62, -6.86]];
    g.mat(MAT.PAINT, GREY); solid(g, e(-.05, low), e(.05, low)); solid(g, e(-.04, mid), e(.04, mid)); g.mat(MAT.FLAT, TEAR); solid(g, e(-.03, tip), e(.03, tip));
    g.mat(MAT.FLAT, ORANGE); for (const x of [-.046, .046]) { const q: V = [0, 1, -5.6]; face(g, e(x, [[1.36, -5.62], [.94, -5.22], [.94, -5.48], [1.36, -5.88]]), q); face(g, e(x, [[.52, -5.62], [.94, -5.22], [.94, -5.48], [.52, -5.88]]), q); }
    g.mat(MAT.METAL, STEEL); for (const y of [.5, .98, 1.46]) g.box(0, y, -6.1, .1, .06, .14);   // rudder hinges
    g.mat(MAT.LIGHT, 0xff4a30).box(0, 1.87, -6.65, .05, .04, .22); g.pop();
    g.mat(MAT.METAL, STEEL).cyl(.67, ELV[1], ELV[2], .17, .12, .38, 'x', 10);
    g.mat(MAT.PAINT, GREY_D); solid(g, [[.42, 1.95, -4.5], [.5, 1.95, -4.5], [.5, 1.98, -5.5], [.42, 1.98, -5.5]], [[.74, 1.52, -5.4], [.77, 1.52, -5.4], [.77, 1.52, -5.95], [.74, 1.52, -5.95]]);   // ventral fins
    g.mat(MAT.PAINT, GREY_L).box(.875, 2.3, -4.5, .06, .34, .5, { bevel: .02, ry: .3 }); g.mat(MAT.FLAT, DARK); for (let i = 0; i < 6; i++) g.box(.95 - Math.floor(i / 2) * .046, 2.38 - (i % 2) * .16, -4.35 - Math.floor(i / 2) * .15, .02, .11, .1, { ry: .3 });   // flare dispenser
  });
  g.push(0, 2.29, -6.0); g.mat(MAT.METAL, STEEL).cyl(0, 0, -.1, .44, .5, .3, 'z', 14).mat(MAT.LIGHT, GLOW).cyl(0, 0, -.36, .34, .34, .04, 'z', 14).mat(MAT.LIGHT, CORE).cyl(0, 0, -.44, .16, .2, .16, 'z', 10);
  for (let i = 0; i < 12; i++) g.push(0, 0, -.22, 0, 0, i / 12 * Math.PI * 2).mat(MAT.METAL, i % 2 ? BRONZE : 0x4b4844).box(0, .41, -.3, .235, .045, .66, { rx: .12 }).pop();
  g.pop();

  // --- small fittings ---
  g.mirror(() => { g.mat(MAT.PAINT, GREY_L).box(.78, 2.12, 4.05, .07, .1, .2, { bevel: .025 }).mat(MAT.GLASS, 0x20272b).cyl(.82, 2.12, 4.05, .04, .036, .02, 'x', 8); });   // warning receivers
  g.mat(MAT.LIGHT, 0xff4a30).cyl(0, 1.13, -.02, .05, .035, .05, 'y', 8);
  for (let i = 0; i < 5; i++) { const z = -.1 - 2.2 * r(), y = 2.2 + r() * .08, w = .16 + r() * .2, h = .1 + r() * .1; g.mat(MAT.PAINT, r() > .5 ? GREY_L : GREY_D); onTrunk(g, [[z, y + h], [z - w, y + h], [z - w, y], [z, y]], .008); }   // patched panels: every airframe has flown before
  return g;
}

function buildGun(): Geo {
  const g = new Geo().mat(MAT.PAINT, GREY_D), GREEN = 0x3dffa2, y = -.06;
  // drum on the chin ring, breech block with a coolant bottle each side
  g.cyl(0, .06, 0, .4, .34, .26, 'y', 14).box(0, y, .02, .46, .42, 1.5, { bevel: .08, taper: [.86, .9] });
  g.mirror(() => { g.mat(MAT.PAINT, GREY_L).cyl(.3, y, -.02, .13, .13, 1.0, 'z', 10); g.mat(MAT.METAL, 0x55564f); for (const z of [-.36, .32]) g.cyl(.3, y, z, .142, .142, .07, 'z', 10); g.mat(MAT.FLAT, ORANGE).cyl(.3, y, .5, .1, .06, .05, 'z', 10); });
  // the tube: as thick as a tank gun, ringed with cooling collars, the light inside showing through slots between them
  g.mat(MAT.METAL, STEEL).cyl(0, y, 1.0, .2, .17, .6, 'z', 12).cyl(0, y, 1.95, .13, .13, 1.5, 'z', 12);
  g.mat(MAT.LIGHT, GREEN).box(0, y, 1.9, .275, .035, 1.2).box(0, y, 1.9, .035, .275, 1.2);
  for (let i = 0; i < 6; i++) g.mat(MAT.METAL, i % 2 ? 0x55564f : 0x7d8182).cyl(0, y, 1.34 + i * .235, .185, .185, .09, 'z', 12);
  // flared shroud round one big lens
  g.mat(MAT.PAINT, GREY_L).cyl(0, y, 2.82, .17, .235, .36, 'z', 14).mat(MAT.FLAT, ORANGE).cyl(0, y, 2.9, .232, .24, .06, 'z', 14).mat(MAT.METAL, 0x15171a).cyl(0, y, 3.005, .205, .205, .02, 'z', 14).mat(MAT.LIGHT, GREEN).cyl(0, y, 3.02, .15, .12, .03, 'z', 14);
  for (let k = 0; k < g.pos.length; k++) if (k % 3 !== 2) g.pos[k] *= 1.3;   // stouter all round, no longer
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
  g.mat(MAT.METAL, 0x55585a).cyl(-.26, 0, 0, .4, .37, .34, 'x', seg, false);                // elbow out of the bearing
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
  const g = new Geo(), n = 16, R = .335; g.mat(MAT.METAL, 0x15171a).cyl(0, 0, -.03, R, R, .02, 'z', n);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, P = (r: number, t: number, z: number): V => [Math.cos(a + t) * r, Math.sin(a + t) * r, z]; g.mat(MAT.METAL, i % 2 ? 0x34373a : 0x2a2d30).quad(P(.11, 0, .06), P(R, .06, .05), P(R, .27, -.01), P(.11, .3, 0)); }
  g.mat(MAT.METAL, STEEL).cyl(0, 0, .08, .14, .03, .16, 'z', 10).mat(MAT.FLAT, ORANGE).box(.05, 0, .1, .04, .02, .06, { ry: .6 }); return g;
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
  g.mat(MAT.PAINT, GREY); solid(g, s(.1, 0, .66, -.72, .045), s(1.5, -.12, -.56, -1.1, .026)); g.mat(MAT.FLAT, TEAR); solid(g, s(1.5, -.12, -.56, -1.12, .027), s(1.8, -.145, -.9, -1.22, .014));
  g.mat(MAT.FLAT, ORANGE); solid(g, s(1.18, -.093, -.26, -1.03, .036), s(1.3, -.103, -.365, -1.06, .034)); return g;
}
/** Left rudder, already leaning with its fin. Origin half way up the hinge. */
function buildRudder(): Geo {
  const g = new Geo().push(FIN[0] - RUD[0], FIN[1] - RUD[1], -RUD[2], 0, 0, -CANT), s = (y: number, b: number): V[] => [[-.034, y, -6.12], [.034, y, -6.12], [.01, y, b], [-.01, y, b]];
  g.mat(MAT.PAINT, GREY_L); solid(g, s(.36, -6.66), s(1.61, -6.84)); g.mat(MAT.FLAT, SEAM).box(0, .75, -6.42, .058, .018, .34).box(0, 1.25, -6.42, .058, .018, .36); return g.pop();
}

const pair = (name: string, geo: Geo, [x, y, z]: V): Model['parts'] => [{ name: name + 'L', geo, pivot: [x, y, z], parent: 'hull' }, { name: name + 'R', geo: flip(geo), pivot: [-x, y, z], parent: 'hull' }];
export const models: Record<string, (r: () => number) => Model> = {
  apache_e: r => { const glass = new Geo(), noz = buildNozzle(), at = (q: V, s: number): { part: string; at: V } => ({ part: 'hull', at: [q[0] * s, q[1], q[2] + NOSE + .25] }), [a, b] = PODS.map(p => p.c); return {
    parts: [
      { name: 'hull', geo: buildHull(r, glass) }, { name: 'gun', geo: buildGun(), pivot: [0, .94, 4.2], parent: 'hull' },
      ...pair('nozF', noz, NOZ_F), ...pair('nozR', noz, NOZ_R), ...pair('ail', buildFlap(), [3.47, wingAt(3.47).y, HINGE]), ...pair('elv', buildTailplane(), ELV), ...pair('rud', buildRudder(), RUD), ...pair('cmp', buildFace(), CMP),
      { name: 'glass', geo: glass, parent: 'hull' },
    ],
    muzzles: [{ part: 'gun', at: [0, -.08, 3.05] }, at(a, 1), at(b, -1), at(b, 1), at(a, -1)],
    exhaust: [0, 2.29, -6.9],
  }; },
};
