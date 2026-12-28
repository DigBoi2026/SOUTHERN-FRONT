// What the Ghost Bat wing looks and sounds like. The rules live in sim/ghostbat.ts; nothing here changes a fight.
import { clamp, lerp } from '../sim/core';
import type { Ext } from '../sim/ext';
import type { World } from '../sim/world';
import type { Batch, ViewApi } from '../render/extview';
import type { Emitter } from '../render/fxtypes';
import { Geo, MAT } from '../render/kit';
import { models as AIR } from './aircraft';

const MAX = 24, SIZE = 1.3 /* a little over true size, so they read from the usual height */;
type Keys = [number, number, number][];
const pale = (k: number): Keys => [[0, 0xf4f2ec, 0], [0.06, 0xf4f2ec, k], [0.5, 0xe2e0d8, k * 0.5], [1, 0xd8d6ce, 0]];
export const fx: Record<string, Emitter[]> = {
  x_bat_burn: [{ sprite: 'fire', n: 1, life: [0.06, 0.12], size: [0.9, 0.4], speed: [0, 1], dir: 'fwd', spread: 0.05, color: [[0, 0xfff2d8, 1], [0.4, 0xffb866, 0.9], [1, 0xd06020, 0]], glow: 8 }],
  x_bat_vapour: [{ sprite: 'puff', n: 1, life: [0.35, 0.7], size: [0.25, 0.9], speed: [0, 0.6], dir: 'fwd', spread: 0.2, drag: 1, wind: 0.3, color: pale(0.3) }],
  x_dart_smoke: [{ sprite: 'puff', n: 1, life: [1.3, 2.8], size: [0.5, 2.1], speed: [0.4, 2], dir: 'fwd', spread: 0.3, drag: 1.4, wind: 0.5, color: pale(0.72) }, { sprite: 'fire', n: 1, life: [0.05, 0.1], size: [1.1, 0.5], speed: [0, 1], dir: 'fwd', spread: 0.1, color: [[0, 0xffffff, 1], [0.5, 0xffc878, 1], [1, 0xff7a20, 0]], glow: 11 }],
  x_bat_fall: [{ sprite: 'fire', n: 1, life: [0.3, 0.8], size: [1.2, 3], speed: [1, 4], dir: 'hemi', spread: 1, drag: 1.2, color: [[0, 0xfff0c8, 1], [0.35, 0xff9a30, 0.95], [1, 0x481408, 0]], glow: 6, soot: 1 }, { sprite: 'puff', n: 1, life: [2.6, 5.5], size: [1.2, 5.2], speed: [0.5, 2.4], dir: 'hemi', spread: 1, drag: 1, wind: 0.7, grav: -0.4, color: [[0, 0x1c1a18, 0], [0.05, 0x1c1a18, 0.85], [0.5, 0x3c3833, 0.55], [1, 0x5a554e, 0]] }],
};
const rocket = () => { const g = new Geo(); g.mat(MAT.FLAT, 0xdcdcd4).cyl(0, 0, 0, 0.12, 0.12, 2.6, 'z', 8).cyl(0, 0, 1.5, 0.12, 0.02, 0.45, 'z', 8).mat(MAT.FLAT, 0x6c7276); for (const r of [0.785, -0.785]) g.push(0, 0, -1.05, 0, 0, r).box(0, 0, 0, 0.9, 0.04, 0.42).pop(); return g.mat(MAT.LIGHT, 0xffc070).cyl(0, 0, -1.34, 0.1, 0.1, 0.06, 'z', 8); };
const step = (v: ViewApi) => v.host.al;

