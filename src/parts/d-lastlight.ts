// Second pass over Last Light: a regional city that was half way through a better plan for its main street.
// The shelters, planters and laneway tables got built. The rest is still a notice on a fence.
import type { MapData, Prop } from '../sim/maps';
import { S } from '../sim/maps';
import { CELL, N, SIZE, idx, type Rng } from '../sim/core';
import { Geo, MAT, type Model } from '../render/kit';
export const budget = 1500;

type R = () => number;
const one = (geo: Geo): Model => ({ parts: [{ name: 'hull', geo }] });
const GALV = 0x9aa0a0, STEEL = 0x4c5152, CONC = 0xa39f95, WHITE = 0xe9e8e1, BLACK = 0x1c1d1f, GREEN = 0x2c4a3a, CREAM = 0xe6dcc0, STONE = 0xb3a78f, TIMBER = 0x8a6a48, WARM = 0xffd08a;

// ---------------------------------------------------------------- lettering: 5 x 7 dots merged into bars, facing +Z
const FONT: Record<string, string> = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110', C: '01111 10000 10000 10000 10000 10000 01111', D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000', G: '01111 10000 10000 10011 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '111 010 010 010 010 010 111', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111', M: '10001 11011 10101 10101 10001 10001 10001',
  N: '10001 11001 10101 10101 10011 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 11011 10001', Y: '10001 10001 01010 00100 00100 00100 00100', ' ': '00 00 00 00 00 00 00',
};
/** Words centred on x, y at depth z; h is the letter height in metres. */
function text(g: Geo, s: string, x: number, y: number, z: number, h: number) {
  const u = h / 7, rows = [...s].map(c => FONT[c].split(' ')); let w = -1; for (const r of rows) w += r[0].length + 1;
  let px = x - w * u / 2;
  for (const r of rows) {
    r.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '1') { let e = i; while (row[e + 1] === '1') e++; const a = px + i * u, b = px + (e + 1) * u, t = y + h / 2 - j * u; g.quad([a, t - u, z], [b, t - u, z], [b, t, z], [a, t, z]); i = e; } });
    px += (r[0].length + 1) * u;
  }
}

