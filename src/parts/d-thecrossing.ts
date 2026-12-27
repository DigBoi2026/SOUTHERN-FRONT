// The Crossing, second dressing. A river people live on: the old punt at its ramp, a paddle steamer tied up below the
// park, houseboats and jetties along the quiet reaches, pumps feeding the irrigation channels behind the towns.
// Nearly everything is scenery. The only cover added is a few old red gums, each with a twin turned 180 degrees.
import { Geo, MAT, type Model } from '../render/kit';
import { CELL, N, SIZE, cellAt, dist, idx, type Rng } from '../sim/core';
import { heightAt } from '../sim/nav';
import { S, segDist, type MapData } from '../sim/maps';

export const budget = 3000;
const C = SIZE / 2, FORD = 122;
type V = [number, number, number];
const one = (geo: Geo): Model => ({ parts: [{ name: 'hull', geo }] });

// ---------------------------------------------------------------- shapes
const WHITE = 0xe8e5da, CREAM = 0xd9cba4, GALV = 0x9aa0a0, STEEL = 0x55595a, TIMBER = 0x7d6b54, GREY = 0x8f877a, DARK = 0x26282a, CONC = 0xa8a398, GREEN = 0x2f5a42, RED = 0x9c3427;

/** Round bar between two points. */
function rod(g: Geo, a: V, b: V, r: number, seg = 4) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(y / l), Math.atan2(x, z)).cyl(0, 0, 0, r, r, l, 'z', seg, false).pop();
}
/** Post and two-rail handrail along a line of points. */
function rail(g: Geo, p: V[], h = 1, step = 2) {
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / step));
    for (const y of [h * 0.5, h]) rod(g, [a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], 0.03);
    for (let k = 0; k <= n; k++) { const t = k / n; g.box(a[0] + (b[0] - a[0]) * t, a[1] + h / 2, a[2] + (b[2] - a[2]) * t, 0.06, h, 0.06); }
  }
}
const FONT: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '111100100100111', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '111100101101111', H: '101101111101101', I: '111010010010111',
  K: '101101110101101', L: '100100100100111', M: '1000111011101011000110001', N: '10011101101110011001', O: '111101101101111', P: '111101111100100', R: '110101110101101', S: '111100111001111', T: '111010010010010', U: '101101101101111', W: '1000110001101011101110001',
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001011001111', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 9: '111101111001111', ' ': '000000000000000',
};
/** Block letters facing +Z, centred on x, y. px is the size of one square of the letter; letters are five high. */
function text(g: Geo, s: string, x: number, y: number, z: number, px: number) {
  const w = (c: string) => FONT[c].length / 5; let X = x - ([...s].reduce((a, c) => a + w(c) + 1, -1) * px) / 2;
  for (const c of s) {
    const n = w(c), f = FONT[c];
    for (let j = 0; j < 5; j++) for (let i = 0; i < n; i++) if (f[j * n + i] === '1') {
      let e = i; while (e + 1 < n && f[j * n + e + 1] === '1') e++;
      const y1 = y + (2.5 - j) * px, y0 = y1 - px; g.quad([X + i * px, y0, z], [X + (e + 1) * px, y0, z], [X + (e + 1) * px, y1, z], [X + i * px, y1, z]); i = e;
    }
    X += (n + 1) * px;
  }
}

