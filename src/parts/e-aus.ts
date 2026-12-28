// Fine detail for the Australian ground vehicles: HiLux gun ute, Boxer, Abrams, Hawkei NASAMS, drone swarm truck and Hercules.
// They look lived in and mended in the field. Everything here is small and muted, sits on the real surface of the part it names, and keeps clear of
// hatches, gun arcs, wheels, the rank armour (up1..up3) and the pieces that running.ts lets fall off, so nothing is left hanging in the air.
import { Geo, MAT } from '../render/kit';
import { aerial, axe, bolts, C, chain, crowbar, extinguisher, fan, handle, lamp, lens, line, patch, ring, rod, roll, sag, shackle, shovel, tally, text, tin, weld } from '../render/bits';
import type { Detail, DetailFile, Move, MoveOpt, Rig } from '../render/details';

type V = [number, number, number];
type Draw = (g: Geo) => void;
/** Which face of a part: left (+X), right (-X), front, back. Along a side `u` is z, on the front and back it is x. */
type Face = 'L' | 'R' | 'F' | 'B';
const CHALK = 0xb9b6a8, FADED = 0xa9a692, INK = 0x33342e, PRIMER = 0x7d7a6c, WORN = 0x6f6c5a, STRAP = 0x3f3b2c, AMBER = 0x9a5a18, GREEN = 0x3d7a44, ENAMEL = 0xb4b6ac, HIDE = 0x8a7550;

// ---------- putting things on surfaces ----------
/** Height, depth or width of the surface there without counting a miss, for measuring its slope. */
function quiet(k: Rig, f: () => number): number { const m = k.missed, v = f(); const hit = k.missed === m; k.missed = m; return hit ? v : NaN; }
const slope = (f: (d: number) => number, e = 0.025): number => { const s = (f(e) - f(-e)) / (2 * e); return Number.isFinite(s) && Math.abs(s) < 2.2 ? s : 0; };
/** A spot on an upright face: where it is, and the turn that makes +Z point straight out of it and +Y up. */
export function spot(k: Rig, face: Face, u: number, y: number, off = 0): { p: V; rx: number; ry: number } {
  const side = face === 'L' || face === 'R', s = face === 'L' || face === 'F' ? 1 : -1;
  const f = (a: number, b: number) => side ? k.side(s as 1 | -1, b, a) : s > 0 ? k.front(a, b) : k.back(a, b), d = f(u, y);
  const du = slope(e => quiet(k, () => f(u + e, y))), dy = slope(e => quiet(k, () => f(u, y + e)));
  let n: V = side ? [s, -dy * s, -du * s] : [-du * s, -dy * s, s]; const l = Math.hypot(...n); n = [n[0] / l, n[1] / l, n[2] / l];
  return { p: side ? [d + n[0] * off, y + n[1] * off, u + n[2] * off] : [u + n[0] * off, y + n[1] * off, d + n[2] * off], rx: -Math.asin(n[1]), ry: Math.atan2(n[0], n[2]) };
}
/** Draws on an upright face with +Z outwards. */
export function wall(k: Rig, face: Face, u: number, y: number, off: number, fn: Draw, rz = 0): void { const q = spot(k, face, u, y, off); k.g.push(...q.p, q.rx, q.ry, rz); fn(k.g); k.g.pop(); }
/** Draws on top of the part, leaning with it, +Y outwards, turned by ry. */
export function deck(k: Rig, x: number, z: number, ry: number, fn: Draw, off = 0): void { const q = roost(k, x, z, off); k.g.push(...q.p, q.rx, 0, q.rz).push(0, 0, 0, 0, ry); fn(k.g); k.g.pop().pop(); }
function roost(k: Rig, x: number, z: number, off = 0): { p: V; rx: number; rz: number } {
  const y = k.top(x, z), dx = slope(e => quiet(k, () => k.top(x + e, z))), dz = slope(e => quiet(k, () => k.top(x, z + e))), l = Math.hypot(dx, 1, dz), n: V = [-dx / l, 1 / l, -dz / l];
  return { p: [x + n[0] * off, y + n[1] * off, z + n[2] * off], rx: Math.atan2(n[2], n[1]), rz: -Math.asin(n[0]) };
}
/** A moving thing on an upright face. Upright unless lean is set, because hanging things hang straight. */
export function hang(k: Rig, kind: Move, face: Face, u: number, y: number, off: number, o: MoveOpt, fn: Draw, lean = false): void { const q = spot(k, face, u, y, 0), a = q.ry, p: V = [q.p[0] + Math.sin(a) * off, q.p[1], q.p[2] + Math.cos(a) * off]; k.move(kind, p, { axis: face === 'L' || face === 'R' ? 'x' : 'z', ...o }, g => { g.push(...p, lean ? q.rx : 0, a); fn(g); g.pop(); }); }
/** A moving thing standing on top of the part. */
export function perch(k: Rig, kind: Move, x: number, z: number, off: number, o: MoveOpt, fn: Draw): V { const p: V = [x, k.top(x, z) + off, z]; k.move(kind, p, o, g => { g.push(...p); fn(g); g.pop(); }); return p; }

