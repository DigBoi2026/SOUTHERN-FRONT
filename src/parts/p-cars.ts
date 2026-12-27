// Civilian vehicles: the everyday metal the war rolls through. Parked, unlit, a bit dusty, one door in primer.
import { Geo, MAT, type Model } from '../render/kit';

export const budget = 1800;
type R = () => number;
type V = [number, number, number];
type P2 = [number, number];

const CHROME = 0xb9bcbd, DARK = 0x16171a, BLACK = 0x24262a, GLASS = 0x26343a, DUST = 0x8d6a47, PRIMER = 0x84837c, ALLOY = 0xa3a7a8, STEEL = 0x5a5c5b, RED = 0xa81d17, AMBER = 0xd98324, LENS = 0xd9dfdc;
const pick = <T>(r: R, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
const mix = (a: number, b: number, t: number) => { let o = 0; for (const s of [16, 8, 0]) o |= Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s; return o; };
const table = (t: readonly P2[], v: number) => { if (v <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (v <= t[i][0]) return t[i - 1][1] + ((t[i][1] - t[i - 1][1]) * (v - t[i - 1][0])) / (t[i][0] - t[i - 1][0]); return t[t.length - 1][1]; };
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Convex polygon wound to face `out`, with optional smooth normals. */
function poly(g: Geo, pts: V[], out: V, nor?: V[]) {
  let n: V = [0, 0, 0]; for (let i = 1; i < pts.length - 1; i++) { const c = cross(sub(pts[i], pts[0]), sub(pts[i + 1], pts[0])); n = [n[0] + c[0], n[1] + c[1], n[2] + c[2]]; }
  const id = pts.map((_, i) => i); if (dot(n, out) < 0) id.reverse();
  for (let i = 1; i < id.length - 1; i++) { const [a, b, c] = [id[0], id[i], id[i + 1]]; g.tri(pts[a], pts[b], pts[c], nor?.[a], nor?.[b], nor?.[c]); }
}
/** Polygon laid on a four-cornered surface (corners: low front, low rear, high rear, high front). uv runs front to rear, low to high. */
function pane(g: Geo, q: readonly V[], uv: readonly P2[], off: number, out: V) {
  let n = unit(cross(sub(q[2], q[0]), sub(q[3], q[1]))); if (dot(n, out) < 0) n = [-n[0], -n[1], -n[2]];
  poly(g, uv.map(([u, v]): V => { const p = [0, 1, 2].map(k => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v); return [p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off]; }), out);
}
/** Pane corner given as a true z position on a side wall, so pillars and shut lines agree. */
const atZ = (q: readonly V[], z: number, v: number): P2 => { const f = q[0][2] * (1 - v) + q[3][2] * v, b = q[1][2] * (1 - v) + q[2][2] * v; return [(f - z) / (f - b), v]; };
const rect = (u0: number, u1: number, v0: number, v1: number): P2[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
/** Flat rectangle facing the front or rear (s = 1 or -1). */
const face = (g: Geo, x0: number, x1: number, y0: number, y1: number, z: number, s: number) => poly(g, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, s]);
/** Flat rectangle facing sideways (s = 1 or -1). */
const flank = (g: Geo, z0: number, z1: number, y0: number, y1: number, x: number, s: number) => poly(g, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [s, 0, 0]);
/** Straight four-sided bar between two points. */
function bar(g: Geo, a: V, b: V, w: number) {
  const d = sub(b, a), l = Math.hypot(d[0], d[1], d[2]), ry = Math.atan2(d[0], d[2]), rx = -Math.asin(d[1] / l);
  g.push(a[0], a[1], a[2], rx, ry); g.box(0, 0, l / 2, w, w, l); g.pop();
}
/** Surface of revolution about X. Each step: [x, radius, material, colour of the band that ends here]. */
function lathe(g: Geo, x: number, y: number, z: number, s: number, st: [number, number, number, number][], seg: number) {
  for (let k = 1; k < st.length; k++) {
    const [x0, r0] = st[k - 1], [x1, r1, m, c] = st[k], l = Math.hypot(x1 - x0, r1 - r0), nx = (-(r1 - r0) / l) * s, nr = (x1 - x0) / l; g.mat(m, c);
    for (let i = 0; i < seg; i++) {
      const p = (a: number, xx: number, rr: number): V => [x + xx * s, y + Math.cos(a) * rr, z + Math.sin(a) * rr], n = (a: number): V => [nx, Math.cos(a) * nr, Math.sin(a) * nr];
      const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2, na = n(a), nb = n(b), o: V = [na[0] + nb[0], na[1] + nb[1], na[2] + nb[2]];
      if (r0 < 1e-4) poly(g, [p(a, x0, 0), p(a, x1, r1), p(b, x1, r1)], o, [na, na, nb]);
      else if (r1 < 1e-4) poly(g, [p(a, x0, r0), p(b, x0, r0), p(a, x1, 0)], o, [na, nb, na]);
      else poly(g, [p(a, x0, r0), p(b, x0, r0), p(b, x1, r1), p(a, x1, r1)], o, [na, nb, nb, na]);
    }
  }
}
/** Road wheel; x is the outer face of the tyre, s the side it faces. */
const wheel = (g: Geo, x: number, z: number, r: number, w: number, s: number, rim: number, cap = 0.58, seg = 14) =>
  lathe(g, x, r, z, s, [[-w, 0, 0, 0], [-w, r * 0.94, MAT.RUBBER, 0x101012], [0, r, MAT.RUBBER, 0x1b1b1d], [0.012, r * cap, MAT.RUBBER, 0x232325], [-0.005 + 0.03, r * cap * 0.55, MAT.METAL, rim], [0.05, 0, MAT.METAL, mix(rim, 0xffffff, 0.15)]], seg);

interface Shell { z: number[]; levels: number[]; hw: (z: number, y: number) => number; top: (z: number) => number; crown: number; sill: number; arches: { z: number; r: number; y: number }[]; col: (z: number, y: number, side: number) => number; /** stretch hidden under the cabin */ cabin: P2; }
/** Pressed body: smooth flanks with cut wheel arches, bonnet and boot skins, both ends closed. */
function shell(g: Geo, o: Shell) {
  const zs = [...o.z]; for (const a of o.arches) { const e = Math.min(Math.PI / 2, Math.acos((o.sill - a.y) / a.r)); zs.push(a.z - a.r - 0.006, a.z + a.r + 0.006); for (let i = 0; i <= 8; i++) zs.push(a.z + Math.sin(-e + (2 * e * i) / 8) * a.r); }
  zs.sort((a, b) => a - b); const st = zs.filter((z, i) => i === 0 || z - zs[i - 1] > 0.004);
  const lo = (z: number) => { for (const a of o.arches) { const d = a.r * a.r - (z - a.z) ** 2; if (d > 0) return Math.max(o.sill, a.y + Math.sqrt(d)); } return o.sill; };
  const row = (z: number) => { const t = o.top(z), l = lo(z), n = o.levels.length - 1; return o.levels.map((v, i) => (i === n ? t : Math.max(l, Math.min(t, v)))); };
  const nrm = (z: number, y: number, s: number): V => { const e = 0.035; return unit([s, -(o.hw(z, y + e) - o.hw(z, y - e)) / (2 * e), -(o.hw(z + e, y) - o.hw(z - e, y)) / (2 * e)]); };
  g.mat(MAT.FLAT);
  for (let i = 0; i < st.length - 1; i++) {
    const a = st[i], b = st[i + 1], A = row(a), B = row(b), zm = (a + b) / 2;
    for (const s of [1, -1]) for (let j = 0; j < A.length - 1; j++) {
      if (A[j + 1] - A[j] < 0.002 && B[j + 1] - B[j] < 0.002) continue;
      const y = [A[j], B[j], B[j + 1], A[j + 1]], z = [a, b, b, a]; g.color(o.col(zm, (o.levels[j] + o.levels[j + 1]) / 2, s));
      poly(g, y.map((v, k): V => [s * o.hw(z[k], v), v, z[k]]), [s, 0, 0], y.map((v, k) => nrm(z[k], v, s)));
    }
  }
  const tops = [...o.z, ...o.cabin].sort((a, b) => a - b).filter((z, i, l) => i === 0 || z - l[i - 1] > 0.004);
  for (let i = 0; i < tops.length - 1; i++) {
    const a = tops[i], b = tops[i + 1]; if (a >= o.cabin[0] - 0.001 && b <= o.cabin[1] + 0.001) continue;
    g.color(o.col((a + b) / 2, 9, 0)); const n = 4, X = [-1, -0.62, 0, 0.62, 1];
    const T = (z: number, u: number): V => [u * o.hw(z, o.top(z)), o.top(z) + o.crown * (1 - u * u), z], N = (z: number, u: number): V => unit([u * o.crown * 3 + u * 0.25, 1, -(o.top(z + 0.05) - o.top(z - 0.05)) / 0.1]);
    for (let k = 0; k < n; k++) poly(g, [T(a, X[k]), T(a, X[k + 1]), T(b, X[k + 1]), T(b, X[k])], [0, 1, 0], [N(a, X[k]), N(a, X[k + 1]), N(b, X[k + 1]), N(b, X[k])]);
  }
  for (const [z, s] of [[st[0], -1], [st[st.length - 1], 1]]) {
    const L = row(z); for (let j = 0; j < L.length - 1; j++) { g.color(o.col(z, (o.levels[j] + o.levels[j + 1]) / 2, 0)); const p = o.hw(z, L[j]), q = o.hw(z, L[j + 1]); poly(g, [[-p, L[j], z], [p, L[j], z], [q, L[j + 1], z], [-q, L[j + 1], z]], [0, 0, s]); }
    g.color(o.col(z, 9, 0)); const q = o.hw(z, o.top(z)); poly(g, [-1, -0.62, 0, 0.62, 1].map((u): V => [u * q, o.top(z) + o.crown * (1 - u * u), z]), [0, 0, s]);
  }
  g.mat(MAT.FLAT, DARK); poly(g, [[-0.7, o.sill, st[0]], [0.7, o.sill, st[0]], [0.7, o.sill, st[st.length - 1]], [-0.7, o.sill, st[st.length - 1]]], [0, -1, 0]);
  for (const a of o.arches) for (const s of [1, -1]) {
    const pts = st.filter(z => Math.abs(z - a.z) <= a.r + 0.001 && lo(z) >= o.sill).filter(z => z >= a.z - a.r && z <= a.z + a.r), w = o.hw(a.z, a.y + a.r) - 0.26; g.mat(MAT.FLAT, DARK);
    for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; poly(g, [[s * o.hw(p, lo(p)), lo(p), p], [s * o.hw(q, lo(q)), lo(q), q], [s * w, lo(q), q], [s * w, lo(p), p]], [0, a.y - lo((p + q) / 2), a.z - (p + q) / 2]); }
    poly(g, pts.map((z): V => [s * w, lo(z), z]), [s, 0, 0]);
  }
}
/** Dark shut line following the flank. */
function shut(g: Geo, o: Shell, z: number, y0: number, y1: number, w = 0.014) {
  g.mat(MAT.FLAT, DARK); const ys = [y0, ...o.levels.filter(v => v > y0 + 0.02 && v < y1 - 0.02), y1];
  for (const s of [1, -1]) for (let i = 0; i < ys.length - 1; i++) { const p = (y: number, zz: number): V => [s * (o.hw(zz, y) + 0.007), y, zz]; poly(g, [p(ys[i], z), p(ys[i], z + w), p(ys[i + 1], z + w), p(ys[i + 1], z)], [s, 0, 0]); }
}
interface House { f0: number; f1: number; r1: number; r0: number; yb: number; yt: number; wb: number; wt: number; body: number; roof: number; }
/** Cabin above the belt line: pillars, roof with a rolled edge. Returns the four wall surfaces so glass can be let in. */
function house(g: Geo, h: House) {
  const ye = h.yt - 0.085, k = (ye - h.yb) / (h.yt - h.yb), wt = h.wb + (h.wt - h.wb) * k, f = h.f0 + (h.f1 - h.f0) * k, b = h.r0 + (h.r1 - h.r0) * k;
  const ring = (w: number, zf: number, zr: number, y: number): V[] => [[w, y, zf], [w, y, zr], [-w, y, zr], [-w, y, zf]];
  const R0 = ring(h.wb, h.f0, h.r0, h.yb), R1 = ring(wt, f, b, ye), R2 = ring(wt - 0.05, f - 0.06, b + 0.06, h.yt - 0.025), R3 = ring(wt - 0.24, f - 0.3, b + 0.3, h.yt), O: V[] = [[1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, 0, 1]];
  g.mat(MAT.FLAT, h.body); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; poly(g, [R0[i], R0[j], R1[j], R1[i]], O[i]); }
  g.color(h.roof); const nn = (p: V, up: number): V => unit([Math.sign(p[0]), up, Math.sign(p[2] - (f + b) / 2)]);
  for (const [a, c, u, v] of [[R1, R2, 0.5, 1.8], [R2, R3, 1.8, 12]] as [V[], V[], number, number][]) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; poly(g, [a[i], a[j], c[j], c[i]], [O[i][0], 1.5, O[i][2]], [nn(a[i], u), nn(a[j], u), nn(c[j], v), nn(c[i], v)]); }
  poly(g, R3, [0, 1, 0]);
  return { left: [R0[0], R0[1], R1[1], R1[0]] as V[], right: [R0[3], R0[2], R1[2], R1[3]] as V[], front: [R0[0], R0[3], R1[3], R1[0]] as V[], rear: [R0[1], R0[2], R1[2], R1[1]] as V[] };
}
/** Glass let into a wall, with a bright or black surround underneath it. */
function glaze(g: Geo, q: V[], uv: P2[], out: V, trim: number, grow = 0.035) {
  const cu = uv.reduce((s, p) => s + p[0], 0) / uv.length, cv = uv.reduce((s, p) => s + p[1], 0) / uv.length, lu = Math.hypot(...sub(q[1], q[0])), lv = Math.hypot(...sub(q[3], q[0]));
  g.mat(MAT.METAL, trim); pane(g, q, uv.map(([u, v]): P2 => [u + (Math.sign(u - cu) * grow) / lu, v + (Math.sign(v - cv) * grow) / lv]), 0.007, out);
  g.mat(MAT.GLASS, GLASS); pane(g, q, uv, 0.016, out);
}
/** Number plate. */
const plate = (g: Geo, x: number, y: number, z: number, s: number, c = 0xe0dfd6) => { g.mat(MAT.FLAT, c); face(g, x - 0.19, x + 0.19, y - 0.055, y + 0.055, z, s); g.color(0x1d3a6b); face(g, x - 0.14, x + 0.14, y - 0.025, y + 0.025, z + s * 0.006, s); };
/** Round lamp facing front or rear. */
function lamp(g: Geo, x: number, y: number, z: number, r: number, s: number, lens = LENS, rim = CHROME, d = 0.05, seg = 10) {
  g.mat(MAT.METAL, rim).cyl(x, y, z, r, r, d, 'z', seg, false); g.mat(MAT.GLASS, lens);
  const p: V[] = []; for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z + (s * d) / 2]); } poly(g, p, [0, 0, s]);
}

