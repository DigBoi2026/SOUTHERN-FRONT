// Tyre and track marks that stay for the whole battle. Nothing here touches a fight: no rule, no tag, no sound, just what the ground remembers.
// The sim side lays short pieces of twin strip into one fixed ring of numbers, so replays and skipped time keep their marks. The view draws the ring in one call.
import * as THREE from 'three';
import { CELL, N, SIZE, cellAt, clamp, dist, wrap } from '../sim/core';
import { S, segDist, type MapData } from '../sim/maps';
import type { Ext } from '../sim/ext';
import { hovers } from '../sim/sides';
import type { Unit, World } from '../sim/world';
import type { ViewApi } from '../render/extview';

/** pieces kept, and numbers per piece: x0 z0 x1 z1 | heading0 heading1 halfGauge width | left0 right0 left1 right1 (depth 0..1) | tracked surface distance spare */
const F = 16, LOG = 4096, room = (w: World) => (w.big ? 60000 : 22000);
const LONG = 8, HIDE_NEAR = 30, HIDE_FOR = 12;
/** half the distance between the wheels or tracks, and how wide each is, in metres, read off the models */
const GEAR: Record<string, [number, number]> = { ute: [0.78, 0.26], utegun: [0.78, 0.28], uteaa: [0.95, 0.34], bushmaster: [1.04, 0.4], swarm: [1.04, 0.38], hawkei: [0.97, 0.34], nasams: [0.97, 0.34], boxer: [1.21, 0.42], m113: [1.11, 0.42], redback: [1.42, 0.52], abrams: [1.42, 0.64], m1a1: [1.42, 0.64], huntsman: [1.43, 0.52], as10: [1.43, 0.52], hercules: [1.47, 0.7] };
const TRACKED = new Set(['m113', 'huntsman', 'as10']);
/** how deep a mark goes in each surface, dry then soaked. Sealed road, concrete and railway ballast take none. */
const DEPTH: Record<number, [number, number]> = { [S.GRASS]: [0.75, 1], [S.DIRT]: [0.3, 0.95], [S.WATER]: [1, 1], [S.CROP]: [0.9, 1], [S.SAND]: [0.85, 0.95], [S.LAWN]: [0.9, 1] };
/** what a full-depth mark multiplies the ground colour by, per surface */
const TONE: [number, number, number][] = [[0.56, 0.5, 0.44], [0.66, 0.62, 0.6], [1, 1, 1], [1, 1, 1], [0.42, 0.4, 0.4], [0.58, 0.5, 0.46], [0.6, 0.55, 0.55], [1, 1, 1], [0.58, 0.52, 0.42]];

interface Pen { x: number; z: number; r: number; l: number; rt: number; open: number; ser: number; run: number; cell: number }
interface St {
  d: Float32Array; who: Int32Array; team: Uint8Array; ser: Int32Array; at: Float32Array; /** pieces ever laid */ n: number; /** places in use, next to overwrite once full, and places shells have cleared */ used: number; next: number; free: number[];
  /** pieces changed, newest last, so the view uploads only those */ log: Int32Array; logN: number;
  surf: Uint8Array; worn: Uint8Array; pens: Map<number, Pen>; m: [number, number]; torn: number;
}

/** What is really underfoot, metre by metre: the map's 4 m cells with the roads drawn over them, the same way the terrain is painted. */
function surfaces(m: MapData): Uint8Array {
  const g = new Uint8Array(SIZE * SIZE), rank = [S.DIRT, S.BALLAST, S.ASPHALT] as number[], roads = m.roads.length > 0;
  for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) { const s = m.surf[(z >> 2) * N + (x >> 2)]; g[z * SIZE + x] = s === S.BALLAST && roads ? S.DIRT : s; }
  const paint = (f: (i: number, d: number) => void, pad: number, kind?: string) => { for (const r of m.roads) if (!kind || r.kind === kind) for (let k = 1; k < r.pts.length; k++) { const a = r.pts[k - 1], b = r.pts[k], q = r.w / 2 + pad; for (let z = Math.max(0, Math.floor(Math.min(a[1], b[1]) - q)); z < Math.min(SIZE, Math.max(a[1], b[1]) + q); z++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - q)); x < Math.min(SIZE, Math.max(a[0], b[0]) + q); x++) { const d = segDist(x + 0.5, z + 0.5, a, b) - r.w / 2; if (d < pad) f(z * SIZE + x, d); } } };
  paint(i => { if (g[i] === S.ASPHALT) g[i] = S.DIRT; }, 5);
  ['dirt', 'rail', 'asphalt'].forEach((kind, k) => paint(i => { g[i] = rank[k]; }, 0.35, kind)); return g;
}
const under = (s: St, x: number, z: number) => s.surf[clamp(Math.floor(z), 0, SIZE - 1) * SIZE + clamp(Math.floor(x), 0, SIZE - 1)];
const wornAt = (x: number, z: number) => clamp(Math.floor(z / 2), 0, (SIZE / 2) - 1) * (SIZE / 2) + clamp(Math.floor(x / 2), 0, (SIZE / 2) - 1);
/** Depth of a mark here. Ground already cut up shows each new pass less, so a busy gateway goes to dark ruts and stops there. */
function depth(w: World, s: St, x: number, z: number, wear: number, k: number): number {
  const q = DEPTH[under(s, x, z)]; if (!q || w.nav.bld[cellAt(x, z)] >= 0) return 0; const v = (q[0] + (q[1] - q[0]) * w.rain) * k * wear; return v < 0.09 ? 0 : Math.min(1, v);
}
/** differs enough to need a new piece: a clear step in depth, or the edge of a road */
const step = (a: number, b: number) => Math.abs(a - b) > 0.32 || (a === 0) !== (b === 0);
/** a cleared place first, then a new one, then the oldest */
const place = (s: St) => { if (s.free.length) return s.free.pop()!; const cap = s.ser.length; if (s.used < cap) return s.used++; const i = s.next; s.next = (i + 1) % cap; return i; };
const touch = (s: St, i: number) => { s.log[s.logN++ % LOG] = i; };

