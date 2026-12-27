// The Crossing: twin river towns on the Murray, joined by a road bridge, an old timber bridge and a wide western ford.
// Top of the map is the New South Wales bank, bottom is Victoria. The towns mirror each other across the river so
// both teams get the same ground; the river itself meanders and swings back to the middle line at all three crossings.
import { SIZE, smooth, dist } from '../sim/core';
import { MB, S, hill, symNoise, type BuildingKind, type MapData } from '../sim/maps';

const C = SIZE / 2;
const FORD = 122, OLD = 516;           // x of the western ford and of the old timber bridge
const WATER_Y = 4, DECK = 6.8, WHARF = 6.4, PLAIN = 7.2;

/** Middle of the river. Passes through z = C at x = 122, 320 and 518. */
const mid = (x: number) => C + 16 * Math.sin((Math.PI * (x - C)) / 198);
/** Half width of the water. The river spreads out over the ford. */
const half = (x: number) => 24 + 6 * smooth(76, 26, Math.abs(x - FORD));
const off = (x: number, z: number) => Math.abs(z - mid(x));

/** Hard sand all the way across the river, with ragged edges. */
const onFord = (x: number, z: number) => {
  const wobble = Math.sin(z / 7.5) * 4 + Math.sin(z / 3.1 + 1) * 2;
  return x > FORD - 46 + wobble && x < FORD + 46 - wobble && off(x, z) < half(x) + 4;
};
/** Two deep holes left in the ford, between the bars and the banks. */
const hole = (x: number, z: number) => ((x - 124) / 17) ** 2 + ((z - C) / 5) ** 2 < 1 && Math.abs(x - 122) > 5;
/** Loading wharves, facing each other across the water just upstream of the old bridge. */
const onWharf = (x: number, z: number, pad = 0) => {
  const d = Math.abs(z - mid(478));
  return x > 452 - pad && x < 504 + pad && d < 42 && d > 14 - pad;
};
/** Billabong: a cut-off bend of the old river on each bank. */
const billabong = (x: number, z: number) => {
  const zz = Math.min(z, SIZE - z), d = dist(x, zz, 150, 128), a = Math.atan2(zz - 128, x - 150);
  return a < 0.35 && a > -2.9 ? Math.abs(d - 30) - 6.5 : 99;
};

