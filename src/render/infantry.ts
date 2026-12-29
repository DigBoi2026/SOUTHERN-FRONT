// How soldiers and dogs move. Every figure is one skeleton that is solved each frame: feet stay where they were put down, knees and ankles
// follow from that, and stances (stand, aim, crouch, kneel, prone, sit) are sets of numbers that flow into one another.
// drill.ts decides where each man goes and what he is doing; this file only makes the body do it. Nothing here is seen by the rules.
// Lengths are in figure units (1.8 m men) with world directions, measured from the ground under the hips; S turns them into metres.
import * as THREE from 'three';
import { clamp, wrap } from '../sim/core';

export type Stance = 'stand' | 'aim' | 'crouch' | 'kneel' | 'prone' | 'sit' | 'lean' | 'hang';
interface Lib { parts: { name: string; pivot: THREE.Vector3; parent?: string; geo: THREE.BufferGeometry }[]; muzzles: { part: string; at: [number, number, number] }[] }
interface Slot { mesh: THREE.InstancedMesh; m: Float32Array; o: Float32Array }
/** One leg: where it hangs, its two bones at rest, and the frames that turn those bones into any other position. */
interface Limb { hip: number[]; a: number[]; b: number[]; l1: number; l2: number; ra: number[]; rb: number[]; thigh: Slot; shin: Slot; foot?: Slot; back: boolean; home: number[] }
interface Rig { key: string; dog: boolean; pact: boolean; S: number; K: number; tube: boolean; sky: boolean; legs: Limb[]; hull: Slot; head: Slot; headAt: number[]; armL?: Slot; armR?: Slot; sh: number[]; tail?: Slot; tailAt: number[]; gun?: Slot; gunAt: number[]; hipY: number; ankle: number; toe: number; muz: number[]; sit?: Slot; max: number }
interface Foot { x: number; y: number; z: number; yaw: number; /** 0 to 1 through a step, below 0 on the ground */ t: number; dur: number; sx: number; sy: number; sz: number; lift: number; pitch: number; /** where in the stride it left the ground */ off: number }

/** hips up, hips fore, lean, twist, roll, weapon pitch, head pitch, head turn, then x z raise pitch for the left and right foot, then the left arm by itself */
const HY = 0, HZ = 1, BACK = 2, TWIST = 3, ROLL = 4, ARM = 5, HEAD = 6, LOOK = 7, LF = 8, RF = 12, ARML = 16, NP = 17;
const POSE: Record<Stance, number[]> = {
  stand: [0.925, 0, 0.05, 0, 0, 0.62, 0.03, 0, 0.115, 0.08, 0, 0, -0.115, -0.08, 0, 0, 0],
  aim: [0.885, -0.02, 0.1, 0, 0, 0, 0.05, 0, 0.13, 0.24, 0, 0, -0.17, -0.24, 0.015, 0.1, 0],
  crouch: [0.66, -0.1, 0.52, 0, 0, 0.42, 0.02, 0, 0.16, 0.2, 0, 0, -0.16, -0.24, 0.07, 0.5, 0],
  kneel: [0.5, -0.1, 0.16, 0, 0, 0, 0.05, 0, 0.16, 0.33, 0, 0, -0.17, -0.43, 0.125, 1.05, 0],
  prone: [0.15, 0.02, 1.33, 0, 0, -0.01, 0.0, 0, 0.27, -0.78, 0.0, 2.5, -0.24, -0.8, 0.0, 2.5, 0],
  sit: [0.16, -0.24, 0.2, 0, 0, 0.75, 0.2, 0, 0.17, 0.22, 0, 0, -0.25, 0.42, 0, -0.2, 0],
  lean: [0.84, -0.08, 0.26, 0, 0, 0, 0.08, 0, 0.13, 0.2, 0, 0, -0.17, -0.3, 0.02, 0.15, 0],
  hang: [0.93, 0, 0.1, 0, 0, 0.9, 0.4, 0, 0.11, 0.1, 0, 0.6, -0.11, 0.02, 0, 0.7, 0],
};

/** What the drill asks of a body this frame. */
export interface Ask { stance: Stance; /** heading */ yaw: number; /** weapon elevation, up positive */ aim: number; /** look about as if nothing is wrong */ calm: boolean; /** keep low while moving */ low: boolean; /** weapon up while moving */ ready: boolean; /** seconds since this man fired, and since the squad did */ shot: number; burst: number; /** seconds the weapon takes to load again, 0 when he has nothing to load */ load: number; /** throwing himself down: flat even while he is still moving, and how far round he has rolled */ dive?: boolean; spin?: number; /** head turned this far and up this much */ look: number; up: number; /** dogs: which way the gun points */ gun: number; /** dogs: knocked off their stride and sliding, 1 down to 0 */ skid?: number }
export interface Body {
  rig: Rig; seed: number; x: number; z: number; y: number; vx: number; vz: number; sp: number; ax: number; yaw: number; turn: number; ph: number; go: boolean; feet: Foot[]; p: number[]; gr: number;
  /** springs: a blow, recoil */ b: number; vb: number; r: number; vr: number; still: number; sitT: number; /** muzzle in the world, and when it was worked out */ muz: number[]; mt: number; slip: number; /** how long he had been standing, and what is left of a hand signal */ still0: number; sig: number; /** drawn a little larger as the camera pulls back, so weapons can still be told apart */ big: number; /** the last blow that sent it sliding, by its time */ hurt?: number;
}
export interface Fallen { b: Body; how: number; t: number; dir: number; p0: number[]; mats?: { s: Slot; m: Float32Array }[]; dmg: number; /** what is missing */ gone: number; gibs: Gib[]; /** thrown through the air: metres a second */ fly?: number[]; /** seconds he goes on moving once he is down */ last: number; blood: number; bled: number; spurt: number }

const lerp = (a: number, b: number, k: number) => a + (b - a) * k, sm = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const norm = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
/** Column frame of a bone running along d, hinged about x: X = hinge, Y = back up the bone. Written into o. */
function frame(o: number[], x0: number, x1: number, x2: number, d0: number, d1: number, d2: number) {
  const l = Math.hypot(d0, d1, d2) || 1, y0 = -d0 / l, y1 = -d1 / l, y2 = -d2 / l; let z0 = x1 * y2 - x2 * y1, z1 = x2 * y0 - x0 * y2, z2 = x0 * y1 - x1 * y0; const q = Math.hypot(z0, z1, z2) || 1; z0 /= q; z1 /= q; z2 /= q;
  o[0] = y1 * z2 - y2 * z1; o[1] = y2 * z0 - y0 * z2; o[2] = y0 * z1 - y1 * z0; o[3] = y0; o[4] = y1; o[5] = y2; o[6] = z0; o[7] = z1; o[8] = z2;
}
/** posed frame times the inverse of the frame at rest */
function turn(o: number[], p: number[], r: number[]) { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[j * 3 + i] = p[i] * r[j] + p[3 + i] * r[3 + j] + p[6 + i] * r[6 + j]; }
/** Rotation as columns: yaw, then pitch, then roll. */
function rot(o: number[], ry: number, rx: number, rz: number) {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  o[0] = c * e + d * f * b; o[1] = a * f; o[2] = c * f * b - d * e; o[3] = d * e * b - c * f; o[4] = a * e; o[5] = d * f + c * e * b; o[6] = a * d; o[7] = -b; o[8] = a * c;
}
const T1: number[] = [], T2: number[] = [], RH: number[] = [], RA: number[] = [], RX: number[] = [], PK: number[] = [];

