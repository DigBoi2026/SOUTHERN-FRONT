// Boxer CRV: 8x8 drive module, seam, angular mission module, two-man Lance turret with 30 mm and a Spike pod.
// Datum: hull 7.9 x 2.98 m, axles at z = 2.60 / 1.15 / -0.65 / -2.10, tyre radius 0.66, module roof at 2.42 m.
import { Geo, MAT, type Model } from '../render/kit';
export const budget = 7500;

const PAINT = 0x6f6d4e, PANEL = 0x7a785a, SHADE = 0x5f5e44, STEEL = 0x3c3c37, DARK = 0x1d1d1b;
const AXLES = [2.6, 1.15, -0.65, -2.1], WHEEL_R = 0.66, ROOF = 2.42;
type P2 = [number, number];
type V3 = [number, number, number];

/** Stack of plan outlines ([x, z] points, equal counts) joined by flat facets and capped top and bottom. */
function loft(g: Geo, layers: { y: number; p: P2[] }[]): void {
  const n = layers[0].p.length; let area = 0;
  for (let i = 0; i < n; i++) { const a = layers[0].p[i], b = layers[0].p[(i + 1) % n]; area += a[1] * b[0] - b[1] * a[0]; }
  const ls = area > 0 ? layers : layers.map(l => ({ y: l.y, p: [...l.p].reverse() }));
  const at = (l: { y: number; p: P2[] }, i: number): V3 => [l.p[i % n][0], l.y, l.p[i % n][1]];
  for (let k = 0; k < ls.length - 1; k++) for (let i = 0; i < n; i++) g.quad(at(ls[k], i), at(ls[k], i + 1), at(ls[k + 1], i + 1), at(ls[k + 1], i));
  const lo = ls[0], hi = ls[ls.length - 1];
  for (let i = 1; i < n - 1; i++) g.tri(at(hi, 0), at(hi, i), at(hi, i + 1)).tri(at(lo, 0), at(lo, i + 1), at(lo, i));
}
/** Left/right symmetric outline from its +X half, listed rear to front. */
const sym = (half: P2[]): P2[] => [...half, ...[...half].reverse().map(([x, z]): P2 => [-x, z])];

/** Flat disc facing +X (dir 1) or -X (dir -1). */
function disc(g: Geo, x: number, r: number, seg: number, dir: 1 | -1): void {
  const p = (i: number): V3 => { const a = (i / seg) * Math.PI * 2 * dir; return [x, Math.cos(a) * r, Math.sin(a) * r]; };
  for (let i = 0; i < seg; i++) g.tri([x, 0, 0], p(i), p(i + 1));
}
/** Left-hand road wheel. Hidden faces are left out: there are eight of these. */
function wheel(g: Geo, z: number): void {
  const R = WHEEL_R - 0.014;
  g.push(1.215, WHEEL_R, z).mat(MAT.RUBBER, 0x18181a);
  g.cyl(-0.02, 0, 0, R, R, 0.34, 'x', 16, false).cyl(0.19, 0, 0, R, 0.54, 0.08, 'x', 16, false);
  disc(g, 0.23, 0.54, 16, 1); disc(g, -0.19, R, 16, -1);
  // open-face tread bars, set so that one always meets the ground
  g.mat(MAT.RUBBER, 0x222224);
  for (let i = 0; i < 12; i++) {
    const h = 0.06, y0 = -(R - 0.03), y1 = -Math.sqrt(WHEEL_R * WHEEL_R - h * h), x0 = -0.17, x1 = 0.17, x2 = 0.225;
    g.push(0, 0, 0, (i / 12) * Math.PI * 2);
    g.quad([x0, y1, -h], [x1, y1, -h], [x1, y1, h], [x0, y1, h]).quad([x1, y1, -h], [x2, y0 + 0.07, -h], [x2, y0 + 0.07, h], [x1, y1, h]);
    g.quad([x0, y1, h], [x1, y1, h], [x1, y0, h], [x0, y0, h]).quad([x0, y1, -h], [x0, y0, -h], [x1, y0, -h], [x1, y1, -h]);
    g.pop();
  }
  g.mat(MAT.PAINT, SHADE).cyl(0.24, 0, 0, 0.38, 0.33, 0.05, 'x', 12, false); disc(g, 0.264, 0.33, 12, 1);
  g.mat(MAT.METAL, 0x2c2c28); disc(g, 0.268, 0.24, 12, 1);
  g.mat(MAT.PAINT, PAINT).cyl(0.28, 0, 0, 0.15, 0.11, 0.05, 'x', 8, false); disc(g, 0.305, 0.11, 8, 1);
  g.pop();
}

