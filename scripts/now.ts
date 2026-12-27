// usage: now.ts <first seed> <count> : how full the field is, what is lost, and who wins, on The Outer East
import '../src/exts'; import { play, specs } from './run'; import { rules } from './rules';
const a = +process.argv[2], n = +process.argv[3], pair = () => [0, 0], mean = (L: number[]) => +(L.reduce((p, q) => p + q, 0) / Math.max(1, L.length)).toFixed(1);
for (let s = a; s < a + n; s++) {
  const alive: number[][] = [[], []], purse: number[][] = [[], []], peak = pair(), lost = pair(), dear = pair(), strikes = pair(), top = pair(), toll = pair(), born = [new Set<number>(), new Set<number>()];
  const w = play('bigeast', s * 7717 + 7, rules, specs(4, 1, 1), q => {
    for (const e of q.events) { if (e.t === 'toll') { const u = q.units.get(e.u)!; toll[u.team] += e.n; lost[u.team]++; if (u.def.cost >= 600) dear[u.team]++; } else if (e.t === 'strike') { const k = q.strikes.find(z => z.id === e.s); if (k) strikes[k.team]++; } else if (e.t === 'level' && e.n === 3) { const u = q.units.get(e.u); if (u) top[u.team]++; } }
    if (q.tick % 100 === 0) { const c = pair(); for (const u of q.list) if (u.owner >= 0 && !u.def.fort && u.state !== 'dead') { c[u.team]++; born[u.team].add(u.id); } for (const t of [0, 1]) { alive[t].push(c[t]); peak[t] = Math.max(peak[t], c[t]); purse[t].push(mean(q.cmds.filter(k => k.team === t).map(k => k.rp))); } }
  });
  console.log(JSON.stringify({ s, win: w.winner, min: +(w.time / 60).toFixed(1), bar: +(Math.abs(w.dom) >= 99.9), alive: alive.map(mean), peak, fielded: born.map(b => b.size), lost, dear, strikes, top, rp: purse.map(mean), toll: toll.map(t => +t.toFixed(1)) }));
}
