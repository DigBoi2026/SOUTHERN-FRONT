// Little Bird (ours) and the Hunter-Killer (theirs).
// The Little Bird is the smallest thing that flies: a glass egg with no doors, two crew you can see, a minigun either side and a tail like a kite's. Skids at y = 0.
// The Hunter-Killer has nobody in it. A blunt iron skull with one red eye, two armoured fans on short blended arms, two heavy lasers close under the shoulders and lamps to look for you with. Its claws are shut away in flight, and it is always in flight.
import { swashplate } from '../render/airframe';
import { Geo, MAT, type Model } from '../render/kit';
import { BLACK, CORE, GLOW, GREY, GREY_D, GREY_L, IRON, LASER, ORANGE, RUST, RUST_LT, SOOT, TEAR, bar, blot, digits, disc, face, flip, foil, loft, oval, rod, rust, slab, solid, turned, type Ring, type V } from './v-tiger';
export const budget = 8500;
type R = () => number;
const PI = Math.PI;

// ================================================================ LITTLE BIRD
const GREEN = 0x6d6b4d, GREEN_HI = 0x7d7b5e, GREEN_LO = 0x56553d, STEEL = 0x55564f, GLASS = 0x22343a, WHITE = 0xd8d5c4;
const HEAD_Y = 2.98, MAST_Z = 0.1;
/** The egg, tail to nose: z, height of the middle, half width, half height. */
const EGG: [number, number, number, number][] = [[-2.1, 1.78, 0.2, 0.22], [-1.75, 1.68, 0.36, 0.42], [-1.3, 1.58, 0.56, 0.64], [-0.75, 1.5, 0.69, 0.79], [0.12, 1.46, 0.75, 0.85], [0.3, 1.46, 0.755, 0.855], [1.2, 1.44, 0.72, 0.8], [1.62, 1.41, 0.62, 0.68], [1.95, 1.37, 0.46, 0.5], [2.15, 1.34, 0.28, 0.31], [2.24, 1.33, 0.1, 0.11]];
const N = 16;
const shell = (k: number): Ring[] => EGG.map(([z, y, rx, ry]) => ({ z, p: Array.from({ length: N }, (_, i): [number, number] => { const a = ((i - 0.5) / N) * PI * 2, f = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.86); return [f(Math.cos(a)) * rx * k, y + f(Math.sin(a)) * ry * k]; }) }));
/** Doorway panels: two openings a side, none of them ever had a door on. */
const open = (j: number, i: number): boolean => { const q = i > 8 ? 24 - i : 8 - i, s = Math.abs(((i + 4) % N) - 4) <= 2 && ((i + 4) % N) - 4 >= -1, o = q >= -1 && q <= 2; return (j === 3 || j === 5) && (s || o); };

function egg(h: Geo, pane: Geo): void {
  const A = shell(1), B = shell(0.955);
  const P = (S: Ring[], j: number, i: number): V => { const q = S[j].p[i % N]; return [q[0], q[1], S[j].z]; };
  const nr = (j: number, i: number): V => { const e = EGG[j], q = A[j].p[i % N], a = EGG[Math.max(0, j - 1)], b = EGG[Math.min(EGG.length - 1, j + 1)], x = q[0] / e[2] ** 2, y = (q[1] - e[1]) / e[3] ** 2, l0 = Math.hypot(x, y), z = -(b[2] - a[2]) / (b[0] - a[0]), l = Math.hypot(1, z); return [x / l0 / l, y / l0 / l, z / l]; };
  for (let j = 0; j < EGG.length - 1; j++) for (let i = 0; i < N; i++) {
    if (open(j, i)) continue;
    const up = i >= 1 && i <= 7, low = i >= 10 && i <= 14, glass = (j >= 6 && !low && i !== 4) || (j >= 6 && j < 9 && (i === 10 || i === 14)) || (j === 5 && (i === 3 || i === 5));
    const o = glass ? pane.mat(MAT.GLASS, GLASS) : h.mat(MAT.PAINT, GREEN);
    o.tri(P(A, j, i), P(A, j, i + 1), P(A, j + 1, i + 1), nr(j, i), nr(j, i + 1), nr(j + 1, i + 1)).tri(P(A, j, i), P(A, j + 1, i + 1), P(A, j + 1, i), nr(j, i), nr(j + 1, i + 1), nr(j + 1, i));
    if (j >= 2 && !glass) { h.mat(MAT.FLAT, 0x34352b); h.quad(P(B, j, i + 1), P(B, j, i), P(B, j + 1, i), P(B, j + 1, i + 1)); }      // inside of the skin, seen through the doorways
  }
  const cap = EGG.length - 1; h.mat(MAT.PAINT, GREEN_LO); for (let i = 1; i < N - 1; i++) h.tri(P(A, cap, 0), P(A, cap, i), P(A, cap, i + 1));
  // door frames and windscreen bows
  h.mat(MAT.PAINT, GREEN_LO);
  for (const s of [0, 1]) for (const [j0, j1] of [[3, 4], [5, 6]] as const) {
    const I = s ? [6, 7, 8, 9, 10] : [15, 16, 17, 18, 19];
    for (const j of [j0, j1]) for (let k = 0; k < 4; k++) bar(h, P(A, j, I[k]), P(A, j, I[k + 1]), 0.05, 0.05);
    for (const i of [I[0], I[4]]) bar(h, P(A, j0, i), P(A, j1, i), 0.05, 0.05);
  }
  for (const [i0, i1] of [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]]) bar(h, P(A, 6, i0), P(A, 6, i1), 0.05, 0.045);
  for (let j = 6; j < 9; j++) for (const i of [1, 8]) bar(h, P(A, j, i), P(A, j + 1, i), 0.035, 0.035);
}

