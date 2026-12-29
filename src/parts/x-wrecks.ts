// Burnt-out vehicles and aircraft stay where they fell for the whole battle, turret off or askew on some, tyres burnt away.
// Drawing only: which wrecks give cover and which can be shoved is decided in x-wreckcover, and this only follows it.
// The nearest ones are drawn in detail from shared shapes. Every other one lives in a single buffer of plain burnt panels: one draw call for the lot.
import * as THREE from 'three';
import { SIZE, clamp, dist } from '../sim/core'; import { BIG, REACH } from '../sim/pit';
import type { Ext } from '../sim/ext';
import type { World } from '../sim/world';
import type { ViewApi } from '../render/extview';
import { MAT } from '../render/kit'; import { husk } from '../render/running'; import { fallen, LIES } from '../render/stride'; import { WALKER } from '../sim/sides';

interface Hulk { id: number; key: string; x: number; y: number; z: number; rot: number; air: boolean; team: 0 | 1; t: number; /** 0..1, how it burnt out */ look: number }
interface St { list: Hulk[]; /** wrecks ever made, and changes to the list */ n: number; rev: number; gone: number }
const KEEP = 600, SETTLE = 2.5, FAR = 200;
/** drawn in detail, drawn at all */
const NEAR = { low: 4, medium: 7, high: 10, ultra: 16 }, CAP = { low: 110, medium: 180, high: 260, ultra: 420 };

type Shape = { p: Float32Array; n: Float32Array; u: Float32Array; c: Float32Array; m: Float32Array; tris: number; /** how far the hull settles once the tyres are gone */ drop?: number };
interface Baked { drop: number; hull: THREE.BufferGeometry; turret: THREE.BufferGeometry | null; /** plain panels for the far buffer, hull then turret */ far: [Shape, Shape | null]; seat: THREE.Matrix4 }
interface Slot { hull: THREE.Mesh; turret: THREE.Mesh; ob: THREE.Vector4; of: Shown | null }
interface Shown { k: Hulk; at: number; slot: Slot | null; hull: THREE.Matrix4; turret: THREE.Matrix4; g: THREE.Object3D | null; tg: THREE.Object3D | null; d: number }

