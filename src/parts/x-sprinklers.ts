// The watering at Tarrin Park. Nobody turned it off: big impact sprinklers still throw long arcs over the fairways, each jet bending behind its nozzle as it turns. A shell beside one breaks the riser, and it gushes until the end of the battle.
import * as THREE from 'three';
import type { Emitter } from '../render/fxtypes';
import type { Ext } from '../sim/ext';
import { Geo, MAT } from '../render/kit';
import { LINKS } from './bigeast';
import { SFX_KIT } from './a-sfx';

const HEADS = LINKS.heads, H = HEADS.length, DROPS = 260, UP = 0.66, G = 9.81;
/** How fast water leaves a nozzle that reaches r metres. */
const speed = (r: number) => Math.sqrt((r * G) / Math.sin(2 * UP));
const SWEEP = 1.9, TURN = 26;
/** Heading of head i at time t: a slow sweep one way, a quicker one back. The shader does the same sum. */
export const heading = (i: number, t: number) => { const p = (((t / TURN + i * 0.37) % 1) + 1) % 1, q = p < 0.8 ? p / 0.8 : (1 - p) / 0.2; return i * 2.4 + (q * 2 - 1) * SWEEP; };

export const fx: Record<string, Emitter[]> = {
  x_sprink_land: [
    { sprite: 'puff', n: 1, life: [0.5, 1.1], size: [1, 3.2], speed: [0.5, 1.6], dir: 'up', spread: 0.7, drag: 1, wind: 1, floor: true, color: [[0, 0xe8f0f2, 0], [0.25, 0xe8f0f2, 0.2], [1, 0xe8f0f2, 0]] },
    { sprite: 'spark', n: 3, life: [0.18, 0.36], size: [0.09, 0.05], speed: [1.5, 3.5], dir: 'hemi', spread: 0.9, grav: 9.8, color: [[0, 0xe6f0f4, 0.8], [1, 0xe6f0f4, 0]], glow: 0.8 },
  ],
};
const { Take, ad, LP, BP } = SFX_KIT;
export const sounds: Record<string, (sr: number, r: () => number) => Float32Array> = {
  // the arm knocking the jet: a wet hiss with seven quick taps cut into it
  x_sprink_tick: (sr, r) => { const k = new Take(sr, r, 1.5); k.noise(0, 1.45, BP, 0.6, () => 1500, t => 0.35 * Math.min(1, t * 6, (1.45 - t) * 6)); for (let i = 0; i < 7; i++) k.noise(0.06 + i * 0.19, 0.06, BP, 0.8, () => 900 + 200 * r(), ad(0.001, 0.014, 1.3)).noise(0.06 + i * 0.19, 0.04, LP, 0.8, () => 700, ad(0.001, 0.01, 0.8)); return k.out(1.1, 0.05); },
};

const VS = `attribute vec4 aHead; attribute vec4 aRand; uniform float uT; uniform float uOn[${H}]; uniform float uBad[${H}]; varying float vA; varying vec2 vQ;
float head(float i,float t){ float p=fract(t/${TURN.toFixed(1)}+i*0.37); float q=p<0.8?p/0.8:(1.0-p)/0.2; return i*2.4+(q*2.0-1.0)*${SWEEP}; }
void main(){ int k=int(aRand.w+0.5); float bad=uBad[k]; float v=aHead.w; float el=mix(${UP}+(aRand.y-0.5)*0.05,1.48,bad); v*=mix(0.93+0.09*aRand.z,0.42+0.2*aRand.z,bad);
 float T=2.0*v*sin(el)/${G}+0.12; float age=fract(uT/T+aRand.x)*T; float h=mix(head(aRand.w,uT-age),aRand.y*6.283+aRand.x*40.0,bad)+(aRand.z-0.5)*0.05;
 vec3 d=vec3(sin(h)*cos(el),sin(el),cos(h)*cos(el)); float a0=max(0.0,age-0.1-0.05*aRand.y); vec3 o=aHead.xyz+vec3(0.0,1.0,0.0);
 vec3 A=o+d*v*a0-vec3(0.0,${(G / 2).toFixed(3)}*a0*a0,0.0); vec3 B=o+d*v*age-vec3(0.0,${(G / 2).toFixed(3)}*age*age,0.0);
 vec4 a=modelViewMatrix*vec4(A,1.0), b=modelViewMatrix*vec4(B,1.0); vec2 t=b.xy-a.xy; t=length(t)>1e-4?normalize(t):vec2(0.0,1.0); float w=(0.035+0.1*age/T)*(1.0+aRand.y)*max(1.0,-a.z/95.0);
 vec4 p=mix(a,b,position.y); p.xy+=vec2(-t.y,t.x)*position.x*w; float beat=0.88+0.12*sin((uT-age)*33.0+aRand.w*2.0); vA=uOn[k]*beat*(0.75-0.4*age/T)*smoothstep(0.0,0.06,age); vQ=vec2(position.x,position.y); gl_Position=projectionMatrix*p; }`;
