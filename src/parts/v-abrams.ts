// M1A2 SEPv3 (abrams) and M1A1 (m1a1). Seven road wheels a side, evenly pitched over 4.57 m of track on the ground,
// idler at the front, drive sprocket at the back where the skirt is cut away. Count them.
import { Geo, MAT, type Model } from '../render/kit';

export const budget = 7500;
type V = [number, number, number];

const OLIVE = 0x6f6d4e, OLIVE_D = 0x615f44, OLIVE_L = 0x7a7857, STEEL = 0x3b3b36, GUNMETAL = 0x2b2b2a, DARK = 0x191a19, CANVAS = 0x7b7355;

// ---------- helpers ----------
/** Straight bar between two points. */
function rod(g: Geo, a: V, b: V, r: number, seg = 4) {
  const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(d[1] / l), Math.atan2(d[0], d[2]));
  g.cyl(0, 0, 0, r, r, l, 'z', seg, false).pop();
}
/** Flat faces towards +Z, for lenses, glass and bores: no point paying for sides nobody sees. */
function disc(g: Geo, x: number, y: number, z: number, r: number, seg = 8) {
  for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2; g.tri([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z]); }
}
function pane(g: Geo, x: number, y: number, z: number, w: number, h: number) { g.quad([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]); }
function rail(g: Geo, pts: V[], r: number, seg = 4) { for (let i = 1; i < pts.length; i++) rod(g, pts[i - 1], pts[i], r, seg); }

/** Surface of revolution about X. Profile runs from the inboard edge outwards, then in towards the hub. */
function lathe(g: Geo, y: number, z: number, seg: number, prof: { x: number; r: number; m?: number; c?: number }[]) {
  for (let k = 1; k < prof.length; k++) {
    const p = prof[k - 1], q = prof[k], dx = q.x - p.x, dr = q.r - p.r, l = Math.hypot(dx, dr), nx = -dr / l, nr = dx / l;
    if (q.m !== undefined) g.mat(q.m, q.c);
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2;
      const P = (t: number, o: { x: number; r: number }): V => [o.x, y + Math.cos(t) * o.r, z + Math.sin(t) * o.r], N = (t: number): V => [nx, Math.cos(t) * nr, Math.sin(t) * nr];
      if (p.r > 0) g.tri(P(a, p), P(b, p), P(b, q), N(a), N(b), N(b));
      if (q.r > 0) g.tri(P(a, p), P(b, q), P(a, q), N(a), N(b), N(a));
    }
  }
}

/** Seven-bar digits for call sign plates, lying in the XY plane and facing +Z. */
const SEG: Record<string, string> = { '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', A: 'efabcg', C: 'afed' };
function plate(g: Geo, x: number, y: number, z: number, ry: number, text: string, rx = 0) {
  const h = 0.17, w = 0.1, s = 0.025, W = text.length * 0.15 + 0.06;
  g.push(x, y, z, rx, ry).mat(MAT.FLAT, 0xd9d8cc).box(0, 0, 0, W, 0.26, 0.016).mat(MAT.FLAT, 0x20211e);
  const bar = (cx: number, cy: number, bw: number, bh: number) => g.quad([cx - bw / 2, cy - bh / 2, 0.012], [cx + bw / 2, cy - bh / 2, 0.012], [cx + bw / 2, cy + bh / 2, 0.012], [cx - bw / 2, cy + bh / 2, 0.012]);
  [...text].forEach((ch, i) => {
    const cx = (i - (text.length - 1) / 2) * 0.15 - (ch === '1' ? w / 2 : 0);
    for (const k of SEG[ch] ?? '') {
      if (k === 'a') bar(cx, h / 2, w, s); if (k === 'g') bar(cx, 0, w, s); if (k === 'd') bar(cx, -h / 2, w, s);
      if (k === 'b') bar(cx + w / 2, h / 4, s, h / 2 + s); if (k === 'c') bar(cx + w / 2, -h / 4, s, h / 2 + s);
      if (k === 'f') bar(cx - w / 2, h / 4, s, h / 2 + s); if (k === 'e') bar(cx - w / 2, -h / 4, s, h / 2 + s);
    }
  });
  g.pop();
}

// ---------- running gear ----------
const TRACK_X = 1.4225, TRACK_W = 0.635, SHOE = 0.075, WHEEL_R = 0.3175, AXLE_Y = WHEEL_R + SHOE;
const WHEEL_Z = Array.from({ length: 7 }, (_, i) => 2.22 - i * 0.7625);
const IDLER: [number, number] = [3.12, 0.715], SPROCKET: [number, number] = [-3.13, 0.7], END_R = 0.31;

