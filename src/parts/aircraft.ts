// Support aircraft, airdrop gear and ordnance.
// Aircraft and ordnance: nose along +Z, origin on the body centreline near the centre of mass, so they bank and tumble about it.
// Canopies: origin at the riser confluence point. Pallet and crate: stand on y = 0. Pallet load deck is at y = PALLET_DECK.
import { Geo, MAT, type Model } from '../render/kit';

export const budget = 4500;
/** Height of the top of the honeycomb: put a dropped vehicle's wheels here. */
export const PALLET_DECK = 0.52;

type V = [number, number, number];
type Skin = [number, number] | false;
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mean = (p: V[]): V => { const c: V = [0, 0, 0]; for (const q of p) { c[0] += q[0] / p.length; c[1] += q[1] / p.length; c[2] += q[2] / p.length; } return c; };

interface LoftOpt {
  cap0?: boolean; cap1?: boolean;
  /** largest angle (as a cosine) that is still shaded smooth */
  crease?: number;
  /** surface per face from ring index, segment index and face centre; false leaves a hole */
  skin?: (i: number, j: number, c: V) => Skin;
  /** faces point inwards */
  inside?: boolean;
}
/** Skin a row of closed rings (all with the same number of points). Winding is worked out from the enclosed volume. */
function loft(g: Geo, rings: V[][], o: LoftOpt = {}): Geo {
  const R = rings.length, N = rings[0].length, cr = o.crease ?? 0.7;
  const at = (i: number, j: number) => rings[i][((j % N) + N) % N];
  const fn = (i: number, j: number): V => cross(sub(at(i + 1, j + 1), at(i, j)), sub(at(i + 1, j), at(i, j + 1)));
  const c0 = mean(rings[0]), c1 = mean(rings[R - 1]);
  let vol = 0; const vt = (a: V, b: V, c: V) => { vol += dot(a, cross(b, c)); };
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < R - 1; i++) { vt(at(i, j), at(i, j + 1), at(i + 1, j + 1)); vt(at(i, j), at(i + 1, j + 1), at(i + 1, j)); }
    vt(c0, at(0, j + 1), at(0, j)); vt(c1, at(R - 1, j), at(R - 1, j + 1));
  }
  const s = (vol < 0) !== !!o.inside ? -1 : 1;
  const T = (a: V, b: V, c: V, na?: V, nb?: V, nc?: V) => { if (s > 0) g.tri(a, b, c, na, nb, nc); else g.tri(a, c, b, na, nc, nb); };
  const nrm: V[][] = []; for (let i = 0; i < R - 1; i++) { nrm.push([]); for (let j = 0; j < N; j++) nrm[i].push(fn(i, j)); }
  const vn = (i: number, j: number, fi: number, fj: number): V => {
    const f = unit(nrm[fi][fj]), q: V = [0, 0, 0];
    for (const a of [i - 1, i]) for (const b of [j - 1, j]) {
      if (a < 0 || a > R - 2) continue; const n = nrm[a][((b % N) + N) % N];
      if (dot(unit(n), f) >= cr) { q[0] += n[0]; q[1] += n[1]; q[2] += n[2]; }
    }
    const u = unit(q); return s > 0 ? u : [-u[0], -u[1], -u[2]];
  };
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < N; j++) {
    const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j);
    if (o.skin) { const k = o.skin(i, j, mean([a, b, c, d])); if (!k) continue; g.mat(k[0], k[1]); }
    const na = vn(i, j, i, j), nb = vn(i, j + 1, i, j), nc = vn(i + 1, j + 1, i, j), nd = vn(i + 1, j, i, j);
    T(a, b, c, na, nb, nc); T(a, c, d, na, nc, nd);
  }
  for (let j = 0; j < N; j++) {
    if (o.cap0) T(c0, at(0, j + 1), at(0, j));
    if (o.cap1) T(c1, at(R - 1, j), at(R - 1, j + 1));
  }
  return g;
}
/** Fuselage ring: half width, height above and below cy. e = 2 is an ellipse, higher is squarer. Point 0 is the top. */
const oval = (z: number, cy: number, rx: number, up: number, dn: number, n = 20, e = 2, x = 0): V[] =>
  Array.from({ length: n }, (_, j): V => {
    const a = (j / n) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), p = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 2 / e);
    return [x + p(s) * rx, cy + p(c) * (c > 0 ? up : dn), z];
  });
/** Ring from half an outline (x >= 0, top to bottom), mirrored. */
const half = (z: number, pts: [number, number][]): V[] => [...pts.map(([x, y]): V => [x, y, z]), ...pts.slice().reverse().filter(p => p[0] > 1e-6).map(([x, y]): V => [-x, y, z])];

interface Station { p: V; c: number; t: number; n?: V; }
const FOIL: [number, number][] = [[0, 0], [0.07, 0.36], [0.35, 0.54], [0.72, 0.3], [1, 0.03], [0.72, -0.2], [0.35, -0.42], [0.07, -0.3]];
/** Wing or fin. Each station: leading edge point, chord (runs along -Z), thickness in metres, thickness direction. */
const wing = (g: Geo, st: Station[], skin?: LoftOpt['skin']) => loft(g, st.map(s => {
  const n = s.n ?? [0, 1, 0]; return FOIL.map(([k, h]): V => [s.p[0] + n[0] * h * s.t, s.p[1] + n[1] * h * s.t, s.p[2] - k * s.c]);
}), { cap0: true, cap1: true, skin });

type P2 = [number, number];
type Axis = 'x' | 'y' | 'z';
/** Markings and panel lines: shapes projected along an axis on to whatever src already contains. In plan (axis y) points are [x, z]; from the side (x) [z, y]; from the front (z) [x, y]. */
class Stencil {
  constructor(private src: Geo, private g: Geo, private axis: Axis, private sign: 1 | -1, private eps = 0.03) {}
  private hit(u: number, v: number): V | null {
    const A = this.axis === 'x' ? 0 : this.axis === 'y' ? 1 : 2, U = this.axis === 'x' ? 2 : 0, W = this.axis === 'y' ? 2 : 1, P = this.src.pos;
    let best = -Infinity;
    for (let i = 0; i < P.length; i += 9) {
      const au = P[i + U] - u, av = P[i + W] - v, bu = P[i + 3 + U] - u, bv = P[i + 3 + W] - v, cu = P[i + 6 + U] - u, cv = P[i + 6 + W] - v;
      const w0 = bu * cv - bv * cu, w1 = cu * av - cv * au, w2 = au * bv - av * bu, d = w0 + w1 + w2;
      if (Math.abs(d) < 1e-9 || w0 / d < -1e-6 || w1 / d < -1e-6 || w2 / d < -1e-6) continue;
      best = Math.max(best, this.sign * (w0 * P[i + A] + w1 * P[i + 3 + A] + w2 * P[i + 6 + A]) / d);
    }
    if (best === -Infinity) return null;
    const h = this.sign * (best + this.eps); return this.axis === 'x' ? [h, v, u] : this.axis === 'y' ? [u, h, v] : [u, v, h];
  }
  private emit(q: (V | null)[]) {
    const [a, b, c] = q; if (!a || !b || !c) return;
    const n = cross(sub(b, a), sub(c, a)), k = this.axis === 'x' ? 0 : this.axis === 'y' ? 1 : 2;
    if (n[k] * this.sign > 0) this.g.tri(a, b, c); else this.g.tri(a, c, b);
  }
  /** Four corners in order, split n by m so that it hugs curves. */
  quad(a: P2, b: P2, c: P2, d: P2, n = 1, m = 1): this {
    const at = (s: number, t: number) => { const k = (i: 0 | 1) => (a[i] * (1 - s) + b[i] * s) * (1 - t) + (d[i] * (1 - s) + c[i] * s) * t; return this.hit(k(0), k(1)); };
    const G = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => at(i / n, j / m)));
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { this.emit([G[i][j], G[i + 1][j], G[i + 1][j + 1]]); this.emit([G[i][j], G[i + 1][j + 1], G[i][j + 1]]); }
    return this;
  }
  line(a: P2, b: P2, w: number, n = 1): this {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (-(b[1] - a[1]) / l) * w / 2, y = ((b[0] - a[0]) / l) * w / 2;
    return this.quad([a[0] - x, a[1] - y], [b[0] - x, b[1] - y], [b[0] + x, b[1] + y], [a[0] + x, a[1] + y], n);
  }
  disc(u: number, v: number, r: number, n = 14, star = 1): this {
    const c = this.hit(u, v), p = (i: number) => { const q = i % 2 ? r * star : r; return this.hit(u + Math.cos((i / n) * Math.PI * 2) * q, v + Math.sin((i / n) * Math.PI * 2) * q); };
    const ps = Array.from({ length: n }, (_, i) => p(i)); for (let i = 0; i < n; i++) this.emit([c, ps[i], ps[(i + 1) % n]]); return this;
  }
  /** Kangaroo-free roundel: blue ring, white field, red seven-pointed star. */
  roundel(u: number, v: number, r: number): this {
    this.g.mat(MAT.FLAT, 0x24407c); this.disc(u, v, r); this.lift(0.6); this.g.color(0xe6e6e0); this.disc(u, v, r * 0.68); this.lift(0.6); this.g.color(0xa8322c); this.disc(u, v, r * 0.56, 14, 0.5); this.lift(-1.2); return this;
  }
  /** Pact chevron pointing along +u (dir 1) or -u. */
  chevron(u: number, v: number, s: number, dir: 1 | -1 = 1, vertical = false): this {
    this.g.mat(MAT.FLAT, 0xe0672a);
    const p = (a: number, b: number): P2 => vertical ? [u + b * s, v + a * s * dir] : [u + a * s * dir, v + b * s];
    this.quad(p(0.5, 0), p(-0.2, 0.8), p(-0.75, 0.8), p(-0.05, 0), 4, 3); return this.quad(p(0.5, 0), p(-0.2, -0.8), p(-0.75, -0.8), p(-0.05, 0), 4, 3);
  }
  private lift(k: number) { this.eps += k * 0.03; }
}

/** Turbofan nacelle centred on x, y with its intake lip at z. */
function nacelle(g: Geo, x: number, y: number, z: number, r: number, len: number, skin: number, lip: number, seg = 16) {
  const c = (dz: number, k: number, cy = 0) => oval(z + dz, y + cy, r * k, r * k, r * k, seg, 2, x);
  g.mat(MAT.FLAT, 0x1b1d20);
  loft(g, [c(-len * 0.2, 0.78), c(-0.12, 0.8), c(0, 0.88), c(-0.22, 0.97), c(-len * 0.35, 1), c(-len * 0.72, 0.86), c(-len * 0.74, 0.6), c(-len, 0.4)], {
    cap0: true, crease: 0.6,
    skin: i => i === 0 ? [MAT.FLAT, 0x24272b] : i <= 2 ? [MAT.METAL, lip] : i <= 4 ? [MAT.FLAT, skin] : i === 5 ? [MAT.FLAT, 0x17181a] : [MAT.METAL, 0x4b4742],
  });
  g.mat(MAT.METAL, 0x6d7176); const fz = z - len * 0.2 + 0.05;
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, b = a + 0.34; g.tri([x, y, fz], [x + Math.cos(a) * r * 0.76, y + Math.sin(a) * r * 0.76, fz], [x + Math.cos(b) * r * 0.76, y + Math.sin(b) * r * 0.76, fz]); }
  g.color(0xb9bcc0).cyl(x, y, fz + r * 0.2, r * 0.24, 0.02, r * 0.4, 'z', 8, false);
  g.mat(MAT.METAL, 0x2a2725).cyl(x, y, z - len - r * 0.18, 0.03, r * 0.36, r * 0.5, 'z', 8);
}
/** Round afterburning nozzle: petals, dark throat and a glowing flameholder. */
function nozzle(g: Geo, x: number, y: number, z: number, r: number, len: number, seg = 16) {
  const c = (dz: number, k: number) => oval(z - dz, y, r * k, r * k, r * k, seg, 2, x);
  loft(g, [c(0, 1), c(len * 0.45, 0.98), c(len, 0.78), c(len, 0.7), c(len * 0.1, 0.72)], { cap0: true, crease: 0.9, skin: (i, j) => i < 2 ? [MAT.METAL, j % 2 ? 0x55504b : 0x413d3a] : [MAT.FLAT, 0x1a1615] });
  g.mat(MAT.LIGHT, 0xff8b3d); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, b = ((i + 1) / 10) * Math.PI * 2, q = r * 0.71, w = z - len * 0.12; g.tri([x, y, w], [x + Math.cos(b) * q, y + Math.sin(b) * q, w], [x + Math.cos(a) * q, y + Math.sin(a) * q, w]); }
}
/** Red to port (+X), green to starboard (-X), white on the tail. */
function navLights(g: Geo, x: number, y: number, z: number, s: number, tail?: V) {
  g.mat(MAT.LIGHT, 0xff2a1c).box(x, y, z, s, s * 0.7, s * 2.2).color(0x26ff5a).box(-x, y, z, s, s * 0.7, s * 2.2);
  if (tail) g.color(0xffffff).box(tail[0], tail[1], tail[2], s * 0.8, s * 0.8, s);
}

