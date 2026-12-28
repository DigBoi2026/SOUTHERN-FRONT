// Holding a point. A squad that stands still in the circle of a point its side owns, or in a building beside it, makes a strongpoint of the place.
// Rifles, guns, carriers and aircraft get little through it. A real tank does: it is what throws them off.
import { Geo, MAT } from '../render/kit';
import type { Ext } from '../sim/ext';
import { clamp, dist } from '../sim/core';
import type { Unit, World } from '../sim/world';
import { GOOD, JOB, tag } from './x-tags';

/** seconds still before it counts, seconds until full, share of a direct hit and of a blast that gets through, and what a tank's gets multiplied by */
export const HOLD = { from: 3, full: 12, direct: 0.42, area: 0.7, tank: 1.6 };
interface St { /** unit id: holding since */ at: Map<number, number>; held: number; hits: number; kept: number; tank: number }
const can = (u: Unit) => u.def.cls === 'inf' && !u.def.beast && !u.def.crew && (u.state === 'active' || u.state === 'garrison');
const onPoint = (w: World, u: Unit) => w.points.some(p => p.owner === u.team && p.circles.some(c => dist(u.x, u.z, c.x, c.z) < c.r + (u.state === 'garrison' ? 20 : 5)));
/** 0 not holding, 1 fully set up */
export const holding = (w: World, u: Unit, s: St) => { const t = s.at.get(u.id); return t === undefined || Math.abs(u.speed) > 0.6 ? 0 : clamp((w.time - t - HOLD.from) / (HOLD.full - HOLD.from), 0, 1); };
const heavy = (by?: Unit) => by?.def.cls === 'heavy';

/** A low curved wall of filled bags, two high at the ends and three in the middle. +Z is the enemy. */
function wall(red: boolean): Geo {
  const g = new Geo(), C = red ? [0x8b6a4a, 0x7c5c3f, 0x977553] : [0x9a8a66, 0x8a7b5a, 0xa8986f];
  for (let row = 0; row < 3; row++) { const n = 9 - row * 2; for (let i = 0; i < n; i++) { const a = ((i - (n - 1) / 2) / 9) * 2.3, r = 3.3 - row * 0.05; g.push(Math.sin(a) * r, 0.13 + row * 0.23, Math.cos(a) * r - 1.1, 0, a + Math.sin(i * 7.3 + row) * 0.1).mat(MAT.FLAT, C[(i * 2 + row) % 3]).box(0, 0, 0, 0.8, 0.25, 0.42, { bevel: 0.09 }).pop(); } }
  g.mat(MAT.FLAT, 0x4e5236).box(-2.7, 0.2, -0.5, 0.7, 0.38, 0.4, { bevel: 0.03 }).box(2.5, 0.16, -0.7, 0.5, 0.3, 0.3, { bevel: 0.03, ry: 0.4 }); return g;
}
export const budget = 2600;
export const models = { x_hold_wall: () => ({ parts: [{ name: 'hull', geo: wall(false) }] }) };
const CAP = 24;
export const ext: Ext<St> = {
  id: 'hold', name: 'Holding a point', blurb: 'Infantry who stay on a point they own are hard to shift. Tanks still can.',
  state: () => ({ at: new Map(), held: 0, hits: 0, kept: 0, tank: 0 }),
  sim: {
    second(w, s) {
      for (const u of w.list) { if (!can(u) || (u.state === 'active' && Math.abs(u.speed) > 0.6) || !onPoint(w, u)) { s.at.delete(u.id); continue; } if (!s.at.has(u.id)) s.at.set(u.id, w.time); else if (holding(w, u, s) >= 1) s.held++; }
      for (const id of s.at.keys()) if (!w.units.has(id)) s.at.delete(id);
    },
    on(w, e, s) { if (e.t !== 'shot' || !e.hit) return; const u = w.units.get(e.tgt), k = u ? holding(w, u, s) : 0; if (k > 0.2) { if (heavy(w.units.get(e.u))) s.tank++; else s.hits++; } },
    damage(w, u, by, area, s) { const k = u.def.cls === 'inf' ? holding(w, u, s) : 0; if (!k) return 1; return 1 + ((!area && heavy(by) ? HOLD.tank : area ? HOLD.area : HOLD.direct) - 1) * k; },
  },
  view: {
    init(v) { v.mem.b = v.batch(wall(v.w.map.env.time === 'desert'), CAP, true); v.root.add(v.mem.b.mesh); v.mem.w = new Map<number, { x: number; z: number; a: number }>(); },
    frame(v, w, s) {
      const W: Map<number, { x: number; z: number; a: number }> = v.mem.w; let n = 0;
      for (const [id] of s.at) { const u = w.units.get(id); if (!u || u.state !== 'active' || n >= CAP) continue; const k = holding(w, u, s); if (!k || !v.see(u)) continue; let q = W.get(id); if (!q || dist(q.x, q.z, u.x, u.z) > 4) { const [dx, dz] = w.threatDir(u.team, u.x, u.z); W.set(id, (q = { x: u.x, z: u.z, a: Math.atan2(dx, dz) })); } const x = q.x + Math.sin(q.a) * 1.6, z = q.z + Math.cos(q.a) * 1.6; v.mem.b.set(n++, x, v.ground(x, z) - 0.75 * (1 - k) - 0.03, z, q.a); }
      v.mem.b.commit(n); for (const id of W.keys()) if (!s.at.has(id)) W.delete(id);
    },
  },
  hud: {
    tag: tag('hold', t => (t === 'Holding' ? GOOD : JOB), (w, u, s) => { const k = holding(w, u, s); return k >= 1 ? 'Holding' : s.at.has(u.id) ? 'Setting up' : ''; }),
    tip(w, u, s) { return holding(w, u, s) > 0.5 ? 'Holding the point: small arms, guns and aircraft do 58% less. Tanks still hurt' : ''; },
  },
  probe: (_w, s) => ({ secondsHeld: s.held, hitsHeldOff: s.hits, tankHits: s.tank }),
};