// ---------- small things bits.ts does not have ----------
/** Lays a tool that is drawn along +Z flat on a wall, pointing along local +X. */
export const flat = (g: Geo, fn: Draw, s = 1) => { g.push(0, 0, 0, 0, Math.PI / 2, Math.PI / 2, s); fn(g); g.pop(); };
/** Two webbing straps with keepers over a tool lying along X. */
export const straps = (g: Geo, xs: number[], h = 0.1, d = 0.05) => { for (const x of xs) { g.mat(MAT.FABRIC, STRAP).box(x, 0, 0, 0.035, h, d); g.mat(MAT.METAL, C.steel).box(x, h * 0.32, d / 2, 0.045, 0.03, 0.01); } };
/** Plate with a bolt head at each corner, facing +Z. */
export function mend(g: Geo, w: number, h: number, color: number, mat: number = MAT.PAINT, t = 0.014): void {
  g.mat(mat, color).box(0, 0, t / 2, w, h, t); g.mat(MAT.METAL, 0x57564c); const x = w / 2 - 0.035, y = h / 2 - 0.03; for (const a of [-x, x]) for (const b of [-y, y]) g.quad([a - 0.013, b - 0.013, t + 0.004], [a + 0.013, b - 0.013, t + 0.004], [a + 0.013, b + 0.013, t + 0.004], [a - 0.013, b + 0.013, t + 0.004]);
}
/** Warning stencil: a faded panel with a heading bar and lines too small to read. */
export function notice(g: Geo, w: number, h: number, head = 0x96762f): void {
  const q = (x: number, y: number, a: number, b: number, z: number) => g.quad([x - a / 2, y - b / 2, z], [x + a / 2, y - b / 2, z], [x + a / 2, y + b / 2, z], [x - a / 2, y + b / 2, z]);
  g.mat(MAT.FLAT, FADED); q(0, 0, w, h, 0); g.mat(MAT.FLAT, head); q(0, h * 0.33, w * 0.92, h * 0.2, 0.003); g.mat(MAT.FLAT, INK); for (let i = 0; i < 3; i++) q(-w * (0.03 + i * 0.03), h * (0.08 - i * 0.18), w * (0.8 - i * 0.06), h * 0.07, 0.003);
}
/** Enamel mug hanging by its handle from the origin. */
export function mug(g: Geo, color = ENAMEL): void { line(g.mat(MAT.METAL, C.steel), [[0, 0, 0], [0, -0.035, 0]], 0.006, 3); g.push(0, -0.075, 0, 0, 0, 0.5); g.mat(MAT.FLAT, color).cyl(-0.045, -0.01, 0, 0.04, 0.045, 0.085, 'y', 7).mat(MAT.FLAT, 0x2f3b4a).cyl(-0.045, 0.034, 0, 0.047, 0.047, 0.008, 'y', 7, false); line(g.mat(MAT.FLAT, color), [[0, 0.025, 0], [0.028, 0.02, 0], [0.028, -0.03, 0], [0, -0.035, 0]], 0.007, 3); g.pop(); }
/** Broad-brimmed bush hat lying on +Y. */
export function hat(g: Geo, color = HIDE): void { g.mat(MAT.FABRIC, color).cyl(0, 0.012, 0, 0.17, 0.16, 0.016, 'y', 10).cyl(0, 0.06, 0.005, 0.09, 0.07, 0.09, 'y', 8); g.mat(MAT.FABRIC, 0x4a3d2a).cyl(0, 0.032, 0.005, 0.093, 0.09, 0.02, 'y', 8, false); }
/** Identity tags on a loop of wire, hanging from the origin. */
export function tags(g: Geo, color = 0x8f8c80): void { line(g.mat(MAT.METAL, C.steel), [[0, 0, 0], [0.012, -0.06, 0], [0, -0.09, 0.004], [-0.012, -0.06, 0], [0, 0, 0]], 0.004, 3); g.mat(MAT.METAL, color).box(-0.012, -0.12, 0.006, 0.04, 0.065, 0.006, { rz: 0.15 }).box(0.014, -0.125, 0.014, 0.04, 0.065, 0.006, { rz: -0.2 }); }
/** Small extractor fan under a wire guard, blowing along +Y: the still part, then the blades. */
export function vent(g: Geo, r: number, color: number): void { g.mat(MAT.PAINT, color).cyl(0, 0.03, 0, r + 0.03, r + 0.02, 0.06, 'y', 10); g.mat(MAT.FLAT, C.black).cyl(0, 0.062, 0, r, r, 0.004, 'y', 10); g.mat(MAT.METAL, C.worn); for (const a of [0, 1.047, 2.094]) { const x = Math.cos(a) * (r + 0.012), z = Math.sin(a) * (r + 0.012); rod(g, [-x, 0.104, -z], [x, 0.104, z], 0.005, 3); rod(g, [x, 0.06, z], [x, 0.106, z], 0.006, 3); rod(g, [-x, 0.06, -z], [-x, 0.106, -z], 0.006, 3); } }
export const blades = (r: number): Draw => g => { fan(g, r * 0.94, 5, 0x5b5a50); };
/** Strip of metal polished by boots, lying on +Y, along X. */
export const scuff = (g: Geo, w: number, d = 0.03) => { g.mat(MAT.METAL, WORN).box(0, 0.003, 0, w, 0.006, d); for (const x of [-0.36, 0.21]) g.box(x * w, 0.003, -d * 0.7, w * 0.16, 0.006, d); };
/** Hexagon drain plug with its washer, facing +Z. */
export const plug = (g: Geo, r = 0.035) => { g.mat(MAT.METAL, C.worn).cyl(0, 0, 0.006, r * 1.35, r * 1.35, 0.012, 'z', 8); g.mat(MAT.METAL, C.steel).cyl(0, 0, 0.022, r, r, 0.022, 'z', 6); };
/** Cable following points, held by clips. */
export function run(g: Geo, pts: V[], r = 0.011, color: number = C.rubber, clip = true): void { line(g.mat(MAT.RUBBER, color), pts, r, 3); if (clip) { g.mat(MAT.METAL, C.steel); for (let i = 1; i < pts.length - 1; i++) g.box(...pts[i], r * 4, r * 2.6, r * 2.6); } }
/** Loops of rope, strap or wire lying on +Y. */
export function coil(g: Geo, r: number, color: number, t = 0.014, turns = 2, mat: number = MAT.FABRIC): void { g.mat(mat, color); for (let k = 0; k < turns; k++) { const q: V[] = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI * 2 + k; q.push([Math.cos(a) * (r - k * t * 2.2), t * (1 + k * 0.9), Math.sin(a) * (r - k * t * 2.2) * 0.9]); } line(g, q, t, 4); } }
/** Cloth in cross bands hanging from the origin, seen from both sides. */
export function bands(g: Geo, w: number, h: number, cols: number[], n: number): void { for (let i = 0; i < n; i++) { const a = -h * i / n, b = -h * (i + 1) / n; g.mat(MAT.FABRIC, cols[i % cols.length]).quad([-w / 2, b, 0], [w / 2, b, 0], [w / 2, a, 0], [-w / 2, a, 0]).quad([w / 2, b, -0.004], [-w / 2, b, -0.004], [-w / 2, a, -0.004], [w / 2, a, -0.004]); } }
/** Little stabilised camera ball on a stub, looking along +Z. */
export function eye(g: Geo, color = 0x5a5a45, s = 1): void { g.push(0, 0, 0, 0, 0, 0, s); g.mat(MAT.METAL, C.dark).cyl(0, 0.025, 0, 0.05, 0.045, 0.05, 'y', 8); g.mat(MAT.PAINT, color).box(0, 0.11, 0, 0.13, 0.12, 0.13, { bevel: 0.025 }); g.push(0, 0.115, 0.055); lens(g, 0.032); g.pop(); g.mat(MAT.PAINT, color).box(0, 0.178, 0.045, 0.13, 0.012, 0.1).pop(); }
/** Lifting ring on a welded pad, on +Y. */
export const eyelet = (g: Geo, color: number = C.steel) => { g.mat(MAT.PAINT, 0x67664b).box(0, 0.006, 0, 0.1, 0.012, 0.08); g.push(0, 0.006, 0); ring(g, 0.036, color); g.pop(); };
/** Rubber flap hanging from the origin with its clamp bar. */
const mudflap = (g: Geo, w: number, h: number) => { g.mat(MAT.RUBBER, C.rubber).box(0, -h / 2, 0, w, h, 0.014); g.mat(MAT.METAL, C.steel).box(0, -0.012, 0.004, w, 0.025, 0.024); };
/** Lamp in a little hood, facing +Z, unlit body. */
export const lampBox = (g: Geo) => { g.mat(MAT.FLAT, C.dark).box(0, 0, 0.015, 0.1, 0.075, 0.03).box(0, 0.042, 0.025, 0.1, 0.01, 0.05); };

// ---------- short forms for the lists ----------
export const D = (n: string, on: string, put: (k: Rig) => void): Detail => ({ n, on, put });
/** A lamp facing outwards on an upright face, with its box. */
export const signal = (n: string, on: string, face: Face, u: number, y: number, color: number, o: MoveOpt): Detail => D(n, on, k => { wall(k, face, u, y, 0, lampBox); const q = spot(k, face, u, y, 0.036); k.move('blink', q.p, { amp: 0.35, speed: 0.45, ...o }, g => { g.push(...q.p, q.rx, q.ry); g.push(0, 0, 0, Math.PI / 2); lamp(g, color, 0.012); g.pop().pop(); }); });
/** A small fan on the roof or deck. */
const blower = (n: string, on: string, x: number, z: number, r: number, color: number, speed: number): Detail => D(n, on, k => { deck(k, x, z, 0, g => vent(g, r, color)); perch(k, 'spin', x, z, 0.082, { speed }, blades(r)); });
const whip = (n: string, on: string, x: number, z: number, h: number, amp: number, phase: number): Detail => D(n, on, k => { perch(k, 'whip', x, z, 0, { amp, phase }, g => aerial(g, h, 0.009)); });
export const both = (fn: (s: 1 | -1, face: Face) => void) => { fn(1, 'L'); fn(-1, 'R'); };