/** Boots put down since the ground last looked: x, z, heading, size. Read and emptied by x-wheelmarks. */
export const TREAD: number[] = [];
/** Blood on the ground since it last looked: x, z, heading, size, kind (0 pool, 1 spatter, 2 thrown one way, 3 drip), seconds it takes to spread. Read and emptied by x-gore. */
export const BLOOD: number[] = [];
export type Wound = 'hit' | 'kill' | 'burst' | 'drip' | 'spurt' | 'land';
/** How a man was killed: blast 0..1 (1 = it went off under him), heavy = by a round meant for vehicles, head = a marksman's shot; which way it threw him. */
export interface Hurt { blast: number; heavy: boolean; head: boolean; dx: number; dz: number }
/** Something that has come off and is flying, or lies where it fell. */
interface Gib { s: { s: Slot; o: number[] }[]; c: number[]; p: number[]; v: number[]; yaw: number; pitch: number; w: number; wp: number; t: number; down: number; r: number; k: number; /** last drip */ d: number }
const HEAD_OFF = 1, ARML_OFF = 2, LEGS_OFF = [8, 16], SHINS_OFF = [32, 64], ALL_OFF = 128;
export class Infantry {
  private rigs = new Map<string, Rig>(); private sold: Record<string, THREE.InstancedMesh> = {}; private rec: { s: Slot; m: Float32Array }[] | null = null;
  private lib!: (k: string) => Lib; time = 0; ground: (x: number, z: number) => number = () => 0; /** a heavy foot comes down */ step: (x: number, y: number, z: number, b: Body) => void = () => {}; private far = 0;
  // the figure being written: its place in the world, scale and dress
  private wx = 0; private wy = 0; private wz = 0; private S = 1; private seed = 0; private team = 0; private dmg = 0; private blood = 0; private cut = 0; /** the player allows blood */ gory = true; /** draws a wound */ gore: (k: Wound, x: number, y: number, z: number, dx: number, dy: number, dz: number, size: number) => void = () => {};
  bind(sold: Record<string, THREE.InstancedMesh>, lib: (k: string) => Lib) { this.sold = sold; this.lib = lib; this.rigs.clear(); this.stump = this.slot('gore_stump'); this.meat = this.slot('gore_meat'); this.bone = this.slot('gore_bone'); }
  private stump?: Slot; private meat?: Slot; private bone?: Slot;

