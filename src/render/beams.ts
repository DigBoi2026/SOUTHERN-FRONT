// Railgun shots and laser pulses: straight lines of light that are there at once and fade. One instanced draw in the particle pass, hidden behind whatever is nearer.
import * as THREE from 'three';
import type { Particles } from './particles';
const MAX = 1500;
interface Beam { a: number[]; b: number[]; w: number; c: THREE.Color; t: number; d: number; k: number; /** metres long, for a round that travels */ s?: number; /** how white the middle burns, 0 to 1; low keeps the colour */ q: number }
const VS = `attribute vec4 aA,aB,aC; uniform vec2 uRes; varying vec2 vQ; varying vec4 vC; varying float vZ,vL,vW;
  void main(){ vW=aB.w; vec3 p=mix(aA.xyz,aB.xyz,position.x*0.5+0.5), ax=normalize(aB.xyz-aA.xyz+vec3(1e-5)); vec4 mv=viewMatrix*vec4(p,1.0); float px=2.0*max(0.5,-mv.z)/(projectionMatrix[1][1]*uRes.y); float w=aA.w*3.0, m=max(w,px*2.2); vec3 s=normalize(cross(ax,cameraPosition-p)+vec3(1e-6)); p+=s*position.y*m; mv=viewMatrix*vec4(p,1.0); vZ=-mv.z; vQ=position.xy; vC=aC; vC.a*=mix(0.45,1.0,w/m); vL=length(aB.xyz-aA.xyz); gl_Position=projectionMatrix*mv; }`;
const FS = `uniform sampler2D uDepth; uniform vec2 uRes; uniform float uNear,uFar; varying vec2 vQ; varying vec4 vC; varying float vZ,vL,vW;
  void main(){ float d=texture2D(uDepth,gl_FragCoord.xy/uRes).x, z=(2.0*uNear*uFar)/(uFar+uNear-(d*2.0-1.0)*(uFar-uNear)); float k=clamp((z-vZ)*2.0+1.0,0.0,1.0); float r=abs(vQ.y), core=exp(-r*r*38.0), glow=exp(-r*r*5.0)*(1.0-r); float e=min(1.0,(1.0-abs(vQ.x))*vL*0.5); float a=vC.a*k*e; if(a<0.004) discard; gl_FragColor=vec4((mix(vC.rgb,vec3(1.0),vW)*core*mix(2.6,7.0,min(1.0,vW/0.75))+vC.rgb*glow*2.4)*a,0.0); }`;
export class Beams {
  private L: Beam[] = []; private at: THREE.InstancedBufferAttribute[]; private geo = new THREE.InstancedBufferGeometry();
  constructor(parts: Particles) {
    const g = this.geo; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = ['aA', 'aB', 'aC'].map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }); g.instanceCount = 0; const u = parts.mat.uniforms;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uDepth: u.uDepth, uRes: u.uRes, uNear: u.uNear, uFar: u.uFar }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }));
    m.frustumCulled = false; m.renderOrder = 5; parts.scene.add(m);
  }
  /** w: half width in metres, d: seconds until it is gone */
  add(a: THREE.Vector3, b: THREE.Vector3, col: number, w: number, d: number, k = 1, q = 0.75) { if (this.L.length >= MAX) this.L.shift(); this.L.push({ a: [a.x, a.y, a.z], b: [b.x, b.y, b.z], w, c: new THREE.Color(col), t: 0, d, k, q }); }
  /** a tracer: a short streak that flies from a to b. Returns the seconds it takes */
  fly(a: THREE.Vector3, b: THREE.Vector3, col: number, w: number, speed: number, long: number, k = 1, q = 0.75): number { const d = Math.max(0.03, a.distanceTo(b) / speed); this.add(a, b, col, w, d, k, q); this.L[this.L.length - 1].s = long; return d; }
  /** a beam that is there for this frame only: call it every frame for one that holds */
  hold(a: THREE.Vector3, b: THREE.Vector3, col: number, w: number, k = 1, q = 0.75) { this.add(a, b, col, w, 1e-5, k, q); }
  clear() { this.L = []; }
  update(dt: number) {
    const [A, B, C] = this.at.map(a => a.array as Float32Array); let n = 0; this.L = this.L.filter(q => q.t < q.d);
    for (const q of this.L) { let f = 1 - q.t / q.d, h = 1, l = 0; const i = n++ * 4; if (q.s) { const T = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1], q.b[2] - q.a[2]) || 1; h = Math.min(1, (q.t + 0.012) / q.d); l = Math.max(0, h - q.s / T); f = 1; }
      for (let j = 0; j < 3; j++) { const e = q.b[j] - q.a[j]; A[i + j] = q.a[j] + e * l; B[i + j] = q.a[j] + e * h; } A[i + 3] = q.w * (0.45 + 0.55 * f); B[i + 3] = q.q; C[i] = q.c.r; C[i + 1] = q.c.g; C[i + 2] = q.c.b; C[i + 3] = q.k * f * f; q.t += Math.max(dt, 1e-4); }
    this.geo.instanceCount = n; if (n) for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
}
