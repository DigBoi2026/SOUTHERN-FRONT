// The Light Brigade, as it looks and sounds. Nothing glows that would not: the air bends, the dust runs the wrong way, there is a crack like a door slamming on the sky, and the grass is burnt where they stood and where they land.
import * as THREE from 'three';
import type { Emitter } from '../render/fxtypes';
import type { Ext } from '../sim/ext';
import type { ViewApi } from '../render/extview';
import { clamp } from '../sim/core';
import { SUPPORT } from '../sim/units';
import { BRIGADE } from '../sim/brigade';
import { SFX_KIT } from './a-sfx';

export const fx: Record<string, Emitter[]> = {
  x_brig_pull: [
    { sprite: 'dust', n: 2, life: [0.5, 0.95], size: [3.4, 1], speed: [13, 24], dir: 'fwd', spread: 0.08, drag: 0.3, floor: true, earth: 0.75, color: [[0, 0xb8a888, 0], [0.3, 0xc8b898, 0.95], [1, 0xa89878, 0]] },
    { sprite: 'debris', n: 2, life: [0.5, 0.9], size: [0.42, 0.25], speed: [14, 26], dir: 'fwd', spread: 0.12, grav: -1.5, spin: 9, earth: 0.7, color: [[0, 0x4a3f2e, 1], [0.8, 0x4a3f2e, 1], [1, 0x4a3f2e, 0]] },
  ],
  x_brig_slam: [
    { sprite: 'ring', n: 1, life: [0.24, 0.3], size: [3, 36], speed: [0, 0], dir: 'up', spread: 0, floor: true, color: [[0, 0xe6e2d6, 0.55], [1, 0xe6e2d6, 0]] },
    { sprite: 'flash', n: 1, life: [0.06, 0.09], size: [7, 11], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xeaf2ff, 0.8], [1, 0x8fa4c0, 0]], glow: 5 },
    { sprite: 'dust', n: 30, life: [1.8, 4.4], size: [2, 8.5], speed: [12, 30], dir: 'disc', spread: 0.16, drag: 2.2, wind: 0.6, floor: true, earth: 0.75, color: [[0, 0xb8a27a, 0.35], [0.1, 0xb8a27a, 0.9], [1, 0xc8b894, 0]] },
    { sprite: 'debris', n: 26, life: [1.2, 2.4], size: [0.32, 0.32], speed: [7, 20], dir: 'hemi', spread: 0.8, grav: 9.8, spin: 9, earth: 0.8, color: [[0, 0x4a3c2c, 1], [0.85, 0x4a3c2c, 1], [1, 0x4a3c2c, 0]] },
  ],
  x_brig_gone: [
    { sprite: 'dust', n: 9, life: [0.8, 1.8], size: [1.2, 3.8], speed: [1, 4], dir: 'up', spread: 0.6, drag: 1.5, wind: 0.6, earth: 0.7, color: [[0, 0xb8a888, 0], [0.15, 0xb8a888, 0.75], [1, 0xc4b69a, 0]] },
    { sprite: 'spark', n: 6, life: [0.15, 0.4], size: [0.3, 0.1], speed: [4, 12], dir: 'hemi', spread: 0.9, grav: 9.8, bounce: 0.3, color: [[0, 0xffffff, 1], [0.4, 0xcfe0ff, 0.9], [1, 0x6078a0, 0]], glow: 7 },
  ],
  x_brig_land: [
    { sprite: 'dust', n: 14, life: [1.2, 2.8], size: [1.2, 5], speed: [6, 15], dir: 'disc', spread: 0.2, drag: 2.4, wind: 0.6, floor: true, earth: 0.75, color: [[0, 0xb8a27a, 0.4], [0.12, 0xb8a27a, 0.9], [1, 0xc8b894, 0]] },
    { sprite: 'spark', n: 10, life: [0.2, 0.5], size: [0.34, 0.1], speed: [6, 16], dir: 'hemi', spread: 0.9, grav: 9.8, bounce: 0.4, color: [[0, 0xffffff, 1], [0.4, 0xcfe0ff, 0.9], [1, 0x6078a0, 0]], glow: 8 },
    { sprite: 'puff', n: 4, life: [0.8, 1.8], size: [1.4, 4], speed: [1, 4], dir: 'up', spread: 0.5, grav: -0.5, drag: 1, wind: 1, color: [[0, 0xe4e6e4, 0], [0.15, 0xe4e6e4, 0.45], [1, 0xe4e6e4, 0]] },
  ],
  x_brig_smoulder: [{ sprite: 'puff', n: 1, life: [1.8, 3.6], size: [0.6, 3], speed: [0.6, 1.6], dir: 'up', spread: 0.3, grav: -0.5, drag: 0.5, wind: 1, color: [[0, 0x8c8a84, 0], [0.2, 0x8c8a84, 0.32], [1, 0xa8a6a0, 0]] }],
};
const { Take, glide, ad, flat, smooth, LP, BP } = SFX_KIT;
export const sounds: Record<string, (sr: number, r: () => number) => Float32Array> = {
  // the air going the wrong way: wind and grit climbing out of nothing, then cut dead
  x_brig_draw: (sr, r) => { const k = new Take(sr, r, 3), g = (t: number) => (t / 2.95) ** 2.6; return k.noise(0, 2.96, LP, 0.9, t => 110 + 520 * g(t), t => 2.2 * g(t)).noise(0, 2.96, BP, 0.7, t => 500 + 1900 * g(t), t => 1.1 * g(t) * (0.7 + 0.3 * Math.sin(t * t * 40))).osc(0, 2.96, t => 31 + 24 * g(t), t => 0.9 * g(t)).grit(0.6, 2.3, t => 20 + 190 * g(t), t => 0.35 * g(t), 700, 4200, 0.001, 0.005).out(1.7, 0.03); },
  // and the slam as it shuts: one crack, a thump you feel, earth coming down
  x_brig_slam: (sr, r) => { const k = new Take(sr, r, 3.4), v = k.u(0.95, 1.05); return k.blast(0, 0.0016, 1.6).blast(0.011, 0.007, 1.3).noise(0, 0.5, LP, 0.8, glide(4200, 170, 0.05), ad(0.001, 0.1, 2.4)).osc(0.002, 1.4, glide(92 * v, 27, 0.09), ad(0.003, 0.3, 2)).noise(0.03, 2.6, LP, 0.9, glide(420, 80, 0.4), ad(0.05, 0.5, 1.1)).grit(0.12, 1.5, ad(0.05, 0.4, 170), ad(0.05, 0.4, 0.4), 500, 3600, 0.002, 0.008).echo([[0.19, 0.26, 800], [0.47, 0.18, 450], [0.93, 0.1, 280]]).space(0.24, 1.9, 1000, 1.3).out(2.6, 0.5); },
};

