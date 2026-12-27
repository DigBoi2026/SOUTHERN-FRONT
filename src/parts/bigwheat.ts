// The Wheatbelt: two kilometres of dry cropping country round a silo town. It looks flat from the air and is not.
// The ground is old wind-blown country: long low rises running a little north of west, 160 m from crest to crest and 4 to 8 m high, with the points lying in the troughs.
// Relief, roads and yards turn onto themselves through 180 degrees so both sides get the same ground. What stands on it does not.
import { CELL, N, SIZE, clamp, dist, noise2, smooth } from '../sim/core';
import { MB, S, segDist, symNoise, type BuildingKind, type MapData, type Road } from '../sim/maps';

type P = [number, number];
/** x, z, size (1 is 38 m across the banks), still holding water */ type Dam = [number, number, number, boolean];
const C = 1024, L = C * 2, WAVE = 170, TILT = WAVE / 464;
const turn = (p: P[]): P[] => p.map(([x, z]) => [L - x, L - z]);
const SHEDS: P = [560, 1030], TOWN: P = [C, C], SILOS: P = [1488, 1018], FARM: P = [1038, 1573], YARDS: P = [1010, 475];
const LAKE: P = [1722, 726];                       // the salt pan; its twin in the south-west is a dry lake bed that gets cropped
const KNOLL: P = [1176, 868];                      // Tank Hill; its twin is Cemetery Hill
const OVAL: P = [1192, 1124];                      // the sports ground; its twin is the showground trotting track

/** Rounds the corners of a line: Catmull-Rom, one point every `step` metres or so. */
function curve(p: P[], step = 26): P[] {
  const o: P[] = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(1, Math.round(dist(b[0], b[1], c[0], c[1]) / step)); for (let k = 0; k < n; k++) { const t = k / n, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); o.push([f(0), f(1)]); } } o.push(p[p.length - 1]); return o;
}

// ---------------------------------------------------------------- lines on the ground
const HIGHWAY = curve([[1120, 0], [1108, 120], [1062, 280], [1016, 440], [1012, 560], [1024, 760], [C, C], [1024, 1288], [1036, 1488], [1032, 1608], [986, 1768], [940, 1928], [928, L]]);
const CROSS = curve([[0, 1006], [240, 1022], SHEDS, [800, 1014], [C, C], [1248, 1034], SILOS, [1808, 1026], [L, 1042]]);
const WOOLSHED = curve([[1030, 1440], [972, 1410], [900, 1356], [768, 1232], [640, 1100], SHEDS]), SILORD = curve([[1026, 1366], [1160, 1362], [1218, 1334], [1330, 1194], [1430, 1072], SILOS]);
const LANES: [P[], P[]][] = [   // gravel, north half written out, south half is its turn with the kinks moved
  [curve([[0, 566], [190, 590], [400, 604], [640, 618], [840, 668], [1016, 664], [1260, 640], [1480, 596], [1700, 560], [1866, 590], [L, 600]]), curve([[0, 1452], [182, 1456], [350, 1490], [570, 1448], [790, 1412], [1028, 1384], [1210, 1390], [1410, 1426], [1650, 1446], [1862, 1458], [L, 1478]])],
  [curve([[470, 0], [486, 170], [452, 330], [462, 600], [530, 800], [548, 940], SHEDS]), curve([[1580, L], [1560, 1880], [1600, 1700], [1590, 1450], [1516, 1244], [1504, 1110], SILOS])],
  [curve([[1580, 0], [1556, 190], [1590, 400], [1580, 600], [1536, 780], [1508, 920], SILOS]), curve([[478, L], [490, 1850], [450, 1660], [468, 1452], [524, 1260], [540, 1120], SHEDS])],
  [curve([[180, 0], [196, 300], [190, 590], [214, 820], [200, 1018]]), curve([[1870, L], [1850, 1740], [1862, 1458], [1836, 1230], [1850, 1028]])],
  [curve([[1880, 0], [1846, 280], [1866, 590], [1872, 820], [1850, 1028]]), curve([[172, L], [204, 1780], [182, 1456], [178, 1230], [200, 1018]])],
];
const RAIL = curve([[1326, 0], [1350, 300], [1392, 620], [1412, 850], [1414, 1024], [1410, 1200], [1378, 1450], [1340, 1750], [1322, L]]);
const CREEK = curve([[566, 0], [606, 170], [566, 330], [640, 480], [716, 610], [694, 750], [764, 870], [796, 1000], [768, 1110], [814, 1230], [742, 1352], [700, 1500], [752, 1640], [656, 1790], [690, 1920], [640, L]], 18);
/** Old supply channel, dry since the pipeline went in: a ditch between two banks. */
const CHANNEL = curve([[852, 790], [940, 812], [1060, 786], [1150, 742], [1290, 740]], 18), CHANNEL2 = turn(CHANNEL);

// ---------------------------------------------------------------- the ground
const crease = (x: number, z: number) => z - C - TILT * (x - C);
/** How big the rises are here: always good near the points, coming and going elsewhere, so there are gaps to drive through. */
function swell(x: number, z: number) {
  const by = Math.max(...[SHEDS, TOWN, SILOS].map(p => smooth(330, 150, dist(x, z, p[0], p[1])))), a = clamp(4.4 + symNoise(x, z, 230) * 24, 1, 8);
  return a + (4.2 - a) * by;
}
function lunette(x: number, z: number, cx: number, cz: number, s: number) { const u = (x - cx) * s, v = (z - cz) * s, a = Math.atan2(v, u), r = Math.hypot(u / 1.25, v); return 7.5 * smooth(44, 0, Math.abs(r - 112)) * smooth(1.75, 0.8, Math.abs(a - 0.25)); }
const pan = (x: number, z: number, c: P) => Math.hypot((x - c[0]) / 1.25, z - c[1]) + (noise2(x / 24, z / 24) - 0.5) * 16;
function ground(x: number, z: number): number {
  const w = crease(x, z) + symNoise(x, z, 190) * 120 * smooth(40, 210, Math.min(...[SHEDS, TOWN, SILOS].map(p => dist(x, z, p[0], p[1]))));
  // Whalebacks: a narrow floor, a short climb, then a long top that keeps rising slowly to its crest. That long top is where a tank shows only its turret.
  const u = Math.abs(w / WAVE + 0.5 - Math.floor(w / WAVE + 0.5) - 0.5) * 2, rise = Math.pow(Math.max(0, (u - 0.13) / 0.87), 0.45) + Math.cos((w / WAVE) * Math.PI * 8) * 0.05, A: P = [L - LAKE[0], L - LAKE[1]];
  // Contour banks: the low earth walls that stop a paddock washing away. Just high enough to hide a hull.
  const keep = smooth(300, 210, Math.min(...[SHEDS, TOWN, SILOS, FARM, YARDS].map(p => dist(x, z, p[0], p[1])))), bank = 2.05 * smooth(7, 1.5, Math.min(Math.abs(u - 0.36), Math.abs(u - 0.62), Math.abs(u - 0.88)) * WAVE / 2) * Math.max(keep, smooth(0.62, 0.7, noise2(x / 150 + 40, z / 150)));
  const lake = Math.max(smooth(150, 84, pan(x, z, LAKE)), smooth(150, 84, pan(x, z, A)));
  let y = 22 + symNoise(x, z, 460) * 28 + (rise * swell(x, z) + bank + symNoise(x, z, 70) * 0.7) * (1 - lake) - lake * 2.5;
  y += 6 * Math.max(smooth(120, 14, dist(x, z, KNOLL[0], KNOLL[1])), smooth(120, 14, dist(x, z, L - KNOLL[0], L - KNOLL[1])));
  return y + lunette(x, z, LAKE[0], LAKE[1], 1) + lunette(x, z, A[0], A[1], -1) + (noise2(x / 17, z / 17) - 0.5) * 0.7;
}

