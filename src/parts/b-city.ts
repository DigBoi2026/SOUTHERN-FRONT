// City buildings: walk-up brick flats, a six-storey regional office block and a Victorian town hall.
import { Geo, MAT, type BuildingModel, type Rand } from '../render/kit';

type Size = { w: number; d: number; h: number };
type Win = [number, number, number, number];
type P3 = [number, number, number];
const { BRICK, CORRUGATED, TILE, CONCRETE, WINDOW, TIMBER, RENDER, BLUESTONE, INTERIOR, PMETAL, SIGN, FLAT, FABRIC, METAL, LIGHT } = MAT;
const ALL = 'fklrtb', PI = Math.PI;
const pick = <T,>(r: Rand, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];

/** Axis-aligned box from corner to corner. `f` lists the faces wanted: f +z, k -z, l -x, r +x, t top, b bottom. UVs stay continuous between neighbours, so brick courses line up. */
function bx(g: Geo, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, f = ALL) {
  for (const c of f) {
    if (c === 'f') g.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    else if (c === 'k') g.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    else if (c === 'l') g.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    else if (c === 'r') g.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    else if (c === 't') g.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    else g.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  }
}
/** Two-sided sheet: used for roofs so they still read as solid once blown open. */
function sheet2(g: Geo, a: P3, b: P3, c: P3, d: P3 | null, t = 0.12) {
  const lo = (p: P3): P3 => [p[0], p[1] - t, p[2]];
  if (d) { g.quad(a, b, c, d); g.quad(lo(d), lo(c), lo(b), lo(a)); } else { g.tri(a, b, c); g.tri(lo(c), lo(b), lo(a)); }
}
/** Work on one wall at a time: +x runs to the viewer's right, +z points out of the wall, z = 0 is the wall face. */
type Side = { ry: number; len: number; off: number };
const sidesOf = (w: number, d: number): [Side, Side, Side, Side] => [{ ry: 0, len: w, off: d / 2 }, { ry: PI / 2, len: d, off: w / 2 }, { ry: PI, len: w, off: d / 2 }, { ry: -PI / 2, len: d, off: w / 2 }];
function onSide(g: Geo, s: Side, fn: () => void, inset = 0) { const o = s.off - inset; g.push(Math.sin(s.ry) * o, 0, Math.cos(s.ry) * o, 0, s.ry); fn(); g.pop(); }
function firing(s: Side, x: number, y: number, inset = 0): Win {
  const o = s.off - inset, c = Math.cos(s.ry), n = Math.sin(s.ry); return [x * c + n * o, y, -x * n + c * o, s.ry];
}
/** Outer walls with a lined inner face. */
function shell(g: Geo, w: number, d: number, y0: number, y1: number, mat: number, col: number, skip: number[] = [], lining = 0xcfc8b6, T = 0.25) {
  sidesOf(w, d).forEach((s, i) => {
    if (skip.includes(i)) return;
    onSide(g, s, () => {
      const e = i % 2 ? s.len / 2 - T : s.len / 2;
      g.mat(mat, col); bx(g, -e, e, y0, y1, -T, 0, i % 2 ? 'fkt' : ALL);
      g.mat(INTERIOR, lining); bx(g, -s.len / 2 + T, s.len / 2 - T, y0, y1, -T - 0.02, 0, 'k');
    });
  });
}

const GLASS_TINTS = [0x33434b, 0x2b3a42, 0x3c4a4e, 0x2f3d40, 0x4a5452];
interface WinOpt { panes?: number; frame?: number; sill?: number; sillMat?: number; t?: number; depth?: number; }
/** Framed window on the current wall; x is its centre, y its sill. */
function win(g: Geo, r: Rand, x: number, y: number, w: number, h: number, o: WinOpt = {}) {
  const n = o.panes ?? 2, t = o.t ?? 0.07, z = o.depth ?? 0.09, x0 = x - w / 2, x1 = x + w / 2;
  for (let i = 0; i < n; i++) { g.mat(WINDOW, pick(r, GLASS_TINTS)); bx(g, x0 + (w * i) / n, x0 + (w * (i + 1)) / n, y, y + h, 0, 0.03, 'f'); }
  g.mat(PMETAL, o.frame ?? 0xd8d6cc);
  bx(g, x0 - t, x0, y, y + h, 0, z, 'flr'); bx(g, x1, x1 + t, y, y + h, 0, z, 'flr'); bx(g, x0 - t, x1 + t, y + h, y + h + t, 0, z, 'ftb');
  for (let i = 1; i < n; i++) { const m = x0 + (w * i) / n; bx(g, m - 0.03, m + 0.03, y, y + h, 0, 0.07, 'f'); }
  g.mat(o.sillMat ?? CONCRETE, o.sill ?? 0xb9b4a6); bx(g, x0 - 0.12, x1 + 0.12, y - 0.12, y, 0, 0.16, 'flrtb');
}

// ---- lettering: strokes on a 2 x 4 grid, enough for the names over the doors ----
const FONT: Record<string, [number, number, number, number][]> = {
  A: [[0, 0, 0, 3], [2, 0, 2, 3], [0, 3, 1, 4], [1, 4, 2, 3], [0, 1.7, 2, 1.7]], B: [[0, 0, 0, 4], [0, 4, 1.7, 4], [0, 2, 1.8, 2], [0, 0, 2, 0], [1.8, 2, 1.7, 4], [2, 0, 1.9, 2]],
  C: [[0, 0, 0, 4], [0, 4, 2, 4], [0, 0, 2, 0]], D: [[0, 0, 0, 4], [0, 4, 1.5, 4], [0, 0, 1.5, 0], [1.5, 4, 2, 3], [2, 3, 2, 1], [2, 1, 1.5, 0]], E: [[0, 0, 0, 4], [0, 4, 2, 4], [0, 2, 1.6, 2], [0, 0, 2, 0]],
  F: [[0, 0, 0, 4], [0, 4, 2, 4], [0, 2, 1.6, 2]], H: [[0, 0, 0, 4], [2, 0, 2, 4], [0, 2, 2, 2]], I: [[1, 0, 1, 4]], K: [[0, 0, 0, 4], [0, 1.8, 2, 4], [0.6, 2.4, 2, 0]],
  L: [[0, 0, 0, 4], [0, 0, 2, 0]], N: [[0, 0, 0, 4], [2, 0, 2, 4], [0, 4, 2, 0]], O: [[0, 0, 0, 4], [2, 0, 2, 4], [0, 4, 2, 4], [0, 0, 2, 0]], R: [[0, 0, 0, 4], [0, 4, 2, 4], [2, 4, 2, 2], [0, 2, 2, 2], [0.8, 2, 2, 0]],
  S: [[0, 4, 2, 4], [0, 4, 0, 2], [0, 2, 2, 2], [2, 2, 2, 0], [0, 0, 2, 0]], T: [[1, 0, 1, 4], [0, 4, 2, 4]], U: [[0, 0, 0, 4], [2, 0, 2, 4], [0, 0, 2, 0]], W: [[0, 4, 0.4, 0], [0.4, 0, 1, 2.6], [1, 2.6, 1.6, 0], [1.6, 0, 2, 4]],
  '1': [[1, 0, 1, 4], [0.4, 3.3, 1, 4]], '2': [[0, 4, 2, 4], [2, 4, 2, 2], [0, 2, 2, 2], [0, 2, 0, 0], [0, 0, 2, 0]], '6': [[0, 0, 0, 4], [0, 4, 2, 4], [0, 2, 2, 2], [2, 2, 2, 0], [0, 0, 2, 0]], '7': [[0, 4, 2, 4], [2, 4, 0.8, 0]],
  '8': [[0, 0, 0, 4], [2, 0, 2, 4], [0, 4, 2, 4], [0, 2, 2, 2], [0, 0, 2, 0]], '9': [[2, 0, 2, 4], [0, 4, 2, 4], [0, 4, 0, 2], [0, 2, 2, 2], [0, 0, 2, 0]],
};
function text(g: Geo, s: string, x: number, y: number, z: number, h: number, maxW = 99) {
  const u0 = h / 4, adv = 3.1, wd = (s.length * adv - 1.1) * u0, sx = Math.min(1, maxW / wd) * u0, t = h * 0.075; let cx = x - ((s.length * adv - 1.1) * sx) / 2;
  for (const c of s) {
    for (const [a, b, p, q] of FONT[c] ?? []) {
      const X0 = cx + a * sx, Y0 = y + b * u0, X1 = cx + p * sx, Y1 = y + q * u0, l = Math.hypot(X1 - X0, Y1 - Y0), ux = ((X1 - X0) / l) * t, uy = ((Y1 - Y0) / l) * t;
      const A = X0 - ux, B = Y0 - uy, C = X1 + ux, D = Y1 + uy;
      g.quad([A + uy, B - ux, z], [C + uy, D - ux, z], [C - uy, D + ux, z], [A - uy, B + ux, z]);
    }
    cx += adv * sx;
  }
}
/** Hip roof with fascia and lined underside. Ridge runs along X. */
function hip(g: Geo, w: number, d: number, y: number, rise: number, mat: number, col: number, cz = 0) {
  const W = w / 2, D = d / 2, R = Math.max(0.4, W - D), a: P3 = [-W, y, cz + D], b: P3 = [W, y, cz + D], c: P3 = [W, y, cz - D], e: P3 = [-W, y, cz - D], p: P3 = [-R, y + rise, cz], q: P3 = [R, y + rise, cz];
  g.mat(mat, col); sheet2(g, a, b, q, p); sheet2(g, c, e, p, q); sheet2(g, b, c, q, null); sheet2(g, e, a, p, null);
  // ridge and hip capping
  for (const k of [-1, 1]) for (const m of [-1, 1]) {
    const o: P3 = [k * W, y, cz + m * D], u: P3 = [k * R, y + rise, cz], l = Math.hypot(W - R, D), sx = (D / l) * 0.13, sz = ((W - R) / l) * 0.13;
    const lft = (v: P3, e: number): P3 => [v[0] + sx * e * k, v[1] - 0.02, v[2] - sz * e * m], up = (v: P3): P3 => [v[0], v[1] + 0.11, v[2]];
    if (k * m > 0) { g.quad(lft(o, 1), lft(u, 1), up(u), up(o)); g.quad(up(o), up(u), lft(u, -1), lft(o, -1)); } else { g.quad(up(o), up(u), lft(u, 1), lft(o, 1)); g.quad(lft(o, -1), lft(u, -1), up(u), up(o)); }
  }
  bx(g, -R - 0.1, R + 0.1, y + rise - 0.04, y + rise + 0.1, cz - 0.12, cz + 0.12, 'fklrt');
}

