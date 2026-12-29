// What the aircraft models and the code that flies them (flight.ts) agree on: who sits where, which missile hangs on which rail,
// how far the gun turns, how big each rotor is and where the skin gives way when it is hit.
// Metres, model space: +Z forward, +Y up, wheels at y = 0.
import { Geo, MAT } from './kit';

type V = [number, number, number];
export type StoreKind = 'hellfire' | 'mistral' | 'radar' | 'dart';
/** A spinning thing seen as a blur once it is up to speed. */
export interface Disc { part: string; blades: string; /** spin axis in the part's space */ axis: 'x' | 'y'; R: number; /** where the blade starts, share of R */ root: number; n: number; /** how much of the circle the blades fill */ fill: number; /** colour of the tip band */ tip: number; /** how far the tips rise at full load, share of R */ cone: number; /** radians a second */ w: number; dir: 1 | -1; lift: number }
export interface Frame {
  /** drawn size against the model: exaggerates the difference between heavy and light a little */ scale: number;
  /** height of the middle of the body, which it leans about */ mid: number;
  /** how eagerly it leans, 1 = attack helicopter */ nimble: number;
  rails: { kind: StoreKind; at: V }[];
  /** gun: weapon slot it belongs to, yaw either way, lowest and highest it points */ gun?: { slot: number; yaw: number; down: number; up: number; rate: number };
  discs: Disc[];
  /** where panels go as health falls: position, facing (0 = left flank, PI = right, up = roof) and size */ wounds: { at: V; yaw: number; up?: boolean; s: number }[];
  /** where it burns, and the hot pipes */ engine: V; pipes: V[];
}
const PI = Math.PI, both = (kind: StoreKind, l: V[]): Frame['rails'] => l.flatMap(([x, y, z]) => [{ kind, at: [x, y, z] as V }, { kind, at: [-x, y, z] as V }]);
const L = (x: number, y: number, z: number, s = 1) => ({ at: [x, y, z] as V, yaw: 0, s }), R = (x: number, y: number, z: number, s = 1) => ({ at: [-x, y, z] as V, yaw: PI, s }), T = (x: number, y: number, z: number, s = 1) => ({ at: [x, y, z] as V, yaw: 0, up: true, s });
const fans = (RR: number, n: number, fill: number, tip: number, lift: number): Disc[] => [
  { part: 'rotL', blades: 'vanL', axis: 'y', R: RR, root: 0.2, n, fill, tip, cone: 0, w: 38, dir: -1, lift }, { part: 'rotR', blades: 'vanR', axis: 'y', R: RR, root: 0.2, n, fill, tip, cone: 0, w: 38, dir: 1, lift }];

/** The jump jet's swivelling nozzles: from the hinge to the middle of the mouth, and the mouth's radius; and the left wingtip, where vapour streams off. */
export const JET = { mouth: 0.75, r: 0.34, tip: [5.2, 2.35, -2.5] as V };
/** Everything that flies on jets, by model. noz: the parts that swivel, left before right, front pair before rear; pipe: the fixed nozzle in the tail; lift: a small jet fixed under the nose that only blows in the hover. */
export interface Jets { noz: string[]; mouth: number; r: number; tip: V; pipe: V; lift?: V }
export const JETS: Record<string, Jets> = {
  apache_e: { noz: ['nozFL', 'nozFR', 'nozRL', 'nozRR'], ...JET, pipe: [0, 2.29, -6.7] },
  tiger_e: { noz: ['nacL', 'nacR'], mouth: 1.3, r: 0.33, tip: [4.42, 2.0, -1.5], pipe: [0, 2.16, -6.1], lift: [0, 1.43, 3.1] },
};
/** Its 24 darts, one in each tube, in firing order: left, right, left, right, one from each of the four pods in every salvo. */
const DARTS: Frame['rails'] = [[1, 1], [-1, 0], [1, -1], [-1, 1], [1, 0], [-1, -1]].flatMap(([c, r]) => ([[3, 1.72, 0.17], [-4.15, 1.62, -0.43], [4.15, 1.62, -0.43], [-3, 1.72, 0.17]] as V[]).map(([x, y, z]) => ({ kind: 'dart' as const, at: [x + Math.sign(x) * c * 0.118, y + r * 0.236, z] as V })));

