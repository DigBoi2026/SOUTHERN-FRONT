// What the player can only guess at. Sounds from out of sight: a soft pulse over the ground, a small sign and one word, fading over nine seconds and never an exact spot.
// Enemies seen before: a dim outline where they were last seen and how long ago, gone once that place has been looked at and found empty.
// Drawing only. Nothing here says more than w.heard and u.ghost do: a unit that dies or climbs aboard something out of sight leaves its mark where it was.
import * as THREE from 'three';
import type { Ext } from '../sim/ext';
import type { Heard, World } from '../sim/world';
import type { HudApi } from '../ui/exttypes';
import type { ViewApi } from '../render/extview';
import { SIZE, clamp, dist, smooth } from '../sim/core';
import { DECISIONS } from '../decisions';
import { shaderMat } from '../render/shaders';

const LIFE = 9, /** seconds an old place takes to give way to a newer one */ GIVE = 1.4, MAX = 48, WORD = { engine: 'Engines', rotor: 'Rotors', guns: 'Gunfire' } as const, REACH = { engine: 34, rotor: 46, guns: 42 } as const;
/** One sound at one rough place. end: when a newer place for the same source took over. */
export interface Pulse { id: number; x: number; z: number; t: number; k: Heard['k']; end: number }
/** Keeps the list of pulses in step with what this side hears now. */
export function follow(L: Pulse[], H: readonly Heard[], now: number): Pulse[] {
  for (const q of H) { let same = false; for (const p of L) if (p.id === q.id && p.end === Infinity) { if (p.t === q.t) same = true; else p.end = now; } if (!same) L.push({ id: q.id, x: q.x, z: q.z, t: q.t, k: q.k, end: Infinity }); }
  return L.filter(p => now - p.t < LIFE && now - p.end < GIVE && now >= p.t - 0.5);
}
/** 0..1: quickly in, slowly out over nine seconds. */
export const loud = (p: Pulse, now: number) => smooth(-0.1, 0.5, now - p.t) * (1 - clamp((now - p.t) / LIFE, 0, 1)) * (p.end === Infinity ? 1 : 1 - clamp((now - p.end) / GIVE, 0, 1));

