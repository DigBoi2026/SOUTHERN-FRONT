// The Outer East, 2 km: where Melbourne's last estates run into paddocks and the first hills.
// What decides a fight (roads, ridges, cuttings, the creek and the easement gully) turns onto itself through 180 degrees,
// so both sides get the same ground. What sits on it does not: a freeway in the north answers a railway in the south,
// a golf course answers a market garden, a new estate answers an old dairy town.
// All four points start neutral and stand in a line across the middle, so each is as long a drive for one side as for the other (round 27). A walled brewery suits men on foot, an open car park suits hover guns, and neither is on anybody's doorstep.
import { CELL, N, SIZE, clamp, dist, fbm, noise2, smooth } from '../sim/core';
import { MB, S, segDist, symNoise, type BuildingKind, type MapData, type Prop, type Road } from '../sim/maps';

type P = [number, number];
/** surface, middle x and z, width, depth, turn */ type Field = [number, number, number, number, number, number];
const W = 2048, C = W / 2, TAU = Math.PI * 2;
const turn = (p: P[]): P[] => p.map(([x, z]): P => [W - x, W - z]);
const along = (x: number, z: number, pts: P[]) => { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i - 1], pts[i])); return d; };
/** Smooth road line through every given point, one vertex about each `step` metres. */
function curve(p: P[], step = 24): P[] {
  const out: P[] = [p[0]], at = (i: number): P => i < 0 ? [2 * p[0][0] - p[1][0], 2 * p[0][1] - p[1][1]] : i >= p.length ? [2 * p[i - 1][0] - p[i - 2][0], 2 * p[i - 1][1] - p[i - 2][1]] : p[i];
  for (let i = 0; i < p.length - 1; i++) { const a = at(i - 1), b = p[i], c = p[i + 1], d = at(i + 2), n = Math.max(1, Math.round(dist(b[0], b[1], c[0], c[1]) / step)); for (let k = 1; k <= n; k++) { const t = k / n, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); out.push([f(0), f(1)]); } }
  return out;
}

// ---------------------------------------------------------------- lines the whole map hangs on
/** Kettle Creek, running the full height of the map on the west side of town. */
const creekX = (z: number) => 800 + 26 * Math.sin((z - C) / 118) + 13 * Math.sin((z - C) / 47 + 1) + 22 * smooth(420, 900, Math.abs(z - C)) * Math.sin(z / 150);
/** The pipeline easement: a dry gully, the creek's twin on the east side of town. */
const gullyX = (z: number) => W - creekX(W - z);
/** Middle of the southern cutting (rail and Railway Parade). The freeway in the north is its twin. */
const cutZ = (x: number) => 1296 + 30 * Math.sin((x - C) / 300) + 9 * Math.sin((x - C) / 118);
const CROSS = [262, 598, 1006, 1444, 1786];        // where roads go over the southern cutting at ground level
const cutDepth = (x: number) => CROSS.reduce((k, q) => Math.min(k, smooth(34, 88, Math.abs(x - q))), 1) * 5.4;

const BASE0: P = [C + 30, 1800], HOME0: P = [C + 10, 1522];
const HIGH: P[] = [[C + 24, W], [C + 26, 1920], BASE0, [C + 50, 1655], HOME0, [C - 26, 1410], [C - 14, 1290], [C, 1180], [C, C]];
const WEST_RD: P[] = [HOME0, [930, 1500], [840, 1476], [730, 1470], [650, 1452], [606, 1408], [600, 1320], [592, 1190], [576, 1088], [574, C]];
const EAST_RD: P[] = [HOME0, [1150, 1516], [1290, 1506], [1382, 1486], [1430, 1438], [1440, 1340], [1446, 1290], [1466, 1184], [1474, 1088], [1474, C]];
const BOUNDARY: P[] = [[0, 1104], [180, 1112], [380, 1104], [574, 1088], [680, 1052], [800, 1030], [910, C], [C, C]];
const RIDGE_RD: P[] = [[592, 1190], [690, 1204], [800, 1196], [910, 1180], [C, 1180], [1138, 1180], [1248, 1190], [1360, 1198], [1462, 1184]];
const TRACK_W: P[] = [BASE0, [900, 1788], [760, 1756], [640, 1752], [520, 1758], [470, 1730], [456, 1640], [430, 1598], [340, 1590], [288, 1566], [276, 1460], [262, 1300], [272, 1190], [276, 1108]];
const TRACK_E: P[] = [BASE0, [1200, 1806], [1330, 1786], [1384, 1730], [1410, 1660], [1500, 1628], [1640, 1622], [1750, 1596], [1786, 1520], [1784, 1330], [1800, 1200], [1786, 1080], [1772, 944]];

const TOWN_W: P[] = [[910, 868], [890, 916], [880, 970], [888, C], [892, 1080], [884, 1130], [910, 1180]];

/** Ridges and spurs: a line, half width, height. Each has a twin turned about the centre. */
const RIDGES: [P[], number, number][] = [
  [[[420, 1160], [500, 1150], [552, 1138]], 46, 10], [[[606, 1130], [690, 1122]], 34, 6.5],                    // Reservoir Hill, south of the oval; its twin carries the water tanks
  [[[480, 898], [552, 906]], 40, 6.5], [[[606, 900], [700, 912], [740, 940]], 36, 6.5],                        // the rise behind the school
  [[[330, 1010], [400, 960]], 44, 7], [[[300, 1190], [380, 1240]], 50, 7], [[[150, 1000], [230, 1040]], 52, 9],
  [[[430, 1350], [560, 1330]], 46, 7], [[[660, 1262], [740, 1270]], 34, 5], [[[470, 1490], [600, 1530]], 48, 8],
  [[[850, 1370], [950, 1356]], 40, 6], [[[1070, 1366], [1190, 1340]], 42, 6.5], [[[1210, 1590], [1330, 1560]], 46, 7],
  [[[700, 1600], [840, 1640]], 48, 7], [[[1250, 1090], [1330, 1086]], 34, 5.5], [[[1290, 1286], [1380, 1262]], 38, 6],
  [[[1500, 1270], [1590, 1230]], 46, 8], [[[1600, 1130], [1680, 1160]], 44, 7], [[[1500, 1440], [1640, 1400]], 48, 8],
  [[[180, 1330], [130, 1440]], 60, 10], [[[330, 1720], [470, 1790]], 60, 9], [[[1480, 1800], [1600, 1770]], 60, 10],
];
/** Dams: centre, radius of water, and the side the wall is on (radians, 0 = +x, pi/2 = south). */
const DAMS: [number, number, number, number][] = [[372, 1180, 13, -1.6], [452, 1420, 15, 1.5], [1560, 1350, 14, -1.4], [1700, 1250, 12, 1.7], [1290, 1420, 12, -1.5], [640, 1600, 15, 1.4], [220, 1560, 17, -1.2], [1420, 1640, 14, -1.6]];
const twinDam = (d: [number, number, number, number]): [number, number, number, number] => [W - d[0], W - d[1], d[2], d[3] + Math.PI];
const POOLS = [...DAMS, ...DAMS.map(twinDam)];
const PIT: P = [1588, 1034];

/** Natural ground before anybody built on it. Turns onto itself, apart from the hills at the very edge. */
function ground(x: number, z: number): number {
  const odd = fbm(x / 190 + 3, z / 190 + 8, 2) - fbm((W - x) / 190 + 3, (W - z) / 190 + 8, 2);
  let h = 15 + symNoise(x, z, 330) * 26 + symNoise(x, z, 95) * 7;
  // long folds, the grain of the country: two families at a slant to each other, one giving way to the other
  const mix = smooth(-0.07, 0.07, symNoise(x, z, 260)), big = clamp(2.4 + symNoise(x, z, 170) * 13, 0.7, 4.8), u = x - C, v = z - C;
  const near = Math.min(dist(x, z, 574, C), dist(x, z, C, C), dist(x, z, 1474, C)), calm = 0.3 + 0.7 * smooth(170, 260, near);   // lower, closer folds round the points: hull-down rather than hidden
  h -= big * calm * ((1 - mix) * Math.cos(((v + u * 0.34) / 176) * TAU + 4.4 * odd) + mix * Math.cos(((v - u * 0.42) / 190) * TAU + 4.4 * odd));
  h -= clamp(1.15 + symNoise(x, z, 120) * 5, 0.2 + 2.7 * (1 - calm), 1.9 + 1.35 * (1 - calm)) * Math.cos(((v - u * 0.16) / 74) * TAU + 6 * odd);
  for (const [p, r, y] of RIDGES) for (let t = 0; t < 2; t++) { const X = t ? W - x : x, Z = t ? W - z : z, e = p[p.length - 1]; if (X < Math.min(p[0][0], e[0]) - r || X > Math.max(p[0][0], e[0]) + r || Z < Math.min(p[0][1], e[1]) - r - 14 || Z > Math.max(p[0][1], e[1]) + r + 14) continue; const d = along(X, Z, p); if (d < r) h += y * smooth(r, 0, d) * (0.8 + 0.4 * noise2(X / 26, Z / 26)); }
  const dc = Math.abs(x - creekX(z)), dg = Math.abs(x - gullyX(z)); h -= 6.2 * (smooth(58, 7, dc) + smooth(58, 7, dg));
  for (const [cx, cz, r, a] of POOLS) { const d = dist(x, z, cx, cz); if (d > r + 26) continue; h -= 2.2 * smooth(r + 9, r - 2, d); h += 3.4 * smooth(11, 1, Math.abs(d - r - 11)) * smooth(-0.35, 0.35, Math.cos(Math.atan2(z - cz, x - cx) - a)); }
  // the old clay pit, benched, with a spoil bank on the lip; the oval opposite has spectators' mounds instead
  const dp = Math.hypot((x - PIT[0]) / 1.15, z - PIT[1]), nib = (noise2(x / 19, z / 19) - 0.5) * 9; h -= 4.2 * smooth(58, 46, dp + nib) + 4 * smooth(36, 24, dp + nib); h += 3.6 * smooth(13, 1, Math.abs(dp - 70)) * smooth(0.1, 0.4, Math.abs(z - PIT[1]) / 70);
  // contour banks in the paddocks round the oval and the brickworks: low earth walls across the slope, just high enough to hide a hull, with gaps to drive through
  const side = smooth(190, 250, Math.abs(u)) * smooth(690, 640, Math.abs(u)); if (side > 0) { const a = Math.abs(v + u * 0.1 + 9 * Math.sin(u / 47)); h += 2.15 * side * smooth(9, 2.5, Math.min(Math.abs(a - 72), Math.abs(a - 112), Math.abs(a - 152), Math.abs(a - 192))) * smooth(-0.13, -0.07, symNoise(x, z, 44)); }
  // first hills to the east, a lower rise to the west
  h += smooth(1800, 2048, x) * (16 + 16 * fbm(z / 170, x / 170, 2)) + smooth(200, 0, x) * 9 * fbm(z / 150 + 4, 2, 2);
  return h;
}

