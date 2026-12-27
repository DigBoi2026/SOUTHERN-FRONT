// Medevac. A transport helicopter that settles beside a badly hurt friendly squad for a few seconds flies it out.
// The squad leaves the field alive, most of its cost comes back to its owner quickly, and the pilot is paid like any other lift.
// Shooting at either of them breaks it off. Giving either of them an order breaks it off too, so nobody is taken against their will.
import type { Ext } from '../sim/ext';
import { ACT, JOB, clear as free, tag, watch } from './x-tags';
import type { Unit, World } from '../sim/world';
import { UNITS } from '../sim/units';
import { DT, cellAt, clamp, dist } from '../sim/core';

const HELI = 'blackhawk', HURT = 0.3, BESIDE = 16, LOAD = 4, QUIET = 4, REST = 25, BACK = 0.85, REACH = 300;
interface Lift { h: number; s: number; /** seconds of loading done */ t: number }
interface St {
  lifts: Lift[]; /** AI pilots on their way: which squad, and when to give up */ runs: { h: number; s: number; until: number }[];
  /** helicopter id -> time its cabin is clear again */ rest: Map<number, number>; /** squad id -> leave them alone until */ skip: Map<number, number>;
  out: [number, number]; back: [number, number]; started: number; flown: number; broken: number;
}

const human = (w: World, u: Unit) => !!w.cmds[u.owner]?.human;
const wounded = (u: Unit) => u.def.cls === 'inf' && u.state === 'active' && u.hp < u.def.hp * HURT && !u.free && !u.script && u.carrier < 0 && u.bld < 0;
const boarding = (u: Unit) => u.orders[0]?.k === 'board';
const quiet = (w: World, u: Unit, sec = QUIET) => w.time - u.hitT > sec;
const room = (h: Unit) => h.cargo.length < (h.def.carry ?? 0);
const open = (w: World, x: number, z: number) => { const c = cellAt(x, z); return w.nav.bld[c] < 0 && w.treeD[c] < 0.5; };
/** Somewhere a helicopter can sit: no building or trees under it or r metres to any side. */
const clear = (w: World, x: number, z: number, r: number) => open(w, x, z) && open(w, x + r, z) && open(w, x - r, z) && open(w, x, z + r) && open(w, x, z - r);
const shelled = (w: World, h: Unit) => w.strikes.some(q => q.hostile && !q.done && q.t - w.time < 5 && dist(clamp(h.x, Math.min(q.x, q.x2), Math.max(q.x, q.x2)), clamp(h.z, Math.min(q.z, q.z2), Math.max(q.z, q.z2)), h.x, h.z) < q.r + 14);
/** An AI pilot does not pull a person's squad out of a circle it may be there to hold. */
const holding = (w: World, u: Unit) => w.points.some(p => p.circles.some(c => dist(c.x, c.z, u.x, u.z) < c.r + 4));
const allowed = (w: World, h: Unit, u: Unit) => human(w, h) || !human(w, u) || (!u.orders.length && !holding(w, u));
const taken = (s: St, id: number) => s.lifts.some(l => l.s === id) || s.runs.some(r => r.s === id);
const fit = (w: World, s: St, h: Unit) => h.state === 'active' && !h.script && h.emp <= 0 && room(h) && quiet(w, h) && (s.rest.get(h.id) ?? 0) <= w.time;

function nearest(w: World, s: St, h: Unit, reach: number, ok: (u: Unit) => boolean): Unit | undefined {
  let best: Unit | undefined, bd = reach;
  for (const u of w.list) { if (u.team !== h.team || !wounded(u) || boarding(u)) continue; const d = dist(u.x, u.z, h.x, h.z); if (d < bd && quiet(w, u) && (s.skip.get(u.id) ?? 0) <= w.time && allowed(w, h, u) && ok(u)) { bd = d; best = u; } }
  return best;
}
/** The closest clear landing spot about ten metres from the squad, on the pilot's side of them if possible. */
function spot(w: World, h: Unit, u: Unit): [number, number] | null {
  const a = Math.atan2(h.x - u.x, h.z - u.z);
  for (const k of [0, 1, -1, 2, -2, 3, -3, 4]) { const x = u.x + Math.sin(a + k * 0.785) * 10, z = u.z + Math.cos(a + k * 0.785) * 10; if (x > 12 && z > 12 && x < 628 && z < 628 && clear(w, x, z, 6)) return [x, z]; }
  return null;
}
function begin(s: St, h: Unit, u: Unit) { s.lifts.push({ h: h.id, s: u.id, t: 0 }); s.runs = s.runs.filter(r => r.h !== h.id); s.started++; }

