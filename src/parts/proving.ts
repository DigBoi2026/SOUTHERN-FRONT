// Plain 2 km test ground: five points, rolling hills, a few roads and villages. Used while the real big maps are being built, and by tests.
import { SIZE, fbm, smooth } from '../sim/core';
import { MB, S, hill2, symNoise, type MapData } from '../sim/maps';
export function make(id = 'proving', name = 'Proving Ground', seed = 4041): MapData {
  const m = new MB(seed, 512), C = SIZE / 2, HOME = 440, pts: [string, string, number, number][] = [['Pact Depot', 'NORTH', C, HOME], ['West Farm', 'WEST', 470, C + 60], ['Crossroads', 'CROSS', C, C], ['East Mill', 'EAST', SIZE - 470, C - 10], ['Our Depot', 'SOUTH', C, SIZE - HOME]];
  m.fill(S.GRASS); const flat = (x: number, z: number) => pts.reduce((k, p) => Math.min(k, smooth(60, 150, Math.hypot(x - p[2], z - p[3]))), 1);
  m.terrain((x, z) => 10 + flat(x, z) * (symNoise(x, z, 260) * 34 + symNoise(x, z, 80) * 9 + hill2(x, z, 700, 760, 170, 14) + hill2(x, z, 1350, 700, 150, 12)) + (fbm(x / 30, z / 30, 2) - 0.5) * 0.6);
  m.road([[C, 0], [C, SIZE]], 11); m.road([[0, C + 60], [470, C + 60], [C, C], [SIZE - 470, C - 10], [SIZE, C - 60]], 9); m.road([[C, HOME], [470, C + 60], [C, SIZE - HOME]], 7, 'dirt'); m.road([[C, HOME], [SIZE - 470, C - 60], [C, SIZE - HOME]], 7, 'dirt');
  for (const [, , x, z] of pts) { m.b('pub', x - 40, z - 26, 1); m.b('shed', x + 48, z - 30, 0); m.street(x - 90, z + 34, x + 90, z + 34, 24, ['house', 'house2']); m.b('shop', x + 26, z + 28, 2); m.b('hall', x - 42, z + 32, 1); }
  for (const [x, z] of [[640, 620], [820, 900], [500, 780], [1180, 760], [900, 560], [360, 1240], [1500, 640]]) m.grove2(x, z, 55, 70); m.scatter(500);
  return m.done({ id, name, place: 'Test range', blurb: 'Two kilometres of open ground for testing.', owners: [1, -1, -1, -1, 0], places: pts.map(p => ({ name: p[0], x: p[2], z: p[3], k: 'place' as const })),
    points: pts.map(([n, s, x, z]) => ({ name: n, short: s, circles: [{ x: x - 24, z, r: 16 }, { x: x + 24, z, r: 16 }] })), bases: [{ x: C + 60, z: SIZE - 190, r: 80 }, { x: C - 60, z: 190, r: 80 }], env: { time: 'day', sunAz: 2.3, sunEl: 0.7, wind: [0.8, 0.3], dry: 0.6, weather: 'clear' } });
}
