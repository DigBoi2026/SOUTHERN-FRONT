/* round fourteen */ import { describe, expect, it } from 'vitest'; import '../src/exts'; import { DOME, World, type Unit } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { BUY_ORDER, FINAL, SUPPORT, UNITS, isFinal, priceFor, type SupportId } from '../src/sim/units'; import { place, teamDef } from '../src/sim/sides'; import { LAUNCH, SWARM } from '../src/sim/swarm'; import { NAVAL, PASS, PULSE } from '../src/sim/strikes'; import { CELL, dist, type Team } from '../src/sim/core'; import { specs } from '../scripts/run'; import { rules } from '../scripts/rules'; import { story } from './story';
const X = 1304, Z = 664, mk = (seed = 5, tale = false, map = 'bigeast') => { const w = new World(MAPS[map].make(), seed, specs(1, 1, 1), rules, tale ? story() : null); w.ais.length = 0; w.tier = 3; for (const c of w.cmds) c.cp = 999; return w; };
const run = (w: World, s: number, f?: () => void) => { for (let i = 0; i < s * 20; i++) { w.events.length = 0; w.step(); f?.(); } if (w.xerr.length) throw new Error(w.xerr[0]); };
/** A unit that stays put and keeps quiet. */
const put = (w: World, id: string, team: Team, x: number, z: number): Unit => { const u = w.spawn(id, team, team, x, z); u.holdFire = u.post = true; return u; };
const call = (w: World, id: SupportId, team: Team, x: number, z: number, x2 = x, z2 = z) => expect(w.issue(team, { k: 'support', id, x, z, x2, z2 }), id).toBe(true);
const land = (id: SupportId) => SUPPORT[id].delay + 3;
/** A squad in a house too strong to fall, so what happens to the squad is not the roof coming down. */
const housed = (w: World, team: Team) => { const b = w.buildings.find(q => w.freeRoom(q) > 0 && dist(q.x, q.z, w.map.bases[0].x, w.map.bases[0].z) > 300)!; b.hp = b.max = 1e7; const u = put(w, 'at', team, b.x, b.z); expect(w.enter(u, b)).toBe(true); return { b, u }; };