export const FRAMES: Record<string, Frame> = {
  apache: {
    scale: 1.07, mid: 2.1, nimble: 0.85,
    rails: both('hellfire', [[1.685, 0.915, 0.42], [1.355, 0.915, 0.42], [1.685, 1.265, 0.42], [1.355, 1.265, 0.42]]),
    gun: { slot: 1, yaw: 1.5, down: 1.0, up: 0.2, rate: 3.2 },
    discs: [{ part: 'rotor', blades: 'blades', axis: 'y', R: 7.31, root: 0.04, n: 4, fill: 0.09, tip: 0x4a4c43, cone: 0.055, w: 23, dir: 1, lift: 0 }, { part: 'tailrotor', blades: 'tailrotor', axis: 'x', R: 1.4, root: 0.18, n: 4, fill: 0.2, tip: 0xc9c6b4, cone: 0, w: 47, dir: 1, lift: 0 }],
    wounds: [L(0.665, 1.75, -0.6, 1.15), R(1.46, 2.5, 0.1, 1), L(0.32, 1.95, -4.4, 0.85), R(0.665, 1.6, 0.6, 1.2), T(0.1, 3.1, 0.1, 1)],
    engine: [0.95, 2.6, -0.9], pipes: [[1.2, 2.45, -2.3], [-1.2, 2.45, -2.3]],
  },
  tiger: {
    scale: 0.94, mid: 2.0, nimble: 1.1,
    rails: [...both('mistral', [[2.09, 1.3, 0.42], [1.81, 1.3, 0.42]]), ...both('radar', [[1.2, 1.36, 0.36]])],
    gun: { slot: 1, yaw: 1.55, down: 0.95, up: 0.45, rate: 4 },
    discs: [{ part: 'rotor', blades: 'blades', axis: 'y', R: 6.5, root: 0.04, n: 4, fill: 0.09, tip: 0xc79a34, cone: 0.05, w: 24, dir: 1, lift: 0 }, { part: 'tailrotor', blades: 'tailrotor', axis: 'x', R: 1.26, root: 0.2, n: 3, fill: 0.2, tip: 0xc9c6b4, cone: 0, w: 47, dir: 1, lift: 0 }],
    wounds: [R(0.6, 1.6, -0.5, 1.05), L(0.99, 2.7, -0.2, 0.9), R(0.2, 2.05, -4.6, 0.7), L(0.59, 1.5, 0.7, 1.05), T(0, 3.12, -0.2, 0.9)],
    engine: [-0.64, 2.8, -0.8], pipes: [[0.85, 2.85, -2.1], [-0.85, 2.85, -2.1]],
  },
  littlebird: {
    scale: 1, mid: 1.4, nimble: 1.35, rails: [],
    discs: [{ part: 'rotor', blades: 'blades', axis: 'y', R: 4.28, root: 0.04, n: 6, fill: 0.1, tip: 0xc79a34, cone: 0.05, w: 31, dir: 1, lift: 0 }, { part: 'tailrotor', blades: 'tailrotor', axis: 'x', R: 0.7, root: 0.15, n: 4, fill: 0.2, tip: 0xc9c6b4, cone: 0, w: 50, dir: 1, lift: 0 }],
    wounds: [L(0.72, 1.35, -1.0, 0.75), R(0.72, 1.45, -1.1, 0.75), L(0.17, 1.88, -2.7, 0.45), T(0, 2.6, -0.5, 0.6)],
    engine: [0, 2.3, -1.2], pipes: [[0.2, 1.95, -2.3], [-0.2, 1.95, -2.3]],
  },
  apache_e: {
    scale: 1, mid: 2.2, nimble: 0.95, rails: DARTS, gun: { slot: 0, yaw: 1.25, down: 1.0, up: 0.2, rate: 3 }, discs: [],
    wounds: [L(1.53, 2.1, -0.75, 1.1), R(1.54, 2.05, -0.5, 1.15), T(2.7, 2.65, -0.9, 0.9), L(0.69, 1.72, 5.35, 0.7), R(1.085, 2.2, -4.1, 0.9)],
    engine: [0.9, 2.9, -1.6], pipes: [[0, 2.29, -6.7]],
  },
  tiger_e: {
    scale: 0.94, mid: 2.1, nimble: 1.15, rails: [], gun: { slot: 0, yaw: 0.16, down: 0.3, up: 0.22, rate: 1.6 }, discs: [],
    wounds: [T(0.8, 2.59, 1.0, 0.95), L(0.72, 2.1, -2.6, 0.95), T(-1.2, 2.54, 0.1, 1), R(0.67, 2.0, -3.6, 0.95), T(0.1, 2.95, -1.8, 0.8)],
    engine: [0, 2.8, -2.4], pipes: [[0, 2.16, -6.1]],
  },
  littlebird_e: {
    scale: 1, mid: 1.9, nimble: 1.3, rails: [], gun: { slot: 0, yaw: 0.45, down: 0.8, up: 0.25, rate: 3 }, discs: fans(1.25, 6, 0.36, 0x7d8182, 0.02),
    wounds: [T(0.35, 3.05, 0.2, 0.9), L(0.86, 2.0, 0.6, 0.9), R(0.85, 2.1, -0.4, 0.9), T(-0.3, 3.05, -1.0, 0.8)],
    engine: [0, 3.0, -2.0], pipes: [[0.27, 3.12, -3.45], [-0.27, 3.12, -3.45]],
  },
};
/** Anything else with rotors or fans (the transports) flies by the same rules with no fittings. */
export const PLAIN: Frame = { scale: 1, mid: 2, nimble: 0.7, rails: [], discs: [], wounds: [], engine: [0, 2.6, -1], pipes: [] };