// ---------------------------------------------------------------------------------------- the farm ute
const ute: Detail[] = [
  D('swag on the roof', 'hull', k => deck(k, -0.02, -0.43, 0.03, g => roll(g, 0.92, 0.075, 0x74694c))),
  whip('UHF aerial', 'hull', -0.7, -0.955, 0.95, 1.6, 0.3),
  D('footy scarf', 'hull', k => { hang(k, 'cloth', 'L', -2.38, 1.27, 0.045, { amp: 0.05, speed: 1.1 }, g => bands(g, 0.12, 0.44, [0x6b3238, 0xa8987a, 0x3c4557], 9)); wall(k, 'L', -2.38, 1.27, 0.03, g => { g.mat(MAT.FABRIC, 0x6b3238).box(0, 0.012, 0, 0.13, 0.06, 0.07, { bevel: 0.015 }); }); }),
  D('canvas water bag', 'hull', k => hang(k, 'swing', 'R', -2.3, 1.24, 0.045, { amp: 0.3, phase: 0.4 }, g => { line(g.mat(MAT.FABRIC, C.rope), [[-0.08, -0.07, 0], [0, 0, 0], [0.08, -0.07, 0]], 0.007, 3); g.mat(MAT.FABRIC, 0x8d8260).box(0, -0.17, 0, 0.19, 0.2, 0.06, { bevel: 0.022 }); g.mat(MAT.FLAT, C.wood).box(0, -0.07, 0, 0.19, 0.02, 0.025); g.mat(MAT.METAL, C.steel).cyl(0.07, -0.05, 0, 0.014, 0.014, 0.03, 'y', 5); })),
  D('mug on the headboard', 'hull', k => hang(k, 'swing', 'B', 0.5, 1.21, 0.055, { amp: 0.45, speed: 1.3 }, g => { g.mat(MAT.METAL, C.steel).box(0, 0.004, -0.028, 0.012, 0.012, 0.06); mug(g); })),
  D('front mud flaps', 'hull', k => { for (const s of [1, -1]) { const p: V = [0.79 * s, 0.53, 1.07]; k.move('swing', p, { axis: 'x', amp: 0.22, phase: s * 0.2 }, g => { g.push(...p); mudflap(g, 0.23, 0.25); g.pop(); }); } }),
  D('loose exhaust tip', 'hull', k => { const p: V = [-0.62, 0.5, -2.68]; k.move('shiver', p, { amp: 0.005 }, g => { g.mat(MAT.METAL, C.rust).cyl(...p, 0.047, 0.047, 0.13, 'z', 7, false); g.mat(MAT.METAL, C.steel).cyl(p[0], p[1], p[2] + 0.05, 0.053, 0.053, 0.02, 'z', 7, false); g.mat(MAT.FLAT, C.black).cyl(p[0], p[1], p[2] - 0.04, 0.038, 0.038, 0.004, 'z', 7); }); }),
  D('swag strap tail', 'hull', k => { const p: V = [0.3, k.top(0.3, -0.52) + 0.06, -0.515]; k.move('cloth', p, { amp: 0.05, speed: 1.4, phase: 0.6 }, g => { g.push(...p, 0.5, Math.PI); bands(g, 0.03, 0.12, [STRAP], 4); g.pop(); }); }),
  D('charcoal tally on the door', 'hull', k => wall(k, 'L', -0.24, 0.86, 0.006, g => tally(g, 8, 0x4a4943))),
  D('stencilled call sign', 'hull', k => wall(k, 'R', -0.36, 0.88, 0.006, g => text(g, '32B', 0.13, 0x35362f))),
  D('tape on the dead headlamp', 'hull', k => { for (const a of [0.62, -0.5]) wall(k, 'F', -0.65, 0.89, a > 0 ? 0.008 : 0.011, g => patch(g, 0.29, 0.032, 0x97917d), a); }),
  D('riveted guard patch', 'hull', k => { wall(k, 'R', 2.06, 0.97, 0, g => { mend(g, 0.22, 0.13, 0x8f8d83, MAT.METAL, 0.008); }); }),
  D('shovel on the tub', 'hull', k => wall(k, 'R', -1.86, 1.075, 0.03, g => { flat(g, shovel, 0.9); straps(g, [-0.26, 0.16], 0.075, 0.05); })),
  D('high-lift jack', 'hull', k => wall(k, 'L', -1.6, 1.085, 0.035, g => { g.mat(MAT.METAL, C.steel).box(0, 0, 0, 1.0, 0.035, 0.02); g.mat(MAT.METAL, 0x6d2f26).box(-0.3, 0, 0.012, 0.13, 0.085, 0.05).box(0.47, 0, 0.005, 0.03, 0.09, 0.04); rod(g.mat(MAT.METAL, C.worn), [-0.24, 0.028, 0.02], [0.34, 0.028, 0.02], 0.011, 4); straps(g, [0.12, -0.42], 0.08, 0.045); })),
  D('fuel filler and tether', 'hull', k => wall(k, 'R', -1.02, 0.8, 0, g => { g.mat(MAT.FLAT, INK).cyl(0, 0, 0.004, 0.066, 0.066, 0.008, 'z', 10); g.mat(MAT.METAL, 0x75736a).cyl(0, 0, 0.018, 0.047, 0.042, 0.03, 'z', 8); sag(g, [0.03, -0.03, 0.02], [0.085, 0.035, 0.008], 0.03, 0.004, 4, MAT.METAL, C.steel); })),
  D('rope hooks', 'hull', k => both((_s, f) => { for (const z of [-1.15, -1.75, -2.5]) wall(k, f, z, 1.22, 0, g => { line(g.mat(MAT.METAL, C.steel), [[-0.025, 0.02, 0.004], [-0.025, -0.02, 0.018], [0.025, -0.02, 0.018], [0.025, 0.02, 0.004]], 0.006, 3); }); })),
  D('rope on the sandbags', 'hull', k => deck(k, 0.54, -1.88, 0.3, g => coil(g, 0.11, C.rope, 0.011, 2))),
  D('taped aerial lead', 'hull', k => { const q: V[] = [[0.8, 0, 1.08], [0.83, 0, 1.0], [0.845, 0, 0.93]]; run(k.g, q.map(p => [p[0], k.top(p[0], p[2]) + 0.012, p[2]] as V), 0.007); }),
  D('bonnet clips', 'hull', k => { for (const x of [-0.55, 0.55]) deck(k, x, 2.22, 0, g => { g.mat(MAT.RUBBER, C.rubber).box(0, 0.012, 0, 0.04, 0.024, 0.13); g.mat(MAT.METAL, C.steel).box(0, 0.028, 0.035, 0.055, 0.012, 0.03); }); }),
  D('range card behind the shield', 'turret', k => wall(k, 'B', 0.33, 1.52, 0.008, g => notice(g, 0.14, 0.18, 0x6b6a58))),
  D('rag on the gun post', 'turret', k => { const p: V = [0.062, 0.84, 0.02]; k.g.mat(MAT.FABRIC, 0x77705c).cyl(0, 0.84, 0, 0.063, 0.063, 0.045, 'y', 8, false); k.move('cloth', p, { amp: 0.05, speed: 0.9, phase: 0.2 }, g => { g.push(...p, 0, 1.3); bands(g, 0.09, 0.2, [0x77705c], 4); g.pop(); }); }),
];

