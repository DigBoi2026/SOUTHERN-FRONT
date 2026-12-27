// Second dressing pass on Iron Country: the working end of a Pilbara ore town.
// West: truck go-line, workshops and the train loadout. East: the camp. North and south: Redgate, population 412, and two laydown yards.
import { Geo, MAT, type Model } from '../render/kit';
import { KINDS, S, type BuildingKind, type MapData } from '../sim/allmaps';
import { CELL, N, SIZE, cellAt, dist, type Rng } from '../sim/core';

export const budget = 3000;
type V = [number, number, number];
type R = () => number;
const YEL = 0xd2a02a, DKYEL = 0xa87d22, STEEL = 0x5b5f60, GALV = 0x9aa0a0, DARK = 0x222324, RUST = 0x7a4630, WHITE = 0xe6e2d6, CREAM = 0xd8cfb8, TIMBER = 0xa5875f, OLDWOOD = 0x6a5644, ORE = 0x7c3a22, CONC = 0xa39c8f, GREEN = 0x1f5a41, ORANGE = 0xc85a1e;
const one = (geo: Geo): Model => ({ parts: [{ name: 'hull', geo }] });

/** Square bar between two points. */
function bar(g: Geo, a: V, b: V, t: number, w = t) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(y / l), Math.atan2(x, z)).box(0, 0, 0, w, t, l).pop();
}

// Sign-writer's strokes on a grid 2 wide and 4 high: x0 y0 x1 y1 for each stroke.
const INK: Record<string, string> = {
  A: '0003 0314 1423 2320 0222', C: '2414 1403 0301 0110 1020', D: '0004 0414 1423 2321 2110 1000', E: '0004 0424 0212 0020', F: '0004 0424 0212', G: '2414 1403 0301 0110 1020 2022 2212',
  H: '0004 2024 0222', I: '1014', L: '0400 0020', M: '0004 0412 1224 2420', N: '0004 0420 2024', O: '0004 0424 2420 2000', P: '0004 0424 2422 2202', R: '0004 0424 2422 2202 1220',
  S: '2404 0402 0222 2220 2000', T: '0424 1014', V: '0410 1024', W: '0400 0012 1220 2024', Y: '0412 2412 1012', K: '0004 0224 0220', B: '0004 0414 1423 2312 1202 1221 2110 1000',
  1: '1014 1403', 2: '0424 2422 2202 0200 0020', 4: '0402 0222 2420', '-': '0222',
};
/** One line of text centred on x, facing +Z, letters h metres high. */
function text(g: Geo, s: string, x: number, y: number, z: number, h: number, color: number) {
  const u = h / 4, step = u * 3.1, t = u * 0.36; g.mat(MAT.FLAT, color);
  let ox = x - (s.length * step - u * 1.1) / 2;
  for (const ch of s) {
    for (const q of (INK[ch] ?? '').split(' ')) if (q) {
      const [a, b, c, d] = [...q].map(Number), dx = c - a, dy = d - b, l = Math.hypot(dx, dy), nx = (-dy / l) * t, ny = (dx / l) * t, ex = (dx / l) * t, ey = (dy / l) * t;
      const P = (px: number, py: number): V => [ox + px * u, y - h / 2 + py * u, z];
      const X0 = a * u - ex, Y0 = b * u - ey, X1 = c * u + ex, Y1 = d * u + ey, Q = (px: number, py: number) => P(px / u, py / u);
      g.quad(Q(X0 - nx, Y0 - ny), Q(X1 - nx, Y1 - ny), Q(X1 + nx, Y1 + ny), Q(X0 + nx, Y0 + ny));
    }
    ox += step;
  }
}
function pallet(g: Geo, y: number, w = 1.16) {
  g.mat(MAT.FLAT, TIMBER); for (let i = 0; i < 6; i++) g.box(-w / 2 + 0.07 + i * ((w - 0.14) / 5), y + 0.125, 0, 0.14, 0.025, w);
  g.mat(MAT.FLAT, 0x86694a); for (const z of [-w / 2 + 0.05, 0, w / 2 - 0.05]) g.box(0, y + 0.06, z, w, 0.1, 0.09);
}