// ---------------------------------------------------------------- landmarks
/** The memorial on the north green: stepped base, granite obelisk, a wreath and two flagpoles at half mast. */
function memorial(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, CONC).box(0, 0.1, 0, 6.4, 0.3, 6.4).mat(MAT.FLAT, STONE).box(0, 0.38, 0, 4.6, 0.28, 4.6).box(0, 0.66, 0, 3.4, 0.28, 3.4).box(0, 1.5, 0, 1.9, 1.4, 1.9, { taper: [0.94, 0.94], bevel: 0.04 }).box(0, 2.28, 0, 2.05, 0.18, 2.05);
  g.box(0, 5.3, 0, 1.25, 5.9, 1.25, { taper: [0.62, 0.62] }).box(0, 8.6, 0, 0.78, 0.7, 0.78, { taper: [0.02, 0.02] });
  g.mat(MAT.FLAT, 0x3c3a36).box(0, 1.55, 0.95, 1.3, 0.86, 0.06).mat(MAT.FLAT, 0xc9a95a); text(g, 'LEST WE', 0, 1.74, 0.99, 0.2); text(g, 'FORGET', 0, 1.42, 0.99, 0.2);
  for (const [x, c] of [[-0.75, 0xa3262a], [0, 0x3f5a35], [0.75, 0xa3262a]]) { g.push(x, 1.02, 1.25, -0.35).mat(MAT.FLAT, 0x3f5a35).cyl(0, 0, 0, 0.27, 0.27, 0.08, 'z', 10).mat(MAT.FLAT, c).cyl(0, 0, 0.05, 0.2, 0.2, 0.06, 'z', 8).mat(MAT.FLAT, STONE).cyl(0, 0, 0.07, 0.1, 0.1, 0.06, 'z', 8).pop(); }
  for (const [x, c] of [[-2.7, 0x24386b], [2.7, 0x5a6b3a]]) { g.mat(MAT.METAL, WHITE).cyl(x, 3.7, -2.4, 0.06, 0.035, 7.2, 'y', 7).mat(MAT.FABRIC, c).box(x + 0.62, 4.5, -2.4, 1.15, 0.72, 0.03, { ry: 0.12, shear: [0, 0.1] }); }
  g.mat(MAT.LIGHT, WARM); for (const x of [-1.9, 1.9]) g.box(x, 0.58, 1.9, 0.22, 0.12, 0.16);
  return one(g);
}
/** Band rotunda on the south green, the memorial's opposite number. */
function rotunda(): Model {
  const g = new Geo(), n = 8;
  g.mat(MAT.FLAT, CONC).cyl(0, 0.05, 0, 3.7, 3.7, 0.3, 'y', n).mat(MAT.FLAT, 0x8c4a38).cyl(0, 0.4, 0, 3.3, 3.3, 0.6, 'y', n).mat(MAT.FLAT, TIMBER).cyl(0, 0.73, 0, 3.4, 3.4, 0.08, 'y', n);
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, x = Math.sin(a) * 3, z = Math.cos(a) * 3, x1 = Math.sin(b) * 3, z1 = Math.cos(b) * 3;
    g.mat(MAT.FLAT, CREAM).box(x, 2.1, z, 0.14, 2.8, 0.14, { ry: a }); g.mat(MAT.FLAT, GREEN).box((x + x1) / 2, 3.32, (z + z1) / 2, 2.25, 0.32, 0.06, { ry: (a + b) / 2 });
    if (i) { g.mat(MAT.FLAT, CREAM); for (const y of [1.0, 1.65]) g.box((x + x1) / 2, y, (z + z1) / 2, 2.25, 0.07, 0.06, { ry: (a + b) / 2 }); for (let k = 1; k < 5; k++) g.box(x + (x1 - x) * k / 5, 1.32, z + (z1 - z) * k / 5, 0.04, 0.62, 0.04); }
  }
  g.mat(MAT.FLAT, CONC).push(0, 0, 0, 0, Math.PI / 8).box(0, 0.35, 3.45, 1.6, 0.3, 0.6).pop();
  g.mat(MAT.METAL, 0x6d7f74).cyl(0, 4.15, 0, 3.9, 0.7, 1.35, 'y', n).cyl(0, 5.05, 0, 0.55, 0.5, 0.5, 'y', n).cyl(0, 5.55, 0, 0.85, 0.02, 0.6, 'y', n).cyl(0, 6.1, 0, 0.03, 0.01, 0.7, 'y', 5);
  g.mat(MAT.FLAT, STEEL); g.box(-0.7, 1.2, -0.5, 0.45, 0.05, 0.45).box(-0.7, 1.45, -0.7, 0.45, 0.45, 0.04).box(0.8, 1.2, 0.1, 0.45, 0.05, 0.45); for (const [x, z] of [[-0.7, -0.5], [0.8, 0.1]]) g.box(x, 0.98, z, 0.38, 0.44, 0.38, { taper: [0.8, 0.8] });
  g.mat(MAT.LIGHT, WARM).sphere(0, 3.25, 0, 0.14, 0.14, 0.14, 8, 5);
  return one(g);
}
/** Stone wall on the highway in. */
function entry(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, STONE).box(0, 0.95, 0, 7.2, 2.1, 0.6, { bevel: 0.05 }).box(-4, 1.25, 0, 0.95, 2.7, 0.95).box(4, 1.25, 0, 0.95, 2.7, 0.95).mat(MAT.FLAT, CONC).box(-4, 2.66, 0, 1.15, 0.14, 1.15).box(4, 2.66, 0, 1.15, 0.14, 1.15);
  g.mat(MAT.FLAT, GREEN).box(0, 1.2, 0.33, 6.4, 1.35, 0.08).mat(MAT.FLAT, WHITE); text(g, 'WELCOME', 0, 1.42, 0.38, 0.6); text(g, 'SLOW DOWN FOR OUR KIDS', 0, 0.82, 0.38, 0.24);
  g.mat(MAT.FLAT, 0x4b6638); for (let i = 0; i < 9; i++) g.sphere(-3.2 + i * 0.8, 0.16, 0.85, 0.42, 0.32 + (i % 3) * 0.06, 0.32, 6, 4);
  g.mat(MAT.LIGHT, WARM).box(-1.6, 0.1, 1.5, 0.3, 0.14, 0.16).box(1.6, 0.1, 1.5, 0.3, 0.14, 0.16);
  return one(g);
}