function buildHull(): Geo {
  const g = new Geo();
  // ---- running gear: belly tub, axles, wheels
  g.mat(MAT.PAINT, SHADE).profile([[-3.7, 0.75], [-3.3, 0.52], [2.85, 0.52], [3.75, 1.12], [3.75, 1.45], [-3.8, 1.45]], 0, 1.72);
  g.mirror(() => {
    for (const z of AXLES) {
      wheel(g, z);
      g.mat(MAT.METAL, STEEL).cyl(0.93, 0.66, z, 0.09, 0.09, 0.3, 'x', 6, false).box(0.93, 0.98, z, 0.14, 0.62, 0.16);
    }
  });
  // ---- drive module: side sponsons with cut-outs over each bogie pair
  const side: P2[] = [[-3.93, 1.0], [-3.1, 1.0], [-2.84, 1.41], [0.02, 1.41], [0.14, 1.12], [0.38, 1.12], [0.5, 1.41], [3.24, 1.41], [3.46, 1.12], [3.6, 1.12], [3.6, 1.66], [-3.93, 1.66]];
  g.mat(MAT.PAINT, PAINT).mirror(() => { g.profile(side, 1.17, 0.64); });
  // dark liner above the wheels
  g.mat(MAT.FLAT, DARK).mirror(() => { g.box(1.17, 1.37, 1.9, 0.56, 0.07, 2.6).box(1.17, 1.37, -1.4, 0.56, 0.07, 2.7); });
  // blunt nose with chamfered corners
  g.mat(MAT.PAINT, PAINT);
  loft(g, [{ y: 1.04, p: sym([[1.3, 3.45], [1.3, 3.5], [1.02, 3.72]]) }, { y: 1.28, p: sym([[1.49, 3.45], [1.49, 3.55], [1.16, 3.95]]) }, { y: 1.62, p: sym([[1.49, 3.45], [1.49, 3.5], [1.16, 3.93]]) }]);
  // glacis and driver compartment
  const glTop = 2.36, glZ = (y: number) => 3.93 - (y - 1.62) * (1.68 / (glTop - 1.62)), glA = Math.atan((glTop - 1.62) / 1.68);
  loft(g, [{ y: 1.62, p: sym([[1.49, 0.7], [1.49, 3.5], [1.16, 3.93]]) }, { y: glTop, p: sym([[1.27, 0.7], [1.27, 1.98], [1.02, 2.25]]) }]);
  // ---- seam, then mission module
  g.mat(MAT.FLAT, 0x24241f).box(0, 1.98, 0.62, 2.5, 0.74, 0.3);
  g.mat(MAT.PAINT, PAINT);
  loft(g, [{ y: 1.68, p: sym([[1.4, -3.88], [1.4, 0.62]]) }, { y: 1.86, p: sym([[1.49, -3.95], [1.49, 0.56]]) }, { y: ROOF, p: sym([[1.3, -3.78], [1.3, 0.36]]) }]);
  const lean = Math.atan(0.19 / (ROOF - 1.86));
  g.mirror(() => {
    // bolt-on armour panels on the module, leaning with the wall
    [[-3.36, 1.0], [-2.28, 1.04], [-1.2, 1.0], [-0.13, 1.02]].forEach(([z, l], i) => {
      g.mat(MAT.PAINT, i % 2 ? PANEL : 0x74724f).push(1.42, 2.14, z, 0, 0, lean).box(0, 0, 0, 0.09, 0.46, l);
      g.mat(MAT.METAL, 0x4e4d3c); for (const b of [-0.38, 0.38]) for (const y of [-0.15, 0.15]) g.quad([0.049, y - 0.025, b + 0.025], [0.049, y - 0.025, b - 0.025], [0.049, y + 0.025, b - 0.025], [0.049, y + 0.025, b + 0.025]);
      g.pop();
    });
    // lower drive-module armour
    g.mat(MAT.PAINT, PANEL);
    g.box(1.475, 1.535, 2.0, 0.05, 0.2, 2.3).box(1.475, 1.535, -1.55, 0.05, 0.2, 2.4).box(1.475, 1.38, 0.26, 0.05, 0.42, 0.2).box(1.475, 1.34, -3.5, 0.05, 0.46, 0.62);
    // steps between the bogies
    g.mat(MAT.METAL, STEEL).box(1.32, 0.83, 0.25, 0.26, 0.05, 0.32).box(1.4, 0.97, 0.12, 0.04, 0.32, 0.04).box(1.4, 0.97, 0.38, 0.04, 0.32, 0.04);
    // module lifting lugs
    g.box(1.24, ROOF + 0.05, 0.2, 0.05, 0.1, 0.16).box(1.24, ROOF + 0.05, -3.6, 0.05, 0.1, 0.16);
  });
  // ---- nose: lamps behind brush guards, tow points, winch slot, plate
  g.mirror(() => {
    g.mat(MAT.FLAT, DARK).box(0.92, 1.45, 3.935, 0.44, 0.23, 0.05);
    g.mat(MAT.LIGHT, 0xfff2cf).cyl(0.82, 1.46, 3.965, 0.075, 0.075, 0.03, 'z', 10).cyl(1.0, 1.46, 3.965, 0.06, 0.06, 0.03, 'z', 10);
    g.mat(MAT.LIGHT, 0xd98324).box(1.33, 1.46, 3.76, 0.17, 0.09, 0.04, { ry: 0.88 });
    g.mat(MAT.METAL, STEEL).box(0.92, 1.595, 4.0, 0.52, 0.035, 0.12).box(0.68, 1.45, 4.01, 0.03, 0.3, 0.1).box(1.16, 1.45, 3.98, 0.03, 0.3, 0.1);
    g.box(0.66, 1.1, 3.86, 0.09, 0.2, 0.2).cyl(0.66, 1.08, 3.97, 0.06, 0.06, 0.16, 'x', 8);
  });
  g.mat(MAT.FLAT, DARK).box(0, 1.4, 3.935, 0.7, 0.12, 0.05).mat(MAT.FLAT, 0xe6e4da).box(0.12, 1.55, 3.945, 0.44, 0.11, 0.03).mat(MAT.FLAT, 0x23231f);
  [0, 0.09, 0.22].forEach(x => g.box(0.01 + x, 1.55, 3.965, x === 0.22 ? 0.09 : 0.035, 0.07, 0.01));
  // ---- glacis: engine deck to the left, driver to the right, splash rail, stowed tow cable
  g.push(0, 1.99, glZ(1.99), glA);
  g.mat(MAT.PAINT, PANEL).box(0.5, 0.015, 0.1, 1.0, 0.05, 1.05);
  g.mat(MAT.FLAT, 0x20201d).box(0.5, 0.045, -0.05, 0.82, 0.02, 0.56);
  g.mat(MAT.METAL, STEEL); for (let i = 0; i < 6; i++) g.box(0.5, 0.06, -0.28 + i * 0.092, 0.82, 0.03, 0.045, { rx: -0.45 });
  g.mat(MAT.PAINT, SHADE).box(0, 0.05, 0.72, 2.2, 0.09, 0.03).box(-0.6, 0.02, 0.26, 0.72, 0.04, 0.6);
  g.mat(MAT.METAL, 0x55534a).cyl(-0.6, 0.06, 0.42, 0.022, 0.022, 0.62, 'x', 5, false).cyl(-0.6, 0.06, 0.12, 0.022, 0.022, 0.62, 'x', 5, false).box(-0.27, 0.06, 0.27, 0.05, 0.05, 0.34).box(-0.93, 0.06, 0.27, 0.05, 0.05, 0.34);
  g.pop();
  // driver station: raised collar, three periscopes, hatch
  g.mat(MAT.PAINT, PANEL).box(-0.62, glTop + 0.04, 1.62, 0.92, 0.12, 0.92, { taper: [0.88, 0.9] });
  g.mat(MAT.PAINT, SHADE).cyl(-0.62, glTop + 0.13, 1.5, 0.33, 0.3, 0.07, 'y', 12);
  for (const a of [-0.65, 0, 0.65]) {
    g.push(-0.62 - Math.sin(-a) * 0.45, glTop + 0.14, 1.5 + Math.cos(a) * 0.45, 0, a).mat(MAT.PAINT, SHADE).box(0, 0, 0, 0.26, 0.15, 0.13).mat(MAT.GLASS, 0x1b2b2f).box(0, 0.01, 0.07, 0.2, 0.08, 0.015).pop();
  }
  // power pack roof plate, intake grille
  g.mat(MAT.PAINT, PANEL).box(0.55, glTop + 0.02, 1.5, 1.1, 0.05, 1.1).mat(MAT.FLAT, 0x20201d).cyl(0.55, glTop + 0.05, 1.5, 0.4, 0.4, 0.03, 'y', 14);
  g.mat(MAT.METAL, STEEL); for (let i = -3; i <= 3; i++) g.box(0.55, glTop + 0.07, 1.5 + i * 0.105, 2 * Math.sqrt(0.16 - (i * 0.105) ** 2), 0.02, 0.035);
  // drive module flanks: exhaust louvre on the left, driver-side stowage bin on the right
  const dl = Math.atan(0.22 / (glTop - 1.62));
  g.push(1.4, 1.99, 1.55, 0, 0, dl).mat(MAT.FLAT, DARK).box(0, 0, 0, 0.05, 0.44, 1.0).mat(MAT.METAL, 0x45443a);
  for (let i = 0; i < 5; i++) g.box(0.04, -0.17 + i * 0.085, 0, 0.09, 0.025, 1.0, { rz: -0.5 });
  g.box(0.02, 0, 0.52, 0.09, 0.5, 0.05).box(0.02, 0, -0.52, 0.09, 0.5, 0.05).pop();
  g.push(-1.4, 1.98, 1.5, 0, 0, -dl).mat(MAT.PAINT, PANEL).box(0, 0, 0, 0.12, 0.46, 1.1).mat(MAT.METAL, STEEL).box(-0.07, 0.1, 0.3, 0.03, 0.05, 0.12).box(-0.07, 0.1, -0.3, 0.03, 0.05, 0.12).pop();
  // mirrors on stalks
  g.mirror(() => {
    g.mat(MAT.METAL, STEEL).box(1.42, 2.2, 2.32, 0.42, 0.035, 0.035, { rz: 0.5 }).box(1.42, 2.02, 2.32, 0.4, 0.03, 0.03, { rz: 0.1 });
    g.mat(MAT.PAINT, SHADE).box(1.62, 2.18, 2.32, 0.2, 0.36, 0.08).mat(MAT.GLASS, 0x8fa3a8).box(1.62, 2.18, 2.275, 0.16, 0.3, 0.012);
  });
  // ---- module roof
  g.mat(MAT.PAINT, SHADE).cyl(0, ROOF + 0.025, -0.95, 1.16, 1.12, 0.05, 'y', 20);
  g.mat(MAT.PAINT, PANEL).box(-0.6, ROOF + 0.03, -3.05, 0.8, 0.08, 0.8).box(0.6, ROOF + 0.03, -3.05, 0.8, 0.08, 0.8);
  g.mat(MAT.METAL, STEEL).box(-0.6, ROOF + 0.09, -3.35, 0.3, 0.04, 0.05).box(0.6, ROOF + 0.09, -3.35, 0.3, 0.04, 0.05);
  // camouflage net roll strapped across the rear deck
  g.mat(MAT.FABRIC, 0x5a5a3a).cyl(0, ROOF + 0.13, -3.62, 0.13, 0.13, 1.7, 'x', 8).mat(MAT.FABRIC, 0x2f2d24); for (const x of [-0.6, 0, 0.6]) g.cyl(x, ROOF + 0.13, -3.62, 0.137, 0.137, 0.05, 'x', 8, false);
  // ---- rear: ramp with door, bins, jerry cans, lamps, tow pintle
  const rearLean = -Math.atan(0.17 / (ROOF - 1.86));
  g.mat(MAT.PAINT, PAINT).box(0, 1.33, -3.9, 1.62, 0.72, 0.12);
  g.mat(MAT.PAINT, PANEL).box(0, 1.5, -3.99, 1.5, 0.94, 0.1);
  g.push(0, 2.13, -3.87, -rearLean).box(0, 0, 0, 1.5, 0.44, 0.1).mat(MAT.GLASS, 0x1b2b2f).box(0.35, 0.02, -0.055, 0.26, 0.12, 0.015).pop();
  g.mat(MAT.PAINT, SHADE).box(0, 1.5, -4.05, 0.74, 0.8, 0.04).mat(MAT.METAL, STEEL).box(-0.26, 1.54, -4.09, 0.05, 0.22, 0.04).box(0, 0.98, -4.0, 1.3, 0.05, 0.16).cyl(0, 0.82, -3.86, 0.07, 0.07, 0.26, 'z', 8);
  g.mirror(() => {
    g.mat(MAT.PAINT, PANEL).box(1.13, 1.55, -4.02, 0.56, 0.5, 0.2).mat(MAT.METAL, STEEL).box(1.13, 1.7, -4.13, 0.12, 0.05, 0.03);
    g.mat(MAT.FLAT, DARK).box(1.2, 1.15, -3.95, 0.42, 0.15, 0.06).mat(MAT.LIGHT, 0xb3261e).box(1.3, 1.15, -3.985, 0.13, 0.09, 0.02).mat(MAT.LIGHT, 0xd98324).box(1.12, 1.15, -3.985, 0.1, 0.09, 0.02);
    g.mat(MAT.RUBBER, 0x1b1b1c).box(1.23, 0.88, -3.05, 0.42, 0.4, 0.03, { rx: 0.15 });
    g.mat(MAT.METAL, STEEL).box(0.62, 0.98, -3.95, 0.09, 0.18, 0.18);
  });
  g.mat(MAT.FLAT, 0xe6e4da).box(-1.13, 1.52, -4.125, 0.36, 0.13, 0.012);
  g.mat(MAT.FLAT, 0x23231f); [-0.1, -0.02, 0.09].forEach((x, i) => g.box(-1.13 - x, 1.52, -4.133, i === 2 ? 0.09 : 0.035, 0.08, 0.01));
  // whip antennas on sprung bases
  for (const [x, z, h] of [[1.12, -3.35, 2.1], [-1.12, -3.35, 1.7]] as V3[]) {
    g.mat(MAT.METAL, 0x2b2b27).cyl(x, ROOF + 0.09, z, 0.055, 0.04, 0.18, 'y', 6).push(x, ROOF + 0.18, z, -0.07).cyl(0, h / 2, 0, 0.016, 0.007, h, 'y', 4, false).pop();
  }
  return g;
}

