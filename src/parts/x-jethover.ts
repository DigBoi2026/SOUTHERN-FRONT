// What holds the Pact's ground vehicles up. The Volk tank and the Kolos IFV stand on four jets: the bells swing with the push asked of them, flame and hot
// air come out of them, and dust is driven outwards from under the hull. Everything else rides on fans, which only stir up a slow ring round the skirt. Drawing only.
import * as THREE from 'three';
import { FANS, JETGEAR, JET_PARTS as K, type JetGear } from '../render/jetgear';
import { Plumes } from '../render/jets';
import type { Emitter } from '../render/fxtypes';
import type { ViewApi } from '../render/extview';
import type { Ext } from '../sim/ext';
import type { Unit, World } from '../sim/world';
import { hovers } from '../sim/sides';
import { S } from '../sim/maps';
import { DT, SIZE, cellAt, clamp, wrap } from '../sim/core';

export const fx: Record<string, Emitter[]> = {
  // air so hot it bends the light behind it, seen as a faint pale shiver rising round the hull
  x_jethover_haze: [{ sprite: 'puff', n: 1, life: [0.3, 0.8], size: [0.35, 1.5], speed: [2, 5], dir: 'fwd', spread: 0.35, drag: 2, wind: 0.5, grav: -2.4, color: [[0, 0xa8a4b4, 0], [0.2, 0xa8a4b0, 0.13], [1, 0xa8a4a8, 0]] }],
  // dust struck by a jet: fast, flat and thin at first, then rolling up
  x_jethover_dust: [{ sprite: 'dust', n: 1.4, life: [0.6, 1.5], size: [0.5, 3], speed: [11, 19], dir: 'fwd', spread: 0.2, drag: 2.7, wind: 0.5, grav: -0.3, floor: true, earth: 0.8, color: [[0, 0x9a8668, 0], [0.1, 0x9a8668, 0.42], [0.5, 0xa8967a, 0.24], [1, 0xb0a084, 0]] }, { sprite: 'debris', n: 0.5, life: [0.4, 0.9], size: [0.06, 0.06], speed: [8, 17], dir: 'fwd', spread: 0.3, grav: 9, spin: 9, floor: true, earth: 0.8, color: [[0, 0x4a3c2c, 1], [0.9, 0x4a3c2c, 1], [1, 0x4a3c2c, 0]] }],
  x_jethover_spray: [{ sprite: 'dust', n: 1.4, life: [0.5, 1.2], size: [0.5, 2.4], speed: [9, 16], dir: 'fwd', spread: 0.25, drag: 2.4, wind: 0.5, floor: true, color: [[0, 0xd2dcde, 0], [0.12, 0xd2dcde, 0.42], [1, 0xc0ccd0, 0]] }],
  x_jethover_kick: [{ sprite: 'spark', n: 3, life: [0.1, 0.3], size: [0.05, 0.03], speed: [7, 15], dir: 'fwd', spread: 0.3, glow: 5, color: [[0, 0xe0d0ff, 1], [1, 0xff7a38, 0]] }],
  // under a fan: a soft slow roll that hangs about the skirt
  x_jethover_fan: [{ sprite: 'dust', n: 1, life: [0.8, 1.6], size: [0.6, 2], speed: [2.5, 5], dir: 'fwd', spread: 0.45, drag: 2, wind: 0.5, floor: true, earth: 0.8, color: [[0, 0x9a8668, 0], [0.2, 0x9a8668, 0.26], [1, 0xb0a084, 0]] }],
};

interface Fly { noz: [number, number]; thr: number; sp: number; seen: number }
const M = new THREE.Matrix4(), P = new THREE.Vector3(), D = new THREE.Vector3(), REACH = 700, NEAR = 240;
const wet = (w: World, x: number, z: number) => x > 0 && z > 0 && x < SIZE && z < SIZE && w.map.surf[cellAt(x, z)] === S.WATER;