// ---------------------------------------------------------------- train loadout. Track runs along Z under it, the belt climbs in from +X.
function loadout(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, CONC); for (const x of [-3.4, 3.4]) for (const z of [-3, 3]) g.box(x, -0.2, z, 1.2, 1.4, 1.2);
  g.mat(MAT.METAL, STEEL); for (const x of [-3.4, 3.4]) for (const z of [-3, 3]) g.box(x, 3.4, z, 0.4, 6.2, 0.4);
  for (const s of [-1, 1]) { bar(g, [s * 3.4, 0.8, -3], [s * 3.4, 6.2, 3], 0.16); bar(g, [s * 3.4, 0.8, 3], [s * 3.4, 6.2, -3], 0.16); g.box(0, 6.4, s * 3, 7.4, 0.5, 0.4).box(s * 3.4, 6.4, 0, 0.4, 0.5, 6.4); }
  g.mat(MAT.CORRUGATED, 0x9b8f7e).box(0, 9.4, 0, 6.2, 3.8, 5.6);                                     // surge bin
  g.push(0, 6.6, 0, Math.PI).mat(MAT.FLAT, 0x8a5a40).box(0, 0, 0, 6.2, 1.8, 5.6, { taper: [0.34, 0.34] }).pop().mat(MAT.METAL, RUST).box(0, 5.35, 0, 1.7, 0.9, 1.6);
  g.mat(MAT.FLAT, ORE).box(0, 7.62, 0, 6.26, 0.3, 5.66).mat(MAT.FLAT, YEL).box(0, 11.4, 0, 6.5, 0.2, 5.9);
  g.mat(MAT.CORRUGATED, 0x8c8172).box(1, 12.6, 0, 4.6, 2.3, 3.4).profile([[-1.9, 13.7], [1.9, 13.7], [0, 14.5]], 1, 4.9);        // head-drive house
  g.mat(MAT.FLAT, YEL); for (const s of [-1, 1]) { g.box(0, 12.4, s * 2.85, 6.4, 0.06, 0.06); for (let i = -3; i <= 3; i++) g.box(i, 11.95, s * 2.85, 0.05, 0.9, 0.05); }
  // belt gantry
  const A: V = [3, 12.3, 0], B: V = [25, 0.9, 0], at = (t: number, dy: number, z: number): V => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t + dy, z];
  g.mat(MAT.FLAT, YEL); for (const z of [-0.9, 0.9]) { bar(g, at(0, 0, z), at(1, 0, z), 0.16); bar(g, at(0, 1.4, z), at(1, 1.4, z), 0.12); for (let i = 0; i < 10; i++) { bar(g, at(i / 10, 0, z), at((i + 1) / 10, 1.4, z), 0.07); bar(g, at((i + 1) / 10, 0, z), at((i + 1) / 10, 1.4, z), 0.07); } }
  g.mat(MAT.RUBBER, 0x1b1a19); bar(g, at(0, 0.35, 0), at(1, 0.35, 0), 0.06, 1.2); g.mat(MAT.FLAT, ORE); bar(g, at(0, 0.45, 0), at(1, 0.45, 0), 0.16, 0.7);
  g.mat(MAT.CORRUGATED, 0x8a7f70); bar(g, at(0, 1.5, 0), at(0.86, 1.5, 0), 0.06, 2.1);
  g.mat(MAT.METAL, STEEL); for (const t of [0.32, 0.64]) { const p = at(t, 0, 0); for (const z of [-1, 1]) bar(g, [p[0], -1, z * 1.9], [p[0], p[1], z * 0.9], 0.24); g.box(p[0], p[1] * 0.5, 0, 0.14, 0.14, 2.9); }
  text(g, 'REDGATE', 0, 9.6, 2.83, 1.0, WHITE); g.push(0, 0, 0, 0, Math.PI); text(g, 'REDGATE', 0, 9.6, 2.83, 1.0, WHITE); g.pop();
  return one(g);
}

// ---------------------------------------------------------------- haul truck, about ten metres nose to tail. Cab is on the left (+X).
function haul(r: R): Model {
  const g = new Geo(), full = r() < 0.5;
  for (const s of [-1, 1]) { g.wheel(s * 2.35, 1.3, 2.75, 1.3, 0.95, DKYEL).wheel(s * 2.3, 1.3, -2.1, 1.3, 1.7, DKYEL); }
  g.mat(MAT.FLAT, DARK).box(0, 1.35, -2.1, 3.4, 0.6, 0.7).box(0, 1.6, 0.4, 1.7, 0.7, 7.4);
  g.mat(MAT.FLAT, YEL).box(0, 1.9, 4.3, 3.0, 1.9, 1.3, { bevel: 0.08 }).box(0, 3.0, 3.5, 5.7, 0.22, 3.0);   // nose, deck
  for (const s of [-1, 1]) g.box(s * 2.5, 2.35, 4.5, 0.85, 1.1, 0.3).box(s * 2.45, 2.9, 1.9, 1.0, 0.24, 0.8);
  g.mat(MAT.FLAT, DARK).box(0, 2.0, 4.97, 2.3, 1.4, 0.04).mat(MAT.LIGHT, 0xd8d2bd); for (const x of [-2.5, -1.35, 1.35, 2.5]) g.box(x, 1.25, 4.98, 0.3, 0.22, 0.06);
  g.mat(MAT.FLAT, YEL).box(1.6, 3.4, 3.3, 1.9, 0.6, 1.7).box(1.6, 4.72, 3.3, 2.0, 0.14, 1.9).mat(MAT.GLASS, 0x2b3a40).box(1.6, 4.17, 3.3, 1.8, 0.96, 1.6);
  g.mat(MAT.FLAT, YEL); for (const [x, z] of [[0.7, 4.1], [2.5, 4.1], [0.7, 2.5], [2.5, 2.5]]) g.box(x, 4.17, z, 0.12, 0.98, 0.12);
  g.mat(MAT.FLAT, 0x3b3e3f).box(-1.5, 3.65, 3.1, 1.5, 1.1, 1.3);                                     // air cleaners
  g.mat(MAT.FLAT, WHITE); for (const x of [-2.8, -0.9, 0.3, 2.8]) g.box(x, 3.6, 4.95, 0.05, 1.0, 0.05); g.box(-1, 4.1, 4.95, 3.7, 0.05, 0.05);
  for (let i = 0; i < 6; i++) g.box(0.4 + i * 0.32, 0.75 + i * 0.42, 5.12, 0.6, 0.05, 0.3); bar(g, [0.4, 1.7, 5.2], [2.1, 4.0, 5.2], 0.05);       // steps up the grille
  const tray = full ? 0xb98c2a : 0xc4962c;
  g.mat(MAT.FLAT, tray).profile([[-4.9, 3.15], [-4.7, 2.75], [1.4, 2.0], [1.95, 4.95], [4.7, 5.15], [4.7, 5.35], [1.7, 5.2], [1.2, 2.4]], 0, 5.6);
  for (const s of [-1, 1]) { g.profile([[-4.9, 3.1], [1.25, 2.3], [1.75, 5.1], [-4.6, 4.45]], s * 2.75, 0.14); g.color(DKYEL); for (let i = 0; i < 5; i++) { const z = -4.1 + i * 1.25; g.box(s * 2.88, 3.55 + i * 0.03, z, 0.16, 1.9 + i * 0.05, 0.2); } g.color(tray); }
  if (full) g.mat(MAT.FLAT, ORE).sphere(0, 3.7, -1.5, 2.6, 1.55, 3.0, 9, 5);
  g.mat(MAT.FLAT, 0xb9bdb8).box(0, 2.45, 4.98, 0.7, 0.3, 0.05); bar(g, [-2.9, 3.1, 4.6], [-2.9, 6.6, 4.6], 0.04); g.mat(MAT.FLAT, ORANGE).box(-2.9, 6.4, 4.4, 0.02, 0.4, 0.45); // whip flag, so light vehicles are seen
  return one(g);
}

