// Civic buildings: a bluestone parish church, a weatherboard cricket pavilion with its scorer's box, and a suburban power substation.
import { Geo, MAT, type BuildingModel, type Rand } from '../render/kit';

type V = [number, number, number];
type P2 = [number, number];
type Size = { w: number; d: number; h: number };
const PI = Math.PI;
const pick = <T,>(r: Rand, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Box from its minimum and maximum corners. */
const span = (g: Geo, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  g.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));

/** An outline drawn in X and Y, given thickness from z0 to z1. */
const extrude = (g: Geo, pts: P2[], z0: number, z1: number) => g.push(0, 0, (z0 + z1) / 2, 0, PI / 2, 0).profile(pts, 0, Math.abs(z1 - z0)).pop();

/** Convex roof sheet with thickness. Points run counter-clockwise from outside, eave first, so courses and ribs follow the fall. */
function sheet(g: Geo, pts: V[], t: number, m: number, c: number, under: number, uc: number) {
  const a = pts[0], u = unit(sub(pts[1], a)), n = unit(cross(sub(pts[1], a), sub(pts[2], a))), v = cross(n, u);
  const uv = (p: V): P2 => { const q = sub(p, a); return [dot(q, u) + a[0] + a[2], dot(q, v)]; };
  const low = pts.map((p): V => [p[0] - n[0] * t, p[1] - n[1] * t, p[2] - n[2] * t]);
  g.mat(m, c);
  for (let i = 1; i < pts.length - 1; i++) g.tri(pts[0], pts[i], pts[i + 1], undefined, undefined, undefined, uv(pts[0]), uv(pts[i]), uv(pts[i + 1]));
  g.mat(under, uc);
  for (let i = 1; i < pts.length - 1; i++) g.tri(low[0], low[i + 1], low[i]);
  g.mat(m, c);
  for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; g.quad(low[i], low[j], pts[j], pts[i]); }
}

/** Thin round bar between two points. */
function rod(g: Geo, a: V, b: V, r: number, seg = 4) {
  const d = unit(sub(b, a)), s = unit(Math.abs(d[1]) > 0.9 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0])), t = cross(d, s);
  const at = (p: V, i: number): V => { const k = (i / seg) * PI * 2 + PI / 4, c = Math.cos(k) * r, q = Math.sin(k) * r; return [p[0] + s[0] * c + t[0] * q, p[1] + s[1] * c + t[1] * q, p[2] + s[2] * c + t[2] * q]; };
  for (let i = 0; i < seg; i++) g.quad(at(a, i), at(a, i + 1), at(b, i + 1), at(b, i));
}
/** Flat bar seen from both sides of the plane whose normal is n. */
function strap(g: Geo, a: V, b: V, n: V, w: number) {
  const k = unit(cross(n, sub(b, a))), p = (q: V, f: number): V => [q[0] + k[0] * w * f, q[1] + k[1] * w * f, q[2] + k[2] * w * f];
  const A = p(a, -1), B = p(b, -1), C = p(b, 1), D = p(a, 1); g.quad(A, B, C, D).quad(D, C, B, A);
}
/** Hanging conductor. */
function wire(g: Geo, a: V, b: V, sag: number, n = 4, r = 0.022) {
  const at = (k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k];
  for (let i = 0; i < n; i++) rod(g, at(i / n), at((i + 1) / n), r, 3);
}
/** Turned shape standing on y: [radius, height] pairs from the bottom up. */
function turned(g: Geo, x: number, y: number, z: number, pts: P2[], seg = 8) {
  g.push(x, y, z);
  const at = (p: P2, i: number): V => { const a = (i / seg) * PI * 2; return [Math.sin(a) * p[0], p[1], Math.cos(a) * p[0]]; };
  for (let k = 0; k < pts.length - 1; k++) for (let i = 0; i < seg; i++) {
    const a = pts[k], b = pts[k + 1];
    if (b[0] < 1e-4) g.tri(at(a, i), at(a, i + 1), at(b, i)); else if (a[0] < 1e-4) g.tri(at(a, i), at(b, i + 1), at(b, i)); else g.quad(at(a, i), at(a, i + 1), at(b, i + 1), at(b, i));
  }
  g.pop();
}

/** Raised moulding between two matching outlines (counter-clockwise), standing proud of the wall at z = 0. */
function surround(g: Geo, inner: P2[], outer: P2[], proud: number) {
  for (let i = 0; i < inner.length; i++) {
    const j = (i + 1) % inner.length, a = inner[i], b = inner[j], c = outer[j], d = outer[i];
    g.quad([d[0], d[1], proud], [c[0], c[1], proud], [b[0], b[1], proud], [a[0], a[1], proud]);
    g.quad([a[0], a[1], proud], [b[0], b[1], proud], [b[0], b[1], 0], [a[0], a[1], 0]);
    g.quad([d[0], d[1], 0], [c[0], c[1], 0], [c[0], c[1], proud], [d[0], d[1], proud]);
  }
}
const pane = (g: Geo, pts: P2[], z: number) => { for (let i = 1; i < pts.length - 1; i++) g.tri([pts[0][0], pts[0][1], z], [pts[i][0], pts[i][1], z], [pts[i + 1][0], pts[i + 1][1], z]); };
const strip = (g: Geo, x0: number, y0: number, x1: number, y1: number, z: number) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
/** Equilateral pointed arch, sill at y = 0. t grows it outward for the stone dressing. */
function arch(w: number, h: number, t = 0): P2[] {
  const hs = h - w * 0.866, R = w + t, c = R * 0.866, s = R * 0.5, top = Math.sqrt(R * R - (w * w) / 4);
  return [[-w / 2 - t, -t], [w / 2 + t, -t], [w / 2 + t, hs], [-w / 2 + c, hs + s], [0, hs + top], [w / 2 - c, hs + s], [-w / 2 - t, hs]];
}
const rect = (w: number, h: number, t = 0): P2[] => [[-w / 2 - t, -t], [w / 2 + t, -t], [w / 2 + t, h + t], [-w / 2 - t, h + t]];

// 3 x 5 letters, one row per digit (bits 4 2 1), top row first.
const FONT: Record<string, string> = {
  A: '25755', C: '34443', D: '65556', E: '74647', G: '34553', H: '55755', I: '72227', K: '55655', L: '44447', M: '57755', N: '65555', O: '75557', R: '65655', S: '34216', T: '72222', V: '55552', W: '55775', B: '65656',
  '0': '75557', '1': '26227', '2': '71747', '3': '71717', '4': '55711', '5': '74717', '6': '74757', '7': '71122', '8': '75757', '9': '75717', '.': '00002', ' ': '00000',
};
/** Flat painted lettering facing +Z, centred on x, baseline at y. */
function letters(g: Geo, s: string, x: number, y: number, z: number, h: number) {
  const p = h / 5, W = s.length * 4 * p - p; let cx = x - W / 2;
  for (const ch of s) {
    const f = FONT[ch] ?? FONT[' '];
    // join runs down each column where possible: fewer triangles than single pixels
    for (let c = 0; c < 3; c++) for (let row = 0; row < 5;) {
      if (!((+f[row] >> (2 - c)) & 1)) { row++; continue; }
      let e = row; while (e < 5 && ((+f[e] >> (2 - c)) & 1)) e++;
      strip(g, cx + c * p, y + (5 - e) * p, cx + (c + 1) * p, y + (5 - row) * p, z); row = e;
    }
    cx += 4 * p;
  }
}
/** Stretch to the plot if a map asks for something other than the usual size. */
function fit(m: BuildingModel, s: Size, w: number, d: number, h: number): BuildingModel {
  const k: V = [s.w / w, s.h / h, s.d / d]; if (k.every(v => Math.abs(v - 1) < 1e-3)) return m;
  const { pos, nor } = m.geo;
  for (let i = 0; i < pos.length; i += 3) {
    for (let a = 0; a < 3; a++) pos[i + a] *= k[a];
    const n = unit([nor[i] / k[0], nor[i + 1] / k[1], nor[i + 2] / k[2]]); nor[i] = n[0]; nor[i + 1] = n[1]; nor[i + 2] = n[2];
  }
  for (const q of m.windows) { q[0] *= k[0]; q[1] *= k[1]; q[2] *= k[2]; }
  return m;
}