/** Dual, dished, rubber-tyred wheel with a gap for the centre guides. Authored for the +X side. */
function roadWheel(g: Geo, y: number, z: number, r: number) {
  const o = TRACK_X, R = MAT.RUBBER, P = MAT.PAINT;
  lathe(g, y, z, 16, [
    { x: o + 0.06, r }, { x: o + 0.265, r, m: R, c: 0x1b1b1c }, { x: o + 0.275, r: r - 0.052, c: 0x232323 },
    { x: o + 0.19, r: r * 0.38, m: P, c: OLIVE },
  ]);
  lathe(g, y, z, 8, [{ x: o + 0.18, r: r * 0.4 }, { x: o + 0.285, r: r * 0.32, m: P, c: OLIVE_D }, { x: o + 0.295, r: 0, m: MAT.METAL, c: 0x55544a }]);
  lathe(g, y, z, 8, [{ x: o - 0.265, r }, { x: o - 0.06, r, m: R, c: 0x1b1b1c }]);     // inboard tyre: only its tread can ever be seen
}

function sprocket(g: Geo) {
  const [z, y] = SPROCKET, n = 11, o = TRACK_X;
  for (const x of [o + 0.225, o - 0.225]) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, m = (a + b) / 2, w = 0.028;
    const P = (t: number, r: number, s: number): V => [x + s * w, y + Math.cos(t) * r, z + Math.sin(t) * r];
    const A = a + 0.17, B = b - 0.17, r0 = 0.275, r1 = 0.35;
    g.mat(MAT.METAL, 0x57544a);
    // tooth and rim, outer face
    g.tri(P(m, 0.13, 1), P(a, r0, 1), P(b, r0, 1)).quad(P(A - 0.05, r0 - 0.01, 1), P(A + 0.04, r1, 1), P(B - 0.04, r1, 1), P(B + 0.05, r0 - 0.01, 1));
    g.quad(P(A + 0.04, r1, -1), P(B - 0.04, r1, -1), P(B - 0.04, r1, 1), P(A + 0.04, r1, 1));
  }
  g.mat(MAT.PAINT, OLIVE_D); lathe(g, y, z, 12, [{ x: o - 0.2, r: 0.24 }, { x: o + 0.255, r: 0.2 }, { x: o + 0.27, r: 0.12, c: OLIVE }, { x: o + 0.31, r: 0.1, c: OLIVE_D }, { x: o + 0.315, r: 0, m: MAT.METAL, c: 0x55544a }]);
}

/** Track band: the convex hull of the wheel, idler and sprocket circles, so it touches everything it should. */
function trackBand(g: Geo) {
  const N = 16, pts: { z: number; y: number; iz: number; iy: number }[] = [];
  for (const [cz, cy, r] of [[WHEEL_Z[0], AXLE_Y, WHEEL_R], [WHEEL_Z[6], AXLE_Y, WHEEL_R], [IDLER[0], IDLER[1], END_R], [SPROCKET[0], SPROCKET[1], END_R]])
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), R = r + SHOE; pts.push({ z: cz + c * R, y: cy + s * R, iz: cz + c * r, iy: cy + s * r }); }
  pts.sort((a, b) => a.z - b.z || a.y - b.y);
  const cr = (o: typeof pts[0], a: typeof pts[0], b: typeof pts[0]) => (a.z - o.z) * (b.y - o.y) - (a.y - o.y) * (b.z - o.z);
  const half = (l: typeof pts) => { const h: typeof pts = []; for (const p of l) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 1e-6) h.pop(); h.push(p); } h.pop(); return h; };
  const loop = [...half(pts), ...half([...pts].reverse())];
  const x0 = TRACK_X - TRACK_W / 2, x1 = TRACK_X + TRACK_W / 2; let run = 0;
  g.mat(MAT.TRACK, 0x2b2822);
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length], L = Math.hypot(b.z - a.z, b.y - a.y);
    const A: V = [x0, a.y, a.z], B: V = [x1, a.y, a.z], C: V = [x1, b.y, b.z], D: V = [x0, b.y, b.z];
    g.tri(A, B, C, undefined, undefined, undefined, [0, run], [TRACK_W, run], [TRACK_W, run + L]).tri(A, C, D, undefined, undefined, undefined, [0, run], [TRACK_W, run + L], [0, run + L]);
    const Ai: V = [x0, a.iy, a.iz], Bi: V = [x1, a.iy, a.iz], Ci: V = [x1, b.iy, b.iz], Di: V = [x0, b.iy, b.iz];
    g.quad(Di, Ci, Bi, Ai).quad(Bi, Ci, C, B).quad(D, Di, Ai, A);
    run += L;
  }
}

