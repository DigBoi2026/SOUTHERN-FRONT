// Fine detail on the aircraft: rivets, hatches, stains, stencils and the few small things that move.
// The Australian ones have been worked hard: oil, soot, doublers and tape. The Pact's are clean: flush fasteners, index marks, neat dim lamps.
import { MAT, type Geo } from '../render/kit';
import { C, aerial, bolts, cloth, fan, handle, lamp, lens, patch, ring, rod, sag, tally, text } from '../render/bits';
import type { Detail, DetailFile, Rig } from '../render/details';

type V = [number, number, number];
interface Hit { p: V; n: V }
type Draw = (g: Geo) => void;
const PI = Math.PI, SIDES = [1, -1] as const;

// ---------------------------------------------------------------- finding the skin
/** Where a line along an axis first meets a face looking back at it, and which way that face looks. Unlike the rig's own probe it can be told
 *  to pass over anything standing further out than lim (wings, pods, wheels), and it knows the slope. */
function probe(k: Rig, ax: 0 | 1 | 2, from: 1 | -1, u: number, v: number, lim = 99): Hit {
  const p = k['base'].pos, a1 = (ax + 1) % 3, a2 = (ax + 2) % 3; let best = -Infinity, n: V = [0, 0, 0]; n[ax] = from;
  for (let i = 0; i < p.length; i += 9) {
    const x0 = p[i + a1], y0 = p[i + a2], x1 = p[i + 3 + a1], y1 = p[i + 3 + a2], x2 = p[i + 6 + a1], y2 = p[i + 6 + a2], d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2); if (d * from < 1e-6) continue;
    const s = ((y1 - y2) * (u - x2) + (x2 - x1) * (v - y2)) / d, t = ((y2 - y0) * (u - x2) + (x0 - x2) * (v - y2)) / d; if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) continue;
    const h = (s * p[i + ax] + t * p[i + 3 + ax] + (1 - s - t) * p[i + 6 + ax]) * from; if (h > lim || h <= best) continue; best = h;
    const e: V = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], f: V = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], q: V = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...q); n = [q[0] / l, q[1] / l, q[2] / l];
  }
  if (best === -Infinity) { k.missed++; best = from > 0 ? k.hi[ax] : -k.lo[ax]; } const o: V = [0, 0, 0]; o[ax] = best * from; o[a1] = u; o[a2] = v; return { p: o, n };
}
const flank = (k: Rig, s: 1 | -1, y: number, z: number, lim?: number) => probe(k, 0, s, y, z, lim);
const deck = (k: Rig, x: number, z: number, lim?: number) => probe(k, 1, 1, z, x, lim);
const keel = (k: Rig, x: number, z: number, lim?: number) => probe(k, 1, -1, z, x, lim);
const off = (h: Hit, d: number): V => [h.p[0] + h.n[0] * d, h.p[1] + h.n[1] * d, h.p[2] + h.n[2] * d];
/** Draw with +Z out of the skin and +Y up it. */
function wall(g: Geo, h: Hit, out: number, fn: Draw, roll = 0): void { g.push(...off(h, out), -Math.asin(h.n[1]), Math.atan2(h.n[0], h.n[2]), 0).push(0, 0, 0, 0, 0, roll); fn(g); g.pop().pop(); }
/** Draw with +Y out of the skin, turned about it by yaw. */
function floor(g: Geo, h: Hit, out: number, fn: Draw, yaw = 0): void { g.push(...off(h, out), Math.atan2(h.n[2], h.n[1]), 0, -Math.asin(h.n[0])).push(0, 0, 0, 0, yaw); fn(g); g.pop().pop(); }
/** Lies flat on the deck, readable from behind the tail (up = forward). */
const flat = (g: Geo, h: Hit, out: number, fn: Draw, yaw = 0) => floor(g, h, out, q => { q.push(0, 0, 0, -PI / 2, 0, 0); fn(q); q.pop(); }, yaw);

// ---------------------------------------------------------------- things that lie on it
type Find = (a: number, b: number) => Hit;
/** Row of flush fasteners between two places. */
function rivets(k: Rig, find: Find, a: [number, number], b: [number, number], n: number, color: number, r = 0.011): void { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0; wall(k.g, find(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), 0.007, g => patch(g, r * 2, r * 2, color, MAT.METAL)); } }
/** A stain or a painted line that follows the skin. Each station has its two edges, given the way find takes them. */
function smear(k: Rig, find: Find, st: [[number, number], [number, number]][], color: number, out = 0.009, rows = 1, mat: number = MAT.FLAT): void {
  k.g.mat(mat, color); const P = st.map(([a, b]) => Array.from({ length: rows + 1 }, (_, i) => { const h = find(a[0] + (b[0] - a[0]) * i / rows, a[1] + (b[1] - a[1]) * i / rows); return { q: off(h, out), n: h.n }; }));
  for (let i = 1; i < P.length; i++) for (let j = 0; j < rows; j++) { const a = P[i - 1][j], b = P[i][j], c = P[i][j + 1], d = P[i - 1][j + 1], e = b.q.map((v, m) => v - a.q[m]), f = d.q.map((v, m) => v - a.q[m]), t = (e[1] * f[2] - e[2] * f[1]) * a.n[0] + (e[2] * f[0] - e[0] * f[2]) * a.n[1] + (e[0] * f[1] - e[1] * f[0]) * a.n[2]; if (t > 0) k.g.quad(a.q, b.q, c.q, d.q); else k.g.quad(d.q, c.q, b.q, a.q); }
}
/** A run of oil or water down a flank, narrowing as it goes. */
const run = (k: Rig, s: 1 | -1, z: number, y0: number, y1: number, w: number, color: number, lim?: number, lean = 0) => smear(k, (y, q) => flank(k, s, y, q, lim), [0, 0.4, 0.75, 1].map((t): [[number, number], [number, number]] => { const y = y0 + (y1 - y0) * t, m = z - lean * t * t, h = w * (0.5 - 0.42 * t); return [[y, m - h], [y, m + h]]; }), color);
/** Door in the skin: a fine joint, a screw in each corner and a latch. Facing +Z. */
function hatch(g: Geo, w: number, h: number, joint: number, screw: number, latch = true): void {
  const t = 0.012, q = (x: number, y: number, a: number, b: number, z = 0) => g.quad([x - a / 2, y - b / 2, z], [x + a / 2, y - b / 2, z], [x + a / 2, y + b / 2, z], [x - a / 2, y + b / 2, z]);
  g.mat(MAT.FLAT, joint); q(0, h / 2, w, t); q(0, -h / 2, w, t); q(-w / 2, 0, t, h); q(w / 2, 0, t, h); g.mat(MAT.METAL, screw); for (const x of [-1, 1]) for (const y of [-1, 1]) q(x * (w / 2 - 0.03), y * (h / 2 - 0.03), 0.018, 0.018); if (latch) q(0, h / 2 - 0.035, 0.06, 0.022, 0.002);
}
/** Riveted repair plate, a shade off the paint around it. Facing +Z. */
function doubler(g: Geo, w: number, h: number, color: number, screw: number): void { patch(g, w, h, color, MAT.PAINT); g.mat(MAT.METAL, screw); const r = 0.008; for (const y of [-1, 1]) for (let i = 0; i < 4; i++) { const x = (i / 3 - 0.5) * (w - 0.04), Y = y * (h / 2 - 0.022); g.quad([x - r, Y - r, 0.003], [x + r, Y - r, 0.003], [x + r, Y + r, 0.003], [x - r, Y + r, 0.003]); } }
/** Round filler cap with its grip bar. Facing +Z. */
function cap(g: Geo, r: number, rim: number, face: number): void { g.mat(MAT.METAL, rim).cyl(0, 0, 0.004, r, r, 0.012, 'z', 10).mat(MAT.FLAT, face).cyl(0, 0, 0.011, r * 0.76, r * 0.72, 0.012, 'z', 10).mat(MAT.METAL, C.dark).box(0, 0, 0.021, r * 1.1, 0.014, 0.012); }
/** Pressure port: a bright ring with a hole in it and a red-lined square to keep clear. */
function port(g: Geo, r: number, line: number): void { g.mat(MAT.FLAT, line); const w = r * 2.4; for (const s of [-1, 1]) { g.quad([-w, s * w - 0.004, 0], [w, s * w - 0.004, 0], [w, s * w + 0.004, 0], [-w, s * w + 0.004, 0]).quad([s * w - 0.004, -w, 0], [s * w + 0.004, -w, 0], [s * w + 0.004, w, 0], [s * w - 0.004, w, 0]); } g.mat(MAT.METAL, 0x9a9b98).cyl(0, 0, 0.003, r, r, 0.006, 'z', 8).mat(MAT.FLAT, 0x101112).cyl(0, 0, 0.007, r * 0.45, r * 0.45, 0.004, 'z', 6); }
/** Little arrowhead pointing along +Y, facing +Z. */
const chevron = (g: Geo, w: number, color: number) => { g.mat(MAT.FLAT, color); return g.quad([0, 0, 0], [w / 2, -w * 0.4, 0], [w / 2, -w * 0.1, 0], [0, w * 0.3, 0]).quad([0, 0, 0], [0, w * 0.3, 0], [-w / 2, -w * 0.1, 0], [-w / 2, -w * 0.4, 0]); };