// ---------------------------------------------------------------- crew
const bar = (g: Geo, a: V, b: V, w: number): void => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz); g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(dy / l), Math.atan2(dx, dz)).box(0, 0, 0, w, w, l).pop(); };
/** One of the crew from the waist up. (x, y, z) is the middle of the helmet; look turns the head. About 150 triangles. */
export function airman(g: Geo, x: number, y: number, z: number, look: number, side: 'us' | 'pact', hands: number): void {
  const pact = side === 'pact', suit = pact ? 0x7a7f84 : 0x93906a, vest = pact ? 0x3a3d40 : 0x5a5b40, helm = pact ? 0xa3a8ab : 0xb5b189;
  g.mat(MAT.FLAT, 0x17181a).box(x, y - 0.32, z - 0.24, 0.46, 0.86, 0.09, { rx: -0.1 });                      // seat back and headrest
  g.mat(MAT.FABRIC, suit).box(x, y - 0.42, z - 0.05, 0.4, 0.46, 0.25, { rx: -0.08 }).mat(MAT.FABRIC, vest).box(x, y - 0.4, z + 0.075, 0.3, 0.36, 0.08, { rx: -0.08 });
  g.mat(MAT.FABRIC, suit); for (const s of [-1, 1]) { bar(g, [x + s * 0.23, y - 0.25, z - 0.03], [x + s * 0.24, y - 0.52, z + 0.17], 0.1); bar(g, [x + s * 0.24, y - 0.52, z + 0.17], [x + s * hands, y - 0.48, z + 0.42], 0.085); }
  g.push(x, y, z, 0.06, look).mat(MAT.FLAT, helm).sphere(0, 0.01, 0, 0.15, 0.155, 0.17, 8, 5).mat(MAT.FLAT, pact ? 0x111213 : 0x121513).box(0, -0.01, 0.12, 0.23, 0.1, 0.1);
  if (pact) g.mat(MAT.LIGHT, 0xff7a34).box(0, 0, 0.172, 0.17, 0.028, 0.012); else { g.mat(MAT.FLAT, 0xb9b59c).box(0, 0.135, 0.02, 0.05, 0.05, 0.2); g.mat(MAT.METAL, 0x24251f).box(0.11, 0.02, 0.17, 0.035, 0.035, 0.09); }   // helmet stripe and the monocle the gun follows
  g.pop();
}
/** Coaming with two lit displays, facing the man behind it. */
export function panel(g: Geo, y: number, z: number, w: number, glow = 0x7fb08a): void {
  g.mat(MAT.FLAT, 0x15171a).box(0, y, z, w, 0.17, 0.2, { taper: [0.86, 0.5] }).mat(MAT.LIGHT, glow); for (const s of [-1, 1]) g.box(s * w * 0.2, y + 0.005, z - 0.1, w * 0.24, 0.1, 0.012, { rx: -0.25 });
}

