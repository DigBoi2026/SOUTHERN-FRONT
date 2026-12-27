// Skyline and folds. A group on a crest, with falling ground toward the enemy and only sky behind it, is noticed from 20 % further.
// A group tucked behind a rise is noticed from 20 % closer, until it fires. The shape of the land is read where a unit stands, when it is looked at: a survey of a 2 km map took a second and 25 MB.
// It never argues with the hull-down rule (u.shelter): a fold counts only where that rule gives cover, a crest only where it gives none. x-hulldown.ts says the words for both.
// Fair by design: a side reads the ground against the enemies it knows about, or toward the enemy's base when it knows of none, so the tag gives nothing away.
import { N, cellOf, clamp, dist, idx, smooth, type Team } from '../sim/core';
import type { Unit, World } from '../sim/world';
import type { Ext } from '../sim/ext';
import { BAD, GOOD, tag } from './x-tags';
import type { ViewApi } from '../render/extview';

const D = 8, OUT = 1.2, HIDDEN = 0.8, KNOWN = 240;
const DX = [1, 0.7071, 0, -0.7071, -1, -0.7071, 0, 0.7071], DZ = [0, 0.7071, 1, 0.7071, 0, -0.7071, -1, -0.7071];
/** k: 1 on the skyline, -1 in a fold, 0 neither. dx, dz: toward the enemy. t: when k last changed. near: a known enemy is within reach. n: noticed early (or kept hidden) because of it just now. */
interface Q { k: -1 | 0 | 1; dx: number; dz: number; t: number; near: boolean; n: boolean }
interface St { u: Map<number, Q>; early: [number, number]; kept: [number, number]; sky: number; fold: number; seen: number }

/** Height of the 4 m square i steps away in one of the eight directions, above the square a unit stands on. */
const rise = (w: World, cx: number, cz: number, a: number, i: number) => w.ground(clamp(cx + Math.round(DX[a] * i), 0, N - 1) * 4 + 2, clamp(cz + Math.round(DZ[a] * i), 0, N - 1) * 4 + 2) - w.ground(cx * 4 + 2, cz * 4 + 2);
type Shape = (w: World, x: number, z: number, a: number) => number;
/** metres: how far the ground falls away, how high it rises close by, how high it rises further out */
const fall: Shape = (w, x, z, a) => -(rise(w, x, z, a, 6) + rise(w, x, z, a, 9) + rise(w, x, z, a, 12)) / 3, lip: Shape = (w, x, z, a) => Math.max(rise(w, x, z, a, 3), rise(w, x, z, a, 5), rise(w, x, z, a, 7), rise(w, x, z, a, 9)), back: Shape = (w, x, z, a) => Math.max(rise(w, x, z, a, 4), rise(w, x, z, a, 7), rise(w, x, z, a, 11));
/** The shape of the ground in any direction, blending the two nearest of the eight. */
function read(w: World, f: Shape, cx: number, cz: number, dx: number, dz: number) { const a = ((Math.atan2(dz, dx) / (Math.PI * 2)) * D + D) % D, i = Math.floor(a), k = a - i; return f(w, cx, cz, i % D) * (1 - k) + f(w, cx, cz, (i + 1) % D) * k; }
/** A shed or a stand of trees at your back breaks up your outline. */
function backed(w: World, u: Unit, dx: number, dz: number) { for (let i = 2; i <= 5; i++) { const c = idx(cellOf(u.x - dx * i * 4), cellOf(u.z - dz * i * 4)); if (w.treeD[c] > 0.5 || (w.nav.bld[c] >= 0 && w.solidH[c] > 2)) return true; } return false; }
const counts = (u: Unit) => u.state === 'active' && u.def.cls !== 'air' && !u.def.fort && u.def.cls !== 'struct';
const quiet = (w: World, u: Unit) => w.time - u.firedT >= 3;
/** What the rule is doing to this unit at this moment. */
const now = (w: World, u: Unit, s: St): -1 | 0 | 1 => { const q = s.u.get(u.id); return !q || !counts(u) || (q.k < 0 && !quiet(w, u)) ? 0 : q.k; };

