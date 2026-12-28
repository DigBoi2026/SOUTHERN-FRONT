/* round twenty-two */ import { describe, expect, it } from 'vitest'; import '../src/exts'; import { World, type Unit } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { ABILITY_AIM, ABILITY_KEY, FIRE_MISSIONS, HARDER, SLOWER, SUPPORT, UNITS, WEIGHT, weighty, type SupportId } from '../src/sim/units'; import { hovers, teamDef, WALKER } from '../src/sim/sides'; import { CAPTURE, DIG } from '../src/sim/pace'; import { NAVAL } from '../src/sim/strikes'; import { BATS } from '../src/sim/ghostbat'; import { bees } from '../src/sim/swarm'; import { SIZE, dist, type Team } from '../src/sim/core'; import { specs } from '../scripts/run'; import { rules } from '../scripts/rules';
const X = 1304, Z = 664, mk = (seed = 5, ai = false) => { const w = new World(MAPS.bigeast.make(), seed, specs(1, 1, 1), rules, null); w.tier = 3; w.fund = [999, 999]; for (const c of w.cmds) { c.cp = 999; c.human = !ai; } if (!ai) w.ais.length = 0; return w; };
const run = (w: World, s: number, f?: () => void) => { for (let i = 0; i < Math.round(s * 20); i++) { w.events.length = 0; w.step(); f?.(); } if (w.xerr.length) throw new Error(w.xerr[0]); };
const put = (w: World, id: string, t: Team, x: number, z: number): Unit => { const u = w.spawn(id, t, t, x, z); u.holdFire = u.post = true; return u; };
/** A squad standing in a circle. */ const hold = (w: World, t: Team, p: number, c: number, off = 0) => { const k = w.points[p].circles[c], at = w.nav.nearest(0, k.x + off, k.z, 12)!, u = put(w, 'at', t, at[0], at[1]); expect(dist(u.x, u.z, k.x, k.z)).toBeLessThan(k.r); return u; };
const strike = (w: World, id: SupportId, t: Team, x = X, z = Z) => w.issue(t, { k: 'support', id, x, z, x2: x, z2: z });
const HOME = [3, 0], FAR = [0, 3], MID = 2;

