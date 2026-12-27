// Heron Transport: the Meridian Pact's quad tilt-fan lifter. Fat round cabin, bill of a nose, two high wings with a
// big ducted fan at each tip, short braced legs, and an upswept belly with a loading ramp under a stub V-tail.
import { Geo, MAT, type Model } from '../render/kit';

export const budget = 8500;

type V = [number, number, number];
/** z, centre height, half width, height above centre, depth below centre, squareness (2 = ellipse) */
type Ring = [number, number, number, number, number, number];
/** A point on a body: z along it, and the angle round it (0 = top, +PI/2 = +X side, PI = belly) */
type Q = [number, number];

const PAINT = 0x6d6f70, PAINT_LO = 0x5b5e60, PAINT_HI = 0x7c7e7e, SEAM = 0x2f3234, DARK = 0x17191b, STEEL = 0x3d4043, ORANGE = 0xe0672a, GLASS = 0x22303a, GLOW = 0xff8a3c, CORE = 0xffd9a0;
const PI = Math.PI;

/** Smooth body through a list of rings (nose first), with panels, glass and markings that follow its curve. */
class Body {
  constructor(private g: Geo, private rings: Ring[]) {}
  private ring(z: number): Ring {
    const R = this.rings, n = R.length;
    let i = 0; while (i < n - 2 && z < R[i + 1][0]) i++;
    const a = R[i], b = R[i + 1], h = b[0] - a[0], t = Math.min(1, Math.max(0, (z - a[0]) / h));
    const slope = (j: number, k: number) => {   // monotone tangents: no bulges between rings
      if (j <= 0 || j >= n - 1) { const p = R[j <= 0 ? 0 : n - 2], q = R[j <= 0 ? 1 : n - 1]; return (q[k] - p[k]) / (q[0] - p[0]); }
      const s0 = (R[j][k] - R[j - 1][k]) / (R[j][0] - R[j - 1][0]), s1 = (R[j + 1][k] - R[j][k]) / (R[j + 1][0] - R[j][0]);
      return s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1);
    };
    const out = [z, 0, 0, 0, 0, 0] as Ring, t2 = t * t, t3 = t2 * t;
    for (let k = 1; k < 6; k++) out[k] = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * slope(i, k) + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * h * slope(i + 1, k);
    return out;
  }
  at(z: number, a: number, off = 0): V {
    const [, cy, hw, ht, hb, n] = this.ring(z), s = Math.sin(a), c = Math.cos(a), e = 2 / n;
    const p: V = [Math.sign(s) * Math.abs(s) ** e * hw, cy + Math.sign(c) * Math.abs(c) ** e * (c > 0 ? ht : hb), z];
    if (!off) return p;
    const m = this.normal(z, a); return [p[0] + m[0] * off, p[1] + m[1] * off, p[2] + m[2] * off];
  }
  normal(z: number, a: number): V {
    const zs = this.rings, z0 = Math.max(z - 0.08, zs[zs.length - 1][0]), z1 = Math.min(z + 0.08, zs[0][0]);
    const p = this.at(z0, a), q = this.at(z1, a), r = this.at(z, a - 0.06), s = this.at(z, a + 0.06);
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [s[0] - r[0], s[1] - r[1], s[2] - r[2]];
    const m: V = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1;
    return [m[0] / l, m[1] / l, m[2] / l];
  }
  private tri(a: Q, b: Q, c: Q, off: number) {
    const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (cr < 0) [b, c] = [c, b];
    this.g.tri(this.at(...a, off), this.at(...b, off), this.at(...c, off), this.normal(...a), this.normal(...b), this.normal(...c));
  }
  skin(seg: number) {
    const zs: number[] = [];
    this.rings.forEach((r, i) => { const n = this.rings[i + 1]; const sub = n && Math.abs(n[2] - r[2]) + Math.abs(n[3] - r[3]) > 0.1 && r[0] - n[0] > 0.45 ? 2 : 1; if (!n) zs.push(r[0]); else for (let k = 0; k < sub; k++) zs.push(r[0] + ((n[0] - r[0]) * k) / sub); });
    for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < seg; j++) this.cell([zs[i], (j / seg) * 2 * PI], [zs[i + 1], (j / seg) * 2 * PI], [zs[i + 1], ((j + 1) / seg) * 2 * PI], [zs[i], ((j + 1) / seg) * 2 * PI], 0);
  }
  private cell(a: Q, b: Q, c: Q, d: Q, off: number) { this.tri(a, b, c, off); this.tri(a, c, d, off); }
  /** Four-cornered panel laid on the surface, cut fine enough to follow it. */
  panel(a: Q, b: Q, c: Q, d: Q, off = 0.02, nu = 2, nv = 2) {
    const L = (u: number, v: number): Q => [0, 1].map(k => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v) as Q;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) this.cell(L(i / nu, j / nv), L((i + 1) / nu, j / nv), L((i + 1) / nu, (j + 1) / nv), L(i / nu, (j + 1) / nv), off);
  }
  /** Rectangle in z and angle. */
  rect(z0: number, z1: number, a0: number, a1: number, off = 0.02, nu = 2, nv = 2) { this.panel([z0, a0], [z1, a0], [z1, a1], [z0, a1], off, nu, nv); }
  /** Round-cornered porthole. */
  port(z: number, a: number, rz: number, ra: number, off: number, seg = 8) {
    const p = (i: number): Q => { const t = ((i + 0.5) / seg) * 2 * PI, c = Math.cos(t), s = Math.sin(t); return [z + Math.sign(c) * Math.abs(c) ** 0.7 * rz, a + Math.sign(s) * Math.abs(s) ** 0.7 * ra]; };
    for (let i = 0; i < seg; i++) this.tri([z, a], p(i), p(i + 1), off);
  }
}

