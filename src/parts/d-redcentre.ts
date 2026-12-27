// Red Centre, second pass: Mulga Well, population 61. The roadhouse sells the last fuel for 284 km, the mail comes on
// the Tuesday plane, and everybody talks by radio because nothing else reaches, so there is an aerial on every roof line.
import { Geo, MAT, type Model } from '../render/kit';
import { CELL, N, SIZE, type Rng, cellAt, clamp, dist } from '../sim/core';
import { KINDS, S, type BuildingKind, type Fence, type MapData } from '../sim/maps';
import { extent } from '../sim/nav';

export const budget = 1500;
type V = [number, number, number];
const GALV = 0x9aa0a0, STEEL = 0x5b5f60, WHITE = 0xe9e8e1, BLACK = 0x191a1b, RED = 0xb5332a, RUST = 0x7d4526, TIMBER = 0x7b6a55, GREEN = 0x1f5a3c, CONC = 0xa09c92, BLUE = 0x2f5f86;
const one = (g: Geo): Model => ({ parts: [{ name: 'hull', geo: g }] });

function rod(g: Geo, a: V, b: V, r: number, seg = 4) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(y / l), Math.atan2(x, z)).cyl(0, 0, 0, r, r, l, 'z', seg, false).pop();
}
/** Three by five letters, one octal digit a row, top row first. */
const FONT: Record<string, string> = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', K: '55655', L: '44447', M: '57755', N: '65555', O: '75557', P: '65644', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222',
  0: '75557', 1: '26227', 2: '61247', 4: '55711', 5: '74616', 6: '34757', 8: '75757',
};
/** Text facing +Z, centred on x, with y at the foot of the letters. */
function text(g: Geo, t: string, x: number, y: number, z: number, h: number, color: number) {
  const p = h / 5; let u = x - ((t.length * 4 - 1) * p) / 2; g.mat(MAT.FLAT, color);
  for (const c of t) {
    const f = FONT[c];
    if (f) for (let j = 0; j < 5; j++) for (let i = 0; i < 3;) {
      if (!((+f[j] >> (2 - i)) & 1)) { i++; continue; }
      let k = i; while (k < 3 && (+f[j] >> (2 - k)) & 1) k++;
      const x0 = u + i * p, x1 = u + k * p, y0 = y + (4 - j) * p, y1 = y0 + p; g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]); i = k;
    }
    u += 4 * p;
  }
}
/** Yagi pointing along +Z. */
function yagi(g: Geo, x: number, y: number, z: number, l: number, w: number, n: number) {
  g.box(x, y, z, 0.05, 0.05, l); for (let i = 0; i < n; i++) g.box(x, y, z - l / 2 + (l * (i + 0.5)) / n, w * (1 - 0.35 * (i / n)), 0.035, 0.035);
}