// ------------------------------------------------------------------ flats
const FLATS = [
  { brick: 0xc4ab7e, dark: 0x7a5a42, trim: 0xe6e0d0, pop: 0x4f7f86 },   // cream brick, sea-green panels
  { brick: 0x99543c, dark: 0xb59a72, trim: 0xe3dccb, pop: 0xd9b04a },   // red brick, mustard panels
  { brick: 0x74503c, dark: 0xb08c62, trim: 0xd9d0bd, pop: 0xb85f3a },   // chocolate brick, burnt orange panels
  { brick: 0xb27a56, dark: 0x6b4534, trim: 0xeae4d6, pop: 0x6f8a5c },   // apricot brick, olive panels
] as const;
function flats(s: Size, r: Rand): BuildingModel {
  const g = new Geo(), windows: Win[] = [], c = pick(r, FLATS), tiled = r() < 0.5, W = s.w / 2, D = s.d / 2, T = 0.25;
  const n = tiled ? 3 : 4, y0 = 0.3, top = tiled ? s.h * 0.75 : s.h - 0.7, fh = (top - y0) / n, B = 1.7, zb = D - 4.6, rail = Math.floor(r() * 3), towel = [0xc8553d, 0x3f77a6, 0xe8e2d0, 0xd8a93b, 0x5f8f6a];
  const S = sidesOf(s.w, s.d);
  // footing, floor and walls
  g.mat(CONCRETE, 0x9a958a); bx(g, -W - 0.04, W + 0.04, -1, y0, -D - 0.04, D + 0.04, 'fklrt');
  g.mat(INTERIOR, 0xa08c70); bx(g, -W + T, W - T, y0, y0 + 0.02, -D + T, D - T, 't');
  shell(g, s.w, s.d, y0, top, BRICK, c.brick, [0]);
  for (const k of [-1, 1]) {
    const a = k < 0 ? -W : B, b = k < 0 ? -B : W, i0 = k < 0 ? -W + T : B + T, i1 = k < 0 ? -B - T : W - T;
    g.mat(BRICK, c.brick); bx(g, a, b, y0, top, D - T, D);
    g.mat(INTERIOR, 0xd3cbb8); bx(g, i0, i1, y0, top, D - T - 0.02, D, 'k');
    // stairwell flank
    g.mat(BRICK, c.dark); if (k < 0) bx(g, -B - T, -B, y0, top, zb, D - T, 'r'); else bx(g, B, B + T, y0, top, zb, D - T, 'l');
    g.mat(INTERIOR, 0xd3cbb8); if (k < 0) bx(g, -B - T, -B, y0, top, zb, D - T, 'l'); else bx(g, B, B + T, y0, top, zb, D - T, 'r');
    // rooms: a cross wall and a passage wall per side
    g.mat(INTERIOR, 0xc6bfae); bx(g, i0, i1, y0, top, zb - 0.7, zb - 0.58, 'fk'); bx(g, k * 5.2 - 0.06, k * 5.2 + 0.06, y0, top, -D + T, zb - 0.7, 'lr');
  }
  g.mat(BRICK, c.dark); bx(g, -B, B, y0, top, zb - T, zb, 'fk'); g.mat(INTERIOR, 0xc6bfae); bx(g, -0.1, 0.1, y0, top, -D + T, zb - T, 'lr');
  // floors, and the slab edge showing on the outside
  for (let i = 1; i <= n; i++) {
    const y = y0 + i * fh;
    g.mat(INTERIOR, i === n ? 0xd9d3c4 : 0xa08c70); bx(g, -W + T, -B - T, y - 0.2, y, -D + T, D - T, 'tbr'); bx(g, B + T, W - T, y - 0.2, y, -D + T, D - T, 'tbl'); bx(g, -B - T, B + T, y - 0.2, y, -D + T, zb - T, 'tbf');
    g.mat(CONCRETE, c.trim);
    for (const q of [1, 2, 3]) onSide(g, S[q], () => bx(g, -S[q].len / 2 - 0.05, S[q].len / 2 + 0.05, y - 0.22, y, 0, 0.05, 'ftb'));
    bx(g, -W - 0.05, -B, y - 0.22, y, D, D + 0.05, 'ftbr'); bx(g, B, W + 0.05, y - 0.22, y, D, D + 0.05, 'ftbl');
  }
  // open stairwell: landings at floor level to the street, half landings at the back
  const zl = D - 1.35, zh = zb + 1.0;
  for (let i = 0; i < n; i++) {
    const y = y0 + i * fh, ym = y + fh / 2;
    if (i > 0) {
      g.mat(CONCRETE, 0xbdb7a8); bx(g, -B, B, y - 0.18, y, zl, D, 'fktb');
      if (rail === 1) { g.mat(PMETAL, c.trim); for (let q = 0; q < 13; q++) { const x = -B + 0.13 + (q * (2 * B - 0.26)) / 12; bx(g, x - 0.02, x + 0.02, y, y + 1, D - 0.08, D - 0.04, 'fk'); } }
      else { g.mat(PMETAL, c.pop); bx(g, -B, B, y + 0.1, y + 0.92, D - 0.1, D - 0.05, 'fktb'); }
      g.mat(PMETAL, c.trim); bx(g, -B, B, y + 1, y + 1.06, D - 0.11, D - 0.03, 'fktb');
    }
    if (i < n - 1) {
      g.mat(CONCRETE, 0xaca696); bx(g, -B, B, ym - 0.16, ym, zb, zh, 'ftb');
      g.profile([[zl, y], [zh, ym], [zh, ym - 0.24], [zl, y - 0.24]], B / 2 + 0.03, B - 0.1); g.profile([[zh, ym], [zl, y + fh], [zl, y + fh - 0.24], [zh, ym - 0.24]], -B / 2 - 0.03, B - 0.1);
      g.mat(PMETAL, c.trim); g.profile([[zl, y + 0.95], [zh, ym + 0.95], [zh, ym + 0.87], [zl, y + 0.87]], 0.06, 0.05);
    }
    // front doors facing each other over the landing, and the landing light
    for (const k of [-1, 1]) { g.mat(TIMBER, pick(r, [0x7a4a2c, 0x5c6f63, 0x8c6a44])); const z = D - 0.9; bx(g, k * B - 0.04, k * B + 0.04, y, y + 2.05, z - 0.42, z + 0.42, k < 0 ? 'rtfk' : 'ltfk'); }
    g.mat(LIGHT, 0xffe2ae); bx(g, -0.14, 0.14, y + fh - 0.3, y + fh - 0.2, zl + 0.45, zl + 0.65, 'fkb');
  }
  // header with the name of the block, and the entry canopy
  g.mat(RENDER, c.trim); bx(g, -B, B, top - 0.76, top, D - 0.2, D + 0.06, 'fkb'); g.mat(SIGN, 0x2f2c28); text(g, pick(r, ['ROSELLA', 'BANKSIA', 'WARATAH', 'CORELLA', 'KIORA']), 0, top - 0.62, D + 0.09, 0.42, 2.9);
  g.mat(CONCRETE, c.trim); bx(g, -B - 0.5, B + 0.5, y0 + fh - 0.42, y0 + fh - 0.24, D + 0.05, D + 1.15, 'flrtb');
  g.mat(PMETAL, 0x4b4d4e); for (const k of [-1, 1]) g.cyl(k * (B + 0.35), (y0 + fh) / 2 - 0.2, D + 1.02, 0.045, 0.045, y0 + fh - 0.42, 'y', 5, false);
  g.mat(CONCRETE, 0xaaa495); bx(g, -B, B, 0, 0.15, D, D + 0.6, 'flrt');
  // letterboxes, one per flat
  g.mat(BRICK, c.dark); bx(g, B + 0.15, B + 1.25, 0, 1.25, D + 0.7, D + 1.1, 'fklrt'); g.mat(PMETAL, 0xd4d2ca); for (let q = 0; q < n * 2; q++) { const x = B + 0.2 + (q % 4) * 0.255, y = 0.9 - Math.floor(q / 4) * 0.28; bx(g, x, x + 0.21, y, y + 0.22, D + 1.1, D + 1.13, 'f'); }

  // street front: a bedroom window and a balcony either side of the stair, every floor
  const bx0 = 3.95, bx1 = W - 0.35, bc = (bx0 + bx1) / 2;
  for (let i = 0; i < n; i++) {
    const y = y0 + i * fh;
    onSide(g, S[0], () => {
      for (const k of [-1, 1]) {
        win(g, r, k * 2.85, y + 0.95, 1.3, 1.35, { frame: c.trim });
        win(g, r, k * bc, y + 0.14, 2.5, 2.08, { panes: 3, frame: c.trim });
        const a = Math.min(k * bx0, k * bx1), b = Math.max(k * bx0, k * bx1);
        if (i === 0) { g.mat(CONCRETE, 0xa7a193); bx(g, a, b, 0, y, 0, 1.1, 'flrt'); }
        else { g.mat(CONCRETE, c.trim); bx(g, a, b, y - 0.2, y, 0, 1.15, 'flrtb'); }
        if (rail === 0) { g.mat(BRICK, c.dark); bx(g, a, b, y, y + 0.85, 1.0, 1.12, 'fklr'); bx(g, a, a + 0.1, y, y + 0.85, 0, 1.0, 'lr'); bx(g, b - 0.1, b, y, y + 0.85, 0, 1.0, 'lr'); g.mat(CONCRETE, c.trim); bx(g, a - 0.03, b + 0.03, y + 0.85, y + 0.93, 0.97, 1.15, 'fktb'); }
        else {
          if (rail === 1) { g.mat(PMETAL, c.trim); for (let q = 0; q <= 15; q++) { const x = a + 0.05 + (q * (b - a - 0.1)) / 15; bx(g, x - 0.02, x + 0.02, y, y + 0.95, 1.04, 1.07, 'fk'); } }
          else { g.mat(PMETAL, c.pop); bx(g, a, b, y + 0.12, y + 0.84, 1.03, 1.08, 'fktb'); }
          g.mat(PMETAL, rail === 1 ? c.trim : c.pop); bx(g, a, a + 0.04, y + 0.12, y + 0.84, 0, 1.03, 'lr'); bx(g, b - 0.04, b, y + 0.12, y + 0.84, 0, 1.03, 'lr');
          g.mat(PMETAL, c.trim); bx(g, a, b, y + 0.95, y + 1.01, 1.0, 1.1, 'fktb');
        }
        // how people live: towels on the rail, an air conditioner, a pot plant, a chair
        const q = r();
        if (q < 0.4) { const x = a + 0.5 + r() * 2, tw = 0.6 + r() * 0.3; g.mat(FABRIC, pick(r, towel)); bx(g, x, x + tw, y + 0.3, y + 1.04, 1.13, 1.17, 'fkltr'); }
        else if (q < 0.7) { g.mat(PMETAL, 0xd9d8d1); bx(g, a + 0.15, a + 0.95, y, y + 0.62, 0.2, 0.5, 'flrt'); g.mat(FLAT, 0x55585a); bx(g, a + 0.25, a + 0.7, y + 0.1, y + 0.52, 0.5, 0.52, 'f'); }
        else { g.mat(FLAT, 0x9b5a3c).cyl(b - 0.5, y + 0.2, 0.55, 0.16, 0.22, 0.4, 'y', 6, false); g.mat(MAT.LEAF, 0x5f7a45).sphere(b - 0.5, y + 0.85, 0.55, 0.36, 0.55, 0.36, 6, 4); }
      }
    });
    if (i < 3) for (const k of [-1, 1]) windows.push(i === 0 ? firing(S[0], k * 2.85, y + 0.95) : firing(S[0], k * bc, y + 0.9));
    for (const q of [1, 3]) {
      onSide(g, S[q], () => { win(g, r, -4.6, y + 0.95, 1.7, 1.3, { frame: c.trim }); win(g, r, -0.6, y + 1.45, 0.65, 0.8, { panes: 1, frame: c.trim }); win(g, r, 3.9, y + 0.95, 1.7, 1.3, { frame: c.trim }); });
      if (i === 1 || i === n - 1) windows.push(firing(S[q], i === 1 ? -4.6 : 3.9, y + 0.95));
    }
    onSide(g, S[2], () => { for (const k of [-1, 1]) { win(g, r, k * 6.2, y + 0.95, 1.7, 1.3, { frame: c.trim }); win(g, r, k * 2.2, y + 1.05, 1.1, 1.15, { frame: c.trim }); } });
    if (i > 0 && i < 3) windows.push(firing(S[2], i === 1 ? 6.2 : -6.2, y + 0.95));
  }
  // balcony posts, top awning, downpipes
  g.mat(PMETAL, c.trim); for (const k of [-1, 1]) for (const x of [bx0 + 0.08, bx1 - 0.08]) bx(g, k * x - 0.04, k * x + 0.04, 0, top - 0.1, D + 1.015, D + 1.105, 'fklr');
  if (!tiled) { g.mat(CONCRETE, c.trim); for (const k of [-1, 1]) bx(g, Math.min(k * bx0, k * bx1), Math.max(k * bx0, k * bx1), top - 0.2, top - 0.04, D, D + 1.18, 'flrtb'); }
  onSide(g, S[2], () => {
    for (const x of [-4.1, -0.5, 0.5, 4.1]) { g.mat(PMETAL, Math.abs(x) < 1 ? 0xc9c2b0 : c.trim); bx(g, x - 0.06, x + 0.06, 0, top + (Math.abs(x) < 1 && !tiled ? 0.35 : 0), 0.05, 0.17, 'flrt'); }
    for (const k of [-1, 1]) { g.mat(PMETAL, 0xdedcd2); g.cyl(k * 1.15, 0.85, 0.4, 0.27, 0.27, 1.5, 'y', 8); bx(g, k * 3.2 - 0.3, k * 3.2 + 0.3, 0, 0.62, 0.06, 0.4, 'flrt'); }
    g.mat(PMETAL, 0x7d8486); bx(g, -0.42, 0.42, 0.7, 1.6, 0, 0.22, 'flrtb');   // meter box
  });
  // roof
  const aerial = (x: number, z: number, y: number, h: number) => { g.mat(METAL, 0x9a9c9c); bx(g, x - 0.025, x + 0.025, y, y + h, z - 0.025, z + 0.025, 'fklr'); bx(g, x - 0.7, x + 0.7, y + h - 0.12, y + h - 0.08, z - 0.02, z + 0.02); for (const q of [-0.6, -0.3, 0.05, 0.4]) bx(g, x + q - 0.015, x + q + 0.015, y + h - 0.12, y + h - 0.09, z - 0.4 - q * 0.15, z + 0.4 + q * 0.15, 'lrt'); };
  if (tiled) {
    const e = 0.6, rise = s.h - top - 0.1, tc = pick(r, [0x8f4a36, 0x6f4b3e, 0x565453]);
    g.mat(PMETAL, c.trim); bx(g, -W - e, W + e, top - 0.02, top + 0.16, -D - e, D + e, 'fklrb');
    // the balconies stay under the eaves
    for (const k of [-1, 1]) { g.mat(CORRUGATED, 0xcfccc0); const a = Math.min(k * bx0, k * bx1), b = Math.max(k * bx0, k * bx1); sheet2(g, [a, top - 0.32, D + 1.18], [b, top - 0.32, D + 1.18], [b, top - 0.04, D], [a, top - 0.04, D], 0.05); }
    hip(g, s.w + 2 * e + 0.1, s.d + 2 * e + 0.1, top + 0.16, rise, TILE, tc);
    g.mat(PMETAL, 0x8b8d8a); g.cyl(3, top + rise * 0.72, -3.1, 0.07, 0.07, 1, 'y', 6); g.cyl(-3.4, top + rise * 0.72, -3.1, 0.07, 0.07, 1, 'y', 6);
    aerial(-1.6, -0.5, s.h - 0.3, 1.9); aerial(4.4, -2.6, top + rise * 0.55, 1.7);
  } else {
    g.mat(INTERIOR, 0x7f7b73); bx(g, -W + T, W - T, top - 0.02, top + 0.1, -D + T, D - T, 'tb');
    g.mat(CONCRETE, c.trim); bx(g, -B - T, B + T, top - 0.04, top + 0.02, zb - T, D - T, 'b');
    for (const q of S) onSide(g, q, () => { const L = q.len / 2, e = q === S[0] || q === S[2] ? L : L - 0.2; g.mat(BRICK, c.dark); bx(g, -e, e, top, top + 0.55, -0.2, 0, 'fklr'); g.mat(PMETAL, c.trim); bx(g, -L - 0.06, L + 0.06, top + 0.55, top + 0.66, -0.26, 0.06, 'fkt'); });
    g.mat(BRICK, c.brick); bx(g, -1.3, 1.3, top + 0.1, top + 1.5, zb - 1.6, zb + 0.8, 'fklr'); g.mat(PMETAL, 0xb7b5aa); bx(g, -1.45, 1.45, top + 1.5, top + 1.62, zb - 1.75, zb + 0.95); g.mat(PMETAL, 0x5d6a6c); bx(g, -0.42, 0.42, top + 0.1, top + 1.4, zb - 1.63, zb - 1.6, 'k');
    // solar hot water, whirlybird, aerials
    for (const k of [-1, 1]) { const x = k * 5; g.mat(METAL, 0xc4c8c8).cyl(x, top + 1.05, -2.9, 0.26, 0.26, 1.9, 'x', 8); g.mat(MAT.GLASS, 0x25313c); g.box(x, top + 0.62, -1.8, 1.9, 0.08, 2.1, { rx: 0.38 }); }
    g.mat(METAL, 0xb4b6b4).cyl(-4, top + 0.3, 3.4, 0.16, 0.16, 0.45, 'y', 6, false).sphere(-4, top + 0.65, 3.4, 0.24, 0.2, 0.24, 7, 4);
    aerial(1.0, zb + 0.4, top + 1.6, 1.8); aerial(-6.6, -5.5, top + 0.1, 2.3);
  }
  return { geo: g, windows };
}

