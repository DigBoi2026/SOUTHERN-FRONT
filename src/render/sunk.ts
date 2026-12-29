// What is left of a street when the ground under it has gone: low broken rubble that follows the new surface, and street clutter lying in the soil.
// Placing only. The hole itself is made in sim/pit.ts.
import * as THREE from 'three';
import { SIZE, clamp, noise2 } from '../sim/core';
import type { Building, World } from '../sim/world';

const A = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), E = new THREE.Euler();
const land = (w: World, x: number, z: number) => w.ground(clamp(x, 0, SIZE), clamp(z, 0, SIZE));
/** Which way the ground faces here. */
export const facing = (w: World, x: number, z: number, e: number, out: THREE.Vector3) => out.set(land(w, x - e, z) - land(w, x + e, z), 2 * e, land(w, x, z - e) - land(w, x, z + e)).normalize();

/** Cuts every triangle with a side longer than `max` metres into smaller ones, so a big sheet can follow a curved surface. */
function finer(g: THREE.BufferGeometry, max: number) {
  if (g.index) { const q = g.toNonIndexed(); g.setIndex(null); for (const k in q.attributes) g.setAttribute(k, q.attributes[k]); }
  const names = Object.keys(g.attributes), at = names.map(k => g.attributes[k] as THREE.BufferAttribute), size = at.map(t => t.itemSize), pi = names.indexOf('position'), n = at[0].count, out: number[][] = names.map(() => []);
  type V = number[][]; const mid = (a: V, b: V): V => a.map((t, i) => t.map((v, j) => (v + b[i][j]) / 2)), len = (a: V, b: V) => Math.hypot(a[pi][0] - b[pi][0], a[pi][2] - b[pi][2]);
  const cut = (a: V, b: V, c: V, d: number) => { const l = [len(a, b), len(b, c), len(c, a)], m = Math.max(...l); if (m <= max || d > 9) { for (const v of [a, b, c]) v.forEach((t, i) => out[i].push(...t)); return; } if (m === l[0]) { const q = mid(a, b); cut(a, q, c, d + 1); cut(q, b, c, d + 1); } else if (m === l[1]) { const q = mid(b, c); cut(a, b, q, d + 1); cut(a, q, c, d + 1); } else { const q = mid(c, a); cut(a, b, q, d + 1); cut(q, b, c, d + 1); } };
  const get = (i: number): V => at.map((t, k) => Array.from({ length: size[k] }, (_, j) => t.array[i * size[k] + j])); for (let i = 0; i < n; i += 3) cut(get(i), get(i + 1), get(i + 2), 0);
  names.forEach((k, i) => { const C = at[i].array.constructor as new (a: number[]) => THREE.TypedArray; g.setAttribute(k, new THREE.BufferAttribute(new C(out[i]), size[i], at[i].normalized)); });
}
/** Lays a rubble heap, made for flat ground, over the ground as it is now: lower, spread unevenly, with soil showing through. Changes the geometry in place; `y0` is where the mesh stands. */
export function drape(g: THREE.BufferGeometry, w: World, b: Building, y0: number) {
  finer(g, 2.6);
  const at = g.attributes.position as THREE.BufferAttribute, nor = g.attributes.normal as THREE.BufferAttribute, a = b.rot * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), q = b.seed % 97;
  for (let i = 0; i < at.count; i++) {
    let x = at.getX(i), z = at.getZ(i); const y = at.getY(i), u = Math.hypot(x / b.w, z / b.d) * 2, t = Math.atan2(x, z), k = 1 + u * 0.42 * (noise2(Math.sin(t) * 1.9 + q, Math.cos(t) * 1.9 + q) - 0.42); x *= k; z *= k;
    const X = b.x + x * c + z * s, Z = b.z - x * s + z * c, sink = 0.1 + 1.35 * noise2(X * 0.19 + q, Z * 0.19) * clamp(0.45 + u * 0.6, 0, 1);
    at.setXYZ(i, x, land(w, X, Z) - y0 + y * 0.62 - sink, z);
    facing(w, X, Z, 3, A); B.set(A.x * c - A.z * s, A.y, A.x * s + A.z * c); Q.setFromUnitVectors(UP, B); P.set(nor.getX(i), nor.getY(i), nor.getZ(i)).applyQuaternion(Q); nor.setXYZ(i, P.x, P.y, P.z);
  }
  at.needsUpdate = nor.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox();
}
/** How one piece of street clutter lies in a big hole. `box` is the whole model's size, `h` two numbers 0..1 of its own. False: it is under the soil. */
export function lie(w: World, q: { x: number; z: number; r: number; s: number }, box: THREE.Box3, h: [number, number], out: THREE.Matrix4): boolean {
  const tall = box.max.y - box.min.y, wide = box.max.x - box.min.x, deep = box.max.z - box.min.z, thin = Math.min(wide, deep) < tall * 0.6; if (h[0] < (tall > 3 ? 0.4 : 0.3)) return false;
  const x = q.x + (h[1] - 0.5) * 3, z = q.z + (h[0] - 0.65) * 4; facing(w, x, z, 2, A); Q.setFromUnitVectors(UP, A); const yaw = q.r + (h[1] - 0.5) * 2.4;
  R.setFromEuler(thin ? wide < deep ? E.set(0, yaw, (h[1] < 0.5 ? 1 : -1) * (1.45 + h[1] * 0.1), 'YXZ') : E.set((h[1] < 0.5 ? 1 : -1) * (1.45 + h[1] * 0.1), yaw, 0, 'YXZ') : E.set((h[1] - 0.5) * 0.3, yaw, (h[0] - 0.65) * 0.5, 'YXZ')); Q.multiply(R);
  // flat things lie on their thickness, the rest sit a little into the soil
  P.set(x, land(w, x, z) + (thin ? Math.min(wide, deep) * q.s * 0.3 - 0.05 : -tall * q.s * 0.14), z); out.compose(P, Q, S.set(q.s, q.s, q.s)); return true;
}
