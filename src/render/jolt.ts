// How a vehicle or an aircraft takes a heavy blow. Every blow is a curve over its own age, not a spring: it starts at nothing, ends at exactly nothing and looks the
// same at any frame rate, so no hull is ever left crooked. Blows add up when a second lands during the first. Drawing only: it reads the battle and changes nothing.
// rolling.ts puts ground vehicles in these poses, stride.ts the walker, flight.ts aircraft; x-stagger.ts throws the dust at the right moments.
import type * as THREE from 'three';
import type { Unit, World } from '../sim/world';

/** What carries it, and so how it reels: sprung tracks, tyres, a cushion of air, two legs, or wings and rotors. */
export type Frame = 'track' | 'tyre' | 'hover' | 'leg' | 'air';
/** One blow. lx, lz: towards where it came from, in the hull's own axes, +x its left, +z its nose. k: 1 a stagger, less for a crew that was only rattled. */
export interface Blow { t: number; age: number; lx: number; lz: number; k: number; /** counts up, so that a watcher knows a new one */ n: number; /** how far x-stagger.ts has got with its dust */ mark: number; at: number }
/** The sum of all blows now. p, r, yaw: radians, nose down and left side up are positive. x, z: metres to the left and ahead. y: up. tur: the turret off its aim. */
export interface Pose { p: number; r: number; yaw: number; x: number; y: number; z: number; tur: number; /** the pilot's hand on the lever, or the walker's braced leg, 0..1 */ hold: number }

/** Turning points of a curve: seconds, value. It eases from one to the next; a third entry makes it fall there under its own weight and stop dead. */
type Curve = readonly (readonly [t: number, v: number, slam?: 1])[];
export function along(c: Curve, t: number): number {
  if (t <= 0) return 0; let a = c[0]; for (const b of c) { if (t < b[0]) { const q = (t - a[0]) / (b[0] - a[0]), k = b[2] ? q * q : q * q * (3 - 2 * q); return a[1] + (b[1] - a[1]) * k; } a = b; } return 0;
}
interface Way { /** most pitch and roll, radians */ p: number; r: number; /** metres shoved, turn, metres up or down, turret */ push: number; yaw: number; y: number; tur: number; tilt: Curve; shove: Curve; swing: Curve; rise: Curve; turret: Curve; hold: Curve; /** when the raised side comes down */ slam: number; end: number }
const NONE: Curve = [[0, 0]], KNOCK: Curve = [[0, 0], [0.13, 1], [0.42, 0.86], [1.05, -0.12], [1.4, 0]];
export const WAYS: Record<Frame, Way> = {
  // up on the far track, hangs, slams, two swings
  track: { p: 0.17, r: 0.2, push: 0.45, yaw: 0.05, y: 0, tur: 0.2, tilt: [[0, 0], [0.2, 1], [0.36, 0.93], [0.6, -0.36, 1], [0.92, 0.2], [1.24, -0.08], [1.55, 0]], shove: [[0, 0], [0.16, 1], [0.55, 0.9], [1.5, 0]], swing: [[0, 0], [0.2, 1], [0.6, 0.8], [1.5, 0]], rise: NONE, turret: KNOCK, hold: NONE, slam: 0.54, end: 1.55 },
  // softer springs and a high body: further over, and it wallows
  tyre: { p: 0.18, r: 0.29, push: 0.6, yaw: 0.09, y: 0, tur: 0.24, tilt: [[0, 0], [0.22, 1], [0.38, 0.92], [0.66, -0.5, 1], [1.02, 0.28], [1.38, -0.12], [1.75, 0]], shove: [[0, 0], [0.18, 1], [0.6, 0.9], [1.7, 0]], swing: [[0, 0], [0.22, 1], [0.7, 0.7], [1.7, 0]], rise: NONE, turret: KNOCK, hold: NONE, slam: 0.58, end: 1.75 },
  // thrown up for a moment, then the struck side loses its lift, digs in, drags the hull round and heaves out again
  hover: { p: 0.17, r: 0.25, push: 0.8, yaw: 0.3, y: -0.5, tur: 0.18, tilt: [[0, 0], [0.12, 0.3], [0.42, -1, 1], [0.86, -0.86], [1.3, 0.36], [1.65, -0.13], [2, 0]], shove: [[0, 0], [0.24, 1], [0.8, 0.85], [2, 0]], swing: [[0, 0], [0.4, 0.55], [0.86, 1], [2, 0]], rise: [[0, 0], [0.12, -0.2], [0.42, 1, 1], [0.86, 0.95], [1.32, -0.5], [1.7, 0.14], [2, 0]], turret: KNOCK, hold: NONE, slam: 0.4, end: 2 },
  // the walker: weight thrown over one leg, which goes out to catch it; knees give, then it heaves itself up straight
  leg: { p: 0.26, r: 0.24, push: 0.85, yaw: 0.16, y: -0.55, tur: 0.26, tilt: [[0, 0], [0.24, 1], [0.55, 0.82], [1.15, -0.32], [1.6, 0.12], [2, 0]], shove: [[0, 0], [0.32, 1], [0.8, 0.9], [2, 0]], swing: [[0, 0], [0.26, 1], [0.7, 0.8], [2, 0]], rise: [[0, 0], [0.42, 1, 1], [0.75, 0.9], [1.5, -0.12], [2, 0]], turret: KNOCK, hold: [[0, 0], [0.02, 1], [1.05, 1], [1.06, 0]], slam: 0.42, end: 2 },
  // batted sideways and down, over-corrects, then climbs back
  air: { p: 0.2, r: 0.52, push: 2.6, yaw: 0.36, y: -2.9, tur: 0, tilt: [[0, 0], [0.24, 1], [0.8, -0.42], [1.3, 0.17], [1.85, 0]], shove: [[0, 0], [0.5, 1], [1, 0.85], [2.4, 0]], swing: [[0, 0], [0.3, 1], [0.95, -0.35], [1.5, 0.12], [2, 0]], rise: [[0, 0], [0.62, 1], [0.95, 0.92], [1.85, -0.1], [2.4, 0]], turret: NONE, hold: [[0, 0], [0.35, 0], [0.7, 1], [1.4, 0.7], [2.2, 0]], slam: 9, end: 2.4 },
};

