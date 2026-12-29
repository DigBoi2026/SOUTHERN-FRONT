import { CELL, N, SIZE, setGrid, Rng, clamp, fbm, idx, smooth, cellOf, dist } from './core';

export const S = { GRASS: 0, DIRT: 1, ASPHALT: 2, CONCRETE: 3, WATER: 4, CROP: 5, SAND: 6, BALLAST: 7, LAWN: 8 } as const;

export type BuildingKind = 'house' | 'house2' | 'shop' | 'pub' | 'shed' | 'servo' | 'school' | 'station' | 'pavilion' | 'church' | 'flats' | 'office' | 'hall' | 'silo' | 'barn' | 'substation' | 'tank' | 'brewery' | 'chippy' | 'stadium' | 'gym' | 'club' | 'copse' | 'bendingo' | 'commonwelf' | 'bigsnag';
/** Things infantry can hold that are not buildings: a thick stand of trees. No bricks, glass, people or power in it, and it burns. */
export const wood = (k: BuildingKind) => k === 'copse';
interface KindInfo { name: string; w: number; d: number; h: number; hp: number; cap: number; fuel: number; }
export const KINDS: Record<BuildingKind, KindInfo> = {
  house:      { name: 'Brick veneer house', w: 15, d: 11, h: 5.5, hp: 620, cap: 1, fuel: 1 },
  copse:      { name: 'Stand of gums', w: 20, d: 16, h: 7, hp: 520, cap: 2, fuel: 2 },
  house2:     { name: 'Two-storey house', w: 13, d: 11, h: 8.5, hp: 760, cap: 2, fuel: 1 },
  shop:       { name: 'Shop', w: 11, d: 14, h: 6, hp: 800, cap: 1, fuel: 0.7 },
  pub:        { name: 'Railway Hotel', w: 20, d: 15, h: 10, hp: 1300, cap: 3, fuel: 1 },
  shed:       { name: 'Industrial shed', w: 26, d: 18, h: 8, hp: 1300, cap: 2, fuel: 0.4 },
  servo:      { name: 'Service station', w: 18, d: 12, h: 6, hp: 560, cap: 1, fuel: 2 },
  school:     { name: 'Primary school', w: 38, d: 12, h: 6, hp: 1500, cap: 3, fuel: 0.8 },
  station:    { name: 'Railway station', w: 30, d: 8, h: 6, hp: 1000, cap: 2, fuel: 0.7 },
  pavilion:   { name: 'Cricket pavilion', w: 18, d: 9, h: 6, hp: 700, cap: 2, fuel: 1 },
  church:     { name: 'Bluestone church', w: 11, d: 22, h: 12, hp: 1400, cap: 2, fuel: 0.5 },
  flats:      { name: 'Walk-up flats', w: 17, d: 15, h: 12, hp: 1700, cap: 3, fuel: 0.6 },
  office:     { name: 'Office block', w: 20, d: 18, h: 21, hp: 2400, cap: 4, fuel: 0.4 },
  hall:       { name: 'Town hall', w: 26, d: 20, h: 13, hp: 2200, cap: 4, fuel: 0.5 },
  silo:       { name: 'Grain silos', w: 26, d: 9, h: 24, hp: 2000, cap: 1, fuel: 0.3 },
  barn:       { name: 'Shearing shed', w: 22, d: 13, h: 7, hp: 760, cap: 2, fuel: 1.4 },
  substation: { name: 'Power substation', w: 18, d: 14, h: 5, hp: 900, cap: 0, fuel: 1 },
  tank:       { name: 'Water tank', w: 8, d: 8, h: 11, hp: 500, cap: 0, fuel: 0 },
  brewery:    { name: 'Brewery', w: 44, d: 22, h: 12, hp: 3000, cap: 4, fuel: 0.6 },
  chippy:     { name: 'The Golden Batter', w: 30, d: 18, h: 6, hp: 1100, cap: 2, fuel: 1.6 },
  stadium:    { name: 'Tigersnakes grandstand', w: 44, d: 20, h: 10, hp: 2400, cap: 4, fuel: 0.6 },
  gym:        { name: 'Tigersnakes gym', w: 32, d: 18, h: 8, hp: 1900, cap: 3, fuel: 0.5 },
  club:       { name: 'Tarrin Park Country Club', w: 37, d: 18, h: 8, hp: 1700, cap: 3, fuel: 0.9 },
  bendingo:   { name: 'Ben-Dingo Bank', w: 20, d: 18, h: 23, hp: 2600, cap: 4, fuel: 0.4 },
  commonwelf: { name: 'Common Welf Bank', w: 20, d: 18, h: 23, hp: 2600, cap: 4, fuel: 0.4 },
  bigsnag:    { name: 'The Big Snag', w: 8, d: 8, h: 12, hp: 900, cap: 0, fuel: 0.3 },
};
/** A point's name cut down for running text and tight places, where the full one will not fit or will not read. */
const BRIEF: Record<string, string> = {};
export const brief = (name: string) => BRIEF[name] ?? name;
export interface BuildingSpec { x: number; z: number; w: number; d: number; h: number; rot: number; kind: BuildingKind; seed: number; }
export interface TreeSpec { x: number; z: number; s: number; r: number; k: number; }   // k: 0-2 gums, 3 cypress, 4 scrub
export interface Road { pts: [number, number][]; w: number; kind: 'asphalt' | 'dirt' | 'rail'; }
export interface Prop { x: number; z: number; r: number; k: 'ute' | 'caravan' | 'car' | 'pole' | 'light' | 'goal' | 'bin' | 'sign' | 'bale' | 'container' | 'pump' | 'wagon' | (string & {}) /* any model key, e.g. one exported by a d-<map>.ts dressing file */; s?: number; }
export interface Fence { x0: number; z0: number; x1: number; z1: number; k: 'colorbond' | 'wire' | 'picket' | 'brick'; }
export interface PointSpec { name: string; short: string; circles: { x: number; z: number; r: number }[]; }
export interface Env { time: 'day' | 'dusk' | 'night' | 'desert'; sunAz: number; sunEl: number; wind: [number, number]; dry: number; weather: 'clear' | 'storm' | 'dust' | 'smoke'; rainAt?: number; }
export interface MapData {
  /** cells per side */ n: number;
  id: string; name: string; place: string; blurb: string;
  h: Float32Array; surf: Uint8Array; treeD: Float32Array;
  buildings: BuildingSpec[]; trees: TreeSpec[]; roads: Road[]; props: Prop[]; fences: Fence[];
  points: PointSpec[]; bases: [{ x: number; z: number; r: number }, { x: number; z: number; r: number }]; env: Env; /** who holds each point at the start */ owners?: (-1 | 0 | 1)[]; /** named streets and places, for signs and the big map */ places?: { name: string; x: number; z: number; k: 'street' | 'place' | 'hill' | 'water' }[]; oval?: { x: number; z: number; rx: number; rz: number };
}

