// Dust: a vehicle driven hard over dry ground hangs a long thin plume behind it and can be noticed from up to 25 % further.
// The rule, the plume and the tag all switch on at the same level (SHOW), so there is never a penalty without its sign.
import type { Ext } from '../sim/ext';
import { BAD, tag } from './x-tags';
import type { Emitter } from '../render/fxtypes';
import type { Unit, World } from '../sim/world';
import { S } from '../sim/maps';
import { cellAt, clamp, dist, smooth } from '../sim/core';

interface Row { /** dust in the air behind it, 0..1 */ k: number; /** dust on the paint, 0..1 */ g: number; /** already counted as given away by this plume */ told: boolean }
interface St { rows: Map<number, Row>; plumes: [number, number]; secs: [number, number]; gave: number; peak: number; washed: number }
const SHOW = 0.25, FAR = 0.25, STEP = 0.5;

/** How readily this ground lifts, 0..1. Bare fines go first; grass has to be properly cured; seal only carries what blew onto it. */
function loose(w: World, x: number, z: number): number {
  const e = w.map.env; if (w.rain > 0.05 || e.weather === 'storm' || w.weather === 'storm') return 0;
  const bare = smooth(0.1, 0.6, e.dry), cured = smooth(0.4, 0.9, e.dry);
  switch (w.map.surf[cellAt(x, z)]) {
    case S.DIRT: case S.SAND: return bare;
    case S.CROP: return 0.85 * cured;
    case S.GRASS: return 0.7 * cured;
    case S.LAWN: return 0.3 * cured;
    case S.ASPHALT: case S.CONCRETE: case S.BALLAST: return 0.3 * bare * bare;
    default: return 0;
  }
}
const level = (s: St, u: Unit) => { const k = u.state === 'active' ? s.rows.get(u.id)?.k ?? 0 : 0; return k >= SHOW ? k : 0; };

/** One soft puff every few metres. Low, slow and see-through, pushed sideways by the wind, gone in about five seconds. */
const plume = (from: number, to: number): Emitter[] => [{ sprite: 'dust', n: 1, life: [3.2, 5.4], size: [1, 3.6], speed: [0.8, 2], dir: 'fwd', spread: 0.35, drag: 1.1, wind: 0.55, grav: -0.12, spin: 0.25, radius: 0.7, height: 0.7, color: [[0, from, 0.12], [0.1, from, 0.5], [0.4, to, 0.38], [0.75, to, 0.11], [1, to, 0]] }];
export const fx: Record<string, Emitter[]> = { x_dust_red: plume(0xb4562a, 0xd6956a), x_dust_pale: plume(0xa98a58, 0xc4ad7e), x_dust_chaff: plume(0xbf9f55, 0xd8c385) };

