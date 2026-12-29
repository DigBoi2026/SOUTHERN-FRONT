// How the Pact's walking tank moves. Each foot is put down on a spot in the world and stays there until it is lifted again, so nothing slides: the body is carried over
// the feet, the legs are worked out backwards from where hip and ankle are, and every foot stands at the height of its own piece of ground. Drawing only.
import * as THREE from 'three';
import { clamp, dist, lerp, smooth, wrap } from '../sim/core';
import type { Unit } from '../sim/world';
import { blows, type Pose } from './jolt';

/** The leg, metres: thigh runs forward, shin back, shank forward again to the ankle. hip = across, up. out = half the stance. The model is drawn from the same numbers. */
export const LEG = { hip: [1.2, 3.45], thigh: 1.55, shin: 1.55, shank: 1.4, ankle: 0.42, out: 1.6, fore: 0.1 } as const;
type Bend = [thigh: number, shin: number, shank: number];
const { thigh: L1, shin: L2, shank: L3 } = LEG, HIP = LEG.hip[1], LEAN = -0.483;
/** Angles about X, each measured from straight down and positive backwards, that put the ankle dz ahead of and dy above the hip while the shank stands at a. */
export function bend(dz: number, dy: number, a: number): Bend {
  const hz = dz + L3 * Math.sin(a), hy = dy + L3 * Math.cos(a), d = clamp(Math.hypot(hz, hy), 0.35, L1 + L2 - 0.02), f = Math.atan2(-hz, -hy), t = f - Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), q = d / (Math.hypot(hz, hy) || 1);
  return [t, Math.atan2(-(hz * q + L1 * Math.sin(t)), -(hy * q + L1 * Math.cos(t))), a];
}
/** How the legs are bent in the model as drawn. */
export const REST: Bend = bend(LEG.fore, LEG.ankle - HIP, LEAN);

interface Foot { side: 1 | -1; x: number; y: number; z: number; yaw: number; /** share of the swing done, -1 when planted */ s: number; T: number; x0: number; y0: number; z0: number; yaw0: number; lift: number; pitch: number }
/** What a foot has just come down on. n counts up, so a watcher knows when there is a new one. */
export interface Fall { n: number; x: number; y: number; z: number; yaw: number; side: 1 | -1; /** 0..1, how hard */ k: number }
export interface Stride { feet: [Foot, Foot]; x: number; z: number; rot: number; vx: number; vz: number; om: number; still: number; last: number; drop: number; vd: number; across: number; roll: number; yaw: number; lean: number; slump: number; gy: number; fall: Fall; /** the step just begun: where it will land, in how many seconds, how hard */ step: { n: number; x: number; z: number; T: number; k: number }; /** the leg thrown out to catch a blow: which blow, which foot, and how far from its usual place */ brace: { n: number; side: number; x: number; z: number; on: boolean } }
type Parts = Record<string, THREE.Object3D>;
interface Body { u: Unit; grp?: THREE.Group; parts: Parts; recoil: number }
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(0, HIP, 0), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), E = new THREE.Euler();
type Ground = (x: number, z: number) => number;
/** Where a foot belongs under a body at x, z that faces rot. */
const home = (s: 1 | -1, x: number, z: number, rot: number): [number, number] => { const c = Math.cos(rot), n = Math.sin(rot); return [x + c * LEG.out * s + n * LEG.fore, z - n * LEG.out * s + c * LEG.fore]; };
const TOE = 0.13;
function fresh(x: number, z: number, rot: number, g: Ground, n: number): Stride {
  const foot = (side: 1 | -1): Foot => { const [a, b] = home(side, x, z, rot); return { side, x: a, y: g(a, b), z: b, yaw: rot + TOE * side, s: -1, T: 0.5, x0: a, y0: 0, z0: b, yaw0: 0, lift: 0, pitch: 0 }; }, feet: [Foot, Foot] = [foot(1), foot(-1)];
  return { feet, x, z, rot, vx: 0, vz: 0, om: 0, still: 1, last: -1, drop: 0.1, vd: 0, across: 0, roll: 0, yaw: 0, lean: 0, slump: 0, gy: (feet[0].y + feet[1].y) / 2, fall: { n, x, y: 0, z, yaw: rot, side: 1, k: 0 }, step: { n, x, z, T: 0, k: 0 }, brace: { n: 0, side: 0, x: 0, z: 0, on: false } };
}