/** The old cable punt: flat deck, a flap at each end, a little drive hut on one side. The highway bridge put it out of work. */
function punt(): Model {
  const g = new Geo();
  g.mat(MAT.METAL, 0x5a3a2c).box(0, 0.25, 0, 7, 0.7, 13, { bevel: 0.12 });
  g.mat(MAT.TIMBER, GREY).box(0, 0.64, 0, 6.8, 0.08, 12.8);
  for (const x of [-1.6, 1.6]) g.mat(MAT.FLAT, 0x5e564b).box(x, 0.7, 0, 0.5, 0.05, 12.8);
  for (const s of [-1, 1]) {
    g.mat(MAT.METAL, 0x6d4a38).push(0, 0.62, s * 6.5, 0, s > 0 ? 0 : Math.PI).box(0, 0.12, 1.3, 5, 0.1, 2.8, { rx: s > 0 ? -0.18 : -0.1 }).pop();
    g.mat(MAT.FLAT, WHITE); rail(g, [[s * 3.35, 0.68, -6.2], [s * 3.35, 0.68, 6.2]], 1.1, 2.1);
    for (const z of [-6.3, 6.3]) { g.mat(MAT.FLAT, RED).box(s * 3.35, 1.7, z, 0.18, 2.2, 0.18); g.mat(MAT.METAL, STEEL); rod(g, [s * 3.35, 2.75, z], [s * 2.3, 0.9, z + Math.sign(z) * 2.4], 0.03); }
    g.mat(MAT.METAL, STEEL).cyl(s * 3.62, 0.95, 0, 0.55, 0.55, 0.12, 'x', 12);
  }
  g.mat(MAT.WEATHERBOARD, CREAM).box(4.35, 1.95, -0.4, 1.7, 2.5, 2.6); g.mat(MAT.METAL, 0x5a3a2c).box(4.3, 0.55, -0.4, 1.9, 0.3, 3);
  g.mat(MAT.CORRUGATED, RED).box(4.35, 3.3, -0.4, 2.1, 0.1, 3.1, { rz: -0.1 });
  g.mat(MAT.GLASS, 0x31424a).box(4.35, 2.4, -0.4, 1.76, 0.8, 1.7).box(4.35, 2.4, -0.4, 1.2, 0.8, 2.66);
  g.mat(MAT.FLAT, WHITE).box(0, 3.3, -6.3, 6.9, 0.7, 0.1).mat(MAT.FLAT, RED).box(-3.35, 2.2, -6.3, 0.16, 2.6, 0.16).box(3.35, 2.2, -6.3, 0.16, 2.6, 0.16);
  g.mat(MAT.FLAT, DARK); text(g, 'PUNT', 0, 3.3, -6.23, 0.1); g.push(0, 0, -12.6, 0, Math.PI); text(g, 'PUNT', 0, 3.3, -6.23, 0.1); g.pop();
  return one(g);
}
/** Where you waited for the punt. Bench, board, and a street blade nobody has taken down. */
function shelter(): Model {
  const g = new Geo();
  g.mat(MAT.CONCRETE, CONC).box(0, -0.35, 0, 4, 0.9, 2.6);
  g.mat(MAT.WEATHERBOARD, GREEN).box(0, 1.25, -1.05, 3.6, 2.3, 0.1); for (const s of [-1, 1]) g.box(s * 1.78, 1.25, -0.5, 0.1, 2.3, 1.2);
  g.mat(MAT.TIMBER, WHITE); for (const s of [-1, 1]) g.box(s * 1.75, 1.3, 1, 0.12, 2.4, 0.12);
  g.mat(MAT.CORRUGATED, 0xa9aca6).box(0, 2.6, 0, 4.4, 0.08, 2.9, { rx: 0.12 });
  g.mat(MAT.TIMBER, TIMBER).box(0, 0.58, -0.7, 3.2, 0.08, 0.5).box(-1.3, 0.35, -0.7, 0.1, 0.45, 0.4).box(1.3, 0.35, -0.7, 0.1, 0.45, 0.4);
  g.mat(MAT.FLAT, WHITE).box(0, 1.75, -0.97, 1.3, 0.8, 0.05); g.mat(MAT.FLAT, DARK); text(g, 'PUNT', 0, 1.95, -0.93, 0.06); for (const y of [1.7, 1.6, 1.5]) g.box(0, y, -0.94, 0.9, 0.03, 0.01);
  g.mat(MAT.METAL, GALV).cyl(2.9, 1.2, 1, 0.04, 0.04, 3.2, 'y', 6); g.mat(MAT.FLAT, GREEN).box(2.9, 2.7, 1, 1.5, 0.24, 0.04);
  g.mat(MAT.FLAT, WHITE); text(g, 'PUNT RD', 2.9, 2.7, 1.03, 0.034); g.push(5.8, 0, 2, 0, Math.PI); text(g, 'PUNT RD', 2.9, 2.7, 1.03, 0.034); g.pop();
  return one(g);
}
/** Hire houseboat, twelve metres, upstairs deck with a shade and a couple of chairs. Bow is +Z. */
function houseboat(): Model {
  const g = new Geo();
  for (const s of [-1, 1]) g.mat(MAT.METAL, GALV).box(s * 1.6, 0.16, 0, 1.1, 0.7, 12.2, { bevel: 0.2 });
  g.mat(MAT.FLAT, 0x9a917f).box(0, 0.58, 0, 4.8, 0.14, 12.6);
  g.mat(MAT.FLAT, WHITE).box(0, 1.85, -0.7, 4.2, 2.4, 8.4); g.mat(MAT.FLAT, 0x35647c).box(0, 0.95, -0.7, 4.24, 0.4, 8.44);
  for (const s of [-1, 1]) for (const z of [-3.9, -1.9, 0.1, 2.1]) g.mat(z === 0.1 ? MAT.LIGHT : MAT.GLASS, z === 0.1 ? 0x8c6a38 : 0x2f4048).box(s * 2.1, 2.1, z, 0.06, 0.85, 1.35);
  g.mat(MAT.GLASS, 0x2f4048).box(0, 1.8, 3.5, 2.6, 1.9, 0.06).box(0, 2.1, -4.9, 1.2, 0.8, 0.06);
  g.mat(MAT.FLAT, WHITE).box(0, 3.12, 0, 4.9, 0.14, 12.2);
  for (const s of [-1, 1]) g.box(s * 2.25, 1.85, 5.9, 0.08, 2.4, 0.08).box(s * 2.25, 1.85, -5.9, 0.08, 2.4, 0.08);
  g.mat(MAT.FLAT, WHITE); rail(g, [[-2.3, 0.65, 3.9], [-2.3, 0.65, 6.1], [-0.6, 0.65, 6.1]], 0.95); rail(g, [[0.6, 0.65, 6.1], [2.3, 0.65, 6.1], [2.3, 0.65, 3.9]], 0.95);
  rail(g, [[-2.3, 3.19, -5.9], [-2.3, 3.19, 5.9], [2.3, 3.19, 5.9], [2.3, 3.19, -5.9]], 0.95, 2.4);
  for (const x of [-2, 2]) for (const z of [-3.4, 1]) g.box(x, 4.3, z, 0.07, 2.2, 0.07); g.mat(MAT.FABRIC, 0x35647c).box(0, 5.42, -1.2, 4.5, 0.08, 5);
  for (const x of [-0.9, 0.7]) g.mat(MAT.FABRIC, 0xb8863a).box(x, 3.62, 3.2, 0.6, 0.07, 0.6).box(x, 3.95, 2.92, 0.6, 0.65, 0.07, { rx: -0.2 });
  g.mat(MAT.FLAT, WHITE).box(1.2, 3.55, -4.6, 0.95, 0.7, 0.6); g.mat(MAT.METAL, GALV).cyl(-1.7, 1, -5.4, 0.18, 0.18, 0.75, 'y', 8).cyl(-1.25, 1, -5.4, 0.18, 0.18, 0.75, 'y', 8);
  g.mat(MAT.FLAT, DARK).box(0.8, 0.55, -6.45, 0.5, 1.1, 0.6); g.mat(MAT.FLAT, 0xc4562e).cyl(2.36, 1.3, 4.9, 0.32, 0.32, 0.09, 'x', 10);
  return one(g);
}
/** Side-wheel paddle steamer, tied up for the season. Twenty-two metres. Bow is +Z. */
function steamer(): Model {
  const g = new Geo(), H: [number, number][] = [[-10.4, 0.9], [-9.8, -0.3], [9, -0.3], [11, 1.25], [4, 0.85], [-4, 0.8]];
  g.mat(MAT.TIMBER, 0x33403a).profile(H, 0, 4.6, { inset: z => (z > 8.9 ? (z > 10 ? 2.1 : 0.9) : z < -9 ? 0.7 : 0) });
  g.mat(MAT.TIMBER, 0x9b8a6d).box(0, 0.9, -0.6, 5.3, 0.1, 18.6); g.mat(MAT.FLAT, WHITE).box(0, 0.84, -0.6, 5.4, 0.12, 18.7);
  g.mat(MAT.WEATHERBOARD, WHITE).box(0, 2.05, -3, 3.8, 2.2, 11.4);
  for (const s of [-1, 1]) for (let z = -7.6; z < 2; z += 1.8) g.mat(MAT.GLASS, 0x2f4048).box(s * 1.92, 2.25, z, 0.05, 0.8, 0.9);
  g.mat(MAT.FLAT, CREAM).box(0, 3.22, -1.4, 5.5, 0.12, 16);
  g.mat(MAT.FLAT, WHITE); for (const s of [-1, 1]) { for (let z = -9; z <= 6.4; z += 2.2) g.box(s * 2.5, 2.05, z, 0.09, 2.25, 0.09); rail(g, [[s * 2.55, 3.28, -9.2], [s * 2.55, 3.28, 6.4]], 0.85, 2.6); }
  for (const s of [-1, 1]) {   // paddle boxes, half round, with a painted fan
    const n = 9; g.mat(MAT.FLAT, WHITE).push(s * 3.35, 0.9, 0.6);
    for (let i = 0; i < n; i++) { const a = Math.PI * i / n, b = Math.PI * (i + 1) / n, r = 2.25, p = (t: number, x: number): V => [x, Math.sin(t) * r, Math.cos(t) * r]; g.mat(MAT.FLAT, i % 2 ? RED : WHITE).tri([0.8 * s, 0, 0], p(s > 0 ? b : a, 0.8 * s), p(s > 0 ? a : b, 0.8 * s)); g.mat(MAT.FLAT, WHITE).quad(p(a, 0.8), p(b, 0.8), p(b, -0.8), p(a, -0.8)); }
    g.mat(MAT.TIMBER, 0x6b3327); for (let i = 0; i < 6; i++) { const a = Math.PI + Math.PI * (i + 0.5) / 6; g.box(0, Math.sin(a) * 1.1, Math.cos(a) * 1.7, 1.3, 0.08, 0.6, { rx: -a }); }
    g.pop();
  }
  g.mat(MAT.WEATHERBOARD, WHITE).box(0, 4.35, 3.2, 2.3, 2.1, 2.3); g.mat(MAT.GLASS, 0x2f4048).box(0, 4.75, 3.2, 2.34, 0.8, 1.9).box(0, 4.75, 3.2, 1.9, 0.8, 2.34); g.mat(MAT.FLAT, RED).box(0, 5.46, 3.2, 2.8, 0.12, 2.8);
  g.mat(MAT.FLAT, DARK).cyl(0, 5.2, 0.2, 0.36, 0.33, 4, 'y', 12).cyl(0, 7.2, 0.2, 0.46, 0.46, 0.22, 'y', 12); g.mat(MAT.FLAT, RED).cyl(0, 6.6, 0.2, 0.37, 0.37, 0.4, 'y', 12);
  g.mat(MAT.BARK, 0x7a5136); for (let i = 0; i < 9; i++) g.cyl((i % 3 - 1) * 0.42 + (i > 5 ? 0.2 : 0), 1.15 + ((i / 3) | 0) * 0.34, 5.6, 0.19, 0.19, 1.6, 'z', 6);   // firewood
  g.mat(MAT.FLAT, WHITE); rod(g, [0, 1.2, 9.6], [0, 4.6, 9.4], 0.05);
  return one(g);
}
/** Plank jetty, twelve metres. Shore end is -Z. */
function jetty(): Model {
  const g = new Geo();
  g.mat(MAT.TIMBER, GREY); for (let i = 0; i < 20; i++) g.box(0, 0.86 + (i % 3) * 0.008, -5.7 + i * 0.6, 1.8, 0.07, 0.54);
  g.mat(MAT.TIMBER, 0x5d5143); for (const s of [-1, 1]) { g.box(s * 0.7, 0.74, 0, 0.12, 0.18, 11.8); for (const z of [-5, -1.6, 1.8, 5.6]) g.cyl(s * 0.98, 0.5, z, 0.13, 0.12, z > 5 ? 2.6 : 1.7, 'y', 7); }
  g.mat(MAT.FLAT, 0x35647c).box(-0.55, 1.05, 4.6, 0.5, 0.32, 0.36); g.mat(MAT.FLAT, WHITE).box(-0.55, 1.24, 4.6, 0.54, 0.07, 0.4);   // esky
  g.mat(MAT.METAL, STEEL); rod(g, [0.75, 0.9, 5.4], [1.3, 2.7, 6.9], 0.02);                                                      // rod left in its holder
  g.mat(MAT.RUBBER, DARK); for (const z of [0, 3.6]) g.cyl(1.12, 0.6, z, 0.3, 0.3, 0.16, 'x', 8);
  return one(g);
}
function tinny(): Model {
  const g = new Geo(), W: [number, number, number][] = [[-1.9, 0.72, 0.55], [0.7, 0.74, 0.6], [1.6, 0.45, 0.7], [2.1, 0.06, 0.85]];
  for (let i = 1; i < W.length; i++) g.mirror(() => {
    const [a, wa, ya] = W[i - 1], [b, wb, yb] = W[i]; g.mat(MAT.METAL, 0xa9b0b0);
    g.quad([wa, ya, a], [wa * 0.78, -0.05, a], [wb * 0.78, -0.05, b], [wb, yb, b]); g.quad([wb, yb, b], [wb * 0.78, 0.02, b], [wa * 0.78, 0.02, a], [wa, ya, a]);
    g.mat(MAT.METAL, 0x7f8a86).quad([0, 0.05, a], [wa * 0.78, 0.05, a], [wb * 0.78, 0.05, b], [0, 0.05, b]);
  });
  g.mat(MAT.METAL, 0xa9b0b0).box(0, 0.26, -1.9, 1.3, 0.6, 0.05); for (const z of [-1.2, 0.4]) g.box(0, 0.36, z, 1.35, 0.06, 0.32);
  g.mat(MAT.FLAT, DARK).box(0, 0.86, -2.08, 0.3, 0.42, 0.42, { bevel: 0.06 }).box(0, 0.3, -2.1, 0.12, 0.8, 0.16); g.mat(MAT.FLAT, 0xc23a2a).box(0.3, 0.2, -1.55, 0.36, 0.3, 0.26);
  return one(g);
}
/** Irrigation pump on its pontoon, blue pipe walking up the bank. Shore is -Z. */
function rivpump(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, 0x3f6f8a); for (const s of [-1, 1]) g.cyl(s * 0.95, 0.15, 0, 0.36, 0.36, 3.6, 'z', 9);
  g.mat(MAT.METAL, GALV).box(0, 0.55, 0, 2.6, 0.08, 3.2); g.mat(MAT.FLAT, 0xc9a227).box(0.1, 1.05, 0.5, 0.9, 0.85, 1.3, { bevel: 0.06 }); g.mat(MAT.METAL, STEEL).cyl(0.1, 0.95, -0.65, 0.42, 0.42, 0.34, 'z', 12).cyl(0.35, 1.8, 0.8, 0.05, 0.05, 0.8, 'y', 6);
  g.mat(MAT.CORRUGATED, 0xa9aca6).box(0, 2.35, 0.3, 2.6, 0.06, 2.6, { rx: 0.1 }); g.mat(MAT.METAL, GALV); for (const x of [-1.15, 1.15]) for (const z of [-0.8, 1.4]) g.box(x, 1.45, z, 0.06, 1.8, 0.06);
  g.mat(MAT.FLAT, 0x4c86a6); const P: V[] = [[0, 0.95, -0.8], [0, 0.95, -3.2], [0, 0.75, -7.5], [0, 2.1, -12], [0, 3.6, -16.5]]; for (let i = 1; i < P.length; i++) rod(g, P[i - 1], P[i], 0.17, 8);
  g.mat(MAT.CONCRETE, CONC); for (const p of P.slice(2)) g.box(0, p[1] - 0.6, p[2], 0.7, 1, 0.5);
  return one(g);
}
/** Twelve metres of concrete-lined supply channel, running along Z. */
function channel(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, 0x4d6f78).box(0, 0.12, 0, 1.5, 0.06, 12.1);
  g.mirror(() => { g.mat(MAT.CONCRETE, CONC).quad([1.25, 0.46, 6.05], [1.25, 0.46, -6.05], [0.7, 0.1, -6.05], [0.7, 0.1, 6.05]).quad([1.25, 0.46, -6.05], [1.25, 0.46, 6.05], [1.5, 0.46, 6.05], [1.5, 0.46, -6.05]); g.mat(MAT.FLAT, 0x86704f).quad([1.5, 0.46, -6.05], [1.5, 0.46, 6.05], [2.7, -0.35, 6.05], [2.7, -0.35, -6.05]); });
  g.mat(MAT.LEAF, 0x7c8a4a); for (const [x, z] of [[1.9, -4], [-2, -1.2], [1.8, 1.5], [-1.9, 4.4]]) g.box(x, 0.42, z, 0.5, 0.5, 0.7, { taper: [0.2, 0.3] });
  return one(g);
}
/** Dethridge wheel: the slow drum that measures every farm's water. */
function meter(): Model {
  const g = new Geo();
  g.mat(MAT.CONCRETE, CONC); for (const s of [-1, 1]) g.box(s * 0.75, 0.3, 0, 0.18, 1.3, 2.6); g.box(0, -0.1, 0, 1.4, 0.3, 2.6);
  g.mat(MAT.METAL, GALV).cyl(0, 0.95, 0, 0.55, 0.55, 1.1, 'x', 14); g.mat(MAT.METAL, 0x7c8383);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; g.push(0, 0.95, 0, a).box(0, 0.72, 0, 1.15, 0.36, 0.05).pop(); }
  g.mat(MAT.METAL, STEEL).cyl(0, 0.95, 0, 0.05, 0.05, 1.8, 'x', 6); g.mat(MAT.FLAT, WHITE).box(1.05, 1, 0.9, 0.08, 1.4, 0.3);
  return one(g);
}
/** The same stone in both parks: names from both towns, a low chain, a flagpole at half mast. */
function memorial(): Model {
  const g = new Geo();
  g.mat(MAT.BLUESTONE, 0x77736b).box(0, -0.2, 0, 5.4, 0.9, 5.4).box(0, 0.4, 0, 3.6, 0.32, 3.6);
  g.mat(MAT.CONCRETE, 0xbdb6a6).box(0, 1.2, 0, 1.9, 1.4, 1.9, { taper: [0.94, 0.94] }).box(0, 1.98, 0, 2.1, 0.18, 2.1).box(0, 4.3, 0, 1.15, 4.5, 1.15, { taper: [0.68, 0.68] }).box(0, 6.8, 0, 0.78, 0.5, 0.78, { taper: [0.05, 0.05] });
  for (let k = 0; k < 4; k++) { g.push(0, 0, 0, 0, k * Math.PI / 2); g.mat(MAT.FLAT, 0x3b3a36).box(0, 1.2, 0.93, 1.4, 1, 0.05); g.mat(MAT.FLAT, 0xb99a4c); for (let j = 0; j < 7; j++) for (const x of [-0.35, 0.35]) g.box(x, 1.58 - j * 0.12, 0.96, 0.5, 0.035, 0.01); g.pop(); }
  g.mat(MAT.FLAT, 0xb99a4c); text(g, 'LEST WE', 0, 3.1, 0.59, 0.034); text(g, 'FORGET', 0, 2.84, 0.6, 0.034);
  g.mat(MAT.FLAT, WHITE); for (const x of [-2.5, 2.5]) for (const z of [-2.5, 0, 2.5]) if (z || x < 0) g.box(x, 0.6, z, 0.16, 0.75, 0.16);
  g.mat(MAT.METAL, STEEL); for (const x of [-2.5, 2.5]) rod(g, [x, 0.8, -2.5], [x, 0.8, 2.5], 0.025); rod(g, [-2.5, 0.8, -2.5], [2.5, 0.8, -2.5], 0.025);
  g.mat(MAT.LEAF, GREEN); for (let i = 0; i < 10; i++) { const a = i * 0.6283; g.sphere(Math.cos(a) * 0.36, 0.95 + Math.sin(a) * 0.36, 1.12, 0.12, 0.12, 0.08, 5, 3); } g.mat(MAT.FLAT, 0xb3261e); for (let i = 0; i < 5; i++) g.box(Math.cos(i * 1.257) * 0.36, 0.95 + Math.sin(i * 1.257) * 0.36, 1.22, 0.1, 0.1, 0.04);
  g.mat(MAT.FLAT, WHITE).cyl(3.6, 4, -1.6, 0.07, 0.045, 9, 'y', 8); g.mat(MAT.FABRIC, 0x24356b).box(4.5, 5, -1.6, 1.7, 0.9, 0.04, { ry: 0.16 });
  return one(g);
}
/** Milk bar side yard: pole sign with a cone on top, umbrellas, ice chest, papers board. */
function milkbar(): Model {
  const g = new Geo();
  g.mat(MAT.CONCRETE, CONC).box(0, -0.2, 0, 9, 0.5, 4.2);
  for (const [i, x] of [-0.6, 2.4].entries()) { g.mat(MAT.FLAT, WHITE).cyl(x, 1.4, 0.3, 0.035, 0.035, 2.5, 'y', 6).cyl(x, 0.8, 0.3, 0.5, 0.5, 0.05, 'y', 10); g.mat(MAT.FABRIC, i ? 0xd8b13c : RED).cyl(x, 2.55, 0.3, 1.45, 0.06, 0.55, 'y', 8); g.mat(MAT.FLAT, i ? RED : 0x35647c); for (const a of [0.4, 2.5, 4.6]) g.box(x + Math.cos(a) * 0.95, 0.5, 0.3 + Math.sin(a) * 0.95, 0.4, 0.06, 0.4).box(x + Math.cos(a) * 0.95, 0.27, 0.3 + Math.sin(a) * 0.95, 0.08, 0.45, 0.08); }
  g.mat(MAT.FLAT, WHITE).box(-2.6, 0.75, -1.3, 1.9, 1.3, 0.8, { bevel: 0.05 }); g.mat(MAT.FLAT, 0x3577a0); text(g, 'ICE', -2.6, 0.8, -0.86, 0.11);
  g.mat(MAT.METAL, GALV).cyl(-3.9, 2.6, 0.9, 0.08, 0.07, 5.2, 'y', 8); g.mat(MAT.FLAT, WHITE).box(-3.9, 4, 0.9, 1.9, 1.25, 0.14); g.mat(MAT.FLAT, RED);
  for (const t of [0, Math.PI]) { g.push(-3.9, 0, 0.9, 0, t); text(g, 'MILK', 0, 4.28, 0.09, 0.09); text(g, 'BAR', 0, 3.72, 0.09, 0.09); g.pop(); }
  g.mat(MAT.FLAT, 0xc08a4a).cyl(-3.9, 5.35, 0.9, 0.05, 0.36, 0.9, 'y', 9); g.mat(MAT.FLAT, 0xf2e2d2).sphere(-3.9, 5.95, 0.9, 0.42, 0.4, 0.42, 9, 6);
  g.mat(MAT.FLAT, 0xd8b13c).box(3.9, 0.55, 1.5, 0.65, 0.95, 0.06, { rx: -0.2 }).box(3.9, 0.55, 1.2, 0.65, 0.95, 0.06, { rx: 0.2 });
  return one(g);
}
/** Town entry board on the highway, brick ends, river painted along the bottom. */
function townsign(): Model {
  const g = new Geo();
  for (const s of [-1, 1]) g.mat(MAT.BRICK, 0x8d4a38).box(s * 2.75, 0.75, 0, 0.6, 2.5, 0.6); g.mat(MAT.BRICK, 0x8d4a38).box(0, 0, 0, 5, 1, 0.5);
  g.mat(MAT.FLAT, GREEN).box(0, 1.5, 0, 5, 1.7, 0.16); g.mat(MAT.FLAT, 0x5f93ad).box(0, 0.82, 0.09, 4.9, 0.24, 0.02);
  g.mat(MAT.FLAT, WHITE); text(g, 'THE CROSSING', 0, 1.86, 0.1, 0.092); text(g, 'POP 2130', 0, 1.24, 0.1, 0.055);
  g.mat(MAT.LEAF, 0x8a7f9a); for (let i = 0; i < 7; i++) g.sphere(-2.1 + i * 0.7, 0.4, 0.6, 0.34, 0.3, 0.3, 6, 4);
  return one(g);
}
/** Flood marker: the years the river came up, at the height it reached. */
function floodpost(): Model {
  const g = new Geo();
  g.mat(MAT.TIMBER, TIMBER).box(0, 2.1, 0, 0.34, 5, 0.34); g.mat(MAT.FLAT, WHITE).box(0.0, 2.3, 0.18, 0.2, 4, 0.02); g.mat(MAT.FLAT, DARK); for (let i = 0; i < 20; i++) g.box(-0.04 + (i % 5 ? 0 : 0.03), 0.4 + i * 0.2, 0.195, i % 5 ? 0.1 : 0.16, 0.04, 0.01);
  for (const [y, s, c] of [[1.9, '1993', 0x35647c], [2.6, '1975', 0x35647c], [3.2, '2022', 0x35647c], [4.1, '1956', RED]] as const) { g.mat(MAT.FLAT, c).box(0.72, y, 0.12, 1.15, 0.42, 0.06); g.mat(MAT.FLAT, WHITE); text(g, s, 0.72, y, 0.16, 0.06); }
  return one(g);
}
function forsale(): Model {
  const g = new Geo();
  g.mat(MAT.TIMBER, WHITE).box(-0.85, 1, 0, 0.09, 2.4, 0.09).box(0.85, 1, 0, 0.09, 2.4, 0.09); g.mat(MAT.FLAT, WHITE).box(0, 1.5, 0.06, 1.8, 1.2, 0.05); g.mat(MAT.FLAT, RED).box(0, 1.86, 0.1, 1.8, 0.46, 0.02);
  g.mat(MAT.FLAT, WHITE); text(g, 'FOR SALE', 0, 1.86, 0.12, 0.052); g.mat(MAT.FLAT, 0x7d9a86).box(-0.4, 1.3, 0.1, 0.85, 0.5, 0.01); g.mat(MAT.FLAT, DARK); for (const y of [1.46, 1.32, 1.18]) g.box(0.5, y, 0.1, 0.55, 0.05, 0.01);
  return one(g);
}

