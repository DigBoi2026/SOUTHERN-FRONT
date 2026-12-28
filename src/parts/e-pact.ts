// Fine detail for the Pact's ground vehicles: coolant lines, vents, fasteners, stencils, straps, lift-skirt cloth. Drawing only.
// Every item is placed by probing the surface below it, so it keeps sitting right if a hull changes shape a little.
import { Geo, MAT } from '../render/kit';
import { aerial, chain, cloth, fan, line, rod, sag, shackle, text, C } from '../render/bits';
import type { Detail, DetailFile, Move, MoveOpt, Rig } from '../render/details';

type V = [number, number, number];
type Draw = (g: Geo) => void;
type Mv = [Move, MoveOpt];
const PAINT = 0x6b6e70, PALE = 0x7b7f80, DEEP = 0x55595b, DARK = 0x1c1e20, PIPE = 0x3c4144, ALLOY = 0x7c7f7e, PRIMER = 0x664e44, PRIMER_G = 0x62685a, RUST = 0x5e3c28, INK = 0x24272a, CHALK = 0xa6a89f, COPPER = 0x6e4e36, SKIRT = 0x26282a, PATCH = 0x34373a;
const AMBER = 0x7a4a18, GREEN = 0x2c5a44, RED = 0x6a241c;
const SIDES = [1, -1] as const;

// ------------------------------------------------------------------ standing things on a surface
/** The gentler of the two slopes either side of a point, so that a nearby step does not tip the item over. */
const grade = (f: (t: number) => number, e = 0.03) => { const m = f(0), a = (f(e) - m) / e, b = (m - f(-e)) / e, s = Math.abs(a) < Math.abs(b) ? a : b; return Math.abs(s) > 1.6 ? 0 : s; };
/** A copy of the probe that does not count misses: used only for slopes, where running off an edge is harmless. */
const quiet = <T>(k: Rig, fn: () => T): T => { const n = k.missed, r = fn(); k.missed = n; return r; };
const put = (k: Rig, at: V, r: V, fn: Draw, mv?: Mv) => { const d: Draw = g => { g.push(...at, ...r); fn(g); g.pop(); }; if (mv) k.move(mv[0], at, mv[1], d); else d(k.g); };
/** On top of the part at x, z. Local +Y is off the surface. */
function up(k: Rig, x: number, z: number, fn: Draw, mv?: Mv, yaw = 0) {
  const y = k.top(x, z), [sx, sz] = quiet(k, () => [grade(t => k.top(x + t, z)), grade(t => k.top(x, z + t))]), rx = Math.atan(sz), rz = Math.atan(sx * Math.cos(rx));
  put(k, [x, y, z], [-rx, 0, rz], g => { g.push(0, 0, 0, 0, yaw, 0); fn(g); g.pop(); }, mv);
}
/** The same, but drawn as on a wall: local +Z is off the surface and +Y points to the bow (yaw PI, the default) or to the stern (yaw 0). */
const flat = (k: Rig, x: number, z: number, fn: Draw, yaw = Math.PI) => up(k, x, z, g => { g.push(0, 0, 0, -Math.PI / 2); fn(g); g.pop(); }, undefined, yaw);
/** On a wall. Local +Z is off the surface, +Y up it, +X to the right as you face it. */
function aim(k: Rig, at: V, n: V, fn: Draw, mv?: Mv) { const l = Math.hypot(...n); put(k, at, [-Math.asin(n[1] / l), Math.atan2(n[0], n[2]), 0], fn, mv); }
function side(k: Rig, s: 1 | -1, y: number, z: number, fn: Draw, mv?: Mv) { const f = (a: number, b: number) => k.side(s, a, b) * s, x = f(y, z), [dy, dz] = quiet(k, () => [grade(t => f(y + t, z)), grade(t => f(y, z + t))]); aim(k, [x * s, y, z], [s, -dy, -dz], fn, mv); }
function bow(k: Rig, x: number, y: number, fn: Draw, mv?: Mv) { const z = k.front(x, y), [dx, dy] = quiet(k, () => [grade(t => k.front(x + t, y)), grade(t => k.front(x, y + t))]); aim(k, [x, y, z], [-dx, -dy, 1], fn, mv); }
function stern(k: Rig, x: number, y: number, fn: Draw, mv?: Mv) { const f = (a: number, b: number) => -k.back(a, b), z = f(x, y), [dx, dy] = quiet(k, () => [grade(t => f(x + t, y)), grade(t => f(x, y + t))]); aim(k, [x, y, -z], [-dx, -dy, -1], fn, mv); }
/** Hanging from a wall but kept plumb: local -Y is straight down, +Z away from the vehicle. */
const hang = (k: Rig, at: V, yaw: number, fn: Draw, mv: Mv) => put(k, at, [0, yaw, 0], fn, mv);

