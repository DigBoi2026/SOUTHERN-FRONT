// ARH Tiger (ours) and Harrier (theirs).
// The Tiger is an old airframe kept flying: chalked paint, rust round the fasteners, soot down the boom. Wheels at y = 0.
// The Harrier is the Meridian Pact's interceptor: a thin arrowhead with its two tilting fans tucked behind the barbs and a long laser for a point. It is only seen flying, so its legs are shut away.
import { Geo, MAT, type Model } from '../render/kit';
import { airman, panel, stores, swashplate } from '../render/airframe';
export const budget = 8500;

export type V = [number, number, number];
export interface Ring { z: number; p: [number, number][] }
type R = () => number;

// ---------------------------------------------------------------- shared tools (the Little Bird file uses them too)
/** Skin a list of cross sections running from low z to high z. Rings are counter-clockwise seen from +Z. */
export function loft(g: Geo, rings: Ring[], smooth = false, caps = true): void {
  const n = rings[0].p.length;
  const at = (r: Ring, i: number): V => { const q = r.p[(i + n) % n]; return [q[0], q[1], r.z]; };
  const nrm = (j: number, i: number): V | undefined => {
    if (!smooth) return undefined;
    const r = rings[j], a = at(r, i - 1), b = at(r, i + 1), c = at(rings[Math.max(0, j - 1)], i), d = at(rings[Math.min(rings.length - 1, j + 1)], i);
    const t = [b[0] - a[0], b[1] - a[1]], u = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    const v: V = [t[1] * u[2], -t[0] * u[2], t[0] * u[1] - t[1] * u[0]], l = Math.hypot(...v) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
    const a = at(rings[j], i), b = at(rings[j], i + 1), c = at(rings[j + 1], i + 1), d = at(rings[j + 1], i);
    const na = nrm(j, i), nb = nrm(j, i + 1), nc = nrm(j + 1, i + 1), nd = nrm(j + 1, i);
    g.tri(a, b, c, na, nb, nc).tri(a, c, d, na, nc, nd);
  }
  if (!caps) return;
  const lo = rings[0], hi = rings[rings.length - 1];
  for (let i = 1; i < n - 1; i++) { g.tri(at(hi, 0), at(hi, i), at(hi, i + 1)); g.tri(at(lo, 0), at(lo, i + 1), at(lo, i)); }
}
/** Slab-sided section with chamfered corners: bottom and top heights, half widths at bottom and top. */
export const slab = (z: number, y0: number, y1: number, wb: number, wt: number, c = 0.12, cx = 0): Ring =>
  ({ z, p: [[cx + wb - c, y0], [cx + wb, y0 + c], [cx + wt, y1 - c], [cx + wt - c, y1], [cx - wt + c, y1], [cx - wt, y1 - c], [cx - wb, y0 + c], [cx - wb + c, y0]] });
/** Rounded section (superellipse). */
export const oval = (z: number, cx: number, cy: number, rx: number, ry: number, n = 12, e = 0.75): Ring => {
  const p: [number, number][] = [], f = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; p.push([cx + f(Math.cos(a)) * rx, cy + f(Math.sin(a)) * ry]); }
  return { z, p };
};
/** Lens-shaped aerofoil section. le and te are positions along the local chord axis, y the height, t the thickness. */
export const foil = (z: number, le: number, te: number, y: number, t: number): Ring => {
  const at = (k: number) => le + (te - le) * k, p: [number, number][] = [[le, y], [at(0.22), y + t / 2], [at(0.6), y + t * 0.38], [te, y + 0.006], [te, y - 0.006], [at(0.6), y - t * 0.28], [at(0.22), y - t / 2]];
  return { z, p: le > te ? p : p.reverse() };
};
/** Square bar between two points. */
export function bar(g: Geo, a: V, b: V, w: number, h = w): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(dy / L), Math.atan2(dx, dz)).box(0, 0, 0, w, h, L).pop();
}
/** Round tube between two points, ends open (they are always buried in something). */
export function rod(g: Geo, a: V, b: V, r: number, seg = 6): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(dy / L), Math.atan2(dx, dz)).cyl(0, 0, 0, r, r, L, 'z', seg, false).pop();
}
/** Flat disc facing +Z. */
export function disc(g: Geo, x: number, y: number, z: number, r: number, seg = 6): void {
  for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.28319, b = ((i + 1) / seg) * 6.28319; g.tri([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z]); }
}
/** Convex polygon, wound to face away from ctr. */
export function face(g: Geo, p: V[], ctr: V): void {
  const [a, b, c] = p;
  const n: V = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
  const m: V = [0, 0, 0]; for (const q of p) for (let i = 0; i < 3; i++) m[i] += q[i] / p.length;
  const q = n[0] * (m[0] - ctr[0]) + n[1] * (m[1] - ctr[1]) + n[2] * (m[2] - ctr[2]) < 0 ? [...p].reverse() : p;
  for (let i = 1; i < q.length - 1; i++) g.tri(q[0], q[i], q[i + 1]);
}
/** Solid between two polygons with the same number of corners. */
export function solid(g: Geo, a: V[], b: V[]): void {
  const c: V = [0, 0, 0]; for (const q of [...a, ...b]) for (let i = 0; i < 3; i++) c[i] += q[i] / (a.length * 2);
  face(g, a, c); face(g, b, c);
  for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; face(g, [a[i], a[j], b[j]], c); face(g, [a[i], b[j], b[i]], c); }
}
/** Ring turned round Y from a closed outline of [radius, y], running up the outside; paint(i, j) picks the surface of edge i, segment j. */
export function turned(g: Geo, pts: [number, number][], seg: number, paint: (i: number, j: number) => void, flat = false): void {
  for (let i = 0; i < pts.length; i++) {
    const [r0, y0] = pts[i], [r1, y1] = pts[(i + 1) % pts.length], l = Math.hypot(r1 - r0, y1 - y0), nr = (y1 - y0) / l, ny = -(r1 - r0) / l;
    for (let j = 0; j < seg; j++) {
      const a = ((j - 0.5) / seg) * Math.PI * 2, b = ((j + 0.5) / seg) * Math.PI * 2, P = (t: number, r: number, y: number): V => [Math.sin(t) * r, y, Math.cos(t) * r], na = flat ? undefined : P(a, nr, ny), nb = flat ? undefined : P(b, nr, ny);
      paint(i, j); g.tri(P(a, r0, y0), P(b, r0, y0), P(b, r1, y1), na, nb, nb).tri(P(a, r0, y0), P(b, r1, y1), P(a, r1, y1), na, nb, na);
    }
  }
}
/** The same part for the other side of the aircraft. */
export function flip(a: Geo): Geo {
  const g = new Geo();
  for (let i = 0; i < a.mats.length; i += 3) for (const k of [i, i + 2, i + 1]) {
    g.pos.push(-a.pos[k * 3], a.pos[k * 3 + 1], a.pos[k * 3 + 2]); g.nor.push(-a.nor[k * 3], a.nor[k * 3 + 1], a.nor[k * 3 + 2]); g.uvs.push(a.uvs[k * 2], a.uvs[k * 2 + 1]);
    g.col.push(a.col[k * 3], a.col[k * 3 + 1], a.col[k * 3 + 2]); g.mats.push(a.mats[k]);
  }
  return g;
}
/** Half width of a lofted hull at z and height y, for laying markings on the skin. */
export function skin(rings: Ring[], z: number, y: number): number {
  let j = 0; while (j < rings.length - 2 && rings[j + 1].z < z) j++;
  const a = rings[j], b = rings[j + 1], k = Math.max(0, Math.min(1, (z - a.z) / (b.z - a.z))), p = a.p.map((q, i) => [q[0] + (b.p[i][0] - q[0]) * k, q[1] + (b.p[i][1] - q[1]) * k]);
  let x = 0; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length]; if ((u[1] <= y) !== (v[1] <= y)) x = Math.max(x, u[0] + (v[0] - u[0]) * (y - u[1]) / (v[1] - u[1])); }
  return x;
}
/** Ragged patch on a flank: rust, primer, soot. s = +1 left side, -1 right side. */
export function blot(g: Geo, r: R, rings: Ring[], s: number, z: number, y: number, hz: number, hy: number, out = 0.012, n = 7): void {
  const p: V[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, k = 0.5 + r() * 0.5, Z = z + Math.cos(a) * hz * k; let Y = y + Math.sin(a) * hy * k; for (let t = 0; t < 8 && skin(rings, Z, Y) < skin(rings, z, y) * 0.6; t++) Y += (y - Y) * 0.4; p.push([s * (skin(rings, Z, Y) + out), Y, Z]); }
  const c: V = [s * (skin(rings, z, y) + out), y, z]; for (let i = 0; i < n; i++) face(g, [c, p[i], p[(i + 1) % n]], [0, y, z]);
}
export const RUST = 0x7a4122, RUST_LT = 0x96603a, SOOT = 0x2f2d27, CHALK = 0x8d8a6c;
/** Rust: a pale halo, a dark heart and a run of it down the skin. */
export function rust(g: Geo, r: R, rings: Ring[], s: number, z: number, y: number, k: number): void {
  g.mat(MAT.FLAT, RUST_LT); blot(g, r, rings, s, z, y, k, k * 0.62, 0.01); g.mat(MAT.FLAT, RUST); blot(g, r, rings, s, z + (r() - 0.5) * k * 0.5, y - k * 0.12 * r(), k * 0.66, k * 0.36, 0.016, 6);
  let d = k * (1.1 + r()); while (d > 0.02 && skin(rings, z, y - d) < skin(rings, z, y) * 0.75) d *= 0.8;   // never runs off the keel
  const w = k * 0.14, q = (Z: number, Y: number): V => [s * (skin(rings, Z, Y) + 0.013), Y, Z]; g.mat(MAT.FLAT, RUST_LT); face(g, [q(z - w, y), q(z + w, y), q(z + w * 0.4, y - d), q(z - w * 0.4, y - d)], [0, y, z]);
}
const SEG7 = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
/** Stencilled number facing +Z, centred on the origin, h high. */
export function digits(g: Geo, s: string, h: number): void {
  const w = h * 0.52, t = h * 0.17, q = (x: number, y: number, a: number, b: number) => { g.quad([x - a / 2, y - b / 2, 0], [x + a / 2, y - b / 2, 0], [x + a / 2, y + b / 2, 0], [x - a / 2, y + b / 2, 0]); };
  [...s].forEach((c, i) => {
    const x = (i - (s.length - 1) / 2) * w * 1.45, X = w / 2 - t / 2, Y = h / 2 - t / 2;
    for (const k of SEG7[+c]) { if (k === 'a') q(x, Y, w, t); else if (k === 'g') q(x, 0, w, t); else if (k === 'd') q(x, -Y, w, t); else q(x + (k === 'b' || k === 'c' ? X : -X), (k === 'b' || k === 'f' ? 1 : -1) * h / 4, t, h / 2 - t * 0.4); }
  });
}

