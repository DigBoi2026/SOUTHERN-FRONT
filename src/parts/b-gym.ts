// The Tigersnakes' own gym: a tilt-slab box in club navy, red and white with a glass front, a row of treadmills behind it, plant on the roof, a barbell over the door and a bronze footy out the front.
import { Geo, MAT, type BuildingModel, type Rand } from '../render/kit';
import { rod, sheet, span } from './b-brewery';
import { text } from './d-bigeast';

type Win = [number, number, number, number];
interface Size { w: number; d: number; h: number }
const PI = Math.PI, RED = 0xc8352b, COAL = 0x24365c /* club navy, as on the grandstand */, SLAB = 0xc4c2b9, WHITE = 0xf2f1ea, STEEL = 0x9aa1a3;
const pick = <T>(r: Rand, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];

function gym(s: Size, r: Rand): BuildingModel {
  const g = new Geo(), windows: Win[] = [], slab = pick(r, [SLAB, 0xbab8b0, 0xcac6ba] as const), hot = RED;
  const X = 15.6, ZB = -8.6, ZF = 7.4, F = 0.35, H = 6.6, TOP = 7.6, GL = -9.4, GR = 9.4;
  const front = (x0: number, y0: number, x1: number, y1: number, z: number) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
  // ---- shell: slab, panels with their joints, rubber floor, a mirror wall down the middle
  g.mat(MAT.CONCRETE, 0xa9a69c); span(g, -X, -1.2, ZB, X, F, ZF); span(g, GL - 1, -1.1, ZF, GR + 1, 0.18, 8.9);
  g.mat(MAT.INTERIOR, 0x3a3d40); span(g, -X + 0.3, F, ZB + 0.3, X - 0.3, F + 0.04, ZF - 0.2); g.mat(MAT.INTERIOR, 0xe4e2da); span(g, -X + 0.3, F, -1.2, X - 0.3, H, -1); g.mat(MAT.GLASS, 0xa9bcc2); front(GL + 1, 1, GR - 1, 3.6, -0.95);
  g.mat(MAT.CONCRETE, slab); span(g, -X, F, ZB, X, TOP, ZB + 0.3); for (const k of [-1, 1]) { span(g, k * X, F, ZB + 0.3, k * (X - 0.3), TOP, ZF); span(g, k * X, F, ZF - 0.3, k * (GR + 0.2), TOP, ZF); }
  g.mat(MAT.PMETAL, COAL); span(g, GL - 0.2, 5, ZF - 0.3, GR + 0.2, TOP + 0.9, ZF + 0.25);
  g.mat(MAT.FLAT, 0x86847c); g.push(0, 0, ZB, 0, PI); for (let i = 1; i < 5; i++) front(-X + i * 6.24 - 0.04, F, -X + i * 6.24 + 0.04, TOP, 0.02); g.pop(); for (const k of [-1, 1]) { g.push(k * X, 0, -0.6, 0, k * PI / 2); for (const x of [-2.7, 2.7]) front(x - 0.04, F, x + 0.04, TOP, 0.02); g.mat(MAT.SIGN, hot); front(-8, 5.6, 8, 6.1, 0.03); g.pop(); g.mat(MAT.FLAT, 0x86847c); }
  // ---- glass front and what is behind it
  for (let i = 0; i < 8; i++) { const a = GL + i * 2.35, b = a + 2.35; if (i === 3 || i === 4) { g.mat(MAT.WINDOW, 0x7e959c); front(a + 0.1, 3.1, b - 0.1, 4.95, ZF - 0.1); if (i === 3) front(a + 0.1, F, b - 0.7, 3, ZF - 0.1); } else { g.mat(MAT.WINDOW, 0x7e959c); front(a + 0.06, F + 0.35, b - 0.06, i % 2 ? 1.5 : 1.9, ZF - 0.1); front(a + 0.06, 3.1, b - 0.06, 4.95, ZF - 0.1); windows.push([(a + b) / 2, 1.7, ZF, 0]); } }
  g.mat(MAT.PMETAL, COAL); for (let i = 0; i <= 8; i++) g.box(GL + i * 2.35, 2.7, ZF - 0.1, 0.14, 4.7, 0.22); span(g, GL, 2.98, ZF - 0.2, GR, 3.12, ZF); span(g, GL, F, ZF - 0.2, GL + 7.05, F + 0.35, ZF); span(g, GR - 7.05, F, ZF - 0.2, GR, F + 0.35, ZF);
  for (const x of [-8.2, -6.4, -4.6, 4.6, 6.4, 8.2]) { g.mat(MAT.RUBBER, 0x26282a).box(x, 0.6, 5.2, 0.85, 0.24, 1.9); g.mat(MAT.PMETAL, STEEL); for (const k of [-0.4, 0.4]) g.box(x + k, 1.2, 5.95, 0.07, 1.3, 0.07); g.mat(MAT.LIGHT, 0x8fd6e8).box(x, 1.85, 5.95, 0.7, 0.34, 0.08); }
  for (const x of [-10.8, 10.8]) { g.mat(MAT.METAL, 0x55595c); for (const k of [-0.9, 0.9]) g.box(x + k, 1.55, 2, 0.12, 2.4, 0.12); g.box(x, 2.7, 2, 1.95, 0.12, 0.12).cyl(x, 1.7, 2.2, 0.03, 0.03, 2.6, 'x', 5, false); g.mat(MAT.RUBBER, 0x1f2021); for (const k of [-1.15, 1.15]) g.cyl(x + k, 1.7, 2.2, 0.42, 0.42, 0.18, 'x', 9); }
  g.mat(MAT.LIGHT, 0xeef4ff); for (let i = 0; i < 4; i++) g.box(-9 + i * 6, 6.2, 3, 3.6, 0.08, 0.2);
  // ---- name, awning, and a barbell you can see from the freeway
  text(g, 'TIGERSNAKES', 0, 8.2, ZF + 0.29, 0.37, WHITE, MAT.SIGN); g.mat(MAT.SIGN, hot); front(GL - 0.2, 5.02, GR + 0.2, 6.1, ZF + 0.27); text(g, 'FOOTY CLUB GYM', 0, 5.9, ZF + 0.29, 0.15, WHITE, MAT.SIGN);
  // guernsey hoops on the blank panels either side of the glass, and the call down both flanks
  for (const k of [-1, 1]) for (const [y, c] of [[0.35, COAL], [2.3, WHITE], [2.7, RED], [4.1, WHITE], [4.5, COAL]] as const) { const y1 = y === 0.35 ? 2.3 : y === 2.3 ? 2.7 : y === 2.7 ? 4.1 : y === 4.1 ? 4.5 : 7.6; g.mat(MAT.SIGN, c); front(Math.min(k * 9.7, k * X), y, Math.max(k * 9.7, k * X), y1, ZF + 0.03); } for (const k of [-1, 1]) text(g, k < 0 ? 'GO' : 'SNAKES', k * 12.65, 6.7, ZF + 0.05, k < 0 ? 0.3 : 0.2, WHITE, MAT.SIGN);
  for (const k of [-1, 1]) { g.push(k * X, 0, -0.6, 0, k * PI / 2); text(g, 'UP THE SNAKES', 0, 7.3, 0.04, 0.2, COAL, MAT.SIGN); g.pop(); }
  g.mat(MAT.PMETAL, hot); span(g, -2.7, 3.3, ZF, 2.7, 3.5, 8.8); g.mat(MAT.METAL, COAL); for (const x of [-2.5, 2.5]) rod(g, [x, 3.5, 8.7], [x, 5, ZF + 0.2], 0.04, 4);
  g.mat(MAT.METAL, COAL); for (const x of [-3, 3]) { rod(g, [x, H, 3.6], [x, 9.7, 4.6], 0.12, 5); rod(g, [x, H, 5.6], [x, 9.7, 4.6], 0.12, 5); } g.mat(MAT.METAL, 0xd0d5d6).cyl(0, 9.9, 4.6, 0.17, 0.17, 13.4, 'x', 8); for (const k of [-1, 1]) { g.mat(MAT.PMETAL, hot).cyl(k * 4.5, 9.9, 4.6, 1.75, 1.75, 0.42, 'x', 18); g.mat(MAT.PMETAL, COAL).cyl(k * 5.05, 9.9, 4.6, 1.4, 1.4, 0.42, 'x', 16); g.mat(MAT.PMETAL, WHITE).cyl(k * 5.5, 9.9, 4.6, 0.95, 0.95, 0.3, 'x', 14); g.mat(MAT.METAL, STEEL).cyl(k * 5.8, 9.9, 4.6, 0.32, 0.32, 0.3, 'x', 8); }
  // ---- side and back: high slot windows, a roller door, bins of old weights
  for (const k of [-1, 1]) for (const z of [-5.6, -0.6, 4.2]) { g.push(k * X, 0, z, 0, k * PI / 2).mat(MAT.WINDOW, 0x5f747c); front(-1.5, 3.4, 1.5, 4.6, 0.04); g.mat(MAT.PMETAL, COAL).box(0, 3.33, 0.06, 3.2, 0.14, 0.16).box(0, 4.67, 0.06, 3.2, 0.14, 0.3); front(-0.04, 3.4, 0.04, 4.6, 0.07); g.pop(); windows.push([k * X, 3.6, z, k * PI / 2]); }
  g.push(0, 0, ZB, 0, PI); for (const x of [-12.5, -6.2, 0, 6.2]) { g.mat(MAT.WINDOW, 0x5f747c); front(x - 1.5, 3.4, x + 1.5, 4.6, 0.04); g.mat(MAT.PMETAL, COAL).box(x, 3.33, 0.06, 3.2, 0.14, 0.16).box(x, 4.67, 0.06, 3.2, 0.14, 0.3); windows.push([-x, 3.6, ZB, PI]); }
  g.mat(MAT.CORRUGATED, 0x7e8587); front(10.4, F, 14, 4, 0.05); g.mat(MAT.FLAT, 0xe0b43c); for (const x of [10.2, 14.2]) g.cyl(x, 0.6, 0.25, 0.1, 0.1, 1.2, 'y', 6); g.mat(MAT.PMETAL, COAL); front(7.9, F, 9, 2.6, 0.05); text(g, 'TIGERSNAKES GYM', -2, 6.9, 0.04, 0.26, COAL); g.pop();
  // ---- roof: tin behind the parapet, three units, a duct run and a skylight or two
  g.mat(MAT.CORRUGATED, 0xb4bab9); sheet(g, [-X + 0.3, H, ZF - 0.3], [X - 0.3, H, ZF - 0.3], [X - 0.3, H + 0.5, ZB + 0.3], [-X + 0.3, H + 0.5, ZB + 0.3]);
  g.mat(MAT.PMETAL, 0x6d7375); span(g, -X - 0.08, TOP - 0.05, ZB - 0.08, X + 0.08, TOP + 0.1, ZB + 0.38); for (const k of [-1, 1]) span(g, k * (X + 0.08), TOP - 0.05, ZB + 0.38, k * (X - 0.38), TOP + 0.1, ZF);
  for (const x of [-10.5, -4.5, 9.5]) { g.mat(MAT.PMETAL, 0xd3d7d5).box(x, 7.75, -4, 3.6, 1.7, 2.4); g.mat(MAT.FLAT, COAL); for (const o of [-0.85, 0.85]) g.cyl(x + o, 8.63, -4, 0.7, 0.7, 0.08, 'y', 12); g.push(x, 0, -2.8); for (let i = 0; i < 4; i++) front(-1.5, 7.2 + i * 0.32, 1.5, 7.34 + i * 0.32, 0.03); g.pop(); }
  g.mat(MAT.METAL, 0xb9bfbf); span(g, -10.5, 7.2, -6.6, 9.5, 7.8, -5.9); for (const x of [-10.5, -4.5, 9.5]) span(g, x - 0.35, 7.2, -5.9, x + 0.35, 7.8, -5.2); g.mat(MAT.GLASS, 0xb8d0d6); for (const x of [-12, 1.5, 12]) g.box(x, 7.05, 1, 2.2, 0.35, 3.2, { taper: [0.8, 0.85] }); for (const x of [2, 4]) g.mat(MAT.METAL, STEEL).cyl(x, 7.6, -4.4, 0.3, 0.3, 1.2, 'y', 8, false).cyl(x, 8.4, -4.4, 0.5, 0.1, 0.35, 'y', 8);
  // ---- forecourt: bike hoops, planters, a tractor tyre for flipping
  g.mat(MAT.METAL, STEEL); for (let i = 0; i < 4; i++) { const x = 5.4 + i * 0.8; rod(g, [x, 0.1, 8.1], [x, 1, 8.1], 0.03, 4); rod(g, [x, 1, 8.1], [x, 1, 8.7], 0.03, 4); rod(g, [x, 1, 8.7], [x, 0.1, 8.7], 0.03, 4); }
  for (const x of [-9, -4]) { g.mat(MAT.CONCRETE, 0x8f8c84).box(x, 0.45, 8.2, 2, 0.6, 0.8); g.mat(MAT.LEAF, 0x5f7f3c).box(x, 0.95, 8.2, 1.8, 0.5, 0.6); } g.mat(MAT.RUBBER, 0x232323).cyl(10.6, 0.5, 8.1, 0.8, 0.8, 0.5, 'y', 14).mat(MAT.FLAT, 0x55524b).cyl(10.6, 0.77, 8.1, 0.4, 0.4, 0.04, 'y', 10);
  // a big red footy on a plinth, tilted the way it comes off the boot; tackle bags in club colours against the wall
  g.mat(MAT.RENDER, 0xd8d4c8).box(13.6, 0.55, 8.1, 1.5, 1.1, 1.5); g.mat(MAT.METAL, STEEL).cyl(13.6, 1.35, 8.1, 0.09, 0.14, 0.6, 'y', 6); g.push(13.6, 2.35, 8.1, 0, 0, 0.55).mat(MAT.PMETAL, 0xb52d22).sphere(0, 0, 0, 1.25, 0.76, 0.76, 14, 10).mat(MAT.PMETAL, WHITE); for (let i = 0; i < 5; i++) g.box(-0.3 + i * 0.15, 0.75, 0, 0.05, 0.06, 0.34); g.box(0, 0.76, 0, 0.8, 0.05, 0.05).pop();
  for (let i = 0; i < 4; i++) { const x = -14.8 + i * 0.95; g.mat(MAT.PMETAL, i % 2 ? RED : COAL).cyl(x, 0.95, 7.95, 0.36, 0.36, 1.5, 'y', 10); g.mat(MAT.PMETAL, WHITE).cyl(x, 1.15, 7.95, 0.37, 0.37, 0.2, 'y', 10, false); }
  void s; return { geo: g, windows };
}
export const buildings: Record<string, (s: Size, r: Rand) => BuildingModel> = { gym };
