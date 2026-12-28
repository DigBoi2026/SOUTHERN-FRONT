// Industrial shed and service station.
// Both are authored front = +Z. Walls are real walls (outer skin, inner skin, reveals) so they can be blown open.
import { Geo, MAT, type BuildingModel, type Rand } from '../render/kit';

type V = [number, number, number];
type Win = [number, number, number, number];
interface Op { x0: number; x1: number; y0: number; y1: number; }
/** Outer skin finish up to height `to`. */
interface Band { to: number; m: number; c: number; }
interface Size { w: number; d: number; h: number; }

const T = 0.25, STEEL = 0x8b9094, DARK = 0x2b2d2f, WHITE = 0xe4e2da, YELLOW = 0xe0b020, GLASS = 0x6f8a94, PLASTER = 0xb9b4a6, SLAB = 0x8f8c85;
const pick = <X>(r: Rand, a: readonly X[]): X => a[Math.min(a.length - 1, Math.floor(r() * a.length))];

// ---------------------------------------------------------------- primitives

/** Box from extents, uv continuous in metres. `skip` drops hidden faces: l r (x), b t (y), k f (z back/front). */
function bx(g: Geo, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, skip = '') {
  const no = (c: string) => skip.includes(c);
  if (!no('f')) g.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
  if (!no('k')) g.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
  if (!no('r')) g.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
  if (!no('l')) g.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
  if (!no('t')) g.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
  if (!no('b')) g.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
}

/** Flat plate facing +Z. */
const plate = (g: Geo, x0: number, x1: number, y0: number, y1: number, z: number) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);

const dist3 = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Sloping sheet of thickness t. a-b runs along the eave, a-d runs up the slope, counter-clockwise from above, so ribs run downhill. */
function sheetRoof(g: Geo, a: V, b: V, c: V, d: V, t: number, m: number, col: number, edge: number, under = 0x77787a) {
  const u = dist3(a, b), v = dist3(a, d), lo = (p: V): V => [p[0], p[1] - t, p[2]];
  g.mat(m, col).tri(a, b, c, undefined, undefined, undefined, [0, 0], [u, 0], [u, v]).tri(a, c, d, undefined, undefined, undefined, [0, 0], [u, v], [0, v]);
  g.mat(MAT.INTERIOR, under).quad(lo(d), lo(c), lo(b), lo(a));
  g.mat(MAT.PMETAL, edge); const p = [a, b, c, d];
  for (let i = 0; i < 4; i++) { const e = p[i], f = p[(i + 1) % 4]; g.quad(lo(e), lo(f), f, e); }
}

/** Straight wall in local space: outer face on z = 0, centred on x, body behind it. */
function wall(g: Geo, L: number, H: number, ops: Op[], bands: Band[], inner = PLASTER, top = false) {
  const xs = [...new Set([-L / 2, L / 2, ...ops.flatMap(o => [o.x0, o.x1])])].sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i], x1 = xs[i + 1], mid = (x0 + x1) / 2; if (x1 - x0 < 1e-4) continue;
    const cut = ops.filter(o => o.x0 < mid && o.x1 > mid).sort((a, b) => a.y0 - b.y0);
    let y = 0; const solid: [number, number][] = [];
    for (const o of cut) { if (o.y0 > y) solid.push([y, o.y0]); y = Math.max(y, o.y1); }
    if (y < H) solid.push([y, H]);
    for (const [s0, s1] of solid) {
      let lo = 0;
      for (const b of bands) { const a = Math.max(s0, lo), e = Math.min(s1, b.to); if (e > a) { g.mat(b.m, b.c); plate(g, x0, x1, a, e, 0); } lo = b.to; }
      g.mat(MAT.INTERIOR, inner).quad([x1, s0, -T], [x0, s0, -T], [x0, s1, -T], [x1, s1, -T]);
    }
  }
  g.mat(MAT.INTERIOR, inner);
  for (const o of ops) {
    g.quad([o.x0, o.y0, 0], [o.x0, o.y0, -T], [o.x0, o.y1, -T], [o.x0, o.y1, 0]).quad([o.x1, o.y0, -T], [o.x1, o.y0, 0], [o.x1, o.y1, 0], [o.x1, o.y1, -T]);
    g.quad([o.x0, o.y1, -T], [o.x1, o.y1, -T], [o.x1, o.y1, 0], [o.x0, o.y1, 0]);
    if (o.y0 > 0.02) g.quad([o.x0, o.y0, 0], [o.x1, o.y0, 0], [o.x1, o.y0, -T], [o.x0, o.y0, -T]);
  }
  if (top) { const b = bands[bands.length - 1]; g.mat(b.m, b.c).quad([-L / 2, H, 0], [L / 2, H, 0], [L / 2, H, -T], [-L / 2, H, -T]); }
}

/** Glazed unit over an opening, in wall-local space. */
function glaze(g: Geo, o: Op, cols: number, rows: number, frame: number, tint = GLASS) {
  const f = 0.07, { x0, x1, y0, y1 } = o;
  g.mat(MAT.WINDOW, tint); plate(g, x0, x1, y0, y1, 0.03);
  g.mat(MAT.PMETAL, frame);
  bx(g, x0 - f, x1 + f, y1 - 0.02, y1 + f, 0, 0.07, 'klr'); bx(g, x0 - f, x1 + f, y0 - f, y0 + 0.02, 0, 0.12, 'k');
  bx(g, x0 - f, x0 + 0.02, y0, y1, 0, 0.07, 'kbt'); bx(g, x1 - 0.02, x1 + f, y0, y1, 0, 0.07, 'kbt');
  for (let i = 1; i < cols; i++) { const x = x0 + ((x1 - x0) * i) / cols; plate(g, x - 0.03, x + 0.03, y0, y1, 0.055); }
  for (let i = 1; i < rows; i++) { const y = y0 + ((y1 - y0) * i) / rows; plate(g, x0, x1, y - 0.03, y + 0.03, 0.055); }
}

/** Flush door leaf with frame and handle, wall-local. */
function door(g: Geo, x: number, w: number, h: number, col: number) {
  g.mat(MAT.PMETAL, DARK); bx(g, x - w / 2 - 0.08, x + w / 2 + 0.08, 0, h + 0.08, 0, 0.05, 'kb');
  g.mat(MAT.PMETAL, col); plate(g, x - w / 2, x + w / 2, 0.02, h, 0.06);
  g.mat(MAT.METAL, 0xb8b8b4); bx(g, x + w / 2 - 0.2, x + w / 2 - 0.08, 1.0, 1.08, 0.06, 0.13, 'k');
}

/** Roller door with real slats, hood, guides and bollards. up = 0 shut .. 1 open. */
function roller(g: Geo, o: Op, up: number, col: number, trim: number, bollards = true) {
  const { x0, x1, y1 } = o, yb = y1 * up, n = Math.max(2, Math.round((y1 - yb) / 0.36)), s = (y1 - yb) / n;
  if (up < 0.95) {
    g.mat(MAT.PMETAL, col);
    for (let i = 0; i < n; i++) { const a = yb + i * s, m = a + s * 0.72, e = a + s; g.quad([x0, a, -0.07], [x1, a, -0.07], [x1, m, -0.13], [x0, m, -0.13]).quad([x0, m, -0.13], [x1, m, -0.13], [x1, e, -0.07], [x0, e, -0.07]); }
    g.quad([x1, yb, -0.16], [x0, yb, -0.16], [x0, y1, -0.16], [x1, y1, -0.16]);
    g.mat(MAT.METAL, 0x3a3c3e); bx(g, x0, x1, yb, yb + 0.12, -0.17, -0.03);
  }
  g.mat(MAT.PMETAL, trim); bx(g, x0 - 0.22, x1 + 0.22, y1 - 0.02, y1 + 0.42, 0, 0.34, 'k');
  for (const x of [x0 - 0.18, x1 + 0.02]) bx(g, x, x + 0.16, 0, y1, 0, 0.1, 'kbt');
  if (bollards) for (const x of [x0 - 0.3, x1 + 0.3]) bollard(g, x, 0.42);
}