// ================================================================ ARH TIGER
const GREEN = 0x757353, GREEN_HI = 0x838163, GREEN_LO = 0x5f5e45, DARK = 0x2a2b28, STEEL = 0x55564f, GLASS = 0x22343a, WHITE = 0xd8d5c4;
const MAST_Z = 0.5, HEAD_Y = 3.72;
const TUB: Ring[] = [
  slab(-3.3, 1.58, 2.22, 0.27, 0.22, 0.1), slab(-2.3, 1.22, 2.4, 0.44, 0.38), slab(-1.0, 0.92, 2.5, 0.56, 0.5), slab(0.7, 0.84, 2.5, 0.59, 0.54), slab(2.4, 0.84, 2.32, 0.57, 0.54),
  slab(3.6, 0.88, 2.1, 0.53, 0.49), slab(4.7, 0.98, 1.86, 0.43, 0.39), slab(5.45, 1.13, 1.68, 0.3, 0.26, 0.1), slab(6.0, 1.27, 1.52, 0.14, 0.12, 0.05),
];
const BOOM: Ring[] = [slab(-7.9, 1.96, 2.32, 0.1, 0.09, 0.04), slab(-6.4, 1.84, 2.28, 0.16, 0.14, 0.06), slab(-3.3, 1.58, 2.22, 0.27, 0.22, 0.1)];

