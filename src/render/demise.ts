// How a ground vehicle ends. Each kill picks one of a dozen ways to go from where it was hit and what hit it, and plays it out over up to ten seconds:
// ammunition cooking off, a turret thrown over the houses, a hover tank with its front plates gone ploughing circles in the dirt on its back fans.
// Drawing only. By the rules it is dead at once, and it always comes to rest on the spot where the rules say the wreck lies.
import * as THREE from 'three';
import { clamp, lerp, smooth, wrap } from '../sim/core';
import { hovers, WALKER } from '../sim/sides';
import type { Unit, World } from '../sim/world';
import { Geo, MAT } from './kit';
import type { Gait } from './running';
import { buckle, fallen, LIES, limbs } from './stride'; import { settle } from './jolt';

export type End = 'plain' | 'toss' | 'cookoff' | 'crackle' | 'brew' | 'slew' | 'flip' | 'plough' | 'bounce' | 'surge' | 'skid' | 'popped' | 'topple';
/** seconds from the kill until it lies still */
export const LASTS: Record<End, number> = { plain: 0, toss: 3.4, cookoff: 7, crackle: 7, brew: 9, slew: 4.6, flip: 2.4, plough: 10.6, bounce: 2.7, surge: 5.6, skid: 3.2, popped: 3, topple: 6 };
const pick = (n: number, k: number) => { const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
/** Where the killing shot came from, in the vehicle's own terms: 'back', 'side', 'front', or 'blast' for bombs, shells and mines. */
export function side(w: World, u: Unit, by: number): 'back' | 'side' | 'front' | 'blast' {
  const a = w.units.get(by); if (!a || a.def.arty) return 'blast'; const d = Math.abs(wrap(Math.atan2(a.x - u.x, a.z - u.z) - u.rot)); return d > 2.2 ? 'back' : d > 0.8 ? 'side' : 'front';
}
/** The same answer every time it is asked, so the picture and the sound agree without talking to each other. */
export function ending(w: World, u: Unit, by: number): End {
  if (u.def.cls !== 'heavy' && u.def.cls !== 'light') return 'plain'; if (u.def.id === WALKER) return 'topple'; const f = side(w, u, by), r = pick(u.id, 3), heavy = u.def.cls === 'heavy', of = (...L: End[]) => L[Math.floor(r * 0.9999 * L.length)];
  if (hovers(u.def)) return f === 'back' ? 'plough' : f === 'blast' ? of('flip', 'bounce', 'surge') : f === 'side' ? of('bounce', 'surge', 'skid', 'plough') : of('surge', 'bounce', 'toss', 'crackle');
  if (heavy) return f === 'back' ? of('cookoff', 'cookoff', 'brew') : f === 'blast' ? of('toss', 'cookoff', 'popped') : f === 'side' ? of('slew', 'cookoff', 'crackle', 'toss') : of('toss', 'brew', 'crackle', 'popped');
  return f === 'blast' ? of('flip', 'flip', 'brew') : f === 'back' ? of('brew', 'crackle') : of('flip', 'brew', 'skid', 'crackle', 'plain');
}

interface Body { u: Unit; key: string; grp?: THREE.Group; parts: Record<string, THREE.Object3D>; obj: THREE.Vector4 }
export interface DemiseHost { scene(): THREE.Object3D; mat: THREE.Material; world(): World; fx(id: string, x: number, y: number, z: number, s?: number, dir?: [number, number, number], k?: number): void; light(x: number, y: number, z: number, r: number, c: [number, number, number], d: number): void; splat(x: number, z: number, r: number, scorch: number, churn: number): void; every(k: string, sec: number, dt: number): boolean; shake(x: number, z: number, k: number): void; far(p: THREE.Vector3): number }
interface Lob { o: THREE.Object3D; p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; ax: THREE.Vector3; w: number; rest: boolean; lift: number }
interface Run { v: Body; g: THREE.Group; how: End; id: number; t: number; T: number; x: number; y: number; z: number; rot: number; q0: THREE.Quaternion; dir: number; big: number; r: number; done: Set<string>; lob: Lob | null; ox: number; oz: number; ditch: THREE.Mesh | null; laps: number; /** the joints of a walker as it lets go */ limp?: ReturnType<typeof limbs> }
const A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), S = new THREE.Vector3();
const PLATES = 24, R0 = 4.2 /* metres, the circle it drives */, NOSE = 3.1, FURROW = 220;
interface Plate { m: THREE.Mesh; p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; ax: THREE.Vector3; w: number; t: number; rest: boolean }
/** One lift plate: a ring, its fan stopped inside, a torn edge. */
const plateGeo = () => { const g = new Geo().mat(MAT.METAL, 0x3a3f45); for (let i = 0; i < 11; i++) { const a = (i / 12) * 6.2832; g.box(Math.sin(a) * 0.8, 0, Math.cos(a) * 0.8, 0.46, 0.2, 0.12, { ry: a }); } g.mat(MAT.METAL, 0x5c636b).cyl(0, 0, 0, 0.17, 0.17, 0.22, 'y', 8); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.2832; g.box(Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42, 0.14, 0.03, 0.6, { ry: a, rz: 0.4 }); } return g; };