function man(h: Geo, x: number, z: number, helm: number, r: R): void {
  h.mat(MAT.FABRIC, 0x85825e).box(x, 1.4, z - 0.02, 0.4, 0.5, 0.24, { bevel: 0.06, rx: -0.12 }).box(x, 1.14, z + 0.2, 0.36, 0.15, 0.5, { bevel: 0.04 });
  h.mat(MAT.FABRIC, 0x4a4a36); for (const s of [-1, 1]) { bar(h, [x + s * 0.21, 1.55, z], [x + s * 0.2, 1.28, z + 0.24], 0.1); bar(h, [x + s * 0.2, 1.28, z + 0.24], [x + s * 0.08, 1.3, z + 0.46], 0.08); bar(h, [x + s * 0.11, 1.13, z + 0.42], [x + s * 0.12, 0.82, z + 0.6], 0.12); }
  h.mat(MAT.FLAT, helm).sphere(x, 1.8, z + 0.02, 0.15, 0.155, 0.17, 10, 6).mat(MAT.GLASS, 0x16191a).box(x, 1.79, z + 0.15, 0.2, 0.09, 0.08, { bevel: 0.02, ry: (r() - 0.5) * 0.4 });
  h.mat(MAT.FLAT, 0x3a3b30).box(x, 1.35, z - 0.18, 0.44, 0.75, 0.09, { bevel: 0.03, rx: -0.12 }).box(x, 1.03, z + 0.12, 0.44, 0.1, 0.46);
}

function minigun(h: Geo, x: number, y: number, z: number): void {
  h.mat(MAT.METAL, 0x3d3e39).box(x, y, z - 0.18, 0.17, 0.2, 0.5, { bevel: 0.04 }).cyl(x, y, z + 0.12, 0.1, 0.09, 0.14, 'z', 10);
  h.mat(MAT.METAL, 0x2b2c29); for (let i = 0; i < 6; i++) h.cyl(x + Math.cos(i * 1.0472) * 0.05, y + Math.sin(i * 1.0472) * 0.05, z + 0.58, 0.018, 0.018, 0.84, 'z', 5);
  h.mat(MAT.METAL, STEEL).cyl(x, y, z + 0.5, 0.075, 0.075, 0.035, 'z', 10).cyl(x, y, z + 0.93, 0.078, 0.078, 0.05, 'z', 10); h.mat(MAT.FLAT, 0x0c0c0c); disc(h, x, y, z + 1.005, 0.05, 6);
  h.mat(MAT.METAL, 0x6a5a34); for (let i = 0; i < 5; i++) h.box(x - 0.1 - i * 0.045, y + 0.06 + Math.sin(i * 0.7) * 0.07, z - 0.2, 0.05, 0.06, 0.12, { rz: 0.5 - i * 0.2 });   // belt
}