function tigerBody(h: Geo): void {
  h.mat(MAT.PAINT, GREEN); loft(h, TUB); loft(h, BOOM);
  h.color(GREEN_HI); loft(h, [slab(-7.2, 2.26, 2.4, 0.07, 0.05, 0.02), slab(-3.3, 2.18, 2.38, 0.12, 0.09, 0.03), slab(-2.4, 2.3, 2.54, 0.16, 0.12, 0.04)], false, false);   // drive-shaft tunnel
  // transmission deck: narrow, high-backed, running from the gunner's headrest down to the boom
  h.color(GREEN); loft(h, [slab(-3.0, 2.2, 2.46, 0.2, 0.14, 0.06), slab(-1.9, 2.3, 2.86, 0.36, 0.26), slab(-0.5, 2.4, 3.16, 0.44, 0.32), slab(0.9, 2.4, 3.22, 0.48, 0.34), slab(1.6, 2.35, 3.16, 0.5, 0.35)]);
  h.mirror(() => {
    // engines: rounded nacelles with a scoop in front and a stubby pipe turned up and out
    h.mat(MAT.PAINT, GREEN); loft(h, [oval(-1.75, 0.6, 2.66, 0.24, 0.24, 10), oval(-1.0, 0.64, 2.7, 0.34, 0.34, 10), oval(0.45, 0.64, 2.72, 0.35, 0.34, 10), oval(0.95, 0.62, 2.7, 0.28, 0.27, 10)], true);
    h.mat(MAT.METAL, STEEL).cyl(0.62, 2.7, 0.98, 0.26, 0.22, 0.08, 'z', 10, false); h.mat(MAT.FLAT, 0x111210); disc(h, 0.62, 2.7, 1.0, 0.215, 10);
    h.mat(MAT.METAL, 0x4d443a); h.push(0.74, 2.76, -1.75, 0.35, Math.PI - 0.5).cyl(0, 0, 0.12, 0.23, 0.26, 0.6, 'z', 10, false); h.mat(MAT.FLAT, 0x0d0d0d); disc(h, 0, 0, 0.38, 0.245, 10); h.mat(MAT.METAL, RUST).cyl(0, 0, 0.4, 0.27, 0.27, 0.06, 'z', 10, false).pop();
    h.mat(MAT.FLAT, 0x3f3e2e).box(0.985, 2.7, -0.25, 0.012, 0.02, 1.2); for (let i = 0; i < 4; i++) h.mat(MAT.METAL, 0x24251f).box(0.955, 2.87, 0.25 - i * 0.12, 0.05, 0.1, 0.05, { rz: 0.4 });
    // avionics cheeks beside the gunner
    h.mat(MAT.PAINT, GREEN_LO); loft(h, [slab(0.9, 1.1, 1.55, 0.1, 0.08, 0.03, 0.53), slab(1.4, 1.02, 1.7, 0.15, 0.13, 0.05, 0.58), slab(2.9, 1.04, 1.66, 0.13, 0.11, 0.05, 0.54), slab(3.5, 1.14, 1.56, 0.06, 0.05, 0.02, 0.5)]);
    for (const z of [1.75, 2.3, 2.8]) h.mat(MAT.FLAT, 0x3f3e2e).box(0.71 - (z - 1.4) * 0.022, 1.36, z, 0.02, 0.5, 0.02);
    // boom joints
    for (const z of [-3.32, -4.6, -5.9]) { const k = (z + 3.3) / -4.6; h.mat(MAT.FLAT, 0x3f3e2e).box(0.258 - 0.15 * k, 1.9 + 0.23 * k, z, 0.03, 0.42 - 0.2 * k, 0.025, { rz: 0.07 }); }
    h.mat(MAT.LIGHT, 0xfff2cc).cyl(0.2, 1.24, 5.62, 0.045, 0.05, 0.08, 'z', 8);
    h.mat(MAT.PAINT, GREEN_LO).sphere(0.32, 1.66, 5.1, 0.07, 0.07, 0.1, 8, 5);                                 // warning receivers
  });
  h.mat(MAT.PAINT, GREEN_LO).box(0, 0.84, 1.4, 0.8, 0.06, 2.2); h.mat(MAT.LIGHT, 0xd8382c).sphere(0, 0.84, -0.7, 0.07, 0.07, 0.07, 6, 4);
}

function tigerCockpit(h: Geo, glass: Geo): void {
  // Slim stepped canopy: pilot low in front, gunner a head higher behind.
  const S: [number, number, number, number, number][] = [[4.98, 1.8, 1.86, 0.33, 0.24], [4.12, 1.98, 2.6, 0.43, 0.28], [3.12, 2.14, 2.76, 0.48, 0.31], [2.74, 2.2, 3.12, 0.49, 0.31], [1.6, 2.36, 3.22, 0.51, 0.35]];
  const ring = (s: (typeof S)[number]): Ring => ({ z: s[0], p: [[s[3], s[1]], [s[4], s[2]], [-s[4], s[2]], [-s[3], s[1]]] });
  loft(glass.mat(MAT.GLASS, GLASS), S.slice().reverse().map(ring), false, false);
  h.mat(MAT.FLAT, 0x16181a).box(0, 2.03, 3.9, 0.72, 0.05, 1.7, { rx: 0.13 }).box(0, 2.36, 2.2, 0.86, 0.05, 1.2, { rx: 0.08 }).box(0, 2.42, 2.78, 0.8, 0.36, 0.06).box(0, 2.8, 1.63, 0.68, 0.72, 0.05);
  panel(h, 2.13, 4.3, 0.52); panel(h, 2.64, 2.72, 0.52); airman(h, 0, 2.5, 3.52, 0.2, 'us', 0.1); airman(h, 0, 2.94, 2.12, -0.4, 'us', 0.1);
  h.mat(MAT.PAINT, GREEN);
  h.mirror(() => {
    for (let i = 0; i < S.length; i++) {
      const a = S[i]; if (i > 0) bar(h, [a[3], a[1], a[0]], [a[4], a[2], a[0]], 0.05, 0.07);
      if (i < S.length - 1) { const b = S[i + 1]; bar(h, [a[4], a[2], a[0]], [b[4], b[2], b[0]], 0.055, 0.05); bar(h, [a[3], a[1] + 0.02, a[0]], [b[3], b[1] + 0.02, b[0]], 0.065, 0.1); }
    }
    bar(h, [0.505, 2.28, 2.15], [0.33, 3.17, 2.15], 0.035, 0.04);
  });
  for (const s of S.slice(1)) h.box(0, s[2], s[0], s[4] * 2, 0.05, 0.065);
  h.box(0, 1.84, 4.98, 0.6, 0.08, 0.08).box(0, 3.21, 1.75, 0.68, 0.05, 0.4);
  h.mat(MAT.METAL, DARK); bar(h, [0.05, 1.9, 4.96], [0.16, 2.33, 4.5], 0.018);
  // roof sight: the ball that looks over the gunner's head
  h.mat(MAT.PAINT, GREEN_LO).cyl(0, 3.28, 1.72, 0.24, 0.2, 0.14, 'y', 12).box(0, 3.5, 1.72, 0.42, 0.34, 0.44, { bevel: 0.08 });
  h.mat(MAT.GLASS, 0x8a5a3c).box(-0.09, 3.52, 1.945, 0.16, 0.2, 0.02).mat(MAT.GLASS, 0x2f5560).box(0.11, 3.52, 1.945, 0.13, 0.13, 0.02);
  // nose: sensor ball, wire cutters, air data probe
  h.mat(MAT.PAINT, GREEN_LO).sphere(0, 1.4, 6.0, 0.17, 0.17, 0.2, 10, 6).mat(MAT.GLASS, 0x8a5a3c).cyl(0, 1.42, 6.18, 0.08, 0.07, 0.06, 'z', 8);
  h.mat(MAT.METAL, STEEL).profile([[3.05, 2.76], [2.75, 3.12], [2.9, 3.36], [3.0, 3.36]], 0, 0.03).profile([[3.3, 0.88], [3.0, 0.88], [3.36, 0.56], [3.43, 0.58]], 0, 0.03);
  h.mat(MAT.METAL, 0x8b8a7c); rod(h, [0.3, 1.7, 5.2], [0.36, 1.76, 5.95], 0.014, 5);
}