function roll(w: World, s: St, u: Unit) {
  const p = s.pens.get(u.id), mv = p ? dist(p.x, p.z, u.x, u.z) : 0; if (p && mv < 0.6) return;
  const tr = u.def.cls === 'heavy' || TRACKED.has(u.def.id), g = GEAR[u.def.id] ?? [u.def.radius * 0.33, tr ? 0.55 : 0.4], c = Math.cos(u.rot) * g[0], n = Math.sin(u.rot) * g[0], cell = wornAt(u.x, u.z), wear = 0.7 ** s.worn[cell], k = tr ? 1 : 0.88;
  const l = depth(w, s, u.x - c, u.z + n, wear, k), rt = depth(w, s, u.x + c, u.z - n, wear, k);
  if (!p || mv > 9) { s.pens.set(u.id, { x: u.x, z: u.z, r: u.rot, l, rt, open: -1, ser: 0, run: 0, cell }); return; }
  if (cell !== p.cell) { if (s.worn[p.cell] < 9) s.worn[p.cell]++; p.cell = cell; }
  const d = s.d; let done = false;
  if (p.open >= 0 && s.ser[p.open] === p.ser) { // still going straight on the same ground: stretch the last piece
    const o = p.open * F, x0 = d[o], z0 = d[o + 1], L = dist(x0, z0, u.x, u.z);
    if (L < LONG && Math.abs(wrap(u.rot - d[o + 4])) < 0.16 && !step(l, d[o + 8]) && !step(rt, d[o + 9]) && Math.abs(w.ground((x0 + u.x) / 2, (z0 + u.z) / 2) - (w.ground(x0, z0) + w.ground(u.x, u.z)) / 2) < 0.09) { d[o + 2] = u.x; d[o + 3] = u.z; d[o + 5] = u.rot; d[o + 10] = l; d[o + 11] = rt; s.at[p.open] = w.time; touch(s, p.open); done = true; }
  }
  if (!done) { p.open = -1;
    if (p.l + p.rt + l + rt > 0) {
      const i = place(s), o = i * F, mx = (p.x + u.x) / 2, mz = (p.z + u.z) / 2, side = p.l + l >= p.rt + rt ? -1 : 1; let f = under(s, mx + c * side, mz - n * side); if (!DEPTH[f]) f = l + rt > p.l + p.rt ? under(s, u.x + c * side, u.z - n * side) : under(s, p.x + c * side, p.z - n * side); if (f === S.DIRT && w.rain > 0.4) f = S.WATER;
      d[o] = p.x; d[o + 1] = p.z; d[o + 2] = u.x; d[o + 3] = u.z; d[o + 4] = p.r; d[o + 5] = u.rot; d[o + 6] = g[0]; d[o + 7] = g[1]; d[o + 8] = p.l; d[o + 9] = p.rt; d[o + 10] = l; d[o + 11] = rt; d[o + 12] = tr ? 1 : 0; d[o + 13] = f; d[o + 14] = p.run % 720;
      s.who[i] = u.id; s.team[i] = u.team; s.at[i] = w.time; s.ser[i] = p.ser = ++s.n; p.open = i; touch(s, i);
    } }
  if (l + rt > 0) s.m[tr ? 1 : 0] += mv; p.run += mv; p.x = u.x; p.z = u.z; p.r = u.rot; p.l = l; p.rt = rt;
}

