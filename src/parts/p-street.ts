// Street and paddock furniture: everything a council, a power company or a cocky leaves standing beside the road.
// Props are drawn as civilian objects, so plain colours use FLAT and METAL rather than camouflaged PAINT.
import { Geo, MAT, type Model } from '../render/kit';
import { text } from './d-bigeast';
export const budget = 700;

type V = [number, number, number];
type R = () => number;
const one = (geo: Geo): Model => ({ parts: [{ name: 'hull', geo }] });
const pick = <T,>(r: R, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
/** Multiply a colour's brightness. */
const shade = (hex: number, k: number) => [16, 8, 0].reduce((o, s) => o | (Math.max(0, Math.min(255, Math.round(((hex >> s) & 255) * k))) << s), 0);

const GALV = 0x9aa0a0, STEEL = 0x5b5f60, TIMBER = 0x7b6a55, CONCRETE = 0xa09c92, WHITE = 0xe9e8e1, BLACK = 0x191a1b;

/** Round bar between two points. */
function rod(g: Geo, a: V, b: V, r: number, seg = 4, caps = false, r1 = r) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(y / l), Math.atan2(x, z)).cyl(0, 0, 0, r, r1, l, 'z', seg, caps).pop();
}
/** Bent bar through a list of points. */
const pipe = (g: Geo, p: V[], r: number, seg = 5) => { for (let i = 1; i < p.length; i++) rod(g, p[i - 1], p[i], r, seg); };
/** Flat ring facing +Z, squashed by sx, from angle a0 to a1 (0 = right, anticlockwise). */
function ring(g: Geo, x: number, y: number, z: number, r0: number, r1: number, seg: number, sx = 1, a0 = 0, a1 = Math.PI * 2) {
  const P = (i: number, r: number, w = r): V => { const a = a0 + ((a1 - a0) * i) / seg; return [x + Math.cos(a) * (r - (r - w)) * sx, y + Math.sin(a) * r, z]; };
  for (let i = 0; i < seg; i++) if (r0 > 0) g.quad(P(i, r0), P(i, r1), P(i + 1, r1), P(i + 1, r0)); else g.tri([x, y, z], P(i, r1), P(i + 1, r1));
}
/** Outline [x, y] extruded t metres either side of z. */
const plate = (g: Geo, pts: [number, number][], z: number, t: number) => g.push(0, 0, z, 0, -Math.PI / 2).profile(pts.map(([x, y]) => [-x, y] as [number, number]), 0, t).pop();

// ---------------------------------------------------------------- power pole
const ARM = 9.35, PINS = [-1.12, -0.5, 0.5, 1.12];
/** Where conductors sit on a pole, for anything that wants to string wire between them. */
export const poleWires: V[] = PINS.map(x => [x, ARM + 0.36, 0.13]);