function bollard(g: Geo, x: number, z: number, h = 1.05) {
  g.mat(MAT.FLAT, YELLOW).cyl(x, h / 2, z, 0.09, 0.09, h, 'y', 6);
  g.mat(MAT.FLAT, 0x1d1d1d).cyl(x, h * 0.72, z, 0.096, 0.096, 0.14, 'y', 6, false);
}

// ---------------------------------------------------------------- lettering: 5-row block font, merged into as few plates as possible

const FONT: Record<string, string> = {
  A: '010 101 111 101 101', B: '110 101 110 101 110', C: '111 100 100 100 111', D: '110 101 101 101 110', E: '111 100 110 100 111', F: '111 100 110 100 100',
  G: '111 100 101 101 111', H: '101 101 111 101 101', I: '1 1 1 1 1', K: '101 101 110 101 101', L: '100 100 100 100 111', M: '10001 11011 10101 10001 10001',
  N: '1001 1101 1011 1001 1001', O: '111 101 101 101 111', P: '111 101 111 100 100', R: '110 101 110 101 101', S: '111 100 111 001 111', T: '111 010 010 010 010',
  U: '101 101 101 101 111', W: '10001 10001 10101 11011 10001', Y: '101 101 010 010 010', ' ': '00 00 00 00 00', '.': '0 0 0 0 1',
  0: '111 101 101 101 111', 1: '01 11 01 01 01', 2: '111 001 111 100 111', 3: '111 001 011 001 111', 4: '101 101 111 001 001', 5: '111 100 111 001 111', 6: '111 100 111 101 111', 7: '111 001 001 010 010', 8: '111 101 111 101 111', 9: '111 101 111 001 111',
};
const glyph = (c: string) => FONT[c].split(' ');
const textW = (s: string, cw: number) => ([...s].reduce((n, c) => n + glyph(c)[0].length + 1, 0) - 1) * cw;
/** Centred text facing +Z. h = letter height. */
function text(g: Geo, s: string, x: number, y: number, z: number, h: number, col: number, cw = h / 5) {
  const ch = h / 5; let cx = x - textW(s, cw) / 2; g.mat(MAT.SIGN, col);
  for (const c of s) {
    const m = glyph(c).map(q => [...q].map(b => b === '1')), W = m[0].length;
    for (let j = 0; j < 5; j++) for (let i = 0; i < W; i++) if (m[j][i]) {
      let a = 1, b = 1; while (i + a < W && m[j][i + a]) a++; while (j + b < 5 && m[j + b][i]) b++;
      if (a >= b) b = 1; else a = 1;
      for (let v = 0; v < b; v++) for (let u = 0; u < a; u++) m[j + v][i + u] = false;
      plate(g, cx + i * cw, cx + (i + a) * cw, y + h / 2 - (j + b) * ch, y + h / 2 - j * ch, z);
    }
    cx += (W + 1) * cw;
  }
}

/** Mirror finished geometry left to right (winding fixed). Lettering is added afterwards. */
function flipX(g: Geo) {
  for (let i = 0; i < g.pos.length; i += 9) {
    for (const a of [g.pos, g.nor]) for (let k = 0; k < 3; k++) { a[i + k * 3] *= -1; }
    for (const a of [g.pos, g.nor]) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; }
    const j = (i / 3) * 2; for (let k = 0; k < 2; k++) { const t = g.uvs[j + 2 + k]; g.uvs[j + 2 + k] = g.uvs[j + 4 + k]; g.uvs[j + 4 + k] = t; }
  }
}

// ---------------------------------------------------------------- yard furniture

function pallets(g: Geo, x: number, z: number, n: number, r: Rand) {
  for (let i = 0; i < n; i++) {
    const y = 0.15 + i * 0.15, k = (r() - 0.5) * 0.07; g.mat(MAT.TIMBER, pick(r, [0xa88b62, 0x9a8260, 0xb59a70]));
    for (const q of [-0.5, 0, 0.5]) bx(g, x + k + q - 0.05, x + k + q + 0.05, y, y + 0.11, z - 0.55, z + 0.55, 'tb');
    bx(g, x + k - 0.58, x + k + 0.58, y + 0.11, y + 0.15, z - 0.57, z + 0.57);
  }
}

/** Counterbalance forklift, mast forward (+Z). */
function forklift(g: Geo, x: number, y: number, z: number, ry: number, col: number) {
  g.push(x, y, z, 0, ry);
  g.mat(MAT.PMETAL, col); bx(g, -0.55, 0.55, 0.3, 0.85, -0.55, 0.75); g.box(0, 0.72, -0.85, 1.1, 0.85, 0.65, { taper: [0.92, 0.75], shear: [0, 0.08] });
  g.mat(MAT.FABRIC, 0x1c1c1e); bx(g, -0.27, 0.27, 0.85, 1.0, -0.45, 0.1, 'b'); bx(g, -0.27, 0.27, 1.0, 1.5, -0.55, -0.42, 'b');
  g.mat(MAT.METAL, 0x26282a);
  for (const s of [-0.5, 0.5]) { bx(g, s - 0.04, s + 0.04, 0.85, 2.1, 0.55, 0.63, 'tb'); bx(g, s - 0.04, s + 0.04, 1.1, 2.1, -0.75, -0.67, 'tb'); bx(g, s * 0.7 - 0.06, s * 0.7 + 0.06, 0.1, 2.25, 0.9, 1.04, 'b'); bx(g, s * 0.5 - 0.06, s * 0.5 + 0.06, 0.12, 0.17, 1.1, 2.15); }
  bx(g, -0.56, 0.56, 2.1, 2.16, -0.78, 0.66); bx(g, -0.45, 0.45, 0.14, 0.6, 1.04, 1.1); bx(g, -0.41, 0.41, 2.15, 2.25, 0.9, 1.04);
  g.mat(MAT.RUBBER, 0x18181a); for (const s of [-0.5, 0.5]) g.cyl(s, 0.3, 0.6, 0.3, 0.3, 0.24, 'x', 10).cyl(s, 0.25, -0.75, 0.25, 0.25, 0.2, 'x', 10);
  g.mat(MAT.FLAT, 0xe08a1e).cyl(0, 2.23, -0.5, 0.07, 0.06, 0.14, 'y', 6);
  g.pop();
}

/** Pallet racking along local X, backs on z = 0, opening toward +Z. */
function racking(g: Geo, x: number, y: number, z: number, ry: number, bays: number, r: Rand) {
  const B = 2.7, D = 1.05, L = bays * B; g.push(x, y, z, 0, ry);
  g.mat(MAT.PMETAL, 0x2f5a93); for (let i = 0; i <= bays; i++) for (const q of [0.05, D]) bx(g, -L / 2 + i * B - 0.05, -L / 2 + i * B + 0.05, 0, 4.4, q - 0.05, q + 0.05, 'b');
  for (const v of [1.7, 3.2]) { g.mat(MAT.PMETAL, 0xc8682a); for (const q of [0.05, D]) bx(g, -L / 2, L / 2, v - 0.12, v, q - 0.04, q + 0.04, 'lr'); }
  for (let i = 0; i < bays; i++) for (const v of [0, 1.7, 3.2]) for (const q of [-0.62, 0.62]) if (r() < 0.62) {
    const cx = -L / 2 + (i + 0.5) * B + q, hh = 0.7 + r() * 0.55;
    g.mat(MAT.TIMBER, 0x9a8260); bx(g, cx - 0.55, cx + 0.55, v, v + 0.13, 0.02, 1.08, 'b');
    g.mat(MAT.INTERIOR, pick(r, [0xb08a5a, 0xa57c4e, 0xd0cfc8, 0x6f8fa8, 0x8e9a6c])); bx(g, cx - 0.5, cx + 0.5, v + 0.13, v + 0.13 + hh, 0.06, 1.02, 'b');
  }
  g.pop();
}

