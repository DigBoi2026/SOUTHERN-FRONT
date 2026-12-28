// What the big supports of round 14 look and sound like. The rules live in sim/strikes.ts; nothing here changes a fight.
import { SIZE, clamp, dist, lerp } from '../sim/core';
import { FLIGHT, HEAVE, MIST, PASS, inbound } from '../sim/strikes';
import { SUPPORT } from '../sim/units';
import type { Ext } from '../sim/ext';
import type { Strike, World } from '../sim/world';
import type { ViewApi } from '../render/extview';
import type { Emitter } from '../render/fxtypes';
import { Geo, MAT, type Model } from '../render/kit';
import { SFX_KIT } from './a-sfx';

// ---- models
/** A tired high-wing trainer, nose +Z. The back seats are out and the whole cabin is packed with taped blocks and yellow cord. */
function cessna(): Model {
  const g = new Geo(), W = 0xe9e4d6, R = 0x9c2f22;
  g.mat(MAT.FLAT, W).profile([[2.1, 0.72], [2.5, 0.95], [2.42, 1.42], [1.25, 1.56], [0.62, 2.12], [-1.0, 2.12], [-2.2, 1.6], [-5.0, 1.42], [-5.0, 1.12], [-1.5, 0.62], [1.2, 0.56]], 0, 1.08, { inset: (z, y) => (y > 1.6 ? 0.1 : 0) + (z < -1.6 ? Math.min(0.42, (-1.6 - z) * 0.13) : 0) });
  g.mat(MAT.FLAT, R).box(0, 1.2, 0.2, 1.11, 0.13, 4.2).box(0, 1.24, -3.4, 0.5, 0.1, 2.6);
  g.push(0, 1.86, 0.98, -0.72).mat(MAT.GLASS, 0x26333a).box(0, 0, 0, 0.92, 0.62, 0.03).pop(); g.mirror(() => g.mat(MAT.GLASS, 0x26333a).box(0.5, 1.8, 0.1, 0.03, 0.4, 1.1).box(0.46, 1.78, -0.9, 0.03, 0.34, 0.6));
  g.mat(MAT.FLAT, W).box(0, 2.2, 0.05, 11, 0.15, 1.5, { bevel: 0.05 }).mat(MAT.FLAT, R).mirror(() => g.box(5.1, 2.2, 0.05, 0.9, 0.17, 1.52)).mat(MAT.LIGHT, 0xff3020).box(-5.6, 2.2, 0.4, 0.1, 0.08, 0.14).mat(MAT.LIGHT, 0x40ff60).box(5.6, 2.2, 0.4, 0.1, 0.08, 0.14);
  g.mat(MAT.METAL, 0xb8b6ae).mirror(() => { g.push(1.55, 1.42, 0.25, 0, 0, -0.93).box(0, 0, 0, 0.07, 2.2, 0.16).pop(); });
  g.mat(MAT.FLAT, W).box(0, 1.42, -4.7, 3.5, 0.08, 0.95, { bevel: 0.03 }).profile([[-3.9, 1.42], [-5.05, 1.42], [-5.35, 2.95], [-4.75, 2.95]], 0, 0.1).mat(MAT.FLAT, R).box(0, 2.72, -5.05, 0.12, 0.34, 0.62);
  g.mat(MAT.METAL, 0x9a988f).mirror(() => { g.push(0.72, 0.52, 0, 0, 0, 0.75).box(0, 0, 0, 0.07, 0.95, 0.14).pop(); g.wheel(1.08, 0.2, 0, 0.21, 0.15); }).box(0, 0.42, 2.0, 0.08, 0.6, 0.1).wheel(0, 0.17, 2.05, 0.17, 0.12);
  // the load: blocks strapped under the wings and showing in the open door
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { g.mat(MAT.FABRIC, 0x7c7a52).box(s * (1.5 + i * 0.44), 1.98, 0.1, 0.36, 0.24, 0.9, { bevel: 0.03 }).mat(MAT.FLAT, 0x2c2c2a).box(s * (1.5 + i * 0.44), 1.98, 0.1, 0.38, 0.26, 0.08); }
  for (let i = 0; i < 6; i++) g.mat(MAT.FABRIC, 0x86835a).box(-0.56, 0.86 + (i % 2) * 0.3, -0.55 + ((i / 2) | 0) * 0.42, 0.14, 0.27, 0.38, { bevel: 0.03 }); g.mat(MAT.FLAT, 0xe8c51f); for (let i = 0; i < 5; i++) g.push(-0.65, 0.98 + (i % 2) * 0.2, -0.6 + i * 0.26, 0.5 * (i % 2 ? 1 : -1)).box(0, 0, 0, 0.03, 0.03, 0.44).pop();
  const p = new Geo().mat(MAT.FLAT, 0x2a2a28).box(0, 0, 0, 0.16, 2.0, 0.05).mat(MAT.METAL, 0xb03a2a).sphere(0, 0, 0.1, 0.17, 0.17, 0.26, 8, 5);
  return { parts: [{ name: 'hull', geo: g }, { name: 'prop', geo: p, pivot: [0, 1.2, 2.55] }] } as Model;
}
/** The Pact's answer: an angular slab of a cargo drone with four ducted fans, no cockpit, and warning stripes on the payload. */
function courier(): Model {
  const g = new Geo(), D = 0x4c5054; g.mat(MAT.FLAT, D).profile([[3.2, 0.9], [2.5, 1.5], [-2.6, 1.6], [-3.4, 1.2], [-2.8, 0.6], [2.4, 0.55]], 0, 1.7, { inset: (_z, y) => (y > 1.3 ? 0.34 : y < 0.7 ? 0.2 : 0) });
  g.mirror(() => { g.mat(MAT.FLAT, 0x5e6368).profile([[1.1, 1.05], [0.2, 1.2], [-2.0, 1.2], [-2.2, 1.05]], 2.3, 3.0); for (const z of [1.9, -2.2]) g.mat(MAT.FLAT, 0x34373a).cyl(2.5, 1.2, z, 0.95, 0.95, 0.42, 'y', 14).mat(MAT.LIGHT, 0x9a6cff).cyl(2.5, 0.97, z, 0.7, 0.7, 0.04, 'y', 12); });
  g.mat(MAT.FABRIC, 0x6c6a58).box(0, 0.18, -0.1, 1.5, 0.85, 3.4, { bevel: 0.08 }); for (const z of [-1.3, 0, 1.2]) g.mat(MAT.FLAT, 0xd49a1c).box(0, 0.18, z, 1.53, 0.88, 0.16); g.mat(MAT.LIGHT, 0xff3a20).box(0, 1.06, 3.16, 0.7, 0.07, 0.08);
  return { parts: [{ name: 'hull', geo: g }] };
}
/** Sea-skimmer: long square body, folded-out wings, a hot tail. The Pact dart is a bare needle. */
function skimmer(): Model { const g = new Geo(); g.mat(MAT.FLAT, 0x9aa0a2).box(0, 0, 0, 0.52, 0.52, 4.4, { bevel: 0.12 }).mat(MAT.FLAT, 0x3a3d40).push(0, 0, 2.55).box(0, 0, 0, 0.4, 0.4, 0.8, { bevel: 0.16 }).pop().mat(MAT.FLAT, 0x8a9092).box(0, 0.1, -0.1, 3.3, 0.06, 0.62).mirror(() => g.push(0.3, 0.3, -1.9, 0, 0, -0.78).box(0, 0.24, 0, 0.05, 0.7, 0.5).pop()).mat(MAT.LIGHT, 0xffb060).cyl(0, 0, -2.24, 0.17, 0.17, 0.06, 'z', 10); return { parts: [{ name: 'hull', geo: g }] }; }
function dart(): Model { const g = new Geo(); g.mat(MAT.FLAT, 0x3c4044).cyl(0, 0, 1.2, 0.3, 0.02, 3.2, 'z', 8).cyl(0, 0, -1.4, 0.34, 0.3, 2.0, 'z', 8).mirror(() => g.box(0.55, 0, -1.7, 0.7, 0.05, 1.1)).mat(MAT.LIGHT, 0xb48cff).cyl(0, 0, -2.44, 0.27, 0.27, 0.08, 'z', 10); return { parts: [{ name: 'hull', geo: g }] }; }
export const models: Record<string, (r: () => number) => Model> = { x_cessna: cessna, x_courier: courier, x_skimmer: skimmer, x_dart: dart };

