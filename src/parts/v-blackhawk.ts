// UH-60M Black Hawk. Cabin doors slid open, a gunner at each window, rescue hoist over the right-hand door.
// Stations: nose z = 6.4, mast z = 1.7, tail z = -9.0. The mast sits forward of centre so the disc and tail rotor together are centred on the origin.
import { Geo, MAT, type Model } from '../render/kit';
export const budget = 7500;

type V = [number, number, number];
type Skin = [number, number] | null | undefined;   // [material, colour], null = leave the panel open, undefined = keep current

const GREEN = 0x6f6d4e, PANEL = 0x646247, DARK = 0x55543f, BLACK = 0x1f2123, STEEL = 0x45474a, INSIDE = 0x3b3d35, PANE = 0x1d2a30;
const MAST_Z = 1.7, HUB_Y = 3.62, DOOR_F = 2.28, DOOR_A = 0.5, GUN_F = 3.36, GUN_A = 2.46;

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Smooth skin over closed rings of points. Rings listed in `hard` get a crease. */
function loft(g: Geo, rings: V[][], o: { hard?: number[]; skin?: (i: number, j: number) => Skin; base?: [number, number]; caps?: boolean } = {}) {
  const n = rings[0].length, last = rings.length - 1, hard = new Set(o.hard ?? []);
  const mid = rings.map(r => r.reduce<V>((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n, a[2] + p[2] / n], [0, 0, 0]));
  const normal = (i: number, j: number, span: number): V => {
    const lo = i === 0 || (hard.has(i) && span === i) ? i : i - 1, hi = i === last || (hard.has(i) && span === i - 1) ? i : i + 1;
    const c = cross(sub(rings[i][(j + 1) % n], rings[i][(j + n - 1) % n]), sub(rings[hi][j], rings[lo][j]));
    const s = dot(c, sub(rings[i][j], mid[i])) < 0 ? -1 : 1, l = Math.hypot(...c) || 1;
    return [c[0] * s / l, c[1] * s / l, c[2] * s / l];
  };
  for (let i = 0; i < last; i++) for (let j = 0; j < n; j++) {
    const s = o.skin?.(i, j); if (s === null) continue;
    const m = s ?? o.base; if (m) g.mat(m[0], m[1]);
    const k = (j + 1) % n, a = rings[i][j], b = rings[i][k], c = rings[i + 1][k], d = rings[i + 1][j];
    const na = normal(i, j, i), nb = normal(i, k, i), nc = normal(i + 1, k, i), nd = normal(i + 1, j, i);
    const ctr: V = [(mid[i][0] + mid[i + 1][0]) / 2, (mid[i][1] + mid[i + 1][1]) / 2, (mid[i][2] + mid[i + 1][2]) / 2];
    const out = dot(cross(sub(c, a), sub(d, b)), sub([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], ctr)) > 0;
    if (out) g.tri(a, b, c, na, nb, nc).tri(a, c, d, na, nc, nd); else g.tri(a, c, b, na, nc, nb).tri(a, d, c, na, nd, nc);
  }
  if (o.base) g.mat(o.base[0], o.base[1]);
  if (o.caps !== false) for (const e of [0, last]) {
    const r = rings[e], away = sub(mid[e], mid[e === 0 ? 1 : last - 1]), up = dot(cross(sub(r[1], r[0]), sub(r[2], r[1])), away) > 0;
    for (let j = 0; j < n; j++) { const a = r[j], b = r[(j + 1) % n]; if (up) g.tri(mid[e], a, b); else g.tri(mid[e], b, a); }
  }
}