// ---------- hull ----------
const SLOPE = Math.atan2(0.3, 2.15);
function buildHull(sep: boolean): Geo {
  const g = new Geo().mat(MAT.PAINT, OLIVE);
  // belly tub between the tracks, then the full-width upper hull with its long shallow glacis
  g.profile([[3.2, 0.5], [3.96, 1.04], [3.93, 1.17], [-3.8, 1.17], [-3.8, 0.7], [-3.35, 0.48]], 0, 2.14);
  g.profile([[3.6, 1.12], [3.88, 1.13], [3.9, 1.2], [1.75, 1.5], [-1.7, 1.5], [-1.86, 1.585], [-3.82, 1.56], [-3.93, 1.48], [-3.93, 1.12]], 0, 3.5);
  g.mirror(() => {
    g.mat(MAT.PAINT, OLIVE);
    trackBand(g);
    for (const z of WHEEL_Z) roadWheel(g, AXLE_Y, z, WHEEL_R);
    roadWheel(g, IDLER[1], IDLER[0], END_R);
    sprocket(g);
    g.mat(MAT.FLAT, 0x26251e).box(1.757, 1.02, -0.46, 0.012, 0.66, 4.4);     // shadow behind the panel gaps
    // skirts: thick armoured panels at the front, thin plates behind, the last one cut up clear of the sprocket
    const top = 1.44, bot = 0.67;
    const cuts = [3.5, 2.62, 1.7, 0.78, -0.14, -1.06, -1.98, -2.68];
    for (let i = 0; i < 7; i++) {
      const a = cuts[i] - 0.012, b = cuts[i + 1] + 0.012, thick = i < 3 ? 0.085 : 0.05, y0 = i === 0 ? 1.24 : top;
      g.mat(MAT.PAINT, i % 2 ? OLIVE : 0x6a684a);
      g.profile(i === 0 ? [[a, 0.98], [a, y0], [b, top - 0.06], [b, bot], [a - 0.3, bot]] : [[a, bot], [a, i === 1 ? top - 0.06 : top], [b, top], [b, bot]], 1.83 - thick / 2, thick);
      g.mat(MAT.METAL, 0x4c4b40);
      if (i > 0) g.box(1.838, top - 0.12, a + 0.012, 0.03, 0.08, 0.2);
    }
    g.mat(MAT.PAINT, OLIVE_D).profile([[-2.69, 1.44], [-2.69, 0.9], [-2.86, 1.12], [-3.8, 1.12], [-3.8, 1.44]], 1.805, 0.05);
    // mudguards and rubber flaps
    g.mat(MAT.RUBBER, 0x1d1d1c).box(TRACK_X, 0.98, 3.7, 0.66, 0.34, 0.03, { rx: 0.22 }).box(TRACK_X, 0.96, -3.86, 0.64, 0.34, 0.03, { rx: -0.1 });
    // towing eyes and shackles on the nose, lifting eyes on the deck
    g.mat(MAT.METAL, STEEL).box(0.78, 0.92, 3.8, 0.08, 0.2, 0.26).cyl(0.78, 0.9, 3.95, 0.075, 0.075, 0.05, 'x', 8);
    g.box(0.8, 0.86, -3.86, 0.08, 0.18, 0.18);
    // glacis fittings in the sloped frame
    g.push(0, 1.5, 1.75, SLOPE);
    g.mat(MAT.PAINT, OLIVE_D).box(1.22, 0.09, 1.62, 0.4, 0.13, 0.15);
    g.mat(MAT.LIGHT, 0xf3ecd0); disc(g, 1.31, 0.095, 1.7, 0.052); g.mat(MAT.LIGHT, 0xd98a2c); disc(g, 1.13, 0.095, 1.7, 0.038, 6);
    g.mat(MAT.METAL, STEEL); rail(g, [[0.98, 0, 1.8], [0.98, 0.22, 1.78], [1.46, 0.22, 1.78], [1.46, 0, 1.8]], 0.014);
    g.mat(MAT.PAINT, OLIVE_L).cyl(1.3, 0.02, 0.75, 0.15, 0.14, 0.05, 'y', 10);        // fuel filler
    g.mat(MAT.PAINT, OLIVE_D).box(1.62, 0.02, 1.0, 0.05, 0.05, 1.5);
    g.pop();
    // sponson side stowage strip behind the turret and tail lamps
    g.mat(MAT.PAINT, OLIVE_D).box(1.5, 1.585, -2.5, 0.38, 0.05, 1.7);
    g.mat(MAT.METAL, STEEL).box(1.55, 1.36, -3.95, 0.24, 0.13, 0.05).mat(MAT.LIGHT, 0xb0261c).box(1.6, 1.36, -3.98, 0.09, 0.07, 0.02).mat(MAT.LIGHT, 0xd98a2c).box(1.49, 1.36, -3.98, 0.07, 0.05, 0.02);
  });
  // splash rail across the glacis and the driver's hatch with three periscopes
  g.push(0, 1.5, 1.75, SLOPE);
  g.mat(MAT.PAINT, OLIVE_D).box(0, 0.03, 1.36, 1.9, 0.06, 0.04);
  g.mat(MAT.PAINT, OLIVE_L).box(0, 0.045, 0.74, 0.86, 0.09, 0.5, { bevel: 0.03 });
  for (const [x, ry] of [[-0.27, -0.45], [0, 0], [0.27, 0.45]]) {
    g.push(x, 0.085, 1.0 - Math.abs(x) * 0.3, 0, ry).mat(MAT.PAINT, OLIVE_D).box(0, 0, 0, 0.22, 0.1, 0.12).mat(MAT.GLASS, 0x20302f); pane(g, 0, 0.012, 0.064, 0.18, 0.05); g.pop();
  }
  g.pop();
  // engine deck: access panels and louvres
  g.mat(MAT.PAINT, OLIVE_D).box(0, 1.585, -2.1, 2.3, 0.035, 0.5);
  for (const x of [-0.62, 0.62]) {
    g.mat(MAT.METAL, 0x24241f).box(x, 1.574, -3.0, 1.08, 0.03, 1.02);
    g.mat(MAT.PAINT, OLIVE); for (let i = 0; i < 6; i++) g.box(x, 1.598, -2.58 - i * 0.168, 1.04, 0.03, 0.075, { rx: 0.4 });
  }
  // rear: the turbine exhaust grille is the back end of an Abrams
  g.mat(MAT.METAL, 0x141413).box(0, 1.22, -3.93, 2.62, 0.46, 0.03);
  g.mat(MAT.PAINT, OLIVE_D); for (let i = 0; i < 8; i++) g.box(0, 1.03 + i * 0.056, -3.965, 2.6, 0.02, 0.07, { rx: -0.5 });
  for (const x of [-1.32, -0.45, 0.45, 1.32]) g.box(x, 1.22, -3.965, 0.05, 0.5, 0.08);
  g.mat(MAT.METAL, STEEL).box(0, 0.8, -3.88, 0.22, 0.2, 0.2);
  g.mat(MAT.PAINT, OLIVE_L).box(-1.5, 1.2, -3.99, 0.22, 0.2, 0.12);      // infantry phone
  // tow cable down the left of the deck
  g.mat(MAT.METAL, 0x35332d); rail(g, [[1.66, 1.53, 1.3], [1.7, 1.53, 0.2], [1.67, 1.53, -1.2], [1.7, 1.62, -1.9], [1.62, 1.62, -3.4], [1.3, 1.62, -3.6]], 0.02);
  if (sep) { // hull-mounted auxiliary power unit louvres, left rear sponson
    g.mat(MAT.PAINT, OLIVE).box(1.42, 1.66, -3.3, 0.5, 0.14, 0.7, { taper: [0.9, 0.92] }).mat(MAT.METAL, 0x1c1c1a).box(1.42, 1.735, -3.3, 0.34, 0.012, 0.46);
  }
  return g;
}

