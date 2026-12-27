// Aimed fire: hits on the running gear or the gun of one enemy vehicle, at half damage. Enough of them always work.
import type { Unit } from './world';
import type { Weapon } from './units';
export type Aim = 'track' | 'gun';
export const AIM_DMG = 0.5, TRACK_SECS = 14, GUN_SECS = 12;
/** What it takes, in weapon damage against that class of vehicle: three rounds from a tank for a heavy, three Javelins, minutes with an autocannon. Lighter vehicles take less, so they stop before half damage has killed them. */
export const aimNeed = (t: Unit) => Math.min(2400, t.def.hp * 0.9);
/** How far one hit gets. Small arms get nowhere. */
export const aimValue = (w: Weapon, t: Unit) => (w.radar || w.vs[t.def.cls] < 0.1 ? 0 : w.dmg * w.vs[t.def.cls]);
/** Can this be hit there at all? */
export const aimable = (t: Unit, a: Aim) => (t.def.cls === 'light' || t.def.cls === 'heavy') && !t.def.fort && (a === 'track' ? t.def.speed > 0 : t.def.weapons.length > 0 || !!t.def.arty);
/** Units worth offering the order to: a gun or missile that hurts vehicles. */
export const aimer = (u: Unit) => !u.def.bomb && u.def.weapons.some(w => !w.radar && w.kind !== 'sam' && Math.max(w.vs.light, w.vs.heavy) >= 0.3);
