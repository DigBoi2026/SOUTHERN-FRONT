// What is new in round 24: the theme song. Mostly for the ears.
import type { Scene, Stage } from './main'; import type { Unit } from '../sim/world';
export const music = 0.6;
let L: Unit[] = [], done = false; const X = 1410, Z = 1345;
const hold = (s: Stage) => { (s.g as any).mus = 1e9; for (const u of L) { u.hp = u.def.hp; u.seenT = 1e9; } };
export const scenes: Scene[] = [
  { title: 'Dust and Iron', sub: 'The theme song plays on the menu', sec: 8, async setup(s) { s.cam(1024, 1024, 260, 0.1, -0.1); done = false; await s.run(1); }, each(s, t) { hold(s); if (!done) { done = true; s.g.audio.music('menu'); } s.cam(1024, 1024, 260 - 90 * t, 0.1 + 0.7 * t, -0.1); } },
  { title: 'Guns first', sub: 'The ordinary music drops back whenever the shooting starts', sec: 5, async setup(s) { L = [['abrams', 0], ['boxer', 0], ['m1a1', 0], ['at', 0], ['abrams', 1], ['boxer', 1], ['bushmaster', 1], ['at', 1]].map(([id, T], i) => s.put(id as string, T as 0 | 1, X - 36 + (i % 4) * 24, Z + (T ? -48 : 48))); s.cam(X, Z, 150, 0.3); await s.run(1); done = false; }, each(s, t) { hold(s); if (!done) { done = true; s.g.audio.music('battle'); } if (t > 0.35) s.free(...L); s.cam(X, Z, 150, 0.3 + 0.1 * t); } },
  { title: 'Key moments', sub: 'The strong part builds, then comes in over the guns. Two to four times a match', sec: 12, setup(s) { done = false; hold(s); }, each(s, t) { hold(s); if (!done) { done = true; s.g.audio.swell('full'); } s.cam(X, Z, 150 - 25 * t, 0.4 + 0.5 * t); } },
  { title: 'Zoom in and it fades', sub: 'Close to a unit the music goes and you hear only the fight', sec: 7, setup() {}, each(s, t) { hold(s); const k = Math.min(1, Math.max(0, (t - 0.1) / 0.35)), q = k * k * (3 - 2 * k); s.cam(X - 12 * q, Z + 48 * q, 125 - 100 * q, 0.9); } },
];
