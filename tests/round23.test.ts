/* round twenty-three */ import { describe, expect, it } from 'vitest'; import '../src/exts'; import { REAR, World, faceOf, type Unit } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { UNITS } from '../src/sim/units'; import { BURN, teamDef } from '../src/sim/sides'; import { places } from '../src/sim/pace'; import { SIZE, dist, wrap, type Team } from '../src/sim/core'; import { specs } from '../scripts/run'; import { rules } from '../scripts/rules';
const X = 1304, Z = 664, mk = (seed = 5) => { const w = new World(MAPS.bigeast.make(), seed, specs(1, 1, 1), rules, null); w.tier = 3; for (const c of w.cmds) c.human = true; w.ais.length = 0; return w; };
const run = (w: World, s: number, f?: () => void) => { for (let i = 0; i < Math.round(s * 20); i++) { w.events.length = 0; w.step(); f?.(); } if (w.xerr.length) throw new Error(w.xerr[0]); };
const put = (w: World, id: string, t: Team, x: number, z: number, rot = 0): Unit => { const u = w.spawn(id, t, t, x, z); u.rot = rot; u.holdFire = u.post = true; return u; };
const off = (u: Unit, x: number, z: number) => Math.abs(wrap(Math.atan2(x - u.x, z - u.z) - u.rot));

describe('round twenty-three', { timeout: 240000 }, () => {
  it('starts with every point open and none inside a landing zone', () => {
    const w = mk(); for (const p of w.points) { expect(p.owner).toBe(-1); for (const T of [0, 1] as const) for (const c of p.circles) for (const d of [-c.r, 0, c.r]) expect(w.canDrop(T, c.x, c.z + d)).toBe(false); }
    for (const T of [0, 1] as const) { const [a, b] = w.dropZone(T); expect(b - a).toBeGreaterThan(200); expect(w.canDrop(T, SIZE / 2, (a + b) / 2)).toBe(true); expect(w.canDrop(T, w.map.bases[T].x, w.map.bases[T].z)).toBe(true); }
  });
  it('leaves all four points even (round 27; two of them used to be nearer one side)', () => { const w = mk(), g = w.points.map(p => { const c = p.circles[0], [a, b] = w.map.bases.map(q => dist(q.x, q.z, c.x, c.z)); return a < b - 300 ? 0 : b < a - 300 ? 1 : -1; }); expect(g).toEqual([-1, -1, -1, -1]); });
  it('gives every vehicle and aircraft a strong front, a weaker side and a weak back', () => {
    for (const d of Object.values(UNITS)) if (['light', 'heavy', 'air'].includes(d.cls)) { const [f, s, r] = d.armour; expect(f, d.id).toBeLessThan(s); expect(s, d.id).toBeLessThan(r); expect(r / f, d.id).toBeGreaterThan(1.2); }
    const w = mk(), t = put(w, 'abrams', 1, X, Z, 0.7), at = (a: number) => [X + Math.sin(0.7 + a) * 50, Z + Math.cos(0.7 + a) * 50] as const; expect([0, 1.5, 3].map(a => faceOf(t, ...at(a)))).toEqual([0, 1, 2]); expect([0, 1.5, 3].map(a => w.armour(t, ...at(a)))).toEqual(UNITS.abrams.armour); expect(REAR).toBeLessThan(Math.PI);
  });
  it('turns a stopped tank to the gun that can hurt it, not to the nearest ute', () => {
    const w = mk(), t = put(w, 'abrams', 0, X, Z, Math.PI), ute = put(w, 'ute', 1, X + 45, Z), foe = put(w, 'abrams', 1, X, Z + 80); expect(ute.def.cost).toBeLessThan(foe.def.cost); run(w, 8); expect(off(t, foe.x, foe.z)).toBeLessThan(0.3);
  });
  it('keeps a facing the player drew', () => { const w = mk(), t = put(w, 'abrams', 0, X, Z), foe = put(w, 'abrams', 1, X, Z + 80); foe.hp = foe.def.hp; w.issue(0, { k: 'order', ids: [t.id], o: { k: 'move', x: X + 1, z: Z, face: 1.5 } }); run(w, 9); expect(Math.abs(wrap(t.rot - 1.5))).toBeLessThan(0.1); });
  it('backs away from a tank in front instead of turning its back on it', () => {
    const w = mk(), t = put(w, 'abrams', 0, X, Z, 0), foe = put(w, 'abrams', 1, X, Z + 90, Math.PI); t.holdFire = false; run(w, 0.5); w.issue(0, { k: 'order', ids: [t.id], o: { k: 'move', x: X, z: Z - 60 } }); let worst = 0; run(w, 5, () => { worst = Math.max(worst, off(t, foe.x, foe.z)); }); expect(t.z).toBeLessThan(Z - 5); expect(worst).toBeLessThan(1.3);
  });
  it('arms the jump jet with one steady heavy laser and keeps its rockets as the special', () => {
    const p = teamDef('apache', 1), a = teamDef('apache', 0); expect(p.weapons.length).toBe(1); const l = p.weapons[0]; expect(l.name).toBe('Heavy laser'); expect(l.fx).toBe('beam'); expect(l.reload).toBe(BURN.tick); expect(p.abilities).toContain('rocketrun'); expect(a.weapons.length).toBe(2);
    const m = a.weapons[0], dps = (l.dmg * l.acc * l.vs.heavy) / l.reload, was = (m.dmg * m.acc * m.vs.heavy) / m.reload; expect(dps / was).toBeGreaterThan(0.95); expect(dps / was).toBeLessThan(1.3);
    const w = mk(), j = put(w, 'apache', 1, X, Z), t = put(w, 'abrams', 0, X, Z + 100); j.holdFire = false; run(w, 6); expect(t.hp).toBeLessThan(t.def.hp);
  });
  it('gives Australia seven places to the Pact’s five, for a little less each', () => { expect([places(0), places(1)]).toEqual([7, 5]); for (const id of ['abrams', 'boxer', 'at', 'manpad', 'apache']) expect(teamDef(id, 0).cost / UNITS[id].cost, id).toBeLessThan(0.95); });
});