// ---------------------------------------------------------------- car: big Aussie six, about 1974
function car(r: R): Model {
  const g = new Geo(), wagon = r() < 0.4, paint = pick(r, [0xb3512b, 0xc79a34, 0xd2c6a2, 0x4d7c96, 0x7b8f4e, 0xd8d6cb, 0x8c2a22, 0x2f5f56, 0x9a7650] as const), vinyl = !wagon && r() < 0.45, two = vinyl ? pick(r, [0x2a2724, 0xe2dcc8, 0x4a3324] as const) : r() < 0.3 ? 0xe2dcc8 : paint;
  const odd = r() < 0.55 ? (r() < 0.5 ? 1 : -1) : 0, oddRear = r() < 0.4, oddCol = r() < 0.6 ? PRIMER : pick(r, [0xd8d6cb, 0x4d7c96, 0xc79a34] as const), dirt = 0.25 + r() * 0.35, tail = wagon ? -2.44 : -2.38, F = 1.5, B = -1.32;
  const base: P2[] = [[0.22, 0.85], [0.3, 0.885], [0.47, 0.925], [0.64, 0.94], [0.7, 0.922], [0.84, 0.875], [0.97, 0.79]], hip: P2[] = [[-2.44, 0], [-1.3, 0.016], [-0.2, -0.014], [0.8, -0.004], [1.5, 0.006], [2.38, 0]];
  const plan: P2[] = [[-2.44, 0.905], [-2.3, 0.945], [-2.0, 0.975], [-1.6, 1], [1.7, 1], [2.1, 0.975], [2.28, 0.945], [2.38, 0.9]];
  const top: P2[] = [[-2.44, 0.85], [-2.38, 0.86], [-2.26, 0.905], [-1.4, 0.945], [0.9, 0.95], [1.6, 0.93], [2.22, 0.885], [2.33, 0.85], [2.38, 0.79]];
  const D = [0.86, -0.06, -0.98], o: Shell = {
    cabin: wagon ? [-2.3, 0.88] : [-1.46, 0.88], z: [tail, -2.26, -2.0, -1.6, -0.5, D[2], D[1], D[0], 0.4, 1.6, 2.1, 2.22, 2.33, 2.38], levels: [0.24, 0.36, 0.64, 0.71, 1], sill: 0.24, crown: 0.045, arches: [{ z: F, r: 0.385, y: 0.33 }, { z: B, r: 0.375, y: 0.33 }],
    hw: (z, y) => (table(base, y) + table(hip, z)) * table(plan, z), top: z => table(top, z),
    col: (z, y, s) => { const c = odd !== 0 && s === odd && (oddRear ? z < D[1] && z > D[2] : z < D[0] && z > D[1]) ? oddCol : paint; return y < 0.32 ? mix(c, DUST, dirt + 0.25) : y < 0.6 ? mix(c, DUST, dirt * 0.35) : c; },
  };
  shell(g, o);
  shut(g, o, D[0], 0.3, 0.94); shut(g, o, D[1], 0.3, 0.94); shut(g, o, D[2], 0.6, 0.94);
  const h = house(g, wagon ? { f0: 0.94, f1: 0.27, r1: -2.12, r0: -2.36, yb: 0.92, yt: 1.4, wb: 0.79, wt: 0.63, body: paint, roof: two } : { f0: 0.94, f1: 0.27, r1: -0.93, r0: -1.52, yb: 0.92, yt: 1.385, wb: 0.79, wt: 0.62, body: vinyl ? two : paint, roof: two });
  glaze(g, h.front, [[0.055, 0.1], [0.945, 0.1], [0.93, 0.95], [0.07, 0.95]], [0, 0, 1], CHROME); g.mat(MAT.FLAT, BLACK);
  for (const x of [0.1, -0.42]) bar(g, [x, 0.985, 0.93], [x + 0.36, 1.03, 0.86], 0.014);
  glaze(g, h.rear, wagon ? rect(0.09, 0.91, 0.2, 0.93) : [[0.08, 0.14], [0.92, 0.14], [0.88, 0.92], [0.12, 0.92]], [0, 0, -1], CHROME);
  for (const s of [1, -1]) {
    const q = s > 0 ? h.left : h.right, out: V = [s, 0, 0], Z = (z: number, v: number) => atZ(q, z, v), lo = 0.11, hi = 0.9;
    glaze(g, q, [Z(0.73, lo), Z(0.0, lo), Z(0.0, hi), Z(0.24, hi)], out, CHROME, 0.02);
    if (wagon) { glaze(g, q, [Z(-0.09, lo), Z(-0.96, lo), Z(-0.96, hi), Z(-0.09, hi)], out, CHROME, 0.02); glaze(g, q, [Z(-1.07, lo), Z(-2.2, lo), Z(-2.04, hi), Z(-1.07, hi)], out, CHROME, 0.02); }
    else glaze(g, q, [Z(-0.09, lo), Z(-0.94, lo), Z(-0.93, 0.5), Z(-0.78, hi), Z(-0.09, hi)], out, CHROME, 0.02);
    g.mat(MAT.METAL, CHROME); poly(g, [Z(0.47, lo), Z(0.445, lo), Z(0.445, 0.6), Z(0.47, 0.57)].map(([u, v]): V => { const k = (n: number) => (q[0][n] * (1 - u) + q[1][n] * u) * (1 - v) + (q[3][n] * (1 - u) + q[2][n] * u) * v; return [k(0) + s * 0.022, k(1), k(2)]; }), out); // quarter vent
    g.mat(MAT.METAL, CHROME); for (const z of [0.06, -0.86]) g.box(s * (o.hw(z, 0.79) + 0.012), 0.79, z, 0.03, 0.028, 0.15);
    // waist strip, broken at the arches
    for (const [a, b] of [[1.09, 0.88], [0.84, -0.045], [-0.08, -0.92]]) { const p = (z: number, y: number): V => [s * (o.hw(z, 0.64) + 0.01), y, z]; poly(g, [p(a, 0.625), p(b, 0.625), p(b, 0.655), p(a, 0.655)], out); }
    g.box(s * 0.93, 1.0, 0.74, 0.13, 0.085, 0.05); g.mat(MAT.GLASS, GLASS); face(g, s * 0.93 - 0.055, s * 0.93 + 0.055, 0.965, 1.035, 0.71, -1);
    for (const z of [F, B]) wheel(g, s * 0.895, z, 0.325, 0.2, s, CHROME, 0.62, 12);
    // front: single round lamps out wide, blinkers under them
    lamp(g, s * 0.63, 0.67, 2.395, 0.105, 1); g.mat(MAT.FLAT, AMBER); face(g, s * 0.63 - 0.09, s * 0.63 + 0.09, 0.475, 0.525, 2.392, 1);
    // tail lamps wrap round the quarter
    const zt = tail - 0.008; g.mat(MAT.METAL, CHROME); face(g, s * 0.4 - 0.005, s * 0.8, 0.585, 0.8, zt, -1); g.mat(MAT.GLASS, RED); face(g, s * 0.42, s * 0.62, 0.605, 0.78, zt - 0.008, -1); g.color(AMBER); face(g, s * 0.635, s * 0.71, 0.605, 0.78, zt - 0.008, -1); g.color(RED); face(g, s * 0.725, s * 0.785, 0.605, 0.78, zt - 0.008, -1);
    g.mat(MAT.METAL, CHROME); for (const [z, f] of [[2.33, 1], [tail + 0.05, -1]]) g.box(s * 0.885, 0.4, z, 0.07, 0.12, 0.3, { ry: -s * f * 0.12 });
  }
  g.mat(MAT.METAL, 0x1b1c1e); face(g, -0.5, 0.5, 0.56, 0.775, 2.39, 1); g.mat(MAT.METAL, CHROME); for (const y of [0.565, 0.635, 0.705, 0.775]) g.box(0, y, 2.4, 1.02, 0.016, 0.025); g.box(0, 0.67, 2.405, 0.03, 0.2, 0.02);
  g.box(0, 0.4, 2.46, 1.74, 0.13, 0.09, { bevel: 0.03 }).box(0, 0.4, tail - 0.07, 1.74, 0.13, 0.09, { bevel: 0.03 }); plate(g, 0, 0.4, 2.512, 1, 0xd9b23c); plate(g, 0, wagon ? 0.4 : 0.69, wagon ? tail - 0.122 : tail - 0.012, -1, 0xd9b23c);
  g.mat(MAT.FLAT, mix(paint, DARK, 0.75)); if (!wagon) { for (const s of [1, -1]) g.box(s * 0.7, 0.925, -1.93, 0.012, 0.012, 0.62); face(g, -0.72, 0.72, 0.828, 0.84, tail - 0.004, -1); } for (const s of [1, -1]) g.box(s * 0.72, 0.945, 1.58, 0.012, 0.012, 1.2);
  g.mat(MAT.METAL, 0x47443f).cyl(-0.45, 0.24, tail - 0.02, 0.03, 0.03, 0.3, 'z', 6);
  g.mat(MAT.METAL, CHROME).cyl(-0.72, 1.32, 0.98, 0.006, 0.004, 0.75, 'y', 3, false);
  if (wagon) { g.mat(MAT.METAL, CHROME); for (const s of [1, -1]) bar(g, [s * 0.5, 1.46, 0.05], [s * 0.5, 1.46, -1.95], 0.025); for (const z of [0, -0.65, -1.3, -1.9]) g.box(0, 1.445, z, 1.02, 0.02, 0.03); if (r() < 0.6) { g.mat(MAT.FABRIC, 0x6d7350).cyl(0.05, 1.6, -0.45, 0.15, 0.15, 0.9, 'x', 9); g.mat(MAT.FLAT, 0x8a5a34).box(0, 1.56, -1.35, 0.85, 0.2, 0.5); } }
  return { parts: [{ name: 'hull', geo: g }], exhaust: [-0.45, 0.24, tail - 0.18] };
}

