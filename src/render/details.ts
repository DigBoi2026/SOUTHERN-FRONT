// Fine detail on vehicles: the small things a crew adds and a workshop bolts on. Parts named src/parts/e-*.ts export `details`, a list per model.
// Still ones are melted into the part they sit on, so they cost no draw calls. Moving ones go into one extra mesh per part and are animated in the
// vertex shader: whip aerials, cloth, hanging chain, fans, scanning optics, status lamps, rattling flaps. Drawing only.
import * as THREE from 'three';
import { Geo, MAT, type Model } from './kit';
import { vehicleMat } from './shaders';
import type { Sway } from './motion';

type V = [number, number, number];
/** How a moving detail moves. amp, speed and phase mean: see each line.
 *  whip   bends from its foot (at = foot). amp 1 = a two-metre aerial. Follows the hull's rocking.
 *  cloth  ripples away from the edge it hangs by (at = that edge). amp metres at one metre out, speed in ripples.
 *  swing  hangs and swings about an axis ('x' fore and aft, 'z' side to side) through at. amp radians.
 *  spin   turns about an axis at speed rad/s while the vehicle is running.
 *  scan   turns to and fro about y, pausing at each end. amp radians, speed about 0.3.
 *  blink  a lamp: lit for amp (0..1) of each cycle, speed cycles a second. Keep it under 1 and small.
 *  shiver rattles with the engine. amp metres (0.004 is plenty).
 *  puff   a flap hinged at `at` that lifts about x as the engine works. amp radians. */
export type Move = 'whip' | 'cloth' | 'swing' | 'spin' | 'scan' | 'blink' | 'shiver' | 'puff';
const KIND: Record<Move, number> = { whip: 0, cloth: 1, swing: 2, spin: 3, scan: 4, blink: 5, shiver: 6, puff: 7 }, AXIS = { x: 0, y: 1, z: 2 };
export interface MoveOpt { amp?: number; speed?: number; phase?: number; axis?: 'x' | 'y' | 'z' }
/** One small thing. n: a plain name, no two alike on a model. on: the part it sits on. */
export interface Detail { n: string; on: string; put(k: Rig): void }
export type DetailFile = Record<string, Detail[]>;

/** What a detail draws with. All positions are in the space of the part it sits on. +Z forward, +Y up, -X the right-hand side. */
export class Rig {
  g = new Geo(); mg = new Geo(); mv: number[] = []; mw: number[] = []; missed = 0;
  constructor(private base: Geo, /** the part's box */ readonly lo: V, readonly hi: V) {}
  /** Where a line meets the part's own surface, coming from outside. Falls back to the edge of its box and counts a miss, so the checker can tell you. */
  private hit(ax: 0 | 1 | 2, from: 1 | -1, u: number, v: number): number {
    const a1 = ((ax + 1) % 3) as 0 | 1 | 2, a2 = ((ax + 2) % 3) as 0 | 1 | 2, p = this.base.pos; let best = -Infinity;
    for (let i = 0; i < p.length; i += 9) { const x0 = p[i + a1], y0 = p[i + a2], x1 = p[i + 3 + a1], y1 = p[i + 3 + a2], x2 = p[i + 6 + a1], y2 = p[i + 6 + a2], d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2); if (Math.abs(d) < 1e-5) continue; const s = ((y1 - y2) * (u - x2) + (x2 - x1) * (v - y2)) / d, t = ((y2 - y0) * (u - x2) + (x0 - x2) * (v - y2)) / d; if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) continue; best = Math.max(best, (s * p[i + ax] + t * p[i + 3 + ax] + (1 - s - t) * p[i + 6 + ax]) * from); }
    if (best === -Infinity) { this.missed++; return from > 0 ? this.hi[ax] : this.lo[ax]; } return best * from;
  }
  /** Height of the highest surface over x, z. */ top(x: number, z: number) { return this.hit(1, 1, z, x); }
  /** Height of the lowest surface under x, z. */ under(x: number, z: number) { return this.hit(1, -1, z, x); }
  /** x of the outermost surface on one side (1 = left, +X; -1 = right) at height y and z. */ side(s: 1 | -1, y: number, z: number) { return this.hit(0, s, y, z); }
  /** z of the foremost surface at x, y. */ front(x: number, y: number) { return this.hit(2, 1, x, y); }
  /** z of the rearmost surface at x, y. */ back(x: number, y: number) { return this.hit(2, -1, x, y); }
  /** Whatever fn draws on the Geo it is given will move. */
  move(kind: Move, at: V, o: MoveOpt, fn: (g: Geo) => void) { const n = this.mg.mats.length; fn(this.mg); for (let i = n; i < this.mg.mats.length; i++) { this.mv.push(...at, KIND[kind]); this.mw.push(o.amp ?? 1, o.speed ?? 1, o.phase ?? 0, AXIS[o.axis ?? 'y']); } }
}

