// Lookout posts. A squad in a tall building puts its big weapon and a spotter on the roof: it sees from there and shoots from there.
import { KINDS, type BuildingKind } from './maps';
import type { Building, Unit, World } from './world';

/** below this share of its strength the roof is no place to stand */ export const ROOF = 0.4;
/** Where the planking goes on each kind of roof, measured from the building models: x, y, z in the building's own metres. A kind that is not here has no post. */
const SPOT: Partial<Record<BuildingKind, [number, number, number]>> = { flats: [0, 12.2, 0], office: [0, 20.88, -1], hall: [0, 21.3, 5.5] /* top of the clock tower, around the flagpole */, silo: [-11, 23.9, -1.2], pub: [0, 9.88, 0], church: [0, 9.88, -1], brewery: [2.8, 18.75, 0] /* the malt tower's ridge */, stadium: [0, 10.3, -4.6] /* over the arms, where the tin is stiffest */, bendingo: [0, 22.1, -1], commonwelf: [0, 22.1, -1] };
export const tall = (b: Building) => !b.dead && b.kind in SPOT;
/** fit to stand on */ export const roofed = (b: Building) => tall(b) && b.hp >= b.max * ROOF;
/** metres from the ground to a lookout's eyes */ export const eyeHeight = (b: Building) => (SPOT[b.kind]![1] * b.h) / KINDS[b.kind].h + 1.7;
/** The building this squad is on top of. There is one post to a roof, and the first squad in has it. */
export function onRoof(w: World, u: Unit): Building | null { if (u.state !== 'garrison' || u.bld < 0) return null; const b = w.buildings[u.bld]; return b && b.occ[0] === u.id && roofed(b) ? b : null; }
/** World position of a post, following how the game seats and turns its buildings: x, the top of the planks, z, and the way the deck is turned. */
export function roofAt(w: World, b: Building): [number, number, number, number] {
  const k = KINDS[b.kind], v = b.seed % 5; let [x, y, z] = SPOT[b.kind]!; if (b.kind === 'silo' && v === 2) x = -x; /* this one has its lift tower at the other end */ if (b.kind === 'flats' && v === 4) { y = 11.45; z = -2.8; } /* flat roof, clear of the stair head */
  x *= b.w / k.w; y *= b.h / k.h; z *= b.d / k.d; const [ew, ed] = b.rot % 2 ? [b.d, b.w] : [b.w, b.d], mid = w.ground(b.x, b.z); let lo = mid; for (const sx of [-1, 1]) for (const sz of [-1, 1]) lo = Math.min(lo, w.ground(b.x + (sx * ew) / 2, b.z + (sz * ed) / 2));
  const a = (b.rot * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); return [b.x + x * c + z * s, Math.max(lo, mid - 0.8) + 0.02 + y, b.z - x * s + z * c, a];
}