/** The fixed half of the swashplate and the three rams that tip it. Pivot: the middle of the plate. */
export function swashplate(r: number, drop: number): Geo {
  const g = new Geo().mat(MAT.METAL, 0x44453f).cyl(0, 0.02, 0, r, r, 0.045, 'y', 14).mat(MAT.METAL, 0x6c6d63).cyl(0, -0.025, 0, r * 0.86, r * 0.92, 0.045, 'y', 14);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, x = Math.cos(a) * r * 0.84, z = Math.sin(a) * r * 0.84; g.mat(MAT.METAL, 0x9a9b90).cyl(x, -drop / 2, z, 0.018, 0.018, drop, 'y', 6).mat(MAT.METAL, 0x3a3b36).cyl(x, -drop * 0.78, z, 0.034, 0.034, drop * 0.45, 'y', 7); } return g;
}
// ---------------------------------------------------------------- missiles
const vane = (g: Geo, a: V, b: V, c: V, d: V): void => { g.quad(a, b, c, d).quad(d, c, b, a); };
/** One missile, centred on its rail position, pointing +Z. */
export function missile(g: Geo, k: StoreKind): Geo {
  if (k === 'mistral') {                                                                                     // slim and pale with a pointed glass nose
    g.mat(MAT.FLAT, 0xa9aa9c).cyl(0, 0, 0, 0.062, 0.062, 1.6, 'z', 7, false).mat(MAT.FLAT, 0x8a5a2c).cyl(0, 0, 0.42, 0.065, 0.065, 0.06, 'z', 7, false).mat(MAT.FLAT, 0x20211e).cyl(0, 0, -0.8, 0.05, 0.062, 0.04, 'z', 7).mat(MAT.GLASS, 0x36464c).cyl(0, 0, 0.88, 0.055, 0, 0.18, 'z', 6, false).mat(MAT.FLAT, 0x4c4d45);
    for (const s of [-1, 1]) { vane(g, [-0.13, s * -0.13, -0.78], [0.13, s * 0.13, -0.78], [0.1, s * 0.1, -0.56], [-0.1, s * -0.1, -0.56]); vane(g, [-0.1, s * -0.1, 0.58], [0.1, s * 0.1, 0.58], [0.07, s * 0.07, 0.68], [-0.07, s * -0.07, 0.68]); } return g;
  }
  if (k === 'dart') {                                                                                        // the jump jet's: small and slim, a dark glass eye and an orange band
    g.mat(MAT.FLAT, 0xb4b7b6).cyl(0, 0, -0.06, 0.05, 0.05, 0.94, 'z', 7, false).mat(MAT.FLAT, 0xe0672a).cyl(0, 0, 0.27, 0.053, 0.053, 0.07, 'z', 7, false).mat(MAT.FLAT, 0x1a1b1c).cyl(0, 0, -0.54, 0.04, 0.05, 0.02, 'z', 7).mat(MAT.GLASS, 0x20272b).cyl(0, 0, 0.45, 0.05, 0.034, 0.08, 'z', 7, false).cyl(0, 0, 0.52, 0.034, 0, 0.06, 'z', 7, false).mat(MAT.FLAT, 0x3b3d3f);
    for (const s of [-1, 1]) vane(g, [-0.06, s * -0.06, -0.54], [0.06, s * 0.06, -0.54], [0.05, s * 0.05, -0.36], [-0.05, s * -0.05, -0.36]); return g;
  }
  const f = k === 'radar', r = f ? 0.115 : 0.089, l = f ? 1.75 : 1.46;                                       // fat and dark; the radar homer is bigger, with a pale radome
  g.mat(MAT.FLAT, f ? 0x55584a : 0x3a3d33).cyl(0, 0, -0.03, r, r, l, 'z', 8, false).mat(MAT.FLAT, 0xc9a233).cyl(0, 0, l * 0.24, r + 0.003, r + 0.003, 0.045, 'z', 8, false).mat(MAT.FLAT, 0x16170f).cyl(0, 0, -l / 2 - 0.03, r * 0.8, r, 0.02, 'z', 8);
  g.mat(f ? MAT.FLAT : MAT.GLASS, f ? 0xd6d3c0 : 0x5f6f74).cyl(0, 0, l / 2 + 0.03, r, r * 0.66, 0.1, 'z', 8, false).cyl(0, 0, l / 2 + 0.11, r * 0.66, 0, 0.07, 'z', 8, false).mat(MAT.FLAT, 0x2c2e27);
  for (const s of [-1, 1]) for (const [zc, q, h] of [[-l * 0.43, r * 1.35, 0.1], [l * 0.31, r, 0.035]] as const) vane(g, [-q, s * -q, zc - h], [q, s * q, zc - h], [q, s * q, zc + h], [-q, s * -q, zc + h]);
  return g;
}
/** Every rail of one aircraft loaded, for showrooms and icons. In battle flight.ts draws them one by one. */
export function stores(key: string): Geo { const g = new Geo(); for (const q of FRAMES[key].rails) { g.push(...q.at); missile(g, q.kind); g.pop(); } return g; }

