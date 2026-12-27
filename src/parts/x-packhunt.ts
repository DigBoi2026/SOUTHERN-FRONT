// Pack hunting: the commander who found a target shares a little credit when somebody else destroys it.
// World.kill already pays (1) everyone who did damage and (2) ONE nearby scout-type unit, whether or not it saw anything.
// Missing, and added here: the unit or drone that really found the target, of any type, if its commander got neither of those.
import type { Ext } from '../sim/ext';
import { GOOD, tag } from './x-tags';
import type { Unit, World } from '../sim/world';
import { dist } from '../sim/core';

/** Credit lasts this many seconds after the finder last saw the target. */
const KEEP = 8;
/** seconds the line to the target stays on the ground */
const SHOW = 2.6;
/** who found a target: unit (-1 for a drone), its commander, when they last had eyes on it */
interface Find { u: number; c: number; t: number }
interface St {
  found: Map<number, Find>; /** knocked out and already paid for, so finishing the wreck pays nothing */ wrecks: Set<number>;
  /** the game's own spotting assists this tick, so nobody is paid twice */ paid: { c: number; x: number; z: number; t: number }[];
  /** per commander: shared kills paid here, the game's own assists, and score paid here */ mine: number[]; game: number[]; score: number[];
  /** the last few, for the line on the ground */ last: { c: number; u: number; x: number; z: number; t: number }[]; skipped: number;
}

/** The game does not record who saw what, so this repeats its sight rule for one pair of units. */
function sees(w: World, a: Unit, b: Unit, mul: number): boolean {
  if ((a.state !== 'active' && a.state !== 'garrison') || a.emp > 0) return false;
  const mast = (a.buffs.detect ?? 0) > w.time, d = dist(a.x, a.z, b.x, b.z), fired = w.time - b.firedT < 3; let r = a.def.sight * mul * (mast ? 1.7 : 1);
  if (b.def.cls === 'air') r *= 1.25; else if (fired) r *= 1.15; else if (b.cover === 'building' || (b.cover === 'trees' && b.def.cls === 'inf')) r *= mast ? 1 : a.def.reveal ?? 0.32; else if (b.cover === 'trees') r *= 0.75;
  return d < 14 || (d <= r && (b.def.cls === 'air' || w.los(a, b)));
}
function look(w: World, b: Unit, s: St) {
  if (b.seenT <= w.time) return; const mul = w.sightMul(), old = s.found.get(b.id);
  if (old) { const a = w.units.get(old.u); if (a && sees(w, a, b, mul)) { old.t = w.time; return; } if (w.time - old.t < KEEP) return; }
  let best: Unit | undefined, far = 1e9; for (const a of w.list) { if (a.team === b.team || a.owner < 0 || a.def.fort) continue; const d = dist(a.x, a.z, b.x, b.z); if (d < far && sees(w, a, b, mul)) { best = a; far = d; } }
  if (best) { s.found.set(b.id, { u: best.id, c: best.owner, t: w.time }); return; }
  const z = w.zones.find(q => q.kind === 'drone' && q.team !== b.team && q.owner >= 0 && dist(q.x, q.z, b.x, b.z) < q.r); if (z) s.found.set(b.id, { u: -1, c: z.owner, t: w.time });
}
/** This unit has eyes on something a teammate is shooting and its own commander is not. */
const calling = (w: World, u: Unit, s: St) => w.list.some(b => { if (b.team === u.team || b.state === 'dead' || b.state === 'disabled' || b.seenT <= w.time || w.time - b.hitT > 4) return false; const f = s.found.get(b.id); return !!f && f.u === u.id && w.time - f.t < 1.2 && b.dmgBy.size > 0 && !b.dmgBy.has(u.owner); });
const times = (n: number) => (n === 1 ? 'one kill' : `${n} kills`);

