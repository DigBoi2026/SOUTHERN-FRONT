// Red Centre: a quartzite range cut by a dry river, a roadhouse on the highway and a bush airstrip.
// Three different fights: infantry and fuel tanks at the roadhouse, a river choke under high ground at the gap,
// and an airstrip with nowhere to hide. Dunes run with the line of advance, so a column can move hull-down.
import { CELL, N, SIZE, clamp, dist, fbm, lerp, smooth } from '../sim/core';
import { MB, S, segDist, symNoise, type BuildingKind, type MapData, type Prop } from '../sim/maps';
import { extent } from '../sim/nav';

const C = SIZE / 2, V = N + 1;
const STRIKE = 0.13, CS = Math.cos(STRIKE), SN = Math.sin(STRIKE);   // the range runs a few degrees off east-west
const DUNE = 0.3;                                                     // longitudinal dunes, trending north-north-west
const STRIP = { x: 556, z0: 168, z1: 472, w: 20 }, HWY = 92;
const REPOSE = 3.05;                                                  // metres per cell, about 37 degrees: where scree comes to rest

/** Centre line of the dry river. Odd about the middle, so it looks the same from both ends. */
const river = (z: number) => C + 96 * Math.sin((z - C) / 176) + 7 * Math.sin((z - C) / 31);
const riverDist = (x: number, z: number) => Math.abs(x - river(z)) / Math.hypot(1, (96 / 176) * Math.cos((z - C) / 176) + (7 / 31) * Math.cos((z - C) / 31));
/** Position along and across the range. */
const along = (x: number, z: number) => (x - C) * CS + (z - C) * SN;
const across = (x: number, z: number) => (z - C) * CS - (x - C) * SN;

/** Two limbs of tilted quartzite: a steep scarp on one side, a long dip slope on the other, swapped across the gap. */
function range(x: number, z: number): number {
  const s = along(x, z), side = s < 0 ? 1 : -1, q = across(x, z) * side, a = Math.abs(s);
  const ends = smooth(176, 136, a) * smooth(24, 58, riverDist(x, z));
  if (ends <= 0) return 0;
  const saddle = 0.5 * Math.exp(-(((a - 100) / 8) ** 2));              // a second, dry gap: too rough for tanks, handy for a section
  const gully = 0.3 * smooth(0.02, 0.16, Math.abs(symNoise(x, z, 26)));   // joints weathered back into the face
  const crest = (27 + 4 * Math.sin(a / 17)) * (1 - saddle) * (1 - gully);
  const main = q > 0 ? smooth(34, 4, q) : smooth(-74, 0, q);
  const bench = 2.2 * smooth(-60, -48, q) * smooth(-30, -44, q);       // a harder bed standing proud of the dip slope
  return (crest * main + bench) * ends;
}
/** A low strike ridge parallel to the range, one in front of each side. */
function outlier(x: number, z: number): number {
  const s = along(x, z), side = z < C ? -1 : 1, q = (across(x, z) - side * 122) * side, a = s * -side;
  return 7.5 * smooth(-15, 0, q) * smooth(24, 2, q) * smooth(46, 72, a) * smooth(158, 126, a) * smooth(22, 44, riverDist(x, z));
}
const box = (x: number, z: number, cx: number, cz: number, hx: number, hz: number, soft: number) => smooth(soft, 0, Math.max(Math.abs(x - cx) - hx, Math.abs(z - cz) - hz));
/** 1 on ground that people have graded flat. */
const graded = (x: number, z: number) => Math.max(box(x, z, 528, C, 48, 160, 34), box(x, z, HWY + 8, C, 48, 62, 34), box(x, z, 452, 128, 62, 38, 26), box(x, z, SIZE - 452, SIZE - 128, 62, 38, 26), smooth(96, 66, dist(x, z, C, 44)), smooth(96, 66, dist(x, z, C, 596)));