// ---------------------------------------------------------------------------------------- Boxer
const boxer: Detail[] = [
  whip('radio whip on the bustle', 'turret', 0.68, -1.38, 1.35, 1.2, 0.1),
  D('air marker panel', 'turret', k => { const p: V = [-0.21, 0.6, -2.025]; k.move('cloth', p, { amp: 0.045, speed: 0.9 }, g => { g.push(...p, 0, Math.PI); bands(g, 0.34, 0.3, [0x7a5230], 5); g.pop(); }); }),
  D('mug on the basket', 'turret', k => { const p: V = [0.3, 0.6, -2.03]; k.move('swing', p, { axis: 'z', amp: 0.5, speed: 1.2 }, g => { g.push(...p); mug(g, 0x5d6b52); g.pop(); }); }),
  D('laser warning head', 'turret', k => { perch(k, 'scan', -0.24, -1.28, 0, { amp: 0.9, speed: 0.3 }, g => eye(g, 0x66654a, 0.9)); }),
  blower('crew compartment fan', 'hull', 1.08, -2.42, 0.1, 0x6b6a4c, 11),
  signal('ramp warning lamp', 'hull', 'B', -0.6, 1.88, AMBER, { speed: 0.4 }),
  D('safety chain on the tow eye', 'hull', k => { for (const x of [0.5, -0.5]) hang(k, 'swing', 'B', x, 0.965, 0.01, { amp: 0.35, phase: x }, g => chain(g, 0.3)); }),
  D('swag on the bustle', 'turret', k => deck(k, -0.42, -1.76, 0.02, g => roll(g, 0.76, 0.08, 0x726a4a), -0.01)),
  D('turret call sign', 'turret', k => wall(k, 'R', -0.72, 0.58, 0.006, g => text(g, 'C2', 0.2, FADED))),
  D('chalk tally', 'turret', k => wall(k, 'R', -1.4, 0.5, 0.006, g => { g.push(-0.12, -0.05, 0); tally(g, 9, CHALK); g.pop(); })),
  D('shovel on the flank', 'hull', k => wall(k, 'L', -1.5, 1.745, 0.03, g => { flat(g, shovel, 0.85); straps(g, [-0.24, 0.16], 0.07, 0.05); })),
  D('axe on the flank', 'hull', k => wall(k, 'R', -1.2, 1.75, 0.03, g => { flat(g, axe, 0.95); straps(g, [-0.24, 0.12], 0.06, 0.05); })),
  D('crowbar on the flank', 'hull', k => wall(k, 'R', -2.35, 1.745, 0.025, g => { flat(g, crowbar, 0.72); straps(g, [-0.24, 0.24], 0.05, 0.04); })),
  D('replacement skirt panel', 'hull', k => { wall(k, 'L', 1.72, 1.535, 0, g => mend(g, 0.6, 0.18, 0x8d8662)); wall(k, 'R', -0.9, 1.535, 0, g => mend(g, 0.52, 0.18, PRIMER, MAT.FLAT)); }),
  D('fire extinguisher', 'hull', k => wall(k, 'R', -3.5, 1.16, 0.062, g => { extinguisher(g, 0x74281f); g.mat(MAT.METAL, C.steel).box(0, 0.2, -0.05, 0.09, 0.26, 0.02); })),
  D('driver scope hoods', 'hull', k => { for (const a of [-0.65, 0, 0.65]) { k.g.push(-0.62 + Math.sin(a) * 0.45, 2.36 + 0.222, 1.5 + Math.cos(a) * 0.45, 0, a); k.g.mat(MAT.PAINT, 0x5f5e44).box(0, 0, 0.045, 0.27, 0.014, 0.16, { rx: 0.08 }); k.g.pop(); } }),
  D('recovery strap on the glacis', 'hull', k => deck(k, 0.02, 2.62, 0.4, g => { coil(g, 0.17, 0x7e7447, 0.018, 2); g.mat(MAT.FABRIC, STRAP).box(0, 0.032, 0.15, 0.05, 0.075, 0.06).box(0, 0.032, -0.15, 0.05, 0.075, 0.06); })),
  D('turret lifting rings', 'turret', k => { for (const [x, z] of [[0.7, -1.02], [-0.72, -1.3], [0.7, 0.3], [-0.2, 0.05]] as const) deck(k, x, z, 0.4, g => eyelet(g)); }),
  D('cheek welds', 'turret', k => both((s, f) => { const q: V[] = [0.14, 0.24, 0.33].map(y => { const p = spot(k, f, 0.62, y, 0.004).p; return p; }); weld(k.g, q, 0x8a8666); void s; })),
  D('sight cable', 'turret', k => { const q: V[] = [[0.06, 0, -1.12], [-0.02, 0, -0.95], [-0.02, 0, -0.5], [-0.05, 0, -0.18], [-0.27, 0, -0.02]]; run(k.g, q.map(p => [p[0], k.top(p[0], p[2]) + 0.014, p[2]] as V), 0.011); }),
  D('worn step treads', 'hull', k => { both(s => { k.g.push(s * 1.38, 0.856, 0.25, 0, Math.PI / 2); scuff(k.g, 0.28, 0.05); k.g.pop(); }); deck(k, -0.62, 3.62, 0, g => scuff(g, 0.42, 0.03)); }),
  D('exhaust warning stencil', 'hull', k => wall(k, 'L', 0.86, 1.98, 0.006, g => notice(g, 0.13, 0.12, 0x7a3a2c))),
  D('rear grab handles', 'hull', k => { for (const x of [-0.79, 0.79]) wall(k, 'B', x, 2.12, 0, g => handle(g, [0, -0.13, 0], [0, 0.13, 0], [0, 0, 0.05], 0.011)); }),
  D('hull drain plugs', 'hull', k => both((_s, f) => { for (const z of [-3.3, 0.02]) wall(k, f, z, z < -1 ? 1.04 : 1.2, 0, g => plug(g, 0.028)); })),
];

