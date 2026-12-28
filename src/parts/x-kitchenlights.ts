// Kitchen lights. At dusk and at night the houses are lived in: a warm kitchen window, a television, a shop sign left on.
// The building shader already lights about half the panes, all on one switch (uPower). This draws the same panes again from the same
// GLSL, so it can hold a street alight a few seconds after the grid drops, or darken one house that has been hit, without ever disagreeing with it.
// Looks only: nothing here changes a fight.
import { MAT, type BuildingModel, type Geo } from '../render/kit';
import { Rng, cellAt } from '../sim/core';
import type { Building, World } from '../sim/world';
import type { Ext } from '../sim/ext';
import type { ViewApi } from '../render/extview';
import { BUILDING_GLSL } from './s-building';
import { buildings as houses } from './b-houses';
import { buildings as shops } from './b-shops';
import { buildings as city } from './b-city';
import { buildings as civic } from './b-civic';
import { buildings as school } from './b-school';
import { buildings as sheds } from './b-sheds';
import { buildings as brewery } from './b-brewery';
import { buildings as chippy } from './b-chippy';
import { buildings as stadium } from './b-stadium';
import { buildings as gym } from './b-gym';
import { buildings as club } from './b-club';

type Make = (s: { w: number; d: number; h: number }, r: () => number) => BuildingModel;
const MAKE: Record<string, Make> = { ...houses, ...shops, ...city, ...civic, ...school, ...sheds, ...brewery, ...chippy, ...stadium, ...gym, ...club };
interface St { /** when the grid went, -1 while it is up */ off: number; /** where it failed: the substation, or the blast */ x: number; z: number; /** when each building lost its own supply, -1 if it has not */ out: number[]; hits: number }

const STREET = 45, WAVE = 0.75, DIE = 1.7;
/** Seconds after the grid drops that this building's street goes: the dark walks outward from the substation a block at a time. */
const delay = (s: St, b: Building) => { const gx = Math.floor(b.x / STREET), gz = Math.floor(b.z / STREET), n = Math.floor(Math.hypot((gx + 0.5) * STREET - s.x, (gz + 0.5) * STREET - s.z) / STREET); return 0.4 + Math.min(11, n) * WAVE + ((gx * 7 + gz * 13) % 5) * 0.12; };
/** A supply failing: sag, catch, sag, then the filament cools. t in seconds since it began. */
const dying = (t: number) => (t < 0 ? 1 : t < 0.3 ? 0.4 : t < 0.42 ? 0.08 : t < 0.85 ? 0.75 : t < 1 ? 0.12 : t < DIE ? 0.4 * (1 - (t - 1) / (DIE - 1)) ** 2 : 0);
const lit = (w: World, s: St, i: number) => { const b = w.buildings[i]; if (b.dead) return 0; let k = 1; if (s.out[i] >= 0) k = dying((w.time - s.out[i]) * 0.6); if (s.off >= 0 && k > 0) k = Math.min(k, dying(w.time - s.off - delay(s, b))); return k; };