/** 1 on the skyline, -1 in a fold, 0 neither (or with this feature off). For the words in x-hulldown.ts. */
export const crest = (w: World, u: Unit): -1 | 0 | 1 => { const x = w.xr.find(q => q.e.id === 'skyline'); return x ? now(w, u, x.s) : 0; };
/** The hull-down feature gives the words for both rules when it is on. */
const spoken = (w: World) => w.xr.some(q => q.e.id === 'hulldown');

function look(w: World, u: Unit, s: St) {
  let q = s.u.get(u.id); if (!counts(u)) { if (q) s.u.delete(u.id); return; }
  let fx = 0, fz = 0, best = KNOWN, over = false; for (const f of w.list) {
    if (f.team === u.team || f.state === 'dead' || f.state === 'embarked') continue; if (f.def.cls === 'air') { if (f.seenT > w.time && dist(u.x, u.z, f.x, f.z) < 150) over = true; continue; } const live = f.seenT > w.time; if (!live && !(f.ghost && w.time - f.ghost.t < 12)) continue;
    const x = live ? f.x : f.ghost!.x, z = live ? f.z : f.ghost!.z, d = dist(u.x, u.z, x, z); if (d < best) { best = d; fx = x; fz = z; }
  }
  const near = best < KNOWN; if (!near) { const b = w.map.bases[1 - u.team]; fx = b.x; fz = b.z; }
  const d = Math.max(1, dist(u.x, u.z, fx, fz)), dx = (fx - u.x) / d, dz = (fz - u.z) / d, cx = cellOf(u.x), cz = cellOf(u.z), above = near ? w.ground(fx, fz) - w.ground(u.x, u.z) : 0, was = q?.k ?? 0;
  // Someone looking down on you sees grass behind you, not sky; and sees over the lip of a fold. An aircraft close by sees into any fold.
  let sky = 0, fold = 0;
  if (u.cover === 'open' && above < 1 && !u.shelter) { sky = smooth(1, 2.4, read(w, fall, cx, cz, dx, dz)); if (sky > 0.3) sky *= 1 - smooth(0, 0.8, read(w, back, cx, cz, -dx, -dz)); if (sky > 0.3 && backed(w, u, dx, dz)) sky = 0; }
  if (!over && u.shelter && u.cover !== 'smoke' && u.cover !== 'building' && (!near || d > 45)) fold = smooth(1.2, 2.6, read(w, lip, cx, cz, dx, dz) - Math.max(0, above) * (24 / d));
  const k: -1 | 0 | 1 = sky > (was === 1 ? 0.3 : 0.5) ? 1 : fold > (was === -1 ? 0.3 : 0.5) ? -1 : 0;
  if (!q) s.u.set(u.id, (q = { k: 0, dx, dz, t: w.time, near, n: false })); if (q.k !== k) { q.k = k; q.t = w.time; q.n = false; } q.dx = dx; q.dz = dz; q.near = near;
  // For the debrief: did it matter?
  const m = now(w, u, s); if (!m) { q.n = false; return; } if (m > 0) s.sky++; else s.fold++;
  const spotted = u.seenT > w.time; if (m > 0 ? !spotted : spotted || u.cover === 'trees') { q.n = false; return; }
  if (m > 0) s.seen++;
  const R = w.sightMul() * (quiet(w, u) ? 1 : 1.15), lo = m > 0 ? 1 : HIDDEN, hi = m > 0 ? OUT : 1; let hit = false;
  for (const f of w.list) { if (f.team === u.team || f.state === 'dead' || f.state === 'embarked' || f.state === 'disabled') continue; const r = f.def.sight * R, e = dist(u.x, u.z, f.x, f.z); if (e > r * hi) continue; if (e <= r * lo) { if (w.los(f, u)) { hit = false; break; } } else if (!hit && w.los(f, u)) hit = true; }
  if (hit && !q.n) (m > 0 ? s.early : s.kept)[u.team]++; q.n = hit;
}