export class MB {
  rng: Rng;
  h: Float32Array; surf: Uint8Array; treeD: Float32Array; taken: Uint8Array;
  buildings: BuildingSpec[] = []; trees: TreeSpec[] = []; roads: Road[] = []; props: Prop[] = []; fences: Fence[] = [];
  /** n is cells per side: 160 for a small map, 512 for a big one. */
  constructor(seed: number, n = 160) { setGrid(n); this.rng = new Rng(seed); this.h = new Float32Array((N + 1) * (N + 1)); this.surf = new Uint8Array(N * N); this.treeD = new Float32Array(N * N); this.taken = new Uint8Array(N * N); }
  terrain(f: (x: number, z: number) => number) { for (let z = 0; z <= N; z++) for (let x = 0; x <= N; x++) this.h[z * (N + 1) + x] = f(x * CELL, z * CELL); }
  fill(s: number) { this.surf.fill(s); }
  paint(s: number, test: (x: number, z: number) => boolean) { for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (test((x + 0.5) * CELL, (z + 0.5) * CELL)) this.surf[idx(x, z)] = s; }
  rect(s: number, x0: number, z0: number, x1: number, z1: number) { this.paint(s, (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1); }
  road(pts: [number, number][], w: number, kind: Road['kind'] = 'asphalt') {
    this.roads.push({ pts, w, kind });
    const s = kind === 'asphalt' ? S.ASPHALT : kind === 'dirt' ? S.DIRT : S.BALLAST;
    const R = w / 2 + 0.6; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; for (let z = cellOf(Math.min(a[1], b[1]) - R); z <= cellOf(Math.max(a[1], b[1]) + R); z++) for (let x = cellOf(Math.min(a[0], b[0]) - R); x <= cellOf(Math.max(a[0], b[0]) + R); x++) if (segDist((x + 0.5) * CELL, (z + 0.5) * CELL, a, b) < R) this.surf[idx(x, z)] = s; }
  }
  clear(x: number, z: number, w: number, d: number, pad: number): boolean {
    for (let cz = cellOf(z - d / 2 - pad); cz <= cellOf(z + d / 2 + pad); cz++) for (let cx = cellOf(x - w / 2 - pad); cx <= cellOf(x + w / 2 + pad); cx++) {
      const i = idx(cx, cz), s = this.surf[i];
      if (this.taken[i] || s === S.ASPHALT || s === S.WATER || s === S.BALLAST) return false;
    }
    return true;
  }
  b(kind: BuildingKind, x: number, z: number, rot = 0, force = false): boolean {
    const k = KINDS[kind], w = rot % 2 ? k.d : k.w, d = rot % 2 ? k.w : k.d;
    if (x - w / 2 < 6 || z - d / 2 < 6 || x + w / 2 > SIZE - 6 || z + d / 2 > SIZE - 6) return false;
    if (!force && !this.clear(x, z, w, d, 1)) return false;
    for (let cz = cellOf(z - d / 2 - 1); cz <= cellOf(z + d / 2 + 1); cz++) for (let cx = cellOf(x - w / 2 - 1); cx <= cellOf(x + w / 2 + 1); cx++) this.taken[idx(cx, cz)] = 1;
    this.buildings.push({ x, z, w: k.w, d: k.d, h: k.h, rot, kind, seed: this.rng.int(1e9) });
    return true;
  }
  /** Same thing for both sides, rotated 180 degrees about the middle. Keeps maps fair. */
  b2(kind: BuildingKind, x: number, z: number, rot = 0) { this.b(kind, x, z, rot); this.b(kind, SIZE - x, SIZE - z, (rot + 2) % 4); }
  tree(x: number, z: number, k: number, s = 1) {
    if (x < 2 || z < 2 || x > SIZE - 2 || z > SIZE - 2) return;
    const i = idx(cellOf(x), cellOf(z)), sf = this.surf[i];
    if (this.taken[i] || sf === S.ASPHALT || sf === S.WATER || sf === S.BALLAST || sf === S.LAWN) return;
    this.trees.push({ x, z, k, s: s * this.rng.range(0.8, 1.25), r: this.rng.range(0, 6.28) });
    this.treeD[i] = Math.min(1, this.treeD[i] + (k === 4 ? 0.3 : 0.5));
  }
  grove(x: number, z: number, r: number, n: number, k = -1) { for (let i = 0; i < n; i++) { const a = this.rng.range(0, 6.28), d = r * Math.sqrt(this.rng.next()); this.tree(x + Math.cos(a) * d, z + Math.sin(a) * d, k < 0 ? this.rng.int(3) : k); } }
  grove2(x: number, z: number, r: number, n: number, k = -1) { this.grove(x, z, r, n, k); this.grove(SIZE - x, SIZE - z, r, n, k); }
  line(x0: number, z0: number, x1: number, z1: number, step: number, k: number) { const L = dist(x0, z0, x1, z1), n = Math.floor(L / step); for (let i = 0; i <= n; i++) { const t = i / Math.max(1, n); this.tree(x0 + (x1 - x0) * t + this.rng.range(-1, 1), z0 + (z1 - z0) * t + this.rng.range(-1, 1), k); } }
  scatter(n: number, k = -1) { for (let i = 0; i < n; i++) this.tree(this.rng.range(4, SIZE - 4), this.rng.range(4, SIZE - 4), k < 0 ? this.rng.int(3) : k); }
  prop(k: Prop['k'], x: number, z: number, r = 0) { this.props.push({ k, x, z, r, s: this.rng.next() }); }
  fence(k: Fence['k'], x0: number, z0: number, x1: number, z1: number) { this.fences.push({ k, x0, z0, x1, z1 }); }
  /** Houses along both sides of a street, with fences, cars and street trees. */
  street(x0: number, z0: number, x1: number, z1: number, gap: number, kinds: BuildingKind[], setback = 15) {
    const L = dist(x0, z0, x1, z1), ux = (x1 - x0) / L, uz = (z1 - z0) / L, horiz = Math.abs(ux) > Math.abs(uz);
    for (let t = gap / 2; t < L; t += gap) for (const side of [-1, 1]) {
      const jx = this.rng.range(-1, 1), k = this.rng.pick(kinds), sb = setback + this.rng.range(-1, 1.5);
      const x = x0 + ux * (t + jx) - uz * side * sb, z = z0 + uz * (t + jx) + ux * side * sb;
      const rot = horiz ? (side > 0 ? 2 : 0) : side > 0 ? 3 : 1;   // front door faces the street
      if (this.b(k, x, z, rot)) {
        if (this.rng.chance(0.4)) this.prop(this.rng.pick(['ute', 'car', 'car', 'caravan'] as Prop['k'][]), x0 + ux * (t + gap * 0.42) - uz * side * (setback - 5), z0 + uz * (t + gap * 0.42) + ux * side * (setback - 5), horiz ? 0 : Math.PI / 2);
        const bx = x - uz * side * 10, bz = z + ux * side * 10;
        this.fence('colorbond', bx - ux * gap * 0.46, bz - uz * gap * 0.46, bx + ux * gap * 0.46, bz + uz * gap * 0.46);
        if (this.rng.chance(0.6)) this.tree(bx + ux * this.rng.range(-8, 8) + uz * side * 3, bz + uz * this.rng.range(-8, 8) - ux * side * 3, this.rng.int(3), 0.85);
      }
    }
  }
  poles(x0: number, z0: number, x1: number, z1: number, step: number, k: 'pole' | 'light' = 'pole') { const L = dist(x0, z0, x1, z1), n = Math.floor(L / step), a = Math.atan2(x1 - x0, z1 - z0); for (let i = 0; i <= n; i++) this.prop(k, x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, a); }
  done(m: Pick<MapData, 'id' | 'name' | 'place' | 'blurb' | 'points' | 'bases' | 'env' | 'oval' | 'owners' | 'places'>): MapData {
    for (const p of m.points) for (const c of p.circles) this.trees = this.trees.filter(t => dist(t.x, t.z, c.x, c.z) > 5);
    return { ...m, n: N, h: this.h, surf: this.surf, treeD: this.treeD, buildings: this.buildings, trees: this.trees, roads: this.roads, props: this.props, fences: this.fences };
  }
}
export function segDist(x: number, z: number, a: [number, number], b: [number, number]) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
export const hill = (x: number, z: number, cx: number, cz: number, r: number, h: number) => h * smooth(1, 0, dist(x, z, cx, cz) / r);
export const hill2 = (x: number, z: number, cx: number, cz: number, r: number, h: number) => hill(x, z, cx, cz, r, h) + hill(x, z, SIZE - cx, SIZE - cz, r, h);
/** Rotationally symmetric noise so neither side gets better ground. */
export const symNoise = (x: number, z: number, sc: number) => (fbm(x / sc + 9, z / sc + 9, 3) + fbm((SIZE - x) / sc + 9, (SIZE - z) / sc + 9, 3)) / 2 - 0.5;
const C = SIZE / 2;

