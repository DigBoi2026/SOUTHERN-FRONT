// High Country: a ski village on a saddle, a dam in one valley, a timber mill in the other.
// The two valley floors are the armour corridors. The ridge between them belongs to whoever walks up it.
import { CELL, N, SIZE, clamp, dist, noise2, smooth } from '../sim/core';
import { MB, S, hill, segDist, symNoise, type BuildingKind, type MapData, type Road } from '../sim/maps';

type P = [number, number];
const C = SIZE / 2, V = N + 1;
const FLOOR = 14, TOP = 37, LAKE = 28, CREST = 30.4, POND = 12.6;
const DAM = 86;                                   // half length of the wall along Z
const PEAK: P = [280, 462];                       // southern summit; the northern one is its mirror
const turn = (p: P[]): P[] => p.map(([x, z]) => [SIZE - x, SIZE - z]);
const mirrorZ = (p: P[]): P[] => [...p, ...p.slice().reverse().map(([x, z]): P => [x, SIZE - z])];
const along = (x: number, z: number, pts: P[]) => { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i - 1], pts[i])); return d; };

/** Distance from the village in plateau widths: 1 is the lip of the saddle. */
const saddle = (x: number, z: number) => Math.pow((Math.abs(x - C) / 80) ** 4 + (Math.abs(z - C) / 76) ** 4, 0.25);
const peaks = (x: number, z: number, cx: number, cz: number, r: number, h: number) => Math.max(hill(x, z, cx, cz, r, h), hill(x, z, SIZE - cx, SIZE - cz, r, h));

/** Natural ground, before anybody brought a grader up here. Turns onto itself through 180 degrees. */
function ground(x: number, z: number): number {
  const a = (TOP - FLOOR) * smooth(1.72, 1, saddle(x, z));
  const b = peaks(x, z, PEAK[0], PEAK[1], 98, 49), c = peaks(x, z, 366, 458, 84, 27);
  const e = Math.min(x, SIZE - x), wall = 34 * smooth(74, -14, e);
  const s1 = peaks(x, z, 60, 206, 82, 33), s2 = peaks(x, z, 60, 434, 82, 33), k1 = peaks(x, z, 36, 552, 96, 40), k2 = peaks(x, z, 40, 88, 92, 36);
  const up = Math.cbrt(a ** 3 + b ** 3 + c ** 3 + wall ** 3 + s1 ** 3 + s2 ** 3 + k1 ** 3 + k2 ** 3);
  return FLOOR + up + symNoise(x, z, 95) * (6 + Math.min(9, up * 0.45)) + symNoise(x, z, 34) * Math.min(4, up * 0.2);
}

const shore = (x: number, z: number) => 74 + 9 * Math.sin(x / 10) + (noise2(x / 13, Math.abs(z - C) / 13) - 0.5) * 14;
const inLake = (x: number, z: number) => x > 15 && x < 83 && Math.abs(z - C) < (x > 70 ? DAM - 4 : shore(x, z));
const inPond = (x: number, z: number) => x > 120 && x < 132 && Math.abs(z - C) < DAM - 14;