export const ext: Ext<St> = {
  id: 'dust', name: 'Dust plumes', blurb: 'Fast vehicles on dry ground raise dust and are noticed from further away.',
  state: () => ({ rows: new Map(), plumes: [0, 0], secs: [0, 0], gave: 0, peak: 0, washed: 0 }),
  sim: {
    tick(w, s) {
      for (const u of w.list) {
        if ((w.tick + u.id) % 10 || !w.isLight(u)) continue;
        let q = s.rows.get(u.id); if (u.state === 'dead') { if (q) s.rows.delete(u.id); continue; }
        if (!q) s.rows.set(u.id, (q = { k: 0, g: 0, told: false }));
        const v = u.state === 'active' ? Math.abs(u.speed) : 0, want = v > 8 ? Math.min(1, smooth(8, 16, v) * (u.def.cls === 'heavy' ? 1.25 : 1)) * loose(w, u.x, u.z) : 0, was = q.k;
        // about two and a half seconds to build and two to settle; rain knocks it straight down
        q.k = w.rain > 0.05 ? 0 : q.k + clamp(want - q.k, -STEP / 2, STEP / 2.5);
        if (was < SHOW && q.k >= SHOW) { s.plumes[u.team]++; q.told = false; }
        if (q.k >= SHOW) { s.secs[u.team] += STEP; if (q.k > s.peak) s.peak = q.k; }
        // three quarters of a minute of hard driving to coat it, about the same in rain to wash it
        const g = clamp(q.g + STEP * (q.k / 45 - (w.rain > 0.05 ? (0.3 + 0.7 * w.rain) / 45 : 0)), 0, 1); if (g < q.g) s.washed += q.g - g; q.g = g;
      }
    },
    seen: (w, u, s) => 1 + FAR * level(s, u),
    /** only counts, for the checker: spotted with no enemy inside the ordinary sight range, but one inside the longer one */
    second(w, s) {
      const m = w.sightMul(); for (const u of w.list) {
        const k = level(s, u); if (!k || u.seenT <= w.time || w.time - u.firedT < 4) continue; const q = s.rows.get(u.id)!; if (q.told) continue;
        let r = 9; for (const a of w.list) if (a.team !== u.team && a.state !== 'dead' && a.state !== 'embarked' && a.state !== 'disabled') r = Math.min(r, dist(a.x, a.z, u.x, u.z) / (a.def.sight * m * (u.cover === 'trees' ? 0.75 : 1)));
        if (r > 1 && r <= 1 + FAR * k) { q.told = true; s.gave++; }
      }
    },
  },
  view: {
    init(v) { v.mem.at = new Map<number, [number, number, number]>(); v.mem.paint = new Map<number, number>(); },
    frame(v, w, s) {
      const at: Map<number, [number, number, number]> = v.mem.at, paint: Map<number, number> = v.mem.paint, red = w.map.env.time === 'desert', gap = v.quality === 'low' ? 6 : 3.6;
      for (const u of w.list) {
        const q = s.rows.get(u.id); if (!q || u.state === 'dead' || !v.see(u)) { at.delete(u.id); continue; }
        const old = paint.get(u.id) ?? 0; // leave the paint alone when something else has made it dirtier
        if (q.g > 0.01 || old > 0) { const p = v.visual(u.id); if (p && (p.grime < q.g || Math.abs(p.grime - old) < 0.02)) { p.grime = q.g; paint.set(u.id, q.g); } }
        const k = level(s, u); if (!k) { at.delete(u.id); continue; }
        const [x, , z, rot] = v.pos(u), a = at.get(u.id); if (!a) { at.set(u.id, [x, z, 0]); continue; }
        const dx = x - a[0], dz = z - a[1], d = Math.hypot(dx, dz); if (d < gap) continue;
        const ux = dx / d, uz = dz / d, n = Math.min(3, Math.floor(d / gap)), back = u.def.radius * 0.9, side = (a[2] ? 1 : -1) * u.def.radius * 0.28;
        const id = red ? 'x_dust_red' : w.map.surf[cellAt(x, z)] === S.CROP ? 'x_dust_chaff' : 'x_dust_pale';
        // from alternate tracks, trailing the way it is really moving, so reversing works too
        if (d < 25) for (let i = 0; i < n; i++) { const t = i * gap, px = x - ux * (back + t) + Math.cos(rot) * side, pz = z - uz * (back + t) - Math.sin(rot) * side; v.fx(id, px, v.ground(px, pz), pz, 0.6 + 0.55 * k, [-ux * 0.55, 0.65, -uz * 0.55]); }
        a[0] = x; a[1] = z; a[2] = a[2] ? 0 : 1;
      }
    },
  },
  hud: {
    tag: tag('dust', BAD, (w, u, s) => (level(s, u) ? 'Raising dust' : '')),
    tip: (w, u, s) => { const k = level(s, u); return k ? `Dust: noticed from ${Math.max(5, Math.round(FAR * k * 20) * 5)}% further away. Less on sealed roads.` : ''; },
  },
  probe: (w, s) => ({ plumesOurs: s.plumes[0], plumesPact: s.plumes[1], dustySecondsOurs: s.secs[0], dustySecondsPact: s.secs[1], thickest: +s.peak.toFixed(2), spottedOnlyBecauseOfDust: s.gave, dirtiestPaintNow: +Math.max(0, ...[...s.rows.values()].map(q => q.g)).toFixed(2), washedOff: +s.washed.toFixed(2) }),
};