function pole(r: R): Model {
  const g = new Geo(), tone = 0.92 + r() * 0.16, tx = r() < 0.3;
  g.mat(MAT.FLAT, shade(0x5f5244, tone)).cyl(0, 0.75, 0, 0.192, 0.18, 2.3, 'y', 9, false);         // damp, treated butt
  g.mat(MAT.FLAT, shade(TIMBER, tone)).cyl(0, 5.95, 0, 0.18, 0.13, 8.1, 'y', 9, false);
  g.mat(MAT.METAL, GALV).cyl(0, 10.03, 0, 0.145, 0.05, 0.08, 'y', 9);                                // tin cap keeps the rot out
  g.mat(MAT.METAL, GALV).cyl(0, 0.5, 0, 0.215, 0.21, 0.14, 'y', 9);                               // ground-line reinforcing band
  g.mat(MAT.FLAT, 0xd9c23a).box(0, 1.95, 0.175, 0.13, 0.2, 0.02);                                // asset tag
  g.mat(MAT.FLAT, 0xe4dfcf).box(0.01, 1.5, 0.186, 0.21, 0.29, 0.008, { rz: 0.05 }).color(0x4a4c50).box(0.01, 1.55, 0.192, 0.12, 0.11, 0.006, { rz: 0.05 }).box(0.0, 1.42, 0.192, 0.15, 0.02, 0.006); g.color(0xcfc4a2).box(-0.02, 1.13, 0.188, 0.16, 0.1, 0.006, { rz: -0.2 });      // garage sale notice, and the corner of an older one
  g.mat(MAT.METAL, 0x4a4d4e).box(0.185, 1.35, 0, 0.05, 2.7, 0.06);                                  // earth cable guard
  g.mat(MAT.FLAT, shade(0x85735c, tone)).box(0, ARM, 0.17, 2.6, 0.15, 0.11);                         // crossarm
  g.mat(MAT.METAL, GALV);
  g.mirror(() => rod(g, [0.62, ARM - 0.03, 0.2], [0.04, ARM - 0.68, 0.17], 0.024));
  for (const x of PINS) {
    g.mat(MAT.METAL, STEEL).cyl(x, ARM + 0.12, 0.17, 0.018, 0.018, 0.14, 'y', 4, false);
    g.mat(MAT.FLAT, 0x9a5a35).cyl(x, ARM + 0.22, 0.17, 0.085, 0.06, 0.1, 'y', 6).cyl(x, ARM + 0.32, 0.17, 0.07, 0.035, 0.1, 'y', 6);   // brown porcelain
  }
  if (tx) {
    g.mat(MAT.METAL, STEEL).box(0, 6.62, 0.3, 0.5, 0.1, 0.5).box(0, 7.52, 0.22, 0.4, 0.09, 0.3);
    g.mat(MAT.FLAT, 0x7d8783).box(0, 7.1, 0.62, 0.92, 0.96, 0.56, { bevel: 0.05 }).box(0, 7.61, 0.62, 0.98, 0.06, 0.62);
    g.mat(MAT.FLAT, 0x6b7572); for (const s of [-1, 1]) for (const z of [0.44, 0.62, 0.8]) g.box(s * 0.53, 7.06, z, 0.16, 0.7, 0.04);  // cooling fins
    g.mat(MAT.FLAT, 0x9a5a35); for (const x of [-0.3, 0, 0.3]) g.cyl(x, 7.75, 0.62, 0.07, 0.04, 0.24, 'y', 5);
    g.mat(MAT.FLAT, BLACK); for (const [i, x] of [-0.3, 0, 0.3].entries()) rod(g, [x, 7.85, 0.62], [[-1.12, -0.5, 1.12][i], ARM + 0.3, 0.2], 0.014, 3);
    g.mat(MAT.FLAT, 0xe0b51f).box(0, 7.08, 0.905, 0.2, 0.2, 0.01);
  } else {
    // house service: a bracket, a fuse box and a cable tail
    g.mat(MAT.METAL, STEEL).box(0, 8.1, 0.18, 0.5, 0.07, 0.07);
    g.mat(MAT.FLAT, 0x3b3d3e).box(0.17, 7.84, 0.2, 0.13, 0.26, 0.12).box(-0.17, 7.84, 0.2, 0.13, 0.26, 0.12);
    g.mat(MAT.FLAT, BLACK); pipe(g, [[0.17, 7.96, 0.22], [0.36, 8.4, 0.24], [0.5, ARM + 0.28, 0.19]], 0.014, 3); pipe(g, [[-0.17, 7.96, 0.22], [-0.36, 8.4, 0.24], [-0.5, ARM + 0.28, 0.19]], 0.014, 3);
  }
  return one(g);
}

