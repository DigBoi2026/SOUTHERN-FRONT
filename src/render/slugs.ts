// Rounds in flight, as things rather than light: a copper-jacketed bullet, a cannon shell, a steel dart. Each is a small solid model that leaves the
// barrel, drops a little on its way, and either lands or glances off and tumbles. What shows behind it is short: a wisp of disturbed air, or for one
// round in a few the tracer burning in its base. Only drawing: the hit was settled by the rules before any of this.
import * as THREE from 'three';
import { Geo, MAT } from './kit';
import type { Beams } from './beams';

export type SlugKind = 'bullet' | 'cannon' | 'dart' | 'rail' | 'bolt';
/** radius and length in metres (well over life size, or nobody would see them), metres a second, tracer colour, how long the glow and the wisp are */
const K: Record<SlugKind, { r: number; l: number; v: number; hot: number; glow: number; wisp: number; g: number }> = {
  bullet: { r: 0.06, l: 0.55, v: 215, hot: 0xff5a22, glow: 1.5, wisp: 1.7, g: 9.8 },
  cannon: { r: 0.1, l: 0.85, v: 270, hot: 0xff6a24, glow: 2.3, wisp: 2.8, g: 9.8 },
  dart: { r: 0.1, l: 2.1, v: 420, hot: 0xff8a3a, glow: 3.2, wisp: 6, g: 5 },
  rail: { r: 0.045, l: 0.75, v: 520, hot: 0x9cc6ff, glow: 2.2, wisp: 3, g: 2 },
  bolt: { r: 0.09, l: 1.25, v: 560, hot: 0x9cc6ff, glow: 3.4, wisp: 4, g: 2 },
};
/** Unit models along +Z: radius 1, from -1 (base) to 1 (nose). */
export function slugGeo(k: SlugKind): Geo {
  const g = new Geo();
  if (k === 'bullet') g.mat(MAT.METAL, 0x7c4a26).cyl(0, 0, -0.9, 0.82, 1, 0.2, 'z', 8).mat(MAT.METAL, 0xc07a40).cyl(0, 0, -0.35, 1, 1, 0.9, 'z', 8).cyl(0, 0, 0.35, 1, 0.72, 0.5, 'z', 8).mat(MAT.METAL, 0xa8683a).cyl(0, 0, 0.8, 0.72, 0.12, 0.4, 'z', 8);
  else if (k === 'cannon') g.mat(MAT.METAL, 0x3c3d38).cyl(0, 0, -0.8, 0.9, 1, 0.4, 'z', 9).mat(MAT.METAL, 0xb8763c).cyl(0, 0, -0.52, 1.1, 1.1, 0.16, 'z', 9).mat(MAT.FLAT, 0x6a6c50).cyl(0, 0, -0.07, 1, 1, 0.74, 'z', 9).mat(MAT.FLAT, 0xc29a35).cyl(0, 0, 0.36, 1, 0.9, 0.12, 'z', 9).mat(MAT.METAL, 0x55564f).cyl(0, 0, 0.71, 0.9, 0.2, 0.58, 'z', 9);
  else { g.mat(MAT.METAL, k !== 'dart' ? 0xaeb4ba : 0x4a4b4a).cyl(0, 0, -0.1, 0.55, 0.55, 1.7, 'z', 7).cyl(0, 0, 0.87, 0.55, 0.05, 0.26, 'z', 7); for (const r of [0, Math.PI / 2]) g.push(0, 0, -0.82, 0, 0, r).box(0, 0, 0, 2.4, 0.14, 0.3).pop(); }
  return g;
}
interface Slug { k: SlugKind; p: THREE.Vector3; v: THREE.Vector3; t: number; d: number; hot: boolean; g: number; /** turns a second once it has glanced off something */ spin: number; seed: number }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), P = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3(), T = new THREE.Vector3(), X = new THREE.Vector3();
const MAX = 700;
export class Slugs {
  private L: Slug[] = []; private mesh = {} as Record<SlugKind, THREE.InstancedMesh>;
  constructor(make: (g: Geo, max: number) => THREE.InstancedMesh, private beams: () => Beams, private eye: THREE.Object3D, private ground: (x: number, z: number) => number) { for (const k of Object.keys(K) as SlugKind[]) { const m = this.mesh[k] = make(slugGeo(k), k === 'dart' ? 60 : MAX); m.frustumCulled = false; m.count = 0; } }
  /** From a to b. Returns the seconds it takes. */
  fire(a: THREE.Vector3, b: THREE.Vector3, k: SlugKind, hot: boolean): number {
    const q = K[k], d = Math.max(0.025, a.distanceTo(b) / q.v), v = b.clone().sub(a).multiplyScalar(1 / d); v.y += 0.5 * q.g * d; this.push({ k, p: a.clone(), v, t: 0, d, hot, g: q.g, spin: 0, seed: Math.random() }); return d;
  }
  /** Off armour or a road, slower and tumbling, until it comes down. */
  glance(b: THREE.Vector3, dir: THREE.Vector3, k: SlugKind, hot: boolean) { this.push({ k, p: b.clone(), v: dir.clone().normalize().multiplyScalar(38 + Math.random() * 50), t: 0, d: 0.5 + Math.random() * 0.8, hot, g: 9.8, spin: 9 + Math.random() * 14, seed: Math.random() }); }
  private push(s: Slug) { if (this.L.length >= MAX) this.L.shift(); this.L.push(s); }
  clear() { this.L = []; for (const m of Object.values(this.mesh)) m.count = 0; }
  update(dt: number) {
    for (const m of Object.values(this.mesh)) m.count = 0; const B = this.beams(), E = this.eye.position; this.L = this.L.filter(s => s.t < s.d);
    for (const s of this.L) {
      const q = K[s.k], t = s.t; P.copy(s.p).addScaledVector(s.v, t); P.y -= 0.5 * s.g * t * t; D.copy(s.v); D.y -= s.g * t; const sp = D.length() || 1; D.multiplyScalar(1 / sp); s.t += Math.max(dt, 1e-4);
      if (s.spin && P.y < this.ground(P.x, P.z)) { s.t = s.d; continue; }
      const m = this.mesh[s.k], far = P.distanceTo(E), big = 1 + 1.5 * Math.min(1, Math.max(0, (far - 45) / 160)); if (m.count < m.instanceMatrix.count) {
        X.copy(D); if (s.spin) X.applyAxisAngle(T.set(D.z, 0.2, -D.x).normalize(), s.t * s.spin * 6.28); Q.setFromUnitVectors(Z, X); M.compose(P, Q, S.set(q.r * big, q.r * big, (q.l / 2) * Math.sqrt(big))); const i = m.count++; m.setMatrixAt(i, M); const o = m.geometry.attributes.iObj as THREE.InstancedBufferAttribute; if (o) o.setXYZW(i, s.seed, 0, 0, 0); }
      const room = Math.min(sp * s.t, s.spin ? 1 : 99), base = q.l * 0.45, fade = s.spin ? 1 - s.t / s.d : 1; T.copy(P).addScaledVector(D, -base);
      if (s.hot) B.hold(X.copy(T).addScaledVector(D, -Math.min(room, q.glow * big)), T, q.hot, q.r * 0.62 * big, 0.95 * fade, 0.3); else if (!s.spin) B.hold(X.copy(T).addScaledVector(D, -Math.min(room, q.wisp)), T, 0xb8b4aa, q.r * 0.4, 0.13, 0.05);
    }
    for (const m of Object.values(this.mesh)) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; const o = m.geometry.attributes.iObj as THREE.InstancedBufferAttribute; if (o) o.needsUpdate = true; } }
  }
}