// ------------------------------------------------------------------ small parts, all drawn facing +Z unless they say otherwise
/** A block with no back: ten triangles. */
function slab(g: Geo, x: number, y: number, w: number, h: number, d: number, z = 0): Geo {
  const a = x - w / 2, b = x + w / 2, c = y - h / 2, e = y + h / 2, t = z + d;
  return g.quad([a, c, t], [b, c, t], [b, e, t], [a, e, t]).quad([a, e, t], [b, e, t], [b, e, z], [a, e, z]).quad([a, c, z], [b, c, z], [b, c, t], [a, c, t]).quad([b, c, z], [b, e, z], [b, e, t], [b, c, t]).quad([a, e, z], [a, c, z], [a, c, t], [a, e, t]);
}
const card = (g: Geo, x: number, y: number, w: number, h: number, z = 0.005): Geo => g.quad([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]);
/** Quarter-turn fastener: a square head with its slot. */
function turn(g: Geo, x: number, y: number, z = 0.014, a = 0.5): Geo { g.mat(MAT.METAL, ALLOY); slab(g, x, y, 0.036, 0.036, 0.006, z); g.push(x, y, z + 0.008, 0, 0, a).mat(MAT.FLAT, DARK); return card(g, 0, 0, 0.03, 0.008, 0).pop(); }
/** Access panel in a dark gap, held by four fasteners, one of them left undone. */
function panel(g: Geo, w: number, h: number, color = PALE): Geo { g.mat(MAT.FLAT, DARK); card(g, 0, 0, w + 0.024, h + 0.024, 0.004); g.mat(MAT.PAINT, color); slab(g, 0, 0, w, h, 0.014); [-1, 1].forEach((a, i) => [-1, 1].forEach((b, j) => turn(g, a * (w / 2 - 0.04), b * (h / 2 - 0.04), 0.014, i + j === 2 ? 1.5 : 0.7))); return g; }
/** Maker's plate with three lines of print and two rivets. */
function maker(g: Geo, w = 0.2, h = 0.12): Geo { g.mat(MAT.METAL, ALLOY); card(g, 0, 0, w, h); g.mat(MAT.FLAT, INK); card(g, 0, h * 0.27, w * 0.72, h * 0.14, 0.008); card(g, -w * 0.08, 0, w * 0.56, h * 0.08, 0.008); card(g, -w * 0.14, -h * 0.24, w * 0.44, h * 0.08, 0.008); g.mat(MAT.METAL, PIPE); for (const s of SIDES) slab(g, s * w * 0.44, 0, 0.014, 0.014, 0.01); return g; }
/** Louvred vent in a frame. */
function vent(g: Geo, w: number, h: number, n: number, color = DEEP): Geo { g.mat(MAT.FLAT, DARK); card(g, 0, 0, w, h, 0.005); g.mat(MAT.PAINT, color); for (const s of SIDES) { slab(g, 0, s * (h / 2 + 0.01), w + 0.05, 0.024, 0.024); slab(g, s * (w / 2 + 0.01), 0, 0.024, h, 0.024); } g.mat(MAT.METAL, 0x5a5550); for (let i = 0; i < n; i++) { const y = h * ((i + 0.5) / n - 0.5), q = h / n * 0.36; g.quad([-w / 2, y - q, 0.024], [w / 2, y - q, 0.024], [w / 2, y + q, 0.008], [-w / 2, y + q, 0.008]); } return g; }
/** Metal that has been hot: a brown fan with a bluish heart, wide at the top. */
function scorch(g: Geo, w: number, h: number): Geo { const f = (a: number, b: number, z: number) => g.quad([-w * a * 0.34, -h * b / 2, z], [w * a * 0.3, -h * b / 2, z], [w * a / 2, h * b / 2, z], [-w * a / 2, h * b / 2, z]); g.mat(MAT.FLAT, 0x57524e); f(1, 1, 0.004); g.mat(MAT.FLAT, 0x4a494e); return f(0.6, 0.72, 0.007); }
/** Rust or grime that has run down from the origin. */
function run(g: Geo, h: number, w = 0.03, color = RUST): Geo { g.mat(MAT.FLAT, color); return g.tri([-w / 2, 0, 0.005], [-w * 0.1, -h, 0.005], [w / 2, 0, 0.005]).tri([w * 0.3, 0, 0.005], [w * 0.55, -h * 0.55, 0.005], [w * 0.95, 0, 0.005]); }
/** Paint worn to bare metal along an edge: a few uneven chips. */
function chips(g: Geo, w: number, n: number, color = ALLOY): Geo { g.mat(MAT.METAL, color); for (let i = 0; i < n; i++) { const x = w * ((i + 0.5) / n - 0.5), a = w / n * (0.24 + 0.2 * ((i * 7) % 3) / 2), h = 0.014 + 0.012 * ((i * 5) % 3); g.quad([x - a, -h, 0.005], [x + a * 0.7, -h * 0.7, 0.005], [x + a, h, 0.005], [x - a * 0.8, h * 0.6, 0.005]); } return g; }
/** Laser warning receiver: a low wedge with a window on each of its three outer faces. Stands on +Y, looks along +Z. */
function warner(g: Geo): Geo { g.mat(MAT.PAINT, DEEP).box(0, 0.035, 0, 0.13, 0.07, 0.11, { taper: [0.75, 0.7] }); g.mat(MAT.GLASS, 0x2a1c22); g.push(0, 0.036, 0.047, -0.23); card(g, 0, 0, 0.07, 0.03, 0.003); g.pop(); for (const s of SIDES) { g.push(s * 0.058, 0.036, 0, 0, s * Math.PI / 2).push(0, 0, 0, -0.23); card(g, 0, 0, 0.05, 0.03, 0.003); g.pop().pop(); } return g; }
/** Low sensor blister on +Y. */
function blister(g: Geo, r = 0.08, h = 0.06, color = DARK): Geo { g.mat(MAT.PAINT, PALE).cyl(0, 0.008, 0, r * 1.3, r * 1.2, 0.016, 'y', 8, true); g.mat(MAT.GLASS, color).cyl(0, 0.016 + h * 0.3, 0, r, r * 0.85, h * 0.6, 'y', 8, false).cyl(0, 0.016 + h * 0.8, 0, r * 0.85, r * 0.3, h * 0.4, 'y', 8, true); return g; }
/** Umbilical socket: flange, bore and pins. Its cap hangs beside it and is drawn separately. */
function socket(g: Geo, r = 0.06): Geo { g.mat(MAT.METAL, PIPE); slab(g, 0, 0, r * 2.7, r * 2.7, 0.012); g.mat(MAT.METAL, ALLOY).cyl(0, 0, 0.025, r, r, 0.034, 'z', 8); g.mat(MAT.FLAT, DARK).cyl(0, 0, 0.0435, r * 0.74, r * 0.74, 0.004, 'z', 8); g.mat(MAT.METAL, COPPER); for (const [x, y] of [[0.3, 0.2], [-0.3, 0.2], [0, -0.35]]) slab(g, x * r, y * r, 0.012, 0.012, 0.006, 0.046); return g; }
/** That cap on its lanyard, hanging from the origin. */
const cap = (g: Geo, r = 0.058): Geo => { rod(g.mat(MAT.METAL, PIPE), [0, 0, 0.02], [0, -0.09, 0.03], 0.005, 3); return g.mat(MAT.RUBBER, 0x2c2a28).cyl(0, -0.09 - r, 0.03, r, r, 0.026, 'z', 8); };
/** Braided earthing strap hanging from the origin, with its lug. */
function braid(g: Geo, len: number): Geo { g.mat(MAT.METAL, PIPE).box(0, -0.01, 0, 0.06, 0.04, 0.03); g.mat(MAT.METAL, COPPER).box(0, -len / 2, 0, 0.032, len, 0.008); return g.mat(MAT.METAL, ALLOY).box(0, -len, 0, 0.044, 0.04, 0.016); }
/** Sight glass: a framed slot with fluid in the lower part. */
function gauge(g: Geo, w = 0.05, h = 0.18, full = 0.6, fluid = 0x2f5a5c): Geo { g.mat(MAT.METAL, ALLOY); slab(g, 0, 0, w + 0.03, h + 0.03, 0.012); g.mat(MAT.GLASS, 0x1a2226); card(g, 0, 0, w, h, 0.014); g.mat(MAT.FLAT, fluid); card(g, 0, -h * (1 - full) / 2, w * 0.7, h * full * 0.94, 0.017); g.mat(MAT.FLAT, CHALK); return card(g, 0, h * 0.28, w, 0.006, 0.018); }
/** Trimmed mount for a small lamp on +Y; the light itself blinks and is drawn by `wink`. */
const bezel = (g: Geo, x = 0): Geo => g.mat(MAT.METAL, PIPE).box(x, 0.008, 0, 0.05, 0.016, 0.05);
const wink = (g: Geo, color: number, x = 0): Geo => g.mat(MAT.LIGHT, color).box(x, 0.022, 0, 0.026, 0.018, 0.026);
/** Cooling fan lying in a shallow ring: the ring and its guard. */
function ring(g: Geo, r: number): Geo { g.mat(MAT.FLAT, DARK).cyl(0, 0.004, 0, r, r, 0.008, 'y', 10); g.mat(MAT.PAINT, DEEP); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, b = ((i + 1) / 10) * Math.PI * 2, P = (t: number, q: number, y: number): V => [Math.sin(t) * q, y, Math.cos(t) * q], o = r * 1.16; g.quad(P(a, o, 0), P(b, o, 0), P(b, o, 0.045), P(a, o, 0.045)).quad(P(a, o, 0.045), P(b, o, 0.045), P(b, r, 0.045), P(a, r, 0.045)).quad(P(a, r, 0.045), P(b, r, 0.045), P(b, r, 0), P(a, r, 0)); } g.mat(MAT.METAL, PIPE); return g.box(0, 0.052, 0, r * 2.2, 0.008, 0.014).box(0, 0.052, 0, 0.014, 0.008, r * 2.2); }
/** A fan set into the deck: still ring and guard, blades that turn. */
function blower(k: Rig, x: number, z: number, r: number, speed: number) { up(k, x, z, g => ring(g, r)); const y = k.top(x, z) + 0.022; k.move('spin', [x, y, z], { speed }, g => { g.push(x, y, z); fan(g, r * 0.92, 5, 0x4a4e50); g.pop(); }); }
/** Pipe laid along the top of a part through x, z points, lifted clear, with a clip at each point. */
function pipe(k: Rig, pts: [number, number][], r = 0.016, color = PIPE, mat: number = MAT.METAL) { const p = pts.map(([x, z]): V => [x, k.top(x, z) + r + 0.004, z]); line(k.g.mat(mat, color), p, r, 5); k.g.mat(MAT.METAL, ALLOY); for (const [x, y, z] of p) k.g.box(x, y, z, r * 3.4, r * 2.5, 0.03); }
/** Thin line drawn on top of a part through x, z points: the joint between two tiles. */
function joint(k: Rig, a: [number, number], b: [number, number], w = 0.012, n = 1, color = DARK) { k.g.mat(MAT.FLAT, color); const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[1] - a[1]) / L * w / 2, uz = -(b[0] - a[0]) / L * w / 2, P = (t: number, s: number): V => { const x = a[0] + (b[0] - a[0]) * t + ux * s, z = a[1] + (b[1] - a[1]) * t + uz * s; return [x, k.top(x, z) + 0.005, z]; }; for (let i = 0; i < n; i++) { const p = P(i / n, 1), q = P(i / n, -1), r = P((i + 1) / n, -1), s = P((i + 1) / n, 1), ny = (q[2] - p[2]) * (s[0] - p[0]) - (q[0] - p[0]) * (s[2] - p[2]); if (ny > 0) k.g.quad(p, q, r, s); else k.g.quad(s, r, q, p); } }
/** Cord laced through a skirt: a zigzag between two heights on one side. */
function lacing(k: Rig, s: 1 | -1, y0: number, y1: number, z0: number, z1: number, n: number, color = 0x6b675a) { const p: V[] = []; for (let i = 0; i <= n * 2; i++) { const y = i % 2 ? (y0 + y1) / 2 : i % 4 ? y1 : y0, z = z0 + (z1 - z0) * i / n / 2; p.push([k.side(s, y, z) + s * 0.012, y, z]); } line(k.g.mat(MAT.FABRIC, color), p, 0.009, 3); k.g.mat(MAT.METAL, ALLOY); for (const [i, q] of p.entries()) if (i % 2 === 0) k.g.box(q[0] - s * 0.004, q[1], q[2], 0.012, 0.028, 0.028); }
/** Vulcanised patch on a rubber skirt, with its row of stitches. */
function patch(g: Geo, w: number, h: number): Geo { g.mat(MAT.RUBBER, PATCH); slab(g, 0, 0, w, h, 0.01); g.mat(MAT.FLAT, 0x5d594e); const n = Math.max(2, Math.round(w / 0.07)); for (let i = 0; i < n; i++) for (const s of SIDES) card(g, w * ((i + 0.5) / n - 0.5), s * (h / 2 - 0.02), 0.03, 0.007, 0.012); return g; }
/** Strip of skirt cloth hanging from the origin, seen from outside only, under a clamped batten. */
function hem(k: Rig, at: V, yaw: number, w: number, h: number, phase: number, amp = 0.045) { put(k, at, [0, yaw, 0], g => { g.mat(MAT.METAL, PIPE); slab(g, 0, 0, w, 0.03, 0.022); }); k.move('cloth', at, { amp, speed: 1.1, phase }, g => { g.push(...at, 0, yaw, 0).mat(MAT.RUBBER, SKIRT); for (let i = 0; i < 3; i++) { const a = -h * i / 3, b = -h * (i + 1) / 3; g.quad([-w / 2, b, 0.008], [w / 2, b, 0.008], [w / 2, a, 0.008], [-w / 2, a, 0.008]); } g.pop(); }); }
/** A row of those along one side, hung at height y. */
const hems = (k: Rig, s: 1 | -1, y: number, z0: number, z1: number, n: number, h: number) => { const w = (z1 - z0) / n; for (let i = 0; i < n; i++) { const z = z0 + w * (i + 0.5), x = Math.max(...[-0.48, -0.24, 0, 0.24, 0.48].map(t => k.side(s, y, z + t * w) * s)) * s; hem(k, [x, y, z], s * Math.PI / 2, w - 0.008, h, i * 0.37 + (s > 0 ? 0 : 0.5)); } };
/** Small search head on a post: turns to and fro. Stands on +Y, looks along +Z. */
function seeker(g: Geo, h = 0.1): Geo { g.mat(MAT.METAL, PIPE).cyl(0, h / 2, 0, 0.026, 0.02, h, 'y', 6, false); g.mat(MAT.PAINT, PALE).box(0, h + 0.035, 0, 0.13, 0.075, 0.09, { taper: [0.85, 0.8] }); g.mat(MAT.GLASS, C.lens); g.push(0.024, h + 0.035, 0.041, -0.12); card(g, 0, 0, 0.055, 0.042, 0.003); g.pop(); g.mat(MAT.GLASS, 0x4a2020); g.push(-0.036, h + 0.035, 0.041, -0.12); card(g, 0, 0, 0.024, 0.024, 0.003); return g.pop(); }
/** Upright sensor fin: a thin swept blade on a turning foot. */
function finned(g: Geo, h = 0.16): Geo { g.mat(MAT.METAL, PIPE).cyl(0, 0.014, 0, 0.05, 0.04, 0.028, 'y', 8); g.mat(MAT.PAINT, PALE).box(0, 0.028 + h / 2, 0, 0.022, h, 0.13, { taper: [0.8, 0.55], shear: [0, -0.03] }); g.mat(MAT.FLAT, DARK).box(0, 0.028 + h * 0.55, 0, 0.027, 0.02, 0.09); return g; }
const lamps = (k: Rig, x: number, z: number, list: [number, number, number][]) => { up(k, x, z, g => list.forEach((_, i) => bezel(g, i * 0.07))); list.forEach(([color, amp, speed], i) => up(k, x + i * 0.07, z, g => wink(g, color), ['blink', { amp, speed, phase: i * 0.4 }])); };
/** Flap over an opening, hinged along its top edge at `at` and hanging down towards the stern. */
const flap = (k: Rig, at: V, w: number, h: number, amp: number, color = 0x4e4640) => { k.g.push(...at).mat(MAT.METAL, PIPE).box(0, 0, 0, w + 0.03, 0.018, 0.018).pop(); k.move('puff', at, { amp: -amp, phase: at[0] }, g => { g.push(...at).mat(MAT.METAL, color).box(0, -h / 2, -0.012, w, h, 0.008).pop(); }); };
const it = (on: string) => (n: string, fn: (k: Rig) => void): Detail => ({ n, on, put: fn });
const hull = it('hull'), turret = it('turret'), gun = it('gun'), mast = it('mast');
const both = (fn: (s: 1 | -1) => void) => { fn(1); fn(-1); };

