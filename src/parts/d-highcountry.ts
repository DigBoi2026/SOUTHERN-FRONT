// High Country, second pass: what a few hundred people leave about when they mean to come back.
// Wood stacked against the huts, poles to find the road by in snow, a lift that lost its rope, a dam in the bottom paddock.
// Scenery only. The one thing that changes a route (the farm dam) has a twin through the centre, as do trees and ground paint.
import { Geo, MAT, type Model } from '../render/kit';
import { CELL, N, SIZE, cellAt, dist, type Rng } from '../sim/core';
import { S, type MapData } from '../sim/maps';

type R = () => number;
type P = [number, number];
const { FLAT, METAL, TIMBER, CORRUGATED, CONCRETE, BLUESTONE, FABRIC, RUBBER, SIGN } = MAT;
const GALV = 0x9aa0a0, GREY = 0x8a8478, HARDWOOD = 0x6f5a45, BARK = 0x5b4a3c, CUT = 0xc49a62, WHITE = 0xe6e4da, GREEN = 0x1f5136;
const one = (geo: Geo): Model => ({ parts: [{ name: 'hull', geo }] });

// ---- lettering, strokes on a 2 x 4 grid; only the letters these signs need
const FONT: Record<string, string> = {
  A: '0003 2023 0314 1423 0222', B: '0004 0414 1423 2312 0212 1221 2110 0010', C: '0004 0424 0020', D: '0004 0414 1423 2321 2110 0010', E: '0004 0424 0212 0020', F: '0004 0424 0212',
  G: '0004 0424 0020 2022 1222', I: '1014', K: '0004 0224 0220', L: '0004 0020', M: '0004 2024 0412 1224', N: '0004 2024 0420', O: '0004 2024 0424 0020', P: '0004 0424 2422 0222', R: '0004 0424 2422 0222 1220',
  S: '0424 0402 0222 2220 0020', T: '1014 0424', V: '0410 1024', W: '0400 0012 1220 2024', '0': '0004 2024 0424 0020', '1': '1014', '4': '0402 0222 2024', '8': '0004 2024 0424 0020 0222',
};
/** Text centred on x, standing on y, reading from +Z. h is the letter height in metres. */
function text(g: Geo, s: string, x: number, y: number, z: number, h: number) {
  const u = h / 4, t = h * 0.08; let cx = x - ((s.length * 3 - 1) * u) / 2;
  for (const c of s) {
    for (const k of (FONT[c] ?? '').split(' ')) if (k) {
      const [a, b, p, q] = [...k].map(Number), X0 = cx + a * u, Y0 = y + b * u, X1 = cx + p * u, Y1 = y + q * u, l = Math.hypot(X1 - X0, Y1 - Y0), e = ((X1 - X0) / l) * t, f = ((Y1 - Y0) / l) * t;
      g.quad([X0 - e + f, Y0 - f - e, z], [X1 + e + f, Y1 + f - e, z], [X1 + e - f, Y1 + f + e, z], [X0 - e - f, Y0 - f + e, z]);
    }
    cx += 3 * u;
  }
}

/** Lift tower. The haul rope has parted, so it hangs off the sheaves with a chair still clipped to it. +Z is uphill. */
function lifttower(): Model {
  const g = new Geo();
  g.mat(CONCRETE, 0xa5a298).box(0, 0, 0, 1.5, 0.9, 1.5, { bevel: 0.08 });
  g.mat(METAL, 0x4d6b5c).cyl(0, 4.4, 0, 0.34, 0.24, 8.4, 'y', 10).box(0, 8.6, 0, 5.6, 0.32, 0.34);
  g.mat(METAL, GALV); for (let y = 1.4; y < 8.4; y += 0.7) g.box(0, y, -0.46, 0.42, 0.04, 0.04); g.box(-0.21, 4.8, -0.46, 0.04, 7, 0.04).box(0.21, 4.8, -0.46, 0.04, 7, 0.04);
  for (const s of [-1, 1]) {
    const x = s * 2.6; g.mat(METAL, GALV).box(x, 8.86, 0, 0.12, 0.16, 2.5); g.mat(RUBBER, 0x222222); for (const z of [-1, -0.35, 0.35, 1]) g.cyl(x + s * 0.12, 8.95, z, 0.2, 0.2, 0.1, 'x', 8);
    g.mat(METAL, 0x3a3a3a); const rope: P[] = [[-4.4, 0.3], [-3.1, 4], [-1.9, 7.6], [-1, 9.17], [1, 9.17], [2.1, 7.9], [3.4, 5], [4.6, 1.6]];
    for (let i = 1; i < rope.length; i++) { const [z0, y0] = rope[i - 1], [z1, y1] = rope[i]; g.box(x + s * 0.12, (y0 + y1) / 2, (z0 + z1) / 2, 0.06, 0.06, Math.hypot(z1 - z0, y1 - y0) + 0.03, { rx: -Math.atan2(y1 - y0, z1 - z0) }); }
  }
  // the chair, a two-seater
  g.push(2.95, 6.1, 0, 0.09); g.mat(METAL, GALV).box(0, 1.6, -0.1, 0.06, 2.9, 0.06).box(0, 0.2, -0.1, 1.2, 0.06, 0.06).box(-0.6, -0.2, -0.1, 0.05, 0.85, 0.05).box(0.6, -0.2, -0.1, 0.05, 0.85, 0.05);
  g.mat(FLAT, 0xb4402c).box(0, -0.6, 0.2, 1.2, 0.06, 0.5).box(0, -0.25, -0.08, 1.2, 0.5, 0.05, { rx: -0.15 }).pop();
  g.mat(SIGN, 0xe8b820).box(0, 2.6, 0.36, 0.5, 0.5, 0.03);
  return one(g);
}