// ---------------------------------------------------------------- ute: tradie or cocky, alloy tray either way
function ute(r: R): Model {
  const g = new Geo(), dual = r() < 0.6, paint = pick(r, [0xd9d8d0, 0xd9d8d0, 0xb8aa88, 0x8f2a22, 0x3c5a78, 0x8b9194, 0x4b5a45, 0xb9632c] as const), farm = r() < 0.6, dirt = 0.35 + r() * 0.4, back = dual ? -0.78 : -0.16, F = 1.66, B = -1.5, cargo = r();
  const base: P2[] = [[0.42, 0.85], [0.55, 0.885], [0.8, 0.9], [0.98, 0.905], [1.06, 0.88], [1.2, 0.83]], plan: P2[] = [[2.0, 1], [2.3, 0.975], [2.5, 0.93], [2.58, 0.88]], top: P2[] = [[-1, 1.12], [0.95, 1.12], [1.5, 1.115], [2.2, 1.085], [2.45, 1.04], [2.55, 0.99], [2.58, 0.94]];
  const doors = dual ? [1.0, 0.1, back + 0.07] : [1.0, back + 0.07];
  const o: Shell = { cabin: [back + 0.05, 1.06], z: [back, ...doors, 0.5, 1.5, 2.2, 2.3, 2.45, 2.55, 2.58], levels: [0.44, 0.58, 0.97, 1.05, 1.2], sill: 0.44, crown: 0.05, arches: [{ z: F, r: 0.46, y: 0.4 }], hw: (z, y) => table(base, y) * table(plan, z), top: z => table(top, z), col: (_z, y) => (y < 0.5 ? mix(paint, DUST, Math.min(0.9, dirt + 0.3)) : y < 0.8 ? mix(paint, DUST, dirt * 0.28) : paint) };
  shell(g, o); for (const z of doors) shut(g, o, z, 0.5, 1.12);
  const h = house(g, { f0: 1.12, f1: 0.42, r1: back + 0.16, r0: back + 0.02, yb: 1.1, yt: 1.76, wb: 0.83, wt: 0.67, body: paint, roof: paint });
  glaze(g, h.front, [[0.05, 0.09], [0.95, 0.09], [0.93, 0.95], [0.07, 0.95]], [0, 0, 1], BLACK); glaze(g, h.rear, rect(0.12, 0.88, 0.2, 0.86), [0, 0, -1], BLACK); g.mat(MAT.FLAT, BLACK);
  for (const x of [0.08, -0.46]) bar(g, [x, 1.19, 1.1], [x + 0.4, 1.25, 1.03], 0.016);
  for (const s of [1, -1]) {
    const q = s > 0 ? h.left : h.right, out: V = [s, 0, 0];
    const Z = (z: number, v: number) => atZ(q, z, v), lo = 0.1, hi = 0.9; glaze(g, q, dual ? [Z(0.88, lo), Z(0.16, lo), Z(0.16, hi), Z(0.38, hi)] : [Z(0.88, lo), Z(0.1, lo), Z(0.16, hi), Z(0.38, hi)], out, BLACK, 0.02);
    if (dual) glaze(g, q, [Z(0.06, lo), Z(back + 0.14, lo), Z(back + 0.24, hi), Z(0.06, hi)], out, BLACK, 0.02);
    g.mat(MAT.FLAT, BLACK); for (const z of dual ? [0.2, -0.6] : [0.02]) g.box(s * 0.912, 0.98, z, 0.03, 0.035, 0.16);
    g.box(s * 1.02, 1.24, 0.86, 0.17, 0.2, 0.09); g.mat(MAT.GLASS, GLASS); face(g, s * 1.02 - 0.07, s * 1.02 + 0.07, 1.16, 1.32, 0.812, -1);
    // flared guards, steps, wheels
    g.mat(MAT.FLAT, BLACK); for (let i = 0; i < 8; i++) { const e = 1.45, a = -e + (2 * e * i) / 8, b = -e + (2 * e * (i + 1)) / 8, p = (t: number, rr: number, x: number): V => [s * x, 0.4 + Math.cos(t) * rr, F + Math.sin(t) * rr]; poly(g, [p(a, 0.45, 0.945), p(b, 0.45, 0.945), p(b, 0.52, 0.895), p(a, 0.52, 0.895)], [s, Math.cos(a), Math.sin(a)]); }
    g.mat(MAT.METAL, 0x3a3c3d).box(s * 0.88, 0.4, (1.13 + back) / 2, 0.14, 0.05, 1.05 - back);
    for (const z of [F, B]) wheel(g, s * 0.93, z, 0.39, 0.25, s, farm ? 0xc9c7bd : 0x6f7375, 0.56, 12);
    g.mat(MAT.FLAT, DARK).box(s * 0.42, 0.62, (back - 2.55) / 2, 0.1, 0.16, 2.55 + back); // chassis rails
    // lamps
    g.mat(MAT.GLASS, LENS); poly(g, [[s * 0.52, 0.76, 2.588], [s * 0.77, 0.77, 2.588], [s * 0.77, 0.93, 2.588], [s * 0.52, 0.91, 2.588]], [0, 0, 1]); g.color(AMBER); poly(g, [[s * 0.8, 0.79, 2.588], [s * 0.86, 0.79, 2.535], [s * 0.86, 0.92, 2.535], [s * 0.8, 0.9, 2.588]], [s, 0, 1]);
  }
  g.mat(MAT.METAL, BLACK); face(g, -0.48, 0.48, 0.73, 0.915, 2.588, 1); g.mat(MAT.METAL, CHROME).box(0, 0.81, 2.595, 0.98, 0.03, 0.02);
  // bullbar
  const bb = farm ? 0x9fa3a4 : BLACK; g.mat(MAT.METAL, bb).box(0, 0.58, 2.68, 1.8, 0.24, 0.16, { taper: [0.98, 0.75] }); for (const s of [1, -1]) { g.mat(MAT.METAL, bb).cyl(s * 0.34, 0.92, 2.72, 0.03, 0.03, 0.46, 'y', 6, false); bar(g, [s * 0.85, 0.68, 2.66], [s * 0.72, 1.12, 2.66], 0.055); lamp(g, s * 0.2, 1.27, 2.72, 0.105, 1, LENS, BLACK, 0.09, 9); }
  g.mat(MAT.METAL, bb).cyl(0, 1.14, 2.7, 0.032, 0.032, 1.46, 'x', 6).cyl(0, 0.92, 2.72, 0.024, 0.024, 1.56, 'x', 6); plate(g, 0, 0.58, 2.766, 1); g.mat(MAT.FLAT, 0xd8d8d2).cyl(0.62, 1.75, 2.7, 0.012, 0.005, 1.15, 'y', 4, false);
  if (farm || dual) { g.mat(MAT.FLAT, BLACK); bar(g, [-0.93, 1.02, 1.22], [-0.9, 1.14, 1.12], 0.08); bar(g, [-0.9, 1.12, 1.13], [-0.76, 1.8, 0.45], 0.065); g.box(-0.755, 1.84, 0.46, 0.09, 0.14, 0.12); }
  // tray: headboard, floor, drop sides
  const tz = back - 0.06, te = -2.62, tl = tz - te, tc = (tz + te) / 2, W = 0.94, dy = 0.86; g.mat(MAT.METAL, ALLOY).box(0, dy, tc, W * 2, 0.07, tl); g.mat(MAT.FLAT, 0x6e6a60); poly(g, [[-W + 0.04, dy + 0.045, tz], [W - 0.04, dy + 0.045, tz], [W - 0.04, dy + 0.045, te], [-W + 0.04, dy + 0.045, te]], [0, 1, 0]);
  g.mat(MAT.METAL, mix(ALLOY, 0xffffff, 0.12)); for (const s of [1, -1]) { g.box(s * W, dy + 0.16, tc, 0.035, 0.25, tl); g.color(STEEL); for (const y of [0.09, 0.22]) flank(g, te, tz, dy + y - 0.008, dy + y + 0.008, s * (W + 0.022), s); for (const k of [0.04, 0.5, 0.96]) flank(g, te + tl * k - 0.02, te + tl * k + 0.02, dy + 0.03, dy + 0.29, s * (W + 0.025), s); g.color(mix(ALLOY, 0xffffff, 0.12)); }
  g.box(0, dy + 0.16, te, W * 2, 0.25, 0.035); for (const s of [1, -1]) g.box(s * 0.85, dy + 0.52, tz - 0.02, 0.05, 0.98, 0.05); for (const y of [0.45, 0.72, 0.99]) g.box(0, dy + y, tz - 0.02, 1.74, 0.045, 0.045); for (const x of [-0.4, 0, 0.4]) g.box(x, dy + 0.7, tz - 0.02, 0.025, 0.56, 0.025);
  for (const s of [1, -1]) { g.mat(MAT.FLAT, BLACK).box(s * 0.8, dy - 0.03, B, 0.28, 0.03, 0.96).box(s * 0.8, dy - 0.25, B - 0.5, 0.28, 0.42, 0.02); g.mat(MAT.GLASS, RED); face(g, s * 0.66, s * 0.86, dy - 0.17, dy - 0.07, te - 0.012, -1); g.color(AMBER); face(g, s * 0.58, s * 0.65, dy - 0.17, dy - 0.07, te - 0.012, -1); g.mat(MAT.FLAT, BLACK).box(s * 0.72, dy - 0.12, te + 0.02, 0.36, 0.14, 0.05); }
  g.mat(MAT.METAL, STEEL).box(0, 0.6, te + 0.02, 0.3, 0.16, 0.12).box(0, 0.55, te - 0.1, 0.07, 0.06, 0.2); plate(g, 0, dy - 0.12, te - 0.03, -1);
  const y0 = dy + 0.05;
  if (farm) { // dog box across the tray: louvred doors each side, mesh in the rear face
    const z = tz - 0.5, H = 0.62; g.mat(MAT.METAL, ALLOY).box(0, y0 + H / 2, z, 1.78, H, 0.72, { bevel: 0.03 }); g.color(DARK); for (const s of [1, -1]) { for (let i = 0; i < 5; i++) flank(g, z - 0.24, z + 0.24, y0 + 0.16 + i * 0.08, y0 + 0.195 + i * 0.08, s * 0.9, s); face(g, s * 0.1, s * 0.78, y0 + 0.14, y0 + 0.52, z - 0.368, -1); g.color(ALLOY); for (let i = 1; i < 5; i++) face(g, s * (0.1 + i * 0.136) - 0.012, s * (0.1 + i * 0.136) + 0.012, y0 + 0.14, y0 + 0.52, z - 0.376, -1); g.color(DARK); }
    if (cargo < 0.5) g.mat(MAT.FABRIC, 0x6a6f4c).cyl(0, y0 + H + 0.17, z, 0.17, 0.17, 1.0, 'x', 10).mat(MAT.FLAT, 0x3a2c20).cyl(0.28, y0 + H + 0.17, z, 0.178, 0.178, 0.05, 'x', 10, false).cyl(-0.28, y0 + H + 0.17, z, 0.178, 0.178, 0.05, 'x', 10, false); else g.mat(MAT.FLAT, 0x8f2a22).box(0.45, y0 + H + 0.11, z, 0.5, 0.22, 0.34, { bevel: 0.03 });
    if (!dual) { g.mat(MAT.FLAT, 0x2f5f92).cyl(0.5, y0 + 0.42, te + 0.5, 0.29, 0.29, 0.84, 'y', 12); g.mat(MAT.FLAT, 0xb39a5a).box(-0.4, y0 + 0.19, te + 0.6, 0.45, 0.38, 0.9); }
  } else { // chequer-plate toolboxes, ladder rack, timber
    g.mat(MAT.METAL, 0x8f9496); for (const s of [1, -1]) { g.box(s * 0.68, y0 + 0.24, tc + 0.05, 0.48, 0.46, tl * 0.72); g.color(0xb8bcbd).box(s * 0.68, y0 + 0.485, tc + 0.05, 0.51, 0.04, tl * 0.74); g.color(BLACK); for (const k of [-0.24, 0.24]) flank(g, tc + 0.05 + k * tl - 0.05, tc + 0.05 + k * tl + 0.05, y0 + 0.33, y0 + 0.4, s * 0.926, s); g.color(0x8f9496); }
    g.color(BLACK); for (const s of [1, -1]) { bar(g, [s * 0.85, y0 + 0.2, te + 0.05], [s * 0.85, 1.92, te + 0.05], 0.05); bar(g, [s * 0.85, 1.85, tz - 0.02], [s * 0.85, 1.92, tz - 0.02], 0.05); bar(g, [s * 0.85, 1.92, te], [s * 0.85, 1.92, dual ? tz : 0.6], 0.05); } g.box(0, 1.92, te + 0.05, 1.74, 0.05, 0.05).box(0, 1.92, tz - 0.02, 1.74, 0.05, 0.05);
    const lz0 = te - 0.15, lz1 = lz0 + 2.7; g.mat(MAT.METAL, cargo < 0.5 ? 0xc77a2c : ALLOY); for (const x of [0.2, 0.62]) bar(g, [x, 1.98, lz0], [x, 1.98, lz1], 0.05); for (let i = 0; i < 8; i++) poly(g, [[0.2, 1.99, lz0 + 0.18 + i * 0.33], [0.62, 1.99, lz0 + 0.18 + i * 0.33], [0.62, 1.99, lz0 + 0.23 + i * 0.33], [0.2, 1.99, lz0 + 0.23 + i * 0.33]], [0, 1, 0]);
    g.mat(MAT.FLAT, 0xb98c56).box(-0.4, 1.985, tc, 0.3, 0.07, 2.5);
  }
  return { parts: [{ name: 'hull', geo: g }], exhaust: [-0.6, 0.45, -2.6] };
}