const FW: BuildingKind[] = ['house', 'house', 'house', 'house2'];
const OVAL = { x: 482, z: 1020, rx: 56, rz: 43 };
/** Middles of the two circles at each point that moved off its road crossing. */
const BREW: P[] = [[1442, 1024], [1506, 1024]], CHIPS: P[] = [[1744, 1002], [1812, 998]], FOOTY: P[] = [[OVAL.x - 37, OVAL.z], [OVAL.x + 37, OVAL.z]];

/** Middle of Tarrin: a two-lane roundabout, and a cross street through the shops either side of it. Each circle sits where a cross street meets Main Street, so it can be come at four ways.
 *  What a squad can hold here is laid out in pairs, one turned 180 degrees from the other: bank for bank, flats for flats, offices for offices. */
const RING = 20, RINGW = 12, SIDE = 53, SHOPS: P[] = [[C - SIDE, C], [C + SIDE, C]];
const inTown = (x: number, z: number) => (Math.abs(x - C) < 122 && Math.abs(z - C) < 34) || (Math.abs(x - C) < 28 && Math.abs(z - C) < 56);

export function make(): MapData {
  const m = new MB(3137, 512), { rng } = m;
  m.fill(S.GRASS); m.terrain(ground);
  const local = (x0: number, z0: number, x1: number, z1: number, s: number, f: (x: number, z: number) => boolean) => { for (let z = Math.max(0, Math.floor(z0 / CELL)); z <= Math.min(N - 1, z1 / CELL); z++) for (let x = Math.max(0, Math.floor(x0 / CELL)); x <= Math.min(N - 1, x1 / CELL); x++) if (f((x + 0.5) * CELL, (z + 0.5) * CELL)) m.surf[z * N + x] = s; };
  /** A turned rectangle of one surface: paddocks, yards, fairways. */
  const field = (s: number, x: number, z: number, w: number, d: number, a = 0) => { const R = (w + d) / 2, c = Math.cos(a), n = Math.sin(a); local(x - R, z - R, x + R, z + R, s, (X, Z) => { const u = (X - x) * c + (Z - z) * n, v = (Z - z) * c - (X - x) * n; return Math.abs(u) < w / 2 && Math.abs(v) < d / 2; }); };
  const blob = (s: number, x: number, z: number, rx: number, rz: number, a = 0) => { const R = Math.max(rx, rz) + 8, c = Math.cos(a), n = Math.sin(a); local(x - R, z - R, x + R, z + R, s, (X, Z) => { const u = ((X - x) * c + (Z - z) * n) / rx, v = ((Z - z) * c - (X - x) * n) / rz; return u * u + v * v < 1 + (noise2(X / 9, Z / 9) - 0.5) * 0.4; }); };
  const corner = (x: number, z: number, w: number, d: number, a: number, u: number, v: number): P => [x + Math.cos(a) * u * w / 2 - Math.sin(a) * v * d / 2, z + Math.sin(a) * u * w / 2 + Math.cos(a) * v * d / 2];
  const road = (p: P[], w: number, k: Road['kind'] = 'asphalt') => m.road(curve(p), w, k);
  const road2 = (p: P[], w: number, k: Road['kind'] = 'asphalt') => { const q = curve(p); m.road(q, w, k); m.road(turn(q), w, k); };

  // ================================================================ paddocks, laid down first so everything else cuts through them
  // Each block of country between the section roads is split again and again, the way it was subdivided and sold.
  const FIELDS: Field[] = [], cut = (x0: number, z0: number, x1: number, z1: number, a: number, cx: number, cz: number) => {
    const w = x1 - x0, d = z1 - z0; if (w > 175 || d > 150 || (w > 120 && d > 100 && rng.chance(0.4))) { const t = rng.range(0.38, 0.62); if (w > d * 1.1) { cut(x0, z0, x0 + w * t, z1, a, cx, cz); cut(x0 + w * t, z0, x1, z1, a, cx, cz); } else { cut(x0, z0, x1, z0 + d * t, a, cx, cz); cut(x0, z0 + d * t, x1, z1, a, cx, cz); } return; }
    const mx = (x0 + x1) / 2 - cx, mz = (z0 + z1) / 2 - cz, q = rng.next(), s = q < 0.27 ? S.CROP : q < 0.37 ? S.DIRT : q < 0.47 ? S.LAWN : S.GRASS; FIELDS.push([s, cx + mx * Math.cos(a) - mz * Math.sin(a), cz + mx * Math.sin(a) + mz * Math.cos(a), w - 5, d - 5, a]);
  };
  for (const [x0, z0, x1, z1, a] of [[14, 1120, 262, 1286, 0.02], [14, 1330, 268, 1590, 0.03], [290, 1330, 560, 1580, -0.02], [14, 1610, 440, 2034, 0.03], [480, 1780, 760, 2034, -0.03], [480, 1500, 760, 1730, 0.05], [290, 1130, 440, 1260, 0.03], [14, 780, 262, 1080, -0.03], [290, 790, 540, 930, 0.05], [14, 420, 250, 720, 0.04], [290, 420, 530, 710, -0.05], [14, 14, 420, 395, -0.02], [450, 14, 750, 420, 0.04],
    [1800, 980, 1960, 1290, 0.03], [1640, 1120, 1770, 1270, -0.04], [1500, 1330, 1770, 1600, 0.03], [1430, 1650, 1880, 2034, -0.03], [1230, 1810, 1400, 2034, 0.02], [1190, 1550, 1390, 1760, 0.05], [1800, 640, 1960, 920, -0.03], [1600, 780, 1750, 900, 0.03], [1620, 450, 1760, 700, 0.04], [1280, 14, 1800, 320, 0.03], [1280, 330, 1590, 560, -0.04], [1800, 330, 1950, 620, 0.05]]) cut(x0, z0, x1, z1, a, (x0 + x1) / 2, (z0 + z1) / 2);
  for (const [s, x, z, w, d, a] of FIELDS) if (s !== S.GRASS) field(s, x, z, w, d, a);

  // ---- golf course (north-west) and market garden (south-east): long parallel strips, one of lawn, one of tilled soil
  const FAIR: [P, P, number][] = [[[548, 700], [690, 706], 15], [[700, 670], [570, 640], 14], [[556, 604], [690, 600], 15], [[712, 596], [724, 690], 12]];
  for (const [a, b, r] of FAIR) { const R = r + 6; local(Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, S.LAWN, (x, z) => segDist(x, z, a, b) + (noise2(x / 14, z / 14) - 0.5) * 9 < r); }
  for (const [x, z] of [[690, 722], [704, 712], [556, 628], [584, 652], [694, 616], [738, 706], [712, 580]] as P[]) blob(S.SAND, x, z, 7, 5, x);
  for (let i = 0; i < 6; i++) field(i % 2 ? S.CROP : S.DIRT, 1312 + i * 24, 1346 - i * 5, 19, 96, 0.2);
  // ---- lawns, yards and bare earth
  blob(S.LAWN, OVAL.x, OVAL.z, OVAL.rx, OVAL.rz); local(OVAL.x - 60, OVAL.z - 50, OVAL.x + 60, OVAL.z + 50, S.LAWN, (x, z) => ((x - OVAL.x) / OVAL.rx) ** 2 + ((z - OVAL.z) / OVAL.rz) ** 2 < 1);
  field(S.CONCRETE, 628, 1012, 66, 66); field(S.LAWN, 676, 1004, 26, 60);                                                 // school yard and its patch of grass
  field(S.CONCRETE, 1470, 1024, 120, 92); blob(S.DIRT, PIT[0], PIT[1], 72, 62); field(S.DIRT, 1540, 1000, 30, 60);        // brickworks, pit
  field(S.CONCRETE, 1380, 1138, 74, 70); field(S.CONCRETE, 390, 1020, 26, 44); field(S.DIRT, 390, 1072, 7, 62); field(S.CONCRETE, 996, 1552, 72, 56); field(S.CONCRETE, 1078, 1552, 60, 44);    // light industry, brewery yard, keg yard over the road
  for (const s of [-1, 1]) { field(S.CONCRETE, C + s * 78, C + s * 36, 40, 20); field(S.CONCRETE, C - s * 78, C + s * 36, 40, 20); field(S.CONCRETE, C + s * 36, C + s * 33, 26, 10); } field(S.CONCRETE, C, C, 220, 20); field(S.CONCRETE, C, C, 20, 110); local(C - 40, C - 40, C + 40, C + 40, S.CONCRETE, (x, z) => dist(x, z, C, C) < 34);      // car parks behind the shops, then paving along the fronts and round the roundabout
  field(S.CONCRETE, 962, 800, 62, 40); field(S.CONCRETE, 1082, 798, 62, 40);                                             // roadhouses either side of the interchange
  field(S.LAWN, 1100, 916, 48, 44); field(S.LAWN, 936, 1140, 34, 44); blob(S.LAWN, 918, 502, 42, 30); field(S.DIRT, 1452, 642, 84, 60, 0.1);
  field(S.CONCRETE, 1778, 1000, 142, 60);                                                                                 // the fish shop's car park, wide open north and south
  field(S.CONCRETE, 1030, 514, 172, 58);                                                                                 // the corner shops' car park, wide open to the south

  // ================================================================ water, then the roads that cross it
  for (let z = 0; z < N; z++) { const Z = (z + 0.5) * CELL, X = creekX(Z), w = 4.6 + 2 * noise2(Z / 40, 5); for (let x = Math.floor((X - w) / CELL); x <= Math.floor((X + w) / CELL); x++) m.surf[z * N + x] = S.WATER; }
  for (const [x, z, r] of POOLS) local(x - r - 4, z - r - 4, x + r + 4, z + r + 4, S.WATER, (X, Z) => dist(X, Z, x, z) + (noise2(X / 7, Z / 7) - 0.5) * 5 < r);
  local(1560, 1000, 1620, 1070, S.WATER, (x, z) => ((x - PIT[0] - 4) / 17) ** 2 + ((z - PIT[1]) / 11) ** 2 < 1);
  local(880, 480, 960, 530, S.WATER, (x, z) => ((x - 916) / 22) ** 2 + ((z - 500) / 13) ** 2 < 1);
  for (const q of [95, 330, 616]) for (const s of [-1, 1]) { const z = C + s * q, x = creekX(z); blob(S.DIRT, x, z, 16, 8); }    // stock crossings, hard bottom

  const cutS: P[] = []; for (let x = 0; x <= W; x += 32) cutS.push([x, cutZ(x)]);
  const cutN = turn(cutS), off = (p: P[], o: number) => p.map(([x, z], i): P => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], L = dist(a[0], a[1], b[0], b[1]); return [x - ((b[1] - a[1]) / L) * o, z + ((b[0] - a[0]) / L) * o]; });
  m.road(off(cutS, -9), 8, 'rail'); m.road(off(cutS, 6), 9); m.road(off(cutN, -9.5), 11); m.road(off(cutN, 9.5), 11);     // rail and Railway Parade; two carriageways
  const spine = curve([...HIGH, ...turn(HIGH).reverse().slice(1)]), boundary = curve([...BOUNDARY, ...turn(BOUNDARY).reverse().slice(1)]);
  for (const t of [TRACK_W, TRACK_E]) road2(t, 6, 'dirt');
  road2([[606, 1408], [520, 1430], [400, 1440], [276, 1452]], 6, 'dirt'); road2([[1440, 1348], [1520, 1384], [1640, 1370], [1784, 1356]], 6, 'dirt'); road2([[1382, 1486], [1480, 1500], [1620, 1492], [1786, 1520]], 7);
  road2([[288, 1566], [276, 1700], [268, 1880], [270, W]], 6, 'dirt'); road2([[262, 1452], [120, 1446], [0, 1450]], 6, 'dirt'); road2([[1786, 1520], [1900, 1510], [W, 1530]], 6, 'dirt'); road2([[640, 1752], [628, 1600], [606, 1408]], 6, 'dirt'); road2([[1410, 1660], [1396, 1560], [1382, 1486]], 6, 'dirt'); road2([[520, 1758], [530, 1900], [524, W]], 6, 'dirt'); road2([[1384, 1730], [1410, 1900], [1420, W]], 6, 'dirt');
  road2(Array.from({ length: 16 }, (_, i): P => { const z = 1478 - i * 60.5; return [creekX(z) + 27, z]; }), 5, 'dirt');   // creek trail and its twin, the easement track
  road2([[276, 1108], [320, 1010], [400, 940], [500, 880], [586, 858]], 6, 'dirt');
  road2(RIDGE_RD, 8); road2(WEST_RD, 9); road2(EAST_RD, 9); 
  // the two main roads stop at the roundabout and start again on the far side of it
  const arms = (p: P[], w: number) => { const i = p.findIndex(([x, z]) => dist(x, z, C, C) < 0.5), stop = (q: P[]): P[] => { const o = q.filter(([x, z]) => dist(x, z, C, C) > RING + 4), e = o[o.length - 1], L = dist(e[0], e[1], C, C); return [...o, [C + (e[0] - C) / L * (RING - 1), C + (e[1] - C) / L * (RING - 1)]]; }; m.road(stop(p.slice(0, i + 1)), w); m.road(stop(p.slice(i).reverse()), w); };
  arms(boundary, 11); arms(spine, 12);

  // ---- town streets
  m.road([[882, 950], [1138, 950]], 8); m.road([[886, 1098], [1138, 1098]], 8); road(TOWN_W, 8); m.road([[1138, 868], [1138, 1180]], 8);
  for (const x of [C - SIDE, C + SIDE]) m.road([[x, 949], [x, C], [x, 1099]], 6);                                         // Bank Lane and Butchers Lane
  m.road(Array.from({ length: 25 }, (_, i): P => [C + Math.sin(i / 24 * TAU) * RING, C + Math.cos(i / 24 * TAU) * RING]), RINGW); local(C - 16, C - 16, C + 16, C + 16, S.LAWN, (x, z) => dist(x, z, C, C) < RING - RINGW / 2);
  road([[910, 1180], [908, 1236], [940, 1254], [1012, 1252], [1100, 1252], [1136, 1238], [1138, 1180]], 8); road([[1138, 868], [1130, 812], [1100, 796], [1036, 798], [948, 800]], 8); road([[948, 800], [890, 786], [800, 766], [720, 750], [656, 735]], 8); road([[1130, 814], [1200, 816], [1290, 804], [1372, 792]], 8);
  // ---- Dairy: the old town, a square grid
  road([[HOME0[0] - 26, 1448], [890, 1446]], 8); road([[1000, 1452], [1160, 1450]], 8); road([[890, 1446], [884, 1500], [880, 1592]], 8); road([[1160, 1450], [1172, 1512], [1180, 1592]], 8); road([[880, 1592], [1030, 1598], [1180, 1592]], 8); road([[884, 1540], [850, 1560], [842, 1620]], 7);
  // ---- Larkrise: bent courts and crescents off one collector
  road([[994, 452], [930, 436], [868, 462], [856, 530], [894, 592], [970, 612], [1046, 606]], 8); road([[996, 452], [1080, 430], [1150, 462], [1176, 552]], 8); road([[1176, 552], [1160, 604], [1104, 628], [1050, 618]], 8); road([[1150, 462], [1216, 440], [1254, 398], [1246, 356]], 7); road([[868, 462], [812, 430], [806, 380]], 7);
  // ---- Paperbark Court (south-west), Banksia Rise (north-east), Foundry Court and the lanes round the school
  road([[600, 1360], [660, 1372], [712, 1350], [772, 1356]], 7); road([[730, 1470], [742, 1410], [712, 1350]], 7); road([[606, 1408], [548, 1394], [510, 1350]], 7);
  road([[1442, 640], [1490, 622], [1536, 620]], 7); road([[1448, 728], [1500, 716], [1530, 680], [1536, 620], [1530, 560], [1480, 548], [1430, 560], [1398, 596]], 7); road([[1536, 620], [1590, 610], [1618, 650]], 7);
  road([[1360, 1198], [1350, 1130], [1392, 1102], [1462, 1110]], 8); road([[688, 850], [694, 920], [660, 950], [582, 944]], 7); road([[1448, 760], [1370, 790], [1330, 846]], 7);
  road([[668, 1202], [672, 1120], [742, 1112]], 7); road([[1360, 860], [1364, 916], [1312, 926]], 7);
  // ---- farm drives
  for (const p of [[[300, 1450], [340, 1500], [352, 1540]], [[262, 1300], [200, 1290], [176, 1270]], [[264, 718], [330, 700], [360, 668]], [[400, 1600], [360, 1650], [300, 1660]], [[1784, 1330], [1720, 1300], [1712, 1290]], [[1748, 598], [1800, 640], [1850, 640]], [[1700, 1520], [1770, 1560], [1800, 1610]], [[348, 528], [420, 560], [450, 548]], [[1560, 1660], [1600, 1720], [1610, 1740]], [[488, 388], [450, 350], [446, 330]]] as P[][]) road(p, 5, 'dirt');
  road([[1474, 960], [1530, 930], [1584, 896]], 5, 'dirt'); road([[574, 1088], [520, 1120], [464, 1152]], 5, 'dirt');         // up to the tanks, and up Reservoir Hill

  // ================================================================ buildings
  /** Houses either side of a road line: front doors to the street, fences and gums behind, a car now and then. */
  const row = (p: P[], from: number, to: number, gap: number, o: { k?: BuildingKind[]; set?: number; sides?: number[]; p?: number; fence?: Parameters<MB['fence']>[0] } = {}) => {
    const { k = FW, set = 15, sides = [-1, 1], p: ch = 0.93, fence = 'colorbond' } = o; let s = 0, next = from + gap / 2;
    for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], L = dist(a[0], a[1], b[0], b[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, horiz = Math.abs(ux) > Math.abs(uz);
      while (next <= s + L && next < to) { const t = next - s, x = a[0] + ux * t, z = a[1] + uz * t; next += gap; for (const side of sides) { const kind = rng.pick(k), q = set + rng.range(-1, 2.5), j = rng.range(-1.5, 1.5), go = rng.chance(ch), car = rng.next(), tree = rng.next(), r = horiz ? (side * Math.sign(ux) > 0 ? 2 : 0) : side * Math.sign(uz) > 0 ? 3 : 1; if (!go) continue;
        const X = x - uz * side * q + ux * j, Z = z + ux * side * q + uz * j; if (!m.b(kind, X, Z, r)) continue;
        if (car < 0.3) m.prop(rng.pick(['ute', 'car', 'car', 'caravan', 'car'] as Prop['k'][]), x + ux * gap * 0.42 - uz * side * (set - 5), z + uz * gap * 0.42 + ux * side * (set - 5), Math.atan2(-uz, ux) + (rng.chance(0.5) ? 0 : Math.PI / 2));
        const bx = X - uz * side * 10, bz = Z + ux * side * 10; if (tree < 0.8) m.fence(fence, bx - ux * gap * 0.46, bz - uz * gap * 0.46, bx + ux * gap * 0.46, bz + uz * gap * 0.46);
        if (tree < 0.7) m.tree(bx + ux * rng.range(-8, 8) + uz * side * 3, bz + uz * rng.range(-8, 8) - ux * side * 3, rng.int(3), 0.85); if (tree > 0.35) m.tree(x + ux * 9 - uz * side * 7.5, z + uz * 9 + ux * side * 7.5, tree > 0.8 ? 1 : 2, 0.7); } }
      s += L; }
  };
  // The only roofs a squad can hold near the oval are the grandstand and the gym, one behind each goal: as far from one base as from the other, and each over its own circle. Nothing else is built within 150 m.
  const free = m.taken.slice(), ring: number[] = []; for (let i = 0; i < N * N; i++) if (dist((i % N + 0.5) * CELL, (Math.floor(i / N) + 0.5) * CELL, OVAL.x, OVAL.z) < 156) { ring.push(i); m.taken[i] = 1; }
  const OLD: BuildingKind[] = ['house', 'house', 'house', 'house', 'house2'], NEW: BuildingKind[] = ['house2', 'house', 'house2', 'house'];

  /** One building where it is wanted, or as near as the ground allows. */
  const put = (k: BuildingKind, x: number, z: number, r = 0) => { r &= 3; for (let i = 0; i < 60; i++) { const a = i * 2.4, d = 2.6 * Math.sqrt(i); if (m.b(k, x + Math.cos(a) * d, z + Math.sin(a) * d, r)) return; } };
  for (const q of m.roads) if (q.kind === 'dirt') for (let i = 1; i < q.pts.length; i++) { const a = q.pts[i - 1], b = q.pts[i], n = Math.ceil(dist(a[0], a[1], b[0], b[1]) / 2); for (let k = 0; k <= n; k++) for (const o of [-2, 2]) m.taken[clamp(Math.floor((a[1] + (b[1] - a[1]) * k / n + o) / CELL), 0, N - 1) * N + clamp(Math.floor((a[0] + (b[0] - a[0]) * k / n + o) / CELL), 0, N - 1)] = 1; }   // nothing gets built on a track
  for (const [x, z, w, d] of [[1100, 916, 46, 42], [936, 1140, 32, 42], [918, 502, 64, 44], [1024, 588, 184, 88]]) for (let c = -d / 2; c < d / 2; c += CELL) for (let a = -w / 2; a < w / 2; a += CELL) m.taken[Math.floor((z + c) / CELL) * N + Math.floor((x + a) / CELL)] = 1;   // parks stay parks, and the view south from the fish shop stays a view
  // ---- main street: a bank or a block of flats on each corner of the roundabout, a lane, then shops shoulder to shoulder; more shops up the two side arms
  // The dice are put back to where they stood before the town was rebuilt, here and below, so the rest of the map has not moved.
  const twin = (k: BuildingKind, u: number, v: number, r: number, k2 = k) => { m.b(k, C + u, C + v, r, true); m.b(k2, C - u, C - v, (r + 2) % 4, true); };
  m.b('bigsnag', C, C, 0, true); twin('bendingo', -38, -19.5, 0, 'commonwelf'); twin('flats', 38, -18, 0); twin('office', 98, -19, 0); twin('hall', 72.5, -20, 0, 'pub');
  for (const u of [-64.6, -76.4, -88.2]) twin('shop', u, -16.5, 0); for (const v of [-37, -48.8]) { twin('shop', -16.8, v, 1); twin('shop', 16.8, v, 3); }
  twin('flats', 37, -45, 0); m.b('shed', C - 37, C - 45, 1, true); m.b('church', C + 37, C + 47, 2, true); m.rng.s = 2929476396;
  row([[916, 950], [1132, 950]], 0, 216, 23.5, { k: OLD, p: 0.86 }); row([[916, 1098], [1132, 1098]], 0, 216, 23.5, { k: [...FW, 'house2'], p: 0.86 });
  m.rng.s = 3971018945; row([[918, 868], [1132, 868]], 0, 214, 23.5, { k: OLD, p: 0.88 }); row([[918, 1180], [1132, 1180]], 0, 214, 23.5, { k: OLD, p: 0.88 });
  m.rng.s = 206064622; row(curve(TOWN_W), 10, 310, 24, { p: 0.9 }); row([[1138, 878], [1138, 1172]], 0, 294, 24, { p: 0.88 });
  m.rng.s = 4143444433;
  // ---- station precinct (south), roadhouses and motel (north)
  m.b('station', 970, 1266, 2, true); m.b('station', 1046, 1271, 2, true); put('pub', 978, 1236, 0); put('shop', 1036, 1234, 0); m.b('shop', 1048, 1234, 0, true); put('shop', 1062, 1234, 0); put('house', 1090, 1234, 0); put('flats', 938, 1232, 0); put('shed', 1112, 1274, 2); put('hall', 1030, 1213, 1);
  put('servo', 962, 780, 0); put('servo', 1082, 780, 0); put('flats', 1066, 818, 2); put('flats', 1090, 818, 2); put('shop', 976, 818, 2); m.b('shop', 988, 818, 2, true); put('shop', 1002, 818, 2); put('shed', 942, 822, 2); put('house', 1114, 822, 2); put('substation', 1014, 776, 0);
  // ---- school, oval and the streets behind
  m.b('school', 634, 988, 0, true); m.b('school', 648, 1026, 1, true); put('hall', 668, 982, 1);
  row([[688, 858], [694, 920], [660, 950], [590, 944]], 6, 200, 23, { k: OLD }); row([[592, 1190], [690, 1204], [776, 1198]], 14, 180, 24, { k: OLD, p: 0.8 }); row([[690, 1048], [776, 1032]], 0, 90, 24, { p: 0.9 }); row([[616, 854], [776, 858]], 80, 170, 24, { k: OLD, sides: [-1] });
  row([[668, 1196], [672, 1120], [742, 1112]], 24, 150, 24, { k: OLD }); row([[1360, 866], [1364, 916], [1312, 926]], 10, 100, 25, { k: ['shed', 'house', 'shop'], set: 18, fence: 'wire' });
  // ---- brickworks and light industry
  m.b('pub', 1440, 990, 0, true); m.b('shed', 1512, 990, 0, true); m.b('barn', 1522, 1024, 1, true); m.b('shed', 1512, 1058, 2, true); m.b('brewery', 1443, 1062, 2, true); m.b('silo', 1412, 1026, 1, true); put('office', 1406, 984, 0);
  put('shed', 1362, 1164, 0); put('shed', 1396, 1162, 0); put('shed', 1392, 1128, 2); put('shed', 1428, 1130, 1); put('shed', 1424, 1158, 0); put('shop', 1330, 1130, 3); put('shed', 1326, 1160, 1); put('substation', 1490, 1112, 0); put('shed', 1498, 1140, 1); put('shed', 1500, 1176, 1);
  put('shed', 1428, 918, 0); put('shed', 1436, 884, 0); put('barn', 1380, 962, 0); put('shed', 1336, 982, 0); put('shed', 1300, 988, 1); put('shed', 1364, 1034, 2); put('shed', 1328, 1040, 2); put('house', 1296, 1048, 2);
  for (const [x, z] of [[1548, 898], [1562, 904], [1576, 897]]) put('tank', x, z); put('tank', 470, 1146); put('shed', 446, 1158, 0);
  // ---- the old dairy: stores close round two yards, brick walls between them, weatherboard streets outside. The brewery stood here until round 27
  m.b('barn', 1001, 1534, 0, true); m.b('shed', 971, 1563, 1, true); m.b('barn', 1004, 1584, 2, true); m.b('pub', 1068, 1534, 2, true); m.b('shed', 1074, 1579, 2, true); m.b('barn', 1100, 1553, 3, true);
  put('barn', 966, 1494, 0); put('hall', 1066, 1486, 0); put('shop', 1092, 1488, 0); put('shop', 1106, 1488, 0); put('church', 1132, 1560, 2); put('flats', 1000, 1484, 0); put('pavilion', 1128, 1534, 2);
  for (const [x0, z0, x1, z1] of [[1029, 1526, 1029, 1553], [1029, 1566, 1029, 1590], [1016, 1590, 1029, 1590], [980, 1577, 992, 1577], [1053, 1526, 1053, 1548], [1053, 1561, 1053, 1588], [1053, 1526, 1058, 1526], [1078, 1526, 1107, 1526], [1107, 1526, 1107, 1542], [1053, 1588, 1061, 1588]]) m.fence('brick', x0, z0, x1, z1);
  row([[990, 1448], [890, 1446]], 0, 100, 23.5, { k: OLD, fence: 'picket' }); row([[1008, 1452], [1160, 1450]], 6, 152, 23.5, { k: OLD, fence: 'picket' }); row([[888, 1456], [884, 1500], [880, 1586]], 0, 130, 23.5, { k: OLD, sides: [1, -1] }); row([[1162, 1460], [1172, 1512], [1180, 1586]], 0, 130, 23.5, { k: OLD }); row([[890, 1592], [1030, 1598], [1172, 1592]], 0, 282, 23.5, { k: OLD, p: 0.85 });
  // ---- Larkrise shops: a servo and a corner shop on one big car park, houses kept well back. The fish shop stood here until round 27
  m.b('shop', 1056, 493, 0, true); m.b('servo', 966, 495, 0, true); m.b('shed', 1112, 484, 0, true);
  row(curve([[986, 450], [930, 436], [868, 462], [856, 530], [894, 592], [970, 612], [1036, 606]]), 4, 420, 23, { k: NEW, p: 0.9 }); row(curve([[1006, 450], [1080, 430], [1150, 462], [1176, 552], [1160, 604], [1104, 628]]), 4, 330, 23, { k: NEW, p: 0.9 }); row(curve([[1150, 462], [1216, 440], [1254, 398], [1246, 356]]), 24, 190, 23, { k: NEW });
  // ---- Paperbark Court and Banksia Rise
  row(curve([[600, 1360], [660, 1372], [712, 1350], [772, 1356]]), 10, 176, 23.5, { k: FW }); row(curve([[730, 1470], [742, 1410], [712, 1350]]), 14, 110, 24, { k: FW }); row(curve([[606, 1408], [548, 1394], [510, 1350]]), 14, 120, 24, { k: FW });
  row(curve([[1448, 728], [1500, 716], [1530, 680], [1536, 620], [1530, 560], [1480, 548], [1430, 560], [1398, 596]]), 14, 360, 24, { k: NEW, p: 0.85 }); row([[1536, 620], [1590, 610], [1618, 650]], 14, 100, 24, { k: NEW });
  // ---- golf clubhouse, nursery and market garden sheds
  put('pavilion', 640, 738, 0); put('hall', 612, 740, 0); put('shed', 540, 730, 1); put('house', 746, 676, 3); put('shed', 1338, 1420, 0); put('barn', 1300, 1280, 0); put('house', 1262, 1400, 1); put('shed', 1262, 1248, 1); put('house', 1270, 1346, 1);
  // ---- farms: house, sheds, a tank, set where a fight would want them
  const farm = (x: number, z: number, r: number, big = false) => { const c = r % 2 ? 1 : -1; put('house', x, z, r); put('barn', x + 30 * c, z + 16, r + 1 & 3); put('shed', x - 6 * c, z + 34, r); put('tank', x + 16 * c, z - 10); if (big) { put('shed', x + 36 * c, z - 18, r); put('silo', x - 30, z + 14, 1); } };
  farm(360, 1556, 0); farm(166, 1260, 1, true); farm(376, 650, 0, true); farm(286, 1668, 1); farm(1710, 1280, 1); farm(1860, 630, 0, true); farm(1808, 1626, 0, true); farm(462, 530, 1); farm(1622, 1750, 0); farm(440, 316, 0); farm(214, 960, 1); farm(1830, 1080, 0); farm(1600, 450, 1); farm(1230, 1660, 0); farm(790, 340, 1);
  put('house', 640, 1140, 0); put('barn', 1662, 1090, 1); put('house', 1640, 948 + 20, 2); put('house', 372, 1080, 0); put('barn', 420, 1070, 0);

  for (const i of ring) m.taken[i] = free[i]; m.b('stadium', OVAL.x + 74, OVAL.z, 3, true); m.b('gym', OVAL.x - 74, OVAL.z, 1, true);
  for (const [x, z, w, d] of [[1030, 514, 172, 58], [1004, 1560, 52, 34], [1078, 1552, 60, 44], [388, 1020, 22, 44]]) for (let c = -d / 2; c < d / 2; c += CELL) for (let a = -w / 2; a < w / 2; a += CELL) m.taken[Math.floor((z + c) / CELL) * N + Math.floor((x + a) / CELL)] = 1;   // no trees through the asphalt
  // boundary fence round the oval, open at both ends, both wings and on the slants
  for (let i = 0; i < 48; i++) { if (i % 6 === 0 || i % 12 === 1 || i % 12 === 11) continue; const f = (k: number): P => [OVAL.x + Math.cos(k / 48 * TAU) * (OVAL.rx + 1.5), OVAL.z + Math.sin(k / 48 * TAU) * (OVAL.rz + 1.5)], [a, b] = [f(i), f(i + 1)]; m.fence('picket', a[0], a[1], b[0], b[1]); }
  for (const [i, [x, z, r]] of WOODS.entries()) { const s = m.rng.s; m.b2('copse', x, z, r); if (i > 3) m.rng.s = s; } /* the later stands take nothing from the dice, so the rest of the map stays as it was tested */
  { const s = m.rng.s; m.b('chippy', 1812, 965, 0, true); m.b('servo', 1746, 1036, 2, true); m.b('shed', 1818, 1035, 2, true); m.b('shed', 1740, 966, 0, true); m.rng.s = s; }   // Fish and Chip Shop: on the farm track, just south of Boundary Road
  shape(m, cutS, cutN);
  plant(m, FIELDS, corner);
  dress(m, spine, boundary);
  links(m);
  yards(m);

  return m.done({ id: 'bigeast', name: 'The Outer East', place: 'Outer Melbourne, Victoria', blurb: 'The last estates before the hills. Street fighting along the shops, folds and cuttings on either flank, and a creek that leads all the way through.', owners: [-1, -1, -1, -1], oval: OVAL,
    points: [
      { name: 'Fish and Chip Shop', short: 'CHIPS', circles: CHIPS.map(([x, z]) => ({ x, z, r: 16 })) },
      { name: 'Footy Field', short: 'FOOTY', circles: FOOTY.map(([x, z]) => ({ x, z, r: 16 })) },
      { name: 'Main Street', short: 'SHOPS', circles: SHOPS.map(([x, z]) => ({ x, z, r: 15 })) },
      { name: 'Brewery', short: 'BREW', circles: BREW.map(([x, z]) => ({ x, z, r: 15 })) },
    ],
    bases: [{ x: BASE0[0], z: BASE0[1], r: 80 }, { x: W - BASE0[0], z: W - BASE0[1], r: 80 }],
    places: ([['Tarrin Road', 1060, 1680, 'street'], ['Tarrin Road', 990, 350, 'street'], ['Boundary Road', 250, 1108, 'street'], ['Boundary Road', 1800, 944, 'street'], ['Main Street', 1160, 1018, 'street'], ['School Road', 584, 1160, 'street'], ['Kiln Road', 1464, 880, 'street'], ['Railway Parade', 1220, cutZ(1220), 'street'], ['Foothills Freeway', 1220, W - cutZ(W - 1220), 'street'], ['Quarter Mile Road', 860, 1188, 'street'], ['Collins Lane', 1190, 860, 'street'], ['Bank Lane', C - SIDE, 976, 'street'], ['Butchers Lane', C + SIDE, 1072, 'street'],
      ['Larkrise', 1090, 440, 'place'], ['Dairy', 1180, 1622, 'place'], ['Old Brickworks', 1540, 1086, 'place'], ['Tarrin Oval', 482, 1075, 'place'], ['Tarrin Station', 1008, 1268, 'place'], ['Foundry Court', 1390, 1145, 'place'], ['Paperbark Court', 640, 1410, 'place'], ['Banksia Rise', 1470, 640, 'place'], ['Tarrin Golf Club', 640, 660, 'place'], ['Vella Market Garden', 1370, 1350, 'place'], ['The Roadhouse', 1020, 800, 'place'], ['Old Clay Pit', PIT[0], PIT[1], 'place'], ['Pipeline Easement', 1248, 1130, 'place'], ['Hallorans', 166, 1260, 'place'], ['Glenbray', 376, 650, 'place'], ['Millers', 1860, 630, 'place'], ['Stony Rise Farm', 1808, 1626, 'place'], ['Wirrabee Orchard', 1840, 1250, 'place'],
      ['Tank Hill', 1562, 890, 'hill'], ['Reservoir Hill', 486, 1158, 'hill'], ['Gallows Spur', 1570, 1420, 'hill'], ['The Foothills', 1950, 1000, 'hill'], ['Kettle Creek', creekX(1280), 1330, 'water'], ['Kettle Creek Reserve', creekX(960), 930, 'water'], ['Dairy Ford', creekX(1354), 1354, 'water'], ['Top Dam', 1676, 868, 'water']] as [string, number, number, 'street' | 'place' | 'hill' | 'water'][]).map(([name, x, z, k]) => ({ name, x, z, k })),
    env: { time: 'day', sunAz: 2.3, sunEl: 0.62, wind: [0.8, 0.3], dry: 0.5, weather: 'clear', rainAt: 700 } });
}