/** Small granite cenotaph: two steps, a plinth, an obelisk, three wreaths. The lettering faces +Z. */
function memorial(): Model {
  const g = new Geo(), stone = 0xb3aea4;
  g.mat(CONCRETE, 0x9b978d).box(0, 0.05, 0, 3.4, 0.5, 3.4).box(0, 0.4, 0, 2.5, 0.24, 2.5);
  g.mat(BLUESTONE, 0x6b6d70).box(0, 1.05, 0, 1.5, 1.1, 1.5, { bevel: 0.04 }); g.mat(CONCRETE, stone).box(0, 1.68, 0, 1.7, 0.18, 1.7, { bevel: 0.05 }).box(0, 3.6, 0, 0.95, 3.7, 0.95, { taper: [0.62, 0.62] }).box(0, 5.7, 0, 0.59, 0.5, 0.59, { taper: [0.02, 0.02] });
  g.mat(FLAT, 0xd2cdc0).box(0, 1.06, 0.76, 1.2, 0.76, 0.03); g.mat(FLAT, 0x2c2a26); text(g, 'LEST WE', 0, 1.23, 0.78, 0.15); text(g, 'FORGET', 0, 1.0, 0.78, 0.15);
  for (const x of [-0.55, 0.02, 0.6]) {
    g.push(x, 0.7, 0.96, -0.35); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; g.mat(FLAT, i % 3 ? 0x2e4a2a : 0xb3221c).box(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0, 0.12, 0.12, 0.07, { rz: a }); } g.pop();
  }
  g.mat(METAL, GALV); for (const x of [-1.95, 1.95]) for (const z of [-1.95, 1.95]) g.cyl(x, 0.45, z, 0.05, 0.05, 1, 'y', 6);
  g.mat(METAL, 0x4a4a4a).box(-1.95, 0.78, 0, 0.03, 0.03, 3.9).box(1.95, 0.78, 0, 0.03, 0.03, 3.9).box(0, 0.78, -1.95, 3.9, 0.03, 0.03);
  return one(g);
}

/** The board on the way in. Reads from +Z. */
function townsign(): Model {
  const g = new Geo();
  g.mat(TIMBER, HARDWOOD); for (const x of [-2, 2]) g.box(x, 1, 0, 0.24, 4.2, 0.24, { bevel: 0.03 });
  g.mat(TIMBER, 0x54432f).box(0, 2.2, 0, 4.6, 1.7, 0.1); g.mat(SIGN, GREEN).box(0, 2.2, 0.06, 4.4, 1.5, 0.04);
  g.mat(SIGN, WHITE); text(g, 'CORBETT', 0, 2.34, 0.09, 0.48); text(g, 'GAP', -1.2, 1.64, 0.09, 0.4); text(g, 'ELEV 1480', 0.85, 1.67, 0.09, 0.24);
  g.mat(BLUESTONE, 0x77736b); for (const [x, z, r] of [[-1.5, 0.4, 0.5], [-0.6, 0.55, 0.4], [0.4, 0.5, 0.55], [1.4, 0.4, 0.42]]) g.sphere(x, 0.12, z, r, r * 0.7, r * 0.8, 6, 4);
  return one(g);
}

