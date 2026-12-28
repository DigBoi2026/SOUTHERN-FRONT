// Headlamps. Ground vehicles drive on lamps at dusk, at night and in heavy smoke, dust or rain: two small bright lenses and a soft pool of light ahead.
// Looks only. Nothing here touches sight, accuracy or damage, and a vehicle the player may not see shows no light at all.
// Three things are worth reading off a lamp: which way a vehicle is pointing, that its electrics are dead (EMP puts them out), and that a wreck can still be recovered (one lamp, flickering).
import type * as THREE from 'three';
import type { Ext, SkyState } from '../sim/ext';
import type { Unit, World } from '../sim/world';
import type { ViewApi } from '../render/extview';
import { WALKER } from '../sim/sides';
import { CELL, SIZE, cellAt, clamp, smooth } from '../sim/core';

interface St { lit: number; peak: number; wreck: number; wrecks: number }
/** Where the lens sits on each hull, read off the models: half the gap between the pair, height, distance forward. */
const LENS: Record<string, [number, number, number]> = {
  abrams: [1.31, 1.36, 3.45], abrams_e: [1.57, 1.19, 3.68], m1a1: [1.31, 1.36, 3.45], m1a1_e: [1.57, 1.19, 3.68], redback: [1.07, 1.46, 3.45], redback_e: [1.21, 1.72, 3.58],
  boxer: [0.91, 1.46, 3.98], boxer_e: [0.83, 1.29, 4.04], bushmaster: [0.95, 1.16, 3.27], bushmaster_e: [1.04, 1.5, 3.03], hawkei: [0.84, 0.99, 2.68], hawkei_e: [0.89, 0.97, 2.72], nasams: [0.84, 0.99, 2.68], nasams_e: [0.89, 0.97, 2.72],
  swarm: [0.9, 1.05, 4.86], aegis_e: [0.82, 0.95, 4.15], m113: [1.12, 1.88, 2.22], m113_e: [0.82, 1.72, 2.64], huntsman: [1.29, 1.38, 3.21], huntsman_e: [1.42, 1.23, 4.29], as10: [1.2, 1.33, 3.71], as10_e: [1.42, 1.23, 4.29], hercules: [1.27, 1.78, 3.79], hercules_e: [1.19, 1.46, 3.4],
};
const WRECK_LIFE = 80, WRECK_GLOW = 60;   // World gives a knocked-out vehicle 80 s before it burns out; the lamp lasts the first 60
const MAX = 40, NU = 7, NV = 9, PV = NU * NV, REACH = 25;

/** How badly a driver wants lamps, 0..1. */
const murk = (dusk: number, night: number, storm: number, dust: number, smoke: number) => Math.max(night, dusk * 0.75, smooth(0.55, 0.8, storm) * 0.8, smooth(0.25, 0.55, dust) * 0.9, smooth(0.5, 0.75, smoke) * 0.8);
const worldMurk = (w: World) => { const e = w.map.env; return murk(e.time === 'dusk' ? 1 : 0, e.time === 'night' ? 1 : 0, w.rain, w.dust, w.smokeK); };
const murkAt = (w: World, u: Unit, all: number) => { if (all < 0.8) for (const z of w.zones) if (z.kind === 'smoke' && z.t > w.time && (z.x - u.x) ** 2 + (z.z - u.z) ** 2 < z.r * z.r) return 0.8; return all; };
/** 0 dark, 1 both lamps, 2 a wreck with one lamp left. Crews do not all reach for the switch at the same moment, so lamps come on one by one as the weather closes in. */
function lamps(w: World, u: Unit, all: number): 0 | 1 | 2 {
  if ((u.def.cls !== 'light' && u.def.cls !== 'heavy') || u.emp > 0 || (u.state !== 'active' && u.state !== 'disabled' && u.state !== 'leaving')) return 0;
  if (murkAt(w, u, all) < 0.25 + ((u.id * 0.377) % 1) * 0.35) return 0;
  if (u.state !== 'disabled') return 1;
  return u.wreckT - w.time > WRECK_LIFE - WRECK_GLOW ? 2 : 0;
}
/** A loose wire, not a strobe: about two changes a second, mostly dips, weaker as the battery goes. */
function flicker(t: number, id: number, left: number) {
  const n = (i: number) => { const q = Math.sin(i * 12.9898 + id * 78.233) * 43758.5453, r = q - Math.floor(q); return r < 0.2 ? 0.06 : r < 0.45 ? 0.45 : 1; };
  const a = t * 2.2 + id * 0.31, i = Math.floor(a); return (n(i) + (n(i + 1) - n(i)) * smooth(0.55, 1, a - i)) * smooth(0, 14, left);
}

