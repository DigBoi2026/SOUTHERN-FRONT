// The Golem's weight and its arrival: what each footfall does to the ground, the ears and the camera, and the armoured shell it rides down from orbit in.
// Drawing and sound only. The rules land it (sim/guided.ts) and render/stride.ts moves its legs; this listens to both.
import { Geo, MAT } from '../render/kit';
import type { Emitter } from '../render/fxtypes';
import type { Batch, ViewApi } from '../render/extview';
import type { Stride } from '../render/stride';
import type { Ext } from '../sim/ext';
import type { World } from '../sim/world';
import { S as SURF } from '../sim/maps';
import { cellAt, clamp, dist, smooth, SIZE } from '../sim/core';
import { WALKER } from '../sim/sides';
import { SFX_KIT } from './a-sfx';

const PRINTS = 140, KEPT = 90, SHELLS = 4, R = 2.75, HIGH = 6.3;
/** seconds after the slam: the shell stands and ticks, bursts, lies flat, and the machine is up. */
const SHUT = 0.95, FLAT = 1.4, UP0 = 1.15, UP1 = 3.3, FROM = 2.4, FAST = 230;

/** What a foot leaves: one splayed hollow, the length of the reach in each direction round it, with crumbled earth pushed up about the edge. */
const print = () => { const g = new Geo(), N = 44, toes: [a: number, l: number, w: number][] = [[0, 1.3, 0.24], [0.62, 1.12, 0.21], [-0.62, 1.12, 0.21], [Math.PI, 0.88, 0.22]], reach = (a: number) => { let r = 0.52; for (const [b, l, w] of toes) { const d = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); if (d < 1.3) r = Math.max(r, Math.min(l - d * d * 1.5, w / Math.max(0.05, Math.sin(d)))); } return r; }, P = (i: number, out: number, y: number): [number, number, number] => { const a = (i / N) * Math.PI * 2, r = reach(a) + out; return [Math.sin(a) * r, y, Math.cos(a) * r]; }, lump = (i: number) => Math.abs(Math.sin(i * 2.7) + Math.sin(i * 1.3)) * 0.5;
  for (let i = 0; i < N; i++) { const j = (i + 1) % N, h = (k: number) => 0.045 + 0.05 * lump(k), o = (k: number) => 0.17 + 0.12 * lump(k + 5); g.mat(MAT.FLAT, 0x3a3021).tri([0, 0.02, 0], P(i, 0, 0.02), P(j, 0, 0.02)).mat(MAT.FLAT, 0x4c3f2a).quad(P(i, 0, 0.02), P(i, 0.07, h(i)), P(j, 0.07, h(j)), P(j, 0, 0.02)).mat(MAT.FLAT, 0x564932).quad(P(i, 0.07, h(i)), P(i, o(i), -0.05), P(j, o(j), -0.05), P(j, 0.07, h(j))); } return g; };
/** One of the four staves of the shell, hinged at its own foot. +Z is out. */
const stave = () => { const g = new Geo(), T = Math.tan(Math.PI / 4) * 0.985, rows: [y: number, r: number][] = [[0, R], [1.6, R + 0.12], [4.2, R - 0.12], [HIGH - 0.7, R - 0.75], [HIGH, R - 1.55]], at = (k: number, e: number, d: number): [number, number, number] => [e * (rows[k][1] - d) * T, rows[k][0], rows[k][1] - d - R];
  for (let k = 0; k < rows.length - 1; k++) { const a = (e: number, d: number) => at(k, e, d), b = (e: number, d: number) => at(k + 1, e, d), c = 0.72; g.mat(MAT.PAINT, k === 1 ? 0x5f6468 : 0x4b5054);
    const O = (q: (e: number, d: number) => [number, number, number]) => [q(-c, 0), q(c, 0), q(1, 0.62), q(1, 0.86), q(c, 0.2), q(-c, 0.2), q(-1, 0.86), q(-1, 0.62)], lo = O(a), hi = O(b); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; if (i === 3 || i === 4 || i === 5) g.mat(MAT.METAL, 0x232527); else g.mat(MAT.PAINT, k === 1 ? 0x5f6468 : 0x4b5054); g.quad(lo[i], lo[j], hi[j], hi[i]); } }
  g.mat(MAT.METAL, 0x2b2d2f).box(0, 0.32, 0.16, 3.0, 0.5, 0.26, { bevel: 0.06 }).box(0, 2.9, 0.12, 0.5, 2.3, 0.16, { bevel: 0.04, rx: -0.07 }).box(-1.35, 2.7, 0.02, 0.22, 3, 0.2).box(1.35, 2.7, 0.02, 0.22, 3, 0.2); g.mat(MAT.FLAT, 0xe0672a).box(0, 1.72, 0.17, 2.2, 0.14, 0.05); g.mat(MAT.LIGHT, 0xff7a30).box(0, 0.62, 0.24, 2.3, 0.07, 0.05); for (const e of [1, -1]) g.mat(MAT.METAL, 0x34383c).cyl(e * 0.95, 3.4, -0.26, 0.07, 0.07, 3.2, 'y', 6); return g; };
