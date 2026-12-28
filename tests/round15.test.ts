/* round fifteen */ import { describe, expect, it } from 'vitest'; import '../src/exts'; import { World } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { GAP, GAP_MAX, GAP_MIN, layout } from '../src/sim/formation'; import { dist } from '../src/sim/core'; import { bends, stance, type Trace } from '../src/ui/route'; import { specs } from '../scripts/run'; import { rules } from '../scripts/rules';
const X = 1304, Z = 664, mk = () => { const w = new World(MAPS.bigeast.make(), 5, specs(1, 1, 1), rules, null); w.ais.length = 0; return w; };
const T = (L: [number, number][]): Trace => L.map(([x, y]) => [x, y, x / 4, y / 4]);
describe('round fifteen', { timeout: 60000 }, () => {
  it('reads a drag: back spreads, forward closes up, sideways only turns', () => {
    expect(stance(0, 400)).toEqual({ gap: GAP_MAX, flip: true }); expect(stance(0, -400)).toEqual({ gap: GAP_MIN, flip: false }); expect(stance(300, 20)).toEqual({ gap: 1, flip: false }); expect(stance(0, 35)).toEqual({ gap: 1, flip: true }); expect(stance(0, -35).gap).toBe(1);
    let last = 1; for (let y = 60; y < 260; y += 20) { const g = stance(10, y).gap; expect(g).toBeGreaterThanOrEqual(last); last = g; } expect(last).toBeGreaterThan(2);
  });
  it('easing a straight drag back is not a route, a real bend still is', () => {
    const down: [number, number][] = Array.from({ length: 30 }, (_, i) => [500 + (i % 3), 300 + i * 10]), up: [number, number][] = Array.from({ length: 15 }, (_, i) => [503, 580 - i * 10]); expect(bends(T([...down, ...up]))).toBe(false);
    expect(bends(T([...down, ...Array.from({ length: 30 }, (_, i): [number, number] => [500 + i * 10, 590])]))).toBe(true);
  });
  it('a group stands as far apart as asked, never on top of each other', () => {
    const w = mk(), us = ['abrams', 'boxer', 'redback', 'at', 'rifle'].map((id, i) => w.spawn(id, 0, 0, X - 20 + i * 9, Z)), near = (gap?: number) => { const L = layout(w.nav, us, { x: X, z: Z, face: 0, gap }); let m = 1e9; for (const a of L) for (const b of L) if (a !== b) { const d = dist(a.x, a.z, b.x, b.z); expect(d).toBeGreaterThan(a.u.def.radius + b.u.def.radius); m = Math.min(m, d); } return m; };
    expect(near(GAP_MAX)).toBeGreaterThan(near() * 1.8); expect(near(GAP_MIN)).toBeLessThan(near()); expect(near(99)).toBe(near(GAP_MAX)); expect(near(NaN)).toBe(near(1));
  });
  it('an order carries the spacing to where they stop', () => {
    const far = (gap?: number) => { const w = mk(), us = ['boxer', 'redback', 'abrams'].map((id, i) => w.spawn(id, 0, 0, X - 14 + i * 14, Z)); w.issue(0, { k: 'order', ids: us.map(u => u.id), o: { k: 'move', x: X, z: Z - 60, face: Math.PI, gap } }); for (let i = 0; i < 700; i++) { w.events.length = 0; w.step(); } expect(us.every(u => !u.orders.length)).toBe(true); return Math.max(...us.flatMap(a => us.map(b => dist(a.x, a.z, b.x, b.z)))); };
    expect(far(GAP_MAX)).toBeGreaterThan(GAP * 4.5); expect(far()).toBeLessThan(GAP * 3); expect(far(GAP_MIN)).toBeLessThan(far());
  });
});
