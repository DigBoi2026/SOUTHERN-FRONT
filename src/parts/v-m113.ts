// M113AS4 (Australian stretched M113) and the Meridian Pact's Tarn Carrier, an amphibious hovercraft.
// Also home to the hover gear (skirts, ducted fans) shared by the smaller Pact vehicles.
// Reminder: +Z forward, so +X is the driver's left-hand side.
import { ShapeUtils, Vector2 } from 'three';
import { Geo, MAT, type Model } from '../render/kit';

export const budget = 8500;

type P2 = [number, number];

const AUS = 0x6f6d4e, AUS_LT = 0x7b795a, AUS_DK = 0x5c5a41;
const PACT = 0x6d6f70, PACT_LT = 0x797b7c, PACT_DK = 0x57595b;
const STEEL = 0x35352f, DARK = 0x1c1c1a, ORANGE = 0xe0672a;

/** A length of track wrapped round a sprocket and an idler, resting on the ground and sagging on the road wheels between them. */
function trackLoop(g: Geo, x: number, w: number, o: { ground: P2; front: [number, number, number]; rear: [number, number, number]; sag: P2[] }) {
  const pts: P2[] = [[o.ground[0], 0], [o.ground[1], 0]];
  const arc = (c: [number, number, number], a0: number, a1: number, n: number) => {
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([c[0] + Math.cos(a) * c[2], c[1] + Math.sin(a) * c[2]]); }
  };
  arc(o.front, -0.85, Math.PI / 2, 5); pts.push(...o.sag); arc(o.rear, Math.PI / 2, Math.PI + 0.95, 5);
  const N = pts.length, T = 0.055, x0 = x - w / 2, x1 = x + w / 2;
  const en = pts.map((a, i) => { const b = pts[(i + 1) % N], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / L, -(b[0] - a[0]) / L, L]; });
  const vn = pts.map((_, i) => { const p = en[(i + N - 1) % N], q = en[i], a = p[0] + q[0], b = p[1] + q[1], L = Math.hypot(a, b); return [a / L, b / L]; });
  let run = 0;
  g.mat(MAT.TRACK, 0x2b2822);
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, a = pts[i], b = pts[j], na: [number, number, number] = [0, vn[i][1], vn[i][0]], nb: [number, number, number] = [0, vn[j][1], vn[j][0]], L = en[i][2];
    const ia: P2 = [a[0] - vn[i][0] * T, a[1] - vn[i][1] * T], ib: P2 = [b[0] - vn[j][0] * T, b[1] - vn[j][1] * T];
    g.tri([x0, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]], na, nb, nb, [0, run], [w, run + L], [0, run + L]);
    g.tri([x0, a[1], a[0]], [x1, a[1], a[0]], [x1, b[1], b[0]], na, na, nb, [0, run], [w, run], [w, run + L]);
    g.quad([x0, ib[1], ib[0]], [x1, ib[1], ib[0]], [x1, ia[1], ia[0]], [x0, ia[1], ia[0]]);
    g.quad([x1, ia[1], ia[0]], [x1, ib[1], ib[0]], [x1, b[1], b[0]], [x1, a[1], a[0]]);
    g.quad([x0, ib[1], ib[0]], [x0, ia[1], ia[0]], [x0, a[1], a[0]], [x0, b[1], b[0]]);
    run += L;
  }
}

/** Toothed drive sprocket, axis along X. */
function sprocket(g: Geo, x: number, y: number, z: number, r: number, w: number, teeth: number, hub: number) {
  g.mat(MAT.METAL, 0x3b3932);
  const n = teeth * 2, h = w / 2, p = (i: number): P2 => { const a = (i / n) * Math.PI * 2, q = i % 2 ? r : r * 0.84; return [z + Math.cos(a) * q, y + Math.sin(a) * q]; };
  for (let i = 0; i < n; i++) {
    const a = p(i), b = p(i + 1);
    g.tri([x + h, y, z], [x + h, b[1], b[0]], [x + h, a[1], a[0]]);
    g.quad([x - h, a[1], a[0]], [x + h, a[1], a[0]], [x + h, b[1], b[0]], [x - h, b[1], b[0]]);
  }
  g.mat(MAT.PAINT, hub); boss(g, x + h, y, z, r * 0.62, r * 0.5, 0.07, 10); g.mat(MAT.METAL, STEEL); boss(g, x + h + 0.05, y, z, r * 0.2, r * 0.16, 0.06, 6);
}

/** Cylinder along X with only its outer (+X) cap: the inner face is always buried. */
function boss(g: Geo, x: number, y: number, z: number, r0: number, r1: number, len: number, seg: number) {
  g.cyl(x, y, z, r0, r1, len, 'x', seg, false);
  const p = (i: number): [number, number, number] => { const a = (i / seg) * Math.PI * 2; return [x + len / 2, y + Math.cos(a) * r1, z + Math.sin(a) * r1]; };
  for (let i = 1; i < seg - 1; i++) g.tri(p(0), p(i), p(i + 1));
}

/** Rubber-tyred road wheel with a dished steel centre and a hub cap; detail on the outer (+X) face only. */
function roadWheel(g: Geo, x: number, y: number, z: number, r: number, w: number, hub: number) {
  g.mat(MAT.RUBBER, 0x19191b); boss(g, x, y, z, r, r, w, 16);
  g.mat(MAT.PAINT, hub); boss(g, x + w / 2, y, z, r * 0.76, r * 0.62, 0.05, 12);
  g.mat(MAT.METAL, STEEL); boss(g, x + w / 2 + 0.045, y, z, r * 0.3, r * 0.24, 0.07, 8);
}

/** Hull lofted from half cross-sections (keel to deck on the +X side) at increasing z. */
function loft(g: Geo, st: { z: number; p: P2[] }[]) {
  g.mirror(() => {
    for (let s = 0; s < st.length - 1; s++) {
      const a = st[s], b = st[s + 1];
      for (let i = 0; i < a.p.length - 1; i++) g.quad([a.p[i][0], a.p[i][1], a.z], [a.p[i + 1][0], a.p[i + 1][1], a.z], [b.p[i + 1][0], b.p[i + 1][1], b.z], [b.p[i][0], b.p[i][1], b.z]);
    }
    const r = st[0], f = st[st.length - 1];
    for (let i = 1; i < r.p.length - 1; i++) {
      g.tri([r.p[0][0], r.p[0][1], r.z], [r.p[i + 1][0], r.p[i + 1][1], r.z], [r.p[i][0], r.p[i][1], r.z]);
      g.tri([f.p[0][0], f.p[0][1], f.z], [f.p[i][0], f.p[i][1], f.z], [f.p[i + 1][0], f.p[i + 1][1], f.z]);
    }
  });
}

/** Thin rod between two points. */
function rod(g: Geo, a: [number, number, number], b: [number, number, number], r: number, seg = 5) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(d[1] / L), Math.atan2(d[0], d[2])).cyl(0, 0, 0, r, r, L, 'z', seg, false).pop();
}

