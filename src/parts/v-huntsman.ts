// AS9 Huntsman: 155 mm L52 self-propelled howitzer (K9 family).
// Governing geometry: the mantlet is a drum centred exactly on the trunnion, and its crest is tangent to the
// turret roof. It fills the slot in the turret face at every elevation, so the gun lays from -3 to 70 degrees
// without opening a gap or touching the roof.
import { Geo, MAT, type Model } from '../render/kit';

export const budget = 7500;

type P2 = [number, number];   // x, z in plan
const TAU = Math.PI * 2;
const AU = 0x6f6d4e, AU_LO = 0x66644a, AU_HI = 0x767455, STEEL = 0x3b3b36, DARK = 0x1d1d1b, SOOT = 0x2a2825, CANVAS = 0x5d5a42;

/** Solid between two plan outlines of equal length (convex, either winding). */
function loft(g: Geo, lo: P2[], y0: number, hi: P2[], y1: number) {
  let area = 0; lo.forEach((p, i) => { const q = lo[(i + 1) % lo.length]; area += p[0] * q[1] - q[0] * p[1]; });
  if (area > 0) { lo = [...lo].reverse(); hi = [...hi].reverse(); }
  const top = (p: P2): [number, number, number] => [p[0], y1, p[1]];
  for (let i = 0; i < lo.length; i++) {
    const j = (i + 1) % lo.length, a = lo[i], b = lo[j];
    g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], top(hi[j]), top(hi[i]));
  }
  for (let i = 1; i < lo.length - 1; i++) {
    g.tri(top(hi[0]), top(hi[i]), top(hi[i + 1]));
    g.tri([lo[0][0], y0, lo[0][1]], [lo[i + 1][0], y0, lo[i + 1][1]], [lo[i][0], y0, lo[i][1]]);
  }
}

/** Round bar between two points. */
function bar(g: Geo, a: [number, number, number], b: [number, number, number], r: number, seg = 5) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
  g.push(a[0], a[1], a[2], -Math.asin(dy / L), Math.atan2(dx, dz)).cyl(0, 0, L / 2, r, r, L, 'z', seg, false).pop();
}

/** Road wheel, idler or sprocket seen from outside: tyre, dished steel disc, hub. */
function roadWheel(g: Geo, x: number, y: number, z: number, rad: number, w: number, tyre = 0.07) {
  const n = 16, o = w / 2, inner = rad - tyre;
  const P = (a: number, q: number, X: number): [number, number, number] => [x + X, y + Math.cos(a) * q, z + Math.sin(a) * q];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, b = (i + 1) / n * TAU, na: [number, number, number] = [0, Math.cos(a), Math.sin(a)], nb: [number, number, number] = [0, Math.cos(b), Math.sin(b)];
    g.mat(MAT.RUBBER, 0x19191a).tri(P(a, rad, -o), P(b, rad, o), P(a, rad, o), na, nb, na).tri(P(a, rad, -o), P(b, rad, -o), P(b, rad, o), na, nb, nb);
    g.quad(P(a, rad, o), P(b, rad, o), P(b, inner, o - 0.02), P(a, inner, o - 0.02));
    g.mat(MAT.METAL, i % 4 ? 0x5a5842 : 0x504e3b).tri(P(a, inner, o - 0.02), P(b, inner, o - 0.02), P(a, 0, o - 0.09));
    g.tri(P(b, inner, o - 0.02), P(b, 0, o - 0.09), P(a, 0, o - 0.09));
  }
  g.mat(MAT.METAL, 0x46443a).cyl(x + o - 0.05, y, z, rad * 0.32, rad * 0.24, 0.1, 'x', 8);
}

