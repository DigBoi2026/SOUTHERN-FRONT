// Round 23: nobody is frozen any more. A big hit makes a unit stagger for a second or two, and then it carries on.
import { describe, expect, it } from 'vitest'; import '../src/exts'; import { World, type Unit } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { UNITS } from '../src/sim/units'; import { dist, type Team } from '../src/sim/core';
import { PASS } from '../src/sim/strikes'; import { STAGGER, aim, jolt, pace, reeling, stagger } from '../src/sim/stagger'; import { specs } from '../scripts/run'; import { rules } from '../scripts/rules';
const X = 1304, Z = 664, mk = (seed = 5) => { const w = new World(MAPS.bigeast.make(), seed, specs(1, 1, 1), rules, null); w.ais.length = 0; w.tier = 3; for (const c of w.cmds) c.cp = 999; return w; };
const run = (w: World, s: number, f?: () => void) => { for (let i = 0; i < Math.round(s * 20); i++) { w.events.length = 0; w.step(); f?.(); } if (w.xerr.length) throw new Error(w.xerr[0]); };
const quiet = (w: World, id: string, t: Team, x: number, z: number): Unit => { const u = w.spawn(id, t, t, x, z); u.holdFire = true; return u; };
const go = (w: World, u: Unit, x: number, z: number) => w.issue(u.owner, { k: 'order', ids: [u.id], o: { k: 'move', x, z } });
const big = (w: World, u: Unit) => jolt(w, u, u.def.hp * (STAGGER.share[u.def.cls] + 0.01), -1);
/** Everything on the field that drives, walks or flies. */
const MOVERS = Object.keys(UNITS).filter(id => UNITS[id].speed > 0 && !UNITS[id].fort && UNITS[id].cls !== 'struct');

