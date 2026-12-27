// What each kind of support takes off the enemy per command point in full matches: support.ts <first> <count>. worth = damage as a share of the target's price.
import '../src/exts'; import { play, specs } from './run'; import { rules } from './rules';
const [A, B] = process.argv.slice(2).map(Number), T: Record<string, { n: number; v: number }> = {}, K = (k: string) => (T[k] ??= { n: 0, v: 0 });
for (let s = A; s < A + B; s++) { const S = new Map<number, any>(), Z = new Set<number>(), seen = new Set<any>();
  play('bigeast', s * 7717 + 7, rules, specs(4, 1, 1), w => { for (const q of w.strikes) if (q.unit < 0) S.set(q.id, q); for (const z of w.zones) if (z.kind === 'drone' && !Z.has(z.id)) { Z.add(z.id); K('zone' + z.team).n++; } for (const e of w.events) if (e.t === 'zap') { const u = w.units.get(e.u)!; K('zone1').v += Math.min(1, (u.def.cls === 'inf' ? 95 * 0.62 : u.def.cls === 'heavy' ? 70 * 0.85 : 140 * 0.7) / u.def.hp) * u.def.cost; } });
  for (const q of S.values()) { const k = K(q.kind + q.team); k.n++; k.v += q.value; } }
console.log(JSON.stringify(T));