/** Agent's board. SOLD never got stuck on it. */
function forsale(): Model {
  const g = new Geo();
  g.mat(TIMBER, WHITE).box(-0.75, 0.9, 0, 0.08, 2, 0.06).box(0.75, 0.9, 0, 0.08, 2, 0.06);
  g.mat(SIGN, 0xece8dc).box(0, 1.35, 0.04, 1.6, 1.1, 0.03); g.mat(SIGN, 0xa3271f).box(0, 1.67, 0.06, 1.56, 0.42, 0.02).box(0, 0.93, 0.06, 1.3, 0.1, 0.02);
  g.mat(SIGN, 0xf4f1e8); text(g, 'FOR SALE', 0, 1.56, 0.075, 0.22); g.mat(SIGN, 0x6f8894).box(-0.35, 1.22, 0.06, 0.7, 0.36, 0.02); g.mat(SIGN, 0x8a877e).box(0.4, 1.3, 0.06, 0.5, 0.05, 0.02).box(0.4, 1.2, 0.06, 0.5, 0.05, 0.02).box(0.33, 1.1, 0.06, 0.36, 0.05, 0.02);
  return one(g);
}

/** Split snow gum under two sheets of iron, with the block and the splitter beside it. Stack runs along X, open side +Z. */
function woodheap(r: R): Model {
  const g = new Geo();
  g.mat(TIMBER, GREY); for (const x of [-1.75, 1.75]) { g.box(x, 0.45, 0.35, 0.1, 2.6, 0.1).box(x, 0.35, -0.35, 0.1, 2.4, 0.1); }
  for (let row = 0; row < 6; row++) for (let i = 0; i < 11; i++) {
    if (row === 5 && i > 7) continue; const s = 0.125 + r() * 0.03;                         // somebody has started on the right-hand end
    g.mat(TIMBER, r() < 0.3 ? CUT : r() < 0.5 ? 0xa98757 : 0x8f7049).cyl(-1.54 + i * 0.302 + (row % 2) * 0.06, 0.13 + row * 0.235, r() * 0.06, s, s, 0.85, 'z', 5);
  }
  g.mat(CORRUGATED, 0x8d8a82).box(-0.9, 1.72, 0, 1.95, 0.03, 1.35, { rx: 0.13 }); g.mat(CORRUGATED, 0x8a5b41).box(0.95, 1.75, 0.03, 1.95, 0.03, 1.35, { rx: 0.15 });
  g.mat(TIMBER, BARK).cyl(1, 0.22, 1.6, 0.34, 0.31, 0.5, 'y', 9); g.mat(TIMBER, CUT).cyl(1, 0.475, 1.6, 0.29, 0.29, 0.02, 'y', 9);
  g.push(1.05, 0.5, 1.6, 0, 0.4, 0.6); g.mat(METAL, 0x55585a).box(0, 0.06, 0, 0.09, 0.24, 0.07); g.mat(TIMBER, CUT).box(0.42, 0.12, 0, 0.8, 0.045, 0.04); g.pop();
  g.mat(TIMBER, CUT); for (let i = 0; i < 7; i++) g.box(0.2 + r() * 1.7, 0.06, 1.2 + r(), 0.4, 0.12, 0.14, { ry: r() * 6 });
  return one(g);
}

/** Long-drop dunny in old iron, door ajar on +Z, crescent cut in it because somebody always does. */
function dunny(): Model {
  const g = new Geo(), iron = 0x8c867c;
  g.mat(CORRUGATED, iron).box(-0.62, 1.05, 0, 0.04, 2.1, 1.3).box(0.62, 1.05, 0, 0.04, 2.1, 1.3).box(0, 1.05, -0.65, 1.28, 2.1, 0.04); g.mat(CORRUGATED, 0x8a5b41).box(0, 2.26, 0.05, 1.6, 0.04, 1.8, { rx: 0.14 });
  g.mat(TIMBER, HARDWOOD).box(-0.56, 1.05, 0.64, 0.1, 2.1, 0.08).box(0.56, 1.05, 0.64, 0.1, 2.1, 0.08).box(0, 2.1, 0.64, 1.2, 0.1, 0.08).box(0, 0.25, -0.3, 1.18, 0.5, 0.65); g.mat(FLAT, 0x1a1815).cyl(0, 0.51, -0.28, 0.17, 0.17, 0.01, 'y', 10);
  g.push(-0.52, 0, 0.69, 0, -0.95).mat(TIMBER, 0x5e7a6c).box(0.5, 1.05, 0, 1, 1.95, 0.04); g.mat(FLAT, 0x161412).box(0.5, 1.72, 0.022, 0.07, 0.2, 0.01).box(0.54, 1.82, 0.022, 0.09, 0.05, 0.01).box(0.54, 1.62, 0.022, 0.09, 0.05, 0.01).pop();
  g.mat(METAL, GALV).cyl(0.45, 1.7, -0.75, 0.06, 0.06, 3.2, 'y', 7).cyl(0.45, 3.36, -0.75, 0.13, 0.02, 0.12, 'y', 7);
  return one(g);
}

