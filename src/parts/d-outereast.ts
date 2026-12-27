// Carrow Vale, second pass. The paddocks between the streets were being sold off when the war came:
// a half-built estate on the creek flat, a farm holding out beside it, an orchard, and the people who left in a hurry.
// Anything that gives cover, slows a vehicle or can be garrisoned goes in with a twin turned 180 degrees about the centre.
import { Geo, MAT, type Model } from '../render/kit';
import { CELL, N, SIZE, cellAt, dist, type Rng } from '../sim/core';
import { KINDS, S, segDist, type BuildingKind, type MapData } from '../sim/maps';
export const budget = 3000;

type R = () => number;
type P2 = [number, number];
const one = (geo: Geo): Model => ({ parts: [{ name: 'hull', geo }] });
const GALV = 0x9aa0a0, STEEL = 0x5b5f60, TIMBER = 0x7b6a55, PINE = 0xd2b27c, CONC = 0xa8a499, WHITE = 0xecebe4, BLACK = 0x1b1c1d, GREEN = 0x1f5a3c, RED = 0xb8261f;

// ---------------------------------------------------------------- lettering: 3 x 5 dots, a flat bar for each run
const FONT: Record<string, string> = {
  A: '75755', B: '65656', C: '74447', D: '65556', E: '74647', F: '74644', G: '74557', H: '55755', I: '72227', K: '55655', L: '44447', N: '75555', M: '57755', O: '75557', P: '75744', R: '75655', S: '74717', T: '72222', U: '55557', V: '55552', W: '55775', Y: '55722',
  0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 7: '71122', 8: '75757', '.': '00002',
};
/** Text centred on x, top at y, facing +Z at depth z. px = size of one dot in metres. */
function text(g: Geo, s: string, x: number, y: number, z: number, px: number, color: number) {
  g.mat(MAT.FLAT, color); let cx = x - (s.length * 4 - 1) * px / 2;
  for (const ch of s) {
    const f = FONT[ch]; if (f) for (let j = 0; j < 5; j++) {
      const row = +f[j];
      for (let i = 0; i < 3; i++) if (row & (4 >> i)) { let e = i; while (e < 2 && row & (4 >> (e + 1))) e++; const a = cx + i * px, b = cx + (e + 1) * px, t = y - j * px, u = t - px; g.quad([a, u, z], [b, u, z], [b, t, z], [a, t, z]); i = e; }
    }
    cx += 4 * px;
  }
}

