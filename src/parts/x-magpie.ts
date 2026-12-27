// When a long fight dies down and the ground stays quiet, one magpie starts up from a tree nearby. Sound only: it changes nothing in the battle.
// The song is three separate phrases, so the bird stops between phrases if the shooting starts again.
import type { Ext } from '../sim/ext';
import type { World } from '../sim/world';
import type { SoundApi } from '../ui/exttypes';

/** metres around the tree that must be quiet, seconds of quiet, and seconds the fight must have lasted before it */
const R = 120, QUIET = 25, FIGHT = 20;
/** and the wider ground around the camera must have been still for this long, so the bird never sings over a fight next door */
const HUSH = 8;
interface Perch { i: number; x: number; z: number; /** last shot or blast nearby, and last second counted */ last: number; sec: number; /** seconds of the current fight that had shooting in them */ fight: number; }
interface St { p: Perch[]; lulls: number; singable: number; long: number }

// ---------------------------------------------------------------- the voice
const TAU = Math.PI * 2;
type Note = [t: number, d: number, f0: number, f1: number, f2: number, amp: number, roll?: number, second?: number];
/** Flute notes that slide from f0 through f1 to f2. `roll` is the gargle in a note (Hz); `second` is the other side of the bird's voice box, singing its own pitch (a ratio). */
function carol(sr: number, rnd: () => number, len: number, notes: Note[]): Float32Array {
  const n = Math.round(len * sr), dry = new Float32Array(n);
  for (const [t, d, f0, f1, f2, amp, roll = 0, second = 0] of notes) {
    const i0 = Math.round(t * sr), m = Math.round(d * sr), k = 1 + (rnd() - 0.5) * 0.012, att = Math.min(0.03, d * 0.25), rel = Math.min(0.07, d * 0.4), wob = rnd() * TAU; let a = 0, b = 0, br = 0;
    for (let i = 0; i < m && i0 + i < n; i++) {
      const s = i / sr, u = i / m, v = 1 - u, f = (v * v * f0 + 2 * u * v * (2 * f1 - (f0 + f2) / 2) + u * u * f2) * k * (1 + 0.004 * Math.sin(TAU * 7 * s + wob));
      const g = roll ? Math.sin(TAU * roll * s + wob) : 0, ff = f * (1 + 0.035 * g);
      a += TAU * ff / sr; b += TAU * f * (second || 1) * (1 - 0.02 * g) / sr; br += (rnd() * 2 - 1 - br) * 0.25;
      const env = Math.min(1, s / att) * Math.min(1, (d - s) / rel), e = env * env * (3 - 2 * env) * (1 - 0.32 * (0.5 + 0.5 * g) * (roll ? 1 : 0)) * (0.82 + 0.18 * Math.sin(Math.PI * u));
      let y = Math.sin(a) + 0.13 * Math.sin(2 * a) + 0.05 * Math.sin(3 * a) + 0.035 * br; if (second) y = 0.72 * y + 0.5 * Math.sin(b) + 0.05 * Math.sin(2 * b);
      dry[i0 + i] += amp * e * y;
    }
  }
  // Open air: a dull slap off the tree line, then a thin scatter of leaves and trunks.
  const out = dry.slice(), dull = new Float32Array(n); let q = 0; for (let i = 0; i < n; i++) { q += (dry[i] - q) * 0.2; dull[i] = q; }
  for (let j = 0; j < 36; j++) { const at = 0.03 + 0.62 * Math.pow(rnd(), 1.4), g = (rnd() < 0.5 ? -1 : 1) * 0.085 * Math.exp(-at / 0.24), o = Math.round(at * sr); for (let i = o; i < n; i++) out[i] += g * dull[i - o]; }
  { const o = Math.round(0.21 * sr); for (let i = o; i < n; i++) out[i] += 0.12 * dull[i - o]; }
  let pk = 1e-6; for (const v of out) pk = Math.max(pk, Math.abs(v)); const tail = Math.round(0.15 * sr); for (let i = 0; i < n; i++) out[i] *= 0.8 / pk * Math.min(1, (n - 1 - i) / tail); return out;
}
// Low gargled opening, the full two-voiced carol, then a short answer that falls away.
const OPEN: Note[] = [[0.02, 0.17, 760, 840, 800, 0.5, 34], [0.23, 0.12, 980, 1060, 900, 0.6], [0.37, 0.2, 720, 690, 760, 0.6, 38, 1.34], [0.62, 0.13, 1080, 1220, 1150, 0.7], [0.77, 0.34, 880, 820, 700, 0.7, 30, 1.27]];
const MAIN: Note[] = [[0.02, 0.15, 820, 940, 880, 0.6, 36], [0.19, 0.11, 1180, 1290, 1080, 0.7], [0.32, 0.16, 860, 800, 890, 0.7, 40, 1.4], [0.5, 0.1, 1240, 1400, 1300, 0.8], [0.62, 0.3, 1020, 960, 1050, 0.9, 32, 1.52], [0.97, 0.12, 1460, 1650, 1420, 0.9], [1.11, 0.4, 1180, 1100, 960, 1, 28, 1.33], [1.57, 0.13, 900, 1010, 930, 0.7, 42], [1.72, 0.12, 1260, 1350, 1160, 0.75], [1.87, 0.46, 980, 860, 730, 0.85, 26, 1.25]];
const LAST: Note[] = [[0.02, 0.13, 900, 1010, 960, 0.6, 38], [0.17, 0.12, 1300, 1460, 1240, 0.8], [0.31, 0.32, 1060, 1000, 900, 0.85, 31, 1.37], [0.69, 0.14, 820, 880, 800, 0.5, 40], [0.86, 0.5, 940, 800, 660, 0.6, 24, 1.26]];
export const sounds: Record<string, (sr: number, rnd: () => number) => Float32Array> = { x_magpie_open: (sr, r) => carol(sr, r, 1.95, OPEN), x_magpie_carol: (sr, r) => carol(sr, r, 3.2, MAIN), x_magpie_last: (sr, r) => carol(sr, r, 2.2, LAST) };
/** phrase and the seconds to wait before the next one starts */
const SONG: [string, number][] = [['x_magpie_open', 2.4], ['x_magpie_carol', 4.2], ['x_magpie_last', 0]];