// ---------------------------------------------------------------- street light
function light(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, CONCRETE).cyl(0, -0.1, 0, 0.34, 0.31, 0.4, 'y', 8);
  g.mat(MAT.METAL, GALV).box(0, 0.12, 0, 0.36, 0.05, 0.36);
  for (const x of [-0.13, 0.13]) for (const z of [-0.13, 0.13]) g.box(x, 0.17, z, 0.045, 0.06, 0.045);
  g.cyl(0, 0.75, 0, 0.115, 0.108, 1.25, 'y', 10, false).cyl(0, 4.44, 0, 0.09, 0.055, 6.13, 'y', 10, false).cyl(0, 1.4, 0, 0.108, 0.09, 0.05, 'y', 10, false);
  g.mat(MAT.FLAT, 0x82888a).box(0, 0.8, 0.108, 0.12, 0.42, 0.03);                                 // access door
  g.mat(MAT.FLAT, 0xd9c23a).box(0, 1.75, 0.092, 0.08, 0.12, 0.012);
  g.mat(MAT.FLAT, 0xc8543a).box(0.03, 1.38, 0.106, 0.1, 0.07, 0.006, { rz: 0.2 }).color(0x3f7f95).box(-0.03, 1.24, 0.107, 0.08, 0.08, 0.006, { rz: -0.3 });    // band stickers
  g.mat(MAT.METAL, GALV).box(0, 5.6, 0.36, 0.035, 0.035, 0.7).box(0, 4.45, 0.36, 0.035, 0.035, 0.7);
  for (const s of [0, Math.PI]) { g.push(0, 5.02, 0.38, 0, Math.PI / 2 + s).mat(MAT.FLAT, 0x9a4a34).quad([-0.29, -0.55, 0.004], [0.29, -0.55, 0.004], [0.29, 0.56, 0.004], [-0.29, 0.56, 0.004]).color(0xd9b45a).quad([-0.29, -0.55, 0.007], [0.29, -0.55, 0.007], [0.29, -0.3, 0.007], [-0.29, -0.3, 0.007]); text(g, 'TARRIN', 0, 0.3, 0.008, 0.021, 0xeadfc4); text(g, 'SHOW', 0, 0.1, 0.008, 0.028, 0xeadfc4); g.pop(); }    // council banner, faded
  g.mat(MAT.METAL, GALV); pipe(g, [[0, 7.4, 0], [0.1, 7.82, 0], [0.42, 8.08, 0], [0.95, 8.18, 0], [1.62, 8.22, 0]], 0.042, 7);
  g.mat(MAT.FLAT, 0x73797b).box(1.95, 8.23, 0, 0.78, 0.12, 0.32, { bevel: 0.03, taper: [0.86, 0.7] });   // LED head
  g.mat(MAT.LIGHT, 0xffd9a0).box(1.98, 8.14, 0, 0.54, 0.08, 0.23, { taper: [1.12, 1.15] });
  g.mat(MAT.FLAT, 0x2b2e30).cyl(1.86, 8.32, 0, 0.045, 0.04, 0.08, 'y', 6);                        // photocell
  return one(g);
}

// ---------------------------------------------------------------- AFL goals
function goal(): Model {
  const g = new Geo();
  for (const s of [-1, 1]) {
    for (const [x, h, r0] of [[3.2, 12, 0.11], [9.6, 8, 0.095]] as const) {
      g.mat(MAT.FLAT, 0x8f8b80).cyl(s * x, 0.02, 0, r0 + 0.17, r0 + 0.15, 0.06, 'y', 8);
      g.mat(MAT.FLAT, 0xf1f1ec).cyl(s * x, h / 2, 0, r0, r0 * 0.72, h, 'y', 11);
      g.mat(MAT.FLAT, 0xe6e6e0).cyl(s * x, 1.2, 0, r0 + 0.14, r0 + 0.14, 2.3, 'y', 11);           // pads, white like the posts
      g.mat(MAT.FLAT, 0xb9bab6); for (const y of [0.55, 1.85]) g.cyl(s * x, y, 0, r0 + 0.148, r0 + 0.148, 0.05, 'y', 11, false);
    }
  }
  return one(g);
}

// ---------------------------------------------------------------- wheelie bins
function wheelie(g: Geo, body: number, lid: number, ajar: number) {
  g.mat(MAT.FLAT, body).box(0, 0.54, 0, 0.47, 0.92, 0.54, { taper: [1.2, 1.24], bevel: 0.03 });
  g.box(0, 0.98, 0.01, 0.6, 0.06, 0.71).box(0, 0.93, -0.38, 0.46, 0.04, 0.05).box(0, 0.11, 0.2, 0.42, 0.06, 0.16);
  g.color(shade(body, 0.75)).box(0, 0.62, 0.325, 0.3, 0.2, 0.012, { rx: 0.07 });                              // council crest panel
  g.color(0xd8d8d0).box(0, 0.62, 0.333, 0.17, 0.09, 0.008, { rx: 0.07 });
  g.mat(MAT.FLAT, lid).push(0, 1.01, -0.36, -ajar).box(0, 0.045, 0.38, 0.62, 0.07, 0.78, { taper: [0.9, 0.84], bevel: 0.02 }).box(0, 0.03, 0.78, 0.34, 0.035, 0.06).pop();
  g.mat(MAT.RUBBER, 0x1a1a1c); for (const x of [-0.27, 0.27]) g.cyl(x, 0.1, -0.29, 0.1, 0.1, 0.05, 'x', 10);
  g.mat(MAT.METAL, STEEL).cyl(0, 0.1, -0.29, 0.015, 0.015, 0.5, 'x', 4, false);
}
function bin(r: R): Model {
  const g = new Geo(), body = 0x2f4636;
  g.push(-0.4, 0, 0, 0, (r() - 0.5) * 0.16); wheelie(g, body, 0xb3271f, 0); g.pop();                   // red: landfill
  g.push(0.42, 0, 0.05, 0, 0.12 + r() * 0.16); wheelie(g, body, 0xf0bd16, 0.17); g.pop();                // yellow: recycling, overfull as usual
  text(g.push(-0.4, 0, 0, 0, 0), '14', 0, 0.8, 0.345, 0.03, 0xe6e4da); g.pop();                         // house number in white paint
  g.mat(MAT.FLAT, 0xa98558).push(0.42, 0, 0.05, 0, 0.2).box(0.05, 1.03, 0.2, 0.36, 0.1, 0.22, { rz: 0.12 }).pop();
  return one(g);
}

