// Suburban strip shop and the corner Railway Hotel.
import { Geo, MAT, type BuildingModel, type Rand } from '../render/kit';
import { text } from './d-bigeast';

type V = [number, number, number];
type P2 = [number, number];
type Win = [number, number, number, number];
interface Size { w: number; d: number; h: number }

const pick = <T>(r: Rand, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];

/** Flat polygon (convex) wound so that it faces dir. uv optional, one per point. */
function face(g: Geo, pts: V[], dir: V, uv?: P2[]) {
  const [a, b, c] = pts;
  const n: V = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
  const back = n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] < 0;
  const p = back ? [...pts].reverse() : pts, u = uv && back ? [...uv].reverse() : uv;
  for (let i = 1; i < p.length - 1; i++) g.tri(p[0], p[i], p[i + 1], undefined, undefined, undefined, u?.[0], u?.[i], u?.[i + 1]);
}
/** Roof sheet: corrugations always run down the slope away from the eave a-b. Has an underside. */
function sheet(g: Geo, pts: V[], thick = 0.08) {
  const [a, b] = pts, L = Math.hypot(b[0] - a[0], b[2] - a[2]), ex = (b[0] - a[0]) / L, ez = (b[2] - a[2]) / L;
  const uv = pts.map((p): P2 => { const x = p[0] - a[0], z = p[2] - a[2], out = x * -ez + z * ex; return [x * ex + z * ez, Math.hypot(out, p[1] - a[1])]; });
  face(g, pts, [0, 1, 0], uv);
  face(g, pts.map((p): V => [p[0], p[1] - thick, p[2]]), [0, -1, 0], uv);
}
/** Rectangle on a wall, facing local +Z. */
const rect = (g: Geo, x0: number, y0: number, x1: number, y1: number, z: number) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
/** Batten on a wall: a box with no back. */
function bar(g: Geo, x0: number, y0: number, x1: number, y1: number, z: number, z0 = 0) {
  rect(g, x0, y0, x1, y1, z);
  g.quad([x0, y0, z0], [x0, y0, z], [x0, y1, z], [x0, y1, z0]).quad([x1, y0, z], [x1, y0, z0], [x1, y1, z0], [x1, y1, z]);
  g.quad([x0, y1, z], [x1, y1, z], [x1, y1, z0], [x0, y1, z0]).quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z], [x0, y0, z]);
}
const poly = (g: Geo, pts: P2[], z: number) => face(g, pts.map((p): V => [p[0], p[1], z]), [0, 0, 1]);
function disc(g: Geo, x: number, y: number, rx: number, z: number, seg = 14, ry = rx, a0 = 0, a1 = Math.PI * 2) {
  for (let i = 0; i < seg; i++) { const a = a0 + ((a1 - a0) * i) / seg, b = a0 + ((a1 - a0) * (i + 1)) / seg; g.tri([x, y, z], [x + Math.cos(a) * rx, y + Math.sin(a) * ry, z], [x + Math.cos(b) * rx, y + Math.sin(b) * ry, z]); }
}
/** Two-sided flat polygon, for lacework. */
function lace(g: Geo, pts: P2[]) { const v = pts.map((p): V => [p[0], p[1], 0]); face(g, v, [0, 0, 1]); face(g, v, [0, 0, -1]); }
function rod(g: Geo, a: V, b: V, r: number, seg = 5) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], h = Math.hypot(x, z);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.atan2(y, h), Math.atan2(x, z)).cyl(0, 0, 0, r, r, Math.hypot(h, y), 'z', seg, false).pop();
}
/** Outline in x,y extruded through thickness t, centred on z. */
function facade(g: Geo, pts: P2[], z: number, t: number) { g.push(0, 0, z, 0, Math.PI / 2).profile(pts, 0, t).pop(); }

/** Wall window: pane 3 cm proud, architrave, sill and glazing bars. */
function pane(g: Geo, x: number, y: number, w: number, h: number, trim: number, o: { mat?: number; cols?: number; rows?: number; sill?: number; head?: number; glass?: number } = {}) {
  const a = x - w / 2, b = x + w / 2, f = 0.09, m = o.mat ?? MAT.TIMBER;
  g.mat(MAT.WINDOW, o.glass ?? 0x3d5058); rect(g, a, y, b, y + h, 0.03);
  g.mat(m, trim);
  for (const u of [a - f, b]) { rect(g, u, y, u + f, y + h, 0.08); g.quad([u, y, 0], [u, y, 0.08], [u, y + h, 0.08], [u, y + h, 0]).quad([u + f, y, 0.08], [u + f, y, 0], [u + f, y + h, 0], [u + f, y + h, 0.08]); }
  bar(g, a - f, y + h, b + f, y + h + (o.head ?? f), 0.1);
  if (o.sill !== 0) bar(g, a - f - 0.05, y - 0.12, b + f + 0.05, y, o.sill ?? 0.16);
  const nc = o.cols ?? 1, nr = o.rows ?? 2;
  for (let i = 1; i < nc; i++) { const u = a + (w * i) / nc; rect(g, u - 0.025, y, u + 0.025, y + h, 0.06); }
  for (let i = 1; i < nr; i++) { const v = y + (h * i) / nr; rect(g, a, v - 0.03, b, v + 0.03, 0.062); }
}

