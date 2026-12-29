// Trenches. A Choco squad on open ground digs one in a couple of seconds. It stays there for the rest of the battle, empty or not: one squad on foot, from either side, fights from it, and nobody holds one like the men who dig them.
// Pressing in it costs nothing; leaving it is just walking away. A shell big enough to leave a hole caves it in.
import { CELL, cellAt, dist } from './core';
import { S } from './maps';
import type { Unit, World } from './world';

export interface Trench { id: number; x: number; z: number; /** the way it faces */ rot: number; /** when the digging began */ t0: number; /** who is in it, or digging it: -1 for nobody */ u: number; done: boolean; /** bare ground is dug, a road or a yard gets sandbags */ soft: boolean }
/** Seconds to dig; how close to the middle a squad has to stand; share of damage kept off its diggers and off anybody else; how much harder it is to spot who is in it; metres between two; the most on one map; the smallest shell hole that caves one in. */
export const TRENCH = { secs: 2.5, in: 4, chocos: 0.5, other: 0.35, seen: 0.8, apart: 10, max: 40, cave: 4 };

const hard = (s: number) => s === S.ASPHALT || s === S.CONCRETE || s === S.BALLAST;
const on = (u: Unit | undefined, t: Trench) => !!u && u.state === 'active' && dist(u.x, u.z, t.x, t.z) <= TRENCH.in;
/** Any squad on two legs. */
export const fits = (u: Unit) => u.def.cls === 'inf' && !u.def.beast && !u.def.bomb;
/** The trench this squad is in or digging, checked at the moment of asking so the protection goes the instant they climb out. */
export const trenchOf = (w: World, u: Unit): Trench | undefined => (w.trenches.length ? w.trenches.find(t => t.u === u.id && on(u, t)) : undefined);
/** The nearest one a player's squads could be sent to. */
export const trenchAt = (w: World, x: number, z: number, r: number): Trench | undefined => { let b: Trench | undefined, bd = r; for (const t of w.trenches) { const d = dist(t.x, t.z, x, z); if (t.done && d < bd) { bd = d; b = t; } } return b; };
/** Why this squad cannot dig here, or ''. */
export function noDig(w: World, u: Unit): string {
  if (u.state === 'garrison') return 'Leave the building to dig'; if (u.state !== 'active') return 'Not now'; if (trenchOf(w, u)) return 'Already in a trench';
  const c = cellAt(u.x, u.z); if (w.map.surf[c] === S.WATER || w.nav.bld[c] >= 0) return 'No digging here';
  const t = w.trenches.find(q => dist(q.x, q.z, u.x, u.z) < TRENCH.apart); return !t ? '' : w.alive(w.units.get(t.u)) ? 'Too close to another trench' : 'There is a trench here. Right-click it to get in';
}
export function dig(w: World, u: Unit): boolean {
  if (noDig(w, u)) return false; u.orders = []; u.path = null; const [dx, dz] = w.threatDir(u.team, u.x, u.z);
  if (w.trenches.length >= TRENCH.max) { const i = w.trenches.findIndex(t => t.u < 0); if (i < 0) return false; w.trenches.splice(i, 1); }
  w.trenches.push({ id: w.trenchId++, x: u.x, z: u.z, rot: Math.atan2(dx, dz), t0: w.time, u: u.id, done: false, soft: !hard(w.map.surf[cellAt(u.x, u.z)]) }); return true;
}
/** Four times a second: digging finishes, squads get in, squads leave. */
export function stepTrenches(w: World) {
  for (let i = w.trenches.length - 1; i >= 0; i--) {
    const t = w.trenches[i]; if (t.u >= 0 && !on(w.units.get(t.u), t)) { t.u = -1; if (!t.done) { w.trenches.splice(i, 1); continue; } }
    if (!t.done && w.time - t.t0 >= TRENCH.secs) t.done = true;
    if (t.u < 0) { let b: Unit | undefined, bd = TRENCH.in * 0.8; for (const u of w.list) { if (!fits(u) || u.state !== 'active' || u.orders.length) continue; const d = dist(u.x, u.z, t.x, t.z); if (d < bd) { bd = d; b = u; } } if (b) t.u = b.id; }
  }
}
/** What is left of a blow to a squad in one. */
export const dugIn = (w: World, u: Unit) => { const t = u.def.cls === 'inf' ? trenchOf(w, u) : undefined; return t?.done ? 1 - (u.def.id === 'militia' ? TRENCH.chocos : TRENCH.other) : 1; };
export const caveIn = (w: World, x: number, z: number, r: number) => { if (r >= TRENCH.cave && w.trenches.length) w.trenches = w.trenches.filter(t => dist(t.x, t.z, x, z) > r * 0.8 + CELL * 0.25); };
