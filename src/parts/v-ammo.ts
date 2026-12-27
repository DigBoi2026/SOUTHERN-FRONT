// Gun-line logistics: AS10 armoured ammunition resupply vehicle, the Pact's Molot Howitzer and the ammunition carrier that feeds it.
// The two Pact vehicles share a hull but not their lift gear: the howitzer rides on twin pontoons, the carrier on six repulsor pods.
import { Geo, MAT, type Model } from '../render/kit';
import { ARC, bolts } from './v-m113';

export const budget = 8500;

const AUS = 0x6f6d4e, AUS_DK = 0x5b5a41, PACT = 0x6d6f70, PACT_DK = 0x565859, STEEL = 0x3a3a36, DARK = 0x1d1d1b, WHITE = 0xd6d3c4, ORANGE = 0xe0672a, OCHRE = 0xb08a35;
type P2 = [number, number];
type P3 = [number, number, number];

// ---------------------------------------------------------------- stencils
/** Stroke glyphs on a 1 x 2 grid. */
const GLYPH: Record<string, P2[][]> = {
  A: [[[0, 0], [0, 1.5], [0.5, 2], [1, 1.5], [1, 0]], [[0, 0.9], [1, 0.9]]],
  M: [[[0, 0], [0, 2], [0.5, 1], [1, 2], [1, 0]]],
  O: [[[0, 0], [0, 2], [1, 2], [1, 0], [0, 0]]],
  '1': [[[0.15, 1.6], [0.55, 2], [0.55, 0]]],
  '2': [[[0, 2], [1, 2], [1, 1], [0, 1], [0, 0], [1, 0]]],
  '3': [[[0, 2], [1, 2], [1, 0], [0, 0]], [[0.3, 1], [1, 1]]],
  '5': [[[1, 2], [0, 2], [0, 1], [1, 1], [1, 0], [0, 0]]],
};
/** Flat bar in the local XY plane, facing local +Z. */
const bar = (g: Geo, a: P2, b: P2, w: number) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = ((b[0] - a[0]) / l) * w / 2, dy = ((b[1] - a[1]) / l) * w / 2;
  g.quad([a[0] - dx + dy, a[1] - dy - dx, 0], [b[0] + dx + dy, b[1] + dy - dx, 0], [b[0] + dx - dy, b[1] + dy + dx, 0], [a[0] - dx - dy, a[1] - dy + dx, 0]);
};
/** Centred stencil text of height h in the local XY plane. */
const text = (g: Geo, s: string, h: number) => {
  const k = h / 2, adv = 1.55 * k, x0 = -((s.length - 1) * adv + k) / 2;
  [...s].forEach((c, i) => { for (const line of GLYPH[c]) for (let j = 0; j < line.length - 1; j++) bar(g, [x0 + i * adv + line[j][0] * k, line[j][1] * k - k], [x0 + i * adv + line[j + 1][0] * k, line[j + 1][1] * k - k], h * 0.15); });
};
/** Run fn on both flanks in a frame facing outward at |x|. fn's +X is the reader's right. */
const flanks = (g: Geo, x: number, y: number, z: number, fn: (side: number) => void) => { for (const s of [1, -1]) { g.push(s * x, y, z, 0, (s * Math.PI) / 2); fn(s); g.pop(); } };
/** Pact chevron, point up. */
const chevron = (g: Geo, s: number) => { g.mat(MAT.FLAT, ORANGE); for (const y of [0, -0.42 * s]) { bar(g, [-0.5 * s, y - 0.28 * s], [0, y + 0.1 * s], 0.2 * s); bar(g, [0, y + 0.1 * s], [0.5 * s, y - 0.28 * s], 0.2 * s); } };

// ---------------------------------------------------------------- shared fittings
const rod = (g: Geo, a: P3, b: P3, r: number, seg = 5) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(dy / l), Math.atan2(dx, dz)).cyl(0, 0, 0, r, r, l, 'z', seg, false).pop();
};
const cable = (g: Geo, pts: P3[], r = 0.022) => { g.mat(MAT.METAL, 0x2f2f2b); for (let i = 0; i < pts.length - 1; i++) rod(g, pts[i], pts[i + 1], r); };
const antenna = (g: Geo, x: number, y: number, z: number, h: number) => { g.mat(MAT.METAL, DARK).cyl(x, y + 0.1, z, 0.05, 0.035, 0.2, 'y', 6).cyl(x, y + 0.2 + h / 2, z, 0.016, 0.007, h, 'y', 4, false); };
/** Louvred engine or cooling grille lying in the local XZ plane. */
const grille = (g: Geo, w: number, d: number, n: number, col: number) => {
  g.mat(MAT.METAL, DARK).box(0, 0.015, 0, w, 0.03, d).mat(MAT.PAINT, col);
  for (let i = 0; i < n; i++) g.box(0, 0.045, -d / 2 + (d * (i + 0.5)) / n, w, 0.03, (d / n) * 0.45, { rx: 0.35 });
};
const smoke = (g: Geo, x: number, y: number, z: number, n: number, out: number) => {
  g.mat(MAT.PAINT, AUS_DK).box(x, y - 0.06, z - 0.05, n * 0.13 + 0.06, 0.14, 0.12).mat(MAT.METAL, 0x34342f);
  for (let i = 0; i < n; i++) { g.push(x + (i - (n - 1) / 2) * 0.13, y, z, -0.6, out + (i - (n - 1) / 2) * 0.12).cyl(0, 0, 0.13, 0.045, 0.05, 0.28, 'z', 6).pop(); }
};
/** Heavy machine gun on a pintle, pointing forward from its cradle. */
const hmg = (g: Geo, x: number, y: number, z: number, col: number) => {
  g.mat(MAT.METAL, 0x2b2b29).cyl(x, y + 0.12, z, 0.05, 0.04, 0.3, 'y', 6).box(x, y + 0.32, z, 0.13, 0.16, 0.62).cyl(x, y + 0.34, z + 0.78, 0.035, 0.028, 1, 'z', 6).cyl(x, y + 0.34, z + 0.5, 0.055, 0.055, 0.36, 'z', 6);
  g.box(x, y + 0.3, z - 0.38, 0.22, 0.05, 0.12).mat(MAT.PAINT, col).box(x + 0.2, y + 0.3, z + 0.02, 0.2, 0.22, 0.3);
};
const lamps = (g: Geo, x: number, y: number, z: number) => {
  g.mat(MAT.METAL, 0x32322e).box(x, y, z - 0.03, 0.42, 0.24, 0.12, { bevel: 0.03 }).mat(MAT.LIGHT, 0xfff1cc).cyl(x - 0.1, y, z + 0.035, 0.075, 0.075, 0.03, 'z', 8).mat(MAT.LIGHT, 0xd98a2e).box(x + 0.12, y, z + 0.035, 0.09, 0.09, 0.03);
  g.mat(MAT.METAL, 0x3c3c36).box(x, y + 0.16, z + 0.04, 0.46, 0.03, 0.2);
};
const periscopes = (g: Geo, list: [number, number, number, number][], col = 0x55543f) => { for (const [x, y, z, ry] of list) g.mat(MAT.PAINT, col).box(x, y, z, 0.22, 0.11, 0.13, { ry }).push(x, y, z, 0, ry).mat(MAT.GLASS, 0x1e2a30).box(0, 0.01, 0.066, 0.17, 0.065, 0.02).pop(); };
const tailLamps = (g: Geo, x: number, y: number, z: number) => { g.mirror(() => { g.mat(MAT.METAL, DARK).box(x, y, z, 0.24, 0.13, 0.06).mat(MAT.LIGHT, 0xc02418).box(x + 0.05, y, z - 0.035, 0.09, 0.08, 0.02); }); };
/** A separate-loading shell lying along Z: ochre band, olive body, steel fuze. */
const shell = (g: Geo, x: number, y: number, z: number, body: number, seg = 8) => {
  g.mat(MAT.FLAT, body).cyl(x, y, z - 0.12, 0.076, 0.076, 0.5, 'z', seg).mat(MAT.FLAT, OCHRE).cyl(x, y, z + 0.17, 0.077, 0.07, 0.08, 'z', seg, false).mat(MAT.FLAT, body).cyl(x, y, z + 0.33, 0.07, 0.03, 0.24, 'z', seg, false).mat(MAT.METAL, 0x8c8b84).cyl(x, y, z + 0.49, 0.03, 0.01, 0.08, 'z', 6);
};