// ---------------------------------------------------------------- things that move
/** Static wicks: thin tails trailing from an edge, that nod in the wash. */
const wicks = (k: Rig, at: V[], len = 0.15, color: number = C.dark) => at.forEach((p, i) => k.move('swing', p, { axis: 'x', amp: 0.16, speed: 2.3 + i * 0.17, phase: i * 0.37 }, g => { rod(g.mat(MAT.FLAT, color), p, [p[0], p[1] - 0.012, p[2] - len], 0.006, 3); }));
/** Short whip aerial standing on the skin. */
const whip = (k: Rig, h: Hit, len: number, amp: number, color?: number) => k.move('whip', h.p, { amp, phase: 0.3 }, g => { g.push(...h.p); aerial(g, len, 0.009, color); g.pop(); });
/** Cooling fan down a shallow collar. */
function cooler(k: Rig, h: Hit, r: number, color: number, speed: number): void {
  k.g.mat(MAT.FLAT, 0x121311).cyl(h.p[0], h.p[1] + 0.004, h.p[2], r * 0.98, r * 0.98, 0.012, 'y', 10).mat(MAT.METAL, color).cyl(h.p[0], h.p[1], h.p[2], r * 1.16, r * 1.08, 0.1, 'y', 10, false);
  k.g.mat(MAT.METAL, color); for (let i = 0; i < 10; i++) { const P = (a: number, q: number): V => [h.p[0] + Math.sin(a) * q, h.p[1] + 0.05, h.p[2] + Math.cos(a) * q], a = i / 10 * PI * 2, b = (i + 1) / 10 * PI * 2; k.g.quad(P(a, r * 1.08), P(b, r * 1.08), P(b, r * 0.94), P(a, r * 0.94)); }
  const at: V = [h.p[0], h.p[1] + 0.03, h.p[2]]; k.move('spin', at, { speed }, g => { g.push(...at); fan(g, r * 0.9, 4, 0x4b4c48); g.pop(); });
}
/** Position lamp: a glint, not a beacon. */
const glint = (k: Rig, h: Hit, color: number, lit: number, speed: number, r = 0.016, phase = 0) => { floor(k.g, h, 0, g => g.mat(MAT.METAL, C.dark).box(0, 0.004, 0, r * 4, 0.012, r * 4)); const at = off(h, 0.008); k.move('blink', at, { amp: lit, speed, phase }, g => floor(g, h, 0.008, q => lamp(q, color, r))); };
/** Warning-receiver head: a small box with one eye, looking slowly from side to side. */
function looker(k: Rig, h: Hit, body: number, eye: number, amp = 0.9, speed = 0.3): void { k.g.mat(MAT.METAL, C.dark).cyl(h.p[0], h.p[1] + 0.02, h.p[2], 0.06, 0.05, 0.06, 'y', 8); const at: V = [h.p[0], h.p[1] + 0.05, h.p[2]]; k.move('scan', at, { amp, speed }, g => { g.push(...at).mat(MAT.PAINT, body).box(0, 0.045, 0, 0.1, 0.09, 0.13, { bevel: 0.015 }); g.push(0, 0.048, 0.055); lens(g, 0.028, eye); g.pop().pop(); }); }
/** Strap or ribbon hanging from p, its face turned by yaw. */
const tail = (k: Rig, p: V, yaw: number, w: number, len: number, color: number, amp = 0.09, phase = 0) => k.move('cloth', p, { amp, speed: 1.1, phase }, g => { g.push(...p, 0, yaw); cloth(g, w, len, color, 6); g.pop(); });
/** Louvre that cracks open aft as the engine works. The hinge is its forward edge. */
const louvre = (k: Rig, h: Hit, w: number, d: number, color: number, phase = 0) => { floor(k.g, h, 0.005, g => { g.push(0, 0, -d / 2, -PI / 2); patch(g, w, d, 0x131415); g.pop(); }); const at = off(h, 0.012); k.move('puff', at, { amp: -0.3, phase }, g => floor(g, h, 0.012, q => q.mat(MAT.PAINT, color).box(0, 0.006, -d / 2, w, 0.012, d))); };