export function make(): MapData {
  const m = new MB(8821, 512), rng = m.rng;
  m.fill(S.GRASS);
  // ---- roads and rail
  band(CREEK, 9, false, (i, d) => { const q = noise2(i % N / 3.5, i / N / 3.5); if (d < 5 + q * 4) m.surf[i] = q > 0.62 ? S.SAND : S.DIRT; });
  for (const [a, b] of LANES) { m.road(a, 7, 'dirt'); m.road(b, 7, 'dirt'); }
  const streets: [P[], number, Road['kind']][] = [[[[880, 914], [1132, 930], [1204, 926]], 8, 'asphalt'], [[[912, 1116], [1096, 1126]], 8, 'asphalt'], [[[926, 870], [918, 1020], [912, 1160]], 8, 'asphalt'], [[[1132, 930], [1136, 1032], [1140, 1062]], 8, 'asphalt'], [[[970, 918], [972, 856], [1018, 846]], 6, 'dirt'], [[[1078, 1130], [1076, 1192], [1024, 1204]], 6, 'dirt']];
  for (const [p, w, k] of streets) m.road(p, w, k);
  m.road(WOOLSHED, 8); m.road(turn(WOOLSHED), 8); m.road(SILORD, 8); m.road(turn(SILORD), 8); m.road(CROSS, 10); m.road(HIGHWAY, 11);
  m.road(RAIL, 6, 'rail'); m.road(curve([[1411, 838], [1424, 880], [1426, 1024], [1423, 1160], [1408, 1210]]), 5, 'rail');

  // ---- the middle of town: two banks of shops on Silo Road, the pub on its corner, the hall, the church up the hill
  for (const [k, x, z, r] of [
    ['pub', 1000, 1000, 0], ['shop', 978, 1001, 0], ['shop', 966, 1001, 0], ['shop', 954, 1001, 0], ['shop', 942, 1001, 0], ['hall', 1052, 996, 0], ['shop', 1080, 1003, 0], ['shop', 1092, 1003, 0], ['servo', 1112, 1002, 0],
    ['shop', 998, 1047, 2], ['shop', 986, 1047, 2], ['shop', 974, 1047, 2], ['house', 950, 1048, 2], ['shop', 1052, 1049, 2], ['shop', 1064, 1049, 2], ['flats', 1084, 1050, 2], ['shop', 1104, 1050, 2],
    ['school', 1062, 958, 0], ['house2', 1006, 972, 1], ['house', 1006, 950, 1], ['church', 1000, 1090, 1], ['house', 1046, 1082, 3], ['station', 1396, 1068, 1], ['substation', 1160, 962, 1],
  ] as [BuildingKind, number, number, number][]) m.b(k, x, z, r, true);   // the shop rows share walls, so they are placed by hand and forced
  const H: BuildingKind[] = ['house', 'house', 'house', 'house2'];
  m.street(936, 917.5, 1122, 929.5, 29, H); m.street(924, 1116.6, 1088, 1125.5, 29, H); m.street(921, 940, 919, 1008, 28, H); m.street(918, 1036, 914, 1104, 29, H); m.street(1132, 942, 1135, 1012, 29, H);
  m.street(1024, 854, 1024, 912, 29, H, 17); m.street(1025, 1140, 1026, 1198, 29, H, 17); m.street(1160, 1031, 1300, 1036, 36, ['house', 'shed', 'house']); m.street(972, 862, 972, 912, 27, H); m.street(1077, 1140, 1077, 1188, 27, H); m.street(1146, 929, 1200, 926, 28, H);
  m.b('tank', KNOLL[0], KNOLL[1]); m.b('tank', KNOLL[0] + 13, KNOLL[1] + 3); m.b('shed', 1236, 1002, 0); m.b('barn', 870, 962, 1); m.b('pavilion', OVAL[0] + 52, OVAL[1], 3); m.b('pavilion', 846, 976, 0); m.b('shed', 822, 904, 1);

  // ---- the three points out of town, and the two at home
  for (const [k, x, z, r] of [
    ['barn', 556, 1000, 0], ['barn', 512, 1030, 1], ['shed', 640, 1004, 0], ['shed', 552, 1062, 2], ['barn', 640, 1052, 1], ['house2', 508, 984, 0], ['tank', 498, 1006, 0], ['house2', 484, 1046, 1], ['barn', 526, 1078, 2],            // woolshed, shearers' quarters
    ['silo', 1490, 990, 0], ['silo', 1438, 926, 1], ['silo', 1438, 896, 1], ['silo', 1440, 1108, 1], ['shed', 1492, 966, 0], ['shed', 1492, 1050, 2], ['shed', 1540, 1000, 0], ['house', 1546, 1050, 2], ['tank', 1520, 984, 0], // the siding
    ['house2', 1008, 1560, 1], ['shed', 1074, 1558, 3], ['barn', 1072, 1590, 1], ['barn', 1004, 1592, 1], ['house', 1006, 1536, 1], ['tank', 1090, 1574, 0], ['shed', 1080, 1622, 0], ['silo', 1106, 1546, 1],                          // home farm
    ['barn', 1042, 490, 3], ['shed', 1044, 462, 1], ['shed', 976, 458, 1], ['barn', 976, 490, 1], ['house', 1042, 514, 3], ['shed', 958, 426, 0], ['tank', 958, 474, 0], ['house', 1046, 434, 3],                                       // saleyards
  ] as [BuildingKind, number, number, number][]) m.b(k, x, z, r);

  // ---- properties. Same places for both sides, a different farm on each
  const HEAD: { at: P; dam: P; q: number }[] = [
    { at: [706, 430], dam: [776, 470], q: 1 }, { at: [880, 822], dam: [660, 830], q: 0 }, { at: [410, 772], dam: [350, 810], q: 1 }, { at: [1236, 516], dam: [1290, 566], q: 3 }, { at: [1282, 838], dam: [1340, 900], q: 2 }, { at: [1614, 846], dam: [1570, 906], q: 3 },
    { at: [1650, 450], dam: [1496, 494], q: 2 }, { at: [330, 420], dam: [276, 480], q: 1 }, { at: [1790, 330], dam: [1740, 260], q: 3 }, { at: [120, 840], dam: [90, 760], q: 0 }, { at: [760, 200], dam: [830, 246], q: 2 }, { at: [1470, 210], dam: [1430, 300], q: 0 }, { at: [300, 176], dam: [366, 230], q: 2 }, { at: [610, 700], dam: [560, 730], q: 0 }, { at: [1168, 640], dam: [1130, 700], q: 0 },
  ];
  const PLAN: [BuildingKind, number, number, number][][] = [   // x along the yard, z away from the house
    [['house', 0, 0, 0], ['shed', 34, -20, 1], ['barn', 6, -38, 2], ['tank', -16, -14, 0]],
    [['house2', 0, 0, 0], ['barn', -30, -24, 1], ['shed', 4, -44, 0], ['tank', 18, -8, 0], ['silo', 34, -34, 1]],
    [['house', 0, 0, 0], ['house', -26, 4, 0], ['shed', 24, -30, 0], ['barn', -14, -42, 0]],
    [['house', 0, 0, 1], ['shed', -34, -10, 1], ['shed', 6, -36, 0], ['tank', 22, -14, 0]],
    [['barn', 0, 0, 0], ['house', 32, 6, 3], ['shed', -8, -34, 0], ['silo', 28, -32, 0]],
  ];
  const farms: { x: number; z: number }[] = [], dams: Dam[] = [], drives: P[][] = [], sealed = [HIGHWAY, CROSS, WOOLSHED, turn(WOOLSHED), SILORD, turn(SILORD), ...LANES.flat()];
  HEAD.forEach((h, i) => [0, 1].forEach(s => {
    const jx = s ? rng.range(-9, 9) : 0, jz = s ? rng.range(-9, 9) : 0, x = (s ? L - h.at[0] : h.at[0]) + jx, z = (s ? L - h.at[1] : h.at[1]) + jz, q = (h.q + (s ? 2 : 0)) % 4, plan = PLAN[(i * 2 + s * 3) % PLAN.length];
    for (const [k, a, b, r] of plan) { const [dx, dz] = q === 0 ? [a, b] : q === 1 ? [b, -a] : q === 2 ? [-a, -b] : [-b, a]; m.b(k, x + dx, z + dz, (r + q) % 4); }
    farms.push({ x, z }); dams.push(s ? [L - h.dam[0], L - h.dam[1], 0.7 + (i % 4) * 0.17, i % 5 !== 1] : [...h.dam, 0.7 + (i % 4) * 0.17, i % 5 !== 3]);
    let bd = 1e9, bp: P = [x, z]; for (const p of sealed) for (const v of p) { const d = dist(v[0], v[1], x, z); if (d < bd) { bd = d; bp = v; } }
    const f: P = q === 0 ? [0, 14] : q === 1 ? [14, 0] : q === 2 ? [0, -14] : [-14, 0]; if (bd < 260 && bd > 18) { const g: P = [x + f[0], z + f[1]]; drives.push([[g[0] - f[1] * 1.6, g[1] - f[0] * 1.6], g, [(g[0] + bp[0]) / 2 + (bp[1] - g[1]) * 0.12, (g[1] + bp[1]) / 2 - (bp[0] - g[0]) * 0.12], bp]); }
  }));
  for (const d of [[930, 640, 0.9, true], [1110, 350, 0.65, true], [380, 930, 0.8, false], [1650, 1006, 0.72, true]] as Dam[]) dams.push(d, [L - d[0], L - d[1], d[2], !d[3]]);
  for (const p of drives) { const q = curve(p, 14); m.roads.push({ pts: q, w: 4.5, kind: 'dirt' }); band(q, 2.6, false, i => { if (hard(m.surf[i])) return; m.surf[i] = S.DIRT; }); }

  shape(m, dams);
  const fields = paddocks(m, farms, dams);
  plant(m, farms, dams);
  dress(m, farms, dams, fields);

  return m.done({ id: 'bigwheat', name: 'The Wheatbelt', place: 'Southern Mallee, Victoria', blurb: 'Two kilometres of ripe wheat round a silo town. It looks flat until something shoots at you from behind it.', owners: [1, -1, -1, -1, 0], places: PLACES, oval: { x: OVAL[0], z: OVAL[1], rx: 40, rz: 46 },
    points: [
      { name: 'Saleyards', short: 'YARDS', circles: [{ x: 1000, z: 440, r: 16 }, { x: 1014, z: 496, r: 16 }] },
      { name: 'Tulloch Woolshed', short: 'SHEDS', circles: [{ x: 534, z: 1018, r: 16 }, { x: 582, z: 1036, r: 16 }] },
      { name: 'Main Street', short: 'TOWN', circles: [{ x: 1000, z: 1024, r: 16 }, { x: 1048, z: 1024, r: 16 }] },
      { name: 'Grain Silos', short: 'SILOS', circles: [{ x: 1466, z: 1012, r: 16 }, { x: 1514, z: 1030, r: 16 }] },
      { name: 'Fairview Farm', short: 'FARM', circles: [{ x: 1048, z: 1608, r: 16 }, { x: 1034, z: 1552, r: 16 }] },
    ],
    bases: [{ x: 962, z: 1846, r: 80 }, { x: 1086, z: 202, r: 80 }],
    // Late afternoon, sun low in the west and side-on to both teams, so every fold throws a shadow.
    env: { time: 'day', sunAz: -1.5, sunEl: 0.4, wind: [1.1, 0.35], dry: 0.9, weather: 'clear' } });
}

