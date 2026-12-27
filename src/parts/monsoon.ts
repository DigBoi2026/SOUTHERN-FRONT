// Monsoon. A cane town on the wet tropical coast: two flooded creeks, a sugar mill, a tram line and rain that does not stop.
import { CELL, SIZE, cellAt, clamp, dist, noise2, smooth } from '../sim/core';
import { MB, S, hill2, segDist, symNoise, type BuildingKind, type MapData, type Prop } from '../sim/maps';
import { heightAt } from '../sim/nav';

type P = [number, number];
const C = SIZE / 2;
const flip = (pts: P[]): P[] => pts.map(([x, z]): P => [SIZE - x, SIZE - z]);
/** Rounds the corners off a surveyed line (Catmull-Rom), so roads and rails sweep instead of kinking. */
function bend(p: P[], step = 14): P[] {
  const out: P[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(1, Math.round(dist(b[0], b[1], c[0], c[1]) / step));
    const L = dist(b[0], b[1], c[0], c[1]), ta = L / Math.max(1, dist(a[0], a[1], c[0], c[1])), tb = L / Math.max(1, dist(b[0], b[1], d[0], d[1]));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2;
      out.push([h0 * b[0] + h1 * (c[0] - a[0]) * ta + h2 * c[0] + h3 * (d[0] - b[0]) * tb, h0 * b[1] + h1 * (c[1] - a[1]) * ta + h2 * c[1] + h3 * (d[1] - b[1]) * tb]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}
const near = (x: number, z: number, pts: P[]) => { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i - 1], pts[i])); return d; };

