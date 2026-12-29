import { CELL, N, SIZE, cellOf, idx, clamp } from './core';
import { KINDS, S, type BuildingKind, type MapData } from './maps';

const dist2 = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
export type NavKind = 0 | 1 | 2 | 3 | 4; // 0 infantry, 1 vehicle, 2 vehicle keeping to roads, 3 goes through small buildings and fences, 4 goes through fences
const KINDS_N = [0, 1, 2, 3, 4] as NavKind[];
/** Buildings the heaviest vehicles can drive through. */
export const FLIMSY = new Set<BuildingKind>(['house', 'house2', 'shop', 'pavilion', 'copse']);
export class Nav {
  cost: Float32Array[] = KINDS_N.map(() => new Float32Array(N * N)); // 0 = blocked
  /** what a standing fence costs a vehicle that is not built to go through it */ fence = new Uint8Array(N * N); /** buildings with somebody inside: nobody drives through those */ held: Uint8Array;
  bld = new Int16Array(N * N).fill(-1);      // building id per cell
  version = 0;
  private g = new Float32Array(N * N); private from = new Int32Array(N * N); private mark = new Int32Array(N * N); private closed = new Int32Array(N * N); private stamp = 0;
  private heap: number[] = []; private hf = new Float32Array(N * N);
  constructor(public map: MapData, public treeD: Float32Array) {
    this.held = new Uint8Array(map.buildings.length); map.buildings.forEach((b, id) => { for (const c of footprint(b)) this.bld[c] = id; });
    for (const f of map.fences) { const L = Math.hypot(f.x1 - f.x0, f.z1 - f.z0), n = Math.max(1, Math.ceil(L / 1.5)); for (let i = f.k === 'wire' ? 0 : 2; i <= (f.k === 'wire' ? n : n - 2); i++) { const x = cellOf(f.x0 + ((f.x1 - f.x0) * i) / n), z = cellOf(f.z0 + ((f.z1 - f.z0) * i) / n), c = idx(x, z); if (this.bld[c] < 0 && map.surf[c] !== S.ASPHALT && map.surf[c] !== S.DIRT && (map.surf[c] !== S.CONCRETE || f.k === 'brick')) this.fence[c] = Math.max(this.fence[c], f.k === 'wire' ? 1.5 : f.k === 'brick' ? 4 : 2.2); } }
    for (let i = 0; i < N * N; i++) this.recell(i, false);
  }
  recell(i: number, rubble: boolean) {
    const s = this.map.surf[i], t = this.treeD[i];
    let inf = 1, veh = 1;
    if (s === S.ASPHALT && N > 200) veh = 0.55; else if (s === S.ASPHALT || s === S.CONCRETE) veh = 0.75; else if (s === S.DIRT) veh = 0.9; else if (s === S.SAND) veh = 1.1; else if (s === S.CROP) veh = 1.15;
    if (s === S.WATER) { inf = 2.6; veh = 0; }
    if (t > 0) { if (veh) veh *= 1 + t * 2.4; inf *= 1 + t * 0.15; }
    if (this.bld[i] >= 0) { if (rubble) { inf = 1.8; veh = 3.2; } else { inf = 0; veh = 0; } }
    const x = i % N, z = (i / N) | 0; let push = this.bld[i] < 0 ? (veh > 0 ? (t > 0 ? veh / (1 + t * 2.4) * (1 + t * 0.5) : veh) : 0) : rubble ? 1.3 : FLIMSY.has(this.map.buildings[this.bld[i]].kind) && !this.held[this.bld[i]] ? 3 : 0, bar = veh;
    if (veh > 0 && !rubble) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz; if (nx >= 0 && nz >= 0 && nx < N && nz < N && this.bld[idx(nx, nz)] >= 0) { veh *= 1.7; break; } }
    bar = veh; if (veh > 0) veh += this.fence[i];
    if (x < 1 || z < 1 || x > N - 2 || z > N - 2) { inf = 0; veh = 0; push = 0; bar = 0; }
    this.cost[3][i] = push; this.cost[4][i] = bar; this.cost[0][i] = inf; this.cost[1][i] = veh; this.cost[2][i] = veh <= 0 ? 0 : s === S.ASPHALT || s === S.DIRT || s === S.CONCRETE ? veh : veh * 2.6; if (this.cg) this.cd.push((z >> 2) * (N >> 2) + (x >> 2));
  }
  /** Somebody went into or out of a building. */
  hold(id: number, on: boolean, cells: number[]) { if (!!this.held[id] === on) return; this.held[id] = on ? 1 : 0; for (const c of cells) this.recell(c, false); }
  /** A fence here is down. */
  flatten(c: number) { if (!this.fence[c]) return; this.fence[c] = 0; this.recell(c, false); }
  passable(k: NavKind, x: number, z: number) { return this.cost[k][idx(cellOf(x), cellOf(z))] > 0; }
  /** Nearest passable point by ring search. */
  nearest(k: NavKind, x: number, z: number, max = 14): [number, number] | null {
    const cx = cellOf(x), cz = cellOf(z); if (this.cost[k][idx(cx, cz)] > 0) return [x, z];
    for (let r = 1; r <= max; r++) {
      let best: [number, number] | null = null, bd = 1e9;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const X = cx + dx, Z = cz + dz;
        if (X < 0 || Z < 0 || X >= N || Z >= N || this.cost[k][idx(X, Z)] <= 0) continue;
        const px = (X + 0.5) * CELL, pz = (Z + 0.5) * CELL, d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; best = [px, pz]; }
      }
      if (best) return best;
    }
    return null;
  }
  /** Straight across open ground, however rough. */
  clear(k: NavKind, ax: number, az: number, bx: number, bz: number) { return this.line(k, ax, az, bx, bz, 1e9); }
  private line(k: NavKind, ax: number, az: number, bx: number, bz: number, lim: number): boolean {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 1.6), c = this.cost[k];
    for (let i = 0; i <= n; i++) { const t = i / Math.max(1, n), v = c[idx(cellOf(ax + (bx - ax) * t), cellOf(az + (bz - az) * t))]; if (v <= 0 || v > lim) return false; }
    return true;
  }
  private cg: Float32Array[] | null = null; private cd: number[] = []; private mask = new Int32Array((N >> 2) * (N >> 2)); private maskV = 0;
  /** Quarter-scale cost grid: mean cost of the open cells, dearer where most are blocked. */
  private coarse(k: NavKind): Float32Array {
    const M = N >> 2, fix = (j: number) => { for (const q of KINDS_N) { let s = 0, n = 0; const x = (j % M) * 4, z = ((j / M) | 0) * 4; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const v = this.cost[q][(z + b) * N + x + a]; if (v > 0) { s += v; n++; } } this.cg![q][j] = n < 3 ? 0 : (s / n) * Math.sqrt(16 / n); } };
    if (!this.cg) { this.cg = KINDS_N.map(() => new Float32Array(M * M)); for (let j = 0; j < M * M; j++) fix(j); this.cd.length = 0; }
    for (const j of new Set(this.cd)) fix(j); this.cd.length = 0; return this.cg[k];
  }
  /** A* over an n by n cost grid, leaving the route in `from`. */
  private search(c: Float32Array, n: number, s: number, e: number, only: Int32Array | null): boolean {
    const ex = e % n, ez = (e / n) | 0, M = n >> 2, mv = this.maskV, low = N > 200 ? 0.55 : 0.75;
    const st = ++this.stamp, { g, from, mark, closed, hf, heap } = this; heap.length = 0;
    const H = (i: number) => { const dx = Math.abs(i % n - ex), dz = Math.abs(((i / n) | 0) - ez); return (dx + dz - 0.586 * Math.min(dx, dz)) * low; };
    const push = (i: number) => { let p = heap.length; heap.push(i); while (p > 0) { const q = (p - 1) >> 1; if (hf[heap[q]] <= hf[i]) break; heap[p] = heap[q]; p = q; } heap[p] = i; };
    const pop = () => { const top = heap[0], last = heap.pop()!; const l = heap.length; if (l) { let p = 0; for (;;) { let q = 2 * p + 1; if (q >= l) break; if (q + 1 < l && hf[heap[q + 1]] < hf[heap[q]]) q++; if (hf[heap[q]] >= hf[last]) break; heap[p] = heap[q]; p = q; } heap[p] = last; } return top; };
    g[s] = 0; from[s] = -1; mark[s] = st; hf[s] = H(s); push(s);
    while (heap.length) {
      const i = pop(); if (closed[i] === st) continue; closed[i] = st; if (i === e) return true;
      const x = i % n, z = (i / n) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= n || Z >= n) continue;
        const j = Z * n + X, cj = c[j]; if (cj <= 0 || closed[j] === st) continue; if (only && only[(Z >> 2) * M + (X >> 2)] !== mv) continue;
        if (dx && dz && (c[z * n + X] <= 0 || c[Z * n + x] <= 0)) continue;
        const ng = g[i] + (dx && dz ? 1.414 : 1) * cj; if (mark[j] === st && ng >= g[j]) continue;
        g[j] = ng; mark[j] = st; from[j] = i; hf[j] = ng + H(j); push(j);
      }
    }
    return false;
  }
  path(k: NavKind, ax: number, az: number, bx: number, bz: number): [number, number][] | null {
    const c = this.cost[k], A = this.nearest(k, ax, az), B = this.nearest(k, bx, bz); if (!A || !B) return null;
    if (this.line(k, A[0], A[1], B[0], B[1], 1.12) && !(k && N > 200 && dist2(A, B) > 160 * 160)) return [B];
    const s = idx(cellOf(A[0]), cellOf(A[1])), e = idx(cellOf(B[0]), cellOf(B[1])); let ok = false;
    if (N > 200 && Math.max(Math.abs(s % N - e % N), Math.abs(((s / N) | 0) - ((e / N) | 0))) > 40) { // long trips on big maps: rough route first, then only the ground near it
      const q = this.coarse(k), M = N >> 2, up = (i: number) => (((i / N) | 0) >> 2) * M + ((i % N) >> 2);
      if (this.search(q, M, up(s), up(e), null)) { const m = this.mask, v = ++this.maskV; for (let i = up(e); i !== -1; i = this.from[i]) { const x = i % M, z = (i / M) | 0; for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (x + dx >= 0 && z + dz >= 0 && x + dx < M && z + dz < M) m[(z + dz) * M + x + dx] = v; } ok = this.search(c, N, s, e, m); }
    }
    if (!ok && !this.search(c, N, s, e, null)) return null; const from = this.from;
    const raw: number[] = []; for (let i = e; i !== -1; i = from[i]) raw.push(i); raw.reverse();
    const P = (i: number): [number, number] => [(i % N + 0.5) * CELL, (((i / N) | 0) + 0.5) * CELL];
    const out: [number, number][] = []; let a: [number, number] = [A[0], A[1]], i = 0;
    while (i < raw.length - 1) {
      let j = Math.min(raw.length - 1, i + 24), lim = 0; for (let q = i; q <= j; q++) lim = Math.max(lim, 0);
      for (; j > i + 1; j--) { let mx = 0; for (let q = i; q <= j; q++) mx = Math.max(mx, c[raw[q]]); const t = j === raw.length - 1 ? B : P(raw[j]); if (this.line(k, a[0], a[1], t[0], t[1], mx * 1.05)) break; }
      const t = j === raw.length - 1 ? B : P(raw[j]); out.push([t[0], t[1]]); a = t; i = j;
    }
    if (!out.length) out.push([B[0], B[1]]);
    return out;
  }
}
/** World-axis size of a building after rotation. */
export function extent(b: { w: number; d: number; rot: number }): [number, number] { return b.rot % 2 ? [b.d, b.w] : [b.w, b.d]; }
export function footprint(b: { x: number; z: number; w: number; d: number; rot: number }): number[] {
  const [w, d] = extent(b), out: number[] = [];
  for (let z = cellOf(b.z - d / 2 + 0.6); z <= cellOf(b.z + d / 2 - 0.6); z++) for (let x = cellOf(b.x - w / 2 + 0.6); x <= cellOf(b.x + w / 2 - 0.6); x++) out.push(idx(x, z));
  return out;
}
export const heightAt = (h: Float32Array, x: number, z: number): number => {
  const fx = clamp(x / CELL, 0, N - 0.001), fz = clamp(z / CELL, 0, N - 0.001), xi = fx | 0, zi = fz | 0, u = fx - xi, v = fz - zi, i = zi * (N + 1) + xi;
  return (h[i] * (1 - u) + h[i + 1] * u) * (1 - v) + (h[i + N + 1] * (1 - u) + h[i + N + 2] * u) * v;
};
/** Problems that would make a map unfair or unplayable. Empty = good. */
export function validateMap(m: MapData): string[] {
  const err: string[] = [], nav = new Nav(m, m.treeD), len = (p: [number, number][] | null, a: { x: number; z: number }) => { if (!p) return Infinity; let L = 0, q: [number, number] = [a.x, a.z]; for (const s of p) { L += Math.hypot(s[0] - q[0], s[1] - q[1]); q = s; } return L; };
  const big = m.n > 200, area = big ? 10 : 1; if (big ? m.points.length !== 4 && m.points.length !== 5 : m.points.length !== 3) err.push(`needs ${big ? '4 or 5' : 'exactly 3'} command points`);
  for (const p of m.points) for (const c of p.circles) for (const k of [0, 1] as NavKind[]) {
    if (!nav.passable(k, c.x, c.z)) err.push(`${p.name} circle ${c.x},${c.z} centre is blocked for ${k ? 'vehicles' : 'infantry'}`);
    for (const [i, b] of m.bases.entries()) if (!nav.path(k, b.x, b.z, c.x, c.z)) err.push(`base ${i} cannot reach ${p.name} (${k ? 'vehicles' : 'infantry'})`);
  }
  // each side's home point: the one it owns at the start, or where all start neutral the nearest on its own side of the middle, as World.dropZone has it
  const mid = (p: MapData['points'][number]) => p.circles.reduce((s, c) => s + c.z, 0) / p.circles.length, home = m.owners ? m.bases.map((b, T) => { const own = m.owners!.indexOf(T as 0 | 1); if (own >= 0) return own; const S = b.z > SIZE / 2 ? 1 : -1; let best = -1; m.points.forEach((p, i) => { if ((mid(p) - SIZE / 2) * S > SIZE * 0.12 && (best < 0 || Math.abs(mid(p) - b.z) < Math.abs(mid(m.points[best]) - b.z))) best = i; }); return best; }) : [];
  if (m.owners) { const h = [0, 1].map(T => { const p = m.points[home[T]], b = m.bases[T]; return p ? len(nav.path(1, b.x, b.z, p.circles[0].x, p.circles[0].z), b) : 0; }); if (Math.abs(h[0] - h[1]) / Math.max(1, h[0], h[1]) > 0.12) err.push(`home points are ${h[0].toFixed(0)} m and ${h[1].toFixed(0)} m from their bases (limit 12% apart)`); }
  for (const [i, p] of m.points.entries()) { const skip = home.includes(i), L = m.bases.map(b => p.circles.reduce((s, c) => s + len(nav.path(1, b.x, b.z, c.x, c.z), b), 0) / p.circles.length); if (!skip && Math.abs(L[0] - L[1]) / Math.max(L[0], L[1]) > 0.12) err.push(`${p.name} is ${L[0].toFixed(0)} m from base 0 but ${L[1].toFixed(0)} m from base 1 (limit 12% apart)`);
    const near = m.buildings.filter(b => KINDS[b.kind].cap > 0 && p.circles.some(c => Math.hypot(b.x - c.x, b.z - c.z) < 48)).length; if (near < 2) err.push(`${p.name} has ${near} garrisonable buildings within 48 m, needs 2`); }
  for (const [i, b] of m.bases.entries()) { let bad = 0, n = 0; for (let z = -b.r; z <= b.r; z += 4) for (let x = -b.r; x <= b.r; x += 4) if (x * x + z * z < b.r * b.r) { n++; if (!nav.passable(1, b.x + x, b.z + z)) bad++; } if (bad / n > 0.3) err.push(`base ${i} drop zone is ${(bad / n * 100).toFixed(0)}% blocked (limit 30%)`); }
  for (const [i, v] of m.h.entries()) if (!Number.isFinite(v) || v < -20 || v > 70) { err.push(`height ${v} at vertex ${i} out of range -20..70`); break; }
  for (let i = 0; i < N * N; i++) if (nav.cost[1][i] > 0) { const x = i % N, z = (i / N) | 0; if (Math.abs(m.h[z * (N + 1) + x] - m.h[z * (N + 1) + x + 1]) > 3.4) { err.push(`cliff at cell ${x},${z}: keep drivable slopes under 3.4 m per 4 m cell`); break; } }
  if (m.trees.length > (big ? 9000 : 1700)) err.push(`${m.trees.length} trees (limit ${big ? 9000 : 1700})`); if (m.buildings.length > (big ? 420 : 155)) err.push(`${m.buildings.length} buildings (limit ${big ? 420 : 155})`); if (m.buildings.length < 24) err.push('needs at least 24 buildings'); if (m.props.length > (big ? 1100 : 260)) err.push(`over ${big ? 1100 : 260} props`); void area;
  return err;
}
