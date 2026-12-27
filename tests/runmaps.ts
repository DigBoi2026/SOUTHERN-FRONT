import { expect, it } from 'vitest'; import '../src/exts'; import { World } from '../src/sim/world'; import { MAPS } from '../src/sim/allmaps'; import { rules } from '../scripts/rules'; import { specs } from '../scripts/run';
/** Seven minutes on each map of one third of the list, so the three files run side by side. */
export const third = (k: number) => it.each(Object.keys(MAPS).sort((a, b) => MAPS_BIG(b) - MAPS_BIG(a)).filter((_, i) => i % 3 === k))('map %s runs with everything on, without one hook failing or broken numbers', id => {
  const w = new World(MAPS[id].make(), 77, specs(4, 2, 2), { ...rules }); for (let i = 0; i < 420 * 20 && !w.over; i++) { w.step(); w.events.length = 0; }
  expect(w.xerr).toEqual([]); for (const u of w.list) for (const v of [u.x, u.y, u.z, u.hp, u.speed]) expect(Number.isFinite(v), `${u.def.id}`).toBe(true); for (const x of w.xr) expect(finite(x.s), x.e.id).toBe(true);
}, 180000);
const MAPS_BIG = (id: string) => id.startsWith('big') ? 1 : 0;
const finite = (o: unknown, d = 0): boolean => typeof o === 'number' ? !Number.isNaN(o) : !o || typeof o !== 'object' || d > 5 || ArrayBuffer.isView(o) ? true : (o instanceof Map ? [...o.values()] : o instanceof Set ? [...o] : Object.values(o)).every(v => finite(v, d + 1));