// ================================================================ AS10
function as10(r: () => number): Model {
  const g = new Geo();
  // --- running gear and tub (AS9 chassis, six road wheels)
  g.mirror(() => g.track(1.43, -3.72, 3.66, 1.0, 0.5, 6, 0.36, 0x55533c));
  g.mat(MAT.PAINT, AUS_DK).profile([[-3.7, 0.55], [-3.45, 0.42], [2.95, 0.42], [3.72, 0.98], [3.72, 1.1], [-3.75, 1.1]], 0, 2.34);
  // --- sponsons and glacis
  g.mat(MAT.PAINT, AUS).profile([[-3.78, 1.06], [3.56, 1.06], [3.8, 1.2], [1.72, 1.8], [-3.78, 1.8]], 0, 3.36);
  // --- tall fixed magazine box: vertical walls, chamfered roof edge
  g.profile([[-3.78, 1.8], [1.72, 1.8], [1.44, 2.86], [-3.78, 2.86]], 0, 3.2);
  g.profile([[-3.78, 2.86], [1.44, 2.86], [1.2, 3.16], [-3.56, 3.16]], 0, 3.2, { inset: (_z, y) => (y > 3 ? 0.27 : 0) });
  // --- side skirts, five plates with visible joints
  g.mirror(() => {
    for (let i = 0; i < 5; i++) g.mat(MAT.PAINT, i % 2 ? AUS : 0x696749).box(1.7, 0.98, 2.62 - i * 1.32, 0.04, 0.42, 1.28);
    g.mat(MAT.RUBBER, 0x222220).box(1.44, 1.03, 3.62, 0.52, 0.05, 0.42).box(1.44, 0.82, -3.86, 0.52, 0.46, 0.03);
    // armoured shutters and wall ribs on the magazine
    g.mat(MAT.PAINT, AUS_DK).box(1.62, 2.86, -1.17, 0.07, 0.06, 5.2);
    for (const z of [-3.7, -2.3, -0.75, 0.75]) g.box(1.62, 2.32, z, 0.06, 1.02, 0.09);
  });
  // --- glacis: driver at the left, engine deck and louvres at the right
  g.push(0, 1.5, 2.76, 0.281);
  g.mat(MAT.PAINT, AUS).box(1.02, 0.09, -0.52, 0.86, 0.18, 0.86, { bevel: 0.05, taper: [0.88, 0.85] }).mat(MAT.PAINT, AUS_DK).cyl(1.02, 0.2, -0.58, 0.31, 0.28, 0.06, 'y', 12);
  periscopes(g, [[1.02, 0.22, -0.15, 0], [0.72, 0.21, -0.24, -0.5], [1.32, 0.21, -0.24, 0.5]]);
  g.push(-0.98, 0, -0.35); grille(g, 0.95, 1.05, 7, AUS); g.pop();
  g.mat(MAT.PAINT, AUS_DK).box(-0.98, 0.03, 0.55, 0.95, 0.05, 0.5, { bevel: 0.015 }).mat(MAT.METAL, STEEL).box(-0.98, 0.07, 0.55, 0.2, 0.04, 0.04);
  g.mat(MAT.PAINT, AUS_DK).box(0, 0.06, 0.72, 3.0, 0.1, 0.05);                              // splash board
  g.mat(MAT.METAL, 0x3a3a34).box(1.05, 0.05, 0.42, 0.06, 0.05, 0.8).box(1.18, 0.05, 0.42, 0.05, 0.05, 0.7);   // pioneer tools
  g.pop();
  g.mirror(() => {
    lamps(g, 1.3, 1.33, 3.66);
    g.mat(MAT.METAL, STEEL).box(0.72, 0.86, 3.72, 0.12, 0.26, 0.16, { bevel: 0.03 }).cyl(0.72, 0.82, 3.84, 0.07, 0.07, 0.2, 'x', 8);
  });
  cable(g, [[0.72, 0.92, 3.82], [0.35, 0.72, 3.72], [-0.3, 0.72, 3.72], [-0.72, 0.92, 3.82]]);

  // --- conveyor boom: armoured shroud, open belt section, docking mouth
  g.push(0, 2.22, 1.5, -0.035);
  g.mat(MAT.PAINT, AUS_DK).box(0, 0.02, 0.08, 1.16, 0.98, 0.26, { bevel: 0.06 });              // gimbal frame on the wall
  g.mat(MAT.RUBBER, 0x24241f).box(0, 0.02, 0.27, 0.94, 0.78, 0.16);
  g.mat(MAT.PAINT, AUS).box(0, 0.04, 1.22, 0.86, 0.66, 1.76, { bevel: 0.05 });
  for (const z of [0.62, 1.2, 1.78]) g.mat(MAT.PAINT, AUS_DK).box(0, 0.04, z, 0.92, 0.72, 0.07);
  g.mat(MAT.PAINT, AUS).box(0, -0.2, 2.85, 0.7, 0.1, 1.6);                                    // telescoping trough
  g.mirror(() => { g.mat(MAT.PAINT, AUS).box(0.34, -0.03, 2.85, 0.05, 0.36, 1.6); g.mat(MAT.PAINT, AUS_DK).box(0.38, 0.13, 2.85, 0.06, 0.06, 1.6); for (const z of [2.35, 2.8, 3.25]) g.box(0.375, -0.04, z, 0.05, 0.34, 0.06); });
  g.mat(MAT.RUBBER, 0x1b1b19).box(0, -0.13, 2.88, 0.56, 0.05, 1.56).mat(MAT.METAL, 0x6b6a62);
  for (let i = 0; i < 5; i++) g.cyl(0, -0.1, 2.3 + i * 0.29, 0.04, 0.04, 0.6, 'x', 6);
  shell(g, 0, 0.03, 2.72, 0x4c5133, 10);
  g.mat(MAT.PAINT, AUS_DK).box(0, -0.24, 3.72, 0.84, 0.1, 0.18).box(0, 0.24, 3.72, 0.84, 0.1, 0.18);  // docking frame
  g.mirror(() => g.mat(MAT.PAINT, AUS_DK).box(0.38, 0, 3.72, 0.08, 0.4, 0.18).mat(MAT.FLAT, OCHRE).box(0.38, 0, 3.82, 0.09, 0.3, 0.02).mat(MAT.METAL, 0x77766e).cyl(0.5, -0.1, 3.72, 0.04, 0.02, 0.36, 'z', 6));
  g.mat(MAT.RUBBER, 0x1b1b19).box(0, -0.3, 3.76, 0.74, 0.05, 0.22);
  g.pop();
  // hydraulic rams that lift the boom, and its travel cradle
  g.mirror(() => { g.mat(MAT.PAINT, AUS_DK).box(0.44, 1.75, 2.0, 0.14, 0.14, 0.2); g.mat(MAT.METAL, STEEL); rod(g, [0.44, 1.76, 2.02], [0.44, 1.98, 2.75], 0.055, 8); g.mat(MAT.METAL, 0x9a9a92); rod(g, [0.44, 1.98, 2.75], [0.44, 2.09, 3.1], 0.032, 6); g.mat(MAT.METAL, STEEL); rod(g, [0.55, 1.32, 3.3], [0.3, 1.99, 3.55], 0.03); });

  // --- roof: commander's cupola and .50, loader's hatch, vents, stowage
  g.mat(MAT.PAINT, AUS_DK).cyl(0.72, 3.22, 0.35, 0.48, 0.44, 0.14, 'y', 12).cyl(0.72, 3.33, 0.35, 0.36, 0.33, 0.09, 'y', 12);
  periscopes(g, [0, 1.05, -1.05, Math.PI].map(a => [0.72 + Math.sin(a) * 0.43, 3.32, 0.35 + Math.cos(a) * 0.43, a] as [number, number, number, number]));
  g.mat(MAT.METAL, STEEL).box(0.72, 3.33, 0.8, 0.16, 0.07, 0.3);
  hmg(g, 0.72, 3.37, 0.84, AUS_DK);
  g.mat(MAT.PAINT, AUS).box(0.47, 3.7, 1.0, 0.34, 0.4, 0.04, { rx: -0.12 }).box(0.97, 3.7, 1.0, 0.34, 0.4, 0.04, { rx: -0.12 }).mat(MAT.METAL, STEEL).box(0.72, 3.6, 0.98, 0.5, 0.05, 0.05);
  g.mat(MAT.PAINT, AUS_DK).box(-0.72, 3.2, 0.3, 0.72, 0.09, 0.8, { bevel: 0.03 }).mat(MAT.METAL, STEEL).box(-0.72, 3.27, 0.52, 0.24, 0.04, 0.04);
  g.mirror(() => g.mat(MAT.PAINT, AUS_DK).box(0.62, 3.19, -1.35, 1.02, 0.07, 1.5, { bevel: 0.02 }).mat(MAT.METAL, STEEL).box(0.62, 3.24, -0.72, 0.5, 0.05, 0.05).cyl(1.05, 3.24, -1.9, 0.03, 0.03, 0.4, 'x', 6));   // roof loading doors
  g.push(-0.75, 3.16, -2.72); grille(g, 0.9, 0.7, 5, AUS); g.pop();
  g.mat(MAT.PAINT, AUS).cyl(0.95, 3.26, -2.5, 0.17, 0.17, 0.2, 'y', 8).mat(MAT.PAINT, AUS_DK).cyl(0.95, 3.38, -2.5, 0.25, 0.2, 0.06, 'y', 8);
  g.mat(MAT.FABRIC, 0x5f5a41).cyl(0.42, 3.3, -3.1, 0.13, 0.13, 1.3 + r() * 0.2, 'x', 8).mat(MAT.FABRIC, 0x4d4f3a).cyl(0.4, 3.28, -3.36, 0.11, 0.11, 1.1, 'x', 8);
  g.mat(MAT.METAL, STEEL); rod(g, [-1.2, 3.42, -3.5], [1.2, 3.42, -3.5], 0.02); for (const x of [-1.2, 0, 1.2]) rod(g, [x, 3.14, -3.5], [x, 3.43, -3.5], 0.018);
  antenna(g, 1.1, 3.14, -0.45, 2.1); antenna(g, -1.1, 3.14, -3.3, 1.7);
  smoke(g, 1.1, 2.93, 1.45, 4, 0.35); smoke(g, -1.1, 2.93, 1.45, 4, -0.35);

  // --- left flank: lockers. Right flank: exhaust, ladder
  g.mat(MAT.PAINT, AUS_DK);
  g.box(1.72, 2.05, -1.52, 0.22, 0.42, 1.36, { bevel: 0.03 }).box(1.72, 2.05, -3.0, 0.22, 0.42, 1.2, { bevel: 0.03 }).mat(MAT.METAL, STEEL);
  for (const z of [-1.86, -1.18, -3.3, -2.7]) g.box(1.84, 2.1, z, 0.02, 0.1, 0.06);
  for (let i = 0; i < 5; i++) g.mat(MAT.METAL, STEEL).cyl(-1.7, 1.95 + i * 0.25, -3.0, 0.018, 0.018, 0.42, 'z', 5, false);
  for (const z of [-3.21, -2.79]) g.mat(MAT.METAL, STEEL).box(-1.7, 2.45, z, 0.035, 1.16, 0.035);
  g.mat(MAT.METAL, 0x2d2b28).box(-1.72, 1.58, 0.92, 0.14, 0.32, 0.86, { bevel: 0.03 }); for (let i = 0; i < 4; i++) g.mat(MAT.METAL, 0x4a463f).box(-1.8, 1.46 + i * 0.08, 0.92, 0.03, 0.025, 0.76);
  g.mat(MAT.FABRIC, 0x4f4d38).box(-1.72, 1.98, -1.55, 0.2, 0.3, 0.95, { bevel: 0.07 });
  g.mat(MAT.PAINT, 0x66644a); for (const z of [-0.58, -0.22]) g.box(1.69, 1.98, z, 0.17, 0.36, 0.3, { bevel: 0.03 });          // jerry cans
  cable(g, [[-1.7, 1.45, 0.3], [-1.7, 1.3, -0.4], [-1.7, 1.36, -1.6], [-1.7, 1.5, -2.6], [-1.7, 1.66, -2.75]], 0.026);

  // --- rear: big armoured cargo door with frame, hinges, step and lamps
  g.mat(MAT.PAINT, AUS_DK).box(0, 2.05, -3.8, 1.72, 1.75, 0.08, { bevel: 0.03 }).mat(MAT.PAINT, AUS).box(0, 2.05, -3.86, 1.5, 1.54, 0.07, { bevel: 0.03 });
  g.mat(MAT.METAL, STEEL); for (const y of [1.55, 2.5]) g.cyl(0.8, y, -3.88, 0.045, 0.045, 0.24, 'y', 6).box(0.52, y, -3.9, 0.5, 0.07, 0.03);
  g.box(-0.58, 2.05, -3.92, 0.06, 0.42, 0.05).mat(MAT.PAINT, AUS_DK).box(0, 1.02, -3.88, 1.6, 0.05, 0.24);
  g.mirror(() => { g.mat(MAT.PAINT, AUS_DK).box(1.24, 2.3, -3.88, 0.5, 0.75, 0.22, { bevel: 0.03 }); g.mat(MAT.METAL, STEEL).box(1.24, 2.5, -4.0, 0.12, 0.05, 0.03).box(0.78, 0.76, -3.78, 0.12, 0.24, 0.16, { bevel: 0.03 }); });
  tailLamps(g, 1.38, 1.62, -3.81);
  g.mat(MAT.FLAT, OCHRE); for (let i = 0; i < 6; i++) { g.push(0, 1.21, -3.9, 0, Math.PI); bar(g, [-0.62 + i * 0.25, -0.035], [-0.55 + i * 0.25, 0.035], 0.055); g.pop(); }     // hazard strip

  // --- labels. Everything on this vehicle has a home and a label.
  flanks(g, 1.612, 2.52, -0.02, () => { g.mat(MAT.FLAT, WHITE); g.push(0, 0.1, 0); text(g, 'AMMO', 0.26); g.pop(); g.push(0, -0.21, 0); text(g, '155', 0.17); g.pop(); });
  flanks(g, 1.612, 2.55, 1.14, () => { g.mat(MAT.FLAT, WHITE).box(0, 0, 0.004, 0.4, 0.26, 0.012); g.push(0, 0, 0.018).mat(MAT.FLAT, 0x1c1c1a); text(g, '13', 0.16); g.pop(); });
  g.push(0.24, 2.2, -3.905, 0, Math.PI).mat(MAT.FLAT, WHITE).box(0, 0, 0.004, 0.42, 0.28, 0.012).push(0, 0, 0.018).mat(MAT.FLAT, 0x1c1c1a); text(g, '13', 0.17); g.pop().pop();
  return { parts: [{ name: 'hull', geo: g }], exhaust: [-1.85, 1.6, 0.9] };
}