/** Ramp angle (rotation.x) that lays the closed ramp level for a drop. Negative opens it downwards. */
export const RAMP_LEVEL = -0.33;
interface Lifter { rings: V[][]; seg: number; /** ring span and segment span of the ramp opening */ i0: number; i1: number; j0: number; j1: number; skin: (c: V) => number; floor: number; floorW: number; bay: number; }
/** Fuselage with a real cargo bay behind a separate `ramp` part hinged on its front edge. Returns the closed outer shape for stencils. */
function lifter(hull: Geo, ramp: Geo, f: Lifter): { shell: Geo; hinge: V } {
  const open = (i: number, j: number) => i >= f.i0 && i < f.i1 && j >= f.j0 && j < f.j1;
  const shell = loft(new Geo(), f.rings);
  loft(hull, f.rings, { cap0: true, cap1: true, crease: 0.8, skin: (i, j, c) => !open(i, j) && [MAT.FLAT, f.skin(c)] });
  // bay lining: the same rings pulled in a little, facing inwards
  const lined = f.rings.map(r => { const c = mean(r); return r.map((p): V => [c[0] + (p[0] - c[0]) * 0.965, c[1] + (p[1] - c[1]) * 0.965, p[2]]); });
  const lo = f.bay, hi = Math.min(f.i1 + 1, lined.length - 1);
  loft(hull, lined.slice(lo, hi + 1), { inside: true, cap0: true, cap1: true, crease: 0.8, skin: (i, j) => !open(i + lo, j) && [MAT.FLAT, j % 2 ? 0x3f443f : 0x4a504a] });
  const zf = f.rings[f.i0][0][2], zb = f.rings[f.bay][0][2] - 0.1;
  hull.mat(MAT.METAL, 0x5a5c5a).box(0, f.floor, (zf + zb) / 2, f.floorW, 0.16, zb - zf);
  hull.mat(MAT.FLAT, 0xc9a227).mirror(() => hull.box(f.floorW * 0.36, f.floor + 0.09, (zf + zb) / 2, 0.14, 0.04, zb - zf - 0.2));
  hull.mat(MAT.LIGHT, 0x35ff62).mirror(() => hull.box(f.floorW * 0.46, f.floor + 3.1, zf + 0.5, 0.25, 0.4, 0.25));
  const hinge: V = [0, Math.min(...f.rings[f.i0].map(p => p[1])), f.rings[f.i0][0][2]], mv = (r: V[]) => r.map((p): V => [p[0] - hinge[0], p[1] - hinge[1], p[2] - hinge[2]]);
  loft(ramp, f.rings.map(mv), { crease: 0.8, skin: (i, j, c) => open(i, j) && [MAT.FLAT, f.skin([c[0] + hinge[0], c[1] + hinge[1], c[2] + hinge[2]])] });
  loft(ramp, lined.map(mv), { inside: true, crease: 0.8, skin: (i, j) => open(i, j) && [MAT.METAL, j % 2 ? 0x5a5c5a : 0x4c4f4d] });
  return { shell, hinge };
}

const RAAF = 0x8b939a, RAAF_LO = 0x9ea6ac, RAAF_DK = 0x6b737b, SEAM = 0x555c63, PANE = 0x141b22;
const PACT = 0x565b5d, PACT_LO = 0x6c7173, PACT_DK = 0x3f4446;

function c17(): Model {
  const hull = new Geo(), ramp = new Geo(), n = 24;
  const F = (z: number, top: number, bot: number, rx: number, k = 0.5) => { const cy = bot + (top - bot) * k; return oval(z, cy, rx, top - cy, cy - bot, n); };
  const rings = [F(26.45, -0.55, -1.15, 0.36), F(26.1, 0.02, -1.72, 1.02), F(25.2, 0.78, -2.3, 1.82), F(23.9, 1.6, -2.75, 2.42), F(22.4, 2.72, -3.0, 2.85), F(20.6, 3.3, -3.25, 3.22), F(18, 3.43, -3.4, 3.4), F(12, 3.43, -3.43, 3.43), F(0, 3.43, -3.43, 3.43), F(-8.5, 3.43, -3.43, 3.43),
    F(-11, 3.43, -2.85, 3.4), F(-14, 3.42, -1.75, 3.18), F(-17.3, 3.4, -0.45, 2.7), F(-20.5, 3.3, 0.75, 1.95), F(-23.4, 3.1, 1.75, 1.05), F(-25, 2.85, 2.2, 0.4)];
  const { shell, hinge } = lifter(hull, ramp, { rings, seg: n, i0: 9, i1: 12, j0: 8, j1: 16, skin: c => c[1] < -1.2 ? RAAF_LO : RAAF, floor: -2.15, floorW: 5.3, bay: 7 });
  // flight deck glazing, doors and seams go on before anything can shadow the fuselage
  const front = new Stencil(shell, hull, 'z', 1, 0.05), top = new Stencil(shell, hull, 'y', 1, 0.04);
  hull.mat(MAT.GLASS, PANE);
  hull.mirror(() => {
    front.quad([0.07, 1.62], [1.0, 1.55], [0.92, 2.28], [0.07, 2.36], 3, 2).quad([1.1, 1.54], [1.85, 1.42], [1.66, 2.08], [1.02, 2.26], 2, 2);
    front.quad([0.75, 0.55], [1.35, 0.5], [1.4, 0.98], [0.75, 1.06], 2, 1);
    const side = new Stencil(shell, hull, 'x', 1, 0.05);
    side.quad([21.6, 1.35], [22.75, 1.35], [22.5, 1.95], [21.6, 2.05], 2, 2);
    hull.mat(MAT.FLAT, SEAM);
    const box = (z0: number, z1: number, y0: number, y1: number, w = 0.09) => { side.line([z0, y0], [z0, y1], w, 3).line([z1, y0], [z1, y1], w, 3).line([z0, y0], [z1, y0], w).line([z0, y1], [z1, y1], w); };
    box(17.6, 18.8, -1.9, 0.3); box(-7.4, -6.2, -1.6, 0.6);
    hull.mat(MAT.GLASS, PANE); side.disc(18.2, -0.25, 0.2, 8).disc(-6.8, 0.05, 0.2, 8);
    side.roundel(14.4, 0.2, 0.85);
    hull.mat(MAT.FLAT, 0xe8e8e2); side.quad([19.6, 0.1], [21, 0.1], [21, 0.55], [19.6, 0.55], 2);
    hull.mat(MAT.FLAT, SEAM); side.line([-8.42, -3.2], [-8.42, -1.75], 0.14, 4);
  });
  hull.mat(MAT.FLAT, RAAF_DK); top.line([0, 20.4], [0, 13], 0.9, 3);              // anti-glare spine
  hull.mat(MAT.FLAT, 0x3c4248).cyl(0, 3.5, 15.6, 0.3, 0.2, 0.5, 'y', 6).box(0, 3.65, 18.4, 0.08, 0.55, 0.7, { taper: [1, 0.5], shear: [0, -0.15] }).box(0, 3.7, -6.2, 0.08, 0.6, 0.8, { taper: [1, 0.5], shear: [0, -0.15] });
  // wing box hump and main gear sponsons
  hull.mat(MAT.FLAT, RAAF).sphere(0, 3.15, 2.6, 2.7, 1.25, 8.2, 14, 8);
  hull.mirror(() => {
    loft(hull, [[4.6, 0.1], [3.4, 0.7], [1, 1], [-5.5, 1], [-8.4, 0.72], [-10.6, 0.1]].map(([z, k]) => oval(z, -2.35 + (1 - k) * 0.3, 1.15 * k, 1.25 * k, 1.35 * k, 12, 2.6, 2.95)), { cap0: true, cap1: true, crease: 0.6, skin: (_i, _j, c) => [MAT.FLAT, c[1] < -2.4 ? RAAF_LO : RAAF] });
    hull.mat(MAT.FLAT, SEAM).box(4.12, -2.35, -1, 0.03, 0.07, 7).box(4.12, -2.35, 1.4, 0.03, 1.5, 0.07).box(4.12, -2.35, -2.2, 0.03, 1.5, 0.07);
  });
  // supercritical wing: 25 degree sweep, 3 degrees of droop, winglets
  const w = new Geo();
  w.mirror(() => {
    wing(w, [{ p: [0, 3.55, 9.8], c: 13.2, t: 2.0 }, { p: [3.2, 3.5, 8.2], c: 11.4, t: 1.7 }, { p: [10.2, 3.1, 4.5], c: 7.9, t: 1.05 }, { p: [24.4, 2.3, -3.0], c: 3.9, t: 0.42 }, { p: [25.1, 2.45, -3.7], c: 3.3, t: 0.34, n: [-0.7, 0.7, 0] }, { p: [25.85, 4.9, -6.1], c: 1.5, t: 0.14, n: [-1, 0.2, 0] }],
      (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? 0xaab0b4 : j > 3 ? RAAF_LO : RAAF]);
  });
  hull.add(w);
  const wt = new Stencil(w, hull, 'y', 1, 0.05), wb = new Stencil(w, hull, 'y', -1, 0.05);
  hull.mirror(() => {
    hull.mat(MAT.FLAT, SEAM);
    wt.line([3.6, -0.4], [18.4, -3.8], 0.12, 6).line([18.4, -3.8], [24, -5.9], 0.12, 2).line([10.2, -1.7], [10.2, -3.2], 0.1).line([18.4, -3.8], [18.4, -5.0], 0.1).line([3.6, 7.2], [24, -3.9], 0.09, 6);
    hull.mat(MAT.FLAT, RAAF_DK); wt.quad([4.2, 1.4], [15.8, -1.6], [15.8, -2.6], [4.2, -0.1], 6);   // spoiler panels
    // flap tracks
    for (const x of [5.6, 9.2, 12.8, 16.8]) { const t = (x - 3.2) / 21, z = 8.2 - 11.2 * t - (11.4 - 7.5 * t); hull.mat(MAT.FLAT, RAAF_LO).sphere(x, 2.9 - x * 0.045, z + 0.9, 0.24, 0.42, 2.3, 6, 4); }
    for (const [x, z] of [[8.3, 9.2], [14.6, 5.9]] as P2[]) {
      const y = 0.95 - (x - 8.3) * 0.055;
      nacelle(hull, x, y, z, 1.45, 6.4, RAAF, 0xc4c8cb);
      hull.mat(MAT.FLAT, RAAF).profile([[z - 1.2, y + 1.3], [z - 2.3, y + 2.0], [z - 4.6, y + 2.35], [z - 7.6, y + 1.9], [z - 6.6, y + 0.7], [z - 4.4, y + 0.9]], x, 0.42);
    }
  });
  wt.roundel(20.6, -3.0, 1.0); wb.roundel(-20.6, -3.0, 1.0);
  // T-tail
  const t = new Geo();
  wing(t, [{ p: [0, 2.6, -12.2], c: 11.2, t: 1.25, n: [1, 0, 0] }, { p: [0, 3.9, -14.4], c: 9.4, t: 1.1, n: [1, 0, 0] }, { p: [0, 12.0, -19.2], c: 6.9, t: 0.85, n: [1, 0, 0] }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? 0xaab0b4 : RAAF]);
  hull.add(t);
  hull.mirror(() => {
    const s = new Stencil(t, hull, 'x', 1, 0.05); hull.mat(MAT.FLAT, SEAM); s.line([-21.3, 4.2], [-23.9, 11.6], 0.11, 3).line([-22.4, 7.6], [-25, 7.6], 0.1, 2);
    hull.mat(MAT.FLAT, 0xa8322c); s.quad([-19.2, 8.2], [-20.0, 8.2], [-20.0, 9.5], [-19.2, 9.5]); hull.color(0xe6e6e0); s.quad([-20.0, 8.2], [-20.8, 8.2], [-20.8, 9.5], [-20.0, 9.5]); hull.color(0x24407c); s.quad([-20.8, 8.2], [-21.6, 8.2], [-21.6, 9.5], [-20.8, 9.5]);
    wing(hull, [{ p: [0, 12.2, -18.3], c: 6.9, t: 0.75 }, { p: [9.9, 11.9, -23.4], c: 3.0, t: 0.26 }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? 0xaab0b4 : j > 3 ? RAAF_LO : RAAF]);
    hull.mat(MAT.FLAT, SEAM).push(5.4, 12.28, -24.35, 0, 0.115, 0).box(0, 0, 0, 8.6, 0.05, 0.1).pop();
  });
  hull.mat(MAT.FLAT, RAAF).sphere(0, 12.15, -21, 0.55, 0.5, 4.4, 8, 6);
  navLights(hull, 24.7, 2.5, -3.7, 0.26, [0, 2.5, -25.1]);
  hull.mat(MAT.LIGHT, 0xff2a1c).sphere(0, 4.5, 2, 0.2, 0.2, 0.2, 6, 4).sphere(0, -3.5, 4, 0.2, 0.2, 0.2, 6, 4);
  // aft cargo door outline and ramp edges
  const under = new Stencil(shell, hull, 'y', -1, 0.05); hull.mat(MAT.FLAT, SEAM);
  hull.mirror(() => under.line([2.0, -17.4], [1.1, -21], 0.12, 2)); under.line([-1.1, -21], [1.1, -21], 0.12, 3).line([-2.1, -17.45], [2.1, -17.45], 0.16, 5);
  return { parts: [{ name: 'hull', geo: hull }, { name: 'ramp', geo: ramp, pivot: hinge }], exhaust: [8.3, 0.95, 2.4] };
}

