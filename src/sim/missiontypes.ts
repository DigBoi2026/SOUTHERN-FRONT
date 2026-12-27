import type { Role, Team } from './core';
import type { SupportId } from './units';
export type Speaker = string;              // e.g. "Capt. Mia Tran"
export interface Slide { kind: 'voicemail' | 'brief' | 'radio' | 'note'; speaker: Speaker; text: string; place?: string; }
export interface Goal { id: string; text: string; optional?: boolean;
  /** capture: own `point` | hold: own `point` for `seconds` in total | survive: last until match time `seconds` | destroy: your team kills `count` enemy units (of type `unit` if given) | keep: never lose `point` before time `seconds` | captureAll: own all three points at once */
  kind: 'capture' | 'hold' | 'survive' | 'destroy' | 'keep' | 'captureAll'; point?: 0 | 1 | 2; seconds?: number; count?: number; unit?: string; after?: string /* only revealed once this goal id is done */; }
export type Action =
  | { say: [Speaker, string] }
  | { spawn: { team: Team; units: string[]; x: number; z: number; to?: [number, number]; chute?: boolean } }   // unit ids from units.ts
  | { strike: { team: Team; id: SupportId; x: number; z: number; x2?: number; z2?: number } }
  | { cp: number } | { rp: number } | { weather: 'clear' | 'storm' | 'dust' | 'smoke' } | { lights: boolean };
export interface MissionEvent { at?: number /* seconds */; goal?: string /* when this goal completes */; captured?: 0 | 1 | 2; lost?: 0 | 1 | 2; repeat?: number /* repeat every N seconds after `at` */; until?: number; do: Action[]; }
export interface Mission { id: string; title: string; map: string /* map id */; date: string; place: string; role: Role; startRP: number; startCP: number; allies: 0 | 1 | 2 | 3; enemies: 0 | 1 | 2 | 3 | 4; /** owner of each point at the start, -1 neutral */ owners: [number, number, number]; limit: number /* seconds */; intro: Slide[]; goals: Goal[]; events: MissionEvent[]; outroWin: Slide[]; outroLose: Slide[]; }