export function make(): MapData {
  const m = new MB(1862);
  m.fill(S.GRASS);
  m.terrain(ground);

  // ---- roads
  const valley = mirrorZ([[326, 640], [326, 604], [300, 588], [244, 574], [200, 540], [180, 494], [172, 440], [168, 380], [168, C]]).filter((_, i) => i !== 8);
  valley[valley.length - 1] = [314, 0]; valley[valley.length - 2] = [314, 36]; valley[valley.length - 3] = [300, 50];
  const zigzag: P[] = [[326, 604], [330, 562], [350, 544], [394, 532], [403, 524], [396, 514], [346, 502], [337, 493], [345, 483], [392, 470], [401, 460], [393, 449], [346, 436], [328, 420], [C, 398], [C, C]];
  const drop: P[] = [[400, C], [420, 330], [438, 312], [456, 318], [472, C]];
  const crest: P[] = mirrorZ([[175, 460], [146, 448], [116, 432], [98, 412], [92, 394], [92, C]]).filter((_, i) => i !== 5);
  const summit: P[] = [[346, 436], [322, 442], [304, 456], [292, 474]];
  const trackN: P[] = [[180, 494], [140, 516], [104, 520], [84, 540], [58, 548]];
  m.road(valley, 9); m.road(turn(valley), 9, 'dirt');
  m.road(zigzag, 8); m.road(turn(zigzag), 8);
  m.road([[240, C], [400, C]], 10); m.road(drop, 8); m.road(turn(drop), 8);
  for (const t of [summit, trackN]) { m.road(t, 5, 'dirt'); m.road(turn(t), 5, 'dirt'); }
  for (const z of [354, SIZE - 354]) m.road([[250, z], [392, z]], 5, 'dirt');
  m.road(crest, 7);

  // ---- the dam: rockfill lake basin, concrete wall and spillway, a tailrace pool that keeps tanks off the face
  m.paint(S.WATER, (x, z) => inLake(x, z) || inPond(x, z));
  m.rect(S.CONCRETE, 84, C - DAM, 88, C + DAM); m.rect(S.CONCRETE, 96, C - DAM, 120, C + DAM);
  m.rect(S.CONCRETE, 132, C - 58, 164, C + 58);
  // ---- the mill yard: bark, sawdust and mud
  m.rect(S.DIRT, 482, C - 66, 588, C + 66); m.rect(S.CONCRETE, 500, C - 22, 556, C + 22);

  // ---- ski village on the saddle
  const V2: [BuildingKind, number, number, number][] = [
    ['pub', 299, 337.5, 2], ['shop', 281, 337, 2], ['shop', 268, 337, 2], ['flats', 251, 338, 2],
    ['shop', 333, 337, 2], ['shop', 345, 337, 2], ['flats', 362, 338, 2], ['house2', 380, 336, 2],
    ['house2', 262, 366, 2], ['house2', 280, 366, 2], ['house2', 298, 366, 2], ['house2', 341, 366, 2], ['house2', 359, 366, 2], ['house2', 377, 366, 2]];
  // the row is packed tighter than the cell grid allows for, so it is placed by hand and forced
  for (const [k, x, z, r] of V2) { m.b(k, x, z, r, true); m.b(k, SIZE - x, SIZE - z, r === 2 ? 0 : 2, true); }
  m.b('church', 340, 391, 0); m.b('pavilion', 300, 249, 0);
  // ---- power station under the wall, keepers' cottages above it
  m.b('shed', 149, C - 38, 1); m.b('shed', 149, C + 38, 1); m.b('substation', 150, C - 66, 1); m.b('substation', 150, C + 66, 1);
  m.b('house', 128, C - 122, 1); m.b('house', 128, C + 122, 1);
  // ---- timber mill
  for (const s of [-1, 1]) {
    const r = s < 0 ? 0 : 2;
    m.b('shed', 512, C + s * 36, r); m.b('shed', 543, C + s * 36, r); m.b('barn', 573, C + s * 37, 3);
    m.b('tank', 490, C + s * 34); m.b('shed', 526, C + s * 62, r); m.b('house', 497, C + s * 60, r);
  }
  m.b('silo', 580, C, 1);
  // ---- valley farms, a roadhouse each, mill cottages
  m.b2('house', 146, 482, 1); m.b2('barn', 122, 494, 0); m.b2('tank', 146, 502); m.b2('servo', 228, 592, 0); m.b2('house', 204, 578, 0);
  for (const z of [430, 449, 468]) m.b2('house', 491, z, 3);
  m.b2('barn', 434, 496, 1); m.b2('house', 422, 525, 1);
  // ---- cattlemen's huts: one on each summit, one on each outer spur. Smaller than a shearing shed.
  const huts: P[] = [[PEAK[0], PEAK[1] + 4], [50, 562]];
  for (const [x, z] of huts) { const n = m.buildings.length; m.b2('barn', x, z, x < 100 ? 1 : 0); for (const b of m.buildings.slice(n)) Object.assign(b, { w: 17, d: 11, h: 6 }); }

  shape(m, crest);
  plant(m, huts);
  dress(m, huts);

  return m.done({ id: 'highcountry', name: 'High Country', place: 'Victorian Alps', blurb: 'A ski village on the saddle, armour in the valleys either side. Whoever holds the ridgeline sees everything.',
    points: [
      { name: 'Dam Wall', short: 'DAM', circles: [{ x: 92, z: C, r: 15 }, { x: 150, z: C, r: 15 }] },
      { name: 'Ski Village', short: 'VILLAGE', circles: [{ x: C - 40, z: C, r: 14 }, { x: C + 40, z: C, r: 14 }] },
      { name: 'Timber Mill', short: 'MILL', circles: [{ x: 506, z: C, r: 15 }, { x: 550, z: C, r: 15 }] },
    ],
    bases: [{ x: C + 6, z: 596, r: 62 }, { x: C - 6, z: 44, r: 62 }],
    // Cold and clear, sun just over the eastern ridge, side-on to both teams. The change comes through late.
    env: { time: 'day', sunAz: 1.72, sunEl: 0.36, wind: [0.5, 0.35], dry: 0.35, weather: 'clear', rainAt: 760 } });
}