// ---------------------------------------------------------------------------------------- Abrams
const abrams: Detail[] = [
  whip('spare radio whip', 'turret', 0.6, -2.6, 1.5, 1.1, 0.7),
  D('air marker panel', 'turret', k => { const p: V = [0.3, 0.69, -3.305]; k.move('cloth', p, { amp: 0.045, speed: 0.85 }, g => { g.push(...p, 0, Math.PI); bands(g, 0.3, 0.38, [0x80532e], 6); g.pop(); }); }),
  D('mug on the bustle rack', 'turret', k => { const p: V = [-1.45, 0.69, -3.0]; k.move('swing', p, { axis: 'x', amp: 0.45, speed: 1.25 }, g => { g.push(...p, 0, -Math.PI / 2); mug(g); g.pop(); }); }),
  D('tags on the loader rail', 'turret', k => { const p: V = [1.45, 0.69, -2.95]; k.move('swing', p, { axis: 'x', amp: 0.6, speed: 1.5, phase: 0.3 }, g => { g.push(...p, 0, Math.PI / 2); tags(g); g.pop(); }); }),
  D('roof camera ball', 'turret', k => { perch(k, 'scan', 0.08, -0.72, 0, { amp: 1.1, speed: 0.27, phase: 0.4 }, g => eye(g, 0x69684a)); }),
  D('auxiliary power fan', 'hull', k => { perch(k, 'spin', 1.42, -3.3, 0.022, { speed: 13 }, blades(0.15)); k.g.mat(MAT.METAL, C.worn); const y = k.top(1.42, -3.3) + 0.046; for (const z of [-3.44, -3.35, -3.25, -3.16]) rod(k.g, [1.25, y, z], [1.59, y, z], 0.006, 3); }),
  D('shackles on the nose', 'hull', k => { for (const x of [0.78, -0.78]) { const p: V = [x, 0.86, 4.025]; k.move('swing', p, { axis: 'z', amp: 0.4, phase: x }, g => { g.push(...p); shackle(g, 1.05, 0x55534a); g.pop(); }); } }),
  signal('crew phone lamp', 'hull', 'B', -1.5, 1.22, GREEN, { amp: 0.5, speed: 0.35 }),
  D('hat on the bustle rack', 'turret', k => deck(k, 0.98, -3.0, 0.5, g => hat(g))),
  D('spare track shoes', 'hull', k => { for (let i = 0; i < 3; i++) deck(k, -0.36 + i * 0.36, 3.42, 0, g => { g.mat(MAT.METAL, 0x635a4b).box(0, 0.04, 0, 0.33, 0.08, 0.19, { bevel: 0.015 }); g.mat(MAT.RUBBER, 0x35322c).box(-0.08, 0.09, 0, 0.12, 0.024, 0.13).box(0.08, 0.09, 0, 0.12, 0.024, 0.13); }); deck(k, 0, 3.42, 0, g => { g.mat(MAT.METAL, C.steel).box(0, 0.108, 0, 1.12, 0.014, 0.035); for (const x of [-0.55, 0.55]) g.box(x, 0.054, 0, 0.02, 0.108, 0.035); }); }),
  D('shovel on the back deck', 'hull', k => deck(k, -1.5, -3.18, 0, g => { g.push(0, 0.03, 0); shovel(g); g.pop(); g.mat(MAT.FABRIC, STRAP).box(0, 0.025, -0.2, 0.09, 0.05, 0.035).box(0, 0.025, 0.16, 0.09, 0.05, 0.035); })),
  D('crowbar on the back deck', 'hull', k => deck(k, -1.36, -3.1, 0, g => { g.push(0, 0.025, 0); crowbar(g); g.pop(); })),
  D('driver scope hoods', 'hull', k => { const s = Math.atan2(0.3, 2.15); k.g.push(0, 1.5, 1.75, s); for (const [x, ry] of [[-0.27, -0.45], [0, 0], [0.27, 0.45]]) { k.g.push(x, 0.143, 1.0 - Math.abs(x) * 0.3, 0, ry); k.g.mat(MAT.PAINT, 0x5c5a42).box(0, 0, 0.045, 0.23, 0.014, 0.15, { rx: 0.1 }); k.g.pop(); } k.g.pop(); }),
  D('bolted cheek patch', 'turret', k => { wall(k, 'L', 1.22, 0.36, 0, g => { mend(g, 0.38, 0.24, 0x7f7a59); }); }),
  D('chalk tally on the cheek', 'turret', k => wall(k, 'R', 1.2, 0.36, 0.007, g => { g.push(-0.2, -0.05, 0, 0, 0, 0, 1.15); tally(g, 13, CHALK); g.pop(); })),
  D('identification panel', 'turret', k => { for (const x of [-0.6, 0.6]) wall(k, 'F', x * 1.35, 0.4, 0, g => { g.mat(MAT.PAINT, 0x5c5a42).box(0, 0, 0.012, 0.2, 0.2, 0.024); g.mat(MAT.FLAT, 0x4c4b3b); for (let i = 0; i < 3; i++) g.box(0, -0.06 + i * 0.06, 0.028, 0.18, 0.03, 0.012, { rx: 0.4 }); }); }),
  D('sight cable', 'turret', k => { const q: V[] = [[0.93, 0, -0.06], [1.02, 0, -0.3], [1.02, 0, -0.8], [0.84, 0, -1.0], [0.55, 0, -1.12]]; run(k.g, q.map(p => [p[0], k.top(p[0], p[2]) + 0.013, p[2]] as V), 0.012); }),
  D('tie-down rings on the roof', 'turret', k => { for (const [x, z] of [[1.3, -1.2], [-1.3, -1.2], [1.3, -2.05], [-1.3, -2.05]] as const) deck(k, x, z, 0.5, g => eyelet(g)); }),
  D('blow-off panel stencils', 'turret', k => { for (const x of [-0.86, 0.86]) deck(k, x, -2.3, 0, g => { g.push(0, 0.006, 0, -Math.PI / 2, Math.PI); notice(g, 0.24, 0.11, 0x7a3a2c); g.pop(); }); }),
  D('fuel cap tethers', 'hull', k => both(s => { const y = k.top(1.3 * s, 2.5) + 0.012; k.g.mat(MAT.METAL, C.steel).box(1.3 * s, y, 2.5, 0.13, 0.024, 0.03); sag(k.g, [1.3 * s, y, 2.5], [1.08 * s, k.top(1.08 * s, 2.42) + 0.012, 2.42], -0.012, 0.007, 4, MAT.METAL, C.steel); })),
  D('worn fender edges', 'hull', k => { both(s => deck(k, 1.4 * s, 3.68, 0, g => scuff(g, 0.4, 0.035))); deck(k, -1.6, -3.6, Math.PI / 2, g => scuff(g, 0.42, 0.03)); }),
  D('jack block', 'hull', k => deck(k, -1.42, 2.95, 0.02, g => { g.mat(MAT.FLAT, 0x6f5638).box(0, 0.05, 0, 0.32, 0.1, 0.2); g.mat(MAT.FABRIC, STRAP).box(-0.08, 0.052, 0, 0.035, 0.108, 0.21).box(0.08, 0.052, 0, 0.035, 0.108, 0.21); })),
  D('rear stencil', 'hull', k => wall(k, 'B', 1.02, 1.5, 0.006, g => { text(g, '21A', 0.075, FADED); })),
];

