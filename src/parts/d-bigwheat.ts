// Landmarks for The Wheatbelt. Models only: src/parts/bigwheat.ts puts them on the ground, so the map checker counts them too.
import { Geo, MAT, type Model } from '../render/kit';

export const budget = 2600;
type V = [number, number, number];
const one = (geo: Geo): Model => ({ parts: [{ name: 'hull', geo }] });
const GALV = 0xa7adab, STEEL = 0x5b5f60, WHITE = 0xe9e6da, RUST = 0x7a4a30, TIMBER = 0x7d6a52, WHEAT = 0xc9973f, BLACK = 0x1c1d1e, GREEN = 0x1e4d38, STONE = 0x8f8c84;

const FONT: Record<string, string> = { A: '25755', B: '65656', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', K: '55655', L: '44447', M: '57755', N: '65555', O: '75557', P: '65644', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', Y: '55222', '2': '61247', '6': '34657', '1': '26227' };
/** Block letters, three by five, standing just off the board behind them. */
function words(g: Geo, s: string, x: number, y: number, z: number, h: number) {
  const p = h / 5; let cx = x - (s.length * 4 * p - p) / 2;
  for (const ch of s) { const f = FONT[ch]; if (f) for (let c = 0; c < 3; c++) for (let r = 0; r < 5;) { const on = (q: number) => q < 5 && ((+f[q] >> (2 - c)) & 1) === 1; if (!on(r)) { r++; continue; } let e = r; while (on(e)) e++; const x0 = cx + c * p, x1 = x0 + p, y0 = y + (5 - e) * p, y1 = y + (5 - r) * p; g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]); r = e; } cx += 4 * p; }
}
function rod(g: Geo, a: V, b: V, r: number, r1 = r, seg = 5) { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z); g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(y / l), Math.atan2(x, z)).cyl(0, 0, 0, r, r1, l, 'z', seg).pop(); }