// ---------------------------------------------------------------- shop
type Logo = 'cone' | 'fish' | 'cross' | 'cup' | 'pole' | 'bolt' | 'bottle' | 'loaf';
interface Trade { logo: Logo; bg: number; fg: number; ac: number; }
const TRADES: readonly Trade[] = [
  { logo: 'cone', bg: 0x2f6db0, fg: 0xf4f0e4, ac: 0xe2574c },
  { logo: 'fish', bg: 0xe9b32c, fg: 0x1f4f7c, ac: 0xf6f1e2 },
  { logo: 'cross', bg: 0xeef0ea, fg: 0x1f8a55, ac: 0x7fc29b },
  { logo: 'cup', bg: 0x3c2c25, fg: 0xeadbb8, ac: 0xc9793a },
  { logo: 'pole', bg: 0x23262c, fg: 0xf2eee6, ac: 0xc43a35 },
  { logo: 'bolt', bg: 0xd8422f, fg: 0xf7d648, ac: 0x2a2a30 },
  { logo: 'bottle', bg: 0x1f5b43, fg: 0xf0c84a, ac: 0xf2ede0 },
  { logo: 'loaf', bg: 0xc4603f, fg: 0xf3dfae, ac: 0x6a2f22 },
];
/** What each trade paints along the edge of its awning. The striped awnings carry theirs on the window instead. */
const WORDS: Record<Logo, string> = { cone: 'MILK BAR', fish: 'FRESH FISH', cross: 'CHEMIST', cup: 'COFFEE', pole: 'BARBER', bolt: 'ELECTRICAL', bottle: 'BOTTLE SHOP', loaf: 'BAKERY' };
/** Signs painted on the side walls long before these tenants, laid on as tinted brickwork so the courses run through the paint. */
const GHOSTS = [['TARRIN', 'FLOUR'], ['VELLA', 'BOOTS'], ['GOANNA', 'TEA'], ['PERCH', 'TOBACCO'], ['HALLORAN', 'SADDLERY']] as const;
const blend = (a: number, b: number, t: number) => [16, 8, 0].reduce((o, s) => o | (Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s), 0);
/** Logo about 1 unit high, centred on the origin, in the plane z. */
function logo(g: Geo, t: Trade, z: number, s: number, fg = t.fg, ac = t.ac) {
  g.push(0, 0, z, 0, 0, 0, s).mat(MAT.SIGN, fg);
  const e = 0.025;
  switch (t.logo) {
    case 'cone': g.color(0xd99a4a); poly(g, [[0, -0.5], [0.2, 0.05], [-0.2, 0.05]], e); g.color(fg); disc(g, 0, 0.17, 0.25, e * 2); g.color(ac); disc(g, 0.05, 0.4, 0.09, e * 3, 8); break;
    case 'fish': disc(g, -0.08, 0, 0.4, e, 16, 0.21); poly(g, [[0.22, 0], [0.52, 0.24], [0.52, -0.24]], e); g.color(ac); disc(g, -0.28, 0.05, 0.045, e * 2, 8); poly(g, [[-0.04, 0.12], [0.02, 0.12], [0.02, -0.12], [-0.04, -0.12]], e * 2); break;
    case 'cross': poly(g, [[-0.15, -0.45], [0.15, -0.45], [0.15, 0.45], [-0.15, 0.45]], e); poly(g, [[-0.45, -0.15], [0.45, -0.15], [0.45, 0.15], [-0.45, 0.15]], e); break;
    case 'cup': poly(g, [[-0.22, -0.36], [0.18, -0.36], [0.28, 0.1], [-0.32, 0.1]], e); disc(g, 0.31, -0.08, 0.15, e * 0.5, 10); poly(g, [[-0.4, -0.46], [0.36, -0.46], [0.36, -0.4], [-0.4, -0.4]], e); g.color(ac); for (const x of [-0.18, 0, 0.18]) poly(g, [[x - 0.06, 0.18], [x, 0.18], [x + 0.06, 0.45], [x, 0.45]], e); break;
    case 'pole': poly(g, [[-0.16, -0.45], [0.16, -0.45], [0.16, 0.45], [-0.16, 0.45]], e); g.color(ac); for (const y of [-0.42, -0.12, 0.18]) poly(g, [[-0.16, y], [0.16, y + 0.12], [0.16, y + 0.25], [-0.16, y + 0.13]], e * 2); break;
    case 'bolt': poly(g, [[0.12, 0.5], [-0.28, -0.06], [0.04, -0.06]], e); poly(g, [[-0.12, -0.5], [0.28, 0.06], [-0.04, 0.06]], e); break;
    case 'bottle': poly(g, [[-0.15, -0.5], [0.15, -0.5], [0.15, 0.12], [0.06, 0.26], [-0.06, 0.26], [-0.15, 0.12]], e); poly(g, [[-0.06, 0.26], [0.06, 0.26], [0.06, 0.5], [-0.06, 0.5]], e); g.color(ac); poly(g, [[-0.15, -0.3], [0.15, -0.3], [0.15, -0.02], [-0.15, -0.02]], e * 2); break;
    case 'loaf': poly(g, [[-0.42, -0.28], [0.42, -0.28], [0.42, 0.06], [-0.42, 0.06]], e); disc(g, 0, 0.06, 0.48, e, 12, 0.28, 0, Math.PI); g.color(ac); for (const x of [-0.24, 0, 0.24]) poly(g, [[x - 0.06, 0.0], [x, 0.0], [x + 0.07, 0.24], [x + 0.01, 0.24]], e * 2); break;
  }
  g.pop();
}
/** Painted sign: colour field, border, logo and one of four simple compositions. Local plane z = 0. */
function signPanel(g: Geo, t: Trade, x0: number, x1: number, y0: number, y1: number, style: number, left: boolean) {
  const H = y1 - y0, lx = left ? x0 + H * 0.72 : x1 - H * 0.72, s = left ? 1 : -1, end = left ? x1 : x0, z = 0.1;
  g.mat(MAT.SIGN, t.bg); bar(g, x0, y0, x1, y1, z);
  g.color(t.ac); bar(g, x0 - 0.06, y1, x1 + 0.06, y1 + 0.08, z + 0.05); bar(g, x0 - 0.06, y0 - 0.08, x1 + 0.06, y0, z + 0.05);
  const from = lx + s * H * 0.62, block = (a: number, b: number, c: number, d: number, col: number, zz = z + 0.03) => { g.mat(MAT.SIGN, col); rect(g, Math.min(a, b), c, Math.max(a, b), d, zz); };
  if (style === 0) { block(from, end - s * 0.3, y0 + H * 0.5, y0 + H * 0.78, t.fg); block(from, from + (end - from) * 0.6, y0 + H * 0.2, y0 + H * 0.34, t.ac); }
  else if (style === 1) { g.mat(MAT.SIGN, t.ac); for (let i = 0; i < 4; i++) { const a = from + s * i * H * 0.5; if (Math.abs(end - a) < H) break; poly(g, [[a, y0], [a + s * H * 0.24, y0], [a + s * H * 0.74, y1], [a + s * H * 0.5, y1]], z + 0.03); } }
  else if (style === 2) { block(from, end, y0, y0 + H * 0.3, t.ac); block(from, end, y0 + H * 0.42, y0 + H * 0.52, t.fg); }
  else { const n = Math.max(3, Math.floor(Math.abs(end - from) / (H * 0.52))), c = Math.abs(end - from) / n; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) block(from + s * i * c, from + s * (i + 1) * c, y0 + (j * H) / 2, y0 + ((j + 1) * H) / 2, j ? t.ac : t.fg); }
  // the badge: a plain disc keeps the logo legible from the air
  g.mat(MAT.SIGN, t.logo === 'cross' ? 0xffffff : t.ac); disc(g, lx, (y0 + y1) / 2, H * 0.47, z + 0.03, 18);
  g.color(t.bg); disc(g, lx, (y0 + y1) / 2, H * 0.42, z + 0.05, 18);
  g.push(lx, (y0 + y1) / 2, z + 0.05); logo(g, t, 0, H * 0.68); g.pop();
}

