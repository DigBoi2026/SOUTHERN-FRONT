// Volk hover tank and the older Volk-M (Meridian Pact, fictional). The Volk stands on four swivelling jets, the Volk-M rides on four ducted fans and a skirt;
// both carry a twin-rail railgun.
// The idea: a long, empty slab of hull with the crew buried in the bow, and a low faceted block of a turret pushed right to the back.
import { Geo, MAT, type Model, type Rand } from '../render/kit';
import { JETGEAR, bells, shoulder } from '../render/jetgear';
import { duct } from './v-m113';

export const budget = 7500;

type V = [number, number, number];
type Quad = [V, V, V, V];

const PAINT = 0x6d6f70, PALE = 0x7b7d7c, DARK = 0x5a5c5d, PIT = 0x2a2b2b, STEEL = 0x44464a, ORANGE = 0xe0672a;

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const lerp = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const shade = (hex: number, k: number) => [16, 8, 0].reduce((o, s) => o | (Math.max(0, Math.min(255, Math.round(((hex >> s) & 255) * k))) << s), 0);

/** Convex solid through a stack of rings that share a point count. */
function loft(g: Geo, rings: V[][]) {
  const all = rings.flat(), c = all.reduce<V>((s, p) => [s[0] + p[0] / all.length, s[1] + p[1] / all.length, s[2] + p[2] / all.length], [0, 0, 0]);
  const tri = (a: V, b: V, d: V) => { const n = cross(sub(b, a), sub(d, a)), o = sub(a, c); if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) g.tri(a, d, b); else g.tri(a, b, d); };
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < rings[k].length; i++) {
    const j = (i + 1) % rings[k].length, a = rings[k][i], b = rings[k][j], d = rings[k + 1][j], e = rings[k + 1][i];
    tri(a, b, d); tri(a, d, e);
  }
  for (const r of [rings[0], rings[rings.length - 1]]) for (let i = 1; i < r.length - 1; i++) tri(r[0], r[i], r[i + 1]);
}
/** Mirrored ring from its +X half, listed front to back. */
const ring = (y: number, half: [number, number][]): V[] => [...half.map(([x, z]): V => [x, y, z]), ...[...half].reverse().map(([x, z]): V => [-x, y, z])];

/** Point on a quad (a, b along u; d above a along v), lifted off its surface. */
function on(q: Quad, u: number, v: number, lift: number): V {
  const n = cross(sub(q[1], q[0]), sub(q[3], q[0])), l = Math.hypot(...n), p = lerp(lerp(q[0], q[1], u), lerp(q[3], q[2], u), v);
  return [p[0] + (n[0] / l) * lift, p[1] + (n[1] / l) * lift, p[2] + (n[2] / l) * lift];
}
/** Raised block with bevelled shoulders covering part of a quad. */
function block(g: Geo, q: Quad, u0: number, v0: number, u1: number, v1: number, t: number, bev = 0.12) {
  const bu = (u1 - u0) * bev, bv = (v1 - v0) * bev;
  const a = [on(q, u0, v0, 0), on(q, u1, v0, 0), on(q, u1, v1, 0), on(q, u0, v1, 0)];
  const b = [on(q, u0 + bu, v0 + bv, t), on(q, u1 - bu, v0 + bv, t), on(q, u1 - bu, v1 - bv, t), on(q, u0 + bu, v1 - bv, t)];
  g.quad(b[0], b[1], b[2], b[3]);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(a[i], a[j], b[j], b[i]); }
}
/** Reactive armour: a grid of bricks. miss = share of bricks that have been spent, leaving a bare mount. */
function bricks(g: Geo, q: Quad, nu: number, nv: number, t: number, r: Rand, miss = 0, base = PAINT) {
  const gu = 0.07 / nu, gv = 0.07 / nv;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const gone = r() < miss, tone = r(), box = [i / nu + gu, j / nv + gv, (i + 1) / nu - gu, (j + 1) / nv - gv] as const;
    g.mat(MAT.PAINT, gone ? PIT : shade(base, 0.93 + tone * 0.16)); block(g, q, ...box, gone ? 0.012 : t, gone ? 0.05 : 0.1);
  }
}
/** Pact chevron, pointing along +u. */
function chevron(g: Geo, q: Quad, u: number, v: number, su: number, sv: number, lift: number) {
  g.mat(MAT.FLAT, ORANGE); const p = (x: number, y: number) => on(q, u + x * su, v + y * sv, lift);
  g.quad(p(-0.5, -0.5), p(-0.05, -0.5), p(0.5, 0), p(0.05, 0)); g.quad(p(0.05, 0), p(0.5, 0), p(-0.05, 0.5), p(-0.5, 0.5));
}

