/* round twenty */ import { describe, expect, it } from 'vitest'; import '../src/exts'; import { World, type Unit } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { FIRE_MISSIONS, SUPPORT, UNITS, WEIGHT, weighty, type SupportId } from '../src/sim/units'; import { HEAVE, PIT } from '../src/sim/strikes'; import { LANCE, PODS } from '../src/sim/guided'; import { dist, type Team } from '../src/sim/core'; import { specs } from '../scripts/run'; import { rules } from '../scripts/rules';
const X = 1304, Z = 664, mk = (seed = 5) => { const w = new World(MAPS.bigeast.make(), seed, specs(1, 1, 1), rules, null); w.ais.length = 0; w.tier = 3; for (const c of w.cmds) { c.cp = 999; c.human = true; } w.fund = [999, 999]; return w; };
const run = (w: World, s: number, f?: () => void) => { for (let i = 0; i < s * 20; i++) { w.events.length = 0; w.step(); f?.(); } if (w.xerr.length) throw new Error(w.xerr[0]); };
const put = (w: World, id: string, t: Team, x: number, z: number): Unit => { const u = w.spawn(id, t, t, x, z); u.holdFire = u.post = true; return u; };
const call = (w: World, id: SupportId, t: Team) => expect(w.issue(t, { k: 'support', id, x: X, z: Z, x2: X, z2: Z }), id).toBe(true);
describe('round twenty', { timeout: 240000 }, () => {
  it('makes every gun slower and every shot heavier', () => {
    const slow = { ...UNITS.abrams.weapons[0], reload: 10, dmg: 100 }, quick = { ...slow, reload: 1 }; expect(weighty(slow).reload).toBeCloseTo(15); expect(weighty(quick).reload).toBeCloseTo(2.1); /* round 22: slower once more */
    for (const w of [slow, quick]) { const h = weighty(w); expect(h.dmg / h.reload / (w.dmg / w.reload)).toBeCloseTo(WEIGHT.gain); } expect(FIRE_MISSIONS.standard.shells).toBe(1);
    const w = mk(), t = put(w, 'abrams', 0, 1290, 610); t.holdFire = false; t.rot = Math.PI; put(w, 'abrams', 1, 1290, 535); const at: number[] = []; run(w, 40, () => { for (const e of w.events) if (e.t === 'shot' && e.u === t.id && e.w === 0) at.push(w.time); }); expect(at.length).toBeGreaterThan(1); expect(at[1] - at[0]).toBeGreaterThan(14);
  });
  it('drops the ground out from under a sub-soil strike and leaves a crater far wider than a rod', () => {
    const w = mk(), foe = put(w, 'boxer', 0, X + 30, Z), out = put(w, 'boxer', 0, X + SUPPORT.subsoil.radius + 25, Z), h0 = w.ground(X, Z), hp = out.hp; call(w, 'subsoil', 1); run(w, SUPPORT.subsoil.delay + 0.5); expect(foe.hp).toBe(foe.def.hp); run(w, HEAVE); expect(foe.state === 'dead' || foe.state === 'disabled').toBe(true); expect(out.hp).toBe(hp); expect(h0 - w.ground(X, Z)).toBeGreaterThan(PIT.deep * 0.7); expect(PIT.r).toBeGreaterThan(40);
  });
  it('punches one deep narrow hole with a rod', () => { const w = mk(), t = put(w, 'abrams', 0, X, Z), h0 = w.ground(X, Z); let n = 0; call(w, 'buster', 1); run(w, SUPPORT.buster.delay + 1, () => { n += w.events.filter(e => e.t === 'boom' && e.size === 'rod').length; }); expect(n).toBe(1); expect(t.state === 'dead' || t.state === 'disabled').toBe(true); expect(h0 - w.ground(X, Z)).toBeGreaterThan(0.8); });
  it('sends thirty rods in a rail storm', () => { const w = mk(); let n = 0; call(w, 'rockets', 1); run(w, SUPPORT.rockets.delay + 48, () => { n += w.events.filter(e => e.t === 'boom' && e.size === 'rod').length; }); expect(n).toBe(30); });
  it('leaves small fires behind the lance', () => { const w = mk(); call(w, 'skylance', 1); let n = 0; run(w, SUPPORT.skylance.delay + LANCE.secs + 0.2, () => { n = Math.max(n, w.burning.filter(c => dist((c % w.map.n + 0.5) * 4, (Math.floor(c / w.map.n) + 0.5) * 4, X, Z) < 40).length); }); expect(n).toBeGreaterThan(0); });
  it('drops two squads of heavy infantry and nothing else', () => { expect(PODS.squads).toEqual(['at', 'at']); });
});
