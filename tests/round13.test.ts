import { describe, expect, it } from 'vitest'; import '../src/exts'; import { World } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { SUPPORT, supportCost } from '../src/sim/units'; import { specs } from '../scripts/run'; import { rules } from '../scripts/rules';
const map = MAPS.bigeast.make(), world = () => { const w: any = new World(map, 5, specs(1, 1, 1), { ...rules, sandbox: true } as any); w.ais.length = 0; return w; };
const charge = (id: string) => { const w = world(), d = w.spawn('dingo', 0, 0, 1000, 280, { rot: 0 }), e = w.spawn(id, 1, 1, 1000, 360, { rot: Math.PI }); d.orders = [{ k: 'attack', x: e.x, z: e.z, id: e.id }]; w.begin(d); for (let i = 0; i < 300 && d.state === 'active'; i++) w.step(); return { w, d, e, gap: Math.hypot(d.x - e.x, d.z - e.z) }; };
describe('round thirteen: the weak spots', () => {
  it('sends bomb dogs right up to their target, where one charge finishes a gun or a launcher', () => { for (const id of ['huntsman', 'nasams']) { const { d, e, gap } = charge(id); expect(d.state, id).toBe('dead'); expect(gap, id).toBeLessThan(d.def.radius + e.def.radius + 1.3); expect(e.state === 'dead' || e.state === 'disabled', id).toBe(true); } });
  it('credits a dog for what its own charge did', () => { expect(charge('huntsman').d.xp).toBeGreaterThan(300); });
  it('does not slow a dog that is being shot at', () => { const far = (sup: number, id: string) => { const w = world(), u = w.spawn(id, 0, 0, 1000, 280, { rot: 0 }); u.orders = [{ k: 'move', x: 1000, z: 360 }]; w.begin(u); for (let i = 0; i < 50; i++) { u.sup = sup; w.step(); } return u.z - 280; }; expect(far(1, 'dingo')).toBeCloseTo(far(0, 'dingo'), 1); expect(far(1, 'rifle')).toBeLessThan(far(0, 'rifle') * 0.7); });
  it('charges the Pact for an armed drone and keeps the cheap one a scout', () => {
    expect(supportCost('drone', 0)).toBe(3); expect(supportCost('drone', 1)).toBe(6); expect(supportCost('smoke', 1)).toBe(SUPPORT.smoke.cost);
    const w = world(); w.rules.sandbox = false; w.cmds[1].cp = 5; expect(w.supportReady(1, 'drone')).toBe('points'); w.cmds[1].cp = 6; expect(w.supportReady(1, 'drone')).toBeNull(); expect(w.support(1, 'drone', 1000, 320, 1000, 320)).toBe(true); expect(w.cmds[1].cp).toBe(0);
    const v = world(), e = v.spawn('boxer', 1, 1, 1000, 320, {}); e.holdFire = true; v.fireSupport('drone', 0, 0, 1000, 320, 1000, 320); for (let i = 0; i < 600; i++) v.step(); expect(v.zones.some((z: any) => z.kind === 'drone')).toBe(true); expect(e.hp).toBe(e.def.hp);
  });
});