/** Snow pole: where the road is when you cannot see the road. */
function snowpole(): Model {
  const g = new Geo();
  g.mat(FLAT, 0xd9641c).cyl(0, 1.3, 0, 0.06, 0.05, 2.9, 'y', 6); g.mat(FLAT, 0xe9e6da).cyl(0, 2.3, 0, 0.066, 0.064, 0.3, 'y', 6, false).cyl(0, 1.5, 0, 0.068, 0.066, 0.3, 'y', 6, false);
  g.mat(FLAT, 0xb4241c).box(0, 2.62, 0.06, 0.1, 0.14, 0.015); g.mat(FLAT, 0xe9e6da).box(0, 2.62, -0.06, 0.1, 0.14, 0.015);
  return one(g);
}

/** Fire trail gate, swung back along the track (+Z) and left there. The board faces -Z, down to the road. */
function firegate(): Model {
  const g = new Geo();
  g.mat(TIMBER, GREY).cyl(0, 0.35, 0, 0.14, 0.13, 2.4, 'y', 8).cyl(0.2, 0.2, 4.9, 0.12, 0.11, 2.3, 'y', 8);
  g.mat(METAL, GALV); for (const y of [0.35, 0.62, 0.89, 1.16]) g.box(0.1, y, 2.4, 0.045, 0.045, 4.3); for (const z of [0.27, 2.4, 4.53]) g.box(0.1, 0.75, z, 0.05, 0.86, 0.05);
  g.mat(SIGN, 0xc22b20).box(0.13, 0.9, 2.4, 0.02, 0.4, 0.6);
  g.push(0, 0, -0.75, 0, Math.PI); g.mat(TIMBER, HARDWOOD).box(-0.75, 0.85, 0, 0.1, 1.9, 0.1).box(0.75, 0.85, 0, 0.1, 1.9, 0.1); g.mat(SIGN, 0x6b4a2b).box(0, 1.4, 0.06, 1.8, 0.72, 0.05); g.mat(SIGN, 0xeed9a0); text(g, 'FIRE', 0, 1.46, 0.09, 0.22); text(g, 'TRAIL', 0, 1.14, 0.09, 0.22); g.pop();
  return one(g);
}

/** Eight metres of wire fence that something heavy drove through. Lies along X, pushed over toward +Z. */
function downfence(r: R): Model {
  const g = new Geo();
  for (const [x, a, b] of [[-3.2, 1.05, 0.3], [-0.6, 1.5, -0.2], [2.9, 1.2, -0.4]]) { g.push(x, 0.05, 0, a, b).mat(TIMBER, GREY).cyl(0, 0.6, 0, 0.09, 0.08, 1.3, 'y', 6).pop(); g.mat(TIMBER, CUT).cyl(x, 0.08, -0.04, 0.09, 0.05, 0.22, 'y', 6); }
  g.mat(METAL, 0x74706a); for (let w = 0; w < 4; w++) { let x = -4, z = 0.1, y = 0.95 - w * 0.22; for (let i = 0; i < 6; i++) { const X = x + 1.35, Z = 0.25 + w * 0.24 + r() * 0.5, Y = i === 5 ? 0.9 - w * 0.22 : 0.06 + r() * 0.16, L = Math.hypot(X - x, Z - z, Y - y); g.box((x + X) / 2, (y + Y) / 2, (z + Z) / 2, L, 0.022, 0.022, { ry: -Math.atan2(Z - z, X - x), rz: Math.asin((Y - y) / L) }); x = X; z = Z; y = Y; } }
  return one(g);
}