function hullGeo(r: () => number): Geo {
  const g = new Geo();
  g.push(0, 0, SHIFT);

  // ---- cabin -------------------------------------------------------------------------------------------------
  const cab = new Body(g.mat(MAT.PAINT, PAINT), [
    [7.15, 1.5, 0.03, 0.03, 0.03, 2], [6.98, 1.51, 0.2, 0.17, 0.18, 2], [6.45, 1.56, 0.45, 0.36, 0.4, 2.1], [5.75, 1.7, 0.94, 0.62, 0.8, 2.2],
    [5.2, 1.84, 1.28, 0.98, 1.05, 2.3], [4.6, 1.96, 1.54, 1.28, 1.24, 2.35], [3.8, 2.04, 1.74, 1.45, 1.37, 2.4], [2.6, 2.06, 1.82, 1.49, 1.41, 2.45],
    [-1.6, 2.06, 1.82, 1.49, 1.41, 2.45], [-2.4, 2.1, 1.81, 1.46, 1.4, 2.5], [-3.6, 2.44, 1.76, 1.14, 0.93, 2.8], [-4.9, 2.92, 1.64, 0.7, 0.66, 3],
    [-6.0, 3.3, 1.42, 0.34, 0.4, 3], [-6.35, 3.36, 1.2, 0.2, 0.24, 2.6], [-6.4, 3.36, 0.03, 0.03, 0.03, 2],
  ]);
  cab.skin(20);
  g.mat(MAT.PAINT, PAINT_LO); g.mirror(() => cab.rect(-2.3, 4.3, 2.35, PI, 0.012, 6, 3));                     // darker belly pan
  g.mat(MAT.FLAT, 0x35383a).mirror(() => cab.rect(6.36, 6.4, 0, PI, 0.02, 1, 10));                            // radome joint
  g.mat(MAT.FLAT, 0x3b3f42).mirror(() => cab.panel([5.72, 0], [6.3, 0], [6.3, 0.62], [5.62, 0.95], 0.014, 2, 3)); // anti-glare panel on the bill

  // cockpit glass: frame first, panes on top
  g.mirror(() => {
    g.mat(MAT.FLAT, 0x33373a);
    cab.panel([4.12, 0], [5.68, 0], [5.6, 0.98], [4.22, 0.86], 0.016, 5, 4);
    cab.panel([4.0, 0.98], [5.5, 1.02], [5.34, 1.62], [3.92, 1.62], 0.016, 4, 3);
    cab.panel([5.0, 1.84], [5.92, 1.74], [5.92, 2.5], [5.12, 2.44], 0.016, 3, 3);
    g.mat(MAT.GLASS, GLASS);
    cab.panel([4.42, 0.05], [5.6, 0.05], [5.5, 0.88], [4.46, 0.78], 0.034, 4, 4);
    cab.rect(4.18, 4.36, 0.08, 0.72, 0.034, 1, 3);                                                              // eyebrow windows
    cab.panel([4.78, 1.06], [5.44, 1.1], [5.28, 1.56], [4.72, 1.56], 0.034, 2, 2);
    cab.panel([4.08, 1.04], [4.7, 1.06], [4.64, 1.56], [4.0, 1.56], 0.034, 2, 2);
    cab.panel([5.08, 1.9], [5.85, 1.81], [5.85, 2.42], [5.18, 2.38], 0.034, 2, 2);
    // wipers
    const a = cab.at(5.6, 0.16, 0.06), b = cab.at(4.85, 0.42, 0.06);
    g.mat(MAT.METAL, DARK); bar(g, a, b, 0.018);
    // cockpit door
    g.mat(MAT.FLAT, SEAM); cab.rect(3.86, 3.89, 0.95, 2.3, 0.014, 1, 5); cab.rect(3.86, 5.0, 2.27, 2.3, 0.014, 4, 1);
    g.mat(MAT.METAL, STEEL).box(1.72, 1.86, 4.1, 0.05, 0.05, 0.2);
  });

  // cabin sides: gunner's hatch, big sliding door on its rails, portholes
  g.mirror(() => {
    g.mat(MAT.FLAT, PAINT_LO); cab.rect(2.98, 3.78, 1.0, 1.72, 0.014, 2, 3);
    g.mat(MAT.FLAT, 0x0e1011); cab.rect(3.06, 3.7, 1.06, 1.66, 0.026, 2, 3);
    g.mat(MAT.FLAT, SEAM);
    cab.rect(-0.96, -0.92, 0.92, 2.34, 0.018, 1, 5); cab.rect(1.02, 1.06, 0.92, 2.34, 0.018, 1, 5); cab.rect(-0.96, 1.06, 2.3, 2.34, 0.018, 2, 1); cab.rect(-0.96, 1.06, 0.92, 0.95, 0.018, 2, 1);
    g.mat(MAT.FLAT, PAINT_LO); cab.rect(-0.92, 1.02, 0.95, 2.3, 0.012, 2, 5);
    g.mat(MAT.FLAT, ORANGE); for (let i = 0; i < 6; i++) cab.rect(-0.86 + i * 0.32, -0.7 + i * 0.32, 2.2, 2.28, 0.022, 1, 1);   // door sill stripes
   
    g.mat(MAT.METAL, STEEL); bar(g, cab.at(-2.3, 0.9, 0.05), cab.at(1.1, 0.9, 0.05), 0.035); bar(g, cab.at(-2.3, 2.36, 0.04), cab.at(1.1, 2.36, 0.04), 0.03);
    g.box(1.86, 1.75, 0.82, 0.07, 0.24, 0.08);
    for (const z of [2.42, 1.6, 0.5, -0.4, -1.5]) {
      g.mat(MAT.FLAT, 0x33373a); cab.port(z, 1.24, 0.31, 0.235, 0.016); g.mat(MAT.GLASS, GLASS); cab.port(z, 1.24, 0.24, 0.18, 0.034);
    }
    g.mat(MAT.FLAT, DARK); for (let i = 0; i < 4; i++) cab.rect(-1.98 - i * 0.12, -1.92 - i * 0.12, 1.0, 1.24, 0.018, 1, 1);
    // step
    g.mat(MAT.METAL, STEEL).box(1.6, 0.8, 0.05, 0.36, 0.05, 1.7).box(1.36, 0.84, -0.6, 0.6, 0.07, 0.07).box(1.36, 0.84, 0.7, 0.6, 0.07, 0.07);
    // boarding chevron, point forward
    g.mat(MAT.FLAT, ORANGE);
    cab.panel([-2.95, 1.05], [-2.62, 1.05], [-2.18, 1.5], [-2.51, 1.5], 0.022, 2, 3); cab.panel([-2.51, 1.5], [-2.18, 1.5], [-2.62, 1.95], [-2.95, 1.95], 0.022, 2, 3);
  });

  // loading ramp: a ribbed slab let into the upswept belly, hinge at its foot, hydraulic arms and lamps either side
  {
    const lo: V = [0, 0.86, -2.55], hi: V = [0, 2.86, -6.02], len = Math.hypot(hi[1] - lo[1], hi[2] - lo[2]), rx = Math.atan2(hi[1] - lo[1], lo[2] - hi[2]);
    g.push(0, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, rx);
    g.mat(MAT.FLAT, SEAM).box(0, -0.0, 0, 2.62, 0.16, len + 0.1);
    g.mat(MAT.PAINT, PAINT_HI).box(0, -0.07, 0, 2.4, 0.12, len - 0.1, { bevel: 0.03 });
    g.mat(MAT.PAINT, PAINT_LO); for (let i = 0; i < 6; i++) g.box(0, -0.15, -len / 2 + 0.45 + i * 0.58, 2.2, 0.06, 0.12);
    g.mat(MAT.FLAT, ORANGE); for (const x of [-1.12, 1.12]) g.box(x, -0.135, 0, 0.1, 0.02, len - 0.4);
    g.mat(MAT.METAL, STEEL).cyl(0, -0.02, len / 2, 0.1, 0.1, 2.5, 'x', 8);
    g.pop();
    g.mirror(() => {
      g.mat(MAT.METAL, 0x8a8d8c); bar(g, [1.42, 1.5, -3.2], [1.4, 2.62, -5.1], 0.055); g.mat(MAT.METAL, STEEL); bar(g, [1.44, 1.35, -2.95], [1.42, 1.95, -3.95], 0.085);
      g.mat(MAT.LIGHT, 0xf2e6c4).sphere(1.3, 3.12, -6.2, 0.08, 0.08, 0.06, 6, 4);
    });
  }

  // ---- spine: turbine house along the roof, feeding both wings ---------------------------------------------------
  const eng = new Body(g.mat(MAT.PAINT, PAINT), [
    [3.75, 3.4, 0.5, 0.12, 0.3, 2.6], [3.3, 3.46, 0.88, 0.36, 0.4, 2.8], [2.2, 3.5, 1.02, 0.5, 0.5, 2.8], [-0.9, 3.5, 0.94, 0.5, 0.5, 2.8],
    [-4.2, 3.5, 0.96, 0.46, 0.5, 2.8], [-5.6, 3.5, 0.72, 0.3, 0.4, 2.4], [-6.5, 3.46, 0.3, 0.16, 0.24, 2],
  ]);
  eng.skin(14);
  g.mirror(() => {
    // twin intake scoops ahead of the front wing, hot slots behind the rear one
    g.mat(MAT.PAINT, PAINT_HI).box(0.48, 3.86, 3.0, 0.78, 0.44, 1.0, { bevel: 0.08, taper: [0.8, 0.8], shear: [0, -0.1] }).mat(MAT.FLAT, DARK).box(0.48, 3.84, 3.48, 0.58, 0.28, 0.06);
    g.push(0.42, 3.86, -5.15, 0.25).mat(MAT.METAL, 0x2a2725).box(0, 0, 0, 0.56, 0.3, 0.9, { bevel: 0.05 }).mat(MAT.LIGHT, GLOW).box(0, 0, -0.455, 0.42, 0.17, 0.02).pop();
    g.mat(MAT.FLAT, DARK); for (let i = 0; i < 5; i++) eng.rect(0.6 - i * 0.2, 0.7 - i * 0.2, 0.75, 1.15, 0.018, 1, 1);
    g.mat(MAT.FLAT, SEAM); for (const z of [1.2, -0.9, -2.3]) eng.rect(z, z + 0.03, 0, 1.6, 0.014, 1, 4); eng.rect(-2.3, 1.2, 0.6, 0.63, 0.014, 2, 1);
    // flare boxes
    g.push(1.02, 3.6, -1.7, 0, 0, -0.5).mat(MAT.METAL, STEEL).box(0, 0, 0, 0.3, 0.26, 0.5).mat(MAT.FLAT, 0x9a9484);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const y = -0.1 + i * 0.12, z = -0.2 + j * 0.15; g.quad([0.153, y, z], [0.153, y + 0.08, z], [0.153, y + 0.08, z + 0.1], [0.153, y, z + 0.1]); } g.pop();
  });
  // recognition chevrons across the spine: read from above
  g.mat(MAT.FLAT, ORANGE).mirror(() => { for (const z of [-0.1, -0.75]) eng.panel([z, 0], [z - 0.3, 0], [z - 0.85, 1.2], [z - 0.55, 1.2], 0.022, 1, 4); });

  // ---- high wings, front and rear, out to the tilt bearings -------------------------------------------------------
  g.mirror(() => {
    for (const [z, k, sw] of [[FRONT[2] - SHIFT, 1, 0.12], [REAR[2] - SHIFT, 1, -0.12]]) {
      const S = (x: number, y: number, c: number, t: number, o: number): V[] => [[x, y, z + c * 0.5 + o], [x, y + t, z + c * 0.18 + o], [x, y + t * 0.4, z - c * 0.5 + o], [x, y - t * 0.5, z - c * 0.5 + o], [x, y - t, z + c * 0.18 + o]];
      const a = S(0.7, 3.66, 2.1 * k, 0.27, -sw), b = S(2.52, FRONT[1], 1.35, 0.21, 0);
      g.mat(MAT.PAINT, PAINT); for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; g.quad(a[i], b[i], b[j], a[j]); }
      g.tri(b[0], b[4], b[1]).quad(b[1], b[4], b[3], b[2]);
      g.mat(MAT.FLAT, SEAM).box(1.85, 3.72, z - 0.5, 1.1, 0.02, 0.035);
      g.mat(MAT.METAL, STEEL).cyl(2.56, FRONT[1], z, 0.36, 0.32, 0.24, 'x', 12);
      g.mat(MAT.PAINT, PAINT_LO); bar(g, [1.66, 2.75, z - 0.1], [2.38, 3.42, z], 0.085);                         // brace
    }
  });

  // ---- stub V-tail -------------------------------------------------------------------------------------------------
  g.mirror(() => {
    g.push(0.95, 3.4, 0, 0, 0, -0.62);
    g.mat(MAT.PAINT, PAINT).profile([[-5.2, 0], [-6.35, 1.75], [-7.2, 1.75], [-6.7, 0]], 0, 0.18, { inset: (_z, y) => y > 1 ? 0.05 : 0 });
    g.mat(MAT.PAINT, PAINT_HI).box(0, 1.78, -6.8, 0.16, 0.1, 0.95, { bevel: 0.04 });
    g.mat(MAT.FLAT, ORANGE); for (const x of [-0.094, 0.094]) { const q: V[] = [[x, 1.0, -5.95], [x, 1.35, -6.2], [x, 1.35, -7.02], [x, 1.0, -6.92]]; if (x < 0) g.quad(q[0], q[1], q[2], q[3]).quad(q[3], q[2], q[1], q[0]); else g.quad(q[3], q[2], q[1], q[0]).quad(q[0], q[1], q[2], q[3]); }
    g.mat(MAT.LIGHT, 0xff3a24).sphere(0, 1.86, -7.0, 0.07, 0.07, 0.1, 6, 4);
    g.pop();
  });

  // ---- legs: four short braced struts out of armoured blisters, with broad pads --------------------------------------
  g.mirror(() => {
    for (const z of [2.75, -1.95]) {
      const pod = new Body(g.mat(MAT.PAINT, PAINT_LO), [[1.05, 0, 0.03, 0.03, 0.03, 2], [0.75, 0, 0.3, 0.26, 0.24, 2.4], [-0.75, 0, 0.3, 0.26, 0.24, 2.4], [-1.05, 0, 0.03, 0.03, 0.03, 2]]);
      g.push(1.6, 1.1, z); pod.skin(8); g.pop();
      g.mat(MAT.METAL, 0x55595b); bar(g, [1.66, 1.05, z], [2.0, 0.42, z], 0.13); g.mat(MAT.METAL, 0xa9adab); bar(g, [1.98, 0.46, z], [2.08, 0.14, z], 0.08);
      g.mat(MAT.METAL, STEEL); bar(g, [1.66, 1.0, z + 0.65], [2.03, 0.34, z + 0.05], 0.05); bar(g, [1.66, 1.0, z - 0.65], [2.03, 0.34, z - 0.05], 0.05);
      g.box(2.1, 0.08, z, 0.5, 0.16, 0.95, { bevel: 0.05, taper: [0.7, 0.8] });
    }
  });
  g.mat(MAT.LIGHT, 0xfff2d2).cyl(0, 0.76, 4.5, 0.09, 0.09, 0.08, 'z', 8);

  // ---- door gunners -------------------------------------------------------------------------------------------
  g.mirror(() => {
    g.push(0.2, 0.02, 0);
    g.mat(MAT.FABRIC, 0x4a4d4c).sphere(1.47, 2.03, 3.4, 0.24, 0.27, 0.25, 6, 4);
    g.mat(MAT.FLAT, 0x3a3e3f).sphere(1.55, 2.41, 3.42, 0.15, 0.16, 0.17, 7, 4).mat(MAT.GLASS, 0x15181a).sphere(1.62, 2.39, 3.42, 0.11, 0.08, 0.13, 6, 3);
    g.mat(MAT.METAL, STEEL); bar(g, [1.55, 1.62, 3.4], [1.86, 1.95, 3.4], 0.035);
    g.push(1.86, 2.02, 3.4, 0.1, GUN_YAW, 0).mat(MAT.METAL, 0x26282a).box(0, 0, 0, 0.12, 0.15, 0.5).cyl(0, 0.02, 0.58, 0.035, 0.03, 0.72, 'z', 6).mat(MAT.FLAT, 0x4d5144).box(0.14, -0.06, 0, 0.16, 0.2, 0.26).pop().pop();
  });

  // ---- sensors, aerials, lamps, clutter ---------------------------------------------------------------------------
  g.mat(MAT.METAL, STEEL).cyl(0, 0.93, 5.45, 0.13, 0.13, 0.16, 'y', 10).mat(MAT.PAINT, PAINT_LO).sphere(0, 0.78, 5.45, 0.21, 0.21, 0.21, 9, 5).mat(MAT.GLASS, 0x101417).cyl(0.06, 0.78, 5.63, 0.09, 0.09, 0.07, 'z', 8).cyl(-0.09, 0.8, 5.63, 0.05, 0.05, 0.06, 'z', 8);
  g.mirror(() => {
    g.mat(MAT.METAL, STEEL); const p = cab.at(6.1, 1.0); bar(g, p, [p[0] + 0.12, p[1] + 0.06, 6.2], 0.02); bar(g, [p[0] + 0.12, p[1] + 0.06, 6.15], [p[0] + 0.12, p[1] + 0.06, 6.65], 0.016);   // pitot
    const m = cab.at(5.75, 1.62, 0.03); g.mat(MAT.PAINT, PAINT_LO).box(m[0], m[1], m[2], 0.18, 0.18, 0.2, { ry: 0.7 }); g.mat(MAT.GLASS, 0x121517).sphere(m[0] + 0.08, m[1], m[2] + 0.09, 0.055, 0.055, 0.055, 6, 4);   // missile warner
    // rear-view mirrors for the sling load
    const q = cab.at(5.55, 2.0); bar(g, q, [q[0] + 0.2, q[1] - 0.12, 5.9], 0.016); g.box(q[0] + 0.24, q[1] - 0.14, 5.9, 0.17, 0.11, 0.03);
  });
  // blades, domes and beacons
  const blade = (y: number, z: number, h: number) => g.mat(MAT.FLAT, 0x2c2f31).box(0, y + h / 2, z, 0.035, h, 0.24, { taper: [0.7, 0.55], shear: [0, -0.1] });
  blade(3.98, -2.9, 0.42); blade(3.3, 4.25, 0.3);
  g.push(0, 0.68, 1.6, 0, 0, PI); blade(0, 0, 0.26); blade(0, -2.4, 0.26); g.pop();
  g.mat(MAT.FLAT, 0xb9bbb4).sphere(0, 3.54, 3.35, 0.24, 0.11, 0.24, 10, 4);
  g.mat(MAT.LIGHT, 0xff3a24).sphere(0, 4.04, 1.9, 0.08, 0.09, 0.08, 6, 4).sphere(0, 0.65, 0.4, 0.09, 0.07, 0.09, 6, 4);
  g.mat(MAT.LIGHT, 0xff3a24).sphere(1.86, 1.9, -2.2, 0.05, 0.05, 0.09, 6, 3).mat(MAT.LIGHT, 0x35e06a).sphere(-1.86, 1.9, -2.2, 0.05, 0.05, 0.09, 6, 3);
  // cargo hook, and a few oil-stained or replaced panels that differ from airframe to airframe
  g.mat(MAT.METAL, DARK).box(0, 0.6, -0.2, 0.12, 0.2, 0.16);
  for (let i = 0; i < 5; i++) { const z = -1.4 + r() * 4, a = (r() < 0.5 ? -1 : 1) * (1.72 + r() * 0.4); g.mat(MAT.PAINT, r() < 0.5 ? PAINT_LO : PAINT_HI); cab.rect(z, z + 0.25 + r() * 0.3, a, a + 0.14 + r() * 0.1, 0.015, 1, 1); }
  return g.pop();
}

