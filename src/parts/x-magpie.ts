// When a long fight dies down and the ground stays quiet, one magpie stirs in a tree nearby. Sound only: it changes nothing in the battle.
// It comes as three separate sounds, so the bird stops between them if the shooting starts again.
import { SFX_KIT } from './a-sfx';
import type { Ext } from '../sim/ext';
import type { World } from '../sim/world';
import type { SoundApi } from '../ui/exttypes';

/** metres around the tree that must be quiet, seconds of quiet, and seconds the fight must have lasted before it */
const R = 120, QUIET = 25, FIGHT = 20;
/** and the wider ground around the camera must have been still for this long, so the bird never sings over a fight next door */
const HUSH = 8;
interface Perch { i: number; x: number; z: number; /** last shot or blast nearby, and last second counted */ last: number; sec: number; /** seconds of the current fight that had shooting in them */ fight: number; }
interface St { p: Perch[]; lulls: number; singable: number; long: number }

// ---------------------------------------------------------------- the sound
/** Wings and leaves, never a call: a song that slides and repeats is heard as an alarm. A bird shuffles in dry leaves, claps its wings n times and settles. */
function stir(sr: number, rnd: () => number, len: number, at: number, beats: number): Float32Array {
  const k = new Take(sr, rnd, len); k.grit(0.02, at + 0.1, flat(46), t => 0.5 * Math.min(1, t * 6), 1100, 4200, 0.004, 0.02);
  let t = at; for (let i = 0; i < beats; i++) { const g = 0.9 - 0.6 * i / beats; k.noise(t, 0.09, BP, 0.7, glide(1100, 420, 0.03), ad(0.014, 0.022, g)).noise(t, 0.08, LP, 0.8, flat(260), ad(0.012, 0.02, g)); t += k.u(0.075, 0.105); }
  return k.noise(at, len - at - 0.15, HP, 0.7, flat(2400), ad(0.08, 0.35, 0.16)).grit(t, 0.6, u => 70 * Math.exp(-u / 0.25), dec(0.3, 0.45), 900, 3800, 0.004, 0.02).space(0.12, 0.5, 2200).out(1, 0.15);
}
const { Take, glide, ad, dec, flat, LP, HP, BP } = SFX_KIT;
export const sounds: Record<string, (sr: number, rnd: () => number) => Float32Array> = { x_magpie_open: (sr, r) => stir(sr, r, 1.9, 0.6, 4), x_magpie_carol: (sr, r) => stir(sr, r, 2.6, 0.7, 11), x_magpie_last: (sr, r) => stir(sr, r, 1.8, 0.4, 3) };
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
  id: 'magpie', name: 'Magpie after the fight', blurb: 'When a long fight goes quiet, a magpie may stir in a tree nearby.',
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