// ---------- turret ----------
/** Half outline, front inner corner to rear, on the +X side. Rings run bottom to top. */
const RINGS: V[][] = [
  [[0.44, 0.0, 1.72], [1.52, 0.0, 1.02], [1.5, 0.0, -1.0], [1.4, 0.12, -2.7]],
  [[0.44, 0.13, 1.95], [1.74, 0.13, 1.2], [1.7, 0.13, -1.0], [1.56, 0.2, -2.75]],
  [[0.44, 0.63, 1.5], [1.58, 0.65, 0.88], [1.56, 0.74, -1.0], [1.46, 0.73, -2.7]],
  [[0.44, 0.82, 0.3], [1.42, 0.82, 0.18], [1.44, 0.82, -1.0], [1.36, 0.79, -2.66]],
];
function turretShell(g: Geo) {
  g.mat(MAT.PAINT, OLIVE).mirror(() => {
    for (let k = 1; k < RINGS.length; k++) for (let i = 1; i < 4; i++) {
      const a = RINGS[k - 1], b = RINGS[k]; g.quad(a[i - 1], a[i], b[i], b[i - 1]);
    }
    // inner cheek wall beside the gun shield
    const w = RINGS.map(r => r[0]), back = (y: number): V => [0.44, y, 0.9];
    g.quad(back(0), w[0], w[1], back(0.13)).quad(back(0.13), w[1], w[2], back(0.725)).tri(back(0.725), w[2], w[3]);
    // the seam where the armour package is welded on, and lifting eyes
    g.mat(MAT.PAINT, OLIVE_D); rod(g, [1.725, 0.16, 0.95], [1.575, 0.66, 0.72], 0.014);
    g.mat(MAT.METAL, STEEL).box(1.2, 0.8, 0.42, 0.05, 0.12, 0.13).box(1.38, 0.83, -2.3, 0.05, 0.1, 0.13);
    g.mat(MAT.PAINT, OLIVE);
  });
  const q = (r: V[], i: number, s: number): V => [r[i][0] * s, r[i][1], r[i][2]], T = RINGS[3], B = RINGS[0];
  for (let i = 1; i < 4; i++) { g.quad(q(T, i - 1, -1), q(T, i - 1, 1), q(T, i, 1), q(T, i, -1)); g.quad(q(B, i, -1), q(B, i, 1), q(B, i - 1, 1), q(B, i - 1, -1)); }
  for (let k = 1; k < 4; k++) g.quad(q(RINGS[k - 1], 3, 1), q(RINGS[k - 1], 3, -1), q(RINGS[k], 3, -1), q(RINGS[k], 3, 1));
  g.quad([-0.44, 0.725, 0.9], [0.44, 0.725, 0.9], [0.44, 0.82, 0.3], [-0.44, 0.82, 0.3]);     // roof over the breech
  g.mat(MAT.FLAT, DARK).quad([-0.44, 0, 0.9], [0.44, 0, 0.9], [0.44, 0.725, 0.9], [-0.44, 0.725, 0.9]);
  g.mat(MAT.METAL, STEEL).cyl(0, -0.06, 0, 1.1, 1.1, 0.14, 'y', 24, false);
}

