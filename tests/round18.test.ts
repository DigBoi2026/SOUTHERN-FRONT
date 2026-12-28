import { describe, expect, it } from 'vitest'; import '../src/exts'; import { GLANCE, World, type Unit } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import type { Role } from '../src/sim/core'; import { BUY_ORDER, EXTRA, GROUPS, RIDES, SUPPORT, UNITS, orderCost, priceFor, supportCost, type SupportId } from '../src/sim/units'; import { LANCE, PODS, SALVO, podAt } from '../src/sim/guided'; import { batch, place, teamDef } from '../src/sim/sides'; import { dist, type Team } from '../src/sim/core'; import { MAX_UNITS } from '../src/sim/pace'; import { specs } from '../scripts/run'; import { rules } from '../scripts/rules';
const X = 1304, Z = 664, mk = (seed = 5) => { const w = new World(MAPS.bigeast.make(), seed, specs(1, 1, 1), rules, null); w.ais.length = 0; w.tier = 3; for (const c of w.cmds) { c.cp = 999; c.human = true; } return w; };
const run = (w: World, s: number, f?: () => void) => { for (let i = 0; i < s * 20; i++) { w.events.length = 0; w.step(); f?.(); } if (w.xerr.length) throw new Error(w.xerr[0]); };
const put = (w: World, id: string, t: Team, x: number, z: number): Unit => { const u = w.spawn(id, t, t, x, z); u.holdFire = u.post = true; return u; };
const R: Role[] = ['infantry', 'armour', 'air', 'support'];

