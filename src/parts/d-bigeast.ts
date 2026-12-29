// Landmarks for The Outer East, 2 km. Models only: src/parts/bigeast.ts places them.
import { Geo, MAT, type Model } from '../render/kit';
export const budget = 3000;
const one = (geo: Geo): Model => ({ parts: [{ name: 'hull', geo }] });
const GALV = 0x9aa0a0, STEEL = 0x5b5f60, CONC = 0xa8a499, WHITE = 0xecebe4, BLACK = 0x1b1c1d, GREEN = 0x1f5a3c, BRICK = 0x9a4f38;
const FONT: Record<string, string> = { A: '75755', B: '75657', C: '74447', D: '65556', E: '74647', F: '74644', G: '74557', H: '55755', I: '72227', K: '55655', L: '44447', M: '57755', N: '75555', O: '75557', P: '75744', R: '75655', S: '74717', T: '72222', U: '55557', V: '55552', W: '55775', Y: '55222', 0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717', J: '11157', Q: '75571', X: '55255', Z: '71247', '-': '00700', '&': '25257', '/': '11244', ':': '02020', '.': '00002' };
/** Block letters centred on x with the top at y, facing +Z. px is one dot in metres. */
export function text(g: Geo, s: string, x: number, y: number, z: number, px: number, color: number, mat: number = MAT.FLAT) {
  g.mat(mat, color); let cx = x - (s.length * 4 - 1) * px / 2;
  for (const ch of s) { const f = FONT[ch]; if (f) for (let j = 0; j < 5; j++) { const row = +f[j]; for (let i = 0; i < 3; i++) if (row & (4 >> i)) { let e = i; while (e < 2 && row & (4 >> (e + 1))) e++; const a = cx + i * px, b = cx + (e + 1) * px, t = y - j * px, u = t - px; g.quad([a, u, z], [b, u, z], [b, t, z], [a, t, z]); i = e; } } cx += 4 * px; }
}
/** Sign gantry over both carriageways, 7 m clear underneath. The span runs along X, traffic along Z. */
function gantry(): Model {
  const g = new Geo(); g.mat(MAT.METAL, GALV);
  for (const s of [-1, 1]) { g.box(s * 17.2, 3.4, 0, 0.5, 9.6, 0.5); g.mat(MAT.FLAT, CONC).box(s * 17.2, 0.2, 0, 1.5, 1.6, 1.5, { bevel: 0.08 }).mat(MAT.METAL, GALV); }
  g.box(0, 3.4, 0, 0.45, 9.6, 0.45); for (const y of [7.4, 8.6]) for (const z of [-0.45, 0.45]) g.box(0, y, z, 34.8, 0.16, 0.16);
  for (let i = 0; i < 23; i++) { const x = -16.5 + i * 1.5; for (const z of [-0.45, 0.45]) g.box(x, 8, z, 0.08, 1.7, 0.08, { rz: i % 2 ? 0.9 : -0.9 }); if (i % 2) g.box(x, 8.6, 0, 0.08, 0.08, 0.9); }
  const panel = (x: number, w: number, turn: boolean, a: string, b: string) => { g.push(x, 0, 0, 0, turn ? Math.PI : 0).mat(MAT.FLAT, GREEN).box(0, 8.4, 0.62, w, 3, 0.08).mat(MAT.FLAT, WHITE); for (const y of [6.98, 9.82]) g.box(0, y, 0.665, w - 0.1, 0.05, 0.01); text(g, a, 0, 9.45, 0.67, 0.18, WHITE); text(g, b, 0, 8.15, 0.67, 0.14, WHITE); g.pop(); };
  panel(-9.5, 7.6, false, 'TARRIN RD', '1 KM'); panel(9.5, 7.6, true, 'FOOTHILLS', '14 KM');
  return one(g);
}
/** Square kiln stack: brick, tapering, banded, with a soot-dark lip. */
function chimney(): Model {
  const g = new Geo(); g.mat(MAT.BRICK, BRICK).box(0, 1.6, 0, 3.6, 4.2, 3.6, { bevel: 0.05 }).box(0, 12.6, 0, 2.7, 18, 2.7, { taper: [0.68, 0.68] });
  g.mat(MAT.BRICK, 0x7f3f2d).box(0, 21.4, 0, 2.25, 0.5, 2.25).box(0, 21.9, 0, 2.5, 0.55, 2.5).mat(MAT.FLAT, 0x2b2725).box(0, 22.3, 0, 2.1, 0.3, 2.1);
  g.mat(MAT.METAL, STEEL); for (const y of [7, 11, 15, 19]) { const w = 2.75 - (y - 3.6) / 18 * 0.86; g.box(0, y, 0, w, 0.14, w); } for (let i = 0; i < 34; i++) { const y = 3.9 + i * 0.5, z = 1.38 - (y - 3.6) / 18 * 0.43; g.box(0.5, y, z + 0.12, 0.45, 0.04, 0.04); }
  g.mat(MAT.FLAT, 0x2a2420).box(0, 0.9, 1.81, 1.3, 1.7, 0.06); return one(g);
}
/** Phone tower: a tapering pole with panel aerials and its equipment hut inside a wire yard. */
function mast(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, CONC).box(0, 0, 0, 3, 0.8, 3).mat(MAT.METAL, GALV).cyl(0, 14.5, 0, 0.55, 0.26, 29, 'y', 10);
  for (const y of [24.5, 27.6]) { g.mat(MAT.METAL, STEEL).cyl(0, y - 1.1, 0, 1.15, 1.15, 0.1, 'y', 12); for (let i = 0; i < 3; i++) for (const s of [-0.32, 0.32]) { const a = i * 2.094 + s; g.push(Math.sin(a) * 1.25, y, Math.cos(a) * 1.25, 0, a).mat(MAT.FLAT, WHITE).box(0, 0, 0, 0.36, 2, 0.16).mat(MAT.METAL, STEEL).box(0, 0, -0.5, 0.06, 0.06, 0.9).pop(); } }
  g.mat(MAT.FLAT, WHITE).cyl(0.7, 21, 0, 0.6, 0.6, 0.3, 'x', 12); g.mat(MAT.METAL, 0x6d756a).box(3.4, 1.3, 0, 2.4, 2.7, 3.2).mat(MAT.METAL, STEEL).box(3.4, 2.72, 0, 2.6, 0.14, 3.4).box(3.4, 1.2, 1.63, 0.9, 2, 0.04);
  for (const [x, z] of [[-2.6, -2.8], [5.4, -2.8], [5.4, 2.8], [-2.6, 2.8]]) g.box(x, 1.1, z, 0.09, 2.5, 0.09); for (const z of [-2.8, 2.8]) for (const y of [0.4, 1.3, 2.2]) g.box(1.4, y, z, 8, 0.04, 0.04); for (const x of [-2.6, 5.4]) for (const y of [0.4, 1.3, 2.2]) g.box(x, y, 0, 0.04, 0.04, 5.6);
  return one(g);
}
/** The last game anybody finished here. */
function scoreboard(): Model {
  const g = new Geo(); g.mat(MAT.METAL, STEEL); for (const x of [-3.6, 0, 3.6]) g.box(x, 1.2, -0.2, 0.16, 3.6, 0.16);
  g.mat(MAT.PMETAL, 0x24304a).box(0, 4.4, 0, 9, 3.6, 0.3).mat(MAT.PMETAL, 0x24304a).box(0, 6.35, 0, 9.4, 0.3, 0.9); text(g, 'TARRIN OVAL', 0, 6, 0.16, 0.12, WHITE);
  g.mat(MAT.FLAT, WHITE).box(0, 5.22, 0.155, 8.6, 0.04, 0.02); text(g, 'HOME', -2.5, 4.9, 0.16, 0.15, WHITE); text(g, 'AWAY', -2.5, 3.8, 0.16, 0.15, WHITE); g.mat(MAT.FLAT, BLACK).box(2, 4.53, 0.155, 4.4, 0.96, 0.02).box(2, 3.43, 0.155, 4.4, 0.96, 0.02); text(g, '9.7.61', 2, 4.9, 0.17, 0.15, 0xe8c64a); text(g, '9.4.58', 2, 3.8, 0.17, 0.15, 0xe8c64a);
  for (const [x, c, s] of [[-2.95, 0xd8d2be, 'VELLA FRUIT'], [0, 0x2a5a48, 'TARRIN TYRES'], [2.95, 0x8a3a2c, 'PERCH HARDWARE']] as const) { g.mat(MAT.FLAT, c).box(x, 2.86, 0.1, 2.8, 0.5, 0.05); text(g, s, x, 2.96, 0.13, 0.044, x < 0 ? 0x5a2f22 : WHITE); }   // sponsors along the foot
  g.mat(MAT.TIMBER, 0x7b6a55).box(0, 2.5, 0.6, 9, 0.1, 1.1); return one(g);
}
/** Granite obelisk in the park off Main Street. */
function memorial(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, 0x9b978c).box(0, 0, 0, 6.4, 0.5, 6.4).mat(MAT.FLAT, 0xaaa69b).box(0, 0.4, 0, 4.6, 0.32, 4.6).mat(MAT.FLAT, 0x8c8a86).box(0, 1.35, 0, 1.9, 1.7, 1.9, { bevel: 0.06 }).box(0, 2.3, 0, 2.2, 0.22, 2.2);
  g.box(0, 5, 0, 1.25, 5.3, 1.25, { taper: [0.62, 0.62] }).box(0, 8, 0, 0.78, 0.7, 0.78, { taper: [0.05, 0.05] }); for (let q = 0; q < 4; q++) { g.push(0, 0, 0, 0, q * Math.PI / 2).mat(MAT.METAL, 0x5a4a2a).box(0, 1.4, 0.955, 1.3, 1, 0.03); g.mat(MAT.METAL, 0xc7a552); for (let i = 0; i < 6; i++) g.box(0, 1.75 - i * 0.13, 0.975, 0.95 - (i * 3 % 4) * 0.09, 0.035, 0.01); g.pop(); }
  text(g, 'LEST WE FORGET', 0, 0.78, 0.99, 0.022, 0xd9bb6a);
  for (const [x, z, k] of [[-0.55, 1.35, 1], [0.5, 1.4, 0.8]]) { g.push(x, 0.62, z, -1.15).mat(MAT.FLAT, 0x3f5a34); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; g.box(Math.cos(a) * 0.24 * k, Math.sin(a) * 0.24 * k, 0, 0.17, 0.1, 0.06, { rz: a + 1.57 }); } g.color(0xb3271f); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.4; g.box(Math.cos(a) * 0.24 * k, Math.sin(a) * 0.24 * k, 0.045, 0.09, 0.09, 0.03, { rz: a }); } g.pop(); }   // wreaths, poppies in them
  g.mat(MAT.FLAT, WHITE).cyl(4.4, 4.5, 0, 0.07, 0.04, 9, 'y', 8).mat(MAT.FLAT, 0x6b5138).box(-4.4, 0.46, 0, 0.45, 0.07, 1.9).mat(MAT.METAL, STEEL); for (const z of [-0.7, 0.7]) g.box(-4.4, 0.2, z, 0.4, 0.5, 0.07); return one(g);
}
/** Fired bricks on pallets, two high, strapped. */
function bricks(r: () => number): Model {
  const g = new Geo(); for (const [x, z] of [[-0.75, 0], [0.75, 0], [2.25, 0]]) { const n = r() < 0.7 ? 2 : 1; for (let i = 0; i < n; i++) { const y = i * 1.15; g.mat(MAT.TIMBER, 0x7b6a55).box(x, 0.07 + y, z, 1.15, 0.14, 1.1).mat(MAT.BRICK, r() < 0.5 ? BRICK : 0x84412f).box(x, 0.62 + y, z, 1.08, 0.96, 1.02).mat(MAT.METAL, STEEL).box(x - 0.25, 0.62 + y, z, 0.03, 0.98, 1.04).box(x + 0.25, 0.62 + y, z, 0.03, 0.98, 1.04); } } return one(g);
}
/** Market garden tunnel, 34 m of hazy plastic over hoops, ends rolled up, green rows inside. Runs along Z. */
function tunnel(): Model {
  const g = new Geo(), L = 34, R = 3.2, n = 8, at = (i: number): [number, number] => { const a = Math.PI * i / n; return [Math.cos(a) * R, 0.35 + Math.sin(a) * 2.7]; };
  for (let k = 0; k < 6; k++) { const z0 = -L / 2 + k * L / 6, z1 = z0 + L / 6, torn = k === 4; g.mat(MAT.FLAT, k % 2 ? 0xd4dad4 : 0xdde2dc); for (let i = 0; i < n; i++) { if (torn && i > 3 && i < 7) continue; const [a, b] = at(i), [c, d] = at(i + 1); g.quad([a, b, z1], [a, b, z0], [c, d, z0], [c, d, z1]); g.quad([a * 0.985, b - 0.03, z0], [a * 0.985, b - 0.03, z1], [c * 0.985, d - 0.03, z1], [c * 0.985, d - 0.03, z0]); } }
  g.mat(MAT.METAL, GALV); for (let k = 0; k <= 6; k++) for (let i = 0; i < n; i++) { const [a, b] = at(i), [c, d] = at(i + 1); g.box((a + c) / 2, (b + d) / 2, -L / 2 + k * L / 6, Math.hypot(c - a, d - b) + 0.05, 0.07, 0.07, { rz: Math.atan2(d - b, c - a) }); }
  g.mat(MAT.FLAT, 0x4f7a3a); for (const x of [-1.9, 0, 1.9]) g.box(x, 0.32, 0, 0.8, 0.55, L - 2, { taper: [0.7, 1] }); g.mat(MAT.FLAT, 0x6b4d36); for (const x of [-1.9, 0, 1.9]) g.box(x, 0.02, 0, 1.2, 0.2, L - 1); return one(g);
}
/** Four posts at one end of the ground, facing +Z up the field: goals 6.4 m apart, shorter behinds outside them, padded at the foot. */
function footyposts(): Model {
  const g = new Geo(); for (const [x, h, c] of [[-3.2, 13, 0xc8352b], [3.2, 13, 0xc8352b], [-9.6, 8, 0x1f4f8c], [9.6, 8, 0x1f4f8c]] as const) { g.mat(MAT.FLAT, WHITE).cyl(x, h / 2 - 0.3, 0, 0.13, 0.09, h + 0.6, 'y', 10).mat(MAT.FABRIC, c).cyl(x, 1.25, 0, 0.42, 0.42, 2.5, 'y', 12).mat(MAT.FABRIC, WHITE).cyl(x, 1.9, 0, 0.43, 0.43, 0.3, 'y', 12, false); }
  return one(g);
}
/** Night footy: a 24 m lattice pole with a raked bank of lamps, lit along +Z. */
function floodlight(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, CONC).box(0, 0.1, 0, 2.2, 1.6, 2.2, { bevel: 0.08 }).mat(MAT.METAL, GALV).cyl(0, 12, 0, 0.42, 0.22, 23, 'y', 10); for (let i = 0; i < 20; i++) g.box(0, 3 + i, -0.42, 0.42, 0.05, 0.05);
  g.push(0, 23.6, 0.3, 0.32).mat(MAT.METAL, STEEL); for (const y of [-1.3, 0, 1.3]) g.box(0, y, -0.1, 5.4, 0.14, 0.14); for (const x of [-1.8, 1.8]) g.box(x, 0, -0.18, 0.14, 3.4, 0.14); for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { g.mat(MAT.METAL, 0x40464a).box(-2.2 + i * 1.1, -1.3 + j * 1.3, 0.15, 0.86, 0.86, 0.4).mat(MAT.LIGHT, 0xfff6dc).box(-2.2 + i * 1.1, -1.3 + j * 1.3, 0.37, 0.7, 0.7, 0.05); } g.pop(); return one(g);
}
/** Coaches' box and interchange bench: perspex front, club stripe, faces +Z. */
function coaches(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, CONC).box(0, 0, 0, 9, 0.5, 3.2).mat(MAT.PMETAL, 0x24304a).box(0, 1.5, -1.35, 8.6, 2.5, 0.12).box(0, 2.8, -0.1, 9, 0.14, 3, { rx: 0.09 }); for (const x of [-4.3, 0, 4.3]) g.box(x, 1.5, -0.1, 0.12, 2.5, 2.5); g.mat(MAT.PMETAL, 0xc8352b).box(0, 2.72, 1.42, 9, 0.34, 0.08); text(g, 'TIGERSNAKES', 0, 2.86, 1.47, 0.055, WHITE);
  g.mat(MAT.TIMBER, 0x8a7a62).box(0, 0.72, -0.8, 8.2, 0.08, 0.5); g.mat(MAT.GLASS, 0x9fb6bb); for (const x of [-2.15, 2.15]) g.box(x, 0.75, 1.3, 4, 1, 0.05); g.mat(MAT.FLAT, 0xe07a2c).cyl(3.4, 0.55, 0.4, 0.26, 0.26, 0.6, 'y', 10); g.mat(MAT.FLAT, 0x9c3b22).sphere(-1.2, 0.42, 0.6, 0.15, 0.1, 0.1, 8, 5); return one(g);
}
/** Pie and drinks stall for match days: hatch up, urn on, faces +Z. */
function kiosk(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, CONC).box(0, 0, 0, 5.4, 0.4, 3.4).mat(MAT.WEATHERBOARD, WHITE).box(0, 1.4, -1.4, 5, 2.5, 0.12); for (const x of [-2.45, 2.45]) g.box(x, 1.4, 0, 0.12, 2.5, 2.9); g.box(0, 0.7, 1.4, 5, 1.1, 0.12); for (const x of [-2.1, 2.1]) g.box(x, 1.9, 1.4, 0.8, 1.5, 0.12);
  g.mat(MAT.PMETAL, 0x24304a).box(0, 2.78, 0, 5.8, 0.14, 3.8, { rx: 0.05 }).mat(MAT.PMETAL, 0xc8352b).box(0, 2.5, 2.1, 3.4, 0.07, 1.5, { rx: -0.15 }).mat(MAT.PMETAL, 0x24304a).box(0, 3.2, 1.6, 3.6, 0.8, 0.1); text(g, 'PIES', 0, 3.5, 1.67, 0.125, WHITE);
  g.mat(MAT.TIMBER, 0x9a8462).box(0, 1.28, 1.6, 3.4, 0.08, 0.5).mat(MAT.METAL, GALV).cyl(-0.9, 1.6, 1.5, 0.18, 0.18, 0.5, 'y', 8).mat(MAT.LIGHT, 0xffdca0).box(0, 2.6, 0.2, 2, 0.06, 0.2); return one(g);
}
/** Roundabout board facing the driver: white arrows on black, pointing left, on two posts. */
function chevrons(): Model {
  const g = new Geo(); g.mat(MAT.METAL, GALV); for (const x of [-1.2, 1.2]) g.box(x, 0.6, 0, 0.09, 1.9, 0.09); g.box(0, 1.15, 0.03, 3.4, 0.9, 0.05).mat(MAT.FLAT, BLACK).box(0, 1.15, 0.07, 3.3, 0.8, 0.03);
  g.mat(MAT.FLAT, WHITE); for (let i = 0; i < 4; i++) { const x = -1.15 + i * 0.78; g.quad([x - 0.3, 1.15, 0.09], [x + 0.02, 1.15, 0.09], [x + 0.32, 1.5, 0.09], [x, 1.5, 0.09]).quad([x, 0.8, 0.09], [x + 0.32, 0.8, 0.09], [x + 0.02, 1.15, 0.09], [x - 0.3, 1.15, 0.09]); } return one(g);
}
/** Curved council flower bed for the roundabout: a brick edge, mulch, and clumps of red and gold. */
function flowerbed(r: () => number): Model {
  const g = new Geo(); for (const x of [-1, 0, 1]) { g.push(x * 2.1, 0, -Math.abs(x) * 0.5, 0, x * 0.42).mat(MAT.BRICK, BRICK).box(0, 0.15, 0, 2.3, 0.7, 1.6).mat(MAT.FLAT, 0x4a3a2a).box(0, 0.5, 0, 2.1, 0.06, 1.35); for (let i = 0; i < 10; i++) { const u = -0.9 + (i % 5) * 0.45, v = i > 4 ? 0.35 : -0.35, h = 0.3 + r() * 0.25; g.mat(MAT.LEAF, 0x56783a).box(u, 0.5 + h / 2, v, 0.38, h, 0.42, { taper: [0.6, 0.6] }).mat(MAT.FLAT, i % 2 ? 0xc8352b : 0xe8b52c).box(u, 0.56 + h, v, 0.28, 0.12, 0.3); } g.pop(); } return one(g);
}
/** Yard wall, 2.4 m to a panel, brick with a pier and a stone cap. */
function yardwall(): Model {
  const g = new Geo(); g.mat(MAT.BRICK, 0x984532).box(0, 0.6, 0, 2.42, 2, 0.26).box(-1.02, 0.72, 0, 0.42, 2.24, 0.42).mat(MAT.RENDER, 0xd2c6a8).box(0, 1.65, 0, 2.42, 0.12, 0.36).box(-1.02, 1.89, 0, 0.52, 0.12, 0.52); return one(g);
}
/** Full kegs, strapped on pallets. */
function kegs(r: () => number): Model {
  const g = new Geo(); for (const x of [-0.8, 0.8]) for (let j = 0; j < (r() < 0.6 ? 2 : 1); j++) { const y = j * 0.86; g.mat(MAT.TIMBER, 0x7b6a55).box(x, 0.08 + y, 0, 1.3, 0.14, 1.3); for (let i = 0; i < 4; i++) { const a = x + (i % 2 ? 0.31 : -0.31), z = i > 1 ? 0.31 : -0.31; g.mat(MAT.METAL, 0xb9bfbf).cyl(a, 0.48 + y, z, 0.28, 0.28, 0.66, 'y', 10).mat(MAT.METAL, 0x8b9293).cyl(a, 0.48 + y, z, 0.295, 0.295, 0.07, 'y', 10, false).mat(MAT.FLAT, 0x1f3f36).cyl(a, 0.82 + y, z, 0.07, 0.07, 0.03, 'y', 6); } } return one(g);
}
/** The sign you see from the freeway: a fish on a 13 m pole over a lit board. */
function fishpole(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, CONC).box(0, 0.1, 0, 2.4, 0.9, 1.6, { bevel: 0.06 }).mat(MAT.PMETAL, 0xf3b32e); for (const x of [-0.55, 0.55]) g.cyl(x, 5.6, 0, 0.2, 0.2, 11, 'y', 10);
  g.mat(MAT.PMETAL, 0x14708f).box(0, 8.6, 0, 7.4, 3.4, 0.5).mat(MAT.PMETAL, 0xf3b32e).box(0, 10.4, 0, 7.8, 0.22, 0.7).box(0, 6.8, 0, 7.8, 0.22, 0.7).mat(MAT.LIGHT, 0xffe7b0).box(0, 6.1, 0, 5, 0.9, 0.4); for (const a of [0, Math.PI]) { g.push(0, 0, 0, 0, a); text(g, 'FISH N', 0, 10, 0.27, 0.26, 0xfff1cf, MAT.SIGN); text(g, 'CHIPS', 0, 8.45, 0.27, 0.26, 0xffd45e, MAT.SIGN); text(g, 'OPEN LATE', 0, 6.36, 0.22, 0.11, 0xd8432f); g.pop(); }
  g.mat(MAT.PMETAL, 0xeaa032).sphere(0.2, 11.9, 0, 2.5, 0.95, 0.6, 14, 8); for (const s of [-1, 1]) { const p: [number, number, number][] = [[-2, 11.95, 0], [-3.4, 13, 0], [-3, 11.9, 0], [-3.4, 10.8, 0]]; g.mat(MAT.PMETAL, 0xd9822a); if (s > 0) g.tri(p[0], p[1], p[2]).tri(p[0], p[2], p[3]); else g.tri(p[2], p[1], p[0]).tri(p[3], p[2], p[0]); g.mat(MAT.FLAT, WHITE).sphere(1.75, 12.15, s * 0.42, 0.24, 0.24, 0.12, 8, 5).mat(MAT.FLAT, BLACK).sphere(1.8, 12.15, s * 0.51, 0.12, 0.12, 0.07, 6, 4); } return one(g);
}
/** Flagstick in its cup, on a disc of tighter grass. */
function golfflag(): Model { const g = new Geo(); g.mat(MAT.FLAT, BLACK).cyl(0, 0.05, 0, 0.12, 0.12, 0.03, 'y', 10); g.mat(MAT.PMETAL, 0xf4f1e4).cyl(0, 1.25, 0, 0.03, 0.03, 2.5, 'y', 5); g.mat(MAT.FABRIC, 0xd8362a); g.quad([0.03, 1.95, 0], [0.85, 2.15, 0.12], [0.85, 2.3, 0.12], [0.03, 2.48, 0]).quad([0.03, 2.48, 0], [0.85, 2.3, 0.12], [0.85, 2.15, 0.12], [0.03, 1.95, 0]); return one(g); }
/** Two-seat buggy with a canopy and a bag on the back. Front is +Z. */
function golfcart(): Model {
  const g = new Geo(); for (const x of [-0.52, 0.52]) for (const z of [-0.8, 0.82]) g.wheel(x, 0.24, z, 0.24, 0.18, 0xd8d8d2); g.mat(MAT.PMETAL, 0xf1efe6).box(0, 0.5, 0.95, 1.15, 0.42, 0.75, { bevel: 0.1, taper: [0.85, 0.7] }).box(0, 0.45, -0.75, 1.15, 0.45, 0.95, { bevel: 0.08 }).mat(MAT.RUBBER, 0x2b2c2b).box(0, 0.32, 0.25, 1.1, 0.08, 0.9);
  g.mat(MAT.FABRIC, 0xc9b98e).box(0, 0.76, -0.45, 1.05, 0.14, 0.5, { bevel: 0.04 }).box(0, 1.08, -0.72, 1.05, 0.5, 0.12, { bevel: 0.04 }); g.mat(MAT.METAL, STEEL); for (const x of [-0.5, 0.5]) for (const [z, h] of [[0.62, 1.2], [-0.8, 1.2]]) g.box(x, 0.65 + h / 2, z, 0.04, h, 0.04); g.box(-0.25, 0.95, 0.42, 0.04, 0.5, 0.04, { rx: -0.5 }); g.mat(MAT.PMETAL, 0x1f5a3c).box(0, 1.88, -0.1, 1.25, 0.08, 1.75, { bevel: 0.03 });
  g.mat(MAT.GLASS, 0xb8ccd0).box(0, 1.3, 0.66, 1, 0.6, 0.02); for (const [x, c] of [[-0.25, 0x27405f], [0.25, 0x7a2528]]) { g.mat(MAT.FABRIC, c).cyl(x, 0.95, -1.12, 0.12, 0.14, 0.85, 'y', 7); g.mat(MAT.METAL, 0xc4c8c8); for (let i = 0; i < 3; i++) g.box(x - 0.05 + i * 0.05, 1.5, -1.12, 0.02, 0.3, 0.02); } g.mat(MAT.LIGHT, 0xfff2cc); for (const x of [-0.38, 0.38]) g.box(x, 0.55, 1.34, 0.16, 0.1, 0.03); return one(g);
}
export const models: Record<string, (r: () => number) => Model> = { bigeast_golfflag: golfflag, bigeast_golfcart: golfcart, bigeast_gantry: gantry, bigeast_chimney: chimney, bigeast_mast: mast, bigeast_scoreboard: scoreboard, bigeast_memorial: memorial, bigeast_bricks: bricks, bigeast_tunnel: tunnel, bigeast_footyposts: footyposts, bigeast_floodlight: floodlight, bigeast_coaches: coaches, bigeast_kiosk: kiosk, bigeast_chevrons: chevrons, bigeast_flowerbed: flowerbed, bigeast_kegs: kegs, bigeast_fishpole: fishpole, fence_brick: yardwall };
