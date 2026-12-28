// Native plants underfoot: kangaroo paw, grass trees, wattle, bracken by the creek, and what gums drop round their own feet.
// Looks only. Nothing here gives cover, blocks anything or is known to the simulation: places come from the finished map and a fixed seed, and are worked out by the drawing code.
// Every kind is one draw call holding only what is near the camera. The shader stands each plant on the drawn ground, bends it in the same gusts as the grass,
// presses it flat where the crush map says a wheel or boot has been, chars it where the ground is burnt and removes it from shell holes.
import * as THREE from 'three';
import { CELL, N, Rng, SIZE, clamp, fbm, noise2 } from '../sim/core';
import { S, type MapData } from '../sim/maps';
import type { Ext } from '../sim/ext';
import type { World } from '../sim/world';
import type { Batch, ViewApi } from '../render/extview';
import { Geo, MAT, type Model } from '../render/kit';
import { G, HEAD, LIGHT, shaderMat } from '../render/shaders';
import { GUST_GLSL } from './s-terrain';

type V = [number, number, number];
type R = () => number;
const TAU = Math.PI * 2, GOLD = 2.39996, UP: V = [0, 1, 0];
/** surfaces of this shader: wood and blades, leaf spray (cut out), petals (gone when burnt) */
const STEM = MAT.BARK, LEAF = MAT.LEAF, PETAL = 32;
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norm = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dir = (az: number, el: number): V => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
const pick = <T,>(L: T[], r: R): T => L[Math.floor(r() * L.length) % L.length];

// ---------- pieces ----------
const flat = (g: Geo, a: V, b: V, c: V, n: V) => g.tri(a, b, c, n, n, n);
/** A strap leaf that leaves the ground at az/el and bows over. bend 0 is one straight triangle. */
function blade(g: Geo, base: V, az: number, el: number, len: number, w: number, bend: number) {
  const o = dir(az, 0), s: V = [o[2], 0, -o[0]], n = norm(add(o, UP, 1.6)), L = add(base, s, -w), Q = add(base, s, w); if (!bend) { flat(g, L, Q, add(base, dir(az, el), len), n); return; }
  const m = add(base, dir(az, el), len * 0.6), t = add(m, dir(az, el - bend), len * 0.45), a = add(m, s, -w * 0.8), b = add(m, s, w * 0.8); flat(g, L, Q, b, n); flat(g, L, b, a, n); flat(g, a, b, t, n);
}
/** A thin stem as one long triangle, broad enough to be seen. */
const stem = (g: Geo, a: V, b: V, w: number, az: number) => { const s: V = [Math.cos(az), 0, -Math.sin(az)]; flat(g, add(a, s, -w), add(a, s, w), b, norm([Math.sin(az), 0.8, Math.cos(az)])); };
/** Three-sided spike or cone standing on p, along d. k: width at the top as a share of the bottom. */
function prism(g: Geo, p: V, d: V, len: number, r: number, k = 0.6, sides = 3) {
  const x = norm(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : UP, d)), z = cross(d, x), t = add(p, d, len), at = (i: number, c: V, q: number): [V, V] => { const a = i / sides * TAU, n = norm(add([x[0] * Math.cos(a), x[1] * Math.cos(a), x[2] * Math.cos(a)], z, Math.sin(a))); return [add(c, n, q), n]; };
  for (let i = 0; i < sides; i++) { const [a, na] = at(i, p, r), [b, nb] = at(i + 1, p, r), [c, nc] = at(i + 1, t, r * k), [e, ne] = at(i, t, r * k); g.tri(a, c, b, na, nc, nb); if (k > 0) { g.tri(a, e, c, na, ne, nc); g.tri(e, add(t, d, r * k * 0.8), c, ne, d, nc); } }
}
/** A spray of leaves from the shared leaf picture. */
function spray(g: Geo, p: V, d: V, az: number, w: number, len: number) {
  const s: V = [Math.cos(az), 0, -Math.sin(az)], a = add(p, s, -w / 2), b = add(p, s, w / 2), c = add(b, d, len), e = add(a, d, len), n = (q: V): V => norm([q[0], Math.max(0.1, q[1]) + 0.35, q[2]]);
  g.tri(a, b, c, n(a), n(b), n(c), [0, 1], [1, 1], [1, 0]).tri(a, c, e, n(a), n(c), n(e), [0, 1], [1, 0], [0, 0]);
}
/** A loose bush: a few bare stems with sprays off them. Kept open so it never reads as something to hide behind. */
function bush(g: Geo, r: R, n: number, h: number, wide: number, size: number, hues: number[], wood: number): V[] {
  const tops: V[] = []; g.mat(STEM, wood); for (let i = 0; i < 4; i++) { const az = i * GOLD + r() * 0.5, t: V = [Math.sin(az) * wide * 0.6, h * (0.72 + r() * 0.2), Math.cos(az) * wide * 0.6]; stem(g, [Math.sin(az) * 0.03, -0.05, Math.cos(az) * 0.03], t, 0.016, az); }
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, az = i * GOLD + r() * 0.6, y = h * (0.18 + 0.66 * t) , k = wide * (0.95 - 0.55 * t) * (0.6 + r() * 0.5), p: V = [Math.sin(az) * k * 0.55, y, Math.cos(az) * k * 0.55], d = dir(az + (r() - 0.5), 0.25 + t * 0.8), s = size * (0.8 + r() * 0.4); g.mat(LEAF, pick(hues, r)); spray(g, p, d, az + (r() - 0.5) * 1.4, s, s); tops.push(add(p, d, s * 0.8)); }
  return tops;
}
/** A daisy, seen from above: petals round an eye. */
const daisy = (g: Geo, p: V, s: number, petal: number, eye: number) => { g.mat(PETAL, petal); const q = (i: number, k: number): V => [p[0] + Math.sin(i * TAU / 6) * s * k, p[1], p[2] + Math.cos(i * TAU / 6) * s * k]; flat(g, q(0, 1), q(2, 1), q(4, 1), UP); flat(g, q(1, 1), q(3, 1), q(5, 1), UP); g.mat(PETAL, eye); const e = add(p, UP, 0.012); flat(g, add(e, [0, 0, 1], s * 0.35), add(e, [0.87, 0, -0.5], s * 0.35), add(e, [-0.87, 0, -0.5], s * 0.35), UP); };

