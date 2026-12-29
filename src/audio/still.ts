// The quiet between shots. Close in on the ground, the music and the noise of the battle fall away until there is mostly wind,
// and the first shot or blast to break it carries further and lands a touch harder. Stay for the whole firefight and the noise fills back in, but the music does not.
// Pure numbers, no sound card: audio.ts asks this what to do. It never hints at an enemy nobody on your side can see.
import { clamp, smooth } from '../sim/core';

/** Metres from the camera to what it looks at: all the way in, and the point where the ordinary mix is back. */
export const NEAR = 38, OUT = 85;
/** seconds without a sharp sound close by before it starts to feel still, and until it is as still as it gets */ const SETTLE = 1.5, DEEP = 6;
/** seconds of quiet a shot must break to count as breaking it */ const GAP = 1.1;
/** What breaks a silence. Everything else plays as it always did. */
const SHARP = new Set(['rifle', 'rifle_3030', 'mg', 'pistol', 'autocannon', 'tank_gun', 'arty_fire', 'missile', 'rail_whip', 'rail_needle', 'rail_burst', 'rail_tank', 'railgun', 'explosion_small', 'explosion_shell', 'explosion_arty', 'explosion_bomb', 'collapse', 'x_fuel_boom', 'x_pit_boom', 'x_rod_hit']);
export const sharp = (id: string) => SHARP.has(id);
/** The noise of the place. Wind and rain stay: they are what silence sounds like out here. */
const BED = new Set(['birds_day', 'night_crickets', 'distant_battle', 'generator', 'fire']), MOTORS = new Set(['engine_diesel', 'engine_turbine', 'engine_hover', 'engine_jet', 'rotor', 'tracks']);

export class Still {
  /** how close the camera is, 0..1, and how still it has become, 0..1 */ close = 0; k = 0; private last = -99; private cut = -99;
  /** once a frame. now in seconds, d = camera distance; off for menus and spectated intros */
  step(now: number, dt: number, d: number, on: boolean) {
    const want = on ? 1 - smooth(NEAR, OUT, d) : 0; this.close += (want - this.close) * Math.min(1, dt * (want > this.close ? 0.9 : 1.8));
    const lull = this.close * (0.45 + 0.55 * smooth(SETTLE, DEEP, now - this.last)); this.k += (lull - this.k) * Math.min(1, dt * (lull > this.k ? 0.7 : 5)); if (this.k < 0.002) this.k = 0;
  }
  /** A sharp sound of loudness v is about to play. Returns how much louder to make it: more than 1 only when it breaks a silence. */
  strike(now: number, v: number): number {
    if (v < 0.05) return 1; const first = now - this.last > GAP, g = first ? 1 + 0.45 * this.k : 1; if (v > 0.1) { this.last = now; if (first && this.k > 0.5) this.cut = now; } return g;
  }
  /** true once, just after a silence was broken: time for the echo */ echo(now: number) { return now === this.cut; }
  /** Close in on a unit there is no music, firefight or not. It comes back as the camera pulls out. */ get music() { return clamp(1 - 0.97 * this.close, 0, 1); }
  loop(id: string) { return BED.has(id) ? 1 - 0.8 * this.k : MOTORS.has(id) ? 1 - 0.3 * this.k : id === 'wind' ? 1 + 0.5 * this.k : 1; }
}