export const models: Record<string, () => Model> = {
  thecrossing_punt: punt, thecrossing_shelter: shelter, thecrossing_houseboat: houseboat, thecrossing_steamer: steamer, thecrossing_jetty: jetty, thecrossing_tinny: tinny, thecrossing_pump: rivpump,
  thecrossing_channel: channel, thecrossing_meter: meter, thecrossing_memorial: memorial, thecrossing_milkbar: milkbar, thecrossing_townsign: townsign, thecrossing_floodpost: floodpost, thecrossing_forsale: forsale,
};

// ---------------------------------------------------------------- placing
// The river, as its own maker draws it.
const mid = (x: number) => C + 16 * Math.sin((Math.PI * (x - C)) / 198);
const half = (x: number) => { const t = Math.max(0, Math.min(1, (76 - Math.abs(x - FORD)) / 50)); return 24 + 6 * t * t * (3 - 2 * t); };
/** Heading that runs with the river (+x). */
const along = (x: number) => Math.PI / 2 - Math.atan2(mid(x + 4) - mid(x - 4), 8);

export function dress(m: MapData, r: Rng): void {
  const put = (k: string, x: number, z: number, rot = 0, s = 1) => { m.props.push({ k: k in models || !models[`thecrossing_${k}`] ? k : `thecrossing_${k}`, x, z, r: rot, s }); };
  /** A place on a bank: side -1 is the north bank, +1 the south; e metres out from the water's edge (negative = in the water). */
  const bank = (x: number, side: number, e: number) => mid(x) + side * (half(x) + e);
  const paint = (s: number, only: number[], test: (x: number, z: number) => boolean) => { for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (only.includes(m.surf[idx(x, z)]) && test((x + 0.5) * CELL, (z + 0.5) * CELL)) m.surf[idx(x, z)] = s; };
  const track = (a: [number, number], b: [number, number], w = 2.4) => paint(S.DIRT, [S.GRASS], (x, z) => segDist(x, z, a, b) < w);
  /** Level a pad for something built square, easing back into the ground around it. */
  const pad = (x: number, z: number, w: number, d: number) => {
    const y = heightAt(m.h, x, z), W = N + 1;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const e = Math.max(Math.abs(i * CELL - x) - w / 2 - 3, Math.abs(j * CELL - z) - d / 2 - 3, 0); if (e < 6) m.h[j * W + i] += (y - m.h[j * W + i]) * (1 - e / 6); }
  };
  const flip = [(z: number) => z, (z: number) => SIZE - z];

  // The old punt, nosed into the north ramp, and a shelter and flood marker on each side of the river
  put('punt', 404, bank(404, -1, -7.2));
  for (const s of [-1, 1]) { pad(412, bank(404, s, 19), 3, 4); put('shelter', 412, bank(404, s, 19), -Math.PI / 2); put('floodpost', 397.5, bank(404, s, 9), Math.PI / 2); put('floodpost', 171, bank(171, s, 7), s > 0 ? 0 : Math.PI); }
  put('steamer', 364, bank(364, -1, -5.6), along(364));

  // Houseboats on the quiet reaches, each with its jetty, a tinny, and a worn path up the bank
  for (const [x, s, back] of [[212, -1, 0], [246, -1, 1], [228, 1, 1], [264, 1, 0], [436, 1, 0], [556, 1, 0], [590, -1, 1], [30, -1, 0]] as const) {
    put('houseboat', x, bank(x, s, -4), along(x) + (back ? Math.PI : 0)); const j = x + 10.5;
    put('jetty', j, bank(j, s, -1.5), s < 0 ? 0 : Math.PI); put('tinny', j + 2.3, bank(j, s, -5), (s < 0 ? Math.PI : 0) + r.range(-0.12, 0.12));
    track([j, bank(j, s, 2)], [j - 3, bank(j, s, 15)]);
  }
  // One drawn up on the sand at the ford, where the kids leave it
  put('tinny', 73, bank(73, 1, 3), 2.2);

  // Irrigation: a pump on each bank for each farm, channels behind the paddock and between the orchards, a wheel at each outlet
  for (const [i, q] of flip.entries()) {
    const s = i ? 1 : -1, out = i ? Math.PI : 0;
    for (const x of [14, 578]) put('pump', x, bank(x, s, -4), out);
    for (let k = 0; k < 6; k++) put('channel', 34 + k * 12, q(133), Math.PI / 2); put('meter', 64, q(135.6), 0);
    for (let k = 0; k < 3; k++) put('channel', 566 + k * 12, q(180.6), Math.PI / 2); put('meter', 578, q(178), 0);
    // orchard headland and caravan park: things people use every day
    put('ute', 520, q(150), out + 0.2); put('bin', 114, q(229)); put('bin', 114, q(231)); put('clothesline', 81, q(226), 0.4); put('clothesline', 50, q(240), 1.2);
    put('stump', 218, q(108)); put('stump', 60, q(248));
    // somebody has driven straight through the back fence, both sides of town
    const f = m.fences.findIndex(e => e.k === 'wire' && e.x0 === 200 && e.x1 === 300 && Math.abs(e.z0 - q(130)) < 1);
    if (f >= 0) { const e = m.fences[f], at = (t: number) => e.z0 + (e.z1 - e.z0) * t; m.fences.splice(f, 1, { ...e, x1: 262, z1: at(0.62) }, { ...e, x0: 273, z0: at(0.73) }); track([264, q(112)], [271, q(138)], 2.6); put('stump', 276, q(128)); }
  }

  // Town: stone in each park, milk bar on each corner, name boards on the highway
  for (const t of [0, 1]) { pad(t ? SIZE - 361 : 361, t ? SIZE - 281 : 281, 5.4, 5.4); pad(t ? SIZE - 298.5 : 298.5, t ? SIZE - 221.6 : 221.6, 9, 4); }
  put('memorial', 361, 281, Math.PI); put('memorial', SIZE - 361, SIZE - 281);
  put('milkbar', 298.5, 221.6); put('milkbar', SIZE - 298.5, SIZE - 221.6, Math.PI);
  put('townsign', 309, 126, Math.PI); put('townsign', SIZE - 309, SIZE - 126);
  const houses = m.buildings.filter(b => b.kind === 'house');
  for (const i of [3, 9, 14, 20, 25]) { const b = houses[i % houses.length], a = b.rot * Math.PI / 2, fx = Math.sin(a), fz = Math.cos(a), o = b.d / 2 + 4.4; put('forsale', b.x + fx * o + fz * 6.4, b.z + fz * o - fx * 6.4, a); }

  // Old red gums, bigger than the rest, along the back tracks: cover, so each has a twin turned about the centre
  const free = (x: number, z: number) => [S.GRASS, S.DIRT].includes(m.surf[cellAt(x, z)] as 0) && m.treeD[cellAt(x, z)] < 0.6 && !m.buildings.some(b => Math.abs(x - b.x) < 15 && Math.abs(z - b.z) < 15) && !m.points.some(p => p.circles.some(c => dist(x, z, c.x, c.z) < c.r + 4));
  for (const [x, z] of [[196, 104], [178, 196], [280, 146], [360, 140], [470, 176], [520, 80], [20, 180], [624, 220], [206, 150], [390, 128]]) if (free(x, z) && free(SIZE - x, SIZE - z)) {
    const k = r.int(3), s = r.range(1.7, 2);
    for (const [X, Z] of [[x, z], [SIZE - x, SIZE - z]]) { m.trees.push({ x: X, z: Z, k, s, r: r.range(0, 6.28) }); const c = cellAt(X, Z); m.treeD[c] = Math.min(1, m.treeD[c] + 0.5); }
  }
}
