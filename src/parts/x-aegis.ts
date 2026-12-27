// The Pact's Aegis Projector: its model, the dome it raises, and what a hit on the dome looks like. The rules are in sim/world.ts.
import * as THREE from 'three';
import { clamp } from '../sim/core';
import { DOME } from '../sim/world';
import type { Ext } from '../sim/ext';
import { Geo, MAT, type Model } from '../render/kit';
import { SFX_KIT } from './a-sfx';
import type { Emitter } from '../render/fxtypes';

const P = 0x5f6468, DK = 0x43474b, OCHRE = 0xb8862e, GLOW = 0x8f9cff;
/** A hover hull with no gun: four petal emitters folded round a coil mast, capacitor banks down both sides. */
function aegis(): Model {
  const g = new Geo();
  g.mat(MAT.PAINT, P).profile([[4.3, 1.1], [3.5, 1.72], [1.3, 1.86], [-3.8, 1.86], [-4.3, 1.4], [-3.9, 0.78], [3.7, 0.72]], 0, 2.5, { inset: (z, y) => (z > 3 ? (z - 3) * 0.3 : 0) + (y < 0.85 ? 0.22 : 0) });
  g.mirror(() => { // hover pods, and the skirt that hides their fans
    g.mat(MAT.PAINT, DK).profile([[3.9, 0.7], [3.3, 1.22], [-3.5, 1.28], [-4.1, 0.8], [-3.6, 0.42], [3.4, 0.42]], 1.62, 0.9); g.mat(MAT.LIGHT, 0x7a8cff).box(1.62, 0.4, 0, 0.5, 0.05, 6.2); for (const z of [-2.7, -0.9, 0.9, 2.6]) g.mat(MAT.METAL, 0x2c2e30).cyl(1.62, 1.29, z, 0.32, 0.32, 0.08, 'y', 12).mat(MAT.PAINT, P).box(1.62, 1.33, z, 0.6, 0.03, 0.06);
    for (let i = 0; i < 5; i++) { const z = -3.3 + i * 0.62; g.mat(MAT.METAL, 0x74787a).cyl(1.06, 2.1, z, 0.22, 0.22, 0.5, 'y', 10).mat(MAT.FLAT, OCHRE).cyl(1.06, 2.2, z, 0.228, 0.228, 0.07, 'y', 10).mat(MAT.LIGHT, GLOW).cyl(1.06, 2.37, z, 0.09, 0.09, 0.05, 'y', 8); }
    g.mat(MAT.PAINT, DK).box(1.06, 1.94, -2.06, 0.62, 0.16, 3.2, { bevel: 0.04 }).mat(MAT.RUBBER, 0x1c1c1c).push(0.72, 2.06, -1.1, 0.3).cyl(0, 0, 0, 0.05, 0.05, 1.7, 'z', 6).pop();
    g.mat(MAT.LIGHT, 0xf2ecd0).box(0.8, 1.2, 4.0, 0.26, 0.09, 0.05).mat(MAT.LIGHT, 0xc02a18).box(0.95, 1.6, -4.12, 0.2, 0.08, 0.05).mat(MAT.METAL, 0x55585a).box(1.18, 1.95, 1.9, 0.05, 0.32, 1.1); });
  g.mat(MAT.PAINT, P).profile([[3.0, 1.8], [2.2, 2.5], [0.95, 2.6], [0.7, 1.8]], 0, 2.1, { inset: (_z, y) => (y > 2.1 ? 0.2 : 0) }).push(0, 2.17, 2.62, -0.72).mat(MAT.GLASS, 0x18242a); for (const x of [-0.6, 0, 0.6]) g.box(x, 0, 0.02, 0.48, 0.17, 0.05); g.pop();
  g.mat(MAT.PAINT, DK).cyl(-0.45, 2.62, 1.5, 0.3, 0.28, 0.08, 'y', 10).mat(MAT.METAL, 0x2e3032).cyl(0.72, 3.3, 1.0, 0.018, 0.01, 1.5, 'y', 5).mat(MAT.FLAT, OCHRE).box(1.27, 1.45, 1.2, 0.02, 0.16, 0.9).box(-1.27, 1.45, 1.2, 0.02, 0.16, 0.9);
  g.mat(MAT.PAINT, DK).cyl(0, 2.02, -1.3, 0.78, 0.66, 0.36, 'y', 12);
  const m = new Geo(); m.mat(MAT.METAL, 0x5c6062).cyl(0, 0.75, 0, 0.3, 0.2, 1.5, 'y', 12); for (let i = 0; i < 5; i++) m.mat(MAT.FLAT, 0x8a5a2a).cyl(0, 0.3 + i * 0.24, 0, 0.42 - i * 0.03, 0.42 - i * 0.03, 0.1, 'y', 14); m.mat(MAT.LIGHT, GLOW).sphere(0, 1.72, 0, 0.32, 0.32, 0.32, 12, 8);
  for (let i = 0; i < 4; i++) { m.push(0, 0.9, 0, 0, i * Math.PI / 2 + Math.PI / 4).push(0, 0, 0.5, 0.42).mat(MAT.PAINT, P).box(0, 0.42, 0, 0.72, 1.5, 0.1, { bevel: 0.03, taper: [0.45, 1] }).mat(MAT.PAINT, DK).box(0, 0.3, 0.07, 0.4, 1.0, 0.06, { taper: [0.5, 1] }).mat(MAT.LIGHT, GLOW).box(0, 0.44, -0.065, 0.3, 1.15, 0.02, { taper: [0.4, 1] }).pop().mat(MAT.METAL, 0x3a3c3e).box(0, -0.2, 0.36, 0.16, 0.5, 0.16).pop(); }
  return { parts: [{ name: 'hull', geo: g }, { name: 'mast', geo: m, pivot: [0, 2.2, -1.3] }] } as Model;
}
export const models: Record<string, (r: () => number) => Model> = { aegis_e: aegis };
export const fx: Record<string, Emitter[]> = {
  x_dome_hit: [{ sprite: 'spark', n: 7, life: [0.12, 0.4], size: [0.4, 0.14], speed: [8, 26], dir: 'hemi', spread: 1, drag: 2, grav: 4, color: [[0, 0xf4f2ff, 1], [0.5, 0x9ca8ff, 1], [1, 0x5a50e0, 0]], glow: 10 }, { sprite: 'flash', n: 1, life: [0.08, 0.13], size: [1.8, 3.4], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xc4ccff, 0.9], [1, 0x8090ff, 0]], glow: 6 }],
  x_dome_out: [{ sprite: 'spark', n: 90, life: [0.4, 1.5], size: [0.7, 0.2], speed: [14, 44], dir: 'hemi', spread: 1, drag: 1, grav: 9.8, radius: 20, height: 6, color: [[0, 0xffffff, 1], [0.4, 0xa0acff, 1], [1, 0x4a40c0, 0]], glow: 10 }, { sprite: 'ring', n: 1, life: [0.5, 0.55], size: [18, 46], speed: [0, 0], dir: 'up', spread: 0, floor: true, color: [[0, 0xb0bcff, 0.8], [1, 0x8090ff, 0]] }, { sprite: 'flash', n: 1, life: [0.16, 0.2], size: [30, 44], speed: [0, 0], dir: 'up', spread: 0, height: 6, color: [[0, 0xd0d6ff, 1], [1, 0x8a94ff, 0]], glow: 9 }],
};
export const budget = 3000;
const { Take, glide, ad, dec, flat, smooth, HP, BP } = SFX_KIT;
export const sounds: Record<string, (sr: number, r: () => number) => Float32Array> = {
  /** The dome: a rising chord as it goes up, glass and thunder when it bursts, a dull ring when it is struck. */
  x_dome_up: (sr, r) => { const k = new Take(sr, r, 2.2), g = (t: number) => smooth(0, 0.5, t) * (1 - smooth(1.2, 2.2, t)); for (const [f, a] of [[98, 0.8], [147, 0.5], [294.6, 0.3], [441, 0.14]]) k.osc(0, 2.2, t => f * (0.5 + 0.5 * smooth(0, 0.6, t)), t => a * g(t)); return k.noise(0, 1.6, BP, 6, t => 500 + 2600 * smooth(0, 0.7, t), t => 1.3 * g(t)).space(0.24, 1.4, 2400).out(1.3, 0.3); },
  x_dome_hit: (sr, r) => { const k = new Take(sr, r, 0.8), v = k.u(0.9, 1.12); for (const [f, a, d] of [[310, 0.7, 0.16], [517, 0.4, 0.11], [905, 0.22, 0.07]]) k.osc(0, 0.8, t => f * v * (1 + 0.012 * Math.sin(t * 90)), ad(0.002, d, a)); return k.noise(0, 0.2, BP, 2, flat(2600), ad(0.001, 0.03, 1)).space(0.2, 0.7, 2600).out(1.2, 0.1); },
  x_dome_out: (sr, r) => { const k = new Take(sr, r, 3); k.blast(0, 0.004, 1.6).osc(0, 1.6, glide(320, 34, 0.18), ad(0.003, 0.35, 1.6)).noise(0, 0.7, HP, 0.7, flat(3400), ad(0.002, 0.13, 1.3)).crackle(0.02, 1.6, t => 520 * Math.exp(-t / 0.35), dec(0.45, 0.9)); for (let i = 0; i < 7; i++) k.osc(k.u(0.02, 0.5), 0.5, flat(k.u(1400, 4200)), ad(0.001, 0.09, 0.14)); return k.space(0.34, 2, 2400).out(1.8, 0.5); },
};