// ---------------------------------------------------------------- when it sings
/** Never at night, in rain, in thick dust, or in a tree that is gone or has fire near it. */
const weather = (w: World) => w.map.env.time !== 'night' && w.rain < 0.15 && w.dust < 0.5;
const nearFire = (w: World, p: Perch) => w.burning.some(c => Math.hypot((c % 160) * 4 + 2 - p.x, Math.floor(c / 160) * 4 + 2 - p.z) < 45);
const settled = (w: World, p: Perch) => p.fight >= FIGHT && w.time - p.last >= QUIET && w.time - p.last < 150;
const noise = (w: World, e: any): [number, number] | null => { if (e.t === 'shot' || e.t === 'gunfire') { const u = w.units.get(e.u); return u ? [u.x, u.z] : null; } return e.t === 'boom' || e.t === 'collapse' && (e = w.buildings[e.b]) ? [e.x, e.z] : null; };
interface Mem { loud: number; sung: number; next: number; song: { p: Perch; i: number; t: number } | null }

export const ext: Ext<St> = {
  id: 'magpie', name: 'Magpie after the fight', blurb: 'When a long fight goes quiet, a magpie may start up nearby.',
  state(w) { const p: Perch[] = []; w.map.trees.forEach((t, i) => { if (p.length < 60 && !p.some(q => Math.hypot(q.x - t.x, q.z - t.z) < 62)) p.push({ i, x: t.x, z: t.z, last: -1, sec: -1, fight: 0 }); }); return { p, lulls: 0, singable: 0, long: 0 }; },
  sim: {
    on(w, e, s) {
      const at = noise(w, e); if (!at) return; const sec = Math.floor(w.time);
      for (const p of s.p) { const dx = p.x - at[0], dz = p.z - at[1]; if (dx * dx + dz * dz > R * R) continue; if (w.time - p.last >= QUIET) p.fight = 0; if (p.sec !== sec) { p.sec = sec; p.fight++; } p.last = w.time; }
    },
    second(w, s) { for (const p of s.p) { const q = w.time - p.last; if (p.fight < FIGHT) continue; s.long = Math.max(s.long, q); if (q >= QUIET && q < QUIET + 1) { s.lulls++; if (weather(w) && w.treeAlive[p.i] && !nearFire(w, p)) s.singable++; } } },
  },
  sound: {
    event(a, w, e) { const at = noise(w, e); if (at && a.far(at[0], at[1]) < R + 40) (a.mem as Mem).loud = w.time; },
    frame(a, w, s) {
      const m = a.mem as Mem; m.loud ??= 0; m.sung ??= 0; m.next ??= 0; if (w.over) return;
      if (m.song) { const g = m.song; if (w.time < g.t) return; if (m.loud > g.t - 6 || !w.treeAlive[g.p.i]) { m.song = null; return; } phrase(a, w, m); return; }
      if (m.sung >= 2 || w.time < m.next || w.time - m.loud < HUSH || !weather(w)) return;
      let best: Perch | null = null, bd = 130; for (const p of s.p) { if (!settled(w, p) || !w.treeAlive[p.i]) continue; const d = a.far(p.x, p.z); if (d < bd) { bd = d; best = p; } }
      if (!best || nearFire(w, best)) return; m.sung++; m.next = w.time + 240; m.song = { p: best, i: 0, t: w.time }; phrase(a, w, m);
    },
  },
  probe: (w, s) => ({ perches: s.p.length, lulls: s.lulls, singable: s.singable, longestQuiet: Math.round(s.long) }),
};
function phrase(a: SoundApi, w: World, m: Mem) { const g = m.song!, [id, wait] = SONG[g.i]; a.play(id, 0.6, { x: g.p.x, y: w.ground(g.p.x, g.p.z) + 9, z: g.p.z, ref: 75 }); g.t = w.time + wait; if (++g.i >= SONG.length) m.song = null; }