function hatch(g: Geo, x: number, z: number, r: number, scopes: number) {
  g.mat(MAT.PAINT, OLIVE_D).cyl(x, 0.85, z, r + 0.06, r + 0.03, 0.09, 'y', 12).mat(MAT.PAINT, OLIVE_L).cyl(x, 0.91, z, r, r * 0.9, 0.05, 'y', 14);
  g.mat(MAT.METAL, STEEL).box(x, 0.94, z, 0.16, 0.03, 0.04).box(x, 0.92, z - r - 0.03, 0.2, 0.06, 0.08);
  for (let i = 0; i < scopes; i++) {
    const a = ((i - (scopes - 1) / 2) / scopes) * Math.PI * 1.7;
    g.push(x + Math.sin(a) * (r + 0.06), 0.9, z + Math.cos(a) * (r + 0.06), 0, a).mat(MAT.PAINT, OLIVE_D).box(0, 0, 0, 0.15, 0.11, 0.09).mat(MAT.GLASS, 0x20302f); pane(g, 0, 0.015, 0.049, 0.11, 0.05); g.pop();
  }
}

/** Machine gun pointing +Z with its receiver at the local origin. */
function mg(g: Geo, len: number, r: number) {
  g.mat(MAT.METAL, GUNMETAL).box(0, 0, -0.05, r * 3.4, r * 4.4, len * 0.42).cyl(0, 0.01, len * 0.32, r * 1.5, r * 1.4, len * 0.34, 'z', 6, false).cyl(0, 0.01, len * 0.62, r, r, len * 0.5, 'z', 6, false);
  g.cyl(0, 0.01, len * 0.87, r * 1.6, r * 1.6, 0.06, 'z', 6).box(0, -0.02, -len * 0.26, r * 5, 0.03, 0.03);
}

