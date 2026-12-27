// The wind change. Once in most matches Command calls it a minute out, with where it comes from and which way fires will turn.
// A line of dust and leaves then crosses the map and w.wind swings behind it, gusts, and settles. Fires, smoke, grass and parachutes already follow w.wind.
// It only happens where the ground can burn. On wet maps, or once rain or a dust storm has set in, it would change nothing worth a radio call.
import type { Ext } from '../sim/ext';
import { ACT, tag, clear } from './x-tags';
import type { World, Unit } from '../sim/world';
import type { Emitter } from '../render/fxtypes';
import { CELL, N, SIZE, cellAt, clamp, lerp, smooth, wrap } from '../sim/core';

/** Seconds of warning before the wind starts to move, speed of the dust line (m/s), length of the gust, how long the tag stays. */
const WARN = 63, V = 27, GUST = 14, AFTER = 45;
/** Compass names for the way the wind blows: x runs east, z runs south, 45 degrees a step. */
const TO = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];

interface St {
  set: boolean; /** when the wind starts to swing, -1 for no change this match */ at: number; dur: number; /** new direction, index into TO */ k: number; nx: number; nz: number;
  /** wind when it started: angle and strength, then the turn and the new strength */ a0: number; v0: number; turn: number; v1: number; gust: number;
  called: boolean; begun: boolean; done: boolean; burning: number; lit: number; peak: number;
}
const from = (s: St) => TO[(s.k + 4) % 8];
/** The dust line passes the middle of the map halfway through the swing. Metres from the centre, along the new wind. */
const front = (w: World, s: St) => (w.time - s.at - s.dur / 2) * V;
/** Warning given and the new wind not yet settled. */
const coming = (w: World, s: St) => s.called && !s.done && w.time < s.at + s.dur;
const fuelAt = (w: World, x: number, z: number) => { if (x < 0 || z < 0 || x >= SIZE || z >= SIZE) return false; const c = cellAt(x, z); return w.fuel[c] > 0 && !w.burnt[c] && w.fire[c] <= 0; };

/** Up to four places where fire has unburnt ground to run into once the wind is round. */
function runs(w: World, s: St, see: (x: number, z: number) => boolean): [number, number][] {
  const B = 14, sum = new Float32Array(B * B * 3);
  for (const c of w.burning) {
    const x = ((c % N) + 0.5) * CELL, z = (((c / N) | 0) + 0.5) * CELL; if (!fuelAt(w, x + s.nx * 6, z + s.nz * 6) && !fuelAt(w, x + s.nx * 11, z + s.nz * 11)) continue;
    const i = (((z / 48) | 0) * B + ((x / 48) | 0)) * 3; sum[i] += x; sum[i + 1] += z; sum[i + 2]++;
  }
  const L: [number, number, number][] = []; for (let i = 0; i < sum.length; i += 3) if (sum[i + 2]) { const n = sum[i + 2], x = sum[i] / n, z = sum[i + 1] / n; if (see(x, z)) L.push([x, z, n]); }
  return L.sort((a, b) => b[2] - a[2]).slice(0, 4).map(q => [q[0], q[1]]);
}
/** Is this unit standing on ground, or in a building, that a nearby fire will run at with the new wind? */
function inPath(w: World, u: Unit, s: St): boolean {
  if (u.def.cls === 'air' || u.state === 'embarked' || u.state === 'drop' || u.state === 'dead') return false; if (u.state !== 'garrison' && !fuelAt(w, u.x, u.z)) return false;
  for (const c of w.burning) { const dx = u.x - ((c % N) + 0.5) * CELL, dz = u.z - (((c / N) | 0) + 0.5) * CELL, d = Math.hypot(dx, dz); if (d < 45 && dx * s.nx + dz * s.nz > d * 0.75) return true; }
  return false;
}

