// Denied ground and denied sky. What a support commander is for: keeping the other side where you want it.
// Enemies inside a barrage while it is landing are pinned: slower to move and slower to shoot back. Enemy aircraft inside a working launcher's ring are tracked, and shoot worse.
// The rings themselves are drawn by the game, because they depend on what is selected. Same rule for both sides.
import { dist, type Team } from '../sim/core';
import type { Ext } from '../sim/ext';
import type { Unit, World } from '../sim/world';
import { ACT, BAD, tag } from './x-tags';

/** strikes that cover an area for a while */ const WIDE = new Set(['standard', 'seastrike', 'rockets', 'arty', 'heavyarty', 'ion', 'suppress']);
/** what being under one leaves of speed on foot, speed on wheels or tracks, and rate of fire */ const FOOT = 0.6, HULL = 0.78, FIRE = 0.72;
/** what being tracked leaves of an aircraft's aim */ const TRACKED = 0.8;
/** seconds people stay down after the last round */ const AFTER = 3;
/** how far one heavy round keeps heads down */ const ONE = 24;
interface Box { id: number; x: number; z: number; r: number; team: Team; end: number }
interface St { boxes: Box[]; held: Set<number>; sky: Set<number>; n: { pinned: number; tracked: number } }

const under = (u: Unit, s: St) => s.held.has(u.id);
export const ext: Ext<St> = {
  id: 'denial', name: 'Denied ground', blurb: 'Barrages pin whoever stays under them. Launchers spoil the aim of aircraft in range.',
  state: () => ({ boxes: [], held: new Set(), sky: new Set(), n: { pinned: 0, tracked: 0 } }),
  sim: {
    tick(w, s) {
      if (w.tick % 5) return; s.boxes = s.boxes.filter(b => w.time < b.end);
      for (const q of w.strikes) { if (!WIDE.has(q.kind) || w.time < q.t - 0.2) continue; const b = s.boxes.find(k => k.id === q.id), live = w.shells.some(h => h.strike === q.id) || (q.unit >= 0 && !!w.units.get(q.unit)?.arty && w.time < q.t + 1); if (!live) continue; if (b) b.end = w.time + AFTER; else s.boxes.push({ id: q.id, x: q.x, z: q.z, r: q.kind === 'standard' ? ONE : q.r, team: q.team, end: w.time + AFTER }); }
      s.held.clear(); if (s.boxes.length) for (const u of w.list) { if (u.def.cls === 'air' || u.def.fort || u.def.beast || u.state !== 'active') continue; for (const b of s.boxes) if (b.team !== u.team && dist(u.x, u.z, b.x, b.z) < b.r) { s.held.add(u.id); s.n.pinned += 0.25; break; } }
      if (w.tick % 10) return; s.sky.clear(); const L = w.list.filter(u => u.def.id === 'nasams' && u.state === 'active' && u.emp <= 0 && !u.holdFire); if (L.length) for (const u of w.list) if (u.def.cls === 'air' && u.state === 'active' && L.some(q => q.team !== u.team && dist(q.x, q.z, u.x, u.z) < q.def.weapons[0].range)) { s.sky.add(u.id); s.n.tracked += 0.5; }
    },
    speed: (_w, u, s) => (under(u, s) ? (u.def.cls === 'inf' ? FOOT : HULL) : 1),
    rate: (_w, u, s) => (under(u, s) ? FIRE : 1),
    accuracy: (_w, u, _t, s) => (s.sky.has(u.id) ? TRACKED : 1),
  },
  view: {
    frame(v, w, s) { // the ground that is shut, for as long as it is
      for (const b of s.boxes) { const own = v.team < 0 || b.team === v.team; if (!own && !w.list.some(u => u.team === v.team && s.held.has(u.id) && dist(u.x, u.z, b.x, b.z) < b.r)) continue; const k = Math.min(1, b.end - w.time); v.ring(b.x, b.z, b.r, 0.9, own ? [0.95, 0.62, 0.34, 0.7 * k] : [1, 0.24, 0.16, 0.85 * k], 6); }
    },
  },
  hud: {
    tag: tag('denial', t => (t === 'Pinned by artillery' ? ACT : BAD), (_w, u, s) => (under(u, s) ? 'Pinned by artillery' : s.sky.has(u.id) ? 'Tracked by missiles' : '')),
    tip: (_w: World, u, s) => (under(u, s) ? 'Under a barrage: slow to move and to shoot. Get out of the circle' : s.sky.has(u.id) ? 'Inside a launcher’s ring: shoots 20% worse. Hit and leave' : ''),
  },
  debrief: (_w, _t, _m, s) => (s.n.pinned > 20 ? [{ title: 'Held down', lines: [`Units spent ${Math.round(s.n.pinned)} seconds pinned under artillery.`], place: 'side' }] : []),
  probe: (_w, s) => ({ pinnedSeconds: Math.round(s.n.pinned), aircraftTrackedSeconds: Math.round(s.n.tracked) }),
};