// ---------------------------------------------------------------- caravan: ribbed aluminium, one proud stripe
function caravan(r: R): Model {
  const g = new Geo(), skin = pick(r, [0xe3e0d3, 0xdcd6c0, 0xd5d9d6] as const), stripe = pick(r, [0xc2571f, 0x2d6a8a, 0x7a3b22, 0x3f7d57, 0xc99a2b] as const), s2 = mix(stripe, 0xf0e0b0, 0.5), curtain = pick(r, [0xc9b27a, 0xb9764a, 0xd8d3bd, 0x7f9a8a] as const), tandem = r() < 0.35, awn = r() < 0.6, W = 1.1, ax = -0.35, y0 = 0.42;
  const arch: P2[] = tandem ? [[ax - 0.82, y0], [ax - 0.7, 0.72], [ax + 0.7, 0.72], [ax + 0.82, y0]] : [[ax - 0.46, y0], [ax - 0.34, 0.74], [ax + 0.34, 0.74], [ax + 0.46, y0]];
  const pr: P2[] = [[-2.25, y0 + 0.08], [-2.12, y0], ...arch, [1.95, y0], [2.12, y0 + 0.12], [2.36, 1.12], [2.38, 1.28], [2.12, 2.18], [2.0, 2.36], [1.75, 2.46], [1.2, 2.52], [-1.7, 2.52], [-2.1, 2.46], [-2.32, 2.32], [-2.42, 2.1], [-2.46, 1.3]];
  g.push(0, 0, -0.55); g.mat(MAT.FLAT, skin).profile(pr, 0, W * 2);
  g.mat(MAT.FLAT, DARK).box(0, 0.57, ax, W * 2 - 0.5, 0.32, tandem ? 1.6 : 0.9);
  const Xf = (y: number) => table([[0.54, 2.12], [1.12, 2.36], [1.28, 2.38], [2.18, 2.12]], y), Xb = (y: number) => table([[0.5, -2.25], [1.3, -2.46], [2.1, -2.42]], y);
  for (const s of [1, -1]) {
    const x = s * (W + 0.008);
    // pressed ribs below the stripe
    g.mat(MAT.FLAT, mix(skin, 0x6a675e, 0.35)); for (const y of [0.52, 0.62, 0.8, 0.88, 0.96]) { if (y > 0.7) flank(g, Xb(y) + 0.03, Xf(y) - 0.03, y - 0.009, y + 0.009, x, s); else { flank(g, -2.2, arch[0][0] - 0.02, y - 0.009, y + 0.009, x, s); flank(g, arch[3][0] + 0.02, Xf(y) - 0.04, y - 0.009, y + 0.009, x, s); } }
    // stripe: runs level, then kicks up towards the front
    const band = (ya: number, yb: number, up: number, c: number, zk: number) => { g.mat(MAT.FLAT, c); poly(g, [[x, ya, Xb(ya) + 0.005], [x, ya, zk], [x, yb, zk], [x, yb, Xb(yb) + 0.005]], [s, 0, 0]); poly(g, [[x, ya, zk], [x, ya + up, Xf(ya + up) - 0.01], [x, yb + up, Xf(yb + up) - 0.01], [x, yb, zk]], [s, 0, 0]); };
    band(1.04, 1.2, 0.17, stripe, 1.35); band(1.225, 1.265, 0.17, s2, 1.35);
    const win = (za: number, zb: number, ya: number, yb: number) => { g.mat(MAT.METAL, ALLOY).box(s * (W + 0.005), (ya + yb) / 2, (za + zb) / 2, 0.05, yb - ya + 0.07, zb - za + 0.07); g.mat(MAT.GLASS, GLASS); const X = s * (W + 0.034); flank(g, za, zb, ya, yb, X, s); g.mat(MAT.FLAT, curtain); const c = (zb - za) * 0.2; flank(g, za + 0.02, za + c, ya + 0.02, yb - 0.02, X + s * 0.006, s); flank(g, zb - c, zb - 0.02, ya + 0.02, yb - 0.02, X + s * 0.006, s); };
    if (s > 0) { // kerb side: door, step, awning
      win(-2.05, -1.05, 1.42, 2.0); win(0.05, 0.75, 1.5, 2.0);
      g.mat(MAT.METAL, ALLOY); flank(g, 0.98, 1.72, 0.5, 2.26, x + 0.01, s); g.mat(MAT.FLAT, skin); flank(g, 1.01, 1.69, 0.53, 2.23, x + 0.018, s); g.color(stripe); flank(g, 1.01, 1.69, 1.04, 1.2, x + 0.026, s); g.mat(MAT.GLASS, GLASS); flank(g, 1.12, 1.58, 1.5, 2.08, x + 0.026, s); g.mat(MAT.FLAT, BLACK).box(x + 0.04, 1.32, 1.08, 0.03, 0.12, 0.05);
      g.mat(MAT.METAL, STEEL).box(W + 0.14, 0.28, 1.35, 0.3, 0.03, 0.6); for (const z of [1.07, 1.63]) bar(g, [W + 0.02, 0.44, z], [W + 0.25, 0.27, z], 0.025);
      if (awn) { g.mat(MAT.FABRIC, s2).cyl(W + 0.05, 2.36, -0.3, 0.06, 0.06, 3.4, 'z', 8); g.mat(MAT.METAL, ALLOY); for (const z of [-2.0, 1.4]) g.box(W + 0.035, 2.35, z, 0.09, 0.15, 0.03); }
    } else { win(-1.9, -0.95, 1.42, 2.0); win(0.7, 1.75, 1.42, 2.0); g.mat(MAT.METAL, ALLOY); flank(g, -0.55, 0.0, 0.8, 1.02, x - 0.006, s); g.color(BLACK); for (const y of [0.85, 0.9, 0.95]) flank(g, -0.5, -0.05, y, y + 0.02, x - 0.014, s); win(-0.5, 0.25, 1.66, 2.0); }
    for (const z of tandem ? [ax - 0.36, ax + 0.36] : [ax]) wheel(g, s * (W - 0.03), z, 0.33, 0.2, s, CHROME, 0.58, 12);
    g.mat(MAT.GLASS, RED); face(g, s * 0.72, s * 0.94, 0.7, 0.84, -2.36, -1); g.color(AMBER); face(g, s * 0.95, s * 1.03, 0.7, 0.84, -2.36, -1); g.color(AMBER); face(g, s * 0.93, s * 1.01, 2.2, 2.26, 2.13, 1);
    g.mat(MAT.METAL, STEEL); bar(g, [s * 0.85, 0.42, -1.95], [s * 0.85, 0.02, -2.05], 0.045); bar(g, [s * 0.62, 0.42, 2.0], [0, 0.44, 3.35], 0.09);
  }
  g.mat(MAT.METAL, ALLOY); for (const s of [1, -1]) for (let i = pr.length - 11; i < pr.length - 1; i++) bar(g, [s * (W - 0.005), pr[i][1], pr[i][0]], [s * (W - 0.005), pr[i + 1][1], pr[i + 1][0]], 0.035); // edge moulding
  // front and rear faces: stripe wraps round, big window under a stone guard
  const Fq: V[] = [[W, 1.28, 2.38], [-W, 1.28, 2.38], [-W, 2.18, 2.12], [W, 2.18, 2.12]], Bq: V[] = [[W, 1.3, -2.46], [-W, 1.3, -2.46], [-W, 2.1, -2.42], [W, 2.1, -2.42]];
  g.mat(MAT.FLAT, stripe); pane(g, Fq, rect(0, 1, 0, 0.1), 0.008, [0, 0, 1]); g.color(s2); pane(g, Fq, rect(0, 1, 0.13, 0.175), 0.008, [0, 0, 1]); g.color(stripe); pane(g, [[W, 1.04, -2.39], [-W, 1.04, -2.39], [-W, 1.2, -2.434], [W, 1.2, -2.434]], rect(0, 1, 0, 1), 0.01, [0, 0, -1]);
  glaze(g, Fq, rect(0.12, 0.88, 0.27, 0.86), [0, 0, 1], ALLOY); glaze(g, Bq, rect(0.16, 0.84, 0.16, 0.8), [0, 0, -1], ALLOY); g.mat(MAT.FLAT, curtain); for (const [a, b] of [[0.17, 0.27], [0.73, 0.83]]) pane(g, Bq, rect(a, b, 0.18, 0.78), 0.022, [0, 0, -1]);
  g.mat(MAT.METAL, STEEL); for (const s of [1, -1]) bar(g, [s * 0.88, 1.6, 2.3], [s * 0.88, 1.99, 2.66], 0.02); g.mat(MAT.FLAT, skin); g.push(0, 2.1, 2.15, 0.2); g.box(0, 0, 0.3, 1.86, 0.025, 0.6); g.color(mix(skin, 0x6a675e, 0.35)); for (const x of [-0.6, -0.2, 0.2, 0.6]) poly(g, [[x - 0.015, 0.017, 0.02], [x + 0.015, 0.017, 0.02], [x + 0.015, 0.017, 0.58], [x - 0.015, 0.017, 0.58]], [0, 1, 0]); g.pop();
  g.mat(MAT.METAL, ALLOY); face(g, -0.5, 0.5, 0.78, 0.98, -2.42, -1); plate(g, 0, 0.7, -2.36, -1); g.mat(MAT.METAL, STEEL).box(0, 0.46, -2.3, 2.0, 0.08, 0.06);
  // roof: hatch and vents
  g.mat(MAT.FLAT, mix(skin, 0xffffff, 0.3)).box(0, 2.57, 0.35, 0.7, 0.1, 0.8, { taper: [0.85, 0.85] }).box(0.3, 2.56, -1.3, 0.36, 0.09, 0.36, { taper: [0.8, 0.8] }); g.mat(MAT.METAL, ALLOY).cyl(-0.6, 2.59, 1.0, 0.07, 0.07, 0.16, 'y', 7);
  // drawbar, gas bottles, jockey wheel
  g.mat(MAT.METAL, STEEL).box(0, 0.46, 3.42, 0.1, 0.09, 0.32).sphere(0, 0.5, 3.6, 0.08, 0.06, 0.09, 6, 4); for (const x of [0.17, -0.17]) g.mat(MAT.FLAT, x > 0 ? 0xb9bab4 : 0x8f9795).cyl(x, 0.72, 2.42, 0.15, 0.15, 0.4, 'y', 9, false).cyl(x, 0.96, 2.42, 0.15, 0.05, 0.08, 'y', 9);
  g.mat(MAT.METAL, STEEL).cyl(0.16, 0.5, 3.05, 0.025, 0.025, 0.66, 'y', 6).box(0.16, 0.85, 3.09, 0.03, 0.03, 0.14); g.mat(MAT.RUBBER, 0x1b1b1d).cyl(0.16, 0.1, 3.05, 0.1, 0.1, 0.07, 'x', 9); g.pop();
  return { parts: [{ name: 'hull', geo: g }] };
}