const VERT = `attribute vec3 aLp,aLn,aCol; attribute vec4 aB; attribute vec2 aP; uniform sampler2D uState; uniform float uCount;
varying vec3 vWp,vLp,vLn,vC; varying vec2 vUv,vP; varying vec4 vB; varying vec2 vS;
void main(){ vLp=aLp; vLn=aLn; vC=aCol; vUv=uv; vP=aP; vB=aB; vec4 st=texture2D(uState,vec2((aB.x+0.5)/uCount,0.5)); vS=st.xy; vWp=position; gl_Position=st.z>0.5?vec4(2.0,2.0,2.0,1.0):projectionMatrix*viewMatrix*vec4(position,1.0); }`;
// vB: building, seed, height, kind. vS: supply 0..1, damage. Output is premultiplied: rgb is added, alpha hides the glass underneath.
const FRAG = `varying vec3 vWp,vLp,vLn,vC; varying vec2 vUv,vP; varying vec4 vB; varying vec2 vS;
uniform vec3 uCam; uniform vec2 uMap; uniform float uTime,uNight,uPower,uFow,uGridUp; uniform sampler2D uVis;
${BUILDING_GLSL.replace(/^\s*(precision|#version|#extension).*$/gm, '')}
float kl_fow(){ if(uFow<=0.0) return 1.0; vec2 u=vWp.xz/uMap.x; if(u.x<0.0||u.y<0.0||u.x>1.0||u.y>1.0) return 1.0-uFow; vec2 k=texture2D(uVis,u).xy; return mix(0.5*(1.0-uFow)*k.y,1.0,k.x); } // nothing shows on ground never seen
vec3 kl_tv(float id){ float tk=uTime*2.3+id*60.0,i=floor(tk),fl=mix(bd_h1(i),bd_h1(i+1.0),smoothstep(0.7,1.0,fract(tk))); return mix(vec3(0.14,0.30,0.82),vec3(0.42,0.62,0.95),bd_h1(i+31.0))*(0.4+0.8*fl); }
void main(){
  int kind=int(vB.w+0.5); float want=vS.x*mix(1.0,uPower,uGridUp),fow=kl_fow(),vd=length(uCam-vWp);
  vec3 c=vec3(0.0); float a=0.0;
  if(kind==0){ if(abs(want-uPower)<0.004) discard;     // an ordinary pane: only the difference from what the building shader shows
    BdSurf g=bd_surface(15,vC,vUv,vLp,vLn,vB.y,vS.y,uNight,uTime,min(vd,900.0));
    float d=want-uPower,on=step(0.002,dot(g.emissive,vec3(1.0)));
    if(d>0.0) c=g.emissive*d; else a=on*0.9*clamp(-d/max(uPower,0.01),0.0,1.0);
  } else if(kind==1||kind==2){                       // the kitchen, or the room with the television
    float cur=smoothstep(0.66,0.74,abs(vP.x)),fall=0.62+0.38*(1.0-smoothstep(-0.6,1.0,abs(vP.x*0.7)+vP.y*0.2));
    vec3 warm=mix(vec3(1.0,0.50,0.16),vec3(1.0,0.70,0.36),bd_h1(vB.y*77.0))*1.35*fall*mix(1.0,0.5,cur);
    vec3 tv=kl_tv(vB.y)*1.15*(1.0-0.75*smoothstep(0.1,1.3,length(vP+vec2(0.0,0.3))));
    c=(kind==1?warm:tv)*want*smoothstep(0.0,0.3,uNight); a=0.92*max(want,uPower);
  } else if(kind==3){ c=vC*want*0.95*uNight;         // painted signs with a tube behind them
  } else { float e=(1.0-vP.y)*(1.0-vP.y)*smoothstep(0.0,0.12,vP.y+0.04)*(1.0-smoothstep(0.1,1.0,abs(vP.x))); // light on the ground outside
    c=(kind==5?kl_tv(vB.y):vC)*e*want*0.2*uNight; }
  if(kind<4&&vS.y>0.35&&bd_solid(vLp,vB.z,vB.y,vS.y,vB.z+40.0)<0.0) discard;
  gl_FragColor=vec4(c*fow,a*fow); }`;

interface Pane { v: number; x: number; y: number; z: number; nx: number; nz: number; hw: number; hh: number }
/** Glass and high signs picked out of a building's own model, so every glow sits exactly on something that is there. */
function read(g: Geo, trade: boolean) {
  const P = g.pos, glass: number[] = [], signs: number[] = [], panes: Pane[] = [];
  for (let t = 0; t < g.mats.length; t += 3) {
    if (g.mats[t] === MAT.SIGN && trade) { if (Math.min(P[t * 3 + 1], P[t * 3 + 4], P[t * 3 + 7]) > 2.2) signs.push(t); continue; }
    if (g.mats[t] !== MAT.WINDOW) continue; glass.push(t);
    if (t + 3 >= g.mats.length || g.mats[t + 3] !== MAT.WINDOW) continue; let same = true; for (let k = 0; k < 3; k++) if (Math.abs(P[t * 3 + k] - P[(t + 3) * 3 + k]) > 1e-4) same = false; if (!same) continue;
    const nx = g.nor[t * 3], nz = g.nor[t * 3 + 2]; if (Math.hypot(nx, nz) < 0.98) continue;
    let y0 = 1e9, y1 = -1e9, u0 = 1e9, u1 = -1e9, sx = 0, sz = 0; for (let i = t; i < t + 6; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], u = x * nz - z * nx; y0 = Math.min(y0, y); y1 = Math.max(y1, y); u0 = Math.min(u0, u); u1 = Math.max(u1, u); sx += x / 6; sz += z / 6; }
    const p = { v: t, x: sx, y: (y0 + y1) / 2, z: sz, nx, nz, hw: (u1 - u0) / 2, hh: (y1 - y0) / 2 }; if (p.y > 1 && p.y < 2.9 && p.hw > 0.4 && p.hh > 0.35) panes.push(p);
  }
  return { g, glass, signs, panes };
}

