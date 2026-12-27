// Second dressing pass on Southbound: what the highway trade and one small town left standing beside the road.
// Weighbridge with a rig still on it, roadworks nobody finished, a truck stop pylon, a memorial, a milk bar corner.
import { SIZE, CELL, N, clamp, dist, idx, type Rng } from '../sim/core';
import { KINDS, S, segDist, type MapData } from '../sim/maps';
import { Geo, MAT, type Model } from '../render/kit';

export const budget = 2600;
type P2 = [number, number];
type V = [number, number, number];
const C = SIZE / 2, M = (v: number) => SIZE - v, HALF = 16;
const centre = (z: number) => C - 22 * Math.sin(((z - C) / C) * Math.PI);   // same freeway centreline as the map

export function dress(m: MapData, r: Rng): void {
  const put = (k: string, x: number, z: number, a = 0) => { m.props.push({ k, x, z, r: a, s: 1 }); };
  const put2 = (k: string, x: number, z: number, a = 0) => { put(k, x, z, a); put(k, M(x), M(z), a + Math.PI); };
  /** Repaint open ground only, on both sides at once. */
  const paint2 = (s: number, from: readonly number[], test: (x: number, z: number) => boolean) => {
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (test((x + 0.5) * CELL, (z + 0.5) * CELL)) for (const i of [idx(x, z), idx(N - 1 - x, N - 1 - z)]) if (from.includes(m.surf[i])) m.surf[i] = s;
  };
  const track2 = (pts: P2[], w: number) => paint2(S.DIRT, [S.GRASS, S.CROP], (x, z) => pts.some((p, i) => i > 0 && segDist(x, z, pts[i - 1], p) < w / 2));
  /** Somebody drove through this wire. Cuts the run between two x positions, and its twin. */
  const breach2 = (z: number, x0: number, x1: number) => {
    for (const [a, b, zz] of [[x0, x1, z], [M(x1), M(x0), M(z)]]) {
      const i = m.fences.findIndex(f => f.k === 'wire' && f.z0 === zz && f.z1 === zz && Math.min(f.x0, f.x1) < a && Math.max(f.x0, f.x1) > b); if (i < 0) continue;
      const f = m.fences[i], lo = Math.min(f.x0, f.x1), hi = Math.max(f.x0, f.x1);
      m.fences.splice(i, 1, { ...f, x0: lo, x1: a }, { ...f, x0: b, x1: hi });
    }
  };
  const room: [number, number, number][] = [];                               // x, z, radius kept clear of trees
  const clear2 = (x: number, z: number, q: number) => { room.push([x, z, q], [M(x), M(z), q]); };

  // ---- milk bar on the corner of the old highway and the farm crossing, one in each town
  for (const [x, z, rot] of [[196.5, 174, 3], [M(196.5), M(174), 1]]) { const k = KINDS.shop; m.buildings.push({ x, z, w: k.w, d: k.d, h: k.h, rot, kind: 'shop', seed: r.int(1e9) }); }
  clear2(196, 174, 11); put2('southbound_milkbar', 188, 172.2, -Math.PI / 2); put2('southbound_street', 185.8, 168.8, 0.1); put2('bin', 187.6, 179.6, -Math.PI / 2); put2('ute', 186.4, 187, Math.PI);

  // ---- memorial on the church corner, facing the old highway
  put2('southbound_memorial', 200, 150, -Math.PI / 2); clear2(200, 150, 7); put2('car', 186, 141, Math.PI);
  put2('southbound_town', 182.5, 112, Math.PI); clear2(182.5, 108, 6);

  // ---- weighbridge: the last truck never got its ticket
  put2('southbound_weigh', 311, 134, 0); put2('southbound_rig', 311, 134.5, 0); clear2(311, 134, 10);

  // ---- overhead sign before each exit, and the pylon you look for when the fuel light is on
  { const z = 152, x = centre(z) + HALF + 8.5; put2('southbound_gantry', x, z, Math.PI); clear2(x - 2, z, 7); }
  put2('southbound_pylon', 274, 236, 0); clear2(274, 236, 4);
  put2('southbound_rig', 262, 241, Math.PI);

  // ---- roadworks on the verge below the interchange: a scraped strip, plant parked up, shoulder closed
  paint2(S.DIRT, [S.GRASS], (x, z) => x > 292 && x < 308 && z > 256 && z < 300);
  put2('southbound_roller', 298, 284, 0.25);
  for (const z of [262, 270, 278, 286]) put2('southbound_barrier', centre(z) - HALF - 7.4, z, Math.PI / 2);
  put2('southbound_cones', centre(296) - HALF - 7, 296.6, Math.PI / 2); put2('southbound_vms', 297, 304, 0.06);
  put2('pallet', 296, 268, 0.3); put2('pallet', 296.6, 265.6, 0.05); put2('crate', 295.4, 291, 0.4); clear2(300, 278, 9); clear2(300, 262, 8); clear2(301, 296, 8);

  // ---- depot: trailers waiting on a load, and one on trestles outside the welding shop
  for (const s of [-1, 1]) {
    put('southbound_trestle', 64, C + s * 60.5, Math.PI / 2); put('southbound_rig', 92, C + s * 14.5, s * Math.PI / 2);
    put('pallet', 73, C + s * 62, 0.2); put('crate', 55, C + s * 62.5, 0.1);
  }

  // ---- the estate: blades up, boards up, half the houses not
  for (const [x, z, a] of [[466, 246, 0], [466, 394, 0]]) put('southbound_street', x, z, a);
  for (const [x, z, a] of [[487, 366, 0], [500, 364, 0.1], [566, 337, 0.4], [580, 311.3, 0]]) put('southbound_forsale', x, z, a);
  for (const [x, z] of [[590, 335], [591.7, 336.6]]) put('pallet', x, z, r.range(0, 3));

  // ---- ways through the paddocks that are not on any map: broken wire and wheel ruts
  breach2(214, 104, 113); track2([[118, 164], [117, 196], [108, 214], [98, 226]], 5);
  breach2(138, 520, 529); track2([[520, 154], [525, 138], [530, 118], [548, 100]], 5);
  paint2(S.DIRT, [S.GRASS], (x, z) => { const d = dist(x, z, 452, 128); return d >= 12 && d < 16.5; });   // bare bank round each dam
  put2('ute', 106.5, 220, 2.5); clear2(108, 214, 6); clear2(117, 196, 5); clear2(118, 176, 5); clear2(525, 138, 5);

  m.trees = m.trees.filter(t => !room.some(([x, z, q]) => dist(t.x, t.z, x, z) < q));
  m.treeD.fill(0); for (const t of m.trees) { const i = idx(clamp(Math.floor(t.x / CELL), 0, N - 1), clamp(Math.floor(t.z / CELL), 0, N - 1)); m.treeD[i] = Math.min(1, m.treeD[i] + (t.k === 4 ? 0.3 : 0.5)); }
}

