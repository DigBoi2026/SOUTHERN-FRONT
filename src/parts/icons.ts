/**
 * HUD icon set, drawn like road signs: solid shapes on a 32 x 32 grid, no stroke thinner than 1.6 units (1 px at 20 px),
 * and stencil bridges (gaps) instead of outlines. Vehicles are side elevations facing right on a common ground line.
 * People are pictograms with a helmet. Parachute = arrives by air, dots = where the rounds land, pin = a team ping.
 * Every icon wraps itself in currentColor and uses no ids, so any number can sit on one page.
 */
import { VEHICLES } from './v-icons';
type Pt = readonly [number, number];
const n = (v: number) => String(Math.round(v * 100) / 100);
const icon = (...parts: string[]) => `<g fill="currentColor">${parts.join('')}</g>`;
/** Filled path; holes come from even-odd. */
const f = (d: string) => `<path fill-rule="evenodd" d="${d}"/>`;
/** Square-cut line for machinery. */
const l = (d: string, w = 2) => `<path fill="none" stroke="currentColor" stroke-width="${w}" d="${d}"/>`;
/** Round limb for people. */
const limb = (d: string, w = 3) => `<path fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
/** Circle as path data, usable as a shape or as a hole. */
const o = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;
const box = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
/** Polygon placed at x, y with scale and clockwise rotation in degrees. */
const at = (pts: readonly Pt[], x = 0, y = 0, s = 1, deg = 0) => {
  const a = deg * Math.PI / 180, c = Math.cos(a) * s, k = Math.sin(a) * s;
  return 'M' + pts.map(([px, py]) => `${n(x + px * c - py * k)} ${n(y + px * k + py * c)}`).join('L') + 'Z';
};
const mirror = (half: readonly Pt[]): Pt[] => [...half, ...[...half].reverse().filter(p => p[0] !== 0).map(([x, y]) => [-x, y] as const)];
const radial = (count: number, r: (i: number) => number, off = -90): Pt[] => Array.from({ length: count }, (_, i) => {
  const a = (off + i * 360 / count) * Math.PI / 180; return [Math.cos(a) * r(i), Math.sin(a) * r(i)] as const;
});

// ---- shared shapes, all centred on 0,0 and pointing up ----
const STAR = radial(10, i => i % 2 ? 0.42 : 1);
const HEX = radial(6, () => 1);
const SPANNER = mirror([[0, -9.2], [2.3, -10.6], [2.3, -15.4], [5.4, -13], [5.4, -8.8], [2.3, -6], [2.3, 13], [1.2, 14.4]]);
const SHELL = mirror([[0, -10], [1.7, -7.6], [3, -4.2], [3.6, 0], [3.6, 9], [2.8, 10]]);
const ROCKET = mirror([[0, -10], [1.5, -7], [1.5, 4], [4, 7.4], [4, 10], [1.5, 8.6]]);
const HEAD: Pt[] = [[0, -5], [5.2, 1.2], [2, 1.2], [2, 5], [-2, 5], [-2, 1.2], [-5.2, 1.2]];
const CHEV: Pt[] = [[0, -3.6], [10, 2], [10, 6], [0, 0.4], [-10, 6], [-10, 2]];
const SHIELD = 'M16 2.5L27 6V15.5C27 22.5 22.5 27 16 30C9.5 27 5 22.5 5 15.5V6Z';
const shieldAt = (x: number, y: number, s: number) => `M${n(x)} ${n(y - 6 * s)}L${n(x + 5 * s)} ${n(y - 4.3 * s)}V${n(y)}C${n(x + 5 * s)} ${n(y + 3.4 * s)} ${n(x + 3 * s)} ${n(y + 5.2 * s)} ${n(x)} ${n(y + 6.6 * s)}C${n(x - 3 * s)} ${n(y + 5.2 * s)} ${n(x - 5 * s)} ${n(y + 3.4 * s)} ${n(x - 5 * s)} ${n(y)}V${n(y - 4.3 * s)}Z`;
const cog = (x: number, y: number, r: number, teeth: number) => {
  const pts: Pt[] = [];
  for (let i = 0; i < teeth; i++) for (const [da, k] of [[-0.3, 0.76], [-0.2, 1], [0.2, 1], [0.3, 0.76]] as const) {
    const a = (i + da) / teeth * Math.PI * 2 - Math.PI / 2; pts.push([Math.cos(a) * r * k, Math.sin(a) * r * k]);
  }
  return at(pts, x, y);
};
const BOLT: Pt[] = [[2, -9], [-5, 1.4], [-0.8, 1.4], [-2, 9], [5, -1.8], [0.8, -1.8]];
const burst = (x: number, y: number, r: number, spikes = 8, deg = 0) => at(radial(spikes * 2, i => i % 2 ? 0.48 : 1), x, y, r, deg);
/** Three-lobed cloud with a flat base. */
const cloud = (x: number, y: number, s: number) => `M${n(x - 9 * s)} ${n(y)}a${n(5 * s)} ${n(5 * s)} 0 0 1 ${n(-0.6 * s)} ${n(-9.9 * s)}a${n(6.4 * s)} ${n(6.4 * s)} 0 0 1 ${n(12 * s)} ${n(-3 * s)}a${n(5.6 * s)} ${n(5.6 * s)} 0 0 1 ${n(8.4 * s)} ${n(4.6 * s)}a${n(4.3 * s)} ${n(4.3 * s)} 0 0 1 ${n(-1.4 * s)} ${n(8.3 * s)}Z`;
/** Canopy: three gores split by stencil bridges, base at y, plus shroud lines meeting at y2. */
const chute = (y: number, y2: number) => f(`M3 ${y}C3 ${y - 6} 6 ${y - 9.6} 11.4 ${y - 11}C9.6 ${y - 8} 9 ${y - 4} 9 ${y}Z`)
  + f(`M10.8 ${y}C10.8 ${y - 6} 12.6 ${y - 11.4} 16 ${y - 11.4}S21.2 ${y - 6} 21.2 ${y}Z`)
  + f(`M29 ${y}C29 ${y - 6} 26 ${y - 9.6} 20.6 ${y - 11}C22.4 ${y - 8} 23 ${y - 4} 23 ${y}Z`)
  + l(`M4.4 ${y + 1.2}L14 ${y2}M27.6 ${y + 1.2}L18 ${y2}`, 1.6);
const PIN = 'M16 31.5L7.2 19.2A11 11 0 1 1 24.8 19.2Z';

// ---- vehicle kit ----
const wheel = (x: number, y: number, r: number) => o(x, y, r) + o(x, y, r * 0.36);
/** Wheel arch cut into a hull's bottom edge, drawn right to left. */
const arch = (x: number, y: number, r: number, base: number) => { const h = Math.sqrt(r * r - (base - y) ** 2); return `H${n(x + h)}A${r} ${r} 0 0 0 ${n(x - h)} ${n(base)}`; };
const track = (x0: number, x1: number, y0: number, y1: number, wheels: number, r = 1.5) => {
  let d = `M${x0 + 2} ${y0}H${x1 - 2}L${x1} ${y0 + 2.4}L${x1 - 4} ${y1}H${x0 + 4}L${x0} ${y0 + 2.4}Z`;
  for (let i = 0; i < wheels; i++) d += o(x0 + 4.6 + (x1 - x0 - 9.2) * i / (wheels - 1), (y0 + y1) / 2 + 0.3, r);
  return f(d);
};
const sandbags = f('M3.6 19.4H9.4A1.6 1.6 0 0 1 9.4 24H3.6A1.6 1.6 0 0 1 3.6 19.4ZM13.2 19.4H18.8A1.6 1.6 0 0 1 18.8 24H13.2A1.6 1.6 0 0 1 13.2 19.4ZM22.6 19.4H28.4A1.6 1.6 0 0 1 28.4 24H22.6A1.6 1.6 0 0 1 22.6 19.4Z')
  + f('M2.6 25.4H4.4V30H2.6A1.6 1.6 0 0 1 2.6 25.4ZM8 25.4H14A1.6 1.6 0 0 1 14 30H8A1.6 1.6 0 0 1 8 25.4ZM18 25.4H24A1.6 1.6 0 0 1 24 30H18A1.6 1.6 0 0 1 18 25.4ZM27.6 25.4H29.4A1.6 1.6 0 0 1 29.4 30H27.6Z');

// ---- people ----
/** Helmet and face facing right; x, y is the centre of the head. */
const head = (x: number, y: number) => f(`M${n(x - 4.4)} ${n(y + 1)}V${n(y - 0.4)}A4.3 4.3 0 0 1 ${n(x + 4)} ${n(y - 1)}L${n(x + 5.2)} ${n(y + 1)}Z`) + f(`M${n(x - 2.4)} ${n(y + 2)}H${n(x + 3)}A2.8 2.6 0 0 1 ${n(x - 2.4)} ${n(y + 2)}Z`);
const runner = (x: number, y: number) => o(x + 3.4, y - 9.4, 2.9);
const runBody = (x: number, y: number) => limb(`M${x + 1.6} ${y - 3.6}L${x - 1} ${y + 2.6}`, 4.6)
  + limb(`M${x - 0.6} ${y + 3.4}L${x + 4} ${y + 6}L${x + 3.4} ${y + 11.4}M${x - 1.6} ${y + 3.4}L${x - 3.4} ${y + 8}L${x - 8} ${y + 8.6}`, 2.8)
  + limb(`M${x + 2.4} ${y - 4}L${x + 6} ${y - 0.4}L${x + 9.4} ${y - 1.8}M${x + 0.6} ${y - 4.4}L${x - 4.4} ${y - 4}L${x - 6.2} ${y}`, 2.4);

/** Running dog facing right, prick ears, tail out. */
const DOG = 'M1.4 9.8L7.4 14.6H20L23.2 11.2L23.8 7.6L25.8 10L27.6 9.6L31 12.8L30.2 14.6L26.6 15.4L24.2 19.6L28.4 24.6L27.4 26.4L21 20.6L18.4 20.8L17.8 21L10.6 20.6L9.4 23.4L12.2 27.8L10.4 28.8L6.2 23.6L5.4 27.8L2.6 29L4.6 19.8Z';
const abramsHull = f('M1.6 16.6L3 15H26L30 17L28.4 19.4H2.4Z') + track(1.8, 29, 20.8, 27.6, 6, 1.4);
const abramsTurret = 'M2 8.4H14.6L20 11.2V12.6L18.4 13.8H4.4L2 11.8Z';
const abramsGun = f('M21.2 10.6H25V10H28V10.6H31.6V12.8H28V13.4H25V12.8H21.2Z');

const units: Record<string, string> = {
  aegis: icon(f('M4 23H28L30 27H2Z'), l('M6 29.6H26', 2), f(box(14, 15, 4, 8)), f(o(16, 13.4, 2.8)), l('M2.6 20.6A13.6 13.6 0 0 1 29.4 20.6', 2.4), l('M8 20.6A8.4 8.4 0 0 1 24 20.6', 1.4)),
  manpad: icon(head(11.4, 13.6), limb('M10.4 21V24', 5.4), limb('M11 25L17.4 24V29.6M9 26L8.4 29.6L3 29.8', 3), limb('M12 19.6L18.6 16', 2.4), f(at([[-1.9, -13], [1.9, -13], [1.9, 9], [-1.9, 9]], 18.6, 13, 1, 52)), f(at(HEAD, 27.6, 4.6, 0.8, 52))),
  rifle: icon(head(12.2, 5.6), limb('M11.4 13.4V18.6', 6), limb('M10.4 21L7.8 29.2M13 21L16.6 24.6L16.6 29.2', 3), limb('M12.6 12.8L17.6 16.2L21.4 14.4', 2.4),
    f('M15.8 10.4H20.8V8.8H24.4V10.4H31V12.2H24.6L23.6 15.6H21.6L21.8 12.8H15.8Z')),
  at: icon(head(13.4, 11.8), f('M4 3.4H6.4V4.2H25V3H29V9H25V7.8H6.4V8.6H4Z'), limb('M12 19V22.4', 5.6), limb('M12.6 24.4L20 23.4V29.4M10.8 25L10.4 29.2L4.4 29.4', 3), limb('M14.4 18.4L19.6 17.4L20.4 10.4', 2.4)),
  engineer: icon(head(12, 5.6), limb('M11.4 13.4V18.6', 6), limb('M10.4 21L8.6 29.2M13 21L15.6 29.2', 3), limb('M13 12.8L18.8 17L22.4 15.4', 2.4),
    l('M23.8 3V20', 2.2), l('M20.8 3.4H26.8', 2.4), f('M20 20.4H27.6V25.4L23.8 30L20 25.4Z')),
  militia: icon(f('M3.4 8.6L6 7.4L7.6 3H15L16.4 7.4L20.6 5.6L19.6 9.2C14 10.8 9 10.6 3.4 8.6Z'), f(o(11.4, 11.4, 2.7)), limb('M11.2 17V20', 6), limb('M10.2 22.6L7.8 29.4M13 22.6L16 29.4', 3), l('M7 22.4L29.6 11.4', 2.2), l('M16.4 18.6L18.4 21.4', 1.8)),
  dingo: icon(f(DOG), f(burst(13, 7.6, 6, 8) + o(13, 7.6, 1.7))),
  crew: icon(head(12.2, 5.6), limb('M11.4 13.4V18.6', 6), limb('M10.4 21L7.8 29.2M13 21L16.6 24.6L16.6 29.2', 3), limb('M12.6 12.8L21.6 12.4', 2.4), f('M21.4 9.4H29.6V12H25V16H22.4Z')),
  gundingo: icon(f(DOG), f('M8.4 8.6H16V7H30.6V9H20V11.4H15.4V13.4H11.6V11.4H8.4Z')),
  recon: icon(head(10.8, 13.4), limb('M8.2 20.8L3.4 24.4', 4.6), limb('M10.6 20.4L13.4 24.6L17.4 21.6', 2.6), f('M12.6 17.6H31.4V19.4H20V21H12.6Z'), f('M17 13.4H24.4V16H17Z'), l('M25.8 19.6L23.4 26M27 19.6L29.4 26', 1.6), f(box(1.4, 27.4, 29.2, 2))),
  bushmaster: icon(f(`M1.6 8.6L2.6 7.4H21L24.4 13L29.4 14.2L30.4 16V20.4${arch(24, 23.6, 5.1, 20.4)}${arch(8.4, 23.6, 5.1, 20.4)}H1.6Z${box(4, 9.8, 3.4, 3)}${box(9.2, 9.8, 3.4, 3)}${box(14.4, 9.8, 2.6, 3)}M18.8 9.8H20.2L22 12.8H18.8Z`),
    f(wheel(24, 23.6, 3.7) + wheel(8.4, 23.6, 3.7)), f('M9 6V3.4H13V4H19V5.4H13V6Z')),
  hawkei: icon(f(`M2.6 16.2L3.6 13.6H8L10.2 8.8H18L22 13.6L28.6 15.4L29.6 17.4V20.4${arch(23.8, 23.6, 5.1, 20.4)}${arch(8.6, 23.6, 5.1, 20.4)}H2.6Z${box(10.8, 10.6, 3.2, 3.6)}M15.6 10.6H17.2L19.8 14.2H15.6Z`), f(wheel(23.8, 23.6, 3.7) + wheel(8.6, 23.6, 3.7)), l('M4.8 13.6V2.6', 1.6), f('M11 7.4V4.6H14.6V5.2H21V6.8H14.6V7.4Z')),
  ute: icon(f(`M2 16.8H14V11.4L16 9.6H21L24 14.4L28.8 15.8L29.8 17.6V20.6${arch(24, 23.6, 4.7, 20.6)}${arch(8, 23.6, 4.7, 20.6)}H2Z${box(16.4, 11.2, 3.4, 3.2)}`), f(wheel(24, 23.6, 3.4) + wheel(8, 23.6, 3.4)), l('M7.6 16V9.6', 1.8), f('M4.4 6.4H15V8H12V10H4.4Z')),
  utegun: icon(f(`M2 16.8H14V11.4L16 9.6H21L24 14.4L28.8 15.8L29.8 17.6V20.6${arch(24, 23.6, 4.7, 20.6)}${arch(8, 23.6, 4.7, 20.6)}H2Z${box(16.4, 11.2, 3.4, 3.2)}`), f(wheel(24, 23.6, 3.4) + wheel(8, 23.6, 3.4)), l('M7.6 16V8', 1.8), l('M1.4 7.6L27 3.4', 2.2)),
  uteaa: icon(f(`M2 17H18V9.4H27.6L29.4 15V20.6${arch(24, 23.6, 4.7, 20.6)}${arch(8, 23.6, 4.7, 20.6)}H2Z${box(21, 11.2, 5, 3.6)}`), f(wheel(24, 23.6, 3.4) + wheel(8, 23.6, 3.4)), l('M8 16V12', 2.4), l('M6.4 12.4L16.6 2.4M9.6 13.4L19.8 3.4', 1.6)),
  boxer: icon(f('M1.6 14.6L3 12.6H22.6L30.6 16.8L28.6 21H2.6Z'), f('M6 11.2L7.4 5.8H15L18.4 8V11.2Z'), f('M19.8 7.8H30V9.8H19.8Z'), f(wheel(5.4, 25.6, 3) + wheel(12.2, 25.6, 3) + wheel(19, 25.6, 3) + wheel(25.8, 25.6, 3))),
  redback: icon(f('M1.8 12.6H20.4L30.4 17.4L28.8 19.6H1.8Z'), f('M8.8 11.2V5H16L19 8V11.2Z'), f('M20.4 7.6H30.4V9.4H20.4Z'), f('M5.4 1.8H15.4V3.6H7.4V10H5.4Z'), track(1.4, 29.4, 21, 28, 6, 1.4)),
  abrams: icon(abramsGun, f(abramsTurret), f('M8 7V3.6H11.4V4.2H16.4V5.8H11.4V7Z'), abramsHull),
  m1a1: icon(abramsGun, f(`${abramsTurret}M4 10.2V11.2L5.2 12H17.4L17.8 11.8L14.2 10.2Z`), abramsHull),
  m113: icon(f('M3 10.6H21L28.4 17V19.6H3Z'), f('M8.4 9.2V6L9.8 4.8H14.2L15.6 6V9.2Z'), f('M17 6H23V7.8H17Z'), track(2.4, 28.4, 21, 28, 5, 1.4)),
  huntsman: icon(l('M16.8 9.6L31 3', 2.4), f('M1.4 15V7.4L3 6H12.8L18.4 11.4V15Z'), f('M1.8 16.6H24.4L30.2 18L28.8 19.8H1.8Z'), track(1.4, 29.4, 21.2, 28, 6, 1.4)),
  as10: icon(f(`M1.8 4.6H20.6V9.6L30 15.4V19.6H1.8Z${at(SHELL, 6.6, 12, 0.5)}${at(SHELL, 12, 12, 0.5)}${at(SHELL, 17.4, 12, 0.5)}`), f('M22.2 5H31V7.6H22.2Z'), track(1.4, 29.4, 21.2, 28, 6, 1.4)),
  nasams: icon(f(`M2 16.4H16.8L18.4 11.2H23.4L26 14.8L29.6 16V20.4${arch(24.6, 23.6, 5.1, 20.4)}${arch(8, 23.6, 5.1, 20.4)}H2Z`), f(wheel(24.6, 23.6, 3.7) + wheel(8, 23.6, 3.7)), f(at([[-8, -1.4], [6, -1.4], [9.4, 0], [6, 1.4], [-8, 1.4]], 9.6, 4.6, 1, -28) + at([[-8, -1.4], [6, -1.4], [9.4, 0], [6, 1.4], [-8, 1.4]], 11.6, 8.6, 1, -28)), l('M8.4 15.6V12', 2.4)),
  swarm: icon(f(`M1.4 10.4H20.4V20.6${arch(16.6, 23.8, 3.9, 20.6)}${arch(7.4, 23.8, 3.9, 20.6)}H1.4Z`), f(`M21.6 12.4H27.4L30.4 16.6V21.4${arch(26, 23.8, 3.9, 21.4)}H21.6Z`), f(wheel(26, 23.8, 2.9) + wheel(16.6, 23.8, 2.9) + wheel(7.4, 23.8, 2.9)), l('M1.6 9.4L-.4 4.6M20.2 9.4L22.2 4.6', 1.8), l('M5 6.4H8M6.5 6.4V8M12 3.6H15M13.5 3.6V5.2M16 7H18.6', 1.4)),
  hercules: icon(f('M1.8 13.6L3 12H16.4L18 14.8H26.4V19.6H1.8Z'), l('M5 11.6L20.6 3.4M13.4 11.6L20.8 3', 2.2), l('M22.2 3.6V8.4', 1.6), l('M22.2 8V9.4A2 2 0 1 1 20.2 11.4', 1.7), f('M28 14.6H30.6V25.4L28 23.6Z'), track(1.4, 27.4, 21.2, 28, 5, 1.5)),
  apache: icon(f('M1.4 5.6H30.6V7.4H1.4Z'), f('M13 1.6H19L20 4.2H12Z'), f('M10.4 12.4L13 9H17.6L19 10.8H21.4L22.6 13.4H25.2L27 16.2L30 17.4V19.6L26 21.2H13.4L9.6 17L4 15.4L1.4 9.4H4L6 12.6ZM18.4 12.6L17.6 14.6H20.6L20 12.6ZM22 15.2L21.6 17.2H25L23.8 15.2Z'), f('M10.8 22.8H20.4L22.4 24.1L20.4 25.4H10.8Z'), l('M23.6 22.6L30 23.6', 1.8), f(o(12.4, 28.2, 1.9))),
  tiger: icon(f('M1.4 4.6H30.6V6.4H1.4Z'), f('M13.6 1.4H19.4V3.4H13.6Z'), f('M9.6 11.6L13 7.8H18.4L21 9.6L25.4 12.4L29.8 16V18.6L25 20.4H13L9 16.2L3 14L1.4 8.4H3.6L5.8 11.6ZM19 11L18.4 13.6H23.6L21 11.2Z'), f('M25.6 21.6H31V23.4H25.6Z'), f(at(ROCKET, 12, 25.2, 0.62, 90)), l('M20 22.4L22.6 28.6M18.4 28.8H26', 1.8)),
  littlebird: icon(f('M1.4 5H30.6V6.8H1.4Z'), l('M17 6V9.6', 2.4), f(`M12 12.4C13.4 9.6 16.2 8.6 19 8.6C24.4 8.6 28.6 11.8 28.6 16.2C28.6 20 25 22 20.4 22H16.4C13.6 22 11.8 19.6 11.4 16.6L3.4 14.4V17H1.4V8.4H3.4V11.6ZM21.6 11.4V16.2H26.2C26 13.4 24.2 11.8 21.6 11.4Z`), l('M16 22.4L14.6 26.6M23.4 22.4L24.8 26.6M10 27.4H29', 1.8), f('M24.6 23H31.4V24.8H24.6Z')),
  blackhawk: icon(f('M1.4 4.4H30.6V6.2H1.4Z'), l('M16.6 6V9', 2.6), f(`M10.6 8.6H21L23.4 11.4H25.6L28.6 15.6L30.4 17.4V20.4L27 22.6H11L8.4 17.6L4.6 15.8L2.8 11H5L7.4 13.6ZM24.6 13.2H23.2V16.4H26.8Z${box(12.6, 13, 4, 5.6)}${box(18, 13, 3.6, 5.6)}`), f(o(3.6, 8.6, 2.6) + o(3.6, 8.6, 1)), f(o(23.4, 26, 2.2) + o(11.6, 26, 2.2))),
  fort_mg: icon(sandbags, f('M4 8.6H8V7.6H17V6.4H19V7.6H30.6V9.8H17V11.8H14.4V15H11.6V11.8H8V11H4Z'), l('M13 13.4L9.4 18.2M15 13.4L18.6 18.2', 1.8)),
  fort_at: icon(sandbags, f(at([[-12, -3], [-9.4, -2.2], [7, -2.2], [7, 2.2], [-9.4, 2.2], [-12, 3]], 14.6, 8, 1, -8) + at([[0, -2.2], [4.4, 0], [0, 2.2]], 23, 6.8, 1.15, -8)), l('M12.6 10.6V18.4M12.6 13L8.2 18.4M12.6 13L17 18.4', 1.8)),
  fort_aa: icon(sandbags, f(at(ROCKET, 12, 8.6, 0.78, 28) + at(ROCKET, 21, 8.6, 0.78, 28)), f('M8 15.6H21V18H8Z')),
};

const abilities: Record<string, string> = {
  sprint: icon(f(runner(18.4, 14.6)), runBody(18.4, 14.6), l('M1.6 9.4H9.4M1.6 14.6H7.4M1.6 28.4H12', 2)),
  tandem: icon(f('M1 6.6L7 11H12.4V21H7L1 25.4L3.6 16Z'), f('M14.4 11H16.6L22.4 16L16.6 21H14.4Z'), f('M18.8 9.4H22.2L31.4 16L22.2 22.6H18.8L25.6 16Z')),
  mines: icon(f('M10.6 9H21.4V12H10.6Z'), f('M5.6 13.4H26.4L29.4 16V19L26.4 21.6H5.6L2.6 19V16Z' + box(8, 16.4, 16, 2)), f(box(1.4, 24, 8, 2.4) + box(12, 24, 8, 2.4) + box(22.6, 24, 8, 2.4)), l('M16 2V7.4M6.6 4.2L9.2 7.6M25.4 4.2L22.8 7.6', 2)),
  lase: icon(f(at([[-4, -2.6], [4, -2.6], [4, 2.6], [-4, 2.6]], 6.4, 25.6, 1, -45)), l('M10.6 21.4L13.4 18.6M15 17L17.8 14.2', 2.2), f(at([[0, -3], [3, 0], [0, 3], [-3, 0]], 21.2, 10.8)), l('M14 8V3.6H18.4M24 3.6H28.4V8M28.4 13.6V18H24', 2.2)),
  dismount: icon(f('M1.6 3H13V7H10.6V5.4H4V26.6H10.6V25H13V29H1.6Z'), f(runner(19.6, 14.6)), runBody(19.6, 14.6)),
  detect: icon(f(box(14.6, 14, 2.8, 12)), f('M9.4 27.4H22.6L25 30H7Z'), f(o(16, 9.4, 3.4)), l('M9.8 15.4A8.6 8.6 0 0 1 9.8 3.4M22.2 15.4A8.6 8.6 0 0 0 22.2 3.4M5.8 18.6A13.6 13.6 0 0 1 5.4 0.8M26.2 18.6A13.6 13.6 0 0 0 26.6 0.8', 2)),
  smoke: icon(f(cloud(19.4, 14.6, 0.86)), l('M9.6 21.6L13 18.2M16.9 19.6L18 16', 2), f(at([[-2.5, -5], [2.5, -5], [2.5, 5], [-2.5, 5]], 4.9, 26.3, 0.9, 45) + at([[-2.5, -5], [2.5, -5], [2.5, 5], [-2.5, 5]], 14.4, 26.2, 0.9, 20))),
  heavyround: icon(f('M1 10L6.4 14.8H30L31.6 16L30 17.2H6.4L1 22L2.8 16Z'), f('M11.4 13.4V8L14.6 6.4H17L21.4 13.4Z'), f('M11.4 18.6V24L14.6 25.6H17L21.4 18.6Z')),
  overwatch: icon(f(o(16, 16, 14) + o(16, 16, 11.6)), f('M16 16L16 6.4A9.6 9.6 0 0 1 24.3 11.2Z'), f(o(10.4, 13.4, 2) + o(19.6, 21.4, 2))),
  overdrive: icon(f(cog(16, 16, 14.6, 8) + at(BOLT, 16, 16, 0.86))),
  flares: icon(l('M15 5C13 10 9.6 13.4 6.8 16.4M16 5.4V19M17 5C19 10 22.4 13.4 25.2 16.4', 1.8), f('M11 1.4H21V4H11Z'), f(burst(5.6, 20.6, 4.8, 6) + burst(16, 25.4, 5.4, 6) + burst(26.4, 20.6, 4.8, 6))),
  release: icon(f(box(10, 20, 12, 8)), l('M10 19L6 15M22 19L26 15', 2), l('M13.6 13.4H18.4M4.6 7.6H9.4M22.6 7.6H27.4M13.6 3.6H18.4M2 21.6H6M26 21.6H30', 2), l('M16 13.4V15.4M7 7.6V9.6M25 7.6V9.6M16 3.6V5.6', 1.6)),
  rocketrun: icon(f(at(ROCKET, 21.8, 8.6, 0.84, 128) + at(ROCKET, 11.4, 9.4, 0.84, 128) + at(ROCKET, 21.4, 19.8, 0.84, 128)), f(burst(8.4, 24, 5.6, 7))),
  entrench: icon(l('M18.6 3.2H25.4', 2.6), l('M22 3V13.4', 2.6), f('M17.6 13.4H26.4V18.4L22 23.4L17.6 18.4Z'), f('M1.4 24.6L7 16.6H11L15.4 24.6Z'), f('M1.4 26.4H30.6V29.4H1.4Z')),
};

const missions: Record<string, string> = {
  m_standard: icon(f(o(16, 16, 14.4) + o(16, 16, 12.2)), f(o(16, 9, 2.7) + o(9.4, 14.4, 2.7) + o(22.6, 14.4, 2.7) + o(12, 22, 2.7) + o(20, 22, 2.7))),
  m_concentrated: icon(f(o(16, 16, 4.4)), f(at(HEAD, 16, 6, 0.96, 180) + at(HEAD, 16, 26, 0.96) + at(HEAD, 6, 16, 0.96, 90) + at(HEAD, 26, 16, 0.96, -90))),
  m_rolling: icon(f(o(5.2, 10, 3) + o(13.2, 10, 3.6) + o(23.4, 10, 5.2)), f('M2 21H21.4V17.4L30.6 23L21.4 28.6V25H2Z')),
  m_smoke: icon(f(at(SHELL, 16, 7.4, 0.62, 180)), f(cloud(16, 29.6, 0.94))),
  m_phos: icon(f(burst(16, 11.4, 9.6, 11)), f(cloud(16, 30, 0.86))),
  m_illum: icon(f('M6 9.4A10 8.4 0 0 1 26 9.4Z'), l('M7.4 10.4L14.4 17M24.6 10.4L17.6 17', 1.6), f(burst(16, 22.4, 5.4, 8)), l('M3.4 22.4H8.6M23.4 22.4H28.6M6.6 29.6L10.4 26.8M25.4 29.6L21.6 26.8', 2)),
  m_suppress: icon(f('M1.4 4.6H30.6V7H1.4Z'), f(at(CHEV, 16, 12.2, 0.98, 180) + at(CHEV, 16, 19.4, 0.98, 180)), f(o(5.6, 27.6, 2.2) + o(16, 27.6, 2.2) + o(26.4, 27.6, 2.2))),
};

const heliFront = (x: number, y: number) => f(box(x - 8.6, y - 6, 17.2, 1.8)) + f(box(x - 1, y - 4.6, 2, 2)) + f(`M${n(x - 2)} ${n(y - 3)}H${n(x + 2)}L${n(x + 3.4)} ${n(y)}V${n(y + 3)}L${n(x + 1.6)} ${n(y + 5)}H${n(x - 1.6)}L${n(x - 3.4)} ${n(y + 3)}V${n(y)}Z`) + f(box(x - 7, y + 0.4, 2.6, 3.4) + box(x + 4.4, y + 0.4, 2.6, 3.4));
const BOMB = mirror([[0, 10], [2.4, 7.4], [3.2, 3.4], [2.8, -1.6], [1.8, -5], [4.4, -7.4], [4.4, -10.4], [1.4, -9]]);
const JET = mirror([[0, -15], [1.8, -10], [2.4, -5], [11, 3], [11, 6], [3, 5.4], [6.6, 10], [6.6, 12.4], [1.6, 11.4]]);

const BOMBER = mirror([[0, -8.6], [1.7, -6.4], [1.9, -3], [15.4, 2.6], [15.4, 5.2], [1.9, 2], [1.6, 4.8], [5.4, 6.6], [5.4, 8.6], [0, 7.6]]);

const BAT = mirror([[0, -12], [1.7, -7], [2.4, -2], [11.6, 6], [11.6, 8.6], [2.6, 6.6], [6.4, 12.4], [4.6, 12.8], [1.4, 9.8]]);
const UAV = mirror([[0, -13], [1.6, -11], [1.8, -4], [14.6, -2.6], [14.6, 0], [1.8, 2], [1.4, 7.6], [6, 11.6], [6, 13.8], [0, 11]]);

const supports: Record<string, string> = {
  airburst: icon(f(burst(20, 11, 4, 10)), l('M3 29L12 19', 3)),
  gustav: icon(l('M4 25L22 9', 4.4), f('M20 5L28 3L26 11Z'), l('M10 25L13 29', 2.6)),
  crewshot: icon(l('M4 25L22 9', 4.4), f('M20 5L28 3L26 11Z'), l('M10 25L13 29', 2.6)),
  skyshot: icon(l('M5 28L20 11', 3.4), f('M18 7L27 3L24 13Z'), l('M3 21L10 28', 2.4)),
  thermo: icon(f(burst(16, 15, 7, 13)), l('M4 30H28', 2.4)),
  antimat: icon(l('M2 16H18', 2.6), f('M17 11L30 16L17 21Z')),
  lowshot: icon(l('M2 18H19', 3.4), f('M18 13L29 18L18 23Z'), l('M2 28H30', 2.2)),
  s_skylance: icon(f('M13.4 1H18.6L20 23H12Z'), l('M3 21A13 6 0 0 0 29 21M25.4 20L29 21L29.6 25', 2.4), f(burst(16, 25.4, 5, 8))),
  s_walker: icon(f('M10 4H22L24 8V14L20 17H12L8 14V8Z'), f('M2 8H7V18H5.6V22H3.4V18H2Z'), f('M25 8H30V12H31.6V20H29.6V13H25Z'), f('M11 18H15L14 23L16 28V30H8V28L11 23.6Z'), f('M17 18H21V23.6L24 28V30H16.6V28L18 23Z')),
  s_pods: icon(f('M8 9L11 4H15L18 9V20L13 25L8 20Z'), f('M20 15L22 11.6H25L27 15V22L23.5 25.6L20 22Z'), l('M10 1V3M13 0V2M16 1V3M4 29H29', 2)),
  s_brigade: icon(l('M3 24A6 3 0 0 0 15 24A6 3 0 0 0 3 24M17 24A6 3 0 0 0 29 24A6 3 0 0 0 17 24', 1.8), f('M7.6 21V15H10.4V21Z'), f(o(9, 12.6, 2)), l('M9 8C12 2.6 20 2.6 23 8', 2.2), f('M20 8.4L26 7.6L23.6 13.4Z'), f(o(20.4, 17.2, 1.5) + o(25.6, 18.8, 1.5))),
  s_mend: icon(f(at(SPANNER, 16, 17, 0.7, 45)), f(o(5, 7, 2.2) + o(14, 3.4, 2) + o(27, 8, 2.2) + o(4.6, 21, 2) + o(26.4, 26, 2.2))),
  s_drone: icon(f('M14.6 3.4L16 1.6L17.4 3.4L18 8.4H30.6V11.6L18 13L17.4 20.4L23 26V28.4L16 25L9 28.4V26L14.6 20.4L14 13L1.4 11.6V8.4H14Z')),
  s_smoke: icon(f(cloud(15.8, 20.6, 1.08)), f(box(1.6, 23.4, 8, 2.6) + box(12, 23.4, 8, 2.6) + box(22.4, 23.4, 8, 2.6))),
  s_supplies: icon(chute(12.4, 18.4), f(`${box(9, 19.6, 14, 11)}M14.8 21.6H17.2V24H19.6V26.4H17.2V28.8H14.8V26.4H12.4V24H14.8Z`)),
  s_airborne: icon(chute(12.4, 17), f(o(16, 17.2, 2.5)), limb('M16 22V24', 4.4), limb('M15 25.4L13 30.2M17 25.4L19 30.2', 2.2)),
  s_repair: icon(f(at(SPANNER, 16, 16.4, 0.76, 45)), l('M3 11.4V3H11.4M20.6 3H29V11.4M29 20.6V29H20.6M11.4 29H3V20.6', 2.4)),
  s_arty: icon(f(at(SHELL, 19.6, 10, 0.9, 205)), f('M3 30L6.4 24.4L3.4 20.4L9.4 22L11 17.8L13.8 22.4L18 21.8L20.4 24.6L26 21.6L25 26L29 30Z')),
  s_gunships: icon(heliFront(10, 9.4), heliFront(21.6, 24)),
  s_precision: icon(f(at(BOMB, 16, 10.6, 0.92)), l('M8.6 16.4A8.7 8.7 0 1 0 23.4 16.4', 2.4), l('M1.4 21H9.6M22.4 21H30.6M16 24.6V31.6', 2.4)),
  s_rod: icon(l('M16 0.6V17', 3.4), f(burst(16, 22, 8.6, 9)), l('M7.6 2V8M24.4 2V8', 2)),
  s_lance: icon(f('M13.4 1H18.6L20 23H12Z'), l('M1.6 25H9.4M22.6 25H30.4', 2.6), f(burst(16, 25.4, 5.6, 8)), l('M6 29.6H26', 2)),
  s_heavyarty: icon(f(at(SHELL, 6, 9.6, 0.86, 180) + at(SHELL, 16, 12, 0.98, 180) + at(SHELL, 26, 9.6, 0.86, 180)), f('M1.4 30L3 25L1.6 21.4L6.6 23.4L9 20.8L11.4 25L16 23.4L20.6 25L23 20.8L25.4 23.4L30.4 21.4L29 25L30.6 30Z')),
  s_rockets: icon(f(at(ROCKET, 6.4, 10, 0.82) + at(ROCKET, 16, 10, 0.92) + at(ROCKET, 25.6, 10, 0.82)), f(`M2 21.4H30V30H2Z${o(7, 25.7, 2)}${o(16, 25.7, 2)}${o(25, 25.7, 2)}`)),
  s_ghostbat: icon(f(at(BAT, 16, 9, 0.8) + at(BAT, 7.4, 21.4, 0.62) + at(BAT, 24.6, 21.4, 0.62))),
  s_gunrun: icon(l('M16 2V15M5 9.4H27M12 14.6H20', 3.2), l('M11.6 5V9M20.4 5V9', 3), l('M16 18V20.4M16 22.4V24.8M16 26.8V29.2', 2.6), l('M4 30H28', 2.2)),
  s_ion: icon(l('M7 1V16M16 1V21M25 1V14', 3), f(burst(7, 21, 5, 8) + burst(16, 26, 5.6, 8) + burst(25, 19, 5, 8))),
  s_shrikerun: icon(f(at(UAV, 9.6, 8.4, 0.62) + at(UAV, 22.4, 11.4, 0.62)), l('M9.6 17V24M22.4 20V24', 2.2), f(burst(9.6, 27, 4.4, 7) + burst(22.4, 27, 4.4, 7))),
  s_carpet: icon(f(at(BOMBER, 16, 8.6, 0.92)), f(at(BOMB, 5, 24, 0.66) + at(BOMB, 12.4, 24, 0.66) + at(BOMB, 19.8, 24, 0.66) + at(BOMB, 27.2, 24, 0.66))),
  s_subsoil: icon(f('M1.4 11L8 9.6L10.4 12.4L13 11L16 13L19 11L21.6 12.4L24 9.6L30.6 11V14C26 14 25 25 16 25C7 25 6 14 1.4 14Z'), l('M9 1V6M16 1V8M23 1V6M7 28.6H25', 2.4)),
  s_emp: icon(f(at(BOLT, 16, 16, 1.12)), l('M11 7.4A11 11 0 0 0 11 24.6M21 7.4A11 11 0 0 1 21 24.6M7.6 3.8A16.4 16.4 0 0 0 7.6 28.2M24.4 3.8A16.4 16.4 0 0 1 24.4 28.2', 2.2)),
  s_lowpass: icon(f(at(JET, 16, 11.4, 0.78)), l('M5 21.6C11 26 21 26 27 21.6M2 25.6C10 31.4 22 31.4 30 25.6', 2.2)),
  s_cessna: icon(f(box(1.4, 8, 29.2, 4) + box(13.8, 3.4, 4.4, 21) + box(10, 21.4, 12, 2.8)), l('M10.4 3H21.6', 1.8), f(burst(16, 27.6, 4, 7))),
  s_bushfire: icon(f('M16 1.6C18.6 7 25.6 11 25.6 20A9.6 9.6 0 0 1 6.4 20C6.4 15.4 9 13 10.4 9.4C12.4 11 13.2 12.6 13.4 14.4C15.6 11.4 16.6 6.6 16 1.6ZM16 28A4.6 4.6 0 0 0 20.6 23.2C20.6 20.4 17.6 18.8 16.8 15.8C15 18.6 11.4 20 11.4 23.4A4.6 4.6 0 0 0 16 28Z')),
  s_buster: icon(f('M14.6 1H17.4L18.4 18L16 22.4L13.6 18Z'), f('M1.4 20.4L10.4 18.6L12.4 21.4L16 25L19.6 21.4L21.6 18.6L30.6 20.4V23.4H1.4Z'), l('M16 25V31M8 14L5 8M24 14L27 8', 2.2)),
  s_fuelair: icon(f(cloud(16, 17, 1.1)), l('M4.6 23.6H27.4M8.4 27.4H23.6', 2.4), f(burst(16, 11.6, 0.1, 4))),
  s_seastrike: icon(f('M3 20.6H29L26.4 24.4H5.6Z'), f('M15 20V13.6L18 11H24L27 14.6V20Z'), l('M16 14.6L3.4 6.4M17.4 12.4L6.4 3.6M9 2.6L10.2 1M2 10.6L0.8 11.6', 2.4), l('M1.4 25.4C4.4 22.6 7 22.6 10 25.4S15.6 28.2 18.6 25.4S24.2 22.6 27.2 25.4L30.6 27', 2.4)),
  s_nuke: icon(f('M8.4 13.4A4.8 4.8 0 0 1 6.4 4.6A7 5 0 0 1 14 2.4A8 5 0 0 1 24.6 4.4A4.9 4.9 0 0 1 23.6 13.4Z'), f('M12.4 15H19.6L18.6 17.4H13.4Z'), f('M13.8 19H18.2L19.4 24H12.6Z'), f('M4 30A4.6 4.6 0 0 1 10.6 25.6H21.4A4.6 4.6 0 0 1 28 30Z')),
};

const HOUSE = 'M16 2.4L30.4 13.4H26.6V29.6H5.4V13.4H1.6Z';
const TRAY = 'M2.6 17H5.6V26.6H26.4V17H29.4V29.6H2.6Z';
const EYE = 'M1 16C5.4 9.4 10.4 6.4 16 6.4S26.6 9.4 31 16C26.6 22.6 21.6 25.6 16 25.6S5.4 22.6 1 16Z';
const orders: Record<string, string> = {
  armour: icon(f(box(3, 5.4, 5.6, 24.6) + box(23.4, 5.4, 5.6, 24.6)), f(box(10.2, 7.6, 2.6, 4.8) + box(19.2, 7.6, 2.6, 4.8) + box(10.2, 26.4, 11.6, 3)), f(`M14.4 1.4H17.6V14H20L21.8 16.4V22.4L20 24.8H12L10.2 22.4V16.4L12 14H14.4Z${o(16, 19.4, 2)}`)),
  infantry: icon(f('M5.6 13.6V11.4A10.2 10.2 0 0 1 25.4 9.6L28.4 13.6Z'), f('M10 15.4H22.6A6.3 6 0 0 1 10 15.4Z'), f('M3.4 30V28.4A6 6 0 0 1 9.4 22.4H12L16 26L20 22.4H22.6A6 6 0 0 1 28.6 28.4V30Z')),
  air: icon(f(at([[-1.4, -13.6], [1.4, -13.6], [1.4, -4.4], [-1.4, -4.4]], 16, 12, 1, 45) + at([[-1.4, -13.6], [1.4, -13.6], [1.4, -4.4], [-1.4, -4.4]], 16, 12, 1, -45) + at([[-1.4, -13.6], [1.4, -13.6], [1.4, -4.4], [-1.4, -4.4]], 16, 12, 1, 135) + at([[-1.4, -13.6], [1.4, -13.6], [1.4, -4.4], [-1.4, -4.4]], 16, 12, 1, 225)), f('M16 3.4C18.6 5 19.6 8 19.6 11.6C19.6 15.4 18.4 17.8 17.4 20V26H21V28.8H11V26H14.6V20C13.6 17.8 12.4 15.4 12.4 11.6C12.4 8 13.4 5 16 3.4Z')),
  support: icon(f(at(SHELL, 9, 13, 1)), f(box(5.4, 24.8, 7.2, 3.6)), f(at(SPANNER, 22.4, 16.4, 0.92))),
  move: icon(f('M16 2L28.4 15.4H20.4V30H11.6V15.4H3.6Z')),
  assault: icon(f('M16 1.6L26 12.4H19.6V18H12.4V12.4H6Z'), f(box(12.4, 20, 7.2, 4) + box(12.4, 26, 7.2, 4.4)), f(at(HEAD, 5.6, 24, 0.9) + at(HEAD, 26.4, 24, 0.9))),
  stop: icon(f(at(radial(8, () => 15.4, 22.5), 16, 16) + box(8, 13, 16, 6))),
  garrison: icon(f(`${HOUSE}${o(16, 14.4, 3)}M9.6 25.6V23A4.6 4.6 0 0 1 14.2 19H17.8A4.6 4.6 0 0 1 22.4 23V25.6Z`)),
  unload: icon(f('M16 1.6L24 10.4H19V21H13V10.4H8Z'), f(TRAY)),
  board: icon(f('M16 22.6L8 13.8H13V2H19V13.8H24Z'), f(TRAY)),
  repair: icon(f(at(SPANNER, 13.6, 17.6, 0.94, 45)), f(at([[-6.4, -3], [4.4, -3], [7, 0.6], [4.4, 2.4], [-6.4, 2.4]], 8.6, 7.8, 0.94, -45)), f(at([[-1.7, -4], [1.7, -4], [1.9, 5.6], [-1.9, 5.6]], 23.6, 23.4, 1, -45))),
  attack: icon(f(o(16, 16, 11) + o(16, 16, 8.4)), f(o(16, 16, 2.8)), l('M16 1V10M16 22V31M1 16H10M22 16H31', 2.6)),
  camera_follow: icon(l('M2.6 10V3.6H9.4M22.6 3.6H29.4V10M29.4 22V28.4H22.6M9.4 28.4H2.6V22', 2.6), f(at([[0, -8.6], [7, 7], [0, 3.6], [-7, 7]], 16, 16, 1, 45))),
};

/** The eye with a diagonal lane removed for the slash: sample each outline, keep what lies on one side of the lane. */
const cutEye = (side: 1 | -1) => {
  const lid = (u: number): Pt => [1 + 30 * u, 9.6 * (1 - Math.abs(2 * u - 1) ** 2.2)];
  const upper = Array.from({ length: 25 }, (_, i) => lid(i / 24));
  const outline: Pt[] = [...upper.map(([x, y]) => [x, 16 - y] as const), ...[...upper].reverse().slice(1, -1).map(([x, y]) => [x, 16 + y] as const)];
  const ring = (r: number): Pt[] => radial(32, () => r).map(([x, y]) => [16 + x, 16 + y] as const);
  const gap = ([x, y]: Pt) => side * (x + y - 32) - 4.4;
  const keep = (pts: readonly Pt[]) => pts.flatMap((p, i) => {
    const q = pts[(i + 1) % pts.length], a = gap(p), b = gap(q), t = a / (a - b), out: Pt[] = a >= 0 ? [p] : [];
    if (a >= 0 !== b >= 0) out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    return out;
  });
  return at(keep(outline)) + at(keep(ring(6)));
};
const wave = (r: number) => { const k = r * Math.SQRT1_2; return `M${n(15 + k)} ${n(16 - k)}A${n(r)} ${n(r)} 0 0 1 ${n(15 + k)} ${n(16 + k)}`; };
const pin = (hole: string) => icon(f(PIN + hole));
const trefoil = [0, 120, 240].map(a => { const p = (r: number, d: number) => { const t = (a + d) * Math.PI / 180; return `${n(16 + Math.sin(t) * r)} ${n(16 - Math.cos(t) * r)}`; }; return `M${p(5, -30)}L${p(14.6, -30)}A14.6 14.6 0 0 1 ${p(14.6, 30)}L${p(5, 30)}A5 5 0 0 0 ${p(5, -30)}Z`; }).join('');

const interfaceIcons: Record<string, string> = {
  hide_ui: icon(f(cutEye(1) + cutEye(-1)), l('M4.6 27.4L27.4 4.6', 2.6)),
  photo: icon(f(`M2 8.6H9L11 5H21L23 8.6H30V27H2Z${o(16, 17.4, 6.8)}${box(25, 11, 2.6, 2.2)}`), f(o(16, 17.4, 4.2))),
  camera: icon(f(`M1.6 8H21.4V24.4H1.6Z${box(4.4, 11, 5, 3)}`), f('M23.2 14.4L30.6 9.4V23L23.2 18Z')),
  pause: icon(f(box(6, 4, 7.4, 24) + box(18.6, 4, 7.4, 24))),
  play: icon(f('M7 3.4L28 16L7 28.6Z')),
  fast: icon(f('M2 5L15 16L2 27Z'), f('M17 5L30 16L17 27Z')),
  ping: pin(o(16, 12.6, 4.4)),
  ping_attack: pin(at(radial(8, i => i % 2 ? 0.32 : 1), 16, 12.6, 8.8)),
  ping_defend: pin(shieldAt(16, 12.4, 1.18)),
  ping_arty: pin(at(SHELL, 16, 12.6, 0.76, 180)),
  ping_aa: pin(at(JET, 16, 13, 0.6)),
  ping_repair: pin(at(SPANNER, 15.8, 13, 0.6, 45)),
  rp: icon(f(`${at(HEX, 16, 16, 15.4)}M6.6 14.8A9.4 8.6 0 0 1 25.4 14.8ZM8.4 16.2H11.2L16 21L20.8 16.2H23.6L17.8 22.2V25.6H14.2V22.2Z`)),
  cp: icon(f(at(HEX, 16, 16, 15.4) + at(STAR, 16, 16.6, 9.6))),
  nuke: icon(f(trefoil), f(o(16, 16, 3.2))),
  clock: icon(f(`${o(16, 16, 14.4)}M14.4 6.4H17.6V14.8L23.4 18.2L21.8 21L14.4 16.6Z`)),
  skull: icon(f(`M16 2.4C23.6 2.4 28.4 7.4 28.4 14C28.4 17.8 26.8 20.6 24.2 22.4V24.4H7.8V22.4C5.2 20.6 3.6 17.8 3.6 14C3.6 7.4 8.4 2.4 16 2.4Z${o(10.6, 14.6, 3.5)}${o(21.4, 14.6, 3.5)}M16 17.4L18.2 21.4H13.8Z`), f(box(8.6, 26, 4, 4) + box(14, 26, 4, 4) + box(19.4, 26, 4, 4))),
  star: icon(f(at(STAR, 16, 17.2, 15.6))),
  chevron1: icon(f(at(CHEV, 16, 15.2, 1.2))),
  chevron2: icon(f(at(CHEV, 16, 10.8, 1.2) + at(CHEV, 16, 19.6, 1.2))),
  chevron3: icon(f(at(CHEV, 16, 6.6, 1.2) + at(CHEV, 16, 15.2, 1.2) + at(CHEV, 16, 23.8, 1.2))),
  wrench: icon(f(at(SPANNER, 15.4, 16.6, 1.06, 45))),
  eye: icon(f(EYE + o(16, 16, 6)), f(o(16, 16, 3.2))),
  shield: icon(f(`${SHIELD}M17.2 6.2V26C21.4 23.6 23.8 20.2 23.8 15.4V8.4Z`)),
  parachute: icon(chute(14.4, 25), l('M10.4 15.8L15.2 25M21.6 15.8L16.8 25', 1.6), f(box(12.6, 25.6, 6.8, 4.6))),
  flag: icon(f(box(4, 1.8, 3, 28.4)), f('M8.6 3.4H28.6L24 10.4L28.6 17.4H8.6Z')),
  sound: icon(f('M1.6 11.4H7.4L15 4.4V27.6L7.4 20.6H1.6Z'), l(wave(6.4) + wave(11.6), 2.6)),
  settings: icon(f(cog(16, 16, 15, 8) + o(16, 16, 5))),
  replay: icon(l('M8.2 9.2A10.8 10.8 0 1 1 5.4 18.4', 3.4), f('M3 2.6V14H14.4Z'), f('M13 11.4L21.6 16.6L13 21.8Z')),
};

export const ICONS: Record<string, string> = { ...units, ...VEHICLES, ...abilities, ...missions, ...supports, ...orders, ...interfaceIcons };