// ---------------------------------------------------------------- forklift. Tines down and mast back is how you park one; this one was left mid-lift.
function forklift(): Model {
  const g = new Geo();
  for (const s of [-1, 1]) g.wheel(s * 0.52, 0.34, 0.72, 0.34, 0.24, WHITE).wheel(s * 0.48, 0.27, -0.78, 0.27, 0.2, WHITE);
  g.mat(MAT.FLAT, ORANGE).box(0, 0.62, 0.02, 1.08, 0.5, 1.5, { bevel: 0.04 }).mat(MAT.FLAT, 0x34373a).box(0, 0.75, -0.92, 1.1, 0.85, 0.5, { bevel: 0.1 });
  g.mat(MAT.FABRIC, 0x1d1d1e).box(0, 1.0, -0.28, 0.5, 0.16, 0.5).box(0, 1.28, -0.52, 0.48, 0.5, 0.12).mat(MAT.FLAT, DARK).box(0, 1.12, 0.4, 0.07, 0.6, 0.07, { rx: -0.4 }).cyl(0, 1.42, 0.26, 0.17, 0.17, 0.03, 'y', 9);
  g.mat(MAT.FLAT, 0x34373a); for (const s of [-1, 1]) { bar(g, [s * 0.5, 0.86, 0.72], [s * 0.46, 2.08, 0.34], 0.06); bar(g, [s * 0.5, 1.1, -0.9], [s * 0.46, 2.08, -0.62], 0.06); } for (let i = 0; i < 6; i++) g.box(0, 2.1, -0.6 + i * 0.19, 1.0, 0.04, 0.05);
  g.mat(MAT.LIGHT, 0xd98a1e).cyl(0.36, 2.2, -0.55, 0.06, 0.05, 0.14, 'y', 7).mat(MAT.FLAT, 0xc02a20).cyl(-0.38, 1.25, -0.9, 0.07, 0.07, 0.4, 'y', 7);
  g.mat(MAT.METAL, 0x2b2d2f); for (const s of [-1, 1]) g.box(s * 0.33, 1.3, 1.06, 0.09, 2.3, 0.14).box(s * 0.24, 1.45, 1.1, 0.07, 2.2, 0.1); g.box(0, 2.42, 1.06, 0.75, 0.08, 0.12).cyl(0, 1.2, 1.02, 0.05, 0.05, 1.9, 'y', 6);
  g.box(0, 0.95, 1.18, 0.95, 0.09, 0.05).box(0, 1.35, 1.18, 0.95, 0.09, 0.05); for (const s of [-1, 1]) g.box(s * 0.25, 1.05, 1.24, 0.1, 0.72, 0.05).box(s * 0.25, 0.7, 1.75, 0.1, 0.04, 1.05);
  g.push(0, 0.66, 1.84); pallet(g, 0); g.mat(MAT.FLAT, 0xb9b2a0); for (let i = 0; i < 3; i++) for (const x of [-0.28, 0.28]) g.box(x + (i % 2) * 0.02, 0.23 + i * 0.17, 0, 0.5, 0.16, 1.0, { bevel: 0.05 }); g.pop();
  return one(g);
}

// ---------------------------------------------------------------- cantilever rack with pipe and angle iron, lengths along Z
function rack(r: R): Model {
  const g = new Geo(), L = 6.4;
  g.mat(MAT.FLAT, 0x2f5f86); for (const z of [-2.2, 0, 2.2]) { g.box(0, 1.5, z, 0.2, 3.0, 0.24).box(0, 0.08, z, 2.6, 0.16, 0.24); for (const y of [1.05, 2.05]) g.box(0, y, z, 2.4, 0.12, 0.14); }
  g.box(0, 2.9, 0, 0.1, 0.12, 4.4); for (const s of [-1, 1]) for (const [k, y] of [0.16, 1.11, 2.11].entries()) {
    const rad = [0.17, 0.11, 0.07][k], n = Math.floor(0.95 / (rad * 2.05)), c = [RUST, 0x6d6f6c, 0xb0b4b2][(k + (s > 0 ? 1 : 0)) % 3];
    if (r() < 0.12) continue; for (let row = 0; row < (k === 0 ? 2 : 1 + Math.floor(r() * 2)); row++) for (let i = 0; i < n - row; i++) g.mat(MAT.METAL, c).cyl(s * (0.16 + rad + (i + row * 0.5) * rad * 2.05), y + rad + row * rad * 1.75, (r() - 0.5) * 0.7, rad, rad, L - r() * 0.8, 'z', 6);
  }
  return one(g);
}