/** One side of the running gear: six road wheels on the ground run, sprocket and idler lifted clear at the ends. */
function runningGear(g: Geo, x: number, w: number) {
  const n = 0.075, x0 = x - w / 2, x1 = x + w / 2;
  const lp: P2[] = [[-2.72, 0], [2.58, 0], [3.26, 0.42], [3.44, 0.64], [3.42, 0.9], [3.24, 1.08], [2.95, 1.14], [-3.0, 1.14], [-3.28, 1.08], [-3.46, 0.9], [-3.48, 0.64], [-3.32, 0.42]];
  g.mat(MAT.TRACK, 0x26241f);
  const N = lp.map((p, i) => {   // mitred outward normal at each corner
    const a = lp[(i + lp.length - 1) % lp.length], b = lp[(i + 1) % lp.length], dz = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dz, dy); return [p[0] - dy / L * n, p[1] + dz / L * n] as P2;
  });
  let run = 0;
  for (let i = 0; i < lp.length; i++) {
    const j = (i + 1) % lp.length, a = lp[i], b = lp[j], c = N[i], d = N[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    g.tri([x0, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]], undefined, undefined, undefined, [0, run], [w, run + L], [0, run + L]).tri([x0, a[1], a[0]], [x1, a[1], a[0]], [x1, b[1], b[0]], undefined, undefined, undefined, [0, run], [w, run], [w, run + L]);
    g.quad([x0, d[1], d[0]], [x1, d[1], d[0]], [x1, c[1], c[0]], [x0, c[1], c[0]]);
    g.quad([x1, c[1], c[0]], [x1, d[1], d[0]], [x1, b[1], b[0]], [x1, a[1], a[0]]).quad([x0, d[1], d[0]], [x0, c[1], c[0]], [x0, a[1], a[0]], [x0, b[1], b[0]]);
    run += L;
  }
  for (let i = 0; i < 6; i++) roadWheel(g, x, n + 0.36, -2.6 + i * 1.01, 0.36, w * 0.84);
  roadWheel(g, x, 0.72, 3.07, 0.3, w * 0.7, 0.05); roadWheel(g, x, 0.72, -3.11, 0.3, w * 0.7, 0.05);
}

// ---- key stations, hull space
const DECK = 1.74, TURRET_Z = -1.25;
// glacis runs from the nose (z 3.62, y 1.08) to the deck break (z 1.55, y DECK)
const GL_A = Math.atan2(DECK - 1.08, 3.62 - 1.55);
const glacisY = (z: number) => 1.08 + (3.62 - z) * Math.tan(GL_A);
// ---- turret space
const ROOF = 1.12, TRUN_Y = 0.58, TRUN_Z = 1.62, DRUM_R = ROOF - TRUN_Y, SLOT = 0.5;
const MUZZLE = 7.72;

