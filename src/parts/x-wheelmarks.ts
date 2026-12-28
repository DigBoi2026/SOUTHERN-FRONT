// Tyre and track marks that stay for the whole battle. Nothing here touches a fight: no rule, no tag, no sound, just what the ground remembers.
// The sim side lays short pieces of twin strip into one fixed ring of numbers, so replays and skipped time keep their marks. The view draws the ring in one call.
import * as THREE from 'three';
import { CELL, N, SIZE, cellAt, clamp, dist, wrap } from '../sim/core';
import { S, segDist, type MapData } from '../sim/maps';
import type { Ext } from '../sim/ext';
import { hovers, WALKER } from '../sim/sides';
import { G } from '../render/shaders';
import { TREAD } from '../render/infantry';
import type { Emitter } from '../render/fxtypes';
import type { Unit, World } from '../sim/world';
import type { ViewApi } from '../render/extview';

/** pieces kept, and numbers per piece: x0 z0 x1 z1 | heading0 heading1 halfGauge width | left0 right0 left1 right1 (depth 0..1) | kind (0 tyre, 1 track, 2 hover, 3 scrub) surface distance spare */
const F = 16, LOG = 4096, room = (w: World) => (w.big ? 60000 : 22000);
const LONG = 8, HIDE_NEAR = 30, HIDE_FOR = 12;
/** half the distance between the wheels or tracks, and how wide each is, in metres, read off the models */
const GEAR: Record<string, [number, number]> = { ute: [0.78, 0.26], utegun: [0.78, 0.28], uteaa: [0.95, 0.34], bushmaster: [1.04, 0.4], swarm: [1.04, 0.38], hawkei: [0.97, 0.34], nasams: [0.97, 0.34], boxer: [1.21, 0.42], m113: [1.11, 0.42], redback: [1.42, 0.52], abrams: [1.42, 0.64], m1a1: [1.42, 0.64], huntsman: [1.43, 0.52], as10: [1.43, 0.52], hercules: [1.47, 0.7] };
const TRACKED = new Set(['m113', 'huntsman', 'as10']);
/** how deep a mark goes in each surface, dry then soaked. Sealed road, concrete and railway ballast take none. */
const DEPTH: Record<number, [number, number]> = { [S.GRASS]: [0.75, 1], [S.DIRT]: [0.3, 0.95], [S.WATER]: [1, 1], [S.CROP]: [0.9, 1], [S.SAND]: [0.85, 0.95], [S.LAWN]: [0.9, 1] };
/** what a full-depth mark multiplies the ground colour by, per surface */
const TONE: [number, number, number][] = [[0.56, 0.5, 0.44], [0.66, 0.62, 0.6], [1, 1, 1], [1, 1, 1], [0.42, 0.4, 0.4], [0.58, 0.5, 0.46], [0.6, 0.55, 0.55], [1, 1, 1], [0.58, 0.52, 0.42]];