const cap = () => new Geo().mat(MAT.METAL, 0x2b2d2f).cyl(0, 0.05, 0, 1.75, 2.5, 0.7, 'y', 12).mat(MAT.LIGHT, 0xff8a3c).cyl(0, -0.32, 0, 1.3, 1.75, 0.08, 'y', 12);
const lid = () => new Geo().mat(MAT.PAINT, 0x5f6468).cyl(0, 0.2, 0, 1.35, 0.55, 0.55, 'y', 8).mat(MAT.METAL, 0x2b2d2f).cyl(0, -0.08, 0, 1.4, 1.4, 0.12, 'y', 8).cyl(0, 0.62, 0, 0.3, 0.22, 0.4, 'y', 8);

export const fx: Record<string, Emitter[]> = {
  x_walk_step: [
    { sprite: 'dust', n: 9, life: [0.7, 1.7], size: [0.5, 2.3], speed: [2.5, 6], dir: 'disc', spread: 0.2, drag: 3, wind: 0.5, radius: 0.6, floor: true, earth: 0.85, color: [[0, 0xa38e6c, 0], [0.12, 0xa38e6c, 0.6], [1, 0xb4a488, 0]] },
    { sprite: 'debris', n: 6, life: [0.4, 0.9], size: [0.13, 0.13], speed: [2, 6], dir: 'hemi', spread: 0.8, grav: 9.8, spin: 9, bounce: 0.2, earth: 0.8, radius: 0.7, color: [[0, 0x4a3c2c, 1], [0.85, 0x4a3c2c, 1], [1, 0x4a3c2c, 0]] },
  ],
  x_walk_hard: [
    { sprite: 'dust', n: 5, life: [0.5, 1.1], size: [0.4, 1.5], speed: [2.5, 6], dir: 'disc', spread: 0.15, drag: 3.4, wind: 0.5, radius: 0.6, floor: true, color: [[0, 0x9a968e, 0], [0.12, 0x9a968e, 0.4], [1, 0xa8a49c, 0]] },
    { sprite: 'debris', n: 5, life: [0.3, 0.8], size: [0.09, 0.09], speed: [2, 6], dir: 'hemi', spread: 0.8, grav: 9.8, spin: 9, bounce: 0.35, radius: 0.7, color: [[0, 0x55534f, 1], [0.85, 0x55534f, 1], [1, 0x55534f, 0]] },
  ],
  x_walk_wet: [{ sprite: 'dust', n: 12, life: [0.4, 0.85], size: [0.2, 0.9], speed: [3, 6.5], dir: 'hemi', spread: 0.7, drag: 1.2, grav: 8, radius: 0.6, floor: true, color: [[0, 0xb4bec0, 0.5], [1, 0xa8b2b2, 0]] }],
  x_walk_burn: [
    { sprite: 'fire', n: 6, life: [0.2, 0.5], size: [3.4, 1.2], speed: [6, 18], dir: 'up', spread: 0.25, radius: 1.6, color: [[0, 0xffffff, 1], [0.35, 0xffa850, 0.9], [1, 0xc03808, 0]], glow: 12 },
    { sprite: 'puff', n: 2, life: [1.6, 3.2], size: [2.4, 7], speed: [1, 4], dir: 'up', spread: 0.5, drag: 1, wind: 1, radius: 1.4, color: [[0, 0x4a423c, 0], [0.1, 0x4a423c, 0.6], [1, 0x807870, 0]] },
  ],
  x_walk_slam: [
    { sprite: 'dust', n: 46, life: [1.6, 4], size: [2.4, 9], speed: [16, 38], dir: 'disc', spread: 0.18, drag: 2.5, wind: 0.5, floor: true, earth: 0.75, color: [[0, 0xb8a27a, 0.4], [0.1, 0xb8a27a, 0.95], [1, 0xc8b894, 0]] },
    { sprite: 'debris', n: 46, life: [1.6, 3.4], size: [0.5, 0.5], speed: [12, 34], dir: 'hemi', spread: 0.75, grav: 9.8, spin: 9, bounce: 0.15, earth: 0.85, color: [[0, 0x4a3c2c, 1], [0.85, 0x4a3c2c, 1], [1, 0x4a3c2c, 0]] },
    { sprite: 'dust', n: 16, life: [1.4, 3], size: [1.6, 5], speed: [12, 26], dir: 'up', spread: 0.4, grav: 7, drag: 1, earth: 0.85, radius: 2, color: [[0, 0x6a5438, 0.95], [1, 0x8a7454, 0]] },
    { sprite: 'ring', n: 1, life: [0.36, 0.42], size: [3, 26], speed: [0, 0], dir: 'up', spread: 0, floor: true, color: [[0, 0xe8dcc0, 0.6], [1, 0xe8dcc0, 0]] },
    { sprite: 'flash', n: 1, life: [0.1, 0.15], size: [10, 15], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffffff, 1], [1, 0xff8040, 0]], glow: 14 },
  ],
  x_walk_open: [
    { sprite: 'spark', n: 26, life: [0.2, 0.8], size: [0.36, 0.12], speed: [8, 22], dir: 'hemi', spread: 1, grav: 9.8, bounce: 0.4, radius: 1.6, height: 4, color: [[0, 0xffffff, 1], [0.4, 0xffb050, 1], [1, 0xc04008, 0]], glow: 11 },
    { sprite: 'puff', n: 14, life: [0.8, 2.2], size: [1.2, 4.2], speed: [4, 11], dir: 'sphere', spread: 1, drag: 2.4, wind: 0.8, radius: 1.8, height: 2.5, color: [[0, 0xd8d8d4, 0], [0.12, 0xd8d8d4, 0.55], [1, 0xc8c8c4, 0]] },
  ],
  x_walk_vent: [{ sprite: 'puff', n: 2, life: [0.5, 1.2], size: [0.4, 1.9], speed: [2, 5], dir: 'up', spread: 0.5, drag: 2, wind: 0.9, radius: 0.4, color: [[0, 0xe0e0dc, 0], [0.15, 0xe0e0dc, 0.4], [1, 0xd0d0cc, 0]] }],
};