function rack(g: Geo, z0: number, z1: number, sep: boolean, r: () => number) {
  const w = 1.42, y0 = 0.16, y1 = 0.7;
  g.mat(MAT.PAINT, OLIVE_D);
  for (const y of [y0, (y0 + y1) / 2, y1]) rail(g, [[-w, y, z0], [-w, y, z1], [w, y, z1], [w, y, z0]], 0.018);
  for (const x of [-w, -0.71, 0, 0.71, w]) { rod(g, [x, y0, z1], [x, y1, z1], 0.018); rod(g, [x, y0, z0], [x, y0, z1], 0.014); }
  g.box(0, y0 - 0.01, (z0 + z1) / 2, w * 2, 0.015, z0 - z1);
  // crew kit: rolled nets, packs, water, and the esky, because somebody always brings the esky
  const zm = (z0 + z1) / 2, d = z0 - z1 - 0.08;
  g.mat(MAT.FABRIC, CANVAS).cyl(-0.86, 0.34, zm, 0.17, 0.17, 0.98, 'x', 9).mat(MAT.FABRIC, 0x5d5a40).cyl(-0.8, 0.62, zm + 0.02, 0.13, 0.13, 0.84, 'x', 8);
  g.mat(MAT.FABRIC, 0x6a6246).box(0.02, 0.37, zm, 0.52, 0.4, d, { bevel: 0.07, rz: (r() - 0.5) * 0.08 }).mat(MAT.FABRIC, 0x4f4d38).box(0.04, 0.63, zm, 0.46, 0.2, d * 0.8, { taper: [0.8, 0.8] });
  if (sep) g.mat(MAT.PAINT, OLIVE).box(0.88, 0.42, zm, 0.86, 0.5, d, { bevel: 0.03 }).mat(MAT.METAL, 0x1c1c1a).box(0.88, 0.42, z1 + 0.035, 0.6, 0.28, 0.02);
  else g.mat(MAT.FLAT, 0x35506b).box(0.68, 0.33, zm, 0.56, 0.32, d * 0.85, { bevel: 0.03 }).mat(MAT.FLAT, 0xd4d2c4).box(0.68, 0.53, zm, 0.59, 0.09, d * 0.9, { bevel: 0.025 });
  if (!sep) for (const x of [1.08, 1.28]) g.mat(MAT.PAINT, OLIVE_L).box(x, 0.4, zm, 0.16, 0.46, 0.34);
}

function trophy(g: Geo) {
  g.mirror(() => {
    // armoured pod standing off the turret side
    g.mat(MAT.PAINT, OLIVE_D).box(1.68, 0.36, -0.62, 0.22, 0.2, 1.0);
    g.mat(MAT.PAINT, OLIVE).push(1.86, 0, -0.62).profile([[0.72, 0.2], [0.72, 0.42], [0.42, 0.72], [-0.42, 0.72], [-0.72, 0.42], [-0.72, 0.2], [-0.5, 0.06], [0.5, 0.06]], 0, 0.3).pop();
    // launcher head on its slewing ring, twin tubes angled out
    g.mat(MAT.METAL, STEEL).cyl(1.86, 0.75, -0.62, 0.17, 0.17, 0.08, 'y', 10, false);
    g.push(1.88, 0.9, -0.62, -0.25, 1.15).mat(MAT.PAINT, OLIVE_L).box(0, 0, 0, 0.42, 0.24, 0.42, { bevel: 0.04 });
    for (const x of [-0.1, 0.1]) g.mat(MAT.METAL, GUNMETAL).cyl(x, 0, 0.24, 0.075, 0.075, 0.12, 'z', 10), g.mat(MAT.FLAT, 0x0b0b0b), disc(g, x, 0, 0.303, 0.055);
    g.pop();
    // four flat radar faces cover the full circle
    for (const [z, ry] of [[0.17, 0.75], [-1.41, Math.PI - 0.75]]) {
      g.push(1.78, 0.44, z, 0, ry).mat(MAT.PAINT, OLIVE_D).box(0, 0, -0.03, 0.42, 0.42, 0.09).mat(MAT.FLAT, 0x4a4b45); pane(g, 0, 0, 0.019, 0.34, 0.34); g.pop();
    }
  });
}

function crows(g: Geo) {
  // low-profile remote station over the commander's hatch: gun and sensors either side of a stub pedestal
  g.push(-0.62, 0.93, -0.42);
  g.mat(MAT.PAINT, OLIVE_D).cyl(0, 0.05, 0, 0.23, 0.19, 0.14, 'y', 12).box(0, 0.2, 0, 0.16, 0.26, 0.24);
  g.push(0, 0.36, 0.06); mg(g, 1.45, 0.022); g.pop();
  g.mat(MAT.PAINT, OLIVE).box(-0.25, 0.33, 0.0, 0.24, 0.27, 0.36, { bevel: 0.03 }).mat(MAT.GLASS, 0x233437); disc(g, -0.29, 0.36, 0.184, 0.055); pane(g, -0.19, 0.29, 0.184, 0.07, 0.07);
  g.mat(MAT.PAINT, OLIVE_L).box(0.24, 0.3, -0.02, 0.22, 0.24, 0.34).mat(MAT.METAL, STEEL).box(0, 0.31, 0.02, 0.36, 0.06, 0.12);
  g.pop();
}

