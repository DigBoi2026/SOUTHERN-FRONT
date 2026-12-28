import { expect, test } from 'vitest';
import { MAPS } from '../src/sim/allmaps';
import { World } from '../src/sim/world';
import { SIZE, dist } from '../src/sim/core';
import { FLIMSY } from '../src/sim/nav';
import { DETAILS } from '../src/parts';
import { UNITS } from '../src/sim/units';
const specs = [0, 1].map(t => ({ name: 'c' + t, team: t as 0 | 1, human: true, role: 'armour' as const }));
const world = () => { const w = new World(MAPS.bigeast.make(), 5, specs as never, { ext: false } as never); w.ais.length = 0; return w; };
const woods = (w: World) => w.buildings.filter(b => b.kind === 'copse');
test('sixteen stands of gums, eight a side, twinned about the centre and well away from the oval', () => {
  const w = world(), L = woods(w); expect(L.length).toBe(16); for (const b of L) { expect(L.some(q => Math.abs(q.x + b.x - SIZE) < 0.1 && Math.abs(q.z + b.z - SIZE) < 0.1)).toBe(true); expect(dist(b.x, b.z, 482, 1020)).toBeGreaterThan(200); expect(w.map.trees.filter(t => Math.abs(t.x - b.x) < b.w / 2 && Math.abs(t.z - b.z) < b.d / 2).length).toBeGreaterThanOrEqual(12); const y = [[-9, -7], [9, -7], [-9, 7], [9, 7]].map(([i, j]) => w.ground(b.x + i, b.z + j)); expect(Math.max(...y) - Math.min(...y)).toBeLessThan(0.9); }
});
test('a squad can hold one: better than open trees, worse than a house, and seen from the ground', () => {
  const w = world(), b = woods(w)[0], u = w.spawn('rifle', 0, 0, b.x + 16, b.z), gun = UNITS.rifle.weapons[0]; expect(w.enter(u, b)).toBe(true); expect(w.freeRoom(b)).toBe(1); expect(w.eye(u) - w.ground(b.x, b.z)).toBeLessThan(2.5);
  const m = w.coverMul(u, gun), h = w.buildings.find(q => q.kind === 'house2')!, v = w.spawn('rifle', 0, 0, h.x + 16, h.z); w.enter(v, h); expect(m).toBeLessThan(0.5); expect(m).toBeGreaterThan(w.coverMul(v, gun));
});
test('knocked down it leaves no ruin behind: the trees fall and the squad is thrown out', () => {
  const w = world(), b = woods(w)[0], u = w.spawn('rifle', 0, 0, b.x + 16, b.z); w.enter(u, b); const r = w.ruin, inside = w.map.trees.map((t, i) => [t, i] as const).filter(([t]) => Math.abs(t.x - b.x) < 8 && Math.abs(t.z - b.z) < 6).map(q => q[1]); w.hurtBuilding(b, b.max * 2, -1, 1); expect(b.dead).toBe(true); expect(w.ruin).toBe(r); expect(u.state).not.toBe('garrison'); expect(inside.every(i => !w.treeAlive[i])).toBe(true); expect(FLIMSY.has('copse')).toBe(true);
});
test('every fielded vehicle carries its fine detail, over two hundred in all', () => {
  let n = 0; for (const t of [0, 1]) for (const d of Object.values(UNITS)) { if (d.fort || d.shelved || d.cls === 'inf' || (d.only !== undefined && d.only !== t)) continue; const L = DETAILS[d.id + (t ? '_e' : '')] ?? []; expect(L.length, d.id + (t ? '_e' : '')).toBeGreaterThanOrEqual(12); n += new Set(L.map(q => q.n)).size; } expect(n).toBeGreaterThan(200);
});