/** Where the crew of each kind of position stands. They are never drawn on a wreck. */
const CREW: Record<string, [number, number][]> = { mg: [[0, -1.48], [1.42, -0.35]], at: [[0.62, -1.42], [-1.42, -0.2]], aa: [[1.38, 0.35], [0.45, -1.62]] };
/** Everything of the model under `root` except `skip`, in the space of `inv`, biggest panels first when there are too many. Tyres and glass are gone. */
function* gather(root: THREE.Object3D, skip: THREE.Object3D | null, inv: THREE.Matrix4, tyres: boolean, crew?: [number, number][]): Generator<void, Shape> {
  const L: [THREE.BufferGeometry, THREE.Matrix4][] = []; const walk = (o: THREE.Object3D) => { if (o === skip) return; const m = o as THREE.Mesh; if (m.isMesh) L.push([m.geometry, new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)]); o.children.forEach(walk); }; walk(root);
  const P: number[] = [], Q: number[] = [], U: number[] = [], C: number[] = [], M: number[] = [], v = new THREE.Vector3(); let floor = 1e9, rest = 1e9;
  for (const [g, x] of L) { const a = g.attributes, nm = new THREE.Matrix3().getNormalMatrix(x), n = a.position.count; for (let i = 0; i + 2 < n; i += 3) { if (i % 900 === 897) yield; const mt = a.mat ? a.mat.getX(i) : 0; v.fromBufferAttribute(a.position, i).applyMatrix4(x); if (crew && v.y > 0.1 && v.y < 2.1 && crew.some(q => Math.hypot(v.x - q[0], v.z - q[1]) < 0.62)) continue; floor = Math.min(floor, v.y); if ((mt === MAT.RUBBER && !tyres) || mt === MAT.GLASS || mt === MAT.LIGHT) continue; for (let k = i; k < i + 3; k++) { v.fromBufferAttribute(a.position, k).applyMatrix4(x); if (v.y < rest) rest = v.y; P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, k).applyMatrix3(nm).normalize(); Q.push(v.x, v.y, v.z); U.push(a.uv ? a.uv.getX(k) : 0, a.uv ? a.uv.getY(k) : 0); C.push(a.color ? a.color.getX(k) : 0.1, a.color ? a.color.getY(k) : 0.1, a.color ? a.color.getZ(k) : 0.1); M.push(mt); } } }
  return { p: new Float32Array(P), n: new Float32Array(Q), u: new Float32Array(U), c: new Float32Array(C), m: new Float32Array(M), tris: M.length / 3, drop: rest < 1e8 ? clamp(rest - floor, 0, 0.4) : 0 };
}
function biggest(s: Shape, max: number, spread = 0): Shape {
  if (s.tris <= max) return s; const A = new Float32Array(s.tris), id = Array.from({ length: s.tris }, (_, i) => i), p = s.p;
  for (let i = 0; i < s.tris; i++) { const o = i * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2]; A[i] = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) * (1 + spread * (s.n[o + 1] > 0.5 ? 1 : 0)); }
  id.sort((a, b) => A[b] - A[a]); const pick = id.slice(0, max), take = (f: Float32Array, w: number) => { const r = new Float32Array(max * 3 * w); pick.forEach((i, j) => r.set(f.subarray(i * 3 * w, (i + 1) * 3 * w), j * 3 * w)); return r; };
  return { p: take(s.p, 3), n: take(s.n, 3), u: take(s.u, 2), c: take(s.c, 3), m: take(s.m, 1), tris: max };
}
const geom = (s: Shape) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(s.u, 2)); g.setAttribute('color', new THREE.BufferAttribute(s.c, 3)); g.setAttribute('mat', new THREE.BufferAttribute(s.m, 1)); g.computeBoundingSphere(); return g; };
/** Prepares the shared shapes of one kind of wreck in short pieces, so no frame feels it. */
export function* bake(v: ViewApi, k: Hulk): Generator<void, Baked> {
  const g = v.model(k.key), t = g.byName.turret ?? null, share = t ? 0.62 : 1; husk(g.byName); if (k.key.startsWith(WALKER)) fallen(g.byName); yield; const tracked = !k.air && Object.values(g.byName).some(o => { const a = (o as THREE.Mesh).geometry?.attributes.mat; if (!a) return false; for (let i = 0; i < a.count; i += 3) if (a.getX(i) === MAT.TRACK) return true; return false; }); yield;
  g.updateMatrixWorld(true); const seat = t ? t.matrixWorld.clone() : new THREE.Matrix4(), full = yield* gather(g, t, new THREE.Matrix4(), tracked, k.key.startsWith('fort_') ? CREW[k.key.slice(5).replace('_e', '')] : undefined), top = t ? yield* gather(t, null, seat.clone().invert(), tracked) : null; yield;
  const hull = biggest(full, Math.round((k.air ? 5200 : 6400) * share)); yield; const tur = top?.tris ? biggest(top, 2600) : null; yield; const hg = geom(hull), tg = tur ? geom(tur) : null; yield;
  return { drop: full.drop ?? 0, hull: hg, turret: tg, seat, far: [biggest(hull, Math.round(FAR * share), 0.6), tur ? biggest(tur, FAR - Math.round(FAR * 0.62), 0.6) : null] };
}

