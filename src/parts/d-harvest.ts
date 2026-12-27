// Kettle Siding on a Tuesday in December: trucks queued for the weighbridge, a header half way through a lap, a field-day trial by the road.
// Everything that blocks, burns or slows (buildings, scrub, painted ground, dams) has a twin turned 180 degrees. Loose props are scenery only.
import { Geo, MAT, type Model } from '../render/kit';
import { S, KINDS, type BuildingKind, type MapData } from '../sim/maps';
import { CELL, N, SIZE, cellAt, clamp, dist, smooth, type Rng } from '../sim/core';
import { extent, heightAt } from '../sim/nav';

export const budget = 1500;
type V = [number, number, number];
const one = (geo: Geo): Model => ({ parts: [{ name: 'hull', geo }] });
const GALV = 0xa7adab, STEEL = 0x5b5f60, WHITE = 0xe9e6da, RED = 0xa82a1f, TIMBER = 0x7d6a52, GRAIN = 0xd1a04a, BLACK = 0x1c1d1e, GREEN = 0x1e4d38;

// ---------------------------------------------------------------- lettering (3 x 5, one row per digit, top first)
const FONT: Record<string, string> = { A: '25755', B: '65656', D: '65556', E: '74647', F: '74644', G: '34553', I: '72227', K: '55655', L: '44447', M: '57755', N: '65555', O: '75557', P: '65644', R: '65655', S: '34216', T: '72222', W: '55775', '4': '55711', '9': '75717' };
function words(g: Geo, s: string, x: number, y: number, z: number, h: number) {
  const p = h / 5; let cx = x - (s.length * 4 * p - p) / 2;
  for (const ch of s) {
    const f = FONT[ch]; if (f) for (let c = 0; c < 3; c++) for (let row = 0; row < 5;) {
      const on = (q: number) => q < 5 && ((+f[q] >> (2 - c)) & 1) === 1; if (!on(row)) { row++; continue; }
      let e = row; while (on(e)) e++;
      const x0 = cx + c * p, x1 = x0 + p, y0 = y + (5 - e) * p, y1 = y + (5 - row) * p; g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]); row = e;
    }
    cx += 4 * p;
  }
}
/** Round bar between two points. */
function rod(g: Geo, a: V, b: V, r: number, seg = 5) { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z); g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(y / l), Math.atan2(x, z)).cyl(0, 0, 0, r, r, l, 'z', seg).pop(); }