function buildTurret(sep: boolean, r: () => number): Geo {
  const g = new Geo(); turretShell(g);
  // gunner's primary sight: the doghouse on the right with its armoured doors
  g.mat(MAT.PAINT, OLIVE).box(-0.78, 0.86, 0.28, 0.6, 0.26, 0.62, { bevel: 0.03, taper: [0.94, 0.9] });
  g.mat(MAT.PAINT, OLIVE_D).box(-0.78, 1.0, 0.24, 0.5, 0.03, 0.5).mat(MAT.GLASS, 0x2a1f22).box(-0.9, 0.86, 0.583, 0.2, 0.15, 0.02).mat(MAT.GLASS, 0x1f2f33).box(-0.66, 0.86, 0.583, 0.16, 0.15, 0.02);
  hatch(g, -0.62, -0.42, 0.33, sep ? 7 : 6); hatch(g, 0.6, -0.42, 0.32, 1);
  // blow-off panels over the ammunition: three plates with bolt strips
  for (const x of [-0.86, 0, 0.86]) g.mat(MAT.PAINT, OLIVE_L).box(x, 0.812, -1.9, 0.8, 0.04, 1.15, { rx: -0.018 });
  g.mat(MAT.PAINT, OLIVE_D); for (const z of [-1.29, -2.5]) g.box(0, 0.815, z, 2.5, 0.05, 0.05);
  // loader's M240 on its skate rail
  g.mat(MAT.METAL, STEEL).cyl(0.6, 0.98, 0.02, 0.025, 0.025, 0.24, 'y', 6); g.push(0.6, 1.13, 0.06, -0.06); mg(g, 1.0, 0.016); g.pop();
  g.mat(MAT.PAINT, OLIVE_D).box(0.75, 1.1, 0.02, 0.14, 0.16, 0.22);
  // smoke dischargers: six a side
  g.mirror(() => {
    g.push(1.7, 0.42, 0.66, -0.35, 0.7).mat(MAT.PAINT, OLIVE_D).box(0, 0, -0.08, 0.42, 0.3, 0.1);
    for (let i = 0; i < 6; i++) g.mat(MAT.METAL, 0x3f3e36).cyl(((i % 3) - 1) * 0.13, i < 3 ? -0.07 : 0.07, 0.06, 0.05, 0.05, 0.2, 'z', 7, false), disc(g, ((i % 3) - 1) * 0.13, i < 3 ? -0.07 : 0.07, 0.16, 0.05, 7);
    g.pop();
    // long side stowage bins with grab rail
    const z0 = sep ? -1.55 : -0.35, z1 = -2.6, zm = (z0 + z1) / 2, L = z0 - z1;
    g.mat(MAT.PAINT, 0x6a684a).box(1.67, 0.46, zm, 0.24, 0.42, L, { ry: 0.05 });
    g.mat(MAT.PAINT, OLIVE_D); for (let i = 0; i < (sep ? 2 : 4); i++) g.box(1.79 + (i / 3 - 0.5) * -0.06, 0.6, z0 - 0.25 - i * 0.53, 0.02, 0.09, 0.12);
    rail(g, [[1.72, 0.7, z0 - 0.05], [1.74, 0.79, z0 - 0.05], [1.68, 0.79, z1 + 0.05], [1.66, 0.7, z1 + 0.05]], 0.014);
    // antenna bases and whips
    g.mat(MAT.METAL, STEEL).cyl(1.2, 0.86, -2.55, 0.06, 0.045, 0.14, 'y', 7).mat(MAT.METAL, 0x23231f); rod(g, [1.2, 0.92, -2.55], [1.26, 2.5, -2.78], 0.011, 3);
  });
  // crosswind sensor mast
  g.mat(MAT.METAL, STEEL).cyl(0, 1.02, -2.56, 0.02, 0.016, 0.44, 'y', 6).cyl(0, 1.27, -2.56, 0.045, 0.045, 0.09, 'y', 8);
  rack(g, -2.75, -3.28, sep, r);
  if (sep) {
    // independent thermal viewer, left front: the give-away of an A2
    g.mat(MAT.PAINT, OLIVE_D).cyl(0.82, 0.88, 0.2, 0.26, 0.23, 0.14, 'y', 14).mat(MAT.PAINT, OLIVE).cyl(0.82, 1.08, 0.2, 0.2, 0.19, 0.28, 'y', 14).cyl(0.82, 1.24, 0.2, 0.19, 0.13, 0.05, 'y', 14);
    g.mat(MAT.PAINT, OLIVE_D).box(0.82, 1.09, 0.37, 0.24, 0.22, 0.1).mat(MAT.GLASS, 0x3a2226).box(0.82, 1.09, 0.424, 0.17, 0.14, 0.012);
    crows(g); trophy(g);
    // satcom puck and jammer mast
    g.mat(MAT.FLAT, 0x8a8973).cyl(0.42, 0.88, -1.12, 0.13, 0.12, 0.12, 'y', 10).mat(MAT.PAINT, OLIVE_D).cyl(-0.6, 1.08, -2.58, 0.05, 0.05, 0.56, 'y', 8);
  } else {
    // blanked thermal viewer port, and the commander's flex-mounted fifty
    g.mat(MAT.PAINT, OLIVE_L).cyl(0.82, 0.84, 0.2, 0.25, 0.24, 0.05, 'y', 14);
    g.mat(MAT.METAL, STEEL).box(-0.62, 1.02, -0.02, 0.1, 0.2, 0.1); g.push(-0.62, 1.16, 0.08, -0.05); mg(g, 1.45, 0.022); g.pop();
    g.mat(MAT.PAINT, OLIVE_L).box(-0.82, 1.13, 0.02, 0.2, 0.2, 0.3, { bevel: 0.02 });
    // camouflage net lashed on the bustle roof
    g.mat(MAT.FABRIC, 0x5f5c41).cyl(0.55, 0.95, -2.2, 0.14, 0.14, 1.2, 'x', 8).mat(MAT.FABRIC, 0x8b8262); for (const x of [0.2, 0.9]) g.cyl(x, 0.95, -2.2, 0.148, 0.148, 0.05, 'x', 8, false);
  }
  const sign = sep ? '21A' : '43C', side = sep ? 1.795 : 1.8;
  plate(g, side, 0.42, -2.1, Math.PI / 2 + 0.05, sign); plate(g, -side, 0.42, -2.1, -Math.PI / 2 - 0.05, sign);
  plate(g, -0.95, 0.45, -3.31, Math.PI, sign);
  return g;
}