function buildHull(r: () => number): Geo {
  const g = new Geo().mat(MAT.PAINT, AU);
  // tub between the tracks
  g.color(AU_LO).profile([[-3.55, 0.62], [-3.3, 0.44], [2.75, 0.44], [3.62, 0.98], [3.62, 1.08], [3.2, 1.21], [-3.62, 1.21]], 0, 2.32);
  // upper hull, full width over the tracks
  g.color(AU).profile([[-3.62, 1.17], [3.34, 1.17], [1.55, DECK], [-3.62, DECK]], 0, 3.3, { inset: (_z, y) => y > 1.5 ? 0.07 : 0 });

  g.mirror(() => {
    runningGear(g, 1.42, 0.54);
    // return rollers
    for (const z of [-1.6, 0, 1.6]) g.mat(MAT.METAL, STEEL).cyl(1.4, 0.96, z, 0.1, 0.1, 0.34, 'x', 8);
    // track guard: front and rear flaps, rubber skirt over the top run
    g.mat(MAT.PAINT, AU).box(1.42, 1.19, 3.5, 0.6, 0.05, 0.42, { rx: 0.22 });
    g.mat(MAT.RUBBER, 0x222220).box(1.42, 0.98, 3.7, 0.56, 0.36, 0.03, { rx: 0.12 });
    g.box(1.42, 0.93, -3.64, 0.56, 0.5, 0.03);
    g.mat(MAT.PAINT, AU_HI);
    for (let i = 0; i < 6; i++) g.box(1.69, 1.1, -2.94 + i * 1.12, 0.035, 0.3, 1.08);
    // headlamp cluster under a brush guard
    const y = glacisY(3.1);
    g.mat(MAT.PAINT, AU).box(1.2, y + 0.12, 3.08, 0.4, 0.2, 0.18);
    g.mat(MAT.LIGHT, 0xfff0cc).cyl(1.29, y + 0.13, 3.19, 0.07, 0.07, 0.05, 'z', 10);
    g.mat(MAT.LIGHT, 0xd98a2b).box(1.1, y + 0.13, 3.18, 0.09, 0.09, 0.04);
    g.mat(MAT.METAL, STEEL);
    bar(g, [0.96, y - 0.02, 3.24], [0.96, y + 0.3, 3.2], 0.016, 4); bar(g, [0.96, y + 0.3, 3.2], [1.44, y + 0.3, 3.2], 0.016, 4); bar(g, [1.44, y + 0.3, 3.2], [1.44, y - 0.02, 3.24], 0.016, 4);
    // towing eyes
    g.box(0.78, 0.86, 3.58, 0.09, 0.24, 0.24).box(0.8, 0.8, -3.68, 0.09, 0.22, 0.2);
    // tail lamps
    g.mat(MAT.PAINT, AU_LO).box(1.36, 1.5, -3.66, 0.3, 0.16, 0.1);
    g.mat(MAT.LIGHT, 0xc3231a).box(1.42, 1.5, -3.72, 0.12, 0.09, 0.03);
    g.mat(MAT.LIGHT, 0xd98a2b).box(1.28, 1.5, -3.72, 0.09, 0.09, 0.03);
  });

  // turret ring collar
  g.mat(MAT.METAL, STEEL).cyl(0, DECK + 0.02, TURRET_Z, 1.36, 1.36, 0.07, 'y', 28);

  // driver, front left, hatch on the deck break
  g.mat(MAT.PAINT, AU_HI).push(0.95, DECK, 1.28);
  g.cyl(0, 0.04, 0, 0.33, 0.33, 0.09, 'y', 14).cyl(0, 0.1, 0, 0.28, 0.24, 0.05, 'y', 14);
  g.mat(MAT.GLASS, 0x20303a);
  for (const a of [-0.55, 0, 0.55]) g.box(Math.sin(a) * 0.38, 0.09, Math.cos(a) * 0.38, 0.17, 0.09, 0.07, { ry: a });
  g.pop();

  // power pack, front right: raised cover with louvres, lying in the plane of the glacis
  const zc = 2.36;
  g.push(-0.72, glacisY(zc), zc, GL_A);
  g.mat(MAT.PAINT, AU_HI).box(0, 0.02, 0, 1.36, 0.06, 1.28);
  g.mat(MAT.METAL, DARK).box(0.02, 0.055, -0.24, 1.1, 0.02, 0.62);
  g.mat(MAT.PAINT, AU_LO); for (let i = 0; i < 7; i++) g.box(0.02, 0.075, -0.5 + i * 0.09, 1.1, 0.014, 0.055, { rx: 0.4 });
  g.mat(MAT.METAL, STEEL).box(-0.35, 0.07, 0.4, 0.2, 0.03, 0.05).box(0.35, 0.07, 0.4, 0.2, 0.03, 0.05);
  g.pop();
  g.mat(MAT.METAL, DARK).box(-0.72, DECK + 0.02, 1.22, 1.0, 0.03, 0.4);
  g.mat(MAT.PAINT, AU_LO); for (let i = 0; i < 4; i++) g.box(-0.72, DECK + 0.045, 1.08 + i * 0.1, 1.0, 0.014, 0.05, { rx: 0.4 });
  // exhaust, right flank
  g.mat(MAT.METAL, 0x4a3d33).box(-1.7, 1.47, 1.15, 0.16, 0.2, 0.72, { bevel: 0.03 });
  g.mat(MAT.FLAT, 0x0c0b0a).box(-1.787, 1.47, 1.15, 0.01, 0.12, 0.6);
  g.mat(MAT.METAL, 0x5a4a3d); for (let i = 0; i < 5; i++) g.box(-1.79, 1.47, 0.91 + i * 0.12, 0.02, 0.13, 0.03);

  // gun travel lock, hinged on the bow and folded back so the tube can traverse over it
  const lz = 3.2, ly = glacisY(lz) + 0.05, rake = 0.95, reach = DECK + TRUN_Y - ly;   // rake is radians aft of vertical; reach puts the clamp exactly on the bore line when raised
  g.mat(MAT.METAL, STEEL).cyl(0, ly, lz, 0.055, 0.055, 1.3, 'x', 8);
  g.push(0, ly, lz, -rake).mat(MAT.PAINT, AU_HI);
  for (const s of [-1, 1]) { bar(g, [s * 0.56, 0, 0], [s * 0.2, 0.86, 0], 0.055, 6); bar(g, [s * 0.44, 0.28, 0], [-s * 0.1, 0.8, 0], 0.028, 5); }
  g.box(0, 0.84, 0, 0.5, 0.1, 0.16);
  g.mat(MAT.METAL, STEEL);
  // open half clamp, 0.19 m radius to suit the tube
  for (let i = 0; i < 6; i++) { const a = Math.PI + (i + 0.5) * Math.PI / 6; g.box(Math.cos(a) * 0.215, reach + Math.sin(a) * 0.215, 0, 0.05, 0.125, 0.15, { rz: a }); }
  g.box(-0.225, reach + 0.06, 0, 0.06, 0.1, 0.17).box(0.225, reach + 0.06, 0, 0.06, 0.1, 0.17);
  g.pop();

  // bow: spare track links, tow cable, call sign plate
  g.mat(MAT.METAL, 0x35312a); for (let i = 0; i < 5; i++) g.box(-0.44 + i * 0.22, 0.79, 3.4, 0.19, 0.3, 0.08, { rx: 1.02 - Math.PI / 2 });
  g.mat(MAT.METAL, 0x4d4a42);
  const cab: [number, number, number][] = [[0.84, glacisY(3.36) + 0.04, 3.36], [0.8, glacisY(2.4) + 0.04, 2.4], [0.5, glacisY(1.9) + 0.04, 1.9], [0.22, glacisY(2.1) + 0.04, 2.1], [0.2, glacisY(2.55) + 0.04, 2.55]];
  for (let i = 1; i < cab.length; i++) bar(g, cab[i - 1], cab[i], 0.024, 5);

  // flank stowage: bins, pioneer tools, jerry cans
  g.mat(MAT.PAINT, AU_HI).box(1.68, 1.47, 0.95, 0.14, 0.36, 1.1).box(1.68, 1.47, -2.7, 0.14, 0.36, 1.4).box(-1.68, 1.47, -2.7, 0.14, 0.36, 1.4);
  g.mat(MAT.METAL, STEEL); for (const z of [0.68, 1.22]) g.box(1.757, 1.5, z, 0.02, 0.07, 0.05);
  for (const s of [-1, 1]) for (const z of [-3.05, -2.35]) g.box(s * 1.757, 1.5, z, 0.02, 0.07, 0.05);
  g.mat(MAT.TIMBER, 0x7a6546).cyl(1.64, 1.56, -0.8, 0.02, 0.02, 1.35, 'z', 5).cyl(1.64, 1.4, -0.9, 0.02, 0.02, 1.0, 'z', 5);
  g.mat(MAT.METAL, STEEL).box(1.65, 1.56, -1.6, 0.03, 0.2, 0.28).box(1.65, 1.4, -0.36, 0.05, 0.22, 0.1);
  g.mat(MAT.METAL, 0x4d4a42); bar(g, [-1.67, 1.52, 0.55], [-1.67, 1.52, -1.85], 0.024, 5); bar(g, [-1.67, 1.52, -1.85], [-1.67, 1.38, -1.85], 0.024, 5); bar(g, [-1.67, 1.38, -1.85], [-1.67, 1.38, 0.55], 0.024, 5);

  // rear plate: big ammunition door, hinges, step, infantry telephone, spare can
  g.mat(MAT.PAINT, AU_HI).box(0, 1.12, -3.64, 1.12, 1.06, 0.09, { bevel: 0.03 });
  g.mat(MAT.METAL, STEEL).box(-0.6, 1.4, -3.68, 0.12, 0.1, 0.08).box(-0.6, 0.85, -3.68, 0.12, 0.1, 0.08).box(0.4, 1.15, -3.71, 0.05, 0.26, 0.05);
  g.box(0, 0.52, -3.74, 0.9, 0.04, 0.24);
  g.mat(MAT.FABRIC, CANVAS); for (const x of [-0.98, -0.8]) g.box(x, 1.44, -3.72, 0.15, 0.42 + r() * 0.03, 0.2, { bevel: 0.03 });
  g.mat(MAT.FLAT, 0xd9d6c6).box(0.98, 1.36, -3.64, 0.36, 0.2, 0.02);
  g.mat(MAT.FLAT, 0x24241f).box(0.94, 1.36, -3.652, 0.03, 0.13, 0.012).box(1.02, 1.36, -3.652, 0.03, 0.13, 0.012);
  return g;
}