  private slot(name: string): Slot | undefined { const mesh = this.sold[name]; return mesh && { mesh, m: mesh.instanceMatrix.array as Float32Array, o: mesh.geometry.attributes.iObj.array as Float32Array }; }
  rig(key: string): Rig {
    const had = this.rigs.get(key); if (had) return had; const l = this.lib(key), pact = key.endsWith('_e'), at = (n: string) => l.parts.find(p => p.name === n)!, piv = (n: string) => { const p = l.parts.find(q => q.name === n)?.pivot; return p ? [p.x, p.y, p.z] : [0, 0, 0]; }, dog = l.parts.some(p => p.name === 'legFL');
    const S = dog ? (pact ? 1.2 : 1.3) : pact ? 1.27 : 1;
    const limb = (n: string, back: boolean): Limb => {
      const hip = piv('leg' + n), a = piv('shin' + n); let b: number[]; if (dog) { const q = at('shin' + n).geo; if (!q.boundingBox) q.computeBoundingBox(); b = [0, -(hip[1] + a[1]) + 0.02, 0.012]; } else b = piv('foot' + n);
      const pz = back ? -1 : 1, d = [a[0] + b[0], a[1] + b[1], a[2] + b[2]], X = norm([-pz * d[1], pz * d[0], 0]), sg = back ? -1 : 1, ra: number[] = [], rb: number[] = []; frame(ra, X[0] * sg, X[1] * sg, 0, a[0], a[1], a[2]); frame(rb, X[0] * sg, X[1] * sg, 0, b[0], b[1], b[2]);
      return { hip, a, b, l1: Math.hypot(...a), l2: Math.hypot(...b), ra, rb, thigh: this.slot(key + 'leg' + n)!, shin: this.slot(key + 'shin' + n)!, foot: this.slot(key + 'foot' + n), back, home: [hip[0] + d[0], hip[1] + d[1], hip[2] + d[2]] };
    };
    const legs = dog ? ['FL', 'FR', 'BL', 'BR'].map(n => limb(n, true)) : [limb('L', false), limb('R', false)], id = key.replace(/_e$/, ''), hipY = dog ? (legs[0].hip[1] + legs[2].hip[1]) / 2 : piv('hull')[1], mz = l.muzzles[0]?.at ?? [0, 0, 0.5];
    const r: Rig = { key, dog, pact, S, K: dog ? legs[2].hip[1] / 0.6 : hipY / 0.95, tube: id === 'at' || id === 'manpad', sky: id === 'manpad' || id === 'manpad_b', legs, hull: this.slot(key + 'hull')!, head: this.slot(key + 'head')!, headAt: piv('head'), armL: this.slot(key + 'armL'), armR: this.slot(key + 'armR'), sh: piv('armL'), tail: this.slot(key + 'tail'), tailAt: piv('tail'), gun: this.slot(key + 'gun'), gunAt: piv('gun'), hipY, ankle: dog ? 0.02 : legs[0].home[1], toe: pact ? 0.2 : 0.145, muz: [...mz], sit: this.slot(key + '_sit'), max: this.sold[key + 'hull'].instanceMatrix.count };
    this.rigs.set(key, r); return r;
  }
  body(key: string, seed: number, x: number, y: number, z: number, yaw: number): Body {
    const rig = this.rig(key), b: Body = { rig, seed, x, y, z, vx: 0, vz: 0, sp: 0, ax: 0, yaw, turn: 0, ph: seed % 1, go: false, feet: [], p: [...POSE.stand], gr: 0, b: 0, vb: 0, r: 0, vr: 0, still: 0, sitT: 0, muz: [0, 0, 0], mt: -99, slip: 0, still0: 0, sig: 0, big: 1 }; this.place(b); return b;
  }
  /** Both feet down where they belong, for a body that has just appeared or been moved. */
  private place(b: Body) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), R = b.rig; b.feet = R.legs.map((l, i) => { const hx = R.dog ? l.home[0] : b.p[LF + i * 4] * R.K, hz = R.dog ? l.home[2] : b.p[LF + 1 + i * 4] * R.K, x = b.x + (hx * c + hz * s) * R.S, z = b.z + (-hx * s + hz * c) * R.S; return { x, y: this.ground(x, z), z, yaw: b.yaw, t: -1, dur: 1, sx: x, sy: 0, sz: z, lift: 0, pitch: 0, off: 0 }; }); }
  /** A blow from the front (k > 0) or behind, and from one side. */
  hit(b: Body, k: number, side: number) { b.vb -= k * 4.2; b.vr += side * 3; }

  // ------------------------------------------------------------ writing matrices
  private put(s: Slot | undefined, x: number, y: number, z: number, r: number[]) {
    if (!s) return; const k = s.mesh.count; if (k >= s.mesh.instanceMatrix.count) return; const m = s.m, i = k * 16, S = this.S, o = k * 4;
    m[i] = r[0] * S; m[i + 1] = r[1] * S; m[i + 2] = r[2] * S; m[i + 3] = 0; m[i + 4] = r[3] * S; m[i + 5] = r[4] * S; m[i + 6] = r[5] * S; m[i + 7] = 0; m[i + 8] = r[6] * S; m[i + 9] = r[7] * S; m[i + 10] = r[8] * S; m[i + 11] = 0; m[i + 12] = this.wx + x * S; m[i + 13] = this.wy + y * S; m[i + 14] = this.wz + z * S; m[i + 15] = 1;
    s.o[o] = this.seed; s.o[o + 1] = this.team; s.o[o + 2] = this.dmg; s.o[o + 3] = -this.blood; s.mesh.count = k + 1; if (this.rec) this.rec.push({ s, m: m.slice(i, i + 16) });
  }
  /** Bends one leg from hip h to ankle t, knee towards pole q. Returns the ankle actually reached in t. */
  private leg(l: Limb, h0: number, h1: number, h2: number, t: number[], q0: number, q1: number, q2: number, off = false) {
    let d0 = t[0] - h0, d1 = t[1] - h1, d2 = t[2] - h2, d = Math.hypot(d0, d1, d2) || 1e-4; const mx = (l.l1 + l.l2) * 0.997, mn = Math.abs(l.l1 - l.l2) + 0.05; d0 /= d; d1 /= d; d2 /= d; if (d > mx || d < mn) { d = clamp(d, mn, mx); t[0] = h0 + d0 * d; t[1] = h1 + d1 * d; t[2] = h2 + d2 * d; }
    const k = (l.l1 * l.l1 - l.l2 * l.l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l.l1 * l.l1 - k * k)), dot = q0 * d0 + q1 * d1 + q2 * d2; let e0 = q0 - d0 * dot, e1 = q1 - d1 * dot, e2 = q2 - d2 * dot; const el = Math.hypot(e0, e1, e2) || 1; e0 /= el; e1 /= el; e2 /= el;
    const K0 = h0 + d0 * k + e0 * h, K1 = h1 + d1 * k + e1 * h, K2 = h2 + d2 * k + e2 * h, sg = l.back ? -1 : 1, x0 = (e1 * d2 - e2 * d1) * sg, x1 = (e2 * d0 - e0 * d2) * sg, x2 = (e0 * d1 - e1 * d0) * sg;
    frame(T1, x0, x1, x2, K0 - h0, K1 - h1, K2 - h2); turn(T2, T1, l.ra); this.put(l.thigh, h0, h1, h2, T2); if (off) { this.put(this.stump, K0, K1, K2, T1); return; } frame(T1, x0, x1, x2, t[0] - K0, t[1] - K1, t[2] - K2); turn(T2, T1, l.rb); this.put(l.shin, K0, K1, K2, T2);
  }

  // ------------------------------------------------------------ steps
  /** Works out speed from where the body was last time, and starts, swings and lands each foot. */
  private walk(b: Body, x: number, y: number, z: number, dt: number, home: (i: number, o: number[]) => void, gait: { duty: number; cyc: number; off: number[]; rise: number; ahead: number; /** metres a foot can be behind its hip, up on the toe, and in front of it, heel down */ reach: number; fore: number }, down: boolean) {
    const R = b.rig, S = R.S, n = b.feet.length, was = b.go; b.go = b.sp > (was ? 0.3 : 0.5) && !down; const w = [0, 0], step = b.sp / Math.max(0.2, gait.cyc);   // metres travelled in one full cycle is cyc
    if (b.go) {
      if (!was) { // off the foot that is furthest behind
        let back = 0, bd = 1e9; b.feet.forEach((f, i) => { const d = (f.x - x) * b.vx + (f.z - z) * b.vz; if (d < bd) { bd = d; back = i; } }); b.ph = gait.duty - gait.off[back] + 2;
        b.feet.forEach((f, i) => { if (f.t < 0) return; const p = (b.ph + gait.off[i]) % 1; if (p < gait.duty) this.land(b, f); else { f.off = p; f.sx = f.x; f.sz = f.z; f.sy = f.y; } }); }
      const p0 = b.ph; b.ph = p0 + dt * step; if (b.ph > 1e4) b.ph -= 1e4;
      for (let i = 0; i < n; i++) {
        const f = b.feet[i], p = (((b.ph + gait.off[i]) % 1) + 1) % 1; home(i, w);
        if (f.t >= 0 && p < f.off) this.land(b, f); if (f.t < 0) { // pushes off when its time comes, or sooner if the body has got away from it
          const ux = f.x - x - w[0], uz = f.z - z - w[1]; if (p < gait.duty && (Math.hypot(ux, uz) < gait.reach || ux * b.vx + uz * b.vz > 0)) continue; f.sx = f.x; f.sz = f.z; f.sy = f.y; f.t = 0; f.off = p; }
        const u = clamp((p - f.off) / Math.max(0.08, 1 - f.off), 0, 1), left = (1 - p) / Math.max(0.05, step), a = gait.ahead * gait.cyc * gait.duty / Math.max(0.1, b.sp);
        const tx = x + (b.vx * (left + a)) + w[0], tz = z + (b.vz * (left + a)) + w[1], e = u * u * (3 - 2 * u) * 0.6 + u * 0.4; f.t = u; f.x = f.sx + (tx - f.sx) * e; f.z = f.sz + (tz - f.sz) * e; const hx = x + w[0], hz = z + w[1], far = Math.hypot(f.x - hx, f.z - hz), lim = (f.x - hx) * b.vx + (f.z - hz) * b.vz > 0 ? gait.fore : gait.reach; if (far > lim) { f.x = hx + ((f.x - hx) * lim) / far; f.z = hz + ((f.z - hz) * lim) / far; } f.y = lerp(f.sy, this.ground(f.x, f.z), e); f.lift = Math.sin(Math.PI * Math.pow(u, 0.72)) * gait.rise; f.yaw += wrap(b.yaw - f.yaw) * Math.min(1, dt * 14);
      }
      return;
    }
    let busy = 0; for (const f of b.feet) if (f.t >= 0) busy++;
    for (let i = 0; i < n; i++) {
      const f = b.feet[i]; home(i, w); const tx = x + w[0], tz = z + w[1], d = Math.hypot(tx - f.x, tz - f.z) / S;
      if (f.t < 0) { if (d < (down ? 0.05 : 0.15) && Math.abs(wrap(b.yaw - f.yaw)) < 0.5) continue; const pair = n === 4 && (b.feet[3 - i].t >= 0 && busy === 1); if (busy && !down && !pair) continue; busy++; f.t = 0; f.sx = f.x; f.sz = f.z; f.sy = f.y; f.dur = down ? 0.34 : clamp(0.2 + d * 0.25, 0.22, 0.42); }
      else if (was) { f.off = 0; f.sx = f.x; f.sz = f.z; f.sy = f.y; f.t = 0; f.dur = 0.2; }   // stopping: the foot in the air comes straight down
      f.t += dt / f.dur; const u = Math.min(1, f.t), e = u * u * (3 - 2 * u); f.x = lerp(f.sx, tx, e); f.z = lerp(f.sz, tz, e); f.y = lerp(f.sy, this.ground(f.x, f.z), e); f.lift = Math.sin(Math.PI * u) * clamp(0.05 + d * 0.12, 0.05, down ? 0.05 : 0.14); f.yaw += wrap(b.yaw - f.yaw) * Math.min(1, u); if (u >= 1) this.land(b, f);
    }
  }
  private land(b: Body, f: Foot) { f.t = -1; f.lift = 0; f.y = this.ground(f.x, f.z); if (!b.rig.dog && b.sp > 0.5 && this.far < 200 && TREAD.length < 2000) TREAD.push(f.x, f.z, f.yaw, b.rig.S * (b.rig.pact ? 1.35 : 1.05)); if (b.sp > 2) this.step(f.x, f.y, f.z, b); }
  private follow(b: Body, x: number, y: number, z: number, yaw: number, dt: number) {
    const jump = Math.hypot(x - b.x, z - b.z) > 2.5 + b.sp * dt * 3; if (dt > 0) {
      const vx = jump ? 0 : (x - b.x) / dt, vz = jump ? 0 : (z - b.z) / dt, k = Math.min(1, dt * 13), s0 = b.sp; b.vx += (vx - b.vx) * k; b.vz += (vz - b.vz) * k; b.sp = Math.hypot(b.vx, b.vz); b.ax += (clamp((b.sp - s0) / dt, -12, 12) - b.ax) * Math.min(1, dt * 8);
      const dy = wrap(yaw - b.yaw), lim = (b.sp > 1 ? 7.5 : 4.2) * dt, y0 = b.yaw; b.yaw += clamp(dy * Math.min(1, dt * 11), -lim, lim); b.turn += (wrap(b.yaw - y0) / dt - b.turn) * Math.min(1, dt * 8); b.still = b.sp < 0.4 ? b.still + dt : 0;
      const fx = b.sp > 0.6 ? b.vx / b.sp : Math.sin(b.yaw), fz = b.sp > 0.6 ? b.vz / b.sp : Math.cos(b.yaw); b.gr += (clamp((this.ground(x + fx * 0.8, z + fz * 0.8) - y) / 0.8, -0.8, 0.8) - b.gr) * Math.min(1, dt * 6);
      const h = Math.min(dt, 0.033); b.vb += (-b.b * 95 - b.vb * 11) * h; b.b += b.vb * h; b.vr += (-b.r * 95 - b.vr * 11) * h; b.r += b.vr * h; }
    b.x = x; b.z = z; b.y = y; if (jump) { b.yaw = yaw; this.place(b); }
  }
  private dress(b: Body, dmg: number, far: number) { this.wx = b.x; this.wy = b.y; this.wz = b.z; this.S = b.rig.S * b.big; this.seed = b.seed; this.team = b.rig.pact ? 1 : 0; this.dmg = dmg; this.far = far; this.blood = 0; this.cut = 0; }

  // ------------------------------------------------------------ two legs
  man(b: Body, x: number, y: number, z: number, a: Ask, dt: number, far: number) {
    const R = b.rig; b.big = 1 + 0.4 * sm(50, 150, far); if (R.dog) { this.dog(b, x, y, z, a, dt, far); return; } this.follow(b, x, y, z, a.yaw, dt); const p = b.p, K = R.K, S = R.S, heavy = R.pact, t = this.time + b.seed * 47, v = b.sp / S / K, run = b.go && !a.dive ? 1 : 0; this.spin = a.spin ?? 0;
    // what the body would like to look like
    const st = b.go && a.stance !== 'hang' && !a.dive ? (a.low ? 'crouch' : 'stand') : a.stance, T = POSE[st]; for (let i = 0; i < NP; i++) PK[i] = T[i];
    const low = a.low ? 1 : 0, jog = sm(1.6, 3.2, v), sprint = sm(5, 7.6, v), breath = Math.sin(t * (b.still < 6 ? 3.2 : 1.7));
    const len = (v < 2 ? 0.42 + 0.2 * v : 0.3 + 0.26 * Math.min(v, 7)) * (1 - 0.24 * low) * (heavy ? 0.94 : 1), duty = lerp(lerp(0.62, 0.42, jog), 0.31, sprint) + 0.07 * low, cyc = 2 * len * K * S, ph = b.ph * Math.PI * 2;
    if (st === 'stand' || st === 'crouch') { if (R.sky && R.tube) PK[ARM] = -0.38; else if (R.tube) PK[ARM] = low ? 0.05 : 0.02; else if (R.sky) PK[ARM] = a.look || a.up ? 0 : 0.8; else if (b.go && a.ready) PK[ARM] = 0.12; else if (b.go) PK[ARM] = lerp(0.7, 0.5, jog); }
    else if (st === 'sit' && R.tube) PK[ARM] = -0.5;
    if (run) {
      PK[HY] = low ? 0.74 : lerp(0.915, 0.845, jog) - 0.02 * sprint; PK[HZ] = 0; PK[BACK] = low ? 0.62 : lerp(lerp(0.07, 0.17, jog), 0.32, sprint); PK[LF] = lerp(0.085, 0.06, sprint); PK[RF] = -PK[LF]; PK[LF + 1] = PK[RF + 1] = PK[LF + 2] = PK[RF + 2] = PK[LF + 3] = PK[RF + 3] = 0;
      PK[TWIST] = Math.sin(ph) * lerp(0.07, 0.17, jog) * (heavy ? 0.7 : 1); PK[ROLL] = Math.cos(ph) * lerp(0.02, 0.05, jog); PK[HEAD] = 0.05 + low * 0.05;
      PK[BACK] += clamp(b.ax * 0.028, -0.24, 0.2); PK[ROLL] += clamp(-b.turn * b.sp * 0.011, -0.24, 0.24);
    } else if (b.ax < -2 && b.still < 0.3) PK[BACK] -= 0.1;
    if (st !== 'prone' && st !== 'sit' && st !== 'hang') { PK[BACK] += clamp(b.gr * 0.42, -0.16, 0.3) * (run ? 1 : 0.35); PK[HY] -= Math.min(0.1, Math.abs(b.gr) * 0.14); }
    if (st === 'aim' || st === 'kneel' || st === 'prone' || st === 'lean') { const up = clamp(a.aim, st === 'prone' ? -0.1 : -0.35, 1.15); PK[ARM] -= up; PK[HEAD] -= up * 0.75; if (st !== 'prone') PK[BACK] -= Math.max(0, up) * 0.4; }
    if (st === 'prone') { PK[HEAD] = -0.02; if (R.key === 'recon') { PK[ARM] = 0.035; } }
    // looking about: the head leads, the shoulders follow
    if (a.calm && !run) { const s1 = Math.sin(t * 0.37) * 0.75 + Math.sin(t * 0.83 + 2) * 0.35; PK[LOOK] = clamp(s1 * 1.1, -1.1, 1.1); PK[TWIST] += st === 'stand' || st === 'kneel' ? PK[LOOK] * 0.3 : 0; if (st === 'stand') { const sh = Math.sin(t * 0.21); PK[ROLL] += sh * 0.035; PK[HY] -= Math.abs(sh) * 0.012; } }
    PK[LOOK] += a.look; PK[HEAD] -= a.up; if (a.up > 0.2 && R.sky && !R.tube) { PK[ARM] = -a.up * 0.9; PK[BACK] -= a.up * 0.2; PK[TWIST] += a.look * 0.75; }
    // loading: the weapon comes down off the shoulder, the left hand works, then it goes back up
    const L = a.load; if (L > 0 && a.shot < L && st !== 'hang' && !run) { const k = sm(0.5, 1.1, a.shot) * (1 - sm(L - 1.0, L - 0.25, a.shot)); PK[ARM] = lerp(PK[ARM], R.tube ? 0.7 : 0.42, k); PK[HEAD] = lerp(PK[HEAD], 0.45, k); PK[ARML] += k * (R.tube ? Math.sin(a.shot * 5.2) * 0.28 : 0.55 * Math.max(0, Math.sin((a.shot - 0.9) / Math.max(0.4, L - 1.6) * Math.PI))); }
    // eased, quicker into trouble than out of it
    if (dt > 0) { const down = PK[HY] < p[HY] - 0.05, fast = 1 - Math.exp(-dt * (run ? 13 : down ? (st === 'prone' ? 10 : 7.5) : 5.5)), arm = 1 - Math.exp(-dt * 9), head = 1 - Math.exp(-dt * 6); for (let i = 0; i < NP; i++) p[i] += (PK[i] - p[i]) * (i === ARM || i === ARML ? arm : i === LOOK || i === HEAD ? head : i === TWIST && run ? 1 - Math.exp(-dt * 22) : fast); }
    if (a.stance === 'sit' && !run) { b.sitT += dt; if (R.sit && b.sitT > 0.75) { this.dress(b, 0, far); rot(RX, b.yaw + Math.sin(t * 0.6) * 0.03, breath * 0.01, 0); this.put(R.sit, 0, 0, 0, RX); b.mt = -99; return; } } else b.sitT = 0;

    const full = ((R.legs[0].l1 + R.legs[0].l2) * 0.99) ** 2, up = (p[HY] + 0.02 - 0.05 * jog) * K - R.ankle;
    this.walk(b, x, y, z, dt, (i, o) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), hx = p[LF + i * 4] * K * S, hz = p[LF + 1 + i * 4] * K * S; o[0] = hx * c + hz * s; o[1] = -hx * s + hz * c; }, { duty, cyc, off: HALF, rise: lerp(lerp(0.09, 0.24, jog), 0.4, sprint) * (1 - 0.35 * low) * (heavy ? 0.8 : 1), ahead: lerp(0.5, 0.37, jog), reach: (Math.sqrt(Math.max(0.05, full - (up - R.toe * 0.8) ** 2)) + R.toe * 0.65) * S * 0.95, fore: Math.sqrt(Math.max(0.05, full - up * up)) * S * 0.92 }, st === 'prone' || st === 'sit' || p[HY] < 0.3);
    // recoil, breath, the bounce of the stride
    const one = a.shot < 0.6 ? Math.exp(-a.shot * 9) * Math.min(1, a.shot * 60) * (R.tube ? 0.17 : 0.09) : 0, many = a.burst < 1.05 ? Math.max(0, Math.sin(a.burst * 42 + b.seed * 20)) * 0.035 : 0, kick = (one + many) * (heavy ? 0.7 : 1), bob = run ? Math.cos(2 * (ph - Math.PI * duty)) * lerp(0.016, -0.038, jog) : 0, br = run ? 0 : breath * 0.006;
    // the section commander's arm goes up when they are to move, and he waves them on
    if (run && b.still0 > 3 && b.seed === 0 && !heavy && !R.tube && !R.sky) b.sig = 1.5; b.still0 = run ? 0 : b.still; if (b.sig > 0) b.sig -= dt; const signal = b.sig > 0 ? sm(0, 0.3, b.sig) * sm(1.5, 1.2, b.sig) * (1.9 + Math.sin(b.sig * 11) * 0.35) : 0;
    this.dress(b, 0, far); const cy = Math.cos(b.yaw), sy = Math.sin(b.yaw), back = p[BACK] + b.b - kick * 0.7 + br, hz = p[HZ] * K - kick * 0.12, hx = run ? Math.cos(ph - Math.PI * duty) * lerp(0.03, 0.012, jog) : 0;
    this.pose(b, hx * cy + hz * sy, p[HY] * K + bob * K - Math.abs(b.b) * 0.12, -hx * sy + hz * cy, back, p[TWIST], p[ROLL] + b.r, p[ARM] - kick * 1.1 + br * 1.5 + (run ? Math.sin(ph * 2) * 0.03 : 0), p[ARML] + kick * 0.4 + (run && !a.ready && !low && !R.tube && !R.sky ? jog * (0.42 + Math.sin(ph + Math.PI) * 0.62) : 0) - signal, p[HEAD] - b.b * 0.3, p[LOOK], a.stance === 'hang');
  }

  /** Writes a whole figure from its hip position, bends and feet. */
  private spin = 0;
  private pose(b: Body, hx: number, hy: number, hz: number, back: number, twist: number, roll: number, arm: number, armL: number, head: number, look: number, hang: boolean) {
    const R = b.rig, p = b.p, K = R.K, S = this.S, near = this.far < 230, tilt = Math.abs(Math.sin(back)), lie = (Math.atan(b.gr) * Math.sin(back)); back -= Math.abs(back) > 1 ? lie : 0;
    rot(RH, b.yaw + twist, back, roll); if (this.spin) { const c = Math.cos(this.spin), s = Math.sin(this.spin); hy += 0.1 * (1 - c) * K; for (let i = 0; i < 3; i++) { const X = RH[i], Z = RH[6 + i]; RH[i] = X * c - Z * s; RH[6 + i] = X * s + Z * c; } } this.put(R.hull, hx, hy, hz, RH); const at = (v: number[], sx: number, o: number[]) => { const X = v[0] * sx, Y = v[1] - R.hipY, Z = v[2]; o[0] = hx + RH[0] * X + RH[3] * Y + RH[6] * Z; o[1] = hy + RH[1] * X + RH[4] * Y + RH[7] * Z; o[2] = hz + RH[2] * X + RH[5] * Y + RH[8] * Z; };
    at(R.headAt, 1, T3); rot(RX, b.yaw + twist * 0.5 + clamp(look, -1.25, 1.25), clamp(head, back - 1.45, back + 0.8), roll * 0.5); if (this.cut & HEAD_OFF) this.put(this.stump, T3[0], T3[1] , T3[2], RH); else this.put(R.head, T3[0], T3[1], T3[2], RX);
    rot(RA, b.yaw + twist, arm - (tilt > 0.9 ? lie : 0), roll); at(R.sh, -1, T3); this.put(R.armR, T3[0], T3[1], T3[2], RA); const z = R.muz; b.muz[0] = this.wx + (T3[0] + RA[0] * z[0] + RA[3] * z[1] + RA[6] * z[2]) * S; b.muz[1] = this.wy + (T3[1] + RA[1] * z[0] + RA[4] * z[1] + RA[7] * z[2]) * S; b.muz[2] = this.wz + (T3[2] + RA[2] * z[0] + RA[5] * z[1] + RA[8] * z[2]) * S; b.mt = this.time;
    if (Math.abs(armL) > 0.002) rot(RA, b.yaw + twist, arm + armL - (tilt > 0.9 ? lie : 0), roll); at(R.sh, 1, T3); if (this.cut & ARML_OFF) this.put(this.stump, T3[0], T3[1], T3[2], RA); else this.put(R.armL, T3[0], T3[1], T3[2], RA);
    // the hips turn a little less than the shoulders
    rot(RX, b.yaw + twist * 0.3, back, roll * 0.5); const cy = Math.cos(b.yaw), sy = Math.sin(b.yaw);
    for (let i = 0; i < 2; i++) {
      const l = R.legs[i], f = b.feet[i], sx = i ? -1 : 1, H = l.hip[0], h0 = hx + RX[0] * H, h1 = hy + RX[1] * H, h2 = hz + RX[2] * H, raise = p[LF + 2 + i * 4], shinless = !!(this.cut & SHINS_OFF[i]), toe = R.toe, ank = R.ankle; let pitch = p[LF + 3 + i * 4], fy = f.yaw + sx * 0.12; if (this.cut & LEGS_OFF[i]) { this.put(this.stump, h0, h1, h2, RX); continue; }
      if (hang) { const sw = Math.sin(this.time * 1.6 + i * 1.3 + b.seed * 9) * 0.1; TA[0] = h0 + sy * (0.08 + sw) * K; TA[1] = h1 - 0.8 * K; TA[2] = h2 + cy * (0.08 + sw) * K; fy = b.yaw; }
      else {
        const fx = Math.sin(fy), fz = Math.cos(fy); TA[0] = (f.x - this.wx) / S; TA[1] = (f.y - this.wy) / S + ank + (raise + f.lift) * K; TA[2] = (f.z - this.wz) / S;
        if (f.t >= 0 && b.go) pitch += f.t < 0.35 ? lerp(f.pitch, 0.7, f.t / 0.35) : lerp(0.7, -0.22, sm(0.35, 0.95, f.t));
        else if (f.t < 0) { // on the ground: the heel comes up when the leg runs out
          const mx = (l.l1 + l.l2) * 0.985, reach = (q: number) => { const c = Math.cos(q), s = Math.sin(q); return Math.hypot(TA[0] + fx * (toe * (1 - c) + ank * s) - h0, TA[1] - ank + ank * c + toe * s - h1, TA[2] + fz * (toe * (1 - c) + ank * s) - h2); };
          if (pitch < 0.9 && reach(0) > mx) { let lo = 0, hi = 1.25; for (let k = 0; k < 5; k++) { const q = (lo + hi) / 2; if (reach(q) > mx) lo = q; else hi = q; } const c = Math.cos(hi), s = Math.sin(hi); TA[0] += fx * (toe * (1 - c) + ank * s); TA[1] += -ank + ank * c + toe * s; TA[2] += fz * (toe * (1 - c) + ank * s); pitch = Math.max(pitch, hi); }
          f.pitch = pitch; }
      }
      // knees point the way the hips and the boot do
      const mix = 0.35 * (1 - tilt); this.leg(l, h0, h1, h2, TA, lerp(RX[6], Math.sin(fy), mix) + RX[0] * sx * (0.1 + 0.25 * (1 - Math.min(1, hy / (0.8 * K)))), RX[7], lerp(RX[8], Math.cos(fy), mix) + RX[2] * sx * (0.1 + 0.25 * (1 - Math.min(1, hy / (0.8 * K)))), shinless);
      if (near && !shinless) { rot(T2, fy, pitch, 0); this.put(l.foot, TA[0], TA[1], TA[2], T2); }
    }
  }

  // ------------------------------------------------------------ four legs
  private dog(b: Body, x: number, y: number, z: number, a: Ask, dt: number, far: number) {
    const x0 = b.x, z0 = b.z, sk = a.skid ?? 0, wide = sm(0, 0.35, sk); this.follow(b, x, y, z, a.yaw, dt); const R = b.rig, m = R.pact, S = R.S, K = R.K, t = this.time + b.seed * 31, v = b.sp / S / Math.sqrt(K), trot = sm(1.3, 2.4, v), gal = sm(4.6, 6.2, v), still = b.go ? 0 : 1;
    // walk: one foot after another. Trot: diagonal pairs. Gallop: hind feet, then fore feet, then all four off the ground
    for (let i = 0; i < 4; i++) OFF[i] = lerp(lerp(WALK[i], TROT[i], trot), GAL[i], gal); const cyc = K * S * lerp(lerp(0.5 + 0.22 * v, 0.62 + 0.24 * v, trot), 1.25 + 0.125 * v, gal), duty = lerp(lerp(0.62, 0.42, trot), 0.2, gal), cy = Math.cos(b.yaw), sy = Math.sin(b.yaw), ph = b.ph * Math.PI * 2;
    if (sk > 0) { // legs braced wide and dragged along with it, all four on the ground
      const e = 1 - Math.exp(-dt * 16), go = Math.hypot(x - x0, z - z0) < 2; R.legs.forEach((l, i) => { const f = b.feet[i], hx = l.home[0] * (1 + 1.1 * wide), hz = l.home[2] * (1 + 0.4 * wide), tx = x + (hx * cy + hz * sy) * S, tz = z + (-hx * sy + hz * cy) * S; if (go) { f.x += x - x0; f.z += z - z0; } f.x += (tx - f.x) * e; f.z += (tz - f.z) * e; f.y = this.ground(f.x, f.z); f.t = -1; f.lift = f.pitch = 0; }); b.go = false;
    } else this.walk(b, x, y, z, dt, (i, o) => { const h = R.legs[i].home; o[0] = (h[0] * cy + h[2] * sy) * S; o[1] = (-h[0] * sy + h[2] * cy) * S; }, { duty, cyc, off: OFF, rise: K * lerp(lerp(0.05, 0.11, trot), 0.17, gal), ahead: 0.45, reach: R.legs[2].hip[1] * S * 1.25, fore: R.legs[2].hip[1] * S * 1.25 }, false);
    if (dt > 0) b.slip += ((b.go ? 1 : 0) - b.slip) * Math.min(1, dt * 7); const on = b.slip, kick = a.burst < 1.1 ? Math.max(0, Math.sin(a.burst * 40)) * 0.035 : 0, br = Math.sin(t * (m ? 1.3 : 5.5)) * still;
    const spine = Math.sin(ph + 0.9) * 0.15 * gal * on, bob = on * (gal * (Math.sin(ph - 0.6) * 0.055 - 0.05) + (1 - gal) * Math.abs(Math.sin(ph)) * 0.022 * trot) * K + br * 0.006, slope = -Math.atan(b.gr) * (b.sp > 0.6 ? 1 : 0.9), pit = slope + spine - kick * 0.6 + b.b * 0.6 - clamp(b.ax * 0.012, -0.12, 0.12), roll = b.r + clamp(-b.turn * b.sp * 0.008, -0.3, 0.3);
    this.dress(b, 0, far); this.hound(b, bob * (1 - wide) - 0.02 * K * on - 0.17 * K * wide, pit, roll, 0, kick, a, on, gal, still);
  }
  private hound(b: Body, up: number, pit: number, roll: number, dead: number, kick: number, a: Ask | null, on: number, gal: number, still: number) {
    const R = b.rig, m = R.pact, S = this.S, t = this.time + b.seed * 31, hy = R.hipY * 0.92; rot(RH, b.yaw, pit, roll); const at = (v: number[], o: number[]) => { const Y = v[1] - hy; o[0] = RH[0] * v[0] + RH[3] * Y + RH[6] * v[2]; o[1] = hy * (1 - dead) + up + RH[1] * v[0] + RH[4] * Y + RH[7] * v[2]; o[2] = RH[2] * v[0] + RH[5] * Y + RH[8] * v[2]; };
    at(ZERO, T3); this.put(R.hull, T3[0], T3[1], T3[2], RH); const sniff = still * (1 - dead) * Math.max(0, Math.sin(t * 0.31) - 0.45) * (a && a.burst < 5 ? 0 : 1), look = still * (1 - dead) * (Math.sin(t * 0.53) * 0.5 + Math.sin(t * 1.21 + 1) * 0.2);
    at(R.headAt, T3); rot(RX, b.yaw + look * (1 - sniff), pit * 0.3 + sniff * 0.9 + on * 0.1 - gal * 0.08 + dead * 0.3, roll + look * 0.15); this.put(R.head, T3[0], T3[1], T3[2], RX);
    at(R.tailAt, T3); rot(RX, b.yaw + Math.sin(t * (m ? 1.1 : 7)) * (m ? 0.2 : 0.45) * (0.35 + still * 0.65) * (1 - dead), pit + (m ? -on * 0.25 + Math.sin(t * 1.7) * 0.08 * (1 - dead) : -on * 0.5), roll); this.put(R.tail, T3[0], T3[1], T3[2], RX);
    if (R.gun) { at(R.gunAt, T3); rot(RX, b.yaw + (a?.gun ?? 0.4), pit - kick - clamp(a?.aim ?? -0.2, -0.3, 0.8), roll); this.put(R.gun, T3[0], T3[1], T3[2], RX); const z = R.muz; for (let q = 0; q < 3; q++) b.muz[q] = (q === 0 ? this.wx : q === 1 ? this.wy : this.wz) + (T3[q] + RX[q] * z[0] + RX[3 + q] * z[1] + RX[6 + q] * z[2]) * S; b.mt = this.time; }
    for (let i = 0; i < 4; i++) {
      const l = R.legs[i], f = b.feet[i]; at(l.hip, T3);
      if (dead > 0) { const q = i < 2 ? 0.16 : -0.14; HM[0] = l.home[0] * 0.9; HM[1] = l.home[1] + 0.1 * R.K; HM[2] = l.home[2] + q * R.K; at(HM, TB); TA[0] = lerp((f.x - this.wx) / S, TB[0], dead); TA[1] = lerp((f.y - this.wy) / S + R.ankle, Math.max(TB[1], 0.03), dead); TA[2] = lerp((f.z - this.wz) / S, TB[2], dead); }
      else { TA[0] = (f.x - this.wx) / S; TA[1] = (f.y - this.wy) / S + R.ankle + f.lift; TA[2] = (f.z - this.wz) / S; const g = ((TA[0] - T3[0]) * RH[6] + (TA[2] - T3[2]) * RH[8]) * 0.24 * on; T3[0] += RH[6] * g; T3[2] += RH[8] * g; }   // the shoulder blade slides with the leg
      this.leg(l, T3[0], T3[1], T3[2], TA, -RH[6], -RH[7], -RH[8]);
    }
  }

  // ------------------------------------------------------------ the fall
  /** dir: which way he is knocked, against his own front. */
  fall(b: Body, side: number, roll: number, hurt?: Hurt): Fallen {
    const low = b.p[HY] < 0.32, f: Fallen = { b, how: low ? 3 : Math.min(7, [0, 1, 2, 4, 5, 6, 7][Math.floor(roll * 6.999)]), t: 0, dir: side, p0: [...b.p], dmg: 0, gone: 0, gibs: [], last: 0, blood: 0, bled: 0, spurt: 0 }; if (!this.gory) return f;
    const R = b.rig, S = R.S, K = R.K, rnd = Math.random, k = hurt?.blast ?? 0, dx = hurt?.dx ?? 0, dz = hurt?.dz ?? 0, mid = b.y + b.p[HY] * K * S * 1.15; f.blood = 0.45 + 0.4 * rnd() + 0.3 * k;
    if (R.dog) { this.gore('kill', b.x, b.y + 0.5, b.z, dx, 0.4, dz, 0.7); return f; }
    if (k > 0.55 || (hurt?.heavy && rnd() < 0.22)) f.gone = ALL_OFF;
    else if (k > 0.04) { for (const i of [0, 1]) if (rnd() < 0.2 + k) f.gone |= rnd() < 0.45 ? LEGS_OFF[i] : SHINS_OFF[i]; if (rnd() < 0.15 + k * 0.8) f.gone |= ARML_OFF; if (rnd() < k * 0.5) f.gone |= HEAD_OFF; }
    else if (hurt?.heavy) { const q = rnd(); f.gone = q < 0.28 ? HEAD_OFF : q < 0.5 ? ARML_OFF : q < 0.62 ? LEGS_OFF[0] : q < 0.74 ? SHINS_OFF[1] : q < 0.86 ? LEGS_OFF[1] | ARML_OFF : 0; }
    else if (rnd() < (hurt?.head ? 0.5 : 0.07)) f.gone = HEAD_OFF;
    const out = k > 0 ? 3 + 6 * k : hurt?.heavy ? 3.5 : 1.6, up = k > 0 ? 3.5 + 5.5 * k : 2.6;
    const off = (o: number[], s: (Slot | undefined)[], at: number[][], c: number[], r: number, big = 1) => {
      const q = s.map((e, i) => ({ s: e!, o: at[i] })).filter(e => e.s); if (!q.length) return; const cy = Math.cos(b.yaw), sy = Math.sin(b.yaw), a = rnd() * 6.283, e = 0.35 + rnd() * 0.9, drop = Math.max(0.1, b.p[HY] / 0.925);
      f.gibs.push({ s: q, c, p: [b.x + (o[0] * cy + o[2] * sy) * S, b.y + o[1] * S * drop, b.z + (-o[0] * sy + o[2] * cy) * S], v: [dx * out * e + Math.sin(a) * out * 0.5, up * (0.5 + rnd() * 0.75), dz * out * e + Math.cos(a) * out * 0.5], yaw: rnd() * 6.283, pitch: rnd() * 3, w: (rnd() - 0.5) * 12, wp: (rnd() - 0.5) * 22, t: 0, down: 0, r, k: big, d: 0 }); };
    const Z0 = [0, 0, 0], all = f.gone === ALL_OFF;
    if (all || f.gone & HEAD_OFF) off(R.headAt, [R.head, this.stump], [Z0, Z0], [0, 0.13, 0], 0.13);
    if (all || f.gone & ARML_OFF) off(R.sh, [R.armL, this.stump], [Z0, Z0], [0, -0.14 * K, 0.14 * K], 0.07);
    if (all) { off([-R.sh[0], R.sh[1], R.sh[2]], [R.armR], [Z0], [0, -0.05 * K, 0.25 * K], 0.08); off([0, R.hipY, 0], [R.hull, this.stump, this.stump], [Z0, R.headAt.map((v, i) => v - (i === 1 ? R.hipY : 0)), [0, -0.06, 0]], [0, 0.25 * K, 0], 0.17); }
    R.legs.forEach((l, i) => { const whole = all ? rnd() < 0.5 : !!(f.gone & LEGS_OFF[i]), a2 = [l.a[0] + l.b[0], l.a[1] + l.b[1], l.a[2] + l.b[2]]; if (whole) off(l.hip, [l.thigh, l.shin, l.foot, this.stump], [Z0, l.a, a2, Z0], [l.a[0], l.a[1], l.a[2]], 0.1); else if (all || f.gone & SHINS_OFF[i]) { off([l.hip[0] + l.a[0], l.hip[1] + l.a[1], l.hip[2] + l.a[2]], [l.shin, l.foot, this.stump], [Z0, l.b, Z0], [l.b[0] / 2, l.b[1] / 2, l.b[2] / 2], 0.08); if (all) off(l.hip, [l.thigh, this.stump], [Z0, l.a], [l.a[0] / 2, l.a[1] / 2, l.a[2] / 2], 0.1); } });
    const bits = all ? 11 : f.gone ? 2 + Math.round(k * 5) : 0; for (let i = 0; i < bits; i++) off([(rnd() - 0.5) * 0.3, R.hipY * (0.8 + rnd() * 0.6), 0], [i % 5 === 4 ? this.bone : this.meat], [Z0], Z0, 0.04, 0.6 + rnd() * 0.9);
    this.gore(all ? 'burst' : 'kill', b.x, mid, b.z, dx, all ? 1.2 : 0.35, dz, all ? 1 : f.gone ? 1.3 : 0.9); f.spurt = f.gone && !all ? 2.6 : 0;
    if (!all && k > 0.02 && !low) f.fly = [dx * (2.5 + 7 * k), 3 + 5 * k, dz * (2.5 + 7 * k)]; else if (!all && hurt?.heavy) f.fly = [dx * 3.4, 2.2, dz * 3.4];
    if (!all && !f.fly && !(f.gone & HEAD_OFF) && !R.pact && rnd() < 0.45) f.last = 1.5 + rnd() * 4.5; return f;
  }
  /** Loose parts: they fly, bounce once or twice, leave a trail and lie where they stop. */
  private strewn(f: Fallen, dt: number) {
    const b = f.b; for (const g of f.gibs) {
      if (g.down < 3 && dt > 0) {
        g.t += dt; g.v[1] -= 9.8 * dt; for (let i = 0; i < 3; i++) g.p[i] += g.v[i] * dt; g.yaw += g.w * dt; if (!g.down) g.pitch += g.wp * dt; else g.pitch += ((g.pitch > 0 ? 1.5708 : -1.5708) - g.pitch) * Math.min(1, dt * 16);
        if (g.r > 0.05 && g.t - g.d > 0.05 && !g.down) { g.d = g.t; this.gore('drip', g.p[0], g.p[1], g.p[2], 0, 0, 0, 1); }
        const y = this.ground(g.p[0], g.p[2]) + g.r * b.rig.S * 0.75; if (g.p[1] < y && g.v[1] < 0) { g.p[1] = y; if (!g.down) { g.pitch = wrap(g.pitch); if (g.r > 0.05 || Math.random() < 0.4) this.gore('land', g.p[0], y, g.p[2], g.v[0], 0, g.v[2], g.r > 0.12 ? 1.2 : g.r > 0.05 ? 0.8 : 0.4); } g.down++; const s = g.down > 2 || Math.abs(g.v[1]) < 1.2; g.v[1] *= -0.26; g.v[0] *= 0.42; g.v[2] *= 0.42; g.w *= 0.4; if (s) g.down = 3; }
        if (g.down === 3) g.pitch = g.r > 0.05 ? (g.pitch > 0 ? 1.5708 : -1.5708) : g.pitch;
      }
      this.dress(b, 0.3, 0); this.blood = g.r > 0.05 ? 0.66 : 0; this.wx = g.p[0]; this.wy = g.p[1]; this.wz = g.p[2]; this.S *= g.k; rot(RX, g.yaw, g.pitch, 0);
      for (const { s, o } of g.s) { const x = o[0] - g.c[0], y = o[1] - g.c[1], z = o[2] - g.c[2]; this.put(s, RX[0] * x + RX[3] * y + RX[6] * z, RX[1] * x + RX[4] * y + RX[7] * z, RX[2] * x + RX[5] * y + RX[8] * z, RX); }
    }
  }
  dead(f: Fallen, dt: number, far: number) {
    if (f.mats) { const w = -Math.min(1, f.blood); for (const q of f.mats) { const k = q.s.mesh.count; if (k >= q.s.mesh.instanceMatrix.count) continue; q.s.m.set(q.m, k * 16); q.s.o[k * 4] = f.b.seed; q.s.o[k * 4 + 1] = f.b.rig.pact ? 1 : 0; q.s.o[k * 4 + 2] = 0.35; q.s.o[k * 4 + 3] = f.gone || f.blood ? w : 0; q.s.mesh.count = k + 1; } return; }
    const b = f.b, R = b.rig, K = R.K; f.t += dt; if (f.gone === ALL_OFF) { const over = f.t > 4 || (f.t > 1 && f.gibs.every(g => g.down >= 3)); if (over) this.rec = []; this.strewn(f, over ? 0 : dt); if (!f.bled) { f.bled = 1; this.pool(b, 1.5); } if (over) { f.mats = this.rec!; this.rec = null; } return; }
    // thrown: up and over, limbs trailing, before he comes down in one of the ways below
    const air = f.fly ? f.fly[1] / 4.9 : 0, up = f.fly && f.t < air ? f.fly[1] * f.t - 4.9 * f.t * f.t : 0, late = air * 0.72, t = Math.max(0, f.t - late) / (R.pact ? 1.2 : 1), done = t > 1.5 + f.last && f.gibs.every(g => g.down >= 3 || g.t > 4); f.dmg = Math.min(0.35, f.t * 0.5);
    if (f.gibs.length) { this.strewn(f, dt); } if (done) this.rec = []; if (done && f.gibs.length) this.strewn(f, 0);
    // he keeps some of the speed he had
    if (!done && dt > 0) { const k = Math.exp(-f.t * 3.2) * dt * 0.7; if (f.fly && f.t < air) { b.x += f.fly[0] * dt; b.z += f.fly[2] * dt; for (const l of b.feet) { l.x += f.fly[0] * dt; l.z += f.fly[2] * dt; } } else { b.x += b.vx * k; b.z += b.vz * k; } b.y = this.ground(b.x, b.z); }
    this.dress(b, f.dmg, done ? 0 : far); this.wy += up; this.cut = f.gone; this.blood = Math.min(1, f.blood * Math.min(1, 0.35 + f.t * 0.5));
    if (f.blood && !f.bled && t > 0.75) { f.bled = 1; this.pool(b, f.gone ? 1.35 : 0.75 + 0.35 * f.blood); if (f.fly) this.gore('land', b.x, b.y, b.z, f.fly[0], 0, f.fly[2], 1.3); }
    if (f.spurt > 0 && dt > 0) { const was = f.spurt; f.spurt -= dt; if (Math.floor(was / 0.3) !== Math.floor(f.spurt / 0.3)) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), n = f.gone & HEAD_OFF ? 0.6 : -0.3, h = Math.max(0.2, 1 - t); this.gore('spurt', b.x + s * n * (1 - h), b.y + up + (f.gone & HEAD_OFF ? 1.5 : 0.9) * h * K, b.z + c * n * (1 - h), s * n, 0.9, c * n, 0.4 + f.spurt * 0.3); } }
    if (R.dog) { const k = Math.min(1, t / 0.5), e = k * k, w = Math.abs(R.legs[0].hip[0]) + 0.05; for (const l of b.feet) l.lift = 0; this.hound(b, e * w * (1 + 0.15 * Math.sin(Math.min(1, Math.max(0, t - 0.5) / 0.3) * Math.PI)), 0, f.dir * 1.42 * e, e, 0, null, 0, 0, 0); }
    else {
      const g = [...DOWN[f.how]], q = f.p0, knees = f.how === 0 || f.how === 4, slow = f.how === 4 ? 0.75 : knees ? 0.24 : 0.06, k1 = Math.min(1, t / 0.34), k2 = clamp((t - slow) / 0.5, 0, 1), sag = k1 * k1 * (3 - 2 * k1), e = k2 * k2, bounce = t > 0.6 ? Math.exp(-(t - 0.6) * 9) * Math.sin((t - 0.6) * 24) * 0.02 : 0, mid = f.how === 4 ? 0.42 : knees ? 0.5 : 0.78;
      // not dead at once: he draws up a knee, reaches, and it gets weaker
      const alive = f.last > 0 && t > 0.9 ? Math.max(0, 1 - (t - 0.9) / f.last) : 0, w1 = Math.sin(f.t * 3.1 + b.seed * 9) * alive, w2 = Math.sin(f.t * 4.3 + 1) * alive; g[6] += w1 * 0.45; g[7] += w2 * 0.16; g[3] += w1 * 0.12; g[10] += Math.max(0, w2) * 0.22; g[14] += Math.max(0, w1) * 0.18;
      const tumble = f.fly && f.t < air ? Math.sin(Math.min(1, f.t / air) * Math.PI) * -1.5 : 0;
      const hy = lerp(lerp(q[HY], Math.min(q[HY], mid), sag), g[0], e) + bounce, hz = lerp(q[HZ], g[1], e), bk = lerp(lerp(q[BACK], f.how === 1 || f.how === 5 ? -0.25 : 0.4, sag), g[2], e) + tumble, tw = lerp(q[TWIST], g[3] * f.dir, sag), ro = lerp(q[ROLL], g[4] * f.dir, e), ar = lerp(q[ARM], g[5], e) + tumble * 0.4, al = lerp(q[ARML], g[6], e) + tumble, hd = lerp(q[HEAD], bk + g[7], sag), lk = lerp(q[LOOK], g[8] * f.dir, sag);
      const cy = Math.cos(b.yaw), sy = Math.sin(b.yaw); for (let i = 0; i < 2; i++) { const o = 9 + i * 4, l = b.feet[i], hx = g[o] * K * R.S, fz = g[o + 1] * K * R.S, tx = b.x + hx * cy + fz * sy, tz = b.z - hx * sy + fz * cy, k = Math.min(1, dt * 9 * e); l.t = -1; l.lift = 0; l.x += (tx - l.x) * k; l.z += (tz - l.z) * k; l.y = this.ground(l.x, l.z) + up * (1.25 + i * 0.15); b.p[LF + 2 + i * 4] = lerp(q[LF + 2 + i * 4], g[o + 2], e); b.p[LF + 3 + i * 4] = lerp(q[LF + 3 + i * 4], g[o + 3], e); }
      b.go = false; this.pose(b, hz * K * sy, hy * K, hz * K * cy, bk, tw, ro, ar, al, hd, lk, false); }
    if (done) { f.mats = this.rec!; this.rec = null; }
  }
  private pool(b: Body, size: number) { if (this.gory && BLOOD.length < 1200) { BLOOD.push(b.x + Math.sin(b.yaw) * 0.25, b.z + Math.cos(b.yaw) * 0.25, Math.random() * 6.283, size * b.rig.S * (0.85 + Math.random() * 0.4), 0, 9 + Math.random() * 8); } }
}
const HALF = [0, 0.5], WALK = [0.25, 0.75, 0, 0.5], TROT = [0, 0.5, 0.5, 0], GAL = [0.42, 0.54, 0, 0.11], OFF = [0, 0, 0, 0], ZERO = [0, 0, 0], T3 = [0, 0, 0], TA = [0, 0, 0], TB = [0, 0, 0], HM = [0, 0, 0];
/** Where a fall ends: hips up and fore, lean, twist, roll, weapon, left arm, head against back, head turn, then both feet. Onto the face, onto the back, onto one side, flat where he lay, down on the knees first, flung open on the back, curled up on one side, and folded over his own legs. */
const DOWN = [
  [0.13, 0.42, 1.5, 0.25, 0.1, 0.25, -0.9, -0.1, 0.8, 0.2, -0.36, 0, 2.5, -0.26, -0.3, 0.03, 2.3],
  [0.12, -0.42, -1.5, 0.2, 0.08, -0.55, 0.7, 0.05, 0.7, 0.24, 0.42, 0.02, -0.9, -0.3, 0.22, 0, -0.15],
  [0.17, 0.12, 1.15, 0.7, 1.15, 0.5, -0.5, -0.2, 0.3, 0.2, -0.5, 0.02, 1.2, -0.2, -0.28, 0.03, 1.4],
  [0.13, 0.02, 1.47, 0.12, 0.12, 0.18, -0.4, 0.1, 0.9, 0.3, -0.76, 0, 2.5, -0.26, -0.78, 0, 2.5],
  [0.13, 0.5, 1.52, -0.3, -0.12, 0.6, -0.5, -0.05, 1.0, 0.16, -0.3, 0.03, 2.4, -0.3, -0.2, 0.02, 2.2],
  [0.12, -0.5, -1.52, -0.15, -0.1, -1.3, -0.9, 0.12, -0.6, 0.42, 0.3, 0.02, -0.9, -0.46, 0.34, 0.02, -0.6],
  [0.17, 0.05, 0.85, 0.5, 1.3, 0.75, 0.2, 0.35, 0.1, 0.12, 0.3, 0.04, 0.9, -0.06, 0.22, 0.04, 1.0],
  [0.2, -0.1, 1.72, 0.35, 0.25, 0.9, 0.35, 0.2, 0.5, 0.2, 0.18, 0.02, 0.4, -0.34, -0.05, 0.05, 1.6],
];