// ---------------------------------------------------------------- the pulse on the ground
function disc(): THREE.InstancedBufferGeometry { const g = new THREE.InstancedBufferGeometry(), P: number[] = [], ix: number[] = [], A = 28, R = 6; for (let r = 0; r <= R; r++) for (let a = 0; a <= A; a++) P.push(Math.cos(a / A * Math.PI * 2) * r / R, 0, Math.sin(a / A * Math.PI * 2) * r / R); for (let r = 0; r < R; r++) for (let a = 0; a < A; a++) { const i = r * (A + 1) + a, j = i + A + 1; ix.push(i, i + 1, j, i + 1, j + 1, j); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); const at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', at); g.instanceCount = 0; return g; }
// iP: x, z, radius, strength. The edge wanders and there is no centre to aim at, only a slow swell moving outward.
const pulseMat = () => shaderMat(`attribute vec4 iP; uniform vec2 uMap; uniform sampler2D uHeight; varying vec2 vQ; varying vec2 vG; varying float vK; void main(){ vec2 p=iP.xy+position.xz*iP.z; vQ=position.xz; vG=p; vK=iP.w; vec2 q=clamp(p/4.0,vec2(0.0),vec2(uMap.y)); float y=texture2D(uHeight,(q+0.5)/(uMap.y+1.0)).x; vec4 v=viewMatrix*vec4(p.x,y+0.6,p.y,1.0); v.xyz*=1.0-min(0.2,2.0/max(length(v.xyz),0.01)); gl_Position=projectionMatrix*v; }`,
  `varying vec2 vQ; varying vec2 vG; varying float vK; uniform vec3 uAmb,uSunCol; uniform float uTime; void main(){ float n=sin(vG.x*0.11+uTime*0.5)*sin(vG.y*0.13-uTime*0.4)+0.5*sin(vG.x*0.23-vG.y*0.19+uTime*0.7); float d=length(vQ)*(1.0+0.12*n); float edge=1.0-smoothstep(0.25,1.0,d); float ph=fract(uTime*0.42),w=(d-ph)/0.2; float a=vK*edge*(0.08+0.2*exp(-w*w)*(1.0-ph)); float l=0.12+0.5*dot(uAmb,vec3(0.3333))+0.12*dot(uSunCol,vec3(0.3333)); gl_FragColor=vec4(vec3(1.0,0.66,0.40)*l*a*1.5,a*0.75); }`,
  {}, { transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide });
function pulses(v: ViewApi, w: World) {
  const m = v.mem.mesh as THREE.Mesh, g = m.geometry as THREE.InstancedBufferGeometry, L = v.mem.L = v.team < 0 ? [] : follow(v.mem.L as Pulse[], w.heard[v.team as 0 | 1], w.time), at = g.attributes.iP as THREE.InstancedBufferAttribute; let n = 0;
  for (const p of L) { const k = loud(p, w.time); if (k < 0.01 || n >= MAX) continue; at.setXYZW(n++, p.x, p.z, REACH[p.k], k); } g.instanceCount = n; m.visible = n > 0; if (n) at.needsUpdate = true;
}

// ---------------------------------------------------------------- signs and words
type Shape = 'inf' | 'air' | 'veh';
/** An enemy the player has lost sight of. */
export interface Last { x: number; z: number; t: number; s: Shape; /** seconds its place has been in sight without it */ look: number }
interface Mem { L: Pulse[]; G: Map<number, Last>; /** marks already found empty: the time of the sighting that was cleared */ off: Map<number, number>; t: number }
export const KEEP = 60, LOOK = 1.2;
/** Brings the last known places up to date. sees: may the player see this ground now? */
export function recall(w: World, team: 0 | 1, m: Pick<Mem, 'G' | 'off'>, dt: number) {
  const G = m.G; for (const u of w.list) {
    if (u.team === team || u.def.fort || !u.ghost) continue; if (u.seenT > w.time) { G.delete(u.id); continue; } if (u.state === 'dead' || u.state === 'embarked') continue; // not told: an old mark simply stays
    const g = u.ghost, o = G.get(u.id); if (o ? o.t === g.t : m.off.get(u.id) === g.t || w.time - g.t > KEEP) continue; G.set(u.id, { x: g.x, z: g.z, t: g.t, s: u.def.cls === 'inf' ? 'inf' : u.def.cls === 'air' ? 'air' : 'veh', look: 0 });
  }
  for (const [id, q] of G) { q.look = w.visibleCell(team, q.x, q.z) ? q.look + dt : 0; if (q.look > LOOK || w.time - q.t > KEEP) { m.off.set(id, q.t); G.delete(id); } }
}
export const ago = (s: number) => (s < 10 ? `${Math.max(1, Math.round(s))} s ago` : `${Math.round(s / 5) * 5} s ago`);
function outline(c: CanvasRenderingContext2D, s: Shape, x: number, y: number) { c.beginPath(); if (s === 'inf') c.arc(x, y, 13, 0, 6.2832); else if (s === 'air') { c.moveTo(x, y - 15); c.lineTo(x + 15, y + 11); c.lineTo(x - 15, y + 11); c.closePath(); } else { c.moveTo(x - 15, y - 7); c.lineTo(x - 9, y - 13); c.lineTo(x + 9, y - 13); c.lineTo(x + 15, y - 7); c.lineTo(x + 15, y + 12); c.lineTo(x - 15, y + 12); c.closePath(); } }
/** Small plain signs: a hull on wheels, rotor blades, a muzzle burst. */
function sign(c: CanvasRenderingContext2D, k: Heard['k'], x: number, y: number) {
  c.beginPath(); if (k === 'engine') { c.moveTo(x - 9, y + 2); c.lineTo(x - 7, y - 3); c.lineTo(x + 5, y - 3); c.lineTo(x + 9, y + 2); c.closePath(); for (const q of [-5, 0, 5]) { c.moveTo(x + q + 2, y + 5); c.arc(x + q, y + 5, 2, 0, 6.2832); } }
  else if (k === 'rotor') { c.moveTo(x - 9, y - 4); c.lineTo(x + 9, y + 4); c.moveTo(x + 9, y - 4); c.lineTo(x - 9, y + 4); c.moveTo(x + 2, y); c.arc(x, y, 2, 0, 6.2832); }
  else for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 6 : 9; c.moveTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
}
function draw(h: HudApi, w: World, dt: number) {
  const m = h.mem as Mem; m.L ??= []; m.G ??= new Map(); m.off ??= new Map(); if (h.team < 0) return; const T = h.team as 0 | 1, now = w.time, c = h.c; m.L = follow(m.L, w.heard[T], now); recall(w, T, m, Math.min(1, Math.max(0, now - (m.t ?? now)))); m.t = now; void dt; if (h.mapOpen) return;
  const put: [number, number][] = [], free = (x: number, y: number, r: number) => !(y < 80 && Math.abs(x - h.W / 2) < 290) && !(y < 130 && x > h.W - 210) && !put.some(p => Math.abs(p[0] - x) < r && Math.abs(p[1] - y) < r * 0.6);
  // sounds close together of one kind share a word, at the middle of them
  const done = new Set<Pulse>(); for (const p of m.L) { if (done.has(p) || p.end !== Infinity) continue; let x = 0, z = 0, k = 0, s = 0; for (const q of m.L) if (q.k === p.k && !done.has(q) && dist(p.x, p.z, q.x, q.z) < 80) { const a = loud(q, now) + 1e-3; done.add(q); x += q.x * a; z += q.z * a; s += a; k = Math.max(k, a); } x /= s; z /= s; if (k < 0.04) continue;
    const o = h.project(x, w.ground(clamp(x, 0, SIZE), clamp(z, 0, SIZE)) + 5, z); if (!o.ok || !free(o.x, o.y, 54)) continue; const { x: X, y: Y } = o; put.push([X, Y]); c.globalAlpha = 0.85 * Math.min(1, k * 1.5); c.lineCap = 'round'; sign(c, p.k, X, Y - 9); c.lineWidth = 4; c.strokeStyle = 'rgba(10,11,8,.6)'; c.stroke(); c.lineWidth = 1.7; c.strokeStyle = '#ffcfa8'; c.stroke(); c.textAlign = 'center'; h.text(WORD[p.k], X, Y + 12, '#ffcfa8', 14); }
  // last known places, freshest first
  if (DECISIONS.fog === 'hidden') { c.globalAlpha = 1; return; } for (const q of [...m.G.values()].sort((a, b) => b.t - a.t)) { const age = now - q.t; if (age < 0.4) continue; const o = h.project(q.x, w.ground(q.x, q.z) + 3, q.z); if (!o.ok) continue; const { x: X, y: Y } = o; if (!free(X, Y, 0)) continue; const a = (0.72 - 0.42 * age / KEEP) * smooth(0.4, 1.2, age) * (1 - q.look / LOOK * 0.8); c.globalAlpha = a; c.setLineDash([4, 3]); outline(c, q.s, X, Y); c.lineWidth = 3.4; c.strokeStyle = 'rgba(10,11,8,.55)'; c.stroke(); c.lineWidth = 1.5; c.strokeStyle = h.them; c.stroke(); c.setLineDash([]); if (age > 3 && free(X, Y + 26, 44)) { put.push([X, Y + 26]); c.globalAlpha = Math.min(1, a * 1.3); c.textAlign = 'center'; h.text(ago(age), X, Y + 27, '#e9c3ac', 13); } } c.globalAlpha = 1;
}

interface St { /** sounds heard by each side, and seconds with a last known place on the map */ n: [number, number]; ghosts: number; most: number }
export const ext: Ext<St> = {
  id: 'heard', name: 'Heard and last seen', blurb: 'Rough marks for engines, rotors and gunfire, and where enemies were last seen.',
  state: () => ({ n: [0, 0], ghosts: 0, most: 0 }),
  sim: { second(w, s) { for (const T of [0, 1] as const) for (const q of w.heard[T]) if (w.time - q.t < 1) s.n[T]++; s.most = Math.max(s.most, w.heard[0].length, w.heard[1].length); if (w.list.some(u => u.ghost && u.state !== 'dead' && u.seenT <= w.time && w.time - u.ghost.t < KEEP)) s.ghosts++; } },
  view: {
    init(v) { const m = new THREE.Mesh(disc(), pulseMat()); m.frustumCulled = false; m.userData.own = true; m.visible = false; m.renderOrder = 8; m.layers.set(1); /* not in the shadow maps */ v.root.add(m); v.mem.mesh = m; v.mem.L = []; },
    frame(v, w) { pulses(v, w); },
  },
  hud: { draw: (h, w, _s, dt) => draw(h, w, dt) },
  probe: (_w, s) => ({ heardByUs: s.n[0], heardByThem: s.n[1], mostAtOnce: s.most, secondsWithLastSeen: s.ghosts }),
};