// ---------------------------------------------------------------- drawing
// Multiplies what is already on screen, so light, shadow, fog of war and wet ground carry through without being worked out again.
const VERT = `
attribute vec4 iP,iR,iS,iK; attribute float iVis; uniform sampler2D uHeight; uniform vec2 uMap; uniform vec3 uTone[9]; varying vec4 vA; varying vec3 vTone; varying vec2 vG;
float H(ivec2 c){ return texelFetch(uHeight,c,0).x; }
float land(vec2 p){ vec2 q=clamp(p/${CELL}.0,vec2(0.0),vec2(uMap.y-0.001)),f=fract(q); ivec2 c=ivec2(q); float b=H(c+ivec2(1,0)),d=H(c+ivec2(0,1)); if(f.x+f.y<1.0){ float a=H(c); return a+f.x*(b-a)+f.y*(d-a); } float e=H(c+ivec2(1,1)); return e+(1.0-f.x)*(d-e)+(1.0-f.y)*(b-e); }
void main(){ float t=position.z,r=t<0.5?iR.x:iR.y,w=iR.w; vec2 a=t<0.5?iS.xy:iS.zw; vec2 p=mix(iP.xy,iP.zw,t)+vec2(cos(r),-sin(r))*(position.x*iR.z+position.y*w*0.5);
 float k=(position.x<0.0?a.x:a.y)*iVis;
 vA=vec4(k,position.y,iK.z+t*length(iP.zw-iP.xy),iK.x); vTone=uTone[int(iK.y+0.5)]; vG=p; vec4 v=viewMatrix*vec4(p.x,land(p)+0.05,p.y,1.0);
 v.xyz*=1.0-min(0.3,0.35/max(length(v.xyz),0.01)); /* towards the eye: same place on screen, clear of small bumps */
 gl_Position=iVis<0.01||max(max(iS.x,iS.y),max(iS.z,iS.w))<0.01?vec4(2.0,2.0,2.0,1.0):projectionMatrix*v; }`;
const FRAG = `
varying vec4 vA; varying vec3 vTone; varying vec2 vG;
void main(){ float x=abs(vA.y),e=max(0.18,fwidth(vA.y)),body=1.0-smoothstep(1.0-e,1.0,x); float u=vA.w>0.5?vA.z/0.36:vA.z/0.2+x*0.6,fw=fwidth(u),fine=1.0-smoothstep(0.25,0.7,fw);
 float bar=abs(fract(u)-0.5)*2.0,lug=smoothstep(0.35,0.65,bar); float pat=vA.w>0.5?mix(0.8,0.55+0.5*lug,fine):mix(0.86,(0.72+0.28*smoothstep(0.1,0.5,x))*(0.85+0.2*lug),fine);
 float rough=0.86+0.14*sin(vG.x*0.83+sin(vG.y*0.61)*1.7)*sin(vG.y*0.97+1.3); gl_FragColor=vec4(mix(vec3(1.0),vTone,clamp(vA.x*body*pat*rough,0.0,1.0)),1.0); }`;
interface Mem { mesh: THREE.Mesh; buf: THREE.InstancedInterleavedBuffer; vis: THREE.InstancedBufferAttribute; ser: Int32Array; hid: number[]; cur: number; log: number; team: number }