export const ext: Ext<{ down: number; fired: number; wings: number }> = {
  id: 'ghostbat', name: 'Ghost Bat wing', blurb: 'Draws and sounds Australia\'s last weapon, the Ghost Bat wing.',
  state: () => ({ down: 0, fired: 0, wings: 0 }),
  sim: { on(w, e, s) { if (e.t === 'dart') s.fired++; else if (e.t === 'batshot' && e.hit) s.down++; else if (e.t === 'strike' && w.strikes.find(q => q.id === e.s)?.kind === 'ghostbat') s.wings++; } },
  view: {
    init(v) { const g = new Geo(); for (const p of AIR.ghostbat(() => 0.5).parts) g.add(p.geo); v.mem.b = v.batch(g, MAX, true); v.mem.r = v.batch(rocket(), 48, true); for (const b of [v.mem.b, v.mem.r] as Batch[]) { b.commit(0); b.mesh.visible = false; v.root.add(b.mesh); } },
    frame(v, w, _s, dt) {
      const B = v.mem.b as Batch, R = v.mem.r as Batch, k = step(v), low = v.quality === 'low'; B.mesh.visible = w.bats.length > 0; R.mesh.visible = w.darts.length > 0; if (!w.bats.length && !w.darts.length) return;
      const burn = v.every('burn', 0.035, dt), vap = !low && v.every('vap', 0.06, dt), fall = v.every('fall', 0.05, dt), smoke = v.every('smoke', low ? 0.05 : 0.025, dt); let n = 0;
      for (const b of w.bats) {
        if (n >= MAX) break; const x = lerp(b.px, b.x, k), y = lerp(b.py, b.y, k), z = lerp(b.pz, b.z, k), s = Math.sin(b.a), c = Math.cos(b.a), dive = Math.atan2(b.py - b.y, Math.hypot(b.x - b.px, b.z - b.pz) || 1); B.set(n++, x, y, z, b.a, SIZE, dive, -b.b, 0, b.fall ? 0.8 : 0.05, (b.slot * 0.37) % 1);
        if (b.fall) { if (fall) v.fx('x_bat_fall', x, y, z, 1); continue; }
        if (burn) v.fx('x_bat_burn', x - s * 7.6, y + 0.1, z - c * 7.6, 1, [-s, 0, -c]);
        if (vap && Math.abs(b.b) > 0.3) { const q = 4.9 * SIZE * Math.cos(b.b), h = 4.9 * SIZE * Math.sin(b.b); for (const e of [-1, 1]) v.fx('x_bat_vapour', x + c * q * e, y - h * e, z - s * q * e, 1, [-s, 0, -c]); }
      }
      B.commit(n); n = 0;
      for (const d of w.darts) { if (n >= 48) break; const x = lerp(d.px, d.x, k), y = lerp(d.py, d.y, k), z = lerp(d.pz, d.z, k), dx = d.x - d.px, dy = d.y - d.py, dz = d.z - d.pz, L = Math.hypot(dx, dy, dz) || 1; R.set(n++, x, y, z, Math.atan2(dx, dz), 1.35, -Math.asin(clamp(dy / L, -1, 1)), 0, 2, 0); if (smoke) { v.fx('x_dart_smoke', x - dx / L * 2, y - dy / L * 2, z - dz / L * 2, 1, [-dx / L, -dy / L, -dz / L]); v.light(x, y, z, 22, [5, 3, 1.2], 0.05); } }
      R.commit(n);
    },
    event(v, w: World, e) {
      if (e.t === 'dart') v.fx('missile_launch', e.x, e.y, e.z, 0.5, [0, -0.3, 1]);
      else if (e.t === 'batshot') { const u = w.units.get(e.u); if (u) { const y0 = u.y + 3, L = Math.hypot(e.x - u.x, e.y - y0, e.z - u.z) || 1, D: [number, number, number] = [(e.x - u.x) / L, (e.y - y0) / L, (e.z - u.z) / L], over = e.hit ? 1 : 1.12; if (v.see(u)) v.fx('missile_launch', u.x, y0, u.z, 1, D); const m = Math.min(26, L / 5); for (let i = 0; i <= m; i++) { const f = i / m * over; v.fx('x_dart_smoke', u.x + D[0] * L * f, y0 + D[1] * L * f, u.z + D[2] * L * f, 0.7, D); } } if (e.hit) { v.fx('x_air_kill', e.x, e.y, e.z, 1.2); v.light(e.x, e.y, e.z, 70, [18, 10, 4], 0.35); } }
    },
  },
  sound: {
    event(a, w, e) {
      if (e.t === 'dart') a.play('missile', 0.75, { x: e.x, y: e.y, z: e.z, ref: 120, gap: 0.05 });
      else if (e.t === 'batshot') { const u = w.units.get(e.u); if (u) a.play('sam', 0.8, { x: u.x, z: u.z, ref: 120, gap: 0.05 }); if (e.hit) a.play('explosion_shell', 0.9, { x: e.x, y: e.y, z: e.z, ref: 130 }); }
      else if (e.t === 'strike') { const s = w.strikes.find(q => q.id === e.s); if (!s || s.kind !== 'ghostbat') return; const d = s.t - w.time; [1.4, 2.3, 3.1, 9, 16, 23, 31, 41].forEach((t, i) => a.play('jet_pass', i < 3 ? 0.9 : 0.55, { x: s.x + Math.sin(i * 2.4) * 70, z: s.z + Math.cos(i * 2.4) * 70, y: 46, ref: 170, delay: Math.max(0, d + t - 2.1) })); }
    },
  },
  probe: (_w, s) => ({ wings: s.wings, missiles: s.fired, shotDown: s.down }),
};