/** Benches roads into the ground, sinks the two cuttings, levels a pad under every building and point, then eases what is too steep to drive. */
function shape(m: MB, cutS: P[], cutN: P[]) {
  const V = N + 1;
  // a rise under each home point, before anything is benched into it: the brewery's yards look down on the road from the north, the fish shop's car park over open ground to the south
  for (const [x, z, w, d, y, R] of [[1038, 1552, 128, 46, 3.2, 40], [1030, 516, 150, 56, 3.4, 52]]) for (let i = 0; i < V * V; i++) { const q = Math.hypot(Math.max(0, Math.abs(i % V * CELL - x) - w / 2), Math.max(0, Math.abs(Math.floor(i / V) * CELL - z) - d / 2)); if (q < R) m.h[i] += y * smooth(R, 0, q); }
  const raw = m.h.slice(), at = (x: number, z: number) => raw[clamp(Math.round(z / CELL), 0, N) * V + clamp(Math.round(x / CELL), 0, N)];
  const sum = new Float32Array(V * V), wt = new Float32Array(V * V), top = new Float32Array(V * V), lock = new Uint8Array(V * V);
  const press = (i: number, d: number, y: number, R: number, k = 1) => { if (d >= R) return; const w = smooth(R, 0, d), q = k * w * w / (d * d * 0.15 + 0.1); sum[i] += y * q; wt[i] += q; if (w > top[i]) top[i] = w; };
  const bench = (pts: P[], half: number, R: number, win: number, drop: ((x: number) => number) | null, k = 1) => {
    const s: number[][] = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.ceil(dist(a[0], a[1], b[0], b[1]) / 4); for (let q = i === 1 ? 0 : 1; q <= n; q++) { const x = a[0] + (b[0] - a[0]) * q / n, z = a[1] + (b[1] - a[1]) * q / n; s.push([x, z, at(x, z)]); } }
    const near = new Map<number, [number, number]>();
    s.forEach(([px, pz], i) => { let t = 0, n = 0; for (let j = Math.max(0, i - win); j <= Math.min(s.length - 1, i + win); j++) { const w = win + 1 - Math.abs(i - j); t += s[j][2] * w; n += w; } const y = t / n - (drop ? drop(px) : 0), Q = half + R;
      for (let z = Math.max(0, Math.floor((pz - Q) / CELL)); z <= Math.min(N, Math.ceil((pz + Q) / CELL)); z++) for (let x = Math.max(0, Math.floor((px - Q) / CELL)); x <= Math.min(N, Math.ceil((px + Q) / CELL)); x++) { const d = dist(x * CELL, z * CELL, px, pz), id = z * V + x, o = near.get(id); if (!o) near.set(id, [d, y]); else if (d < o[0]) { o[0] = d; o[1] = y; } } });
    for (const [id, [d, y]] of near) press(id, Math.max(0, d - half), y, R, k);
  };
  const pad = (x: number, z: number, w: number, d: number, y: number, R: number, k = 1) => { for (let cz = Math.max(0, Math.floor((z - d / 2 - R) / CELL)); cz <= Math.min(N, Math.ceil((z + d / 2 + R) / CELL)); cz++) for (let cx = Math.max(0, Math.floor((x - w / 2 - R) / CELL)); cx <= Math.min(N, Math.ceil((x + w / 2 + R) / CELL)); cx++) press(cz * V + cx, Math.hypot(Math.max(0, Math.abs(cx * CELL - x) - w / 2), Math.max(0, Math.abs(cz * CELL - z) - d / 2)), y, R, k); };
  const mean = (x: number, z: number, r: number) => { let t = 0, n = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { t += at(x + a * r / 2, z + b * r / 2); n++; } return t / n; };
  bench(cutS, 15, 20, 22, cutDepth, 1.4); bench(cutN, 15, 20, 22, x => cutDepth(W - x), 1.4);
  for (const r of m.roads) if (r.kind !== 'rail' && r.pts.length !== cutS.length) bench(r.pts, r.w / 2, r.kind === 'dirt' ? 8 : 11, r.kind === 'dirt' ? 4 : 7, null);
  for (const [x, z, w, d] of [[574, C, 84, 34], [1474, C, 84, 34], [HOME0[0], HOME0[1], 84, 34]]) pad(x, z, w, d, mean(x, z, 30), 22, 0.6);
  pad(1030, 516, 164, 52, mean(1030, 516, 60), 26, 1.6); pad(1003, 1560, 40, 28, mean(1003, 1556, 24), 14, 1.6); pad(1074, 1555, 38, 28, mean(1074, 1555, 24), 14, 1.6);
  pad(1778, 1000, 134, 52, mean(1778, 1000, 50), 26, 1.6); pad(1474, C, 100, 34, mean(1474, C, 40), 18, 1.2);
  const strip = mean(C, C, 70); pad(C, C, 236, 58, strip, 22, 5);
  pad(OVAL.x, OVAL.z, 104, 74, mean(OVAL.x, OVAL.z, 40), 24, 4);
  for (const p of [BASE0, [W - BASE0[0], W - BASE0[1]]]) pad(p[0], p[1], 50, 50, mean(p[0], p[1], 40), 60, 0.02);
  for (const b of m.buildings) { const w = b.rot % 2 ? b.d : b.w, d = b.rot % 2 ? b.w : b.d; let t = 0; for (const [i, j] of [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]]) t += at(b.x + i * w / 2, b.z + j * d / 2) / 5; const main = Math.abs(b.x - C) < 122 && Math.abs(b.z - C) < 34; pad(b.x, b.z, w + 4, d + 4, main ? strip : t, 9, main ? 9 : 5); }
  for (let i = 0; i < V * V; i++) if (wt[i] > 0) m.h[i] = raw[i] * (1 - top[i]) + sum[i] / wt[i] * top[i];
  // spectators' mounds round the oval: hull-down banks, cut through at the wings, the ends and on the slants. The same from the north as from the south.
  for (let z = 0; z <= N; z++) for (let x = 0; x <= N; x++) { const u = x * CELL - OVAL.x, v = Math.abs(z * CELL - OVAL.z), e = Math.hypot(u / OVAL.rx, v / OVAL.rz); if (e > 1.6 || e < 1) continue; const a = Math.atan2(v / OVAL.rz, u / OVAL.rx), gap = Math.min(Math.abs(a), Math.abs(a - Math.PI / 4), Math.abs(a - Math.PI / 2), Math.abs(a - Math.PI * 0.75), Math.abs(a - Math.PI)), i = z * V + x; if (m.buildings.some(b => Math.abs(b.x - x * CELL) < (b.rot % 2 ? b.d : b.w) / 2 + 8 && Math.abs(b.z - z * CELL) < (b.rot % 2 ? b.w : b.d) / 2 + 7)) continue; if (m.roads.some(r => r.kind === 'asphalt' && Math.abs(r.pts[0][0] - x * CELL) < 900 && along(x * CELL, z * CELL, r.pts) < r.w / 2 + 7)) continue; m.h[i] += 2.6 * smooth(1.06, 1.24, e) * smooth(1.56, 1.36, e) * smooth(0.12, 0.26, gap); }
  // still water lies flat
  const still = (cx: number, cz: number, R: number) => { const ids: number[] = []; let lo = 1e9; for (let z = Math.floor((cz - R) / CELL); z <= (cz + R) / CELL; z++) for (let x = Math.floor((cx - R) / CELL); x <= (cx + R) / CELL; x++) if (x > 0 && z > 0 && x < N && z < N && [0, 1, 2, 3].some(q => m.surf[(z - (q >> 1)) * N + x - (q & 1)] === S.WATER)) { ids.push(z * V + x); lo = Math.min(lo, m.h[z * V + x]); } for (const i of ids) { m.h[i] = lo; lock[i] = 1; } };
  for (const [x, z, r] of POOLS) still(x, z, r + 6); still(PIT[0] + 4, PIT[1], 24); still(916, 500, 28);
  const MAX = 1.9;
  for (let n = 0; n < 60; n++) { let moved = false; for (let z = 0; z <= N; z++) for (let x = 0; x <= N; x++) for (let e = 0; e < 2; e++) {
    if (e ? z === N : x === N) continue; const i = z * V + x, j = e ? i + V : i + 1, d = m.h[i] - m.h[j], over = Math.abs(d) - MAX; if (over <= 0.02 || (lock[i] && lock[j])) continue;
    moved = true; const s = Math.sign(d) * over; if (lock[i]) m.h[j] += s; else if (lock[j]) m.h[i] -= s; else { m.h[i] -= s / 2; m.h[j] += s / 2; }
  } if (!moved) break; }
}