/** Benches the roads into the hills, levels a pad under every building, then eases anything too steep to drive. */
function shape(m: MB, crest: P[]) {
  const raw = m.h.slice(), at = (x: number, z: number) => raw[clamp(Math.round(z / CELL), 0, N) * V + clamp(Math.round(x / CELL), 0, N)];
  const sum = new Float32Array(V * V), wt = new Float32Array(V * V), top = new Float32Array(V * V), lock = new Uint8Array(V * V);
  const press = (x: number, z: number, d: number, y: number, R: number, k = 1) => {
    if (d >= R || x < 0 || z < 0 || x > N || z > N) return; const i = z * V + x, w = smooth(R, 0, d), q = k * w * w / (d * d * 0.15 + 0.1);
    sum[i] += y * q; wt[i] += q; top[i] = Math.max(top[i], w);
  };
  const bench = (r: Road) => {
    const s: [number, number, number][] = [];
    for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], L = dist(a[0], a[1], b[0], b[1]), n = Math.ceil(L / 3); for (let k = i === 1 ? 0 : 1; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; s.push([x, z, r.pts === crest && Math.abs(z - C) < DAM ? CREST : at(x, z)]); } }
    const y = s.map((_, i) => { let t = 0, n = 0; for (let j = Math.max(0, i - 9); j <= Math.min(s.length - 1, i + 9); j++) { const w = 10 - Math.abs(i - j); t += s[j][2] * w; n += w; } return t / n; });
    const R = 11, half = r.w / 2, near = new Map<number, [number, number]>();
    s.forEach(([px, pz], i) => { for (let z = Math.floor((pz - half - R) / CELL); z <= Math.ceil((pz + half + R) / CELL); z++) for (let x = Math.floor((px - half - R) / CELL); x <= Math.ceil((px + half + R) / CELL); x++) { if (x < 0 || z < 0 || x > N || z > N) continue; const d = dist(x * CELL, z * CELL, px, pz), k = z * V + x, o = near.get(k); if (!o || d < o[0]) near.set(k, [d, y[i]]); } });
    for (const [k, [d, h]] of near) press(k % V, (k / V) | 0, Math.max(0, d - half), h, R);
  };
  const pad = (x: number, z: number, w: number, d: number, y: number, R: number, k = 1) => { for (let cz = Math.floor((z - d / 2 - R) / CELL); cz <= Math.ceil((z + d / 2 + R) / CELL); cz++) for (let cx = Math.floor((x - w / 2 - R) / CELL); cx <= Math.ceil((x + w / 2 + R) / CELL); cx++) press(cx, cz, Math.hypot(Math.max(0, Math.abs(cx * CELL - x) - w / 2), Math.max(0, Math.abs(cz * CELL - z) - d / 2)), y, R, k); };
  for (const r of m.roads) bench(r);
  pad(C, C, 148, 104, TOP, 16, 0.5);                       // village green level
  pad(150, C, 32, 130, FLOOR, 14, 2); pad(535, C, 104, 146, FLOOR, 18, 2);
  for (const b of m.buildings) { const w = b.rot % 2 ? b.d : b.w, d = b.rot % 2 ? b.w : b.d; let t = 0; for (const [i, j] of [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]]) t += at(b.x + i * w / 2, b.z + j * d / 2) / 5; const flat = Math.abs(b.z - C) < 74 && (b.x < 160 || b.x > 480), town = saddle(b.x, b.z) < 0.9; pad(b.x, b.z, w + 5, d + 5, flat ? FLOOR : town ? TOP : t, 11, 4); }
  for (let i = 0; i < V * V; i++) if (wt[i] > 0) m.h[i] = raw[i] * (1 - top[i]) + sum[i] / wt[i] * top[i];

  // the wall itself, tied into the spurs at either end
  for (let cz = 0; cz <= N; cz++) for (let cx = 0; cx <= 36; cx++) {
    const x = cx * CELL, z = cz * CELL, a = Math.abs(z - C), i = cz * V + cx; if (a > DAM + 28 || x > 136) continue;
    const y = x <= 82 ? LAKE : x <= 100 ? CREST : x < 120 ? CREST + (POND - CREST) * (x - 100) / 20 : POND;
    const lake = x <= 84 ? Math.max(0, a - (x > 70 ? DAM : shore(x, z) + 4)) + Math.max(0, 14 - x) : x <= 100 ? Math.max(0, a - DAM) : Math.max(0, a - DAM + 10);
    m.h[i] += (y - m.h[i]) * smooth(26, 0, lake);
  }
  const wet = (cx: number, cz: number) => { for (let q = 0; q < 4; q++) { const x = cx - (q & 1), z = cz - (q >> 1); if (x >= 0 && z >= 0 && x < N && z < N && m.surf[z * N + x] === S.WATER) return true; } return false; };
  for (let cz = 0; cz <= N; cz++) for (let cx = 0; cx <= 40; cx++) if (wet(cx, cz)) { const i = cz * V + cx; m.h[i] = cx * CELL < 100 ? LAKE : POND; lock[i] = 1; }
  // settle: nothing drivable steeper than a loaded truck would forgive
  const MAX = 3;
  for (let n = 0; n < 160; n++) { let moved = false; for (let z = 0; z <= N; z++) for (let x = 0; x <= N; x++) for (const [dx, dz] of [[1, 0], [0, 1]]) {
    if (x + dx > N || z + dz > N) continue; const i = z * V + x, j = (z + dz) * V + x + dx, d = m.h[i] - m.h[j], over = Math.abs(d) - MAX; if (over <= 0.01 || (lock[i] && lock[j])) continue;
    moved = true; const s = Math.sign(d) * over; if (lock[i]) m.h[j] += s; else if (lock[j]) m.h[i] -= s; else { m.h[i] -= s / 2; m.h[j] += s / 2; }
  } if (!moved) break; }
  for (let i = 0; i < V * V; i++) m.h[i] = clamp(m.h[i], 4, 68);
}