describe('round eighteen', { timeout: 60000 }, () => {
  it('shares four supports and gives the rest to one side only', () => {
    const w = mk(), L = (Object.keys(SUPPORT) as SupportId[]).filter(k => !SUPPORT[k].shelved && true), has = (c: number) => L.filter(k => w.supportReady(c, k) !== 'off').sort();
    expect(has(0).filter(k => has(1).includes(k))).toEqual(['buster', 'drone', 'seastrike', 'smoke']);
    expect(has(0).filter(k => !has(1).includes(k))).toEqual(['brigade', 'bushfire', 'cessna', 'fuelair', 'ghostbat', 'gunrun', 'lowpass']); expect(has(1).filter(k => !has(0).includes(k))).toEqual(['emp', 'mend', 'pods', 'rockets', 'shrikerun', 'skylance']);
  });
  it('sells one half-price ride with each squad and none without', () => {
    for (const T of [0, 1] as const) for (const r of R) { const ride = RIDES.find(i => teamDef(i, T).carry)!, one = priceFor('at', r, T)!, full = priceFor(ride, r, T)!; expect(orderCost([ride], r, T)).toBe(full); const pair = orderCost(['at', ride], r, T); expect(pair).toBeLessThan(one + full * 0.62); expect(orderCost([ride, 'at'], r, T)).toBe(pair); expect(orderCost(['at', ride, ride], r, T)).toBe(pair + full); }
  });
  it('offers groups that can be bought and that fit in the field', () => {
    for (const r of R) for (const T of [0, 1] as const) for (const g of GROUPS[r][T]) { for (const i of g.ids) expect(priceFor(i, r, T), g.name + i).not.toBeNull(); expect(g.ids.reduce((n, i) => n + place(teamDef(i, T)) * batch(i, T), 0), g.name).toBeLessThanOrEqual(MAX_UNITS); }
  });
  it('lands a squad inside the ride it was bought with', () => {
    for (const T of [0, 1] as const) { const w = mk(), c = w.cmds[T]; c.role = 'infantry'; c.rp = 5000; const ids = T ? ['at', 'bushmaster'] : ['at', 'ute'], b = w.map.bases[T]; expect(w.issue(T, { k: 'buy', units: ids, x: b.x, z: b.z })).toBe(true); expect(5000 - c.rp).toBeCloseTo(orderCost(ids, 'infantry', T), 0); run(w, 9); const s = w.list.find(u => u.owner === T && u.def.id === 'at')!; expect(s.state).toBe('embarked'); expect(w.units.get(s.carrier)!.cargo).toContain(s.id); }
  });
  it('steers the lance after the mouse, slowly', () => {
    const w = mk(); expect(w.issue(1, { k: 'support', id: 'skylance', x: X, z: Z, x2: X, z2: Z })).toBe(true); const s = w.strikes[w.strikes.length - 1]; run(w, SUPPORT.skylance.delay); const x0 = s.g!.x; expect(w.issue(0, { k: 'steer', x: X + 200, z: Z })).toBe(false); expect(w.issue(1, { k: 'steer', x: X + 200, z: Z })).toBe(true); run(w, 4); expect(s.g!.x - x0).toBeGreaterThan(LANCE.speed * 3); expect(s.g!.x - x0).toBeLessThan(LANCE.speed * 4.3); run(w, 5); expect(w.issue(1, { k: 'steer', x: X, z: Z })).toBe(false);
  });
  it('steers the salvo onto a target it was not fired at, and stops if the aircraft is lost', () => {
    for (const die of [false, true]) { const w = mk(), u = put(w, 'apache', 0, X, Z), t = put(w, 'abrams', 1, X + 130, Z + 25); u.lift = 1; expect(w.ability(u, 'rocketrun', X + 130, Z - 25)).toBe(true); expect(w.shells.filter(q => q.kind === 'guided').length).toBe(SALVO.n); w.issue(0, { k: 'steer', x: t.x, z: t.z }); if (die) { w.hurt(u, 99999, -1, -1, true, 'x'); run(w, 0.2); expect(w.shells.filter(q => q.kind === 'guided').length).toBeLessThanOrEqual(1); } else { run(w, 8, () => w.issue(0, { k: 'steer', x: t.x, z: t.z })); expect(t.hp).toBeLessThan(t.def.hp * 0.6); } }
  });
  it('drops pods that crush what is under them and leave squads who go home', () => {
    const w = mk(); put(w, 'recon', 1, X - 50, Z); run(w, 1); const n = w.count(1); expect(w.issue(1, { k: 'support', id: 'pods', x: X, z: Z, x2: X, z2: Z })).toBe(true); const s = w.strikes[w.strikes.length - 1], [px, pz] = podAt(s, 0), v = put(w, 'ute', 0, px, pz); run(w, SUPPORT.pods.delay + 1); expect(v.state).toBe('dead'); const L = w.list.filter(u => u.free && u.team === 1 && u.life < Infinity); expect(L.length).toBe(PODS.squads.length); expect(w.count(1)).toBe(n);
    const far = mk(); expect(far.issue(1, { k: 'support', id: 'pods', x: X, z: Z, x2: X, z2: Z })).toBe(false); // nobody can see it
  });
  it('repairs half of every vehicle in the swarm', () => { const w = mk(), v = put(w, 'abrams', 1, X, Z); v.hp = v.def.hp * 0.3; w.issue(1, { k: 'support', id: 'mend', x: X, z: Z, x2: X, z2: Z }); run(w, SUPPORT.mend.delay + 1); expect(v.hp / v.def.hp).toBeGreaterThan(0.75); expect(supportCost('mend', 1)).toBeGreaterThan(0); });
  it('throws rounds off the front of a main battle tank and never off its back', () => {
    const w = mk(), t = put(w, 'abrams', 0, X, Z), gun = UNITS.abrams.weapons[0], hit = (d: number, u = t) => { let n = 0; for (let i = 0; i < 300; i++) { w.events.length = 0; u.hp = u.def.hp; (w as any).land(gun, u.x + Math.sin(u.rot) * d, u.z + Math.cos(u.rot) * d, u, 1, -1, 1, 1); n += +w.events.some(e => e.t === 'glance'); } return n / 300; };
    expect(hit(60)).toBeGreaterThan(GLANCE.front.abrams - 0.1); expect(hit(60)).toBeLessThan(GLANCE.front.abrams + 0.1); expect(hit(-60)).toBe(0); expect(hit(60, put(w, 'boxer', 0, X + 60, Z))).toBe(0);
  });
  it('makes squads on their own point hard to shift for anything but a tank', () => {
    const w = mk(), p = w.points[0], c = p.circles[0], at = w.nav.nearest(0, c.x, c.z, 20)!; p.owner = 0; const u = put(w, 'at', 0, at[0], at[1]), foe = (id: string) => put(w, id, 1, X, Z), car = foe('boxer'), tank = foe('abrams');
    const take = (by: Unit) => { u.hp = u.def.hp; w.hurt(u, 20, 1, by.id, false, 'x'); return u.def.hp - u.hp; }; run(w, 0.5); const c0 = take(car), t0 = take(tank); u.hp = u.def.hp; run(w, 16, () => { p.owner = 0; }); expect(take(car)).toBeLessThan(c0 * 0.7); expect(take(tank)).toBeGreaterThanOrEqual(t0 * 0.95); expect(dist(u.x, u.z, c.x, c.z)).toBeLessThan(c.r + 6);
  });
  it.each(([0, 1] as const).flatMap(T => BUY_ORDER.filter(i => priceFor(i, UNITS[i].roles[0], T) !== null).map(id => [id, T] as const)))('gives every unit on sale one shot at something its own weapons cannot hurt: %s, side %i', (id, T) => {
      const d = teamDef(id, T), L = d.abilities.filter(a => EXTRA[a]); expect(L.length, id + T).toBe(1); const q = EXTRA[L[0]]!, foe = q.on[0] === 'air' ? 'tiger' : q.on[0] === 'inf' ? 'at' : 'abrams', w = mk(), o = (1 - T) as Team, u = put(w, id, T, X, Z), t = put(w, foe, o, X + 60, Z), no = put(w, q.on[0] === 'inf' ? 'boxer' : 'at', o, X + 55, Z + 12); if (t.def.cls === 'air') t.lift = 1; run(w, 1);
      const ask = (e: Unit) => w.issue(w.cmds.findIndex(c => c.id === u.owner), { k: 'ability', ids: [u.id], id: L[0], x: e.x, z: e.z, tgt: e.id }); expect(ask(no), id + T).toBe(false); const h = t.hp; let n = 0; for (let i = 0; i < 6 && t.hp >= h; i++) { u.abCd = u.abCd.map(() => 0); n += +ask(t); run(w, 3); } expect(n, id + T).toBeGreaterThan(0); expect(t.hp, id + T).toBeLessThan(h);
  });
  it('lands the salvo on the spot clicked unless its owner takes hold of it', () => {
    const w = mk(), u = put(w, 'apache', 0, X, Z); u.lift = 1; w.ability(u, 'rocketrun', X + 120, Z); expect(w.issue(0, { k: 'steer', x: X, z: Z + 100, only: 'skylance' })).toBe(false); const L: number[] = []; for (let i = 0; i < 160; i++) { w.events.length = 0; w.step(); for (const e of w.events) if (e.t === 'boom' && e.r === SALVO.r) L.push(dist(e.x, e.z, X + 120, Z)); } expect(L.length).toBe(SALVO.n); expect(Math.max(...L)).toBeLessThan(4);
  });
});
describe('the Light Brigade and the numbers edge', { timeout: 60000 }, () => {
  const fresh = () => mk(7);
  it('takes the circle anywhere, scatters it, leaves the rest, and stuns them for a moment', () => {
    const w = fresh(), L = [0, 1, 2].map(i => w.spawn('rifle', 0, 0, 1300 + i * 6, 660)), car = w.spawn('bushmaster', 0, 0, 1304, 672), out = w.spawn('rifle', 0, 0, 1400, 660), foe = w.spawn('rifle', 1, 1, 1306, 668);
    for (const u of [...L, car, out, foe]) u.holdFire = true;
    expect(w.issue(0, { k: 'support', id: 'brigade', x: 1304, z: 664, x2: 600, z2: 1330 })).toBe(true); let jumps = 0; for (let i = 0; i < 20 * 4.3; i++) { w.events.length = 0; w.step(); jumps += w.events.filter(e => e.t === 'jump').length; }
    expect(jumps).toBe(4); const at = [...L, car]; for (const u of at) { expect(Math.hypot(u.x - 600, u.z - 1330)).toBeLessThan(62); expect(u.stun!).toBeGreaterThan(w.time); }
    for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(at[i].x - at[j].x, at[i].z - at[j].z)).toBeGreaterThan(2); expect(Math.hypot(out.x - 1400, out.z - 660)).toBeLessThan(12); expect(foe.x).toBeGreaterThan(1200);
  });
  it('costs nothing over empty ground, and the Pact cannot call it', () => { const w = fresh(); expect(w.issue(0, { k: 'support', id: 'brigade', x: 1304, z: 664, x2: 600, z2: 1330 })).toBe(false); expect(w.cmds[0].supCd.brigade ?? 0).toBe(0); w.spawn('rifle', 1, 1, 1304, 664); expect(w.supportReady(1, 'brigade')).toBe('off'); });
  it('Australia has one more place and lighter hulls, with the same guns', () => { const w = fresh(); expect(w.limit(0)).toBe(w.limit(1) + 1); for (const id of ['abrams', 'boxer', 'apache']) { const a = teamDef(id, 0), d = UNITS[id]; expect(a.hp).toBeLessThan(d.hp); expect(a.weapons).toEqual(d.weapons); } expect(teamDef('rifle', 0).hp).toBe(UNITS.rifle.hp); });
});
