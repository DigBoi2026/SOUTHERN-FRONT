// The Golden Batter: fish and chips, fast. Bright tiles, a glass front, a drive-through, and nine metres of fibreglass fish on the roof.
import { Geo, MAT, type BuildingModel, type Rand } from '../render/kit';
import { rod, span } from './b-brewery';
import { text } from './d-bigeast';

type Win = [number, number, number, number];
interface Size { w: number; d: number; h: number }
const PI = Math.PI, GOLD = 0xf3b32e, SEA = 0x14708f, WHITE = 0xf4f1e6, RED = 0xd8432f, DARK = 0x33383a;
const pick = <T>(r: Rand, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];

/** Battered whole: a fat golden fish lying along X, head at +x, about 1 long before scaling. */
export function fish(g: Geo, x: number, y: number, z: number, k: number, ry = 0, rz = 0) {
  g.push(x, y, z, 0, ry, rz, k).mat(MAT.PMETAL, 0xeaa032).sphere(0, 0, 0, 0.46, 0.18, 0.115, 16, 10); g.color(0xf6c65a).sphere(0.02, -0.05, 0, 0.4, 0.13, 0.118, 14, 8);
  const fin = (p: [number, number][], t: number, c: number, zz = 0) => { g.mat(MAT.PMETAL, c).push(0, 0, zz, 0, PI / 2).profile(p, 0, t).pop(); };
  fin([[-0.4, -0.03], [-0.4, 0.03], [-0.62, 0.24], [-0.55, 0], [-0.62, -0.24]].reverse() as [number, number][], 0.035, 0xd9822a);
  fin([[0.16, 0.14], [0.05, 0.3], [-0.2, 0.24], [-0.24, 0.12]], 0.03, 0xd9822a); fin([[-0.02, -0.15], [-0.16, -0.14], [-0.2, -0.26]].reverse() as [number, number][], 0.03, 0xd9822a);
  for (const s of [-1, 1]) { g.mat(MAT.FLAT, 0xfdfbf2).sphere(0.3, 0.05, s * 0.083, 0.042, 0.042, 0.02, 10, 6); g.mat(MAT.FLAT, 0x161616).sphere(0.312, 0.05, s * 0.098, 0.022, 0.022, 0.012, 8, 5); g.mat(MAT.FLAT, 0xb7552a).box(0.4, -0.045, s * 0.048, 0.1, 0.014, 0.03, { ry: s * 0.6 }); g.mat(MAT.PMETAL, 0xd9822a).box(0.13, -0.03, s * 0.115, 0.14, 0.07, 0.02, { rz: 0.4 }); for (const o of [-0.02, -0.14, -0.25]) g.mat(MAT.PMETAL, 0xffd982).sphere(o, 0.05 + o * 0.12, s * (0.1 + o * 0.12), 0.03, 0.05, 0.02, 6, 4); }
  g.pop();
}