// ---------- the plants ----------
/** Strappy fan with tall furry stalks, claws of flower at the top. */
function paw(r: R): Geo {
  const g = new Geo(); for (let i = 0; i < 11; i++) { g.mat(STEM, pick([0x6f8050, 0x7d8c58, 0x5f7148], r)); blade(g, [0, 0, 0], i * GOLD, 1 + r() * 0.35, 0.34 + r() * 0.16, 0.017, 0); }
  for (let i = 0; i < 3; i++) { const az = i * 2.1 + 0.4, t: V = [Math.sin(az) * 0.16, 0.66 + r() * 0.2, Math.cos(az) * 0.16]; g.mat(STEM, 0x8a3b30); stem(g, [0, 0, 0], t, 0.011, az); g.mat(PETAL, i === 1 ? 0xb8402c : 0xa52a26); for (let j = 0; j < 4; j++) { const a = az + (j - 1.5) * 0.6; stem(g, add(t, UP, -0.05 + j * 0.02), add(t, dir(a, 0.75), 0.11), 0.024, a); } }
  return g;
}
/** Xanthorrhoea: black stump, a mop of needles, a skirt of dead ones, and on some a flower spike. */
function grasstree(r: R): Geo {
  const g = new Geo(); g.mat(STEM, 0x2b2521); prism(g, [0, -0.1, 0], UP, 0.42, 0.13, 0.95, 5); for (let i = 0; i < 9; i++) { g.mat(STEM, 0x9a8258); blade(g, [Math.sin(i * GOLD) * 0.07, 0.31, Math.cos(i * GOLD) * 0.07], i * GOLD, -0.75 - r() * 0.3, 0.32, 0.016, 0); }
  for (let i = 0; i < 40; i++) { const t = i / 40; g.mat(STEM, pick([0x7f9068, 0x6d8059, 0x8d9b72], r)); blade(g, [0, 0.32, 0], i * GOLD, 1.35 - t * 1.35 + (r() - 0.5) * 0.15, 0.56 + r() * 0.14, 0.012, 0); }
  g.mat(PETAL, 0x6b5136); prism(g, [0, 0.4, 0], norm([0.05, 1, 0.03]), 0.45, 0.016, 0.9); g.mat(PETAL, 0xb59f74); prism(g, [0.022, 0.84, 0.014], norm([0.05, 1, 0.03]), 0.52, 0.03, 0.7, 4); return g;
}
function bottlebrush(r: R): Geo { const g = new Geo(), T = bush(g, r, 15, 0.95, 0.62, 0.4, [0x7d8a63, 0x6f7f5c, 0x8b9468], 0x6b5a4a); for (let i = 0; i < 7; i++) { const p = T[14 - i * 2 < 0 ? i : 14 - i * 2], d = dir(i * GOLD, 0.7); g.mat(PETAL, i % 3 ? 0xb02524 : 0xc63a32); prism(g, p, d, 0.17, 0.042, 0.8, 4); } return g; }
/** Golden wattle: puffs all over the outside. */
function wattle(r: R): Geo { const g = new Geo(), T = bush(g, r, 16, 1, 0.68, 0.42, [0x88966e, 0x7c8d68, 0x94a07a], 0x5f5246); T.forEach((p, i) => { for (let j = 0; j < 3; j++) { g.mat(PETAL, j ? 0xe0b02c : 0xeec64a); const q = add(p, [(r() - 0.5) * 0.24, -0.03 - r() * 0.13, (r() - 0.5) * 0.24]), a = i + j * 2.1, s = 0.05 + r() * 0.025; flat(g, add(q, dir(a, 0.3), s), add(q, dir(a + 2.1, 0.3), s), add(q, dir(a + 4.2, 0.5), s), norm(add(dir(a, 0), UP, 1.2))); } }); return g; }
/** Banksia: stiff rosettes with upright cones, new ones yellow, old ones grey-brown. */
function banksia(r: R): Geo {
  const g = new Geo(), T = bush(g, r, 13, 0.85, 0.6, 0.4, [0x6b7d56, 0x788860, 0x5f7350], 0x6e6255); for (let i = 0; i < 5; i++) { const p = T[12 - i * 2]; g.mat(PETAL, i < 3 ? 0xd0a63e : 0x7d6a55); prism(g, add(p, UP, -0.05), UP, 0.17, 0.045, 0.75, 5); for (let j = 0; j < 5; j++) { g.mat(STEM, 0x71835a); blade(g, add(p, UP, -0.05), j * TAU / 5 + i, 0.35, 0.18, 0.02, 0); } }
  return g;
}
/** Low silver saltbush, knee high: a third of the size of the scrub that hides soldiers. */
function saltbush(r: R): Geo { const g = new Geo(); for (let i = 0; i < 15; i++) { const az = i * GOLD, t = i / 15; g.mat(LEAF, pick([0xb4bab4, 0xa8b0a8, 0xc0c2b2], r)); spray(g, [Math.sin(az) * 0.34 * (1 - t * 0.6), 0.02 + t * 0.14, Math.cos(az) * 0.34 * (1 - t * 0.6)], dir(az, 0.35 + t * 0.8), az + (r() - 0.5), 0.34, 0.3); } return g; }
/** Tea-tree: wiry, fine-leaved, dotted white. */
function teatree(r: R): Geo { const g = new Geo(), T = bush(g, r, 14, 1, 0.52, 0.34, [0x6f7d60, 0x7b8668, 0x667558], 0x7d6d5d); T.forEach((p, i) => { for (let j = 0; j < 2; j++) { const q = add(p, [(r() - 0.5) * 0.2, (r() - 0.5) * 0.12, (r() - 0.5) * 0.2]), a = i * 1.7 + j, s = 0.028; g.mat(PETAL, i % 4 ? 0xf0ece2 : 0xe6c6cc); flat(g, add(q, dir(a, 0.2), s), add(q, dir(a + 2.1, 0.2), s), add(q, dir(a + 4.2, 0.2), s), norm(add(dir(a, 0), UP, 1.5))); } }); return g; }
function lomandra(r: R): Geo { const g = new Geo(); for (let i = 0; i < 17; i++) { g.mat(STEM, pick([0x7a8a4c, 0x889655, 0x6a7b44, 0xa39a62], r)); blade(g, [Math.sin(i * GOLD) * 0.04, 0, Math.cos(i * GOLD) * 0.04], i * GOLD, 1.35 - (i % 5) * 0.14, 0.5 + r() * 0.18, 0.012, 1.0 + r() * 0.5); } for (let i = 0; i < 3; i++) { g.mat(PETAL, 0xc4ad6a); prism(g, [Math.sin(i * 2) * 0.07, 0.26, Math.cos(i * 2) * 0.07], dir(i * 2, 1.25), 0.2, 0.018, 0.5); } return g; }
/** Dianella: arching straps, then blue berries on wiry stalks. */
function flaxlily(r: R): Geo { const g = new Geo(); for (let i = 0; i < 9; i++) { g.mat(STEM, pick([0x5d7a4c, 0x6b8757, 0x7c9160], r)); blade(g, [0, 0, 0], i * GOLD, 1.05 + r() * 0.25, 0.4 + r() * 0.12, 0.018, 0.9); } for (let i = 0; i < 3; i++) { const az = i * 2.1, t = add([0, 0, 0], dir(az, 1.2), 0.6 + r() * 0.1); g.mat(STEM, 0x77804e); stem(g, [0, 0, 0], t, 0.008, az); for (let j = 0; j < 4; j++) { const q = add(t, [(r() - 0.5) * 0.16, -0.02 - j * 0.035, (r() - 0.5) * 0.16]), a = j * 1.9; g.mat(PETAL, j % 2 ? 0x4650a8 : 0x6a74c4); flat(g, add(q, dir(a, 0.3), 0.022), add(q, dir(a + 2.1, 0.3), 0.022), add(q, dir(a + 4.2, 0.3), 0.022), UP); } } return g; }
/** Bracken: fronds held nearly flat, side leaves shorter to the tip, the oldest gone rust. */
function bracken(r: R): Geo {
  const g = new Geo(); for (let i = 0; i < 6; i++) {
    const az = i * GOLD, o = dir(az, 0), s: V = [o[2], 0, -o[0]], h = 0.34 + r() * 0.2, len = 0.55 + r() * 0.2, c = i === 5 ? 0x94693c : pick([0x6d8a45, 0x7d9650, 0x5f7d40], r), at = (t: number): V => [o[0] * len * t, h * Math.sin(Math.min(1, t * 1.7) * 1.57) - 0.16 * Math.max(0, t - 0.5), o[2] * len * t]; g.mat(STEM, 0x7a6a3e); stem(g, [0, 0, 0], at(0.45), 0.01, az + 1.57);
    for (let j = 0; j < 5; j++) { const t = 0.36 + j * 0.13, p = at(t), w = 0.27 * (1 - j * 0.17); g.mat(STEM, c); for (const q of [-1, 1]) { const e = add(add(p, s, q * w), o, 0.07); e[1] -= 0.04; flat(g, add(p, o, -0.05), q > 0 ? e : add(p, o, 0.06), q > 0 ? add(p, o, 0.06) : e, norm(add(s, UP, 3 * q).map(v => v * q) as V)); } }
  } return g;
}
/** Reeds at the waterline with a few cumbungi heads. */
function reeds(r: R): Geo { const g = new Geo(); for (let i = 0; i < 17; i++) { const az = i * GOLD, k = 0.05 + 0.2 * Math.sqrt(i / 17); g.mat(STEM, pick([0x7d8c4c, 0x93985a, 0x6b7c42, 0xb0a268], r)); blade(g, [Math.sin(az) * k, -0.1, Math.cos(az) * k], az, 1.42 - r() * 0.2, 0.85 + r() * 0.45, 0.016, 0); } for (let i = 0; i < 4; i++) { const az = i * 1.7 + 0.5, b: V = [Math.sin(az) * 0.12, -0.05, Math.cos(az) * 0.12], t = add(b, dir(az, 1.48), 1.08 + r() * 0.15); g.mat(STEM, 0x8c8a52); stem(g, b, t, 0.011, az); g.mat(PETAL, 0x5a3a24); prism(g, add(t, UP, -0.13), UP, 0.15, 0.022, 0.9); } return g; }
/** Everlastings: a patch of paper daisies. */
function daisies(r: R): Geo { const g = new Geo(); for (let i = 0; i < 9; i++) { const az = i * GOLD, k = 0.1 + 0.36 * Math.sqrt(i / 9), b: V = [Math.sin(az) * k, 0, Math.cos(az) * k], t: V = [b[0] * 1.1, 0.16 + r() * 0.12, b[2] * 1.1]; g.mat(STEM, 0x7f8c60); stem(g, b, t, 0.007, az); blade(g, b, az + 1, 0.5, 0.12, 0.014, 0); daisy(g, t, 0.05 + r() * 0.015, i % 3 ? 0xe6bd38 : 0xf0e8d4, 0xb87c24); } return g; }