export const ext: Ext<St> = {
  id: 'packhunt', name: 'Shared kills', blurb: 'Find a target and you share the credit when a teammate destroys it.',
  state: w => ({ found: new Map(), wrecks: new Set(), paid: [], mine: w.cmds.map(() => 0), game: w.cmds.map(() => 0), score: w.cmds.map(() => 0), last: [], skipped: 0 }),
  sim: {
    tick(w, s) { for (const b of w.list) if ((w.tick + b.id) % 10 === 0 && !b.def.fort && (b.state === 'active' || b.state === 'garrison')) look(w, b, s); },
    on(w, e, s) {
      if (e.t === 'points') { if (e.why === 'Spotting assist') { s.game[e.c]++; if (s.paid.length && s.paid[0].t !== w.time) s.paid = []; s.paid.push({ c: e.c, x: e.x, z: e.z, t: w.time }); } return; }
      if (e.t === 'recovered') { s.wrecks.delete(e.u); return; }
      if (e.t !== 'died') return;
      const f = s.found.get(e.u), u = w.units.get(e.u), again = s.wrecks.has(e.u); s.found.delete(e.u); if (e.how === 'wreck') s.wrecks.add(e.u); else s.wrecks.delete(e.u);
      if (!u || !f || again || w.time - f.t > KEEP || !u.dmgBy.size) return;
      // Under 80 points the game pays its assist without saying to whom, so leave those alone.
      const val = u.def.cost * (u.free ? 0.5 : 1); if (val < 80) return;
      if (u.dmgBy.has(f.c) || s.paid.some(p => p.t === w.time && p.c === f.c && p.x === u.x && p.z === u.z)) { s.skipped++; return; }
      const n = Math.min(20, Math.max(4, val / 40)); w.award(f.c, n, 'spots', u.x, u.z, 'Shared kill'); s.mine[f.c]++; s.score[f.c] += n;
      s.last.push({ c: f.c, u: f.u, x: u.x, z: u.z, t: w.time }); if (s.last.length > 6) s.last.shift();
    },
  },
  view: {
    // A thin dashed line from your unit to what it found, only for your own shared kills, gone in under three seconds.
    frame(v, w, s) { if (v.team < 0) return; for (const l of s.last) { const k = 1 - (w.time - l.t) / SHOW; if (k <= 0) continue; const c = w.cmds[l.c], a = w.units.get(l.u); if (!c?.human || c.team !== v.team) continue; const col: [number, number, number, number] = [0.62, 0.86, 0.74, 0.7 * Math.min(1, k * 2)]; v.ring(l.x, l.z, 6, 0.5, col); if (a && a.state !== 'dead' && a.state !== 'embarked') { const [x, , z] = v.pos(a), d = dist(x, z, l.x, l.z); if (d > 14) v.line(x + ((l.x - x) / d) * 6, z + ((l.z - z) / d) * 6, l.x - ((l.x - x) / d) * 6, l.z - ((l.z - z) / d) * 6, 0.3, col, 3); } } },
  },
  hud: { tag: tag('packhunt', GOOD, (w, u, s) => (u.owner >= 0 && calling(w, u, s) ? 'Spotting targets' : '')) },
  debrief(w, team, me, s) {
    const side = w.cmds.filter(c => c.team === team), all = side.reduce((a, c) => a + s.mine[c.id] + s.game[c.id], 0); if (!all) return [];
    const lines: string[] = [], own = me >= 0 ? s.mine[me] + s.game[me] : 0, top = side.reduce((a, c) => (s.mine[c.id] + s.game[c.id] > s.mine[a.id] + s.game[a.id] ? c : a));
    if (own) lines.push(`You shared in ${times(own)} as a spotter${s.mine[me] ? `, ${s.mine[me] === own ? (own === 1 ? 'because you' : 'all because you') : `${s.mine[me]} because you`} found the target` : ''}.`);
    lines.push(`Spotters on our side shared in ${times(all)}.${top.id !== me ? ` ${top.name} had the most, with ${s.mine[top.id] + s.game[top.id]}.` : ' Nobody had more than you.'}`);
    return [{ title: 'Shared kills', lines, place: 'side' }];
  },
  probe: (w, s) => ({ sharedKills: s.mine.reduce((a, b) => a + b, 0), gameAssists: s.game.reduce((a, b) => a + b, 0), alreadyPaid: s.skipped, scorePaid: Math.round(s.score.reduce((a, b) => a + b, 0)), pctOfAllScore: +((100 * s.score.reduce((a, b) => a + b, 0)) / Math.max(1, w.cmds.reduce((a, c) => a + c.s.score, 0))).toFixed(2), mostByOne: Math.max(...s.mine), allKills: w.cmds.reduce((a, c) => a + c.s.kills, 0) }),
};