function outerEast(): MapData {
  const m = new MB(3137);
  m.fill(S.GRASS);
  const creek = (z: number) => 34 + Math.sin(z / 55) * 9;
  m.terrain((x, z) => symNoise(x, z, 150) * 14 + hill2(x, z, 236, 128, 74, 17) - 2.6 * smooth(13, 3, Math.abs(x - creek(z))) + 6);
  m.paint(S.WATER, (x, z) => Math.abs(x - creek(z)) < 5);
  const oval = { x: 132, z: C, rx: 44, rz: 56 };
  m.paint(S.LAWN, (x, z) => ((x - oval.x) / oval.rx) ** 2 + ((z - oval.z) / oval.rz) ** 2 < 1);
  m.paint(S.DIRT, (x, z) => dist(x, z, 82, 84) < 40 || dist(x, z, SIZE - 82, SIZE - 84) < 40);
  // streets
  m.road([[C, 0], [C, SIZE]], 13); m.road([[196, C], [SIZE, C]], 13);
  m.road([[70, 214], [560, 214]], 9); m.road([[80, 426], [570, 426]], 9);
  m.road([[200, 214], [200, 426]], 9); m.road([[440, 214], [440, 426]], 9);
  m.road([[C, 96], [470, 96], [470, 214]], 9); m.road([[C, 544], [170, 544], [170, 426]], 9);
  m.road([[560, 214], [560, 426]], 9);
  m.road([[590, 0], [590, SIZE]], 8, 'rail');
  const ring: [number, number][] = []; for (let i = 0; i <= 20; i++) ring.push([C + Math.cos(i / 20 * 6.2832) * 17, C + Math.sin(i / 20 * 6.2832) * 17]);
  m.road(ring, 11);
  m.rect(S.CONCRETE, 455, 236, 548, 306); m.rect(S.CONCRETE, 455, 334, 548, 404);
  // shopping strip either side of the roundabout
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { m.b('shop', C + s * (38 + i * 11.6), C - 16.5, 0, true); m.b('shop', C + s * (38 + i * 11.6), C + 16.5, 2, true); }
  m.b2('pub', C - 24, C - 33, 1); m.b2('servo', C + 27, C - 38, 3);
  // industrial estate and station
  m.b2('shed', 480, 254, 0); m.b('shed', 526, 254, 1); m.b('shed', 480, 386, 2); m.b('shed', 526, 386, 1); m.b('shed', 500, 290, 0); m.b('shed', 500, 350, 2);
  m.b('station', 576, C - 30, 1, true); m.b('station', 576, C + 30, 1, true); m.b('substation', 530, 200, 0);
  m.b('pavilion', 182, C - 24, 3, true); m.b('pavilion', 182, C + 24, 3, true);
  m.b2('school', 250, 244, 0); m.b2('church', 412, 184, 0);
  // houses
  const H: BuildingKind[] = ['house', 'house', 'house', 'house2'];
  m.street(80, 214, 556, 214, 23, H); m.street(84, 426, 560, 426, 23, H);
  m.street(330, 96, 462, 96, 23, H); m.street(178, 544, 310, 544, 23, H);
  m.street(C, 110, C, 200, 23, H, 17); m.street(C, 440, C, 530, 23, H, 17);
  m.street(200, 230, 200, 296, 22, H); m.street(200, 344, 200, 410, 22, H); m.street(440, 230, 440, 296, 22, H); m.street(440, 344, 440, 410, 22, H);
  m.poles(C + 9, 10, C + 9, 290, 34); m.poles(C - 9, 350, C - 9, 630, 34); m.poles(90, 220, 550, 220, 38); m.poles(90, 420, 550, 420, 38); m.poles(350, C + 8, 540, C + 8, 30, 'light'); m.poles(210, C - 8, 296, C - 8, 28, 'light');
  for (const [x, r] of [[C - 60, 0.1], [C + 55, 3.1], [C + 92, 0], [C - 88, 3.2]]) m.prop('car', x, C + (r > 1 ? -4 : 4), Math.PI / 2 + r);
  m.prop('goal', oval.x, oval.z - 51); m.prop('goal', oval.x, oval.z + 51, Math.PI);
  for (let i = 0; i < 9; i++) { m.prop('container', 462 + m.rng.range(0, 80), 306 + m.rng.range(-3, 3), 1.57); m.prop('container', 462 + m.rng.range(0, 80), 335 + m.rng.range(-3, 3), 1.57); }
  for (let i = 0; i < 6; i++) { m.prop('wagon', 590, 90 + i * 15); m.prop('wagon', 590, 550 - i * 15); }
  m.grove2(236, 128, 60, 100); m.grove2(500, 130, 34, 34); m.grove2(104, 176, 24, 22); m.grove2(400, 268, 16, 12);
  for (let i = 0; i < 80; i++) { const z = m.rng.range(5, 635); m.tree(creek(z) + m.rng.pick([-1, 1]) * m.rng.range(9, 20), z, m.rng.int(3)); }
  for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283; m.tree(oval.x + Math.cos(a) * (oval.rx + 6), oval.z + Math.sin(a) * (oval.rz + 6), i % 3, 1.1); }
  m.line(612, 10, 612, 630, 11, 1); m.scatter(120);
  return m.done({ id: 'outereast', name: 'The Outer East', place: 'Outer Melbourne, Victoria', blurb: 'Brick veneer, a footy oval and a shopping strip. Infantry country with one big hole in it.', oval,
    points: [
      { name: 'Footy Oval', short: 'OVAL', circles: [{ x: 108, z: C - 12, r: 15 }, { x: 156, z: C - 12, r: 15 }] },
      { name: 'Shopping Strip', short: 'SHOPS', circles: [{ x: C - 40, z: C, r: 14 }, { x: C + 40, z: C, r: 14 }] },
      { name: 'Industrial Estate', short: 'ESTATE', circles: [{ x: 474, z: C - 8, r: 14 }, { x: 536, z: C + 8, r: 14 }] },
    ],
    bases: [{ x: C + 6, z: 596, r: 62 }, { x: C - 6, z: 44, r: 62 }],
    env: { time: 'day', sunAz: 2.3, sunEl: 0.72, wind: [0.8, 0.3], dry: 0.45, weather: 'clear', rainAt: 640 } });
}