/** Puts pelvis and legs where they have to be for the feet to stand where they stand. The group must already be in place, turned only about Y by rot. */
function stand(g: THREE.Group, P: Parts, S: Stride, rot: number, drop: number, pitch: number, ground: Ground, ahead = 0) {
  const hull = P.hull, c = Math.cos(rot), n = Math.sin(rot); hull.quaternion.setFromEuler(E.set(pitch, S.yaw, S.roll, 'YXZ')); hull.position.copy(C).applyQuaternion(hull.quaternion).negate().add(C); hull.position.x += S.across; hull.position.z += ahead; hull.position.y -= drop; Q.copy(hull.quaternion).invert();
  for (const f of S.feet) {
    const k = f.side > 0 ? 'L' : 'R', th = P['thigh' + k], sh = P['shin' + k], sk = P['shank' + k], ft = P['foot' + k]; if (!th || !sh || !sk || !ft) continue;
    // the sole lies along the ground under it, the more so the nearer it is
    const e = 0.7, flat = 1 - clamp(f.lift * 1.4, 0, 0.75); B.set((ground(f.x - e, f.z) - ground(f.x + e, f.z)) * flat, 2 * e, (ground(f.x, f.z - e) - ground(f.x, f.z + e)) * flat).normalize(); { const bx = B.x * c - B.z * n, bz = B.x * n + B.z * c; B.set(bx, B.y, bz); }
    const wx = f.x - g.position.x, wz = f.z - g.position.z; A.set(wx * c - wz * n, f.y + f.lift - g.position.y, wx * n + wz * c).addScaledVector(B, LEG.ankle); A.sub(hull.position).applyQuaternion(Q); A.x -= LEG.hip[0] * f.side; A.y -= HIP;
    const out = Math.atan2(A.x, -A.y), dz = A.z, a = bend(dz, -Math.hypot(A.x, A.y), LEAN + (dz < 0 ? -dz * 0.36 : -dz * 0.14) + Math.min(0.5, f.lift * 0.55));
    th.rotation.set(a[0] - REST[0], 0, out, 'ZXY'); sh.rotation.set(a[1] - REST[1] - a[0] + REST[0], 0, 0); sk.rotation.set(a[2] - REST[2] - a[1] + REST[1], 0, 0);
    Q2.copy(hull.quaternion).multiply(Q3.setFromAxisAngle(Z, out)).multiply(Q3.setFromAxisAngle(X, a[2] - REST[2])).invert(); ft.quaternion.copy(Q2).multiply(Q3.setFromUnitVectors(UP, B)).multiply(Q3.setFromEuler(E.set(f.pitch, wrap(f.yaw - rot), 0, 'YXZ')));
  }
}

