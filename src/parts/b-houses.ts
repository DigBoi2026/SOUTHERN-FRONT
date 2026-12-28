// Outer-Melbourne houses: the 1970s-80s brick veneer and the 1990s-2000s two-storey.
// A house is described by its front profile (Seg[]): walls, slabs and the hipped roof are all derived from it.
import { Geo, MAT, type BuildingModel, type Rand } from '../render/kit';
import { text } from './d-bigeast';

type P2 = [number, number];
type P3 = [number, number, number];
type Win = [number, number, number, number];
type Size = { w: number; d: number; h: number };
/** One stretch of the front wall, from x0 to x1 (left to right), standing at z. The back wall is straight. */
interface Seg { x0: number; x1: number; z: number }
interface Rect { x0: number; x1: number; z0: number; z1: number }
interface Look { wall: number; wallCol: number; trim: number; frame: number; roof: number; roofCol: number; capCol: number }

const LEAF_T = 0.17, LINING_T = 0.08, WALL_T = LEAF_T + LINING_T, FASCIA = 0.18;
const FRONT = 0, BACK = Math.PI, LEFT = -Math.PI / 2, RIGHT = Math.PI / 2;
const pick = <T>(r: Rand, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];

/** Scale each channel, for sills and ridge caps that belong with the main colour. */
function shade(hex: number, k: number): number {
  const c = (s: number) => Math.min(255, Math.round(((hex >> s) & 255) * k)) << s;
  return c(16) | c(8) | c(0);
}

/** Flip a finished model left to right, winding included. */
function flipX(g: Geo): void {
  const swap = (a: number[], i: number, j: number, n: number) => { for (let k = 0; k < n; k++) { const t = a[i + k]; a[i + k] = a[j + k]; a[j + k] = t; } };
  for (let i = 0; i < g.pos.length; i += 3) { g.pos[i] = -g.pos[i]; g.nor[i] = -g.nor[i]; }
  for (let v = 0; v < g.pos.length / 3; v += 3) { swap(g.pos, (v + 1) * 3, (v + 2) * 3, 3); swap(g.nor, (v + 1) * 3, (v + 2) * 3, 3); swap(g.uvs, (v + 1) * 2, (v + 2) * 2, 2); }
}

class House {
  g = new Geo();
  windows: Win[] = [];
  roofs: { r: Rect; y: number; p: number; alongZ: boolean; gf: boolean; gb: boolean }[] = [];
  private lines: [P3, P3, number][] = [];
  constructor(readonly look: Look, readonly back: number) {}