// ---------------------------------------------------------------------------------------- Hawkei NASAMS
const nasams: Detail[] = [
  D('width marker whip', 'hull', k => { perch(k, 'whip', -1.03, 2.34, 0, { amp: 1.7, phase: 0.2 }, g => { aerial(g, 0.95, 0.008); g.mat(MAT.FLAT, FADED).box(0, 0.93, 0, 0.022, 0.05, 0.022); }); }),
  D('wind gauge', 'hull', k => { const x = 0.68, z = -0.86, y = k.top(x, z); rod(k.g.mat(MAT.METAL, C.steel), [x, y, z], [x, y + 0.24, z], 0.011, 5); k.g.box(x, y + 0.01, z, 0.08, 0.02, 0.08); const p: V = [x, y + 0.25, z]; k.move('spin', p, { speed: 2.6 }, g => { g.push(...p); g.mat(MAT.METAL, C.dark).cyl(0, 0, 0, 0.014, 0.014, 0.03, 'y', 5); for (let i = 0; i < 3; i++) { g.push(0, 0, 0, 0, i * 2.094); rod(g.mat(MAT.METAL, C.steel), [0, 0, 0], [0, 0, 0.075], 0.004, 3); g.mat(MAT.FLAT, C.dark).cyl(0.012, 0, 0.085, 0.022, 0.008, 0.026, 'x', 6); g.pop(); } g.pop(); }); }),
  D('identification sensor', 'hull', k => { perch(k, 'scan', -0.66, -0.82, 0, { amp: 1.0, speed: 0.3, phase: 0.5 }, g => eye(g, 0x68674a, 0.95)); }),
  D('safety pin streamers', 'turret', k => both((s, f) => { for (const z of [-0.08, 0.05]) hang(k, 'cloth', f, z, 0.62, 0.012, { amp: 0.07, speed: 1.2, phase: s * 0.3 + z * 4 }, g => bands(g, 0.032, 0.2, [0x74352e], 5)); wall(k, f, 0, 0.63, 0, g => { g.mat(MAT.METAL, C.steel).box(0, 0, 0.008, 0.2, 0.02, 0.016); }); })),
  signal('launcher ready lamp', 'turret', 'L', 0.0, 0.33, GREEN, { amp: 0.5, speed: 0.4 }),
  signal('launcher fault lamp', 'turret', 'R', 0.0, 0.33, AMBER, { amp: 0.2, speed: 0.3, phase: 0.5 }),
  D('power unit on the tray', 'hull', k => { const y = k.top(0.05, -1.26); k.g.push(0.05, y, -1.26); k.g.mat(MAT.PAINT, 0x68674b).box(0, 0.1, 0, 0.56, 0.2, 0.2, { bevel: 0.015 }); k.g.mat(MAT.METAL, C.steel).box(0.22, 0.12, -0.105, 0.06, 0.08, 0.02).box(0.12, 0.12, -0.105, 0.06, 0.08, 0.02); k.g.push(-0.14, 0.2, 0); vent(k.g, 0.07, 0x5e5d44); k.g.pop().pop(); const p: V = [-0.09, y + 0.282, -1.26]; k.move('spin', p, { speed: 14 }, g => { g.push(...p); blades(0.07)(g); g.pop(); }); }),
  D('shackles on the bumper', 'hull', k => { for (const x of [0.36, -0.36]) { const p: V = [x, 0.67, 2.965]; k.move('swing', p, { axis: 'z', amp: 0.4, phase: x }, g => { g.push(...p); shackle(g, 0.85, 0x58564c); g.pop(); }); } }),
  D('launcher data cable', 'hull', k => { const a = spot(k, 'B', 0.46, 1.95, 0.015).p, b = spot(k, 'B', 0.47, 1.5, 0.02).p, y = k.top(0.46, -1.22) + 0.02; run(k.g, [a, b, [0.46, y, -1.17], [0.42, y, -1.34], [0.34, k.top(0.34, -1.55) + 0.02, -1.55]], 0.016); }),
  D('cable gland plate', 'hull', k => wall(k, 'B', 0.5, 1.98, 0, g => { g.mat(MAT.PAINT, 0x5d5c42).box(0, 0, 0.012, 0.2, 0.12, 0.024); g.mat(MAT.METAL, C.steel); for (const x of [-0.05, 0.04]) g.cyl(x, 0, 0.03, 0.025, 0.025, 0.025, 'z', 6); })),
  D('fire extinguisher', 'hull', k => { const y = k.top(-0.66, -1.22); k.g.push(-0.62, y, -1.2, 0, Math.PI); extinguisher(k.g, 0x74281f); k.g.pop(); }),
  D('earthing spike and lead', 'hull', k => { deck(k, -0.93, -2.42, 0, g => { rod(g.mat(MAT.METAL, 0x86673a), [0.13, 0.02, -0.2], [0.13, 0.02, 0.2], 0.012, 5); g.push(-0.03, 0, 0); coil(g, 0.1, 0x4c5a3a, 0.011, 2, MAT.RUBBER); g.pop(); }); }),
  D('wheel chocks', 'hull', k => { for (const z of [-2.52, -2.32]) deck(k, 0.98, z, 0, g => { g.mat(MAT.FLAT, 0x75632f).profile([[-0.08, 0], [0.08, 0], [0.03, 0.1], [-0.03, 0.1]], 0, 0.16); }); deck(k, 0.98, -2.42, Math.PI / 2, g => { g.mat(MAT.FABRIC, STRAP).box(0, 0.105, 0, 0.36, 0.008, 0.03); }); }),
  D('north mark on the tray', 'hull', k => { const y = k.top(0, -2.63) + 0.005; k.g.push(0, y, -2.63, -Math.PI / 2, Math.PI); k.g.mat(MAT.FLAT, FADED).tri([-0.05, -0.05, 0], [0.05, -0.05, 0], [0, 0.06, 0]); for (let i = -4; i <= 4; i++) if (i) k.g.quad([i * 0.1 - 0.006, -0.04, 0], [i * 0.1 + 0.006, -0.04, 0], [i * 0.1 + 0.006, i % 2 ? 0 : 0.03, 0], [i * 0.1 - 0.006, i % 2 ? 0 : 0.03, 0]); k.g.pop(); }),
  D('replacement door skin', 'hull', k => wall(k, 'R', -0.52, 1.0, 0, g => mend(g, 0.62, 0.2, 0x827c5c))),
  D('door stencil', 'hull', k => wall(k, 'L', 0.4, 1.0, 0.006, g => notice(g, 0.2, 0.12))),
  D('tyre pressure marks', 'hull', k => both((_s, f) => { for (const z of [1.9, -1.72]) wall(k, f, z, 1.17, 0.006, g => text(g, '45', 0.055, FADED)); })),
  D('crowbar on the sill', 'hull', k => wall(k, 'L', -0.2, 0.83, 0.03, g => { flat(g, crowbar, 0.62); straps(g, [-0.2, 0.2], 0.05, 0.045); })),
  D('worn side steps', 'hull', k => both(s => { for (const z of [0.42, -0.42]) { k.g.push(s * 1.1, 0.524, z, 0, Math.PI / 2); scuff(k.g, 0.34, 0.05); k.g.pop(); } })),
  D('roof tie-down rings', 'hull', k => { for (const [x, z] of [[0.72, 0.18], [-0.72, -0.3], [0.1, -0.95]] as const) deck(k, x, z, 0.6, g => eyelet(g)); }),
  D('net bag behind the cab', 'hull', k => { const y = k.top(-0.4, -1.22); k.g.push(-0.36, y, -1.23); k.g.mat(MAT.FABRIC, 0x5c5a3c).box(0, 0.11, 0, 0.3, 0.22, 0.19, { bevel: 0.05 }); k.g.mat(MAT.FABRIC, STRAP).box(0, 0.115, 0, 0.03, 0.225, 0.195); k.g.pop(); }),
  D('chalk tally on the tail', 'hull', k => wall(k, 'B', -0.42, 1.0, 0.006, g => { g.push(-0.08, -0.05, 0); tally(g, 6, CHALK); g.pop(); })),
];

