// Nothing left: when a commander's last unit goes, the music and radio stop for a few seconds and only wind is left. Then one plain line.
// Sound only. It changes nothing in the battle, so there is nothing to see on the ground.
import type { Ext } from '../sim/ext';
import type { World } from '../sim/world';
import type { SoundApi } from '../ui/exttypes';

const QUIET = 6, MOST = 2, APART = 180; // seconds of quiet, times a match, seconds between
interface St { /** per commander: quiet moments so far, when the last was, most units held since then; fewest anyone has had left of a group (for the checker) */ n: number[]; at: number[]; peak: number[]; low: number }

/** Units that can still do something. A knocked-out vehicle is not one; a unit under its parachute is. */
const standing = (w: World, c: number) => { let n = 0; for (const u of w.list) if (u.owner === c && u.state !== 'dead' && u.state !== 'disabled' && u.state !== 'leaving' && !u.def.fort) n++; return n; };

const LINES = {
  drop: { calm: ['That was your last unit. The next drop is already on its way.', 'Nobody left on the ground. Your next drop is inbound.', 'All of yours are gone. More are in the air now.'], hard: ['That was the last of them. Next drop is inbound.', 'Nobody left down there. More on the way.', 'All gone. The next lot are in the air.'] },
  wreck: { calm: ['Nothing of yours is moving. A wreck might still be recovered.', 'That was your last one running. There is still a wreck to recover.', 'All of yours are out of action. One wreck may be worth saving.'], hard: ['Nothing moving. Might be a wreck we can save.', 'That was the last one running. Still a wreck out there.', 'All out of action. One wreck might come back.'] },
  none: { calm: ['That was your last unit. Call in more when you are ready.', 'You have nobody left on the ground. Take a moment, then start again.', 'That is all of your units gone. Rebuild when you are ready.'], hard: ['That was the last of them.', 'Nobody left down there. Start again when you can.', 'All gone. We are still here when you are ready.'] },
};

/** Low wind over open ground, with a fence wire just sounding in the gusts. Twelve seconds, joined end to start. */
export const loops = {
  x_lastunit_wind: (sr: number, rnd: () => number) => {
    const n = sr * 12, j = sr, d = new Float32Array(n + j), T = Math.PI * 2; let a = 0, b = 0, c = 0;
    for (let i = 0; i < n + j; i++) {
      const t = i / sr, g = 0.55 + 0.3 * Math.sin((T * t) / 12) + 0.15 * Math.sin((T * t) / 4 + 1), k = (T * (170 + 260 * g)) / sr;
      a += (rnd() * 2 - 1 - a) * k; b += (a - b) * k; c += (b - c) * 0.02;
      d[i] = (b - c) * g * 2.4 + Math.sin(T * 311 * t + 0.8 * Math.sin((T * t) / 3)) * g * g * g * 0.022;
    }
    const o = new Float32Array(n); let p = 0;
    for (let i = 0; i < n; i++) { const f = i / j; o[i] = f < 1 ? d[i] * Math.sqrt(f) + d[n + i] * Math.sqrt(1 - f) : d[i]; p = Math.max(p, Math.abs(o[i])); }
    for (let i = 0; i < n; i++) o[i] *= 0.6 / p;
    return o;
  },
};

/** Falls quiet as soon as the player's own count goes up. */
const listen = (a: SoundApi, w: World, s: St) => {
  const n = s.n[a.me] ?? 0; if (n > (a.mem.n ?? 0) && !w.over) { a.hush(QUIET); a.mem.left = QUIET + 0.5; } a.mem.n = n;
};

export const ext: Ext<St> = {
  id: 'lastunit', name: 'Nothing left', blurb: 'Losing your last unit stops the music and radio for a few seconds.',
  state: w => ({ n: w.cmds.map(() => 0), at: w.cmds.map(() => -999), peak: w.cmds.map(() => 0), low: 99 }),
  sim: {
    second(w, s) { for (const c of w.cmds) { const n = standing(w, c.id); s.peak[c.id] = Math.max(s.peak[c.id], n); if (s.peak[c.id] > 1) s.low = Math.min(s.low, n); } },
    on(w, e, s) {
      if (e.t !== 'died' || w.over) return; const u = w.units.get(e.u), c = u?.owner ?? -1;
      // one unit lost on its own is an ordinary loss; this is for a whole group that is gone
      if (!u || u.def.fort || !(c in s.n) || s.n[c] >= MOST || s.peak[c] < 2 || w.time - s.at[c] < APART || standing(w, c)) return;
      s.n[c]++; s.at[c] = w.time; s.peak[c] = 0;
    },
  },
  sound: {
    event(a, w, e, s) { if (e.t === 'died' && a.me >= 0) listen(a, w, s); },
    frame(a, w, s, dt) {
      if (a.me < 0) return; listen(a, w, s); if (a.mem.left === undefined) return;
      a.mem.left -= dt; if (a.mem.left > 0 && !w.over) { a.loop('x_lastunit_wind', a.mem.left > 1 ? 0.5 : 0.2); return; }
      a.mem.left = undefined; a.loop('x_lastunit_wind', 0); if (w.over || standing(w, a.me)) return; // already back in it: the quiet said enough
      const k = w.cmds[a.me].incoming.length ? 'drop' : w.list.some(u => u.owner === a.me && u.state === 'disabled') ? 'wreck' : 'none', L = LINES[k][w.time > 420 || w.ruin > 0.5 ? 'hard' : 'calm'];
      a.mem.i = a.mem.i === undefined ? (Math.random() * L.length) | 0 : (a.mem.i + 1) % L.length; // never the same line twice
      a.say('Command', L[a.mem.i], 3);
    },
  },
  probe: (_, s) => ({ quietMoments: s.n.reduce((a, b) => a + b, 0), commandersEmptied: s.n.filter(q => q > 0).length, mostForOne: Math.max(...s.n), forPlayer: s.n[0], fewestLeft: s.low }),
};