function transportE(): Model {
  // Slab-sided Pact airlifter: straight high wing, four engines riding on top of it in pairs, twin fins on a wide tailplane, chin glazing.
  const hull = new Geo(), ramp = new Geo();
  const F = (z: number, top: number, bot: number, w: number, k = 0.5): V[] => {
    const h = top - bot, c = Math.min(w, h) * k; return half(z, [[w * 0.18, top], [w - c * 0.62, top], [w, top - c], [w, bot + c * 0.75], [w - c * 0.5, bot], [w * 0.18, bot]]);
  };
  const rings = [F(23.6, -0.5, -1.7, 0.5), F(22.6, 0.3, -2.4, 1.35), F(20.6, 1.3, -2.95, 2.3), F(18.3, 3.35, -3.2, 3.0), F(15.5, 3.7, -3.3, 3.35), F(11, 3.75, -3.3, 3.5), F(0, 3.75, -3.3, 3.5), F(-8, 3.75, -3.3, 3.5), F(-11.5, 3.75, -2.0, 3.4), F(-16.5, 3.7, 0.1, 3.0), F(-20.5, 3.5, 1.6, 2.2), F(-23.5, 3.3, 2.4, 1.3)];
  // twelve points per ring: 0-5 port side top to bottom, 6-11 starboard side bottom to top; 3-7 is the belly
  const { shell, hinge } = lifter(hull, ramp, { rings, seg: 12, i0: 7, i1: 9, j0: 3, j1: 8, skin: c => c[1] < -2 ? PACT_LO : c[1] > 2.6 ? PACT_DK : PACT, floor: -2.3, floorW: 5.6, bay: 5 });
  const front = new Stencil(shell, hull, 'z', 1, 0.05);
  hull.mirror(() => {
    const side = new Stencil(shell, hull, 'x', 1, 0.05);
    hull.mat(MAT.GLASS, 0x10161a);
    front.quad([0.08, 1.75], [1.15, 1.75], [1.05, 2.6], [0.08, 2.6], 2, 2).quad([1.25, 1.75], [2.0, 1.75], [1.85, 2.5], [1.15, 2.6], 2, 2).quad([0.12, -1.45], [0.75, -1.35], [0.6, -0.8], [0.12, -0.8], 2, 1);
    side.quad([17.2, 1.35], [18.7, 1.35], [18.0, 2.1], [17.2, 2.1], 2, 2);
    hull.mat(MAT.FLAT, PACT_DK); for (const z of [13.2, 9.4, -3.4, -6.6]) side.line([z, -2.2], [z, 2.3], 0.12, 3);
    side.line([-7.93, -3.2], [-7.93, -1.4], 0.16, 2);
    side.chevron(15.0, 0.3, 1.5);
    hull.mat(MAT.FLAT, 0xd8d8d2); side.quad([9.9, 0.9], [12.6, 0.9], [12.6, 1.25], [9.9, 1.25]);
    // stub sponsons, square cut
    hull.mat(MAT.FLAT, PACT).profile([[5.2, -2.6], [3.6, -1.2], [-6.6, -1.2], [-8.6, -2.4], [-6.8, -3.9], [3.4, -3.9]], 3.75, 1.7, { inset: (_z, y) => y < -3 ? 0.35 : 0 });
    hull.mat(MAT.FLAT, PACT_DK).box(4.62, -2.3, -1.6, 0.05, 1.5, 0.1).box(4.62, -2.3, 1.8, 0.05, 1.5, 0.1).box(4.62, -2.3, -5, 0.05, 1.5, 0.1);
  });
  hull.mat(MAT.FLAT, PACT).box(0, 4.1, 1.6, 5.2, 1.3, 11.5, { taper: [0.72, 0.8], bevel: 0.2 });
  const w = new Geo();
  w.mirror(() => wing(w, [{ p: [0, 4.4, 6.6], c: 9.2, t: 1.7 }, { p: [10.5, 4.5, 5.6], c: 7.6, t: 1.25 }, { p: [22.6, 3.4, 3.2], c: 4.4, t: 0.55 }, { p: [23.6, 2.7, 2.2], c: 3.0, t: 0.3 }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? 0x2f3335 : j > 3 ? PACT_LO : PACT]));
  hull.add(w);
  const wt = new Stencil(w, hull, 'y', 1, 0.05), wb = new Stencil(w, hull, 'y', -1, 0.05);
  hull.mirror(() => {
    hull.mat(MAT.FLAT, PACT_DK); wt.line([3.2, -0.9], [11, -0.6], 0.14, 2).line([11, -0.6], [22, -0.1], 0.14, 2).line([15.6, 2.0], [15.6, -0.9], 0.12, 3);
    wt.chevron(18.8, 1.8, 1.7, 1, true); wb.chevron(18.8, 1.8, 1.7, 1, true);
    // paired overwing engines on one pylon block
    for (const x of [6.3, 9.25]) nacelle(hull, x, 6.55, 9.8, 1.4, 6.8, PACT, 0x8a8e90, 12);
    hull.mat(MAT.FLAT, PACT_DK).profile([[8.4, 5.4], [6.8, 6.6], [2.6, 6.6], [-0.4, 5.0], [5.2, 4.4]], 7.77, 2.7);
    // bracing fairing from wing to sponson: the shape that says "not one of ours"
    hull.mat(MAT.FLAT, PACT); wing(hull, [{ p: [3.6, -1.4, 3.4], c: 3.0, t: 0.42, n: [-0.75, 0.66, 0] }, { p: [11.6, 4.1, 4.2], c: 2.2, t: 0.32, n: [-0.75, 0.66, 0] }]);
  });
  // tailplane with end fins
  hull.mirror(() => {
    wing(hull, [{ p: [0, 3.2, -16.6], c: 7.0, t: 0.9 }, { p: [9.2, 4.0, -18.6], c: 4.8, t: 0.45 }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? 0x2f3335 : j > 3 ? PACT_LO : PACT]);
    const f = new Geo(), N: V = [1, 0.12, 0];
    wing(f, [{ p: [8.5, 1.4, -19.6], c: 4.0, t: 0.35, n: N }, { p: [9.1, 4.0, -17.4], c: 6.6, t: 0.6, n: N }, { p: [9.9, 9.8, -20.6], c: 4.2, t: 0.3, n: N }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? 0x2f3335 : PACT]);
    hull.add(f); const s = new Stencil(f, hull, 'x', 1, 0.05); s.chevron(-21.2, 6.6, 1.3); hull.mat(MAT.FLAT, PACT_DK); s.line([-22.4, 3.2], [-23.6, 9.2], 0.13, 2);
  });
  // tail sting and dorsal radome
  hull.mat(MAT.FLAT, PACT_DK).cyl(0, 2.85, -25.1, 0.12, 0.6, 3.4, 'z', 8).mat(MAT.FLAT, 0x34383a).cyl(0, 3.95, 13, 0.85, 0.65, 0.5, 'y', 10);
  navLights(hull, 23.5, 2.85, 1.6, 0.26, [0, 2.85, -26.8]);
  hull.mat(MAT.LIGHT, 0xff2a1c).sphere(0, 4.95, 0, 0.2, 0.2, 0.2, 6, 4).sphere(0, -3.4, 4, 0.2, 0.2, 0.2, 6, 4);
  const under = new Stencil(shell, hull, 'y', -1, 0.05); hull.mat(MAT.FLAT, PACT_DK); under.line([-2.4, -16.6], [2.4, -16.6], 0.16, 4).line([-1.5, -20.4], [1.5, -20.4], 0.14, 3);
  return { parts: [{ name: 'hull', geo: hull }, { name: 'ramp', geo: ramp, pivot: hinge }], exhaust: [7.8, 6.5, 3] };
}

/** Bubble canopy: glass skin over a dark cockpit, with bow frame. */
function bubble(g: Geo, zs: [number, number, number, number][], glass: number, frame: number, bow: number) {
  loft(g, zs.map(([z, y, w, h]) => oval(z, y, w, h, 0.12, 14)), { cap0: true, cap1: true, crease: 0.5, skin: i => i === bow ? [MAT.FLAT, frame] : [MAT.GLASS, glass] });
}