/** Stencilled characters, seven-segment style, facing local +Z, centred on the origin. */
function stencil(g: Geo, text: string, h: number) {
  const SEG: Record<string, string> = { '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', A: 'abcefg', C: 'afed' };
  const w = h * 0.52, t = h * 0.17, step = w + h * 0.26;
  [...text].forEach((ch, i) => {
    const x = (i - (text.length - 1) / 2) * step;
    const q = (cx: number, cy: number, ww: number, hh: number) => g.quad([x + cx - ww / 2, cy - hh / 2, 0], [x + cx + ww / 2, cy - hh / 2, 0], [x + cx + ww / 2, cy + hh / 2, 0], [x + cx - ww / 2, cy + hh / 2, 0]);
    for (const s of SEG[ch] ?? '') {
      if (s === 'a') q(0, h / 2 - t / 2, w, t); else if (s === 'g') q(0, 0, w, t); else if (s === 'd') q(0, -h / 2 + t / 2, w, t);
      else if (s === 'b') q(w / 2 - t / 2, h / 4, t, h / 2); else if (s === 'c') q(w / 2 - t / 2, -h / 4, t, h / 2);
      else if (s === 'e') q(-w / 2 + t / 2, -h / 4, t, h / 2); else q(-w / 2 + t / 2, h / 4, t, h / 2);
    }
  });
}

/** Rolled swag or camouflage net lying along X with two straps. */
function roll(g: Geo, x: number, y: number, z: number, r: number, len: number, color: number) {
  g.mat(MAT.FABRIC, color).cyl(x, y, z, r, r, len, 'x', 8).mat(MAT.FABRIC, 0x2e2b22);
  for (const s of [-0.28, 0.28]) g.cyl(x + s * len, y, z, r + 0.012, r + 0.012, 0.04, 'x', 8, false);
}

function jerry(g: Geo, x: number, y: number, z: number, color: number) {
  g.mat(MAT.PAINT, color).box(x, y, z, 0.17, 0.4, 0.32, { bevel: 0.03 }).mat(MAT.METAL, STEEL).box(x, y + 0.225, z, 0.05, 0.05, 0.2);
}