export class Demise {
  private L: Run[] = []; private plates: Plate[] = []; private geo?: THREE.BufferGeometry; private ditches: THREE.Mesh[] = [];
  constructor(private h: DemiseHost) {}
  get count() { return this.L.length; }
  clear() { this.L = []; for (const p of this.plates) p.m.removeFromParent(); for (const d of this.ditches) { d.removeFromParent(); d.geometry.dispose(); } this.plates = []; this.ditches = []; }
  private wear(m: THREE.Mesh, ob: THREE.Vector4) { const mat = this.h.mat as THREE.ShaderMaterial; m.userData.own = true; m.onBeforeRender = () => { mat.uniforms.uObj.value = ob; mat.uniformsNeedUpdate = true; }; this.h.scene().add(m); return m; }

  /** Takes a vehicle that has just been killed. Returns whether it makes its own explosion, so the ordinary one is left out. */
  start(v: Body, by: number): { how: End; own: boolean } {
    const w = this.h.world(), u = v.u, g = v.grp; if (g) settle(g); let how = ending(w, u, by); if (!g || (this.L.length > 9 && how !== 'topple')) how = 'plain'; if (!v.parts.turret && (how === 'toss' || how === 'cookoff' || how === 'popped')) how = 'brew'; if (how === 'plain' || !g) return { how: 'plain', own: false };
    const r: Run = { v, g, how, id: u.id, t: 0, T: LASTS[how], x: g.position.x, y: g.position.y, z: g.position.z, rot: u.rot, q0: g.quaternion.clone(), dir: pick(u.id, 5) < 0.5 ? -1 : 1, big: u.def.cls === 'heavy' ? 1 : 0.72, r: u.def.radius, done: new Set(), lob: null, ox: 0, oz: 0, ditch: null, laps: 2 };
    if (how === 'plough') { let open = true; for (let i = 0; i < 12 && open; i++) { const a = u.rot + (i / 12) * 6.28; if (!w.nav.passable(1, clamp(r.x + Math.cos(u.rot) * R0 * r.dir + Math.sin(a) * R0, 4, w.map.n * 4 - 4), clamp(r.z - Math.sin(u.rot) * R0 * r.dir + Math.cos(a) * R0, 4, w.map.n * 4 - 4))) open = false; } r.laps = open ? 2 : -2; this.plough(r); }
    g.userData.busy = true; v.obj.z = how === 'plough' || how === 'surge' || how === 'skid' ? 0.6 : 1; this.L.push(r); return { how, own: how !== 'toss' };
  }
  /** once, the first time t passes `at` */ private at(r: Run, k: string, at: number) { if (r.t < at || r.done.has(k)) return false; r.done.add(k); return true; }
  private bang(r: Run, s: number, id = 'explosion_vehicle') { const p = r.g.position; this.h.fx(id, p.x, p.y + 1.3, p.z, s); this.h.light(p.x, p.y + 3, p.z, 52 * s, [15 * s, 8 * s, 3 * s], 0.4); this.h.splat(p.x, p.z, 4.2 * s, 0.85, 0.25); this.h.shake(p.x, p.z, 0.35 * s); }
  /** the turret leaves */
  private lobbed(r: Run, up: number, out: number, spin: number) {
    const o = r.v.parts.turret; if (!o || r.lob) return; r.g.updateMatrixWorld(true); const p = new THREE.Vector3(), q = new THREE.Quaternion(); o.matrixWorld.decompose(p, q, S); const a = pick(r.id, 8) * 6.28; const box = new THREE.Box3(); o.traverse(c => { const m = c as THREE.Mesh; if (m.isMesh && m.geometry.boundingBox) box.union(m.geometry.boundingBox); });
    r.lob = { o, p, v: new THREE.Vector3(Math.cos(a) * out, up, Math.sin(a) * out), q, ax: new THREE.Vector3(Math.sin(a) + 0.2, 0.35, -Math.cos(a)).normalize(), w: spin, rest: false, lift: box.isEmpty() ? 0.9 : clamp(box.max.y * 0.8, 0.4, 1.4) };
  }
  private fly(r: Run, dt: number) {
    const L = r.lob; if (!L) return; if (!L.rest) {
      L.v.y -= 9.8 * dt; L.p.addScaledVector(L.v, dt); L.q.premultiply(Q.setFromAxisAngle(L.ax, L.w * dt)); if (this.h.every('dl' + r.id, 0.04, dt)) { this.h.fx('wreck_smoke', L.p.x, L.p.y, L.p.z, 0.55); this.h.fx('fire_ground', L.p.x, L.p.y, L.p.z, 0.35); }
      const y = this.h.world().ground(L.p.x, L.p.z) + L.lift * 0.75; if (L.p.y < y && L.v.y < 0) { L.p.y = y; if (L.v.y < -5) { this.h.fx('explosion_small', L.p.x, y, L.p.z, 0.6); this.h.fx('dust_landing', L.p.x, y - 0.3, L.p.z, 1); this.h.splat(L.p.x, L.p.z, 2, 0.2, 0.8); this.h.shake(L.p.x, L.p.z, 0.16); L.v.multiplyScalar(0.3); L.v.y = Math.abs(L.v.y) * 0.8; L.w *= 0.4; } else { L.rest = true; A.set(0, 1, 0).applyQuaternion(L.q); L.q.premultiply(Q.setFromUnitVectors(A, B.set(0.12, A.y < 0 ? -1 : 1, 0.08).normalize())); } }
    }
    const o = L.o, P = o.parent!; P.updateWorldMatrix(true, false); M.copy(P.matrixWorld).invert().multiply(new THREE.Matrix4().compose(L.p, L.q, S.set(1, 1, 1))); M.decompose(o.position, o.quaternion, S);
  }
  /** hull on the ground: rolled and pitched from how it stood, lifted by y */
  private sit(r: Run, x: number, z: number, turn: number, pitch: number, roll: number, lift: number) {
    const w = this.h.world(), n = B.set(w.ground(x - 2, z) - w.ground(x + 2, z), 4, w.ground(x, z - 2) - w.ground(x, z + 2)).normalize(); Q.setFromUnitVectors(UP, n); Q2.setFromEuler(E.set(pitch, r.rot + turn, roll, 'YXZ')); r.g.position.set(x, w.ground(x, z) + lift, z); r.g.quaternion.copy(Q).multiply(Q2);
  }
  private point(r: Run, x: number, y: number, z: number) { return A.set(x, y, z).applyMatrix4(r.g.matrixWorld); }
  private shed(r: Run) {
    this.geo ??= plateGeo().toBuffer(); const s = Math.sin(r.rot), c = Math.cos(r.rot); for (const k of [1, -1]) {
      if (this.plates.length >= PLATES) this.plates.shift()!.m.removeFromParent(); const m = this.wear(new THREE.Mesh(this.geo, this.h.mat), new THREE.Vector4(0.3, 1, 0.5, 0)), x = r.x + s * 2.4 + c * 1.5 * k, z = r.z + c * 2.4 - s * 1.5 * k, f = 5 + Math.random() * 4;
      this.plates.push({ m, p: new THREE.Vector3(x, r.y + 0.8, z), v: new THREE.Vector3(s * f * 0.8 + c * k * f, 7 + Math.random() * 5, c * f * 0.8 - s * k * f), q: new THREE.Quaternion(), ax: new THREE.Vector3(Math.random() - 0.5, 0.3, Math.random() - 0.5).normalize(), w: 8 + Math.random() * 7, t: 0, rest: false }); this.h.fx('explosion_small', x, r.y + 0.8, z, 0.7);
    }
  }
  private debris(dt: number) {
    const w = this.h.world(); for (const p of this.plates) { if (p.rest) continue; p.t += dt; p.v.y -= 9.8 * dt; p.p.addScaledVector(p.v, dt); p.q.premultiply(Q.setFromAxisAngle(p.ax, p.w * dt)); const y = w.ground(p.p.x, p.p.z) + 0.14; if (p.p.y < y) { p.p.y = y; if (p.v.y < -3) { this.h.fx('hit_small', p.p.x, y, p.p.z, 1.6, [0, 1, 0]); p.v.set(p.v.x * 0.5, -p.v.y * 0.35, p.v.z * 0.5); p.w *= 0.5; } else { p.rest = true; A.set(0, 1, 0).applyQuaternion(p.q); p.q.premultiply(Q.setFromUnitVectors(A, B.set(0, A.y < 0 ? -1 : 1, 0))); } } p.m.position.copy(p.p); p.m.quaternion.copy(p.q); }
  }