function f35(): Model {
  const g = new Geo(), A = 0x757d84, B = 0x8c949a, E = 0x5e666d;
  const S = (z: number, w: number, top: number, ch: number, bot: number): V[] => half(z, [[0, top], [w * 0.5, top - (top - ch) * 0.2], [w * 0.84, top - (top - ch) * 0.58], [w, ch], [w * 0.88, ch - (ch - bot) * 0.55], [w * 0.55, bot + (ch - bot) * 0.06], [0, bot]]);
  loft(g, [S(7.85, 0.05, 0.02, -0.04, -0.09), S(7.45, 0.27, 0.16, -0.04, -0.26), S(6.4, 0.6, 0.41, 0, -0.54), S(4.9, 0.9, 0.62, 0.05, -0.8), S(3.3, 1.08, 0.82, 0.12, -0.98), S(1.6, 1.3, 1.04, 0.2, -1.1), S(-0.5, 1.5, 1.1, 0.22, -1.14), S(-3, 1.45, 0.98, 0.18, -1.02), S(-5.2, 1.05, 0.74, 0.05, -0.74), S(-6.2, 0.74, 0.6, 0, -0.58)],
    { cap0: true, cap1: true, crease: 0.82, skin: (i, _j, c) => [MAT.FLAT, i < 1 ? E : c[1] < -0.1 ? B : A] });
  // diverterless intakes: raked lip, dark duct, shoulders that run back into the tail booms
  g.mirror(() => {
    const I = (z: number, x0: number, x1: number, y0: number, y1: number, k = 0, rake = 0): V[] => { const X = (x: number, y: number): V => [x, y, z + rake * (y - y0) - (x - x0) * k]; return [X(x0, y1), X(x1 - 0.32, y1), X(x1, y1 - 0.42), X(x1, y0 + 0.4), X(x1 - 0.3, y0), X(x0, y0)]; };
    loft(g, [I(1.6, 0.9, 1.5, -0.55, 0.35), I(2.75, 0.86, 1.66, -0.72, 0.5, 0.35, 0.35), I(2.75, 0.78, 1.74, -0.8, 0.58, 0.35, 0.35), I(1.2, 0.7, 1.86, -0.86, 0.68), I(-1.5, 0.6, 1.88, -0.82, 0.62), I(-4.6, 0.6, 1.7, -0.5, 0.42), I(-7.0, 0.95, 1.55, -0.2, 0.2)],
      { cap0: true, cap1: true, crease: 0.85, skin: (i, _j, c) => i === 0 ? [MAT.FLAT, 0x17191c] : i === 1 ? [MAT.FLAT, E] : [MAT.FLAT, c[1] < -0.3 ? B : A] });
  });
  const w = new Geo();
  w.mirror(() => wing(w, [{ p: [1.4, 0.24, 2.0], c: 6.5, t: 0.42 }, { p: [1.86, 0.24, 1.35], c: 5.65, t: 0.36 }, { p: [5.35, 0.16, -1.25], c: 1.95, t: 0.1 }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? E : j > 3 ? B : A]));
  g.add(w);
  const wt = new Stencil(w, g, 'y', 1, 0.015), wb = new Stencil(w, g, 'y', -1, 0.015);
  g.mirror(() => { g.mat(MAT.FLAT, E); wt.line([1.95, -3.2], [5.1, -2.7], 0.045, 2).line([3.9, -2.9], [3.9, -3.5], 0.04).line([2.2, 0.5], [5.2, -1.75], 0.04, 2); });
  g.mat(MAT.FLAT, 0x24407c); wt.roundel(3.6, -1.35, 0.36); wb.roundel(-3.6, -1.35, 0.36);
  g.mirror(() => {
    wing(g, [{ p: [1.35, 0.05, -4.6], c: 3.05, t: 0.18 }, { p: [3.45, 0, -6.25], c: 1.35, t: 0.06 }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? E : j > 3 ? B : A]);
    const f = new Geo(), N: V = [0.92, -0.4, 0];
    wing(f, [{ p: [1.22, 0.4, -2.7], c: 3.5, t: 0.22, n: N }, { p: [2.3, 2.95, -4.95], c: 1.75, t: 0.08, n: N }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? E : A]);
    g.add(f); const s = new Stencil(f, g, 'x', 1, 0.015); g.mat(MAT.FLAT, E); s.line([-5.5, 0.9], [-6.2, 2.6], 0.045); g.color(0xe6e6e0); s.quad([-4.7, 1.5], [-5.2, 1.5], [-5.2, 1.72], [-4.7, 1.72]);
    s.quad([-4.95, 1.9], [-5.15, 1.9], [-5.15, 2.25], [-4.95, 2.25]); g.color(0xa8322c); s.quad([-4.75, 1.9], [-4.95, 1.9], [-4.95, 2.25], [-4.75, 2.25]); g.color(0x24407c); s.quad([-5.15, 1.9], [-5.35, 1.9], [-5.35, 2.25], [-5.15, 2.25]);
    // sawtooth seam of the weapon bay doors
    g.mat(MAT.FLAT, E); const u = new Stencil(g, g, 'y', -1, 0.012); u.line([0.32, 1.7], [0.32, -2.5], 0.04, 4).line([0.98, 1.4], [0.98, -2.2], 0.04, 4).line([0.32, 1.7], [0.66, 1.95], 0.04).line([0.66, 1.95], [0.98, 1.4], 0.04).line([0.32, -2.5], [0.66, -2.75], 0.04).line([0.66, -2.75], [0.98, -2.2], 0.04);
  });
  bubble(g, [[4.95, 0.5, 0.08, 0.06], [4.3, 0.56, 0.44, 0.38], [3.55, 0.6, 0.56, 0.7], [3.45, 0.6, 0.57, 0.72], [2.7, 0.66, 0.58, 0.76], [1.8, 0.76, 0.52, 0.62], [0.8, 0.88, 0.34, 0.3]], 0x3a3524, E, 2);
  loft(g, [[1.7, 0.4, 0.5], [0.5, 0.56, 0.42], [-1.6, 0.48, 0.3], [-3.8, 0.2, 0.08]].map(([z, x, h]) => oval(z, 0.78, x, h, 0.2, 10)), { cap0: true, cap1: true, crease: 0.5, skin: () => [MAT.FLAT, A] });
  g.mat(MAT.FLAT, A).sphere(1.2, 0.72, 0.6, 0.22, 0.2, 1.5, 8, 5);                          // gun bay hump, port side only
  g.mat(MAT.GLASS, 0x4b3320).box(0, -0.72, 5.35, 0.34, 0.26, 0.62, { bevel: 0.08, taper: [1.3, 1.1] }); // targeting window under the nose
  nozzle(g, 0, 0, -6.1, 0.66, 1.05);
  navLights(g, 5.33, 0.17, -1.9, 0.09); g.mat(MAT.FLAT, 0x3a3f44).cyl(0, -0.03, 7.92, 0.025, 0.01, 0.24, 'z', 5);
  return { parts: [{ name: 'hull', geo: g }], muzzles: [{ part: 'hull', at: [1.2, 0.75, 2.1] }], exhaust: [0, 0, -7.2] };
}

/** MQ-28 Ghost Bat: no cockpit, a chined body like a flattened dart, intakes tucked under the wing roots, swept wings and two canted tails. */
function ghostBat(): Model {
  const g = new Geo(), A = 0x868e94, B = 0xa3abb0, E = 0x596168;
  const S = (z: number, w: number, top: number, ch: number, bot: number): V[] => half(z, [[0, top], [w * 0.42, top - (top - ch) * 0.16], [w * 0.8, top - (top - ch) * 0.6], [w, ch], [w * 0.82, ch - (ch - bot) * 0.6], [w * 0.45, bot + (ch - bot) * 0.05], [0, bot]]);
  loft(g, [S(5.9, 0.04, 0.02, -0.02, -0.06), S(5.4, 0.3, 0.14, -0.02, -0.18), S(4.3, 0.62, 0.34, 0, -0.36), S(2.9, 0.86, 0.52, 0.03, -0.5), S(1.2, 1.02, 0.66, 0.06, -0.58), S(-0.8, 1.04, 0.7, 0.06, -0.58), S(-2.8, 0.9, 0.62, 0.05, -0.48), S(-4.4, 0.62, 0.48, 0.04, -0.34), S(-5.2, 0.46, 0.4, 0.03, -0.28)], { cap0: true, cap1: true, crease: 0.82, skin: (i, _j, c) => [MAT.FLAT, i < 1 ? E : c[1] < -0.05 ? B : A] });
  g.mirror(() => { const I = (z: number, x0: number, x1: number, y0: number, y1: number, k = 0): V[] => [[x0, y1, z], [x1 - 0.2, y1, z - k], [x1, y1 - 0.22, z - k], [x1, y0 + 0.2, z - k * 0.8], [x1 - 0.2, y0, z - k * 0.6], [x0, y0, z]]; loft(g, [I(1.2, 0.7, 1.12, -0.36, 0.2), I(2.1, 0.68, 1.22, -0.46, 0.3, 0.4), I(2.1, 0.62, 1.3, -0.52, 0.36, 0.4), I(0.8, 0.55, 1.36, -0.54, 0.4), I(-2.4, 0.5, 1.14, -0.4, 0.34), I(-4.2, 0.4, 0.7, -0.2, 0.2)], { cap0: true, cap1: true, crease: 0.85, skin: (i, _j, c) => i === 0 ? [MAT.FLAT, 0x14161a] : i === 1 ? [MAT.FLAT, E] : [MAT.FLAT, c[1] < -0.2 ? B : A] }); });
  const w = new Geo(); w.mirror(() => wing(w, [{ p: [0.9, 0.1, 1.3], c: 3.9, t: 0.3 }, { p: [1.4, 0.1, 0.8], c: 3.2, t: 0.26 }, { p: [3.9, 0.02, -1.7], c: 1.15, t: 0.07 }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? E : j > 3 ? B : A])); g.add(w);
  const wt = new Stencil(w, g, 'y', 1, 0.015), wb = new Stencil(w, g, 'y', -1, 0.015); g.mirror(() => { g.mat(MAT.FLAT, E); wt.line([1.5, -1.9], [3.7, -2.45], 0.04, 2); }); g.mat(MAT.FLAT, 0x24407c); wt.roundel(2.5, -0.9, 0.34); wb.roundel(-2.5, -0.9, 0.34);
  g.mirror(() => { const N: V = [0.82, -0.57, 0]; wing(g, [{ p: [0.62, 0.3, -2.7], c: 2.3, t: 0.16, n: N }, { p: [2.05, 2.25, -4.5], c: 1.0, t: 0.06, n: N }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? E : A]); });
  g.mat(MAT.GLASS, 0x2a1c12).box(0, -0.4, 4.0, 0.3, 0.18, 0.5, { bevel: 0.06, taper: [1.2, 1.1] }).mat(MAT.FLAT, E).box(0, 0.7, 0.4, 0.05, 0.16, 0.6, { bevel: 0.02 });
  for (const s of [-1, 1]) g.mat(MAT.FLAT, 0xd8d8d0).cyl(s * 1.9, -0.26, -0.5, 0.1, 0.1, 2.2, 'z', 8).cyl(s * 1.9, -0.26, 0.75, 0.1, 0.02, 0.3, 'z', 8).mat(MAT.FLAT, E).box(s * 1.9, -0.09, -0.5, 0.07, 0.2, 1.0);
  nozzle(g, 0, 0.05, -5.1, 0.42, 0.7); navLights(g, 3.88, 0.03, -2.0, 0.08);
  return { parts: [{ name: 'hull', geo: g }], muzzles: [{ part: 'hull', at: [1.9, -0.26, 0.9] }], exhaust: [0, 0.05, -5.9] };
}

/** A-10: straight wing, twin fans on the back, two fins, and a gun with an aeroplane round it. */
function a10(): Model {
  const g = new Geo(), A = 0x5f676b, B = 0x7d868a, E = 0x474e52;
  loft(g, [oval(8.0, -0.12, 0.2, 0.16, 0.2, 16), oval(7.4, -0.05, 0.46, 0.34, 0.44, 16), oval(6.2, 0, 0.68, 0.56, 0.66, 16, 2.3), oval(4.2, 0, 0.8, 0.72, 0.8, 16, 2.5), oval(1, 0, 0.82, 0.78, 0.82, 16, 2.6), oval(-3, 0.04, 0.78, 0.74, 0.7, 16, 2.4), oval(-6.4, 0.2, 0.5, 0.46, 0.4, 16), oval(-8.1, 0.3, 0.2, 0.2, 0.16, 16)], { cap0: true, cap1: true, crease: 0.7, skin: (_i, _j, c) => [MAT.FLAT, c[1] < -0.2 ? B : A] });
  const w = new Geo(); w.mirror(() => wing(w, [{ p: [0.6, -0.5, 1.7], c: 3.1, t: 0.5 }, { p: [3.4, -0.5, 1.7], c: 3.0, t: 0.46 }, { p: [8.4, 0.35, 1.0], c: 2.0, t: 0.26 }, { p: [8.75, 0.12, 0.8], c: 1.7, t: 0.16 }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? E : j > 3 ? B : A])); g.add(w);
  const wt = new Stencil(w, g, 'y', 1, 0.015); g.mirror(() => { g.mat(MAT.FLAT, E); wt.line([1.6, -0.6], [8.2, -0.6], 0.05, 4); }); g.mat(MAT.FLAT, 0x24407c); wt.roundel(5.6, 0.3, 0.42);
  g.mirror(() => {
    // fans in big round pods above the rear body
    loft(g, [oval(-1.7, 1.18, 0.5, 0.5, 0.5, 16, 2, 1.45), oval(-1.0, 1.2, 0.62, 0.62, 0.62, 16, 2, 1.45), oval(-1.0, 1.2, 0.74, 0.74, 0.74, 16, 2, 1.45), oval(-2.2, 1.2, 0.82, 0.82, 0.82, 16, 2, 1.45), oval(-3.8, 1.22, 0.72, 0.72, 0.72, 16, 2, 1.45), oval(-4.7, 1.26, 0.5, 0.5, 0.5, 16, 2, 1.45)], { cap0: true, cap1: true, crease: 0.8, skin: i => i === 0 ? [MAT.FLAT, 0x15171a] : [MAT.FLAT, i === 1 ? E : A] });
    g.mat(MAT.METAL, 0x3c3a37).cyl(1.45, 1.27, -4.85, 0.42, 0.34, 0.6, 'z', 12).mat(MAT.FLAT, A).box(0.85, 0.85, -2.6, 0.7, 0.24, 1.8);
    wing(g, [{ p: [0.2, 0.32, -6.2], c: 2.0, t: 0.24 }, { p: [2.8, 0.32, -6.35], c: 1.8, t: 0.18 }], (_i, j) => [MAT.FLAT, j > 3 ? B : A]);
    wing(g, [{ p: [2.8, -0.35, -6.6], c: 1.6, t: 0.14, n: [1, 0, 0] }, { p: [2.8, 0.4, -6.1], c: 2.2, t: 0.2, n: [1, 0, 0] }, { p: [2.8, 2.5, -6.9], c: 1.4, t: 0.12, n: [1, 0, 0] }], () => [MAT.FLAT, A]);
    g.mat(MAT.FLAT, B).cyl(2.6, -0.95, 0.9, 0.34, 0.3, 2.6, 'z', 10);                    // wheel pods
    for (const [x, c] of [[3.9, 0x3f4438], [5.3, 0xb8b9b2], [6.7, 0x3f4438]] as P2[]) g.mat(MAT.FLAT, E).box(x, -0.5, 0.4, 0.12, 0.4, 1.4).mat(MAT.FLAT, c).cyl(x, -0.85, 0.5, 0.17, 0.17, 2.3, 'z', 8).cyl(x, -0.85, 1.85, 0.17, 0.05, 0.4, 'z', 8);
  });
  bubble(g, [[6.1, 0.5, 0.1, 0.08], [5.4, 0.52, 0.46, 0.46], [4.7, 0.56, 0.52, 0.74], [4.6, 0.56, 0.52, 0.75], [3.6, 0.6, 0.5, 0.7], [2.6, 0.62, 0.3, 0.3]], 0x26302f, E, 2);
  g.mat(MAT.METAL, 0x26282a).cyl(0, -0.48, 8.0, 0.24, 0.22, 1.5, 'z', 7).mat(MAT.FLAT, 0x111214).cyl(0, -0.48, 8.78, 0.17, 0.17, 0.06, 'z', 7);
  navLights(g, 8.75, 0.1, -0.1, 0.1); return { parts: [{ name: 'hull', geo: g }], muzzles: [{ part: 'hull', at: [0, -0.48, 8.8] }], exhaust: [1.45, 1.27, -5.2] };
}