/** Mill logs on bearers, butts to +Z and -Z, the ends sprayed with a buyer's mark. */
function logstack(r: R): Model {
  const g = new Geo(); g.mat(TIMBER, GREY).box(0, 0.1, -1.9, 3.4, 0.2, 0.2).box(0, 0.1, 1.9, 3.4, 0.2, 0.2);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 5 - row; i++) {
    const q = 0.31 + r() * 0.05, x = (i - (4 - row) / 2) * 0.68, y = 0.54 + row * 0.6, L = 5.7 + r() * 0.5, dz = (r() - 0.5) * 0.4;
    g.mat(TIMBER, r() < 0.5 ? BARK : 0x6d5a49).cyl(x, y, dz, q, q * 0.92, L, 'z', 8, false); g.mat(TIMBER, r() < 0.5 ? CUT : 0xb58550).cyl(x, y, dz, q * 0.99, q * 0.9, L + 0.02, 'z', 8);
    if (r() < 0.45) g.mat(FLAT, 0x2f62b0).box(x, y, dz + L / 2 + 0.015, 0.22, 0.06, 0.01, { rz: 0.7 });
  }
  g.mat(METAL, 0x5c5f60); for (const s of [-1, 1]) for (const z of [-1.9, 1.9]) g.box(s * 1.78, 0.75, z, 0.1, 1.5, 0.1);
  return one(g);
}

/** Outside the milk bar: a table with an umbrella, two chairs pushed back, the ice chest and the board. Street is +Z. */
function milkbar(): Model {
  const g = new Geo();
  g.mat(METAL, GALV).cyl(-1.2, 0.37, 0, 0.04, 0.04, 0.74, 'y', 6).cyl(-1.2, 0.03, 0, 0.26, 0.24, 0.05, 'y', 10).cyl(-1.2, 1.5, 0, 0.025, 0.025, 1.9, 'y', 6); g.mat(FLAT, 0xdad6c8).cyl(-1.2, 0.75, 0, 0.45, 0.45, 0.04, 'y', 14);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, b = (i + 1) / 8 * 6.283, y = 2.1; g.mat(FABRIC, i % 2 ? 0xe9e4d4 : 0xb03a2c).tri([-1.2, 2.6, 0], [-1.2 + Math.sin(a) * 1.25, y, Math.cos(a) * 1.25], [-1.2 + Math.sin(b) * 1.25, y, Math.cos(b) * 1.25]).tri([-1.2, 2.58, 0], [-1.2 + Math.sin(b) * 1.25, y - 0.02, Math.cos(b) * 1.25], [-1.2 + Math.sin(a) * 1.25, y - 0.02, Math.cos(a) * 1.25]); }
  g.mat(FLAT, 0xf0ede2).cyl(-1.32, 0.82, 0.12, 0.045, 0.04, 0.1, 'y', 7).cyl(-1.02, 0.82, -0.1, 0.045, 0.04, 0.1, 'y', 7);
  for (const [x, z, a] of [[-2.1, 0.15, 1.9], [-0.35, -0.3, -1.1]]) { g.push(x, 0, z, 0, a).mat(FLAT, 0x31533f).box(0, 0.44, 0, 0.42, 0.04, 0.42).box(0, 0.74, -0.2, 0.42, 0.4, 0.04, { rx: -0.12 }); g.mat(METAL, GALV); for (const p of [-0.18, 0.18]) for (const q of [-0.18, 0.18]) g.box(p, 0.22, q, 0.03, 0.44, 0.03); g.pop(); }
  g.mat(FLAT, 0xe8e9e6).box(1.5, 0.65, -0.35, 1.4, 1.2, 0.75, { bevel: 0.05 }); g.mat(FLAT, 0x2b6ca8).box(1.5, 0.72, 0.035, 1.2, 0.5, 0.02); g.mat(FLAT, 0xf4f6f6); text(g, 'ICE', 1.5, 0.58, 0.052, 0.28);
  g.push(0.45, 0, 0.75, -0.16).mat(TIMBER, HARDWOOD).box(0, 0.5, 0, 0.66, 1, 0.04); g.mat(FLAT, 0x20262a).box(0, 0.55, 0.025, 0.56, 0.8, 0.01); g.mat(FLAT, 0xefe9d6); text(g, 'MILK BAR', 0, 0.74, 0.035, 0.09); text(g, 'PIES', 0, 0.46, 0.035, 0.17); g.pop();
  return one(g);
}

