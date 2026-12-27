// Southbound: a freeway corridor in north-east Victoria. Two carriageways bow gently through a raised
// interchange, with a roadhouse on each side, a truck depot to the west and a half-finished estate to the east.
import { SIZE, CELL, N, clamp, dist, idx, smooth } from '../sim/core';
import { MB, S, hill, hill2, symNoise, type BuildingKind, type MapData, type Prop } from '../sim/maps';

type P2 = [number, number];
const C = SIZE / 2;
const M = (v: number) => SIZE - v;                                       // rotate 180 degrees about the middle
const centre = (z: number) => C - 22 * Math.sin(((z - C) / C) * Math.PI);  // freeway centreline, an S bend with its middle on the interchange
const HALF = 16;                                                         // centreline to middle of each carriageway
/** Metres outside a rectangle, 0 inside. */
const outside = (x: number, z: number, r: readonly number[]) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));

const ROADHOUSE = [194, 210, 266, 306] as const, DEPOT = [38, 230, 168, 410] as const, ESTATE = [472, 217, 602, 423] as const, COURT = [394, 176, 446, 290] as const, INSPECT = [262, 112, 312, 156] as const;
const mirror = (r: readonly number[]) => [M(r[2]), M(r[3]), M(r[0]), M(r[1])] as const;

function land(x: number, z: number): number {
  const base = (px: number, pz: number) => symNoise(px, pz, 190) * 20 + hill2(px, pz, 92, 96, 84, 15) + hill2(px, pz, 566, 92, 90, 5) + 9;
  let h = base(x, z);
  // graded pads for the hardstands and the estate
  for (const r of [ROADHOUSE, mirror(ROADHOUSE), COURT, mirror(COURT), DEPOT, ESTATE]) { const k = smooth(26, 0, outside(x, z, r)); if (k > 0) h += (base((r[0] + r[2]) / 2, (r[1] + r[3]) / 2) - h) * k; }
  // the freeway runs on a smooth grade, then lifts over the interchange so nobody can shoot down its full length
  const cx = centre(z), k = smooth(66, 26, Math.abs(x - cx)), grade = symNoise(cx, z, 300) * 10 + 9; h += (grade - h) * k;
  for (const r of [INSPECT, mirror(INSPECT)]) h += (grade - h) * smooth(24, 0, outside(x, z, r));   // the inspection bays sit level with the road
  h += hill(x, z, C, C, 118, 5.5);
  // landscaped mounds: noise bunds behind the houses, and a pair on the outside of each bend
  const bund = (px: number, pz: number) => 2.4 * smooth(7.5, 1, Math.abs(px - 388.5)) * smooth(174, 190, pz) * smooth(302, 286, pz);
  h += bund(x, z) + bund(M(x), M(z)) + hill2(x, z, 270, 184, 25, 5) + hill2(x, z, 398, 132, 30, 5);
  // farm dams and the estate wetland sit in a hollow
  h -= 2.2 * (smooth(24, 9, dist(x, z, 452, 128)) + smooth(24, 9, dist(x, z, M(452), M(128)))) + 1.8 * smooth(25, 10, dist(x, z, 612, 288));
  return h;
}