// ---------------------------------------------------------------- what comes off
/** A hole with torn edges, facing +X: burnt frames showing inside a bright ragged lip. */
export function wound(): Geo {
  const g = new Geo(), N = 9, q = (i: number, k: number, x: number): V => { const a = (i / N) * PI * 2, j = 0.72 + 0.28 * Math.abs(Math.sin(i * 2.7 + 0.6)); return [x, Math.sin(a) * 0.3 * k * j, Math.cos(a) * 0.46 * k * j]; };
  for (let i = 0; i < N; i++) { g.mat(MAT.FLAT, 0x3a352c).tri([0.012, 0, 0], q(i + 1, 1.45, 0.012), q(i, 1.45, 0.012)); g.mat(MAT.FLAT, 0x0a0a09).tri([0.02, 0, 0], q(i + 1, 1, 0.02), q(i, 1, 0.02)); if (i % 2 === 0) { const a = q(i, 1, 0.02), b = q(i + 1, 1, 0.02), t = q(i + 0.6, 1.12, 0.13); g.mat(MAT.METAL, 0x8f8e86).tri(a, b, t).tri(b, a, t); } }
  g.mat(MAT.METAL, 0x4a463c); for (const z of [-0.18, 0.12]) g.box(0.03, 0, z, 0.03, 0.42, 0.035); g.box(0.035, 0.03, -0.02, 0.03, 0.03, 0.6); return g;
}
/** A bent door or panel, about a metre across. */
export function plate(): Geo {
  const g = new Geo(), a: V[] = [[-0.5, 0.02, -0.34], [0.42, -0.03, -0.4], [0.5, 0.1, 0.2], [0.16, 0.02, 0.42], [-0.46, -0.08, 0.3]], c: V = [0, 0.09, 0];
  for (let i = 0; i < 5; i++) { const p = a[i], q = a[(i + 1) % 5]; g.mat(MAT.PAINT, 0x6d6c56).tri(c, q, p); g.mat(MAT.METAL, 0x6c6a60).tri(c, p, q); } g.mat(MAT.METAL, 0x3b3a33).box(0, 0.02, 0, 0.05, 0.05, 0.7).box(0, 0.03, 0.05, 0.75, 0.04, 0.04); return g;
}
/** A snapped length of rotor blade, two and a half metres. */
export function blade(): Geo { const g = new Geo().mat(MAT.FLAT, 0x2e302b).box(0, 0, 0, 0.46, 0.05, 2.3, { taper: [1, 0.6] }).box(0.06, 0.01, -1.3, 0.24, 0.03, 0.5, { ry: 0.3 }); g.mat(MAT.FLAT, 0xb9a35a).box(0, 0.001, 1.02, 0.462, 0.052, 0.2); return g; }
/** Gearbox, strut and torn frame: the lumps. */
export function lump(): Geo { return new Geo().mat(MAT.METAL, 0x3a3832).box(0, 0, 0, 0.42, 0.34, 0.5, { bevel: 0.05 }).cyl(0.1, 0.05, 0.45, 0.08, 0.06, 0.7, 'z', 6).box(-0.2, 0.1, -0.3, 0.07, 0.07, 0.7, { ry: 0.5, rx: 0.4 }).mat(MAT.PAINT, 0x5b5a41).box(0.1, 0.2, -0.1, 0.5, 0.04, 0.4, { rx: 0.3 }); }
