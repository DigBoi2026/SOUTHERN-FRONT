// When a gun can fire again, counted down over it. One press of F is one round, so the player needs to know when the next press will do something.
import type { Ext } from '../sim/ext';
import type { Unit, World } from '../sim/world';
import { JOB, tag } from './x-tags';

/** Seconds until this gun can take another mark. 0 is now. A supply truck beside it halves what is left. */
export const nextShot = (w: World, u: Unit) => { const t = u.arty ? Math.max(0, u.arty.t - w.time) + u.artyMax : Math.max(0, u.artyCd); return t > 0 && w.resupplied(u) ? t / 2 : t; };
const left = (w: World, u: Unit) => (!u.def.arty || (u.state !== 'active' && u.state !== 'disabled') ? 0 : Math.ceil(nextShot(w, u)));

export const ext: Ext<{ shots: number }> = {
  id: 'nextshot', name: 'Next shot', blurb: 'Counts down to a gun\'s next round.',
  state: () => ({ shots: 0 }),
  sim: { on(_w, e, s) { if (e.t === 'strike') s.shots++; } },
  hud: { tag: tag('nextshot', JOB + 0.5, (w, u) => { const s = left(w, u); return s > 0 ? `Next shot in ${s} s` : ''; }) },
  probe: (_w, s) => ({ strikesCalled: s.shots }),
};