// ---------- what gums drop ----------
/** Curled strips of last year's bark lying round the butt. */
function strips(r: R): Geo { const g = new Geo(); for (let i = 0; i < 9; i++) { const az = i * GOLD, k = 0.65 + r() * 0.75, c: V = [Math.sin(az) * k, 0.04, Math.cos(az) * k], a = az + 1.2 + r(), o = dir(a, 0), s: V = [o[2], 0, -o[0]], L = 0.3 + r() * 0.35, w = 0.03 + r() * 0.03, m = add(c, UP, 0.05 + r() * 0.05), e0 = add(c, o, -L), e1 = add(c, o, L); g.mat(STEM, pick([0x9a7a5c, 0xb29a7c, 0x7d6149, 0xa88468], r)); const A = add(m, s, -w), B = add(m, s, w); flat(g, add(e0, s, -w), add(e0, s, w), B, UP); flat(g, add(e0, s, -w), B, A, UP); flat(g, A, B, e1, UP); } return g; }
/** A dropped limb, forked, some leaf still on it. */
function branch(r: R): Geo { const g = new Geo(); g.mat(STEM, 0x958a7a); const d = norm([1, 0.04, 0.1]); prism(g, [-1.1, 0.06, 0], d, 1.4, 0.075, 0.7, 4); prism(g, [0.28, 0.11, 0.13], norm([1, 0.12, 0.35]), 0.9, 0.05, 0.3); prism(g, [0.1, 0.1, 0.1], norm([0.8, 0.28, -0.7]), 0.8, 0.045, 0.3); prism(g, [-0.5, 0.1, 0.05], norm([0.2, 0.35, 0.9]), 0.45, 0.03, 0.3); for (let i = 0; i < 4; i++) { g.mat(LEAF, i % 2 ? 0xa57f55 : 0x9a8a62); const p: V = i < 2 ? [1 + i * 0.12, 0.18, 0.42 - i * 0.1] : [0.6 + (i - 2) * 0.12, 0.26, -0.4 - (i - 2) * 0.08]; spray(g, p, dir(i * 1.3, 0.15), i * 1.3 + r(), 0.36, 0.34); } return g; }
/** Waist-high seedling gum: round blue juvenile leaves on a red stem. */
function sapling(r: R): Geo { const g = new Geo(); g.mat(STEM, 0x8a5a44); stem(g, [0, -0.05, 0], [0.05, 1.05, 0.02], 0.016, 0.3); stem(g, [0, -0.05, 0], [0.05, 1.05, 0.02], 0.016, 1.8); for (let i = 0; i < 8; i++) { const y = 0.28 + i * 0.1, az = i * GOLD; g.mat(LEAF, i > 5 ? 0xb99a7c : pick([0x9db0a4, 0x92a898, 0xa6b49e], r)); spray(g, [0.05 * y, y, 0], dir(az, 0.35 + i * 0.07), az, 0.32 - i * 0.012, 0.32 - i * 0.012); } return g; }
/** Ring of leaf litter, one unit across; the shader scatters the leaves. */
function litter(): Geo { const g = new Geo().mat(STEM, 0x8a6a48), n = 12, at = (i: number, k: number): V => [Math.sin(i / n * TAU) * k, 0, Math.cos(i / n * TAU) * k]; for (let i = 0; i < n; i++) { flat(g, [0, 0, 0], at(i, 0.5), at(i + 1, 0.5), UP); flat(g, at(i, 0.5), at(i, 1), at(i + 1, 1), UP); flat(g, at(i, 0.5), at(i + 1, 1), at(i + 1, 0.5), UP); } return g; }