function shop({ w, d, h }: Size, r: Rand): BuildingModel {
  const g = new Geo(), windows: Win[] = [], W = w / 2, D = d / 2, T = 0.25;
  const brick = pick(r, [0x9a5a42, 0x8a4a3a, 0xb08a62, 0xa8745a, 0xc9b894] as const), paint = pick(r, [0xd9cfb8, 0xc7d0c8, 0xe0d2b0, 0xb9c4cc, 0xcf9f86, 0xd8d6cc] as const);
  const roofC = pick(r, [0xa9adaa, 0x9a9f9d, 0x8f8478, 0xb4b6b0] as const), alu = pick(r, [0x3a3d40, 0xb9bcbc, 0x5a3c2c, 0xe4e0d4] as const);
  const twin = r() < 0.45, first = Math.floor(r() * TRADES.length);
  const units = twin ? [{ x0: -W, x1: 0, t: TRADES[first] }, { x0: 0, x1: W, t: TRADES[(first + 1 + Math.floor(r() * (TRADES.length - 1))) % TRADES.length] }] : [{ x0: -W, x1: W, t: TRADES[first] }];
  const roofF = 4.55, roofR = 3.85, FL = 0.12;

  // slab, floor
  g.mat(MAT.CONCRETE, 0x8d8a82).box(0, -0.44, 0, w, 1.12, d);
  g.mat(MAT.INTERIOR, 0x8f7f68).box(0, FL + 0.02, -0.55, w - 0.5, 0.04, d - 1.7);

  // side walls: brick, stepping down to the back lane, with metal cappings
  const step: P2[] = [[D - T, 5.15], [1.4, 5.15], [1.4, 4.75], [-3.2, 4.75], [-3.2, 4.3], [-D, 4.3]];
  for (const s of [-1, 1]) {
    g.mat(MAT.BRICK, brick).profile([[-D, FL], [D - T, FL], ...step], s * (W - T / 2), T);
    g.mat(MAT.INTERIOR, 0xc9c0ae); face(g, [[s * (W - T - 0.02), FL, -D + T], [s * (W - T - 0.02), FL, D - 1], [s * (W - T - 0.02), 4.4, D - 1], [s * (W - T - 0.02), 3.8, -D + T]], [-s, 0, 0]);
    g.mat(MAT.PMETAL, 0x8e9290);
    for (let i = 0; i < 6; i += 2) { const a = step[i][0], b = step[i + 1][0]; g.box(s * (W - T / 2), step[i][1] + 0.03, (a + b) / 2, T + 0.08, 0.07, a - b); }
    // high side lights over the shelving
    g.push(s * W, 0, 0, 0, (s * Math.PI) / 2);
    for (const z of [1.6, -4.4]) { const x = -s * z; pane(g, x, 1.45, 1.1, 0.85, alu, { mat: MAT.PMETAL, cols: 2, rows: 1, sill: 0.12 }); windows.push([s * W, 1.45, z, (s * Math.PI) / 2]); }
    g.pop();
  }
  // rear wall
  g.mat(MAT.BRICK, brick).box(0, (FL + 3.9) / 2, -D + T / 2, w - 2 * T, 3.9 - FL, T);

  // front: parapet above the shopfront
  const TOP = h - 0.35, shape = Math.floor(r() * 4);
  const top: P2[] = shape === 0 ? [[W, TOP], [-W, TOP]]
    : shape === 1 ? [[W, TOP - 0.25], [W * 0.5, TOP - 0.25], [W * 0.5, h + 0.1], [-W * 0.5, h + 0.1], [-W * 0.5, TOP - 0.25], [-W, TOP - 0.25]]
      : shape === 2 ? [[W, TOP - 0.3], [W * 0.62, TOP - 0.3], [0, h + 0.35], [-W * 0.62, TOP - 0.3], [-W, TOP - 0.3]]
        : [[W, h], [W - 0.7, h], [W - 0.7, TOP - 0.2], [-W + 0.7, TOP - 0.2], [-W + 0.7, h], [-W, h]];
  g.mat(MAT.RENDER, paint); facade(g, [[-W, 2.92], [W, 2.92], ...top], D - T / 2, T);
  g.mat(MAT.RENDER, pick(r, [0xefe8d8, 0x7a4b3c, 0x59646a, 0xe4ddcc] as const));
  for (let i = 0; i < top.length - 1; i++) { const a = top[i], b = top[i + 1], L = Math.hypot(a[0] - b[0], a[1] - b[1]); if (Math.abs(a[0] - b[0]) < 0.01) continue; g.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.05, D - T / 2, L + 0.06, 0.12, T + 0.2, { rz: Math.atan2(a[1] - b[1], a[0] - b[0]) }); }

  // roof: one low skillion of iron falling to a box gutter at the lane
  const run = d - T + 0.12, ang = Math.atan2(roofF - roofR, run), zc = -T / 2 - 0.06;
  const roofY = (z: number) => (roofF + roofR) / 2 + (z - zc) * Math.tan(ang) + 0.04;
  g.mat(MAT.CORRUGATED, roofC).box(0, (roofF + roofR) / 2, zc, w - 2 * T, 0.08, run / Math.cos(ang), { rx: -ang });
  const side = r() < 0.5 ? 1 : -1, back = -r() * 1.6;
  const onRoof = (x: number, z: number, fn: () => void) => { g.push(x * side, roofY(z), z); fn(); g.pop(); };
  g.mat(MAT.FLAT, 0xc8d2cc); for (const x of [-W * 0.42, W * 0.34]) g.box(x, roofY(-1) + 0.02, -1, 0.8, 0.05, 4.4, { rx: -ang });   // translucent sheets
  g.mat(MAT.PMETAL, 0x8e9290).box(0, roofY(D - T - 0.15) + 0.04, D - T - 0.15, w - 2 * T, 0.05, 0.36);                                  // flashing
  const vents = 1 + Math.floor(r() * 2);
  for (let i = 0; i < vents; i++) onRoof(-W * 0.62 + i * 2.1, 3.4 - r() * 1.2, () => { g.mat(MAT.METAL, 0xa8adad).cyl(0, 0.16, 0, 0.17, 0.17, 0.4, 'y', 8, false).sphere(0, 0.48, 0, 0.29, 0.22, 0.29, 10, 5); });
  onRoof(W * 0.45, r() < 0.5 ? 3 + back * 0.4 : -4.1 + back * 0.3, () => {
    g.mat(MAT.PMETAL, 0xcfcdc2).box(0, 0.5, 0, 1.5, 0.85, 1.1, { bevel: 0.05 }).mat(MAT.METAL, 0x55595a).box(-0.6, 0.02, 0, 0.1, 0.3, 1.2).box(0.6, 0.02, 0, 0.1, 0.3, 1.2);
    g.mat(MAT.FLAT, 0x2d3032).cyl(0, 0.94, 0, 0.42, 0.42, 0.05, 'y', 12).mat(MAT.METAL, 0x8c9090).box(0, 0.98, 0, 0.9, 0.03, 0.05).box(0, 0.98, 0, 0.05, 0.03, 0.9);
    g.mat(MAT.METAL, 0x9aa0a0).box(-0.35, 0.2, -1.1, 0.4, 0.32, 1.3);
  });
  onRoof(-W * 0.12, -3.6 + back, () => { g.mat(MAT.METAL, 0x9ba0a0).cyl(0, 0.6, 0, 0.2, 0.2, 1.3, 'y', 8, false).cyl(0, 1.34, 0, 0.36, 0.08, 0.2, 'y', 8); });
  if (r() < 0.6) onRoof(W * 0.75, 1.2 + back, () => { g.mat(MAT.METAL, 0x8a8f8f); rod(g, [0, 0, 0], [0, 2, 0], 0.025); rod(g, [-0.75, 1.9, 0], [0.75, 1.9, 0], 0.018, 3); for (const x of [-0.6, -0.2, 0.2, 0.6]) rod(g, [x, 1.9, -0.35], [x, 1.9, 0.35], 0.012, 3); });

  // awning: cantilevered, hung on tie rods, deep fascia
  const OUT = 1.18, AW = w + 0.24, AY = 3.02;
  g.mat(MAT.CORRUGATED, roofC).box(0, AY + 0.16, D + OUT / 2 - 0.05, AW, 0.06, OUT - 0.1, { rx: 0.05 });
  g.mat(MAT.PMETAL, 0xe9e6dc).box(0, AY + 0.03, D + OUT / 2 - 0.03, AW, 0.05, OUT - 0.08);
  for (const { x0, x1, t } of units) {
    const a = x0 === -W ? -AW / 2 : x0, b = x1 === W ? AW / 2 : x1, cx = (x0 + x1) / 2, uw = x1 - x0;
    g.mat(MAT.SIGN, t.bg).box((a + b) / 2, AY + 0.17, D + OUT - 0.04, b - a, 0.46, 0.08);
    // painted valance: stripes for the milk bar and the barber, a colour band for everyone else
    g.push(0, 0, D + OUT);
    if (t.logo === 'cone' || t.logo === 'pole') { const n = Math.round((b - a) / 0.42), c = (b - a) / n; g.color(t.fg); for (let i = 0; i < n; i += 2) rect(g, a + i * c, AY - 0.06, a + (i + 1) * c, AY + 0.4, 0.025); }
    else { g.color(t.ac); rect(g, a, AY - 0.06, b, AY + 0.06, 0.025); text(g, WORDS[t.logo], cx, AY + 0.345, 0.025, uw < 6 ? 0.05 : 0.054, t.fg, MAT.SIGN); }
    g.pop();
    // tie rods clear of the painted panel
    g.mat(MAT.METAL, 0x4c5052); for (const x of [x0 + 0.24, x1 - 0.24]) { rod(g, [x, 5.0, D], [x, AY + 0.3, D + OUT - 0.12], 0.028); g.box(x, 5.0, D + 0.03, 0.18, 0.18, 0.06); }
    // sign
    g.push(0, 0, D); signPanel(g, t, x0 + 0.5, x1 - 0.5, 3.62, 4.92, Math.floor(r() * 4), r() < 0.5); g.pop();

    // shopfront
    const left = r() < 0.5, ew = 1.35, ex = twin ? (left ? x0 + 0.45 + ew / 2 : x1 - 0.45 - ew / 2) : cx + (left ? -0.9 : 0.9), GZ = D - 0.1, RC = 1.05;
    const tile = pick(r, [0x2e5f5a, 0x7c2f2b, 0x33475e, 0xd9d2bf, 0x4a4a48] as const);
    g.mat(MAT.RENDER, paint); for (const x of [x0 + 0.18, x1 - 0.18]) g.box(x, (FL + 2.92) / 2, D - T / 2, 0.36, 2.92 - FL, T);
    const bays = [[x0 + 0.36, ex - ew / 2], [ex + ew / 2, x1 - 0.36]].filter(q => q[1] - q[0] > 0.3);
    for (const [p, q] of bays) {
      const m = (p + q) / 2, bw = q - p;
      g.mat(MAT.INTERIOR, 0x6e665a).box(m, (FL + 2.92) / 2, GZ - 0.125, bw, 2.92 - FL, 0.25);
      g.push(0, 0, GZ);
      g.mat(MAT.PMETAL, tile); bar(g, p, FL, q, 0.62, 0.09);
      const n = Math.max(1, Math.round(bw / 1.7)), c = bw / n;
      g.mat(MAT.WINDOW, 0x4c646c); rect(g, p, 0.62, q, 2.36, 0.03); g.color(0x6d8286); rect(g, p, 2.44, q, 2.92, 0.03);
      g.mat(MAT.PMETAL, alu); bar(g, p, 2.36, q, 2.44, 0.08); bar(g, p, 0.62, q, 0.68, 0.11);
      for (let i = 0; i <= n; i++) { const u = Math.min(q - 0.03, Math.max(p + 0.03, p + i * c)); bar(g, u - 0.03, 0.68, u + 0.03, 2.36, 0.08); }
      for (let i = 0; i < n; i++) {     // paper specials stuck inside the glass
        const u = p + (i + 0.5) * c; if (c < 0.9) continue; const k = r();
        g.mat(MAT.SIGN, k < 0.5 ? t.ac : 0xf0ead6);
        if (k < 0.75) { rect(g, u - 0.5, 0.86, u - 0.08, 1.42, 0.05); g.color(k < 0.5 ? 0xf5d44a : t.bg); rect(g, u + 0.06, 1.0, u + 0.5, 1.3, 0.05); }
        else { g.color(t.fg); rect(g, u - c * 0.36, 2.02, u + c * 0.36, 2.2, 0.05); }
      }
      g.pop();
      if (bw > 1) for (const u of n > 1 ? [p + c / 2, q - c / 2] : [m]) windows.push([u, 0.68, D, 0]);
    }
    // recessed entry
    g.mat(MAT.RENDER, paint); for (const s of [-1, 1]) g.box(ex + s * (ew / 2 + 0.06), (FL + 2.92) / 2, D - 0.35 - (RC - 0.35) / 2, 0.12, 2.92 - FL, RC - 0.35);
    g.box(ex, (FL + 2.92) / 2, D - RC - 0.1, ew + 0.24, 2.92 - FL, 0.2);
    g.mat(MAT.FLAT, 0x3a3833).box(ex, FL + 0.02, D - 0.55, ew * 0.7, 0.03, 0.6);
    g.push(ex, 0, D - RC); pane(g, 0, FL + 0.12, 0.95, 2.05, alu, { mat: MAT.PMETAL, rows: 2, sill: 0.05 });
    if (t.logo === 'cone') { const cs = [0xe2574c, 0xf5d44a, 0x3f8f5a, 0x2f6db0]; for (let i = 0; i < 9; i++) { g.mat(MAT.FLAT, cs[i % 4]); rect(g, -0.46 + i * 0.104, 0.3, -0.38 + i * 0.104, 2.26, 0.11); } }  // fly strips
    else { g.mat(MAT.METAL, 0xc8c8c0); bar(g, 0.33, 0.95, 0.37, 1.45, 0.13); }
    g.pop();
    // under-awning light and hanging sign
    g.mat(MAT.LIGHT, 0xfff0cf).box(cx + (left ? 1 : -1), AY - 0.02, D + 0.5, 1.2, 0.05, 0.12);
    const hx = left ? x1 - 0.8 : x0 + 0.8;
    g.mat(MAT.SIGN, t.bg).box(hx, AY - 0.26, D + 0.56, 0.12, 0.4, 0.95); g.color(t.fg).box(hx, AY - 0.26, D + 0.56, 0.17, 0.12, 0.7);
    // furniture: the fibreglass cone, or a sandwich board
    if (t.logo === 'cone') {
      const kx = left ? x0 + 0.62 : x1 - 0.62;
      g.mat(MAT.FLAT, 0xd99a4a).cyl(kx, AY + 0.72, D + 0.66, 0.05, 0.34, 1.05, 'y', 10).color(0xf6efe0).sphere(kx, AY + 1.32, D + 0.66, 0.42, 0.34, 0.42, 10, 6).sphere(kx, AY + 1.62, D + 0.66, 0.28, 0.27, 0.28, 8, 5).color(0xd8322c).sphere(kx, AY + 1.92, D + 0.66, 0.1, 0.1, 0.1, 6, 4);
    }
    const bx = ex + (left ? 1 : -1) * 1.15;
    for (const s of [-1, 1]) { g.mat(MAT.SIGN, s > 0 ? t.ac : t.bg).box(bx, 0.46, D + 0.62 + s * 0.13, 0.6, 0.92, 0.035, { rx: -s * 0.24 }); }
    // inside: counter, back shelving, drinks fridge
    const wall = left ? x1 - 0.6 : x0 + 0.6;
    g.mat(MAT.INTERIOR, 0x7a5a3e).box(cx, 0.62, -0.9, uw * 0.5, 0.95, 0.6).color(0xb9a98a).box(cx, 1.12, -0.9, uw * 0.5 + 0.1, 0.05, 0.7);
    g.color(0xa89a80); for (const y of [0.5, 1.1, 1.7]) g.box(wall, y, 2.4, 0.45, 0.05, 3.4); g.box(wall, 1.05, 4.1, 0.45, 1.8, 0.05).box(wall, 1.05, 0.7, 0.45, 1.8, 0.05);
    g.mat(MAT.PMETAL, 0xd8dcda).box(cx, 1.1, -2.0, 1.4, 1.9, 0.6);
  }
  // stockroom wall with a doorway, wall between tenancies
  g.mat(MAT.INTERIOR, 0xcfc6b2).box(-W * 0.5 - 0.2, 1.95, -2.5, W - 0.5, 3.6, 0.12).box(W * 0.5 + 0.35, 1.95, -2.5, W - 1.2, 3.6, 0.12).box(0.1, 3.2, -2.5, 1.4, 1.1, 0.12);
  if (twin) g.box(0, 2.1, 1.6, 0.14, 3.9, 8.1);
  g.color(0x8a7a60); for (const y of [0.7, 1.5, 2.3]) g.box(-W + 0.6, y, -4.6, 0.6, 0.05, 3.2);

  // rear lane: roller door, back door, barred window, services
  g.push(0, 0, -D, 0, Math.PI);
  const rs = r() < 0.5 ? 1 : -1, rx = rs * -2.4, rw = 3.1, rh = 2.85, roll = pick(r, [0xb8b9b0, 0x6f8a86, 0x9c8f78, 0x7b8894] as const);
  g.mat(MAT.PMETAL, roll); for (let i = 0; i < 12; i++) { const y = FL + (i * (rh - FL)) / 12; bar(g, rx - rw / 2, y, rx + rw / 2, y + 0.17, i % 2 ? 0.06 : 0.08); }
  rect(g, rx - rw / 2, FL, rx + rw / 2, rh, 0.035);
  g.mat(MAT.METAL, 0x5c6062); bar(g, rx - rw / 2 - 0.1, FL, rx - rw / 2, rh, 0.13); bar(g, rx + rw / 2, FL, rx + rw / 2 + 0.1, rh, 0.13); bar(g, rx - rw / 2 - 0.12, rh, rx + rw / 2 + 0.12, rh + 0.38, 0.34);
  g.mat(MAT.FLAT, 0xe0b32e).cyl(rx - rw / 2 - 0.3, 0.45, 0.32, 0.08, 0.08, 1.1, 'y', 8).cyl(rx + rw / 2 + 0.3, 0.45, 0.32, 0.08, 0.08, 1.1, 'y', 8);
  const dx = rs * 1.0, wx = rs * 3.4;
  g.mat(MAT.TIMBER, 0x4d6a5c); bar(g, dx - 0.45, FL, dx + 0.45, 2.2, 0.05); g.mat(MAT.PMETAL, 0xd8d4c6); bar(g, dx - 0.55, 2.2, dx + 0.55, 2.3, 0.1); g.mat(MAT.CONCRETE, 0x99958b).box(dx, 0.02, 0.35, 1.3, 0.2, 0.7);
  g.mat(MAT.LIGHT, 0xffe2a8).box(dx, 2.5, 0.1, 0.26, 0.16, 0.18);
  pane(g, wx, 1.35, 1.5, 1.0, 0xd8d4c6, { cols: 2, rows: 1 }); g.mat(MAT.METAL, 0x3c3f41); for (let i = 0; i < 6; i++) { const u = wx - 0.65 + i * 0.26; bar(g, u, 1.33, u + 0.03, 2.38, 0.14, 0.11); }
  windows.push([-wx, 1.35, -D, Math.PI], [-rx - 0.8, 1.3, -D, Math.PI], [-rx + 0.8, 1.3, -D, Math.PI]);
  g.mat(MAT.PMETAL, 0x9a9f9d).box(rs * 2.15, 1.6, 0.12, 0.5, 0.7, 0.24);                                        // meter box
  g.mat(MAT.PMETAL, 0xdedbcf).box(wx, 3.05, 0.28, 0.85, 0.6, 0.36).mat(MAT.FLAT, 0x34383a); g.push(wx - 0.12, 3.05, 0.47); disc(g, 0, 0, 0.23, 0, 10); g.pop();
  g.mat(MAT.PMETAL, 0x8e9290).box(0, 3.78, 0.1, w - 0.1, 0.16, 0.2).box(rs * (W - 0.3), 1.9, 0.07, 0.1, 3.7, 0.1);  // gutter, downpipe
  const lids = [0xc8392f, 0xe3b92f, 0x2f7d4a];
  for (let i = 0; i < 2 + (r() < 0.5 ? 1 : 0); i++) { const x = rs * (2.7 + i * 0.72); g.mat(MAT.PMETAL, 0x2f4a3c).box(x, 0.5, 0.42, 0.55, 0.95, 0.62, { taper: [1.12, 1.12] }).mat(MAT.FLAT, lids[i]).box(x, 1.02, 0.44, 0.66, 0.08, 0.76); }
  const crates = [0x2f62a8, 0xb83a30, 0x2f62a8, 0xd9a52e]; for (let i = 0; i < 4; i++) g.mat(MAT.FLAT, crates[(i + first) % 4]).box(rs * 0.05 + (i % 2) * 0.02, 0.15 + i * 0.29, 0.3, 0.36, 0.27, 0.36, { ry: i * 0.12 });
  // painted out: somebody's tag, and the owner's opinion of it
  g.mat(MAT.BRICK, blend(brick, 0xb9b6aa, 0.55)); const tx = rs * -4.75; rect(g, tx - 0.55, 0.7, tx + 0.45, 1.95, 0.012); rect(g, tx - 0.2, 0.55, tx + 0.6, 1.5, 0.014);
  g.mat(MAT.FLAT, 0x9c7b52).box(rs * -0.62, 0.3, 0.38, 0.5, 0.36, 0.42, { ry: 0.2 }).color(0xb08e62).box(rs * -0.6, 0.6, 0.36, 0.42, 0.24, 0.36, { ry: -0.15 });      // flattened cartons
  g.pop();

  // extras, picked from what the shop already is so nothing above moves
  const own = (first + shape * 2 + (twin ? 1 : 0)) % 5, ghost = GHOSTS[own], paper = blend(brick, 0xe6dcc0, 0.42), ink = blend(brick, own % 2 ? 0x2c3a4c : 0x4a2420, 0.5);
  for (const s of [-1, 1]) {
    g.push(s * W, 0, 0, 0, (s * Math.PI) / 2); const gx = s * 1.5;
    if (own !== 3 || s > 0) { g.mat(MAT.BRICK, paper); rect(g, gx - 1.9, 2.72, gx + 1.9, 4.22, 0.01); g.color(ink); for (const y of [2.8, 4.1]) rect(g, gx - 1.8, y, gx + 1.8, y + 0.045, 0.016); text(g, ghost[0], gx, 3.98, 0.017, 0.105, ink, MAT.BRICK); text(g, ghost[1], gx, 3.32, 0.017, 0.075, ink, MAT.BRICK); }
    g.mat(MAT.PMETAL, 0x9a9f9d).box(s * -1.2, 2.35, 0.03, 4.6, 0.045, 0.045).box(s * -3.4, 3.2, 0.03, 0.045, 1.7, 0.045);                                             // conduit
    if (s === (own % 2 ? 1 : -1)) { g.mat(MAT.PMETAL, 0xd4d1c6).box(s * 3.1, 2.75, 0.24, 0.85, 0.6, 0.34); g.mat(MAT.FLAT, 0x3a3e40); disc(g, s * 3.1 - 0.1, 2.75, 0.22, 0.415, 9); g.mat(MAT.METAL, 0x6d7072).box(s * 3.1, 2.42, 0.2, 0.7, 0.04, 0.4); }   // side condenser
    g.pop();
  }
  g.push(0, 0, D);
  if (shape === 1 || shape === 2) { g.mat(MAT.RENDER, blend(paint, 0x6a5a48, 0.35)); text(g, String([1912, 1926, 1934, 1908, 1951][own]), 0, shape === 1 ? 5.88 : 6.02, 0.02, 0.062, blend(paint, 0x4a3e34, 0.5), MAT.RENDER); }       // the year it went up
  g.mat(MAT.PMETAL, 0xdedcd2).box(own % 2 ? W - 0.5 : -W + 0.5, AY - 0.12, 0.16, 0.12, 0.12, 0.26).mat(MAT.FLAT, 0x16181a).box(own % 2 ? W - 0.5 : -W + 0.5, AY - 0.13, 0.3, 0.07, 0.07, 0.03);                                                 // camera under the awning
  g.mat(MAT.PMETAL, 0xc23a2c).box(own % 2 ? -W + 0.2 : W - 0.2, 2.5, 0.05, 0.2, 0.28, 0.1);                                                                       // alarm bell box
  g.mat(MAT.FLAT, 0xe9e6da); rect(g, W - 0.29, 1.35, W - 0.09, 1.65, 0.015); g.color(0x5a5e62); for (let i = 0; i < 4; i++) rect(g, W - 0.26, 1.59 - i * 0.06, W - 0.12 - (i % 2) * 0.03, 1.61 - i * 0.06, 0.02);                    // opening hours
  g.pop();
  onRoof(-W * 0.3, 1.1, () => { if (own < 3) g.mat(MAT.FLAT, 0x9c3b22).sphere(0, 0.1, 0, 0.15, 0.1, 0.1, 7, 5); else g.mat(MAT.FLAT, 0xb9c94a).sphere(0, 0.05, 0, 0.05, 0.05, 0.05, 5, 4).color(0xd8d4c8).box(0.7, 0.03, 0.4, 0.36, 0.05, 0.36, { ry: 0.5 }); });             // the ball nobody climbed up for
  return { geo: g, windows };
}

