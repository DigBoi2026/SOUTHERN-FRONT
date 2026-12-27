// Vargr Recce: fictional Meridian Pact reconnaissance hovercraft.
// Read at a distance by: long low wedge snout, four faceted lift pods crouched at the corners like paws (two small fans in each), split clamshell turret, missile pods raised like ears.
import { Geo, MAT, type Model } from '../render/kit';

export const budget = 8500;

type V = [number, number, number];
const PACT = 0x6d6f70, PALE = 0x767877, DEEP = 0x595c5e, STEEL = 0x34363a, BLACK = 0x1b1c1f, ORANGE = 0xe0672a, CANVAS = 0x5d5a4c, ARC = 0x7cc4ff, BURN = 0xff9a4a;
const PODS = [2.0, -2.02];
const BELT = 1.32, DECK = 1.74, HALF = 1.45, SLOPE = 0.55, TILT = Math.atan(SLOPE);

/** Convex polygon wound to face away from ctr. */
function face(g: Geo, p: V[], ctr: V): void {
  const [a, b, c] = p;
  const n: V = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
  const q = n[0] * (a[0] - ctr[0]) + n[1] * (a[1] - ctr[1]) + n[2] * (a[2] - ctr[2]) < 0 ? [...p].reverse() : p;
  for (let i = 1; i < q.length - 1; i++) g.tri(q[0], q[i], q[i + 1]);
}
/** Faceted solid through stacked plan outlines. Each ring is [y, [x, z][]] and every ring has the same number of points. */
function loft(g: Geo, rings: [number, [number, number][]][], ctr: V): void {
  const at = (k: number, i: number): V => { const [y, p] = rings[k], q = p[i % p.length]; return [q[0], y, q[1]]; };
  const n = rings[0][1].length;
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) face(g, [at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i)], ctr);
  for (const k of [0, rings.length - 1]) face(g, rings[k][1].map((_, i) => at(k, i)), ctr);
}
/** Bar between two points in a constant-x plane, or any two points: a thin square strut. */
function strut(g: Geo, a: V, b: V, t: number): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
  g.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, t, t, L, { ry: Math.atan2(dx, dz), rx: -Math.asin(dy / L) });
}
/** Pact chevron pointing forward, drawn on a surface whose outward normal is local +X. */
function chevron(g: Geo, z: number, h: number, t: number): void {
  g.mat(MAT.FLAT, ORANGE);
  for (const s of [1, -1]) face(g, [[0, 0, z + h * 0.8], [0, 0, z + h * 0.8 - t], [0, s * h, z - t], [0, s * h, z]], [-1, 0, z]);
}

/** Troop badge: a wolf's head seen from the front, on a surface whose outward normal is local +X. */
function wolf(g: Geo, z: number, s: number): void {
  const f = (p: [number, number][]) => face(g, p.map(([u, v]): V => [0, v * s, z + u * s]), [-1, 0, z]);
  g.mat(MAT.FLAT, 0xa9aba6);
  f([[-0.62, 0.25], [0.62, 0.25], [0.2, -0.95], [-0.2, -0.95]]);
  for (const m of [-1, 1]) { f([[m * 0.62, 0.25], [m * 0.1, 0.25], [m * 0.6, 1]]); f([[m * 0.62, 0.25], [m * 0.82, -0.2], [m * 0.42, -0.32]]); }
  g.mat(MAT.FLAT, BLACK);
  for (const m of [-1, 1]) face(g, ([[m * 0.14, -0.12], [m * 0.42, 0.1], [m * 0.36, -0.1]] as [number, number][]).map(([u, v]): V => [0.004, v * s, z + u * s]), [-1, 0, z]);
}

