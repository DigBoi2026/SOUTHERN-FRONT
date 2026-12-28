// Rain up close. Water gathers where it would: hollows, wheel-worn roads and shell holes. Tin roofs drum when the camera is down among the sheds.
// Looks and sound only. Nothing here touches speed, sight or damage, so there is no hidden rule to explain.
import * as THREE from 'three';
import { Geo, MAT } from '../render/kit';
import { shaderMat } from '../render/shaders';
import type { Emitter } from '../render/fxtypes';
import type { Batch, ViewApi } from '../render/extview';
import type { Ext } from '../sim/ext';
import type { Building, Unit, World } from '../sim/world';
import { S, type BuildingKind } from '../sim/maps';
import { WALKER } from '../sim/sides';
import { SIZE, CELL, N, cellAt, cellOf, clamp, dist, hash2, idx, smooth } from '../sim/core';

/** One puddle. f is how full it is, 0..1. thr is how soaked the ground must be before it starts. hole: it lies in a crater. r 0: blown away. */
interface Puddle { x: number; z: number; r: number; thr: number; f: number; hole: boolean; seed: number; }
interface St { /** how soaked the ground is, 0..1 */ soak: number; pud: Puddle[]; /** puddle index per cell, -1 none */ at: Int16Array; in: Map<number, number>; holes: number; peak: number; crossed: number; peakSoak: number; }

const FLAT_MAX = 300, HOLE_MAX = 120, SHAPES = 3;
const SOAK_UP = 1 / 150, SOAK_DOWN = 1 / 420, FILL_UP = 1 / 60, FILL_DOWN = 1 / 150;

/** Eave height in metres of each building, and whether the roof is iron. Office blocks and tanks keep their water to themselves. */
const ROOF: Partial<Record<BuildingKind, { eave: number; tin: boolean }>> = {
  shed: { eave: 6.1, tin: true }, barn: { eave: 3.1, tin: true }, pavilion: { eave: 2.8, tin: true }, school: { eave: 3.3, tin: true }, shop: { eave: 3.9, tin: true }, servo: { eave: 3.7, tin: true },
  station: { eave: 3.2, tin: true }, brewery: { eave: 7.6, tin: true }, chippy: { eave: 4.1, tin: false }, stadium: { eave: 9.6, tin: true }, gym: { eave: 7.5, tin: true }, club: { eave: 3, tin: false }, pub: { eave: 6.9, tin: true }, hall: { eave: 9, tin: true }, house: { eave: 2.7, tin: false }, house2: { eave: 5.8, tin: false },
};