function relief(x: number, z: number): number {
  const g = graded(x, z), rd = riverDist(x, z), r = range(x, z), o = outlier(x, z);
  const plain = symNoise(x, z, 170) * 9 * (1 - 0.9 * g);
  const phase = ((x - C) * Math.cos(DUNE) + (z - C) * Math.sin(DUNE)) / 48, wave = 0.5 + 0.5 * Math.cos(phase * 6.2832 + symNoise(x, z, 90) * 5);
  const sand = smooth(0.42, 0.62, 0.5 + symNoise(x, z, 120) * 1.4 + 0.12);
  const dunes = 3.1 * wave * wave * sand * (1 - g) * smooth(26, 52, rd) * smooth(2, 0, r + o);
  const banks = 0.7 * smooth(30, 17, rd) * smooth(12, 17, rd) * (1 - g), bed = 2.7 * smooth(16, 7, rd);
  const pools = 0.9 * smooth(1.6, 0.7, pool(x, z));
  return 8 + plain + dunes + r + o + banks - bed - pools;
}
/** The two waterholes that never dry up, tucked under the walls of the gap. Below 1 is water. */
const pool = (x: number, z: number) => Math.min(...[-1, 1].map(s => Math.hypot((x - (C + s * 22)) / 6.5, (z - (C + s * 3)) / 14)));