/** Ring turned about local Y from a closed outline of [radius, height] points, listed inner bottom, outer bottom, outer top, inner top. */
function lathe(g: Geo, loop: [number, number][], seg: number): void {
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2;
    for (let k = 0; k < loop.length; k++) {
      const [r0, y0] = loop[k], [r1, y1] = loop[(k + 1) % loop.length];
      g.quad([Math.sin(a) * r0, y0, Math.cos(a) * r0], [Math.sin(b) * r0, y0, Math.cos(b) * r0], [Math.sin(b) * r1, y1, Math.cos(b) * r1], [Math.sin(a) * r1, y1, Math.cos(a) * r1]);
    }
  }
}

/** Flat round plate facing up (dir 1) or down (dir -1). */
function disc(g: Geo, x: number, y: number, z: number, r: number, seg: number, dir: 1 | -1): void {
  const p = (i: number): V => { const a = (dir * i / seg) * Math.PI * 2; return [x + Math.sin(a) * r, y, z + Math.cos(a) * r]; };
  for (let i = 0; i < seg; i++) g.tri([x, y, z], p(i), p(i + 1));
}

/** One lift pod on the +X side, centred on z: an armoured shell with two fans in its back, a glowing slot round its foot and a repulsor plate below. */
function liftPod(g: Geo, z: number, rear: boolean): void {
  const plan = (x0: number, x1: number, hz: number, c: number): [number, number][] => [[x0, hz], [x1 - c, hz], [x1, hz - c * 1.7], [x1, -hz + c * 1.7], [x1 - c, -hz], [x0, -hz]];
  const c: V = [1.45, 0.7, 0], X = 1.71;
  g.push(0, 0, z);
  g.mat(MAT.FLAT, BLACK); loft(g, [[0.32, plan(1.0, 1.72, 0.86, 0.2)], [0.42, plan(0.96, 1.8, 0.98, 0.2)]], c);
  g.mat(MAT.LIGHT, ARC); loft(g, [[0.4, plan(0.96, 1.83, 1.0, 0.2)], [0.45, plan(0.96, 1.85, 1.02, 0.2)]], c);
  g.mat(MAT.PAINT, DEEP); loft(g, [[0.45, plan(0.92, 1.9, 1.06, 0.22)], [0.64, plan(0.9, 2.02, 1.2, 0.24)]], c);
  g.mat(MAT.PAINT, PACT); loft(g, [[0.64, plan(0.9, 2.02, 1.2, 0.24)], [0.94, plan(0.9, 1.99, 1.1, 0.24)], [1.0, plan(0.9, 1.95, 1.06, 0.24)]], c);
  // repulsor plates under the fans
  for (const s of [-0.47, 0.47]) { g.mat(MAT.LIGHT, ARC); disc(g, 1.4, 0.31, s, 0.26, 12, -1); }
  for (const s of [-0.47, 0.47]) {
    g.push(X, 1.0, s);
    g.mat(MAT.PAINT, PALE); lathe(g, [[0.215, -0.01], [0.28, -0.01], [0.245, 0.075]], 12);
    g.mat(MAT.FLAT, 0x101214); disc(g, 0, 0.006, 0, 0.225, 12, 1);
    g.mat(MAT.LIGHT, ARC); lathe(g, [[0.225, 0.012], [0.18, 0.012]], 12);
    g.mat(MAT.METAL, 0x6d7175); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.box(Math.sin(a) * 0.12, 0.035, Math.cos(a) * 0.12, 0.085, 0.014, 0.17, { ry: a, rz: 0.4 }); }
    g.mat(MAT.PAINT, DEEP).cyl(0, 0.045, 0, 0.06, 0.04, 0.07, 'y', 6);
    g.pop();
  }
  // side armour in two plates with a cooling slot between, bolts, a worn lower edge
  for (const s of [-0.44, 0.44]) {
    g.mat(MAT.PAINT, PALE).box(2.012, 0.8, s, 0.05, 0.24, 0.66, { taper: [0.7, 0.94], rz: 0.1 });
    g.mat(MAT.METAL, STEEL); for (const q of [-0.26, 0.26]) g.box(2.04, 0.87, s + q, 0.02, 0.04, 0.04);
  }
  g.mat(MAT.METAL, BLACK).box(2.0, 0.8, 0, 0.03, 0.2, 0.12);
  g.mat(MAT.METAL, 0x86888a).box(2.022, 0.655, 0, 0.012, 0.018, 1.55);
  // shoulder brackets and hoses back to the hull
  g.mat(MAT.METAL, STEEL); for (const q of [-0.95, 0, 0.95]) g.box(1.5, 1.03, q, 0.24, 0.12, 0.1);
  g.mat(MAT.RUBBER, BLACK); strut(g, [1.47, 1.2, 0.12], [1.66, 1.0, 0.1], 0.045); strut(g, [1.47, 1.2, -0.12], [1.66, 1.0, -0.1], 0.045);
  if (rear) {
    // vectoring thrust nozzle on the tail of the pod
    g.mat(MAT.PAINT, DEEP).box(1.45, 0.74, -1.3, 0.74, 0.38, 0.36, { bevel: 0.05 }).mat(MAT.METAL, STEEL).box(1.45, 0.74, -1.5, 0.66, 0.32, 0.1);
    g.mat(MAT.LIGHT, BURN).box(1.45, 0.74, -1.548, 0.56, 0.22, 0.02);
    g.mat(MAT.METAL, 0x4a3f38); for (let i = 0; i < 4; i++) g.box(1.24 + i * 0.14, 0.74, -1.58, 0.025, 0.24, 0.12, { ry: 0.12 });
  } else {
    // ram intake in the toe of the pod
    g.mat(MAT.METAL, BLACK).box(1.4, 0.8, 1.13, 0.56, 0.2, 0.1); g.mat(MAT.PAINT, PALE); for (let i = 0; i < 3; i++) g.box(1.4, 0.74 + i * 0.065, 1.17, 0.58, 0.02, 0.08, { rx: 0.4 });
  }
  g.pop();
}

