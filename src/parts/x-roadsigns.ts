// Road signs. Green direction signs before the junctions where the ways to the command points part, and one on the way out of each base.
// Everything written on them is worked out from the map's own roads: distances are metres by road from the sign to the nearest capture circle of a point,
// arrows are the turn a driver reading the sign must make at the junction ahead. Where that cannot be said truthfully there is no sign.
// Signs are scenery: they never block, hide or slow anything, they only collect bullet holes and lean.
import { Geo, MAT, type Model } from '../render/kit';
import { SIZE, cellAt, clamp, dist } from '../sim/core';
import { S, brief, segDist } from '../sim/maps'; import { BIG, REACH } from '../sim/pit';
import type { Ext } from '../sim/ext';
import type { World } from '../sim/world';

type P2 = [number, number];
/** a: turn at the junction in eighths of a circle, clockwise. 0 ahead, 2 right, -2 left */
export interface Row { name: string; m: number; a: number; p: number }
export interface Sign { x: number; z: number; /** where on the road it is read */ rx: number; rz: number; ry: number; w: number; base: boolean; rows: Row[]; holes: number; /** radians, tipping forward and sideways */ pitch: number; roll: number; /** when a vehicle last clipped it */ hit: number }
interface St { signs: Sign[]; holes: number; blasts: number; clipped: number }