function jetE(): Model {
  // Pact strike jet: canards, cranked delta, two widely spaced engines in square booms that carry the fins past the trailing edge.
  const g = new Geo(), A = 0x5a5f61, B = 0x727779, E = 0x3b4042;
  const S = (z: number, w: number, top: number, bot: number): V[] => half(z, [[w * 0.32, top], [w * 0.8, top - (top - bot) * 0.3], [w, (top + bot) / 2 - 0.08], [w * 0.62, bot]]);
  loft(g, [S(9.6, 0.05, 0.02, -0.08), S(8.2, 0.42, 0.26, -0.34), S(6.2, 0.78, 0.58, -0.58), S(4, 1.02, 0.86, -0.78), S(1, 1.2, 1.0, -0.86), S(-3, 1.15, 0.86, -0.72), S(-6.4, 0.62, 0.5, -0.36), S(-8.2, 0.1, 0.2, 0.04)], { cap0: true, cap1: true, crease: 0.93, skin: (i, _j, c) => [MAT.FLAT, i < 1 ? E : c[1] < -0.2 ? B : A] });
  g.mirror(() => {
    const Q = (z: number, x0: number, x1: number, y0: number, y1: number, rake = 0): V[] => { const X = (x: number, y: number): V => [x, y, z + rake * (y - y0)]; const k = 0.24; return [X(x0 + k, y1), X(x1 - k, y1), X(x1, y1 - k), X(x1, y0 + k), X(x1 - k, y0), X(x0 + k, y0), X(x0, y0 + k), X(x0, y1 - k)]; };
    loft(g, [Q(2.2, 1.18, 2.22, -0.72, 0.34), Q(3.5, 1.12, 2.28, -0.84, 0.42, 0.8), Q(3.5, 1.04, 2.36, -0.92, 0.5, 0.8), Q(0.5, 1.0, 2.5, -0.95, 0.72), Q(-4, 1.05, 2.45, -0.82, 0.66), Q(-7.6, 1.14, 2.34, -0.56, 0.54)], { cap0: true, cap1: true, crease: 0.93, skin: (i, _j, c) => i === 0 ? [MAT.FLAT, 0x141618] : i === 1 ? [MAT.FLAT, E] : [MAT.FLAT, c[1] < -0.45 ? B : A] });
    g.mat(MAT.FLAT, A).profile([[2.6, 0.1], [2.2, 0.7], [-3.4, 0.7], [-5.6, 0.1], [-3, -0.5], [1, -0.6]], 1.05, 0.5);
    nozzle(g, 1.74, -0.01, -7.5, 0.6, 1.0, 12);
    // boom end beaver tails outboard of the nozzles
    g.mat(MAT.FLAT, E).profile([[-7.2, 0.4], [-9.4, 0.12], [-9.4, 0], [-7.2, -0.4]], 2.48, 0.26);
  });
  const w = new Geo();
  w.mirror(() => wing(w, [{ p: [1.6, 0.05, 3.4], c: 10.4, t: 0.34 }, { p: [2.5, 0.05, 1.9], c: 8.9, t: 0.34 }, { p: [4.3, -0.02, -2.2], c: 4.9, t: 0.24 }, { p: [7.2, -0.16, -4.9], c: 1.7, t: 0.08 }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? E : j > 3 ? B : A]));
  g.add(w);
  const wt = new Stencil(w, g, 'y', 1, 0.015), wb = new Stencil(w, g, 'y', -1, 0.015);
  g.mirror(() => {
    g.mat(MAT.FLAT, E); wt.line([2.7, -5.8], [7, -5.95], 0.05, 3).line([4.4, -5.85], [4.4, -7], 0.05); wt.chevron(5.0, -4.4, 0.72, 1, true); wb.chevron(6.15, -5.15, 0.5, 1, true);   // clear of the pylons
    wing(g, [{ p: [0.85, 0.38, 5.6], c: 2.2, t: 0.16 }, { p: [3.0, 0.5, 3.9], c: 0.8, t: 0.05 }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? E : j > 3 ? B : A]);
    const f = new Geo(), N: V = [0.98, -0.2, 0];
    wing(f, [{ p: [2.3, 0.45, -4.5], c: 4.3, t: 0.24, n: N }, { p: [2.95, 3.5, -7.6], c: 1.8, t: 0.08, n: N }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? E : A]);
    g.add(f); const s = new Stencil(f, g, 'x', 1, 0.015); s.chevron(-7.2, 1.75, 0.55); g.mat(MAT.FLAT, E); s.line([-8.1, 0.8], [-8.9, 3.1], 0.05);
    wing(g, [{ p: [2.3, -0.5, -5.6], c: 2.2, t: 0.12, n: [1, 0.3, 0] }, { p: [2.7, -1.45, -6.6], c: 1.0, t: 0.05, n: [1, 0.3, 0] }], () => [MAT.FLAT, E]);
    // stand-off weapons under the wing: this one arrives loaded
    for (const [x, z] of [[3.7, -2.2], [5.1, -4.1]] as P2[]) { g.mat(MAT.FLAT, E).box(x, -0.32, z - 1, 0.1, 0.5, 1.7, { taper: [1, 1.2] }); g.mat(MAT.FLAT, 0xb8b9b2).cyl(x, -0.7, z - 0.8, 0.16, 0.16, 2.6, 'z', 8).cyl(x, -0.7, z + 0.8, 0.16, 0.02, 0.6, 'z', 8, false).mat(MAT.FLAT, E).box(x, -0.7, z - 1.8, 0.62, 0.03, 0.4).box(x, -0.7, z - 1.8, 0.03, 0.62, 0.4); }
  });
  // tandem cockpit: two separate flat-sided hoods
  bubble(g, [[6.9, 0.44, 0.06, 0.04], [6.2, 0.52, 0.42, 0.4], [5.5, 0.6, 0.5, 0.62], [5.35, 0.6, 0.5, 0.63], [4.4, 0.72, 0.5, 0.62], [3.5, 0.84, 0.44, 0.5], [2.2, 0.9, 0.24, 0.2]], 0x1c2226, E, 2);
  g.mat(MAT.FLAT, E).box(0, 1.2, 4.35, 0.98, 0.06, 0.12).mat(MAT.FLAT, A).profile([[3.2, 0.7], [2.6, 1.2], [-2.5, 1.06], [-5.6, 0.5]], 0, 0.46);
  g.mat(MAT.FLAT, E).cyl(0, -0.03, 10.1, 0.045, 0.015, 1.1, 'z', 5).sphere(0.0, 0.62, 7.05, 0.13, 0.13, 0.13, 8, 5);
  navLights(g, 7.18, -0.15, -5.6, 0.1);
  return { parts: [{ name: 'hull', geo: g }], muzzles: [{ part: 'hull', at: [1.1, 0.3, 4] }], exhaust: [1.74, 0, -8.6] };
}