/** Ash and gum on the steep ground, pine plantation behind the mill, snow gum scrub on the tops, cattle country on the flats. */
function plant(m: MB, huts: P[]) {
  const h = (x: number, z: number) => m.h[Math.round(z / CELL) * V + Math.round(x / CELL)];
  const both = (x: number, z: number, k: number, s: number) => { for (const [a, b] of [[x, z], [SIZE - x, SIZE - z]]) {
    const n = m.trees.length; m.tree(a, b, k, s); if (m.trees.length === n || s < 1.1 || k === 4) continue;
    const i = Math.floor(b / CELL) * N + Math.floor(a / CELL); m.treeD[i] = Math.min(1, m.treeD[i] + 0.25);   // mature ash: a trunk you can hide a section behind
  } };
  const run: P[] = [[272, 446], [262, 424], [268, 396]];
  const free = (x: number, z: number): boolean => {
    if (saddle(x, z) < 1.12 || dist(x, z, C + 6, 596) < 58 || dist(x, z, C - 6, 44) < 58) return false;
    if (along(x, z, run) < 11 || huts.some(p => dist(x, z, p[0], p[1]) < 17)) return false;
    if ((x < 140 && Math.abs(z - C) < DAM + 8) || (x > 480 && Math.abs(z - C) < 74)) return x < 13 || x > 596;
    return m.roads.every(r => along(x, z, r.pts) > r.w / 2 + 3.5);
  };
  const sym = (x: number, z: number) => free(x, z) && free(SIZE - x, SIZE - z);
  // pine plantation: dead straight rows, because somebody planted them
  const pines = (x: number, z: number) => x > 540 && x < 618 && z > 412 && z < 500;
  for (let x = 544; x < 618; x += 8) for (let z = 415; z < 500; z += 7.5) if (sym(x, z) && (z < 452 || z > 462)) both(x, z, 3, 0.95);
  // native forest on a jittered grid, thick in the gullies and faces, open on the tops
  const st = 8.3;
  for (let gz = 0; gz * st < SIZE; gz++) for (let gx = 0; gx * st < SIZE; gx++) {
    const x = (gx + m.rng.range(0.12, 0.88)) * st, z = (gz + m.rng.range(0.12, 0.88)) * st, p = m.rng.next(), q = m.rng.next(), t = m.rng.int(3);
    if (z > C || x < 4 || z < 4 || x > SIZE - 4 || !sym(x, z) || pines(x, z) || pines(SIZE - x, SIZE - z)) continue;
    const y = h(x, z), n = symNoise(x, z, 46) + 0.5;
    const thick = smooth(18, 24, y) * smooth(0.3, 0.46, n) * (0.95 - 0.45 * smooth(48, 58, y));
    if (p > thick) continue;
    if (y > 50) both(x, z, q < 0.55 ? 4 : t, q < 0.55 ? 1.2 : 0.62); else both(x, z, t, y > 24 && y < 44 ? 1.28 : 1);
  }
  // cover across the valley floors: river gums in clumps, so men can cross without being out in it the whole way
  for (const [x, z, r, n] of [[208, 372, 12, 9], [206, 262, 12, 9], [150, 412, 12, 9], [212, 498, 14, 10], [150, 552, 20, 12], [470, 392, 11, 8], [474, 548, 20, 13], [446, 446, 13, 9], [238, 610, 12, 7], [400, 596, 14, 8]] as const) m.grove2(x, z, r, n);
}