// ================================================================ models: +Z is the face you read
const GALV = 0x9aa0a0, STEEL = 0x5b5f60, BLACK = 0x1b1c1d, WHITE = 0xecebe4, GREEN = 0x1f6b45, BLUE = 0x22508f, ORANGE = 0xe0681f, YELLOW = 0xe0b020, CONC = 0xa7a399, PRIMER = 0x8c4a38;
const one = (g: Geo): Model => ({ parts: [{ name: 'hull', geo: g }] });
function rod(g: Geo, a: V, b: V, q: number, seg = 5) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(y / l), Math.atan2(x, z)).cyl(0, 0, 0, q, q, l, 'z', seg, false).pop();
}
// strokes on a 2 x 4 grid
const FONT: Record<string, number[][]> = {
  A: [[0, 0, 0, 3], [2, 0, 2, 3], [0, 3, 1, 4], [1, 4, 2, 3], [0, 1.7, 2, 1.7]], B: [[0, 0, 0, 4], [0, 4, 1.7, 4], [0, 2, 1.8, 2], [0, 0, 2, 0], [1.8, 2, 1.7, 4], [2, 0, 1.9, 2]], C: [[0, 0, 0, 4], [0, 4, 2, 4], [0, 0, 2, 0]],
  D: [[0, 0, 0, 4], [0, 4, 1.5, 4], [0, 0, 1.5, 0], [1.5, 4, 2, 3], [2, 3, 2, 1], [2, 1, 1.5, 0]], E: [[0, 0, 0, 4], [0, 4, 2, 4], [0, 2, 1.6, 2], [0, 0, 2, 0]], F: [[0, 0, 0, 4], [0, 4, 2, 4], [0, 2, 1.6, 2]],
  G: [[0, 0, 0, 4], [0, 4, 2, 4], [0, 0, 2, 0], [2, 0, 2, 2], [1.1, 2, 2, 2]], H: [[0, 0, 0, 4], [2, 0, 2, 4], [0, 2, 2, 2]], I: [[1, 0, 1, 4]], K: [[0, 0, 0, 4], [0, 1.8, 2, 4], [0.6, 2.4, 2, 0]], L: [[0, 0, 0, 4], [0, 0, 2, 0]],
  M: [[0, 0, 0, 4], [2, 0, 2, 4], [0, 4, 1, 2], [1, 2, 2, 4]], N: [[0, 0, 0, 4], [2, 0, 2, 4], [0, 4, 2, 0]], O: [[0, 0, 0, 4], [2, 0, 2, 4], [0, 4, 2, 4], [0, 0, 2, 0]], P: [[0, 0, 0, 4], [0, 4, 2, 4], [2, 4, 2, 2], [0, 2, 2, 2]],
  R: [[0, 0, 0, 4], [0, 4, 2, 4], [2, 4, 2, 2], [0, 2, 2, 2], [0.8, 2, 2, 0]], S: [[0, 4, 2, 4], [0, 4, 0, 2], [0, 2, 2, 2], [2, 2, 2, 0], [0, 0, 2, 0]], T: [[1, 0, 1, 4], [0, 4, 2, 4]], U: [[0, 0, 0, 4], [2, 0, 2, 4], [0, 0, 2, 0]],
  X: [[0, 0, 2, 4], [0, 4, 2, 0]], V: [[0, 4, 1, 0], [1, 0, 2, 4]], W: [[0, 4, 0.4, 0], [0.4, 0, 1, 2.6], [1, 2.6, 1.6, 0], [1.6, 0, 2, 4]], Y: [[0, 4, 1, 2], [2, 4, 1, 2], [1, 0, 1, 2]], '.': [[0.8, 0, 1.2, 0]],
  '1': [[1, 0, 1, 4], [0.4, 3.3, 1, 4]], '2': [[0, 4, 2, 4], [2, 4, 2, 2], [0, 2, 2, 2], [0, 2, 0, 0], [0, 0, 2, 0]], '3': [[0, 4, 2, 4], [2, 0, 2, 4], [0.4, 2, 2, 2], [0, 0, 2, 0]], '4': [[0, 4, 0, 2], [0, 2, 2, 2], [2, 0, 2, 4]],
  '5': [[0, 4, 2, 4], [0, 4, 0, 2], [0, 2, 2, 2], [2, 2, 2, 0], [0, 0, 2, 0]], '8': [[0, 0, 0, 4], [2, 0, 2, 4], [0, 4, 2, 4], [0, 2, 2, 2], [0, 0, 2, 0]], '9': [[2, 0, 2, 4], [0, 4, 2, 4], [0, 4, 0, 2], [0, 2, 2, 2], [0, 0, 2, 0]],
};
/** Lettering centred on x, sitting on y, on the +Z face at z, h metres tall. */
function text(g: Geo, s: string, x: number, y: number, z: number, h: number, maxW = 99) {
  const u = h / 4, wd = (s.length * 3.1 - 1.1) * u, sx = Math.min(1, maxW / wd) * u, t = h * 0.08; let cx = x - ((s.length * 3.1 - 1.1) * sx) / 2;
  for (const c of s) {
    for (const [a, b, p, q] of FONT[c] ?? []) {
      const X0 = cx + a * sx, Y0 = y + b * u, X1 = cx + p * sx, Y1 = y + q * u, l = Math.hypot(X1 - X0, Y1 - Y0), ux = ((X1 - X0) / l) * t, uy = ((Y1 - Y0) / l) * t, A = X0 - ux, B = Y0 - uy, D = X1 + ux, E = Y1 + uy;
      g.quad([A + uy, B - ux, z], [D + uy, E - ux, z], [D - uy, E + ux, z], [A - uy, B + ux, z]);
    }
    cx += 3.1 * sx;
  }
}
/** Sign panel with a pale border. */
const panel = (g: Geo, x: number, y: number, z: number, w: number, h: number, col: number) => { g.mat(MAT.FLAT, WHITE).box(x, y, z, w, h, 0.05).mat(MAT.FLAT, col).box(x, y, z + 0.02, w - 0.14, h - 0.14, 0.05); };