// ---------------------------------------------------------------- the street (front is +Z, towards the kerb)
function busstop(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, CONC).box(0, 0.05, 0, 4.6, 0.14, 2).mat(MAT.METAL, STEEL); for (const x of [-1.95, 0, 1.95]) g.box(x, 1.3, -0.7, 0.09, 2.4, 0.09); for (const x of [-1.95, 1.95]) g.box(x, 1.3, 0.6, 0.09, 2.4, 0.09);
  g.mat(MAT.FLAT, GREEN).box(0, 2.56, -0.02, 4.5, 0.14, 1.9, { rx: 0.06 }).mat(MAT.GLASS, 0x9fb4b8).box(-0.98, 1.4, -0.7, 1.8, 1.5, 0.03).box(0.98, 1.4, -0.7, 1.8, 1.5, 0.03);
  g.mat(MAT.FLAT, TIMBER).box(-0.45, 0.58, -0.38, 2.6, 0.06, 0.42).mat(MAT.METAL, STEEL).box(-1.4, 0.34, -0.38, 0.07, 0.46, 0.36).box(0.5, 0.34, -0.38, 0.07, 0.46, 0.36);
  g.mat(MAT.FLAT, BLACK).box(1.95, 1.3, -0.05, 0.16, 1.75, 1.1).mat(MAT.LIGHT, 0xcfe0e6).box(1.95, 1.34, -0.05, 0.18, 1.5, 0.9).mat(MAT.LIGHT, WARM).box(-0.5, 2.46, -0.1, 1.6, 0.04, 0.1);
  g.mat(MAT.METAL, GALV).cyl(-2.75, 1.45, 0.75, 0.035, 0.035, 2.9, 'y', 6).mat(MAT.FLAT, 0xf0b41a).box(-2.75, 2.62, 0.79, 0.5, 0.6, 0.03).mat(MAT.FLAT, BLACK); text(g, 'BUS', -2.75, 2.68, 0.81, 0.2);
  g.mat(MAT.FLAT, WHITE).box(-2.75, 1.5, 0.79, 0.26, 0.4, 0.03);   // the timetable, last updated in 2031
  return one(g);
}
/** Laneway tables under a string of bulbs. */
function cafe(r: R): Model {
  const g = new Geo(), brolly = [0x8c2f2b, CREAM][r() < 0.5 ? 0 : 1];
  for (const [x, z, up] of [[-1.7, 0, 1], [1.5, 0.3, 0]]) {
    g.mat(MAT.METAL, STEEL).cyl(x, 0.37, z, 0.035, 0.035, 0.74, 'y', 6).cyl(x, 0.03, z, 0.26, 0.2, 0.05, 'y', 8).mat(MAT.FLAT, TIMBER).cyl(x, 0.76, z, 0.42, 0.42, 0.04, 'y', 12);
    g.mat(MAT.FLAT, WHITE).cyl(x + 0.14, 0.82, z + 0.1, 0.04, 0.05, 0.08, 'y', 6).cyl(x - 0.16, 0.82, z - 0.05, 0.04, 0.05, 0.08, 'y', 6);
    for (const a of up ? [0.4, 2.3, 4.4] : [0.9, 3.6]) { g.push(x + Math.sin(a) * 0.82, 0, z + Math.cos(a) * 0.82, 0, a).mat(MAT.FLAT, GREEN).box(0, 0.45, 0, 0.4, 0.04, 0.4).box(0, 0.72, 0.19, 0.4, 0.34, 0.03).mat(MAT.METAL, STEEL); for (const s of [-0.17, 0.17]) for (const t of [-0.17, 0.17]) g.box(s, 0.22, t, 0.03, 0.44, 0.03); g.pop(); }
    if (up) { g.mat(MAT.METAL, GALV).cyl(x, 1.7, z, 0.025, 0.025, 2, 'y', 5).mat(MAT.FABRIC, brolly).cyl(x, 2.55, z, 1.45, 0.06, 0.5, 'y', 8); }
  }
  g.push(1.5, 0, -0.95, 0, 0.7, 1.5).mat(MAT.FLAT, GREEN).box(0.3, 0.45, 0, 0.4, 0.04, 0.4).box(0.3, 0.72, 0.19, 0.4, 0.34, 0.03).pop();   // someone left in a hurry
  g.mat(MAT.METAL, STEEL); for (const x of [-3.1, 3.1]) g.cyl(x, 1.6, -1.3, 0.04, 0.035, 3.2, 'y', 6).cyl(x, 0.08, -1.3, 0.24, 0.2, 0.16, 'y', 8);
  for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, u = i / 9, y = (q: number) => 3.12 - 0.55 * 4 * q * (1 - q); g.mat(MAT.FLAT, BLACK); const a = Math.atan2(y(u + 1 / 9) - y(u), 6.2 / 9); g.box(-3.1 + 6.2 * t, (y(u) + y(u + 1 / 9)) / 2, -1.3, 0.7, 0.02, 0.02, { rz: a }); g.mat(MAT.LIGHT, WARM).sphere(-3.1 + 6.2 * t, y(t) - 0.09, -1.3, 0.055, 0.07, 0.055, 5, 4); }
  g.push(2.9, 0, 1.3, 0, 0.3).mat(MAT.FLAT, BLACK).box(0, 0.48, 0.14, 0.6, 0.98, 0.03, { rx: -0.25 }).box(0, 0.48, -0.14, 0.6, 0.98, 0.03, { rx: 0.25 }).push(0, 0.48, 0.14, -0.25).mat(MAT.FLAT, WHITE); text(g, 'OPEN', 0, 0.25, 0.02, 0.15); text(g, 'LATE', 0, 0.02, 0.02, 0.15); g.pop().pop();
  return one(g);
}
/** The back door of a restaurant: skip, wheelie bins, milk crates, flattened boxes. */
function lane(r: R): Model {
  const g = new Geo(), skip = [0x2f5a40, 0x35557a][r() < 0.5 ? 0 : 1];
  g.mat(MAT.FLAT, skip).box(-0.9, 0.75, 0, 1.9, 1.15, 1.15, { taper: [1.06, 1.15] }).mat(MAT.FLAT, 0x26292b).box(-1.38, 1.4, 0, 0.98, 0.07, 1.3, { rx: 0.06 }).box(-0.42, 1.6, -0.22, 0.98, 0.07, 1.2, { rx: 0.5 }).mat(MAT.RUBBER, BLACK); for (const x of [-1.6, -0.2]) for (const z of [-0.4, 0.4]) g.cyl(x, 0.1, z, 0.1, 0.1, 0.07, 'x', 7);
  g.mat(MAT.FLAT, 0x33363a).sphere(-0.35, 1.4, 0.2, 0.34, 0.26, 0.3, 7, 5);
  for (const [x, z, a, c] of [[0.75, -0.1, 0.1, 0xb8302a], [1.45, 0.02, -0.15, 0xd8b52c]]) g.push(x, 0, z, 0, a).mat(MAT.FLAT, 0x31473a).box(0, 0.54, 0, 0.48, 0.92, 0.54, { taper: [1.2, 1.24] }).mat(MAT.FLAT, c).box(0, 1.03, 0.02, 0.6, 0.06, 0.72, { rx: 0.05 }).pop();
  const crate = (x: number, y: number, z: number, a: number, c: number) => { g.push(x, y, z, 0, a).mat(MAT.FLAT, c); g.box(0, 0.03, 0, 0.34, 0.05, 0.34); for (const s of [-0.16, 0.16]) for (const h of [0.1, 0.25]) g.box(s, h, 0, 0.02, 0.07, 0.34).box(0, h, s, 0.34, 0.07, 0.02); g.pop(); };
  crate(2.15, 0, 0.1, 0.2, 0x2e5fa0); crate(2.17, 0.31, 0.08, 0.35, 0x2e5fa0); crate(2.12, 0.62, 0.1, 0.1, 0xb23a30); crate(1.9, 0, 0.75, 0.9, 0x2e5fa0);
  g.mat(MAT.FLAT, 0xa9835a).box(0.6, 0.06, 0.95, 0.9, 0.1, 0.6, { ry: 0.3 }).box(0.55, 0.14, 0.98, 0.7, 0.06, 0.55, { ry: -0.1 });
  return one(g);
}
/** Shop air-conditioning and gas, stood on a slab at the back where the tenants can hear it. */
function plant(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, CONC).box(0, 0.06, 0, 3.8, 0.16, 1.5); for (const x of [-1.15, 0.05]) { g.mat(MAT.FLAT, 0xc4c2b8).box(x, 0.86, 0, 1.05, 1.4, 0.75, { bevel: 0.02 }); for (const y of [0.52, 1.18]) g.mat(MAT.FLAT, 0x2a2d2f).cyl(x, y, 0.38, 0.29, 0.29, 0.03, 'z', 12).mat(MAT.METAL, GALV).cyl(x, y, 0.4, 0.08, 0.08, 0.03, 'z', 6).box(x, y, 0.405, 0.56, 0.02, 0.01).box(x, y, 0.405, 0.02, 0.56, 0.01); }
  g.mat(MAT.FLAT, WHITE); for (const x of [1.05, 1.5]) g.cyl(x, 0.78, -0.1, 0.19, 0.19, 1.2, 'y', 9).cyl(x, 1.42, -0.1, 0.19, 0.07, 0.12, 'y', 9).mat(MAT.METAL, 0xa08040).cyl(x, 1.53, -0.1, 0.05, 0.05, 0.1, 'y', 6).mat(MAT.FLAT, WHITE);
  g.mat(MAT.METAL, GALV).box(1.27, 0.95, -0.33, 1, 0.05, 0.04).box(-0.55, 1.66, -0.25, 2.2, 0.16, 0.2);
  return one(g);
}
/** Concrete planter with a seat on one side. */
function planter(r: R): Model {
  const g = new Geo(); g.mat(MAT.FLAT, CONC).box(0, 0.33, -0.25, 2.6, 0.66, 1.1, { bevel: 0.05 }).mat(MAT.FLAT, 0x3b2f25).box(0, 0.655, -0.25, 2.35, 0.03, 0.85).mat(MAT.FLAT, TIMBER); for (const z of [0.42, 0.57, 0.72]) g.box(0, 0.47, z, 2.4, 0.05, 0.12);
  g.mat(MAT.METAL, STEEL); for (const x of [-0.9, 0.9]) g.box(x, 0.24, 0.57, 0.06, 0.46, 0.4);
  for (let i = 0; i < 7; i++) g.mat(MAT.FLAT, [0x4c6a3c, 0x5d7544, 0x3f5b38][i % 3]).sphere(-0.95 + i * 0.32, 0.8 + r() * 0.14, -0.25 + (r() - 0.5) * 0.4, 0.27, 0.27 + r() * 0.14, 0.27, 6, 4);
  return one(g);
}
/** Street-name blades: a runs along the model's X, b along its Z, so the names are true wherever you read them. */
const blade = (a: string, b: string) => (): Model => {
  const g = new Geo(); g.mat(MAT.METAL, GALV).cyl(0, 1.55, 0, 0.04, 0.04, 3.1, 'y', 7);
  for (const [s, y, ry] of [[a, 2.72, 0], [b, 2.98, Math.PI / 2]] as const) { g.push(0, y, 0, 0, ry).mat(MAT.FLAT, GREEN).box(0.72, 0, 0, 1.35, 0.23, 0.03).mat(MAT.FLAT, WHITE); text(g, s, 0.72, 0, 0.018, 0.13); g.push(0.72, 0, 0, 0, Math.PI); text(g, s, 0, 0, 0.018, 0.13); g.pop().pop(); }
  return one(g);
};

