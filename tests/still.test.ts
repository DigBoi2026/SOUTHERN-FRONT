import { expect, test } from 'vitest';
import { Still } from '../src/audio/still';
const run = (s: Still, from: number, sec: number, d: number, on = true) => { for (let t = 0; t < sec; t += 1 / 30) s.step(from + t, 1 / 30, d, on); return from + sec; };
test('zoomed in, the music and battle noise fall away; zoomed out they are untouched', () => {
  const far = new Still(); run(far, 0, 20, 150); expect(far.music).toBe(1); expect(far.loop('distant_battle')).toBe(1); expect(far.strike(20, 0.5)).toBe(1);
  const near = new Still(); run(near, 0, 14, 20); expect(near.music).toBeLessThan(0.25); expect(near.loop('distant_battle')).toBeLessThan(0.3); expect(near.loop('wind')).toBeGreaterThan(1.3); expect(near.loop('rain')).toBe(1);
});
test('the first shot is a little louder, the ones after it are not, and a firefight fills back in', () => {
  const s = new Still(); let t = run(s, 0, 14, 20); const deep = s.k, first = s.strike(t, 0.5); expect(first).toBeGreaterThan(1.3); expect(first).toBeLessThan(1.5); expect(s.echo(t)).toBe(true); expect(s.strike(t + 0.2, 0.5)).toBe(1); expect(s.echo(t + 0.2)).toBe(false);
  for (let i = 0; i < 20; i++) { t = run(s, t, 0.5, 20); s.strike(t, 0.5); } expect(s.k).toBeLessThan(deep * 0.6); expect(s.loop('distant_battle')).toBeGreaterThan(0.5); /* the noise, not the music: round 24 */ expect(s.music).toBeLessThan(0.1);
});
test('it lifts when the camera pulls out or the game is paused', () => { const s = new Still(); let t = run(s, 0, 14, 20); t = run(s, t, 5, 150); expect(s.music).toBeGreaterThan(0.95); t = run(s, t, 14, 20); run(s, t, 5, 20, false); expect(s.music).toBeGreaterThan(0.95); });