// ------------------------------------------------------------------ Strix scout robot: small, cheap, hard used
const strix: Detail[] = [
  hull('coolant line and clips', k => pipe(k, [[0.74, -1.72], [0.7, -1.3], [0.7, -0.6], [0.62, -0.42], [0.62, 0.35]])),
  hull('capacitor vents', k => both(s => flat(k, s * 0.3, -0.62, g => vent(g, 0.3, 0.17, 4)))),
  hull('deck cooling fan', k => blower(k, 0.32, 0.78, 0.11, 11)),
  hull('terrain search fin', k => up(k, -0.3, 0.8, g => finned(g, 0.15), ['scan', { amp: 1.1, speed: 0.35, phase: 0.2 }])),
  hull('laser warning receivers', k => both(s => { up(k, s * 0.72, 1.36, warner, undefined, s * 0.5); up(k, s * 0.7, -1.84, warner, undefined, Math.PI - s * 0.5); })),
  hull('quarter-turn access panel', k => flat(k, -0.62, 0.02, g => panel(g, 0.24, 0.42))),
  hull('maker\'s plate', k => stern(k, -0.38, 0.74, g => maker(g, 0.2, 0.11))),
  hull('cell bay stencil', k => both(s => side(k, s, 0.99, -1.78, g => text(g, 'CELL 2', 0.065, CHALK)))),
  hull('umbilical socket', k => stern(k, 0.4, 0.76, g => socket(g, 0.05))),
  hull('umbilical cap on its lanyard', k => { const z = k.back(0.27, 0.8); hang(k, [0.27, 0.8, z], Math.PI, g => cap(g, 0.048), ['swing', { amp: 0.7, axis: 'z', phase: 0.3 }]); }),
  hull('status lamps', k => lamps(k, -0.44, 1.3, [[GREEN, 0.75, 0.3], [AMBER, 0.3, 0.42]])),
  hull('stub aerial', k => up(k, -0.7, -0.42, g => aerial(g, 0.55, 0.008), ['whip', { amp: 3.2, phase: 0.1 }])),
  hull('earthing strap', k => { const z = k.back(-0.12, 0.63); hang(k, [-0.12, 0.62, z - 0.01], Math.PI, g => braid(g, 0.44), ['swing', { amp: 0.5, axis: 'x', phase: 0.6 }]); }),
  hull('wiring loom between the wheels', k => both(s => { for (const [a, b] of [[0.5, 1.12], [-1.12, -0.5]]) { const x = k.side(s, 0.7, (a + b) / 2) + s * 0.014; sag(k.g, [x, 0.74, a], [x, 0.74, b], 0.05, 0.012, 4, MAT.RUBBER, 0x232527); } })),
  hull('sight glass', k => side(k, 1, 0.66, 0.68, g => gauge(g, 0.045, 0.14, 0.55))),
  hull('primer patch', k => side(k, -1, 1.0, 1.28, g => { g.mat(MAT.FLAT, PRIMER); card(g, 0, 0, 0.17, 0.09); turn(g, -0.06, 0, 0.005); turn(g, 0.06, 0, 0.005); })),
  hull('worn nose edge', k => both(s => bow(k, s * 0.4, 0.935, g => chips(g, 0.36, 5)))),
  hull('rust below the grille', k => { for (const [x, h] of [[-0.52, 0.12], [0.16, 0.17], [0.55, 0.1]]) stern(k, x, 0.9, g => run(g, h, 0.026)); }),
  hull('heat stain by the louvres', k => flat(k, 0, -2.31, g => scorch(g, 0.7, 0.07), 0)),
  turret('sight hood', k => { const y = k.top(-0.36, 0.1); k.g.mat(MAT.FLAT, DARK).box(-0.36, y + 0.004, 0.22, 0.27, 0.012, 0.16); for (const s of SIDES) k.g.box(-0.36 + s * 0.13, y - 0.05, 0.265, 0.01, 0.1, 0.07); }),
  turret('round counter', k => side(k, 1, 0.92, -0.04, g => { gauge(g, 0.2, 0.045, 1, 0x5a5238); })),
  turret('sight cable', k => { const p: V = [-0.36, 0.77, -0.13]; sag(k.g, p, [-0.12, 0.3, -0.21], 0.06, 0.013, 5, MAT.RUBBER, 0x232527); k.g.mat(MAT.METAL, ALLOY).box(-0.36, 0.785, -0.13, 0.05, 0.04, 0.05).box(-0.12, 0.3, -0.21, 0.05, 0.04, 0.04); }),
  turret('arming ribbon', k => { const p: V = [0.4, 0.82, k.back(0.4, 0.86) - 0.004]; k.move('cloth', p, { amp: 0.09, speed: 1.2 }, g => { g.push(...p, 0, Math.PI, 0); cloth(g, 0.035, 0.24, 0x6e2a22, 4); g.pop(); }); }),
];