// ------------------------------------------------------------------------------------------------ church
function church(s: Size, r: Rand): BuildingModel {
  const g = new Geo(), T = r() < 0.5 ? 1 : -1;                                   // which side of the front the tower stands
  const stone = pick(r, [0x646b70, 0x5d666d, 0x6d6f6e]), dark = 0x50575c, dress = pick(r, [0xcbbd9c, 0xd2c7ad, 0xbfae8a]);
  const slate = pick(r, [0x47505a, 0x4d4f58, 0x414b50]), door = pick(r, [0x7a2a24, 0x2f4a3c, 0x5a3b24]), spire = r() < 0.7;
  const weathered = 0x969182, lead = 0x3b4044, plaster = 0xd9d0bd, wood = 0x6b4a30, windows: BuildingModel['windows'] = [];
  const X = 4.95, EAVE = 4.4, RIDGE = 9.7, WT = 0.42, Z0 = -7.6, Z1 = 8.2, CX = 3.4, CZ = -11, CE = 3.9, CR = 7.4;
  const glassTints = [0x55707c, 0x5f6f66, 0x6d6473];

  const lancet = (x: number, y: number, z: number, yaw: number, w: number, h: number, louvre = false) => {
    g.push(x, y, z, 0, yaw, 0).mat(MAT.CONCRETE, dress); surround(g, arch(w, h), arch(w, h, 0.15), 0.1);
    if (louvre) {
      g.mat(MAT.TIMBER, 0x2e2a26); pane(g, arch(w, h), 0.01); g.mat(MAT.TIMBER, 0x7a7466);
      for (let k = 0; k < 5; k++) { const y0 = 0.05 + k * (h - w * 0.6) / 5; g.quad([-w / 2, y0, 0.09], [w / 2, y0, 0.09], [w / 2, y0 + 0.2, 0.02], [-w / 2, y0 + 0.2, 0.02]); }
    } else {
      g.mat(MAT.WINDOW, pick(r, glassTints)); pane(g, arch(w, h), 0.03); g.mat(MAT.PMETAL, lead); strip(g, -0.015, 0, 0.015, h - 0.03, 0.045);
      for (let k = 1; k < 4; k++) { const q = (h - w * 0.8) * k / 3; strip(g, -w / 2, q - 0.015, w / 2, q + 0.015, 0.045); }
    }
    g.pop();
  };
  /** Stepped buttress leaning on a wall whose face is at local z = 0. */
  const buttress = (x: number, z: number, yaw: number, h: number, w = 0.6, out = 0.55) => {
    g.push(x, 0, z, 0, yaw, 0).mat(MAT.BLUESTONE, dark).profile([[-0.1, -1], [out, -1], [out, h * 0.5], [out * 0.6, h * 0.62], [out * 0.6, h * 0.84], [0, h], [-0.1, h]], 0, w);
    g.mat(MAT.CONCRETE, weathered); const cap = (z0: number, y0: number, z1: number, y1: number) => { const e = w / 2 + 0.04; g.quad([-e, y0 + 0.03, z0 + 0.03], [e, y0 + 0.03, z0 + 0.03], [e, y1 + 0.03, z1], [-e, y1 + 0.03, z1]).quad([-e, y0 - 0.09, z0 + 0.03], [e, y0 - 0.09, z0 + 0.03], [e, y0 + 0.03, z0 + 0.03], [-e, y0 + 0.03, z0 + 0.03]); };
    cap(out, h * 0.5, out * 0.6, h * 0.62); cap(out * 0.6, h * 0.84, 0, h); g.pop();
  };
  /** Gable wall across X with sloping stone coping. */
  const gable = (hw: number, eave: number, ridge: number, z0: number, z1: number) => {
    const up = 0.28; g.mat(MAT.BLUESTONE, stone); extrude(g, [[-hw, 0], [hw, 0], [hw, eave + up], [0, ridge + up], [-hw, eave + up]], z0, z1);
    g.mat(MAT.CONCRETE, dress); const a = z0 - 0.07, b = z1 + 0.07;
    for (const q of [1, -1]) extrude(g, [[q * (hw + 0.12), eave + up - 0.14], [q * (hw + 0.12), eave + up + 0.06], [0, ridge + up + 0.18], [0, ridge + up - 0.02]], a, b);
    for (const q of [1, -1]) span(g, q * (hw - 0.25), eave - 0.15, a, q * (hw + 0.2), eave + up, b);   // kneelers
  };
  const crossOn = (y: number, z: number, x: number, k: number) => { g.mat(MAT.CONCRETE, dress); g.box(x, y + 0.5 * k, z, 0.14 * k, k, 0.14 * k); g.box(x, y + 0.66 * k, z, 0.6 * k, 0.14 * k, 0.14 * k); };

  // footings, floor, walls
  g.mat(MAT.BLUESTONE, dark); span(g, -X - 0.12, -1, Z0 - 0.1, X + 0.12, 0.35, Z1 + 0.12); span(g, -CX - 0.1, -1, CZ - 0.1, CX + 0.1, 0.34, Z0);
  g.mat(MAT.INTERIOR, 0x8a6f52); span(g, -X + WT, 0.35, Z0 + WT, X - WT, 0.42, Z1 - WT); g.mat(MAT.INTERIOR, 0x9a8f80); span(g, -CX + WT, 0.35, CZ + WT, CX - WT, 0.62, Z0 + WT);
  for (const q of [1, -1]) {
    g.mat(MAT.BLUESTONE, stone); span(g, q * X, 0.3, Z0, q * (X - WT), EAVE, Z1 - WT); span(g, q * CX, 0.3, CZ + WT, q * (CX - WT), CE, Z0);
    g.mat(MAT.INTERIOR, plaster); const ix = q * (X - WT - 0.02), cx = q * (CX - WT - 0.02);
    const lin = (x: number, z0: number, z1: number, y0: number, y1: number) => { if (q > 0) g.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]); else g.quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]); };
    lin(ix, Z0 + WT, Z1 - WT, 0.42, EAVE); lin(cx, CZ + WT, Z0, 0.62, CE);
    g.mat(MAT.CONCRETE, dress); span(g, q * (X + 0.06), 1.12, Z0, q * X, 1.27, Z1);                    // string course under the sills
  }
  gable(X, EAVE, RIDGE, Z1 - WT, Z1); gable(CX, CE, CR, CZ, CZ + WT);
  // chancel arch wall, open in the middle
  g.mat(MAT.BLUESTONE, stone); extrude(g, [[-X, 0.3], [-2, 0.3], [-2, 3.4], [-1.2, 4.9], [0, 5.8], [1.2, 4.9], [2, 3.4], [2, 0.3], [X, 0.3], [X, EAVE + 0.28], [0, RIDGE + 0.28], [-X, EAVE + 0.28]], Z0, Z0 + WT);
  g.mat(MAT.CONCRETE, dress); for (const q of [1, -1]) extrude(g, [[q * (X + 0.12), EAVE + 0.14], [q * (X + 0.12), EAVE + 0.34], [0, RIDGE + 0.46], [0, RIDGE + 0.26]], Z0 - 0.07, Z0 + WT + 0.07);

  // slate roofs, lead ridge, gutters
  const slopes = (hw: number, eave: number, ridge: number, z0: number, z1: number) => {
    const k = (ridge - eave) / hw, o = 0.3, ex = hw + o, ey = eave - o * k + 0.05;
    sheet(g, [[ex, ey, z1], [ex, ey, z0], [0, ridge + 0.05, z0], [0, ridge + 0.05, z1]], 0.14, MAT.TILE, slate, MAT.TIMBER, wood);
    sheet(g, [[-ex, ey, z0], [-ex, ey, z1], [0, ridge + 0.05, z1], [0, ridge + 0.05, z0]], 0.14, MAT.TILE, slate, MAT.TIMBER, wood);
    g.mat(MAT.PMETAL, lead).box(0, ridge + 0.06, (z0 + z1) / 2, 0.26, 0.14, z1 - z0);
    for (const q of [1, -1]) g.mat(MAT.PMETAL, 0x6b2f28).box(q * (ex + 0.04), ey - 0.04, (z0 + z1) / 2, 0.15, 0.13, z1 - z0);
  };
  slopes(X, EAVE, RIDGE, Z0 + WT, Z1 - WT); slopes(CX, CE, CR, CZ + WT, Z0);
  g.mat(MAT.PMETAL, 0x6b2f28); for (const q of [1, -1]) g.cyl(q * (X + 0.1), 2, Z0 + 0.7, 0.06, 0.06, 4, 'y', 5, false);
  // sarked roof carried on open trusses, seen when the slates come off
  g.mat(MAT.TIMBER, wood); for (let i = 0; i < 4; i++) { const z = -5.45 + i * 3.75, hw = X - WT; g.box(0, EAVE + 1.7, z, 5.6, 0.2, 0.18).box(0, EAVE + 3.1, z, 0.18, 2.8, 0.18); for (const q of [1, -1]) rod(g, [q * hw, EAVE - 0.1, z], [0, RIDGE - 0.6, z], 0.16); }

  // nave windows and buttresses
  const bays = [-5.45, -1.75, 1.95, 5.65];
  for (const q of [1, -1]) {
    bays.forEach((z, i) => { if (q === T && i === 3) lancet(q * X, 1.35, z, q * PI / 2, 0.62, 2.75); else for (const o of [-0.52, 0.52]) lancet(q * X, 1.35, z + o, q * PI / 2, 0.62, 2.6); if (i < 3) windows.push([q * X, 1.4, z, q * PI / 2]); });
    for (const z of [-7.25, -3.6, 0.1, 3.8]) buttress(q * X, z, q * PI / 2, 4);
    if (q !== T) buttress(q * X, 7.85, q * PI / 2, 4);
  }
  buttress(-T * 4.6, Z1, 0, 4.1); buttress(3.05, CZ, PI, 3.6, 0.6, 0.45); buttress(-3.05, CZ, PI, 3.6, 0.6, 0.45);
  // west window over the porch, vent above it; triple lancet behind the altar
  lancet(0, 4.75, Z1, 0, 0.72, 3.1); for (const o of [-1.08, 1.08]) lancet(o, 4.75, Z1, 0, 0.62, 2.2); windows.push([0, 4.8, Z1, 0]);
  lancet(0, 2, CZ, PI, 0.72, 3.4); for (const o of [-1.1, 1.1]) lancet(o, 2, CZ, PI, 0.62, 2.7); windows.push([0, 2.05, CZ, PI]);
  g.push(0, 8.45, Z1).mat(MAT.CONCRETE, dress); { const c = (R: number): P2[] => Array.from({ length: 8 }, (_, i): P2 => [Math.cos(i * PI / 4) * R, Math.sin(i * PI / 4) * R]); surround(g, c(0.24), c(0.38), 0.1); g.mat(MAT.WINDOW, 0x6d6473); pane(g, c(0.24), 0.03); } g.pop();
  crossOn(RIDGE + 0.4, Z1 - WT / 2, 0, 1); crossOn(CR + 0.4, CZ + WT / 2, 0, 0.9);

  // porch
  { const PX = 1.75, PZ = 10.75, PE = 2.35, PR = 4.15; g.mat(MAT.BLUESTONE, dark); span(g, -PX - 0.05, -1, Z1, PX + 0.05, 0.3, PZ + 0.05); g.mat(MAT.BLUESTONE, stone);
    for (const q of [1, -1]) span(g, q * PX, 0.2, Z1, q * (PX - 0.35), PE, PZ);
    extrude(g, [[-PX, 0.3], [-0.85, 0.3], [-0.85, 1.75], [-0.52, 2.45], [0, 2.95], [0.52, 2.45], [0.85, 1.75], [0.85, 0.3], [PX, 0.3], [PX, PE + 0.2], [0, PR + 0.2], [-PX, PE + 0.2]], PZ - 0.35, PZ);
    g.mat(MAT.CONCRETE, dress); for (const q of [1, -1]) extrude(g, [[q * (PX + 0.1), PE + 0.06], [q * (PX + 0.1), PE + 0.24], [0, PR + 0.36], [0, PR + 0.18]], PZ - 0.42, PZ + 0.07);
    g.push(0, 0.3, PZ); surround(g, [[-0.85, 0], [0.85, 0], [0.85, 1.45], [0.52, 2.15], [0, 2.65], [-0.52, 2.15], [-0.85, 1.45]], [[-1.02, -0.02], [1.02, -0.02], [1.02, 1.48], [0.64, 2.28], [0, 2.87], [-0.64, 2.28], [-1.02, 1.48]], 0.08); g.pop();
    slopes(PX, PE, PR, Z1 - 0.02, PZ - 0.35); crossOn(PR + 0.3, PZ - 0.18, 0, 0.6);
    g.push(0, 0.3, Z1).mat(MAT.CONCRETE, dress); surround(g, arch(1.5, 2.6), arch(1.5, 2.6, 0.14), 0.12); g.mat(MAT.TIMBER, door); pane(g, arch(1.5, 2.6), 0.05); g.mat(MAT.PMETAL, 0x222426); strip(g, -0.02, 0, 0.02, 2.58, 0.07); for (const y of [0.45, 1.4]) for (const q of [-0.4, 0.4]) strip(g, q - 0.3, y, q + 0.3, y + 0.07, 0.07); g.pop();
    g.mat(MAT.BLUESTONE, 0x7b8082); span(g, -1.2, -0.3, PZ, 1.2, 0.15, 11.15);
  }

  // bell tower
  { const w = 3.4, tx = T * 3.8, tz = 9.3, a = w / 2, top = spire ? 8.6 : 9.7, x0 = tx - a, x1 = tx + a, z0 = tz - a, z1 = tz + a, t = 0.4;
    g.mat(MAT.BLUESTONE, dark); span(g, x0 - 0.12, -1, z0, x1 + 0.12, 0.45, z1 + 0.12);
    g.mat(MAT.BLUESTONE, stone); span(g, x0, 0.4, z0, x0 + t, top, z1); span(g, x1 - t, 0.4, z0, x1, top, z1); span(g, x0 + t, 0.4, z0, x1 - t, top, z0 + t); span(g, x0 + t, 0.4, z1 - t, x1 - t, top, z1);
    g.mat(MAT.INTERIOR, 0x7a5f45); span(g, x0 + t, 0.4, z0 + t, x1 - t, 0.5, z1 - t); span(g, x0 + t, 5.4, z0 + t, x1 - t, 5.55, z1 - t);
    g.mat(MAT.CONCRETE, dress); for (const y of [3.7, 6.1]) { const e = 0.09; span(g, x0 - e, y, z0 - e, x1 + e, y + 0.18, z1 + e); }
    for (let k = 0; k < 9; k++) { const L = k % 2 ? 0.55 : 0.32, M = k % 2 ? 0.32 : 0.55, y = 0.78 + k * 0.88; for (const [cx, cz, sx, sz] of [[x0, z1, 1, -1], [x1, z1, -1, -1], [T > 0 ? x1 : x0, z0, T > 0 ? -1 : 1, 1]]) span(g, cx - sx * 0.035, y, cz - sz * 0.035, cx + sx * L, y + 0.36, cz + sz * M); }
    const faces: [number, number, number][] = [[tx, z1, 0], [x1, tz, PI / 2], [tx, z0, PI], [x0, tz, -PI / 2]];
    for (const [fx, fz, yaw] of faces) { const c = Math.cos(yaw), q = Math.sin(yaw); for (const o of [-0.5, 0.5]) lancet(fx + o * c, 6.55, fz - o * q, yaw, 0.6, 1.65, true); }
    const out = T * PI / 2, ox = T > 0 ? x1 : x0; lancet(tx, 4.15, z1, 0, 0.5, 1.6); lancet(tx, 1.3, z1, 0, 0.5, 1.9); lancet(ox, 1.3, tz, out, 0.5, 1.9); lancet(ox, 4.15, tz, out, 0.5, 1.6);
    windows.push([tx, 6.6, z1, 0], [ox, 6.6, tz, out], [T > 0 ? x0 : x1, 6.6, tz, -out]);
    // the bell on its headstock
    g.mat(MAT.TIMBER, wood).box(tx, 7.75, tz, 2.5, 0.22, 0.22).mat(MAT.PMETAL, 0x9a7434); turned(g, tx, 6.7, tz, [[0, 0.1], [0.5, 0], [0.4, 0.22], [0.3, 0.6], [0.24, 0.85], [0, 0.95]], 6);
    if (spire) {
      const e = a + 0.32, b = top - 0.1, tip = 12.6, m = 1.05, my = 10;                                                   // splayed foot, then steep
      g.mat(MAT.CONCRETE, dress); span(g, x0 - 0.12, top - 0.2, z0 - 0.12, x1 + 0.12, top, z1 + 0.12);
      for (let i = 0; i < 4; i++) { g.push(tx, 0, tz, 0, i * PI / 2, 0); sheet(g, [[-e, b, e], [e, b, e], [m, my, m], [-m, my, m]], 0.1, MAT.TILE, slate, MAT.TIMBER, wood); sheet(g, [[-m, my, m], [m, my, m], [0, tip, 0]], 0.08, MAT.TILE, slate, MAT.TIMBER, wood); g.mat(MAT.PMETAL, lead); rod(g, [e, b + 0.02, e], [m, my + 0.02, m], 0.06, 3); rod(g, [m, my + 0.02, m], [0, tip, 0], 0.05, 3); g.pop(); }
      g.mat(MAT.PMETAL, 0x2b2d2f); rod(g, [tx, tip - 0.2, tz], [tx, tip + 0.95, tz], 0.035); g.box(tx, tip + 0.62, tz, 0.5, 0.06, 0.06); g.mat(MAT.PMETAL, 0xb08d3c).sphere(tx, tip + 0.1, tz, 0.11, 0.11, 0.11, 6, 4);
    } else {
      g.mat(MAT.CONCRETE, dress); span(g, x0 - 0.12, top, z0 - 0.12, x1 + 0.12, top + 0.2, z1 + 0.12);
      for (let i = 0; i < 4; i++) { g.push(tx, top + 0.2, tz, 0, i * PI / 2, 0).mat(MAT.BLUESTONE, stone).box(0, 0.25, a - 0.13, w, 0.5, 0.26); for (const o of [-1.45, -0.48, 0.48]) { g.mat(MAT.CONCRETE, dress).box(o, 0.8, a - 0.13, 0.52, 0.6, 0.3); } sheet(g, [[-1.4, 0.25, 1.4], [1.4, 0.25, 1.4], [0, 1.7, 0]], 0.08, MAT.TILE, slate, MAT.TIMBER, wood); g.pop(); }
      g.mat(MAT.PMETAL, 0x2b2d2f); rod(g, [tx, top + 1.7, tz], [tx, top + 2.9, tz], 0.035); g.box(tx, top + 2.55, tz, 0.5, 0.06, 0.06);
    }
  }

  // vestry in one back corner, rainwater tank in the other
  { const q = -T, x0 = CX, x1 = 5.35, z0 = -10.7; g.mat(MAT.BLUESTONE, dark); span(g, q * x0, -1, z0 - 0.05, q * (x1 + 0.05), 0.3, Z0); g.mat(MAT.BLUESTONE, stone);
    span(g, q * (x1 - 0.35), 0.3, z0, q * x1, 2.3, Z0); extrude(g, [[q * x0, 0.3], [q * x1, 0.3], [q * x1, 2.3], [q * x0, 3.4]], z0, z0 + 0.35);
    g.mat(MAT.INTERIOR, 0x8a6f52); span(g, q * x0, 0.3, z0 + 0.35, q * (x1 - 0.35), 0.38, Z0);
    const e: V[] = [[q * (x1 + 0.25), 2.24, Z0], [q * (x1 + 0.25), 2.24, z0 - 0.2], [q * x0, 3.5, z0 - 0.2], [q * x0, 3.5, Z0]]; sheet(g, q > 0 ? e : [e[1], e[0], e[3], e[2]], 0.12, MAT.TILE, slate, MAT.TIMBER, wood);
    g.push(q * x1, 0.3, -8.5, 0, q * PI / 2, 0).mat(MAT.TIMBER, door); strip(g, -0.42, 0, 0.42, 1.8, 0.03); g.mat(MAT.CONCRETE, dress); surround(g, rect(0.84, 1.8), rect(0.84, 1.8, 0.1), 0.08); g.pop(); lancet(q * x1, 1.05, -9.8, q * PI / 2, 0.45, 1.1); lancet(q * 4.35, 1.1, z0, PI, 0.45, 1.3); windows.push([q * x1, 1.1, -9.8, q * PI / 2]);
    g.mat(MAT.BLUESTONE, dark).cyl(T * 4.45, -0.25, -9.4, 0.98, 0.98, 1.5, 'y', 12).mat(MAT.CORRUGATED, 0x9aa19f).cyl(T * 4.45, 1.55, -9.4, 0.9, 0.9, 2.1, 'y', 14, false).cyl(T * 4.45, 2.68, -9.4, 0.92, 0.1, 0.18, 'y', 14); g.mat(MAT.PMETAL, 0x6b2f28); rod(g, [T * 4.5, 2.7, -9.1], [T * 4.9, 3.6, Z0 - 0.1], 0.05);
  }

  // furnishings: pews, altar, pulpit, font by the door, honour boards
  g.mat(MAT.TIMBER, wood); for (let i = 0; i < 7; i++) for (const q of [1, -1]) { const z = -4.2 + i * 1.35; g.box(q * 2.35, 0.86, z, 3, 0.08, 0.42).box(q * 2.35, 1.05, z + 0.24, 3, 0.75, 0.07); }
  g.mat(MAT.TIMBER, 0x7d5a3a).box(0, 1.1, -9.7, 2, 0.95, 0.75).mat(MAT.INTERIOR, 0xe6e0d0).box(0, 1.6, -9.7, 2.1, 0.05, 0.85).mat(MAT.TIMBER, wood).box(-T * 3, 1.3, -6.3, 0.9, 1.7, 0.9);
  g.mat(MAT.CONCRETE, dress); turned(g, -T * 3.2, 0.42, 6.6, [[0.4, 0], [0.2, 0.2], [0.2, 0.6], [0.45, 0.85], [0.45, 1.05], [0, 1]], 6);
  g.mat(MAT.TIMBER, 0x4a2d1c).box(-T * 4.48, 2.5, 3.8, 0.08, 1.4, 1).mat(MAT.SIGN, 0xc9a85a).box(-T * 4.43, 2.5, 3.8, 0.03, 1.15, 0.75);

  // front corner: dated foundation stone, notice board, and the parish war memorial
  { const q = -T, year = String(1856 + Math.floor(r() * 38)); g.push(T * 3.8, 0.46, 11).mat(MAT.CONCRETE, dress).box(0, 0.32, 0, 1.15, 0.6, 0.12); g.mat(MAT.SIGN, 0x3d3a34); letters(g, year, 0, 0.2, 0.07, 0.24); g.pop();
    g.push(q * 4.3, 0, 9.9).mat(MAT.BLUESTONE, 0x7b8082).box(0, -0.35, 0, 1.5, 1.3, 1.5).box(0, 0.4, 0, 1.05, 0.24, 1.05).mat(MAT.CONCRETE, 0xa9a59b).box(0, 0.92, 0, 0.68, 0.82, 0.68).box(0, 2.15, 0, 0.42, 1.7, 0.42, { taper: [0.7, 0.7] }).box(0, 3.1, 0, 0.29, 0.22, 0.29, { taper: [0.05, 0.05] });
    g.mat(MAT.SIGN, 0xb99a4e).box(0, 0.95, 0.345, 0.46, 0.5, 0.02).mat(MAT.SIGN, 0xa8332a).cyl(0, 0.6, 0.46, 0.17, 0.17, 0.07, 'z', 8); g.pop();
    g.push(q * 2.3, 0, 10.5).mat(MAT.TIMBER, 0xe4ddca); for (const o of [-0.5, 0.5]) g.box(o, 0.35, 0, 0.09, 2.7, 0.09); g.mat(MAT.TIMBER, door).box(0, 1.25, 0, 0.95, 0.75, 0.07); g.mat(MAT.SIGN, 0xe8e2cf); strip(g, -0.4, 0.95, 0.4, 1.55, 0.045); g.mat(MAT.SIGN, 0x3d3a34); strip(g, -0.3, 1.38, 0.3, 1.48, 0.055); strip(g, -0.34, 1.2, 0.2, 1.25, 0.055); strip(g, -0.34, 1.08, 0.3, 1.13, 0.055); g.pop();
  }
  return fit({ geo: g, windows }, s, 11, 22, 12);
}

