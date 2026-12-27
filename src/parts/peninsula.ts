// The Peninsula: a bay town in summer. Beach and pier to the west, one long main street,
// a golf course wrapped round the only hill. Mirrored about the main street (z = 320), so both
// sides have the sea at the same distance. Landmarks swap kind across the street but keep the same garrison value.
import { SIZE, CELL, dist, fbm, lerp, smooth } from '../sim/core';
import { MB, S, hill, segDist, type BuildingKind, type MapData, type Prop } from '../sim/maps';

type P2 = [number, number];
const C = SIZE / 2, SEA = 2;
const HILL = { x: 548, z: C, r: 128, h: 19 };
const OVAL = { x: 196, z: 62, rx: 40, rz: 48 };
const DAMS: P2[] = [[592, 214], [592, SIZE - 214]];

/** How far along the bay we are: 0 at the pier, 1 on either headland. */
const along = (z: number) => Math.abs(z - C) / C;
/** Waterline. The bay is deepest at the pier and closes on a headland at each end. */
const shore = (z: number) => 84 - 70 * smooth(0.48, 1.02, along(z)) + Math.sin(along(z) * 19) * 2.6 + Math.sin(z / 13) * 0.9;
const noise = (x: number, z: number, sc: number) => (fbm(x / sc + 5, z / sc + 5, 3) + fbm(x / sc + 5, (SIZE - z) / sc + 5, 3)) / 2 - 0.5;
const mir = (pts: P2[]): P2[] => pts.map(([x, z]) => [x, SIZE - z]);
const flip = (rot: number) => (rot === 0 ? 2 : rot === 2 ? 0 : rot);
const onPier = (x: number, z: number, pad: number) => (x > 24 - pad && x < shore(z) + 14 && Math.abs(z - C) < 4 + pad) || (x > 20 - pad && x < 32 + pad && Math.abs(z - C) < 20 + pad);

function height(x: number, z: number): number {
  const d = x - shore(z), a = along(z);
  if (onPier(x, z, 0.1)) return SEA + 1.9;
  if (d <= 4) return SEA;
  const park = smooth(66, 46, Math.abs(z - C));                                                    // dune bulldozed for the car park
  let h = 2.4 * smooth(4, 24, d) + 2.3 * Math.exp(-(((d - 33) / 9) ** 2)) * (1 - park);             // beach, then the dune
  h += 7 * smooth(44, 270, d) + noise(x, z, 120) * 9 * smooth(40, 100, d) * (1 - park * smooth(180, 150, x));
  h += 5.5 * smooth(6, 34, d) * smooth(0.6, 0.8, a) * smooth(240, 110, x);                         // headland bluffs
  h += hill(x, z, HILL.x, HILL.z, HILL.r, HILL.h);
  if (dist(x, z, HILL.x, HILL.z) < 60) h = lerp(h, Math.min(h, 24), smooth(60, 34, dist(x, z, HILL.x, HILL.z)));
  h *= lerp(0.22, 1, smooth(0, 76, Math.min(z, SIZE - z, SIZE - x)));                               // land runs down to the water at the map edge
  for (const [dx, dz] of DAMS) h = lerp(h, 6.2, smooth(30, 15, dist(x, z, dx, dz)));
  return SEA + Math.max(0.05, h);
}