function buildHull(): Geo {
  const g = new Geo().mat(MAT.PAINT, DEEP);
  // closed belly tub between the lift pods
  g.profile([[-3.7, 0.8], [-3.35, 0.44], [2.95, 0.44], [3.5, 0.62], [3.5, BELT], [-3.78, BELT]], 0, 1.86);
  // full-width belt, flat underneath where the pods bolt on
  const belt: [number, number][] = [[3.52, BELT], [3.62, 1.16], [3.36, 0.94], [-3.5, 0.94], [-3.85, 1.04], [-3.85, BELT]];
  g.mat(MAT.PAINT, PACT).profile(belt, 0, HALF * 2);
  // main body: flat deck and inward-leaning sides
  g.profile([[-3.85, BELT], [2.15, BELT], [2.15, DECK - 0.02], [1.9, DECK], [-3.4, DECK], [-3.62, DECK - 0.08]], 0, HALF * 2, { inset: (_z, y) => SLOPE * (y - BELT) });
  // the snout: a long shallow wedge that narrows forward
  const nose = (z: number, y: number) => Math.max(0, SLOPE * (y - BELT)) + 0.34 * (z - 2.15);
  g.mat(MAT.PAINT, PALE).profile([[2.15, BELT], [2.15, DECK - 0.02], [4.1, 1.41], [4.18, BELT]], 0, HALF * 2, { inset: nose });
  g.mat(MAT.PAINT, DEEP).profile([[3.4, BELT], [4.18, BELT], [3.72, 0.66], [3.4, 0.6]], 0, HALF * 2, { inset: nose });

  // nose deck, in the plane of the glacis
  g.push(0, (DECK - 0.02 + 1.41) / 2, (2.15 + 4.1) / 2, Math.atan2(DECK - 0.02 - 1.41, 1.95));
  g.mat(MAT.PAINT, PACT).box(0, 0.015, 0.36, 1.3, 0.05, 0.9, { bevel: 0.02 });       // folded trim vane
  for (const x of [-0.42, 0.42]) g.mat(MAT.METAL, STEEL).box(x, 0.05, -0.14, 0.12, 0.05, 0.12);
  g.mat(MAT.PAINT, PACT).box(-0.5, 0.02, -0.55, 0.75, 0.06, 0.62, { bevel: 0.02 });   // engine access plate
  for (let i = 0; i < 4; i++) g.mat(MAT.METAL, BLACK).box(-0.5, 0.055, -0.74 + i * 0.125, 0.6, 0.02, 0.06);
  g.mat(MAT.FABRIC, CANVAS).box(0.52, 0.09, -0.45, 0.62, 0.15, 0.22, { bevel: 0.05 }); // rolled net strapped on
  for (const x of [0.36, 0.68]) g.mat(MAT.FLAT, BLACK).box(x, 0.09, -0.45, 0.035, 0.165, 0.235);
  g.pop();

  g.mirror(() => {
    // slanted lamp slits under a brow, set into the side of the snout
    g.push(0.81, 1.29, 3.92, 0, 0.42, 0);
    g.mat(MAT.METAL, BLACK).box(0, 0, 0, 0.46, 0.14, 0.1, { rz: 0.2 });
    g.mat(MAT.LIGHT, 0xfff0cc).box(0, 0, 0.045, 0.34, 0.055, 0.03, { rz: 0.2 });
    g.mat(MAT.PAINT, DEEP).box(0, 0.095, 0.04, 0.5, 0.04, 0.17, { rz: 0.2 });
    g.pop();
    // tow shackles
    g.mat(MAT.METAL, STEEL).box(0.42, 0.88, 3.9, 0.08, 0.2, 0.18).cyl(0.42, 0.86, 4.0, 0.07, 0.07, 0.05, 'x', 8);
    // side details, in the plane of the leaning upper wall. Local x = out, y = up the wall
    g.push(HALF - SLOPE * 0.21, BELT + 0.21, 0, 0, 0, TILT);
    for (const [z, d] of [[1.42, 1.05], [0.3, 1.05], [-0.82, 1.05]] as const) g.mat(MAT.PAINT, PALE).box(0.035, 0, z, 0.1, 0.37, d, { bevel: 0.03 });
    g.mat(MAT.METAL, STEEL); for (const z of [1.42, 0.3]) for (const s of [-0.4, 0.4]) g.box(0.095, 0.1, z + s, 0.03, 0.06, 0.06);
    g.push(0.092); chevron(g, -0.92, 0.15, 0.13); wolf(g, 0.3, 0.145); g.pop();
    g.pop();
    // rear stowage bins and louvre
    g.mat(MAT.PAINT, DEEP).box(1.3, 1.53, -2.5, 0.3, 0.36, 1.25, { bevel: 0.03 });
    g.mat(MAT.METAL, STEEL).box(1.455, 1.56, -2.2, 0.03, 0.1, 0.08).box(1.455, 1.56, -2.8, 0.03, 0.1, 0.08);
    g.mat(MAT.PAINT, PACT).box(1.33, 1.53, -3.45, 0.24, 0.3, 0.42, { bevel: 0.03 });
    // boarding steps in the gap between the pods
    g.mat(MAT.PAINT, DEEP).box(1.34, 0.74, 0, 0.22, 0.42, 1.5, { bevel: 0.04 });
    g.mat(MAT.METAL, BLACK).box(1.455, 0.8, 0, 0.02, 0.1, 0.55).box(1.455, 0.62, 0, 0.02, 0.07, 0.55);
    // mirrors on bent arms
    g.mat(MAT.METAL, STEEL); strut(g, [1.2, 1.66, 2.0], [1.5, 1.98, 2.22], 0.035);
    g.mat(MAT.PAINT, DEEP).box(1.52, 2.0, 2.22, 0.2, 0.28, 0.07, { bevel: 0.02 }).mat(MAT.GLASS, 0x20282c).box(1.52, 2.0, 2.18, 0.16, 0.23, 0.02);
    // tail lamps, guards and jerrycans
    g.mat(MAT.FLAT, BLACK).box(1.26, 1.18, -3.87, 0.3, 0.13, 0.06).mat(MAT.LIGHT, 0xc02018).box(1.31, 1.18, -3.905, 0.14, 0.08, 0.02).mat(MAT.LIGHT, 0xd98a28).box(1.18, 1.18, -3.905, 0.07, 0.08, 0.02);
    g.mat(MAT.PAINT, CANVAS).box(1.03, 1.52, -3.86, 0.17, 0.38, 0.28, { bevel: 0.03 }).mat(MAT.METAL, STEEL).box(1.03, 1.5, -3.86, 0.19, 0.035, 0.3);
  });

  // lift gear, and a repulsor keel down the belly
  g.mirror(() => { liftPod(g, PODS[0], false); liftPod(g, PODS[1], true); });
  g.mat(MAT.FLAT, BLACK).box(0, 0.42, -0.2, 1.3, 0.1, 5.4).mat(MAT.LIGHT, ARC).box(0, 0.365, -0.2, 0.5, 0.02, 4.8);

  // driver's station, front left
  g.mat(MAT.PAINT, DEEP).box(0.55, DECK + 0.05, 1.52, 0.78, 0.12, 0.72, { bevel: 0.04, taper: [0.85, 0.85] });
  for (const [x, a] of [[0.28, -0.45], [0.55, 0], [0.82, 0.45]] as const) g.mat(MAT.PAINT, PACT).box(x, DECK + 0.13, 1.84 - Math.abs(a) * 0.12, 0.2, 0.13, 0.12, { ry: a }).mat(MAT.GLASS, 0x1d2a30).box(x + Math.sin(a) * 0.062, DECK + 0.135, 1.84 - Math.abs(a) * 0.12 + Math.cos(a) * 0.062, 0.16, 0.08, 0.015, { ry: a });
  // engine deck, front right, and the exhaust box on the right shoulder
  g.mat(MAT.METAL, BLACK).box(-0.56, DECK + 0.01, 1.5, 0.86, 0.05, 0.8);
  g.mat(MAT.PAINT, DEEP); for (let i = 0; i < 6; i++) g.box(-0.56, DECK + 0.05, 1.18 + i * 0.128, 0.84, 0.03, 0.075, { rx: -0.45 });
  g.mat(MAT.METAL, 0x4a3f38).box(-1.33, 1.66, 1.7, 0.24, 0.2, 0.85, { bevel: 0.05 }).cyl(-1.36, 1.72, 1.2, 0.085, 0.085, 0.24, 'z', 10).mat(MAT.FLAT, 0x0c0c0d).cyl(-1.36, 1.72, 1.075, 0.065, 0.065, 0.02, 'z', 8);
  // roof behind the turret: scout hatches, rails, mast sleeve, bedrolls
  for (const x of [-0.42, 0.42]) {
    g.mat(MAT.PAINT, DEEP).box(x, DECK + 0.04, -2.62, 0.66, 0.08, 0.78, { bevel: 0.03 });
    g.mat(MAT.METAL, STEEL).box(x, DECK + 0.1, -2.8, 0.22, 0.03, 0.04).box(x * 0.4, DECK + 0.06, -2.4, 0.06, 0.08, 0.14);
  }
  g.mat(MAT.METAL, STEEL).cyl(0.98, 1.84, -3.18, 0.1, 0.085, 0.26, 'y', 10);
  g.mat(MAT.FABRIC, CANVAS).cyl(-0.25, DECK + 0.12, -3.24, 0.13, 0.13, 1.3, 'x', 8).mat(MAT.FABRIC, 0x4b5048).cyl(-0.2, DECK + 0.1, -3.48, 0.1, 0.1, 1.1, 'x', 8);
  for (const x of [-0.6, 0.12]) g.mat(MAT.FLAT, BLACK).cyl(x, DECK + 0.12, -3.24, 0.137, 0.137, 0.04, 'x', 8, false);
  // rear face: twin scout doors, step, spare towing gear
  g.mat(MAT.PAINT, PALE); for (const x of [-0.41, 0.41]) g.box(x, 1.25, -3.86, 0.78, 0.76, 0.09, { bevel: 0.03 });
  g.mat(MAT.METAL, STEEL); for (const x of [-0.12, 0.12]) g.box(x, 1.24, -3.93, 0.05, 0.22, 0.05);
  g.mat(MAT.GLASS, 0x1d2a30); for (const x of [-0.44, 0.44]) g.box(x, 1.47, -3.91, 0.26, 0.1, 0.02);
  g.push(-0.5, 1.22, -3.912, 0, Math.PI / 2, 0); chevron(g, 0, 0.12, 0.1); g.pop();
  g.mat(MAT.METAL, STEEL).box(0, 0.72, -3.86, 1.3, 0.05, 0.26).box(0, 0.62, -3.7, 0.16, 0.18, 0.3).cyl(0, 0.6, -3.88, 0.09, 0.09, 0.06, 'y', 8);   // step and tow eye
  // tow cable looped along the left deck edge
  g.mat(MAT.METAL, 0x47443e);
  const cable: V[] = [[1.12, 1.78, 1.05], [1.17, 1.78, 0.4], [1.12, 1.78, -0.4], [1.17, 1.78, -1.1], [1.1, 1.78, -1.75]];
  for (let i = 0; i < cable.length - 1; i++) strut(g, cable[i], cable[i + 1], 0.04);
  g.box(1.12, 1.78, 1.1, 0.09, 0.05, 0.14).box(1.1, 1.78, -1.8, 0.09, 0.05, 0.14);
  // pioneer tools along the right deck edge
  g.mat(MAT.TIMBER, 0x7a6243).box(-1.14, 1.78, -0.5, 0.045, 0.045, 1.15).mat(MAT.METAL, STEEL).box(-1.14, 1.78, -1.16, 0.18, 0.04, 0.26).box(-1.14, 1.78, 0.1, 0.09, 0.07, 0.06);
  // whip antenna
  g.mat(MAT.METAL, STEEL).cyl(-1.02, DECK + 0.1, -3.05, 0.06, 0.04, 0.2, 'y', 6).mat(MAT.FLAT, BLACK).cyl(-1.02, DECK + 1.2, -3.05, 0.014, 0.006, 2.1, 'y', 4, false);
  return g;
}

