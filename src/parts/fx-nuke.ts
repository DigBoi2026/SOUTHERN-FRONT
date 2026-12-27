// The nuclear detonation. Under fifty seconds, in the order it would really happen: light, silence, heat, blast,
// the climb, then ash. Nothing here cheers. The player should be sorry they looked.
import type { Emitter, NukeFrame } from '../render/fxtypes';

/** Seconds the event drives the picture. Particles still alive at the end drift apart over the next ten or so. */
export const NUKE_SECONDS = 48;

/**
 * Radio lines. Entries 0-6 are read at 20, 15, 10, 5, 3, 2 and 1 seconds before detonation.
 * Entries from 7 on come afterwards, in order, with long gaps, once the sound has come back.
 */
export const NUKE_WARNING: string[] = [
  'All stations, this is Zero. Nuclear release is confirmed. Twenty seconds. Get below ground if you can.',
  'Fifteen. Leave the gear. Leave the vehicles if there\'s a ditch closer.',
  'Ten seconds. Face down, mouth open, cover your neck.',
  'Five. Eyes shut. Don\'t look at it.',
  'Three.',
  'Two.',
  'One.',
  'Any station, this is Zero. Radio check.',
  'Any station, any station, this is Zero. If you can\'t talk, just key the handset.',
  'Zero, Two-One. We\'re here. Some of us are here.',
  'Copy, Two-One. Good to hear you. Stay out of the ash. Cover your water.',
  'Zero, there were people in there this morning.',
  'Yeah. I know, mate. Start at the edge and work in. Anyone you find.',
];

// ---------------------------------------------------------------- shape of the cloud
const clamp01 = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x;
const ss = (a: number, b: number, x: number) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Piecewise-linear curve through [time, value] keys, eased between them. */
const curve = (keys: readonly (readonly [number, number])[], t: number): number => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], ss(keys[i - 1][0], keys[i][0], t));
  return keys[keys.length - 1][1];
};
/** Deterministic 0..1 noise for the fixed layout (billows, fire sites). */
const h1 = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

const RISE = 7.5, TOP = 186;                                         // the buoyant cap slows exponentially, so particle drag 1/RISE rides along with it
const capY = (t: number) => 14 + TOP * (1 - Math.exp(-t / RISE));     // height of the vortex ring's centre
const capV = (t: number) => TOP / RISE * Math.exp(-t / RISE);
const capR = (t: number) => 15 + 58 * (1 - Math.exp(-t / 10));        // ring radius
const capA = (t: number) => 15 + 14 * (1 - Math.exp(-t / 8));         // tube radius
const roll = (t: number) => 5.2 * (1 - Math.exp(-t / 6));             // angle the ring has rolled through, radians
const rollV = (t: number) => 5.2 / 6 * Math.exp(-t / 6);
const shockR = (t: number) => 160 * t + 34 * (1 - Math.exp(-t * 7));  // strong shock leaves faster, settles at 160 m/s
const surgeR = (t: number) => 24 + 150 * (1 - Math.exp(-t / 6.5));    // base surge crawls out behind it

