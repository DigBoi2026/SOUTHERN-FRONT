// Primary school (1960s Victorian light-timber-construction classrooms) and suburban railway station.
import { Geo, MAT, type BuildingModel } from '../render/kit';

type R = () => number;
type P2 = [number, number];
type Win = [number, number, number, number];
const pick = <T>(r: R, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
const HP = Math.PI / 2;

// ---- small helpers, all authored on a wall that faces +Z with its face at z = 0 ----
/** Flat rectangle facing +Z. */
const pane = (g: Geo, x: number, y: number, z: number, w: number, h: number) =>
  g.quad([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]);
/** Flat convex outline facing +Z, points counter-clockwise. */
const poly = (g: Geo, z: number, p: P2[]) => { for (let i = 1; i < p.length - 1; i++) g.tri([p[0][0], p[0][1], z], [p[i][0], p[i][1], z], [p[i + 1][0], p[i + 1][1], z]); };
const disc = (g: Geo, x: number, y: number, z: number, rx: number, ry = rx, n = 10) => poly(g, z, Array.from({ length: n }, (_, i): P2 => [x + Math.cos((i / n) * 6.2832) * rx, y + Math.sin((i / n) * 6.2832) * ry]));
/** Applied trim: a box without its hidden back. */
const trim = (g: Geo, x: number, y: number, w: number, h: number, d: number) => {
  const a = x - w / 2, b = x + w / 2, c = y - h / 2, e = y + h / 2;
  pane(g, x, y, d, w, h);
  g.quad([a, e, d], [b, e, d], [b, e, 0], [a, e, 0]).quad([a, c, 0], [b, c, 0], [b, c, d], [a, c, d]);
  g.quad([b, c, d], [b, c, 0], [b, e, 0], [b, e, d]).quad([a, c, 0], [a, c, d], [a, e, d], [a, e, 0]);
};
/** Upright glazing bar: front and two sides only. */
const bar = (g: Geo, x: number, y: number, w: number, h: number, d: number) => {
  const a = x - w / 2, b = x + w / 2, c = y - h / 2, e = y + h / 2;
  pane(g, x, y, d, w, h); g.quad([b, c, d], [b, c, 0], [b, e, 0], [b, e, d]).quad([a, c, 0], [a, c, d], [a, e, d], [a, e, 0]);
};
/** Window bank: n lights, optional transom, frame in one colour. x is the centre. */
const bank = (g: Geo, x: number, y0: number, y1: number, w: number, n: number, frame: number, transom = 0) => {
  const h = y1 - y0, ym = (y0 + y1) / 2;
  g.mat(MAT.WINDOW, 0x5f7a86); for (let i = 0; i < n; i++) pane(g, x - w / 2 + (w * (i + 0.5)) / n, ym, 0.03, w / n, h);
  g.mat(MAT.TIMBER, frame); trim(g, x, y0 - 0.03, w + 0.16, 0.09, 0.11); trim(g, x, y1 + 0.03, w + 0.16, 0.09, 0.08);
  for (let i = 0; i <= n; i++) bar(g, x - w / 2 + (w * i) / n, ym, i % n ? 0.07 : 0.1, h, 0.07);
  if (transom) { pane(g, x, transom, 0.065, w, 0.07); }
};
/** Sloping sheet running along X between two (z, y) edges. */
const sheet = (g: Geo, x: number, w: number, a: P2, b: P2, t = 0.1) => g.profile([[a[0], a[1]], [b[0], b[1]], [b[0], b[1] - t], [a[0], a[1] - t]], x, w);

const GLYPH: Record<string, string> = {
  A: '010101111101101', C: '011100100100011', E: '111100110100111', H: '101101111101101', I: '111010010010111', K: '101101110101101', L: '100100100100111', O: '111101101101111',
  P: '110101110100100', R: '110101110101101', S: '011100010001110', T: '111010010010010', X: '101101010101101', Y: '101101010010010', F: '111100110100100', '1': '010110010010111', G: '011100101101011', '2': '110001010100111', ' ': '000000000000000', U: '101101101101111',
  M: '1000111011101011000110001', N: '1000111001101011001110001', W: '1000110001101011101110001',
};
/** Block lettering facing +Z, centred on x, y. h is cap height. */
const text = (g: Geo, s: string, x: number, y: number, z: number, h: number) => {
  const c = h / 5, wide = (k: string) => GLYPH[k].length / 5;
  let cx = x - ([...s].reduce((n, k) => n + wide(k) + 1, 0) - 1) * c / 2;
  for (const k of s) {
    const w = wide(k), d = GLYPH[k], used = new Set<number>(), on = (i: number, j: number) => i < w && j < 5 && d[j * w + i] === '1' && !used.has(j * w + i);
    const put = (i: number, j: number, nx: number, ny: number) => { for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) used.add((j + b) * w + i + a); pane(g, cx + (i + nx / 2) * c, y + h / 2 - (j + ny / 2) * c, z, nx * c, ny * c); };
    for (let i = 0; i < w; i++) for (let j = 0; j < 5; j++) { let n = 0; while (on(i, j + n)) n++; if (n >= 3) put(i, j, 1, n); }
    for (let j = 0; j < 5; j++) for (let i = 0; i < w; i++) { let n = 0; while (on(i + n, j)) n++; if (n) put(i, j, n, 1); }
    cx += (w + 1) * c;
  }
};

const KIDS = [0xd8432f, 0xf0a51e, 0x3f9a4a, 0x2f78b8, 0x8a4fa3, 0xe56a9a, 0x1fa39a] as const;