// ---------------------------------------------------------------- Pact hover gear, shared with v-ammo, v-hercules and v-utes
export const ARC = 0x7cc4ff;
type V3 = [number, number, number];
/** Triangle wound so that it faces along r. */
function facing(g: Geo, a: V3, b: V3, c: V3, r: V3) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  if ((u[1] * v[2] - u[2] * v[1]) * r[0] + (u[2] * v[0] - u[0] * v[2]) * r[1] + (u[0] * v[1] - u[1] * v[0]) * r[2] < 0) g.tri(a, c, b); else g.tri(a, b, c);
}
/** Full plan outline from its +X half, listed bow to stern as [x, z]. */
export const outline = (half: P2[]): P2[] => [...half, ...[...half].reverse().map(([x, z]): P2 => [-x, z])];
/** Flat lid over a plan outline, facing up or down. */
function lid(g: Geo, loop: P2[], y: number, up: 1 | -1) {
  const sh = loop.map(p => new Vector2(p[0], p[1])); if (ShapeUtils.area(sh) < 0) sh.reverse();
  for (const [a, b, c] of ShapeUtils.triangulateShape(sh, [])) facing(g, [sh[a].x, y, sh[a].y], [sh[b].x, y, sh[b].y], [sh[c].x, y, sh[c].y], [0, up, 0]);
}
/** Outward direction at each edge and, mitred, at each corner of a plan outline. */
function normals(loop: P2[]) {
  const n = loop.length, s = Math.sign(loop.reduce((t, a, i) => { const b = loop[(i + 1) % n]; return t + a[0] * b[1] - b[0] * a[1]; }, 0));
  const edge = loop.map((a, i): P2 => { const b = loop[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(s * (b[1] - a[1])) / l, (-s * (b[0] - a[0])) / l]; });
  const corner = edge.map((q, i): P2 => { const p = edge[(i + n - 1) % n], x = p[0] + q[0], z = p[1] + q[1], l = Math.hypot(x, z), k = Math.min(1.5, 2 / l) / l; return [x * k, z * k]; });
  return { edge, corner };
}
/** Plate cut to a plan outline. */
export function planPlate(g: Geo, loop: P2[], y0: number, y1: number) {
  const { edge } = normals(loop); lid(g, loop, y1, 1); lid(g, loop, y0, -1);
  loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length], r: V3 = [edge[i][0], 0, edge[i][1]]; facing(g, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], r); facing(g, [a[0], y0, a[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], r); });
}
/** Air-cushion skirt: bulging rubber fingers hung round a plan outline, closed underneath, with a lit slot along the foot. */
export function skirt(g: Geo, loop: P2[], y1: number, y0: number, o: { len?: number; bulge?: number; tuck?: number } = {}) {
  const { len = 0.46, bulge = 0.12, tuck = 0.1 } = o, { edge, corner } = normals(loop), h = y1 - y0, foot = y0 + 0.045; let k = 0;
  loop.forEach((a, i) => {
    const j = (i + 1) % loop.length, b = loop[j], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / len)), r: V3 = [edge[i][0], 0, edge[i][1]];
    const P = (t: number, off: number, y: number): V3 => { const q = t <= 0 ? corner[i] : t >= 1 ? corner[j] : edge[i]; return [a[0] + (b[0] - a[0]) * t + q[0] * off, y, a[1] + (b[1] - a[1]) * t + q[1] * off]; };
    const quad = (p: V3, q: V3, s: V3, t: V3) => { facing(g, p, q, s, r); facing(g, p, s, t, r); };
    for (let m = 0; m < n; m++) {
      const T = [m / n, (m + 0.5) / n, (m + 1) / n], rows = T.map((t, c): V3[] => { const mid = c === 1; return [P(t, 0, y1), P(t, mid ? bulge : bulge * 0.3, y1 - h * 0.4), P(t, mid ? bulge * 0.45 - tuck : -tuck, foot)]; });
      g.mat(MAT.RUBBER, k++ % 2 ? 0x2b2d30 : 0x222427);
      for (let c = 0; c < 2; c++) for (let q = 0; q < 2; q++) quad(rows[c][q + 1], rows[c + 1][q + 1], rows[c + 1][q], rows[c][q]);
    }
    g.mat(MAT.LIGHT, ARC); const f = bulge * 0.2 - tuck; quad(P(0, f, y0), P(1, f, y0), P(1, f, foot + 0.02), P(0, f, foot + 0.02));
  });
  g.mat(MAT.RUBBER, 0x17181a); lid(g, loop.map((p, i): P2 => [p[0] - corner[i][0] * tuck, p[1] - corner[i][1] * tuck]), y0 + 0.01, -1);
}
/** Ducted fan at the local origin, intake up, R to the outside of the ring. back 'glow' closes the outlet with a lit disc, 'vanes' leaves it open behind rudders. */
export function duct(g: Geo, R: number, h: number, o: { paint: number; pale: number; dark: number; blades?: number; seg?: number; back?: 'glow' | 'vanes'; tick?: number } ) {
  const { blades = 7, seg = 16, back = 'glow' } = o;
  const ring = (a: P2, b: P2, up: number, i0 = 0, i1 = seg) => { for (let i = i0; i < i1; i++) {
    const p = (q: P2, k: number): V3 => { const t = (k / seg) * Math.PI * 2; return [Math.sin(t) * q[0], q[1], Math.cos(t) * q[0]]; }, m = ((i + 0.5) / seg) * Math.PI * 2, r: V3 = up ? [0, up, 0] : [Math.sin(m), 0, Math.cos(m)];
    const s = Math.sign(up) || (o0 ? 1 : -1), w: V3 = up ? [0, s, 0] : [r[0] * s, 0, r[2] * s]; facing(g, p(a, i), p(a, i + 1), p(b, i + 1), w); facing(g, p(a, i), p(b, i + 1), p(b, i), w);
  } }; let o0 = true;
  // the ring: plated outside, bright worn lip, dark bore
  for (let i = 0; i < seg; i++) { g.mat(MAT.PAINT, i % 4 ? o.paint : o.pale); ring([R * 0.93, -h / 2], [R, -h * 0.22], 0, i, i + 1); ring([R, -h * 0.22], [R, h * 0.34], 0, i, i + 1); }
  g.mat(MAT.PAINT, o.pale); ring([R, h * 0.34], [R * 0.95, h / 2], 0); g.mat(MAT.METAL, 0x8d9092); ring([R * 0.95, h / 2], [R * 0.87, h * 0.44], 1);
  o0 = false; g.mat(MAT.FLAT, 0x1b1d20); ring([R * 0.87, h * 0.44], [R * 0.84, -h * 0.3], 0); g.mat(MAT.FLAT, 0x2b2d30); ring([R * 0.93, -h / 2], [R * 0.82, -h / 2], -1);
  // lit throat under the blades
  g.mat(MAT.LIGHT, ARC); ring([R * 0.84, -h * 0.24], [R * 0.7, -h * 0.26], 1); g.mat(MAT.FLAT, 0x101214); ring([R * 0.7, -h * 0.26], [0, -h * 0.26], 1);
  if (back === 'glow') { g.mat(MAT.LIGHT, ARC); ring([R * 0.82, -h * 0.46], [0, -h * 0.4], -1); }
  else {
    g.mat(MAT.LIGHT, ARC); ring([R * 0.84, -h * 0.3], [R * 0.66, -h * 0.3], -1); g.mat(MAT.FLAT, 0x101214); ring([R * 0.66, -h * 0.3], [0, -h * 0.3], -1);
    for (const x of [-0.45, 0, 0.45]) g.mat(MAT.PAINT, x ? o.paint : o.pale).box(x * R, -h * 0.62, 0, 0.035, h * 0.55, R * 2 * Math.sqrt(1 - x * x) * 0.96); g.mat(MAT.PAINT, o.dark).box(0, -h * 0.5, 0, R * 1.8, 0.05, 0.05);
  }
  // twisted blades, spinner, guard bars
  g.mat(MAT.METAL, 0x777b7f);
  for (let i = 0; i < blades; i++) {
    const t = (i / blades) * Math.PI * 2, at = (r: number, side: number, y: number): V3 => [Math.sin(t) * r + Math.cos(t) * side, y, Math.cos(t) * r - Math.sin(t) * side];
    const a = at(R * 0.16, -R * 0.07, -h * 0.02), b = at(R * 0.16, R * 0.07, h * 0.22), c = at(R * 0.82, R * 0.15, h * 0.14), d = at(R * 0.82, -R * 0.13, h * 0.02);
    for (const u of [1, -1]) { facing(g, a, b, c, [0, u, 0]); facing(g, a, c, d, [0, u, 0]); }
  }
  g.mat(MAT.PAINT, o.dark).cyl(0, h * 0.14, 0, R * 0.22, R * 0.12, h * 0.42, 'y', 8);
  g.mat(MAT.METAL, 0x3b3e41); for (const a of [0.6, 0.6 + Math.PI / 2]) g.box(0, h * 0.4, 0, R * 1.78, 0.03, 0.035, { ry: a });
  if (o.tick !== undefined) g.push(0, 0, 0, 0, o.tick).mat(MAT.FLAT, ORANGE).box(0, h * 0.06, R * 0.985, R * 0.42, h * 0.34, 0.05).pop();
}
/** Row of bolt heads along a line, each a small raised block. */
export function bolts(g: Geo, a: V3, b: V3, n: number, s = 0.035) { g.mat(MAT.METAL, 0x86888a); for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; g.box(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, s, s, s); } }
const DUCT = { paint: PACT, pale: PACT_LT, dark: PACT_DK };

