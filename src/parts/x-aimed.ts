// Aimed shots. Told to, a unit fires at the running gear or the gun of one enemy vehicle at half damage. Enough hits always work: it stops for a while, or its main weapon falls silent.
// The shooting side sees how far along it is over the target. The owner sees which part is being aimed at, and then what is out and for how long.
import type { Ext } from '../sim/ext';
import type { Unit, World } from '../sim/world';
import type { HudApi } from '../ui/exttypes';
import { aimNeed, GUN_SECS, TRACK_SECS, aimer, type Aim } from '../sim/aimed';
import { dist, wrap } from '../sim/core';
import { ACT, tag, clear, watch } from './x-tags';
import { runs, stopIt, stopped } from './x-tracks';

/** With no hit for this long the work done so far is lost. The slowest missile takes 16 s to reload. */
const FADE = 40;
/** Once the crew has it going again, nobody can do the same to it for this long: no vehicle is pinned for good. */
const BREATHER = 15;
interface Prog { track: number; gun: number; t: number }
interface St { on: Map<number, Prog>; /** kept standing by this file itself, when thrown tracks are switched off */ held: Map<number, number>; /** part and vehicle, and until when it is spared */ rest: Map<string, number>; n: { hits: number; tracks: number; guns: number; ai: number; side: [number, number] } }
const alive = (u: Unit | undefined): u is Unit => !!u && u.state !== 'dead' && u.state !== 'disabled';
export const gunOut = (w: World, u: Unit) => Math.max(0, (u.gunOut ?? 0) - w.time);
/** That part is out already, so there is nothing to aim for. */
export const already = (w: World, u: Unit, a: Aim) => (w.ext<St>('aimed')?.rest.get(a + u.id) ?? 0) > w.time || (a === 'gun' ? gunOut(w, u) > 0 : stopped(w, u) || (w.ext<St>('aimed')?.held.get(u.id) ?? 0) > w.time);
/** The right word for what is being shot at. */
export const partName = (u: Unit, a: Aim) => (a === 'gun' ? (u.def.weapons[0]?.kind === 'missile' || u.def.weapons[0]?.kind === 'sam' ? 'launcher' : 'gun') : { track: 'tracks', tyre: 'wheels', fan: 'fans', leg: 'legs' }[runs(u)]);
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const label = (w: World, u: Unit) => `${cap(partName(u, 'gun'))} out, ${Math.max(1, Math.ceil(gunOut(w, u)))} s`;

/** Everybody aiming at that part goes back to ordinary fire at the same target. */
function normal(w: World, id: number, a: Aim) { for (const u of w.list) for (const o of u.orders) if (o.aim === a && o.id === id) delete o.aim; }
function landed(w: World, s: St, u: Unit, by: Unit | undefined, a: Aim) {
  const q = by ? wrap(Math.atan2(by.x - u.x, by.z - u.z) - u.rot) : 1; s.n.side[u.team]++; s.rest.set(a + u.id, w.time + (a === 'gun' ? GUN_SECS : TRACK_SECS) + BREATHER);
  if (a === 'gun') { u.gunOut = w.time + GUN_SECS; s.n.guns++; } else { s.n.tracks++; if (!stopIt(w, u, Math.sin(q) >= 0 ? 1 : -1, Math.cos(q) >= 0, TRACK_SECS)) s.held.set(u.id, w.time + TRACK_SECS); }
}
/** Computer players from Hard up: now and then, when two or more of theirs are on one heavy that is on its own, they stop it first. */
function think(w: World, s: St, r: { chance(p: number): boolean }) {
  for (const a of w.ais) {
    if (a.diff < 2) continue; const on = new Map<number, Unit[]>(); for (const u of w.list) if (u.owner === a.id && u.state === 'active' && aimer(u) && !u.orders[0]?.aim && u.tgt[0] != null) { const L = on.get(u.tgt[0]); if (L) L.push(u); else on.set(u.tgt[0], [u]); }
    for (const [id, L] of on) {
      const t = w.units.get(id); if (L.length < 2 || !alive(t) || t.def.cls !== 'heavy' || t.def.fort || t.hp < t.def.hp * 0.45 || already(w, t, 'track')) continue;
      const F = L.filter(u => (!u.orders[0] || u.orders[0].auto || u.orders[0].k === 'attack' || u.orders[0].k === 'assault') && u.def.weapons.some(q => !q.radar && q.dmg * q.vs.heavy >= 100)); if (F.length < 2 || !r.chance(0.3) || w.list.some(q => q !== t && q.team === t.team && alive(q) && (q.def.cls === 'heavy' || q.def.cls === 'light') && !q.def.fort && dist(q.x, q.z, t.x, t.z) < 45)) continue;
      w.issue(a.id, { k: 'order', ids: F.map(u => u.id), o: { k: 'attack', x: t.x, z: t.z, id, aim: 'track' } }, false); s.n.ai++; break;
    }
  }
}