function buildTurret(): Geo {
  const g = new Geo().mat(MAT.PAINT, SHADE).cyl(0, 0.04, 0, 1.0, 1.0, 0.1, 'y', 20, false);
  // core under faceted armour: undercut skirt, belt line, long sloped roof edge
  g.mat(MAT.PAINT, PAINT);
  loft(g, [{ y: 0.07, p: sym([[0.8, -1.35], [1.0, -1.0], [0.98, 0.55], [0.3, 0.85]]) }, { y: 0.34, p: sym([[0.92, -1.6], [1.2, -1.15], [1.14, 0.7], [0.3, 1.0]]) }, { y: 0.8, p: sym([[0.74, -1.48], [0.9, -1.1], [0.84, 0.1], [0.3, 0.2]]) }]);
  // cheek wedges either side of the gun slot
  g.mirror(() => {
    loft(g, [{ y: 0.1, p: [[0.26, 0.5], [0.96, 0.5], [0.8, 1.02], [0.26, 1.2]] }, { y: 0.34, p: [[0.26, 0.5], [1.15, 0.5], [0.9, 1.22], [0.26, 1.42]] }, { y: 0.79, p: [[0.26, 0.05], [0.85, 0.05], [0.7, 0.3], [0.26, 0.36]] }]);
    // side armour plates on the leaning upper wall
    g.mat(MAT.PAINT, PANEL).push(1.05, 0.58, -0.72, 0, 0, 0.58).box(0, 0, 0, 0.06, 0.4, 0.78).pop().mat(MAT.PAINT, PAINT);
    // smoke dischargers: two rows of three, fanned
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++)
      g.push(0.99 - j * 0.09, 0.56 + j * 0.13, 0.62 - i * 0.19 - j * 0.06, -0.55, 0.55 + i * 0.22).mat(MAT.METAL, 0x45443a).cyl(0, 0, 0.09, 0.05, 0.052, 0.24, 'z', 7).mat(MAT.FLAT, 0x17171a).box(0, 0, 0.21, 0.056, 0.056, 0.006, { rz: 0.4 }).pop();
    g.mat(MAT.PAINT, PAINT);
  });
  g.mat(MAT.FLAT, DARK).box(0, 0.36, 0.9, 0.52, 0.5, 0.16);
  g.mat(MAT.PAINT, PANEL).box(0, 0.78, 0.42, 0.56, 0.08, 0.7, { rx: 0.14 });
  // roof: gunner sight right front, crew hatches with periscopes
  g.mat(MAT.PAINT, SHADE).box(-0.52, 0.95, 0.1, 0.42, 0.34, 0.5, { bevel: 0.05 }).mat(MAT.FLAT, DARK).box(-0.52, 0.97, 0.355, 0.32, 0.2, 0.02).mat(MAT.GLASS, 0x6b2f2a).box(-0.6, 0.97, 0.368, 0.12, 0.14, 0.012).mat(MAT.GLASS, 0x27424a).box(-0.44, 0.97, 0.368, 0.12, 0.14, 0.012);
  for (const x of [-0.44, 0.44]) {
    g.mat(MAT.PAINT, PANEL).cyl(x, 0.83, -0.52, 0.34, 0.32, 0.08, 'y', 12).mat(MAT.PAINT, SHADE).cyl(x, 0.89, -0.52, 0.27, 0.23, 0.06, 'y', 12).mat(MAT.METAL, STEEL).box(x, 0.94, -0.6, 0.18, 0.03, 0.04);
    for (const a of [-0.7, 0, 0.7]) g.push(x + Math.sin(a) * 0.38, 0.86, -0.52 + Math.cos(a) * 0.38, 0, a).mat(MAT.PAINT, SHADE).box(0, 0, 0, 0.19, 0.12, 0.09).mat(MAT.GLASS, 0x1b2b2f).box(0, 0.01, 0.05, 0.14, 0.06, 0.012).pop();
  }
  // commander's independent sight on its pedestal, the highest solid point of the vehicle
  g.mat(MAT.PAINT, SHADE).cyl(0.3, 0.9, -1.12, 0.25, 0.21, 0.22, 'y', 12).mat(MAT.METAL, STEEL).cyl(0.3, 1.04, -1.12, 0.17, 0.17, 0.07, 'y', 10);
  g.mat(MAT.PAINT, PANEL).box(0.3, 1.25, -1.12, 0.46, 0.36, 0.42, { bevel: 0.06 }).mat(MAT.FLAT, DARK).box(0.3, 1.26, -0.905, 0.36, 0.22, 0.02);
  g.mat(MAT.GLASS, 0x6b2f2a).cyl(0.21, 1.26, -0.89, 0.075, 0.075, 0.02, 'z', 10).mat(MAT.GLASS, 0x27424a).cyl(0.39, 1.26, -0.89, 0.06, 0.06, 0.02, 'z', 10);
  // Spike pod: two rounds in an armoured box on the left flank
  g.mat(MAT.METAL, STEEL).box(1.13, 0.5, -0.15, 0.3, 0.16, 0.3);
  g.push(1.42, 0.62, -0.1, -0.05);
  g.mat(MAT.PAINT, PANEL).box(0, 0, 0, 0.4, 0.58, 1.42, { bevel: 0.05 }).mat(MAT.PAINT, SHADE).box(0, 0, 0.5, 0.44, 0.62, 0.08).box(0, 0, -0.5, 0.44, 0.62, 0.08);
  for (const y of [-0.135, 0.135]) g.mat(MAT.METAL, 0x2b2b27).cyl(0, y, 0.72, 0.125, 0.125, 0.05, 'z', 12).mat(MAT.FLAT, 0x8a8468).cyl(0, y, 0.748, 0.095, 0.095, 0.012, 'z', 10).mat(MAT.FLAT, DARK).cyl(0, y, -0.715, 0.11, 0.11, 0.02, 'z', 10);
  g.pop();
  // bustle basket with packs and a water can
  g.mat(MAT.METAL, 0x45443a);
  for (const y of [0.24, 0.62]) { g.box(0, y, -2.0, 1.7, 0.03, 0.03); g.mirror(() => { g.box(0.85, y, -1.75, 0.03, 0.03, 0.52); }); }
  for (const x of [-0.84, -0.42, 0, 0.42, 0.84]) g.box(x, 0.43, -2.0, 0.025, 0.4, 0.025);
  g.box(0, 0.24, -1.76, 1.7, 0.02, 0.46);
  g.mat(MAT.FABRIC, 0x5d5b3e).box(-0.52, 0.45, -1.76, 0.56, 0.38, 0.38, { bevel: 0.08 }).mat(MAT.FABRIC, 0x4c4c36).box(0.08, 0.42, -1.76, 0.5, 0.32, 0.36, { bevel: 0.08 }).mat(MAT.PAINT, SHADE).box(0.6, 0.47, -1.76, 0.18, 0.44, 0.34);
  // wind sensor and laser warner
  g.mat(MAT.METAL, 0x2b2b27).cyl(-0.55, 1.08, -1.2, 0.02, 0.015, 0.55, 'y', 5).cyl(-0.55, 1.38, -1.2, 0.045, 0.045, 0.08, 'y', 6);
  return g;
}