/** Rounded-rectangle ring across the fuselage. Segments: 3 = +X side, 7 = top, 11 = -X side, 15 = bottom. */
interface Sec { z: number; hw: number; yb: number; yt: number; rb: number; rx: number; rt: number }
const sec = (z: number, hw: number, yb: number, yt: number, rb: number, rx = rb, rt = rx): Sec => ({ z, hw, yb, yt, rb, rx, rt });
const ring = (s: Sec, x = 0): V[] => {
  const p: V[] = [];
  for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) {
    const a = (c - 1 + k / 3) * Math.PI / 2, top = c === 1 || c === 2, right = c > 1 ? -1 : 1, rx = top ? s.rx : s.rb, ry = top ? s.rt : s.rb;
    p.push([x + right * (s.hw - rx) + Math.cos(a) * rx, (top ? s.yt - ry : s.yb + ry) + Math.sin(a) * ry, s.z]);
  }
  return p;
};
const BODY: Sec[] = [
  sec(6.4, 0.17, 1.06, 1.26, 0.09), sec(6.36, 0.38, 0.93, 1.37, 0.19), sec(6.24, 0.6, 0.8, 1.47, 0.29), sec(6.0, 0.8, 0.67, 1.54, 0.33), sec(5.35, 1.0, 0.53, 1.64, 0.32, 0.36, 0.26),
  sec(4.3, 1.13, 0.48, 2.3, 0.26, 0.34, 0.32), sec(GUN_F, 1.18, 0.47, 2.36, 0.24, 0.32, 0.3), sec(GUN_A, 1.18, 0.47, 2.36, 0.24, 0.32, 0.3), sec(DOOR_F, 1.18, 0.47, 2.36, 0.24, 0.32, 0.3),
  sec(DOOR_A, 1.18, 0.47, 2.36, 0.24, 0.32, 0.3), sec(-1.1, 1.17, 0.48, 2.36, 0.26, 0.34, 0.32), sec(-2.3, 0.99, 0.74, 2.33, 0.3, 0.36, 0.34), sec(-3.5, 0.7, 1.02, 2.26, 0.3), sec(-5.2, 0.46, 1.23, 2.12, 0.24), sec(-7.2, 0.31, 1.4, 1.98, 0.17), sec(-7.95, 0.2, 1.55, 1.93, 0.12),
];
/** Half width of the skin at a station and height. */
function skinX(z: number, y: number): number {
  let i = 0; while (i < BODY.length - 2 && BODY[i + 1].z > z) i++;
  const a = BODY[i], b = BODY[i + 1], t = Math.min(1, Math.max(0, (a.z - z) / (a.z - b.z))), m = (p: number, q: number) => p + (q - p) * t;
  const hw = m(a.hw, b.hw), rt = m(a.rt, b.rt), rx = m(a.rx, b.rx), rb = m(a.rb, b.rb), top = y - (m(a.yt, b.yt) - rt), low = m(a.yb, b.yb) + rb - y;
  if (top > 0) return hw - rx + rx * Math.sqrt(Math.max(0, 1 - (top / rt) ** 2));
  if (low > 0) return hw - rb + rb * Math.sqrt(Math.max(0, 1 - (low / rb) ** 2));
  return hw;
}
/** Panel lying on the +X skin between a lower and an upper edge, each given as [z, y] at the front and the back. */
function decal(g: Geo, f0: [number, number], a0: [number, number], f1: [number, number], a1: [number, number], off = 0.015, nz = 3, ny = 2) {
  const P = (u: number, v: number): V => {
    const z = (f0[0] + (a0[0] - f0[0]) * u) * (1 - v) + (f1[0] + (a1[0] - f1[0]) * u) * v, y = (f0[1] + (a0[1] - f0[1]) * u) * (1 - v) + (f1[1] + (a1[1] - f1[1]) * u) * v;
    return [skinX(z, y) + off, y, z];
  };
  for (let i = 0; i < nz; i++) for (let j = 0; j < ny; j++) g.quad(P(i / nz, j / ny), P((i + 1) / nz, j / ny), P((i + 1) / nz, (j + 1) / ny), P(i / nz, (j + 1) / ny));
}
/** Round bar from a to b. Ends are left open unless they can be seen. */
function tube(g: Geo, a: V, b: V, r: number, seg = 6, r1 = r, caps = false) {
  const d = sub(b, a), l = Math.hypot(...d);
  g.push(a[0], a[1], a[2], -Math.asin(d[1] / l), Math.atan2(d[0], d[2])).cyl(0, 0, l / 2, r, r1, l, 'z', seg, caps).pop();
}
/** Flat strip (frame, strap) from a to b. */
function strip(g: Geo, a: V, b: V, w: number, h: number) {
  const d = sub(b, a), l = Math.hypot(...d);
  g.push(a[0], a[1], a[2], -Math.asin(d[1] / l), Math.atan2(d[0], d[2])).box(0, 0, l / 2, w, h, l).pop();
}
/** Aerofoil ring lying in the plane of constant span. le and te are chordwise positions, t the thickness. */
const foil = (le: number, te: number, t: number, at: (chord: number, thick: number) => V): V[] => {
  const c = te - le; return [at(le, 0), at(le + c * 0.08, t * 0.36), at(le + c * 0.32, t * 0.5), at(te, t * 0.06), at(te, -t * 0.06), at(le + c * 0.32, -t * 0.5), at(le + c * 0.08, -t * 0.36)];
};

