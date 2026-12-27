// Drifting smoke. Screens ride the wind instead of standing still, and the smoke off a bushfire lies along the ground on the lee side of it.
// Anyone in it, either side, is harder to notice and sees less. The smoke drawn is the smoke that counts: pale for a screen, brown for a bushfire.
import type { World, Unit } from '../sim/world';
import type { Ext } from '../sim/ext';
import { BAD, tag } from './x-tags';
import type { ViewApi } from '../render/extview';
import type { Emitter } from '../render/fxtypes';
import { N, SIZE, clamp, dist } from '../sim/core';

/** bushfire smoke is kept on a coarse grid of 8 m cells, G() along each side of the map */
const C = 8, G = () => Math.ceil(SIZE / C);
/** how far away someone in smoke is noticed from, and how far they see, against normal */
const SEEN = 0.72, SIGHT = 0.75;
/** a screen moves this many metres a second per unit of wind, never faster than MAXV */
const DRIFT = 0.7, MAXV = 1.1;
/** most smoke particles this feature may have alive at once, and the longest any of them lives */
const CAP = 420, LIFE = 5;

interface St {
  den: Float32Array; add: Float32Array; /** 1 where bushfire smoke lies */ on: Uint8Array; /** the same cells as a list */ cells: number[];
  screens: number; lastZone: number; metres: number; most: number; screenSecs: [number, number]; fireSecs: [number, number];
}
const at = (x: number, z: number) => { const g = G(); return clamp(Math.floor(z / C), 0, g - 1) * g + clamp(Math.floor(x / C), 0, g - 1); };
const wind = (w: World): [number, number, number] => { const v = Math.hypot(w.wind[0], w.wind[1]); return v > 0.05 ? [w.wind[0] / v, w.wind[1] / v, v] : [0, 0, 0]; };

/** 0 clear air, 1 in a smoke screen, 2 in bushfire smoke. Aircraft fly above it. */
function smokeAt(w: World, u: Unit, s: St): 0 | 1 | 2 {
  if (u.def.cls === 'air' || u.state === 'drop' || u.state === 'embarked' || u.state === 'dead') return 0;
  for (const z of w.zones) if (z.kind === 'smoke' && z.t > w.time && dist(z.x, z.z, u.x, u.z) < z.r) return 1;
  return s.on[at(u.x, u.z)] ? 2 : 0;
}

/** Lay smoke downwind of every burning cell. It thickens and clears over a few seconds, so a lone tuft of burning grass makes none. */
function lay(w: World, s: St) {
  if (!w.burning.length && !s.cells.length) { s.den.fill(0); return; }
  const [dx, dz, v] = wind(w), L = v ? clamp(20 + 14 * v, 20, 44) : 6; s.add.fill(0);
  const put = (x: number, z: number, k: number) => { if (x >= 0 && z >= 0 && x < SIZE && z < SIZE) s.add[at(x, z)] += k; };
  for (const c of w.burning) {
    const x = (c % N) * 4 + 2, z = Math.floor(c / N) * 4 + 2;
    for (let d = 6; d <= L; d += 6) { const k = 1 - 0.5 * (d / L), a = 3 + d * 0.12, X = x + dx * d, Z = z + dz * d; put(X, Z, k); if (d > 14) { put(X - dz * a, Z + dx * a, k * 0.4); put(X + dz * a, Z - dx * a, k * 0.4); } }
  }
  s.cells.length = 0;
  for (let i = 0, n = s.den.length; i < n; i++) { s.den[i] += (s.add[i] - s.den[i]) * 0.35; s.on[i] = s.den[i] > (s.on[i] ? 0.7 : 1.3) ? 1 : 0; if (s.on[i]) s.cells.push(i); }
  s.most = Math.max(s.most, s.cells.length);
}

export const fx: Record<string, Emitter[]> = {
  // Both travel with the wind from the first moment. wind * 1.4 / drag is the speed they settle at, matched to DRIFT for the screen.
  x_drift_lip: [{ sprite: 'puff', n: 1, life: [2.8, 3.8], size: [2.6, 4.8], speed: [0.5, 0.9], dir: 'fwd', spread: 0.15, drag: 1, wind: 0.5, grav: -0.03, radius: 1.2, height: 1.3, thick: true, color: [[0, 0xd2ccbc, 0], [0.15, 0xcec8b8, 0.88], [0.65, 0xc4beae, 0.72], [1, 0xb8b2a2, 0]] }],
  x_drift_haze: [{ sprite: 'dust', n: 1, life: [3.8, LIFE], size: [3.8, 6.4], speed: [0.7, 1.3], dir: 'fwd', spread: 0.12, drag: 0.8, wind: 0.5, grav: -0.05, radius: 2.5, height: 1.8, color: [[0, 0xa39079, 0], [0.18, 0xa8957e, 0.6], [0.7, 0xb2a08a, 0.5], [1, 0xbaaa95, 0]] }],
  x_drift_edge: [{ sprite: 'puff', n: 1, life: [3.4, 4.6], size: [2.9, 5.2], speed: [0.7, 1.3], dir: 'fwd', spread: 0.1, drag: 0.8, wind: 0.5, grav: -0.05, radius: 1.5, height: 1.4, color: [[0, 0x9c8871, 0], [0.16, 0xa18d76, 0.78], [0.7, 0xad9b85, 0.62], [1, 0xb6a691, 0]] }],
};

