import { describe, expect, it } from 'vitest';
import { World } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { MB, S } from '../src/sim/maps'; import { SIZE, dist } from '../src/sim/core'; import { SUPPORT, UNITS } from '../src/sim/units'; import { specs } from '../scripts/run';
/** Flat 2 km of grass with one long east-west ridge, `top` metres high, along z = 1000. */
const ridge = (top: number) => { const m = new MB(3, 512); m.fill(S.GRASS); m.terrain((_x, z) => 10 + top * Math.exp(-(((z - 1000) / 14) ** 2))); m.road([[600, 0], [600, 2048]], 10); const c = (x: number, z: number) => ({ name: 'P' + x + z, short: 'P', circles: [{ x: x - 24, z, r: 16 }, { x: x + 24, z, r: 16 }] }); return m.done({ id: 'ridge', name: 'Ridge', place: '', blurb: '', owners: [1, -1, -1, -1, 0], places: [], points: [c(1000, 400), c(500, 1024), c(1000, 1024), c(1500, 1024), c(1000, 1650)], bases: [{ x: 1000, z: 1850, r: 80 }, { x: 1000, z: 190, r: 80 }], env: { time: 'day', sunAz: 2.3, sunEl: 0.7, wind: [0.8, 0.3], dry: 0.2, weather: 'clear' } }); };
const world = (top = 8) => new World(ridge(top), 5, [{ name: 'me', team: 0, human: true, role: 'armour', diff: 0 }], { sandbox: true });
const run = (w: World, s: number, f?: (e: World) => void) => { for (let i = 0; i < s * 20; i++) { w.step(); f?.(w); w.events.length = 0; } };
describe('round four rules', () => {
  it('a hill hides what is behind it, from units and from the fog', () => {
    const w = world(9), a = w.spawn('abrams', 0, 0, 1000, 1050), e = w.spawn('abrams', 1, -1, 1000, 960); expect(w.los(a, e)).toBe(false); run(w, 2); expect(w.visibleCell(0, 1000, 1080)).toBe(true); expect(w.visibleCell(0, 1000, 962)).toBe(false);
    const f = world(0), b = f.spawn('abrams', 0, 0, 1000, 1050), g = f.spawn('abrams', 1, -1, 1000, 960); expect(f.los(b, g)).toBe(true); run(f, 2); expect(f.visibleCell(0, 1000, 962)).toBe(true);
  });
  it('some spot behind a crest is hull-down, further back is out of sight, open ground is neither', () => {
    const w = world(5), at = (z: number) => w.shelterFrom(1000, z, 0, -1), L = Array.from({ length: 30 }, (_, i) => at(1000 + i * 2)); expect(L).toContain(1); expect(L).toContain(2); expect(at(1300)).toBe(0); expect(L.indexOf(1)).toBeLessThan(L.indexOf(2));
  });
  it('hold fire holds, and an attack order overrides it', () => {
    const w = world(0), a = w.spawn('abrams', 0, 0, 1000, 1050), e = w.spawn('m113', 1, -1, 1000, 960); e.holdFire = true; w.step(); w.issue(0, { k: 'posture', ids: [a.id], holdFire: true }); let shots = 0; const n = (v: World) => { shots += v.events.filter(q => q.t === 'shot' && q.u === a.id).length; }; run(w, 8, n); expect(shots).toBe(0); w.issue(0, { k: 'order', ids: [a.id], o: { k: 'attack', x: e.x, z: e.z, id: e.id } }); run(w, 14, n); expect(shots).toBeGreaterThan(0);
  });
  it('reversing keeps the front to the enemy', () => { const w = world(0), a = w.spawn('abrams', 0, 0, 1000, 1100, { rot: Math.PI }); w.step(); w.issue(0, { k: 'order', ids: [a.id], o: { k: 'move', x: 1000, z: 1160, rev: true } }); let worst = 0; run(w, 16, () => { worst = Math.max(worst, Math.abs(Math.atan2(Math.sin(a.rot - Math.PI), Math.cos(a.rot - Math.PI)))); }); expect(dist(a.x, a.z, 1000, 1160)).toBeLessThan(12); expect(worst).toBeLessThan(0.8); });
  it('infantry mount the nearest carrier on one command', () => { const w = world(0), c = w.spawn('bushmaster', 0, 0, 1000, 1100), r = w.spawn('rifle', 0, 0, 1020, 1110); w.step(); expect(w.issue(0, { k: 'mount', ids: [r.id] })).toBe(true); run(w, 12); expect(r.state).toBe('embarked'); expect(c.cargo).toContain(r.id); });
  it('a carrier told to wait lets its squad board, then drives off with it', () => {
    const w = world(0), c = w.spawn('bushmaster', 0, 0, 1000, 1300), r = w.spawn('rifle', 0, 0, 1020, 1310); w.step(); w.issue(0, { k: 'mount', ids: [r.id] }); w.issue(0, { k: 'order', ids: [c.id], o: { k: 'move', x: 1000, z: 1600, wait: w.time + 15 } });
    let left = 0; run(w, 60, v => { if (!left && r.state !== 'embarked' && dist(c.x, c.z, 1000, 1300) > 25) left = v.time; }); expect(left).toBe(0); expect(r.state).toBe('embarked'); expect(dist(c.x, c.z, 1000, 1600)).toBeLessThan(15);
  });
  it('a carrier does not wait for ever for a squad that is not coming', () => { const w = world(0), c = w.spawn('bushmaster', 0, 0, 1000, 1300); w.step(); w.issue(0, { k: 'order', ids: [c.id], o: { k: 'move', x: 1000, z: 1500, wait: w.time + 15 } }); run(w, 5); expect(dist(c.x, c.z, 1000, 1300)).toBeGreaterThan(5); });
  it('repairs by radio are a real choice, not a routine', () => { expect(SUPPORT.repair.cost).toBe(16); expect(SUPPORT.repair.cd).toBe(75); });
  it('vehicles cover the big map quickly on sealed road', () => { const w = world(0), a = w.spawn('abrams', 0, 0, 600, 1700); w.step(); w.issue(0, { k: 'order', ids: [a.id], o: { k: 'move', x: 600, z: 900, road: true } }); let t = 0; run(w, 90, v => { if (!t && dist(a.x, a.z, 600, 900) < 15) t = v.time; }); expect(t).toBeGreaterThan(20); expect(t).toBeLessThan(60); });
  it('shots are fewer and heavier, strikes rarer and slower', () => { const g = UNITS.abrams.weapons[0]; expect(g.reload).toBeCloseTo(15.6); expect(g.dmg).toBeCloseTo(1726.7, 0) /* rounds 20 and 22: fewer, heavier */; expect(SUPPORT.arty.cd).toBe(75); expect(SUPPORT.arty.delay).toBe(11); });
  it('a big battle runs clean and both sides meet within two and a half minutes', () => { const w = new World(MAPS.proving.make(), 11, specs(4), {}); let first = 0; run(w, 150, v => { if (!first && v.events.some(e => e.t === 'shot')) first = v.time; }); expect(SIZE).toBe(2048); expect(w.xerr).toEqual([]); expect(first).toBeGreaterThan(0); }, 240000);
});