// ---------------------------------------------------------------------------------------- drone swarm truck
const swarm: Detail[] = [
  whip('second cab aerial', 'hull', -0.95, 1.94, 1.25, 1.3, 0.6),
  D('exhaust rain flap', 'hull', k => { const p: V = [-1.02, 3.108, 1.4]; k.move('puff', p, { amp: 0.75 }, g => { g.mat(MAT.METAL, 0x5a4c3c).cyl(-1.02, 3.11, 1.48, 0.088, 0.088, 0.01, 'y', 9); g.box(-1.02, 3.112, 1.4, 0.06, 0.022, 0.03); }); }),
  D('container extractor fan', 'hull', k => { wall(k, 'L', -4.25, 1.82, 0, g => { g.push(0, 0, 0, Math.PI / 2); vent(g, 0.15, 0x5c5b4a); g.pop(); }); const q = spot(k, 'L', -4.25, 1.82, 0.082); k.move('spin', q.p, { axis: 'x', speed: 10 }, g => { g.push(...q.p, q.rx, q.ry).push(0, 0, 0, Math.PI / 2); blades(0.15)(g); g.pop().pop(); }); }),
  D('faded safety vest', 'hull', k => { hang(k, 'cloth', 'L', -3.35, 1.97, 0.03, { amp: 0.04, speed: 0.8 }, g => { bands(g, 0.3, 0.4, [0x74703a, 0x74703a, 0x85857a, 0x74703a, 0x74703a, 0x85857a, 0x74703a], 7); }); wall(k, 'L', -3.35, 1.97, 0, g => { g.mat(MAT.METAL, C.steel).box(0, 0.005, 0.02, 0.025, 0.025, 0.045); }); }),
  D('twistlock tags', 'hull', k => both((s, f) => { for (const z of [1.2, -4.66]) hang(k, 'swing', f, z, 1.29, 0.02, { amp: 0.5, speed: 1.4, phase: s * z }, g => tags(g, 0x8a7434)); })),
  D('rear safety chains', 'hull', k => { for (const x of [0.4, -0.4]) hang(k, 'swing', 'B', x, 0.98, 0.02, { amp: 0.3, phase: x }, g => chain(g, 0.34)); }),
  signal('launch cell status lamp', 'hull', 'R', 1.24, 1.62, GREEN, { amp: 0.5, speed: 0.5 }),
  D('drone tracking head', 'hull', k => { perch(k, 'scan', 0.12, 4.0, 0, { amp: 1.2, speed: 0.32 }, g => eye(g, 0x5b6047, 1.05)); }),
  D('container number', 'hull', k => both((_s, f) => wall(k, f, -3.9, 3.02, 0.003, g => text(g, '2035 417', 0.095, 0x4a4a42)))),
  D('launch tally', 'hull', k => wall(k, 'L', -2.35, 1.66, 0.03, g => { g.push(-0.45, 0, 0, 0, 0, 0, 1.1); tally(g, 24, CHALK); g.pop(); })),
  D('welded wall patch', 'hull', k => { wall(k, 'R', -3.55, 1.72, 0.045, g => { mend(g, 0.6, 0.34, 0x6d6656, MAT.FLAT, 0.012); weld(g, [[-0.31, -0.18, 0], [0.31, -0.18, 0], [0.31, 0.18, 0], [-0.31, 0.18, 0], [-0.31, -0.18, 0]], 0x55493c); }); }),
  D('tie-down chains', 'hull', k => both((_s, f) => { for (const z of [-0.3, -2.9]) { const a = spot(k, f, z, 1.385, 0.02).p, b = spot(k, f, z + 0.62, 1.385, 0.02).p; sag(k.g, a, b, 0.07, 0.014, 6, MAT.METAL, 0x5a574c); for (const u of [z, z + 0.62]) wall(k, f, u, 1.385, 0, g => { g.mat(MAT.METAL, C.steel).box(0, 0, 0.015, 0.035, 0.05, 0.03); }); wall(k, f, z + 0.31, 1.318, 0.02, g => { g.mat(MAT.METAL, 0x6d2f26).box(0, 0, 0, 0.16, 0.035, 0.03); }); } })),
  D('tarp hooks along the rail', 'hull', k => both((_s, f) => { for (let i = 0; i < 7; i++) wall(k, f, -4.3 + i * 0.85, 1.36, 0, g => { line(g.mat(MAT.METAL, C.steel), [[-0.03, 0.022, 0.003], [-0.03, -0.02, 0.022], [0.03, -0.02, 0.022], [0.03, 0.022, 0.003]], 0.007, 3); }); })),
  D('side reflectors', 'hull', k => both((_s, f) => { for (const z of [-4.35, -2.6, -0.85, 0.85]) wall(k, f, z, 1.44, 0.004, g => patch(g, 0.09, 0.04, 0x8a5a24)); })),
  D('swag on the cab roof', 'hull', k => deck(k, 0.5, 2.06, 0, g => roll(g, 0.84, 0.09, 0x746a4c))),
  D('windscreen sun visor', 'hull', k => wall(k, 'F', 0, 2.86, 0, g => { g.mat(MAT.PAINT, 0x5a5f46).box(0, 0.03, 0.07, 2.1, 0.018, 0.17, { rx: 0.3 }); for (const x of [-0.95, 0, 0.95]) g.box(x, 0.0, 0.04, 0.02, 0.06, 0.12); })),
  D('cab grab handles', 'hull', k => both((_s, f) => { wall(k, f, 4.24, 1.98, 0, g => handle(g, [0, -0.28, 0], [0, 0.28, 0], [0, 0, 0.055], 0.013)); wall(k, f, 1.76, 1.6, 0, g => handle(g, [0, -0.2, 0], [0, 0.2, 0], [0, 0, 0.05], 0.012)); })),
  D('air lines behind the cab', 'hull', k => { [0x6d2f26, 0x35506e, C.rubber].forEach((c, i) => sag(k.g, [0.35 + i * 0.13, 1.95, 1.63], [0.4 + i * 0.13, 1.72, 1.32], 0.14, 0.014, 6, MAT.RUBBER, c)); }),
  D('extinguisher by the leg', 'hull', k => { k.g.push(0.84, 1.33, 1.46); extinguisher(k.g, 0x74281f); k.g.mat(MAT.METAL, C.steel).box(0, 0, 0, 0.16, 0.02, 0.16).pop(); }),
  D('cab door call sign', 'hull', k => both((_s, f) => wall(k, f, 3.62, 1.66, 0.006, g => text(g, 'D4', 0.17, FADED)))),
  D('faded hazard plate', 'hull', k => both((_s, f) => wall(k, f, 0.36, 1.62, 0.05, g => notice(g, 0.24, 0.17)))),
  D('worn cab steps', 'hull', k => both(s => { k.g.push(s * 1.12, 0.829, 2.65, 0, Math.PI / 2); scuff(k.g, 0.36, 0.05); k.g.pop(); })),
  D('field-spliced loom', 'hull', k => { const y = (z: number) => k.side(-1, 1.51, z) - 0.018; run(k.g, [1.18, 0.6, 0, -0.6, -1.2, -1.8].map((z, i) => [Math.min(y(z), -1.24), 1.51 - (i % 2) * 0.015, z] as V), 0.014); k.g.mat(MAT.FLAT, 0x8b8264).box(-1.255, 1.505, -0.3, 0.035, 0.036, 0.1); }),
  D('bent frame gusset', 'hull', k => { for (const s of [1, -1]) { k.g.push(0.515 * s, 0.98, -1.55, 0, (s * Math.PI) / 2); mend(k.g, 0.5, 0.2, 0x5d5a4e, MAT.METAL); k.g.pop(); } }),
];