export function make(): MapData {
  const m = new MB(4077), rng = m.rng;
  // ------------------------------------------------------------ lines on the survey map
  const north = bend([[0, 176], [70, 190], [130, 206], [190, 196], [250, 176], [310, 184], [370, 204], [430, 198], [490, 178], [550, 184], [600, 200], [640, 196]], 9), south = flip(north);
  const lagoon = bend([[232, 224], [248, 234], [266, 235], [282, 226]], 8), lagoon2 = flip(lagoon);   // a billabong the creek left behind
  const creekD = (x: number, z: number) => (z < C ? Math.min(near(x, z, north), near(x, z, lagoon)) : Math.min(near(x, z, south), near(x, z, lagoon2)));
  const highway = bend([[300, 0], [300, 110], [316, 184], [C, 250], [C, C], [C, 390], [324, 456], [340, 530], [340, SIZE]]);
  const cross = bend([[0, 324], [100, C], [C, C], [540, C], [SIZE, 316]]);
  const west = bend([[300, 70], [200, 66], [122, 78], [94, 138], [108, 232], [108, C], [108, 408], [88, 492], [126, 560], [210, 578], [340, 570]]), east = flip(west);
  const laneW = bend([[222, 68], [204, 124], [216, 190], [200, 258], [206, C], [198, 380], [214, 446], [196, 512], [212, 572]]), laneE = flip(laneW);
  const tramW = bend([[296, 361], [240, 364], [180, 384], [128, 398], [60, 400], [0, 396]]), tramE = flip(tramW);
  const siding = bend([[596, 0], [588, 110], [578, 200], [574, 270], [574, 370], [578, 440], [588, 530], [596, SIZE]]), spur: P[] = [[582, 276], [582, 364]];
  const decks: [P[], number][] = [[highway, 11], [west, 10], [east, 10], [siding, 5], [laneW, 6], [laneE, 6]];

  // ------------------------------------------------------------ ground
  m.fill(S.GRASS);
  const levee = (d: number) => 0.9 * smooth(22, 14, d) * smooth(8, 13, d);
  m.terrain((x, z) => {
    const d = creekD(x, z); let deck = 1e9; if (d < 20) for (const [p, w] of decks) deck = Math.min(deck, near(x, z, p) - w / 2);
    const cut = 3.2 * smooth(14, 4, d) * smooth(1.5, 7.5, deck);
    const flat = smooth(40, 120, dist(x, z, C, C)) * 0.75 + 0.25;
    return 7 + (symNoise(x, z, 170) + symNoise(x, SIZE - z, 170)) * 6.5 * flat + hill2(x, z, 4, 214, 42, 5) + hill2(x, z, 636, 214, 42, 5) + hill2(x, z, 152, 126, 60, 9) + hill2(x, z, 500, 128, 66, 10) + levee(d) - cut;
  });
  // black mud where the paddocks will not drain
  m.paint(S.DIRT, (x, z) => symNoise(x, z, 46) < -0.17);
  // cane right up to the headland of every road, lane and creek, cut into blocks by turning rows that run with the drains
  const back: P[] = [[108, 246], [62, 246], [60, 260], [60, 380], [62, 394], [108, 394]];
  const lines: [P[], number][] = [[highway, 11], [west, 10], [east, 10], [cross, 10], [laneW, 6], [laneE, 6], [siding, 5], [tramW, 5], [tramE, 5], [back, 7]];
  const cane = (x0: number, z0: number, x1: number, z1: number, skew = 0.16) => m.paint(S.CROP, (x, z) => {
    if (x < x0 || x > x1 || z < z0 || z > z1 || creekD(x, z) < 17) return false;
    const u = z + (x - C) * skew, v = x - (z - C) * skew; if ((((u % 58) + 58) % 58) < 4.6 || (((v % 104) + 104) % 104) < 4.6) return false;
    for (const [p, w] of lines) if (near(x, z, p) < w / 2 + 5) return false;
    return true;
  });
  const cane2 = (x0: number, z0: number, x1: number, z1: number, skew?: number) => { cane(x0, z0, x1, z1, skew); cane(SIZE - x1, SIZE - z1, SIZE - x0, SIZE - z0, skew); };
  cane2(108, 88, 540, 190); cane2(8, 60, 90, 168, -0.1); cane2(548, 12, 632, 168, -0.1);
  cane2(212, 206, 432, 254);
  for (const s of [0, 1]) for (const [x0, a, x1, b] of [[446, 200, 526, 306], [588, 196, 636, 240], [150, 214, 198, 268]]) cane(x0, s ? SIZE - b : a, x1, s ? SIZE - a : b);
  // base paddocks: slashed and rolled for the drop
  for (const [bx, bz] of [[340, 596], [300, 44]]) m.paint(S.GRASS, (x, z) => dist(x, z, bx, bz) < 50 + noise2(x / 9, z / 9) * 12);
  m.paint(S.WATER, (x, z) => creekD(x, z) < 5.4 + 1.6 * noise2(x / 26, z / 26));
  // mill yard and siding hardstand
  m.rect(S.CONCRETE, 246, 262, 394, 378); m.rect(S.DIRT, 542, 268, 612, 372);
  m.road(tramW, 5, 'rail'); m.road(tramE, 5, 'rail'); m.road(siding, 5, 'rail'); m.road(spur, 5, 'rail');
  m.road(laneW, 6, 'dirt'); m.road(laneE, 6, 'dirt');
  m.road(back, 7);
  m.road(west, 10); m.road(east, 10); m.road(cross, 10); m.road(highway, 11);

  // ------------------------------------------------------------ sugar mill
  m.b2('shed', 262, 296, 1); m.b2('shed', 292, 268, 0); m.b2('silo', 256, 270, 0);
  m.b2('shed', 292, 341, 2); m.b2('silo', 262, 344, 1); m.b2('tank', 280, 374); m.b2('tank', 264, 374); m.b2('tank', 248, 374); m.b2('substation', 234, 340, 1);
  // ------------------------------------------------------------ township, the same either side of Mill Street
  const town = (k: BuildingKind, x: number, z: number, rot: number) => { m.b(k, x, z, rot); m.b(k, x, SIZE - z, rot === 0 ? 2 : rot === 2 ? 0 : rot); };
  for (const z of [299, 341]) m.b('pub', 90, z, 1, true); for (const z of [283, 271, 259]) for (const q of [z, SIZE - z]) m.b('shop', 92, q, 1, true);
  for (const z of [306, 294, 282]) for (const q of [z, SIZE - z]) m.b('shop', 124, q, 3, true);
  town('house2', 125, 260, 3); town('church', 144, 296, 0); m.b('hall', 170, 296, 0); m.b('hall', 170, 344, 2); town('house2', 144, 268, 0);
  /** Queenslanders on both sides of a north-south street, front stairs to the road. */
  const row = (x: number, z0: number, z1: number, gap: number, sides: number[], force: boolean) => {
    for (let z = z0 + gap / 2; z < z1; z += gap) for (const s of sides) {
      const hx = x + s * (15 + rng.range(-0.8, 0.2)), hz = z;
      if (!m.b(rng.chance(0.72) ? 'house2' : 'house', hx, hz, s > 0 ? 3 : 1, force)) continue;
      m.fence('picket', x + s * 7, z - gap * 0.44, x + s * 7, z - 2.5); m.fence('picket', x + s * 7, z + 2.5, x + s * 7, z + gap * 0.44);
      if (rng.chance(0.7)) m.tree(hx + s * 10, hz + rng.range(-7, 7), rng.int(3), 0.9);
    }
  };
  const rowN = (x: number, z0: number, z1: number, gap: number, sides: number[], force = false) => { row(x, z0, z1, gap, sides, force); row(x, SIZE - z1, SIZE - z0, gap, sides, force); };
  rowN(60, 252, 312, 20, [-1]); rowN(60, 252, 290, 19, [1], true); rowN(108, 216, 236, 20, [-1, 1], true);
  // ------------------------------------------------------------ tram siding, mirrored the same way
  town('barn', 600, 288, 1); town('barn', 506, 298, 0); town('shed', 603, 256, 0); town('house2', 516, 270, 1); town('tank', 620, 300, 0); town('barn', 454, 236, 1); town('barn', 186, 236, 1);
  // ------------------------------------------------------------ farms along the back roads
  const farm = (list: [BuildingKind, number, number, number][]) => { for (const [k, x, z, rot] of list) m.b2(k, x, z, rot); };
  farm([['house2', 120, 54, 0], ['barn', 168, 50, 0], ['shed', 70, 104, 1], ['house2', 72, 136, 1], ['house2', 116, 166, 3], ['tank', 36, 104, 0]]);
  farm([['house2', 240, 92, 2], ['house2', 262, 92, 2], ['house2', 324, 146, 3], ['barn', 324, 116, 3], ['house2', 284, 134, 1], ['barn', 196, 94, 1]]);
  farm([['house2', 418, 40, 0], ['house2', 440, 40, 0], ['shed', 472, 40, 0], ['house2', 530, 58, 3], ['house2', 526, 120, 1], ['barn', 526, 146, 1], ['house2', 404, 92, 2]]);
  farm([['house2', 338, 230, 3], ['house2', 302, 230, 1], ['house2', 412, 222, 1], ['house2', 392, 166, 0], ['house2', 470, 96, 2]]);

  // cut-and-fill pads, so nothing stands half buried on a slope; roads and creek banks keep their own levels
  const natural = m.h.slice(), W = SIZE / CELL + 1;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = i * CELL, z = j * CELL; let sum = 0, tot = 0, top = 0;
    for (const b of m.buildings) {
      const w = b.rot % 2 ? b.d : b.w, d = b.rot % 2 ? b.w : b.d, q = Math.hypot(Math.max(0, Math.abs(x - b.x) - w / 2), Math.max(0, Math.abs(z - b.z) - d / 2)); if (q > 16) continue;
      const k = smooth(16, 4, q), k2 = k * k * k; sum += k2 * heightAt(natural, b.x, b.z); tot += k2; top = Math.max(top, k);
    }
    if (tot > 0) m.h[j * W + i] += (sum / tot - m.h[j * W + i]) * top * smooth(7, 13, creekD(x, z));
  }

  // ------------------------------------------------------------ rainforest
  // One or two trunks per cell on a jittered grid: a wall to the eye, slow going for tracks, and no holes by bad luck.
  const wild = (x: number, z: number, edge: number, heavy: number) => {
    const i = cellAt(x, z); if (m.surf[i] !== S.GRASS && m.surf[i] !== S.DIRT && m.surf[i] !== S.CROP) return;
    for (const [p, w] of decks) if (near(x, z, p) < w / 2 + 5) return;
    if (near(x, z, cross) < 10 || near(x, z, back) < 8) return;
    m.surf[i] = S.GRASS;
    if (!rng.chance(heavy)) return;
    const before = m.trees.length;
    m.tree(x + rng.range(-1.9, 1.9), z + rng.range(-1.9, 1.9), edge < 0.3 ? 4 : rng.chance(0.12) ? 3 : rng.int(3), edge < 0.3 ? 1.3 : rng.chance(0.2) ? 1.5 : 1.15);
    if (m.trees.length > before && edge >= 0.3) m.treeD[i] = Math.max(m.treeD[i], 0.85);   // vines and understorey: far thicker than a stand of gums
  };
  const forest = (cx: number, cz: number, rx: number, rz: number, heavy = 0.66) => {
    for (let z = CELL / 2; z < SIZE; z += CELL) for (let x = CELL / 2; x < SIZE; x += CELL) {
      const q = Math.hypot((x - cx) / rx, (z - cz) / rz) + (noise2(x / 17, z / 17) - 0.5) * 0.5; if (q < 1) wild(x, z, clamp((1 - q) * 3, 0, 1), heavy);
    }
  };
  const forest2 = (cx: number, cz: number, rx: number, rz: number, heavy?: number) => { forest(cx, cz, rx, rz, heavy); forest(SIZE - cx, SIZE - cz, rx, rz, heavy); };
  for (const x of [22, 618]) for (const z of [218, SIZE - 218]) forest(x, z, 16, 24);   // all four, so neither flank has better cover
  forest2(158, 130, 22, 25); forest2(494, 134, 23, 24); forest2(376, 138, 16, 23); forest2(254, 126, 13, 21);
  forest2(229, 296, 11, 23); forest2(421, 298, 12, 20); forest2(24, 34, 20, 24, 0.55); forest2(622, 62, 14, 30, 0.55);
  // riparian strip, thickest on the outside of the bends
  for (let z = CELL / 2; z < SIZE; z += CELL) for (let x = CELL / 2; x < SIZE; x += CELL) {
    const d = creekD(x, z); if (d > 6 && d < 16 && noise2(Math.min(x, SIZE - x) / 21 + 3, Math.floor(d / 40)) > 0.31) wild(x, z, d > 13 ? 0.2 : 0.7, 0.55);
  }
  // hoop pines on the town verge, windbreaks on the headlands
  m.line(150, 366, 190, 366, 8, 3); m.line(150, 274, 190, 274, 8, 3);
  // belts of scrub left standing between the blocks: three trunks deep, so you hear the other side before you see it
  const belt = (x0: number, z0: number, x1: number, z1: number) => {
    const L = dist(x0, z0, x1, z1), ux = (x1 - x0) / L, uz = (z1 - z0) / L;
    for (let t = 0; t <= L; t += CELL) for (let k = -1; k <= 1; k++) { const sway = Math.sin(t / 19 + x0) * 4, x = x0 + ux * t - uz * (k * CELL + sway), z = z0 + uz * t + ux * (k * CELL + sway); if (creekD(x, z) > 8) wild(x, z, k ? 0.5 : 1, 0.82); }
  };
  const belt2 = (x0: number, z0: number, x1: number, z1: number) => { belt(x0, z0, x1, z1); belt(SIZE - x0, SIZE - z0, SIZE - x1, SIZE - z1); };
  for (const s of [0, 1]) { const f = (z: number) => (s ? SIZE - z : z); belt(470, f(252), 456, f(302)); belt(486, f(246), 520, f(240)); belt(170, f(246), 196, f(262)); }
  belt2(334, 254, 404, 244); belt2(310, 92, 312, 150); belt2(422, 92, 420, 130);

  // ------------------------------------------------------------ furniture
  const prop = (k: Prop['k'], x: number, z: number, r = 0) => { m.props.push({ k, x, z, r, s: 1 }); };
  const prop2 = (k: Prop['k'], x: number, z: number, r = 0) => { prop(k, x, z, r); prop(k, SIZE - x, SIZE - z, r + Math.PI); };
  const along = (pts: P[], off: number, step: number, k: Prop['k'], ok: (x: number, z: number) => boolean = () => true) => {
    let left = step / 2; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = dist(ax, az, bx, bz); for (; left < L; left += step) { const t = left / L, x = ax + (bx - ax) * t - (bz - az) / L * off, z = az + (bz - az) * t + (bx - ax) / L * off; if (!m.taken[cellAt(x, z)] && ok(x, z)) prop(k, x, z, Math.atan2(bx - ax, bz - az)); } left -= L; }
  };
  const dryLand = (x: number, z: number) => creekD(x, z) > 9 && ![S.ASPHALT, S.BALLAST].some(s => m.surf[cellAt(x, z)] === s);
  along(highway, 8.5, 36, 'pole', dryLand); along(west, 8, 38, 'pole', dryLand); along(east, 8, 38, 'pole', dryLand); along(cross, -7.5, 34, 'light', (x, z) => dryLand(x, z) && x > 80 && x < 580);
  // cane bins waiting for the tippler, and a rake of them on the siding
  const rake = (pts: P[], from: number, n: number) => { let at = from, i = 1, acc = 0; for (let k = 0; k < n && i < pts.length;) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = dist(ax, az, bx, bz); if (at > acc + L) { acc += L; i++; continue; } const t = (at - acc) / L; prop('wagon', ax + (bx - ax) * t, az + (bz - az) * t, Math.atan2(bx - ax, bz - az)); at += 13; k++; } };
  rake(tramW, 8, 4); rake(tramE, 8, 4); rake(spur, 6, 3); rake(flip(spur).map(([x, z]): P => [SIZE - x, z]), 6, 2);
  for (const [x, z, r] of [[276, 316 - 9, 1.57], [306, 284, 0], [250, 316, 0], [280, 356, 1.57], [252, 356, 1.6]]) prop2('container', x, z, r);
  prop2('sign', 312, 306, 0); prop('sign', 72, 312, 1.57); prop('sign', 116, 226, 0); prop('sign', 116, 414, Math.PI); prop('sign', 524, 312, 1.57);
  for (const [x, z, r] of [[102, 292, 0.05], [114, 330, 3.1], [102, 366, 0], [114, 262, 3.2], [150, 325, 1.5], [82, 316, 1.6]]) prop(rng.chance(0.5) ? 'ute' : 'car', x, z, r);
  for (const [x, z, r] of [[552, 280, 0.4], [552, 362, 2.7], [596, 332, 1.2]]) prop('ute', x, z, r);
  prop('caravan', 134, 276, 0.3); prop('caravan', 134, 366, 2.8); for (const z of [284, 296, 344, 356]) prop('bin', 116, z, -1.57);
  prop2('ute', 312, 90, 0.1); prop2('ute', 206, 158, 0.05); prop2('pump', 418, 184, 0.4); prop2('pump', 176, 184, 2);
  // white timber rails on every bridge
  for (const [pts, w] of decks) for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = 4; for (let k = 0; k < n; k++) { const q = (t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], p0 = q(k / n), p1 = q((k + 1) / n); if (creekD((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2) > 11) continue; const L = dist(a[0], a[1], b[0], b[1]), nx = -(b[1] - a[1]) / L * (w / 2 + 0.5), nz = (b[0] - a[0]) / L * (w / 2 + 0.5); for (const s of [-1, 1]) m.fence('picket', p0[0] + nx * s, p0[1] + nz * s, p1[0] + nx * s, p1[1] + nz * s); } }
  for (const [a, b, c, d] of [[122, 186, 122, 90], [434, 86, 434, 170], [310, 86, 416, 86]]) { m.fence('wire', a, b, c, d); m.fence('wire', SIZE - a, SIZE - b, SIZE - c, SIZE - d); }

  return m.done({ id: 'monsoon', name: 'Monsoon', place: 'Tropical Queensland', blurb: 'Cane, rainforest and two creeks in flood. Short sight lines, soft ground, and it has been raining since Tuesday.',
    points: [
      { name: 'Township', short: 'TOWN', circles: [{ x: 108, z: C - 34, r: 14 }, { x: 108, z: C + 34, r: 14 }] },
      { name: 'Sugar Mill', short: 'MILL', circles: [{ x: 292, z: 298, r: 15 }, { x: 348, z: 342, r: 15 }] },
      { name: 'Tram Siding', short: 'SIDING', circles: [{ x: 554, z: C - 32, r: 15 }, { x: 554, z: C + 32, r: 15 }] },
    ],
    bases: [{ x: 340, z: 596, r: 62 }, { x: 300, z: 44, r: 62 }],
    env: { time: 'day', sunAz: 2.0, sunEl: 0.5, wind: [1.1, -0.6], dry: 0.05, weather: 'storm', rainAt: 0 } });
}