function buildTurret(): Geo {
  const g = new Geo().mat(MAT.METAL, STEEL).cyl(0, 0.04, 0, 1.02, 1.0, 0.12, 'y', 20);
  // recessed spine that the two shells close around
  g.mat(MAT.PAINT, DEEP).box(0, 0.36, -0.36, 0.62, 0.56, 1.6);
  g.mat(MAT.METAL, BLACK).box(0, 0.655, -0.3, 0.28, 0.04, 1.3);
  g.mirror(() => {
    // one half of the clamshell
    const c: V = [0.6, 0.4, 0];
    g.mat(MAT.PAINT, PACT);
    loft(g, [
      [0.08, [[0.23, 1.02], [0.46, 1.0], [0.95, 0.36], [0.98, -0.72], [0.7, -1.2], [0.23, -1.28]]],
      [0.4, [[0.21, 1.5], [0.44, 1.5], [1.14, 0.5], [1.18, -0.85], [0.84, -1.42], [0.21, -1.5]]],
      [0.76, [[0.17, 0.66], [0.38, 0.62], [0.78, 0.18], [0.82, -0.72], [0.6, -1.12], [0.17, -1.18]]],
    ], c);
    // hinge knuckles down the split
    g.mat(MAT.METAL, STEEL); for (const z of [0.3, -0.25, -0.8]) g.cyl(0.13, 0.75, z, 0.055, 0.055, 0.22, 'z', 8);
    // missile pod: two square-shouldered tubes on a pylon, nose up
    g.mat(MAT.PAINT, DEEP).box(1.06, 0.66, -0.38, 0.3, 0.34, 0.5, { bevel: 0.04, shear: [0.12, 0] });
    g.push(1.2, 0.98, -0.3, -0.13);
    g.mat(MAT.PAINT, PALE).box(0, 0, 0, 0.44, 0.34, 1.42, { bevel: 0.07 });
    g.mat(MAT.PAINT, DEEP).box(0, 0, 0.44, 0.47, 0.37, 0.1, { bevel: 0.05 }).box(0, 0, -0.42, 0.47, 0.37, 0.1, { bevel: 0.05 });
    for (const x of [-0.105, 0.105]) {
      g.mat(MAT.METAL, STEEL).cyl(x, 0, 0.76, 0.096, 0.1, 0.14, 'z', 10).mat(MAT.FLAT, 0x8c3f22).cyl(x, 0, 0.835, 0.076, 0.07, 0.02, 'z', 8);
      g.mat(MAT.METAL, BLACK).cyl(x, 0, -0.75, 0.085, 0.09, 0.1, 'z', 8);
    }
    g.push(0.222); chevron(g, -0.08, 0.1, 0.09); g.pop();
    g.pop();
    // smoke dischargers fanned out on the rear cheek
    for (let i = 0; i < 4; i++) { g.push(1.07 - i * 0.035, 0.36, -1.0 - i * 0.12, -0.55, 1.15 + i * 0.16); g.mat(MAT.METAL, STEEL).cyl(0, 0, 0.12, 0.05, 0.05, 0.26, 'z', 7).mat(MAT.FLAT, BLACK).cyl(0, 0, 0.255, 0.036, 0.036, 0.01, 'z', 6); g.pop(); }
    // laser warning receiver
    g.mat(MAT.GLASS, 0x2a1c1c).box(0.62, 0.6, 0.56, 0.1, 0.08, 0.1, { ry: 0.7 });
  });
  // gunner's sight set in the right shell, with open doors
  g.mat(MAT.PAINT, DEEP).box(-0.5, 0.82, 0.2, 0.4, 0.3, 0.46, { bevel: 0.04 }).mat(MAT.GLASS, 0x31444c).box(-0.5, 0.84, 0.436, 0.27, 0.17, 0.02);
  g.mat(MAT.PAINT, PACT); for (const s of [-1, 1]) g.box(-0.5 + s * 0.2, 0.84, 0.51, 0.025, 0.22, 0.17, { ry: s * 0.5 });
  // commander's panoramic sight, left
  g.mat(MAT.METAL, STEEL).cyl(0.48, 0.83, -0.2, 0.15, 0.13, 0.16, 'y', 12).mat(MAT.PAINT, PALE).box(0.48, 1.05, -0.2, 0.3, 0.32, 0.32, { bevel: 0.06 });
  g.mat(MAT.GLASS, 0x31444c).box(0.48, 1.08, -0.035, 0.2, 0.15, 0.02).mat(MAT.LIGHT, 0x7a1d12).box(0.48, 0.955, -0.035, 0.05, 0.03, 0.02);
  // commander's hatch, right rear
  g.mat(MAT.PAINT, DEEP).cyl(-0.48, 0.79, -0.6, 0.27, 0.25, 0.07, 'y', 12).mat(MAT.METAL, STEEL).box(-0.48, 0.84, -0.6, 0.22, 0.03, 0.04);
  // bustle rack with stores
  g.mat(MAT.METAL, STEEL);
  for (const y of [0.2, 0.52]) { g.box(0, y, -1.84, 1.5, 0.035, 0.035); for (const x of [-0.75, 0.75]) g.box(x, y, -1.6, 0.035, 0.035, 0.5); }
  for (const x of [-0.75, -0.25, 0.25, 0.75]) g.box(x, 0.36, -1.84, 0.03, 0.34, 0.03);
  g.box(0, 0.19, -1.62, 1.46, 0.025, 0.46);
  g.mat(MAT.FABRIC, CANVAS).box(-0.4, 0.36, -1.64, 0.62, 0.32, 0.32, { bevel: 0.08 }).mat(MAT.FABRIC, 0x474b45).box(0.2, 0.33, -1.64, 0.42, 0.26, 0.32, { bevel: 0.07 }).mat(MAT.PAINT, DEEP).box(0.58, 0.36, -1.64, 0.24, 0.3, 0.3, { bevel: 0.02 });
  // paired antennas
  for (const x of [-0.28, 0.28]) g.mat(MAT.METAL, STEEL).cyl(x, 0.82, -1.06, 0.045, 0.035, 0.14, 'y', 6).mat(MAT.FLAT, BLACK).cyl(x, 1.55, -1.06, 0.012, 0.006, 1.35, 'y', 4, false);
  return g;
}