// ================================================================ Molot family chassis
/** Slab-sided hover hull without its lift gear: prow like an axe head, closed belly. Deck at y = 1.92. */
function molotHull(): Geo {
  const g = new Geo();
  g.mat(MAT.PAINT, PACT_DK).profile([[-3.95, 0.62], [-3.7, 0.44], [3.2, 0.44], [4.05, 1.12], [-3.95, 1.12]], 0, 2.36);
  g.mat(MAT.PAINT, PACT).profile([[-4.05, 1.1], [4.05, 1.1], [4.32, 1.34], [2.3, 1.92], [-4.05, 1.92]], 0, 3.5);
  g.mirror(() => {
    // slit lamps recessed in the prow
    g.mat(MAT.METAL, DARK).box(1.36, 1.23, 4.17, 0.5, 0.17, 0.2, { bevel: 0.02 }).mat(MAT.LIGHT, 0xffe3b8).box(1.42, 1.23, 4.275, 0.28, 0.05, 0.02).mat(MAT.LIGHT, 0xd98a2e).box(1.18, 1.23, 4.275, 0.07, 0.05, 0.02);
    g.mat(MAT.METAL, STEEL).box(0.8, 0.94, 3.95, 0.14, 0.28, 0.22, { bevel: 0.03 });
  });
  // hull seams, worn deck edge, bolted belly plates
  g.mirror(() => { g.mat(MAT.FLAT, 0x2a2c2d); for (const z of [2.0, 0.5, -1.0, -2.5]) g.box(1.752, 1.52, z, 0.012, 0.76, 0.025); g.mat(MAT.METAL, 0x8f9192).box(1.75, 1.918, -0.9, 0.02, 0.02, 6.1); bolts(g, [1.76, 1.84, 1.8], [1.76, 1.84, -3.8], 14); });
  // prow beam, armoured driver's slot in the centre, twin grilles
  g.mat(MAT.PAINT, PACT_DK).box(0, 1.27, 4.28, 2.0, 0.16, 0.14, { bevel: 0.03 });
  g.push(0, 1.63, 3.31, 0.279);
  g.mat(MAT.PAINT, PACT_DK).box(1.12, 0.1, -0.35, 0.92, 0.2, 1.05, { taper: [0.75, 0.6], shear: [0, -0.12] }).mat(MAT.GLASS, 0x1e2a30).box(1.12, 0.12, 0.08, 0.55, 0.07, 0.1, { rx: 0.6 });
  g.mat(MAT.PAINT, PACT).box(1.12, 0.21, -0.48, 0.52, 0.05, 0.46, { bevel: 0.02 });
  g.push(-0.95, 0, -0.38); grille(g, 1.15, 0.95, 5, PACT); g.pop();
  g.mat(MAT.PAINT, PACT_DK).box(0, 0.05, 0.48, 3.1, 0.1, 0.06);
  g.pop();
  // exhaust box, right flank
  g.mat(MAT.METAL, 0x2b2927).box(-1.84, 1.66, 1.75, 0.2, 0.3, 1.1, { bevel: 0.03 }); for (let i = 0; i < 4; i++) g.mat(MAT.METAL, 0x47433d).box(-1.95, 1.66, 1.4 + i * 0.24, 0.03, 0.24, 0.06);
  tailLamps(g, 1.45, 1.6, -4.08);
  return g;
}