function birdHull(r: R, pane: Geo): Geo {
  const h = new Geo(); egg(h, pane);
  // cabin: floor, instrument pillar, two crew in front, ammunition behind
  h.mat(MAT.FLAT, 0x2c2d25).box(0, 0.86, 0.35, 1.1, 0.06, 2.1).box(0, 1.35, 0.2, 1.24, 0.9, 0.04).mat(MAT.FLAT, 0x1c1d1b).box(0, 1.2, 1.3, 0.34, 0.55, 0.2, { rx: -0.25 }).mat(MAT.LIGHT, 0x6f9c6a).box(0, 1.36, 1.175, 0.24, 0.12, 0.01, { rx: -0.25 });
  man(h, 0.34, 0.5, 0xa09c78, r); man(h, -0.34, 0.5, 0x8d8a68, r);
  h.mat(MAT.FLAT, 0x4b4c34).box(0, 1.08, -0.35, 0.95, 0.38, 0.6, { bevel: 0.03 }).mat(MAT.FLAT, 0xb0953f).box(0, 1.1, -0.35, 0.97, 0.05, 0.61);
  // engine hump and mast fairing
  h.mat(MAT.PAINT, GREEN); loft(h, [slab(-1.9, 1.86, 2.06, 0.18, 0.1, 0.05), slab(-1.2, 1.9, 2.42, 0.34, 0.22, 0.1), slab(-0.4, 2.1, 2.62, 0.36, 0.22, 0.1), slab(0.35, 2.2, 2.58, 0.28, 0.17, 0.08), slab(0.75, 2.2, 2.36, 0.16, 0.1, 0.04)]);
  h.mat(MAT.METAL, 0x1c1d1a).box(0, 2.5, 0.52, 0.28, 0.16, 0.05, { rx: -0.45 }); h.mat(MAT.METAL, STEEL).cyl(0, 2.7, MAST_Z, 0.13, 0.08, 0.3, 'y', 10);
  h.mirror(() => {
    h.mat(MAT.METAL, 0x24251f); for (let i = 0; i < 4; i++) h.box(0.315, 2.24, -0.5 - i * 0.13, 0.03, 0.2, 0.06, { rz: 0.25 });
    h.mat(MAT.METAL, 0x4d443a); h.push(0.2, 1.86, -1.95, 0.25, PI - 0.3).cyl(0, 0, 0.1, 0.1, 0.12, 0.5, 'z', 9, false); h.mat(MAT.METAL, RUST).cyl(0, 0, 0.32, 0.125, 0.125, 0.06, 'z', 9, false); h.mat(MAT.FLAT, 0x0d0d0d); disc(h, 0, 0, 0.34, 0.115, 9); h.pop();
  });
  // tail boom, thin as a broom handle, and the kite on the end of it
  const boom: Ring[] = [oval(-5.55, 0, 2.12, 0.075, 0.085, 10, 1), oval(-3.6, 0, 1.95, 0.12, 0.135, 10, 1), oval(-1.8, 0, 1.8, 0.19, 0.22, 10, 1)];
  h.mat(MAT.PAINT, GREEN); loft(h, boom, true);
  h.color(GREEN_LO); for (const z of [-2.6, -4.2]) { const k = (z + 1.8) / -3.75; h.cyl(0, 1.8 + 0.32 * k, z, 0.198 - 0.108 * k, 0.198 - 0.108 * k, 0.04, 'z', 10, false); }
  h.mat(MAT.PAINT, GREEN); solid(h, [[-0.03, 2.1, -4.95], [-0.03, 3.05, -5.5], [-0.03, 3.05, -5.95], [-0.03, 2.1, -5.65]], [[0.03, 2.1, -4.95], [0.03, 3.05, -5.5], [0.03, 3.05, -5.95], [0.03, 2.1, -5.65]]);
  solid(h, [[-0.03, 2.12, -5.0], [-0.03, 1.35, -5.6], [-0.03, 1.35, -5.85], [-0.03, 2.12, -5.62]], [[0.03, 2.12, -5.0], [0.03, 1.35, -5.6], [0.03, 1.35, -5.85], [0.03, 2.12, -5.62]]);
  h.mat(MAT.METAL, STEEL); bar(h, [0, 1.36, -5.7], [0, 1.2, -5.95], 0.03);
  h.mirror(() => {
    h.push(0, 0, 0, 0, PI / 2).mat(MAT.PAINT, GREEN_HI); loft(h, [foil(0, 5.45, 5.98, 3.06, 0.08), foil(0.88, 5.5, 5.96, 3.06, 0.05)]); h.pop();
    h.mat(MAT.PAINT, GREEN); solid(h, [[0.87, 2.86, -5.5], [0.87, 3.3, -5.62], [0.87, 3.3, -5.98], [0.87, 2.86, -5.98]], [[0.91, 2.86, -5.5], [0.91, 3.3, -5.62], [0.91, 3.3, -5.98], [0.91, 2.86, -5.98]]);
  });
  h.mat(MAT.PAINT, GREEN_LO).cyl(0.12, 2.12, -5.35, 0.1, 0.08, 0.18, 'x', 8).mat(MAT.LIGHT, 0xd8382c).sphere(0, 3.13, -5.75, 0.05, 0.05, 0.05, 6, 4);
  // skids and their bowed legs
  h.mirror(() => {
    h.mat(MAT.METAL, 0x3e3f38); rod(h, [1.02, 0.06, -1.15], [1.02, 0.06, 1.7], 0.05, 8); rod(h, [1.02, 0.06, 1.68], [1.02, 0.26, 2.05], 0.045, 8);
    for (const z of [-0.6, 0.95]) { h.mat(MAT.PAINT, GREEN_LO); bar(h, [0.4, 0.78, z], [0.82, 0.62, z], 0.09, 0.12); bar(h, [0.82, 0.64, z], [1.02, 0.08, z - 0.05], 0.08, 0.13); }
    // weapon beam through the cabin with the gun hung off it; the end is left clear
    h.mat(MAT.METAL, STEEL).box(1.15, 0.92, 0.18, 1.2, 0.07, 0.16); h.mat(MAT.PAINT, GREEN_LO).box(1.2, 0.82, 0.16, 0.12, 0.2, 0.3); h.mat(MAT.METAL, STEEL).box(1.68, 0.86, 0.18, 0.07, 0.06, 0.36);
    minigun(h, 1.2, 0.64, 0.25);
    h.mat(MAT.PAINT, GREEN_LO).box(1.38, 0.68, 0.0, 0.2, 0.22, 0.46, { bevel: 0.03 });                    // ammunition can
    h.mat(MAT.METAL, 0x3e3f38); bar(h, [0.72, 1.0, -0.2], [1.2, 0.9, 0.12], 0.035);
  });
  h.mat(MAT.LIGHT, 0xe23a2c).box(1.77, 0.93, 0.18, 0.04, 0.06, 0.1).mat(MAT.LIGHT, 0x35c46a).box(-1.77, 0.93, 0.18, 0.04, 0.06, 0.1);
  // chin: thermal ball, landing lamp, whip aerials
  h.mat(MAT.PAINT, GREEN_LO).cyl(0, 0.82, 1.55, 0.11, 0.13, 0.12, 'y', 10).sphere(0, 0.68, 1.58, 0.15, 0.15, 0.15, 10, 6).mat(MAT.GLASS, 0x8a5a3c).cyl(0, 0.68, 1.72, 0.08, 0.075, 0.04, 'z', 8);
  h.mat(MAT.LIGHT, 0xfff2cc).cyl(0.2, 0.86, 1.72, 0.05, 0.055, 0.06, 'z', 8); h.mat(MAT.METAL, 0x2a2b28); rod(h, [0, 2.0, -2.9], [0, 2.7, -3.3], 0.012, 4); rod(h, [0.12, 1.36, 2.2], [0.12, 1.36, 2.65], 0.013, 5);
  h.mat(MAT.METAL, STEEL).profile([[1.75, 1.98], [1.4, 2.18], [1.5, 2.48], [1.58, 2.48]], 0, 0.028);
  // age
  const S = shell(1);
  for (const s of [1, -1]) {
    h.mat(MAT.FLAT, SOOT); blot(h, r, boom, s, -2.6, 1.88, 0.42, 0.09, 0.012); h.mat(MAT.FLAT, 0x4a483a); blot(h, r, boom, s, -3.35, 1.95, 0.45, 0.06, 0.012);
    rust(h, r, S, s, -1.35, 1.35 + r() * 0.1, 0.15); rust(h, r, S, s, -1.0, 1.85, 0.11); rust(h, r, S, s, -1.62, 1.72, 0.09); rust(h, r, boom, s, -4.3, 2.0, 0.08); h.mat(MAT.FLAT, RUST_LT); blot(h, r, S, s, 0.75, 0.86, 0.25, 0.05, 0.012);
    h.push(s * 0.045, 2.4, -5.48, 0, s * PI / 2).mat(MAT.FLAT, WHITE); digits(h, '07', 0.2); h.pop();
  }
  return h;
}