// ---- effects
type Keys = [number, number, number][];
const FIRE: Keys = [[0, 0xfff3d0, 1], [0.18, 0xffc060, 1], [0.5, 0xf07018, 0.9], [0.8, 0x8a2a08, 0.5], [1, 0x2a1410, 0]], VIOLET: Keys = [[0, 0xf6ecff, 1], [0.2, 0xc8a0ff, 1], [0.55, 0x8a48f0, 0.85], [0.85, 0x4a1c90, 0.4], [1, 0x1c1030, 0]];
const smoke = (a: number, b: number, k: number): Keys => [[0, a, 0], [0.05, a, k], [0.4, b, k * 0.7], [0.75, b, k * 0.28], [1, b, 0]];
const ring = (r: number, t: number, a: number, c = 0xe8e0d0, h?: number): Emitter => ({ sprite: 'ring', n: 1, life: [t, t * 1.05], size: [r * 0.06, r], speed: [0, 0], dir: 'up', spread: 0, floor: h === undefined, height: h, color: [[0, c, a], [0.6, c, a * 0.5], [1, c, 0]] });
const flash = (r: number, t: number, h: number, c = 0xfff0d8, glow = 16): Emitter => ({ sprite: 'flash', n: 1, life: [t, t * 1.2], size: [r, r * 1.3], speed: [0, 0], dir: 'up', spread: 0, height: h, color: [[0, c, 1], [1, c, 0]], glow });
const wall = (n: number, r: [number, number], v: number, life: number, c: Keys): Emitter => ({ sprite: 'dust', n, life: [life * 0.5, life], size: r, speed: [v * 0.6, v], dir: 'disc', spread: 0.15, drag: 1.9, wind: 0.5, grav: -0.1, radius: 5, height: 1, floor: true, earth: 0.6, color: c });
/** The air itself burning: one low, wide sheet of fire that lights everywhere at once, then is sucked up into a stalk. */
const bloom = (F: Keys, s0: number, s1: number): Emitter[] => [
  flash(62, 0.2, 7), ring(105, 0.7, 0.55), ring(70, 0.42, 0.4),
  { sprite: 'fire', n: 92, life: [0.7, 1.6], size: [6, 14], speed: [14, 52], dir: 'disc', spread: 0.3, drag: 1.9, grav: -2.4, radius: 38, height: 3, color: F, glow: 6.5, soot: 0.7, boil: 5 },
  { sprite: 'fire', n: 40, life: [1.1, 2.9], size: [6, 16], speed: [16, 42], dir: 'up', spread: 0.3, drag: 1.4, grav: -9, radius: 18, height: 6, delay: [0.12, 0.6], color: F, glow: 5, soot: 1, boil: 4 },
  { sprite: 'puff', n: 42, life: [10, 24], size: [7, 22], speed: [8, 26], dir: 'up', spread: 0.3, drag: 0.8, wind: 0.7, grav: -2.2, radius: 18, height: 10, delay: [0.5, 2.4], boil: 1.6, color: smoke(s0, s1, 0.72) },
  wall(44, [4, 15], 62, 6.5, smoke(0x8a7860, 0xa8987c, 0.62)),
  { sprite: 'ember', n: 60, life: [1.6, 4.6], size: [0.3, 0.12], speed: [10, 46], dir: 'hemi', spread: 1, drag: 1.2, grav: 1.4, wind: 0.9, radius: 24, height: 4, color: [[0, 0xffd890, 1], [0.6, 0xff7a20, 0.9], [1, 0x601808, 0]], glow: 8 },
];
export const fx: Record<string, Emitter[]> = {
  // fuel-air: three soft pops, a cloud you can see through, then everything
  x_mist_pop: [{ sprite: 'puff', n: 16, life: [2.2, 3.2], size: [2.4, 10], speed: [14, 34], dir: 'disc', spread: 0.4, drag: 2.2, wind: 0.25, grav: 0.5, height: 1, color: [[0, 0xe6e4dc, 0.5], [0.3, 0xe0ded4, 0.36], [0.85, 0xdad8cc, 0.26], [1, 0xdad8cc, 0]] }, flash(5, 0.08, 0)],
  x_mist: [{ sprite: 'dust', n: 3, life: [1.1, 2.0], size: [6, 12], speed: [2, 9], dir: 'disc', spread: 0.5, drag: 1.2, wind: 0.4, radius: 26, height: 3.4, color: [[0, 0xe8e6de, 0], [0.25, 0xe4e2d8, 0.34], [0.8, 0xdedccf, 0.24], [1, 0xdedccf, 0]] }],
  x_mist_v: [{ sprite: 'dust', n: 3, life: [1.1, 2.0], size: [6, 12], speed: [2, 9], dir: 'disc', spread: 0.5, drag: 1.2, wind: 0.4, radius: 26, height: 3.4, color: [[0, 0xb9a0e8, 0], [0.25, 0xb497ea, 0.4], [0.8, 0xa284dc, 0.28], [1, 0xa284dc, 0]] }],
  x_fuel_blast: bloom(FIRE, 0x2a2521, 0x5a5048), x_fuel_blast_v: [flash(66, 0.24, 8, 0xe0c8ff, 18), { sprite: 'fire', n: 84, life: [0.5, 1.5], size: [6, 14], speed: [14, 52], dir: 'disc', spread: 0.3, drag: 1.9, grav: -2.4, radius: 38, height: 3.6, color: VIOLET, glow: 7.5, boil: 5 }, { sprite: 'fire', n: 20, life: [0.9, 2], size: [5, 13], speed: [14, 36], dir: 'up', spread: 0.25, drag: 1.4, grav: -9, radius: 13, height: 8, delay: [0.1, 0.5], color: VIOLET, glow: 6, boil: 4 }],
  // buried charge: a slap of dust going in, cracks jetting, then the plug of earth thrown out of the hole
  x_deep_in: [{ sprite: 'puff', n: 14, life: [1.2, 2.8], size: [0.9, 4], speed: [8, 30], dir: 'up', spread: 0.3, drag: 2, wind: 0.4, grav: 4, radius: 1, floor: true, earth: 0.85, color: smoke(0x6a5638, 0x9a8868, 0.8) }, ring(20, 0.35, 0.45), { sprite: 'spark', n: 18, life: [0.2, 0.6], size: [0.5, 0.2], speed: [20, 60], dir: 'hemi', spread: 1, drag: 1.4, grav: 9.8, color: [[0, 0xfff0c0, 1], [1, 0xc05010, 0]], glow: 9 }],
  x_deep_crack: [{ sprite: 'puff', n: 3, life: [0.9, 2.2], size: [0.6, 3], speed: [10, 26], dir: 'up', spread: 0.14, drag: 2.2, wind: 0.4, grav: 5, radius: 0.8, floor: true, earth: 0.9, color: smoke(0x5e4a30, 0x94805e, 0.8) }, { sprite: 'debris', n: 3, life: [0.9, 1.8], size: [0.35, 0.35], speed: [6, 17], dir: 'up', spread: 0.35, grav: 9.8, spin: 8, floor: true, earth: 1, color: [[0, 0x4a3a26, 1], [0.9, 0x4a3a26, 1], [1, 0x4a3a26, 0]] }],
  x_deep_blast: [
    ring(64, 0.6, 0.5), { sprite: 'puff', n: 58, life: [3.4, 8], size: [3.4, 12], speed: [18, 78], dir: 'up', spread: 0.13, drag: 1.15, wind: 0.35, grav: 7, radius: 9, height: 0.4, floor: true, earth: 0.9, color: smoke(0x4a3a26, 0x8a7656, 0.96) },
    { sprite: 'debris', n: 70, life: [3, 6], size: [1.1, 1.1], speed: [14, 44], dir: 'up', spread: 0.34, grav: 9.8, spin: 6, bounce: 0.2, radius: 10, floor: true, earth: 1, color: [[0, 0x4c3c28, 1], [0.94, 0x4c3c28, 1], [1, 0x4c3c28, 0]] },
    { sprite: 'fire', n: 10, life: [0.3, 0.8], size: [2, 6], speed: [16, 40], dir: 'up', spread: 0.12, drag: 2, radius: 3, height: 1, color: FIRE, glow: 4, soot: 1 },
    wall(46, [4.5, 15], 46, 11, smoke(0x86745a, 0xa8987a, 0.86)), { sprite: 'puff', n: 24, life: [14, 32], size: [6, 18], speed: [4, 20], dir: 'up', spread: 0.3, drag: 0.7, wind: 0.75, grav: -0.8, radius: 10, height: 4, delay: [0.4, 2.4], floor: true, earth: 0.6, boil: 1.1, color: smoke(0x5e4e38, 0x988868, 0.6) },
  ],
  // sea strike and flying bomb
  x_sea_trail: [{ sprite: 'puff', n: 1, life: [0.8, 1.7], size: [0.5, 2], speed: [1, 4], dir: 'fwd', spread: 0.3, drag: 1.5, wind: 0.4, color: smoke(0xd6d2c8, 0xc4c0b6, 0.42) }], x_dart_trail: [{ sprite: 'fire', n: 1, life: [0.16, 0.3], size: [0.8, 0.2], speed: [0, 2], dir: 'fwd', spread: 0.2, color: VIOLET, glow: 9 }],
  x_cessna_smoke: [{ sprite: 'puff', n: 1, life: [1.4, 2.6], size: [0.4, 1.7], speed: [0.5, 2], dir: 'fwd', spread: 0.5, drag: 1, wind: 0.8, color: smoke(0x55524c, 0x807c74, 0.34) }],
  x_c4: [flash(44, 0.16, 4), ring(85, 0.5, 0.6), { sprite: 'fire', n: 30, life: [0.4, 1.3], size: [3, 10], speed: [12, 48], dir: 'hemi', spread: 1, drag: 2.6, grav: -4, radius: 3, height: 2, color: FIRE, glow: 7, soot: 1 }, { sprite: 'debris', n: 26, life: [1.6, 3.6], size: [0.6, 0.6], speed: [16, 50], dir: 'up', spread: 0.6, grav: 9.8, spin: 11, color: [[0, 0xd8d2c4, 1], [0.92, 0xb8b2a4, 1], [1, 0xb8b2a4, 0]] }],
  x_air_kill: [flash(16, 0.12, 0), { sprite: 'fire', n: 16, life: [0.4, 1.1], size: [1.6, 5], speed: [6, 22], dir: 'sphere', spread: 1, drag: 2.2, color: FIRE, glow: 6, soot: 1 }, { sprite: 'debris', n: 12, life: [1.4, 2.6], size: [0.4, 0.4], speed: [8, 26], dir: 'sphere', spread: 1, grav: 9.8, spin: 9, color: [[0, 0x55544e, 1], [0.9, 0x55544e, 1], [1, 0x55544e, 0]] }, { sprite: 'puff', n: 10, life: [3, 7], size: [2, 7], speed: [2, 9], dir: 'sphere', spread: 1, drag: 1.4, wind: 0.8, color: smoke(0x2c2926, 0x5c5650, 0.7) }],
  // low pass: the vapour disc round the jet, and the ground jumping under it
  x_cone: [{ sprite: 'puff', n: 12, life: [0.1, 0.24], size: [2.6, 6.5], speed: [24, 44], dir: 'side', spread: 0.6, drag: 3, radius: 2.4, color: [[0, 0xffffff, 0.75], [0.5, 0xf4f4f0, 0.4], [1, 0xf4f4f0, 0]] }, { sprite: 'ring', n: 1, life: [0.42, 0.46], size: [3, 36], speed: [0, 0], dir: 'up', spread: 0, floor: true, color: [[0, 0xf2eee4, 0.7], [0.5, 0xeae4d6, 0.34], [1, 0xeae4d6, 0]] }],
  x_slam: [{ sprite: 'dust', n: 9, life: [1.6, 4], size: [2, 8], speed: [22, 48], dir: 'side', spread: 0.24, drag: 2, wind: 0.6, radius: 3, height: 0.6, floor: true, earth: 0.7, color: smoke(0xa08c6c, 0xb8a686, 0.66) }, { sprite: 'debris', n: 3, life: [0.8, 1.7], size: [0.22, 0.22], speed: [7, 20], dir: 'side', spread: 0.5, grav: 9.8, spin: 10, floor: true, earth: 0.8, color: [[0, 0x5a5038, 1], [0.9, 0x5a5038, 1], [1, 0x5a5038, 0]] }],
  // bushfire: gel splashing along the ground, then fronts of real flame
  x_napalm: [flash(17, 0.14, 2), { sprite: 'fire', n: 26, life: [0.8, 2.2], size: [2.4, 7], speed: [10, 30], dir: 'fwd', spread: 0.4, drag: 1.9, grav: -3.5, radius: 4, height: 1.2, color: FIRE, glow: 5.5, soot: 1, boil: 3 }, { sprite: 'ember', n: 16, life: [0.8, 2], size: [0.55, 0.3], speed: [14, 36], dir: 'fwd', spread: 0.6, drag: 0.6, grav: 9.8, color: [[0, 0xffe0a0, 1], [0.7, 0xff7a20, 1], [1, 0x601808, 0]], glow: 8 }, { sprite: 'puff', n: 14, life: [7, 16], size: [3.6, 13], speed: [3, 14], dir: 'up', spread: 0.3, drag: 0.8, wind: 0.8, grav: -2.6, radius: 4, height: 4, delay: [0.3, 1.8], boil: 1.2, color: smoke(0x1c1917, 0x47423c, 0.78) }],
  x_front: [{ sprite: 'flame', n: 3, life: [0.6, 1.3], size: [2, 3.4], speed: [0.3, 2], dir: 'up', spread: 0.4, drag: 0.8, wind: 0.6, grav: -0.8, radius: 2.4, height: 0, floor: true, color: [[0, 0xff9030, 0], [0.16, 0xff9030, 0.95], [0.6, 0xf06418, 0.85], [1, 0xc03808, 0]], glow: 4.6 }, { sprite: 'fire', n: 1.2, life: [0.5, 1.1], size: [1.7, 3.9], speed: [2, 8], dir: 'up', spread: 0.3, drag: 0.8, wind: 0.8, grav: -5, radius: 2, height: 0.4, floor: true, color: FIRE, glow: 4.4, soot: 0.8, boil: 3 }, { sprite: 'ember', n: 1, life: [1.4, 3.4], size: [0.22, 0.1], speed: [3, 10], dir: 'up', spread: 0.6, drag: 0.5, wind: 1, grav: -1.5, radius: 2, height: 1, color: [[0, 0xffd080, 1], [0.7, 0xff6a18, 0.9], [1, 0x601808, 0]], glow: 7 }],
  x_front_smoke: [{ sprite: 'puff', n: 1, life: [7, 13], size: [3, 13], speed: [3, 8], dir: 'up', spread: 0.3, drag: 0.6, wind: 0.95, grav: -2, radius: 2, height: 3, boil: 1, color: smoke(0x4a4038, 0x857a6c, 0.6) }],
  // the pulse: a cold star high up, and everything with a circuit in it spitting sparks
  x_pulse: [flash(120, 0.55, 0, 0xcfe4ff, 20), { sprite: 'ring', n: 1, life: [1.1, 1.15], size: [6, 170], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xbcd8ff, 0.8], [0.6, 0x9cb8ff, 0.4], [1, 0x9cb8ff, 0]] }, ring(235, 1.5, 0.75, 0xa8c4ff), { sprite: 'spark', n: 70, life: [0.4, 1.5], size: [0.9, 0.3], speed: [50, 150], dir: 'sphere', spread: 1, drag: 1, color: [[0, 0xffffff, 1], [0.5, 0x9cc0ff, 1], [1, 0x5a50d0, 0]], glow: 12 }],
  x_arc: [{ sprite: 'spark', n: 4, life: [0.08, 0.28], size: [0.26, 0.1], speed: [4, 14], dir: 'sphere', spread: 1, drag: 2, grav: 5, color: [[0, 0xf0f6ff, 1], [0.6, 0x8cb4ff, 1], [1, 0x5a60e0, 0]], glow: 11 }, { sprite: 'flash', n: 1, life: [0.05, 0.09], size: [1, 0.6], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xcfe0ff, 0.9], [1, 0x8cb0ff, 0]], glow: 7 }],
};
export const budget = 5200;