function bomber(): Model {
  // Long blended body, half-swept swing wings, paired engine boxes underneath, cruciform tail. No national markings: both sides call it in.
  const g = new Geo(), A = 0x4d5358, B = 0x60676c, E = 0x33383c;
  const S = (z: number, w: number, top: number, bot: number, ch = 0, blend = 0.55): V[] => half(z, [[0, top], [w * blend * 0.6, top - (top - ch) * 0.12], [w * blend, top - (top - ch) * 0.52], [w * 0.8, ch + (top - ch) * 0.14], [w, ch], [w * 0.8, ch + (bot - ch) * 0.3], [w * blend * 0.9, bot + (ch - bot) * 0.12], [0, bot]]);
  loft(g, [S(22, 0.05, -0.38, -0.48, -0.43, 0.9), S(21, 0.55, 0.12, -0.92, -0.42, 0.9), S(19, 1.05, 0.78, -1.32, -0.35, 0.88), S(17.2, 1.3, 1.5, -1.5, -0.28, 0.88), S(15, 1.45, 1.78, -1.6, -0.2, 0.86), S(11.5, 1.75, 1.72, -1.6, 0, 0.78), S(7, 3.0, 1.66, -1.55, 0.2, 0.58), S(2.5, 4.9, 1.66, -1.5, 0.3, 0.44), S(-3, 5.4, 1.62, -1.45, 0.3, 0.42), S(-8, 4.6, 1.5, -1.3, 0.35, 0.42), S(-12, 2.6, 1.4, -1.0, 0.4, 0.58), S(-17, 1.15, 1.25, -0.3, 0.5, 0.85), S(-20.5, 0.55, 1.05, 0.25, 0.65, 0.9), S(-22, 0.12, 0.85, 0.6, 0.72, 0.9)],
    { cap0: true, cap1: true, crease: 0.72, skin: (i, _j, c) => [MAT.FLAT, i < 1 ? E : c[1] < -0.35 ? B : A] });
  const body = new Geo().add(g), front = new Stencil(body, g, 'z', 1, 0.04), top = new Stencil(body, g, 'y', 1, 0.035), under = new Stencil(body, g, 'y', -1, 0.035);
  g.mirror(() => {
    g.mat(MAT.GLASS, PANE); front.quad([0.06, 0.92], [0.62, 0.88], [0.56, 1.36], [0.06, 1.42], 2, 2); const side = new Stencil(body, g, 'x', 1, 0.04);
    side.quad([17.0, 0.85], [18.1, 0.75], [17.6, 1.12], [16.9, 1.24], 2, 1).quad([15.6, 0.95], [16.7, 0.88], [16.6, 1.22], [15.7, 1.28], 2, 1);
    g.mat(MAT.FLAT, E); side.line([14.2, -0.9], [14.2, 1.3], 0.07, 3);
    top.line([4.4, 1.6], [2.0, -7.6], 0.08, 5);
    for (const [a, b] of [[10.5, 6], [4.8, 0.6], [-4.4, -8.8]] as P2[]) under.line([0.95, a], [0.95, b], 0.08, 3).line([0, a], [0.95, a], 0.08, 2).line([0, b], [0.95, b], 0.08, 2);
    // nose vanes
    wing(g, [{ p: [1.1, -0.45, 18.4], c: 1.5, t: 0.14 }, { p: [2.35, -0.8, 17.2], c: 0.7, t: 0.05 }], () => [MAT.FLAT, E]);
    // swing wing at 35 degrees: pivot fairing then a long narrow panel
    wing(g, [{ p: [3.4, 0.42, 4.4], c: 7.0, t: 0.85 }, { p: [6.0, 0.4, 1.6], c: 5.0, t: 0.62 }, { p: [18.2, 0.25, -7.2], c: 2.3, t: 0.22 }, { p: [18.9, 0.24, -8.4], c: 1.1, t: 0.1 }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? E : j > 3 ? B : A]);
    // engine boxes: two square intakes and two round nozzles a side
    const bx = (z: number, x0: number, x1: number, y0: number, y1: number, rake = 0): V[] => [[x0, y1, z + rake], [x1 - 0.2, y1, z + rake], [x1, y1 - 0.3, z + rake * 0.8], [x1, y0 + 0.35, z], [x1 - 0.35, y0, z], [x0 + 0.35, y0, z], [x0, y0 + 0.35, z], [x0, y1 - 0.3, z + rake * 0.8]];
    loft(g, [bx(-3.2, 1.75, 4.45, -1.95, -0.5), bx(-1.6, 1.68, 4.52, -2.15, -0.4, 0.8), bx(-1.6, 1.58, 4.62, -2.25, -0.3, 0.8), bx(-5, 1.5, 4.75, -2.4, 0), bx(-9.6, 1.55, 4.65, -2.2, 0.35), bx(-12.4, 1.72, 4.35, -1.8, 0.1)], { cap0: true, cap1: true, crease: 0.9, skin: (i, _j, c) => i === 0 ? [MAT.FLAT, 0x121416] : i === 1 ? [MAT.FLAT, E] : [MAT.FLAT, c[1] < -1.2 ? B : A] });
    g.mat(MAT.FLAT, A).box(3.1, -1.25, -2.4, 0.16, 1.7, 2.2);
    for (const x of [2.4, 3.72]) nozzle(g, x, -0.85, -12.35, 0.64, 1.7, 12);
    wing(g, [{ p: [0.3, 3.1, -14.4], c: 5.4, t: 0.5 }, { p: [6.9, 3.1, -18.9], c: 1.9, t: 0.14 }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? E : j > 3 ? B : A]);
  });
  top.line([0, 14.6], [0, 9], 0.06, 3); g.mat(MAT.FLAT, 0x9aa0a3); top.line([-0.55, 12.6], [0.55, 12.6], 0.09, 3).line([-0.55, 11.4], [0.55, 11.4], 0.09, 3).line([-0.5, 12.6], [-0.5, 11.4], 0.09).line([0.5, 12.6], [0.5, 11.4], 0.09); // refuelling box
  const f = new Geo(), N: V = [1, 0, 0]; wing(f, [{ p: [0, 1.0, -10.2], c: 9.6, t: 0.7, n: N }, { p: [0, 2.6, -13.0], c: 7.2, t: 0.62, n: N }, { p: [0, 7.7, -18.2], c: 3.1, t: 0.2, n: N }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? E : A]); g.add(f);
  g.mirror(() => { const s = new Stencil(f, g, 'x', 1, 0.03); g.mat(MAT.FLAT, E); s.line([-18.7, 3.6], [-20.4, 7.4], 0.08, 2); g.color(0x9aa0a3); s.quad([-17.4, 5.0], [-18.7, 5.0], [-18.7, 5.4], [-17.4, 5.4]); });
  g.mat(MAT.FLAT, A).sphere(0, 3.1, -17, 0.42, 0.4, 3.1, 8, 6).mat(MAT.FLAT, E).cyl(0, -0.43, 22.3, 0.04, 0.015, 0.9, 'z', 5);
  navLights(g, 18.85, 0.24, -8.9, 0.2, [0, 0.75, -22.1]);
  return { parts: [{ name: 'hull', geo: g }], exhaust: [3.06, -0.85, -14.2] };
}

/** The Pact's Shrike: a big unmanned hunter in the Predator line. 14 m long, 24 m span, long thin cranked wings, inverted V-tail, twin sensor turret and four rail darts. The turret is a part of its own and looks where the drone is looking. */
function shrike(): Model {
  const g = new Geo(), A = 0x4b5257, B = 0x5e666b, E = 0x2c3135, O = 0xe0672a, ARC = 0x9fd4ff;
  loft(g, ([[7.1, 0.1, 0.05, 0.05], [6.8, 0.42, 0.42, 0.24], [5.9, 0.72, 0.86, 0.4], [4.6, 0.8, 0.98, 0.5], [3, 0.72, 0.72, 0.54], [0.8, 0.7, 0.6, 0.54], [-2.4, 0.64, 0.58, 0.48], [-4.8, 0.46, 0.46, 0.34], [-6.3, 0.34, 0.32, 0.26]] as [number, number, number, number][]).map(([z, rx, up, dn]) => oval(z, 0, rx, up, dn, 16, 1.5)), { cap0: true, cap1: true, crease: 0.93, skin: (_i, _j, c) => [MAT.FLAT, c[1] > 0.12 ? A : B] });
  nozzle(g, 0, 0, -6.1, 0.32, 0.45, 12);
  // engine intake standing on the spine, black inside
  loft(g, [oval(-4.9, 0.36, 0.12, 0.1, 0.1, 10), oval(-3.2, 0.56, 0.4, 0.3, 0.24, 10), oval(-0.7, 0.74, 0.5, 0.36, 0.3, 10), oval(0.5, 0.78, 0.46, 0.3, 0.24, 10)], { cap0: true, skin: () => [MAT.FLAT, A] });
  g.mat(MAT.FLAT, 0x0c0d0e).box(0, 0.8, 0.42, 0.72, 0.4, 0.14, { bevel: 0.05 }); g.mat(MAT.FLAT, E).box(0, 1.1, 0.35, 0.98, 0.06, 0.5, { taper: [0.9, 0.7] });
  g.mirror(() => {
    // wing: broad at the root, cranked down then up, thin as a blade at the tip
    wing(g, [{ p: [0.3, 0.02, 2.1], c: 2.9, t: 0.36 }, { p: [1.6, -0.06, 1.1], c: 1.75, t: 0.26 }, { p: [6.4, 0.24, 0.1], c: 1.1, t: 0.14 }, { p: [11.4, 0.72, -1.1], c: 0.55, t: 0.06 }, { p: [11.9, 1.5, -1.6], c: 0.3, t: 0.03 }], (i, j) => [MAT.FLAT, i === 2 && j > 0 && j < 7 ? A : j === 0 || j === 7 ? E : A]);
    g.mat(MAT.FLAT, O).box(8.6, 0.5, -0.86, 0.5, 0.02, 0.62, { rz: 0.1 });
    wing(g, [{ p: [0.2, -0.02, -4], c: 1.6, t: 0.16, n: [0.6, 0.8, 0] }, { p: [2.3, -1.5, -5.4], c: 0.8, t: 0.05, n: [0.6, 0.8, 0] }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? E : A]);
    // rail darts, two a side, on slim racks
    for (const [x, y] of [[2.6, -0.02], [4.1, 0.08]]) { g.mat(MAT.FLAT, E).box(x, y - 0.18, 0.2, 0.08, 0.26, 0.9).box(x, y - 0.36, 0.25, 0.2, 0.1, 1.7); g.mat(MAT.METAL, 0x8b949a).cyl(x, y - 0.47, 0.35, 0.075, 0.075, 1.9, 'z', 8).cyl(x, y - 0.47, 1.6, 0.075, 0.005, 0.6, 'z', 8); g.mat(MAT.LIGHT, ARC).box(x + 0.11, y - 0.36, 0.25, 0.02, 0.03, 1.2); g.mat(MAT.FLAT, E); for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Math.PI / 2; g.box(x + Math.cos(a) * 0.13, y - 0.47 + Math.sin(a) * 0.13, -0.5, 0.16, 0.02, 0.3, { rz: a }); } }
    g.mat(MAT.FLAT, E).box(0.79, 0.1, 4.4, 0.03, 0.05, 2.2).box(0.68, -0.1, -1.4, 0.03, 0.05, 2.6); g.mat(MAT.FLAT, O).box(0.6, 0.36, -3.2, 0.04, 0.22, 0.5, { shear: [0, 0.3] });
  });
  // aerials, satellite blister seam, nose probe
  g.mat(MAT.FLAT, E).box(0, 0.98, 3.1, 0.03, 0.42, 0.3, { taper: [1, 0.4] }).box(0, -0.66, -1.8, 0.03, 0.36, 0.3, { taper: [1, 0.6] }).cyl(0, 0, 7.4, 0.025, 0.012, 0.9, 'z', 4);
  navLights(g, 11.8, 1.45, -1.6, 0.07); g.mat(MAT.FLAT, E).cyl(0, -0.52, 5, 0.42, 0.46, 0.2, 'y', 14);
  const e = new Geo(); e.mat(MAT.FLAT, 0x22272a).sphere(0, 0, 0, 0.46, 0.46, 0.46, 14, 10); e.mat(MAT.FLAT, E).cyl(0.47, 0, 0, 0.16, 0.16, 0.1, 'x', 10).cyl(-0.47, 0, 0, 0.16, 0.16, 0.1, 'x', 10);
  e.mat(MAT.METAL, 0x6c757b).cyl(0.13, 0.08, 0.4, 0.2, 0.2, 0.14, 'z', 14).cyl(-0.2, -0.1, 0.4, 0.12, 0.12, 0.14, 'z', 12); e.mat(MAT.LIGHT, 0xff4a2a).cyl(0.13, 0.08, 0.475, 0.13, 0.13, 0.02, 'z', 14); e.mat(MAT.LIGHT, ARC).cyl(-0.2, -0.1, 0.475, 0.07, 0.07, 0.02, 'z', 10);
  return { parts: [{ name: 'hull', geo: g }, { name: 'eye', geo: e, pivot: [0, -0.86, 5], parent: 'hull' }], exhaust: [0, 0, -6.6] };
}
function drone(): Model {
  // 11 m long, 20 m span: bulbous nose, glider wings, V-tail, dorsal intake. Jet powered, so there is no propeller to look frozen in a follow cam.
  const g = new Geo(), A = 0xa3a9ac, B = 0xb9bec0, E = 0x6a7175;
  loft(g, ([[5.5, 0.06, 0.05, 0.05], [5.25, 0.38, 0.4, 0.3], [4.6, 0.62, 0.74, 0.46], [3.6, 0.66, 0.82, 0.52], [2.4, 0.58, 0.58, 0.52], [0.8, 0.54, 0.48, 0.5], [-2, 0.5, 0.48, 0.44], [-4.2, 0.36, 0.4, 0.3], [-5.2, 0.27, 0.27, 0.24]] as [number, number, number, number][]).map(([z, w, u, d]) => oval(z, 0, w, u, d, 16, 2.2)), { cap0: true, crease: 0.6, skin: (_i, _j, c) => [MAT.FLAT, c[1] < -0.12 ? B : A] });
  const body = new Geo().add(g);
  nozzle(g, 0, 0, -5.1, 0.27, 0.35, 10);
  loft(g, [oval(-0.9, 0.62, 0.24, 0.16, 0.12, 10), oval(0.35, 0.66, 0.32, 0.22, 0.16, 10), oval(0.35, 0.66, 0.37, 0.27, 0.22, 10), oval(-0.8, 0.6, 0.42, 0.32, 0.3, 10), oval(-3, 0.38, 0.32, 0.22, 0.2, 10), oval(-4.4, 0.24, 0.1, 0.06, 0.1, 10)], { cap0: true, cap1: true, crease: 0.7, skin: i => i === 0 ? [MAT.FLAT, 0x17191b] : i === 1 ? [MAT.FLAT, E] : [MAT.FLAT, A] });
  const w = new Geo(); w.mirror(() => wing(w, [{ p: [0, -0.12, 1.35], c: 1.7, t: 0.28 }, { p: [0.9, -0.1, 1.1], c: 1.3, t: 0.22 }, { p: [9.5, 0.3, 0.25], c: 0.62, t: 0.09 }, { p: [10.0, 0.52, -0.05], c: 0.36, t: 0.04 }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? 0x3b4145 : j > 3 ? B : A])); g.add(w);
  const wt = new Stencil(w, g, 'y', 1, 0.012);
  g.mirror(() => {
    g.mat(MAT.FLAT, E); wt.line([1.2, 0.12], [9.2, -0.18], 0.035, 3).line([5, 0.2], [5, -0.18], 0.03);
    g.mat(MAT.FLAT, 0xe0b23a); wt.quad([7.6, 0.36], [7.9, 0.34], [7.9, -0.24], [7.6, -0.24], 1, 8);          // high-visibility band
    wing(g, [{ p: [0.2, 0.12, -3.3], c: 1.35, t: 0.14, n: [-0.64, 0.77, 0] }, { p: [2.0, 1.62, -4.25], c: 0.75, t: 0.05, n: [-0.64, 0.77, 0] }], (_i, j) => [MAT.FLAT, j === 0 || j === 7 ? 0x3b4145 : A]);
    const s = new Stencil(body, g, 'x', 1, 0.012); g.mat(MAT.FLAT, E); s.line([2.7, -0.3], [2.7, 0.45], 0.03, 3).line([-1.6, -0.3], [-1.6, 0.3], 0.03, 2);
    // two small stores
    g.mat(MAT.FLAT, E).box(2.6, -0.16, 0.45, 0.06, 0.24, 0.7).mat(MAT.FLAT, 0x5d6350).cyl(2.6, -0.34, 0.45, 0.085, 0.085, 1.5, 'z', 8).mat(MAT.GLASS, PANE).sphere(2.6, -0.34, 1.2, 0.085, 0.085, 0.1, 8, 4);
  });
  // sensor ball under the chin
  g.mat(MAT.FLAT, E).cyl(0, -0.52, 4.0, 0.24, 0.26, 0.2, 'y', 12).mat(MAT.FLAT, 0x3d4347).sphere(0, -0.74, 4.0, 0.27, 0.27, 0.27, 12, 8).mat(MAT.GLASS, 0x1a2a44).cyl(0, -0.76, 4.24, 0.13, 0.11, 0.08, 'z', 10).cyl(0.15, -0.68, 4.2, 0.05, 0.05, 0.07, 'z', 6);
  g.mat(MAT.FLAT, E).box(0, 0.7, 2.4, 0.03, 0.34, 0.22, { taper: [1, 0.5] }).cyl(0, -0.02, 5.75, 0.02, 0.012, 0.6, 'z', 4);
  navLights(g, 9.9, 0.45, -0.1, 0.07); g.mat(MAT.LIGHT, 0xffffff).sphere(0, -0.5, -1, 0.06, 0.06, 0.06, 6, 4);
  return { parts: [{ name: 'hull', geo: g }], exhaust: [0, 0, -5.5] };
}

