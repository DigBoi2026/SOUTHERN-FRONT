/* round twenty-one */ import { describe, expect, it } from 'vitest'; import '../src/exts'; import { World, type Unit } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { FIRE_MISSIONS, SUPPORT, UNITS, type SupportId } from '../src/sim/units'; import { teamDef } from '../src/sim/sides'; import { onRoof, roofed, tall } from '../src/sim/roof'; import { DASH, SALVO, share } from '../src/sim/guided'; import { dist, type Team } from '../src/sim/core'; import { specs } from '../scripts/run'; import { rules } from '../scripts/rules';
const X = 1304, Z = 664, mk = (seed = 5) => { const w = new World(MAPS.bigeast.make(), seed, specs(1, 1, 1), rules, null); w.ais.length = 0; w.tier = 3; for (const c of w.cmds) { c.cp = 999; c.human = true; } return w; };
const run = (w: World, s: number, f?: () => void) => { for (let i = 0; i < s * 20; i++) { w.events.length = 0; w.step(); f?.(); } if (w.xerr.length) throw new Error(w.xerr[0]); };
const put = (w: World, id: string, t: Team, x: number, z: number): Unit => { const u = w.spawn(id, t, t, x, z); u.holdFire = u.post = true; return u; };
const upstairs = (w: World, id: string) => { const b = w.buildings.find(q => tall(q) && w.freeRoom(q) > 0)!, u = put(w, id, 0, b.x, b.z + b.d); w.issue(0, { k: 'order', ids: [u.id], o: { k: 'garrison', x: b.x, z: b.z, id: b.id } }); for (let i = 0; i < 60 && u.state !== 'garrison'; i++) run(w, 0.5); return { b, u }; };
describe('round twenty-one', { timeout: 240000 }, () => {
  it('lets squads see further than tanks, and reach further than a tank or gunship does', () => {
    for (const T of [0, 1] as const) { const g = (id: string) => teamDef(id, T); for (const id of ['at', 'manpad', 'recon']) expect(g(id).sight, id).toBeGreaterThan(g('abrams').sight * 1.3); expect(g('at').weapons[0].range).toBeGreaterThan(teamDef('abrams', 0).weapons[0].range * 1.2); expect(g('manpad').weapons[0].range).toBeGreaterThan(teamDef('apache', 1).weapons[0].range); }
  });
  it('puts the launcher on the roof of a tall building, sees from there, and comes down when the roof is wrecked', () => {
    const w = mk(), { b, u } = upstairs(w, 'at'); expect(u.state).toBe('garrison'); expect(onRoof(w, u)).toBe(b); expect(w.eye(u) - w.ground(u.x, u.z)).toBeGreaterThan(b.h); b.hp = b.max * 0.3; expect(roofed(b)).toBe(false); expect(onRoof(w, u)).toBe(null); expect(w.eye(u) - w.ground(u.x, u.z)).toBeLessThan(9.1);
  });
  it('makes a hidden first volley hit far harder than a shot in plain sight', () => {
    const hit = (hide: boolean) => { const w = mk(), { u } = upstairs(w, 'at'), t = put(w, 'abrams', 1, u.x, u.z); t.seenT = 1e9; const D = 90; for (let a = 0; a < 6.28; a += 0.2) { const x = u.x + Math.cos(a) * D, z = u.z + Math.sin(a) * D; if (w.ray(u.x, w.eye(u), u.z, x, w.ground(x, z) + 2.6, z, u.bld)) { t.x = x; t.z = z; break; } } run(w, 14); if (!hide) u.seenT = u.firedT = w.time; u.holdFire = false; let h = 0, n = 0; run(w, 6, () => { if (!hide) u.seenT = w.time + 1; h += t.def.hp - t.hp; t.hp = t.def.hp; n += w.events.filter(e => e.t === 'shot' && e.u === u.id && e.w === 0 && e.hit).length; }); return n ? h / n : 0; };
    const a = hit(true), b = hit(false); expect(b).toBeGreaterThan(0); expect(a / b).toBeGreaterThan(1.4);
  });
  it('shares a salvo out, gives it all to one when there is nobody else, and leaves at full power', () => {
    const w = mk(), u = put(w, 'apache', 0, X, Z), t = put(w, 'boxer', 1, X + 110, Z), b = put(w, 'abrams', 1, X + 125, Z + 30), c = put(w, 'ute', 1, X + 95, Z - 30); u.lift = 1; for (const q of [t, b, c]) { q.seenT = 1e9; q.hp = 1e7; } run(w, 0.5);
    const L = share(w, u, t); expect(L.length).toBe(SALVO.n); expect(L[0]).toBe(t); expect(new Set(L).size).toBe(3); expect(L.filter(q => q === t).length).toBeGreaterThanOrEqual(L.filter(q => q === b).length);
    const hp = [t, b, c].map(q => q.hp); expect(w.issue(0, { k: 'ability', ids: [u.id], id: 'rocketrun', x: t.x, z: t.z, tgt: t.id })).toBe(true); expect(u.dash! - w.time).toBeGreaterThan(DASH.secs); run(w, SALVO.fly + SALVO.n * SALVO.gap + 0.5); [t, b, c].forEach((q, i) => expect(q.hp).toBeLessThan(hp[i]));
    b.seenT = c.seenT = -1; b.x = c.x = 200; expect(new Set(share(w, u, t))).toEqual(new Set([t]));
  });
  it('pins whoever stays under a barrage and lets them go afterwards', () => {
    const w = mk(), g = put(w, 'huntsman', 0, X, Z), t = put(w, 'boxer', 1, X + 300, Z); t.hp = 1e7; g.artyCd = 0; /* round 22: one heavy round does it, for a few seconds */ expect(FIRE_MISSIONS.standard.shells).toBe(1); expect(w.issue(0, { k: 'arty', ids: [g.id], type: 'standard', x: t.x, z: t.z, x2: t.x, z2: t.z })).toBe(true);
    const held = () => w.ext('denial')!.held.has(t.id) as boolean, due = w.strikes[0].t; run(w, due - w.time - 1); expect(held()).toBe(false); run(w, 2); expect(held()).toBe(true); run(w, 10); expect(held()).toBe(false);
  });
  it('lands the precise strikes exactly where they are put', () => {
    for (const [id, T] of [['cessna', 0], ['buster', 1]] as [SupportId, Team][]) { const w = mk(); let at: number[] = []; expect(w.issue(T, { k: 'support', id, x: X, z: Z, x2: X, z2: Z }), id).toBe(true); run(w, SUPPORT[id].delay + 1, () => { for (const e of w.events) if (e.t === 'boom') at = [e.x, e.z]; }); expect(dist(at[0], at[1], X, Z), id).toBeLessThan(0.1); }
  });
  it('spreads the area strikes over a wide circle', () => { for (const id of ['seastrike', 'rockets'] as SupportId[]) { const T = (SUPPORT[id].only ?? 0) as Team, w = mk(), L: number[] = []; w.issue(T, { k: 'support', id, x: X, z: Z, x2: X, z2: Z }); run(w, SUPPORT[id].delay + 45, () => { for (const e of w.events) if (e.t === 'boom' && (e.size === 'arty' || e.size === 'rod')) L.push(dist(e.x, e.z, X, Z)); }); expect(L.length, id).toBeGreaterThan(8); expect(Math.max(...L), id).toBeGreaterThan(55); expect(Math.max(...L), id).toBeLessThanOrEqual(SUPPORT[id].radius + 1); } });
  it('keeps the tank’s roof gun well behind its main gun', () => { const [g, m] = UNITS.abrams.weapons; expect(m.reload).toBeGreaterThan(4); expect((m.dmg / m.reload) * 2).toBeLessThan(g.dmg / g.reload); });
});
