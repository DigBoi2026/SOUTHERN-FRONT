// The floor of a stand of gums that a squad can hold: fallen trunks dragged round as a breastwork, scrapes behind them, rocks, bracken and shed bark.
// The trees themselves are ordinary trees of the map (bigeast.ts), so they sway, burn and fall like any other.
import { Geo, MAT, type BuildingModel, type Rand } from '../render/kit';
import type { Emitter } from '../render/fxtypes';
type V = [number, number, number];
const BARKS = [0x8d8272, 0x6d6051, 0x9a8f7e, 0x5c5145], FERN = [0x66723a, 0x77803f, 0x857f45, 0x5d6a38], TAU = Math.PI * 2, UP: V = [0, 1, 0];
/** A fallen trunk: bent, tapering, with a pale broken end and the stub of a limb. */
function trunk(g: Geo, x: number, z: number, a: number, L: number, r: number, rnd: Rand) {
  const n = 4, c = BARKS[Math.floor(rnd() * 4) % 4], bend = (rnd() - 0.5) * 0.5; g.push(x, 0, z, 0, a, 0); g.mat(MAT.TIMBER, c);
  for (let i = 0; i < n; i++) { const t0 = i / n - 0.5, t1 = (i + 1) / n - 0.5, x0 = bend * (1 - 4 * t0 * t0), x1 = bend * (1 - 4 * t1 * t1), r0 = r * (1 - 0.35 * (i / n)), r1 = r * (1 - 0.35 * ((i + 1) / n)); g.push((x0 + x1) / 2, r0 * 0.82, (t0 + t1) / 2 * L, 0, Math.atan2(x1 - x0, L / n), 0); g.cyl(0, 0, 0, r0, r1, L / n * 1.03, 'z', 7, false).pop(); }
  g.mat(MAT.TIMBER, 0xb59a72).cyl(0, r * 0.82, -L / 2, r * 0.97, r * 0.9, 0.05, 'z', 7); g.mat(MAT.TIMBER, c).push(bend * 0.8, r * 1.3, L * 0.12, -0.7, 1.1, 0).cyl(0, 0, 0.35, r * 0.34, r * 0.14, 0.9, 'z', 5).pop(); g.pop();
}
/** A clump of bracken: a rosette of arching fronds, both faces. */
function fern(g: Geo, x: number, z: number, s: number, rnd: Rand) {
  g.mat(MAT.TIMBER, FERN[Math.floor(rnd() * 4) % 4]); const n = 6 + Math.floor(rnd() * 3), q = rnd() * TAU;
  for (let i = 0; i < n; i++) { const a = q + (i / n) * TAU, l = s * (0.7 + rnd() * 0.5), w = l * 0.16, c = Math.cos(a), d = Math.sin(a), p = (r: number, y: number, o: number): V => [x + c * r - d * o, y, z + d * r + c * o], A = p(0.04, 0, 0), B = p(l * 0.5, l * 0.62, w), C = p(l * 0.5, l * 0.62, -w), D = p(l, l * 0.42, 0); g.tri(A, B, C, UP, UP, UP).tri(B, D, C, UP, UP, UP).tri(A, C, B, UP, UP, UP).tri(B, C, D, UP, UP, UP); }
}
export const buildings = {
  copse: (s: { w: number; d: number; h: number }, r: Rand): BuildingModel => {
    const g = new Geo(), W = s.w / 2, D = s.d / 2, N = 14, windows: [number, number, number, number][] = [];
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU + (r() - 0.5) * 0.2, x = Math.cos(a) * W * 0.86, z = Math.sin(a) * D * 0.86; trunk(g, x, z, Math.atan2(-Math.sin(a) * W, Math.cos(a) * D) + (r() - 0.5) * 0.3, 4 + r() * 1.8, 0.27 + r() * 0.14, r); }
    for (let i = 0; i < 2; i++) trunk(g, (r() - 0.5) * W, (r() - 0.5) * D, r() * 3, 3 + r() * 2, 0.2 + r() * 0.1, r);
    for (let i = 0; i < N; i++) { const a = (i / N) * TAU, x = Math.cos(a) * W * 0.72, z = Math.sin(a) * D * 0.72, f = Math.atan2(x, z); windows.push([x, 0, z, f]); g.push(x, 0.015, z, 0, f, 0).mat(MAT.TIMBER, 0x5b4632).box(0, 0, 0, 1.1, 0.05, 1.5, { bevel: 0.02 }).box(0, 0.08, 0.72, 1.3, 0.2, 0.36, { taper: [0.8, 0.35] }).pop(); }
    for (let i = 0; i < 46; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 1.02; fern(g, Math.cos(a) * W * q, Math.sin(a) * D * q, 0.5 + r() * 0.55, r); }
    for (let i = 0; i < 9; i++) { const a = r() * TAU, q = 0.4 + r() * 0.6, k = 0.2 + r() * 0.4; g.mat(MAT.RENDER, 0x7b7568).push(Math.cos(a) * W * q, k * 0.2, Math.sin(a) * D * q, 0, r() * 6, r() * 0.4).box(0, 0, 0, k * 1.6, k, k * 1.2, { bevel: k * 0.28, taper: [0.7, 0.75] }).pop(); }
    for (let i = 0; i < 30; i++) { const a = r() * TAU, q = Math.sqrt(r()); g.mat(MAT.TIMBER, i % 3 ? 0x9a7a55 : 0xb8a487).push(Math.cos(a) * W * q, 0.04, Math.sin(a) * D * q, 0, r() * 6, (r() - 0.5) * 0.3).box(0, 0, 0, 0.07 + r() * 0.08, 0.02, 0.6 + r() * 1.1).pop(); }
    return { geo: g, windows };
  },
};
/** Rounds going through timber: bark, splinters and leaves, no brick dust. */
export const fx: Record<string, Emitter[]> = { x_copse_hit: [
  { sprite: 'dust', n: 4, life: [1.2, 2.8], size: [0.6, 2.4], speed: [1.5, 5], dir: 'sphere', spread: 1, drag: 2.4, wind: 0.6, grav: 0.2, color: [[0, 0x8a7a55, 0], [0.08, 0x8a7a55, 0.45], [1, 0x9a8c68, 0]] },
  { sprite: 'debris', n: 9, life: [1.2, 2.6], size: [0.12, 0.12], speed: [3, 10], dir: 'sphere', spread: 1, grav: 9.8, spin: 9, bounce: 0.2, color: [[0, 0x8a6c48, 1], [0.8, 0x6e5438, 1], [1, 0x6e5438, 0]] },
  { sprite: 'debris', n: 10, life: [2.5, 5], size: [0.1, 0.1], speed: [1, 4], dir: 'sphere', spread: 1, drag: 2.5, wind: 0.8, grav: 1.2, spin: 5, height: 2.5, radius: 2, color: [[0, 0x5d6b35, 1], [0.8, 0x59602f, 1], [1, 0x59602f, 0]] },
] };
