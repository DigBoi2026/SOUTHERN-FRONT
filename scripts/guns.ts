// usage: npx vite-node scripts/guns.ts <first> <count>  -> how computer commanders use the howitzer: what stood there when they aimed, what still did at impact, and what it was worth. m = moving
import '../src/exts'; import { play, specs } from './run'; import { rules } from './rules'; import type { World, Strike } from '../src/sim/world';
const [a, n] = process.argv.slice(2).map(Number), near = (w: World, s: Strike) => w.list.filter(u => u.team !== s.team && u.state === 'active' && u.def.cls !== 'air' && Math.hypot(u.x - s.x, u.z - s.z) < 40).map(u => `${u.def.id}@${Math.hypot(u.x - s.x, u.z - s.z) | 0}${Math.abs(u.speed) > 0.3 ? 'm' : ''}`).join(' ') || '-';
for (let k = a; k < a + n; k++) {
  const S = new Map<Strike, { t: number; a: string; b?: string }>(); let guns = new Set<number>(), last = 0;
  play('bigeast', k * 7717 + 7, rules, specs(4, 1, 1), w => { last = w.time; for (const u of w.list) if (u.def.arty) guns.add(u.id); for (const s of w.strikes) if (s.kind === 'standard' || s.kind === 'phos') { const q = S.get(s); if (!q) S.set(s, { t: s.t, a: near(w, s) }); else if (!q.b && w.time >= q.t) q.b = near(w, s); } });
  console.log(`match ${k}: ${last | 0}s, ${guns.size} guns`); for (const [s, q] of S) console.log(`  ${s.t0 | 0}s ${s.kind} side ${s.team} in ${(q.t - s.t0).toFixed(1)}s | ${q.a} | ${q.b ?? 'never fired'} | hit ${s.hit} killed ${s.kills} worth ${s.value | 0}`);
}