interface Pen { x: number; z: number; r: number; l: number; rt: number; open: number; ser: number; run: number; cell: number; /** times it has turned on the spot */ spin: number }
interface St {
  d: Float32Array; who: Int32Array; team: Uint8Array; ser: Int32Array; at: Float32Array; /** pieces ever laid */ n: number; /** places in use, next to overwrite once full, and places shells have cleared */ used: number; next: number; free: number[];
  /** pieces changed, newest last, so the view uploads only those */ log: Int32Array; logN: number;
  surf: Uint8Array; worn: Uint8Array; pens: Map<number, Pen>; m: [number, number, number]; torn: number; scrubs: number;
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

/** A tracked vehicle turning on the spot tears the ground under both tracks. */
function scrub(w: World, s: St, u: Unit, p: Pen, g: [number, number]) {
  p.open = -1; p.r = u.rot; const c = Math.cos(u.rot), n = Math.sin(u.rot), h = u.def.radius * 0.62, k = 0.62 * 0.8 ** s.worn[p.cell]; if (s.worn[p.cell] < 9 && ++p.spin % 3 === 0) s.worn[p.cell]++;
  const at = (q: number, e: number) => depth(w, s, u.x + q * c * g[0] + n * e, u.z - q * n * g[0] + c * e, 1, k), a = at(-1, -h), b = at(1, -h), a1 = at(-1, h), b1 = at(1, h); if (a + b + a1 + b1 <= 0) return;
  const i = place(s), o = i * F, d = s.d; let f = under(s, u.x, u.z); if (!DEPTH[f]) f = S.DIRT; d[o] = u.x - n * h; d[o + 1] = u.z - c * h; d[o + 2] = u.x + n * h; d[o + 3] = u.z + c * h; d[o + 4] = d[o + 5] = u.rot; d[o + 6] = g[0]; d[o + 7] = g[1] * 1.15; d[o + 8] = a; d[o + 9] = b; d[o + 10] = a1; d[o + 11] = b1; d[o + 12] = 3; d[o + 13] = f; d[o + 14] = (u.id * 7 + p.spin * 3) % 97;
  s.who[i] = u.id; s.team[i] = u.team; s.at[i] = w.time; s.ser[i] = ++s.n; s.scrubs++; touch(s, i);
}
function roll(w: World, s: St, u: Unit) {
  const p = s.pens.get(u.id), mv = p ? dist(p.x, p.z, u.x, u.z) : 0, hov = hovers(u.def), tr = !hov && (u.def.cls === 'heavy' || TRACKED.has(u.def.id)), g: [number, number] = hov ? [u.def.radius * 0.26, u.def.radius * 0.54] : GEAR[u.def.id] ?? [u.def.radius * 0.33, tr ? 0.55 : 0.4];
  if (p && mv < 0.6) { if (tr && Math.abs(wrap(u.rot - p.r)) > 0.2) scrub(w, s, u, p, g); return; } if (p && hov && mv < 1.4) return;
  const c = Math.cos(u.rot) * g[0], n = Math.sin(u.rot) * g[0], cell = wornAt(u.x, u.z), wear = 0.7 ** s.worn[cell], k = hov ? 0.8 : tr ? 1 : 0.88;
  const l = depth(w, s, u.x - c, u.z + n, wear, k), rt = depth(w, s, u.x + c, u.z - n, wear, k);
  if (!p || mv > 9) { s.pens.set(u.id, { x: u.x, z: u.z, r: u.rot, l, rt, open: -1, ser: 0, run: 0, cell, spin: 0 }); return; }
  if (cell !== p.cell) { if (!hov && s.worn[p.cell] < 9) s.worn[p.cell]++; p.cell = cell; }
  const d = s.d; let done = false;
  if (p.open >= 0 && s.ser[p.open] === p.ser) { // still going straight on the same ground: stretch the last piece
    const o = p.open * F, x0 = d[o], z0 = d[o + 1], L = dist(x0, z0, u.x, u.z);
    if (L < LONG && Math.abs(wrap(u.rot - d[o + 4])) < 0.16 && !step(l, d[o + 8]) && !step(rt, d[o + 9]) && Math.abs(w.ground((x0 + u.x) / 2, (z0 + u.z) / 2) - (w.ground(x0, z0) + w.ground(u.x, u.z)) / 2) < 0.09) { d[o + 2] = u.x; d[o + 3] = u.z; d[o + 5] = u.rot; d[o + 10] = l; d[o + 11] = rt; s.at[p.open] = w.time; touch(s, p.open); done = true; }
  }
  if (!done) { p.open = -1;
    if (p.l + p.rt + l + rt > 0) {
      const i = place(s), o = i * F, mx = (p.x + u.x) / 2, mz = (p.z + u.z) / 2, side = p.l + l >= p.rt + rt ? -1 : 1; let f = under(s, mx + c * side, mz - n * side); if (!DEPTH[f]) f = l + rt > p.l + p.rt ? under(s, u.x + c * side, u.z - n * side) : under(s, p.x + c * side, p.z - n * side); if (f === S.DIRT && w.rain > 0.4) f = S.WATER;
      d[o] = p.x; d[o + 1] = p.z; d[o + 2] = u.x; d[o + 3] = u.z; d[o + 4] = p.r; d[o + 5] = u.rot; d[o + 6] = g[0]; d[o + 7] = g[1]; d[o + 8] = p.l; d[o + 9] = p.rt; d[o + 10] = l; d[o + 11] = rt; d[o + 12] = hov ? 2 : tr ? 1 : 0; d[o + 13] = f; d[o + 14] = p.run % 720;
      s.who[i] = u.id; s.team[i] = u.team; s.at[i] = w.time; s.ser[i] = p.ser = ++s.n; p.open = i; touch(s, i);
    } }
  if (l + rt > 0) s.m[hov ? 2 : tr ? 1 : 0] += mv; p.run += mv; p.x = u.x; p.z = u.z; p.r = u.rot; p.l = l; p.rt = rt;
}

// ---------------------------------------------------------------- drawing
// Multiplies what is already on screen, so light, shadow, fog of war and wet ground carry through without being worked out again. The marks
// have depth: the shader knows the shape of a rut (sunk floor, steep sides, spoil pushed up along the edges, a lug or tread pattern) and lights
// it from where the sun is, so one side of a rut is bright and the other dark. Kinds: 0 tyre, 1 track, 2 swept by a hovercraft, 3 scrubbed by a turn.
const WIDE = 1.75;
/** ground and grass pressed by something that is not a wheel or a boot: x, z, how flat */
export const PRESS: number[] = [];
export const LAND = `uniform sampler2D uHeight; uniform vec2 uMap;
float H(ivec2 c){ return texelFetch(uHeight,c,0).x; }
float land(vec2 p){ vec2 q=clamp(p/${CELL}.0,vec2(0.0),vec2(uMap.y-0.001)),f=fract(q); ivec2 c=ivec2(q); float b=H(c+ivec2(1,0)),d=H(c+ivec2(0,1)); if(f.x+f.y<1.0){ float a=H(c); return a+f.x*(b-a)+f.y*(d-a); } float e=H(c+ivec2(1,1)); return e+(1.0-f.x)*(d-e)+(1.0-f.y)*(b-e); }`;
const VERT = `
attribute vec4 iP,iR,iS,iK; attribute float iVis; uniform vec3 uTone[9]; varying vec4 vA; varying vec3 vTone; varying vec4 vG; ${LAND}
void main(){ float t=position.z,r=t<0.5?iR.x:iR.y,w=iR.w,reach=iK.x>1.5&&iK.x<2.5?1.0:${WIDE}; vec2 a=t<0.5?iS.xy:iS.zw; vec2 lat=vec2(cos(r),-sin(r)); vec2 p=mix(iP.xy,iP.zw,t)+lat*(position.x*iR.z+position.y*reach*w*0.5);
 float k=(position.x<0.0?a.x:a.y)*iVis;
 vA=vec4(k,position.y*reach,iK.z+t*length(iP.zw-iP.xy),iK.x); vTone=uTone[int(iK.y+0.5)]; vG=vec4(p,lat); vec4 v=viewMatrix*vec4(p.x,land(p)+0.05,p.y,1.0);
 v.xyz*=1.0-min(0.3,0.35/max(length(v.xyz),0.01)); /* towards the eye: same place on screen, clear of small bumps */
 gl_Position=iVis<0.01||max(max(iS.x,iS.y),max(iS.z,iS.w))<0.01?vec4(2.0,2.0,2.0,1.0):projectionMatrix*v; }`;
const NOISE = `float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;
const FRAG = `
varying vec4 vA; varying vec3 vTone; varying vec4 vG; uniform vec3 uSun; ${NOISE}
float cut(float x){ float b=(x-1.24)/0.2; return smoothstep(0.74,1.04,x)-1.0+0.6*exp(-b*b); } /* across a rut: -1 on its floor, above 0 where the spoil lies */
void main(){ float k=clamp(vA.x,0.0,1.0),n1=ns(vG.xy*2.3),n2=ns(vG.xy*7.1),fy=fwidth(vA.y),fz=fwidth(vA.z); vec3 c;
 if(vA.w>1.5&&vA.w<2.5){ /* grass and dust combed outwards by the cushion */
  float x=abs(vA.y),body=1.0-smoothstep(0.45,1.0,x+(n1-0.5)*0.35),u=vA.z*1.9+x*2.4,comb=(ns(vec2(u*2.0,x*1.3+floor(vA.z/9.0)))-0.5)*(1.0-smoothstep(0.3,0.9,fwidth(u)));
  c=vec3(1.0)+k*body*(vec3(0.10,0.085,0.03)+comb*0.42)*(0.75+0.5*n1); gl_FragColor=vec4(c,1.0); return; }
 float x=abs(vA.y)+(n1-0.5)*0.16+(n2-0.5)*0.07,floorK=1.0-smoothstep(0.8,1.02+fy,x),berm=smoothstep(0.98,1.14,x)*(1.0-smoothstep(1.3,1.72,x+(n2-0.5)*0.35)); float near=1.0-smoothstep(0.18,0.6,fy);
 float across=(cut(x+0.05)-cut(x-0.05))*10.0*sign(vA.y),along=0.0,tread=0.0,fine=0.0;
 if(vA.w<0.5){ float u=vA.z/0.27+x*0.85+(vA.y>0.0?0.5:0.0); fine=1.0-smoothstep(0.12,0.45,fz/0.27); tread=smoothstep(0.1,0.55,sin(u*6.2832))*smoothstep(0.05,0.16,x); along=cos(u*6.2832)*0.55; } /* chevrons of a mud tyre, a rib down the middle */
 else if(vA.w<1.5){ float u=vA.z/0.31; fine=1.0-smoothstep(0.12,0.45,fz/0.31); float bar=sin(u*6.2832); tread=smoothstep(-0.2,0.35,bar)*(1.0-0.75*smoothstep(0.10,0.03,x)); along=cos(u*6.2832)*0.8*(1.0-smoothstep(0.10,0.03,x)); } /* track pads in pairs, with the guide horns between them */
 else { float s=ns(vec2(vA.z*0.7,vA.y*5.0)); tread=s; along=(s-0.5)*1.5; fine=near; } /* torn sideways */
 vec2 fwd=vec2(-vG.w,vG.z); vec3 N=normalize(vec3(-(vG.zw*across*0.075+fwd*along*fine*floorK*0.5+(vec2(n2,n1)-0.5)*berm*0.9)*k,1.0).xzy); float sy=max(uSun.y,0.12);
 float lit=(0.5*sy+max(dot(N,uSun),0.0))/(1.5*sy); lit=mix(1.0,clamp(lit,0.5,1.75),mix(0.35,1.0,near));
 vec3 deep=vTone*mix(1.0,0.8+0.34*tread,fine)*(0.88+0.24*n1); c=mix(vec3(1.0),deep,floorK*k); c*=mix(vec3(1.0),mix(vec3(1.0),vTone,0.5)*(0.86+0.4*n2),berm*k*0.9);
 gl_FragColor=vec4(c*lit,1.0); }`;
/** A boot print: ball of the foot and heel, pressed in. Where the camera is too far off to see one they fade to a faint trodden line. */
const PRINTS = 9000;
const FOOT_V = `attribute vec4 iF; varying vec2 vU; varying float vK; ${LAND}
void main(){ float big=iF.w; vec2 d=vec2(sin(iF.z),cos(iF.z)),l=vec2(d.y,-d.x),p=iF.xy+(l*position.x*0.075+d*(position.y*0.17+0.05))*big; vU=position.xy; vec4 v=viewMatrix*vec4(p.x,land(p)+0.05,p.y,1.0); vK=1.0-smoothstep(45.0,120.0,-v.z); v.xyz*=1.0-min(0.3,0.33/max(length(v.xyz),0.01)); gl_Position=vK<0.01?vec4(2.0,2.0,2.0,1.0):projectionMatrix*v; }`;
const FOOT_F = `varying vec2 vU; varying float vK; void main(){ vec2 a=(vU-vec2(0.0,0.36))/vec2(0.92,0.6),b=(vU-vec2(0.0,-0.62))/vec2(0.74,0.34); float d=min(dot(a,a),dot(b,b)),in1=1.0-smoothstep(0.55,1.0,d),lip=smoothstep(0.8,1.0,d)*(1.0-smoothstep(1.0,1.5,d)); float bar=smoothstep(-0.2,0.5,sin(vU.y*22.0)); gl_FragColor=vec4(vec3(1.0)+vK*(in1*(vec3(-0.44,-0.46,-0.46)+0.14*bar)+lip*0.12),1.0); }`;
/** Which square metres of grass and crop have been pressed flat, for the grass shader. */
class Crush {
  d = new Uint8Array(SIZE * SIZE); tex: THREE.DataTexture; rows = new Map<number, [number, number]>(); private fresh = true;
  constructor() { const t = this.tex = new THREE.DataTexture(this.d, SIZE, SIZE, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; }
  dot(x: number, z: number, k: number) { const u = Math.floor(x), v = Math.floor(z); if (u < 0 || v < 0 || u >= SIZE || v >= SIZE) return; const i = v * SIZE + u; if (this.d[i] >= k) return; this.d[i] = k; const r = this.rows.get(v); if (!r) this.rows.set(v, [u, u]); else { if (u < r[0]) r[0] = u; if (u > r[1]) r[1] = u; } }
  /** both strips of a piece */
  piece(d: Float32Array, o: number) { const L = Math.hypot(d[o + 2] - d[o], d[o + 3] - d[o + 1]), n = Math.max(1, Math.ceil(L / 0.6)), hov = d[o + 12] === 2, w = d[o + 7] / 2, m = hov ? 3 : 1; for (let i = 0; i <= n; i++) { const t = i / n, x = d[o] + (d[o + 2] - d[o]) * t, z = d[o + 1] + (d[o + 3] - d[o + 1]) * t, r = t < 0.5 ? d[o + 4] : d[o + 5], c = Math.cos(r), s = Math.sin(r); for (const q of [-1, 1]) { const k = q < 0 ? (t < 0.5 ? d[o + 8] : d[o + 10]) : t < 0.5 ? d[o + 9] : d[o + 11]; if (k > 0) for (let j = -m; j <= m; j++) { const e = q * d[o + 6] + (j / m) * w; this.dot(x + c * e, z - s * e, hov ? 110 : 235); } } } }
  send() { if (!this.rows.size) return; const t = this.tex; if (!this.fresh && this.rows.size < 400) for (const [v, [a, b]] of this.rows) t.addUpdateRange(v * SIZE + a, b - a + 1); this.fresh = false; this.rows.clear(); t.needsUpdate = true; }
}
interface Mem { mesh: THREE.Mesh; buf: THREE.InstancedInterleavedBuffer; vis: THREE.InstancedBufferAttribute; ser: Int32Array; hid: number[]; cur: number; log: number; team: number; crush: Crush; foot: THREE.Mesh; fb: THREE.InstancedBufferAttribute; fn: number }

function build(v: ViewApi, s: St): Mem {
  const g = new THREE.InstancedBufferGeometry(), P: number[] = []; for (const x of [-1, 1]) for (const z of [0, 1]) for (const y of [-1, 1]) P.push(x, y, z); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6]);
  const buf = new THREE.InstancedInterleavedBuffer(s.d, F, 1); buf.setUsage(THREE.DynamicDrawUsage); ['iP', 'iR', 'iS', 'iK'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
  const vis = new THREE.InstancedBufferAttribute(new Uint8Array(s.ser.length), 1, true); vis.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iVis', vis); g.instanceCount = 0;
  // the shared height texture of the ground, craters included, comes with the vehicle material
  const uHeight = (v.host.mat as THREE.ShaderMaterial).uniforms.uHeight ?? { value: null };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uHeight, uMap: (v.host.mat as THREE.ShaderMaterial).uniforms.uMap ?? { value: new THREE.Vector2(SIZE, N) }, uSun: G.uSun, uTone: { value: TONE.map(t => new THREE.Vector3(...t)) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.userData.own = true; mesh.layers.set(1); /* not in the shadow pass */ v.root.add(mesh);
  const fg = new THREE.InstancedBufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); fg.setIndex([0, 1, 2, 1, 3, 2]); const fb = new THREE.InstancedBufferAttribute(new Float32Array(PRINTS * 4), 4); fb.setUsage(THREE.DynamicDrawUsage); fg.setAttribute('iF', fb); fg.instanceCount = 0;
  const fm = mat.clone(); fm.vertexShader = FOOT_V; fm.fragmentShader = FOOT_F; fm.uniforms = { uHeight, uMap: mat.uniforms.uMap }; const foot = new THREE.Mesh(fg, fm); foot.frustumCulled = false; foot.renderOrder = 1; foot.userData.own = true; foot.layers.set(1); v.root.add(foot);
  const crush = new Crush(); G.uCrush.value = crush.tex; TREAD.length = 0;
  return { crush, foot, fb, fn: 0, mesh, buf, vis, ser: new Int32Array(s.ser.length), hid: [], cur: 0, log: 0, team: 9 };
}
/** Theirs shows only on ground we can see, and never leads straight to a vehicle we cannot. */
function open(v: ViewApi, w: World, s: St, i: number): boolean {
  const u = w.units.get(s.who[i]); if (u && u.state !== 'dead' && v.see(u)) return true; const o = i * F, x = (s.d[o] + s.d[o + 2]) / 2, z = (s.d[o + 1] + s.d[o + 3]) / 2;
  return v.seeGround(x, z) && (!u || u.state === 'dead' || (w.time - s.at[i] > HIDE_FOR && dist(u.x, u.z, x, z) > HIDE_NEAR));
}
/** send every piece again: the short list of changes was lost or has grown too long */
const whole = (m: Mem) => { m.buf.clearUpdateRanges(); m.buf.addUpdateRange(0, m.ser.length * F); m.buf.needsUpdate = true; };
function frame(v: ViewApi, w: World, s: St, dt: number) {
  const m = v.mem.m as Mem, V = m.vis.array as Uint8Array; let dirty = false; const n = s.used;
  const put = (i: number) => { let k = 255; if (v.team >= 0 && s.team[i] !== v.team) { const u = w.units.get(s.who[i]); if (!u || !v.see(u)) { k = 0; if (V[i] || m.ser[i] !== s.ser[i]) m.hid.push(i); } } m.ser[i] = s.ser[i]; if (k) m.crush.piece(s.d, i * F); if (V[i] !== k) { V[i] = k; dirty = true; } };
  if (m.team !== v.team || s.logN - m.log > LOG) { if (m.team !== v.team) { m.team = v.team; m.hid.length = 0; m.ser.fill(0); } for (let i = 0; i < n; i++) if (m.ser[i] !== s.ser[i]) put(i); whole(m); }
  else if (s.logN > m.log) { if (m.buf.updateRanges.length > 600) whole(m); for (let q = m.log; q < s.logN; q++) { const i = s.log[q % LOG]; put(i); m.buf.addUpdateRange(i * F, F); } m.buf.needsUpdate = true; }
  m.log = s.logN;
  for (let q = Math.min(300, m.hid.length); q > 0 && m.hid.length; q--) { if (m.cur >= m.hid.length) m.cur = 0; const i = m.hid[m.cur]; if (!V[i] && !open(v, w, s, i)) { m.cur++; continue; } if (!V[i]) { V[i] = 255; dirty = true; m.crush.piece(s.d, i * F); } m.hid[m.cur] = m.hid[m.hid.length - 1]; m.hid.pop(); }
  if (dirty) m.vis.needsUpdate = true; (m.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
  // boots: x, z, heading, size for every foot put down since the last frame
  const T = TREAD, P = m.fb.array as Float32Array; if (T.length) { for (let i = 0; i < T.length; i += 4) { if (!DEPTH[under(s, T[i], T[i + 1])] || w.nav.bld[cellAt(T[i], T[i + 1])] >= 0) continue; const k = m.fn++ % PRINTS; P.set([T[i], T[i + 1], T[i + 2], T[i + 3]], k * 4); m.fb.addUpdateRange(k * 4, 4); m.crush.dot(T[i], T[i + 1], 95); } T.length = 0; m.fb.needsUpdate = true; (m.foot.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.min(PRINTS, m.fn); }
  for (let i = 0; i < PRESS.length; i += 3) m.crush.dot(PRESS[i], PRESS[i + 1], PRESS[i + 2]); PRESS.length = 0;
  m.crush.send();
  if (w.rain < 0.4 || v.quality !== 'low') for (const u of w.list) { if (u.state !== 'active' || Math.abs(u.speed) < 3.5 || (u.def.cls !== 'light' && u.def.cls !== 'heavy') || hovers(u.def) || u.def.id === WALKER || !v.see(u) || v.far(u.x, u.y, u.z) > 170 || !v.every('clod' + u.id, 0.12, dt)) continue; const tr = u.def.cls === 'heavy' || TRACKED.has(u.def.id), g = GEAR[u.def.id] ?? [u.def.radius * 0.33, 0.5], q = Math.random() < 0.5 ? -1 : 1, c = Math.cos(u.rot), n1 = Math.sin(u.rot), x = u.x + q * c * g[0] - n1 * u.def.radius * 0.85, z = u.z - q * n1 * g[0] - c * u.def.radius * 0.85; if (DEPTH[under(s, x, z)]) v.fx(w.rain > 0.4 || under(s, x, z) === S.WATER ? 'x_mud' : 'x_clod', x, v.ground(x, z) + 0.25, z, tr ? 1 : 0.6, [-n1, 0.8, -c]); }
}

export const fx: Record<string, Emitter[]> = {
  x_clod: [{ sprite: 'debris', n: 4, life: [0.35, 0.8], size: [0.07, 0.17], speed: [2, 5], dir: 'fwd', spread: 0.45, grav: 9, color: [[0, 0x5a452e, 1], [1, 0x6b5638, 1]] }],
  x_mud: [{ sprite: 'debris', n: 6, life: [0.4, 0.9], size: [0.07, 0.19], speed: [2.5, 6], dir: 'fwd', spread: 0.5, grav: 9, color: [[0, 0x2e2318, 1], [1, 0x3a2d1e, 1]] }],
};
export const ext: Ext<St> = {
  id: 'wheelmarks', name: 'Wheel and track marks', blurb: 'Vehicles mark soft ground, and the marks stay all battle.',
  state: w => ({ d: new Float32Array(room(w) * F), who: new Int32Array(room(w)), team: new Uint8Array(room(w)), ser: new Int32Array(room(w)), at: new Float32Array(room(w)), n: 0, used: 0, next: 0, free: [], log: new Int32Array(LOG), logN: 0, surf: surfaces(w.map), worn: new Uint8Array((SIZE / 2) * (SIZE / 2)), pens: new Map(), m: [0, 0, 0], torn: 0, scrubs: 0 }),
  sim: {
    tick(w, s) { for (const u of w.list) { if ((w.tick + u.id) % 3 || (u.def.cls !== 'light' && u.def.cls !== 'heavy') || u.def.id === WALKER) continue; if (u.state === 'active' || u.state === 'disabled' || u.state === 'leaving') roll(w, s, u); else if (s.pens.size) s.pens.delete(u.id); } },
    /** a shell hole takes the marks with it */
    on(w, e, s) { if (e.t !== 'crater') return; const d = s.d, R = e.r * 1.1, n = s.used; for (let i = 0; i < n; i++) { if (s.ser[i] < 0) continue; const o = i * F, a = d[o] - e.x, c = d[o + 1] - e.z; if (a > R + LONG || a < -R - LONG || c > R + LONG || c < -R - LONG) continue; const b = d[o + 2] - e.x, f = d[o + 3] - e.z; let hit = false; if (a * a + c * c < R * R) { d[o + 8] = d[o + 9] = 0; hit = true; } if (b * b + f * f < R * R) { d[o + 10] = d[o + 11] = 0; hit = true; } if (hit) { touch(s, i); if (d[o + 8] + d[o + 9] + d[o + 10] + d[o + 11] === 0) { s.torn++; s.ser[i] = -1; s.free.push(i); } } } },
  },
  view: { init(v, _w, s) { v.mem.m = build(v, s); }, frame(v, w, s, dt) { frame(v, w, s, dt); } },
  probe: (_w, s) => ({ pieces: s.n, kept: s.used - s.free.length, lostToRoom: Math.max(0, s.n - s.torn - s.used + s.free.length), triangles: s.used * 4, wheelMetres: Math.round(s.m[0]), trackMetres: Math.round(s.m[1]), sweptMetres: Math.round(s.m[2]), turnsOnTheSpot: s.scrubs, tornByShells: s.torn }),
};