function dress(m: MB, huts: P[]) {
  const p2 = (k: Parameters<MB['prop']>[0], x: number, z: number, r = 0) => { m.prop(k, x, z, r); m.prop(k, SIZE - x, SIZE - z, r + Math.PI); };
  const poles2 = (x0: number, z0: number, x1: number, z1: number, step: number, k: 'pole' | 'light' = 'pole') => { m.poles(x0, z0, x1, z1, step, k); m.poles(SIZE - x0, SIZE - z0, SIZE - x1, SIZE - z1, step, k); };
  // chairlift line up the ski run, street lamps, power leaving the dam
  poles2(276, 392, 270, 446, 13);
  poles2(256, 326.5, 384, 326.5, 32, 'light');
  m.poles(96.5, C - 80, 96.5, C + 80, 32, 'light'); m.poles(158, C - 88, 160, 130, 30); m.poles(158, C + 88, 160, SIZE - 130, 30);
  m.poles(492, C - 26, 492, C + 26, 26, 'light'); m.poles(562, C - 26, 562, C + 26, 26, 'light');
  // village traffic: people up for the season who did not get away
  for (const [x, z, r] of [[262, 325, 1.57], [288, 325, 1.57], [334, 325, 1.6], [352, 325, 1.55], [374, 325, 1.57], [324, 380, 0.1], [272, 354, 1.5], [366, 354, 1.6]]) p2(x > 340 ? 'ute' : 'car', x, z, r);
  p2('caravan', 392, 342, 0.4); p2('caravan', 246, 356, 1.2); p2('sign', 326, 404, 0); p2('sign', 186, 452, 0.3);
  // log stacks and drying timber
  for (const z of [-1, 1]) {
    for (let i = 0; i < 5; i++) m.prop('container', 515 + i * 9, C + z * 19, i % 2 ? 1.57 : 1.52);
    for (let i = 0; i < 4; i++) m.prop('wagon', 562 - i * 5, C + z * 53, 0);
    m.prop('ute', 494, C + z * 14, 0.3); m.prop('ute', 160, C + z * 24, 0.1); m.prop('container', 136, C + z * 18, 0);
  }
  // stockyards at the huts and the valley farms
  const yard = (x: number, z: number, w: number, d: number) => { m.fence('wire', x, z, x + w, z); m.fence('wire', x + w, z, x + w, z + d); m.fence('wire', x + w, z + d, x, z + d); m.fence('wire', x, z + d, x, z + d * 0.35); };
  for (const [x, z] of huts) { yard(x + 9, z - 8, 12, 14); yard(SIZE - x - 21, SIZE - z - 6, 12, 14); p2('ute', x - 12, z - 8, 0.8); }
  yard(98, 482, 14, 22); yard(SIZE - 112, SIZE - 504, 14, 22);
  for (const [x, z] of [[112, 470], [118, 476], [104, 474], [440, 548], [448, 552], [454, 546]]) p2('bale', x, z, x);
  for (const z of [560, 536]) { m.fence('wire', 128, z, 186, z); m.fence('wire', SIZE - 128, SIZE - z, SIZE - 186, SIZE - z); }
  for (const x of [244, 396]) { m.fence('picket', x, 374, x, 396); m.fence('picket', SIZE - x, SIZE - 374, SIZE - x, SIZE - 396); }
}
