// What a very big blast throws into the air. A sub-soil strike stands the ground up in columns and sheets, with slabs of turf, tree trunks, fence panels, pieces of
// buildings and the vehicles it killed turning over in the air and coming down again. The flying bomb leaves a hole with a raised lip, rays of spoil and bits of aeroplane.
// Drawing only: nothing here touches a fight. Squads leave kit behind and nothing else, and civilians and animals are never shown.
import * as THREE from 'three';
import { SIZE, clamp, dist } from '../sim/core'; import { BIG, REACH } from '../sim/pit';
import { HEAVE } from '../sim/strikes';
import type { Ext } from '../sim/ext';
import type { Strike, World } from '../sim/world';
import type { Batch, ViewApi } from '../render/extview';
import type { Emitter } from '../render/fxtypes';
import { Geo, MAT } from '../render/kit';

type Keys = [number, number, number][];
/** Earth from deep down: nearly black while it is dense, the colour of dry dust once it has spread. */
const soil = (a: number, b: number, c: number, k: number): Keys => [[0, a, 0], [0.03, a, k], [0.3, b, k * 0.92], [0.65, c, k * 0.45], [1, c, 0]];
const CLOD: Keys = [[0, 0x3a2b1c, 1], [0.94, 0x3a2b1c, 1], [1, 0x3a2b1c, 0]];
/** what a flying lump leaves behind it, so a fountain reads as streams of soil and not as a heap of balls */
const STREAM: Emitter = { sprite: 'puff', n: 1, life: [1.2, 2.6], size: [0.95, 3], speed: [0, 0.8], dir: 'sphere', spread: 1, drag: 1.2, wind: 0.3, grav: 1.6, color: soil(0x1c140d, 0x3a2b1c, 0x7a6548, 0.78) };
export const fx: Record<string, Emitter[]> = {
  /** one fountain: a dense dark column with a ragged head, lumps going up faster than the dust, and a collar of dust round its foot */
  x_up_jet: [
    { sprite: 'puff', n: 22, life: [2.8, 6], size: [1.1, 5.4], speed: [8, 78], dir: 'up', spread: 0.07, drag: 0.78, wind: 0.2, grav: 8, radius: 2, floor: true, earth: 0.12, boil: 0.8, color: soil(0x17110c, 0x2e2217, 0x6b563c, 0.97) },
    { sprite: 'debris', n: 2.6, life: [2.4, 4.6], size: [0.8, 0.8], speed: [26, 54], dir: 'up', spread: 0.26, drag: 0.3, grav: 9.8, spin: 6, bounce: 0.1, radius: 1.6, floor: true, earth: 0.12, color: CLOD, trail: STREAM, every: 0.06 },
    { sprite: 'puff', n: 5, life: [2, 4.2], size: [1, 4], speed: [20, 50], dir: 'up', spread: 0.24, drag: 1, wind: 0.2, grav: 10, radius: 2, floor: true, earth: 0.12, color: soil(0x1d150e, 0x3a2b1c, 0x786144, 0.92) },
    { sprite: 'debris', n: 14, life: [3, 6], size: [0.75, 0.75], speed: [20, 46], dir: 'up', spread: 0.24, drag: 0.12, grav: 9.8, spin: 6, bounce: 0.2, radius: 1.8, floor: true, earth: 0.12, color: CLOD },
    { sprite: 'dust', n: 3, life: [3, 6.5], size: [2.4, 8.5], speed: [8, 18], dir: 'disc', spread: 0.2, drag: 1.5, wind: 0.4, radius: 2, height: 0.8, floor: true, earth: 0.12, color: soil(0x5c4a32, 0x7d6748, 0x9a8564, 0.72) },
  ],
  /** a sheet of soil peeling off the rim and falling outwards */
  x_up_sheet: [
    { sprite: 'puff', n: 9, life: [2, 4.4], size: [1.3, 5.6], speed: [14, 44], dir: 'fwd', spread: 0.2, drag: 0.9, wind: 0.2, grav: 9, radius: 3, floor: true, earth: 0.12, color: soil(0x1b140d, 0x35281a, 0x725c40, 0.95) },
    { sprite: 'debris', n: 1.2, life: [2, 4], size: [0.7, 0.7], speed: [20, 40], dir: 'fwd', spread: 0.22, drag: 0.2, grav: 9.8, spin: 6, bounce: 0.1, radius: 2, floor: true, earth: 0.12, color: CLOD, trail: STREAM, every: 0.06 },
    { sprite: 'debris', n: 5, life: [2.4, 5], size: [0.6, 0.6], speed: [14, 34], dir: 'fwd', spread: 0.28, drag: 0.1, grav: 9.8, spin: 7, bounce: 0.2, radius: 2.4, floor: true, earth: 0.12, color: CLOD },
  ],
  /** what hangs over the place for a while afterwards */
  x_up_pall: [{ sprite: 'puff', n: 1, life: [11, 24], size: [8, 21], speed: [3, 13], dir: 'up', spread: 0.35, drag: 0.7, wind: 0.5, grav: -0.25, radius: 34, height: 6, floor: true, earth: 0.12, boil: 0.8, color: soil(0x3c2f20, 0x6b573d, 0x8f7c5e, 0.5) }],
  /** something heavy hitting the ground */
  x_up_thud: [
    { sprite: 'dust', n: 9, life: [1.2, 3], size: [0.8, 3.4], speed: [4, 11], dir: 'disc', spread: 0.5, drag: 2, wind: 0.5, radius: 0.8, height: 0.3, floor: true, earth: 0.7, color: soil(0x6a563a, 0x8a7453, 0xa8946f, 0.72) },
    { sprite: 'debris', n: 5, life: [0.7, 1.5], size: [0.3, 0.3], speed: [4, 10], dir: 'up', spread: 0.7, grav: 9.8, spin: 9, floor: true, earth: 1, color: CLOD },
  ],
  x_up_plop: [{ sprite: 'dust', n: 3, life: [0.8, 1.9], size: [0.5, 2], speed: [1.5, 5], dir: 'disc', spread: 0.6, drag: 2, wind: 0.5, radius: 0.3, height: 0.2, floor: true, earth: 0.7, color: soil(0x6a563a, 0x8a7453, 0xa8946f, 0.6) }],
  /** dirt streaming off a thing in the air */
  x_up_trail: [{ sprite: 'dust', n: 1, life: [0.8, 1.9], size: [0.7, 2.6], speed: [0, 1.4], dir: 'sphere', spread: 1, drag: 1.4, wind: 0.5, earth: 0.4, color: soil(0x3a2c1e, 0x5d4a33, 0x8a7656, 0.6) }],
  x_up_burn: [{ sprite: 'fire', n: 1, life: [0.4, 0.9], size: [0.6, 1.5], speed: [0, 1.2], dir: 'sphere', spread: 1, drag: 1.2, wind: 0.4, color: [[0, 0xffc060, 0.9], [0.4, 0xe07018, 0.9], [1, 0x140a06, 0]], glow: 4.5, soot: 1 }, { sprite: 'puff', n: 1, life: [1.6, 3], size: [0.7, 2.8], speed: [0, 1], dir: 'sphere', spread: 1, drag: 1, wind: 0.5, grav: -0.5, color: soil(0x15120f, 0x2c2824, 0x55504a, 0.66) }],
  /** the hole after the flying bomb: fumes welling over the lip, and small fires on what is left of the aeroplane */
  x_bowl_smoke: [{ sprite: 'puff', n: 1, life: [7, 14], size: [2.2, 10], speed: [1.6, 3.6], dir: 'up', spread: 0.25, drag: 0.6, wind: 0.45, grav: -1.8, radius: 5, height: 0.6, boil: 0.9, color: [[0, 0x1a1714, 0], [0.08, 0x1f1b18, 0.66], [0.4, 0x3a3530, 0.46], [0.75, 0x625b52, 0.2], [1, 0x746c62, 0]] }],
  x_bit_fire: [{ sprite: 'flame', n: 1.4, life: [0.5, 1], size: [0.6, 1.3], speed: [0.1, 0.8], dir: 'up', spread: 0.4, drag: 1, wind: 0.4, grav: -0.4, radius: 0.8, height: 0.1, color: [[0, 0xff9030, 0], [0.16, 0xff9030, 0.95], [0.6, 0xf06418, 0.85], [1, 0xc03808, 0]], glow: 4.8 }, { sprite: 'puff', n: 0.5, life: [2.4, 4.6], size: [0.5, 2.6], speed: [1.2, 2.6], dir: 'up', spread: 0.2, drag: 0.8, wind: 0.5, grav: -1.6, radius: 0.4, height: 1, color: soil(0x15120f, 0x2c2824, 0x55504a, 0.6) }],
};