function harvest(): MapData {
  const m = new MB(8821);
  m.fill(S.GRASS);
  m.terrain((x, z) => symNoise(x, z, 210) * 22 + hill2(x, z, 214, 190, 95, 9) + hill2(x, z, 560, 210, 70, 8) + 6);
  for (const [x0, z0, x1, z1] of [[70, 120, 200, 250], [360, 96, 520, 236], [400, 270, 480, 372], [230, 250, 284, 372]]) { m.rect(S.CROP, x0, z0, x1, z1); m.rect(S.CROP, SIZE - x1, SIZE - z1, SIZE - x0, SIZE - z0); }
  m.paint(S.WATER, (x, z) => dist(x, z, 250, 214) < 13 || dist(x, z, SIZE - 250, SIZE - 214) < 13);
  m.road([[0, C], [SIZE, C]], 11); m.road([[C, 0], [C + 6, 180], [C, C], [C - 6, 460], [C, SIZE]], 9);
  m.road([[120, C], [120, 80], [C, 70]], 6, 'dirt'); m.road([[520, C], [520, 560], [C, 570]], 6, 'dirt');
  m.road([[0, 292], [SIZE, 292]], 7, 'rail');
  m.b('silo', C - 2, 274, 0, true); m.b('silo', C + 34, 274, 0, true); m.b('shed', C - 40, C + 24, 2); m.b('shed', C + 42, C + 26, 2); m.b('station', C - 44, 306, 0, true); m.b2('shop', C + 76, C - 14, 0); m.b('pub', C + 22, C + 24, 2); m.b('tank', C + 60, 302);
  m.b('house', 118, C - 26, 0); m.b('house', 156, C + 26, 2); m.b('barn', 92, C + 30, 1); m.b('barn', 158, C - 40, 0); m.b('tank', 98, C - 40); m.b('shed', 126, C + 52, 0);
  m.b('barn', 500, C + 28, 2); m.b('barn', 552, C - 48, 0); m.b('shed', 510, C - 50, 1); m.b('house', 560, C + 28, 2); m.b('house2', 534, C + 54, 1); m.b('tank', 580, C + 48);
  m.b2('house', 214, 150, 0); m.b2('barn', 242, 134, 1); m.b2('house', 428, 74, 0); m.b2('shed', 470, 62, 0); m.b2('house2', 96, 96, 1);
  m.line(204, 100, 204, 262, 7, 3); m.line(SIZE - 204, SIZE - 100, SIZE - 204, SIZE - 262, 7, 3); m.line(356, 94, 356, 240, 7, 3); m.line(SIZE - 356, SIZE - 94, SIZE - 356, SIZE - 240, 7, 3);
  m.line(66, 256, 190, 256, 8, 1); m.line(574, 384, 450, 384, 8, 1); m.line(360, 90, 520, 90, 9, 0); m.line(280, 550, 120, 550, 9, 0);
  m.grove2(214, 190, 40, 48); m.grove2(560, 210, 42, 52); m.grove2(590, 90, 40, 46); m.grove2(60, 60, 36, 34); m.grove2(290, 214, 16, 12); m.grove2(398, 254, 14, 10);
  for (let i = 0; i < 34; i++) { const x = m.rng.range(80, 190), z = m.rng.range(130, 240); m.prop('bale', x, z, m.rng.range(0, 3)); m.prop('bale', SIZE - x, SIZE - z, m.rng.range(0, 3)); }
  for (const z of [118, 252, 388, 522]) m.fence('wire', 66, z, 574, z); for (const x of [68, 206, 354, 434, 572]) m.fence('wire', x, 100, x, 540);
  m.poles(10, C - 9, 630, C - 9, 42); m.prop('ute', 130, C + 12, 1.4); m.prop('ute', 520, C - 12, 1.8); m.prop('wagon', C - 90, 292, 1.57); m.prop('wagon', C - 75, 292, 1.57); m.prop('wagon', C + 84, 292, 1.57);
  m.scatter(90);
  return m.done({ id: 'harvest', name: 'Harvest', place: 'Wimmera, Western Victoria', blurb: 'Ripe wheat, long sight lines and a hot northerly. Armour country, until it catches fire.',
    points: [
      { name: 'Homestead', short: 'FARM', circles: [{ x: 134, z: C - 44, r: 15 }, { x: 122, z: C + 24, r: 14 }] },
      { name: 'Grain Silos', short: 'SILOS', circles: [{ x: C - 18, z: C - 14, r: 15 }, { x: C + 20, z: C + 44, r: 15 }] },
      { name: 'Shearing Sheds', short: 'SHEDS', circles: [{ x: 530, z: C - 40, r: 15 }, { x: 528, z: C + 28, r: 14 }] },
    ],
    bases: [{ x: C - 20, z: 598, r: 62 }, { x: C + 20, z: 42, r: 62 }],
    env: { time: 'dusk', sunAz: -1.15, sunEl: 0.27, wind: [1.5, 0.5], dry: 0.95, weather: 'smoke' } });
}