// ---------------------------------------------------------------- emitters (fixed objects, the renderer caches by identity)
type Hex = number;
const mixHex = (a: Hex, b: Hex, k: number): Hex => { const f = (s: number) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, clamp01(k))) << s; return f(16) | f(8) | f(0); };
const BAND = 1.25, BANDS = Math.ceil(NUKE_SECONDS / BAND), LV = 5;    // cap emitters change with time and with position around the tube
const CAP: Emitter[][] = [], CROWN: Emitter[] = [], HEART: Emitter[] = [], STEM: Emitter[] = [], STEMFIRE: Emitter[] = [];
for (let b = 0; b < BANDS; b++) {
  const t = (b + 0.5) * BAND, cool = ss(2, 22, t), old = ss(32, 44, t), v = capV(t), u = rollV(t) * capA(t), g = 1 - Math.exp(-t / 7);
  const skin = mixHex(mixHex(0x7d4a30, 0x745440, ss(2, 10, t)), 0x655244, ss(9, 26, t)), pale = mixHex(skin, 0xb09a84, 0.4), dark = mixHex(skin, 0x2c2320, 0.5);
  const life: [number, number] = [lerp(3.4, 7, old), lerp(5, 13, old)], size: [number, number] = [lerp(8, 16, g), lerp(17, 29, g) * lerp(1, 1.35, old)], A = lerp(0.88, 0.5, old), wind = lerp(0.04, 0.25, old), drag = 1 / RISE;
  const row: Emitter[] = [];
  for (let k = 0; k < LV; k++) {                                       // 0 = inner wall, climbing; LV-1 = outer wall, sinking
    const c = k / (LV - 1) * 2 - 1, w = v - c * u, col = k < 2 ? mixHex(dark, 0x7a3218, 0.55 * (1 - cool)) : k === 2 ? skin : mixHex(skin, pale, (k - 2) / 2);
    row.push({ sprite: 'puff', n: 1, life, size, speed: [w * 0.92, w * 1.06], dir: 'up', spread: 0.05, drag, wind, spin: 0.22, color: [[0, col, 0], [0.14, col, A], [0.6, mixHex(col, 0x64544a, 0.35), A * 0.85], [1, 0x5a544f, 0]] });
  }
  CAP.push(row);
  CROWN.push({ sprite: 'puff', n: 1, life, size: [size[0] * 1.15, size[1] * 1.15], speed: [v * 0.95, v * 1.1], dir: 'up', spread: 0.05, drag, wind, spin: 0.18, color: [[0, pale, 0], [0.16, pale, A * 0.9], [0.65, skin, A * 0.75], [1, 0x5f5954, 0]] });
  const heat = 1 - ss(3, 27, t), hot = mixHex(0xd84a10, 0xffa040, heat);
  HEART.push({ sprite: 'fire', n: 1, life: [1.6, 3], size: [lerp(8, 9, g), lerp(15, 16, g)], speed: [v - u * 0.5, v + u * 0.6], dir: 'up', spread: 0.08, drag, spin: 0.5, glow: 1 + 7.5 * heat * heat, color: [[0, hot, 0], [0.2, hot, 0.85 * Math.sqrt(heat)], [0.6, mixHex(hot, 0xc03008, 0.5), 0.6 * Math.sqrt(heat)], [1, 0x5a1006, 0]] });
  const sv = 7 + v * 0.55, mud = mixHex(0x6b4c36, 0x655244, ss(4, 22, t));
  STEM.push({ sprite: 'puff', n: 1, life: [lerp(3, 6, old), lerp(5, 11, old)], size: [6.5, lerp(12, 17, old)], speed: [sv * 0.7, sv * 1.25], dir: 'up', spread: 0.07, drag: 0.1, wind: lerp(0.05, 0.25, old), spin: 0.45, color: [[0, mixHex(mud, 0x2c211a, 0.35), 0], [0.15, mud, A * 0.92], [0.6, mud, A * 0.75], [1, 0x5e5750, 0]] });
  STEMFIRE.push({ sprite: 'fire', n: 1, life: [1, 2.2], size: [5, 10], speed: [sv, sv * 1.6], dir: 'up', spread: 0.1, spin: 0.7, glow: 0.6 + 5.5 * heat * heat, color: [[0, hot, 0], [0.25, hot, 0.7 * heat], [1, 0x6a1406, 0]] });
}
const FLASH: Emitter = { sprite: 'flash', n: 1, life: [1.5, 1.8], size: [80, 120], speed: [0, 0], dir: 'up', spread: 0, glow: 26, spin: 0, color: [[0, 0xffffff, 1], [0.3, 0xffe2b0, 0.8], [1, 0xff7a24, 0]] };
const BALL: Emitter = { sprite: 'fire', n: 1, life: [2.2, 4.6], size: [13, 25], speed: [4, 15], dir: 'sphere', spread: 1, grav: -4.5, drag: 0.6, spin: 0.5, glow: 11, color: [[0, 0xfff4dc, 1], [0.35, 0xffb050, 0.95], [0.7, 0xee6418, 0.7], [1, 0x8a2c08, 0]] };
const BALLSKIN: Emitter = { sprite: 'puff', n: 1, life: [3, 5], size: [10, 23], speed: [6, 15], dir: 'hemi', spread: 1, grav: -4.5, drag: 0.6, spin: 0.4, delay: [0, 0], color: [[0, 0x6e2a14, 0], [0.35, 0x74402a, 0.55], [1, 0x5a4c42, 0]] };
const RING: Emitter = { sprite: 'ring', n: 1, life: [1.3, 1.3], size: [20, 210], speed: [0, 0], dir: 'up', spread: 0, glow: 2.4, spin: 0, color: [[0, 0xffd9a0, 0.9], [0.5, 0xff9a4a, 0.4], [1, 0xb0522a, 0]] };
const FRONT: Emitter = { sprite: 'dust', n: 1, life: [1.5, 3.4], size: [5, 13], speed: [2, 8], dir: 'up', spread: 0.45, drag: 0.9, wind: 0.15, spin: 0.5, color: [[0, 0xb39a7c, 0], [0.1, 0xb39a7c, 0.85], [0.5, 0x9c8871, 0.4], [1, 0x8d8073, 0]] };
const SURGE: Emitter = { sprite: 'puff', n: 1, life: [4.5, 8.5], size: [6, 19], speed: [0.6, 2.6], dir: 'up', spread: 0.8, drag: 0.35, wind: 0.12, spin: 0.35, color: [[0, 0x8f7558, 0], [0.12, 0x8f7558, 0.7], [0.5, 0x7b6a58, 0.45], [1, 0x6b625a, 0]] };
const VAPOUR: Emitter = { sprite: 'puff', n: 1, life: [1.6, 2.8], size: [7, 13], speed: [3, 7], dir: 'up', spread: 0.2, drag: 0.4, spin: 0.15, color: [[0, 0xe8e2da, 0], [0.3, 0xe8e2da, 0.3], [1, 0xd8d0c8, 0]] };
const EJECTA: Emitter = { sprite: 'ember', n: 1, life: [3, 6.5], size: [0.9, 0.25], speed: [28, 72], dir: 'hemi', spread: 1, grav: 9.8, drag: 0.12, glow: 7, color: [[0, 0xffd090, 1], [0.5, 0xff7a28, 0.9], [1, 0x8a1a06, 0]] };
const CLODS: Emitter = { sprite: 'debris', n: 1, life: [3, 6], size: [0.9, 0.7], speed: [20, 55], dir: 'hemi', spread: 1, grav: 9.8, drag: 0.1, spin: 5, color: [[0, 0x3a2e24, 1], [0.85, 0x3a2e24, 1], [1, 0x3a2e24, 0]] };
const SF_FIRE: Emitter = { sprite: 'fire', n: 1, life: [0.6, 1.4], size: [3.4, 1.3], speed: [2.5, 6], dir: 'up', spread: 0.28, grav: -1.5, wind: 0.5, radius: 2.4, height: 0.8, spin: 1.2, glow: 4.5, color: [[0, 0xffc060, 0], [0.15, 0xffa040, 0.9], [0.6, 0xe85a18, 0.7], [1, 0x7a1c08, 0]] };
const SF_SMOKE: Emitter = { sprite: 'puff', n: 1, life: [4.5, 7], size: [2.6, 9], speed: [5.5, 7.5], dir: 'up', spread: 0.07, drag: 0.14, wind: 0.35, radius: 1.8, height: 3.5, spin: 0.4, color: [[0, 0x2a2421, 0], [0.1, 0x2e2622, 0.6], [0.5, 0x40372f, 0.34], [1, 0x4a4643, 0]] };
const SF_EMBER: Emitter = { sprite: 'ember', n: 1, life: [1.6, 3.6], size: [0.2, 0.08], speed: [3, 8], dir: 'up', spread: 0.5, grav: -0.8, drag: 0.5, wind: 0.8, radius: 2, height: 1.5, glow: 6, color: [[0, 0xffb050, 1], [0.7, 0xff5a18, 0.8], [1, 0x801404, 0]] };
// Terminal speed = grav / drag, about 3 m/s. The renderer lets anything with gravity settle on the ground, so the flakes lie there.
const FLAKE: Emitter = { sprite: 'ember', n: 1, life: [9, 15], size: [0.34, 0.3], speed: [0.5, 2.5], dir: 'sphere', spread: 1, grav: 2.4, drag: 0.8, wind: 0.5, color: [[0, 0xb9b2ab, 0], [0.08, 0xb9b2ab, 0.9], [0.85, 0x9c958f, 0.85], [1, 0x8c8680, 0]] };
const CINDER: Emitter = { ...FLAKE, life: [6, 10], size: [0.22, 0.12], glow: 3, color: [[0, 0xff8a3a, 0], [0.1, 0xff7a2a, 0.9], [0.5, 0xd0380c, 0.6], [1, 0x5a1206, 0]] };
const PALL: Emitter = { sprite: 'dust', n: 1, life: [7, 11], size: [18, 32], speed: [-1.2, -0.3], dir: 'up', spread: 0.2, wind: 0.2, spin: 0.08, color: [[0, 0x6f6963, 0], [0.35, 0x6f6963, 0.2], [0.7, 0x67615c, 0.17], [1, 0x67615c, 0]] };