// ---------------------------------------------------------------- where the water lies
function mark(s: St, i: number) { const p = s.pud[i], q = p.r; for (let cz = cellOf(p.z - q); cz <= cellOf(p.z + q); cz++) for (let cx = cellOf(p.x - q); cx <= cellOf(p.x + q); cx++) s.at[idx(cx, cz)] = i; }
function survey(w: World): St {
  const s: St = { soak: w.rain > 0 ? 0.45 : 0, pud: [], at: new Int16Array(N * N).fill(-1), in: new Map(), holes: 0, peak: 0, crossed: 0, peakSoak: 0 }, surf = w.map.surf, cand: { x: number; z: number; v: number; hard: boolean }[] = [];
  for (let cz = 3; cz < N - 3; cz++) for (let cx = 3; cx < N - 3; cx++) {
    const c = idx(cx, cz), k = surf[c]; if (k === S.WATER || k === S.SAND || k === S.BALLAST || w.treeD[c] > 0.5) continue;
    let shut = false; for (let q = 0; q < 9 && !shut; q++) { const n = c + (q % 3) - 1 + (((q / 3) | 0) - 1) * N; shut = w.nav.bld[n] >= 0 || surf[n] === S.WATER; } if (shut) continue;
    const x = (cx + 0.2 + 0.6 * hash2(cx, cz + 911)) * CELL, z = (cz + 0.2 + 0.6 * hash2(cx + 377, cz)) * CELL, h = w.ground(x, z);
    const slope = Math.hypot(w.ground(x + 3, z) - w.ground(x - 3, z), w.ground(x, z + 3) - w.ground(x, z - 3)) / 6; if (slope > 0.045) continue;
    const low = (w.ground(x + 9, z) + w.ground(x - 9, z) + w.ground(x, z + 9) + w.ground(x, z - 9)) / 4 - h, hard = k === S.ASPHALT || k === S.DIRT || k === S.CONCRETE; if (low < (hard ? -0.01 : 0.02)) continue;
    cand.push({ x, z, hard, v: Math.min(0.4, low * 3) + hash2(cx * 3 + 5, cz * 7 + 1) * 0.5 + (hard ? 0.42 : 0) - slope * 6 });
  }
  cand.sort((a, b) => b.v - a.v || a.z - b.z || a.x - b.x);
  for (const c of cand) {
    if (s.pud.length >= FLAT_MAX) break; if (s.pud.some(p => dist(p.x, p.z, c.x, c.z) < 8.5)) continue;
    const k = hash2(Math.floor(c.x * 10), Math.floor(c.z * 10)); s.pud.push({ x: c.x, z: c.z, r: c.hard ? 0.9 + 1.4 * k : 1.3 + 2.3 * k, thr: 0.12 + 0.5 * (s.pud.length / FLAT_MAX), f: 0, hole: false, seed: k }); mark(s, s.pud.length - 1);
  }
  for (const p of s.pud) p.f = smooth(p.thr, p.thr + 0.35, s.soak);
  return s;
}
/** How far the middle of a crater lies below its rim. */
const hollow = (w: World, x: number, z: number, r: number) => { const q = r * 1.1, c = clamp; return (w.ground(c(x + q, 0, SIZE), z) + w.ground(c(x - q, 0, SIZE), z) + w.ground(x, c(z + q, 0, SIZE)) + w.ground(x, c(z - q, 0, SIZE))) / 4 - w.ground(x, z); };
const full = (p: Puddle) => p.r > 0 && p.f > 0.35;
/** The filled puddle this vehicle is standing in, or -1. */
function wading(s: St, x: number, z: number): number { const i = s.at[cellAt(x, z)]; return i >= 0 && full(s.pud[i]) && dist(x, z, s.pud[i].x, s.pud[i].z) < s.pud[i].r * s.pud[i].f * (s.pud[i].hole ? 0.6 : 1) + 1.6 ? i : -1; }
const drives = (u: Unit) => u.state === 'active' && (u.def.cls === 'light' || u.def.cls === 'heavy');