export function make(): MapData {
  const m = new MB(3142);
  const b2 = (k: BuildingKind, x: number, z: number, rot = 0) => { m.b(k, x, z, rot, true); m.b(k, M(x), M(z), (rot + 2) % 4, true); };
  const road2 = (pts: P2[], w: number, kind: 'asphalt' | 'dirt' = 'asphalt') => { m.road(pts, w, kind); m.road(pts.map(([x, z]): P2 => [M(x), M(z)]), w, kind); };
  const rect2 = (s: number, x0: number, z0: number, x1: number, z1: number) => { m.rect(s, x0, z0, x1, z1); m.rect(s, M(x1), M(z1), M(x0), M(z0)); };
  const prop2 = (k: Prop['k'], x: number, z: number, r = 0) => { m.prop(k, x, z, r); m.prop(k, M(x), M(z), r + Math.PI); };
  const fence2 = (k: 'colorbond' | 'wire' | 'picket', x0: number, z0: number, x1: number, z1: number) => { m.fence(k, x0, z0, x1, z1); m.fence(k, M(x0), M(z0), M(x1), M(z1)); };
  const { rng } = m;

  m.fill(S.GRASS);
  m.terrain(land);

  // ---- ground
  rect2(S.CROP, 500, 30, 628, 134);                                       // hay paddocks, cut and baled
  m.rect(S.DIRT, DEPOT[0] - 10, DEPOT[1] - 8, DEPOT[2] + 4, DEPOT[3] + 8); m.rect(S.CONCRETE, DEPOT[0], DEPOT[1], DEPOT[2], DEPOT[3]);
  rect2(S.CONCRETE, ...ROADHOUSE); rect2(S.CONCRETE, 184, 236, 196, 252);   // forecourt and its back gate to the old highway
  rect2(S.CONCRETE, 282, 112, 322, 156);                                  // heavy vehicle inspection bays
  m.rect(S.CONCRETE, 194, 346, 250, 442);                                 // light industrial strip
  m.rect(S.LAWN, 474, 268, 510, 308);                                     // estate park
  m.rect(S.DIRT, 558, 332, 606, 394); m.rect(S.DIRT, 474, 332, 512, 372);  // lots still on the drawing board
  for (const [x, z, r] of [[452, 128, 12], [M(452), M(128), 12], [612, 288, 13]]) m.paint(S.WATER, (px, pz) => dist(px, pz, x, z) < r);

  // ---- roads
  const lane = (o: number): P2[] => Array.from({ length: 33 }, (_, i): P2 => [centre(i * 20) + o, i * 20]);
  m.road(lane(-HALF), 11); m.road(lane(HALF), 11);
  m.road([[0, C], [SIZE, C]], 13);                                        // the arterial over the top
  road2([[centre(186) - HALF - 3, 186], [308, 216], [292, 246], [281, 282], [278, C]], 7);   // ramps
  road2([[centre(186) + HALF + 3, 186], [369, 220], [375, 252], [377, 284], [376, C]], 7);
  m.road([[150, 0], [170, 90], [180, 160], [180, 480], [170, 550], [150, SIZE]], 9);      // the old highway, bypassed years ago
  m.road([[M(150), 0], [M(170), 90], [460, 160], [460, 480], [M(170), 550], [M(150), SIZE]], 9);
  road2([[0, 150], [180, 162], [C, 168], [460, 162], [SIZE, 150]], 8);     // farm crossings north and south
  m.road([[420, 164], [420, 286]], 7); m.road([[220, M(164)], [220, 350]], 8);
  m.road([[460, 240], [602, 240]], 7); m.road([[460, 400], [602, 400]], 7); m.road([[536, 240], [536, 400]], 7);
  road2([[474, 84], [430, 80], [420, 164]], 5, 'dirt'); road2([[170, 90], [212, 78]], 5, 'dirt');
  m.road([[602, 400], [604, 330]], 6, 'dirt');

  // ---- twin roadhouses: food court, fuel, tyre shop, motel
  b2('shop', 212, 219, 1); b2('shop', 212, 230.5, 1); b2('servo', 212, 255, 1); b2('shed', 209, 286, 1); b2('flats', 252, 221, 0);
  // ---- inspection station, church and farms
  b2('shed', 295, 135, 1); b2('shop', 270, 134, 3);
  b2('church', 206, 134, 3); b2('barn', 224, 82, 3); b2('house', 224, 104, 3);
  b2('house', 440, 98, 2); b2('barn', 430, 62, 0); b2('tank', 454, 66); b2('barn', 98, 178, 2); b2('shed', 484, 184, 0);
  // ---- truck depot, mirrored about the arterial so neither side gets the better sheds
  for (const s of [-1, 1]) {
    const f = s < 0 ? 0 : 2, z = (d: number) => C + s * d;
    m.b('shed', 64, z(76), f, true); m.b('shed', 98, z(76), f, true); m.b('shed', 134, z(76), f, true); m.b('shed', 50, z(36), 1, true);
    m.b('shop', 150, z(26), f, true); m.b('tank', 160, z(52), 0, true);
  }
  // ---- light industry on the south-west quadrant, houses behind a noise wall on the north-east
  m.b('shed', 203, 364, 1, true); m.b('shed', 203, 394, 1, true); m.b('shed', 203, 424, 1, true);
  m.b('shed', 234, 366, 3, true); m.b('shop', 234, 392, 3, true); m.b('shop', 234, 403.5, 3, true);
  m.b('house', 238, 428, 3); m.b('house', 238, 449, 3); m.b('house', 202, 454, 1);
  const H: BuildingKind[] = ['house', 'house2', 'house', 'house2'];
  m.street(420, 176, 420, 286, 21, H, 15);
  // ---- the estate: two finished stages, then slabs and dirt
  m.street(468, 240, 528, 240, 20, H, 15); m.street(544, 240, 602, 240, 20, H, 15);
  m.street(468, 400, 528, 400, 20, H, 15); m.street(544, 400, 602, 400, 20, H, 15);
  m.street(536, 262, 536, 308, 21, H, 15); m.street(536, 332, 536, 378, 21, H, 15);
  m.b('house2', 580, 304, 0); m.b('house', 486, 340, 2); m.b('house2', 590, 372, 3);

  // ---- noise walls: tall steel runs along the bunds and the estate boundary, with gaps to push through
  for (const [a, b] of [[178, 206], [214, 250], [258, 298]]) { fence2('colorbond', 387, a, 387, b); fence2('colorbond', 388, a, 388, b); }
  for (const z of [309, 331]) for (const [a, b] of [[470, 500], [508, 528], [544, 568], [576, 600]]) m.fence('colorbond', a, z, b, z);
  for (const [a, b] of [[222, 262], [272, 306], [334, 368], [378, 418]]) m.fence('colorbond', 606, a, 606, b);
  // depot security fence, broken at the gates
  for (const z of [224, 416]) { m.fence('wire', 30, z, 90, z); m.fence('wire', 106, z, 170, z); }
  for (const [a, b] of [[224, 306], [334, 416]]) { m.fence('wire', 30, a, 30, b); m.fence('wire', 171, a, 171, b); }
  // paddocks
  for (const z of [26, 138]) fence2('wire', 496, z, 632, z); fence2('wire', 496, 26, 496, 138); fence2('wire', 564, 26, 564, 138);
  fence2('wire', 8, 140, 162, 150); fence2('wire', 8, 40, 146, 40); fence2('wire', 8, 214, 166, 214); fence2('wire', 480, 208, 632, 208);
  m.fence('picket', 474, 268, 510, 268); m.fence('picket', 474, 268, 474, 308); fence2('picket', 192, 122, 192, 146);

  // ---- vegetation. Paving is off limits from here on.
  for (let i = 0; i < N * N; i++) if (m.surf[i] === S.CONCRETE) m.taken[i] = 1;
  const plant2 = (x: number, z: number, k: number, s = 1) => { m.tree(x, z, k, s); m.tree(M(x), M(z), k, s); };
  // native planting on the bunds, verges and median; the interchange itself stays open
  for (let z = 112; z < 300; z += 5) {
    if (Math.abs(z - 166) < 10) continue;
    if (z < 262 && rng.chance(0.62)) plant2(centre(z) + rng.range(-3, 3), z, rng.chance(0.6) ? 4 : rng.int(3), 0.8);
    if (z > 176) plant2(388 + rng.range(-3, 4), z, rng.chance(0.5) ? 4 : rng.int(3), 0.85);
    for (const o of [-30, 30]) if (z < 184 && rng.chance(0.7)) plant2(centre(z) + o + rng.range(-3, 5), z, rng.int(3));
  }
  m.grove2(272, 184, 20, 26); m.grove2(398, 132, 20, 24); m.grove2(92, 96, 62, 120); m.grove2(40, 190, 20, 14);
  m.grove2(452, 128, 19, 12, 4); m.grove(612, 288, 18, 18, 4);
  for (const x of [493, 566]) { m.line(x, 30, x, 134, 6, 3); m.line(M(x), M(30), M(x), M(134), 6, 3); }   // cypress windbreaks
  m.line(18, 220, 18, 304, 8, 1); m.line(18, M(220), 18, M(304), 8, 1); m.line(622, 222, 622, 304, 8, 0); m.line(622, M(222), 622, M(304), 8, 0);
  for (const s of [-1, 1]) { m.line(C + s * 128, 178, C + s * 128, 300, 13, 2); m.line(C + s * 128, M(178), C + s * 128, M(300), 13, 2); }
  for (let i = 0; i < 46; i++) { const x = rng.range(6, M(6)), z = rng.range(6, 300); plant2(x, z, rng.chance(0.3) ? 4 : rng.int(3)); }
  { const t = m.surf.slice(); for (const [x, z] of [[480, 274], [480, 302], [506, 274], [505, 303], [492, 304]]) { m.surf[idx(Math.floor(x / CELL), Math.floor(z / CELL))] = S.GRASS; m.tree(x, z, 0, 0.8); } m.surf.set(t); }

  // ---- clutter
  for (const z of [246, 255, 264]) prop2('pump', 230, z, Math.PI / 2);
  for (const [x, z] of [[232, 296], [237, 296], [242, 299]]) prop2('container', x, z); prop2('container', 256, 262, Math.PI / 2); prop2('container', 256, 267, Math.PI / 2);
  prop2('car', 226, 219, 1.57); prop2('ute', 226, 226, 1.57); prop2('caravan', 226, 235, 1.57); prop2('bin', 222, 244); prop2('bin', 222, 266);
  // semis nosed in at the depot, a stack yard along the west and a few left where the drivers got out
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) m.prop('container', 126 + i * 4.6, C + s * 46, rng.range(-0.04, 0.04));
    for (let i = 0; i < 4; i++) m.prop('container', 68 + rng.range(-0.5, 0.5), C + s * (18 + i * 9.5), 0);
    m.prop('container', 76, C + s * 22, 0); m.prop('container', 122, C + s * 19, 1.35); m.prop('ute', 140, C + s * 16, 1.57); m.prop('bin', 158, C + s * 18);
  }
  for (const [x, z] of [[572, 340], [598, 344], [566, 366], [478, 362]]) m.prop('container', x, z, rng.pick([0, 1.57]));
  for (const [x, z] of [[566, 344], [594, 356], [482, 356]]) m.prop('ute', x, z, rng.range(0, 6)); for (const [x, z] of [[508, 338], [560, 372], [600, 338]]) m.prop('bin', x, z, rng.range(0, 6));
  // everyone was leaving town: a stalled queue on the southbound side, thinning toward each end, with gaps to drive through
  for (let z = 118; z < 540; z += rng.range(9, 21)) {
    if (Math.abs(z - C) < 22 || Math.abs(z - 167) < 9 || Math.abs(z - M(167)) < 9) continue;
    const slope = (centre(z + 1) - centre(z - 1)) / 2, side = rng.chance(0.68) ? 2.8 : -2.8;
    m.prop(rng.pick(['car', 'car', 'car', 'ute', 'ute', 'caravan'] as Prop['k'][]), centre(z) + HALF + side + rng.range(-0.4, 0.4), z, Math.atan2(slope, 1) + (rng.chance(0.15) ? rng.range(-0.7, 0.7) : 0));
  }
  prop2('container', centre(228) - HALF + 1, 228, 0.55); prop2('ute', centre(148) - HALF - 2, 148, 3.0);   // a jackknifed trailer in each long lane
  for (let i = 0; i < 17; i++) { const x = rng.range(504, 624), z = rng.range(34, 130); if (Math.abs(x - 565) > 6) prop2('bale', x, z, rng.range(0, 3)); }
  for (const z of [122, 206]) prop2('sign', centre(z) + HALF + 10, z, Math.PI); prop2('sign', 262, 206, Math.PI); prop2('sign', 188, 232, -Math.PI / 2);
  m.poles(188, 176, 188, 304, 32); m.poles(188, 336, 188, 464, 32); m.poles(452, 464, 452, 336, 32); m.poles(452, 304, 452, 176, 32);
  m.poles(20, 156, 168, 166, 37); m.poles(M(20), M(156), M(168), M(166), 37);
  for (const x of [200, 236, 288, 352, 404, 440]) { const s = x < C ? -1 : 1; m.prop('light', x, C + s * 9, (s * Math.PI) / 2); }
  for (const z of [194, 230, 266]) prop2('light', centre(z) - HALF - 8, z, 0);
  prop2('light', 240, 240, Math.PI); for (const s of [-1, 1]) { m.prop('light', 84, C + s * 50, 0); m.prop('light', 118, C + s * 14, 0); m.prop('light', 530, C + s * 40, 0); }
  for (const p of m.props) p.s = 1;                                       // the renderer uses s as scale; keep vehicles full size

  // clear the parade ground at each drop zone, and never plant on a road shoulder
  m.trees = m.trees.filter(t => !(dist(t.x, t.z, C, 596) < 40 || dist(t.x, t.z, C, 44) < 40));
  m.treeD.fill(0); for (const t of m.trees) { const i = idx(clamp(Math.floor(t.x / CELL), 0, N - 1), clamp(Math.floor(t.z / CELL), 0, N - 1)); m.treeD[i] = Math.min(1, m.treeD[i] + (t.k === 4 ? 0.3 : 0.5)); }

  return m.done({
    id: 'southbound', name: 'Southbound', place: 'Hume Freeway, north-east Victoria',
    blurb: 'Two carriageways, two roadhouses and nowhere to hide on the bitumen. Whoever moves first owns the road.',
    points: [
      { name: 'Truck Depot', short: 'DEPOT', circles: [{ x: 98, z: C - 36, r: 15 }, { x: 98, z: C + 36, r: 15 }] },
      { name: 'Twin Roadhouses', short: 'FUEL', circles: [{ x: 246, z: 280, r: 15 }, { x: M(246), z: M(280), r: 15 }] },
      { name: 'New Estate', short: 'ESTATE', circles: [{ x: 494, z: 288, r: 14 }, { x: 580, z: 352, r: 14 }] },
    ],
    bases: [{ x: C, z: 596, r: 62 }, { x: C, z: 44, r: 62 }],
    env: { time: 'day', sunAz: 2.75, sunEl: 1.02, wind: [0.5, 1.2], dry: 0.8, weather: 'clear' },
  });
}