// ---------------------------------------------------------------- pallets: one wrapped load, one of bags, and the pile of empties nobody returns
function stack(r: R): Model {
  const g = new Geo(), v = r();
  pallet(g, 0); if (v < 0.4) { g.mat(MAT.FLAT, 0xa9aea6).box(0, 0.75, 0, 1.12, 1.2, 1.1, { bevel: 0.05 }).mat(MAT.FLAT, [0x2f5f86, RUST, GREEN][Math.floor(r() * 3)]).box(0, 0.75, 0, 1.13, 0.4, 1.11).mat(MAT.FLAT, WHITE).box(0.2, 1.05, 0.56, 0.24, 0.3, 0.01); }
  else { g.mat(MAT.FLAT, 0xbdb39c); for (let y = 0; y < 5; y++) for (const a of [-0.28, 0.28]) g.box(y % 2 ? 0 : a, 0.21 + y * 0.15, y % 2 ? a : 0, y % 2 ? 1.05 : 0.52, 0.15, y % 2 ? 0.52 : 1.05, { bevel: 0.04 }); }
  g.push(1.55, 0, 0.1, 0, (r() - 0.5) * 0.3); const n = 5 + Math.floor(r() * 5); for (let i = 0; i < n; i++) g.push((r() - 0.5) * 0.1, i * 0.138, (r() - 0.5) * 0.1, 0, (r() - 0.5) * 0.12), pallet(g, 0), g.pop(); g.pop();
  return one(g);
}

// ---------------------------------------------------------------- crib room: a transportable hut, awning, table. Stumps run deep for sloping ground. Door faces +Z.
function crib(r: R): Model {
  const g = new Geo(), W = 7.2, D = 3, c = r() < 0.5 ? CREAM : 0xc9c6b6;
  g.mat(MAT.FLAT, CONC); for (const x of [-3.2, 0, 3.2]) for (const z of [-1.2, 1.2]) g.box(x, -0.3, z, 0.4, 1.4, 0.4);
  g.mat(MAT.CORRUGATED, c).box(0, 1.75, 0, W, 2.6, D).mat(MAT.FLAT, 0x6f7a72).box(0, 0.5, 0, W + 0.06, 0.16, D + 0.06).mat(MAT.CORRUGATED, 0xb5b3a8).box(0, 3.12, 0.05, W + 0.4, 0.12, D + 0.5);
  g.mat(MAT.FLAT, 0x4f6b63).box(-0.4, 1.55, D / 2 + 0.02, 0.86, 2.0, 0.05).mat(MAT.WINDOW, 0x3a4a50); for (const x of [-2.4, 1.5, 2.8]) g.box(x, 1.95, D / 2 + 0.02, 0.95, 0.75, 0.05); g.mat(MAT.FLAT, WHITE); for (const x of [-2.4, 1.5, 2.8]) g.box(x, 1.53, D / 2 + 0.05, 1.05, 0.06, 0.08);
  g.mat(MAT.FLAT, 0xcdd0cc).box(-2.2, 1.7, -D / 2 - 0.25, 0.8, 0.6, 0.45).box(2.2, 1.7, -D / 2 - 0.25, 0.8, 0.6, 0.45).mat(MAT.FLAT, DARK).box(-2.2, 1.7, -D / 2 - 0.485, 0.5, 0.45, 0.02).box(2.2, 1.7, -D / 2 - 0.485, 0.5, 0.45, 0.02);
  g.mat(MAT.TIMBER, OLDWOOD).box(-0.4, 0.42, D / 2 + 0.55, 1.4, 0.1, 1.0).box(-0.4, 0.2, D / 2 + 1.2, 1.4, 0.1, 0.35);
  g.mat(MAT.METAL, GALV); for (const x of [-3.4, 0.3, 3.4]) g.box(x, 1.35, D / 2 + 2.6, 0.08, 2.7, 0.08); g.mat(MAT.CORRUGATED, GREEN); bar(g, [0, 2.98, D / 2], [0, 2.7, D / 2 + 2.8], 0.05, W);
  g.push(2.1, 0, D / 2 + 1.5); g.mat(MAT.TIMBER, 0x8a7355).box(0, 0.74, 0, 1.9, 0.06, 0.75); for (const z of [-0.65, 0.65]) g.box(0, 0.44, z, 1.9, 0.05, 0.26); for (const x of [-0.7, 0.7]) g.box(x, 0.38, 0, 0.08, 0.72, 0.6).box(x, 0.38, 0, 0.07, 0.07, 1.4);
  g.mat(MAT.FLAT, 0xb8322a).box(-0.4, 0.93, 0, 0.45, 0.32, 0.28).mat(MAT.FLAT, WHITE).box(-0.4, 1.11, 0, 0.47, 0.06, 0.3).cyl(0.35, 0.83, 0.15, 0.04, 0.04, 0.11, 'y', 7).cyl(0.6, 0.83, -0.1, 0.04, 0.04, 0.11, 'y', 7).mat(MAT.FLAT, YEL).sphere(0.05, 0.84, 0.15, 0.14, 0.1, 0.17, 8, 4); g.pop();   // esky, two mugs, a hard hat
  g.mat(MAT.FLAT, 0x3b6d4c).cyl(-2.6, 0.45, D / 2 + 1.7, 0.29, 0.29, 0.9, 'y', 9);
  return one(g);
}