function lastLight(): MapData {
  const m = new MB(5150);
  m.fill(S.GRASS);
  m.terrain((x, z) => symNoise(x, z, 200) * 9 + 5);
  m.rect(S.CONCRETE, 100, 176, 540, 464);
  for (const x of [96, 208, 432, 544]) m.road([[x, 60], [x, 580]], 11);
  m.road([[C, 0], [C, SIZE]], 14); for (const z of [176, 464]) m.road([[40, z], [600, z]], 11);
  m.road([[0, C], [SIZE, C]], 14); m.road([[96, 248], [544, 248]], 9); m.road([[96, 392], [544, 392]], 9);
  m.rect(S.LAWN, C - 34, C + 12, C + 34, C + 60); m.rect(S.LAWN, C - 34, C - 60, C + 34, C - 12);
  m.b('hall', C - 60, C - 26, 1, true); m.b('hall', C + 60, C + 26, 3, true);
  const block = (x: number, z: number, k: BuildingKind, r: number) => m.b2(k, x, z, r);
  block(C - 62, C + 30, 'office', 1); block(262, 212, 'office', 0); block(294, 212, 'flats', 0); block(236, 212, 'shop', 0);
  block(356, 212, 'flats', 0); block(394, 210, 'office', 0); block(120, 212, 'flats', 0); block(152, 212, 'shed', 0); block(184, 212, 'shop', 0);
  block(460, 212, 'flats', 0); block(490, 212, 'house2', 0); block(516, 212, 'house2', 0);
  block(120, 272, 'shed', 1); block(178, 272, 'flats', 0); block(462, 270, 'pub', 0); block(520, 272, 'flats', 0);
  block(236, 270, 'shop', 0); block(248, 300, 'shop', 1); block(390, 270, 'shop', 0); block(408, 296, 'shop', 1);
  m.b('substation', 150, C - 30, 0); m.b('substation', 168, C + 34, 2); m.b('station', 500, C - 36, 0); m.b('shed', 486, C + 38, 2);
  const H: BuildingKind[] = ['house', 'house2', 'flats'];
  m.street(110, 176, 530, 176, 24, H); m.street(110, 464, 530, 464, 24, H); m.street(96, 80, 96, 164, 24, H); m.street(544, 476, 544, 564, 24, H); m.street(432, 80, 432, 160, 24, H); m.street(208, 480, 208, 560, 24, H); m.street(544, 80, 544, 160, 24, H); m.street(96, 480, 96, 560, 24, H);
  m.b2('church', 262, 140, 0); m.b2('servo', 372, 136, 2);
  for (const z of [168, 240, 312, 384, 456]) m.poles(60, z, 590, z, 36, 'light'); m.poles(C + 10, 20, C + 10, 620, 34, 'light');
  for (let i = 0; i < 46; i++) { const v = m.rng.chance(0.5), l = m.rng.pick(v ? [96, 208, 432, 544] : [176, 248, 392, 464]), t = m.rng.range(110, 530); m.prop(m.rng.pick(['car', 'car', 'ute']), v ? l + 4 : t, v ? t : l + 3.5, v ? 0 : 1.57); }
  for (let i = 0; i < 26; i++) { m.tree(C - 30 + m.rng.range(0, 60), C + 16 + m.rng.range(0, 40), m.rng.int(3)); }
  { const t = m.trees.slice(-26); for (const q of t) m.tree(SIZE - q.x, SIZE - q.z, q.k); }
  m.grove2(60, 100, 34, 36); m.grove2(270, 90, 30, 24); m.grove2(590, 110, 30, 28); m.scatter(170);
  return m.done({ id: 'lastlight', name: 'Last Light', place: 'Regional city, New South Wales', blurb: 'Night fighting in the CBD with a storm coming in. Hold the substation or lose the lights.',
    points: [
      { name: 'Power Substation', short: 'POWER', circles: [{ x: 128, z: C - 26, r: 14 }, { x: 190, z: C + 28, r: 14 }] },
      { name: 'Town Hall', short: 'HALL', circles: [{ x: C - 18, z: C - 34, r: 15 }, { x: C + 18, z: C + 34, r: 15 }] },
      { name: 'Rail Yard', short: 'YARD', circles: [{ x: 458, z: C + 28, r: 14 }, { x: 522, z: C - 18, r: 14 }] },
    ],
    bases: [{ x: C + 20, z: 598, r: 62 }, { x: C - 20, z: 42, r: 62 }],
    env: { time: 'night', sunAz: 0.8, sunEl: 0.62, wind: [0.6, 0.9], dry: 0.15, weather: 'storm', rainAt: 60 } });
}

