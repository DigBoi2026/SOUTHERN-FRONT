// What steered fire looks and sounds like: the orbital lance, a gunship's homing salvo, drop pods and the repair swarm. The rules are in sim/guided.ts.
import * as THREE from 'three';
import { Geo, MAT } from '../render/kit';
import type { Emitter } from '../render/fxtypes';
import type { Ext } from '../sim/ext';
import type { ViewApi } from '../render/extview';
import { clamp, lerp } from '../sim/core';
import type { Strike, World } from '../sim/world';
import { LANCE, PODS, SALVO, podAt, steerable } from '../sim/guided';
import { SFX_KIT } from './a-sfx';
import { FRAMES } from '../render/airframe';

const dart = () => new Geo().mat(MAT.PAINT, 0x5d6150).cyl(0, 0, 0, 0.13, 0.13, 1.9, 'z', 10).mat(MAT.GLASS, 0x15191c).sphere(0, 0, 0.98, 0.13, 0.13, 0.16, 10, 6).mat(MAT.METAL, 0x8a8a84).box(0, 0, -0.75, 0.62, 0.03, 0.3).box(0, 0, -0.75, 0.03, 0.62, 0.3).box(0, 0, 0.35, 0.44, 0.02, 0.2).box(0, 0, 0.35, 0.02, 0.44, 0.2).mat(MAT.LIGHT, 0xffd8a0).cyl(0, 0, -1, 0.1, 0.1, 0.06, 'z', 8);
/** An armoured shell the height of a room, doors blown flat once it is down. */
const pod = () => { const g = new Geo(); g.mat(MAT.PAINT, 0x4b5054).cyl(0, 2.1, 0, 0.95, 1.35, 3.2, 'y', 8).mat(MAT.METAL, 0x2b2d2f).cyl(0, 0.35, 0, 1.4, 0.7, 0.7, 'y', 8).mat(MAT.PAINT, 0x5f6468).cyl(0, 3.95, 0, 0.45, 0.95, 0.6, 'y', 8).mat(MAT.LIGHT, 0xff6a2a); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.push(0, 0, 0, 0, a).mat(MAT.LIGHT, 0xb070ff).box(0, 2.2, 1.2, 0.14, 1.7, 0.08).mat(MAT.METAL, 0x3a3c3e).box(0.85, 1.6, 0.85, 0.3, 2.6, 0.3, { bevel: 0.05 }).pop(); } return g; };
const mite = () => new Geo().mat(MAT.PAINT, 0x54595d).sphere(0, 0, 0, 0.28, 0.16, 0.34, 8, 5).mat(MAT.LIGHT, 0x7affc8).sphere(0, -0.08, 0.2, 0.1, 0.1, 0.1, 6, 4).mat(MAT.METAL, 0x2c2e30).box(0, 0.04, 0, 0.9, 0.03, 0.1).box(0, 0.04, 0, 0.1, 0.03, 0.9);
export const budget = 2600;
export const models = { x_guided_dart: () => ({ parts: [{ name: 'hull', geo: dart() }] }), x_guided_pod: () => ({ parts: [{ name: 'hull', geo: pod() }] }), x_guided_mite: () => ({ parts: [{ name: 'hull', geo: mite() }] }) };
export const fx: Record<string, Emitter[]> = {
  x_lance_hit: [
    { sprite: 'fire', n: 3, life: [0.5, 1.1], size: [1.6, 4.4], speed: [3, 11], dir: 'hemi', spread: 0.9, grav: -4, drag: 1.4, wind: 0.6, soot: 0.8, color: [[0, 0xffffff, 1], [0.3, 0xe89cff, 0.9], [1, 0x6a2a90, 0]], glow: 9 },
    { sprite: 'spark', n: 16, life: [0.3, 1], size: [0.6, 0.2], speed: [14, 40], dir: 'hemi', spread: 0.8, grav: 9.8, bounce: 0.4, color: [[0, 0xffffff, 1], [0.4, 0xd890ff, 1], [1, 0x7030c0, 0]], glow: 12 },
    { sprite: 'puff', n: 3, life: [2.2, 5], size: [2, 7.5], speed: [2, 7], dir: 'up', spread: 0.5, grav: -1.2, drag: 1, wind: 1, color: [[0, 0x2a2428, 0], [0.12, 0x2a2428, 0.75], [1, 0x6a6268, 0]] },
  ],
  x_pod_hit: [
    { sprite: 'dust', n: 34, life: [1.4, 3.4], size: [1.8, 7], speed: [14, 32], dir: 'disc', spread: 0.2, drag: 2.6, wind: 0.5, floor: true, earth: 0.7, color: [[0, 0xb8a27a, 0.4], [0.1, 0xb8a27a, 1], [1, 0xc8b894, 0]] },
    { sprite: 'debris', n: 30, life: [1.6, 3], size: [0.4, 0.4], speed: [10, 28], dir: 'hemi', spread: 0.8, grav: 9.8, spin: 9, earth: 0.8, color: [[0, 0x4a3c2c, 1], [0.85, 0x4a3c2c, 1], [1, 0x4a3c2c, 0]] },
    { sprite: 'ring', n: 1, life: [0.3, 0.36], size: [2, 17], speed: [0, 0], dir: 'up', spread: 0, floor: true, color: [[0, 0xe8dcc0, 0.6], [1, 0xe8dcc0, 0]] },
    { sprite: 'flash', n: 1, life: [0.1, 0.14], size: [7, 10], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffffff, 1], [1, 0xff8040, 0]], glow: 14 },
  ],
  x_pod_burn: [{ sprite: 'fire', n: 3, life: [0.15, 0.35], size: [1.7, 0.6], speed: [4, 12], dir: 'up', spread: 0.3, color: [[0, 0xffffff, 1], [0.4, 0xffa040, 0.9], [1, 0xc03808, 0]], glow: 12 }],
  x_weld: [{ sprite: 'spark', n: 7, life: [0.15, 0.5], size: [0.34, 0.1], speed: [3, 11], dir: 'hemi', spread: 1, grav: 9.8, bounce: 0.4, color: [[0, 0xffffff, 1], [0.4, 0x8affd8, 1], [1, 0x20a070, 0]], glow: 12 }],
};
const { Take, dec, glide, ad, flat, smooth, LP, BP, rag, mass, slam, clank } = SFX_KIT;
export const sounds: Record<string, (sr: number, r: () => number) => Float32Array> = {
  x_pod_fall: (sr, r) => { const k = new Take(sr, r, 1.6), g = (t: number) => smooth(0, 1.45, t) ** 2, w = rag(k, 1.6, 30, 0.4); mass(k, 0, 1.55, flat(720), t => 0.5 * g(t) * w(t), 0.5); mass(k, 0, 1.55, flat(270), t => g(t) * w(t)); return k.noise(0, 1.55, LP, 0.8, flat(130), t => 2.4 * g(t)).out(1.3, 0.05); },
  x_pod_hit: (sr, r) => { const k = new Take(sr, r, 2.6); k.blast(0, 0.006, 1.6); slam(k, 0, 2, 40, 0.2); clank(k, 0.006, 0.8, 0.5, 3); clank(k, 0.24, 0.3, 0.6, 2.4); mass(k, 0.5, 0.6, flat(900), ad(0.03, 0.13, 0.16), 0.5); return k.grit(0.05, 1.2, dec(0.3, 110), dec(0.3, 0.3), 220, 1200, 0.001, 0.005).echo([[0.19, 0.2, 620]]).space(0.26, 1.7, 900, 1.3).out(1.6, 0.3); },
  x_mites: (sr, r) => { const k = new Take(sr, r, 3), g = (t: number) => smooth(0, 0.4, t) * (1 - smooth(2.2, 3, t)); for (let i = 0; i < 9; i++) { const t = 0.3 + i * 0.24 + k.u(-0.05, 0.05); k.blast(t, 0.002, 0.5).osc(t, 0.14, glide(150, 62, 0.03), ad(0.002, 0.035, 0.7)).noise(t + 0.03, 0.18, BP, 0.8, glide(1500, 500, 0.06), ad(0.01, 0.05, 0.6)); } return k.crackle(0.3, 2.3, () => 60, t => 0.5 * g(t), 0.0007).noise(0, 3, LP, 0.8, flat(240), t => 0.8 * g(t) * (0.7 + 0.3 * Math.sin(t * 46))).noise(0, 3, BP, 0.7, flat(900), t => 0.25 * g(t)).out(1.4, 0.3); /* clamps, presses and a cutting arc */ },
};