// ---------------------------------------------------------------- shared by several aircraft
/** Bolt circle and colour tape on a rotor head: one colour to a blade, so the trackers can tell them apart. */
function head(n: number, turn: number, r: number, y: number, arm: number, top: number, w: number): Detail[] {
  const tape = [0x9a3a2c, 0xb99a3a, 0x3f5f78, 0xc4c1b2, 0x4d6a45, 0x8a5a3a];
  return [
    { n: 'hub bolt circle', on: 'rotor', put(k) { for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * PI * 2; k.g.mat(MAT.METAL, 0x8d8e84).cyl(Math.sin(a) * r, y + 0.012, Math.cos(a) * r, 0.018, 0.016, 0.026, 'y', 6); } } },
    { n: 'blade colour tape', on: 'rotor', put(k) { for (let i = 0; i < n; i++) { k.g.push(0, 0, 0, 0, turn + i / n * PI * 2).push(0, top + 0.005, arm, -PI / 2); patch(k.g, w, 0.045, tape[i]); k.g.pop().pop(); } } },
    { n: 'droop stops', on: 'rotor', put(k) { for (let i = 0; i < n; i++) { k.g.push(0, 0, 0, 0, turn + i / n * PI * 2); k.g.mat(MAT.METAL, 0x6f6455).box(0, -top - 0.018, arm - 0.08, w * 0.45, 0.035, 0.07); k.g.pop(); } } },
  ];
}
/** White creep marks across tyre and rim. */
const creep = (x: number, y: number, z: number, r: number): Detail => ({ n: 'tyre creep marks', on: 'hull', put(k) { for (const s of SIDES) { k.g.push(s * x, y, z, 0, s * PI / 2, 0).push(0, 0, 0, 0, 0, 0.6 * s).push(0, r * 0.8, 0.006); patch(k.g, 0.022, r * 0.3, 0xb8b5a6); k.g.pop().pop().pop(); } } });

const JOINT = 0x3c3b2c, SCREW = 0x9a9883, OIL = 0x35332a, SOOT = 0x33312a, TAG = 0x85352a;
const P_JOINT = 0x3f4244, P_SCREW = 0x8b8e90, P_MARK = 0xb4b6b4, P_ORANGE = 0xb55e33;

// ================================================================ AUSTRALIAN
const apache: Detail[] = [
  { n: 'boom rivet lines', on: 'hull', put(k) { for (const s of SIDES) { const f: Find = (y, z) => flank(k, s, y, z, 0.6); rivets(k, f, [1.7, -3.55], [1.72, -6.35], 15, SCREW); rivets(k, f, [2.16, -3.55], [2.05, -6.35], 15, SCREW); } } },
  { n: 'boom inspection hatches', on: 'hull', put(k) { for (const s of SIDES) wall(k.g, flank(k, s, 1.9, -6.0, 0.6), 0.009, g => hatch(g, 0.3, 0.18, JOINT, SCREW)); } },
  { n: 'fuel filler', on: 'hull', put(k) { wall(k.g, flank(k, 1, 1.5, -0.75, 0.8), 0.006, g => { cap(g, 0.075, 0x8b8a7c, 0x4a3a2c); g.push(0, -0.15, 0); text(g, 'FUEL', 0.06, 0xb8b5a6); g.pop(); }); } },
  { n: 'riveted flank doublers', on: 'hull', put(k) { wall(k.g, flank(k, -1, 1.55, -0.65, 0.8), 0.008, g => doubler(g, 0.4, 0.28, 0x7d7a5e, SCREW)); wall(k.g, flank(k, 1, 1.75, -2.0, 0.8), 0.008, g => doubler(g, 0.3, 0.22, 0x66644a, SCREW)); } },
  { n: 'gun gas staining', on: 'hull', put(k) { for (const s of SIDES) smear(k, (y, z) => flank(k, s, y, z, 1.05), [[[1.2, 4.98], [1.26, 4.98]], [[1.16, 4.75], [1.34, 4.75]], [[1.15, 4.5], [1.33, 4.5]], [[1.17, 4.3], [1.3, 4.3]], [[1.2, 3.95], [1.25, 3.95]]], 0x535040, 0.009, 3); } },
  { n: 'gearbox oil streaks', on: 'hull', put(k) { for (const s of SIDES) for (const [z, y, l, w] of [[-1.0, 1.98, 0.5, 0.05], [-0.86, 1.95, 0.28, 0.035], [-1.22, 1.9, 0.36, 0.03]] as const) run(k, s, z, y, y - l, w, OIL, 0.8, 0.12); } },
  { n: 'pylon sway braces', on: 'hull', put(k) { k.g.mirror(() => { k.g.mat(MAT.METAL, C.worn); for (const z of [0.02, 0.72]) for (const s of SIDES) rod(k.g, [2.24 + s * 0.05, 1.56, z], [2.24 + s * 0.15, 1.405, z], 0.015, 5); }); } },
  { n: 'rocket pod umbilicals', on: 'hull', put(k) { k.g.mirror(() => { sag(k.g, [2.305, 1.66, -0.1], [2.4, 1.34, -0.28], 0.05, 0.011, 5); k.g.mat(MAT.METAL, C.brass).box(2.4, 1.35, -0.28, 0.035, 0.04, 0.05); }); } },
  { n: 'wing tie-down rings', on: 'hull', put(k) { for (const s of SIDES) floor(k.g, deck(k, s * 1.88, 0.72), 0.002, g => ring(g, 0.045)); } },
  { n: 'mission tally', on: 'hull', put(k) { wall(k.g, flank(k, 1, 1.86, 3.55, 0.75), 0.008, g => { g.push(-0.25, -0.05, 0); tally(g, 13, 0xb8b5a6); g.pop(); }); } },
  { n: 'cockpit sill screws', on: 'hull', put(k) { for (const s of SIDES) { const f: Find = (y, z) => flank(k, s, y, z, 0.75); rivets(k, f, [2.08, 4.7], [2.19, 3.88], 7, SCREW, 0.009); rivets(k, f, [2.27, 3.35], [2.43, 2.38], 8, SCREW, 0.009); } } },
  { n: 'boot scuffs under the steps', on: 'hull', put(k) { for (const s of SIDES) for (const [z, y] of [[2.92, 1.86], [4.12, 1.81]] as const) smear(k, (a, b) => flank(k, s, a, b, 0.75), [[[y - 0.02, z + 0.1], [y + 0.03, z + 0.1]], [[y - 0.06, z + 0.02], [y + 0.03, z + 0.02]], [[y - 0.02, z - 0.1], [y + 0.02, z - 0.1]]], 0x8a8770); } },
  { n: 'fin number', on: 'hull', put(k) { for (const s of SIDES) wall(k.g, flank(k, s, 2.62, -7.62, 0.2), 0.008, g => text(g, 'C4-15', 0.09, 0x2f2e25)); } },
  { n: 'fin exhaust wash', on: 'hull', put(k) { for (const s of SIDES) smear(k, (y, z) => flank(k, s, y, z, 0.25), [[[2.3, -6.95], [2.42, -6.95]], [[2.28, -7.2], [2.46, -7.2]], [[2.3, -7.45], [2.46, -7.45]], [[2.36, -7.75], [2.41, -7.75]]], 0x54513f); } },
  creep(1.135, 0.33, 2.74, 0.33),
  ...head(4, PI / 4, 0.265, 0.065, 0.96, 0.05, 0.2),
  { n: 'whip aerial aft of the deck (moves)', on: 'hull', put(k) { whip(k, deck(k, 0.1, -3.05), 0.45, 3.5); } },
  { n: 'gearbox oil cooler fan (moves)', on: 'hull', put(k) { cooler(k, deck(k, 0, -1.75), 0.1, 0x55564f, 8); } },
  { n: 'gear pin ribbons (move)', on: 'hull', put(k) { for (const s of SIDES) tail(k, [s * 0.985, 0.885, 3.36], s * PI / 2, 0.045, 0.3, TAG, 0.12, s * 0.2); } },
  { n: 'tailplane static wicks (move)', on: 'stab', put(k) { const p: V[] = []; for (const s of SIDES) for (const x of [0.7, 1.1, 1.5]) p.push([s * x, 0, -0.61]); wicks(k, p); } },
  { n: 'spine position lamp (moves)', on: 'hull', put(k) { glint(k, deck(k, 0, -6.25), 0x7a3f1c, 0.35, 0.45); } },
];

