// AS21 Redback infantry fighting vehicle: long glacis, slab skirts over rubber band tracks, faceted T2000-style turret.
import { Geo, MAT, type Model } from '../render/kit';

export const budget = 7500;

const OD = 0x6f6d4e, LIT = 0x7b7857, DIM = 0x5d5c43, DARK = 0x2b2c28, STEEL = 0x3d3e39, VOID = 0x121311, LENS = 0x1d3540, RED = 0xa8241c, WHITE = 0xd6d3c4;
const TS = 1.08;   // turret scale over its drawing
type P2 = [number, number];

/** Stack of plan-view outlines [x, z] at rising heights, closed at the top and bottom. */
function loft(g: Geo, rings: P2[][], ys: number[]): void {
  const n = rings[0].length;
  let area = 0;
  rings[0].forEach((p, i) => { const q = rings[0][(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; });
  const R = area > 0 ? rings.map(r => [...r].reverse()) : rings;
  for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = R[k][i], b = R[k][j], c = R[k + 1][j], d = R[k + 1][i];
    g.quad([a[0], ys[k], a[1]], [b[0], ys[k], b[1]], [c[0], ys[k + 1], c[1]], [d[0], ys[k + 1], d[1]]);
  }
  const lo = R[0], hi = R[R.length - 1], y0 = ys[0], y1 = ys[ys.length - 1];
  for (let i = 1; i < n - 1; i++) {
    g.tri([hi[0][0], y1, hi[0][1]], [hi[i][0], y1, hi[i][1]], [hi[i + 1][0], y1, hi[i + 1][1]]);
    g.tri([lo[0][0], y0, lo[0][1]], [lo[i + 1][0], y0, lo[i + 1][1]], [lo[i][0], y0, lo[i][1]]);
  }
}
/** Mirror a half outline (front to back, x > 0) into a full one. */
const both = (h: P2[]): P2[] => [...h, ...[...h].reverse().map(([x, z]): P2 => [-x, z])];

/** Cross-section [x, y] run along Z. */
const extrude = (g: Geo, sec: P2[], z0: number, z1: number) => { g.push(0, 0, (z0 + z1) / 2, 0, Math.PI / 2).profile(sec, 0, z1 - z0).pop(); };

/** Glass-faced optic: painted housing with a dark lens on the front. */
function optic(g: Geo, x: number, y: number, z: number, w: number, h: number, d: number): void {
  g.mat(MAT.PAINT, DIM).box(x, y, z, w, h, d, { bevel: 0.03 });
  g.mat(MAT.GLASS, LENS).box(x, y + h * 0.04, z + d / 2, w * 0.7, h * 0.6, 0.03);
}

// The upper hull glacis is one straight plane from the nose (z 3.7, y 1.24) to the roof (z 1.35, y 2.14).
const SLOPE = Math.atan2(2.14 - 1.24, 3.7 - 1.35);
const glacisY = (z: number) => 1.24 + (3.7 - z) * Math.tan(SLOPE);

function hullGeo(r: () => number): Geo {
  const g = new Geo();
  // --- lower tub and running gear
  g.mat(MAT.PAINT, DIM).profile([[-2.1, 0.46], [2.75, 0.46], [3.54, 0.98], [3.54, 1.1], [-2.1, 1.1]], 0, 2.3);
  g.mirror(() => {
    g.track(1.42, -3.6, 3.4, 1.06, 0.5, 0, 0.37, 0x57563f);
    for (let i = 0; i < 7; i++) {
      const z = -2.97 + i * 0.955;
      g.mat(MAT.RUBBER, 0x1a1a1b).cyl(1.42, 0.45, z, 0.37, 0.37, 0.4, 'x', 14).mat(MAT.PAINT, 0x5b5a42).cyl(1.42, 0.45, z, 0.25, 0.25, 0.45, 'x', 10).mat(MAT.METAL, STEEL).box(1.66, 0.45, z, 0.06, 0.15, 0.15, { rx: 0.785 });
    }
  });
  // --- upper hull ahead of the troop door
  const zMid = 3.7 - (1.58 - 1.24) / Math.tan(SLOPE);
  g.mat(MAT.PAINT, OD);
  g.profile([[-2.1, 1.1], [3.42, 1.1], [3.7, 1.24], [zMid, 1.58], [-2.1, 1.58]], 0, 3.44, { inset: z => (z > 3.35 ? 0.3 : 0) });
  g.profile([[-2.1, 1.58], [zMid, 1.58], [1.35, 2.14], [-2.1, 2.14]], 0, 3.44, { inset: (_z, y) => (y > 2 ? 0.27 : 0) });
  // --- rear section built around a real doorway
  const zr = -3.7;
  g.mirror(() => extrude(g, [[0.72, 0.8], [1.15, 0.8], [1.15, 1.1], [1.72, 1.1], [1.72, 1.58], [1.45, 2.14], [0.72, 2.14]], zr, -2.1));
  g.box(0, 2.07, -2.9, 1.44, 0.14, 1.6).box(0, 0.63, -2.9, 2.3, 0.34, 1.6);
  g.mat(MAT.FLAT, 0x3c3e38).box(0, 1.4, -2.12, 1.43, 1.2, 0.04);
  g.mirror(() => { g.mat(MAT.FABRIC, 0x4a4b3c).box(0.55, 1.12, -2.9, 0.32, 0.08, 1.45).box(0.68, 1.5, -2.9, 0.07, 0.6, 1.45); });
  g.mat(MAT.LIGHT, 0xd8553a).box(0, 1.985, -2.7, 0.12, 0.03, 0.4);

  // --- skirts: bolt-on armour slabs with a rubber hem, gaps left between the slabs
  const ends = [3.42, 2.36, 1.32, 0.28, -0.76, -1.8, -2.78, -3.58];
  g.mirror(() => {
    for (let i = 0; i < 7; i++) {
      const a = ends[i] - 0.025, b = ends[i + 1] + 0.025, c = (a + b) / 2, l = a - b;
      if (i === 0) g.mat(MAT.PAINT, OD).push(1.71, 0, 0).profile([[b, 0.66], [a - 0.22, 0.78], [a, 1.0], [a - 0.05, 1.18], [b, 1.5]], 0, 0.12).pop();
      else g.mat(MAT.PAINT, i % 2 ? LIT : OD).box(1.77, 1.09, c, 0.16, 0.86, l, { bevel: 0.035 });
      if (i) g.mat(MAT.RUBBER, 0x1d1d1c).box(1.75, 0.58, c, 0.035, 0.2, l);
      if (i) g.mat(MAT.METAL, STEEL).box(1.86, 1.38, c, 0.03, 0.05, 0.34);
    }
    // sloped appliqué above the skirts
    for (let i = 0; i < 4; i++) g.mat(MAT.PAINT, i % 2 ? OD : LIT).box(1.61, 1.86, 0.68 - i * 1.13, 0.07, 0.46, 1.06, { rz: 0.45 });
    // front fender lip and lamp cluster under a guard
    g.mat(MAT.RUBBER, 0x1d1d1c).box(1.42, 0.93, 3.5, 0.5, 0.3, 0.035, { rx: -0.25 });
    g.push(1.16, glacisY(3.25), 3.25, SLOPE);
    g.mat(MAT.PAINT, DIM).box(0, 0.09, 0, 0.42, 0.2, 0.26);
    g.mat(MAT.LIGHT, 0xfff0cf).cyl(-0.09, 0.1, 0.135, 0.07, 0.07, 0.03, 'z', 10);
    g.mat(MAT.LIGHT, 0xe08a2a).box(0.12, 0.1, 0.135, 0.08, 0.08, 0.03);
    g.mat(MAT.METAL, DARK).box(0, 0.25, 0.08, 0.48, 0.03, 0.03).box(-0.23, 0.12, 0.08, 0.03, 0.26, 0.03).box(0.23, 0.12, 0.08, 0.03, 0.26, 0.03).pop();
    // tow eyes
    g.mat(MAT.METAL, STEEL).box(0.8, 0.9, 3.56, 0.09, 0.24, 0.2).box(0.8, 0.62, -3.76, 0.09, 0.2, 0.18);
    // mirrors on stalks
    g.mat(MAT.METAL, DARK).cyl(1.5, 1.82, 2.35, 0.018, 0.018, 0.5, 'y', 6).box(1.55, 2.12, 2.35, 0.2, 0.28, 0.05);
  });

  // --- glacis: applique panels, driver on the left (+x), power pack on the right
  const on = (x: number, z: number, fn: () => void) => { g.push(x, glacisY(z), z, SLOPE); fn(); g.pop(); };
  on(0, 2.98, () => g.mat(MAT.PAINT, LIT).box(0, 0.03, 0, 1.75, 0.09, 1.05));
  on(-0.62, 1.98, () => {
    g.mat(MAT.PAINT, OD).box(0, 0.03, 0, 1.25, 0.08, 0.95);
    g.mat(MAT.METAL, VOID).box(0, 0.065, 0, 0.98, 0.03, 0.7);
    for (let i = 0; i < 6; i++) g.mat(MAT.PAINT, DIM).box(0, 0.09, -0.29 + i * 0.116, 0.98, 0.03, 0.05, { rx: 0.5 });
  });
  on(0.68, 1.95, () => {
    g.mat(MAT.PAINT, DIM).cyl(0, 0.05, 0, 0.44, 0.42, 0.1, 'y', 14);
    g.mat(MAT.PAINT, LIT).cyl(0, 0.13, -0.02, 0.36, 0.3, 0.08, 'y', 12);
    for (const a of [-0.55, 0, 0.55]) g.push(0, 0.1, 0, 0, a).mat(MAT.PAINT, DIM).box(0, 0.05, 0.42, 0.2, 0.16, 0.14).mat(MAT.GLASS, LENS).box(0, 0.07, 0.495, 0.15, 0.08, 0.02).pop();
  });
  // tow cable across the nose and a spare wire cutter
  for (let i = 0; i < 6; i++) { const z = 3.5, x0 = -0.75 + i * 0.25; g.mat(MAT.METAL, 0x55534a).push(x0 + 0.125, glacisY(z) + 0.05, z - Math.abs(i - 2.5) * 0.03).cyl(0, 0, 0, 0.022, 0.022, 0.27, 'x', 6).pop(); }
  // call sign plate on the nose and the left skirt
  on(0.62, 3.3, () => g.mat(MAT.FLAT, WHITE).box(0, 0.08, 0, 0.36, 0.02, 0.16));

  // --- roof: turret ring, troop hatches, intake and exhaust
  g.mat(MAT.PAINT, DIM).cyl(0, 2.17, -0.3, 1.24, 1.2, 0.08, 'y', 18);
  g.mirror(() => {
    g.mat(MAT.PAINT, LIT).box(0.36, 2.17, -2.95, 0.66, 0.07, 1.05);
    g.mat(MAT.METAL, STEEL).box(0.6, 2.22, -2.65, 0.05, 0.05, 0.16).box(0.6, 2.22, -3.25, 0.05, 0.05, 0.16);
  });
  g.mat(MAT.METAL, STEEL).box(-1.52, 1.86, 1.55, 0.3, 0.26, 0.62, { rz: -0.45, bevel: 0.03 });
  for (let i = 0; i < 4; i++) g.mat(MAT.METAL, VOID).box(-1.66, 1.9, 1.35 + i * 0.13, 0.08, 0.2, 0.06, { rz: -0.45 });

  // --- tail: stowage boxes either side of the ramp, jerry cans, lamps, step
  g.mirror(() => {
    g.mat(MAT.PAINT, OD).box(1.2, 1.52, -3.8, 0.74, 0.92, 0.22, { bevel: 0.04 });
    g.mat(MAT.PAINT, DIM).box(1.2, 1.52, -3.915, 0.6, 0.74, 0.03);
    g.mat(MAT.METAL, STEEL).box(0.98, 1.52, -3.94, 0.05, 0.14, 0.03).box(1.42, 1.52, -3.94, 0.05, 0.14, 0.03);
    g.mat(MAT.LIGHT, 0xc22a1c).box(1.5, 1.03, -3.73, 0.1, 0.09, 0.06);
    g.mat(MAT.LIGHT, 0xd98324).box(1.36, 1.03, -3.73, 0.1, 0.09, 0.06);
    g.mat(MAT.RUBBER, 0x1d1d1c).box(1.42, 0.8, -3.68, 0.5, 0.42, 0.035, { rx: 0.12 });
  });
  g.mat(MAT.FABRIC, 0x55573f).cyl(1.2, 2.1, -3.78, 0.13, 0.13, 0.7, 'x', 8);
  g.mat(MAT.FLAT, 0x4c4d35).box(-1.36, 2.15, -3.78, 0.18, 0.36, 0.24).box(-1.12, 2.15, -3.78, 0.18, 0.36, 0.24);
  g.mat(MAT.FLAT, WHITE).box(1.2, 1.72, -3.935, 0.34, 0.16, 0.02);

  // --- roof clutter that differs a little from vehicle to vehicle
  const roll = 0.62 + r() * 0.3;
  g.mat(MAT.FABRIC, 0x676246).cyl(1.24, 2.25, -2.95, 0.11, 0.11, roll, 'z', 8);
  g.mat(MAT.FABRIC, 0x4b4d38).box(-1.18, 2.24, -2.85 + r() * 0.2, 0.32, 0.2, 0.6, { bevel: 0.06 });
  g.mat(MAT.METAL, 0x6a5c40).cyl(-1.33, 2.17, -0.6, 0.02, 0.02, 1.3, 'z', 6);
  g.mat(MAT.METAL, STEEL).box(-1.33, 2.17, 0.12, 0.05, 0.03, 0.26);
  return g;
}

function turretGeo(): Geo {
  const g = new Geo().push(0, 0, 0, 0, 0, 0, TS).mat(MAT.PAINT, OD);
  // main shell: undercut flank, broad waist, inward-raked cheeks
  loft(g, [
    both([[0.42, 1.2], [1.0, 0.35], [1.05, -1.35], [0.85, -1.75]]),
    both([[0.44, 1.52], [1.34, 0.42], [1.36, -1.5], [1.08, -2.05]]),
    both([[0.4, 0.92], [0.98, 0.12], [1.05, -1.45], [0.88, -1.9]]),
  ], [0, 0.3, 0.86]);
  // gun slot housing
  g.mat(MAT.PAINT, DIM);
  g.mirror(() => g.push(0.32, 0, 0).profile([[1.1, 0.1], [1.56, 0.2], [1.66, 0.38], [1.3, 0.74], [0.86, 0.88]], 0, 0.14).pop());
  g.mat(MAT.METAL, VOID).box(0, 0.45, 1.24, 0.52, 0.5, 0.1);
  // cheek and flank applique
  g.mirror(() => {
    for (let i = 0; i < 2; i++) g.mat(MAT.PAINT, i ? OD : LIT).box(1.24, 0.57, -0.22 - i * 0.86, 0.09, 0.5, 0.8, { rz: 0.52 });
    // smoke dischargers fanned off the cheek
    g.push(1.12, 0.5, 0.48, 0, 0.72);
    g.mat(MAT.PAINT, DIM).box(0, -0.02, 0, 0.62, 0.12, 0.16);
    for (let i = 0; i < 4; i++) g.push(-0.23 + i * 0.155, 0.07, 0.1, -0.55).mat(MAT.METAL, DARK).cyl(0, 0, 0, 0.055, 0.062, 0.26, 'z', 8).pop();
    g.pop();
    // active protection: radar panel on the flank corner, twin launcher on the roof edge
    g.push(0.98, 0.98, -1.28, 0, 0.0).mat(MAT.PAINT, DIM).box(0, -0.06, 0, 0.26, 0.14, 0.34);
    g.push(0.06, 0.1, 0, 0, 1.1, 0).push(0, 0, 0, -0.35).mat(MAT.METAL, STEEL).cyl(-0.075, 0, 0, 0.066, 0.066, 0.42, 'z', 8).cyl(0.075, 0, 0, 0.066, 0.066, 0.42, 'z', 8).pop().pop().pop();
    g.mat(MAT.FLAT, 0x3a3b33).box(1.26, 0.5, -1.62, 0.05, 0.3, 0.3, { ry: 0.45, rz: 0.4 });
    // antennas with sprung bases
    g.mat(MAT.RUBBER, 0x1b1b1a).cyl(0.8, 0.94, -1.72, 0.045, 0.03, 0.18, 'y', 8).mat(MAT.METAL, DARK).push(0.8, 1.02, -1.72, -0.1).cyl(0, 0.75, 0, 0.014, 0.006, 1.5, 'y', 5, false).pop();
  });

  // gunner's sight, right front, behind a splinter hood
  optic(g, -0.62, 1.02, 0.12, 0.44, 0.36, 0.5);
  g.mat(MAT.PAINT, OD).box(-0.62, 1.23, 0.16, 0.52, 0.05, 0.6);
  // commander's panoramic sight on its drum
  g.mat(MAT.PAINT, DIM).cyl(0.52, 0.94, -0.12, 0.24, 0.2, 0.18, 'y', 12);
  g.mat(MAT.METAL, STEEL).cyl(0.52, 1.08, -0.12, 0.13, 0.13, 0.12, 'y', 10);
  optic(g, 0.52, 1.3, -0.1, 0.34, 0.36, 0.34);
  // hatches
  g.mirror(() => {
    g.mat(MAT.PAINT, LIT).cyl(0.5, 0.89, -0.78, 0.33, 0.31, 0.08, 'y', 14);
    for (let i = 0; i < 3; i++) { const a = -0.7 + i * 0.7; g.push(0.5, 0.92, -0.78, 0, a).mat(MAT.GLASS, LENS).box(0, 0.02, 0.36, 0.15, 0.09, 0.07).pop(); }
    g.mat(MAT.METAL, STEEL).box(0.5, 0.94, -0.78, 0.22, 0.03, 0.04);
  });
  // remote weapon station on the rear roof
  g.mat(MAT.PAINT, DIM).cyl(0, 0.92, -1.42, 0.22, 0.18, 0.14, 'y', 12).box(0, 1.12, -1.42, 0.16, 0.3, 0.26);
  g.push(0, 1.32, -1.4);
  g.mat(MAT.METAL, DARK).box(0, 0, 0.05, 0.14, 0.16, 0.62, { bevel: 0.02 }).cyl(0, 0.02, 0.78, 0.028, 0.024, 0.9, 'z', 8);
  g.mat(MAT.PAINT, OD).box(-0.24, 0, 0, 0.24, 0.24, 0.38, { bevel: 0.02 });
  optic(g, 0.2, 0.02, 0.08, 0.2, 0.24, 0.3);
  g.pop();

  // missile pod, left flank, on a visible trunnion arm
  g.mat(MAT.METAL, STEEL).cyl(1.3, 0.68, -0.72, 0.1, 0.1, 0.5, 'x', 10);
  g.push(1.63, 0.78, -0.72, -0.06);
  g.mat(MAT.PAINT, LIT).box(0, 0, 0, 0.4, 0.52, 1.42, { bevel: 0.05 });
  g.mat(MAT.PAINT, DIM).box(0, 0.02, 0.66, 0.44, 0.56, 0.12, { bevel: 0.03 }).box(0, 0.02, -0.6, 0.44, 0.56, 0.12, { bevel: 0.03 });
  for (const y of [-0.115, 0.145]) g.mat(MAT.METAL, VOID).cyl(0, y, 0.71, 0.105, 0.105, 0.06, 'z', 12).mat(MAT.FLAT, 0x8a5a2c).cyl(0, y, 0.73, 0.07, 0.07, 0.04, 'z', 10).mat(MAT.METAL, VOID).cyl(0, y, -0.66, 0.1, 0.1, 0.05, 'z', 10);
  g.mat(MAT.FLAT, RED).box(0, 0.265, 0.02, 0.09, 0.014, 0.8);   // the spider's dorsal stripe
  g.pop();

  // bustle basket with kit
  g.mat(MAT.METAL, 0x4a4a3c);
  for (const y of [0.22, 0.52]) { g.box(0, y, -2.5, 1.86, 0.035, 0.035); g.mirror(() => g.box(0.93, y, -2.25, 0.035, 0.035, 0.52)); }
  for (let i = 0; i < 7; i++) g.box(-0.93 + i * 0.31, 0.37, -2.5, 0.025, 0.32, 0.025);
  g.box(0, 0.2, -2.25, 1.86, 0.025, 0.5);
  g.mat(MAT.FABRIC, 0x5f5b42).box(-0.48, 0.42, -2.25, 0.72, 0.38, 0.4, { bevel: 0.09 });
  g.mat(MAT.FABRIC, 0x4a4c37).cyl(0.42, 0.38, -2.26, 0.17, 0.17, 0.8, 'x', 10);
  return g.pop();
}

function gunGeo(): Geo {
  const g = new Geo();
  g.mat(MAT.PAINT, DIM).box(0, 0, 0.16, 0.44, 0.42, 0.5, { bevel: 0.07 });
  g.mat(MAT.PAINT, OD).cyl(0, 0, 0.62, 0.15, 0.1, 0.5, 'z', 12);
  g.mat(MAT.METAL, STEEL).cyl(0, 0, 1.25, 0.075, 0.066, 0.9, 'z', 10).cyl(0, 0, 2.15, 0.05, 0.046, 1.0, 'z', 10);
  g.mat(MAT.METAL, DARK).cyl(0, 0, 1.7, 0.085, 0.085, 0.07, 'z', 10).cyl(0, 0, 2.76, 0.075, 0.08, 0.3, 'z', 10);
  g.mat(MAT.METAL, VOID).cyl(0, 0, 2.905, 0.042, 0.042, 0.02, 'z', 8);
  // coaxial machine gun
  g.mat(MAT.METAL, DARK).cyl(-0.15, 0.08, 0.55, 0.03, 0.026, 0.5, 'z', 8);
  return g;
}

function rampGeo(): Geo {
  const g = new Geo();   // hinge line at the origin, door stands up from it
  g.mat(MAT.PAINT, OD).box(0, 0.6, -0.05, 1.46, 1.24, 0.12, { bevel: 0.03 });
  g.mat(MAT.PAINT, LIT).box(0.02, 0.62, -0.13, 1.16, 0.96, 0.06, { bevel: 0.025 });
  g.mat(MAT.PAINT, DIM).box(-0.2, 0.62, -0.17, 0.56, 0.8, 0.03);                       // escape door
  g.mat(MAT.GLASS, LENS).box(-0.2, 0.88, -0.19, 0.2, 0.1, 0.02);
  g.mat(MAT.METAL, STEEL).box(0.04, 0.58, -0.2, 0.05, 0.2, 0.04).box(-0.5, 0.36, -0.19, 0.05, 0.12, 0.04).box(-0.5, 0.88, -0.19, 0.05, 0.12, 0.04);
  g.mirror(() => g.mat(MAT.METAL, STEEL).cyl(0.5, 0, -0.06, 0.06, 0.06, 0.26, 'x', 8));
  for (let i = 0; i < 4; i++) g.mat(MAT.RUBBER, 0x222220).box(0, 0.2 + i * 0.27, 0.015, 1.2, 0.05, 0.02);   // tread bars, seen when it is down
  return g;
}

export const models: Record<string, (r: () => number) => Model> = {
  redback: r => ({
    parts: [
      { name: 'hull', geo: hullGeo(r) },
      { name: 'ramp', geo: rampGeo(), pivot: [0, 0.78, -3.72], parent: 'hull' },
      { name: 'turret', geo: turretGeo(), pivot: [0, 2.2, -0.3], parent: 'hull' },
      { name: 'gun', geo: gunGeo(), pivot: [0, 0.45 * TS, 1.3 * TS], parent: 'turret' },
    ],
    muzzles: [{ part: 'gun', at: [0, 0, 2.92] }, { part: 'turret', at: [1.63 * TS, 0.97 * TS, 0.06 * TS] }, { part: 'turret', at: [1.63 * TS, 0.71 * TS, 0.06 * TS] }, { part: 'gun', at: [-0.15, 0.08, 0.81] }],
    exhaust: [-1.75, 1.95, 1.55],
  }),
};