// ---- shapes. Every one lies flat with +Y up, because that is how it comes to rest.
const lump = (): Geo => { const g = new Geo(), n = 7, m = 4, P = (i: number, j: number): [number, number, number] => { const k = i % n, t = j / m * 3.1416, a = k / n * 6.283 + j * 0.3, q = j === 0 || j === m ? 1 : 0.78 + 0.34 * Math.abs(Math.sin(k * 2.7 + j * 5.1)); return [Math.sin(t) * Math.sin(a) * q, Math.cos(t) * 0.62 * q, Math.sin(t) * Math.cos(a) * q * 0.85]; }; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { g.mat(MAT.FLAT, [0x4a3827, 0x3d2e20, 0x554130, 0x34271b, 0x463524][(i * 3 + j * 2) % 5]); g.tri(P(i, j), P(i, j + 1), P(i + 1, j + 1)).tri(P(i, j), P(i + 1, j + 1), P(i + 1, j)); } return g; };
/** A piece of the paddock: grass on top, roots and dark earth under it, broken edges. */
const slab = (): Geo => { const g = new Geo(), n = 9, R = [1, 0.8, 1.05, 0.72, 0.95, 1.1, 0.78, 1, 0.86], P = (i: number, k: number, y: number): [number, number, number] => { const a = (i % n) / n * 6.283, r = R[i % n] * k; return [Math.sin(a) * r * 1.25, y + 0.05 * Math.sin(i * 2.4), Math.cos(a) * r]; }; for (let i = 0; i < n; i++) { g.mat(MAT.FLAT, [0x57502f, 0x4a3725, 0x5e5632][i % 3]).tri([0, 0.24, 0], P(i, 1, 0.18), P(i + 1, 1, 0.18)); g.mat(MAT.FLAT, i % 2 ? 0x4a3725 : 0x3c2c1d).quad(P(i, 1, 0.18), P(i, 0.72, -0.24), P(i + 1, 0.72, -0.24), P(i + 1, 1, 0.18)); g.mat(MAT.FLAT, 0x33251a).tri([0, -0.36, 0], P(i + 1, 0.72, -0.24), P(i, 0.72, -0.24)); } return g; };
const plank = (): Geo => new Geo().mat(MAT.FLAT, 0x86715a).box(0, 0, 0, 0.2, 0.06, 2.6).mat(MAT.FLAT, 0xa08d74).box(0, 0, 1.36, 0.1, 0.04, 0.24);
const fence = (): Geo => { const g = new Geo().mat(MAT.FLAT, 0x8d8474); for (let i = 0; i < 6; i++) g.box(-1.1 + i * 0.44, 0, (i % 3) * 0.05, 0.36, 0.05, 1.5 - (i % 2) * 0.14); return g.mat(MAT.FLAT, 0x6e6252).box(0, -0.05, 0.5, 2.6, 0.06, 0.09).box(0, -0.05, -0.45, 2.6, 0.06, 0.09); };
const log = (): Geo => { const g = new Geo().mat(MAT.FLAT, 0x7b6d5a).cyl(0, 0, 0, 0.36, 0.2, 7, 'z', 8).mat(MAT.FLAT, 0xb79a6c).cyl(0, 0, -3.52, 0.3, 0.3, 0.06, 'z', 8); g.mat(MAT.FLAT, 0x4a3725); for (let i = 0; i < 6; i++) { const a = i * 1.05; g.box(Math.cos(a) * 0.5, Math.sin(a) * 0.45, -3.7, 0.12, 0.1, 1.1, { ry: Math.cos(a) * 0.7, rx: -Math.sin(a) * 0.7 }); } g.mat(MAT.FLAT, 0x7b6d5a).box(0.5, 0.1, 2.2, 0.14, 0.14, 1.8, { ry: 0.6 }).box(-0.45, 0.16, 2.9, 0.12, 0.12, 1.5, { ry: -0.7 }); g.mat(MAT.FLAT, 0x55603a).sphere(1, 0.2, 3.3, 1, 0.5, 0.9, 6, 4).sphere(-0.9, 0.2, 3.9, 0.9, 0.5, 0.8, 6, 4).sphere(0.1, 0.1, 4.4, 1, 0.5, 0.8, 6, 4); return g; };
const brick = (): Geo => new Geo().mat(MAT.FLAT, 0x8a5540).box(0, 0, 0, 1.1, 0.44, 0.8, { bevel: 0.05 }).box(0.5, 0.05, 0.28, 0.5, 0.3, 0.42).mat(MAT.FLAT, 0xb0a48e).box(0, 0.225, 0, 0.9, 0.03, 0.6).box(-0.1, -0.02, 0.41, 0.8, 0.05, 0.03);
const sheet = (): Geo => { const g = new Geo().mat(MAT.FLAT, 0x8c8f8c); for (let i = 0; i < 6; i++) { const x = -0.9 + i * 0.3; g.quad([x, 0.02, -1.2], [x, 0.06, 1.2], [x + 0.15, 0.1, 1.2], [x + 0.15, 0.07, -1.2]).quad([x + 0.15, 0.07, -1.2], [x + 0.15, 0.1, 1.2], [x + 0.3, 0.06, 1.2], [x + 0.3, 0.02, -1.2]); g.quad([x + 0.3, 0.0, -1.2], [x + 0.3, 0.04, 1.2], [x, 0.04, 1.2], [x, 0, -1.2]); } return g; };
/** Packs, tins and a helmet: what a squad was carrying. */
const kit = (): Geo => new Geo().mat(MAT.FLAT, 0x545239).box(0, 0, 0, 0.42, 0.26, 0.56, { bevel: 0.06 }).box(0, 0.16, -0.1, 0.32, 0.1, 0.24, { bevel: 0.03 }).mat(MAT.FLAT, 0x3c3b2c).box(0.28, -0.02, 0.05, 0.14, 0.18, 0.3);
const wing = (): Geo => new Geo().mat(MAT.FLAT, 0xd9d4c6).box(0, 0, 0, 2.7, 0.16, 1.3, { taper: [0.98, 0.5] }).mat(MAT.FLAT, 0xa8402c).box(0.7, 0.02, 0.1, 0.34, 0.17, 1.2).mat(MAT.FLAT, 0x2a2724).box(1.38, 0, 0.1, 0.12, 0.14, 1.1).box(-1.36, 0, -0.2, 0.16, 0.12, 0.7);
const tail = (): Geo => new Geo().mat(MAT.FLAT, 0xcfc9ba).box(0, 0, 0, 0.5, 0.42, 1.9, { taper: [0.7, 0.9] }).box(0, 0.05, -0.85, 1.9, 0.07, 0.6).mat(MAT.FLAT, 0xa8402c).box(0, 0.5, -0.85, 0.08, 0.8, 0.62, { shear: [0, -0.2] }).mat(MAT.FLAT, 0x241f1b).box(0, 0, 0.98, 0.42, 0.34, 0.1);
const wheel = (): Geo => new Geo().mat(MAT.FLAT, 0x1b1a19).cyl(0, 0, 0, 0.36, 0.36, 0.2, 'y', 10).mat(MAT.FLAT, 0xa9a598).cyl(0, 0, 0, 0.16, 0.16, 0.24, 'y', 8).mat(MAT.FLAT, 0x77736a).box(0.4, 0.02, 0, 0.9, 0.06, 0.08);
/** shape, how many can lie about at once, and half its thickness */
const KIND = { lump: [lump, 300, 0.3], slab: [slab, 90, 0.2], plank: [plank, 90, 0.03], fence: [fence, 36, 0.05], log: [log, 18, 0.32], brick: [brick, 90, 0.2], sheet: [sheet, 40, 0.05], kit: [kit, 24, 0.13], wing: [wing, 10, 0.08], tail: [tail, 4, 0.2], wheel: [wheel, 10, 0.1] } as const;
type K = keyof typeof KIND;

