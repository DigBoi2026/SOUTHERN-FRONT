// The theme song in battle. "Dust and Iron" plays whole on the menu; in a match only its strong, fast part comes in, at a few key moments.
// The rest of the time the score sits under the sound effects. Pure numbers, no sound card: audio.ts asks this what to do.
import { clamp, smooth } from '../sim/core';

/** Where things are in the song, in seconds. It runs at exactly 100 beats a minute, so a bar is 2.4 s and any two bar lines can be joined. */
export const BAR = 2.4, SONG = { /** two bars of build-up and a held breath */ rise: 69.024, /** the drums come in */ drop: 73.824, /** eight bars later */ eight: 93.024, /** the drums stop and the horns answer */ horns: 105.024, /** the last note has died away */ end: 117 };
/** What to play: pieces of the song end to end, [from, to]. Short is 36 s with 19 of drums, full is 48 with 31. */
export const PARTS: Record<'short' | 'full' | 'win', [number, number][]> = {
  short: [[SONG.rise, SONG.eight], [SONG.horns, SONG.end]], full: [[SONG.rise, SONG.end]], win: [[SONG.eight, SONG.end]],
};
/** The menu: straight in at the build-up, then the loud second half of the song round and round. The loop is 29 whole bars, so the join cannot be heard. */
export const MENU = { from: SONG.rise, a: SONG.drop - 16 * BAR, b: SONG.horns };
export const lasts = (k: keyof typeof PARTS) => PARTS[k].reduce((s, [a, b]) => s + b - a, 0);
/** Seconds: none before this, at least this long between two, and how long a moment stays worth marking. */ const FIRST = 150, GAP = 165, FRESH = 5;
/** In one match, not counting the last one, which is kept for the finish. */ const MOST = 3;
/** Seconds to go when the last one starts, so that it ends with the match, and how full the control bar must be for the same. */ const LAST = 46, NEARLY = 84;
/** A big fight: this many units firing, this many of them ours, for this long. */ const HOT = 13, OURS = 4, HOLD = 6;

export interface Scene { /** match time and seconds to go, both in seconds */ time: number; left: number; /** units that fired in the last few seconds: all, and ours */ hot: number; ours: number; /** control bar, -100 to 100 */ dom: number; /** nothing else has the floor: no silence, no last strike */ free: boolean; /** close in on a unit, 0 to 1 */ close: number }

export class Swell {
  /** how many so far */ n = 0; /** why the last one came in */ why = ''; private at = -1e9; private last = false; private fight = 0; private was = -1; private mark = { t: -1e9, why: '' }; private held = new Map<number, number>();
  /** Something worth marking has just happened. */
  moment(time: number, why: string) { this.mark = { t: time, why }; }
  /** A point has changed hands. Only one won back or taken off the other side counts, never open ground. */
  cap(time: number, p: number, team: number) { if (team < 0) return; const h = this.held.get(p); this.held.set(p, team); if (h !== undefined && h !== team) this.moment(time, 'point'); }
  /** Call a couple of times a second. Says what to start now, if anything. */
  step(s: Scene): 'short' | 'full' | null {
    const dt = this.was < 0 ? 0 : clamp(s.time - this.was, 0, 2); this.was = s.time; const big = s.hot >= HOT && s.ours >= OURS; this.fight = big ? this.fight + dt : Math.max(0, this.fight - dt * 2);
    if (!s.free || s.close > 0.4) return null;
    if (!this.last && s.time > FIRST && (s.left <= LAST && s.left > 8 || Math.abs(s.dom) >= NEARLY) && s.time - this.at > lasts('short') + 20) { this.last = true; return this.go(s.time, 'finish', 'full'); }
    if (this.last || s.time < FIRST || this.n >= MOST || s.time - this.at < GAP || s.left < LAST + lasts('short') + 30) return null;
    if (s.time - this.mark.t <= FRESH && s.hot >= 4) return this.go(s.time, this.mark.why, 'short');
    return this.fight >= HOLD ? this.go(s.time, 'fight', 'short') : null;
  }
  private go(t: number, why: string, k: 'short' | 'full') { this.n++; this.at = t; this.why = why; this.fight = 0; this.mark.t = -1e9; return k; }
}

/** How much of the ordinary score is left under this much noise from the guns (loudness of the effects, 0 to 1). */
export const under = (noise: number) => 1 - 0.72 * smooth(0.02, 0.12, noise);
/** What the effects keep while the theme is at the front. Close in on a unit there is no theme to make room for. */
export const room = (swell: number, close: number) => 1 - 0.4 * swell * (1 - close);
