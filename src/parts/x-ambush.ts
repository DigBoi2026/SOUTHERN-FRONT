// Ambush. A squad that has held its fire for 10 s, and is lying still and unseen in trees or a building, gets one opening volley that hits 80 % harder and straighter for about 2 s.
// Then it is spent until the squad has gone quiet and out of sight again. Same rule for both sides, nothing to press.
// What the player sees: a broken straw-coloured outline and soldiers lying flat (own side only), then a kick of dust and dead leaves and one word when it goes off.
// Nothing here is drawn or written about an enemy that the player cannot already see. No green: in this country the bush is straw, bark and bone.
import type { Ext } from '../sim/ext';
import { BAD, GOOD, clear, first, tag, watch } from './x-tags';
import type { Unit, World } from '../sim/world';
import type { Emitter } from '../render/fxtypes';

/** seconds without firing, out of enemy sight, and settled in the cover */
const QUIET = 10, UNSEEN = 3, SETTLE = 2, BONUS = 1.8, STEADY = 1.2, /** a squad settled in cover that has not fired is noticed from this much closer */ HUSH = 0.72, STILL = 5, WORD = 2.4;
interface St {
  /** unit id: time it settled in cover */ since: Map<number, number>;
  /** unit id: damage dealt so far, kept while its ambush is set */ ready: Map<number, number>;
  /** unit id: the volley now being fired */ open: Map<number, { t0: number; end: number; from: number }>;
  /** unit id: until when it counts as caught in one */ caught: Map<number, number>;
  set: [number, number]; sprung: [number, number]; kills: [number, number]; indoors: number; hits: number; dealt: number;
}
const placed = (u: Unit) => u.def.cls === 'inf' && !u.def.fort && (u.state === 'garrison' || (u.state === 'active' && u.cover === 'trees' && Math.abs(u.speed) < 0.5));
/** Set and still unnoticed. Being seen spoils it at once, not at the next one-second check. */
const isSet = (w: World, u: Unit, s: St) => s.ready.has(u.id) && u.seenT <= w.time && placed(u);
const isOpen = (w: World, u: Unit, s: St) => w.time < (s.open.get(u.id)?.end ?? -1);
/** Seconds until the ambush is set. */
const wait = (w: World, u: Unit, s: St) => Math.max(u.firedT + QUIET, u.seenT + UNSEEN, (s.since.get(u.id) ?? w.time) + SETTLE) - w.time;
/** A missile fired in the volley has to be allowed to arrive. */
const lasts = (u: Unit) => (u.def.weapons.some(q => q.kind === 'missile') ? 2.4 : 2);

const STRAW = 0xb79a66, BONE = 0xcdbf9e, BARK = 0x5b4129, LEAF = 0x94703f;
export const fx: Record<string, Emitter[]> = {
  // Muzzle blast through dry scrub: dust pushed out low, dead leaves thrown forward and fluttering down.
  x_ambush_trees: [
    { sprite: 'dust', n: 7, life: [0.8, 1.7], size: [0.5, 2.2], speed: [4, 10], dir: 'fwd', spread: 0.4, drag: 3, wind: 0.5, radius: 2.4, height: 0.7, color: [[0, STRAW, 0.2], [0.08, STRAW, 0.7], [0.45, BONE, 0.4], [1, BONE, 0]] },
    { sprite: 'debris', n: 7, life: [1, 2], size: [0.13, 0.13], speed: [4, 9], dir: 'fwd', spread: 0.6, drag: 2.2, wind: 0.5, grav: 4, spin: 7, radius: 2.4, height: 1.1, color: [[0, LEAF, 1], [0.8, BARK, 1], [1, BARK, 0]] },
  ],
  // The same from a window: plaster dust, no leaves.
  x_ambush_window: [
    { sprite: 'dust', n: 7, life: [0.7, 1.5], size: [0.4, 1.7], speed: [5, 11], dir: 'fwd', spread: 0.3, drag: 3.2, wind: 0.5, radius: 1.2, color: [[0, BONE, 0.2], [0.08, BONE, 0.7], [0.45, BONE, 0.4], [1, BONE, 0]] },
  ],
};