const tiger: Detail[] = [
  { n: 'boom rivet lines', on: 'hull', put(k) { for (const s of SIDES) { const f: Find = (y, z) => flank(k, s, y, z, 0.35); rivets(k, f, [1.75, -3.5], [1.92, -6.2], 14, SCREW); rivets(k, f, [2.12, -3.5], [2.2, -6.2], 14, SCREW); } } },
  { n: 'tail cone hatches', on: 'hull', put(k) { for (const s of SIDES) wall(k.g, flank(k, s, 2.1, -6.45, 0.3), 0.011, g => hatch(g, 0.26, 0.15, JOINT, SCREW)); } },
  { n: 'fuel filler', on: 'hull', put(k) { wall(k.g, flank(k, -1, 1.55, -1.75, 0.7), 0.01, g => { cap(g, 0.07, 0x8b8a7c, 0x4a3a2c); g.push(0, -0.14, 0); text(g, 'FUEL', 0.055, 0xb8b5a6); g.pop(); }); } },
  { n: 'second windscreen wiper', on: 'hull', put(k) { const o = (x: number, y: number, z: number): V => [x, y + 0.03, z + 0.03]; k.g.mat(MAT.METAL, C.dark); rod(k.g, o(0.02, 2.79, 3.08), o(0.15, 3.0, 2.87), 0.009, 4); k.g.mat(MAT.RUBBER, C.rubber); rod(k.g, o(0.06, 2.95, 2.92), o(0.22, 2.99, 2.88), 0.008, 4); } },
  { n: 'nacelle oil streaks', on: 'hull', put(k) { for (const s of SIDES) for (const [z, y, l, w] of [[-0.95, 2.25, 0.5, 0.05], [-1.15, 2.2, 0.3, 0.035], [0.35, 2.3, 0.22, 0.03]] as const) run(k, s, z, y, y - l, w, OIL, 0.62, 0.14); } },
  { n: 'riveted repair plates', on: 'hull', put(k) { wall(k.g, flank(k, 1, 1.72, -2.05, 0.6), 0.014, g => doubler(g, 0.32, 0.2, 0x8a8769, SCREW)); wall(k.g, flank(k, -1, 1.2, 0.45, 0.62), 0.014, g => doubler(g, 0.3, 0.24, 0x615f47, SCREW)); wall(k.g, flank(k, 1, 1.42, -0.15, 0.62), 0.016, g => doubler(g, 0.26, 0.18, 0x7b785a, SCREW)); } },
  { n: 'mission tally', on: 'hull', put(k) { wall(k.g, flank(k, 1, 1.86, 2.72, 0.62), 0.014, g => { g.push(-0.32, -0.05, 0); tally(g, 18, 0xb8b5a6); g.pop(); }); } },
  { n: 'launcher sway braces', on: 'hull', put(k) { k.g.mirror(() => { k.g.mat(MAT.METAL, C.worn); for (const z of [0.12, 0.56]) for (const s of SIDES) rod(k.g, [1.95 + s * 0.05, 1.72, z], [1.95 + s * 0.17, 1.52, z], 0.014, 5); }); } },
  { n: 'launcher igniter leads', on: 'hull', put(k) { k.g.mirror(() => { sag(k.g, [1.255, 1.8, -0.08], [1.25, 1.55, -0.3], 0.05, 0.01, 5); sag(k.g, [2.01, 1.8, -0.05], [2.1, 1.44, -0.28], 0.05, 0.01, 5); }); } },
  { n: 'gun gas staining', on: 'hull', put(k) { for (const s of SIDES) smear(k, (y, z) => flank(k, s, y, z, 0.6), [[[1.13, 4.95], [1.18, 4.95]], [[1.08, 4.6], [1.24, 4.6]], [[1.06, 4.2], [1.2, 4.2]], [[1.08, 3.85], [1.14, 3.85]]], 0x555340, 0.014, 2); } },
  { n: 'cockpit sill screws', on: 'hull', put(k) { for (const s of SIDES) { const f: Find = (y, z) => flank(k, s, y, z, 0.62); rivets(k, f, [1.85, 4.85], [1.98, 4.2], 6, SCREW, 0.009); rivets(k, f, [2.03, 4.0], [2.14, 3.2], 7, SCREW, 0.009); rivets(k, f, [2.24, 2.6], [2.35, 1.75], 8, SCREW, 0.009); } } },
  { n: 'battery door and stencil', on: 'hull', put(k) { wall(k.g, flank(k, 1, 1.42, 4.05, 0.62), 0.016, g => { hatch(g, 0.24, 0.17, JOINT, SCREW); g.push(0, -0.02, 0.002); text(g, '24', 0.06, 0x2f2e25); g.pop(); }); } },
  { n: 'wing walkway tread', on: 'hull', put(k) { for (const s of SIDES) { smear(k, (x, z) => deck(k, x, z, 2.3), [[[s * 1.1, 0.5], [s * 1.1, 0.12]], [[s * 1.7, 0.46], [s * 1.7, 0.1]], [[s * 2.25, 0.4], [s * 2.25, 0.08]]], 0x3a3b30, 0.01, 2); } } },
  { n: 'endplate numbers', on: 'hull', put(k) { for (const s of SIDES) wall(k.g, flank(k, s, 2.28, -6.28, 1.9), 0.008, g => text(g, '38', 0.13, 0x2f2e25)); } },
  creep(1.14, 0.32, 1.82, 0.32),
  ...head(4, PI / 4, 0.235, 0.06, 0.7, 0.05, 0.18),
  { n: 'whip aerial aft of the deck (moves)', on: 'hull', put(k) { whip(k, deck(k, -0.06, -2.85), 0.42, 4); } },
  { n: 'deck cooling fan (moves)', on: 'hull', put(k) { cooler(k, deck(k, 0, -1.45), 0.105, 0x55564f, 7); } },
  { n: 'wingtip lug strap (moves)', on: 'hull', put(k) { for (const s of SIDES) tail(k, [s * 2.45, 1.79, 0.12], s * PI / 2, 0.04, 0.3, s > 0 ? TAG : 0x5a553c, 0.13, 0.2 * s); } },
  { n: 'endplate static wicks (move)', on: 'hull', put(k) { const p: V[] = []; for (const s of SIDES) for (const [y, z] of [[2.7, -6.53], [2.35, -6.565], [1.98, -6.605]] as const) p.push([s * 1.735, y, z]); wicks(k, p); } },
  { n: 'spine position lamp (moves)', on: 'hull', put(k) { glint(k, deck(k, 0, -6.15), 0x7a3f1c, 0.35, 0.4); } },
];

