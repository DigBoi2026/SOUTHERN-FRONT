// What a jump jet shows that a helicopter does not: flame out of four swivelling nozzles, and missiles that leave their tubes in a ripple.
// Drawn only. The rules fire one volley that lands as one hit; here it is four darts that fan out, close in and strike one after another.
import * as THREE from 'three';
import { clamp } from '../sim/core';
import { HEAD, LIGHT, shaderMat } from './shaders';

type V3 = [number, number, number];
interface Host { fx(id: string, x: number, y: number, z: number, s?: number, dir?: V3): void; light(x: number, y: number, z: number, r: number, c: V3, d: number): void; every(k: string, t: number, dt: number): boolean }
/** Where a volley is heading: the missile of the rules while it flies, and the last place it was seen after that. */
export interface Aim { x: number; y: number; z: number; live: () => { tx: number; ty: number; tz: number } | null }
interface Dart { id: number; a: THREE.Vector3; k1: THREE.Vector3; off: THREE.Vector3; aim: Aim; p: THREE.Vector3; q: THREE.Quaternion; t: number; T: number; first: boolean; team: number; show: (x: number, z: number) => boolean; seen: boolean }
/** Seconds between one dart and the next, and how many leave at a trigger. The sound uses the same. */
export const RIPPLE = { n: 4, gap: 0.13 };
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3(1, 1, 1);

export class Plumes {
  private mesh: THREE.InstancedMesh; private a: THREE.InstancedBufferAttribute; private n = 0;
  constructor(scene: THREE.Scene, private max = 96) {
    const S = 14, K = 9, p: number[] = [], ix: number[] = []; for (let k = 0; k <= K; k++) for (let i = 0; i <= S; i++) p.push(i / S, k / K, 0); for (let k = 0; k < K; k++) for (let i = 0; i < S; i++) { const o = k * (S + 1) + i; ix.push(o, o + 1, o + S + 1, o + 1, o + S + 2, o + S + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.a);
    // iA: length, radius at the mouth, heat 0..1, seed (below 0: the short hot core)
    const mat = shaderMat(`attribute vec4 iA; varying vec3 vWp,vN; varying vec2 vP; varying vec4 vA;
void main(){ float an=position.x*6.2831853,t=position.y,core=step(iA.w,0.0); float r=iA.y*mix(1.0+0.75*sqrt(t)*(1.0-0.55*t),0.72*(1.0-t*t)+0.02,core); r*=1.0+0.05*sin(uTime*47.0+t*21.0+iA.w*9.0)*t; vec3 p=vec3(cos(an)*r,-t*iA.x,sin(an)*r);
 vec4 w=modelMatrix*instanceMatrix*vec4(p,1.0); vWp=w.xyz; vN=normalize(mat3(instanceMatrix)*vec3(cos(an),0.0,sin(an))); vP=vec2(position.x,t); vA=iA; gl_Position=projectionMatrix*viewMatrix*w; }`.replace('attribute vec4 iA;', 'attribute vec4 iA; uniform float uTime;'),
      `${HEAD} varying vec3 vWp,vN; varying vec2 vP; varying vec4 vA; ${LIGHT}
void main(){ vec3 v=normalize(uCam-vWp); float nv=abs(dot(normalize(vN),v)),t=vP.y,heat=vA.z,core=step(vA.w,0.0); float edge=pow(nv,mix(1.7,0.8,core)); float fl=0.88+0.12*sin(uTime*61.0+t*17.0+vA.w*13.0);
 // rings of pressure standing in the jet, closer together and fainter as it slows
 float dia=pow(0.5+0.5*cos(6.2831853*(t*vA.x/(vA.y*3.1)-0.25)),3.0)*exp(-t*2.6)*heat;
 vec3 hot=vec3(0.82,0.86,1.0),mid=vec3(0.42,0.34,1.0),cool=vec3(1.0,0.36,0.12); vec3 c=mix(mix(mid,cool,smoothstep(0.05,0.75,t)),hot,core); float a=mix((1.0-t)*(1.0-t)*0.36,(1.0-smoothstep(0.35,1.0,t))*0.85,core)*edge*fl*(0.25+0.75*heat); a*=smoothstep(0.0,0.03,t)+0.4;
 c=c*mix(1.5,4.5,core)*(0.5+heat)+hot*dia*3.6*mix(0.35,1.0,core); gl_FragColor=vec4(c*(a+dia*edge*0.22)*g_fow(vWp)*(0.85+0.5*uNight),1.0); }`, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false; this.mesh.renderOrder = 8; this.mesh.layers.set(1); scene.add(this.mesh);
  }
  /** m: at the nozzle's mouth, blowing along its own -Y */
  put(m: THREE.Matrix4, len: number, r: number, heat: number, seed: number) { for (const core of [0, 1]) { if (this.n >= this.max) return; this.mesh.setMatrixAt(this.n, m); this.a.setXYZW(this.n++, len * (core ? 0.5 : 1), r, heat, core ? -seed - 0.01 : seed + 0.01); } }
  done() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.a.needsUpdate = true; } this.n = 0; }
}