/** the downwind or side boundary of the bushfire smoke, where it needs to read as an edge */
function edge(s: St, i: number, dx: number, dz: number) {
  const g = G(), x = i % g, z = (i / g) | 0;
  return (dx > -0.3 && x < g - 1 && !s.on[i + 1]) || (dx < 0.3 && x > 0 && !s.on[i - 1]) || (dz > -0.3 && z < g - 1 && !s.on[i + g]) || (dz < 0.3 && z > 0 && !s.on[i - g]);
}
function draw(v: ViewApi, w: World, s: St, dt: number) {
  const m = v.mem, [dx, dz] = wind(w), dir: [number, number, number] = [dx, 0.02, dz], cap = v.quality === 'low' ? CAP * 0.65 : CAP;
  // One purse for everything drawn here: refilled at cap / LIFE a second, so no more than the cap can ever be alive.
  m.purse = Math.min(4, (m.purse ?? 0) + (dt * (cap - 4)) / LIFE);
  // a screen: a rolling lip on the side it is heading for, nothing behind it
  if (dx || dz) for (const z of w.zones) if (z.kind === 'smoke' && z.t - w.time > 2 && m.purse >= 1 && v.far(z.x, w.ground(z.x, z.z), z.z) < 320 && v.every('lip' + z.id, 0.17, dt)) {
    const a = Math.atan2(dz, dx) + (Math.random() + Math.random() - 1) * 1.6, k = Math.random(), x = z.x + Math.cos(a) * z.r * (0.66 + 0.1 * k), q = z.z + Math.sin(a) * z.r * (0.66 + 0.1 * k); m.purse--; v.fx('x_drift_lip', x, v.ground(x, q), q, z.r / 16, dir);
  }
  // bushfire smoke: work through the cells in turn so it lies evenly, thin inside and thicker at the edge
  // (in a big fire each inside puff covers a block of four cells, so the count stays down and no smoky ground is left looking clear)
  const g = G(), L = s.cells, big = L.length > 120, e = v.cam.matrixWorld.elements; for (let tries = 0; tries < 80 && L.length && m.purse >= 1; tries++) {
    m.at = ((m.at ?? 0) + 1) % L.length; if (m.at === 0) { if (w.time - (m.lap ?? -9) < 1.5) { m.at = L.length - 1; break; } m.lap = w.time; }
    const i = L[m.at], cx = i % g, cz = (i / g) | 0, lip = edge(s, i, dx, dz), four = big && !lip; if (four && (cx % 2 || cz % 2) && s.on[(cz - (cz % 2)) * g + cx - (cx % 2)]) continue;
    const o = four ? 1 : 0.5, x = (cx + o) * C - dx * 2.5, z = (cz + o) * C - dz * 2.5, y = v.ground(x, z);
    if (v.far(x, y, z) > 320 || (e[12] - x) * e[8] + (e[13] - y) * e[9] + (e[14] - z) * e[10] < -30) continue; // too far, or behind the camera
    m.purse--; v.fx(lip ? 'x_drift_edge' : 'x_drift_haze', x, y, z, four ? 1.8 : 1, dir);
  }
}

export const ext: Ext<St> = {
  id: 'drift', name: 'Drifting smoke', blurb: 'Smoke moves with the wind. Units in it are harder to spot and see less.',
  state: () => ({ den: new Float32Array(G() ** 2), add: new Float32Array(G() ** 2), on: new Uint8Array(G() ** 2), cells: [], screens: 0, lastZone: -1, metres: 0, most: 0, screenSecs: [0, 0], fireSecs: [0, 0] }),
  sim: {
    tick(w, s) {
      if (!w.zones.length) return; const [dx, dz, v] = wind(w), k = Math.min(MAXV, v * DRIFT) * 0.05;
      for (const z of w.zones) if (z.kind === 'smoke') { z.x = clamp(z.x + dx * k, 0, SIZE); z.z = clamp(z.z + dz * k, 0, SIZE); s.metres += k; if (z.id > s.lastZone) { s.lastZone = z.id; s.screens++; } }
    },
    second(w, s) { lay(w, s); for (const u of w.list) { const k = smokeAt(w, u, s); if (k) (k === 1 ? s.screenSecs : s.fireSecs)[u.team]++; } },
    seen: (w, u, s) => (smokeAt(w, u, s) ? SEEN : 1),
    sight: (w, u, s) => (smokeAt(w, u, s) ? SIGHT : 1),
  },
  view: { frame: draw },
  hud: {
    tag: tag('drift', BAD, (w, u, s) => (smokeAt(w, u, s) ? 'In smoke' : '')),
    tip: (w, u, s) => (smokeAt(w, u, s) ? 'In smoke: harder to spot, and sees less' : ''),
  },
  probe: (w, s) => ({ screens: s.screens, metresPerScreen: Math.round((s.metres / Math.max(1, s.screens)) * 10) / 10, mostSmokyCells: s.most, screenSecsUs: s.screenSecs[0], screenSecsThem: s.screenSecs[1], fireSecsUs: s.fireSecs[0], fireSecsThem: s.fireSecs[1] }),
};