function birdRotor(b: Geo): Geo {
  const g = new Geo().mat(MAT.METAL, 0x5f6058).cyl(0, 0, 0, 0.17, 0.17, 0.1, 'y', 10).cyl(0, 0.09, 0, 0.1, 0.05, 0.1, 'y', 10).cyl(0, -0.16, 0, 0.055, 0.055, 0.26, 'y', 8);
  for (let i = 0; i < 6; i++) {
    g.push(0, 0, 0, 0, (i / 6) * PI * 2 + 0.26).mat(MAT.METAL, 0x55564f).box(0, 0, 0.32, 0.11, 0.05, 0.42);
    b.push(0, 0, 0, 0, (i / 6) * PI * 2 + 0.26).mat(MAT.RUBBER, 0x33342f); loft(b, [foil(0.5, 0.06, -0.12, 0, 0.04), foil(4.05, 0.06, -0.13, -0.1, 0.03)], false, false); b.mat(MAT.RUBBER, 0xa88a3a); loft(b, [foil(4.05, 0.06, -0.13, -0.1, 0.031), foil(4.28, 0.05, -0.13, -0.108, 0.02)]); b.pop(); g.pop();
  }
  return g;
}
function birdTailRotor(): Geo {
  const g = new Geo().mat(MAT.METAL, 0x5f6058).cyl(0, 0, 0, 0.06, 0.06, 0.12, 'x', 8);
  for (let i = 0; i < 4; i++) { g.push(0, 0, 0, (i * PI) / 2 + (i % 2) * 0.35).mat(MAT.FLAT, 0x33342f).box(0, 0, 0.32, 0.025, 0.12, 0.5).mat(MAT.FLAT, 0xc9c6b4).box(0, 0, 0.63, 0.027, 0.12, 0.13).pop(); }
  return g;
}
function littlebird(r: R): Model {
  const blades = new Geo(), hub = birdRotor(blades), glass = new Geo();
  return {
    parts: [
      { name: 'hull', geo: birdHull(r, glass) }, { name: 'glass', geo: glass, parent: 'hull' },
      { name: 'rotor', geo: hub, pivot: [0, HEAD_Y, MAST_Z], parent: 'hull' }, { name: 'swash', geo: swashplate(0.18, 0.2), pivot: [0, HEAD_Y - 0.2, MAST_Z], parent: 'hull' },
      { name: 'blades', geo: blades, parent: 'rotor' },
      { name: 'tailrotor', geo: birdTailRotor(), pivot: [0.24, 2.12, -5.35], parent: 'hull' },
    ],
    muzzles: [{ part: 'hull', at: [1.2, 0.64, 1.28] }, { part: 'hull', at: [-1.2, 0.64, 1.28] }],
    exhaust: [0, 1.95, -2.4],
  };
}