// ---------------------------------------------------------------- shipping container, 20 foot
/** Corrugated sheet. at(t, d) places a point t metres along the wall, d metres proud. */
function corrugate(g: Geo, len: number, n: number, depth: number, y0: number, y1: number, at: (t: number, d: number, y: number) => V, out: V, col: (i: number) => number) {
  const p = len / n; for (let i = 0; i < n; i++) { const t = i * p, k: P2[] = [[t, 0], [t + p * 0.32, 0], [t + p * 0.5, -depth], [t + p * 0.82, -depth], [t + p, 0]]; g.color(col(i)); for (let j = 0; j < 4; j++) { const [a, da] = k[j], [b, db] = k[j + 1]; poly(g, [at(a, da, y0), at(b, db, y0), at(b, db, y1), at(a, da, y1)], out); } }
}
function container(r: R): Model {
  const g = new Geo(), c = pick(r, [0x8c3a26, 0x2c5578, 0x3e6a4a, 0xb0602a, 0x8a8f90, 0xc9c6ba, 0x7a2b2e, 0x2f7478] as const), dk = mix(c, 0x1a1512, 0.35), rust = 0x6e3f24, L = 6.06, W = 2.44, H = 2.59, hz = L / 2, hx = W / 2, rs = Math.floor(r() * 20), rb = r();
  const wear = (i: number) => ((i * 7 + rs) % 11 === 0 ? mix(c, rust, 0.13) : (i * 5 + rs) % 7 === 0 ? mix(c, 0xffffff, 0.05) : c);
  g.mat(MAT.FLAT, c); for (const s of [1, -1]) corrugate(g, L - 0.24, 19, 0.045, 0.16, H - 0.1, (t, d, y) => [s * (hx - 0.02 + d), y, -hz + 0.12 + t], [s, 0, 0], wear);
  corrugate(g, W - 0.24, 8, 0.045, 0.16, H - 0.1, (t, d, y) => [-hx + 0.12 + t, y, hz - 0.03 + d], [0, 0, 1], wear);
  corrugate(g, L - 0.2, 15, 0.025, -hx + 0.06, hx - 0.06, (t, d, y) => [y, H - 0.03 + d, -hz + 0.1 + t], [0, 1, 0], i => mix(wear(i), rust, (i + rs) % 4 === 0 ? 0.2 : 0.1));
  g.color(dk); poly(g, [[-hx + 0.05, 0.1, -hz + 0.05], [hx - 0.05, 0.1, -hz + 0.05], [hx - 0.05, 0.1, hz - 0.05], [-hx + 0.05, 0.1, hz - 0.05]], [0, -1, 0]);
  for (const s of [1, -1]) { // frame
    g.color(dk).box(s * (hx - 0.03), 0.1, 0, 0.06, 0.16, L - 0.3).box(s * (hx - 0.03), H - 0.06, 0, 0.06, 0.08, L - 0.3).box(0, 0.1, s * (hz - 0.05), W - 0.3, 0.16, 0.1).box(0, H - 0.07, s * (hz - 0.05), W - 0.3, 0.11, 0.1);
    for (const t of [1, -1]) { g.color(dk).box(s * (hx - 0.07), H / 2, t * (hz - 0.07), 0.14, H - 0.2, 0.14); g.color(mix(dk, STEEL, 0.4)); for (const y of [0.06, H - 0.06]) g.box(s * (hx - 0.08), y, t * (hz - 0.09), 0.17, 0.12, 0.19); g.mat(MAT.FLAT, DARK); for (const y of [0.06, H - 0.06]) flank(g, t * (hz - 0.09) - 0.045, t * (hz - 0.09) + 0.045, y - 0.03, y + 0.03, s * (hx + 0.008), s); }
    g.color(DARK); for (const z of [-1.05, 1.05]) flank(g, z - 0.18, z + 0.18, 0.045, 0.155, s * (hx + 0.006), s); // fork pockets
    // shipping line block: blank colour panel laid over the ribs, as painted
    if (rb > 0.35) { g.color(mix(c, c === 0xc9c6ba ? 0x2c5578 : 0xf0ede2, 0.72)); const z1 = s * 2.6, zz = (k: number) => z1 - s * k; for (const k of [0, 0.34, 0.68]) flank(g, Math.min(zz(k), zz(k + 0.26)), Math.max(zz(k), zz(k + 0.26)), 1.85, 2.2, s * (hx + 0.004), s); flank(g, Math.min(zz(0), zz(0.94)), Math.max(zz(0), zz(0.94)), 1.7, 1.78, s * (hx + 0.004), s); }
  }
  // doors
  const z = -hz + 0.03; g.mat(MAT.FLAT, c); face(g, -hx + 0.13, hx - 0.13, 0.17, H - 0.12, z, -1);
  for (const s of [1, -1]) {
    g.mat(MAT.FLAT, dk); for (const y of [0.62, 1.12, 1.62, 2.1]) face(g, s * 0.04, s * 1.06, y - 0.05, y + 0.05, z - 0.006, -1); g.mat(MAT.METAL, 0x9a9c98); for (const x of [0.28, 0.8]) { g.cyl(s * x, H / 2, z - 0.05, 0.022, 0.022, H - 0.24, 'y', 5, false); for (const y of [0.24, 1.35, 2.4]) g.box(s * x, y, z - 0.035, 0.1, 0.07, 0.05); g.box(s * (x - 0.13), 1.05, z - 0.06, 0.3, 0.035, 0.025); }
    g.color(dk); for (const y of [0.4, 1.0, 1.6, 2.2]) g.box(s * (hx - 0.13), y, z - 0.03, 0.09, 0.1, 0.05);
  }
  g.mat(MAT.FLAT, 0xe6e3d8); face(g, 0.36, 0.74, 2.25, 2.36, z - 0.012, -1); face(g, 0.42, 0.7, 1.72, 2.0, z - 0.012, -1); g.color(0xd9b23c); face(g, -0.62, -0.46, 1.78, 1.94, z - 0.012, -1);
  return { parts: [{ name: 'hull', geo: g }] };
}