const beamMat = (c: number, a: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(4), transparent: true, opacity: a, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
interface Ray { root: THREE.Group; core: THREE.Mesh; skin: THREE.Mesh }
const ray = (v: ViewApi): Ray => { const geo = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); geo.translate(0, 0.5, 0); const root = new THREE.Group(), core = new THREE.Mesh(geo, beamMat(0xf4d8ff, 0.95)), skin = new THREE.Mesh(geo, beamMat(0x9a40ff, 0.34)); core.frustumCulled = skin.frustumCulled = false; root.add(core, skin); v.root.add(root); return { root, core, skin }; };
const UP = new THREE.Vector3(0, 1, 0), LEAN = new THREE.Vector3(26, 700, 40).normalize(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
const mine = (v: ViewApi, s: Strike) => v.team < 0 || s.team === v.team;

function lance(v: ViewApi, w: World, s: Strike, dt: number) {
  const R: Map<number, Ray> = v.mem.rays, g = s.g!, t = w.time - s.t; let q = R.get(s.id); if (!q) R.set(s.id, (q = ray(v))); const y = v.ground(g.x, g.z), on = t >= -2.5 && t <= LANCE.secs && (mine(v, s) || v.seeGround(g.x, g.z)); q.root.visible = on; if (!on) return;
  const hot = t >= 0, k = hot ? Math.min(1, t * 5) * Math.min(1, (LANCE.secs - t) * 4) : 0, f = 0.88 + 0.12 * Math.sin(v.time * 47) + Math.random() * 0.1; q.root.position.set(g.x, y - 1, g.z); q.root.quaternion.setFromUnitVectors(UP, LEAN); const a = hot ? 1.3 * k * f + 0.05 : 0.07 + 0.05 * Math.sin(v.time * 30); q.core.scale.set(a, 700, a); q.skin.scale.set(hot ? 4.4 * k * f : 0.01, 700, hot ? 4.4 * k * f : 0.01);
  if (!hot) return; v.light(g.x, y + 6, g.z, 130, [20 * f, 7 * f, 30 * f], Math.max(dt, 0.02) * 1.5); if (v.every('lh' + s.id, 0.05, dt)) v.fx('x_lance_hit', g.x, y + 0.5, g.z, 1); if (v.every('lb' + s.id, 0.22, dt)) { v.fx('fire_ground', g.x + (Math.random() - 0.5) * 7, y, g.z + (Math.random() - 0.5) * 7, 1.8); v.splat(g.x, g.z, 6.5, 1, 0.5); v.smash(g.x, g.z, 5); } v.shake(0.5 * Math.max(0, 1 - v.far(g.x, y, g.z) / 380));
}
/** The mouth of the tube a jump jet's k-th rocket leaves, from the aircraft as it is drawn now. It also marks that tube as empty. */
function tube(v: ViewApi, id: number, k: number): THREE.Vector3 | null {
  const g = v.visual(id)?.group, R = v.visual(id)?.parts.nozFL ? FRAMES.apache_e.rails : null; if (!g || !R?.length) return null; const i = k % R.length;
  (g.userData.fired ??= []).push(i); g.updateMatrixWorld(true); return new THREE.Vector3(...R[i].at).applyMatrix4(g.matrixWorld);
}
export const ext: Ext<{ steered: number; pods: number; mended: number }> = {
  id: 'guided', name: 'Steered fire', blurb: 'The orbital lance follows the mouse, salvos follow their target. Drop pods, repair swarms.',
  state: () => ({ steered: 0, pods: 0, mended: 0 }),
  sim: { on(w, e, s) { if (e.t !== 'strike') return; const q = w.strikes.find(k => k.id === e.s); if (q?.g) s.steered++; else if (q?.kind === 'pods') s.pods++; else if (q?.kind === 'mend') s.mended++; } },
  view: {
    init(v) { v.mem.rays = new Map(); v.mem.d = v.batch(dart(), 40, true); v.mem.p = v.batch(pod(), 30, true); v.mem.m = v.batch(mite(), 90, true); for (const k of ['d', 'p', 'm']) v.root.add(v.mem[k].mesh); v.mem.down = []; v.mem.at = new Map(); v.mem.gone = new Set(); v.mem.lit = new Set(); v.mem.from = new Map(); v.mem.shot = new Map(); },
    frame(v, w, _s, dt) {
      const R: Map<number, Ray> = v.mem.rays; let nd = 0, np = 0, nm = 0; for (const [id, r] of R) if (!w.strikes.some(s => s.id === id && w.time <= s.t + LANCE.secs)) { v.root.remove(r.root); r.core.geometry.dispose(); (r.core.material as THREE.Material).dispose(); (r.skin.material as THREE.Material).dispose(); R.delete(id); }
      for (const s of w.strikes) {
        const left = s.t - w.time; if (s.kind === 'skylance' && s.g) { lance(v, w, s, dt); continue; }
        if (s.kind === 'pods' && left < 1.6 && left > -1) for (let i = 0; i < PODS.squads.length; i++) { const [x, z] = podAt(s, i), key = s.id * 4 + i, y = v.ground(x, z); if (left > 0) { const h = left * 210; if (!mine(v, s) && !v.seeGround(x, z)) continue; v.mem.p.set(np++, x + h * 0.06, y + h, z + h * 0.04, i * 1.3, 1, 0, 0, 1); if (v.every('pf' + key, 0.03, dt)) v.fx('x_pod_burn', x + h * 0.06, y + h + 1, z + h * 0.04, 1.4); } else if (!v.mem.gone.has(key)) { v.mem.gone.add(key); v.mem.down.push({ x, z, r: i * 1.3 + s.id }); if (v.mem.down.length > 22) v.mem.down.shift(); if (!mine(v, s) && !v.seeGround(x, z)) continue; v.fx('x_pod_hit', x, y + 0.3, z, 1); v.light(x, y + 3, z, 50, [16, 9, 4], 0.2); v.splat(x, z, 6, 0.5, 1); v.smash(x, z, 6); v.shake(0.6 * Math.max(0, 1 - v.far(x, y, z) / 220)); } }
        if (s.kind === 'mend' && left < 2.4 && left > -4 && (mine(v, s) || v.seeGround(s.x, s.z))) { // out of the sky, all over the hulls, and away
          const T = w.list.filter(u => u.team === s.team && w.isLight(u) && u.state !== 'dead' && Math.hypot(u.x - s.x, u.z - s.z) < s.r + 6), k = clamp((2.4 - left) / 1.6, 0, 1), off = clamp((-left - 3) / 1, 0, 1), h = (1 - k) * 60 + off * 60;
          for (let i = 0; i < 60; i++) { const u = T.length ? T[i % T.length] : undefined, a = i * 2.4 + v.time * (1.6 + (i % 5) * 0.4), q = u ? u.def.radius * (0.55 + 0.5 * Math.sin(i * 1.7 + v.time * 2.1) ** 2) : 4 + (i % 9) * 2.4, cx = lerp(s.x + Math.sin(i) * 20, u?.x ?? s.x, k), cz = lerp(s.z + Math.cos(i * 1.9) * 20, u?.z ?? s.z, k), x = cx + Math.sin(a) * q, z = cz + Math.cos(a) * q, y = v.ground(x, z) + 1.7 + (i % 4) * 0.5 + h; v.mem.m.set(nm++, x, y, z, a, 1.15, 0, 0, 1); if (u && k >= 1 && !off && v.every('w' + i, 0.7, dt)) v.fx('x_weld', x, y - 0.2, z, 1); }
          if (T.length && k >= 1 && !off && v.every('wl' + s.id, 0.09, dt)) { const u = T[(Math.random() * T.length) | 0]; v.light(u.x, v.ground(u.x, u.z) + 3, u.z, 14, [2, 7, 5], 0.09); }
        }
      }
      for (const q of w.shells) { // the salvo: out from the pylons on a flat arc, then down on the unit it was fired at
        if (q.kind !== 'guided') continue; const left = q.t - w.time; if (left > SALVO.fly) continue; const u = w.units.get(w.strikes.find(s => s.id === q.strike)?.unit ?? -1), k = 1 - left / SALVO.fly; if (!v.mem.from.has(q)) { const n = v.mem.shot.get(q.strike) ?? 0; v.mem.shot.set(q.strike, n + 1); v.mem.from.set(q, k < 0.2 && u && u.state !== 'dead' && v.see(u) ? tube(v, u.id, n) : null); } const p = v.mem.from.get(q) as THREE.Vector3 | null, x0 = p?.x ?? q.fx, z0 = p?.z ?? q.fz, y0 = p?.y ?? v.ground(q.fx, q.fz) + 23, at = (t: number, o: THREE.Vector3) => o.set(lerp(x0, q.x, t), lerp(y0, v.ground(q.x, q.z) + 0.6, t * t) + Math.sin(t * Math.PI) * 5, lerp(z0, q.z, t));
        at(k, A); if (!(mine(v, { team: q.team } as Strike) || v.seeGround(A.x, A.z) || (u && v.see(u)))) continue; at(Math.min(1, k + 0.04), B); C.subVectors(B, A).normalize(); v.mem.d.set(nd++, A.x, A.y, A.z, Math.atan2(C.x, C.z), 1.25, -Math.asin(clamp(C.y, -1, 1)), k * 9, q.team);
        if (!v.mem.lit.has(q)) { v.mem.lit.add(q); v.fx('missile_launch', x0, y0, z0, p ? 0.8 : 1.3, [C.x, C.y, C.z]); if (p) v.fx('x_pod_launch', x0, y0, z0, 1.6, [-C.x, -C.y, -C.z]); v.light(x0, y0, z0, 40, q.team ? [8, 5, 16] : [16, 10, 4], 0.12); } if (v.every('gt' + (q.t * 100 | 0), 0.025, dt)) v.fx('missile_trail', A.x - C.x, A.y - C.y, A.z - C.z, 1.5);
      }
      if (v.mem.from.size && !w.shells.some(q => q.kind === 'guided')) { v.mem.from.clear(); v.mem.shot.clear(); v.mem.lit.clear(); }
      for (const p of v.mem.down) v.mem.p.set(np++, p.x, v.ground(p.x, p.z) - 0.9, p.z, p.r, 1, 0.05 * Math.sin(p.r * 3), 0.06 * Math.cos(p.r * 5), 1, 0.5);
      v.mem.d.commit(nd); v.mem.p.commit(np); v.mem.m.commit(nm);
    },
  },
  sound: {
    event(a, w, e) {
      if (e.t !== 'strike') return; const s = w.strikes.find(q => q.id === e.s); if (!s) return; const d = Math.max(0, s.t - w.time), p = { x: s.x, z: s.z };
      if (s.kind === 'skylance') { a.play('orbit_charge', 0.85, { ...p, ref: 150, delay: Math.max(0, d - 2.4) }); a.play('orbit_beam', 1, { ...p, ref: 190, delay: d }); a.play('orbit_beam', 0.85, { ...p, ref: 190, delay: d + 3 }); }
      else if (s.kind === 'pods') { a.play('x_pod_fall', 0.9, { ...p, ref: 130, delay: Math.max(0, d - 1.55) }); a.play('x_pod_hit', 1, { ...p, ref: 140, delay: d }); a.play('x_pod_hit', 0.8, { ...p, ref: 140, delay: d + 0.13, rate: 0.93 }); }
      else if (s.kind === 'mend') a.play('x_mites', 0.8, { ...p, ref: 80, delay: Math.max(0, d - 1) }); else if (s.kind === 'rocketrun') { const u = w.units.get(s.unit); if (u) for (let i = 0; i < SALVO.n; i++) a.play('missile', 0.8, { x: u.x, y: u.y, z: u.z, ref: 90, delay: i * SALVO.gap }); }
    },
  },
  hud: { draw(h, w) { // the player steers the lance; a salvo shows which unit it is after
    if (h.me < 0 || h.mapOpen) return; for (const s of w.strikes) { if (s.owner !== h.me || !s.g || !steerable(w, s)) continue; const L = s.kind === 'skylance', wait = s.t - w.time, p = h.project(s.g.x, w.ground(s.g.x, s.g.z), s.g.z); if (!p.ok) continue; h.text(L && wait > 0 ? `Lance in ${Math.ceil(wait)} s` : L ? `Move the mouse: ${Math.max(0, LANCE.secs + wait).toFixed(1)} s` : (n => `${n} missile${n === 1 ? '' : 's'} to come`)(w.shells.filter(q => q.strike === s.id).length), p.x, p.y + 52, h.us, 14); const c = h.c, r = 13 + 3 * Math.sin(h.now * 9); c.strokeStyle = '#ffb060'; c.lineWidth = 2.5; c.beginPath(); c.arc(p.x, p.y, r, 0, 6.3); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(p.x + x * (r - 5), p.y + y * (r - 5)); c.lineTo(p.x + x * (r + 7), p.y + y * (r + 7)); } c.stroke(); }
  } },
  probe: (_w, s) => ({ steered: s.steered, podDrops: s.pods, repairSwarms: s.mended }),
};