/** Every frame, after the turret and guns have been turned. x, z, rot: where the rules have the machine now. Reads grp.userData.rise (0 folded up as it lands, 1 standing), leaves grp.userData.stride. */
export function walk(v: Body, x: number, z: number, rot: number, ground: Ground, time: number, dt: number) {
  const g = v.grp!, u = v.u, P = v.parts, D = g.userData; let S = D.stride as Stride | undefined; if (!S || dist(S.x, S.z, x, z) > 4) S = D.stride = fresh(x, z, rot, ground, S?.fall.n ?? 0); if (!P.hull) return;
  const on = u.state === 'active', rise = clamp((D.rise as number | undefined) ?? 1, 0, 1), up = rise * rise * (3 - 2 * rise), t = time + u.id * 3.7;
  // a heavy blow (jolt.ts): the foot on the far side is thrown out to catch the weight, stays there while the body hangs over it, and is drawn in again
  const J = D.jolt as Pose | null | undefined, W = S.brace, home1 = (f: Foot, hx: number, hz: number, r: number): [number, number] => { const q = home(f.side, hx, hz, r); if (W.on && W.side === f.side) { q[0] += W.x; q[1] += W.z; } return q; }; W.on = on && !!J && J.hold > 0;
  if (J && on) { const L = blows(u), l = L[L.length - 1]; if (l && l.n !== W.n) { W.n = l.n; if (J.hold > 0) {
    const c = Math.cos(rot), n = Math.sin(rot), out = 1.25 * l.k, [a, b] = S.feet, up = a.s >= 0 ? a : b.s >= 0 ? b : null, f = up ?? (Math.abs(l.lx) > 0.3 ? (l.lx > 0 ? b : a) : S.last === 1 ? b : a); W.side = f.side; W.on = true; W.x = -(l.lx * c + l.lz * n) * out; W.z = (l.lx * n - l.lz * c) * out;
    if (!up) { f.s = 0; f.x0 = f.x; f.y0 = f.y; f.z0 = f.z; f.yaw0 = f.yaw; S.last = f.side; } f.T = Math.min(f.s > 0 ? f.T : 9, 0.34); const [hx, hz] = home1(f, x, z, rot); S.step = { n: S.step.n + 1, x: hx, z: hz, T: f.T * (1 - f.s), k: 1 }; } } }
  if (dt > 0) {
    const h = Math.min(dt, 0.1), e = 1 - Math.exp(-h * 9), dx = x - S.x, dz = z - S.z; S.vx += (dx / dt - S.vx) * e; S.vz += (dz / dt - S.vz) * e; S.om += (wrap(rot - S.rot) / dt - S.om) * e; S.x = x; S.z = z; S.rot = rot;
    const sp = Math.hypot(S.vx, S.vz), [a, b] = S.feet; if (!on) for (const f of S.feet) { f.x += dx; f.z += dz; if (f.s < 0) f.y = ground(f.x, f.z); } /* dead weight: it is dragged */
    const reach = clamp(0.35 + sp * 0.21, 0.35, 1.8), T = clamp(Math.min(sp > 0.5 ? (1.94 * reach) / sp : 0.62, Math.abs(S.om) > 0.25 ? 0.62 - Math.abs(S.om) * 0.17 : 0.62), 0.36, 0.62), ux = sp > 0.3 ? S.vx / sp : 0, uz = sp > 0.3 ? S.vz / sp : 0, lead = clamp(S.om * T * 0.8, -0.5, 0.5);
    S.still = sp < 0.3 && Math.abs(S.om) < 0.1 ? S.still + h : 0;
    if (on && a.s < 0 && b.s < 0) { // both down: does one of them have to move?
      let best: Foot | null = null, worst = 0; for (const f of S.feet) {
        const [hx, hz] = home1(f, x, z, rot), ex = f.x - hx, ez = f.z - hz, back = -(ex * ux + ez * uz), wide = sp > 0.3 ? Math.abs(ex * uz - ez * ux) : Math.hypot(ex, ez), turn = Math.abs(wrap(rot + TOE * f.side - f.yaw)); const n = sp > 0.3 ? Math.max(back / (reach * 0.93), wide / 0.85, turn / 0.5) : S.still > 0.18 ? Math.max(wide / 0.24, turn / 0.16) : Math.max(wide / 0.7, turn / 0.42); const q = n * (S.last === f.side ? 0.8 : 1); if (n >= 1 && q > worst) { worst = q; best = f; }
      }
      if (best) { best.s = 0; best.T = S.still > 0 ? 0.6 : T; best.x0 = best.x; best.y0 = best.y; best.z0 = best.z; best.yaw0 = best.yaw; S.last = best.side; const [hx, hz] = home1(best, x, z, rot); S.step = { n: S.step.n + 1, x: hx + S.vx * best.T, z: hz + S.vz * best.T, T: best.T, k: clamp(0.35 + sp * 0.095, 0.35, 1) }; }
    }
    let swing: Foot | null = null; for (const f of S.feet) {
      if (f.s < 0) { f.lift = f.pitch = 0; continue; } f.s += h / f.T; const left = Math.max(0, 1 - f.s) * f.T, ry = rot + S.om * left + (sp > 0.3 || Math.abs(S.om) > 0.1 ? lead : 0), [hx, hz] = home1(f, x + S.vx * left, z + S.vz * left, ry), go = sp > 0.3 ? reach : 0, tx = hx + ux * go, tz = hz + uz * go, ty = ground(tx, tz);
      if (f.s >= 1) { f.s = -1; f.x = tx; f.z = tz; f.y = ty; f.yaw = ry + TOE * f.side; f.lift = f.pitch = 0; const k = clamp(0.35 + sp * 0.095, 0.35, 1); S.vd += 0.5 + 1.3 * k; S.fall = { n: S.fall.n + 1, x: tx, y: ty, z: tz, yaw: f.yaw, side: f.side, k }; continue; }
      const k = smooth(0.04, 0.98, f.s); swing = f; f.x = lerp(f.x0, tx, k); f.z = lerp(f.z0, tz, k); f.y = lerp(f.y0, ty, k); f.yaw = f.yaw0 + wrap(ry + TOE * f.side - f.yaw0) * k; f.lift = Math.sin(Math.PI * Math.pow(f.s, 0.82)) * (0.3 + 0.075 * sp); f.pitch = Math.sin(Math.PI * clamp(f.s * 1.7, 0, 1)) * (0.18 + 0.06 * sp) - Math.sin(Math.PI * clamp((f.s - 0.55) / 0.45, 0, 1)) * 0.16;
    }
    // the weight goes over the foot that is down, the hips turn with the legs, and the whole thing sinks a little each time a foot lands
    const run = clamp(sp / 7, 0, 1), c = Math.cos(rot), n = Math.sin(rot), ahead = (a.x - b.x) * n + (a.z - b.z) * c, side = swing ? -swing.side : 0, ez = 1 - Math.exp(-h * 7); S.slump += ((on ? 0 : 1) - S.slump) * (1 - Math.exp(-h * 1.7));
    S.across += (side * (0.34 - 0.12 * run) - S.across) * ez; S.roll += (side * 0.05 * (0.6 + run * 0.4) + S.slump * 0.09 - S.roll) * ez; S.yaw += (clamp(-ahead * 0.05, -0.17, 0.17) - S.yaw) * ez * 1.3; S.lean += (run * 0.09 - S.lean) * (1 - Math.exp(-h * 3)); S.gy += ((a.y + b.y) / 2 - S.gy) * (1 - Math.exp(-h * 6));
    const want = 0.1 + run * 0.14 - (swing ? Math.sin(Math.PI * swing.s) * (0.06 + 0.13 * run) : 0) + (1 - run) * Math.sin(t * 1.15) * 0.028 * up + S.slump * 0.95 + (1 - up) * 1.3; let m = Math.ceil(h / 0.02); const st = h / m; for (; m > 0; m--) { S.vd += ((want - S.drop) * 130 - S.vd * 15) * st; S.drop = clamp(S.drop + S.vd * st, -0.12, 1.75); }
  }
  g.position.set(x, S.gy, z); g.quaternion.setFromAxisAngle(UP, rot); const fold = 1 - up; const sway = S.roll, turn = S.yaw, side = S.across; if (J) { S.roll += J.r * 0.62; S.yaw += J.yaw; S.across += J.x; }
  stand(g, P, S, rot, S.drop - (J ? J.y : 0), S.lean * 0.45 + fold * 0.12 + S.slump * 0.1 + (J ? J.p * 0.5 : 0), ground, J ? J.z : 0); S.roll = sway; S.yaw = turn; S.across = side;
  // the body above the waist: keeps its aim while the hips swing under it, leans into the walk, is thrown back by the cannon, hangs when the power is gone
  const T = P.turret, r = v.recoil * v.recoil, idle = on ? up : 0; if (T) { T.rotation.y -= S.yaw + r * 0.09; T.rotation.x = S.lean * 0.55 + Math.sin(t * 1.15 - 0.5) * 0.011 * idle + S.vd * 0.02 + fold * 0.55 + S.slump * 0.44 - r * 0.1; T.rotation.z = -S.roll * 0.75; T.position.z = -r * 0.14; if (J) { /* the torso goes further than the hips and comes back after them */ T.rotation.x += J.p * 0.95; T.rotation.z += J.r * 0.8; T.rotation.y -= J.yaw * 0.5; } }
  if (P.gun) { const f = fold * 0.75 + S.slump * 0.5; if (f > 0.01) P.gun.rotation.x += (f - P.gun.rotation.x) * Math.min(1, dt * 5); }
  if (P.gat) { const q = u.tgt[1], y = P.gat.rotation.y; P.gat.rotation.order = 'YXZ'; P.gat.rotation.y = clamp(y, -0.5, 2.1); const w = on && q != null && dt > 0 ? -0.02 : 0.1 + Math.sin(t * 0.7) * 0.03 * idle + S.lean * 0.6 + fold * 0.7 + S.slump * 0.75; P.gat.rotation.x += (w - P.gat.rotation.x) * Math.min(1, dt * 4); }
  if (P.eye) { const look = on ? clamp(Math.sin(t * 0.43) * 0.5 + Math.sin(t * 1.31) * 0.35, -0.6, 0.6) * (u.tgt[0] != null ? 0.12 : 1) : 0.3; P.eye.rotation.y += (look - P.eye.rotation.y) * Math.min(1, dt * 5); P.eye.rotation.x += ((on ? 0 : 0.5) - P.eye.rotation.x) * Math.min(1, dt * 3); }
}

