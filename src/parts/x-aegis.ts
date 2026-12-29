// The Pact's Aegis Projector: its model, the dome it raises, and what a hit on the dome looks like. The rules are in sim/world.ts.
import { FLAT, SINK, meet, up, type Meet, type P3 } from '../render/skin';
import * as THREE from 'three';
import { clamp } from '../sim/core';
import { DOME } from '../sim/world';
import type { Unit, World } from '../sim/world';
import type { Ext } from '../sim/ext';
import type { ViewApi } from '../render/extview';
import { Geo, MAT, type Model } from '../render/kit';
import { duct } from './v-m113';
import type { SoundApi } from '../ui/exttypes';
import { SFX_KIT } from './a-sfx';
import type { Emitter } from '../render/fxtypes';

const P = 0x5f6468, DK = 0x43474b, OCHRE = 0xb8862e, GLOW = 0x8f9cff;
/** A hover hull with no gun: four petal emitters folded round a coil mast, capacitor banks down both sides. */
function aegis(): Model {
  const g = new Geo();
  g.mat(MAT.PAINT, P).profile([[4.3, 1.1], [3.5, 1.72], [1.3, 1.86], [-3.8, 1.86], [-4.3, 1.4], [-3.9, 0.78], [3.7, 0.72]], 0, 2.5, { inset: (z, y) => (z > 3 ? (z - 3) * 0.3 : 0) + (y < 0.85 ? 0.22 : 0) });
  g.mirror(() => { // hover sponsons, with two ducted fans standing out from each
    g.mat(MAT.PAINT, DK).profile([[3.9, 0.7], [3.3, 1.22], [-3.5, 1.28], [-4.1, 0.8], [-3.6, 0.42], [3.4, 0.42]], 1.62, 0.9); g.mat(MAT.LIGHT, 0x7a8cff).box(1.62, 0.4, 0, 0.5, 0.05, 6.2); for (const z of [-2.5, 2.3]) { g.mat(MAT.PAINT, DK).box(2.1, 0.86, z, 0.3, 0.28, 0.7).push(2.56, 0.88, z); duct(g, 0.56, 0.44, { paint: P, pale: 0x74787a, dark: DK, blades: 6, seg: 12 }); g.pop(); }
    for (let i = 0; i < 5; i++) { const z = -3.3 + i * 0.62; g.mat(MAT.METAL, 0x74787a).cyl(1.06, 2.1, z, 0.22, 0.22, 0.5, 'y', 10).mat(MAT.FLAT, OCHRE).cyl(1.06, 2.2, z, 0.228, 0.228, 0.07, 'y', 10).mat(MAT.LIGHT, GLOW).cyl(1.06, 2.37, z, 0.09, 0.09, 0.05, 'y', 8); }
    g.mat(MAT.PAINT, DK).box(1.06, 1.94, -2.06, 0.62, 0.16, 3.2, { bevel: 0.04 }).mat(MAT.RUBBER, 0x1c1c1c).push(0.72, 2.06, -1.1, 0.3).cyl(0, 0, 0, 0.05, 0.05, 1.7, 'z', 6).pop();
    g.mat(MAT.LIGHT, 0xf2ecd0).box(0.8, 1.2, 4.0, 0.26, 0.09, 0.05).mat(MAT.LIGHT, 0xc02a18).box(0.95, 1.6, -4.12, 0.2, 0.08, 0.05).mat(MAT.METAL, 0x55585a).box(1.18, 1.95, 1.9, 0.05, 0.32, 1.1); });
  g.mat(MAT.PAINT, P).profile([[3.0, 1.8], [2.2, 2.5], [0.95, 2.6], [0.7, 1.8]], 0, 2.1, { inset: (_z, y) => (y > 2.1 ? 0.2 : 0) }).push(0, 2.17, 2.62, -0.72).mat(MAT.GLASS, 0x18242a); for (const x of [-0.6, 0, 0.6]) g.box(x, 0, 0.02, 0.48, 0.17, 0.05); g.pop();
  g.mat(MAT.PAINT, DK).cyl(-0.45, 2.62, 1.5, 0.3, 0.28, 0.08, 'y', 10).mat(MAT.METAL, 0x2e3032).cyl(0.72, 3.3, 1.0, 0.018, 0.01, 1.5, 'y', 5).mat(MAT.FLAT, OCHRE).box(1.27, 1.45, 1.2, 0.02, 0.16, 0.9).box(-1.27, 1.45, 1.2, 0.02, 0.16, 0.9);
  g.mat(MAT.PAINT, DK).cyl(0, 2.02, -1.3, 0.78, 0.66, 0.36, 'y', 12);
  const m = new Geo(); m.mat(MAT.METAL, 0x5c6062).cyl(0, 0.75, 0, 0.3, 0.2, 1.5, 'y', 12); for (let i = 0; i < 5; i++) m.mat(MAT.FLAT, 0x8a5a2a).cyl(0, 0.3 + i * 0.24, 0, 0.42 - i * 0.03, 0.42 - i * 0.03, 0.1, 'y', 14); m.mat(MAT.LIGHT, GLOW).sphere(0, 1.72, 0, 0.32, 0.32, 0.32, 12, 8);
  for (let i = 0; i < 4; i++) { m.push(0, 0.9, 0, 0, i * Math.PI / 2 + Math.PI / 4).push(0, 0, 0.5, 0.42).mat(MAT.PAINT, P).box(0, 0.42, 0, 0.72, 1.5, 0.1, { bevel: 0.03, taper: [0.45, 1] }).mat(MAT.PAINT, DK).box(0, 0.3, 0.07, 0.4, 1.0, 0.06, { taper: [0.5, 1] }).mat(MAT.LIGHT, GLOW).box(0, 0.44, -0.065, 0.3, 1.15, 0.02, { taper: [0.4, 1] }).pop().mat(MAT.METAL, 0x3a3c3e).box(0, -0.2, 0.36, 0.16, 0.5, 0.16).pop(); }
  return { parts: [{ name: 'hull', geo: g }, { name: 'mast', geo: m, pivot: [0, 2.2, -1.3] }] } as Model;
}
export const models: Record<string, (r: () => number) => Model> = { aegis_e: aegis };
export const fx: Record<string, Emitter[]> = {
  x_dome_ping: [{ sprite: 'spark', n: 4, life: [0.1, 0.32], size: [0.2, 0.07], speed: [10, 30], dir: 'fwd', spread: 0.6, drag: 2, grav: 9, color: [[0, 0xffffff, 1], [0.4, 0xb8c2ff, 1], [1, 0x5a50e0, 0]], glow: 10 }, { sprite: 'flash', n: 1, life: [0.05, 0.09], size: [0.7, 1.3], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xdfe4ff, 0.9], [1, 0x8090ff, 0]], glow: 7 }],
  x_dome_heavy: [{ sprite: 'spark', n: 30, life: [0.25, 0.95], size: [0.5, 0.14], speed: [16, 52], dir: 'fwd', spread: 0.75, drag: 1.2, grav: 9.8, color: [[0, 0xffffff, 1], [0.35, 0xaab6ff, 1], [1, 0x4a40c0, 0]], glow: 11 }, { sprite: 'flash', n: 1, life: [0.12, 0.18], size: [4.5, 8], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xe4e8ff, 1], [1, 0x8090ff, 0]], glow: 9 }, { sprite: 'puff', n: 5, life: [0.5, 1.1], size: [0.9, 2.8], speed: [2, 9], dir: 'fwd', spread: 0.8, drag: 2.5, wind: 0.6, color: [[0, 0x8f96b8, 0.35], [1, 0x5a5d68, 0]] }],
  x_dome_hit: [{ sprite: 'spark', n: 12, life: [0.12, 0.4], size: [0.4, 0.14], speed: [12, 40], dir: 'fwd', spread: 0.7, drag: 1.6, grav: 8, color: [[0, 0xf4f2ff, 1], [0.5, 0x9ca8ff, 1], [1, 0x5a50e0, 0]], glow: 10 }, { sprite: 'flash', n: 1, life: [0.08, 0.13], size: [2, 4], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xc4ccff, 0.9], [1, 0x8090ff, 0]], glow: 6 }],
  x_dome_out: [{ sprite: 'spark', n: 90, life: [0.4, 1.5], size: [0.7, 0.2], speed: [14, 44], dir: 'hemi', spread: 1, drag: 1, grav: 9.8, radius: 20, height: 6, color: [[0, 0xffffff, 1], [0.4, 0xa0acff, 1], [1, 0x4a40c0, 0]], glow: 10 }, { sprite: 'ring', n: 1, life: [0.5, 0.55], size: [18, 46], speed: [0, 0], dir: 'up', spread: 0, floor: true, color: [[0, 0xb0bcff, 0.8], [1, 0x8090ff, 0]] }, { sprite: 'flash', n: 1, life: [0.16, 0.2], size: [30, 44], speed: [0, 0], dir: 'up', spread: 0, height: 6, color: [[0, 0xd0d6ff, 1], [1, 0x8a94ff, 0]], glow: 9 }],
};
export const budget = 4200;
const { Take, glide, ad, dec, flat, smooth, LP, HP, BP } = SFX_KIT;
const TAU = Math.PI * 2;
/** The bounce: something heavy landing on a stretched skin. The note drops as the skin gives, with one deep throb in it that is gone almost at once: a single vwomp. Left to go on throbbing it said wah-wah-wah.
 * f0 to f1 is the fall in pitch, p0 to p1 the throbs a second, len how long it rings. */