describe('round twenty-two: ground', { timeout: 120000 }, () => {
  it('gives each side one landing rectangle, from its home point back to its own edge', () => {
    const w = mk(); for (const T of [0, 1] as const) {
      const [z0, z1] = w.dropZone(T), S = T ? 1 : -1, home = w.points[HOME[T]], front = T ? z1 : z0, back = T ? z0 : z1; expect(home.owner).toBe(T); expect(T ? z0 : SIZE - z1).toBeLessThan(10); expect(front).toBe(T ? Math.max(...home.circles.map(c => c.z + c.r)) : Math.min(...home.circles.map(c => c.z - c.r)));
      for (const x of [10, SIZE / 4, SIZE / 2, SIZE - 10]) { for (const z of [back, (z0 + z1) / 2, front]) expect(w.canDrop(T, x, z), `${T} ${x} ${z}`).toBe(true); expect(w.canDrop(T, x, front + S * 2)).toBe(false); expect(w.canDrop(1 - T, x, front)).toBe(false); }
      expect(w.canDrop(T, 5, back)).toBe(false); const c = w.points[MID].circles[0]; w.points[MID].owner = T; expect(w.canDrop(T, c.x, c.z)).toBe(false); /* a point further up opens nothing */ expect(w.dropZone(T)).toEqual([z0, z1]);
      const m = w.cmds[T]; m.rp = 5000; expect(w.issue(T, { k: 'buy', units: ['at'], x: 60, z: (z0 + z1) / 2 })).toBe(true); expect(w.issue(T, { k: 'buy', units: ['at'], x: 60, z: SIZE / 2 })).toBe(false);
    }
  });
  it('closes the ground within 60 m of a circle the enemy holds, and nothing else', () => {
    const w = mk(); for (const T of [0, 1] as const) { const p = w.points[HOME[T]], c = p.circles[0], S = T ? -1 : 1; p.owner = (1 - T) as Team; expect(w.canDrop(T, c.x, c.z)).toBe(false); expect(w.canDrop(T, c.x, c.z + S * 59)).toBe(false); expect(w.canDrop(T, c.x, c.z + S * 61)).toBe(true); expect(w.canDrop(T, 40, c.z)).toBe(true); p.owner = -1; expect(w.canDrop(T, c.x, c.z)).toBe(true); p.owner = T; expect(w.canDrop(T, c.x, c.z)).toBe(true); }
  });
  it('leaves the story missions with the old landing circles', () => {
    const w = mk(), b = w.map.bases[0], [, z1] = w.dropZone(0); expect(w.canDrop(0, 40, z1)).toBe(true); (w as { mission: unknown }).mission = {}; expect(w.canDrop(0, 40, z1)).toBe(false); expect(w.canDrop(0, b.x, b.z)).toBe(true); const c = w.points[MID].circles[0]; w.points[MID].owner = 0; expect(w.canDrop(0, c.x, c.z)).toBe(true);
  });
  it('takes a point at once with both circles, not with one and not while anybody argues', () => {
    const w = mk(), p = w.points[MID]; hold(w, 0, MID, 0); run(w, 12); expect(p.owner).toBe(-1); const foe = hold(w, 1, MID, 1, 5); hold(w, 0, MID, 1, -5); run(w, 12); expect(p.contested).toBe(true); expect(p.owner).toBe(-1); expect(w.cmds[0].s.captures).toBe(0);
    let cap = 0, paid = 0; foe.x = X; foe.z = Z; run(w, 0.3, () => { for (const e of w.events) { if (e.t === 'cap') cap++; if (e.t === 'points' && e.c === 0) paid = Math.max(paid, e.n); } }); expect(p.owner).toBe(0); expect(cap).toBe(1); expect(paid).toBe(CAPTURE); expect(w.cmds[0].s.captures).toBe(1); expect(w.cmds[0].s.score).toBeGreaterThanOrEqual(CAPTURE);
  });
  it('takes a point straight from the enemy, works and all', () => {
    const w = mk(), i = FAR[0], p = w.points[i], sq = hold(w, 1, i, 0); run(w, DIG.at[0] + 2); expect(p.forts.length).toBe(1); const gun = w.units.get(p.forts[0])!; sq.x = X; sq.z = Z; hold(w, 0, i, 0); hold(w, 0, i, 1); const own = new Set<number>(); run(w, 0.3, () => own.add(p.owner)); expect(p.owner).toBe(0); expect(own.has(-1)).toBe(false); expect(gun.state).toBe('dead'); expect(p.forts.length).toBe(0); expect(p.circles.every(c => c.works.length === 0)).toBe(true);
  });
  it('builds up to five works in a circle the longer somebody stays, and none where nobody does', () => {
    const w = mk(), p = w.points[HOME[0]], [a, b] = p.circles; expect(DIG.at.length).toBe(5); expect(DIG.order.length).toBe(5); hold(w, 0, HOME[0], 0); run(w, DIG.at[0] - 2); expect(a.works.length).toBe(0); run(w, 4); expect(a.works.length).toBe(1); run(w, DIG.at[4] - DIG.at[0] - 4); expect(a.works.length).toBe(4); run(w, 4); expect(a.works.length).toBe(5); run(w, 30); expect(a.works.length).toBe(5);
    expect(a.works.map(k => w.units.get(k)!.def.id)).toEqual(DIG.order); expect(b.works.length).toBe(0); expect(p.fort).toBe(5);
  });
  it.each([0, 1] as const)('finds room for all five in every circle on the map, side %i', T => {
    const w = mk(), close: string[] = []; w.points.forEach((p, i) => { p.owner = T; p.circles.forEach((_, c) => hold(w, T, i, c)); }); run(w, 3, () => { for (const p of w.points) for (const c of p.circles) c.dig = 999; });
    for (const p of w.points) p.circles.forEach((c, i) => { const L = c.works.map(k => w.units.get(k)!); expect(L.map(q => q.def.id).sort(), p.name + i).toEqual([...DIG.order].sort()); for (const q of L) for (const r of L) if (q.id < r.id && dist(q.x, q.z, r.x, r.z) < q.def.radius) close.push(`${p.name} ${i}: ${q.def.id} and ${r.def.id} ${dist(q.x, q.z, r.x, r.z).toFixed(2)} m apart`); });
    expect(close, 'works on top of each other').toEqual([]);
  });
});

