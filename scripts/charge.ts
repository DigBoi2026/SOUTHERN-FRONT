// One dog unit sent at one enemy from 80 m, on six flat sites: what it takes off it. charge.ts <dog> [moving]
import '../src/exts'; import { specs } from './run'; import { rules } from './rules'; import { World } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps';
const [dog, mv] = process.argv.slice(2), T = dog === 'dingo' ? 0 : 1, map = MAPS.bigeast.make(), S = [[540, 420], [1400, 1280], [1000, 320], [1080, 1720], [360, 1440], [1680, 300]];
for (const id of ['rifle', 'at', 'militia', 'ute', 'bushmaster', 'boxer', 'huntsman', 'nasams', 'hercules', 'abrams']) {
  const w: any = new World(map, 5, specs(1, 1, 1), { ...rules, sandbox: true } as any); w.ais.length = 0; const at: string[] = [], P = S.map(([x, z]) => { const d = w.spawn(dog, T, T, x, z - 40, { rot: 0 }), e = w.spawn(id, 1 - T, 1 - T, x, z + 40, { rot: Math.PI }); d.free = e.free = true; d.orders = [{ k: 'attack', x: e.x, z: e.z, id: e.id }]; w.begin(d); if (mv) { e.orders = [{ k: 'move', x: x + 90, z: z + 40 }]; w.begin(e); } return [d, e]; });
  for (let i = 0; i < 20 * (dog === 'dingo' ? 15 : 40); i++) { w.step(); for (const v of w.events) { const p = P.find(q => q[0].id === v.u); if (v.t === 'died' && p) at.push((v.cause ?? '?') + '@' + Math.hypot(p[0].x - p[1].x, p[0].z - p[1].z).toFixed(0)); } w.events.length = 0; }
  const worth = P.reduce((q, [d]) => q + d.xp, 0) / 6; console.log(id.padEnd(11), 'cost', P[0][1].def.cost, 'worth', worth.toFixed(0), 'left', P.map(([, e]) => e.state === 'dead' ? 0 : Math.round(100 * e.hp / e.def.hp)).join(' '), at.join(' '));
}