interface Body { k: K; i: number; p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; ax: THREE.Vector3; rate: number; s: number; half: number; hops: number; rest: number; burn: number; tr: number }
interface Ride { g: THREE.Object3D; p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; ax: THREE.Vector3; rate: number; lo: THREE.Vector3; hi: THREE.Vector3; t: number; hops: number; rest: number; heavy: boolean; tr: number; aim: THREE.Quaternion; low: number }
interface Job { t: number; go(): void }
interface Mem { b: Record<K, { b: Batch; next: number; n: number; dirty: boolean }>; air: Body[]; rides: Ride[]; jobs: Job[]; lips: THREE.Mesh[]; bowls: { x: number; z: number; y: number; t0: number; end: number }[]; fires: { b: Body; end: number }[] }
const rnd = (a: number, b: number) => a + Math.random() * (b - a), Q = new THREE.Quaternion(), A = new THREE.Vector3(), N = new THREE.Vector3(), M = new THREE.Matrix4(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), BOX = new THREE.Box3();
const slope = (v: ViewApi, x: number, z: number, e: number) => N.set(v.ground(x - e, z) - v.ground(x + e, z), 2 * e, v.ground(x, z - e) - v.ground(x, z + e)).normalize();

function toss(v: ViewApi, k: K, x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number): Body {
  const m = v.mem.m as Mem, B = m.b[k], i = B.next; B.next = (i + 1) % KIND[k][1]; const old = m.air.findIndex(b => b.k === k && b.i === i); if (old >= 0) m.air.splice(old, 1);
  B.b.set(i, x, -99, z, 0, s, 0, 0, 2, k === 'wing' || k === 'tail' ? 0.35 : 0.1, Math.random()); B.n = Math.max(B.n, i + 1); B.dirty = true;
  const b: Body = { k, i, p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(vx, vy, vz), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3))), ax: new THREE.Vector3(rnd(-1, 1), rnd(-0.4, 0.4), rnd(-1, 1)).normalize(), rate: rnd(1.6, 5) / Math.max(0.7, k === 'log' ? 2.2 : k === 'lump' ? 0.7 : 1), s, half: KIND[k][2] * s, hops: 0, rest: 0, burn: 0, tr: Math.random() * 0.1 }; m.air.push(b); return b;
}
/** Out from the middle of a blast: r0 where it starts, up and out are speeds in metres a second. */
const fling = (v: ViewApi, k: K, cx: number, cz: number, x: number, z: number, up: number, out: number, s: number) => { const a = dist(x, z, cx, cz) < 2 ? rnd(0, 6.283) : Math.atan2(x - cx, z - cz) + rnd(-0.5, 0.5); return toss(v, k, x, v.ground(x, z) + 1, z, Math.sin(a) * out, up, Math.cos(a) * out, s); };