// ---------------------------------------------------------------- landmarks
/** Granite obelisk on three steps, names on every face, wreaths still there from April. */
function memorial(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, 0x9b978c).box(0, 0, 0, 6.4, 0.5, 6.4).mat(MAT.FLAT, 0xaaa69b).box(0, 0.4, 0, 4.8, 0.32, 4.8).box(0, 0.7, 0, 3.4, 0.3, 3.4);
  g.mat(MAT.FLAT, 0x8c8a86).box(0, 1.65, 0, 1.9, 1.6, 1.9, { bevel: 0.06 }).box(0, 2.55, 0, 2.2, 0.22, 2.2, { bevel: 0.05 });
  g.box(0, 5.35, 0, 1.25, 5.4, 1.25, { taper: [0.62, 0.62], bevel: 0.03 }).box(0, 8.4, 0, 0.78, 0.7, 0.78, { taper: [0.05, 0.05] });
  for (let q = 0; q < 4; q++) {
    g.push(0, 0, 0, 0, q * Math.PI / 2); g.mat(MAT.METAL, 0x5a4a2a).box(0, 1.65, 0.955, 1.3, 1.05, 0.03);
    g.mat(MAT.METAL, 0xc7a552); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) g.box(s * 0.3, 2.05 - i * 0.12, 0.975, 0.36 + ((i * 5 + q * 3) % 4) * 0.04, 0.035, 0.01);
    g.pop();
  }
  text(g, 'LEST WE FORGET', 0, 1.17, 0.978, 0.021, 0xd9bb6a);
  for (const [x, z] of [[-0.75, 1.9], [0.1, 2.0], [0.85, 1.85]]) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.mat(MAT.FLAT, i % 3 ? 0x3c5a34 : RED).box(x + Math.cos(a) * 0.24, 0.82 + Math.sin(a) * 0.2 + 0.18, z - Math.sin(a) * 0.12, 0.15, 0.13, 0.1); }
  // a flagpole, halfway down
  g.mat(MAT.FLAT, WHITE).cyl(4.6, 4.5, 0, 0.07, 0.04, 9, 'y', 8).mat(MAT.FLAT, CONC).cyl(4.6, 0, 0, 0.35, 0.3, 0.4, 'y', 8);
  g.mat(MAT.FLAT, 0x1c2f63).box(5.5, 5.4, 0, 1.7, 0.95, 0.03, { shear: [0, 0.25] });
  g.mat(MAT.FLAT, 0x6b5138).box(-4.6, 0.46, 0, 0.45, 0.07, 1.9).box(-4.8, 0.8, 0, 0.06, 0.35, 1.9).mat(MAT.METAL, STEEL); for (const z of [-0.7, 0.7]) g.box(-4.65, 0.2, z, 0.4, 0.5, 0.07);
  return one(g);
}
/** The estate board. The planning notice cable-tied to its leg is the part nobody was shown. */
function billboard(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, TIMBER); for (const x of [-2.6, 2.6]) { g.box(x, 2.1, -0.12, 0.2, 5.2, 0.2); g.box(x, 1.1, -0.95, 0.12, 2.9, 0.12, { rx: 0.62 }); }
  g.mat(MAT.FLAT, WHITE).box(0, 3.3, 0, 6.4, 2.9, 0.08).mat(MAT.FLAT, 0x2f7d74).box(0, 4.1, 0.05, 6.4, 1.3, 0.02).mat(MAT.FLAT, 0xe8a33a).box(0, 3.42, 0.055, 6.4, 0.07, 0.02);
  text(g, 'CARROW RISE', 0, 4.48, 0.068, 0.13, WHITE); text(g, 'STAGE 4 SELLING NOW', 0, 3.22, 0.045, 0.07, 0x24433f); text(g, 'LAND FROM 480K', 0, 2.72, 0.045, 0.055, 0x24433f); text(g, 'NO FLOOD HISTORY KNOWN TO VENDOR', 0, 2.05, 0.045, 0.018, 0x7a7a72);
  g.push(-1.95, 1.35, 0.1, 0, 0, 0.06).mat(MAT.FLAT, 0xe6cf45).box(0, 0, 0, 0.9, 1.15, 0.03); text(g, 'NOTICE', 0, 0.48, 0.018, 0.034, BLACK); text(g, 'FLOOD', 0, 0.2, 0.018, 0.038, RED); text(g, 'OVERLAY', 0, -0.04, 0.018, 0.029, RED); g.mat(MAT.FLAT, 0x4a4632); for (const y of [-0.28, -0.35, -0.42]) g.box(0, y, 0.018, 0.65, 0.025, 0.004); g.pop();
  return one(g);
}
/** Agent's board on a front lawn. */
function forsale(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, WHITE); for (const x of [-0.72, 0.72]) g.box(x, 0.95, 0, 0.07, 2.3, 0.07);
  g.box(0, 1.5, 0.05, 1.6, 1.15, 0.03).mat(MAT.FLAT, 0x20365c).box(0, 1.86, 0.068, 1.6, 0.43, 0.01).mat(MAT.FLAT, 0x8a9aa4).box(-0.34, 1.36, 0.068, 0.78, 0.46, 0.01).mat(MAT.FLAT, 0x9a5a40).box(-0.34, 1.29, 0.075, 0.5, 0.17, 0.01).mat(MAT.FLAT, 0x57443a).box(-0.34, 1.42, 0.075, 0.6, 0.09, 0.01, { taper: [0.75, 1] });
  text(g, 'FOR SALE', 0, 1.99, 0.075, 0.045, WHITE); text(g, '3 BED', 0.4, 1.52, 0.068, 0.028, 0x20365c); text(g, '2 CAR', 0.4, 1.32, 0.068, 0.028, 0x20365c);
  return one(g);
}
/** Where people waited for the buses: a trestle, water by the carton, a line of bags nobody could take aboard. */
function evac(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, WHITE).box(0, 0.76, 0, 2.4, 0.05, 0.8); g.mat(MAT.METAL, STEEL); for (const x of [-0.95, 0.95]) for (const s of [-1, 1]) g.box(x, 0.36, s * 0.2, 0.04, 0.8, 0.04, { rx: s * 0.35 });
  g.mat(MAT.FLAT, 0xd9dfe0).box(-0.7, 0.86, 0, 0.4, 0.14, 0.3).mat(MAT.FLAT, 0xe07a2a).box(0.35, 0.81, 0.1, 0.5, 0.05, 0.4, { ry: 0.4 }).mat(MAT.FLAT, 0x355c84).cyl(0.95, 0.94, -0.1, 0.13, 0.13, 0.3, 'y', 8);
  for (const [x, y, a] of [[1.75, 0, 0], [2.2, 0, 0.1], [1.95, 0.3, 0.2]]) g.mat(MAT.FLAT, 0x8fb4c8).box(x, 0.15 + y, -0.3, 0.42, 0.28, 0.3, { ry: a }).mat(MAT.FLAT, 0x2c5fa5).box(x, 0.17 + y, -0.3, 0.43, 0.1, 0.31, { ry: a });
  g.mat(MAT.METAL, GALV); for (const x of [-3.05, -1.75]) g.box(x, 1.05, 0.4, 0.05, 2.3, 0.05); g.mat(MAT.FLAT, WHITE).box(-2.4, 1.6, 0.43, 1.7, 1.1, 0.03).mat(MAT.FLAT, GREEN).box(-2.4, 1.97, 0.45, 1.7, 0.36, 0.01);
  text(g, 'EVACUATION', -2.4, 2.07, 0.458, 0.039, WHITE); text(g, 'BUSES', -2.4, 1.69, 0.448, 0.055, BLACK); text(g, 'SOUTH ROAD', -2.4, 1.33, 0.448, 0.036, BLACK);
  const bags = [0x33415c, 0x7a2f2f, 0x2f2f33, 0x5a6b4a, 0x8a6a44, 0x3d5f73, 0x77717a]; for (let i = 0; i < 7; i++) { const x = -2.6 + i * 0.72, z = 1.6 + ((i * 5) % 3) * 0.16, h = 0.46 + ((i * 3) % 4) * 0.09, down = i === 4; g.mat(MAT.FLAT, bags[i]).box(x, down ? 0.13 : h / 2, z, 0.42, down ? 0.26 : h, down ? 0.62 : 0.24, { ry: (i % 3 - 1) * 0.25 }); if (!down) g.mat(MAT.FLAT, BLACK).box(x, h + 0.04, z, 0.18, 0.07, 0.04, { ry: (i % 3 - 1) * 0.25 }); }
  g.mat(MAT.FLAT, 0x3f6fa0); for (const [x, a] of [[-0.5, 0.2], [0.6, -0.3]]) g.push(x, 0, -1.1, 0, a).box(0, 0.45, 0, 0.45, 0.05, 0.42).box(0, 0.72, -0.2, 0.45, 0.45, 0.04).box(-0.2, 0.22, 0, 0.04, 0.45, 0.36).box(0.2, 0.22, 0, 0.04, 0.45, 0.36).pop();
  return one(g);
}
/** A road closure dragged aside to let the last cars out. */
function roadblock(): Model {
  const g = new Geo(); const bar = (x: number, y: number, z: number, rx: number, ry: number) => {
    g.push(x, y, z, rx, ry); for (const q of [0.95, 0.55]) for (let i = 0; i < 6; i++) g.mat(MAT.FLAT, i % 2 ? WHITE : RED).box(-1 + i * 0.4, q, 0.04, 0.4, 0.24, 0.03); g.mat(MAT.METAL, STEEL); for (const q of [-1, 1]) for (const f of [-1, 1]) g.box(q, 0.52, f * 0.16, 0.05, 1.12, 0.05, { rx: -f * 0.28 }); g.pop(); };
  bar(-1.5, 0, 0, 0, 0.35); bar(1.6, 0.12, 0.2, -1.45, -0.5);
  g.mat(MAT.METAL, STEEL); for (const x of [-0.4, 0.4]) g.box(x + 0.2, 0.55, -1.3, 0.05, 1.2, 0.05); g.mat(MAT.FLAT, 0xe6cf45).box(0.2, 1.2, -1.27, 1.5, 0.9, 0.03); text(g, 'ROAD', 0.2, 1.54, -1.252, 0.055, BLACK); text(g, 'CLOSED', 0.2, 1.17, -1.252, 0.055, BLACK);
  for (const [x, z, d] of [[-3, 0.5, 0], [-2.6, 1.4, 0], [0.3, 0.9, 1], [3.1, -0.4, 0]]) { g.push(x, d ? 0.17 : 0, z, d ? 1.45 : 0, 0.6).mat(MAT.FLAT, BLACK).box(0, 0.03, 0, 0.4, 0.05, 0.4).mat(MAT.FLAT, 0xe2601f).cyl(0, 0.36, 0, 0.15, 0.03, 0.64, 'y', 8).mat(MAT.FLAT, WHITE).cyl(0, 0.4, 0, 0.115, 0.085, 0.14, 'y', 8).pop(); }
  return one(g);
}
function townsign(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, 0x8b4a36).box(-2.1, 0.8, 0, 0.6, 2.4, 0.6).box(2.1, 0.8, 0, 0.6, 2.4, 0.6).mat(MAT.FLAT, CONC).box(-2.1, 2.05, 0, 0.75, 0.12, 0.75).box(2.1, 2.05, 0, 0.75, 0.12, 0.75).box(0, 0.05, 0, 4, 0.5, 0.45);
  g.mat(MAT.FLAT, GREEN).box(0, 1.2, 0.05, 3.7, 1.35, 0.12); g.mat(MAT.FLAT, 0xd9c48a).box(0, 0.93, 0.115, 3.2, 0.03, 0.01);
  text(g, 'CARROW VALE', 0, 1.7, 0.116, 0.075, WHITE); text(g, 'WELCOMES YOU', 0, 1.2, 0.116, 0.036, 0xd9c48a); text(g, 'POP. 11240', 0, 0.83, 0.116, 0.034, WHITE);
  g.mat(MAT.FLAT, 0x5d6b3c); for (let i = 0; i < 7; i++) g.sphere(-1.5 + i * 0.5, 0.35, 0.42, 0.26, 0.24 + (i % 3) * 0.05, 0.22, 6, 4);
  return one(g);
}
/** A house that got as far as its frame: slab, studs, trusses, a pallet of bricks out the front. */
function frame(): Model {
  const g = new Geo(), W = 12, D = 9, H = 2.6, y0 = 0.25;
  g.mat(MAT.FLAT, CONC).box(0, -0.25, 0, W + 0.4, 1, D + 0.4).mat(MAT.FLAT, PINE);
  const wall = (x0: number, z0: number, x1: number, z1: number, gap = -1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0); g.push(x0, y0, z0, 0, a);
    g.box(L / 2, H, 0, L, 0.09, 0.1); if (gap < 0) g.box(L / 2, 0.05, 0, L, 0.09, 0.1); else g.box(gap / 2, 0.05, 0, gap, 0.09, 0.1).box((L + gap + 1.8) / 2, 0.05, 0, L - gap - 1.8, 0.09, 0.1).box(gap + 0.9, 2.15, 0, 1.8, 0.2, 0.1);
    for (let x = 0; x <= L + 0.01; x += 0.6) if (gap < 0 || x < gap + 0.05 || x > gap + 1.75) g.box(x, H / 2, 0, 0.05, H, 0.1);
    g.box(L / 2 - (gap > 3 ? 3 : 0), 1.3, 0, 2.2, 0.05, 0.08); g.pop();
  };
  wall(-W / 2, D / 2, W / 2, D / 2, 6.6); wall(-W / 2, -D / 2, W / 2, -D / 2, 3); wall(-W / 2, -D / 2, -W / 2, D / 2); wall(W / 2, -D / 2, W / 2, D / 2); wall(-W / 2, 0, W / 2, 0, 5.4); wall(1.2, -D / 2, 1.2, 0);
  const hw = D / 2 + 0.5, rise = 2, sl = Math.hypot(hw, rise), an = Math.atan2(rise, hw);
  for (let i = 0; i < 9; i++) { const x = -W / 2 + i * 0.9; g.box(x, y0 + H + 0.1, 0, 0.05, 0.1, hw * 2).box(x, y0 + H + 0.1 + rise / 2, hw / 2, 0.05, 0.1, sl, { rx: an }).box(x, y0 + H + 0.1 + rise / 2, -hw / 2, 0.05, 0.1, sl, { rx: -an }).box(x, y0 + H + 1, 0, 0.05, 1.9, 0.08); }
  for (let i = 0; i < 4; i++) g.box(3.8, y0 + 0.12 + i * 0.13, -2.2, 3, 0.11, 0.9);                    // trusses that never went up
  g.mat(MAT.FLAT, TIMBER).box(-4, 0.05, 6.6, 1.2, 0.14, 1.1).mat(MAT.FLAT, 0x9a4f38).box(-4, 0.6, 6.6, 1.1, 0.95, 1);
  g.mat(MAT.FLAT, 0x2d6f86).box(5.2, 1.1, 6.8, 1.15, 2.3, 1.15).mat(MAT.FLAT, WHITE).box(5.2, 2.3, 6.8, 1.2, 0.14, 1.2);      // site dunny
  return one(g);
}
/** Farm windmill with its tank and trough. */
function windmill(): Model {
  const g = new Geo(), T = 9.5; g.mat(MAT.METAL, GALV);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const L = Math.hypot(T, 1.3 * 0.9, 1.3 * 0.9), a = Math.atan2(1.17, T); g.push(x * 0.71, T / 2 - 0.1, z * 0.71, -z * a, 0, x * a).box(0, 0, 0, 0.08, L, 0.08).pop(); }
  for (const y of [1.6, 3.6, 5.6, 7.4]) { const w = 1.3 - y / T * 1.17; for (const s of [-1, 1]) g.box(0, y, s * w, w * 2, 0.05, 0.05).box(s * w, y, 0, 0.05, 0.05, w * 2); }
  g.cyl(0, T / 2, 0, 0.03, 0.03, T, 'y', 5).box(0, T + 0.1, 0, 0.35, 0.4, 0.6);
  for (let i = 0; i < 18; i++) { if (i === 4 || i === 5) continue; g.push(0, T + 0.15, 0.5, 0, 0, i / 18 * 6.283).box(0, 1.05, 0, 0.36, 1.15, 0.02, { ry: 0.45, taper: [1.35, 1] }).pop(); }     // two blades gone
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 6.283; g.box(Math.cos(a) * 1.1, T + 0.15 + Math.sin(a) * 1.1, 0.5, 0.03, 0.6, 0.04, { rz: a }); }
  g.box(0, T + 0.15, -1, 0.05, 0.08, 2).mat(MAT.FLAT, 0xb5452e).box(0, T + 0.2, -2.2, 0.03, 1, 1.2);
  g.mat(MAT.FLAT, 0x8f958f).cyl(3.6, 0.9, 0, 1.6, 1.6, 2.2, 'y', 18).mat(MAT.FLAT, 0x7d8480); for (const y of [0.5, 1.1, 1.7]) g.cyl(3.6, y, 0, 1.63, 1.63, 0.06, 'y', 18, false);
  g.mat(MAT.FLAT, CONC).box(3.6, 0.25, 3, 3, 0.7, 0.8).mat(MAT.FLAT, 0x3f5a5c).box(3.6, 0.595, 3, 2.7, 0.02, 0.55);
  return one(g);
}
function playground(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, 0x9a7a52).box(0, -0.05, 0, 11, 0.24, 7).mat(MAT.FLAT, 0x2b6cae);
  for (const x of [-5, -1.6]) for (const s of [-1, 1]) g.box(x, 1.25, s * 0.55, 0.08, 2.7, 0.08, { rx: -s * 0.42 });
  g.box(-3.3, 2.46, 0, 3.6, 0.09, 0.09);
  for (const [x, a] of [[-4.1, 0], [-2.5, 0.3]]) { g.push(x, 2.46, 0, a); g.mat(MAT.METAL, STEEL).box(-0.22, -0.95, 0, 0.02, 1.9, 0.02).box(0.22, -0.95, 0, 0.02, 1.9, 0.02).mat(MAT.RUBBER, BLACK).box(0, -1.9, 0, 0.5, 0.04, 0.2).pop(); }
  g.mat(MAT.FLAT, 0xc8472f); for (const x of [1.2, 2.6]) for (const z of [-1.9, -0.5]) g.box(x, 1.4, z, 0.1, 3, 0.1);
  g.mat(MAT.FLAT, 0xe5b52f).box(1.9, 1.5, -1.2, 1.5, 0.08, 1.5).push(1.9, 3.2, -1.2, 0, Math.PI / 4).cyl(0, 0, 0, 1.25, 0.05, 0.8, 'y', 4).pop().box(1.9, 0.82, 0.7, 0.6, 0.05, 2.75, { rx: 0.53 }); for (const s of [-1, 1]) g.box(1.9 + s * 0.32, 0.93, 0.7, 0.04, 0.22, 2.75, { rx: 0.53 });
  g.mat(MAT.FLAT, 0x2b6cae); for (let i = 0; i < 5; i++) g.box(1.9, 0.3 + i * 0.27, -2.05, 1.2, 0.05, 0.05);
  g.mat(MAT.FLAT, TIMBER).box(4.3, 0.75, 1.6, 0.8, 0.07, 1.8).box(3.7, 0.45, 1.6, 0.3, 0.06, 1.8).box(4.9, 0.45, 1.6, 0.3, 0.06, 1.8).box(4.3, 0.35, 1, 1.4, 0.7, 0.08).box(4.3, 0.35, 2.2, 1.4, 0.7, 0.08).mat(MAT.FLAT, 0xb43c6c).box(4.3, 0.9, 1.3, 0.3, 0.26, 0.2);      // a school bag
  return one(g);
}
/** Honesty stall: fruit, a tin for the money, nobody minding it. */
function stall(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, TIMBER); for (const x of [-1.3, 1.3]) for (const z of [-0.6, 0.6]) g.box(x, 1.05, z, 0.09, 2.3 + (z > 0 ? 0.3 : 0), 0.09);
  g.box(0, 0.85, 0, 2.7, 0.06, 1.3).box(0, 0.4, -0.1, 2.6, 0.05, 1).mat(MAT.METAL, 0xa7aca8).box(0, 2.3, 0, 3.2, 0.05, 1.9, { rx: -0.2 });
  for (let i = 0; i < 3; i++) { g.mat(MAT.FLAT, PINE).box(-0.85 + i * 0.75, 0.97, 0.1, 0.62, 0.2, 0.7); for (let a = 0; a < 6; a++) g.mat(MAT.FLAT, [0xb83028, 0xd98a2b, 0x86a03a][i]).sphere(-1.03 + i * 0.75 + (a % 3) * 0.18, 1.1, -0.05 + (a > 2 ? 0.28 : 0), 0.09, 0.09, 0.09, 5, 4); }
  g.mat(MAT.FLAT, 0x355c84).cyl(1.15, 0.99, 0.35, 0.1, 0.1, 0.22, 'y', 8).mat(MAT.FLAT, WHITE).box(0, 0.6, 0.69, 1.9, 0.4, 0.03); text(g, 'APPLES 4.00', 0, 0.71, 0.707, 0.045, RED);
  return one(g);
}
/** What spills out of a milk bar door on to the footpath. */
function milkbar(): Model {
  const g = new Geo(); g.mat(MAT.METAL, GALV).cyl(-1.5, 1.6, 0, 0.05, 0.05, 3.6, 'y', 8).mat(MAT.FLAT, 0x21508c).box(-0.8, 3, 0, 1.5, 0.8, 0.14).mat(MAT.FLAT, WHITE).box(-0.8, 3, 0, 1.4, 0.7, 0.16);
  for (const s of [0, Math.PI]) { g.push(-0.8, 0, 0, 0, s); text(g, 'MILK', 0, 3.3, 0.083, 0.055, 0x21508c); text(g, 'BAR', 0, 2.97, 0.083, 0.055, RED); g.pop(); }
  for (let i = 0; i < 5; i++) g.mat(MAT.FLAT, i % 2 ? 0x2c5fa5 : 0xb8302a).box(0.5 + (i > 2 ? 0.4 : 0), 0.17 + (i % 3) * 0.3, 0, 0.36, 0.28, 0.36);
  for (const s of [-1, 1]) g.mat(MAT.FLAT, WHITE).box(1.8, 0.5, s * 0.22, 0.6, 1, 0.03, { rx: -s * 0.24 }); g.push(1.8, 0.5, 0.24, -0.24); text(g, 'PIES', 0, 0.35, 0.02, 0.036, RED); text(g, 'ICE', 0, 0.08, 0.02, 0.036, 0x21508c); text(g, 'GAS', 0, -0.16, 0.02, 0.036, BLACK); g.pop();
  g.mat(MAT.FLAT, 0x6b5138).box(0.3, 0.48, -1, 1.8, 0.07, 0.45).box(0.3, 0.8, -1.22, 1.8, 0.3, 0.05).mat(MAT.METAL, STEEL).box(-0.4, 0.22, -1, 0.07, 0.48, 0.4).box(1, 0.22, -1, 0.07, 0.48, 0.4);
  return one(g);
}
/** Box trailer, half packed. */
function moving(): Model {
  const g = new Geo(); g.mat(MAT.METAL, 0x7f8683).box(0, 0.6, 0, 1.6, 0.08, 2.6); for (const s of [-1, 1]) { g.box(s * 0.8, 0.85, 0, 0.05, 0.5, 2.6); g.wheel(s * 0.98, 0.32, -0.1, 0.32, 0.2, 0xb0b2ae); } g.box(0, 0.85, 1.3, 1.6, 0.5, 0.05).box(0, 0.55, 2, 0.1, 0.09, 1.4).cyl(0, 0.27, 2.5, 0.05, 0.05, 0.55, 'y', 6);
  g.mat(MAT.FLAT, 0xd8d3c6).box(-0.45, 1.35, 0.1, 0.22, 1.4, 2, { rz: 0.12 }).mat(MAT.FLAT, 0xb58d5c).box(0.3, 0.85, 0.8, 0.6, 0.45, 0.6).box(0.35, 1.25, 0.75, 0.5, 0.36, 0.5, { ry: 0.3 }).box(0.4, 0.82, -0.3, 0.5, 0.4, 0.7);
  g.mat(MAT.FLAT, 0xb58d5c).box(-0.5, 0.22, -2.1, 0.55, 0.44, 0.5, { ry: 0.5 }).box(0.6, 0.18, -2.5, 0.5, 0.36, 0.45, { ry: -0.2 }).mat(MAT.FLAT, 0x2f66a8).box(1.5, 0.2, -1.7, 0.6, 0.36, 0.38, { ry: 0.6 }).mat(MAT.FLAT, WHITE).box(1.5, 0.41, -1.7, 0.63, 0.07, 0.41, { ry: 0.6 });       // esky, not loaded
  return one(g);
}
/** Paddock fence something heavy went through: a flattened gate, posts leaning away, wire on the ground. Gap runs along X. */
function gate(): Model {
  const g = new Geo(); g.push(0.5, 0.14, 1.6, 0.06, 0.18).mat(MAT.METAL, GALV); for (let i = 0; i < 5; i++) g.box(0, 0, -0.55 + i * 0.28, 4, 0.045, 0.045); for (const x of [-2, 0, 2]) g.box(x, 0, 0, 0.05, 0.05, 1.2); g.box(0, 0.01, 0, 3.9, 0.04, 0.05, { ry: 0.28 }).pop();
  g.mat(MAT.FLAT, TIMBER).box(-3.2, 0.6, 0.15, 0.2, 1.7, 0.2, { rx: 0.35 }).box(3.2, 0.55, 0.3, 0.2, 1.7, 0.2, { rx: 0.6, rz: 0.15 }).cyl(-1.6, 0.1, -0.9, 0.09, 0.09, 1.5, 'x', 6);
  g.mat(MAT.METAL, STEEL); for (const [x, z, a] of [[-2.2, 0.8, 0.5], [2.3, 0.9, -0.4], [1.2, -0.6, 0.1]]) g.box(x, 0.12, z, 2.2, 0.02, 0.02, { ry: a });
  g.mat(MAT.FLAT, 0x6b5540); for (const x of [-1.1, 1.1]) g.box(x, 0.02, 0.3, 0.42, 0.07, 7);
  return one(g);
}
/** Back fence flattened by a vehicle taking the short way. */
function fallen(): Model {
  const g = new Geo(); for (const [x, z, a, t, c] of [[-1.7, 1.1, 0.12, 0.05, 0x8b8a72], [0.7, 1.35, -0.2, 0.1, 0x84836c], [2.4, -0.9, 0.5, 0.04, 0x8b8a72]]) { g.push(x, 0.14, z, t, a).mat(MAT.FLAT, c).box(0, 0, 0, 2.3, 0.05, 1.7).mat(MAT.FLAT, 0x77765f); for (let i = 0; i < 6; i++) g.box(-0.95 + i * 0.38, 0.045, 0, 0.12, 0.04, 1.65); g.pop(); }
  g.mat(MAT.METAL, 0x77765f).box(-3.4, 0.65, 0.2, 0.08, 1.5, 0.08, { rx: 0.45 }).box(3.4, 0.7, 0.15, 0.08, 1.6, 0.08, { rx: 0.3, rz: -0.2 }).mat(MAT.FLAT, 0x6b5540); for (const x of [-1.1, 1.1]) g.box(x, 0.02, 0, 0.42, 0.07, 7);
  return one(g);
}
export const models: Record<string, (r: R) => Model> = {
  outereast_memorial: memorial, outereast_billboard: billboard, outereast_forsale: forsale, outereast_evac: evac, outereast_townsign: townsign, outereast_roadblock: roadblock, outereast_frame: frame,
  outereast_windmill: windmill, outereast_playground: playground, outereast_stall: stall, outereast_milkbar: milkbar, outereast_moving: moving, outereast_gate: gate, outereast_fallen: fallen,
};