/** Thick stands of gums a squad can hold, on the ways in to the points. Each has a twin turned about the centre, and none is near the oval: the grandstand and the gym are what there is to hold there. */
const WOODS: [number, number, number][] = [[874, 1358, 0], [1096, 1366, 0], [626, 1326, 0], [1322, 1104, 0],
  /* round 18: more bush to lie up in, 40 to 190 m from the circles */ [1056, 908, 0], [1248, 1556, 0], [864, 612, 0], [1160, 412, 0]];
/** Bush round each of those stands, and on the ways in to the oval where nothing can be garrisoned: cover to hide in and soft ground to dig. x, z, radius, trees. */
const BUSH: [number, number, number, number][] = [[984, 636, 36, 24], [1056, 908, 30, 16], [848, 1076, 34, 20], [1248, 1556, 38, 26], [864, 612, 36, 24], [1160, 412, 36, 24], [448, 1140, 30, 26], [384, 1132, 26, 18], [408, 916, 32, 28], [344, 932, 30, 22], [520, 908, 26, 18], [528, 844, 32, 26], [640, 1100, 26, 18]];
/** Creek gums, windbreaks, orchards, bush on the hills. Thick enough to hide in, never across a road. */
/** Tarrin Park: the northern landing area is the back nine of a golf course. Laid last and on dice of its own, so nothing else on the map moves. The freeway, the creek and the farm tracks run through it as they did. */
export const LINKS: { fair: [P, P, number][]; greens: P[]; sand: P[]; heads: [x: number, z: number, reach: number][]; club: P } = {
  fair: [[[1012, 92], [1168, 122], 19], [[1184, 172], [1036, 190], 18], [[1030, 322], [1176, 352], 19], [[940, 96], [850, 176], 18], [[846, 206], [946, 206], 16], [[948, 296], [846, 330], 19]],
  greens: [[1172, 124], [1040, 192], [1172, 350], [854, 174], [944, 210], [852, 328], [1034, 262]],
  sand: [[1156, 106], [1186, 140], [1052, 174], [1156, 368], [1186, 336], [872, 160], [934, 192], [868, 344], [1050, 280]],
  heads: [[1028, 114, 24], [1072, 90, 25], [1120, 130, 26], [1160, 148, 22], [1112, 166, 25], [1066, 206, 24], [1022, 232, 26], [958, 238, 24], [1022, 290, 25], [1070, 316, 26], [1124, 356, 26], [1160, 332, 23], [958, 150, 25], [906, 116, 25], [872, 194, 24], [916, 224, 23], [950, 316, 26], [896, 296, 25]],
  club: [1112, 226],
};
function links(m: MB) {
  const s0 = m.rng.s, L = LINKS, [cx, cz] = [W - BASE0[0], W - BASE0[1]], at = (x: number, z: number) => Math.floor(z / CELL) * N + Math.floor(x / CELL); m.rng.s = 20351;
  const lawn = (x: number, z: number) => { const w = (noise2(x / 15, z / 15) - 0.5) * 9; return dist(x, z, cx, cz) + w < 78 || dist(x, z, L.club[0], L.club[1] - 6) + w < 50 || L.fair.some(([a, b, r]) => segDist(x, z, a, b) + w < r); };
  for (let z = 68; z < 384; z += CELL) for (let x = 800; x < 1216; x += CELL) { const X = x + CELL / 2, Z = z + CELL / 2, i = at(X, Z); if (m.surf[i] !== S.GRASS && m.surf[i] !== S.CROP) continue; if (L.sand.some(p => ((X - p[0]) / 8) ** 2 + ((Z - p[1]) / 5.5) ** 2 < 1)) m.surf[i] = S.SAND; else if (lawn(X, Z)) m.surf[i] = S.LAWN; }
  const inside = (x: number, z: number) => x > 820 && x < 1206 && z > 70 && z < 380;
  m.fences = m.fences.filter(f => f.k !== 'wire' || !inside((f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2));                      // nobody runs stock on a fairway
  const [kx, kz] = L.club; m.b('club', kx, kz, 0, true); for (let z = kz + 10; z < kz + 22; z += CELL) for (let x = kx - 26; x < kx + 26; x += CELL) if (m.surf[at(x, z)] !== S.DIRT) m.surf[at(x, z)] = S.CONCRETE;
  m.trees = m.trees.filter(t => { if (!inside(t.x, t.z)) return true; const i = at(t.x, t.z); if (m.surf[i] === S.GRASS && !m.taken[i]) return true; m.treeD[i] = 0; return false; });
  // cypress between the fairways, a few old gums
  for (const [a, b] of [[[1030, 142], [1170, 148]], [[1070, 332], [1150, 312]], [[830, 200], [850, 120]], [[850, 268], [930, 262]], [[1080, 194], [1100, 206]]] as [P, P][]) for (let q = 0, n = Math.round(dist(a[0], a[1], b[0], b[1]) / 11); q <= n; q++) m.tree(a[0] + (b[0] - a[0]) * q / n + m.rng.range(-1.5, 1.5), a[1] + (b[1] - a[1]) * q / n + m.rng.range(-1.5, 1.5), q % 4 === 3 ? 1 : 3, 1.05);
  for (const [x, z] of L.greens) m.prop('bigeast_golfflag', x, z, 0.6); for (const [x, z, r] of [[1092, 241, 1.6], [1096, 241, 1.55], [1100, 241, 1.6], [1130, 242, 0.2], [1060, 184, 2.2], [934, 214, 4.1], [1150, 118, 1.2], [870, 322, 3.4]]) m.prop('bigeast_golfcart', x, z, r); for (const [x, z] of [[1118, 244], [1124, 244]]) m.prop('car', x, z, 0); m.rng.s = s0;
}
/** The two points moved to the middle line in round 27: the brewery in the old brickworks, the fish shop off Boundary Road. Laid last and on dice of its own, so nothing else on the map moves. */
function yards(m: MB) {
  const s0 = m.rng.s, prop = (k: Prop['k'], x: number, z: number, r = 0) => m.prop(k, x, z, r), yard = (x: number, z: number, e = 0) => (Math.abs(x - 1778) < 74 + e && Math.abs(z - 1000) < 33 + e) || (Math.abs(x - 1474) < 62 + e && Math.abs(z - C) < 26 + e); m.rng.s = 270027;
  m.trees = m.trees.filter(t => { if (!yard(t.x, t.z)) return true; m.treeD[Math.floor(t.z / CELL) * N + Math.floor(t.x / CELL)] = 0; return false; });
  m.fences = m.fences.filter(f => f.k !== 'wire' || ![0, 0.25, 0.5, 0.75, 1].some(t => yard(f.x0 + (f.x1 - f.x0) * t, f.z0 + (f.z1 - f.z0) * t, 4)));
  m.props = m.props.filter(p => !((p.k === 'bigeast_bricks' && Math.abs(p.z - C) < 17) || p.k === 'bale' && yard(p.x, p.z)));
  // brewery: walls on both sides of the yard with gaps to drive and climb through, alike from north and south; kegs, malt, a dray
  for (const t of [-1, 1]) for (const [a, b] of [[1418, 1430], [1454, 1466], [1484, 1496], [1516, 1524]]) m.fence('brick', a, C + t * 22, b, C + t * 22);
  for (const [x, z, r] of [[1424, 1046, 0], [1429, 1046, 0], [1462, 1049, 0.1], [1424, 1002, 0], [1462, 1000, 1.5], [1490, 1046, 0], [1496, 1003, 0.1], [1520, 1040, 1.6]] as const) prop('bigeast_kegs', x, z, r); for (const [x, z] of [[1434, 1047], [1458, 1001], [1520, 1010]]) prop('pallet', x, z, x);
  // fish shop: its sign on the corner, pumps, parked cars, lamps
  prop('bigeast_fishpole', 1790, 978, 0.15); for (const x of [1742, 1750]) prop('pump', x, 1022, 0); for (const [x, z] of [[1710, 974], [1846, 974], [1710, 1026], [1846, 1026], [1778, 1030]]) prop('light', x, z, Math.PI / 2);
  for (const [x, z, r] of [[1834, 980, 0], [1840, 980, 0.05], [1728, 980, 0], [1722, 980, 3.1], [1722, 1020, 0.1], [1832, 1020, 3], [1838, 1020, 0]] as const) prop(m.rng.pick(['car', 'car', 'ute'] as Prop['k'][]), x, z, r); for (const x of [1796, 1828]) prop('bin', x, 977, 0); m.rng.s = s0;
}
function plant(m: MB, fields: Field[], corner: (x: number, z: number, w: number, d: number, a: number, u: number, v: number) => P) {
  const { rng } = m, clearing = (x: number, z: number) => dist(x, z, BASE0[0], BASE0[1]) < 74 || dist(x, z, W - BASE0[0], W - BASE0[1]) < 74;
  const near = new Uint8Array(N * N); for (const r of m.roads) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], R = r.w / 2 + 3; for (let z = Math.max(0, Math.floor((Math.min(a[1], b[1]) - R) / CELL)); z <= Math.min(N - 1, (Math.max(a[1], b[1]) + R) / CELL); z++) for (let x = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R) / CELL)); x <= Math.min(N - 1, (Math.max(a[0], b[0]) + R) / CELL); x++) if (segDist((x + 0.5) * CELL, (z + 0.5) * CELL, a, b) < R) near[z * N + x] = 1; }
  const tree = (x: number, z: number, k: number, s = 1) => { if (x < 4 || z < 4 || x > W - 4 || z > W - 4 || clearing(x, z) || near[Math.floor(z / CELL) * N + Math.floor(x / CELL)]) return; m.tree(x, z, k, s); };
  const grove = (x: number, z: number, r: number, n: number, k = -1, s = 1) => { for (let i = 0; i < n; i++) { const a = rng.range(0, TAU), d = r * Math.sqrt(rng.next()); tree(x + Math.cos(a) * d, z + Math.sin(a) * d, k < 0 ? rng.int(3) : k, s); } };
  const line = (a: P, b: P, step: number, k: number, s = 1) => { const n = Math.floor(dist(a[0], a[1], b[0], b[1]) / step); for (let i = 0; i <= n; i++) tree(a[0] + (b[0] - a[0]) * i / n + rng.range(-1, 1), a[1] + (b[1] - a[1]) * i / n + rng.range(-1, 1), k < 0 ? rng.int(3) : k, s); };
  // river gums along the creek; wattle and scrub down the easement, kept low under the pipeline
  for (let i = 0; i < 1000; i++) { const z = rng.range(4, W - 4), s = rng.pick([-1, 1]); if (noise2(z / 60, s * 5) < 0.3) continue; tree(creekX(z) + s * (8 + rng.next() ** 2 * 34), z, rng.int(3), 1.15); }
  for (let i = 0; i < 620; i++) { const z = rng.range(4, W - 4), s = rng.pick([-1, 1]); if (noise2(z / 60, s * 5 + 40) < 0.35) continue; tree(gullyX(z) + s * (12 + rng.next() * 32), z, rng.chance(0.55) ? 4 : rng.int(3), 0.95); }
  // paddocks: wire on every side, a windbreak on one or two
  fields.forEach(([s, x, z, w, d, a], i) => { const p = [corner(x, z, w + 5, d + 5, a, -1, -1), corner(x, z, w + 5, d + 5, a, 1, -1), corner(x, z, w + 5, d + 5, a, 1, 1), corner(x, z, w + 5, d + 5, a, -1, 1)], hedge = (i * 7) % 5; m.fence('wire', p[0][0], p[0][1], p[1][0], p[1][1]); m.fence('wire', p[1][0], p[1][1], p[2][0], p[2][1]); if (hedge < 3) line(p[0], p[1], hedge === 0 ? 7 : 10, hedge === 0 ? 3 : -1, 1.05); if (hedge > 0 && hedge < 4) line(p[1], p[2], hedge === 1 ? 7 : 12, hedge === 1 ? 3 : -1, 1.05); if (s === S.CROP && i % 2) for (let q = 0; q < 6; q++) { const c = corner(x, z, w, d, a, rng.range(-0.85, 0.85), rng.range(-0.85, 0.85)); m.prop('bale', c[0], c[1], rng.range(0, 3)); } });
  // vines on the eastern slope, an orchard below them, a nursery's Christmas trees in the south-west
  const rows = (x: number, z: number, w: number, d: number, a: number, r: number, st: number, k: number, s: number) => { for (let v = -d / 2; v <= d / 2; v += r) for (let u = -w / 2; u <= w / 2; u += st) tree(x + Math.cos(a) * u - Math.sin(a) * v, z + Math.sin(a) * u + Math.cos(a) * v, k, s); };
  rows(1890, 960, 110, 66, 0.12, 11, 5.5, 4, 0.8); rows(1860, 1260, 130, 80, -0.1, 11, 9, 2, 0.6); rows(1900, 520, 100, 90, 0.3, 11, 5.5, 4, 0.8); rows(120, 1050, 110, 60, 0.05, 11, 9, 2, 0.6); rows(230, 1790, 110, 90, -0.2, 11, 8, 3, 0.6); rows(1520, 340, 80, 80, 0.2, 11, 9, 2, 0.6);
  // bush: the hills in the east, reserves on the ridges, corners nobody cleared
  const bush = (x0: number, z0: number, x1: number, z1: number, step: number, f: (x: number, z: number) => number) => { for (let z = z0; z < z1; z += step) for (let x = x0; x < x1; x += step) { const X = x + rng.range(0, step), Z = z + rng.range(0, step), p = rng.next(); if (p < f(X, Z) && m.surf[Math.min(N - 1, Math.floor(Z / CELL)) * N + Math.min(N - 1, Math.floor(X / CELL))] === S.GRASS) tree(X, Z, p < 0.1 ? 4 : rng.int(3), 1.12); } };
  bush(1780, 0, W, W, 11.6, (x, z) => smooth(1820, 1990, x + (noise2(x / 60, z / 60) - 0.5) * 190));
  bush(0, 0, W, W, 13, (x, z) => { const e = Math.min(x, z, W - x, W - z); return smooth(0.6, 0.72, noise2(x / 105 + 31, z / 105 + 7)) * 0.62 * smooth(1300, 1500, Math.abs(x - C) + Math.abs(z - C) * 0.9 + 500 * smooth(330, 480, Math.abs(x - C))) + smooth(60, 0, e) * 0.35; });
  // copses on the ridges beside each point: twins, so nobody gets the better wood
  for (const [x, z, r, n] of [[430, 1180, 26, 20], [520, 1172, 22, 15], [650, 1160, 20, 12], [640, 890, 20, 12], [500, 880, 26, 18], [390, 990, 22, 16], [590, 1330, 24, 16], [470, 1350, 28, 20], [860, 1344, 24, 16], [930, 1330, 20, 12], [1100, 1330, 24, 16], [1180, 1360, 24, 16], [1290, 1120, 18, 10], [1300, 1240, 24, 16], [1530, 1220, 26, 18], [1600, 1180, 22, 14], [1650, 1140, 22, 14], [1540, 1460, 28, 20], [1610, 1430, 22, 14], [1270, 1560, 26, 18], [740, 1580, 26, 18], [830, 1700, 28, 20], [1200, 1700, 26, 18], [520, 1560, 28, 20], [960, 1690, 18, 9], [1130, 1650, 18, 9], [330, 1330, 26, 18], [320, 1060, 18, 9]] as const) { grove(x, z, r, n); grove(W - x, W - z, r, n); }
  // golf: pines between the fairways; pavilion side of the oval; the lake; street parks
  for (const [a, b] of [[[560, 684], [690, 688]], [[566, 622], [690, 632]], [[548, 584], [700, 578]], [[742, 590], [752, 700]]] as [P, P][]) line(a, b, 9, 3, 1); grove(610, 652, 70, 16, 1);
  for (let i = 0; i < 28; i++) { const a = (i + 0.5) / 28 * TAU; if (Math.abs(Math.cos(a)) < 0.8) tree(OVAL.x + Math.cos(a) * (OVAL.rx + 7), OVAL.z + Math.sin(a) * (OVAL.rz + 7), i % 3, 1.05); }
  grove(918, 502, 44, 26); grove(1100, 916, 34, 14); grove(936, 1140, 26, 10); grove(1588, 1034, 96, 40, 4); grove(1562, 900, 40, 22); grove(462, 1150, 34, 16);
  // back yards and nature strips
  for (const [x0, z0, x1, z1, n] of [[850, 780, 1190, 1268, 290], [840, 420, 1200, 640, 110], [850, 1430, 1210, 1620, 110], [1390, 540, 1560, 740, 40], [580, 1330, 780, 1470, 40], [580, 850, 720, 980, 30], [590, 1180, 790, 1230, 30]]) for (let i = 0; i < n; i++) { const x = rng.range(x0, x1), z = rng.range(z0, z1); if (!inTown(x, z)) tree(x, z, rng.int(3), 0.85); }
  rng.s = 4049488367;
  const old = (b: { x: number; z: number }) => WOODS.slice(0, 4).some(([x, z]) => dist(x, z, b.x, b.z) < 9 || dist(W - x, W - z, b.x, b.z) < 9);
  // the stands: a ring of big gums, a few inside, wattle between them. The same trees for both sides
  for (const b of m.buildings) if (b.kind === 'copse' && b.z > C && old(b)) for (let i = 0; i < 13; i++) { const wat = i % 4 === 3, a = i * 2.4, q = i < 4 ? 0.34 : 0.86, w = b.rot % 2 ? b.d : b.w, d = b.rot % 2 ? b.w : b.d, x = Math.cos(a) * w * 0.5 * q, z = Math.sin(a) * d * 0.5 * q, s = wat ? 0.8 : rng.range(0.85, 1.15), r = rng.range(0, 6.28); for (const k of [1, -1]) m.trees.push({ x: k > 0 ? b.x + x : W - b.x - x, z: k > 0 ? b.z + z : W - b.z - z, k: wat ? 4 : i % 3, s, r }); }
  for (let i = 0; i < 220; i++) tree(rng.range(10, W - 10), rng.range(10, W - 10), rng.int(3), 1.1);                         // lone paddock gums
  // round 18's bush, on dice of its own
  const keep = rng.s; rng.s = 181818;
  for (const b of m.buildings) if (b.kind === 'copse' && b.z > C && !old(b)) for (let i = 0; i < 13; i++) { const wat = i % 4 === 3, a = i * 2.4, q = i < 4 ? 0.34 : 0.86, w = b.rot % 2 ? b.d : b.w, d = b.rot % 2 ? b.w : b.d, x = Math.cos(a) * w * 0.5 * q, z = Math.sin(a) * d * 0.5 * q, s = wat ? 0.8 : rng.range(0.85, 1.15), r = rng.range(0, 6.28); for (const k of [1, -1]) m.trees.push({ x: k > 0 ? b.x + x : W - b.x - x, z: k > 0 ? b.z + z : W - b.z - z, k: wat ? 4 : i % 3, s, r }); }
  for (const [x, z, r, n] of BUSH) { const g = Math.round(n * 0.56), w = g >> 1; for (const [a, b] of [[x, z], [W - x, W - z]]) { grove(a, b, r, g); grove(a, b, r, w, 4, 0.8); } }
  rng.s = keep;
}