// ------------------------------------------------------------------ Vargr recce
const vargr: Detail[] = [
  hull('nose coolant line', k => pipe(k, [[0.98, 2.3], [0.92, 2.8], [0.74, 3.1], [0.74, 3.6]])),
  hull('trim vane scuffs', k => flat(k, 0, 3.86, g => chips(g, 1.15, 8))),
  hull('laser warning receivers', k => both(s => { up(k, s * 0.86, 3.0, warner, undefined, s * 0.7); up(k, s * 1.02, -3.3 + (s > 0 ? -0.24 : 0), warner, undefined, Math.PI - s * 0.7); })),
  hull('terrain search head', k => up(k, 0, 2.52, g => seeker(g, 0.07), ['scan', { amp: 0.9, speed: 0.32 }])),
  hull('deck cooling fan', k => blower(k, 0.62, -3.2, 0.12, 10)),
  hull('pod numbers', k => both(s => [2.0, -2.02].forEach((z, i) => flat(k, s * 1.86, z, g => text(g, '0' + (i * 2 + (s > 0 ? 1 : 2)), 0.11, CHALK))))),
  hull('maker\'s plate', k => side(k, 1, 0.88, 0.52, g => maker(g, 0.22, 0.09))),
  hull('earthing straps', k => both(s => { const x = s * 0.5; hang(k, [x, 0.7, k.back(x, 0.72) + 0.02], Math.PI, g => braid(g, 0.52), ['swing', { amp: 0.45, axis: 'x', phase: s * 0.2 }]); })),
  hull('umbilical socket', k => side(k, 1, 1.18, -3.3, g => socket(g, 0.06))),
  hull('umbilical cap on its lanyard', k => { const x = k.side(1, 1.24, -3.12); hang(k, [x, 1.25, -3.12], Math.PI / 2, g => cap(g, 0.056), ['swing', { amp: 0.6, axis: 'x' }]); }),
  hull('exhaust rain flap', k => flap(k, [-1.36, 1.815, 1.06], 0.16, 0.17, 0.9)),
  hull('heat stain behind the exhaust', k => side(k, -1, 1.56, 0.65, g => { g.push(0, 0, 0, 0, 0, -Math.PI / 2); scorch(g, 0.2, 0.3); g.pop(); })),
  hull('stub aerial', k => up(k, -1.08, -3.55, g => aerial(g, 0.6, 0.009), ['whip', { amp: 3, phase: 0.4 }])),
  hull('ceramic tile seams', k => both(s => { for (let i = 0; i < 6; i++) side(k, s, 1.18, -0.75 + i * 0.3, g => { g.mat(MAT.FLAT, DARK); card(g, 0, 0, 0.012, 0.23); }); side(k, s, 1.18, 0, g => { g.mat(MAT.FLAT, DARK); card(g, 0, 0.118, 1.5, 0.01); }); })),
  hull('replaced tiles in primer', k => { side(k, -1, 1.18, 0.3, g => { g.mat(MAT.FLAT, PRIMER); card(g, 0, 0, 0.27, 0.21, 0.007); }); side(k, 1, 1.18, -0.3, g => { g.mat(MAT.FLAT, PRIMER_G); card(g, 0, 0, 0.27, 0.21, 0.007); }); }),
  hull('coolant sight glass', k => side(k, -1, 1.18, -3.3, g => gauge(g, 0.05, 0.15, 0.7))),
  hull('quarter-turn access panels', k => both(s => side(k, s, 1.18, -1.25, g => panel(g, 0.42, 0.2)))),
  hull('driver\'s status lamps', k => lamps(k, 0.95, 0.98, [[GREEN, 0.7, 0.28], [AMBER, 0.25, 0.4]])),
  hull('rust runs on the stern', k => { for (const [x, h] of [[-0.62, 0.2], [0.2, 0.15], [0.68, 0.24]]) stern(k, x, 0.86, g => run(g, h, 0.034)); }),
  hull('handling stencil', k => both(s => side(k, s, 1.18, 2.55, g => text(g, 'C00L 4', 0.085, CHALK)))),
  turret('proximity blister', k => up(k, 0.5, -0.88, g => blister(g, 0.09, 0.07))),
  turret('threat search fin', k => up(k, 0.62, 0.1, g => finned(g, 0.14), ['scan', { amp: 1.2, speed: 0.27, phase: 0.5 }])),
  turret('launcher feed hoses', k => both(s => { const y = k.top(s * 0.6, -0.4); sag(k.g, [s * 0.6, y + 0.01, -0.4], [s * 1.08, 0.86, -0.4], 0.03, 0.018, 4, MAT.RUBBER, 0x232527); k.g.mat(MAT.METAL, ALLOY).box(s * 0.6, y + 0.015, -0.4, 0.07, 0.03, 0.07); })),
  turret('cheek numbers', k => both(s => side(k, s, 0.58, 0.16, g => text(g, '47', 0.13, INK)))),
  turret('loose rack strap', k => { const p: V = [-0.5, 0.5, -1.865]; k.move('cloth', p, { amp: 0.07, speed: 1.1, phase: 0.3 }, g => { g.push(...p, 0, Math.PI, 0); cloth(g, 0.045, 0.34, 0x45443a, 4); g.pop(); }); }),
];