const hard = (s: number) => s === S.ASPHALT || s === S.BALLAST || s === S.WATER;
/** Visits every cell (or every height vertex) within R of a line, once each, with its distance and how far along the line it is. */
function band(p: P[], R: number, vert: boolean, f: (i: number, d: number, s: number) => void) {
  const W = vert ? N + 1 : N, o = vert ? 0 : 0.5, D = new Map<number, [number, number]>(); let run = 0;
  for (let k = 1; k < p.length; k++) {
    const a = p[k - 1], b = p[k], len = dist(a[0], a[1], b[0], b[1]) || 1;
    for (let z = Math.max(0, Math.floor((Math.min(a[1], b[1]) - R) / CELL)); z <= Math.min(W - 1, Math.ceil((Math.max(a[1], b[1]) + R) / CELL)); z++) for (let x = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R) / CELL)); x <= Math.min(W - 1, Math.ceil((Math.max(a[0], b[0]) + R) / CELL)); x++) {
      const X = (x + o) * CELL, Z = (z + o) * CELL, t = clamp(((X - a[0]) * (b[0] - a[0]) + (Z - a[1]) * (b[1] - a[1])) / (len * len), 0, 1), d = dist(X, Z, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); if (d > R) continue;
      const i = z * W + x, q = D.get(i); if (!q || d < q[0]) D.set(i, [d, run + t * len]);
    }
    run += len;
  }
  for (const [i, [d, s]] of D) f(i, d, s);
}
/** Visits the vertices round a spot. */
function disc(cx: number, cz: number, R: number, f: (i: number, d: number, x: number, z: number) => void) { const V = N + 1; for (let z = Math.max(0, Math.ceil((cz - R) / CELL)); z <= Math.min(N, Math.floor((cz + R) / CELL)); z++) for (let x = Math.max(0, Math.ceil((cx - R) / CELL)); x <= Math.min(N, Math.floor((cx + R) / CELL)); x++) { const d = dist(x * CELL, z * CELL, cx, cz); if (d <= R) f(z * V + x, d, x * CELL, z * CELL); } }