// ---------------------------------------------------------------- the road network
interface Net { x: number[]; z: number[]; to: number[][]; /** metres of each link in `to` */ len: number[][] }
function network(w: World): Net {
  const g: Net = { x: [], z: [], to: [], len: [] }, roads = w.map.roads.filter(r => r.kind !== 'rail');
  const node = (x: number, z: number) => { for (let i = 0; i < g.x.length; i++) if (Math.abs(g.x[i] - x) < 0.8 && Math.abs(g.z[i] - z) < 0.8) return i; g.x.push(x); g.z.push(z); g.to.push([]); g.len.push([]); return g.x.length - 1; };
  const open = (i: number) => w.nav.passable(1, g.x[i], g.z[i]);
  const link = (a: number, b: number) => { // only where a vehicle can really drive. Round a building that stands on the road (the silos at Harvest) if the detour is short
    if (a === b || g.to[a].includes(b)) return; let L = dist(g.x[a], g.z[a], g.x[b], g.z[b]), ok = true; for (let i = 0; i <= 4; i++) if (!w.nav.passable(1, g.x[a] + ((g.x[b] - g.x[a]) * i) / 4, g.z[a] + ((g.z[b] - g.z[a]) * i) / 4)) ok = false;
    if (!ok) { if (!open(a) || !open(b)) return; const p = w.nav.path(1, g.x[a], g.z[a], g.x[b], g.z[b]); if (!p) return; let q = 0, x = g.x[a], z = g.z[a]; for (const e of p) { q += dist(x, z, e[0], e[1]); x = e[0]; z = e[1]; } if (q > L + 30) return; L = Math.max(L, q); }
    g.to[a].push(b); g.to[b].push(a); g.len[a].push(L); g.len[b].push(L);
  };
  const joins: [P2, P2][] = [];
  const cuts = roads.map(r => r.pts.slice(1).map((): number[] => [0, 1]));
  for (let i = 0; i < roads.length; i++) for (let j = 0; j < roads.length; j++) if (i !== j) for (let q = 1; q < roads[j].pts.length; q++) {
    const c = roads[j].pts[q - 1], d = roads[j].pts[q], ex = d[0] - c[0], ez = d[1] - c[1], L = ex * ex + ez * ez; if (L < 0.01) continue;
    for (let p = 1; p < roads[i].pts.length; p++) { const a = roads[i].pts[p - 1], b = roads[i].pts[p], dx = b[0] - a[0], dz = b[1] - a[1], k = dx * ez - dz * ex; if (Math.abs(k) < 1e-6) continue; const t = ((c[0] - a[0]) * ez - (c[1] - a[1]) * ex) / k, u = ((c[0] - a[0]) * dz - (c[1] - a[1]) * dx) / k; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) { cuts[i][p - 1].push(t); cuts[j][q - 1].push(u); } }
    for (const e of [roads[i].pts[0], roads[i].pts[roads[i].pts.length - 1]]) { const t = clamp(((e[0] - c[0]) * ex + (e[1] - c[1]) * ez) / L, 0, 1), f: P2 = [c[0] + ex * t, c[1] + ez * t]; if (dist(e[0], e[1], f[0], f[1]) < (roads[i].w + roads[j].w) / 2) { cuts[j][q - 1].push(t); joins.push([e, f]); } }
  }
  roads.forEach((r, i) => cuts[i].forEach((ts, p) => {
    const a = r.pts[p], b = r.pts[p + 1], L = dist(a[0], a[1], b[0], b[1]), n = Math.max(1, Math.ceil(L / 6)); for (let k = 1; k < n; k++) ts.push(k / n); ts.sort((q, s) => q - s);
    let last = -1; for (const t of ts) { const k = node(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); if (!open(k)) continue; if (last >= 0) link(last, k); last = k; }
  }));
  for (const [a, b] of joins) link(node(a[0], a[1]), node(b[0], b[1]));
  return g;
}
/** Shortest way by road from everywhere to one point. next is -1 where the driver leaves the road for the circle. */
interface Way { d: number[]; next: number[]; end: P2[] }
function way(g: Net, circles: { x: number; z: number; r: number }[]): Way {
  const n = g.x.length, d = new Array<number>(n).fill(Infinity), next = new Array<number>(n).fill(-1), end = new Array<P2>(n).fill([0, 0]), done = new Uint8Array(n);
  for (const c of circles) { let near = 1e9; for (let i = 0; i < n; i++) near = Math.min(near, dist(g.x[i], g.z[i], c.x, c.z)); if (near > 45) continue; for (let i = 0; i < n; i++) { const q = dist(g.x[i], g.z[i], c.x, c.z); if (q <= Math.max(c.r, near + 0.01) && q < d[i]) { d[i] = q; end[i] = [c.x, c.z]; } } }
  for (;;) { let b = -1; for (let i = 0; i < n; i++) if (!done[i] && d[i] < Infinity && (b < 0 || d[i] < d[b])) b = i; if (b < 0) break; done[b] = 1; for (let k = 0; k < g.to[b].length; k++) { const j = g.to[b][k], q = d[b] + g.len[b][k]; if (q < d[j] - 1e-6) { d[j] = q; next[j] = b; end[j] = end[b]; } } }
  return { d, next, end };
}
/** Spot m metres along the way from node i. */
function along(g: Net, q: Way, i: number, m: number): P2 { while (m > 0) { const j = q.next[i], x = j < 0 ? q.end[i][0] : g.x[j], z = j < 0 ? q.end[i][1] : g.z[j], L = dist(g.x[i], g.z[i], x, z); if (L >= m || j < 0) { const t = L > 0 ? Math.min(1, m / L) : 0; return [g.x[i] + (x - g.x[i]) * t, g.z[i] + (z - g.z[i]) * t]; } m -= L; i = j; } return [g.x[i], g.z[i]]; }

