// What becomes of the dogs in full matches: dogs.ts <first> <count>
import '../src/exts'; import { play, specs } from './run'; import { rules } from './rules'; import type { Unit } from '../src/sim/world';
const [A, B] = process.argv.slice(2).map(Number);
for (let s = A; s < A + B; s++) { const S = new Map<number, Unit>(), end = new Map<number, string>(), near = new Map<number, number>();
  play('bigeast', s * 7717 + 7, rules, specs(4, 1, 1), w => { for (const u of w.list) if (u.def.beast && !u.free) { if (!S.has(u.id)) S.set(u.id, u); if (w.tick % 10 === 0 && u.state === 'active') for (const e of w.list) if (e.team !== u.team && e.state === 'active' && Math.hypot(e.x - u.x, e.z - u.z) < 100) { near.set(u.id, (near.get(u.id) ?? 0) + 0.5); break; } } for (const e of w.events) if (e.t === 'died' && S.has(e.u)) end.set(e.u, e.cause ?? '?'); });
  for (const u of S.values()) console.log(JSON.stringify({ id: u.def.id, end: end.get(u.id) ?? 'alive', worth: Math.round(u.xp), cost: u.def.cost, near: near.get(u.id) ?? 0 })); }