  /** Square bar between two points. */
  beam(a: P3, b: P3, w: number, h: number): void {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], f = Math.hypot(dx, dz), l = Math.hypot(f, dy);
    if (l < 0.02) return;
    this.g.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, h, l, { rx: -Math.atan2(dy, f), ry: Math.atan2(dx, dz) });
  }
  /** Flat patch facing out of the wall, for detail too shallow to need sides. */
  patch(x: number, y: number, z: number, w: number, h: number): void { this.g.quad([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]); }
  /** Pane or door leaf through the full wall: outside face, inside face. */
  leaf(y: number, x: number, w: number, h: number, proud: number): void {
    const zb = -WALL_T - proud; this.patch(x, y, proud, w, h);
    this.g.quad([x + w / 2, y - h / 2, zb], [x - w / 2, y - h / 2, zb], [x - w / 2, y + h / 2, zb], [x + w / 2, y + h / 2, zb]);
  }
  /** Work on a wall: local +z points out of it, x runs along it, y is height above ground. */
  on(x: number, z: number, yaw: number, fn: () => void): void { this.g.push(x, 0, z, 0, yaw); fn(); this.g.pop(); }

  // ---------------------------------------------------------------- walls and floors
  private outline(segs: Seg[]): P2[] {
    const p: P2[] = [[segs[0].x0, this.back]];
    for (const s of segs) {
      const last = p[p.length - 1];
      if (p.length > 1 && Math.abs(last[1] - s.z) < 0.01) last[0] = s.x1; else p.push([s.x0, s.z], [s.x1, s.z]);
    }
    p.push([segs[segs.length - 1].x1, this.back]);
    return p;
  }
  private ring(p: P2[], y0: number, y1: number, t: number): void {
    const n = p.length, turn = (i: number) => {
      const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n];
      return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < 0;   // true at outside corners
    };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = p[i], b = p[j];
      if (Math.abs(a[1] - b[1]) < 1e-6) {
        const inward = b[0] > a[0] ? -1 : 1;
        this.g.box((a[0] + b[0]) / 2, (y0 + y1) / 2, a[1] + (inward * t) / 2, Math.abs(b[0] - a[0]), y1 - y0, t);
      } else {
        const up = b[1] > a[1], sg = up ? 1 : -1, za = a[1] + sg * (turn(i) ? t : -t), zb = b[1] - sg * (turn(j) ? t : -t);
        this.g.box(a[0] + (up ? t / 2 : -t / 2), (y0 + y1) / 2, (za + zb) / 2, t, y1 - y0, Math.abs(zb - za));
      }
    }
  }
  /** Masonry skin outside, plasterboard inside. Brick veneer, in other words. */
  walls(segs: Seg[], y0: number, y1: number, mat = this.look.wall, col = this.look.wallCol, lining = 0xd9d0bd): void {
    const p = this.outline(segs), n = p.length;
    this.g.mat(mat, col); this.ring(p, y0, y1, LEAF_T);
    const q = p.map((b, i): P2 => {
      const a = p[(i + n - 1) % n], c = p[(i + 1) % n]; let x = b[0], z = b[1];
      for (const [s, e] of [[a, b], [b, c]] as const) { const l = Math.hypot(e[0] - s[0], e[1] - s[1]); x += ((e[1] - s[1]) / l) * LEAF_T; z -= ((e[0] - s[0]) / l) * LEAF_T; }
      return [x, z];
    });
    this.g.mat(MAT.INTERIOR, lining); this.ring(q, Math.max(y0, 0.1), y1, LINING_T);
  }
  floors(segs: Seg[], y0: number, y1: number, cols: number[]): void {
    const m = WALL_T - 0.01;
    segs.forEach((s, i) => {
      const p = segs[i - 1], n = segs[i + 1];   // joints sit inside whichever bay projects further, never on an outside face
      const l = s.x0 + (!p || p.z < s.z - 0.01 ? m : p.z > s.z + 0.01 ? -m : 0), r = s.x1 - (!n || n.z < s.z - 0.01 ? m : n.z > s.z + 0.01 ? -m : 0);
      this.g.mat(MAT.INTERIOR, cols[i % cols.length]).box((l + r) / 2, (y0 + y1) / 2, (this.back + s.z) / 2, r - l, y1 - y0, s.z - this.back - 2 * m);
    });
  }
  /** Internal wall with a doorway, running along x or z. */
  partition(axis: 'x' | 'z', at: number, a: number, b: number, door: number, y0: number, y1: number, col: number): void {
    const g = this.g.mat(MAT.INTERIOR, col), h = y1 - y0;
    const put = (s: number, e: number, ya: number, yb: number) => { if (e - s > 0.05) { if (axis === 'x') g.box((s + e) / 2, (ya + yb) / 2, at, e - s, yb - ya, 0.1); else g.box(at, (ya + yb) / 2, (s + e) / 2, 0.1, yb - ya, e - s); } };
    put(a, door - 0.42, y0, y1); put(door + 0.42, b, y0, y1); put(door - 0.42, door + 0.42, y0 + Math.min(2.05, h), y1);
  }

  // ---------------------------------------------------------------- roof
  /** Hipped roof over the front profile: the upper envelope of one hip per projecting run, which is exactly how the valleys fall. */
  roof(segs: Seg[], y: number, pitch: number, eave: number, gable = false): void {
    const levels = [...new Set(segs.map(s => s.z))].sort((a, b) => a - b);
    for (const v of levels) {
      let run: Rect | null = null;
      const flush = () => {
        if (!run) return;
        const r: Rect = run, slim = r.x1 - r.x0 < r.z1 - r.z0 - 1, gf = gable && slim && v === levels[levels.length - 1] && levels.length > 1;
        this.hip({ x0: r.x0 - eave, x1: r.x1 + eave, z0: r.z0 - eave, z1: r.z1 + (gf ? 0.35 : eave) }, y, pitch, gf, false, r.z1);
        run = null;
      };
      for (const s of segs) if (s.z >= v - 1e-6) { if (run) (run as Rect).x1 = s.x1; else run = { x0: s.x0, x1: s.x1, z0: this.back, z1: v }; } else flush();
      flush();
    }
  }
  hip(r: Rect, y: number, p: number, gf: boolean, gb: boolean, wallZ = r.z1): void {
    const { x0, x1, z0, z1 } = r, g = this.g, L = this.look, w = x1 - x0, d = z1 - z0, alongZ = gf || gb || w <= d;
    const half = (alongZ ? w : d) / 2, yb = y + FASCIA, yt = yb + half * p, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sl = Math.hypot(1, p);
    this.roofs.push({ r, y: yb, p, alongZ, gf, gb });
    const A: P3 = [x0, yb, z0], B: P3 = [x1, yb, z0], C: P3 = [x1, yb, z1], D: P3 = [x0, yb, z1];
    const e1: P3 = alongZ ? [cx, yt, z0 + (gb ? 0 : half)] : [x0 + half, yt, cz], e2: P3 = alongZ ? [cx, yt, z1 - (gf ? 0 : half)] : [x1 - half, yt, cz];
    // uv: u runs along the gutter, v up the slope, so tile courses and Colorbond ribs both lie the right way
    const slope = (pts: P3[], along: 0 | 2, eaveAt: number) => {
      const cr = 2 - along, uv = (q: P3): [number, number] => [q[along], Math.abs(q[cr] - eaveAt) * sl];
      for (let i = 1; i < pts.length - 1; i++) {
        let a = pts[0], b = pts[i], c = pts[i + 1];
        if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0) [b, c] = [c, b];
        const lo = (q: P3): P3 => [q[0], q[1] - 0.1, q[2]];
        g.mat(L.roof, L.roofCol).tri(a, b, c, undefined, undefined, undefined, uv(a), uv(b), uv(c));
        g.mat(MAT.TIMBER, 0x8a6a45).tri(lo(a), lo(c), lo(b));
      }
    };
    if (alongZ) { slope([A, D, e2, e1], 2, x0); slope([B, C, e2, e1], 2, x1); if (!gb) slope([A, B, e1], 0, z0); if (!gf) slope([D, C, e2], 0, z1); }
    else { slope([A, B, e2, e1], 0, z0); slope([D, C, e2, e1], 0, z1); slope([A, D, e1], 2, x0); slope([B, C, e2], 2, x1); }
    this.lines.push([e1, e2, y]);
    if (!gb) this.lines.push([A, e1, y], [alongZ ? B : D, e1, y]);
    if (!gf) this.lines.push([alongZ ? D : B, e2, y], [C, e2, y]);
    // eaves lining (it is the ceiling as well), fascia and gutter
    g.mat(MAT.INTERIOR, 0xe6e1d3).quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);
    const edge = (x: number, z: number, ww: number, dd: number, ox: number, oz: number) => {
      g.mat(MAT.PMETAL, L.trim).box(x, y + FASCIA / 2, z, ww, FASCIA, dd);
      g.mat(MAT.PMETAL, shade(L.trim, 0.86)).box(x + ox * 0.075, y + 0.13, z + oz * 0.075, ww + Math.abs(oz) * 0.24, 0.12, dd + Math.abs(ox) * 0.24);
    };
    edge(x0, cz, 0.03, d, -1, 0); edge(x1, cz, 0.03, d, 1, 0);
    if (!gb) edge(cx, z0, w, 0.03, 0, -1);
    if (!gf) edge(cx, z1, w, 0.03, 0, 1);
    else {
      const t: P3 = [cx, yt - 0.12, wallZ], a: P3 = [x0 + 0.15, y, wallZ], b: P3 = [x1 - 0.15, y, wallZ], back = (q: P3): P3 => [q[0], q[1], q[2] - 0.12];
      g.mat(MAT.WEATHERBOARD, shade(L.trim, 1.08)).tri(a, b, t).mat(MAT.INTERIOR, 0x8a6a45).tri(back(a), back(t), back(b));
      g.mat(MAT.TIMBER, 0x3a352d).box(cx, y + half * p * 0.5, wallZ + 0.03, 0.55, 0.4, 0.05);
      g.mat(MAT.PMETAL, L.trim); this.beam([x0, yb - 0.06, z1], [cx, yt - 0.06, z1], 0.05, 0.2); this.beam([x1, yb - 0.06, z1], [cx, yt - 0.06, z1], 0.05, 0.2);
    }
  }
  /** Ridge and hip capping, laid only where the joined-up roof really has a ridge. Call once all roofs are on. */
  capping(): void {
    const tile = this.look.roof === MAT.TILE, w = tile ? 0.24 : 0.3, h = tile ? 0.12 : 0.05, e = 0.12;
    this.g.mat(tile ? MAT.CONCRETE : MAT.PMETAL, this.look.capCol);
    for (const [a, b, y] of this.lines) {
      const f = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.ceil(f / 0.1), at = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      if (f < 0.02) continue;
      const nx = ((b[2] - a[2]) / f) * e, nz = (-(b[0] - a[0]) / f) * e; let from = -1;
      for (let i = 0; i <= n; i++) {
        const q = at((i + 0.5) / n), here = this.roofY(q[0], q[2], y);
        const real = i < n && here < q[1] + 0.02 && 2 * here - this.roofY(q[0] + nx, q[2] + nz, y) - this.roofY(q[0] - nx, q[2] - nz, y) > 0.03;
        if (real && from < 0) from = i;
        if (!real && from >= 0) { if (i - from > 1) this.beam(at(from / n), at(i / n), w, h); from = -1; }
      }
    }
  }
  /** Height of the roof surface; level picks one storey's roof by its eave height. */
  roofY(x: number, z: number, level?: number): number {
    let m = 0;
    for (const { r, y, p, alongZ, gf, gb } of this.roofs) {
      if (level !== undefined && Math.abs(y - FASCIA - level) > 0.01) continue;
      const dx = Math.min(x - r.x0, r.x1 - x), dz = Math.min(gb ? 1e3 : z - r.z0, gf ? 1e3 : r.z1 - z);
      if (dx >= 0 && dz >= 0) m = Math.max(m, y + Math.min(dx, dz, (alongZ ? r.x1 - r.x0 : r.z1 - r.z0) / 2) * p);
    }
    return m;
  }

  // ---------------------------------------------------------------- openings
  /** Aluminium window. Lites is the number of panes across. */
  window(x: number, z: number, yaw: number, y: number, w: number, h: number, lites = 2, o: { shutter?: number; awning?: number; surround?: number; post?: boolean } = {}): void {
    const g = this.g, L = this.look;
    if (o.post !== false) this.windows.push([x, y, z, yaw]);
    this.on(x, z, yaw, () => {
      g.mat(MAT.WINDOW, 0x5d7480); this.leaf(y + h / 2, 0, w, h, 0.03);
      g.mat(MAT.PMETAL, L.frame);
      for (const s of [-1, 1]) g.box((s * (w + 0.05)) / 2, y + h / 2, 0.02, 0.07, h + 0.1, 0.1);
      g.box(0, y + h, 0.02, w, 0.07, 0.1).box(0, y, 0.02, w, 0.07, 0.1);
      for (let i = 1; i < lites; i++) g.box(lites === 3 ? (i - 1.5) * w * 0.52 : -w / 2 + (w * i) / lites, y + h / 2, 0.02, 0.05, h - 0.05, 0.08);
      if (o.surround !== undefined) {           // rendered foam mouldings, a nineties speciality
        g.mat(MAT.RENDER, o.surround).box(0, y + h + 0.13, 0.03, w + 0.44, 0.18, 0.1).box(0, y - 0.13, 0.05, w + 0.44, 0.16, 0.16);
        for (const s of [-1, 1]) g.box(s * (w / 2 + 0.14), y + h / 2, 0.02, 0.16, h + 0.12, 0.08);
      } else if (y > 0.4) g.mat(L.wall, shade(L.wallCol, 0.72)).box(0, y - 0.08, 0.04, w + 0.12, 0.1, 0.15, { rx: 0.18 });
      if (o.shutter) {                          // roller shutter, wound part of the way down
        const sh = h * o.shutter;
        g.mat(MAT.PMETAL, 0xcfc8b6).box(0, y + h + 0.05, 0.11, w + 0.16, 0.22, 0.2);
        g.mat(MAT.PMETAL, 0xbdb6a4).box(0, y + h - sh / 2, 0.08, w + 0.04, sh, 0.03);
        g.mat(MAT.PMETAL, 0x9d9786); for (let k = 1; k < 7; k++) this.patch(0, y + h - (sh * k) / 7, 0.099, w + 0.02, 0.02);
      }
      if (o.awning !== undefined) this.awning(w + 0.24, y + h + 0.12, Math.min(h * 0.55, 0.85), o.awning);
    });
  }
  /** Striped canvas drop awning, in the current wall frame. */
  private awning(w: number, y: number, drop: number, col: number): void {
    const g = this.g, n = Math.max(5, Math.round(w / 0.3) | 1), out = 0.72, sw = w / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + sw * (i + 0.5), c = i % 2 ? 0xe9e0c8 : col;
      g.mat(MAT.FABRIC, c); g.push(x, y - drop / 2, out / 2 + 0.05, Math.atan2(drop, out)).box(0, 0, 0, sw, 0.025, Math.hypot(drop, out)).pop();
      g.box(x, y - drop - 0.09, out + 0.05, sw, 0.18, 0.025);
    }
    g.mat(MAT.METAL, 0xb9b9b4);
    for (const s of [-1, 1]) this.beam([(s * w) / 2, y - drop, 0.02], [(s * w) / 2, y - drop, out + 0.05], 0.025, 0.025);
  }
  door(x: number, z: number, yaw: number, y: number, col: number, sidelight = true): void {
    const g = this.g, L = this.look;
    this.on(x, z, yaw, () => {
      g.mat(MAT.TIMBER, col).box(0, y + 1.02, -WALL_T / 2, 0.86, 2.04, WALL_T + 0.05);
      g.mat(MAT.TIMBER, shade(col, 0.75)).box(0, y + 0.55, 0.03, 0.56, 0.6, 0.03).box(0, y + 1.45, 0.03, 0.56, 0.75, 0.03);
      g.mat(MAT.METAL, 0xc9b26a).box(0.35, y + 1.0, 0.07, 0.05, 0.16, 0.06);
      const l = sidelight ? 0.98 : 0.48;
      if (sidelight) g.mat(MAT.WINDOW, 0x9a7a3e).box(0.72, y + 1.02, -WALL_T / 2, 0.42, 2.04, WALL_T + 0.06);
      g.mat(MAT.TIMBER, L.frame).box(-0.47, y + 1.05, 0.02, 0.08, 2.12, 0.12).box(l, y + 1.05, 0.02, 0.08, 2.12, 0.12).box((l - 0.47) / 2, y + 2.08, 0.02, l + 0.55, 0.08, 0.12);
      if (sidelight) g.box(0.47, y + 1.02, 0.02, 0.08, 2.04, 0.1);
      g.mat(MAT.LIGHT, 0xffe2a8).box(-0.72, y + 1.85, 0.09, 0.12, 0.22, 0.12);
      g.mat(MAT.FABRIC, 0x5b4a36).box(0, y + 0.02, 0.45, 0.8, 0.03, 0.5);
    });
  }
  garage(x: number, z: number, w: number, h: number, col: number, panel: boolean): void {
    const g = this.g;
    this.on(x, z, FRONT, () => {
      g.mat(MAT.PMETAL, col).box(0, 0.05 + h / 2, -WALL_T / 2, w, h, WALL_T + 0.04);
      if (panel) for (let i = 0; i < 4; i++) for (let k = 0, n = Math.round(w / 1.2); k < n; k++) { g.mat(MAT.PMETAL, shade(col, 0.88)); this.patch(-w / 2 + (w / n) * (k + 0.5), 0.05 + (h / 4) * (i + 0.5), 0.03, w / n - 0.2, h / 4 - 0.17); }
      else { g.mat(MAT.PMETAL, shade(col, 0.78)); for (let i = 1; i < 14; i++) this.patch(0, 0.05 + (h / 14) * i, 0.03, w, 0.03); }
      g.mat(MAT.PMETAL, this.look.frame);
      for (const s of [-1, 1]) g.box(s * (w / 2 + 0.05), h / 2, 0.02, 0.1, h + 0.1, 0.12);
      g.box(0, h + 0.1, 0.02, w + 0.2, 0.1, 0.12);
      g.mat(MAT.METAL, 0x2f2f2f).box(0, 0.95, 0.05, 0.22, 0.05, 0.05);
      g.mat(MAT.CONCRETE, 0xa39d90).box(0, -0.42, 0.55, w + 0.3, 0.94, 1.1);
    });
  }

  // ---------------------------------------------------------------- the things people bolt on afterwards
  downpipe(x: number, z: number, yaw: number, y1: number, y0 = 0): void {
    this.on(x, z, yaw, () => { this.g.mat(MAT.PMETAL, this.look.trim).box(0, (y0 + y1) / 2, 0.06, 0.1, y1 - y0, 0.07); this.beam([0, y1 - 0.05, 0.06], [0, y1 + 0.12, 0.5], 0.09, 0.07); });
  }
  chimney(x: number, z: number, side: number, eave: number, top: number): void {
    const g = this.g, L = this.look;
    g.mat(L.wall, L.wallCol).box(x + side * 0.2, eave / 2 - 0.7, z, 0.42, eave + 0.6, 1.5);
    g.box(x + side * 0.2, eave - 0.15, z, 0.42, 0.5, 1.5, { taper: [1, 0.6] });
    g.box(x + side * 0.2, (eave + top) / 2, z, 0.42, top - eave, 0.9);
    g.mat(L.wall, shade(L.wallCol, 0.78)).box(x + side * 0.2, top - 0.16, z, 0.54, 0.14, 1.02);
    for (const s of [-1, 1]) g.mat(MAT.CONCRETE, 0x9a4f32).cyl(x + side * 0.2, top + 0.12, z + s * 0.2, 0.12, 0.1, 0.26, 'y', 8);
    g.mat(MAT.PMETAL, 0x777a7a).box(x + side * 0.45, eave + 0.1, z, 0.04, 0.05, 1.0);
  }
  aerial(x: number, z: number, top: number): void {
    const g = this.g.mat(MAT.METAL, 0xa9aaa8), y = this.roofY(x, z) - 0.05;
    g.cyl(x, (y + top) / 2, z, 0.025, 0.02, top - y, 'y', 5);
    g.box(x, top - 0.1, z, 0.03, 0.03, 1.5);
    for (let i = 0; i < 6; i++) g.box(x, top - 0.08, z - 0.66 + i * 0.26, 0.95 - i * 0.1, 0.018, 0.018);
    this.beam([x, y + (top - y) * 0.6, z], [x + 0.45, this.roofY(x + 0.45, z), z], 0.015, 0.015); this.beam([x, y + (top - y) * 0.6, z], [x - 0.45, this.roofY(x - 0.45, z), z], 0.015, 0.015);
  }
  dish(x: number, z: number): void {
    const y = this.roofY(x, z), g = this.g;
    g.mat(MAT.METAL, 0x8f908e).cyl(x, y + 0.2, z, 0.025, 0.025, 0.5, 'y', 5);
    g.push(x, y + 0.5, z, 0.6 + Math.PI / 2, 0.5).mat(MAT.PMETAL, 0xb9bab6).cyl(0, 0.05, 0, 0.12, 0.36, 0.1, 'y', 12).mat(MAT.METAL, 0x6a6b6a); this.beam([0, 0.1, 0.33], [0, 0.45, 0.02], 0.02, 0.02); g.box(0, 0.45, 0, 0.07, 0.1, 0.07).pop();
  }
  /** Evaporative cooler: the beige box on half the roofs west and east of the city. */
  evap(x: number, z: number): void {
    const g = this.g, y = this.roofY(x, z), c = 0xcabfa5;
    g.mat(MAT.PMETAL, shade(c, 0.7)).box(x, y + 0.05, z, 0.62, 0.9, 0.62);
    g.mat(MAT.PMETAL, c).box(x, y + 0.72, z, 1.12, 0.62, 1.12, { taper: [0.92, 0.92] }).box(x, y + 1.06, z, 1.08, 0.08, 1.08, { taper: [0.8, 0.8] });
    for (const [yaw] of [[FRONT], [BACK], [LEFT], [RIGHT]]) this.on(x, z, yaw, () => { g.mat(MAT.FLAT, 0x6d675a); for (let i = 0; i < 4; i++) this.patch(0, y + 0.53 + i * 0.12, 0.568 - i * 0.008, 0.86, 0.045); });
  }
  /** Rows of panels on the back slope of the main roof. */
  solar(r: Rect, y: number, p: number, cx: number, cols: number, rows: number): void {
    const g = this.g.push(cx, y, r.z0, Math.atan(p), BACK, 0);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = (i - (cols - 1) / 2) * 1.06, z = -0.55 - 0.83 - j * 1.72;
      g.mat(MAT.METAL, 0xb7babc).box(x, 0.12, z, 1.03, 0.04, 1.68).mat(MAT.GLASS, 0x16203a).box(x, 0.145, z, 0.97, 0.02, 1.62);
    }
    g.pop();
  }
  hotWater(x: number, z: number, yaw: number): void {
    const g = this.g;
    this.on(x, z, yaw, () => {
      g.mat(MAT.CONCRETE, 0x9b968b).box(0, -0.2, 0.42, 0.8, 0.56, 0.76);
      g.mat(MAT.PMETAL, 0xd9d6c8).cyl(0, 0.92, 0.42, 0.3, 0.3, 1.6, 'y', 12).cyl(0, 1.76, 0.42, 0.3, 0.2, 0.08, 'y', 12);
      g.mat(MAT.METAL, 0x9a5b38); this.beam([0.2, 1.5, 0.14], [0.2, 1.5, 0], 0.04, 0.04); g.box(-0.2, 1.1, 0.03, 0.03, 1.9, 0.03).box(0.2, 0.8, 0.03, 0.03, 1.4, 0.03);
      g.mat(MAT.PMETAL, 0x3d6d8c).box(0, 0.45, 0.715, 0.24, 0.3, 0.03);
    });
  }
  /** Split-system condenser on the ground, or a window-rattler bracketed to the wall. */
  aircon(x: number, z: number, yaw: number, y: number): void {
    const g = this.g;
    this.on(x, z, yaw, () => {
      g.mat(MAT.PMETAL, 0xdedbd0).box(0, y + 0.32, 0.3, 0.86, 0.64, 0.34, { bevel: 0.02 });
      g.mat(MAT.FLAT, 0x55585a).cyl(-0.12, y + 0.32, 0.475, 0.25, 0.25, 0.02, 'z', 12).mat(MAT.PMETAL, 0xc4c1b6).cyl(-0.12, y + 0.32, 0.49, 0.07, 0.07, 0.02, 'z', 8);
      g.mat(MAT.METAL, 0x77797a);
      if (y > 0.5) for (const s of [-1, 1]) g.box(s * 0.3, y - 0.03, 0.25, 0.04, 0.05, 0.5); else g.box(0, y - 0.3, 0.3, 0.9, 0.6, 0.4);
      g.mat(MAT.PMETAL, 0xd2cec1).box(0.38, y + 1.0, 0.03, 0.08, 1.1, 0.06);
    });
  }
  meterBox(x: number, z: number, yaw: number): void {
    this.on(x, z, yaw, () => { this.g.mat(MAT.PMETAL, 0xa6a89f).box(0, 1.5, 0.08, 0.6, 0.75, 0.16).mat(MAT.WINDOW, 0x3a4448).box(0.12, 1.62, 0.17, 0.2, 0.2, 0.03).mat(MAT.PMETAL, 0x8b8d86).box(0, 2.15, 0.04, 0.05, 0.6, 0.05).box(0, 0.6, 0.04, 0.06, 1.1, 0.06); });
  }
  bin(x: number, z: number, ry: number, lid: number): void {
    const g = this.g.push(x, 0.08, z, 0, ry);
    g.mat(MAT.FLAT, 0x2f4a38).box(0, 0.5, 0, 0.44, 0.86, 0.5, { taper: [1.22, 1.2] }).mat(MAT.FLAT, lid).box(0, 0.97, 0.02, 0.58, 0.08, 0.68, { taper: [0.86, 0.9] });
    g.mat(MAT.RUBBER, 0x1b1b1b).cyl(0, 0.1, -0.25, 0.1, 0.1, 0.5, 'x', 8).pop();
  }
  shrubs(x0: number, x1: number, z: number, r: Rand): void {
    const g = this.g, n = Math.max(2, Math.round((x1 - x0) / 0.8));
    for (let i = 0; i < n; i++) { const s = 0.3 + r() * 0.16; g.mat(MAT.LEAF, pick(r, [0x4d6236, 0x5d6d3c, 0x6d7548, 0x47583a])).sphere(x0 + ((x1 - x0) * (i + 0.5)) / n, 0.42 + s * 0.6, z, s * 1.2, s, Math.min(0.42, s), 6, 4); }
  }
  /** What was left in the rooms. */
  furnish(kind: 'bed' | 'cot' | 'couch' | 'table' | 'kitchen', x: number, y: number, z: number, ry: number, col: number): void {
    const g = this.g.push(x, y, z, 0, ry);
    if (kind === 'bed') g.mat(MAT.TIMBER, 0x6b4a30).box(0, 0.45, -1.0, 1.5, 0.9, 0.08).mat(MAT.FABRIC, 0xe8e2d4).box(0, 0.3, 0, 1.45, 0.4, 1.95).mat(MAT.FABRIC, col).box(0, 0.44, 0.3, 1.52, 0.16, 1.4).mat(MAT.FABRIC, 0xf2eee4).box(-0.36, 0.55, -0.72, 0.6, 0.12, 0.38).box(0.36, 0.55, -0.72, 0.6, 0.12, 0.38);
    else if (kind === 'cot') g.mat(MAT.TIMBER, 0xd8c9a8).box(0, 0.5, -0.6, 0.7, 0.9, 0.05).box(0, 0.5, 0.6, 0.7, 0.9, 0.05).box(0.34, 0.8, 0, 0.04, 0.05, 1.2).box(-0.34, 0.8, 0, 0.04, 0.05, 1.2).mat(MAT.FABRIC, col).box(0, 0.4, 0, 0.64, 0.14, 1.16);
    else if (kind === 'couch') g.mat(MAT.FABRIC, col).box(0, 0.25, 0, 2.0, 0.4, 0.85).box(0, 0.6, -0.34, 2.0, 0.5, 0.2).box(-0.95, 0.42, 0, 0.18, 0.4, 0.85).box(0.95, 0.42, 0, 0.18, 0.4, 0.85);
    else if (kind === 'table') { g.mat(MAT.TIMBER, 0x8a6238).box(0, 0.74, 0, 1.6, 0.05, 0.9); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 0.7, 0.36, b * 0.36, 0.07, 0.72, 0.07); for (const a of [-1, 1]) g.mat(MAT.TIMBER, col).box(a * 0.4, 0.44, 0.75, 0.42, 0.05, 0.42).box(a * 0.4, 0.68, 0.94, 0.42, 0.5, 0.04); }
    else g.mat(MAT.TIMBER, col).box(0, 0.44, 0, 2.6, 0.88, 0.6).mat(MAT.INTERIOR, 0xb9b3a4).box(0, 0.9, 0, 2.64, 0.05, 0.64).mat(MAT.PMETAL, 0xe9e7e0).box(1.75, 0.85, 0, 0.7, 1.7, 0.66);
    g.pop();
  }
  /** Agent's board on the front lawn. Added after mirroring so the lettering still reads. */
  soldBoard(x: number, z: number, lean: number): void {
    const g = this.g.push(x, 0, z, 0, 0.12, lean);
    g.mat(MAT.TIMBER, 0xe4e0d6).box(-0.62, 0.65, 0, 0.07, 2.3, 0.07).box(0.62, 0.65, 0, 0.07, 2.3, 0.07);
    g.mat(MAT.SIGN, 0xf1eee6).box(0, 1.25, 0.05, 1.3, 1.0, 0.04).mat(MAT.SIGN, 0x23476b).box(0, 1.62, 0.055, 1.3, 0.24, 0.045);
    g.mat(MAT.SIGN, 0x9a9a92).box(-0.3, 0.92, 0.055, 0.5, 0.04, 0.045).box(-0.36, 0.84, 0.055, 0.38, 0.04, 0.045);
    g.push(0, 1.22, 0.085, 0, 0, 0.12).mat(MAT.SIGN, 0xc2321f).box(0, 0, 0, 1.24, 0.38, 0.02).mat(MAT.SIGN, 0xffffff);
    const bar = (cx: number, x0: number, y0: number, x1: number, y1: number) => g.quad([cx + x0, y0, 0.014], [cx + x1, y0, 0.014], [cx + x1, y1, 0.014], [cx + x0, y1, 0.014]);
    const a = 0.1, t = 0.045, h = 0.125;
    bar(-0.42, -a, h - t, a, h); bar(-0.42, -a, -t / 2, a, t / 2); bar(-0.42, -a, -h, a, -h + t); bar(-0.42, -a, 0, -a + t, h); bar(-0.42, a - t, -h, a, 0);
    for (const c of [-0.14, 0.42]) { const k = c > 0 ? 0.03 : 0; bar(c, -a, -h, -a + t, h); bar(c, a - t, -h + k, a, h - k); bar(c, -a, h - t, a - k, h); bar(c, -a, -h, a - k, -h + t); }
    bar(0.14, -a, -h, -a + t, h); bar(0.14, -a, -h, a, -h + t);
    g.pop().pop();
  }
  /** A pair of 45 kg gas bottles chained to the wall, with the changeover regulator. */
  gasBottles(x: number, z: number, yaw: number): void {
    const g = this.g; this.on(x, z, yaw, () => {
      g.mat(MAT.CONCRETE, 0x9b968b).box(0, 0.0, 0.3, 1.0, 0.16, 0.5); g.mat(MAT.PMETAL, 0xc6cac8); for (const s of [-1, 1]) g.cyl(s * 0.22, 0.66, 0.28, 0.185, 0.185, 1.15, 'y', 7, false).cyl(s * 0.22, 1.29, 0.28, 0.185, 0.06, 0.12, 'y', 7);
      g.mat(MAT.METAL, 0x9a5b38).box(0, 1.55, 0.06, 0.5, 0.03, 0.03); g.mat(MAT.METAL, 0x55585a).box(0, 0.95, 0.475, 0.84, 0.03, 0.02);
    });
  }
  /** Slimline rainwater tank off the back downpipe. */
  rainTank(x: number, z: number, yaw: number, col: number): void {
    const g = this.g; this.on(x, z, yaw, () => { g.mat(MAT.CONCRETE, 0x9b968b).box(0, 0, 0.45, 2.1, 0.16, 0.8); g.mat(MAT.CORRUGATED, col).box(0, 0.98, 0.45, 1.9, 1.8, 0.62, { bevel: 0.12 }); g.mat(MAT.METAL, 0x6d7072).box(0.7, 0.3, 0.79, 0.06, 0.06, 0.1); g.mat(MAT.PMETAL, this.look.trim).box(-0.75, 2.1, 0.3, 0.09, 0.5, 0.09); });
  }
  hoseReel(x: number, z: number, yaw: number): void { const g = this.g; this.on(x, z, yaw, () => { g.mat(MAT.FLAT, 0x3f6b46).cyl(0, 0.85, 0.09, 0.19, 0.19, 0.12, 'z', 9); g.mat(MAT.FLAT, 0xb9bcae).cyl(0, 0.85, 0.16, 0.07, 0.07, 0.03, 'z', 6); g.mat(MAT.METAL, 0xb08a4a).box(0, 0.45, 0.05, 0.04, 0.16, 0.08); }); }
  pot(x: number, y: number, z: number, s: number, leaf: number): void { this.g.mat(MAT.FLAT, 0xa65f3e).cyl(x, y + 0.17 * s, z, 0.12 * s, 0.17 * s, 0.34 * s, 'y', 7).mat(MAT.LEAF, leaf).sphere(x, y + 0.52 * s, z, 0.24 * s, 0.26 * s, 0.24 * s, 6, 4); }
  /** Lid up, gas bottle underneath, nobody coming back for the snags. */
  barbecue(x: number, y: number, z: number, ry: number): void { const g = this.g.push(x, y, z, 0, ry); g.mat(MAT.TIMBER, 0x7a5a3e).box(0, 0.42, 0, 1.0, 0.5, 0.5).mat(MAT.PMETAL, 0x2a2c2e).box(0, 0.8, 0, 1.05, 0.2, 0.56).box(0, 1.05, -0.26, 1.0, 0.42, 0.06, { rx: -0.25 }).mat(MAT.METAL, 0x9a9d9c).box(0, 0.91, 0.02, 0.92, 0.02, 0.42); g.pop(); }
  /** Tarp over a hole in the roof, held down with bricks and an old tyre. Lies on the back slope of the main roof. */
  tarp(cx: number, col: number): void {
    const { r, y, p } = this.roofs[0], g = this.g.push(cx, y, r.z0, Math.atan(p), BACK, 0); g.mat(MAT.FLAT, col).box(0, 0.09, -1.75, 2.7, 0.03, 2.1, { ry: 0.05 }).color(shade(col, 0.82)).box(0.3, 0.11, -1.75, 0.03, 0.015, 2.0).box(-0.6, 0.11, -1.7, 0.03, 0.015, 2.0);
    g.mat(MAT.FLAT, 0x8a4a36); for (const [a, b] of [[-1.15, -0.9], [1.15, -0.85], [-1.1, -2.6], [1.2, -2.6]]) g.box(a, 0.16, b, 0.24, 0.1, 0.12, { ry: a }); g.mat(MAT.RUBBER, 0x1b1b1d).cyl(0.1, 0.18, -1.1, 0.3, 0.3, 0.16, 'y', 9); g.pop();
  }
  /** Skylight dome on the back slope. */
  skylight(cx: number, up: number): void { const { r, y, p } = this.roofs[0], g = this.g.push(cx, y, r.z0, Math.atan(p), BACK, 0); g.mat(MAT.PMETAL, 0xb9bcba).box(0, 0.08, -up, 0.78, 0.14, 0.78).mat(MAT.GLASS, 0x9fb4b8).box(0, 0.18, -up, 0.66, 0.1, 0.66, { taper: [0.7, 0.7] }); g.pop(); }
  /** Spinning roof vent. */
  whirly(x: number, z: number): void { const y = this.roofY(x, z); this.g.mat(MAT.METAL, 0xa9adb0).cyl(x, y + 0.12, z, 0.15, 0.15, 0.34, 'y', 7, false).sphere(x, y + 0.4, z, 0.22, 0.18, 0.22, 7, 4); }
  /** Telephone and network boxes with their cable tacked up the wall. */
  netBox(x: number, z: number, yaw: number): void { this.on(x, z, yaw, () => { this.g.mat(MAT.PMETAL, 0xd6d4c9).box(0, 1.35, 0.05, 0.26, 0.34, 0.1).mat(MAT.FLAT, 0x2b2d2f).box(0.02, 1.98, 0.015, 0.02, 0.92, 0.02); }); }
  /** Street number, put on after mirroring so that it reads. */
  number(x: number, y: number, z: number, n: number, col: number): void { this.g.push(x, y, z); this.g.mat(MAT.FLAT, shade(col, 0.45)).box(0, 0, 0.012, 0.32, 0.2, 0.02); text(this.g, String(n), 0, 0.065, 0.026, 0.026, 0xe9e5d8); this.g.pop(); }
  finish(mirrored: boolean): BuildingModel {
    this.capping();
    if (mirrored) { flipX(this.g); this.windows = this.windows.map(([x, y, z, a]): Win => [-x, y, z, -a]); }
    return { geo: this.g, windows: this.windows };
  }
}