// ---------------------------------------------------------------- road signs
const ROO: [number, number][] = [[0.35, 0.22], [0.29, 0.29], [0.25, 0.31], [0.21, 0.42], [0.17, 0.3], [0.09, 0.19], [-0.05, 0.15], [-0.17, 0.05], [-0.24, -0.06], [-0.36, -0.1], [-0.47, -0.04], [-0.38, -0.17], [-0.21, -0.17], [-0.17, -0.22], [-0.27, -0.35], [-0.04, -0.33], [-0.03, -0.29], [-0.14, -0.28], [-0.06, -0.2], [0.02, -0.11], [0.07, -0.03], [0.13, -0.12], [0.2, -0.11], [0.16, -0.02], [0.19, 0.09], [0.23, 0.17], [0.32, 0.17]];
function sign(r: R): Model {
  const g = new Geo(), v = r(), top = v < 0.6 ? 2.95 : 2.85;
  g.mat(MAT.METAL, GALV).cyl(0, top / 2 - 0.1, 0, 0.032, 0.032, top + 0.2, 'y', 8);
  g.mat(MAT.FLAT, CONCRETE).cyl(0, 0.015, 0, 0.17, 0.14, 0.05, 'y', 8);
  const clamps = (ys: number[]) => { g.mat(MAT.METAL, STEEL); for (const y of ys) g.box(0, y, 0.015, 0.16, 0.045, 0.085); };
  if (v < 0.6) {                                                                                   // 50 zone
    clamps([2.3, 2.75]); g.mat(MAT.METAL, 0x9b9f9f).box(0, 2.52, 0.063, 0.62, 0.8, 0.012); g.mat(MAT.FLAT, WHITE).box(0, 2.52, 0.072, 0.6, 0.78, 0.01);
    g.mat(MAT.FLAT, 0xc21f1f); ring(g, 0, 2.58, 0.081, 0.2, 0.262, 24);
    g.mat(MAT.FLAT, BLACK); ring(g, 0.078, 2.58, 0.081, 0.062, 0.105, 14, 0.62);
    g.push(-0.075, 2.58, 0.081); g.quad([-0.052, 0.068, 0], [0.05, 0.068, 0], [0.05, 0.105, 0], [-0.052, 0.105, 0]).quad([-0.052, -0.005, 0], [-0.02, -0.005, 0], [-0.02, 0.07, 0], [-0.052, 0.07, 0]);
    ring(g, -0.012, -0.036, 0, 0.034, 0.07, 10, 0.95, -2.5, 2.2); g.pop();
    g.quad([-0.2, 2.2, 0.081], [0.2, 2.2, 0.081], [0.2, 2.225, 0.081], [-0.2, 2.225, 0.081]);
  } else if (v < 0.8) {                                                                            // give way
    clamps([2.35, 2.7]); const tri = (k: number): [number, number][] => [[-0.46 * k, 2.52 + 0.27 * k], [0.46 * k, 2.52 + 0.27 * k], [0, 2.52 - 0.53 * k]];
    g.mat(MAT.METAL, 0x9b9f9f); plate(g, tri(1), 0.062, 0.012); g.mat(MAT.FLAT, 0xc21f1f); plate(g, tri(0.98), 0.071, 0.01); g.mat(MAT.FLAT, WHITE); plate(g, tri(0.7), 0.078, 0.008);
  } else {                                                                                         // wildlife next 5 km
    clamps([2.3, 2.75]); const q = Math.PI / 4;
    g.push(0, 2.52, 0, 0, 0, q).mat(MAT.METAL, 0x9b9f9f).box(0, 0, 0.062, 0.76, 0.76, 0.012).mat(MAT.FLAT, BLACK).box(0, 0, 0.071, 0.74, 0.74, 0.01).mat(MAT.FLAT, 0xf0b41a).box(0, 0, 0.077, 0.69, 0.69, 0.01).pop();
    g.mat(MAT.FLAT, BLACK); plate(g, ROO.map(([x, y]) => [x * 0.74, 2.515 + y * 0.74] as [number, number]), 0.084, 0.008);
    g.mat(MAT.FLAT, 0xf0b41a).box(0, 1.86, 0.07, 0.52, 0.2, 0.012); g.mat(MAT.FLAT, BLACK).box(-0.05, 1.86, 0.077, 0.3, 0.05, 0.008).box(0.17, 1.86, 0.077, 0.06, 0.09, 0.008);
  }
  return one(g);
}