function m113as4(r: () => number): Model {
  const hull = new Geo();
  // ---- hull: narrow tub between the tracks, slab-sided box above them
  hull.mat(MAT.PAINT, AUS).profile([[-2.72, 1.02], [-2.72, 1.86], [1.88, 1.86], [2.9, 1.04], [2.86, 1.0], [-2.7, 1.0]], 0, 2.62);
  hull.mat(MAT.PAINT, AUS_DK).profile([[-2.72, 0.55], [-2.6, 0.42], [2.3, 0.42], [2.86, 1.0], [-2.72, 1.0]], 0, 1.76);
  hull.mirror(() => {
    // running gear: drive at the front, no return rollers, slack track riding the wheel tops
    trackLoop(hull, 1.11, 0.38, { ground: [-2.02, 1.82], front: [2.38, 0.62, 0.32], rear: [-2.46, 0.5, 0.3], sag: [[1.7, 0.79], [0.9, 0.74], [-0.7, 0.72], [-1.8, 0.75]] });
    for (let i = 0; i < 6; i++) roadWheel(hull, 1.12, 0.36, -1.92 + i * 0.73, 0.305, 0.3, AUS_DK);
    sprocket(hull, 1.11, 0.62, 2.38, 0.3, 0.34, 10, AUS_DK);
    roadWheel(hull, 1.12, 0.5, -2.46, 0.245, 0.28, AUS_DK);
    // rubber track shroud and its bolted rail
    hull.mat(MAT.RUBBER, 0x2b2a26).box(1.312, 0.93, -0.3, 0.025, 0.2, 4.7).mat(MAT.PAINT, AUS_LT).box(1.325, 1.05, -0.3, 0.03, 0.06, 4.7);
    // applique side plates: the seams of the stretched hull
    hull.mat(MAT.PAINT, AUS_LT);
    for (const [z, d] of [[-1.92, 1.3], [-0.5, 1.4], [0.93, 1.32]]) hull.box(1.325, 1.44, z, 0.04, 0.62, d);
    // armoured rear fuel tanks either side of the ramp, with filler caps
    hull.mat(MAT.PAINT, AUS).box(0.99, 1.33, -2.91, 0.56, 0.92, 0.38, { bevel: 0.05 });
    hull.mat(MAT.METAL, STEEL).cyl(0.99, 1.8, -2.91, 0.07, 0.07, 0.04, 'y', 8);
    hull.mat(MAT.LIGHT, 0xb02a1c).box(1.17, 1.66, -3.105, 0.12, 0.07, 0.03);
    // tow hooks and shackles, front and rear
    hull.mat(MAT.METAL, STEEL).box(0.62, 0.74, 2.67, 0.08, 0.16, 0.16).box(0.8, 0.66, -2.78, 0.08, 0.14, 0.16);
    // lifting eyes on the roof edge
    for (const z of [1.7, -2.5]) hull.box(1.18, 1.89, z, 0.05, 0.08, 0.14);
    hull.mat(MAT.RUBBER, 0x24231f).box(1.11, 0.74, -2.86, 0.38, 0.36, 0.03);   // rear mudflaps
  });

  // ---- glacis: local +Z runs down the slope, +Y points off the plate
  hull.push(0, 1.86, 1.88, 0.677);
  hull.mat(MAT.PAINT, AUS_LT).box(0, 0.05, 0.83, 2.36, 0.05, 0.84);            // trim vane, folded flat
  hull.mat(MAT.PAINT, AUS_DK); for (const x of [-0.78, 0, 0.78]) hull.box(x, 0.095, 0.83, 0.06, 0.05, 0.78);
  hull.mat(MAT.METAL, STEEL).cyl(0, 0.055, 1.27, 0.03, 0.03, 2.2, 'x', 6);
  hull.mat(MAT.PAINT, AUS_DK).box(-0.42, 0.02, 0.2, 1.1, 0.04, 0.3);            // powerpack access plate above it
  hull.mirror(() => {
    hull.mat(MAT.PAINT, AUS_DK).box(1.02, 0.1, 0.2, 0.42, 0.18, 0.2);
    hull.mat(MAT.METAL, STEEL); rod(hull, [0.8, 0, 0.36], [0.8, 0.34, 0.3], 0.016, 4); rod(hull, [0.8, 0.34, 0.3], [1.24, 0.34, 0.3], 0.016, 4); rod(hull, [1.24, 0, 0.36], [1.24, 0.34, 0.3], 0.016, 4);
  });
  hull.pop();
  // lamps look straight ahead
  hull.mirror(() => {
    hull.mat(MAT.METAL, 0x2f2f2a).cyl(1.12, 1.88, 2.14, 0.095, 0.105, 0.14, 'z', 10).mat(MAT.LIGHT, 0xfff2cf).cyl(1.12, 1.88, 2.215, 0.085, 0.085, 0.015, 'z', 10);
    hull.mat(MAT.LIGHT, 0xd98324).box(0.91, 1.87, 2.17, 0.08, 0.08, 0.06);
  });

  // ---- roof: driver front left, engine front right
  hull.mat(MAT.PAINT, AUS_LT).cyl(0.68, 1.91, 1.18, 0.4, 0.38, 0.1, 'y', 14).cyl(0.68, 1.975, 1.16, 0.33, 0.29, 0.05, 'y', 14);
  for (const a of [-0.75, -0.25, 0.25, 0.75]) { const x = 0.68 + Math.sin(a) * 0.4, z = 1.18 + Math.cos(a) * 0.4; hull.mat(MAT.PAINT, AUS_DK).box(x, 1.93, z, 0.16, 0.13, 0.12, { ry: a }).mat(MAT.GLASS, 0x25333a).box(x + Math.sin(a) * 0.055, 1.95, z + Math.cos(a) * 0.055, 0.12, 0.06, 0.02, { ry: a }); }
  hull.mat(MAT.PAINT, AUS_DK).box(-0.62, 1.885, 1.12, 1.0, 0.05, 1.24);
  hull.mat(MAT.METAL, DARK).box(-0.62, 1.915, 1.36, 0.8, 0.02, 0.5).box(-0.62, 1.915, 0.74, 0.8, 0.02, 0.36);
  hull.mat(MAT.PAINT, AUS); for (let i = 0; i < 5; i++) hull.box(-0.62, 1.93, 1.18 + i * 0.09, 0.82, 0.03, 0.03, { rx: 0.5 }); for (let i = 0; i < 4; i++) hull.box(-0.62, 1.93, 0.61 + i * 0.09, 0.82, 0.03, 0.03, { rx: 0.5 });
  hull.mat(MAT.METAL, 0x3d3028).cyl(-1.14, 1.98, 0.72, 0.075, 0.075, 0.24, 'y', 8).cyl(-1.17, 2.09, 0.6, 0.07, 0.075, 0.28, 'z', 8);   // exhaust elbow
  hull.mat(MAT.PAINT, AUS_LT).cyl(0, 1.89, -0.12, 0.66, 0.64, 0.08, 'y', 18);                    // turret ring collar
  // cargo hatch over the troop bay, ventilator, stowage
  hull.mat(MAT.PAINT, AUS_LT).box(0, 1.9, -1.62, 1.38, 0.08, 1.2, { bevel: 0.03 }).mat(MAT.METAL, STEEL).cyl(0, 1.93, -2.24, 0.035, 0.035, 1.2, 'x', 6);
  hull.mat(MAT.PAINT, AUS_DK).cyl(0.93, 1.92, -1.02, 0.17, 0.13, 0.12, 'y', 10);
  hull.mat(MAT.PAINT, AUS_DK).box(-0.98, 1.98, -1.5, 0.46, 0.24, 1.15).mat(MAT.PAINT, AUS_LT).box(-0.98, 2.11, -1.5, 0.48, 0.03, 1.17);
  roll(hull, 0.98, 1.98, -1.55, 0.12, 0.44, 0x6b6244); roll(hull, 0.98, 1.98, -1.82, 0.13, 0.46, 0x565a3c);
  hull.mat(MAT.FLAT, 0x7e8f97).box(0.3, 2.07, -1.86, 0.52, 0.24, 0.34, { bevel: 0.03 }).mat(MAT.FLAT, 0xc9c6b8).box(0.3, 2.215, -1.86, 0.54, 0.06, 0.36);   // the section's esky
  hull.mat(MAT.FABRIC, 0x5d5a41).box(-0.3, 2.05, -1.8 - r() * 0.1, 0.42, 0.22, 0.36, { bevel: 0.07, ry: 0.2 }).box(-0.32, 2.03, -1.36, 0.36, 0.18, 0.32, { bevel: 0.06, ry: -0.35 });

  // ---- sides: pioneer tools and tow cable on the left, jerry cans on the right
  hull.mat(MAT.FLAT, 0x7a6038).cyl(1.375, 1.58, -0.52, 0.018, 0.018, 1.15, 'z', 5).cyl(1.375, 1.44, -0.4, 0.018, 0.018, 0.9, 'z', 5);
  hull.mat(MAT.METAL, STEEL).box(1.375, 1.6, 0.17, 0.03, 0.17, 0.26).box(1.375, 1.42, 0.07, 0.04, 0.12, 0.09).box(1.37, 1.51, -0.75, 0.05, 0.22, 0.04).box(1.37, 1.51, -0.2, 0.05, 0.22, 0.04);
  const cable: [number, number, number][] = [[1.37, 1.68, 1.5], [1.37, 1.24, 1.1], [1.37, 1.2, -0.4], [1.37, 1.22, -1.9], [1.37, 1.62, -2.5]];
  hull.mat(MAT.METAL, 0x46423a); for (let i = 0; i < 4; i++) rod(hull, cable[i], cable[i + 1], 0.02, 5);
  hull.mat(MAT.METAL, STEEL).box(1.37, 1.7, 1.52, 0.05, 0.13, 0.1).box(1.37, 1.65, -2.52, 0.05, 0.13, 0.1);
  hull.mat(MAT.PAINT, AUS_DK).box(-1.44, 1.2, -0.5, 0.2, 0.04, 1.14).box(-1.53, 1.4, -0.5, 0.02, 0.05, 1.14);
  for (const z of [-0.88, -0.5, -0.12]) jerry(hull, -1.435, 1.42, z, z === -0.5 ? 0x7d7657 : 0x67654a);
  // rail with side-slung packs, a common sight on working carriers
  hull.mat(MAT.FABRIC, 0x646046); for (const z of [-1.62, -2.12]) hull.box(-1.42, 1.5, z, 0.2, 0.36, 0.42, { bevel: 0.07 });
  // call sign plates: both sides forward, and on the left rear tank
  const plate = (x: number, y: number, z: number, ry: number) => { hull.push(x, y, z, 0, ry).mat(MAT.FLAT, 0xd6d2c0).box(0, 0, 0, 0.5, 0.28, 0.02).push(0, 0, 0.014).mat(MAT.FLAT, 0x20201c); stencil(hull, '32A', 0.19); hull.pop().pop(); };
  plate(1.356, 1.47, 1.0, Math.PI / 2); plate(-1.356, 1.47, 1.0, -Math.PI / 2);
  hull.push(0.99, 1.33, -3.115, 0, Math.PI, 0, 0.8).mat(MAT.FLAT, 0xd6d2c0).box(0, 0, 0, 0.5, 0.28, 0.02).push(0, 0, 0.014).mat(MAT.FLAT, 0x20201c); stencil(hull, '32A', 0.19); hull.pop().pop();
  // mirrors and whip antennas
  hull.mirror(() => { hull.mat(MAT.METAL, STEEL); rod(hull, [1.22, 1.86, 1.7], [1.42, 2.14, 1.78], 0.014, 4); hull.box(1.45, 2.18, 1.79, 0.17, 0.24, 0.04).mat(MAT.GLASS, 0x6f8088).box(1.45, 2.18, 1.768, 0.14, 0.2, 0.01); });
  for (const [x, z, h] of [[1.12, -2.55, 2.3], [-1.12, -2.55, 1.8]]) { hull.mat(MAT.METAL, STEEL).cyl(x, 1.95, z, 0.055, 0.045, 0.18, 'y', 6).mat(MAT.METAL, DARK); rod(hull, [x, 2.0, z], [x, 2.0 + h, z - 0.22], 0.012, 4); }
  // troop bay seen when the ramp is down
  hull.mat(MAT.FLAT, 0x23241f).box(0, 1.16, -2.725, 1.3, 1.2, 0.03).mat(MAT.FABRIC, 0x59573f).box(0.42, 0.95, -2.745, 0.34, 0.32, 0.02).box(-0.42, 0.95, -2.745, 0.34, 0.32, 0.02).mat(MAT.LIGHT, 0x8a3a28).box(0, 1.62, -2.745, 0.12, 0.06, 0.02);

  // ---- rear ramp, hinged at the floor, with the crew door let into it
  const ramp = new Geo().mat(MAT.PAINT, AUS_LT).box(0, 0.63, -0.05, 1.36, 1.26, 0.1, { bevel: 0.03 });
  ramp.mat(MAT.PAINT, AUS_DK).box(0.14, 0.68, -0.11, 0.72, 0.98, 0.04).mat(MAT.METAL, STEEL).box(-0.14, 0.7, -0.145, 0.05, 0.2, 0.04).box(0.52, 0.4, -0.12, 0.06, 0.12, 0.06).box(0.52, 0.98, -0.12, 0.06, 0.12, 0.06);
  ramp.cyl(0, 0.0, -0.05, 0.045, 0.045, 1.3, 'x', 6); ramp.mat(MAT.GLASS, 0x25333a).box(0.14, 1.05, -0.135, 0.2, 0.07, 0.02);
  ramp.mat(MAT.PAINT, AUS_DK).box(-0.45, 0.7, -0.12, 0.28, 0.5, 0.05);

  // ---- one-man turret
  const t = new Geo().mat(MAT.PAINT, AUS_DK).cyl(0, 0.04, 0, 0.56, 0.56, 0.08, 'y', 18);
  t.mat(MAT.PAINT, AUS);
  loft(t, [
    { z: -0.62, p: [[0, 0.12], [0.34, 0.12], [0.4, 0.3], [0.3, 0.5], [0, 0.5]] },
    { z: -0.3, p: [[0, 0.08], [0.52, 0.08], [0.58, 0.28], [0.42, 0.56], [0, 0.56]] },
    { z: 0.3, p: [[0, 0.08], [0.52, 0.08], [0.58, 0.26], [0.4, 0.54], [0, 0.54]] },
    { z: 0.68, p: [[0, 0.08], [0.3, 0.08], [0.35, 0.22], [0.27, 0.4], [0, 0.4]] },
  ]);
  t.mat(MAT.PAINT, AUS_LT).cyl(0.04, 0.58, -0.16, 0.31, 0.3, 0.07, 'y', 14).box(0.04, 0.635, -0.18, 0.46, 0.05, 0.46, { bevel: 0.02 }).mat(MAT.METAL, STEEL).box(0.04, 0.68, -0.2, 0.16, 0.04, 0.04);
  for (const a of [-0.7, 0, 0.7, 1.7, -1.7]) { const x = 0.04 + Math.sin(a) * 0.35, z = -0.16 + Math.cos(a) * 0.35; t.mat(MAT.PAINT, AUS_DK).box(x, 0.6, z, 0.15, 0.12, 0.1, { ry: a }).mat(MAT.GLASS, 0x25333a).box(x + Math.sin(a) * 0.045, 0.615, z + Math.cos(a) * 0.045, 0.11, 0.06, 0.02, { ry: a }); }
  // day/thermal sight on the gunner's right
  t.mat(MAT.PAINT, AUS_DK).box(-0.36, 0.6, 0.24, 0.24, 0.24, 0.34, { bevel: 0.03 }).mat(MAT.GLASS, 0x1d3540).box(-0.36, 0.61, 0.415, 0.16, 0.14, 0.015);
  t.mirror(() => { t.mat(MAT.METAL, 0x35352c); for (let i = 0; i < 3; i++) t.push(0.55 + i * 0.045, 0.36, 0.34 - i * 0.12, -0.5, 0.55 + i * 0.16).cyl(0, 0, 0.09, 0.045, 0.05, 0.24, 'z', 7).pop(); t.mat(MAT.PAINT, AUS_DK).box(0.58, 0.3, 0.2, 0.08, 0.1, 0.36); });
  // bustle rack with the crew's gear
  t.mat(MAT.METAL, STEEL); for (const y of [0.16, 0.42]) { t.box(0, y, -1.0, 0.94, 0.025, 0.025); t.mirror(() => t.box(0.46, y, -0.74, 0.025, 0.025, 0.54)); }
  t.box(0, 0.14, -0.78, 0.92, 0.02, 0.44); for (const x of [-0.46, -0.15, 0.15, 0.46]) t.box(x, 0.29, -1.0, 0.025, 0.28, 0.025);
  roll(t, 0.0, 0.3, -0.84, 0.13, 0.84, 0x646242);

  const gun = new Geo().mat(MAT.PAINT, AUS_DK).box(0, 0, 0.06, 0.26, 0.24, 0.32, { bevel: 0.03 });
  gun.mat(MAT.METAL, 0x30302b).box(0, 0, 0.3, 0.12, 0.15, 0.3).cyl(0, 0, 0.6, 0.05, 0.046, 0.36, 'z', 10).cyl(0, 0, 1.12, 0.029, 0.026, 0.76, 'z', 8).cyl(0, 0, 1.56, 0.03, 0.048, 0.16, 'z', 8);
  gun.mat(MAT.PAINT, AUS).box(0.2, -0.02, 0.1, 0.16, 0.2, 0.3);                 // ammunition box on the left
  return {
    parts: [{ name: 'hull', geo: hull }, { name: 'ramp', geo: ramp, pivot: [0, 0.53, -2.76] }, { name: 'turret', geo: t, pivot: [0, 1.92, -0.12] }, { name: 'gun', geo: gun, pivot: [0, 0.27, 0.62], parent: 'turret' }],
    muzzles: [{ part: 'gun', at: [0, 0, 1.66] }], exhaust: [-1.17, 2.09, 0.44],
  };
}

