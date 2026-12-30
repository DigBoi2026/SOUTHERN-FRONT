/* round twenty-six */ import { describe, expect, it } from 'vitest'; import '../src/exts'; import { World } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { UNITS } from '../src/sim/units'; import { teamDef, BURN } from '../src/sim/sides'; import { kitOf, topDef } from '../src/sim/levels'; import { BAR, MENU, SONG } from '../src/audio/swell'; import { VOICE } from '../src/audio/voice'; import { PACT_VOICE } from '../src/audio/pact-voice'; import type { Team } from '../src/sim/core'; import { specs } from '../scripts/run'; import { rules } from '../scripts/rules';
const mk = (seed = 7) => { const w = new World(MAPS.bigeast.make(), seed, specs(1, 1, 1), rules, null); w.tier = 3; for (const c of w.cmds) { c.cp = 99; c.human = true; } w.ais.length = 0; return w; }, X = 1304, Z = 664;
const run = (w: World, s: number, f?: () => void) => { for (let i = 0; i < Math.round(s * 20); i++) { w.events.length = 0; w.step(); f?.(); } if (w.xerr.length) throw new Error(w.xerr[0]); };
const air = (id: string, t: Team) => { const w = mk(), a = w.spawn(id, t, t, X, Z), b = w.spawn('littlebird', (1 - t) as Team, 1 - t, X + 90, Z); a.lift = b.lift = 1; b.holdFire = b.post = a.post = true; b.def = { ...b.def, abilities: [], hp: 1e6 }; b.hp = 1e6; run(w, 0.5); w.issue(t, { k: 'order', ids: [a.id], o: { k: 'attack', x: b.x, z: b.z, id: b.id } }); run(w, 20, () => { a.seenT = b.seenT = w.time + 1; a.hp = a.def.hp; }); return 1e6 - b.hp; };
const reach = (id: string, t: Team) => Math.max(...topDef(teamDef(id, t)).weapons.filter(w => w.vs.air > 0).map(w => w.range), 0), rate = (id: string, t: Team) => teamDef(id, t).weapons.reduce((s, w) => s + (w.dmg * w.acc * w.vs.air) / w.reload, 0);
describe('round 26', { timeout: 240000 }, () => {
  it('attack helicopters have nothing for aircraft but the laser, at the top level too', () => {
    for (const t of [0, 1] as Team[]) { const d = teamDef('apache', t); expect(d.abilities).toContain('rocketrun'); expect(d.abilities).not.toContain('skyshot'); expect(kitOf(d)!.w.vs.air).toBe(0); }
    expect(reach('apache', 0)).toBe(0); expect(teamDef('apache', 1).weapons.map(w => [w.name, w.vs.air])).toEqual([['Heavy laser', BURN.air]]); expect(air('apache', 0)).toBe(0); expect(air('apache', 1)).toBeGreaterThan(0);
  });
  it('the second dearest helicopter is the best aircraft killer that flies', () => {
    for (const t of [0, 1] as Team[]) { const by = ['apache', 'tiger', 'littlebird'].sort((a, b) => UNITS[b].cost - UNITS[a].cost); expect(by[1]).toBe('tiger'); for (const o of ['apache', 'littlebird']) { expect(rate('tiger', t), o + t).toBeGreaterThan(rate(o, t) * 1.15); expect(reach('tiger', t), o + t).toBeGreaterThan(reach(o, t)); expect(air('tiger', t), o + t).toBeGreaterThan(air(o, t)); } }
  });
  it('orders given before the first tick replay to the same battle', () => {
    const go = () => { const w = mk(9); expect(w.issue(0, { k: 'buy', units: ['ute'], x: w.map.bases[0].x, z: w.map.bases[0].z })).toBe(true); expect(w.tick).toBe(0); run(w, 12); return w.list.map(u => [u.def.id, u.x, u.z]); }; const a = go(); expect(a.length).toBeGreaterThan(0); expect(go()).toEqual(a);
  });
  it('the menu starts at the build-up and loops on whole bars', () => { const n = (MENU.b - MENU.a) / BAR; expect(Math.abs(n - Math.round(n))).toBeLessThan(1e-6); expect(MENU.from).toBe(SONG.rise); expect(MENU.a).toBeGreaterThan(0); expect(MENU.a).toBeLessThan(MENU.from); });
  it('both sides have a recorded line for the start', () => { expect(VOICE[0].match_start[0].text).toContain('clear to move'); expect(VOICE[0].match_start[0].clip).toBeTruthy(); expect(PACT_VOICE.match_start[1].text).toContain('forward'); expect(PACT_VOICE.match_start[1].clip).toBeTruthy(); });
});