/** Round parachute. D = diameter of the inflated mouth, L = height of the skirt above the riser confluence at the origin. */
function parachute(D: number, L: number, gores: number, outA: number, outB: number, line: number, skirt: number, lineW: number): Model {
  const g = new Geo(), R = D / 2, SUB = 2, N = gores * SUB, H = D * 0.36;
  // profile from vent to skirt: radius and height as fractions; the mouth tucks in a touch below the widest point
  const prof: P2[] = [[0.07, 0.985], [0.3, 0.955], [0.55, 0.84], [0.77, 0.65], [0.93, 0.41], [1, 0.19], [0.975, 0]], K = prof.length;
  const at = (k: number, j: number): V => {
    const [r, h] = prof[k], a = (j / N) * Math.PI * 2, mid = j % SUB !== 0, f = k / (K - 1);
    // cloth balloons between the seams and the free edge arches up between the lines
    const rr = R * r * (mid ? Math.cos(Math.PI / gores) * (1 + 0.075 * Math.sqrt(f)) : 1);
    return [Math.sin(a) * rr, L + H * h + (mid ? H * 0.03 * f + (k === K - 1 ? D * 0.022 : 0) : 0), Math.cos(a) * rr];
  };
  // smooth down the gore, creased along the seams, so every panel catches the light on its own
  const nAt = (k: number, j: number, gore: number): V => {
    const mid = gore * SUB + 1, side = j - mid, a = (j / N) * Math.PI * 2, k0 = Math.max(0, k - 1), k1 = Math.min(K - 1, k + 1);
    const p = prof[k0], q = prof[k1], nr = (p[1] - q[1]) * H, ny = (q[0] - p[0]) * R, puff = a + side * 0.3 * Math.min(1, k / 2), l = Math.hypot(nr, ny);
    return [Math.sin(puff) * nr / l, ny / l, Math.cos(puff) * nr / l];
  };
  const neg = (v: V): V => [-v[0], -v[1], -v[2]];
  const lift = (hex: number, m: number) => { const c = (s: number) => Math.min(255, Math.round(((hex >> s) & 255) * m)); return (c(16) << 16) | (c(8) << 8) | c(0); };
  for (let i = 0; i < gores; i++) for (let s = 0; s < SUB; s++) for (let k = 0; k < K - 1; k++) {
    const j = i * SUB + s, a = at(k, j), b = at(k, j + 1), c = at(k + 1, j + 1), d = at(k + 1, j), na = nAt(k, j, i), nb = nAt(k, j + 1, i), nc = nAt(k + 1, j + 1, i), nd = nAt(k + 1, j, i);
    const hem = k === K - 2, base = k === 0 ? skirt : i % 2 ? outA : outB;
    g.mat(MAT.FABRIC, hem ? lift(base, 0.86) : base);
    g.tri(a, d, c, na, nd, nc).tri(a, c, b, na, nc, nb);
    g.color(lift(base, 1.14));                        // sun coming through the cloth
    g.tri(a, c, d, neg(na), neg(nc), neg(nd)).tri(a, b, c, neg(na), neg(nb), neg(nc));
  }
  // each line is two crossed slivers, both sides, running to the confluence; radial tapes cross the vent
  g.mat(MAT.FABRIC, line);
  const both = (a: V, b: V, c: V) => g.tri(a, b, c).tri(a, c, b);
  for (let i = 0; i < gores; i++) {
    const p = at(K - 1, i * SUB), a = (i / gores) * Math.PI * 2, tx = Math.cos(a) * lineW, tz = -Math.sin(a) * lineW, ox = Math.sin(a) * lineW, oz = Math.cos(a) * lineW, o: V = [ox * 0.6, 0.12, oz * 0.6];
    both(o, [p[0] - tx, p[1], p[2] - tz], [p[0] + tx, p[1], p[2] + tz]); both(o, [p[0] - ox, p[1], p[2] - oz], [p[0] + ox, p[1], p[2] + oz]);
    if (i < gores / 2 && i % 3 === 0) { const v = at(0, i * SUB), u = at(0, (i + gores / 2) * SUB); both([v[0] - tx, v[1], v[2] - tz], [v[0] + tx, v[1], v[2] + tz], u); }
  }
  g.mat(MAT.METAL, 0x6b6e70).cyl(0, 0.08, 0, D * 0.009, D * 0.014, 0.2, 'y', 8);
  return { parts: [{ name: 'hull', geo: g }] };
}

function pallet(r: () => number): Model {
  const g = new Geo(), W = 4, L = 8;
  // aluminium platform: skids, frames, deck planks and side rails
  g.mat(MAT.METAL, 0x6f7376); for (const x of [-1.45, -0.5, 0.5, 1.45]) g.box(x, 0.05, 0, 0.24, 0.1, L - 0.3, { bevel: 0.03 });
  for (let i = 0; i < 8; i++) g.color(i % 2 ? 0x878b8d : 0x7b7f82).box(0, 0.16, -L / 2 + 0.5 + i, W - 0.2, 0.12, 0.97);
  g.mirror(() => {
    g.mat(MAT.METAL, 0x9a9d9e).box(W / 2 - 0.09, 0.2, 0, 0.18, 0.24, L, { bevel: 0.03 });
    for (let i = 0; i < 9; i++) g.mat(MAT.FLAT, 0x26282a).box(W / 2 + 0.005, 0.2, -3.6 + i * 0.9, 0.02, 0.1, 0.34);   // locking slots
    for (let i = 0; i < 6; i++) g.mat(MAT.METAL, 0x54575a).box(W / 2 - 0.12, 0.36, -3.2 + i * 1.28, 0.05, 0.12, 0.16, { bevel: 0.02 });
  });
  g.mat(MAT.FLAT, 0xc9a227).box(0, 0.24, L / 2 - 0.06, W - 0.5, 0.1, 0.1).box(0, 0.24, -L / 2 + 0.06, W - 0.5, 0.1, 0.1);
  // paper honeycomb: two rows of crush stacks with open cells on the sides, plywood on top
  const y0 = 0.22, hh = PALLET_DECK - 0.03 - y0, hexes = (x: number, z: number, face: 'x' | 'z', s: number, len: number) => {
    const step = 0.13, rows = 2;
    g.mat(MAT.FLAT, 0x5b4426);
    for (let k = 0; k < rows; k++) for (let i = 0; i < Math.floor(len / step) - 1; i++) {
      const u = -len / 2 + step * (i + 0.75 + (k % 2) * 0.5), v = y0 + hh * (0.28 + 0.44 * k), rr = 0.05;
      const p = (q: number): V => { const a = (q / 6) * Math.PI * 2, du = Math.cos(a) * rr * (face === 'x' ? -s : s), dv = Math.sin(a) * rr; return face === 'x' ? [x + s * 0.008, v + dv, z + u + du] : [x + u + du, v + dv, z + s * 0.008]; };
      g.tri(p(0), p(1), p(2)).tri(p(0), p(2), p(3)).tri(p(0), p(3), p(4)).tri(p(0), p(4), p(5));
    }
  };
  for (const x of [-0.98, 0.98]) for (let i = 0; i < 4; i++) {
    const z = -2.85 + i * 1.9, w = 1.42, d = 1.3 + r() * 0.12;
    g.mat(MAT.FLAT, r() < 0.5 ? 0xb08a55 : 0xa5804d).box(x, y0 + hh / 2, z, w, hh, d);
    g.mat(MAT.TIMBER, 0xc2a16b).box(x, PALLET_DECK - 0.015, z, w + 0.06, 0.03, d + 0.06);
    hexes(x + Math.sign(x) * w / 2, z, 'x', Math.sign(x), d); if (i === 0) hexes(x, z - d / 2, 'z', -1, w); if (i === 3) hexes(x, z + d / 2, 'z', 1, w);
  }
  // webbing: cross straps over every stack to rail rings, and a crossed pair down the middle
  for (let i = 0; i < 4; i++) { const z = -2.85 + i * 1.9; for (const o of [-0.34, 0.34]) {
    g.mat(MAT.FABRIC, 0x4c5236).box(0, PALLET_DECK + 0.006, z + o, 3.46, 0.012, 0.09);
    g.mirror(() => { g.mat(MAT.FABRIC, 0x4c5236).push(1.8, (PALLET_DECK + 0.33) / 2, z + o, 0, 0, -0.9).box(0, 0, 0, 0.25, 0.014, 0.09).pop(); g.mat(MAT.METAL, 0x8d9091).box(1.42, PALLET_DECK + 0.025, z + o, 0.16, 0.04, 0.13); });
  } }
  g.mat(MAT.FABRIC, 0xa8322c).push(0, 0.245, 0, 0, 0.09, 0).box(0, 0, 0, 0.08, 0.02, 7.4).pop().push(0, 0.262, 0, 0, -0.09, 0).box(0, 0, 0, 0.08, 0.02, 7.4).pop();
  // extraction coupling at the tail, chute bag tray up front
  g.mat(MAT.METAL, 0x4a4d50).box(0, 0.34, -3.82, 0.62, 0.24, 0.3, { bevel: 0.04 }).cyl(0, 0.34, -4.02, 0.07, 0.07, 0.24, 'z', 8);
  g.mat(MAT.FABRIC, 0x5a6042).box(0, 0.35, 3.75, 1.1, 0.24, 0.36, { bevel: 0.07 }).mat(MAT.FABRIC, 0x3a3f2a).box(-0.3, 0.35, 3.75, 0.07, 0.26, 0.38).box(0.3, 0.35, 3.75, 0.07, 0.26, 0.38);
  return { parts: [{ name: 'hull', geo: g }] };
}