describe('round twenty-two: weapons', { timeout: 120000 }, () => {
  it('fires slower and hits harder, so that nothing does less over a minute', () => {
    expect(WEIGHT.quick).toBeGreaterThan(2); expect(WEIGHT.slow).toBeGreaterThanOrEqual(1.5); const g = UNITS.abrams.weapons[0]; for (const r of [0.5, 6]) { const a = { ...g, reload: r, dmg: 10 }, b = weighty(a); expect(b.reload / a.reload).toBeCloseTo(r < WEIGHT.under ? WEIGHT.quick : WEIGHT.slow, 5); expect(b.dmg / b.reload).toBeCloseTo((a.dmg / a.reload) * WEIGHT.gain, 5); }
    expect(g.reload).toBeCloseTo(5.2 * SLOWER * WEIGHT.slow, 5); expect(UNITS.nasams.weapons[0].reload).toBeCloseTo(6.5 * SLOWER * WEIGHT.slow, 5); expect(HARDER).toBeGreaterThan(SLOWER);
  });
  it('fires one round for each order, and takes the next order before the first has landed', () => {
    const w = mk(), g = put(w, 'huntsman', 0, X, Z), ask = () => w.issue(0, { k: 'arty', ids: [g.id], type: 'standard', x: X + 300, z: Z, x2: X + 300, z2: Z }); g.artyCd = 0; expect(FIRE_MISSIONS.standard.shells).toBe(1); expect(ask()).toBe(true); const due = w.strikes[0].t; let shots = 0, hits = 0; const n = () => { for (const e of w.events) { if (e.t === 'gunfire') shots++; if (e.t === 'boom' && e.size === 'arty') hits++; } };
    run(w, 3, n); expect(shots).toBe(1); expect(ask()).toBe(false); /* still loading */ while (g.artyCd > 0 && w.time < 30) run(w, 0.05, n); expect(w.time).toBeLessThan(due); expect(hits).toBe(0); expect(ask()).toBe(true); run(w, 25, n); expect(shots).toBe(2); expect(hits).toBe(2);
  });
  it('pins whoever is near a single round, whenever it was called', () => {
    const w = mk(), g = put(w, 'huntsman', 0, X, Z), t = put(w, 'boxer', 1, X + 300, Z), held = () => (w.ext('denial')!.held as Set<number>).has(t.id), miss: number[] = []; for (let i = 0; i < 6; i++) { t.hp = 1e7; g.artyCd = 0; run(w, 0.05 * i); expect(w.issue(0, { k: 'arty', ids: [g.id], type: 'standard', x: t.x, z: t.z, x2: t.x, z2: t.z })).toBe(true); let on = 0; run(w, w.strikes.at(-1)!.t - w.time + 2, () => { on += +held(); }); if (!on) miss.push(i); run(w, 6); expect(held()).toBe(false); } expect(miss).toEqual([]);
  });
  it('lets the swarm go with one press: at the best target in sight, or at nothing', () => {
    expect(ABILITY_AIM.release).toBeUndefined(); expect(ABILITY_KEY.release).toBe('R'); const w = mk(), u = put(w, 'swarm', 0, X, Z), v = put(w, 'swarm', 0, X - 700, Z), dear = put(w, 'abrams', 1, X + 90, Z), cheap = put(w, 'ute', 1, X + 70, Z + 40); void cheap; dear.seenT = cheap.seenT = 1e9; run(w, 0.2); const go = (q: Unit) => w.issue(0, { k: 'ability', ids: [q.id], id: 'release', x: 0, z: 0 }); expect(go(u)).toBe(true); expect(w.hives.at(-1)!.tgt).toBe(dear.id); expect(go(u)).toBe(false);
    for (const q of [dear, cheap]) q.seenT = -1; expect(go(v)).toBe(true); expect(w.hives.at(-1)!.tgt).toBe(-1); const seen = new Set<number>(); run(w, 9, () => { for (const b of w.bees) if (b.by === v.id) seen.add(b.id); }); expect(seen.size).toBe(bees(0));
  });
  it('has no key of its own for getting out, but still gets them out', () => { expect(ABILITY_KEY.dismount).toBe(''); const w = mk(), car = put(w, 'bushmaster', 0, X, Z), sq = put(w, 'at', 0, X + 6, Z); sq.post = false; w.issue(0, { k: 'order', ids: [sq.id], o: { k: 'board', x: car.x, z: car.z, id: car.id } }); run(w, 8); expect(sq.state).toBe('embarked'); expect(w.issue(0, { k: 'ability', ids: [car.id], id: 'dismount', x: 0, z: 0 })).toBe(true); expect(sq.state).toBe('active'); });
});

