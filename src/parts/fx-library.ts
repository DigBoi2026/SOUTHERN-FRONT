// Every particle effect in the game except the nuke. An effect is a stack of layers, in the order a real charge does its work:
// flash (under 0.1 s), fireball that chokes on its own soot, ejecta on ballistic arcs, then dust that hangs about and drifts.
// Real high explosive is mostly dirt and very little flame. Petrol is the other way round, so only vehicles and buildings burn orange for long.
//
// Notes on the renderer (src/render/particles.ts) that these numbers rely on:
//  - glow > 0 adds light; only 'fire' also hides what is behind it, so fire keys that fade to near-black turn into soot. `soot` gives it the dark rolling edge of an explosion.
//  - terminal speed is grav / drag for smoke, and 1.4 * wind / drag for drift. Anything the wind carries needs drag.
//  - grav above 2 makes a particle bounce and rest on the ground.
//  - a negative speed with dir 'fwd' goes out of the back: missile backblast.
//  - ground dust sits about a metre up, because soft-particle fading hides anything lying exactly on the ground. Rings wrap over whatever is there.
//  - layers with `on` belong to one kind of ground (or to armour), so one effect behaves differently on soil, road, brick, water and steel.
//  - layers with `earth` take the colour of the ground they came out of.
import { ON, type EffectId, type Emitter } from '../render/fxtypes';

type Keys = Emitter['color'];
/** Appear almost at once, hold, then thin out slowly: the alpha curve of a dust or smoke puff that changes from one colour to another. */
const puff = (from: number, to: number, a: number, rise = 0.06): Keys => [[0, from, a * 0.35], [rise, from, a], [0.4, to, a * 0.72], [0.75, to, a * 0.28], [1, to, 0]];
/** Smoke that hangs: comes in softly behind the burst, then takes a long time to go. */
const hang = (from: number, to: number, a: number, rise = 0.03): Keys => [[0, from, 0], [rise, from, a], [0.35, to, a * 0.62], [0.7, to, a * 0.26], [1, to, 0]];
/** Earth going up: black at the root, the colour of the ground as it opens out. */
const DIRT = (a: number): Keys => [[0, 0x231b14, a], [0.08, 0x44331f, a], [0.38, 0x755736, a * 0.85], [0.75, 0x80664b, a * 0.36], [1, DUST, 0]];
/** High-explosive fireball: a blink of white-yellow, then orange, then brown-black. With soot: 1 it ends as smoke. */
const DIRTY: Keys = [[0, 0xfff0cc, 1], [0.1, 0xffb656, 1], [0.3, 0xdc701c, 0.97], [0.55, 0x642a0c, 0.85], [0.78, 0x1c0f08, 0.5], [1, 0x090605, 0]];
/** Burning fuel: stays orange for longer and ends in soot. */
const FUEL: Keys = [[0, 0xffe2a4, 0.9], [0.18, 0xffa244, 1], [0.48, 0xdc7220, 0.95], [0.75, 0x64290c, 0.75], [1, 0x0a0504, 0]];
/** Deep earth thrown up by a big shell: nearly black for as long as it is dense. */
const LOAM = (a: number): Keys => [[0, 0x3a2010, a], [0.05, 0x15100c, a], [0.35, 0x2a2119, a * 0.9], [0.7, 0x5c4d3c, a * 0.4], [1, 0x8a7a62, 0]];
/** Tongues of flame. The shader works out the colours; these only bring it in and take it out. */
const TONGUE: Keys = [[0, 0xff9030, 0], [0.16, 0xff9030, 0.95], [0.6, 0xf06418, 0.85], [1, 0xc03808, 0]];
/** Flames that stay on what was hit for a few seconds after a burst. */
const lick = (n: number, r: number, s: number, until: number, h: number, on: number): Emitter => ({ sprite: 'flame', n, life: [0.6, 1.3], size: [s * 0.7, s], speed: [0.3, 1.2], dir: 'up', spread: 0.4, drag: 1, wind: 0.3, grav: -0.8, radius: r, height: h, delay: [0.15, until], color: TONGUE, glow: 4.6, on });
/** Glowing scraps that whirl up out of a fireball and drift off. */
const embers = (n: number, v: number, r: number, h: number, on = 31): Emitter => ({ sprite: 'ember', n, life: [1.4, 3.6], size: [0.15, 0.06], speed: [v * 0.3, v], dir: 'up', spread: 0.7, drag: 1.1, wind: 0.8, grav: -1.8, radius: r, height: h, boil: 5, color: HOT, glow: 9, on });
const FLASH: Keys = [[0, 0xfff2da, 1], [0.35, 0xffcf88, 0.65], [1, 0xff8030, 0]];
const HOT: Keys = [[0, 0xfff0c0, 1], [0.4, 0xffb450, 0.95], [1, 0xc83c0a, 0]];
const CHIP = (c: number): Keys => [[0, c, 1], [0.82, c, 1], [1, c, 0]];
const RING = (c: number, a: number): Keys => [[0, c, a], [0.45, c, a * 0.5], [1, c, 0]];

const SOIL = 0x684a2c, CLOD = 0x38271b, DUST = 0xa88a56, PALE = 0xbca67a, SOOT = 0x1b1815, SMOKE = 0x48433e, GREY = 0x827c6e, CONCRETE = 0x9e9482, STEEL = 0x24231f, BRICK = 0x7c5c46, SPRAY = 0xc6d0d4, FOAM = 0xb6c4ca;
const { SOIL: S, HARD: H, BRICK: B, WATER: W, METAL: M } = ON, LAND = S | H | B, DRY = S | H | B | M;

// ---- what flying lumps leave behind them
const LUMP_DUST: Emitter = { sprite: 'dust', n: 1, life: [0.7, 1.4], size: [0.42, 1.35], speed: [0, 0.6], dir: 'sphere', spread: 1, drag: 2, wind: 0.6, color: puff(0x4a3826, 0x8a7050, 0.5) };
const SPIRE: Emitter = { sprite: 'puff', n: 1, life: [2.2, 4.6], size: [1.1, 3.4], speed: [0, 1], dir: 'sphere', spread: 1, drag: 1.4, wind: 0.5, grav: 0.3, color: [[0, 0x7a3a14, 0.8], [0.03, 0x1c1612, 0.9], [0.4, 0x382e25, 0.62], [0.75, 0x6a5d4c, 0.24], [1, 0x8a7d6a, 0]] };
const LUMP_FIRE: Emitter = { sprite: 'fire', n: 1, life: [0.35, 0.8], size: [0.42, 0.95], speed: [0, 0.6], dir: 'sphere', spread: 1, drag: 1.4, wind: 0.5, grav: -1, color: FUEL, glow: 5, soot: 1 };
const LUMP_SMOKE: Emitter = { sprite: 'puff', n: 1, life: [0.8, 1.7], size: [0.36, 1.2], speed: [0, 0.5], dir: 'sphere', spread: 1, drag: 1.6, wind: 0.7, grav: -0.3, color: [[0, 0xff9a40, 0.7], [0.06, 0x2a2623, 0.62], [0.5, 0x3e3a36, 0.3], [1, 0x4e4a45, 0]] };

