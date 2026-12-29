// The effects and the sound of vehicles dying: see render/demise.ts, which moves them. Nothing here touches a fight.
import type { Ext } from '../sim/ext';
import type { Emitter } from '../render/fxtypes';
import { LASTS, ending, type End } from '../render/demise';
import { plan } from '../render/flight';

const HOT: Emitter['color'] = [[0, 0xfffaf0, 1], [0.35, 0xffd890, 0.95], [1, 0xd0500c, 0]], ION: Emitter['color'] = [[0, 0xffffff, 1], [0.3, 0xbfe0ff, 0.95], [1, 0x3a58ff, 0]];
export const fx: Record<string, Emitter[]> = {
  // propellant burning under pressure: a hard white root, a tall orange plume, sparks carried up in it
  x_dem_jet: [
    { sprite: 'fire', n: 2, life: [0.22, 0.6], size: [0.6, 2], speed: [15, 30], dir: 'fwd', spread: 0.09, drag: 1.6, radius: 0.15, color: [[0, 0xfff4d8, 1], [0.25, 0xffb850, 0.95], [1, 0x9a2c08, 0]], glow: 9, soot: 0.3 },
    { sprite: 'spark', n: 2, life: [0.4, 1.2], size: [0.3, 0.12], speed: [16, 38], dir: 'fwd', spread: 0.2, drag: 0.9, grav: 9.8, color: HOT, glow: 9 },
    { sprite: 'puff', n: 0.7, life: [2, 4.5], size: [1, 4.2], speed: [9, 17], dir: 'fwd', spread: 0.14, drag: 1.3, wind: 0.8, grav: -0.8, color: [[0, 0x2c2824, 0], [0.15, 0x2c2824, 0.6], [1, 0x5c5750, 0]] },
  ],
  // one round going off by itself
  x_dem_round: [
    { sprite: 'flash', n: 1, life: [0.04, 0.07], size: [0.9, 1.4], speed: [0, 0], dir: 'up', spread: 0, color: HOT, glow: 12 },
    { sprite: 'spark', n: 1, life: [0.45, 0.9], size: [0.42, 0.24], speed: [45, 100], dir: 'fwd', spread: 0.05, drag: 0.5, grav: 9.8, bounce: 0.5, color: HOT, glow: 12 },
    { sprite: 'spark', n: 4, life: [0.15, 0.45], size: [0.22, 0.08], speed: [6, 20], dir: 'fwd', spread: 0.5, drag: 1.5, grav: 9.8, bounce: 0.4, color: HOT, glow: 8 },
  ],
  x_dem_ring: [{ sprite: 'dust', n: 26, life: [0.8, 2.2], size: [1, 3.6], speed: [16, 30], dir: 'disc', spread: 0.15, drag: 2.6, wind: 0.4, earth: 0.7, color: [[0, 0xb0a084, 0.6], [1, 0xbcae94, 0]] }],
  // earth off the nose of something being dragged through it
  x_dem_dirt: [
    { sprite: 'debris', n: 6, life: [0.9, 2], size: [0.2, 0.2], speed: [5, 14], dir: 'fwd', spread: 0.45, grav: 9.8, spin: 9, bounce: 0.15, earth: 0.8, radius: 0.5, color: [[0, 0x5e442a, 1], [0.9, 0x5e442a, 1], [1, 0x5e442a, 0]] },
    { sprite: 'dust', n: 2, life: [0.9, 2.4], size: [0.7, 2.8], speed: [3, 9], dir: 'fwd', spread: 0.5, drag: 2, wind: 0.5, earth: 0.8, color: [[0, 0x7a5f42, 0.7], [0.4, 0x8c7252, 0.45], [1, 0xa08a6a, 0]] },
  ],
  x_dem_arc: [
    { sprite: 'flash', n: 1, life: [0.03, 0.06], size: [0.8, 1.2], speed: [0, 0], dir: 'up', spread: 0, color: ION, glow: 13 },
    { sprite: 'spark', n: 7, life: [0.1, 0.35], size: [0.26, 0.1], speed: [6, 22], dir: 'fwd', spread: 0.7, drag: 2.2, grav: 4, color: ION, glow: 10 },
  ],
  x_dem_ion: [
    { sprite: 'flash', n: 1, life: [0.14, 0.2], size: [7, 10], speed: [0, 0], dir: 'up', spread: 0, color: ION, glow: 20 },
    { sprite: 'spark', n: 60, life: [0.3, 1.1], size: [0.55, 0.2], speed: [18, 58], dir: 'sphere', spread: 1, drag: 1.3, grav: 7, bounce: 0.4, color: ION, glow: 11 },
    { sprite: 'dust', n: 24, life: [0.7, 1.8], size: [1, 3.2], speed: [20, 36], dir: 'disc', spread: 0.1, drag: 2.8, color: [[0, 0xc8dcf4, 0.6], [1, 0xb8b4ac, 0]] },
  ],
};
/** what is heard after the hit itself: sound, seconds after, volume, metres it stays loud, pitch */
type Cue = [string, number, number, number, number];
const many = (id: string, a: number, b: number, n: number, v: number, rate = 1): Cue[] => Array.from({ length: n }, (_, i) => [id, a + ((b - a) * (i + Math.random() * 0.8)) / n, v * (0.6 + Math.random() * 0.4), 60, rate * (0.85 + Math.random() * 0.3)]);
const CUES: Record<End, () => Cue[]> = {
  plain: () => [], toss: () => [['land_thud', 3.1, 1, 70, 0.7]], popped: () => [['metal_hit', 1.05, 1, 60, 0.6], ['land_thud', 1.05, 0.7, 60, 0.8]],
  cookoff: () => [['rocket', 0.2, 0.8, 90, 0.7], ['rocket', 1.5, 0.9, 90, 0.8], ...many('snap', 0.4, 3.2, 9, 0.6), ['explosion_bomb', 3.3, 1, 170, 1.05], ['land_thud', 6.3, 0.9, 70, 0.7]],
  crackle: () => [...many('snap', 0.2, 6, 26, 0.7), ...many('explosion_small', 0.8, 6, 6, 0.4, 1.2), ['explosion_shell', 6.2, 1, 130, 1]],
  brew: () => [['explosion_shell', 1.6, 1, 130, 0.8]], slew: () => [...many('metal_hit', 0.3, 3.8, 6, 0.5, 0.6), ['explosion_shell', 4, 1, 130, 0.95]],
  flip: () => [['land_thud', 1.15, 1, 80, 0.7], ['metal_hit', 1.2, 0.9, 60, 0.55]],
  plough: () => [...many('metal_hit', 0.3, 9, 11, 0.4, 0.5), ...many('x_dem_whine', 0.1, 8.4, 6, 0.8), ...many('land_thud', 0.4, 8.8, 9, 0.45, 0.8), ['explosion_shell', 9.9, 1, 140, 0.95]],
  bounce: () => [['x_dem_whine', 0, 1, 90, 1.5], ['land_thud', 2, 1, 90, 0.6], ['explosion_shell', 2, 1, 140, 0.9]], surge: () => [...many('x_dem_zap', 0.1, 2.5, 12, 0.7), ['rail_charge', 1.1, 1, 90, 0.8], ['explosion_bomb', 2.6, 0.9, 160, 1.3]],
  topple: () => [['x_dem_zap', 0.45, 0.9, 60, 0.7], ...many('metal_hit', 0.3, 1.8, 5, 0.6, 0.5), ['land_thud', 3.05, 1, 130, 0.5], ['collapse', 3.02, 0.7, 120, 1.25], ['metal_hit', 3.12, 1, 90, 0.45], ['explosion_shell', 3.8, 1, 150, 0.85]],
  skid: () => [...many('metal_hit', 0.1, 2.2, 8, 0.6, 0.7), ['explosion_shell', 2.4, 1, 130, 1]],
};
export const sounds = {
  /** lift fans running away: a rough rising and falling howl */
  /** an aircraft going in: the airframe tearing the air, blades thudding slower and slower, and the engine coughing. It was a wavering whine once. */
  x_dem_whine: (sr: number, r: () => number) => { const n = Math.floor(sr * 1.9), d = new Float32Array(n), v = 0.9 + r() * 0.2; let a = 0, lp = 0, l2 = 0, lo = 0, ph = 0; for (let i = 0; i < n; i++) { const t = i / sr, e = Math.min(1, t * 6) * Math.min(1, (1.9 - t) * 4), w = r() * 2 - 1; ph += (15 - 3.6 * t) * v / sr; const beat = Math.pow(0.5 + 0.5 * Math.cos(6.2832 * ph), 4), cut = 0.05 + 0.07 * t / 1.9; lp += (w - lp) * cut; l2 += (lp - l2) * cut * 1.6; lo += (w - lo) * 0.018; a += (58 - 9 * t) * (1 + 0.05 * Math.sin(t * 61)) * v / sr; d[i] = e * Math.tanh(1.5 * l2 * (0.7 + 0.6 * t) + 2.4 * lo * (0.35 + beat) + 1.3 * lp * beat + 0.2 * Math.sin(6.2832 * a) * (0.6 + 0.4 * Math.sin(t * 74))) * 0.9; } d[n - 1] = 0; return d; },
  /** a fuse box going: one dry snap and a scrape of burnt air */
  x_dem_zap: (sr: number, r: () => number) => { const n = Math.floor(sr * 0.22), d = new Float32Array(n); let a = 0, b = 0, g = 1, pk = 1e-6; for (let i = 0; i < n; i++) { if (i % 170 === 0) g = 0.25 + 0.75 * r(); const t = i / sr; a += (r() * 2 - 1 - a) * 0.28; b += (a - b) * 0.05; d[i] = (a - b) * (3 * Math.exp(-t / 0.004) + g * Math.exp(-t / 0.05)) * Math.min(1, i / 8) * Math.min(1, (n - 1 - i) / 300); pk = Math.max(pk, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] *= 0.6 / pk; return d; },
};

export const ext: Ext<{ n: Partial<Record<End, number>>; air: number }> = {
  id: 'demise', name: 'Ways to go', blurb: 'Vehicles cook off, flip, lose their turrets or plough circles. Helicopters spin in.',
  state: () => ({ n: {}, air: 0 }),
  sim: { on(w, e, s) { if (e.t !== 'died' || e.how !== 'boom') return; const u = w.units.get(e.u); if (!u) return; if (u.def.cls === 'air') { s.air++; return; } const k = ending(w, u, e.by); s.n[k] = (s.n[k] ?? 0) + 1; } },
  sound: { event(a, w, e) {
    if (e.t !== 'died' || e.how !== 'boom') return; const u = w.units.get(e.u); if (!u || a.far(u.x, u.z) > 420 || (a.team >= 0 && !w.visibleCell(a.team as 0 | 1, u.x, u.z))) return; const at = { x: u.x, y: u.y, z: u.z };
    if (u.def.cls === 'air') { const h = u.y - w.ground(u.x, u.z); if (h < 3) return; const q = plan(u, h); a.play('x_dem_whine', 0.8, { ...at, ref: 90, rate: 1.2 }); if (q.T > 2.4) a.play('x_dem_whine', 0.9, { ...at, ref: 90, rate: 1.5, delay: q.T - 1.4 }); a.play('explosion_shell', 1, { ...at, ref: 150, delay: q.T }); return; }
    for (const [id, t, v, ref, rate] of CUES[ending(w, u, e.by)]()) a.play(id, v, { ...at, ref, rate, delay: t });
  } },
  probe: (_w, s) => ({ plain: 0, ...(s.n as Record<string, number>), aircraft: s.air, longest: LASTS.plough }),
};