describe('round twenty-two: from above', { timeout: 120000 }, () => {
  it('gives the naval guns to Australia only: ten salvos of three, nobody picked out, nothing stops them', () => {
    const w = mk(); expect(SUPPORT.seastrike.only).toBe(0); expect(w.supportReady(1, 'seastrike')).toBe('off'); expect(strike(w, 'seastrike', 1)).toBe(false); expect([NAVAL.salvos, NAVAL.guns]).toEqual([10, 3]);
    for (const [id, dx, dz] of [['nasams', 60, -70], ['hercules', -40, 30], ['manpad', 20, 20], ['abrams', 0, 0]] as const) { const u = put(w, id, 1, X + dx, Z + dz); u.holdFire = false; u.seenT = 1e9; u.def = { ...u.def, hp: 1e7 }; u.hp = 1e7; } run(w, 0.2); w.rng.chance = () => true;
    expect(strike(w, 'seastrike', 0)).toBe(true); const st = w.strikes.at(-1)!, P = st.pts!.map(p => ({ ...p })), booms: [number, number][] = []; expect(P.length).toBe(30); expect(P.every(p => p.u === -1)).toBe(true); for (let i = 0; i < 10; i++) { const T = P.slice(i * 3, i * 3 + 3).map(p => p.t); expect(Math.max(...T) - Math.min(...T)).toBeLessThan(0.8); if (i) expect(P[i * 3].t - P[i * 3 - 3].t).toBeGreaterThan(1.5); }
    let down = 0; run(w, SUPPORT.seastrike.delay + 32, () => { for (const e of w.events) { if (e.t === 'downed') down++; if (e.t === 'boom' && e.size === 'arty') booms.push([e.x, e.z]); } }); expect(down).toBe(0); expect(booms.length).toBe(30); for (const p of P) expect(booms.some(b => dist(b[0], b[1], p.x, p.z) < 0.1)).toBe(true);
  });
  it('keeps every naval shell inside the circle it shows', () => { const w = mk(); let far = 0; for (let i = 0; i < 40; i++) { w.fireSupport('seastrike', 0, 0, X, Z, X, Z); far = Math.max(far, ...w.strikes.at(-1)!.pts!.map(p => dist(p.x, p.z, X, Z))); } expect(far).toBeGreaterThan(90); expect(far).toBeLessThanOrEqual(SUPPORT.seastrike.radius + 1); });
  it('sends three Ghost Bats over the whole map three times', () => {
    const w = mk(); expect([BATS.n, BATS.passes]).toEqual([3, 3]); expect(strike(w, 'ghostbat', 0)).toBe(true); const by: number[] = [], xs = new Set<number>(); let most = 0, lo = 1e9, hi = -1e9, last = 0; run(w, SUPPORT.ghostbat.delay + 75, () => { most = Math.max(most, w.bats.length); if (w.bats.length) last = w.time; for (const b of w.bats) { lo = Math.min(lo, b.z); hi = Math.max(hi, b.z); if (Math.abs(b.z - SIZE / 2) < 8) xs.add(Math.round(b.x / 40)); } for (const e of w.events) if (e.t === 'flyby') by.push(e.d); });
    expect(most).toBe(3); expect(by).toEqual([-1, -1, -1, 1, 1, 1, -1, -1, -1]); expect(lo).toBeLessThan(0); expect(hi).toBeGreaterThan(SIZE); expect(xs.size).toBeGreaterThanOrEqual(3); expect(w.bats.length).toBe(0); expect(last).toBeLessThan(SUPPORT.ghostbat.delay + 70); expect(w.strikes.length).toBe(0);
  });
  it('rains thirty rods for about half a minute', () => { const w = mk(); expect(strike(w, 'rockets', 1)).toBe(true); const T: number[] = []; run(w, SUPPORT.rockets.delay + 48, () => { for (const e of w.events) if (e.t === 'boom' && e.size === 'rod') T.push(w.time); }); expect(T.length).toBe(30); expect(T.at(-1)! - T[0]).toBeGreaterThan(20); expect(T.at(-1)! - T[0]).toBeLessThan(42); });
  it('drops one walking tank for the Pact, where somebody can see, and never a second', () => {
    const w = mk(); expect(w.supportReady(0, WALKER as SupportId)).toBe('off'); const cp = w.cmds[1].cp; expect(strike(w, 'walker', 1)).toBe(false); expect(w.cmds[1].cp).toBe(cp); expect(w.supportReady(1, 'walker')).toBeNull(); const eye = put(w, 'recon', 1, X - 50, Z); void eye; run(w, 1); const n = w.count(1); expect(strike(w, 'walker', 1)).toBe(true); w.cmds[1].supCd = {}; w.cmds[1].cp = 999; expect(w.supportReady(1, 'walker')).toBe('one'); expect(strike(w, 'walker', 1)).toBe(false);
    run(w, SUPPORT.walker.delay + 1); const L = () => w.list.filter(u => u.def.id === WALKER && u.state !== 'dead'); expect(L().length).toBe(1); const u = L()[0]; expect([u.team, u.owner, u.state]).toEqual([1, 1, 'active']); expect(dist(u.x, u.z, X, Z)).toBeLessThan(26); expect(w.count(1)).toBeLessThanOrEqual(n + 1); w.cmds[1].supCd = {}; w.cmds[1].cp = 999; expect(w.supportReady(1, 'walker')).toBe('one'); expect(strike(w, 'walker', 1)).toBe(false);
    expect(hovers(teamDef(WALKER, 1))).toBe(false); expect(hovers(teamDef('abrams', 1))).toBe(true); const x = u.x; expect(w.issue(1, { k: 'order', ids: [u.id], o: { k: 'move', x: X - 30, z: Z } })).toBe(true); run(w, 4); expect(Math.abs(u.x - x)).toBeGreaterThan(2); w.hurt(u, 1e6, 0, -1, true, 'x'); w.hurt(u, 1e6, 0, -1, true, 'x'); u.state = 'dead'; run(w, 15); w.cmds[1].supCd = {}; w.cmds[1].cp = 999; expect(w.supportReady(1, 'walker')).toBeNull();
  });
  it('crushes what the walking tank lands on', () => { const w = mk(); put(w, 'recon', 1, X - 50, Z); const v = put(w, 'ute', 0, X, Z); run(w, 1); expect(strike(w, 'walker', 1)).toBe(true); run(w, SUPPORT.walker.delay + 1); expect(v.state).toBe('dead'); });
  it('plays the same battle from the same seed, naval guns and bats and all', () => {
    const go = (seed: number) => { const w = mk(seed, true); for (const [id, t, dx] of [['abrams', 1, 0], ['nasams', 1, -60], ['at', 1, 40], ['boxer', 0, 200]] as [string, Team, number][]) w.spawn(id, t, t, X + dx, Z); w.fireSupport('seastrike', 0, 0, X, Z, X, Z); w.fireSupport('ghostbat', 0, 0, X, Z, X, Z); run(w, 45); return JSON.stringify([w.rng, w.dom, w.bats.map(b => [b.x, b.z, b.ammo, b.fall]), w.points.map(p => p.owner), w.list.map(u => [u.def.id, u.x, u.z, u.hp, u.state])]); };
    const a = go(9); expect(go(9)).toBe(a); expect(go(10)).not.toBe(a);
  });
});
