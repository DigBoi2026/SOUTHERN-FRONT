// Roll call. After a nuclear strike, once the noise fades, Command asks for a few call signs on the net. Some answer. Some do not.
// Every name belongs to a real unit that was near the strike, and whether it answers is decided by whether it is alive at that moment.
// Nothing here changes the fight. Once a match for each side, no score, and nothing left behind on the after-battle screen.
import { dist, type Rng } from '../sim/core';
import type { Unit, World } from '../sim/world';
import type { Ext } from '../sim/ext';

interface Name { id: number; c: string; x: number; z: number; d: number; lost: boolean; /** sent home by its commander, so nobody should be asked about it */ left: boolean }
interface Line { t: number; who: string; text: string; /** seconds of dead air after this moment instead of a line */ hush: number }
interface Side { phase: 'wait' | 'listen' | 'call' | 'done'; t0: number; x: number; z: number; near: Name[]; ask: Name[]; i: number; step: number; due: number; out: Line[]; /** the name on the net now */ on: Name | null; onT: number; used: string[]; answered: number; silent: number }
interface St { sides: [Side, Side]; wrecks: Record<number, number>; loudT: number; nukes: number }

const NUM = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
/** call sign words by side, then infantry, light vehicles, heavy vehicles, aircraft */
const WORD = [['Banksia', 'Wattle', 'Ironbark', 'Plover'], ['Harrow', 'Lantern', 'Anvil', 'Vesper']];
const ASK = ['{c}, Command. Radio check.', '{c}, this is Command. Are you there?', '{c}. Whenever you\'re ready.', 'Command for {c}. Come in, please.', '{c}, Command. Just say your call sign.', '{c}, {c}. Do you hear me?'];
const NOTHING = ['Nothing heard, {c}.', 'No answer from {c}.', '{c}, I can\'t hear you. If you can hear me, stay put.', 'Nothing from {c}. I\'ll leave the channel open.', 'All right, {c}. I\'ll keep listening.'];
const CLOSE = ['That\'s who I had down for that area. Command listening.', 'Thank you. I\'ll be here if anyone else comes up.', 'All right. Channel stays open.', 'That\'s my list. Look out for each other.', 'Okay. Back to it, when you can.'];
const SAY: Record<'well' | 'hurt' | 'afoot' | 'hot' | 'air' | 'inside', string[]> = {
  well: ['{c}. Here. We\'re here.', 'Yeah. {c}. We hear you.', '{c}, still here. My ears are ringing.', 'Sorry. Couldn\'t find the handset. {c}, we\'re here.', '{c}. Good to hear a voice.'],
  hurt: ['{c}. We\'re here. We\'ve taken some damage.', '{c}. Not great. But we\'re here.', 'Here. {c}. Keep talking, would you.', '{c}. We could use some help, when there is any.'],
  afoot: ['{c}. The vehicle\'s finished. We\'re out of it.', '{c}. It won\'t start. We\'re sitting beside it.', 'Yeah, {c}. We had to get out. We\'re here.'],
  hot: ['{c}. Here. We\'re still on the bad ground.', '{c}. We\'re inside the marked area. Can we move?'],
  air: ['{c}. Still flying. Can\'t see much below us.', '{c}, airborne. We hear you.'],
  inside: ['{c}. We\'re indoors. The walls held.', '{c}. In a building. We\'re here.'],
};

const side = (): Side => ({ phase: 'wait', t0: 0, x: 0, z: 0, near: [], ask: [], i: 0, step: 0, due: 0, out: [], on: null, onT: -99, used: [], answered: 0, silent: 0 });
/** A line not yet used in this roll call */
const pick = (o: Side, L: string[], c: string, r: Rng) => { const k = r.int(L.length); let t = L[k]; for (let i = 0; i < L.length; i++) { const q = L[(k + i) % L.length]; if (!o.used.includes(q)) { t = q; break; } } o.used.push(t); return t.replace(/\{c\}/g, c); };
const answer = (w: World, u: Unit): keyof typeof SAY => {
  if (u.state === 'disabled') return 'afoot'; if (w.zones.some(z => z.kind === 'rad' && dist(u.x, u.z, z.x, z.z) < z.r)) return 'hot';
  if (u.hp < u.def.hp * 0.5) return 'hurt'; if (u.def.cls === 'air' && u.lift > 0.5) return 'air'; return u.state === 'garrison' ? 'inside' : 'well';
};
/** keep each name true: where it is, whether it is still with us */
const refresh = (w: World, n: Name) => { if (n.lost || n.left) return; const u = w.units.get(n.id); if (!u) { n.left = true; return; } n.x = u.x; n.z = u.z; if (u.state === 'dead') { if (u.hp <= 0) n.lost = true; else n.left = true; } };

/** choose three or four names, near the strike first, and always an answer before the first silence if there is one to be had */
function choose(o: Side, r: Rng): boolean {
  const lost = o.near.filter(n => n.lost), here = o.near.filter(n => !n.lost && !n.left); if (!lost.length || !here.length) return false;
  const most = 3 + (r.chance(0.4) ? 1 : 0), L = lost.slice(0, 2), H = here.slice(0, Math.min(2, most - L.length)); o.ask = [H.shift()!];
  const rest = [...L, ...H]; while (rest.length) o.ask.push(rest.splice(r.int(rest.length), 1)[0]);
  const seen: string[] = []; for (const n of o.ask) { let k = n.id % 9; while (seen.includes(n.c + ' ' + NUM[k])) k = (k + 1) % 9; n.c += ' ' + NUM[k]; seen.push(n.c); }
  return true;
}