function fuselage(g: Geo) {
  loft(g, BODY.map(s => ring(s)), {
    base: [MAT.PAINT, GREEN], hard: [4, 5],
    skin: (i, j) => {
      const side = j === 3 || j === 11;
      if (side && (i === 6 || i === 8)) return null;                                   // gunner's window and cabin door
      if (i === 4 && j >= 4 && j <= 10) return [MAT.GLASS, PANE];                      // windscreen
      if (i === 3 && (j === 1 || j === 2 || j === 12 || j === 13)) return [MAT.GLASS, PANE];   // chin windows
      if (j === 15 || j === 0 || j === 14) return [MAT.PAINT, PANEL];
      return undefined;
    },
  });
  // windscreen frame
  const lo = ring(BODY[4]), hi = ring(BODY[5]);
  g.mat(MAT.PAINT, DARK);
  strip(g, [0, BODY[4].yt, 5.35], [0, BODY[5].yt, 4.3], 0.1, 0.05);
  for (const j of [4, 6, 9, 11]) strip(g, lo[j], hi[j], 0.07, 0.05);
  strip(g, [-0.66, 1.645, 5.35], [0.66, 1.645, 5.35], 0.06, 0.06); strip(g, [-0.8, 2.3, 4.3], [0.8, 2.3, 4.3], 0.09, 0.05);
  g.mat(MAT.FLAT, BLACK);
  g.mirror(() => { strip(g, [0.12, 1.7, 5.32], [0.5, 1.93, 4.95], 0.025, 0.02); });     // wipers
  // avionics bay seam, nose sensor, wire cutters, pitots
  g.mat(MAT.PAINT, PANEL).box(0, 1.6, 5.72, 0.7, 0.03, 0.5, { rx: 0.15 });
  g.mat(MAT.FLAT, BLACK).box(0, 1.8, 5.25, 0.03, 0.34, 0.1, { rx: -0.5 }).box(0, 0.4, 5.3, 0.03, 0.26, 0.12, { rx: 0.4 });
  g.mat(MAT.PAINT, DARK).cyl(0, 0.62, 5.95, 0.13, 0.15, 0.16, 'y', 10).mat(MAT.GLASS, 0x14191c).sphere(0, 0.52, 5.95, 0.15, 0.15, 0.15, 10, 6);
  g.mirror(() => {
    g.mat(MAT.METAL, STEEL); tube(g, [0.62, 2.36, 4.05], [0.66, 2.52, 4.08], 0.03); tube(g, [0.66, 2.52, 4.0], [0.66, 2.52, 4.5], 0.022, 6, 0.012, true);
    g.mat(MAT.GLASS, PANE).box(0.44, 2.345, 3.86, 0.5, 0.03, 0.5, { rx: 0.06 });                 // eyebrow windows
    // cockpit door: window, seams, handle
    g.mat(MAT.PAINT, DARK); decal(g, [5.2, 0.8], [3.56, 0.8], [5.17, 1.6], [3.56, 2.12], 0.008, 4, 3);
    g.mat(MAT.PAINT, GREEN); decal(g, [5.16, 0.84], [3.6, 0.84], [5.14, 1.3], [3.6, 1.3], 0.016, 4, 2);
    g.mat(MAT.GLASS, PANE); decal(g, [5.08, 1.36], [4.5, 1.36], [5.05, 1.56], [4.5, 1.93], 0.022, 3, 2); decal(g, [4.42, 1.36], [3.68, 1.36], [4.42, 1.97], [3.68, 2.05], 0.022, 2, 3);
    g.mat(MAT.FLAT, BLACK).box(skinX(3.75, 1.18) + 0.03, 1.18, 3.76, 0.03, 0.04, 0.16);
    // step and jettison marking
    g.mat(MAT.METAL, STEEL).box(1.08, 0.56, 4.0, 0.16, 0.04, 0.3);
    g.mat(MAT.FLAT, 0xb8a24a).box(skinX(3.75, 1.05) + 0.02, 1.06, 3.76, 0.012, 0.03, 0.16);
  });
}