const womp = (sr: number, r: () => number, f0: number, f1: number, p0: number, p1: number, len: number, hard: number) => {
  const k = new Take(sr, r, len + 0.3), v = k.u(0.9, 1.12), q = k.u(0.88, 1.14), T = len * 0.42, end = (t: number) => 1 - smooth(len * 0.7, len + 0.25, t), f = (t: number) => (f1 + (f0 - f1) * Math.exp(-t / (len * 0.07))) * v;
  const beat = (t: number) => Math.pow(0.5 + 0.5 * Math.cos(TAU * q * (p1 * t + (p0 - p1) * T * (1 - Math.exp(-t / T)))), 1.6), env = (t: number) => Math.min(1, t / 0.003) * Math.exp(-t / (len * 0.36)) * end(t), d = (t: number) => 0.9 * Math.exp(-t / (len * 0.12)), g = (t: number) => env(t) * (1 - d(t) + d(t) * beat(t));
  k.osc(0, len + 0.25, f, t => 1.1 * g(t)).osc(0, len + 0.25, t => f(t) * 1.51, t => 0.42 * g(t) * Math.exp(-t / (len * 0.3))).osc(0, len + 0.25, t => f(t) * 0.5, t => 0.5 * hard * env(t));
  k.noise(0, len + 0.25, LP, 0.7, flat(f1 * 5 + 160), t => 0.9 * g(t)); // the throb is in the loudness alone: a filter opening and shutting with it says "wah"
  return k.noise(0, 0.06, BP, 0.9, flat(1900 - 900 * hard), ad(0.0008, 0.012, 0.7 + 0.5 * hard)).noise(0, 0.25, LP, 0.8, flat(150), ad(0.002, 0.07, 1.3 * hard)).space(0.16, 0.5 + 0.7 * hard, 1900).out(1.15 + 0.4 * hard, 0.14, 26);
};
export const sounds: Record<string, (sr: number, r: () => number) => Float32Array> = {
  /** What bounces off: a light throbbing ping for bullets, a womp for cannon and rail rounds, a deep slow one for missiles, bombs and artillery. Several takes of each, so a burst is a patter. */
  ...Object.fromEntries([0, 1, 2].map(i => [`x_dome_ping${i}`, (sr: number, r: () => number) => womp(sr, r, 860 - i * 110, 250 - i * 25, 34, 20, 0.26, 0)])),
  ...Object.fromEntries([0, 1, 2].map(i => [`x_dome_hit${i}`, (sr: number, r: () => number) => womp(sr, r, 430 - i * 45, 96 - i * 7, 21, 9, 0.72, 0.5)])),
  ...Object.fromEntries([0, 1].map(i => [`x_dome_heavy${i}`, (sr: number, r: () => number) => womp(sr, r, 260 - i * 35, 47 - i * 4, 15, 5.5, 1.25, 1)])),
  /** The dome itself: a rising chord as it goes up, glass and thunder when it bursts. */
  x_dome_up: (sr, r) => { const k = new Take(sr, r, 2.2), g = (t: number) => smooth(0, 0.5, t) * (1 - smooth(1.2, 2.2, t)); for (const [f, a] of [[98, 0.8], [147, 0.5], [294.6, 0.3], [441, 0.14]]) k.osc(0, 2.2, flat(f * 0.5), t => a * g(t)); return k.noise(0, 1.6, BP, 0.7, t => 500 + 900 * smooth(0, 0.7, t), t => 1.6 * g(t)).noise(0, 1.6, LP, 0.8, flat(180), t => 1.2 * g(t)).space(0.24, 1.4, 2400).out(1.3, 0.3); },
  x_dome_out: (sr, r) => { const k = new Take(sr, r, 3); k.blast(0, 0.004, 1.6).osc(0, 1.6, glide(320, 34, 0.18), ad(0.003, 0.35, 1.6)).noise(0, 0.7, HP, 0.7, flat(3400), ad(0.002, 0.13, 1.3)).crackle(0.02, 1.6, t => 520 * Math.exp(-t / 0.35), dec(0.45, 0.9)); for (let i = 0; i < 7; i++) k.noise(k.u(0.02, 0.5), 0.2, BP, 1.5, flat(k.u(1400, 4200)), ad(0.001, 0.03, 0.4)); return k.space(0.34, 2, 2400).out(1.8, 0.5); },
};