/** Adds a model's details. Call last, when nothing else will cut the model up. Returns what was added, for the checker. */
export function addDetails(m: Model, list: Detail[] | undefined): { n: string; on: string; tris: number; missed: number; err?: string }[] {
  const out: { n: string; on: string; tris: number; missed: number; err?: string }[] = []; if (!list?.length) return out; const rigs = new Map<string, Rig>();
  for (const d of list) {
    const p = m.parts.find(q => q.name === d.on); if (!p) { out.push({ n: d.n, on: d.on, tris: 0, missed: 0, err: 'no such part' }); continue; }
    let r = rigs.get(d.on); if (!r) { const lo: V = [9e9, 9e9, 9e9], hi: V = [-9e9, -9e9, -9e9]; p.geo.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); }); rigs.set(d.on, (r = new Rig(p.geo, lo, hi))); }
    const a = r.g.tris + r.mg.tris, miss = r.missed; let err: string | undefined; try { d.put(r); } catch (e) { err = String(e); } out.push({ n: d.n, on: d.on, tris: r.g.tris + r.mg.tris - a, missed: r.missed - miss, err });
  }
  for (const [on, r] of rigs) { const p = m.parts.find(q => q.name === on)!; if (r.g.tris) { const g = new Geo(); g.add(p.geo).add(r.g); p.geo = g; } if (r.mg.tris) { const q = { name: 'mv_' + on, geo: r.mg, pivot: [0, 0, 0] as V, parent: on }; moves.set(r.mg, [r.mv, r.mw]); m.parts.push(q); } }
  return out;
}
const moves = new WeakMap<Geo, [number[], number[]]>();
/** Copies how the points move onto the finished buffer. */
export function dressMoves(geo: Geo, b: THREE.BufferGeometry) { const q = moves.get(geo); if (!q) return; b.setAttribute('aMv', new THREE.Float32BufferAttribute(q[0], 4)); b.setAttribute('aMw', new THREE.Float32BufferAttribute(q[1], 4)); }