/** Closed solid lofted through sections along Z; every section lists the same number of [x, y] points in order round a convex outline. */
function hullLoft(g: Geo, st: { z: number; p: P2[] }[]) {
  const mid = (s: { p: P2[] }): P2 => [s.p.reduce((t, q) => t + q[0], 0) / s.p.length, s.p.reduce((t, q) => t + q[1], 0) / s.p.length];
  const tri = (a: P3, b: P3, c: P3, o: P3) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], d = (u[1] * v[2] - u[2] * v[1]) * (a[0] - o[0]) + (u[2] * v[0] - u[0] * v[2]) * (a[1] - o[1]) + (u[0] * v[1] - u[1] * v[0]) * (a[2] - o[2]); if (d < 0) g.tri(a, c, b); else g.tri(a, b, c); };
  for (let k = 0; k < st.length - 1; k++) { const A = st[k], B = st[k + 1], m = mid(A), n = mid(B), o: P3 = [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2, (A.z + B.z) / 2]; A.p.forEach((_, i) => { const j = (i + 1) % A.p.length, P = (s: typeof A, q: number): P3 => [s.p[q][0], s.p[q][1], s.z]; tri(P(A, i), P(A, j), P(B, j), o); tri(P(A, i), P(B, j), P(B, i), o); }); }
  for (const [s, q] of [[st[0], st[1]], [st[st.length - 1], st[st.length - 2]]]) for (let i = 1; i < s.p.length - 1; i++) tri([s.p[0][0], s.p[0][1], s.z], [s.p[i][0], s.p[i][1], s.z], [s.p[i + 1][0], s.p[i + 1][1], s.z], [...mid(q), q.z] as P3);
}
/** Thrust nozzle blowing towards -Z: flared petals round a lit throat. */
function nozzle(g: Geo, x: number, y: number, z: number, r: number) {
  g.mat(MAT.METAL, 0x34363a).cyl(x, y, z, r * 0.92, r, 0.34, 'z', 10, false).cyl(x, y, z + 0.1, r * 1.08, r * 1.08, 0.08, 'z', 10).mat(MAT.LIGHT, ARC).cyl(x, y, z - 0.165, r * 0.8, r * 0.8, 0.02, 'z', 10);
  g.mat(MAT.METAL, 0x55585b); for (const d of [-0.36, 0.36]) g.box(x, y + d * r, z - 0.2, r * 1.6, 0.035, 0.12, { rx: 0.2 }); g.mat(MAT.PAINT, PACT_DK).cyl(x, y, z - 0.18, r * 0.32, r * 0.4, 0.06, 'z', 8);
}
/** Howitzer lift gear, one side at +X: a deep armoured pontoon with a lit keel, and two stabiliser legs folded up against the hull. */
function pontoon(g: Geo) {
  const sec = (z: number, xi: number, xo: number, y0: number, y1: number, e = 0) => ({ z, p: [[xi + 0.16, y0 - e], [xo - 0.2, y0 - e], [xo + e, y0 + (y1 - y0) * 0.4], [xo + e, y1 - 0.1], [xo - 0.08, y1 + e], [xi, y1 + e], [xi - e, y0 + 0.16]] as P2[] });
  g.mat(MAT.PAINT, PACT_DK); hullLoft(g, [sec(-4.2, 1.32, 2.0, 0.62, 1.04), sec(-3.75, 1.2, 2.2, 0.39, 1.1), sec(3.05, 1.2, 2.2, 0.39, 1.1), sec(3.95, 1.3, 2.08, 0.6, 1.14), sec(4.45, 1.5, 1.85, 0.94, 1.16)]);
  // frames, side armour and a rubber rubbing strake
  g.mat(MAT.PAINT, PACT); for (const z of [-3.6, -2.1, -0.6, 0.9, 2.4]) hullLoft(g, [sec(z - 0.07, 1.2, 2.2, 0.39, 1.1, 0.025), sec(z + 0.07, 1.2, 2.2, 0.39, 1.1, 0.025)]);
  for (const [i, z] of [-2.85, -1.35, 0.15, 1.65].entries()) { g.mat(MAT.PAINT, i % 2 ? 0x656768 : 0x767879).box(2.21, 0.86, z, 0.05, 0.26, 1.2, { bevel: 0.015 }); bolts(g, [2.245, 0.94, z - 0.5], [2.245, 0.94, z + 0.5], 4, 0.03); }
  g.mat(MAT.LIGHT, ARC).box(1.68, 0.36, -0.3, 0.5, 0.06, 6.7); for (const z of [-2.85, -1.35, 0.15, 1.65]) g.box(2.115, 0.53, z, 0.03, 0.07, 1.1, { rz: -0.62 });
  // louvred intakes along the top of the pontoon, piping, end nozzle
  for (const z of [-2.85, -1.35, 0.15, 1.65]) { g.push(1.98, 1.1, z); grille(g, 0.3, 0.95, 5, PACT); g.pop(); }
  nozzle(g, 1.66, 0.82, -4.32, 0.26);
  // folded stabiliser legs: hinge block, box leg, ram, round foot
  for (const [z, y1, lean] of [[3.2, 2.12, -0.28], [-3.5, 1.84, -0.3]] as const) {
    g.mat(MAT.PAINT, PACT_DK).box(1.86, 1.26, z, 0.26, 0.34, 0.46, { bevel: 0.04 }).mat(MAT.METAL, 0x77797b).cyl(1.98, 1.26, z, 0.1, 0.1, 0.12, 'x', 8);
    const top: P3 = [2.02, y1, z + lean], len = Math.hypot(y1 - 1.26, lean); g.push(1.98, (1.26 + y1) / 2, z + lean / 2, Math.atan2(lean, y1 - 1.26)).mat(MAT.PAINT, 0x767879).box(0, 0, 0, 0.18, len, 0.24, { bevel: 0.03 }).mat(MAT.FLAT, ORANGE).box(0.005, len * 0.28, 0, 0.185, 0.07, 0.25).pop();
    g.mat(MAT.METAL, 0xa3a5a6); rod(g, [2.04, 1.3, z + 0.3], [2.04, y1 - 0.12, z + lean + 0.16], 0.035, 6);
    g.push(top[0], top[1] + 0.03, top[2], Math.atan2(lean, y1 - 1.26)).mat(MAT.METAL, STEEL).cyl(0, 0, 0, 0.22, 0.27, 0.07, 'y', 8).pop();
  }
}
/** Carrier lift gear, one side at +X: three gimballed repulsor pods with armour between them. */
function pods(g: Geo) {
  g.mat(MAT.RUBBER, 0x202224).box(1.42, 0.84, -0.25, 0.6, 0.56, 6.5);
  for (const z of [2.95, -0.15, -3.2]) {
    g.push(1.7, 0, z); g.mat(MAT.PAINT, PACT_DK).cyl(0, 0.98, 0, 0.66, 0.66, 0.24, 'y', 12).mat(MAT.PAINT, PACT).cyl(0, 1.13, 0, 0.66, 0.56, 0.06, 'y', 12);
    g.mat(MAT.LIGHT, ARC).cyl(0, 0.81, 0, 0.6, 0.6, 0.1, 'y', 12, false); g.mat(MAT.METAL, 0x34363a).cyl(0, 0.63, 0, 0.46, 0.64, 0.27, 'y', 12); g.mat(MAT.PAINT, 0x656768).cyl(0, 0.45, 0, 0.4, 0.5, 0.12, 'y', 12); g.mat(MAT.LIGHT, ARC).cyl(0, 0.36, 0, 0.3, 0.36, 0.08, 'y', 12);
    // cooling fins on the exposed rim, gimbal yoke, ident tab
    g.mat(MAT.METAL, 0x55585b); for (let i = 0; i < 7; i++) { const a = Math.PI / 2 + (i - 3) * 0.4; g.box(Math.sin(a) * 0.59, 0.7, Math.cos(a) * 0.59, 0.04, 0.32, 0.12, { ry: a, rx: 0.42 }); }
    g.mat(MAT.FLAT, ORANGE).box(0.655, 0.98, 0, 0.04, 0.12, 0.26).mat(MAT.METAL, STEEL).box(0.3, 1.18, 0, 0.36, 0.07, 0.12).cyl(0.44, 1.19, 0, 0.09, 0.07, 0.09, 'y', 8); g.pop();
  }
  // sawtooth armour between the pods
  for (const z of [1.4, -1.68]) for (const d of [0.44, -0.44]) { const a = z + d + 0.42, b = z + d - 0.42; g.mat(MAT.PAINT, d > 0 ? PACT : 0x656768).profile([[a, 1.42], [a, d > 0 ? 0.8 : 0.62], [a - 0.16, 0.62], [b + 0.16, 0.62], [b, d > 0 ? 0.62 : 0.8], [b, 1.42]], 1.82, 0.08); bolts(g, [1.87, 1.32, a - 0.1], [1.87, 1.32, b + 0.1], 3); }
  g.mat(MAT.LIGHT, ARC); for (const z of [1.4, -1.68]) g.box(1.6, 0.545, z, 0.2, 0.04, 1.6);
  nozzle(g, 0.62, 0.86, -4.1, 0.24);
}