function stepBodies(v: ViewApi, m: Mem, dt: number) {
  for (let j = m.air.length - 1; j >= 0; j--) {
    const b = m.air[j], big = b.k === 'slab' || b.k === 'log' || b.k === 'brick' && b.s > 1.2 || b.k === 'wing' || b.k === 'tail';
    if (!b.rest) { b.v.y -= 9.8 * dt; if (b.k === 'sheet' || b.k === 'wing' || b.k === 'fence') b.v.multiplyScalar(Math.exp(-dt * 0.25)); b.p.addScaledVector(b.v, dt); b.q.premultiply(Q.setFromAxisAngle(b.ax, b.rate * dt)); if (big && (b.tr -= dt) < 0) { b.tr = b.k === 'slab' || b.k === 'log' ? 0.09 : 0.16; v.fx(b.burn ? 'x_up_burn' : 'x_up_trail', b.p.x, b.p.y, b.p.z, b.k === 'slab' || b.k === 'log' ? b.s : 0.7); } }
    const g = v.ground(b.p.x, b.p.z), low = g + b.half; if (!b.rest && b.p.y < low && b.v.y < 0) { const f = -b.v.y; b.p.y = low; b.hops++; if (f > 5 && (big || Math.random() < 0.35)) v.fx(big ? 'x_up_thud' : 'x_up_plop', b.p.x, g, b.p.z, big ? clamp(b.s * (b.k === 'log' ? 1.4 : 0.8), 0.5, 2) : 0.5 + b.s * 0.6); const hop = b.k === 'slab' || b.k === 'lump' ? 0.12 : 0.24; b.v.set(b.v.x * 0.45, f * hop, b.v.z * 0.45); b.rate *= 0.55; if (f * hop < 1.3 || b.hops > 3) b.rest = 0.001; }
    if (b.rest) { b.rest += dt; slope(v, b.p.x, b.p.z, 0.8); A.copy(UP).applyQuaternion(b.q); if (A.dot(N) < 0 && b.k !== 'slab') A.negate(); Q.setFromUnitVectors(A, N).multiply(b.q); b.q.slerp(Q, Math.min(1, dt * 9)); b.p.y += (g + b.half * 0.7 - b.p.y) * Math.min(1, dt * 12); b.p.x += b.v.x * dt * 0.5; b.p.z += b.v.z * dt * 0.5; b.v.multiplyScalar(Math.exp(-dt * 8)); }
    const B = m.b[b.k]; B.b.mesh.setMatrixAt(b.i, M.compose(b.p, b.q, S.setScalar(b.s))); B.dirty = true; if (b.rest > 1.2) { if (b.burn) m.fires.push({ b, end: v.w.time + b.burn }); m.air.splice(j, 1); }
  }
  for (const k in m.b) { const B = m.b[k as K]; if (B.dirty) { B.dirty = false; B.b.commit(B.n); } }
}
/** Vehicles the ground threw. The renderer's own object is moved, so when it lands x-wrecks takes it over exactly where it lies: on its wheels, its side or its roof. */
function stepRides(v: ViewApi, m: Mem, dt: number) {
  for (let j = m.rides.length - 1; j >= 0; j--) {
    const r = m.rides[j]; r.t += dt; if (!r.g.parent || r.t > 20) { m.rides.splice(j, 1); continue; }
    if (!r.rest) {
      r.g.userData.busy = true; r.v.y -= 9.8 * dt; r.p.addScaledVector(r.v, dt); r.q.premultiply(Q.setFromAxisAngle(r.ax, r.rate * dt)); if ((r.tr -= dt) < 0 && r.g.visible) { r.tr = 0.07; v.fx('x_up_trail', r.p.x + rnd(-1, 1), r.p.y + 0.6, r.p.z + rnd(-1, 1), 1.5); if (Math.random() < 0.4) v.fx('x_up_burn', r.p.x, r.p.y + 1, r.p.z, 1.3); }
      const g = v.ground(r.p.x, r.p.z); if (r.p.y < g + 1.1 && r.v.y < 0) {
        const f = -r.v.y; r.hops++; if (r.g.visible) { v.fx('x_up_thud', r.p.x, g, r.p.z, r.heavy ? 2.6 : 1.9); v.splat(r.p.x, r.p.z, r.heavy ? 4.5 : 3.2, 0.3, 0.8); v.shake(clamp(f / 60, 0, 0.4) * Math.max(0, 1 - v.far(r.p.x, g, r.p.z) / 260)); } r.p.y = g + 1.1; r.v.set(r.v.x * 0.4, r.hops < 2 ? f * 0.2 : 0, r.v.z * 0.4); r.rate *= 0.4;
        if (r.v.y < 1.6) { // which face is nearest the ground? It settles on that one
          r.rest = 0.001; slope(v, r.p.x, r.p.z, 2); let best = -2; for (const [ax, sg, h] of [[1, 1, -r.lo.y], [1, -1, r.hi.y * 0.86], [0, 1, -r.lo.x], [0, -1, r.hi.x]] as const) { A.set(ax === 0 ? sg : 0, ax === 1 ? sg : 0, 0).applyQuaternion(r.q); const d = A.dot(N); if (d > best) { best = d; r.low = h; r.aim.setFromUnitVectors(A, N).multiply(r.q); } }
        }
      }
    } else { r.rest += dt; const k = Math.min(1, dt * 7); r.q.slerp(r.aim, k); r.p.y += (v.ground(r.p.x, r.p.z) + r.low - 0.12 - r.p.y) * k; if (r.rest > 1 && r.g.userData.busy) { r.g.userData.busy = false; r.g.userData.moved = true; } }
    r.g.position.copy(r.p); r.g.quaternion.copy(r.q);
  }
}
/** A big hole opened under pieces that already lay about: they go down with the ground, and the heaped rim of an older crater goes altogether. */
function sink(v: ViewApi, m: Mem, x: number, z: number, r: number) {
  for (const k in m.b) { const B = m.b[k as K], e = M.elements; for (let i = 0; i < B.n; i++) { B.b.mesh.getMatrixAt(i, M); if (dist(e[12], e[14], x, z) > r * REACH || m.air.some(b => b.k === k && b.i === i)) continue; const s = Math.hypot(e[0], e[1], e[2]); e[13] = v.ground(e[12], e[14]) + KIND[k as K][2] * s * 0.7; B.b.mesh.setMatrixAt(i, M); B.dirty = true; } if (B.n) B.b.commit(B.n); }
  m.lips = m.lips.filter(o => { if (dist(o.position.x, o.position.z, x, z) > r * REACH + BOWL) return true; v.root.remove(o); o.geometry.dispose(); return false; });
}
/** Is this unit's end the work of a sub-soil strike letting go right now? */
const pit = (w: World, x: number, z: number): Strike | undefined => w.strikes.find(s => s.kind === 'subsoil' && Math.abs(w.time - s.t - HEAVE) < 0.7 && dist(s.x, s.z, x, z) < s.r + 4);