export function make(): MapData {
  const m = new MB(1864);
  const flip = (r: number) => (r === 0 ? 2 : r === 2 ? 0 : r);
  /** The same building on both banks, mirrored across the river. */
  const both = (k: BuildingKind, x: number, z: number, rot: number, force = false) => { m.b(k, x, z, rot, force); m.b(k, x, SIZE - z, flip(rot), force); };
  const roads = (pts: [number, number][], w: number, kind: 'asphalt' | 'dirt' = 'asphalt') => { m.road(pts, w, kind); m.road(pts.map(([x, z]): [number, number] => [x, SIZE - z]), w, kind); };
  const groves = (x: number, z: number, r: number, n: number, k = -1) => { m.grove(x, z, r, n, k); m.grove(x, SIZE - z, r, n, k); };

  m.fill(S.GRASS);
  m.terrain((x, z) => {
    const d = off(x, z), w = half(x), zz = Math.min(z, SIZE - z);
    const noise = (symNoise(x, z, 150) + symNoise(x, SIZE - z, 150)) / 2;
    let h = PLAIN + noise * 13 * smooth(60, 130, d) + hill(x, zz, 236, 92, 52, 8) + hill(x, zz, 440, 118, 66, 7);
    // levee along both banks, cut wherever a road comes down to the water
    const gap = Math.min(Math.abs(x - C) / 40, Math.abs(x - FORD) / 60, Math.abs(x - OLD) / 84);
    h += 2 * smooth(9, 2, Math.abs(d - w - 22)) * smooth(0.95, 1.25, gap);
    h = WATER_Y + (h - WATER_Y) * smooth(w + 3, w + (Math.abs(x - FORD) < 50 ? 10 : 14), d);
    const b = billabong(x, z); if (b < 11) h = Math.min(h, PLAIN - 1.9 + 1.9 * smooth(2, 11, b));
    if (onFord(x, z) && !hole(x, z)) h = Math.max(h, WATER_Y + 0.45);
    if (Math.abs(x - C) < 9 && d < w + 14) h = Math.max(h, DECK);
    if (Math.abs(x - OLD) < 5 && d < w + 14) h = Math.max(h, DECK - 0.3);
    if (onWharf(x, z)) h = Math.max(h, WHARF);
    return h;
  });
  m.paint(S.WATER, (x, z) => off(x, z) < half(x) || billabong(x, z) < 0);
  m.paint(S.DIRT, (x, z) => off(x, z) >= half(x) && off(x, z) < half(x) + 5);              // muddy banks
  m.paint(S.DIRT, (x, z) => onFord(x, z) && !hole(x, z));
  m.paint(S.CONCRETE, (x, z) => (Math.abs(x - C) < 12 || Math.abs(x - OLD) < 8) && off(x, z) < half(x) + 8);   // abutments
  m.paint(S.CONCRETE, (x, z) => onWharf(x, z, 2));
  m.paint(S.LAWN, (x, z) => { const e = off(x, z) - half(x); return e > 9 && e < 36 && ((z < C && x > 350 && x < 432) || (z > C && x > 208 && x < 290)); });   // foreshore parks

  // Roads. Highway over the main bridge, a back road to the ford, the orchard road over the old bridge.
  m.road([[C, 0], [C, SIZE]], 13);
  roads([[C, 138], [150, 176], [FORD, 206], [FORD, 270]], 9);
  m.road([[FORD, 266], [FORD + 3, C - 24], [FORD, C], [FORD + 3, C + 24], [FORD, SIZE - 266]], 9, 'dirt');
  roads([[C, 138], [486, 156], [OLD, 182], [OLD, 232]], 9);
  m.road([[OLD, 230], [OLD, SIZE - 230]], 7);
  roads([[FORD, 230], [OLD, 230]], 10);
  roads([[222, 157], [222, 230]], 8); roads([[418, 148], [418, 230]], 8);
  roads([[222, 186], [418, 186]], 8);
  roads([[FORD, 250], [44, 246], [40, 208], [FORD, 206]], 6, 'dirt');                       // caravan park loop
  roads([[OLD, 206], [608, 206], [608, 100]], 6, 'dirt');                                    // orchard track
  m.road([[478, 230], [478, mid(478) - 40]], 7); m.road([[478, SIZE - 230], [478, mid(478) + 40]], 7);   // wharf roads
  m.road([[404, 230], [404, mid(404) - 27]], 7, 'dirt'); m.road([[404, SIZE - 230], [404, mid(404) + 27]], 7, 'dirt');   // the old punt ramps

  // Main street, both banks
  for (const s of [-1, 1]) for (const z of [160, 172, 201, 213, 250, 262]) both('shop', C + s * 16.8, z, s < 0 ? 1 : 3, true);
  both('servo', C - 25, 144, 1); both('church', 352, 209, 0);
  // Two towns, two pubs and two town halls, on opposite corners
  m.b('pub', C - 19, 280, 1, true); m.b('hall', C + 22.5, 283, 3, true); m.b('pub', C + 19, SIZE - 280, 3, true); m.b('hall', C - 22.5, SIZE - 283, 1, true);
  both('school', 256, 246, 2); both('flats', 372, 247, 2); both('tank', 240, 104, 0); both('substation', 446, 208, 0);
  // Caravan park and cabins at the ford
  for (const s of [-1, 1]) { m.b('house', 97, mid(97) + s * 45, s < 0 ? 0 : 2); m.b('pavilion', 153, mid(153) + s * 45, s < 0 ? 0 : 2); }
  both('shop', 142, 247, 2); both('house', 66, 268, 0); both('house', 180, 254, 2); both('house', 148, 214, 2);
  // Wharf precinct and packing sheds
  both('shed', 461, 262, 1); both('barn', 495, 262, 3);
  both('shed', 545, 262, 2); both('house', 572, 226, 0); both('house2', 498, 212, 1); both('shed', 544, 190, 2);
  const H: BuildingKind[] = ['house', 'house', 'house', 'house2'];
  for (const z of [186, SIZE - 186]) { m.street(230, z, 302, z, 23, H); m.street(342, z, 412, z, 23, H); }
  for (const z of [230, SIZE - 230]) { m.street(172, z, 218, z, 23, H); m.street(424, z, 462, z, 19, H); }
  both('house', 204, 170, 1); both('house', 240, 164, 3); both('house', 436, 172, 3); both('house2', 400, 160, 1);

  // Orchards, in rows, with bins at the headlands
  const orchard = (x0: number, z0: number, x1: number, z1: number) => {
    for (let x = x0; x <= x1; x += 8) for (let z = z0; z <= z1; z += 6) for (const q of [z, SIZE - z]) m.tree(x, q, 4, 1.7);
    for (const q of [(z: number) => z, (z: number) => SIZE - z]) { m.fence('wire', x0 - 5, q(z0 - 5), x1 + 5, q(z0 - 5)); m.fence('wire', x0 - 5, q(z0 - 5), x0 - 5, q(z1 + 5)); m.prop('bale', x0 + 4, q(z1 + 6), 0.2); m.prop('container', x1 - 10, q(z1 + 7), 1.57); }
  };
  orchard(534, 96, 598, 168); orchard(444, 74, 500, 134); orchard(566, 240, 606, 270);
  for (const z of [100, SIZE - 100]) m.line(616, z - 60, 616, z + 60, 8, 3);                  // cypress windbreak

  // Dry-area farms behind each town
  for (const q of [(z: number) => z, (z: number) => SIZE - z]) { const a = q(140), b = q(186); m.rect(S.CROP, 30, Math.min(a, b), 88, Math.max(a, b)); m.fence('wire', 28, q(138), 90, q(138)); m.fence('wire', 90, q(138), 90, q(188)); for (let i = 0; i < 5; i++) m.prop('bale', 38 + i * 11, q(150 + (i * 17) % 26), i); }
  both('barn', 104, 176, 1); both('house2', 104, 148, 1);

  // Caravans in rows, a few parked rigs, cars in town
  for (const z of [219, 233]) for (let x = 56; x < 112; x += 10) for (const q of [z, SIZE - z]) if (m.rng.chance(0.8)) m.prop('caravan', x + m.rng.range(-1, 1), q, m.rng.range(-0.15, 0.15));
  for (const q of [262, SIZE - 262]) for (let x = 46; x < 60; x += 8) m.prop('caravan', x, q, 0.2);
  for (const [x, z] of [[132, 276], [110, 262], [292, 226], [350, 234], [384, 226], [270, 234], [440, 226], [180, 234], [574, 210], [506, 226]]) for (const q of [z, SIZE - z]) m.prop(m.rng.pick(['ute', 'car', 'car']), x, q, x < 140 ? 0.3 : 1.57);
  for (const s of [-1, 1]) for (const z of [168, 207, 256, 266]) for (const q of [z, SIZE - z]) if (m.rng.chance(0.6)) m.prop(m.rng.pick(['car', 'ute']), C + s * 5.2, q, s > 0 ? Math.PI : 0);
  // Cars left on the bridges when the shooting started: cover for whoever crosses first
  m.prop('ute', C - 3.4, C - 9, 0.5); m.prop('car', C + 3.2, C + 9, 2.7); m.prop('car', OLD + 1, C, 1.1);
  // Wharves
  for (let i = 0; i < 4; i++) { m.prop('container', 457 + (i % 2) * 7, mid(478) - 36 + (i >> 1) * 4, 1.57); m.prop('container', 457 + (i % 2) * 7, mid(478) + 36 - (i >> 1) * 4, 1.57); }
  for (const [x, z, k] of [[500, -24, 'bin'], [496, -36, 'ute'], [502, -32, 'bale']] as const) { m.prop(k, x, mid(478) + z, 0.4); m.prop(k, x, mid(478) - z, 0.4 + Math.PI); }
  m.poles(456, mid(478) - 16, 500, mid(478) - 16, 14, 'light'); m.poles(500, mid(478) + 16, 456, mid(478) + 16, 14, 'light');
  // The punt has been out of service since the bridge opened; its ramps still go down to the water
  for (const s of [-1, 1]) { m.prop('sign', 410, mid(404) + s * 36, s > 0 ? 0 : Math.PI); m.prop('sign', FORD + 8, C + s * 52, s > 0 ? 0 : Math.PI); m.prop('sign', OLD + 7, C + s * 46, s > 0 ? 0 : Math.PI); m.prop('sign', C + 9, C + s * 118, s > 0 ? 0 : Math.PI); }

  // Rails on the bridges, colorbond along the park, poles down the highway
  for (const s of [-1, 1]) { m.fence('picket', C + s * 7.7, C - 27, C + s * 7.7, C + 27); m.fence('picket', OLD + s * 3.9, C - 26, OLD + s * 3.9, C + 26); }
  for (const q of [(z: number) => z, (z: number) => SIZE - z]) {
    m.fence('colorbond', 34, q(202), 112, q(202)); m.fence('wire', 34, q(202), 34, q(276)); m.fence('picket', 140, q(238), 162, q(238)); m.fence('wire', 200, q(130), 300, q(118));
    m.poles(C + 10, q(20), C + 10, q(150), 32); m.poles(132, q(224), 306, q(224), 34); m.poles(334, q(224), 506, q(224), 34); m.poles(OLD + 8, q(180), OLD + 8, q(272), 30);
  }
  m.poles(C - 7, C - 24, C - 7, C + 24, 16, 'light');

  // River red gums. Thick along the water, thin where people live, none on the crossings.
  const clearOf = (x: number) => Math.abs(x - C) > 24 && Math.abs(x - OLD) > 16 && Math.abs(x - 404) > 8;
  for (let i = 0; i < 300; i++) {
    const x = m.rng.range(6, SIZE - 6), town = x > 200 && x < 432, e = m.rng.range(3, town ? 12 : 24), k = m.rng.int(3);
    if (!clearOf(x) || (Math.abs(x - FORD) < 44 && e < 12) || (town && m.rng.chance(0.4))) continue;
    for (const s of [-1, 1]) m.tree(x, mid(x) + s * (half(x) + e), k, 1.25);
  }
  groves(26, 268, 22, 26); groves(24, 200, 22, 22); groves(190, 268, 12, 9); groves(624, 268, 14, 10);
  for (let i = 0; i < 70; i++) { const a = m.rng.range(-3, 0.45), r = 30 + m.rng.pick([-1, 1]) * m.rng.range(9, 17), k = m.rng.int(3); for (const s of [0, 1]) { const z = 128 + Math.sin(a) * r; m.tree(150 + Math.cos(a) * r, s ? SIZE - z : z, k, 1.15); } }
  groves(226, 88, 28, 22); groves(76, 110, 44, 44); groves(60, 40, 36, 30); groves(420, 92, 22, 14); groves(570, 48, 34, 24); groves(154, 126, 13, 9);
  // drowned timber and scrub on the bar: the only cover in the middle of the ford
  m.grove(123, C - 13, 8, 7, 4); m.grove(123, C + 13, 8, 7, 4); for (const [x, z] of [[116, -11], [131, 12], [80, -5], [165, 5]]) m.tree(x, C + z, 1, 0.9);
  // foreshore plantings; lawn refuses trees, so these ring it
  for (let i = 0; i < 9; i++) { const x = 354 + i * 9; for (const [X, s] of [[x, -1], [SIZE - x, 1]]) if (clearOf(X)) m.tree(X, mid(X) + s * (half(X) + 7), i % 3, 1.15); }
  m.scatter(130); m.scatter(50, 4);

  return m.done({
    id: 'thecrossing', name: 'The Crossing', place: 'Murray River, on the Victorian border',
    blurb: 'Two towns, one river, three ways over it. The bridges are quick and everybody is watching them. The ford is wide and there is nowhere to hide.',
    points: [
      { name: 'Caravan Park Ford', short: 'FORD', circles: [{ x: 98, z: C, r: 15 }, { x: 148, z: C, r: 15 }] },
      { name: 'Main Street Bridge', short: 'BRIDGE', circles: [{ x: C, z: C - 44, r: 14 }, { x: C, z: C + 44, r: 14 }] },
      { name: 'The Wharf', short: 'WHARF', circles: [{ x: 480, z: mid(478) - 26, r: 14 }, { x: 480, z: mid(478) + 26, r: 14 }] },
    ],
    bases: [{ x: C, z: 596, r: 62 }, { x: C, z: 44, r: 62 }],
    env: { time: 'dusk', sunAz: -1.95, sunEl: 0.42, wind: [1.1, 0], dry: 0.55, weather: 'clear' },
  });
}
