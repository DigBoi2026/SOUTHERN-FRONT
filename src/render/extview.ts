// What plug-in features may use when drawing. Built so it also runs without a graphics card, for the checker.
import * as THREE from 'three';
import { SIZE, clamp, lerp, wrap } from '../sim/core';
import type { Unit, World } from '../sim/world';
import type { Geo } from './kit';
import type { Mark } from './view';
export interface UnitVisual { group?: THREE.Group; parts: Record<string, THREE.Object3D>; /** each soldier. Set pose every frame to choose how they hold themselves; the game clears it when they move */ men: { x: number; y: number; z: number; rot: number; pose?: Pose }[]; shown: number; /** settable, 0..1 extra dirt over the paint of a vehicle */ grime: number; }
export type Pose = '' | 'aim' | 'kneel' | 'prone' | 'lean' | 'sit';
export interface Host {
  fx(id: string, x: number, y: number, z: number, s?: number, dir?: [number, number, number], k?: number): void; light(x: number, y: number, z: number, r: number, c: [number, number, number], d: number): void;
  model(key: string): THREE.Group & { byName: Record<string, THREE.Object3D>; ob: THREE.Vector4 }; mat: THREE.Material; bmat: THREE.Material; cam: THREE.PerspectiveCamera; visual(id: number): UnitVisual | undefined; canSee(u: Unit): boolean;
  /** bend the drawn ground for this frame, see Land.heave */ heave(x: number, z: number, r: number, h: number): void; smash(x: number, z: number, r: number): void; splat(x: number, z: number, r: number, scorch: number, churn: number): void; marks: Mark[]; marksOk: boolean; time: number; quality: 'low' | 'medium' | 'high' | 'ultra'; al: number; team: 0 | 1 | -1; shake: number;
}
/** Many copies of one shape in a single draw call. */
export class Batch {
  mesh: THREE.InstancedMesh; private o: THREE.InstancedBufferAttribute; private static M = new THREE.Matrix4(); private static Q = new THREE.Quaternion(); private static E = new THREE.Euler(); private static P = new THREE.Vector3(); private static S = new THREE.Vector3();
  constructor(geo: Geo, public max: number, mat: THREE.Material, dynamic: boolean) { const g = geo.toBuffer(); this.o = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('iObj', this.o); this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.count = 0; this.mesh.userData.own = true; this.mesh.frustumCulled = false; if (dynamic) this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
  /** Place copy i. Rotations in radians (yaw ry, pitch rx, roll rz). team 0 Australian paint, 1 Pact paint, 2 civilian. damage 0..1 blackens. */
  set(i: number, x: number, y: number, z: number, ry = 0, s = 1, rx = 0, rz = 0, team = 2, damage = 0, seed = (i * 0.377) % 1) { if (i >= this.max) return; Batch.M.compose(Batch.P.set(x, y, z), Batch.Q.setFromEuler(Batch.E.set(rx, ry, rz, 'YXZ')), Batch.S.set(s, s, s)); this.mesh.setMatrixAt(i, Batch.M); this.o.setXYZW(i, seed, team, damage, 0); if (i >= this.mesh.count) this.mesh.count = i + 1; }
  /** Number of copies to draw, then upload. Call after a round of set(). */
  commit(n = this.mesh.count) { this.mesh.count = Math.min(n, this.max); this.mesh.instanceMatrix.needsUpdate = true; this.o.needsUpdate = true; }
}
export class ViewApi {
  /** ground under the mouse (null when there is none), what the next click does (null for ordinary orders), and the selected unit ids */ cursor: [number, number] | null = null; mode: string | null = null; sel: ReadonlySet<number> = new Set();
  THREE = THREE; /** put your objects here; it is emptied when a new battle loads */ root = new THREE.Group(); /** anything you want to remember; fresh every battle */ mem: Record<string, any> = {}; private acc: Record<string, number> = {};
  constructor(public host: Host, public w: World) {}
  /** seconds since the battle loaded, runs with game speed */ get time() { return this.host.time; }
  get cam() { return this.host.cam; } get quality() { return this.host.quality; } /** side the player sees from, -1 spectator */ get team() { return this.host.team; }
  ground(x: number, z: number) { return this.w.ground(clamp(x, 0, SIZE), clamp(z, 0, SIZE)); }
  /** Particle effect by id, from fxtypes.ts or from your own `fx` export. dir is a unit vector for 'fwd' emitters; s scales size, k scales count. */
  fx(id: string, x: number, y: number, z: number, s = 1, dir?: [number, number, number], k = 1) { this.host.fx(id, x, y, z, s, dir, k); }
  /** Short-lived light: r metres, colour as linear HDR, d seconds. At most a few at once. */
  light(x: number, y: number, z: number, r: number, c: [number, number, number], d: number) { this.host.light(x, y, z, r, c, d); }
  /** A single object from a Geo, using the vehicle material. team 0/1 paint, 2 civilian. Change damage later through .userData.ob.z (0..1). */
  mesh(geo: Geo, team: 0 | 1 | 2 = 2, seed = Math.random()): THREE.Mesh { const m = new THREE.Mesh(geo.toBuffer(), this.host.mat), ob = new THREE.Vector4(seed, team, 0, 0), mat = this.host.mat as THREE.ShaderMaterial; m.userData.ob = ob; m.userData.own = true; m.onBeforeRender = () => { mat.uniforms.uObj.value = ob; mat.uniformsNeedUpdate = true; }; return m; }
  /** Many copies in one draw call. Add batch.mesh to root yourself. */
  batch(geo: Geo, max: number, dynamic = false) { return new Batch(geo, max, this.host.mat, dynamic); }
  /** A whole model by key ('gum0', 'crate', 'canopy', your own `models` export...). byName holds its parts. */
  model(key: string) { return this.host.model(key); }
  /** What is drawn for a unit: group and named parts for vehicles, soldiers' positions for squads. */
  visual(id: number) { return this.host.visual(id); }
  /** Smoothed position of a unit this frame. */
  pos(u: Unit): [number, number, number, number] { const a = this.host.al; return [lerp(u.px, u.x, a), lerp(u.py, u.y, a), lerp(u.pz, u.z, a), u.prot + wrap(u.rot - u.prot) * a]; }
  /** true when the player is allowed to see this unit. Never reveal anything about a unit that fails this. */
  see(u: Unit) { return this.host.canSee(u); }
  /** true when the player may see this ground right now */ seeGround(x: number, z: number) { return this.host.team < 0 || this.w.visibleCell(this.host.team as 0 | 1, x, z); }
  /** metres from the camera */ far(x: number, y: number, z: number) { const p = this.host.cam.position; return Math.hypot(p.x - x, p.y - y, p.z - z); }
  /** true once every `sec` seconds for this key. dt from frame(). */
  every(key: string, sec: number, dt: number) { const a = (this.acc[key] ?? Math.random() * sec) + dt; if (a >= sec) { this.acc[key] = 0; return true; } this.acc[key] = a; return false; }
  /** knock over and wreck street clutter, cars and fences around a point */ smash(x: number, z: number, r: number) { this.host.smash(x, z, r); }
  /** scorch and churn the ground, 0..1 each */ splat(x: number, z: number, r: number, scorch: number, churn: number) { this.host.splat(x, z, r, scorch, churn); }
  /** ring on the ground for this frame only */ ring(x: number, z: number, r: number, width: number, c: [number, number, number, number], dash = 0) { if (this.host.marksOk) this.host.marks.push({ a: [x, z, Math.max(0, r - width), r], l: [0, dash, 0, 0], c }); }
  /** line on the ground for this frame only */ line(ax: number, az: number, bx: number, bz: number, half: number, c: [number, number, number, number], dash = 0) { if (this.host.marksOk) this.host.marks.push({ a: [ax, az, bx, bz], l: [half, dash, 0, 1], c }); }
  /** camera shake 0..1 */ shake(k: number) { this.host.shake = Math.max(this.host.shake, k); }
}