function buildGun(): Geo {
  // origin = trunnion. MK30-2: rotor shield, square cradle, thermal sleeve, bare tube, muzzle brake
  const g = new Geo().mat(MAT.PAINT, SHADE).box(0, 0, 0.32, 0.46, 0.4, 0.5, { bevel: 0.07 });
  g.mat(MAT.PAINT, PAINT).box(0, 0, 0.72, 0.28, 0.28, 0.4, { bevel: 0.05 });
  g.mat(MAT.FLAT, DARK).cyl(-0.17, 0.05, 0.575, 0.035, 0.035, 0.03, 'z', 8);   // coaxial MG port
  g.mat(MAT.METAL, 0x34342f).cyl(0, 0, 1.45, 0.105, 0.09, 1.1, 'z', 12).cyl(0, 0, 2.5, 0.064, 0.056, 1.3, 'z', 10);
  g.mat(MAT.METAL, 0x45443a).cyl(0, 0, 1.0, 0.115, 0.115, 0.06, 'z', 12).cyl(0, 0, 1.98, 0.105, 0.105, 0.06, 'z', 12);
  g.mat(MAT.METAL, 0x2b2b27).cyl(0, 0, 3.22, 0.07, 0.09, 0.26, 'z', 10).mat(MAT.FLAT, 0x0e0e0e).cyl(0, 0, 3.352, 0.04, 0.04, 0.01, 'z', 8);
  g.box(0.072, 0, 3.22, 0.03, 0.05, 0.13).box(-0.072, 0, 3.22, 0.03, 0.05, 0.13);
  return g;
}

export const models: Record<string, (r: () => number) => Model> = {
  boxer: () => ({
    parts: [
      { name: 'hull', geo: buildHull() },
      { name: 'turret', geo: buildTurret(), pivot: [0, ROOF, -0.95], parent: 'hull' },
      { name: 'gun', geo: buildGun(), pivot: [0, 0.38, 0.8], parent: 'turret' },
    ],
    muzzles: [{ part: 'gun', at: [0, 0, 3.36] }, { part: 'turret', at: [1.42, 0.79, 0.67] }, { part: 'turret', at: [1.42, 0.52, 0.66] }],
    exhaust: [1.52, 2.0, 1.55],
  }),
};