const HEAD = `attribute vec4 aMv,aMw; uniform vec4 uMv; uniform float uClk;
vec3 mv_rot(vec3 q,int ax,float a){ float c=cos(a),s=sin(a); if(ax==0) return vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c); if(ax==1) return vec3(q.x*c+q.z*s,q.y,q.z*c-q.x*s); return vec3(q.x*c-q.y*s,q.x*s+q.y*c,q.z); }
/* uMv: pitch and roll rate of the hull, how hard the engine works 0..1, speed 0..1. uClk: seconds this vehicle has been running. */
void mv_pose(inout vec3 p,inout vec3 n){ int k=int(aMv.w+0.5),ax=int(aMw.w+0.5); vec3 q=p-aMv.xyz; float ph=aMw.z*6.2832;
 if(k==0){ float h=max(q.y,0.0),b=h*h*aMw.x*0.16; q.z+=b*(uMv.x*1.5-uMv.w*0.55+0.10*sin(uTime*1.7+ph)+uMv.w*0.16*sin(uTime*13.0*aMw.y+ph)); q.x+=b*(uMv.y*1.5+0.08*sin(uTime*1.3+ph*2.0)+uMv.w*0.12*sin(uTime*11.0*aMw.y+ph)); }
 else if(k==1){ float d=length(q),w=aMw.x*min(d,1.2)*(0.35+0.65*max(uMv.w,min(1.0,length(uWind)*0.35))); float s=sin(d*7.0-uTime*3.2*aMw.y+ph)+0.4*sin(d*13.0-uTime*5.1*aMw.y+ph*3.0); q+=n*s*w; n=normalize(n+vec3(0.35)*cos(d*7.0-uTime*3.2*aMw.y+ph)*w*4.0); }
 else if(k==2){ float a=clamp((ax==0?-uMv.x:uMv.y)*1.6,-0.7,0.7)*aMw.x+aMw.x*(0.12+0.5*uMv.w)*sin(uTime*3.1*aMw.y+ph); q=mv_rot(q,ax,a); n=mv_rot(n,ax,a); }
 else if(k==3){ float a=uClk*aMw.y+ph; q=mv_rot(q,ax,a); n=mv_rot(n,ax,a); }
 else if(k==4){ float a=aMw.x*clamp(1.6*sin(uClk*aMw.y+ph),-1.0,1.0); q=mv_rot(q,1,a); n=mv_rot(n,1,a); }
 else if(k==5){ if(uMv.z<0.02||fract(uClk*aMw.y+aMw.z)>aMw.x) q=vec3(0.0); }
 else if(k==6){ q.y+=aMw.x*uMv.z*sin(uTime*47.0*aMw.y+ph); q.x+=aMw.x*0.5*uMv.z*sin(uTime*39.0*aMw.y+ph*2.0); }
 else { float a=-aMw.x*uMv.z*(0.75+0.25*sin(uTime*21.0+ph)); q=mv_rot(q,0,a); n=mv_rot(n,0,a); }
 p=aMv.xyz+q; }
void main(){`;
let mat: THREE.ShaderMaterial | undefined;
function moveMat(): THREE.ShaderMaterial {
  if (mat) return mat; const m = vehicleMat(); let s = m.vertexShader; const swap = (a: string, b: string) => { if (!s.includes(a)) console.error('details: the vehicle shader has changed, no "' + a + '"'); s = s.replace(a, b); };
  swap('void main(){', HEAD); swap('vec4 w=m*vec4(p,1.0);', 'vec3 rn=normal; mv_pose(p,rn); vObj.w=0.0; vec4 w=m*vec4(p,1.0);'); swap('mat3(m)*normal', 'mat3(m)*rn'); m.vertexShader = s; Object.assign(m.uniforms, { uMv: { value: new THREE.Vector4() }, uClk: { value: 0 } }); return (mat = m);
}
interface Live { v: THREE.Vector4; clk: number }
/** The mesh for a part called mv_*. It throws no shadow: these are thin, and the shadow maps are drawn three times. */
export function moveMesh(geo: THREE.BufferGeometry, ob: THREE.Vector4): THREE.Mesh {
  const m = moveMat(), o = new THREE.Mesh(geo, m), L: Live = { v: new THREE.Vector4(), clk: Math.random() * 60 }; o.userData.live = L; o.layers.set(1);
  o.onBeforeRender = () => { const u = m.uniforms; u.uObj.value = ob; u.uMv.value = L.v; u.uClk.value = L.clk; m.uniformsNeedUpdate = true; }; return o;
}
/** Every frame for each vehicle: how it is rocking and whether the engine is on. Beyond far metres the moving bits are left out. */
export function moveOn(parts: Record<string, THREE.Object3D>, s: Sway | null, on: boolean, speed: number, dist: number, dt: number, far = 170) {
  for (const k in parts) if (k.startsWith('mv_')) { const o = parts[k]; o.visible = dist < far; if (!o.visible) continue; const L = o.userData.live as Live, e = Math.min(1, dt * 3); L.v.x = s ? Math.max(-0.8, Math.min(0.8, s.vp)) : 0; L.v.y = s ? Math.max(-0.8, Math.min(0.8, s.vr)) : 0; L.v.z += ((on ? 0.45 + 0.55 * speed : 0) - L.v.z) * e; L.v.w += ((on ? speed : 0) - L.v.w) * e; if (on) L.clk += dt; }
}
void MAT;