function buildTurret(r: () => number): Geo {
  const g = new Geo().mat(MAT.PAINT, AU);
  const back = 1.06;   // rear wall of the gun slot
  // main body: vertical-sided box, sides leaning in 9 degrees, rear corners clipped
  loft(g, [[-1.6, back], [1.6, back], [1.6, -2.15], [1.32, -2.42], [-1.32, -2.42], [-1.6, -2.15]], 0.04,
    [[-1.42, back], [1.42, back], [1.42, -2.08], [1.2, -2.3], [-1.2, -2.3], [-1.42, -2.08]], ROOF);
  // cheeks either side of the slot
  g.mirror(() => {
    loft(g, [[SLOT, back], [SLOT, 2.12], [1.18, 2.02], [1.6, back + 0.42], [1.6, back]], 0.04, [[SLOT, back], [SLOT, 1.7], [1.1, 1.62], [1.42, back + 0.3], [1.42, back]], ROOF);
  });
  g.mat(MAT.METAL, DARK).box(0, 0.06, 1.5, SLOT * 2, 0.04, 0.9);
  // roof lip runs up to the drum crest
  g.mat(MAT.PAINT, AU).box(0, ROOF - 0.03, back + 0.19, SLOT * 2, 0.06, 0.4);

  g.mirror(() => {
    // smoke dischargers on the cheeks
    g.push(1.335, 0.5, 1.64, -0.2, 0.91).mat(MAT.PAINT, AU_LO).box(0, 0, 0.03, 0.34, 0.44, 0.1);
    g.mat(MAT.METAL, STEEL); for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) g.push((i - 0.5) * 0.15, (j - 1) * 0.14, 0.07, -0.25).cyl(0, 0, 0.08, 0.05, 0.05, 0.2, 'z', 7).pop();
    g.pop();
    // lifting eyes
    for (const z of [1.2, -2.0]) g.box(1.3, ROOF + 0.05, z, 0.05, 0.12, 0.14);
    // cheek appliqué plate
    g.mat(MAT.PAINT, AU_HI).push(0.81, 0.57, 1.858, -0.36, 0.13).box(0, 0, 0, 0.5, 0.74, 0.05).pop();
    // flank: crew door forward, stowage basket aft
    const lean = Math.atan(0.18 / (ROOF - 0.04));
    g.push(1.6, 0.04, 0, 0, 0, lean);
    g.mat(MAT.PAINT, AU_HI).box(0.02, 0.55, 0.45, 0.06, 0.88, 0.8);
    g.mat(MAT.METAL, STEEL).box(0.06, 0.55, 0.14, 0.05, 0.22, 0.05).box(0.05, 0.82, 0.86, 0.07, 0.12, 0.07).box(0.05, 0.28, 0.86, 0.07, 0.12, 0.07);
    g.pop();
    g.mat(MAT.METAL, STEEL);
    const bx = 1.9, z0 = -0.28, z1 = -2.05;
    for (const y of [0.3, 0.55, 0.8]) { bar(g, [bx, y, z0], [bx, y, z1], 0.016, 4); bar(g, [1.5, y, z0], [bx, y, z0], 0.016, 4); bar(g, [1.5, y, z1], [bx, y, z1], 0.016, 4); }
    for (let i = 0; i < 4; i++) bar(g, [bx, 0.3, z0 + (z1 - z0) * i / 3], [bx, 0.8, z0 + (z1 - z0) * i / 3], 0.016, 4);
    g.box(1.72, 0.29, (z0 + z1) / 2, 0.36, 0.02, z0 - z1);
    // packs and rolled nets, irregular on each side
    let z = z0 - 0.06;
    for (const [kind, len] of [[0, 0.5], [1, 0.55], [0, 0.5]] as [number, number][]) {
      const h = 0.36 + r() * 0.12;
      if (kind) g.mat(MAT.FABRIC, 0x4f5238).cyl(1.72, 0.3 + 0.17, z - len / 2, 0.16, 0.16, len, 'z', 9);
      else g.mat(MAT.FABRIC, r() > 0.5 ? CANVAS : 0x6d6549).box(1.72, 0.3 + h / 2, z - len / 2, 0.29, h, len - 0.05, { bevel: 0.05 });
      z -= len + 0.04;
    }
  });

  // rear face: resupply hatch and conveyor port, where the AS10 docks
  const rl = Math.atan(0.12 / (ROOF - 0.04));
  g.push(0, 0.04, -2.42, rl);
  g.mat(MAT.PAINT, AU_HI).box(0.42, 0.54, -0.03, 0.9, 0.74, 0.08).box(-0.62, 0.62, -0.03, 0.68, 0.56, 0.08);
  g.mat(MAT.METAL, STEEL).box(0.06, 0.54, -0.09, 0.05, 0.24, 0.05).box(0.88, 0.78, -0.07, 0.1, 0.1, 0.08).box(0.88, 0.3, -0.07, 0.1, 0.1, 0.08);
  g.mat(MAT.METAL, DARK).box(-0.62, 0.62, -0.075, 0.5, 0.38, 0.01);
  g.mat(MAT.PAINT, AU_LO); for (let i = 0; i < 5; i++) g.box(-0.62, 0.47 + i * 0.075, -0.08, 0.5, 0.02, 0.05, { rx: -0.5 });
  g.pop();

  // ---- roof
  const Y = ROOF;
  // commander, right: cupola with vision ring
  g.mat(MAT.PAINT, AU_HI).cyl(-0.82, Y + 0.08, 0.05, 0.42, 0.4, 0.16, 'y', 18);
  g.mat(MAT.GLASS, 0x20303a); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.26; g.box(-0.82 + Math.sin(a) * 0.4, Y + 0.1, 0.05 + Math.cos(a) * 0.4, 0.17, 0.07, 0.05, { ry: a }); }
  g.mat(MAT.PAINT, AU).cyl(-0.82, Y + 0.185, 0.05, 0.32, 0.28, 0.06, 'y', 16);
  // loader, left: flat hatch
  g.mat(MAT.PAINT, AU_HI).box(0.8, Y + 0.03, -0.25, 0.72, 0.07, 0.72);
  g.mat(MAT.METAL, STEEL).box(0.8, Y + 0.09, -0.02, 0.26, 0.04, 0.04).box(1.17, Y + 0.05, -0.05, 0.06, 0.07, 0.12).box(1.17, Y + 0.05, -0.45, 0.06, 0.07, 0.12);
  // gunner's panoramic sight, left front
  g.mat(MAT.PAINT, AU_LO).cyl(0.95, Y + 0.07, 0.95, 0.19, 0.17, 0.14, 'y', 12).box(0.95, Y + 0.28, 0.95, 0.28, 0.3, 0.3, { bevel: 0.05 });
  g.mat(MAT.GLASS, 0x27424d).box(0.95, Y + 0.3, 1.105, 0.17, 0.16, 0.02);
  // remote weapon station: .50 cal, ahead of the commander
  g.push(-0.82, Y, 0.86);
  g.mat(MAT.PAINT, AU_LO).cyl(0, 0.06, 0, 0.22, 0.2, 0.12, 'y', 14).box(0, 0.24, -0.04, 0.24, 0.28, 0.3, { bevel: 0.03 });
  g.mat(MAT.PAINT, AU_HI).box(0.2, 0.42, -0.02, 0.1, 0.24, 0.34).box(-0.25, 0.42, -0.06, 0.2, 0.24, 0.36);
  g.mat(MAT.GLASS, 0x27424d).cyl(0.2, 0.46, 0.16, 0.035, 0.035, 0.03, 'z', 8);
  g.mat(MAT.METAL, 0x2c2c2a).box(0, 0.47, 0.02, 0.11, 0.15, 0.6).cyl(0, 0.48, 0.64, 0.035, 0.03, 0.64, 'z', 8).cyl(0, 0.48, 0.98, 0.026, 0.026, 0.12, 'z', 6);
  g.pop();
  // vents, NBC unit, radio masts, crosswind sensor
  g.mat(MAT.PAINT, AU_HI).box(-0.55, Y + 0.12, -1.55, 0.95, 0.24, 0.8, { bevel: 0.04 });
  g.mat(MAT.METAL, DARK).box(-0.55, Y + 0.245, -1.55, 0.7, 0.02, 0.55);
  g.mat(MAT.PAINT, AU_LO); for (let i = 0; i < 6; i++) g.box(-0.55, Y + 0.262, -1.77 + i * 0.09, 0.7, 0.012, 0.05, { rx: 0.4 });
  g.mat(MAT.PAINT, AU).cyl(0.65, Y + 0.06, -1.3, 0.2, 0.2, 0.12, 'y', 12).cyl(0.65, Y + 0.14, -1.3, 0.25, 0.2, 0.05, 'y', 12);
  g.mat(MAT.FABRIC, CANVAS).box(0.62, Y + 0.1, -1.95, 0.8, 0.2, 0.36, { bevel: 0.06 });
  for (const [x, L] of [[1.22, 1.9], [-1.22, 1.4]]) {
    g.mat(MAT.METAL, STEEL).cyl(x, Y + 0.09, -2.0, 0.055, 0.04, 0.2, 'y', 8);
    g.mat(MAT.FLAT, 0x23231f).push(x, Y + 0.18, -2.0, -0.07).cyl(0, L / 2, 0, 0.014, 0.006, L, 'y', 4, false).pop();
  }
  g.mat(MAT.METAL, STEEL).cyl(0.2, Y + 0.25, -2.12, 0.018, 0.018, 0.5, 'y', 5).sphere(0.2, Y + 0.52, -2.12, 0.05, 0.05, 0.05, 6, 4);
  return g;
}