// ---------------------------------------------------------------- town entry sign, blank-backed, facing +Z
function town(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, 0x8a4a30); for (const x of [-2.5, 2.5]) g.box(x, 1.4, 0, 0.55, 3.2, 0.55, { taper: [0.85, 0.85] }); g.mat(MAT.BLUESTONE, 0x8b5a42).box(0, 0.3, 0, 5.8, 0.7, 0.8);
  g.mat(MAT.FLAT, GREEN).box(0, 1.95, 0, 4.6, 1.7, 0.1).mat(MAT.FLAT, WHITE).box(0, 2.83, 0, 4.7, 0.07, 0.13).box(0, 1.08, 0, 4.7, 0.07, 0.13);
  text(g, 'REDGATE', 0, 2.3, 0.06, 0.66, WHITE); text(g, 'TOWN OF 412', 0, 1.65, 0.06, 0.26, 0xe2b84a); text(g, 'ARRIVE ALIVE', 0, 1.29, 0.06, 0.19, WHITE);
  g.mat(MAT.FLAT, YEL); for (let i = 0; i < 3; i++) g.box(-1.9 + i * 0.14, 0.78, 0.3, 0.1, 0.18 + i * 0.05, 0.1);
  return one(g);
}

// ---------------------------------------------------------------- gate board at each yard: the number is changed by hand
function board(): Model {
  const g = new Geo();
  g.mat(MAT.METAL, GALV); for (const x of [-1.05, 1.05]) g.box(x, 1.3, -0.05, 0.08, 2.7, 0.08);
  g.mat(MAT.FLAT, WHITE).box(0, 1.85, 0, 2.4, 1.6, 0.05).mat(MAT.FLAT, GREEN).box(0, 2.48, 0.005, 2.4, 0.36, 0.05); text(g, 'SAFE DAYS', 0, 2.48, 0.035, 0.22, WHITE);
  g.mat(MAT.FLAT, DARK).box(0, 1.93, 0.01, 1.3, 0.58, 0.05); text(g, '214', 0, 1.93, 0.04, 0.42, YEL); text(g, 'HARD HATS ON', 0, 1.42, 0.03, 0.17, DARK); text(g, 'FORKS HAVE RIGHT', 0, 1.17, 0.03, 0.13, 0xb3261c);
  return one(g);
}

// ---------------------------------------------------------------- war memorial: granite, flagpole, whitewashed kerb and one wreath
function memorial(): Model {
  const g = new Geo();
  g.mat(MAT.CONCRETE, 0xb3aa9b).box(0, 0.05, 0, 6.4, 0.5, 6.4).box(0, 0.42, 0, 3.4, 0.26, 3.4).box(0, 0.68, 0, 2.5, 0.26, 2.5);
  g.mat(MAT.FLAT, 0x948b80).box(0, 1.5, 0, 1.5, 1.4, 1.5, { bevel: 0.04 }).color(0xa69c8f).box(0, 2.28, 0, 1.75, 0.18, 1.75).color(0x948b80).box(0, 4.0, 0, 1.0, 3.3, 1.0, { taper: [0.68, 0.68] }).box(0, 5.85, 0, 0.68, 0.45, 0.68, { taper: [0.05, 0.05] });
  g.mat(MAT.FLAT, 0x3b3225).box(0, 1.5, 0.76, 1.24, 1.02, 0.03); text(g, 'LEST', 0, 1.8, 0.78, 0.2, 0xd6b566); text(g, 'WE', 0, 1.5, 0.78, 0.2, 0xd6b566); text(g, 'FORGET', 0, 1.2, 0.78, 0.2, 0xd6b566);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.mat(MAT.FLAT, i % 3 ? 0x3c5a34 : 0xb02a22).box(0.92 + Math.cos(a) * 0.24, 1.12 + Math.sin(a) * 0.24, 0.95, 0.15, 0.15, 0.1); }
  g.mat(MAT.FLAT, WHITE); for (const s of [-1, 1]) { g.box(s * 3.1, 0.36, 0, 0.18, 0.16, 6.4).box(s * 2, 0.36, 3.1, 2.4, 0.16, 0.18); } g.box(0, 0.36, -3.1, 6.4, 0.16, 0.18);
  g.mat(MAT.METAL, 0xc9ccc8).cyl(-2.4, 4.2, -2.3, 0.06, 0.035, 8.2, 'y', 7).mat(MAT.FLAT, 0xd6b566).sphere(-2.4, 8.35, -2.3, 0.1, 0.1, 0.1, 6, 4);
  g.mat(MAT.TIMBER, 0x7d6448).box(2.3, 0.72, -1.2, 0.45, 0.07, 1.9).mat(MAT.FLAT, DARK).box(2.3, 0.5, -1.9, 0.35, 0.42, 0.07).box(2.3, 0.5, -0.5, 0.35, 0.42, 0.07);
  return one(g);
}

// ---------------------------------------------------------------- worn-out haul tyres, taller than the person who parked beside them
function tyres(r: R): Model {
  const g = new Geo(), lay = (x: number, y: number, z: number, k: number) => { g.mat(MAT.RUBBER, 0x1d1c1c).cyl(x, y, z, 1.2 * k, 1.3 * k, 0.4, 'y', 14, false).cyl(x, y + 0.4, z, 1.3 * k, 1.2 * k, 0.4, 'y', 14, false); g.mat(MAT.FLAT, 0x353130); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832, b = ((i + 1) / 14) * 6.2832, P = (q: number, rr: number): V => [x + Math.sin(q) * rr, y + 0.6, z + Math.cos(q) * rr]; g.quad(P(a, 0.66 * k), P(a, 1.2 * k), P(b, 1.2 * k), P(b, 0.66 * k)); } g.mat(MAT.FLAT, 0x5a3322).cyl(x, y + 0.42, z, 0.68 * k, 0.68 * k, 0.3, 'y', 10); };
  lay(0, 0.2, 0, 1); lay(0.12, 1.0, 0.08, 1); if (r() < 0.6) lay(-0.08, 1.8, -0.05, 0.97); lay(2.7, 0.2, 0.35, 1);
  g.push(-1.6, 1.2, 0.5, 0, 0, 0.24).mat(MAT.RUBBER, 0x1d1c1c).cyl(0, 0, 0, 1.28, 1.28, 0.75, 'x', 14).mat(MAT.FLAT, 0x5a3322).cyl(0, 0, 0, 0.66, 0.66, 0.78, 'x', 10).pop();
  return one(g);
}

