// Small things to bolt, strap, hang and paint on vehicles. Each draws around the origin of the current transform or between the points given.
// Keep them small: a detail should reward a close look and vanish into the vehicle from further out.
import { Geo, MAT } from './kit';
type V = [number, number, number];
export const C = { steel: 0x4a4a45, dark: 0x1d1e1c, rust: 0x6b4128, worn: 0x77736a, canvas: 0x7b7355, khaki: 0x6a6648, olive: 0x5b5d43, sand: 0xa89a74, black: 0x141514, wood: 0x7a5a38, rope: 0x9c8d68, red: 0x8c2a20, yellow: 0xc79a2a, white: 0xcfcdc2, blue: 0x35506e, brass: 0x9a7a35, rubber: 0x1b1a19, lens: 0x16323a, violet: 0x6a3fa0 };
/** Straight bar between two points. */
export function rod(g: Geo, a: V, b: V, r: number, seg = 4): Geo { const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); if (l < 1e-6) return g; g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(Math.max(-1, Math.min(1, d[1] / l))), Math.atan2(d[0], d[2])); return g.cyl(0, 0, 0, r, r, l, 'z', seg, false).pop(); }
/** Bar through several points. */
export function line(g: Geo, pts: V[], r: number, seg = 4): Geo { for (let i = 1; i < pts.length; i++) rod(g, pts[i - 1], pts[i], r, seg); return g; }
/** A cable, hose or strap that sags between two points. */
export function sag(g: Geo, a: V, b: V, drop: number, r = 0.012, n = 5, mat: number = MAT.RUBBER, color = C.rubber): Geo { g.mat(mat, color); const p: V[] = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); } return line(g, p, r, 3); }
/** A row of bolt heads standing on +Y. */
export function bolts(g: Geo, a: V, b: V, n: number, r = 0.022, color = C.steel): Geo { g.mat(MAT.METAL, color); for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; g.box(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, r * 2, r, r * 2); } return g; }
/** Raised weld bead. */
export const weld = (g: Geo, pts: V[], color = 0x57564c) => line(g.mat(MAT.PAINT, color), pts, 0.011, 3);
/** 20 litre jerry can, standing. */
export function jerry(g: Geo, color = C.olive, cap = C.steel): Geo { g.mat(MAT.FLAT, color).box(0, 0.22, 0, 0.17, 0.42, 0.34, { bevel: 0.02 }); g.mat(MAT.FLAT, color).box(0, 0.455, -0.03, 0.03, 0.02, 0.16).box(0.045, 0.455, -0.03, 0.02, 0.02, 0.16).box(-0.045, 0.455, -0.03, 0.02, 0.02, 0.16); return g.mat(MAT.METAL, cap).box(0, 0.45, 0.12, 0.06, 0.05, 0.06); }
/** Ammunition tin with its lid and handle. */
export function tin(g: Geo, color = 0x4c5236): Geo { g.mat(MAT.FLAT, color).box(0, 0.09, 0, 0.15, 0.17, 0.28).box(0, 0.185, 0, 0.165, 0.025, 0.295); g.mat(MAT.FLAT, C.yellow).box(0.077, 0.1, 0, 0.004, 0.025, 0.15); return g.mat(MAT.METAL, C.steel).box(0, 0.205, 0, 0.02, 0.015, 0.12); }
/** Rolled swag or tarpaulin, lying along X, with straps. */
export function roll(g: Geo, w = 0.8, r = 0.11, color = C.canvas): Geo { g.mat(MAT.FABRIC, color).cyl(0, r, 0, r, r, w, 'x', 8); g.mat(MAT.FABRIC, 0x3f3a2a); for (const s of [-0.3, 0.3]) g.cyl(s * w, r, 0, r * 1.06, r * 1.06, 0.035, 'x', 8, false); return g; }
/** Soft pack or kitbag sitting on +Y. */
export function pack(g: Geo, color = C.khaki, s = 1): Geo { g.push(0, 0, 0, 0, 0, 0, s); g.mat(MAT.FABRIC, color).box(0, 0.17, 0, 0.36, 0.34, 0.22, { bevel: 0.05 }).box(0, 0.15, 0.13, 0.24, 0.18, 0.07, { bevel: 0.025 }).box(0, 0.35, 0, 0.3, 0.05, 0.18, { bevel: 0.02 }); g.mat(MAT.FABRIC, 0x3f3b2b).box(0.09, 0.2, 0.171, 0.02, 0.26, 0.006).box(-0.09, 0.2, 0.171, 0.02, 0.26, 0.006); return g.pop(); }
/** Shovel along +Z, blade forward. */
export function shovel(g: Geo): Geo { rod(g.mat(MAT.FLAT, C.wood), [0, 0, -0.45], [0, 0, 0.35], 0.018, 5); g.mat(MAT.METAL, C.steel).box(0, 0, 0.5, 0.2, 0.02, 0.28, { bevel: 0.008 }); return g.mat(MAT.FLAT, C.wood).box(0, 0, -0.47, 0.12, 0.025, 0.03); }
/** Axe along +Z. */
export function axe(g: Geo): Geo { rod(g.mat(MAT.FLAT, C.wood), [0, 0, -0.4], [0, 0, 0.4], 0.017, 5); return g.mat(MAT.METAL, C.red).box(0.06, 0, 0.36, 0.16, 0.025, 0.11, { taper: [1, 0.7] }); }
/** Crowbar along +Z. */ export const crowbar = (g: Geo) => line(g.mat(MAT.METAL, C.dark), [[0, 0, -0.6], [0, 0, 0.55], [0, 0.05, 0.62]], 0.014, 4);
/** Fire extinguisher, standing, with its bracket. */
export function extinguisher(g: Geo, color = C.red): Geo { g.mat(MAT.FLAT, color).cyl(0, 0.18, 0, 0.055, 0.055, 0.32, 'y', 8).cyl(0, 0.36, 0, 0.055, 0.025, 0.05, 'y', 8); g.mat(MAT.METAL, C.dark).box(0, 0.41, 0.01, 0.03, 0.05, 0.08).cyl(0, 0.12, 0, 0.06, 0.06, 0.025, 'y', 8, false).cyl(0, 0.26, 0, 0.06, 0.06, 0.025, 'y', 8, false); return g; }
/** Bow shackle hanging from the origin, facing +Z. */
export function shackle(g: Geo, s = 1, color = C.steel): Geo { g.mat(MAT.METAL, color); return line(g, [[-0.05 * s, 0, 0], [-0.065 * s, -0.09 * s, 0.01], [-0.03 * s, -0.15 * s, 0.015], [0.03 * s, -0.15 * s, 0.015], [0.065 * s, -0.09 * s, 0.01], [0.05 * s, 0, 0], [-0.05 * s, 0, 0]], 0.015 * s, 4); }
/** Hanging chain, straight down from the origin. */
export function chain(g: Geo, len: number, color = C.steel): Geo { g.mat(MAT.METAL, color); const n = Math.max(2, Math.round(len / 0.07)); for (let i = 0; i < n; i++) i % 2 ? g.box(0, -(i + 0.5) * len / n, 0, 0.012, len / n * 1.25, 0.04) : g.box(0, -(i + 0.5) * len / n, 0, 0.04, len / n * 1.25, 0.012); return g; }
/** Grab handle between two points on a surface, standing off along out. */
export const handle = (g: Geo, a: V, b: V, out: V, r = 0.012, color: number = C.steel) => line(g.mat(MAT.METAL, color), [a, [a[0] + out[0], a[1] + out[1], a[2] + out[2]], [b[0] + out[0], b[1] + out[1], b[2] + out[2]], b], r, 4);
/** Glass block facing +Z in a hooded frame. */
export function periscope(g: Geo, w = 0.2, color = 0x3f4031): Geo { g.mat(MAT.PAINT, color).box(0, 0.05, -0.04, w + 0.05, 0.1, 0.1, { taper: [1, 0.8] }); return g.mat(MAT.GLASS, C.lens).box(0, 0.055, 0.012, w, 0.05, 0.008); }
/** Round lens facing +Z. */
export function lens(g: Geo, r = 0.05, glass = C.lens, rim = C.dark): Geo { g.mat(MAT.METAL, rim).cyl(0, 0, 0, r * 1.25, r * 1.25, 0.05, 'z', 10); return g.mat(MAT.GLASS, glass).cyl(0, 0, 0.027, r, r, 0.006, 'z', 10); }
/** Tie-down ring lying on +Y. */
export function ring(g: Geo, r = 0.05, color = C.steel): Geo { const p: V[] = []; for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2; p.push([Math.cos(a) * r, 0.014, Math.sin(a) * r]); } line(g.mat(MAT.METAL, color), p, 0.009, 3); return g.box(-r, 0.012, 0, 0.03, 0.024, 0.05); }
/** Flat patch of colour facing +Z, for stencils, plates, tape and chips in the paint. Stand it 4 mm or more off the surface. */
export const patch = (g: Geo, w: number, h: number, color: number, mat: number = MAT.FLAT): Geo => g.mat(mat, color).quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]);
/** Tally marks facing +Z: groups of five. */
export function tally(g: Geo, n: number, color = C.white): Geo { g.mat(MAT.FLAT, color); for (let i = 0; i < n; i++) { const q = Math.floor(i / 5), k = i % 5, x = q * 0.17; if (k < 4) g.quad([x + k * 0.03, 0, 0], [x + k * 0.03 + 0.012, 0, 0], [x + k * 0.03 + 0.012, 0.11, 0], [x + k * 0.03, 0.11, 0]); else g.quad([x - 0.02, 0.02, 0.002], [x - 0.012, 0.01, 0.002], [x + 0.122, 0.09, 0.002], [x + 0.114, 0.1, 0.002]); } return g; }
/** Seven-bar letters and digits facing +Z, h tall, centred. */
const SEG: Record<string, string> = { '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', A: 'efabcg', B: 'fedcg', C: 'afed', D: 'bcdeg', E: 'afged', F: 'afge', H: 'fegbc', L: 'fed', P: 'efabg', S: 'afgcd', U: 'fedcb', '-': 'g', ' ': '' };
export function text(g: Geo, t: string, h = 0.16, color = C.dark): Geo { g.mat(MAT.FLAT, color); const w = h * 0.55, s = h * 0.15, st = h * 0.85, bar = (x: number, y: number, bw: number, bh: number) => g.quad([x - bw / 2, y - bh / 2, 0], [x + bw / 2, y - bh / 2, 0], [x + bw / 2, y + bh / 2, 0], [x - bw / 2, y + bh / 2, 0]); [...t].forEach((ch, i) => { const x = (i - (t.length - 1) / 2) * st; for (const k of SEG[ch] ?? '') { if (k === 'a') bar(x, h / 2, w, s); if (k === 'g') bar(x, 0, w, s); if (k === 'd') bar(x, -h / 2, w, s); if (k === 'b') bar(x + w / 2, h / 4, s, h / 2 + s); if (k === 'c') bar(x + w / 2, -h / 4, s, h / 2 + s); if (k === 'f') bar(x - w / 2, h / 4, s, h / 2 + s); if (k === 'e') bar(x - w / 2, -h / 4, s, h / 2 + s); } }); return g; }
/** Aerial: base spring at the origin and a tapering whip up. Draw it with rig.move('whip', foot, ...). */
export function aerial(g: Geo, h = 2, r = 0.012, color = C.dark): Geo { g.mat(MAT.METAL, C.steel).cyl(0, 0.05, 0, 0.035, 0.028, 0.1, 'y', 6); g.mat(MAT.FLAT, color); const n = 6; for (let i = 0; i < n; i++) g.cyl(0, 0.1 + (h - 0.1) * (i + 0.5) / n, 0, r * (1 - 0.7 * i / n), r * (1 - 0.7 * (i + 1) / n), (h - 0.1) / n, 'y', 4, false); return g; }
/** Cloth hanging down from the origin (its top edge along X), n strips so that it can ripple. Seen from both sides. */
export function cloth(g: Geo, w: number, h: number, color: number, n = 5): Geo { g.mat(MAT.FABRIC, color); for (let i = 0; i < n; i++) { const a = -h * i / n, b = -h * (i + 1) / n; g.quad([-w / 2, b, 0], [w / 2, b, 0], [w / 2, a, 0], [-w / 2, a, 0]).quad([w / 2, b, -0.004], [-w / 2, b, -0.004], [-w / 2, a, -0.004], [w / 2, a, -0.004]); } return g; }
/** Fan blades in the XZ plane. */
export function fan(g: Geo, r = 0.2, n = 5, color = C.dark): Geo { g.mat(MAT.METAL, color).cyl(0, 0, 0, r * 0.2, r * 0.2, 0.04, 'y', 6); for (let i = 0; i < n; i++) { g.push(0, 0, 0, 0, (i / n) * Math.PI * 2, 0); g.box(0, 0, r * 0.58, r * 0.34, 0.01, r * 0.78, { rz: 0.35 }); g.pop(); } return g; }
/** Small status lamp on +Y. */ export const lamp = (g: Geo, color: number, r = 0.022) => g.mat(MAT.LIGHT, color).box(0, r, 0, r * 2, r * 2, r * 2);
