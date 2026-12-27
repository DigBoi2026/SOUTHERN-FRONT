// The words over a unit, shared by every feature that has some. Not a feature itself: it has no rule and no `ext`, so nothing loads it as one.
// One word at a time, the most useful first. Trouble the player can act on always shows. Anything passive shows only when that unit is the only one
// selected, or for a moment the first time it happens in a battle. Screen side only: nothing here is read by the simulation.
import type { Unit, World } from '../sim/world';
import type { HudApi } from '../ui/exttypes';

/** what a word is worth. ACT: do something now. JOB: work in progress. BAD: something is hurting it. GOOD: something is helping it. */
export const ACT = 4, JOB = 3, BAD = 2, GOOD = 1;
/** seconds a first showing lasts, and the least time between two of them, so a first fight is not a string of new words */
const FIRST = 2.5, GAP = 15;

type Say = (w: World, u: Unit, s: any) => string;
type Worth = number | ((text: string) => number);
const TAGS = new Map<string, { say: Say; worth: Worth }>();
interface Look { sel: ReadonlySet<number>; first: Map<string, { u: number; t: number }>; last: number }
const LOOK = new WeakMap<World, Look>();
const look = (w: World) => LOOK.get(w);

/** Call at the top of hud.draw: tags are asked for without the selection, so it is remembered here. */
export function watch(h: HudApi) { const l = LOOK.get(h.world); if (l) l.sel = h.sel; else LOOK.set(h.world, { sel: h.sel, first: new Map(), last: -GAP }); }
/** the only unit selected */
export const alone = (h: HudApi, id: number) => h.sel.size === 1 && h.sel.has(id);

/** True for a moment the first time `id` happens in a battle, for the one unit it happened to. */
export function first(w: World, id: string, u: Unit): boolean {
  const l = look(w); if (!l) return false; const f = l.first.get(id); if (f) return f.u === u.id && w.time - f.t < FIRST;
  if (w.time - l.last < GAP) return false; l.last = w.time; l.first.set(id, { u: u.id, t: w.time }); return true;
}

let memo: { w: World; u: number; t: number; id: string; worth: number } | null = null;
function best(w: World, u: Unit) {
  if (memo && memo.w === w && memo.u === u.id && memo.t === w.tick) return memo;
  let id = '', worth = 0;
  for (const x of w.xr) { const q = TAGS.get(x.e.id); if (!q) continue; let t = ''; try { t = q.say(w, u, x.s); } catch { /* the owner's own call reports it */ } if (!t) continue; const k = typeof q.worth === 'number' ? q.worth : q.worth(t); if (k > worth) { worth = k; id = x.e.id; } }
  return (memo = { w, u: u.id, t: w.tick, id, worth });
}

/** Wraps a feature's hud.tag, so that only the best word for a unit is shown and passive ones keep quiet in a group. */
export function tag<S>(id: string, worth: Worth, say: (w: World, u: Unit, s: S) => string): (w: World, u: Unit, s: S) => string {
  TAGS.set(id, { say: say as Say, worth });
  return (w, u, s) => {
    const t = say(w, u, s); if (!t) return ''; const b = best(w, u); if (b.id !== id) return ''; if (b.worth >= ACT) return t;
    if (w.pulling(u)) return ''; // the game is already saying 'Pulling back'
    const l = look(w); if (!l) return t;
    if (l.sel.size === 1 && l.sel.has(u.id)) { if (!l.first.has(id)) l.first.set(id, { u: u.id, t: w.time }); return t; }
    return first(w, id, u) ? t : '';
  };
}

interface Box { x0: number; x1: number; y0: number; y1: number }
let boxes: Box[] = [], boxT = -1;
/** False where a subtitle or a warning is being read, so words on the field never run through it. */
export function clear(h: HudApi, x: number, y: number): boolean {
  if (typeof document === 'undefined') return true;
  if (Math.abs(h.now - boxT) > 0.15) { // measured a few times a second, wherever the HUD has put them
    boxT = h.now; boxes = []; const k = h.W / innerWidth;
    for (const id of ['h-sub', 'h-warn']) { const e = document.getElementById(id); if (!e?.textContent) continue; const r = e.getBoundingClientRect(); boxes.push({ x0: r.left * k - 60, x1: r.right * k + 60, y0: r.top * k - 10, y1: r.bottom * k + 10 }); }
  }
  return !boxes.some(b => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1);
}