// ---------------------------------------------------------------- drums on a bunded pallet, and a bulk oil cube
function drums(r: R): Model {
  const g = new Geo(), col = [0x2d5a86, 0x2d5a86, 0xb3402a, 0x3a3d3e, YEL];
  g.mat(MAT.FLAT, YEL).box(0, 0.12, 0, 1.4, 0.24, 1.4); for (const x of [-0.33, 0.33]) for (const z of [-0.33, 0.33]) { const c = col[Math.floor(r() * 5)]; g.mat(MAT.FLAT, c).cyl(x, 0.68, z, 0.29, 0.29, 0.88, 'y', 10).mat(MAT.METAL, STEEL).cyl(x, 0.56, z, 0.305, 0.305, 0.04, 'y', 10, false).cyl(x, 0.84, z, 0.305, 0.305, 0.04, 'y', 10, false); }
  g.push(1.6, 0, 0.1, 0, 0.12); pallet(g, 0); g.mat(MAT.FLAT, 0xd3d5cb).box(0, 0.7, 0, 1.0, 1.05, 1.0, { bevel: 0.07 }).mat(MAT.FLAT, 0x4c3a22).box(0, 0.45, 0, 1.01, 0.5, 1.01, { bevel: 0.07 }).mat(MAT.METAL, GALV);
  for (const s of [-1, 1]) { for (let i = -2; i <= 2; i++) g.box(i * 0.25, 0.7, s * 0.53, 0.03, 1.1, 0.03).box(s * 0.53, 0.7, i * 0.25, 0.03, 1.1, 0.03); for (const y of [0.4, 0.8, 1.23]) g.box(0, y, s * 0.53, 1.08, 0.03, 0.03).box(s * 0.53, y, 0, 0.03, 0.03, 1.08); } g.pop();
  g.push(-1.3, 0.29, 0.6, 0, 0.7).mat(MAT.FLAT, 0x3a3d3e).cyl(0, 0, 0, 0.29, 0.29, 0.88, 'z', 10).pop();
  return one(g);
}

// ---------------------------------------------------------------- real estate board, listed a while
function forsale(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, WHITE); for (const x of [-0.85, 0.85]) g.box(x, 1.0, 0, 0.09, 2.2, 0.09);
  g.box(0, 1.5, 0.06, 1.9, 1.25, 0.03).mat(MAT.FLAT, 0x2c4f7c).box(0, 1.9, 0.065, 1.9, 0.45, 0.03); text(g, 'FOR SALE', 0, 1.9, 0.085, 0.27, WHITE); text(g, 'FOUR BED', 0, 1.34, 0.08, 0.13, DARK); text(g, 'SHED', 0, 1.15, 0.08, 0.13, DARK); text(g, 'NO OFFERS', 0, 0.97, 0.08, 0.11, 0x8a857a);
  g.push(0, 1.62, 0.1, 0, 0, 0.12).mat(MAT.FLAT, 0xb3261c).box(0, 0.02, 0, 1.75, 0.24, 0.01); text(g, 'STILL HERE', 0, 0.02, 0.012, 0.15, WHITE); g.pop();
  return one(g);
}

// ---------------------------------------------------------------- street-name blades, readable from both sides
function blade(): Model {
  const g = new Geo(); g.mat(MAT.METAL, GALV).cyl(0, 1.5, 0, 0.035, 0.035, 3.2, 'y', 7);
  const arm = (y: number, a: number, s: string, w: number) => { g.push(0, y, 0, 0, a); g.mat(MAT.FLAT, WHITE).box(w / 2 + 0.05, 0, 0, w, 0.22, 0.025); text(g, s, w / 2 + 0.05, 0, 0.015, 0.13, 0x17396b); g.push(w / 2 + 0.05, 0, 0, 0, Math.PI); text(g, s, 0, 0, 0.015, 0.13, 0x17396b); g.pop().pop(); };
  arm(2.95, 0, 'HEMATITE ST', 1.35); arm(2.7, Math.PI / 2, 'RAILWAY TCE', 1.35);
  return one(g);
}

// ---------------------------------------------------------------- sleepers and rail left by the track gang, lengths along Z
function sleepers(r: R): Model {
  const g = new Geo();
  for (let y = 0; y < 4; y++) for (let i = 0; i < 6 - (y === 3 ? 3 : 0); i++) { const c = 0x9a9488 - Math.floor(r() * 3) * 0x0a0a0a; g.mat(MAT.FLAT, c); if (y % 2) g.box(0, 0.12 + y * 0.22, -1.05 + i * 0.42, 2.5, 0.2, 0.25); else g.box(-1.05 + i * 0.42, 0.12 + y * 0.22, 0, 0.25, 0.2, 2.5); }
  g.mat(MAT.METAL, RUST); for (let i = 0; i < 4; i++) { const x = 1.9 + i * 0.24; g.box(x, 0.1, 0.6, 0.15, 0.03, 9.5).box(x, 0.17, 0.6, 0.03, 0.12, 9.5).box(x, 0.24, 0.6, 0.08, 0.04, 9.5); }
  g.mat(MAT.FLAT, ORANGE); for (const [x, z] of [[-1.9, 1.3], [-1.7, -1.2]]) g.box(x, 0.02, z, 0.36, 0.05, 0.36).cyl(x, 0.35, z, 0.14, 0.03, 0.62, 'y', 8);
  return one(g);
}

