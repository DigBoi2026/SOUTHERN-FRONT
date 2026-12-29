// The middle of Tarrin: two rival banks on opposite corners of the roundabout, and the town's Big Thing between them.
// Ben-Dingo Bank is sandstone and teal with a dingo on the roof who has just fetched a coin. The Common Welf Bank is mint and plum, and its welf is a common one: pointed ears, red hat, sack of money.
// The banks are the same size, height and strength, so neither side has the better tower. Names, colours and signs are made up for this game.
import { Geo, MAT, type BuildingModel, type Rand } from '../render/kit';
import { rod, span } from './b-brewery';
import { text } from './d-bigeast';

type Win = [number, number, number, number];
interface Size { w: number; d: number; h: number }
const PI = Math.PI, GOLD = 0xe2b23a, STEEL = 0x9aa1a3, WHITE = 0xf4f0e4, DARK = 0x23292b;
const pick = <T>(r: Rand, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
/** Half width, half depth, top of the street floor, height of an upper floor, how many, the roof deck. */
const X = 9.7, Z = 8.6, GF = 4.6, FH = 2.9, FLOORS = 6, TOP = GF + FH * FLOORS;

interface Look { wall: number; trim: number; base: number; frame: number; glass: readonly number[]; sign: number; ink: number; stone: number; /** ribs run up the front, or bands run round it */ up: boolean; name: [string, string]; px: number }
/** Everything the two have in common: walls with rooms behind them, windows on four sides, a banking hall at street level and a flat roof. */
function tower(g: Geo, windows: Win[], r: Rand, o: Look) {
  const face = (x0: number, y0: number, x1: number, y1: number, z: number) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
  g.mat(MAT.CONCRETE, 0xaaa599); span(g, -10, -1.2, -9, 10, 0.25, 9);
  // walls, floors and a lift core, so there is something to see when a shell opens it up
  g.mat(o.stone, o.wall); for (const k of [-1, 1]) { span(g, -X, GF, k * Z, X, TOP, k * (Z - 0.4)); span(g, k * X, GF, Z - 0.4, k * (X - 0.4), TOP, 0.4 - Z); }
  g.mat(MAT.BLUESTONE, o.base); for (const k of [-1, 1]) { span(g, -X, 0.25, k * Z, X, GF, k * (Z - 0.4)); span(g, k * X, 0.25, Z - 0.4, k * (X - 0.4), GF, 0.4 - Z); }
  g.mat(MAT.INTERIOR, 0xb9b1a0); for (let i = 0; i <= FLOORS; i++) span(g, 0.4 - X, GF + i * FH - 0.25, 0.4 - Z, X - 0.4, GF + i * FH, Z - 0.4); g.mat(MAT.INTERIOR, 0x8d8678); span(g, -2.4, 0.25, -3.4, 2.4, TOP - 0.3, 1.2);
  for (let s = 0; s < 4; s++) {
    const a = s * PI / 2, L = s % 2 ? Z : X, off = s % 2 ? X : Z, n = s % 2 ? 4 : 5, st = (2 * L - 1.2) / n, C = Math.cos(a), S = Math.sin(a); g.push(0, 0, 0, 0, a);
    for (let i = 0; i < FLOORS; i++) for (let j = 0; j < n; j++) {
      const x = -L + 0.6 + (j + 0.5) * st, y = GF + i * FH + 0.85, w = o.up ? st * 0.33 : st * 0.45; g.mat(MAT.WINDOW, r() < 0.12 ? 0x8f968e : pick(r, o.glass)); face(x - w, y, x + w, y + 1.6, off + 0.04);
      g.mat(MAT.PMETAL, o.frame); face(x - 0.05, y, x + 0.05, y + 1.6, off + 0.07); if ((i * 3 + j + s) % 7 === 2) g.box(x + w * 0.5, y + 0.25, off + 0.2, 0.75, 0.5, 0.5);   // somebody's air conditioner
      if ((i === 0 || i === 2 || i === 4) && (j === (i / 2 + s) % n || j === n - 1 - i / 2 && s % 2 === 0)) windows.push([x * C + off * S, y + 0.05, -x * S + off * C, a]);
    }
    g.mat(MAT.RENDER, o.trim);
    if (o.up) { for (let j = 0; j <= n; j++) g.box(-L + 0.6 + j * st, (GF + TOP) / 2 + 0.5, off + 0.22, j % n ? 0.42 : 0.8, TOP - GF + 1, 0.44); for (const i of [2, 4]) g.box(0, GF + i * FH + 0.3, off + 0.1, 2 * L, 0.3, 0.2); }
    else for (let i = 0; i <= FLOORS; i++) g.box(0, GF + i * FH + 0.3, off + 0.3, 2 * L + 0.9, 0.5, 0.62);
    // the banking hall: tall glass between piers, a cornice over it
    for (let j = 0; j < n; j++) { const x = -L + 0.6 + (j + 0.5) * st, door = j === (n >> 1) && s === 0, blank = s === 2 && j % 2 === 0; if (blank) { g.mat(MAT.CORRUGATED, 0x7e8587); face(x - 1.3, 0.25, x + 1.3, 3.1, off + 0.05); continue; } g.mat(MAT.WINDOW, door ? 0x3e4c50 : pick(r, o.glass)); face(x - st * 0.38, door ? 0.3 : 0.95, x + st * 0.38, 3.5, off + 0.05); g.mat(MAT.PMETAL, o.frame); g.box(x, 3.55, off + 0.1, st * 0.8, 0.14, 0.2).box(x, 2.5, off + 0.07, st * 0.76, 0.07, 0.1); if (door) g.box(x, 1.8, off + 0.08, 0.1, 3, 0.12); if (s === 0 && !door) windows.push([x, 1.5, off, 0]); }
    g.mat(MAT.RENDER, o.trim).box(0, GF - 0.05, off + 0.25, 2 * L + 0.8, 0.35, 0.6); g.box(0, TOP + 0.45, off - 0.15, 2 * L + 0.1, 0.9, 0.36); g.pop();
  }
  // roof deck, plant at the back, the lift room
  g.mat(MAT.INTERIOR, 0x8b877d); span(g, 0.3 - X, TOP - 0.02, 0.3 - Z, X - 0.3, TOP + 0.1, Z - 0.3);
  g.mat(MAT.PMETAL, 0xc6cac6); for (const x of [-7.4, 7.4]) g.box(x, TOP + 0.85, -6, 2.6, 1.5, 2.4); g.mat(MAT.FLAT, DARK); for (const x of [-7.4, 7.4]) g.cyl(x, TOP + 1.64, -6, 0.85, 0.85, 0.08, 'y', 12);
  g.mat(MAT.METAL, STEEL); rod(g, [8.6, TOP, -1.6], [8.6, TOP + 5.5, -1.6], 0.05, 5); for (const y of [4, 4.8]) g.box(8.6, TOP + y, -1.6, 1.3, 0.05, 0.05);
  // awning over the door and the name along the street front and down both flanks
  g.mat(MAT.PMETAL, o.sign); span(g, -3.4, 3.72, Z, 3.4, 3.98, Z + 1.5);
  for (const s of [0, 1, 3]) { const off = s ? X : Z, L = s ? 8.2 : 9.4; g.push(0, 0, 0, 0, s * PI / 2).mat(MAT.SIGN, o.sign); span(g, -L, TOP - 2.7, off + 0.42, L, TOP + 0.5, off + 0.62); g.mat(MAT.SIGN, GOLD); span(g, -L, TOP - 2.82, off + 0.42, L, TOP - 2.7, off + 0.66); const k = s ? 0.86 : 1; text(g, o.name[0], 0, TOP + 0.2, off + 0.66, o.px * k, o.ink, MAT.SIGN); text(g, o.name[1], 0, TOP - 1.95, off + 0.66, 0.13, GOLD, MAT.SIGN); g.pop(); }
  // cash machines by the door
  for (const x of [-8.3, 8.3]) { g.mat(MAT.SIGN, o.sign).box(x, 1.5, Z + 0.12, 1, 1.9, 0.24); g.mat(MAT.LIGHT, 0xbfe6ea).box(x, 1.75, Z + 0.26, 0.55, 0.42, 0.04); g.mat(MAT.METAL, STEEL).box(x, 1.25, Z + 0.3, 0.6, 0.1, 0.16); text(g, 'CASH', x, 2.32, Z + 0.26, 0.05, WHITE, MAT.SIGN); }
}

/** Sitting up on the parapet, ears pricked, a gold coin in the mouth. Faces +Z. */
function dingo(g: Geo) {
  const TAN = 0xc4803a, PALE = 0xeed9b4;
  g.mat(MAT.RENDER, 0xd9c49a).box(0, 0.35, 0, 4.4, 0.7, 4.6, { bevel: 0.08 }); g.push(0, 0.7, 0).mat(MAT.PMETAL, TAN);
  g.push(0, 1.75, -0.45, -0.42).sphere(0, 0, 0, 1.05, 1.95, 1.1, 12, 8).pop(); for (const k of [-1, 1]) { g.sphere(k * 0.85, 0.75, -0.7, 0.6, 0.85, 1.05, 9, 6); g.cyl(k * 0.5, 1.1, 0.95, 0.3, 0.24, 2.2, 'y', 8, false); }
  rod(g, [0, 0.5, -1.5], [1.5, 0.45, -1.5], 0.3, 7); rod(g, [1.5, 0.45, -1.5], [2, 0.7, -0.6], 0.26, 7);
  g.mat(MAT.PMETAL, PALE).sphere(0, 2.05, 0.42, 0.72, 1.15, 0.5, 10, 7); for (const k of [-1, 1]) { g.sphere(k * 0.5, 0.16, 1.2, 0.34, 0.2, 0.5, 8, 5); g.sphere(k * 0.95, 0.16, 0.25, 0.32, 0.18, 0.55, 8, 5); } g.sphere(2.05, 0.8, -0.35, 0.28, 0.28, 0.36, 7, 5);
  g.mat(MAT.PMETAL, TAN).sphere(0, 3.9, 0.35, 0.92, 0.85, 0.9, 12, 8).box(0, 3.75, 1.35, 0.72, 0.55, 1.3, { bevel: 0.12 }); g.mat(MAT.PMETAL, PALE).box(0, 3.45, 1.25, 0.66, 0.22, 1.2, { bevel: 0.06 }); g.mat(MAT.FLAT, DARK).sphere(0, 3.98, 2, 0.24, 0.18, 0.18, 7, 5); for (const k of [-1, 1]) g.sphere(k * 0.42, 4.15, 1.06, 0.13, 0.15, 0.1, 6, 4);
  for (const k of [-1, 1]) { g.mat(MAT.PMETAL, TAN).box(k * 0.58, 4.95, 0.2, 0.66, 1.15, 0.3, { taper: [0.08, 0.3], rz: -k * 0.16 }); g.mat(MAT.PMETAL, PALE).box(k * 0.58, 4.85, 0.33, 0.36, 0.75, 0.1, { taper: [0.08, 0.4], rz: -k * 0.16 }); }
  g.mat(MAT.METAL, GOLD).cyl(0, 3.15, 1.85, 0.72, 0.72, 0.18, 'z', 18); g.mat(MAT.SIGN, 0xf6d774).cyl(0, 3.15, 1.96, 0.52, 0.52, 0.04, 'z', 16); g.pop();
}
/** A garden-variety welf: hat, beard, big ears, both arms round a sack. Faces +Z. */
function welf(g: Geo) {
  const SKIN = 0xdda483, PLUM = 0x5b2f63;
  g.mat(MAT.RENDER, 0xe4e6dc).box(0, 0.35, 0, 4.4, 0.7, 4.6, { bevel: 0.08 }); g.push(0, 0.7, 0);
  for (const k of [-1, 1]) g.mat(MAT.PMETAL, 0x4a3224).sphere(k * 0.6, 0.25, 0.55, 0.52, 0.32, 0.9, 9, 6);
  g.mat(MAT.PMETAL, PLUM).cyl(0, 1.45, 0, 1.35, 0.85, 2.5, 'y', 14); g.mat(MAT.PMETAL, 0x2b2320).cyl(0, 1.2, 0, 1.36, 1.29, 0.3, 'y', 14); for (const k of [-1, 1]) { rod(g, [k * 0.8, 2.3, 0.1], [k * 1.15, 1.6, 0.9], 0.32, 7); rod(g, [k * 1.15, 1.6, 0.9], [k * 0.55, 1.45, 1.75], 0.28, 7); }
  g.mat(MAT.PMETAL, SKIN).sphere(0, 3.15, 0.1, 0.88, 0.85, 0.85, 12, 8).sphere(0, 3.1, 1, 0.24, 0.22, 0.24, 8, 5); for (const k of [-1, 1]) { g.mat(MAT.PMETAL, SKIN).box(k * 1.2, 3.35, 0, 0.3, 1, 0.5, { taper: [0.1, 0.1], rz: -k * 1.05 }).sphere(k * 0.5, 1.45, 1.9, 0.28, 0.28, 0.28, 7, 5); g.mat(MAT.FLAT, DARK).sphere(k * 0.32, 3.35, 0.86, 0.1, 0.13, 0.08, 6, 4); }
  g.mat(MAT.PMETAL, 0xf3f1ea).sphere(0, 2.5, 0.5, 0.82, 1, 0.55, 12, 7); for (const k of [-1, 1]) g.sphere(k * 0.34, 2.86, 0.96, 0.4, 0.18, 0.2, 8, 5);
  g.mat(MAT.PMETAL, 0xd2382c).cyl(0, 3.72, 0, 1.06, 1.02, 0.28, 'y', 14).cyl(0, 4.75, 0, 0.96, 0.02, 2, 'y', 14, false);
  g.mat(MAT.FABRIC, 0xb58d56).sphere(0, 1.15, 1.75, 0.95, 0.95, 0.72, 11, 7).cyl(0, 2.1, 1.75, 0.22, 0.42, 0.4, 'y', 9); g.mat(MAT.METAL, GOLD).cyl(0, 1.2, 2.48, 0.42, 0.42, 0.08, 'z', 14); for (const [x, y] of [[-0.2, 2.35], [0.18, 2.4], [0, 2.5]]) g.cyl(x, y, 1.75, 0.24, 0.24, 0.07, 'z', 10); g.pop();
}
function bendingo(s: Size, r: Rand): BuildingModel {
  const g = new Geo(), windows: Win[] = []; tower(g, windows, r, { wall: 0xcfa66c, trim: 0xe5cc9c, base: 0x7d5a40, frame: 0x24494a, glass: [0x3b5152, 0x46605f, 0x304546], sign: 0x14555a, ink: 0xfbeccb, stone: MAT.RENDER, up: true, name: ['BEN-DINGO', 'BANK  WE FETCH YOUR MONEY'], px: 0.42 });
  g.push(0, TOP + 0.1, 5.6); dingo(g); g.pop(); void s; return { geo: g, windows };
}
function commonwelf(s: Size, r: Rand): BuildingModel {
  const g = new Geo(), windows: Win[] = []; tower(g, windows, r, { wall: 0xa9cdb9, trim: 0xf0efe4, base: 0x5f4a68, frame: 0x54325c, glass: [0x4b4a5c, 0x57586b, 0x3d3d4e], sign: 0x54285e, ink: 0xd8f3e2, stone: MAT.RENDER, up: false, name: ['COMMON WELF', 'BANK  YOUR GOLD IS SAFE-ISH'], px: 0.38 });
  g.push(0, TOP + 0.1, 5.6); welf(g); g.pop(); void s; return { geo: g, windows };
}
/** Tarrin's Big Thing: nine metres of sausage in a slice of white, held up on a barbecue fork. Runs along X. */
function bigsnag(s: Size): BuildingModel {
  const g = new Geo(), Y = 9.4, SNAG = 0x9a4526, n = 14, L = 4.3, bend = (x: number) => Y + 1 + (x / L) ** 2 * 0.95;
  g.mat(MAT.CONCRETE, 0xb7b1a2).cyl(0, -0.3, 0, 4, 4, 1.8, 'y', 20); g.mat(MAT.BRICK, 0x9b5a42).box(0, 1.5, 0, 4.6, 1.8, 4.6); g.mat(MAT.RENDER, 0xe6dcc3).box(0, 2.45, 0, 4.9, 0.22, 4.9);
  for (let q = 0; q < 4; q++) { g.push(0, 0, 0, 0, q * PI / 2).mat(MAT.SIGN, 0xb3271f).box(0, 1.55, 2.33, 4.2, 1.35, 0.08); text(g, 'THE BIG', 0, 2.1, 2.39, 0.1, WHITE, MAT.SIGN); text(g, 'SNAG', 0, 1.5, 2.39, 0.12, 0xffd45e, MAT.SIGN); g.pop(); }
  // fork: timber handle, steel neck, two tines up through the bread
  g.mat(MAT.TIMBER, 0x6b4427).cyl(0, 4.2, 0, 0.62, 0.46, 3.4, 'y', 12); g.mat(MAT.METAL, GOLD).cyl(0, 5.95, 0, 0.5, 0.5, 0.25, 'y', 12); g.mat(MAT.METAL, 0xc4cacb).cyl(0, 6.7, 0, 0.3, 0.26, 1.5, 'y', 10).box(0, 7.5, 0, 3, 0.34, 0.5, { bevel: 0.08 }); for (const x of [-1.35, 1.35]) g.cyl(x, 10.1, 0, 0.2, 0.17, 5.2, 'y', 8).cyl(x, 13.2, 0, 0.17, 0.01, 1, 'y', 8);
  // bread, folded: crust outside, crumb inside
  for (const k of [-1, 1]) { const a = 0.62 * k; g.push(0, Y - 0.72, 0, a); g.mat(MAT.RENDER, 0xb87a3c).box(0, 1.35, k * 0.42, 5.9, 3.1, 0.24, { bevel: 0.1 }); g.mat(MAT.RENDER, 0xf6ead0).box(0, 1.38, k * 0.26, 5.6, 2.9, 0.18, { bevel: 0.05 }); g.pop(); } g.mat(MAT.RENDER, 0xb87a3c).cyl(0, Y - 0.78, 0, 0.52, 0.52, 5.9, 'x', 10);
  // the snag itself, a little curved, grill marks across it, sauce and onion on top
  g.mat(MAT.PMETAL, SNAG); for (let i = 0; i < n; i++) { const a = -L + i * 2 * L / n, b = a + 2 * L / n, ang = Math.atan2(bend(b) - bend(a), b - a); g.push((a + b) / 2, (bend(a) + bend(b)) / 2, 0, 0, 0, ang).cyl(0, 0, 0, 0.98, 0.98, 2 * L / n + 0.12, 'x', 14, false).pop(); } for (const k of [-1, 1]) { g.sphere(k * L, bend(L), 0, 0.85, 0.97, 0.97, 12, 8); g.mat(MAT.PMETAL, 0x6f2d18).sphere(k * (L + 0.82), bend(L) + 0.15, 0, 0.2, 0.18, 0.18, 6, 4).mat(MAT.PMETAL, SNAG); }
  g.mat(MAT.PMETAL, 0x532010); for (let i = 0; i < 7; i++) { const x = -3.5 + i * 1.17; for (const k of [-1, 1]) g.box(x, bend(x) + 0.42, k * 0.86, 0.2, 0.8, 0.12, { rx: -k * 0.45, rz: 0.35 }); }
  const P: [number, number, number][] = []; for (let i = 0; i <= 13; i++) { const x = -3.7 + i * 0.57; P.push([x, bend(x) + 0.95, (i % 2 ? 1 : -1) * 0.4]); } g.mat(MAT.PMETAL, 0xc9251b); for (let i = 1; i < P.length; i++) rod(g, P[i - 1], P[i], 0.19, 7); for (const p of P) g.sphere(p[0], p[1], p[2], 0.2, 0.2, 0.2, 7, 4);
  g.mat(MAT.PMETAL, 0xe9d9a4); for (let i = 0; i < 9; i++) { const x = -2.5 + i * 0.62, k = i % 2 ? 1 : -1; rod(g, [x, Y + 0.95 + (i % 3) * 0.12, k * 1.05], [x + 0.75, Y + 1.12, k * 1.32], 0.1, 5); }
  void s; return { geo: g, windows: [] };
}
export const buildings: Record<string, (s: Size, r: Rand) => BuildingModel> = { bendingo, commonwelf, bigsnag };