/** Who trades in the shop these numbers build, and where along its front, for anything that hangs a sign on it. Reads the numbers in the order shop() does. */
export function tenants(w: number, r: Rand): { logo: string; x: number; w: number }[] {
  for (let i = 0; i < 4; i++) r(); const twin = r() < 0.45, first = Math.floor(r() * TRADES.length); if (!twin) return [{ logo: TRADES[first].logo, x: 0, w }];
  return [{ logo: TRADES[first].logo, x: -w / 4, w: w / 2 }, { logo: TRADES[(first + 1 + Math.floor(r() * (TRADES.length - 1))) % TRADES.length].logo, x: w / 4, w: w / 2 }];
}

// ---------------------------------------------------------------- pub
/** Pot of beer, about 1 unit high, centred, in the plane z. */
function pot(g: Geo, z: number, s: number) {
  g.push(0, 0, z, 0, 0, 0, s).mat(MAT.SIGN, 0xe59a1c); poly(g, [[-0.2, -0.45], [0.2, -0.45], [0.27, 0.25], [-0.27, 0.25]], 0);
  g.color(0xf4bf4a); poly(g, [[-0.13, -0.36], [-0.05, -0.36], [-0.08, 0.2], [-0.18, 0.2]], 0.02);
  g.color(0xfff6e0); poly(g, [[-0.29, 0.22], [0.29, 0.22], [0.3, 0.42], [-0.3, 0.42]], 0.02); for (const x of [-0.18, 0.02, 0.2]) disc(g, x, 0.42, 0.11, 0.02, 7); g.pop();
}
function flipX(src: Geo): Geo {
  const o = new Geo();
  for (let i = 0; i < src.pos.length; i += 9) for (const k of [0, 6, 3]) {
    const p = i + k, v = p / 3; o.pos.push(-src.pos[p], src.pos[p + 1], src.pos[p + 2]); o.nor.push(-src.nor[p], src.nor[p + 1], src.nor[p + 2]);
    o.uvs.push(src.uvs[v * 2], src.uvs[v * 2 + 1]); o.col.push(src.col[p], src.col[p + 1], src.col[p + 2]); o.mats.push(src.mats[v]);
  }
  return o;
}

