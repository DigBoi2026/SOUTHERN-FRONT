// Windows break in a ring around big blasts. Looks and sound only: nothing here changes a fight.
// The simulation decides which facades lose their glass and which parked car starts up, so replays show the same street. Drawing and sound follow.
import { Geo, MAT, type BuildingModel, type Model } from '../render/kit';
import type { Batch, ViewApi } from '../render/extview';
import type { Emitter } from '../render/fxtypes';
import { Rng, dist } from '../sim/core';
import type { Ext } from '../sim/ext';
import { extent } from '../sim/nav';
import type { Building, Ev, World } from '../sim/world';

type Boom = Extract<Ev, { t: 'boom' }>;
type Win = [number, number, number, number];
/** One facade that lost its glass: time, building, side (0 front, then quarter turns), metres from the blast. */
interface Broke { t: number; b: number; f: number; d: number; nuke: boolean }
interface Alarm { x: number; z: number; r: number; from: number; to: number }
interface St { /** four bits per building, one per side */ mask: number[]; log: Broke[]; cars: { x: number; z: number; r: number; ok: boolean }[]; alarm: Alarm | null; next: number; alarms: number; blasts: number; far: number }

const Q = Math.PI / 2;
/** Kinds with no glass worth the name. */
const BLIND = new Set(['silo', 'tank', 'substation', 'barn', 'shed', 'copse']);
/** Kinds where somebody hung curtains. */
const HOMES = new Set(['house', 'house2', 'flats', 'pub']);
/** How far glass breaks, in metres. 0 for blasts too small to matter. */
const reach = (e: Boom) => (e.size === 'nuke' ? 340 : e.size === 'bomb' ? Math.max(50, e.r * 4) : e.size === 'arty' ? e.r * 2.4 : e.size === 'vehicle' ? 18 : 0);
/** Inside this the game already throws parked cars about. */
const wrecks = (e: Boom) => (e.size === 'nuke' ? e.r * 1.3 : e.size === 'air' || e.size === 'small' ? 0 : e.r * 0.55);
const ALARM_GAP = 150, ALARM_CHANCE = 0.3, HONK = 0.95;

/** Side f of a building breaks when it faces the blast, or wraps round when the blast is close. */
function shatter(w: World, s: St, e: Boom, R: number): boolean {
  let any = false;
  for (const b of w.buildings) {
    if (b.dead || s.mask[b.id] === 15 || BLIND.has(b.kind)) continue;
    const [bw, bd] = extent(b), gap = Math.hypot(Math.max(0, Math.abs(e.x - b.x) - bw / 2), Math.max(0, Math.abs(e.z - b.z) - bd / 2));
    if (gap > R) continue;
    for (let f = 0; f < 4; f++) {
      if (s.mask[b.id] & (1 << f)) continue;
      const a = (b.rot + f) * Q, half = (f % 2 ? b.w : b.d) / 2, out = (e.x - b.x) * Math.sin(a) + (e.z - b.z) * Math.cos(a) - half;
      if (out <= 0 && gap > R * 0.4) continue;
      s.mask[b.id] |= 1 << f; s.log.push({ t: w.time, b: b.id, f, d: gap, nuke: e.size === 'nuke' }); s.far = Math.max(s.far, gap); any = true;
    }
  }
  return any;
}