/** Everything people and water have done to the ground since: creek, channel, dams, cuttings, levelled yards. */
function shape(m: MB, dams: Dam[]) {
  m.terrain(ground); const h = m.h, V = N + 1;
  const at = (x: number, z: number) => { const fx = clamp(x / CELL, 0, N - 0.001), fz = clamp(z / CELL, 0, N - 0.001), a = fx | 0, b = fz | 0, u = fx - a, v = fz - b, i = b * V + a; return (h[i] * (1 - u) + h[i + 1] * u) * (1 - v) + (h[i + V] * (1 - u) + h[i + V + 1] * u) * v; };
  /** Grades a strip: its middle follows the ground smoothed over `win` metres either way, so it cuts through rises and fills hollows. */
  const grade = (p: P[], half: number, R: number, win: number, k = 1, off = 0) => {
    const run: number[] = []; for (let i = 1; i < p.length; i++) { const L0 = dist(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]), n = Math.max(1, Math.round(L0 / 4)); for (let q = 0; q < n; q++) run.push(at(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * q / n, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * q / n)); } run.push(at(...p[p.length - 1]));
    let tot = 0; for (let i = 1; i < p.length; i++) tot += dist(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]); const st = tot / (run.length - 1), W = Math.round(win / st);
    const y = run.map((_, i) => { let t = 0, n = 0; for (let j = Math.max(0, i - W); j <= Math.min(run.length - 1, i + W); j++) { const w = W + 1 - Math.abs(i - j); t += run[j] * w; n += w; } return t / n; });
    band(p, half + R, true, (i, d, s) => { const f = clamp(s / st, 0, y.length - 1.001), a = f | 0, w = smooth(half + R, half, d) * k; h[i] += (y[a] + (y[a + 1] - y[a]) * (f - a) + off - h[i]) * w; });
  };
  const level = (x: number, z: number, r: number, R: number, k = 1) => { let t = 0, n = 0; disc(x, z, r, i => { t += h[i]; n++; }); disc(x, z, R, (i, d) => { h[i] += (t / n - h[i]) * smooth(R, r, d) * k; }); };
  level(962, 1846, 70, 150, 0.7); level(1086, 202, 70, 150, 0.7); level(OVAL[0], OVAL[1], 50, 84); level(L - OVAL[0], L - OVAL[1], 50, 84);
  for (const c of [[534, 1018], [582, 1036], [1466, 1012], [1514, 1030], [1000, 440], [1014, 496], [1034, 1552], [1048, 1608]]) level(c[0], c[1], 16, 34);
  { const y = Math.min(at(...LAKE), at(L - LAKE[0], L - LAKE[1])); for (const c of [LAKE, [L - LAKE[0], L - LAKE[1]] as P]) disc(c[0], c[1], 190, (i, _, x, z) => { h[i] += (y - h[i]) * smooth(112, 80, pan(x, z, c)); }); }
  grade(CREEK, 6, 30, 90, 1, -3.4);
  for (const c of [CHANNEL, CHANNEL2]) { grade(c, 16, 26, 60); band(c, 30, true, (i, d) => { h[i] += d < 5 ? -1.7 : d < 11 ? -1.7 + 4.2 * smooth(5, 11, d) : 2.5 * smooth(28, 12, d); }); }
  for (const [x, z, k] of dams) { const y = at(x, z); disc(x, z, 42, (i, D) => { const d = D < 20 * k ? D / k : 20 + (D - 20 * k) * 21 / (41 - 20 * k) * 1; const t = y + (d < 11 ? -0.9 : d < 19 ? -0.9 + 4 * smooth(11, 19, d) : 3.1); h[i] = t + (h[i] - t) * smooth(20, 41, d); }); }
  grade(RAIL, 11, 24, 130, 1, 0.3);
  for (const [a, b] of LANES) for (const p of [a, b]) grade(p, 4, 12, 26);
  for (const r of m.roads.slice(-(HEADS * 2))) grade(r.pts, 3, 9, 16);
  for (const p of [WOOLSHED, turn(WOOLSHED), SILORD, turn(SILORD)]) grade(p, 5, 14, 34); grade(CROSS, 6, 16, 44); grade(HIGHWAY, 7, 18, 50);
  // a pad under every building, eased into its neighbours
  const sum = new Float32Array(V * V), wt = new Float32Array(V * V), top = new Float32Array(V * V);
  for (const b of m.buildings) { const w = (b.rot % 2 ? b.d : b.w) / 2 + 2, d = (b.rot % 2 ? b.w : b.d) / 2 + 2; let y = 0; for (const [i, j] of [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]]) y += at(b.x + i * w, b.z + j * d) / 5; disc(b.x, b.z, Math.hypot(w, d) + 11, (i, _, x, z) => { const e = Math.hypot(Math.max(0, Math.abs(x - b.x) - w), Math.max(0, Math.abs(z - b.z) - d)); if (e >= 11) return; const k = smooth(11, 0, e), q = k * k / (e * e * 0.15 + 0.1); sum[i] += y * q; wt[i] += q; top[i] = Math.max(top[i], k); }); }
  for (let i = 0; i < V * V; i++) if (wt[i] > 0) h[i] += (sum[i] / wt[i] - h[i]) * top[i];
  for (let q = 0; q < 6; q++) for (let z = 0; z < V; z++) for (let x = 0; x < V; x++) { const i = z * V + x; for (const j of [x < N ? i + 1 : -1, z < N ? i + V : -1]) if (j >= 0) { const e = h[j] - h[i], c = Math.abs(e) - 2.4; if (c > 0) { h[i] += Math.sign(e) * c / 2; h[j] -= Math.sign(e) * c / 2; } } }
  for (const [x, z, k] of dams) { const y = at(x, z); disc(x, z, 13 * k, (i, d) => { h[i] = y + (h[i] - y) * smooth(9 * k, 13 * k, d); }); }
  // ---- water, or where it was
  m.paint(S.DIRT, (x, z) => pan(x, z, LAKE) < 96); m.paint(S.SAND, (x, z) => { const d = pan(x, z, LAKE); return d < 92 && noise2(x / 9, z / 22) > 0.76; }); m.paint(S.WATER, (x, z) => pan(x + 14, z - 6, LAKE) < 40);
  for (const [x, z, k, wet] of dams) for (let cz = ((z - 26) / CELL) | 0; cz <= (z + 26) / CELL; cz++) for (let cx = ((x - 26) / CELL) | 0; cx <= (x + 26) / CELL; cx++) { const i = cz * N + cx, d = dist((cx + 0.5) * CELL, (cz + 0.5) * CELL, x, z); if (i < 0 || i >= N * N || hard(m.surf[i])) continue; if (wet && d < 10.5 * k) m.surf[i] = S.WATER; else if (d < 20 * k + noise2(cx, cz) * 4) m.surf[i] = S.DIRT; }
  for (const c of [CHANNEL, CHANNEL2]) band(c, 6, false, i => { if (!hard(m.surf[i])) m.surf[i] = S.DIRT; });
}
const HEADS = 15;