function build(v: ViewApi, s: St): Mem {
  const g = new THREE.InstancedBufferGeometry(), P: number[] = []; for (const x of [-1, 1]) for (const z of [0, 1]) for (const y of [-1, 1]) P.push(x, y, z); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6]);
  const buf = new THREE.InstancedInterleavedBuffer(s.d, F, 1); buf.setUsage(THREE.DynamicDrawUsage); ['iP', 'iR', 'iS', 'iK'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
  const vis = new THREE.InstancedBufferAttribute(new Uint8Array(s.ser.length), 1, true); vis.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iVis', vis); g.instanceCount = 0;
  // the shared height texture of the ground, craters included, comes with the vehicle material
  const uHeight = (v.host.mat as THREE.ShaderMaterial).uniforms.uHeight ?? { value: null };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uHeight, uMap: (v.host.mat as THREE.ShaderMaterial).uniforms.uMap ?? { value: new THREE.Vector2(SIZE, N) }, uTone: { value: TONE.map(t => new THREE.Vector3(...t)) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.userData.own = true; mesh.layers.set(1); /* not in the shadow pass */ v.root.add(mesh);
  return { mesh, buf, vis, ser: new Int32Array(s.ser.length), hid: [], cur: 0, log: 0, team: 9 };
}
/** Theirs shows only on ground we can see, and never leads straight to a vehicle we cannot. */
function open(v: ViewApi, w: World, s: St, i: number): boolean {
  const u = w.units.get(s.who[i]); if (u && u.state !== 'dead' && v.see(u)) return true; const o = i * F, x = (s.d[o] + s.d[o + 2]) / 2, z = (s.d[o + 1] + s.d[o + 3]) / 2;
  return v.seeGround(x, z) && (!u || u.state === 'dead' || (w.time - s.at[i] > HIDE_FOR && dist(u.x, u.z, x, z) > HIDE_NEAR));
}
/** send every piece again: the short list of changes was lost or has grown too long */
const whole = (m: Mem) => { m.buf.clearUpdateRanges(); m.buf.addUpdateRange(0, m.ser.length * F); m.buf.needsUpdate = true; };
function frame(v: ViewApi, w: World, s: St) {
  const m = v.mem.m as Mem, V = m.vis.array as Uint8Array; let dirty = false; const n = s.used;
  const put = (i: number) => { let k = 255; if (v.team >= 0 && s.team[i] !== v.team) { const u = w.units.get(s.who[i]); if (!u || !v.see(u)) { k = 0; if (V[i] || m.ser[i] !== s.ser[i]) m.hid.push(i); } } m.ser[i] = s.ser[i]; if (V[i] !== k) { V[i] = k; dirty = true; } };
  if (m.team !== v.team || s.logN - m.log > LOG) { if (m.team !== v.team) { m.team = v.team; m.hid.length = 0; m.ser.fill(0); } for (let i = 0; i < n; i++) if (m.ser[i] !== s.ser[i]) put(i); whole(m); }
  else if (s.logN > m.log) { if (m.buf.updateRanges.length > 600) whole(m); for (let q = m.log; q < s.logN; q++) { const i = s.log[q % LOG]; put(i); m.buf.addUpdateRange(i * F, F); } m.buf.needsUpdate = true; }
  m.log = s.logN;
  for (let q = Math.min(300, m.hid.length); q > 0 && m.hid.length; q--) { if (m.cur >= m.hid.length) m.cur = 0; const i = m.hid[m.cur]; if (!V[i] && !open(v, w, s, i)) { m.cur++; continue; } if (!V[i]) { V[i] = 255; dirty = true; } m.hid[m.cur] = m.hid[m.hid.length - 1]; m.hid.pop(); }
  if (dirty) m.vis.needsUpdate = true; (m.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
}

export const ext: Ext<St> = {
  id: 'wheelmarks', name: 'Wheel and track marks', blurb: 'Vehicles mark soft ground, and the marks stay all battle.',
  state: w => ({ d: new Float32Array(room(w) * F), who: new Int32Array(room(w)), team: new Uint8Array(room(w)), ser: new Int32Array(room(w)), at: new Float32Array(room(w)), n: 0, used: 0, next: 0, free: [], log: new Int32Array(LOG), logN: 0, surf: surfaces(w.map), worn: new Uint8Array((SIZE / 2) * (SIZE / 2)), pens: new Map(), m: [0, 0], torn: 0 }),
  sim: {
    tick(w, s) { for (const u of w.list) { if ((w.tick + u.id) % 3 || (u.def.cls !== 'light' && u.def.cls !== 'heavy') || hovers(u.def) /* rides on air */) continue; if (u.state === 'active' || u.state === 'disabled' || u.state === 'leaving') roll(w, s, u); else if (s.pens.size) s.pens.delete(u.id); } },
    /** a shell hole takes the marks with it */
    on(w, e, s) { if (e.t !== 'crater') return; const d = s.d, R = e.r * 1.1, n = s.used; for (let i = 0; i < n; i++) { if (s.ser[i] < 0) continue; const o = i * F, a = d[o] - e.x, c = d[o + 1] - e.z; if (a > R + LONG || a < -R - LONG || c > R + LONG || c < -R - LONG) continue; const b = d[o + 2] - e.x, f = d[o + 3] - e.z; let hit = false; if (a * a + c * c < R * R) { d[o + 8] = d[o + 9] = 0; hit = true; } if (b * b + f * f < R * R) { d[o + 10] = d[o + 11] = 0; hit = true; } if (hit) { touch(s, i); if (d[o + 8] + d[o + 9] + d[o + 10] + d[o + 11] === 0) { s.torn++; s.ser[i] = -1; s.free.push(i); } } } },
  },
  view: { init(v, _w, s) { v.mem.m = build(v, s); }, frame(v, w, s) { frame(v, w, s); } },
  probe: (_w, s) => ({ pieces: s.n, kept: s.used - s.free.length, lostToRoom: Math.max(0, s.n - s.torn - s.used + s.free.length), triangles: s.used * 4, wheelMetres: Math.round(s.m[0]), trackMetres: Math.round(s.m[1]), tornByShells: s.torn }),
};