// ================================================================ Molot Howitzer
function huntsmanE(r: () => number): Model {
  const g = molotHull(); g.mirror(() => pontoon(g));
  // deck: turret ring, side lockers, folded gun crutch on the glacis
  g.mat(MAT.PAINT, PACT_DK).cyl(0, 1.94, -1.35, 1.6, 1.55, 0.1, 'y', 20);
  g.mirror(() => g.mat(MAT.PAINT, PACT).box(1.42, 2.03, 1.42, 0.5, 0.22, 1.2, { bevel: 0.03 }));
  g.mat(MAT.PAINT, PACT_DK).box(0, 1.9, 2.55, 0.9, 0.14, 0.24).mat(MAT.METAL, STEEL);
  rod(g, [0.36, 1.92, 2.55], [0.2, 2.52, 2.72], 0.05, 6); rod(g, [-0.36, 1.92, 2.55], [-0.2, 2.52, 2.72], 0.05, 6); g.box(0, 2.53, 2.72, 0.52, 0.08, 0.14);
  // recoil spade, folded up against the stern
  g.mat(MAT.PAINT, PACT_DK).box(0, 1.42, -4.36, 2.7, 0.86, 0.1, { rx: 0.14 }); for (const x of [-1.05, -0.35, 0.35, 1.05]) g.mat(MAT.METAL, STEEL).box(x, 1.4, -4.44, 0.08, 0.92, 0.1, { rx: 0.14 }).box(x, 1.93, -4.36, 0.16, 0.2, 0.1, { taper: [0.3, 1] });
  g.mirror(() => { g.mat(MAT.METAL, STEEL).box(0.95, 1.02, -4.2, 0.16, 0.18, 0.4); g.mat(MAT.METAL, 0x8f8f88); rod(g, [0.62, 1.7, -4.05], [0.62, 1.25, -4.32], 0.05, 6); });
  cable(g, [[1.77, 1.62, 2.6], [1.77, 1.5, 1.4], [1.77, 1.5, 0.2], [1.77, 1.64, -0.9]], 0.026);

  // --- turret: two slab shoulders with an open slot between them for the ordnance
  const t = new Geo().mat(MAT.PAINT, PACT_DK).box(0, 0.09, -0.35, 3.0, 0.18, 3.6, { bevel: 0.04 });
  const SH: P2[] = [[-2.25, 0.18], [1.25, 0.18], [1.95, 0.62], [1.5, 1.34], [-1.7, 1.52], [-2.25, 1.24]];
  t.mirror(() => {
    t.mat(MAT.PAINT, PACT).profile(SH, 1.14, 0.94);
    t.mat(MAT.PAINT, 0x656768).profile([[-1.55, 0.36], [0.95, 0.36], [1.42, 0.66], [1.16, 1.12], [-1.4, 1.24], [-1.55, 1.12]], 1.63, 0.1);   // applique slab
    t.mat(MAT.METAL, STEEL); for (const [z, y] of [[-1.38, 0.5], [0.85, 0.5], [-1.3, 1.1], [0.95, 1.02]] as P2[]) t.cyl(1.69, y, z, 0.04, 0.04, 0.03, 'x', 6);
    t.mat(MAT.PAINT, PACT_DK).box(0.655, 0.72, 0.5, 0.05, 0.56, 0.66).mat(MAT.METAL, STEEL).cyl(0.6, 0.78, 0.55, 0.23, 0.23, 0.12, 'x', 10);      // trunnion bearing
    t.push(1.14, 1.42, 0.9, 0.056); t.mat(MAT.PAINT, PACT_DK).box(0, 0.02, 0.3, 0.68, 0.1, 0.16, { bevel: 0.02 }); for (let i = 0; i < 4; i++) t.push(-0.24 + i * 0.16, 0.04, 0.3, -0.7).mat(MAT.METAL, 0x303133).cyl(0, 0, 0.1, 0.05, 0.055, 0.28, 'z', 6).pop(); t.pop();
  });
  // slot floor, rear magazine bridging the shoulders, spent-charge chute
  t.mat(MAT.METAL, 0x2a2b2b).box(0, 0.22, -0.2, 1.32, 0.08, 2.9);
  t.mat(MAT.PAINT, PACT_DK).box(0, 0.76, -2.12, 3.1, 1.16, 0.9, { bevel: 0.07 }).mat(MAT.PAINT, PACT).box(0, 1.38, -2.12, 1.36, 0.14, 0.82, { bevel: 0.03 });
  t.mirror(() => t.mat(MAT.PAINT, PACT).box(0.78, 0.76, -2.59, 1.2, 0.84, 0.07, { bevel: 0.025 }).mat(MAT.METAL, STEEL).box(0.3, 0.76, -2.64, 0.05, 0.3, 0.05).cyl(1.35, 0.98, -2.6, 0.04, 0.04, 0.2, 'y', 6).cyl(1.35, 0.54, -2.6, 0.04, 0.04, 0.2, 'y', 6));
  // ready rounds standing in the slot behind the breech
  for (const x of [-0.42, 0.42]) { t.push(x, 1.02, -1.52, -Math.PI / 2, 0, 0, 0.95); shell(t, 0, 0, 0, 0x4a4d4f); t.pop(); }
  // left shoulder: commander's hatch and MG. Right shoulder: panoramic sight and hatch
  t.push(1.14, 1.42, -0.42, 0.056).mat(MAT.PAINT, PACT_DK).cyl(0, 0.05, 0, 0.42, 0.38, 0.16, 'y', 8).cyl(0, 0.15, 0, 0.3, 0.27, 0.07, 'y', 8);
  periscopes(t, [[0, 0.12, 0.4, 0], [0.38, 0.12, 0.1, 1.3]], PACT_DK); t.mat(MAT.METAL, STEEL).box(0, 0.06, 0.5, 0.2, 0.16, 0.34); hmg(t, 0, 0.15, 0.56, PACT_DK); t.pop();
  t.push(-1.14, 1.42, 0.3, 0.056).mat(MAT.PAINT, PACT_DK).box(0, 0.12, 0.1, 0.42, 0.26, 0.42, { bevel: 0.04, taper: [0.85, 0.85] }).mat(MAT.GLASS, 0x283a44).box(0, 0.13, 0.315, 0.24, 0.14, 0.03).mat(MAT.PAINT, PACT_DK).box(0, 0.05, -0.75, 0.56, 0.07, 0.66, { bevel: 0.02 }).pop();
  t.mat(MAT.FABRIC, 0x55554d).cyl(-0.5, 1.56, -2.1, 0.15, 0.15, 1.2 + r() * 0.2, 'x', 8);
  antenna(t, 1.35, 1.26, -2.1, 2.2); antenna(t, -1.4, 1.28, -2.3, 1.6);
  flanks(t, 1.686, 0.82, -0.35, () => { t.push(-0.62, 0.02, 0); chevron(t, 0.5); t.pop(); t.mat(MAT.FLAT, WHITE).push(0.42, 0, 0); text(t, '152', 0.32); t.pop(); });

  // --- 152 mm ordnance: exposed cradle, twin recuperators, slotted brake
  const b = new Geo().mat(MAT.PAINT, PACT_DK).box(0, -0.02, 0.4, 0.62, 0.52, 2.0, { bevel: 0.06 }).mat(MAT.METAL, STEEL).cyl(0, 0, 0, 0.17, 0.17, 1.1, 'x', 10);
  b.box(0, 0, -0.82, 0.54, 0.58, 0.5, { bevel: 0.05 }).mat(MAT.METAL, 0x6d6d66).cyl(0, 0, -1.09, 0.15, 0.13, 0.08, 'z', 10);
  b.mirror(() => { b.mat(MAT.PAINT, PACT).cyl(0.2, 0.33, 0.95, 0.105, 0.105, 2.5, 'z', 8).mat(MAT.METAL, 0x8f8f88).cyl(0.2, 0.33, 2.26, 0.06, 0.06, 0.16, 'z', 8); });
  b.mat(MAT.PAINT, PACT_DK).box(0, 0.24, 2.1, 0.6, 0.36, 0.12, { bevel: 0.03 }).box(0, 0.24, 1.35, 0.6, 0.36, 0.08);
  b.mat(MAT.PAINT, PACT).cyl(0, 0, 2.3, 0.2, 0.17, 1.8, 'z', 12).cyl(0, 0, 4.95, 0.135, 0.105, 3.5, 'z', 12, false);
  b.mat(MAT.PAINT, PACT_DK).cyl(0, 0, 4.15, 0.2, 0.2, 0.6, 'z', 12);                                                  // bore evacuator
  b.mat(MAT.METAL, 0x303133).box(0, 0, 6.72, 0.36, 0.3, 0.16, { bevel: 0.03 }).box(0, 0, 6.98, 0.38, 0.31, 0.12, { bevel: 0.03 }).box(0, 0, 7.22, 0.4, 0.32, 0.12, { bevel: 0.03 }).cyl(0, 0, 6.98, 0.12, 0.12, 0.64, 'z', 10).mat(MAT.FLAT, 0x080808).cyl(0, 0, 7.302, 0.08, 0.08, 0.006, 'z', 10);
  return {
    parts: [{ name: 'hull', geo: g }, { name: 'turret', geo: t, pivot: [0, 1.98, -1.35], parent: 'hull' }, { name: 'gun', geo: b, pivot: [0, 0.78, 0.55], parent: 'turret' }],
    muzzles: [{ part: 'gun', at: [0, 0, 7.32] }], exhaust: [-1.98, 1.66, 1.75],
  };
}