/** Cuts the open country into paddocks and works them. Returns the ones with something going on in them. */
interface Field { x0: number; z0: number; x1: number; z1: number; k: 'half' | 'grass'; up: boolean; /** where the standing crop stops */ fx: number; o: number }
function paddocks(m: MB, farms: { x: number; z: number }[], dams: Dam[]): Field[] {
  const fields: Field[] = [];
  const no = new Uint8Array(N * N), rng = m.rng, spot = (x: number, z: number, r: number, v = 1) => { for (let cz = Math.max(0, ((z - r) / CELL) | 0); cz <= Math.min(N - 1, (z + r) / CELL); cz++) for (let cx = Math.max(0, ((x - r) / CELL) | 0); cx <= Math.min(N - 1, (x + r) / CELL); cx++) if (dist((cx + 0.5) * CELL, (cz + 0.5) * CELL, x, z) < r) no[cz * N + cx] = Math.max(no[cz * N + cx], v); };
  for (const r of m.roads) band(r.pts, r.w / 2 + (r.kind === 'dirt' ? 5 : 10), false, i => { no[i] = 2; });
  band(CREEK, 34, false, i => { no[i] = 1; }); for (const c of [CHANNEL, CHANNEL2]) band(c, 22, false, i => { no[i] = 1; });
  for (const b of m.buildings) spot(b.x, b.z, 26); for (const f of farms) spot(f.x, f.z, 32); for (const d of dams) spot(d[0], d[1], 16 + 14 * d[2]); for (const c of [[1024, 1024, 70], [560, 1030, 74], [1488, 1018, 78], [1038, 1573, 66], [1010, 475, 66], [OVAL[0], OVAL[1], 60], [L - OVAL[0], L - OVAL[1], 62]]) spot(c[0], c[1], c[2]);
  for (const [x, z] of [[962, 1846], [1086, 202]]) for (let cz = z - 96; cz < z + 96; cz += CELL) for (let cx = x - 118; cx < x + 118; cx += CELL) no[((cz / CELL) | 0) * N + ((cx / CELL) | 0)] = 1;   // the drop zones: a grazed paddock each
  for (const [x, z, r] of SCRUB) spot(x, z, r); for (let i = 0; i < N * N; i++) if (pan((i % N + 0.5) * CELL, (((i / N) | 0) + 0.5) * CELL, LAKE) < 128) no[i] = 1;
  const wire: [P, P][] = [], wind: [P, P, number][] = [];
  const work = (x0: number, z0: number, x1: number, z1: number) => {
    const w = x1 - x0, d = z1 - z0; if (w > 340 || d > 300 || (Math.max(w, d) > 210 && rng.chance(0.4))) { const v = w * rng.range(0.8, 1.2) > d, t = rng.range(0.36, 0.64); if (v) { const x = Math.round((x0 + w * t) / CELL) * CELL; work(x0, z0, x, z1); work(x, z0, x1, z1); } else { const z = Math.round((z0 + d * t) / CELL) * CELL; work(x0, z0, x1, z); work(x0, z, x1, z1); } return; }
    const k = rng.next(), up = rng.chance(0.5), lap = Math.floor(rng.range(3, 9)), face = rng.range(0.3, 0.75), strip = Math.floor(rng.range(5, 9)); wire.push([[x0, z0], [x1, z0]], [[x0, z0], [x0, z1]]); if (rng.chance(0.42)) { const q = rng.chance(0.4) ? 3 : 1; wind.push(rng.chance(0.55) ? [[x0 + 2, z0 + 2], [x1 - 2, z0 + 2], q] : [[x0 + 2, z0 + 2], [x0 + 2, z1 - 2], q]); }
    if (k >= 0.62 && k < 0.72) fields.push({ x0, z0, x1, z1, k: 'half', up, fx: up ? x0 + (x1 - x0) * face : z0 + (z1 - z0) * face, o: rng.next() }); if (k >= 0.87) fields.push({ x0, z0, x1, z1, k: 'grass', up, fx: 0, o: rng.next() });
    const X0 = x0 / CELL + 2, Z0 = z0 / CELL + 2, X1 = x1 / CELL - 3, Z1 = z1 / CELL - 3;
    for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) {
      const i = z * N + x; if (i < 0 || i >= N * N || no[i] || hard(m.surf[i])) continue; const in0 = Math.min(x - X0, X1 - x, z - Z0, Z1 - z);
      m.surf[i] = k < 0.46 ? S.CROP : k < 0.62 ? (in0 >= lap ? S.CROP : S.GRASS)                                                              // ripe; opened up round the outside
        : k < 0.72 ? ((up ? (x - X0) / (X1 - X0) : (z - Z0) / (Z1 - Z0)) < face ? S.CROP : S.GRASS)                                             // half stripped
        : k < 0.76 ? (((up ? x - X0 : z - Z0) / strip | 0) % 2 ? S.CROP : S.DIRT) : k < 0.87 ? S.DIRT : S.GRASS;                                   // strips, fallow, sheep
    }
  };
  for (const [x0, x1] of [[12, 516], [516, 1024], [1024, 1536], [1536, 2036]]) for (const [z0, z1] of [[12, 560], [560, 1024], [1024, 1488], [1488, 2036]]) work(x0, z0, x1, z1);
  for (let i = 0; i < N * N; i++) { const d = pan((i % N + 0.5) * CELL, (((i / N) | 0) + 0.5) * CELL, [L - LAKE[0], L - LAKE[1]]); if (d < 128 && !hard(m.surf[i]) && no[i] < 2) m.surf[i] = d < 96 ? S.CROP : S.GRASS; }   // the old lake bed, sown wall to wall
  // windbreaks first, then wire along whatever is left of the budget, nearest the fighting first
  const runs = (a: P, b: P, f: (x0: number, z0: number, x1: number, z1: number) => void) => { const n = Math.round(dist(a[0], a[1], b[0], b[1]) / 4), Q = (i: number): P => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]; let s = -1; for (let i = 0; i <= n + 1; i++) { const q = Q(Math.min(i, n)), ok = i <= n && !no[clamp((q[1] / CELL) | 0, 0, N - 1) * N + clamp((q[0] / CELL) | 0, 0, N - 1)]; if (ok && s < 0) s = i; if (!ok && s >= 0) { if (i - 1 - s > 5) f(...Q(s), ...Q(i - 1)); s = -1; } } };
  for (const [a, b, k] of wind) runs(a, b, (x0, z0, x1, z1) => { if (rng.chance(0.8)) { m.line(x0, z0, x1, z1, k === 3 ? 6 : 8, k); if (rng.chance(0.5)) m.line(x0 + (x0 === x1 ? 5 : 0), z0 + (z0 === z1 ? 5 : 0), x1 + (x0 === x1 ? 5 : 0), z1 + (z0 === z1 ? 5 : 0), 8, k === 3 ? 3 : 0); } });
  let left = 6000; const far = (w: [P, P]) => Math.min(...[SHEDS, TOWN, SILOS, FARM, YARDS].map(p => segDist(p[0], p[1], w[0], w[1]))); for (const w of wire.sort((a, b) => far(a) - far(b))) runs(w[0], w[1], (x0, z0, x1, z1) => { const q = dist(x0, z0, x1, z1); if (left > q) { left -= q; m.fence('wire', x0, z0, x1, z1); } });
  return fields;
}
/** Mallee nobody ever cleared. */
const SCRUB: [number, number, number][] = [[1420, 760, 46], [628, 1288, 46], [660, 940, 26], [1388, 1108, 0], [1690, 990, 40], [358, 1058, 40], [1000, 740, 30], [1060, 1318, 28], [90, 300, 90], [1958, 1748, 90], [430, 520, 40], [1618, 1528, 40], [1240, 380, 40], [808, 1668, 40], [860, 330, 34], [1188, 1718, 34]];

