// Staggers. Nothing in the game is ever frozen: a big hit, a shell close by, a low jet or a jump across the map makes a unit reel for a second or two, and then it carries on.
// While it reels it crawls and shoots slowly and badly, but it does shoot. It cannot be made to reel again for some seconds, so nobody can be held down by it. The same for both sides.
import { DT, SIZE, cellAt, clamp, dist, wrap, type Team } from './core';
import { WALKER, hovers } from './sides';
import type { Unit, World } from './world';

/** dive: a squad runs apart and drops. stall: an engine cuts out. tyre: a tyre bursts and it limps on the rim. lurch: tracks or legs pitch and stop. slew: a hover craft drops and swings. wobble: an aircraft. */
export type Reel = 'dive' | 'stall' | 'tyre' | 'lurch' | 'slew' | 'wobble';
export interface Stagger { k: Reel; /** when it began, when the unit has itself in hand again, when the tyre is changed, and when it may be staggered again */ t: number; until: number; end: number; cool: number; /** where the blow came from, if anybody knows */ x?: number; z?: number; /** which side took it, +1 is the unit's left, and whether it was the front */ side: 1 | -1; front: boolean; /** where a squad is running to, null for one that drops where it stands */ to?: [number, number] | null; done?: boolean; }

export const STAGGER = {
  /** share of full health one blow must take */ share: { inf: 0.2, light: 0.18, heavy: 0.25, air: 0.22, struct: 9 },
  /** a near miss: how far out a shell or bomb does it, in lengths of its blast radius */ near: { inf: 1.25, light: 1, heavy: 0.5, air: 0, struct: 0 },
  /** seconds, from and to */ secs: { dive: [1.6, 2], stall: [1.4, 1.9], tyre: [1, 1.3], lurch: [1, 1.3], slew: [1.3, 1.7], wobble: [1.2, 1.6] } as Record<Reel, [number, number]>,
  /** seconds from one stagger to the next at the earliest */ cool: { inf: 8, light: 8, heavy: 12, air: 9, struct: 9 },
  /** how fast it still moves, against its usual speed */ pace: { dive: 0.2, stall: 0.12, tyre: 0.25, lurch: 0.15, slew: 0.3, wobble: 0.6 } as Record<Reel, number>,
  /** rate of fire and aim while it lasts */ rate: 0.6, aim: 0.5,
  /** how often a wheeled vehicle bursts a tyre instead of stalling, seconds on the rim, and its speed there */ tyre: 0.35, rim: [8, 12], limp: 0.55,
  /** a squad's dash: seconds, and the distances it looks at */ dash: 0.95, reach: [3.5, 5.5, 7],
};
/** Badly rattled, after a low pass: rate of fire and aim until it wears off. */
export const SHAKEN = { rate: 0.75, aim: 0.45 };
/** What still rolls on tyres. The Pact's versions hover, apart from its walking ute. */
const WHEELS = new Set(['bushmaster', 'hawkei', 'ute', 'utegun', 'uteaa', 'boxer', 'nasams', 'swarm', 'aegis']);
const BIG = new Set(['arty', 'bomb', 'rod', 'fuel', 'deep', 'nuke']);

/** reeling right now */
export const reeling = (w: World, u: Unit) => !!u.stag && u.stag.until > w.time;
/** limping on a burst tyre, after the first shock of it */
export const limping = (w: World, u: Unit) => !!u.stag && u.stag.k === 'tyre' && u.stag.until <= w.time && u.stag.end > w.time;
const kind = (w: World, u: Unit): Reel => (u.def.cls === 'inf' ? 'dive' : u.def.cls === 'air' ? 'wobble' : hovers(u.def) ? 'slew' : u.def.id !== WALKER && !u.def.pact && WHEELS.has(u.def.id) ? (w.rng.chance(STAGGER.tyre) ? 'tyre' : 'stall') : 'lurch');

/** Makes a unit reel, unless it did so a moment ago. x, z is where the blow came from. */
export function stagger(w: World, u: Unit, x?: number, z?: number): boolean {
  if ((u.state !== 'active' && u.state !== 'garrison') || u.def.cls === 'struct' || u.def.fort || u.def.speed <= 0 || (u.stag && u.stag.cool > w.time)) return false;
  const T = w.time, k = kind(w, u), [a, b] = STAGGER.secs[k], until = T + w.rng.range(a, b), end = k === 'tyre' ? T + w.rng.range(STAGGER.rim[0], STAGGER.rim[1]) : until, q = x === undefined || z === undefined || dist(x, z, u.x, u.z) < 0.5 ? w.rng.range(-3.14, 3.14) : wrap(Math.atan2(x - u.x, z - u.z) - u.rot);
  u.stag = { k, t: T, until, end, cool: Math.max(T + STAGGER.cool[u.def.cls], k === 'tyre' ? end + 4 : 0), ...(x === undefined ? {} : { x, z }), side: Math.sin(q) >= 0 ? 1 : -1, front: Math.cos(q) >= 0 }; return true;
}
/** One blow has landed and the unit lived. */
export function jolt(w: World, u: Unit, took: number, by: number) { if (took < u.def.hp * STAGGER.share[u.def.cls]) return; const a = by >= 0 ? w.units.get(by) : undefined; stagger(w, u, a?.x, a?.z); }
/** A round has gone off here: whoever is close reels, and whoever has just been hurt by it knows where it came from. */
export function shock(w: World, x: number, z: number, r: number, size: string, team: Team) {
  const big = BIG.has(size); for (const u of w.list) {
    if (u.state !== 'active') continue; const s = u.stag; if (s && s.t === w.time && s.to === undefined) { if (dist(u.x, u.z, x, z) < r + u.def.radius) { s.x = x; s.z = z; } continue; }
    if (!big || (u.team === team && w.rules.friendlyFire <= 0)) continue; const n = r * STAGGER.near[u.def.cls]; if (n > 0 && dist(u.x, u.z, x, z) - u.def.radius * 0.6 < n) stagger(w, u, x, z);
  }
}