// ---------------------------------------------------------------- machinery (+Z is the way it drives)
function header(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, RED).box(0, 2.35, -0.9, 2.9, 1.9, 5.6, { bevel: 0.12 }).box(0, 1.9, -4.1, 2.5, 1.5, 1.4, { bevel: 0.1, shear: [0, 0.4] });
  g.mat(MAT.FLAT, BLACK).box(0, 2.3, -0.9, 2.94, 0.3, 4.6).box(0, 1.0, -4.5, 2.2, 0.5, 0.9);
  g.mat(MAT.FLAT, 0x8f231a).box(0, 3.65, -0.7, 2.6, 0.75, 3.2, { taper: [1.25, 1.15] }).mat(MAT.FLAT, GRAIN).box(0, 4.06, -0.7, 2.7, 0.16, 3.1, { taper: [0.4, 0.4] });
  g.mat(MAT.GLASS, 0x26343a).box(0, 3.1, 2.55, 2.1, 1.55, 1.5, { taper: [0.95, 1.12] }).mat(MAT.FLAT, WHITE).box(0, 3.95, 2.6, 2.3, 0.18, 1.95, { bevel: 0.05 });
  g.wheel(1.6, 0.98, 1.4, 0.98, 0.75, 0xc9c2ae).wheel(-1.6, 0.98, 1.4, 0.98, 0.75, 0xc9c2ae).wheel(1.35, 0.62, -3.3, 0.62, 0.45, 0xc9c2ae).wheel(-1.35, 0.62, -3.3, 0.62, 0.45, 0xc9c2ae);
  g.mat(MAT.FLAT, RED).box(0, 1.35, 3.4, 1.3, 0.8, 2.2, { rx: 0.3 });                                   // feeder house
  g.box(0, 1.0, 4.45, 10.4, 1.05, 0.14).box(5.2, 0.65, 5.2, 0.12, 0.9, 1.9).box(-5.2, 0.65, 5.2, 0.12, 0.9, 1.9);   // comb
  g.mat(MAT.METAL, STEEL).box(0, 0.32, 5.2, 10.4, 0.1, 1.6).cyl(0, 0.62, 4.9, 0.24, 0.24, 10.2, 'x', 8);
  g.mat(MAT.METAL, GALV); for (let i = 0; i < 5; i++) { const a = i * 1.257; g.box(0, 1.35 + Math.sin(a) * 0.55, 5.85 + Math.cos(a) * 0.55, 10.1, 0.07, 0.07); } g.cyl(0, 1.35, 5.85, 0.07, 0.07, 10.2, 'x', 6); for (const x of [-5, -1.7, 1.7, 5]) for (let i = 0; i < 5; i++) { const a = i * 1.257; rod(g, [x, 1.35, 5.85], [x, 1.35 + Math.sin(a) * 0.55, 5.85 + Math.cos(a) * 0.55], 0.03, 3); } g.mat(MAT.FLAT, RED); for (const s of [-1, 1]) rod(g, [s * 5.18, 1.4, 4.45], [s * 5.18, 1.35, 5.9], 0.07, 4);
  g.mat(MAT.FLAT, 0x8f231a); rod(g, [1.2, 3.3, 0.9], [7.6, 4.5, 0.7], 0.2, 8); g.box(7.7, 4.25, 0.7, 0.4, 0.6, 0.4);   // unloading auger, out to the left
  g.mat(MAT.FLAT, GRAIN).cyl(7.7, 3.3, 0.7, 0.24, 0.1, 1.5, 'y', 6);
  return one(g);
}
/** Tractor and chaser bin. The bin is behind, so it sits about 3 m back from the middle. */
function chaser(): Model {
  const g = new Geo(); const Y = 0xd6d1be;
  g.mat(MAT.FLAT, GREEN).box(0, 1.5, 4.1, 1.05, 1.0, 2.6, { bevel: 0.12, taper: [0.85, 0.96] }).box(0, 1.3, 2, 1.3, 0.8, 2).mat(MAT.GLASS, 0x26343a).box(0, 2.45, 1.95, 1.6, 1.3, 1.6, { taper: [0.92, 0.95] }).mat(MAT.FLAT, WHITE).box(0, 3.15, 1.95, 1.75, 0.14, 1.75);
  g.mat(MAT.METAL, BLACK).cyl(0.62, 2.4, 3.4, 0.07, 0.07, 1.3, 'y', 6); for (const s of [-1, 1]) g.wheel(s * 1.05, 1, 1.6, 1, 0.62, Y).wheel(s * 0.95, 0.7, 4.5, 0.7, 0.45, Y);
  g.mat(MAT.METAL, STEEL).box(0, 0.75, -0.3, 0.18, 0.18, 2.4).box(0, 0.9, -3.4, 1.6, 0.2, 4.2);
  g.mat(MAT.FLAT, GREEN).box(0, 1.65, -3.4, 1.3, 1.5, 3.6, { taper: [2.2, 1.35] }).box(0, 2.7, -3.4, 2.9, 0.65, 4.9).mat(MAT.FLAT, GRAIN).box(0, 3.15, -3.4, 2.7, 0.36, 4.6, { taper: [0.3, 0.5] });
  for (const s of [-1, 1]) g.wheel(s * 1.35, 0.9, -3.6, 0.9, 0.75, Y);
  g.mat(MAT.FLAT, WHITE); rod(g, [-1.3, 1.2, -1], [-1.9, 3.9, -0.6], 0.17, 7);
  return one(g);
}
/** Towable cone-bottomed field bin with a lid ladder. */
function fieldbin(): Model {
  const g = new Geo();
  g.mat(MAT.CORRUGATED, 0xb4b9b6).cyl(0, 3.05, 0, 1.45, 1.45, 2.5, 'y', 14, false).mat(MAT.METAL, GALV).cyl(0, 1.25, 0, 0.3, 1.45, 1.1, 'y', 14).cyl(0, 4.65, 0, 1.52, 0.35, 0.7, 'y', 14).cyl(0, 5.05, 0, 0.36, 0.36, 0.12, 'y', 10);
  g.mat(MAT.METAL, STEEL); for (const s of [-1, 1]) { rod(g, [s * 1.1, 0.35, -1.1], [s * 1.1, 2, -0.9], 0.06); rod(g, [s * 1.1, 0.35, 1.1], [s * 1.1, 2, 0.9], 0.06); g.box(s * 1.1, 0.4, 0, 0.1, 0.12, 3.2); rod(g, [s * 0.18 + 0.7, 1.4, 1.35], [s * 0.18 + 0.7, 4.4, 1.5], 0.025, 4); g.wheel(s * 1.35, 0.38, -0.5, 0.38, 0.24, WHITE); }
  g.mat(MAT.METAL, STEEL); for (let y = 1.8; y < 4.4; y += 0.45) g.box(0.7, y, 1.43, 0.36, 0.03, 0.03); rod(g, [1.1, 0.4, 1.6], [0, 0.4, 3], 0.05); rod(g, [-1.1, 0.4, 1.6], [0, 0.4, 3], 0.05);
  return one(g);
}
/** Mobile auger, hopper at -Z, spout high at +Z. */
function auger(): Model {
  const g = new Geo(); g.mat(MAT.FLAT, 0xc7612a); rod(g, [0, 0.45, -4.6], [0, 5.2, 4.2], 0.17, 8); g.box(0, 4.95, 4.35, 0.36, 0.7, 0.4).box(0, 0.45, -4.6, 1.3, 0.5, 1.1, { taper: [1.3, 1.3] });
  g.mat(MAT.METAL, STEEL); for (const s of [-1, 1]) { rod(g, [s * 1.1, 0.45, 0.4], [0, 3, 0.2], 0.05); rod(g, [s * 1.1, 0.45, 0.4], [0, 1.4, -2.8], 0.05); g.wheel(s * 1.15, 0.42, 0.4, 0.42, 0.24, WHITE); } g.mat(MAT.METAL, STEEL).box(0, 0.45, 0.4, 2.2, 0.1, 0.1);
  g.mat(MAT.FLAT, BLACK).box(0.35, 1.1, -3, 0.5, 0.4, 0.6); return one(g);
}
/** Twenty metres of open grain bunker, long way along Z, tarp pulled most of the way over. */
function bunker(): Model {
  const g = new Geo(), W = 5.1, L = 10;
  g.mat(MAT.CORRUGATED, 0xaeb3b0); for (const s of [-1, 1]) g.box(s * W, 0.65, 0, 0.12, 1.5, 2 * L, { rz: -s * 0.12 }); g.box(0, 0.65, -L, 2 * W, 1.5, 0.12);
  g.mat(MAT.METAL, STEEL); for (const s of [-1, 1]) for (let z = -L + 1; z <= L; z += 3) rod(g, [s * (W + 0.95), 0, z], [s * (W + 0.05), 1.3, z], 0.05, 4);
  const ridge = (z0: number, z1: number, up: number, e0: number, e1: number) => { const a = 1.2 + up, b = 3.7 + up; g.quad([-W, a, z0], [-W, a, z1], [-0.4, b * e1, z1], [-0.4, b * e0, z0]).quad([0.4, b * e0, z0], [0.4, b * e1, z1], [W, a, z1], [W, a, z0]).quad([-0.4, b * e0, z0], [-0.4, b * e1, z1], [0.4, b * e1, z1], [0.4, b * e0, z0]); };
  g.mat(MAT.FLAT, GRAIN); ridge(-L, L - 4.5, 0, 0.45, 1); g.quad([-W, 1.2, L - 4.5], [-W, 0.05, L + 0.6], [-0.4, 0.05, L + 1.4], [-0.4, 3.7, L - 4.5]).quad([0.4, 3.7, L - 4.5], [0.4, 0.05, L + 1.4], [W, 0.05, L + 0.6], [W, 1.2, L - 4.5]).quad([-0.4, 3.7, L - 4.5], [-0.4, 0.05, L + 1.4], [0.4, 0.05, L + 1.4], [0.4, 3.7, L - 4.5]);
  g.mat(MAT.FABRIC, 0x3f6f96); ridge(-L + 3, L - 6, 0.08, 1, 1); g.quad([-W, 1.28, -L], [-W, 1.28, -L + 3], [-0.4, 3.78, -L + 3], [-0.4, 1.8, -L]).quad([0.4, 1.8, -L], [0.4, 3.78, -L + 3], [W, 1.28, -L + 3], [W, 1.28, -L]).quad([-0.4, 1.8, -L], [-0.4, 3.78, -L + 3], [0.4, 3.78, -L + 3], [0.4, 1.8, -L]); g.quad([-W, 1.2, -L], [W, 1.2, -L], [0.4, 1.8, -L], [-0.4, 1.8, -L]).quad([0.4, 1.8, -L], [W, 1.2, -L], [-W, 1.2, -L], [-0.4, 1.8, -L]);
  g.mat(MAT.RUBBER, 0x1b1b1d); for (const s of [-1, 1]) for (let z = -6; z < 4; z += 2.4) g.push(s * 2.7, 2.65, z, 0, 0, -s * 0.49).cyl(0, 0, 0, 0.34, 0.34, 0.16, 'y', 8).pop();   // tyres on the tarp
  return one(g);
}
/** Weighbridge deck along Z, sample stand and hut on the +X side, sign to +Z. */
function weighbridge(): Model {
  const g = new Geo();
  g.mat(MAT.CONCRETE, 0xa39f94).box(0, 0.12, 0, 3.4, 0.3, 14).box(0, 0.08, 8, 3.4, 0.22, 2.2, { taper: [1, 0.8] }).box(0, 0.08, -8, 3.4, 0.22, 2.2, { taper: [1, 0.8] }).mat(MAT.METAL, STEEL).box(0, 0.29, 0, 3, 0.04, 13.6);
  g.mat(MAT.SIGN, 0xe3b727); for (const s of [-1, 1]) g.box(s * 1.65, 0.42, 0, 0.12, 0.2, 14);
  g.push(4.2, 0, -1).mat(MAT.CONCRETE, 0xa39f94).box(0, 0.1, 0, 3.2, 0.3, 4.4).mat(MAT.CORRUGATED, 0xd7d2c0).box(0, 1.45, 0, 2.6, 2.4, 3.6).mat(MAT.CORRUGATED, 0x7c8b86).box(-0.35, 2.78, 0, 3.9, 0.12, 4.4, { rz: 0.07 }).mat(MAT.WINDOW, 0x2a3a40).box(-1.32, 1.7, 0.5, 0.05, 0.9, 1.6).mat(MAT.FLAT, GREEN).box(-1.32, 1.2, -1.1, 0.05, 1.9, 0.8).pop();
  g.mat(MAT.METAL, GALV); for (const z of [3.2, 5.2]) { rod(g, [2.4, 0, z], [2.4, 2.4, z], 0.05); rod(g, [3.6, 0, z], [3.6, 2.4, z], 0.05); } g.box(3, 2.4, 4.2, 1.5, 0.08, 2.4); for (const x of [2.35, 3.65]) g.box(x, 3.4, 4.2, 0.04, 0.05, 2.3); for (const z of [3.1, 5.3]) g.box(3.65, 2.9, z, 0.05, 1, 0.05); rod(g, [2.5, 3.4, 3.6], [0.4, 3.9, 3.2], 0.05); rod(g, [0.4, 3.9, 3.2], [0.4, 2.9, 3.2], 0.04);   // platform and sample probe
  g.mat(MAT.METAL, STEEL).box(2.5, 1.2, 6.9, 0.08, 2.4, 0.08).box(4.3, 1.2, 6.9, 0.08, 2.4, 0.08).mat(MAT.SIGN, WHITE).box(3.4, 1.95, 6.95, 2.2, 1.1, 0.06).mat(MAT.SIGN, RED); words(g, 'ALL LOADS', 3.4, 2.05, 6.99, 0.26); words(g, 'STOP', 3.4, 1.55, 6.99, 0.36);
  return one(g);
}
// ---------------------------------------------------------------- town (faces +Z)
function townsign(): Model {
  const g = new Geo(); g.mat(MAT.TIMBER, TIMBER).box(-2, 1.35, -0.16, 0.2, 2.9, 0.2).box(2, 1.35, -0.16, 0.2, 2.9, 0.2);
  g.mat(MAT.SIGN, GREEN).box(0, 1.9, 0, 4.6, 1.5, 0.1).mat(MAT.SIGN, WHITE).box(0, 1.25, 0.055, 4.4, 0.04, 0.01).box(0, 2.58, 0.055, 4.4, 0.04, 0.01); words(g, 'KETTLE SIDING', 0, 1.95, 0.07, 0.42); words(g, 'POP 94', -1.2, 1.4, 0.07, 0.3);
  g.mat(MAT.SIGN, GRAIN); for (let i = 0; i < 3; i++) { const x = 0.9 + i * 0.5; g.box(x, 1.56, 0.07, 0.04, 0.5, 0.02); for (let k = 0; k < 3; k++) for (const s of [-1, 1]) g.box(x + s * 0.07, 1.62 + k * 0.09, 0.075, 0.1, 0.045, 0.02, { rz: s * 0.7 }); }
  g.mat(MAT.BLUESTONE, 0x6e6a62).box(0, 0.12, 0, 4.4, 0.4, 0.8); return one(g);
}
function memorial(): Model {
  const g = new Geo(), ST = 0xb9b3a4;
  g.mat(MAT.CONCRETE, 0x9c988e).box(0, 0.08, 0, 5.4, 0.3, 5.4).mat(MAT.CONCRETE, ST).box(0, 0.42, 0, 2.6, 0.4, 2.6, { bevel: 0.04 }).box(0, 0.78, 0, 1.9, 0.34, 1.9, { bevel: 0.04 }).box(0, 1.6, 0, 1.2, 1.35, 1.2, { bevel: 0.03 }).box(0, 2.34, 0, 1.4, 0.14, 1.4, { bevel: 0.03 }).box(0, 4.2, 0, 0.86, 3.6, 0.86, { taper: [0.62, 0.62] }).box(0, 6.2, 0, 0.53, 0.42, 0.53, { taper: [0.05, 0.05] });
  g.mat(MAT.SIGN, 0x3a372f).box(0, 1.62, 0.605, 0.95, 1.0, 0.02); g.mat(MAT.SIGN, 0xc9a24a); words(g, 'LEST WE', 0, 1.88, 0.62, 0.13); words(g, 'FORGET', 0, 1.68, 0.62, 0.13); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.box(s * 0.21, 1.55 - i * 0.1, 0.62, 0.32, 0.025, 0.005);   // names
  g.push(0, 0.62, 1.1, -0.5).mat(MAT.LEAF, 0x2f4a26); for (let i = 0; i < 8; i++) { const a = i * 0.785; g.sphere(Math.cos(a) * 0.26, Math.sin(a) * 0.26 + 0.2, 0, 0.12, 0.12, 0.07, 5, 3); if (i % 2) g.mat(MAT.SIGN, 0xb3261e).sphere(Math.cos(a) * 0.26, Math.sin(a) * 0.26 + 0.2, 0.08, 0.05, 0.05, 0.03, 5, 3).mat(MAT.LEAF, 0x2f4a26); } g.pop();
  g.mat(MAT.METAL, WHITE).cyl(2.3, 3.6, -2.2, 0.07, 0.04, 7.2, 'y', 7); g.mat(MAT.BLUESTONE, 0x66645f); for (const s of [-1, 1]) { g.box(s * 2.6, 0.4, 0, 0.3, 0.45, 5.4); g.box(s * 1.75, 0.4, 2.55, 1.5, 0.45, 0.3); } g.box(0, 0.4, -2.55, 5.4, 0.45, 0.3);
  return one(g);
}
/** The footpath outside the milk bar: pole sign, bench, ice chest, paper stand, A-board. */
function milkbar(): Model {
  const g = new Geo();
  g.push(-2.7, 0, 0).mat(MAT.METAL, WHITE).cyl(0, 1.9, 0, 0.06, 0.06, 3.9, 'y', 7).mat(MAT.SIGN, 0xf2ead2).box(0, 3.75, 0, 1.9, 1.25, 0.16, { bevel: 0.05 }).mat(MAT.SIGN, RED); for (const r of [0, Math.PI]) { g.push(0, 0, 0, 0, r); words(g, 'MILK', 0, 3.8, 0.085, 0.4); words(g, 'BAR', 0, 3.27, 0.085, 0.4); g.pop(); } g.pop();
  g.mat(MAT.TIMBER, 0x8a6b48).box(-0.9, 0.46, -0.6, 1.8, 0.06, 0.42).box(-0.9, 0.78, -0.84, 1.8, 0.32, 0.05).mat(MAT.METAL, STEEL).box(-1.6, 0.22, -0.62, 0.06, 0.46, 0.4).box(-0.2, 0.22, -0.62, 0.06, 0.46, 0.4);
  g.mat(MAT.PMETAL, WHITE).box(1.05, 0.5, -0.55, 1.4, 0.9, 0.7, { bevel: 0.05 }).mat(MAT.SIGN, 0x2f6ea3).box(1.05, 0.55, -0.19, 1.3, 0.3, 0.02).mat(MAT.GLASS, 0x33474f).box(1.05, 0.97, -0.55, 1.25, 0.05, 0.6);
  g.mat(MAT.METAL, STEEL).box(2.3, 0.5, -0.6, 0.5, 1, 0.35).mat(MAT.SIGN, WHITE).box(2.3, 0.62, -0.4, 0.42, 0.62, 0.02).mat(MAT.SIGN, BLACK); for (let i = 0; i < 3; i++) g.box(2.3, 0.8 - i * 0.12, -0.385, 0.34, 0.05, 0.01);
  g.mat(MAT.SIGN, 0xe3b727).box(3.2, 0.45, 0.2, 0.6, 0.9, 0.05, { rx: -0.2 }).box(3.2, 0.45, -0.1, 0.6, 0.9, 0.05, { rx: 0.2 }); return one(g);
}
function forsale(): Model {
  const g = new Geo(); g.mat(MAT.TIMBER, 0xd8d3c4).box(-0.75, 0.9, 0, 0.09, 1.9, 0.09).box(0.75, 0.9, 0, 0.09, 1.9, 0.09).mat(MAT.SIGN, WHITE).box(0, 1.35, 0.06, 1.8, 1.15, 0.04).mat(MAT.SIGN, 0x1f4c7c).box(0, 0.93, 0.085, 1.8, 0.3, 0.01).mat(MAT.SIGN, RED);
  words(g, 'FOR', 0, 1.6, 0.095, 0.27); words(g, 'SALE', 0, 1.18, 0.095, 0.32); return one(g);
}
/** Corner post with two blades, both readable from either side. */
function blades(): Model {
  const g = new Geo(); g.mat(MAT.METAL, GALV).cyl(0, 1.45, 0, 0.045, 0.045, 3.1, 'y', 7);
  for (const [t, y, r] of [['MAIN ST', 2.85, 0], ['SILO RD', 2.55, Math.PI / 2]] as [string, number, number][]) { g.push(0, y, 0, 0, r).mat(MAT.SIGN, GREEN).box(0.72, 0, 0, 1.4, 0.26, 0.04).mat(MAT.SIGN, WHITE); words(g, t, 0.72, -0.08, 0.025, 0.17); g.pop(); g.push(0, y, 0, 0, r + Math.PI); words(g, t, -0.72, -0.08, 0.025, 0.17); g.pop(); }
  return one(g);
}
// ---------------------------------------------------------------- paddock
/** Windmill, header tank and trough. */
function windmill(): Model {
  const g = new Geo(), H = 9; g.mat(MAT.METAL, GALV); const at = (sx: number, sz: number, y: number): V => { const k = 1.25 * (1 - y / (H + 1.2)); return [sx * k, y, sz * k]; };
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { rod(g, at(sx, sz, 0), at(sx, sz, H), 0.045, 4); for (const y of [2, 4.3, 6.4]) { const [nx, nz] = [-sz, sx]; rod(g, at(sx, sz, y), at(nx, nz, y), 0.025, 3); rod(g, at(sx, sz, y - 1.9), at(nx, nz, y), 0.018, 3); } }
  rod(g, [0, 0, 0], [0, H, 0], 0.03, 4); g.box(0, H + 0.1, 0, 0.35, 0.35, 0.7);
  for (let i = 0; i < 16; i++) g.push(0, H + 0.1, 0.55, 0, 0, i * Math.PI / 8).box(0, 0.95, 0, 0.36, 1.1, 0.02, { ry: 0.45, taper: [1.35, 1] }).pop();
  g.box(0, H + 0.1, -1.1, 0.05, 0.07, 1.8).mat(MAT.SIGN, 0xa9432f).box(0, H + 0.1, -2.3, 0.03, 0.85, 1.1);
  g.mat(MAT.CORRUGATED, 0xa9aeab).cyl(3.6, 1, -0.6, 1.5, 1.5, 2, 'y', 14).mat(MAT.CONCRETE, 0x9d998e).box(3.4, 0.28, 2.6, 3, 0.56, 0.8).mat(MAT.GLASS, 0x3d5a63).box(3.4, 0.55, 2.6, 2.8, 0.04, 0.6).mat(MAT.METAL, STEEL); rod(g, [3.6, 0.2, 0.9], [3.6, 0.5, 2.3], 0.04, 4); return one(g);
}
/** Variety trial: a field-day board and a peg at the head of each strip. Strips run away along -Z, 8 m apart. */
function trial(): Model {
  const g = new Geo(); g.mat(MAT.TIMBER, TIMBER).box(-1.3, 0.95, 1.5, 0.1, 2, 0.1).box(1.3, 0.95, 1.5, 0.1, 2, 0.1).mat(MAT.SIGN, WHITE).box(0, 1.45, 1.57, 3, 1.1, 0.05).mat(MAT.SIGN, GREEN); words(g, 'WHEAT TRIAL', 0, 1.62, 1.61, 0.26); words(g, 'KEEP OFF', 0, 1.1, 1.61, 0.26);
  for (let i = -3; i <= 3; i++) { g.mat(MAT.TIMBER, WHITE).box(i * 8, 0.55, 0, 0.07, 1.2, 0.07).mat(MAT.SIGN, [0xe3b727, WHITE, 0x7fb0c9][(i + 3) % 3]).box(i * 8, 1, 0.05, 0.62, 0.42, 0.03); } return one(g);
}
/** A gate somebody drove through and did not shut: strainer posts 9 m apart along X, one leaf swung back, the other flat on the ground. */
function gate(): Model {
  const g = new Geo(); g.mat(MAT.TIMBER, TIMBER).cyl(-4.6, 0.65, 0, 0.13, 0.12, 1.7, 'y', 8).cyl(4.6, 0.55, 0.15, 0.13, 0.12, 1.6, 'y', 8);
  const leaf = () => { g.mat(MAT.METAL, GALV); for (const y of [0.25, 1.2]) rod(g, [0, y, 0], [4.1, y, 0], 0.03, 5); for (const x of [0, 1.4, 2.8, 4.1]) rod(g, [x, 0.25, 0], [x, 1.2, 0], 0.025, 4); for (const y of [0.45, 0.65, 0.92]) rod(g, [0, y, 0], [4.1, y, 0], 0.012, 3); rod(g, [0, 0.25, 0], [2.8, 1.2, 0], 0.02, 4); };
  g.push(-4.45, 0, 0, 0, 1.25); leaf(); g.pop(); g.push(0.5, 0.1, 2.4, 1.52, 0.35); leaf(); g.pop(); return one(g);
}
export const models: Record<string, (r: () => number) => Model> = { harvest_header: header, harvest_chaser: chaser, harvest_fieldbin: fieldbin, harvest_auger: auger, harvest_bunker: bunker, harvest_weighbridge: weighbridge, harvest_townsign: townsign, harvest_memorial: memorial, harvest_milkbar: milkbar, harvest_forsale: forsale, harvest_blades: blades, harvest_windmill: windmill, harvest_trial: trial, harvest_gate: gate };