function tigerWings(h: Geo): void {
  h.mirror(() => {
    // anhedral stub wing: a radar homer inboard, a pair of Mistrals outboard, the tip station left free. The missiles are their own part (airframe.ts)
    h.push(0, 0, 0, 0, Math.PI / 2).mat(MAT.PAINT, GREEN); loft(h, [foil(0.45, -0.95, 0.55, 2.12, 0.27), foil(1.0, -0.92, 0.48, 2.1, 0.22), foil(2.62, -0.7, 0.32, 1.9, 0.15)]); h.pop();
    h.color(GREEN_LO).box(2.64, 1.9, 0.18, 0.1, 0.14, 1.06, { taper: [0.6, 0.86] });
    h.mat(MAT.FLAT, 0x3f3e2e).box(1.75, 2.06, -0.1, 1.5, 0.014, 0.02, { rz: -0.124 });
    for (const x of [1.2, 1.95]) { h.mat(MAT.PAINT, GREEN_LO).profile([[0.8, 1.98], [-0.2, 1.98], [-0.3, 1.78], [-0.05, 1.66], [0.7, 1.66], [0.9, 1.8]], x, 0.12); h.mat(MAT.METAL, STEEL).box(x, 1.64, 0.32, 0.07, 0.07, 0.8); }
    h.mat(MAT.METAL, STEEL).box(2.45, 1.82, 0.3, 0.07, 0.06, 0.5);                                              // empty lugs at the tip station
    h.mat(MAT.METAL, 0x4b4c43).box(1.2, 1.53, 0.36, 0.09, 0.1, 1.5).box(1.2, 1.5, 0.95, 0.16, 0.07, 0.08).box(1.2, 1.5, -0.2, 0.16, 0.07, 0.08);
    // twin Mistral launcher: crossbar, two rails, coolant bottle, igniter leads
    h.mat(MAT.PAINT, GREEN_LO).box(1.95, 1.54, 0.34, 0.2, 0.16, 1.0, { bevel: 0.03 }).box(1.95, 1.5, 0.34, 0.44, 0.06, 0.6); h.mat(MAT.METAL, 0x4b4c43); for (const x of [1.81, 2.09]) h.box(x, 1.41, 0.36, 0.055, 0.09, 1.45);
    h.mat(MAT.METAL, 0x8a8c80).cyl(1.95, 1.4, 0.1, 0.05, 0.05, 0.5, 'z', 8); h.mat(MAT.FLAT, 0xc79a34).box(2.12, 1.45, 0.98, 0.012, 0.06, 0.12).box(1.262, 1.55, 0.9, 0.012, 0.06, 0.12);
    // yellow tip panel, so its own side knows it from below and above
    h.mat(MAT.FLAT, 0xb98f35).box(2.45, 1.975, 0.05, 0.2, 0.014, 0.62, { rz: -0.1 });
  });
  h.mat(MAT.LIGHT, 0xe23a2c).box(2.7, 1.9, 0.5, 0.05, 0.06, 0.16); h.mat(MAT.LIGHT, 0x35c46a).box(-2.7, 1.9, 0.5, 0.05, 0.06, 0.16);
}

function tigerGear(h: Geo): void {
  h.mirror(() => {
    h.mat(MAT.PAINT, GREEN_LO).cyl(0.62, 1.05, 2.5, 0.12, 0.12, 0.4, 'x', 8); bar(h, [0.7, 1.05, 2.5], [0.84, 0.36, 1.85], 0.11, 0.16);
    h.mat(MAT.METAL, 0x9a9b92); rod(h, [0.8, 0.45, 1.9], [0.66, 1.2, 1.7], 0.05, 8);
    h.mat(MAT.METAL, STEEL).cyl(0.92, 0.32, 1.82, 0.05, 0.05, 0.22, 'x', 8); h.wheel(1.04, 0.32, 1.82, 0.32, 0.2, 0x8d8c7d);
    h.mat(MAT.PAINT, GREEN_LO).box(0.72, 0.98, 3.1, 0.24, 0.03, 0.18); h.mat(MAT.METAL, STEEL); bar(h, [0.7, 0.98, 3.1], [0.52, 1.12, 3.1], 0.03);
  });
  h.mat(MAT.PAINT, GREEN_LO); bar(h, [0, 1.95, -6.0], [0, 0.45, -6.75], 0.1, 0.14); h.mat(MAT.METAL, 0x9a9b92); rod(h, [0, 0.7, -6.62], [0, 1.95, -6.95], 0.04, 8);
  h.mat(MAT.PAINT, GREEN_LO).mirror(() => bar(h, [0.1, 0.48, -6.74], [0.1, 0.2, -6.9], 0.025, 0.08)).box(0, 0.48, -6.74, 0.24, 0.06, 0.1); h.wheel(0, 0.2, -6.9, 0.2, 0.13, 0x8d8c7d);
}

function tigerTail(h: Geo): void {
  // central fin above and below the boom, then the tailplane with an endplate on each tip: the Tiger's signature from behind
  const fin = (y: number, le: number, te: number, t: number): Ring => { const m = le + (te - le) * 0.3; return { z: y, p: [[0, le], [t * 0.36, le + 0.07], [t / 2, m], [0.012, te], [-0.012, te], [-t / 2, m], [-t * 0.36, le + 0.07]] }; };
  h.push(0, 0, 0, -Math.PI / 2).mat(MAT.PAINT, GREEN); loft(h, [fin(1.3, 7.35, 7.95, 0.08), fin(2.0, 6.85, 7.95, 0.2), fin(2.35, 6.75, 8.0, 0.24), fin(3.35, 7.2, 8.25, 0.17), fin(3.75, 7.45, 8.3, 0.1)]); h.pop();
  h.mat(MAT.PAINT, GREEN_LO).cyl(-0.12, 3.1, -7.65, 0.13, 0.19, 0.26, 'x', 10).mat(MAT.METAL, STEEL).cyl(-0.28, 3.1, -7.65, 0.06, 0.06, 0.16, 'x', 8);
  h.mirror(() => {
    h.push(0, 0, 0, 0, Math.PI / 2).mat(MAT.PAINT, GREEN); loft(h, [foil(0.0, 5.75, 6.5, 2.06, 0.12), foil(1.72, 5.95, 6.5, 2.06, 0.08)]); h.pop();
    h.color(GREEN_HI); solid(h, [[1.7, 1.5, -6.2], [1.7, 2.0, -5.72], [1.7, 2.85, -6.12], [1.7, 2.85, -6.52], [1.7, 1.9, -6.62], [1.7, 1.5, -6.5]], [[1.77, 1.5, -6.2], [1.77, 2.0, -5.76], [1.77, 2.85, -6.14], [1.77, 2.85, -6.52], [1.77, 1.9, -6.62], [1.77, 1.5, -6.5]]);
    h.mat(MAT.PAINT, GREEN_LO).box(0.3, 1.9, -4.15, 0.12, 0.25, 0.34); h.mat(MAT.FLAT, 0x2a2a24); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) h.box(0.362, 1.84 + j * 0.11, -4.05 - i * 0.1, 0.01, 0.075, 0.07);   // flares
  });
  h.mat(MAT.LIGHT, 0xf2ead2).sphere(0, 3.65, -8.28, 0.05, 0.05, 0.07, 6, 4).mat(MAT.LIGHT, 0xd8382c).sphere(0, 3.8, -7.85, 0.055, 0.075, 0.055, 6, 4);
  h.mat(MAT.METAL, DARK); rod(h, [0, 2.35, -4.4], [0, 3.0, -4.85], 0.014, 4); h.mat(MAT.PAINT, GREEN_LO).profile([[-3.4, 2.35], [-3.75, 2.35], [-3.85, 2.68], [-3.7, 2.68]], 0, 0.035).cyl(0, 2.4, -5.3, 0.12, 0.09, 0.09, 'y', 10);
}