function cabin(g: Geo) {
  // floor, ceiling, bulkheads and lining so the open doors look into a real space
  g.mat(MAT.FLAT, 0x34362f).box(0, 0.68, 1.3, 2.26, 0.06, 4.3);
  g.mat(MAT.FLAT, INSIDE).box(0, 2.1, 1.3, 2.26, 0.05, 4.3).box(0, 1.4, -0.86, 2.24, 1.4, 0.06).box(0, 1.4, 3.44, 2.2, 1.4, 0.05);
  g.mirror(() => {
    g.mat(MAT.FLAT, INSIDE).box(1.1, 1.4, -0.18, 0.09, 1.36, 1.34).box(1.1, 1.4, 2.37, 0.12, 1.36, 0.16);
    g.mat(MAT.PAINT, DARK).box(1.15, 0.71, 1.39, 0.08, 0.05, 1.8);                                  // door sill
    // lower half of the gunner's station
    g.mat(MAT.PAINT, GREEN).box(1.15, 1.0, 2.91, 0.06, 0.6, 0.91); g.mat(MAT.PAINT, DARK).box(1.17, 1.31, 2.91, 0.09, 0.05, 0.93).box(1.16, 1.99, 2.91, 0.07, 0.12, 0.93);
    // troop seats, facing in from the rear bulkhead and down the middle
    g.mat(MAT.FABRIC, 0x59604a);
    for (const z of [-0.45, 0.35]) g.box(0.52, 1.02, z, 0.46, 0.06, 0.42).box(0.52, 1.36, z - 0.22, 0.46, 0.62, 0.06);
    g.box(0.52, 1.02, 1.05, 0.46, 0.06, 0.42).box(0.52, 1.36, 1.27, 0.46, 0.62, 0.06);
    // sliding door, run back on its rail
    const z = -0.42, x = 1.235, top = 2.03;
    g.mat(MAT.PAINT, GREEN).box(x, 0.96, z, 0.06, 0.6, 1.72).box(x, top + 0.02, z, 0.06, 0.12, 1.72);
    for (const dz of [-0.79, 0, 0.79]) g.box(x, 1.61, z + dz, 0.06, 0.74, dz ? 0.14 : 0.12);
    for (const dz of [-0.395, 0.395]) g.mat(MAT.GLASS, PANE).box(x + 0.005, 1.61, z + dz, 0.045, 0.72, 0.68);
    g.mat(MAT.PAINT, DARK).box(1.2, 2.13, 0.5, 0.09, 0.05, 3.6).box(1.2, 0.64, 0.5, 0.1, 0.05, 3.6);
    g.mat(MAT.FLAT, BLACK).box(x + 0.045, 1.18, z + 0.7, 0.03, 0.05, 0.2);
  });
  // a folded stretcher and a rescue bag, always aboard
  g.mat(MAT.FABRIC, 0xa8562c).box(0, 0.8, 1.95, 1.5, 0.12, 0.42, { bevel: 0.04 }); g.mat(MAT.FABRIC, 0x4b5140).box(0.35, 0.84, 1.55, 0.4, 0.26, 0.3, { bevel: 0.06 });
}

/** Gunner and 7.62 mm gun at the +X window. */
function doorGun(g: Geo) {
  const z = 2.9;
  g.mat(MAT.FABRIC, 0x5d5f47).box(0.82, 1.42, z, 0.26, 0.56, 0.44, { bevel: 0.08 });
  tube(g, [0.86, 1.62, z + 0.22], [1.16, 1.52, z + 0.07], 0.055, 5); tube(g, [0.86, 1.62, z - 0.22], [1.14, 1.5, z - 0.05], 0.055, 5);
  g.mat(MAT.FLAT, 0x3c4035).sphere(0.86, 1.83, z, 0.15, 0.15, 0.16, 8, 5); g.mat(MAT.GLASS, 0x15181a).box(0.98, 1.82, z, 0.07, 0.09, 0.22);
  g.mat(MAT.METAL, STEEL); tube(g, [1.18, 1.3, z], [1.36, 1.42, z], 0.03);
  g.push(1.36, 1.5, z, 0.1, Math.PI / 2);
  g.mat(MAT.FLAT, BLACK).box(0, 0, 0, 0.09, 0.13, 0.46).box(0, -0.01, -0.29, 0.03, 0.12, 0.05).cyl(0, 0.015, 0.52, 0.026, 0.022, 0.62, 'z', 6).cyl(0, 0.015, 0.8, 0.034, 0.034, 0.1, 'z', 6).cyl(0, -0.035, 0.45, 0.014, 0.014, 0.4, 'z', 5);
  g.mat(MAT.PAINT, DARK).box(0.13, -0.08, 0.02, 0.15, 0.17, 0.22);
  g.pop();
}