function plant(m: MB, farms: { x: number; z: number }[], dams: Dam[]) {
  const r = m.rng, free = (x: number, z: number) => x > 4 && z > 4 && x < SIZE - 4 && z < SIZE - 4 && m.surf[((z / CELL) | 0) * N + ((x / CELL) | 0)] !== S.CROP;
  for (const [x, z, R] of SCRUB) { m.grove(x, z, R, Math.round(R * R * 0.045), 4); m.grove(x, z, R * 0.8, Math.round(R * R * 0.014)); }
  for (let i = 1; i < CREEK.length; i++) { const [ax, az] = CREEK[i - 1], [bx, bz] = CREEK[i], l = dist(ax, az, bx, bz) || 1, thick = noise2(i / 5, 3) * 9; for (let k = 0; k < thick; k++) { const t = r.next(), s = r.pick([-1, 1]) * r.range(9, 26); m.tree(ax + (bx - ax) * t - (bz - az) / l * s, az + (bz - az) * t + (bx - ax) / l * s, r.int(3), r.range(1, 1.35)); } }
  for (const q of m.roads) { if (q.kind === 'rail' || q.w < 6) continue; for (let i = 1; i < q.pts.length; i++) for (const s of [-1, 1]) { const [ax, az] = q.pts[i - 1], [bx, bz] = q.pts[i], l = dist(ax, az, bx, bz) || 1; if (noise2(ax / 150 + s * 7, az / 150) < 0.5) continue; for (let k = 0; k < l / 11; k++) { const t = r.next(), o = s * (q.w / 2 + r.range(4, 9)); m.tree(ax + (bx - ax) * t - (bz - az) / l * o, az + (bz - az) * t + (bx - ax) / l * o, r.int(3)); } } }
  for (const f of farms) { m.grove(f.x, f.z, 44, 16); const a = r.range(0, 6.28); m.line(f.x + Math.cos(a) * 40 - Math.sin(a) * 34, f.z + Math.sin(a) * 40 + Math.cos(a) * 34, f.x + Math.cos(a) * 40 + Math.sin(a) * 34, f.z + Math.sin(a) * 40 - Math.cos(a) * 34, 6, 3); }
  for (const [x, z] of dams) for (let k = 0; k < 9; k++) { const a = r.range(0, 6.28), q = r.range(24, 38); m.tree(x + Math.cos(a) * q, z + Math.sin(a) * q, r.int(3)); }
  for (const p of [[OVAL, 6.5], [[L - OVAL[0], L - OVAL[1]], 13]] as [P, number][]) { const n = Math.round(330 / p[1]); for (let i = 0; i < n; i++) { const a = i / n * 6.283; m.tree(p[0][0] + Math.cos(a) * 47, p[0][1] + Math.sin(a) * 53, i % 3); } }
  for (let i = 0; i < 1500; i++) { const x = r.range(6, SIZE - 6), z = r.range(6, SIZE - 6); if (free(x, z) && noise2(x / 90, z / 90) > 0.45) m.tree(x, z, r.chance(0.3) ? 4 : r.int(3)); }
}
/** What people left lying about. Scenery only. */
function dress(m: MB, farms: { x: number; z: number }[], dams: Dam[], fields: Field[]) {
  const r = m.rng, E = Math.PI / 2, W = -E, NORTH = Math.PI, SOUTH = 0, cir = [[534, 1018], [582, 1036], [1466, 1012], [1514, 1030], [1000, 440], [1014, 496], [1034, 1552], [1048, 1608], [1000, 1024], [1048, 1024]];
  const inside = (x: number, z: number, p: number) => m.buildings.some(b => Math.abs(x - b.x) < (b.rot % 2 ? b.d : b.w) / 2 + p && Math.abs(z - b.z) < (b.rot % 2 ? b.w : b.d) / 2 + p);
  const put = (k: string, x: number, z: number, a = 0, jig = 0, road = false) => { const px = x + (jig ? r.range(-jig, jig) : 0), pz = z + (jig ? r.range(-jig, jig) : 0), s = m.surf[clamp((pz / CELL) | 0, 0, N - 1) * N + clamp((px / CELL) | 0, 0, N - 1)]; if (px < 4 || pz < 4 || px > SIZE - 4 || pz > SIZE - 4 || s === S.WATER || (!road && s === S.ASPHALT) || inside(px, pz, 0.8) || cir.some(c => dist(px, pz, c[0], c[1]) < 17)) return; m.props.push({ k, x: px, z: pz, r: a + (jig ? r.range(-0.2, 0.2) : 0), s: 0.5 }); };
  const beside = (p: P[], off: number, step: number, a0: number, a1: number, f: (x: number, z: number, a: number) => void) => { let run = 0, next = a0; for (let i = 1; i < p.length; i++) { const l = dist(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]), ux = (p[i][0] - p[i - 1][0]) / l, uz = (p[i][1] - p[i - 1][1]) / l; while (next <= run + l && next <= a1) { f(p[i - 1][0] + ux * (next - run) - uz * off, p[i - 1][1] + uz * (next - run) + ux * off, Math.atan2(ux, uz)); next += step; } run += l; } };
  // the wire: along the cross road the whole way, then down the highway
  beside(CROSS, 9.5, 46, 20, 2040, (x, z, a) => put('pole', x, z, a)); beside(HIGHWAY, -10.5, 48, 40, 860, (x, z, a) => put('pole', x, z, a)); beside(HIGHWAY, 10.5, 48, 1190, 2030, (x, z, a) => put('pole', x, z, a));
  for (let i = 0; i < 6; i++) { put('light', 948 + i * 32, 1015, 0); put('light', 962 + i * 32, 1034, NORTH); }

  // town
  for (const [k, x, z, a] of [['bigwheat_sheaf', 1042, 1174, SOUTH], ['bigwheat_sign', 1036, 1246, SOUTH], ['bigwheat_sign', 1012, 802, NORTH], ['bigwheat_sign', 826, 1024, W], ['bigwheat_sign', 1330, 1028, E], ['harvest_memorial', 1030, 1008, SOUTH], ['harvest_milkbar', 1086, 1012.5, SOUTH], ['harvest_forsale', 1147, 1012, SOUTH], ['harvest_forsale', 950, 1038, NORTH], ['bin', 1010, 1010, 0], ['bin', 992, 1038, NORTH], ['bin', 1070, 1038, NORTH], ['pump', 1108, 1011, 0], ['pump', 1115, 1011, 0], ['harvest_windmill', 904, 1052, 0]] as [string, number, number, number][]) put(k, x, z, a);
  for (let i = 0; i < 9; i++) { put(r.pick(['car', 'ute', 'ute']), 942 + i * 7, 1013.5, NORTH + 0.5, 0.4, true); if (i % 2) put(r.pick(['car', 'ute']), 1064 + i * 7, 1034.5, 0.5, 0.4, true); }
  put('bigwheat_graves', 892, 1192, 0.3); put('bigwheat_graves', 878, 1212, 0.3); put('car', 906, 1204, 1.2);
  put('goal', OVAL[0], OVAL[1] - 41); put('goal', OVAL[0], OVAL[1] + 41, NORTH); for (let i = 0; i < 6; i++) put(r.pick(['car', 'ute']), OVAL[0] + 50, OVAL[1] - 34 + i * 5, W, 0.4);
  { const [x, z] = [L - OVAL[0], L - OVAL[1]]; for (let i = 0; i < 7; i++) put('caravan', x - 30 + i * 10, z - 14 + (i % 3) * 9, r.range(0, 3), 1); for (const [a, b] of [[-18, 16], [4, 20], [20, 12]]) put('canopy', x + a, z + b, 0.2); put('truck', x - 34, z + 6, 0.6); put('bigwheat_pens', x + 4, z - 28, 0); put('bigwheat_pens', x + 14, z - 28, 0); }

  // the siding: bunkers on the ground because the silos are full, trucks queued for the weighbridge, wagons nobody has come for
  for (let i = 0; i < 9; i++) put('wagon', 1425.5, 884 + i * 14, 0.01); for (let i = 0; i < 5; i++) put('wagon', 1424, 1076 + i * 14, -0.02);
  for (const [x, z] of [[1520, 930], [1520, 902], [1490, 902], [1498, 1100], [1524, 1100]]) put('harvest_bunker', x, z, 0); put('harvest_auger', 1506, 916, 1); put('harvest_auger', 1510, 1088, 2); put('harvest_weighbridge', 1470, 1046, 0); for (let i = 0; i < 6; i++) put('truck', 1476 + i * 12, 1076, W, 0.3); for (let i = 0; i < 4; i++) put('truck', 1546, 960 - i * 12, 0, 0.3);
  put('bigwheat_board', 1404.5, 992, W); put('bigwheat_signal', 1405, 860); put('bigwheat_signal', 1402, 1190, NORTH); for (let i = 0; i < 6; i++) put('container', 1456 + (i % 3) * 7, 906 + ((i / 3) | 0) * 9, 0.02); put('ute', 1482, 996, 1);
  // the woolshed: bales on the board, yards out the back
  for (let i = 0; i < 6; i++) put('bigwheat_pens', 540 + (i % 3) * 9, 966 + ((i / 3) | 0) * 9, 0); for (let i = 0; i < 4; i++) put('bigwheat_pens', 566 + (i % 2) * 9, 1082 + ((i / 2) | 0) * 9, 0); put('truck', 520, 1052, E); put('truck', 528, 990, W); put('ute', 604, 1034, 0.5); put('ute', 498, 1062, 2); for (let i = 0; i < 7; i++) put('pallet', 574 + (i % 4) * 2, 1012 - ((i / 4) | 0) * 2, 0, 0.2);
  // the saleyards and the home farm
  for (let i = 0; i < 16; i++) { const x = 902 + (i % 4) * 9, z = 446 + ((i / 4) | 0) * 9; put('bigwheat_pens', x, z, 0); } for (let i = 0; i < 4; i++) put('bigwheat_pens', 1072 + (i % 2) * 9, 470 + ((i / 2) | 0) * 9, 0); for (let i = 0; i < 4; i++) put('truck', 944, 436 + i * 13, 0, 0.4); put('harvest_forsale', 1000, 540, 0); put('ute', 1034, 476, 1); put('car', 990, 516, 2);
  put('harvest_header', 1096, 1548, 0.6); put('harvest_chaser', 1108, 1558, 0.6); put('harvest_fieldbin', 1090, 1590, 0); put('harvest_fieldbin', 1096, 1590, 0); put('truck', 1060, 1636, E); put('harvest_auger', 1114, 1590, 2); put('ute', 1020, 1576, 0.3); put('car', 1018, 1546, 0); put('harvest_windmill', 984, 1580, 0); for (let i = 0; i < 12; i++) put('bale', 1108 + (i % 4) * 1.7, 1624 + ((i / 4) | 0) * 2.2, 0);

  // every property: something parked, something rusting, water for the sheep
  farms.forEach((f, i) => { const at = (R: number): P => { const a = r.range(0, 6.283); return [f.x + Math.cos(a) * R, f.z + Math.sin(a) * R]; }, go = (k: string, R: number) => { const [x, z] = at(R); put(k, x, z, r.range(0, 6.28)); }; go(r.pick(['ute', 'car']), 17); go('truck', 26); go('bigwheat_plough', 30); if (i % 2) go('harvest_fieldbin', 30); else go('caravan', 28); if (i % 3 === 0) go('container', 32); go('pallet', 24); go('stump', 34); if (i % 4 === 0) go('harvest_auger', 34); });
  dams.forEach(([x, z, k, wet], i) => { if (wet && i % 2) put('harvest_windmill', x + 24 * k, z - 12 * k, r.range(0, 6)); if (i % 3 === 0) put('bigwheat_trough', x - 30, z + 14, r.range(0, 6)); });
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + r.range(-0.1, 0.1), q = r.range(80, 104); put('bigwheat_stag', LAKE[0] + Math.cos(a) * q * 1.25, LAKE[1] + Math.sin(a) * q, r.range(0, 6)); }
  put('redcentre_windsock', 1050, 1808, 0); put('redcentre_windsock', 1000, 238, 0);

  // the paddocks being worked today, and hay in the ones that are done
  let hay = 0, crews = 0; const done = [...fields].sort((a, b) => a.o - b.o);
  for (const f of done) {
    if (f.k === 'half' && crews < 9) { crews++; const [x, z] = f.up ? [f.fx, (f.z0 + f.z1) / 2 + r.range(-30, 30)] : [(f.x0 + f.x1) / 2 + r.range(-30, 30), f.fx]; if (f.up) { put('harvest_header', x + 2, z, NORTH); put('harvest_chaser', x + 11, z + 5, NORTH); } else { put('harvest_header', x, z + 2, W); put('harvest_chaser', x + 5, z + 11, W); } put('truck', f.x1 - 14, f.z1 - 14, W, 2); put('harvest_fieldbin', f.x1 - 28, f.z1 - 12, 0, 1); }
    if (hay < 250 && (f.x1 - f.x0) > 80) { let n = 0; const gap = r.range(24, 33); for (let z = f.z0 + 18; z < f.z1 - 14; z += gap) for (let x = f.x0 + 18; x < f.x1 - 14; x += gap) if (n < 42 && r.chance(0.8) && dist(x, z, L - OVAL[0], L - OVAL[1]) > 85 && dist(x, z, LAKE[0], LAKE[1]) > 190 && !inside(x, z, 9) && !SCRUB.some(q => dist(x, z, q[0], q[1]) < q[2] + 8) && !CREEK.some(q => dist(x, z, q[0], q[1]) < 46) && m.surf[((z / CELL) | 0) * N + ((x / CELL) | 0)] === S.GRASS) { hay++; n++; put('bale', x, z, r.range(0, 3), 4); } }
  }
}

