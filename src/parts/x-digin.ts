// Shell scrapes. Infantry who stay put on open ground scratch out a shallow hole each and take less damage in it.
// The protection grows exactly as fast as the lips of earth you can see, up to 30 %, and is gone the moment they step off. The holes stay behind, empty.
import { Geo, MAT } from '../render/kit';
import type { Pose } from '../render/extview';
import type { Emitter } from '../render/fxtypes';
import type { Ext } from '../sim/ext';
import { GOOD, JOB, tag } from './x-tags';
import { SIZE, cellAt, clamp, dist } from '../sim/core';
import { S } from '../sim/maps';
import type { Unit, World } from '../sim/world'; import { trenchOf } from '../sim/trench';

/** seconds still before spades come out, seconds still until fully dug in, metres a squad may shuffle, share of damage kept off at full depth, most scrapes kept on a map */
const START = 5, DONE = 25, SLACK = 3, KEEP = 0.3, CAP = 44, MEN = 8;
/** One squad's worth of holes. u is the squad in it, -1 once empty; dur is how long the digging takes, p how far it got when they left. */
interface Pit { id: number; x: number; z: number; rot: number; n: number; t0: number; dur: number; p: number; u: number }
/** How long a squad has been on one spot. */
interface Stay { x: number; z: number; t: number; pit: Pit | null; done: boolean; hp: number }
interface St { stay: Map<number, Stay>; pits: Pit[]; next: number; started: number; dug: number; secs: number; hits: number; saved: number }

const soft = (w: World, x: number, z: number) => { const c = cellAt(x, z), k = w.map.surf[c]; return k !== S.ASPHALT && k !== S.CONCRETE && k !== S.WATER && k !== S.BALLAST && w.nav.bld[c] < 0; };
const progress = (w: World, p: Pit) => (p.u < 0 ? p.p : clamp((w.time - p.t0) / p.dur, 0, 1));
/** The squad's stay, only while it is really still on the spot (checked at the moment of asking, so the protection goes the instant they step off). */
const here = (u: Unit, s: St) => { const d = s.stay.get(u.id); return d && u.state === 'active' && dist(u.x, u.z, d.x, d.z) <= SLACK ? d : undefined; };
/** share of damage kept off right now */
const cover = (w: World, u: Unit, s: St) => { const p = here(u, s)?.pit; return p ? KEEP * progress(w, p) : 0; };
/** Leave the holes as they are. A few turned sods are not a hole. */
const empty = (w: World, s: St, p: Pit) => { p.p = progress(w, p); p.u = -1; if (p.p < 0.2) s.pits = s.pits.filter(q => q !== p); };
const vacate = (w: World, s: St, d: Stay) => { if (d.pit) { empty(w, s, d.pit); d.pit = null; } };

// ---- the hole: a horseshoe of thrown-up earth open at the soldier's feet, a dark scraped floor, and the spare soil in a heap by one hip. +Z is the way they face.
function scrape(red: boolean, side: number): Geo {
  const g = new Geo(), rough = (i: number) => { const v = Math.sin(i * 12.99 + side * 4.1) * 43758.5; return v - Math.floor(v); }, soil = red ? [0x8a4526, 0x9c5430, 0x7a3c22] : [0x6b5439, 0x7d6546, 0x5b4630], SEG = 13;
  type V = [number, number, number];
  const rib = (i: number): V[] => {
    const a = (i / SEG - 0.5) * 4.5, sx = Math.sin(a), cz = Math.cos(a), front = 0.5 + 0.5 * cz, end = i === 0 || i === SEG, h = end ? 0.03 : 0.13 + 0.17 * front + 0.08 * (rough(i) - 0.5), at = (r: number, y: number): V => [sx * (0.36 + r), y, cz * (0.78 + r) - 0.12], w = 0.44 + 0.2 * front + 0.12 * rough(i + 40);
    return [at(0, -0.12), at(0.12, h * 0.85), at(0.24, h), at(w, h * 0.35), at(w + 0.16, -0.3)];
  };
  for (let i = 0; i < SEG; i++) { const a = rib(i), b = rib(i + 1); for (let k = 0; k < 4; k++) { g.mat(MAT.FLAT, k === 0 ? soil[2] : soil[(rough(i * 7 + k) * 2) | 0]); g.quad(a[k], a[k + 1], b[k + 1], b[k]); } }
  g.mat(MAT.FLAT, red ? 0x5a2c19 : 0x3d2f20); for (let i = 0; i < 10; i++) { const p = (j: number): V => { const a = (j / 10) * Math.PI * 2; return [Math.sin(a) * 0.42, 0.045, Math.cos(a) * 0.95 - 0.2]; }; g.tri([0, 0.045, -0.2], p(i), p(i + 1)); }
  g.mat(MAT.FLAT, soil[1]).sphere(side * 0.95, -0.02, -0.55, 0.5, 0.27, 0.42, 7, 4);
  for (let i = 0; i < 4; i++) g.mat(MAT.FLAT, soil[i % 3]).box(side * (0.75 + rough(i + 9) * 0.8), 0.03, -0.1 - rough(i + 20) * 1.1, 0.14, 0.12, 0.11, { ry: i * 1.3, rx: 0.4 });
  return g;
}
export const budget = 400;
export const models = {
  x_digin_scrape: () => ({ parts: [{ name: 'hull', geo: scrape(false, 1) }] }),
  x_digin_scrape_red: () => ({ parts: [{ name: 'hull', geo: scrape(true, -1) }] }),
};
/** a spadeful of dirt going over the lip */
export const fx: Record<string, Emitter[]> = {
  x_digin_spade: [
    { sprite: 'debris', n: 4, life: [0.4, 0.7], size: [0.05, 0.05], speed: [1.6, 3.2], dir: 'up', spread: 0.45, grav: 9.8, spin: 6, height: 0.15, color: [[0, 0x5e4a33, 1], [0.85, 0x5e4a33, 1], [1, 0x5e4a33, 0]] },
    { sprite: 'dust', n: 1, life: [0.6, 1.1], size: [0.15, 0.6], speed: [0.4, 1], dir: 'up', spread: 0.5, drag: 2, wind: 0.5, grav: 0.2, color: [[0, 0x9a8467, 0.35], [1, 0x9a8467, 0]] },
  ],
};

