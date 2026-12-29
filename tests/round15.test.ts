/* round fifteen */ import { describe, expect, it } from 'vitest'; import '../src/exts'; import { World } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { GAP, GAP_MAX, GAP_MIN, layout } from '../src/sim/formation'; import { dist } from '../src/sim/core'; import { SUPPORT } from '../src/sim/units'; import { BATS } from '../src/sim/ghostbat'; import { PULSE } from '../src/sim/strikes'; import { bends, stance, type Trace } from '../src/ui/route'; import { specs } from '../scripts/run'; import { rules } from '../scripts/rules';
const X = 1304, Z = 664, mk = () => { const w = new World(MAPS.bigeast.make(), 5, specs(1, 1, 1), rules, null); w.ais.length = 0; return w; };
const T = (L: [number, number][]): Trace => L.map(([x, y]) => [x, y, x / 4, y / 4]);
describe('round fifteen', { timeout: 240000 }, () => {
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
  const wing = (seed = 5) => { const w = mk(); w.tier = 3; w.fund = [999, 999]; for (const c of w.cmds) c.cp = 99; void seed; return w; }, put = (w: World, id: string, t: 0 | 1, x: number, z: number) => { const u = w.spawn(id, t, t, x, z); u.holdFire = u.post = true; return u; };
  const fly = (w: World, s: number, f?: () => void) => { for (let i = 0; i < s * 20; i++) { w.events.length = 0; w.step(); f?.(); } if (w.xerr.length) throw new Error(w.xerr[0]); }, send = (w: World) => expect(w.issue(0, { k: 'support', id: 'ghostbat', x: X, z: Z, x2: X, z2: Z })).toBe(true), LEN = SUPPORT.ghostbat.delay + 75;
  it('Ghost Bats hunt what they can see, then all go home', () => {
    const w = wing(), tank = put(w, 'abrams', 1, X, Z), car = put(w, 'boxer', 1, X + 40, Z - 20), ours = put(w, 'abrams', 0, X - 40, Z + 30), ute = put(w, 'ute', 1, X, Z - 500), hp = ours.hp; let most = 0, shots = 0; send(w); expect(w.fund[0]).toBe(0);
    fly(w, LEN, () => { tank.seenT = car.seenT = ute.seenT = w.time + 1; most = Math.max(most, w.bats.length); shots += w.events.filter(e => e.t === 'dart').length; }); expect(most).toBe(BATS.n); expect(shots).toBeGreaterThan(2); expect(shots).toBeLessThanOrEqual(BATS.n * BATS.ammo * BATS.passes); expect(tank.state === 'dead' || tank.state === 'disabled').toBe(true); expect(car.state === 'dead' || car.state === 'disabled').toBe(true); expect(ours.hp).toBe(hp); expect(ute.hp).toBeLessThan(ute.def.hp); /* round 22: they cross the whole map */ expect(w.bats.length + w.darts.length).toBe(0); expect(w.strikes.length).toBe(0);
  });
  it('air defence thins the wing, smoke hides from it, and the pulse drops it', () => {
    const a = wing(), sams = [-60, 0, 60].map(x => a.spawn('nasams', 1, 1, X + x, Z - 150)); /* round 22: three fast jets, so it takes a battery to stop them */ for (const q of sams) { q.post = true; q.def = { ...q.def, hp: 1e6 }; } let down = 0; send(a); fly(a, LEN, () => { for (const q of sams) q.hp = q.def.hp; down += a.events.filter(e => e.t === 'batshot' && e.hit).length; }); expect(down).toBeGreaterThan(1);
    const b = wing(), t = put(b, 'boxer', 1, X, Z); send(b); fly(b, LEN, () => { t.seenT = b.time + 1; if (b.tick % 100 === 0) b.zone('smoke', X, Z, 17, 8, 1, 1); }); expect(t.hp).toBe(t.def.hp);
    const c = wing(); send(c); fly(c, SUPPORT.ghostbat.delay + 8); expect(c.bats.filter(q => !q.fall).length).toBe(BATS.n); c.fireSupport('emp', 1, 1, X, Z, X, Z); fly(c, SUPPORT.emp.delay + 0.2); expect(c.bats.filter(q => !q.fall && dist(q.x, q.z, X, Z) < PULSE.r).length).toBe(0);
  });
  it('the same seed flies the same wing', () => { const go = () => { const w = wing(); for (const [id, x] of [['abrams', 0], ['boxer', 30], ['nasams', -40]] as [string, number][]) w.spawn(id, 1, 1, X + x, Z - 40); send(w); fly(w, 35); return JSON.stringify([w.bats.map(b => [b.x, b.z, b.ammo, b.fall]), w.list.map(u => u.hp)]); }; expect(go()).toBe(go()); });
});