export const ext: Ext<St> = {
  id: 'ambush', name: 'Ambush', blurb: 'Squads lying still in cover are hard to spot. Their first volley hits far harder.',
  state: () => ({ since: new Map(), ready: new Map(), open: new Map(), caught: new Map(), set: [0, 0], sprung: [0, 0], kills: [0, 0], indoors: 0, hits: 0, dealt: 0 }),
  sim: {
    second(w, s) {
      for (const u of w.list) {
        if (u.def.cls !== 'inf') continue;
        const id = u.id, o = s.open.get(id);
        if (o && w.time >= o.end) { s.dealt += u.dealt - o.from; s.open.delete(id); }
        if (!placed(u)) { s.since.delete(id); s.ready.delete(id); continue; }
        if (w.time - u.firedT < 0.02) continue; // opened up this very tick: the shot event is still to come
        if (!s.since.has(id)) s.since.set(id, w.time);
        if (wait(w, u, s) > 0) s.ready.delete(id); else if (!s.ready.has(id)) { s.ready.set(id, u.dealt); s.set[u.team]++; }
      }
      for (const [id, t] of s.caught) if (t < w.time) s.caught.delete(id);
      for (const id of [...s.open.keys()]) if (!w.units.has(id)) s.open.delete(id);
    },
    on(w, e, s) {
      if (e.t === 'shot') {
        const u = w.units.get(e.u); if (!u || u.def.cls !== 'inf') return;
        if (s.ready.has(u.id)) {
          if (isSet(w, u, s)) { s.open.set(u.id, { t0: w.time, end: w.time + lasts(u), from: s.ready.get(u.id)! }); s.sprung[u.team]++; if (u.state === 'garrison') s.indoors++; }
          s.ready.delete(u.id);
        }
        if (e.hit && isOpen(w, u, s)) { s.hits++; s.caught.set(e.tgt, w.time + 3); }
      } else if (e.t === 'died') {
        const k = w.units.get(e.by); if (k && s.open.has(k.id) && s.caught.has(e.u)) s.kills[k.team]++;
        s.since.delete(e.u); s.ready.delete(e.u);
      }
    },
    seen(w, u, s) { return placed(u) && w.time - u.firedT > STILL && w.time - (s.since.get(u.id) ?? w.time) > SETTLE ? HUSH : 1; },
    accuracy: (w, u, _t, s) => (u.def.cls === 'inf' && (isOpen(w, u, s) || isSet(w, u, s)) ? STEADY : 1),
    // The first round lands before its event is delivered, so a squad still marked as set and firing this tick counts too. Mines and blasts never do.
    damage(w, u, by, area, s) { return !area && by && by.team !== u.team && by.def.cls === 'inf' && (isOpen(w, by, s) || (w.time - by.firedT < 0.02 && isSet(w, by, s))) ? BONUS : 1; },
  },
  view: {
    init(v) { v.mem.done = new Map<number, number>(); v.mem.flat = new Set<number>(); },
    frame(v, w, s) {
      const done = v.mem.done as Map<number, number>, flat = v.mem.flat as Set<number>;
      for (const id of flat) { const u = w.units.get(id); if (u && isSet(w, u, s)) continue; flat.delete(id); for (const m of v.visual(id)?.men ?? []) if (m.pose === 'prone') m.pose = ''; }
      const size = (u: Unit) => { const b = u.state === 'garrison' ? w.buildings[u.bld] : undefined; return b ? Math.hypot(b.w, b.d) / 2 + 1 : 6; };
      for (const id of s.ready.keys()) {
        const u = w.units.get(id); if (!u || !(v.team < 0 || u.team === v.team) || !isSet(w, u, s)) continue;
        const [x, y, z] = v.pos(u); if (v.far(x, y, z) > 200) continue;
        v.ring(x, z, size(u), 0.35, [0.8, 0.64, 0.4, 0.34], 2.6);
        if (u.state === 'active') { flat.add(id); for (const m of v.visual(id)?.men ?? []) m.pose = 'prone'; }
      }
      for (const [id, o] of s.open) {
        const u = w.units.get(id); if (!u || u.state === 'dead' || !v.see(u)) continue;
        const [x, y, z] = v.pos(u), k = 1 - (w.time - o.t0) / (o.end - o.t0); if (k <= 0) continue;
        v.ring(x, z, size(u), 0.6, [1, 0.8, 0.48, 0.25 + 0.6 * k], 2.6);
        if (done.get(id) === o.t0) continue;
        done.set(id, o.t0); if (v.far(x, y, z) > 260) continue;
        const t = w.units.get(u.tgt.find(q => q !== null) ?? -1), a = t ? Math.atan2(t.x - x, t.z - z) : u.rot, d: [number, number, number] = [Math.sin(a), 0.12, Math.cos(a)], out = u.state === 'garrison' ? Math.min(w.buildings[u.bld].w, w.buildings[u.bld].d) / 2 : 1.5;
        v.fx(u.state === 'garrison' ? 'x_ambush_window' : 'x_ambush_trees', x + d[0] * out, u.state === 'garrison' ? w.eye(u) : y, z + d[2] * out, 1, d);
      }
    },
  },
  hud: {
    draw(h, w, s) {
      watch(h); if (h.team < 0 || (!s.open.size && !s.caught.size)) return;
      // One word over one of your own squads, the first time in a battle. After that the ring and the dust say it, and a unit selected alone says it in its tag.
      const say = (u: Unit, t: string, c: string) => { if (h.sel.has(u.id) || u.state === 'dead' || u.state === 'embarked') return; const b = u.state === 'garrison' ? w.buildings[u.bld] : undefined, p = h.project(u.x, b ? w.ground(u.x, u.z) + b.h + 3 + b.occ.indexOf(u.id) * h.camDist * 0.055 : u.y + (u.def.cls === 'inf' ? 3.2 : u.def.cls === 'air' ? 4 : 4.4), u.z); if (p.ok && clear(h, p.x, p.y + 13)) h.text(t, p.x, p.y + 13, c, 14); };
      for (const [id, o] of s.open) { const u = w.units.get(id); if (u && w.time - o.t0 < WORD && u.owner === h.me && first(w, 'sprung', u)) say(u, 'Ambush sprung', '#e8cf9c'); }
      for (const [id, t] of s.caught) { const u = w.units.get(id); if (u && t > w.time && u.owner === h.me && first(w, 'caught', u)) say(u, 'Caught in ambush', '#f0a070'); }
    },
    tip(w, u, s) {
      if (isSet(w, u, s)) return 'In ambush: first volley hits 80% harder';
      if (!placed(u)) return '';
      const left = Math.ceil(wait(w, u, s)); return left > 0 ? `Hiding: ambush set in ${left} s` : '';
    },
    tag: tag('ambush', t => (t === 'Caught in ambush' ? BAD : GOOD), (w, u, s) => (isOpen(w, u, s) ? 'Opening volley' : isSet(w, u, s) ? 'In ambush' : (s.caught.get(u.id) ?? -1) > w.time ? 'Caught in ambush' : '')),
  },
  debrief(w, team, me, s) {
    const a = s.sprung[team], b = s.sprung[1 - team]; if (!a && !b) return [];
    const n = (k: number) => (k === 1 ? '1 ambush' : `${k || 'no'} ambushes`), g = (k: number) => (k ? `, ${k} unit${k === 1 ? '' : 's'} destroyed in the first volley` : '');
    return [{ title: 'Ambushes', lines: [`We sprang ${n(a)}${g(s.kills[team])}.`, `They sprang ${n(b)}${g(s.kills[1 - team])}.`], place: 'side' }];
  },
  probe: (w, s) => ({ set0: s.set[0], set1: s.set[1], sprung0: s.sprung[0], sprung1: s.sprung[1], fromBuildings: s.indoors, hits: s.hits, killsInVolley: s.kills[0] + s.kills[1], damagePerVolley: Math.round(s.dealt / Math.max(1, s.sprung[0] + s.sprung[1])) }),
};