function tigerAge(h: Geo, r: R): void {
  for (const s of [1, -1]) {
    // panels sprayed at different times, chalked by the sun
    for (const [z, y, a, b, c] of [[1.9, 1.95, 0.4, 0.16, CHALK], [-0.6, 1.65, 0.42, 0.3, 0x67654a], [3.5, 1.35, 0.4, 0.2, CHALK], [-1.7, 1.9, 0.26, 0.24, CHALK], [0.55, 1.35, 0.3, 0.2, 0x69674c]] as const) { h.mat(MAT.PAINT, c); const q = (Z: number, Y: number): V => [s * (skin(TUB, Z, Y) + 0.008), Y, Z]; face(h, [q(z - a, y - b), q(z + a, y - b), q(z + a, y + b), q(z - a, y + b)], [0, y, z]); }
    h.mat(MAT.PAINT, CHALK); blot(h, r, BOOM, s, -5.3, 2.04, 0.5, 0.1, 0.008);
    // soot from the pipes, thinning along the boom
    h.mat(MAT.FLAT, 0x4a483a); blot(h, r, TUB, s, -2.55, 2.12, 0.5, 0.15, 0.012); blot(h, r, BOOM, s, -3.9, 2.09, 0.5, 0.08, 0.012); h.mat(MAT.FLAT, SOOT); blot(h, r, TUB, s, -2.35, 2.15, 0.3, 0.1, 0.018);
    for (const [z, y, k] of [[2.25, 1.0, 0.13], [-1.35, 1.35, 0.17], [4.35, 1.3, 0.1], [0.15, 1.72, 0.12], [-0.35, 1.06, 0.1], [3.35, 1.86, 0.09]] as const) rust(h, r, TUB, s, z + (r() - 0.5) * 0.3, y, k * (1.3 + r() * 0.7));
    for (const [z, w] of [[-0.5, 0.7], [1.0, 0.75], [2.6, 0.7]] as const) { h.mat(MAT.FLAT, 0x5a5340); blot(h, r, TUB, s, z, 1.05 + r() * 0.03, w, 0.07, 0.007, 8); }   // red dust and oil along the keel
    rust(h, r, BOOM, s, -4.45 + r() * 0.2, 2.02, 0.14); rust(h, r, BOOM, s, -5.75, 2.06, 0.11);
    // call sign
    h.push(s * (skin(BOOM, -4.95, 1.94) + 0.016), 1.95, -4.95, 0, s * (Math.PI / 2 - 0.03)).mat(MAT.FLAT, WHITE); digits(h, '38', 0.24); h.pop();
  }
}

function tigerGun(): Geo {
  // 30 mm in a round chin turret; the drum and yoke are the part's own, so they stay with the barrel as it lifts
  const g = new Geo().mat(MAT.PAINT, GREEN_LO).cyl(0, 0, 0, 0.23, 0.23, 0.34, 'x', 12);
  g.mat(MAT.METAL, 0x3d3e39).box(0, -0.02, 0.16, 0.2, 0.22, 0.6, { bevel: 0.04 }).box(0.15, 0.02, 0.02, 0.12, 0.14, 0.4).cyl(0, -0.02, 0.62, 0.075, 0.06, 0.4, 'z', 8);
  g.mat(MAT.METAL, 0x32332f).cyl(0, -0.02, 1.25, 0.037, 0.032, 1.0, 'z', 8).cyl(0, -0.02, 1.78, 0.055, 0.055, 0.2, 'z', 8); g.mat(MAT.FLAT, 0x0c0c0c); disc(g, 0, -0.02, 1.885, 0.028);
  g.mat(MAT.METAL, 0x55564f); g.mirror(() => rod(g, [0.08, 0, 0.44], [0.05, -0.02, 0.95], 0.016, 5)); g.box(0, -0.02, 0.93, 0.14, 0.05, 0.05);
  return g;
}

/** Hub and grips stay; the blades are a part of their own so they can blur, and snap off. */
function tigerRotor(b: Geo): Geo {
  const g = new Geo().mat(MAT.METAL, 0x5f6058).cyl(0, 0, 0, 0.27, 0.27, 0.12, 'y', 12).cyl(0, 0.12, 0, 0.2, 0.1, 0.14, 'y', 12).cyl(0, -0.32, 0, 0.11, 0.14, 0.52, 'y', 10);
  for (let i = 0; i < 4; i++) {
    g.push(0, 0, 0, 0, Math.PI / 4 + (i * Math.PI) / 2);
    g.mat(MAT.METAL, 0x55564f).box(0, 0, 0.5, 0.24, 0.1, 0.62, { taper: [0.8, 1] }); g.mat(MAT.FLAT, 0x3a3c34).cyl(0, 0, 1.0, 0.1, 0.07, 0.5, 'z', 8);
    g.mat(MAT.METAL, 0x8b8c82); rod(g, [0.2, -0.28, 0.16], [0.2, -0.02, 0.5], 0.022, 5);
    b.push(0, 0, 0, 0, Math.PI / 4 + (i * Math.PI) / 2).mat(MAT.RUBBER, 0x33342f); loft(b, [foil(1.15, 0.09, -0.14, 0, 0.07), foil(1.6, 0.14, -0.36, 0, 0.06), foil(6.0, 0.14, -0.36, -0.13, 0.045)], false, false);
    b.mat(MAT.RUBBER, 0xa88a3a); loft(b, [foil(6.0, 0.14, -0.36, -0.13, 0.046), foil(6.2, 0.13, -0.36, -0.137, 0.04)], false, false);
    b.mat(MAT.RUBBER, 0x33342f); loft(b, [foil(6.2, 0.13, -0.36, -0.137, 0.04), foil(6.5, -0.12, -0.42, -0.19, 0.02)]);
    b.pop(); g.pop();
  }
  return g;
}
function tigerTailRotor(): Geo {
  const g = new Geo().mat(MAT.METAL, 0x5f6058).cyl(0, 0, 0, 0.12, 0.12, 0.18, 'x', 10).cyl(-0.12, 0, 0, 0.05, 0.08, 0.08, 'x', 8);
  const s = (z: number, c: number, t: number): Ring => ({ z, p: [[0, -c * 0.4], [t / 2, -c * 0.15], [0.004, c * 0.6], [-0.004, c * 0.6], [-t / 2, -c * 0.15]] });
  for (let i = 0; i < 3; i++) {
    g.push(0, 0, 0, (i * Math.PI * 2) / 3 + 0.3).mat(MAT.METAL, 0x44453f).box(0, 0, 0.2, 0.06, 0.12, 0.3); g.mat(MAT.FLAT, 0x33342f); loft(g, [s(0.28, 0.16, 0.05), s(0.42, 0.26, 0.045), s(1.1, 0.26, 0.035)]);
    g.mat(MAT.FLAT, 0xc9c6b4); loft(g, [s(1.1, 0.26, 0.036), s(1.26, 0.24, 0.03)]); g.pop();
  }
  return g;
}