// ---------------------------------------------------------------------------------------- Hercules
/** A point t of the way along a boom leg, on its top face. */
const boom = (s: number, t: number, up = 0.105): V => [s * (1.42 - 1.22 * t), 2.94 + up, 2.42 - 5.87 * t];
const hercules: Detail[] = [
  whip('recovery net aerial', 'hull', 0.02, -0.66, 1.25, 1.3, 0.2),
  D('tag line on the hook', 'hull', k => { const p: V = [0, 2.1, -3.62]; k.move('swing', p, { axis: 'x', amp: 0.55, speed: 0.7 }, g => { line(g.mat(MAT.FABRIC, C.rope), [p, [0.012, 1.98, -3.61], [-0.008, 1.88, -3.625], [0.006, 1.8, -3.615]], 0.011, 4); g.mat(MAT.FABRIC, C.rope).box(0.006, 1.79, -3.615, 0.035, 0.05, 0.035); }); }),
  D('oily rag on the boom rest', 'hull', k => { wall(k, 'B', -0.42, 2.45, 0, g => { g.mat(MAT.FABRIC, 0x67604e).box(0, 0.01, -0.03, 0.15, 0.06, 0.12, { bevel: 0.02 }); }); hang(k, 'cloth', 'B', -0.42, 2.45, 0.032, { amp: 0.05, speed: 0.9 }, g => bands(g, 0.13, 0.28, [0x67604e], 5)); }),
  D('mug on the boom rest', 'hull', k => hang(k, 'swing', 'B', 0.42, 2.42, 0.03, { amp: 0.45, speed: 1.3 }, g => { g.mat(MAT.METAL, C.steel).box(0, 0.004, -0.015, 0.014, 0.014, 0.035); mug(g, 0x56657a); })),
  D('chains on the stern', 'hull', k => { for (const x of [1.0, -1.0]) hang(k, 'swing', 'B', x, 0.96, 0.03, { amp: 0.3, phase: x }, g => { chain(g, 0.4, 0x55524a); }); }),
  blower('cab ventilator fan', 'hull', 0.32, 0.5, 0.11, 0x5f5e44, 10),
  D('heater pipe flap', 'hull', k => { const x = 1.0, z = -2.62, y = k.top(x, z); k.g.mat(MAT.METAL, 0x4f463c).cyl(x, y + 0.13, z, 0.05, 0.05, 0.26, 'y', 8, false).cyl(x, y + 0.01, z, 0.08, 0.08, 0.02, 'y', 8); const p: V = [x, y + 0.266, z - 0.05]; k.move('puff', p, { amp: 0.8 }, g => { g.mat(MAT.METAL, 0x5d5245).cyl(x, y + 0.268, z, 0.056, 0.056, 0.01, 'y', 8); }); }),
  signal('winch power lamp', 'hull', 'B', 0.52, 2.62, AMBER, { speed: 0.4 }),
  D('hat on the locker', 'hull', k => deck(k, -1.42, -2.12, 0.7, g => hat(g, 0x7f6d4c))),
  D('timber packing', 'hull', k => { deck(k, 0, -3.84, 0, g => { g.mat(MAT.FLAT, 0x6f5638).box(-0.02, 0.05, 0, 1.5, 0.1, 0.15).mat(MAT.FLAT, 0x7d6444).box(0.05, 0.14, 0.01, 1.3, 0.08, 0.13); g.mat(MAT.FABRIC, STRAP).box(-0.45, 0.092, 0, 0.04, 0.19, 0.165).box(0.5, 0.092, 0, 0.04, 0.19, 0.165); }); }),
  D('shovel on the back wall', 'hull', k => wall(k, 'B', 1.09, 2.26, 0.03, g => { g.push(0, 0, 0, 0, 0, Math.PI / 2); flat(g, shovel, 0.72); straps(g, [-0.2, 0.1], 0.07, 0.05); g.pop(); })),
  D('sledgehammer on the back wall', 'hull', k => wall(k, 'B', -1.13, 2.36, 0.04, g => { rod(g.mat(MAT.FLAT, C.wood), [0, -0.3, 0], [0, 0.26, 0], 0.016, 5); g.mat(MAT.METAL, C.steel).box(0, 0.24, 0, 0.17, 0.07, 0.07); g.mat(MAT.FABRIC, STRAP).box(0, -0.12, 0, 0.06, 0.035, 0.05); })),
  D('snatch block', 'hull', k => deck(k, 0.04, -3.2, 0.5, g => { g.mat(MAT.METAL, 0x6b5a2e).cyl(0, 0.04, 0, 0.13, 0.13, 0.07, 'y', 10); g.mat(MAT.METAL, C.steel).cyl(0, 0.045, 0, 0.04, 0.04, 0.1, 'y', 6).box(0, 0.04, 0.17, 0.07, 0.05, 0.12); })),
  D('chalk recovery tally', 'hull', k => wall(k, 'L', 1.12, 1.74, 0.006, g => { g.push(-0.32, 0, 0, 0, 0, 0, 1.15); tally(g, 19, CHALK); g.pop(); })),
  D('blade repair plate', 'hull', k => { wall(k, 'F', 0.18, 0.66, 0, g => { mend(g, 0.46, 0.24, 0x85805f); weld(g, [[-0.24, -0.13, 0], [0.24, -0.13, 0], [0.24, 0.13, 0], [-0.24, 0.13, 0], [-0.24, -0.13, 0]], 0x6b685a); }); }),
  D('worn blade markings', 'hull', k => both(s => { for (let i = 0; i < 3; i++) wall(k, 'F', s * (1.6 - i * 0.13), 1.0, 0.005, g => { g.mat(MAT.FLAT, i % 2 ? 0x4b4a40 : 0x8f7a3e).quad([-0.05, -0.1, 0], [0.05, -0.1, 0], [0.05, 0.1, 0], [-0.05, 0.1, 0]); }); })),
  D('boom hydraulic hoses', 'hull', k => { for (const d of [0, 0.035]) line(k.g.mat(MAT.RUBBER, C.rubber), [0.09, 0.2, 0.32, 0.45, 0.56].map(t => { const p = boom(1, t); return [p[0] - 0.02 + d, p[1] + 0.012, p[2]] as V; }), 0.012, 3); k.g.mat(MAT.METAL, C.steel); for (const t of [0.14, 0.32, 0.5]) { const p = boom(1, t); k.g.box(p[0], p[1] + 0.012, p[2], 0.09, 0.03, 0.03); } }),
  D('load limit stencil', 'hull', k => { const p = boom(-1, 0.62, 0), a = Math.atan2(1.22, 5.87); k.g.push(p[0] - 0.096, p[1], p[2], 0, -Math.PI / 2 - a); text(k.g, '32', 0.1, FADED); k.g.mat(MAT.FLAT, FADED).quad([-0.36, -0.012, 0], [-0.12, -0.012, 0], [-0.12, 0.012, 0], [-0.36, 0.012, 0]); k.g.pop(); }),
  D('fire extinguisher', 'hull', k => { const y = k.top(-1.0, -2.62); k.g.push(-1.02, y, -2.62); extinguisher(k.g, 0x74281f); k.g.pop(); }),
  D('hull drain plugs', 'hull', k => { for (const x of [-0.5, 0.5]) wall(k, 'B', x, 0.62, 0, g => plug(g, 0.035)); }),
  D('roof lifting rings', 'hull', k => { for (const [x, z] of [[0.3, 2.95], [-0.3, 2.95], [1.32, 0.95], [-1.32, 0.95]] as const) deck(k, x, z, 0.4, g => eyelet(g)); }),
  D('worn roof edges', 'hull', k => { deck(k, 0, 3.12, 0, g => scuff(g, 0.7, 0.04)); both(s => deck(k, 1.36 * s, 1.95, Math.PI / 2, g => scuff(g, 0.4, 0.035))); }),
  D('visor stencil', 'hull', k => wall(k, 'F', 0.5, 1.99, 0.006, g => notice(g, 0.22, 0.13, 0x7a3a2c))),
  D('ammunition tins on the roof', 'hull', k => { for (const [z, a] of [[0.08, 1.62], [-0.13, 1.53]] as const) deck(k, 0.6, z, a, g => tin(g, 0x515439)); }),
  D('tool roll on the winch', 'hull', k => { const y = k.top(0, -0.93); k.g.push(0, y, -0.95); roll(k.g, 0.46, 0.05, 0x6a5f42); k.g.pop(); }),
];

// ---------------------------------------------------------------------------------------- Bushmaster
const bushmaster: Detail[] = [
  D('call sign on the roof bin', 'hull', k => deck(k, -0.36, -1.35, 0, g => { g.mat(MAT.FABRIC, STRAP).box(0, 0.004, 0, 0.5, 0.008, 0.04); })),
  D('hat on the air conditioner', 'hull', k => deck(k, -0.36, -1.98, 0.7, g => hat(g))),
  D('spare rope on the roof', 'hull', k => deck(k, 0.44, -3.2, 0.3, g => coil(g, 0.15, 0x7e7447, 0.018, 2))),
  D('swag behind the commander', 'hull', k => deck(k, -0.5, -0.1, 0, g => roll(g, 0.6, 0.08, 0x726a4a), -0.01)),
  D('roof lifting rings', 'hull', k => { for (const [x, z] of [[0.75, 0.9], [-0.75, 0.9], [0.1, -3.2], [-0.4, -3.2]] as const) deck(k, x, z, 0.4, g => eyelet(g)); }),
  D('walkway wear', 'hull', k => { for (const z of [-1.1, -2.1]) deck(k, 0.02, z, 0.1, g => scuff(g, 0.3, 0.03)); }),
  D('chalk tally', 'hull', k => wall(k, 'L', 0.38, 1.72, 0.008, g => { g.push(-0.12, -0.05, 0); tally(g, 7, CHALK); g.pop(); })),
  D('mended belt plate', 'hull', k => { wall(k, 'L', -2.9, 1.68, 0, g => mend(g, 0.42, 0.16, 0x8d8662)); wall(k, 'R', 0.9, 1.68, 0, g => mend(g, 0.36, 0.16, PRIMER, MAT.FLAT)); }),
  D('exhaust warning stencil', 'hull', k => wall(k, 'R', 0.2, 1.95, 0.008, g => notice(g, 0.13, 0.12, 0x7a3a2c))),
  D('locker drain plugs', 'hull', k => both((_s, f) => wall(k, f, -0.5, 1.08, 0, g => plug(g, 0.026)))),
  D('shovel on the flank', 'hull', k => wall(k, 'L', -1.6, 1.47, 0.03, g => { flat(g, shovel, 0.8); straps(g, [-0.24, 0.16], 0.07, 0.05); })),
  D('mug on the weapon station', 'turret', k => hang(k, 'swing', 'L', -0.04, 0.42, 0.02, { axis: 'z', amp: 0.4, speed: 1.1 }, g => mug(g, 0x5d6b52))),
  D('charge count on the bin', 'turret', k => wall(k, 'L', 0.06, 0.4, 0.006, g => { g.push(-0.05, -0.04, 0); tally(g, 4, CHALK); g.pop(); })),
  D('air marker panel', 'turret', k => { const p: V = [0.41, 0.56, -0.29]; k.move('cloth', p, { amp: 0.045, speed: 0.9 }, g => { g.push(...p, 0, Math.PI); bands(g, 0.22, 0.24, [0x7a5230], 4); g.pop(); }); }),
];

export const details: DetailFile = { ute, bushmaster, boxer, abrams, nasams, swarm, hercules };