// ---------------------------------------------------------------- shapes
const curtain = () => { // one narrow drop hung from the origin, pleated, hem at -1.15 m
  const g = new Geo().mat(MAT.FLAT, 0xd8cfb8), n = 6, W = 0.62;
  for (let i = 0; i < n; i++) {
    const x0 = -W / 2 + (i / n) * W, x1 = x0 + W / n, z0 = i % 2 ? 0.05 : 0, z1 = i % 2 ? 0 : 0.05;
    for (const [y0, y1, b0, b1] of [[0, -0.55, 0, 0.05], [-0.55, -1.15, 0.05, 0.2]] as const) {
      g.quad([x0, y1, z0 + b1], [x1, y1, z1 + b1], [x1, y0, z1 + b0], [x0, y0, z0 + b0]);
      g.quad([x1, y1, z1 + b1 - 0.012], [x0, y1, z0 + b1 - 0.012], [x0, y0, z0 + b0 - 0.012], [x1, y0, z1 + b0 - 0.012]);
    }
  }
  return g;
};
const hole = () => { // the dark star left in a pane, facing +z
  const g = new Geo().mat(MAT.FLAT, 0x12161a), r = new Rng(41), n = 14, p: [number, number, number][] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, k = i % 2 ? r.range(0.24, 0.36) : r.range(0.42, 0.56); p.push([Math.cos(a) * k * 1.15, Math.sin(a) * k, 0]); }
  for (let i = 0; i < n; i++) g.tri([0, 0, 0], p[i], p[(i + 1) % n]);
  return g;
};
const litter = () => { // glass on the footpath, thickest at the wall
  const g = new Geo(), r = new Rng(77);
  for (let i = 0; i < 22; i++) {
    const x = r.range(-0.95, 0.95), z = 0.2 + r.next() * r.next() * 2.1, k = r.range(0.035, 0.085), a = r.range(0, 6.28), y = 0.035;
    g.mat(MAT.FLAT, r.pick([0xe4efec, 0xc3d6d2, 0x9fb8b4]));
    const at = (q: number, m: number): [number, number, number] => [x + Math.cos(a + q) * k * m, y + 0.02 * r.next(), z - Math.sin(a + q) * k * m];
    g.tri(at(0, 1.4), at(2.2, 1), at(4.1, 0.8));
  }
  return g;
};
export const budget = 120;
export const models: Record<string, (r: () => number) => Model> = {
  x_windows_curtain: () => ({ parts: [{ name: 'hull', geo: curtain() }] }),
  x_windows_hole: () => ({ parts: [{ name: 'hull', geo: hole() }] }),
  x_windows_litter: () => ({ parts: [{ name: 'hull', geo: litter() }] }),
};

/** Falling glass from one window. 'fwd' points out of the wall. No dust: the blast brings enough. */
export const fx: Record<string, Emitter[]> = {
  x_windows_glass: [
    { sprite: 'debris', n: 7, life: [0.8, 1.25], size: [0.07, 0.05], speed: [1, 3.6], dir: 'fwd', spread: 0.45, grav: 9.8, radius: 0.5, spin: 11, color: [[0, 0xdfeeec, 0.95], [0.8, 0xc2d8d6, 0.9], [1, 0xc2d8d6, 0]] },
    { sprite: 'spark', n: 4, life: [0.5, 1], size: [0.16, 0.1], speed: [1, 3], dir: 'fwd', spread: 0.5, grav: 9.8, radius: 0.5, delay: [0.03, 0.45], color: [[0, 0xffffff, 0.9], [1, 0xd4e6e6, 0]] },
  ],
};