// ------------------------------------------------------------------ Volk main battle tank
const volk: Detail[] = [
  hull('skirt patches', k => { side(k, 1, 0.53, 1.35, g => patch(g, 0.34, 0.17)); side(k, -1, 0.55, -0.7, g => patch(g, 0.24, 0.2)); side(k, -1, 0.52, 2.0, g => patch(g, 0.42, 0.14)); }),
  hull('skirt lacing', k => both(s => lacing(k, s, 0.46, 0.6, 2.38, 3.0, 8))),
  hull('rippling skirt hem', k => both(s => hems(k, s, 0.42, -1.55, 0.85, 4, 0.17))),
  hull('engine deck coolant line', k => pipe(k, [[1.36, -0.32], [1.46, -0.9], [1.46, -1.7], [1.44, -2.6], [1.38, -2.95]], 0.02)),
  hull('crew bay cooling fan', k => blower(k, 0, 1.0, 0.15, 9)),
  hull('stowage vent flaps', k => both(s => { const x = s * 1.33, y = k.top(x, 0.1) + 0.014; k.g.mat(MAT.FLAT, DARK).box(x, y - 0.012, 0.2, 0.24, 0.01, 0.22); k.move('puff', [x, y, 0.1], { amp: 0.32, phase: s }, g => { g.mat(MAT.METAL, 0x565a5b); for (const q of [0, 0.075, 0.15]) g.box(x, y + 0.004, 0.13 + q, 0.22, 0.008, 0.06); }); })),
  hull('stowage stencils', k => both(s => flat(k, s * 1.33, 0.56, g => text(g, s > 0 ? 'CELL' : 'FUSE', 0.075, CHALK)))),
  hull('quarter-turn deck panels', k => both(s => flat(k, s * 0.76, 0.38, g => panel(g, 0.46, 0.44, PAINT)))),
  hull('stern earthing strap', k => hang(k, [-0.45, 0.66, k.back(-0.45, 0.68) - 0.01], Math.PI, g => braid(g, 0.5), ['swing', { amp: 0.45, axis: 'x' }])),
  hull('umbilical socket', k => stern(k, 0.2, 1.16, g => socket(g, 0.07))),
  hull('umbilical cap on its lanyard', k => hang(k, [0.42, 1.24, k.back(0.42, 1.24)], Math.PI, g => cap(g, 0.066), ['swing', { amp: 0.6, axis: 'z' }])),
  hull('maker\'s plate', k => stern(k, 0.2, 1.37, g => maker(g, 0.22, 0.11))),
  hull('replaced bricks in primer', k => { flat(k, 0.69, 3.01, g => { g.mat(MAT.FLAT, PRIMER); card(g, 0, 0, 0.23, 0.22, 0.006); }); flat(k, -1.02, 2.67, g => { g.mat(MAT.FLAT, PRIMER_G); card(g, 0, 0, 0.23, 0.22, 0.006); }); }),
  hull('brick numbers', k => { ([[-0.35, 3.37, '4A'], [1.02, 3.37, '4C'], [-0.69, 2.31, '1B'], [0.35, 2.67, '2A']] as const).forEach(([x, z, t]) => flat(k, x, z, g => text(g, t, 0.07, INK))); }),
  hull('heat stain over the exhaust', k => stern(k, 1.0, 1.345, g => scorch(g, 0.62, 0.13))),
  hull('worn fender edges', k => both(s => { for (const z of [1.2, -0.7, -2.7]) up(k, s * 1.53, z, g => { g.push(0, 0, 0, -Math.PI / 2, 0, 0).push(0, 0, 0, 0, 0, Math.PI / 2); chips(g, 0.5, 5); g.pop().pop(); }); })),
  turret('proximity search fin', k => up(k, 0, 0.24, g => finned(g, 0.14), ['scan', { amp: 1.2, speed: 0.3 }])),
  turret('laser warning receivers', k => both(s => { up(k, s * 0.86, 0.0, warner, undefined, s * 0.9); })),
  turret('roof status lamps', k => lamps(k, 0.42, -1.18, [[GREEN, 0.7, 0.25], [AMBER, 0.25, 0.37]])),
  turret('stub aerial', k => up(k, 0, -1.66, g => aerial(g, 0.5, 0.009), ['whip', { amp: 3.4, phase: 0.7 }])),
  turret('hanging tow links', k => { const p: V = [-0.68, 0.19, -2.35]; k.move('swing', p, { amp: 0.6, axis: 'z', phase: 0.2 }, g => { g.push(...p); chain(g, 0.3, 0x56504a); g.push(0, -0.29, 0); shackle(g, 0.6, 0x56504a); g.pop().pop(); }); }),
  turret('loose net tail', k => { const p: V = [0.08, 0.52, -2.365]; k.move('cloth', p, { amp: 0.07, phase: 0.6 }, g => { g.push(...p, 0, Math.PI, 0); cloth(g, 0.26, 0.3, 0x4b4d41, 4); g.pop(); }); }),
  turret('rear quarter stencil', k => both(s => side(k, s, 0.5, -1.7, g => text(g, '308', 0.1, CHALK)))),
];