/** What people left: poles and lamps down the main roads, rolling stock, yards, cars, signs. */
function dress(m: MB, spine: P[], boundary: P[]) {
  const { rng } = m, prop = (k: Prop['k'], x: number, z: number, r = 0) => m.prop(k, x, z, r);
  const beside = (p: P[], from: number, to: number, step: number, o: number, k: 'pole' | 'light') => { let s = 0, next = from; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], L = dist(a[0], a[1], b[0], b[1]); while (next <= s + L && next <= to) { const t = (next - s) / L, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, x = a[0] + (b[0] - a[0]) * t - uz * o, z = a[1] + (b[1] - a[1]) * t + ux * o; if (m.surf[Math.floor(z / CELL) * N + Math.floor(x / CELL)] !== S.ASPHALT) prop(k, x, z, Math.atan2(ux, uz)); next += step; } s += L; } };
  beside(spine, 30, 720, 42, 9.5, 'pole'); beside(spine, 1330, 2020, 42, -9.5, 'pole'); beside(boundary, 10, 830, 44, 9, 'pole'); beside(boundary, 1230, 2040, 44, -9, 'pole'); beside(spine, 760, 960, 40, 9, 'light'); beside(spine, 1090, 1290, 40, 9, 'light');
  // street lights: eight round the roundabout, pairs down Main Street, the side arms and the lanes. Each hangs over the road.
  for (let i = 0; i < 4; i++) for (const o of [30, 60]) { const a = (i * 90 + o) / 180 * Math.PI; prop('light', C + Math.cos(a) * 28.4, C + Math.sin(a) * 28.4, Math.PI - a); }
  for (const s of [-1, 1]) { for (const u of [41, 70, 88, 108, 126]) for (const t of [-1, 1]) prop('light', C + s * u, C + t * 8.3, t * Math.PI / 2); for (const v of [44, 62]) for (const t of [-1, 1]) prop('light', C + t * 8.6, C + s * v, t > 0 ? Math.PI : 0); for (const t of [-1, 1]) prop('light', C + s * (SIDE - 4.4), C + t * 32, s > 0 ? 0 : Math.PI); }
  for (let i = 0; i < 4; i++) prop('bigeast_chevrons', C + Math.sin(i * Math.PI / 2) * 11.6, C + Math.cos(i * Math.PI / 2) * 11.6, i * Math.PI / 2); for (let i = 0; i < 4; i++) prop('bigeast_flowerbed', C + Math.sin((i + 0.5) * Math.PI / 2) * 9.6, C + Math.cos((i + 0.5) * Math.PI / 2) * 9.6, (i + 0.5) * Math.PI / 2);
  rng.s = 697571720;
  for (const p of [WEST_RD, EAST_RD, turn(WEST_RD), turn(EAST_RD)]) beside(curve(p), 60, 640, 44, 7.5, 'pole');
  // road bridges over the cuttings: guard rails either side, a gantry on the freeway
  for (const q of CROSS) for (const s of [-1, 1]) for (const n of [0, 1]) { const x = q + s * 11, z = cutZ(q), f = (X: number, Z: number): P => n ? [W - X, W - Z] : [X, Z], a = f(x, z - 24), b = f(x, z + 24); m.fence('picket', a[0], a[1], b[0], b[1]); }
  for (const x of [470, 1150, 1610]) prop('bigeast_gantry', x, W - cutZ(W - x), Math.PI / 2);
  for (let i = 0; i < 9; i++) prop('wagon', 1090 + i * 15, cutZ(1090 + i * 15) - 9, Math.PI / 2 - 0.08); for (let i = 0; i < 5; i++) prop('wagon', 700 + i * 15, cutZ(700 + i * 15) - 9, Math.PI / 2 - 0.05);
  // traffic that stopped where it was: fair cover on the fast roads, both halves alike
  for (const [x, z, r] of [[1046, 1340, 0.2], [1002, 1376, 2.8], [1004, 1140, 0.1], [1018, 1230, 3.1], [1066, 1600, 0.3], [1080, 1690, 0.1], [704, 1412, 1.9], [634, 1310, 0.5], [588, 1160, 0.2], [860, 1484, 1.7], [1220, 1512, 1.4], [1440, 1360, 0.2], [1456, 1216, 0.2], [740, 1040, 1.6], [860, 1026, 1.5], [960, 1196, 1.6], [1210, 1186, 1.5], [350, 1108, 1.5], [200, 1110, 1.7]] as const) for (const t of [0, 1]) prop(rng.pick(['car', 'car', 'ute', 'car', 'caravan', 'truck']), t ? W - x : x, t ? W - z : z, r + t * Math.PI + rng.range(-0.3, 0.3));
  for (let i = 0; i < 14; i++) { const x = 380 + i * 98 + rng.range(-30, 30), n = i % 2; prop(rng.pick(['car', 'car', 'ute', 'truck']), x, (n ? W - cutZ(W - x) : cutZ(x)) + (n ? rng.pick([-11, 8]) : 6), Math.PI / 2 + rng.range(-0.3, 0.3)); }
  // main street parking and car parks
  for (const u of [74, 82, 95, 103]) for (const t of [-1, 1]) prop(rng.pick(['car', 'car', 'ute']), C + t * u, C + 7 * (u % 2 ? -t : t), Math.PI / 2 + rng.range(-0.05, 0.05)); for (const u of [-92, -66, 66, 92]) prop('bin', C + u, C + (u < 0 ? -8.4 : 8.4), 0);
  for (const s of [-1, 1]) for (const [u, v] of [[66, 33], [70, 33], [86, 41], [-68, 34], [-84, 40]]) prop(rng.pick(['car', 'car', 'ute']), C + s * u, C + s * v, rng.range(-0.08, 0.08)); rng.s = 2938844412;
  for (const [x, z, w, d, n] of [[962, 802, 46, 10, 5], [1084, 802, 46, 10, 5], [1014, 1262, 30, 4, 3], [614, 1010, 20, 4, 3]]) for (let i = 0; i < n; i++) prop(rng.pick(['car', 'car', 'ute', 'car', 'truck']), x + rng.range(-w / 2, w / 2), z + rng.pick([-1, 1]) * d / 2, rng.range(-0.08, 0.08));
  rng.s = 3363703891;
  for (const x of [956, 966, 1076, 1086]) prop('pump', x, 790, 0);
  // oval, golf flags stay out; the scoreboard, goals and a playground's worth of clutter
  for (const n of [-1, 1]) prop('bigeast_footyposts', OVAL.x + n * 53, OVAL.z, -n * Math.PI / 2); for (const a of [-1, 1]) for (const b of [-1, 1]) prop('bigeast_floodlight', OVAL.x + a * 37, OVAL.z + b * 46, Math.atan2(-a * 37, -b * 46)); for (const x of [-18, 18]) prop('bigeast_coaches', OVAL.x + x, OVAL.z + 47.5, Math.PI); prop('bigeast_scoreboard', 478, 972, 0); for (const [x, z, r] of [[455, 964, 0], [512, 1077, Math.PI]]) prop('bigeast_kiosk', x, z, r); for (const [x, z, r] of [[386, 1004, 1.6], [386, 1009, 1.5], [387, 1021, 1.6], [386, 1032, 1.55], [390, 1052, 0.1]]) prop(rng.pick(['car', 'car', 'ute']), x, z, r); for (const z of [998, 1042]) prop('light', 393, z, 0); for (const z of [994, 1046]) prop('bin', 546, z, 0); prop('bigeast_memorial', 1100, 916, 0); prop('bigeast_mast', 486, 1158, 0.4); prop('bigeast_chimney', 1530, 1050, 0); prop('bigeast_chimney', 1528, 1000, 0);
  // brickworks: pallets by the row; light industry: containers; goods yard and dairy
  for (let i = 0; i < 18; i++) prop('bigeast_bricks', 1420 + (i % 6) * 5.5 + (i > 8 ? 62 : 0), (i % 3) * 3 + 1006 + (i % 2) * 36, 0); for (let i = 0; i < 12; i++) prop('container', 1412 + (i % 4) * 7.5, 1141 + (i >> 2) * 3.2, Math.PI / 2); for (let i = 0; i < 4; i++) prop('container', 1056 + (i % 2) * 3, 1561 + (i >> 1) * 7, 0);
  // the old dairy: crates, pallets, a truck at the dock; Larkrise shops: a sign, parked cars, lamps
  for (const [x, z, r] of [[984, 1549, 0], [988, 1549, 0], [1025, 1548, 0.1], [1024, 1572, 1.6], [1092, 1541, 0], [1092, 1566, 0.1], [1088, 1531, 1.5], [1100, 1531, 1.5]] as const) prop('crate', x, z, r); for (const [x, z] of [[984, 1573], [1025, 1577], [1058, 1546], [1094, 1536]]) prop('pallet', x, z, x);
  prop('sign', 1028, 506, 0.15); for (const [x, z] of [[962, 512], [970, 512]]) prop('pump', x, z, 0); for (const [x, z] of [[950, 536], [1026, 540], [1104, 537], [950, 498], [1088, 498]]) prop('light', x, z, Math.PI / 2);
  for (const [x, z, r] of [[1086, 512, 0], [1092, 512, 0.05], [1104, 512, 0], [1098, 524, 3.1], [946, 520, 1.5], [1036, 498, 0.1], [1078, 494, 0]] as const) prop(rng.pick(['car', 'car', 'ute']), x, z, r); for (const x of [1034, 1078]) prop('bin', x, 506, 0);
  for (const [x, z, r] of [[1494, 1042, 0.4], [1424, 1010, 1.2], [1368, 1144, 0.1], [1410, 1118, 1.6], [1002, 1550, 1.5], [1086, 1562, 1.6], [1118, 502, 0.1], [1550, 1010, 0.8], [1600, 1072, 2]] as const) prop('truck', x, z, r); for (let i = 0; i < 10; i++) prop('pallet', 1350 + rng.range(0, 90), 1108 + rng.range(0, 70), rng.range(0, 3));
  // market garden tunnels, Larkrise lots still waiting for a slab
  for (let i = 0; i < 6; i++) prop('bigeast_tunnel', 1300 + i * 24, 1300 - i * 5, 0.2 * -1); for (let i = 0; i < 4; i++) prop('bigeast_tunnel', 1306 + i * 24, 1392 - i * 5, -0.2);
  for (const [x, z] of [[1430, 632], [1452, 656], [1476, 630], [1236, 372], [820, 398]]) { prop('pallet', x, z, x); prop('crate', x + 4, z + 3, z); } prop('sign', 1348, 640, 0.6); prop('sign', 984, 436, 0.2); prop('sign', 588, 1078, 0.4); prop('sign', 1462, 1076, 0); prop('sign', 1032, 1240, 0);
  for (const b of m.buildings) if ((b.kind === 'house' || b.kind === 'house2') && b.seed % 5 === 0) prop(b.seed % 2 ? 'clothesline' : 'letterbox', b.x + (b.rot % 2 ? (b.rot === 1 ? -1 : 1) * (b.seed % 2 ? 9 : -9) : 5), b.z + (b.rot % 2 ? 5 : (b.rot === 0 ? -1 : 1) * (b.seed % 2 ? 9 : -9)), b.rot * Math.PI / 2);
  for (const b of m.buildings) if (b.kind === 'barn' && !(b.z > 1515 && b.z < 1600 && Math.abs(b.x - HOME0[0]) < 90)) { prop('bale', b.x + 14, b.z + 9, b.seed % 3); prop('ute', b.x - 14, b.z + 8, b.seed % 6); m.fence('wire', b.x - 20, b.z + 14, b.x + 20, b.z + 14); m.fence('wire', b.x + 20, b.z + 14, b.x + 20, b.z - 6); }
}