/** Air that bends: a thin skin seen only at its edge, streaked and unsteady. */
const VS = 'varying vec3 vN; varying vec3 vP; varying vec3 vO; void main(){ vO=position; vec4 p=modelViewMatrix*vec4(position,1.0); vP=p.xyz; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*p; }';
const FS = 'uniform float uK; uniform float uT; varying vec3 vN; varying vec3 vP; varying vec3 vO; void main(){ float e=1.0-abs(dot(normalize(vN),normalize(-vP))); float a=atan(vO.x,vO.z); float s=0.6+0.25*sin(a*23.0+uT*9.0+vO.y*7.0)+0.15*sin(a*57.0-uT*17.0); float w=0.5+0.5*sin(vO.y*26.0-uT*14.0+sin(a*5.0)*1.6); float f=(0.16+0.5*pow(e,1.6))*s*(0.45+0.55*w)*uK*smoothstep(0.0,0.05,vO.y); gl_FragColor=vec4(vec3(2.1,2.3,2.5)*f,f); }';
interface Skin { m: THREE.Mesh; mat: THREE.ShaderMaterial }
const GEO = () => new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2);
const make = (v: ViewApi): Skin => { const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uT: { value: 0 } } }), m = new THREE.Mesh(v.mem.geo, mat); m.layers.set(1); m.frustumCulled = false; m.userData.own = true; m.renderOrder = 9; m.visible = false; v.root.add(m); return { m, mat }; };