// ---- layers shared by the bursts, sized by the call
const flash = (r: number, t: number, h: number, glow = 13): Emitter => ({ sprite: 'flash', n: 1, life: [t, t * 1.3], size: [r, r * 1.25], speed: [0, 0], dir: 'up', spread: 0, height: h, color: FLASH, glow });
const sparks = (n: number, v: number, s: number, on: number, up = 0.4): Emitter => ({ sprite: 'spark', n, life: [0.25, 0.95], size: [s, s * 0.4], speed: [v * 0.35, v], dir: 'hemi', spread: 1, drag: 1.1, grav: 9.8, bounce: 0.45, height: up, on, color: HOT, glow: 9 });
const lumps = (n: number, s: number, v: number, spread: number, c: number, on: number, earth = 1, life = 3.4): Emitter => ({ sprite: 'debris', n, life: [life * 0.6, life], size: [s, s], speed: [v * 0.4, v], dir: 'up', spread, grav: 9.8, spin: 9, bounce: 0.32, height: 0.3, floor: true, earth, on, color: CHIP(c) });
const trailers = (n: number, s: number, v: number, spread: number, c: number, on: number, trail: Emitter, every = 0.04): Emitter => ({ ...lumps(n, s, v, spread, c, on, trail === LUMP_DUST ? 1 : 0), trail, every });
/** Dust driven outward along the ground, slowing hard, then lying there. */
const skirt = (n: number, r0: number, r1: number, v: number, life: number, on: number, a = 0.85, c = DUST): Emitter => ({ sprite: 'dust', n, life: [life * 0.5, life], size: [r0, r1], speed: [v * 0.5, v], dir: 'disc', spread: 0.22, drag: 2.5, wind: 0.6, grav: -0.08, radius: r0 * 0.7, height: r0 * 0.35, floor: true, earth: 0.85, on, color: puff(c, c === DUST ? PALE : c, a) });
/** Clods of all sizes that go up together, hang, and rain down. */
const swarm = (n: number, s: number, v: number, spread: number, c: number): Emitter => ({ sprite: 'debris', n, life: [2.6, 4.6], size: [s, s], speed: [v * 0.3, v], dir: 'up', spread, drag: 0.32, grav: 9.8, spin: 10, bounce: 0.25, height: 0.4, floor: true, earth: 0.7, on: DRY, color: CHIP(c) });
/** Long hot streaks straight out of the burst, gone in half a second. */
const star = (n: number, v: number, s: number, on: number): Emitter => ({ sprite: 'spark', n, life: [0.18, 0.6], size: [s, s * 0.5], speed: [v * 0.4, v], dir: 'hemi', spread: 1, drag: 2.6, grav: 6, height: 0.5, on, color: HOT, glow: 10 });
const ripple = (r: number, t: number, a: number): Emitter => ({ sprite: 'ring', n: 1, life: [t, t * 1.1], size: [r * 0.08, r], speed: [0, 0], dir: 'up', spread: 0, floor: true, color: RING(0xd6cab4, a) });
/** A white column thrown up by a burst under water, and the ring of foam it leaves. */
const splash = (n: number, r: number, v: number): Emitter[] => [
  { sprite: 'puff', n, life: [1.4, 2.6], size: [r * 0.35, r], speed: [v * 0.35, v], dir: 'up', spread: 0.14, drag: 0.7, grav: 9, wind: 0.2, radius: r * 0.5, height: 0.2, floor: true, on: W, color: [[0, 0xaebcc2, 0.9], [0.3, SPRAY, 0.85], [0.7, SPRAY, 0.4], [1, FOAM, 0]] },
  { sprite: 'dust', n: n * 0.6, life: [2, 4.5], size: [r * 0.6, r * 1.7], speed: [v * 0.12, v * 0.3], dir: 'disc', spread: 0.5, drag: 1.8, wind: 0.7, radius: r, height: 0.6, floor: true, on: W, color: puff(SPRAY, FOAM, 0.5) },
  { sprite: 'ring', n: 1, life: [1.6, 2], size: [r * 0.5, r * 4.5], speed: [0, 0], dir: 'up', spread: 0, floor: true, on: W, color: RING(0xc4d0d2, 0.32) },
];