const { Take, glide, ad, flat, smooth: sm, LP, BP, HP } = SFX_KIT;
export const sounds: Record<string, (sr: number, r: () => number) => Float32Array> = {
  /** tonnes of steel coming down on dirt: the thump, the plates of the foot closing, the joints taking it, gravel */
  x_walk_step: (sr, r) => { const k = new Take(sr, r, 1.1), v = k.u(0.92, 1.08); k.blast(0.004, 0.007, 0.9).osc(0, 0.5, glide(88 * v, 31, 0.05), ad(0.003, 0.13, 1.5)).noise(0, 0.4, LP, 0.8, glide(620, 130, 0.05), ad(0.002, 0.07, 1.5)); for (const [f, a, d] of [[171, 0.26, 0.16], [293, 0.17, 0.11], [467, 0.1, 0.08], [811, 0.05, 0.05]]) k.osc(0.012, 0.9, flat(f * v), ad(0.001, d, a)); return k.noise(0.05, 0.4, BP, 1.1, glide(1500, 700, 0.1), ad(0.03, 0.09, 0.28)).grit(0.06, 0.5, t => 60 * (1 - t), t => 0.1 * (1 - t * 1.6 > 0 ? 1 - t * 1.6 : 0), 900, 3800, 0.002, 0.008).out(1.3, 0.12); },
  /** hydraulics and a geared motor lifting a leg: a low grind that climbs and lets go with a sigh of oil */
  x_walk_servo: (sr, r) => { const k = new Take(sr, r, 0.75), v = k.u(0.93, 1.07), g = (t: number) => sm(0, 0.09, t) * (1 - sm(0.36, 0.58, t)), f = (t: number) => (62 + 46 * sm(0, 0.32, t) - 22 * sm(0.34, 0.6, t)) * v; return k.osc(0, 0.6, f, t => 0.3 * g(t), 1).noise(0, 0.6, BP, 5, t => f(t) * 6.2, t => 0.75 * g(t) * (0.75 + 0.25 * Math.sin(t * 210))).noise(0, 0.62, LP, 0.8, flat(330), t => 0.7 * g(t)).noise(0.42, 0.3, HP, 0.8, flat(2300), ad(0.03, 0.08, 0.16)).out(1.1, 0.06); },
  /** two seconds of something heavy tearing down through the air at you: a roar that climbs, swells and drops */
  x_walk_fall: (sr, r) => { const k = new Take(sr, r, 2.3), g = (t: number) => Math.pow(sm(0, 2.15, t), 1.8) * (1 - sm(2.17, 2.25, t)); return k.noise(0, 2.3, BP, 0.8, t => 260 + 620 * sm(0.2, 2.1, t), t => 1.5 * g(t) * (0.85 + 0.15 * Math.sin(t * 57))).noise(0, 2.3, LP, 0.8, t => 110 + 120 * sm(0, 2, t), t => 1.7 * g(t)).noise(0, 2.3, HP, 0.7, flat(2600), t => 0.28 * g(t)).crackle(0.3, 1.9, t => 40 + 260 * sm(0, 1.9, t), t => 0.5 * g(t + 0.3), 0.0004).out(1.4, 0.06); },
  /** the shell hitting: a bomb with no fire in it, and a bell of armour plate */
  x_walk_slam: (sr, r) => { const k = new Take(sr, r, 3.4); k.blast(0, 0.012, 1.7).osc(0, 1.3, glide(92, 24, 0.14), ad(0.002, 0.42, 1.9)).noise(0, 1.4, LP, 0.8, glide(900, 90, 0.16), ad(0.002, 0.3, 1.8)); for (const [f, a, d] of [[97, 0.6, 0.7], [181, 0.42, 0.5], [317, 0.22, 0.35], [523, 0.1, 0.2]]) k.osc(0.012, 2.6, flat(f), ad(0.001, d, a)); return k.grit(0.35, 2.2, t => 90 * Math.exp(-t * 1.2), t => 0.2 * Math.exp(-t * 1.5), 500, 3000, 0.002, 0.012).space(0.25, 1.9, 1700).out(1.6, 0.4); },
  /** bolts blown, four staves falling, four staves landing */
  x_walk_open: (sr, r) => { const k = new Take(sr, r, 2.4); for (let i = 0; i < 4; i++) k.blast(i * 0.022, 0.0016, 0.9); k.noise(0.02, 0.6, HP, 0.7, flat(1500), ad(0.01, 0.16, 0.7)).noise(0.05, 0.45, BP, 1.2, t => 420 - 340 * t, t => 0.6 * sm(0, 0.4, t)); for (let i = 0; i < 4; i++) { const t = 0.42 + i * 0.03 + k.u(0, 0.03), v = k.u(0.9, 1.1); k.blast(t, 0.005, 0.8).osc(t, 0.4, glide(96 * v, 40, 0.05), ad(0.002, 0.1, 0.8)); for (const [f, a, d] of [[133, 0.3, 0.42], [241, 0.22, 0.32], [419, 0.11, 0.2], [733, 0.05, 0.12]]) k.osc(t, 1.5, flat(f * v), ad(0.001, d, a)); } return k.space(0.18, 1.1, 2400).out(1.4, 0.3); },
  /** standing up: three motors under load, one after another */
  x_walk_rise: (sr, r) => { const k = new Take(sr, r, 2.4); for (const [t0, d, a, b] of [[0, 1.1, 44, 82], [0.55, 1.1, 52, 96], [1.15, 0.95, 60, 74]]) { const g = (t: number) => sm(0, 0.18, t) * (1 - sm(d - 0.28, d, t)), f = (t: number) => a + (b - a) * sm(0, d * 0.8, t); k.osc(t0, d, f, t => 0.26 * g(t), 1).noise(t0, d, BP, 4, t => f(t) * 6.4, t => 0.6 * g(t) * (0.7 + 0.3 * Math.sin(t * 160))).noise(t0, d, LP, 0.8, flat(260), t => 0.7 * g(t)); } k.noise(1.9, 0.45, HP, 0.8, flat(1900), ad(0.03, 0.12, 0.3)).osc(2.02, 0.35, glide(80, 38, 0.05), ad(0.003, 0.09, 0.8)); return k.out(1.2, 0.12); },
};