// ---------------------------------------------------------------- wording and siting
const GONE = 75;     // closer than this you can see the place
const SILLY = 2.2;   // a road this much longer than the straight line is no help to anyone
function compose(w: World, g: Net, ways: Way[], a: number, b: number, reach: number, base: boolean): Sign | null {
  const on = w.points.map((_, i) => i).filter(i => ways[i].next[a] === b && ways[i].d[a] >= GONE && ways[i].d[a] < SILLY * dist(g.x[a], g.z[a], ...ways[i].end[a])); if (on.length < (base ? 1 : 2)) return null;
  // follow the ways together until they part
  let j = a, run = 0, prev = a, parted = false; for (;;) { const n = ways[on[0]].next[j]; if (on.some(i => ways[i].next[j] !== n)) { parted = true; break; } if (n < 0) break; run += dist(g.x[j], g.z[j], g.x[n], g.z[n]); prev = j; j = n; if (run > reach) break; }
  parted &&= run <= reach; if (!base && !parted) return null; if (parted && run < 12) return null;
  const A: P2 = [g.x[a], g.z[a]], f = along(g, ways[on[0]], a, 8), hl = dist(A[0], A[1], f[0], f[1]); if (hl < 4) return null; const hx = (f[0] - A[0]) / hl, hz = (f[1] - A[1]) / hl;
  const rows: Row[] = [];
  for (const i of on) {
    let t = 0;
    if (parted) { const J: P2 = [g.x[j], g.z[j]], o = along(g, ways[i], j, 18), ax = J[0] - g.x[prev], az = J[1] - g.z[prev], ox = o[0] - J[0], oz = o[1] - J[1]; t = Math.round(Math.atan2(ox * -az + oz * ax, ox * ax + oz * az) / (Math.PI / 4)); if (Math.abs(t) > 3) return null; }
    rows.push({ name: brief(w.points[i].name), m: Math.max(50, Math.round(ways[i].d[a] / 50) * 50), a: t, p: i });
  }
  if (!base && new Set(rows.map(r => r.a)).size < 2) return null;
  rows.sort((p, q) => rank(p.a) - rank(q.a) || p.m - q.m);
  const W = layout(rows).w;
  // on the left of the road, facing the driver; on the right only if the left is taken
  for (const side of [1, -1]) for (const gap of [1, 2.2, 3.6]) {
    let rw = 6; for (const r of w.map.roads) for (let p = 1; p < r.pts.length; p++) if (r.kind !== 'rail' && segDist(A[0], A[1], r.pts[p - 1], r.pts[p]) < 1) rw = Math.max(rw, r.w);
    const o = side * (rw / 2 + gap + W / 2), x = A[0] + hz * o, z = A[1] - hx * o; if (clear(w, x, z, hx, hz, W, A)) return { x, z, rx: A[0], rz: A[1], ry: Math.atan2(-hx, -hz), w: W, base, rows, holes: 0, pitch: 0, roll: 0, hit: -99 };
  }
  return null;
}
/** Ahead on top, then left, then right, as on any real one. */
const rank = (a: number) => (a === 0 ? 0 : a < 0 ? 1 : 2);
function clear(w: World, x: number, z: number, hx: number, hz: number, W: number, A: P2): boolean {
  const e0: P2 = [x + hz * W / 2, z - hx * W / 2], e1: P2 = [x - hz * W / 2, z + hx * W / 2], m = w.map;
  if (Math.min(e0[0], e1[0], e0[1], e1[1]) < 8 || Math.max(e0[0], e1[0], e0[1], e1[1]) > 632 || Math.abs(w.ground(...e0) - w.ground(...e1)) > 1.1) return false;
  for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) for (const f of [-2.5, 0, 2.5]) { const px = x + hz * W * k + hx * f, pz = z - hx * W * k + hz * f, c = cellAt(px, pz); if (w.solidH[c] > 0 || m.surf[c] === S.WATER) return false; if (f === 0) for (const r of m.roads) for (let p = 1; p < r.pts.length; p++) if (segDist(px, pz, r.pts[p - 1], r.pts[p]) < r.w / 2 + 0.5) return false; }
  for (const p of m.points) for (const c of p.circles) if (segDist(c.x, c.z, e0, e1) < c.r + 2) return false;
  for (const p of m.props) if (segDist(p.x, p.z, e0, e1) < 2) return false;
  for (const f of m.fences) for (const e of [e0, [x, z] as P2, e1]) if (segDist(e[0], e[1], [f.x0, f.z0], [f.x1, f.z1]) < 1) return false;
  // nothing between the driver and the face, from 28 m out
  const eye: P2 = [A[0] - hx * 28, A[1] - hz * 28]; for (const t of m.trees) if (segDist(t.x, t.z, e0, e1) < 2.6 || segDist(t.x, t.z, eye, [x, z]) < 1.8) return false;
  for (let i = 1; i < 10; i++) if (w.solidH[cellAt(eye[0] + ((x - eye[0]) * i) / 10, eye[1] + ((z - eye[1]) * i) / 10)] > 0) return false;
  return true;
}
export function survey(w: World): Sign[] {
  const g = network(w), ways = w.points.map(p => way(g, p.circles)), out: Sign[] = [], far = (s: Sign, m: number) => out.every(o => dist(o.x, o.z, s.x, s.z) > m);
  for (const b of w.map.bases) { // first good spot on the road out
    let n = -1; for (let i = 0; i < g.x.length; i++) if (g.to[i].length && (n < 0 || dist(g.x[i], g.z[i], b.x, b.z) < dist(g.x[n], g.z[n], b.x, b.z))) n = i;
    let best: Sign | null = null;
    if (n >= 0) for (const q of ways) for (let i = n, k = 0; i >= 0 && k < 40; i = q.next[i], k++) { const D = dist(g.x[i], g.z[i], b.x, b.z); if (D < b.r - 12 || q.next[i] < 0) continue; if (D > b.r + 60) break; const s = compose(w, g, ways, i, q.next[i], 45, true); if (s && (!best || s.rows.length > best.rows.length)) best = s; }
    if (best && far(best, 30)) out.push(best);
  }
  const all: { s: Sign; v: number }[] = [];
  for (let a = 0; a < g.x.length; a++) for (const b of g.to[a]) { if (!ways.some(q => q.next[a] === b)) continue; const s = compose(w, g, ways, a, b, 30, false); if (s) all.push({ s, v: s.rows.length * 2 + new Set(s.rows.map(r => r.a)).size - dist(s.x, s.z, SIZE / 2, SIZE / 2) / 400 }); }
  all.sort((p, q) => q.v - p.v || p.s.x - q.s.x || p.s.z - q.s.z); for (const { s } of all) if (out.length < 8 && far(s, 70)) out.push(s);
  return out;
}