const littlebird: Detail[] = [
  { n: 'boom rivet lines', on: 'hull', put(k) { for (const s of SIDES) { const f: Find = (y, z) => flank(k, s, y, z, 0.3); rivets(k, f, [1.86, -2.15], [2.1, -4.85], 16, SCREW, 0.009); } } },
  { n: 'engine clamshell latches', on: 'hull', put(k) { for (const s of SIDES) { smear(k, (y, z) => flank(k, s, y, z, 0.8), Array.from({ length: 11 }, (_, i): [[number, number], [number, number]] => { const y = 1.98 - i * 0.073; return [[y, -1.18], [y, -1.195]]; }), JOINT, 0.011); for (const y of [1.8, 1.55, 1.3]) wall(k.g, flank(k, s, y, -1.187, 0.8), 0.014, g => patch(g, 0.06, 0.028, 0x8b8a7c, MAT.METAL)); } } },
  { n: 'fuel filler', on: 'hull', put(k) { wall(k.g, flank(k, -1, 1.55, -0.95, 0.8), 0.014, g => { cap(g, 0.06, 0x8b8a7c, 0x4a3a2c); g.push(0, -0.12, 0); text(g, 'FUEL', 0.045, 0xb8b5a6); g.pop(); }); } },
  { n: 'mission tally', on: 'hull', put(k) { wall(k.g, flank(k, 1, 1.52, -0.98, 0.8), 0.012, g => { g.push(-0.13, -0.05, 0, 0, 0, 0, 0.85); tally(g, 9, 0xb8b5a6); g.pop(); }); } },
  { n: 'skid wear', on: 'hull', put(k) { k.g.mirror(() => { k.g.mat(MAT.METAL, 0x5c5d56); for (const [z, l] of [[-0.95, 0.3], [0.35, 0.42], [1.45, 0.26]] as const) k.g.cyl(1.02, 0.062, z, 0.0525, 0.0525, l, 'z', 8, false); }); } },
  { n: 'skid step treads', on: 'hull', put(k) { k.g.mirror(() => { for (const z of [-0.12, 0.72]) k.g.mat(MAT.FLAT, 0x2b2c26).box(1.02, 0.112, z, 0.085, 0.01, 0.24); }); } },
  { n: 'skid leg clamps', on: 'hull', put(k) { k.g.mirror(() => { k.g.mat(MAT.METAL, C.worn); for (const z of [-0.65, 0.9]) k.g.cyl(1.02, 0.06, z - 0.1, 0.062, 0.062, 0.035, 'z', 8).box(1.02, 0.128, z - 0.1, 0.03, 0.025, 0.045); }); } },
  { n: 'gun gas staining', on: 'hull', put(k) { for (const s of SIDES) smear(k, (y, z) => flank(k, s, y, z, 0.78), [[[0.79, 0.84], [0.84, 0.84]], [[0.74, 0.65], [0.88, 0.65]], [[0.76, 0.42], [0.87, 0.42]], [[0.8, 0.28], [0.84, 0.28]]], 0x4a4739, 0.012); } },
  { n: 'engine oil streaks', on: 'hull', put(k) { for (const s of SIDES) for (const [z, y, l, w] of [[-1.5, 1.79, 0.3, 0.04], [-1.62, 1.76, 0.2, 0.028]] as const) run(k, s, z, y, y - l, w, OIL, 0.7, 0.1); } },
  { n: 'boom doubler', on: 'hull', put(k) { const y = 1.88; k.g.mat(MAT.PAINT, 0x7f7d60).cyl(0, y, -2.95, 0.148, 0.155, 0.24, 'z', 10, false); for (const s of SIDES) for (const z of [-2.86, -3.04]) for (const a of [-0.05, 0.03]) k.g.mat(MAT.METAL, SCREW).box(s * 0.151, y + a, z, 0.008, 0.016, 0.016); } },
  { n: 'windscreen bow screws', on: 'hull', put(k) { for (const s of SIDES) for (const [y, z] of [[1.55, 1.2], [1.75, 1.2], [1.95, 1.2]] as const) wall(k.g, flank(k, s, y, z, 0.9), 0.006, g => patch(g, 0.018, 0.018, SCREW, MAT.METAL)); } },
  { n: 'tail warning band', on: 'hull', put(k) { k.g.mat(MAT.FLAT, 0x8a4a2c).cyl(0, 2.045, -4.72, 0.098, 0.101, 0.05, 'z', 10, false).mat(MAT.FLAT, 0xb0a888).cyl(0, 2.038, -4.64, 0.1, 0.103, 0.03, 'z', 10, false); } },
  { n: 'gun beam cable', on: 'hull', put(k) { k.g.mirror(() => { sag(k.g, [0.68, 0.98, 0.1], [1.12, 0.85, 0.06], 0.06, 0.01, 5); }); } },
  { n: 'ammunition can stencils', on: 'hull', put(k) { for (const s of SIDES) wall(k.g, flank(k, s, 0.69, -0.02, 1.52), 0.006, g => { g.push(0, 0.03, 0); text(g, '762', 0.06, 0xb09a4c); g.pop(); patch(g.push(0, -0.05, 0), 0.26, 0.014, 0xb09a4c); g.pop(); }); } },
  ...head(6, 0.26, 0.135, 0.05, 0.4, 0.025, 0.09),
  { n: 'boom whip aerial (moves)', on: 'hull', put(k) { whip(k, deck(k, 0, -3.95), 0.27, 7); } },
  { n: 'loose harness tails (move)', on: 'hull', put(k) { for (const s of SIDES) { const h = flank(k, s, 0.97, 0.6, 0.8); tail(k, [h.p[0] + s * 0.03, 0.98, 0.6 - s * 0.05], s * PI / 2, 0.045, 0.27, 0x4d4a35, 0.13, 0.25 * s); } } },
  { n: 'oil cooler fan (moves)', on: 'hull', put(k) { cooler(k, deck(k, 0, -1.3), 0.085, 0x55564f, 9); } },
  { n: 'tailplane static wicks (move)', on: 'hull', put(k) { const p: V[] = []; for (const s of SIDES) for (const x of [0.35, 0.65]) p.push([s * x, 3.06, -5.965]); wicks(k, p, 0.13); } },
  { n: 'boom position lamp (moves)', on: 'hull', put(k) { glint(k, deck(k, 0, -2.35), 0x7a3f1c, 0.35, 0.5, 0.013); } },
];