function tiger(r: R): Model {
  const h = new Geo(), glass = new Geo(), blades = new Geo(), hub = tigerRotor(blades); tigerBody(h); tigerCockpit(h, glass); tigerWings(h); tigerGear(h); tigerTail(h); tigerAge(h, r);
  h.mat(MAT.PAINT, GREEN_LO).cyl(0, 0.93, 4.55, 0.25, 0.3, 0.14, 'y', 12).mirror(() => h.box(0.215, 0.8, 4.55, 0.06, 0.3, 0.24, { bevel: 0.02 }));
  h.mat(MAT.METAL, STEEL).cyl(0, 3.25, MAST_Z, 0.2, 0.15, 0.24, 'y', 12);
  return {
    parts: [
      { name: 'hull', geo: h },
      { name: 'gun', geo: tigerGun(), pivot: [0, 0.74, 4.55], parent: 'hull' },
      { name: 'rotor', geo: hub, pivot: [0, HEAD_Y, MAST_Z], parent: 'hull' }, { name: 'swash', geo: swashplate(0.29, 0.26), pivot: [0, HEAD_Y - 0.3, MAST_Z], parent: 'hull' },
      { name: 'blades', geo: blades, parent: 'rotor' },
      { name: 'glass', geo: glass, parent: 'hull' },
      { name: 'stores', geo: stores('tiger'), parent: 'hull' },
      { name: 'tailrotor', geo: tigerTailRotor(), pivot: [-0.38, 3.1, -7.65], parent: 'hull' },
    ],
    muzzles: [{ part: 'gun', at: [0, -0.02, 1.9] }, { part: 'hull', at: [1.95, 1.3, 1.3] }, { part: 'hull', at: [-1.95, 1.3, 1.3] }, { part: 'hull', at: [1.2, 1.36, 1.3] }, { part: 'hull', at: [-1.2, 1.36, 1.3] }],
    exhaust: [0, 2.8, -2.3],
  };
}

// ================================================================ HARRIER
export const GREY = 0x6d6f70, GREY_D = 0x5b5d5f, GREY_L = 0x7b7d7c, IRON = 0x3b3d3f, BLACK = 0x1b1c1e, ORANGE = 0xe0672a, TEAR = 0x2b2d30, GLOW = 0xff8a3c, CORE = 0xffd9a0, LASER = 0xff3a24;
const FAN: V = [3.5, 2.3, -3.35];

/** The arrowhead, half of it: outline in plan with the height of the edge and the crown above and keel below each station. */
function arrow(g: Geo): void {
  // stations front to back: z, half width of the edge, edge height, crown half width, crown height, keel half width, keel height
  const S: [number, number, number, number, number, number, number][] = [
    [5.9, 0.15, 1.82, 0.07, 1.96, 0.07, 1.66], [4.6, 0.48, 1.9, 0.22, 2.18, 0.22, 1.58], [2.6, 1.15, 2.02, 0.4, 2.52, 0.42, 1.46], [0.4, 1.95, 2.14, 0.5, 2.78, 0.6, 1.41], [-0.9, 2.1, 2.2, 0.5, 2.84, 0.62, 1.42],
  ];
  const c: V = [0, 2.05, 1];
  g.mirror(() => {
    for (let i = 0; i < S.length - 1; i++) {
      const a = S[i], b = S[i + 1], P = (s: typeof a, k: number): V => k === 0 ? [0, s[4], s[0]] : k === 1 ? [s[3], s[4], s[0]] : k === 2 ? [s[1], s[2] + 0.035, s[0]] : k === 3 ? [s[1], s[2] - 0.035, s[0]] : k === 4 ? [s[5], s[6], s[0]] : [0, s[6], s[0]];
      for (let k = 0; k < 5; k++) { const cc: V = [0, 2.05, (a[0] + b[0]) / 2]; g.mat(MAT.PAINT, k === 0 ? GREY_L : k === 1 ? GREY : GREY_D); if (k === 2) g.mat(MAT.FLAT, ORANGE); face(g, [P(a, k), P(a, k + 1), P(b, k + 1)], cc); face(g, [P(a, k), P(b, k + 1), P(b, k)], cc); }
    }
  });
  const f = S[0], e = S[S.length - 1];
  g.mat(MAT.METAL, IRON); for (const [s, d] of [[f, 1], [e, -1]] as const) face(g, [[-s[3], s[4], s[0]], [s[3], s[4], s[0]], [s[1], s[2], s[0]], [s[5], s[6], s[0]], [-s[5], s[6], s[0]], [-s[1], s[2], s[0]]], [c[0], c[1], s[0] - d]);
}