// ---- sounds, all made here
const { Take, boom, glide, ad, dec, flat, smooth, LP, HP, BP, SAW } = SFX_KIT;
type Rec = (sr: number, r: () => number) => Float32Array;
export const sounds: Record<string, Rec> = {
  /** Three soft pops and a long hiss: the quiet two seconds. */
  x_mist: (sr, r) => { const k = new Take(sr, r, 2.7); for (const t of [0, 0.07, 0.15]) k.noise(t, 0.3, LP, 0.9, glide(900, 160, 0.05), ad(0.003, 0.06, 1.4)); return k.noise(0.1, 2.5, BP, 0.8, t => 2600 + 1900 * t, t => 0.55 * smooth(0, 0.25, t) * (1 - smooth(2.1, 2.5, t))).noise(0.1, 2.5, HP, 0.7, flat(5200), t => 0.2 * smooth(0, 0.5, t)).osc(0.9, 1.7, t => 70 + 40 * t, t => 0.2 * t).space(0.16, 0.9, 2600).out(1.1, 0.05); },
  /** No crack to speak of. A huge soft slam, then the air rushing back in. */
  x_fuel_boom: (sr, r) => { const k = new Take(sr, r, 8), a = k.u(1.6, 2.4); k.blast(0.01, 0.034, 1.5).noise(0, 2.4, LP, 0.8, glide(2300, 90, 0.34), ad(0.03, 0.55, 4.6)).osc(0, 3.4, glide(62, 21, 0.5), ad(0.02, 0.9, 3)).osc(0, 1.8, glide(118, 44, 0.3), ad(0.015, 0.35, 1.2)).noise(0.2, 6.6, LP, 1, glide(520, 85, 1.1), t => 2.7 * Math.min(1, t / 0.2) * Math.exp(-t / 1.7) * (0.7 + 0.3 * Math.sin(t * a * 6.283))).crackle(0.1, 3, t => 520 * Math.exp(-t / 0.8), dec(0.8, 0.9)).noise(0.9, 2.6, BP, 1.6, t => 240 + 520 * smooth(0, 1.7, t), t => 1.5 * smooth(0, 1.4, t) * (1 - smooth(1.6, 2.5, t))); return k.echo([[0.42, 0.34, 420], [0.98, 0.24, 280], [1.9, 0.15, 190]]).space(0.4, 4.6, 1100, 1.6).out(3.4, 1.6, 16, 0.4); },
  /** A slap of dirt, no bang. */
  x_deep_in: (sr, r) => new Take(sr, r, 1.3).blast(0, 0.004, 1.1).noise(0, 0.5, LP, 0.9, glide(1500, 140, 0.05), ad(0.002, 0.09, 2.6)).osc(0, 0.6, glide(96, 42, 0.06), ad(0.003, 0.13, 1.5)).grit(0.05, 0.9, t => 160 * Math.exp(-t / 0.3), dec(0.35, 0.6), 400, 2600, 0.002, 0.008).space(0.14, 0.7, 1500).out(1.7, 0.2),
  /** The ground letting go: a groan that climbs with the dome, roots and rock tearing, then half a breath of nothing. */
  x_heave: (sr, r) => { const k = new Take(sr, r, 1.5), up = (t: number) => smooth(0, 0.95, t) * (1 - smooth(1.12, 1.26, t)); return k.osc(0, 1.4, t => 26 + 26 * t, t => 2.6 * up(t)).osc(0, 1.4, t => 41 + 46 * t * t, t => 0.8 * up(t), SAW).noise(0, 1.4, LP, 1.3, t => 120 + 420 * t, t => 3.2 * up(t)).grit(0.1, 1.2, t => 60 + 420 * up(t), t => 1.5 * up(t), 120, 1500, 0.004, 0.02).out(2.4, 0.08); },
  x_deep_boom: (sr, r) => boom(sr, r, { len: 7.4, T: 0.026, crack: 0.8, f0: 60, f1: 22, sub: 3, subK: 0.8, body: 1.7, bodyK: 0.3, bright: 1700, roil: 0.85, crackle: 0.2, dirt: 1.35, dirtAt: 0.8, stones: 48, echo: [[0.3, 0.3, 420], [0.8, 0.22, 260], [1.5, 0.14, 180]], tail: 0.4, rt: 4.4, drive: 3.8 }),
  /** Eleven seconds of a flat four at full throttle, nearer and nearer, with a miss in it. */
  x_cessna: (sr, r) => { const k = new Take(sr, r, 11), f = (t: number) => (74 + 2.2 * Math.sin(t * 1.1)) * (t > 8.3 ? 1 + (t - 8.3) * 0.13 : 1), g = (t: number) => (0.05 + 0.95 * smooth(0, 10.4, t) ** 2.2) * (1 - smooth(10.7, 10.95, t)) * (Math.sin(t * 5.3) * Math.sin(t * 2.1) > 0.86 ? 0.45 : 1); return k.osc(0, 11, f, t => 0.8 * g(t), SAW).osc(0, 11, t => f(t) * 2.01, t => 0.42 * g(t), SAW).osc(0, 11, t => f(t) * 0.5, t => 0.5 * g(t)).noise(0, 11, BP, 1.4, t => f(t) * 7, t => 0.9 * g(t)).noise(0, 11, LP, 1, flat(420), t => 0.9 * g(t)).osc(0, 11, t => f(t) * 5.02, t => 0.1 * g(t), SAW).space(0.12, 0.8, 1500).out(1.5, 0.05); },
  x_courier: (sr, r) => { const k = new Take(sr, r, 11), f = (t: number) => 210 + 9 * Math.sin(t * 0.9) + (t > 8.3 ? (t - 8.3) * 34 : 0), g = (t: number) => (0.05 + 0.95 * smooth(0, 10.4, t) ** 2.2) * (1 - smooth(10.7, 10.95, t)); for (const [m, a] of [[1, 0.5], [1.013, 0.45], [2.02, 0.2], [3.98, 0.1]]) k.osc(0, 11, t => f(t) * m, t => a * g(t), SAW); return k.noise(0, 11, BP, 0.9, t => f(t) * 6, t => 1.1 * g(t)).noise(0, 11, LP, 1, flat(300), t => 0.7 * g(t)).space(0.12, 0.8, 1800).out(1.4, 0.05); },
  /** Sonic boom: two cracks a tenth of a second apart, then the roar that was chasing them. */
  x_boomer: (sr, r) => { const k = new Take(sr, r, 5); for (const [t, g] of [[0, 1], [0.105, 0.9]]) k.blast(t, 0.011, 2.6 * g).noise(t, 0.4, LP, 0.8, glide(4200, 200, 0.05), ad(0.002, 0.07, 3 * g)).osc(t, 0.9, glide(92, 31, 0.1), ad(0.003, 0.22, 2 * g)); k.noise(0.14, 4.6, LP, 1, t => 1900 * Math.exp(-t / 1.1) + 130, t => 2.6 * smooth(0, 0.12, t) * Math.exp(-t / 1.05)).noise(0.14, 3, BP, 0.8, t => 2600 * Math.exp(-t / 0.9) + 300, t => 1.2 * smooth(0, 0.1, t) * Math.exp(-t / 0.7)).grit(0.12, 1.6, t => 260 * Math.exp(-t / 0.4), dec(0.45, 0.5), 1800, 6500, 0.002, 0.01); return k.echo([[0.5, 0.36, 520], [1.2, 0.24, 320], [2.1, 0.14, 210]]).space(0.32, 3.4, 1300, 1.4).out(3, 0.9, 18, 0.3); },
  /** Turbojet rush that ends in the hit. */
  x_skimmer: (sr, r) => { const k = new Take(sr, r, 2.3), g = (t: number) => smooth(0, 2.05, t) ** 2 * (1 - smooth(2.16, 2.26, t)); return k.noise(0, 2.3, BP, 1, t => 900 + 1300 * g(t), t => 2 * g(t)).noise(0, 2.3, LP, 1, t => 300 + 300 * g(t), t => 2 * g(t)).osc(0, 2.3, t => 1500 + 500 * t, t => 0.12 * g(t)).out(1.7, 0.03); },
  /** Not a bang: a long tearing whoosh as the gel lights, and then a big fire settling in. */
  x_napalm: (sr, r) => { const k = new Take(sr, r, 7.5); for (let i = 0; i < 8; i++) k.noise(i * 0.12, 1.2, LP, 0.9, glide(1700, 190, 0.14), ad(0.02, 0.22, 1.7)).osc(i * 0.12, 0.8, glide(84, 38, 0.1), ad(0.01, 0.16, 0.8)); return k.noise(0.1, 7.2, BP, 0.7, t => 760 + 300 * Math.sin(t * 2.2), t => 1.5 * smooth(0, 0.7, t) * Math.exp(-t / 2.4)).noise(0.1, 7.2, LP, 1, flat(260), t => 2.3 * smooth(0, 0.6, t) * Math.exp(-t / 2.7)).crackle(0.4, 6.8, t => 60 + 160 * Math.exp(-t / 2), dec(3, 0.8)).space(0.3, 2.4, 1300).out(2.3, 1.6); },
  /** A hard snap, a falling whine as every motor for half a kilometre runs down, and quiet. */
  x_pulse: (sr, r) => { const k = new Take(sr, r, 6.5); k.blast(0, 0.0016, 2.2).noise(0, 0.25, HP, 0.7, flat(3000), ad(0.001, 0.05, 1.8)).osc(0, 1.6, glide(70, 24, 0.3), ad(0.004, 0.5, 2.6)); for (const [f, a] of [[880, 0.24], [663, 0.22], [1240, 0.12], [392, 0.3]]) k.osc(0.05, 4.2, t => f * Math.exp(-t / 1.35) + 18, t => a * Math.exp(-t / 2) * (1 - smooth(3.4, 4.2, t)), SAW); return k.crackle(0.05, 3.4, t => 240 * Math.exp(-t / 0.9), dec(1.1, 0.8), 0.0004).echo([[0.6, 0.2, 700], [1.4, 0.12, 420]]).space(0.42, 4.2, 1500, 1.5).out(2.2, 1); },
};

