// The last two minutes. Points for lost units come back a quarter faster, for both sides alike.
// Signs: a flare burning in each side's drop area, one call and one line of text at two minutes, a tag on knocked-out vehicles.
// The game already makes its own radio call at one minute, so this file adds only a line of text there.
import { STRETCH, type Unit, type World } from '../sim/world';
import type { Ext } from '../sim/ext';
import { GOOD, tag } from './x-tags';
interface St { called: boolean; secs: number; /** extra points brought forward, by team */ early: [number, number] }
const LAST = 120, EXTRA = 0.25;
/** Seconds to go while the rule is on, else -1. Never in sandbox or missions, or in matches too short to have an ending. */
const left = (w: World) => { const lim = w.rules.minutes * 60, t = lim - w.time; return !w.over && !w.mission && !w.rules.sandbox && lim >= 300 && t > 0 && t <= LAST ? t : -1; };
/** A knocked-out vehicle whose points are still on the way back. */
const owed = (w: World, u: Unit) => u.state === 'disabled' && left(w) > 0 && !!w.cmds[u.owner]?.pending.some(p => p.unit === u.id && p.amt > 0);
export const radio = {
  x_finalminute_two: { who: 'hq', pri: 2, own: false,
    calm: ['Two minutes to go. Replacements are coming faster now, for them as well.', 'Two minutes left. Supply is moving quicker on both sides.', 'That\'s two minutes. Reinforcements will turn around faster, theirs too.'],
    hard: ['Two minutes. Replacements are coming quicker. Theirs are too.', 'Two minutes left. Both sides get replacements quicker from here.', 'Two more minutes. If you lose something, it comes back sooner.'] },
};
export const ext: Ext<St> = {
  id: 'finalminute', name: 'Last two minutes', blurb: 'Replacements come a quarter faster for both sides in the last two minutes.',
  state: () => ({ called: false, secs: 0, early: [0, 0] }),
  sim: {
    second(w, s) {
      if (left(w) < 0) return;
      s.secs++;
      if (!s.called) { s.called = true; for (const t of [0, 1] as const) { const c = w.cmds.find(q => q.team === t); if (c) w.radio('x_finalminute_two', c.id, t, undefined, 300); } }
      // The game pays these out every tick; this adds a quarter of a second's worth on top, under the same limit.
      for (const c of w.cmds) { const k = STRETCH[w.held(c.team)] * EXTRA; for (const p of c.pending) { const a = Math.min(p.amt, p.rate * k); p.amt -= a; c.rp = Math.min(c.maxRp, c.rp + a); s.early[c.team] += a; } }
    },
  },
  view: {
    frame(v, w, _s, dt) {
      if (left(w) < 0 || !v.every('flare', 0.3, dt)) return;
      // Drop areas never move and are the same every match, so this gives nothing away.
      for (const b of w.map.bases) if (v.far(b.x, 0, b.z) < 450) v.fx('crate_flare', b.x, v.ground(b.x, b.z) + 0.3, b.z, 1.6);
    },
  },
  sound: {
    frame(a, w, _s, dt) {
      if (left(w) < 0) return;
      if ((a.mem.t = (a.mem.t ?? 0) - dt) > 0) return; a.mem.t = 1;
      // The game picks battle music for a big fight and calm for a lull. Leave the first alone, replace the second.
      if (Math.abs(w.dom) > 60) return;
      let hot = 0; for (const u of w.list) if (w.time - u.firedT < 5) hot++;
      if (hot <= 10) a.music('tension');
    },
  },
  hud: {
    draw(h, w) {
      const t = left(w); if (t < 0) return;
      const two = t > LAST - 7, one = t <= 60 && t > 55; if (!two && !one) return;
      const k = two ? LAST - t : 60 - t, end = two ? 7 : 5; h.c.globalAlpha = Math.max(0, Math.min(1, k * 2, end - k)); h.c.textAlign = 'center';
      h.text(two ? 'Two minutes left' : 'One minute left', h.top.x, h.top.y + 6, '#ece4d0', 20);
      if (two) h.text('Replacements come faster for both sides', h.top.x, h.top.y + 26, '#ece4d0', 15);
    },
    tag: tag('finalminute', GOOD, (w, u) => (owed(w, u) ? 'Points back faster' : '')),
    tip: (w, u) => (owed(w, u) ? 'Its points are coming back a quarter faster in the last two minutes' : ''),
  },
  probe: (w, s) => ({ minutesPlayed: +(w.time / 60).toFixed(1), secondsActive: s.secs, pointsEarlyUs: Math.round(s.early[0]), pointsEarlyThem: Math.round(s.early[1]) }),
};