// ---------------------------------------------------------------- round bale, lying with its axis along X
function bale(r: R): Model {
  const g = new Geo(), N = 19, RR = 0.78, W = 0.62, bump = Array.from({ length: N }, () => 0.985 + r() * 0.035);
  const straw = 0xc2a45c;
  const rad = (i: number, k: number) => RR * k * bump[i % N];
  const P = (x: number, i: number, k: number): V => { const a = (i / N) * Math.PI * 2, q = rad(i, k); return [x, Math.max(0, Math.cos(a) * q * 0.965 + RR * 0.93), Math.sin(a) * q * 1.02]; };
  // barrel: rounded shoulders, net wrap with darker bands where it bites in
  const prof: [number, number, number][] = [[-W, 0.93, 0.88], [-W + 0.09, 1, 1.02], [-0.22, 0.985, 0.96], [0.22, 0.985, 1.02], [W - 0.09, 1, 0.88], [W, 0.93, 1]];
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < N; i++) {
    const [x0, k0, t] = prof[j], [x1, k1] = prof[j + 1]; g.mat(MAT.FABRIC, shade(straw, t * (0.97 + ((i * 7) % 5) * 0.013)));
    const n = (q: number): V => { const a = (q / N) * Math.PI * 2; return [-(k1 - k0) * RR / (x1 - x0), Math.cos(a), Math.sin(a)]; };
    const a = P(x0, i, k0), b = P(x0, i + 1, k0), c = P(x1, i + 1, k1), d = P(x1, i, k1), na = n(i), nb = n(i + 1);
    g.tri(a, b, c, na, nb, nb).tri(a, c, d, na, nb, na);
  }
  // ends: the wound spiral, a real one, so it reads from the air
  const pitch = 0.31;
  for (const s of [-1, 1]) for (let k = -1; k < 3; k++) for (const [u, v, t] of [[0, 0.68, 1.1], [0.68, 1, 0.66]]) for (let i = 0; i < N; i++) {
    const at = (j: number, e: number) => Math.max(0, Math.min(0.93, (k + e + j / N) * pitch)), i0 = at(i, u), i1 = at(i, v), j0 = at(i + 1, u), j1 = at(i + 1, v); if (i1 <= 0 && j1 <= 0) continue; if (i0 >= 0.93 && j0 >= 0.93) continue;
    const a = P(s * W, i, i0), b = P(s * W, i, i1), c = P(s * W, i + 1, j1), d = P(s * W, i + 1, j0);
    g.mat(MAT.FABRIC, shade(straw, t)); if (s > 0) g.quad(a, b, c, d); else g.quad(a, d, c, b);
  }
  return one(g);
}

