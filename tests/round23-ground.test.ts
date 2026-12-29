/* round twenty-three: the ground after a sub-soil strike */ import { describe, expect, it } from 'vitest'; import '../src/exts';
import { World } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { SUPPORT, type SupportId } from '../src/sim/units'; import { HEAVE, PIT } from '../src/sim/strikes'; import { swallowed, under } from '../src/sim/pit'; import { dist, type Team } from '../src/sim/core'; import { specs } from '../scripts/run'; import { rules } from '../scripts/rules';
const mk = (seed = 5) => { const w = new World(MAPS.bigeast.make(), seed, specs(1, 1, 1), rules, null); w.ais.length = 0; w.tier = 3; for (const c of w.cmds) { c.cp = 999; c.human = true; } w.fund = [999, 999]; return w; };
const run = (w: World, s: number) => { for (let i = 0; i < s * 20; i++) { w.events.length = 0; w.step(); } if (w.xerr.length) throw new Error(w.xerr[0]); };
const hit = (w: World, id: SupportId, t: Team, x: number, z: number) => { expect(w.issue(t, { k: 'support', id, x, z, x2: x, z2: z }), id).toBe(true); run(w, SUPPORT[id].delay + HEAVE + 1); };
const BREWERY = [1038, 1500], HOUSES = [1000, 1240];
/** steepest step between neighbouring corners of the height grid, less what the map had there already */
const steepest = (w: World, x: number, z: number, r: number) => { const n = w.map.n + 1, d = (i: number) => w.h[i] - w.map.h[i]; let top = 0; for (let i = Math.floor((z - r) / 4); i <= (z + r) / 4; i++) for (let j = Math.floor((x - r) / 4); j <= (x + r) / 4; j++) { const k = i * n + j; top = Math.max(top, Math.abs(d(k) - d(k + 1)), Math.abs(d(k) - d(k + n))); } return top; };
describe('ground after a sub-soil strike', { timeout: 240000 }, () => {
  for (const [name, [x, z]] of [['brewery', BREWERY], ['houses', HOUSES]] as const) it(`clears the buildings it swallows and leaves one smooth bowl: ${name}`, () => {
    const w = mk(), n0 = w.buildings.filter(b => dist(b.x, b.z, x, z) < PIT.r).length, h0 = w.ground(x, z); expect(n0).toBeGreaterThan(1); hit(w, 'subsoil', 1, x, z);
    expect(h0 - w.ground(x, z)).toBeGreaterThan(PIT.deep * 0.7);
    for (const b of w.buildings) if (!b.dead) { expect(swallowed(w, b), `${b.kind} ${b.x},${b.z}`).toBe(false); if (dist(b.x, b.z, x, z) < 120) for (const [a, c] of under(b)) expect(w.map.h[Math.round(c / 4) * (w.map.n + 1) + Math.round(a / 4)] - w.h[Math.round(c / 4) * (w.map.n + 1) + Math.round(a / 4)]).toBeLessThan(0.5); }
    expect(steepest(w, x, z, PIT.r * 1.6)).toBeLessThan(2.2); // about 29 degrees; the old rim was a wall
    // a raised lip most of the way round
    let up = 0; for (let i = 0; i < 24; i++) { let top = -9; for (let r = PIT.r * 0.85; r < PIT.r * 1.3; r += 3) { const X = Math.round((x + Math.sin(i / 24 * 6.283) * r) / 4), Z = Math.round((z + Math.cos(i / 24 * 6.283) * r) / 4), k = Z * (w.map.n + 1) + X; top = Math.max(top, w.h[k] - w.map.h[k]); } if (top > 0.7) up++; } expect(up).toBeGreaterThan(18);
  });
  it('lets vehicles and infantry through or round it', () => {
    const w = mk(), [x, z] = BREWERY; hit(w, 'subsoil', 1, x, z);
    for (const k of [0, 1] as const) { for (const [a, b, c, d] of [[x - 110, z, x + 110, z], [x, z - 110, x, z + 110], [x - 110, z, x, z]]) { const p = w.nav.path(k, a, b, c, d); expect(p, `${k} ${a},${b}`).toBeTruthy(); } }
    const u = w.spawn('abrams', 0, 0, x - 100, z); w.issue(0, { k: 'order', ids: [u.id], o: { k: 'move', x, z } }); run(w, 60); expect(dist(u.x, u.z, x, z)).toBeLessThan(25); expect(Math.abs(u.y - w.ground(u.x, u.z))).toBeLessThan(0.6);
    for (const p of w.points) for (const c of p.circles) if (dist(c.x, c.z, x, z) < PIT.r) for (const k of [0, 1] as const) expect(w.nav.nearest(k, c.x, c.z, 2), `${p.name} ${k}`).toBeTruthy();
  });
  it('does the same for the hole a flying bomb leaves', () => { const w = mk(), b = w.buildings.find(q => q.kind === 'house' && dist(q.x, q.z, HOUSES[0], HOUSES[1]) < 200)!; hit(w, 'cessna', 0, b.x, b.z); expect(b.dead).toBe(true); expect(w.buildings.some(q => !q.dead && swallowed(w, q))).toBe(false); expect(steepest(w, b.x, b.z, 24)).toBeLessThan(2.5); });
  it('goes the same way every time', () => { const go = () => { const w = mk(9); hit(w, 'subsoil', 1, HOUSES[0], HOUSES[1]); return w.hash() + w.h.reduce((a, v) => a + v, 0); }; expect(go()).toBe(go()); });
});