const VS = `varying vec3 vN, vP, vL; void main() { vL = position; vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vN = normalize(mat3(modelMatrix) * position); gl_Position = projectionMatrix * viewMatrix * p; }`;
const FS = `varying vec3 vN, vP, vL; uniform float uT, uUp, uHp; uniform vec4 uHit[10]; uniform float uPow[10];
float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float hex(vec2 p) { p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
vec3 cell(vec2 u) { vec2 r = vec2(1.0, 1.7320508), h = r * 0.5, a = mod(u, r) - h, b = mod(u - h, r) - h, c = dot(a, a) < dot(b, b) ? a : b; return vec3(hex(c), u - c); } // distance from the middle of its cell, and which cell
void main() {
  vec3 v = normalize(cameraPosition - vP); float f = pow(1.0 - abs(dot(normalize(vN), v)), 2.4), y = normalize(vL).y;
  if (y > uUp) discard; float edge = smoothstep(uUp - 0.05, uUp, y) * step(uUp, 0.995);
  vec2 q = vec2(atan(vL.x, vL.z) * 9.55, y * 14.0); vec3 C = cell(q); float e = smoothstep(0.42, 0.49, C.x), foot = smoothstep(0.1, 0.0, y), sweep = pow(0.5 + 0.5 * sin(y * 16.0 - uT * 2.6), 10.0) * 0.12, h = 0.0;
  float cr = 0.45 + 0.9 * rnd(floor(C.yz * 2.0 + 0.5)); vec3 L = normalize(vL); // a hit: a hot spot, three rings running out over the skin one behind the other, and the cells they pass lighting up
  for (int i = 0; i < 10; i++) { float p = uPow[i], t = uHit[i].w; if (p <= 0.0 || t > 1.4) continue; float d = distance(L, uHit[i].xyz), fade = p * exp(-t * 2.6) * smoothstep(1.4, 0.9, t), R = t * (0.55 + 0.35 * p), w = 0.022 + 0.03 * p;
    h += p * exp(-t * 9.0) * smoothstep(0.1 + 0.16 * p, 0.0, d) * 2.2; float near = exp(-d * (2.6 - 1.2 * p));
    for (int j = 0; j < 3; j++) { float x = R - float(j) * 0.11 * (0.5 + p); if (x < 0.0) continue; float o = d - x, ring = smoothstep(w, 0.0, abs(o)), lit = smoothstep(0.15 + 0.1 * p, 0.0, abs(o + 0.06)); h += fade * near * (ring * 1.1 + lit * (e * 1.5 + cr * 0.4)) * (1.0 - float(j) * 0.24); } }
  vec3 c = mix(vec3(1.0, 0.28, 0.2), vec3(0.36, 0.46, 1.0), smoothstep(0.1, 0.55, uHp)); float k = f * 0.55 + e * 0.05 + sweep * (0.3 + e) + foot * 0.5 + edge * 1.6;
  gl_FragColor = vec4(c * k * (0.8 + 0.2 * sin(uT * 31.0) * (1.0 - uHp)) + vec3(0.75, 0.8, 1.2) * h * 1.5, 1.0);
}`;
interface Dome { m: THREE.Mesh; mat: THREE.ShaderMaterial; up: number; hp: number; i: number; /** when something last bounced off it, by the drawing clock */ last: number; live: boolean }
/** 0 a bullet or a small drone, 1 a cannon or rail round, 2 a missile, a bomb or an artillery shell */
type Size = 0 | 1 | 2;
const muzzle = (u: Unit): P3 => [u.x, u.y + (u.def.cls === 'air' ? -0.6 : u.def.cls === 'inf' ? 1.4 : 2.2), u.z];
/** How big a thing a weapon throws, and how fast it is drawn flying (0 is there at once). */
const thrown = (W: { kind: string; look?: string }): [Size, number] => (W.kind === 'missile' || W.kind === 'sam' ? [2, 0] : W.kind === 'shell' ? [1, W.look ? 0 : 420] : [0, W.look ? 0 : W.kind === 'auto' ? 270 : 215]);
/** The path of a shell or bomb on its way down, `s` seconds before it lands. The same slant the game draws it with. */
const falling = (w: World, q: World['shells'][number], s: number): P3 => { const y = w.ground(q.x, q.z), H = s * 130; if (q.kind === 'rod') return [q.x + H * 0.037, y + H, q.z + H * 0.057]; const a = Math.atan2(q.x - q.fx, q.z - q.fz), sl = q.kind === 'bomb' ? 0.25 : 0.55; return [q.x - Math.sin(a) * H * sl, y + H, q.z - Math.cos(a) * H * sl]; };
const NOT = new Set(['illum', 'ray', 'supp']);
/** Everything in the air that belongs to the other side and comes in through p's dome between `back` seconds ago and `on` seconds from now. Each thing is reported once per dome; `done` remembers. */
function incoming(w: World, p: Unit, back: number, on: number, done: Map<unknown, number>, f: (m: Meet, d: P3, size: Size, eta: number) => void) {
  const go = (key: unknown, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: Size) => { if (done.has(key) || Math.hypot(x - p.x, z - p.z) > DOME.r + 60) return; const m = meet(w, p, [x - vx * back, y - vy * back, z - vz * back], [x + vx * on, y + vy * on, z + vz * on]); if (m) { done.set(key, w.time); f(m, [vx, vy, vz], size, m.k * (back + on) - back); } };
  for (const q of w.projs) { if (q.team === p.team || (q.w.kind !== 'missile' && q.w.kind !== 'sam')) continue; const s = w.units.get(q.by); if (s && Math.hypot(s.x - p.x, s.z - p.z) < DOME.r) continue; const x = q.tx - q.x, y = q.ty - q.y, z = q.tz - q.z, l = q.speed / (Math.hypot(x, y, z) || 1); go(`p${p.id}.${q.id}`, q.x, q.y, q.z, x * l, y * l, z * l, 2); }
  for (const q of w.shells) { const s = q.t - w.time; if (q.team === p.team || s > 0.7 || NOT.has(q.kind) || done.has(q) || Math.hypot(q.x - p.x, q.z - p.z) > DOME.r + 12) continue; const a = falling(w, q, s + back), b = falling(w, q, Math.max(0, s - on)), m = meet(w, p, a, b); if (m) { done.set(q, w.time); f(m, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q.kind === 'gun' ? 1 : 2, m.k * (back + Math.min(on, s)) - back); } }
  for (const q of w.darts) if (q.team !== p.team) go(`d${p.id}.${q.id}`, q.x, q.y, q.z, (q.x - q.px) * 20, (q.y - q.py) * 20, (q.z - q.pz) * 20, 2);
  for (const q of w.bees) if (q.team !== p.team && !q.fall) go(`b${p.id}.${q.id}`, q.x, q.y, q.z, (q.x - q.px) * 20, (q.y - q.py) * 20, (q.z - q.pz) * 20, 0);
  if (done.size > 400) for (const [k, t] of done) if (w.time - t > 8) done.delete(k);
}
/** What flies off: bright streaks that leave the skin along the way the round glanced, slow, drop and go out. One draw call for all of them. */
const MAX = 240, SVS = `attribute vec4 aP, aV; attribute vec3 aC; varying vec2 vQ; varying vec4 vC; void main() { vec3 ax = normalize(aV.xyz + vec3(1e-5)), p = aP.xyz - aV.xyz * (0.5 - position.x * 0.5); float far = distance(cameraPosition, p); p += normalize(cross(ax, cameraPosition - p) + vec3(1e-5)) * position.y * max(aP.w, far * 0.0016); vQ = position.xy; vC = vec4(aC, aV.w); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const SFS = `varying vec2 vQ; varying vec4 vC; void main() { float r = vQ.y * vQ.y, tail = smoothstep(-1.0, 0.7, vQ.x) * smoothstep(1.0, 0.92, vQ.x); gl_FragColor = vec4((vC.rgb * exp(-r * 5.0) * (1.0 - r) + vec3(1.0) * exp(-r * 30.0)) * vC.a * tail * 2.2, 1.0); }`;
class Streaks {
  private L: { p: P3; v: P3; t: number; d: number; w: number; s: number; c: P3 }[] = []; private g = new THREE.InstancedBufferGeometry(); private a: THREE.InstancedBufferAttribute[]; mesh: THREE.Mesh;
  constructor() { this.g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); this.g.setIndex([0, 1, 2, 0, 2, 3]); this.a = ([['aP', 4], ['aV', 4], ['aC', 3]] as const).map(([n, k]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * k), k); a.setUsage(THREE.DynamicDrawUsage); this.g.setAttribute(n, a); return a; }); this.g.instanceCount = 0; this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ vertexShader: SVS, fragmentShader: SFS, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.mesh.layers.set(1); this.mesh.frustumCulled = false; this.mesh.userData.own = true; this.mesh.renderOrder = 10; this.mesh.visible = false; }
  /** s: how many seconds of its own flight the streak is long */
  add(p: P3, v: P3, d: number, w: number, s: number, c: P3) { if (this.L.length >= MAX) this.L.shift(); this.L.push({ p: [...p], v, t: 0, d, w, s, c }); }
  step(dt: number, ground: (x: number, z: number) => number) {
    if (!this.L.length) { this.mesh.visible = false; return; } const [P, V, C] = this.a.map(a => a.array as Float32Array), drag = Math.exp(-dt * 0.9); let n = 0;
    this.L = this.L.filter(q => { q.t += dt; q.v[1] -= 9.8 * dt; for (let i = 0; i < 3; i++) { q.v[i] *= drag; q.p[i] += q.v[i] * dt; } return q.t < q.d && q.p[1] > ground(q.p[0], q.p[2]); });
    for (const q of this.L) { const i = n * 4, l = Math.min(q.s, q.t + 0.01); P.set(q.p, i); P[i + 3] = q.w; V[i] = q.v[0] * l; V[i + 1] = q.v[1] * l; V[i + 2] = q.v[2] * l; V[i + 3] = Math.pow(1 - q.t / q.d, 0.7); C.set(q.c, n * 3); n++; }
    this.g.instanceCount = n; this.mesh.visible = n > 0; for (const a of this.a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
}
const HOT: P3 = [1.5, 0.75, 0.3], COLD: P3 = [0.55, 0.68, 1.7];
/** A round meets the skin: flash, sparks, a ripple, and the round itself (or what is left of it) going off somewhere else. */
function bounce(v: ViewApi, d: Dome, m: Meet, dir: P3, size: Size) {
  const l = Math.hypot(...dir) || 1, D: P3 = [dir[0] / l, dir[1] / l, dir[2] / l], dn = D[0] * m.n[0] + D[1] * m.n[1] + D[2] * m.n[2], j = () => Math.random() - 0.5, S: Streaks = v.mem.st;
  const off = (wild: number): P3 => { const q: P3 = [0, 1, 2].map(i => D[i] - 2 * dn * m.n[i] + j() * wild + (i === 1 ? 0.16 : 0)) as P3, o = q[0] * m.n[0] + q[1] * m.n[1] + q[2] * m.n[2]; if (o < 0.2) for (let i = 0; i < 3; i++) q[i] += (0.2 - o) * m.n[i]; const L = Math.hypot(...q) || 1; return [q[0] / L, q[1] / L, q[2] / L]; }, go = (q: P3, s: number): P3 => [q[0] * s, q[1] * s, q[2] * s], O = off(size === 0 ? 1.1 : 0.7);
  S.add(m.at, go(O, [95, 120, 70][size] * (0.8 + Math.random() * 0.4)), [0.34, 0.55, 0.7][size], [0.07, 0.16, 0.22][size], [0.05, 0.07, 0.09][size], HOT); for (let i = [1, 5, 11][size]; i--;) S.add(m.at, go(off(2.1), 22 + Math.random() * [30, 50, 60][size]), 0.2 + Math.random() * (0.2 + size * 0.25), 0.04 + size * 0.03, 0.05, Math.random() < 0.35 ? HOT : COLD);
  const q = d.mat.uniforms, n = new THREE.Vector3((m.at[0] - d.m.position.x) / DOME.r, (m.at[1] - d.m.position.y) / (DOME.r * FLAT), (m.at[2] - d.m.position.z) / DOME.r).normalize(), H = q.uHit.value as THREE.Vector4[], W = q.uPow.value as number[]; let s = -1, old = -1; // a big hit is not wiped out by the next bullet: the faintest ripple gives way
  for (let i = 0; i < H.length; i++) { const k = H[i].w + (1 - W[i]) * 0.4; if (k > old) { old = k; s = i; } } H[s].set(n.x, n.y, n.z, 0); W[s] = [0.34, 0.75, 1][size]; d.last = v.time;
  v.fx(['x_dome_ping', 'x_dome_hit', 'x_dome_heavy'][size], ...m.at, 1, O); if (size && v.time - (v.mem.lit ?? -9) > 0.08) { v.mem.lit = v.time; v.light(m.at[0] + m.n[0], m.at[1] + m.n[1], m.at[2] + m.n[2], size === 2 ? 30 : 18, size === 2 ? [5, 6, 14] : [3, 3.6, 9], 0.16); }
}
interface Wait { t: number; p: number; a: P3; b: P3; size: Size }
/** One bounce to be heard, `delay` seconds from now. Each size has a shortest time between two, so a machine gun is a throbbing patter and a barrage is not one long roar. */
function womps(a: SoundApi, w: World, p: Unit, at: P3, size: Size, delay: number, rate: number) {
  if (a.team >= 0 && a.team !== p.team && !w.visibleCell(a.team as 0 | 1, p.x, p.z)) return; const T: number[][] = (a.mem.womp ??= [[], [], []]), t = w.time + delay, gap = [0.085, 0.14, 0.22][size], L = (T[size] = T[size].filter(q => q > w.time - 1 && q < w.time + 3)); if (L.some(q => Math.abs(q - t) < gap)) return; L.push(t);
  a.play(['x_dome_ping', 'x_dome_hit', 'x_dome_heavy'][size] + ((Math.random() * (size === 2 ? 2 : 3)) | 0), [0.3, 0.62, 0.85][size] * (0.85 + Math.random() * 0.3), { x: at[0], y: at[1], z: at[2], ref: [45, 70, 110][size], delay, rate: rate * (0.9 + Math.random() * 0.22) });
}
export const ext: Ext<{ up: number; out: number }> = {
  id: 'aegis', name: 'Aegis dome', blurb: 'Draws the Pact shield dome and what hits it.',
  state: () => ({ up: 0, out: 0 }),
  sim: { on(_w, e, s) { if (e.t === 'ability' && e.id === 'dome') s.up++; if (e.t === 'domeout') s.out++; } },
  view: {
    frame(v, w, _s, dt) {
      const D: Map<number, Dome> = (v.mem.d ??= new Map()); if (!v.mem.st) { const S = v.mem.st = new Streaks(); v.root.add(S.mesh); } const done: Map<unknown, number> = (v.mem.done ??= new Map()), Q: Wait[] = (v.mem.q ??= []);
      for (const u of w.list) {
        if (u.def.id !== 'aegis') continue; const live = up(u, w), vis = v.visual(u.id), mast = vis?.parts.mast; if (mast) mast.rotation.y = v.time * (live ? 2.6 : 0.25);
        let d = D.get(u.id); if (!d) { if (!live) continue; const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uUp: { value: 0 }, uHp: { value: 1 }, uHit: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 1, 0, 9)) }, uPow: { value: Array(10).fill(0) } } }), m = new THREE.Mesh(new THREE.SphereGeometry(DOME.r, 56, 22, 0, Math.PI * 2, 0, Math.PI / 2), mat); m.layers.set(1); m.frustumCulled = false; m.userData.own = true; m.renderOrder = 9; v.root.add(m); D.set(u.id, d = { m, mat, up: 0, hp: 1, i: 0, last: -9, live }); }
        d.live = live; d.up = clamp(d.up + (live ? dt * 1.5 : -dt * 3), 0, 1); d.hp = live ? (u.dome ?? 0) / DOME.hp : d.hp; const [x, , z] = v.pos(u), gy = v.ground(x, z); d.m.position.set(x, gy - SINK, z); d.m.scale.set(1, FLAT, 1); d.m.visible = d.up > 0 && v.see(u); const q = d.mat.uniforms; q.uT.value = v.time; q.uUp.value = d.up * 1.01; q.uHp.value = d.hp; for (const h of q.uHit.value as THREE.Vector4[]) h.w += dt;
        if (live && d.m.visible && v.every(`l${u.id}`, 0.12, dt)) v.light(x, gy + 5, z, DOME.r, [0.5, 0.65, 1.7], 0.16);
        if (live && dt > 0 && d.m.visible && d.up > 0.6) incoming(w, u, 0.1, 0, done, (m, dir, size) => bounce(v, d!, m, dir, size));
      }
      for (let i = Q.length - 1; i >= 0; i--) { const q = Q[i]; if ((q.t -= dt) > 0) continue; Q.splice(i, 1); const d = D.get(q.p), u = w.units.get(q.p), m = d?.live && d.m.visible && u && meet(w, u, q.a, q.b); if (m) bounce(v, d!, m, [q.b[0] - q.a[0], q.b[1] - q.a[1], q.b[2] - q.a[2]], q.size); }
      (v.mem.st as Streaks).step(dt, (x, z) => v.ground(x, z));
      for (const [i, d] of D) if (!w.units.has(i)) { v.root.remove(d.m); d.m.geometry.dispose(); d.mat.dispose(); D.delete(i); }
    },
    event(v, w, e) { // a shot is worked out here and shown when the drawn round gets to the dome; what can be followed through the air is watched in frame()
      if (e.t === 'domeout') { const u = w.units.get(e.u); if (u && v.see(u)) { v.fx('x_dome_out', u.x, v.ground(u.x, u.z) + 1, u.z, 1); v.light(u.x, v.ground(u.x, u.z) + 8, u.z, 60, [8, 10, 22], 0.4); } return; }
      const D: Map<number, Dome> | undefined = v.mem.d; if (!D?.size) return;
      if (e.t === 'shot') { const f = w.units.get(e.u), W = f?.def.weapons[e.w]; if (!f || !W || W.kind === 'missile' || W.kind === 'sam') return; const a = muzzle(f), [size, speed] = thrown(W), Q: Wait[] = v.mem.q; let best: Dome | undefined, id = 0, K = 2; for (const [i, d] of D) { const u = w.units.get(i); if (!u || u.team === f.team || !d.live || !d.m.visible || d.up < 0.6) continue; const m = meet(w, u, a, [e.tx, e.ty, e.tz]); if (m && m.k < K) { K = m.k; best = d; id = i; } } if (!best || Q.length > 160) return;
        const L = Math.hypot(e.tx - a[0], e.ty - a[1], e.tz - a[2]), fly = speed ? (L * K) / speed : 0, n = size ? 1 : W.kind === 'auto' ? 5 : 6, T = n < 2 ? 0 : Math.min(W.reload * 0.85, W.burst ? W.burst * 0.11 : 0.9), s = e.hit ? 1.8 : 6; for (let i = 0; i < n; i++) Q.push({ t: fly + ((i + (i ? Math.random() * 0.5 : 0)) / n) * T, p: id, a, b: [e.tx + (Math.random() - 0.5) * s, e.ty + Math.random() * s * 0.5, e.tz + (Math.random() - 0.5) * s], size }); return; }
      // whatever else the dome soaked up just now without anything seen to touch it (a plane's cannon, a charge from the sky): it came from above
      if (e.t === 'boom') for (const [i, d] of D) { const u = w.units.get(i); if (!u || !d.live || !d.m.visible || w.time - (u.domeT ?? -9) > 0.1 || v.time - d.last < 0.8 || Math.hypot(e.x - u.x, e.z - u.z) > DOME.r) continue; const a: P3 = [e.x + 14, e.y + 60, e.z + 9], b: P3 = [e.x, e.y, e.z], m = meet(w, u, a, b); if (m) bounce(v, d, m, [-14, -60, -9], 2); break; }
    },
  },
  sound: {
    event(a, w, e) {
      if (e.t === 'ability' && e.id === 'dome') { const u = w.units.get(e.u); if (u) a.play('x_dome_up', 0.8, { x: u.x, z: u.z, ref: 90 }); } else if (e.t === 'domeout') { const u = w.units.get(e.u); if (u) a.play('x_dome_out', 1, { x: u.x, z: u.z, ref: 120 }); }
      else if (e.t === 'shot') { const f = w.units.get(e.u), W = f?.def.weapons[e.w]; if (!f || !W || f.team === 1 || W.kind === 'missile' || W.kind === 'sam') return; for (const p of w.list) { if (p.def.id !== 'aegis' || p.team === f.team || !up(p, w)) continue; const b: P3 = [e.tx, e.ty, e.tz], A = muzzle(f), m = meet(w, p, A, b); if (!m) continue; const [size, speed] = thrown(W), fly = speed ? (Math.hypot(b[0] - A[0], b[1] - A[1], b[2] - A[2]) * m.k) / speed : 0; for (let i = size ? 1 : 4; i--;) womps(a, w, p, m.at, size, fly + i * 0.16 + Math.random() * 0.04, W.kind === 'auto' ? 0.84 : 1); break; } }
    },
    frame(a, w) { const done: Map<unknown, number> = (a.mem.domes ??= new Map()); for (const p of w.list) if (p.def.id === 'aegis' && up(p, w)) incoming(w, p, 0.12, 0.27, done, (m, _d, size, eta) => womps(a, w, p, m.at, size, Math.max(0, eta), 1)); },
  },
  hud: { tag: (w, u) => { if (u.team !== 1 || u.def.cls === 'air') return ''; if (u.dome && (u.buffs.dome ?? 0) > w.time) return `Dome ${Math.round((u.dome / DOME.hp) * 100)}%`; return w.list.some(q => q !== u && q.team === 1 && q.dome && (q.buffs.dome ?? 0) > w.time && q.state === 'active' && Math.hypot(q.x - u.x, q.z - u.z) < DOME.r) ? 'Under the dome' : ''; } },
  probe: (_w, s) => ({ domesRaised: s.up, domesBurst: s.out }),
};