// ---------------------------------------------------------------- fuel bowser, a face on each side
function pump(): Model {
  const g = new Geo(), band = 0x1f6f78;
  g.mat(MAT.FLAT, CONCRETE).box(0, 0.07, 0, 1.7, 0.16, 1.05, { bevel: 0.03 });
  g.mat(MAT.FLAT, 0x33373a).box(0, 0.24, 0, 0.98, 0.2, 0.54);
  g.mat(MAT.FLAT, 0xdfe0db).box(0, 0.83, 0, 1.02, 0.98, 0.58).box(-0.42, 1.62, 0, 0.18, 0.62, 0.5).box(0.42, 1.62, 0, 0.18, 0.62, 0.5);
  g.mat(MAT.FLAT, 0x2b2f32).box(0, 1.62, 0, 0.68, 0.62, 0.5);
  g.mat(MAT.FLAT, band).box(0, 2.04, 0, 1.12, 0.24, 0.6, { bevel: 0.03 }).box(0, 0.43, 0, 1.035, 0.12, 0.595);
  for (const f of [0, Math.PI]) {
    g.push(0, 0, 0, 0, f);
    g.mat(MAT.LIGHT, 0xcfe8c8).box(0, 1.76, 0.255, 0.5, 0.13, 0.02).box(0, 1.58, 0.255, 0.5, 0.1, 0.02);                // price and litres
    g.mat(MAT.FLAT, WHITE).box(0, 2.04, 0.303, 0.62, 0.09, 0.01);
    g.mat(MAT.FLAT, 0x2b2f32).box(0, 0.98, 0.295, 0.86, 0.5, 0.012);
    for (const [i, c] of [0x2c8a3f, 0xd8a51c, 0x1b1c1e].entries()) {                                                             // 91, 98, diesel
      const x = (i - 1) * 0.27; g.mat(MAT.FLAT, c).box(x, 1.13, 0.31, 0.2, 0.1, 0.02);
      g.mat(MAT.FLAT, shade(c, 0.8)).box(x, 0.94, 0.345, 0.05, 0.22, 0.07).box(x, 1.02, 0.39, 0.05, 0.06, 0.14, { rx: 0.5 });
    }
    g.mat(MAT.RUBBER, 0x17181a);
    for (const [x, o] of [[-0.27, -0.62], [0.27, 0.62]]) pipe(g, [[x, 0.86, 0.35], [x * 1.25, 0.38, 0.42], [o * 0.93, 0.3, 0.4], [o, 0.75, 0.3], [o * 0.97, 1.7, 0.12], [o * 0.82, 1.93, 0.05]], 0.021, 4);
    g.pop();
  }
  g.mat(MAT.FLAT, 0xb5281f).box(-0.72, 0.42, 0, 0.16, 0.54, 0.2);                                            // extinguisher box
  g.mat(MAT.FLAT, 0xe3b81c).cyl(0.76, 0.6, 0, 0.055, 0.055, 0.95, 'y', 7);                                                  // bollard
  return one(g);
}

// ---------------------------------------------------------------- fences. Panels butt together, so both ends carry a post on the joint.
function colorbond(r: R): Model {
  const g = new Geo(), c = pick(r, [0xb9ab8c, 0x8d8b7c, 0x6f7b6c, 0xa89a82]), H = 1.72, n = 8, w = 2.42, p = w / n;
  // trapezoidal sheet: flat, up, flat, down
  const q: [number, number, number][] = [[0, -0.018, 0.9], [0.44, -0.018, 0.78], [0.54, 0.018, 1], [0.9, 0.018, 0.78], [1, -0.018, 0.9]];
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
    const x0 = -w / 2 + (i + q[j][0]) * p, x1 = -w / 2 + (i + q[j + 1][0]) * p, a = q[j][1], b = q[j + 1][1];
    g.mat(MAT.FLAT, shade(c, q[j][2])).quad([x0, 0.06, a], [x1, 0.06, b], [x1, H, b], [x0, H, a]);
    g.color(shade(c, q[j][2] * 1.02)).quad([x1, 0.06, b - 0.004], [x0, 0.06, a - 0.004], [x0, H, a - 0.004], [x1, H, b - 0.004]);
  }
  g.mat(MAT.FLAT, shade(c, 0.82)).box(0, H + 0.035, 0, 2.42, 0.08, 0.062).box(0, 0.075, 0, 2.42, 0.09, 0.062);
  g.mat(MAT.FLAT, shade(c, 0.74)); for (const x of [-1.2, 1.2]) g.box(x, 0.75, 0, 0.085, 2.1, 0.07).box(x, 1.81, 0, 0.1, 0.025, 0.085);
  g.mat(MAT.FLAT, 0x8a7a5e).box(0, -0.12, 0, 2.42, 0.34, 0.045);                                                             // timber plinth board
  return one(g);
}