// ---------------------------------------------------------------- rail wagon: grain hopper or louvred van
function bogie(g: Geo, z: number) {
  for (const s of [1, -1]) {
    for (const d of [0.88, -0.88]) lathe(g, s * 0.78, 0.47, z + d, s, [[-0.1, 0, 0, 0], [-0.1, 0.47, MAT.METAL, 0x3c3530], [0, 0.44, MAT.METAL, 0x85827c], [0.05, 0, MAT.METAL, 0x4a4038]], 11);
    g.mat(MAT.METAL, 0x3b332c).profile([[z - 1.15, 0.36], [z - 0.62, 0.34], [z - 0.35, 0.2], [z + 0.35, 0.2], [z + 0.62, 0.34], [z + 1.15, 0.36], [z + 1.15, 0.54], [z + 0.5, 0.74], [z - 0.5, 0.74], [z - 1.15, 0.54]], s * 0.96, 0.12); g.color(0x6b4a30); for (const d of [0.16, -0.16]) g.cyl(s * 1.03, 0.47, z + d, 0.07, 0.07, 0.3, 'y', 6, false); g.color(0x2b2622); for (const d of [0.88, -0.88]) g.box(s * 1.04, 0.45, z + d, 0.1, 0.2, 0.24);
  }
  g.mat(MAT.METAL, 0x2b2622).box(0, 0.62, z, 1.8, 0.24, 0.42);
}
function wagon(r: R): Model {
  const g = new Geo(), hopper = r() < 0.55, c = hopper ? pick(r, [0xb9b8ae, 0x9a5a34, 0xc2a23c, 0x6f8a86] as const) : pick(r, [0x7a3a28, 0xb5622c, 0x5f6b62, 0x3f5d78] as const), rust = 0x6e3f24, dk = mix(c, 0x2a1c14, 0.4), w = 1.34, E = 6.1, BZ = 4.35, light = mix(c, 0xffffff, 0.14);
  g.mat(MAT.METAL, dk).box(0, 0.98, 0, 0.5, 0.26, E * 2);
  for (const s of [1, -1]) { // headstocks, couplers, bogies
    bogie(g, s * BZ); g.mat(MAT.METAL, dk).box(0, 1.0, s * (E - 0.08), 2.6, 0.3, 0.16); g.mat(MAT.METAL, 0x3b332c).box(0, 0.9, s * (E + 0.16), 0.2, 0.2, 0.34).box(0.05, 0.9, s * (E + 0.34), 0.28, 0.3, 0.12); g.mat(MAT.FLAT, DARK); bar(g, [-0.35, 0.95, s * E], [-0.3, 0.55, s * (E + 0.25)], 0.05);
    for (const t of [1, -1]) { g.mat(MAT.FLAT, 0xd9b23c); bar(g, [t * 1.15, 1.1, s * (E - 0.05)], [t * 1.15, 1.95, s * (E - 0.05)], 0.035); } bar(g, [1.15, 1.95, s * (E - 0.05)], [0.6, 1.95, s * (E - 0.05)], 0.035);
  }
  if (hopper) {
    const yT = 3.55, yS = 1.75, zT = 5.75, zE = 3.2; // sloping end sheets are the silhouette
    g.mat(MAT.FLAT, c).profile([[-zE, yS - 0.35], [zE, yS - 0.35], [zT, yT - 0.55], [zT, yT], [-zT, yT], [-zT, yT - 0.55]], 0, w * 2, { inset: (_z, y) => (y < 1.6 ? 0.06 : 0) });
    for (const s of [1, -1]) {
      g.color(light); for (let i = -7; i <= 7; i++) { const z = i * 0.76, yb = Math.abs(z) <= zE ? yS - 0.33 : yS - 0.33 + ((Math.abs(z) - zE) / (zT - zE)) * (yT - 0.55 - yS + 0.35); g.box(s * (w + 0.03), (yb + yT) / 2, z, 0.08, yT - yb, 0.09); }
      g.color(dk).box(s * (w + 0.02), yT - 0.04, 0, 0.1, 0.13, zT * 2).box(s * (w - 0.02), 1.28, 0, 0.12, 0.24, E * 2 - 0.2);
      for (const t of [1, -1]) { g.mat(MAT.METAL, dk); bar(g, [s * 1.2, 1.12, t * 5.7], [s * 1.2, yT - 0.45, t * 5.7], 0.1); bar(g, [s * 1.2, 1.2, t * 4.6], [s * 1.2, 2.45, t * 4.6], 0.08); }
      g.mat(MAT.FLAT, 0xe6e3d8); flank(g, -0.68, -0.1, 2.62, 2.8, s * (w + 0.012), s); flank(g, 0.12, 0.62, 2.62, 2.72, s * (w + 0.012), s);
    }
    g.mat(MAT.METAL, dk); for (const z of [-2.1, 0, 2.1]) g.box(0, 1.0, z, 1.5, 0.95, 1.55, { rx: Math.PI, taper: [0.55, 0.45] }).box(0, 0.5, z, 0.95, 0.12, 0.8); // discharge gates
    g.mat(MAT.FLAT, mix(c, 0xffffff, 0.15)).box(0, yT + 0.07, 0, 1.0, 0.14, zT * 2 - 0.4, { taper: [0.8, 0.99] }); for (let i = -2; i <= 2; i++) g.color(mix(c, rust, 0.2)).box(0, yT + 0.19, i * 2.15, 0.72, 0.1, 1.5, { taper: [0.9, 0.95] });
    g.mat(MAT.METAL, STEEL); for (const s of [1, -1]) g.box(s * 0.85, yT + 0.09, 0, 0.35, 0.03, zT * 2 - 0.3);
  } else {
    const y0 = 1.16, yT = 3.3, zE = 5.95; g.mat(MAT.FLAT, c);
    const sec: P2[] = [[w, y0], [w, yT], [1.05, 3.62], [0.55, 3.82], [0, 3.88], [-0.55, 3.82], [-1.05, 3.62], [-w, yT], [-w, y0]], roof = mix(0x9a9c98, rust, 0.25);
    for (let i = 0; i < sec.length; i++) { const a = sec[i], b = sec[(i + 1) % sec.length], out: V = i === sec.length - 1 ? [0, -1, 0] : [b[1] - a[1] || 0, a[0] - b[0], 0]; g.color(i > 0 && i < 7 ? roof : c); poly(g, [[a[0], a[1], -zE], [b[0], b[1], -zE], [b[0], b[1], zE], [a[0], a[1], zE]], out); }
    g.color(c); for (const s of [1, -1]) poly(g, sec.map((p): V => [p[0], p[1], s * zE]), [0, 0, s]);
    for (let i = -4; i <= 4; i++) { g.color(mix(roof, 0x2a1c14, 0.25)); for (let k = 1; k < 7; k++) { const a = sec[k], b = sec[k + 1], z = i * 1.32; poly(g, [[a[0] * 1.004, a[1] + 0.02, z - 0.04], [b[0] * 1.004, b[1] + 0.02, z - 0.04], [b[0] * 1.004, b[1] + 0.02, z + 0.04], [a[0] * 1.004, a[1] + 0.02, z + 0.04]], [0, 1, 0]); } }
    for (const s of [1, -1]) {
      g.color(dk).box(s * w, y0 + 0.02, 0, 0.12, 0.2, zE * 2).box(s * w, yT - 0.03, 0, 0.1, 0.12, zE * 2);
      for (const zc of [-4.75, -3.05, 3.05, 4.75]) for (let j = 0; j < 9; j++) { const y = 1.36 + j * 0.203; g.color(j % 5 === 3 ? mix(c, rust, 0.4) : mix(c, 0xffffff, 0.1)); poly(g, [[s * (w + 0.034), y, zc - 0.75], [s * (w + 0.034), y, zc + 0.75], [s * (w + 0.005), y + 0.155, zc + 0.75], [s * (w + 0.005), y + 0.155, zc - 0.75]], [s, 0.4, 0]); g.color(mix(c, DARK, 0.7)); flank(g, zc - 0.75, zc + 0.75, y + 0.15, y + 0.205, s * (w + 0.007), s); }
      g.color(dk); for (const z of [-5.75, -3.9, -2.12, 2.12, 3.9, 5.75]) g.box(s * (w + 0.03), (y0 + yT) / 2, z, 0.1, yT - y0, 0.1);
      for (const t of [1, -1]) { g.color(mix(c, 0xffffff, 0.06)); g.box(s * (w + 0.05), 2.22, t * 1.02, 0.06, 1.9, 1.94); g.color(dk); for (const k of [0.35, 1.0, 1.65]) flank(g, t * k - 0.03, t * k + 0.03, 1.3, 3.14, s * (w + 0.088), s); g.mat(MAT.METAL, 0x9a9c98).box(s * (w + 0.11), 2.0, t * 0.16, 0.05, 0.5, 0.05).mat(MAT.FLAT); }
      g.color(0xe6e3d8); flank(g, 0.5, 0.86, 2.7, 2.86, s * (w + 0.09), s); g.color(DARK); flank(g, -2.0, 2.0, 1.2, 1.24, s * (w + 0.09), s);
    }
  }
  return { parts: [{ name: 'hull', geo: g }] };
}