/** Guyed radio mast, 26 m, banded red and white. Seen from anywhere on the plain. */
function mast(): Model {
  const g = new Geo(), H = 24, W = 0.42, at = (i: number, y: number): V => [Math.sin(i * 2.0944) * W, y, Math.cos(i * 2.0944) * W];
  g.mat(MAT.FLAT, CONC).box(0, 0.1, 0, 1.6, 0.5, 1.6);
  for (let b = 0; b < 8; b++) { g.mat(MAT.FLAT, b % 2 ? WHITE : RED); const y = b * 3, q = y + 3; for (let i = 0; i < 3; i++) { rod(g, at(i, y), at(i, q), 0.055); rod(g, at(i, y), at(i + 1, q), 0.026, 3); rod(g, at(i, q), at(i + 1, q), 0.026, 3); } }
  for (let i = 0; i < 3; i++) { const a = i * 2.0944, f: V = [Math.sin(a) * 9, 0.1, Math.cos(a) * 9]; g.mat(MAT.FLAT, CONC).box(f[0], 0.12, f[2], 0.6, 0.5, 0.6); g.mat(MAT.METAL, STEEL); for (const y of [11.8, 22]) rod(g, at(i, y), f, 0.022, 3); }
  g.mat(MAT.METAL, GALV); rod(g, [0, H, 0], [0, H + 3, 0], 0.035); rod(g, [0.4, H - 0.6, 0], [0.4, H + 1.8, 0], 0.025);
  yagi(g, 0, H - 2.2, 1.3, 2, 1, 6); g.push(0, 0, 0, 0, 2.1); yagi(g, 0, H - 4, 1.3, 2, 1, 6); g.pop();
  g.mat(MAT.FLAT, WHITE); for (const [y, a] of [[16, 0.6], [18.4, -1.9]]) g.push(0, y, 0, 0, a).cyl(0, 0, 0.8, 0.62, 0.62, 0.36, 'z', 12).pop();
  g.mat(MAT.LIGHT, 0xff3020).sphere(0, H + 0.2, 0, 0.13, 0.17, 0.13, 6, 4);
  return one(g);
}
/** Repeater hut: tin box on blocks, air conditioner, panels and dish both turned north, where the sun and the satellites are. */
function relay(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, CONC).box(0, 0.1, 0, 3.8, 0.4, 2.8); g.mat(MAT.FLAT, 0xd8d4c4).box(0, 1.55, 0, 3.4, 2.5, 2.4); g.mat(MAT.METAL, GALV).box(0, 2.88, 0, 3.8, 0.12, 2.8);
  g.mat(MAT.FLAT, GREEN).box(-0.8, 1.35, 1.22, 0.9, 2, 0.05); g.mat(MAT.FLAT, 0xd9c23a).box(-0.8, 1.7, 1.255, 0.3, 0.3, 0.02); g.mat(MAT.METAL, STEEL).box(0.9, 1.5, 1.4, 0.9, 0.7, 0.4);
  // solar array on its own frame
  for (const x of [-2, 0, 2]) { g.push(x, 1.25, -4, -0.42); g.mat(MAT.FLAT, 0x17233d).box(0, 0, 0, 1.85, 0.06, 1.9); g.mat(MAT.METAL, GALV); for (const q of [-0.93, 0, 0.93]) g.box(q, 0.02, 0, 0.04, 0.08, 1.94); g.pop(); g.mat(MAT.METAL, STEEL); rod(g, [x, 0, -4], [x, 1.25, -4], 0.05); }
  // dish
  g.mat(MAT.METAL, STEEL); rod(g, [4.2, 0, 0.2], [4.2, 1.9, 0.2], 0.12, 8);
  g.push(4.2, 2.3, 0.05, -0.75, Math.PI + 0.3); const P = (i: number, j: number): V => { const r = (j / 3) * 1.8, a = (i / 16) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, r * r * 0.17]; };
  for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) { g.mat(MAT.FLAT, WHITE).quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)); g.mat(MAT.FLAT, 0xb9b6aa).quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)); }
  g.mat(MAT.METAL, STEEL); for (const i of [1, 6, 12]) rod(g, P(i, 3), [0, 0, 1.5], 0.025, 3); g.mat(MAT.FLAT, BLACK).cyl(0, 0, 1.5, 0.13, 0.1, 0.3, 'z', 8); g.pop();
  g.mat(MAT.METAL, GALV); rod(g, [-1.5, 2.9, -1], [-1.5, 9, -1], 0.05); yagi(g, -1.5, 8.6, -0.3, 1.8, 0.9, 6); rod(g, [1.4, 2.9, -1], [1.4, 6.5, -1], 0.025);
  return one(g);
}
/** What stands behind every house out here: a water-pipe pole, a television aerial and a long whip for the UHF. */
function aerial(r: () => number): Model {
  const g = new Geo(), h = 8 + r() * 1.2; g.mat(MAT.METAL, GALV); rod(g, [0, 0, 0], [0, h, 0], 0.055, 6); rod(g, [0.3, h - 1, 0], [0.3, h + 2.6, 0], 0.024); g.box(0.15, h - 0.9, 0, 0.36, 0.05, 0.05);
  yagi(g, 0, h - 0.1, 0.4, 2.2, 1.5, 8); g.push(0, h - 1.5, 0, 0, 1.4); yagi(g, 0, 0, 0.3, 1.1, 0.6, 5); g.pop();
  g.mat(MAT.METAL, STEEL); for (let i = 0; i < 3; i++) { const a = i * 2.0944 + 0.4; rod(g, [0, h * 0.72, 0], [Math.sin(a) * 2.6, 0, Math.cos(a) * 2.6], 0.014, 3); }
  g.mat(MAT.FLAT, WHITE).push(0, 2.6, 0.1, -0.5, 0).cyl(0, 0, 0.2, 0.42, 0.42, 0.06, 'z', 12).pop(); g.mat(MAT.FLAT, 0x3b3d3e).box(0, 1.5, 0.1, 0.3, 0.4, 0.18);
  return one(g);
}
/** Windmill bore with its trough. */
function bore(): Model {
  const g = new Geo(), H = 9.6; g.mat(MAT.METAL, GALV);
  const leg = (i: number, y: number): V => { const k = 1.35 - (1.2 * y) / H; return [(i === 0 || i === 3 ? 1 : -1) * k, y, (i < 2 ? 1 : -1) * k]; };
  for (let i = 0; i < 4; i++) { rod(g, leg(i, 0), leg(i, H), 0.05); for (const y of [0.3, 3.3, 6.3]) { rod(g, leg(i, y), leg((i + 1) % 4, y + 3), 0.022, 3); rod(g, leg(i, y + 3), leg((i + 1) % 4, y + 3), 0.028, 3); } }
  rod(g, [0, 0, 0], [0, H, 0], 0.03); g.box(0, H + 0.1, 0.1, 0.36, 0.4, 0.8);
  for (let i = 0; i < 18; i++) g.push(0, H + 0.1, 0.62, 0, 0, (i / 18) * Math.PI * 2).push(0, 1.05, 0, 0, 0.5).box(0, 0, 0, 0.27, 1.15, 0.02, { taper: [1.5, 1] }).pop().pop();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.2832, b = ((i + 1) / 9) * 6.2832; rod(g, [Math.cos(a) * 1.1, H + 0.1 + Math.sin(a) * 1.1, 0.64], [Math.cos(b) * 1.1, H + 0.1 + Math.sin(b) * 1.1, 0.64], 0.02, 3); }
  g.box(0, H + 0.1, -1, 0.05, 0.05, 1.6); g.mat(MAT.FLAT, RED).box(0, H + 0.15, -2.1, 0.03, 0.95, 1.1, { taper: [1, 0.75] });
  g.mat(MAT.FLAT, CONC).box(3.2, 0.3, 0.55, 0.9, 0.6, 0.12).box(3.2, 0.3, -4.55, 0.9, 0.6, 0.12).box(2.8, 0.3, -2, 0.1, 0.6, 5).box(3.6, 0.3, -2, 0.1, 0.6, 5); g.mat(MAT.FLAT, 0x3d5a5e).box(3.2, 0.24, -2, 0.7, 0.48, 5);
  g.mat(MAT.METAL, STEEL); rod(g, [0, 0.5, 0], [3.2, 0.62, 0.2], 0.04);
  return one(g);
}
/** Town entry board. */
function entry(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, TIMBER); for (const x of [-1.9, 1.9]) g.box(x, 1.5, -0.1, 0.18, 3.1, 0.18);
  g.mat(MAT.FLAT, WHITE).box(0, 2.15, 0, 4.6, 1.8, 0.05); g.mat(MAT.FLAT, GREEN).box(0, 2.15, 0.03, 4.46, 1.66, 0.03);
  text(g, 'MULGA WELL', 0, 2.25, 0.05, 0.5, WHITE); text(g, 'POP 61  UHF 5', 0, 1.6, 0.05, 0.34, 0xf0cf4a);
  g.mat(MAT.FLAT, 0xb9ad98); for (const [x, s] of [[-2.6, 0.32], [-1.3, 0.25], [-0.2, 0.34], [1, 0.26], [2.4, 0.33]]) g.sphere(x, 0.08, 0.5, s, s * 0.7, s, 6, 4);
  return one(g);
}
/** Roadhouse pylon, read from both directions along the highway. */
function pylon(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, CONC).box(0, 0.1, 0, 3.4, 0.5, 1); g.mat(MAT.METAL, STEEL); for (const x of [-1.25, 1.25]) g.box(x, 4.4, 0, 0.2, 8.8, 0.2);
  g.mat(MAT.FLAT, 0xd8902a).box(0, 7.9, 0, 3.6, 1.9, 0.3); g.mat(MAT.FLAT, WHITE).box(0, 5.6, 0, 3.2, 2.4, 0.26);
  for (const a of [0, Math.PI]) { g.push(0, 0, 0, 0, a); text(g, 'FUEL', 0, 7.35, 0.16, 1.1, WHITE); text(g, 'BEDS ICE', 0, 6.1, 0.14, 0.42, RED); text(g, 'LAST FUEL', 0, 5.35, 0.14, 0.38, BLACK); text(g, '284 KM', 0, 4.65, 0.14, 0.44, BLACK); g.pop(); }
  g.mat(MAT.METAL, GALV); rod(g, [1.25, 8.8, 0], [1.25, 12.4, 0], 0.035); yagi(g, 1.25, 11.6, 0.4, 1.6, 0.9, 6);
  return one(g);
}
/** The memorial: local stone, a bronze plate, a flagpole and a bench. */
function memorial(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, 0xb7ab98).box(0, 0.12, 0, 5, 0.36, 5).box(0, 0.42, 0, 3, 0.26, 3); g.mat(MAT.FLAT, 0x9c5a3c).box(0, 1.15, 0, 1.5, 1.2, 1.5, { taper: [0.88, 0.88] }); g.mat(MAT.FLAT, 0xc2b7a4).box(0, 3.15, 0, 0.85, 2.9, 0.85, { taper: [0.62, 0.62] }).box(0, 4.75, 0, 0.53, 0.32, 0.53, { taper: [0.05, 0.05] });
  g.mat(MAT.FLAT, 0x59432a).push(0, 1.2, 0.735, -0.075).box(0, 0, 0, 1, 0.75, 0.04); text(g, 'LEST WE', 0, 0.1, 0.025, 0.14, 0xe0c98a); text(g, 'FORGET', 0, -0.1, 0.025, 0.14, 0xe0c98a); g.mat(MAT.FLAT, 0xc9ae6e); for (const y of [-0.2, -0.26, -0.32]) g.box(0, y, 0.025, 0.7, 0.02, 0.01); g.pop();
  g.mat(MAT.FLAT, 0x4d6b3a).sphere(0.3, 0.62, 1.2, 0.3, 0.09, 0.3, 8, 4); g.mat(MAT.FLAT, RED); for (let i = 0; i < 7; i++) g.sphere(0.3 + Math.cos(i * 0.9) * 0.22, 0.7, 1.2 + Math.sin(i * 0.9) * 0.22, 0.055, 0.055, 0.055, 5, 3);
  g.mat(MAT.FLAT, WHITE); rod(g, [-3.4, 0, -1.5], [-3.4, 8, -1.5], 0.05, 6); g.sphere(-3.4, 8.05, -1.5, 0.1, 0.1, 0.1, 6, 4);
  g.mat(MAT.FLAT, 0x24407c).box(-2.75, 4.35, -1.5, 1.2, 0.65, 0.03);   // at half mast
  g.mat(MAT.FLAT, TIMBER).box(3.6, 0.46, 0.4, 0.45, 0.07, 1.8).box(3.82, 0.8, 0.4, 0.06, 0.35, 1.8); g.mat(MAT.METAL, STEEL).box(3.6, 0.22, -0.3, 0.4, 0.45, 0.07).box(3.6, 0.22, 1.1, 0.4, 0.45, 0.07);
  g.mat(MAT.FLAT, WHITE); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832; if (Math.sin(a) < 0.9) g.sphere(Math.cos(a) * 4.9, 0.08, Math.sin(a) * 4.9, 0.2, 0.15, 0.2, 5, 3); }
  return one(g);
}
/** Windsock in its ring of white tyres. Streams the way this map's wind blows once placed square. */
function windsock(): Model {
  const g = new Geo(), H = 7; g.mat(MAT.FLAT, WHITE); rod(g, [0, 0, 0], [0, H, 0], 0.07, 6); g.push(0, H - 0.25, 0, 0.22);
  for (let i = 0; i < 5; i++) g.mat(MAT.FLAT, i % 2 ? WHITE : 0xe0662a).cyl(0, 0, 0.5 + i * 0.68, 0.42 - i * 0.055, 0.365 - i * 0.055, 0.68, 'z', 10, false);
  g.pop(); g.mat(MAT.FLAT, WHITE); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; g.cyl(Math.cos(a) * 4.2, 0.1, Math.sin(a) * 4.2, 0.36, 0.36, 0.22, 'y', 8); }
  return one(g);
}
/** Fuel drums, some standing, one over, on a pallet. */
function drums(r: () => number): Model {
  const g = new Geo(), C = [0x2f5f86, RUST, 0xb8952e, 0x3f6b46, RUST]; g.mat(MAT.FLAT, 0x8f7a5a); for (const z of [-0.5, 0, 0.5]) g.box(0, 0.12, z, 1.5, 0.05, 0.3).box(0, 0.05, z, 1.5, 0.1, 0.09);
  const drum = (x: number, y: number, z: number, c: number) => { g.mat(MAT.FLAT, c).cyl(x, y + 0.44, z, 0.29, 0.29, 0.88, 'y', 10); for (const q of [0.3, 0.6]) g.cyl(x, y + q, z, 0.31, 0.31, 0.04, 'y', 10, false); };
  drum(-0.4, 0.14, -0.32, C[(r() * 5) | 0]); drum(0.3, 0.14, -0.3, C[(r() * 5) | 0]); drum(-0.1, 0.14, 0.33, C[(r() * 5) | 0]); drum(1.4, 0, 0.5, C[(r() * 5) | 0]); drum(1.55, 0, -0.35, RUST);
  g.mat(MAT.FLAT, BLUE).cyl(-1.4, 0.29, 0.4, 0.29, 0.29, 0.88, 'z', 10); g.mat(MAT.METAL, STEEL); rod(g, [0.3, 1, -0.3], [0.3, 1.5, -0.3], 0.04); g.box(0.3, 1.45, -0.15, 0.07, 0.07, 0.4);
  return one(g);
}
/** The mail plane: single engine, high wing, tied down. Nose along +Z. */
function plane(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, WHITE).box(0, 1.5, 0.6, 1.25, 1.35, 3, { bevel: 0.18 }).box(0, 1.35, 2.7, 1.05, 0.95, 1.4, { bevel: 0.2 });
  g.push(0, 1.55, -2.7, -Math.PI / 2).box(0, 0, 0, 1.15, 3.8, 1.1, { taper: [0.28, 0.35], shear: [0, 0.18] }).pop();   // tail cone
  g.mat(MAT.FLAT, BLUE); g.mirror(() => g.box(0.632, 1.3, 0.7, 0.02, 0.16, 2.9)); g.mat(MAT.GLASS, 0x25333a).push(0, 1.98, 2.13, -0.12).box(0, 0, 0, 1.08, 0.32, 0.05).pop(); g.mirror(() => g.box(0.632, 1.8, 0.75, 0.02, 0.42, 1.9));
  g.mat(MAT.FLAT, WHITE).box(0, 2.28, 0.75, 11, 0.17, 1.55, { bevel: 0.06 }); g.mat(MAT.FLAT, BLUE); g.mirror(() => g.box(5.2, 2.28, 0.75, 0.7, 0.19, 1.58)); g.mat(MAT.METAL, GALV); g.mirror(() => rod(g, [0.6, 1.0, 0.8], [2.7, 2.22, 0.8], 0.05));
  g.mat(MAT.FLAT, WHITE).box(0, 1.85, -4.35, 3.5, 0.08, 0.85).push(0, 2.6, -4.4).box(0, 0, 0, 0.09, 1.6, 1.2, { taper: [1, 0.6], shear: [0, -0.35] }).pop(); g.mat(MAT.FLAT, BLUE).box(0, 3.2, -4.68, 0.11, 0.42, 0.85);
  g.mat(MAT.FLAT, BLACK).box(0, 1.35, 3.62, 1.95, 0.17, 0.05, { rz: 0.5 }); g.mat(MAT.FLAT, RED).cyl(0, 1.35, 3.6, 0.17, 0.04, 0.4, 'z', 8);
  g.mat(MAT.METAL, STEEL); g.mirror(() => rod(g, [0.4, 1, 0.3], [1.2, 0.3, 0.3], 0.05)); rod(g, [0, 1, 2.8], [0, 0.3, 2.8], 0.05); g.mat(MAT.RUBBER, 0x1c1c1c); for (const [x, z] of [[-1.2, 0.3], [1.2, 0.3], [0, 2.8]]) g.cyl(x, 0.28, z, 0.28, 0.28, 0.17, 'x', 10);
  g.mat(MAT.METAL, STEEL); g.mirror(() => rod(g, [4.4, 2.2, 0.75], [4.9, 0, 0.6], 0.015, 3)); rod(g, [0, 2.4, 0.2], [0, 3, -0.1], 0.015, 3); rod(g, [0.3, 2.4, -0.1], [0, 3.2, -4.6], 0.01, 3);   // whip and HF wire
  return one(g);
}
/** A drum on a post at the end of the drive. The mail run is once a week. */
function mailbox(r: () => number): Model {
  const g = new Geo(), c = [0xd9c23a, WHITE, 0x7fa0a8][(r() * 3) | 0]; g.mat(MAT.FLAT, TIMBER).box(0, 0.6, 0, 0.16, 1.2, 0.16); g.mat(MAT.FLAT, c).cyl(0, 1.45, 0, 0.3, 0.3, 0.9, 'z', 10); g.mat(MAT.FLAT, BLACK).cyl(0, 1.45, 0.455, 0.25, 0.25, 0.02, 'z', 10);
  g.mat(MAT.FLAT, WHITE).box(0, 0.85, 0.12, 0.7, 0.26, 0.03); text(g, 'MAIL', 0, 0.77, 0.14, 0.15, BLACK); g.mat(MAT.METAL, STEEL).cyl(0.9, 0.42, 0.2, 0.2, 0.2, 0.84, 'y', 8);   // the gas bottle waiting for a swap
  return one(g);
}
/** Bough shed: tin roof on bush poles, table, benches, water drum. */
function shade(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, 0x6f5a43); for (const x of [-2.6, 2.6]) for (const z of [-1.8, 1.8]) rod(g, [x, 0, z], [x, z > 0 ? 2.9 : 2.5, z], 0.09, 6); rod(g, [-2.8, 2.9, 1.8], [2.8, 2.9, 1.8], 0.07); rod(g, [-2.8, 2.5, -1.8], [2.8, 2.5, -1.8], 0.07);
  g.push(0, 2.8, 0, -0.11); g.mat(MAT.METAL, 0xa7a49a).box(0, 0, 0, 6.2, 0.05, 4.4); g.mat(MAT.FLAT, RUST); for (const [x, z, w, d] of [[-1.8, 0.7, 1.1, 1.6], [1.4, -0.9, 0.8, 2], [2.4, 1.2, 0.7, 1]]) g.box(x, 0.03, z, w, 0.02, d); g.pop();
  g.mat(MAT.FLAT, 0x8a7352).box(0, 0.75, 0, 2.4, 0.07, 0.8); for (const z of [-0.8, 0.8]) g.box(0, 0.45, z, 2.4, 0.06, 0.3); g.mat(MAT.METAL, STEEL); for (const x of [-0.9, 0.9]) g.box(x, 0.36, 0, 0.07, 0.72, 0.6).box(x, 0.22, 0, 0.07, 0.07, 1.8);
  g.mat(MAT.FLAT, BLUE).cyl(2.1, 0.44, -1.1, 0.29, 0.29, 0.88, 'y', 10); g.mat(MAT.FLAT, WHITE).box(-0.5, 0.88, 0.1, 0.34, 0.2, 0.24).cyl(0.4, 0.84, -0.1, 0.05, 0.05, 0.11, 'y', 6).cyl(0.6, 0.84, 0.15, 0.05, 0.05, 0.11, 'y', 6);
  return one(g);
}
/** Stripped sedan, sitting on its rims since before anyone can remember. */
function hulk(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, RUST).box(0, 0.62, 0, 1.75, 0.5, 4.5, { bevel: 0.1 }).box(0, 0.92, -1.75, 1.6, 0.14, 1); g.mat(MAT.FLAT, 0x1b1512).box(0, 0.86, 1.6, 1.4, 0.03, 1.1); g.mat(MAT.FLAT, 0x2a1d16).box(0, 0.88, -0.2, 1.5, 0.04, 1.9);
  g.mat(MAT.FLAT, 0x8a5130).box(0, 1.42, -0.3, 1.4, 0.06, 1.5); g.mirror(() => { rod(g, [0.76, 0.88, 0.95], [0.66, 1.42, 0.4], 0.04); rod(g, [0.76, 0.88, -1.3], [0.66, 1.42, -1], 0.05); rod(g, [0.78, 0.88, -0.25], [0.67, 1.42, -0.25], 0.04); });
  g.push(0, 1.05, 2.05, -0.95).box(0, 0.5, 0, 1.55, 1.1, 0.04).pop(); g.mat(MAT.METAL, 0x5a4a40); for (const x of [-0.75, 0.75]) for (const z of [-1.4, 1.4]) g.cyl(x, 0.22, z, 0.22, 0.22, 0.18, 'x', 9);
  g.mat(MAT.FLAT, RUST).push(1.9, 0.1, -0.5, 0, 0.5).box(0, 0, 0, 0.9, 0.06, 1.1).pop(); g.mat(MAT.RUBBER, 0x232120).cyl(-1.7, 0.12, 1.2, 0.33, 0.33, 0.22, 'y', 10);
  return one(g);
}
/** Street-name blades. */
function blade(): Model {
  const g = new Geo(); g.mat(MAT.METAL, GALV); rod(g, [0, 0, 0], [0, 3.1, 0], 0.045, 6);
  for (const [t, y, a] of [['BORE RD', 2.9, 0], ['STRIP RD', 2.6, Math.PI / 2]] as [string, number, number][]) { g.push(0, y, 0, 0, a); g.mat(MAT.FLAT, GREEN).box(0.82, 0, 0, 1.6, 0.26, 0.035); text(g, t, 0.82, -0.08, 0.02, 0.17, WHITE); g.push(0, 0, 0, 0, Math.PI); text(g, t, -0.82, -0.08, 0.02, 0.17, WHITE); g.pop().pop(); }
  return one(g);
}