function wire(r: R): Model {
  const g = new Geo();
  for (const x of [-2, 2]) {
    g.mat(MAT.FLAT, 0x857a69).cyl(x, 0.52, 0, 0.087, 0.072, 1.64, 'y', 7).mat(MAT.FLAT, 0xa2967f).cyl(x, 1.345, 0, 0.074, 0.05, 0.03, 'y', 7);
  }
  for (const x of [-0.67, 0.67]) {                                                                                       // star pickets
    const l = (r() - 0.5) * 0.05; g.push(x, 0, 0, l, 0, l);
    g.mat(MAT.METAL, 0x4b4038).box(0, 0.47, 0, 0.055, 1.5, 0.014).box(0, 0.47, 0.018, 0.014, 1.5, 0.036); g.mat(MAT.FLAT, 0xd8d6cc).box(0, 1.19, 0.004, 0.062, 0.09, 0.05); g.pop();
  }
  g.mat(MAT.METAL, 0x8d9190); for (const y of [0.28, 0.55, 0.82, 1.06]) { rod(g, [-2.03, y, 0.075], [0, y - 0.012, 0.04], 0.008, 3); rod(g, [0, y - 0.012, 0.04], [2.03, y, 0.075], 0.008, 3); }
  g.mat(MAT.METAL, 0x7c6a5a); rod(g, [-2.03, 1.25, 0.07], [2.03, 1.25, 0.07], 0.009, 3);                                     // barbed top strand
  for (let i = 0; i < 13; i++) { const x = -1.86 + i * 0.31; g.box(x, 1.25, 0.07, 0.012, 0.075, 0.012, { rz: 0.7, rx: i % 2 ? 0.6 : -0.6 }); }
  return one(g);
}

function picket(r: R): Model {
  const g = new Geo(), n = 19, p = 2.4 / n;
  g.mat(MAT.FLAT, 0xc9c7bd).box(0, 0.32, -0.03, 2.42, 0.085, 0.045).box(0, 0.82, -0.03, 2.42, 0.085, 0.045);
  g.mat(MAT.FLAT, 0xdedcd2); for (const x of [-1.2, 1.2]) g.box(x, 0.42, -0.045, 0.1, 1.42, 0.1).box(x, 1.16, -0.045, 0.13, 0.08, 0.13, { taper: [0.15, 0.15] });
  for (let i = 0; i < n; i++) {
    const x = -1.2 + (i + 0.5) * p, y = 1.0 + (r() - 0.5) * 0.012, h = 0.037;
    g.mat(MAT.FLAT, shade(0xe8e6dc, 0.93 + r() * 0.09)); plate(g, [[x - h, 0.06], [x + h, 0.06], [x + h, y], [x, y + 0.075], [x - h, y]], 0.005, 0.022);
  }
  return one(g);
}

// ---------------------------------------------------------------- letterbox, slot to the street (+Z)
function letterbox(r: R): Model {
  const g = new Geo(), c = pick(r, [0x3f5b4a, 0x5b3a34, 0x44566b]);
  g.mat(MAT.FLAT, CONCRETE).box(0, 0.01, 0, 0.3, 0.06, 0.3);
  g.mat(MAT.FLAT, 0x8a7a62).box(0, 0.47, 0, 0.1, 0.94, 0.1); g.box(0, 0.93, 0, 0.3, 0.04, 0.36);
  g.mat(MAT.FLAT, c).profile([[0.23, 0.95], [0.23, 1.2], [-0.23, 1.2], [-0.23, 0.95]], 0, 0.32);
  g.push(0, 0, 0, 0, Math.PI / 2).profile([[-0.16, 1.2], [0.16, 1.2], [0, 1.33]], 0, 0.46).pop();                             // gable
  g.mat(MAT.METAL, 0xb5b8b5); g.mirror(() => { g.box(0.096, 1.278, 0, 0.26, 0.016, 0.54, { rz: -0.682 }); });
  g.mat(MAT.FLAT, BLACK).box(0, 1.14, 0.232, 0.23, 0.035, 0.008); g.mat(MAT.METAL, 0xc8cac6).box(0, 1.17, 0.242, 0.26, 0.014, 0.03);
  g.mat(MAT.FLAT, 0xe8d44a).box(0.09, 1.0, 0.233, 0.09, 0.05, 0.006);                                                       // no junk mail
  g.mat(MAT.FLAT, WHITE).box(-0.05, 1.03, 0.233, 0.12, 0.09, 0.006);
  g.mat(MAT.FLAT, 0xf2f0e6).box(-0.02, 1.145, 0.27, 0.16, 0.012, 0.11, { rx: 0.25 });                                                // the rates notice
  g.mat(MAT.METAL, 0x8f9492).cyl(0, 0.85, 0, 0.066, 0.066, 0.42, 'z', 10); g.mat(MAT.FLAT, BLACK); ring(g, 0, 0.85, 0.213, 0, 0.056, 10); g.mat(MAT.FLAT, 0xdedbd0).cyl(0, 0.845, 0.2, 0.036, 0.036, 0.12, 'z', 7);
  g.mat(MAT.FLAT, 0x6e7f45); for (let i = 0; i < 5; i++) { const a = i * 1.26 + r(); g.box(Math.cos(a) * 0.13, 0.09, Math.sin(a) * 0.13, 0.05, 0.2 + r() * 0.12, 0.03, { ry: -a, rz: -0.35, taper: [0.1, 0.4] }); }   // the bit the mower misses
  return one(g);
}

