import { describe, expect, it } from 'vitest'; import '../src/exts'; import { World } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { KINDS } from '../src/sim/maps'; import { RAMP, MAX_UNITS, control } from '../src/sim/pace'; import { rules } from '../scripts/rules'; import { specs } from '../scripts/run'; import { dist, type Team } from '../src/sim/core';
const mk = () => { const w = new World(MAPS.bigeast.make(), 5, specs(1), rules); w.ais.length = 0; return w; }, run = (w: World, s: number) => { for (let i = 0; i < s * 20; i++) { w.step(); w.events.length = 0; } };
const free = (w: World) => w.points.find(p => p.owner < 0 && p.circles.length > 1) ?? w.points[2], put = (w: World, id: string, t: Team, x: number, z: number) => w.spawn(id, t, t, x, z, {});
describe('round five: capture, dig in, ramp', () => {
  it('needs every circle at once, then lets you leave', () => {
    const w = mk(), p = free(w); p.owner = -1; p.circles.forEach(c => (c.owner = -1)); const a = put(w, 'rifle', 0, p.circles[0].x, p.circles[0].z); run(w, 30); expect(p.owner).toBe(-1);
    const L = p.circles.slice(1).map(c => put(w, 'rifle', 0, c.x, c.z)); run(w, 30); expect(p.owner).toBe(0); for (const u of [a, ...L]) { u.state = 'dead'; u.hp = 0; } run(w, 20); expect(p.owner).toBe(0);
  });
  it('digs in only where troops stand, one circle at a time', () => {
    const w = mk(), p = free(w); p.owner = 0; p.circles.forEach(c => (c.owner = 0)); run(w, 40); expect(p.circles.every(c => !c.works.length)).toBe(true); const u = put(w, 'rifle', 0, p.circles[0].x, p.circles[0].z); run(w, 25); expect(p.circles[0].works.length).toBe(1); expect(p.circles[1].works.length).toBe(0); run(w, 125); expect(p.circles[0].works.length).toBe(3); expect(p.fort).toBe(3); expect(w.cmds[0].s.score).toBeGreaterThan(0); void u;
    expect(p.circles[0].works.map(i => w.units.get(i)!.def.id)).toEqual(['fort_mg', 'fort_at', 'fort_aa']);
  });
  it('starts small and pays more at each step', () => { const w = mk(); expect(w.cmds[0].rp).toBe(RAMP.start); w.tick = 239 * 20; run(w, 3); expect(w.cmds[0].maxRp).toBe(RAMP.start + RAMP.steps[1]); w.tick = 839 * 20; run(w, 3); expect(w.cmds[0].maxRp).toBeGreaterThan(RAMP.start + RAMP.steps[1]); expect(MAX_UNITS).toBe(5); });
  it('the bar runs faster late, and faster back to the middle', () => { expect(control(1, 5, 900, 0)).toBeGreaterThan(control(1, 5, 0, 0) * 2); expect(control(-1, 5, 0, 50)).toBeLessThan(control(-1, 5, 0, -50)); expect(control(0, 5, 500, 20)).toBe(0); });
});
describe('round five: infantry in and out', () => {
  const near = (w: World) => { const b = w.map.bases[0]; return [b.x, b.z] as const; };
  it('passes a squad to the next carrier when the first is full', () => { const w = mk(), [x, z] = near(w), a = put(w, 'bushmaster', 0, x, z), b = put(w, 'bushmaster', 0, x + 20, z), s = [put(w, 'rifle', 0, x, z + 12), put(w, 'rifle', 0, x + 6, z + 12)]; w.issue(0, { k: 'order', ids: s.map(u => u.id), o: { k: 'board', x: a.x, z: a.z, id: a.id }, queue: false }); run(w, 20); expect(s.map(u => u.state)).toEqual(['embarked', 'embarked']); expect(a.cargo.length + b.cargo.length).toBe(2); });
  it('one squad can get out while the other rides on', () => { const w = mk(), [x, z] = near(w), a = put(w, 'blackhawk', 0, x, z), s = [put(w, 'rifle', 0, x, z + 6), put(w, 'rifle', 0, x + 6, z + 6)]; w.issue(0, { k: 'order', ids: s.map(u => u.id), o: { k: 'board', x: a.x, z: a.z, id: a.id }, queue: false }); run(w, 20); expect(a.cargo.length).toBe(2); });
  it('a loaded carrier drops its squad straight into a building', () => {
    const w = mk(), [x, z] = near(w), car = put(w, 'bushmaster', 0, x, z), s = put(w, 'rifle', 0, x, z + 8); w.issue(0, { k: 'order', ids: [s.id], o: { k: 'board', x: car.x, z: car.z, id: car.id }, queue: false }); run(w, 8); expect(s.state).toBe('embarked'); const b = w.buildings.filter(q => KINDS[q.kind].cap > 0 && !q.occ.length).sort((p, q) => dist(p.x, p.z, x, z) - dist(q.x, q.z, x, z))[0];
    w.issue(0, { k: 'order', ids: [s.id], o: { k: 'garrison', x: b.x, z: b.z, id: b.id, ride: true }, queue: false }); expect(s.state).toBe('embarked'); w.issue(0, { k: 'order', ids: [car.id], o: { k: 'unload', x: b.x, z: b.z }, queue: false }); run(w, 90); expect(s.state).toBe('garrison'); expect(s.bld).toBe(b.id);
    w.issue(0, { k: 'order', ids: [s.id], o: { k: 'move', x: b.x + 30, z: b.z }, queue: false }); run(w, 2); expect(s.state).toBe('active');
  });
});