const LENS_VS = `attribute vec3 iPos,iDir,iCol; attribute float iSize; varying vec2 vP; varying vec3 vC;
void main(){ vP=position.xy; vec3 e=normalize(cameraPosition-iPos); float f=smoothstep(-0.05,0.85,dot(iDir,e)); vec4 c=viewMatrix*vec4(iPos,1.0); float d=max(-c.z,0.1);
  float s=max(iSize*(0.6+0.4*f),d*0.0042); vC=iCol*f*(1.0-smoothstep(380.0,520.0,d)); c.xyz-=normalize(c.xyz)*min(0.3,d*0.2); c.xy+=position.xy*s; gl_Position=projectionMatrix*c; }`;
const LENS_FS = `varying vec2 vP; varying vec3 vC; void main(){ float r=length(vP); if(r>1.0) discard; float h=1.0-r; gl_FragColor=vec4(vC*(5.0*exp(-r*r*22.0)+0.35*h*h*h),1.0); }`;
const POOL_VS = `attribute vec4 aK; varying vec4 vK; varying float vD; void main(){ vK=aK; vec4 c=viewMatrix*vec4(position,1.0); vD=-c.z; gl_Position=projectionMatrix*c; }`;
// The pool brightens the ground already drawn (result = ground * (1 + light)), so gravel stays gravel and wet road stays wet road.
const POOL_FS = `varying vec4 vK; varying float vD; uniform vec3 uTint; void main(){ float u=vK.x,v=vK.y; float p=(u-0.3)/0.34,q=(u+0.3)/0.34,a=exp(-p*p),b=exp(-q*q);
  float l=mix(a+b,vK.w>0.0?a:b,min(abs(vK.w),1.0)); float s=smoothstep(0.0,0.2,v)*(1.0-smoothstep(0.25,1.0,v))*(1.0-smoothstep(0.55,1.0,abs(u))); gl_FragColor=vec4(uTint*vK.z*l*s*(1.0-smoothstep(220.0,320.0,vD)),1.0); }`;

interface Lamp { on: number; go: number }
interface Mem { lens: THREE.InstancedBufferGeometry; iPos: THREE.InstancedBufferAttribute; iDir: THREE.InstancedBufferAttribute; iCol: THREE.InstancedBufferAttribute; iSize: THREE.InstancedBufferAttribute; pool: THREE.BufferGeometry; pos: THREE.BufferAttribute; k: THREE.BufferAttribute; st: Map<number, Lamp>; p: THREE.Vector3; d: THREE.Vector3; near: { u: Unit; d: number; x: number; z: number; r: number; k: number }[] }
/** The sky as drawn this frame, so lamps also answer to anything else that darkens it. Only read. */
const SKY = new WeakMap<World, SkyState>();
let MATS: THREE.ShaderMaterial[] | undefined;