// ---------------------------------------------------------------- truck: cabover pantech on the bread run
function truck(r: R): Model {
  const g = new Geo(), cab = pick(r, [0xdcdad0, 0xdcdad0, 0x3c6288, 0xc2a23c, 0x9a3024] as const), livery = pick(r, [0xb5382a, 0x2d6a8a, 0x3f7d4a, 0xd08a2a, 0x5b3a6e] as const), box = pick(r, [0xe4e2d8, 0xd9dcda, 0xe8dcc0] as const), dirt = 0.3 + r() * 0.3, F = 2.18, B = -1.45, w = 0.98, lift = r() < 0.5, reefer = r() < 0.4;
  // cab: lower half with cut arch, tumblehome above the belt
  const arch: P2[] = []; for (let i = 0; i <= 7; i++) { const a = -1.4 + (2.8 * i) / 7; arch.push([F + Math.sin(a) * 0.5, 0.4 + Math.cos(a) * 0.5]); }
  g.mat(MAT.FLAT, cab).profile([[1.38, 0.5], ...arch, [2.95, 0.42], [3.06, 0.5], [3.1, 0.75], [3.07, 1.32], [1.38, 1.32]], 0, w * 2); g.mat(MAT.FLAT, DARK).box(0, 0.68, F, 1.48, 0.42, 0.95); g.box(0, 0.72, 0.05, 0.75, 0.2, 5.9);
  const h = house(g, { f0: 3.07, f1: 2.72, r1: 1.46, r0: 1.4, yb: 1.32, yt: 2.2, wb: w, wt: 0.86, body: cab, roof: cab }); glaze(g, h.front, [[0.05, 0.03], [0.95, 0.03], [0.93, 0.9], [0.07, 0.9]], [0, 0, 1], BLACK, 0.03); g.mat(MAT.FLAT, BLACK); for (const x of [-0.62, 0.02]) bar(g, [x, 1.37, 3.085], [x + 0.5, 1.45, 3.055], 0.02);
  for (const s of [1, -1]) {
    const q = s > 0 ? h.left : h.right; glaze(g, q, [atZ(q, 2.82, 0.03), atZ(q, 1.86, 0.03), atZ(q, 1.86, 0.88), atZ(q, 2.55, 0.88)], [s, 0, 0], BLACK, 0.025); const X = s * (w + 0.006); g.mat(MAT.FLAT, DARK); flank(g, 2.76, 2.775, 0.95, 1.36, X, s); flank(g, 1.74, 1.755, 0.55, 1.36, X, s); g.color(BLACK).box(s * (w + 0.012), 1.18, 1.86, 0.03, 0.04, 0.16);
    g.color(mix(cab, DUST, dirt + 0.2)); flank(g, 1.39, 1.67, 0.51, 0.72, X, s);
    g.mat(MAT.FLAT, BLACK); bar(g, [s * 0.92, 1.95, 2.85], [s * 1.2, 1.95, 3.0], 0.03); bar(g, [s * 0.95, 1.42, 3.0], [s * 1.2, 1.5, 3.0], 0.03); g.box(s * 1.2, 1.73, 3.0, 0.2, 0.42, 0.07); g.mat(MAT.GLASS, GLASS); face(g, s * 1.2 - 0.085, s * 1.2 + 0.085, 1.54, 1.92, 2.96, -1);
    g.mat(MAT.GLASS, LENS); face(g, s * 0.5, s * 0.8, 0.72, 0.9, 3.112, 1); g.color(AMBER); face(g, s * 0.815, s * 0.9, 0.72, 0.9, 3.112, 1);
    wheel(g, s * 0.97, F, 0.4, 0.22, s, 0xd8d6cc, 0.6, 12); // rears are duals, dished in
    lathe(g, s * 1.0, 0.4, B, s, [[-0.5, 0.38, 0, 0], [-0.02, 0.4, MAT.RUBBER, 0x1b1b1d], [0, 0.26, MAT.RUBBER, 0x232325], [-0.13, 0.2, MAT.METAL, 0xd8d6cc], [-0.12, 0.1, MAT.METAL, 0xbab8ae], [-0.01, 0.07, MAT.METAL, STEEL], [0, 0, MAT.METAL, STEEL]], 12);
    g.mat(MAT.FLAT, BLACK).box(s * 0.82, 0.48, B - 0.56, 0.44, 0.7, 0.025); // mudflap
    g.mat(MAT.METAL, STEEL); for (const y of [0.45, 0.68]) g.box(s * 0.97, y, 0.05, 0.03, 0.08, 1.75); for (const z of [-0.6, 0.7]) g.box(s * 0.94, 0.65, z, 0.05, 0.5, 0.06);
    g.mat(MAT.GLASS, RED); face(g, s * 0.68, s * 0.88, 0.62, 0.74, -3.06, -1); g.color(AMBER); face(g, s * 0.58, s * 0.67, 0.62, 0.74, -3.06, -1);
  }
  g.mat(MAT.FLAT, BLACK); face(g, -0.46, 0.46, 0.76, 0.88, 3.112, 1); g.color(livery); face(g, -0.88, 0.88, 1.08, 1.2, 3.098, 1); g.mat(MAT.FLAT, 0xc9c9c2).box(0, 0.53, 3.1, 1.94, 0.22, 0.14, { bevel: 0.04 }); plate(g, 0, 0.53, 3.176, 1);
  g.mat(MAT.METAL, STEEL).cyl(0.62, 0.62, 0.2, 0.2, 0.2, 0.8, 'z', 10); g.mat(MAT.FLAT, BLACK).box(-0.62, 0.62, 0.25, 0.4, 0.34, 0.5);
  // pantech body
  const x = 1.06, yb = 0.86, yt = 2.98, zf = 1.24, zb = -3.05, zc = (zf + zb) / 2, L = zf - zb; g.mat(MAT.FLAT, box).box(0, (yb + yt) / 2, zc, x * 2, yt - yb, L); g.mat(MAT.METAL, ALLOY);
  for (const s of [1, -1]) {
    g.mat(MAT.METAL, ALLOY).box(s * x, yb + 0.03, zc, 0.05, 0.1, L + 0.04).box(s * x, yt - 0.02, zc, 0.05, 0.07, L + 0.04); for (const z of [zf, zb]) g.box(s * x, (yb + yt) / 2, z, 0.06, yt - yb, 0.06);
    const X = s * (x + 0.008); g.mat(MAT.FLAT, mix(box, DUST, dirt * 0.7)); flank(g, zb + 0.04, zf - 0.04, yb + 0.08, yb + 0.3, X, s);
    // swoosh and roundel, no words
    g.color(livery); poly(g, [[X, 1.3, zf - 0.05], [X, 1.3, zb + 1.5], [X, 1.62, zb + 0.9], [X, 1.62, zf - 0.05]], [s, 0, 0]); poly(g, [[X, 1.3, zb + 1.3], [X, 1.3, zb + 1.1], [X, 1.62, zb + 0.5], [X, 1.62, zb + 0.7]], [s, 0, 0]);
    const ring = (rad: number, X2: number) => { const p: V[] = []; for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; p.push([X2, 2.2 + Math.sin(a) * rad, 0.35 + Math.cos(a) * rad]); } poly(g, p, [s, 0, 0]); }; ring(0.42, X); g.color(box); ring(0.35, X + s * 0.007); g.color(livery); poly(g, [[X + s * 0.014, 2.0, 0.09], [X + s * 0.014, 2.0, 0.61], [X + s * 0.014, 2.2, 0.55], [X + s * 0.014, 2.36, 0.35], [X + s * 0.014, 2.2, 0.15]], [s, 0, 0]); for (const [y, l] of [[2.32, 1.5], [2.1, 1.1]]) flank(g, -0.3 - l, -0.3, y - 0.05, y + 0.05, X, s);
    g.color(AMBER); for (const z of [zf - 0.12, zb + 0.12]) flank(g, z - 0.04, z + 0.04, yt - 0.14, yt - 0.09, X, s);
  }
  g.mat(MAT.METAL, 0xb4b7b6); face(g, -0.94, 0.94, yb + 0.06, yt - 0.14, zb - 0.008, -1); g.color(0x7c8080); for (let i = 1; i < 10; i++) face(g, -0.94, 0.94, yb + 0.06 + i * 0.193, yb + 0.076 + i * 0.193, zb - 0.016, -1); g.mat(MAT.FLAT, BLACK).box(0, yb + 0.16, zb - 0.02, 0.24, 0.06, 0.05); g.color(BLACK).box(0, 0.68, zb + 0.02, 1.9, 0.2, 0.05); plate(g, 0, 0.68, zb - 0.014, -1);
  if (lift) { g.mat(MAT.METAL, STEEL).box(0, 0.42, zb - 0.02, 1.8, 0.06, 0.36); for (const s of [1, -1]) g.box(s * 0.7, 0.62, zb + 0.06, 0.08, 0.44, 0.1); } else { g.mat(MAT.METAL, STEEL).box(0, 0.45, zb + 0.03, 1.7, 0.09, 0.08); for (const s of [1, -1]) g.box(s * 0.5, 0.65, zb + 0.06, 0.06, 0.44, 0.06); }
  if (reefer) { g.mat(MAT.FLAT, 0xd3d6d4).box(0, 2.62, zf + 0.2, 1.3, 0.55, 0.42, { bevel: 0.05 }); g.mat(MAT.FLAT, BLACK); face(g, -0.5, 0.5, 2.44, 2.74, zf + 0.418, 1); } else { g.mat(MAT.FLAT, cab); poly(g, [[-0.78, 2.2, 2.5], [0.78, 2.2, 2.5], [0.78, 2.86, 1.6], [-0.78, 2.86, 1.6]], [0, 1, 1]); for (const s of [1, -1]) poly(g, [[s * 0.78, 2.2, 2.5], [s * 0.78, 2.2, 1.6], [s * 0.78, 2.86, 1.6]], [s, 0, 0]); poly(g, [[-0.78, 2.2, 1.6], [0.78, 2.2, 1.6], [0.78, 2.86, 1.6], [-0.78, 2.86, 1.6]], [0, 0, -1]); }
  return { parts: [{ name: 'hull', geo: g }], exhaust: [-0.7, 0.4, -0.3] };
}

export const models: Record<string, (r: () => number) => Model> = { ute, car, caravan, wagon, container, truck };