const VS = `varying vec3 vN, vP, vL; void main() { vL = position; vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vN = normalize(mat3(modelMatrix) * position); gl_Position = projectionMatrix * viewMatrix * p; }`;
const FS = `varying vec3 vN, vP, vL; uniform float uT, uUp, uHp; uniform vec4 uHit[6];
float hex(vec2 p) { p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
float cell(vec2 u) { vec2 r = vec2(1.0, 1.7320508), h = r * 0.5, a = mod(u, r) - h, b = mod(u - h, r) - h; return hex(dot(a, a) < dot(b, b) ? a : b); }
void main() {
  vec3 v = normalize(cameraPosition - vP); float f = pow(1.0 - abs(dot(normalize(vN), v)), 2.4), y = normalize(vL).y;
  if (y > uUp) discard; float edge = smoothstep(uUp - 0.05, uUp, y) * step(uUp, 0.995);
  vec2 q = vec2(atan(vL.x, vL.z) * 9.55, y * 14.0); float e = smoothstep(0.42, 0.49, cell(q)), foot = smoothstep(0.1, 0.0, y), sweep = pow(0.5 + 0.5 * sin(y * 16.0 - uT * 2.6), 10.0) * 0.12, h = 0.0;
  for (int i = 0; i < 6; i++) { float d = distance(normalize(vL), uHit[i].xyz), a = uHit[i].w; h += a * (smoothstep(0.42, 0.0, d) * (0.35 + e) + smoothstep(0.05, 0.0, abs(d - (1.0 - a) * 0.7)) * 0.9); }
  vec3 c = mix(vec3(1.0, 0.28, 0.2), vec3(0.36, 0.46, 1.0), smoothstep(0.1, 0.55, uHp)); float k = f * 0.55 + e * 0.05 + sweep * (0.3 + e) + foot * 0.5 + edge * 1.6;
  gl_FragColor = vec4(c * k * (0.8 + 0.2 * sin(uT * 31.0) * (1.0 - uHp)) + vec3(0.75, 0.8, 1.2) * h * 1.5, 1.0);
}`;
interface Dome { m: THREE.Mesh; mat: THREE.ShaderMaterial; up: number; hp: number; seen: boolean; i: number }
export const ext: Ext<{ up: number; out: number }> = {
  id: 'aegis', name: 'Aegis dome', blurb: 'Draws the Pact shield dome and what hits it.',
  state: () => ({ up: 0, out: 0 }),
  sim: { on(_w, e, s) { if (e.t === 'ability' && e.id === 'dome') s.up++; if (e.t === 'domeout') s.out++; } },
  view: {
    frame(v, w, _s, dt) {
      const D: Map<number, Dome> = (v.mem.d ??= new Map());
      for (const u of w.list) {
        if (u.def.id !== 'aegis') continue; const live = u.state === 'active' && u.emp <= 0 && !!u.dome && (u.buffs.dome ?? 0) > w.time, vis = v.visual(u.id), mast = vis?.parts.mast; if (mast) mast.rotation.y = v.time * (live ? 2.6 : 0.25);
        let d = D.get(u.id); if (!d) { if (!live) continue; const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uUp: { value: 0 }, uHp: { value: 1 }, uHit: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 1, 0, 0)) } } }), m = new THREE.Mesh(new THREE.SphereGeometry(DOME.r, 56, 22, 0, Math.PI * 2, 0, Math.PI / 2), mat); m.layers.set(1); m.frustumCulled = false; m.userData.own = true; m.renderOrder = 9; v.root.add(m); D.set(u.id, d = { m, mat, up: 0, hp: 1, seen: false, i: 0 }); }
        d.up = clamp(d.up + (live ? dt * 1.5 : -dt * 3), 0, 1); d.hp = live ? (u.dome ?? 0) / DOME.hp : d.hp; const [x, , z] = v.pos(u), gy = v.ground(x, z); d.m.position.set(x, gy - 1.2, z); d.m.scale.set(1, 0.62, 1); d.m.visible = d.up > 0 && v.see(u); const q = d.mat.uniforms; q.uT.value = v.time; q.uUp.value = d.up * 1.01; q.uHp.value = d.hp; for (const h of q.uHit.value as THREE.Vector4[]) h.w = Math.max(0, h.w - dt * 2.2);
        if (live && d.m.visible && v.every(`l${u.id}`, 0.12, dt)) v.light(x, gy + 5, z, DOME.r, [0.5, 0.65, 1.7], 0.16);
      }
      for (const [i, d] of D) if (!w.units.has(i)) { v.root.remove(d.m); d.m.geometry.dispose(); d.mat.dispose(); D.delete(i); }
    },
    event(v, w, e) {
      if (e.t === 'domeout') { const u = w.units.get(e.u); if (u && v.see(u)) { v.fx('x_dome_out', u.x, v.ground(u.x, u.z) + 1, u.z, 1); v.light(u.x, v.ground(u.x, u.z) + 8, u.z, 60, [8, 10, 22], 0.4); } return; }
      if (e.t !== 'shot' && e.t !== 'boom') return; const D: Map<number, Dome> | undefined = v.mem.d; if (!D?.size) return; const tx = e.t === 'shot' ? e.tx : e.x, tz = e.t === 'shot' ? e.tz : e.z, f = e.t === 'shot' ? w.units.get(e.u) : undefined; if (e.t === 'shot' && f?.team !== 0) return;
      for (const [i, d] of D) { const u = w.units.get(i); if (!u || !d.m.visible || d.up < 0.6 || w.time - (u.domeT ?? -9) > 0.4 || Math.hypot(tx - u.x, tz - u.z) > DOME.r) continue; if (f && Math.hypot(f.x - u.x, f.z - u.z) < DOME.r) continue; const n = f ? new THREE.Vector3(f.x - u.x, 9, f.z - u.z) : new THREE.Vector3(tx - u.x, 16, tz - u.z); n.normalize(); const H = d.mat.uniforms.uHit.value as THREE.Vector4[]; d.i = (d.i + 1) % 6; H[d.i].set(n.x, n.y, n.z, 1); v.fx('x_dome_hit', u.x + n.x * DOME.r, v.ground(u.x, u.z) - 1.2 + n.y * DOME.r * 0.62, u.z + n.z * DOME.r, 1); break; }
    },
  },
  sound: { event(a, w, e) {
    if (e.t === 'ability' && e.id === 'dome') { const u = w.units.get(e.u); if (u) a.play('x_dome_up', 0.8, { x: u.x, z: u.z, ref: 90 }); } else if (e.t === 'domeout') { const u = w.units.get(e.u); if (u) a.play('x_dome_out', 1, { x: u.x, z: u.z, ref: 120 }); }
    else if (e.t === 'shot' && e.hit) { const u = w.units.get(e.tgt); if (u?.team === 1) for (const q of w.list) if (q.dome && w.time - (q.domeT ?? -9) < 0.1 && Math.hypot(q.x - u.x, q.z - u.z) < DOME.r) { a.play('x_dome_hit', 0.5, { x: q.x, z: q.z, ref: 60, gap: 0.09 }); break; } }
  } },
  hud: { tag: (w, u) => { if (u.team !== 1 || u.def.cls === 'air') return ''; if (u.dome && (u.buffs.dome ?? 0) > w.time) return `Dome ${Math.round((u.dome / DOME.hp) * 100)}%`; return w.list.some(q => q !== u && q.team === 1 && q.dome && (q.buffs.dome ?? 0) > w.time && q.state === 'active' && Math.hypot(q.x - u.x, q.z - u.z) < DOME.r) ? 'Under the dome' : ''; } },
  probe: (_w, s) => ({ domesRaised: s.up, domesBurst: s.out }),
};