// ================================================================ MERIDIAN PACT
const apache_e: Detail[] = [
  { n: 'wing flush fasteners', on: 'hull', put(k) { for (const s of SIDES) { const f: Find = (x, z) => deck(k, s * x, z, 2.95); rivets(k, f, [1.75, -1.55], [4.9, -1.62], 20, P_SCREW); rivets(k, f, [2.44, 0.1], [2.44, -1.4], 8, P_SCREW); rivets(k, f, [3.08, -0.4], [3.08, -1.45], 6, P_SCREW); } } },
  { n: 'nose static ports', on: 'hull', put(k) { for (const s of SIDES) wall(k.g, flank(k, s, 1.72, 5.35, 0.9), 0.008, g => port(g, 0.028, 0x8a4a36)); } },
  { n: 'beak panel joints', on: 'hull', put(k) { for (const s of SIDES) for (const z of [5.95, 5.55]) smear(k, (y, q) => flank(k, s, y, q, 0.9), [1.45, 1.6, 1.75, 1.9].map((y): [[number, number], [number, number]] => [[y, z], [y, z - 0.014]]), P_JOINT, 0.008); } },
  { n: 'avionics door', on: 'hull', put(k) { for (const s of SIDES) wall(k.g, flank(k, s, 1.72, 4.98 + 0.42, 0.9), 0.008, g => { g.push(s * 0.28, 0, 0); hatch(g, 0.26, 0.24, P_JOINT, P_SCREW); g.pop(); }); } },
  { n: 'trunk serials', on: 'hull', put(k) { for (const s of SIDES) wall(k.g, flank(k, s, 2.02, -1.15, 1.8), 0.012, g => text(g, 'P-062', 0.12, P_MARK)); } },
  { n: 'wing walk lines', on: 'hull', put(k) { for (const s of SIDES) for (let i = 0; i < 6; i++) smear(k, (x, z) => deck(k, s * x, z, 2.95), [[[1.82, -0.05 - i * 0.22], [1.845, -0.05 - i * 0.22]], [[1.82, -0.18 - i * 0.22], [1.845, -0.18 - i * 0.22]]], P_MARK, 0.016); } },
  { n: 'canopy rail screws', on: 'hull', put(k) { for (const s of SIDES) { const f: Find = (y, z) => flank(k, s, y, z, 1); rivets(k, f, [2.42, 4.4], [2.55, 3.2], 9, P_SCREW, 0.009); rivets(k, f, [2.6, 2.9], [2.62, 2.05], 7, P_SCREW, 0.009); } } },
  { n: 'pod hoist lugs', on: 'hull', put(k) { for (const s of SIDES) for (const x of [3, 4.15]) { const z = x < 3.6 ? 0.2 : -0.4; wall(k.g, flank(k, s, x < 3.6 ? 1.55 : 1.46, z - 0.72, x + 0.4), 0.008, g => { g.mat(MAT.METAL, P_SCREW).cyl(0, 0, 0.004, 0.035, 0.03, 0.014, 'z', 8).mat(MAT.FLAT, 0x17181a).box(0, 0, 0.012, 0.04, 0.012, 0.006); }); } } },
  { n: 'pod lot numbers', on: 'hull', put(k) { for (const s of SIDES) wall(k.g, flank(k, s, 1.9, -1.15, 4.6), 0.008, g => text(g, '24-6', 0.075, P_MARK)); } },
  { n: 'sortie chevrons', on: 'hull', put(k) { wall(k.g, flank(k, 1, 1.74, 2.45, 2.1), 0.01, g => { for (let i = 0; i < 6; i++) { g.push((i - 2.5) * 0.062, 0, 0); chevron(g, 0.045, i === 5 ? P_ORANGE : P_MARK); g.pop(); } }); } },
  { n: 'fin formation strips', on: 'hull', put(k) { for (const s of SIDES) for (const y of [3.0, 3.18]) wall(k.g, flank(k, s, y, -5.35), 0.01, g => patch(g, 0.26, 0.035, 0x4c5a3a, MAT.LIGHT)); } },
  { n: 'left nozzle index marks', on: 'nozFL', put(k) { indexMarks(k, 1); } }, { n: 'right nozzle index marks', on: 'nozFR', put(k) { indexMarks(k, -1); } },
  { n: 'gun breech fasteners', on: 'gun', put(k) { for (const s of SIDES) { const f: Find = (y, z) => flank(k, s, y, z, 0.4); rivets(k, f, [0.18, 0.13], [0.18, -0.13], 3, P_SCREW, 0.009); rivets(k, f, [-0.05, 0.13], [-0.05, -0.13], 3, P_SCREW, 0.009); } } },
  { n: 'flap hinge wear marks', on: 'hull', put(k) { for (const s of SIDES) for (const x of [2.62, 3.58, 4.4]) flat(k.g, deck(k, s * x, -1.72, 2.95), 0.016, g => patch(g, 0.1, 0.035, 0x9a9c9b, MAT.METAL)); } },
  { n: 'exhaust seal petals (move)', on: 'hull', put(k) { for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * PI * 2; k.move('shiver', [0, 2.29, -6.5], { amp: 0.005, speed: 1 + (i % 3) * 0.2, phase: i * 0.31 }, g => { g.push(0, 2.29, -6.22, 0, 0, a).mat(MAT.METAL, i % 2 ? 0x57504a : 0x494440).box(0, 0.44, -0.28, 0.07, 0.014, 0.5, { rx: 0.12 }).pop(); }); } } },
  { n: 'incidence vanes (move)', on: 'hull', put(k) { for (const s of SIDES) { const h = flank(k, s, 1.95, 5.75, 0.9), at = off(h, 0.02); wall(k.g, h, 0.004, g => g.mat(MAT.METAL, 0x9a9b98).cyl(0, 0, 0.006, 0.035, 0.03, 0.014, 'z', 8)); k.move('swing', at, { axis: 'x', amp: 0.35, speed: 0.6, phase: s * 0.1 }, g => { g.mat(MAT.METAL, 0x2c2e30); rod(g, at, [at[0] + s * 0.05, at[1], at[2]], 0.008, 4); g.box(at[0] + s * 0.05, at[1], at[2] - 0.055, 0.008, 0.035, 0.12, { taper: [1, 0.7] }); }); } } },
  { n: 'trunk relief louvres (move)', on: 'hull', put(k) { for (const s of SIDES) for (const z of [-0.45, -0.72]) louvre(k, deck(k, s * 1.12, z, 2.9), 0.26, 0.15, 0x7b7d7c, z); } },
  { n: 'wingtip static wicks (move)', on: 'hull', put(k) { const p: V[] = []; for (const s of SIDES) for (const x of [4.68, 4.92]) p.push([s * x, 2.51 - (x - 3.55) * 0.11, -2.39]); wicks(k, p, 0.14, 0x2b2d30); } },
  { n: 'tail position lamp (moves)', on: 'hull', put(k) { glint(k, deck(k, 0, -5.75), 0x7a3218, 0.3, 0.35); } },
];
/** Degree ticks round a front nozzle's bearing cap, one of them orange. */
function indexMarks(k: Rig, s: 1 | -1): void { k.g.push(s * 0.473, 0, 0, 0, s * PI / 2); for (let i = 0; i < 9; i++) { k.g.push(0, 0, 0, 0, 0, (i - 4) * 0.35).push(0, 0.13, 0); patch(k.g, 0.012, i === 4 ? 0.055 : 0.035, i === 4 ? P_ORANGE : P_MARK); k.g.pop().pop(); } k.g.pop(); }