// ================================================================ HUNTER-KILLER
const HULL = 0x55585a, HULL_D = 0x444749, HULL_L = 0x686b6b, EYE = 0xff2414, LAMP = 0xdfeeff;
const FAN: V = [2.95, 2.5, -0.35], GUN: V = [0, 1.46, 1.25];
/** Half width of the flank at height y, amidships, and how it leans in. */
const side = (y: number): number => 0.92 - (y - 1.8) * 0.28, LEAN = 0.273;

function killerHull(r: R): Geo {
  const g = new Geo();
  // the body: long, low and slab-sided, broad at the shoulders and drawn out to a narrow tail
  g.mat(MAT.PAINT, HULL); loft(g, [slab(-4.7, 2.16, 2.72, 0.4, 0.3, 0.12), slab(-2.9, 1.76, 2.95, 0.72, 0.5, 0.2), slab(-1.2, 1.56, 3.04, 0.92, 0.64, 0.24), slab(0.8, 1.56, 3.04, 0.92, 0.64, 0.24), slab(1.5, 1.62, 2.94, 0.78, 0.54, 0.2)]);
  // the skull: a long armoured wedge, no glass anywhere
  g.mat(MAT.PAINT, HULL_D); loft(g, [slab(1.2, 1.62, 2.86, 0.68, 0.52, 0.18), slab(2.6, 1.62, 2.7, 0.64, 0.46, 0.18), slab(3.75, 1.8, 2.46, 0.48, 0.34, 0.14)]);
  g.mat(MAT.PAINT, HULL_L); solid(g, [[-0.5, 2.42, 4.1], [0.5, 2.42, 4.1], [0.64, 2.58, 2.0], [-0.64, 2.58, 2.0]], [[-0.36, 2.58, 3.8], [0.36, 2.58, 3.8], [0.5, 2.97, 1.7], [-0.5, 2.97, 1.7]]);        // brow, running back into the shoulders
  // the eye: a deep hexagonal iris with a red lens burning at the bottom of it
  g.mat(MAT.METAL, IRON).cyl(0, 2.15, 3.8, 0.4, 0.33, 0.24, 'z', 6).mat(MAT.METAL, BLACK).cyl(0, 2.15, 3.925, 0.28, 0.28, 0.02, 'z', 6).mat(MAT.LIGHT, 0x8a0f08).cyl(0, 2.15, 3.94, 0.23, 0.23, 0.03, 'z', 12).mat(MAT.LIGHT, EYE).sphere(0, 2.15, 3.94, 0.17, 0.17, 0.11, 12, 8).mat(MAT.LIGHT, 0xffb09a).sphere(0, 2.15, 4.02, 0.065, 0.065, 0.05, 8, 5);
  g.mirror(() => {
    // cheek plates and jaw, swept back from the eye
    g.mat(MAT.PAINT, HULL); solid(g, [[0.42, 2.42, 3.95], [0.68, 2.46, 2.4], [0.7, 1.74, 2.4], [0.47, 1.88, 3.86]], [[0.32, 2.36, 4.04], [0.56, 2.38, 2.4], [0.58, 1.82, 2.4], [0.36, 1.94, 3.96]]);
    g.mat(MAT.PAINT, HULL_L); solid(g, [[0.09, 1.6, 4.0], [0.3, 1.66, 3.92], [0.54, 1.58, 2.0], [0.09, 1.52, 2.0]], [[0.09, 1.8, 3.86], [0.34, 1.84, 3.8], [0.56, 1.78, 2.0], [0.09, 1.78, 2.0]]);
    g.mat(MAT.METAL, BLACK); for (let i = 0; i < 3; i++) g.box(0.12 + i * 0.1, 1.85, 3.72, 0.05, 0.1, 0.1);                                                   // breather teeth
    g.mat(MAT.LIGHT, EYE).box(0.565, 2.3, 3.45, 0.02, 0.04, 0.3, { ry: 0.17, rz: 0.12 });                                                                     // ranging slits
    // shoulders: one thin plate faired over the root of each arm
    g.mat(MAT.PAINT, HULL_L); solid(g, [[0.4, 3.02, 1.1], [0.8, 2.78, 0.95], [0.8, 2.78, -1.7], [0.4, 3.02, -1.95]], [[0.4, 3.09, 0.8], [0.84, 2.84, 0.7], [0.84, 2.84, -1.4], [0.4, 3.09, -1.6]]);
    // arms: short thick wings, broad at the root
    g.mat(MAT.PAINT, HULL_D); solid(g, [[0.66, 2.74, 0.95], [0.66, 2.74, -1.65], [0.8, 2.28, -1.65], [0.8, 2.28, 0.95]], [[1.52, 2.6, 0.12], [1.52, 2.6, -0.82], [1.52, 2.4, -0.82], [1.52, 2.4, 0.12]]);
    g.mat(MAT.METAL, IRON).cyl(1.5, FAN[1], FAN[2], 0.2, 0.18, 0.16, 'x', 10);
    // ribs along the flank with the furnace showing between them, set into the skin
    g.push(0.655, 2.32, -2.35, 0, 0.115, 0.235).mat(MAT.LIGHT, GLOW).box(0.02, 0, 0, 0.02, 0.34, 1.1).mat(MAT.PAINT, HULL_D); for (let i = 0; i < 6; i++) g.box(0.03, 0, 0.55 - i * 0.22, 0.07, 0.44, 0.1, { rx: 0.35 }); g.pop();
    g.mat(MAT.FLAT, ORANGE); for (const z of [0.55, 0.15]) face(g, [[1.92, z], [1.92, z - 0.25], [2.16, z - 0.53], [2.16, z - 0.28]].map(([y, q]): V => [side(y) + 0.012, y, q]), [0, 2, 0]);
    // twin exhausts laid back into the spine, and swept fins at the tail
    g.mat(MAT.METAL, 0x4b4844); g.push(0.27, 2.84, -2.9, -1.2).cyl(0, 0.15, 0, 0.21, 0.17, 0.8, 'y', 8).mat(MAT.LIGHT, GLOW).cyl(0, 0.56, 0, 0.13, 0.13, 0.02, 'y', 8).pop();
    g.mat(MAT.PAINT, HULL); solid(g, [[0.36, 2.66, -3.1], [0.3, 2.6, -4.6], [0.3, 2.44, -4.6], [0.36, 2.44, -3.1]], [[1.55, 2.98, -4.55], [1.55, 2.98, -5.1], [1.55, 2.94, -5.1], [1.55, 2.94, -4.55]]); g.mat(MAT.LIGHT, LASER).box(1.555, 2.96, -4.85, 0.035, 0.05, 0.35);
    // laser cradles: short saddles that hold the guns hard against the flank
    g.mat(MAT.METAL, IRON).box(0.76, 1.66, GUN[2] - 0.1, 0.2, 0.3, 0.7, { bevel: 0.05 });
  });
  // the claws are up: shut doors lie flush in the keel, two ahead and two behind the lamps, each a shade off the paint inside a fine dark joint
  const door = (x0: number, x1: number, z0: number, z1: number, out: number): void => { const y = (z: number): number => z > -1.2 ? 1.56 : 1.56 + (-1.2 - z) * 0.2 / 1.7; g.mirror(() => face(g, [[x0, y(z0) - out, z0], [x1, y(z0) - out, z0], [x1, y(z1) - out, z1], [x0, y(z1) - out, z1]], [0, 9, 0])); };
  for (const [x0, x1, z0, z1] of [[0.12, 0.5, 0.78, 0.05], [0.12, 0.44, -1.3, -2.3]]) { g.mat(MAT.FLAT, BLACK); door(x0 - 0.02, x1 + 0.02, z0 + 0.02, z1 - 0.02, 0.006); g.mat(MAT.PAINT, HULL_D); door(x0, x1, z0, z1, 0.01); g.mat(MAT.FLAT, ORANGE); door(x1 - 0.1, x1 - 0.03, z0 - 0.05, z0 - 0.22, 0.013); }
  // searchlights underneath: four lamps sunk to their rims in one low fairing, canted forward and out
  g.mat(MAT.PAINT, HULL_D).box(0, 1.53, -0.55, 1.1, 0.12, 1.0, { bevel: 0.05 });
  for (const [x, z] of [[-0.34, -0.3], [0.34, -0.3], [-0.34, -0.78], [0.34, -0.78]]) g.push(x, 1.5, z, 1.0, x * 0.5).mat(MAT.METAL, IRON).cyl(0, 0, 0, 0.15, 0.19, 0.18, 'z', 10).mat(MAT.LIGHT, LAMP).cyl(0, 0, 0.095, 0.155, 0.155, 0.02, 'z', 10).pop();
  g.push(0, 1.6, 2.75, 0.75).mat(MAT.METAL, IRON).cyl(0, 0, 0, 0.13, 0.17, 0.2, 'z', 10).mat(MAT.LIGHT, LAMP).cyl(0, 0, 0.105, 0.14, 0.14, 0.02, 'z', 10).pop();
  // spine: low vertebrae from the brow to the tail, one raked mast, slit nozzle
  for (let i = 0; i < 8; i++) { const z = 1.05 - i * 0.62, y = z > -1.2 ? 3.04 : z > -2.9 ? 3.04 + (z + 1.2) * 0.053 : 2.95 + (z + 2.9) * 0.128; g.mat(MAT.PAINT, i % 2 ? HULL_L : TEAR); solid(g, [[-0.2, y - 0.1, z + 0.28], [0.2, y - 0.1, z + 0.28], [0.2, y - 0.13, z - 0.3], [-0.2, y - 0.13, z - 0.3]], [[-0.1, y + 0.03, z + 0.12], [0.1, y + 0.03, z + 0.12], [0.07, y + 0.08, z - 0.26], [-0.07, y + 0.08, z - 0.26]]); }
  g.mat(MAT.METAL, IRON); rod(g, [0.26, 2.95, 0.75], [0.26, 3.5, 0.3], 0.014, 5); g.mat(MAT.LIGHT, LASER).sphere(0.26, 3.51, 0.29, 0.035, 0.035, 0.035, 6, 4);
  g.mat(MAT.METAL, IRON).box(0, 2.44, -4.72, 0.68, 0.46, 0.2, { bevel: 0.07 }).mat(MAT.LIGHT, GLOW).box(0, 2.44, -4.83, 0.5, 0.26, 0.02).mat(MAT.LIGHT, CORE).box(0, 2.44, -4.84, 0.3, 0.1, 0.03); g.mat(MAT.METAL, BLACK); for (const x of [-0.15, 0, 0.15]) g.box(x, 2.44, -4.85, 0.035, 0.3, 0.04);
  // scorched and replaced plates
  for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, z = 0.5 - r() * 1.6, y = 1.95 + r() * 0.15; g.mat(MAT.PAINT, r() > 0.5 ? HULL_L : GREY_D).box(s * (side(y) - 0.008), y, z, 0.03, 0.14 + r() * 0.1, 0.25 + r() * 0.3, { rz: s * LEAN }); }
  return g;
}