const ARC = 0x7cc4ff;
/** One side of the Volk's belly and jet shoulders at +X: hard armour with air under it, no skirt. */
function jetGear(g: Geo) {
  const J = JETGEAR.abrams_e;
  g.mat(MAT.PAINT, DARK).box(1.32, 0.8, -0.1, 0.72, 0.44, 7.0, { taper: [1.25, 1.02], bevel: 0.04 }).box(1.47, 0.98, -0.1, 0.66, 0.08, 7.3);
  g.mat(MAT.METAL, STEEL).box(1.18, 0.565, -0.1, 0.34, 0.05, 6.4);
  // cooling louvres low on the flank between the jets
  g.mat(MAT.FLAT, 0x121315).box(1.66, 0.79, -0.2, 0.05, 0.24, 3.4); g.mat(MAT.PAINT, PAINT); for (let i = 0; i < 12; i++) g.box(1.69, 0.79, -1.76 + i * 0.284, 0.04, 0.25, 0.09, { ry: 0.5 });
  for (const at of [J.front, J.rear]) shoulder(g, at, J, 1.72, { paint: PAINT, pale: PALE, dark: DARK });
}
/** One side of the Volk-M's lift gear at +X: a flexible skirt under the sponson, a glowing slot along its foot, and two ducted fans standing clear of the hull. */
function hoverGear(g: Geo) {
  g.mat(MAT.RUBBER, 0x1f2022).box(1.46, 0.66, -0.1, 0.62, 0.62, 7.2, { taper: [0.8, 1.02], bevel: 0.05 }); g.mat(MAT.PAINT, DARK).box(1.47, 0.96, -0.1, 0.66, 0.08, 7.3);
  g.mat(MAT.FLAT, 0x2b2d30); for (let i = 0; i < 9; i++) g.box(1.78, 0.62, -3.3 + i * 0.8, 0.05, 0.5, 0.06);
  g.mat(MAT.LIGHT, ARC).box(1.46, 0.33, -0.1, 0.4, 0.03, 6.6);
  for (const z of [2.55, -2.95]) {
    const R = 0.72, x = 2.02 + R * 0.62, y = 0.98;
    g.mat(MAT.PAINT, DARK).box(1.86, y, z, 0.5, 0.2, 0.7, { bevel: 0.04 });
    g.push(x, y, z); duct(g, R, 0.46, { paint: PAINT, pale: PALE, dark: DARK, blades: 7, seg: 16, tick: Math.PI / 2 }); g.pop();
  }
}
/** Slat screen standing off the +X side: horizontal bars on posts. */
function slats(g: Geo, x: number, y0: number, y1: number, z0: number, z1: number, n: number) {
  g.mat(MAT.METAL, STEEL); const m = (z0 + z1) / 2, L = z1 - z0;
  for (let i = 0; i < n; i++) g.box(x, y0 + ((y1 - y0) * i) / (n - 1), m, 0.05, 0.03, L);
  for (const z of [z0 + 0.06, m, z1 - 0.06]) g.box(x - 0.03, (y0 + y1) / 2, z, 0.05, y1 - y0, 0.05);
  for (const z of [z0 + 0.06, z1 - 0.06]) g.box(x - 0.13, y1 - 0.08, z, 0.24, 0.05, 0.05);
}
/** Sagging tow cable through points. */
function cable(g: Geo, pts: V[]) {
  g.mat(MAT.METAL, 0x37383a);
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], d = sub(b, a), l = Math.hypot(...d); g.push(...lerp(a, b, 0.5), -Math.asin(d[1] / l), Math.atan2(d[0], d[2])).cyl(0, 0, 0, 0.025, 0.025, l + 0.02, 'z', 5, false).pop(); }
}