/** Square bar between two points (cheap struts, rails, aerials). */
function bar(g: Geo, a: V, b: V, t: number) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(d[1] / l), Math.atan2(d[0], d[2]), 0).cyl(0, 0, 0, t, t, l, 'z', t > 0.05 ? 7 : t > 0.03 ? 5 : 3, t > 0.05).pop();
}

/** A blade along +Z: lens section with twist, droop and a swept tip. st = [radius, chord, sweep back, height, pitch] */
function bladeGeo(g: Geo, st: [number, number, number, number, number][], thick: number, body: number, tip: number) {
  const pt = (s: typeof st[number], u: number, h: number): V => { const c = Math.cos(s[4]), n = Math.sin(s[4]), x = u * s[1], y = h * thick * (s[1] / st[1][1]); return [x * c - y * n + s[2], x * n + y * c + s[3], s[0]]; };
  for (let i = 0; i < st.length - 1; i++) {
    const a = st[i], b = st[i + 1]; g.mat(i === st.length - 2 ? MAT.FLAT : MAT.METAL, i === st.length - 2 ? tip : body);
    // section: trailing edge (-x), crown, leading edge (+x), belly
    const S: [number, number][] = [[-0.6, 0], [0.12, 0.5], [0.4, 0], [0.12, -0.5]];
    for (let k = 0; k < 4; k++) { const p = S[k], q = S[(k + 1) % 4]; g.quad(pt(a, ...p), pt(b, ...p), pt(b, ...q), pt(a, ...q)); }
  }
  const e = st[st.length - 1], s = st[0];
  g.quad(pt(e, -0.6, 0), pt(e, 0.12, -0.5), pt(e, 0.4, 0), pt(e, 0.12, 0.5)); g.quad(pt(s, -0.6, 0), pt(s, 0.12, 0.5), pt(s, 0.4, 0), pt(s, 0.12, -0.5));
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

/** Left lift fan, thrusting straight down. Origin on the tilt axis at the middle of the duct; -X is inboard. */
function fanGeo(): Geo {
  const g = new Geo(), seg = 21;
  // closed outline of the duct, up the outside, over the rounded lip and down the bore: [radius, y]
  const o: [number, number][] = [[1.72, -0.62], [1.86, -0.2], [1.88, 0.25], [1.8, 0.5], [1.66, 0.52], [1.55, 0.3], [1.55, -0.38], [1.62, -0.62]];
  const N = o.map((p, i) => { const q = o[(i + 1) % o.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; });
  for (let i = 0; i < o.length; i++) for (let j = 0; j < seg; j++) {
    const P = (t: number, r: number, y: number): V => [Math.sin(t) * r, y, Math.cos(t) * r], a = (j / seg) * 2 * PI, b = ((j + 1) / seg) * 2 * PI, p = o[i], q = o[(i + 1) % o.length], na = P(a, N[i][0], N[i][1]), nb = P(b, N[i][0], N[i][1]);
    if (i === 6) g.mat(MAT.LIGHT, GLOW); else if (i > 3) g.mat(MAT.METAL, DARK); else if (i === 1 && j % 7 === 2) g.mat(MAT.FLAT, ORANGE); else g.mat(MAT.PAINT, i > 1 ? PAINT_HI : i ? PAINT : PAINT_LO);
    g.tri(P(a, ...p), P(b, ...p), P(b, ...q), na, nb, nb).tri(P(a, ...p), P(b, ...q), P(a, ...q), na, nb, na);
  }
  // motor pod on three vanes under the blades, burning at its foot
  g.mat(MAT.METAL, STEEL).cyl(0, -0.26, 0, 0.32, 0.4, 0.56, 'y', 12).mat(MAT.LIGHT, CORE).cyl(0, -0.58, 0, 0.22, 0.28, 0.12, 'y', 10);
  for (let i = 0; i < 3; i++) g.push(0, 0, 0, 0, (i / 3) * 2 * PI).mat(MAT.PAINT, PAINT_LO).box(-0.98, -0.3, 0, 1.22, 0.3, 0.12).pop();
  g.mat(MAT.PAINT, PAINT_LO).box(-1.84, 0, 0, 0.3, 0.6, 1.1, { bevel: 0.1 });                                       // bearing block
  g.mat(MAT.PAINT, PAINT_LO).box(1.88, -0.02, 0, 0.22, 0.44, 1.5, { bevel: 0.08 }).mat(MAT.LIGHT, 0xff3a24).box(2.0, 0.02, 0.3, 0.03, 0.08, 0.2);
  return g;
}

/** Fan blades, spinning about Y. */
function spinGeo(): Geo {
  const g = new Geo().mat(MAT.METAL, 0x4a4d50).cyl(0, 0, 0, 0.32, 0.3, 0.14, 'y', 10).mat(MAT.METAL, 0x8a8e8d).cyl(0, 0.15, 0, 0.29, 0.1, 0.17, 'y', 10);
  for (let i = 0; i < 6; i++) { g.push(0, 0, 0, 0, (i / 6) * 2 * PI, 0); bladeGeo(g, [[0.24, 0.3, 0, 0, 0.6], [0.8, 0.46, 0, 0, 0.42], [1.3, 0.46, -0.03, 0, 0.3], [1.49, 0.4, -0.08, 0, 0.26]], 0.06, 0x2b2e31, 0xb5862f); g.pop(); }
  return g;
}

/** Tilt axes of the left-hand fans in hull space. */
const FRONT: V = [4.6, 3.6, 3.3], REAR: V = [4.6, 3.6, -3.9];
/** Slides the airframe forward so the whole machine, tail included, balances about the origin. */
const SHIFT = 0.8;
const GUN_YAW = 1.15;

export const models: Record<string, (r: () => number) => Model> = {
  blackhawk_e: r => {
    const fan = fanGeo(), spin = spinGeo(), reach = 1.0, mx = 2.06 + Math.sin(GUN_YAW) * reach, mz = SHIFT + 3.4 + Math.cos(GUN_YAW) * reach;
    return {
      parts: [
        { name: 'hull', geo: hullGeo(r) },
        ...([['L', 1, FRONT], ['R', -1, FRONT], ['BL', 1, REAR], ['BR', -1, REAR]] as const).flatMap(([n, s, p]) => [
          { name: `fan${n}`, geo: s > 0 ? fan : flip(fan), pivot: [p[0] * s, p[1], p[2]] as V, parent: 'hull' },
          { name: `rot${n}`, geo: s > 0 ? spin : flip(spin), pivot: [0, 0.16, 0] as V, parent: `fan${n}` },
        ]),
      ],
      muzzles: [{ part: 'hull', at: [mx, 1.96, mz] }, { part: 'hull', at: [-mx, 1.96, mz] }],
      exhaust: [0, 3.95, -5.7 + SHIFT],
    };
  },
};