/** How it lies when it is finished: face down, this far back from where it stood, pitched and rolled so much, lifted off the ground by lift. */
export const LIES = { back: 2.7, pitch: 1.4, roll: 0.16, lift: 0.95 };
const LIMP: Record<string, [x: number, y: number, z: number]> = { hull: [0, 0.05, 0], turret: [0.1, -0.32, 0.1], eye: [-0.3, 0.4, 0], gun: [-1.42, 0.1, -0.12], gat: [-0.9, 0.35, 0.5], thighL: [0.35, 0, 0.22], shinL: [-0.35, 0, 0], shankL: [0.55, 0, 0], footL: [0.85, 0.2, 0], thighR: [0.05, 0, -0.34], shinR: [0.25, 0, 0], shankR: [0.1, 0, 0], footR: [1, -0.3, 0] };
/** The joints of a dead one, k = 1. from: the joints it went limp with, for k in between. */
export function fallen(P: Parts, k = 1, from?: Map<string, [THREE.Quaternion, THREE.Vector3]>) { for (const n in LIMP) { const o = P[n]; if (!o) continue; const f = from?.get(n); Q.setFromEuler(E.set(...LIMP[n], n.startsWith('thigh') ? 'ZXY' : 'YXZ')); if (f) { o.quaternion.copy(f[0]).slerp(Q, k); if (n === 'hull') o.position.copy(f[1]).multiplyScalar(1 - k); } else { o.quaternion.copy(Q); if (n === 'hull') o.position.set(0, 0, 0); } } }
export const limbs = (P: Parts) => new Map(Object.keys(LIMP).filter(n => P[n]).map(n => [n, [P[n].quaternion.clone(), P[n].position.clone()] as [THREE.Quaternion, THREE.Vector3]]));
/** One knee going, before it falls: k 0..1. */
export function buckle(g: THREE.Group, P: Parts, rot: number, k: number, t: number, dir: number, ground: Ground) {
  const S = g.userData.stride as Stride | undefined; if (!S || !P.hull) return; for (const f of S.feet) if (f.s >= 0) { f.s = -1; f.lift = f.pitch = 0; f.y = ground(f.x, f.z); }
  const drop = lerp(S.drop, 1.05, k); S.roll += (dir * 0.2 * k - S.roll) * 0.12; S.across += (dir * 0.35 * k - S.across) * 0.1; stand(g, P, S, rot, drop + Math.sin(t * 31) * 0.02 * (1 - k), 0.05 + 0.16 * k, ground); if (P.turret) { P.turret.rotation.x += (0.5 * k - P.turret.rotation.x) * 0.15; P.turret.rotation.z += (-dir * 0.16 * k + Math.sin(t * 23) * 0.03 - P.turret.rotation.z) * 0.2; }
}
