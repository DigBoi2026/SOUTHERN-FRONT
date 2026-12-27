// Long smoke. Burnt vehicles, burning buildings and grass fires each stand a leaning column over the country that can be read from two kilometres away.
// Each column is a few big slow puffs, fewer and larger the farther off it is, so forty of them cost less than one close explosion.
import type { Ext } from '../sim/ext';
import type { World } from '../sim/world';
import { N, SIZE, clamp } from '../sim/core';
import type { Emitter } from '../render/fxtypes';
import type { ViewApi } from '../render/extview';

/** k: 0 vehicle, 1 building, 2 grass and trees */
interface Src { x: number; z: number; y: number; t0: number; end: number; k: 0 | 1 | 2; team: number; /** the player has seen the place since */ known: boolean }
interface St { wrecks: Src[]; made: number; fires: number; most: number }
const MAX = 40, HOLD = 100;
const col = (a: number, b: number, c: number, al: number): Emitter['color'] => [[0, a, 0], [0.04, a, al], [0.25, b, al * 0.85], [0.65, c, al * 0.5], [1, c, 0]];
const plume = (r0: number, r1: number, c: Emitter['color'], up = 4.8): Emitter => ({ sprite: 'puff', n: 1, life: [22, 36], size: [r0, r1], speed: [2.4, 4], dir: 'up', spread: 0.12, drag: 0.5, wind: 0.5, grav: -up * 0.5, radius: 0.9, height: 0.6, boil: 0.35, spin: 0.12, color: c });
export const fx: Record<string, Emitter[]> = {
  x_plume_oil: [plume(1.2, 9, col(0x1b1816, 0x33302c, 0x5d5952, 0.5))],
  x_plume_house: [plume(1.8, 14, col(0x2a2521, 0x47423c, 0x716b62, 0.46))],
  x_plume_grass: [plume(2.6, 15, col(0x6a5c4a, 0x8c7f6d, 0xa39a8b, 0.46), 3.4)],
};
const ID = ['x_plume_oil', 'x_plume_house', 'x_plume_grass'], LIFT = [1.6, 3, 2];

/** Everything smoking right now, nearest to the camera first. */
function sources(v: ViewApi, w: World, s: St): Src[] {
  const L: Src[] = []; for (const q of s.wrecks) { if (q.end < w.time) continue; if (!v.mem.known.has(q)) { if (v.team >= 0 && q.team !== v.team && !v.seeGround(q.x, q.z)) continue; v.mem.known.add(q); } L.push(q); }
  for (const b of w.buildings) if (b.burn > 0) L.push({ x: b.x, z: b.z, y: w.ground(b.x, b.z) + (b.dead ? 1 : b.h * 0.8), t0: 0, end: 1e9, k: 1, team: -1, known: true });
  const g = new Map<number, [number, number, number]>(), G = Math.ceil(SIZE / 48); for (const c of w.burning) { const x = (c % N) * 4 + 2, z = ((c / N) | 0) * 4 + 2, i = ((z / 48) | 0) * G + ((x / 48) | 0), q = g.get(i); if (q) { q[0]++; q[1] += x; q[2] += z; } else g.set(i, [1, x, z]); }
  for (const [n, x, z] of g.values()) if (n >= 3) L.push({ x: x / n, z: z / n, y: w.ground(x / n, z / n), t0: 0, end: 1e9, k: 2, team: -1, known: true });
  const d = (q: Src) => v.far(q.x, q.y, q.z); return L.length > MAX ? L.sort((a, b) => d(a) - d(b)).slice(0, MAX) : L;
}

export const ext: Ext<St> = {
  id: 'plumes', name: 'Smoke columns', blurb: 'Wrecks and fires stand long smoke columns that can be seen across the map.',
  state: () => ({ wrecks: [], made: 0, fires: 0, most: 0 }),
  sim: {
    on(w, e, s, r) { if (e.t !== 'died' || e.how === 'men') return; const u = w.units.get(e.u) ?? w.list.find(q => q.id === e.u); if (!u || u.def.cls === 'inf' || w.map.surf[(clamp(u.z / 4, 0, N - 1) | 0) * N + (clamp(u.x / 4, 0, N - 1) | 0)] === 4) return; s.made++; s.wrecks.push({ x: u.x, z: u.z, y: w.ground(u.x, u.z), t0: w.time, end: w.time + HOLD * r.range(0.7, 1.3), k: 0, team: u.team, known: false }); if (s.wrecks.length > 60) s.wrecks.shift(); },
    second(w, s) { if (s.wrecks.length && s.wrecks[0].end < w.time) s.wrecks.shift(); let n = 0; for (const b of w.buildings) if (b.burn > 0) n++; s.fires = Math.max(s.fires, n); s.most = Math.max(s.most, s.wrecks.length + n); },
  },
  view: {
    init(v) { v.mem.known = new WeakSet(); v.mem.src = []; v.mem.due = new Map(); },
    frame(v, w, s, dt) {
      const m = v.mem; if (v.every('list', 0.5, dt)) m.src = sources(v, w, s); if (dt <= 0) return; const due = m.due as Map<string, number>, low = v.quality === 'low' ? 1.8 : v.quality === 'medium' ? 1.3 : v.quality === 'ultra' ? 0.8 : 1;
      for (const q of m.src as Src[]) { const id = q.k === 2 ? `2,${(q.x / 48) | 0},${(q.z / 48) | 0}` : `${q.k},${q.x | 0},${q.z | 0}`, t = due.get(id) ?? 0; if (v.time < t) continue; const d = v.far(q.x, q.y, q.z), far = d > 1300 ? 2 : d > 600 ? 1 : 0, left = q.k ? 1 : clamp((q.end - w.time) / 40, 0.25, 1); due.set(id, v.time + [1.1, 2, 3.2][far] * low / Math.sqrt(left) * (0.8 + Math.random() * 0.4)); v.fx(ID[q.k], q.x, q.y + LIFT[q.k], q.z, [1, 1.7, 3.2][far] * (0.75 + 0.25 * left), undefined, d > 300 ? 1.7 : 1); } // view.fx sends 0.6 of a far effect: ask for enough that one always comes
      if (due.size > 400) due.clear();
    },
  },
  probe: (_w, s) => ({ columnsStarted: s.made, mostAtOnce: s.most }),
};
