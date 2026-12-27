// Plug-in features. One file per feature in src/parts/x-<slug>.ts, each exporting `ext`.
// The simulation runs every feature from a fixed order with its own seeded random stream, so battles stay deterministic and replays stay exact.
import type { World, Unit, Ev } from './world';
import type { Rng } from './core';
import type { UnitDef } from './units';
import type { ViewApi } from '../render/extview';
import type { SoundApi, HudApi, Section } from '../ui/exttypes';
export interface SkyState { /** sun azimuth and elevation, radians */ az: number; el: number; /** 0..1 each */ dusk: number; night: number; storm: number; dust: number; smoke: number; /** multiplies final exposure and saturation */ exposure: number; saturation: number; }
export interface Ext<S = any> {
  /** the file slug without the leading x- */ id: string;
  /** shown in the settings list */ name: string; blurb: string;
  /** fresh per-battle state. Plain data (numbers, arrays, Maps); only sim hooks may change it. */ state?: (w: World) => S;
  sim?: {
    /** 20 times a second. Keep it tiny. */ tick?(w: World, s: S, r: Rng): void;
    /** once a second */ second?(w: World, s: S, r: Rng): void;
    /** every simulation event, delivered at the end of the tick it happened in */ on?(w: World, e: Ev, s: S, r: Rng): void;
    /** Multipliers. Return 1 for no effect. Must not change anything or use random numbers. The game clamps the product of all features. */
    speed?(w: World, u: Unit, s: S): number;
    /** how far u can see */ sight?(w: World, u: Unit, s: S): number;
    /** how far away u can be noticed from: above 1 stands out, below 1 is harder to see */ seen?(w: World, u: Unit, s: S): number;
    /** damage about to be done to u. `by` is the shooter when there is one; `area` is true for blasts, fire and radiation */ damage?(w: World, u: Unit, by: Unit | undefined, area: boolean, s: S): number;
    accuracy?(w: World, u: Unit, target: Unit, s: S): number;
    /** firing rate */ rate?(w: World, u: Unit, s: S): number;
  };
  /** Drawing. May read the world and state but never change them. Math.random is fine here. */
  view?: { init?(v: ViewApi, w: World, s: S): void; frame?(v: ViewApi, w: World, s: S, dt: number): void; event?(v: ViewApi, w: World, e: Ev, s: S): void; /** adjust the light for this frame */ sky?(k: SkyState, w: World, s: S): void; };
  sound?: { event?(a: SoundApi, w: World, e: Ev, s: S): void; /** four times a second */ frame?(a: SoundApi, w: World, s: S, dt: number): void; };
  hud?: { /** drawn over the battle every frame */ draw?(h: HudApi, w: World, s: S, dt: number): void; /** extra line in the tooltip of a friendly unit under the cursor, or '' */ tip?(w: World, u: Unit, s: S): string;
    /** One to three words shown under a selected unit while your rule is helping or hurting it ('Dug in', 'Track off, 14 s'), else ''. This is how the player learns why something lived or died: always provide it for a rule that changes a fight. The game shows at most two. */ tag?(w: World, u: Unit, s: S): string; };
  /** sections for the after-battle screen. `team` is the player's side, `me` the player's commander id or -1. */
  debrief?(w: World, team: 0 | 1, me: number, s: S): Section[];
  awards?(w: World, team: 0 | 1, me: number, s: S): { name: string; who: string; why: string }[];
  /** new unit types (Australian and Pact share one definition; models are `<id>` and `<id>_e`) */ units?: UnitDef[];
  /** numbers proving the feature did something in a battle, printed by the checker */ probe(w: World, s: S): Record<string, number>;
}
export const REG: Ext[] = [];
export const register = (e: Ext) => { const i = REG.findIndex(q => q.id === e.id); if (i >= 0) REG[i] = e; else REG.push(e); REG.sort((a, b) => (a.id < b.id ? -1 : 1)); };
export interface Run { e: Ext; s: any; r: Rng; }