/** Turbine roof vent. */
function whirly(g: Geo, x: number, y: number, z: number) {
  g.mat(MAT.METAL, 0xa9adb0).cyl(x, y + 0.2, z, 0.24, 0.24, 0.5, 'y', 8, false).sphere(x, y + 0.62, z, 0.36, 0.28, 0.36, 8, 4);
}

function condenser(g: Geo, x: number, y: number, z: number, s = 1) {
  g.mat(MAT.PMETAL, 0xc9cbc6); bx(g, x - 0.55 * s, x + 0.55 * s, y + 0.1, y + 0.95 * s, z - 0.4 * s, z + 0.4 * s);
  g.mat(MAT.METAL, 0x2c2e30).cyl(x, y + 0.95 * s + 0.03, z, 0.32 * s, 0.32 * s, 0.06, 'y', 10);
  plate(g, x - 0.45 * s, x + 0.45 * s, y + 0.2, y + 0.8 * s, z + 0.4 * s + 0.015);
}

// ---------------------------------------------------------------- SHED

function shed({ w, d, h }: Size, r: Rand): BuildingModel {
  const g = new Geo(), windows: Win[] = [];
  const saw = r() < 0.5, tilt = r() < 0.5, flip = r() < 0.5, trimHue = pick(r, [0x2f5d7c, 0x8c3b30, 0x3e6b4c, 0x4a4f55, 0xa08a45]);
  const hw = w / 2, zF = d / 2 - 0.5, zB = -d / 2, depth = zF - zB, mz = (zF + zB) / 2, F = 0.15;
  const eave = saw ? h * 0.72 : h * 0.765, peak = h - 0.1, para = !saw && tilt, fH = para ? h * 0.92 : eave;
  const skin = tilt ? pick(r, [0xb9b3a6, 0xa9a7a0, 0xc4b9a2]) : pick(r, [0xb8bcb8, 0xc9c2ac, 0x8fa39a, 0x9aa3ab]);
  const roofC = pick(r, saw ? [0x9aa0a2, 0x8c8f8e, 0x9a7f70] : [0xa9adae, 0x8f9a98, 0xb4b1a4]), base = 0x9b968b;
  const bands = (H: number): Band[] => tilt
    ? [{ to: 0.9, m: MAT.CONCRETE, c: 0x8d8a83 }, { to: 4.95, m: MAT.CONCRETE, c: skin }, ...(H > 5.8 ? [{ to: 5.95, m: MAT.CONCRETE, c: trimHue }] : []), { to: 99, m: MAT.CONCRETE, c: skin }]
    : [{ to: 1.3, m: MAT.CONCRETE, c: base }, { to: 99, m: MAT.CORRUGATED, c: skin }];

  // slab, footing
  g.mat(MAT.CONCRETE, 0x84817a); bx(g, -hw - 0.06, hw + 0.06, -1, F, zB - 0.06, d / 2 + 0.06, 'bt');
  g.mat(MAT.INTERIOR, SLAB); g.quad([-hw, F, zF], [hw, F, zF], [hw, F, zB], [-hw, F, zB]);
  g.mat(MAT.CONCRETE, 0x908d85); g.quad([-hw - 0.06, F, d / 2 + 0.06], [hw + 0.06, F, d / 2 + 0.06], [hw + 0.06, F, zF], [-hw - 0.06, F, zF]);

  // office annex sits in the front-left corner and pokes out through both walls
  const ax0 = -hw - 0.12, ax1 = -hw + 7, az0 = 3.2, az1 = d / 2, aH = 5.5, aR = 5.15, aw = ax1 - ax0, ad = az1 - az0, acx = (ax0 + ax1) / 2, acz = (az0 + az1) / 2;

  // main walls -------------------------------------------------------------
  const doorH = 4.3, dw = 4.2, dx = [ax1 + 3.35, ax1 + 9.3, ax1 + 15.25], openI = Math.floor(r() * 3);
  const fOps: Op[] = [{ x0: -hw, x1: ax1 - 0.1, y0: 0, y1: aR }, ...dx.map(x => ({ x0: x - dw / 2, x1: x + dw / 2, y0: 0, y1: doorH }))];
  const doorC = pick(r, [0xc9ccc9, 0x7c8b94, 0xd6cfba, trimHue]);
  g.push(0, F, zF); wall(g, w, fH - F, fOps, bands(fH), 0x9a9b98, para);
  dx.forEach((_, i) => roller(g, fOps[i + 1], i === openI ? 0.72 + r() * 0.28 : 0, doorC, trimHue));
  door(g, (dx[1] + dx[2]) / 2, 0.95, 2.1, trimHue);
  g.mat(MAT.WINDOW, 0xd9d6c4); for (const x of para ? dx : [dx[0], dx[2]]) bx(g, x - 0.22, x + 0.22, doorH + 0.5, doorH + 0.62, 0, 0.45, 'k');
  g.pop();
  // back: high strip windows, two low ones, a door
  const bOps: Op[] = [-9.6, -4.8, 4.8, 9.6].map(x => ({ x0: x - 1.6, x1: x + 1.6, y0: 3.4, y1: 4.5 }));
  bOps.push({ x0: -10.3, x1: -8.9, y0: 1.05, y1: 2.15 }, { x0: 8.9, x1: 10.3, y0: 1.05, y1: 2.15 });
  g.push(0, F, zB, 0, Math.PI); wall(g, w, eave - F, bOps, bands(eave), 0x9a9b98); bOps.forEach((o, i) => glaze(g, o, i < 4 ? 4 : 2, 1, WHITE)); door(g, 0.2, 0.95, 2.1, trimHue); g.pop();
  // right-hand side: roller door for the trucks. local x = -(world z - mz)
  const rO: Op = { x0: -2.7, x1: 1.9, y0: 0, y1: doorH }, rW: Op[] = [{ x0: -7, x1: -5.2, y0: 1.05, y1: 2.15 }, { x0: 5, x1: 6.8, y0: 1.05, y1: 2.15 }];
  g.push(hw, F, mz, 0, Math.PI / 2); wall(g, depth, eave - F, [rO, ...rW], bands(eave), 0x9a9b98); roller(g, rO, 0, doorC, trimHue); rW.forEach(o => glaze(g, o, 2, 1, WHITE)); g.pop();
  // left-hand side: cut away where the annex is. local x = world z - mz
  const lA: Op = { x0: az0 + 0.1 - mz, x1: depth / 2, y0: 0, y1: aR }, lW: Op[] = [{ x0: -7.2, x1: -5.4, y0: 1.05, y1: 2.15 }, { x0: -2.2, x1: -0.4, y0: 1.05, y1: 2.15 }];
  g.push(-hw, F, mz, 0, -Math.PI / 2); wall(g, depth, eave - F, [lA, ...lW], bands(eave), 0x9a9b98); lW.forEach(o => glaze(g, o, 2, 1, WHITE)); g.pop();

  // wall dressing: panel joints or corner flashings, downpipes
  if (tilt) {
    g.mat(MAT.CONCRETE, 0x5d5b56);
    const j = (H: number, xs: number[]) => { for (const x of xs) plate(g, x - 0.035, x + 0.035, 0, H, 0.012); };
    g.push(0, F, zF); j(fH - F, [dx[0] + 2.975, hw - 1.1]); g.pop();
    g.push(0, F, zB, 0, Math.PI); j(eave - F, [-7.2, -2.4, 2.4, 7.2]); g.pop();
    g.push(hw, F, mz, 0, Math.PI / 2); j(eave - F, [-4.2, 4.45]); g.pop(); g.push(-hw, F, mz, 0, -Math.PI / 2); j(eave - F, [-4, 1.6]); g.pop();
  } else {
    g.mat(MAT.PMETAL, trimHue);
    for (const [x, z] of [[hw, zF], [hw, zB], [-hw, zB]]) bx(g, x - 0.1, x + 0.1, F, eave, z - 0.1, z + 0.1, 'bt');
  }
  g.mat(MAT.PMETAL, tilt ? 0xd2cec2 : trimHue);
  for (const x of saw ? [-hw / 2, 0.9, hw / 2] : [-hw + 0.4, 1, hw - 0.4]) bx(g, x - 0.06, x + 0.06, F, eave - 0.1, zB - 0.14, zB, 'fb');
  if (!para) for (const x of tilt ? [dx[0] + 2.95, hw - 0.35] : [dx[0] + 2.95]) bx(g, x - 0.06, x + 0.06, F, eave - 0.1, zF, zF + 0.14, 'kb');

  // roof --------------------------------------------------------------------
  const wallM = tilt ? MAT.CONCRETE : MAT.CORRUGATED;
  if (saw) {
    const n = Math.max(2, Math.round(w / 6.5)), tw = w / n, o = 0.35, rf = zF + o, rb = zB - o;
    for (let i = 0; i < n; i++) {
      const x0 = -hw + i * tw, x1 = x0 + tw, gx = x1 - 0.05;
      g.mat(wallM, tilt ? trimHue : skin).tri([x0, eave, zF], [x1, eave, zF], [x1, peak - 0.1, zF]).tri([x1, eave, zB], [x0, eave, zB], [x1, peak - 0.1, zB]);
      g.mat(MAT.INTERIOR, 0x9a9b98).tri([x1, eave, zF - T], [x0, eave, zF - T], [x1, peak - 0.1, zF - T]).tri([x0, eave, zB + T], [x1, eave, zB + T], [x1, peak - 0.1, zB + T]);
      // eave line runs along Z here, so the ribs still fall down the slope
      sheetRoof(g, [x0 - 0.02, eave + 0.1, rb], [x0 - 0.02, eave + 0.1, rf], [x1 + 0.18, peak + 0.06, rf], [x1 + 0.18, peak + 0.06, rb], 0.16, MAT.CORRUGATED, roofC, trimHue);
      // south light: glass between an upstand and the head flashing
      g.push(gx, 0, mz, 0, Math.PI / 2);
      g.mat(MAT.PMETAL, 0xc8c8c0); bx(g, -depth / 2, depth / 2, eave - 0.1, eave + 0.42, -0.1, 0, 'b'); bx(g, -depth / 2, depth / 2, peak - 0.3, peak - 0.08, -0.1, 0.02, 't');
      g.mat(MAT.WINDOW, 0x8fb0b8); plate(g, -depth / 2 + 0.15, depth / 2 - 0.15, eave + 0.42, peak - 0.3, -0.03);
      g.mat(MAT.PMETAL, WHITE); for (let k = 0; k <= 10; k++) { const x = -depth / 2 + 0.15 + ((depth - 0.3) * k) / 10; plate(g, x - 0.05, x + 0.05, eave + 0.42, peak - 0.3, 0); }
      g.pop();
      if (i < n - 1) { g.mat(MAT.METAL, 0x6d7072); g.quad([x1, eave + 0.16, rf], [x1 + 0.5, eave + 0.24, rf], [x1 + 0.5, eave + 0.24, rb], [x1, eave + 0.16, rb]); }
      const sl = (peak - eave) / tw; whirly(g, x0 + tw * 0.62, eave + sl * tw * 0.62 + 0.02, zB + depth * (i % 2 ? 0.3 : 0.62));
    }
  } else {
    const run = depth / 2, k = (peak - eave) / run, oB = 0.45, oF = para ? -T : 0.45, ox = 0.3, top = 0.14, Y = (z: number) => peak - Math.abs(z - mz) * k + top;
    const zf = zF + oF, zb = zB - oB;
    sheetRoof(g, [-hw - ox, Y(zf), zf], [hw + ox, Y(zf), zf], [hw + ox, Y(mz), mz], [-hw - ox, Y(mz), mz], 0.14, MAT.CORRUGATED, roofC, trimHue);
    sheetRoof(g, [hw + ox, Y(zb), zb], [-hw - ox, Y(zb), zb], [-hw - ox, Y(mz), mz], [hw + ox, Y(mz), mz], 0.14, MAT.CORRUGATED, roofC, trimHue);
    for (const s of [-1, 1]) {
      const x = s * hw, q = (dd: number, dirn: number) => { const a: V = [dd, eave, zF], b: V = [dd, eave, zB], c: V = [dd, peak, mz]; if (dirn > 0) g.tri(a, b, c); else g.tri(b, a, c); };
      g.mat(wallM, skin); q(x, s); g.mat(MAT.INTERIOR, 0x9a9b98); q(x - s * T, -s);
      // louvred gable vent
      g.push(x, eave + 0.55, mz, 0, (s * Math.PI) / 2); g.mat(MAT.METAL, 0x55595c); bx(g, -0.9, 0.9, -0.35, 0.35, 0, 0.08, 'k'); g.mat(MAT.PMETAL, trimHue); for (let i = 0; i < 4; i++) plate(g, -0.82, 0.82, -0.28 + i * 0.16, -0.2 + i * 0.16, 0.095); g.pop();
    }
    // translucent sheets
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      const x = -hw + (w * (i + 0.5)) / 6, za = mz + s * 1.3, ze = mz + s * (run - 1.1), y = (z: number) => Y(z) + 0.04;
      g.mat(MAT.WINDOW, 0xb9cfcb); if (s > 0) g.quad([x - 0.5, y(ze), ze], [x + 0.5, y(ze), ze], [x + 0.5, y(za), za], [x - 0.5, y(za), za]); else g.quad([x + 0.5, y(ze), ze], [x - 0.5, y(ze), ze], [x - 0.5, y(za), za], [x + 0.5, y(za), za]);
    }
    g.mat(MAT.PMETAL, trimHue).quad([-hw - ox, Y(mz + 0.3) + 0.05, mz + 0.3], [hw + ox, Y(mz + 0.3) + 0.05, mz + 0.3], [hw + ox, Y(mz) + 0.07, mz], [-hw - ox, Y(mz) + 0.07, mz]).quad([hw + ox, Y(mz - 0.3) + 0.05, mz - 0.3], [-hw - ox, Y(mz - 0.3) + 0.05, mz - 0.3], [-hw - ox, Y(mz) + 0.07, mz], [hw + ox, Y(mz) + 0.07, mz]);
    for (const x of [-hw * 0.5, 0, hw * 0.5]) whirly(g, x, Y(mz) - 0.05, mz);
    g.mat(MAT.PMETAL, tilt ? 0xd2cec2 : trimHue); bx(g, -hw - ox, hw + ox, Y(zb) - 0.2, Y(zb), zb - 0.14, zb); if (!para) bx(g, -hw - ox, hw + ox, Y(zf) - 0.2, Y(zf), zf, zf + 0.14);
    if (para) { g.mat(MAT.PMETAL, trimHue); bx(g, -hw - 0.05, hw + 0.05, fH, fH + 0.08, zF - T - 0.05, zF + 0.05);
      g.mat(MAT.CONCRETE, skin); for (const s of [-1, 1]) { const x = s * (hw - T / 2); bx(g, x - T / 2, x + T / 2, eave - 0.1, fH, zF - 1.3, zF - 0.001, 'b'); } }   // returns that hide the gutter end
  }

  // annex ---------------------------------------------------------------------
  const aStyle = pick(r, [{ m: MAT.BRICK, c: 0x96553f }, { m: MAT.BRICK, c: 0xb79a72 }, { m: MAT.RENDER, c: 0xd8d2c2 }, { m: MAT.BRICK, c: 0x6d4c42 }]);
  const aB: Band[] = [{ to: 4.9, m: aStyle.m, c: aStyle.c }, { to: 99, m: MAT.PMETAL, c: trimHue }], fr = 0xdad8d0;
  const up = (x: number, ww = 1.7): Op => ({ x0: x - ww / 2, x1: x + ww / 2, y0: 3.35, y1: 4.45 }), lo = (x: number, ww = 1.7): Op => ({ x0: x - ww / 2, x1: x + ww / 2, y0: 0.9, y1: 2.2 });
  const aF = [up(-2.2), up(0), up(2.2), lo(-1.9, 2.3)], aD: Op = { x0: 0.75, x1: 2.75, y0: 0, y1: 2.3 }, aS = [up(-1.6), up(1.3), lo(-0.2, 2)];
  g.push(acx, F, az1); wall(g, aw, aH - F, [...aF, aD], aB, PLASTER, true); aF.forEach((o, i) => glaze(g, o, i === 3 ? 3 : 2, 1, fr)); glaze(g, aD, 2, 1, trimHue);
  g.mat(MAT.PMETAL, trimHue); bx(g, 0.35, 3.15, 2.55, 2.7, 0, 1.1, 'k'); g.mat(MAT.METAL, STEEL); for (const x of [0.5, 3]) bx(g, x - 0.04, x + 0.04, 0, 2.55, 0.98, 1.06, 'tb'); g.pop();
  g.push(ax0, F, acz, 0, -Math.PI / 2); wall(g, ad, aH - F, aS, aB, PLASTER, true); aS.forEach(o => glaze(g, o, 2, 1, fr)); g.pop();
  const inB: Band[] = [{ to: 4.9, m: aStyle.m, c: aStyle.c }, { to: 99, m: MAT.PMETAL, c: trimHue }];
  const iD: Op = { x0: -0.5, x1: 0.5, y0: 0, y1: 2.1 };
  g.push(ax1, F, acz, 0, Math.PI / 2); wall(g, ad, aH - F, [{ x0: 0.3, x1: 1.3, y0: 0, y1: 2.1 }], inB, PLASTER, true); g.pop();
  g.push(acx, F, az0, 0, Math.PI); wall(g, aw, aH - F, [iD, { x0: -2.6, x1: -1, y0: 3.4, y1: 4.4 }], inB, PLASTER, true); g.pop();
  g.mat(MAT.INTERIOR, 0x94765a); bx(g, ax0 + 0.2, ax1 - 0.2, 2.75, 2.95, az0 + 0.2, az1 - 0.2, 'lrkf');           // upstairs floor
  g.mat(MAT.INTERIOR, 0xcfcac0); bx(g, acx + 0.6, acx + 0.72, F, 2.75, az0 + 0.2, az1 - 0.2, 'tb'); bx(g, acx - 0.9, acx - 0.78, 2.95, aR, az0 + 0.2, az1 - 0.2, 'tb');
  g.mat(MAT.CONCRETE, 0x8b8a85); bx(g, ax0 + 0.2, ax1 - 0.2, aR - 0.15, aR, az0 + 0.2, az1 - 0.2, 'lrkf');
  g.mat(MAT.TIMBER, 0x7a6248); bx(g, acx - 2.6, acx - 1.0, F, 0.9, az0 + 1.2, az0 + 2, 'b'); bx(g, acx + 0.4, acx + 2, 2.95, 3.7, az1 - 1.6, az1 - 0.9, 'b');

  // inside: portal frames, racking, stock, and a forklift that somebody parked properly ----------
  g.mat(MAT.METAL, 0x6b7378);
  for (let i = 1; i < 4; i++) {
    const x = -hw + (w * i) / 4 + (saw ? -0.2 : 0);
    for (const z of [zB + 0.42, zF - 0.42]) if (!(z > 0 && x < ax1 + 0.3)) bx(g, x - 0.12, x + 0.12, F, eave - 0.1, z - 0.16, z + 0.16, 'tb');
    if (saw) bx(g, x - 0.1, x + 0.1, eave - 0.35, eave, zB + T, zF - T, 'kf');
    else for (const s of [-1, 1]) { const a = mz, e = s > 0 ? zF - T : zB + T, ye = eave - 0.02, yp = peak - 0.08; for (const q of [-0.09, 0.09]) { const p: V[] = [[x + q, ye - 0.35, e], [x + q, yp - 0.35, a], [x + q, yp, a], [x + q, ye, e]]; if (s * q > 0) g.quad(p[0], p[1], p[2], p[3]); else g.quad(p[3], p[2], p[1], p[0]); }
      const b0: V = [x - 0.09, ye - 0.35, e], b1: V = [x + 0.09, ye - 0.35, e], b2: V = [x + 0.09, yp - 0.35, a], b3: V = [x - 0.09, yp - 0.35, a]; if (s > 0) g.quad(b3, b2, b1, b0); else g.quad(b0, b1, b2, b3); }
  }
  racking(g, -1.5, F, zB + 0.75, 0, 5, r);
  forklift(g, dx[openI] + 0.4, F, 2.6 + r() * 1.5, Math.PI * (0.92 + r() * 0.16), pick(r, [0xd9a520, 0xc7502c, 0x4f7d4a]));
  pallets(g, dx[(openI + 1) % 3], 2.2, 5, r);
  g.mat(MAT.INTERIOR, 0xc9a21e); for (const x of [dx[openI] - 1.9, dx[openI] + 1.8]) g.quad([x, F + 0.012, zF - 0.6], [x + 0.1, F + 0.012, zF - 0.6], [x + 0.1, F + 0.012, -3], [x, F + 0.012, -3]);   // marked aisle

  // outside clutter: empties beside the doors, never in front of one
  if (r() < 0.75) pallets(g, hw - 0.65, zF + 0.95, 4 + Math.floor(r() * 5), r);
  g.mat(MAT.PMETAL, 0xb03328); g.push(dx[0] + 2.45, F, zF); bx(g, 0, 0.32, 1.0, 1.65, 0, 0.2, 'k'); g.pop();   // hose reel cabinet
  g.push(hw, F, mz, 0, Math.PI / 2); g.mat(MAT.PMETAL, 0x9ea3a2); bx(g, 3.0, 3.9, 0.7, 2.2, 0, 0.3, 'k'); bx(g, 3.35, 3.45, 2.2, eave - F, 0, 0.1, 'kb'); g.pop();   // switchboard and conduit

  // signs of long use: a tenant painted out on the side wall, patched dents, a cage of gas and a smokers' chair
  const sk = (k: number) => [16, 8, 0].reduce((o, q) => o | (Math.min(255, Math.round(((skin >> q) & 255) * k)) << q), 0), wm = tilt ? MAT.CONCRETE : MAT.CORRUGATED;
  g.push(hw, F, mz, 0, Math.PI / 2); g.mat(wm, sk(1.13)); plate(g, -3.6, 1.9, 3.2, 4.6, 0.01); g.color(sk(0.93)); for (const [a, b] of [[-3.2, -2.5], [-2.2, -1.5], [-1.2, -0.9], [-0.6, 0.1], [0.4, 1.4]]) plate(g, a, b, 3.5, 4.3, 0.016); g.pop();
  g.push(-hw, F, mz, 0, -Math.PI / 2); g.mat(MAT.PMETAL, sk(0.86)); plate(g, 1.9, 3.1, 1.35, 2.5, 0.015); g.mat(MAT.METAL, 0x6d7072); for (const x of [1.96, 3.0]) for (const y of [1.42, 2.4]) plate(g, x, x + 0.04, y, y + 0.04, 0.02); g.pop();
  g.push(4.6, F, zB - 0.6, 0, Math.PI); g.mat(MAT.METAL, 0x5d6468); for (const x of [-0.9, 0.9]) for (const z of [-0.35, 0.35]) bx(g, x - 0.025, x + 0.025, 0, 1.5, z - 0.025, z + 0.025, 'tb'); for (const y of [0.05, 1.45]) bx(g, -0.92, 0.92, y, y + 0.04, -0.37, 0.37); g.mat(MAT.PMETAL, 0xc9cdca); for (const [x, c] of [[-0.6, 0xc9cdca], [-0.2, 0x2f6b4a], [0.2, 0x2f6b4a], [0.6, 0xb03328]] as const) g.color(c).cyl(x, 0.62, 0, 0.15, 0.15, 1.05, 'y', 7); g.pop();
  g.mat(MAT.FLAT, 0xd8d4c8).box(-3.4, F + 0.42, zB - 0.75, 0.46, 0.05, 0.44).box(-3.4, F + 0.7, zB - 0.54, 0.46, 0.5, 0.05); for (const x of [-3.6, -3.2]) for (const z of [-0.93, -0.57]) g.box(x, F + 0.2, zB + z, 0.05, 0.42, 0.05); g.mat(MAT.FLAT, 0x6d4a34).cyl(-2.95, F + 0.12, zB - 0.7, 0.11, 0.13, 0.24, 'y', 7);

  // firing positions ------------------------------------------------------------
  const P = F, H2 = Math.PI / 2;
  windows.push([acx + aF[0].x0 + 0.85, P + 3.35, az1, 0], [acx + 2.2, P + 3.35, az1, 0], [acx - 1.9, P + 0.9, az1, 0], [dx[openI] - 1.2, P + 1.0, zF, 0], [dx[openI] + 1.2, P + 1.0, zF, 0]);
  windows.push([ax0, P + 3.35, acz + 1.3, -H2], [-hw, P + 1.05, mz - 6.3, -H2], [-hw, P + 1.05, mz - 1.3, -H2]);
  windows.push([hw, P + 1.05, mz + 6.1, H2], [hw, P + 1.05, mz - 5.9, H2], [9.6, P + 1.05, zB, Math.PI], [-9.6, P + 1.05, zB, Math.PI]);
  let f = 1; if (flip) { f = -1; flipX(g); for (const v of windows) { v[0] *= -1; v[3] = v[3] === Math.PI ? Math.PI : -v[3]; } }

  // lettering last so it never mirrors ---------------------------------------------
  const name = pick(r, ['PALLETS', 'STEEL', 'FREIGHT', 'COLD STORE', 'TYRES', 'TILE BARN', 'HIRE']), scx = f * dx[1], sy = para ? 6.75 : saw ? eave - 0.38 : eave + 0.4, sz = zF + (saw ? 0.4 : 0.9);   // on an iron gable the sign stands proud of the gutter
  if (para) text(g, name, scx, sy, zF + 0.03, 0.72, tilt ? 0x33383c : WHITE);
  else { const ww = textW(name, 0.13) + 0.7; g.mat(MAT.SIGN, WHITE); bx(g, scx - ww / 2, scx + ww / 2, sy - 0.42, sy + 0.42, saw ? zF : sz - 0.22, sz); if (!saw) { g.mat(MAT.METAL, STEEL); for (const q of [-1, 1]) bx(g, scx + q * ww * 0.35 - 0.05, scx + q * ww * 0.35 + 0.05, sy - 0.75, sy - 0.42, zF, sz - 0.05, 'kt'); }
    text(g, name, scx, sy, sz + 0.015, 0.56, trimHue, 0.13); }
  dx.forEach((x, i) => { const nx = f * (x - dw / 2 - 0.55), n = String(f > 0 ? i + 1 : 3 - i); g.mat(MAT.SIGN, YELLOW); plate(g, nx - 0.24, nx + 0.24, 2.6, 3.2, zF + 0.02); text(g, n, nx, 2.9, zF + 0.035, 0.42, 0x1d1d1d); });
  { const x = f * (hw - 0.55); g.mat(MAT.PMETAL, WHITE); plate(g, x - 0.38, x + 0.38, 1.75, 2.75, zF + 0.03); g.color(0x1f5f9c); plate(g, x - 0.34, x + 0.34, 2.38, 2.7, zF + 0.036); text(g, 'STOP', x, 2.54, zF + 0.042, 0.16, WHITE); g.mat(MAT.PMETAL, 0x2b2d2f); for (let i = 0; i < 4; i++) plate(g, x - 0.3, x + 0.3 - (i * 3 % 4) * 0.07, 2.22 - i * 0.11, 2.27 - i * 0.11, zF + 0.036); }   // site rules
  return { geo: g, windows };
}

