/* round nineteen */ import { describe, expect, it } from 'vitest'; import '../src/exts'; import { World, type Unit } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import type { Team } from '../src/sim/core'; import { dist } from '../src/sim/core'; import { ABILITY_AIM, ABILITY_KEY, ABILITIES, EXTRA, GUN_MIN, PHOS, SPECIAL, gunKey, gunRounds, priceFor, type AbilityId } from '../src/sim/units'; import { SALVO } from '../src/sim/guided'; import { teamDef } from '../src/sim/sides'; import { specs } from '../scripts/run'; import { rules } from '../scripts/rules';
const X = 1304, Z = 700;
const mk = (seed = 5) => { const w = new World(MAPS.bigeast.make(), seed, specs(1, 1, 1), rules, null); w.ais.length = 0; w.tier = 3; for (const c of w.cmds) { c.cp = 999; c.human = true; } return w; };
const put = (w: World, id: string, t: Team, x: number, z: number): Unit => { const u = w.spawn(id, t, t, x, z); u.holdFire = u.post = true; return u; };
const run = (w: World, s: number, f?: () => void) => { for (let i = 0; i < s * 20; i++) { w.events.length = 0; w.step(); f?.(); } if (w.xerr.length) throw new Error(w.xerr[0]); };
describe('artillery and aimed specials', { timeout: 240000 }, () => {
  it('keeps F for the guns: missiles and special shots have no key and need a unit', () => {
    for (const id of Object.keys(ABILITIES) as AbilityId[]) { expect(['', 'R', 'C']).toContain(ABILITY_KEY[id]); if (EXTRA[id] || SPECIAL[id] || id === 'rocketrun') { expect(ABILITY_KEY[id], id).toBe(''); expect(ABILITY_AIM[id], id).toBe('enemy'); } }
    expect(ABILITY_KEY.release).toBe('R'); expect(ABILITY_AIM.release).toBeUndefined(); expect(ABILITY_KEY.dismount).toBe(''); /* round 22: the swarm is one press; U gets everybody out */
    expect(gunRounds(false).map((_, i) => gunKey('FRC'[i], false))).toEqual(gunRounds(false)); for (const T of [0, 1] as const) expect(priceFor('huntsman', 'support', T)).toBeGreaterThan(450);
  });
  it.each([0, 1] as const)('counts down to the first round and lands it around the spot, side %i', T => {
    const w = mk(), g = put(w, 'huntsman', T, X, Z), tx = X + 300; g.artyCd = 0; const ask = (x: number) => w.issue(T, { k: 'arty', ids: [g.id], type: 'standard', x, z: Z, x2: x, z2: Z });
    expect(ask(X + GUN_MIN - 10)).toBe(false); expect(ask(tx)).toBe(true); const s = w.strikes[0], due = s.t, L: number[] = []; let first = 0; run(w, 32, () => { for (const e of w.events) if (e.t === 'boom' && e.size === 'arty') { first ||= w.time; L.push(dist(e.x, e.z, tx, Z)); } });
    expect(Math.abs(first - due)).toBeLessThan(0.3); expect(due).toBeGreaterThan(6); expect(due).toBeLessThan(20); /* round 22: one order, one round, close to the mark */ expect(L.length).toBe(1); expect(L[0]).toBeLessThan(12); expect(g.artyCd).toBeLessThanOrEqual(0);
  });
  it('burns squads in the cloud, hardly marks a tank, and goes out', () => {
    const w = mk(), g = put(w, 'huntsman', 0, X, Z), sq = put(w, 'at', 1, X + 200, Z), tank = put(w, 'abrams', 1, X + 200, Z + 5); sq.post = tank.post = false; w.zone('smoke', X + 200, Z, 12, PHOS.secs, 0, 0).burn = 0; void g; const h = sq.hp, H = tank.hp; run(w, 2); expect(h - sq.hp).toBeGreaterThan(20); expect(H - tank.hp).toBeLessThan(40);
    run(w, PHOS.secs + 1); expect(w.zones.some(z => z.burn !== undefined)).toBe(false);
  });
  it('sends the salvo after the unit clicked, wherever it goes, and not at bare ground', () => {
    const w = mk(), u = put(w, 'apache', 0, X, Z), t = put(w, 'boxer', 1, X + 110, Z), eye = put(w, 'recon', 0, X + 60, Z + 30); void eye; u.lift = 1; t.post = false; t.hp = 1e6; run(w, 1);
    expect(w.issue(0, { k: 'ability', ids: [u.id], id: 'rocketrun', x: X + 100, z: Z, at: true })).toBe(false); expect(w.issue(0, { k: 'ability', ids: [u.id], id: 'rocketrun', x: t.x, z: t.z, tgt: t.id })).toBe(true); w.issue(1, { k: 'order', ids: [t.id], o: { k: 'move', x: X + 110, z: Z + 60 } });
    const x0 = t.z, L: number[] = []; run(w, 9, () => { for (const e of w.events) if (e.t === 'boom' && e.r === SALVO.r) L.push(dist(e.x, e.z, t.x, t.z)); }); expect(L.length).toBe(SALVO.n); expect(Math.max(...L)).toBeLessThan(6); expect(Math.abs(t.z - x0)).toBeGreaterThan(15);
  });
  it('still reports a kill once the wreck has gone', () => {
    const w = mk(), u = put(w, 'apache', 0, X, Z), t = put(w, 'ute', 1, X + 110, Z); u.lift = 1; t.post = false; run(w, 0.5); expect(w.issue(0, { k: 'ability', ids: [u.id], id: 'rocketrun', x: t.x, z: t.z, tgt: t.id })).toBe(true); const s = w.strikes[0]; let said = 0; run(w, 22, () => { for (const e of w.events) if (e.t === 'result' && e.s === s.id) said = e.kills; }); expect(said).toBeGreaterThan(0); expect(s.felled).toEqual([0, 1, 0, 0]);
  });
  it('stops the salvo when the aircraft is lost', () => { const w = mk(), u = put(w, 'apache', 0, X, Z), t = put(w, 'abrams', 1, X + 110, Z); u.lift = 1; run(w, 0.5); expect(w.issue(0, { k: 'ability', ids: [u.id], id: 'rocketrun', x: t.x, z: t.z, tgt: t.id })).toBe(true); w.hurt(u, 99999, -1, -1, true, 'x'); run(w, 0.2); expect(w.shells.filter(q => q.kind === 'guided').length).toBeLessThanOrEqual(1); });
  it('sends the swarm at the unit clicked', () => {
    const w = mk(), u = put(w, 'swarm', 0, X, Z), near = put(w, 'at', 1, X - 40, Z), t: Unit = put(w, 'boxer', 1, X + 80, Z); run(w, 1); const a = teamDef('swarm', 0).abilities; expect(a).toContain('release'); expect(w.issue(0, { k: 'ability', ids: [u.id], id: 'release', x: t.x, z: t.z, tgt: t.id })).toBe(true); run(w, 2.4); expect(w.bees.length).toBeGreaterThan(5); expect(w.bees.every(b => b.tgt === t.id || (b.out && b.tgt < 0))).toBe(true); void near; run(w, 12); expect(t.state === 'active' ? t.hp : 0).toBeLessThan(t.def.hp * 0.7);
  });
});