interface Ride { id: number; x: number; z: number; y: number; t: number; yaw: number; lean: number[]; foot: number[]; u: number; done: number; seen: boolean }
interface Print { x: number; y: number; z: number; ry: number; rx: number; rz: number; s: number; t: number }
/** Steps on their way down, for the sound, which only looks four times a second. at: the wall clock, ms. */
const DUE: { x: number; z: number; k: number; at: number }[] = [];
const tip = (v: ViewApi, x: number, z: number, ry: number): [number, number] => { const s = Math.sin(ry), c = Math.cos(ry), g = (a: number, b: number) => v.ground(x + a, z + b); return [-Math.atan2(g(s, c) - g(-s, -c), 2), Math.atan2(g(c, -s) - g(-c, s), 2)]; };

function ride(v: ViewApi, w: World, q: Ride, dt: number, n: { s: number; c: number; l: number }, B: { staves: Batch; caps: Batch; lids: Batch }) {
  const t = w.time - q.t, y = v.ground(q.x, q.z), mine = q.seen || v.team < 0 || v.seeGround(q.x, q.z);
  if (t < 0) { // coming down: a column of fire, slanting in
    if (!mine || t < -FROM) return; const h = -t * FAST, x = q.x + h * 0.07, z = q.z + h * 0.045; for (let i = 0; i < 4; i++) { const a = q.yaw + (i * Math.PI) / 2; B.staves.set(n.s++, x + Math.sin(a) * R, y + h, z + Math.cos(a) * R, a, 1, 0, 0, 1, 0.55); } B.caps.set(n.c++, x, y + h, z, q.yaw, 1, 0, 0, 1, 0.5); B.lids.set(n.l++, x, y + h + HIGH, z, q.yaw, 1, 0, 0, 1, 0.3);
    if (v.every('wb' + q.id, 0.022, dt)) for (let i = 0; i < 3; i++) { const up = (i / 3) * Math.min(12, dt * FAST); v.fx('x_walk_burn', x + up * 0.07, y + h + 1 + up, z + up * 0.045, 1, undefined, 0.5); } v.light(x, y + h + 1, z, 90, [16, 7.5, 2.6], Math.max(dt, 0.02) * 1.5); if (t > -0.7) v.shake(0.16 * (1 + t / 0.7) * Math.max(0, 1 - v.far(q.x, y, q.z) / 200)); return;
  }
  if (q.done < 1) { q.done = 1; q.seen ||= mine; if (mine) { v.fx('x_walk_slam', q.x, y + 0.3, q.z, 1); v.light(q.x, y + 4, q.z, 80, [22, 12, 5], 0.28); v.splat(q.x, q.z, 8, 0.6, 1); v.smash(q.x, q.z, 9); v.shake(Math.max(0, 1 - v.far(q.x, y, q.z) / 300)); } }
  // whoever stepped out of it. Folded up and out of sight until the shell goes, and in a hurry if it has somewhere to be
  let u = w.units.get(q.u); if (!u && t < 3) { u = w.list.find(k => k.def.id === WALKER && k.state !== 'dead' && dist(k.x, k.z, q.x, q.z) < 9); if (u) q.u = u.id; } const G = u ? v.visual(u.id)?.group : undefined;
  if (G) { const D = G.userData; if (t < UP1 + 1) { const k = clamp((t - UP0) / (UP1 - UP0), 0, 1), at = Math.max(k, (D.rise as number | undefined) ?? 0); D.rise = Math.min(1, at + (Math.abs(u!.speed) > 1 ? dt * 0.8 : 0)); if (t < SHUT) G.visible = false; if (t > SHUT && k < 1 && G.visible && v.every('wv' + q.id, 0.12, dt)) v.fx('x_walk_vent', q.x + (Math.random() - 0.5) * 3, y + 1 + Math.random() * 2.5, q.z + (Math.random() - 0.5) * 3, 1); } else D.rise = 1; }
  if (!mine && !q.seen) { if (!v.seeGround(q.x, q.z)) return; } q.seen = true;
  if (t > SHUT && q.done < 2) { q.done = 2; q.lean = [0, 1, 2, 3].map(i => { /* how far each can fall before the lip of the crater stops it */ const a = q.yaw + (i * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a), b = v.ground(q.x + s * R, q.z + c * R); q.foot[i] = b; let m = -0.4; for (let d = 1.2; d <= HIGH; d += 0.85) m = Math.max(m, Math.atan2(v.ground(q.x + s * (R + d), q.z + c * (R + d)) - b, d)); return -Math.min(0.9, m); }); if (t < SHUT + 0.5) { v.fx('x_walk_open', q.x, y + 0.6, q.z, 1); v.light(q.x, y + 3, q.z, 30, [12, 8, 4], 0.16); } } if (t > FLAT && q.done < 3) { q.done = 3; if (t < FLAT + 0.5) { for (let i = 0; i < 4; i++) { const a = q.yaw + (i * Math.PI) / 2, x = q.x + Math.sin(a) * (R + 3.4), z = q.z + Math.cos(a) * (R + 3.4); v.fx('dust_landing', x, v.ground(x, z) + 0.1, z, 1); } v.shake(0.24 * Math.max(0, 1 - v.far(q.x, y, q.z) / 180)); } }
  const k = clamp((t - SHUT) / (FLAT - SHUT), 0, 1), b = t > FLAT ? Math.exp(-(t - FLAT) * 9) * Math.abs(Math.sin((t - FLAT) * 16)) * 0.09 : 0, sink = smooth(70, 80, t) * 1.2;
  for (let i = 0; i < 4; i++) { const a = q.yaw + (i * Math.PI) / 2, x = q.x + Math.sin(a) * R, z = q.z + Math.cos(a) * R, end = Math.PI / 2 + q.lean[i]; B.staves.set(n.s++, x, y - 0.35 - sink + k * (0.5 + q.foot[i] - y), z, a, 1, (end - b) * k * k, 0, 1, 0.55); }
  B.caps.set(n.c++, q.x, y - 0.42 - sink, q.z, q.yaw, 1, 0, 0, 1, 0.8); const e = t - SHUT; if (e < 0) B.lids.set(n.l++, q.x, y - 0.35 + HIGH, q.z, q.yaw, 1, 0, 0, 1, 0.3); else { const T = 1.95, m = Math.min(e, T), x = q.x + Math.sin(q.yaw + 0.8) * m * 5.5, z = q.z + Math.cos(q.yaw + 0.8) * m * 5.5, g = v.ground(x, z) + 0.45, h = y + HIGH + m * 6.5 - m * m * 4.9; B.lids.set(n.l++, x, (e < T ? Math.max(g, h) : g) - sink, z, q.yaw, 1, e < T && h > g ? m * 3.4 : 2.6, 0, 1, 0.4); }
}