/** Town sign on two posts, read from +Z. */
function sign(): Model {
  const g = new Geo(); g.mat(MAT.TIMBER, TIMBER).box(-2.3, 1.3, 0, 0.18, 2.6, 0.18).box(2.3, 1.3, 0, 0.18, 2.6, 0.18); g.mat(MAT.SIGN, GREEN).box(0, 2.1, 0, 5.2, 1.5, 0.1); g.mat(MAT.SIGN, WHITE).box(0, 1.42, 0.055, 5, 0.05, 0.01).box(0, 2.78, 0.055, 5, 0.05, 0.01);
  words(g, 'TARRABIN', 0, 2.1, 0.07, 0.56); words(g, 'POP 216', 0, 1.56, 0.07, 0.3); return one(g);
}
/** Name board at the siding, with the little shelter beside it. */
function board(): Model {
  const g = new Geo(); g.mat(MAT.TIMBER, WHITE).box(-2.2, 1.2, 0, 0.16, 2.4, 0.16).box(2.2, 1.2, 0, 0.16, 2.4, 0.16).mat(MAT.SIGN, WHITE).box(0, 2, 0, 4.8, 0.9, 0.08); g.mat(MAT.SIGN, BLACK); for (const a of [0, Math.PI]) { g.push(0, 0, 0, 0, a); words(g, 'TARRABIN', 0, 1.72, 0.06, 0.56); g.pop(); }
  g.mat(MAT.CORRUGATED, 0x9b5a3c).box(5.6, 1.15, -0.7, 3, 2.3, 0.08).box(4.1, 1.15, 0, 0.08, 2.3, 1.5).box(7.1, 1.15, 0, 0.08, 2.3, 1.5).box(5.6, 2.38, 0.1, 3.4, 0.08, 2.1, { rx: 0.12 }); g.mat(MAT.TIMBER, TIMBER).box(5.6, 0.45, -0.4, 2.7, 0.07, 0.45); return one(g);
}
/** The Big Sheaf: nine metres of steel and fibreglass on a plinth by the highway. Every town needs something. */
function sheaf(): Model {
  const g = new Geo(); g.mat(MAT.CONCRETE, STONE).box(0, 0.4, 0, 5, 0.8, 5, { bevel: 0.12 });
  for (let i = 0; i < 30; i++) { const a = i * 2.4, q = 0.25 + 1.15 * Math.sqrt(i / 30), c = Math.cos(a), s = Math.sin(a); g.mat(MAT.FLAT, i % 3 ? WHEAT : 0xb8822f); rod(g, [c * q * 1.15, 0.8, s * q * 1.15], [c * q * 0.62, 4.1, s * q * 0.62], 0.13, 0.11); rod(g, [c * q * 0.62, 4.1, s * q * 0.62], [c * q * 1.7, 7.5, s * q * 1.7], 0.11, 0.08); g.mat(MAT.FLAT, i % 2 ? 0xe0b45c : 0xd3a24a).push(c * q * 1.85, 8.1, s * q * 1.85, s * q * 0.16, 0, -c * q * 0.16).sphere(0, 0, 0, 0.26, 0.85, 0.26, 6, 4).pop(); }
  g.mat(MAT.FLAT, 0x8a5a2a).cyl(0, 4.1, 0, 1.08, 1.08, 0.55, 'y', 14); g.mat(MAT.SIGN, GREEN).box(0, 0.45, 2.54, 3.6, 0.5, 0.04); g.mat(MAT.SIGN, WHITE); words(g, 'THE BIG SHEAF', 0, 0.28, 2.57, 0.32); return one(g);
}
/** Eight by eight of saleyard rails with a race down one side. */
function pens(): Model {
  const g = new Geo(); g.mat(MAT.METAL, RUST); const rail = (a: V, b: V) => { for (const y of [0.45, 0.85, 1.25, 1.65]) rod(g, [a[0], y, a[2]], [b[0], y, b[2]], 0.035, 0.035, 4); };
  for (const x of [-4, 0, 4]) { rail([x, 0, -4], [x, 0, 4]); for (const z of [-4, 0, 4]) g.box(x, 0.95, z, 0.13, 1.9, 0.13); } rail([-4, 0, -4], [4, 0, -4]); rail([-4, 0, 0], [4, 0, 0]); rail([-4, 0, 4], [-1.6, 0, 4]); rail([1.6, 0, 4], [4, 0, 4]); g.mat(MAT.TIMBER, TIMBER).box(4.7, 1.5, 0, 0.7, 0.06, 8); for (const z of [-3.6, 0, 3.6]) g.box(4.7, 0.75, z, 0.1, 1.5, 0.1); return one(g);
}
/** Dead box tree, silver grey. The salt got it. */
function stag(r: () => number): Model {
  const g = new Geo(); g.mat(MAT.BARK, 0x9a948a); const limb = (a: V, l: number, th: number, yaw: number, up: number, n: number) => { const b: V = [a[0] + Math.sin(yaw) * Math.cos(up) * l, a[1] + Math.sin(up) * l, a[2] + Math.cos(yaw) * Math.cos(up) * l]; rod(g, a, b, th, th * 0.6, 6); if (n > 0) for (let i = 0; i < 2 + (n > 2 ? 1 : 0); i++) limb(b, l * (0.55 + r() * 0.25), th * 0.58, yaw + (r() - 0.5) * 3.2, Math.min(1.45, up * (0.5 + r() * 0.6)), n - 1); }; limb([0, -0.2, 0], 3.1, 0.27, r() * 6, 1.42, 3); return one(g);
}
/** A few rows of headstones inside a low rail. */
function graves(r: () => number): Model {
  const g = new Geo(); for (let x = -3; x <= 3; x++) for (let z = -2; z <= 2; z++) { if (r() < 0.22) continue; const h = 0.6 + r() * 0.7, X = x * 2.1, Z = z * 3; g.mat(MAT.BLUESTONE, r() < 0.5 ? STONE : 0xb9b5aa).box(X, h / 2, Z, 0.7, h, 0.16, { rx: (r() - 0.5) * 0.12, bevel: 0.03 }).box(X, 0.06, Z + 1, 0.8, 0.12, 1.9); }
  g.mat(MAT.METAL, STEEL); for (const s of [-1, 1]) { rod(g, [-8, 0.9, s * 8], [8, 0.9, s * 8], 0.03); rod(g, [s * 8, 0.9, -8], [s * 8, 0.9, 8], 0.03); for (let i = -2; i <= 2; i++) g.box(i * 4, 0.45, s * 8, 0.07, 0.9, 0.07).box(s * 8, 0.45, i * 4, 0.07, 0.9, 0.07); } return one(g);
}
/** Old disc plough by the front gate, painted once. */
function plough(): Model {
  const g = new Geo(); g.mat(MAT.METAL, 0x8d3b2c); rod(g, [-1.6, 0.85, -1.6], [1.6, 0.85, 1.6], 0.09); rod(g, [-1.6, 0.85, -1.6], [-0.5, 0.7, 2.6], 0.06); rod(g, [1.6, 0.85, 1.6], [-0.5, 0.7, 2.6], 0.06); for (let i = 0; i < 6; i++) { const t = -1.4 + i * 0.56; g.mat(MAT.METAL, RUST).push(t, 0.4, t, 0, 0.5).cyl(0, 0, 0, 0.42, 0.36, 0.08, 'x', 12).pop(); rod(g, [t, 0.85, t], [t, 0.42, t], 0.04); }
  for (const [x, z] of [[-1.9, -1], [1.3, 2]]) g.mat(MAT.METAL, STEEL).cyl(x, 0.6, z, 0.6, 0.6, 0.12, 'x', 14, false).cyl(x, 0.6, z, 0.1, 0.1, 0.26, 'x', 6).box(x, 0.6, z, 0.05, 1.15, 0.06).box(x, 0.6, z, 0.05, 0.06, 1.15); return one(g);
}
/** Trough and poly tank for the paddocks with sheep in them. */
function trough(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, 0x5d6b58).cyl(0, 1.1, 0, 1.5, 1.45, 2.2, 'y', 14).cyl(0, 2.35, 0, 1.45, 0.3, 0.35, 'y', 14); g.mat(MAT.CONCRETE, STONE).box(3.6, 0.28, 0, 3.4, 0.56, 0.9); g.mat(MAT.FLAT, 0x35505a).box(3.6, 0.545, 0, 3.1, 0.05, 0.64); g.mat(MAT.FLAT, BLACK); rod(g, [1.4, 0.15, 0.1], [2, 0.15, 0.1], 0.04); return one(g);
}
/** Semaphore signal, arm at stop. */
function signal(): Model {
  const g = new Geo(); g.mat(MAT.METAL, WHITE).box(0, 3.4, 0, 0.2, 6.8, 0.2, { taper: [0.7, 0.7] }); g.mat(MAT.SIGN, 0xa82a1f).box(0.75, 6.1, 0.16, 1.5, 0.3, 0.05); g.mat(MAT.SIGN, WHITE).box(1.2, 6.1, 0.19, 0.16, 0.3, 0.02); g.mat(MAT.METAL, STEEL).box(-0.24, 6, 0.1, 0.24, 0.45, 0.2).box(0.28, 0.6, 0, 0.3, 1.2, 0.5); for (let i = 0; i < 14; i++) g.box(0, 0.5 + i * 0.4, -0.22, 0.38, 0.03, 0.03); return one(g);
}
export const models: Record<string, (r: () => number) => Model> = { bigwheat_sign: sign, bigwheat_board: board, bigwheat_sheaf: sheaf, bigwheat_pens: pens, bigwheat_stag: stag, bigwheat_graves: graves, bigwheat_plough: plough, bigwheat_trough: trough, bigwheat_signal: signal };
