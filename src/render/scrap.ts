// What comes off vehicles: whole parts of the model and torn plate. They fly, bounce, tumble to a stop lying flat, and stay for the rest of the battle.
import * as THREE from 'three';
import { Geo, MAT } from './kit';
import { Batch } from './extview';

/** A shape that can be thrown: thin says which of its axes ends up pointing at the sky, half how thick it is that way. */
export interface Shape { geo: THREE.BufferGeometry; thin: 0 | 1 | 2; half: number }
interface Bit { mesh?: THREE.Mesh; i: number; p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; ax: THREE.Vector3; rate: number; thin: 0 | 1 | 2; half: number; s: number; hops: number; rest: number; hid: boolean }
export interface ScrapHost { mat: THREE.ShaderMaterial; ground(x: number, z: number): number; seen(x: number, z: number): boolean; cam: THREE.Camera; fx(id: string, x: number, y: number, z: number, s?: number, k?: number, dir?: [number, number, number]): void }
const PIECES = 56, SHARDS = 220, Q = new THREE.Quaternion(), A = new THREE.Vector3(), N = new THREE.Vector3(), M = new THREE.Matrix4(), S = new THREE.Vector3(), AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** Bent plate with a torn edge and a stiffening rib. */
const shard = (): Geo => { const g = new Geo(), a: [number, number, number] = [-0.42, 0.02, -0.3], b: [number, number, number] = [0.3, 0.09, -0.36], c: [number, number, number] = [0.46, 0.02, 0.18], d: [number, number, number] = [0.06, -0.03, 0.4], e: [number, number, number] = [-0.36, 0.06, 0.2]; for (const [m, col, y, f] of [[MAT.PAINT, 0x6f6d4e, 0.015, 0], [MAT.METAL, 0x4a3d33, -0.015, 1]] as const) { const p = [a, b, c, d, e].map(q => [q[0], q[1] + y, q[2]] as [number, number, number]); g.mat(m, col); for (let i = 1; i < 4; i++) if (f) g.tri(p[0], p[i], p[i + 1]); else g.tri(p[0], p[i + 1], p[i]); } g.mat(MAT.METAL, 0x3a322c).box(0, -0.03, 0, 0.6, 0.05, 0.05, { ry: 0.3 }); return g; };