interface Hole { x: number; y: number; z: number; ry: number; rx: number; rz: number }
/** Sit a hole on the slope it is dug in. */
function settle(w: World, x: number, z: number, ry: number): Hole {
  const s = Math.sin(ry), c = Math.cos(ry), g = (a: number, b: number) => w.ground(clamp(a, 0, SIZE), clamp(b, 0, SIZE));
  return { x, z, ry, y: g(x, z), rx: -Math.atan((g(x + s, z + c) - g(x - s, z - c)) / 2), rz: Math.atan((g(x + c, z - s) - g(x - c, z + s)) / 2) };
}

export const ext: Ext<St> = {
  id: 'digin', name: 'Shell scrapes', blurb: 'Infantry who stay put on open ground dig in until they move. Engineers dig twice as fast.',
  state: () => ({ stay: new Map(), pits: [], next: 1, started: 0, dug: 0, secs: 0, hits: 0, saved: 0 }),
  sim: {
    second(w, s) {
      for (const u of w.list) {
        if (u.def.cls !== 'inf') continue;
        const old = s.stay.get(u.id);
        if (u.state !== 'active') { if (old) { vacate(w, s, old); s.stay.delete(u.id); } continue; }
        const d = here(u, s);
        if (!d) { if (old) vacate(w, s, old); s.stay.set(u.id, { x: u.x, z: u.z, t: w.time, pit: null, done: false, hp: u.hp }); continue; }
        const age = w.time - d.t;
        if (!d.pit) {
          if (age < START || u.cover !== 'open' || trenchOf(w, u) || !soft(w, u.x, u.z)) continue;
          // fresh holes go over the top of any old empty ones; past the cap the oldest empty one is filled in
          s.pits = s.pits.filter(p => p.u >= 0 || dist(p.x, p.z, u.x, u.z) > 4.5); if (s.pits.length >= CAP) { const i = s.pits.findIndex(p => p.u < 0); if (i < 0) continue; s.pits.splice(i, 1); }
          d.pit = { id: s.next++, x: u.x, z: u.z, rot: u.rot, n: Math.min(MEN, Math.max(1, Math.ceil((u.hp / u.def.hp) * (u.def.squad ?? 6)))), t0: w.time, dur: (DONE - START) * (u.def.repair ? 0.5 : 1), p: 0, u: u.id }; s.pits.push(d.pit); s.started++;
        } else { const k = cover(w, u, s); if (u.hp < d.hp) s.saved += (d.hp - u.hp) * (1 / (1 - k) - 1); if (d.done) s.secs++; else if (progress(w, d.pit) >= 1) { d.done = true; s.dug++; } }
        d.hp = u.hp;
      }
      for (const p of [...s.pits]) if (p.u >= 0 && !w.alive(w.units.get(p.u))) empty(w, s, p);
    },
    on(w, e, s) { if (e.t === 'shot' && e.hit) { const u = w.units.get(e.tgt); if (u && cover(w, u, s) > 0.03) s.hits++; } },
    // the bought 'Dig in' ability already does more than this, so the two never stack
    damage(w, u, by, area, s) { return u.def.cls === 'inf' && !trenchOf(w, u) ? 1 - cover(w, u, s) : 1; },
  },
  view: {
    init(v, w) {
      const red = w.map.env.time === 'desert'; v.mem.b = [1, -1].map(q => v.batch(scrape(red, q), CAP * MEN / 2, true)); for (const b of v.mem.b) v.root.add(b.mesh);
      v.mem.holes = new Map<number, Hole[]>(); v.mem.shown = new Map<number, number>(); v.mem.turned = new Set<number>(); v.mem.sig = '';
    },
    event(v, w, e) { if (e.t === 'crater') for (const L of v.mem.holes.values() as Iterable<Hole[]>) if (L.length && dist(L[0].x, L[0].z, e.x, e.z) < e.r + 12) { L.forEach(h => Object.assign(h, settle(w, h.x, h.z, h.ry))); v.mem.sig = ''; } },
    frame(v, w, s, dt) {
      const holes: Map<number, Hole[]> = v.mem.holes, shown: Map<number, number> = v.mem.shown;
      for (const p of s.pits) {
        if (p.u < 0) continue; const u = w.units.get(p.u), d = u && here(u, s); if (!u || !d || !v.see(u)) continue; const men = v.visual(u.id)?.men; if (!men?.length) continue;
        // digging: half work on their knees while the rest lie on watch. Dug in: flat, with a couple up to look.
        men.forEach((m, i) => { m.pose = ((d.done ? i % 3 === 1 : i % 2 === 0) ? 'kneel' : 'prone') as Pose; });
        if (!d.done && w.time - u.firedT > 2 && v.far(u.x, u.y, u.z) < 110 && v.every('spade' + u.id, 1.3, dt)) { const i = Math.floor(Math.random() * Math.ceil(men.length / 2)) * 2, m = men[i] ?? men[0]; v.fx('x_digin_spade', m.x + Math.sin(m.rot) * 0.6, m.y, m.z + Math.cos(m.rot) * 0.6); }
      }
      if (!v.every('lay', 0.2, dt) && v.mem.sig) return;
      // What the player has seen, they remember; an unseen enemy's holes are never given away.
      let sig = '#'; for (const p of s.pits) { const u = p.u < 0 ? undefined : w.units.get(p.u); if (v.team < 0 || (u ? v.see(u) : v.seeGround(p.x, p.z))) shown.set(p.id, progress(w, p)); sig += p.id + ':' + (shown.get(p.id) ?? -1).toFixed(2) + ' '; }
      if (sig === v.mem.sig) return; v.mem.sig = sig;
      const n = [0, 0], live = new Set(s.pits.map(p => p.id)); for (const id of [...holes.keys()]) if (!live.has(id)) { holes.delete(id); shown.delete(id); v.mem.turned.delete(id); }
      for (const p of s.pits) {
        const k = shown.get(p.id); if (k === undefined) continue; let L = holes.get(p.id);
        if (!L) {
          // under the soldiers' own feet when they are there to be measured, otherwise where the formation puts them
          const men = p.u < 0 ? undefined : v.visual(p.u)?.men, spots: [number, number, number][] = men?.length ? men.slice(0, MEN).map(m => [m.x, m.z, m.rot]) : Array.from({ length: p.n }, (_, i) => { const row = (i / 2) | 0, sd = i % 2 ? 1 : -1, ox = sd * (1.1 + (row % 2) * 1.3), oz = 2.6 - row * 2.1, c = Math.cos(p.rot), q = Math.sin(p.rot); return [p.x + ox * c + oz * q, p.z - ox * q + oz * c, p.rot + sd * i * 0.1]; });
          L = spots.filter(q => soft(w, q[0], q[1])).map(q => settle(w, q[0], q[1], q[2])); holes.set(p.id, L);
        }
        if (k > 0.4 && !v.mem.turned.has(p.id)) { v.mem.turned.add(p.id); for (const h of L) v.splat(h.x, h.z, 1.5, 0, 0.4); }
        L.forEach((h, i) => { const q = i % 2; v.mem.b[q].set(n[q]++, h.x, h.y - 0.34 * (1 - k), h.z, h.ry, 1 + ((i * 37) % 5) * 0.03, h.rx, h.rz); });
      }
      v.mem.b[0].commit(n[0]); v.mem.b[1].commit(n[1]);
    },
  },
  hud: {
    tag: tag('digin', t => (t === 'Dug in' ? GOOD : JOB), (w, u, s) => { const d = here(u, s); return !d?.pit ? '' : d.done ? 'Dug in' : `Digging in, ${Math.max(1, Math.ceil(d.pit.dur * (1 - progress(w, d.pit))))} s`; }),
    tip(w, u, s) { const d = here(u, s); return !d?.pit ? '' : d.done ? 'Dug in: 30% less damage until they move' : `Digging in: ${Math.round(cover(w, u, s) * 100)}% less damage so far`; },
  },
  probe: (w, s) => ({ scrapesStarted: s.started, squadsDugIn: s.dug, secondsDugIn: s.secs, hitsTakenInScrapes: s.hits, damageKeptOff: Math.round(s.saved), emptyScrapesLeft: s.pits.filter(p => p.u < 0).length }),
};
