// How aircraft fly, fight and fall, drawn only: the rules move a point 24 m up, and this gives it weight.
// Noses drop to speed up and rear to stop, bodies hang under the rotor and lean into turns, guns follow what they shoot at, missiles
// leave the rail they hang on, skin comes off with the hits, and a dead one spins down and stays where it falls.
// Everything that repeats is instanced: one draw call each for blurred rotors, each kind of missile, torn skin and each kind of debris.
import * as THREE from 'three';
import { DT, clamp, lerp, smooth, wrap } from '../sim/core';
import type { Weapon } from '../sim/units';
import type { Unit, World } from '../sim/world';
import { FRAMES, PLAIN, blade, lump, missile, plate, wound, type Frame, type StoreKind } from './airframe';
import { Geo } from './kit';
import { HEAD, LIGHT, shaderMat } from './shaders';

type V3 = [number, number, number];
interface Host {
  scene: THREE.Scene; mat: THREE.Material; world(): World; time(): number; eye(): THREE.Vector3; sun: THREE.Camera;
  fx(id: string, x: number, y: number, z: number, s?: number, dir?: V3, k?: number): void; light(x: number, y: number, z: number, r: number, c: V3, d: number): void; every(k: string, t: number, dt: number): boolean; shake(x: number, z: number, k: number): void;
}
/** What the view keeps for one unit, as much of it as this file needs. */
interface Craft { u: Unit; key: string; grp?: THREE.Group; parts: Record<string, THREE.Object3D>; obj: THREE.Vector4; recoil: number; shown: number }
interface Fly {
  f: Frame; /** lean and its speed: nose down, roll, and yaw wobble */ p: number; r: number; w: number; vp: number; vr: number; vw: number;
  /** smoothed velocity, level */ vx: number; vz: number; /** forward and sideways push */ ax: number; /** rotor speed 0..1 */ rev: number; ph: number; /** fan tilt, left and right */ tl: number; tr: number; load: number;
  /** when each rail was emptied */ gone: number[]; last: { t: number; i: number }; next: number; hp: number; torn: number; clipped: number; seen: number; jit: number; glass: THREE.Mesh | null;
}
interface Fall { v: Craft; g: THREE.Group; f: Frame; key: string; t: number; T: number; x: number; y: number; z: number; dx: number; dz: number; h: number; yaw: number; side: number; p0: number; r0: number; down: number; seed: number; fans: boolean; x1: number; z1: number }
interface Bit { k: 0 | 1 | 2; x: number; y: number; z: number; vx: number; vy: number; vz: number; q: THREE.Quaternion; ax: THREE.Vector3; w: number; t: number; s: number; team: number; burn: boolean; rest: boolean }

const KINDS: StoreKind[] = ['hellfire', 'mistral', 'radar'], BITS = 90, REFILL = 26, E = new THREE.Euler(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), QX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2);
const col = new THREE.Color();