// ---------------------------------------------------------------- fixed layout
const GOLD = 2.399963, N_BILLOW = 64, N_SITE = 26;
interface Billow { s: number; c: number; phase: number; wide: number }
const BILLOWS: Billow[] = Array.from({ length: N_BILLOW }, (_, i) => ({ s: Math.sin(i * GOLD), c: Math.cos(i * GOLD), phase: h1(i, 1) * Math.PI * 2, wide: 0.86 + h1(i, 2) * 0.3 }));
interface Site { x: number; z: number; at: number; big: number }
const SITES: Site[] = Array.from({ length: N_SITE }, (_, i) => { const r = 52 + 168 * Math.sqrt((i + 0.5) / N_SITE), a = i * GOLD + h1(i, 3) * 0.9; return { x: Math.cos(a) * r, z: Math.sin(a) * r, at: r / 160 + 1.4 + h1(i, 4) * 6, big: 0.6 + h1(i, 5) * 0.8 }; });

// ---------------------------------------------------------------- particles
/**
 * Call every frame with the seconds since detonation. Positions are metres from ground zero.
 * Every stream is rate x lifetime bounded, so the live total stays under 2600.
 */
export function nukeEmit(t: number, dt: number, r: () => number, spawn: (e: Emitter, x: number, y: number, z: number, count: number) => void): void {
  if (!(dt > 0) || t <= 0 || t - dt >= NUKE_SECONDS) return;
  const d = Math.min(dt, 0.2), many = (rate: number) => { const n = rate * d, f = Math.floor(n); return f + (r() < n - f ? 1 : 0); }, at = (T: number) => t - dt < T && t >= T;
  const band = Math.min(BANDS - 1, Math.floor(t / BAND)), fade = 1 - ss(37, 48, t);

  // Fireball. Most of it hides behind the white, so that the first thing you see is something already enormous.
  if (at(0.001)) { spawn(FLASH, 0, 26, 0, 2); spawn(RING, 0, 2.5, 0, 1); }
  if (at(0.12)) { for (let i = 0; i < 90; i++) { const a = r() * 6.2832, q = Math.sqrt(r()) * 17; spawn(BALL, Math.cos(a) * q, 8 + r() * 20, Math.sin(a) * q, 1); } spawn(EJECTA, 0, 6, 0, 110); spawn(CLODS, 0, 4, 0, 90); }
  if (at(0.6)) for (let i = 0; i < 50; i++) { const a = r() * 6.2832, q = 10 + r() * 16; spawn(BALLSKIN, Math.cos(a) * q, 8 + r() * 26, Math.sin(a) * q, 1); }

  // Blast front: a wall of torn-up dust that keeps pace with the shock distortion.
  if (t < 2.7) for (let i = many(230); i > 0; i--) { const R = shockR(t - r() * d), a = r() * 6.2832; spawn(FRONT, Math.cos(a) * R, 2 + r() * 5, Math.sin(a) * R, 1); }

  // Base surge rolling outward from the foot of the stem.
  if (t > 0.5 && t < 17) for (let i = many(38 * (1 - ss(11, 17, t))); i > 0; i--) { const R = surgeR(t) * (0.72 + 0.3 * Math.sqrt(r())), a = r() * 6.2832; spawn(SURGE, Math.cos(a) * R, 3 + r() * 5, Math.sin(a) * R, 1); }

  // The cap: a vortex ring. Each billow keeps its bearing and is carried round the tube, up the middle and down the outside.
  if (t > 0.7) {
    const H = capY(t), R = capR(t), A = capA(t), w = roll(t), row = CAP[band], thin = lerp(1, 0.42, ss(32, 40, t)) * fade;
    for (let i = many(122 * thin * ss(0.7, 2, t)); i > 0; i--) {
      const b = BILLOWS[Math.min(N_BILLOW - 1, Math.floor(r() * N_BILLOW))], f = b.phase - w + (r() - 0.5) * 0.3, cf = Math.cos(f), sf = Math.sin(f), q = (R + cf * A * b.wide) * (0.97 + r() * 0.06);
      spawn(row[Math.min(LV - 1, Math.floor((cf + 1) * 0.5 * LV))], b.s * q, H + sf * A * (sf < 0 ? 0.62 : 0.9), b.c * q, 1);
    }
    for (let i = many(17 * thin); i > 0; i--) { const q = Math.sqrt(r()) * R, a = r() * 6.2832; spawn(CROWN[band], Math.cos(a) * q, H + A * (0.75 - 0.25 * (q / R)), Math.sin(a) * q, 1); }
    // Fire still turning over inside it, seen through the gaps for as long as it lasts.
    if (t < 28) for (let i = many(92 * (1 - ss(15, 28, t))); i > 0; i--) { const a = r() * 6.2832, k = r(), q = R * (0.3 + 0.95 * k); spawn(HEART[band], Math.cos(a) * q, H - A * (0.2 + 0.55 * Math.sin(k * 3.1) + 0.12 * r()), Math.sin(a) * q, 1); }
    // Condensation skirts, forming and gone again.
    if (t > 2.6 && t < 10) for (let i = many(30 * ss(2.6, 4, t) * (1 - ss(7.5, 10, t))); i > 0; i--) { const k = r() < 0.6 ? 0 : 1, a = r() * 6.2832, q = (k ? 0.62 : 0.95) * R + 10 + r() * 6; spawn(VAPOUR, Math.cos(a) * q, H * (k ? 0.5 : 0.7), Math.sin(a) * q, 1); }

    // Stem: sucked up from the ground, flared at the foot, pinched, then opening into the cap.
    const top = Math.max(8, H - A * 0.35), dens = 26 + 46 * clamp01(top / 170);
    const place = (e: Emitter, tight: number) => { const y = top * Math.pow(r(), 1.12), k = y / top, q = (9 + 21 * Math.exp(-y / 13) + 11 * k * k * k) * tight * Math.sqrt(r()), a = r() * 6.2832; spawn(e, Math.cos(a) * q, 2 + y, Math.sin(a) * q, 1); };
    for (let i = many(dens * lerp(1, 0.45, ss(30, 40, t)) * fade); i > 0; i--) place(STEM[band], 1);
    if (t < 20) for (let i = many(34 * (1 - ss(7, 20, t))); i > 0; i--) place(STEMFIRE[band], 0.95);
  }

  // Secondary fires, lit by the flash and fanned by the blast. They outlast the spectacle.
  for (const s of SITES) {
    if (t < s.at) continue;
    const g = ss(s.at, s.at + 4, t) * s.big * lerp(1, 0.25, ss(38, 48, t)); let n = many(4.2 * g); if (n) spawn(SF_FIRE, s.x, 0, s.z, n);
    n = many(2 * g); if (n) spawn(SF_SMOKE, s.x, 0, s.z, n); n = many(0.9 * g); if (n) spawn(SF_EMBER, s.x, 0, s.z, n);
  }

  // Ash, last and longest. It falls on everybody.
  if (t > 8) {
    const k = ss(8, 17, t) * (1 - ss(41, 48, t));
    for (let i = many(88 * k); i > 0; i--) { const q = Math.sqrt(r()) * 235, a = r() * 6.2832; spawn(r() < 0.12 && t < 30 ? CINDER : FLAKE, Math.cos(a) * q, 12 + r() * 34, Math.sin(a) * q, 1); }
    for (let i = many(5 * k); i > 0; i--) { const q = Math.sqrt(r()) * 230, a = r() * 6.2832; spawn(PALL, Math.cos(a) * q, 14 + r() * 40, Math.sin(a) * q, 1); }
  }
}