// ------------------------------------------------------------------------------------------------ cricket pavilion
function pavilion(s: Size, r: Rand): BuildingModel {
  const g = new Geo(), T = r() < 0.5 ? 1 : -1;                                   // end that carries the scorer's box
  const wall = pick(r, [0xe6dcc0, 0xe9e6dc, 0xd9d9b8, 0xc4d0cc]), trim = pick(r, [0x2f5140, 0x6b2a2a, 0x2f4560]), iron = pick(r, [0xa2a8a8, 0x8a3b30, 0x4d6a55]);
  const white = 0xf0eee6, wood = 0x9a7a54, windows: BuildingModel['windows'] = [];
  const F = 0.5, X = 8.7, ZB = -4.3, ZF = 1.4, ZV = 4.3, H = 3.5, WT = 0.25;
  const sash = (x: number, y: number, z: number, yaw: number, w: number, h: number, fire = true) => {
    g.push(x, y, z, 0, yaw, 0).mat(MAT.TIMBER, white); surround(g, rect(w, h), rect(w, h, 0.11), 0.07); g.mat(MAT.WINDOW, 0x5b7078); pane(g, rect(w, h), 0.03); g.mat(MAT.TIMBER, white); strip(g, -w / 2, h / 2 - 0.03, w / 2, h / 2 + 0.03, 0.05); strip(g, -0.02, h / 2, 0.02, h, 0.05); g.pop();
    if (fire) windows.push([x, y + 0.05, z, yaw]);
  };
  const doorway = (x: number, z: number, yaw: number) => { g.push(x, F, z, 0, yaw, 0).mat(MAT.TIMBER, white); surround(g, rect(1.5, 2.2), rect(1.5, 2.2, 0.11), 0.07); g.mat(MAT.TIMBER, trim); pane(g, rect(1.5, 2.2), 0.03); g.mat(MAT.TIMBER, white); strip(g, -0.015, 0, 0.015, 2.2, 0.045); g.mat(MAT.WINDOW, 0x5b7078); for (const o of [-0.38, 0.38]) strip(g, o - 0.24, 1.15, o + 0.24, 1.95, 0.05); g.pop(); };

  // brick base and stumps, floors
  g.mat(MAT.BRICK, 0x8a4a38); span(g, -X, -1, ZB, X, F - 0.06, ZF); for (let i = 0; i < 8; i++) g.box(-8.4 + i * 2.4, -0.3, ZV - 0.2, 0.32, 1.4, 0.32);
  g.mat(MAT.INTERIOR, wood); span(g, -X + WT, F - 0.06, ZB + WT, X - WT, F + 0.02, ZF - WT); g.mat(MAT.TIMBER, 0x8f8168); span(g, -X + 0.02, F - 0.12, ZF, X - 0.02, F, ZV); g.mat(MAT.TIMBER, trim); span(g, -X, F - 0.3, ZV, X, F - 0.02, ZV + 0.05);
  // weatherboard walls
  g.mat(MAT.WEATHERBOARD, wall); span(g, -X, F - 0.06, ZB, X, H, ZB + WT); span(g, -X, F - 0.06, ZF - WT, X, H, ZF); for (const q of [1, -1]) span(g, q * X, F - 0.06, ZB + WT, q * (X - WT), H, ZF - WT);
  g.mat(MAT.TIMBER, white); for (const q of [1, -1]) for (const z of [ZB, ZF]) g.box(q * X, 1.97, z, 0.16, 3.06, 0.16);
  // rooms: two change rooms either side of the club room
  g.mat(MAT.INTERIOR, 0xd8cfb8); for (const x of [-3.2, 3.2]) { span(g, x - 0.06, F, ZB + WT, x + 0.06, H, -1); span(g, x - 0.06, F, 0, x + 0.06, H, ZF - WT); span(g, x - 0.06, 2.6, -1, x + 0.06, H, 0); }
  g.mat(MAT.INTERIOR, 0xcfc7b4); span(g, -X + WT, H - 0.08, ZB + WT, X - WT, H, ZF - WT);
  g.mat(MAT.TIMBER, 0x6b4a30).box(0, F + 0.55, -2.9, 4.2, 1.1, 0.55).box(0, 2.6, ZB + 0.3, 2.6, 1.1, 0.06).mat(MAT.SIGN, 0xc9a85a).box(0, 2.6, ZB + 0.34, 2.3, 0.85, 0.03); g.mat(MAT.TIMBER, wood); for (const q of [1, -1]) { g.box(q * 8, F + 0.42, -1.5, 0.4, 0.08, 4.6).box(q * 8.35, 2, -1.5, 0.06, 0.14, 4.6); }

  // hipped iron roof with little gablets at each end, ridge vent and batsman's weathervane
  { const ex = X + 0.45, z0 = ZB - 0.42, z1 = ZF + 0.42, zm = (z0 + z1) / 2, e = H - 0.05, R = 5.5, k = (R - e) / ((z1 - z0) / 2), hy = 4.85, hz = (R - hy) / k, hx = ex - (hy - e) / k, U = MAT.TIMBER;
    sheet(g, [[-ex, e, z1], [ex, e, z1], [hx, hy, zm + hz], [-hx, hy, zm + hz]], 0.07, MAT.CORRUGATED, iron, U, white); sheet(g, [[-hx, hy, zm + hz], [hx, hy, zm + hz], [hx, R, zm], [-hx, R, zm]], 0.07, MAT.CORRUGATED, iron, U, white);
    sheet(g, [[ex, e, z0], [-ex, e, z0], [-hx, hy, zm - hz], [hx, hy, zm - hz]], 0.07, MAT.CORRUGATED, iron, U, white); sheet(g, [[hx, hy, zm - hz], [-hx, hy, zm - hz], [-hx, R, zm], [hx, R, zm]], 0.07, MAT.CORRUGATED, iron, U, white);
    sheet(g, [[ex, e, z1], [ex, e, z0], [hx, hy, zm - hz], [hx, hy, zm + hz]], 0.07, MAT.CORRUGATED, iron, U, white); sheet(g, [[-ex, e, z0], [-ex, e, z1], [-hx, hy, zm + hz], [-hx, hy, zm - hz]], 0.07, MAT.CORRUGATED, iron, U, white);
    g.mat(MAT.TIMBER, trim); g.tri([hx + 0.02, hy - 0.05, zm + hz], [hx + 0.02, hy - 0.05, zm - hz], [hx + 0.02, R, zm]).tri([-hx - 0.02, hy - 0.05, zm - hz], [-hx - 0.02, hy - 0.05, zm + hz], [-hx - 0.02, R, zm]);
    g.mat(MAT.PMETAL, iron).box(0, R, zm, hx * 2 + 0.1, 0.1, 0.28); for (const a of [1, -1]) for (const b of [1, -1]) rod(g, [a * ex, e + 0.02, b > 0 ? z1 : z0], [a * hx, hy + 0.02, zm + b * hz], 0.07);
    g.mat(MAT.PMETAL, white); span(g, -ex, e - 0.14, z0 - 0.12, ex, e + 0.01, z0); for (const q of [1, -1]) { g.box(q * (ex + 0.06), e - 0.06, zm, 0.12, 0.14, z1 - z0); g.cyl(q * (X + 0.08), 1.6, ZB - 0.1, 0.05, 0.05, 3.6, 'y', 5, false); }
    g.mat(MAT.TIMBER, white).box(0, R + 0.22, zm, 0.8, 0.6, 0.8); g.mat(MAT.TIMBER, trim); for (let i = 0; i < 4; i++) { g.push(0, R + 0.22, zm, 0, i * PI / 2, 0); for (const y of [-0.05, 0.1, 0.25]) strip(g, -0.28, y - 0.12, 0.28, y - 0.05, 0.415); g.pop(); sheet(g.push(0, R + 0.5, zm, 0, i * PI / 2, 0), [[-0.55, 0, 0.55], [0.55, 0, 0.55], [0, 0.5, 0]], 0.04, MAT.CORRUGATED, iron, U, white); g.pop(); }
    g.push(0, R + 0.95, zm, 0, 0.5 + r() * 2, 0).mat(MAT.PMETAL, 0x26282a); rod(g, [0, 0, 0], [0, 0.55, 0], 0.025); g.box(0, 0.55, 0, 1, 0.035, 0.03).box(0.5, 0.55, 0, 0.12, 0.16, 0.03);   // vane: Father Time minding the wicket
    g.box(0.06, 0.78, 0, 0.13, 0.36, 0.05, { shear: [-0.05, 0] }).sphere(0, 1.03, 0, 0.07, 0.08, 0.05, 6, 4); rod(g, [-0.22, 0.56, 0], [0.12, 1.12, 0], 0.018); for (const o of [-0.42, -0.36, -0.3]) g.box(o, 0.68, 0, 0.022, 0.24, 0.03); g.pop();
  }

  // scorer's box: scoreboard above, scorers' hatch below
  const S0 = 4.95, S1 = X, ST = 4.95, scx = T * (S0 + S1) / 2;
  { g.mat(MAT.BRICK, 0x8a4a38); span(g, T * S0, -1, ZF, T * S1, F - 0.1, ZV - 0.02); g.mat(MAT.WEATHERBOARD, wall); span(g, T * S0, F - 0.1, ZV - WT, T * S1, ST, ZV); for (const x of [S0, S1 - WT]) extrude(g, [[T * x, F - 0.1], [T * (x + WT), F - 0.1], [T * (x + WT), H - 0.1], [T * x, H - 0.1]], ZF, ZV - WT);
    for (const x of [S0, S1 - WT]) g.push(T * (x + WT / 2), 0, 0).profile([[ZF - 0.1, H - 0.1], [ZV - WT, H - 0.1], [ZV - WT, ST], [ZF - 0.1, ST - 0.5]], 0, WT).pop();
    g.mat(MAT.WEATHERBOARD, wall); span(g, T * (S0 + WT), 3.6, ZF - 0.1, T * (S1 - WT), ST - 0.52, ZF + 0.1); g.mat(MAT.INTERIOR, wood); span(g, T * (S0 + WT), F - 0.1, ZF, T * (S1 - WT), F + 0.02, ZV - WT); span(g, T * (S0 + WT), 2.55, ZF, T * (S1 - WT), 2.62, ZV - WT);
    const a = scx - (S1 - S0) / 2 - 0.2, b = scx + (S1 - S0) / 2 + 0.2; sheet(g, [[a, ST + 0.12, ZV + 0.25], [b, ST + 0.12, ZV + 0.25], [b, ST - 0.42, ZF - 0.35], [a, ST - 0.42, ZF - 0.35]], 0.07, MAT.CORRUGATED, iron, MAT.TIMBER, white);
    g.mat(MAT.TIMBER, trim); g.box(scx, ST - 0.02, ZV + 0.24, b - a, 0.2, 0.05);
    g.push(scx, 0, ZV).mat(MAT.TIMBER, white).box(0, 3.62, 0.03, 3.5, 2.24, 0.1).mat(MAT.SIGN, 0x1d2b22).box(0, 3.62, 0.06, 3.3, 2.04, 0.1);
    const z = 0.115, runs = String(112 + Math.floor(r() * 240)), wk = String(2 + Math.floor(r() * 8)), ov = String(31 + Math.floor(r() * 58)), away = String(96 + Math.floor(r() * 200));
    g.mat(MAT.SIGN, 0xe9e4d0); letters(g, 'HOME', -1.02, 4.3, z, 0.2); letters(g, 'VISITORS', 0.72, 4.3, z, 0.2);
    g.mat(MAT.SIGN, 0xf7f5ea); letters(g, runs, -0.98, 3.62, z, 0.52); letters(g, away, 0.72, 3.62, z, 0.52);
    g.mat(MAT.SIGN, 0xe9e4d0); strip(g, -1.55, 3.48, 1.55, 3.505, z); letters(g, 'WKTS', -1.1, 3.2, z, 0.16); letters(g, 'OVERS', 0.72, 3.2, z, 0.16); g.mat(MAT.SIGN, 0xf2c94a); letters(g, wk, -1.1, 2.72, z, 0.4); letters(g, ov, 0.72, 2.72, z, 0.4); g.pop();
    // hatch: dark opening, propped shutter, desk
    g.push(scx, 1.3, ZV).mat(MAT.WINDOW, 0x3a464a); pane(g, rect(2.4, 0.8), 0.03); g.mat(MAT.TIMBER, white); surround(g, rect(2.4, 0.8), rect(2.4, 0.8, 0.09), 0.08); g.mat(MAT.TIMBER, trim).box(0, 0.83, 0.33, 2.4, 0.04, 0.62, { rx: 0.28 }); for (const o of [-1, 1]) rod(g, [o, 0.02, 0.08], [o, 0.75, 0.6], 0.02, 3); g.pop(); windows.push([scx, 1.35, ZV, 0]);
    sash(T * S1, 1.4, (ZF + ZV) / 2, T * PI / 2, 0.8, 1.2);
  }

  // verandah
  const vx0 = T > 0 ? -X : -S0, vx1 = T > 0 ? S0 : X, mid = -T * 1.87, vy0 = 2.78, vy1 = 3.42;
  { sheet(g, [[vx0 - (T > 0 ? 0.3 : 0), vy0, ZV + 0.35], [vx1 + (T > 0 ? 0 : 0.3), vy0, ZV + 0.35], [vx1 + (T > 0 ? 0 : 0.3), vy1, ZF], [vx0 - (T > 0 ? 0.3 : 0), vy1, ZF]], 0.06, MAT.CORRUGATED, iron, MAT.TIMBER, white);
    g.mat(MAT.TIMBER, white); g.box((vx0 + vx1) / 2, vy0 - 0.1, ZV - 0.12, vx1 - vx0, 0.18, 0.1); g.mat(MAT.PMETAL, trim).box((vx0 + vx1) / 2, vy0 - 0.02, ZV + 0.4, vx1 - vx0, 0.13, 0.12);
    const px = [-6.7, -4.0, -1.5, 1.5, 4.0, 6.7].map(o => mid + o), ends = [vx0 + 0.08, vx1 - 0.08], posts = [ends[0], ...px.filter(x => x > vx0 + 1 && x < vx1 - 1), ends[1]];
    for (const x of posts) { g.mat(MAT.TIMBER, trim).box(x, 1.6, ZV - 0.12, 0.13, 2.24, 0.13); g.mat(MAT.TIMBER, white).box(x, 2.3, ZV - 0.12, 0.2, 0.08, 0.2); for (const q of [1, -1]) if (x + q * 0.5 > vx0 && x + q * 0.5 < vx1) g.push(x, 2.6, ZV - 0.12).profile([[-0.03, -0.42], [0.03, -0.42], [0.03, 0], [-0.03, 0]], q * 0.05, 0.03).pop().push(x + q * 0.24, 2.38, ZV - 0.12).box(0, 0, 0, 0.55, 0.06, 0.05, { rz: q * 0.75 }).pop(); }
    // white pickets, open at the steps
    const picket = (x: number, z: number, yaw: number) => { g.push(x, F + 0.1, z, 0, yaw, 0); extrude(g, [[-0.045, 0], [0.045, 0], [0.045, 0.82], [0, 0.92], [-0.045, 0.82]], -0.012, 0.012); g.pop(); };
    const fence = (x0: number, x1: number) => { const L = x1 - x0, n = Math.max(1, Math.round(L / 0.2)); g.mat(MAT.TIMBER, 0xf6f5ef); for (const y of [0.32, 0.8]) g.box((x0 + x1) / 2, F + y, ZV - 0.12, L, 0.07, 0.05); for (let i = 0; i <= n; i++) picket(x0 + (L * i) / n, ZV - 0.07, 0); };
    fence(vx0 + 0.18, mid - 1.62); fence(mid + 1.62, vx1 - 0.18);
    const ex = T > 0 ? vx0 + 0.08 : vx1 - 0.08; for (const y of [0.32, 0.8]) g.box(ex, F + y, (ZF + ZV) / 2, 0.05, 0.07, ZV - ZF - 0.2); for (let i = 1; i < 14; i++) picket(ex - T * 0.05, ZF + i * 0.2, -T * PI / 2);
    // steps with handrails
    g.mat(MAT.TIMBER, 0x8f8168); for (let i = 0; i < 3; i++) g.box(mid, F - 0.14 - i * 0.16, ZV + 0.16 + i * 0.28, 2.9, 0.08, 0.32); g.mat(MAT.TIMBER, trim); for (const q of [1, -1]) { g.box(mid + q * 1.5, 0.1, ZV + 0.4, 0.07, 0.5, 0.8); g.mat(MAT.TIMBER, white).box(mid + q * 1.5, 0.75, ZV + 0.8, 0.09, 1.3, 0.09); rod(g, [mid + q * 1.5, F + 0.9, ZV - 0.1], [mid + q * 1.5, 1.32, ZV + 0.82], 0.045); g.mat(MAT.TIMBER, trim); }
    // entrance gablet with the club's founding year
    const gh = 1.5, gy = vy0 + 0.1, gz = ZV + 0.3, year = String(1868 + Math.floor(r() * 50)); g.mat(MAT.WEATHERBOARD, white); extrude(g.push(mid, 0, 0), [[-1.6, gy], [1.6, gy], [0, gy + gh]], gz - 0.12, gz);
    for (const q of [1, -1]) { const e: V[] = [[q * 1.85, gy - 0.12, gz + 0.12], [q * 1.85, gy - 0.12, 4.35], [q * 1.1, gy + 0.58, 1.45], [0, gy + gh + 0.12, 0.05], [0, gy + gh + 0.12, gz + 0.12]]; sheet(g, q > 0 ? e : [e[1], e[0], e[4], e[3], e[2]], 0.06, MAT.CORRUGATED, iron, MAT.TIMBER, white); g.mat(MAT.TIMBER, trim); extrude(g, [[q * 1.85, gy - 0.3], [q * 1.85, gy - 0.12], [0, gy + gh + 0.12], [0, gy + gh - 0.08]], gz + 0.12, gz + 0.17); }
    g.mat(MAT.TIMBER, white).box(0, gy + gh + 0.25, gz + 0.14, 0.08, 0.7, 0.08); g.mat(MAT.SIGN, trim); letters(g, 'C.C.', 0.04, gy + 0.62, gz + 0.012, 0.3); letters(g, `EST ${year}`, 0, gy + 0.2, gz + 0.012, 0.24); g.pop();
    // long benches against the wall
    for (const q of [1, -1]) { const x = mid + q * 3.6 + (q === T ? 0.6 : 0); g.mat(MAT.TIMBER, trim).box(x, F + 0.45, ZF + 0.42, 2.6, 0.06, 0.42).box(x, F + 0.8, ZF + 0.2, 2.6, 0.34, 0.05, { rx: -0.12 }); for (const o of [-1.1, 1.1]) g.box(x + o, F + 0.22, ZF + 0.42, 0.07, 0.44, 0.36); }
  }

  doorway(mid, ZF, 0); for (const o of [-3.6, 3.6]) sash(mid + o, 1.45, ZF, 0, 1.4, 1.35);
  for (const x of [-7, -4.6, 1.2, 4.6]) sash(x, 1.55, ZB, PI, 1, 1.25, x !== 1.2); sash(7, 2.2, ZB, PI, 0.9, 0.6);
  doorway(-1.4, ZB, PI); g.mat(MAT.CONCRETE, 0xa8a49a); span(g, -2.3, -0.4, ZB - 0.75, -0.5, F - 0.25, ZB); span(g, -2.3, -0.4, ZB - 1.05, -0.5, 0.1, ZB - 0.75);
  sash(-X, 1.45, -1.6, -PI / 2, 1.1, 1.35); sash(X, 1.45, -1.6, PI / 2, 1.1, 1.35);
  return fit({ geo: g, windows }, s, 18, 9, 6);
}