/** Loading race off the stockyard: weathered rails up a ramp, built to a truck's tray. Climbs toward +Z. */
function race(): Model {
  const g = new Geo();
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = -2.7 + i * 1.8, f = i / 3 * 1.1; g.mat(TIMBER, GREY).box(s * 0.62, 0.45 + f / 2, z, 0.15, 2.4 + f, 0.15); }
  for (const s of [-1, 1]) for (const y of [0.45, 0.85, 1.25]) g.mat(TIMBER, y > 1 ? 0x958f82 : 0x7d766a).box(s * 0.52, y + 0.55, 0, 0.05, 0.17, 5.65, { rx: -0.2 });
  g.mat(TIMBER, HARDWOOD).box(0, 0.5, 0, 1, 0.08, 5.6, { rx: -0.2 }); g.mat(TIMBER, 0x8a7a63); for (let i = 0; i < 10; i++) { const z = -2.5 + i * 0.55; g.box(0, 0.56 + z * 0.2, z, 0.95, 0.04, 0.06); }
  g.mat(RUBBER, 0x222222).cyl(-0.45, 0.85, 2.92, 0.33, 0.33, 0.18, 'z', 12).cyl(0.45, 0.85, 2.92, 0.33, 0.33, 0.18, 'z', 12);
  return one(g);
}

/** Aluminium dinghy on its mooring. Sits in the water, bow to +Z. */
function tinny(): Model {
  const g = new Geo(), al = 0xa9b0b2, W = (z: number) => z > 0.6 ? 0.72 * (1 - ((z - 0.6) / 1.35) ** 2) + 0.02 : 0.72, zs = [-1.75, -0.6, 0.6, 1.2, 1.65, 1.94];
  for (let i = 1; i < zs.length; i++) for (const s of [-1, 1]) for (const f of [0, 1]) {
    const a = zs[i - 1], b = zs[i], p: [number, number, number][] = [[s * W(a) * 0.8, -0.05, a], [s * W(b) * 0.8, -0.05, b], [s * W(b), 0.5, b], [s * W(a), 0.5, a]]; g.mat(METAL, f ? 0x8e9698 : al); if ((s > 0) !== !!f) p.reverse(); g.quad(p[0], p[1], p[2], p[3]);
    if (f && s > 0) g.mat(METAL, 0x7e8688).quad([-W(a) * 0.8, 0.06, a], [W(a) * 0.8, 0.06, a], [W(b) * 0.8, 0.06, b], [-W(b) * 0.8, 0.06, b]);
  }
  g.mat(METAL, al).box(0, 0.24, -1.75, 1.42, 0.55, 0.05); for (const z of [-1.1, 0.1, 1]) g.box(0, 0.32, z, 1.3 * W(z) / 0.72, 0.05, 0.3);
  g.mat(FLAT, 0x2a2d30).box(0, 0.72, -1.95, 0.3, 0.42, 0.42, { bevel: 0.07 }).box(0, 0.2, -1.95, 0.1, 0.8, 0.16); g.mat(FLAT, 0xd8432a).box(0.2, 0.2, -1.4, 0.26, 0.22, 0.36);
  g.mat(FLAT, 0xe2742a).sphere(0, 0.12, 3.6, 0.24, 0.24, 0.24, 8, 6); g.mat(FABRIC, 0xcfc8b0).box(0, 0.32, 2.75, 0.03, 0.03, 1.75, { rx: 0.24 });
  return one(g);
}

/** Water board notice, with the boom chain's level gauge beside it. Reads from +Z. */
function danger(): Model {
  const g = new Geo();
  g.mat(METAL, GALV).cyl(-0.6, 1.05, 0, 0.035, 0.035, 2.3, 'y', 6).cyl(0.6, 1.05, 0, 0.035, 0.035, 2.3, 'y', 6); g.mat(SIGN, 0xf0eee6).box(0, 1.6, 0.05, 1.6, 1.05, 0.03); g.mat(SIGN, 0xc22b20).box(0, 1.93, 0.068, 1.52, 0.32, 0.01);
  g.mat(SIGN, 0xf6f4ec); text(g, 'DANGER', 0, 1.82, 0.08, 0.22); g.mat(SIGN, 0x1c1c1c); text(g, 'DEEP', 0, 1.5, 0.08, 0.17); text(g, 'WATER', 0, 1.2, 0.08, 0.17);
  g.mat(FLAT, 0xf0eee6).box(1.15, 1, 0, 0.16, 2, 0.04); g.mat(FLAT, 0x1c1c1c); for (let i = 0; i < 9; i++) g.box(1.11 + (i % 2) * 0.04, 0.2 + i * 0.2, 0.025, 0.08, 0.05, 0.01);
  return one(g);
}

export const models: Record<string, (r: R) => Model> = {
  highcountry_lifttower: lifttower, highcountry_memorial: memorial, highcountry_townsign: townsign, highcountry_forsale: forsale, highcountry_woodheap: woodheap, highcountry_dunny: dunny, highcountry_snowpole: snowpole,
  highcountry_firegate: firegate, highcountry_downfence: downfence, highcountry_logstack: logstack, highcountry_milkbar: milkbar, highcountry_race: race, highcountry_tinny: tinny, highcountry_danger: danger,
};
export const budget = 1800;

