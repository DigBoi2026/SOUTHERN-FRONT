// The Light Brigade: whoever stands in one circle is somewhere else four seconds later, spread about and finding their feet. Vehicles come too, with whoever rides in them.
import { SIZE, clamp, dist, type Team } from './core';
import { SUPPORT } from './units';
import { stagger } from './stagger';
import type { Strike, Unit, World } from './world';

/** How near and how far from the spot they come down. They stagger as they land, see stagger.ts. */
export const BRIGADE = { inner: 6, outer: 25 };
/** Who would go: everything of ours on the ground in the circle, but never what another player commands. */
export const riders = (w: World, T: Team, c: number, x: number, z: number): Unit[] => w.list.filter(u => u.team === T && u.state === 'active' && u.def.cls !== 'air' && u.def.cls !== 'struct' && u.def.speed > 0 && !u.def.bomb && dist(u.x, u.z, x, z) < SUPPORT.brigade.radius && (u.owner === c || !w.cmds[u.owner]?.human));
export function ride(w: World, s: Strike) {
  const put: { x: number; z: number; r: number }[] = [], L = riders(w, s.team, s.owner, s.x, s.z);
  L.forEach((u, i) => {
    let at: [number, number] | null = null;
    for (let k = 0; k < 14 && !at; k++) {
      const a = (i / L.length) * 6.283 + w.rng.range(-0.7, 0.7) + k * 0.9, r = w.rng.range(BRIGADE.inner, BRIGADE.outer + k), p = w.nav.nearest(w.navKind(u), clamp(s.x2 + Math.sin(a) * r, 8, SIZE - 8), clamp(s.z2 + Math.cos(a) * r, 8, SIZE - 8), 20);
      if (p && !put.some(q => dist(q.x, q.z, p[0], p[1]) < q.r + u.def.radius + 1.5)) at = p;
    }
    if (!at) return; if (u.arty) w.dropMission(u); const x0 = u.x, z0 = u.z, y = w.ground(at[0], at[1]);
    for (const q of [u, ...u.cargo.map(id => w.units.get(id)).filter((k): k is Unit => !!k)]) { q.x = q.px = at[0]; q.z = q.pz = at[1]; q.y = q.py = y; }
    u.rot = u.prot = w.rng.range(-3.14, 3.14); u.orders = []; u.path = null; u.pi = 0; u.speed = 0; u.stuck = 0; u.force = null; u.home = undefined; u.set = undefined; u.tgt.fill(null); u.stillT = w.time; u.stag = undefined; stagger(w, u);
    put.push({ x: at[0], z: at[1], r: u.def.radius }); w.ev({ t: 'jump', u: u.id, x0, z0, x: at[0], z: at[1] });
  });
}