export const FX: Record<EffectId, Emitter[]> = {
  // ------------------------------------------------------------ guns
  muzzle_small: [
    { sprite: 'flash', n: 1, life: [0.04, 0.07], size: [0.55, 0.8], speed: [2, 4], dir: 'fwd', spread: 0.05, color: FLASH, glow: 14 },
    { sprite: 'fire', n: 1, life: [0.05, 0.08], size: [0.16, 0.42], speed: [9, 14], dir: 'fwd', spread: 0.08, color: HOT, glow: 7 },
    { sprite: 'dust', n: 1, life: [0.5, 1.1], size: [0.18, 0.95], speed: [2, 5], dir: 'fwd', spread: 0.2, drag: 3, wind: 0.6, grav: -0.3, color: puff(GREY, GREY, 0.24) },
  ],
  // 120 mm: a tongue of burning gas, two flat jets out to the sides, and the overpressure slapping dust off the ground under the barrel.
  muzzle_tank: [
    { sprite: 'flash', n: 1, life: [0.08, 0.11], size: [5, 6.8], speed: [4, 6], dir: 'fwd', spread: 0, color: FLASH, glow: 13 },
    { sprite: 'fire', n: 9, life: [0.12, 0.34], size: [0.6, 2.2], speed: [14, 56], dir: 'fwd', spread: 0.12, drag: 5, color: DIRTY, glow: 7, soot: 0.8 },
    { sprite: 'fire', n: 6, life: [0.09, 0.2], size: [0.4, 1.5], speed: [14, 34], dir: 'side', spread: 0.16, drag: 5.5, color: DIRTY, glow: 6.5, soot: 0.8 },
    { sprite: 'puff', n: 9, life: [2, 4.8], size: [0.8, 3.8], speed: [8, 38], dir: 'fwd', spread: 0.17, drag: 3.1, wind: 0.8, grav: -0.4, color: puff(0x8e8672, 0x9e9682, 0.55) },
    { sprite: 'puff', n: 6, life: [1.4, 3.2], size: [0.6, 2.7], speed: [10, 24], dir: 'side', spread: 0.2, drag: 3.6, wind: 0.8, grav: -0.3, color: puff(0x8e8672, 0x9e9682, 0.5) },
    { sprite: 'dust', n: 15, life: [1.8, 4.6], size: [1.2, 4.4], speed: [9, 24], dir: 'disc', spread: 0.15, drag: 3, wind: 0.6, grav: -0.1, radius: 2.2, height: 0.5, floor: true, earth: 0.85, on: DRY, color: puff(DUST, PALE, 0.8) },
    { sprite: 'spark', n: 6, life: [0.12, 0.4], size: [0.5, 0.35], speed: [30, 65], dir: 'fwd', spread: 0.12, drag: 2, grav: 4, color: HOT, glow: 8 },
  ],
  // 155 mm: the muzzle brake sends as much out sideways as forwards, and the smoke stands over the gun line.
  muzzle_arty: [
    { sprite: 'flash', n: 1, life: [0.1, 0.14], size: [8, 11.5], speed: [4, 7], dir: 'fwd', spread: 0, color: FLASH, glow: 13 },
    { sprite: 'fire', n: 9, life: [0.16, 0.42], size: [0.8, 3], speed: [14, 46], dir: 'fwd', spread: 0.14, drag: 4.6, color: DIRTY, glow: 7, soot: 0.8 },
    { sprite: 'fire', n: 8, life: [0.12, 0.28], size: [0.6, 2.2], speed: [16, 38], dir: 'side', spread: 0.18, drag: 5, color: DIRTY, glow: 6.5, soot: 0.8 },
    { sprite: 'puff', n: 11, life: [3.5, 8], size: [1.4, 6.4], speed: [8, 32], dir: 'fwd', spread: 0.22, drag: 2.6, wind: 0.8, grav: -0.3, color: puff(0x8c8470, 0x9e9682, 0.5) },
    { sprite: 'puff', n: 8, life: [2.5, 6], size: [1, 4.8], speed: [12, 28], dir: 'side', spread: 0.22, drag: 3, wind: 0.8, grav: -0.2, color: puff(0x8c8470, 0x9e9682, 0.48) },
    { sprite: 'dust', n: 18, life: [2.6, 6.5], size: [2, 6.8], speed: [10, 27], dir: 'disc', spread: 0.2, drag: 2.7, wind: 0.6, grav: -0.1, radius: 4, height: 0.7, floor: true, earth: 0.85, on: DRY, color: puff(DUST, PALE, 0.8) },
  ],

  // ------------------------------------------------------------ missiles
  missile_launch: [
    { sprite: 'flash', n: 1, life: [0.09, 0.14], size: [2.4, 3.2], speed: [0, 1], dir: 'fwd', spread: 0, color: FLASH, glow: 12 },
    { sprite: 'fire', n: 5, life: [0.12, 0.3], size: [0.35, 1.2], speed: [-30, -10], dir: 'fwd', spread: 0.14, drag: 4, color: DIRTY, glow: 7, soot: 0.6 },
    { sprite: 'puff', n: 9, life: [2, 4.6], size: [0.5, 3.2], speed: [-24, -5], dir: 'fwd', spread: 0.24, drag: 3, wind: 0.8, grav: -0.2, color: puff(0xb6ae9c, 0xaaa290, 0.55) },
    { sprite: 'puff', n: 5, life: [1.4, 3], size: [0.4, 2.2], speed: [3, 12], dir: 'fwd', spread: 0.25, drag: 3, wind: 0.8, grav: -0.2, color: puff(0xb6ae9c, 0xaaa290, 0.45) },
    { sprite: 'dust', n: 6, life: [1.2, 2.8], size: [0.6, 2.4], speed: [4, 12], dir: 'disc', spread: 0.2, drag: 3, wind: 0.6, radius: 1, height: 0.3, floor: true, earth: 0.85, on: DRY, color: puff(DUST, PALE, 0.6) },
  ],
  missile_trail: [
    { sprite: 'puff', n: 1, life: [1.8, 3.8], size: [0.34, 1.7], speed: [0, 0.6], dir: 'sphere', spread: 1, drag: 1.4, wind: 0.8, grav: -0.06, boil: 0.9, color: [[0, 0xffd9a0, 0.8], [0.03, 0xc4c0b8, 0.62], [0.4, 0xb0aca4, 0.3], [1, 0xa8a49c, 0]] },
    { sprite: 'flash', n: 1, life: [0.05, 0.07], size: [0.9, 0.7], speed: [0, 0], dir: 'up', spread: 0, color: FLASH, glow: 13 },
  ],

  // ------------------------------------------------------------ bullet strikes
  hit_small: [
    { sprite: 'dust', n: 3, life: [0.7, 1.6], size: [0.2, 1.2], speed: [2.5, 7.5], dir: 'up', spread: 0.28, drag: 2.6, wind: 0.6, grav: 0.8, earth: 0.9, color: puff(DUST, PALE, 0.85) },
    { sprite: 'debris', n: 3, life: [0.5, 1], size: [0.05, 0.05], speed: [3, 9], dir: 'up', spread: 0.6, grav: 9.8, spin: 8, bounce: 0.3, earth: 1, color: CHIP(CLOD) },
  ],
  hit_metal: [
    { sprite: 'flash', n: 1, life: [0.05, 0.08], size: [0.8, 1.2], speed: [0, 0], dir: 'fwd', spread: 0, color: FLASH, glow: 15 },
    { sprite: 'spark', n: 9, life: [0.16, 0.6], size: [0.42, 0.2], speed: [9, 30], dir: 'fwd', spread: 0.7, drag: 1.2, grav: 9.8, bounce: 0.45, color: HOT, glow: 9 },
    { sprite: 'puff', n: 2, life: [0.5, 1.2], size: [0.2, 0.9], speed: [1, 3], dir: 'fwd', spread: 0.5, drag: 2.5, wind: 0.6, grav: -0.5, color: puff(SMOKE, GREY, 0.4) },
  ],
  hit_brick: [
    { sprite: 'dust', n: 4, life: [0.9, 2.2], size: [0.25, 1.5], speed: [2, 7], dir: 'fwd', spread: 0.42, drag: 2.6, wind: 0.5, grav: 0.6, color: puff(0xa88a68, 0xb09c7c, 0.85) },
    { sprite: 'debris', n: 6, life: [0.8, 1.6], size: [0.08, 0.08], speed: [3, 10], dir: 'fwd', spread: 0.6, grav: 9.8, spin: 9, bounce: 0.35, color: CHIP(BRICK) },
    { sprite: 'spark', n: 1, life: [0.08, 0.2], size: [0.35, 0.2], speed: [10, 20], dir: 'fwd', spread: 0.7, grav: 6, color: HOT, glow: 6 },
  ],

  // ------------------------------------------------------------ explosions
  // A missile warhead or a rocket. On armour it is a white-hot spray and a smack of grey smoke; on the ground a sharp dirty puff.
  explosion_small: [
    flash(3, 0.07, 0.5),
    { sprite: 'fire', n: 6, life: [0.18, 0.5], size: [0.5, 1.7], speed: [4, 13], dir: 'hemi', spread: 1, drag: 4.2, height: 0.3, color: DIRTY, glow: 7, soot: 1 },
    { sprite: 'puff', n: 7, life: [3, 7], size: [0.8, 3.4], speed: [2, 8], dir: 'up', spread: 0.6, drag: 2, wind: 0.8, grav: -0.9, height: 0.5, color: puff(0x2c2722, 0x5c564e, 0.62) },
    sparks(16, 46, 0.5, M), trailers(3, 0.09, 17, 0.7, STEEL, M, LUMP_SMOKE),
    sparks(7, 34, 0.45, LAND), lumps(9, 0.1, 15, 0.5, CLOD, S), lumps(9, 0.09, 15, 0.6, 0x56524b, H | B),
    { sprite: 'puff', n: 6, life: [0.9, 2.2], size: [0.5, 2], speed: [5, 17], dir: 'up', spread: 0.3, drag: 1.8, wind: 0.5, grav: 6, floor: true, earth: 0.8, on: S, color: DIRT(0.9) },
    skirt(6, 0.7, 2.6, 11, 3, DRY, 0.7), ...splash(7, 1.7, 13),
  ],
  // 120 mm tank round, about 5 m across.
  explosion_shell: [
    flash(6.5, 0.08, 0.8),
    { sprite: 'fire', n: 11, life: [0.35, 0.95], size: [1, 3.3], speed: [6, 20], dir: 'hemi', spread: 1, drag: 3.6, grav: -2, height: 0.5, color: DIRTY, glow: 7, soot: 1 }, embers(7, 13, 0.8, 0.8, DRY),
    { sprite: 'puff', n: 8, life: [5, 12], size: [1.4, 5.6], speed: [3, 13], dir: 'up', spread: 0.5, drag: 1.5, wind: 0.8, grav: -0.95, height: 0.8, color: puff(0x26211d, 0x5e574d, 0.68) },
    sparks(24, 62, 0.75, M), trailers(5, 0.14, 21, 0.65, STEEL, M, LUMP_SMOKE),
    sparks(9, 48, 0.65, S), sparks(17, 56, 0.65, H | B),
    { sprite: 'puff', n: 11, life: [1.4, 3], size: [0.9, 3.4], speed: [8, 31], dir: 'up', spread: 0.3, drag: 1.6, wind: 0.4, grav: 7, radius: 0.7, floor: true, earth: 0.85, on: S, color: DIRT(0.95) },
    { sprite: 'puff', n: 7, life: [2.4, 6], size: [1, 4.2], speed: [5, 16], dir: 'up', spread: 0.6, drag: 2, wind: 0.6, grav: 0.4, floor: true, earth: 0.7, on: H | B, color: puff(0x6a645a, 0x928a7c, 0.75) },
    { ...swarm(16, 0.2, 26, 0.5, 0x2c2119), on: S }, { ...swarm(9, 0.34, 23, 0.45, 0x3a2c20), on: S }, trailers(4, 0.19, 24, 0.4, CLOD, S, LUMP_DUST), lumps(18, 0.12, 21, 0.62, 0x56524b, H), lumps(20, 0.14, 18, 0.7, BRICK, B, 0),
    skirt(10, 1.3, 4.6, 19, 5.5, DRY, 0.85), ...splash(12, 2.8, 19),
  ],
  // 155 mm with a ground burst, after the howitzer hits in the old tactics games: a star of fire at the root, a near-black column of earth,
  // a swarm of clods hanging in the air round it, and pale wisps standing up beside it when the rest has come down.
  explosion_arty: [
    { ...flash(15, 0.1, 1.2), n: 2 }, ripple(28, 0.28, 0.3),
    { sprite: 'fire', n: 15, life: [0.35, 0.95], size: [1.7, 5], speed: [9, 30], dir: 'hemi', spread: 1, drag: 3.4, grav: -2, height: 0.7, color: DIRTY, glow: 7.5, soot: 1 }, star(22, 74, 1.3, DRY),
    { sprite: 'puff', n: 50, life: [2.8, 5.6], size: [2, 6], speed: [5, 54], dir: 'up', spread: 0.15, drag: 1.2, wind: 0.3, grav: 7, radius: 1.5, height: 0.3, floor: true, earth: 0.45, on: DRY, color: LOAM(0.97) },
    { sprite: 'puff', n: 16, life: [1.8, 3.6], size: [1, 4], speed: [14, 50], dir: 'up', spread: 0.46, drag: 1.4, wind: 0.3, grav: 9, radius: 1.8, height: 0.3, floor: true, earth: 0.6, on: DRY, color: LOAM(0.92) },
    swarm(48, 0.3, 40, 0.46, 0x2c2119), swarm(26, 0.55, 36, 0.4, 0x3a2c20), swarm(18, 0.24, 32, 0.62, 0x8c7a5e), trailers(9, 0.32, 38, 0.4, CLOD, DRY, LUMP_DUST, 0.045),
    { ...skirt(18, 2.6, 8.8, 34, 9, DRY, 0.8, 0x6b5c48), earth: 0.4 },
    // what is left standing
    { sprite: 'puff', n: 12, life: [5, 11], size: [1.1, 4.4], speed: [7, 26], dir: 'up', spread: 0.2, drag: 1.1, wind: 0.6, grav: -0.5, radius: 5.5, height: 0.8, delay: [0.7, 1.7], floor: true, earth: 0.3, on: DRY, boil: 0.7, color: hang(0x5c544a, 0x9a9184, 0.45, 0.15) },
    { sprite: 'puff', n: 13, life: [10, 24], size: [3.2, 10], speed: [2, 24], dir: 'up', spread: 0.24, drag: 0.85, wind: 0.7, grav: -0.75, radius: 3, height: 2, delay: [0.15, 1.1], floor: true, earth: 0.4, on: DRY, boil: 0.9, color: hang(0x3c3228, 0x8a7d6a, 0.6) },
    ...splash(24, 5, 33),
  ],
  // A thousand-pounder: a dome of fire at the foot, separate spires of black earth standing out of it with sparks at their tips, then a stalk and a crown that stand for most of a minute.
  explosion_bomb: [
    { ...flash(30, 0.14, 4), n: 2 }, ripple(75, 0.55, 0.38),
    { sprite: 'fire', n: 32, life: [0.8, 2.3], size: [3.6, 10.5], speed: [10, 42], dir: 'hemi', spread: 1, drag: 2.4, grav: -6, radius: 4, height: 2, boil: 3, color: FUEL, glow: 7, soot: 1 }, star(24, 88, 2, DRY),
    { sprite: 'puff', n: 40, life: [3.6, 7.8], size: [3.2, 11], speed: [8, 88], dir: 'up', spread: 0.22, drag: 1.25, wind: 0.4, grav: 4.5, radius: 5, height: 0.6, floor: true, earth: 0.45, on: DRY, color: LOAM(0.97) },
    { ...trailers(13, 0.6, 58, 0.36, CLOD, DRY, SPIRE, 0.05), drag: 0.35 },
    swarm(42, 0.45, 52, 0.5, 0x2c2119), swarm(24, 0.8, 46, 0.45, 0x3a2c20), embers(16, 34, 5, 3, DRY),
    { ...skirt(30, 4.6, 14, 62, 11, DRY, 0.8, 0x6b5c48), earth: 0.4 },
    { sprite: 'puff', n: 26, life: [16, 38], size: [6, 20], speed: [6, 28], dir: 'up', spread: 0.28, drag: 0.7, wind: 0.75, grav: -1, radius: 6, height: 4, delay: [0.3, 2.2], floor: true, earth: 0.35, on: DRY, boil: 1.2, color: hang(0x322a22, 0x857862, 0.66) },
    ...splash(40, 10, 48),
  ],
  // Fuel and ammunition: a rolling orange fireball, plates and road wheels on arcs, two or three cook-offs, black smoke.
  explosion_vehicle: [
    flash(10, 0.1, 1.4),
    { sprite: 'fire', n: 16, life: [0.6, 1.6], size: [1.3, 4.6], speed: [5, 20], dir: 'hemi', spread: 1, drag: 2.7, grav: -5, radius: 1.2, height: 1, boil: 2, color: FUEL, glow: 6, soot: 1 },
    // the ball that climbs out of it, rolling over as it goes
    { sprite: 'fire', n: 11, life: [1.1, 2.3], size: [1.5, 4.8], speed: [9, 17], dir: 'up', spread: 0.24, drag: 1.5, grav: -6, radius: 0.9, height: 1.6, delay: [0.08, 0.38], boil: 4, spin: 1.1, color: FUEL, glow: 6, soot: 1 },
    lick(13, 1.7, 1.5, 3, 0.9, 31), embers(12, 15, 1.4, 1.8),
    { sprite: 'puff', n: 20, life: [9, 22], size: [1.8, 8.5], speed: [2, 17], dir: 'up', spread: 0.3, drag: 1, wind: 0.8, grav: -2.6, radius: 1.2, height: 1.8, delay: [0.05, 2.8], boil: 1, color: hang(SOOT, 0x46423d, 0.74, 0.05) },
    sparks(20, 50, 0.85, 31, 1), { ...trailers(5, 0.26, 25, 0.55, STEEL, 31, LUMP_FIRE, 0.05), height: 1 }, { ...lumps(14, 0.2, 24, 0.6, STEEL, 31, 0, 4.4), height: 1 },
    skirt(12, 1.8, 5.8, 24, 5.5, DRY, 0.85), ripple(17, 0.24, 0.2),
    // ammunition going, a jet at a time, out of the hatches
    { sprite: 'fire', n: 12, life: [0.25, 0.6], size: [0.5, 1.7], speed: [16, 34], dir: 'up', spread: 0.1, drag: 2.6, radius: 0.5, height: 1.6, delay: [0.7, 1.05], color: FUEL, glow: 7, soot: 0.6 },
    { sprite: 'flash', n: 3, life: [0.06, 0.12], size: [2.6, 4.2], speed: [0, 1], dir: 'up', spread: 0, radius: 1.4, height: 1.8, delay: [0.7, 2.8], color: FLASH, glow: 15 },
  ],
  explosion_air: [
    { ...flash(6, 0.09, 0), dir: 'sphere' },
    { sprite: 'fire', n: 15, life: [0.5, 1.4], size: [0.9, 3.5], speed: [4, 15], dir: 'sphere', spread: 1, drag: 2.6, grav: -2, boil: 2, color: FUEL, glow: 6.5, soot: 1 },
    { sprite: 'puff', n: 13, life: [5, 13], size: [1.2, 5.6], speed: [4, 14], dir: 'sphere', spread: 1, drag: 2.2, wind: 0.9, grav: -0.3, color: puff(SOOT, 0x54504a, 0.7) },
    { sprite: 'spark', n: 14, life: [0.5, 1.4], size: [0.8, 0.35], speed: [16, 42], dir: 'sphere', spread: 1, drag: 0.7, grav: 9.8, color: HOT, glow: 9 },
    { sprite: 'debris', n: 9, life: [2, 4.5], size: [0.2, 0.2], speed: [6, 19], dir: 'sphere', spread: 1, drag: 0.1, grav: 9.8, spin: 10, color: CHIP(STEEL) },
    { sprite: 'debris', n: 5, life: [2.5, 4.8], size: [0.3, 0.3], speed: [5, 16], dir: 'sphere', spread: 1, drag: 0.1, grav: 9.8, spin: 8, color: CHIP(STEEL), trail: LUMP_FIRE, every: 0.05 },
  ],
  // A flux-compression warhead, not a ray gun: hard blue-white crack, arcing, a pop of dust. The blackout is the real effect.
  emp: [
    { sprite: 'flash', n: 2, life: [0.1, 0.2], size: [9, 12], speed: [0, 0], dir: 'up', spread: 0, height: 3, color: [[0, 0xf4f8ff, 1], [0.4, 0xbcd4ff, 0.6], [1, 0x7098e0, 0]], glow: 10 },
    { ...ripple(40, 0.4, 0.35), color: RING(0xc8c8c0, 0.35) },
    { sprite: 'spark', n: 16, life: [0.1, 0.4], size: [1, 0.4], speed: [18, 50], dir: 'sphere', spread: 1, drag: 3, height: 3, delay: [0, 0.35], color: [[0, 0xf0f6ff, 1], [0.5, 0xa8c8ff, 0.8], [1, 0x5078d0, 0]], glow: 8 },
    { sprite: 'puff', n: 8, life: [2.5, 6], size: [0.8, 3.6], speed: [3, 8], dir: 'sphere', spread: 1, drag: 2.6, wind: 0.8, height: 3, color: puff(SMOKE, GREY, 0.45) },
    skirt(10, 1.2, 4, 20, 3.4, DRY, 0.6),
  ],
  // Buried charge: everything goes straight up in a tight cone.
  mine: [
    flash(3.8, 0.07, 0.5),
    { sprite: 'fire', n: 5, life: [0.14, 0.36], size: [0.7, 2], speed: [7, 18], dir: 'up', spread: 0.3, drag: 3.4, height: 0.3, color: DIRTY, glow: 6.5, soot: 1 },
    { sprite: 'puff', n: 16, life: [1.6, 3.4], size: [0.8, 3.2], speed: [10, 44], dir: 'up', spread: 0.13, drag: 1.7, wind: 0.5, grav: 6, radius: 0.6, floor: true, earth: 0.85, color: DIRT(0.95) },
    lumps(15, 0.17, 24, 0.26, CLOD, 31), trailers(5, 0.2, 27, 0.24, CLOD, 31, LUMP_DUST),
    { sprite: 'puff', n: 6, life: [5, 12], size: [1.4, 5.4], speed: [3, 11], dir: 'up', spread: 0.3, drag: 1.2, wind: 0.8, grav: -0.6, height: 1, delay: [0.1, 0.6], earth: 0.6, color: hang(0x4a3c2c, 0x8a7a60, 0.55) },
    skirt(10, 1.4, 4.6, 16, 4.6, 31, 0.85),
  ],

  // ------------------------------------------------------------ buildings
  building_hit: [
    { sprite: 'dust', n: 6, life: [1.8, 4.5], size: [0.9, 3.8], speed: [2, 8], dir: 'sphere', spread: 1, drag: 2.2, wind: 0.5, grav: 0.4, color: puff(0xa69474, 0xb2a282, 0.85) },
    { sprite: 'debris', n: 7, life: [1.5, 3], size: [0.17, 0.17], speed: [4, 13], dir: 'sphere', spread: 1, grav: 9.8, spin: 8, bounce: 0.3, color: CHIP(BRICK) },
  ],
  // The floors drop first and push the air out: grey rollers along the street, then a slower cloud standing over the gap.
  building_collapse: [
    { sprite: 'puff', n: 24, life: [3.5, 7.5], size: [2.2, 7], speed: [8, 27], dir: 'disc', spread: 0.5, drag: 1.6, wind: 0.4, grav: -0.1, radius: 6.5, height: 1.4, color: puff(0x847a6a, CONCRETE, 0.8, 0.05), spin: 0.6 },
    { sprite: 'puff', n: 26, life: [4, 9], size: [2.2, 7.6], speed: [9, 28], dir: 'disc', spread: 0.35, drag: 1.5, wind: 0.4, grav: -0.1, radius: 6.5, height: 0.8, delay: [0.3, 2], color: puff(0x90866f, CONCRETE, 0.75, 0.05), spin: 0.5 },
    { sprite: 'puff', n: 24, life: [10, 24], size: [2.8, 11], speed: [3, 12], dir: 'up', spread: 0.4, drag: 1.1, wind: 0.65, grav: -0.8, radius: 6, height: 2, delay: [0.2, 2.4], boil: 0.9, color: hang(0x7e7464, 0x989078, 0.66) },
    { sprite: 'debris', n: 26, life: [2, 4], size: [0.3, 0.3], speed: [4, 14], dir: 'up', spread: 0.75, grav: 9.8, spin: 7, bounce: 0.3, radius: 6.5, height: 3, delay: [0, 1.3], color: CHIP(0x6e5c50) },
    { sprite: 'spark', n: 6, life: [0.3, 0.8], size: [0.6, 0.3], speed: [6, 16], dir: 'hemi', spread: 1, grav: 9.8, drag: 0.8, radius: 5, height: 2.5, delay: [0.1, 1.2], color: HOT, glow: 6 },
    { sprite: 'dust', n: 16, life: [7, 15], size: [4, 12], speed: [2, 7], dir: 'disc', spread: 0.6, drag: 0.9, wind: 0.5, grav: -0.1, radius: 8, height: 2.5, delay: [0.8, 2.6], color: puff(0xa69c86, 0xb2a892, 0.6, 0.2) },
  ],

  // ------------------------------------------------------------ smoke and fire, repeated while the source lives
  // Thick on purpose: what the rules hide, this has to hide.
  smoke_screen: [
    { sprite: 'puff', n: 2.6, life: [6, 9.5], size: [3, 7.8], speed: [1, 3.6], dir: 'disc', spread: 0.6, drag: 0.9, wind: 0.22, grav: -0.12, radius: 6, height: 1.8, thick: true, boil: 0.7, color: [[0, 0xcac4b4, 0], [0.08, 0xc6c0b0, 0.95], [0.65, 0xbab4a4, 0.86], [1, 0xb0aa9a, 0]] },
    { sprite: 'puff', n: 0.8, life: [5, 8.5], size: [3, 8], speed: [0.6, 2], dir: 'up', spread: 0.5, drag: 0.9, wind: 0.3, grav: -0.45, radius: 5, height: 4, thick: true, boil: 0.7, color: [[0, 0xccc9c2, 0], [0.15, 0xc4c2bc, 0.72], [1, 0xb0aea8, 0]] },
  ],
  wreck_smoke: [
    { sprite: 'puff', n: 0.8, life: [5, 9.5], size: [0.7, 5.2], speed: [1.4, 3.2], dir: 'up', spread: 0.22, drag: 0.7, wind: 0.48, grav: -2.1, radius: 0.5, boil: 0.8, color: [[0, SOOT, 0], [0.05, 0x14110f, 0.84], [0.35, 0x24211e, 0.62], [0.7, 0x46423d, 0.28], [1, 0x5c5852, 0]] },
    { sprite: 'flame', n: 0.6, life: [0.6, 1.1], size: [0.8, 1.5], speed: [0.1, 0.6], dir: 'up', spread: 0.4, drag: 1, wind: 0.3, radius: 1, height: -0.5, color: TONGUE, glow: 5 }, // a bed of small flames in the hull
    { sprite: 'flame', n: 0.35, life: [0.7, 1.4], size: [1.5, 2.4], speed: [0.6, 1.8], dir: 'up', spread: 0.25, drag: 1, wind: 0.5, grav: -0.8, radius: 0.6, height: -0.3, color: TONGUE, glow: 4.6 }, // and one that stands up out of it
    { sprite: 'ember', n: 0.3, life: [1, 2.6], size: [0.13, 0.05], speed: [2, 6], dir: 'up', spread: 0.5, drag: 0.8, wind: 0.8, grav: -1.8, radius: 0.8, height: 0.4, boil: 4, color: HOT, glow: 9 },
  ],
  fire_ground: [
    { sprite: 'flame', n: 1.5, life: [0.5, 1], size: [0.7, 1.2], speed: [0.1, 0.5], dir: 'up', spread: 0.4, drag: 1.2, wind: 0.3, grav: -0.3, radius: 2.4, height: 0, color: TONGUE, glow: 5 }, // the bed, low and bright
    { sprite: 'flame', n: 0.7, life: [0.7, 1.4], size: [1.5, 2.6], speed: [0.4, 1.4], dir: 'up', spread: 0.3, drag: 1, wind: 0.5, grav: -0.8, radius: 1.6, height: 0, color: TONGUE, glow: 4.6 }, // the tall ones that lean with the wind
    { sprite: 'flame', n: 0.22, life: [0.8, 1.5], size: [2.6, 3.9], speed: [1.2, 3], dir: 'up', spread: 0.2, drag: 0.9, wind: 0.7, grav: -1.4, radius: 0.9, height: 0.3, color: TONGUE, glow: 4 }, // and now and then a sheet of it that tears away
    { sprite: 'flash', n: 0.3, life: [0.35, 0.7], size: [3.6, 5.6], speed: [0, 0], dir: 'up', spread: 0, radius: 1, height: 0.8, color: [[0, 0xff7020, 0], [0.4, 0xff7020, 0.2], [1, 0xc03808, 0]], glow: 1.1 },
    { sprite: 'fire', n: 0.3, life: [0.6, 1.3], size: [0.7, 2], speed: [2, 4.4], dir: 'up', spread: 0.3, drag: 1, wind: 0.6, grav: -3, radius: 1.3, height: 1.6, boil: 2, color: FUEL, glow: 4, soot: 1 },
    { sprite: 'puff', n: 0.62, life: [4.5, 8.5], size: [1.2, 6.6], speed: [2, 4.2], dir: 'up', spread: 0.26, drag: 0.7, wind: 0.6, grav: -2, radius: 1.6, height: 2.4, boil: 0.9, color: [[0, 0x241d17, 0], [0.1, 0x2a231d, 0.62], [0.4, 0x4c443b, 0.42], [0.75, 0x7a7064, 0.18], [1, 0x8a8072, 0]] },
    { sprite: 'ember', n: 0.9, life: [1.2, 3.6], size: [0.16, 0.06], speed: [2, 8], dir: 'up', spread: 0.5, drag: 0.8, wind: 0.9, grav: -1.9, radius: 1.8, height: 1, boil: 5, color: HOT, glow: 9 },
  ],
  fire_building: [
    { sprite: 'flame', n: 0.8, life: [0.6, 1.1], size: [1, 1.7], speed: [0.1, 0.6], dir: 'up', spread: 0.4, drag: 1, wind: 0.3, grav: -0.4, radius: 1.8, height: -0.4, color: TONGUE, glow: 5 },
    { sprite: 'flame', n: 0.6, life: [0.8, 1.6], size: [1.8, 3], speed: [0.5, 1.7], dir: 'up', spread: 0.3, drag: 1, wind: 0.5, grav: -1, radius: 1.2, height: -0.4, color: TONGUE, glow: 4.6 },
    { sprite: 'flame', n: 0.2, life: [0.8, 1.6], size: [3, 4.6], speed: [1.4, 3.4], dir: 'up', spread: 0.2, drag: 0.9, wind: 0.7, grav: -1.6, radius: 0.8, height: 0, color: TONGUE, glow: 4 },
    { sprite: 'flash', n: 0.25, life: [0.35, 0.7], size: [4.5, 7], speed: [0, 0], dir: 'up', spread: 0, radius: 1, height: 0.6, color: [[0, 0xff7020, 0], [0.4, 0xff7020, 0.22], [1, 0xc03808, 0]], glow: 1.1 },
    { sprite: 'fire', n: 0.35, life: [0.6, 1.5], size: [0.9, 2.6], speed: [2, 4.8], dir: 'up', spread: 0.25, drag: 1, wind: 0.5, grav: -3.4, radius: 1, height: 1.6, boil: 2, color: FUEL, glow: 4, soot: 1 },
    { sprite: 'puff', n: 0.65, life: [5, 9], size: [1.4, 7.4], speed: [2.2, 4.6], dir: 'up', spread: 0.2, drag: 0.65, wind: 0.5, grav: -2.4, radius: 1.2, height: 2, boil: 0.9, color: [[0, SOOT, 0], [0.07, 0x171310, 0.82], [0.4, 0x2c2824, 0.58], [0.75, 0x4e4942, 0.24], [1, 0x645e56, 0]] },
    { sprite: 'ember', n: 0.5, life: [1.2, 3.4], size: [0.15, 0.07], speed: [2, 7], dir: 'up', spread: 0.6, drag: 0.8, wind: 0.9, grav: -2, radius: 1.4, height: 0.8, boil: 5, color: HOT, glow: 9 },
  ],

  // ------------------------------------------------------------ movement and landing
  dust_wheel: [
    { sprite: 'dust', n: 1.8, life: [1.3, 2.8], size: [0.8, 3], speed: [0.6, 2.2], dir: 'up', spread: 0.8, drag: 1.8, wind: 0.6, grav: -0.1, radius: 1.1, height: 0.2, color: puff(DUST, PALE, 0.75, 0.12) },
  ],
  dust_landing: [
    { sprite: 'dust', n: 10, life: [1.3, 2.8], size: [0.9, 3.1], speed: [4, 8.5], dir: 'disc', spread: 0.2, drag: 2.8, wind: 0.6, grav: -0.1, radius: 0.9, height: 0.3, color: puff(DUST, PALE, 0.95) },
    { sprite: 'debris', n: 3, life: [0.5, 1], size: [0.07, 0.07], speed: [3, 7], dir: 'up', spread: 0.8, grav: 9.8, spin: 8, radius: 0.8, height: 0.1, color: CHIP(CLOD) },
  ],
  rotor_wash: [
    { sprite: 'dust', n: 2.6, life: [0.9, 1.9], size: [1.3, 4.4], speed: [10, 17], dir: 'disc', spread: 0.15, drag: 1.7, wind: 0.4, grav: -0.2, radius: 4.5, height: 0.5, color: puff(DUST, PALE, 0.8, 0.14) },
  ],
  exhaust: [
    { sprite: 'puff', n: 1, life: [0.6, 1.4], size: [0.14, 0.85], speed: [1, 2.4], dir: 'up', spread: 0.3, drag: 1.6, wind: 0.8, grav: -0.8, color: puff(0x33302c, 0x5e5a54, 0.3) },
  ],
  tree_fall: [
    { sprite: 'dust', n: 6, life: [1.4, 3], size: [0.8, 3], speed: [2.5, 6], dir: 'disc', spread: 0.4, drag: 2.3, wind: 0.6, radius: 2.6, height: 0.3, color: puff(DUST, PALE, 0.9) },
    // Leaves: light enough that drag wins, so they flutter down after the crash.
    { sprite: 'debris', n: 8, life: [1.4, 2.8], size: [0.12, 0.12], speed: [3, 8], dir: 'up', spread: 0.7, drag: 2.2, wind: 0.5, grav: 4, spin: 6, radius: 2.8, height: 0.8, color: CHIP(0x5c6840) },
  ],

  // ------------------------------------------------------------ signals and water
  // Marks a supply crate, and also serves as an aircraft decoy: a burning star that sinks, trailing thin smoke.
  crate_flare: [
    { sprite: 'flash', n: 1, life: [0.7, 1.5], size: [1.3, 0.7], speed: [0, 1.2], dir: 'up', spread: 0.8, drag: 1.4, grav: 3, color: [[0, 0xffb890, 0.5], [0.5, 0xff6038, 0.36], [1, 0xd83018, 0]], glow: 9 },
    { sprite: 'puff', n: 1, life: [2.4, 4.4], size: [0.3, 1.9], speed: [1.2, 2.4], dir: 'up', spread: 0.2, drag: 0.8, wind: 0.6, grav: -1.4, color: [[0, 0xd06a48, 0], [0.08, 0xc86444, 0.6], [0.5, 0xb87c66, 0.32], [1, 0xa89488, 0]] },
    { sprite: 'ember', n: 0.8, life: [0.4, 0.9], size: [0.1, 0.05], speed: [2, 5], dir: 'hemi', spread: 1, drag: 0.8, grav: 6, color: HOT, glow: 9 },
  ],
  illum_flare: [
    { sprite: 'flash', n: 1, life: [0.1, 0.18], size: [2.4, 1.8], speed: [0, 0.4], dir: 'sphere', spread: 1, color: [[0, 0xfff4dc, 0.8], [1, 0xffdca0, 0]], glow: 10 },
    { sprite: 'puff', n: 0.3, life: [3.5, 6], size: [0.5, 2.4], speed: [0.3, 1], dir: 'up', spread: 0.4, drag: 1, wind: 0.6, grav: -0.5, height: 0.6, color: puff(0xc8c4ba, 0xb0aca4, 0.5) },
    { sprite: 'ember', n: 0.3, life: [0.6, 1.3], size: [0.14, 0.06], speed: [0.5, 2], dir: 'sphere', spread: 1, drag: 0.6, grav: 5, color: [[0, 0xfff4d8, 1], [0.6, 0xffd890, 0.9], [1, 0xe88838, 0]], glow: 10 },
  ],
  water_splash: splash(7, 1.6, 12).map(e => ({ ...e, on: undefined, floor: undefined })),
};