// ---------------------------------------------------------------- light, eye and ear
// One double pulse, as a real fireball gives: the shock front briefly blinds the light behind it. A single shallow dip, not a flicker.
const WHITE = [[0, 1], [0.07, 1], [0.15, 0.86], [0.3, 1], [0.75, 1], [1.35, 0.5], [2.4, 0.1], [4, 0]] as const;
const EXPOSURE = [[0, 1], [0.5, 0.18], [2.4, 0.2], [6, 0.42], [13, 0.62], [22, 0.6], [37, 0.66], [48, 1]] as const;
const MUFFLED = [[0, 0.9], [0.1, 1], [5, 1], [12, 0.72], [24, 0.38], [38, 0.1], [48, 0]] as const;
const SKYMIX = [[0, 0], [0.4, 1], [6, 0.98], [18, 0.96], [37, 0.93], [48, 0]] as const;
// Ground shock arrives first and small, then the air blast, then a long tremor.
const SHAKE = [[0, 0], [0.25, 0.3], [0.8, 0.35], [1.3, 1], [2.3, 0.85], [4, 0.4], [9, 0.16], [20, 0.05], [30, 0]] as const;
const LIGHT = [[0, 60], [3.5, 60], [8, 34], [15, 15], [24, 6], [36, 1.6], [48, 0]] as const;
const LIGHT_COL: readonly (readonly [number, Hex])[] = [[0, 0xfff6e6], [1.5, 0xffd9a0], [4, 0xff9a48], [10, 0xff7426], [20, 0xe64e14], [48, 0xb03408]];
const SKY: readonly (readonly [number, number, number, number])[] = [[0, 3, 2.7, 2.2], [1.5, 2.6, 1.7, 0.85], [4, 1.9, 0.82, 0.27], [10, 1.05, 0.41, 0.13], [18, 0.62, 0.25, 0.095], [27, 0.3, 0.155, 0.085], [37, 0.17, 0.125, 0.095], [48, 0.2, 0.18, 0.16]];