/** Both lasers on one trunnion: heavy square breech, finned cooling jacket, bored-out muzzle. */
function killerGuns(): Geo {
  const g = new Geo();
  g.mirror(() => {
    g.push(0.98, 0, 0);
    g.mat(MAT.PAINT, HULL_D).box(0, 0, -0.1, 0.3, 0.34, 1.6, { bevel: 0.08 }).mat(MAT.PAINT, HULL_L).box(0, 0.03, 0.45, 0.34, 0.24, 0.3, { bevel: 0.05 });
    g.mat(MAT.LIGHT, LASER); for (let i = 0; i < 4; i++) g.box(0.152, 0.02, 0.1 - i * 0.17, 0.02, 0.13, 0.07);
    g.mat(MAT.METAL, IRON).cyl(0, 0, 1.35, 0.13, 0.1, 1.5, 'z', 10); g.mat(MAT.METAL, 0x55585a); for (let i = 0; i < 6; i++) g.cyl(0, 0, 0.82 + i * 0.17, 0.155, 0.155, 0.06, 'z', 10);
    g.mat(MAT.LIGHT, LASER).cyl(0, 0, 2.15, 0.06, 0.06, 0.6, 'z', 6); g.mat(MAT.METAL, IRON); for (let i = 0; i < 3; i++) { const a = PI / 2 + (i * PI * 2) / 3; g.box(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 2.2, 0.055, 0.055, 0.8); }
    g.mat(MAT.METAL, 0x55585a).cyl(0, 0, 2.6, 0.16, 0.14, 0.24, 'z', 10).mat(MAT.METAL, BLACK).cyl(0, 0, 2.725, 0.11, 0.11, 0.012, 'z', 10).mat(MAT.LIGHT, EYE).cyl(0, 0, 2.735, 0.075, 0.075, 0.012, 'z', 8);
    g.pop();
  });
  return g;
}