// ------------------------------------------------------------------ Sokol air defence
const sokol: Detail[] = [
  hull('deck cooling fans', k => both(s => blower(k, s * 0.74, -2.3, 0.11, 10 + s))),
  hull('launcher coolant lines', k => both(s => pipe(k, [[s * 0.78, -0.84], [s * 0.84, -1.05], [s * 0.84, -2.02], [s * 0.8, -2.14]]))),
  hull('bonnet search head', k => up(k, 0, 1.2, g => seeker(g, 0.06), ['scan', { amp: 0.9, speed: 0.33, phase: 0.1 }])),
  hull('power unit lamps', k => lamps(k, -0.32, -2.72, [[GREEN, 0.75, 0.3], [AMBER, 0.3, 0.41], [RED, 0.12, 0.33]])),
  hull('umbilical socket', k => side(k, 1, 1.02, -1.2, g => socket(g, 0.055))),
  hull('umbilical cap on its lanyard', k => hang(k, [k.side(1, 1.1, -1.03), 1.1, -1.03], Math.PI / 2, g => cap(g, 0.052), ['swing', { amp: 0.6, axis: 'x' }])),
  hull('maker\'s plate', k => side(k, 1, 1.12, -1.2, g => { g.push(0, 0.045, 0); maker(g, 0.18, 0.08); g.pop(); })),
  hull('quarter-turn flank panels', k => both(s => side(k, s, 0.96, 1.0, g => panel(g, 0.34, 0.3, PAINT)))),
  hull('locker stencils', k => both(s => flat(k, s * 1.02, -1.64, g => text(g, s > 0 ? 'FUSE' : 'CELL', 0.05, INK), s * Math.PI / 2))),
  hull('rippling lift skirt', k => both(s => hems(k, s, 0.7, -1.12, 1.08, 4, 0.2))),
  hull('earthing strap', k => hang(k, [0.32, 0.72, k.back(0.32, 0.74) - 0.01], Math.PI, g => braid(g, 0.54), ['swing', { amp: 0.45, axis: 'x' }])),
  hull('pad numbers', k => both(s => ([[1.574, 1.7, 0.33], [1.645, -1.72, 0.4]] as const).forEach(([x, z, o], i) => flat(k, s * x, z - o, g => text(g, String(i * 2 + (s > 0 ? 1 : 2)), 0.09, CHALK))))),
  hull('heat stain behind the exhaust', k => side(k, -1, 1.0, -1.18, g => { g.push(0, 0, 0, 0, 0, Math.PI / 2); scorch(g, 0.14, 0.26); g.pop(); })),
  hull('nose laser warning receivers', k => both(s => up(k, s * 0.92, 2.42, warner, undefined, s * 0.5))),
  hull('stub aerial', k => up(k, -1.04, -2.47, g => aerial(g, 0.55, 0.008), ['whip', { amp: 3.2, phase: 0.3 }])),
  hull('worn bumper', k => bow(k, 0.55, 0.69, g => chips(g, 0.4, 5))),
  hull('primer patch', k => side(k, -1, 1.02, 2.22, g => { g.mat(MAT.FLAT, PRIMER_G); card(g, 0, 0, 0.2, 0.13); turn(g, -0.07, 0, 0.005); turn(g, 0.07, 0, 0.005); })),
  turret('launcher feed hoses', k => both(s => { const x = s * 0.72; line(k.g.mat(MAT.RUBBER, 0x26282a), [[x, 0.26, -0.38], [s * 0.735, 0.55, -0.42], [s * 0.735, 0.95, -0.4], [x, 1.08, -0.36]], 0.018, 5); k.g.mat(MAT.METAL, ALLOY); for (const y of [0.42, 0.78]) k.g.box(x, y, -0.41, 0.06, 0.03, 0.06); })),
  turret('yoke stencils', k => both(s => side(k, s, 0.36, 0.06, g => text(g, 'L0AD 8', 0.06, INK)))),
  turret('interrogator fin', k => up(k, -0.94, 0.0, g => finned(g, 0.13), ['scan', { amp: 1.3, speed: 0.28, phase: 0.6 }])),
  gun('tube pressure gauges', k => both(s => { for (const y of [0.24, -0.24]) side(k, s, y, -0.32, g => gauge(g, 0.035, 0.11, 0.8, 0x3d5a3c)); })),
  gun('tube batch stencils', k => both(s => side(k, s, -0.27, 0.45, g => text(g, 'SEAL 2-8', 0.07, INK)))),
  gun('loose strap end', k => { const p: V = [0.3, -0.495, -0.62]; k.move('cloth', p, { amp: 0.08, phase: 0.2 }, g => { g.push(...p, 0, Math.PI / 2, 0); cloth(g, 0.04, 0.22, 0x4a4940, 4); g.pop(); }); }),
];