const GLACIS: Quad = [[-1.5, 1.0, 3.98], [1.5, 1.0, 3.98], [1.5, 1.45, 2.0], [-1.5, 1.45, 2.0]];

function buildHull(reserve: boolean, r: Rand): Geo {
  const g = new Geo();
  // tub and sponsons: two slabs, one laid on the other
  g.mat(MAT.PAINT, DARK).profile([[-3.75, 0.62], [-3.2, 0.44], [2.95, 0.44], [3.92, 0.98], [-3.85, 1.04]], 0, 2.32);
  g.mat(MAT.PAINT, PAINT).profile([[3.98, 0.98], [3.86, 0.88], [3.6, 1.03], [-3.98, 1.03], [-4.0, 1.22], [-3.85, 1.52], [-0.1, 1.52], [2.0, 1.45]], 0, 3.52, { inset: (_z, y) => y > 1.4 ? 0.2 : 0 });
  g.mirror(() => (reserve ? hoverGear(g) : jetGear(g)));

  // glacis: a bare central spine between two fields of reactive bricks
  const L: Quad = [on(GLACIS, 0.56, 0.05, 0), on(GLACIS, 1.02, 0.05, 0), on(GLACIS, 1.0, 0.94, 0), on(GLACIS, 0.56, 0.94, 0)];
  g.mirror(() => bricks(g, L, 4, 5, 0.085, r, reserve ? 0.12 : 0, reserve ? PAINT : PALE));
  g.mat(MAT.PAINT, DARK); block(g, GLACIS, 0.455, 0.05, 0.545, 0.94, 0.05, 0.2);
  chevron(g, [on(GLACIS, 0.545, 0.5, 0), on(GLACIS, 0.545, 0.95, 0), on(GLACIS, 0.455, 0.95, 0), on(GLACIS, 0.455, 0.5, 0)], 0.5, 0.5, -0.5, -0.72, 0.056);
  // lower bow plate: dozer blade folded flat
  g.mat(MAT.PAINT, shade(DARK, 0.92)).box(0, 0.7, 3.53, 2.2, 0.5, 0.07, { rx: 1.06 });
  g.mat(MAT.METAL, 0x8a8b89).box(0, 0.93, 3.88, 2.2, 0.05, 0.08, { rx: 1.06 });
  g.mirror(() => {
    g.mat(MAT.METAL, STEEL).box(0.82, 0.78, 3.76, 0.1, 0.2, 0.2, { rx: 0.5 }).cyl(0.82, 0.76, 3.88, 0.07, 0.07, 0.05, 'x', 8);
    // mudguards, lamp blocks
    g.mat(MAT.PAINT, PAINT).box(1.46, 0.96, 3.88, 0.6, 0.05, 0.5, { rx: 0.45 }).mat(MAT.RUBBER, 0x1d1d1f).box(1.46, 0.72, 4.06, 0.58, 0.34, 0.03);
    g.mat(MAT.PAINT, DARK).box(1.5, 1.2, 3.55, 0.4, 0.2, 0.26, { taper: [0.85, 0.7], shear: [0, -0.04] });
    g.mat(MAT.LIGHT, 0xfff0cf).box(1.57, 1.19, 3.665, 0.17, 0.09, 0.03, { rx: -0.1 }); g.mat(MAT.LIGHT, 0xe88a2c).box(1.4, 1.19, 3.665, 0.08, 0.07, 0.03, { rx: -0.1 });
    g.mat(MAT.METAL, STEEL).box(1.5, 1.33, 3.6, 0.44, 0.03, 0.3).box(1.72, 1.24, 3.68, 0.03, 0.2, 0.03).box(1.28, 1.24, 3.68, 0.03, 0.2, 0.03);
  });

  // crew sit in the bow: two hatches (the reserve tank has only a driver), each with a fan of periscopes
  g.mat(MAT.PAINT, PALE).box(0, 1.52, 1.25, 2.3, 0.1, 1.15, { taper: [0.94, 0.88] });
  for (const x of reserve ? [0] : [-0.62, 0.62]) {
    g.mat(MAT.PAINT, DARK).cyl(x, 1.6, 1.15, 0.36, 0.33, 0.09, 'y', 8).mat(MAT.PAINT, PALE).box(x, 1.66, 1.13, 0.42, 0.05, 0.42, { taper: [0.8, 0.8] }).mat(MAT.METAL, STEEL).box(x, 1.7, 1.02, 0.18, 0.03, 0.04);
    for (const i of [-1, 0, 1]) { g.push(x + i * 0.26, 1.61, 1.6 - Math.abs(i) * 0.07, 0, i * 0.45, 0).mat(MAT.PAINT, DARK).box(0, 0, 0, 0.2, 0.12, 0.13, { taper: [0.9, 0.7], shear: [0, -0.02] }).mat(MAT.GLASS, 0x20343a).box(0, 0.01, 0.055, 0.15, 0.06, 0.03, { rx: -0.15 }).pop(); }
  }
  if (reserve) g.mat(MAT.PAINT, DARK).box(-0.72, 1.6, 1.2, 0.6, 0.14, 0.7, { bevel: 0.02 }).box(0.72, 1.6, 1.2, 0.6, 0.14, 0.7, { bevel: 0.02 });
  // splash board
  g.mat(MAT.PAINT, DARK).box(0.6, 1.51, 2.0, 1.25, 0.13, 0.05, { ry: 0.16, rx: -0.3 }).box(-0.6, 1.51, 2.0, 1.25, 0.13, 0.05, { ry: -0.16, rx: -0.3 });

  // turret ring plinth and engine deck
  g.mat(MAT.PAINT, DARK).cyl(0, 1.54, -1.55, 1.2, 1.14, 0.08, 'y', 16);
  g.mat(MAT.PAINT, PAINT).box(0, 1.56, -3.42, 2.7, 0.1, 0.72, { taper: [0.95, 0.9] });
  for (const x of [-0.85, 0, 0.85]) { g.mat(MAT.FLAT, PIT).box(x, 1.615, -3.42, 0.72, 0.012, 0.52); g.mat(MAT.PAINT, DARK); for (let i = 0; i < 4; i++) g.box(x, 1.63, -3.62 + i * 0.135, 0.72, 0.02, 0.07, { rx: 0.5 }); }
  // stern: slab plate, lamps, exhaust, hooks, chevron
  g.mat(MAT.PAINT, DARK).box(0, 0.83, -3.84, 2.2, 0.4, 0.1, { rx: -0.12 });
  g.mirror(() => {
    g.mat(MAT.LIGHT, 0xc8261c).box(1.56, 1.2, -4.0, 0.14, 0.07, 0.04); g.mat(MAT.METAL, STEEL).box(0.8, 0.72, -3.92, 0.1, 0.2, 0.16).cyl(0.8, 0.72, -4.0, 0.07, 0.07, 0.05, 'x', 8);
    g.mat(MAT.RUBBER, 0x1d1d1f).box(1.46, 0.83, -4.0, 0.58, 0.36, 0.03);
  });
  g.mat(MAT.METAL, 0x3a322c).box(1.0, 1.16, -4.06, 0.7, 0.2, 0.2, { taper: [0.9, 0.7], shear: [0, 0.03] }).mat(MAT.FLAT, 0x121212).box(1.0, 1.15, -4.165, 0.58, 0.12, 0.012);
  if (!reserve) chevron(g, [[-0.2, 1.05, -4.02], [-1.0, 1.05, -4.02], [-1.0, 1.4, -4.02], [-0.2, 1.4, -4.02]], 0.5, 0.45, 0.34, 0.6, 0.02);

  // flanks
  const step = 0.98, zf = 3.3;
  g.mirror(() => {
    if (!reserve) {
      // five thick leaning armour slabs, each carrying six bricks, then open slats over the drive
      for (let i = 0; i < 5; i++) {
        const z = zf - step * (i + 0.5); g.mat(MAT.PAINT, shade(PAINT, 0.9)).box(1.77, 1.04, z, 0.13, 0.66, step - 0.05, { taper: [1, 0.96], shear: [-0.08, 0] });
        const a = z + step / 2 - 0.06, b = z - step / 2 + 0.06, q: Quad = [[1.84, 0.76, a], [1.84, 0.76, b], [1.77, 1.34, b], [1.77, 1.34, a]];
        bricks(g, q, 3, 2, 0.1, r, 0, i < 3 ? PALE : PAINT);
      }
      g.mat(MAT.RUBBER, 0x232325).box(1.8, 0.68, zf - step * 2.5, 0.03, 0.14, step * 5 - 0.1);
      slats(g, 1.9, 0.74, 1.4, -3.85, -1.72, 7);
    } else {
      // reserve: thin plate skirts, one panel lost, a few bricks bolted along the front half
      for (let i = 0; i < 6; i++) {
        const z = zf - step * 1.18 * (i + 0.5) + 0.1; if (i === 4) continue;
        g.mat(MAT.PAINT, shade(PAINT, 0.88 + r() * 0.12)).box(1.78, 1.03, z, 0.04, 0.58, step * 1.18 - 0.05);
        if (i < 3) bricks(g, [[1.8, 0.86, z + 0.5], [1.8, 0.86, z - 0.5], [1.8, 1.3, z - 0.5], [1.8, 1.3, z + 0.5]], 3, 2, 0.07, r, 0.16);
      }
    }
    // fender stowage beside the turret, low enough for it to swing over
    g.mat(MAT.PAINT, DARK).box(1.33, 1.51, 0.35, 0.4, 0.18, 0.95, { taper: [0.92, 0.96] });
  });

  if (reserve) {
    // long-range fuel drums and unditching beam: the reserve tank's stern signature
    g.mirror(() => {
      g.mat(MAT.PAINT, PALE).cyl(0.78, 1.62, -4.2, 0.29, 0.29, 1.3, 'x', 14);
      g.mat(MAT.PAINT, DARK); for (const x of [0.4, 1.16]) g.cyl(x, 1.62, -4.2, 0.305, 0.305, 0.06, 'x', 14);
      g.mat(MAT.METAL, STEEL); for (const x of [0.4, 1.16]) g.box(x, 1.36, -4.1, 0.06, 0.1, 0.5, { rx: 0.25 });
    });
    g.mat(MAT.TIMBER, 0x6a5440).cyl(0, 0.96, -4.14, 0.12, 0.13, 2.7, 'x', 8);
  }
  g.mirror(() => cable(g, [[1.28, 1.49, 1.96], [1.44, 1.5, 1.5], [1.34, 1.52, 0.8]]));
  cable(g, [[-1.34, 1.54, -0.1], [-1.48, 1.54, -0.9], [-1.42, 1.54, -2.3], [-1.2, 1.56, -2.9]]);
  return g;
}