// ---------------------------------------------------------------- SERVO

const BRANDS = [
  { name: 'GALAH', a: 0xc23a5c, b: 0xd9d6d2, t: 0xf4f1ec }, { name: 'BRUMBY', a: 0x1f558f, b: 0xe8b52a, t: 0xf4f1ec }, { name: 'WATTLE', a: 0x23694a, b: 0xf0bd2e, t: 0xf6d24a },
] as const;

function pump(g: Geo, x: number, y: number, z: number, a: number, b: number) {
  g.push(x, y, z);
  g.mat(MAT.PMETAL, 0xe2e2de); bx(g, -0.28, 0.28, 0, 1.25, -0.42, 0.42, 'bt'); g.mat(MAT.PMETAL, a); bx(g, -0.3, 0.3, 1.25, 1.95, -0.46, 0.46); g.mat(MAT.SIGN, b); bx(g, -0.31, 0.31, 1.8, 1.88, -0.47, 0.47, 'tb');
  for (const s of [-1, 1]) {
    g.push(0, 0, 0, 0, (s * Math.PI) / 2);
    g.mat(MAT.WINDOW, 0x9fc0b4); plate(g, -0.3, 0.3, 1.36, 1.7, 0.315);
    g.mat(MAT.RUBBER, 0x1b1b1d);
    for (const [q, c] of [[-0.27, 0x2f8f4f], [0, 0xd8a51e], [0.27, 0x1d1d1d]] as const) {
      g.mat(MAT.FLAT, c); bx(g, q - 0.06, q + 0.06, 0.92, 1.16, 0.28, 0.4, 'k'); g.mat(MAT.RUBBER, 0x1b1b1d); bx(g, q - 0.022, q + 0.022, 0.3, 0.92, 0.31, 0.35, 'ktb');
    }
    g.pop();
  }
  g.pop();
}