// ---------------------------------------------------------------- checks
const SMALL = 18, SHELL = 60, ARTY = 70;
/** Particles allowed per call on the worst surface. */
const CAP: Record<EffectId, number> = {
  muzzle_small: SMALL, muzzle_tank: SHELL, muzzle_arty: ARTY, missile_launch: SHELL, missile_trail: 2, hit_small: SMALL, hit_metal: SMALL, hit_brick: SMALL,
  explosion_small: 75, explosion_shell: 125, explosion_arty: 250, explosion_bomb: 255, explosion_vehicle: 145, explosion_air: 66, emp: SHELL, mine: 65,
  building_hit: SMALL, building_collapse: 125, smoke_screen: 4, wreck_smoke: 3, fire_ground: 5, fire_building: 4, dust_wheel: 3, dust_landing: SMALL, rotor_wash: 3,
  exhaust: 3, tree_fall: SMALL, crate_flare: 3, illum_flare: 3, water_splash: SMALL,
};
/** Repeated effects: seconds between calls, and the most live particles one source may hold. */
const REPEAT: Partial<Record<EffectId, [number, number]>> = {
  missile_trail: [0.03, 100], smoke_screen: [0.4, 70], wreck_smoke: [0.15, 56], fire_ground: [0.12, 74], fire_building: [0.12, 72], dust_wheel: [0.13, 30], rotor_wash: [0.22, 20], exhaust: [0.15, 10], crate_flare: [0.3, 18], illum_flare: [0.08, 30],
};
/** The set pieces: 3 to 12 layers each on any one surface. */
const BIG: EffectId[] = ['muzzle_tank', 'muzzle_arty', 'explosion_small', 'explosion_shell', 'explosion_arty', 'explosion_bomb', 'explosion_vehicle', 'explosion_air', 'building_collapse', 'emp', 'mine'];
const LONG: EffectId[] = ['explosion_arty', 'explosion_bomb', 'explosion_vehicle', 'building_collapse', 'smoke_screen', 'wreck_smoke', 'fire_ground', 'fire_building', 'illum_flare'];