/** flex: how freely it moves in wind, max: most drawn at once, s: smallest and largest size */
interface Kind { id: string; geo: (r: R) => Geo; flex: number; max: number; s: [number, number]; /** share in flower */ bloom: number; }
export const KINDS: Kind[] = [
  { id: 'paw', geo: paw, flex: 0.8, max: 70, s: [0.8, 1.15], bloom: 0.85 }, { id: 'grasstree', geo: grasstree, flex: 0.35, max: 50, s: [0.8, 1.05], bloom: 0.4 }, { id: 'bottlebrush', geo: bottlebrush, flex: 0.45, max: 55, s: [0.65, 0.9], bloom: 0.6 },
  { id: 'wattle', geo: wattle, flex: 0.5, max: 60, s: [0.65, 0.9], bloom: 0.75 }, { id: 'banksia', geo: banksia, flex: 0.3, max: 45, s: [0.65, 0.95], bloom: 0.8 }, { id: 'saltbush', geo: saltbush, flex: 0.3, max: 130, s: [0.75, 1.25], bloom: 1 },
  { id: 'teatree', geo: teatree, flex: 0.5, max: 60, s: [0.65, 0.98], bloom: 0.55 }, { id: 'lomandra', geo: lomandra, flex: 0.9, max: 150, s: [0.75, 1.2], bloom: 0.5 }, { id: 'flaxlily', geo: flaxlily, flex: 0.8, max: 90, s: [0.8, 1.15], bloom: 0.6 },
  { id: 'bracken', geo: bracken, flex: 0.7, max: 130, s: [0.8, 1.35], bloom: 1 }, { id: 'reeds', geo: reeds, flex: 1, max: 190, s: [0.7, 1], bloom: 0.6 }, { id: 'daisies', geo: daisies, flex: 0.7, max: 70, s: [0.8, 1.3], bloom: 1 },
  { id: 'strips', geo: strips, flex: 0, max: 150, s: [0.8, 1.3], bloom: 1 }, { id: 'branch', geo: branch, flex: 0, max: 60, s: [0.7, 1.15], bloom: 1 }, { id: 'sapling', geo: sapling, flex: 0.8, max: 90, s: [0.6, 1], bloom: 1 },
  { id: 'litter', geo: litter, flex: 0, max: 260, s: [1, 1], bloom: 1 },
];
export const budget = 170;
export const models: Record<string, (r: R) => Model> = Object.fromEntries(KINDS.map(k => [`x_natives_${k.id}`, (r: R): Model => ({ parts: [{ name: 'hull', geo: k.geo(r) }] })]));
const K = Object.fromEntries(KINDS.map((k, i) => [k.id, i])) as Record<string, number>;