// ---------------------------------------------------------------- what it looks like and sounds like
type Keys = Emitter['color'];
const veil = (c: number, d: number, a: number): Keys => [[0, c, 0], [0.12, c, a], [0.45, d, a * 0.7], [1, d, 0]];
/** A low rolling edge that keeps up with the front, and a taller, thinner billow that falls behind it. */
const wall = (c: number, d: number, a: number): Emitter[] => [
  { sprite: 'dust', n: 1, life: [2, 3.4], size: [3.2, 8], speed: [22, 27], dir: 'fwd', spread: 0.07, drag: 0.12, wind: 0.2, radius: 4, height: 2.2, spin: 0.9, color: veil(c, d, a) },
  { sprite: 'puff', n: 0.35, life: [2.6, 4.4], size: [4.5, 12], speed: [15, 21], dir: 'fwd', spread: 0.1, drag: 0.22, wind: 0.2, grav: -0.35, radius: 6, height: 5, spin: 0.4, color: veil(c, d, a * 0.42) },
];
const leaf = (c: number): Emitter => ({ sprite: 'debris', n: 1, life: [1.6, 3.4], size: [0.17, 0.15], speed: [15, 25], dir: 'fwd', spread: 0.24, grav: 0.7, drag: 0.15, wind: 0.5, radius: 5, height: 2.5, spin: 9, color: [[0, c, 0], [0.08, c, 1], [0.85, c, 1], [1, c, 0]] });
export const fx: Record<string, Emitter[]> = {
  x_change_dust: wall(0xa98d5c, 0xbfab80, 0.62), x_change_red: wall(0xa8623a, 0xbd8157, 0.62),
  x_change_leaf: [leaf(0x6b5a2c), leaf(0x9a7a3c), { ...leaf(0x55603a), n: 0.6 }],
};
export const sounds = {
  /** One long gust going over: a low push, then leaves and grit, then gone. */
  x_change_gust: (sr: number, rnd: () => number): Float32Array => {
    const n = Math.round(sr * 5.5), o = new Float32Array(n); let l1 = 0, b1 = 0, l2 = 0, b2 = 0, pk = 1e-6;
    for (let i = 0; i < n; i++) {
      const t = i / n, x = rnd() * 2 - 1, env = smooth(0, 0.36, t) * smooth(1, 0.42, t), flut = 0.8 + 0.2 * Math.sin(i / sr * 7.1) * Math.sin(i / sr * 2.3 + 1);
      const f = 2 * Math.sin(Math.PI * (170 + 520 * env) / sr), g = 2 * Math.sin(Math.PI * Math.min(5200, sr / 7) / sr);
      l1 += f * b1; b1 += f * (x - l1 - 0.7 * b1); l2 += g * b2; b2 += g * (x - l2 - 1.1 * b2);
      o[i] = env * flut * (l1 + b1 * 0.5 + b2 * 0.1 * env); pk = Math.max(pk, Math.abs(o[i]));
    }
    for (let i = 0; i < n; i++) o[i] *= 0.7 / pk; return o;
  },
};
// The game only fills in {point}, {unit}, {name} and {grid}, so {point} carries where the wind comes from and {unit} where fires will go.
export const radio = {
  x_change_call: { who: 'hq', pri: 3, own: false,
    calm: ['Wind change in about a minute, from the {point}. Fires will turn {unit}.', 'Change coming from the {point}, one minute out. Fires will run {unit}.', 'Heads up. In a minute the wind comes from the {point}. Fires go {unit}.', 'Forecast change, one minute, from the {point}. Any fire will swing {unit}.'],
    hard: ['Wind change, one minute, from the {point}. Fires will run {unit}.', 'Wind\'s about to turn. One minute. From the {point}, so fires run {unit}.', 'Change from the {point} in a minute. Get out from {unit} of the fires.', 'One minute to the change. Wind from the {point}, fires going {unit}.'] },
};