function buildGun(): Geo {
  const g = new Geo().mat(MAT.PAINT, DEEP);
  g.box(0, 0, 0.18, 0.37, 0.4, 0.8, { bevel: 0.06 }).box(0, 0, 0.7, 0.28, 0.28, 0.36, { bevel: 0.06 });   // mantlet nose that fills the split
  g.mat(MAT.METAL, 0x3c3e42).cyl(0, 0, 1.2, 0.098, 0.088, 0.8, 'z', 12);                               // recoil jacket
  g.mat(MAT.METAL, STEEL).cyl(0, 0, 2.2, 0.06, 0.05, 1.5, 'z', 10);
  for (const z of [1.62, 1.95, 2.28]) g.cyl(0, 0, z, 0.074, 0.074, 0.07, 'z', 10);
  g.mat(MAT.METAL, BLACK).box(0, 0, 3.06, 0.19, 0.13, 0.32, { bevel: 0.035 }).mat(MAT.FLAT, 0x0a0a0b).cyl(0, 0, 3.223, 0.034, 0.034, 0.01, 'z', 8);
  g.mat(MAT.FLAT, 0x0a0a0b); for (const z of [2.99, 3.1]) g.box(0, 0, z, 0.195, 0.07, 0.05);
  g.mat(MAT.METAL, STEEL).cyl(0.115, -0.085, 1.0, 0.026, 0.026, 0.55, 'z', 7);                         // coaxial machine gun
  return g;
}