function crate(r: () => number): Model {
  const g = new Geo(), W = 1.7, D = 1.7, y0 = 0.36, y1 = 1.72;
  // skid board, crush layer
  g.mat(MAT.TIMBER, 0x9c7c4e); for (const x of [-0.68, 0, 0.68]) g.box(x, 0.06, 0, 0.16, 0.12, 1.9);
  g.color(0xb08f5c).box(0, 0.15, 0, 1.96, 0.06, 1.96); g.mat(MAT.FLAT, 0xa5804d).box(0, 0.27, 0, 1.8, 0.18, 1.8); g.mat(MAT.FLAT, 0x6e532f); for (const y of [0.225, 0.27, 0.315]) g.box(0, y, 0, 1.812, 0.012, 1.812);
  // boarded crate with corner posts and rails
  for (let i = 0; i < 5; i++) { const h = (y1 - y0) / 5, k = r(); g.mat(MAT.TIMBER, k < 0.33 ? 0x7d7a50 : k < 0.66 ? 0x737048 : 0x868257).box(0, y0 + h * (i + 0.5), 0, W, h - 0.025, D); }
  g.mat(MAT.TIMBER, 0x4d4b33).box(0, (y0 + y1) / 2, 0, W - 0.05, y1 - y0 - 0.02, D - 0.05);
  g.mat(MAT.TIMBER, 0x67653f); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (W / 2 - 0.05), (y0 + y1) / 2, z * (D / 2 - 0.05), 0.16, y1 - y0, 0.16);
  for (const y of [y0 + 0.07, y1 - 0.05]) g.box(0, y, 0, W + 0.05, 0.13, D + 0.05);
  // load lashed on top: ammunition tins, jerrycans, a rolled stretcher
  g.mat(MAT.FLAT, 0x55593a).box(-0.42, y1 + 0.17, 0.32, 0.62, 0.3, 0.7, { bevel: 0.03 }).color(0x616544).box(-0.42, y1 + 0.17, -0.42, 0.62, 0.3, 0.62, { bevel: 0.03 }).color(0xd8c24a).box(-0.42, y1 + 0.18, 0.674, 0.4, 0.07, 0.01);
  for (const z of [-0.5, -0.24, 0.02]) g.mat(MAT.FLAT, z === -0.24 ? 0x2f5f8a : 0x676a45).box(0.34, y1 + 0.24, z, 0.36, 0.46, 0.18, { bevel: 0.04 }).box(0.34, y1 + 0.5, z, 0.22, 0.05, 0.05);
  g.mat(MAT.FABRIC, 0x8a8456).cyl(0.36, y1 + 0.13, 0.46, 0.13, 0.13, 0.85, 'x', 10);
  // Australian first aid sign, white cross on green
  const sign = () => g.mat(MAT.FLAT, 0x1f7a45).box(0, 1.08, D / 2 + 0.045, 0.72, 0.72, 0.02).color(0xf0f0ea).box(0, 1.08, D / 2 + 0.06, 0.5, 0.16, 0.016).box(0, 1.08, D / 2 + 0.06, 0.16, 0.5, 0.016);
  // cargo net: diamond mesh on every side, square mesh over the top
  const net = (w: number, lo: number, hi: number, z: number) => {
    const s = 0.34, h = hi - lo; g.mat(MAT.FABRIC, 0x2f3322);
    for (let k = -6; k < 6; k++) for (const dir of [1, -1]) {
      // u = u0 + dir * (v - lo), clipped to the panel
      const u0 = k * s + (dir > 0 ? 0 : s / 2 + 0.17), va = Math.max(0, dir > 0 ? -w / 2 - u0 : u0 - w / 2), vb = Math.min(h, dir > 0 ? w / 2 - u0 : u0 + w / 2); if (vb - va < 0.05) continue;
      const a: P2 = [u0 + dir * va, lo + va], b: P2 = [u0 + dir * vb, lo + vb], t = 0.022;
      g.quad([a[0] - t, a[1] + (dir > 0 ? t : -t), z], [a[0] + t, a[1] + (dir > 0 ? -t : t), z], [b[0] + t, b[1] + (dir > 0 ? -t : t), z], [b[0] - t, b[1] + (dir > 0 ? t : -t), z]);
    }
    g.box(0, lo, z, w, 0.05, 0.02).box(0, hi, z, w, 0.05, 0.02);
  };
  for (let q = 0; q < 4; q++) { g.push(0, 0, 0, 0, (q * Math.PI) / 2, 0); net(W + 0.08, y0 + 0.02, y1 + 0.02, D / 2 + 0.035); if (q % 2 === 0) sign(); g.pop(); }
  // four suspension webs from the skid up over the corners to one shackle
  g.mat(MAT.FABRIC, 0x59603f);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const web = (a: V, b: V, w = 0.05) => { const d = sub(b, a), l = Math.hypot(...d), yaw = Math.atan2(d[0], d[2]), pit = -Math.asin(d[1] / l), m = mean([a, b]); g.push(m[0], m[1], m[2], pit, yaw, 0).box(0, 0, 0, w, w * 0.5, l).pop(); };
    web([x * 0.92, 0.18, z * 0.92], [x * 0.9, y1 + 0.02, z * 0.9], 0.07); web([x * 0.9, y1, z * 0.9], [0, 2.75, 0], 0.07);
  }
  g.mat(MAT.METAL, 0x85888a).cyl(0, 2.8, 0, 0.09, 0.07, 0.16, 'y', 8);
  return { parts: [{ name: 'hull', geo: g }] };
}

/** Body of revolution along Z from [z, r] pairs, nose last or first. skin is chosen per band. */
const turned = (g: Geo, pr: P2[], seg: number, skin: (i: number) => [number, number], crease = 0.75) => loft(g, pr.map(([z, q]) => oval(z, 0, q, q, q, seg)), { cap0: true, cap1: true, crease, skin: i => skin(i) });
const fins = (g: Geo, n: number, a0: number, st: { r: number; z: number; c: number; t: number }[], mat: number, col: number) => { for (let i = 0; i < n; i++) { g.push(0, 0, 0, 0, 0, a0 + (i / n) * Math.PI * 2); wing(g, st.map(s => ({ p: [0, s.r, s.z] as V, c: s.c, t: s.t, n: [1, 0, 0] as V })), () => [mat, col]); g.pop(); } };

function bomb(): Model {
  // 2000 lb class with a guidance tail kit, 3.8 m
  const g = new Geo();
  turned(g, [[1.9, 0.03], [1.78, 0.07], [1.76, 0.1], [1.4, 0.18], [1.33, 0.19], [0.95, 0.225], [0.2, 0.232], [-0.6, 0.215], [-0.98, 0.18], [-1.0, 0.2], [-1.86, 0.15], [-1.9, 0.09]], 16, i => i < 2 ? [MAT.METAL, 0x8b8d88] : i === 4 ? [MAT.FLAT, 0xd9b52c] : i < 9 ? [MAT.FLAT, 0x5c6146] : [MAT.FLAT, 0x8a8f90]);
  fins(g, 4, Math.PI / 4, [{ r: 0.12, z: -1.15, c: 0.62, t: 0.03 }, { r: 0.42, z: -1.42, c: 0.4, t: 0.012 }], MAT.FLAT, 0x7a7f80);
  g.mat(MAT.FLAT, 0x7a7f80); for (const x of [-1, 1]) for (const y of [-0.09, 0.09]) g.box(x * 0.235, y, 0.15, 0.09, 0.014, 1.1, { taper: [1, 0.94] });   // body strakes
  g.mat(MAT.METAL, 0x4a4d4a).box(0, 0.25, 0.38, 0.03, 0.07, 0.09).box(0, 0.25, -0.38, 0.03, 0.07, 0.09).mat(MAT.FLAT, 0x3d4040).box(0, -0.175, -1.4, 0.1, 0.06, 0.5, { bevel: 0.015 });
  return { parts: [{ name: 'hull', geo: g }] };
}
function rocket(): Model {
  // GMLRS: 3.96 m, 227 mm, four nose canards, tail fins sprung open
  const g = new Geo();
  turned(g, [[1.98, 0.01], [1.85, 0.045], [1.6, 0.082], [1.3, 0.1135], [1.22, 0.1135], [0.55, 0.1135], [0.47, 0.1135], [-1.55, 0.1135], [-1.63, 0.1135], [-1.94, 0.105], [-1.98, 0.085], [-1.98, 0.07], [-1.8, 0.05]], 14, i => i < 1 ? [MAT.METAL, 0x5a5d5c] : i < 3 ? [MAT.FLAT, 0x74795c] : i === 3 ? [MAT.FLAT, 0xd9b52c] : i === 5 ? [MAT.FLAT, 0x9a5a2a] : i >= 10 ? [MAT.FLAT, 0x191716] : i === 7 ? [MAT.METAL, 0x9c9f9b] : [MAT.FLAT, 0x74795c]);
  fins(g, 4, 0, [{ r: 0.06, z: 1.62, c: 0.13, t: 0.014 }, { r: 0.2, z: 1.56, c: 0.08, t: 0.006 }], MAT.METAL, 0x4c4f50);
  fins(g, 6, 0.2, [{ r: 0.1, z: -1.55, c: 0.36, t: 0.016 }, { r: 0.3, z: -1.72, c: 0.24, t: 0.006 }], MAT.METAL, 0x6b6e6e);
  g.mat(MAT.FLAT, 0x2b2d2b).box(0, 0.115, 0.2, 0.04, 0.014, 0.4);
  return { parts: [{ name: 'hull', geo: g }], exhaust: [0, 0, -2] };
}
function shell(): Model {
  // 155 mm high explosive, 0.87 m with fuze
  const g = new Geo();
  turned(g, [[0.44, 0.012], [0.42, 0.017], [0.355, 0.03], [0.35, 0.034], [0.28, 0.046], [0.16, 0.063], [0.13, 0.066], [0.02, 0.0745], [0, 0.0775], [-0.24, 0.0772], [-0.245, 0.0805], [-0.295, 0.0805], [-0.3, 0.077], [-0.34, 0.077], [-0.43, 0.066]], 18, i => i < 3 ? [MAT.METAL, 0xb9b4a4] : i === 5 ? [MAT.FLAT, 0xd9b52c] : i === 9 || i === 10 || i === 11 ? [MAT.METAL, 0xb87333] : [MAT.FLAT, 0x5b6045], 0.85);
  return { parts: [{ name: 'hull', geo: g }] };
}
function missile(): Model {
  // Anti-armour missile, 1.75 m, 178 mm: glass seeker, cruciform wings
  const g = new Geo();
  turned(g, [[0.875, 0.012], [0.86, 0.04], [0.82, 0.065], [0.75, 0.082], [0.73, 0.089], [0.42, 0.089], [0.38, 0.089], [0.06, 0.089], [0.02, 0.089], [-0.82, 0.089], [-0.875, 0.08], [-0.875, 0.06], [-0.76, 0.03]], 16, i => i < 3 ? [MAT.GLASS, 0x2a2018] : i === 3 ? [MAT.METAL, 0x8d908e] : i === 5 ? [MAT.FLAT, 0xd9b52c] : i === 7 ? [MAT.FLAT, 0x9a5a2a] : i >= 10 ? [MAT.FLAT, 0x171514] : [MAT.FLAT, 0x3f4438]);
  fins(g, 4, Math.PI / 4, [{ r: 0.08, z: 0.62, c: 0.14, t: 0.012 }, { r: 0.13, z: 0.56, c: 0.07, t: 0.005 }], MAT.FLAT, 0x33372e);
  fins(g, 4, Math.PI / 4, [{ r: 0.08, z: -0.36, c: 0.5, t: 0.014 }, { r: 0.18, z: -0.62, c: 0.25, t: 0.006 }], MAT.FLAT, 0x33372e);
  g.mat(MAT.FLAT, 0x23261f).box(0, 0.092, -0.2, 0.035, 0.014, 0.8).mat(MAT.METAL, 0x6b6e6b).box(0, 0.1, 0.3, 0.05, 0.022, 0.06).box(0, 0.1, -0.5, 0.05, 0.022, 0.06);
  return { parts: [{ name: 'hull', geo: g }], exhaust: [0, 0, -0.9] };
}

export const models: Record<string, (r: () => number) => Model> = {
  shrike, c17, transport_e: transportE, ghostbat: ghostBat, f35, a10, jet_e: jetE, bomber, drone,
  canopy: () => parachute(9, 9, 24, 0x9a9d7c, 0x8b8f6d, 0xd8d5c4, 0xc9c6ac, 0.026),
  canopy_troop: () => parachute(5, 5, 20, 0x7f8762, 0x727a56, 0xcfccba, 0xb9b89c, 0.016),
  pallet, crate, bomb, rocket, shell, missile,
};