// ---- drawing
type V3 = [number, number, number]; type Craft = { o: ReturnType<ViewApi['model']>; key: string };
interface St { n: Record<string, number>; downed: number }
const MINE = new Set(['fuelair', 'buster', 'cessna', 'lowpass', 'bushfire', 'seastrike', 'emp']);
const craft = (v: ViewApi, id: string, key: string): Craft['o'] => { const M: Map<string, Craft> = (v.mem.craft ??= new Map()); let c = M.get(id); if (!c) { const o = v.model(key); v.root.add(o); c = { o, key }; M.set(id, c); } v.mem.used.add(id); return c.o; };
const once = (v: ViewApi, k: string) => { const S: Set<string> = (v.mem.done ??= new Set()); if (S.has(k)) return false; S.add(k); return true; };
/** Anything in the sky over ground the player cannot see stays hidden until it is nearly there. */
const show = (v: ViewApi, s: Strike, x: number, z: number, near: boolean) => v.team < 0 || v.w.rules.sandbox || s.team === v.team || near || v.seeGround(clamp(x, 0, SIZE), clamp(z, 0, SIZE));

function fuel(v: ViewApi, w: World, s: Strike, left: number, dt: number) {
  const sh = w.shells.find(q => q.strike === s.id && q.kind === 'fuel'), x = sh?.x ?? s.x, z = sh?.z ?? s.z, y = v.ground(x, z), vis = s.team === v.team || v.team < 0 || v.seeGround(x, z), pact = s.team === 1;
  if (left > MIST && left < MIST + 3.4) { const t = left - MIST, o = craft(v, `f${s.id}`, 'bomb'), dz = s.team ? -1 : 1; o.visible = vis; o.scale.setScalar(1.7); o.position.set(x + Math.sin(v.time * 1.3) * 0.8, y + 13 + t * 24, z + dz * t * 9); o.rotation.set(-1.2 + Math.sin(v.time * 1.7) * 0.06, s.team ? 0 : Math.PI, 0, 'YXZ'); const c = craft(v, `c${s.id}`, 'canopy_troop'); c.visible = vis; c.scale.setScalar(0.62); c.position.set(o.position.x, o.position.y + 2.2, o.position.z); }
  if (left <= MIST && left > 0 && vis) {
    if (once(v, `m${s.id}`)) for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4, r = i ? 16 : 0; v.fx('x_mist_pop', x + Math.cos(a) * r, y + 8 + i, z + Math.sin(a) * r, 1); }
    const k = 1 - left / MIST; v.mem.ma = (v.mem.ma ?? 0) + dt * 26; while (v.mem.ma > 1) { v.mem.ma--; const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * s.r * 0.8 * k; v.fx(pact ? 'x_mist_v' : 'x_mist', x + Math.cos(a) * r, y + 1, z + Math.sin(a) * r, 0.4 + k * 0.6); }
    if (left < 0.5) v.light(x, y + 5, z, 60, pact ? [3, 1.6, 6] : [5, 4, 2], 0.06);
  }
}
/** How far the ground comes up over a buster, in metres. */
const RISE = 17;
function heave(v: ViewApi, w: World, s: Strike, dt: number) {
  const sh = w.shells.find(q => q.strike === s.id && q.kind === 'deep'); if (!sh) return; const left = sh.t - w.time, x = sh.x, z = sh.z, y = v.ground(x, z), vis = s.team === v.team || v.team < 0 || v.seeGround(x, z);
  if (left > HEAVE && left < HEAVE + 1.1) { const t = left - HEAVE, o = craft(v, `b${s.id}`, s.team ? 'x_dart' : 'bomb'); o.visible = vis; o.scale.setScalar(s.team ? 1.8 : 1.5); o.position.set(x, y + t * 210, z - (s.team ? 0 : -t * 40)); o.rotation.set(s.team ? Math.PI / 2 : 1.38, s.team ? 0 : Math.PI, 0, 'YXZ'); }
  if (left > HEAVE || !vis) return; const k = 1 - left / HEAVE;
  if (once(v, `i${s.id}`)) { v.fx('x_deep_in', x, y, z, 1.2); v.shake(0.25); v.light(x, y + 1, z, 30, [9, 6, 3], 0.12); v.splat(x, z, s.r * 0.75, 0, 0.8); }
  // the ground comes up in a dome, hangs a moment, then is snatched down below where it started
  const up = k < 0.74 ? 1 - (1 - k / 0.74) ** 2.4 : 1 - ((k - 0.74) / 0.26) ** 1.6 * 1.6; v.host.heave(x, z, s.r * 1.1, RISE * up); v.shake(0.1 + 0.4 * k);
  for (const u of w.list) { if (u.def.cls === 'air' || u.state === 'garrison') continue; const d = dist(u.x, u.z, x, z) / (s.r * 1.1); if (d >= 1) continue; const g = v.visual(u.id)?.group; if (g && v.see(u)) { g.position.y += RISE * up * (1 - d ** 3) ** 1.5; const a = Math.atan2(u.x - x, u.z - z); g.rotateX(Math.cos(a - u.rot) * d * up * 0.8); g.rotateZ(-Math.sin(a - u.rot) * d * up * 0.8); } }
  v.mem.sk = (v.mem.sk ?? 0) + dt * 60; while (v.mem.sk > 1) { v.mem.sk--; const a = Math.random() * 6.28, r = s.r * (0.95 + Math.random() * 0.2), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; v.fx('x_deep_crack', X, v.ground(X, Z) + 1.5, Z, 1 + k); }
  v.mem.ca = (v.mem.ca ?? 0) + dt * 130; while (v.mem.ca > 1) { v.mem.ca--; const n = (Math.random() * 7) | 0, a = n * 0.897 + s.id, r = Math.random() * s.r * 0.85 * Math.min(1, k * 1.6), b = a + Math.sin(r * 0.5 + n) * 0.16, X = x + Math.cos(b) * r, Z = z + Math.sin(b) * r; v.fx('x_deep_crack', X, v.ground(X, Z) + 2.5 + Math.max(0, RISE * up * (1 - (r / (s.r * 1.1)) ** 3) ** 1.5), Z, 0.7 + k * 0.6); }
}
function flyer(v: ViewApi, w: World, s: Strike, dt: number) {
  const sh = w.shells.find(q => q.strike === s.id && q.kind === 'cessna'); if (!sh) return; const left = sh.t - w.time; if (left > FLIGHT + 1 || left < 0) return; const a = inbound(s.team), V = 34, hit = !!sh.tried && !!s.downed, d = left * V, wob = Math.sin(v.time * 0.9) * 3.5 * Math.min(1, left / 3), dx = Math.sin(a), dz = Math.cos(a);
  const x = sh.x - dx * d + dz * wob, z = sh.z - dz * d - dx * wob, g = v.ground(x, z), gy = v.ground(sh.x, sh.z), dive = clamp(1 - left / 2.4, 0, 1), y = lerp(Math.max(g, gy) + 24 + Math.sin(v.time * 1.4) * 0.9, gy + 1.5, hit ? 1 - left / 0.7 : dive ** 1.7), o = craft(v, `p${s.id}`, s.team ? 'x_courier' : 'x_cessna'); o.visible = show(v, s, x, z, left < 5); o.scale.setScalar(1.25); o.position.set(x, y, z); o.rotation.set(hit ? 0.8 : dive * 0.6 + Math.sin(v.time * 1.1) * 0.03, a - Math.cos(v.time * 0.9) * 0.09, hit ? v.time * 5 : Math.cos(v.time * 0.9) * 0.16, 'YXZ');
  const p = o.byName?.prop; if (p) p.rotation.z = v.time * 43; if (o.visible && v.every(`cs${s.id}`, hit ? 0.03 : 0.12, dt)) v.fx(hit ? 'x_front_smoke' : 'x_cessna_smoke', x - dx * 2, y + 1, z - dz * 2, hit ? 0.4 : 1, [-dx, 0.1, -dz]);
}
function sea(v: ViewApi, w: World, s: Strike, dt: number) {
  const a = inbound(s.team), V = s.team ? 300 : 150; (s.pts ?? []).forEach((p, i) => { const left = p.t - w.time; if (left < 0 || left > (s.team ? 2.4 : 4.6) || (p.down && left < 1.3)) return; const spread = (i - 2) * 0.16, h = a + spread, dx = Math.sin(h), dz = Math.cos(h), d = left * V, x = p.x - dx * d, z = p.z - dz * d, gy = v.ground(p.x, p.z), pop = clamp(1 - (left - 0.15) / 0.85, 0, 1), y = Math.max(v.ground(x, z) + 9, lerp(v.ground(x, z) + 15 + Math.sin(v.time * 3 + i), gy + 1, 0)) * (1 - pop) + (gy + 1 + Math.sin(Math.min(1, left / 0.95) * Math.PI) * 26 * (s.team ? 0.3 : 1) + left * 14) * pop;
    const o = craft(v, `s${s.id}_${i}`, s.team ? 'x_dart' : 'x_skimmer'), L = o.position.clone(), first = !o.userData.on; o.userData.on = true; o.visible = show(v, s, x, z, left < 1.8); o.scale.setScalar(1.5); o.position.set(x, y, z); if (!first && dt > 0) { const q = o.position.clone().sub(L), l = q.length() || 1; o.rotation.set(-Math.asin(clamp(q.y / l, -1, 1)), Math.atan2(q.x, q.z), 0, 'YXZ'); } else o.rotation.set(0, h, 0, 'YXZ');
    if (o.visible) { const n = Math.max(1, Math.round((V * dt) / 4)); for (let j = 0; j < n; j++) v.fx(s.team ? 'x_dart_trail' : 'x_sea_trail', x - dx * (3 + j * 4), y, z - dz * (3 + j * 4), 1, [-dx, 0, -dz]); if (v.every(`sl${s.id}${i}`, 0.05, dt)) v.light(x, y, z, 14, s.team ? [3, 2, 5] : [4, 2.4, 1], 0.06); } });
}
function boomer(v: ViewApi, w: World, s: Strike, dt: number) {
  const t = w.time - s.t; if (t < -1.3 || t > 3) return; const L = dist(s.x, s.z, s.x2, s.z2) || 1, a = Math.atan2(s.x2 - s.x, s.z2 - s.z), dx = Math.sin(a), dz = Math.cos(a), V = L / PASS.secs, d = t * V, x = s.x + dx * d, z = s.z + dz * d, on = d > 0 && d < L, q = clamp(d, 0, L), base = v.ground(s.x + dx * q, s.z + dz * q), climb = Math.max(0, t - PASS.secs) ** 2 * 85, o = craft(v, `j${s.id}`, s.team ? 'jet_e' : 'f35'), smooth = (v.mem[`y${s.id}`] = lerp(v.mem[`y${s.id}`] ?? base, base, Math.min(1, dt * 5))) as number;
  o.visible = show(v, s, x, z, t > -0.8); o.position.set(x, smooth + 16 + Math.max(0, -t) * 9 + climb, z); o.rotation.set(-Math.min(1.1, Math.max(0, t - PASS.secs) * 0.7), a, t > PASS.secs ? (t - PASS.secs) * 2.2 : 0, 'YXZ');
  let c = (v.mem[`d${s.id}`] ?? 0) as number; while (c < Math.min(d, L)) { c += 15; const X = s.x + dx * c, Z = s.z + dz * c, y = v.ground(X, Z); if (o.visible) { v.fx('x_cone', X, y + 16, Z, 1, [dx, 0, dz]); v.fx('x_slam', X, y + 0.5, Z, 1, [dx, 0, dz]); v.smash(X + dz * 7, Z - dx * 7, 7); v.smash(X - dz * 7, Z + dx * 7, 7); } } v.mem[`d${s.id}`] = c; if (on) v.shake(clamp(1.1 - v.far(x, smooth, z) / 260, 0, 1));
}
function burner(v: ViewApi, w: World, s: Strike) {
  const t = w.time - s.t; if (t < -1.6 || t > 4) return; const a = Math.atan2(s.x2 - s.x, s.z2 - s.z), L = dist(s.x, s.z, s.x2, s.z2) || 1, V = L / 0.96, dx = Math.sin(a), dz = Math.cos(a), d = t * V + 26, x = s.x + dx * d, z = s.z + dz * d, o = craft(v, `n${s.id}`, s.team ? 'jet_e' : 'f35'); o.visible = show(v, s, x, z, t > -1); o.position.set(x, v.ground(s.x, s.z) + 32 + Math.max(0, -t) * 10 + Math.max(0, t - 1) ** 2 * 18, z); o.rotation.set(t > 1 ? -0.4 : 0.08, a, t > 1 ? -Math.min(1, (t - 1) * 0.8) : 0, 'YXZ');
  w.shells.forEach(q => { if (q.strike !== s.id || q.kind !== 'napalm') return; const l = q.t - w.time; if (l > 0.55 || l < 0) return; const k = `g${s.id}_${Math.round(q.t * 100)}`, b = craft(v, k, 'bomb'); b.visible = o.visible; b.scale.setScalar(1.1); b.position.set(q.x - dx * l * 60, v.ground(q.x, q.z) + l * 52 + l * l * 10, q.z - dz * l * 60); b.rotation.set(v.time * 9 + q.t * 7, a, 0, 'YXZ'); });
}
/** Fire that napalm started: sheets of flame on the leading cells the player can see, smoke rolling off downwind, and a moving orange light. */
function fronts(v: ViewApi, w: World, dt: number) {
  if (!w.wild.size) return; const M = v.mem; M.cells ??= []; if (v.every('cells', 0.3, dt)) { const L = [...w.wild.keys()].filter(c => w.fire[c] > 0), N = Math.round(Math.sqrt(w.fire.length)), k = SIZE / N; M.cells = L.map((c: number) => [((c % N) + 0.5) * k, (((c / N) | 0) + 0.5) * k, w.fire[c]] as V3).filter((c: V3) => v.seeGround(c[0], c[1])); }
  const C = M.cells as V3[]; if (!C.length) return; const rate = Math.min(150, C.length * 3.2) * (v.quality === 'low' ? 0.4 : 1); M.fa = Math.min(12, (M.fa ?? 0) + dt * rate); while (M.fa > 1) { M.fa--; const c = C[(Math.random() * C.length) | 0]; v.fx('x_front', c[0] + (Math.random() - 0.5) * 4, v.ground(c[0], c[1]), c[1] + (Math.random() - 0.5) * 4, 0.8 + Math.random() * 0.7); if (Math.random() < 0.13) v.fx('x_front_smoke', c[0], v.ground(c[0], c[1]), c[1], 1); }
  if (v.every('fl', 0.11, dt)) for (let i = 0; i < 2; i++) { const c = C[(Math.random() * C.length) | 0]; v.light(c[0], v.ground(c[0], c[1]) + 4, c[1], 26, [6, 2.6, 0.7], 0.2); }
}