function buildGun(): Geo {
  const g = new Geo();
  // mantlet drum on the trunnion axis
  g.mat(MAT.PAINT, AU_HI).cyl(0, 0, 0, DRUM_R, DRUM_R, SLOT * 2 - 0.04, 'x', 30);
  g.mat(MAT.METAL, STEEL); for (const s of [-1, 1]) g.box(s * 0.39, 0, DRUM_R - 0.01, 0.06, 0.3, 0.08);
  // cradle: collar and armoured trough, recuperator above, recoil brakes either side
  g.mat(MAT.PAINT, AU).box(0, 0, 0.62, 0.66, 0.58, 0.36, { bevel: 0.05 });
  g.mat(MAT.PAINT, AU_LO).box(0, -0.13, 1.2, 0.36, 0.2, 0.9, { bevel: 0.04 });
  g.mat(MAT.PAINT, AU_HI).cyl(0, 0, 1.12, 0.235, 0.215, 0.76, 'z', 16);
  g.mat(MAT.PAINT, AU).cyl(0, 0, 1.56, 0.25, 0.25, 0.14, 'z', 16);
  g.mat(MAT.METAL, 0x5b594e); for (const s of [-1, 1]) g.cyl(s * 0.225, 0.16, 1.14, 0.07, 0.07, 0.86, 'z', 9).cyl(s * 0.225, 0.16, 1.6, 0.045, 0.045, 0.08, 'z', 8);
  // tube: reinforce, then one long taper
  g.mat(MAT.PAINT, AU_LO).cyl(0, 0, 2.05, 0.18, 0.165, 0.9, 'z', 16, false).cyl(0, 0, 4.72, 0.158, 0.118, 4.5, 'z', 16, false);
  g.color(AU).cyl(0, 0, 2.5, 0.182, 0.182, 0.07, 'z', 16);
  // bore evacuator, a little beyond half way
  g.color(AU_HI).cyl(0, 0, 4.09, 0.15, 0.215, 0.18, 'z', 16, false).cyl(0, 0, 4.63, 0.215, 0.215, 0.9, 'z', 16, false).cyl(0, 0, 5.17, 0.215, 0.135, 0.18, 'z', 16, false);
  g.mat(MAT.METAL, STEEL).cyl(0, 0, 4.24, 0.222, 0.222, 0.05, 'z', 16).cyl(0, 0, 5.02, 0.222, 0.222, 0.05, 'z', 16);
  // double-baffle muzzle brake, open to both sides, sooted inside
  const b = MUZZLE - 0.86;
  g.mat(MAT.METAL, 0x4a4940).cyl(0, 0, b + 0.06, 0.13, 0.205, 0.14, 'z', 16);
  g.mat(MAT.METAL, SOOT).cyl(0, 0, b + 0.45, 0.1, 0.1, 0.7, 'z', 10, false);
  g.mat(MAT.METAL, 0x4a4940);
  for (const z of [b + 0.44, b + 0.8]) g.cyl(0, 0, z, 0.215, 0.215, 0.1, 'z', 16);
  for (const s of [-1, 1]) g.box(0, s * 0.165, b + 0.46, 0.27, 0.065, 0.76);
  g.mat(MAT.FLAT, 0x070707).cyl(0, 0, MUZZLE - 0.003, 0.0785, 0.0785, 0.02, 'z', 14);
  return g;
}

export const models: Record<string, (r: () => number) => Model> = {
  huntsman: r => ({
    parts: [
      { name: 'hull', geo: buildHull(r) },
      { name: 'turret', geo: buildTurret(r), pivot: [0, DECK, TURRET_Z], parent: 'hull' },
      { name: 'gun', geo: buildGun(), pivot: [0, TRUN_Y, TRUN_Z], parent: 'turret' },
    ],
    muzzles: [{ part: 'gun', at: [0, 0, MUZZLE] }, { part: 'turret', at: [-0.82, ROOF + 0.48, 1.9] }],
    exhaust: [-1.85, 1.5, 1.15],
  }),
};