// ---------- 120 mm ----------
const MUZZLE = 4.65;
function buildGun(): Geo {
  const g = new Geo();
  // gun shield filling the slot between the cheeks; pivot is the trunnion
  g.mat(MAT.PAINT, OLIVE).profile([[-0.05, -0.26], [0.72, -0.24], [0.88, -0.08], [0.74, 0.24], [0.2, 0.36], [-0.05, 0.36]], 0, 0.82);
  g.mat(MAT.PAINT, OLIVE_D).cyl(0, 0, 0.94, 0.2, 0.165, 0.26, 'z', 14).mat(MAT.FLAT, DARK); disc(g, -0.29, 0.02, 0.862, 0.04);   // coax port on the right
  // thermal sleeve in sections, fume extractor, muzzle collar and reference sensor
  g.mat(MAT.PAINT, OLIVE_D).cyl(0, 0, 1.68, 0.118, 0.11, 1.3, 'z', 14, false);
  g.mat(MAT.PAINT, OLIVE).cyl(0, 0, 2.36, 0.11, 0.155, 0.08, 'z', 14, false).cyl(0, 0, 2.72, 0.155, 0.155, 0.64, 'z', 14, false).cyl(0, 0, 3.08, 0.155, 0.1, 0.08, 'z', 14, false);
  g.mat(MAT.PAINT, OLIVE_D).cyl(0, 0, 3.8, 0.1, 0.09, 1.4, 'z', 14, false);
  g.mat(MAT.METAL, STEEL); for (const z of [1.5, 2.02, 3.55, 4.02]) g.cyl(0, 0, z, 0.121, 0.121, 0.03, 'z', 12, false);
  g.cyl(0, 0, MUZZLE - 0.09, 0.1, 0.1, 0.18, 'z', 14).box(0, 0.12, MUZZLE - 0.12, 0.07, 0.07, 0.14);
  g.mat(MAT.FLAT, 0x070707); disc(g, 0, 0, MUZZLE + 0.003, 0.062, 12);
  return g;
}

const build = (sep: boolean) => (r: () => number): Model => ({
  parts: [
    { name: 'hull', geo: buildHull(sep) },
    { name: 'turret', geo: buildTurret(sep, r), pivot: [0, 1.62, 0.25], parent: 'hull' },
    { name: 'gun', geo: buildGun(), pivot: [0, 0.35, 0.95], parent: 'turret' },
  ],
  muzzles: [{ part: 'gun', at: [0, 0, MUZZLE] }, { part: 'turret', at: sep ? [-0.62, 1.3, 1.0] : [-0.62, 1.2, 1.45] }],
  exhaust: [0, 1.25, -4.0],
});

export const models: Record<string, (r: () => number) => Model> = { abrams: build(true), m1a1: build(false) };