function harrierHull(r: R, glass: Geo): Geo {
  const g = new Geo(); arrow(g);
  // spine and engine: runs on aft between the fans to one flat nozzle
  g.mat(MAT.PAINT, GREY); loft(g, [slab(-5.6, 1.88, 2.44, 0.6, 0.48, 0.14), slab(-4.2, 1.66, 2.64, 0.72, 0.5, 0.18), slab(-2.4, 1.46, 2.84, 0.78, 0.5, 0.2), slab(-0.7, 1.42, 2.86, 0.7, 0.48, 0.18)]);
  g.mat(MAT.PAINT, TEAR); loft(g, [slab(-5.3, 2.44, 2.54, 0.14, 0.05, 0.03), slab(-3.4, 2.66, 2.92, 0.2, 0.07, 0.04), slab(-0.6, 2.76, 3.06, 0.28, 0.1, 0.05), slab(0.36, 2.7, 3.03, 0.36, 0.16, 0.05)]);   // dorsal blade
  // barbs: thin wings swept from the edge of the arrowhead, ending ahead of the fans
  g.mirror(() => {
    const top: V[] = [[1.35, 2.28, 2.0], [4.35, 2.02, -1.15], [4.45, 2.02, -1.55], [3.3, 2.12, -1.28], [1.7, 2.3, -0.85]], w = (k: number): V[] => top.map(([x, y, z], i) => [x, y - (i === 1 || i === 2 ? 0.03 : k), z]);
    g.mat(MAT.PAINT, GREY); solid(g, top, w(0.09));
    g.mat(MAT.FLAT, ORANGE); solid(g, [[1.5, 2.29, 1.94], [4.36, 2.045, -1.08], [4.36, 2.045, -1.24], [1.5, 2.3, 1.6]], [[1.5, 2.17, 1.94], [4.36, 1.975, -1.08], [4.36, 1.975, -1.24], [1.5, 2.17, 1.6]]);   // lit edge
    g.mat(MAT.PAINT, GREY_L); solid(g, [[1.4, 2.35, 1.0], [2.8, 2.17, -0.35], [2.8, 2.17, -1.02], [1.4, 2.38, -0.75]], [[1.4, 2.2, 1.0], [2.8, 2.1, -0.35], [2.8, 2.1, -1.02], [1.4, 2.2, -0.75]]);   // root blended into the crown
    g.mat(MAT.LIGHT, LASER).box(4.42, 2.005, -1.4, 0.04, 0.045, 0.26);
    // canards either side of the point
    g.mat(MAT.PAINT, GREY_D); solid(g, [[0.5, 1.92, 4.3], [1.5, 1.86, 3.0], [1.5, 1.86, 2.8], [0.8, 1.94, 3.3]], [[0.5, 1.87, 4.3], [1.5, 1.84, 3.0], [1.5, 1.84, 2.8], [0.8, 1.88, 3.3]]);
    // intakes on the shoulders, raked back
    g.mat(MAT.PAINT, GREY_D); loft(g, [slab(-3.0, 2.3, 2.62, 0.14, 0.08, 0.05, 0.6), slab(-0.6, 2.3, 2.82, 0.32, 0.22, 0.08, 0.8), slab(0.7, 2.3, 2.8, 0.34, 0.24, 0.08, 0.86)]);
    g.mat(MAT.METAL, BLACK).box(0.86, 2.6, 0.71, 0.48, 0.32, 0.02); g.mat(MAT.METAL, IRON); for (const x of [0.76, 0.96]) g.box(x, 2.6, 0.72, 0.025, 0.32, 0.02); g.mat(MAT.PAINT, GREY_L).box(0.86, 2.8, 0.78, 0.54, 0.035, 0.28);
    // pulse emitters in the wing roots
    g.mat(MAT.METAL, IRON).cyl(1.62, 2.17, 1.7, 0.1, 0.07, 1.1, 'z', 8).mat(MAT.METAL, BLACK).cyl(1.62, 2.16, 2.3, 0.05, 0.05, 0.4, 'z', 8).mat(MAT.LIGHT, LASER).cyl(1.62, 2.16, 2.51, 0.035, 0.035, 0.03, 'z', 6);
    // arms out to the fans: short wings of their own, broad at the root
    g.mat(MAT.PAINT, GREY_D); solid(g, [[0.6, 2.44, -2.45], [0.6, 2.46, -4.3], [0.6, 2.16, -4.3], [0.6, 2.16, -2.45]], [[2.0, 2.37, -3.02], [2.0, 2.37, -3.72], [2.0, 2.24, -3.72], [2.0, 2.24, -3.02]]);
    g.mat(MAT.METAL, IRON).cyl(1.98, FAN[1], FAN[2], 0.15, 0.14, 0.16, 'x', 10);
    // ventral blades: short, splayed, swept well back
    const A: V[] = [[0.58, 1.72, -3.5], [0.58, 1.84, -5.3], [0.98, 1.18, -5.85], [0.98, 1.18, -5.05]], on = (u: number, v: number): V => [0, 1, 2].map(i => (A[0][i] * (1 - u) + A[1][i] * u) * (1 - v) + (A[3][i] * (1 - u) + A[2][i] * u) * v + (i ? 0 : 0.012)) as V;
    g.mat(MAT.PAINT, GREY); solid(g, A, A.map(([x, y, z]): V => [x - 0.05, y, z])); g.mat(MAT.FLAT, ORANGE); face(g, [on(0.25, 0.3), on(0.45, 0.3), on(0.45, 0.85), on(0.25, 0.85)], [0, 2, -4.8]);
    // the legs are up: shut doors lie flush in the keel, two amidships and one ahead of the lift jet, each a shade off the paint inside a fine dark joint
    const keel = (z: number): number => z > 0.4 ? 1.41 + (z - 0.4) * 0.05 / 2.2 : 1.41 - (z - 0.4) * 0.01 / 1.3, door = (x0: number, x1: number, z0: number, z1: number, out: number): void => face(g, [[x0, keel(z0) - out, z0], [x1, keel(z0) - out, z0], [x1, keel(z1) - out, z1], [x0, keel(z1) - out, z1]], [0, 9, 0]);
    for (const [x0, x1, z0, z1] of [[0.16, 0.44, 0.3, -0.75], [0.02, 0.2, 2.5, 1.2]]) { g.mat(MAT.FLAT, IRON); door(x0 - 0.02, x1 + 0.02, z0 + 0.02, z1 - 0.02, 0.006); g.mat(MAT.PAINT, GREY); const m = z0 + (z1 - z0) * 0.6; door(x0, x1, z0, m + 0.01, 0.01); door(x0, x1, m - 0.01, z1, 0.01); g.mat(MAT.FLAT, ORANGE); door(x1 - 0.08, x1 - 0.02, z0 - 0.05, z0 - 0.2, 0.013); }
    g.mat(MAT.LIGHT, 0xfff0cf).cyl(0.17, 1.62, 4.85, 0.04, 0.04, 0.08, 'z', 8);
    g.mat(MAT.METAL, BLACK); for (let i = 0; i < 4; i++) g.box(0.6, 2.42, -3.2 - i * 0.26, 0.03, 0.2, 0.12, { rz: 0.24 });
  });
  // slit canopy: one long blade of dark glass, no more than a visor
  const gl = (z: number, w: number, y: number, t: number): Ring => ({ z, p: [[w, y], [w * 0.55, t], [-w * 0.55, t], [-w, y]] });
  g.mat(MAT.FLAT, 0x121416).box(0, 2.58, 1.6, 0.62, 0.05, 2.6, { rx: 0.1 }).box(0, 2.85, 0.38, 0.5, 0.26, 0.05); panel(g, 2.54, 2.5, 0.4, 0xff8a3c); airman(g, 0, 2.78, 1.12, 0.15, 'pact', 0.12);   // one man, lying well back
  loft(glass.mat(MAT.GLASS, 0x1d2b31), [gl(0.35, 0.44, 2.72, 3.02), gl(1.5, 0.45, 2.6, 2.93), gl(2.6, 0.38, 2.44, 2.7), gl(4.4, 0.13, 2.17, 2.27)]);
  g.mat(MAT.PAINT, GREY_D); for (const [z, w, y, t] of [[1.5, 0.45, 2.6, 2.93], [2.6, 0.38, 2.44, 2.7]] as const) { g.mirror(() => bar(g, [w, y, z], [w * 0.55, t, z], 0.035, 0.06)); g.box(0, t, z, w * 1.1, 0.03, 0.06); }
  bar(g, [0, 2.94, 1.5], [0, 2.71, 2.6], 0.045, 0.035); bar(g, [0, 3.03, 0.4], [0, 2.94, 1.5], 0.045, 0.035); bar(g, [0, 2.71, 2.6], [0, 2.28, 4.4], 0.045, 0.035);
  // nozzle
  g.mat(MAT.METAL, IRON).box(0, 2.16, -5.7, 1.05, 0.56, 0.3, { bevel: 0.08 }).mat(MAT.LIGHT, GLOW).box(0, 2.16, -5.86, 0.8, 0.3, 0.03).mat(MAT.LIGHT, CORE).box(0, 2.16, -5.88, 0.5, 0.12, 0.03);
  for (const y of [2.44, 1.88]) g.mat(MAT.METAL, 0x4b4844).box(0, y, -6.0, 1.0, 0.05, 0.55, { rx: y > 2.1 ? -0.14 : 0.14 });
  // lift jets under the point balance the fans at the back
  g.mat(MAT.METAL, IRON).cyl(0, 1.49, 3.1, 0.22, 0.27, 0.08, 'y', 10).mat(MAT.LIGHT, GLOW).cyl(0, 1.445, 3.1, 0.17, 0.17, 0.02, 'y', 10);
  // fork that holds the laser
  g.mirror(() => { g.mat(MAT.PAINT, GREY_D); solid(g, [[0.13, 1.98, 5.4], [0.3, 1.94, 5.2], [0.3, 1.68, 5.2], [0.13, 1.64, 5.4]], [[0.15, 1.92, 6.5], [0.23, 1.9, 6.45], [0.23, 1.74, 6.45], [0.15, 1.72, 6.5]]); });
  // chevron over the crown
  g.mat(MAT.FLAT, ORANGE).mirror(() => { face(g, [[0, 2.874, -0.75], [0.4, 2.87, -1.2], [0.4, 2.87, -1.5], [0, 2.874, -1.05]], [0, 1, -1]); });
  // patched panels on the engine flank
  for (let i = 0; i < 4; i++) { const z = -1.3 - r() * 2.6, y = 1.88 + r() * 0.24, k = 0.12 + r() * 0.1; g.mat(MAT.PAINT, r() > 0.5 ? GREY_L : GREY_D).box(0.745 - 0.02 * i, y, z, 0.03, k, k * 2, { rz: 0.17 }).box(-0.745 + 0.02 * i, y, z, 0.03, k, k * 2, { rz: -0.17 }); }
  g.mat(MAT.METAL, IRON); rod(g, [0.2, 2.5, -4.6], [0.2, 2.74, -5.1], 0.012, 4);
  return g;
}
function lance(): Geo {
  // a long square-shouldered emitter: capacitor breech, three focusing collars, two rails and a red eye
  const g = new Geo().mat(MAT.METAL, IRON).cyl(0, 0, 0, 0.1, 0.1, 0.3, 'x', 8).mat(MAT.PAINT, GREY_D).box(0, 0, 0.15, 0.24, 0.26, 0.9, { bevel: 0.05 });
  g.mat(MAT.METAL, IRON).cyl(0, 0, 1.0, 0.13, 0.09, 0.9, 'z', 10).mat(MAT.LIGHT, LASER).cyl(0, 0, 2.05, 0.04, 0.04, 1.5, 'z', 6);
  for (const s of [-1, 1]) g.mat(MAT.METAL, IRON).box(0, s * 0.085, 2.05, 0.09, 0.05, 1.7).box(s * 0.085, 0, 1.75, 0.04, 0.07, 1.0);
  for (const z of [1.5, 2.1, 2.7]) g.mat(MAT.PAINT, z > 2 ? GREY_L : GREY).cyl(0, 0, z, 0.155, 0.135, 0.13, 'z', 8);
  g.mat(MAT.METAL, BLACK).cyl(0, 0, 2.95, 0.12, 0.09, 0.24, 'z', 8).mat(MAT.LIGHT, LASER); disc(g, 0, 0, 3.075, 0.06, 8);
  return g;
}
/** Left tilt fan, origin on the tilt axis at the middle of the duct; -X is inboard. Lean and sharp, with a blade of a winglet. */
function harrierFan(): Geo {
  const g = new Geo();
  turned(g, [[1.34, -0.3], [1.44, -0.07], [1.44, 0.07], [1.38, 0.2], [1.29, 0.19], [1.24, 0.08], [1.24, -0.2], [1.28, -0.3]], 24, (i, j) => { const tip = j < 4 || j > 20; if (i === 2) g.mat(tip ? MAT.FLAT : MAT.PAINT, tip ? ORANGE : GREY_L); else if (i === 3) g.mat(MAT.PAINT, GREY_L); else if (i === 6) g.mat(MAT.LIGHT, GLOW); else if (i > 3) g.mat(MAT.METAL, BLACK); else g.mat(MAT.PAINT, i ? GREY : GREY_D); });
  g.mat(MAT.METAL, IRON).cyl(0, -0.13, 0, 0.17, 0.28, 0.26, 'y', 10).mat(MAT.LIGHT, CORE).cyl(0, -0.28, 0, 0.12, 0.15, 0.06, 'y', 10);
  for (let i = 0; i < 3; i++) g.push(0, 0, 0, 0, Math.PI / 2 + (i * Math.PI * 2) / 3).mat(MAT.PAINT, GREY_D).box(0, -0.15, 0.76, 0.05, 0.13, 1.0).pop();
  g.mat(MAT.PAINT, GREY_D).box(-1.44, 0, 0, 0.14, 0.2, 0.8, { bevel: 0.06 });
  g.mat(MAT.PAINT, GREY); solid(g, [[1.36, 0.05, 0.5], [1.36, -0.05, 0.5], [1.36, -0.05, -0.55], [1.36, 0.05, -0.55]], [[1.93, 0.36, -1.0], [1.95, 0.345, -1.0], [1.95, 0.345, -1.45], [1.93, 0.36, -1.45]]);
  g.mat(MAT.LIGHT, LASER).box(1.945, 0.36, -1.22, 0.035, 0.035, 0.3);
  return g;
}
function harrierBlades(b: Geo): Geo {
  const g = new Geo().mat(MAT.METAL, IRON).cyl(0, 0, 0, 0.25, 0.23, 0.08, 'y', 10).mat(MAT.FLAT, ORANGE).cyl(0, 0.11, 0, 0.23, 0.03, 0.14, 'y', 10);
  const s = (x: number, c: number, p: number, sw: number): V[] => { const C = Math.cos(p) * c, S = Math.sin(p) * c; return [[x, S, C + sw], [x, 0.02, sw], [x, -S, -C + sw], [x, -0.02, sw]]; };
  for (let i = 0; i < 9; i++) { b.push(0, 0, 0, 0, (i / 9) * Math.PI * 2).mat(MAT.RUBBER, 0x242628); solid(b, s(0.2, 0.11, 0.6, 0), s(0.7, 0.16, 0.42, 0.05)); solid(b, s(0.7, 0.16, 0.42, 0.05), s(1.19, 0.13, 0.28, -0.12)); b.pop(); }
  return g;
}
function harrier(r: R): Model {
  const fan = harrierFan(), van = new Geo(), rot = harrierBlades(van), glass = new Geo();
  return {
    parts: [
      { name: 'hull', geo: harrierHull(r, glass) },
      { name: 'gun', geo: lance(), pivot: [0, 1.82, 6.2], parent: 'hull' },
      { name: 'fanL', geo: fan, pivot: FAN, parent: 'hull' },
      { name: 'fanR', geo: flip(fan), pivot: [-FAN[0], FAN[1], FAN[2]], parent: 'hull' },
      { name: 'rotL', geo: rot, pivot: [0, 0.04, 0], parent: 'fanL' },
      { name: 'rotR', geo: flip(rot), pivot: [0, 0.04, 0], parent: 'fanR' },
      { name: 'vanL', geo: van, parent: 'rotL' }, { name: 'vanR', geo: flip(van), parent: 'rotR' }, { name: 'glass', geo: glass, parent: 'hull' },
    ],
    muzzles: [{ part: 'gun', at: [0, 0, 3.1] }, { part: 'hull', at: [1.62, 2.16, 2.55] }, { part: 'hull', at: [-1.62, 2.16, 2.55] }],
    exhaust: [0, 2.16, -6.2],
  };
}

export const models: Record<string, (r: () => number) => Model> = { tiger, tiger_e: harrier };