interface Rec { L: Blow[]; stag: number; n: number }
const all = new WeakMap<Unit, Rec>(), rec = (u: Unit) => { let r = all.get(u); if (!r) all.set(u, (r = { L: [], stag: -1, n: 0 })); return r; };
/** Blows on this unit that are still being drawn. */
export const blows = (u: Unit): readonly Blow[] => all.get(u)?.L ?? [];
function add(r: Rec, u: Unit, t: number, dx: number, dz: number, k: number) { const s = Math.sin(u.rot), c = Math.cos(u.rot), l = Math.hypot(dx, dz) || 1; r.L.push({ t, age: 0, lx: (dx * c - dz * s) / l, lz: (dx * s + dz * c) / l, k, n: ++r.n, mark: 0, at: -1 }); if (r.L.length > 3) r.L.shift(); }
/** A hit that rattles the crew without staggering the vehicle, from the direction of x, z. */
export function knock(w: World, u: Unit, x: number, z: number, k: number) {
  const r = rec(u); if (r.L.some(b => w.time - b.t < 0.5 && b.k >= k)) return; const dx = x - u.x, dz = z - u.z; if (Math.hypot(dx, dz) > 0.3) add(r, u, w.time, dx, dz, k); else add(r, u, w.time, Math.sin(u.id * 7.3), Math.cos(u.id * 7.3), k);
}
const P: Pose = { p: 0, r: 0, yaw: 0, x: 0, y: 0, z: 0, tur: 0, hold: 0 }, lim = (v: number, m: number) => (v < -m ? -m : v > m ? m : v);
/** Where all blows on u have it now, or null when it stands as usual. time runs smoothly with the picture; call once a frame. The answer is shared, so read it at once. */
export function reel(w: World, u: Unit, f: Frame, time: number): Pose | null {
  const g = u.stag; let r = all.get(u); if (g && g.k !== 'dive' && g.t !== r?.stag) {
    r ??= rec(u); r.stag = g.t; r.L = r.L.filter(b => g.t - b.t > 0.15); /* the rattle of the same hit */
    if (g.x !== undefined && Math.hypot(g.x - u.x, g.z! - u.z) > 0.3) add(r, u, g.t, g.x - u.x, g.z! - u.z, 1); else { const a = u.rot + g.side * (g.front ? 0.9 : 2.2); add(r, u, g.t, Math.sin(a), Math.cos(a), 1); }
  }
  if (!r?.L.length) return null; const W = WAYS[f]; P.p = P.r = P.yaw = P.x = P.y = P.z = P.tur = P.hold = 0; let done = false;
  for (const b of r.L) {
    // the rules move in steps of a twentieth of a second; from its first frame on a blow keeps the time of the picture
    if (b.at < 0) b.at = time - Math.max(0, w.time - b.t); b.age = time - b.at; if (b.age >= W.end) { done = true; continue; }
    const t = b.age, k = b.k, e = along(W.tilt, t) * k, s = along(W.shove, t) * k * W.push, q = Math.abs(b.lx) > 0.12 ? Math.sign(b.lx) : u.id % 2 ? 1 : -1, turn = q * (b.lz >= 0 ? -1 : 1);
    P.p -= b.lz * W.p * e; P.r += b.lx * W.r * e; P.x -= b.lx * s; P.z -= b.lz * s; P.y += W.y * along(W.rise, t) * k; P.yaw += turn * W.yaw * along(W.swing, t) * k; P.tur -= q * W.tur * along(W.turret, t) * k; P.hold = Math.max(P.hold, along(W.hold, t) * k);
  }
  if (done) { r.L = r.L.filter(b => b.age < W.end); if (!r.L.length) return null; }
  P.p = lim(P.p, W.p * 1.3); P.r = lim(P.r, W.r * 1.3); P.x = lim(P.x, W.push * 1.4); P.z = lim(P.z, W.push * 1.4); P.y = Math.max(P.y, W.y * 1.3); P.yaw = lim(P.yaw, W.yaw * 1.4); P.tur = lim(P.tur, W.tur * 1.4); return P;
}

/** Where the group stood before the blow moved it, for whoever takes the vehicle over in the middle of one. */
interface Stood { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number }
export function stood(g: THREE.Object3D) { const p = g.position, q = g.quaternion, s = (g.userData.stood ??= {}) as Stood; s.x = p.x; s.y = p.y; s.z = p.z; s.qx = q.x; s.qy = q.y; s.qz = q.z; s.qw = q.w; g.userData.reels = true; }
/** Killed while it was rocking: the wreck sits flat on the ground, not on one track in the air. */
export function settle(g: THREE.Object3D) { const s = g.userData.stood as Stood | undefined; if (!s || !g.userData.reels) return; g.position.set(s.x, s.y, s.z); g.quaternion.set(s.qx, s.qy, s.qz, s.qw); g.userData.reels = false; }