// ---------------------------------------------------------------- boards
function forsale(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, TIMBER).box(-1.05, 1.3, 0, 0.1, 2.6, 0.1).box(1.05, 1.3, 0, 0.1, 2.6, 0.1).mat(MAT.FLAT, WHITE).box(0, 1.8, 0.07, 2.4, 1.5, 0.04).mat(MAT.FLAT, 0x24477a).box(0, 2.28, 0.095, 2.4, 0.54, 0.02).mat(MAT.FLAT, WHITE); text(g, 'FOR SALE', 0, 2.28, 0.11, 0.32);
  g.mat(MAT.FLAT, BLACK); text(g, 'CORNER BLOCK', 0, 1.82, 0.095, 0.17); text(g, 'OWNER MOVING NORTH', 0, 1.54, 0.095, 0.12); g.mat(MAT.FLAT, 0xb3282b).push(0, 1.24, 0.1, 0, 0, 0.05).box(0, 0, 0, 1.9, 0.26, 0.02).mat(MAT.FLAT, WHITE); text(g, 'PRICE REDUCED', 0, 0, 0.012, 0.15); g.pop();
  return one(g);
}
/** Council notice: the plan nobody came to the meeting about. */
function notice(): Model {
  const g = new Geo(); g.mat(MAT.METAL, GALV); for (const x of [-1.3, 1.3]) g.box(x, 1.15, 0, 0.07, 2.3, 0.07); g.mat(MAT.FLAT, 0xe5c53a).box(0, 1.55, 0.05, 3, 1.5, 0.04).mat(MAT.FLAT, BLACK); text(g, 'PUBLIC NOTICE', 0, 2.1, 0.075, 0.22);
  g.mat(MAT.FLAT, 0xb9cfd2).box(-0.75, 1.46, 0.08, 1.25, 0.8, 0.02).mat(MAT.FLAT, 0x7d9c60).box(-0.75, 1.2, 0.095, 1.25, 0.26, 0.01).mat(MAT.FLAT, WHITE).box(-1.05, 1.42, 0.1, 0.3, 0.34, 0.01).box(-0.5, 1.4, 0.1, 0.4, 0.26, 0.01).mat(MAT.FLAT, 0x4c7a45); for (const x of [-0.82, -0.68, -0.22]) g.cyl(x, 1.38, 0.105, 0.09, 0.09, 0.01, 'z', 8);   // the picture always has trees
  g.mat(MAT.FLAT, BLACK); text(g, 'NEW PARK', 0.72, 1.72, 0.075, 0.17); text(g, 'AND HOMES', 0.72, 1.46, 0.075, 0.17); text(g, 'HAVE YOUR SAY', 0.72, 1.16, 0.075, 0.12);
  return one(g);
}
/** Footpath outside the corner milk bar: ice-cream freezer, paper stand, lit sign and a bike. */
function milkbar(): Model {
  const g = new Geo(); g.mat(MAT.METAL, STEEL).cyl(0, 1.6, -0.6, 0.06, 0.06, 3.2, 'y', 7).mat(MAT.FLAT, 0xb8302a).box(0, 3.3, -0.6, 2.5, 0.95, 0.24, { bevel: 0.03 }).mat(MAT.LIGHT, 0xfff0d0).box(0, 3.3, -0.6, 2.34, 0.78, 0.27).mat(MAT.FLAT, 0xa8241f); text(g, 'MILK BAR', 0, 3.38, -0.455, 0.38); g.push(0, 0, -0.6, 0, Math.PI); text(g, 'MILK BAR', 0, 3.38, 0.145, 0.38); g.pop();
  g.mat(MAT.FLAT, WHITE).box(-1.5, 0.5, -0.4, 1.4, 0.8, 0.7, { bevel: 0.04 }).mat(MAT.GLASS, 0x9fb4b8).box(-1.5, 0.93, -0.4, 1.3, 0.06, 0.62).mat(MAT.FLAT, 0x3f8fc0).box(-1.5, 0.52, -0.035, 1.2, 0.36, 0.02).mat(MAT.FLAT, WHITE); text(g, 'ICE COLD', -1.5, 0.52, -0.02, 0.18);
  g.push(1.15, 0, -0.35, 0, -0.15).mat(MAT.METAL, STEEL).box(0, 0.55, 0, 0.55, 1.05, 0.05, { rx: -0.2 }).mat(MAT.FLAT, WHITE).box(0, 0.62, 0.05, 0.48, 0.66, 0.02, { rx: -0.2 }).pop();
  g.push(2.2, 0, 0, 0, 0.2).mat(MAT.RUBBER, BLACK); for (const x of [-0.52, 0.52]) g.cyl(x, 0.33, 0, 0.33, 0.33, 0.035, 'z', 14, false).mat(MAT.METAL, GALV).cyl(x, 0.33, 0, 0.05, 0.05, 0.08, 'z', 6).box(x, 0.33, 0, 0.62, 0.012, 0.012).box(x, 0.33, 0, 0.012, 0.62, 0.012).mat(MAT.RUBBER, BLACK);
  g.mat(MAT.METAL, 0x2f8f8a).box(0.02, 0.76, 0, 0.72, 0.035, 0.035).box(0.2, 0.52, 0, 0.6, 0.035, 0.035, { rz: 0.85 }).box(-0.3, 0.55, 0, 0.6, 0.035, 0.035, { rz: 1.2 }).box(-0.1, 0.3, 0, 0.8, 0.035, 0.035).box(0.45, 0.62, 0, 0.035, 0.62, 0.035, { rz: 0.24 }).mat(MAT.FLAT, BLACK).box(-0.2, 0.88, 0, 0.26, 0.06, 0.14).box(0.38, 0.95, 0, 0.04, 0.04, 0.5).pop();
  return one(g);
}