function build(v: ViewApi, w: World) {
  const pos: number[] = [], lp: number[] = [], ln: number[] = [], uv: number[] = [], col: number[] = [], aB: number[] = [], aP: number[] = [], cache = new Map<string, ReturnType<typeof read>>();
  for (const b of w.buildings) {
    const fn = MAKE[b.kind]; if (!fn || b.kind === 'substation') continue; const vr = b.seed % 5, key = `${b.kind}|${b.w}|${b.d}|${b.h}|${vr}`, trade = b.kind === 'shop' || b.kind === 'pub' || b.kind === 'servo' || b.kind === 'brewery' || b.kind === 'chippy' || b.kind === 'stadium' || b.kind === 'gym', home = b.kind === 'house' || b.kind === 'house2' || b.kind === 'flats' || b.kind === 'pub';
    let m = cache.get(key); if (!m) { const r = new Rng(vr * 7919 + b.kind.length * 31 + 5); m = read(fn({ w: b.w, d: b.d, h: b.h }, () => r.next()).geo, trade); cache.set(key, m); }
    const [ew, ed] = b.rot % 2 ? [b.d, b.w] : [b.w, b.d]; let y = 1e9; for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) y = Math.min(y, v.ground(b.x + (sx * ew) / 2, b.z + (sz * ed) / 2)); y = Math.max(y, v.ground(b.x, b.z) - 0.8) + 0.02; // the same seat the game gives it
    const a = (b.rot * Math.PI) / 2, C = Math.cos(a), S = Math.sin(a), g = m.g, seed = (b.seed % 1000) / 1000, r = new Rng(b.seed * 31 + b.id);
    const vert = (i: number, kind: number, px: number, py: number) => { const x = g.pos[i * 3], q = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2], nx = g.nor[i * 3], ny = g.nor[i * 3 + 1], nz = g.nor[i * 3 + 2], o = 0.012, X = x + nx * o, Z = z + nz * o; pos.push(b.x + X * C + Z * S, y + q + ny * o, b.z - X * S + Z * C); lp.push(x, q, z); ln.push(nx, ny, nz); uv.push(g.uvs[i * 2], g.uvs[i * 2 + 1]); col.push(g.col[i * 3], g.col[i * 3 + 1], g.col[i * 3 + 2]); aB.push(b.id, seed, b.h, kind); aP.push(px, py); };
    /** Light lying on the ground outside: from a wall at local x,z facing nx,nz, half width hw, reaching L metres. */
    const pool = (x: number, z: number, nx: number, nz: number, hw: number, L: number, kind: number, c: [number, number, number]) => {
      const at = (i: number, j: number): [number, number, number, number, number] => { const s = i / 2 - 1, t = j / 4, W = hw * (1 + t), X = x + nx * (0.15 + t * L) + nz * s * W, Z = z + nz * (0.15 + t * L) - nx * s * W, wx = b.x + X * C + Z * S, wz = b.z - X * S + Z * C; return [wx, v.ground(wx, wz) + 0.14, wz, s, t]; };
      const mid = at(2, 2), q = w.nav.bld[cellAt(mid[0], mid[2])]; if (q >= 0 && q !== b.id) return; // it would fall on the neighbour's wall
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (const [p, k] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const e = at(i + p, j + k); pos.push(e[0], e[1], e[2]); lp.push(0, 0, 0); ln.push(0, 1, 0); uv.push(0, 0); col.push(...c); aB.push(b.id, seed, b.h, kind); aP.push(e[3], e[4]); }
    };
    const mine = new Map<number, number>();
    if (home && m.panes.length) {
      const pick = (kind: number) => { const p = m!.panes[r.int(m!.panes.length)]; if (mine.has(p.v)) return; mine.set(p.v, kind); mine.set(p.v + 3, kind); pool(p.x, p.z, p.nx, p.nz, p.hw * 1.15, kind === 2 ? 3.6 : 4.6, kind + 3, [1, 0.58, 0.24]); for (let i = p.v; i < p.v + 6; i++) vert(i, kind, ((g.pos[i * 3] - p.x) * p.nz - (g.pos[i * 3 + 2] - p.z) * p.nx) / p.hw, (g.pos[i * 3 + 1] - p.y) / p.hh); };
      if (r.chance(0.72)) pick(1); if (r.chance(b.kind === 'pub' ? 0.9 : 0.34)) pick(2); if (b.kind === 'flats') { pick(1); if (r.chance(0.6)) pick(2); }
    }
    for (const t of m.glass) if (!mine.has(t)) for (let i = t; i < t + 3; i++) vert(i, 0, 0, 0);
    if (trade && (r.chance(0.8) || b.kind === 'chippy' || b.kind === 'gym' /* open late */)) { for (const t of m.signs) for (let i = t; i < t + 3; i++) vert(i, 3, 0, 0); if (m.signs.length && (b.kind === 'shop' || b.kind === 'chippy' || b.kind === 'gym')) { const i = m.signs[0] * 3; pool(0, b.d / 2 + 0.3, 0, 1, b.w * 0.42, 5.5, 4, [0.55 + g.col[i] * 0.45, 0.46 + g.col[i + 1] * 0.45, 0.32 + g.col[i + 2] * 0.45]); } }
  }
  return { pos, lp, ln, uv, col, aB, aP };
}