export const ext: Ext<St> = {
  id: 'change', name: 'Wind change', blurb: 'Command calls a wind change a minute ahead. Fires turn with it.',
  state: () => ({ set: false, at: -1, dur: 16, k: 0, nx: 1, nz: 0, a0: 0, v0: 1, turn: 0, v1: 1, gust: 0.5, called: false, begun: false, done: false, burning: 0, lit: 0, peak: 0 }),
  sim: {
    second(w, s, r) {
      if (!s.set) { // decided once, from this feature's own random stream
        s.set = true; const e = w.map.env; if (e.weather === 'storm' || e.dry < 0.2 || !r.chance(0.88)) return;
        // Dust storms come round every 330 s: use the clear spell between the first two. Elsewhere, be through before any rain.
        s.at = e.weather === 'dust' ? r.range(388, 430) : r.range(330, Math.min(540, (e.rainAt ?? 9999) - 60)); s.dur = r.range(13, 18); s.gust = r.range(0.4, 0.65);
        // Left or right is an even toss first, so neither army's end of the map is favoured.
        const a = Math.atan2(w.wind[1], w.wind[0]), side = r.chance(0.5) ? 1 : -1, L: number[] = []; for (let k = 0; k < 8; k++) { const d = side * wrap(k * Math.PI / 4 - a); if (d > 1.13 && d < 2.45) L.push(k); }
        s.k = r.pick(L); s.nx = Math.cos(s.k * Math.PI / 4); s.nz = Math.sin(s.k * Math.PI / 4); s.v1 = clamp(Math.hypot(w.wind[0], w.wind[1]) * r.range(0.95, 1.25), 0.9, 1.7); return;
      }
      if (s.at < 0 || s.called || w.time < s.at - WARN) return;
      if (w.rain > 0.2 || w.dust > 0.1) { s.at = -1; return; } // the weather has already moved on: say nothing, do nothing
      s.called = true; s.burning = w.burning.length; for (const T of [0, 1] as const) { const c = w.cmds.find(q => q.team === T); if (c) w.radio('x_change_call', c.id, T, { point: from(s), unit: TO[s.k] }, 60); }
    },
    tick(w, s) {
      if (!s.called || s.done || w.time < s.at) return;
      if (!s.begun) { s.begun = true; s.a0 = Math.atan2(w.wind[1], w.wind[0]); s.v0 = Math.hypot(w.wind[0], w.wind[1]); s.turn = wrap(s.k * Math.PI / 4 - s.a0); w.moment(`The wind goes round to the ${from(s)}`, 2); }
      const t = w.time - s.at, f = smooth(0, s.dur, t), g = t - s.dur / 2, a = s.a0 + s.turn * f, v = lerp(s.v0, s.v1, f) * (1 + s.gust * smooth(0, 4, g) * smooth(GUST, 6, g));
      w.wind[0] = Math.cos(a) * v; w.wind[1] = Math.sin(a) * v; s.peak = Math.max(s.peak, v); if (g >= GUST) s.done = true;
    },
    on(w, e, s) { if (e.t === 'ignite' && s.begun && w.time < s.at + 90) s.lit++; },
  },
  view: {
    init(v, w) { v.mem.dust = w.map.env.time === 'desert' ? 'x_change_red' : 'x_change_dust'; v.mem.fires = []; },
    frame(v, w, s, dt) {
      if (!s.called) return;
      // Arrows on the ground at fires you can see: the way each will run.
      if (coming(w, s)) {
        if (v.every('runs', 1, dt) || !v.mem.had) { v.mem.had = true; v.mem.fires = runs(w, s, (x, z) => v.seeGround(x, z)); }
        const c: [number, number, number, number] = [1, 0.62, 0.18, 0.7], { nx, nz } = s;
        for (const [x, z] of v.mem.fires as [number, number][]) { const X = x + nx * 27, Z = z + nz * 27; v.line(x + nx * 9, z + nz * 9, X, Z, 0.7, c); for (const q of [1, -1]) v.line(X, Z, X - nx * 6 - nz * 5 * q, Z - nz * 6 + nx * 5 * q, 0.7, c); }
      }
      // The line itself: ragged, a little ahead here and behind there, as real fronts are. Two thirds of it is spent near the camera.
      const p = front(w, s), half = SIZE / 2 * (Math.abs(s.nx) + Math.abs(s.nz)); if (p < -half - 40 || p > half + 60) return;
      const { nx, nz } = s, cam = v.cam.position, cu = -(cam.x - SIZE / 2) * nz + (cam.z - SIZE / 2) * nx, dir: [number, number, number] = [nx, 0.05, nz], low = v.quality === 'low' ? 0.5 : 1;
      const puff = (near: boolean, back: number, leaves: boolean) => {
        const u = near ? cu + (Math.random() - 0.5) * 380 : (Math.random() - 0.5) * 2 * half, q = p + 9 * Math.sin(u * 0.021 + s.at) + 5 * Math.sin(u * 0.057 + w.time * 0.5) - Math.random() * back;
        const x = SIZE / 2 + nx * q - nz * u, z = SIZE / 2 + nz * q + nx * u; if (x < -30 || z < -30 || x > SIZE + 30 || z > SIZE + 30) return; const y = v.ground(x, z);
        if (!leaves) { v.fx(v.mem.dust, x, y, z, 1, dir); return; } const tree = w.treeD[cellAt(x, z)] > 0; if (v.far(x, y, z) < 240) v.fx('x_change_leaf', x, y + (tree ? 4 : 0), z, 1, dir, tree ? 1.6 : 0.6);
      };
      const go = (rate: number, f: () => void) => { const n = rate * low * Math.min(dt, 0.1); for (let i = Math.floor(n + Math.random()); i > 0; i--) f(); };
      go(65, () => puff(true, 5, false)); go(45, () => puff(false, 5, false)); go(45, () => puff(true, 45, true));
    },
  },
  sound: {
    /** One gust as the line goes over the camera. Two distances give the camera's place along the wind. */
    frame(a, w, s) {
      if (!s.called || a.mem.done) return; const p = front(w, s), L = 400, A = a.far(SIZE / 2 + s.nx * L, SIZE / 2 + s.nz * L), B = a.far(SIZE / 2 - s.nx * L, SIZE / 2 - s.nz * L), at = (B * B - A * A) / (4 * L), d = at - p;
      if (d < 50) { a.mem.done = true; if (d > -60) a.play('x_change_gust', 0.55); }
    },
  },
  hud: {
    /** One countdown, beside the arrow nearest the middle of the screen, only until the wind turns. */
    draw(h, w, s) {
      if (!s.called || w.time >= s.at || h.camDist > 260) return; const T = Math.ceil(s.at - w.time);
      if (h.mem.t !== T) { h.mem.t = T; h.mem.fires = runs(w, s, (x, z) => h.team < 0 || w.visibleCell(h.team as 0 | 1, x, z)); }
      let bx = 0, by = 0, bd = 1e9; for (const [x, z] of h.mem.fires as [number, number][]) { const X = clamp(x + s.nx * 33, 0, SIZE), Z = clamp(z + s.nz * 33, 0, SIZE), o = h.project(X, w.ground(X, Z) + 2, Z), d = Math.hypot(o.x - h.W / 2, o.y - h.H / 2); if (o.ok && d < bd) { bd = d; bx = o.x; by = o.y; } }
      if (bd < 1e9 && clear(h, bx, by)) h.text(`Wind will push the fire this way in ${T} s`, bx, by, '#ffce8a', 15);
    },
    tag: tag('change', ACT, (w, u, s) => { if (!s.called || w.time > s.at + s.dur + AFTER || !inPath(w, u, s)) return ''; return w.time < s.at + s.dur / 2 ? 'Fire will turn here' : 'Downwind of fire'; }),
  },
  probe: (w, s) => ({ called: +s.called, changeAt: Math.round(s.at), turnDeg: Math.round(s.turn * 57.3), swingSec: Math.round(s.dur), peakWind: +s.peak.toFixed(2), windEast: +w.wind[0].toFixed(2), windSouth: +w.wind[1].toFixed(2), firesAtCall: s.burning, cellsLitIn90s: s.lit }),
};