export function dress(m: MapData, r: Rng): void {
  const E = Math.PI / 2, W = -E, NORTH = Math.PI, SOUTH = 0;   // the way a model's +Z looks
  const hard = (s: number) => s === S.ASPHALT || s === S.BALLAST || s === S.WATER;
  /** Paint ground here and on the far side of the map, never over sealed road, rail or water. */
  const paint = (s: number, test: (x: number, z: number) => boolean, only = -1) => { for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) { const x = (cx + 0.5) * CELL, z = (cz + 0.5) * CELL, i = cellAt(x, z), was = m.surf[i]; if (!hard(was) && (only < 0 || was === only) && (test(x, z) || test(SIZE - x, SIZE - z))) m.surf[i] = s; } };
  const rect = (s: number, x0: number, z0: number, x1: number, z1: number, only = -1) => paint(s, (x, z) => x > x0 && x < x1 && z > z0 && z < z1, only);
  const inside = (x: number, z: number, pad: number) => m.buildings.some(b => { const [w, d] = extent(b); return Math.abs(x - b.x) < w / 2 + pad && Math.abs(z - b.z) < d / 2 + pad; });
  const circle = (x: number, z: number, pad: number) => m.points.some(p => p.circles.some(c => dist(x, z, c.x, c.z) < c.r + pad));
  const put = (k: string, x: number, z: number, a = 0, jig = 0) => { const px = x + (jig ? r.range(-jig, jig) : 0), pz = z + (jig ? r.range(-jig, jig) : 0); if (!inside(px, pz, 0.4) && !circle(px, pz, 1)) m.props.push({ k, x: px, z: pz, r: a + (jig ? r.range(-0.12, 0.12) : 0), s: 1 }); };
  const build = (kind: BuildingKind, x: number, z: number, rot: number) => { const k = KINDS[kind]; for (const [bx, bz, q] of [[x, z, rot], [SIZE - x, SIZE - z, (rot + 2) % 4]]) m.buildings.push({ x: bx, z: bz, w: k.w, d: k.d, h: k.h, rot: q, kind, seed: r.int(1e8) * 3 + 1 }); };   // seed never divisible by 3: no clothesline on the railway
  const scrub = (x: number, z: number, k: number, s: number) => { for (const [tx, tz] of [[x, z], [SIZE - x, SIZE - z]]) { const i = cellAt(tx, tz), sf = m.surf[i]; if (hard(sf) || sf === S.CONCRETE || inside(tx, tz, 2)) continue; m.trees.push({ x: tx, z: tz, k, s, r: r.range(0, 6.28) }); m.treeD[i] = Math.min(1, m.treeD[i] + (k === 4 ? 0.3 : 0.5)); } };

  // ---- the town the silos belong to: a milk bar corner, a short row of shops, four houses backing onto the line
  rect(S.CONCRETE, 328, 296, 344, 314); rect(S.CONCRETE, 388, 296, 412, 314); rect(S.GRASS, 412, 296, 436, 314); rect(S.LAWN, 436, 296, 472, 314); rect(S.LAWN, 328, 328, 344, 344);
  build('shop', 336, 303.6, 0); build('shop', 394, 303.6, 0); build('shop', 406, 303.6, 0); build('house', 446, 302.8, 0); build('house', 464, 302.8, 0);   // the lot at 412-436 is the vacant one
  for (const x of [446, 464]) for (const [x0, x1] of [[x - 8.6, x - 1.4], [x + 1.4, x + 8.6]]) m.fences.push({ k: 'picket', x0, z0: 311.8, x1, z1: 311.8 }, { k: 'picket', x0: SIZE - x1, z0: 328.2, x1: SIZE - x0, z1: 328.2 });
  put('harvest_milkbar', 337.2, 312.4, SOUTH); put('harvest_memorial', 336, 334, NORTH); put('harvest_blades', 328.6, 312.6, 0); put('harvest_blades', 311, 327.6, NORTH);
  put('harvest_forsale', 417, 312.8, SOUTH); put('harvest_forsale', 223, 327.2, NORTH); put('harvest_forsale', 400.4, 312.6, SOUTH); put('harvest_forsale', 571, 328.5, NORTH);
  put('harvest_townsign', 24, 311, W); put('harvest_townsign', 616, 329, E); put('harvest_townsign', 333, 116, NORTH); put('harvest_townsign', 307, 524, SOUTH);
  for (const [x, z] of [[388.6, 312.6], [411.6, 312.6], [251.8, 327.4], [310, 345], [342.6, 299]]) put('bin', x, z, z > 320 ? NORTH : SOUTH);
  put('car', 385.5, 306, SOUTH, 0.4); put('ute', 415, 304, NORTH, 0.3); put('car', 255, 334, NORTH, 0.3); put('caravan', 225.5, 337, SOUTH, 0.3); put('ute', 299, 331, E, 0.2); put('light', 325.8, 328.2, NORTH);
  for (const x of [434, 475]) scrub(x, 300, 1, 0.8);

  // ---- silo yard: bunkers, weighbridge, the queue. Its twin over the road is the machinery yard.
  rect(S.DIRT, 332, 242, 388, 268); paint(S.DIRT, (x, z) => x > 324 && x < 336 && z > 256 && z < 266);
  put('harvest_bunker', 347, 249, W); put('harvest_bunker', 374, 249, W); put('harvest_weighbridge', 345, 263, W);
  for (const x of [361.5, 371.5, 381.5]) put('truck', x, 263, W, 0.3);
  put('harvest_auger', 361.7, 254, 2.43); put('ute', 333.5, 257.5, NORTH, 0.3); put('harvest_fieldbin', 391, 262, NORTH); put('pallet', 391, 256.5, 0.3); put('pallet', 393, 257.4, 0.9);
  for (const x of [337, 352, 367, 382]) put('wagon', x, 292, E);
  for (const x of [262, 270, 278]) put('harvest_fieldbin', x, 377.5, NORTH, 0.3); put('harvest_auger', 286, 380, SOUTH, 0.3); put('harvest_header', 266, 389, E); put('container', 292, 394, E); put('container', 299, 394, E + 0.05); put('truck', 283, 391, E, 0.3); put('ute', 302, 381, W, 0.5); put('crate', 294, 390, 0.2); put('crate', 295.6, 390.4, 0.7); put('pallet', 290, 390, 0.4); put('harvest_chaser', 304, 387, NORTH); put('bin', 268, 356, SOUTH);

  // ---- two paddocks half stripped: a clean face, a header on it, a chaser running alongside, and wheel tracks round the headland
  rect(S.GRASS, 468, 96, 520, 236, S.CROP); rect(S.GRASS, 456, 96, 468, 160, S.CROP); rect(S.DIRT, 360, 232, 468, 236, S.CROP); rect(S.DIRT, 360, 96, 364, 236, S.CROP);
  put('harvest_header', 462, 155.5, SOUTH); put('harvest_chaser', 469.7, 159.6, SOUTH); put('harvest_header', 178, 484.5, NORTH); put('harvest_chaser', 170.3, 480.4, NORTH);
  for (const [x, z, a] of [[502, 226, E], [509, 226, E], [138, 414, W], [131, 414, W]]) put('harvest_fieldbin', x, z, a, 0.4);
  put('truck', 488, 227, E, 0.4); put('truck', 152, 413, W, 0.4); put('ute', 494, 220, 0.6); put('ute', 146, 420, 3.7); put('harvest_auger', 495.5, 230.5, W); put('harvest_auger', 144.5, 409.5, E);

  // ---- variety trial by the west road, plots you can read from the air
  paint(S.CROP, (x, z) => x > 24 && x < 80 && z > 352 && z < 376 && Math.floor((x - 24) / CELL) % 2 === 0); put('harvest_trial', 50, 350.5, NORTH); put('harvest_trial', 590, 286.5, SOUTH);
  put('ute', 36, 344, E, 0.5); put('car', 45, 344.4, E, 0.5); put('canopy', 60, 343, 0);

  // ---- farm dams, scooped level so the water sits
  for (const [x, z] of [[40, 262], [SIZE - 40, SIZE - 262]]) {
    const y = heightAt(m.h, x, z) - 0.5; for (let i = 0; i < m.h.length; i++) { const d = dist((i % (N + 1)) * CELL, Math.floor(i / (N + 1)) * CELL, x, z), k = smooth(22, 10, d); if (k > 0) m.h[i] += clamp((y - m.h[i]) * k, -2.3, 2.3); }
  }
  paint(S.DIRT, (x, z) => dist(x, z, 40, 262) < 13); paint(S.WATER, (x, z) => dist(x, z, 40, 262) < 8.5);
  put('harvest_windmill', 58, 256, SOUTH); put('harvest_windmill', 582, 384, NORTH);

  // ---- fences: cut where a road, the line, a yard or a wall is, and where somebody could not wait for the gate
  const gaps: [number, number][] = [[270, 118], [540, 118], [494, 252], [292, 252]], breaks: [number, number][] = [...gaps, ...gaps.map(([x, z]): [number, number] => [SIZE - x, SIZE - z])];
  for (const [x, z] of gaps) paint(S.DIRT, (px, pz) => Math.abs(px - x) < 2.1 && Math.abs(pz - z) < 13);
  const open = (x: number, z: number) => { const s = m.surf[cellAt(x, z)]; return hard(s) || s === S.CONCRETE || (s === S.DIRT && !breaks.some(b => dist(x, z, b[0], b[1]) < 14)) || inside(x, z, 1.5) || breaks.some(b => Math.abs(z - b[1]) < 1 && Math.abs(x - b[0]) < 4.6); };
  const old = m.fences; m.fences = [];
  for (const f of old) {
    if (f.k !== 'wire') { m.fences.push(f); continue; }
    const L = dist(f.x0, f.z0, f.x1, f.z1), n = Math.round(L), P = (i: number): [number, number] => [f.x0 + (f.x1 - f.x0) * i / n, f.z0 + (f.z1 - f.z0) * i / n]; let a = -1;
    for (let i = 0; i <= n + 1; i++) { const shut = i <= n && !open(...P(i)); if (shut && a < 0) a = i; if (!shut && a >= 0) { if (i - 1 - a >= 4) { const [x0, z0] = P(a), [x1, z1] = P(i - 1); m.fences.push({ k: 'wire', x0, z0, x1, z1 }); } a = -1; } }
  }
  for (const [x, z] of breaks) put('harvest_gate', x, z, z < 320 ? SOUTH : NORTH);
  for (const z of [118, 252]) { put('harvest_gate', 120, z, SOUTH); put('harvest_gate', 520, SIZE - z, NORTH); }

  // ---- people: the contract crew's camp, both farmyards, what gets left beside a shed
  put('caravan', 494, 60, 0.2); put('caravan', 502, 64, -0.3); put('canopy', 498, 71, 0.1); put('ute', 489, 70, 1.1); put('car', 507, 72, 2.4); put('bin', 491.5, 64, 0.4);
  put('caravan', 146, 580, 3.3); put('canopy', 142, 571, 0); put('ute', 150, 568, 4.2); put('truck', 196, 580, E); put('crate', 188, 583, 0.4);
  put('harvest_fieldbin', 146, 368, E); put('harvest_fieldbin', 146, 375, E); put('truck', 107, 372, SOUTH, 0.4); put('pallet', 142, 380.5, 0.2); put('pallet', 110, 383, 0.8); put('crate', 112, 365, 0.5); put('stump', 105, 356, 0); put('ute', 80, 350, SOUTH, 0.4); put('bin', 144.5, 356, 0);
  put('truck', 494, 268, NORTH, 0.4); put('container', 494, 280, SOUTH); put('pallet', 497, 286.5, 0.4); put('crate', 516, 338, 0.3); put('harvest_fieldbin', 548, 371, W); put('car', 548, 379, W, 0.4); put('ute', 484, 347, SOUTH, 0.4); put('pallet', 486, 339, 1); put('container', 500, 359, E); put('stump', 568, 362, 0);
  put('caravan', 230, 154, 0.4); put('ute', 252, 150, 0.1); put('truck', 256, 134, SOUTH, 0.4); put('ute', 411, 478, 3.2); put('truck', 384, 506, NORTH, 0.4); put('crate', 387, 494, 0.3); put('harvest_fieldbin', 232, 118, E); put('harvest_fieldbin', 408, 520, W);
  for (let i = 0; i < 7; i++) { put('bale', 256 + (i % 4) * 1.7, 118 + (i >> 2) * 2.2, 0); put('bale', 384 - (i % 4) * 1.7, 526 - (i >> 2) * 2.2, 0); }

  // ---- mallee along the rail reserve, the bit nobody ever cleared
  for (let i = 0; i < 9; i++) { scrub(12 + i * 5 + r.range(-1.5, 1.5), 302 + r.range(-3, 3), 4, r.range(1, 1.5)); scrub(470 + i * 7 + r.range(-2, 2), 302 + r.range(-3, 3), 4, r.range(1, 1.4)); }
}