// ---------------------------------------------------------------- sounds
export const sounds: Record<string, (sr: number, rnd: () => number) => Float32Array> = {
  /** Panes let go one after another, then the last bits land. */
  x_windows_fall: (sr, rnd) => {
    const n = Math.round(sr * 1.9), o = new Float32Array(n);
    for (let i = 0; i < 75; i++) {
      const t0 = 0.01 + 1.45 * rnd() ** 2.4, f = 2300 + 5200 * rnd(), g = (0.25 + 0.75 * rnd()) * Math.exp(-t0 * 1.5), k = 0.012 + 0.045 * rnd(), a0 = Math.round(t0 * sr), m = Math.min(n - a0, Math.round(k * 5.5 * sr));
      for (let j = 0; j < m; j++) { const t = j / sr; o[a0 + j] += g * Math.exp(-t / k) * Math.min(1, t / 0.0006) * (Math.sin(6.2832 * f * t) + 0.5 * Math.sin(6.2832 * f * 1.53 * t)); }
    }
    return level(o, sr, 0.6);
  },
  /** One beat of an old aftermarket alarm: two notes through a small horn. */
  x_windows_horn: (sr, rnd) => {
    const n = Math.round(sr * 0.5), o = new Float32Array(n), d = 0.99 + 0.02 * rnd(); let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, e = Math.min(1, t / 0.012) * Math.min(1, Math.max(0, (0.44 - t) / 0.04)), x = Math.tanh(1.8 * (Math.sin(6.2832 * 415 * d * t) + Math.sin(6.2832 * 523 * d * t)));
      lp += (x - lp) * 0.22; o[i] = lp * e;
    }
    return level(o, sr, 0.6);
  },
};
function level(o: Float32Array, sr: number, peak: number): Float32Array {
  let p = 1e-6; for (const v of o) p = Math.max(p, Math.abs(v));
  const f = 0.03 * sr; for (let i = 0; i < o.length; i++) o[i] *= (peak / p) * Math.min(1, (o.length - 1 - i) / f);
  return o;
}

// ---------------------------------------------------------------- drawing
const kinds = import.meta.glob('./b-*.ts', { eager: true }) as Record<string, { buildings?: Record<string, (s: { w: number; d: number; h: number }, r: () => number) => BuildingModel> }>;
/** Window positions exactly as the renderer built them: same recipe, same seed. */
function windowsOf(b: Building, cache: Map<string, Win[]>): Win[] {
  const v = b.seed % 5, k = `${b.kind}|${b.w}|${b.d}|${b.h}|${v}`; let q = cache.get(k); if (q) return q; q = [];
  for (const m of Object.values(kinds)) { const fn = m.buildings?.[b.kind]; if (fn) { const r = new Rng(v * 7919 + b.kind.length * 31 + 5); q = fn({ w: b.w, d: b.d, h: b.h }, () => r.next()).windows; } }
  // firing positions that are not glass: roller doors behind the shops, belfry louvres. Nave lights come in pairs either side of a stone bar.
  if (b.kind === 'shop') q = q.filter(p => !(Math.cos(p[3]) < -0.9 && Math.abs(p[1] - 1.3) < 0.01));
  if (b.kind === 'church') q = q.filter(p => p[1] < b.h * 0.5).map((p): Win => (Math.abs(Math.sin(p[3])) > 0.9 ? [p[0], p[1], p[2] + 0.52, p[3]] : p));
  cache.set(k, q); return q;
}
interface Pane { b: number; x: number; y: number; z: number; a: number; s: number }
interface Drape extends Pane { t: number; ph: number; lee: number }
interface Mem { wins: Map<string, Win[]>; base: number[]; read: number; due: { t: number; x: number; y: number; z: number; a: number }[]; holes: Pane[]; bits: Pane[]; drapes: Drape[]; hb: Batch; gb: Batch; cb: Batch; dirty: boolean }
const HOLES = 260, BITS = 200, DRAPES = 48;
const keep = <T>(L: T[], q: T, max: number) => { L.push(q); if (L.length > max) L.shift(); };