const idle = (): NukeFrame => ({ white: 0, exposure: 1, shock: 0, shake: 0, lightIntensity: 0, lightColor: 0xb03408, lightHeight: 60, skyTint: [0.2, 0.18, 0.16], skyMix: 0, muffled: 0 });

/** Screen, light and sound state t seconds after detonation. Neutral before 0 and from NUKE_SECONDS on. */
export function nukeFrame(t: number): NukeFrame {
  if (!(t >= 0) || t >= NUKE_SECONDS) return idle();
  let c = 0; while (c < LIGHT_COL.length - 2 && t >= LIGHT_COL[c + 1][0]) c++;
  let s = 0; while (s < SKY.length - 2 && t >= SKY[s + 1][0]) s++;
  const A = SKY[s], B = SKY[s + 1], k = clamp01((t - A[0]) / (B[0] - A[0])), R = shockR(t);
  // The afterglow breathes slowly as the ring turns over; two slow sines, so nothing strobes.
  const breathe = 1 + 0.07 * ss(4, 8, t) * (Math.sin(t * 1.7) + 0.6 * Math.sin(t * 2.9 + 1));
  return {
    white: curve(WHITE, t), exposure: curve(EXPOSURE, t), shock: R < 900 ? R : 0, shake: curve(SHAKE, t),
    lightIntensity: curve(LIGHT, t) * breathe, lightColor: mixHex(LIGHT_COL[c][1], LIGHT_COL[c + 1][1], (t - LIGHT_COL[c][0]) / (LIGHT_COL[c + 1][0] - LIGHT_COL[c][0])), lightHeight: 24 + 56 * (1 - Math.exp(-t / 9)),
    skyTint: [lerp(A[1], B[1], k), lerp(A[2], B[2], k), lerp(A[3], B[3], k)], skyMix: curve(SKYMIX, t), muffled: curve(MUFFLED, t),
  };
}