export function dress(m: MapData, r: Rng): void {
  const PI = Math.PI, C = SIZE / 2, V = N + 1;
  const put = (k: string, x: number, z: number, a = 0) => { m.props.push({ k, x, z, r: a, s: 1 }); };
  const own = (k: string, x: number, z: number, a = 0) => put(`highcountry_${k}`, x, z, a);
  const twin = (f: (k: string, x: number, z: number, a?: number) => void, k: string, x: number, z: number, a = 0) => { f(k, x, z, a); f(k, SIZE - x, SIZE - z, a + PI); };
  const fence2 = (k: 'wire' | 'picket', x0: number, z0: number, x1: number, z1: number) => { m.fences.push({ k, x0, z0, x1, z1 }, { k, x0: SIZE - x0, z0: SIZE - z0, x1: SIZE - x1, z1: SIZE - z1 }); };
  /** Paint bare grass only, on both halves. */
  const paint2 = (s: number, x0: number, z0: number, x1: number, z1: number) => {
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const X = (x + 0.5) * CELL, Z = (z + 0.5) * CELL; if (X < x0 || X > x1 || Z < z0 || Z > z1) continue; const i = z * N + x, j = (N - 1 - z) * N + N - 1 - x; if ([i, j].every(c => m.surf[c] === S.GRASS && m.treeD[c] === 0)) m.surf[i] = m.surf[j] = s; }
  };

  // ---- the ski run: those were never power poles. The first ten props are the maker's lift line.
  for (const p of m.props) if (p.k === 'pole' && ((Math.abs(p.x - 273) < 4 && p.z > 390 && p.z < 448) || (Math.abs(p.x - 367) < 4 && p.z < 250 && p.z > 192))) { p.k = 'highcountry_lifttower'; p.s = 1; }
  // ---- the mill cuts logs. Leave one shipping container on each side for what goes out.
  for (const p of m.props) if (p.k === 'container' && p.x > 512 && p.x < 546) { p.k = 'highcountry_logstack'; p.s = 1; }
  for (const s of [-1, 1]) { put('pallet', 496.6, C + s * 27, 0.2); put('pallet', 528, C + s * 48, 1.4); put('crate', 496.8, C + s * 24.6, 0.5); }

  // ---- village: memorial on the corner by the pub, milk bar tables, chalet yards, a board or two
  own('memorial', 312.4, 331.5, PI);
  twin(own, 'milkbar', 334, 328.4, PI);
  own('forsale', 268, 358.6, PI); own('forsale', 479, 455, -PI / 2); own('forsale', 161, 178, PI / 2);
  twin(own, 'townsign', 330.5, 400, 0.1); twin(own, 'townsign', 351, 534, -0.66);
  for (const [a, b] of [[246, 288], [292, 310], [350, 394]]) fence2('picket', a, 385, b, 385);
  for (const x of [271, 289, 350, 368]) fence2('picket', x, 373, x, 385);
  paint2(S.LAWN, 246, 373, 312, 385); paint2(S.LAWN, 350, 373, 394, 385);
  for (const x of [257, 304, 382]) twin(own, 'woodheap', x, 374.4, 0);
  for (const x of [265, 283, 361]) twin(put, 'clothesline', x, 380, x);
  for (const [x, z] of [[287, 358.8], [348, 358.8], [325.6, 329]]) twin(put, 'bin', x, z, PI);

  // ---- the cattlemen's huts: wood, a dunny, worn ground at the door, snow gums that lean on the weather
  twin(own, 'woodheap', 274, 473.4, 0); twin(own, 'dunny', 283, 479, PI); twin(put, 'stump', 269, 476, 1); twin(own, 'woodheap', 42.6, 566, -PI / 2); twin(own, 'dunny', 37, 558, PI / 2);
  paint2(S.DIRT, 270, 456, 290, 476); paint2(S.DIRT, 42, 552, 58, 572);

  // ---- snow poles up the last climb, so you can find the road in July
  const climb: P[] = [[401, 460], [393, 449], [346, 436], [328, 420], [320, 398]]; let left = 5;
  for (let i = 1; i < climb.length; i++) { const [ax, az] = climb[i - 1], [bx, bz] = climb[i], L = dist(ax, az, bx, bz), ux = (bx - ax) / L, uz = (bz - az) / L; for (; left < L; left += 9) { const x = ax + ux * left + uz * 6.4, z = az + uz * left - ux * 6.4, s = m.surf[cellAt(x, z)]; if (s !== S.ASPHALT && s !== S.DIRT) twin(own, 'snowpole', x, z); } left -= L; }
  // ---- fire trails: gates open since the first night
  twin(own, 'firegate', 169.9, 504.7, -1.07); twin(own, 'firegate', 337.3, 442.6, -1.325);

  // ---- the dam: keepers' cottages, notices, a boat nobody took
  own('tinny', 75, 392, 2.2); own('tinny', 75, 249, 1.1);
  for (const s of [-1, 1]) { own('danger', 86.4, C + s * 58, PI / 2); own('danger', 133.4, C + s * 50, PI / 2); own('woodheap', 119.6, C + s * 118, -PI / 2); }

  // ---- valley farms: yard, race, and the fences something drove straight through
  twin(own, 'race', 95, 495, -PI / 2); twin(own, 'dunny', 134, 508, PI); twin(own, 'woodheap', 137.4, 477, -PI / 2); paint2(S.DIRT, 98, 482, 112, 504);
  for (const [z, x] of [[560, 156], [536, 164]]) {
    for (const f of m.fences.slice()) if (f.k === 'wire' && Math.abs(Math.abs(f.x1 - f.x0) - 58) < 0.1 && (f.z0 === z || f.z0 === SIZE - z)) { const k = f.z0 === z ? 1 : -1, cx = k > 0 ? x : SIZE - x, end = f.x1; f.x1 = cx - k * 4; m.fences.push({ k: 'wire', x0: cx + k * 4, z0: f.z0, x1: end, z1: f.z0 }); }
    twin(own, 'downfence', x, z, 0);
  }
  paint2(S.DIRT, 160, 526, 168, 546); paint2(S.DIRT, 156, 546, 164, 552); paint2(S.DIRT, 152, 552, 160, 576);

  // ---- a farm dam in the bottom paddock of each valley: scooped out, spoil on the low side
  const X0 = 123, Z0 = 124;                                                                  // cells: 5 x 3, corners knocked off
  const wet = (cx: number, cz: number) => { const x = cx - X0, z = cz - Z0; return x >= 0 && x < 5 && z >= 0 && z < 3 && !((x === 0 || x === 4) && z !== 1); };
  const corner = (vx: number, vz: number) => wet(vx, vz) || wet(vx - 1, vz) || wet(vx, vz - 1) || wet(vx - 1, vz - 1);
  const level = (flip: boolean) => { const at = (x: number, z: number) => flip ? (N - z) * V + N - x : z * V + x; let y = 1e9; for (let z = Z0 - 1; z <= Z0 + 4; z++) for (let x = X0 - 1; x <= X0 + 6; x++) y = Math.min(y, m.h[at(x, z)]); for (let z = Z0 - 1; z <= Z0 + 4; z++) for (let x = X0 - 1; x <= X0 + 6; x++) if (corner(x, z)) m.h[at(x, z)] = y - 0.9; else m.h[at(x, z)] += 0.6; };
  level(false); level(true);
  for (let z = Z0; z < Z0 + 3; z++) for (let x = X0; x < X0 + 5; x++) if (wet(x, z)) { m.surf[z * N + x] = S.WATER; m.surf[(N - 1 - z) * N + N - 1 - x] = S.WATER; }
  paint2(S.DIRT, 488, 508, 512, 512); paint2(S.DIRT, 488, 496, 492, 508);
  for (const [x, z] of [[487, 500], [489.5, 510], [513.5, 497], [515, 505], [505, 512.6]]) twin(put, 'grass_tuft', x, z, x);
  twin(put, 'stump', 517, 510, 2);

  // ---- a few snow gums by the huts and the farm dam (the map is close to its tree limit, so only a few)
  for (const [x, z, s] of [[265, 482, 0.62], [290, 481, 0.55], [521, 494, 0.9], [483, 514, 0.8], [307, 389, 0.6]]) {
    const t = { k: r.int(3), s: s * r.range(0.95, 1.1), r: r.range(0, 6.28) }, i = cellAt(x, z), j = cellAt(SIZE - x, SIZE - z); if (m.surf[i] !== S.GRASS || m.surf[j] !== S.GRASS) continue;
    m.trees.push({ x, z, ...t }, { x: SIZE - x, z: SIZE - z, ...t }); for (const c of [i, j]) m.treeD[c] = Math.min(1, m.treeD[c] + 0.5);
  }
}