function engines(g: Geo) {
  // transmission fairing: rises behind the cockpit, runs back into the spine
  loft(g, [sec(3.75, 0.5, 2.2, 2.38, 0.05, 0.3, 0.1), sec(3.2, 0.64, 2.2, 2.62, 0.05, 0.34, 0.24), sec(2.5, 0.7, 2.2, 2.92, 0.05, 0.36, 0.3), sec(1.1, 0.7, 2.2, 3.0, 0.05, 0.36, 0.3), sec(-0.6, 0.6, 2.2, 2.9, 0.05, 0.34, 0.3), sec(-1.9, 0.44, 2.15, 2.68, 0.05, 0.26, 0.24), sec(-3.3, 0.26, 2.1, 2.42, 0.05, 0.16, 0.14), sec(-6.6, 0.12, 1.9, 2.09, 0.04, 0.08, 0.08)].map(s => ring(s)), { base: [MAT.PAINT, GREEN] });
  g.mat(MAT.PAINT, PANEL).cyl(0, 3.03, MAST_Z, 0.5, 0.3, 0.16, 'y', 14);
  g.mat(MAT.FLAT, 0x2b2c28).box(0, 2.775, 2.86, 0.62, 0.24, 0.03, { rx: -1.166 });               // cooling inlet
  g.mirror(() => {
    const x = 0.86, e = (z: number, r: number, y: number, h = r): V[] => ring({ z, hw: r, yb: y - h, yt: y + h, rb: r * 0.72, rx: r * 0.72, rt: r * 0.72 }, x);
    loft(g, [e(1.72, 0.27, 2.64), e(1.6, 0.33, 2.64), e(1.0, 0.38, 2.62), e(-0.3, 0.39, 2.6), e(-0.75, 0.34, 2.6)], { base: [MAT.PAINT, GREEN] });
    // particle-separator intake
    g.mat(MAT.METAL, 0x5a5c58).cyl(x, 2.64, 1.75, 0.28, 0.25, 0.08, 'z', 14); g.mat(MAT.FLAT, 0x121314).cyl(x, 2.64, 1.795, 0.215, 0.215, 0.012, 'z', 14); g.mat(MAT.METAL, 0x6b6d68).cyl(x, 2.64, 1.83, 0.11, 0.03, 0.1, 'z', 10);
    // cowl seams, latches and louvres
    g.mat(MAT.PAINT, DARK); for (const z of [0.95, 0.05]) g.box(x + 0.375, 2.62, z, 0.035, 0.42, 0.03); g.box(x + 0.38, 2.6, 0.5, 0.03, 0.025, 0.9);
    g.mat(MAT.FLAT, 0x2b2c28); for (let i = 0; i < 4; i++) g.box(x + 0.385, 2.72, 0.7 - i * 0.13, 0.03, 0.13, 0.05);
    // upturned infra-red suppressor
    g.mat(MAT.PAINT, DARK).box(x + 0.04, 2.6, -1.12, 0.66, 0.56, 0.86, { bevel: 0.08, taper: [0.9, 0.94] });
    g.mat(MAT.METAL, 0x35332f).push(x + 0.2, 2.74, -1.62, 0.5, 0.35).box(0, 0, 0, 0.44, 0.36, 0.42, { bevel: 0.05 }).mat(MAT.FLAT, 0x0f0f0f).box(0, 0, -0.213, 0.34, 0.26, 0.01).pop();
    g.mat(MAT.FLAT, 0x2b2c28); for (let i = 0; i < 3; i++) g.box(x + 0.375, 2.6, -0.9 - i * 0.19, 0.03, 0.3, 0.07);
    // walkway beside the engine, tie-down and hand holds
    g.mat(MAT.FLAT, 0x3a3b32).box(0.78, 2.365, 2.6, 0.34, 0.02, 1.3);
  });
  g.mat(MAT.FLAT, 0x141414).cyl(0.42, 2.6, -1.95, 0.08, 0.08, 0.2, 'z', 8);                                    // auxiliary power unit exhaust
}