export const models: Record<string, (r: () => number) => Model> = {
  redcentre_mast: mast, redcentre_relay: relay, redcentre_aerial: aerial, redcentre_bore: bore, redcentre_entry: entry, redcentre_pylon: pylon, redcentre_memorial: memorial,
  redcentre_windsock: windsock, redcentre_drums: drums, redcentre_plane: plane, redcentre_mailbox: mailbox, redcentre_shade: shade, redcentre_hulk: hulk, redcentre_blade: blade,
};

export function dress(m: MapData, r: Rng): void {
  const W = N + 1, H = Math.PI / 2, P = Math.PI, UPWIND = Math.atan2(-m.env.wind[0], -m.env.wind[1]);
  const put = (k: string, x: number, z: number, a = 0, s = 1) => { m.props.push({ k, x, z, r: a, s }); };
  const own = (k: string, x: number, z: number, a = 0, s = 1) => put(`redcentre_${k}`, x, z, a, s);
  const both = (f: (X: (v: number) => number, Z: (v: number) => number, turn: number) => void) => { f(v => v, v => v, 0); f(v => SIZE - v, v => SIZE - v, P); };
  const fence = (k: Fence['k'], x0: number, z0: number, x1: number, z1: number) => { m.fences.push({ k, x0, z0, x1, z1 }); };
  const soft = (x: number, z: number) => { const s = m.surf[cellAt(x, z)]; return s === S.SAND || s === S.GRASS; };
  /** Wheel tracks: bare dirt through sand and spinifex. */
  const track = (...p: [number, number][]) => { for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], n = Math.ceil(dist(a[0], a[1], b[0], b[1]) / 2); for (let j = 0; j <= n; j++) { const x = a[0] + ((b[0] - a[0]) * j) / n, z = a[1] + ((b[1] - a[1]) * j) / n; if (soft(x, z)) m.surf[cellAt(x, z)] = S.DIRT; } } };
  /** Takes the trees off a patch and keeps the cover grid honest. */
  const clearTrees = (x: number, z: number, hx: number, hz: number) => {
    const gone = m.trees.filter(t => Math.abs(t.x - x) < hx && Math.abs(t.z - z) < hz); if (!gone.length) return; m.trees = m.trees.filter(t => !gone.includes(t));
    const cells = new Set(gone.map(t => cellAt(t.x, t.z))); for (const c of cells) m.treeD[c] = 0; for (const t of m.trees) { const c = cellAt(t.x, t.z); if (cells.has(c)) m.treeD[c] = Math.min(1, m.treeD[c] + (t.k === 4 ? 0.3 : 0.5)); }
  };
  const mean = (x: number, z: number, h: number) => { let y = 0, n = 0; for (let j = Math.ceil((z - h) / CELL); j * CELL <= z + h; j++) for (let i = Math.ceil((x - h) / CELL); i * CELL <= x + h; i++) { y += m.h[j * W + i]; n++; } return y / n; };
  const each = (x: number, z: number, h: number, f: (i: number, X: number, Z: number) => void) => { for (let j = Math.max(0, Math.ceil((z - h) / CELL)); j <= N && j * CELL <= z + h; j++) for (let i = Math.max(0, Math.ceil((x - h) / CELL)); i <= N && i * CELL <= x + h; i++) f(j * W + i, i * CELL, j * CELL); };
  const build = (kind: BuildingKind, x: number, z: number, rot: number, seed: number) => {
    const k = KINDS[kind], b = { x, z, w: k.w, d: k.d, h: k.h, rot, kind, seed }, [w, d] = extent(b), y = mean(x, z, Math.max(w, d) / 2);
    each(x, z, Math.max(w, d) / 2 + 12, (i, X, Z) => { const o = Math.max(Math.abs(X - x) - w / 2 - 2, Math.abs(Z - z) - d / 2 - 2), t = clamp(1 - o / 9, 0, 1); m.h[i] += clamp((y - m.h[i]) * t, -2.4, 2.4); });
    clearTrees(x, z, w / 2 + 3, d / 2 + 3); m.buildings.push(b);
  };

  // ---- the same for both sides: two outstations, two stock dams, station fences with holes in them
  both((X, Z, t) => {
    const q = t ? 2 : 0, seed = 4 + 30 * (5 + q);
    build('house', X(134), Z(186), (3 + q) % 4, seed); build('house', X(50), Z(200), (1 + q) % 4, seed + 60);
    own('aerial', X(144), Z(189), 0.6 + t); own('aerial', X(41), Z(203), 0.4 + t); own('drums', X(145), Z(180), 1 + t); own('hulk', X(38), Z(192), 0.7 + t); own('mailbox', X(116), Z(180), t - H); own('mailbox', X(64), Z(207), t + H);
    track([X(108), Z(176)], [X(122), Z(177)], [X(126), Z(192)]); track([X(68), Z(204)], [X(60), Z(196)]);
    // turkey-nest dam: a ring of pushed-up dirt, a windmill to fill it
    const x = X(200), z = Z(196), y = mean(x, z, 14); clearTrees(x, z, 14, 14);
    each(x, z, 22, (i, vx, vz) => { const d = Math.max(Math.abs(vx - x), Math.abs(vz - z)), a = clamp((22 - d) / 10, 0, 1), aim = y + (d < 5 ? -0.5 : d < 9 ? 1.2 : 0); m.h[i] += clamp((aim - m.h[i]) * a, -2.4, 2.4); });
    for (let c = -1; c <= 0; c++) for (let e = -1; e <= 0; e++) m.surf[cellAt(x + c * 4 + 2, z + e * 4 + 2)] = S.WATER;
    for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.2832, u = x + Math.cos(a) * 10, v = z + Math.sin(a) * 10; if (soft(u, v)) m.surf[cellAt(u, v)] = S.DIRT; }
    own('bore', X(212), Z(184), UPWIND + 0.05); own('bore', X(245), Z(180), UPWIND - 0.05); put('pump', X(209), Z(190), t); track([X(210), Z(192)], [X(222), Z(206)], [X(246), Z(212)]);
    own('hulk', X(108), Z(66), 0.5 + t); own('mailbox', X(343), Z(196), t - H); own('aerial', X(371), Z(181), 1.2 + t); own('aerial', X(378), Z(238), 0.3 + t); own('drums', X(332), Z(244), t); put('bale', X(222), Z(214), 0.2); put('bale', X(222), Z(218), 0.3);
    // out on the plain, one thing worth walking over to
    own('hulk', X(74), Z(136), 2 + t);
  });

  // ---- the highway: station fence down both sides, with holes where people could not be bothered finding the gate
  for (const s of [-1, 1]) {
    const zz = (v: number) => 320 + s * (v - 320), e = (v: number) => 112 - ((v - 120) / 112) * 20;
    for (const [a, b] of [[136, 150], [157, 172], [181, 201], [212, 228]]) for (const o of [-11, 11]) fence('wire', e(a) + o, zz(a), e(b) + o, zz(b));
    track([102, zz(154)], [126, zz(153)]); track([100, zz(153)], [70, zz(150)], [40, zz(172)]); if (s > 0) track([126, 153], [160, 148], [196, 178]);
    track([88, zz(206)], [68, zz(204)]);
  }
  own('entry', 149, 30, P - 0.28); own('entry', 126, 610, 0.28); own('blade', 109, 101);

  // ---- roadhouse
  own('pylon', 81, 304); own('mast', 28, 372); own('relay', 50, 364, 0.2); own('aerial', 127, 302, 0.9); own('aerial', 61, 384, 0.2); own('aerial', 124, 268, 2); own('aerial', 150, 367, -0.6); own('aerial', 78, 316, 1.2);
  own('shade', 130, 331, H); own('shade', 52, 324, H); own('drums', 78, 338, 0.4); own('drums', 53, 296, 1.9); own('drums', 78, 372, 0.6); own('hulk', 48, 272, 0.4); own('hulk', 44, 278, 1.1); own('blade', 104, 257); own('mailbox', 104, 266, -H); own('mailbox', 80, 386, H);
  for (const [k, x, z, a] of [['pallet', 78, 278, 0.3], ['pallet', 78, 281, 0.1], ['crate', 79, 284, 0.4], ['truck', 51, 285, 0.1], ['bin', 127, 322, H], ['bin', 127, 306, H], ['clothesline', 131, 356, 0.4]] as [string, number, number, number][]) put(k, x, z, a);
  fence('colorbond', 152, 288, 152, 312); fence('colorbond', 152, 318, 152, 344); fence('wire', 30, 262, 52, 262); fence('wire', 30, 262, 30, 292); fence('wire', 30, 300, 30, 330); track([20, 296], [34, 296], [48, 292]);

  // ---- airstrip
  own('plane', 523, 295, H + 0.12); own('plane', 523, 345, H - 0.1); own('windsock', 580, 186, 1.2); own('windsock', 580, 454, 1.2); own('mast', 594, 232); own('relay', 487, 328);
  own('drums', 575, 303, 0.3); own('drums', 575, 336, 1.4); own('drums', 514, 332, 2.2); own('shade', 515, 312, H); own('aerial', 497, 313, 0.5); own('aerial', 604, 298, 1); own('hulk', 606, 384, 0.6); own('hulk', 602, 390, 2);
  for (const [k, x, z, a] of [['pallet', 515, 302, 0.1], ['crate', 515, 305, 0.3], ['crate', 516, 307, 0.8], ['pallet', 515, 338, 0.2], ['truck', 488, 343, 0.1], ['bin', 514, 316, H], ['wagon', 490, 306, 0.1]] as [string, number, number, number][]) put(k, x, z, a);
  fence('wire', 536, 154, 578, 154); fence('wire', 536, 486, 552, 486); fence('wire', 560, 486, 578, 486); track([556, 496], [556, 480]); fence('wire', 612, 476, 612, 500);

  // ---- the community: one wide street, a memorial at the top of it, the store verandah where the phones work
  own('memorial', 381, 106); own('mast', 382, 82); own('relay', 389, 152, 0); own('shade', 440, 92); own('blade', 437, 135); own('blade', 518, 122); own('drums', 428, 145, 0.7); own('drums', 460, 118, 2); own('hulk', 541, 160, 0.8); own('hulk', 536, 167, 2.4); own('entry', 520, 181, 0.31);
  for (const [x, z, a] of [[496, 118, 0], [476, 116, 0], [454, 141, P], [474, 139, P], [494, 139, P], [456, 91, 0], [498, 91, 0]]) own('mailbox', x, z, a);
  for (const [x, z, a] of [[478, 103, 0.2], [498, 103, 0.8], [454, 154, 1], [491, 154, 2], [438, 76, 0.1], [479, 76, 1.8], [519, 76, 0.7], [462, 178, 0.6], [501, 178, 2.6], [437, 101, 1]]) own('aerial', x, z, a);
  for (const [k, x, z, a] of [['bin', 494, 141, P], ['clothesline', 508, 158, 0.3], ['clothesline', 472, 90, 0.2], ['pallet', 430, 147, 0.4], ['truck', 412, 138, H]] as [string, number, number, number][]) put(k, x, z, a);
  fence('picket', 374, 98, 390, 98); fence('wire', 397, 72, 436, 72); fence('wire', 397, 72, 397, 94); fence('wire', 536, 90, 536, 122); fence('wire', 536, 130, 536, 146); fence('colorbond', 438, 159, 452, 159);

  // ---- the station: bigger sheds, older rubbish
  own('mast', 262, 476); own('relay', 262, 496); own('shade', 206, 502); own('bore', 190, 452, UPWIND); own('drums', 196, 499, 0.4); own('drums', 163, 498, 1.6); own('drums', 170, 522, 2.2); own('hulk', 246, 542, 0.3); own('hulk', 252, 548, 1.9); own('hulk', 244, 552, 2.6); own('entry', 248, 523, H); own('blade', 124, 503); own('mailbox', 126, 524, -H);
  for (const [x, z, a] of [[214, 540, 0.3], [205, 566, 1], [165, 566, 2], [141, 562, 0.4], [141, 462, 1], [165, 460, 0.2]]) own('aerial', x, z, a);
  for (const [k, x, z, a] of [['wagon', 238, 560, 0.4], ['truck', 191, 520, H], ['pallet', 166, 524, 0.2], ['crate', 160, 500, 0.6], ['bale', 176, 524, 0.1], ['clothesline', 160, 456, 0.6], ['bin', 184, 553, P]] as [string, number, number, number][]) put(k, x, z, a);
  fence('wire', 126, 576, 160, 576); fence('wire', 168, 576, 214, 576); track([164, 562], [164, 590], [150, 610]); fence('wire', 126, 448, 126, 480); fence('wire', 126, 448, 188, 448);

  // everything small sits a touch off square
  for (const p of m.props) if (p.k === 'pallet' || p.k === 'crate' || p.k === 'redcentre_drums') p.r += r.range(-0.2, 0.2);
}