function open(v: ViewApi, w: World, m: Mem, e: Broke) {
  const b = w.buildings[e.b]; if (b.dead) return;
  const th = b.rot * Q, c = Math.cos(th), s = Math.sin(th), fresh = w.time - e.t < 1; let n = 0;
  for (const q of windowsOf(b, m.wins)) {
    if ((((Math.round(q[3] / Q) % 4) + 4) % 4) !== e.f || n >= 6) continue; n++;
    const a = q[3] + th, nx = Math.sin(a), nz = Math.cos(a), x = b.x + q[0] * c + q[2] * s, z = b.z - q[0] * s + q[2] * c, sill = m.base[b.id] + q[1];
    if (fresh && m.due.length < 90 && v.far(x, sill, z) < 260) m.due.push({ t: v.time + e.d / (e.nuke ? 170 : 340) + Math.random() * 0.22, x: x + nx * 0.15, y: sill + 0.6, z: z + nz * 0.15, a });
    keep(m.holes, { b: b.id, x: x + nx * 0.05, y: sill + 0.58, z: z + nz * 0.05, a, s: b.kind === 'church' ? 0.5 : 0.85 + 0.3 * Math.random() }, HOLES);
    const gx = x + nx * 0.1, gz = z + nz * 0.1; keep(m.bits, { b: b.id, x: gx, y: v.ground(gx + nx * 0.6, gz + nz * 0.6), z: gz, a, s: 0.9 + 0.35 * Math.random() }, BITS);
    if (HOMES.has(b.kind)) keep(m.drapes, { b: b.id, x: x + nx * 0.09 + nz * 0.28, y: sill + 1.12, z: z + nz * 0.09 - nx * 0.28, a, s: 1, t: v.time, ph: Math.random() * 6.28, lee: nx * w.wind[0] + nz * w.wind[1] }, DRAPES);
  }
  m.dirty = true;
}

