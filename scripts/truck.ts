// What the computer gets out of the swarm truck in full matches: truck.ts <first> <count>
import '../src/exts'; import { play, specs } from './run'; import { rules } from './rules';
const [A, B] = process.argv.slice(2).map(Number);
for (let s = A; s < A + B; s++) { const S = new Map<number, any>();
  play('bigeast', s * 7717 + 7, rules, specs(4, 1, 1), w => { for (const u of w.list) if (u.def.id === 'swarm' && !u.free) { const q = S.get(u.id) ?? { u, n: 0, on: false, d: [], life: 0, ready: 0 }; S.set(u.id, q); if (u.state === 'active') { q.life += 0.05; if (u.abCd[0] <= 0) q.ready += 0.05; } const on = w.buff(u, 'release'); if (on && !q.on) { q.n++; const e = w.list.filter(v => v.team === 1 && (v.state === 'active' || v.state === 'garrison')).map(v => Math.hypot(v.x - u.x, v.z - u.z)).sort((a, b) => a - b); q.d.push(Math.round(e[0]), e.filter(v => v < 95).length); } q.on = on; } });
  for (const q of S.values()) console.log(JSON.stringify({ n: q.n, worth: Math.round(q.u.xp), life: Math.round(q.life), ready: Math.round(q.ready), d: q.d, dead: q.u.state })); }