export const models: Record<string, (r: R) => Model> = Object.fromEntries(Object.entries({ memorial, rotunda, entry, busstop, cafe, lane, plant, planter, blade_church: blade('HIGH ST', 'CHURCH ST'), blade_station: blade('HIGH ST', 'STATION ST'), blade_mill: blade('MILL ST', 'CHURCH ST'), forsale, notice, milkbar }).map(([k, f]) => [`lastlight_${k}`, f]));

// ---------------------------------------------------------------- where it all goes
export function dress(m: MapData, r: Rng): void {
  const Q = Math.PI / 2, me = (k: string) => `lastlight_${k}`;
  /** Is there room here: off buildings, out of circles, clear of trees and other props. */
  const free = (x: number, z: number, rad: number) => m.buildings.every(b => { const w = (b.rot % 2 ? b.d : b.w) / 2, d = (b.rot % 2 ? b.w : b.d) / 2; return Math.max(Math.abs(x - b.x) - w, Math.abs(z - b.z) - d) > rad; })
    && m.points.every(p => p.circles.every(c => Math.hypot(x - c.x, z - c.z) > c.r + rad)) && m.props.every(p => Math.hypot(x - p.x, z - p.z) > rad + 1) && m.trees.every(t => Math.hypot(x - t.x, z - t.z) > rad + 0.6);
  const put = (k: Prop['k'], x: number, z: number, rot: number, rad = 1.4) => { for (const [dx, dz] of [[0, 0], [2.5, 0], [-2.5, 0], [5, 0], [-5, 0], [0, 2], [0, -2]]) if (free(x + dx, z + dz, rad)) { m.props.push({ k, x: x + dx, z: z + dz, r: rot, s: 1 }); return true; } return false; };
  /** The same thing at the opposite end of town, facing the other way. */
  const both = (k: Prop['k'], x: number, z: number, rot: number, rad = 1.4) => { put(k, x, z, rot, rad); put(k, SIZE - x, SIZE - z, rot + Math.PI, rad); };
  /** Paint paving and its twin; never touches roads, circles or building footprints. */
  const paint = (s: number, x0: number, z0: number, x1: number, z1: number) => { for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const X = (x + 0.5) * CELL, Z = (z + 0.5) * CELL; if (X < x0 || X > x1 || Z < z0 || Z > z1) continue; const a = idx(x, z), b = idx(N - 1 - x, N - 1 - z); if (m.surf[a] === S.CONCRETE && m.surf[b] === S.CONCRETE) m.surf[a] = m.surf[b] = s; } };

  // Two civic landmarks, one on each green.
  put(me('memorial'), 343, 276, 0, 3.4); put(me('rotunda'), 297, 364, 0, 3.6);
  put(me('entry'), 20, 334, Q - 0.25, 3); put(me('entry'), 620, 306, -Q - 0.25, 3);

  for (const [x, z] of [[330, 277], [334, 277], [338, 277]]) for (const q of [idx(Math.floor(x / CELL), Math.floor(z / CELL)), idx(N - 1 - Math.floor(x / CELL), N - 1 - Math.floor(z / CELL))]) if (m.surf[q] === S.LAWN) m.surf[q] = S.CONCRETE;   // a path to each, straight from the road

  // Back lawns behind the houses that face away from town.
  paint(S.LAWN, 136, 198, 180, 202); paint(S.LAWN, 232, 198, 300, 202); paint(S.LAWN, 330, 198, 418, 202);

  // Laneways: bitumen between the shops, somewhere to eat, and what goes on behind it.
  paint(S.ASPHALT, 274, 203, 284, 244); paint(S.ASPHALT, 244, 203, 250, 244); paint(S.ASPHALT, 168, 203, 176, 244);
  both(me('cafe'), 279, 224, Q, 2); both(me('cafe'), 247, 230, -Q, 2); both(me('cafe'), 228, 283, Q, 2); both(me('cafe'), 444, 275, Q, 2);
  both(me('lane'), 279, 206, Q); both(me('lane'), 247, 206, Q); both(me('lane'), 172, 206, Q); both(me('lane'), 374, 210, Q); both(me('lane'), 235, 259, Math.PI); both(me('lane'), 482, 270, Q);
  both(me('plant'), 248, 217, Q); both(me('plant'), 171, 217, -Q); both(me('plant'), 392, 258, 0); both(me('plant'), 445, 212, Q);

  // Footpaths: shelters on the main road, planters and blades on the corners, a milk bar at each end of town.
  both(me('busstop'), 230, 310, 0, 2); both(me('busstop'), 420, 310, 0, 2); both(me('busstop'), 118, 240, 0, 2);
  both(me('milkbar'), 236, 222, 0, 2); both(me('milkbar'), 184, 222, 0, 2);
  for (const x of [224, 290, 352, 390, 462]) both(me('planter'), x, 239, 0);
  put(me('blade_church'), 216, 311, 0, 0.6); put(me('blade_church'), 199, 329, Math.PI, 0.6); put(me('blade_station'), 441, 311, 0, 0.6); put(me('blade_station'), 422, 329, Math.PI, 0.6);
  put(me('blade_mill'), 216, 241, 0, 0.6); put(me('blade_mill'), 198, 256, Math.PI, 0.6);

  // Two corner blocks nobody has built on: a slab of dirt, a board, a notice and a neighbour's car.
  paint(S.DIRT, 480, 256, 508, 292);
  both(me('forsale'), 487, 257, Math.PI); both(me('notice'), 499, 257, Math.PI); both('car', 494, 278, 0.7, 2.4); both('pallet', 503, 270, 0.4); both('crate', 484, 288, 1.1);
  both(me('forsale'), 400, 164, 0);

  // Back fences: every so often something heavy has gone straight through one and kept going.
  const keep: typeof m.fences = []; let n = 0;
  for (const f of m.fences) {
    const dx = f.x1 - f.x0, dz = f.z1 - f.z0, L = Math.hypot(dx, dz); if (f.k !== 'colorbond' || L < 14 || n++ % 5 !== 2) { keep.push(f); continue; }
    const t = r.range(0.13, 0.16), a = t - 2.6 / L, b = t + 2.6 / L, x = f.x0 + dx * t, z = f.z0 + dz * t;
    keep.push({ ...f, x1: f.x0 + dx * a, z1: f.z0 + dz * a }, { ...f, x0: f.x0 + dx * b, z0: f.z0 + dz * b });
    for (const s of [-2, -1, 0, 1, 2]) { const q = idx(Math.floor((x - dz / L * s * 4) / CELL), Math.floor((z + dx / L * s * 4) / CELL)); if (m.surf[q] === S.GRASS || m.surf[q] === S.CONCRETE) m.surf[q] = S.DIRT; }
  }
  m.fences = keep;
}