export const ext: Ext<St> = {
  id: 'strikes', name: 'Big supports', blurb: 'Draws and sounds the big supports, from the fuel-air bomb to the pulse.',
  state: () => ({ n: {}, downed: 0 }),
  sim: { on(w, e, s) { if (e.t === 'strike') { const q = w.strikes.find(k => k.id === e.s); if (q && MINE.has(q.kind)) s.n[q.kind] = (s.n[q.kind] ?? 0) + 1; } else if (e.t === 'downed') s.downed++; } },
  view: {
    frame(v, w, _s, dt) {
      v.mem.used = new Set<string>(); for (const s of w.strikes) { if (!MINE.has(s.kind) || w.mission && s.kind === 'emp') continue; const left = s.t - w.time; if (left < -6) continue;
        if (s.kind === 'fuelair') fuel(v, w, s, left, dt); else if (s.kind === 'buster') heave(v, w, s, dt); else if (s.kind === 'cessna') flyer(v, w, s, dt); else if (s.kind === 'seastrike') sea(v, w, s, dt); else if (s.kind === 'lowpass') boomer(v, w, s, dt); else if (s.kind === 'bushfire') burner(v, w, s);
        else if (s.kind === 'emp') { const y = v.ground(s.x, s.z); if (left > 0 && left < 9) { if (v.every('pc', 0.09, dt)) { const a = Math.random() * 6.28; v.fx('x_arc', s.x + Math.cos(a) * 14 * (left / 9), y + 95, s.z + Math.sin(a) * 14 * (left / 9), 2); v.light(s.x, y + 90, s.z, 120, [1.4 * (1 - left / 9), 2 * (1 - left / 9), 4 * (1 - left / 9)], 0.1); } } else if (left <= 0 && once(v, `e${s.id}`)) { v.fx('x_pulse', s.x, y + 95, s.z, 1); v.light(s.x, y + 90, s.z, 420, [16, 24, 46], 1.2); v.shake(0.6); v.mem.white = 1; } } }
      const M: Map<string, Craft> | undefined = v.mem.craft; if (M) for (const [k, c] of M) if (!v.mem.used.has(k)) { v.root.remove(c.o); M.delete(k); }
      fronts(v, w, dt); if (v.mem.white > 0) v.mem.white = Math.max(0, v.mem.white - dt * 0.9);
      if (v.every('arc', 0.12, dt)) { const L = w.list.filter(u => u.emp > 0 && u.state !== 'dead' && u.def.cls !== 'inf' && v.see(u)); if (L.length) { const u = L[(Math.random() * L.length) | 0], p = v.pos(u), R = u.def.radius * 0.7; v.fx('x_arc', p[0] + (Math.random() - 0.5) * R * 2, p[1] + 1 + Math.random() * 2, p[2] + (Math.random() - 0.5) * R * 2, 1); } }
    },
    event(v, w, e) {
      if (e.t === 'downed') { const y = v.ground(clamp(e.x, 0, SIZE), clamp(e.z, 0, SIZE)) + (e.kind === 'sea' ? 14 : 22); v.fx('x_air_kill', e.x, y, e.z, e.kind === 'sea' ? 1 : 1.3); v.light(e.x, y, e.z, 60, [16, 9, 4], 0.3); }
      else if (e.t === 'boom' && e.size === 'fuel') { const s = w.strikes.find(q => q.kind === 'fuelair' && dist(q.x, q.z, e.x, e.z) < 12); if (s?.team === 1) v.fx('x_fuel_blast_v', e.x, e.y, e.z, 1); v.splat(e.x, e.z, 34, 0.85, 0.1); v.smash(e.x, e.z, e.r); }
      else if (e.t === 'boom' && e.size === 'bomb') { const s = w.strikes.find(q => q.kind === 'cessna' && w.time - q.t < 2 && dist(q.x, q.z, e.x, e.z) < 12); if (s) v.fx('x_c4', e.x, e.y, e.z, 1); }
      else if (e.t === 'boom' && e.size === 'small') { const s = w.strikes.find(q => q.kind === 'bushfire' && w.time - q.t < 2.5 && w.time >= q.t - 0.2 && dist((q.x + q.x2) / 2, (q.z + q.z2) / 2, e.x, e.z) < 66 && e.r > 8); if (s) { const a = Math.atan2(s.x2 - s.x, s.z2 - s.z); v.fx('x_napalm', e.x, e.y, e.z, 1, [Math.sin(a), 0.3, Math.cos(a)]); v.light(e.x, e.y + 4, e.z, 50, [18, 8, 2.4], 0.6); v.splat(e.x, e.z, 7, 1, 0); } }
    },
    sky() { /* the pulse lights the ground through its own light */ },
  },
  sound: {
    event(a, w, e) {
      if (e.t === 'downed') { a.play('explosion_shell', 0.9, { x: e.x, z: e.z, y: 20, ref: 120 }); return; }
      if (e.t !== 'strike') return; const s = w.strikes.find(q => q.id === e.s); if (!s || !MINE.has(s.kind)) return; const d = s.t - w.time, at = (t: number) => Math.max(0, t), p = { x: s.x, z: s.z };
      if (s.kind === 'fuelair') a.play('x_mist', 0.9, { ...p, ref: 90, delay: at(d - MIST) }); else if (s.kind === 'buster') { a.play('x_deep_in', 1, { ...p, ref: 120, delay: at(d) }); a.play('x_heave', 1, { ...p, ref: 170, delay: at(d + 0.05) }); }
      else if (s.kind === 'cessna') a.play(s.team ? 'x_courier' : 'x_cessna', 0.9, { ...p, y: 20, ref: 95, delay: at(d - FLIGHT + 0.4) }); else if (s.kind === 'lowpass') { a.play('x_boomer', 1, { x: (s.x + s.x2) / 2, z: (s.z + s.z2) / 2, y: 16, ref: 260, delay: at(d + PASS.secs * 0.5) }); }
      else if (s.kind === 'seastrike') for (let i = 0; i < 5; i++) a.play('x_skimmer', 0.7, { ...p, y: 12, ref: 110, delay: at(d + i * 0.55 - 2.2) }); else if (s.kind === 'bushfire') { a.play('jet_pass', 0.9, { ...p, y: 34, ref: 150, delay: at(d - 1.9) }); a.play('x_napalm', 1, { x: (s.x + s.x2) / 2, z: (s.z + s.z2) / 2, ref: 170, delay: at(d) }); }
      else if (s.kind === 'emp' && !w.mission) { a.play('orbit_charge', 0.8, { ...p, y: 60, ref: 260, delay: at(d - 2.4) }); a.play('x_pulse', 1, { delay: at(d) }); }
    },
  },
  hud: { tag: (w, u) => (u.stun && u.stun > w.time ? `Stunned, ${Math.ceil(u.stun - w.time)} s` : '') },
  probe: (_w, s) => ({ ...Object.fromEntries([...MINE].filter(k => k in SUPPORT).map(k => [k, s.n[k] ?? 0])), shotDown: s.downed }),
};