  // ---------------------------------------------------------------- the plough: front plates gone, back fans still running
  /** how far round it has gone, 0..1 */ private round(t: number) { const k = clamp(t / 9.4, 0, 1); return k * k * k * (k * (k * 6 - 15) + 10) * 0.86 + k * 0.14; }
  /** where the hull is and how it is turned at time t */
  private ring(r: Run, t: number): [number, number, number] { const a = this.round(t) * Math.abs(r.laps) * 6.28319, R = r.laps > 0 ? R0 : 0, s = Math.sin(r.rot), c = Math.cos(r.rot), f = Math.sin(a) * R, o = (1 - Math.cos(a)) * R * r.dir; return [r.x + s * f + c * o, r.z + c * f - s * o, a * r.dir]; }
  /** The furrow it leaves: a dark cut with the spoil thrown up either side, uncovered as the nose gets to it. */
  private plough(r: Run) {
    this.shed(r); const w = this.h.world(), pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [], mat: number[] = [], row = (i: number) => { const t = (i / FURROW) * 9.4, [x, z, a] = this.ring(r, t), h = r.rot + a, nx = x + Math.sin(h) * NOSE, nz = z + Math.cos(h) * NOSE, [x2, z2, a2] = this.ring(r, t + 0.05), h2 = r.rot + a2, mx = x2 + Math.sin(h2) * NOSE - nx, mz = z2 + Math.cos(h2) * NOSE - nz, l = Math.hypot(mx, mz) || 1, X = mz / l, Z = -mx / l, k = smooth(0, 6, i) * smooth(FURROW, FURROW - 8, i);
      // across: toe, crest, lip, floor, lip, crest, toe
      return [[-2.1, 0, 0], [-1.35, 0.42, 1], [-0.75, 0.1, 2], [0, 0.035, 2], [0.75, 0.1, 2], [1.35, 0.42, 1], [2.1, 0, 0]].map(([o, y, c], j) => { const q = 0.7 + pick(i * 7 + j, r.id % 97) * 0.6, d = o * (0.9 + pick(i, j) * 0.2), px = nx + X * d, pz = nz + Z * d; return [px, w.ground(px, pz) + (y * q) * k + (c ? 0.02 : -0.04), pz, c]; }); };
    const tone = [[0.2, 0.135, 0.075], [0.24, 0.16, 0.09], [0.055, 0.036, 0.022]]; let P = row(0); for (let i = 1; i <= FURROW; i++) { const N = row(i); for (let j = 0; j < 6; j++) for (const [a, b, c] of [[P[j], N[j], N[j + 1]], [P[j], N[j + 1], P[j + 1]]]) { let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); const l = Math.hypot(nx, ny, nz) || 1, up = ny < 0; nx /= l; ny /= l; nz /= l; for (const q of up ? [a, c, b] : [a, b, c]) { pos.push(q[0], q[1], q[2]); nor.push(up ? -nx : nx, Math.abs(ny), up ? -nz : nz); const e = tone[q[3]], g = 0.8 + pick(q[0] * 3, q[2]) * 0.4; col.push(e[0] * g, e[1] * g, e[2] * g); uv.push(q[0], q[2]); mat.push(MAT.FLAT); } } P = N; }
    const g = new THREE.BufferGeometry(); for (const [n, d, k] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2], ['mat', mat, 1]] as [string, number[], number][]) g.setAttribute(n, new THREE.Float32BufferAttribute(d, k)); g.computeBoundingSphere(); g.setDrawRange(0, 0);
    r.ditch = this.wear(new THREE.Mesh(g, this.h.mat), new THREE.Vector4(0.3, 2, 0, 0)); this.ditches.push(r.ditch); if (this.ditches.length > 14) { const d = this.ditches.shift()!; d.removeFromParent(); d.geometry.dispose(); }
  }

  step(dt: number) {
    if (this.plates.length) this.debris(dt); if (!this.L.length) return; const H = this.h, w = H.world();
    for (const r of this.L) {
      r.t += dt; const t = r.t, g = r.g, id = 'dm' + r.id, big = r.big, show = g.visible; g.updateMatrixWorld(true); const ev = (k: string, s: number) => show && H.every(id + k, s, dt), up: [number, number, number] = [0, 1, 0], P = r.v.parts;
      const fire = (k: number) => { if (ev('f', 0.09)) { const p = this.point(r, (Math.random() - 0.5) * 1.6, 1.4, (Math.random() - 0.6) * 2.4); H.fx('fire_ground', p.x, p.y, p.z, k); } if (ev('s', 0.1)) { const p = this.point(r, 0, 2, -0.6); H.fx('wreck_smoke', p.x, p.y, p.z, 0.8 + k * 0.4); } if (ev('l', 0.09)) H.light(g.position.x, g.position.y + 2.6, g.position.z, 20 + 14 * k, [5 * k, 2.2 * k, 0.6 * k], 0.13); };
      const pops = (every: number, n = 1) => { if (ev('p', every)) for (let i = 0; i < n; i++) { const p = this.point(r, (Math.random() - 0.5) * 1.8, 1.7, (Math.random() - 0.5) * 2.6), a = Math.random() * 6.28, e = 0.35 + Math.random(), l = Math.hypot(1, e); H.fx('x_dem_round', p.x, p.y, p.z, big, [Math.cos(a) / l, e / l, Math.sin(a) / l]); if (Math.random() < 0.4) H.light(p.x, p.y + 0.8, p.z, 13, [7, 4.4, 1.6], 0.06); } };
      switch (r.how) {
        case 'toss': if (this.at(r, 'a', 0)) { H.fx('explosion_vehicle', r.x, r.y + 1.4, r.z, 0.8); this.lobbed(r, 17 + pick(r.id, 1) * 7, 2 + pick(r.id, 2) * 4, 5 + pick(r.id, 4) * 4); H.shake(r.x, r.z, 0.3); } fire(0.9); break;
        case 'popped': // the turret jumps, comes down crooked in its own ring
          if (this.at(r, 'a', 0)) this.bang(r, 0.95 * big); if (P.turret) { P.turret.userData.y0 ??= P.turret.position.y; const k = clamp(t / 1.05, 0, 1); P.turret.position.y = P.turret.userData.y0 + Math.sin(k * Math.PI) * 2.6 - (k >= 1 ? 0.2 : 0); P.turret.rotation.set(0.34 * smooth(0, 1, k), P.turret.rotation.y + (k < 1 ? dt * 2.4 * r.dir : 0), 0.42 * r.dir * smooth(0, 1, k)); if (this.at(r, 'b', 1.05)) { H.fx('x_dem_jet', r.x, r.y + 2, r.z, 1.2, up); H.shake(r.x, r.z, 0.12); } } if (t < 1.1 && ev('j', 0.03)) H.fx('x_dem_jet', r.x, r.y + 1.8, r.z, 0.8, up); fire(0.8); break;
        case 'cookoff': { // jets of burning propellant out of every hatch, louder and louder, then the lot
          if (this.at(r, 'a', 0)) H.fx('explosion_small', r.x, r.y + 1.5, r.z, 1.4); const k = clamp(t / 3.3, 0, 1);
          if (t < 3.3) { if (ev('j', 0.035)) for (const q of [[0, 2, 0], [0.7, 1.6, -1.6], [-0.6, 1.7, 1.2]].slice(0, 1 + Math.floor(k * 3))) { const p = this.point(r, q[0], q[1], q[2]); H.fx('x_dem_jet', p.x, p.y, p.z, (0.7 + k * 1.1) * big, [q[0] * 0.18, 0.97, q[2] * 0.08]); } if (ev('l', 0.05)) H.light(r.x, r.y + 5, r.z, 26 + 30 * k, [9 + 9 * k, 5 + 4 * k, 1.8], 0.08); pops(0.3 - 0.2 * k); this.sit(r, r.x, r.z, 0, Math.sin(t * 61) * 0.012 * k, Math.sin(t * 47) * 0.016 * k, 0); }
          else { if (this.at(r, 'b', 3.3)) { this.bang(r, 1.35 * big); H.fx('x_dem_ring', r.x, r.y + 0.5, r.z, 1); this.lobbed(r, 15 + pick(r.id, 1) * 6, 3 + pick(r.id, 2) * 4, 6); this.sit(r, r.x, r.z, 0, 0, 0, 0); } fire(1); pops(0.5); } break; }
        case 'crackle': // the belts go first: rounds spitting in every direction, a bigger one now and then
          if (this.at(r, 'a', 0)) H.fx('explosion_small', r.x, r.y + 1.4, r.z, 1.2); if (t < 6.2) { pops(0.05 + 0.13 * Math.abs(Math.sin(t * 1.7)), 1); if (ev('q', 0.85)) { const p = this.point(r, Math.random() - 0.5, 1.6, Math.random() * 2 - 1.4); H.fx('explosion_small', p.x, p.y, p.z, 0.5 + Math.random() * 0.5); H.fx('x_dem_jet', p.x, p.y, p.z, 0.8, up); } } if (this.at(r, 'b', 6.2)) this.bang(r, 0.9 * big); fire(0.45 + t * 0.07); break;
        case 'brew': { // smoke, then the fuel lets go and runs out round it
          if (this.at(r, 'a', 0)) H.fx('explosion_small', r.x, r.y + 1.4, r.z, 1); if (t < 1.6) { if (ev('w', 0.05)) { const p = this.point(r, 0, 1.7, -1.4); H.fx('wreck_smoke', p.x, p.y, p.z, 1.3); } } else { if (this.at(r, 'b', 1.6)) this.bang(r, 1.05 * big, 'explosion_shell'); fire(1.5 - 0.6 * smooth(6, 9, t)); const s = smooth(1.6, 4.5, t) * 3.4 * big; if (ev('x', 0.05)) { const a = Math.random() * 6.28, d = 1.2 + Math.sqrt(Math.random()) * s, X = r.x + Math.cos(a) * d, Z = r.z + Math.sin(a) * d; H.fx('fire_ground', X, w.ground(X, Z) + 0.1, Z, 0.7); } if (ev('c', 0.7)) H.splat(r.x, r.z, 2 + s, 0.4, 0); } break; }
        case 'slew': { // one track dead, the other still driving, nobody at the sticks
          if (this.at(r, 'a', 0)) H.fx('explosion_small', r.x, r.y + 1.3, r.z, 1.2); const k = smooth(0, 0.7, t) * (1 - smooth(3, 4, t)), a = r.dir * (t < 4 ? 2.3 * (t - Math.sin(t * 0.785) * 0.35) : 8.5); if (t < 4) { this.sit(r, r.x, r.z, a, Math.sin(t * 23) * 0.012, r.dir * 0.035 * k, 0); if (ev('d', 0.05)) { const p = this.point(r, 1.5 * r.dir, 0.2, (Math.random() - 0.5) * 4); H.fx('x_dem_dirt', p.x, p.y, p.z, 0.8, [Math.sin(r.rot + a) * -0.6, 0.6, Math.cos(r.rot + a) * -0.6]); } if (ev('c', 0.4)) H.splat(r.x, r.z, 3.2, 0, 0.35); pops(0.4); } if (this.at(r, 'b', 4)) this.bang(r, 1.15 * big); fire(0.7 + (t > 4 ? 0.4 : 0)); break; }
        case 'flip': { // blown over: up, round, and down on its side or its roof
          if (this.at(r, 'a', 0)) this.bang(r, 0.95 * big); const T = 1.15, k = clamp(t / T, 0, 1), full = r.v.u.def.cls === 'light' && pick(r.id, 9) < 0.6, end = full ? 3.02 : 1.5, wide = Math.min(1.5, r.r * 0.42), y = Math.sin(k * Math.PI) * (full ? 3.6 : 2.2) + smooth(0.3, 1, k) * (full ? 2.1 * big : wide); this.sit(r, r.x, r.z, r.dir * 0.5 * k, Math.sin(k * 3.1) * 0.25, r.dir * end * smooth(0, 1, k), y); if (this.at(r, 'b', T)) { H.fx('dust_landing', r.x, r.y + 0.2, r.z, 1.7); H.fx('x_dem_dirt', r.x, r.y + 0.3, r.z, 1.6, up); H.shake(r.x, r.z, 0.22); H.splat(r.x, r.z, 3.2, 0.2, 0.7); } if (t > T) { const q = t - T, b = Math.exp(-q * 5) * Math.cos(q * 13) * 0.1; this.sit(r, r.x, r.z, r.dir * 0.5, 0, r.dir * (end + b), full ? 2.1 * big : wide); } fire(0.6); break; }
        case 'plough': {
          if (this.at(r, 'a', 0)) { const p = this.point(r, 0, 1.2, -2); H.fx('explosion_small', p.x, p.y, p.z, 1.5); H.light(p.x, p.y + 1, p.z, 24, [10, 6, 2.4], 0.2); } const k = this.round(t), [x, z, a] = this.ring(r, t), run = smooth(0, 0.5, t) * (1 - smooth(9.2, 9.9, t)), sp = clamp((this.round(t + 0.1) - k) * 40, 0, 1.6), buck = Math.sin(t * 13) * 0.03 + Math.sin(t * 21) * 0.02;
          this.sit(r, x, z, a, (0.3 + buck * sp) * run, r.dir * (0.1 * sp + buck) * run, 0.62 * run); g.updateMatrixWorld(true); const h = r.rot + a, nx = x + Math.sin(h) * NOSE, nz = z + Math.cos(h) * NOSE, ny = w.ground(nx, nz); r.ditch?.geometry.setDrawRange(0, Math.floor(clamp(t / 9.4, 0, 1) * FURROW) * 36);
          const gait = P.run?.userData.gait as Gait | undefined; if (gait) gait.fan = (gait.fan + dt * 30 * run) % 6283.18;
          if (t < 9.6) { if (ev('d', 0.028)) { const s = r.dir * (0.5 + Math.random()), out: [number, number, number] = [Math.sin(h) * 0.35 - Math.cos(h) * s * 0.5, 0.75, Math.cos(h) * 0.35 + Math.sin(h) * s * 0.5]; H.fx('x_dem_dirt', nx, ny + 0.15, nz, 0.7 + sp * 0.8, out); } if (ev('c', 0.12)) H.splat(nx, nz, 1.7, 0.05, 0.9); const b = this.point(r, (Math.random() < 0.5 ? 1 : -1) * 1.4, 0.3, -2.2); if (ev('w', 0.07)) H.fx('dust_landing', b.x, w.ground(b.x, b.z) + 0.1, b.z, 0.35); if (ev('e', 0.1)) { const q = this.point(r, (Math.random() - 0.5) * 2, 0.8, 1.9); H.fx('x_dem_arc', q.x, q.y, q.z, 0.8, [Math.sin(h), 0.4, Math.cos(h)]); } if (ev('s', 0.09)) { const q = this.point(r, 0, 1.8, -1.9); H.fx('wreck_smoke', q.x, q.y, q.z, 0.8); H.fx('fire_ground', q.x, q.y, q.z, 0.5); } }
          r.v.obj.z = 0.6 + 0.4 * smooth(6, 10, t); if (this.at(r, 'b', 9.9)) { this.bang(r, 1.1 * big); H.fx('x_dem_ion', x, r.y + 1, z, 0.7); } if (t > 9.9) fire(0.9); break; }
        case 'bounce': { // the fans run away with it: straight up, over, and in on its back
          if (this.at(r, 'a', 0)) { H.fx('explosion_small', r.x, r.y + 0.8, r.z, 1.3); H.fx('dust_landing', r.x, r.y + 0.1, r.z, 1.5); } const T = 2, k = clamp(t / T, 0, 1), y = k < 0.55 ? 6.4 * Math.sin((k / 0.55) * 1.5708) : lerp(6.4, 1.8 * big, ((k - 0.55) / 0.45) ** 2); this.sit(r, r.x, r.z, r.dir * 1.6 * k, 0.5 * Math.sin(k * 3.14), r.dir * 3.0 * smooth(0.18, 1, k), k < 1 ? y : 1.8 * big); if (t < 1.1 && ev('w', 0.05)) H.fx('dust_landing', r.x, r.y + 0.1, r.z, 0.7); if (t < T && ev('e', 0.06)) { const q = this.point(r, (Math.random() - 0.5) * 3, 0.5, (Math.random() - 0.5) * 4); H.fx('x_dem_arc', q.x, q.y, q.z, 1, [0, -1, 0]); } if (this.at(r, 'b', T)) { this.bang(r, 1.2 * big); H.fx('x_dem_dirt', r.x, r.y + 0.2, r.z, 2, up); H.splat(r.x, r.z, 3.8, 0.4, 0.9); } if (t > T) fire(0.9); break; }
        case 'surge': { // the railgun's store lets go: arcs crawl over the hull, it lifts and shakes, and then the light
          if (this.at(r, 'a', 0)) H.fx('explosion_small', r.x, r.y + 1.3, r.z, 0.9); const T = 2.6, k = clamp(t / T, 0, 1); if (t < T) { this.sit(r, r.x, r.z, 0, Math.sin(t * 57) * 0.03 * k, Math.sin(t * 43) * 0.04 * k, 0.7 * k * k); if (ev('e', 0.075 - 0.05 * k)) { const a = Math.random() * 6.28, q = this.point(r, Math.cos(a) * 1.6, 0.5 + Math.random() * 1.8, Math.sin(a) * 2.8); H.fx('x_dem_arc', q.x, q.y, q.z, 0.8 + k, [Math.cos(a), 0.3, Math.sin(a)]); } if (ev('l', 0.06)) H.light(r.x, r.y + 2, r.z, 14 + 22 * k, [1.5 + 4 * k, 3 + 7 * k, 7 + 14 * k], 0.05); }
          else { if (this.at(r, 'b', T)) { r.v.obj.z = 1; H.fx('x_dem_ion', r.x, r.y + 1.2, r.z, 1.35 * big); this.bang(r, 0.85 * big); H.light(r.x, r.y + 4, r.z, 95, [9, 17, 34], 0.35); H.shake(r.x, r.z, 0.3); this.lobbed(r, 11, 4, 4); this.sit(r, r.x, r.z, 0, 0, 0, 0); } if (t < 5 && ev('e', 0.14)) { const q = this.point(r, (Math.random() - 0.5) * 3, 1.2, (Math.random() - 0.5) * 4); H.fx('x_dem_arc', q.x, q.y, q.z, 0.8, up); } fire(0.75); } break; }
        case 'skid': { // it slides round on its belly throwing sparks and gives up
          if (this.at(r, 'a', 0)) H.fx('explosion_small', r.x, r.y + 1.2, r.z, 1.3); const T = 2.4, k = clamp(t / T, 0, 1), a = r.dir * 4.4 * (1 - (1 - k) ** 2), f = Math.sin(k * Math.PI) * 2.6; if (t < T) { const x = r.x + Math.sin(r.rot) * f, z = r.z + Math.cos(r.rot) * f; this.sit(r, x, z, a, 0.03, r.dir * 0.09 * (1 - k), 0); if (ev('d', 0.035)) { const q = this.point(r, r.dir * 1.3, 0.1, (Math.random() - 0.5) * 4); H.fx('x_fray_scrape', q.x, q.y + 0.1, q.z, 1.2, [Math.sin(r.rot + a), 0.3, Math.cos(r.rot + a)]); H.fx('dust_wheel', q.x, q.y + 0.1, q.z, 0.9); } } if (this.at(r, 'b', T)) { r.v.obj.z = 1; this.sit(r, r.x, r.z, a, 0, 0, 0); this.bang(r, 0.95 * big); } fire(0.6); break; }
        case 'topple': { // the walking tank: a knee gives, it hangs there fighting for its balance, then goes over on its face and the store in its back lets go
          const T0 = 1.7, T1 = 3.05, G = (X: number, Z: number) => w.ground(X, Z), n = Math.sin(r.rot), c = Math.cos(r.rot); r.v.obj.z = lerp(0.35, 1, smooth(0.2, T1 + 0.9, t)); /* it chars as it burns */
          if (this.at(r, 'a', 0)) { const p = this.point(r, 0.5 * r.dir, 4.6, 0.6); H.fx('explosion_small', p.x, p.y, p.z, 1.7); H.light(p.x, p.y, p.z, 34, [10, 6, 2.4], 0.25); H.shake(r.x, r.z, 0.16); } if (this.at(r, 'k', 0.45)) { const p = this.point(r, 1.3 * r.dir, 1.6, 0.8); H.fx('explosion_small', p.x, p.y, p.z, 0.9); H.fx('x_dem_arc', p.x, p.y, p.z, 1.3, up); }
          if (t < T0) { buckle(g, P, r.rot, smooth(0.3, 1.5, t) + Math.sin(t * 9) * 0.04, t, r.dir, G); if (ev('e', 0.11)) { const p = this.point(r, (Math.random() - 0.5) * 2.4, 1.5 + Math.random() * 3.6, (Math.random() - 0.3) * 1.4); H.fx('x_dem_arc', p.x, p.y, p.z, 1, up); } }
          else { if (!r.limp) { r.limp = limbs(P); r.q0.copy(g.quaternion); r.y = g.position.y; } const k = clamp((t - T0) / (T1 - T0), 0, 1), f = k * k * (0.35 + 0.65 * k), q = Math.max(0, t - T1), b = q > 0 ? Math.exp(-q * 5.5) * Math.sin(q * 15) * 0.05 : 0; fallen(P, smooth(0, 1, k * 1.05), r.limp); const o = LIES.back * smooth(0.1, 1, f), x = r.x - n * o, z = r.z - c * o, ty = G(x, z) + LIES.lift; this.sit(r, x, z, 0, LIES.pitch - b, LIES.roll * r.dir, 0); const y = lerp(r.y, ty, f) + Math.sin(k * Math.PI) * 0.35; A.set(x, y, z); g.position.copy(A); Q.copy(g.quaternion); g.quaternion.copy(r.q0).slerp(Q, f); }
          if (this.at(r, 'b', T1)) { for (const d of [0.4, 2.6]) { const X = r.x + n * d, Z = r.z + c * d, Y = G(X, Z); H.fx('dust_landing', X, Y + 0.2, Z, 1.9); H.fx('x_dem_dirt', X, Y + 0.3, Z, 1.9, up); H.splat(X, Z, 3, 0.15, 0.9); } H.shake(r.x, r.z, 0.42); } if (this.at(r, 'c', T1 + 0.75)) { H.fx('x_dem_ion', r.x, G(r.x, r.z) + 2, r.z, 0.8); H.fx('explosion_vehicle', r.x + n * 0.8, G(r.x, r.z) + 1.8, r.z + c * 0.8, 1); H.light(r.x, r.y + 4, r.z, 60, [12, 9, 9], 0.35); H.splat(r.x, r.z, 4, 0.9, 0.2); H.shake(r.x, r.z, 0.3); }
          // it burns from the hump, wherever that is by now
          { const hot = t > T1 + 0.75 ? 0.95 : 0.4; P.turret?.getWorldPosition(A); B.set(-0.2, 1.9, -1).applyQuaternion(P.turret ? P.turret.getWorldQuaternion(Q2) : g.quaternion).add(A); if (ev('f', 0.08)) H.fx('fire_ground', B.x + (Math.random() - 0.5) * 1.4, B.y, B.z + (Math.random() - 0.5) * 1.4, hot); if (ev('s', 0.1)) H.fx('wreck_smoke', B.x, B.y + 0.4, B.z, 0.8 + hot * 0.4); if (ev('l', 0.09)) H.light(B.x, B.y + 1, B.z, 18 + 14 * hot, [5 * hot, 2.2 * hot, 0.6 * hot], 0.13); } if (t > T1 + 0.8) pops(0.5); break; }
      }
      this.fly(r, dt);
      if (t >= r.T && (!r.lob || r.lob.rest)) { r.done.add('end'); g.userData.busy = false; g.userData.moved = true; r.v.obj.z = 1; }
    }
    this.L = this.L.filter(r => !r.done.has('end') && r.t < 16 && r.g.userData.busy !== false);
  }
}