/** Left fan: twelve flat armoured sides, so it reads as a machine part and not an aeroplane's. -X is inboard. */
function killerFan(): Geo {
  const g = new Geo();
  turned(g, [[1.4, -0.4], [1.52, -0.18], [1.52, 0.12], [1.43, 0.31], [1.34, 0.3], [1.3, 0.14], [1.3, -0.28], [1.34, -0.4]], 12, (i, j) => { if (i === 1) g.mat(MAT.PAINT, j % 2 ? HULL : HULL_D); else if (i < 4) g.mat(MAT.PAINT, i === 0 ? HULL_D : HULL_L); else if (i === 6) g.mat(MAT.LIGHT, GLOW); else g.mat(MAT.METAL, BLACK); }, true);
  // clamps over the lip, one with a warning band
  for (let i = 0; i < 6; i++) g.push(0, 0, 0, 0, (i / 6) * PI * 2 + PI / 6).mat(i === 0 || i === 5 ? MAT.FLAT : MAT.PAINT, i === 0 || i === 5 ? ORANGE : GREY_L).box(0, -0.02, 1.445, 0.22, 0.62, 0.13, { bevel: 0.045 }).pop();
  // guard bars across the mouth
  g.mat(MAT.METAL, IRON); for (const x of [-0.65, 0, 0.65]) g.box(x, 0.27, 0, 0.04, 0.04, 2 * Math.sqrt(1.34 ** 2 - x * x)); g.box(0, 0.25, 0, 2.64, 0.04, 0.05);
  // core and vanes
  g.mat(MAT.METAL, IRON).cyl(0, -0.2, 0, 0.26, 0.38, 0.34, 'y', 10).mat(MAT.LIGHT, CORE).cyl(0, -0.4, 0, 0.17, 0.22, 0.08, 'y', 10); for (let i = 0; i < 4; i++) g.push(0, 0, 0, 0, PI / 4 + (i * PI) / 2).mat(MAT.PAINT, HULL_D).box(0, -0.24, 0.82, 0.09, 0.18, 1.04).pop();
  g.mat(MAT.PAINT, HULL_D).box(-1.5, -0.02, 0, 0.16, 0.36, 1.0, { bevel: 0.07 }).box(1.5, -0.03, 0, 0.1, 0.34, 1.2, { bevel: 0.045 }).mat(MAT.LIGHT, LASER).box(1.555, 0.0, 0, 0.02, 0.06, 0.5);
  return g;
}
function killerBlades(b: Geo): Geo {
  const g = new Geo().mat(MAT.METAL, IRON).cyl(0, 0, 0, 0.36, 0.34, 0.12, 'y', 8).cyl(0, 0.1, 0, 0.3, 0.12, 0.08, 'y', 8);
  const s = (x: number, c: number, p: number): V[] => { const C = Math.cos(p) * c, S = Math.sin(p) * c; return [[x, S, C], [x, 0.03, 0], [x, -S, -C], [x, -0.03, 0]]; };
  for (let i = 0; i < 6; i++) { b.push(0, 0, 0, 0, (i / 6) * PI * 2).mat(MAT.RUBBER, 0x242628); solid(b, s(0.28, 0.2, 0.6), s(1.0, 0.27, 0.35)); b.mat(MAT.RUBBER, 0x5a5d5e); solid(b, s(1.0, 0.27, 0.35), s(1.25, 0.25, 0.28)); b.pop(); }
  return g;
}
function killer(r: R): Model {
  const fan = killerFan(), van = new Geo(), rot = killerBlades(van);
  return {
    parts: [
      { name: 'hull', geo: killerHull(r) },
      { name: 'gun', geo: killerGuns(), pivot: GUN, parent: 'hull' },
      { name: 'fanL', geo: fan, pivot: FAN, parent: 'hull' },
      { name: 'fanR', geo: flip(fan), pivot: [-FAN[0], FAN[1], FAN[2]], parent: 'hull' },
      { name: 'rotL', geo: rot, pivot: [0, 0.06, 0], parent: 'fanL' },
      { name: 'rotR', geo: flip(rot), pivot: [0, 0.06, 0], parent: 'fanR' },
      { name: 'vanL', geo: van, parent: 'rotL' }, { name: 'vanR', geo: flip(van), parent: 'rotR' },
    ],
    muzzles: [{ part: 'gun', at: [0.98, 0, 2.78] }, { part: 'gun', at: [-0.98, 0, 2.78] }],
    exhaust: [0, 3.1, -3.5],
  };
}

export const models: Record<string, (r: () => number) => Model> = { littlebird, littlebird_e: killer };