export const ext: Ext<St> = {
  id: 'aimed', name: 'Aimed shots', blurb: 'Order fire at the tracks or the gun of an enemy vehicle. Half damage, but enough hits always stop it or silence it.',
  state: () => ({ on: new Map(), held: new Map(), rest: new Map(), n: { hits: 0, tracks: 0, guns: 0, ai: 0, side: [0, 0] } }),
  sim: {
    on(w, e, s) {
      if (e.t !== 'aimhit') return; const u = w.units.get(e.u); if (!alive(u)) { s.on.delete(e.u); return; } if (already(w, u, e.part)) { normal(w, u.id, e.part); return; }
      if (e.v <= 0) return; let p = s.on.get(u.id); if (!p) s.on.set(u.id, (p = { track: 0, gun: 0, t: 0 })); s.n.hits++; p.t = w.time; p[e.part] += e.v; if (p[e.part] < aimNeed(u)) return;
      p[e.part] = 0; landed(w, s, u, w.units.get(e.by), e.part); normal(w, u.id, e.part); if (!p.track && !p.gun) s.on.delete(u.id);
    },
    second(w, s, r) { for (const [id, p] of s.on) if (w.time - p.t > FADE || !alive(w.units.get(id))) s.on.delete(id); for (const [k, t] of s.rest) if (t <= w.time) s.rest.delete(k); for (const [id, t] of s.held) if (t <= w.time) s.held.delete(id); think(w, s, r); },
    speed(w, u, s) { return s.held.size && (s.held.get(u.id) ?? 0) > w.time ? 0 : 1; },
  },
  view: {
    init(v) { v.mem.out = new Map(); },
    frame(v, w, _s, dt) { // the barrel hangs, and smoke comes off the mounting
      const M = v.mem.out as Map<number, number>;
      for (const u of w.list) {
        const left = u.gunOut === undefined ? 0 : gunOut(w, u); if (!left || u.state !== 'active') { if (M.size) M.delete(u.id); continue; } if (!v.see(u)) continue;
        const P = v.visual(u.id)?.parts, [x, , z, rot] = v.pos(u), y = u.y + (u.def.cls === 'heavy' ? 2.3 : 2), k = Math.min(1, (GUN_SECS - left) * 2, left * 1.5), fx = Math.sin(rot + u.trot), fz = Math.cos(rot + u.trot);
        if (P?.gun) P.gun.rotation.x = P.gun.rotation.x * (1 - k) + 0.17 * k; // comes down onto its stop
        if (!M.has(u.id)) { M.set(u.id, 1); if (left > GUN_SECS - 1) { v.fx('hit_metal', x + fx * 1.3, y, z + fz * 1.3, 1.6); v.light(x + fx, y + 0.5, z + fz, 12, [6, 4, 2], 0.18); } }
        if (v.far(x, y, z) < 320) { if (v.every('gs' + u.id, 0.22, dt)) v.fx('wreck_smoke', x + fx * 0.8, y + 0.2, z + fz * 0.8, 0.34); if (v.every('gp' + u.id, 1.7, dt)) v.fx('hit_small', x + fx * 1.2, y, z + fz * 1.2, 0.9); }
      }
    },
  },
  sound: { frame(a, w) { const old = a.mem.ids as Set<number> | undefined, now = new Set<number>(); for (const u of w.list) if (gunOut(w, u) > 0) { now.add(u.id); if (old && !old.has(u.id) && (a.team < 0 || u.team === a.team || u.seenT > w.time)) a.play('metal_hit', 0.85, { x: u.x, y: u.y + 2, z: u.z, rate: 0.72, ref: 45 }); } a.mem.ids = now; } },
  hud: {
    draw(h, w, s) {
      watch(h); const show = new Map<number, Set<Aim>>(), add = (id: number, a: Aim) => { const q = show.get(id); if (q) q.add(a); else show.set(id, new Set([a])); };
      for (const u of w.list) { const o = u.orders[0]; if (o?.aim && o.id !== undefined && (h.team < 0 || u.team === h.team)) add(o.id, o.aim); }
      for (const [id, p] of s.on) { const u = w.units.get(id); if (!u || u.team === h.team) continue; if (p.track) add(id, 'track'); if (p.gun) add(id, 'gun'); }
      for (const [id, A] of show) { const u = w.units.get(id); if (!alive(u) || u.state !== 'active' || !(h.team < 0 || u.seenT > w.time)) continue; let row = 0; for (const a of A) if (!already(w, u, a)) pips(h, w, u, a, s.on.get(id)?.[a] ?? 0, row++); }
      for (const u of w.list) { // what is out, for how long
        const left = u.gunOut === undefined ? 0 : gunOut(w, u); if (!left || u.state !== 'active' || !(h.team < 0 || u.team === h.team || u.seenT > w.time)) continue; const p = h.project(u.x, u.y + 4.4, u.z); if (!p.ok) continue;
        const mine = u.owner === h.me, col = mine ? '#f0d890' : u.team === (h.team < 0 ? 0 : h.team) ? h.us : h.them, y = p.y + 13 + (u.arty || u.emp > 0 ? 14 : 0) + (stopped(w, u) ? 20 : 0);
        if ((mine ? !h.sel.has(u.id) || stopped(w, u) : true) && clear(h, p.x, y)) h.text(label(w, u), p.x, y, col, 14); h.c.fillStyle = 'rgba(12,13,10,.7)'; h.c.fillRect(p.x - 21, y + 9, 42, 4); h.c.fillStyle = col; h.c.fillRect(p.x - 20, y + 10, 40 * (1 - left / GUN_SECS), 2);
      }
    },
    tag: tag('aimed', ACT, (w, u, s) => { if (gunOut(w, u) > 0) return label(w, u); const p = s.on.get(u.id); return !p || w.time - p.t > 8 ? '' : `Aiming at our ${partName(u, p.gun > p.track ? 'gun' : 'track')}`; }),
    tip(w, u) { return gunOut(w, u) > 0 ? `${label(w, u)}. It can still move` : ''; },
  },
  probe: (w, s) => ({ minutes: Math.round(w.time / 60), aimedHits: s.n.hits, stopped: s.n.tracks, silenced: s.n.guns, toOurs: s.n.side[0], toTheirs: s.n.side[1], aiOrders: s.n.ai }),
};
/** Three marks over the target that fill as the hits add up. Only ever drawn for the side doing the shooting. */
function pips(h: HudApi, w: World, u: Unit, a: Aim, v: number, row: number) {
  const p = h.project(u.x, u.y + 4.4, u.z); if (!p.ok) return; const y = p.y + 13 + row * 19 + (gunOut(w, u) > 0 ? 20 : 0) + (stopped(w, u) ? 20 : 0), f = (v / aimNeed(u)) * 3, c = h.c, t = cap(partName(u, a)); if (!clear(h, p.x, y)) return;
  h.text(t, p.x, y, '#ffe0a0', 13); for (let i = 0; i < 3; i++) { const x = p.x - 20 + i * 14; c.fillStyle = 'rgba(12,13,10,.75)'; c.fillRect(x - 1, y + 8, 14, 6); c.fillStyle = 'rgba(255,224,160,.28)'; c.fillRect(x, y + 9, 12, 4); c.fillStyle = '#ffb04a'; c.fillRect(x, y + 9, 12 * Math.max(0, Math.min(1, f - i)), 4); }
}