/** How fast it may move and turn just now. */
export const pace = (w: World, u: Unit) => { const s = u.stag; return !s || s.end <= w.time ? 1 : s.until <= w.time ? STAGGER.limp : u.def.beast ? 0.6 : STAGGER.pace[s.k]; };
export const rate = (w: World, u: Unit) => (reeling(w, u) ? STAGGER.rate : 1) * ((u.shaken ?? 0) > w.time ? SHAKEN.rate : 1);
export const aim = (w: World, u: Unit) => (reeling(w, u) ? STAGGER.aim : (u.shaken ?? 0) > w.time ? SHAKEN.aim : 1);

/** Where a squad runs to: away from the blow, apart from its mates, and to cover if there is any within a few steps. Never out of a circle it is standing in. */
function away(w: World, u: Unit, s: Stagger): [number, number] | null {
  if (u.post || u.script) return null; const known = s.x !== undefined && dist(s.x, s.z!, u.x, u.z) > 0.5, a0 = known ? Math.atan2(u.x - s.x!, u.z - s.z!) : 0, ring = w.points.flatMap(p => p.circles).find(c => dist(c.x, c.z, u.x, u.z) < c.r), mates = w.list.filter(q => q !== u && q.team === u.team && q.def.cls === 'inf' && q.state === 'active' && dist(q.x, q.z, u.x, u.z) < 14);
  let best: [number, number] | null = null, top = -1e9; for (let i = 0; i < 12; i++) { const a = i * 0.5236 + w.rng.range(-0.2, 0.2), j = w.rng.range(0, 0.35); for (const r of STAGGER.reach) {
    const x = u.x + Math.sin(a) * r, z = u.z + Math.cos(a) * r; if (x < 5 || z < 5 || x > SIZE - 5 || z > SIZE - 5 || !w.nav.clear(0, u.x, u.z, x, z) || !w.nav.passable(0, x, z) || (ring && dist(ring.x, ring.z, x, z) > ring.r - 1)) continue;
    let wall = false; for (const [dx, dz] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) if (w.nav.bld[cellAt(clamp(x + dx, 1, SIZE - 1), clamp(z + dz, 1, SIZE - 1))] >= 0) wall = true;
    const m = mates.reduce((d, q) => Math.min(d, dist(q.x, q.z, x, z)), 14), v = (known ? Math.cos(a - a0) : 0) + (wall || w.treeD[cellAt(x, z)] > 0 ? 1.1 : 0) + (m / 14) * 1.6 + r * 0.04 + j; if (v > top) { top = v; best = [x, z]; } } }
  return best;
}
/** Every step of a unit that is reeling, before it moves. True when this has moved it already. */
export function reel(w: World, u: Unit): boolean {
  const s = u.stag; if (!s) return false; const T = w.time;
  if (T >= s.until && !s.done) { s.done = true; if (s.to && u.path) { const e = u.path[u.path.length - 1]; w.plan(u, e[0], e[1]); } /* on with the order, from where it is now */ if (s.k === 'slew' && u.set !== undefined && !u.path) (u as { face?: number }).face = u.set; }
  if (T >= s.cool) { u.stag = undefined; return false; } if (T >= s.until) return false;
  if (s.k === 'slew' || s.k === 'wobble') { u.rot = wrap(u.rot + s.side * (s.k === 'slew' ? 0.7 : 0.35) * (1 - (T - s.t) / (s.until - s.t)) * DT); return false; }
  if (s.k !== 'dive') return false; if (s.to === undefined) s.to = away(w, u, s); if (!s.to || T > s.t + STAGGER.dash) return false;
  const d = dist(u.x, u.z, s.to[0], s.to[1]); if (d < 0.15) return false; const v = Math.min(d / DT, Math.max(5.5, u.def.speed) * 1.15), x = u.x + ((s.to[0] - u.x) / d) * v * DT, z = u.z + ((s.to[1] - u.z) / d) * v * DT; if (!w.nav.passable(0, x, z)) { s.to = null; return false; }
  u.x = x; u.z = z; u.y = w.ground(x, z); u.speed = Math.min(v, u.def.speed * 0.6); u.stillT = T; return true;
}
