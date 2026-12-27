// Infantry and armour side by side cover each other. A squad on foot watches the blind side, so enemy infantry missiles hurt the vehicle less; the hull stops part of the direct fire at the squad.
// One partner is enough and more add nothing. When it blunts a hit, a ring marks the unit it helped and a dashed line runs to the partner that did it.
import { dist } from '../sim/core';
import type { Ext } from '../sim/ext';
import { GOOD, tag } from './x-tags';
import type { Unit, World } from '../sim/world';
/** metres between centres to pair up, and to stay paired */ const NEAR = 18, KEEP = 24, CUT = 0.85, SHOW = 4;
interface St { /** squad id -> vehicle id */ squad: Map<number, number>; /** vehicle id -> one squad id */ hull: Map<number, number>; /** squad id -> vehicle it was beside a second ago */ maybe: Map<number, number>; /** unit id -> when this last helped it */ help: Map<number, number>; pairs: number; secs: number; missiles: number; /** all infantry missile hits on armour, for the probe */ fired: number; shots: number }
const foot = (u: Unit) => u.def.cls === 'inf' && u.state === 'active';
/** what the Armour role drives: tanks, IFVs, Boxers and M113s */
const armour = (u: Unit) => (u.def.cls === 'heavy' || u.def.cls === 'light') && u.state === 'active' && u.def.roles.includes('armour');
/** the unit covering u right now, if there is one */
function partner(w: World, u: Unit, s: St): Unit | undefined {
  const inf = u.def.cls === 'inf', id = (inf ? s.squad : s.hull).get(u.id); if (id === undefined) return undefined;
  const p = w.units.get(id); return p && (inf ? foot(u) && armour(p) : armour(u) && foot(p)) && dist(u.x, u.z, p.x, p.z) <= KEEP ? p : undefined;
}
/** does the rule soften this shooter's fire at u? */
const softens = (w: World, u: Unit, by: Unit, s: St) => by.team !== u.team && (u.def.cls === 'inf' || (by.def.cls === 'inf' && by.def.weapons.some(q => q.kind === 'missile'))) && !!partner(w, u, s);
export const ext: Ext<St> = {
  id: 'screen', name: 'Infantry and armour together', blurb: 'Squads and armour close together protect each other.',
  state: () => ({ squad: new Map(), hull: new Map(), maybe: new Map(), help: new Map(), pairs: 0, secs: 0, missiles: 0, fired: 0, shots: 0 }),
  sim: {
    second(w, s) {
      const V = w.list.filter(armour), squad = new Map<number, number>(), maybe = new Map<number, number>(); s.hull.clear();
      for (const u of w.list) {
        if (!foot(u)) continue; let id = -1, best = NEAR;
        const old = s.squad.get(u.id), stay = V.find(v => v.id === old);
        if (stay && dist(u.x, u.z, stay.x, stay.z) <= KEEP) id = stay.id;
        else for (const v of V) { if (v.team !== u.team) continue; const d = dist(u.x, u.z, v.x, v.z); if (d <= best) { best = d; id = v.id; } }
        if (id < 0) continue;
        if (id !== old) { if (s.maybe.get(u.id) !== id) { maybe.set(u.id, id); continue; } s.pairs++; } // a second together first, so driving past does not count
        squad.set(u.id, id); s.secs++; if (!s.hull.has(id)) s.hull.set(id, u.id);
      }
      s.squad = squad; s.maybe = maybe; for (const [id, t] of s.help) if (w.time - t > SHOW) s.help.delete(id);
    },
    on(w, e, s) {
      if (e.t !== 'shot' || !e.hit) return; const u = w.units.get(e.tgt), by = w.units.get(e.u); if (!u || !by) return;
      if (armour(u) && by.def.cls === 'inf' && by.def.weapons[e.w].kind === 'missile') s.fired++; if (!softens(w, u, by, s)) return;
      if (u.def.cls === 'inf') s.shots++; else if (by.def.weapons[e.w].kind === 'missile') s.missiles++; else return;
      s.help.set(u.id, w.time);
    },
    damage: (w, u, by, area, s) => (!area && by && softens(w, u, by, s) ? CUT : 1),
  },
  view: {
    frame(v, w, s) {
      for (const [id, t] of s.help) {
        const u = w.units.get(id), k = Math.min(1, SHOW - (w.time - t)); if (!u || k <= 0) continue; const p = partner(w, u, s); if (!p || !v.see(u) || !v.see(p)) continue;
        const [ax, , az] = v.pos(u), [bx, , bz] = v.pos(p), d = dist(ax, az, bx, bz), ra = u.def.radius + 1.2, rb = p.def.radius, c: [number, number, number, number] = u.team ? [0.85, 0.42, 0.18, 0.5 * k] : [0.5, 0.78, 0.64, 0.5 * k];
        v.ring(ax, az, ra, 0.4, c); if (d > ra + rb + 0.5) { const nx = (bx - ax) / d, nz = (bz - az) / d; v.line(ax + nx * ra, az + nz * ra, bx - nx * rb, bz - nz * rb, 0.3, c, 2); }
      }
    },
  },
  hud: {
    tag: tag('screen', GOOD, (w, u, s) => (partner(w, u, s) ? (u.def.cls === 'inf' ? 'Covered by armour' : 'Covered by infantry') : '')),
    tip: (w, u, s) => (partner(w, u, s) ? (u.def.cls === 'inf' ? 'Beside armour: 15% less direct fire' : 'Screened by infantry: 15% less from infantry missiles') : ''),
  },
  probe: (_, s) => ({ pairsFormed: s.pairs, squadSecondsTogether: s.secs, missilesSoftened: s.missiles, infantryMissileHits: s.fired, shotsSoftened: s.shots }),
};