function buildTurret(reserve: boolean, r: Rand): Geo {
  const g = new Geo().mat(MAT.PAINT, PAINT);
  // [x, z] of the +X half, front to back, at the base, the belt and the roof
  const base: [number, number][] = [[0.6, 1.12], [1.12, 0.5], [1.16, -1.25], [0.8, -1.72]];
  const belt: [number, number][] = reserve ? [[0.62, 1.3], [1.24, 0.55], [1.26, -1.2], [0.85, -1.75]] : [[0.62, 1.5], [1.44, 0.55], [1.46, -1.35], [0.98, -2.0]];
  const roof: [number, number][] = reserve ? [[0.44, 0.62], [0.88, 0.2], [0.9, -1.05], [0.62, -1.45]] : [[0.46, 0.55], [0.98, 0.12], [1.02, -1.3], [0.74, -1.72]];
  const yb = 0.3, yt = reserve ? 0.74 : 0.8;
  loft(g, [ring(0.05, base), ring(yb, belt), ring(yt, roof)]);
  const q = (i: number): Quad => [[belt[i][0], yb, belt[i][1]], [belt[i + 1][0], yb, belt[i + 1][1]], [roof[i + 1][0], yt, roof[i + 1][1]], [roof[i][0], yt, roof[i][1]]];
  g.mirror(() => {
    // cheek and flank facets
    bricks(g, q(0), 3, 2, 0.09, r, reserve ? 0.1 : 0, PALE);
    const s = q(1), front: Quad = [on(s, 0.02, 0.06, 0), on(s, 0.4, 0.06, 0), on(s, 0.4, 0.94, 0), on(s, 0.02, 0.94, 0)];
    bricks(g, front, 3, 2, 0.08, r, reserve ? 0.15 : 0);
    g.mat(MAT.PAINT, DARK); block(g, s, 0.45, 0.1, 0.96, 0.9, 0.05, 0.06);
    // chevron points towards the gun
    chevron(g, s, 0.7, 0.5, -0.3, -0.62, 0.056);
    // rear quarter: vents
    g.mat(MAT.PAINT, DARK); block(g, q(2), 0.12, 0.15, 0.88, 0.85, 0.035, 0.1);
  });
  g.mat(MAT.METAL, STEEL).box(0, 0.03, -0.1, 1.9, 0.12, 1.9, { bevel: 0.3 });

  // stepped upper slab, offset like a poured block, leaving a slot for the gun
  if (!reserve) {
    loft(g.mat(MAT.PAINT, PALE), [ring(yt, [[0.78, 0.02], [0.86, -0.15], [0.86, -1.2], [0.6, -1.6]]), ring(yt + 0.14, [[0.6, -0.12], [0.72, -0.25], [0.74, -1.12], [0.5, -1.45]])]);
    // panoramic sight tower
    g.mat(MAT.PAINT, DARK).box(-0.44, 1.02, -0.45, 0.4, 0.18, 0.42, { taper: [0.8, 0.8] }).mat(MAT.PAINT, PAINT).box(-0.44, 1.27, -0.44, 0.34, 0.36, 0.36, { bevel: 0.05 }).mat(MAT.GLASS, 0x2b5866).box(-0.44, 1.3, -0.255, 0.22, 0.2, 0.02);
    // gunner's sight housing in the roof edge
    g.mat(MAT.PAINT, DARK).box(0.42, 0.96, 0.08, 0.36, 0.26, 0.5, { taper: [0.9, 0.8], shear: [0, -0.05] }).mat(MAT.GLASS, 0x2b5866).box(0.42, 0.96, 0.31, 0.24, 0.14, 0.03, { rx: -0.27 });
    // blow-off panels and hard-kill launcher tubes slung under the belt
    g.mat(MAT.PAINT, DARK).box(-0.32, yt + 0.155, -1.05, 0.5, 0.03, 0.5).box(0, yt + 0.155, -1.32, 0.9, 0.03, 0.12);
    g.mirror(() => {
      for (let i = 0; i < 4; i++) { const t = 0.16 + i * 0.22, p = lerp([0.68, 0.2, 1.36], [1.36, 0.2, 0.56], t); g.push(p[0], 0.16, p[2], 0.1, 0.62 + i * 0.12, 0).mat(MAT.METAL, 0x3c3e41).cyl(0, 0, 0.03, 0.075, 0.075, 0.42, 'z', 8).mat(MAT.FLAT, 0x111112).cyl(0, 0, 0.243, 0.052, 0.052, 0.008, 'z', 6).pop(); }
      // radar plates on the flanks
      g.push(1.12, 0.62, -1.56, -0.3, 2.3, 0).mat(MAT.FLAT, 0x3a3c3d).box(0, 0.1, 0, 0.3, 0.26, 0.05).pop();
      // vertical smoke mortars in two rows at the shoulder
      g.push(0.88, yt + 0.07, -1.36).mat(MAT.PAINT, DARK).box(0, 0, 0, 0.24, 0.18, 0.44, { rz: -0.3 }); g.mat(MAT.FLAT, 0x151516); for (let i = 0; i < 6; i++) g.cyl((i % 2) * 0.1 - 0.02, 0.095 - (i % 2) * 0.03, -0.14 + (i >> 1) * 0.14, 0.036, 0.036, 0.03, 'y', 6); g.pop();
    });
  } else {
    // crewed turret: low cupola, loader's hatch, open machine gun, searchlight
    g.mat(MAT.PAINT, DARK).cyl(-0.42, yt + 0.09, -0.5, 0.42, 0.36, 0.2, 'y', 10).mat(MAT.PAINT, PALE).cyl(-0.42, yt + 0.21, -0.5, 0.29, 0.24, 0.06, 'y', 8);
    g.mat(MAT.GLASS, 0x20343a); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.62; g.box(-0.42 + Math.sin(a) * 0.385, yt + 0.12, -0.5 + Math.cos(a) * 0.385, 0.16, 0.08, 0.05, { ry: a }); }
    g.mat(MAT.PAINT, DARK).cyl(0.42, yt + 0.03, -0.55, 0.32, 0.3, 0.07, 'y', 8).mat(MAT.PAINT, PALE).box(0.42, yt + 0.08, -0.55, 0.36, 0.05, 0.4, { taper: [0.8, 0.8] });
    g.push(-0.42, yt + 0.24, -0.1, -0.08, -0.1, 0).mat(MAT.METAL, 0x333538).box(0, 0.06, 0, 0.07, 0.24, 0.08).box(0, 0.2, 0, 0.12, 0.14, 0.6).cyl(0, 0.22, 0.75, 0.03, 0.026, 0.95, 'z', 6).cyl(0, 0.22, 1.2, 0.045, 0.045, 0.12, 'z', 6).mat(MAT.PAINT, DARK).box(0.17, 0.17, 0.02, 0.2, 0.2, 0.28).pop();
    g.push(0.62, yt + 0.02, 0.32).mat(MAT.PAINT, DARK).box(0, 0.05, -0.05, 0.12, 0.2, 0.12).cyl(0, 0.2, 0, 0.19, 0.21, 0.26, 'z', 10).mat(MAT.GLASS, 0x5a7078).cyl(0, 0.2, 0.135, 0.18, 0.18, 0.012, 'z', 10).pop();
    // smoke dischargers on the flank and a snorkel tube across the back
    g.mirror(() => { for (let i = 0; i < 4; i++) g.push(1.3, 0.4, 0.42 - i * 0.17, -0.55, 0.45, 0).mat(MAT.METAL, 0x3c3e41).cyl(0, 0, 0.06, 0.055, 0.055, 0.3, 'z', 8).pop(); });
    g.mat(MAT.PAINT, PALE).cyl(0, 0.62, -1.72, 0.13, 0.13, 1.5, 'x', 10);
  }

  // bustle basket with folded nets and crates
  const zb = reserve ? -1.72 : -1.92, w = reserve ? 0.8 : 0.92;
  g.mat(MAT.METAL, STEEL); for (const y of [0.2, 0.36, 0.52]) g.box(0, y, zb - 0.42, w * 2, 0.03, 0.03).box(w, y, zb - 0.2, 0.03, 0.03, 0.46).box(-w, y, zb - 0.2, 0.03, 0.03, 0.46);
  for (const x of [-1, -0.33, 0.33, 1]) g.box(x * w, 0.36, zb - 0.42, 0.03, 0.34, 0.03);
  g.box(0, 0.19, zb - 0.2, w * 2, 0.02, 0.44);
  g.mat(MAT.FABRIC, 0x55574a).cyl(-0.3, 0.36, zb - 0.22, 0.15, 0.15, 0.95, 'x', 8).mat(MAT.PAINT, DARK).box(0.52, 0.34, zb - 0.22, 0.46, 0.28, 0.34, { bevel: 0.02 });

  // aerials and wind mast
  g.mat(MAT.METAL, 0x26272a);
  for (const [x, h] of reserve ? [[0.7, 1.3]] : [[0.62, 1.25], [-0.62, 0.95]]) g.cyl(x, yt + 0.1, roof[3][1] + 0.16, 0.05, 0.035, 0.2, 'y', 6).push(x, yt + 0.18, roof[3][1] + 0.16, -0.1).cyl(0, h / 2, 0, 0.014, 0.006, h, 'y', 4).pop();
  // roof chevron so the tank reads from the air
  const yr = reserve ? yt : yt + 0.14, zc = reserve ? -1.12 : -0.5, xr = 0;
  chevron(g, [[xr - 0.25, yr, zc - 0.25], [xr - 0.25, yr, zc + 0.25], [xr + 0.25, yr, zc + 0.25], [xr + 0.25, yr, zc - 0.25]], 0.5, 0.5, 1, reserve ? 1 : 0.8, 0.01);
  return g;
}