function upheaval(v: ViewApi, w: World, x: number, z: number, R: number) {
  const m = v.mem.m as Mem, at = (t: number, go: () => void) => m.jobs.push({ t: w.time + t, go }), thin = v.quality === 'low' ? 0.45 : v.quality === 'medium' ? 0.7 : 1, spot = (r: number): [number, number] => { const a = rnd(0, 6.283); return [x + Math.sin(a) * r, z + Math.cos(a) * r]; };
  const jet = (X: number, Z: number, s: number) => { v.fx('x_up_jet', X, v.ground(X, Z), Z, s, undefined, thin); for (let i = 0; i < 4; i++) fling(v, 'lump', x, z, X + rnd(-2, 2), Z + rnd(-2, 2), rnd(14, 27), rnd(2, 12), rnd(0.4, 1.5)); if (Math.random() < 0.6) fling(v, 'slab', x, z, X, Z, rnd(12, 23), rnd(3, 11), rnd(1, 2.3)); };
  // the middle lets go first, then the ring round it, then stragglers for three seconds more
  for (let i = 0; i < 6; i++) { const [X, Z] = spot(rnd(0, 16)); at(i * 0.05, () => jet(X, Z, rnd(1.25, 1.6))); }
  for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + rnd(-0.15, 0.15), r = rnd(24, 44); at(0.18 + rnd(0, 0.75), () => jet(x + Math.sin(a) * r, z + Math.cos(a) * r, rnd(0.85, 1.3))); }
  for (let i = 0; i < 12; i++) { const [X, Z] = spot(rnd(4, 50)); at(rnd(0.9, 3.9), () => jet(X, Z, rnd(0.55, 1))); }
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + rnd(-0.1, 0.1), up = rnd(0.9, 1.7), l = Math.hypot(1, up); at(rnd(0.05, 0.7), () => { const X = x + Math.sin(a) * 47, Z = z + Math.cos(a) * 47; v.fx('x_up_sheet', X, v.ground(X, Z), Z, rnd(0.9, 1.4), [Math.sin(a) / l, up / l, Math.cos(a) / l], thin); }); }
  for (let i = 0; i < 26; i++) at(1 + i * 0.16, () => v.fx('x_up_pall', x, v.ground(x, z), z, 1, undefined, thin));
  for (let i = 0; i < 9; i++) at(i * 0.42, () => v.shake(0.55 * (1 - i / 10) * Math.max(0, 1 - v.far(x, v.ground(x, z), z) / 620)));
  // whatever stood on it goes up with it
  let n = 0; for (const t of w.map.trees) if (t.k < 4 && n < 14 && dist(t.x, t.z, x, z) < R * 0.8) { n++; const s = clamp(t.s, 0.6, 1.3); at(rnd(0, 0.5), () => fling(v, 'log', x, z, t.x, t.z, rnd(13, 22), rnd(3, 12), s)); }
  n = 0; for (const f of w.map.fences) { const L = Math.hypot(f.x1 - f.x0, f.z1 - f.z0), c = Math.max(1, Math.floor(L / 3.4)); for (let i = 0; i < c && n < 26; i++) { const k = (i + 0.5) / c, X = f.x0 + (f.x1 - f.x0) * k, Z = f.z0 + (f.z1 - f.z0) * k; if (dist(X, Z, x, z) > R * 0.85) continue; n++; at(rnd(0, 0.6), () => fling(v, f.k === 'colorbond' ? 'sheet' : f.k === 'brick' ? 'brick' : f.k === 'wire' ? 'plank' : 'fence', x, z, X, Z, rnd(11, 24), rnd(4, 15), rnd(0.8, 1.15))); } }
  n = 0; for (const b of w.buildings) { if (n > 4 || dist(b.x, b.z, x, z) > R * 0.9) continue; n++; for (let i = 0; i < 16; i++) at(rnd(0.05, 0.9), () => fling(v, i % 4 === 0 ? 'sheet' : i % 4 === 1 ? 'plank' : 'brick', x, z, b.x + rnd(-0.5, 0.5) * b.w, b.z + rnd(-0.5, 0.5) * b.d, rnd(11, 25), rnd(3, 15), rnd(0.7, 1.9))); }
}