interface Mem { jobs: Map<string, Generator<void, Baked>>; baked: Map<string, Baked>; shown: Shown[]; have: Map<number, Shown>; live: Map<number, { g: THREE.Object3D; t: THREE.Object3D | null }>; slots: Slot[]; far: THREE.Mesh; rev: number; ft: number; sheet: (Shown | null)[]; room: number; /** battle time when this view opened */ old: number }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
function build(v: ViewApi): Mem {
  const cap = CAP[v.quality], nv = cap * FAR * 3, g = new THREE.BufferGeometry(), at = (n: number) => { const a = new THREE.BufferAttribute(new Float32Array(nv * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  g.setAttribute('position', at(3)); g.setAttribute('normal', at(3)); g.setAttribute('uv', at(2)); g.setAttribute('color', at(3)); g.setAttribute('mat', at(1)); g.setDrawRange(0, 0); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(SIZE / 2, 0, SIZE / 2), SIZE);
  const mat = v.host.mat as THREE.ShaderMaterial, wear = (m: THREE.Mesh, ob: THREE.Vector4) => { m.userData.own = true; m.onBeforeRender = () => { mat.uniforms.uObj.value = ob; mat.uniformsNeedUpdate = true; }; m.visible = false; m.matrixAutoUpdate = false; v.root.add(m); return m; };
  const none = new THREE.BufferGeometry(); none.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); const slots = Array.from({ length: NEAR[v.quality] }, () => { const ob = new THREE.Vector4(0.3, 2, 1, 0); return { hull: wear(new THREE.Mesh(none, mat), ob), turret: wear(new THREE.Mesh(none, mat), ob), ob, of: null }; });
  const far = wear(new THREE.Mesh(g, mat), new THREE.Vector4(0.41, 2, 1, 0)); far.frustumCulled = false;
  return { jobs: new Map(), baked: new Map(), shown: [], have: new Map(), live: new Map(), slots, far, rev: -1, ft: -9, sheet: Array(cap).fill(null), room: cap, old: 0 };
}
/** Where a wreck lies when the renderer never showed it: flat on the ground, turret as its number has it. */
function lay(v: ViewApi, s: Shown, b: Baked) {
  const k = s.k, y = k.air ? v.ground(k.x, k.z) + 0.6 : v.ground(k.x, k.z), n = B.set(v.ground(k.x - 2, k.z) - v.ground(k.x + 2, k.z), 4, v.ground(k.x, k.z - 2) - v.ground(k.x, k.z + 2)).normalize();
  if (k.air) Q.setFromEuler(E.set(0.35, k.rot, 0.5)); else Q.setFromUnitVectors(A.set(0, 1, 0), n).multiply(Q2.setFromAxisAngle(A, k.rot)); s.hull.compose(A.set(k.x, y, k.z), Q, ONE); M.copy(b.seat);
  if (k.key.startsWith(WALKER)) { const o = LIES.back; Q.multiply(Q2.setFromEuler(E.set(LIES.pitch, 0, LIES.roll * (k.look < 0.5 ? -1 : 1)))); A.set(k.x - Math.sin(k.rot) * o, 0, k.z - Math.cos(k.rot) * o); A.y = v.ground(A.x, A.z) + LIES.lift; s.hull.compose(A, Q, ONE); s.turret.multiplyMatrices(s.hull, M); return; }
  if (k.look < 0.4) { M.decompose(A, Q, B); M.compose(A.set(A.x + 1.2, A.y - 0.35, A.z), Q.setFromEuler(E.set(0.35, k.look * 15, 0.5)), ONE); } else if (k.look < 0.6) { M.decompose(A, Q, B); M.compose(A.set(A.x + 2.6 + k.look, 0.5, A.z - 1.5), Q.setFromEuler(E.set(0.2, k.look * 21, 2.7)), ONE); } else M.multiply(new THREE.Matrix4().makeRotationY(k.look * 9)); s.turret.multiplyMatrices(s.hull, M); settle(s, b);
}
function follow(m: Mem, s: Shown) { if (!s.g) return; s.g.updateMatrixWorld(true); s.hull.copy(s.g.matrixWorld); if (s.tg) s.turret.copy(s.tg.matrixWorld); settle(s, m.baked.get(s.k.key)!); }
/** Down on its rims. */
function settle(s: Shown, b: Baked) { if (s.k.air || !b.drop || s.hull.elements[5] < 0.4) return; const e = s.hull.elements, x = e[4] * b.drop, y = e[5] * b.drop, z = e[6] * b.drop; for (const q of [e, s.turret.elements]) { q[12] -= x; q[13] -= y; q[14] -= z; } }
/** Write (or with s null, blank) one place in the far buffer. */
function sheet(m: Mem, i: number, s: Shown | null) {
  const g = m.far.geometry, w = FAR * 3, at = i * w, P = g.attributes.position as THREE.BufferAttribute; if (!s) { (P.array as Float32Array).fill(0, at * 3, (at + w) * 3); P.addUpdateRange(at * 3, w * 3); P.needsUpdate = true; return; }
  const b = m.baked.get(s.k.key)!; let o = at; const names = ['position', 'normal', 'uv', 'color', 'mat'] as const, arr = names.map(n => (g.attributes[n] as THREE.BufferAttribute).array as Float32Array); arr[0].fill(0, at * 3, (at + w) * 3);
  b.far.forEach((h, part) => { if (!h) return; const e = (part ? s.turret : s.hull).elements, n = h.tris * 3; for (let q = 0; q < n; q++) { const x = h.p[q * 3], y = h.p[q * 3 + 1], z = h.p[q * 3 + 2], a = h.n[q * 3], c = h.n[q * 3 + 1], d = h.n[q * 3 + 2], t = (o + q) * 3; arr[0][t] = e[0] * x + e[4] * y + e[8] * z + e[12]; arr[0][t + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; arr[0][t + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; arr[1][t] = e[0] * a + e[4] * c + e[8] * d; arr[1][t + 1] = e[1] * a + e[5] * c + e[9] * d; arr[1][t + 2] = e[2] * a + e[6] * c + e[10] * d; } arr[2].set(h.u, o * 2); arr[3].set(h.c, o * 3); arr[4].set(h.m, o); o += n; });
  names.forEach(n => { const a = g.attributes[n] as THREE.BufferAttribute; a.addUpdateRange(at * a.itemSize, w * a.itemSize); a.needsUpdate = true; }); g.setDrawRange(0, Math.max(g.drawRange.count, at + w));
}
const wearSlot = (m: Mem, q: Slot, s: Shown | null) => {
  if (q.of && q.of !== s) { q.of.slot = null; const i = m.sheet.indexOf(q.of); if (i >= 0) sheet(m, i, q.of); } q.of = s; q.hull.visible = q.turret.visible = !!s; if (!s) return; const b = m.baked.get(s.k.key)!; if (s.slot !== q) { s.slot = q; const i = m.sheet.indexOf(s); if (i >= 0) sheet(m, i, null); }
  q.ob.set(s.k.look, s.k.team, 1, 0); q.hull.geometry = b.hull; q.turret.visible = !!b.turret; if (b.turret) q.turret.geometry = b.turret; pose(q, s);
};
const pose = (q: Slot, s: Shown) => { q.hull.matrix.copy(s.hull); q.turret.matrix.copy(s.turret); q.hull.matrixWorldNeedsUpdate = q.turret.matrixWorldNeedsUpdate = true; };
function drop(m: Mem, s: Shown) { if (s.slot) { const q = s.slot; q.of = null; s.slot = null; q.hull.visible = q.turret.visible = false; } const i = m.sheet.indexOf(s); if (i >= 0) { m.sheet[i] = null; sheet(m, i, null); } m.have.delete(s.k.id); m.shown.splice(m.shown.indexOf(s), 1); }

function frame(v: ViewApi, w: World, s: St) {
  const m = v.mem.m as Mem, c = v.cam.position;
  // take over from the renderer once the fireball has cleared: one new shape or a few known ones a frame
  if (m.rev !== s.rev || m.live.size || m.shown.length < Math.min(s.list.length, m.room)) {
    let work = 2; const ids = new Set(s.list.map(k => k.id)); for (const q of [...m.shown]) if (!ids.has(q.k.id)) drop(m, q); m.rev = s.rev; const start = Math.max(0, s.list.length - m.room);
    for (let i = s.list.length - 1; i >= start && work > 0; i--) {
      const k = s.list[i]; if (m.have.has(k.id) || (w.time - k.t < SETTLE && w.time >= k.t)) continue; const L = m.live.get(k.id); if (L && (v.visual(k.id)?.group === L.g || L.g.userData.busy)) continue; /* still the renderer's */ if (!(L?.g.visible === true || v.seeGround(k.x, k.z) || (w.time - k.t > 0 && m.old > k.t && (v.team < 0 || w.explored[v.team as 0 | 1][clamp(k.z >> 2, 0, w.map.n - 1) * w.map.n + clamp(k.x >> 2, 0, w.map.n - 1)])))) continue; // not found yet
      const b = m.baked.get(k.key); if (!b) { let J = m.jobs.get(k.key); if (!J) m.jobs.set(k.key, (J = bake(v, k))); const end = performance.now() + 0.8; for (;;) { const q = J.next(); if (q.done) { m.baked.set(k.key, q.value); m.jobs.delete(k.key); break; } if (performance.now() > end) break; } break; }
      if (m.shown.length >= m.room) { let worst: Shown | null = null, bs = -1; m.shown.forEach((q, j) => { const f = dist(q.k.x, q.k.z, c.x, c.z) / 600 + (1 - j / m.shown.length); if (f > bs) { bs = f; worst = q; } }); drop(m, worst!); }
      const q: Shown = { k, at: w.time, slot: null, hull: new THREE.Matrix4(), turret: new THREE.Matrix4(), g: L?.g ?? null, tg: L?.t ?? null, d: 0 }; if (q.g) { follow(m, q); q.g.removeFromParent(); m.live.delete(k.id); } else lay(v, q, b);
      m.shown.push(q); m.have.set(k.id, q); const j = m.sheet.indexOf(null); m.sheet[j] = q; sheet(m, j, q); work--;
    } m.far.visible = m.shown.length > 0;
  }
  // wrecks being shoved
  for (const q of m.shown) if (q.g?.userData.moved) { q.g.userData.moved = false; follow(m, q); if (q.slot) pose(q.slot, q); else if (v.every('mv' + q.k.id, 0.1, 0.05)) sheet(m, m.sheet.indexOf(q), q); else q.g.userData.moved = true; }
  if (Math.abs(v.time - m.ft) < 0.3) return; m.ft = v.time;
  for (const q of m.shown) q.d = dist(q.hull.elements[12], q.hull.elements[14], c.x, c.z) * (q.slot ? 0.85 : 1); const want = [...m.shown].sort((a, b) => a.d - b.d).slice(0, m.slots.length).filter(q => q.d < 320 && c.y < 420), on = new Set(want);
  for (const q of m.slots) if (q.of && !on.has(q.of)) wearSlot(m, q, null); let n = 4; for (const q of want) if (!q.slot && n-- > 0) { const f = m.slots.find(z => !z.of); if (f) wearSlot(m, f, q); }
}

export const ext: Ext<St> = {
  id: 'wrecks', name: 'Wrecks that stay', blurb: 'Burnt-out vehicles stay on the ground for the whole battle.',
  state: () => ({ list: [], n: 0, rev: 0, gone: 0 }),
  sim: {
    on(w, e, s) {
      if (e.t !== 'died' || e.how !== 'boom') return; const u = w.units.get(e.u); if (!u || u.def.cls === 'inf' || s.list.some(k => k.id === u.id)) return; const look = Math.sin(u.id * 12.9898) * 43758.5453; s.n++; s.rev++;
      s.list.push({ id: u.id, key: u.def.id + (u.team ? '_e' : ''), x: clamp(u.x, 0, SIZE), y: u.y, z: clamp(u.z, 0, SIZE), rot: u.rot, air: u.def.cls === 'air', team: u.team as 0 | 1, t: w.time, look: look - Math.floor(look) }); if (s.list.length > KEEP) { s.list.shift(); s.gone++; }
    },
  },
  view: {
    init(v, w) { const m = build(v); m.old = w.time; v.mem.m = m; },
    event(v, _w, e) { if (e.t === 'crater' && e.r >= BIG) { /* old wrecks go down with the ground they lay on */ const m = v.mem.m as Mem; for (const q of m.shown) { if (dist(q.k.x, q.k.z, e.x, e.z) > e.r * REACH || q.g?.userData.busy) continue; lay(v, q, m.baked.get(q.k.key)!); if (q.slot) pose(q.slot, q); else sheet(m, m.sheet.indexOf(q), q); } return; } if (e.t !== 'died' || e.how !== 'boom') return; const q = v.visual(e.u); if (q?.group && q.group.children.length) (v.mem.m as Mem).live.set(e.u, { g: q.group, t: q.parts.turret ?? null }); },
    frame(v, w, s) { frame(v, w, s); },
  },
  probe: (_w, s) => ({ wrecksMade: s.n, stillThere: s.list.length, drawnAtHigh: Math.min(s.list.length, CAP.high), dropped: s.gone }),
};
export type { Hulk };