/** Verifies budgets, layering and value ranges. Returns a list of problems, empty when all is well. */
export const FX_CHECK = (): string[] => {
  const bad: string[] = [], ids = Object.keys(CAP) as EffectId[];
  for (const id of Object.keys(FX)) if (!(id in CAP)) bad.push(`${id}: not a known effect`);
  for (const id of ids) {
    const list = FX[id]; if (!list?.length) { bad.push(`${id}: no emitters`); continue; }
    const most = (f: (e: Emitter) => number) => Math.max(...Object.values(ON).map(b => list.reduce((a, e) => a + (!e.on || e.on & b ? f(e) : 0), 0))), total = most(e => e.n), no = (m: string) => bad.push(`${id}: ${m}`);
    if (total > CAP[id] + 1e-6) no(`${total} particles, limit ${CAP[id]}`);
    if (total < 1 - 1e-6) no(`only ${total} particles`);
    if (BIG.includes(id) && (list.length < 3 || most(() => 1) > 14)) no(`${most(() => 1)} layers, wanted 3 to 14`);
    const rep = REPEAT[id]; if (rep) { const live = list.reduce((a, e) => a + e.n * (e.life[0] + e.life[1]) / 2, 0) / rep[0]; if (live > rep[1]) no(`one source keeps ${live.toFixed(0)} particles alive, limit ${rep[1]}`); if (list.some(e => e.delay)) no('repeated effects must not use delays'); }
    list.forEach((e, i) => {
      const at = (m: string) => no(`layer ${i} (${e.sprite}) ${m}`), rng = (n: string, v: number | undefined, lo: number, hi: number) => { if (v !== undefined && !(v >= lo && v <= hi)) at(`${n} ${v} outside ${lo}..${hi}`); };
      const pair = (n: string, p: [number, number] | undefined, lo: number, hi: number, sorted = true) => { if (!p) return; rng(n, p[0], lo, hi); rng(n, p[1], lo, hi); if (sorted && p[0] > p[1]) at(`${n} is back to front`); };
      if (!(e.n > 0)) at('has no particles');
      pair('life', e.life, 0.03, LONG.includes(id) ? 40 : 13); pair('size', e.size, 0.02, 80, false); pair('speed', e.speed, e.dir === 'fwd' ? -90 : 0, 90); pair('delay', e.delay, 0, 3);
      rng('spread', e.spread, 0, 1); rng('drag', e.drag, 0, 6); rng('wind', e.wind, 0, 1); rng('grav', e.grav, -6, 12); rng('radius', e.radius, 0, 12); rng('height', e.height, -4, 8); rng('spin', e.spin, 0, 12); rng('soot', e.soot, 0, 1); rng('bounce', e.bounce, 0, 0.6); if (e.trail && (e.trail.trail || !(e.every! >= 0.04))) at('has a bad trail');
      if (e.wind && !(e.drag && e.drag >= 0.5)) at('is carried by the wind but has too little drag to settle');
      if (e.sprite === 'flash') rng('flash glow', e.glow ?? 0, REPEAT[id] ? 0.5 : 9, 30) /* the soft light round a steady fire is dim on purpose */; else if (e.sprite === 'fire' || e.sprite === 'flame') rng('fire glow', e.glow ?? 0, 3, 8); else if (e.sprite === 'spark' || e.sprite === 'ember') rng('spark glow', e.glow ?? 0, 3, 10); else if (e.glow) at('should be lit by the sun, not glow');
      const k = e.color; if (k.length < 2 || k[0][0] !== 0 || k[k.length - 1][0] !== 1) at('colour keys must run from 0 to 1'); if (k[k.length - 1][2] !== 0) at('must fade to nothing');
      k.forEach((c, j) => { rng('alpha', c[2], 0, 1); if (!Number.isInteger(c[1]) || c[1] < 0 || c[1] > 0xffffff) at('bad colour'); if (j && c[0] <= k[j - 1][0]) at('colour keys out of order'); });
    });
  }
  return bad;
};
