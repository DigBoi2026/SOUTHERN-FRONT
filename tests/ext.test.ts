import { describe, expect, it } from 'vitest';
import '../src/exts';
import { REG, type Ext } from '../src/sim/ext';
import { World, STRETCH } from '../src/sim/world';
import { MAPS } from '../src/sim/allmaps';
import { validateMap } from '../src/sim/nav';
import { CAMPAIGN } from '../src/parts/campaign';
import { MODELS, PART } from '../src/parts';
import { rules } from '../scripts/rules';
import { play, specs } from '../scripts/run';
const run = (map: string, seed: number, secs: number, ext?: string[]) => { const w = new World(MAPS[map].make(), seed, specs(4, 2, 2), { ...rules, ext }); for (let i = 0; i < secs * 20 && !w.over; i++) { w.step(); w.events.length = 0; } return w; };
const finite = (o: unknown, d = 0): boolean => typeof o === 'number' ? !Number.isNaN(o) : !o || typeof o !== 'object' || d > 5 || ArrayBuffer.isView(o) ? true : (o instanceof Map ? [...o.values()] : o instanceof Set ? [...o] : Object.values(o)).every(v => finite(v, d + 1));
describe('battlefield details together', () => {
  it('has unique ids and complete descriptions', () => { expect(new Set(REG.map(e => e.id)).size).toBe(REG.length); for (const e of REG) { expect(e.name.length).toBeGreaterThan(2); expect(typeof e.probe).toBe('function'); } });
  it('is deterministic with everything on', () => { expect(run('harvest', 5, 500).hash()).toBe(run('harvest', 5, 500).hash()); }, 240000);
  it('does not depend on whether events are cleared', () => { const a = run('monsoon', 9, 240), b = new World(MAPS.monsoon.make(), 9, specs(4, 2, 2), { ...rules }); for (let i = 0; i < 4800; i++) b.step(); expect(b.hash()).toBe(a.hash()); }, 240000);
  it('runs none of them when the switch is off', () => { expect(run('harvest', 5, 5, []).xr.length).toBe(0); });
  it('every mission survives four minutes untouched', () => { for (const m of CAMPAIGN as any[]) { const w = new World(MAPS[m.map].make(), 3, [{ name: 'You', team: 0, human: true, role: m.role, diff: 0 }, ...specs(4, 1, 1).slice(1, 1 + m.allies), ...specs(4, 1, 1).slice(4, 4 + Math.max(1, m.enemies))], { ...rules }, m); for (let i = 0; i < 4800 && !w.over; i++) { w.step(); w.events.length = 0; } expect(w.xerr, m.title).toEqual([]); } }, 240000);
  it('a hook that throws is switched off and the battle goes on', () => { const bad: Ext = { id: 'zz-bad', name: 'bad', blurb: 'bad', sim: { second() { throw new Error('boom'); } }, probe: () => ({}) }; REG.push(bad); const log = console.error; console.error = () => {}; const w = run('harvest', 1, 10, ['zz-bad']); console.error = log; REG.splice(REG.indexOf(bad), 1); expect(w.xerr.length).toBe(1); expect(w.time).toBeGreaterThan(9); });
});
describe('voted rules', () => {
  it('stretched supply slows replacements for the side holding more', () => { for (let i = 1; i < 4; i++) expect(STRETCH[i]).toBeLessThan(STRETCH[i - 1]); });
  it('dressed maps are still valid and repeatable', () => { for (const id of Object.keys(MAPS)) { const a = MAPS[id].make(), b = MAPS[id].make(); expect(validateMap(a), id).toEqual([]); expect(b.props.length).toBe(a.props.length); for (const p of a.props) expect(MODELS[p.k] ? '' : p.k, id).toBe(''); } }, 240000);
  it('no player-facing line uses the retired tagline', () => { expect(/digg?in['’g]* it/i.test(JSON.stringify(PART.radio.RADIO))).toBe(false); });
  it('full matches finish', () => { const w = play('redcentre', 31, rules, specs(4, 2, 2)); expect(w.over).toBe(true); }, 240000);
});