export const ext: Ext<{ rides: number; moved: number }> = {
  id: 'brigade', name: 'The Light Brigade', blurb: 'Moves a circle of Australian troops anywhere on the map, scattered on landing.',
  state: () => ({ rides: 0, moved: 0 }),
  sim: { on(w, e, s) { if (e.t === 'jump') s.moved++; else if (e.t === 'strike' && w.strikes.find(q => q.id === e.s)?.kind === 'brigade') s.rides++; } },
  view: {
    init(v) { v.mem.geo = GEO(); v.mem.skins = [make(v), make(v), make(v), make(v)]; v.mem.hot = []; },
    frame(v, w, _s, dt) {
      const S: Skin[] = v.mem.skins; let n = 0; const R = SUPPORT.brigade.radius;
      for (const s of w.strikes) {
        if (s.kind !== 'brigade') continue; const left = s.t - w.time; if (left < -0.4) continue; const own = v.team < 0 || v.team === s.team, k = clamp(1 - left / SUPPORT.brigade.delay, 0, 1);
        for (const [i, x, z] of [[0, s.x, s.z], [1, s.x2, s.z2]] as const) {
          if (!own && !v.seeGround(x, z)) continue; const y = v.ground(x, z), wake = i ? clamp(1 - left / 1.5, 0, 1) : k, r = i ? 4 + (BRIGADE.outer - 4) * wake * wake : R * (1.12 - 0.5 * k * k);
          if (own && left > 0) v.ring(x, z, i ? BRIGADE.outer : R, 0.7, [0.75, 0.85, 0.8, 0.8], i ? 6 : 0);
          if (wake <= 0) continue; const q = S[n++]; if (q) { q.m.visible = true; q.m.position.set(x, y - 0.4, z); const g = left > 0 ? 1 : 1 - left * 2.4; q.m.scale.set(r * g, r * 0.62 * g, r * g); q.mat.uniforms.uK.value = (left > 0 ? 0.12 + 0.75 * wake * wake : 0.9 * Math.max(0, 1 + left / 0.4)); q.mat.uniforms.uT.value = v.time; }
          if (left > 0 && v.every(`br${s.id}${i}`, 0.05 - 0.028 * wake, dt)) for (let j = 0; j < 3; j++) { const a = Math.random() * 6.283, d = R * (0.75 + 0.6 * Math.random()), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, t = a + Math.PI + 0.35; v.fx('x_brig_pull', px, v.ground(px, pz) + 0.3, pz, 0.8 + wake * 0.7, [Math.sin(t), 0.06, Math.cos(t)]); }
          if (left > 0 && left < 1.6) v.shake(0.22 * wake * Math.max(0, 1 - v.far(x, y, z) / 260));
        }
      }
      for (; n < S.length; n++) S[n].m.visible = false;
      const H: { x: number; z: number; t: number }[] = v.mem.hot; for (let i = H.length - 1; i >= 0; i--) { const h = H[i]; if (v.time - h.t > 9) { H.splice(i, 1); continue; } if (v.every('bh' + i, 0.45, dt) && v.seeGround(h.x, h.z)) v.fx('x_brig_smoulder', h.x + (Math.random() - 0.5) * 3, v.ground(h.x, h.z) + 0.2, h.z + (Math.random() - 0.5) * 3, 1); }
    },
    event(v, w, e) {
      if (e.t !== 'jump') return; const u = w.units.get(e.u), own = v.team < 0 || u?.team === v.team, s = w.strikes.find(q => q.kind === 'brigade' && Math.abs(q.t - w.time) < 1);
      if (s && v.mem.last !== s.id) { v.mem.last = s.id; for (const [x, z] of [[s.x, s.z], [s.x2, s.z2]]) { if (!own && !v.seeGround(x, z)) continue; const y = v.ground(x, z); v.fx('x_brig_slam', x, y + 0.4, z, 1); v.light(x, y + 5, z, 60, [7, 8, 10], 0.12); v.smash(x, z, 5); v.shake(0.8 * Math.max(0, 1 - v.far(x, y, z) / 300)); } }
      for (const [x, z, id] of [[e.x0, e.z0, 'x_brig_gone'], [e.x, e.z, 'x_brig_land']] as const) { if (!own && !v.seeGround(x, z)) continue; v.fx(id, x, v.ground(x, z) + 0.4, z, 1); v.splat(x, z, 3.6, 0.85, 0.35); v.mem.hot.push({ x, z, t: v.time }); if (v.mem.hot.length > 24) v.mem.hot.shift(); }
    },
  },
  sound: { event(a, w, e) {
    if (e.t !== 'strike') return; const s = w.strikes.find(q => q.id === e.s); if (s?.kind !== 'brigade') return; const d = Math.max(0, s.t - w.time);
    for (const [x, z, g] of [[s.x, s.z, 0.9], [s.x2, s.z2, 1]]) { a.play('x_brig_draw', 0.75 * g, { x, z, ref: 110, delay: Math.max(0, d - 2.95) }); a.play('x_brig_slam', g, { x, z, ref: 170, delay: d }); }
  } },
  probe: (_w, s) => ({ rides: s.rides, moved: s.moved }),
};