// ---------- where they grow ----------
/** Everything of one kind, sorted by map square. D holds 20 numbers a plant: its matrix, then seed, flex, colour shift, in flower. */
interface Bed { D: Float32Array; O: Float32Array; at: Int32Array; n: number; }
const TILE = 32;
interface Plan { beds: Bed[]; T: number; total: number; }
const plans = new WeakMap<MapData, Plan>();
export function plan(m: MapData): Plan {
  let p = plans.get(m); if (p) return p; const r = new Rng(40417), T = Math.ceil(SIZE / TILE), L: number[][] = KINDS.map(() => []), cells = N * N, no = new Uint8Array(cells), wet = new Uint8Array(cells).fill(99), des = m.env.time === 'desert';
  // ground nothing may grow on: buildings and a step round them, clutter, the oval, both spawn areas and the places being fought over
  const shut = (x: number, z: number, hx: number, hz: number) => { for (let v = Math.max(0, Math.floor((z - hz) / CELL)); v <= Math.min(N - 1, (z + hz) / CELL); v++) for (let u = Math.max(0, Math.floor((x - hx) / CELL)); u <= Math.min(N - 1, (x + hx) / CELL); u++) no[v * N + u] = 1; };
  for (const b of m.buildings) { const [w, d] = b.rot % 2 ? [b.d, b.w] : [b.w, b.d]; shut(b.x, b.z, w / 2 + 2.5, d / 2 + 2.5); } for (const q of m.props) shut(q.x, q.z, 1, 1);
  const clear = (x: number, z: number) => { for (const b of m.bases) if (Math.hypot(x - b.x, z - b.z) < b.r) return false; const o = m.oval; if (o && ((x - o.x) / (o.rx + 8)) ** 2 + ((z - o.z) / (o.rz + 8)) ** 2 < 1) return false; for (const q of m.points) for (const c of q.circles) if (Math.hypot(x - c.x, z - c.z) < c.r + 3) return false; return true; };
  // steps to the nearest water, up to 7 cells
  let edge: number[] = []; for (let i = 0; i < cells; i++) if (m.surf[i] === S.WATER) { wet[i] = 0; edge.push(i); } for (let d = 1; d < 8; d++) { const nx: number[] = []; for (const i of edge) { const x = i % N, z = (i / N) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Z = z + b, j = Z * N + X; if (X >= 0 && Z >= 0 && X < N && Z < N && wet[j] > d) { wet[j] = d; nx.push(j); } } } edge = nx; }
  const surf = (x: number, z: number) => m.surf[clamp(Math.floor(z / CELL), 0, N - 1) * N + clamp(Math.floor(x / CELL), 0, N - 1)];
  /** The drawn edge of a road wanders up to 3 m, so look that far round. */
  const soft = (x: number, z: number, lawn: boolean, pool: boolean) => { for (const [a, b] of [[0, 0], [2.8, 0], [-2.8, 0], [0, 2.8], [0, -2.8]]) { const s = surf(x + a, z + b); if (s !== S.GRASS && s !== S.SAND && !(lawn && s === S.LAWN) && !(pool && (s === S.WATER || s === S.DIRT))) return false; } return true; };
  const put = (id: string, x: number, z: number, o: { lawn?: boolean; pool?: boolean; s?: number } = {}) => {
    const a = r.next() * TAU, q = r.next(), sd = r.next(), bl = r.next(), hu = r.next(), i = K[id], k = KINDS[i]; if (x < 3 || z < 3 || x > SIZE - 3 || z > SIZE - 3 || no[Math.floor(z / CELL) * N + Math.floor(x / CELL)] || !clear(x, z) || !soft(x, z, !!o.lawn, !!o.pool)) return;
    L[i].push(x, z, a, (o.s ?? 1) * (k.s[0] + (k.s[1] - k.s[0]) * q), sd, id === 'paw' && hu < 0.4 ? 0.85 : hu * 0.15, bl < k.bloom ? 1 : 0);
  };
  const mix = (list: [string, number][]) => { let q = r.next() * list.reduce((a, b) => a + b[1], 0); for (const [id, w] of list) if ((q -= w) <= 0) return id; return list[0][0]; };
  // open country and the creek, square by square
  for (let i = 0; i < cells; i++) {
    const s = m.surf[i], d = wet[i], x0 = (i % N) * CELL, z0 = ((i / N) | 0) * CELL, at = () => r.next() * CELL;
    if (s === S.WATER) { let rim = false; for (const j of [i - 1, i + 1, i - N, i + N]) if (j >= 0 && j < cells && wet[j]) rim = true; if (rim && r.next() < 0.9 * (noise2(x0 / 23, z0 / 23) > 0.36 ? 1 : 0.1)) put('reeds', x0 + at(), z0 + at(), { pool: true }); continue; }
    if (s !== S.GRASS && s !== S.SAND) continue;
    if (d < 8) { const k = (1 - d / 8) * smoothN(noise2(x0 / 31 + 7, z0 / 31)); for (let q = 0; q < 3; q++) if (r.next() < k * 0.62) { const id = d < 2 && r.next() < 0.5 ? 'reeds' : mix([['bracken', 5], ['lomandra', 3], ['teatree', 1.3], ['bottlebrush', 1.2], ['flaxlily', 1]]); put(id, x0 + at(), z0 + at(), { pool: id === 'reeds' }); } }
    const wood = m.treeD[i], clump = fbm(x0 * 0.011 + 3, z0 * 0.011 + 9, 2), c2 = noise2(x0 / 90 + 40, z0 / 90 + 11), k = des ? 0.02 : 0.012 + (clump > 0.58 ? 0.09 : 0) + Math.min(1, wood) * 0.16; if (r.next() > k) continue;
    put(des ? 'saltbush' : c2 < 0.36 ? mix([['saltbush', 5], ['daisies', 2], ['lomandra', 1], ['wattle', 0.7]]) : c2 < 0.6 ? mix([['wattle', 1.6], ['grasstree', 1.8], ['lomandra', 3], ['banksia', 1.2], ['daisies', 2]]) : mix([['paw', 2.4], ['banksia', 1.5], ['grasstree', 1.4], ['flaxlily', 2], ['bracken', wood > 0 ? 3 : 0], ['teatree', 1]]), x0 + at(), z0 + at());
  }
  // fence lines, where the mower and the stock do not reach; along gardens the plants people buy
  for (const f of m.fences) { const n = Math.hypot(f.x1 - f.x0, f.z1 - f.z0), ux = (f.x1 - f.x0) / (n || 1), uz = (f.z1 - f.z0) / (n || 1), yard = f.k !== 'wire'; for (let t = 1; t < n; t += yard ? 3.1 : 2.4) { if (r.next() > (yard ? 0.3 : 0.45)) continue; const u = t + r.next() * 2, o = (r.next() < 0.5 ? -1 : 1) * (0.55 + r.next() * 0.9); put(yard ? mix([['paw', 2], ['lomandra', 2], ['flaxlily', 2], ['bottlebrush', 1]]) : mix([['lomandra', 4], ['saltbush', 2.2], ['wattle', 1.1], ['daisies', 1.4], ['bracken', 0.6], ['flaxlily', 1]]), f.x0 + ux * u - uz * o, f.z0 + uz * u + ux * o, { lawn: yard }); } }
  // round the foot of each gum, by tree number
  if (!des) m.trees.forEach(t => { if (t.k > 2) return; const q = r.next(), near = (a: number, b: number): [number, number] => { const g = r.next() * TAU, k = (a + r.next() * b) * t.s; return [t.x + Math.sin(g) * k, t.z + Math.cos(g) * k]; }; if (q < 0.8) put('litter', t.x, t.z, { lawn: true, s: (t.k === 1 ? 3.7 : t.k === 0 ? 3 : 2) * t.s * (0.85 + q * 0.3) }); if (t.k !== 2 && r.next() < 0.45) put('strips', t.x, t.z, { lawn: true, s: t.s }); if (t.k !== 2 && r.next() < 0.2) put('branch', ...near(2, 3)); if (r.next() < 0.22) put('sapling', ...near(3, 5)); });
  // into squares of the map; inside a square the order is random, so drawing fewer thins evenly
  let total = 0; const beds = L.map((q, i): Bed => { const n = q.length / 7, key = new Int32Array(n), cnt = new Int32Array(T * T + 1), ord = Array.from({ length: n }, (_, j) => j); for (let j = n - 1; j > 0; j--) { const o = r.int(j + 1); [ord[j], ord[o]] = [ord[o], ord[j]]; } for (let j = 0; j < n; j++) { key[j] = Math.floor(q[j * 7 + 1] / TILE) * T + Math.floor(q[j * 7] / TILE); cnt[key[j] + 1]++; } for (let j = 0; j < T * T; j++) cnt[j + 1] += cnt[j]; const w = cnt.slice(), D = new Float32Array(n * 16), O = new Float32Array(n * 4);
    for (const j of ord) { const e = w[key[j]]++, [x, z, a, s, sd, hu, bl] = q.slice(j * 7, j * 7 + 7), c = Math.cos(a) * s, v = Math.sin(a) * s; D.set([c, 0, -v, 0, 0, s, 0, 0, v, 0, c, 0, x, 0, z, 1], e * 16); O.set([sd, KINDS[i].flex, hu, bl], e * 4); } total += n; return { D, O, at: cnt, n }; });
  p = { beds, T, total }; plans.set(m, p); return p;
}
const smoothN = (v: number) => clamp((v - 0.25) / 0.4, 0.15, 1);

