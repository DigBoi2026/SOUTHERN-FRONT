// What the one-off specials look and sound like: the shot each unit keeps for a kind of target its own weapons cannot hurt. The rule and the table are in sim/world.ts and sim/units.ts (EXTRA).
import type { Emitter } from '../render/fxtypes';
import type { Ext } from '../sim/ext';
import { EXTRA } from '../sim/units';

const trail = (hot: number, dim: number): Emitter[] => [{ sprite: 'spark', n: 2, life: [0.08, 0.16], size: [1.5, 0.4], speed: [2, 6], dir: 'fwd', spread: 0.2, color: [[0, 0xffffff, 1], [0.4, hot, 1], [1, dim, 0]], glow: 16 }];
export const fx: Record<string, Emitter[]> = { x_extra_shot: trail(0xffb050, 0xc04808), x_extra_rail: trail(0xc8a0ff, 0x6a30d0),
  x_extra_flak: [{ sprite: 'flash', n: 1, life: [0.1, 0.14], size: [8, 13], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffffff, 1], [1, 0xffa040, 0]], glow: 14 }, { sprite: 'puff', n: 12, life: [1.4, 3], size: [2.5, 7], speed: [6, 16], dir: 'sphere', spread: 1, drag: 2.4, wind: 0.8, color: [[0, 0x201e1c, 0.9], [1, 0x5a5652, 0]] }, { sprite: 'spark', n: 26, life: [0.3, 0.8], size: [0.6, 0.2], speed: [24, 60], dir: 'sphere', spread: 1, grav: 9.8, color: [[0, 0xffffff, 1], [0.4, 0xffc060, 1], [1, 0xc04808, 0]], glow: 10 }] };
const NAMES = new Set(Object.values(EXTRA).map(q => q!.w.name));
export const ext: Ext<{ n: Record<string, number> }> = {
  id: 'extra', name: 'One-off specials', blurb: 'Every unit has one shot for a kind of target it cannot normally hurt.',
  state: () => ({ n: {} }),
  sim: { on(_w, e, s) { if (e.t === 'ability' && EXTRA[e.id]) s.n[e.id] = (s.n[e.id] ?? 0) + 1; } },
  view: {
    event(v, w, e) {
      if (e.t === 'ability' && EXTRA[e.id]) { const u = w.units.get(e.u); if (!u || !v.see(u)) return; const [x, y, z] = v.pos(u); v.fx('missile_launch', x, y + (u.def.cls === 'inf' ? 1.4 : 2.4), z, 1, [Math.sin(u.rot), 0.2, Math.cos(u.rot)]); v.light(x, y + 3, z, 30, u.team ? [8, 5, 16] : [16, 10, 4], 0.14); }
      else if (e.t === 'boom' && e.from?.w.name === 'Airburst shell') v.fx('x_extra_flak', e.x, e.y, e.z, 1);
    },
    frame(v, w, _s, dt) { for (const p of w.projs) if (NAMES.has(p.w.name) && v.seeGround(p.x, p.z)) { const dx = p.tx - p.x, dy = p.ty - p.y, dz = p.tz - p.z, l = Math.hypot(dx, dy, dz) || 1; if (v.every('xe' + p.id, 0.016, dt)) v.fx(p.team ? 'x_extra_rail' : 'x_extra_shot', p.x, p.y, p.z, 1, [-dx / l, -dy / l, -dz / l]); } },
  },
  sound: { event(a, w, e) { if (e.t !== 'ability' || !EXTRA[e.id]) return; const u = w.units.get(e.u); if (u) a.play(e.id === 'airburst' ? 'tank_gun' : e.id === 'antimat' ? 'rail_whip' : 'missile', 0.95, { x: u.x, y: u.y, z: u.z, ref: 80 }); } },
  probe: (_w, s) => s.n,
};