// ------------------------------------------------------------------ office
const OFFICE = [
  { panel: 0xc9c0ac, brick: 0x6e4a37, frame: 0x4a3f34, glass: [0x3a3429, 0x443c2e, 0x332f28, 0x4d4637], sign: 0x3a2f27 },   // buff precast, bronze glass
  { panel: 0xd6d3c9, brick: 0x8d5a40, frame: 0x2f3436, glass: [0x2c3c44, 0x344850, 0x27343a, 0x40545a], sign: 0x24405a },   // white precast, grey glass
  { panel: 0xa58f73, brick: 0x55423a, frame: 0xc9bfa8, glass: [0x34403c, 0x2b3734, 0x3d4a45, 0x4a5650], sign: 0xf0e8d6 },   // brown exposed aggregate
] as const;
function office(s: Size, r: Rand): BuildingModel {
  const g = new Geo(), windows: Win[] = [], c = pick(r, OFFICE), W = s.w / 2, D = s.d / 2, I = 0.5, y0 = 0.3, gf = 3.5, floors = 5, fh = (s.h - 2.7 - gf) / floors, roof = gf + floors * fh, S = sidesOf(s.w, s.d), back = 2.2, fins = r() < 0.5;
  const wI = s.w - 2 * I, dI = s.d - 2 * I, coreZ0 = -4.2, coreZ1 = 2.2, coreX = -W + 4.6, lo = 0.8, hi = fh - 0.6;
  g.mat(CONCRETE, 0x9b978d); bx(g, -W, W, -1, y0, -D, D, 'fklrt');
  g.mat(INTERIOR, 0x8d8678); bx(g, -W + I + 0.25, W - I - 0.25, y0, y0 + 0.02, -D + I + 0.25, D - back, 't');
  // ground floor: brick sides and back, glass lobby set back behind the columns
  shell(g, wI, dI, y0, gf, BRICK, c.brick, [0]);
  g.mat(RENDER, 0x5a544b); bx(g, -W + I + 0.25, W - I - 0.25, y0, gf, D - back - 0.25, D - back, 'fk');
  g.mat(CONCRETE, 0xc4bfb2); bx(g, -W + 0.1, W - 0.1, gf - 0.53, gf - 0.5, -D + 0.1, D - 0.1, 'b');   // undercroft soffit
  g.push(0, 0, D - back);
  const lob = 10, lw = (wI - 0.6) / lob;
  for (let i = 0; i < lob; i++) { const x = -wI / 2 + 0.3 + i * lw; if (i === 4 || i === 5) continue; g.mat(WINDOW, pick(r, c.glass)); bx(g, x, x + lw, y0 + 0.35, gf - 0.65, 0, 0.03, 'f'); g.mat(PMETAL, c.frame); bx(g, x - 0.05, x + 0.05, y0, gf - 0.55, 0, 0.12, 'flr'); bx(g, x, x + lw, y0, y0 + 0.35, 0, 0.1, 'ft'); }
  g.mat(WINDOW, 0x4c5a5c); bx(g, -lw + 0.1, -0.05, y0 + 0.05, y0 + 2.2, 0, 0.03, 'f'); bx(g, 0.05, lw - 0.1, y0 + 0.05, y0 + 2.2, 0, 0.03, 'f');
  g.mat(PMETAL, 0xc9ccca); for (const x of [-lw, -0.05, lw - 0.1]) bx(g, x, x + 0.1, y0, y0 + 2.3, 0, 0.16, 'flr'); bx(g, -lw, lw, y0 + 2.2, y0 + 2.42, 0, 0.18, 'ftb'); for (const x of [-0.18, 0.13]) bx(g, x, x + 0.05, y0 + 0.8, y0 + 1.5, 0.05, 0.16, 'flr');
  g.mat(LIGHT, 0xfff0cf); for (const x of [-6, -2, 2, 6]) bx(g, x - 0.4, x + 0.4, gf - 0.6, gf - 0.56, 0.9, 1.1, 'fkb');
  g.pop();
  // columns to the street, canopy, steps with a ramp beside them
  g.mat(CONCRETE, c.panel); for (let i = 0; i < 6; i++) { const x = -W + 0.45 + (i * (s.w - 0.9)) / 5; bx(g, x - 0.35, x + 0.35, y0, gf - 0.5, D - 0.75, D - 0.05, 'fklr'); }
  g.mat(PMETAL, c.sign); bx(g, -2.6, 2.6, gf - 0.72, gf - 0.42, D - 0.05, D + 1.18, 'flrtb');
  g.mat(CONCRETE, 0xb5b0a4); bx(g, -2.2, 2.2, -0.1, 0.15, D, D + 0.45, 'flrt');
  g.profile([[D, 0.29], [D + 1.15, 0.29], [D + 1.15, 0], [D, 0]], 2.9, 1.3); g.push(3.55, 0, D + 0.6, 0, PI / 2); g.profile([[0, 0.29], [3.6, 0], [0, 0]], 0, 1.1); g.pop();
  g.mat(PMETAL, 0xc9ccca); bx(g, 2.3, 3.5, 1.15, 1.2, D + 1.08, D + 1.13, 'fkt'); for (const x of [2.3, 3.45]) bx(g, x, x + 0.05, 0.1, 1.15, D + 1.08, D + 1.13, 'fklr'); g.box(5.3, 1.02, D + 1.1, 3.62, 0.05, 0.05, { rz: -0.08 }); for (const x of [5.3, 7]) bx(g, x, x + 0.05, 0, 1.0 - (x - 5.3) * 0.08, D + 1.08, D + 1.12, 'fklr');

  // structure behind the ribbons, then the precast bands that stand out in front of them
  shell(g, wI, dI, gf - 0.5, roof, RENDER, 0x4b4740, [], 0xcac6ba);
  const bays: [number, number, number][] = [];    // side, x0, x1 of each run of glass (local)
  const e0 = W - I, e1 = D - I;
  bays.push([0, -e0, e0], [1, -e1, e1], [2, -e0, e0], [3, -e1, coreZ0], [3, coreZ1, e1]);
  for (let i = 0; i <= floors; i++) {
    const y = gf + i * fh, a = i === 0 ? y - 0.55 : y - 0.6, b = i === floors ? y + 0.75 : y + lo;
    for (let q = 0; q < 4; q++) onSide(g, S[q], () => {
      const L = S[q].len / 2, e = q % 2 ? L - I : L; g.mat(CONCRETE, c.panel);
      if (q === 3) { bx(g, -e, coreZ0, a, b, -I, 0, i === floors ? 'fktb' : 'ftb'); bx(g, coreZ1, e, a, b, -I, 0, i === floors ? 'fktb' : 'ftb'); }
      else bx(g, -e, e, a, b, -I, 0, (q % 2 ? 'ftb' : 'flrtb') + (i === floors ? 'k' : ''));
      // open joints between the precast panels
      g.mat(FLAT, 0x4f4a42); const jn = q % 2 ? 6 : 7; for (let j = 1; j < jn; j++) { const x = -L + (j * 2 * L) / jn; if (q === 3 && x > coreZ0 - 0.1 && x < coreZ1 + 0.1) continue; bx(g, x - 0.02, x + 0.02, a, b, 0, 0.012, 'f'); }
    });
    if (i === floors) continue;
    g.mat(INTERIOR, 0x8d8678); bx(g, -W + I + 0.25, W - I - 0.25, y - 0.25, y, -D + I + 0.25, D - I - 0.25, 'tb');
    for (const [q, x0, x1] of bays) onSide(g, S[q], () => {
      const n = Math.max(2, Math.round((x1 - x0) / 1.75)), st = (x1 - x0) / n;
      for (let j = 0; j < n; j++) {
        const x = x0 + j * st, ac = r() < 0.05;
        g.mat(WINDOW, r() < 0.14 ? 0x9b9686 : pick(r, c.glass)); bx(g, x, x + st, y + lo, y + hi, 0, 0.03, 'f');
        if (j) { g.mat(fins ? CONCRETE : PMETAL, fins ? c.panel : c.frame); if (fins && j % 2 === 0) bx(g, x - 0.09, x + 0.09, y + lo, y + hi, 0, I - 0.08, 'flr'); else { g.mat(PMETAL, c.frame); bx(g, x - 0.04, x + 0.04, y + lo, y + hi, 0, 0.1, 'f'); } }
        if (ac) { g.mat(PMETAL, 0xd2d0c6); bx(g, x + st / 2 - 0.35, x + st / 2 + 0.35, y + lo, y + lo + 0.45, 0, I + 0.12, 'flrt'); }
      }
      if (!fins) { g.mat(CONCRETE, c.panel); bx(g, x0, x1, y + hi - 0.06, y + hi, 0, I + 0.35, 'ftblr'); }   // sun hood over the glass
    }, I);
  }
  // concrete corner posts carry the ribbons round the corners
  g.mat(CONCRETE, c.panel); for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = a * (W - I), z = b * (D - I); bx(g, x - 0.18, x + 0.18, gf, roof, z - 0.18, z + 0.18, 'fklr'); }
  // brick lift and stair core, taller than the rest, with slot windows
  const ct = s.h - 0.2;
  g.mat(BRICK, c.brick); bx(g, -W - 0.12, -W + 0.2, 0, ct, coreZ0, coreZ1, 'flkt'); bx(g, coreX - 0.25, coreX, roof, ct, coreZ0, coreZ1, 'flkrt'); bx(g, -W + 0.2, coreX - 0.25, roof, ct, coreZ1 - 0.25, coreZ1, 'fk'); bx(g, -W + 0.2, coreX - 0.25, roof, ct, coreZ0, coreZ0 + 0.25, 'fk');
  g.mat(INTERIOR, 0xb8b4a8); bx(g, coreX - 0.25, coreX, y0, roof, coreZ0, coreZ1, 'lrfk'); bx(g, -W + I + 0.25, coreX, y0, roof, coreZ1 - 0.2, coreZ1, 'fk'); bx(g, -W + I + 0.25, coreX, y0, roof, coreZ0, coreZ0 + 0.2, 'fk'); bx(g, -W + 0.2, coreX, y0, roof, -1.1, -0.9, 'fk');
  g.mat(CONCRETE, c.panel); bx(g, -W - 0.22, coreX + 0.1, ct, ct + 0.2, coreZ0 - 0.1, coreZ1 + 0.1);
  onSide(g, S[3], () => { for (const x of [coreZ0 + 1.5, coreZ1 - 1.5]) { for (let i = 0; i < 6; i++) { const y = i === 0 ? 1.2 : gf + (i - 1) * fh + 0.5; g.mat(WINDOW, c.glass[i % 4]); bx(g, x - 0.28, x + 0.28, y, y + 1.9, 0, 0.15, 'f'); } g.mat(CONCRETE, c.panel); for (const k of [-0.42, 0.28]) bx(g, x + k, x + k + 0.14, 1.0, ct - 0.5, 0.12, 0.3, 'flrtb'); } });
  // interior partitions
  g.mat(INTERIOR, 0xc3bfb2); bx(g, coreX, W - I - 0.25, y0, roof, -0.06, 0.06, 'fk'); bx(g, 3.4, 3.52, y0, roof, -D + I + 0.25, 0, 'lr');

  // ground floor sides and back: offices, loading dock, louvres
  onSide(g, S[1], () => { for (const x of [-5.6, -2, 1.6, 5.2]) win(g, r, x, 1.2, 2.2, 1.3, { frame: c.frame }); }, I);
  onSide(g, S[3], () => { win(g, r, -6.4, 1.2, 2.2, 1.3, { frame: c.frame }); win(g, r, 5.2, 1.2, 2.2, 1.3, { frame: c.frame }); }, I);
  onSide(g, S[2], () => {
    g.mat(CORRUGATED, 0x8f979a); bx(g, -6.4, -2.6, y0, 2.85, 0, 0.05, 'f'); g.mat(PMETAL, 0xd2a72c); bx(g, -6.6, -6.4, 0.3, 2.95, 0, 0.14, 'flr'); bx(g, -2.6, -2.4, 0.3, 2.95, 0, 0.14, 'flr');
    g.mat(PMETAL, 0x5b6365); bx(g, -0.9, 0.1, y0, 2.4, 0, 0.06, 'flrt'); g.mat(PMETAL, 0x74797a); for (let j = 0; j < 7; j++) bx(g, 1.4, 3.6, 1 + j * 0.22, 1.12 + j * 0.22, 0, 0.12, 'ftb');
    win(g, r, 6.4, 1.2, 2.2, 1.3, { frame: c.frame });
    g.mat(PMETAL, 0x4d6b50); bx(g, 4.4, 6.2, 0.15, 1.3, 0.7, 1.55, 'fklr'); g.mat(PMETAL, 0x33473a); g.box(5.3, 1.38, 1.13, 1.9, 0.1, 0.95, { rx: 0.1 });   // skip bin
  }, I);

  // roof: deck, plant room, cooling towers, ducts, mast
  g.mat(INTERIOR, 0x86827a); bx(g, -W + I, W - I, roof - 0.05, roof + 0.12, -D + I, D - I, 'tb');
  g.mat(PMETAL, 0xb8b5aa); for (const q of S) onSide(g, q, () => bx(g, -q.len / 2 - 0.05, q.len / 2 + 0.05, roof + 0.75, roof + 0.85, -I - 0.05, 0.05, 'fkt'));
  const pr = s.h - 0.3, px0 = coreX + 0.6, px1 = coreX + 7.4;
  g.mat(CORRUGATED, 0x9d9a8d); bx(g, px0, px1, roof + 0.1, pr, coreZ0 + 0.2, coreZ1 - 0.2, 'fklr'); g.mat(PMETAL, 0x77766f); bx(g, px0 - 0.15, px1 + 0.15, pr, pr + 0.14, coreZ0 + 0.05, coreZ1 - 0.05);
  g.mat(PMETAL, 0x5c5e5a); for (let j = 0; j < 6; j++) { const y = roof + 0.6 + j * 0.24; bx(g, px0 + 0.8, px0 + 3.4, y, y + 0.12, coreZ1 - 0.2, coreZ1 - 0.06, 'ftb'); }
  g.mat(PMETAL, 0x6b4b3a); bx(g, px1 - 1.7, px1 - 0.8, roof + 0.12, roof + 2.1, coreZ1 - 0.2, coreZ1 - 0.14, 'flrt');
  for (const z of [-1.6, 1.4]) { g.mat(PMETAL, 0xbfc3bf); bx(g, 5.4, 7.6, roof + 0.4, roof + 1.7, z - 1.1, z + 1.1); g.mat(METAL, 0x6a6e6e).cyl(6.5, roof + 1.9, z, 0.85, 0.85, 0.4, 'y', 10, false); g.mat(FLAT, 0x26282a).cyl(6.5, roof + 1.98, z, 0.78, 0.78, 0.1, 'y', 10); g.mat(PMETAL, 0x74797a); bx(g, 5.5, 7.5, roof + 0.12, roof + 0.4, z - 0.9, z - 0.75, 'fk'); bx(g, 5.5, 7.5, roof + 0.12, roof + 0.4, z + 0.75, z + 0.9, 'fk'); }
  g.mat(METAL, 0xa9adab); bx(g, -1, -0.3, roof + 0.3, roof + 0.95, coreZ1 - 0.2, D - 1.6, 'flrtb'); bx(g, -1, 4.6, roof + 0.3, roof + 0.95, D - 2.3, D - 1.6, 'fkrtb');
  g.mat(METAL, 0xb9bcba).cyl(coreX - 1.2, s.h + 1.9, -2.8, 0.07, 0.035, 3.9, 'y', 6); for (const y of [1.6, 2.5]) bx(g, coreX - 1.9, coreX - 0.5, s.h + y, s.h + y + 0.05, -2.83, -2.77, 'fktb');
  g.mat(PMETAL, 0xdadbd6); g.push(-W + 1.5, s.h + 0.7, 0.6, -0.6, 0.5); g.cyl(0, 0, 0, 0.2, 0.8, 0.3, 'z', 10); g.pop(); bx(g, -W + 1.45, -W + 1.55, s.h - 0.1, s.h + 0.6, 0.5, 0.6, 'fklr');
  // the name along the parapet
  g.mat(SIGN, c.sign); text(g, pick(r, ['SHIRE OFFICES', 'WATER BOARD', 'STATE OFFICES', 'COUNCIL OFFICES']), 1.6, roof - 0.32, D + 0.03, 0.8, 13);

  for (const [q, x, f] of [[0, -6.5, 0], [0, 3, 0], [0, 6.5, 2], [0, -3, 2], [1, -4.5, 0], [1, 4.5, 1], [1, 0, 3], [2, -6, 0], [2, 5, 1], [2, 0, 3], [3, -6.4, 1], [3, 5.2, 2]] as const) windows.push(firing(S[q], x, gf + f * fh + lo, 0.2));
  return { geo: g, windows };
}