export function make(): MapData {
  const m = new MB(3941), r = m.rng;
  /** Same kind on both sides of the main street, or a pair with equal garrison value. */
  const pair = (k: BuildingKind, x: number, z: number, rot: number, k2: BuildingKind = k, force = false) => { m.b(k, x, z, rot, force); m.b(k2, x, SIZE - z, flip(rot), force); };
  const both = (f: (z: (v: number) => number, side: 1 | -1) => void) => { f(v => v, 1); f(v => SIZE - v, -1); };
  const poly = (pts: P2[], w: number) => (x: number, z: number) => { for (let i = 1; i < pts.length; i++) if (segDist(x, z, pts[i - 1], pts[i]) < w / 2) return true; return false; };

  m.fill(S.GRASS);
  m.terrain(height);

  // ---- golf course, laid first so the roads cut through it
  const fairways: P2[][] = [
    [[462, 236], [474, 176], [522, 142]], [[552, 134], [604, 150], [612, 182]],
    [[566, 196], [520, 200], [496, 246]], [[616, 246], [606, 286]],
  ];
  const greens: P2[] = [[530, 138], [612, 188], [494, 252], [605, 292]];
  const bunkers: [number, number, number][] = [[540, 148, 5], [518, 130, 4], [600, 194, 4.5], [484, 240, 5], [506, 262, 4], [596, 280, 4.5], [486, 184, 4], [590, 138, 4]];
  both(f => {
    for (const w of fairways) m.paint(S.LAWN, poly(w.map(([x, z]): P2 => [x, f(z)]), 19));
    for (const [x, z] of greens) m.paint(S.LAWN, (a, b) => dist(a, b, x, f(z)) < 11);
    for (const [x, z, q] of bunkers) m.paint(S.SAND, (a, b) => dist(a, b, x, f(z)) < q);
  });
  for (const [x, z] of DAMS) m.paint(S.WATER, (a, b) => ((a - x) / 13) ** 2 + ((b - z) / 10) ** 2 < 1);

  // ---- footy oval behind the north base, showground behind the south, each in a ring of gums
  m.paint(S.LAWN, (x, z) => ((x - OVAL.x) / OVAL.rx) ** 2 + ((z - OVAL.z) / OVAL.rz) ** 2 < 1);
  m.paint(S.DIRT, (x, z) => Math.abs(((x - OVAL.x) / OVAL.rx) ** 2 + ((SIZE - z - OVAL.z) / OVAL.rz) ** 2 - 0.85) < 0.17);
  both(f => m.rect(S.LAWN, 262, Math.min(f(262), f(286)), 278, Math.max(f(262), f(286))));                 // bowling green, park
  // ---- vineyard behind the north base, market garden behind the south: rows, so they read from the air
  m.paint(S.CROP, (x, z) => x > 452 && x < 612 && z > 28 && z < 96 && Math.floor(x / CELL) % 2 === 0);
  m.paint(S.CROP, (x, z) => x > 452 && x < 612 && z > SIZE - 96 && z < SIZE - 28 && Math.floor(z / CELL) % 2 === 0);

  // ---- roads
  const espl: P2[] = [[100, 0], [118, 70], [142, 140], [154, 220], [157, C]];
  m.road([...espl, ...mir(espl).reverse().slice(1)], 10);
  m.road([[C + 10, 0], [C + 10, 106], [C + 16, 200], [C + 10, C], [C + 16, 440], [C + 10, 534], [C + 10, SIZE]], 11);
  m.road([[157, C], [484, C]], 13);                                                                  // main street, pier to hill
  both(f => {
    m.road([[153, f(232)], [432, f(232)]], 8); m.road([[145, f(162)], [432, f(162)]], 8);
    m.road([[244, f(162)], [244, C]], 8); m.road([[432, f(162)], [432, C]], 8);
    m.road([[432, f(120)], [432, f(162)]], 6, 'dirt'); m.road([[C + 10, f(110)], [432, f(120)], [620, f(108)]], 6, 'dirt');
    m.road([[110, f(108)], [70, f(88)], [48, f(50)]], 6, 'dirt');                                     // out to the headland lookout
  });
  const loop: P2[] = []; for (let i = 0; i <= 24; i++) loop.push([HILL.x + Math.cos(i / 24 * 6.2832) * 40, HILL.z + Math.sin(i / 24 * 6.2832) * 28]);
  m.road([[484, C], [512, C]], 9); m.road(loop, 7);

  // ---- pier car park and shop parking
  m.rect(S.CONCRETE, 104, 280, 150, 360);
  both(f => { const a = Math.min(f(276), f(292)), b = Math.max(f(276), f(292)); m.rect(S.CONCRETE, 188, a, 236, b); m.rect(S.CONCRETE, 352, a, 400, b); });

  // ---- beach, reef and sea. Painted last so nothing runs into the water except the pier
  m.paint(S.SAND, (x, z) => { const d = x - shore(z); return d < 26 - 14 * smooth(0.62, 0.9, along(z)) && !(x > 104 && Math.abs(z - C) < 40); });
  m.paint(S.BALLAST, (x, z) => { const d = x - shore(z), a = along(z); return a > 0.66 && d < 5 + 4 * Math.sin(z / 9); });
  m.paint(S.WATER, (x, z) => x < shore(z) + 0.5);
  m.paint(S.BALLAST, (x, z) => x < shore(z) + 8 && onPier(x, z, 4));
  m.paint(S.CONCRETE, (x, z) => x < 106 && onPier(x, z, 0));

  // ---- foreshore: surf club one side of the pier, yacht club the other, same building
  pair('pavilion', 116, 264, 3, 'pavilion', true);
  // ---- main street: shopfronts hard up to the footpath, gaps for the cross streets and two arcades
  for (let x = 184; x < 424; x += 11.6) {
    if (Math.abs(x - 244) < 11.5 || Math.abs(x - 331) < 13.5 || Math.abs(x - 213) < 5 || Math.abs(x - 389) < 5) continue;
    m.b('shop', x, C - 16.5, 0, true); m.b('shop', x, C + 16.5, 2, true);
  }
  pair('pub', 176, 281, 3, 'flats', true);                                                           // the pub gets the view
  pair('church', 292, 274, 0, 'hall'); pair('school', 380, 262, 0, 'flats'); pair('hall', 216, 262, 0, 'church');
  pair('servo', 352, 134, 3); pair('shed', 394, 140, 0);
  pair('flats', 176, 208, 3); pair('flats', 178, 252, 3, 'pub'); pair('flats', 164, 138, 3);
  // ---- the hill: water tank and the old light on top, golf clubhouse and cottages on the shoulders
  m.b('tank', HILL.x + 8, C - 6, 0, true); m.b('tank', HILL.x - 10, C + 7, 0, true);
  Object.assign(m.buildings[m.buildings.length - 1], { w: 6, d: 6, h: 19 });
  pair('pavilion', 470, 294, 1); pair('house2', 540, 278, 0); pair('house', 500, 288, 1); pair('house2', 584, 280, 0);
  // ---- farms by the drop zones
  pair('house', 436, 74, 1, 'house'); pair('barn', 430, 44, 1, 'shed'); pair('tank', 414, 74, 0);
  // ---- holiday houses, front doors to the street
  const H: BuildingKind[] = ['house', 'house', 'house2'];
  both(f => {
    m.street(196, f(232), 424, f(232), 22, H); m.street(192, f(162), 424, f(162), 22, H);
    m.street(244, f(174), 244, f(222), 22, H); m.street(432, f(174), 432, f(300), 23, H, 14);
  });

  // ---- planting
  both((f, side) => {
    // Norfolk pines along the esplanade, on the sea side
    for (let i = 1; i < espl.length; i++) m.line(espl[i - 1][0] - 10, f(espl[i - 1][1]), espl[i][0] - 10, f(espl[i][1]), 13, 3);
    // tea-tree on the dune, thick enough to hide a section, with beach tracks through it
    for (let i = 0; i < 330; i++) { const z = r.range(8, 286), d = 20 + 26 * r.next() * (1 + 0.7 * smooth(0.55, 0.85, along(z))); if (z % 46 < 7) continue; m.tree(shore(z) + d, f(z), r.chance(0.9) ? 4 : 1, 1.1); }
    m.grove(76, f(56), 34, 26); m.grove(58, f(84), 22, 30, 4); m.grove(128, f(196), 12, 8);
    // golf course: pines between the holes, gums on the boundary
    m.line(486, f(222), 510, f(170), 8, 3); m.line(528, f(172), 584, f(166), 8, 3); m.line(530, f(224), 572, f(212), 8, 3); m.line(548, f(116), 620, f(126), 8, 1); m.line(452, f(150), 500, f(124), 8, 0);
    m.line(630, f(110), 630, f(306), 9, 1); m.grove(556, f(238), 26, 34); m.grove(588, f(252), 9, 6); m.grove(452, f(196), 9, 8);
    m.grove(530, f(262), 14, 10, 4); m.grove(588, f(276), 9, 7, 4);
    // windbreaks and paddock trees round the drop zone
    m.line(444, f(24), 444, f(98), 7, 3); m.line(456, f(102), 616, f(100), 8, 3); for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283; m.tree(OVAL.x + Math.cos(a) * (OVAL.rx + 6), f(OVAL.z + Math.sin(a) * (OVAL.rz + 6)), i % 3, 1.05); } m.grove(252, f(116), 9, 8); m.grove(258, f(134), 9, 7);
    m.line(252, f(197), 420, f(197), 12, side > 0 ? 0 : 1); m.grove(300, f(256), 12, 9); m.grove(410, f(276), 7, 5);
    // street trees down the main street, clear of the shopfronts' doors
    for (const x of [166, 213, 389, 420, 446, 462]) m.tree(x, f(C - 11), x > 430 ? 1 : 3, 0.8);
  });
  both(f => { for (let i = 0; i < 55; i++) m.tree(r.range(60, 636), f(r.range(4, 318)), r.int(3)); });

  // ---- clutter
  const p = (k: Prop['k'], x: number, z: number, a = 0) => { m.prop(k, x, z, a); m.props[m.props.length - 1].s = 1; };
  const cars: Prop['k'][] = ['car', 'car', 'car', 'ute'];
  both((f, side) => {
    for (let i = 0; i < 5; i++) { if (r.chance(0.85)) p(r.pick(cars), 109, f(286 + i * 3.4), Math.PI / 2); if (r.chance(0.6)) p(r.pick(cars), 142, f(286 + i * 3.4), -Math.PI / 2); }   // day trippers
    for (let i = 0; i < 7; i++) { const z = 108 + i * 11; p('caravan', shore(z) + 53, f(z), Math.PI / 2 + r.range(-0.15, 0.15)); if (r.chance(0.5)) p(r.pick(cars), shore(z) + 53, f(z + 5), Math.PI / 2); }  // foreshore camping
    for (const x of [192, 204, 228, 270, 296, 308, 352, 364, 402]) if (r.chance(0.7)) p(r.pick(cars), x, f(C - 4.9), side * Math.PI / 2);
    for (let i = 0; i < 4; i++) { p(r.pick(cars), 194 + i * 10, f(280), 0); p(r.pick(cars), 358 + i * 10, f(280), Math.PI); }
    for (let z = 40; z < 290; z += 42) p('pole', C + 22, f(z), 0);
    for (let x = 176; x < 424; x += 42) p('pole', x, f(226.5), Math.PI / 2);
    for (const x of [172, 224, 262, 312, 348, 408, 450]) p('light', x, f(C - 8.6), -side * Math.PI / 2);
    for (let z = 62; z < 300; z += 48) { const i = espl.findIndex(q => q[1] >= z), a = espl[i - 1], b = espl[i]; p('light', lerp(a[0], b[0], (z - a[1]) / (b[1] - a[1])) + 6.6, f(z), Math.PI); }
    p('sign', shore(236) + 9, f(236), Math.PI / 2); p('sign', shore(262) + 9, f(262), Math.PI / 2);     // swim between the flags
    p('sign', 151, f(310), Math.PI / 2); p('sign', 326, f(112), side > 0 ? 0 : Math.PI); p('bin', 106, f(306)); p('bin', 104, f(276)); p('bin', 178, f(C - 9));
    p('pump', 344, f(134), 0); p('ute', 420, f(56), 0.6); p('ute', 478, f(308), 1.4); p('car', 484, f(312), 1.5);
    m.fence('picket', 460, f(306), 482, f(306)); m.fence('wire', 446, f(26), 616, f(26)); m.fence('wire', 616, f(26), 616, f(98)); m.fence('wire', 446, f(26), 446, f(98));
    m.fence('picket', 151, f(282), 151, f(308));
  });
  for (let x = 40; x < 100; x += 19) p('light', x, C - 3.4, 0);
  p('container', 27, C - 14, 0); p('container', 27, C + 14, 0); p('container', 30, C + 6, 0.2);       // freight nobody came back for
  p('goal', OVAL.x, OVAL.z - 44); p('goal', OVAL.x, OVAL.z + 44, Math.PI);
  for (let i = 0; i < 9; i++) p('bale', 470 + r.range(0, 130), SIZE - r.range(32, 92), r.range(0, 3));

  return m.done({
    id: 'peninsula', name: 'The Peninsula', place: 'Mornington Peninsula, Victoria', oval: OVAL,
    blurb: 'School holidays, a stiff sea breeze and tea-tree down to the sand. Take the hill, and watch the beach.',
    points: [
      { name: 'Pier Car Park', short: 'PIER', circles: [{ x: 126, z: C - 20, r: 14 }, { x: 126, z: C + 20, r: 14 }] },
      { name: 'Main Street', short: 'MAIN ST', circles: [{ x: 287, z: C, r: 14 }, { x: 374, z: C, r: 14 }] },
      { name: 'Tank Hill', short: 'HILL', circles: [{ x: 524, z: C - 17, r: 15 }, { x: 574, z: C + 15, r: 15 }] },
    ],
    bases: [{ x: C + 10, z: 596, r: 62 }, { x: C + 10, z: 44, r: 62 }],
    env: { time: 'day', sunAz: -2.2, sunEl: 0.86, wind: [1.7, 0.1], dry: 0.55, weather: 'clear' },
  });
}