const PLACES: MapData['places'] = [
  ...[['Main Street', 1024, 1150], ['Silo Road', 1270, 1036], ['Woolshed Road', 834, 1294], ['Showground Road', 700, 1019], ['Lake Road', 1214, 754], ['Weighbridge Road', 1330, 1194], ['Boundary Road', 1864, 700], ['Channel Road', 420, 604], ['Church Street', 1024, 1118], ['Tullochs Lane', 482, 700], ['Sandhill Lane', 1592, 1450]].map(([name, x, z]) => ({ name: name as string, x: x as number, z: z as number, k: 'street' as const })),
  ...[['Tarrabin', 1024, 960], ['Tarrabin Siding', 1414, 900], ['Sports Ground', OVAL[0], OVAL[1]], ['Showground', L - OVAL[0], L - OVAL[1]], ['Hatherley', 706, 430], ['Willow Park', 880, 822], ['Stonehaven', 1282, 838], ['Ardoch', 1614, 846], ['Rosebank', 1168, 1226], ['Mulga Park', 766, 1210], ['Kelvin Downs', 434, 1202], ['The Pines', 1342, 1618], ['Nandaroo', 398, 1598]].map(([name, x, z]) => ({ name: name as string, x: x as number, z: z as number, k: 'place' as const })),
  ...[['Tank Hill', KNOLL[0], KNOLL[1]], ['Cemetery Hill', L - KNOLL[0], L - KNOLL[1]], ['The Lunette', LAKE[0] + 134, LAKE[1] + 40], ['Fiddlers Rise', 560, 1200], ['Shepherds Rise', 1488, 850]].map(([name, x, z]) => ({ name: name as string, x: x as number, z: z as number, k: 'hill' as const })),
  ...[['Lake Merrin', LAKE[0], LAKE[1]], ['Quandong Creek', 760, 1370], ['Old Channel', 1060, 786], ['Nine Mile Dam', 1496, 494]].map(([name, x, z]) => ({ name: name as string, x: x as number, z: z as number, k: 'water' as const })),
];