function gear(g: Geo) {
  g.mirror(() => {
    const ax: V = [1.24, 0.34, 2.5];
    g.wheel(1.4, 0.335, 2.5, 0.335, 0.24, 0x5c5d52);
    g.mat(MAT.PAINT, GREEN); strip(g, [1.08, 0.72, 3.45], ax, 0.16, 0.18);                                 // drag beam
    g.box(1.06, 0.7, 3.46, 0.3, 0.26, 0.4, { bevel: 0.07 });
    g.mat(MAT.PAINT, DARK); tube(g, [1.26, 1.32, 2.4], [1.26, 0.9, 2.45], 0.085, 8, 0.085, true); g.mat(MAT.METAL, 0x8d9092); tube(g, [1.26, 0.92, 2.45], [1.25, 0.36, 2.5], 0.05, 8);
    g.mat(MAT.PAINT, GREEN).box(1.2, 1.36, 2.4, 0.18, 0.16, 0.2, { bevel: 0.04 });
    g.mat(MAT.METAL, STEEL); tube(g, [1.18, 0.34, 2.5], [1.32, 0.335, 2.5], 0.06, 8);
  });
  g.wheel(0, 0.205, -6.42, 0.205, 0.14, 0x5c5d52);
  g.mat(MAT.PAINT, GREEN); tube(g, [0, 1.42, -5.75], [0, 0.62, -6.2], 0.075, 8); strip(g, [0, 1.42, -6.75], [0, 0.72, -6.2], 0.07, 0.07);
  g.mat(MAT.METAL, 0x7b7e80); g.mirror(() => strip(g, [0.11, 0.64, -6.2], [0.11, 0.2, -6.42], 0.035, 0.08)); g.box(0, 0.64, -6.2, 0.27, 0.07, 0.12);
}

function tail(g: Geo) {
  const fin = (y: number, le: number, te: number, t: number) => foil(le, te, t, (c, k) => [k, y, c]);
  loft(g, [fin(1.62, -6.6, -8.35, 0.36), fin(1.98, -7.0, -8.45, 0.34), fin(2.8, -7.62, -8.72, 0.3), fin(3.45, -8.0, -8.92, 0.28), fin(3.86, -8.12, -8.98, 0.24), fin(3.97, -8.24, -8.9, 0.12)], { base: [MAT.PAINT, GREEN], hard: [1] });
  // stabilator
  const st = (x: number, le: number, te: number, t: number) => foil(le, te, t, (c, k) => [x, 1.86 + k, c]);
  loft(g, [st(-2.19, -8.08, -8.86, 0.06), st(-2.1, -8.0, -8.9, 0.1), st(0, -7.88, -9.0, 0.17), st(2.1, -8.0, -8.9, 0.1), st(2.19, -8.08, -8.86, 0.06)], { base: [MAT.PAINT, GREEN] });
  g.mat(MAT.PAINT, DARK).box(0, 1.86, -8.35, 0.5, 0.22, 0.5, { bevel: 0.05 });
  g.mirror(() => g.box(1.1, 1.945, -8.62, 1.7, 0.014, 0.03));
  // canted tail gearbox: the shaft leans 20 degrees up toward the right-hand side
  g.push(-0.1, 3.45, -8.23, 0, 0, -0.349).mat(MAT.PAINT, GREEN).sphere(0, 0, 0, 0.26, 0.25, 0.4, 10, 6).mat(MAT.PAINT, DARK).cyl(-0.2, 0, 0, 0.12, 0.17, 0.24, 'x', 10).pop();
  // drive shaft cover, intermediate gearbox, dispensers, aerials
  g.mat(MAT.PAINT, DARK).box(0, 2.13, -6.72, 0.2, 0.16, 0.5, { bevel: 0.05 });
  for (const z of [-2.9, -3.32]) {
    g.push(skinX(z, 1.72) + 0.04, 1.72, z, 0, 0.24).mat(MAT.PAINT, DARK).box(0, 0, 0, 0.16, 0.34, 0.36).mat(MAT.FLAT, 0x9a9c96);
    for (const y of [-0.11, 0, 0.11]) for (const d of [-0.08, 0.08]) g.box(0.08, y, d, 0.02, 0.07, 0.1);
    g.pop();
  }
  g.mat(MAT.FLAT, BLACK);
  const wire = (z: number): V => { const t = (-5.05 - z) / 1.75; return [-0.62 + 0.14 * t, 1.95 - 0.06 * t, z]; };       // long-wire aerial on stand-offs, right side only
  tube(g, wire(-5.05), wire(-6.8), 0.014, 5);
  for (const z of [-5.05, -5.92, -6.8]) { const w = wire(z); tube(g, [0.06 - skinX(z, 1.85), 1.85, z], w, 0.014, 5); }
  g.mat(MAT.PAINT, DARK).box(0, 2.4, -4.3, 0.03, 0.36, 0.2, { shear: [0, -0.12] }).box(0, 1.06, -4.6, 0.03, 0.34, 0.22, { shear: [0, 0.1] }).box(0, 0.36, 0.9, 0.03, 0.24, 0.24);
  g.cyl(0, 2.42, -3.4, 0.15, 0.13, 0.07, 'y', 10);
  g.mirror(() => g.box(skinX(-2.45, 2.0) + 0.02, 2.0, -2.45, 0.12, 0.17, 0.17, { ry: 0.25, bevel: 0.03 }));      // missile warning sensors
  // lamps
  g.mat(MAT.LIGHT, 0xd8402c).cyl(0, 4.0, -8.55, 0.05, 0.04, 0.09, 'y', 8).cyl(0, 0.43, 0.2, 0.07, 0.05, 0.08, 'y', 8).box(2.2, 1.86, -8.42, 0.04, 0.05, 0.12);
  g.mat(MAT.LIGHT, 0x3fbf72).box(-2.2, 1.86, -8.42, 0.04, 0.05, 0.12);
  g.mat(MAT.LIGHT, 0xf3ead0).cyl(0, 3.05, -8.86, 0.05, 0.05, 0.06, 'z', 8).cyl(-0.42, 0.47, 5.0, 0.12, 0.12, 0.05, 'y', 10);
  // white call sign plate, "27", on both sides of the boom
  const seg: Record<string, [number, number, number, number][]> = { 2: [[0, 1, 1, 0], [1, 0.5, 0, 1], [0, 0, 1, 0], [-1, -0.5, 0, 1], [0, -1, 1, 0]], 7: [[0, 1, 1, 0], [1, 0.5, 0, 1], [1, -0.5, 0, 1]] };
  for (const s of [1, -1]) {
    const x = skinX(-4.55, 1.7), a = Math.atan2(skinX(-4.2, 1.72) - skinX(-4.9, 1.72), 0.7);
    g.push(s * (x + 0.008), 1.7, -4.55, 0, s * (Math.PI / 2 + a)).mat(MAT.FLAT, 0xd9d8cc).box(0, 0, 0, 0.6, 0.36, 0.02).mat(MAT.FLAT, 0x22231f);
    [2, 7].forEach((d, i) => { for (const [u, v, w, h] of seg[d]) g.box((i ? 0.13 : -0.13) + u * 0.06, v * 0.105, 0.012, w ? 0.155 : 0.035, h ? 0.12 : 0.035, 0.01); });
    g.pop();
  }
}