export const models: Record<string, (r: R) => Model> = {
  ironcountry_loadout: loadout, ironcountry_haul: haul, ironcountry_forklift: forklift, ironcountry_rack: rack, ironcountry_stack: stack, ironcountry_crib: crib, ironcountry_town: town, ironcountry_board: board,
  ironcountry_memorial: memorial, ironcountry_tyres: tyres, ironcountry_drums: drums, ironcountry_forsale: forsale, ironcountry_blade: blade, ironcountry_sleepers: sleepers,
};

export function dress(m: MapData, r: Rng): void {
  const M = (k: string) => (models[`ironcountry_${k}`] ? `ironcountry_${k}` : k), PI = Math.PI;
  const foot = (x: number, z: number, pad: number) => m.buildings.some(b => { const w = b.rot % 2 ? b.d : b.w, d = b.rot % 2 ? b.w : b.d; return Math.abs(x - b.x) < w / 2 + pad && Math.abs(z - b.z) < d / 2 + pad; });
  /** Clear scrub out from under something. The cover the scrub gave goes with it, so nothing hides behind a bush that is not there. */
  const clear = (x: number, z: number, rad: number) => { m.trees = m.trees.filter(t => { if (dist(t.x, t.z, x, z) > rad) return true; const i = cellAt(t.x, t.z); m.treeD[i] = Math.max(0, m.treeD[i] - (t.k === 4 ? 0.3 : 0.5)); return false; }); };
  /** rad: how much room it needs from walls, roads and capture circles. */
  const put = (k: string, x: number, z: number, a: number, rad = 1.6) => {
    const sealed = [[0, 0], [rad, 0], [-rad, 0], [0, rad], [0, -rad]].some(([dx, dz]) => m.surf[cellAt(x + dx, z + dz)] === S.ASPHALT);
    if (sealed || foot(x, z, rad) || m.points.some(p => p.circles.some(c => dist(x, z, c.x, c.z) < c.r + rad * 0.6))) return;
    clear(x, z, rad + 0.8); m.props.push({ k: M(k), x, z, r: a });
  };
  /** The same thing for both sides, turned half a circle. */
  const twin = (k: string, x: number, z: number, a: number, rad = 1.6) => { put(k, x, z, a, rad); put(k, SIZE - x, SIZE - z, a + PI, rad); };
  const paint = (s: number, x0: number, z0: number, x1: number, z1: number) => { for (let z = z0 + CELL / 2; z < z1; z += CELL) for (let x = x0 + CELL / 2; x < x1; x += CELL) for (const [X, Z] of [[x, z], [SIZE - x, SIZE - z]]) { const i = cellAt(X, Z); if (m.surf[i] === S.SAND || m.surf[i] === S.DIRT) m.surf[i] = s; } };
  const fence2 = (x0: number, z0: number, x1: number, z1: number) => { m.fences.push({ k: 'wire', x0, z0, x1, z1 }, { k: 'wire', x0: SIZE - x0, z0: SIZE - z0, x1: SIZE - x1, z1: SIZE - z1 }); };
  const j = (v: number) => r.range(-v, v);

  // Ore stockpile under the loadout belt, and its opposite number in the camp's borrow pit. Both are real ground, so both hide a vehicle the same way.
  for (let z = 0; z <= N; z++) for (let x = 0; x <= N; x++) { const X = x * CELL, Z = z * CELL, d = Math.min(dist(X, Z, 168, 334), dist(X, Z, SIZE - 168, SIZE - 334)); if (d < 14) { const t = 1 - d / 14; m.h[z * (N + 1) + x] += 2.4 * t * t * (3 - 2 * t); } }
  for (let z = 322; z < 348; z += 4) for (let x = 154; x < 184; x += 4) if (dist(x, z, 168, 334) < 13) paint(S.DIRT, x - (x % 4), z - (z % 4), x - (x % 4) + 4, z - (z % 4) + 4);
  put('loadout', 166.5, 362.2, 1.53, 4); clear(168, 340, 12);

  // Two laydown yards, one behind each side, on the flat behind the big sheds. Fenced, with the hole everyone actually drives through.
  paint(S.CONCRETE, 116, 144, 160, 184);
  fence2(114, 188, 134, 188); fence2(146, 188, 164, 188); fence2(164, 188, 164, 172); fence2(164, 160, 164, 142); fence2(114, 188, 114, 142);
  for (let i = 0; i < 4; i++) twin('rack', 120 + i * 6.5, 178, 0, 2);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) twin('stack', 121 + i * 5 + j(0.3), 151 + k * 5 + j(0.3), r.chance(0.5) ? 0 : PI / 2);
  for (let i = 0; i < 3; i++) twin('container', 158, 149 + i * 3.1 + (i > 1 ? 14 : 0), PI / 2 + j(0.05), 2);
  twin('forklift', 144, 158, -1.9); twin('drums', 153, 178, 0.2); twin('drums', 149, 180, 1.4); twin('board', 137, 190, 0); twin('light', 162, 186, 2.4, 0.5); twin('light', 116, 146, -0.8, 0.5); twin('tyres', 147, 168, 0.6, 2.5); twin('ute', 140, 197, 1.2, 2); twin('bin', 134, 146, 0, 1);

  // West: the go-line. Trucks nose out, evenly spaced, the way the supervisor likes them.
  for (let i = 0; i < 4; i++) put('haul', 46 + i * 9.5, 326 + j(0.4), i === 2 ? 0.08 : 0, 4);
  for (let i = 0; i < 5; i++) put('light', 40 + i * 10, 318, PI / 2, 0.5);
  put('tyres', 74, 300, 0.4, 2.6); put('tyres', 68, 293, 2.1, 2.6); put('tyres', 76, 291, 4.2, 2.6);
  put('crib', 152, 312, 0, 3); put('crib', 70, 272, PI / 2, 3); put('board', 104, 262, PI, 1); put('forklift', 90, 306, 0.5); put('drums', 82, 304, 1.57); put('drums', 94, 331, 0.1); put('drums', 116, 324, 0);
  for (let i = 0; i < 5; i++) put('stack', 87 + i * 4.2, 337 + j(0.4), 0, 1.5);
  put('rack', 158, 292, 0, 2); put('rack', 164, 293, 0, 2); put('stack', 104, 304, 0.2); put('ute', 146, 326, 0.3, 2); put('ute', 143, 312, 0.1, 2); put('car', 148, 338, 1.5, 2); put('truck', 74, 340, 1.4, 3);

  // East: the camp. Two rows of huts with a path between, a shared table each, everyone's ute out the front.
  for (let i = 0; i < 5; i++) { put('crib', 581, 286 + i * 13, PI / 2, 3); put('crib', 604, 286 + i * 13, -PI / 2, 3); if (i % 2 === 0) put(r.pick(['ute', 'ute', 'car']), 572, 290 + i * 13, PI / 2 + j(0.1), 2); }
  for (const z of [280, 306, 332]) put('light', 592.5, z, 0, 0.5);
  put('caravan', 573, 356, 0.4, 2.5); put('clothesline', 612, 292, 0.3); put('clothesline', 612, 318, 0.2); put('goal', 592, 366, PI, 2); put('bin', 588, 283, 0, 1); put('bin', 588, 309, 0, 1); put('bin', 597, 322, 0, 1); put('board', 534, 402, 0, 1);
  put('haul', 482, 322, 2.6, 4); put('tyres', 484, 288, 1, 2.6); put('forklift', 556, 303, 2.4); for (let i = 0; i < 4; i++) put('stack', 536 + i * 4.3, 309 + j(0.4), 0, 1.5); put('drums', 566, 308, 0.4); put('rack', 562, 330, 0, 2);

  // Rail: a loaded rake on the south spur, sleepers dropped where the gang will want them.
  for (let i = 0; i < 4; i++) put('wagon', 276.4 - i * 2.75, 440 + i * 15.1, -0.18, 2.4);
  put('sleepers', 214, 372, 1.52, 2.4); put('sleepers', 60, 366, 1.55, 2.4); put('sleepers', 282, 452, -0.18, 2.4); put('sleepers', 262, 505, -0.18, 2.4); put('blade', 262, 398, 2.4, 1);

  // Pit floor: a crib hut and gear at the edge of the bowl on each side, clear of the circles.
  twin('crib', 254, 276, 0.3, 3); twin('drums', 268, 302, 0.6); twin('stack', 264, 330, 1.2); twin('stack', 268, 334, 0.2); twin('forklift', 274, 326, 2.2); twin('tyres', 262, 316, 0.5, 2.6); twin('light', 258, 296, 0, 0.5); twin('light', 258, 344, 0, 0.5); twin('rack', 254, 306, 0.1, 2);

  // Redgate. A milk bar on the main street at each end of town, and the memorial on the only grass anybody waters.
  for (const [x, z, rot] of [[322, 190, 1], [SIZE - 322, SIZE - 190, 3]] as [number, number, number][]) { const k: BuildingKind = 'shop', i = KINDS[k]; clear(x, z, 10); m.buildings.push({ x, z, w: i.w, d: i.d, h: i.h, rot, kind: k, seed: 4100 + rot }); }
  put('sign', 331, 199, PI / 2, 0.6); put('bin', 331, 183, PI / 2, 0.8); put('car', 334, 192, 0.1, 1.6); put('ute', 307, 443, PI, 1.6); put('bin', 309, 457, 0, 0.8);
  for (let z = 138; z < 150; z += 4) for (let x = 316; x < 332; x += 4) { const i = cellAt(x + 2, z + 2); if (m.surf[i] !== S.ASPHALT) m.surf[i] = S.LAWN; }
  put('memorial', 324, 143.6, PI / 2, 3); put('blade', 338, 176, 0.05, 0.6); put('blade', 308, 466, 0.1, 0.6);
  put('town', 333, 97, PI, 1.6); put('town', 307, 543, 0, 1.6); put('town', 16, 262, -PI / 2, 2); put('town', 624, 398, PI / 2, 2);
  put('forsale', 373, 137, -PI / 2, 1); put('forsale', 267, 477, PI / 2, 0.8); put('forsale', 340, 501, -PI / 2, 1);
  put('caravan', 398, 143, 0.2, 2.5); put('caravan', 241, 494, 0.1, 2.5); put('container', 408, 166, 0.3, 2); put('truck', 404, 200, 1.2, 3); put('sign', 366, 124, 0, 0.6);
  fence2(396, 118, 396, 138); fence2(396, 146, 396, 170); fence2(396, 118, 378, 118);
  // Boundary fence along the west road, cut in two places by whoever could not be bothered with the gate.
  fence2(84, 176, 86, 204); fence2(87, 214, 92, 244); fence2(86, 176, 90, 130);
}