function flyOut(w: World, s: St, h: Unit, u: Unit) {
  const q = w.cmds[u.owner], amt = u.def.cost * BACK; if (q) q.pending.push({ amt, rate: u.def.cost / 15 });
  u.orders = []; u.path = null; u.state = 'dead'; u.deadAt = w.time;
  s.rest.set(h.id, w.time + REST); s.out[u.team]++; s.back[u.team] += amt; s.flown++;
  w.award(h.owner, 42, 'transports', u.x, u.z, 'Medevac');
  // Only a person who owns the squad or the aircraft needs to hear about it.
  const c = human(w, u) ? u.owner : human(w, h) ? h.owner : -1; if (c >= 0) w.radio('x_medevac_out', c, u.team, { unit: w.unitName(u) }, 15, u.x, u.z);
  if (s.flown === 1) w.moment(`${w.cmds[h.owner]?.name ?? 'A pilot'} lands and flies a hurt ${w.unitName(u)} out`, 1);
}
const left = (l: Lift) => Math.max(1, Math.ceil(LOAD - l.t));

export const radio = {
  x_medevac_in: { who: 'pilot', pri: 1, own: true,
    calm: ['We can see your wounded. Keep them still and we\'ll come down.', 'Coming in for your hurt squad. Move them if you need them.', 'Medevac here. We\'re heading over to your wounded.'],
    hard: ['Coming for your wounded. Keep them still.', 'Medevac inbound. Wave us off if you need them.', 'We see them. On our way down.'] },
  x_medevac_out: { who: 'pilot', pri: 1, own: true,
    calm: ['Wounded are aboard. We\'ll look after them from here.', 'That\'s everyone in. Lifting now, nice and steady.', 'We\'ve got your people. Replacements are being sorted.', 'All aboard and strapped in. Heading for the hospital.'],
    hard: ['Got them. Lifting.', 'All aboard. They\'re clear now.', 'Wounded are in. We\'ll get them home.', 'That\'s everyone. Going.'] },
};