// ---- the hole the flying bomb leaves
const BOWL = 13;
/** Earth heaped round the rim: a ragged ring laid over the ground and higher than it, sinking back under it on both sides. */
function lip(v: ViewApi, x: number, z: number): THREE.Mesh {
  const g = new Geo(), n = 60, m = 8, sd = Math.random() * 20, nz = (a: number) => 0.5 + 0.28 * Math.sin(a * 5 + sd) + 0.16 * Math.sin(a * 11 + sd * 2.3) + 0.1 * Math.sin(a * 23 + sd), at = (i: number, j: number): [number, number, number] => { const a = (i % n) / n * 6.283, k = nz(a), rho = 0.8 + (j / m) * (0.6 + 0.75 * k), r = rho * BOWL, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, e = Math.exp(-(((rho - 1.03) / (rho < 1.03 ? 0.1 : 0.15 + 0.17 * k)) ** 2)); return [Math.sin(a) * r, v.ground(X, Z) - v.ground(x, z) + e * (0.75 + 0.95 * k) * (1 + 0.16 * Math.sin(i * 7.7 + j * 3.1)) - 0.16, Math.cos(a) * r]; };
  const P: [number, number, number][][] = Array.from({ length: n }, (_, i) => Array.from({ length: m + 1 }, (_q, j) => at(i, j))), nor = (i: number, j: number): [number, number, number] => { const a = P[(i + 1) % n][j], b = P[(i + n - 1) % n][j], c = P[i % n][Math.min(m, j + 1)], d = P[i % n][Math.max(0, j - 1)], ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], wx = c[0] - d[0], wy = c[1] - d[1], wz = c[2] - d[2]; let X = uy * wz - uz * wy, Y = uz * wx - ux * wz, Z = ux * wy - uy * wx; const l = Math.hypot(X, Y, Z) * (Y < 0 ? -1 : 1) || 1; X /= l; Y /= l; Z /= l; return [X, Y, Z]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = P[i][j], b = P[(i + 1) % n][j], c = P[(i + 1) % n][j + 1], d = P[i][j + 1], q = Math.abs(Math.sin(i * 12.9 + j * 78.2) * 43758.5) % 1, na = nor(i, j), nb = nor(i + 1, j), nc = nor(i + 1, j + 1), nd = nor(i, j + 1); g.mat(MAT.FLAT, j < 2 ? [0x241c15, 0x2c2219, 0x1e1813][(q * 3) | 0] : [0x4a3827, 0x57432e, 0x413021, 0x5f4a34][(q * 4) | 0]); g.tri(a, d, c, na, nd, nc).tri(a, c, b, na, nc, nb); }
  const o = v.mesh(g, 2, 0.3); o.position.set(x, v.ground(x, z), z); o.receiveShadow = true; return o;
}
function crater(v: ViewApi, w: World, x: number, z: number) {
  const m = v.mem.m as Mem, G = v.ground(x, z), wet = w.map.surf[clamp(z >> 2, 0, w.map.n - 1) * w.map.n + clamp(x >> 2, 0, w.map.n - 1)] === 4; if (wet) return;
  v.splat(x, z, BOWL * 0.85, 1, 0.5); const rays = 11, a0 = Math.random() * 6; for (let i = 0; i < rays; i++) { const a = a0 + i / rays * 6.283 + rnd(-0.16, 0.16), L = rnd(1.7, 2.9); for (let q = 0; q < 4; q++) { const r = BOWL * (1.1 + (L - 1.1) * q / 3); v.splat(clamp(x + Math.sin(a) * r, 0, SIZE), clamp(z + Math.cos(a) * r, 0, SIZE), 3.8 - q * 0.75, 0.45 - q * 0.08, 0.95 - q * 0.12); } for (let q = 0; q < 6; q++) { const T = rnd(1.3, 2.7), d = BOWL * rnd(0.5, L); toss(v, 'lump', x + Math.sin(a) * 3, G + 3, z + Math.cos(a) * 3, Math.sin(a + rnd(-0.08, 0.08)) * d / T, 4.9 * T, Math.cos(a + rnd(-0.08, 0.08)) * d / T, rnd(0.25, 1.05)); } if (i % 2) { const T = rnd(1.6, 2.6), d = BOWL * rnd(0.8, 1.5); toss(v, 'slab', x + Math.sin(a) * 4, G + 3, z + Math.cos(a) * 4, Math.sin(a) * d / T, 4.9 * T, Math.cos(a) * d / T, rnd(0.8, 1.5)); } }
  for (const [k, n] of [['wing', 3], ['tail', 1], ['wheel', 3], ['sheet', 4]] as const) for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), T = rnd(1.8, 3.2), d = BOWL * rnd(1.4, 2.7), b = toss(v, k, x, G + 4, z, Math.sin(a) * d / T, 4.9 * T, Math.cos(a) * d / T, k === 'sheet' ? 0.6 : 1); if (k === 'wing' || k === 'tail') b.burn = rnd(9, 22); }
  m.jobs.push({ t: w.time + 0.12, go: () => { const o = lip(v, x, z); v.root.add(o); m.lips.push(o); if (m.lips.length > 6) { const q = m.lips.shift()!; v.root.remove(q); q.geometry.dispose(); } } }); m.bowls.push({ x, z, y: G, t0: w.time, end: w.time + 75 }); if (m.bowls.length > 5) m.bowls.shift();
}