// ---------------------------------------------------------------- the map
export function dress(m: MapData, r: Rng): void {
  const PI = Math.PI, V = N + 1;
  const inBld = (x: number, z: number, pad: number) => m.buildings.some(b => { const w = b.rot % 2 ? b.d : b.w, d = b.rot % 2 ? b.w : b.d; return Math.abs(x - b.x) < w / 2 + pad && Math.abs(z - b.z) < d / 2 + pad; });
  const put = (k: string, x: number, z: number, a = 0, pad = 1): boolean => { const s = m.surf[cellAt(x, z)]; if (s === S.ASPHALT || s === S.WATER || inBld(x, z, pad)) return false; m.props.push({ k: k.startsWith('_') ? 'outereast' + k : k, x, z, r: a, s: 1 }); return true; };
  const put2 = (k: string, x: number, z: number, a = 0) => { put(k, x, z, a); put(k, SIZE - x, SIZE - z, a + PI); };
  /** repaint open ground only: never a road, the rail, the creek or a yard */
  const paint2 = (s: number, test: (x: number, z: number) => boolean) => { for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) { const x = (cx + 0.5) * CELL, z = (cz + 0.5) * CELL, i = cz * N + cx, o = m.surf[i]; if (o !== S.ASPHALT && o !== S.WATER && o !== S.BALLAST && o !== S.CONCRETE && (test(x, z) || test(SIZE - x, SIZE - z))) m.surf[i] = s; } };
  const rect2 = (s: number, x0: number, z0: number, x1: number, z1: number) => paint2(s, (x, z) => x > x0 && x < x1 && z > z0 && z < z1);
  const track2 = (p: P2[], w = 4.6) => paint2(S.DIRT, (x, z) => { for (let i = 1; i < p.length; i++) if (segDist(x, z, p[i - 1], p[i]) < w / 2) return true; return false; });
  const hAt = (x: number, z: number) => m.h[Math.round(z / CELL) * V + Math.round(x / CELL)];
  const each2 = (x: number, z: number, f: (x: number, z: number) => void) => { f(x, z); f(SIZE - x, SIZE - z); };
  const level2 = (x: number, z: number, rad: number) => each2(x, z, (X, Z) => { const y = hAt(X, Z); for (let i = 0; i < m.h.length; i++) { const d = dist((i % V) * CELL, Math.floor(i / V) * CELL, X, Z), k = Math.max(0, Math.min(1, (rad + 9 - d) / 9)); if (k > 0) m.h[i] += Math.max(-2, Math.min(2, (y - m.h[i]) * k)); } });
  const building2 = (kind: BuildingKind, x: number, z: number, rot: number) => { const k = KINDS[kind], seed = r.int(1e9); m.buildings.push({ kind, x, z, w: k.w, d: k.d, h: k.h, rot, seed }, { kind, x: SIZE - x, z: SIZE - z, w: k.w, d: k.d, h: k.h, rot: (rot + 2) % 4, seed }); };
  const tree2 = (x: number, z: number, k: number, s: number) => { if (x % CELL === 0) x += 0.1; if (z % CELL === 0) z += 0.1;   /* off the cell edge, so the twin lands in the twin cell */ const a = r.range(0, 6.28), ok = (X: number, Z: number) => { const f = m.surf[cellAt(X, Z)]; return (f === S.GRASS || f === S.DIRT) && !inBld(X, Z, 2); }; if (ok(x, z) && ok(SIZE - x, SIZE - z)) each2(x, z, (X, Z) => { const i = cellAt(X, Z); m.trees.push({ x: X, z: Z, k, s, r: a }); m.treeD[i] = Math.min(1, m.treeD[i] + (k === 4 ? 0.3 : 0.5)); }); };
  /** Wire fence; where holes are given (metres along it) a vehicle has been through. */
  const wire2 = (x0: number, z0: number, x1: number, z1: number, holes: number[] = []) => {
    const L = dist(x0, z0, x1, z1), ux = (x1 - x0) / L, uz = (z1 - z0) / L; let from = 0;
    const seg = (a: number, b: number) => { if (b - a > 3) each2(0, 0, X => { const f = X ? (v: number) => SIZE - v : (v: number) => v; m.fences.push({ k: 'wire', x0: f(x0 + ux * a), z0: f(z0 + uz * a), x1: f(x0 + ux * b), z1: f(z0 + uz * b) }); }); };
    for (const h of holes) { seg(from, h - 3.4); from = h + 3.4; const x = x0 + ux * h, z = z0 + uz * h; put2('_gate', x, z, Math.atan2(-uz, ux)); track2([[x - uz * 12, z + ux * 12], [x + uz * 12, z - ux * 12]], 4); }
    seg(from, L);
  };
  const dam2 = (x: number, z: number, rad: number) => { each2(x, z, (X, Z) => { for (let i = 0; i < m.h.length; i++) { const d = dist((i % V) * CELL, Math.floor(i / V) * CELL, X, Z); if (d < rad + 9) m.h[i] += d < rad ? -1.3 * (1 - (d / rad) ** 2 * 0.6) : 0.7 * Math.sin((d - rad) / 9 * PI); } }); paint2(S.DIRT, (a, b) => dist(a, b, x, z) < rad + 4); paint2(S.WATER, (a, b) => dist(a, b, x, z) < rad); };

  // --- the back lanes: one shop out of each terrace, so every end of the strip has a way in from behind and no terrace is one target
  m.buildings = m.buildings.filter(b => !(b.kind === 'shop' && Math.abs(Math.abs(b.x - SIZE / 2) - 61.2) < 1));
  // --- Carrow Rise, stage 4: the bare circle on the creek flat becomes a court with nobody living in it
  level2(101, 89, 9); level2(102, 66, 9);
  building2('house2', 103, 66, 3);                                                            // the display home
  track2([[80, 128], [72, 168], [71, 212]], 5); paint2(S.CONCRETE, (x, z) => (Math.abs(x - 80) < 4 && z > 60 && z < 128) || dist(x, z, 80, 58) < 11);
  put2('_frame', 102, 91, -PI / 2);
  put2('_billboard', 91, 134, 0.15); put2('pallet', 89, 101, 0.4); put2('container', 107, 122, 1.4);
  wire2(118, 48, 118, 132, [52]);
  // --- the farm that would not sell, and its paddocks
  dam2(556, 60, 9); level2(492, 28, 10); level2(530, 30, 13);
  building2('house', 492, 28, 0); building2('barn', 530, 30, 0);
  rect2(S.DIRT, 500, 38, 544, 48); track2([[470, 101], [473, 62], [486, 43], [540, 43]], 5); rect2(S.CROP, 540, 88, 579, 178);
  put2('_windmill', 541, 74, 0.5); put2('ute', 512, 43, 1.2); put2('truck', 546, 40, 2.9); put2('crate', 520, 40.5, 0.3);
  for (const [x, z] of [[548, 98], [561, 104], [568, 132], [549, 146]]) put2('bale', x, z, r.range(0, 3));
  wire2(538, 84, 582, 84, [14]); wire2(538, 84, 538, 180, [66]); wire2(478, 74, 478, 90); wire2(478, 74, 536, 74, [30]); wire2(582, 14, 582, 180);
  for (let x = 476; x < 548; x += 8) tree2(x, 11, 3, 0.9 + r.next() * 0.25);                    // cypress windbreak
  // --- west paddocks: another dam, a cut hay paddock, a row of cypress
  dam2(178, 46, 9); rect2(S.CROP, 212, 12, 284, 50);
  for (const [x, z] of [[222, 20], [271, 40]]) put2('bale', x, z, r.range(0, 3));
  wire2(208, 8, 208, 62, [38]); wire2(130, 62, 288, 62, [28, 118]); wire2(130, 8, 130, 62);
  for (let z = 12; z < 60; z += 7) tree2(134, z, 3, 0.9 + r.next() * 0.25);
  // --- the orchard behind the church, rows wide enough to drive
  for (let x = 362; x <= 450; x += 8) for (let z = 130; z <= 166; z += 9) if (r.next() > 0.07) tree2(x + r.range(-0.5, 0.5), z, 4, 1 + r.next() * 0.25);
  put2('_stall', 462, 122, PI / 2); put2('crate', 456, 134.5, 0.2); put2('crate', 454, 135.4, 0.8); put2('pallet', 398, 134.5, 0); put2('ute', 398, 143.5, 1.6); wire2(357, 124, 357, 170, [22]);
  // --- in the middle: the memorial reserve by the roundabout, the playground reserve opposite
  level2(344, 257, 6); for (const x of [333, 357]) for (const z of [245, 269]) tree2(x, z, 3, 1.15);
  rect2(S.LAWN, 328, 242, 364, 274); paint2(S.CONCRETE, (x, z) => Math.abs(z - 258) < 2.1 && x > 326 && x < 346);
  put('_memorial', 344, 257, -PI / 2); put('_playground', 294, 384, PI / 2); put('bin', 334, 262, -PI / 2); put('bin', 304, 378, PI / 2);
  // --- school yards
  level2(236, 268, 6); rect2(S.CONCRETE, 260, 262, 288, 282); put2('_playground', 236, 268, 0);
  // --- the main road in, footpaths
  put2('_townsign', 331, 62, PI);
  put2('_milkbar', 247, 311.8, 0);
  // --- houses: some for sale, some left mid-pack
  let sale = 0, pack = 0;
  for (const [i, b] of m.buildings.entries()) if ((b.kind === 'house' || b.kind === 'house2') && (i + 4) % 3 === 0) {
    const a = b.rot * PI / 2, fx = Math.sin(a), fz = Math.cos(a), at = (f: number, s: number): P2 => [b.x + fx * f + fz * s, b.z + fz * f - fx * s];
    if (b.seed % 2 && pack < 6 && i % 2) { const [x, z] = at(b.d / 2 + 3.4, -4); if (put('_moving', x, z, a + PI + 0.12)) pack++; }
    else if (sale < 12) { const [x, z] = at(b.d / 2 + 2.6, 6.2); if (put('_forsale', x, z, a)) sale++; }
  }
  // --- back fences a vehicle has gone straight through
  for (const [px, pz] of [[272, 189], [368, 451], [396, 121], [244, 519], [160, 238], [480, 402]]) {
    let best = -1, bd = 14; m.fences.forEach((f, i) => { if (f.k !== 'colorbond') return; const d = dist((f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2, px, pz); if (d < bd) { bd = d; best = i; } }); if (best < 0) continue;
    const f = m.fences[best], L = dist(f.x0, f.z0, f.x1, f.z1), ux = (f.x1 - f.x0) / L, uz = (f.z1 - f.z0) / L, h = L / 2, x = f.x0 + ux * h, z = f.z0 + uz * h;
    if (!put('_fallen', x, z, Math.atan2(-uz, ux))) continue;
    m.fences.splice(best, 1, { ...f, x1: x - ux * 3.6, z1: z - uz * 3.6 }, { ...f, x0: x + ux * 3.6, z0: z + uz * 3.6 });
  }
  // ---------------------------------------------------------------- cover, second streets and flanks
  /** A stand of trees that hides a squad, with its twin: six trunks over a 2 x 2 block of cells, two on each diagonal, so every cell touching the block counts as trees. */
  const copse2 = (x: number, z: number, k = -1) => { const X = Math.round(x / CELL) * CELL, Z = Math.round(z / CELL) * CELL; for (const [a, b] of [[-3.1, -2.9], [-1.2, -1.3], [2.3, -1.9], [-2.2, 2.1], [1.1, 1.4], [2.9, 3.1]]) tree2(X + a, Z + b, k < 0 ? r.int(3) : k, 0.8 + r.next() * 0.3); };
  /** ...and mirrored north to south as well, for the points that face both bases the same way. */
  const copse4 = (x: number, z: number, k = -1) => { copse2(x, z, k); copse2(x, SIZE - z, k); };
  const fell = (x: number, z: number, w: number, d: number) => { m.trees = m.trees.filter(t => { if (Math.abs(t.x - x) > w / 2 + 2.5 || Math.abs(t.z - z) > d / 2 + 2.5) return true; const i = cellAt(t.x, t.z); m.treeD[i] = Math.max(0, m.treeD[i] - (t.k === 4 ? 0.3 : 0.5)); return false; }); };
  // the strip: lanes and a service road behind the shops, then flats, school and trees to fall back on
  for (const [z0, z1] of [[292, 312], [328, 348]]) rect2(S.CONCRETE, 252, z0, 264, z1);
  for (const [z0, z1] of [[288, 296], [344, 352]]) rect2(S.CONCRETE, 230, z0, 286, z1);
  each2(258, 372, (x, z) => fell(x, z, 17, 15)); building2('flats', 258, 372, 2);
  each2(293, 358, (x, z) => fell(x, z, 12, 18)); { const k = KINDS.servo; m.buildings.push({ kind: 'servo', x: 347, z: 282, w: k.w, d: k.d, h: k.h, rot: 3, seed: r.int(1e9) }); }   // the south side always had one here
  copse4(242, 358); copse4(276, 360); copse4(216, 358); copse2(304, 262); copse2(304, 244); copse2(232, 384);
  // the oval: changing rooms on the creek side, equally far from both bases, and a treed creek bank to come round by
  { const k = KINDS.pavilion; each2(74, 320, (x, z) => { if (x < SIZE / 2) { fell(x, z, k.d, k.w); m.buildings.push({ kind: 'pavilion', x, z, w: k.w, d: k.d, h: k.h, rot: 1, seed: r.int(1e9) }); } }); }
  // the same stands, turned about the centre, cover the rail side of the estate
  for (const [x, z] of [[72, 446], [64, 426], [66, 402], [62, 378], [62, 352], [88, 372], [108, 386]]) copse4(x, z);
  // out of the drop zone, and somewhere behind a hill or a row of cypress to park guns and launchers
  copse2(366, 578); copse2(352, 548); copse2(290, 578);
  track2([[328, 552], [376, 552]], 5); rect2(S.DIRT, 364, 546, 388, 560); for (let x = 362; x < 392; x += 5) tree2(x, 541, 3, 1 + r.next() * 0.2);
  track2([[176, 466], [208, 466]], 5); rect2(S.DIRT, 188, 460, 212, 471);
  // ---------------------------------------------------------------- the morning everybody left
  // southbound shoulder, nose to tail, and the assembly point they were heading for
  for (const [k, z, a] of [['car', 536, 0.05], ['car', 456, -0.12], ['car', 562, 0.03], ['ute', 569.4, -0.04], ['caravan', 576.6, -0.04], ['car', 584.4, 0.16]] as [string, number, number][]) put(k, 331.8 + a * 4, z, a, 0.3);
  put('_moving', 332, 591.5, 0.1); put('_evac', 341, 571, -PI / 2); put('pallet', 344, 579.5, 0.1);
  put2('_roadblock', 333, 435, 0.2); put2('_roadblock', 345, 341, -0.5);
  // the servo ran dry; the oval was the other pick-up; trucks left half loaded
   put2('car', 307.5, 351, 0.06);
  put('_evac', 170, 320, -PI / 2); put('car', 174, 311, PI / 2 + 0.1); put('ute', 174.5, 330, PI / 2 - 0.15);
  put2('bin', 254.6, 341, PI / 2); put2('bin', 262, 299, -PI / 2);
  put('clothesline', 350, 498, 0.3); put('clothesline', 352, 519, 0.9); put('clothesline', 289, 498, 0.1);
  put('truck', 484, 366, 0.4); put('pallet', 513, 367, 0.2); put('truck', 519, 273, 2.8);
}