// ------------------------------------------------------------------ town hall
const HALL = [
  { render: 0xe0d0a8, brick: 0x9a5038, roof: 0x5c646a, door: 0x2f4a3c, trim: 0xf0e6cc },   // cream dressings, red brick, slate grey
  { render: 0xd9c7b2, brick: 0x84452f, roof: 0x7a4034, door: 0x5b2a26, trim: 0xece0cd },   // stone pink, red oxide roof
  { render: 0xe5dfcf, brick: 0xb08a5c, roof: 0x596b63, door: 0x26394f, trim: 0xf4f0e4 },   // white, honey brick, verdigris roof
] as const;
function hall(s: Size, r: Rand): BuildingModel {
  const g = new Geo(), windows: Win[] = [], c = pick(r, HALL), W = s.w / 2, D = s.d / 2, T = 0.25, v = s.h / 13, P = 0.6, F1 = 4.8 * v, E = 8.9 * v, PT = 10.1 * v, fz = D - 1.6, pav = 5.2, S = sidesOf(s.w, s.d), ix = W - pav;
  const front: Side = { ry: 0, len: 2 * ix, off: fz };
  // semicircle-headed window or door with moulded surround
  const arch = (x: number, y: number, w: number, h: number, door = false) => {
    const R = w / 2, sy = y + h, seg = 5, q = 0.2, z = 0.14; const pt = (a: number, k: number, zz: number): P3 => [x - Math.cos(a) * k, sy + Math.sin(a) * k, zz];
    const gl = pick(r, GLASS_TINTS);
    if (door) { g.mat(TIMBER, c.door); bx(g, x - R, x + R, y, sy, 0, 0.05, 'f'); g.mat(TIMBER, 0x1f1c19); bx(g, x - 0.03, x + 0.03, y, sy, 0, 0.07, 'f'); g.mat(METAL, 0xb08d3c); for (const k of [-0.2, 0.14]) bx(g, x + k, x + k + 0.06, y + 0.95, y + 1.25, 0, 0.11, 'flr'); }
    else { g.mat(WINDOW, gl); bx(g, x - R, x, y, sy, 0, 0.03, 'f'); bx(g, x, x + R, y, sy, 0, 0.03, 'f'); g.mat(TIMBER, c.trim); bx(g, x - 0.04, x + 0.04, y, sy, 0, 0.07, 'f'); bx(g, x - R, x + R, y + h * 0.5 - 0.03, y + h * 0.5 + 0.03, 0, 0.07, 'f'); }
    g.mat(WINDOW, gl); for (let i = 0; i < seg; i++) g.tri([x, sy, 0.03], pt((PI * (i + 1)) / seg, R, 0.03), pt((PI * i) / seg, R, 0.03));
    g.mat(TIMBER, c.trim); bx(g, x - R, x + R, sy - 0.05, sy + 0.05, 0, 0.09, 'ftb');
    g.mat(RENDER, c.trim); bx(g, x - R - q, x - R, y, sy, 0, z, 'flr'); bx(g, x + R, x + R + q, y, sy, 0, z, 'flr');
    for (let i = 0; i < seg; i++) { const a = (PI * i) / seg, b = (PI * (i + 1)) / seg; g.quad(pt(a, R, z), pt(b, R, z), pt(b, R + q, z), pt(a, R + q, z)); g.quad(pt(a, R + q, z), pt(b, R + q, z), pt(b, R + q, 0), pt(a, R + q, 0)); g.quad(pt(b, R, z), pt(a, R, z), pt(a, R, 0), pt(b, R, 0)); }
    bx(g, x - 0.13, x + 0.13, sy + R - 0.04, sy + R + q + 0.12, 0, 0.24, 'flrtb');
    if (!door) bx(g, x - R - q - 0.08, x + R + q + 0.08, y - 0.16, y, 0, 0.24, 'flrtb');
  };
  const sash = (x: number, y: number, w: number, h: number, hood = true) => { win(g, r, x, y, w, h, { frame: c.trim, sill: c.trim, sillMat: RENDER, t: 0.15, depth: 0.12 }); if (hood) { g.mat(RENDER, c.trim); bx(g, x - w / 2 - 0.28, x + w / 2 + 0.28, y + h + 0.15, y + h + 0.31, 0, 0.26, 'flrtb'); } };

  // bluestone base, floors, walls
  g.mat(BLUESTONE, 0x5d6066); bx(g, -W - 0.08, -ix + 0.08, -1, P, -D - 0.08, D + 0.08, 'fklrt'); bx(g, ix - 0.08, W + 0.08, -1, P, -D - 0.08, D + 0.08, 'fklrt'); bx(g, -ix + 0.08, ix - 0.08, -1, P, -D - 0.08, fz + 0.08, 'fkt');
  g.mat(INTERIOR, 0x8a6a48); bx(g, -W + T, W - T, P, P + 0.02, -D + T, fz - T, 't');
  shell(g, s.w, s.d, P, E, BRICK, c.brick, [0], 0xd8cdb4);
  for (const k of [-1, 1]) {
    const a = k < 0 ? -W : ix, b = k < 0 ? -ix : W; g.mat(RENDER, c.render); bx(g, a, b, P, E, D - T, D);
    if (k < 0) bx(g, -ix - T, -ix, P, E, fz - T, D - T, 'lr'); else bx(g, ix, ix + T, P, E, fz - T, D - T, 'lr');
    // council chambers either side of the foyer, then the auditorium behind
    g.mat(INTERIOR, 0xcfc3a8); bx(g, k * ix - 0.1, k * ix + 0.1, P, E, 2, fz - T, 'lr');
  }
  g.mat(RENDER, c.render); bx(g, -ix, ix, P, E, fz - T, fz, 'fkt');
  g.mat(INTERIOR, 0xcfc3a8); bx(g, -W + T, W - T, P, E, 1.9, 2.1, 'fk');
  g.mat(INTERIOR, 0x8a6a48); bx(g, -W + T, W - T, F1 - 0.25, F1, 2.1, fz - T, 'tb'); bx(g, -W + T, -ix, F1 - 0.25, F1, fz - T, D - T, 'tb'); bx(g, ix, W - T, F1 - 0.25, F1, fz - T, D - T, 'tb');
  g.mat(TIMBER, 0x7a5634); bx(g, -6, 6, P, P + 1.1, -D + T, -D + 3.6, 'flrt');   // the stage
  g.mat(INTERIOR, 0xd8d0ba); bx(g, -W + T, W - T, E - 0.2, E, -D + T, fz - T, 'tb');

  // string course, cornice, parapet on every face
  const crown = (x0: number, x1: number, ends: string) => {
    g.mat(RENDER, c.trim); bx(g, x0 - 0.08, x1 + 0.08, F1 - 0.3, F1, 0, 0.12, 'ftb' + ends); bx(g, x0 - 0.12, x1 + 0.12, E - 0.55, E - 0.4, 0, 0.12, 'ftb' + ends); bx(g, x0 - 0.38, x1 + 0.38, E - 0.12, E + 0.18, 0, 0.38, 'fktb' + ends);
    g.mat(RENDER, c.render); bx(g, x0, x1, E + 0.18, PT, -0.3, 0, 'fk' + ends); g.mat(RENDER, c.trim); bx(g, x0 - 0.1, x1 + 0.1, PT, PT + 0.16, -0.4, 0.1, 'fktb' + ends);
  };
  g.mat(INTERIOR, 0x77797a); bx(g, -W, W, E, E + 0.12, -D, fz, 't'); bx(g, -W, -ix, E, E + 0.12, fz, D, 't'); bx(g, ix, W, E, E + 0.12, fz, D, 't');   // lead gutters behind the parapet
  g.mat(RENDER, c.render); for (const k of [-1, 1]) { const x = k * (ix + 0.15); bx(g, x - 0.15, x + 0.15, E, PT + 0.16, fz - 0.3, D - 0.3, 'lrt'); }
  const urn = (x: number, z: number) => { g.mat(RENDER, c.trim); bx(g, x - 0.32, x + 0.32, E + 0.18, PT + 0.35, z - 0.32, z + 0.32, 'fklrt'); g.cyl(x, PT + 0.62, z, 0.12, 0.27, 0.54, 'y', 7, false).cyl(x, PT + 1.0, z, 0.24, 0.02, 0.24, 'y', 7, false); };
  for (const q of [1, 2, 3]) onSide(g, S[q], () => crown(-S[q].len / 2, S[q].len / 2, ''));
  onSide(g, S[0], () => { crown(-W, -ix, 'lr'); crown(ix, W, 'lr'); }); onSide(g, front, () => crown(-ix, ix, ''));
  for (const k of [-1, 1]) { urn(k * (W - 0.25), D - 0.25); urn(k * (ix + 0.25), D - 0.25); urn(k * (W - 0.25), -D + 0.25); }

  // end pavilions: corner pilasters, sash below, arch above, a small gable on top
  onSide(g, S[0], () => { for (const k of [-1, 1]) {
    const m = k * (ix + pav / 2); g.mat(RENDER, c.trim);
    for (const x of [m - pav / 2 + 0.35, m + pav / 2 - 0.35]) { bx(g, x - 0.35, x + 0.35, P, F1 - 0.3, 0, 0.14, 'flr'); bx(g, x - 0.3, x + 0.3, F1, E - 0.55, 0, 0.12, 'flr'); bx(g, x - 0.36, x + 0.36, E - 0.95, E - 0.72, 0, 0.18, 'flrtb'); }
    sash(m, P + 0.95, 1.7, 2.05); arch(m, F1 + 0.75, 1.6, 1.55);
    g.mat(RENDER, c.trim); const y = PT + 0.16; g.tri([m - 1.5, y, 0.08], [m + 1.5, y, 0.08], [m, y + 0.95, 0.08]); g.quad([m + 1.5, y, 0.08], [m + 1.5, y, -0.3], [m, y + 0.95, -0.3], [m, y + 0.95, 0.08]); g.quad([m, y + 0.95, 0.08], [m, y + 0.95, -0.3], [m - 1.5, y, -0.3], [m - 1.5, y, 0.08]); g.tri([m + 1.5, y, -0.3], [m - 1.5, y, -0.3], [m, y + 0.95, -0.3]);
  } });
  for (const k of [-1, 1]) windows.push(firing(S[0], k * (ix + pav / 2), P + 0.95), firing(S[0], k * (ix + pav / 2), F1 + 0.75));

  // portico: steps, four giant columns, entablature, pediment
  const cx = [-4.65, -1.55, 1.55, 4.65], cz = D - 0.2, eb = 7.55 * v, pw = 5.5, ph = 2.1 * v, zf = D + 0.35;
  g.mat(BLUESTONE, 0x74777c); bx(g, -pw, pw, 0, P, fz, zf, 'flrt'); bx(g, -pw - 0.2, pw + 0.2, 0, P * 0.67, zf, zf + 0.28, 'flrt'); bx(g, -pw - 0.4, pw + 0.4, 0, P * 0.34, zf + 0.28, zf + 0.56, 'flrt');
  for (const x of cx) {
    g.mat(RENDER, c.trim); bx(g, x - 0.55, x + 0.55, P, P + 0.3, cz - 0.55, cz + 0.55, 'fklrt'); g.cyl(x, P + 0.4, cz, 0.52, 0.46, 0.2, 'y', 12, false); g.cyl(x, (P + eb) / 2 + 0.05, cz, 0.43, 0.35, eb - P - 0.9, 'y', 12, false); g.cyl(x, eb - 0.3, cz, 0.36, 0.52, 0.3, 'y', 10, false); bx(g, x - 0.54, x + 0.54, eb - 0.16, eb, cz - 0.54, cz + 0.54, 'fklrb');
    bx(g, x - 0.4, x + 0.4, P, eb, fz, fz + 0.16, 'flr');
  }
  g.mat(RENDER, c.render); bx(g, -pw + 0.3, pw - 0.3, eb, eb + 0.95, fz, D + 0.3, 'flrb'); g.mat(RENDER, c.trim); bx(g, -pw + 0.22, pw - 0.22, eb + 0.95, eb + 1.02, fz, D + 0.42, 'flrb'); bx(g, -pw - 0.15, pw + 0.15, eb + 1.02, eb + 1.28, fz, D + 0.72, 'flrtb');
  g.mat(SIGN, 0x3d3428); text(g, 'TOWN HALL', 0, eb + 0.22, D + 0.33, 0.54, 7.4);
  const py = eb + 1.28, hw = pw + 0.15;
  g.mat(RENDER, c.render); g.tri([-hw + 0.3, py, D + 0.3], [hw - 0.3, py, D + 0.3], [0, py + ph - 0.1, D + 0.3]);
  g.mat(RENDER, c.trim); for (const k of [-1, 1]) { const a: P3 = [k * hw, py, 0], sl = Math.atan2(ph, hw), L = Math.hypot(ph, hw); g.box(a[0] / 2, py + ph / 2 + 0.05, (D + 0.72 + D + 0.2) / 2, L + 0.15, 0.24, 0.52, { rz: -k * sl }); }
  g.mat(CORRUGATED, c.roof); const zr = fz - 1.2; g.quad([hw, py + 0.1, D + 0.6], [hw, py + 0.1, zr], [0, py + ph + 0.1, zr], [0, py + ph + 0.1, D + 0.6]); g.quad([0, py + ph + 0.1, D + 0.6], [0, py + ph + 0.1, zr], [-hw, py + 0.1, zr], [-hw, py + 0.1, D + 0.6]);
  g.mat(SIGN, 0x3d3428); text(g, pick(r, ['1888', '1887', '1892', '1891', '1869']), 0, py + 0.5, D + 0.33, 0.62);
  // three doors under three arched windows
  onSide(g, front, () => { for (const x of [-3.1, 0, 3.1]) { arch(x, P, 1.6, 2.45, true); arch(x, F1 + 0.35, 1.3, 1.25); } for (const k of [-1, 1]) { sash(k * 6.65, P + 0.95, 1.15, 2.05, false); } });
  g.mat(LIGHT, 0xffe0a0); for (const k of [-1, 1]) { g.sphere(k * (pw - 0.15), P + 1.95, zf - 0.2, 0.19, 0.24, 0.19, 6, 4); } g.mat(PMETAL, 0x2c3a34); for (const k of [-1, 1]) g.cyl(k * (pw - 0.15), P + 0.88, zf - 0.2, 0.07, 0.045, 1.76, 'y', 6, false);
  // public notice of a planning proposal, on its stake by the steps
  g.mat(TIMBER, 0x8b7550); bx(g, 6.35, 6.43, 0, 1.5, D - 0.4, D - 0.34, 'fklr'); bx(g, 7.27, 7.35, 0, 1.5, D - 0.4, D - 0.34, 'fklr'); g.mat(SIGN, 0xe8c832); bx(g, 6.3, 7.4, 0.75, 1.6, D - 0.34, D - 0.3); g.mat(SIGN, 0x2a2822); for (const y of [1.4, 1.2, 1.08, 0.96]) bx(g, 6.4, y > 1.3 ? 7.3 : 7.1 + (y % 0.2), y, y + (y > 1.3 ? 0.12 : 0.04), D - 0.3, D - 0.285, 'f');

  // long sides: brick bays between rendered pilasters
  for (const q of [1, 3]) {
    const L = S[q].len, n = 5, st = L / n;
    onSide(g, S[q], () => {
      for (let i = 0; i <= n; i++) { const x = -L / 2 + i * st + (i === 0 ? 0.3 : i === n ? -0.3 : 0); g.mat(RENDER, c.render); bx(g, x - 0.3, x + 0.3, P, E - 0.55, 0, 0.16, 'flr'); }
      for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * st; sash(x, P + 1.0, 1.35, 1.95, false); arch(x, F1 + 0.75, 1.35, 1.5); }
    });
    windows.push(firing(S[q], -st, P + 1), firing(S[q], st * 2, F1 + 0.75), firing(S[q], -st * 2, F1 + 0.75));
  }
  onSide(g, S[2], () => {
    for (const x of [-10.2, -6.8, 6.8, 10.2]) { sash(x, P + 1.0, 1.35, 1.95, false); sash(x, F1 + 0.8, 1.35, 1.9, false); }
    g.mat(TIMBER, c.door); bx(g, -1.2, 1.2, P, P + 2.7, 0, 0.06, 'f'); g.mat(RENDER, c.trim); bx(g, -1.45, -1.2, P, P + 2.7, 0, 0.14, 'flr'); bx(g, 1.2, 1.45, P, P + 2.7, 0, 0.14, 'flr'); bx(g, -1.6, 1.6, P + 2.7, P + 2.95, 0, 0.24, 'flrtb');
    g.mat(CONCRETE, 0x9b978c); bx(g, -1.7, 1.7, 0, P, 0.08, 0.95, 'flrt'); bx(g, -2.4, -1.7, 0, P * 0.5, 0.08, 0.95, 'flrt');
    g.mat(PMETAL, c.trim); for (const x of [-4.6, 4.6]) bx(g, x - 0.07, x + 0.07, 0.6, E - 0.2, 0, 0.15, 'flr');
  });
  windows.push(firing(S[2], -6.8, F1 + 0.8), firing(S[2], 6.8, F1 + 0.8), firing(S[2], 10.2, P + 1));

  // main roof behind the parapet, chimneys and ventilators
  const rz = (fz - D) / 2, rd = fz + D - 0.6; hip(g, s.w - 0.6, rd, E + 0.2, s.h - E - 0.3, CORRUGATED, c.roof, rz);
  for (const k of [-1, 1]) { g.mat(BRICK, c.brick); bx(g, k * 9.4 - 0.45, k * 9.4 + 0.45, E + 0.4, s.h + 0.7, -4.4, -3.6, 'fklr'); g.mat(RENDER, c.trim); bx(g, k * 9.4 - 0.58, k * 9.4 + 0.58, s.h + 0.7, s.h + 0.95, -4.53, -3.47); g.mat(FLAT, 0xa35c40); for (const x of [-0.2, 0.2]) g.cyl(k * 9.4 + x, s.h + 1.15, -4, 0.13, 0.1, 0.42, 'y', 6); g.mat(PMETAL, 0x9aa19f).cyl(k * 2.6, s.h + 0.15, rz, 0.32, 0.32, 0.7, 'y', 8, false).cyl(k * 2.6, s.h + 0.65, rz, 0.5, 0.05, 0.35, 'y', 8); }

  // clock tower
  const H = 2.45, tz = fz - H - 0.15, a1 = 13.3 * v, a2 = 17.3 * v, a3 = 20.7 * v, TS = sidesOf(2 * H, 2 * H);
  g.push(0, 0, tz);
  g.mat(INTERIOR, 0xb9ac92); for (const k of [-1, 1]) { bx(g, k * H - 0.1, k * H + 0.1, P, E - 0.2, -H, H, 'lr'); }
  shell(g, 2 * H, 2 * H, E - 0.2, a2, RENDER, c.render, [], 0xb9ac92);
  g.mat(INTERIOR, 0x8a6a48); bx(g, -H + T, H - T, a1 - 0.2, a1, -H + T, H - T, 'tb');
  const mins = Math.floor(r() * 720);
  TS.forEach((q, i) => onSide(g, q, () => {
    g.mat(RENDER, c.trim);
    for (const k of [-1, 1]) { bx(g, k * (H - 0.33) - 0.33, k * (H - 0.33) + 0.33, E, a1 - 0.3, 0, 0.12, 'flr'); bx(g, k * (H - 0.3) - 0.3, k * (H - 0.3) + 0.3, a1 + 0.2, a2 - 0.3, 0, 0.14, 'flr'); }
    bx(g, -H - 0.3, H + 0.3, a1 - 0.3, a1 + 0.2, 0, 0.3, 'ftb'); bx(g, -H - 0.2, H + 0.2, a2 - 0.6, a2 - 0.3, 0, 0.2, 'ftb'); bx(g, -H - 0.5, H + 0.5, a2 - 0.3, a2 + 0.05, 0, 0.5, 'ftb');
    // belfry louvres in the lower stage (the front one is mostly hidden by the pediment)
    if (i !== 0) { g.mat(TIMBER, 0x55594f); bx(g, -0.75, 0.75, PT + 0.75, a1 - 0.75, 0, 0.03, 'f'); g.mat(TIMBER, c.trim); for (let j = 0; j < 4; j++) { const y = PT + 0.85 + j * 0.42; bx(g, -0.75, 0.75, y, y + 0.14, 0, 0.1, 'ftb'); } g.mat(RENDER, c.trim); bx(g, -0.95, -0.75, PT + 0.75, a1 - 0.75, 0, 0.13, 'flr'); bx(g, 0.75, 0.95, PT + 0.75, a1 - 0.75, 0, 0.13, 'flr'); }
    // clock. The back one stopped years ago and nobody has fixed it.
    const cy = (a1 + a2) / 2 - 0.05, R = 1.28, n = 16, at = (a: number, k: number, z: number): P3 => [Math.sin(a) * k, cy + Math.cos(a) * k, z];
    for (let j = 0; j < n; j++) { const a = (j / n) * 2 * PI, b = ((j + 1) / n) * 2 * PI; g.mat(SIGN, 0xf4efdc); g.tri([0, cy, 0.06], at(b, R, 0.06), at(a, R, 0.06)); g.mat(PMETAL, 0x2f3330); g.quad(at(a, R, 0.17), at(b, R, 0.17), at(b, R + 0.16, 0.17), at(a, R + 0.16, 0.17)); g.quad(at(a, R + 0.16, 0.17), at(b, R + 0.16, 0.17), at(b, R + 0.16, 0), at(a, R + 0.16, 0)); }
    g.mat(SIGN, 0x23211e); for (let j = 0; j < 12; j++) { const a = (j / 12) * 2 * PI, hw2 = j % 3 ? 0.03 : 0.055, sx = Math.cos(a) * hw2, sy = -Math.sin(a) * hw2, p = at(a, R - 0.32, 0.08), o = at(a, R - 0.08, 0.08); g.quad([p[0] - sx, p[1] - sy, 0.08], [p[0] + sx, p[1] + sy, 0.08], [o[0] + sx, o[1] + sy, 0.08], [o[0] - sx, o[1] - sy, 0.08]); }
    const m = i === 2 ? 217 : mins; for (const [a, l, t, z] of [[(m / 720) * 2 * PI, 0.68, 0.075, 0.1], [((m % 60) / 60) * 2 * PI, 1.08, 0.05, 0.12]]) { const sx = Math.cos(a) * t, sy = -Math.sin(a) * t, o = at(a, l, z), b = at(a, -0.2, z); g.quad([b[0] - sx, b[1] - sy, z], [b[0] + sx, b[1] + sy, z], [o[0] + sx * 0.4, o[1] + sy * 0.4, z], [o[0] - sx * 0.4, o[1] - sy * 0.4, z]); }
  }));
  // mansard cap with lucarnes, iron crest and flagpole
  g.mat(RENDER, c.trim); bx(g, -H - 0.5, H + 0.5, a2 + 0.04, a2 + 0.05, -H - 0.5, H + 0.5, 't');
  g.mat(TILE, c.roof).box(0, (a2 + a3) / 2 + 0.02, 0, 2 * H + 0.3, a3 - a2, 2 * H + 0.3, { taper: [0.42, 0.42] });
  for (const q of TS) onSide(g, q, () => { g.mat(RENDER, c.trim); bx(g, -0.5, 0.5, a2, a2 + 1.15, -1.1, -0.02, 'flr'); g.tri([-0.62, a2 + 1.15, 0], [0.62, a2 + 1.15, 0], [0, a2 + 1.65, 0]); g.mat(TILE, c.roof); g.quad([0.62, a2 + 1.15, 0], [0.62, a2 + 1.15, -1.5], [0, a2 + 1.65, -1.5], [0, a2 + 1.65, 0]); g.quad([0, a2 + 1.65, 0], [0, a2 + 1.65, -1.5], [-0.62, a2 + 1.15, -1.5], [-0.62, a2 + 1.15, 0]); g.mat(TIMBER, 0x4a4d45); bx(g, -0.28, 0.28, a2 + 0.2, a2 + 0.98, 0, 0.02, 'f'); });
  g.mat(RENDER, c.trim); bx(g, -1.25, 1.25, a3, a3 + 0.16, -1.25, 1.25); g.mat(PMETAL, 0x2f3330); for (const q of sidesOf(2.3, 2.3)) onSide(g, q, () => { bx(g, -1.15, 1.15, a3 + 0.5, a3 + 0.55, -0.03, 0, 'fkt'); for (let j = 0; j <= 6; j++) { const x = -1.12 + (j * 2.24) / 6; g.tri([x - 0.05, a3 + 0.16, 0], [x + 0.05, a3 + 0.16, 0], [x, a3 + 0.85, 0]); } });
  g.mat(PMETAL, 0xe8e6dd).cyl(0, a3 + 2.3, 0, 0.07, 0.04, 4.4, 'y', 6, false); g.mat(METAL, 0xc79a3a).sphere(0, a3 + 4.55, 0, 0.11, 0.11, 0.11, 6, 4);
  const fl: [number, number][] = [[0.05, 0], [0.75, 0.1], [1.45, -0.05], [2.1, 0.08]], fy = a3 + 3.35; for (let j = 0; j < 3; j++) { const [x0, z0] = fl[j], [x1, z1] = fl[j + 1]; [0x2f5d73, 0xeae6d8, 0x2f5d73].forEach((col, b) => { const y = fy + b * 0.34; g.mat(FABRIC, col); const A: P3 = [x0, y, z0], B: P3 = [x1, y - 0.05, z1], C: P3 = [x1, y + 0.29, z1], E2: P3 = [x0, y + 0.34, z0]; g.quad(A, B, C, E2); g.quad(E2, C, B, A); }); }
  g.pop();
  return { geo: g, windows };
}

export const buildings: Record<'flats' | 'office' | 'hall', (s: Size, r: Rand) => BuildingModel> = { flats, office, hall };