function school(s: { w: number; d: number; h: number }, r: R): BuildingModel {
  const g = new Geo(), windows: Win[] = [];
  const X = s.w / 2, Z = s.d / 2, FL = 0.45, TOP = 3.65, ZF = Z - 2.4;          // classrooms run from -Z to ZF, the walkway from ZF to Z
  const board = pick(r, [0xe4dcc0, 0xd9dfd2, 0xe8d9a8, 0xcfdbe0]), brick = pick(r, [0xa8603f, 0xc99a68, 0x8d4a36, 0xb98a5e]), iron = pick(r, [0x9aa39f, 0x5e7564, 0x8f4a3c, 0xb9b7a6]);
  const frame = 0xf2efe4, steel = 0xe9e6da, hue = Math.floor(r() * KIDS.length), kid = (i: number) => KIDS[(hue + i) % KIDS.length];

  // slabs and foundations
  g.mat(MAT.BRICK, brick).box(0, (FL - 1.08) / 2, (ZF - Z) / 2, s.w - 0.04, FL + 1 - 0.08, ZF + Z - 0.04);
  g.mat(MAT.INTERIOR, 0xa58d68).box(0, FL - 0.04, (ZF - Z) / 2, s.w - 0.5, 0.08, ZF + Z - 0.4);
  g.mat(MAT.CONCRETE, 0xb5b1a6).box(0, -0.35, (Z + ZF) / 2 + 0.02, s.w, 1.3, Z - ZF);
  g.mat(MAT.SIGN, 0xe8c32a).quad([-X, 0.312, Z - 0.02], [X, 0.312, Z - 0.02], [X, 0.312, Z - 0.14], [-X, 0.312, Z - 0.14]);

  // bays: four classrooms and one entrance / library bay
  const entry = 1 + Math.floor(r() * 3), eW = 5.6, cW = (s.w - 0.6 - eW) / 4;
  const bays: { x: number; w: number; entry: boolean; c: number }[] = [];
  for (let i = 0, x = -X + 0.3; i < 5; i++) { const w = i === entry ? eW : cW; bays.push({ x: x + w / 2, w, entry: i === entry, c: kid(i) }); x += w; }

  // long walls, 0.25 m thick
  const wallH = TOP - FL + 0.05;
  g.mat(MAT.WEATHERBOARD, board).box(0, FL + wallH / 2, ZF - 0.125, s.w - 0.6, wallH, 0.25).box(0, FL + wallH / 2, -Z + 0.125, s.w - 0.6, wallH, 0.25);
  // brick end walls carried up past the roof line, as blades
  const RZ = (ZF - Z) / 2, RY = s.h - 0.12, EY = 3.72, sl = (RY - EY) / (ZF + 0.55 - RZ), roofY = (z: number) => RY - Math.abs(z - RZ) * sl, tilt = Math.atan(sl);
  for (const e of [-1, 1]) {
    g.mat(MAT.BRICK, brick).profile([[-Z, FL - 0.1], [ZF, FL - 0.1], [ZF, roofY(ZF) + 0.2], [RZ, RY + 0.24], [-Z, roofY(-Z) + 0.2]], e * (X - 0.15), 0.3);
    g.mat(MAT.PMETAL, steel); sheet(g, e * (X - 0.15), 0.38, [RZ, RY + 0.31], [ZF + 0.03, roofY(ZF) + 0.27], 0.08); sheet(g, e * (X - 0.15), 0.38, [-Z - 0.03, roofY(-Z) + 0.27], [RZ, RY + 0.31], 0.08);
  }
  // roof: iron over the classrooms, a lower skillion over the walkway
  const rw = s.w - 0.6;
  g.mat(MAT.CORRUGATED, iron); sheet(g, 0, rw, [RZ, RY], [ZF + 0.55, EY]); sheet(g, 0, rw, [-Z - 0.55, EY], [RZ, RY]);
  g.mat(MAT.PMETAL, iron).box(0, RY + 0.01, RZ, rw, 0.07, 0.36);
  const K0: P2 = [ZF + 0.02, 3.3], K1: P2 = [Z + 1.05, 2.86], kY = (z: number) => K0[1] + ((z - K0[0]) / (K1[0] - K0[0])) * (K1[1] - K0[1]);
  g.mat(MAT.CORRUGATED, iron); sheet(g, 0, s.w + 0.2, K0, K1, 0.07);
  for (const b of bays) if (!b.entry) { g.mat(MAT.CORRUGATED, 0xe6ecdf); sheet(g, b.x + 0.6, 0.85, [K0[0] + 0.3, kY(K0[0] + 0.3) + 0.03], [K1[0] - 0.25, kY(K1[0] - 0.25) + 0.03], 0.03); }
  g.mat(MAT.PMETAL, 0xf0ede2).box(0, 2.83, Z + 1.09, s.w + 0.2, 0.17, 0.1).box(0, EY - 0.05, ZF + 0.58, rw, 0.13, 0.1).box(0, EY - 0.05, -Z - 0.58, rw, 0.15, 0.12);
  // roof frame, seen when the iron comes off
  g.mat(MAT.TIMBER, 0xb08a5a); for (let i = -4; i <= 4; i++) { const x = i * 4.05; g.box(x, 3.62, RZ, 0.09, 0.14, ZF + Z - 0.5); for (const q of [-1, 1]) g.box(x, (RY + EY) / 2 - 0.2, RZ + q * 2.5, 0.08, 0.12, 4.9, { rx: q * tilt }); }

  // walkway posts, painted by the grades
  const nP = 10; for (let i = 0; i <= nP; i++) { const x = -X + 0.25 + ((s.w - 0.5) * i) / nP; g.mat(MAT.PMETAL, kid(i)).box(x, 1.55, Z - 0.12, 0.12, 2.52, 0.12); }
  g.mat(MAT.PMETAL, steel).box(0, 2.84, Z - 0.12, s.w - 0.3, 0.13, 0.08);

  // front of each bay
  g.push(0, 0, ZF);
  bays.forEach((b, i) => {
    const L = b.x - b.w / 2;
    if (b.entry) {
      g.mat(MAT.BRICK, brick); trim(g, L + 0.4, 1.85, 0.7, 2.8, 0.14); trim(g, L + b.w - 0.4, 1.85, 0.7, 2.8, 0.14);
      bank(g, b.x, FL + 0.06, 2.95, 3.5, 4, frame, 2.42);
      g.mat(MAT.SIGN, b.c); for (const q of [-0.44, 0.44]) { pane(g, b.x + q, 0.78, 0.045, 0.78, 0.5); pane(g, b.x + q * 0.35, 1.45, 0.075, 0.05, 0.42); }
      return;
    }
    const dx = L + 0.75, wx = L + 1.55 + (b.w - 1.95) / 2, ww = b.w - 1.95;
    g.mat(MAT.TIMBER, frame); trim(g, dx, 1.76, 1.12, 2.66, 0.05);
    g.mat(MAT.PMETAL, b.c); trim(g, dx, 1.48, 0.92, 2.06, 0.08);
    g.mat(MAT.WINDOW, 0x5f7a86); pane(g, dx, 1.95, 0.11, 0.5, 0.6); pane(g, dx, 2.79, 0.08, 0.92, 0.4);
    bank(g, wx, 1.4, 3.02, ww, 5, frame, 2.5);
    // spandrel panels and the bag hooks under the glass
    for (let k = 0; k < 5; k++) { g.mat(MAT.SIGN, k % 2 ? board : b.c); pane(g, wx - ww / 2 + (ww * (k + 0.5)) / 5, 0.92, 0.03, ww / 5 - 0.06, 0.7); }
    g.mat(MAT.TIMBER, 0xb08a5a); trim(g, wx, 1.18, ww, 0.1, 0.06);
    for (let k = 0; k < 9; k++) if (r() < 0.62) { g.mat(MAT.SIGN, kid(Math.floor(r() * 7))); trim(g, wx - ww / 2 + 0.35 + (k * (ww - 0.7)) / 8, 0.92, 0.3, 0.4, 0.2); }
    windows.push([wx - ww * 0.3, 1.4, ZF, 0], [wx + ww * 0.3, 1.4, ZF, 0]);
    if (i % 2 === 0) { g.mat(MAT.PMETAL, 0xc9ccca); g.box(wx + 0.6, 0.72, 1.55, 1.9, 0.05, 0.34).box(wx - 0.2, 0.5, 1.55, 0.06, 0.4, 0.3).box(wx + 1.4, 0.5, 1.55, 0.06, 0.4, 0.3); }
  });
  g.pop();

  // hopscotch on the walkway, outside one of the classrooms
  const hb = bays[entry + 1], hx = hb.x - 2.2; let n = 0;
  for (const [cx, row] of [[0, 0], [0.48, 1], [0.48, -1], [0.96, 0], [1.44, 1], [1.44, -1], [1.92, 0]]) { const x = hx + cx, z = ZF + 0.75 + row * 0.24; g.mat(MAT.SIGN, kid(n++)).quad([x, 0.312, z + 0.22], [x + 0.44, 0.312, z + 0.22], [x + 0.44, 0.312, z - 0.22], [x, 0.312, z - 0.22]); }

  // entrance gablet, name board, bell and flag
  const E = bays[entry], gz = Z + 0.92;
  g.push(E.x, 0, 0);
  g.mat(MAT.WEATHERBOARD, board); poly(g, gz + 0.1, [[-2.7, 2.9], [2.7, 2.9], [2.7, 3.35], [0, 4.45], [-2.7, 3.35]]);
  const bk = ZF + 0.35;
  g.mat(MAT.CORRUGATED, iron);
  for (const q of [-1, 1]) { // two slopes running back to the main roof
    const a: [number, number, number] = [q * 2.85, 3.32, gz + 0.22], b: [number, number, number] = [0, 4.5, gz + 0.22], c: [number, number, number] = [0, 4.5, bk - 1.5], d: [number, number, number] = [q * 2.85, 3.32, bk];
    const u = (p: number[]): P2 => [p[2], p[0]], up = q > 0 ? [a, d, c, b] : [a, b, c, d], dn = [...up].reverse();
    for (const [f, o] of [[up, 0], [dn, -0.08]] as const) { const v = f.map((p): [number, number, number] => [p[0], p[1] + o, p[2]]); g.tri(v[0], v[1], v[2], undefined, undefined, undefined, u(v[0]), u(v[1]), u(v[2])).tri(v[0], v[2], v[3], undefined, undefined, undefined, u(v[0]), u(v[2]), u(v[3])); }
    g.mat(MAT.PMETAL, E.c).box(q * 1.43, 3.87, gz + 0.2, 3.12, 0.2, 0.09, { rz: -q * Math.atan2(1.18, 2.85) }).mat(MAT.CORRUGATED, iron);
  }
  g.push(0, 0, gz + 0.1);
  g.mat(MAT.SIGN, 0x1f4e79); trim(g, 0, 3.28, 4.7, 0.66, 0.06);
  g.mat(MAT.SIGN, 0xf7f4e8); text(g, 'PRIMARY SCHOOL', 0, 3.28, 0.085, 0.36);
  g.mat(MAT.SIGN, E.c); disc(g, 0, 3.96, 0.03, 0.27, 0.27, 12); g.mat(MAT.SIGN, 0xf7e27a); disc(g, 0, 3.96, 0.05, 0.15, 0.15, 8);
  g.pop();
  g.mat(MAT.METAL, 0xb08a3a).cyl(1.9, 2.42, Z - 0.1, 0.17, 0.08, 0.24, 'y', 8);                     // the bell
  g.mat(MAT.PMETAL, 0xeceae2).cyl(-3.05, 3.4, Z + 0.95, 0.05, 0.035, 6.8, 'y', 6);
  for (const back of [0, Math.PI]) { g.push(-3.05 + 0.75, 6.25, Z + 0.95, 0, back); g.mat(MAT.SIGN, 0x1b2f6b); pane(g, 0, 0, 0.012, 1.4, 0.72); const m = back ? -1 : 1; g.mat(MAT.SIGN, 0xf4f4f4); pane(g, -0.36 * m, 0.17, 0.02, 0.6, 0.11); pane(g, -0.36 * m, 0.17, 0.02, 0.12, 0.34); for (const [u, v] of [[-0.36, -0.2], [0.3, 0.22], [0.3, -0.24], [0.14, 0.02], [0.47, 0.06]]) pane(g, u * m, v, 0.02, 0.08, 0.08); g.mat(MAT.SIGN, 0xc22a30); pane(g, -0.36 * m, 0.17, 0.028, 0.6, 0.05); pane(g, -0.36 * m, 0.17, 0.028, 0.05, 0.34); g.pop(); }
  g.pop();

  // back wall: more glass, coloured panels, two doors with steps
  g.push(0, 0, -Z, 0, Math.PI);
  bays.forEach((b, i) => {
    const x = -b.x, door = i === 0 || i === 4;
    const ww = b.entry ? 3.2 : door ? b.w - 2.2 : b.w - 1, wx = door ? x - 0.7 : x, k = b.entry ? 3 : 6;
    bank(g, wx, b.entry ? 1.9 : 1.4, 3.02, ww, k, frame, b.entry ? 0 : 2.5);
    if (!b.entry) for (let j = 0; j < k; j++) { g.mat(MAT.SIGN, j % 3 === 1 ? b.c : j % 3 ? 0xf0ecdc : board); pane(g, wx - ww / 2 + (ww * (j + 0.5)) / k, 0.92, 0.03, ww / k - 0.06, 0.74); }
    if (!b.entry) windows.push([-wx, 1.4, -Z, Math.PI]);
    if (door) { const dx = x + b.w / 2 - 0.85; g.mat(MAT.TIMBER, frame); trim(g, dx, 1.62, 1.08, 2.4, 0.05); g.mat(MAT.PMETAL, b.c); trim(g, dx, 1.5, 0.9, 2.1, 0.08); g.mat(MAT.WINDOW, 0x5f7a86); pane(g, dx, 1.98, 0.11, 0.45, 0.6); g.mat(MAT.CONCRETE, 0xb5b1a6).box(dx, 0.1, 0.4, 1.3, 0.62, 0.8).box(dx, 0, 0.92, 1.3, 0.3, 0.3); }
    g.mat(MAT.PMETAL, steel); trim(g, x - b.w / 2, 2.1, 0.09, 3.1, 0.1);
  });
  // rainwater tank for the kitchen garden, garden beds, air conditioners
  const tx = -bays[entry].x;
  g.mat(MAT.CORRUGATED, 0x7d9a86).cyl(tx - 1.6, 0.85, 0.6, 0.55, 0.55, 1.7, 'y', 12).mat(MAT.PMETAL, 0x5d7a66).cyl(tx - 1.6, 1.77, 0.6, 0.55, 0.12, 0.16, 'y', 12);
  for (const q of [-3.6, -6.3]) { const bx = tx + q; g.mat(MAT.TIMBER, 0x9a7148).box(bx, 0.18, 0.62, 2.2, 0.38, 0.8); g.mat(MAT.LEAF, 0x5f8a3e); for (let j = 0; j < 4; j++) g.sphere(bx - 0.8 + j * 0.53, 0.5, 0.62, 0.26, 0.2 + r() * 0.22, 0.28, 5, 3); }
  for (const b of [bays[0], bays[4]]) g.mat(MAT.PMETAL, 0xd9d8cf).box(-b.x + 1.3 * Math.sign(b.x), 0.42, 0.3, 0.9, 0.75, 0.4);
  g.pop();

  // end walls: a landscape mural on one, a wall of painted class tiles on the other
  const flip = r() < 0.5 ? 1 : -1, cz = 0.6;
  g.push(flip * X, 0, cz, 0, flip * HP);
  { const W = 5.0, y0 = 0.75, y1 = 3.7, x0 = -W / 2, x1 = W / 2;
    g.mat(MAT.SIGN, 0xf4eddb); trim(g, 0, (y0 + y1) / 2, W + 0.2, y1 - y0 + 0.2, 0.03);
    g.mat(MAT.SIGN, 0x8ed0e6); pane(g, 0, (y0 + y1) / 2, 0.05, W, y1 - y0);
    g.mat(MAT.SIGN, 0xf8c43a); disc(g, 1.45, 3.02, 0.07, 0.42, 0.42, 12);
    g.mat(MAT.SIGN, 0x8a6bb0); poly(g, 0.08, [[x0, 1.2], [x1, 1.2], [x1, 2.1], [1.3, 2.55], [0.2, 2.2], [-1.2, 2.8], [x0, 2.3]]);
    g.mat(MAT.SIGN, 0x4e9a51); poly(g, 0.1, [[x0, y0], [x1, y0], [x1, 1.85], [1.6, 1.98], [-0.6, 1.5], [x0, 1.75]]);
    g.mat(MAT.SIGN, 0xe0a23c); poly(g, 0.12, [[x0, y0], [x1, y0], [x1, 1.05], [0.6, 1.35], [-1, 1.2], [x0, 1.3]]);
    g.mat(MAT.SIGN, 0xf1e6d0); poly(g, 0.14, [[-1.95, 1.0], [-1.72, 1.0], [-1.74, 2.5], [-1.88, 2.5]]);   // ghost gum
    g.mat(MAT.SIGN, 0x2f6e4a); disc(g, -1.8, 2.75, 0.16, 0.6, 0.42, 9); disc(g, -1.35, 2.45, 0.165, 0.38, 0.26, 8);
    for (let i = 0; i < 5; i++) { const x = -0.75 + i * 0.62, h = 0.62 + r() * 0.2; g.mat(MAT.SIGN, kid(i * 2 + 1)); poly(g, 0.15, [[x - 0.2, 0.9], [x + 0.2, 0.9], [x + 0.1, 0.9 + h], [x - 0.1, 0.9 + h]]); if (i < 4) pane(g, x + 0.31, 0.9 + h * 0.72, 0.145, 0.46, 0.07); g.mat(MAT.SIGN, pick(r, [0x8a5a3a, 0xe8b98f, 0xc98d5e, 0x5a3a28])); disc(g, x, 1.03 + h, 0.17, 0.15, 0.16, 8); }
  }
  g.pop();
  g.push(-flip * X, 0, cz, 0, -flip * HP);
  g.mat(MAT.SIGN, 0xf4eddb); trim(g, 0, 2.2, 5.0, 2.9, 0.03);
  for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { const x = -2.1 + i * 0.7, y = 1.15 + j * 0.7, c = Math.floor(r() * 7), k = (i * 3 + j * 5) % 4; g.mat(MAT.SIGN, kid(c)); pane(g, x, y, 0.05, 0.64, 0.64); g.mat(MAT.SIGN, k % 2 ? kid(c + 3) : 0xf7f1de); if (k === 0) disc(g, x, y, 0.07, 0.2, 0.2, 6); else if (k === 1) poly(g, 0.07, [[x - 0.24, y - 0.2], [x + 0.24, y - 0.2], [x, y + 0.24]]); else if (k === 2) pane(g, x, y, 0.07, 0.3, 0.3); }
  g.pop();
  for (const e of [-1, 1]) { g.push(e * X, 0, 0, 0, e * HP); const wx = e * 4.35; bank(g, wx, 1.4, 3.0, 1.7, 2, frame); g.mat(MAT.PMETAL, steel); g.pop(); windows.push([e * X, 1.4, -4.35, e * HP]); }

  // on the roof: solar panels, whirlybird vents, evaporative coolers, flue
  const onRoof = (x: number, z: number, f: () => void) => { g.push(x, roofY(z), z, z > RZ ? tilt : -tilt); f(); g.pop(); };
  const solar = bays[entry === 1 ? 3 : 1];
  onRoof(solar.x, RZ + 2.6, () => { for (let i = 0; i < 6; i++) for (const q of [-1, 1]) { g.mat(MAT.PMETAL, 0xaab0b4).box(-2.75 + i * 1.1, 0.1, q * 0.86, 1.05, 0.05, 1.66); const x = -2.75 + i * 1.1, z = q * 0.86; g.mat(MAT.SIGN, 0x16243f).quad([x - 0.48, 0.135, z + 0.79], [x + 0.48, 0.135, z + 0.79], [x + 0.48, 0.135, z - 0.79], [x - 0.48, 0.135, z - 0.79]); } });
  for (const b of bays) if (!b.entry) g.mat(MAT.METAL, 0xb9bdbc).cyl(b.x, RY + 0.05, RZ - 0.7, 0.16, 0.16, 0.5, 'y', 8, false).sphere(b.x, RY + 0.42, RZ - 0.7, 0.27, 0.22, 0.27, 8, 4);
  for (const b of [bays[0], bays[4]]) { const z = RZ - 3; g.mat(MAT.PMETAL, 0xd8d3c2).box(b.x - 1.4, roofY(z) + 0.42, z, 1.15, 0.8, 1.15, { bevel: 0.08 }).mat(MAT.PMETAL, 0x77756c).box(b.x - 1.4, roofY(z) + 0.4, z, 1.17, 0.4, 0.8); }

  // inside: walls between rooms, whiteboards, desks in rows
  for (let i = 0; i < 4; i++) { const x = bays[i].x + bays[i].w / 2; g.mat(MAT.INTERIOR, 0xe6dfca).box(x, FL + 1.55, RZ, 0.14, 3.1, ZF + Z - 0.5); }
  bays.forEach((b, i) => {
    if (b.entry) { g.mat(MAT.INTERIOR, 0x9a7148).box(b.x + 1.2, FL + 0.55, RZ - 1.2, 0.5, 1.1, 3.4).box(b.x - 1.2, FL + 0.55, RZ - 1.2, 0.5, 1.1, 3.4); return; }
    const x = b.x - b.w / 2 + 0.12; g.mat(MAT.INTERIOR, 0x2f4f40).box(x, FL + 1.55, RZ, 0.06, 1.2, 3.6);
    g.mat(MAT.INTERIOR, b.c).box(b.x + 1.6, FL + 0.015, RZ - 2.6, 2.6, 0.03, 2.2);                         // reading mat
    g.mat(MAT.INTERIOR, i % 2 ? 0xc9a877 : 0xd8c39a); for (const q of [-1.1, 1.3]) for (const z of [-0.2, 2.5]) g.box(b.x + q, FL + 0.58, RZ + z, 1.3, 0.05, 1.3).box(b.x + q, FL + 0.28, RZ + z, 0.12, 0.56, 0.9);
  });
  return { geo: g, windows };
}