// ---------------------------------------------------------------- lettering: strokes on a grid, x then y. Baseline 2, small letters to 7, capitals to 9
const F: Record<string, string> = {
  A: '02 29 42|14 34', B: '02 09 39 48 47 36 06|36 45 43 32 02', C: '48 39 19 08 03 12 32 43', D: '02 09 29 47 44 22 02', E: '42 02 09 49|06 36', F: '02 09 49|06 36', G: '48 39 19 08 03 12 32 43 45 25', H: '02 09|42 49|06 46', I: '02 09', J: '39 33 22 12 03', K: '02 09|49 05|15 42', L: '09 02 42', M: '02 09 25 49 42', N: '02 09 42 49', O: '12 03 08 19 39 48 43 32 12', P: '02 09 39 48 46 35 05', Q: '12 03 08 19 39 48 43 32 12|24 42', R: '02 09 39 48 46 35 05|25 42', S: '48 39 19 08 07 16 36 45 43 32 12 03', T: '09 49|29 22', U: '09 03 12 32 43 49', V: '09 22 49', W: '09 12 27 32 49', X: '02 49|09 42', Y: '09 26 49|26 22', Z: '09 49 02 42',
  a: '07 27 36 32|35 15 04 03 12 22 33', b: '09 02 22 33 36 27 07', c: '36 27 17 06 03 12 22 33', d: '39 32 12 03 06 17 37', e: '05 35 36 27 17 06 03 12 32', f: '29 18 12|07 27', g: '37 31 20 10|37 17 06 03 12 32', h: '09 02|06 17 27 36 32', i: '07 02|09 09', j: '17 11 00|19 19', k: '09 02|37 04|15 32', l: '09 02', m: '07 02|06 17 26 22|26 37 46 42', n: '07 02|06 17 27 36 32', o: '12 03 06 17 27 36 33 22 12', p: '07 00|07 27 36 33 22 02', q: '37 30|37 17 06 03 12 32', r: '07 02|05 17 27', s: '36 27 17 06 15 25 34 33 22 12 03', t: '18 13 22|07 27', u: '07 03 12 22 33|37 32', v: '07 22 47', w: '07 12 25 32 47', x: '07 32|02 37', y: '07 22|47 10', z: '07 37 02 32',
  0: '12 03 08 19 29 38 33 22 12', 1: '07 19 12', 2: '08 19 29 38 36 02 32', 3: '08 19 29 38 37 26 16|26 35 33 22 12 03', 4: '22 29 04 34', 5: '39 09 06 26 35 33 22 12 03', 6: '38 29 19 08 03 12 22 33 35 26 06', 7: '09 39 12', 8: '16 07 08 19 29 38 37 26 16 05 03 12 22 33 35 26', 9: '03 12 22 33 38 29 19 08 06 15 35',
};
const U = 0.056, STROKE = 0.072, PITCH = 0.7, FOOT = 1.7;   // capitals 39 cm high, a touch over life size so they can be read
const wide = (t: string) => { let n = 0; for (const c of t) n += F[c] ? Math.max(...F[c].split(/[ |]/).map(q => +q[0])) + 1.7 : 3; return Math.max(0, n - 1.7) * U; };
function layout(rows: Row[]) { const name = Math.max(...rows.map(r => wide(r.name))), m = Math.max(...rows.map(r => wide(r.m + ' m'))), L = rows.some(r => r.a <= 0) ? 0.72 : 0, R = rows.some(r => r.a > 0) ? 0.72 : 0; return { name, m, L, R, w: 0.3 * 2 + L + name + 0.4 + m + R, h: rows.length * PITCH + 0.26 }; }
function stroke(g: Geo, x0: number, y0: number, x1: number, y1: number, z: number, t = STROKE) { const l = Math.hypot(x1 - x0, y1 - y0), ux = l > 0 ? (x1 - x0) / l : 1, uy = l > 0 ? (y1 - y0) / l : 0, e = t * 0.4, h = t / 2; x0 -= ux * e; y0 -= uy * e; x1 += ux * e; y1 += uy * e; g.quad([x0 + uy * h, y0 - ux * h, z], [x1 + uy * h, y1 - ux * h, z], [x1 - uy * h, y1 + ux * h, z], [x0 - uy * h, y0 + ux * h, z]); }
function write(g: Geo, t: string, x: number, y: number, z: number) { for (const c of t) { if (F[c]) for (const l of F[c].split('|')) { const p = l.split(' '); for (let i = 1; i < p.length; i++) stroke(g, x + +p[i - 1][0] * U, y + (+p[i - 1][1] - 2) * U, x + +p[i][0] * U, y + (+p[i][1] - 2) * U, z); } x += wide(c) + 1.7 * U; if (!F[c]) x += (3 - 1.7) * U - wide(c); } }
/** Origin on the ground between the posts, face towards +Z. */
function board(rows: Row[]): Geo {
  const L = layout(rows), g = new Geo(), y0 = FOOT, cy = y0 + L.h / 2, z = 0.055;
  g.mat(MAT.FLAT, 0x8b8e8b); for (const s of [-1, 1]) g.cyl(s * L.w * 0.32, (y0 + L.h) / 2 - 0.3, -0.06, 0.06, 0.06, y0 + L.h + 0.5, 'y', 7);
  g.box(0, cy, 0, L.w, L.h, 0.04).mat(MAT.FLAT, 0x0a5f38).quad([-L.w / 2, y0, 0.03], [L.w / 2, y0, 0.03], [L.w / 2, y0 + L.h, 0.03], [-L.w / 2, y0 + L.h, 0.03]).mat(MAT.FLAT, 0xf2f3ee);
  const bx = L.w / 2 - 0.09, b0 = y0 + 0.09, b1 = y0 + L.h - 0.09; stroke(g, -bx, b0, bx, b0, z, 0.05); stroke(g, -bx, b1, bx, b1, z, 0.05); stroke(g, -bx, b0, -bx, b1, z, 0.05); stroke(g, bx, b0, bx, b1, z, 0.05);
  rows.forEach((r, i) => {
    const y = y0 + L.h - 0.13 - (i + 0.5) * PITCH, x = -L.w / 2 + 0.3, a = -r.a * Math.PI / 4, c = Math.cos(a), s = Math.sin(a), ax = r.a > 0 ? L.w / 2 - 0.3 - 0.26 : x + 0.26, T = (px: number, py: number, qx: number, qy: number) => stroke(g, ax + px * c - py * s, y + px * s + py * c, ax + qx * c - qy * s, y + qx * s + qy * c, z, 0.09);
    T(0, -0.25, 0, 0.22); T(-0.17, 0.05, 0, 0.23); T(0.17, 0.05, 0, 0.23);
    write(g, r.name, x + L.L, y - 3.5 * U, z); const d = r.m + ' m'; write(g, d, L.w / 2 - 0.3 - L.R - wide(d), y - 3.5 * U, z);
  });
  return g;
}
const HOLES = 14, HOLE_TRIS = 24;
/** Every hole a sign can collect, drawn a few at a time: bare metal ring, dark middle, both faces. */
function holes(sg: Sign, seed: number): Geo {
  const g = new Geo(), h = sg.rows.length * PITCH + 0.26, rnd = (n: number) => { const v = Math.sin((seed * 17 + n) * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i < HOLES; i++) { const x = (rnd(i * 3) - 0.5) * (sg.w - 0.4), y = FOOT + 0.2 + rnd(i * 3 + 1) * (h - 0.4), k = 0.7 + rnd(i * 3 + 2) * 0.7; for (const f of [1, -1]) for (const [c, r, z] of [[0xa9aaa4, 0.075, 0.07], [0x14130f, 0.045, 0.082]] as const) { g.mat(MAT.FLAT, c); for (let q = 0; q < 6; q++) { const a = (q * Math.PI) / 3 * f, b = ((q + 1) * Math.PI) / 3 * f; g.tri([x, y, z * f], [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k, z * f], [x + Math.cos(b) * r * k, y + Math.sin(b) * r * k, z * f]); } } }
  return g;
}
export const budget = 3000;
export const models: Record<string, (r: () => number) => Model> = { x_roadsigns_sample: () => { const rows: Row[] = [{ name: 'Main Street Bridge', m: 250, a: 0, p: 0 }, { name: 'Shopping Wharf', m: 1400, a: -2, p: 1 }, { name: 'Caravan Park Ford', m: 350, a: 1, p: 2 }], g = board(rows); g.add(holes({ rows, w: layout(rows).w } as Sign, 3)); return { parts: [{ name: 'hull', geo: g }] }; } };

/** A shove at a sign from direction (dx, dz), a unit vector. */
function shove(s: Sign, dx: number, dz: number, k: number) { const f = Math.sin(s.ry) * dx + Math.cos(s.ry) * dz, l = Math.cos(s.ry) * dx - Math.sin(s.ry) * dz; s.pitch = clamp(s.pitch + k * f, -1.5, 1.5); if (Math.abs(s.pitch) > 0.95) s.pitch = 1.5 * Math.sign(s.pitch); s.roll = clamp(s.roll - k * l * 0.4, -0.3, 0.3); }

export const ext: Ext<St> = {
  id: 'roadsigns', name: 'Road signs', blurb: 'Green signs at junctions point the true way to each command point, and wear the battle.',
  state: w => ({ signs: survey(w), holes: 0, blasts: 0, clipped: 0 }),
  sim: {
    on(w, e, s, r) {
      if (e.t === 'shot') {
        const u = w.units.get(e.u); if (!u || u.def.cls === 'air') return;
        for (const q of s.signs) if (q.holes < HOLES) {
          const dx = e.tx - u.x, dz = e.tz - u.z, t = ((q.x - u.x) * dx + (q.z - u.z) * dz) / (dx * dx + dz * dz || 1); if (t < 0.03 || t > 1.25) continue;
          if (dist(u.x + dx * t, u.z + dz * t, q.x, q.z) > q.w / 2 + 1.5) continue; const y = u.y + 1.6 + (e.ty - u.y - 1.6) * t - w.ground(q.x, q.z); if (y > 0.3 && y < 5.5 && r.chance(0.3)) { q.holes++; s.holes++; }
        }
      } else if (e.t === 'boom' && e.size !== 'air') for (const q of s.signs) {
        const d = dist(e.x, e.z, q.x, q.z), R = e.r * 1.5 + 5; if (d > R) continue; const k = 1 - d / R, n = Math.min(HOLES - q.holes, Math.ceil(k * (e.size === 'small' ? 1 : 4)));
        if (e.size !== 'small') { shove(q, (q.x - e.x) / (d || 1), (q.z - e.z) / (d || 1), k * (e.size === 'bomb' || e.size === 'nuke' ? 2.4 : e.size === 'arty' ? 0.9 : 0.4)); s.blasts++; } q.holes += n; s.holes += n;
      }
    },
    second(w, s) { // clipped by a passing vehicle
      for (const u of w.list) if ((u.state === 'active') && u.def.cls !== 'inf' && u.def.cls !== 'air' && (u.x !== u.px || u.z !== u.pz)) for (const q of s.signs) { if (w.time - q.hit < 10 || Math.abs(q.pitch) > 1.4 || dist(u.x, u.z, q.x, q.z) > q.w / 2 + 2) continue; const cx = Math.cos(q.ry) * q.w * 0.35, cz = -Math.sin(q.ry) * q.w * 0.35; if (segDist(u.x, u.z, [q.x - cx, q.z - cz], [q.x + cx, q.z + cz]) < 2) { const l = Math.hypot(u.x - u.px, u.z - u.pz); shove(q, (u.x - u.px) / l, (u.z - u.pz) / l, 0.22); q.hit = w.time; s.clipped++; } }
    },
  },
  view: {
    init(v, w, s) {
      v.mem.b = s.signs.map((q, i) => { const g = new v.THREE.Group(), m = v.mesh(board(q.rows), 2, 0.3), h = v.mesh(holes(q, i), 2, 0.3); h.geometry.setDrawRange(0, 0); h.visible = false; m.castShadow = true; g.add(m, h); g.position.set(q.x, v.ground(q.x, q.z), q.z); g.rotation.set(0, q.ry, 0, 'YXZ'); v.root.add(g); return { g, h, n: 0 }; });
      v.mem.sink = (x: number, z: number, r: number) => s.signs.forEach((q, i) => { const d = dist(q.x, q.z, x, z), g = v.mem.b[i].g; if (d > r * REACH) return; g.position.y = v.ground(q.x, q.z); if (d < r) g.visible = false; /* under the soil */ }); for (const p of w.pits) v.mem.sink(p.x, p.z, p.r);
    },
    event(v, _w, e) { if (e.t === 'crater' && e.r >= BIG) v.mem.sink(e.x, e.z, e.r); },
    frame(v, w, s, dt) { // damage shows only once the player's side can see the place
      for (let i = 0; i < s.signs.length; i++) { const q = s.signs[i], b = v.mem.b[i], e = b.g.rotation; if (q.holes === b.n && Math.abs(e.x - q.pitch) + Math.abs(e.z - q.roll) < 0.002) continue; if (!v.seeGround(q.x, q.z)) continue; if (q.holes !== b.n) { b.n = q.holes; b.h.visible = true; b.h.geometry.setDrawRange(0, b.n * HOLE_TRIS * 3); } const k = Math.min(1, dt * 7); e.x += (q.pitch - e.x) * k; e.z += (q.roll - e.z) * k; }
    },
  },
  probe: (w, s) => ({ signs: s.signs.length, baseSigns: s.signs.filter(q => q.base).length, rows: s.signs.reduce((a, q) => a + q.rows.length, 0), bulletHoles: s.holes, blasts: s.blasts, clipped: s.clipped, leaning: s.signs.filter(q => Math.abs(q.pitch) + Math.abs(q.roll) > 0.08).length, flat: s.signs.filter(q => Math.abs(q.pitch) > 1.4).length }),
};