function ironCountry(): MapData {
  const m = new MB(9004);
  m.fill(S.SAND);
  m.terrain((x, z) => symNoise(x, z, 130) * 16 + hill2(x, z, 222, 196, 70, 24) + hill2(x, z, 566, 176, 78, 26) - hill(x, z, C, C, 120, 9) + 14);
  m.paint(S.DIRT, (x, z) => dist(x, z, C, C) < 74 || Math.abs(symNoise(x, z, 60)) < 0.02);
  m.road([[0, 250], [180, 268], [C, C], [460, 372], [SIZE, 390]], 11, 'dirt'); m.road([[C, 0], [C + 34, 150], [C, C], [C - 34, 490], [C, SIZE]], 10); m.road([[120, 70], [96, 220], [130, 420], [70, 600]], 8, 'dirt'); m.road([[520, 570], [544, 420], [510, 220], [570, 40]], 8, 'dirt');
  m.road([[0, 356], [240, 366], [280, 420], [240, SIZE]], 7, 'rail');
  m.b('shed', C - 36, C - 34, 0); m.b('shed', C + 36, C + 34, 2); m.b('silo', C + 40, C - 26, 1); m.b('silo', C - 40, C + 26, 1); m.b('tank', C - 4, C - 46); m.b('tank', C + 4, C + 46);
  m.b('shed', 92, C - 34, 1); m.b('barn', 140, C - 26, 0); m.b('shed', 98, C + 32, 0); m.b('house', 138, C + 34, 2); m.b('tank', 116, C - 6);
  m.b('shed', 548, C + 34, 1); m.b('barn', 500, C + 26, 2); m.b('shed', 542, C - 32, 0); m.b('house', 502, C - 34, 0); m.b('tank', 524, C + 6);
  m.b2('house', 384, 130, 3); m.b2('house', 384, 156, 3); m.b2('house2', 326, 160, 1); m.b2('pub', 316, 126, 1); m.b2('servo', 390, 184, 3); m.b2('shed', 150, 130, 0); m.b2('barn', 450, 230, 1); m.b2('substation', 280, 250);
  for (let i = 0; i < 30; i++) { m.prop('container', C + m.rng.range(-60, 60), C + m.rng.range(-60, 60), m.rng.pick([0, 1.57])); }
  for (let i = 0; i < 9; i++) m.prop('wagon', 20 + i * 15, 357 + i, 1.52);
  m.grove2(222, 196, 60, 55, 4); m.grove2(566, 176, 60, 55, 4); m.grove2(430, 300, 22, 16, 4); m.grove2(180, 90, 30, 18); m.grove2(470, 80, 30, 16); m.grove2(270, 300, 14, 9);
  m.scatter(420, 4); m.scatter(60);
  m.poles(C + 20, 20, C + 44, 150, 40); m.poles(C - 20, 620, C - 44, 490, 40); m.prop('ute', 170, 262, 1.4); m.prop('ute', 470, 378, 1.4);
  return m.done({ id: 'ironcountry', name: 'Iron Country', place: 'Pilbara, Western Australia', blurb: 'Red dirt and high ground. A dust front rolls through and nobody can see a thing.',
    points: [
      { name: 'Workshops', short: 'WKSHP', circles: [{ x: 116, z: C - 36, r: 15 }, { x: 120, z: C + 24, r: 14 }] },
      { name: 'Ore Pit', short: 'PIT', circles: [{ x: C - 24, z: C - 8, r: 15 }, { x: C + 24, z: C + 8, r: 15 }] },
      { name: 'Camp', short: 'CAMP', circles: [{ x: 520, z: C - 24, r: 14 }, { x: 524, z: C + 36, r: 15 }] },
    ],
    bases: [{ x: C - 40, z: 596, r: 62 }, { x: C + 40, z: 44, r: 62 }],
    env: { time: 'desert', sunAz: 1.9, sunEl: 0.55, wind: [1.2, -0.4], dry: 0.6, weather: 'dust' } });
}

export const MAPS: Record<string, { name: string; place: string; blurb: string; make: () => MapData }> = {};
for (const [id, make] of Object.entries({ outereast: outerEast, harvest, lastlight: lastLight, ironcountry: ironCountry })) {
  let info: MapData | null = null;
  const get = () => (info ??= make());
  MAPS[id] = { get name() { return get().name; }, get place() { return get().place; }, get blurb() { return get().blurb; }, make };
}
