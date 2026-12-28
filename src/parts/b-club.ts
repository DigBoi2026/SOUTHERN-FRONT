// Tarrin Park Country Club: a long low clubhouse in white render under a slate-grey hip roof, a deep verandah over the eighteenth, a porte-cochere with a clock turret, and a terrace of umbrellas.
import { Geo, MAT, type BuildingModel, type Rand } from '../render/kit';
import { rod, sheet, span } from './b-brewery';
import { text } from './d-bigeast';

type Win = [number, number, number, number];
interface Size { w: number; d: number; h: number }
const PI = Math.PI, WALL = 0xe9e4d6, ROOF = 0x4b5357, TRIM = 0xf6f4ec, DARK = 0x2a3a33, STONE = 0x9b9384, GOLD = 0xc9a24a;

function club(s: Size, r: Rand): BuildingModel {
  const g = new Geo(), windows: Win[] = [], X = 18, ZB = -9, ZF = 4.6, F = 0.45, H = 4.3, wall = r() < 0.5 ? WALL : 0xe4dac4;
  const front = (x0: number, y0: number, x1: number, y1: number, z: number) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
  /** Hip roof over a rectangle, with a ridge along x. */
  const hip = (x0: number, x1: number, z0: number, z1: number, y: number, up: number) => { const zm = (z0 + z1) / 2, k = Math.min((z1 - z0) / 2, (x1 - x0) / 2 - 0.2); g.quad([x0, y, z1], [x1, y, z1], [x1 - k, y + up, zm], [x0 + k, y + up, zm]).quad([x1, y, z0], [x0, y, z0], [x0 + k, y + up, zm], [x1 - k, y + up, zm]).tri([x0, y, z0], [x0, y, z1], [x0 + k, y + up, zm]).tri([x1, y, z1], [x1, y, z0], [x1 - k, y + up, zm]); };
  // ---- slab, stone plinth, walls
  g.mat(MAT.CONCRETE, 0xbdb7a8); span(g, -X - 0.4, -1.2, ZB - 0.4, X + 0.4, F, 8.8); g.mat(MAT.BLUESTONE, STONE); span(g, -X - 0.12, F, ZB - 0.12, X + 0.12, 1.15, ZF + 0.02);
  g.mat(MAT.RENDER, wall); span(g, -X, 1.15, ZB, X, H, ZF); g.mat(MAT.PMETAL, TRIM); span(g, -X - 0.1, H - 0.28, ZB - 0.1, X + 0.1, H, ZF + 0.1);
  // ---- tall windows along the verandah, french doors in the middle
  for (let i = 0; i < 9; i++) { const x = -15.6 + i * 3.9; if (i === 4) continue; const door = i === 2 || i === 6; g.mat(MAT.WINDOW, 0x6f8a90); front(x - 1.15, door ? F : 1.25, x + 1.15, 3.55, ZF + 0.05); g.mat(MAT.PMETAL, TRIM); for (const k of [-1.2, 0, 1.2]) g.box(x + k, door ? 2 : 2.4, ZF + 0.07, 0.1, door ? 3.1 : 2.4, 0.1); g.box(x, 3.6, ZF + 0.07, 2.6, 0.14, 0.16).box(x, 2.85, ZF + 0.07, 2.4, 0.06, 0.08); windows.push([x, 2.3, ZF, 0]); }
  g.push(0, 0, ZB, 0, PI); for (let i = 0; i < 8; i++) { const x = -15.4 + i * 4.4; g.mat(MAT.WINDOW, 0x6f8a90); front(x - 0.9, 1.6, x + 0.9, 3.4, 0.05); g.mat(MAT.PMETAL, TRIM).box(x, 1.55, 0.08, 2, 0.12, 0.2).box(x, 3.45, 0.08, 2, 0.12, 0.14).box(x, 2.5, 0.06, 0.07, 1.8, 0.08); windows.push([-x, 2.4, ZB, PI]); } g.mat(MAT.PMETAL, DARK); front(17, F, 15.9, 2.6, 0.05); g.pop();
  for (const k of [-1, 1]) { g.push(k * X, 0, -2.2, 0, k * PI / 2); for (const x of [-4.4, 0, 4.4]) { g.mat(MAT.WINDOW, 0x6f8a90); front(x - 1, 1.4, x + 1, 3.5, 0.05); g.mat(MAT.PMETAL, TRIM).box(x, 3.55, 0.08, 2.2, 0.12, 0.14).box(x, 2.4, 0.06, 0.07, 2.1, 0.08); windows.push([k * X, 2.4, -2.2 - k * x, k * PI / 2]); } g.pop(); }
  // ---- main roof, two gablets, chimneys
  g.mat(MAT.TILE, ROOF); hip(-X - 0.8, X + 0.8, ZB - 0.8, ZF + 0.6, H, 3.1); g.mat(MAT.PMETAL, 0x3b4245).box(0, H + 3.12, -2.2, 23.4, 0.14, 0.3);
  for (const x of [-9.5, 9.5]) { g.mat(MAT.RENDER, wall).tri([x - 1.9, H + 0.5, ZF - 0.1], [x + 1.9, H + 0.5, ZF - 0.1], [x, H + 2.3, ZF - 0.1]); g.mat(MAT.TILE, ROOF).quad([x - 2.2, H + 0.35, ZF + 0.2], [x, H + 2.5, ZF + 0.2], [x, H + 2.5, -1.4], [x - 2.2, H + 0.35, 1.8]).quad([x, H + 2.5, ZF + 0.2], [x + 2.2, H + 0.35, ZF + 0.2], [x + 2.2, H + 0.35, 1.8], [x, H + 2.5, -1.4]); g.mat(MAT.WINDOW, 0x6f8a90); front(x - 0.45, H + 0.85, x + 0.45, H + 1.5, ZF - 0.04); }
  for (const x of [-13, 13.4]) { g.mat(MAT.BRICK, 0x8b5a46).box(x, H + 2.2, -5.2, 1.2, 3.2, 0.9); g.mat(MAT.CONCRETE, STONE).box(x, H + 3.85, -5.2, 1.4, 0.16, 1.1); g.mat(MAT.TILE, 0xa5553a); for (const k of [-0.3, 0.3]) g.cyl(x + k, H + 4.15, -5.2, 0.15, 0.18, 0.5, 'y', 8); }
  // ---- verandah: posts, skillion, balustrade, with the middle left open
  g.mat(MAT.CORRUGATED, 0x5b6468); sheet(g, [-X, 3.05, 8.3], [X, 3.05, 8.3], [X, 3.95, ZF], [-X, 3.95, ZF]); g.mat(MAT.PMETAL, TRIM); span(g, -X, 2.85, 8.15, X, 3.05, 8.35);
  for (let i = 0; i < 11; i++) { const x = -17.6 + i * 3.52; if (i === 5) continue; g.mat(MAT.PMETAL, TRIM).box(x, 1.65, 8.2, 0.2, 2.5, 0.2).box(x, 0.6, 8.2, 0.34, 0.35, 0.34); for (const k of [-1, 1]) rod(g, [x, 2.4, 8.2], [x + k * 0.5, 2.88, 8.2], 0.04, 4); if (i < 10 && i !== 4 && i !== 2 && i !== 7) { g.box(x + 1.76, 1.35, 8.2, 3.4, 0.08, 0.1).box(x + 1.76, 0.65, 8.2, 3.4, 0.06, 0.08); for (let q = 1; q < 9; q++) g.box(x + q * 0.39, 1, 8.2, 0.045, 0.66, 0.045); } }
  // ---- porte-cochere with its name, and a turret with a clock over the door
  g.mat(MAT.WINDOW, 0x6f8a90); front(-1.3, F, 1.3, 3.2, ZF + 0.05); g.mat(MAT.TIMBER, 0x6b4427); for (const x of [-1.38, 0, 1.38]) g.box(x, 1.85, ZF + 0.08, 0.14, 2.8, 0.12);
  g.mat(MAT.RENDER, wall); for (const x of [-3.2, 3.2]) { g.box(x, 2, 8.55, 0.6, 3.2, 0.6); g.mat(MAT.BLUESTONE, STONE).box(x, 0.8, 8.55, 0.8, 0.9, 0.8).mat(MAT.RENDER, wall); } span(g, -3.6, 3.5, ZF, 3.6, 4.5, 8.95);
  g.mat(MAT.RENDER, wall).tri([-3.6, 4.5, 8.95], [3.6, 4.5, 8.95], [0, 6.3, 8.95]); g.mat(MAT.TILE, ROOF).quad([-3.9, 4.4, 9.1], [0, 6.5, 9.1], [0, 6.5, 0], [-3.9, 4.4, 2]).quad([0, 6.5, 9.1], [3.9, 4.4, 9.1], [3.9, 4.4, 2], [0, 6.5, 0]);
  text(g, 'TARRIN PARK', 0, 4.32, 8.98, 0.12, DARK, MAT.SIGN); text(g, 'COUNTRY CLUB', 0, 3.72, 8.98, 0.075, GOLD, MAT.SIGN); g.mat(MAT.SIGN, GOLD).cyl(0, 5.3, 8.97, 0.34, 0.34, 0.05, 'z', 14).mat(MAT.SIGN, DARK).cyl(0, 5.3, 9, 0.25, 0.25, 0.05, 'z', 14);
  g.mat(MAT.WEATHERBOARD, TRIM).box(0, 8.1, -2.2, 2.4, 2.2, 2.4); g.mat(MAT.TILE, ROOF).box(0, 9.9, -2.2, 3, 1.5, 3, { taper: [0.05, 0.05] }); g.mat(MAT.SIGN, 0xf4f1e4).cyl(0, 8.3, -0.96, 0.72, 0.72, 0.06, 'z', 20); g.mat(MAT.SIGN, DARK).box(0, 8.55, -0.9, 0.06, 0.5, 0.03).box(0.17, 8.3, -0.9, 0.36, 0.06, 0.03); g.mat(MAT.METAL, GOLD); rod(g, [0, 10.6, -2.2], [0, 11.6, -2.2], 0.04, 5); g.box(0.2, 11.3, -2.2, 0.8, 0.05, 0.05);
  // ---- terrace: tables under umbrellas, hedges in planters, a bag rack by the door
  for (const [x, c] of [[-14, 0x1f5a3c], [-9.6, TRIM], [9.6, 0x1f5a3c], [14, TRIM]] as const) { g.mat(MAT.TIMBER, 0x7a5a3a).cyl(x, 1.15, 6.6, 0.6, 0.6, 0.06, 'y', 12); g.mat(MAT.METAL, 0x6d7375); rod(g, [x, F, 6.6], [x, 2.75, 6.6], 0.035, 5); g.mat(MAT.FABRIC, c).box(x, 2.5, 6.6, 2, 0.5, 2, { taper: [0.08, 0.08] }); g.mat(MAT.TIMBER, 0x6b4427); for (const [a, b] of [[-0.95, 0], [0.95, 0], [0, -0.95], [0, 0.95]]) g.box(x + a, 0.85, 6.6 + b, 0.42, 0.06, 0.42).box(x + a * 1.2, 1.15, 6.6 + b * 1.2, a ? 0.06 : 0.42, 0.6, a ? 0.42 : 0.06); }
  for (const x of [-17, -5, 5, 17]) { g.mat(MAT.CONCRETE, 0xa79f90).box(x, 0.65, 7.4, 1.5, 0.5, 0.7); g.mat(MAT.LEAF, 0x3f6f34).box(x, 1.2, 7.4, 1.4, 0.7, 0.6, { bevel: 0.1 }); }
  g.mat(MAT.TIMBER, 0x6b4427).box(4.6, 1.1, ZF + 0.5, 1.6, 0.08, 0.3); for (let i = 0; i < 4; i++) g.mat(MAT.FABRIC, [0x27405f, 0x7a2528, 0x2b2b2b, 0x1f5a3c][i]).cyl(4 + i * 0.4, 0.95, ZF + 0.55, 0.13, 0.15, 0.95, 'y', 7);
  void s; return { geo: g, windows };
}
export const buildings: Record<string, (s: Size, r: Rand) => BuildingModel> = { club };
