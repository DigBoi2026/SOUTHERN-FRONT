// Shared simulation primitives. Nothing in src/sim may import three.js or touch the DOM.
export const CELL = 4;           // metres per cell
/** Cells per side and metres per side of the map in use. Small maps are 160 cells (640 m), big ones 512 (2048 m). Read them inside functions, never into a module-level constant, unless the file only serves small maps. */
export let N = 160, SIZE = 640;
/** Called when a map is made, and at the start of every step and frame of a battle. */
export function setGrid(n: number) { if (n !== N) { N = n; SIZE = n * CELL; } }
export const DT = 0.05;          // 20 Hz fixed step

export type Team = 0 | 1;
export type Role = 'armour' | 'infantry' | 'air' | 'support';
export const ROLES: Role[] = ['armour', 'infantry', 'air', 'support'];

export class Rng {
  s: number;
  constructor(seed: number) { this.s = seed >>> 0 || 1; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(n: number) { return Math.floor(this.next() * n); }
  pick<T>(a: T[]): T { return a[this.int(a.length)]; }
  chance(p: number) { return this.next() < p; }
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const dist = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
export const wrap = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
export const cellOf = (v: number) => clamp(Math.floor(v / CELL), 0, N - 1);
export const idx = (cx: number, cz: number) => cz * N + cx;
export const cellAt = (x: number, z: number) => idx(cellOf(x), cellOf(z));

// Deterministic value noise used by terrain in both the sim and the renderer.
export function hash2(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise2(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
export function fbm(x: number, y: number, o = 4): number {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < o; i++) { s += a * noise2(x, y); n += a; a *= 0.5; x *= 2.03; y *= 2.03; }
  return s / n;
}