describe('round fourteen', { timeout: 240000 }, () => {
  it('has fifteen units for Australia and fourteen for the Pact, each with its own odd ones', () => {
    const own = ([0, 1] as const).map(t => BUY_ORDER.filter(i => priceFor(i, UNITS[i].roles[0], t) !== null)), both = ['abrams', 'boxer', 'ute', 'bushmaster' /* round 18: a squad's ride */, 'at', 'manpad', 'recon', 'apache', 'tiger', 'littlebird', 'nasams', 'hercules', 'huntsman' /* round 19: guns are back */];
    expect([...own[0]].sort()).toEqual([...both, 'militia', 'dingo', 'swarm'].sort()); expect([...own[1]].sort()).toEqual([...both, 'gundingo', 'aegis'].sort());
    for (const [id, t] of [['militia', 0], ['swarm', 0], ['aegis', 1]] as [string, Team][]) { const w = mk(), o = (1 - t) as Team; for (const c of w.cmds) { c.rp = 9000; c.role = UNITS[id].roles[0]; } expect(w.issue(o, { k: 'buy', units: [id], x: w.map.bases[o].x, z: w.map.bases[o].z }), id).toBe(false); expect(w.issue(t, { k: 'buy', units: [id], x: w.map.bases[t].x, z: w.map.bases[t].z }), id).toBe(true); }
  });
  it('the swarm truck launches once, then goes home and frees its place', () => {
    const w = mk(), n = w.count(0), u = w.spawn('swarm', 0, 0, X, Z); u.holdFire = true; run(w, 1); expect(w.count(0)).toBe(n + place(teamDef('swarm', 0))); expect(w.ability(u, 'release', 0, 0)).toBe(true); const seen = new Set<number>(); run(w, LAUNCH, () => { for (const b of w.bees) seen.add(b.id); }); expect(seen.size).toBe(SWARM.n); expect(u.state).toBe('active');
    u.abCd = u.abCd.map(() => 0); expect(w.ability(u, 'release', 0, 0)).toBe(false); run(w, 8, () => { for (const b of w.bees) seen.add(b.id); }); expect(seen.size).toBe(SWARM.n); expect(u.state).toBe('leaving'); run(w, 200); expect(w.units.get(u.id)?.state ?? 'dead').toBe('dead'); expect(w.count(0)).toBe(n);
  });
  it('fuel-air gets at a squad indoors', () => { const w = mk(), { b, u } = housed(w, 1); call(w, 'fuelair', 0, b.x, b.z); run(w, land('fuelair')); expect(b.dead).toBe(false); expect(u.state === 'dead' || u.hp < u.def.hp * 0.5).toBe(true); });
  it('the deep rod brings down the building in its circle and no other', () => {
    const w = mk(), b = w.buildings.find(q => w.freeRoom(q) > 0 && !w.buildings.some(o => o !== q && dist(o.x, o.z, q.x, q.z) < SUPPORT.buster.radius))!, far = w.buildings.filter(q => dist(q.x, q.z, b.x, b.z) > SUPPORT.buster.radius * 2 + 20), u = put(w, 'at', 0, b.x, b.z); w.enter(u, b); b.hp = b.max = 1e5; call(w, 'buster', 1, b.x, b.z); run(w, land('buster')); expect(b.dead).toBe(true); expect(u.state === 'dead' || u.hp < u.def.hp * 0.6).toBe(true); expect(far.some(q => q.dead)).toBe(false);
  });
  it('the low pass scatters squads in the open, freezes nobody and kills nobody', () => { /* round 23: a stagger and bad shooting, where it was a stun */
    const w = mk(), s = put(w, 'at', 1, X, Z), v = put(w, 'boxer', 1, X + 10, Z + 20), wide = put(w, 'at', 1, X + PASS.half * 2.5, Z), hp = [s, v, wide].map(u => u.hp); call(w, 'lowpass', 0, X, Z - 130, X, Z + 130); let t0 = 0; run(w, SUPPORT.lowpass.delay + 3, () => { if (!t0 && (s.shaken ?? 0) > w.time) t0 = w.time; });
    expect(t0).toBeGreaterThan(0); expect(s.shaken! - t0).toBeCloseTo(PASS.shaken, 0); expect(s.stag?.k).toBe('dive'); expect(v.stag?.k).toBe('slew'); expect([s, v, wide].map(u => u.hp)).toEqual(hp); expect(v.shaken ?? 0).toBe(0); expect(wide.shaken ?? 0).toBe(0); expect(wide.stag).toBeUndefined();
    const at: [number, number] = [s.x, s.z]; s.post = false; w.issue(1, { k: 'order', ids: [s.id], o: { k: 'move', x: X, z: Z + 50 } }); expect(s.shaken!).toBeGreaterThan(w.time + 2); run(w, 2); expect(dist(s.x, s.z, ...at)).toBeGreaterThan(1.5); run(w, 6); expect(dist(s.x, s.z, ...at)).toBeGreaterThan(5);
  });
  it('bushfire runs past its line through dry grass', () => {
    const w = mk(5, false, 'harvest'), n = w.map.n, len = SUPPORT.bushfire.len!; w.rain = 0; w.wind = [2, 0]; expect(w.map.env.dry).toBeGreaterThan(0.5); let x = 0, z = 0; for (z = 100; z < 440 && !x; z += 12) for (let q = 100; q < 480 && !x; q += 12) { let ok = true; for (let a = -20; a <= 80 && ok; a += CELL) for (let b = 0; b <= len && ok; b += CELL) { const c = Math.floor((z + b) / CELL) * n + Math.floor((q + a) / CELL); if (w.fuel[c] <= 2 || w.nav.bld[c] >= 0) ok = false; } if (ok) x = q; } z -= 12; expect(x).toBeGreaterThan(0);
    const far = () => { let m = 0; for (let c = 0; c < n * n; c++) if (w.fire[c] > 0 || w.burnt[c]) { const px = (c % n + 0.5) * CELL, pz = (Math.floor(c / n) + 0.5) * CELL; if (pz > z - 80 && pz < z + len + 80) m = Math.max(m, Math.abs(px - x)); } return m; };
    call(w, 'bushfire', 0, x, z, x, z + len); run(w, SUPPORT.bushfire.delay + 1.5); const lit = far(); expect(lit).toBeGreaterThan(0); expect(lit).toBeLessThan(SUPPORT.bushfire.radius + 20); run(w, 40); expect(far()).toBeGreaterThan(lit + 25);
  });
  it('the naval strike picks nobody out and falls anywhere in its circle', () => {
    const w = mk(), foes = ['abrams', 'boxer', 'nasams', 'hercules', 'aegis', 'ute'].map((id, i) => put(w, id, 1, X - 45 + (i % 3) * 40, Z - 20 + Math.floor(i / 3) * 40)); for (const u of foes) u.seenT = w.time + 99; call(w, 'seastrike', 0, X, Z); const p = w.strikes.at(-1)!.pts!; expect(p.length).toBe(NAVAL.salvos * NAVAL.guns); /* round 22: naval guns pick nobody out */ expect(p.every(q => q.u < 0 && dist(q.x, q.z, X, Z) <= SUPPORT.seastrike.radius + 1)).toBe(true); expect(Math.max(...p.map(q => q.t)) - Math.min(...p.map(q => q.t))).toBeGreaterThan(20); run(w, land('seastrike') + NAVAL.salvos * NAVAL.gap + 6); expect(foes.some(u => u.hp < u.def.hp)).toBe(true);
  });
  it('air defence can bring the Cessna down short; nothing else does', () => {
    const go = (aa: boolean) => { const w = mk(), t = put(w, 'hercules', 1, X, Z); if (aa) w.spawn('nasams', 1, 1, X + 60, Z - 70); w.rng.chance = () => true; call(w, 'cessna', 0, X, Z); let down = 0; run(w, land('cessna'), () => { down += w.events.filter(e => e.t === 'downed').length; }); return { down, hurt: t.hp < t.def.hp }; }; expect(go(true)).toEqual({ down: 1, hurt: false }); expect(go(false)).toEqual({ down: 0, hurt: true });
  });
  it('the pulse, kept for the story, stops machines, drops aircraft and cuts support', () => {
    expect(FINAL).toEqual(['ghostbat', 'subsoil']); expect((Object.keys(SUPPORT) as SupportId[]).filter(isFinal).sort()).toEqual(['emp', 'ghostbat', 'nuke', 'subsoil']); const w = mk(); w.fund = [999, 999]; expect(w.supportReady(0, 'subsoil')).toBe('off'); expect(w.supportReady(0, 'buster')).toBe('off'); expect(w.supportReady(1, 'ghostbat')).toBe('off'); expect(w.supportReady(0, 'nuke')).toBe('off'); expect(w.supportReady(0, 'ghostbat')).toBeNull();
    const tank = put(w, 'abrams', 0, X, Z), air = put(w, 'apache', 0, X + 40, Z), squad = put(w, 'at', 0, X - 20, Z), mine = put(w, 'abrams', 1, X, Z + 90), out = put(w, 'boxer', 0, X + PULSE.r + 60, Z), hp = [tank.hp, squad.hp, mine.hp]; run(w, 1); w.fireSupport('emp', 1, 1, X, Z, X, Z); run(w, SUPPORT.emp.delay + 0.5);
    expect(air.state === 'dead' || air.state === 'disabled').toBe(true); expect([tank.hp, squad.hp, mine.hp]).toEqual(hp); expect(tank.emp).toBeGreaterThan(PULSE.foe - 2); expect(mine.emp).toBeLessThanOrEqual(PULSE.own); expect(squad.emp).toBe(0); expect(out.emp).toBe(0); expect(w.supportReady(0, 'smoke')).toBe('cooldown');  expect(w.supportReady(1, 'smoke')).toBeNull();
    tank.post = false; const z0 = tank.z; w.issue(0, { k: 'order', ids: [tank.id], o: { k: 'move', x: X, z: Z + 60 } }); run(w, 10); expect(Math.abs(tank.z - z0)).toBeLessThan(0.5); run(w, PULSE.mute); expect(Math.abs(tank.z - z0)).toBeGreaterThan(10); expect(w.supportReady(0, 'smoke')).toBeNull();
  });
  it('the dome soaks up fire from outside, not from inside, and bursts', () => {
    const w = mk(), p = put(w, 'aegis', 1, X, Z), t = put(w, 'boxer', 1, X + 12, Z), off = put(w, 'boxer', 1, X, Z + DOME.r + 15), a = put(w, 'abrams', 0, X, Z - 80), b = put(w, 'at', 0, X + 6, Z - 14), hit = (u: Unit, by: Unit | null, n = 40) => { const h = u.hp; w.hurt(u, n, 0, by ? by.id : -1); const d = h - u.hp; u.hp = h; return d; };
    const bare = hit(t, a); expect(bare).toBeGreaterThan(0); expect(hit(off, a)).toBeCloseTo(bare, 5); expect(w.ability(p, 'dome', 0, 0)).toBe(true); expect(hit(t, a) / bare).toBeCloseTo(1 - DOME.share, 5); expect(hit(t, null) / bare).toBeCloseTo(1 - DOME.share, 5); expect(hit(t, b)).toBeCloseTo(bare, 5); expect(hit(off, a)).toBeCloseTo(bare, 5);
    w.events.length = 0; let left = p.dome!; for (let i = 0; i < 400 && p.dome! > 0; i++) { hit(t, a, 200); expect(p.dome!).toBeLessThan(left); left = p.dome!; } expect(p.dome).toBe(0); expect(w.events.some(e => e.t === 'domeout')).toBe(true); expect(hit(t, a)).toBeCloseTo(bare, 5);
  });
  it('keeps shelved supports and units out of skirmish, and in the missions', () => {
    const w = mk(), v = mk(5, true), L = (Object.keys(SUPPORT) as SupportId[]).filter(k => SUPPORT[k].shelved); expect(L.length).toBeGreaterThanOrEqual(11); v.fund = [999, 999];
    for (const k of L) for (const c of [0, 1]) { expect(w.supportReady(c, k), k).toBe('off'); expect(w.issue(c, { k: 'support', id: k, x: X, z: Z, x2: X, z2: Z }), k).toBe(false); expect(v.supportReady(c, k), k).toBeNull(); } expect(w.strikes.length).toBe(0);
    for (const k of ['drone', 'smoke'] as SupportId[]) for (const c of [0, 1]) expect(w.supportReady(c, k), k).toBeNull(); /* round 18: the rest belong to one side */
    for (const d of Object.values(UNITS).filter(u => u.shelved && !u.crew)) { expect(BUY_ORDER, d.id).not.toContain(d.id); expect(priceFor(d.id, d.roles[0], 0), d.id).toBeNull(); expect(v.spawn(d.id, 1, 1, X, Z).def.id).toBe(d.id); }
  });
});
