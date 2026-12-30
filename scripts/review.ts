// Balance review. usage: review.ts duel [side]            every unit against every unit of the other side, equal points and at most five places, open ground at three distances, each fought from both ends because the ground is never quite level
//                       review.ts field <first> <count>   full matches: what each kind of unit costs its side and what it is worth to it (damage as a share of the target's price, plus repairs, spotting and lifts), as JSON lines
import '../src/exts'; import { play, specs } from './run'; import { rules } from './rules'; import { World, type Unit } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { UNITS, BUY_ORDER, priceFor } from '../src/sim/units'; import { teamDef, place } from '../src/sim/sides';
const [mode, A, B] = process.argv.slice(2);
export const sold = (t: 0 | 1) => BUY_ORDER.filter(i => priceFor(i, UNITS[i].roles[0], t) !== null);
if (mode === 'field') for (let s = +A; s < +A + +B; s++) {
  const T: Record<string, { n: number; cost: number; kill: number; lost: number; life: number }> = {}, born = new Map<number, number>(), worth = new Map<number, [string, number]>(), K = (u: Unit) => (T[u.team + u.def.id] ??= { n: 0, cost: 0, kill: 0, lost: 0, life: 0 });
  const w = play('bigeast', s * 7717 + 7, { ...rules, deploy: 30 }, specs(4, 1, 1), q => {
    for (const u of q.list) { if (u.owner < 0 || u.def.fort || u.def.crew || u.free) continue; if (!born.has(u.id)) { born.set(u.id, q.time); const k = K(u); k.n++; k.cost += u.def.cost; } }
for (const u of q.list) if (born.has(u.id)) worth.set(u.id, [u.team + u.def.id, u.xp / (u.def.arty ? 2.5 : 1)]);
    for (const e of q.events) if (e.t === 'toll') { const v = q.units.get(e.u); if (v && !v.free && !v.def.crew) { const k = K(v); k.lost += v.def.cost; k.life += q.time - (born.get(v.id) ?? q.time); } }
  });
  for (const [k, v] of worth.values()) if (T[k]) T[k].kill += v;
  console.log(JSON.stringify({ s, win: w.winner, min: +(w.time / 60).toFixed(1), T }));
}
if (mode === 'duel') {
  const map = MAPS.bigeast.make(), PTS = 1700, L: string[] = [], a0 = sold(0), b0 = sold(1);
  const spot = (w: World): [number, number] => { for (let z = 600; z < 1400; z += 20) for (let x = 600; x < 1400; x += 20) { let ok = true; for (let a = -60; a <= 60 && ok; a += 8) for (let b = -100; b <= 100 && ok; b += 8) { const c = Math.floor((z + b) / 4) * w.map.n + Math.floor((x + a) / 4); if (!w.nav.passable(1, x + a, z + b) || w.nav.bld[c] >= 0 || w.treeD[c] > 0) ok = false; } if (ok) return [x, z]; } throw 0; };
  const fight = (ia: string, ib: string, gap: number, seed: number, flip: 1 | -1) => {
    const w = new World(map, seed, specs(1, 1, 1), { ...rules, sandbox: true } as any); w.ais.length = 0; const [x, z] = spot(w), da = teamDef(ia, 0), db = teamDef(ib, 1), na = Math.max(1, Math.min(Math.floor(5 / place(da)), Math.round(PTS / da.cost))), nb = Math.max(1, Math.min(Math.floor(5 / place(db)), Math.round(PTS / db.cost))), us: Unit[] = [];
    const put = (id: string, t: 0 | 1, n: number, zz: number) => { for (let i = 0; i < n; i++) { const u = w.spawn(id, t, t, x + (i - (n - 1) / 2) * Math.min(11, 110 / n), zz, { rot: zz > z ? Math.PI : 0 }); u.free = true; us.push(u); } }; put(ia, 0, na, z - flip * gap / 2); put(ib, 1, nb, z + flip * gap / 2);
    for (let i = 0; i < 20 * 90; i++) { w.step(); w.events.length = 0; if (i % 40 === 0) for (const u of us) if (u.state === 'active') { const f = us.filter(v => v.team !== u.team && v.state === 'active' && w.canHurt(u, v)).sort((p, q) => Math.hypot(p.x - u.x, p.z - u.z) - Math.hypot(q.x - u.x, q.z - u.z))[0]; if (f && !u.orders.length) { u.orders = [{ k: 'assault', x: f.x, z: f.z } as any]; w.begin(u); } if (u.def.id === 'swarm' && f && Math.hypot(f.x - u.x, f.z - u.z) < 130) w.ability(u, 'release', 0, 0); } const al = (t: number) => us.some(u => u.team === t && u.state === 'active'); if (!al(0) || !al(1)) break; }
    const left = (t: number, n: number) => us.filter(u => u.team === t && u.state === 'active').reduce((p, u) => p + u.hp / u.def.hp, 0) / n; return left(0, na) - left(1, nb);
  };
  for (const ia of (A ? A.split(',') : a0)) { const r = b0.map(ib => { let t = 0; for (const [g, s] of [[90, 1], [120, 2], [150, 3]]) t += fight(ia, ib, g, s, 1) + fight(ia, ib, g, s, -1); return +(t / 6).toFixed(2); }); L.push(JSON.stringify({ a: ia, r })); console.log(L[L.length - 1]); }
}