function init(v: ViewApi) {
  const T = v.THREE, L = new T.InstancedBufferGeometry(), ia = (n: number, c: number) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * c), c); a.setUsage(T.DynamicDrawUsage); return a; };
  L.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); L.instanceCount = 0;
  const m = v.mem as Mem; m.lens = L; m.iPos = ia(MAX * 2, 3); m.iDir = ia(MAX * 2, 3); m.iCol = ia(MAX * 2, 3); m.iSize = ia(MAX * 2, 1); L.setAttribute('iPos', m.iPos); L.setAttribute('iDir', m.iDir); L.setAttribute('iCol', m.iCol); L.setAttribute('iSize', m.iSize);
  const P = m.pool = new T.BufferGeometry(), ix: number[] = []; m.pos = new T.BufferAttribute(new Float32Array(MAX * PV * 3), 3); m.k = new T.BufferAttribute(new Float32Array(MAX * PV * 4), 4); m.pos.setUsage(T.DynamicDrawUsage); m.k.setUsage(T.DynamicDrawUsage); P.setAttribute('position', m.pos); P.setAttribute('aK', m.k);
  for (let n = 0; n < MAX; n++) for (let j = 0; j < NV - 1; j++) for (let i = 0; i < NU - 1; i++) { const a = n * PV + j * NU + i; ix.push(a, a + 1, a + NU + 1, a, a + NU + 1, a + NU); } P.setIndex(ix); P.setDrawRange(0, 0);
  const o = { transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide, blending: T.CustomBlending, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor } as const;
  MATS ??= [new T.ShaderMaterial({ ...o, blendSrc: T.DstColorFactor, vertexShader: POOL_VS, fragmentShader: POOL_FS, uniforms: { uTint: { value: new T.Vector3(1, 0.86, 0.6) } } }), new T.ShaderMaterial({ ...o, blendSrc: T.OneFactor, vertexShader: LENS_VS, fragmentShader: LENS_FS })]; const pm = new T.Mesh(P, MATS[0]), lm = new T.Mesh(L, MATS[1]);
  // Layer 1 is what the shadow camera skips: light casts no shadow.
  for (const q of [pm, lm]) { q.layers.set(1); q.frustumCulled = false; q.userData.own = true; v.root.add(q); } pm.renderOrder = 7; lm.renderOrder = 8;
  m.st = new Map(); m.p = new T.Vector3(); m.d = new T.Vector3(); m.near = [];
}