export const ext: Ext<St> = {
  id: 'windows', name: 'Broken windows', blurb: 'Big blasts break windows down the street, and now and then set off a car alarm.',
  state: w => ({ mask: w.buildings.map(() => 0), log: [], cars: w.map.props.filter(p => p.k === 'car' || p.k === 'ute').map(p => ({ x: p.x, z: p.z, r: p.r, ok: true })), alarm: null, next: 0, alarms: 0, blasts: 0, far: 0 }),
  sim: {
    on(w, e, s, r) {
      if (e.t !== 'boom') return; const W = wrecks(e), R = reach(e);
      if (W > 0) for (const c of s.cars) if (c.ok && dist(c.x, c.z, e.x, e.z) < W) c.ok = false;
      const A = s.alarm; if (A && W > 0 && dist(A.x, A.z, e.x, e.z) < W) s.alarm = null;
      if (R <= 0) return; if (shatter(w, s, e, R)) s.blasts++;
      if (e.size === 'nuke' || s.alarm || w.time < s.next) return;
      const L = s.cars.filter(c => c.ok && dist(c.x, c.z, e.x, e.z) < R + 12); if (!L.length) return;
      if (!r.chance(ALARM_CHANCE)) { s.next = w.time + 8; return; }
      const c = r.pick(L), from = w.time + 0.6, to = from + r.range(9, 15); s.alarm = { x: c.x, z: c.z, r: c.r, from, to }; s.next = to + ALARM_GAP; s.alarms++;
    },
    second(w, s) { if (s.alarm && w.time > s.alarm.to) s.alarm = null; },
  },
  view: {
    init(v, w) {
      const m = v.mem as Mem; m.wins = new Map(); m.read = 0; m.due = []; m.holes = []; m.bits = []; m.drapes = []; m.dirty = false;
      m.base = w.buildings.map(b => { const [ew, ed] = extent(b); let y = 1e9; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) y = Math.min(y, w.ground(b.x + (i * ew) / 2, b.z + (j * ed) / 2)); return Math.max(y, w.ground(b.x, b.z) - 0.8) + 0.02; });
      for (const b of w.buildings) if (!BLIND.has(b.kind)) windowsOf(b, m.wins);
      m.hb = v.batch(hole(), HOLES); m.gb = v.batch(litter(), BITS); m.cb = v.batch(curtain(), DRAPES, true); v.root.add(m.hb.mesh, m.gb.mesh, m.cb.mesh);
    },
    event(v, w, e) {
      const m = v.mem as Mem;
      if (e.t === 'collapse') m.dirty = true;
      else if (e.t === 'crater') for (const p of m.bits) if (dist(p.x, p.z, e.x, e.z) < e.r * 1.5 + 2) { p.y = v.ground(p.x + Math.sin(p.a) * 0.6, p.z + Math.cos(p.a) * 0.6); m.dirty = true; }
    },
    frame(v, w, s, dt) {
      const m = v.mem as Mem; while (m.read < s.log.length) open(v, w, m, s.log[m.read++]);
      for (let i = m.due.length - 1; i >= 0; i--) { const q = m.due[i]; if (v.time < q.t) continue; v.fx('x_windows_glass', q.x, q.y, q.z, 1, [Math.sin(q.a), 0, Math.cos(q.a)], v.quality === 'low' ? 0.5 : 1); m.due[i] = m.due[m.due.length - 1]; m.due.pop(); }
      if (m.dirty) {
        m.dirty = false; const up = (p: Pane) => !w.buildings[p.b].dead; m.holes = m.holes.filter(up); m.bits = m.bits.filter(up); m.drapes = m.drapes.filter(up);
        m.holes.forEach((p, i) => m.hb.set(i, p.x, p.y, p.z, p.a, p.s)); m.hb.commit(m.holes.length);
        m.bits.forEach((p, i) => m.gb.set(i, p.x, p.y, p.z, p.a, p.s)); m.gb.commit(m.bits.length);
      }
      let n = 0; const T = v.time;
      for (const p of m.drapes) {
        if (w.buildings[p.b].burn > 0 || v.far(p.x, p.y, p.z) > 240) continue;
        // flung out by the blast, then hanging and stirring; more on the side the wind pulls from
        const kick = Math.exp(-(T - p.t) / 1.3), lee = Math.max(0, p.lee), gust = 0.5 + 0.5 * Math.sin(T * 0.7 + p.ph), lift = 0.1 + lee * 0.3 * (0.5 + gust) + kick * 0.95 + Math.sin(T * 3.1 + p.ph) * (0.04 + 0.07 * lee);
        m.cb.set(n++, p.x, p.y, p.z, p.a, 1, -Math.min(1.35, Math.max(0.05, lift)), Math.sin(T * 2.3 + p.ph * 2) * (0.03 + 0.05 * lee), 2, 0, p.ph / 6.283);
      }
      if (n || m.cb.mesh.count) m.cb.commit(n);
      const A = s.alarm; if (A && w.time > A.from && w.time < A.to && (w.time - A.from) % HONK < 0.45 && v.every('blink', 0.1, dt) && v.far(A.x, 0, A.z) < 260) v.light(A.x, v.ground(A.x, A.z) + 1.1, A.z, 7, [2.6, 1.2, 0.25], 0.14); // hazard lights, in time with the horn
    },
  },
  sound: {
    frame(a, w, s) {
      const L = s.log; let i: number = a.mem.read ?? 0, best: Broke | null = null, bd = 150;
      for (; i < L.length; i++) { const b = w.buildings[L[i].b], d = a.far(b.x, b.z); if (w.time - L[i].t < 1 && d < bd) { bd = d; best = L[i]; } } a.mem.read = i;
      if (best) { const b = w.buildings[best.b]; a.play('x_windows_fall', 0.32, { x: b.x, z: b.z, ref: 30, gap: 4, delay: 0.15 + best.d / (best.nuke ? 170 : 340) }); }
      const A = s.alarm; if (!A || w.time < A.from || w.time > A.to) return;
      const k = Math.floor((w.time - A.from) / HONK), id = A.from + k * HONK; if (a.mem.beat === id) return; a.mem.beat = id;
      if (a.far(A.x, A.z) < 170) a.play('x_windows_horn', 0.2, { x: A.x, z: A.z, ref: 22 });
    },
  },
  probe: (w, s) => ({ blastsThatBrokeGlass: s.blasts, facadesBroken: s.log.length, buildings: s.mask.filter(q => q > 0).length, ofBuildings: w.buildings.length, furthestMetres: Math.round(s.far), parkedCars: s.cars.length, alarms: s.alarms }),
};