export const ext: Ext<{ pits: number; bowls: number; thrown: number }> = {
  id: 'thrown', name: 'Thrown earth and wreckage', blurb: 'Big blasts throw soil, trees, fences and wrecks into the air and let them fall.',
  state: () => ({ pits: 0, bowls: 0, thrown: 0 }),
  sim: { on(w, e, s) { if (e.t === 'boom' && e.size === 'deep') s.pits++; else if (e.t === 'boom' && e.size === 'bomb' && w.strikes.some(q => q.kind === 'cessna' && dist(q.x, q.z, e.x, e.z) < 12)) s.bowls++; else if (e.t === 'died' && e.how === 'boom') { const u = w.units.get(e.u); if (u && pit(w, u.x, u.z)) s.thrown++; } } },
  view: {
    init(v) { const b = {} as Mem['b']; for (const k of Object.keys(KIND) as K[]) { const q = v.batch(KIND[k][0](), KIND[k][1], true); q.mesh.castShadow = k !== 'lump' && k !== 'kit'; v.root.add(q.mesh); b[k] = { b: q, next: 0, n: 0, dirty: false }; } v.mem.m = { b, air: [], rides: [], jobs: [], lips: [], bowls: [], fires: [] } as Mem; },
    event(v, w, e) {
      const m = v.mem.m as Mem; if (e.t === 'crater') { if (e.r >= BIG) sink(v, m, e.x, e.z, e.r); return; }
      if (e.t === 'died') { const u = w.units.get(e.u), s = u && pit(w, u.x, u.z); if (!u || !s || u.def.cls === 'air' || u.def.cls === 'struct' || !v.seeGround(u.x, u.z)) return;
        if (u.def.cls === 'inf') { if (!u.def.beast) for (let i = 0; i < 4; i++) fling(v, 'kit', s.x, s.z, u.x + rnd(-2, 2), u.z + rnd(-2, 2), rnd(9, 19), rnd(3, 11), rnd(0.9, 1.3)); return; }
        const g = v.visual(e.u)?.group; if (e.how !== 'boom' || !g || !g.children.length || m.rides.length > 11) return; const heavy = u.def.cls === 'heavy', a = Math.atan2(u.x - s.x, u.z - s.z) + rnd(-0.4, 0.4), out = rnd(3, 9), near = 1 - dist(u.x, u.z, s.x, s.z) / (s.r + 4);
        Q.copy(g.quaternion); g.quaternion.identity(); BOX.setFromObject(g); g.quaternion.copy(Q); g.updateMatrixWorld(true); const lo = BOX.min.clone().sub(g.position), hi = BOX.max.clone().sub(g.position); if (!Number.isFinite(lo.x + hi.y)) { lo.set(-1.6, 0, -3); hi.set(1.6, 2.4, 3); }
        m.rides.push({ g, p: g.position.clone().setY(g.position.y + 1), v: new THREE.Vector3(Math.sin(a) * out, (heavy ? 12 : 16) + near * 6 + rnd(-1, 2), Math.cos(a) * out), q: g.quaternion.clone(), ax: new THREE.Vector3(rnd(-1, 1), rnd(-0.3, 0.3), rnd(-0.5, 0.5)).normalize(), rate: rnd(1.1, 2.3) * (heavy ? 0.8 : 1.2), lo, hi, t: 0, hops: 0, rest: 0, heavy, tr: 0, aim: new THREE.Quaternion(), low: 1 });
      } else if (e.t === 'boom' && e.size === 'deep') { if (v.team < 0 || v.seeGround(e.x, e.z)) upheaval(v, w, e.x, e.z, e.r); }
      else if (e.t === 'boom' && e.size === 'bomb') { if (w.strikes.some(q => q.kind === 'cessna' && Math.abs(w.time - q.t) < 2 && dist(q.x, q.z, e.x, e.z) < 12) && (v.team < 0 || v.seeGround(e.x, e.z))) crater(v, w, e.x, e.z); }
    },
    frame(v, w, _s, dt0) {
      const m = v.mem.m as Mem, dt = Math.min(dt0, 0.1); for (let i = m.jobs.length - 1; i >= 0; i--) if (w.time >= m.jobs[i].t) { const j = m.jobs[i]; m.jobs[i] = m.jobs[m.jobs.length - 1]; m.jobs.pop(); if (w.time - j.t < 1) j.go(); }
      if (m.rides.length) stepRides(v, m, dt); if (dt <= 0) return; if (m.air.length) stepBodies(v, m, dt);
      for (let i = m.bowls.length - 1; i >= 0; i--) { const b = m.bowls[i], k = (b.end - w.time) / (b.end - b.t0); if (k <= 0) { m.bowls.splice(i, 1); continue; } if (v.every('bw' + i, 0.32 + (1 - k) * 0.9, dt)) v.fx('x_bowl_smoke', b.x, v.ground(b.x, b.z), b.z, 0.65 + k * 0.45); }
      for (let i = m.fires.length - 1; i >= 0; i--) { const f = m.fires[i]; if (w.time > f.end) { m.fires.splice(i, 1); continue; } if (v.every('bf' + i, 0.13, dt)) v.fx('x_bit_fire', f.b.p.x, f.b.p.y, f.b.p.z, 1); }
    },
  },
  probe: (_w, s) => ({ pits: s.pits, bowls: s.bowls, vehiclesThrown: s.thrown }),
};