/** Cantilever over the left lanes. The column stands on the verge at the origin and the arm reaches +X. */
function gantry(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, CONC).box(0, 0.1, 0, 1.5, 0.7, 1.5, { bevel: 0.06 }); g.mat(MAT.METAL, GALV).box(0, 0.48, 0, 0.95, 0.06, 0.95).cyl(0, 4.1, 0, 0.3, 0.22, 7.3, 'y', 12);
  for (const x of [-0.38, 0.38]) for (const z of [-0.38, 0.38]) g.mat(MAT.METAL, STEEL).box(x, 0.56, z, 0.07, 0.12, 0.07);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; g.mat(MAT.METAL, GALV).box(Math.cos(a) * 0.36, 0.72, Math.sin(a) * 0.36, 0.34, 0.45, 0.03, { ry: -a, taper: [0.3, 1] }); }   // gussets
  for (const y of [6.3, 7.4]) for (const z of [-0.28, 0.28]) rod(g, [0, y, z], [9, y, z], 0.07, 6);
  for (let i = 0; i < 9; i++) for (const z of [-0.28, 0.28]) rod(g, [i, i % 2 ? 6.3 : 7.4, z], [i + 1, i % 2 ? 7.4 : 6.3, z], 0.035, 4);
  for (let i = 1; i < 10; i += 2) for (const y of [6.3, 7.4]) rod(g, [i, y, -0.28], [i, y, 0.28], 0.03, 4);
  panel(g, 3.1, 7, 0.42, 4.4, 2.5, BLUE); panel(g, 7.2, 7, 0.42, 3.3, 2.5, GREEN); g.mat(MAT.FLAT, WHITE);
  text(g, 'ROADHOUSE', 3.1, 7.35, 0.475, 0.5, 3.9); text(g, 'FUEL FOOD', 3.1, 6.55, 0.475, 0.42, 3.4); text(g, 'NEXT LEFT', 3.1, 5.98, 0.475, 0.3, 2.6);
  text(g, 'HUME', 7.2, 7.35, 0.475, 0.5); text(g, 'FWY', 7.2, 6.55, 0.475, 0.42);
  g.box(7.2, 6.12, 0.47, 1.2, 0.07, 0.01);
  return one(g);
}
/** Full length deck set flush, side rails to keep the trailer honest, readout on a post. */
function weigh(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, CONC).box(0, -0.12, 0, 4, 0.3, 21);
  for (let i = 0; i < 6; i++) g.mat(MAT.METAL, i % 2 ? 0x6b6e6c : 0x757876).box(0, 0.02, -7.9 + i * 3.16, 3.2, 0.08, 3.1);
  for (const s of [-1, 1]) {
    g.mat(MAT.FLAT, YELLOW).box(s * 1.72, 0.2, 0, 0.12, 0.26, 19); for (let i = 0; i < 8; i++) g.mat(MAT.FLAT, BLACK).box(s * 1.72, 0.2, -8.4 + i * 2.4, 0.13, 0.27, 0.45);
  }
  g.mat(MAT.METAL, GALV).box(-2.6, 1.3, 9.4, 0.1, 2.6, 0.1).box(-2.6, 1.3, -9.4, 0.1, 2.6, 0.1);
  g.mat(MAT.FLAT, BLACK).box(-2.6, 2.7, 9.4, 1.1, 0.5, 0.16); g.mat(MAT.LIGHT, 0xff5a30); text(g, '42.5', -2.6, 2.55, 9.485, 0.3);
  g.push(-2.6, 0, -9.4, 0, Math.PI); panel(g, 0, 2.5, 0.08, 1.7, 1.1, WHITE); g.mat(MAT.FLAT, BLACK); text(g, 'ALL TRUCKS', 0, 2.65, 0.135, 0.2, 1.4); text(g, 'STOP', 0, 2.15, 0.135, 0.34); g.pop();
  return one(g);
}
/** Price board on two box-section legs, same both sides. */
function pylon(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, CONC).box(0, 0.1, 0, 4.2, 0.5, 1.6, { bevel: 0.06 }); g.mat(MAT.METAL, 0xd8d8d2).box(-1.35, 5, 0, 0.3, 10, 0.3).box(1.35, 5, 0, 0.3, 10, 0.3);
  g.mat(MAT.FLAT, 0xb8321f).box(0, 9.5, 0, 4.6, 2, 0.5, { bevel: 0.08 }); g.mat(MAT.FLAT, WHITE).box(0, 6.6, 0, 3.8, 3.6, 0.42, { bevel: 0.05 });
  for (const a of [0, Math.PI]) {
    g.push(0, 0, 0, 0, a).mat(MAT.FLAT, WHITE); text(g, 'CORELLA', 0, 9.55, 0.26, 0.62, 3.9); text(g, 'ROADHOUSE', 0, 8.8, 0.26, 0.42, 3.9);
    for (const [i, [n, v]] of ([['DIESEL', '3.89'], ['ULP', '3.45'], ['SHOWERS', '']] as const).entries()) {
      const y = 7.55 - i * 1.15; g.mat(MAT.FLAT, BLACK); text(g, n, v ? -0.85 : 0, y - 0.18, 0.225, 0.36, v ? 1.6 : 2.6);
      if (v) { g.box(0.95, y, 0.21, 1.5, 0.8, 0.05).mat(MAT.LIGHT, 0xffa030); text(g, v, 0.95, y - 0.25, 0.245, 0.5, 1.25); }
    }
    g.pop();
  }
  return one(g);
}
/** Cab-over prime mover and a tautliner, 17 m, centred on the origin and facing +Z. */
function rig(): Model {
  const g = new Geo(), cab = 0x7d2620;
  g.mat(MAT.METAL, 0x2c2e30).box(0, 0.95, 5.6, 0.9, 0.24, 5.4);
  g.mat(MAT.FLAT, cab).box(0, 2.05, 7.35, 2.45, 2.1, 2.1, { bevel: 0.1, taper: [0.97, 0.93] }).box(0, 3.35, 7.1, 2.2, 0.6, 1.5, { taper: [0.9, 0.5], shear: [0, -0.3] });
  g.mat(MAT.GLASS, 0x20282c).box(0, 2.6, 8.36, 2.1, 0.8, 0.08, { rx: -0.07 }); for (const s of [-1, 1]) g.box(s * 1.2, 2.55, 7.6, 0.06, 0.7, 0.95);
  g.mat(MAT.FLAT, BLACK).box(0, 1.65, 8.41, 1.7, 0.6, 0.05); for (const s of [-1, 1]) g.box(s * 1.42, 2.5, 8.25, 0.2, 0.75, 0.12);
  g.mat(MAT.METAL, 0xb9bdbe).box(0, 0.75, 8.6, 2.5, 0.5, 0.16); for (const x of [-0.95, -0.4, 0.4, 0.95]) rod(g, [x, 0.6, 8.68], [x, 2, 8.68], 0.035); for (const y of [1.3, 2]) rod(g, [-1.1, y, 8.7], [1.1, y, 8.7], 0.045);   // bullbar, decent one
  for (const s of [-1, 1]) { g.mat(MAT.LIGHT, 0xfff0c8).box(s * 0.98, 1.2, 8.44, 0.36, 0.2, 0.04); g.mat(MAT.METAL, 0xb9bdbe).cyl(s * 1.08, 0.85, 5.6, 0.3, 0.3, 1.2, 'z', 9); rod(g, [s * 1.1, 1.1, 6.1], [s * 1.1, 4, 6.1], 0.07, 6); }
  // trailer
  g.mat(MAT.METAL, 0x33363a).box(-0.45, 1.15, -1.8, 0.14, 0.32, 13).box(0.45, 1.15, -1.8, 0.14, 0.32, 13); g.mat(MAT.FLAT, 0xd3cfc2).box(0, 1.4, -1.7, 2.5, 0.16, 13.6).box(0, 4.18, -1.7, 2.5, 0.12, 13.6).box(0, 2.8, 5.06, 2.5, 2.7, 0.08).box(0, 2.8, -8.46, 2.5, 2.7, 0.08);
  g.mat(MAT.FLAT, 0x39607a).box(0, 2.78, -1.7, 2.46, 2.66, 13.4); g.mat(MAT.FLAT, 0x24404f); for (const s of [-1, 1]) for (let i = 0; i < 13; i++) g.box(s * 1.24, 1.62, -7.9 + i * 1.04, 0.04, 0.4, 0.06);   // curtain buckles
  for (const s of [-1, 1]) { g.push(0, 0, -1.7, 0, s * Math.PI / 2).mat(MAT.FLAT, WHITE); text(g, 'MURRAY HAULAGE', 0, 2.6, 1.245, 0.85, 10.5); g.pop(); g.mat(MAT.METAL, STEEL).box(s * 0.85, 0.75, 2.4, 0.12, 1, 0.12); }
  g.mat(MAT.FLAT, 0xb02a20).box(-0.95, 1.15, -8.52, 0.4, 0.16, 0.04).box(0.95, 1.15, -8.52, 0.4, 0.16, 0.04);
  for (const s of [-1, 1]) for (const z of [7.4, 4.4, 3.2, -4.8, -6.1, -7.4]) { const w = z > 7 ? 0.32 : 0.56; g.mat(MAT.RUBBER, 0x17171a).cyl(s * (1.2 - w / 2), 0.5, z, 0.5, 0.5, w, 'x', 11).mat(MAT.METAL, 0xa8acad).cyl(s * 1.2, 0.5, z, 0.25, 0.22, 0.05, 'x', 8); }
  return one(g);
}
/** Skel trailer in red primer, up on trestles, welder and a stool still beside it. */
function trestle(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, PRIMER); for (const s of [-1, 1]) { g.box(s * 0.48, 1.2, 0, 0.03, 0.42, 11).box(s * 0.48, 1.42, 0, 0.18, 0.03, 11).box(s * 0.48, 0.98, 0, 0.18, 0.03, 11); }   // I-beams, flange and web
  for (let i = 0; i < 9; i++) g.box(0, 1.24, -5 + i * 1.25, i % 4 === 0 ? 2.45 : 0.95, 0.16, 0.1);
  g.box(0, 1.24, 5.48, 2.45, 0.24, 0.12);
  g.mat(MAT.METAL, STEEL); for (const z of [-3.9, 3.7]) { g.box(0, 0.92, z, 1.7, 0.1, 0.1); for (const s of [-1, 1]) for (const t of [-1, 1]) rod(g, [s * 0.75, 0.9, z], [s * 0.85, 0, z + t * 0.4], 0.035, 4); }
  for (const [z, ry] of [[-6.6, 0], [-7.6, 0.2]]) g.push(1.3, 0, z, 0, ry).mat(MAT.RUBBER, 0x17171a).cyl(0, 0.16, 0, 0.5, 0.5, 0.3, 'y', 12).cyl(0, 0.47, 0, 0.5, 0.5, 0.3, 'y', 12).pop();
  g.mat(MAT.FLAT, 0xb8321f).box(2.1, 0.55, 1, 0.5, 0.7, 0.85, { bevel: 0.05 }); g.mat(MAT.FLAT, BLACK).box(2.1, 0.62, 1.44, 0.36, 0.34, 0.03); g.mat(MAT.RUBBER, 0x17171a).cyl(2.1, 0.14, 0.75, 0.14, 0.14, 0.62, 'x', 8);
  g.mat(MAT.FLAT, BLACK); rod(g, [1.9, 0.45, 1.4], [1.3, 0.03, 2], 0.025); rod(g, [1.3, 0.03, 2], [0.9, 0.03, 0.9], 0.025); rod(g, [0.9, 0.03, 0.9], [0.5, 1.45, 0.5], 0.025);
  g.mat(MAT.METAL, STEEL).cyl(1.3, 0.48, -0.4, 0.17, 0.17, 0.05, 'y', 9); for (const a of [0, 2.1, 4.2]) rod(g, [1.3, 0.46, -0.4], [1.3 + Math.cos(a) * 0.2, 0, -0.4 + Math.sin(a) * 0.2], 0.018, 4);
  for (const [i, c] of [0x2a2c2e, 0x7d2620].entries()) g.mat(MAT.FLAT, c).cyl(2.2, 0.75, -1.4 - i * 0.34, 0.14, 0.14, 1.4, 'y', 9).cyl(2.2, 1.5, -1.4 - i * 0.34, 0.12, 0.04, 0.16, 'y', 9);   // gas bottles
  return one(g);
}
/** Twin-drum roller, parked with the key gone. */
function roller(): Model {
  const g = new Geo();
  for (const z of [-1.55, 1.55]) { g.mat(MAT.METAL, 0x7d8180).cyl(0, 0.6, z, 0.6, 0.6, 1.7, 'x', 18); g.mat(MAT.FLAT, YELLOW); for (const s of [-1, 1]) g.box(s * 0.94, 0.8, z, 0.1, 0.6, 0.5); g.box(0, 1.3, z, 1.98, 0.16, 0.6); }
  g.mat(MAT.FLAT, YELLOW).box(0, 1.35, 1.2, 1.5, 0.75, 1.5, { bevel: 0.08 }).box(0, 1.35, -1.25, 1.5, 0.7, 1.3, { bevel: 0.08 }); g.mat(MAT.METAL, 0x2f3133).box(0, 0.95, 0, 0.7, 0.4, 1.6);
  g.mat(MAT.FLAT, BLACK).box(0, 1.35, 1.97, 1.1, 0.45, 0.04).box(0, 1.6, -0.35, 0.5, 0.12, 0.5).box(0, 1.95, -0.62, 0.5, 0.6, 0.1); rod(g, [0, 1.5, 0.4], [0, 1.95, 0.15], 0.03); g.cyl(0, 1.98, 0.13, 0.19, 0.19, 0.03, 'y', 10);
  for (const x of [-0.7, 0.7]) for (const z of [-1.05, 0.55]) rod(g, [x, 1.6, z], [x, 2.85, z], 0.035); g.mat(MAT.FLAT, YELLOW).box(0, 2.9, -0.25, 1.7, 0.08, 2); g.mat(MAT.FLAT, ORANGE).cyl(0.6, 3.03, 0.5, 0.08, 0.07, 0.18, 'y', 8);
  return one(g);
}
/** Three water-filled barriers linked end to end, along X. */
function barrier(): Model {
  const g = new Geo();
  for (let i = 0; i < 3; i++) { const x = (i - 1) * 2.05; g.mat(MAT.FLAT, i === 1 ? WHITE : ORANGE).box(x, 0.18, 0, 1.98, 0.36, 0.62, { bevel: 0.03 }).box(x, 0.66, 0, 1.94, 0.62, 0.5, { taper: [1, 0.45] }); g.mat(MAT.FLAT, BLACK).box(x - 0.5, 0.06, 0, 0.36, 0.13, 0.64).box(x + 0.5, 0.06, 0, 0.36, 0.13, 0.64); }
  return one(g);
}
/** A shoulder taper of cones along X, one of them down. */
function cones(): Model {
  const g = new Geo();
  for (let i = 0; i < 6; i++) {
    g.push(-6 + i * 2.4, i === 4 ? 0.2 : 0, (i - 2.5) * 0.22, i === 4 ? 1.45 : 0, i);
    g.mat(MAT.FLAT, BLACK).box(0, 0.03, 0, 0.42, 0.06, 0.42).mat(MAT.FLAT, ORANGE).cyl(0, 0.41, 0, 0.16, 0.03, 0.7, 'y', 9).mat(MAT.FLAT, WHITE).cyl(0, 0.46, 0, 0.125, 0.092, 0.18, 'y', 9, false).pop();
  }
  return one(g);
}
/** Trailer-mounted message board. */
function vms(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, ORANGE).box(0, 0.6, 0, 1.5, 0.16, 2.2).box(0, 0.85, -0.3, 1, 0.4, 0.8); rod(g, [0, 0.6, 1], [0, 0.45, 2.1], 0.05); g.mat(MAT.RUBBER, 0x17171a).cyl(-0.86, 0.32, -0.1, 0.32, 0.32, 0.2, 'x', 12).cyl(0.86, 0.32, -0.1, 0.32, 0.32, 0.2, 'x', 12);
  g.mat(MAT.METAL, STEEL).box(0, 1.4, 0, 0.16, 1.7, 0.16); for (const s of [-1, 1]) for (const z of [-1, 1]) rod(g, [s * 0.75, 0.6, z], [s * 0.95, 0, z], 0.035);
  g.mat(MAT.FLAT, BLACK).box(0, 3, 0, 3.4, 2, 0.2, { bevel: 0.03 }); g.mat(MAT.LIGHT, 0xffa92a); text(g, 'FREEWAY', 0, 3.35, 0.108, 0.42, 2.9); text(g, 'CLOSED', 0, 2.75, 0.108, 0.42, 2.9); text(g, 'GO BACK', 0, 2.18, 0.108, 0.4, 2.9);
  g.mat(MAT.FLAT, 0x1d2b45).box(0, 4.2, -0.62, 2.2, 0.05, 1, { rx: 0.2 });
  return one(g);
}
/** Granite obelisk on steps, chain on short bollards, flag at half mast. */
function memorial(): Model {
  const g = new Geo(), stone = 0xb4afa4;
  g.mat(MAT.FLAT, 0x8f8b82).box(0, 0.02, 0, 7, 0.16, 7); g.mat(MAT.FLAT, stone).box(0, 0.24, 0, 3.2, 0.3, 3.2, { bevel: 0.03 }).box(0, 0.52, 0, 2.3, 0.28, 2.3, { bevel: 0.03 }).box(0, 1.35, 0, 1.4, 1.4, 1.4, { bevel: 0.04 }).box(0, 2.13, 0, 1.6, 0.18, 1.6, { bevel: 0.04 });
  g.box(0, 4.1, 0, 0.95, 3.8, 0.95, { taper: [0.68, 0.68] }).box(0, 6.18, 0, 0.646, 0.4, 0.646, { taper: [0.04, 0.04] });
  g.mat(MAT.FLAT, 0x35322e).box(0, 1.4, 0.7, 1.1, 1, 0.03); g.mat(MAT.FLAT, 0xc9a85a); text(g, 'LEST WE', 0, 1.6, 0.72, 0.17, 0.9); text(g, 'FORGET', 0, 1.33, 0.72, 0.17, 0.9); for (const y of [1.02, 1.12, 1.22]) g.box(0, y, 0.718, 0.75, 0.022, 0.006);
  for (const [x, c] of [[-0.45, 0xa02a24], [0.1, 0x47603a], [0.5, 0xa02a24]] as const) g.mat(MAT.FLAT, 0x47603a).cyl(x, 0.7, 1.02, 0.17, 0.17, 0.06, 'y', 10).mat(MAT.FLAT, c).cyl(x, 0.74, 1.02, 0.13, 0.1, 0.05, 'y', 8);   // wreaths
  const P: P2[] = [[1, 3.2], [3.2, 3.2], [3.2, 0], [3.2, -3.2], [0, -3.2], [-3.2, -3.2], [-3.2, 0], [-3.2, 3.2], [-1, 3.2]];
  P.forEach(([x, z], i) => { g.mat(MAT.FLAT, stone).cyl(x, 0.45, z, 0.13, 0.1, 0.8, 'y', 8); if (i) { const [a, b] = P[i - 1], mx = (a + x) / 2, mz = (b + z) / 2; g.mat(MAT.METAL, 0x2c2e30); rod(g, [a, 0.75, b], [mx, 0.5, mz], 0.022, 4); rod(g, [mx, 0.5, mz], [x, 0.75, z], 0.022, 4); } });
  g.mat(MAT.LEAF, 0x5d7050); for (const s of [-1, 1]) g.box(s * 2.4, 0.3, -0.2, 0.55, 0.5, 4.2, { bevel: 0.12 });   // rosemary
  g.mat(MAT.FLAT, WHITE).cyl(2.4, 4, -2.6, 0.06, 0.035, 8, 'y', 8).sphere(2.4, 8.05, -2.6, 0.09, 0.09, 0.09, 6, 4);
  g.mat(MAT.FABRIC, 0x24386f).box(2.4, 4.9, -2.32, 0.03, 0.85, 0.5).mat(MAT.FABRIC, 0x1f3163).box(2.44, 4.84, -1.9, 0.03, 0.85, 0.4, { ry: 0.2 });
  return one(g);
}
/** Footpath outside the milk bar: bench, ice freezer, paper stand and the board that comes in at six. */
function milkbar(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, WHITE).box(2.6, 0.75, 0, 1.7, 1.4, 0.75, { bevel: 0.05 }); g.mat(MAT.FLAT, 0x2f7fb0).box(2.6, 1.15, 0.385, 1.6, 0.45, 0.02); g.mat(MAT.FLAT, WHITE); text(g, 'ICE', 2.6, 1, 0.4, 0.3);
  g.mat(MAT.FLAT, 0x7b6a55); for (const z of [-0.12, 0.05, 0.22]) g.box(0.3, 0.46, z, 1.8, 0.05, 0.13); for (const y of [0.68, 0.85]) g.box(0.3, y, -0.24, 1.8, 0.12, 0.04);
  g.mat(MAT.METAL, 0x2c2e30); for (const x of [-0.4, 1]) { g.box(x, 0.22, 0.05, 0.06, 0.44, 0.4); g.box(x, 0.65, -0.21, 0.05, 0.5, 0.05); }
  g.mat(MAT.FLAT, YELLOW); for (const s of [-1, 1]) g.box(-2, 0.62, 1.1 + s * 0.2, 0.85, 1.2, 0.04, { rx: -s * 0.24 });
  g.push(-2, 0, 1.1, 0, 0).push(0, 0.62, 0.225, -0.24).mat(MAT.FLAT, 0x9c2a22); text(g, 'MILK', 0, 0.14, 0.003, 0.3, 0.7); text(g, 'BAR', 0, -0.3, 0.003, 0.3, 0.7); g.pop().pop();
  g.mat(MAT.METAL, STEEL).box(-1.1, 0.5, -0.1, 0.5, 1, 0.4); g.mat(MAT.FLAT, WHITE).box(-1.1, 0.75, 0.11, 0.42, 0.36, 0.02); g.mat(MAT.FLAT, BLACK).box(-1.1, 0.86, 0.123, 0.34, 0.06, 0.01).box(-1.1, 0.7, 0.123, 0.34, 0.12, 0.01);
  return one(g);
}
/** Town entry sign on two sleepers with a stone skirt. */
function town(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, 0x8b7f6c).box(0, 0.3, 0, 5.2, 0.7, 0.8, { bevel: 0.08 }); g.mat(MAT.FLAT, 0x6d5a45).box(-2.3, 1.4, 0, 0.26, 2.9, 0.26).box(2.3, 1.4, 0, 0.26, 2.9, 0.26);
  panel(g, 0, 1.85, 0.1, 4.3, 1.75, GREEN); g.mat(MAT.FLAT, WHITE); text(g, 'WELCOME TO', 0, 2.3, 0.155, 0.2, 3); text(g, 'CORELLA CREEK', 0, 1.7, 0.155, 0.4, 3.9); text(g, 'POP 412', 0, 1.25, 0.155, 0.22);
  g.mat(MAT.LEAF, 0x6d7a55); for (const x of [-1.8, -0.6, 0.7, 1.9]) g.sphere(x, 0.35, 0.75, 0.5, 0.35, 0.35, 7, 4);
  return one(g);
}
/** Estate agent's board. */
function forsale(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, 0x9b8a6d).box(-1.05, 1.15, 0, 0.09, 2.5, 0.09).box(1.05, 1.15, 0, 0.09, 2.5, 0.09); g.mat(MAT.FLAT, WHITE).box(0, 1.65, 0.06, 2.4, 1.6, 0.03); g.mat(MAT.FLAT, 0x9c2a22).box(0, 2.1, 0.07, 2.4, 0.66, 0.03);
  g.mat(MAT.FLAT, WHITE); text(g, 'FOR SALE', 0, 1.93, 0.09, 0.34, 2.1); g.mat(MAT.FLAT, BLACK); text(g, 'LOT 14', 0, 1.4, 0.08, 0.26); text(g, 'TITLED', 0, 1.02, 0.08, 0.2);
  return one(g);
}
/** Street-name blades, readable from both sides. */
function street(): Model {
  const g = new Geo();
  g.mat(MAT.METAL, GALV).cyl(0, 1.45, 0, 0.035, 0.035, 3, 'y', 7);
  for (const [y, a, n] of [[2.82, 0, 'STATION ST'], [2.58, Math.PI / 2, 'OLD HUME RD']] as const) {
    g.push(0, y, 0, 0, a).mat(MAT.FLAT, GREEN).box(0.72, 0, 0, 1.4, 0.2, 0.03).mat(MAT.FLAT, WHITE); text(g, n, 0.74, -0.06, 0.018, 0.12, 1.2);
    g.push(0.72, 0, 0, 0, Math.PI); text(g, n, 0, -0.06, 0.018, 0.12, 1.2); g.pop().pop();
  }
  return one(g);
}

export const models: Record<string, (r: () => number) => Model> = {
  southbound_gantry: gantry, southbound_weigh: weigh, southbound_pylon: pylon, southbound_rig: rig, southbound_trestle: trestle, southbound_roller: roller, southbound_barrier: barrier,
  southbound_cones: cones, southbound_vms: vms, southbound_memorial: memorial, southbound_milkbar: milkbar, southbound_town: town, southbound_forsale: forsale, southbound_street: street,
};
