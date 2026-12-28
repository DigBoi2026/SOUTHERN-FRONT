// Get That Up Ya Brewing Co.: a red-brick brew house under a sawtooth roof, copper behind the glass, a malt tower, a stack, and a farm of steel tanks.
import { Geo, MAT, type BuildingModel, type Rand } from '../render/kit';
import { text } from './d-bigeast';

type V = [number, number, number];
type Win = [number, number, number, number];
interface Size { w: number; d: number; h: number }
const PI = Math.PI, STEEL = 0xc3c9c9, DARK = 0x3b3f41, COPPER = 0xc0703c;
const pick = <T>(r: Rand, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
/** Box from corner to corner. */
export const span = (g: Geo, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => g.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
/** Sheet with two faces, so a roof still reads once it is blown open. */
export const sheet = (g: Geo, a: V, b: V, c: V, d: V, t = 0.1) => { const lo = (p: V): V => [p[0], p[1] - t, p[2]]; return g.quad(a, b, c, d).quad(lo(d), lo(c), lo(b), lo(a)); };
export function rod(g: Geo, a: V, b: V, r: number, seg = 6) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], h = Math.hypot(x, z);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.atan2(y, h), Math.atan2(x, z)).cyl(0, 0, 0, r, r, Math.hypot(h, y), 'z', seg, false).pop();
}
/** Segment-headed factory window on a wall facing `yaw`: x along the wall, y at the sill. */
function sash(g: Geo, x: number, y: number, z: number, yaw: number, w: number, h: number, stone: number) {
  g.push(x, y, z, 0, yaw).mat(MAT.WINDOW, 0x46565c).quad([-w / 2, 0, 0.04], [w / 2, 0, 0.04], [w / 2, h, 0.04], [-w / 2, h, 0.04]).tri([-w / 2, h, 0.04], [w / 2, h, 0.04], [0, h + w * 0.2, 0.04]);
  const flat = (x0: number, y0: number, x1: number, y1: number, q = 0.07) => g.quad([x0, y0, q], [x1, y0, q], [x1, y1, q], [x0, y1, q]);
  g.mat(MAT.PMETAL, DARK); flat(-0.04, 0, 0.04, h + w * 0.18); flat(-w / 2, h * 0.4, w / 2, h * 0.4 + 0.07); flat(-w / 2, h * 0.8, w / 2, h * 0.8 + 0.07);
  g.mat(MAT.RENDER, stone).box(0, -0.1, 0.09, w + 0.3, 0.2, 0.22); for (const s of [-1, 1]) { const a: V = [s * (w / 2 + 0.12), h - 0.02, 0.1], b: V = [0, h + w * 0.2, 0.1], c: V = [0, h + w * 0.2 + 0.24, 0.1], d: V = [s * (w / 2 + 0.12), h + 0.24, 0.1]; if (s > 0) g.quad(a, d, c, b); else g.quad(a, b, c, d); } g.pop();
}