export const ext: Ext<St> = {
  id: 'skyline', name: 'Skylines and folds', blurb: 'Stand on a crest and you are seen from further. Sit behind one and you are not.',
  state: () => ({ u: new Map(), early: [0, 0], kept: [0, 0], sky: 0, fold: 0, seen: 0 }),
  sim: {
    tick(w, s) { for (const u of w.list) if ((w.tick + u.id) % 20 === 0) look(w, u, s); },
    seen(w, u, s) { const k = now(w, u, s); return k > 0 ? OUT : k < 0 ? HIDDEN : 1; },
  },
  view: {
    // Drawn the way a map draws a ridge: a line along the crest with ticks running downhill toward the enemy. A fold is a dull broken line on the side that shelters you.
    init(v, w) { v.mem.a = new Map<number, { a: number; k: number }>(); v.mem.me = w.cmds.find(c => c.human && c.team === v.team)?.id ?? -1; },
    frame(v, w, s, dt) {
      const A = v.mem.a as Map<number, { a: number; k: number }>; let n = 0;
      for (const [id, q] of s.u) {
        const u = w.units.get(id), own = !!u && (v.mem.me < 0 ? v.team < 0 || u.team === v.team : u.owner === v.mem.me), k = u ? now(w, u, s) : 0; let m = A.get(id);
        const on = !!u && k !== 0 && (own || (k > 0 && u.team !== v.team)) && v.see(u) && (q.near || (own && w.time - q.t < 7));
        if (!m) { if (!on) continue; A.set(id, (m = { a: 0, k })); }
        if (on && m.k !== k && m.a < 0.05) m.k = k; m.a = clamp(m.a + (on && m.k === k ? dt : -dt) * 1.6, 0, 1); if (!u || !v.see(u) || (m.a <= 0 && !on)) { A.delete(id); continue; }
        if (n >= 12) continue; const [x, , z] = v.pos(u), far = 1 - smooth(200, 300, v.far(x, v.ground(x, z), z)); if (far <= 0) continue; n++; sign(v, x, z, q, u.def.radius, m.k, m.a * far);
      }
      for (const id of A.keys()) if (!s.u.has(id)) A.delete(id);
    },
  },
  hud: {
    tag: tag('skyline', t => (t === 'Hidden by ground' ? GOOD : BAD), (w, u, s) => { const k = spoken(w) ? 0 : now(w, u, s); return k > 0 ? 'Easy to see here' : k < 0 ? 'Hidden by ground' : ''; }),
    tip: (w, u, s) => { const k = now(w, u, s); return k > 0 ? 'On the skyline: noticed from 20% further' : k < 0 && !spoken(w) ? 'In a fold: harder to notice until it fires' : ''; },
  },
  debrief(w, team, me, s) {
    const e = s.early, k = s.kept, o = (1 - team) as Team, L: string[] = [], x = (n: number) => (n === 0 ? 'never' : n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
    if (e[0] + e[1]) L.push(`Seen early on a skyline: us ${x(e[team])}, them ${x(e[o])}.`); if (k[0] + k[1]) L.push(`Kept out of sight by a fold in the ground: us ${x(k[team])}, them ${x(k[o])}.`);
    return L.length ? [{ title: 'Reading the ground', lines: L, place: 'side' }] : [];
  },
  probe: (w, s) => ({ skylineSeconds: s.sky, spottedOnSkylineSeconds: s.seen, foldSeconds: s.fold, seenEarlyUs: s.early[0], seenEarlyThem: s.early[1], keptHiddenUs: s.kept[0], keptHiddenThem: s.kept[1] }),
};

function sign(v: ViewApi, x: number, z: number, q: Q, r: number, k: number, a: number) {
  const { dx, dz } = q, o = r + 1.6, L = r + 4, cx = x + dx * o, cz = z + dz * o, sx = -dz, sz = dx;
  if (k > 0) { const c: [number, number, number, number] = [1.5, 1.4, 1.1, 0.75 * a]; v.line(cx - sx * L, cz - sz * L, cx + sx * L, cz + sz * L, 0.17, c); for (const t of [-0.6, 0.6]) v.line(cx + sx * L * t, cz + sz * L * t, cx + sx * L * t + dx * 2.6, cz + sz * L * t + dz * 2.6, 0.14, c); }
  else v.line(cx - sx * L, cz - sz * L, cx + sx * L, cz + sz * L, 0.2, [0.5, 0.62, 0.4, 0.7 * a], 2.2);
}