const TILES = [0xa24a2d, 0x8c3f2a, 0x5b3a2b, 0x46474a, 0x7d7469, 0x45523f, 0xb0633f] as const;
const COLORBOND = [0x4b5257, 0x8c8f8b, 0xc9bd9f, 0x5a6b5a, 0x6d3b30, 0x35424f] as const;
const CARPET = [0x7a5a3c, 0x8b8063, 0x5d6b58, 0x8a4f3a, 0xb0a68e] as const;
const CLOTH = [0x7d8f9c, 0xa8653f, 0x8a7440, 0x6c4b57, 0x4f6a5a, 0xc08a86] as const;

/** 1970s-80s single-storey brick veneer. */
function house(s: Size, r: Rand): BuildingModel {
  const kx = s.w / 15, back = -s.d / 2, front = s.d / 2, eave = 2.62, fl = 0.2;
  const brick = pick(r, [0xcdb68a, 0xb8693a, 0x74493a, 0x93422f, 0xd6c6a2, 0xa8764f] as const), dark = brick === 0x74493a || brick === 0x93422f;
  let tile = pick(r, TILES); if (dark && (tile === 0x5b3a2b || tile === 0x8c3f2a)) tile = 0x7d7469;
  const trim = pick(r, dark ? [0xe6ddc6, 0xf0ece0, 0xcdbf9c] as const : [0x4a3024, 0xefe8d6, 0x3f5443, 0x5c3b2a] as const);
  const h = new House({ wall: MAT.BRICK, wallCol: brick, trim, frame: pick(r, [0xc8cac8, 0x5a4334, 0xe8e4d8] as const), roof: MAT.TILE, roofCol: tile, capCol: shade(tile, r() < 0.5 ? 0.8 : 1.12) }, back), g = h.g;
  const layout = Math.floor(r() * 3), mirrored = r() < 0.5, carport = layout < 2 && r() < 0.5, j = (r() - 0.5) * 0.5;
  const S = (x0: number, x1: number, set: number): Seg => ({ x0: x0 * kx, x1: x1 * kx, z: front - set });
  // lounge, entry, then whatever else the street front needs; the garage bay is last or first
  const lounge = [S(-7.5, -1.4 + j, 0), S(-7.5, -2.5 + j, 0), S(0.6 + j, 7.5, 1.1)][layout];
  const entry = [S(-1.4 + j, 4.1, 2.8), S(-2.5 + j, 1.6, 1.4), S(-3.7, 0.6 + j, 2.6)][layout];
  const bay = [S(4.1, 7.5, 2.8), S(4.1, 7.5, 2.9), S(-7.5, -3.7, 0)][layout];
  const bed = layout === 1 ? [S(1.6, 4.1, 2.9)] : [];
  const segs = layout === 2 ? [bay, entry, lounge] : [lounge, entry, ...bed, ...(carport ? [] : [bay])];
  const L = segs[0].x0, R = segs[segs.length - 1].x1, porchZ = entry.z;

  h.walls(segs, -1, eave); h.floors(segs, -0.3, fl, [pick(r, CARPET), 0xb49a72, pick(r, CARPET), 0x9c968a]);
  h.roof(segs, eave, 0.44 + r() * 0.05, 0.6, r() < 0.45);

  // ---- street front
  const stripes = pick(r, [0x3f6b4a, 0xb5562b, 0x2f5876, 0x7a2f2b, 0xc08a2e] as const), awn = r() < 0.6 ? stripes : undefined;
  const lx = (lounge.x0 + lounge.x1) / 2, lw = Math.min(3.6, lounge.x1 - lounge.x0 - 1.4);
  h.window(lx, lounge.z, FRONT, 0.72, lw, 1.6, 3, { awning: awn });
  const doorX = layout === 2 ? entry.x0 + 1.15 : entry.x0 + 1.05;
  h.door(doorX, porchZ, FRONT, fl, pick(r, [0x7a4a2a, 0x8f3b2c, 0x3f5b4c, 0x4a2f22] as const));
  const ew = entry.x1 - doorX - 1.6;
  if (ew > 0.7) h.window(doorX + 1.35 + ew / 2, porchZ, FRONT, 1.0, Math.min(ew, 1.8), 1.2, 2);
  for (const b of bed) h.window((b.x0 + b.x1) / 2, b.z, FRONT, 1.0, 1.5, 1.25, 2, { awning: awn });

  // porch: a verandah across the recess, or a flat hood over the door
  const px0 = entry.x0, px1 = entry.x1, reach = Math.min(front, porchZ + 2.6);
  const iron = r() < 0.5, post = (x: number, z: number, top: number) => {
    if (iron) { g.mat(MAT.PMETAL, 0xe9e5da); for (const o of [-0.09, 0.09]) g.box(x + o, top / 2 + 0.05, z, 0.03, top - 0.1, 0.03); for (let k = 0; k < 5; k++) g.box(x, 0.4 + k * 0.42, z, 0.2, 0.025, 0.025, { rz: k % 2 ? 0.8 : -0.8 }); }
    else g.mat(MAT.BRICK, brick).box(x, 0.35, z, 0.36, 0.9, 0.36).mat(MAT.TIMBER, trim).box(x, (top + 0.8) / 2, z, 0.12, top - 0.8, 0.12);
  };
  g.mat(MAT.CONCRETE, 0xa8a091);
  if (layout !== 1) {
    const zf = reach, y0 = eave + 0.02, y1 = 2.3, zb = porchZ + 0.62;
    g.box((px0 + px1) / 2, -0.4, (porchZ + zf) / 2, px1 - px0, 1.1, zf - porchZ);
    g.mat(MAT.CONCRETE, 0x8f887b).box(doorX, -0.4, zf + 0.18, 1.6, 0.92, 0.36);
    const vl = layout === 2 ? lounge.z : 0, xb = layout === 2 && zf > vl + 0.7 ? px1 - 0.62 : px1;
    g.mat(MAT.CORRUGATED, 0xb9b4a4).push((px0 + xb) / 2, (y0 + y1) / 2 + 0.06, (zb + zf) / 2, Math.atan2(y0 - y1, zf - zb)).box(0, 0, 0, xb - px0 - 0.02, 0.05, Math.hypot(zf - zb, y0 - y1)).pop();
    g.mat(MAT.TIMBER, trim).box((px0 + xb) / 2, y1 - 0.03, zf - 0.06, xb - px0 - 0.02, 0.18, 0.08);
    post(xb - 0.25, zf - 0.12, y1 - 0.1); if (px1 - px0 > 4) post((px0 + xb) / 2 + 0.3, zf - 0.12, y1 - 0.1);
  } else {
    const pw = 2.3, z1 = porchZ + 1.35;
    g.box(doorX + 0.2, -0.4, (porchZ + z1) / 2, pw, 1.1, z1 - porchZ);
    g.mat(MAT.TIMBER, trim).box(doorX + 0.2, 2.42, (porchZ + z1) / 2 + 0.02, pw + 0.1, 0.2, z1 - porchZ - 0.02);
    post(doorX + 0.2 + pw / 2 - 0.2, z1 - 0.2, 2.34);
  }
  // planter under the lounge window, roses optional
  if (r() < 0.65) { g.mat(MAT.BRICK, shade(brick, 0.85)).box(lx, -0.28, lounge.z + 0.32, lw + 0.5, 1.4, 0.62).mat(MAT.FLAT, 0x4a3a2a).box(lx, 0.43, lounge.z + 0.31, lw + 0.3, 0.03, 0.44); h.shrubs(lx - lw / 2, lx + lw / 2, lounge.z + 0.32, r); }

  // ---- garage or carport end
  const bx = (bay.x0 + bay.x1) / 2, bw = bay.x1 - bay.x0;
  if (!carport) h.garage(bx, bay.z, bw - 0.95, 2.15, pick(r, [0xd8ceb2, 0x9a8f78, 0xe6e2d6, 0x6b4a38] as const), false);
  else {
    const z0 = back + 0.05, z1 = front - 0.5, ym = 2.4, x1 = bay.x1, x0 = bay.x0 + 0.62;
    g.mat(MAT.CONCRETE, 0x9f988b).box((bay.x0 + x1) / 2, -0.44, (z0 + z1 + 0.5) / 2, x1 - bay.x0, 1.04, z1 - z0 + 0.5);
    const cf = Math.max(porchZ, bay.z);
    g.mat(MAT.CORRUGATED, 0xa9aca8).box((x0 + x1) / 2 - 0.3, ym, (z0 + z1) / 2, x1 - x0 + 0.62, 0.05, z1 - z0);
    g.mat(MAT.PMETAL, trim).box(bx, ym, z1, bw, 0.22, 0.05).box(x1, ym, (z0 + z1) / 2, 0.05, 0.22, z1 - z0).box(bx, ym, z0, bw, 0.22, 0.05);
    g.mat(MAT.METAL, 0x8d8f8c); for (let i = 0; i < 4; i++) g.box(x1 - 0.12, ym / 2, z0 + 0.15 + ((z1 - z0 - 0.3) * i) / 3, 0.09, ym - 0.1, 0.09);
    for (let i = 0; i < 4; i++) g.box(bx, ym - 0.08, z0 + 0.15 + ((z1 - z0 - 0.3) * i) / 3, bw - 0.1, 0.1, 0.06);
    g.box(bay.x0 + 0.15, ym / 2, z1 - 0.15, 0.09, ym - 0.1, 0.09);
    h.bin(R + 0.45, cf - 1.2, RIGHT + 0.1, 0xb8321f); h.bin(R + 0.45, cf - 2.0, RIGHT - 0.08, 0xd9b41f); if (r() < 0.6) h.bin(R + 0.45, cf - 2.8, RIGHT + 0.2, 0x6fa03a);
    // shelves at the back: paint tins and a rolled swag nobody came back for
    g.mat(MAT.TIMBER, 0x7a6244).box(bx + 0.2, 0.95, back + 0.42, 2.0, 0.05, 0.5).box(bx - 0.75, 0.5, back + 0.42, 0.06, 0.9, 0.5).box(bx + 1.15, 0.5, back + 0.42, 0.06, 0.9, 0.5);
    for (let i = 0; i < 3; i++) g.mat(MAT.FLAT, [0xc9c4b4, 0x3d6d8c, 0xb5562b][i]).cyl(bx - 0.4 + i * 0.32, 1.1, back + 0.42, 0.1, 0.1, 0.24, 'y', 8);
    g.mat(MAT.FABRIC, 0x59603f).cyl(bx + 0.75, 1.13, back + 0.42, 0.15, 0.15, 0.7, 'x', 8);
  }

  // ---- sides and back
  const gl = layout === 2 ? bay : null, gr = layout < 2 && !carport;   // which side wall belongs to a garage
  const chim = r() < 0.55, midL = back + 5.0;
  if (gl) h.window(L, back + 2.1, LEFT, 1.0, 1.5, 1.2, 2); else { h.window(L, back + 1.9, LEFT, 1.0, 1.6, 1.2, 2); h.window(L, chim ? front - 1.35 : front - 2.6, LEFT, 1.0, chim ? 1.1 : 1.8, 1.25, 2, { awning: chim ? undefined : awn }); }
  h.window(L, gl ? front - 4.6 : midL, LEFT, 1.35, 0.7, 0.8, 1, { post: !!gl });
  h.window(R, back + 1.9, RIGHT, 1.0, 1.5, 1.2, 2);
  if (gr || carport) h.window(R, back + 4.9, RIGHT, gr ? 1.35 : 1.0, gr ? 0.8 : 1.5, gr ? 0.7 : 1.2, gr ? 1 : 2);
  else h.window(R, front - 3.0, RIGHT, 1.0, 1.8, 1.25, 2, { awning: awn });
  const bk = (f: number) => L + (R - L) * f;
  h.window(bk(0.14), back, BACK, 1.0, 1.7, 1.2, 2); h.window(bk(0.4), back, BACK, 0.25, 2.3, 2.05, 2, { post: false }); h.windows.push([bk(0.4), 1.0, back, BACK]);
  h.window(bk(0.62), back, BACK, 1.35, 0.7, 0.8, 1, { post: false }); h.window(bk(0.86), back, BACK, 1.05, 1.5, 1.15, 2);
  h.door(bk(0.73), back, BACK, fl, 0xcfc8b4, false);
  g.mat(MAT.CONCRETE, 0x9b9486).box(bk(0.4), -0.42, back - 0.5, 2.5, 1.1, 1.0).box(bk(0.73), -0.42, back - 0.4, 1.1, 1.1, 0.8);

  // ---- bolted on
  const top = s.h, chX = layout === 2 ? R : L, chS = layout === 2 ? 1 : -1;
  if (chim) h.chimney(chX, layout === 2 ? back + 5.0 : front - 3.3, chS, eave, top);
  if (!chim || r() < 0.4) h.aerial(bk(0.45), back + 2.6, top + 0.35); else h.dish(bk(0.6), back + 1.6);
  h.hotWater(bk(0.545), back, BACK); h.meterBox(L, back + 3.45, LEFT);
  const cool = r(); if (cool < 0.4) h.evap(bk(0.68), back + 2.9); else h.aircon(R, back + 3.5, RIGHT, cool < 0.7 && !carport ? 1.75 - 0.35 : 0.3);
  if (r() < 0.45) { const m = h.roofs[0]; h.solar(m.r, m.y, m.p, bk(cool < 0.4 ? 0.3 : 0.68), 3, 1); }
  g.mat(MAT.PMETAL, 0x8c8d88).cyl(bk(0.25), h.roofY(bk(0.25), back + 3) + 0.2, back + 3, 0.07, 0.07, 0.5, 'y', 7).cyl(bk(0.25), h.roofY(bk(0.25), back + 3) + 0.48, back + 3, 0.13, 0.05, 0.1, 'y', 7);
  h.downpipe(L + 0.2, back, BACK, eave); h.downpipe(R - 0.2, back, BACK, eave); h.downpipe(lounge.x0 + (layout === 2 ? 0.2 : 0.25), lounge.z, FRONT, eave);

  // ---- inside
  const zi = back + WALL_T, hall = back + 4.6, xl = L + WALL_T, xr = R - WALL_T;
  h.partition('x', hall, xl, xr, entry.x0 + 1.2, fl, eave, 0xd2c6a8);
  h.partition('z', bk(0.3), zi, hall - 0.05, hall - 0.8, fl, eave, 0x9fb3b8); h.partition('z', bk(0.68), zi, hall - 0.05, hall - 0.9, fl, eave, 0xd8c08f);
  segs.slice(1).forEach((q, i) => h.partition('z', q.x0, hall + 0.05, Math.min(q.z, segs[i].z) - WALL_T, hall + 0.9, fl, eave, 0xcdbf9f));
  h.furnish('bed', bk(0.15), fl, zi + 1.1, 0, pick(r, CLOTH)); h.furnish(r() < 0.5 ? 'cot' : 'bed', bk(0.85), fl, zi + 1.1, 0, pick(r, CLOTH)); h.furnish('kitchen', bk(0.5), fl, hall - 0.45, 0, 0xb08a55);
  h.furnish('couch', lx, fl, hall + 0.65, 0, pick(r, CLOTH)); h.furnish('table', bk(0.42), fl, zi + 1.7, 0, 0x8a5a34);

  // the small things that tell one veneer from the next. Chosen by what has been built already, so the design above never shifts
  const own = (layout * 3 + (chim ? 1 : 0) + Math.floor(cool * 10) + (mirrored ? 5 : 0)) % 5;
  h.gasBottles(bk(0.27), back, BACK); h.netBox(R, back + (own % 2 ? 6.1 : 2.95), RIGHT);
  if (own !== 2) h.hoseReel(bk(0.795), back, BACK);
  if (own === 0 || own === 3) h.whirly(bk(0.52), back + 1.7); else h.skylight(bk(0.54), 2.2);
  if (own === 1 || own === 4) h.barbecue(bk(0.4) + 0.75, 0.13, back - 0.6, 0); else h.pot(bk(0.4) - 0.95, 0.13, back - 0.65, 1, 0x5d6d3c);
  if (own < 3) { h.pot(doorX + 1.3, fl - 0.05, porchZ + 0.3, 0.95, [0x4d6236, 0x7a5a6a, 0x6d7548][own]); h.pot(doorX - 1.02, fl - 0.05, porchZ + 0.32, 0.75, 0x55703f); }
  if (own === 2) h.rainTank(L, back + 1.0 + 4.9, LEFT, 0x7d8c7a);

  const sign = r() < 0.22, m = h.finish(mirrored);
  h.number((mirrored ? -1 : 1) * (doorX - 0.86), 1.52, porchZ, [14, 7, 32, 5, 21][own], trim);
  if (sign) h.soldBoard((mirrored ? -1 : 1) * (layout === 2 ? lounge.x1 - 0.8 : lounge.x0 + 0.8), front + 0.8, 0.05);
  return m;
}