function advance(w: World, s: St, o: Side, r: Rng) {
  for (const n of o.near) refresh(w, n);
  if (w.strikes.some(q => q.kind === 'nuke' && !q.done)) { o.on = null; if (o.phase === 'listen') { o.phase = 'wait'; o.near = []; } else o.phase = 'done'; return; } // another one is coming: get off the net
  if (o.phase === 'listen') {
    const since = w.time - o.t0; if (since < 16 || (since < 30 && w.time - s.loudT < 4)) return;
    if (!choose(o, r)) { o.phase = 'wait'; o.near = []; return; } o.phase = 'call'; o.due = w.time;
  }
  if (w.time < o.due) return; const say = (who: string, text: string, next: number, hush = 0) => { o.out.push({ t: w.time, who, text, hush }); o.due = w.time + next; };
  while (o.i < o.ask.length && o.step === 0 && o.ask[o.i].left) o.i++;
  const n = o.ask[o.i]; if (!n) { say('Command', pick(o, CLOSE, '', r), 0); o.phase = 'done'; o.on = null; return; }
  if (o.step === 0) { o.on = n; o.onT = w.time; say('Command', pick(o, ASK, n.c, r), 4); o.step = 1; return; }
  if (o.step === 1) {
    const u = w.units.get(n.id); if (u && !n.lost && !n.left) { say(n.c, pick(o, SAY[answer(w, u)], n.c, r), 5); o.answered++; o.i++; o.step = 0; return; }
    if (n.left) { o.i++; o.step = 0; return; } say('', '', 4, 3); o.step = 2; return;
  }
  say('Command', pick(o, NOTHING, n.c, r), 5); o.silent++; o.i++; o.step = 0;
}

export const ext: Ext<St> = {
  id: 'rollcall', name: 'Roll call', blurb: 'After a nuclear strike, Command calls the units that were near it.',
  state: () => ({ sides: [side(), side()], wrecks: {}, loudT: -99, nukes: 0 }),
  sim: {
    on(w, e, s) {
      if (w.mission) return; // the story has its own words for this
      if (e.t === 'died') { if (e.how === 'wreck') s.wrecks[e.u] = w.time; return; }
      if (e.t === 'recovered') { delete s.wrecks[e.u]; return; }
      if (e.t !== 'boom') return;
      if (e.size === 'bomb' || e.size === 'arty') { for (const o of s.sides) if (o.phase === 'listen' && dist(e.x, e.z, o.x, o.z) < 170) s.loudT = w.time; }
      if (e.size !== 'nuke') return; s.nukes++;
      for (const T of [0, 1] as const) {
        const o = s.sides[T]; if (o.phase !== 'wait') continue;
        for (const u of w.list) {
          if (u.team !== T || u.def.fort) continue; const d = dist(u.x, u.z, e.x, e.z); if (d > 260) continue; const dead = u.state === 'dead';
          if (dead && (u.hp > 0 || w.time - u.deadAt > 0.12 || d > 135 || (s.wrecks[u.id] ?? w.time) < w.time - 0.12)) continue; // gone before this, or an empty wreck
          const k = u.def.cls === 'inf' ? 0 : u.def.cls === 'air' ? 3 : u.def.cls === 'heavy' ? 2 : 1; o.near.push({ id: u.id, c: WORD[T][k], x: u.x, z: u.z, d, lost: dead, left: false });
        }
        if (!o.near.some(n => n.lost)) { o.near = []; continue; } // nobody of ours was caught: nothing to ask
        o.near.sort((a, b) => a.d - b.d || a.id - b.id); o.phase = 'listen'; o.t0 = w.time; o.x = e.x; o.z = e.z;
      }
    },
    second(w, s, r) { if (w.over) return; for (const o of s.sides) if (o.phase === 'listen' || o.phase === 'call') advance(w, s, o, r); },
  },
  sound: {
    frame(a, w, s) {
      if (a.team !== 0 && a.team !== 1) return; const L = s.sides[a.team].out; let i: number = a.mem.i ?? 0;
      for (; i < L.length; i++) { const l = L[i]; if (w.time - l.t > 6) continue; // a replay that jumped ahead
        if (!l.hush) a.say(l.who, l.text, 3); else if (!w.strikes.some(q => q.hostile && !q.done)) a.hush(l.hush); } // leave the gap empty, unless a warning may be needed
      a.mem.i = i;
    },
  },
  hud: {
    /** the call sign, small, by the unit being asked for: beside it if it is alive, where it was if it is not */
    draw(h, w, s) {
      if (h.team !== 0 && h.team !== 1) return; const o = s.sides[h.team], n = o.on; if (!n) return; const t = w.time - o.onT, k = Math.min(1, t / 0.6, (9 - t) / 1.5); if (k <= 0) return;
      const u = w.units.get(n.id), live = u && u.state !== 'dead', x = live ? u.x : n.x, z = live ? u.z : n.z, p = h.project(x, live ? u.y : w.ground(x, z), z); if (!p.ok) return;
      h.c.save(); h.c.globalAlpha = k * 0.9; h.text(n.c, p.x, p.y + 26, '#e9e2d0', 12); h.c.restore();
    },
  },
  probe: (_w, s) => ({ nukes: s.nukes, rollCalls: s.sides.filter(o => o.ask.length > 0).length, finished: s.sides.filter(o => o.phase === 'done').length, answered: s.sides[0].answered + s.sides[1].answered, silent: s.sides[0].silent + s.sides[1].silent, lines: s.sides[0].out.length + s.sides[1].out.length }),
};