/** Bolts round the lip of a lift fan. */
const lipBolts = (k: Rig, r: number, n: number, turn = 0) => { for (let i = 0; i < n; i++) { const a = turn + i / n * PI * 2, h = deck(k, Math.sin(a) * r, Math.cos(a) * r); k.g.mat(MAT.METAL, P_SCREW).cyl(h.p[0], h.p[1] + 0.006, h.p[2], 0.017, 0.015, 0.018, 'y', 5); } };
/** Six bearing bolts and a red-free datum line on the outboard cheek of a fan. */
const datum = (k: Rig, s: 1 | -1, y: number, z: number) => wall(k.g, flank(k, s, y, z), 0.008, g => { patch(g, 0.012, 0.1, P_MARK); for (const x of [-0.05, 0.05]) { g.push(x, -0.02, 0); patch(g, 0.008, 0.05, P_MARK); g.pop(); } });

const tiger_e: Detail[] = [
  { n: 'wing flush fasteners', on: 'hull', put(k) { for (const s of SIDES) { const f: Find = (x, z) => deck(k, s * x, z, 2.5); rivets(k, f, [1.85, -0.78], [4.2, -1.38], 16, P_SCREW); rivets(k, f, [2.75, 0.2], [4.1, -1.12], 11, P_SCREW); } } },
  { n: 'wing panel joints', on: 'hull', put(k) { for (const s of SIDES) for (const [x, a, b] of [[2.95, 0.05, -1.05], [3.6, -0.6, -1.25]] as const) smear(k, (q, z) => deck(k, s * q, z, 2.5), [a, (a + b) / 2, b].map((z): [[number, number], [number, number]] => [[x, z], [x + 0.014, z]]), P_JOINT, 0.008); } },
  { n: 'crown access hatches', on: 'hull', put(k) { for (const s of SIDES) flat(k.g, deck(k, s * 0.85, 2.0, 2.6), 0.008, g => hatch(g, 0.3, 0.4, P_JOINT, P_SCREW)); } },
  { n: 'crown stencils', on: 'hull', put(k) { for (const s of SIDES) flat(k.g, deck(k, s * 0.85, 1.55, 2.7), 0.008, g => text(g, 'PUSH', 0.06, P_MARK)); } },
  { n: 'prow static ports', on: 'hull', put(k) { for (const s of SIDES) flat(k.g, deck(k, s * 0.33, 4.55, 2.4), 0.008, g => port(g, 0.024, 0x8a4a36)); } },
  { n: 'prow air data probes', on: 'hull', put(k) { for (const s of SIDES) { const h = deck(k, s * 0.3, 5.0, 2.4); k.g.mat(MAT.METAL, 0x55585a).box(h.p[0], h.p[1] + 0.02, h.p[2], 0.03, 0.05, 0.08); rod(k.g.mat(MAT.METAL, 0x8b8e90), [h.p[0], h.p[1] + 0.04, h.p[2] + 0.02], [h.p[0], h.p[1] + 0.04, h.p[2] + 0.27], 0.009, 5); } } },
  { n: 'engine bay doors', on: 'hull', put(k) { for (const s of SIDES) wall(k.g, flank(k, s, 2.12, -1.6, 0.9), 0.02, g => hatch(g, 0.46, 0.26, P_JOINT, P_SCREW)); } },
  { n: 'tail serials', on: 'hull', put(k) { for (const s of SIDES) wall(k.g, flank(k, s, 2.2, -4.75, 0.9), 0.01, g => text(g, 'H-204', 0.11, P_MARK)); } },
  { n: 'intake lip screws', on: 'hull', put(k) { for (const s of SIDES) rivets(k, (x, z) => deck(k, s * x, z, 3.1), [0.64, 0.8], [1.08, 0.8], 6, P_SCREW); } },
  { n: 'boarding footmarks', on: 'hull', put(k) { for (const s of SIDES) for (const [x, z] of [[1.75, 0.35], [1.9, -0.1], [1.72, -0.5]] as const) flat(k.g, deck(k, s * x, z, 2.5), 0.01, g => { patch(g, 0.07, 0.13, 0x47494b); g.push(0, -0.1, 0); patch(g, 0.06, 0.045, 0x47494b); g.pop(); }, s * 0.15); } },
  { n: 'canopy frame screws', on: 'hull', put(k) { for (const s of SIDES) for (const [z, y] of [[1.5, 2.8], [1.5, 2.92], [2.6, 2.64], [2.6, 2.74]] as const) wall(k.g, flank(k, s, y, z, 0.5), 0.006, g => patch(g, 0.017, 0.017, P_SCREW, MAT.METAL)); } },
  { n: 'nozzle heat tint', on: 'hull', put(k) { for (const [z, c] of [[-5.86, 0x5d4a38], [-6.05, 0x3f444e], [-6.18, 0x6a5644]] as const) smear(k, (x, q) => deck(k, x, q, 2.6), [[[-0.46, z], [-0.46, z - 0.09]], [[0.46, z], [0.46, z - 0.09]]], c, 0.006, 1, MAT.METAL); } },
  { n: 'left fan lip bolts', on: 'fanL', put(k) { lipBolts(k, 1.36, 16, 0.13); } }, { n: 'right fan lip bolts', on: 'fanR', put(k) { lipBolts(k, 1.36, 16, 0.13); } },
  { n: 'sortie chevrons', on: 'hull', put(k) { flat(k.g, deck(k, 0.62, 2.55, 2.6), 0.008, g => { for (let i = 0; i < 5; i++) { g.push((i - 2) * 0.055, 0, 0); chevron(g, 0.04, i === 4 ? P_ORANGE : P_MARK); g.pop(); } }); } },
  { n: 'warning receiver head (moves)', on: 'hull', put(k) { looker(k, deck(k, 0.36, -3.0), 0x7b7d7c, 0x3a1d14); } },
  { n: 'engine relief louvres (move)', on: 'hull', put(k) { for (const s of SIDES) for (const z of [-3.9, -4.15]) louvre(k, deck(k, s * 0.33, z, 2.8), 0.2, 0.15, 0x7b7d7c, z); } },
  { n: 'nozzle paddle trims (move)', on: 'hull', put(k) { for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.19; k.move('shiver', [x, 2.4, -6.25], { amp: 0.006, speed: 1 + (i % 2) * 0.25, phase: i * 0.27 }, g => { g.mat(MAT.METAL, i % 2 ? 0x57504a : 0x494440).box(x, 2.41, -6.31, 0.16, 0.014, 0.12, { rx: -0.14 }).box(x, 1.91, -6.31, 0.16, 0.014, 0.12, { rx: 0.14 }); }); } } },
  { n: 'ventral blade wicks (move)', on: 'hull', put(k) { const p: V[] = []; for (const s of SIDES) for (const [x, y, z] of [[1.17, 0.78, -5.69], [1.02, 1.03, -5.57]] as const) p.push([s * x, y, z]); wicks(k, p, 0.14, 0x2b2d30); } },
  { n: 'spine position lamp (moves)', on: 'hull', put(k) { glint(k, deck(k, 0, -4.95), 0x7a3218, 0.3, 0.35); } },
];