export const ext: Ext<{ called: number; walked: number; shots: number }> = {
  id: 'walker', name: 'Walking tank', blurb: 'The Golem rides down from orbit in a shell, and the ground feels every step it takes.',
  state: () => ({ called: 0, walked: 0, shots: 0 }),
  // Only counting, for the checker.
  sim: { on(w, e, s) { if (e.t === 'strike') { if (w.strikes.find(k => k.id === e.s)?.kind === 'walker') s.called++; } else if (e.t === 'shot' && w.units.get(e.u)?.def.id === WALKER) s.shots++; }, second(w, s) { for (const u of w.list) if (u.def.id === WALKER && u.state === 'active') s.walked += Math.abs(u.speed); } },
  view: {
    init(v) { const m = v.mem; m.print = v.batch(print(), PRINTS, true); m.staves = v.batch(stave(), SHELLS * 4, true); m.caps = v.batch(cap(), SHELLS, true); m.lids = v.batch(lid(), SHELLS, true); for (const k of ['print', 'staves', 'caps', 'lids']) v.root.add(m[k].mesh); m.print.mesh.castShadow = false; m.print.mesh.layers.set(1); m.rides = []; m.marks = []; m.n = new Map(); m.at = 0; DUE.length = 0; },
    frame(v, w, _s, dt) {
      const m = v.mem, rides = m.rides as Ride[], marks = m.marks as Print[], seen = m.n as Map<number, [falls: number, steps: number]>;
      for (const s of w.strikes) if (s.kind === 'walker' && s.t - w.time < FROM + 0.2 && w.time - s.t < 1 && !rides.some(q => q.id === s.id)) { const p = w.nav.nearest(1, s.x, s.z, 24) ?? [s.x, s.z], yaw = (s.id * 1.7) % 6.28, y = v.ground(p[0], p[1]); rides.push({ id: s.id, x: p[0], z: p[1], y, t: s.t, yaw, lean: [0, 0, 0, 0], foot: [y, y, y, y], u: -1, done: 0, seen: s.team === v.team }); if (rides.length > SHELLS) rides.shift(); }
      const n = { s: 0, c: 0, l: 0 }; for (let i = rides.length - 1; i >= 0; i--) { if (w.time - rides[i].t > 80) { rides.splice(i, 1); continue; } ride(v, w, rides[i], dt, n, m as never); } if (n.s || m.staves.mesh.count) { m.staves.commit(n.s); m.caps.commit(n.c); m.lids.commit(n.l); }
      let fresh = false; for (const u of w.list) {
        if (u.def.id !== WALKER || u.state === 'dead') continue; const G = v.visual(u.id)?.group, S = G?.userData.stride as Stride | undefined; if (!S || !G!.visible || !v.see(u)) continue; const was = seen.get(u.id); if (!was) { seen.set(u.id, [S.fall.n, S.step.n]); continue; }
        if (S.step.n !== was[1]) { was[1] = S.step.n; if (DUE.length < 12) DUE.push({ x: S.step.x, z: S.step.z, k: S.step.k, at: performance.now() + S.step.T * 1000 }); }
        if (S.fall.n === was[0]) continue; was[0] = S.fall.n; const f = S.fall, far = v.far(f.x, f.y, f.z), c = w.map.surf[cellAt(clamp(f.x, 0, SIZE), clamp(f.z, 0, SIZE))], hard = c === SURF.ASPHALT || c === SURF.CONCRETE, wet = c === SURF.WATER; if (far > 420) continue;
        v.fx(wet ? 'x_walk_wet' : hard ? 'x_walk_hard' : 'x_walk_step', f.x + Math.sin(f.yaw) * 0.3, f.y + 0.1, f.z + Math.cos(f.yaw) * 0.3, 0.7 + f.k * 0.45, undefined, far > 200 ? 0.5 : 1); if (far < 110) v.shake(0.2 * f.k * (1 - far / 110) ** 1.5); if (hard || wet) continue;
        const [rx, rz] = tip(v, f.x, f.z, f.yaw); if (Math.abs(rx) + Math.abs(rz) > 0.8) continue; marks.push({ x: f.x, y: f.y + 0.03, z: f.z, ry: f.yaw, rx, rz, s: 1, t: w.time }); if (marks.length > PRINTS) marks.shift(); fresh = true; v.splat(f.x, f.z, 1.15, 0, 0.35 * f.k);
      }
      // prints weather away: they sink under the grass over their last quarter
      if (marks.length && (m.at += dt) > 0.5) { m.at = 0; fresh = true; while (marks.length && w.time - marks[0].t > KEPT) marks.shift(); } if (fresh) { marks.forEach((q, i) => m.print.set(i, q.x, q.y - 0.12 * smooth(KEPT * 0.75, KEPT, w.time - q.t), q.z, q.ry, q.s, q.rx, q.rz, 2, 0)); m.print.commit(marks.length); }
    },
  },
  sound: {
    event(a, w, e) {
      if (e.t !== 'strike') return; const s = w.strikes.find(q => q.id === e.s); if (s?.kind !== 'walker') return; const d = Math.max(0, s.t - w.time), p = { x: s.x, z: s.z };
      a.play('x_walk_fall', 1, { ...p, ref: 170, delay: Math.max(0, d - 2.2) }); a.play('x_walk_slam', 1, { ...p, ref: 190, delay: d }); a.play('x_walk_open', 0.9, { ...p, ref: 110, delay: d + SHUT }); a.play('x_walk_rise', 0.9, { ...p, ref: 90, delay: d + UP0 });
    },
    frame(a) { const now = performance.now(); while (DUE.length) { const q = DUE.shift()!, d = (q.at - now) / 1000; if (d < -0.25) continue; const p = { x: q.x, z: q.z, rate: 0.94 + Math.random() * 0.12 }; a.play('x_walk_step', 0.45 + 0.5 * q.k, { ...p, ref: 75, delay: Math.max(0, d) }); a.play('x_walk_servo', 0.3 + 0.2 * q.k, { ...p, ref: 38, delay: Math.max(0, d - 0.42) }); } },
  },
  probe: (_w, s) => ({ golemsCalled: s.called, metresWalked: Math.round(s.walked), golemShots: s.shots }),
};