const FS = 'uniform vec3 uC; varying float vA; varying vec2 vQ; void main(){ float f=vA*(1.0-vQ.x*vQ.x)*smoothstep(0.0,0.3,vQ.y); if(f<0.01) discard; gl_FragColor=vec4(uC,f); }';

export const ext: Ext<{ bad: number[] }> = {
  id: 'sprinklers', name: 'Golf course sprinklers', blurb: 'Long arcs of water over the fairways at Tarrin Park. A near miss breaks the pipe.',
  state: () => ({ bad: [] }),
  sim: { on(w, e, s) { if (e.t !== 'boom' || w.map.id !== 'bigeast' || e.z > 420) return; for (let i = 0; i < H; i++) if (!s.bad.includes(i) && Math.hypot(HEADS[i][0] - e.x, HEADS[i][1] - e.z) < Math.max(3, Math.min(9, e.r * 0.7))) s.bad.push(i); } },
  view: {
    init(v, w) {
      if (w.map.id !== 'bigeast') return; const n = H * DROPS, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const a = new Float32Array(n * 4), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const k = i % H, [x, z, r] = HEADS[k]; a.set([x, v.ground(x, z), z, speed(r)], i * 4); b.set([(i * 0.61803) % 1, (i * 0.7548) % 1, (i * 0.5698) % 1, k], i * 4); }
      g.setAttribute('aHead', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aRand', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n;
      const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(0.86, 0.93, 0.97) }, uOn: { value: new Array(H).fill(1) }, uBad: { value: new Array(H).fill(0) } } }), m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.own = true; m.layers.set(1); m.renderOrder = 7; v.root.add(m); v.mem.mat = mat; v.mem.water = m;
      const q = new Geo(); q.mat(MAT.METAL, 0x6d7375).cyl(0, 0.45, 0, 0.05, 0.06, 0.9, 'y', 7).mat(MAT.METAL, 0xb08a3e).cyl(0, 0.96, 0, 0.08, 0.08, 0.16, 'y', 8).box(0, 1.03, 0.14, 0.07, 0.07, 0.34, { rx: -0.55 }).box(0.09, 1.08, 0.02, 0.03, 0.05, 0.42).mat(MAT.CONCRETE, 0x9d978a).cyl(0, 0.02, 0, 0.28, 0.3, 0.08, 'y', 10);
      const heads = v.batch(q, H, true); v.root.add(heads.mesh); v.mem.heads = heads;
    },
    frame(v, w, s, dt) {
      const mat = v.mem.mat as THREE.ShaderMaterial | undefined; if (!mat) return; const c = v.cam.position, near = c.z < 620 && c.y < 520; v.mem.water.visible = near; if (!near) return; const U = mat.uniforms; U.uT.value = v.time;
      const land = c.y < 150 && v.every('land', 0.07, dt);
      for (let i = 0; i < H; i++) {
        const [x, z, r] = HEADS[i], bad = s.bad.includes(i) ? 1 : 0, y = v.ground(x, z), h = heading(i, v.time), sunk = w.pits.some(p => Math.hypot(p.x - x, p.z - z) < p.r * 1.2); U.uBad.value[i] = bad; U.uOn.value[i] = sunk ? 0 : v.seeGround(x, z) ? 0.62 : 0.26; v.mem.heads.set(i, x, y, z, h, sunk ? 0 : bad ? 0.7 : 1, bad ? 0.5 : 0, 0, 2, bad);
        if (land && !sunk && (i + v.time * 14 | 0) % 3 === 0) { const T = 2 * speed(r) * Math.sin(UP) / G, q = heading(i, v.time - T), R = bad ? 1.5 : r * (0.88 + 0.16 * Math.random()), X = x + Math.sin(q) * R, Z = z + Math.cos(q) * R; if (v.far(X, y, Z) < 170) v.fx('x_sprink_land', X, v.ground(X, Z) + 0.1, Z); }
      }
      v.mem.heads.commit(H);
    },
  },
  sound: { frame(a, w, s) { if (w.map.id !== 'bigeast') return; if ((a.mem.t ?? 0) > w.time + 2) a.mem.t = 0; if (w.time < (a.mem.t ?? 0)) return; a.mem.t = w.time + 0.5; let best = -1, d = 95; for (let i = 0; i < H; i++) { const q = a.far(HEADS[i][0], HEADS[i][1]); if (q < d) { d = q; best = i; } } if (best < 0) return; a.mem.t = w.time + 1.35; a.play('x_sprink_tick', s.bad.includes(best) ? 0.1 : 0.2, { x: HEADS[best][0], y: w.ground(HEADS[best][0], HEADS[best][1]) + 1, z: HEADS[best][1], ref: 14, rate: 0.95 + Math.random() * 0.1 }); } },
  probe: (_w, s) => ({ broken: s.bad.length }),
};