function station(s: { w: number; d: number; h: number }, r: R): BuildingModel {
  const g = new Geo(), windows: Win[] = [];
  const X = s.w / 2, Z = s.d / 2, FL = 0.5, ZF = Z - 2.7, TOP = 3.95, D = ZF + Z, MZ = (ZF - Z) / 2;
  const brick = pick(r, [0x9c4a34, 0x8a4030, 0xab5a3c, 0xb27a50]), cream = pick(r, [0xeadfbf, 0xe6e2d2, 0xdfcf9f]), trimC = pick(r, [0x7c2f2c, 0x2d5a45, 0x24476b, 0x5a4636]), tile = pick(r, [0xa8543a, 0x8d4836, 0x6a6f70]), slate = tile === 0x6a6f70, blue = 0x16477c, white = 0xf6f5ee;

  // plinth, floor, platform
  g.mat(MAT.BLUESTONE, 0x6a6d70).box(0, (FL + 0.15 - 1) / 2, MZ, s.w - 0.02, FL + 0.15 + 1, D);
  g.mat(MAT.INTERIOR, 0x9c8e78).box(0, FL + 0.17, MZ, s.w - 0.5, 0.08, D - 0.5);
  g.mat(MAT.CONCRETE, 0x9b9a94).box(0, (FL - 1) / 2, (Z + ZF) / 2 + 0.3, s.w, FL + 1, Z - ZF + 0.6);
  g.mat(MAT.CONCRETE, 0xd8d5ca).box(0, FL + 0.02, Z + 0.5, s.w, 0.08, 0.3);
  const yq = (c: number, y: number, z0: number, z1: number) => g.mat(MAT.SIGN, c).quad([-X, y, z1], [X, y, z1], [X, y, z0], [-X, y, z0]);
  yq(0xf0c419, FL + 0.012, Z - 0.35, Z + 0.1); yq(white, FL + 0.07, Z + 0.38, Z + 0.5);

  // brick shell, 0.25 m walls
  const y0 = FL + 0.1, wh = TOP - y0, ym = (TOP + y0) / 2;
  g.mat(MAT.BRICK, brick).box(0, ym, ZF - 0.125, s.w, wh, 0.25).box(0, ym, -Z + 0.125, s.w, wh, 0.25);
  for (const e of [-1, 1]) g.box(e * (X - 0.125), ym, MZ, 0.25, wh, D - 0.5);
  // rendered bands right around
  g.mat(MAT.RENDER, cream); for (const [y, h, o] of [[3.0, 0.22, 0.05], [3.78, 0.3, 0.09]]) { g.box(0, y, ZF + o / 2 - 0.02, s.w + o * 2, h, o + 0.04).box(0, y, -Z - o / 2 + 0.02, s.w + o * 2, h, o + 0.04); for (const e of [-1, 1]) g.box(e * (X + o / 2 - 0.02), y, MZ, o + 0.04, h, D); }

  // hipped roof with a real underside
  const ov = 0.5, ex = X + ov, ez = D / 2 + ov, ey = 3.92, ry = s.h, run = ex - ez * 0.95;
  type V = [number, number, number];
  const slope = (pts: V[], u: (p: V) => P2) => { const put = (q: V[]) => { for (let i = 1; i < q.length - 1; i++) g.tri(q[0], q[i], q[i + 1], undefined, undefined, undefined, u(q[0]), u(q[i]), u(q[i + 1])); }; put(pts); put([...pts].reverse().map((p): V => [p[0], p[1] - 0.12, p[2]])); };
  g.push(0, 0, MZ);
  for (const q of [0, Math.PI]) { g.push(0, 0, 0, 0, q).mat(slate ? MAT.CORRUGATED : MAT.TILE, tile); slope([[-ex, ey, ez], [ex, ey, ez], [run, ry, 0], [-run, ry, 0]], p => [p[0], p[2] * 1.2]); slope([[ex, ey, ez], [ex, ey, -ez], [run, ry, 0]], p => [p[2], p[0] * 1.2]); g.mat(MAT.PMETAL, trimC).box(0, ey - 0.04, ez + 0.02, ex * 2 + 0.14, 0.18, 0.12).box(ex + 0.02, ey - 0.04, 0, 0.12, 0.18, ez * 2); g.pop(); }
  g.mat(slate ? MAT.PMETAL : MAT.TILE, tile).box(0, ry + 0.01, 0, run * 2 + 0.2, 0.12, 0.26);
  const hl = Math.hypot(ex - run, ez), hr = Math.atan2(ry - ey, hl), ha = Math.atan2(ex - run, ez);
  for (const e of [-1, 1]) for (const f of [0, 1]) { g.push(e * (ex + run) / 2, (ey + ry) / 2 + 0.03, (f ? -1 : 1) * ez / 2, 0, f ? Math.PI - e * ha : e * ha).box(0, 0, 0, 0.2, 0.09, Math.hypot(hl, ry - ey), { rx: hr }).pop(); }
  g.pop();
  // brick gables over the entrance, front and back, with a clock towards the platform
  const gw = 2.7, gy = 3.93, gt = 5.75;
  for (const q of [0, Math.PI]) {
    g.push(0, 0, q ? -Z : ZF, 0, q);
    g.mat(MAT.BRICK, brick); poly(g, 0.14, [[-gw, gy - 0.2], [gw, gy - 0.2], [gw, gy + 0.1], [0, gt - 0.1], [-gw, gy + 0.1]]);
    g.mat(slate ? MAT.CORRUGATED : MAT.TILE, tile);
    for (const e of [-1, 1]) { const a: V = [e * (gw + 0.35), gy - 0.1, 0.45], b: V = [0, gt, 0.45], c: V = [0, gt, -2.45], d: V = [e * (gw + 0.35), gy - 0.1, -0.4]; slope(e > 0 ? [a, d, c, b] : [a, b, c, d], p => [p[2], p[0] * 1.2]); }
    g.mat(MAT.TIMBER, cream); for (const e of [-1, 1]) g.box(e * (gw + 0.35) / 2, (gy - 0.1 + gt) / 2 - 0.02, 0.46, Math.hypot(gw + 0.35, gt - gy + 0.1), 0.24, 0.08, { rz: -e * Math.atan2(gt - gy + 0.1, gw + 0.35) });
    g.mat(MAT.TIMBER, trimC).box(0, gt + 0.12, 0.46, 0.12, 0.75, 0.12);
    if (!q) { g.mat(MAT.PMETAL, trimC).cyl(0, 4.72, 0.2, 0.52, 0.52, 0.14, 'z', 16); g.mat(MAT.LIGHT, 0xfff6dc); disc(g, 0, 4.72, 0.29, 0.44, 0.44, 16); g.mat(MAT.FLAT, 0x1b1b1b); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; pane(g, Math.sin(a) * 0.37, 4.72 + Math.cos(a) * 0.37, 0.305, 0.045, 0.045); } poly(g, 0.31, [[-0.02, 4.74], [-0.02, 4.38], [0.02, 4.38], [0.02, 4.74]]); poly(g, 0.32, [[-0.03, 4.70], [0.22, 4.64], [0.23, 4.68], [-0.02, 4.75]]); }   // stopped at half past three, home time
    else { g.mat(MAT.RENDER, cream); disc(g, 0, 4.72, 0.17, 0.46, 0.46, 14); g.mat(MAT.SIGN, blue); disc(g, 0, 4.72, 0.19, 0.36, 0.36, 14); g.mat(MAT.SIGN, white); pane(g, 0, 4.79, 0.21, 0.5, 0.09); pane(g, 0, 4.65, 0.21, 0.5, 0.09); }
    g.pop();
  }
  // chimneys
  for (const x of [-7.4, 7.4]) { g.mat(MAT.BRICK, brick).box(x, 5.75, MZ - 0.7, 0.95, 1.7, 0.6).mat(MAT.RENDER, cream).box(x, 6.5, MZ - 0.7, 1.12, 0.16, 0.77).mat(MAT.TILE, 0xb0643f); for (const o of [-0.22, 0.22]) g.cyl(x + o, 6.75, MZ - 0.7, 0.12, 0.1, 0.36, 'y', 8); }

  // openings. The platform side: waiting room, ticket hall, office, toilets
  const door = (x: number, w: number, dbl: boolean) => { g.mat(MAT.RENDER, cream); trim(g, x, 1.78, w + 0.34, 2.36, 0.05); g.mat(MAT.TIMBER, trimC); trim(g, x, 1.63, w, 2.06, 0.08); g.mat(MAT.WINDOW, 0x5f7a86); if (dbl) { pane(g, x - w / 4, 1.95, 0.11, w / 2 - 0.26, 0.95); pane(g, x + w / 4, 1.95, 0.11, w / 2 - 0.26, 0.95); g.mat(MAT.FLAT, 0x1c1a18); pane(g, x, 1.63, 0.1, 0.035, 2.02); } else pane(g, x, 2.42, 0.11, w - 0.2, 0.32); };
  const win = (x: number, w: number, n: number) => { g.mat(MAT.RENDER, cream); trim(g, x, 1.33, w + 0.3, 0.14, 0.14); bank(g, x, 1.45, 2.86, w, n, 0xf0ece0, 2.35); };
  g.push(0, 0, ZF);
  door(0, 2.0, true); for (const x of [-9.6, 10.6]) door(x, 1.05, false);
  for (const [x, w, n] of [[-12.6, 1.8, 2], [-6.6, 2.4, 3], [-3.2, 1.6, 2], [6.4, 2.4, 3], [13.1, 1.4, 2]]) { win(x, w, n); windows.push([x, 1.45, ZF, 0]); }
  // ticket window and machine
  g.mat(MAT.TIMBER, trimC); trim(g, 3.2, 1.95, 1.7, 1.5, 0.08); g.mat(MAT.WINDOW, 0x5f7a86); pane(g, 3.2, 1.98, 0.11, 1.4, 1.0); g.mat(MAT.TIMBER, 0x9a7148).box(3.2, 1.38, 0.16, 1.8, 0.07, 0.34);
  g.mat(MAT.SIGN, blue); trim(g, 3.2, 2.76, 1.7, 0.3, 0.1); g.mat(MAT.SIGN, white); text(g, 'TICKETS', 3.2, 2.76, 0.12, 0.17);
  g.mat(MAT.PMETAL, blue).box(8.7, 1.4, 0.3, 0.85, 1.8, 0.55).mat(MAT.LIGHT, 0xbfe4ff); pane(g, 8.7, 1.75, 0.59, 0.5, 0.4); g.mat(MAT.SIGN, 0xf0c419); pane(g, 8.7, 1.25, 0.59, 0.5, 0.16);
  // posters
  for (const x of [-4.9, 4.75, -8.35, 11.8]) { const a = pick(r, KIDS), b = pick(r, [0xf6e7b0, 0xd7e8ee, 0xf3d3c4]); g.mat(MAT.SIGN, 0x2a2c2e); trim(g, x, 1.95, 0.74, 1.08, 0.04); g.mat(MAT.SIGN, b); pane(g, x, 1.95, 0.06, 0.64, 0.98); g.mat(MAT.SIGN, a); pane(g, x, 2.12, 0.08, 0.5, 0.42); pane(g, x, 1.68, 0.08, 0.5, 0.07); pane(g, x - 0.08, 1.56, 0.08, 0.34, 0.06); }
  g.pop();

  // the street side
  g.push(0, 0, -Z, 0, Math.PI);
  door(0, 2.4, true); for (const e of [-1, 1]) { for (const [x, w, n] of [[3.6, 1.6, 2], [6.9, 2.2, 3], [12.4, 1.8, 2]]) { win(e * x, w, n); windows.push([-e * x, 1.45, -Z, Math.PI]); } g.mat(MAT.PMETAL, trimC); trim(g, e * 9.7, 2.2, 0.1, 3.2, 0.1); trim(g, e * 14.75, 2.2, 0.1, 3.2, 0.1); }
  g.mat(MAT.SIGN, blue); trim(g, 0, 3.42, 4.4, 0.6, 0.17); g.mat(MAT.SIGN, white); text(g, 'STATION', 0, 3.42, 0.2, 0.38);
  g.mat(MAT.CONCRETE, 0xb0ada3).box(0, 0.05, 0.55, 3.6, 0.66, 1.1).box(2.9, 0, 0.55, 2.2, 0.5, 1.0, { taper: [1, 1], rz: -0.17 });
  g.mat(MAT.CORRUGATED, 0xb9b7a6); sheet(g, 0, 5.6, [0, 3.08], [1.15, 2.84], 0.07); g.mat(MAT.PMETAL, trimC).box(0, 2.8, 1.14, 5.6, 0.16, 0.06); for (const e of [-1, 1]) g.box(e * 2.5, 2.58, 0.45, 0.07, 0.07, 1.0, { rx: -0.42 });
  g.mat(MAT.METAL, 0xb9bdbc); for (let i = 0; i < 3; i++) g.box(-6 - i * 0.8, 0.45, 0.65, 0.05, 0.9, 0.05).box(-6 - i * 0.8, 0.45, 1.1, 0.05, 0.9, 0.05).box(-6 - i * 0.8, 0.9, 0.875, 0.05, 0.05, 0.5);
  g.pop();
  // ends
  for (const e of [-1, 1]) { g.push(e * X, 0, MZ, 0, e * HP); win(0, 1.8, 2); g.mat(MAT.SIGN, blue); trim(g, 0, 3.4, 3.4, 0.46, 0.08); g.mat(MAT.SIGN, white); text(g, e > 0 ? 'PLATFORM 1' : 'WAITING ROOM', 0, 3.4, 0.1, 0.24); g.pop(); windows.push([e * X, 1.45, MZ, e * HP]); }

  // platform canopy: steel posts, brackets, fringed valance
  const cw = s.w + 1.6, C0: P2 = [ZF + 0.02, 3.62], C1: P2 = [Z + 1.0, 3.2], cs = (C1[1] - C0[1]) / (C1[0] - C0[0]), cy = (z: number) => C0[1] + (z - C0[0]) * cs;
  g.mat(MAT.CORRUGATED, 0xb4b6ae); sheet(g, 0, cw, C0, C1, 0.06);
  g.mat(MAT.TIMBER, cream).box(0, 3.1, Z + 1.0, cw, 0.2, 0.07);
  const teeth = 58, tw = cw / teeth; for (let i = 0; i < teeth; i++) { const x = -cw / 2 + (i + 0.5) * tw, h = tw / 2 - 0.03, zt = Z + 1.0; g.color(i % 2 ? cream : trimC); const p: P2[] = [[x - h, 3.02], [x - h, 2.82], [x, 2.72], [x + h, 2.82], [x + h, 3.02]]; poly(g, zt + 0.02, p); g.tri([x + h, 3.02, zt - 0.02], [x, 2.72, zt - 0.02], [x - h, 3.02, zt - 0.02]); }
  const pz = Z - 0.55, posts = 7;
  g.mat(MAT.PMETAL, trimC).box(0, cy(pz) - 0.16, pz, cw - 0.3, 0.18, 0.12);
  for (let i = 0; i < posts; i++) {
    const x = -X + 1.2 + ((s.w - 2.4) * i) / (posts - 1);
    g.mat(MAT.PMETAL, trimC).box(x, (FL + 3.2) / 2, pz, 0.14, 3.2 - FL, 0.14).box(x, FL + 0.35, pz, 0.24, 0.7, 0.24).box(x, cy((ZF + Z + 0.9) / 2) - 0.14, (ZF + Z + 0.9) / 2, 0.08, 0.13, Z + 0.85 - ZF, { rx: -Math.atan(cs) });
    for (const e of [-1, 1]) g.box(x + e * 0.35, 2.93, pz, 0.06, 0.92, 0.06, { rz: -e * 0.85 });
    if (i % 2) g.mat(MAT.LIGHT, 0xfff0c8).box(x, 3.17, ZF + 1.35, 1.3, 0.07, 0.16);
  }
  // hanging signs, seen along the platform, and the running-in boards at each end
  for (const x of [-5.4, 5.4]) for (const e of [-1, 1]) { g.push(x, 0, ZF + 1.3, 0, e * HP); g.mat(MAT.SIGN, blue); pane(g, 0, 2.85, 0.05, 1.7, 0.36); g.mat(MAT.SIGN, white); text(g, x < 0 ? 'WAY OUT' : 'PLATFORM 1', 0, 2.85, 0.07, 0.17); g.pop(); }
  g.mat(MAT.PMETAL, 0x15181b).box(0, 2.78, Z - 0.2, 1.8, 0.5, 0.16).mat(MAT.LIGHT, 0xffb02e); for (const [y, w, x] of [[2.9, 1.0, -0.25], [2.78, 1.3, -0.1], [2.66, 0.7, -0.4]]) pane(g, x, y, Z - 0.11, w, 0.05);
  // benches, bins, a left suitcase
  for (const x of [-11, -6.6, 6.5, 12.9]) { g.mat(MAT.TIMBER, 0xa87443); for (let i = 0; i < 3; i++) g.box(x, FL + 0.45, ZF + 0.5 + i * 0.16, 1.9, 0.05, 0.13); g.box(x, FL + 0.72, ZF + 0.4, 1.9, 0.13, 0.05).box(x, FL + 0.9, ZF + 0.37, 1.9, 0.13, 0.05).mat(MAT.PMETAL, 0x2a2d30); for (const e of [-0.8, 0.8]) g.box(x + e, FL + 0.22, ZF + 0.62, 0.07, 0.44, 0.45).box(x + e, FL + 0.7, ZF + 0.36, 0.06, 0.55, 0.05); }
  for (const x of [-4.2, 9.9]) g.mat(MAT.PMETAL, 0x3c6b4a).cyl(x, FL + 0.48, Z - 0.95, 0.27, 0.3, 0.95, 'y', 8).mat(MAT.PMETAL, 0xd8b52a).cyl(x, FL + 0.98, Z - 0.95, 0.31, 0.2, 0.1, 'y', 8);
  const lx = pick(r, [-10.2, -5.8, 7.3]); g.mat(MAT.SIGN, 0x7a3b2c).box(lx, FL + 0.27, ZF + 1.0, 0.62, 0.46, 0.2, { bevel: 0.04 }).mat(MAT.SIGN, 0x2b211c).box(lx, FL + 0.54, ZF + 1.0, 0.2, 0.06, 0.05);
  for (const e of [-1, 1]) { const x = e * (X - 2.9); g.mat(MAT.PMETAL, 0xd9d9d4); for (const q of [-1, 1]) g.box(x + q * 1.15, FL + 0.75, Z - 0.2, 0.07, 1.5, 0.07); g.mat(MAT.SIGN, blue).box(x, FL + 1.35, Z - 0.2, 2.3, 0.44, 0.06); g.mat(MAT.SIGN, white); text(g, 'STATION', x, FL + 1.35, Z - 0.155, 0.24); }

  // rooms inside
  const iy = (FL + 0.2 + 3.85) / 2, ih = 3.85 - FL - 0.2;
  g.mat(MAT.INTERIOR, 0xe2d9c0); for (const x of [-8.9, -2.1, 2.1, 9.4]) g.box(x, iy, MZ, 0.16, ih, D - 0.5);
  g.mat(MAT.INTERIOR, 0x8d6a45).box(3.6, FL + 0.7, MZ + 1, 2.4, 1.0, 0.5).box(-5.5, FL + 0.45, -Z + 0.6, 4.6, 0.5, 0.45).box(6.5, FL + 0.6, MZ, 1.8, 0.75, 0.9).box(-12.2, FL + 0.45, -Z + 0.6, 3, 0.5, 0.45);
  g.mat(MAT.TIMBER, 0xa07c50); for (let i = -4; i <= 4; i++) g.box(i * 3.2, 3.78, MZ, 0.09, 0.15, D - 0.5);
  return { geo: g, windows };
}

export const buildings: Record<'school' | 'station', (s: { w: number; d: number; h: number }, r: R) => BuildingModel> = { school, station };