// ---------- drawing ----------
/** drawn out to this far from what the camera looks at, and the share of plants kept */
const REACH: Record<string, [number, number]> = { low: [0, 0], medium: [80, 0.55], high: [115, 1], ultra: [140, 1] };
const VERT = (own: string) => `attribute vec3 color; attribute float mat; attribute vec4 iObj; varying vec3 vWp,vN,vC; varying vec2 vUv,vL; varying vec4 vK; varying float vH;
uniform vec3 uFocus,uCam; uniform float uTime,uReach; uniform vec2 uWind,uMap; uniform sampler2D uHeight,uSc,uCrush,uCloud; ${GUST_GLSL}
float H(vec2 p){ vec2 q=clamp(p/4.0,vec2(0.0),vec2(uMap.y)); return texture2D(uHeight,(q+0.5)/(uMap.y+1.0)).x; }
float crush(vec2 p){ return texelFetch(uCrush,ivec2(clamp(p,vec2(0.0),vec2(uMap.x-1.0))),0).r; }
void main(){ vec2 c=instanceMatrix[3].xz; vec4 d=texture2D(uSc,c/uMap.x); float edge=distance(c,uFocus.xz),k=(1.0-smoothstep(uReach*0.74,uReach,edge))*(1.0-smoothstep(150.0,215.0,distance(vec3(c.x,uFocus.y,c.y),uCam)))*(1.0-smoothstep(0.15,0.45,d.z));
 if(k<0.03||(mat>31.5&&iObj.w<0.5)){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
 float burn=smoothstep(0.1,0.4,d.y); if(mat>31.5&&burn>0.5){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
 vec3 q=mat3(instanceMatrix)*position*k; vN=normalize(mat3(instanceMatrix)*normal); ${own}
 vUv=uv; vL=position.xz; vC=color; vK=vec4(mat,iObj.x,iObj.z,burn); vH=position.y; }`;