/** Pivot is the trunnion. Returns the barrel length from it. */
function buildGun(g: Geo, reserve: boolean): number {
  const hex = (z: number, w: number, h: number): V[] => [[w * 0.55, h, z], [w, h * 0.25, z], [w * 0.8, -h, z], [-w * 0.8, -h, z], [-w, h * 0.25, z], [-w * 0.55, h, z]];
  g.mat(MAT.PAINT, DARK); loft(g, [hex(-0.2, 0.42, 0.27), hex(0.42, 0.36, 0.23), hex(0.74, 0.2, 0.15)]);
  g.mat(MAT.FLAT, 0x111112).cyl(0.24, 0.05, 0.5, 0.03, 0.03, 0.1, 'z', 6);
  { // two flat rails with the charge glowing between them, held apart by coil blocks
    const L = reserve ? 5.1 : 6.3, n = reserve ? 6 : 8; g.mat(MAT.PAINT, PAINT); loft(g, [hex(0.66, 0.25, 0.2), hex(1.5, 0.22, 0.18), hex(1.62, 0.16, 0.14)]);
    g.mat(MAT.METAL, 0x5b6066); for (const s of [1, -1]) g.box(s * 0.12, 0, (1.4 + L) / 2, 0.075, 0.2, L - 1.4, { bevel: 0.015 });
    g.mat(MAT.LIGHT, ARC).box(0, 0, (1.6 + L - 0.3) / 2, 0.06, 0.07, L - 1.9);
    for (let i = 0; i < n; i++) { const z = 1.95 + (i * (L - 2.35)) / (n - 1); g.mat(MAT.PAINT, i % 2 ? DARK : PALE).box(0, 0.02, z, 0.38, 0.29, 0.2, { bevel: 0.03 }); }
    g.mat(MAT.METAL, 0x34373b); for (const s of [1, -1]) g.box(s * 0.15, 0, L - 0.02, 0.1, 0.26, 0.3, { bevel: 0.02 });
    return L + 0.12;
  }
}

function volk(reserve: boolean, r: Rand): Model {
  const hull = buildHull(reserve, r), turret = buildTurret(reserve, r), gun = new Geo(), len = buildGun(gun, reserve);
  return {
    parts: [{ name: 'hull', geo: hull }, { name: 'turret', geo: turret, pivot: [0, 1.56, -1.55], parent: 'hull' }, { name: 'gun', geo: gun, pivot: [0, 0.42, reserve ? 0.86 : 0.98], parent: 'turret' }, ...(reserve ? [] : bells('abrams_e'))],
    muzzles: [{ part: 'gun', at: [0, 0, len] }],
    exhaust: [1.0, 1.16, -4.2],
  };
}

export const models: Record<string, (r: Rand) => Model> = {
  abrams_e: r => volk(false, r),
  m1a1_e: r => volk(true, r),
};