function chippy(s: Size, r: Rand): BuildingModel {
  const g = new Geo(), windows: Win[] = [], tile = pick(r, [0x1c86a6, 0x177a99, 0x1f8f9c] as const), brolly = pick(r, [RED, SEA, 0x2f8f5b] as const);
  const X0 = -14.4, X1 = 7, ZB = -8.4, ZF = 4.6, H = 4.2, F = 0.3, TOP = 5.9, C = (X0 + X1) / 2;
  // ---- slab, terrace and walls
  g.mat(MAT.CONCRETE, 0xb9b4a6); span(g, X0 - 0.4, -1.2, ZB - 0.2, X1 + 0.2, F, ZF + 0.1); g.mat(MAT.TILE, 0xc9795a); span(g, X0 - 0.4, -1.1, ZF + 0.1, X1 + 0.2, 0.2, 8.9);
  g.mat(MAT.INTERIOR, 0xe9e3d2); span(g, X0 + 0.3, F, ZB + 0.3, X1 - 0.3, F + 0.03, ZF - 0.2); span(g, X0 + 0.3, F, -2.4, X1 - 0.3, H, -2.2);
  g.mat(MAT.RENDER, WHITE); span(g, X0, F, ZB, X1, TOP - 0.4, ZB + 0.3); span(g, X0, F, ZB + 0.3, X0 + 0.3, H, ZF); span(g, X1 - 0.3, F, ZB + 0.3, X1, H, ZF);
  // checker of glazed tiles along the foot of every wall
  const chk = (x0: number, x1: number, z: number, yaw: number, ox: number) => { g.push(ox, 0, z, 0, yaw); const n = Math.round((x1 - x0) / 0.8), q = (x1 - x0) / n; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) g.mat(MAT.PMETAL, (i + j) % 2 ? tile : GOLD).quad([x0 + i * q, F + j * 0.5, 0.04], [x0 + (i + 1) * q, F + j * 0.5, 0.04], [x0 + (i + 1) * q, F + j * 0.5 + 0.5, 0.04], [x0 + i * q, F + j * 0.5 + 0.5, 0.04]); g.pop(); };
  const mz = (ZB + ZF) / 2, dz = (ZF - ZB) / 2; chk(X0, X1, ZB, PI, 0); chk(-dz, dz, mz, -PI / 2, X0); chk(-dz, dz, mz, PI / 2, X1);
  // ---- glass front: floor to ceiling between slim gold mullions, counter and lit menu inside
  g.mat(MAT.RENDER, tile); span(g, X0, F, ZF - 0.25, X1, 0.75, ZF); for (let i = 0; i <= 8; i++) { const x = X0 + 0.15 + i * (X1 - X0 - 0.3) / 8; g.mat(MAT.PMETAL, i % 8 ? 0xd7dad8 : GOLD).box(x, 2.45, ZF - 0.1, i % 8 ? 0.12 : 0.36, 3.6, 0.26); }
  for (let i = 0; i < 8; i++) { const a = X0 + 0.21 + i * (X1 - X0 - 0.3) / 8, b = a + (X1 - X0 - 0.3) / 8 - 0.12; if (i === 5) continue; g.mat(MAT.WINDOW, 0x7fa3aa).quad([a, 0.75, ZF - 0.12], [b, 0.75, ZF - 0.12], [b, i % 2 ? 1.5 : 1.3, ZF - 0.12], [a, i % 2 ? 1.5 : 1.3, ZF - 0.12]); if (i % 2 === 0) { g.mat(MAT.SIGN, i % 4 ? RED : GOLD).box((a + b) / 2, 3.7, ZF - 0.14, 1.6, 0.6, 0.05); } windows.push([(a + b) / 2, 1.5, ZF, 0]); }
  g.mat(MAT.PMETAL, 0xc5cbca); span(g, X0 + 2.5, F, -0.6, X1 - 2.5, 1.35, 0.2); g.mat(MAT.PMETAL, tile); span(g, X0 + 2.5, F, 0.2, X1 - 2.5, 1.2, 0.28); g.mat(MAT.LIGHT, 0xfff0c8); for (let i = 0; i < 5; i++) g.box(C - 6 + i * 3, 3.1, -2.1, 2.7, 1.1, 0.08); g.mat(MAT.SIGN, RED); for (let i = 0; i < 5; i++) g.box(C - 6 + i * 3, 3.45, -2.05, 2.3, 0.2, 0.04);
  for (const [x, z] of [[-12, 2.4], [-8.6, 2.6], [3.6, 2.5]]) { g.mat(MAT.PMETAL, WHITE).box(x, 1.05, z, 1.6, 0.08, 0.9).box(x, 0.7, z, 0.12, 0.7, 0.12); g.mat(MAT.PMETAL, RED); for (const o of [-1.15, 1.15]) g.box(x + o, 0.75, z, 0.5, 0.9, 0.9); }
  // ---- roof: flat, behind a deep raked fascia that swoops up over the door
  g.mat(MAT.CONCRETE, 0xa7a498); span(g, X0, H, ZB + 0.3, X1, H + 0.2, ZF);
  const wrap: [number, number, number, number, number][] = [[C, ZF, 0, X1 - X0, 0], [X0, mz, -PI / 2, ZF - ZB, 0], [X1, mz, PI / 2, ZF - ZB, 0]];
  for (const [x, z, a, L] of wrap) { g.push(x, 0, z, 0, a).mat(MAT.SIGN, SEA).quad([-L / 2 - 0.5, H - 0.1, 0.55], [L / 2 + 0.5, H - 0.1, 0.55], [L / 2 + 0.15, TOP, 0.15], [-L / 2 - 0.15, TOP, 0.15]).mat(MAT.PMETAL, 0xe7e2d2).quad([L / 2 + 0.15, H - 0.1, 0], [-L / 2 - 0.15, H - 0.1, 0], [-L / 2 - 0.15, TOP, 0], [L / 2 + 0.15, TOP, 0]).quad([-L / 2 - 0.5, H - 0.1, 0], [L / 2 + 0.5, H - 0.1, 0], [L / 2 + 0.5, H - 0.1, 0.55], [-L / 2 - 0.5, H - 0.1, 0.55].slice() as [number, number, number]); g.mat(MAT.PMETAL, GOLD).box(0, TOP + 0.05, 0.08, L + 0.4, 0.16, 0.3).box(0, H - 0.05, 0.57, L + 1.1, 0.2, 0.12); g.pop(); }
  text(g, 'THE GOLDEN BATTER', C, 5.62, ZF + 0.6, 0.25, 0xffd45e, MAT.SIGN);
  { g.push(X0 - 0.6, 0, mz, 0, -PI / 2); text(g, 'FISH N CHIPS', 0, 5.55, 0.01, 0.2, 0xffd45e, MAT.SIGN); g.pop(); }
  g.push(C, 0, ZB, 0, PI); text(g, 'FISH N CHIPS', 0, 4.6, 0.05, 0.24, RED); g.pop();
  // ---- the fish, on its cradle, in a paper cone of chips
  g.mat(MAT.METAL, DARK); for (const x of [C - 2.6, C + 2.2]) { rod(g, [x - 0.7, H, 0], [x, 7.3, 0], 0.13); rod(g, [x + 0.7, H, 0], [x, 7.3, 0], 0.13); rod(g, [x, H, -2.4], [x, 7.4, 0], 0.1); } fish(g, C, 8.5, 0, 9.6, 0, 0.09);
  g.mat(MAT.PMETAL, WHITE).cyl(X0 + 3, 6.1, 0.4, 0.9, 1.6, 3.4, 'y', 14, false); g.color(RED).cyl(X0 + 3, 6.9, 0.4, 1.37, 1.53, 0.7, 'y', 14, false); for (let i = 0; i < 16; i++) { const a = i * 2.4, q = 0.28 * Math.sqrt(i); g.mat(MAT.PMETAL, i % 3 ? 0xf7cd58 : 0xeab33a).box(X0 + 3 + Math.cos(a) * q, 8.1 + r() * 0.8, 0.4 + Math.sin(a) * q, 0.34, 2.7, 0.34, { rx: Math.sin(a) * 0.22 * q, rz: -Math.cos(a) * 0.22 * q }); }
  // ---- kitchen end: exhausts, cool-room plant, back door
  for (const x of [-3, 0.5, 4]) { g.mat(MAT.METAL, 0xb8bebd).cyl(x, 5.7, -6, 0.42, 0.42, 2.8, 'y', 10).cyl(x, 7.3, -6, 0.75, 0.3, 0.5, 'y', 10).box(x, 4.8, -6, 1.3, 1, 1.3); } g.mat(MAT.PMETAL, 0xcfd3d0).box(-9, 5, -5.6, 3.4, 1.5, 2.2); g.mat(MAT.FLAT, DARK); for (const o of [-0.8, 0.8]) g.cyl(-9 + o, 5.78, -5.6, 0.62, 0.62, 0.06, 'y', 12);
  const pane = (x: number, z: number, yaw: number, w: number) => { g.push(x, 1.55, z, 0, yaw).mat(MAT.WINDOW, 0x5b7a82).quad([-w / 2, 0, 0.05], [w / 2, 0, 0.05], [w / 2, 1.5, 0.05], [-w / 2, 1.5, 0.05]); g.mat(MAT.PMETAL, GOLD).box(0, -0.08, 0.08, w + 0.2, 0.14, 0.2).box(0, 1.56, 0.08, w + 0.2, 0.12, 0.16).box(0, 0.75, 0.06, 0.07, 1.5, 0.06); g.pop(); windows.push([x, 1.6, z, yaw]); };
  for (const x of [-11.5, -7.5, 3.6]) pane(x, ZB, PI, 2); for (const z of [-5.5, -1, 2.4]) pane(X0, z, -PI / 2, 2.2); for (const z of [-5, 1.6]) pane(X1, z, PI / 2, 1.8); g.mat(MAT.PMETAL, tile).box(-2, 1.45, ZB - 0.03, 1.5, 2.3, 0.1);
  // ---- drive-through: canopy on gold posts, painted lane, booth window, two menu boards
  g.mat(MAT.CONCRETE, 0x5d5f61); span(g, X1 + 0.2, -1.1, ZB, 14.9, 0.1, 8.9); g.mat(MAT.FLAT, GOLD); for (let i = 0; i < 4; i++) { const z = -6 + i * 4.2; g.quad([10, 0.13, z + 1.4], [10.5, 0.13, z + 1.4], [11, 0.13, z], [10.7, 0.13, z]).quad([10.5, 0.13, z + 1.4], [11, 0.13, z + 1.4], [11.3, 0.13, z], [11, 0.13, z]); }
  g.mat(MAT.PMETAL, 0x9fc3c6); span(g, X1, 4.5, -6.6, 14.6, 4.75, 5); g.mat(MAT.SIGN, SEA); span(g, X1 + 0.5, 4.35, 5, 14.7, 5.15, 5.16); span(g, 14.6, 4.35, -6.6, 14.76, 5.15, 5.16); span(g, X1, 4.35, -6.76, 14.7, 5.15, -6.6); text(g, 'DRIVE THRU', 10.9, 5.03, 5.18, 0.16, 0xffd45e, MAT.SIGN); g.mat(MAT.LIGHT, 0xfff3d4); for (const z of [-4.5, -0.8, 3]) g.box(11, 4.46, z, 2.4, 0.08, 0.4);
  g.mat(MAT.PMETAL, GOLD); for (const z of [-6, -0.8, 4.5]) g.cyl(14.2, 2.3, z, 0.17, 0.17, 4.6, 'y', 8); g.mat(MAT.PMETAL, tile).box(X1 + 0.35, 1.1, -1.6, 0.7, 2, 2.6);
  for (const z of [-7.6, 7]) { g.push(13.4, 0, z, 0, -0.5).mat(MAT.PMETAL, DARK).box(0, 1.5, 0, 2.3, 2.9, 0.3); g.mat(MAT.LIGHT, 0xffe7b0).box(0, 1.75, 0.16, 2, 1.9, 0.03); g.mat(MAT.SIGN, RED); for (const y of [2.45, 1.9, 1.35]) g.box(-0.45, y, 0.19, 0.85, 0.32, 0.02); g.mat(MAT.FLAT, 0x5a4634); for (let i = 0; i < 6; i++) g.box(0.5, 2.55 - i * 0.28, 0.19, 0.75, 0.07, 0.02); g.pop(); }
  // ---- tables under umbrellas
  for (const x of [-12.4, -8.4, 0.6, 4.6]) { g.mat(MAT.TIMBER, 0xb98a55).box(x, 0.95, 6.9, 1.8, 0.08, 0.95); for (const o of [-0.85, 0.85]) g.box(x, 0.62, 6.9 + o, 1.8, 0.07, 0.34); g.mat(MAT.METAL, 0x8b9192); for (const o of [-0.7, 0.7]) g.box(x + o, 0.55, 6.9, 0.08, 0.8, 1.7); g.cyl(x, 1.7, 6.9, 0.04, 0.04, 2.9, 'y', 6); for (let i = 0; i < 8; i++) { const a = i * PI / 4, b = a + PI / 4, R = 1.65; g.mat(MAT.FABRIC, i % 2 ? WHITE : brolly); const p = [x + Math.sin(a) * R, 2.6, 6.9 + Math.cos(a) * R] as [number, number, number], q = [x + Math.sin(b) * R, 2.6, 6.9 + Math.cos(b) * R] as [number, number, number], t = [x, 3.25, 6.9] as [number, number, number]; g.tri(p, q, t).tri(q, p, [x, 3.2, 6.9]); } }
  void s; return { geo: g, windows };
}
export const buildings: Record<string, (s: Size, r: Rand) => BuildingModel> = { chippy };