/** Rescue hoist above the right-hand (-X) cabin door. */
function hoist(g: Geo) {
  g.mat(MAT.PAINT, DARK); tube(g, [-0.95, 2.36, 2.1], [-1.5, 2.5, 2.0], 0.05, 6); tube(g, [-0.95, 2.36, 1.6], [-1.5, 2.5, 1.9], 0.05, 6);
  g.mat(MAT.PAINT, PANEL).cyl(-1.5, 2.48, 1.95, 0.13, 0.13, 0.5, 'z', 10).box(-1.5, 2.36, 1.8, 0.16, 0.18, 0.18, { bevel: 0.03 });
  g.mat(MAT.METAL, STEEL); tube(g, [-1.5, 2.28, 1.8], [-1.5, 2.02, 1.8], 0.012, 5);
  g.mat(MAT.FLAT, 0xd9a21b).cyl(-1.5, 1.97, 1.8, 0.05, 0.05, 0.1, 'y', 8); g.mat(MAT.METAL, 0x8d9092).box(-1.5, 1.88, 1.8, 0.03, 0.1, 0.07);
}

function mainRotor(): Geo {
  const g = new Geo();
  g.mat(MAT.METAL, STEEL).cyl(0, -0.02, 0, 0.27, 0.25, 0.22, 'y', 12).cyl(0, 0.16, 0, 0.16, 0.12, 0.18, 'y', 10).cyl(0, -0.36, 0, 0.3, 0.3, 0.06, 'y', 14);
  for (let i = 0; i < 4; i++) {
    g.push(0, 0, 0, 0, i * Math.PI / 2 + Math.PI / 4);
    const b = (r: number, le: number, te: number, t: number, y: number, tw: number): V[] => foil(le, te, t, (c, k) => [-c, y + k - c * tw, r]);
    // blade: droops a little at rest, swept tip bent down
    loft(g, [b(1.25, -0.1, 0.12, 0.1, 0.02, 0.14), b(1.75, -0.15, 0.38, 0.075, 0.04, 0.13), b(4.2, -0.15, 0.38, 0.065, 0.05, 0.08), b(6.6, -0.15, 0.38, 0.055, 0.0, 0.04), b(7.62, -0.15, 0.38, 0.05, -0.05, 0.02)], { base: [MAT.FLAT, 0x2b2d2c] });
    loft(g, [b(7.62, -0.152, 0.382, 0.054, -0.05, 0.02), b(7.8, -0.13, 0.4, 0.05, -0.065, 0.02)], { base: [MAT.FLAT, 0xb89a35] });
    loft(g, [b(7.8, -0.13, 0.4, 0.045, -0.065, 0.02), b(8.18, 0.05, 0.47, 0.02, -0.13, 0.02)], { base: [MAT.FLAT, 0x2b2d2c] });
    // spindle, cuff, damper, pitch link
    g.mat(MAT.METAL, STEEL).box(0, 0, 0.5, 0.24, 0.17, 0.62).cyl(0, 0.01, 1.05, 0.1, 0.075, 0.56, 'z', 8, false);
    g.mat(MAT.METAL, 0x6a6c6a); tube(g, [0.22, 0.03, 0.22], [0.14, 0.03, 0.85], 0.045, 6); tube(g, [-0.2, 0.0, 0.62], [-0.2, -0.36, 0.24], 0.025, 5);
    g.mat(MAT.METAL, STEEL).box(-0.13, 0, 0.62, 0.2, 0.06, 0.1);
    g.pop();
    // four-armed vibration absorber on top
    g.push(0, 0.24, 0, 0, i * Math.PI / 2).mat(MAT.METAL, 0x55585a).box(0, 0, 0.26, 0.13, 0.05, 0.5, { taper: [0.8, 1] }).cyl(0, 0, 0.52, 0.1, 0.1, 0.12, 'y', 7).pop();
  }
  return g;
}