function pub({ w, d, h }: Size, r: Rand): BuildingModel {
  const g = new Geo(), windows: Win[] = [], W = w / 2, D = d / 2, T = 0.25, C = 2.7;
  const F1 = 3.7, EAVE = 7.0, RIDGE = h - 0.3, FL = 0.15, OUT = 1.12;
  const look = pick(r, [
    { brick: 0x9c4f38, render: 0xe6d9ba, dado: 0x5a1f22, trim: 0xf1ead8, dark: 0x2f4a3c, roof: 0x9d4a38, sign: 0x6d1f24 },
    { brick: 0x8a4334, render: 0xd9c9a0, dado: 0x1f4a3d, trim: 0xefe6cc, dark: 0x5a2622, roof: 0xa3a8a5, sign: 0x1f4a3d },
    { brick: 0xb27a55, render: 0xe9e2d0, dado: 0x26405e, trim: 0xf4f0e4, dark: 0x26405e, roof: 0x5e7466, sign: 0x26405e },
  ] as const);
  /** Work on a wall: local x along it, +Z outward. */
  const on = (x: number, z: number, yaw: number, fn: (win: (u: number, y: number) => void) => void) => { g.push(x, 0, z, 0, yaw); fn((u, y) => windows.push([x + u * Math.cos(yaw), y, z - u * Math.sin(yaw), yaw])); g.pop(); };
  const CX = W - C / 2, CZ = D - C / 2, CL = C * Math.SQRT2, Q = Math.PI / 4;

  // foundation and floors follow the cut corner
  const plan = (o: number): P2[] => { const c = C + o * (2 - Math.SQRT2); return [[-W - o, -D - o], [W + o, -D - o], [W + o, D + o - c], [W + o - c, D + o], [-W - o, D + o]]; };
  const slab = (p: P2[], y0: number, y1: number) => {
    face(g, p.map((q): V => [q[0], y1, q[1]]), [0, 1, 0]); face(g, p.map((q): V => [q[0], y0, q[1]]), [0, -1, 0]);
    p.forEach((a, i) => { const b = p[(i + 1) % p.length]; face(g, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2]); });
  };
  g.mat(MAT.BLUESTONE, 0x5b5e63); slab(plan(0.06), -1, FL);
  g.mat(MAT.INTERIOR, 0x6e5038); slab(plan(-T), FL, FL + 0.04); g.color(0x84664a); slab(plan(-T), F1 - 0.15, F1); g.color(0xcfc4ac); slab(plan(-T), EAVE - 0.12, EAVE - 0.04);

  // walls: rendered ground floor to the streets, face brick above and behind
  const wall = (x: number, z: number, yaw: number, L: number, street: boolean) => on(x, z, yaw, () => {
    g.mat(street ? MAT.RENDER : MAT.BRICK, street ? look.render : look.brick).box(0, (FL + F1) / 2, -T / 2, L, F1 - FL, T);
    g.mat(MAT.BRICK, look.brick).box(0, (F1 + EAVE) / 2, -T / 2, L, EAVE - F1, T);
    g.mat(MAT.INTERIOR, 0xd2c6a8); g.quad([L / 2 - T, FL, -T - 0.02], [-L / 2 + T, FL, -T - 0.02], [-L / 2 + T, EAVE - 0.1, -T - 0.02], [L / 2 - T, EAVE - 0.1, -T - 0.02]);
  });
  const fL = w - C, sL = d - C - T;
  wall(-C / 2, D, 0, fL, true); wall(W, -C / 2 + T / 2, Math.PI / 2, sL, true); wall(CX, CZ, Q, CL, true);
  wall(0, -D, Math.PI, w, false); wall(-W, 0, -Math.PI / 2, d - 2 * T, false);

  const trim = look.trim;
  const sash = (u: number, y: number, ww = 1.05, hh = 1.9) => { pane(g, u, y, ww, hh, trim, { cols: 1, rows: 2, sill: 0.18 }); g.mat(MAT.RENDER, look.render); bar(g, u - ww / 2 - 0.22, y + hh + 0.09, u + ww / 2 + 0.22, y + hh + 0.32, 0.07); };
  const french = (u: number) => { pane(g, u, F1 + 0.35, 1.15, 1.95, trim, { cols: 2, rows: 2, sill: 0 }); g.mat(MAT.TIMBER, look.dark); bar(g, u - 0.575, F1, u + 0.575, F1 + 0.35, 0.07); };
  const doors = (u: number, ww: number) => {
    g.mat(MAT.TIMBER, look.dark); bar(g, u - ww / 2, FL, u + ww / 2, 1.05, 0.07);
    pane(g, u, 1.05, ww, 1.15, trim, { cols: 2, rows: 1, sill: 0 }); g.mat(MAT.WINDOW, 0xc98f3a); rect(g, u - ww / 2, 2.32, u + ww / 2, 2.72, 0.03);
    g.mat(MAT.TIMBER, trim); bar(g, u - ww / 2 - 0.12, 2.72, u + ww / 2 + 0.12, 2.86, 0.12); g.mat(MAT.METAL, 0xc9a24a); for (const s of [-1, 1]) rect(g, u + s * 0.1 - 0.02, 0.95, u + s * 0.1 + 0.02, 1.5, 0.11);
    g.mat(MAT.BLUESTONE, 0x74777a).box(u, 0.05, 0.3, ww + 0.5, 0.18, 0.55);
  };
  const dado = (a: number, b: number) => { if (b - a < 0.1) return; g.mat(MAT.PMETAL, look.dado); bar(g, a, FL, b, 1.0, 0.045); g.color(trim); bar(g, a, 1.0, b, 1.07, 0.06); };
  // front bar
  on(-C / 2, D, 0, win => {
    const e = fL / 2, dr = e - 9.9; doors(dr, 1.4); dado(-e, dr - 0.95); dado(dr + 0.95, e);
    for (const u of [-e + 1.5, -e + 4.2, dr + 2.3, dr + 4.7, dr + 7.1, dr + 9]) if (Math.abs(u - dr) > 1.6 && u < e - 0.8) { pane(g, u, 1.15, 1.45, 1.55, trim, { cols: 2, rows: 1 }); if (u !== -e + 4.2 && u < dr + 6) win(u, 1.15); }
    for (let i = 0; i < 5; i++) { const u = -e + 1.7 + (i * (fL - 3.4)) / 4; french(u); if (i === 1 || i === 3) win(u, F1 + 0.9); }
  });
  // side street
  on(W, -C / 2, Math.PI / 2, win => {
    const e = (d - C) / 2; dado(-e, e);
    for (const u of [-e + 1.5, 0, e - 1.8]) { pane(g, u, 1.15, 1.45, 1.55, trim, { cols: 2, rows: 1 }); if (!u) win(u, 1.15); }
    for (let i = 0; i < 4; i++) { const u = -e + 1.5 + (i * (e * 2 - 3.2)) / 3; french(u); if (i % 2) win(u, F1 + 0.9); }
  });
  // the corner door
  on(CX, CZ, Q, win => { doors(0, 1.7); dado(-CL / 2, -1.1); dado(1.1, CL / 2); french(0); win(0, F1 + 0.9); });
  // blind side: painted beer advertisement between sashes
  on(-W, 0, -Math.PI / 2, win => {
    for (const u of [-D + 1.5, D - 1.5]) { sash(u, 1.15); sash(u, F1 + 0.75); win(u, u < 0 ? 1.15 : F1 + 0.75); }
    g.mat(MAT.SIGN, look.sign); rect(g, -3.9, 1.1, 3.9, 6.3, 0.03); g.color(0xe9c66a); for (const [a, b, c, e] of [[-3.9, 1.1, 3.9, 1.3], [-3.9, 6.1, 3.9, 6.3]]) rect(g, a, b, c, e, 0.05);
    g.color(0xf0dfb4); disc(g, -1.4, 3.75, 1.9, 0.05, 24); g.push(-1.4, 3.65, 0.08); pot(g, 0, 3.1); g.pop();
    g.mat(MAT.SIGN, 0xe9c66a); for (let i = 0; i < 3; i++) poly(g, [[1.0, 2.3 + i * 1.05], [3.4, 2.3 + i * 1.05 + 0.25], [3.4, 2.3 + i * 1.05 + 0.75], [1.0, 2.3 + i * 1.05 + 0.5]], 0.06);
  });
  // back yard
  on(0, -D, Math.PI, win => {
    for (const u of [-7.6, -3.2, 1.2]) sash(u, F1 + 0.75); sash(-3.2, 1.2); sash(1.0, 1.2, 1.5, 1.2); win(-7.6, F1 + 0.75); win(1.2, F1 + 0.75); win(-3.2, 1.2);
    g.mat(MAT.TIMBER, look.dark); bar(g, -8.4, FL, -6.8, 2.4, 0.07); bar(g, 7.4, F1, 8.4, F1 + 2.1, 0.07); g.mat(MAT.TIMBER, trim); bar(g, -8.5, 2.4, -6.7, 2.52, 0.1); bar(g, 7.3, F1 + 2.1, 8.5, F1 + 2.22, 0.1);
    // fire stair
    g.mat(MAT.METAL, 0x565a5b).box(7.95, F1 - 0.05, 0.55, 1.4, 0.08, 1.0).box(8.6, F1 / 2 - 0.1, 0.98, 0.08, F1 + 0.1, 0.08).box(7.3, F1 / 2 - 0.1, 0.98, 0.08, F1 + 0.1, 0.08);
    for (let i = 0; i < 9; i++) { const k = (i + 0.5) / 9; g.box(7.25 - k * 3.6, (1 - k) * F1 - 0.12, 0.55, 0.3, 0.05, 0.85); }
    for (const z of [0.12, 0.98]) rod(g, [7.25, F1 - 0.05, z], [3.65, 0, z], 0.06, 4);
    rod(g, [7.25, F1 + 0.95, 0.98], [3.65, 1, 0.98], 0.03, 4); rod(g, [7.25, F1 + 0.95, 0.98], [8.62, F1 + 0.95, 0.98], 0.03, 4); rod(g, [3.65, 0, 0.98], [3.65, 1, 0.98], 0.03, 4); rod(g, [8.62, F1 + 0.95, 0.98], [8.62, F1 - 0.05, 0.98], 0.03, 4);
    // kegs, waiting for the truck that is not coming
    g.mat(MAT.METAL, 0xb4b8b8); for (const [x, y] of [[-5.8, 0.3], [-5.25, 0.3], [-4.7, 0.3], [-5.52, 0.9]]) g.cyl(x, y, 0.36, 0.23, 0.23, 0.56, 'y', 8);
    g.mat(MAT.PMETAL, 0xa7aba8).cyl(-0.9, 4.2, 0.24, 0.17, 0.17, 7.2, 'y', 8, false).box(-0.9, 0.75, 0.3, 0.6, 0.5, 0.55);   // kitchen flue
    g.mat(MAT.PMETAL, trim).box(-9.7, 3.5, 0.08, 0.1, 6.9, 0.1).box(9.7, 3.5, 0.08, 0.1, 6.9, 0.1);
  });
  // render quoins and string course
  g.mat(MAT.RENDER, look.render);
  g.box(0, F1 + 0.02, -D - 0.02, w + 0.1, 0.26, 0.1);
  for (const s of [-1, 1]) g.box(-W - 0.02, F1 + 0.02, s * (D + 3.95) / 2, 0.1, 0.26, D - 3.95);
  for (let i = 0; i < 5; i++) { const y = F1 + 0.5 + i * 0.6, k = i % 2 ? 0.5 : 0.8; g.box(-W + k / 2 - 0.03, y, D - 0.2, k, 0.32, 0.46).box(-W + k / 2 - 0.03, y, -D + 0.2, k, 0.32, 0.46); }

  // main roof: hips to a ridge, clipped over the corner
  const E = 0.55, ex = W + E, ez = D + E, k = C - 0.1, rx = W - D * 0.72;
  const A: V = [-ex, EAVE, ez], B: V = [ex - k, EAVE, ez], B2: V = [ex, EAVE, ez - k], K: V = [ex, EAVE, -ez], L0: V = [-ex, EAVE, -ez], R1: V = [-rx, RIDGE, 0], R2: V = [rx, RIDGE, 0];
  g.mat(MAT.CORRUGATED, look.roof); sheet(g, [A, B, R2, R1]); sheet(g, [B2, K, R2]); sheet(g, [K, L0, R1, R2]); sheet(g, [L0, A, R1]); sheet(g, [B, B2, R2]);
  g.mat(MAT.PMETAL, trim); const ring = [A, B, B2, K, L0]; ring.forEach((p, i) => { const q = ring[(i + 1) % 5], L = Math.hypot(q[0] - p[0], q[2] - p[2]); g.box((p[0] + q[0]) / 2, EAVE - 0.08, (p[2] + q[2]) / 2, L + 0.1, 0.2, 0.12, { ry: -Math.atan2(q[2] - p[2], q[0] - p[0]) }); });
  g.mat(MAT.PMETAL, look.roof); rod(g, [R1[0], RIDGE + 0.02, 0], [R2[0], RIDGE + 0.02, 0], 0.12, 6); for (const [a, b] of [[A, R1], [L0, R1], [K, R2]] as [V, V][]) rod(g, a, b, 0.09, 5);
  g.mat(MAT.PMETAL, trim); for (const x of [-rx, rx]) g.cyl(x, RIDGE + 0.4, 0, 0.07, 0.01, 0.8, 'y', 6).sphere(x, RIDGE + 0.22, 0, 0.14, 0.14, 0.14, 6, 4);
  // a few newer sheets where the last hailstorm got in
  g.mat(MAT.CORRUGATED, look.roof === 0xa3a8a5 ? 0x8a5a44 : 0xa9adaa);
  for (let i = 0; i < 4; i++) {
    const x = [-4.6, -3.4, 0.5, 2.6][i] + r() * 0.5, s = i % 2 ? -1 : 1, a = 0.08 + r() * 0.3, b = a + 0.2 + r() * 0.15, at = (px: number, k: number): V => [px, EAVE + (RIDGE - EAVE) * k + 0.03, s * ez * (1 - k)];
    face(g, [at(x, a), at(x + 0.8, a), at(x + 0.8, b), at(x, b)], [0, 1, 0]);
  }
  // chimneys
  for (const [x, z] of [[-6.6, 3.6], [-5.2, -4.2], [5.4, -3.9]]) {
    const top = RIDGE + 0.75, bot = EAVE - 0.1; g.mat(MAT.BRICK, look.brick).box(x, (top + bot) / 2, z, 1.15, top - bot, 0.7);
    g.mat(MAT.RENDER, look.render).box(x, top - 0.45, z, 1.27, 0.12, 0.82).box(x, top + 0.05, z, 1.35, 0.16, 0.9);
    g.mat(MAT.FLAT, 0xb0603f); for (const s of [-0.3, 0.3]) g.cyl(x + s, top + 0.33, z, 0.15, 0.11, 0.42, 'y', 6);
  }
  g.mat(MAT.METAL, 0x9aa0a0); g.push(1.2, RIDGE - 1.2, -3.4); g.mat(MAT.PMETAL, 0xcfcabb).box(0, 0.35, 0, 1.3, 0.9, 1.3, { taper: [0.9, 0.9] }).pop();   // evaporative cooler

  // corner pediment with the hotel's badge
  on(CX, CZ, Q, () => {
    g.mat(MAT.RENDER, look.render); facade(g, [[-1.95, 6.3], [1.95, 6.3], [1.95, 8.15], [1.45, 8.15], [1.2, 8.55], [0.6, 8.95], [0, 9.1], [-0.6, 8.95], [-1.2, 8.55], [-1.45, 8.15], [-1.95, 8.15]], 0.36, 0.4);
    g.color(trim).box(-1.72, 8.24, 0.36, 0.6, 0.16, 0.55).box(1.72, 8.24, 0.36, 0.6, 0.16, 0.55); bar(g, -1.95, 6.85, 1.95, 6.98, 0.64, 0.5);
    g.mat(MAT.SIGN, trim); disc(g, 0, 7.95, 0.86, 0.59, 16); g.color(look.sign); disc(g, 0, 7.95, 0.78, 0.61, 16);
    // crossed rails and a signal disc: the Railway Hotel
    g.color(0xe9c66a); for (const s of [-1, 1]) poly(g, [[s * -0.56, 7.5], [s * -0.44, 7.4], [s * 0.56, 8.4], [s * 0.44, 8.5]], s > 0 ? 0.63 : 0.64); g.color(0xc93a2e); disc(g, 0, 7.95, 0.22, 0.66, 10);
  });

  // two-storey verandah round both streets
  const oc = W + D - C + OUT * Math.SQRT2;   // x + z along the offset corner
  const wp: P2[] = [[-W, D], [W - C, D], [W, D - C], [W, -D]], op: P2[] = [[-W, D + OUT], [oc - D - OUT, D + OUT], [W + OUT, oc - W - OUT], [W + OUT, -D]];
  const mix = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], at = (p: P2, y: number): V => [p[0], y, p[1]];
  const VR = 6.42, VE = 5.98, bays = [6, 1, 4];
  for (let i = 0; i < 3; i++) {
    const a = wp[i], b = wp[i + 1], c = op[i + 1], e = op[i];
    g.mat(MAT.TIMBER, 0x8b7a62); face(g, [at(a, F1), at(b, F1), at(c, F1), at(e, F1)], [0, 1, 0]); g.color(0xd9d2be); face(g, [at(a, F1 - 0.16), at(b, F1 - 0.16), at(c, F1 - 0.16), at(e, F1 - 0.16)], [0, -1, 0]);
    // bullnose iron
    g.mat(MAT.CORRUGATED, look.roof); const m0 = mix(a, e, 0.62), m1 = mix(b, c, 0.62), n0 = mix(a, e, 0.9), n1 = mix(b, c, 0.9);
    sheet(g, [at(m0, VR - 0.13), at(m1, VR - 0.13), at(b, VR), at(a, VR)], 0.05); sheet(g, [at(n0, VR - 0.25), at(n1, VR - 0.25), at(m1, VR - 0.13), at(m0, VR - 0.13)], 0.05); sheet(g, [at(e, VE), at(c, VE), at(n1, VR - 0.25), at(n0, VR - 0.25)], 0.05);

    // everything along the outer edge, in its own frame
    const L = Math.hypot(c[0] - e[0], c[1] - e[1]), yaw = -Math.atan2(c[1] - e[1], c[0] - e[0]), n = bays[i], bw = L / n;
    g.push(e[0], 0, e[1], 0, yaw);
    g.mat(MAT.PMETAL, trim).box(L / 2, VE - 0.02, 0, L + 0.08, 0.14, 0.1).box(L / 2, F1 - 0.12, 0, L + 0.06, 0.3, 0.1).box(L / 2, F1 + 0.98, 0, L, 0.07, 0.08).box(L / 2, F1 + 0.14, 0, L, 0.05, 0.05).box(L / 2, VE - 0.52, 0, L, 0.05, 0.05).box(L / 2, F1 - 0.72, 0, L, 0.05, 0.05);
    for (let j = 0; j <= n; j++) {
      if (j === 0 && i > 0) continue;       // shared corner post
      const x = j * bw; g.color(look.dark).push(x, 0, 0, 0, Q).cyl(0, VE / 2 - 0.1, 0, 0.08, 0.08, VE + 0.1, 'y', 4, false).cyl(0, 0.35, 0, 0.14, 0.08, 1.0, 'y', 4, false);
      g.color(trim).cyl(0, VE - 0.62, 0, 0.08, 0.15, 0.16, 'y', 4, false).cyl(0, F1 - 0.82, 0, 0.08, 0.15, 0.16, 'y', 4, false).pop();
    }
    g.mat(MAT.PMETAL, trim);
    for (let j = 0; j < n; j++) {
      const x0 = j * bw + 0.06, x1 = (j + 1) * bw - 0.06, iw = x1 - x0;
      for (const y of [VE - 0.3, F1 - 0.49]) {
        const nc = Math.round(iw / 0.48), cw = iw / nc; for (let q = 0; q < nc; q++) { const u = x0 + (q + 0.5) * cw; lace(g, [[u - cw * 0.48, y], [u, y - 0.2], [u + cw * 0.48, y], [u, y + 0.2]]); }
        for (const s of [1, -1]) { const u = s > 0 ? x0 : x1, yy = y - 0.24; lace(g, [[u, yy], [u + s * 0.52, yy], [u + s * 0.2, yy - 0.2]]); lace(g, [[u, yy], [u + s * 0.2, yy - 0.2], [u, yy - 0.52]]); }
      }
      const nb = Math.round(iw / 0.34), pw = iw / nb;
      for (let q = 0; q < nb; q++) { const u = x0 + (q + 0.5) * pw; lace(g, [[u - pw * 0.42, F1 + 0.55], [u, F1 + 0.16], [u + pw * 0.42, F1 + 0.55], [u, F1 + 0.95]]); }
    }
    // fascia sign boards
    g.push(0, 0, 0.05);
    if (i === 0) { g.mat(MAT.SIGN, look.sign); bar(g, L * 0.5 - 4.2, F1 - 0.3, L * 0.5 + 4.2, F1 + 0.28, 0.05); g.color(0xe9c66a); rect(g, L * 0.5 - 3.2, F1 - 0.1, L * 0.5 + 3.2, F1 + 0.08, 0.07); for (const s of [-1, 1]) disc(g, L * 0.5 + s * 3.7, F1 - 0.01, 0.2, 0.07, 10); }
    g.pop(); g.pop();
  }
  // verandah end gables
  g.mat(MAT.PMETAL, trim); lace(g.push(-W, 0, D, 0, -Math.PI / 2), [[0, VR], [OUT, VE], [OUT, VE - 0.12], [0, VE - 0.12]]); g.pop(); lace(g.push(W, 0, -D, 0, 0), [[0, VR], [OUT, VE], [OUT, VE - 0.12], [0, VE - 0.12]]); g.pop();

  // lit beer sign standing on the verandah roof
  g.push(-4.6, 0, D + 0.72);
  g.mat(MAT.METAL, 0x55595a); for (const x of [-0.8, 0.8]) g.box(x, 6.4, 0, 0.07, 0.5, 0.07);
  g.mat(MAT.SIGN, look.sign).box(0, 7.35, 0, 2.5, 1.6, 0.26); g.color(0xe9c66a).box(0, 8.18, 0, 2.6, 0.08, 0.34).box(0, 6.52, 0, 2.6, 0.08, 0.34);
  for (const y of [0, Math.PI]) { g.push(0, 7.35, 0, 0, y); g.mat(MAT.LIGHT, 0xf6e6bd); disc(g, -0.5, 0, 0.66, 0.16, 18); g.push(-0.5, -0.02, 0.18); pot(g, 0, 1.08); g.pop(); g.mat(MAT.SIGN, 0xe9c66a); for (const v of [-0.36, 0.02, 0.4]) rect(g, 0.35, v - 0.1, 1.05, v + 0.1, 0.16); g.pop(); }
  g.pop();

  // inside: island bar, back shelves, rooms upstairs
  g.mat(MAT.INTERIOR, 0x5a3a26).box(3.0, 0.75, 2.6, 7, 1.1, 0.7).box(-0.2, 0.75, 0.9, 0.7, 1.1, 4.1).color(0x9a7a52).box(3.0, 1.33, 2.6, 7.2, 0.07, 0.9);
  g.color(0x6d4a30); for (const y of [1, 1.6, 2.2]) g.box(3.6, y, -0.75, 6, 0.05, 0.4);
  g.color(0xcdbf9f).box(3.4, 1.85, -1.1, 12.6, 3.35, 0.14).box(-3, 1.85, -4.3, 0.14, 3.35, 6).box(-4.2, 1.85, 3.4, 0.14, 3.35, 7.2);
  g.color(0xd8ccb4).box(0, 5.25, 1.2, w - 0.6, 3, 0.12).box(0, 5.25, -1.2, w - 0.6, 3, 0.12); for (const x of [-5.4, -0.6, 4.4]) g.box(x, 5.25, 4.2, 0.12, 3, 5.9).box(x + 0.8, 5.25, -4.2, 0.12, 3, 5.9);

  if (r() < 0.5) return { geo: g, windows };
  return { geo: flipX(g), windows: windows.map(([x, y, z, a]): Win => [-x, y, z, -a]) };   // the other corner of the block
}

export const buildings: Record<string, (s: Size, r: Rand) => BuildingModel> = { shop, pub };