/** Swing the bells, light them, and blow at the ground under each. */
function jets(v: ViewApi, w: World, u: Unit, J: JetGear, dt: number) {
  const q = v.visual(u.id), g = q?.group, all: Map<number, Fly> = v.mem.fly; if (!q || !g || !q.parts.jetFL) return; const on = u.state === 'active';
  let s = all.get(u.id); if (!s) all.set(u.id, (s = { noz: [0, 0], thr: 0, sp: u.speed, seen: 0 })); s.seen = v.time;
  // push: how much faster it is going than a moment ago. It is what makes the jets swing and flare.
  const push = clamp((u.speed - s.sp) * 1.6, -9, 9), fr = clamp(u.speed / u.def.speed, -1, 1), turn = clamp((wrap(u.rot - u.prot) / DT) * 0.22, -0.3, 0.3); s.sp += (u.speed - s.sp) * Math.min(1, dt * 2.2);
  const go = on ? clamp(fr * 0.5 + push * 0.075, -0.75, 1) : 0; for (const i of [0, 1] as const) { const want = go + (i ? turn : -turn); s.noz[i] += clamp(want - s.noz[i], -dt * 2.4, dt * 2.4); }
  s.thr += ((on ? 0.5 + Math.abs(push) * 0.075 + Math.abs(fr) * 0.12 + Math.abs(turn) * 0.3 : 0) - s.thr) * Math.min(1, dt * (on ? 3.5 : 1.4));
  K.forEach((k, i) => { const o = q.parts[k]; if (o) o.rotation.x = s!.noz[i % 2] + Math.sin(v.time * 2.7 + u.id + i * 1.9) * 0.035 * s!.thr; }); if (s.thr < 0.04 || q.shown < 0.4) return;
  const [x, y, z] = v.pos(u), far = v.far(x, y, z); if (far > REACH) return; const F: Plumes = v.mem.plumes; g.updateMatrixWorld(true);
  K.forEach((k, i) => {
    const o = q.parts[k]; if (!o) return; const flick = 1 + 0.07 * Math.sin(v.time * 37 + i * 2.1 + u.id); M.makeTranslation(0, -J.drop, 0).premultiply(o.matrixWorld);
    F.put(M, (0.75 + 1.75 * s!.thr) * flick, J.r * 0.86, clamp(0.35 + s!.thr * 0.75, 0, 1), i * 0.21 + (u.id % 5) * 0.13); if (far > NEAR) return;
    P.setFromMatrixPosition(M); D.set(0, -1, 0).transformDirection(M); const fine = far < 110 && v.quality !== 'low';
    if (v.every(`b${u.id}${k}`, fine ? 0.11 : 0.24, dt)) { // straight out from the middle of the hull, all round the outer side of the jet
      const a = Math.atan2(P.x - x, P.z - z) + (Math.random() - 0.5) * 1.9, gx = P.x + D.x * 0.7, gz = P.z + D.z * 0.7, wx = Math.sin(a), wz = Math.cos(a), w0 = wet(w, gx, gz); if (w0 || w.rain < 0.4) v.fx(w0 ? 'x_jethover_spray' : 'x_jethover_dust', gx + wx * 0.5, v.ground(gx, gz) + 0.2, gz + wz * 0.5, 0.75 + s!.thr * 0.5, [wx, 0.1, wz]);
      if (fine) v.fx('x_jethover_haze', P.x + wx * 0.5, P.y + 0.2, P.z + wz * 0.5, 0.8 + s!.thr * 0.5, [wx * 0.5, 0.86, wz * 0.5]); if (s!.thr > 0.85) v.fx('x_jethover_kick', P.x, P.y, P.z, 1, [D.x, D.y, D.z]);
    }
  });
  for (const [px, py, pz] of J.pipes) { const k = clamp(fr * 0.6 + push * 0.1, 0, 1) * s.thr; if (k < 0.06) break; M.makeRotationX(Math.PI / 2).setPosition(px, py, pz).premultiply(g.matrixWorld); F.put(M, 0.8 + 3.4 * k, J.pipe * 0.92, clamp(0.4 + k * 0.7, 0, 1), 0.7 + (u.id % 5) * 0.13); }
  if (far < 260 && v.every('l' + u.id, 0.1, dt)) { const b = 0.35 + s.thr * 0.9; v.light(x, y + 0.7, z, 9, [1.1 * b, 0.95 * b, 2 * b], 0.13); }
}
/** Fans: a puff from under one of them at a time. */
function fans(v: ViewApi, w: World, u: Unit, at: readonly [number, number][], dt: number) {
  const [x, y, z, rot] = v.pos(u); if (v.far(x, y, z) > 170 || !v.every('f' + u.id, 0.16, dt) || !v.see(u)) return; const [ax, az] = at[(Math.random() * at.length) | 0], s = Math.random() < 0.5 ? 1 : -1, c = Math.cos(rot), n = Math.sin(rot), lx = ax * s, gx = x + lx * c + az * n, gz = z - lx * n + az * c, a = Math.atan2(gx - x, gz - z) + (Math.random() - 0.5) * 1.6;
  const w0 = wet(w, gx, gz); if (!w0 && w.rain >= 0.4) return; v.fx(w0 ? 'x_jethover_spray' : 'x_jethover_fan', gx, v.ground(gx, gz) + 0.2, gz, w0 ? 0.6 : 1, [Math.sin(a), 0.12, Math.cos(a)]);
}
export const ext: Ext<{ jets: number; fans: number }> = {
  id: 'jethover', name: 'Jet and fan lift', blurb: 'The Volk and Kolos stand on jets that flare and blow dust. Other Pact vehicles ride fans.',
  state: () => ({ jets: 0, fans: 0 }),
  sim: { second(w, s) { for (const u of w.list) if (u.state === 'active' && hovers(u.def)) if (`${u.def.id}_e` in JETGEAR) s.jets++; else s.fans++; } },
  view: {
    init(v) { v.mem.fly = new Map(); v.mem.plumes = new Plumes(v.root as unknown as THREE.Scene, 400); },
    frame(v, w, _s, dt) {
      for (const u of w.list) { if (!hovers(u.def) || u.state === 'dead' || u.state === 'embarked' || u.state === 'drop') continue; const key = u.def.id + '_e', J = JETGEAR[key]; if (J) jets(v, w, u, J, dt); else if (u.state === 'active' && FANS[key]) fans(v, w, u, FANS[key], dt); }
      v.mem.plumes.done(); if (v.mem.fly.size > 24) for (const id of v.mem.fly.keys()) if (!w.units.has(id)) v.mem.fly.delete(id);
    },
  },
  probe: (_w, s) => ({ jetSeconds: s.jets, fanSeconds: s.fans }),
};