/** Lumps of earth off tracks and tyres: one draw, a few hundred at most, gone soon after they land. */
const CLODS = 320, clod = (): Geo => { const g = new Geo(), v: [number, number, number][] = [[0, 1, 0.1], [0.9, 0.1, 0.3], [-0.2, -0.1, 1], [-1, 0.2, -0.2], [0.3, 0, -0.9], [0.1, -0.8, 0]]; g.mat(MAT.FLAT, 0x5a4632); for (const [a, b, c] of [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4], [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1]]) g.tri(v[a], v[b], v[c]); return g; };
export class Clods {
  batch: Batch; private a = new Float32Array(CLODS * 9); private n = 0;
  constructor(private h: ScrapHost) { this.batch = new Batch(clod(), CLODS, h.mat, true); this.batch.mesh.userData.shared = true; }
  /** One lump from x, y, z going at vx, vy, vz. */
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number) { const i = this.n < CLODS ? this.n++ : (Math.random() * CLODS) | 0; this.a.set([x, y, z, vx, vy, vz, s, 0, Math.random() * 6], i * 9); }
  step(dt: number) {
    if (!this.n) { if (this.batch.mesh.count) this.batch.commit(0); return; } const a = this.a; let k = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * 9; if (a[o + 7] === 0) { a[o + 4] -= 9.8 * dt; a[o] += a[o + 3] * dt; a[o + 1] += a[o + 4] * dt; a[o + 2] += a[o + 5] * dt; a[o + 8] += dt * 9; const g = this.h.ground(a[o], a[o + 2]); if (a[o + 1] < g + 0.02) { a[o + 1] = g + 0.02; if (a[o + 4] < -2.4) { a[o + 4] *= -0.25; a[o + 3] *= 0.4; a[o + 5] *= 0.4; } else a[o + 7] = 0.001; } } else if ((a[o + 7] += dt) > 1.3) continue;
      if (k !== i) a.copyWithin(k * 9, o, o + 9); const p = k * 9; this.batch.set(k, a[p], a[p + 1], a[p + 2], a[p + 8], a[p + 6] * (1 - Math.max(0, a[p + 7] - 0.8) * 1.9), a[p + 8] * 0.7, 0, 2, 0, 0.5); k++;
    } this.n = k; this.batch.commit(k);
  }
  clear() { this.n = 0; this.batch.commit(0); }
}
export class Scrap {
  root = new THREE.Group(); clods: Clods; private bits: Bit[] = []; private batch: Batch; private next = 0; private n = 0; private check = 0;
  constructor(private h: ScrapHost) { this.clods = new Clods(h); this.batch = new Batch(shard(), SHARDS, h.mat, true); this.batch.mesh.userData.shared = true; this.root.add(this.batch.mesh, this.clods.batch.mesh); }
  /** Throw a part of a model. m is where it is now, v its speed, paint the vehicle's own seed, side and damage. */
  piece(sh: Shape, m: THREE.Matrix4, v: THREE.Vector3, paint: THREE.Vector4) {
    let k = 0; for (const b of this.bits) if (b.mesh) k++; if (k >= PIECES) { const i = this.bits.findIndex(b => b.mesh); this.root.remove(this.bits[i].mesh!); this.bits.splice(i, 1); }
    const ob = new THREE.Vector4(paint.x, paint.y, Math.max(paint.z, 0.25), 0), o = new THREE.Mesh(sh.geo, this.h.mat); o.userData.shared = true; o.onBeforeRender = () => { this.h.mat.uniforms.uObj.value = ob; this.h.mat.uniformsNeedUpdate = true; };
    const p = new THREE.Vector3(), q = new THREE.Quaternion(); m.decompose(p, q, S); this.root.add(o); this.bits.push(this.bit(o, -1, p, v, q, sh.thin, sh.half, 1));
  }
  /** Torn plate flying out of a hit or a blast. */
  shards(n: number, x: number, y: number, z: number, speed: number, team: number, dir?: THREE.Vector3) {
    for (let j = 0; j < n; j++) { const i = this.next; this.next = (i + 1) % SHARDS; const old = this.bits.findIndex(b => b.i === i); if (old >= 0) this.bits.splice(old, 1); const a = rnd(0, 6.283), k = rnd(0.35, 1) * speed, v = new THREE.Vector3(Math.sin(a) * k, rnd(0.5, 1.1) * speed, Math.cos(a) * k); if (dir) v.addScaledVector(dir, speed * 0.7); const s = rnd(0.45, 1.25); this.batch.set(i, 0, 0, 0, 0, 1, 0, 0, team, rnd(0.5, 1), Math.random()); this.n = Math.max(this.n, i + 1); this.bits.push(this.bit(undefined, i, new THREE.Vector3(x, y, z), v, new THREE.Quaternion().setFromAxisAngle(AXES[j % 3], a), 1, 0.04 * s, s)); }
  }
  private bit(mesh: THREE.Mesh | undefined, i: number, p: THREE.Vector3, v: THREE.Vector3, q: THREE.Quaternion, thin: 0 | 1 | 2, half: number, s: number): Bit { return { mesh, i, p, v: v.clone(), q, ax: new THREE.Vector3(rnd(-1, 1), rnd(-0.4, 0.4), rnd(-1, 1)).normalize(), rate: rnd(3, 8) * (mesh ? 0.8 : 1.6), thin, half, s, hops: 0, rest: 0, hid: false }; }
  step(dt: number) {
    this.clods.step(dt); if (!this.bits.length) { if (this.n) { this.n = 0; this.batch.commit(0); } return; } const look = (this.check -= dt) < 0; if (look) this.check = 0.4; let moved = false; const h = this.h;
    for (const b of this.bits) {
      const done = b.rest > 0.6; if (done && !look) continue;
      if (!done) {
        moved = true; if (!b.rest) { b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); b.q.premultiply(Q.setFromAxisAngle(b.ax, b.rate * dt)); }
        const g = h.ground(b.p.x, b.p.z), low = g + Math.max(b.half, b.rest ? 0 : 0.12); if (!b.rest && b.p.y < low && b.v.y < 0) { b.p.y = low; const f = -b.v.y; b.hops++; if (f > 3) h.fx('dust_wheel', b.p.x, g + 0.1, b.p.z, b.mesh ? 0.55 : 0.3, 0.6); b.v.set(b.v.x * 0.55, f * (b.mesh ? 0.26 : 0.34), b.v.z * 0.55); b.rate *= 0.6; b.ax.set(rnd(-1, 1), rnd(-0.5, 0.5), rnd(-1, 1)).normalize(); if (f < 1.6 || b.hops > 4) b.rest = 0.001; }
        if (b.rest) { b.rest += dt; const e = 0.7; N.set(h.ground(b.p.x - e, b.p.z) - h.ground(b.p.x + e, b.p.z), 2 * e, h.ground(b.p.x, b.p.z - e) - h.ground(b.p.x, b.p.z + e)).normalize(); A.copy(AXES[b.thin]).applyQuaternion(b.q); if (A.dot(N) < 0) A.negate(); Q.setFromUnitVectors(A, N).multiply(b.q); b.q.slerp(Q, Math.min(1, dt * 11)); b.p.y += (g + b.half * 0.8 - b.p.y) * Math.min(1, dt * 14); b.p.x += b.v.x * dt * 0.5; b.p.z += b.v.z * dt * 0.5; b.v.multiplyScalar(Math.exp(-dt * 9)); }
      }
      if (look) b.hid = !h.seen(b.p.x, b.p.z) || h.cam.position.distanceTo(b.p) > (b.mesh ? 260 : 170);
      if (b.mesh) { b.mesh.visible = !b.hid; b.mesh.position.copy(b.p); b.mesh.quaternion.copy(b.q); } else { M.compose(b.p, b.q, S.setScalar(b.hid ? 0 : b.s)); this.batch.mesh.setMatrixAt(b.i, M); moved = true; }
    }
    if (moved && this.n) this.batch.commit(this.n);
  }
  clear() { this.clods.clear(); for (const b of this.bits) if (b.mesh) this.root.remove(b.mesh); this.bits = []; this.next = this.n = 0; this.batch.commit(0); }
}