/** Sensor head on a telescoping pole. The pole runs down inside the hull so it still meets its sleeve when raised 1.5 m. */
function buildMast(): Geo {
  const g = new Geo().mat(MAT.METAL, 0x55585c).cyl(0, -0.7, 0, 0.055, 0.055, 1.46, 'y', 8);
  g.mat(MAT.PAINT, PALE).box(0, 0.05, 0, 0.42, 0.28, 0.3, { bevel: 0.05 }).mat(MAT.PAINT, DEEP).box(0, 0.195, -0.02, 0.24, 0.03, 0.2);
  g.mat(MAT.GLASS, 0x31444c).cyl(-0.1, 0.05, 0.155, 0.08, 0.08, 0.03, 'z', 10).box(0.1, 0.07, 0.155, 0.12, 0.1, 0.02);
  return g;
}

export const models: Record<string, (r: () => number) => Model> = {
  boxer_e: () => ({
    parts: [
      { name: 'hull', geo: buildHull() },
      { name: 'turret', geo: buildTurret(), pivot: [0, DECK, -0.45], parent: 'hull' },
      { name: 'gun', geo: buildGun(), pivot: [0, 0.43, 0.9], parent: 'turret' },
      { name: 'mast', geo: buildMast(), pivot: [0.98, 1.84, -3.18], parent: 'hull' },
    ],
    muzzles: [{ part: 'gun', at: [0, 0, 3.24] }, { part: 'turret', at: [-1.2, 1.09, 0.55] }, { part: 'turret', at: [1.2, 1.09, 0.55] }],
    exhaust: [-1.36, 1.72, 1.05],
  }),
};
