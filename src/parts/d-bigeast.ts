// Landmarks for The Outer East, 2 km. Models only: src/parts/bigeast.ts places them.
import { Geo, MAT, type Model } from '../render/kit';
export const budget = 3000;
const one = (geo: Geo): Model => ({ parts: [{ name: 'hull', geo }] });
const GALV = 0x9aa0a0, STEEL = 0x5b5f60, CONC = 0xa8a499, WHITE = 0xecebe4, BLACK = 0x1b1c1d, GREEN = 0x1f5a3c, BRICK = 0x9a4f38;
const FONT: Record<string, string> = { A: '75755', B: '65656', C: '74447', D: '65556', E: '74647', F: '74644', G: '74557', H: '55755', I: '72227', K: '55655', L: '44447', M: '57755', N: '75555', O: '75557', P: '75744', R: '75655', S: '74717', T: '72222', U: '55557', V: '55552', W: '55775', Y: '55222', 0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717', '.': '00002' };
/** Block letters centred on x with the top at y, facing +Z. px is one dot in metres. */
function text(g: Geo, s: string, x: number, y: number, z: number, px: number, color: number) {
  g.mat(MAT.FLAT, color); let cx = x - (s.length * 4 - 1) * px / 2;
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
  g.mat(MAT.TIMBER, 0x7b6a55).box(0, 2.5, 0.6, 9, 0.1, 1.1); return one(g);
}
/** Granite obelisk in the park off Main Street. */
function memorial(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, 0x9b978c).box(0, 0, 0, 6.4, 0.5, 6.4).mat(MAT.FLAT, 0xaaa69b).box(0, 0.4, 0, 4.6, 0.32, 4.6).mat(MAT.FLAT, 0x8c8a86).box(0, 1.35, 0, 1.9, 1.7, 1.9, { bevel: 0.06 }).box(0, 2.3, 0, 2.2, 0.22, 2.2);
  g.box(0, 5, 0, 1.25, 5.3, 1.25, { taper: [0.62, 0.62] }).box(0, 8, 0, 0.78, 0.7, 0.78, { taper: [0.05, 0.05] }); for (let q = 0; q < 4; q++) { g.push(0, 0, 0, 0, q * Math.PI / 2).mat(MAT.METAL, 0x5a4a2a).box(0, 1.4, 0.955, 1.3, 1, 0.03); g.mat(MAT.METAL, 0xc7a552); for (let i = 0; i < 6; i++) g.box(0, 1.75 - i * 0.13, 0.975, 0.95 - (i * 3 % 4) * 0.09, 0.035, 0.01); g.pop(); }
  text(g, 'LEST WE FORGET', 0, 0.78, 0.99, 0.022, 0xd9bb6a); g.mat(MAT.FLAT, WHITE).cyl(4.4, 4.5, 0, 0.07, 0.04, 9, 'y', 8).mat(MAT.FLAT, 0x6b5138).box(-4.4, 0.46, 0, 0.45, 0.07, 1.9).mat(MAT.METAL, STEEL); for (const z of [-0.7, 0.7]) g.box(-4.4, 0.2, z, 0.4, 0.5, 0.07); return one(g);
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
export const models: Record<string, (r: () => number) => Model> = { bigeast_gantry: gantry, bigeast_chimney: chimney, bigeast_mast: mast, bigeast_scoreboard: scoreboard, bigeast_memorial: memorial, bigeast_bricks: bricks, bigeast_tunnel: tunnel };