// ---------------------------------------------------------------- rotary clothesline with the washing still on it
function clothesline(r: R): Model {
  const g = new Geo(), hub = 1.74, tip = 2.05, L = 2.15, yAt = (d: number) => hub + ((tip - hub) * d) / L;
  g.mat(MAT.FLAT, CONCRETE).cyl(0, 0.01, 0, 0.22, 0.19, 0.06, 'y', 8);
  g.mat(MAT.METAL, GALV).cyl(0, 0.72, 0, 0.038, 0.038, 1.42, 'y', 7, false).cyl(0, 1.7, 0, 0.026, 0.026, 0.95, 'y', 6).cyl(0, 1.43, 0, 0.065, 0.065, 0.14, 'y', 7).cyl(0, hub, 0, 0.07, 0.06, 0.12, 'y', 7);
  pipe(g, [[0, 1.43, 0.05], [0, 1.43, 0.17], [0, 1.2, 0.19], [0, 1.2, 0.3]], 0.013, 4);                                     // winding handle
  const D: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  g.push(0, 0, 0, 0, Math.PI / 4 + (r() - 0.5) * 0.3);
  for (const [x, z] of D) { rod(g, [0, hub, 0], [x * L, tip, z * L], 0.017, 5); rod(g, [0, 2.15, 0], [x * L * 0.62, yAt(L * 0.62), z * L * 0.62], 0.008, 3); }
  g.mat(MAT.METAL, 0xb9bfbf); for (const d of [0.85, 1.25, 1.65, 2.1]) D.forEach(([x, z], i) => { const [u, w] = D[(i + 1) % 4]; rod(g, [x * d, yAt(d) + 0.02, z * d], [u * d, yAt(d) + 0.02, w * d], 0.007, 3); });
  // washing: [side, line radius, position along the line, width, drop, colour]
  const cloth: [number, number, number, number, number, number][] = [[0, 2.1, 0.32, 0.72, 1.15, 0x3f7f95], [0, 2.1, 0.68, 0.72, 1.12, 0xe4e0d2], [1, 2.1, 0.5, 1.5, 0.95, 0xd8cfc0], [2, 1.65, 0.7, 0.62, 1.05, 0xb8503c]];
  for (const [s, d, t, w, h, c] of cloth) {
    const a = D[s], b = D[(s + 1) % 4], y = yAt(d) + 0.03, x = (a[0] + (b[0] - a[0]) * t) * d, z = (a[1] + (b[1] - a[1]) * t) * d;
    g.push(x, y, z, 0.05 + r() * 0.07, Math.atan2(-(b[1] - a[1]), b[0] - a[0])).mat(MAT.FABRIC, c).box(0, -h / 2, 0, w, h, 0.022);
    g.color(shade(c, 0.72)).box(0, -h + 0.14, 0, w + 0.004, 0.09, 0.03).pop();
  }
  // a work shirt, hung by the tail like it should be
  { const d = 1.65, a = D[3], b = D[0], y = yAt(d) + 0.03;
    g.push(((a[0] + b[0]) / 2) * d, y, ((a[1] + b[1]) / 2) * d, 0.08, Math.atan2(-(b[1] - a[1]), b[0] - a[0])).mat(MAT.FABRIC, 0x25344f).box(0, -0.17, 0, 0.6, 0.36, 0.03);
    g.color(0xe8762a).box(0, -0.53, 0, 0.6, 0.38, 0.03); g.mirror(() => { g.box(0.36, -0.79, 0, 0.17, 0.5, 0.03, { rz: 0.22 }); }); g.color(0xe4e7de).box(0, -0.42, 0, 0.605, 0.05, 0.036).pop(); }
  g.pop();
  return one(g);
}

export const models: Record<string, (r: R) => Model> = { pole, light, goal, bin, sign, bale, pump, fence_colorbond: colorbond, fence_wire: wire, fence_picket: picket, letterbox, clothesline };