// ------------------------------------------------------------------ Aegis projector: the newest and cleanest of them
const aegis: Detail[] = [
  hull('mast coolant lines', k => both(s => pipe(k, [[s * 0.42, -2.05], [s * 0.42, -2.5], [s * 0.36, -2.72], [s * 0.36, -3.5]], 0.028))),
  hull('capacitor cooling fan', k => blower(k, 0, -2.72, 0.2, 8)),
  hull('quarter-turn pod panels', k => both(s => { for (const z of [0, -1.8]) flat(k, s * 1.66, z, g => panel(g, 0.44, 0.52, DEEP)); })),
  hull('rippling lift skirt', k => both(s => hems(k, s, 0.46, -3.3, 3.1, 8, 0.17))),
  hull('skirt lacing', k => both(s => lacing(k, s, 0.52, 0.66, -0.7, 0.7, 10))),
  hull('laser warning receivers', k => both(s => { up(k, s * 0.86, 3.3, warner, undefined, s * 0.6); up(k, s * 1.1, -3.72, warner, undefined, Math.PI - s * 0.6); })),
  hull('bow search head', k => up(k, 0, 3.3, g => seeker(g, 0.07), ['scan', { amp: 0.9, speed: 0.3 }])),
  hull('charge state lamps', k => lamps(k, -0.07, 0.35, [[GREEN, 0.8, 0.22], [GREEN, 0.5, 0.31], [AMBER, 0.2, 0.4]])),
  hull('cab stub aerial', k => up(k, -0.72, 1.06, g => aerial(g, 0.55, 0.009), ['whip', { amp: 3.2 }])),
  hull('maker\'s plate', k => side(k, 1, 1.58, -0.12, g => maker(g, 0.26, 0.13))),
  hull('capacitor numbers', k => both(s => { for (let i = 0; i < 5; i++) { const z = -3.3 + i * 0.62; aim(k, [k.side(s, 1.94, z) + s * 0.004, 1.94, z], [s, 0, 0], g => text(g, (s > 0 ? 'A' : 'B') + (i + 1), 0.07, CHALK)); } })),
  hull('umbilical socket', k => side(k, -1, 1.58, 0.1, g => socket(g, 0.075))),
  hull('umbilical cap on its lanyard', k => hang(k, [k.side(-1, 1.68, -0.12), 1.68, -0.12], -Math.PI / 2, g => cap(g, 0.07), ['swing', { amp: 0.55, axis: 'x' }])),
  hull('coolant sight glasses', k => both(s => { for (const z of [-0.36, -0.46]) side(k, s, 1.58, z, g => gauge(g, 0.04, 0.16, z < -0.4 ? 0.5 : 0.72)); })),
  hull('ceramic tile seams', k => { for (const x of [-0.6, -0.2, 0.2, 0.6]) joint(k, [x, 3.55], [x, 4.2]); for (const z of [3.72, 3.98]) joint(k, [-0.82, z], [0.82, z]); }),
  hull('replaced tiles in primer', k => { flat(k, 0.4, 3.85, g => { g.mat(MAT.FLAT, PRIMER_G); card(g, 0, 0, 0.36, 0.28, 0.007); }); flat(k, -0.4, 4.09, g => { g.mat(MAT.FLAT, 0x74706a); card(g, 0, 0, 0.36, 0.2, 0.007); }); }),
  hull('stern earthing straps', k => both(s => hang(k, [s * 0.55, 0.88, k.back(s * 0.55, 0.9) - 0.01], Math.PI, g => braid(g, 0.7), ['swing', { amp: 0.4, axis: 'x', phase: s * 0.2 }]))),
  hull('rattling stern louvres', k => { flat(k, 0, -4.05, g => { g.mat(MAT.FLAT, DARK); card(g, 0, 0, 1.1, 0.44); }, 0); for (let i = 0; i < 4; i++) { const z = -3.92 - i * 0.1, y = k.top(0, z) + 0.02, a = Math.atan((k.top(0, z + 0.03) - k.top(0, z - 0.03)) / 0.06); k.move('shiver', [0, y, z], { amp: 0.006, phase: i * 0.3 }, g => { g.push(0, y, z, -a + 0.35).mat(MAT.METAL, i > 1 ? 0x57504b : 0x5c6063).box(0, 0, 0, 1.06, 0.01, 0.085).pop(); }); } }),
  hull('heat stain below the louvres', k => stern(k, 0, 1.3, g => scorch(g, 0.9, 0.16))),
  hull('swinging bow tow links', k => both(s => { const x = s * 0.5, z = k.front(x, 0.96); k.g.mat(MAT.METAL, PIPE).box(x, 0.96, z + 0.02, 0.14, 0.06, 0.08); hang(k, [x, 0.95, z + 0.05], 0, g => shackle(g, 0.85), ['swing', { amp: 0.6, axis: 'x', phase: s }]); })),
  hull('worn pod edges', k => both(s => { for (const z of [2.2, -2.2]) side(k, s, 1.2, z, g => chips(g, 0.8, 6)); })),
  hull('handling stencils', k => both(s => side(k, s, 1.0, 1.75, g => text(g, 'HALF L0AD', 0.11, CHALK)))),
];