// ---------------------------------------------------------------- shapes
/** Everything is modelled 1.8 m up and set down again: the vehicle shader puts road dust on whatever sits below knee height. */
const UP = 1.8;
const water = () => new Geo().mat(MAT.GLASS, 0x5c564a);
function blob(k: number): Geo {
  const g = water(), n = 22, a = k * 2.1, q = [0.72, 0.86, 0.62][k], R = (i: number) => { const t = (i % n) / n * Math.PI * 2; return 1.15 + 0.12 * Math.sin(t * 2 + a) + 0.09 * Math.sin(t * 3 + a * 2.3); };
  const P = (i: number): [number, number, number] => { const t = i / n * Math.PI * 2; return [Math.sin(t) * R(i), UP, Math.cos(t) * R(i) * q]; };
  for (let i = 0; i < n; i++) g.tri([0, UP, 0], P(i), P(i + 1)); return g;
}
// ---------------------------------------------------------------- water surface and falling rain
/** Standing water: a soft ragged edge, the sky in it, and rings from the drops. */
const puddleMat = () => shaderMat(`attribute vec4 iObj; varying vec2 vP; varying vec3 vWp; varying float vS; void main(){ vP=position.xz; vS=iObj.x; vec4 p=instanceMatrix*vec4(position,1.0); vWp=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
  `varying vec2 vP; varying vec3 vWp; varying float vS; uniform vec3 uSun,uSunCol,uAmb,uCam; uniform float uTime,uPass,uWet,uRut;
  float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){ if(uPass>0.5) discard; float a; if(uRut>0.5) a=smoothstep(0.21,0.09,abs(vP.x))*smoothstep(1.15,0.7,abs(vP.y))*0.8; else a=smoothstep(1.0,0.72,length(vP)+(n(vWp.xz*0.55)-0.5)*0.75+(n(vWp.xz*2.3)-0.5)*0.16); if(a<0.01) discard;
    vec2 g=vWp.xz*1.6,c=floor(g),o=vec2(h(c),h(c+7.3)); float t=fract(uTime*0.9+h(c+3.1)); vec2 d=fract(g)-0.25-0.5*o; float r=length(d); vec2 w=(d/(r+0.02))*sin((r-t*0.45)*46.0)*exp(-abs(r-t*0.45)*18.0)*(1.0-t)*uWet*0.22;
    vec3 N=normalize(vec3(w.x+(n(vWp.xz*1.7+uTime*0.5)-0.5)*0.03,1.0,w.y)),V=normalize(uCam-vWp),R=reflect(-V,N); float F=0.10+0.90*pow(1.0-max(dot(N,V),0.0),4.0);
    vec3 sky=uAmb*(0.75+0.5*R.y)+uSunCol*pow(max(dot(R,uSun),0.0),220.0)*0.6; gl_FragColor=vec4(sky*F*a*0.85,a*(0.42+0.5*F)); }`,
  { uRut: { value: 0 } }, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
const DROPS = 6000;
/** Drops in a box that travels with the camera and wraps round, so there is always rain in view and it never costs more. */
function fallMesh(): THREE.LineSegments {
  const p = new Float32Array(DROPS * 6), e = new Float32Array(DROPS * 2); for (let i = 0; i < DROPS; i++) { const x = hash2(i, 1), y = hash2(i, 2), z = hash2(i, 3); p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('end', new THREE.BufferAttribute(e, 1));
  const m = new THREE.LineSegments(g, shaderMat(`attribute float end; uniform vec3 uCam; uniform vec2 uWind; uniform float uTime,uBox; varying float vA; void main(){ vec3 v=vec3(uWind.x*1.4,-19.0,uWind.y*1.4),q=position*uBox+v*uTime; q=mod(q-uCam+uBox*0.5,uBox)-uBox*0.5+uCam; q-=normalize(v)*end*uBox*0.022; vA=(1.0-end)*smoothstep(uBox*0.5,uBox*0.25,length(q-uCam)); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.0); }`,
    `uniform vec3 uAmb; uniform float uFall,uPass; varying float vA; void main(){ if(uPass>0.5) discard; float a=vA*uFall*0.34; gl_FragColor=vec4((uAmb*0.9+0.12)*a,a*0.5); }`, { uBox: { value: 50 }, uFall: { value: 0 } }, { transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  m.frustumCulled = false; m.userData.own = true; m.visible = false; return m;
}
/** One wheel's width of standing water, 2.3 m long, ragged at both ends. */
const rut = () => new Geo().add(water()).mat(MAT.GLASS, 0x5c564a).quad([-0.2, UP, -0.85], [-0.17, UP, 0.8], [0.2, UP, 0.9], [0.19, UP, -0.8]).tri([-0.17, UP, 0.8], [0.02, UP, 1.15], [0.2, UP, 0.9]).tri([-0.2, UP, -0.85], [0.19, UP, -0.8], [-0.05, UP, -1.15]);
/** Lay a flat piece with its surface at x,y,z, undoing the 1.8 m. */
function lay(b: Batch, i: number, x: number, y: number, z: number, ry: number, s: number, rx: number, rz: number, seed: number) {
  const h = UP * s, sy = Math.sin(ry), cy = Math.cos(ry), sx = Math.sin(rx), cx = Math.cos(rx), sz = Math.sin(rz), cz = Math.cos(rz);
  b.set(i, x - h * (cz * sx * sy - sz * cy), y - h * cz * cx, z - h * (cz * sx * cy + sz * sy), ry, s, rx, rz, 2, 0, seed);
}
/** Pitch and roll that make a piece facing ry lie on the ground at x,z. */
function lean(v: ViewApi, x: number, z: number, ry: number, d: number): [number, number] {
  const s = Math.sin(ry), c = Math.cos(ry); return [-Math.atan2(v.ground(x + s * d, z + c * d) - v.ground(x - s * d, z - c * d), 2 * d), Math.atan2(v.ground(x + c * d, z - s * d) - v.ground(x - c * d, z + s * d), 2 * d)];
}
function drawPuddles(v: ViewApi, s: St) {
  const B = v.mem.pud as Batch[], n = [0, 0, 0];
  s.pud.forEach((p, i) => {
    if (p.r <= 0 || p.f < 0.03) return; const k = i % SHAPES, y = v.ground(p.x, p.z), ry = p.seed * 6.28;
    if (p.hole) { // water stands level in a hole and the ground cuts its edge
      const deep = hollow(v.w, p.x, p.z, p.r); if (deep < 0.12) return;
      const share = Math.min(0.42, (7 / p.r) ** 2 * 0.8) * p.f; lay(B[k], n[k]++, p.x, y + deep * share + 0.02, p.z, ry, p.r * Math.sqrt(share) * 1.3, 0, 0, p.seed); return;
    }
    const r = p.r * (0.25 + 0.75 * p.f) * smooth(0.03, 0.15, p.f), [rx, rz] = lean(v, p.x, p.z, ry, Math.max(1, r * 0.8)); lay(B[k], n[k]++, p.x, y + 0.025 + 0.025 * p.f, p.z, ry, r, rx, rz, p.seed);
  });
  B.forEach((b, k) => b.commit(n[k]));
}

// ---------------------------------------------------------------- wet wheel trails
const RUTS = 420;
interface Rut { x: number; y: number; z: number; ry: number; rx: number; rz: number; s: number; t0: number; life: number; }
/** Trails dry from the edges in, breaking into dashes and then nothing. */
const left = (q: Rut, now: number) => q.s * smooth(1, 0.35, (now - q.t0) / q.life);

// ---------------------------------------------------------------- camera height for the sound side, which is only told distances over the ground. Never read by the simulation.
let camY = 60;

// ---------------------------------------------------------------- sound
type R = () => number;
function strike(o: Float32Array, sr: number, t: number, f: number, decay: number, amp: number) {
  const n = o.length, len = Math.min(n, (decay * 6 * sr) | 0), w = 6.28318 * f / sr, d = Math.exp(-1 / (decay * sr)), c = 2 * d * Math.cos(w), e = d * d; let i = Math.floor(t * sr) % n, a = 0, b = -amp * Math.sin(w) / d;
  for (let k = 0; k < len; k++) { const y = c * a - e * b; b = a; a = y; o[i] += k < 20 ? y * k / 20 : y; if (++i === n) i = 0; }
}
function level(o: Float32Array, peak: number) { let m = 1e-6; for (const q of o) m = Math.max(m, Math.abs(q)); for (let i = 0; i < o.length; i++) o[i] *= peak / m; return o; }
export const loops = {
  /** Under a tin roof: a close roar with the sheet ringing in it, heavier and lighter as the squall leans on it. Written round a ring, so it joins up. */
  x_rain_tin(sr: number, r: R): Float32Array {
    const T = 9, n = Math.round(sr * T), o = new Float32Array(n), p1 = r() * 6.28, p2 = r() * 6.28, gust = (t: number) => 0.74 + 0.16 * Math.sin(6.28318 * t / T + p1) + 0.1 * Math.sin(6.28318 * 3 * t / T + p2);
    const src = new Float32Array(n); for (let i = 0; i < n; i++) src[i] = r() * 2 - 1;
    const kl = 1 - Math.exp(-6.28318 * 2100 / sr), kh = 1 - Math.exp(-6.28318 * 260 / sr); let a = 0, b = 0, c = 0;
    for (let i = -Math.round(sr * 0.2); i < n; i++) { const q = src[(i + n) % n]; a += (q - a) * kl; b += (a - b) * kl; c += (b - c) * kh; if (i >= 0) o[i] = (b - c) * 0.34 * gust(i / sr); }
    for (let i = 0; i < 3000; i++) { const t = r() * T; if (r() > gust(t)) continue; const k = 0.03 + 0.2 * Math.pow(r(), 4), f = 310 + 520 * r(); strike(o, sr, t, f, 0.009, k); strike(o, sr, t, f * 2.71, 0.006, k * 0.6); if (i % 3 === 0) strike(o, sr, t, f * 5.2, 0.002, k * 0.7); }
    return level(o, 0.6);
  },
};
export const sounds = {
  /** Tyres through standing water: a soft slap and a falling hiss. */
  x_rain_wade(sr: number, r: R): Float32Array {
    const n = Math.round(sr * 0.75), o = new Float32Array(n); let a = 0, b = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, k = 1 - Math.exp(-6.28318 * (700 + 2600 * Math.exp(-t * 6)) / sr); a += ((r() * 2 - 1) - a) * k; b += (a - b) * 0.03; o[i] = (a - b) * Math.min(1, t / 0.025) * Math.exp(-t * 6.5) * (1 - smooth(0.6, 0.74, t)); }
    return level(o, 0.5);
  },
};

// ---------------------------------------------------------------- particles
const MIST = 0xb9c4c8;
export const fx: Record<string, Emitter[]> = {
  /** a drop landing on standing water */
  x_rain_ring: [{ sprite: 'ring', n: 1, life: [0.4, 0.7], size: [0.05, 0.34], speed: [0, 0], dir: 'up', spread: 0, height: 0.13, color: [[0, 0xdde6e8, 0.6], [1, 0xc8d4d8, 0]] }],
  /** water leaving a gutter or a hull */
  x_rain_drop: [{ sprite: 'spark', n: 1, life: [1.1, 1.3], size: [0.07, 0.07], speed: [0.1, 0.4], dir: 'disc', spread: 0.3, grav: 9.8, color: [[0, 0xd2dde0, 0], [0.12, 0xd2dde0, 0.65], [1, 0xc4d0d4, 0]] }],
  x_rain_spray: [{ sprite: 'dust', n: 1, life: [0.45, 0.85], size: [0.3, 1.35], speed: [0.8, 2.2], dir: 'up', spread: 0.6, drag: 1.6, wind: 0.4, grav: 2.5, radius: 0.5, height: 0.2, color: [[0, MIST, 0], [0.2, MIST, 0.32], [1, 0xaab6ba, 0]] }],
  x_rain_wade: [
    { sprite: 'dust', n: 5, life: [0.45, 0.9], size: [0.25, 1.1], speed: [2, 4.6], dir: 'hemi', spread: 0.6, drag: 1.2, wind: 0.2, grav: 8, radius: 0.9, height: 0.15, color: [[0, MIST, 0.6], [1, 0xa8b2b2, 0]] },
    { sprite: 'ring', n: 1, life: [0.7, 1], size: [0.6, 2.6], speed: [0, 0], dir: 'up', spread: 0, height: 0.18, color: [[0, 0xd4dee0, 0.45], [1, 0xd4dee0, 0]] },
  ],
};

export const ext: Ext<St> = {
  id: 'rain', name: 'Rain up close', blurb: 'Puddles, dripping eaves, wet wheel trails and rain on tin. Looks and sound only.',
  state: survey,
  sim: {
    second(w, s) {
      s.soak = clamp(s.soak + (w.rain > 0.05 ? w.rain * SOAK_UP : -SOAK_DOWN), 0, 1); s.peakSoak = Math.max(s.peakSoak, s.soak); let n = 0;
      for (const p of s.pud) { const want = smooth(p.thr, p.thr + 0.35, s.soak); p.f = want > p.f ? Math.min(want, p.f + FILL_UP) : Math.max(want, p.f - FILL_DOWN); if (full(p)) n++; } s.peak = Math.max(s.peak, n);
    },
    tick(w, s) {
      if (s.soak < 0.1) return; for (const u of w.list) { if ((w.tick + u.id) % 4 || !drives(u) || Math.abs(u.speed) < 2) continue; const i = wading(s, u.x, u.z); if (i !== (s.in.get(u.id) ?? -1)) { s.in.set(u.id, i); if (i >= 0) s.crossed++; } }
    },
    on(w, e, s) { // shell holes hold water; whatever puddle was there is gone
      if (e.t !== 'crater') return; for (const p of s.pud) if (p.r > 0 && dist(p.x, p.z, e.x, e.z) < e.r + (p.hole ? 1 : p.r)) { if (p.hole && p.r > e.r) return; p.r = 0; }
      const b = w.nav.bld[cellAt(e.x, e.z)]; if (e.r < 3 || (b >= 0 && !w.buildings[b].dead) || hollow(w, e.x, e.z, e.r) < 0.15) return; // too shallow to hold any, or under a roof
      const p: Puddle = { x: e.x, z: e.z, r: e.r, thr: 0.18, f: 0, hole: true, seed: hash2(Math.floor(e.x * 10), Math.floor(e.z * 10)) }; let i = s.pud.findIndex((q, k) => k >= FLAT_MAX && q.r <= 0); if (i < 0) { if (s.pud.length >= FLAT_MAX + HOLE_MAX) return; i = s.pud.length; } s.pud[i] = p; s.holes++; mark(s, i);
    },
  },
  view: {
    init(v, w, s) {
      const m = v.mem; m.pud = Array.from({ length: SHAPES }, (_, k) => v.batch(blob(k), Math.ceil((FLAT_MAX + HOLE_MAX) / SHAPES), true)); for (const b of m.pud as Batch[]) { b.mesh.material = puddleMat(); v.root.add(b.mesh); } m.fall = fallMesh(); v.root.add(m.fall);
      m.rut = v.batch(rut(), RUTS, true); { const q = puddleMat(); q.uniforms.uRut.value = 1; m.rut.mesh.material = q; } v.root.add(m.rut.mesh); m.ruts = [] as Rut[]; m.next = 0; m.run = new Map<number, { x: number; z: number; wet: number; in: number }>(); m.eaves = [] as Building[]; m.close = [] as Puddle[]; m.drop = 0; m.drip = 0; m.dirty = false; camY = 60; drawPuddles(v, s);
    },
    frame(v, w, s, dt) {
      const m = v.mem, now = v.time, cam = v.cam.position, B = m.rut as Batch, ruts = m.ruts as Rut[]; camY = cam.y; { const f = m.fall as THREE.LineSegments, U = (f.material as THREE.ShaderMaterial).uniforms; U.uFall.value = clamp(w.rain * 1.2, 0, 1); U.uBox.value = clamp((cam.y - v.ground(cam.x, cam.z)) * 1.3, 26, 110); f.visible = w.rain > 0.02; } if (dt <= 0 || (s.soak <= 0 && w.rain <= 0)) return;
      if (v.every('pud', 1, dt)) drawPuddles(v, s);
      if (v.every('near', 0.5, dt)) {
        m.close = s.pud.filter(p => full(p) && !p.hole && v.far(p.x, v.ground(p.x, p.z), p.z) < 42);
        m.eaves = w.buildings.filter(b => !b.dead && ROOF[b.kind] && v.far(b.x, v.ground(b.x, b.z) + 3, b.z) < 58).sort((a, b) => dist(a.x, a.z, cam.x, cam.z) - dist(b.x, b.z, cam.x, cam.z)).slice(0, 3);
      }
      // drops on the nearest puddles
      const close = m.close as Puddle[]; if (w.rain > 0.1 && close.length) for (m.drop += dt * w.rain * Math.min(36, close.length * 9); m.drop >= 1; m.drop--) { const p = close[(Math.random() * close.length) | 0], a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * p.r * p.f * 0.55; v.fx('x_rain_ring', p.x + Math.sin(a) * q, v.ground(p.x, p.z), p.z + Math.cos(a) * q); }
      // run-off along the long eaves, thinning to a drip while the iron dries
      const eaves = m.eaves as Building[]; if (eaves.length && (w.rain > 0.1 || s.soak > 0.2)) for (m.drip += dt * eaves.length * (w.rain > 0.1 ? 34 * w.rain : 7 * s.soak); m.drip >= 1; m.drip--) {
        const b = eaves[(Math.random() * eaves.length) | 0], a = b.rot * Math.PI / 2, u = (Math.random() - 0.5) * b.w, t = (Math.random() < 0.5 ? -1 : 1) * (b.d / 2 + 0.55), x = b.x + Math.cos(a) * u + Math.sin(a) * t, z = b.z - Math.sin(a) * u + Math.cos(a) * t;
        v.fx('x_rain_drop', x, v.ground(b.x, b.z) + ROOF[b.kind]!.eave, z); if (Math.random() < 0.3) v.fx('x_rain_ring', x, v.ground(x, z), z);
      } else m.drip = 0;
      // vehicles: spray at speed, a splash through standing water, and a trail that closes over behind them
      let busy = 0; const spray = v.every('spray', 0.13, dt);
      for (const u of w.list) {
        if (!drives(u) || !v.see(u)) continue; const [x, y, z, rot] = v.pos(u), far = v.far(x, y, z); if (far > 130) continue; const run = m.run as Map<number, { x: number; z: number; wet: number; in: number }>, sp = Math.abs(u.speed), sy = Math.sin(rot), cy = Math.cos(rot);
        let q = run.get(u.id); if (!q) run.set(u.id, q = { x, z, wet: 0, in: -1 }); if (++busy > 14) continue;
        const i = wading(s, x, z); if (i !== q.in) { q.in = i; if (i >= 0 && sp > 3) v.fx('x_rain_wade', x, v.ground(x, z), z, clamp(sp / 9, 0.6, 1.25)); } if (i >= 0) q.wet = now + 5;
        if (sp < 1 && far < 45 && s.soak > 0.2 && Math.random() < dt * 2.5) { const a = (Math.random() - 0.5) * u.def.radius * 1.3, e = (Math.random() < 0.5 ? -1 : 1) * u.def.radius * 0.36; v.fx('x_rain_drop', x + sy * a + cy * e, y + 1.1, z + cy * a - sy * e); }
        if (u.def.id === WALKER) continue; /* it has no wheels: x-walker does its feet */ if (spray && sp > 5 && w.rain > 0.1 && s.soak > 0.15) v.fx('x_rain_spray', x - sy * u.def.radius * 0.9, y, z - cy * u.def.radius * 0.9, u.def.cls === 'heavy' ? 1.2 : 0.95, undefined, 1 + sp / 22);
        const big = u.def.cls === 'heavy' ? 1.3 : 1, moved = dist(x, z, q.x, q.z); if (moved < 2.1 * big) continue; q.x = x; q.z = z; if (moved > 12 || (now > q.wet && !(w.rain > 0.1 && s.soak > 0.2))) continue;
        const k = w.map.surf[cellAt(x, z)], hard = k === S.ASPHALT || k === S.CONCRETE; for (const e of [-1, 1]) {
          const wx = x - sy * u.def.radius * 0.8 + cy * e * u.def.radius * 0.31, wz = z - cy * u.def.radius * 0.8 - sy * e * u.def.radius * 0.31, [rx, rz] = lean(v, wx, wz, rot, 1); if (Math.abs(rx) + Math.abs(rz) > 0.35) continue; const t: Rut = { x: wx, y: v.ground(wx, wz) + 0.03, z: wz, ry: rot, rx, rz, s: big, t0: now, life: hard ? 13 : 24 };
          const n = m.next as number; ruts[n] = t; lay(B, n, t.x, t.y, t.z, t.ry, t.s, t.rx, t.rz, 0.5); m.next = (n + 1) % RUTS; m.dirty = true;
        }
      }
      if (v.every('dry', 0.25, dt)) ruts.forEach((q, i) => { if (q.life <= 0) return; const k = left(q, now); if (k < 0.02) q.life = 0; lay(B, i, q.x, q.y, q.z, q.ry, k < 0.02 ? 0 : k, q.rx, q.rz, 0.5); m.dirty = true; });
      if (m.dirty) { m.dirty = false; B.commit(); }
    },
    event(v, w, e) { if (e.t === 'crater') for (const q of v.mem.ruts as Rut[]) if (dist(q.x, q.z, e.x, e.z) < e.r * 1.6 + 1) q.t0 = -999; },
  },
  sound: {
    event(a, w, e) { if (e.t === 'boom' && e.size !== 'small' && a.far(e.x, e.z) < 160) a.mem.duck = 1.5; }, // the rain gives way to the guns
    frame(a, w, s, dt) {
      a.mem.duck = Math.max(0, (a.mem.duck ?? 0) - dt); let near = 99; if (w.rain > 0.03) for (const b of w.buildings) { const r = ROOF[b.kind]; if (b.dead || !r?.tin) continue; const f = Math.max(0, a.far(b.x, b.z) - Math.min(b.w, b.d) / 2); if (f < near) near = Math.min(near, Math.hypot(f, camY - w.ground(b.x, b.z) - r.eave)); }
      const k = 1 - smooth(9, 52, near), v = w.rain * 0.36 * k * k * (a.mem.duck > 0 ? 0.45 : 1); a.loop('x_rain_tin', v < 0.02 ? 0 : v);
      if (s.soak < 0.1 || camY > 60) return; const run = (a.mem.in ??= new Map<number, number>()) as Map<number, number>;
      for (const u of w.list) { if (!drives(u) || Math.abs(u.speed) < 3 || a.far(u.x, u.z) > 55 || !(a.team < 0 || u.team === a.team || u.seenT > w.time)) continue; const i = wading(s, u.x, u.z); if (i !== (run.get(u.id) ?? -1)) { run.set(u.id, i); if (i >= 0) a.play('x_rain_wade', 0.24, { x: u.x, y: u.y, z: u.z, ref: 14, gap: 0.8 }); } }
    },
  },
  probe: (w, s) => ({ groundSoakedPct: Math.round(s.peakSoak * 100), puddlePlaces: s.pud.filter(p => !p.hole).length, mostPuddlesAtOnce: s.peak, vehiclesThroughPuddles: s.crossed, shellHoles: s.holes, holesHoldingWater: s.pud.filter(p => p.hole && full(p)).length }),
};