/** 1990s-2000s two-storey, the block-filler. */
function house2(s: Size, r: Rand): BuildingModel {
  const kx = s.w / 13, back = -s.d / 2, front = s.d / 2, e1 = 2.8, f2 = 3.05, e2 = 5.72, fl = 0.2;
  const metal = r() < 0.45, tile = metal ? pick(r, COLORBOND) : pick(r, [0x4a4a4d, 0xa24a2d, 0x6b5a4c, 0x8a5a45, 0x3d4046] as const);
  const render = pick(r, [0xe3d6b8, 0xd2b993, 0xc9c5ba, 0xd8a77c, 0xefe9da, 0xa9a294] as const), brick = pick(r, [0xb98a63, 0x9a4a34, 0xcdb68a, 0x7a4c3c] as const);
  const style = Math.floor(r() * 3);   // 0 all render, 1 brick below and render above, 2 all brick
  const wall = style === 0 ? MAT.RENDER : MAT.BRICK, wallCol = style === 0 ? render : brick, upMat = style === 2 ? MAT.BRICK : MAT.RENDER, upCol = style === 2 ? brick : render;
  const trim = pick(r, [0xefeadd, 0x4b5257, 0xd9ccb0, 0x5a6b5a] as const), mould = style === 2 ? undefined : shade(render, render > 0xe00000 ? 0.86 : 1.13);
  const h = new House({ wall, wallCol, trim, frame: pick(r, [0xe9e6dd, 0x3b3f42, 0xc8cac8] as const), roof: metal ? MAT.CORRUGATED : MAT.TILE, roofCol: tile, capCol: shade(tile, metal ? 0.95 : 0.82) }, back), g = h.g;
  const layout = r() < 0.5 ? 0 : 1, mirrored = r() < 0.5, pitch = 0.4 + r() * 0.08, gable = r() < 0.4;
  const S = (x0: number, x1: number, set: number): Seg => ({ x0: x0 * kx, x1: x1 * kx, z: front - set });
  const gar = S(-6.5, layout ? -1.1 : -0.6, 0), entry = layout ? S(-1.1, 1.5, 2.1) : S(-0.6, 1.9, 1.9), living = layout ? S(1.5, 6.5, 0.4) : S(1.9, 6.5, 1.9);
  const low = [gar, entry, living], up = layout ? [S(-6.5, 1.5, 2.9), S(1.5, 6.5, 0.4)] : [S(-6.5, -0.6, 0), S(-0.6, 6.5, 1.9)];
  const L = gar.x0, R = living.x1;

  h.walls(low, -1, e1); h.floors(low, -0.3, fl, [0x9c968a, 0xc7bba2, 0xb49a72]);
  h.walls(up, e1, e2, upMat, upCol, 0xe0d9ca); h.floors(up, e1 + 0.02, f2, [pick(r, CARPET), pick(r, CARPET)]);
  g.mat(MAT.INTERIOR, 0xe6e1d3); for (const q of low) g.quad([q.x0 + 0.02, e1, back + 0.02], [q.x1 - 0.02, e1, back + 0.02], [q.x1 - 0.02, e1, q.z - 0.02], [q.x0 + 0.02, e1, q.z - 0.02]);
  h.roof(up, e2, pitch, 0.5, gable);
  // band course between the floors
  const band = (x0: number, z0: number, x1: number, z1: number) => g.mat(MAT.RENDER, mould ?? 0xd9ccb0).box((x0 + x1) / 2, e1 + 0.06, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.1, 0.2, Math.abs(z1 - z0) + 0.1);
  band(L, back, L, up[0].z); band(R, back, R, up[1].z); band(L, back, R, back);
  if (layout) band(up[1].x0, up[1].z, R, up[1].z); else band(L, front, up[0].x1, front);

  // ---- street front
  const gx = (gar.x0 + gar.x1) / 2, shut = () => (r() < 0.3 ? 0.35 + r() * 0.4 : undefined);
  h.garage(gx, gar.z, Math.min(4.7, gar.x1 - gar.x0 - 0.7), 2.2, pick(r, [0xe2dccb, 0x55595b, 0xb09a78, 0x8c5a3c] as const), r() < 0.6);
  h.door((entry.x0 + entry.x1) / 2 - 0.25, entry.z, FRONT, fl, pick(r, [0x6d3f26, 0x2c3a44, 0x7e2b26, 0x3a2b22] as const));
  const lvx = (living.x0 + living.x1) / 2; h.window(lvx, living.z, FRONT, 0.6, layout ? 2.8 : 3.0, 1.8, 3, { surround: mould });
  let ux0: number, ux1: number, dz: number;   // balcony extents
  if (layout) {
    // garage wing with its own low roof dying into the upper wall; balcony over the entry
    h.hip({ x0: gar.x0 - 0.45, x1: gar.x1 + 0.35, z0: up[0].z, z1: front + 0.45 }, e1, 0.27, false, true);
    h.window(L + 1.55, up[0].z, FRONT, f2 + 1.12, 1.5, 1.15, 2, { surround: mould, shutter: shut() }); h.window(gar.x1 - 1.25, up[0].z, FRONT, f2 + 1.12, 1.3, 1.15, 2, { surround: mould });
    h.window((up[1].x0 + up[1].x1) / 2, up[1].z, FRONT, f2 + 0.75, 2.6, 1.5, 3, { surround: mould });
    ux0 = entry.x0 + 0.36; ux1 = entry.x1; dz = front - 0.15;
    h.window((entry.x0 + entry.x1) / 2 + 0.1, up[0].z, FRONT, f2 + 0.04, 1.6, 2.1, 2, { post: false });
  } else {
    h.window(gx - 1.45, front, FRONT, f2 + 0.8, 1.5, 1.4, 2, { surround: mould, shutter: shut() }); h.window(gx + 1.45, front, FRONT, f2 + 0.8, 1.5, 1.4, 2, { surround: mould });
    ux0 = up[1].x0; ux1 = r() < 0.6 ? up[1].x1 : up[1].x0 + 4.4; dz = front;
    h.window(ux0 + 1.9, up[1].z, FRONT, f2 + 0.04, 2.6, 2.1, 2, { post: false }); h.window(R - 1.5, up[1].z, FRONT, f2 + 0.85, 1.4, 1.3, 2, { surround: mould });
  }
  // balcony, columns, porch slab
  const wz = layout ? up[0].z : up[1].z, bw = ux1 - ux0, bm = (ux0 + ux1) / 2;
  h.windows.push([layout ? bm : ux0 + 1.9, f2 + 0.95, dz - 0.35, FRONT]);
  g.mat(MAT.CONCRETE, 0xb1aa9b).box(bm, f2 - 0.09, (wz + dz) / 2, bw - 0.02, 0.18, dz - wz);
  g.mat(MAT.RENDER, mould ?? 0xd9ccb0).box(bm, f2 - 0.1, dz - 0.02, bw, 0.34, 0.12); if (!layout) g.box(ux1 - 0.05, f2 - 0.1, (wz + dz) / 2, 0.12, 0.34, dz - wz);
  g.mat(MAT.CONCRETE, 0xa8a091).box((entry.x0 + ux1) / 2, -0.4, (entry.z + dz) / 2, ux1 - entry.x0, 1.12, dz - entry.z).box((entry.x0 + entry.x1) / 2, -0.44, dz + 0.2, 2.0, 1.0, 0.42);
  const round = r() < 0.5, cols = layout ? [ux0 + 0.2, ux1 - 0.22] : bw > 5 ? [entry.x1 + 0.1, ux1 - 0.25] : [entry.x1 + 0.1, ux1 - 0.25];
  for (const x of cols) { g.mat(MAT.RENDER, upMat === MAT.RENDER ? upCol : 0xe3d6b8); const ch = f2 - 0.26 - 0.16; if (round) g.cyl(x, 0.16 + ch / 2, dz - 0.25, 0.17, 0.14, ch, 'y', 8).box(x, 0.24, dz - 0.25, 0.42, 0.16, 0.42).box(x, f2 - 0.32, dz - 0.25, 0.4, 0.12, 0.4); else g.box(x, 0.16 + ch / 2, dz - 0.25, 0.34, ch, 0.34); }
  const rail = (x0: number, z0: number, x1: number, z1: number, glass: boolean) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.3)), ry = Math.atan2(z0 - z1, x1 - x0);
    g.push((x0 + x1) / 2, f2, (z0 + z1) / 2, 0, ry).mat(MAT.PMETAL, h.look.frame).box(0, 1.02, 0, len, 0.05, 0.07);
    for (let i = 0; i <= n; i++) g.box(-len / 2 + (len * i) / n, 0.5, 0, 0.05, 1.0, 0.05);
    if (glass) g.mat(MAT.GLASS, 0x7f9aa0).box(0, 0.53, 0, len, 0.8, 0.02); else { g.box(0, 0.12, 0, len, 0.04, 0.04); for (let i = 1, k = Math.round(len / 0.26); i < k; i++) g.box(-len / 2 + (len * i) / k, 0.56, 0, 0.028, 0.88, 0.028); }
    g.pop();
  };
  const glass = r() < 0.5; rail(ux0 + 0.05, dz - 0.05, ux1 - 0.05, dz - 0.05, glass); if (!layout) rail(ux1 - 0.05, dz - 0.05, ux1 - 0.05, wz + 0.03, glass); else rail(ux0 + 0.05, wz + 0.03, ux0 + 0.05, dz - 0.05, glass);
  if (r() < 0.6) h.shrubs(living.x0 + 0.5, living.x1 - 0.4, living.z + 0.45, r);

  // ---- sides and back
  h.window(L, back + 3.2, LEFT, 1.1, 1.4, 1.1, 2); h.window(L, back + 1.9, LEFT, f2 + 0.85, 1.4, 1.3, 2, { shutter: shut() }); h.window(L, back + 5.9, LEFT, f2 + 1.1, 1.0, 1.0, 1, { post: false });
  h.window(R, back + 2.3, RIGHT, 0.9, 1.7, 1.4, 2); h.window(R, back + 6.6, RIGHT, 0.9, 1.5, 1.4, 2, { post: false }); h.window(R, back + 2.3, RIGHT, f2 + 0.85, 1.5, 1.3, 2, { shutter: shut() }); h.window(R, back + 6.4, RIGHT, f2 + 0.85, 1.4, 1.3, 2);
  h.window(L + 2.6, back, BACK, 1.05, 1.8, 1.1, 2); h.window(1.9 * kx, back, BACK, 0.25, 3.4, 2.1, 3, { post: false }); h.windows.push([1.9 * kx, 1.0, back, BACK]);
  h.window(L + 2.2, back, BACK, f2 + 0.85, 1.6, 1.3, 2); h.window(0, back, BACK, f2 + 1.2, 0.9, 0.9, 1, { post: false }); h.window(R - 2.4, back, BACK, f2 + 0.85, 1.8, 1.3, 2);
  h.door(L + 4.6, back, BACK, fl, 0xd6d0c0, false);
  g.mat(MAT.CONCRETE, 0x9b9486).box(1.9 * kx, -0.42, back - 0.55, 4.2, 1.1, 1.1).box(L + 4.6, -0.42, back - 0.4, 1.1, 1.1, 0.8);
  h.hotWater(L + 0.9, back, BACK); h.meterBox(L, back + 5.4, LEFT); h.aircon(R, back + 4.4, RIGHT, 0.3);
  h.downpipe(L + 0.2, back, BACK, e2); h.downpipe(R - 0.2, back, BACK, e2); h.downpipe(R - 0.2, up[1].z, FRONT, e2, layout || ux1 < R - 0.1 ? 0 : f2 + 0.02); if (!layout) h.downpipe(L + 0.2, front, FRONT, e2);
  const m0 = h.roofs[0], kit = r();
  if (kit < 0.6) h.solar(m0.r, m0.y, m0.p, L + 5.2, 5, 1);
  if (kit > 0.35) h.evap(R - 3.4, back + 3.0);
  if (r() < 0.6) h.aerial(L + 4.2, back + 3.4, s.h + 0.3); else h.dish(L + 3.6, back + 3.4);

  // ---- inside
  const zi = back + WALL_T, xl = L + WALL_T, xr = R - WALL_T, hall = back + 4.8, uh = back + 4.4;
  h.partition('x', hall, xl, gar.x1, gar.x1 - 1.0, fl, e1, 0xd2c6a8); h.partition('z', gar.x1, hall + 0.05, entry.z - WALL_T, hall + 0.9, fl, e1, 0xd8d0bd); h.partition('z', living.x0, hall + 1.6, Math.min(entry.z, living.z) - WALL_T, hall + 2.1, fl, e1, 0xd8d0bd);
  h.partition('x', uh, xl, xr, 0.6, f2, e2, 0xd2c6a8); h.partition('z', L + 4.6, zi, uh - 0.05, uh - 0.8, f2, e2, 0xc9a9a0); h.partition('z', R - 4.6, zi, uh - 0.05, uh - 0.8, f2, e2, 0x9fb3b8); h.partition('z', up[0].x1, uh + 0.05, Math.min(up[0].z, up[1].z) - WALL_T, uh + 0.9, f2, e2, 0xd8d0bd);
  g.mat(MAT.TIMBER, 0x9a7347); for (let i = 0; i < 9; i++) g.box(gar.x1 + 0.6, fl + 0.15 + i * 0.3, hall + 2.1 - i * 0.26, 0.95, 0.06, 0.32);
  h.furnish('kitchen', L + 2.4, fl, hall - 0.45, 0, 0xc9bfa9); h.furnish('table', 1.2, fl, zi + 2.0, 0, 0x5d4030); h.furnish('couch', lvx, fl, hall + 0.8, 0, pick(r, CLOTH));
  h.furnish('bed', L + 2.2, f2, zi + 1.1, 0, pick(r, CLOTH)); h.furnish(r() < 0.5 ? 'cot' : 'bed', R - 2.3, f2, zi + 1.1, 0, pick(r, CLOTH)); h.furnish('bed', L + 2.8, f2, uh + 1.15, 0, pick(r, CLOTH));

  const own = (layout * 2 + (gable ? 1 : 0) + (glass ? 2 : 0)) % 4;
  if (own % 2) h.gasBottles(L + 6.0, back, BACK); else h.hoseReel(R - 0.8, back, BACK);
  h.netBox(L, back + 4.6, LEFT);

  const sign = r() < 0.18, m = h.finish(mirrored);
  h.number((mirrored ? -1 : 1) * ((entry.x0 + entry.x1) / 2 - 0.25 - 0.78), 1.5, entry.z, [18, 3, 26, 11][own], 0x8a8a86);
  if (sign) h.soldBoard((mirrored ? -1 : 1) * (R - 0.9), front + 0.8, -0.04);
  return m;
}

export const buildings: Record<string, (s: Size, r: Rand) => BuildingModel> = { house, house2 };