describe('round twenty-three: staggers', { timeout: 240000 }, () => {
  it('a big hit staggers every kind of unit and freezes none of them', () => {
    const W = [mk(), mk()]; for (const id of MOVERS) for (const t of [0, 1] as Team[]) {
      const w = W[t], u = quiet(w, id, t, X, Z); go(w, u, X, Z + 200); run(w, 3); big(w, u); expect(u.stag, id + t).toBeDefined(); const g = u.stag!; expect(g.until - g.t, id).toBeGreaterThanOrEqual(1); expect(g.until - g.t, id).toBeLessThanOrEqual(2);
      let way = 0; run(w, g.until - w.time, () => { way += dist(u.x, u.z, u.px, u.pz); expect(pace(w, u), id).toBeGreaterThan(0); }); expect(way, id + t + g.k).toBeGreaterThan(0.1); const at: [number, number] = [u.x, u.z]; run(w, 5); expect(dist(u.x, u.z, ...at), id + t + ' goes on with its order').toBeGreaterThan(3); u.state = 'dead'; u.deadAt = -99;
    }
  });
  it('a small hit does nothing, and a tank takes more than a truck', () => {
    const w = mk(), tank = quiet(w, 'abrams', 0, X, Z), ute = quiet(w, 'bushmaster', 0, X + 30, Z); for (const u of [tank, ute]) { jolt(w, u, u.def.hp * 0.1, -1); expect(u.stag).toBeUndefined(); jolt(w, u, u.def.hp * 0.21, -1); } expect(tank.stag).toBeUndefined(); expect(ute.stag).toBeDefined();
  });
  it('a shell close by does it too, and does not reach far', () => {
    const w = mk(), near = quiet(w, 'at', 1, X, Z), far = quiet(w, 'at', 1, X + 60, Z); w.explode(X + 10, Z, 9, 1, 0, 0, 'arty'); expect(near.stag?.k).toBe('dive'); expect(near.stag?.x).toBe(X + 10); expect(far.stag).toBeUndefined();
  });
  it('a staggered unit still shoots, only slower and wider', () => {
    /* the stagger is held open here, so that there are enough shots to count */
    const shots = (hit: boolean) => { let n = 0; const w = mk(3), a = w.spawn('gundingo', 1, 1, X, Z), b = quiet(w, 'abrams', 0, X, Z - 45); a.post = b.post = true; run(w, 3); if (hit) { a.stag = undefined; stagger(w, a, X, Z - 45); a.stag!.until = a.stag!.end = a.stag!.cool = w.time + 99; } for (let i = 0; i < 400; i++) { w.events.length = 0; w.step(); n += w.events.filter(e => e.t === 'shot' && e.u === a.id).length; b.hp = b.def.hp; a.hp = a.def.hp; a.sup = 0; } expect(aim(w, a)).toBe(hit ? STAGGER.aim : 1); return n; };
    const free = shots(false), hurt = shots(true); expect(hurt).toBeGreaterThan(0); expect(hurt).toBeLessThan(free);
  });
  it('squads run apart and away from it', () => {
    const w = mk(), L = [-3, 0, 3].map(d => quiet(w, 'at', 1, X + d, Z)), gap = () => { let s = 0; for (const a of L) for (const b of L) s += dist(a.x, a.z, b.x, b.z); return s; }, g0 = gap(), at = L.map(u => [u.x, u.z] as [number, number]); w.explode(X, Z - 6, 12, 1, 0, 0, 'arty'); run(w, 2); expect(gap()).toBeGreaterThan(g0 * 1.4); L.forEach((u, i) => { const d = dist(u.x, u.z, ...at[i]); expect(d).toBeGreaterThan(2); expect(d).toBeLessThan(9); });
  });
  it('a posted squad drops where it stands', () => { const w = mk(), u = quiet(w, 'at', 1, X, Z); u.post = true; run(w, 0.5); const at: [number, number] = [u.x, u.z]; stagger(w, u, X, Z - 5); run(w, 2); expect(dist(u.x, u.z, ...at)).toBeLessThan(0.5); });
  it('it cannot be chained', () => {
    for (const [id, t] of [['at', 0], ['bushmaster', 0], ['boxer', 1], ['abrams', 1], ['apache', 0]] as [string, Team][]) { const w = mk(), u = quiet(w, id, t, X, Z), at: number[] = []; let down = 0; run(w, 40, () => { big(w, u); if (u.stag && u.stag.t !== at.at(-1)) at.push(u.stag.t); if (reeling(w, u)) down++; }); expect(at.length, id).toBeGreaterThan(1); for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1], id).toBeGreaterThanOrEqual(STAGGER.cool[u.def.cls] - 0.06); expect(down / 800, id).toBeLessThan(0.3); }
  });
  it('a burst tyre slows it for eight to twelve seconds, then it is itself again', () => {
    let seen = 0, stalls = 0; for (let s = 1; s <= 16; s++) { const w = mk(s), u = quiet(w, 'bushmaster', 0, X, Z); big(w, u); const g = u.stag!; if (g.k !== 'tyre') { expect(g.k).toBe('stall'); stalls++; continue; } seen++; expect(g.end - g.t).toBeGreaterThanOrEqual(8); expect(g.end - g.t).toBeLessThanOrEqual(12); run(w, g.until - w.time + 0.1); expect(pace(w, u)).toBe(STAGGER.limp); run(w, g.end - w.time + 0.1); expect(pace(w, u)).toBe(1); } expect(seen).toBeGreaterThan(0); expect(stalls).toBeGreaterThan(0);
  });
  it('after a low pass a squad scatters, can move and shoot, and shoots badly for a while', () => {
    const w = mk(), s = quiet(w, 'at', 1, X, Z), at: [number, number] = [s.x, s.z]; let t0 = 0; expect(w.issue(0, { k: 'support', id: 'lowpass', x: X, z: Z - 130, x2: X, z2: Z + 130 })).toBe(true); for (let i = 0; i < 400 && !t0; i++) { w.step(); if (s.stag) t0 = w.time; } expect(t0).toBeGreaterThan(0); expect(s.shaken! - t0).toBeCloseTo(PASS.shaken, 0); run(w, 1.5); expect(dist(s.x, s.z, ...at)).toBeGreaterThan(2); expect(s.hp).toBe(s.def.hp);
  });
  it('the same seed gives the same staggers', () => { const go2 = () => { const w = mk(11); for (let i = 0; i < 6; i++) { w.spawn(['at', 'rifle', 'bushmaster', 'boxer', 'abrams', 'recon'][i], 0, 0, X + i * 7, Z); w.spawn(['at', 'gundingo', 'boxer', 'ute', 'abrams', 'recon'][i], 1, 1, X + i * 7, Z + 70); } run(w, 4); w.explode(X + 10, Z, 14, 60, 1, 1, 'arty'); run(w, 12); return w.hash(); }; expect(go2()).toBe(go2()); });
});