/** Lets anything steeper than scree slump until it is not. Order does not matter, so it stays symmetrical. */
function slump(h: Float32Array) {
  for (let n = 0; n < 40; n++) {
    let moved = false;
    const settle = (i: number, j: number) => { if (h[i] > h[j] + REPOSE + 1e-3) { h[i] = h[j] + REPOSE; moved = true; } };
    for (let z = 0; z < V; z++) for (let x = 0; x < V; x++) { const i = z * V + x; if (x) settle(i, i - 1); if (z) settle(i, i - V); }
    for (let z = N; z >= 0; z--) for (let x = N; x >= 0; x--) { const i = z * V + x; if (x < N) settle(i, i + 1); if (z < N) settle(i, i + V); }
    if (!moved) return;
  }
}
/** Grades each road along its length so it rides through the dunes instead of over every crest. Fords stay in the river. */
function gradeRoads(m: MB) {
  const src = m.h.slice(), at = (x: number, z: number) => src[clamp(Math.round(z / CELL), 0, N) * V + clamp(Math.round(x / CELL), 0, N)];
  const sum = new Float32Array(V * V), wt = new Float32Array(V * V), top = new Float32Array(V * V);
  for (const rd of m.roads) for (let i = 1; i < rd.pts.length; i++) {
    const a = rd.pts[i - 1], b = rd.pts[i], L = dist(a[0], a[1], b[0], b[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    for (let z = 0; z < V; z++) for (let x = 0; x < V; x++) {
      const X = x * CELL, Z = z * CELL, k = smooth(rd.w / 2 + 13, rd.w / 2 + 2, segDist(X, Z, a, b)) * smooth(18, 30, riverDist(X, Z)); if (k <= 0) continue;
      const t = clamp((X - a[0]) * ux + (Z - a[1]) * uz, 0, L); let y = 0; for (let q = -5; q <= 5; q++) y += at(a[0] + ux * (t + q * 5), a[1] + uz * (t + q * 5));
      const j = z * V + x; sum[j] += (y / 11) * k; wt[j] += k; top[j] = Math.max(top[j], k);
    }
  }
  for (let i = 0; i < V * V; i++) if (wt[i] > 0) m.h[i] = lerp(src[i], sum[i] / wt[i], top[i]);
}
/** Cuts a level pad under every building and feathers it back into the ground. */
function benchBuildings(m: MB) {
  const src = m.h.slice(), sum = new Float32Array(V * V), wt = new Float32Array(V * V), top = new Float32Array(V * V);
  for (const b of m.buildings) {
    const [w, d] = extent(b); let y = 0, n = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { y += src[Math.round((b.z + j * d / 2) / CELL) * V + Math.round((b.x + i * w / 2) / CELL)]; n++; }
    y /= n;
    for (let z = 0; z < V; z++) for (let x = 0; x < V; x++) { const k = box(x * CELL, z * CELL, b.x, b.z, w / 2 + 3, d / 2 + 3, 11); if (k > 0) { const i = z * V + x; sum[i] += y * k; wt[i] += k; top[i] = Math.max(top[i], k); } }
  }
  for (let i = 0; i < V * V; i++) if (wt[i] > 0) m.h[i] = lerp(src[i], sum[i] / wt[i], top[i]);
}

export function make(): MapData {
  const m = new MB(6047), r = m.rng;
  const prop = (k: Prop['k'], x: number, z: number, a = 0) => m.props.push({ k, x, z, r: a, s: 1 });
  const both = (f: (x: (v: number) => number, z: (v: number) => number, turn: number) => void) => { f(v => v, v => v, 0); f(v => SIZE - v, v => SIZE - v, Math.PI); };
  const poles = (x0: number, z0: number, x1: number, z1: number, step: number, k: 'pole' | 'light' = 'pole') => { const n = Math.max(1, Math.round(dist(x0, z0, x1, z1) / step)), a = Math.atan2(x1 - x0, z1 - z0); for (let i = 0; i <= n; i++) prop(k, lerp(x0, x1, i / n), lerp(z0, z1, i / n), a); };
  const yard = (x0: number, z0: number, x1: number, z1: number) => { m.fence('wire', x0, z0, x1, z0); m.fence('wire', x0, z1, x1, z1); m.fence('wire', x0, z0, x0, z1); m.fence('wire', x1, z0, x1, z1); };

  m.terrain(relief);

  // Ground: red sand, spinifex in broken rings (this is what burns), pale river sand, claypans.
  m.fill(S.SAND);
  const patch = (x: number, z: number) => symNoise(x, z, 34) + 0.5 * symNoise(x, z, 13);
  m.paint(S.GRASS, (x, z) => { const h = range(x, z), g = graded(x, z); return patch(x, z) > (h > 1 ? 0.045 : 0.012) + g * 0.12 && riverDist(x, z) > 13; });
  m.paint(S.DIRT, (x, z) => riverDist(x, z) < 11 || dist(x, z, C, 44) < 44 || dist(x, z, C, 596) < 44);
  for (const [x, z, a, b] of [[250, 176, 24, 12], [404, 222, 17, 10], [186, 214, 13, 9]]) both((X, Z) => m.paint(S.DIRT, (u, v) => ((u - X(x)) / a) ** 2 + ((v - Z(z)) / b) ** 2 < 1 && riverDist(u, v) > 16));
  m.paint(S.WATER, (x, z) => pool(x, z) < 1);

  // Roads. The highway passes west of the range; the old track takes the gap and fords the river there.
  m.road([[146, 0], [112, 120], [HWY, 232], [HWY, 408], [112, 520], [146, SIZE]], 11);
  m.road([[C, 0], [C + 6, 120], [C + 26, 220], [C + 12, 284], [C, C], [C - 12, 356], [C - 26, 420], [C - 6, 520], [C, SIZE]], 7, 'dirt');
  m.road([[118, 88], [210, 100], [C + 4, 84], [392, 128], [512, 128], [STRIP.x - 24, 190]], 6, 'dirt');
  m.road([[STRIP.x - 24, 450], [430, 540], [C - 4, 556], [248, 512], [128, 512], [110, 508]], 6, 'dirt');
  m.road([[STRIP.x, STRIP.z0], [STRIP.x, STRIP.z1]], STRIP.w);
  m.road([[STRIP.x - 24, 190], [STRIP.x - 24, 450]], 6, 'dirt');
  m.road([[HWY, 250], [150, 236], [C + 26, 220]], 6, 'dirt'); m.road([[C - 26, 420], [440, 410], [STRIP.x - 24, 412]], 6, 'dirt');
  m.rect(S.CONCRETE, STRIP.x - 40, C - 40, STRIP.x - 10, C + 40);

  // Roadhouse: bowsers on one side of the highway, bar and rooms on the other.
  m.rect(S.CONCRETE, HWY - 34, C - 17, HWY - 6, C + 17);
  m.b('servo', HWY - 23, C, 1); m.b('pub', HWY + 24, C - 21, 3); m.b('shop', HWY + 25, C + 6, 3); m.b('house', HWY + 22, C + 31, 3);
  m.b('shed', HWY - 26, C - 40, 1); m.b('barn', HWY - 26, C + 40, 1); m.b('tank', HWY - 48, C - 14); m.b('house', HWY + 24, C - 50, 3); m.b('house', HWY - 24, C + 66, 1); m.b('house', HWY + 48, C + 44, 0); m.b('shop', HWY + 50, C - 44, 2); m.b('substation', HWY - 52, C + 22, 1);
  for (const s of [-1, 1]) prop('pump', HWY - 11, C + s * 5, Math.PI / 2);
  prop('sign', HWY - 8, C - 23); prop('sign', HWY + 8, C + 23, Math.PI);
  // a road train pulled up on each shoulder, caravans out the back
  for (const s of [-1, 1]) { const x = HWY + s * 10, z = C + s * 74, a = s > 0 ? Math.PI : 0; prop('ute', x, z - s * 11, a); prop('container', x, z, 0); prop('container', x, z + s * 8, 0); prop('container', x, z + s * 16, 0); }
  for (let i = 0; i < 6; i++) { prop('caravan', HWY + 47, C - 28 + i * 9.5, Math.PI / 2 + r.range(-0.12, 0.12)); if (i % 2) prop('ute', HWY + 40, C - 28 + i * 9.5, Math.PI / 2); }
  prop('car', HWY - 11, C - 11, 0.1); prop('ute', HWY + 10, C - 9, 0.05); prop('car', HWY + 10, C + 16, 3.1); prop('bin', HWY + 16, C + 15); prop('bin', HWY - 12, C + 13);
  poles(HWY + 9, C - 40, HWY + 9, C + 40, 27, 'light');

  // Airstrip: hangars and a fuel dump on the apron, two hundred metres of nothing in every other direction.
  m.b('shed', STRIP.x - 53, C - 30, 1); m.b('shed', STRIP.x - 53, C + 30, 1); m.b('house', STRIP.x - 50, C, 1); m.b('barn', STRIP.x - 52, C - 63, 1); m.b('barn', STRIP.x - 52, C + 63, 1);
  m.b('shed', STRIP.x + 36, C - 44, 3); m.b('shed', STRIP.x + 36, C + 44, 3); m.b('tank', STRIP.x + 26, C - 8); m.b('tank', STRIP.x + 26, C + 8);
  for (let i = 0; i < 8; i++) { const z = STRIP.z0 + 8 + i * ((STRIP.z1 - STRIP.z0 - 16) / 7); prop('light', STRIP.x - 14, z, Math.PI / 2); prop('light', STRIP.x + 14, z, -Math.PI / 2); }
  for (const s of [-1, 1]) { prop('container', STRIP.x - 34, C + s * 44, Math.PI / 2); prop('container', STRIP.x - 26, C + s * 44, Math.PI / 2); prop('ute', STRIP.x - 32, C + s * 12, s * 0.6); prop('sign', STRIP.x - 16, C + s * 52, Math.PI / 2); prop('container', STRIP.x + 22, C + s * 26, 0); }
  m.fence('wire', STRIP.x - 68, 200, STRIP.x - 68, 284); m.fence('wire', STRIP.x - 68, 356, STRIP.x - 68, 440); m.fence('wire', 612, 172, 612, 468);

  // The gap: ranger's house and old stock-route yards at each mouth.
  both((X, Z, t) => {
    m.b('house', X(C + 46), Z(C - 58), t ? 2 : 0); m.b('house', X(C + 48), Z(C - 78), t ? 2 : 0); m.b('barn', X(C - 2), Z(C - 68), t ? 3 : 1); m.b('tank', X(C + 64), Z(C - 62));
    prop('ute', X(C + 31), Z(C - 48), 0.7 + t); prop('sign', X(C + 22), Z(C - 48), t); prop('caravan', X(C + 34), Z(C - 78), 1.2 + t);
    const [x0, z0, x1, z1] = [X(C + 66), Z(C - 92), X(C + 92), Z(C - 72)]; yard(x0, z0, x1, z1); m.fence('wire', (x0 + x1) / 2, z0, (x0 + x1) / 2, z1);
  });

  // North-east: the community, with its school, store and church along one wide dirt street.
  m.b('school', 416, 106, 0); m.b('shop', 448, 106, 0); m.b('church', 466, 102, 0); m.b('shed', 412, 152, 2); m.b('substation', 440, 152, 2);
  for (const [x, z, a] of [[486, 110, 0], [506, 110, 0], [462, 147, 2], [482, 147, 2], [502, 147, 2], [446, 82, 0], [488, 82, 0], [510, 82, 0], [470, 171, 2], [492, 171, 2]]) m.b(x === 510 ? 'house2' : 'house', x, z, a);
  m.b('tank', 529, 100);
  m.fence('wire', 397, 94, 435, 94); m.fence('picket', 398, 118, 430, 118); m.fence('colorbond', 478, 98, 518, 98); m.fence('colorbond', 454, 159, 512, 159);
  prop('goal', 404, 84, Math.PI / 2); prop('goal', 432, 84, -Math.PI / 2); prop('sign', 390, 134, -Math.PI / 2); prop('ute', 450, 118, 1.5); prop('car', 474, 123, 1.62); prop('car', 498, 133, -1.5); prop('caravan', 520, 150, 0.4); prop('bin', 439, 116);
  poles(394, 121, 516, 121, 30); poles(404, 134, 500, 134, 32, 'light');

  // South-west: the cattle station that was here first. Same number of rooms to hold, different bones.
  m.b('house2', 224, 534, 2); m.b('shed', 188, 536, 2); m.b('barn', 157, 532, 2); m.b('shed', 214, 487, 0); m.b('shed', 180, 487, 0); m.b('barn', 146, 490, 0); m.b('tank', 134, 545); m.b('substation', 243, 488, 0);
  for (const [x, z, a] of [[196, 560, 2], [174, 560, 2], [150, 556, 2], [150, 468, 0], [174, 466, 0]]) m.b(z === 466 || z === 556 ? 'house2' : 'house', x, z, a);
  yard(196, 448, 244, 474); m.fence('wire', 212, 448, 212, 474); m.fence('wire', 228, 448, 228, 474); m.fence('picket', 212, 526, 236, 526);
  for (let i = 0; i < 9; i++) prop('bale', 200 + (i % 3) * 3.4, 452 + ((i / 3) | 0) * 5, r.range(-0.15, 0.15));
  prop('ute', 206, 522, 1.7); prop('ute', 170, 503, -1.4); prop('container', 133, 527, 0); prop('container', 129, 527, 0); prop('caravan', 130, 556, 0.5); prop('sign', 246, 506, Math.PI / 2);
  poles(124, 519, 246, 519, 30);

  // Stock bores out on the plain: the only roof between each base and the fight.
  both((X, Z, t) => { m.b('barn', X(229), Z(194), t ? 2 : 0); m.b('tank', X(256), Z(190)); m.b('house', X(362), Z(186), t ? 1 : 3); prop('ute', X(246), Z(208), 1.1 + t); yard(X(214), Z(208), X(232), Z(224)); });
  poles(HWY + 12, 236, 120, 118, 40); poles(120, 522, HWY + 12, 404, 40); poles(126, 104, 154, 10, 40); poles(154, 630, 126, 536, 40);
  gradeRoads(m); benchBuildings(m); slump(m.h);
  { const y = m.h[(N / 2) * V + N / 2] - 0.7; for (let z = 0; z < V; z++) for (let x = 0; x < V; x++) { const k = smooth(1.75, 1.35, pool(x * CELL, z * CELL)); if (k > 0) m.h[z * V + x] = lerp(m.h[z * V + x], y, k); } slump(m.h); }   // still water lies flat

  // River red gums on both banks, thick enough to hide a section and to hide the banks from the air.
  both((X, Z) => {
    for (let z = 6; z < C; z += 3.3) { const side = r.chance(0.5) ? 1 : -1; if (dist(river(z), z, C, 44) < 58) continue; m.tree(X(river(z) + side * r.range(14, 23)), Z(z), r.int(3), r.range(1.05, 1.35)); }
    for (let i = 0; i < 6; i++) { const z = r.range(80, 262); m.tree(X(river(z) + r.range(-5, 5)), Z(z), 0, 0.85); }
    // mulga along the foot of the scarp and the ledges above it: slow, broken ground for vehicles
    for (let s = 34; s < 164; s += 2.4) for (const q of [-28, -20, 27]) if (r.chance(0.74)) { const a = s + r.range(-1.5, 1.5), b = q + 5 * Math.sin(s / 9 + q) + r.range(-5, 5); m.tree(X(C + a * CS - b * SN), Z(C + a * SN + b * CS), 4, 0.95); }
    // desert oaks in the swales
    for (const [x, z, n] of [[176, 178, 9], [284, 206, 7], [356, 174, 8], [430, 232, 9], [70, 210, 10], [600, 250, 6], [590, 110, 10], [60, 90, 10], [392, 60, 7]]) m.grove(X(x), Z(z), 17, n, 3);
    for (const [x, z, n] of [[206, 226, 16], [470, 214, 18], [130, 176, 14], [330, 214, 10], [40, 268, 16], [520, 60, 16]]) m.grove(X(x), Z(z), 24, n, 4);
    for (let i = 0; i < 230; i++) { const x = r.range(6, 634), z = r.range(6, 318); if (fbm(x / 60, z / 60, 2) > 0.42) m.tree(X(x), Z(z), 4, 0.85); }
  });
  // shade trees somebody planted and watered
  for (const [x, z] of [[HWY + 40, C - 6], [HWY + 38, C + 18], [HWY - 40, C + 20], [HWY + 12, C - 36], [424, 118], [456, 90], [478, 135], [212, 545], [236, 524], [162, 545], [STRIP.x - 58, C + 12]]) m.tree(x, z, r.int(3), 1.05);
  // nobody lets a tree grow beside a runway
  const open = (t: { x: number; z: number }) => Math.abs(t.x - STRIP.x) > 26 || t.z < STRIP.z0 - 26 || t.z > STRIP.z1 + 26;
  m.trees = m.trees.filter(open);
  m.treeD.fill(0); for (const t of m.trees) { const i = clamp(Math.floor(t.z / CELL), 0, N - 1) * N + clamp(Math.floor(t.x / CELL), 0, N - 1); m.treeD[i] = Math.min(1, m.treeD[i] + (t.k === 4 ? 0.3 : 0.5)); }

  return m.done({
    id: 'redcentre', name: 'Red Centre', place: 'Central Australia, Northern Territory',
    blurb: 'A dry river through a red range, a roadhouse and a bush airstrip. Move fast, use the dunes, and watch for the dust.',
    points: [
      { name: 'Roadhouse', short: 'SERVO', circles: [{ x: HWY + 4, z: C - 30, r: 14 }, { x: HWY - 2, z: C + 30, r: 14 }] },
      { name: 'Gap in the Range', short: 'GAP', circles: [{ x: C + 4, z: C - 36, r: 14 }, { x: C - 4, z: C + 36, r: 14 }] },
      { name: 'Airstrip', short: 'STRIP', circles: [{ x: STRIP.x - 14, z: C - 34, r: 15 }, { x: STRIP.x - 14, z: C + 34, r: 15 }] },
    ],
    bases: [{ x: C, z: 596, r: 62 }, { x: C, z: 44, r: 62 }],
    env: { time: 'desert', sunAz: -1.25, sunEl: 0.52, wind: [1.3, 0.5], dry: 0.85, weather: 'dust' },
  });
}