// ------------------------------------------------------------------ recovery tractor: the oldest hull in the park, and it shows
const tractor: Detail[] = [
  hull('skirt patches', k => { side(k, 1, 0.66, 2.5, g => patch(g, 0.4, 0.2)); side(k, -1, 0.66, -2.7, g => patch(g, 0.3, 0.22)); side(k, -1, 0.68, 2.85, g => patch(g, 0.22, 0.16)); }),
  hull('skirt lacing', k => both(s => lacing(k, s, 0.5, 0.64, -3.2, -2.5 - (s < 0 ? 0.4 : 0), 8))),
  hull('rippling skirt hem', k => both(s => hems(k, s, 0.7, -1.9, 1.9, 5, 0.26))),
  hull('crane hydraulic lines', k => { pipe(k, [[-0.6, 0.5], [-0.56, 0.1], [-0.56, -1.0]], 0.02); pipe(k, [[-0.68, 0.45], [-0.64, 0.1], [-0.64, -1.0]], 0.02, 0x3a3230); }),
  hull('winch oil cooler fan', k => blower(k, -0.42, -2.35, 0.17, 9)),
  hull('locker lamps', k => lamps(k, -1.42, -1.12, [[AMBER, 0.45, 0.35], [RED, 0.15, 0.28]])),
  hull('crane levers', k => up(k, -1.0, -1.12, g => { g.mat(MAT.PAINT, DEEP).box(0, 0.05, 0, 0.22, 0.1, 0.12, { taper: [0.9, 0.6] }); [[-0.07, 0.2], [0, -0.1], [0.07, 0.12]].forEach(([x, a]) => { rod(g.mat(MAT.METAL, ALLOY), [x, 0.09, 0], [x, 0.22, a * 0.2], 0.007, 4); g.mat(MAT.FLAT, x ? DARK : 0x6e2a22).box(x, 0.23, a * 0.22, 0.026, 0.03, 0.026); }); })),
  hull('boom sling chain', k => { const p: V = [-1.12, 3.1, -3.0]; k.g.mat(MAT.METAL, PIPE).box(-1.12, 3.145, -3.0, 0.36, 0.09, 0.06); k.move('swing', p, { amp: 0.55, axis: 'x' }, g => { g.push(...p); chain(g, 0.62, 0x5a4a3c); g.push(0, -0.6, 0); shackle(g, 0.8, 0x5a4a3c); g.pop().pop(); }); }),
  hull('boom load stencils', k => both(s => side(k, s, 3.2, -1.45, g => text(g, 'L0AD 8000', 0.12, CHALK)))),
  hull('boom end pennant', k => { const p: V = [-1.12 - 0.16, 3.36, -4.3]; k.move('cloth', p, { amp: 0.1, speed: 1.2 }, g => { g.push(...p, 0, -Math.PI / 2, 0); cloth(g, 0.2, 0.26, 0x74302a, 5); g.pop(); }); }),
  hull('rust runs on the spade', k => { for (const [x, h] of [[-1.1, 0.3], [-0.7, 0.18], [0.55, 0.26], [0.98, 0.36], [1.2, 0.2]]) stern(k, x, 1.46, g => run(g, h, 0.05)); }),
  hull('primer plate on the cab', k => side(k, 1, 2.16, -0.62, g => { g.mat(MAT.FLAT, PRIMER); slab(g, 0, 0, 0.42, 0.36, 0.012); for (const a of SIDES) for (const b of SIDES) turn(g, a * 0.17, b * 0.14, 0.012); })),
  hull('quarter-turn bow panel', k => flat(k, 0.1, 3.25, g => panel(g, 0.6, 0.4, PAINT))),
  hull('maker\'s plate', k => flat(k, -0.62, 3.42, g => maker(g, 0.24, 0.13))),
  hull('hydraulic socket', k => side(k, -1, 1.94, -1.75, g => socket(g, 0.065))),
  hull('hydraulic cap on its lanyard', k => hang(k, [k.side(-1, 2.05, -1.55), 2.05, -1.55], -Math.PI / 2, g => cap(g, 0.06), ['swing', { amp: 0.6, axis: 'x' }])),
  hull('crane oil sight glass', k => side(k, -1, 2.35, 0.95, g => gauge(g, 0.06, 0.24, 0.45, 0x6b5a2c))),
  hull('cab stub aerial', k => up(k, 0.72, -0.56, g => aerial(g, 0.6, 0.01), ['whip', { amp: 3, phase: 0.4 }])),
  hull('cab search head', k => up(k, 0.58, 0.6, g => seeker(g, 0.06), ['scan', { amp: 0.8, speed: 0.3 }])),
  hull('stern earthing strap', k => hang(k, [0.5, 0.64, k.back(0.5, 0.66) - 0.01], Math.PI, g => braid(g, 0.5), ['swing', { amp: 0.45, axis: 'x' }])),
  hull('worn bow lip', k => flat(k, 0, 3.86, g => chips(g, 2.0, 9))),
  hull('heat stain by the exhaust', k => flat(k, 1.4, -3.68, g => scorch(g, 0.3, 0.22), 0)),
  turret('sight hood', k => { const y = k.top(-0.4, 0.1); k.g.mat(MAT.FLAT, DARK).box(-0.4, y + 0.004, 0.2, 0.22, 0.012, 0.14); }),
];

// ------------------------------------------------------------------ the Pact's squad carrier
const drover: Detail[] = [
  hull('roof cooling fan', k => blower(k, 0, -0.9, 0.12, 9)),
  hull('laser warning receivers', k => both(s => up(k, s * 0.55, -2.3, warner, undefined, s * 0.7))),
  hull('stub aerial', k => up(k, -0.6, -2.6, g => aerial(g, 0.6, 0.009), ['whip', { amp: 3, phase: 0.4 }])),
  hull('roof wear', k => flat(k, 0, -1.9, g => chips(g, 0.6, 5))),
  hull('maker\'s plate', k => side(k, 1, 1.5, -2.2, g => maker(g, 0.22, 0.09))),
  hull('quarter-turn access panels', k => both(s => side(k, s, 1.5, -1.5, g => panel(g, 0.42, 0.2)))),
  hull('coolant sight glass', k => side(k, -1, 1.5, -2.2, g => gauge(g, 0.05, 0.15, 0.7))),
  hull('replaced tile in primer', k => side(k, -1, 1.55, -0.4, g => { g.mat(MAT.FLAT, PRIMER); card(g, 0, 0, 0.27, 0.21, 0.007); })),
  hull('umbilical socket', k => side(k, 1, 1.5, -0.4, g => socket(g, 0.06))),
  hull('handling stencil', k => both(s => side(k, s, 1.7, 0.4, g => text(g, 'L1FT 2', 0.085, CHALK)))),
  hull('rust runs on the stern', k => { for (const [x, h] of [[-0.5, 0.2], [0.2, 0.15], [0.55, 0.24]]) stern(k, x, 1.5, g => run(g, h, 0.034)); }),
  hull('terrain search head', k => up(k, 0.3, -2.4, g => seeker(g, 0.06), ['scan', { amp: 0.9, speed: 0.32 }])),
  hull('proximity blister', k => up(k, -0.35, -1.6, g => blister(g, 0.08, 0.06))),
];

export const details: DetailFile = { ute_e: strix, bushmaster_e: drover, boxer_e: vargr, abrams_e: volk, nasams_e: sokol, aegis_e: aegis, hercules_e: tractor };