/** A pool of copies that takes whole matrices. */
class Pool {
  mesh: THREE.InstancedMesh; n = 0; private o: THREE.InstancedBufferAttribute;
  constructor(g: Geo, private max: number, mat: THREE.Material, scene: THREE.Scene) { const b = g.toBuffer(); this.o = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.o.setUsage(THREE.DynamicDrawUsage); b.setAttribute('iObj', this.o); this.mesh = new THREE.InstancedMesh(b, mat, max); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false; scene.add(this.mesh); }
  put(m: THREE.Matrix4, seed: number, team: number, hurt: number) { if (this.n >= this.max) return; this.mesh.setMatrixAt(this.n, m); this.o.setXYZW(this.n++, seed, team, hurt, 0); }
  done() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.o.needsUpdate = true; } this.n = 0; }
}
/** Rotors at speed: a see-through cone with the blades smeared round it, a paler band at the tips and a glint where the sun catches it. */
class Blur {
  mesh: THREE.InstancedMesh; n = 0; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private c: THREE.InstancedBufferAttribute;
  constructor(scene: THREE.Scene, private max: number) {
    const S = 48, K = [0, 0.35, 0.7, 1], p: number[] = [], ix: number[] = []; for (let i = 0; i <= S; i++) for (const k of K) p.push(i / S, k, 0); for (let i = 0; i < S; i++) for (let j = 0; j < 3; j++) { const o = i * 4 + j; ix.push(o, o + 4, o + 1, o + 1, o + 4, o + 5); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const at = (k: string) => { const q = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return q; }; this.a = at('iA'); this.b = at('iB'); this.c = at('iC');
    const mat = shaderMat(`attribute vec4 iA,iB,iC; varying vec3 vWp,vN,vTip; varying vec2 vP; varying vec4 vA; varying float vF;
void main(){ float an=position.x*6.2831853,r=mix(iB.y,1.0,position.y); vec3 p=vec3(cos(an)*r,iA.w*r*r,sin(an)*r)*iB.x; mat4 m=modelMatrix*instanceMatrix; vec4 w=m*vec4(p,1.0); vWp=w.xyz; vN=normalize(mat3(m)*vec3(-cos(an)*iA.w*2.0*r,1.0,-sin(an)*iA.w*2.0*r)); vP=vec2(position.x,r); vA=iA; vF=iB.z; vTip=iC.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      `${HEAD} varying vec3 vWp,vN,vTip; varying vec2 vP; varying vec4 vA; varying float vF; ${LIGHT}
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vWp); float r=vP.y,f=fract(vP.x*vA.x-vA.y),fill=vF*mix(1.8,1.0,r);
 float streak=smoothstep(0.0,0.05,f)*exp(-f*6.5)*0.68; float a=(fill*1.25+streak*mix(0.6,1.0,r))*smoothstep(0.02,0.3,r)*(1.0-0.5*smoothstep(0.97,1.0,r)); float tip=smoothstep(0.93,0.95,r)*(1.0-smoothstep(0.985,1.0,r));
 float nv=abs(dot(n,v)); a=1.0-pow(1.0-clamp(a,0.0,0.9),1.0/max(nv,0.34)); vec3 h=normalize(uSun+v); float sp=pow(abs(dot(n,h)),60.0);
 vec3 alb=mix(vec3(0.02,0.021,0.019),vTip,tip*0.42); vec3 c=alb*(mix(uGnd,uAmb,n.y*0.5+0.5)+uSunCol*abs(dot(n,uSun))*0.5)+uSunCol*sp*0.11; a=max(a,tip*0.1)*vA.z;
 gl_FragColor=vec4(c*mix(0.4,1.0,g_fow(vWp)),clamp(a,0.0,0.92)); }`, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false; this.mesh.renderOrder = 7; this.mesh.layers.set(1); scene.add(this.mesh);
  }
  put(m: THREE.Matrix4, blades: number, phase: number, alpha: number, cone: number, R: number, root: number, fill: number, tip: number) { const i = this.n; if (i >= this.max) return; this.n++; this.mesh.setMatrixAt(i, m); this.a.setXYZW(i, blades, phase, alpha, cone); this.b.setXYZW(i, R, root, fill, 0); col.setHex(tip); this.c.setXYZW(i, col.r, col.g, col.b, 0); }
  done() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true; } this.n = 0; }
}
/** Canopy glass you can see the crew through: thin in the middle, sky and sun at a slant, crazed once it has been hit. */
const paneMat = () => shaderMat(`varying vec3 vWp,vN,vLp; void main(){ vLp=position; vec4 w=modelMatrix*vec4(position,1.0); vWp=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
  `${HEAD} varying vec3 vWp,vN,vLp; uniform vec4 uObj; ${LIGHT}
float hx(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vWp),r=reflect(-v,n),h=normalize(uSun+v); float nv=max(dot(n,v),0.0),fr=0.05+0.95*pow(1.0-nv,4.0),sp=pow(max(dot(n,h),0.0),220.0);
 vec3 sky=mix(uGnd*0.5,uAmb*1.3,smoothstep(-0.15,0.6,r.y)); float a=0.1+0.7*fr; vec3 c=mix(vec3(0.012,0.02,0.02),sky*0.8,clamp(fr*1.3,0.0,1.0)); float dust=smoothstep(0.35,0.8,hx(floor(vLp.xz*24.0)))*0.05; c+=uSunCol*dust*0.25; a+=dust; c+=uSunCol*sp*1.6; a=max(a,min(sp*1.5,1.0));
 if(uObj.z>0.35){ vec2 q=vec2(vLp.z*3.0,vLp.y*4.0+vLp.x*2.0),i=floor(q),f=fract(q)-vec2(hx(i),hx(i+3.1)); float an=atan(f.y,f.x),ray=smoothstep(0.93,1.0,abs(sin(an*5.0+hx(i)*6.0)))*(1.0-smoothstep(0.1,0.55,length(f)))*step(1.05-uObj.z*0.6,hx(i+7.7)); c+=ray*uAmb*0.6; a=max(a,ray*0.8); }
 gl_FragColor=vec4(c*mix(0.4,1.0,g_fow(vWp)),clamp(a,0.0,0.96)); }`, { uObj: { value: new THREE.Vector4() } }, { transparent: true, depthWrite: false });

export class Flight {
  private all = new Map<number, Fly>(); private falls: Fall[] = []; private bits: Bit[] = []; private pane = paneMat(); private blur: Blur; private stores: Record<StoreKind, Pool>; private torn: Pool; private junk: [Pool, Pool, Pool]; private dt = 0;
  constructor(private h: Host) {
    h.sun.layers.enable(2);                                                                                  // blades that have blurred still throw a shadow
    this.blur = new Blur(h.scene, 128); this.stores = {} as Record<StoreKind, Pool>; for (const k of KINDS) this.stores[k] = new Pool(missile(new Geo(), k), 128, h.mat, h.scene);
    this.torn = new Pool(wound(), 96, h.mat, h.scene); this.junk = [new Pool(plate(), BITS, h.mat, h.scene), new Pool(blade(), BITS, h.mat, h.scene), new Pool(lump(), BITS, h.mat, h.scene)];
  }
  clear() { this.all.clear(); this.falls = []; this.bits = []; this.finish(); }
  private of(v: Craft): Fly {
    let s = this.all.get(v.u.id); if (s) return s; const f = FRAMES[v.key] ?? PLAIN, P = v.parts, u = v.u, vx = (u.x - u.px) / DT, vz = (u.z - u.pz) / DT, g = P.glass as THREE.Mesh | undefined;
    s = { f, p: 0, r: 0, w: 0, vp: 0, vr: 0, vw: 0, vx, vz, ax: 0, rev: 1 - u.lift * 0.6, ph: u.id * 1.7, tl: 0, tr: 0, load: 0, gone: f.rails.map(() => -99), last: { t: -9, i: 0 }, next: 0, hp: u.hp / u.def.hp, torn: 0, clipped: 0, seen: 0, jit: 0, glass: g ?? null }; this.all.set(u.id, s);
    if (v.grp) v.grp.scale.setScalar(f.scale); if (P.stores) P.stores.visible = false; if (P.gun) P.gun.rotation.order = 'YXZ'; const ob = v.obj, mat = this.pane;
    if (g) { g.material = mat; g.layers.set(1); g.renderOrder = 6; g.onBeforeRender = () => { mat.uniforms.uObj.value = ob; mat.uniformsNeedUpdate = true; }; } while (s.torn < f.wounds.length && s.hp < this.step(f, s.torn)) s.torn++; return s;
  }
  /** health at which panel i goes */ private step(f: Frame, i: number) { return 0.84 - (i / Math.max(1, f.wounds.length)) * 0.72; }

  /** Before the units are placed: wrecks still falling, and what fell off them. */
  begin(dt: number) { this.dt = dt; for (const q of this.falls) this.drop(q, dt); this.falls = this.falls.filter(q => q.t < 9); this.litter(dt); }
  finish() { this.blur.done(); for (const k of KINDS) this.stores[k].done(); this.torn.done(); for (const p of this.junk) p.done(); const w = this.h.world?.(); if (w && this.all.size > 24) for (const id of this.all.keys()) if (!w.units.has(id)) this.all.delete(id); }

  /** Place one aircraft. (x, y, z, rot) is where the rules have it between two steps. */
  pose(v: Craft, x: number, y: number, z: number, rot: number, dt: number) {
    const s = this.of(v), u = v.u, f = s.f, P = v.parts, g = v.grp!, T = this.h.time(), id = u.id, air = 1 - u.lift, on = u.state !== 'disabled', hp = clamp(u.hp / u.def.hp, 0, 1), far = this.h.eye().distanceTo(A.set(x, y, z)), sn = Math.sin(rot), cs = Math.cos(rot);
    // push, in the aircraft's own axes, from a velocity that lags behind the real one
    const vx = (u.x - u.px) / DT, vz = (u.z - u.pz) / DT, k = 1 - Math.exp(-dt * 2.6), ex = vx - s.vx, ez = vz - s.vz; s.vx += ex * k; s.vz += ez * k; const push = clamp((ex * sn + ez * cs) * 2.6, -13, 13), v0 = Math.hypot(vx, vz), fr = clamp(v0 / u.def.speed, 0, 1.1), turn = wrap(u.rot - u.prot) / DT; s.ax += (push - s.ax) * Math.min(1, dt * 7);
    const pact = !!P.fanL, slow = 1 - smooth(0.08, 0.5, fr), sick = 1 - smooth(0.12, 0.5, hp), n1 = Math.sin(T * 0.83 + id) * 0.6 + Math.sin(T * 1.37 + id * 2.3) * 0.4, n2 = Math.sin(T * 0.71 + id * 1.9) * 0.6 + Math.sin(T * 1.13 + id * 0.7) * 0.4;
    // a helicopter leans to go anywhere; a jet with fans tilts those and leans less
    const wp = (0.1 * fr + s.ax * (pact ? 0.021 : 0.029) * f.nimble + n1 * 0.022 * slow - (u.tgt[0] != null ? 0.02 : 0)) * air, wr = (-Math.atan(turn * Math.max(v0, 5) / 9.8) * 0.52 * Math.min(1.15, f.nimble) + n2 * 0.026 * slow) * air + sick * air * (0.05 * Math.sin(T * 2.1 + id) + 0.05 * (id % 2 ? 1 : -1)), ww = (n1 * 0.03 * slow + sick * 0.07 * Math.sin(T * 1.7 + id * 3)) * air;
    const N = Math.max(1, Math.ceil(dt / 0.02)), d = Math.min(dt, 0.2) / N, K = 20 * f.nimble, D = 5.4 * Math.sqrt(f.nimble); for (let i = 0; i < N; i++) { s.vp += ((clamp(wp, -0.42, 0.44) - s.p) * K - s.vp * D) * d; s.p += s.vp * d; s.vr += ((clamp(wr, -0.72, 0.72) - s.r) * K - s.vr * D) * d; s.r += s.vr * d; s.vw += ((ww - s.w) * 12 - s.vw * 4) * d; s.w += s.vw * d; }
    s.jit = Math.max(sick * 0.6, s.jit - dt * 1.4); const J = s.jit * air * 0.012, jx = Math.sin(T * 47 + id) * J, jr = Math.sin(T * 39 + id * 2) * J;
    Q.setFromEuler(E.set(clamp(s.p, -0.55, 0.55) + jx, rot + s.w, clamp(s.r, -0.85, 0.85) + jr, 'YXZ')); g.quaternion.copy(Q);
    // it leans about the middle of the body, not the wheels, and never quite hangs still
    const mid = f.mid * f.scale; B.set(0, mid, 0).applyQuaternion(Q); g.position.set(x - B.x + n2 * 0.42 * slow * air, y + mid - B.y + (Math.sin(T * 1.05 + id) * 0.2 + n1 * 0.12) * air, z - B.z + n1 * 0.38 * slow * air);
    s.load += ((on ? 0.35 + 0.65 * air + clamp(Math.abs(turn) * fr * 0.3 - s.ax * 0.02, -0.2, 0.5) : 0) - s.load) * Math.min(1, dt * 4); s.rev = clamp(s.rev + (on ? (0.45 + 0.55 * air - s.rev) * Math.min(1, dt * 0.9) : -dt * 0.2), 0, 1); s.ph += dt * s.rev;
    if (pact) this.fansTilt(s, P, turn, fr, air, slow, T, id, dt); if (P.gun) this.aim(s, v, g, dt); this.hits(s, v, hp, g, T);
    g.updateMatrixWorld(true); if (v.shown > 0.3 && far < 900) this.spin(s, v, far, hp, T); if (far < 330) this.hang(s, v, g, T); if (far < 420) this.scars(s, v, g); this.burn(s, v, g, hp, v0, dt, far);
  }
  /** Fans swing with the push asked of them: forward to go, back to stop, one against the other to turn. */
  private fansTilt(s: Fly, P: Craft['parts'], turn: number, fr: number, air: number, slow: number, T: number, id: number, dt: number) {
    const go = clamp(fr * 0.78 + s.ax * 0.055, -0.55, 1.35) * air, yaw = clamp(turn * 0.26, -0.42, 0.42) * air, n = Math.sin(T * 2.3 + id) * 0.035 * slow * air, step = (a: number, w: number) => a + clamp(w - a, -dt * 1.9, dt * 1.9); s.tl = step(s.tl, go - yaw - n); s.tr = step(s.tr, go + yaw + n);
    for (const [k, t] of [['fanL', s.tl], ['fanR', s.tr], ['fanBL', s.tl], ['fanBR', s.tr]] as const) if (P[k]) P[k].rotation.x = t; for (const [k, d] of [['rotBL', -1], ['rotBR', 1]] as const) if (P[k]) P[k].rotation.y += dt * 38 * s.rev * d;
  }
  /** The chin gun looks where its gunner looks, in the aircraft's own space, so it stays on target through the bank. */
  private aim(s: Fly, v: Craft, g: THREE.Group, dt: number) {
    const G = s.f.gun, o = v.parts.gun, u = v.u; if (!G) return; const w = this.h.world(), at = (i: number) => { const q = u.tgt[i]; return q == null ? undefined : w.units.get(q); }, t = u.state === 'active' ? at(G.slot) ?? at(0) : undefined; let yaw = Math.sin(this.h.time() * 0.37 + u.id) * 0.22 * Math.min(1, G.yaw), pit = 0.12;
    if (t && t.state !== 'dead') { A.set(t.x, t.y + 1.3, t.z).sub(B.copy(o.position).applyQuaternion(g.quaternion).multiplyScalar(s.f.scale).add(g.position)).applyQuaternion(Q2.copy(g.quaternion).invert()); yaw = Math.atan2(A.x, A.z); if (Math.abs(yaw) > G.yaw + 0.5) yaw = 0; pit = Math.atan2(-A.y, Math.hypot(A.x, A.z)); }
    const R = G.rate * dt; o.rotation.y += clamp(clamp(yaw, -G.yaw, G.yaw) - o.rotation.y, -R, R); o.rotation.x += clamp(clamp(pit, -G.up, G.down) - o.rotation.x, -R, R); const o0 = (o.userData.z ??= o.position.z) as number; o.position.z = o0 - v.recoil * v.recoil * 0.14 * Math.cos(o.rotation.y); if (v.recoil > 0.5) s.jit = Math.max(s.jit, 0.25);
  }
  private spin(s: Fly, v: Craft, far: number, hp: number, T: number) {
    const P = v.parts, a = smooth(0.34, 0.62, s.rev) * v.shown; for (const c of s.f.discs) {
      const o = P[c.part], b = P[c.blades]; if (!o) continue; const an = (s.ph * c.w * c.dir) % 6.2831853; if (c.axis === 'y') o.rotation.y = an; else o.rotation.x = an; if (b) b.layers.set(a > 0.5 ? 2 : 0); if (a < 0.02) continue;
      // the disc leads the body when the pilot asks for something, and staggers when a blade is short
      const par = o.parent!, main = c.axis === 'y' && c.R > 3, bad = main ? smooth(0.42, 0.1, hp) * 0.07 + s.clipped * 0.03 : 0, tx = main ? clamp(s.ax * 0.007 + s.vp * 0.05, -0.12, 0.12) + Math.sin(T * 13) * bad : 0, tz = main ? clamp(s.vr * 0.05, -0.1, 0.1) + Math.cos(T * 13) * bad : 0;
      M.compose(A.copy(o.position).add(B.set(0, c.lift, 0)), c.axis === 'y' ? Q.setFromEuler(E.set(tx, 0, tz, 'YXZ')) : QX, ONE).premultiply(par.matrixWorld);
      const f = c.axis === 'y' ? -an : an; this.blur.put(M, c.n, ((f / 6.2831853) * c.n) % 1 + 1, a * (far > 260 ? 0.85 : 1), c.cone * (0.25 + s.load * 0.9), c.R, c.root, c.fill, c.tip);
    }
    if (!s.f.discs.length) { if (P.rotor) P.rotor.rotation.y = (s.ph * 23) % 6.2831853; if (P.tailrotor) P.tailrotor.rotation.x = (s.ph * 47) % 6.2831853; for (const [k, d] of [['rotL', -1], ['rotR', 1]] as const) if (P[k]) P[k].rotation.y = (s.ph * 38 * d) % 6.2831853; }
  }
  private hang(s: Fly, v: Craft, g: THREE.Group, T: number) { s.f.rails.forEach((q, i) => { if (T - s.gone[i] < REFILL) return; M.makeTranslation(...q.at).premultiply(g.matrixWorld); this.stores[q.kind].put(M, 0.4, v.obj.y, v.obj.z * 0.6); }); }
  private wounded(w: Frame['wounds'][number]) { return w.up ? Q.setFromEuler(E.set(0, 0, Math.PI / 2)).multiply(Q2.setFromAxisAngle(A.set(1, 0, 0), w.yaw)) : Q.setFromAxisAngle(UP, w.yaw); }
  private scars(s: Fly, v: Craft, g: THREE.Group) { for (let i = 0; i < s.torn; i++) { const q = s.f.wounds[i]; M.compose(A.set(...q.at), this.wounded(q), B.setScalar(q.s)).premultiply(g.matrixWorld); this.torn.put(M, 0.5, 2, 0.5); } }
  /** Struck: it staggers, and if that was enough, a panel goes. */
  private hits(s: Fly, v: Craft, hp: number, g: THREE.Group, T: number) {
    const d = s.hp - hp; if (d > 0.004) { const k = clamp(d * 9, 0.12, 1.6), a = Math.sin(T * 91 + v.u.id), b = Math.cos(T * 57); s.vr += a * k * 1.1; s.vp -= (0.3 + b * 0.7) * k * 0.7; s.vw += b * k * 0.9; s.jit = Math.min(1.8, s.jit + k); if (d > 0.05) { g.updateMatrixWorld(); A.set(...s.f.engine).applyMatrix4(g.matrixWorld); this.h.fx('explosion_small', A.x, A.y, A.z, 0.55); this.throw(A, v, d > 0.15 ? 2 : 0, 0.45); } } if (Math.abs(d) > 0.004) s.hp = hp;
    while (s.torn < s.f.wounds.length && hp < this.step(s.f, s.torn)) { const q = s.f.wounds[s.torn++]; g.updateMatrixWorld(); A.set(...q.at).applyMatrix4(g.matrixWorld); this.h.fx('hit_metal', A.x, A.y, A.z, 1.6, [0, 1, 0]); this.h.fx('wreck_smoke', A.x, A.y, A.z, 0.6); this.throw(A, v, 0, q.s * 0.9); if (q.s > 0.95) this.throw(A, v, 2, 0.4); }
    while (s.torn > 0 && hp > this.step(s.f, s.torn - 1) + 0.05) s.torn--;                                     // patched up at base
    const c = s.f.discs[0]; if (c && c.R > 3) { if (!s.clipped && hp < 0.28) { s.clipped = 1; g.updateMatrixWorld(); A.set(c.R * 0.8, 0, 0).applyMatrix4(v.parts[c.part].matrixWorld); this.throw(A, v, 1, 0.5, 14); this.h.fx('hit_metal', A.x, A.y, A.z, 1.2, [0, 1, 0]); } else if (s.clipped && hp > 0.4) s.clipped = 0; }
  }
  /** A thin trail, then black smoke, then flame out of the engine; it all streams back along the way it has flown. */
  private burn(s: Fly, v: Craft, g: THREE.Group, hp: number, v0: number, dt: number, far: number) {
    const h = this.h, id = v.u.id, p = (q: V3) => A.set(...q).applyMatrix4(g.matrixWorld); if (hp > 0.7) { if (far < 130 && s.f.pipes.length && h.every('fh' + id, 0.4, dt)) { const q = p(s.f.pipes[(Math.random() * s.f.pipes.length) | 0]); h.fx('exhaust', q.x, q.y, q.z, 0.5); } return; }
    const quick = 1 + v0 / 18, e = s.f.engine; if (h.every('fs' + id, (hp > 0.48 ? 0.2 : hp > 0.25 ? 0.12 : 0.08) / quick, dt)) { const q = p(e); h.fx(hp > 0.48 ? 'x_haze' : 'wreck_smoke', q.x, q.y, q.z, hp > 0.48 ? 0.85 : hp > 0.25 ? 0.5 : 0.72); }
    if (hp < 0.48 && h.every('fk' + id, hp < 0.25 ? 0.5 : 1.3, dt)) { const q = p(s.f.wounds[(Math.random() * s.torn) | 0]?.at ?? e); h.fx('hit_metal', q.x, q.y, q.z, 0.8, [0, 0.6, 0]); }
    if (hp < 0.32) { if (h.every('ff' + id, 0.07 / Math.sqrt(quick), dt)) { const q = p([e[0], e[1] + 0.1, e[2] - Math.random() * 0.8]); h.fx('fire_ground', q.x, q.y, q.z, hp < 0.16 ? 0.62 : 0.4); } if (hp < 0.16 && h.every('fg' + id, 0.11, dt)) { const q = p([-e[0] * 0.6, e[1] - 0.5, e[2] - 1.6]); h.fx('fire_ground', q.x, q.y, q.z, 0.45); } if (h.every('fl' + id, 0.09, dt)) { const q = p(e); h.light(q.x, q.y + 0.5, q.z, 16, [3.4, 1.5, 0.4], 0.12); } }
  }

  /** Where this weapon's round leaves from: the gun, or the next loaded rail of the right kind, which is then empty. Null for anything without fittings. */
  muzzle(v: Craft, wp: Weapon | null, guns: readonly { part: string; at: readonly number[] }[], out: THREE.Vector3): THREE.Vector3 | null {
    const s = this.all.get(v.u.id), g = v.grp; if (!s || !g || !wp || !s.f.rails.length) return null; const T = this.h.time();
    if (wp.kind !== 'missile' && wp.kind !== 'sam') { const m = guns.find(q => q.part === 'gun'), o = m && v.parts.gun; if (!m || !o) return null; o.updateWorldMatrix(true, false); return out.set(m.at[0], m.at[1], m.at[2]).applyMatrix4(o.matrixWorld); }
    const kind: StoreKind = wp.kind === 'sam' ? 'mistral' : v.key === 'tiger' ? 'radar' : 'hellfire', R = s.f.rails; g.updateMatrixWorld(true);
    if (T - s.last.t < 0.3 && R[s.last.i]?.kind === kind) return out.set(...R[s.last.i].at).applyMatrix4(g.matrixWorld);   // the flash and the missile are the same launch
    let i = -1; for (let q = 0; q < R.length; q++) if (R[q].kind === kind && (i < 0 || s.gone[q] < s.gone[i])) i = q; if (i < 0) return null; const at = R[i].at; s.gone[i] = T; s.last = { t: T, i }; s.vr -= Math.sign(at[0]) * 0.22; s.vp -= 0.1; s.jit = Math.max(s.jit, 0.6);
    C.set(at[0], at[1], at[2] - 1.4).applyMatrix4(g.matrixWorld); this.h.fx('missile_launch', C.x, C.y, C.z, 0.45, [-Math.sin(v.u.rot), -0.1, -Math.cos(v.u.rot)]); return out.set(...at).applyMatrix4(g.matrixWorld);
  }

  // ---------------------------------------------------------------- the end of one
  private throw(at: THREE.Vector3, v: Craft, k: 0 | 1 | 2, size: number, fast = 5, burn = false) {
    if (this.bits.length >= BITS) this.bits.shift(); const s = this.all.get(v.u.id), a = Math.random() * 6.28, f = fast * (0.5 + Math.random() * 0.7), ax = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    this.bits.push({ k, x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * f + (s?.vx ?? 0) * 0.5, vy: 1 + Math.random() * fast * 0.45, vz: Math.sin(a) * f + (s?.vz ?? 0) * 0.5, q: new THREE.Quaternion().setFromAxisAngle(ax, a), ax, w: (k === 1 ? 13 : 6) * (0.6 + Math.random()), t: 0, s: size, team: v.obj.y, burn, rest: false });
  }
  private litter(dt: number) {
    const w = this.h.world(); for (const b of this.bits) {
      b.t += dt; if (!b.rest) { b.vy -= 9.8 * dt; const k = Math.exp(-dt * (b.k === 2 ? 0.1 : 0.45)); b.vx *= k; b.vz *= k; if (b.k !== 2 && b.vy < -9) b.vy = -9; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.q.premultiply(Q.setFromAxisAngle(b.ax, b.w * dt)); const y = w.ground(b.x, b.z) + 0.06; if (b.y < y) { b.y = y; if (b.vy < -5) { this.h.fx('hit_small', b.x, b.y, b.z, 1, [0, 1, 0]); b.vy *= -0.28; b.vx *= 0.45; b.vz *= 0.45; b.w *= 0.5; } else { b.rest = true; if (b.k !== 2) { A.set(0, 1, 0).applyQuaternion(b.q); C.set(0, A.y < 0 ? -1 : 1, 0); b.q.premultiply(Q.setFromUnitVectors(A, C)); } } } if (b.burn && this.h.every('bt' + this.bits.indexOf(b), 0.06, dt)) this.h.fx('fire_ground', b.x, b.y, b.z, 0.22); }
      if (b.t > 30) b.y -= dt * 0.1; M.compose(A.set(b.x, b.y, b.z), b.q, B.setScalar(b.s)); this.junk[b.k].put(M, 0.4, b.team, b.k === 0 ? 0.45 : 0.7);
    } this.bits = this.bits.filter(b => b.t < 34);
  }
  /** Shot down. It keeps its way on for a moment, loses the tail or a fan, and corkscrews in. */
  fall(v: Craft) {
    const g = v.grp; if (!g) return; const w = this.h.world(), u = v.u, s = this.of(v), P = v.parts, h = Math.max(0, g.position.y - w.ground(u.x, u.z)), sp = Math.hypot(s.vx, s.vz), run = Math.min(4, sp * 0.2), k = sp > 0.5 ? run / sp : 0;
    if (P.tailrotor) P.tailrotor.visible = false; if (P.stores) P.stores.visible = false; if (P.glass) P.glass.visible = false; v.obj.z = 1; g.updateMatrixWorld(true); A.set(...s.f.engine).applyMatrix4(g.matrixWorld); const e = C.copy(A);
    this.h.fx(h > 4 ? 'explosion_air' : 'explosion_vehicle', e.x, e.y, e.z, h > 4 ? 0.75 : 1); const n = h > 4 ? 3 : 2; for (let i = 0; i < n; i++) this.throw(e, v, i ? 0 : 2, 0.7 + Math.random() * 0.6, 8, i === 0); if (P.tailrotor) { B.setFromMatrixPosition(P.tailrotor.matrixWorld); const at = B.clone(); this.throw(at, v, 1, 0.45, 9); this.h.fx('explosion_small', at.x, at.y, at.z, 0.6); }
    const q: Fall = { v, g, f: s.f, key: v.key, t: 0, T: h < 3 ? 0.02 : clamp(Math.sqrt((2 * h) / 11), 0.7, 2.2), x: g.position.x, y: g.position.y, z: g.position.z, dx: s.vx * k, dz: s.vz * k, h, yaw: u.rot + s.w, side: u.id % 2 ? 1 : -1, p0: s.p, r0: s.r, down: 0, seed: u.id * 2.17, fans: !!P.fanL, x1: 0, z1: 0 }; q.x1 = q.x + q.dx; q.z1 = q.z + q.dz; this.falls.push(q);
  }
  private drop(q: Fall, dt: number) {
    const w = this.h.world(), g = q.g, P = q.v.parts, f = q.f, H = this.h; q.t += dt; const k = clamp(q.t / q.T, 0, 1), side = q.side, y1 = w.ground(q.x1, q.z1), lay = q.fans ? -0.05 : 0.02;
    const spin = q.yaw + side * (q.h < 3 ? 0 : (q.fans ? 2.6 : 7.4) * q.t * Math.min(1, q.t * 0.9)); if (!q.down) {
      const glide = 1 - (1 - k) ** 2, r = Math.sin(k * Math.PI) * 1.3, a = q.seed + q.t * 5 * side, pit = lerp(q.p0, q.fans ? 0.42 : 0.3, smooth(0, 0.8, k)), rol = lerp(q.r0, side * (q.fans ? 0.95 : 0.42), smooth(0, 0.9, k)) + Math.sin(q.t * 9) * 0.07;
      g.position.set(lerp(q.x, q.x1, glide) + Math.cos(a) * r, lerp(q.y, y1 + 0.5, k * k * 0.9 + k * 0.1), lerp(q.z, q.z1, glide) + Math.sin(a) * r); g.rotation.set(pit, spin, rol, 'YXZ'); q.v.obj.z = 1;
      for (const c of f.discs) { const o = P[c.part], b = P[c.blades]; if (!o) continue; if (b) b.layers.set(0); if (c.axis === 'y') o.rotation.y += dt * c.w * c.dir * (1 - k * 0.7) * (c.part === 'rotL' && side > 0 ? 0.1 : 1); } if (P.fanL) { P.fanL.rotation.x = lerp(P.fanL.rotation.x, side > 0 ? 1.4 : -0.3, dt * 3); P.fanR.rotation.x = lerp(P.fanR.rotation.x, side > 0 ? -0.3 : 1.4, dt * 3); }
      if (q.h > 3 && g.visible) { g.updateMatrixWorld(true); A.set(...f.engine).applyMatrix4(g.matrixWorld); const id = 'fd' + q.seed; if (H.every(id, 0.035, dt)) { H.fx('wreck_smoke', A.x, A.y, A.z, 0.95); H.fx('fire_ground', A.x, A.y, A.z, 0.6); } if (H.every(id + 'l', 0.08, dt)) H.light(A.x, A.y, A.z, 26, [6, 2.6, 0.6], 0.14); }
      if (k >= 1) this.crash(q, y1); return;
    }
    // down: it slews a little further, rocks, and lies still
    const t = q.t - q.down; if (t > 1.6) return; const s = 1 - Math.exp(-t * 4), rock = Math.exp(-t * 4) * Math.cos(t * 11), rol = side * (q.fans ? 0.17 : 0.44) + side * 0.22 * rock, pit = lay + 0.16 * rock; g.position.set(q.x1 + q.dx * 0.22 * s, 0, q.z1 + q.dz * 0.22 * s); const X = g.position.x, Z = g.position.z, gy = w.ground(X, Z);
    C.set(w.ground(X - 3, Z) - w.ground(X + 3, Z), 6, w.ground(X, Z - 3) - w.ground(X, Z + 3)).normalize(); Q.setFromUnitVectors(UP, C); Q2.setFromEuler(E.set(pit, q.yaw + q.p0 + side * 0.25 * s, rol, 'YXZ')); g.quaternion.copy(Q).multiply(Q2); g.position.y = gy - f.mid * f.scale * (q.fans ? 0.52 : 0.42) + Math.max(0, rock) * 0.25; g.userData.moved = true;
  }
  private crash(q: Fall, y: number) {
    q.down = q.t; const g = q.g, P = q.v.parts, H = this.h, x = g.position.x, z = g.position.z; q.yaw = g.rotation.y; q.p0 = 0; for (const k of ['blades', 'vanL', 'vanR']) if (P[k]) P[k].visible = false; if (P.gun) P.gun.rotation.x = Math.min(P.gun.rotation.x, -0.1);
    H.fx('explosion_vehicle', x, y + 1.2, z, q.h > 3 ? 1.25 : 1); H.fx('dust_landing', x, y + 0.3, z, 1.2); H.light(x, y + 3, z, 60, [16, 8, 2.4], 0.35); H.shake(x, z, q.h > 3 ? 0.45 : 0.3); if (!g.visible) return;
    const R = q.f.discs[0]?.R ?? 0, at = new THREE.Vector3(x, y + 2, z); for (let i = 0; i < (q.f.discs[0]?.n ? 4 : 0); i++) { const c = this.bits.length; at.set(x, y + 2.4, z); this.throw(at, q.v, R > 3 ? 1 : i % 2 ? 1 : 0, R > 3 ? R / 5 : 0.5, 13); const b = this.bits[Math.min(c, this.bits.length - 1)]; b.vx -= q.dx; b.vz -= q.dz; } for (let i = 0; i < 5; i++) { at.set(x, y + 1.4, z); this.throw(at, q.v, i % 3 === 2 ? 2 : 0, 0.6 + Math.random() * 0.8, 8, i === 0); }
  }
  /** for tests and probes */ get count() { return { flying: this.all.size, falling: this.falls.length, bits: this.bits.length }; }
}
