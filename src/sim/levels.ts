import type { UnitDef, Weapon } from './units'; import { FEARSOME, HARDER, SLOWER, weighty } from './units'; import { energy } from './sides';
/** Added damage, and damage shrugged off, per level. */
export const LEVEL_DMG = 0.2, LEVEL_ARMOUR = 0.1;
/** Levels: each vehicle earns them by what it destroys, repairs or delivers. Every level adds a fifth to its damage and takes a tenth off what hits it. The third fits something new. */
export type KitKind = 'mg' | 'gl' | 'tube' | 'pod';
export interface Kit { name: string; kind: KitKind; w: Weapon; }
/** Value earned for levels 1, 2 and 3, as a share of the vehicle's own price (cheap ones count as 300). Squads keep their own flat figures. */
export const LEVEL_AT = [0.5, 1.2, 2.2], SQUAD_AT = [700, 1600, 3200], FLOOR = 300;
export function levelAt(d: UnitDef, n: number): number { return d.cls === 'inf' || d.fort ? SQUAD_AT[n - 1] : LEVEL_AT[n - 1] * Math.max(FLOOR, d.cost); }
export function levelFor(d: UnitDef, xp: number): number { let n = 0; while (n < 3 && xp >= levelAt(d, n + 1)) n++; return n; }

const fit = (w: Omit<Weapon, 'mount'>): Weapon => weighty({ ...w, reload: w.reload * SLOWER, dmg: w.dmg * HARDER * 1.5, mount: 'free' });
const mg = (name: string, dmg = 8, air = 0.45): Kit => ({ name, kind: 'mg', w: fit({ name, kind: 'bullet', dmg, reload: 0.5, range: 105, speed: 0, acc: 0.8, vs: { inf: 1, light: 0.3, heavy: 0.03, air, struct: 0.08 } }) });
const gl = (): Kit => ({ name: 'Grenade launcher', kind: 'gl', w: fit({ name: 'Grenade launcher', kind: 'auto', dmg: 14, reload: 0.9, range: 105, speed: 0, acc: 0.75, vs: { inf: 1, light: 0.5, heavy: 0.07, air: 0, struct: 0.3 } }) });
const at = (name: string, dmg: number): Kit => ({ name, kind: 'tube', w: fit({ name, kind: 'missile', dmg, reload: 10, range: 130, minRange: 10, speed: 80, acc: 0.9, vs: { inf: 0.12, light: 1, heavy: 1, air: 0.2, struct: 0.35 } }) });
const sam = (name: string, kind: KitKind, dmg: number): Kit => ({ name, kind, w: fit({ name, kind: 'sam', dmg, reload: 8, range: 165, speed: 120, acc: 0.85, vs: { inf: 0, light: 0, heavy: 0, air: 1, struct: 0 } }) });
export const TOP: Record<string, Kit> = {
  abrams: mg('Remote .50 cal', 9), m1a1: mg('Roof .50 cal'), redback: gl(), boxer: gl(), bushmaster: at('Javelin launcher', 150), hawkei: gl(), m113: gl(),
  ute: at('Rocket tubes', 95), utegun: mg('Second gun: .50 cal'), uteaa: sam('Stinger tubes', 'tube', 110), huntsman: mg('Remote .50 cal'), as10: mg('Remote .50 cal'), nasams: mg('Remote .50 cal'), swarm: mg('Remote .50 cal'), aegis: mg('Remote .50 cal'), hercules: gl(),
  apache: { name: 'Rocket pods', kind: 'pod', w: fit({ name: 'Rocket pods', kind: 'missile', dmg: 80, reload: 6, range: 125, speed: 110, acc: 0.8, splash: 6, vs: { inf: 0.6, light: 1, heavy: 0.4, air: 0, struct: 0.6 } }) }, tiger: { name: 'Hellfire pair', kind: 'pod', w: fit({ name: 'Hellfire pair', kind: 'missile', dmg: 120, reload: 8, range: 140, speed: 100, acc: 0.9, vs: { inf: 0.15, light: 1, heavy: 1, air: 0, struct: 0.4 } }) }, littlebird: { name: 'Rocket pods', kind: 'pod', w: fit({ name: 'Rocket pods', kind: 'missile', dmg: 60, reload: 6, range: 120, speed: 110, acc: 0.8, splash: 6, vs: { inf: 0.6, light: 1, heavy: 0.35, air: 0, struct: 0.5 } }) }, blackhawk: { name: 'Rocket pods', kind: 'pod', w: fit({ name: 'Rocket pods', kind: 'missile', dmg: 80, reload: 6, range: 125, speed: 110, acc: 0.8, splash: 6, vs: { inf: 0.6, light: 1, heavy: 0.4, air: 0, struct: 0.6 } }) },
};
for (const id of FEARSOME.ids) { const k = TOP[id]; k.w = { ...k.w, dmg: k.w.dmg * FEARSOME.dmg }; }
/** The top-level fitting as this side has it. */
export function kitOf(d: UnitDef): Kit | undefined { const k = TOP[d.id]; if (!k || !d.pact) return k; const w = energy(k.w, d, true), name = w.fx === 'gatling' && d.weapons.some(q => q.fx === 'gatling') ? 'Second gatling laser' : w.name; return { ...k, name, w: { ...w, name } }; }
const done = new WeakMap<UnitDef, UnitDef>();
/** The same vehicle with its top-level weapon added after its own. */
export function topDef(d: UnitDef): UnitDef { const k = kitOf(d); if (!k) return d; let q = done.get(d); if (!q) { q = { ...d, weapons: [...d.weapons, k.w] }; done.set(d, q); } return q; }
