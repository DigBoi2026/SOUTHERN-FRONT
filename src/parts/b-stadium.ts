// The Tigersnakes' grandstand: a brick clubrooms with a bank of seats over it, a players' race down the middle, and an iron roof hung out over the lot with no posts in the way. Faces the oval.
import { Geo, MAT, type BuildingModel, type Rand } from '../render/kit';
import { rod, sheet, span } from './b-brewery';
import { text } from './d-bigeast';

type Win = [number, number, number, number];
interface Size { w: number; d: number; h: number }
const PI = Math.PI, NAVY = 0x24365c, RED = 0xc8352b, WHITE = 0xf1eee4, STEEL = 0x8d9496, CONC = 0xb0aca0, DARK = 0x2b2f33;
const pick = <T>(r: Rand, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];

function stadium(s: Size, r: Rand): BuildingModel {
  const g = new Geo(), windows: Win[] = [], brick = pick(r, [0x9b5a42, 0xa5624a, 0x8f5440] as const), tin = pick(r, [0xc9cfce, 0xbfc6c4, 0xd2d3cb] as const);
  const X = 21.4, ZB = -9.4, ZC = -4.6, ZF = 8.2, N = 9, LO = 1.5, UP = 0.62, D = (ZF - ZC) / N, TOP = LO + N * UP, yAt = (z: number) => 9.75 + (z + 9.8) * 0.105, RACE = 1.7;
  const front = (x0: number, y0: number, x1: number, y1: number, z: number) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
  // ---- terraces: concrete steps cut through by the race, a strip of seats on each, stairs between the bays
  g.mat(MAT.CONCRETE, CONC); span(g, -X, -1.2, ZB, X, 0.25, ZF);
  for (const k of [-1, 1]) for (let i = 0; i < N; i++) { const y = LO + (i + 1) * UP - UP, z = ZF - i * D, x0 = i < 5 ? RACE : 0, a = k > 0 ? x0 : -X, b = k > 0 ? X : -x0; g.mat(MAT.CONCRETE, i % 2 ? CONC : 0xa8a498).quad([a, y, z], [b, y, z], [b, y, z - D], [a, y, z - D]).quad([a, i ? y - UP : 0, z], [b, i ? y - UP : 0, z], [b, y, z], [a, y, z]); }
  const bays: [number, number][] = [[-20.6, -14.9], [-13.5, -8.4], [-7, -2.1], [2.1, 7], [8.4, 13.5], [14.9, 20.6]];
  for (const [n, [a, b]] of bays.entries()) for (let i = 0; i < N; i++) { const y = LO + i * UP, z = ZF - i * D - 0.75, c = n === 0 || n === 5 ? RED : (n + i) % 7 === 3 ? WHITE : NAVY; g.mat(MAT.PMETAL, c); g.quad([a, y + 0.44, z + 0.44], [b, y + 0.44, z + 0.44], [b, y + 0.44, z], [a, y + 0.44, z]); front(a, y + 0.14, b, y + 0.44, z + 0.44); front(a, y + 0.44, b, y + 0.86, z); g.quad([b, y + 0.14, z - 0.05], [a, y + 0.14, z - 0.05], [a, y + 0.86, z - 0.05], [b, y + 0.86, z - 0.05]); }
  for (const x of [-14.2, -7.7, 7.7, 14.2]) for (let i = 0; i < N; i++) { g.mat(MAT.FLAT, 0xe3c23c); front(x - 0.55, LO + i * UP - 0.1, x + 0.55, LO + i * UP, ZF - i * D + 0.02); }
  // side walls under the rake, club colours along the fence
  for (const k of [-1, 1]) { g.mat(MAT.BRICK, brick).push(k * (X + 0.12), 0, 0).profile([[ZC, 0.2], [ZF + 0.1, 0.2], [ZF + 0.1, LO + 1.15], [ZC, TOP + 1.15]].map(([z, y]) => [z, y] as [number, number]), 0, 0.3).pop(); }
  for (const k of [-1, 1]) { g.mat(MAT.PMETAL, NAVY); span(g, k * RACE, 0.25, ZF + 0.02, k * X, LO + 0.75, ZF + 0.16); g.mat(MAT.SIGN, WHITE); span(g, k * 2.6, 0.75, ZF + 0.14, k * 11, 1.95, ZF + 0.2); g.mat(MAT.SIGN, 0xe0a92e); span(g, k * 12, 0.75, ZF + 0.14, k * 20.6, 1.95, ZF + 0.2); }
  text(g, 'BOUNDARY RD TYRES', -6.8, 1.68, ZF + 0.23, 0.115, NAVY, MAT.SIGN); text(g, 'GO SNAKES', 6.8, 1.75, ZF + 0.23, 0.16, RED, MAT.SIGN); text(g, 'PIES 5.00', -16.3, 1.75, ZF + 0.23, 0.16, DARK, MAT.SIGN); text(g, 'UP THE SNAKES', 16.3, 1.7, ZF + 0.23, 0.14, DARK, MAT.SIGN);
  // ---- the race: a dark way through under the seats, red canvas out to the fence
  g.mat(MAT.INTERIOR, 0x4a4640); for (const k of [-1, 1]) g.push(k * RACE, 0, 0).profile([[ZF - 5 * D, 0.25], [ZF, 0.25], [ZF, LO + 0.75], [ZF - 5 * D, LO + 5 * UP + 0.5]], 0, 0.14).pop(); g.mat(MAT.INTERIOR, 0x1d1c1b); span(g, -RACE, 0.25, ZC - 0.1, RACE, 4, ZC); g.mat(MAT.FABRIC, 0x3f7a4c); span(g, -RACE + 0.12, 0.25, ZC, RACE - 0.12, 0.3, ZF + 1.2);
  g.mat(MAT.FABRIC, RED); for (let i = 0; i < 4; i++) { const z = ZF - 2 + i * 1.1; g.quad([-RACE, 2.75, z + 1], [0, 3.35, z + 1], [0, 3.35, z], [-RACE, 2.75, z]).quad([0, 3.35, z + 1], [RACE, 2.75, z + 1], [RACE, 2.75, z], [0, 3.35, z]); g.tri([-RACE, 2.75, z + 1], [RACE, 2.75, z + 1], [0, 3.35, z + 1]); }
  // ---- clubrooms behind and under: two storeys of brick, change rooms below, the bar and its long window above
  g.mat(MAT.BRICK, brick); span(g, -X, 0.25, ZB, X, 7.4, ZB + 0.35); for (const k of [-1, 1]) span(g, k * X, 0.25, ZB + 0.35, k * (X - 0.35), 7.4, ZC); g.mat(MAT.CONCRETE, CONC); span(g, -X, 7.2, ZB, X, 7.45, ZC + 0.4); g.mat(MAT.INTERIOR, 0xd9cfb8); span(g, -X + 0.4, 3.7, ZB + 0.4, X - 0.4, 3.85, ZC); g.mat(MAT.RENDER, 0xe2dccb); span(g, -X - 0.05, 3.65, ZB - 0.08, X + 0.05, 4, ZB);
  g.push(0, 0, ZB, 0, PI);
  const win = (x: number, y: number, w: number, h: number) => { g.mat(MAT.WINDOW, 0x4c5e66); front(x - w / 2, y, x + w / 2, y + h, 0.05); g.mat(MAT.PMETAL, WHITE).box(x, y - 0.07, 0.08, w + 0.24, 0.14, 0.18).box(x, y + h + 0.05, 0.08, w + 0.24, 0.12, 0.14); front(x - 0.04, y, x + 0.04, y + h, 0.08); };
  for (let i = 0; i < 9; i++) { const x = -18.4 + i * 4.6; win(x, 4.7, 3.2, 1.6); if (i % 2 === 0) windows.push([-x, 4.8, ZB, PI]); if (i % 4 !== 2) win(x, 1.7, 1.8, 1.1); else { g.mat(MAT.PMETAL, NAVY); front(x - 1.3, 0.25, x + 1.3, 3, 0.06); g.mat(MAT.CORRUGATED, tin); sheet(g, [x - 1.9, 3.15, 1.7], [x + 1.9, 3.15, 1.7], [x + 1.9, 3.5, 0], [x - 1.9, 3.5, 0]); } }
  g.mat(MAT.SIGN, NAVY); span(g, -12.5, 7.55, 0, 12.5, 9.35, 0.16); text(g, 'HOME OF THE TIGERSNAKES', 0, 9.05, 0.2, 0.25, WHITE, MAT.SIGN); g.mat(MAT.METAL, STEEL); for (const x of [-10, 0, 10]) span(g, x - 0.08, 7.4, -0.3, x + 0.08, 9.3, 0); g.pop();
  for (const k of [-1, 1]) { g.push(k * X, 0, -7, 0, k * PI / 2); win(0, 4.7, 2.4, 1.6); win(0, 1.7, 1.6, 1.1); g.pop(); windows.push([k * X, 4.8, -7, k * PI / 2]); }
  // ---- callers' box on the back row
  g.mat(MAT.WEATHERBOARD, 0xe6e0cf); span(g, -5.5, 7.45, ZC - 1.9, 5.5, 9.7, ZC - 1.7); for (const k of [-1, 1]) span(g, k * 5.5, 7.45, ZC - 1.7, k * 5.35, 9.7, ZC + 0.3); span(g, -5.5, 7.45, ZC + 0.2, 5.5, 8.15, ZC + 0.35); g.mat(MAT.WINDOW, 0x5a7078); front(-5.35, 8.15, 5.35, 9.5, ZC + 0.28); g.mat(MAT.PMETAL, DARK); for (let i = 0; i < 6; i++) span(g, -5.4 + i * 2.13, 8.15, ZC + 0.26, -5.28 + i * 2.13, 9.55, ZC + 0.36);
  for (const x of [-17.6, -11, -3.4, 3.4, 11, 17.6]) windows.push([x, x * x < 20 ? 8.3 : 4.6, x * x < 20 ? ZC + 0.4 : 3.2, 0]);
  // ---- roof: raking columns at the back, tapered arms out over the seats, tin on top, name along the edge
  for (let i = 0; i < 7; i++) { const x = -20.4 + i * 6.8; g.mat(MAT.METAL, NAVY); rod(g, [x, 7.3, ZC - 0.6], [x, yAt(-4.6) - 0.3, ZC - 0.6], 0.18, 6); rod(g, [x, 7.3, ZB + 0.3], [x, yAt(ZB) - 0.2, ZB + 0.3], 0.14, 5);
    const arm: [number, number][] = [[-9.6, yAt(-9.6) - 0.45], [-4.6, yAt(-4.6) - 1], [7.6, yAt(7.6) - 0.28], [7.6, yAt(7.6) - 0.06], [-9.6, yAt(-9.6) - 0.06]]; g.push(x, 0, 0).profile(arm, 0, 0.2).pop(); }
  g.mat(MAT.CORRUGATED, tin); sheet(g, [-X - 0.4, yAt(8.6), 8.6], [X + 0.4, yAt(8.6), 8.6], [X + 0.4, yAt(-9.8), -9.8], [-X - 0.4, yAt(-9.8), -9.8], 0.08);
  g.push(0, yAt(0) + 0.05, 0, -PI / 2 - 0.1046); g.mat(MAT.PMETAL, RED); for (const y of [-6.6, 7.6]) front(-X - 0.4, y, X + 0.4, y + 0.7, 0); g.mat(MAT.WINDOW, 0xa9bcc0); for (const x of [-20.2, 19.2]) front(x, -5, x + 1, 6.4, 0); text(g, 'TIGERSNAKES', 0, 2.6, 0.01, 0.82, NAVY); g.pop();
  g.mat(MAT.SIGN, NAVY); span(g, -X - 0.45, yAt(8.6) - 0.75, 8.55, X + 0.45, yAt(8.6) + 0.95, 8.72); g.mat(MAT.SIGN, RED); span(g, -X - 0.45, yAt(8.6) - 0.95, 8.55, X + 0.45, yAt(8.6) - 0.75, 8.74); text(g, 'TARRIN TIGERSNAKES FC', 0, yAt(8.6) + 0.78, 8.76, 0.27, WHITE, MAT.SIGN);
  g.mat(MAT.LIGHT, 0xfff2d0); for (let i = 0; i < 6; i++) g.box(-17 + i * 6.8, yAt(3) - 0.35, 3, 1.6, 0.08, 0.3);
  for (const k of [-1, 1]) { g.mat(MAT.METAL, STEEL).cyl(k * 19, yAt(-8) + 2.2, -8, 0.06, 0.05, 4.4, 'y', 6, false); g.mat(MAT.FABRIC, k > 0 ? RED : NAVY).box(k * 19 + 1.1, yAt(-8) + 3.8, -8, 2.1, 1.1, 0.04, { rz: -0.05 }); g.mat(MAT.WINDOW, 0x8fa6ab).quad([k * X, TOP + 0.9, ZC], [k * X, TOP + 0.9, 0], [k * X, yAt(0) - 0.8, 0], [k * X, yAt(-4.6) - 0.8, ZC]).quad([k * X, yAt(-4.6) - 0.8, ZC], [k * X, yAt(0) - 0.8, 0], [k * X, TOP + 0.9, 0], [k * X, TOP + 0.9, ZC]); }
  void s; return { geo: g, windows };
}
export const buildings: Record<string, (s: Size, r: Rand) => BuildingModel> = { stadium };