function tarn(r: () => number): Model {
  const hull = new Geo().mat(MAT.PAINT, PACT);
  // ---- boat hull: flat keel, flared sponsons, and a true stem at the front
  loft(hull, [
    { z: -3.3, p: [[0, 0.72], [0.9, 0.72], [0.95, 1.02], [1.36, 1.08], [1.42, 1.3], [1.3, 1.58], [0, 1.58]] },
    { z: -2.9, p: [[0, 0.46], [0.92, 0.46], [0.96, 1.0], [1.44, 1.04], [1.52, 1.28], [1.36, 1.6], [0, 1.6]] },
    { z: 1.7, p: [[0, 0.46], [0.92, 0.46], [0.96, 1.0], [1.44, 1.04], [1.52, 1.28], [1.32, 1.6], [0, 1.6]] },
    { z: 2.75, p: [[0, 0.62], [0.72, 0.7], [0.88, 1.0], [1.06, 1.08], [1.16, 1.34], [0.94, 1.6], [0, 1.62]] },
    { z: 3.62, p: [[0, 1.12], [0.04, 1.14], [0.07, 1.24], [0.09, 1.34], [0.1, 1.5], [0.08, 1.66], [0, 1.68]] },
  ]);
  hull.mirror(() => {
    // small lift fan on each bow shoulder, feeding the cushion
    hull.mat(MAT.PAINT, PACT_DK).box(1.5, 1.1, 1.62, 0.34, 0.16, 0.5, { bevel: 0.03 }).push(1.8, 1.13, 1.62); duct(hull, 0.43, 0.34, { ...DUCT, blades: 6, seg: 14, tick: Math.PI / 2 }); hull.pop();
    // rubbing strake running into the bow, in the manner of a landing boat
    hull.mat(MAT.PAINT, PACT_DK).box(1.53, 1.28, -0.6, 0.06, 0.1, 4.7);
    hull.quad([1.55, 1.23, 1.7], [1.19, 1.29, 2.75], [1.19, 1.39, 2.75], [1.55, 1.33, 1.7]); hull.quad([1.19, 1.29, 2.75], [0.12, 1.42, 3.62], [0.12, 1.52, 3.62], [1.19, 1.39, 2.75]);
    hull.quad([1.46, 1.33, 1.7], [1.1, 1.39, 2.75], [1.19, 1.39, 2.75], [1.55, 1.33, 1.7]); hull.quad([1.1, 1.39, 2.75], [0.0, 1.52, 3.62], [0.12, 1.52, 3.62], [1.19, 1.39, 2.75]);
    hull.quad([1.46, 1.23, 1.7], [1.55, 1.23, 1.7], [1.19, 1.29, 2.75], [1.1, 1.29, 2.75]); hull.quad([1.1, 1.29, 2.75], [1.19, 1.29, 2.75], [0.12, 1.42, 3.62], [0.0, 1.42, 3.62]);
    // cushion deck fittings: bolted skirt clamps, worn edge, air line
    bolts(hull, [1.63, 1.03, 1.0], [1.63, 1.03, -2.6], 10); hull.mat(MAT.METAL, 0x8f9192).box(1.625, 1.085, -0.75, 0.02, 0.02, 3.6);
    hull.mat(MAT.RUBBER, 0x26282a); rod(hull, [1.5, 1.14, 1.2], [1.55, 1.14, -2.5], 0.035, 5); hull.mat(MAT.METAL, STEEL); for (const z of [0.6, -0.5, -1.6]) hull.box(1.53, 1.14, z, 0.1, 0.09, 0.05);
    // painted draught marks, left over from river-crossing service
    hull.mat(MAT.FLAT, 0xcfccbd); for (let i = 0; i < 3; i++) hull.push(1.462 + i * 0.024, 1.09 + i * 0.07, 1.5, 0, 0, -0.32).box(0, 0, 0, 0.02, 0.025, i % 2 ? 0.12 : 0.2).pop();
    // grab rail for riders along the cabin roof
    hull.mat(MAT.METAL, STEEL); rod(hull, [1.05, 2.29, -2.4], [1.05, 2.29, 0.4], 0.018, 5); for (const z of [-2.4, -1.47, -0.53, 0.4]) hull.box(1.05, 2.22, z, 0.03, 0.14, 0.03);
    // thrust fans on pylons either side of the ramp, with rudders; lamps beneath
    hull.mat(MAT.PAINT, PACT_DK).box(1.17, 1.12, -3.28, 0.3, 0.24, 0.42, { bevel: 0.03 }).box(1.17, 1.72, -3.12, 0.16, 0.5, 0.2);
    hull.push(1.17, 1.72, -3.4, Math.PI / 2); duct(hull, 0.53, 0.36, { ...DUCT, back: 'vanes' }); hull.pop();
    hull.mat(MAT.LIGHT, 0xb02a1c).box(1.17, 1.12, -3.5, 0.2, 0.07, 0.03);
    hull.mat(MAT.METAL, STEEL).box(0.6, 0.86, -3.32, 0.08, 0.16, 0.12);
    // headlamp under a hood on each bow quarter
    hull.mat(MAT.PAINT, PACT_DK).box(0.82, 1.72, 2.5, 0.26, 0.22, 0.24, { bevel: 0.03 }).mat(MAT.LIGHT, 0xfff2cf).cyl(0.82, 1.72, 2.63, 0.08, 0.08, 0.02, 'z', 10);
  });
  // cushion deck and the segmented skirt under it. The stern edge stays clear of the ramp's swing.
  const plan = outline([[0.32, 3.12], [0.95, 2.72], [1.42, 2.15], [1.62, 1.5], [1.62, -2.7], [1.38, -3.12]]);
  hull.mat(MAT.PAINT, PACT_DK); planPlate(hull, plan, 0.98, 1.08); skirt(hull, plan, 0.99, 0.32);
  // splash board standing on the foredeck in a V
  hull.mirror(() => { hull.mat(MAT.PAINT, PACT_LT).push(0.42, 1.74, 2.2, 0, 0.42, 0).box(0, 0, 0, 0.98, 0.34, 0.04, { rx: -0.35 }).mat(MAT.PAINT, PACT_DK).box(-0.2, -0.02, -0.1, 0.04, 0.24, 0.14).box(0.26, -0.02, -0.1, 0.04, 0.24, 0.14).pop(); });
  hull.mat(MAT.METAL, STEEL).box(0, 1.5, 3.7, 0.1, 0.16, 0.14).cyl(0, 1.7, 3.2, 0.05, 0.05, 0.14, 'y', 6).box(0, 1.78, 3.2, 0.26, 0.05, 0.06);   // stem ring and mooring cleat

  // ---- raised, faceted troop cabin
  hull.mat(MAT.PAINT, PACT);
  loft(hull, [
    { z: -2.95, p: [[0, 1.55], [1.26, 1.55], [1.0, 2.02], [0, 2.05]] },
    { z: -2.75, p: [[0, 1.55], [1.33, 1.55], [1.06, 2.16], [0, 2.2]] },
    { z: 0.55, p: [[0, 1.55], [1.33, 1.55], [1.06, 2.16], [0, 2.2]] },
    { z: 1.45, p: [[0, 1.55], [1.02, 1.55], [0.94, 1.66], [0, 1.68]] },
  ]);
  // two crew vision ports in the sloped cabin front
  hull.push(0, 2.2, 0.55, 0.525);
  for (const x of [-0.52, 0.52]) hull.mat(MAT.PAINT, PACT_DK).box(x, 0.03, 0.42, 0.52, 0.1, 0.36, { bevel: 0.03 }).mat(MAT.GLASS, 0x1f2b31).box(x, 0.085, 0.45, 0.38, 0.012, 0.16);
  hull.mat(MAT.PAINT, PACT_DK).box(0, 0.02, 0.42, 0.1, 0.06, 0.7);
  hull.pop();
  // side firing ports, chevrons and the unditching log
  hull.mirror(() => {
    for (const z of [-2.2, -1.35, -0.5]) hull.push(1.21, 1.86, z, 0, 0, 0.42).mat(MAT.PAINT, PACT_DK).cyl(0.0, 0, 0, 0.13, 0.11, 0.07, 'x', 10).mat(MAT.METAL, 0x141516).cyl(0.04, 0, 0, 0.05, 0.05, 0.02, 'x', 6).pop();
    hull.push(1.205, 1.86, 0.25, 0, Math.PI / 2, 0).push(0, 0, 0, -0.42).mat(MAT.FLAT, ORANGE);
    hull.quad([-0.2, -0.17, 0.02], [0.0, 0.05, 0.02], [0.0, 0.2, 0.02], [-0.2, -0.02, 0.02]); hull.quad([0.0, 0.05, 0.02], [0.2, -0.17, 0.02], [0.2, -0.02, 0.02], [0.0, 0.2, 0.02]);
    hull.pop().pop();
  });
  hull.mat(MAT.FLAT, 0x5b4a35).cyl(-1.62, 1.5, -1.0, 0.12, 0.135, 3.1, 'z', 9).mat(MAT.METAL, STEEL);
  for (const z of [-2.1, -1.0, 0.1]) hull.cyl(-1.62, 1.5, z, 0.142, 0.142, 0.05, 'z', 9, false).box(-1.5, 1.44, z, 0.2, 0.05, 0.05);
  hull.mat(MAT.PAINT, PACT_LT).box(1.56, 1.5, -1.55, 0.26, 0.28, 1.5, { bevel: 0.03 }).box(1.56, 1.5, -0.15, 0.26, 0.28, 1.0, { bevel: 0.03 });
  hull.mat(MAT.METAL, STEEL); for (const z of [-2.0, -1.1, -0.4, 0.1]) hull.box(1.7, 1.54, z, 0.03, 0.09, 0.06);
  // roof: long troop hatches, upright snorkel on the left, twin stacks on the right
  hull.mirror(() => { hull.mat(MAT.PAINT, PACT_LT).box(0.47, 2.21, -1.82, 0.78, 0.06, 1.35, { bevel: 0.02, rz: -0.04 }).mat(MAT.METAL, STEEL).box(0.3, 2.26, -1.5, 0.04, 0.05, 0.2).box(0.84, 2.21, -1.4, 0.05, 0.05, 0.14).box(0.84, 2.21, -2.2, 0.05, 0.05, 0.14); });
  hull.mat(MAT.PAINT, PACT_DK).cyl(0.86, 2.55, -2.72, 0.11, 0.11, 0.98, 'y', 10).cyl(0.86, 3.05, -2.72, 0.17, 0.12, 0.1, 'y', 10).box(0.86, 2.2, -2.72, 0.32, 0.1, 0.32);
  hull.mat(MAT.PAINT, PACT_DK).box(-0.84, 2.18, -2.72, 0.34, 0.12, 0.46, { bevel: 0.03 }).mat(MAT.METAL, 0x3b2f28); for (const z of [-2.83, -2.6]) hull.cyl(-0.84, 2.4, z, 0.07, 0.07, 0.4, 'y', 8).push(-0.84, 2.62, z, 0.5).cyl(0, 0, 0, 0.085, 0.07, 0.14, 'y', 8).pop();
  // spare fan blades racked across the cabin front
  hull.push(0, 2.2, 0.55, 0.525).mat(MAT.METAL, 0x6f7376); for (let i = 0; i < 3; i++) hull.box(0, 0.075, 0.72 + i * 0.11, 1.26 - i * 0.1, 0.03, 0.09, { rx: 0.35 }); hull.mat(MAT.FABRIC, 0x2e2b22); for (const x of [-0.42, 0.42]) hull.box(x, 0.07, 0.83, 0.06, 0.11, 0.36); hull.pop();
  // engine-deck louvres for the engine under the rear floor
  hull.mat(MAT.PAINT, PACT_DK).box(0, 1.6, -3.12, 1.5, 0.05, 0.3).mat(MAT.METAL, 0x141516).box(0, 1.63, -3.12, 1.36, 0.015, 0.2).mat(MAT.PAINT, PACT); for (let i = 0; i < 6; i++) hull.box(-0.55 + i * 0.22, 1.64, -3.12, 0.04, 0.03, 0.22);
  // driver's hatch on the foredeck, tow cable, tarpaulin
  hull.mat(MAT.PAINT, PACT_LT).cyl(0.44, 1.65, 1.68, 0.29, 0.26, 0.09, 'y', 8).mat(MAT.PAINT, PACT_DK).box(0.44, 1.7, 1.95, 0.24, 0.12, 0.1).mat(MAT.GLASS, 0x1f2b31).box(0.44, 1.71, 2.005, 0.19, 0.06, 0.015);
  hull.mat(MAT.PAINT, PACT_DK).box(-0.44, 1.64, 1.72, 0.6, 0.06, 0.5, { bevel: 0.02 });
  hull.mat(MAT.METAL, 0x46423a); const cb: [number, number, number][] = [[-1.18, 1.68, 1.2], [-0.9, 1.68, 2.1], [-0.3, 1.7, 2.75], [0.3, 1.7, 2.75], [0.9, 1.68, 2.1], [1.18, 1.68, 1.2]]; for (let i = 0; i < 5; i++) rod(hull, cb[i], cb[i + 1], 0.022, 5);
  roll(hull, 0, 2.33, -2.72, 0.13, 1.1, 0x55574f);
  hull.mat(MAT.FABRIC, 0x4f5049).box(-0.52, 2.33, -1.3 - r() * 0.2, 0.44, 0.2, 0.5, { bevel: 0.07, ry: 0.15 });
  hull.mat(MAT.METAL, STEEL).cyl(-0.9, 2.25, -0.5, 0.05, 0.04, 0.18, 'y', 6).mat(MAT.METAL, DARK); rod(hull, [-0.9, 2.3, -0.5], [-0.98, 4.2, -0.75], 0.013, 4);
  // dark troop bay behind the doors
  hull.mat(MAT.FLAT, 0x1f2122).box(0, 1.24, -3.29, 1.1, 0.68, 0.03);

  const ramp = new Geo().mat(MAT.PAINT, PACT_LT).box(0, 0.36, -0.04, 1.2, 0.74, 0.08, { bevel: 0.025 }).mat(MAT.PAINT, PACT_DK).box(0, 0.36, -0.085, 0.05, 0.68, 0.03);
  ramp.mirror(() => { ramp.mat(MAT.METAL, STEEL).box(0.12, 0.4, -0.11, 0.05, 0.18, 0.05).box(0.56, 0.18, -0.09, 0.08, 0.08, 0.04).box(0.56, 0.56, -0.09, 0.08, 0.08, 0.04).mat(MAT.PAINT, PACT_DK).cyl(0.33, 0.46, -0.09, 0.1, 0.1, 0.04, 'z', 8); });
  ramp.mat(MAT.METAL, STEEL).cyl(0, 0.0, -0.04, 0.04, 0.04, 1.1, 'x', 6);

  // ---- open-topped gun ring with a tall angular shield
  const t = new Geo().mat(MAT.PAINT, PACT_DK).cyl(0, 0.05, 0, 0.52, 0.5, 0.14, 'y', 12).mat(MAT.PAINT, PACT_LT).cyl(0, 0.13, -0.05, 0.4, 0.38, 0.04, 'y', 12);
  t.mat(MAT.PAINT, PACT);
  t.box(0, 0.2, 0.42, 0.72, 0.2, 0.05, { rx: -0.22 });
  t.mirror(() => {
    t.push(0.27, 0.46, 0.38, -0.22).box(0, 0, 0, 0.36, 0.62, 0.05, { taper: [0.8, 1], shear: [-0.04, 0] }).pop();
    t.push(0.6, 0.4, 0.22, -0.12, 0.85).box(0, 0, 0, 0.48, 0.58, 0.045, { taper: [0.75, 1] }).pop();
    t.mat(MAT.METAL, STEEL).box(0.42, 0.24, 0.16, 0.04, 0.05, 0.4).mat(MAT.PAINT, PACT);
    t.mat(MAT.METAL, 0x35363a); for (let i = 0; i < 2; i++) t.push(0.72 + i * 0.02, 0.18, 0.12 - i * 0.14, -0.6, 0.9).cyl(0, 0, 0.05, 0.05, 0.055, 0.24, 'z', 7).pop(); t.mat(MAT.PAINT, PACT);
  });
  t.push(0, 0.66, 0.35, -0.22).mat(MAT.FLAT, ORANGE); t.quad([-0.16, -0.0, 0.04], [0, 0.1, 0.04], [0, 0.18, 0.04], [-0.16, 0.08, 0.04]); t.quad([0, 0.1, 0.04], [0.16, 0.0, 0.04], [0.16, 0.08, 0.04], [0, 0.18, 0.04]); t.mat(MAT.PAINT, PACT).box(0, 0.1, 0, 0.3, 0.2, 0.05).pop();
  t.mat(MAT.FABRIC, 0x3c3b36).box(0, 0.3, -0.42, 0.42, 0.3, 0.06, { rx: 0.15, bevel: 0.02 });
  const gun = new Geo().mat(MAT.METAL, 0x2d2e30).box(0, 0, -0.06, 0.13, 0.18, 0.62, { bevel: 0.02 }).cyl(0, 0, 0.62, 0.042, 0.036, 0.78, 'z', 9).cyl(0, 0, 1.2, 0.027, 0.026, 0.44, 'z', 8).cyl(0, 0, 1.49, 0.055, 0.055, 0.16, 'z', 8).cyl(0, -0.085, 0.5, 0.022, 0.022, 0.56, 'z', 6);
  gun.mirror(() => gun.box(0.07, 0, -0.45, 0.03, 0.14, 0.12)); gun.mat(MAT.PAINT, PACT_DK).box(-0.2, -0.04, -0.02, 0.24, 0.24, 0.34, { bevel: 0.02 });
  return {
    parts: [{ name: 'hull', geo: hull }, { name: 'ramp', geo: ramp, pivot: [0, 0.87, -3.31] }, { name: 'turret', geo: t, pivot: [0, 2.19, -0.1] }, { name: 'gun', geo: gun, pivot: [0, 0.42, 0.34], parent: 'turret' }],
    muzzles: [{ part: 'gun', at: [0, 0, 1.58] }], exhaust: [-0.84, 2.7, -2.72],
  };
}

export const models: Record<string, (r: () => number) => Model> = { m113: m113as4, m113_e: tarn };