// ------------------------------------------------------------------------------------------------ substation
function substation(s: Size, r: Rand): BuildingModel {
  const g = new Geo(), T = r() < 0.5 ? 1 : -1;                                   // side the control hut stands on
  const galv = 0xa3a8a9, tankCol = pick(r, [0x7c8a86, 0x6f7f74, 0x8b8f8c]), porc = pick(r, [0x6e3d28, 0x7a4630]), brick = pick(r, [0x9a5a40, 0xa8744e, 0x80493a]), alu = 0xc3c7c8;
  g.mat(MAT.CONCRETE, 0x9b978d); span(g, -9, -1, -7, 9, 0.08, 7); g.mat(MAT.CONCRETE, 0x7d7a74); for (const z of [-0.2, 2.9]) for (let i = 0; i < 2; i++) g.box(-T * 8 + T * (i * 4.3 + 1.75), 0.1, z, 4.2, 0.06, 0.7);

  /** Ribbed porcelain insulator of the given height; returns to a metal cap. */
  const bushing = (x: number, y: number, z: number, h: number, rad: number, sheds = 4, tilt = 0) => {
    g.push(x, y, z, 0, 0, tilt).mat(MAT.PMETAL, porc); const p: P2[] = []; for (let i = 0; i < sheds; i++) { const y0 = (h * i) / sheds, k = 1 - 0.25 * i / sheds; p.push([rad * 0.6 * k, y0], [rad * k, y0 + (h / sheds) * 0.45]); } p.push([rad * 0.4, h]); turned(g, 0, 0, 0, p, 5); g.mat(MAT.PMETAL, alu); turned(g, 0, h, 0, [[rad * 0.45, 0], [0, 0.2]], 5); g.pop();
  };
  /** Lattice column of four angles with crossed bracing. */
  const lattice = (x: number, z: number, h: number) => {
    const a = 0.2; g.mat(MAT.CONCRETE, 0x8f8c84).box(x, 0.1, z, 0.8, 0.5, 0.8).mat(MAT.PMETAL, galv); for (const p of [1, -1]) for (const q of [1, -1]) rod(g, [x + p * a, 0.1, z + q * a], [x + p * a, h + 0.2, z + q * a], 0.05);
    const n = 4, st = h / n; for (let i = 0; i < n; i++) { const y0 = i * st + 0.1, y1 = y0 + st, f = i % 2 ? 1 : -1; for (const q of [1, -1]) { strap(g, [x - a * f, y0, z + q * a], [x + a * f, y1, z + q * a], [0, 0, 1], 0.024); strap(g, [x + q * a, y0, z - a * f], [x + q * a, y1, z + a * f], [1, 0, 0], 0.024); } }
  };

  // two gantries spanning the yard, landing the incoming lines
  const gx = -T * 2.05, span2 = 6.3, G: [number, number][] = [[-5.9, 5.3], [1.2, 4.7]], phase = [-1.9, 0, 1.9];   // [z, height]
  for (const [z, h] of G) {
    lattice(gx - span2, z, h); lattice(gx + span2, z, h); g.mat(MAT.PMETAL, galv); for (const y of [-0.2, 0.2]) for (const q of [-0.2, 0.2]) rod(g, [gx - span2 - 0.25, h + y, z + q], [gx + span2 + 0.25, h + y, z + q], 0.05);
    for (let i = 0; i < 10; i++) { const x0 = gx - span2 + i * 1.26, f = i % 2 ? 1 : -1; for (const q of [-0.2, 0.2]) strap(g, [x0, h - 0.2 * f, z + q], [x0 + 1.26, h + 0.2 * f, z + q], [0, 0, 1], 0.026); }
    for (const q of [1, -1]) { g.mat(MAT.PMETAL, galv); rod(g, [gx + q * span2, h, z], [gx + q * span2, h + 1, z], 0.035); }
  }
  // busbars: three aluminium tubes on post insulators, tee'd down to each transformer
  const busZ = [-4.6, -3.7, -2.8], BY = 3.55;
  for (const x of [gx - 5.4, gx, gx + 5.4]) { g.mat(MAT.PMETAL, galv); for (const z of [-4.8, -2.6]) rod(g, [x, 0, z], [x, 2.8, z], 0.09); g.box(x, 2.8, -3.7, 0.16, 0.14, 2.7); for (const z of busZ) bushing(x, 2.87, z, 0.55, 0.14, 1); }
  g.mat(MAT.PMETAL, alu); for (const z of busZ) g.cyl(gx, BY + 0.03, z, 0.055, 0.055, 11.6, 'x', 6);

  // transformers either side of a concrete blast wall
  const TX = [gx - 3.2, gx + 3.2], tz = 4.15;
  TX.forEach((x, n) => {
    g.push(x, 0, tz).mat(MAT.CONCRETE, 0x8b877e); g.box(0, 0.2, 0, 4.9, 0.3, 4.2).mat(MAT.CONCRETE, 0x5e5b56).quad([-2.3, 0.365, 1.95], [2.3, 0.365, 1.95], [2.3, 0.365, -1.95], [-2.3, 0.365, -1.95]);                         // oil bund
    g.mat(MAT.CONCRETE, 0x96928a).box(0, 0.32, 0, 2.9, 0.35, 2).mat(MAT.PMETAL, tankCol).box(0, 1.45, 0, 2.3, 2.1, 1.45).box(0, 2.54, 0, 2.5, 0.1, 1.65); for (const o of [-0.8, 0.12]) for (const q of [1, -1]) g.box(o, 1.45, q * 0.76, 0.09, 1.9, 0.1);
    for (const q of [1, -1]) { for (let i = 0; i < 6; i++) g.box(q * 1.72, 1.45, -0.78 + i * 0.31, 0.75, 1.75, 0.055); g.cyl(q * 1.72, 2.34, 0, 0.07, 0.07, 1.75, 'z', 5); for (const y of [0.7, 2.25]) rod(g, [q * 1.1, y, 0], [q * 1.6, y, 0], 0.07); }       // cooling fins and headers
    g.mat(MAT.PMETAL, tankCol).cyl(-0.1, 3.3, 0.72, 0.29, 0.29, 1.9, 'x', 8); for (const o of [-0.75, 0.55]) g.box(o, 2.8, 0.66, 0.1, 0.5, 0.14); rod(g, [0.5, 2.55, 0.35], [0.5, 3.1, 0.62], 0.045, 5); g.mat(MAT.PMETAL, 0xf0ede2).box(-1.06, 3.3, 0.72, 0.03, 0.2, 0.2);
    [-0.75, 0, 0.75].forEach((o, i) => { bushing(o, 2.58, -0.42, 1.15, 0.19, 4, -o * 0.25); const top: V = [o + o * 0.3, 3.88, -0.42]; g.mat(MAT.PMETAL, 0x4a4d4e); wire(g, top, [o * 1.3, BY + 0.05, busZ[i] - tz], 0.25 + i * 0.1, 3); });
    g.mat(MAT.PMETAL, 0x8f9a94).box(0.55, 1.2, 0.93, 0.7, 1, 0.3).mat(MAT.SIGN, 0xe8b820).box(-0.45, 1.7, 0.83, 0.36, 0.36, 0.03).mat(MAT.SIGN, 0xf0ede2).box(-0.45, 1.2, 0.83, 0.5, 0.3, 0.03).mat(MAT.SIGN, 0x1f2224); letters(g, n ? 'T2' : 'T1', -0.45, 1.1, 0.85, 0.2); g.pop();
  });
  g.mat(MAT.CONCRETE, 0xb0aba0).box(gx, 1.9, tz - 0.05, 0.28, 3.9, 4.7).mat(MAT.CONCRETE, 0xa39e93).box(gx, 3.9, tz - 0.05, 0.4, 0.14, 4.8);
  // line conductors between the gantries, on strings of discs
  phase.forEach((p, i) => { const x = gx + p * 1.5, a: V = [x, G[0][1] - 0.25, G[0][0] + 0.2], b: V = [x, G[1][1] - 0.2, G[1][0] - 0.2]; g.mat(MAT.PMETAL, porc); for (let k = 0; k < 2; k++) g.cyl(x, a[1] - 0.05 - k * 0.03, a[2] + 0.15 + k * 0.17, 0.13, 0, 0.16, 'z', 5).cyl(x, b[1] - 0.05 - k * 0.03, b[2] - 0.15 - k * 0.17, 0, 0.13, 0.16, 'z', 5); g.mat(MAT.PMETAL, 0x4a4d4e); wire(g, [x, a[1] - 0.12, a[2] + 0.5], [x, b[1] - 0.12, b[2] - 0.5], 0.3, 4); rod(g, [x, a[1] - 0.42, -3.7 + (i - 1) * 0.9], [x, BY, busZ[i]], 0.02, 3); });
  // circuit breakers and a kiosk between the bays
  for (const x of [gx - 3.2, gx + 3.2]) { g.mat(MAT.PMETAL, galv).box(x, 0.75, -0.75, 2.1, 0.16, 0.5); for (const o of [-0.85, 0.85]) rod(g, [x + o, 0, -0.75], [x + o, 0.7, -0.75], 0.13); g.mat(MAT.PMETAL, 0x8f9a94).box(x + 1.35, 0.85, -0.75, 0.5, 1.3, 0.5); for (const o of [-0.7, 0, 0.7]) bushing(x + o, 0.83, -0.75, 1.25, 0.16, 3); }

  // brick control hut with skillion iron roof
  { const x = T * 6.75, z = -3.9, w = 3.7, d = 4.9, h = 2.9, t = 0.24, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2; g.mat(MAT.BRICK, brick); span(g, x0, -1, z0, x0 + t, h, z1); span(g, x1 - t, -1, z0, x1, h, z1); span(g, x0 + t, -1, z0, x1 - t, h - 0.05, z0 + t); span(g, x0 + t, -1, z1 - t, x1 - t, h + 0.35, z1);
    for (const q of [x0 + t / 2, x1 - t / 2]) g.push(q, 0, 0).profile([[z0, h], [z1, h], [z1, h + 0.35]], 0, t).pop();
    g.mat(MAT.INTERIOR, 0x9a978e); span(g, x0 + t, 0.05, z0 + t, x1 - t, 0.16, z1 - t); sheet(g, [[x0 - 0.3, h + 0.5, z1 + 0.4], [x1 + 0.3, h + 0.5, z1 + 0.4], [x1 + 0.3, h + 0.02, z0 - 0.3], [x0 - 0.3, h + 0.02, z0 - 0.3]], 0.1, MAT.CORRUGATED, 0x9aa5a3, MAT.PMETAL, 0xd8d6cc);
    g.mat(MAT.PMETAL, 0x5d6f68); for (const o of [-1.4, -0.7, 0, 0.7]) g.box(x + T * 1.1, 1.1, z + o, 0.6, 1.9, 0.62);                                       // relay panels
    g.push(x - 0.75, 0.1, z1).mat(MAT.PMETAL, 0x2f5a78).box(0, 1.05, 0.02, 1, 2.1, 0.08).mat(MAT.PMETAL, alu).box(0.38, 1, 0.09, 0.06, 0.16, 0.06).mat(MAT.SIGN, 0xe8b820).box(0, 1.55, 0.07, 0.42, 0.42, 0.02); g.mat(MAT.SIGN, 0x1f2224).tri([-0.13, 1.42, 0.085], [0.13, 1.42, 0.085], [0, 1.68, 0.085]); g.pop();
    g.push(x + 0.8, 0, z1).mat(MAT.PMETAL, 0xd8d8d0).box(0, 2, 0.16, 0.9, 0.62, 0.36).mat(MAT.PMETAL, 0x3c4042).cyl(0.12, 2, 0.35, 0.22, 0.22, 0.03, 'z', 10); g.mat(MAT.SIGN, 0xf0ede2).box(0, 1.25, 0.02, 0.9, 0.5, 0.05).mat(MAT.SIGN, 0xb3261e); strip(g, -0.45, 1.34, 0.45, 1.5, 0.05); g.mat(MAT.SIGN, 0xf7f5ea); letters(g, 'DANGER', 0, 1.37, 0.055, 0.1); g.mat(MAT.SIGN, 0x1f2224); strip(g, -0.32, 1.2, 0.32, 1.25, 0.05); strip(g, -0.24, 1.1, 0.24, 1.15, 0.05); g.pop();
    g.mat(MAT.PMETAL, 0x5b5f60); for (const q of [1, -1]) g.box(x + q * (w / 2 + 0.01), 2.25, z + 0.8, 0.06, 0.42, 0.9);
    g.mat(MAT.PMETAL, 0x6f8a72).box(T * 7.1, 0.75, 1.6, 1.7, 1.4, 1.1).box(T * 7.1, 1.49, 1.6, 1.85, 0.08, 1.25); g.mat(MAT.SIGN, 0xe8b820).box(T * 7.1, 1.05, 2.16, 0.3, 0.3, 0.02);
    // lightning mast with floodlight
    g.mat(MAT.PMETAL, galv).cyl(T * 8.2, 3, 0.2, 0.09, 0.05, 6, 'y', 6).box(T * 8.0, 5.2, 0.35, 0.5, 0.3, 0.16, { rx: 0.4 });
  }

  // chain-wire fence: posts, rails, diagonal mesh, barbed strands on raked arms, double gate
  { const X = 8.92, Z = 6.92, H = 2.2, gate = T * 6.9, gw = 1.75, lay = (x: number, z: number, yaw: number, L: number, arms = true) => {                       // run centred at x, z; outside is local +Z
      g.push(x, 0, z, 0, yaw, 0).mat(MAT.PMETAL, 0xb4b8b8); const n = Math.max(1, Math.round(L / 3.5)); for (let i = 0; i <= n; i++) { const px = -L / 2 + (L * i) / n; g.cyl(px, H / 2, 0, 0.04, 0.04, H, 'y', 5, false); if (arms) rod(g, [px, H, 0], [px, H + 0.35, 0.28], 0.025, 3); }
      for (const y of [0.12, H - 0.03]) rod(g, [-L / 2, y, 0], [L / 2, y, 0], 0.028, 3); if (arms) for (const k of [0.5, 1]) rod(g, [-L / 2, H + 0.35 * k, 0.28 * k], [L / 2, H + 0.35 * k, 0.28 * k], 0.012, 3);
      g.mat(MAT.PMETAL, 0x9da2a2); const y0 = 0.12, y1 = H - 0.05, rise = y1 - y0, st = 0.78, w = 0.014, m = Math.floor((L + rise) / st);
      for (let i = 1; i <= m; i++) for (const f of [1, -1]) {                                                                                                  // each strand clipped to the panel
        const a = -L / 2 - rise + i * st, k0 = Math.max(0, (-L / 2 - a) / rise), k1 = Math.min(1, (L / 2 - a) / rise); if (k1 - k0 < 0.02) continue; const xa = f * (a + rise * k0), xb = f * (a + rise * k1), ya = y0 + rise * k0, yb = y0 + rise * k1;
        const p: V[] = [[xa - w, ya, 0], [xa + w, ya, 0], [xb + w, yb, 0], [xb - w, yb, 0]]; g.quad(p[0], p[1], p[2], p[3]); if (f > 0) g.quad(p[3], p[2], p[1], p[0]);
      }
      g.pop();
    };
    const near = Math.abs(gate) + gw, right = X - near, left = X + Math.abs(gate) - gw; lay(0, -Z, PI, X * 2); lay(X, 0, PI / 2, Z * 2); lay(-X, 0, -PI / 2, Z * 2);
    lay(T * (-X + left / 2), Z, 0, left); if (right > 0.15) lay(T * (X - right / 2), Z, 0, right); lay(gate - gw / 2, Z, 0, gw - 0.08, false); lay(gate + gw / 2, Z, 0, gw - 0.08, false);
    const plate = (x: number, z: number, yaw: number, words = false) => { g.push(x, 1.5, z, 0, yaw, 0).mat(MAT.SIGN, 0xf0ede2); strip(g, -0.4, -0.275, 0.4, 0.275, 0.06); g.mat(MAT.SIGN, 0xb3261e); strip(g, -0.38, 0.03, 0.38, 0.25, 0.07); g.mat(MAT.SIGN, 0xf7f5ea); if (words) letters(g, 'DANGER', 0, 0.09, 0.075, 0.11); else strip(g, -0.24, 0.11, 0.24, 0.17, 0.075); g.mat(MAT.SIGN, 0x1f2224); strip(g, -0.3, -0.1, 0.3, -0.05, 0.07); strip(g, -0.24, -0.2, 0.24, -0.15, 0.07); g.pop(); };
    plate(gate - gw / 2, Z, 0, true); plate(gx, Z, 0); plate(gx, -Z, PI); plate(X, 0, PI / 2); plate(-X, 0, -PI / 2);
  }
  return fit({ geo: g, windows: [] }, s, 18, 14, 5);
}

export const buildings: Record<string, (s: { w: number; d: number; h: number }, r: () => number) => BuildingModel> = { church, pavilion, substation };