function frame(v: ViewApi, w: World, dt: number) {
  const m = v.mem as Mem, K = SKY.get(w), all = Math.max(worldMurk(w), K ? murk(K.dusk, K.night, w.rain > 0 ? K.storm : 0, K.dust, K.smoke) : 0), night = K ? K.night : w.map.env.time === 'night' ? 1 : 0;
  // Dark ground needs a big lift for the pool to read. On a wet afternoon it should only just show.
  const dusk = K ? K.dusk : w.map.env.time === 'dusk' ? 1 : 0, dark = Math.min(1, night + dusk * 0.45), lift = 0.55 + 2.1 * dark, ease = 1 - Math.exp(-dt * 7), slow = 1 - Math.exp(-dt * 1.6); let nl = 0, np = 0; m.near.length = 0;
  for (const u of w.list) {
    if (np >= MAX) break; if ((u.def.cls !== 'light' && u.def.cls !== 'heavy') || u.def.id === WALKER /* it sees by its own eye */) continue; if (u.state === 'dead' || !v.see(u)) { m.st.delete(u.id); continue; }
    const mode = lamps(w, u, all); let s = m.st.get(u.id); if (!s) { if (!mode) continue; m.st.set(u.id, s = { on: 0, go: 0 }); }
    s.on += ((mode ? 1 : 0) - s.on) * ease; s.go += ((mode === 1 && Math.abs(u.speed) > 0.6 ? 1 : 0.35) - s.go) * slow; if (s.on < 0.02) { if (!mode) m.st.delete(u.id); continue; }
    const vis = v.visual(u.id), g = vis?.group, [x, y, z, rot] = v.pos(u), far = v.far(x, y, z); if (far > 520) continue;
    const dead = u.state === 'disabled', side = u.id & 1 ? 1 : -1, k = s.on * (vis ? vis.shown : 1) * (dead ? flicker(w.time, u.id, u.wreckT - w.time - (WRECK_LIFE - WRECK_GLOW)) : 1); if (k < 0.01) continue;
    const c = Math.cos(rot), sn = Math.sin(rot), q = LENS[u.def.id + (u.team ? '_e' : '')] ?? LENS[u.def.id] ?? [u.def.radius * 0.26, 1.3, u.def.radius * 0.85];
    for (const e of [1, -1]) {
      if (dead && e !== side) continue; m.p.set(q[0] * e, q[1], q[2] + 0.06); m.d.set(0, -0.04, 1); if (g) { m.p.applyQuaternion(g.quaternion).add(g.position); m.d.applyQuaternion(g.quaternion); } else { m.p.set(x + m.p.x * c + m.p.z * sn, y + m.p.y, z - m.p.x * sn + m.p.z * c); m.d.set(sn, 0, c); }
      const b = k * (dead ? 0.8 : 0.55 + 0.45 * s.go); m.iPos.setXYZ(nl, m.p.x, m.p.y, m.p.z); m.iDir.setXYZ(nl, m.d.x, m.d.y, m.d.z); m.iCol.setXYZ(nl, b, b * (u.team ? 0.76 : 0.9), b * (u.team ? 0.4 : 0.7)); m.iSize.setX(nl, 0.62); nl++;
    }
    if (far > 320) continue;
    // Stop the beam at the first wall so it does not come out the other side.
    let reach = dead ? 9 : REACH; for (let a = q[2] + 1; a < reach + q[2]; a += CELL * 0.5) { const X = x + sn * a, Z = z + c * a; if (X < 0 || Z < 0 || X >= SIZE || Z >= SIZE || w.solidH[cellAt(X, Z)] > 1.2) { reach = Math.max(0, a - q[2]); break; } }
    if (reach < 2) continue; const near = far < 110, pk = k * lift * (dead ? 0.7 : s.go) * (near ? 0.75 : 1), open = reach / REACH;
    for (let j = 0, i = np * PV; j < NV; j++) { const f = j / (NV - 1), a = q[2] - 0.6 + f * reach, half = q[0] + 0.7 + f * open * 5; for (let h = 0; h < NU; h++, i++) { const o = (h / (NU - 1)) * 2 - 1, X = clamp(x + sn * a + c * o * half, 0, SIZE), Z = clamp(z + c * a - sn * o * half, 0, SIZE); m.pos.setXYZ(i, X, w.ground(X, Z) + 0.24, Z); m.k.setXYZW(i, o, f, pk, dead ? side : 0); } } np++;
    if (near && reach > 4) m.near.push({ u, d: far, x: x + sn * (q[2] + reach * 0.28), z: z + c * (q[2] + reach * 0.28), r: dead ? 7 : 13, k: k * (dead ? 0.6 : s.go) });
  }
  m.lens.instanceCount = nl; m.pool.setDrawRange(0, np * (NU - 1) * (NV - 1) * 6); if (nl) { m.iPos.needsUpdate = m.iDir.needsUpdate = m.iCol.needsUpdate = m.iSize.needsUpdate = true; } if (np) m.pos.needsUpdate = m.k.needsUpdate = true;
  // Real light on hulls, walls and grass, for the few vehicles closest to the camera. One frame long, and weak enough that any gun flash outranks it.
  const n = v.quality === 'low' ? 0 : v.quality === 'medium' ? 2 : 3; if (n && m.near.length) { m.near.sort((a, b) => a.d - b.d); for (const l of m.near.slice(0, n)) { const b = l.k * (0.5 + 0.7 * dark) * (1 - smooth(80, 110, l.d)); if (b > 0.03) v.light(l.x, v.ground(l.x, l.z) + 1.7, l.z, l.r, [b, b * 0.84, b * 0.56], 0.001); } }
}

export const ext: Ext<St> = {
  id: 'headlamps', name: 'Headlamps', blurb: 'Vehicles use lamps in the dark and in bad weather. They never give away a hidden unit.',
  state: () => ({ lit: 0, peak: 0, wreck: 0, wrecks: 0 }),
  // Only counting, for the checker.
  sim: { second(w, s) { const all = worldMurk(w); let n = 0; for (const u of w.list) { const k = lamps(w, u, all); if (k === 1) n++; else if (k === 2) { s.wreck++; if (u.wreckT - w.time > WRECK_LIFE - 1) s.wrecks++; } } s.lit += n; s.peak = Math.max(s.peak, n); } },
  view: { init, frame: (v, w, _s, dt) => frame(v, w, dt), sky(k, w) { SKY.set(w, k); } },
  probe: (w, s) => ({ lampSeconds: s.lit, mostLitAtOnce: s.peak, wreckLampSeconds: s.wreck, wrecksWithALamp: s.wrecks, murkAtEnd: +worldMurk(w).toFixed(2) }),
};
