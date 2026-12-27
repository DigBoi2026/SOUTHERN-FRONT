/* round twelve */ import { describe, expect, it } from 'vitest'; import '../src/exts'; import { World, SHRIKE } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { BUY_ORDER, SUPPORT, UNITS, priceFor, supportAs, type SupportId } from '../src/sim/units'; import { PACT, batch, teamDef } from '../src/sim/sides'; import { LAUNCH, SWARM, bees } from '../src/sim/swarm'; import { whips } from '../src/render/pactfire'; import { dist } from '../src/sim/core'; import { specs } from '../scripts/run'; import { rules } from '../scripts/rules';
const mk = (seed = 5) => { const w = new World(MAPS.bigeast.make(), seed, specs(1, 1, 1), rules); w.ais.length = 0; return w; }, X = 1304, Z = 664, run = (w: World, s: number, f?: () => void) => { for (let i = 0; i < s * 20; i++) { w.events.length = 0; w.step(); f?.(); } };
describe('round twelve', { timeout: 60000 }, () => {
  it('keeps the Hunter-Killer as a machine you field, and out of Pact support', () => {
    expect(UNITS.littlebird.enemyName).toBe('Hunter-Killer'); for (const id of Object.keys(SUPPORT) as SupportId[]) { const s = supportAs(id, 1); expect(s.name + s.desc, id).not.toMatch(/Hunter/); }
    const w = mk(), c = w.cmds.findIndex(q => q.team === 1); w.fireSupport('gunships', 1, c, X, Z, X, Z); run(w, 12); const L = w.list.filter(u => u.team === 1).map(u => u.def.id); expect(L).toContain('apache'); expect(L).not.toContain('littlebird');
  });
  it('the Shrike paints its target for three seconds first, and smoke breaks the lock', () => {
    const go = (smoke: boolean) => { const w = mk(), c = w.cmds.findIndex(q => q.team === 1), t = w.spawn('boxer', 0, 0, X, Z + 10); t.holdFire = true; w.fireSupport('drone', 1, c, X, Z, X, Z); let mark = -1, zap = -1; run(w, 9, () => { for (const e of w.events) { if (e.t === 'mark' && mark < 0) { mark = w.time; if (smoke) w.zone('smoke', t.x, t.z, 15, 13, 0, 0); } if (e.t === 'zap' && zap < 0) zap = w.time; } }); return { mark, zap }; };
    const a = go(false), b = go(true); expect(a.zap - a.mark).toBeGreaterThanOrEqual(SHRIKE.lock - 0.01); expect(a.zap - a.mark).toBeLessThan(SHRIKE.lock + 0.6); expect(b.mark).toBeGreaterThan(0); expect(b.zap).toBe(-1);
  });
  it('gives every Pact squad a railgun with the figures it had, but for the twists it is listed with', () => {
    for (const id of ['rifle', 'at', 'militia', 'engineer', 'recon']) teamDef(id, 1).weapons.forEach((w, i) => { const a = teamDef(id, 0).weapons[i]; expect(w.look, id).toBe('rail'); expect(w.dmg, id).toBeCloseTo(a.dmg * (i ? 1 : PACT[id]?.dmg ?? 1), 6); expect(w.reload).toBe(a.reload); expect(a.look).toBeUndefined(); if (w.kind === 'bullet') expect(w.fx).toBe('whip'); });
    expect(teamDef('gundingo', 1).weapons[0].look).toBe('laser'); for (const r of [1, 5.2]) expect(whips(r).every((t, i, L) => !i || t > L[i - 1])).toBe(true); expect(whips(5.2).length).toBe(2);
  });
  it('the swarm truck lets at least 50 drones go in every direction, and they fall when the battery dies', () => {
    const w = mk(), u = w.spawn('swarm', 0, 0, X, Z); run(w, 1); expect(w.ability(u, 'release', 0, 0)).toBe(true); expect(w.ability(u, 'release', 0, 0)).toBe(false); const seen = new Set<number>(), side = new Set<number>(); let fell = 0, drift = 0; const x0 = u.x, z0 = u.z;
    run(w, LAUNCH + SWARM.battery + 6, () => { if (u.state === 'active') drift = Math.max(drift, dist(u.x, u.z, x0, z0)); for (const b of w.bees) { seen.add(b.id); if (dist(b.x, b.z, u.x, u.z) > 25) side.add(Math.floor(((Math.atan2(b.x - u.x, b.z - u.z) + Math.PI) / 6.2832) * 8) % 8); } for (const e of w.events) if (e.t === 'bee' && e.hit < 0) fell++; });
    expect(bees(0)).toBeGreaterThanOrEqual(50); expect(seen.size).toBe(SWARM.n); expect(side.size).toBe(8); expect(fell).toBe(SWARM.n); expect(w.bees.length).toBe(0); expect(drift).toBeLessThan(1) /* it stands still until it is empty and leaves */;
  });
  it('a drone does little on its own, never hits its own side, and a dead truck launches no more', () => {
    const w = mk(), u = w.spawn('swarm', 0, 0, X, Z), f = w.spawn('rifle', 0, 0, X + 20, Z + 20), t = w.spawn('abrams', 1, 1, X, Z + 60); u.holdFire = f.holdFire = t.holdFire = true; run(w, 1); const h = f.hp; w.ability(u, 'release', 0, 0); let hits = 0, one = 0, last = t.hp; run(w, 20, () => { const n = w.events.filter(e => e.t === 'bee' && e.hit === t.id).length; hits += n; if (n === 1) one = Math.max(one, last - t.hp); last = t.hp; }); expect(hits).toBeGreaterThan(5); expect(one / t.def.hp).toBeLessThan(0.03); expect(f.hp).toBeGreaterThanOrEqual(h);
    const v = mk(), k = v.spawn('swarm', 0, 0, X, Z); run(v, 1); v.ability(k, 'release', 0, 0); run(v, 2.5); const n = v.bees.length; k.hp = 1; v.hurt(k, 9999, 1, -1); run(v, 2); expect(n).toBeGreaterThan(5); expect(v.bees.length).toBeLessThanOrEqual(n + 1);
  });
  it('half the units or more differ between the sides, and each difference cuts both ways', () => {
    const own = ([0, 1] as const).map(t => BUY_ORDER.filter(i => priceFor(i, UNITS[i].roles[0], t) !== null)); expect(own.map(l => l.length)).toEqual([14, 13]);
    const diff = own[1].filter(i => i !== 'militia' && (PACT[i]?.cost !== undefined || PACT[i]?.hp !== undefined || !own[0].includes(i) || batch(i, 0) !== batch(i, 1))); expect(diff).toEqual(expect.arrayContaining(['abrams', 'boxer', 'ute', 'at', 'gundingo', 'apache', 'tiger', 'littlebird', 'aegis'])); expect(diff.length).toBeLessThanOrEqual(10); expect(teamDef('at', 1).weapons[0].look).toBe('rail');
    for (const i of diff) if (i !== 'at' /* its lance cannot be fired over a hill, a Javelin can: see clearShot */ && own[0].includes(i) && PACT[i] && batch(i, 0) === batch(i, 1)) { /* the ute's downside is that you get one, not two */ const k = PACT[i], r = [k.speed, k.range, k.dmg, k.hp, k.sight, k.cost === undefined ? undefined : 1 / k.cost].filter((v): v is number => v !== undefined); expect(Math.max(...r), i).toBeGreaterThan(1); expect(Math.min(...r), i).toBeLessThan(1); }
  });
});