// ================================================================ Pact ammunition carrier
function as10E(r: () => number): Model {
  const g = molotHull(); g.mirror(() => pods(g));
  // --- armoured crew cab: a wedge right across the hull
  g.mat(MAT.PAINT, PACT).profile([[0.95, 1.92], [2.45, 1.92], [1.95, 2.62], [0.95, 2.72]], 0, 3.3, { inset: (_z, y) => (y > 2 ? 0.24 : 0) });
  g.push(0, 2.29, 2.2, -0.62).mat(MAT.GLASS, 0x1c272d); for (const x of [-0.95, -0.32, 0.32, 0.95]) g.box(x, 0.02, 0.012, 0.46, 0.13, 0.05); g.mat(MAT.PAINT, PACT_DK).box(0, 0.13, 0.05, 2.7, 0.05, 0.12).pop();
  g.mat(MAT.PAINT, PACT_DK).cyl(0.85, 2.72, 1.42, 0.34, 0.31, 0.12, 'y', 8).box(-0.85, 2.71, 1.4, 0.56, 0.08, 0.5, { bevel: 0.02 });
  hmg(g, 0.85, 2.74, 1.55, PACT_DK);

  // --- two carousel magazines slung crosswise between slab walls
  const R = 0.95, Y = 2.62, ZS = [-0.32, -2.34];
  const oct = (z: number, r: number, x: number, w: number) => g.profile([0, 1, 2, 3, 4, 5, 6, 7].map((i): P2 => { const a = ((i + 0.5) / 8) * Math.PI * 2; return [z + Math.cos(a) * r, Y + Math.sin(a) * r]; }), x, w);
  const wall: P2[] = [[0.95, 1.92], [0.95, 2.5], [0.42, 2.62], [-1.06, 2.62], [-1.6, 2.62], [-3.08, 2.62], [-3.75, 2.35], [-4.0, 1.92]];
  g.mirror(() => {
    g.mat(MAT.PAINT, PACT).profile(wall, 1.6, 0.2);
    for (const z of ZS) {
      g.mat(MAT.PAINT, PACT_DK);
      oct(z, 0.86, 1.6, 0.34); g.mat(MAT.METAL, 0x2a2b2b); oct(z, 0.74, 1.76, 0.06);   // bearing housing and end face
      for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; g.push(1.8, Y + Math.sin(a) * 0.49, z + Math.cos(a) * 0.49); if (i === 2) g.mat(MAT.FLAT, 0x101010).cyl(0, 0, 0, 0.115, 0.115, 0.05, 'x', 8); else g.mat(MAT.FLAT, OCHRE).cyl(0.01, 0, 0, 0.12, 0.09, 0.07, 'x', 8, false).mat(MAT.FLAT, 0x55585a).cyl(0.11, 0, 0, 0.09, 0, 0.13, 'x', 8, false); g.pop(); }
      g.mat(MAT.PAINT, PACT).cyl(1.8, Y, z, 0.2, 0.17, 0.14, 'x', 8);
    }
  });
  for (const z of ZS) {
    g.mat(MAT.PAINT, PACT); oct(z, R, 0, 2.9); g.mat(MAT.PAINT, PACT_DK); for (const x of [-1.0, 0, 1.0]) oct(z, R + 0.045, x, 0.12);
    g.mat(MAT.PAINT, 0x656768); for (const x of [-0.5, 0.5]) g.box(x, Y + R * 0.924 + 0.02, z, 0.6, 0.05, 0.5, { bevel: 0.015 });                   // loading hatches
  }
  g.mat(MAT.PAINT, PACT_DK).box(0, 2.2, -1.33, 2.9, 0.5, 0.9).box(0, 2.15, -3.4, 2.9, 0.5, 0.8);

  // --- folded knuckle crane along the roof: king post, two booms, hook
  g.mat(MAT.PAINT, PACT_DK).cyl(-0.52, 2.9, -1.33, 0.24, 0.2, 1.1, 'y', 8).box(-0.52, 3.56, -1.33, 0.42, 0.3, 0.46, { bevel: 0.04 });
  g.mat(MAT.PAINT, PACT); g.push(-0.52, 3.66, -1.33, 0.02).box(0, 0.02, 1.15, 0.26, 0.28, 2.5, { bevel: 0.03 }).mat(MAT.PAINT, PACT_DK).box(0.14, 0.02, 2.42, 0.62, 0.36, 0.26, { bevel: 0.03 });
  g.mat(MAT.PAINT, PACT).box(0.3, 0.0, 0.9, 0.2, 0.22, 3.1, { bevel: 0.03 }).mat(MAT.METAL, 0x8f8f88).cyl(0, 0.22, 1.2, 0.045, 0.045, 1.5, 'z', 6).mat(MAT.METAL, STEEL).cyl(0, 0.22, 0.55, 0.075, 0.075, 0.9, 'z', 8);
  g.mat(MAT.FLAT, ORANGE).box(0.3, 0, -0.68, 0.22, 0.24, 0.12).mat(MAT.METAL, DARK).cyl(0.3, -0.25, -0.62, 0.02, 0.02, 0.35, 'y', 5).box(0.3, -0.45, -0.62, 0.07, 0.16, 0.18, { bevel: 0.03 }).pop();

  // --- stern: transfer chute that mates with the howitzer, flanked by charge lockers
  g.mat(MAT.PAINT, PACT_DK).box(0, 2.02, -4.1, 0.96, 0.62, 0.5, { bevel: 0.04 }).mat(MAT.METAL, 0x1c1c1c).box(0, 2.06, -4.36, 0.66, 0.36, 0.03).mat(MAT.PAINT, PACT).box(0, 1.76, -4.55, 0.74, 0.07, 0.5).mirror(() => g.box(0.35, 1.84, -4.55, 0.05, 0.2, 0.5));
  g.mat(MAT.METAL, 0x77766e); for (const z of [-4.44, -4.6, -4.74]) g.cyl(0, 1.82, z, 0.035, 0.035, 0.64, 'x', 6);
  g.mirror(() => g.mat(MAT.PAINT, PACT).box(1.05, 1.5, -4.16, 0.82, 0.62, 0.22, { bevel: 0.03 }).mat(MAT.METAL, STEEL).box(1.05, 1.62, -4.29, 0.2, 0.05, 0.04));
  g.mat(MAT.FABRIC, 0x55554d).cyl(0.6, 2.62, -3.42, 0.14, 0.14, 1.3 + r() * 0.2, 'x', 8);
  antenna(g, -1.3, 2.62, 1.1, 2.0);
  cable(g, [[1.77, 1.62, 2.6], [1.77, 1.5, 1.4], [1.77, 1.5, 0.2], [1.77, 1.64, -0.9]], 0.026);

  // --- markings
  flanks(g, 1.756, 1.62, -1.33, s => { g.push(0, 0.02, 0); chevron(g, 0.42); g.pop(); g.mat(MAT.FLAT, WHITE).push(s * 1.25, 0, 0); text(g, '152', 0.26); g.pop(); });
  return { parts: [{ name: 'hull', geo: g }], exhaust: [-1.98, 1.66, 1.75] };
}

export const models: Record<string, (r: () => number) => Model> = { as10, huntsman_e: huntsmanE, as10_e: as10E };