export const _shader = [VERT, FRAG];
export const ext: Ext<St> = {
  id: 'kitchenlights', name: 'Kitchen lights', blurb: 'Homes and shops glow after dark, and go out street by street when the power fails.',
  state: w => ({ off: w.powered ? -1 : -999, x: 320, z: 320, out: w.buildings.map(() => -1), hits: 0 }),
  sim: {
    on(w, e, s) {
      if (e.t === 'bhit') { const b = w.buildings[e.b]; if (s.out[e.b] < 0 && b.hp < b.max * 0.78) { s.out[e.b] = w.time; s.hits++; } }
      else if (e.t === 'collapse') { const b = w.buildings[e.b]; if (b.kind === 'substation' && s.off < 0) { s.x = b.x; s.z = b.z; } }
      else if (e.t === 'boom' && e.size === 'nuke' && s.off < 0) { s.x = e.x; s.z = e.z; }
      else if (e.t === 'power') s.off = e.on ? -1 : w.time;
    },
  },
  view: {
    init(v, w) {
      const t = w.map.env.time; if ((t !== 'dusk' && t !== 'night') || !w.buildings.length) return;
      const T = v.THREE, q = build(v, w), n = w.buildings.length; if (!q.pos.length) return; const g = new T.BufferGeometry(), at = (k: string, d: number[], z: number) => g.setAttribute(k, new T.Float32BufferAttribute(d, z));
      at('position', q.pos, 3); at('aLp', q.lp, 3); at('aLn', q.ln, 3); at('uv', q.uv, 2); at('aCol', q.col, 3); at('aB', q.aB, 4); at('aP', q.aP, 2);
      const data = new Float32Array(n * 4), tex = new T.DataTexture(data, n, 1, T.RGBAFormat, T.FloatType); tex.minFilter = tex.magFilter = T.NearestFilter; tex.needsUpdate = true;
      const own = (v.host.bmat as InstanceType<typeof T.ShaderMaterial>).uniforms ?? {}, share = (k: string, d: unknown) => own[k] ?? { value: d }; // the building material's own clock, night and power
      const mat = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uCam: share('uCam', new T.Vector3()), uMap: share('uMap', new T.Vector2(640, 160)), uTime: share('uTime', 0), uNight: share('uNight', 0), uPower: share('uPower', 1), uFow: share('uFow', 0), uVis: share('uVis', null), uState: { value: tex }, uCount: { value: n }, uGridUp: { value: 1 } }, transparent: true, depthWrite: false, side: T.DoubleSide, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
      const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.layers.set(1); mesh.userData.own = true; g.addEventListener('dispose', () => { mat.dispose(); tex.dispose(); }); v.root.add(mesh); v.mem.k = { data, tex, mat, mesh };
    },
    frame(v, w, s, dt) {
      const k = v.mem.k as { data: Float32Array; tex: { needsUpdate: boolean }; mat: { uniforms: Record<string, { value: number }> }; mesh: { visible: boolean } } | undefined; if (!k) return; let moved = false, any = false;
      for (let i = 0; i < w.buildings.length; i++) { const b = w.buildings[i], a = lit(w, s, i), d = b.dead ? 0.8 : 1 - b.hp / b.max, was = k.data[i * 4 + 1], dm = Math.abs(d - was) < 0.002 ? was : was + (d - was) * Math.min(1, dt * 4); if (a > 0) any = true; if (k.data[i * 4] !== Math.fround(a) || dm !== was || (b.dead && !k.data[i * 4 + 2])) { k.data[i * 4] = a; k.data[i * 4 + 1] = dm; k.data[i * 4 + 2] = b.dead ? 1 : 0; moved = true; } }
      k.mat.uniforms.uGridUp.value = w.powered ? 1 : 0; k.mesh.visible = any || w.powered; if (moved) k.tex.needsUpdate = true;
    },
  },
  probe(w, s) { let on = 0, wave = 0, last = 0; w.buildings.forEach((b, i) => { if (b.kind === 'substation') return; if (lit(w, s, i) > 0) on++; else if (!b.dead && s.out[i] < 0) wave++; if (s.off >= 0) last = Math.max(last, delay(s, b) + DIE); }); return { afterDark: w.map.env.time === 'dusk' || w.map.env.time === 'night' ? 1 : 0, buildingsStillOn: on, darkFromHits: s.hits, darkFromGrid: wave, gridFailedAt: Math.round(s.off), secondsToLastStreet: +last.toFixed(1) }; },
};