function servo({ w, d, h }: Size, r: Rand): BuildingModel {
  const g = new Geo(), windows: Win[] = [], B = pick(r, BRANDS), flip = r() < 0.5, f = flip ? -1 : 1, F = 0.12;
  const hw = w / 2, hd = d / 2, zS = -0.7, sH = 4.15, roofY = 3.75, shopD = zS + hd, scz = (zS - hd) / 2;
  const wm = pick(r, [{ m: MAT.BRICK, c: 0x9a5a44 }, { m: MAT.RENDER, c: 0xd6cfbe }, { m: MAT.BRICK, c: 0xb8a07c }, { m: MAT.CONCRETE, c: 0xa9a59b }]);

  // apron, with darker lanes where the cars stop and drip
  g.mat(MAT.CONCRETE, 0x9a9890); bx(g, -hw, hw, -1, F, -hd, hd, 'b');
  const ix = [-5.3, 2.9];
  g.mat(MAT.CONCRETE, 0x6f6d68); for (const x of ix) for (const s of [-1.75, 1.75]) g.quad([x + s - 0.7, F + 0.012, 5.6], [x + s + 0.7, F + 0.012, 5.6], [x + s + 0.7, F + 0.012, 1], [x + s - 0.7, F + 0.012, 1]);
  g.mat(MAT.FLAT, 0xc9a733); for (const x of ix) for (const s of [-0.95, 0.95]) g.quad([x + s - 0.05, F + 0.018, 5.7], [x + s + 0.05, F + 0.018, 5.7], [x + s + 0.05, F + 0.018, 0.9], [x + s - 0.05, F + 0.018, 0.9]);
  [0x2f8f4f, 0xd8a51e, 0x33363a].forEach((c, i) => g.mat(MAT.FLAT, c).cyl(-1.9 + i * 0.75, F + 0.015, 4.9, 0.24, 0.24, 0.05, 'y', 8));

  // shop -------------------------------------------------------------------------
  const bands: Band[] = [{ to: 3.05, m: wm.m, c: wm.c }, { to: 99, m: MAT.PMETAL, c: B.a }], rear: Band[] = [{ to: 3.65, m: wm.m, c: wm.c }, { to: 99, m: MAT.PMETAL, c: B.a }];
  const g1: Op = { x0: -8.3, x1: -2.6, y0: 0.4, y1: 2.8 }, dr: Op = { x0: -2.4, x1: -0.3, y0: 0, y1: 2.8 }, g2: Op = { x0: -0.1, x1: 4.3, y0: 0.4, y1: 2.8 };
  g.push(0, F, zS); wall(g, w, sH - F, [g1, dr, g2], bands, PLASTER, true);
  glaze(g, g1, 4, 1, DARK); glaze(g, dr, 2, 1, B.a); glaze(g, g2, 3, 1, DARK);
  g.mat(MAT.SIGN, B.b); plate(g, -hw, hw, 3.02, 3.12, 0.015);
  for (const [x, c] of [[-7.6, 0xd9482f], [-6.1, 0x2e6fae], [0.6, 0xf0bd2e], [3.4, 0xd9482f]] as const) { g.mat(MAT.SIGN, c); plate(g, x - 0.35, x + 0.35, 0.55, 1.45, 0.045); g.mat(MAT.SIGN, WHITE); plate(g, x - 0.25, x + 0.25, 1.1, 1.32, 0.052); }
  g.mat(MAT.PMETAL, 0xd6d6d0); bx(g, -hw + 0.1, 4.7, 2.9, 3.0, 0, 0.9, 'k');   // awning blade
  g.pop();
  const bO: Op[] = [{ x0: -6.6, x1: -5.2, y0: 1.2, y1: 2.2 }, { x0: 3.8, x1: 5.2, y0: 1.2, y1: 2.2 }, { x0: -0.7, x1: 0.7, y0: 1.9, y1: 2.5 }];
  g.push(0, F, -hd, 0, Math.PI); wall(g, w, sH - F, bO, rear, PLASTER, true); bO.forEach(o => glaze(g, o, 2, 1, WHITE)); door(g, 2.4, 0.95, 2.1, 0x5d6a70); door(g, -3.6, 0.9, 2.1, 0x5d6a70);
  g.mat(MAT.PMETAL, 0xcfcac0); for (const x of [-hw + 0.4, hw - 0.4]) bx(g, x - 0.05, x + 0.05, 0, 3.6, 0, 0.1, 'kb');
  // wheelie bins and their red and yellow lids
  [0xb03328, 0xd8b52a].forEach((c, i) => { const x = 7.0 + i * 0.75; g.mat(MAT.PMETAL, 0x2f4a38).box(x, 0.5, 0.45, 0.56, 0.9, 0.62, { taper: [1.12, 1.12] }); g.mat(MAT.PMETAL, c).box(x, 0.99, 0.45, 0.64, 0.08, 0.74); }); g.pop();
  const sO: Op[] = [{ x0: -1.7, x1: 0.1, y0: 1.0, y1: 2.3 }], sL: Op[] = [{ x0: -0.1, x1: 1.7, y0: 1.0, y1: 2.3 }];
  g.push(hw, F, scz, 0, Math.PI / 2); wall(g, shopD, sH - F, sO, rear, PLASTER, true); glaze(g, sO[0], 2, 1, WHITE); g.pop();
  g.push(-hw, F, scz, 0, -Math.PI / 2); wall(g, shopD, sH - F, sL, rear, PLASTER, true); glaze(g, sL[0], 2, 1, WHITE); g.pop();
  // roof deck
  g.mat(MAT.INTERIOR, 0xcfcdc6); g.quad([-hw + 0.2, roofY - 0.2, -hd + 0.2], [hw - 0.2, roofY - 0.2, -hd + 0.2], [hw - 0.2, roofY - 0.2, zS - 0.2], [-hw + 0.2, roofY - 0.2, zS - 0.2]);
  g.mat(MAT.CORRUGATED, 0xa7aaa8).quad([-hw + 0.2, roofY + 0.1, zS - 0.2], [hw - 0.2, roofY + 0.1, zS - 0.2], [hw - 0.2, roofY - 0.05, -hd + 0.2], [-hw + 0.2, roofY - 0.05, -hd + 0.2]);
  condenser(g, -5.6, roofY, -3.8); condenser(g, -4.1, roofY, -3.8); condenser(g, 4.9, roofY, -4.2, 1.25); whirly(g, 1.2, roofY, -4.4);
  // inside: floor, storeroom wall, counter, fridges, aisles
  g.mat(MAT.INTERIOR, 0xc4beb0).quad([-hw, F + 0.01, zS], [hw, F + 0.01, zS], [hw, F + 0.01, -hd], [-hw, F + 0.01, -hd]);
  g.mat(MAT.INTERIOR, 0xd2cdc2); bx(g, 4.6, 4.75, F, roofY - 0.2, -hd + T, zS - T, 'tb'); bx(g, 0.4, 4.6, F, roofY - 0.2, -4.35, -4.2, 'tbr');
  g.mat(MAT.INTERIOR, 0x3c4a52); bx(g, -8.7, -2.2, F, 2.3, -hd + T, -hd + 0.95, 'bk'); g.mat(MAT.WINDOW, 0xbfe0e4); for (let i = 0; i < 6; i++) plate(g, -8.6 + i * 1.07, -7.62 + i * 1.07, 0.35, 2.1, -hd + 0.97);
  g.mat(MAT.INTERIOR, B.a); bx(g, 1.4, 4.1, F, 1.1, -2.6, -1.95, 'b');
  for (const x of [-7.4, -5.6, -3.8]) { g.mat(MAT.INTERIOR, 0xaeb2b3); bx(g, x - 0.3, x + 0.3, F, 1.5, -3.9, -1.7, 'b'); for (const s of [-1, 1]) for (const y of [0.35, 0.85]) { g.mat(MAT.INTERIOR, pick(r, [0xc9502f, 0xd8b52a, 0x4a86b0, 0x5d9a55])); bx(g, x + s * 0.34 - 0.05, x + s * 0.34 + 0.05, y, y + 0.35, -3.8, -1.8, 'b'); } }

  // ice freezer and swap-and-go gas cage, as on every servo wall in the country
  g.push(5.65, F, zS + 0.5); g.mat(MAT.PMETAL, 0xe9ecec); bx(g, -0.75, 0.75, 0.08, 1.85, -0.42, 0.38); g.mat(MAT.SIGN, 0x2a7fb8); plate(g, -0.72, 0.72, 1.2, 1.8, 0.395); g.mat(MAT.METAL, 0x9aa0a4); for (const x of [-0.08, 0.04]) bx(g, x, x + 0.04, 0.4, 1.1, 0.38, 0.43, 'k'); g.pop();
  g.push(7.55, F, zS + 0.5); g.mat(MAT.METAL, 0x5d6468);
  for (const x of [-0.95, 0, 0.95]) for (const z of [-0.4, 0.36]) bx(g, x - 0.025, x + 0.025, 0, 1.75, z - 0.025, z + 0.025, 'tb');
  for (const y of [0.06, 0.9, 1.75]) bx(g, -0.98, 0.98, y, y + 0.05, -0.42, 0.4);
  g.mat(MAT.PMETAL, 0xc9cdca); for (const y of [0.11, 0.95]) for (const x of [-0.7, -0.24, 0.24, 0.7]) g.cyl(x, y + 0.27, 0.05, 0.17, 0.17, 0.5, 'y', 7).cyl(x, y + 0.57, 0.05, 0.08, 0.06, 0.12, 'y', 5);
  g.pop();
  for (const x of [4.75, 6.5, 8.6]) bollard(g, x, zS + 1.25, 1.0 + F);
  // tank vent pipes up the side wall
  g.mat(MAT.METAL, 0xc4c7c4); for (let i = 0; i < 3; i++) g.cyl(hw + 0.12, 2.4, -4.9 + i * 0.22, 0.035, 0.035, 4.8 - i * 0.25, 'y', 5, false);

  // canopy ---------------------------------------------------------------------------
  const cx0 = -hw - 0.3, cx1 = 6.35, cz0 = -0.55, cz1 = hd + 1, y0 = h - 1.35, y1 = h - 0.3, ccx = (cx0 + cx1) / 2, cw = cx1 - cx0, cd = cz1 - cz0, ys = y0 + 0.32;
  const side = (L: number) => { g.mat(MAT.SIGN, B.a); plate(g, -L / 2, L / 2, ys, y1, 0); g.mat(MAT.SIGN, B.b); plate(g, -L / 2, L / 2, y0, ys, 0.0); g.mat(MAT.PMETAL, 0xc8c8c4).quad([L / 2, y0, -0.18], [-L / 2, y0, -0.18], [-L / 2, y1, -0.18], [L / 2, y1, -0.18]); g.mat(MAT.PMETAL, B.a).quad([-L / 2, y1, 0], [L / 2, y1, 0], [L / 2, y1, -0.18], [-L / 2, y1, -0.18]); };
  g.push(ccx, 0, cz1); side(cw); g.pop(); g.push(ccx, 0, cz0, 0, Math.PI); side(cw); g.pop(); g.push(cx1, 0, (cz0 + cz1) / 2, 0, Math.PI / 2); side(cd); g.pop(); g.push(cx0, 0, (cz0 + cz1) / 2, 0, -Math.PI / 2); side(cd); g.pop();
  g.mat(MAT.PMETAL, 0xdcdcd6).quad([cx0, y0, cz0], [cx1, y0, cz0], [cx1, y0, cz1], [cx0, y0, cz1]);
  g.mat(MAT.CORRUGATED, 0xb4b8b6).quad([cx0 + 0.15, y1 - 0.28, cz1 - 0.15], [cx1 - 0.15, y1 - 0.28, cz1 - 0.15], [cx1 - 0.15, y1 - 0.4, cz0 + 0.15], [cx0 + 0.15, y1 - 0.4, cz0 + 0.15]);
  g.mat(MAT.WINDOW, 0xf2eeda); for (const x of [-7.4, ix[0] + 2, -1.2, 0.9, 4.9]) for (const z of [1.4, 4.9]) bx(g, x - 0.32, x + 0.32, y0 - 0.05, y0, z - 0.32, z + 0.32, 't');
  g.mat(MAT.METAL, 0x8d9294); bx(g, cx0 + 0.5, cx1 - 0.5, y1 - 0.36, y1 - 0.18, (cz0 + cz1) / 2 - 0.1, (cz0 + cz1) / 2 + 0.1, 'b');

  // pump islands with the posts standing on them
  for (const x of ix) {
    g.mat(MAT.CONCRETE, 0xbdbab0).box(x, F + 0.09, 3.3, 1.15, 0.18, 5, { bevel: 0.05 }); const iy = F + 0.18;
    for (const z of [1.45, 5.15]) { g.mat(MAT.PMETAL, 0xe2e2dc); bx(g, x - 0.17, x + 0.17, iy, y0, z - 0.17, z + 0.17, 'tb'); g.mat(MAT.SIGN, B.a); bx(g, x - 0.18, x + 0.18, iy, iy + 1.1, z - 0.18, z + 0.18, 'tb'); }
    pump(g, x, iy, 2.55, B.a, B.b); pump(g, x, iy, 4.05, B.a, B.b);
    g.mat(MAT.PMETAL, 0x3a5f8a); bx(g, x - 0.16, x + 0.16, iy, iy + 0.6, 3.15, 3.45, 'b');   // squeegee bucket and bin
    for (const z of [0.62, 5.98]) { g.mat(MAT.FLAT, YELLOW); g.push(x, F, z); bx(g, -0.45, -0.37, 0, 0.8, -0.04, 0.04, 'b'); bx(g, 0.37, 0.45, 0, 0.8, -0.04, 0.04, 'b'); bx(g, -0.45, 0.45, 0.72, 0.8, -0.05, 0.05); g.pop(); }
  }

  // price board, carcass here and digits after mirroring
  const px = 7.95, pz = 5.1, pw = 0.95, pt = h + 1.0;
  g.mat(MAT.CONCRETE, 0xb5b2a8); bx(g, px - 1.05, px + 1.05, F, F + 0.3, pz - 0.35, pz + 0.35, 'b');
  g.mat(MAT.PMETAL, 0x3b3f42); bx(g, px - pw, px + pw, F + 0.3, pt - 1.5, pz - 0.14, pz + 0.14, 'b'); g.mat(MAT.SIGN, B.a); bx(g, px - pw - 0.05, px + pw + 0.05, pt - 1.5, pt, pz - 0.17, pz + 0.17);
  g.mat(MAT.PMETAL, 0x59b3c9); bx(g, 8.35, 8.65, F, F + 1.35, 2.3, 2.55, 'b'); g.mat(MAT.RUBBER, 0x1b1b1d).cyl(8.5, F + 0.85, 2.6, 0.16, 0.16, 0.08, 'z', 8);   // air and water

  const Y = F, H2 = Math.PI / 2;
  windows.push([-7, Y + 0.9, zS, 0], [-4, Y + 0.9, zS, 0], [1, Y + 0.9, zS, 0], [3.4, Y + 0.9, zS, 0], [hw, Y + 1, scz + 0.8, H2], [-hw, Y + 1, scz + 0.8, -H2], [5.9, Y + 1.2, -hd, Math.PI], [-4.5, Y + 1.2, -hd, Math.PI]);
  if (flip) { flipX(g); for (const v of windows) { v[0] *= -1; v[3] = v[3] === Math.PI ? Math.PI : -v[3]; } }

  // lettering ------------------------------------------------------------------------
  const ty = (ys + y1) / 2;
  text(g, B.name, f * ccx, ty, cz1 + 0.02, 0.5, B.t, 0.13);
  g.push(f * (f > 0 ? cx1 : cx0), 0, (cz0 + cz1) / 2, 0, H2); text(g, B.name, 0, ty, 0.02, 0.5, B.t, 0.13); g.pop();
  g.push(f * (f > 0 ? cx0 : cx1), 0, (cz0 + cz1) / 2, 0, -H2); text(g, B.name, 0, ty, 0.02, 0.5, B.t, 0.13); g.pop();
  text(g, 'ICE', f * 5.65, F + 1.5, zS + 0.91, 0.38, WHITE, 0.11); text(g, 'GAS', f * 7.55, F + 2.35, zS + 0.03, 0.36, 0x2b2d2f, 0.1);
  const p0 = 289 + Math.floor(r() * 40), out = r() < 0.5, rows: [string, string][] = [['E10', `${p0}.9`], ['U91', `${p0 + 6}.9`], ['P98', `${p0 + 29}.9`], ['DSL', out ? 'OUT' : `${p0 + 71}.9`]];
  for (const s of [0, Math.PI]) {
    g.push(f * px, 0, pz, 0, s); text(g, B.name, 0, pt - 1.12, 0.185, 0.42, B.t, 1.55 / (textW(B.name, 1)));
    // three rising bars, the brand mark
    g.mat(MAT.SIGN, B.b); for (let i = 0; i < 3; i++) plate(g, -0.33 + i * 0.24, -0.15 + i * 0.24, pt - 0.72, pt - 0.5 + i * 0.13, 0.185);
    rows.forEach(([a, b], i) => { const y = pt - 1.95 - i * 0.82; g.mat(MAT.SIGN, 0x141618); plate(g, -0.88, 0.88, y - 0.35, y + 0.35, 0.155); text(g, a, -0.62, y, 0.17, 0.24, WHITE, 0.036); text(g, b, 0.27, y, 0.17, 0.46, b === 'OUT' ? 0xe0452f : 0xf5c94a, b === 'OUT' ? 0.085 : 0.066); });
    g.pop();
  }
  return { geo: g, windows };
}

export const buildings: Record<string, (s: Size, r: Rand) => BuildingModel> = { shed, servo };