/** Standing plants: burnt ones shrink to char, crushed ones lie down away from the wheel, the rest lean in the gusts of the grass shader. */
const STAND = `q*=mix(vec3(1.0),vec3(0.72,0.6,0.72),burn); float fl=max(crush(c),max(crush(c+vec2(0.7,0.4)),crush(c-vec2(0.7,0.4))))*step(0.001,iObj.y); float an=iObj.x*40.0; q.xz+=vec2(cos(an),sin(an))*q.y*fl*0.8; q.y*=1.0-0.86*fl;
 float up=max(q.y,0.0),gu=gu_gust(c),ph=c.x*0.21+c.y*0.17+iObj.x*6.0; vec2 sw=uWind*up*up*iObj.y*(0.25+1.7*gu+(0.25+0.6*gu)*sin(uTime*(1.7+iObj.x*0.6)+ph)+0.10*sin(uTime*5.1+ph*2.0+position.x*4.0)); sw*=min(1.0,0.5*up/max(length(sw),0.0001)); q.xz+=sw; q.y-=0.5*dot(sw,sw)/max(up,0.05);
 vec2 xz=c+q.xz; vWp=vec3(xz.x,H(xz)-0.02+q.y,xz.y); gl_Position=projectionMatrix*viewMatrix*vec4(vWp,1.0);`;
/** Litter lies on the ground, and is drawn a hand nearer the eye so small bumps do not cut it. */
const LIE = `vec2 xz=c+q.xz; vWp=vec3(xz.x,H(xz)+0.03,xz.y); vec4 v=viewMatrix*vec4(vWp,1.0); v.xyz*=1.0-min(0.3,0.3/max(length(v.xyz),0.01)); gl_Position=projectionMatrix*v;`;
/* Built on first use: shaders.ts and the parts load each other, so its text is not there yet while this file loads. */
const FHEAD = () => `varying vec3 vWp,vN,vC; varying vec2 vUv,vL; varying vec4 vK; varying float vH; ${HEAD} ${LIGHT} uniform sampler2D uLeaf;`;
const FRAG = () => `${FHEAD()}
void main(){ vec3 al=vC; bool leaf=vK.x>30.5&&vK.x<31.5; float petal=step(31.5,vK.x); if(leaf){ vec4 t=texture2D(uLeaf,vUv); if(t.a<0.42||vK.w>0.5) discard; al*=t.rgb*1.7; } if(uPass>0.5){ gl_FragColor=vec4(1.0); return; }
 al*=0.84+0.32*vK.y; al=mix(al,vec3(0.56,0.36,0.05),vK.z*petal); al=mix(al,al*mix(vec3(0.92,1.02,0.92),vec3(1.12,1.02,0.80),uDry),1.0-petal); al=mix(al,vec3(0.030,0.026,0.024),vK.w*0.92); al*=0.55+0.45*clamp(vH*3.0,0.0,1.0);
 vec3 n=normalize(vN); vec3 col=g_shade(al,n,vWp,0.85,0.0,vec3(0.0),0.9); float seen=g_vis(vWp).x; if(seen>0.01&&vK.w<0.5){ vec3 v=normalize(uCam-vWp); float back=pow(max(dot(-v,uSun),0.0),3.0); col+=al*uSunCol*(0.06+back*0.25)*(g_sh<0.0?g_shadow(vWp,n):g_sh)*seen; } gl_FragColor=vec4(col,1.0); }`;