function brewery(s: Size, r: Rand): BuildingModel {
  const g = new Geo(), windows: Win[] = [], brick = pick(r, [0x9c4632, 0x94412f, 0xa34c36] as const), band = pick(r, [0xdccfae, 0xe4dcc6, 0xd2c39e] as const), tin = pick(r, [0x9ba1a0, 0x8a9290, 0xa8a69c] as const);
  const X0 = -21.6, X1 = -1.6, T1 = 7.2, ZB = -10.2, ZF = 9.2, EV = 7.6, TOP = 15.6, F = 0.6;
  const fire = (x: number, y: number, z: number, yaw: number, w: number, h: number) => { sash(g, x, y, z, yaw, w, h, band); windows.push([x, y + 0.1, z, yaw]); };

  // ---- brew hall: brick piers with real openings between them, so the copper shows
  g.mat(MAT.CONCRETE, 0x9a958a); span(g, X0 - 0.1, -1.2, ZB - 0.1, T1 + 0.1, F, ZF + 0.1);
  g.mat(MAT.INTERIOR, 0xb9a888); span(g, X0 + 0.3, F, ZB + 0.3, X1, F + 0.03, ZF - 0.3); g.mat(MAT.INTERIOR, 0xe6ddc6); span(g, X0 + 0.3, F, -0.2, X1, EV, 0);                // white-tiled wall behind the kettles
  g.mat(MAT.BRICK, brick); span(g, X0, F, ZB, X1, EV, ZB + 0.35); span(g, X0, F, ZB + 0.35, X0 + 0.35, EV, ZF); span(g, X0 + 0.35, 5.7, ZF - 0.35, X1, EV, ZF); span(g, X0 + 0.35, F, ZF - 0.35, X1, 1.15, ZF);
  const bay = (X1 - X0) / 5; for (let i = 0; i <= 5; i++) { const x = X0 + i * bay; g.mat(MAT.BRICK, brick).box(clampX(x), (F + EV) / 2, ZF - 0.05, 0.9, EV - F, 0.6); g.mat(MAT.RENDER, band).box(clampX(x), EV + 0.12, ZF - 0.02, 1.15, 0.24, 0.85); }
  function clampX(x: number) { return Math.min(X1 - 0.45, Math.max(X0 + 0.45, x)); }
  for (let i = 0; i < 5; i++) { const x = X0 + (i + 0.5) * bay; g.mat(MAT.PMETAL, DARK); const bar = (a: number, b: number, c: number, d: number) => g.quad([a, b, ZF - 0.16], [c, b, ZF - 0.16], [c, d, ZF - 0.16], [a, d, ZF - 0.16]); for (const o of [-0.8, 0.8]) bar(x + o - 0.05, 1.15, x + o + 0.05, 5.7); for (const y of [2.7, 4.3]) bar(x - bay / 2 + 0.4, y, x + bay / 2 - 0.4, y + 0.09); g.mat(MAT.LIGHT, 0xffdca0).box(x, 5.55, 5, 1.8, 0.08, 0.24); windows.push([x, 1.5, ZF, 0]); }
  g.mat(MAT.RENDER, band); span(g, X0 - 0.08, 5.55, ZF, X1, 5.75, ZF + 0.14); span(g, X0 - 0.08, EV - 0.05, ZF - 0.05, X1, EV + 0.14, ZF + 0.14); span(g, X0 - 0.08, EV - 0.05, ZB - 0.1, X1, EV + 0.14, ZB + 0.1);
  text(g, 'GET THAT UP YA', (X0 + X1) / 2, 7.3, ZF + 0.29, 0.275, 0xf6efdc, MAT.SIGN); g.mat(MAT.SIGN, 0x1f3f36); span(g, X0 + 1.1, 5.86, ZF + 0.02, X1 - 1.1, 7.36, ZF + 0.27);
  // the copper: three kettles, domed, with swan necks through to the wall
  for (const [x, k] of [[-18, 1], [-11.6, 1.12], [-5.2, 1]] as const) {
    g.mat(MAT.BRICK, 0xd8d2c2).cyl(x, 0.95, 4.6, 2.1 * k, 2.1 * k, 0.75, 'y', 12, false); g.mat(MAT.METAL, COPPER).cyl(x, 2.1, 4.6, 1.95 * k, 1.95 * k, 1.7, 'y', 14, false).sphere(x, 2.95, 4.6, 1.98 * k, 1.35 * k, 1.98 * k, 12, 6).cyl(x, 4.7, 4.6, 0.5 * k, 0.28, 1.5, 'y', 8, false);
    g.color(0xe0a064).cyl(x, 2.95, 4.6, 2.03 * k, 2.03 * k, 0.16, 'y', 14, false).cyl(x + 0.9, 3.75, 5.5, 0.34, 0.34, 0.2, 'y', 6); g.color(COPPER); rod(g, [x, 5.4, 4.6], [x, 5.4, 0], 0.26, 8);
  }
  for (let i = 0; i < 5; i++) { const x = X0 + (i + 0.5) * bay; fire(x, 4.4, ZB, PI, 1.7, 1.9); if (i % 2) { g.mat(MAT.TIMBER, 0x2c4c40).box(x, F + 1.25, ZB - 0.02, 2, 2.5, 0.12); } }
  for (const z of [-6.6, -1, 4.6]) { fire(X0, 4.2, z, -PI / 2, 1.7, 2);  }
  // sawtooth roof: three teeth, glass to the end wall, iron down the back of each
  const tw = (X1 - X0) / 3; for (let i = 0; i < 3; i++) { const a = X0 + i * tw, b = a + tw, y = 10.9;
    g.mat(MAT.CORRUGATED, tin); sheet(g, [a - 0.15, y + 0.1, ZF], [b, EV + 0.15, ZF], [b, EV + 0.15, ZB], [a - 0.15, y + 0.1, ZB]);
    g.mat(MAT.WINDOW, 0x6d8086).quad([a, EV + 0.1, ZB + 0.4], [a, EV + 0.1, ZF - 0.4], [a, y, ZF - 0.4], [a, y, ZB + 0.4]); g.mat(MAT.PMETAL, DARK); for (let k = 0; k <= 8; k++) { const z = ZB + 0.4 + k * (ZF - ZB - 0.8) / 8; g.quad([a - 0.05, EV, z - 0.06], [a - 0.05, EV, z + 0.06], [a - 0.05, y, z + 0.06], [a - 0.05, y, z - 0.06]); }
    for (const z of [ZF - 0.18, ZB + 0.18]) { g.mat(MAT.BRICK, brick).push(0, 0, z, 0, PI / 2).profile([[a, EV], [b, EV], [a, y]], 0, 0.36).pop(); }
    g.mat(MAT.PMETAL, 0x7f8886).cyl(a + 3.3, 10.2, -5, 0.4, 0.4, 1.4, 'y', 7, false).cyl(a + 3.3, 11, -5, 0.65, 0.1, 0.35, 'y', 7, false); }

  // ---- malt tower
  g.mat(MAT.BRICK, brick); span(g, X1, F, ZB, X1 + 0.35, TOP, ZF + 0.5); span(g, T1 - 0.35, F, ZB, T1, TOP, ZF + 0.5); span(g, X1 + 0.35, F, ZB, T1 - 0.35, TOP, ZB + 0.35); span(g, X1 + 0.35, F, ZF + 0.15, T1 - 0.35, TOP, ZF + 0.5);
  g.mat(MAT.INTERIOR, 0x9a8465); for (const y of [4.6, 8.2, 11.8]) span(g, X1 + 0.35, y, ZB + 0.35, T1 - 0.35, y + 0.15, ZF + 0.1);
  g.mat(MAT.RENDER, band); for (const y of [4.7, 11.6, TOP - 0.1]) { span(g, X1 - 0.12, y, ZF + 0.4, T1 + 0.12, y + 0.3, ZF + 0.62); span(g, X1 - 0.12, y, ZB - 0.12, T1 + 0.12, y + 0.3, ZB + 0.1); for (const x of [X1 - 0.12, T1 - 0.1]) if (y > 10 || x > 0) span(g, x, y, ZB, x + 0.22, y + 0.3, ZF + 0.5); }
  const cx = (X1 + T1) / 2, RZ = 18.8; g.mat(MAT.CORRUGATED, tin); sheet(g, [X1 - 0.4, TOP + 0.1, ZB - 0.4], [X1 - 0.4, TOP + 0.1, ZF + 0.9], [cx, RZ, ZF + 0.9], [cx, RZ, ZB - 0.4]); sheet(g, [T1 + 0.4, TOP + 0.1, ZF + 0.9], [T1 + 0.4, TOP + 0.1, ZB - 0.4], [cx, RZ, ZB - 0.4], [cx, RZ, ZF + 0.9]);
  for (const z of [ZF + 0.32, ZB + 0.18]) g.mat(MAT.BRICK, brick).push(0, 0, z, 0, PI / 2).profile([[X1, TOP], [T1, TOP], [cx, RZ - 0.2]], 0, 0.36).pop();
  for (const x of [cx - 2.4, cx + 2.4]) { fire(x, 5.7, ZF + 0.5, 0, 1.5, 1.8); fire(x, 5.7, ZB, PI, 1.5, 1.8); fire(x, 9, ZB, PI, 1.5, 1.8); }
  for (const z of [-7, -1.5, 4]) { fire(T1, 12.4, z, PI / 2, 1.4, 1.7); fire(X1, 12.4, z, -PI / 2, 1.4, 1.7); }
  text(g, 'BREWING', cx, 11.3, ZF + 0.53, 0.29, 0xf6efdc, MAT.SIGN); text(g, 'CO', cx, 9.55, ZF + 0.53, 0.29, 0xe0b64c, MAT.SIGN);
  g.push(cx, 0, ZB, 0, PI); text(g, 'GET THAT', 0, 15.1, 0.03, 0.25, 0xe9dfc6); text(g, 'UP YA', 0, 13.6, 0.03, 0.32, 0xe9dfc6); g.pop();
  // hoist cabin over the dock
  g.mat(MAT.WEATHERBOARD, 0x355a4c); span(g, cx - 1.6, 12.6, ZF + 0.4, cx + 1.6, 15.4, ZF + 2.3); g.mat(MAT.CORRUGATED, tin); sheet(g, [cx - 2, 15.3, ZF + 0.4], [cx - 2, 15.3, ZF + 2.6], [cx, 16.7, ZF + 2.6], [cx, 16.7, ZF + 0.4]); sheet(g, [cx + 2, 15.3, ZF + 2.6], [cx + 2, 15.3, ZF + 0.4], [cx, 16.7, ZF + 0.4], [cx, 16.7, ZF + 2.6]);
  g.mat(MAT.WINDOW, 0x46565c).box(cx, 14.1, ZF + 2.31, 1.5, 1.3, 0.05); windows.push([cx, 13.6, ZF + 2.3, 0]); g.mat(MAT.METAL, DARK); rod(g, [cx, 12.6, ZF + 1.7], [cx, 9.6, ZF + 1.7], 0.03, 4); g.box(cx, 9.4, ZF + 1.7, 0.3, 0.4, 0.2);
  // loading dock
  g.mat(MAT.CONCRETE, 0xa39e93); span(g, X1 + 0.2, -1, ZF + 0.5, T1 + 1.4, 1.2, ZF + 1.8); g.mat(MAT.FLAT, 0xe0b43c); span(g, X1 + 0.2, 1.02, ZF + 1.78, T1 + 1.4, 1.2, ZF + 1.84); g.mat(MAT.PMETAL, 0x2c4c40); for (const x of [cx - 2.2, cx + 2.2]) { g.box(x, 2.75, ZF + 0.52, 3, 3.1, 0.1); }
  g.mat(MAT.CORRUGATED, tin); sheet(g, [X1 + 0.2, 4.4, ZF + 2.3], [T1 + 0.2, 4.4, ZF + 2.3], [T1 + 0.2, 4.95, ZF + 0.5], [X1 + 0.2, 4.95, ZF + 0.5]);

  // ---- the stack
  const sx = -4.6, sz = -7.2; g.mat(MAT.BRICK, brick).cyl(sx, 13.5, sz, 1.65, 1.02, 27, 'y', 12, false); g.color(0x743425); for (const [y, q] of [[12.5, 1.42], [18.5, 1.29], [24.4, 1.2]]) g.cyl(sx, y, sz, q, q, 0.45, 'y', 12, false); g.mat(MAT.RENDER, band).cyl(sx, 26.2, sz, 1.12, 1.4, 0.7, 'y', 12, false); g.mat(MAT.BRICK, 0x743425).cyl(sx, 26.9, sz, 1.4, 1.28, 0.7, 'y', 12); g.mat(MAT.FLAT, 0x1c1917).cyl(sx, 27.2, sz, 0.95, 0.95, 0.16, 'y', 8);

  // ---- tank farm on its bund, and two malt silos behind
  g.mat(MAT.CONCRETE, 0xaaa598); span(g, T1, -1.1, ZB + 0.2, 21.9, 0.35, ZF + 0.4); g.mat(MAT.BRICK, brick); span(g, T1 + 1.6, 0.3, ZF + 0.1, 21.9, 1.3, ZF + 0.4); span(g, 21.6, 0.3, ZB + 0.2, 21.9, 1.3, ZF + 0.1);
  for (const x of [10.1, 14.5, 18.9]) for (const z of [6.4, 1.6]) {
    g.mat(MAT.METAL, 0x767c7d); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; g.cyl(x + Math.cos(a) * 1.5, 1.6, z + Math.sin(a) * 1.5, 0.14, 0.14, 2.6, 'y', 4, false); }
    g.mat(MAT.METAL, STEEL).cyl(x, 2.1, z, 0.3, 1.95, 1.7, 'y', 12, false).cyl(x, 6.9, z, 1.95, 1.95, 7.9, 'y', 12, false).cyl(x, 11.05, z, 1.95, 1.35, 0.45, 'y', 12, false).cyl(x, 11.45, z, 1.35, 0.3, 0.35, 'y', 12); g.color(0x8f9697); for (const y of [3, 10.8]) g.cyl(x, y, z, 2, 2, 0.13, 'y', 12, false); if (z > 5) { g.mat(MAT.FLAT, 0x2f6b56).box(x, 5, z + 1.96, 0.9, 1.1, 0.06); text(g, String(1 + Math.round((x - 10.1) / 4.4)), x, 5.38, z + 2.0, 0.15, 0xf6efdc); }
  }
  g.mat(MAT.METAL, 0x6f7677); span(g, T1, 11.5, 3.4, 21, 11.6, 4.6); for (const z of [3.4, 4.6]) { for (const y of [12.1, 12.6]) g.cyl(14.1, y, z, 0.04, 0.04, 13.8, 'x', 3, false); for (let i = 0; i < 6; i++) g.cyl(7.7 + i * 2.6, 12.1, z, 0.04, 0.04, 1.1, 'y', 3, false); }
  for (const x of [20.7, 21.3]) g.box(x, 6, 4, 0.07, 11.4, 0.07); for (let i = 0; i < 9; i++) g.cyl(21, 0.9 + i * 1.2, 4, 0.04, 0.04, 0.6, 'x', 3, false);
  for (const [x, c] of [[11.2, 0xd6d3c6], [17.6, 0xcfcfc8]] as const) { g.mat(MAT.CORRUGATED, c).cyl(x, 7.5, -6, 2.9, 2.9, 14.4, 'y', 14, false); g.mat(MAT.PMETAL, 0x9aa1a0).cyl(x, 15.6, -6, 3.05, 0.5, 1.9, 'y', 14); g.mat(MAT.METAL, 0x7c8384); for (const y of [5, 10]) g.cyl(x, y, -6, 2.96, 2.96, 0.14, 'y', 14, false); }
  // pipe bridge, tanks to tower, and the grain leg
  for (const [z, q, c] of [[2.9, 0.2, STEEL], [2.45, 0.14, COPPER], [5.1, 0.17, STEEL]] as const) { g.mat(MAT.METAL, c); rod(g, [T1 - 0.2, 11.2, z], [19.5, 11.2, z], q, 8); } g.mat(MAT.METAL, DARK); rod(g, [cx, 17.6, -6], [17.6, 16.7, -6], 0.32, 6); span(g, T1, 10.7, 2.2, T1 + 0.2, 11.6, 5.4);
  // kegs on the dock apron
  g.mat(MAT.METAL, 0xb9bfbf); for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) g.cyl(10.2 + i * 0.7 + j * 0.35, 0.68 + j * 0.6, 10.3, 0.33, 0.33, 0.9, 'z', 5);
  void s; return { geo: g, windows };
}
export const buildings: Record<string, (s: Size, r: Rand) => BuildingModel> = { brewery };