export class Darts {
  private all: Dart[] = []; private id = 0;
  constructor(private h: Host) {}
  clear() { this.all = []; }
  /** at: the tube's mouth; fwd: the way it points; T: seconds until the volley lands. */
  launch(at: THREE.Vector3, fwd: THREE.Vector3, aim: Aim, T: number, i: number, team: number, show: (x: number, z: number) => boolean) {
    const L = Math.hypot(aim.x - at.x, aim.z - at.z), s = i % 2 ? -1 : 1, w = 5 + Math.random() * 6, side = B.set(fwd.z, 0, -fwd.x).normalize(); if (this.all.length > 160) this.all.shift();
    // out of the tube and straight on for a moment, then each swings wide on its own side and high or low
    const k1 = at.clone().addScaledVector(fwd, Math.min(26, L * 0.4)).addScaledVector(side, s * w); k1.y += i < 2 ? 5 + Math.random() * 3 : -2 + Math.random() * 3; const r = i ? 1.7 : 0.3;
    this.all.push({ id: this.id++, a: at.clone(), k1, off: new THREE.Vector3((Math.random() - 0.5) * r, (Math.random() - 0.5) * r * 0.6, (Math.random() - 0.5) * r), aim, p: at.clone(), q: new THREE.Quaternion().setFromUnitVectors(Z, fwd), t: 0, T: Math.max(0.25, T), first: i === 0, team, show, seen: show(at.x, at.z) });
  }
  step(dt: number, put: (m: THREE.Matrix4, team: number) => void) {
    const M = new THREE.Matrix4(); for (const d of this.all) {
      d.t += dt; const l = d.aim.live(); if (l) { d.aim.x = l.tx; d.aim.y = l.ty; d.aim.z = l.tz; } const u = clamp(d.t / d.T, 0, 1), k = u * (0.72 + 0.28 * u), e = C.set(d.aim.x, d.aim.y, d.aim.z).add(d.off);
      // a curve through the swing-out point, with a slight corkscrew that dies away before the end
      A.copy(d.a).multiplyScalar((1 - k) * (1 - k)).addScaledVector(d.k1, 2 * k * (1 - k)).addScaledVector(e, k * k); const c = Math.sin(u * Math.PI) * 0.45, ph = d.t * 13 + d.id * 1.7; A.x += Math.cos(ph) * c; A.y += Math.sin(ph) * c;
      B.copy(A).sub(d.p); const run = B.length(), x0 = d.p.x, y0 = d.p.y, z0 = d.p.z; if (run > 1e-2) d.q.setFromUnitVectors(Z, B.normalize()); d.p.copy(A); d.seen = d.show(A.x, A.z); if (!d.seen) continue; put(M.compose(A, d.q, ONE), d.team);
      // smoke laid along the whole step, so that a fast missile leaves a rope and not a row of dots
      const n = Math.min(12, Math.ceil(run / 0.8)); for (let j = 0; j < n; j++) { const f = (j + 0.5 + (Math.random() - 0.5) * 0.5) / n; this.h.fx('x_pod_trail', x0 + (A.x - x0) * f, y0 + (A.y - y0) * f, z0 + (A.z - z0) * f, 1, [-B.x, -B.y, -B.z]); } if (run > 0) this.h.fx('x_pod_motor', A.x - B.x * 0.8, A.y - B.y * 0.8, A.z - B.z * 0.8, 1, [-B.x, -B.y, -B.z]); if (d.id % 2 === 0 && this.h.every('jm' + d.id, 0.07, dt)) this.h.light(A.x, A.y, A.z, 11, [2.6, 1.8, 1.4], 0.09);
      if (u >= 1 && !d.first) { this.h.fx('explosion_small', e.x, e.y, e.z, 0.7); this.h.light(e.x, e.y + 1, e.z, 16, [5, 3, 1.4], 0.14); }
    }
    this.all = this.all.filter(d => d.t < d.T);
  }
}