/** Single fallen leaves close up; further off, where a leaf is smaller than a pixel, their average. */
const LITTER = () => `${FHEAD()}
vec3 h3(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
void main(){ if(uPass>0.5) discard; vec2 p=vWp.xz*6.5; float fw=max(fwidth(p.x),fwidth(p.y)),r=length(vL); vec2 id=floor(p),f=fract(p)-0.5; vec3 h=h3(id); float an=h.x*6.2832; vec2 e=mat2(cos(an),sin(an),-sin(an),cos(an))*(f-(h.yz-0.5)*0.3); float leaf=1.0-smoothstep(0.75,1.0,length(e/vec2(0.42,0.12)));
 float ring=(1.0-smoothstep(0.35,1.0,r+(h.y-0.5)*0.25))*(0.55+0.45*smoothstep(0.0,0.3,r)); float far=smoothstep(0.25,0.7,fw),cover=mix(leaf*step(h.z,ring*0.95),ring*0.30,far); cover*=1.0-vK.w; if(cover<0.02) discard;
 vec3 al=mix(mix(vec3(0.30,0.19,0.10),vec3(0.42,0.32,0.20),h.y),vec3(0.26,0.10,0.055),step(0.8,h.x)); al=mix(al,vec3(0.32,0.22,0.13),far)*(0.85+0.3*vK.y); gl_FragColor=vec4(g_shade(al,normalize(vN),vWp,0.92,0.0,vec3(0.0),0.9),cover*0.85); }`;
const reach = { value: 115 }; let mats: [THREE.ShaderMaterial, THREE.ShaderMaterial] | null = null;
const materials = () => (mats ??= [shaderMat(VERT(STAND), FRAG(), { uReach: reach }, { side: THREE.DoubleSide }), shaderMat(VERT(LIE), LITTER(), { uReach: reach }, { side: THREE.DoubleSide, transparent: true, depthWrite: false })]);

interface Mem { p: Plan; b: Batch[]; x: number; z: number; q: string; }
function init(v: ViewApi, w: World) {
  const [std, lie] = materials(), r = new Rng(77), p = plan(w.map), b = KINDS.map(k => { const t = v.batch(k.geo(() => r.next()), k.max, true), m = t.mesh; m.material = k.id === 'litter' ? lie : std; m.layers.set(1); /* no shadow pass: they are too small to be missed there */ if (k.id === 'litter') m.renderOrder = 1; m.visible = false; v.root.add(m); return t; });
  v.mem.n = { p, b, x: 1e9, z: 0, q: '' } as Mem;
}
/** Copies the plants of the map squares round (x, z), nearest squares first. Returns triangles, for the checks. */
export function fill(p: Plan, b: Pick<Batch, 'mesh'>[], x: number, z: number, R: number, share: number): number {
  const T = p.T, c = Math.ceil(R / TILE) + 1, tx = Math.floor(x / TILE), tz = Math.floor(z / TILE), near: [number, number][] = []; for (let j = -c; j <= c; j++) for (let i = -c; i <= c; i++) { const u = tx + i, q = tz + j; if (u < 0 || q < 0 || u >= T || q >= T) continue; const dx = Math.max(0, Math.abs((u + 0.5) * TILE - x) - TILE / 2), dz = Math.max(0, Math.abs((q + 0.5) * TILE - z) - TILE / 2), d = Math.hypot(dx, dz); if (d < R) near.push([d, q * T + u]); } near.sort((a, e) => a[0] - e[0]); let tris = 0;
  p.beds.forEach((bed, i) => { const m = b[i].mesh, M = m.instanceMatrix, O = m.geometry.getAttribute('iObj') as THREE.InstancedBufferAttribute, max = KINDS[i].max; let n = 0; for (const [, t] of near) { const a = bed.at[t], k = Math.min(max - n, Math.ceil((bed.at[t + 1] - a) * share)); if (k <= 0) continue; (M.array as Float32Array).set(bed.D.subarray(a * 16, (a + k) * 16), n * 16); (O.array as Float32Array).set(bed.O.subarray(a * 4, (a + k) * 4), n * 4); n += k; }
    m.count = n; m.visible = n > 0; if (n) { M.clearUpdateRanges(); M.addUpdateRange(0, n * 16); M.needsUpdate = true; O.clearUpdateRanges(); O.addUpdateRange(0, n * 4); O.needsUpdate = true; } tris += n * m.geometry.getAttribute('position').count / 3; });
  return tris;
}
const MOVE = 9;
function frame(v: ViewApi) {
  const m = v.mem.n as Mem, [R, share] = REACH[v.quality] ?? REACH.high, c = v.cam.position, f = G.uFocus.value, on = Math.hypot(f.x - c.x, f.z - c.z) < 400, x = on ? f.x : c.x, z = on ? f.z : c.z;
  // too high to see them, or the low setting: nothing is drawn at all
  if (!R || c.y - v.ground(x, z) > 215) { if (m.q !== 'off') { for (const b of m.b) b.mesh.visible = false; m.q = 'off'; } return; }
  if (m.q === v.quality && Math.hypot(x - m.x, z - m.z) < MOVE) return; m.q = v.quality; m.x = x; m.z = z; reach.value = R; fill(m.p, m.b, x, z, R + MOVE, share);
}

export const ext: Ext = {
  id: 'natives', name: 'Native plants', blurb: 'Kangaroo paw, wattle, grass trees and bracken grow wild. They give no cover.',
  view: { init(v, w) { init(v, w); }, frame(v) { frame(v); } },
  probe: w => { const p = plan(w.map), o: Record<string, number> = { plants: p.total }; p.beds.forEach((b, i) => (o[KINDS[i].id] = b.n)); return o; },
};