export const ext: Ext<St> = {
  id: 'medevac', name: 'Medevac', blurb: 'Transport helicopters land beside badly hurt squads and fly them out.',
  state: () => ({ lifts: [], runs: [], rest: new Map(), skip: new Map(), out: [0, 0], back: [0, 0], started: 0, flown: 0, broken: 0 }),
  sim: {
    tick(w, s) {
      if (!s.lifts.length) return;
      for (const l of [...s.lifts]) {
        const h = w.units.get(l.h), u = w.units.get(l.s);
        // AI commanders do not know about this, so their two units wait here instead of wandering off. A person's order always wins.
        if (h && !human(w, h) && h.orders.length) { h.orders = []; h.path = null; } if (u && !human(w, u) && u.orders.length && !boarding(u)) { u.orders = []; u.path = null; }
        const ok = h && u && h.state === 'active' && h.emp <= 0 && u.state === 'active' && !h.orders.length && !u.orders.length && room(h) && quiet(w, h, 1) && quiet(w, u, 1) && !shelled(w, h) && dist(h.x, h.z, u.x, u.z) < BESIDE + 6;
        if (!ok) { s.lifts = s.lifts.filter(q => q !== l); s.broken++; s.skip.set(l.s, w.time + 20); if (u && u.state === 'active' && !u.orders.length) u.path = null; continue; }
        if (Math.abs(h.speed) > 2) continue;
        h.lift = Math.min(1, h.lift + DT / 2 + DT / 2.2); // cancels the climb the engine gives an aircraft with no landing order, then settles at the usual rate
        const d = dist(h.x, h.z, u.x, u.z); if (d < 9.5) u.path = null; else if (d > 11 && !u.path && h.lift > 0.5 && (w.tick + u.id) % 10 === 0) w.plan(u, h.x, h.z); // they walk over to the door
        if (h.lift > 0.9) l.t += DT; if (l.t >= LOAD) { s.lifts = s.lifts.filter(q => q !== l); flyOut(w, s, h, u); }
      }
    },
    second(w, s) {
      for (const h of w.list) {
        if (h.def.id !== HELI || !fit(w, s, h) || s.lifts.some(l => l.h === h.id)) continue; const ai = !human(w, h), run = s.runs.find(r => r.h === h.id);
        if (run) {
          const u = w.units.get(run.s); if (!u || !wounded(u) || boarding(u) || !quiet(w, u) || !allowed(w, h, u) || w.time > run.until || h.cargo.length) { s.runs = s.runs.filter(r => r !== run); s.skip.set(run.s, w.time + 20); h.orders = []; h.path = null; continue; }
          const d = dist(h.x, h.z, u.x, u.z); if (d < BESIDE && clear(w, h.x, h.z, 4)) begin(s, h, u);
          else if (h.orders[0]?.k !== 'move' || dist(h.orders[0].x, h.orders[0].z, u.x, u.z) > BESIDE) { const p = spot(w, h, u); if (p) w.issue(h.owner, { k: 'order', ids: [h.id], o: { k: 'move', x: p[0], z: p[1] } }, false); }
          continue;
        }
        if (!h.orders.length) { const u = nearest(w, s, h, BESIDE, q => !taken(s, q.id) && !q.orders.length && Math.abs(q.speed) < 0.5); if (u && clear(w, h.x, h.z, 4) && !shelled(w, h)) { begin(s, h, u); continue; } }
        // An AI pilot with an empty cabin goes looking, but not into a fight.
        if (ai && !h.cargo.length && h.hp > h.def.hp * 0.5 && (w.tick / 20 + h.id) % 3 === 0 && !w.list.some(q => boarding(q) && q.orders[0].id === h.id)) {
          const u = nearest(w, s, h, REACH, q => !taken(s, q.id) && !w.list.some(e => e.team !== h.team && e.state !== 'dead' && e.state !== 'embarked' && w.spotted(e, h.team) && dist(e.x, e.z, q.x, q.z) < 75)), p = u && spot(w, h, u);
          if (u && p) { s.runs.push({ h: h.id, s: u.id, until: w.time + 40 }); w.issue(h.owner, { k: 'order', ids: [h.id], o: { k: 'move', x: p[0], z: p[1] } }, false); if (human(w, u)) w.radio('x_medevac_in', u.owner, u.team, undefined, 30, u.x, u.z); }
        }
      }
      if (s.runs.length) s.runs = s.runs.filter(r => { const h = w.units.get(r.h); return !!h && h.state === 'active' && quiet(w, h) && w.time < r.until + 2; });
    },
  },
  view: {
    // A pale ring where the aircraft is coming down, filling as the wounded are loaded. It is only there while it is happening.
    frame(v, w, s) {
      for (const l of s.lifts) { const h = w.units.get(l.h); if (!h || !v.see(h)) continue; const [x, , z] = v.pos(h), k = clamp(l.t / LOAD, 0, 1); v.ring(x, z, 9.5, 0.35, [0.92, 0.94, 0.86, 0.6], 1); if (k > 0) v.ring(x, z, 9.1, 9.1 * k, [0.92, 0.94, 0.86, 0.16]); }
    },
  },
  hud: {
    draw(h, w, s) { watch(h); if (h.camDist > 220) return; for (const l of s.lifts) { const a = w.units.get(l.h); if (!a || (h.team >= 0 && a.owner !== h.me && w.units.get(l.s)?.owner !== h.me) || h.sel.has(l.h) || h.sel.has(l.s)) continue; const p = h.project(a.x, w.ground(a.x, a.z), a.z); if (p.ok && free(h, p.x, p.y + 26)) h.text('Medevac', p.x, p.y + 26, '#eceed8', 12); } },
    tag: tag('medevac', t => (/^(Loading|Landing|Under fire|No room)/.test(t) ? ACT : JOB), (w, u, s) => {
      if (u.def.id !== HELI && u.def.cls !== 'inf') return ''; const l = s.lifts.find(q => q.h === u.id || q.s === u.id); if (l) return l.t > 0 ? `Loading wounded, ${left(l)} s` : 'Landing for wounded';
      if (s.runs.some(r => r.h === u.id)) return 'Flying to wounded'; if (s.runs.some(r => r.s === u.id)) return 'Medevac on its way';
      if (u.def.id !== HELI || u.orders.length || !room(u)) return ''; if ((s.rest.get(u.id) ?? 0) > w.time) return 'Wounded aboard';
      const near = w.list.find(q => q.team === u.team && wounded(q) && dist(q.x, q.z, u.x, u.z) < BESIDE); return !near ? '' : !quiet(w, near) || !quiet(w, u) ? 'Under fire, can\'t land' : !clear(w, u.x, u.z, 4) ? 'No room to land' : '';
    }),
    tip: (w, u) => (wounded(u) ? `Badly hurt. A ${u.team === 0 ? UNITS[HELI].name : UNITS[HELI].enemyName} hovering beside them can fly them out for ${Math.round(BACK * 100)}% of their cost.` : ''),
  },
  debrief: (w, team, _me, s) => (s.out[team] ? [{ title: 'Medevac', lines: [`${s.out[team] === 1 ? 'One hurt squad was' : `${s.out[team]} hurt squads were`} flown out, bringing back ${Math.round(s.back[team])} points.`], place: 'side' }] : []),
  probe: (w, s) => ({ started: s.started, flownOut: s.flown, brokenOff: s.broken, ours: s.out[0], theirs: s.out[1], pointsBack: Math.round(s.back[0] + s.back[1]), helicoptersNow: w.list.filter(u => u.def.id === HELI && u.state !== 'dead').length }),
};