function tailRotor(): Geo {
  const g = new Geo().mat(MAT.METAL, STEEL).cyl(0, 0, 0, 0.1, 0.13, 0.2, 'x', 10).cyl(-0.12, 0, 0, 0.05, 0.08, 0.08, 'x', 8);
  for (let i = 0; i < 4; i++) {
    g.push(0, 0, 0, i * Math.PI / 2 + 0.4);
    const b = (y: number, le: number, te: number, t: number, tw: number): V[] => foil(le, te, t, (c, k) => [k + c * tw, y, -c]);
    loft(g, [b(0.08, -0.05, 0.05, 0.05, 0.2), b(0.42, -0.08, 0.16, 0.035, 0.16), b(1.5, -0.08, 0.17, 0.025, 0.06)], { base: [MAT.FLAT, 0x2b2d2c] });
    loft(g, [b(1.5, -0.082, 0.172, 0.027, 0.06), b(1.675, -0.07, 0.17, 0.015, 0.04)], { base: [MAT.FLAT, 0xb89a35] });
    g.mat(MAT.METAL, 0x6a6c6a); tube(g, [-0.12, 0.05, 0.04], [-0.03, 0.34, 0.07], 0.016, 4);
    g.pop();
  }
  return g;
}

export const models: Record<string, (r: () => number) => Model> = {
  blackhawk: () => {
    const hull = new Geo();
    fuselage(hull); cabin(hull); hull.mirror(() => doorGun(hull)); engines(hull); gear(hull); tail(hull); hoist(hull);
    hull.mat(MAT.METAL, STEEL).cyl(0, 3.24, MAST_Z, 0.13, 0.11, 0.5, 'y', 10);
    return {
      parts: [
        { name: 'hull', geo: hull },
        { name: 'rotor', geo: mainRotor(), pivot: [0, HUB_Y, MAST_Z], parent: 'hull' },
        { name: 'tailrotor', geo: tailRotor(), pivot: [-0.48, 3.5, -8.23], parent: 'hull' },
      ],
      muzzles: [{ part: 'hull', at: [2.2, 1.43, 2.9] }, { part: 'hull', at: [-2.2, 1.43, 2.9] }],
      exhaust: [0, 2.85, -1.9],
    };
  },
};