const littlebird_e: Detail[] = [
  { n: 'flank armour bolts', on: 'hull', put(k) { for (const s of SIDES) { const f: Find = (y, z) => flank(k, s, y, z, 1.2); rivets(k, f, [1.84, 0.72], [1.84, -1.1], 10, P_SCREW, 0.015); rivets(k, f, [2.28, 0.72], [2.28, 0.6], 2, P_SCREW, 0.015); } } },
  { n: 'neck hatches', on: 'hull', put(k) { for (const s of SIDES) wall(k.g, flank(k, s, 2.1, 1.88, 1.0), 0.01, g => hatch(g, 0.42, 0.28, P_JOINT, P_SCREW)); } },
  { n: 'unit numbers', on: 'hull', put(k) { for (const s of SIDES) wall(k.g, flank(k, s, 2.5, 1.9, 1.0), 0.01, g => text(g, 'HL-9', 0.13, P_MARK)); } },
  { n: 'shoulder plate screws', on: 'hull', put(k) { for (const s of SIDES) { const f: Find = (x, z) => deck(k, s * x, z, 3.8); rivets(k, f, [0.88, 0.5], [0.88, -1.3], 8, P_SCREW, 0.014); rivets(k, f, [1.18, 0.45], [1.18, -1.2], 8, P_SCREW, 0.014); } } },
  { n: 'shoulder stencils', on: 'hull', put(k) { for (const s of SIDES) flat(k.g, deck(k, s * 1.03, -0.35, 3.8), 0.01, g => text(g, s > 0 ? 'L1' : 'P1', 0.11, P_MARK)); } },
  { n: 'cheek plate bolts', on: 'hull', put(k) { for (const s of SIDES) for (const [y, z] of [[2.5, 2.62], [2.45, 3.3], [1.95, 2.62], [2.0, 3.3]] as const) wall(k.g, flank(k, s, y, z, 0.9), 0.002, g => g.mat(MAT.METAL, P_SCREW).cyl(0, 0, 0.008, 0.026, 0.022, 0.018, 'z', 6)); } },
  { n: 'brow edge wear', on: 'hull', put(k) { for (const [x, w] of [[-0.3, 0.1], [-0.12, 0.05], [0.16, 0.13], [0.36, 0.06]] as const) smear(k, (q, z) => deck(k, q, z, 3.4), [[[x, 3.36], [x, 3.33]], [[x + w, 3.36], [x + w, 3.32]]], 0x828587, 0.006, 1, MAT.METAL); } },
  { n: 'brow access hatch', on: 'hull', put(k) { flat(k.g, deck(k, -0.28, 2.55, 3.4), 0.008, g => hatch(g, 0.28, 0.34, P_JOINT, P_SCREW)); } },
  { n: 'stack heat tint', on: 'hull', put(k) { k.g.mirror(() => { k.g.push(0.4, 3.35, -3.0, -0.55); for (const [y, c] of [[0.52, 0x5d4a38], [0.4, 0x3f444e]] as const) { const r = 0.266 - (y + 0.2) * 0.05; k.g.mat(MAT.METAL, c).cyl(0, y, 0, r + 0.002, r - 0.002, 0.07, 'y', 8, false); } k.g.pop(); }); } },
  { n: 'arm coolant hoses', on: 'hull', put(k) { k.g.mirror(() => { for (const z of [-0.2, -0.45]) sag(k.g, [1.22, 3.1, z], [1.54, 3.01, z - 0.08], -0.05, 0.016, 5); }); } },
  { n: 'claw ram wear', on: 'hull', put(k) { k.g.mirror(() => { k.g.mat(MAT.METAL, 0xa9abaa); rod(k.g, [1.165, 0.66, -2.22], [1.2, 0.34, -2.14], 0.098, 8); }); } },
  { n: 'lamp rack bolts', on: 'hull', put(k) { for (const x of [-0.07, 0.07]) for (const z of [-0.2, -0.55, -0.9]) { const h = keel(k, x, z); k.g.mat(MAT.METAL, P_SCREW).cyl(x, h.p[1] - 0.006, z, 0.02, 0.022, 0.018, 'y', 6); } } },
  { n: 'left fan lip bolts', on: 'fanL', put(k) { lipBolts(k, 1.43, 18, 0.1); } }, { n: 'right fan lip bolts', on: 'fanR', put(k) { lipBolts(k, 1.43, 18, 0.1); } },
  { n: 'left fan tilt datum', on: 'fanL', put(k) { datum(k, 1, 0.2, 0.42); } }, { n: 'right fan tilt datum', on: 'fanR', put(k) { datum(k, -1, 0.2, 0.42); } },
  { n: 'gun housing screws', on: 'gun', put(k) { for (const s of SIDES) { const f: Find = (y, z) => flank(k, s, y, z); rivets(k, f, [-0.12, 0.2], [-0.12, -0.7], 6, P_SCREW, 0.012); rivets(k, f, [0.15, 0.2], [0.15, -0.7], 6, P_SCREW, 0.012); } } },
  { n: 'crown warning head (moves)', on: 'hull', put(k) { looker(k, deck(k, 0.55, -2.35), 0x686b6b, 0x4a120c, 1.1, 0.35); } },
  { n: 'crown datalink whips (move)', on: 'hull', put(k) { for (const s of SIDES) whip(k, deck(k, s * 0.42, -1.75), 0.42 + s * 0.05, 4, 0x2b2d30); } },
  { n: 'neck cooling fan (moves)', on: 'hull', put(k) { cooler(k, deck(k, 0, 1.62), 0.1, 0x55585a, 10); } },
  { n: 'stub fin wicks (move)', on: 'hull', put(k) { const p: V[] = []; for (const s of SIDES) for (const x of [1.25, 1.55]) p.push([s * x, 3.09 - (1.65 - x) * 0.4, -4.74 + (1.65 - x) * 0.56]); wicks(k, p, 0.15, 0x2b2d30); } },
  { n: 'aft relief louvres (move)', on: 'hull', put(k) { for (const s of SIDES) louvre(k, deck(k, s * 0.36, -3.72, 3.4), 0.18, 0.15, 0x686b6b, s * 0.2); } },
  { n: 'tail position lamp (moves)', on: 'hull', put(k) { glint(k, deck(k, 0, -4.0), 0x7a1e14, 0.3, 0.3); } },
];

export const details: DetailFile = { apache, tiger, littlebird, apache_e, tiger_e, littlebird_e };
