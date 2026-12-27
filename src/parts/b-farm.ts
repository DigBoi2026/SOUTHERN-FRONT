// Farm buildings: grain silos, shearing shed, elevated water tank. Also the rubble mounds every flattened building leaves behind.
import { Geo, MAT, type BuildingModel, type Rand } from '../render/kit';

type V = [number, number, number];
type Win = [number, number, number, number];
type Size = { w: number; d: number; h: number };
const PI = Math.PI, FRONT = 0, BACK = PI, EAST = PI / 2, WEST = -PI / 2;

const pick = <T>(r: Rand, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
/** Multiply an sRGB hex colour by k. */
const shade = (hex: number, k: number): number => {
  const f = (s: number) => Math.max(0, Math.min(255, Math.round(((hex >> s) & 255) * k)));
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
/** Box from corner to corner. */
const bx = (g: Geo, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
  g.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
/** Square bar between two points, open ended (8 triangles) unless capped. */
function bar(g: Geo, a: V, b: V, t = 0.06, t2 = t, caps = false) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(dy / L), Math.atan2(dx, dz), 0);
  if (caps) g.box(0, 0, 0, t, t2, L);
  else {
    const x = t / 2, y = t2 / 2, z = L / 2;
    g.quad([x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]).quad([-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]);
    g.quad([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]).quad([-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]);
  }
  g.pop();
}
/** Four-walled hollow box with 0.25 m walls. */
function shell(g: Geo, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, t = 0.25) {
  bx(g, x0, x1, y0, y1, z1 - t, z1); bx(g, x0, x1, y0, y1, z0, z0 + t);
  bx(g, x0, x0 + t, y0, y1, z0 + t, z1 - t); bx(g, x1 - t, x1, y0, y1, z0 + t, z1 - t);
}
/** Point on an upright cylinder; angle 0 faces +Z and grows towards +X. */
const on = (cx: number, cz: number, r: number, a: number, y: number): V => [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r];
/** Open tube. across = true turns the uv so corrugations run around it, the way tank iron is rolled. */
function tube(g: Geo, cx: number, cz: number, r0: number, r1: number, y0: number, y1: number, seg: number, inward = false, across = false) {
  const s = inward ? -1 : 1;
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * PI * 2, b = ((i + 1) / seg) * PI * 2;
    const na: V = [Math.sin(a) * s, 0, Math.cos(a) * s], nb: V = [Math.sin(b) * s, 0, Math.cos(b) * s];
    const uv = (t: number, y: number): [number, number] => across ? [y, t * r0] : [t * r0, y];
    const A = on(cx, cz, r0, a, y0), B = on(cx, cz, r0, b, y0), C = on(cx, cz, r1, b, y1), D = on(cx, cz, r1, a, y1);
    if (inward) g.tri(A, C, B, na, nb, nb, uv(a, y0), uv(b, y1), uv(b, y0)).tri(A, D, C, na, na, nb, uv(a, y0), uv(a, y1), uv(b, y1));
    else g.tri(A, B, C, na, nb, nb, uv(a, y0), uv(b, y0), uv(b, y1)).tri(A, C, D, na, nb, na, uv(a, y0), uv(b, y1), uv(a, y1));
  }
}
/** Paint that follows a cylinder between lo(t) and hi(t), t running 0..1 from angle a0 to a1. */
function decal(g: Geo, cx: number, cz: number, r: number, a0: number, a1: number, n: number, lo: (t: number) => number, hi: (t: number) => number) {
  for (let i = 0; i < n; i++) {
    const t = i / n, u = (i + 1) / n, a = a0 + (a1 - a0) * t, b = a0 + (a1 - a0) * u;
    g.quad(on(cx, cz, r, a, lo(t)), on(cx, cz, r, b, lo(u)), on(cx, cz, r, b, hi(u)), on(cx, cz, r, a, hi(t)));
  }
}
/** Framed window, pane 3 cm proud, plus its firing position. (x, z) is on the wall face, yaw points outward, y is the sill. */
function pane(g: Geo, wins: Win[], x: number, y: number, z: number, yaw: number, w: number, h: number, frame: number, fire = true) {
  g.push(x, y, z, 0, yaw).mat(MAT.WINDOW, 0x5b6a70).box(0, h / 2, 0, w, h, 0.06);
  g.mat(MAT.PMETAL, frame).box(0, -0.05, 0.05, w + 0.2, 0.1, 0.16).box(0, h + 0.05, 0.03, w + 0.2, 0.1, 0.12);
  g.box(-w / 2 - 0.05, h / 2, 0.03, 0.1, h, 0.12).box(w / 2 + 0.05, h / 2, 0.03, 0.1, h, 0.12).pop();
  if (fire) wins.push([x, y, z, yaw]);
}
function ladder(g: Geo, x: number, z: number, y0: number, y1: number, yaw: number, cage: boolean) {
  g.push(x, 0, z, 0, yaw).mat(MAT.PMETAL, 0x8a8d88);
  bar(g, [-0.22, y0, 0.2], [-0.22, y1 + 1, 0.2], 0.06); bar(g, [0.22, y0, 0.2], [0.22, y1 + 1, 0.2], 0.06);
  for (let y = y0 + 0.4; y < y1; y += 0.6) g.quad([-0.2, y - 0.025, 0.22], [0.2, y - 0.025, 0.22], [0.2, y + 0.025, 0.22], [-0.2, y + 0.025, 0.22]);
  if (cage) {
    for (let y = y0 + 2.6; y <= y1 + 0.9; y += 2.4) { bar(g, [-0.36, y, 0.2], [-0.3, y, 0.85], 0.05); bar(g, [-0.3, y, 0.85], [0.3, y, 0.85], 0.05); bar(g, [0.3, y, 0.85], [0.36, y, 0.2], 0.05); }
    for (const X of [-0.3, 0, 0.3]) bar(g, [X, y0 + 2.6, 0.87], [X, y1 + 0.9, 0.87], 0.05);
  }
  g.pop();
}

// ------------------------------------------------------------------------------------------------ grain silos
function silo({ w, d, h }: Size, r: Rand): BuildingModel {
  const g = new Geo(), wins: Win[] = [];
  const n = r() < 0.5 ? 4 : 3, f = r() < 0.5 ? 1 : -1;           // f = -1 puts the elevator tower at the other end
  const X0 = -w / 2, Z0 = -d / 2, Z1 = d / 2, TW = 4.4;
  const R = Math.min((w - TW - 0.25) / (2 * n), n === 4 ? 2.68 : 3.3), zc = Z0 + R + 0.12, top = h - 6.7;
  const con = pick(r, [0xb9b4a6, 0xc2bba8, 0xaeaba1]), iron = pick(r, [0x9da3a2, 0xa8a698, 0x8f9896]), trim = pick(r, [0x4f6b5a, 0x7a3b2c, 0x5d6b78]);
  const mural = r() < 0.62, full = 0.25 + r() * 0.6;
  const cx = (i: number) => f * (X0 + TW + 0.1 + R + i * ((w - TW - 0.2 - 2 * R) / (n - 1)));
  const FX = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => bx(g, f * x0, f * x1, y0, y1, z0, z1);
  const side = (yaw: number) => f * yaw;

  // plinth and foundation
  g.mat(MAT.CONCRETE, shade(con, 0.78)); FX(X0, -X0, -1, 0.14, Z0, Z1);
  g.mat(MAT.INTERIOR, 0x8d8778); FX(X0 + 0.2, -X0 - 0.2, 0.14, 0.18, Z0 + 0.2, zc + R - 0.3);

  // The cylinders. The front may carry a mural that runs across all of them: paddocks, ranges and, over the last silo, rain.
  const SEG = n === 4 ? 20 : 24, hill = (x: number, a: number, p: number) => Math.sin(x * 0.31 + p) * a + Math.sin(x * 0.73 + p * 2.1) * a * 0.45;
  const ph = r() * 6, plain = [0, 1, 2, 3, 4].map(() => 0.965 + r() * 0.06);
  const paint = [0x8a6a2e, 0xc99a3f, 0x9c5a38, 0x5e7078, 0xdcb98a, 0x9fb6ba];
  const levels = (x: number, art: boolean) => art
    ? [0, 3.4, 5 + hill(x, 0.35, ph), 7.4 + hill(x, 0.55, ph + 2), 9 + hill(x, 0.7, ph + 4), 11 + hill(x, 1, ph + 5), 13.4 + hill(x, 0.3, ph), top - 0.7, top]
    : [0, 0.9, 4.3, 7.7, 11.1, 14.4, top];
  for (let i = 0; i < n; i++) {
    const c = cx(i);
    for (let s = 0; s < SEG; s++) {
      const a = (s / SEG) * PI * 2, b = ((s + 1) / SEG) * PI * 2, art = mural && (s < SEG / 4 || s >= SEG * 0.75);
      const la = levels(c + Math.sin(a) * R, art), lb = levels(c + Math.sin(b) * R, art), na: V = [Math.sin(a), 0, Math.cos(a)], nb: V = [Math.sin(b), 0, Math.cos(b)];
      for (let j = 0; j < la.length - 1; j++) {
        const edge = j === 0 || j === la.length - 2;
        g.mat(MAT.CONCRETE, art && !edge ? paint[j - 1] : j === 0 && !art ? shade(con, 0.7) : shade(con, plain[j % 5]));
        const A = on(c, zc, R, a, la[j]), B = on(c, zc, R, b, lb[j]), C = on(c, zc, R, b, lb[j + 1]), D = on(c, zc, R, a, la[j + 1]);
        g.tri(A, B, C, na, nb, nb, [a * R, la[j]], [b * R, lb[j]], [b * R, lb[j + 1]]).tri(A, C, D, na, nb, na, [a * R, la[j]], [b * R, lb[j + 1]], [a * R, la[j + 1]]);
      }
    }
    g.mat(MAT.INTERIOR, 0x9b9484); tube(g, c, zc, R - 0.25, R - 0.25, 0.14, top, 12, true);
    // grain, for anyone who opens one up
    const gy = 0.6 + (top - 3) * full * (0.6 + r() * 0.4);
    g.mat(MAT.RENDER, 0xc9973f); g.cyl(c, gy + 0.55, zc, R - 0.28, 0, 1.1, 'y', 12, false); tube(g, c, zc, R - 0.28, R - 0.28, 0.2, gy, 12);
    g.mat(MAT.CONCRETE, shade(con, 0.95)).cyl(c, top + 0.14, zc, R + 0.1, R + 0.1, 0.36, 'y', SEG);
    if (!mural) {                                                  // rain and dust stains under the slab, and a bin number
      g.mat(MAT.CONCRETE, shade(con, 0.76));
      for (let k = 0; k < 5; k++) { const a = r() * PI * 2, L = 1.5 + r() * 5; decal(g, c, zc, R + 0.05, a, a + 0.05 + r() * 0.07, 1, t => top - L * (0.8 + t * 0.2), () => top - 0.05); }
    }
  }
  for (let i = 1; i < n; i++) { const m = (cx(i) + cx(i - 1)) / 2, gap = Math.abs(cx(i) - cx(i - 1)) - 2 * R; g.mat(MAT.CONCRETE, shade(con, 0.82)).box(m, top / 2, zc, gap + 0.5, top, 2.2); }   // the narrow star bins between cylinders
  if (mural) {
    const rr = R + 0.05, last = cx(f > 0 ? n - 1 : 0), first = cx(f > 0 ? 0 : n - 1), mid = cx(1);
    g.mat(MAT.CONCRETE, 0xe9d9a8);                                 // low sun
    const disc = (t: number) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * R * 0.42; decal(g, mid, zc, rr, -0.42, 0.42, 10, t => 13.4 - disc(t), t => 13.4 + disc(t));
    g.mat(MAT.CONCRETE, 0x56636d);                                 // the cloud everybody is watching
    decal(g, last, zc, rr, -1.25, 1.25, 10, t => 14 - Math.sin(t * PI) * 0.3, t => 14 + Math.sin(t * PI) * (1.3 + 0.6 * Math.sin(t * 9)));
    g.mat(MAT.CONCRETE, 0x7f909a);
    for (let k = 0; k < 9; k++) { const a = -0.95 + k * 0.22; decal(g, last, zc, rr, a, a + 0.05, 1, t => 9.6 + (k % 3) * 0.5 + t * 0.1, () => 13.75); }
    for (const [a, y, s] of [[-0.55, 4.2, 1], [0, 4, 1.25], [0.55, 4.2, 0.95]] as const) {   // three heads of wheat, two storeys tall
      g.mat(MAT.CONCRETE, 0xd9b560); decal(g, first, zc, rr, a - 0.025, a + 0.025, 1, () => y, () => y + 4.2 * s);
      for (let k = 0; k < 7; k++) for (const q of [-1, 1]) {
        const yy = y + (3.9 + k * 0.52) * s, e = a + q * 0.02, o = a + q * 0.17 * (1 - k * 0.06);
        g.mat(MAT.CONCRETE, k % 2 ? 0xf0cf7c : 0xe3bb5e);
        if (q > 0) decal(g, first, zc, rr + 0.02, e, o, 1, t => yy + t * 0.4 * s, t => yy + (0.42 + t * 0.32) * s); else decal(g, first, zc, rr + 0.02, o, e, 1, t => yy + (1 - t) * 0.4 * s, t => yy + (0.74 - t * 0.32) * s);
      }
    }
  }

  // elevator tower and head house
  const tx0 = X0, tx1 = X0 + TW, tz0 = Z0, tz1 = Math.min(Z1, Z0 + 6.2), ty = h - 4.3;
  g.mat(MAT.CONCRETE, shade(con, 0.97));
  { const a = f * tx0, b = f * tx1; shell(g, Math.min(a, b), Math.max(a, b), 0, ty, tz0, tz1); }
  g.mat(MAT.INTERIOR, 0x9a9384); for (let y = 4.6; y < ty; y += 4.9) FX(tx0 + 0.25, tx1 - 0.25, y, y + 0.2, tz0 + 0.25, tz1 - 0.25);
  g.mat(MAT.CONCRETE, shade(con, 0.84)); for (const y of [4.7, 9.6, 14.5]) FX(tx0 - 0.05, tx1 + 0.02, y, y + 0.16, tz0 - 0.05, tz1 + 0.05);
  const hx0 = tx0 - 0.3, hx1 = tx1 + 0.3, hz0 = tz0 - 0.3, hz1 = tz1 + 0.3, he = h - 1.25, hm = (hz0 + hz1) / 2;
  g.mat(MAT.CORRUGATED, iron);
  { const a = f * hx0, b = f * hx1; shell(g, Math.min(a, b), Math.max(a, b), ty, he, hz0, hz1); }
  g.profile([[hz0, he], [hz1, he], [hm, h - 0.15]], f * (hx0 + hx1) / 2, hx1 - hx0 - 0.02);
  const pitch = Math.atan2(h - 0.15 - he, hz1 - hm), sl = Math.hypot(h - 0.15 - he, hz1 - hm) + 0.3;
  g.mat(MAT.CORRUGATED, shade(iron, 0.86));
  for (const s of [1, -1]) g.push(f * (hx0 + hx1) / 2, (h + he) / 2 - 0.06, hm + s * (hz1 - hm) / 2, s * pitch).box(0, 0, s * 0.08, hx1 - hx0 + 0.5, 0.08, sl).pop();
  g.mat(MAT.INTERIOR, 0x8a7a60); FX(hx0 + 0.25, hx1 - 0.25, ty, ty + 0.15, hz0 + 0.25, hz1 - 0.25);
  const tcx = f * (tx0 + tx1) / 2;
  pane(g, wins, tcx, ty + 1.05, hz1, FRONT, 2.2, 0.95, trim); pane(g, wins, tcx, ty + 1.05, hz0, BACK, 2.2, 0.95, trim);
  pane(g, wins, f * hx0, ty + 1.05, hm, side(WEST), 2.4, 0.95, trim); pane(g, wins, f * hx1, ty + 1.05, hm + 2.1, side(EAST), 0.9, 0.95, trim, false);
  for (const y of [6.2, 11.1]) { pane(g, wins, tcx, y, tz1, FRONT, 0.9, 1.3, trim); pane(g, wins, tcx, y, tz0, BACK, 0.9, 1.3, trim, y < 8); pane(g, wins, f * tx0, y, hm, side(WEST), 0.9, 1.3, trim, y < 8); }
  g.mat(MAT.PMETAL, trim); FX(tx0 + 0.9, tx1 - 0.9, 0.14, 3.1, tz1, tz1 + 0.07);              // roller door and its hood
  g.mat(MAT.PMETAL, shade(trim, 0.7)); for (let k = 1; k < 5; k++) FX(tx0 + 0.9, tx1 - 0.9, 0.14 + k * 0.6, 0.18 + k * 0.6, tz1 + 0.07, tz1 + 0.1);
  g.mat(MAT.CORRUGATED, iron); FX(tx0 + 0.6, tx1 - 0.6, 3.15, 3.5, tz1, tz1 + 0.35);

  // gallery along the top of the bins, with a handrail around the slabs
  const gx0 = tx1 - 0.05, gx1 = f * cx(n - 1) + R * 0.55, gy0 = top + 0.32, gy1 = gy0 + 2.35, gz = 1.35;
  g.mat(MAT.CORRUGATED, shade(iron, 0.95)); { const a = f * gx0, b = f * gx1; shell(g, Math.min(a, b), Math.max(a, b), gy0, gy1, zc - gz, zc + gz, 0.2); }
  g.profile([[zc - gz, gy1], [zc + gz, gy1], [zc, gy1 + 0.7]], f * (gx0 + gx1) / 2, gx1 - gx0 - 0.02);
  g.mat(MAT.CORRUGATED, shade(iron, 0.82));
  for (const s of [1, -1]) g.push(f * (gx0 + gx1) / 2, gy1 + 0.37, zc + s * gz / 2, s * Math.atan2(0.7, gz)).box(0, 0, s * 0.08, gx1 - gx0 + 0.3, 0.07, 1.75).pop();
  for (let i = 0; i < n; i++) { const x = cx(i); pane(g, wins, x, gy0 + 1, zc + gz, FRONT, 1.5, 0.8, trim, i > 0); pane(g, wins, x, gy0 + 1, zc - gz, BACK, 1.5, 0.8, trim, i === n - 1); }
  pane(g, wins, f * gx1, gy0 + 1, zc, side(EAST), 1, 0.8, trim);
  g.mat(MAT.PMETAL, 0xb59a3a); const RS = n === 4 ? 4 : 5;
  for (let i = 0; i < n; i++) for (const s of [0, PI]) for (let k = 0; k < RS; k++) {
    const a = s - 1.12 + (k * 2.24) / RS, b = a + 2.24 / RS, q = R - 0.05;
    bar(g, on(cx(i), zc, q, a, gy0 + 1.05), on(cx(i), zc, q, b, gy0 + 1.05), 0.06); if (n === 3 || s === 0) bar(g, on(cx(i), zc, q, a, gy0 + 0.55), on(cx(i), zc, q, b, gy0 + 0.55), 0.045);
    bar(g, on(cx(i), zc, q, a, gy0), on(cx(i), zc, q, a, gy0 + 1.05), 0.055); if (k === RS - 1) bar(g, on(cx(i), zc, q, b, gy0), on(cx(i), zc, q, b, gy0 + 1.05), 0.055);
  }
  ladder(g, cx(n - 1), zc - R - 0.02, 0.3, top + 0.3, BACK, true);
  // bucket-elevator legs up the outside, dust cyclone, whip aerial
  g.mat(MAT.PMETAL, shade(iron, 0.9)); for (const z of [tz1 - 1.1, tz1 - 1.75]) FX(tx0 - 0.42, tx0 - 0.02, 0.14, ty + 0.1, z, z + 0.42);
  g.mat(MAT.PMETAL, iron).cyl(f * (tx1 + 0.75), ty - 0.7, tz1 - 0.35, 0.16, 0.62, 1.5, 'y', 10).cyl(f * (tx1 + 0.75), ty + 0.45, tz1 - 0.35, 0.62, 0.62, 0.8, 'y', 10);
  bar(g, [f * (tx1 - 0.1), ty + 0.5, tz1 - 0.35], [f * (tx1 + 0.75), ty + 0.5, tz1 - 0.35], 0.4);

  // receival bay: weighbridge deck, canopy, loading spout, and the hut where the dockets get written
  const zf = zc + R, dk = Z1 + 0.9, bay0 = tx1 + 0.3, hut = 2.5, bay1 = -X0 - hut - 0.5;
  g.mat(MAT.CONCRETE, shade(con, 0.7)); FX(bay0 - 0.2, bay1 + 0.1, -0.5, 0.2, zf - 0.6, dk);
  g.mat(MAT.PMETAL, 0x5c5f5c); FX(bay0 + 0.9, bay1 - 0.9, 0.2, 0.28, zf + 0.15, dk - 0.1);
  g.mat(MAT.PMETAL, 0x3a3c3a); for (let k = 0; k < 7; k++) { const x = bay0 + 1.6 + k * 0.35; FX(x, x + 0.12, 0.28, 0.31, zf + 0.3, dk - 0.25); }   // grain grid
  const cz1 = Z1 + 1, cy1 = 4.7, cy0 = 5.35, ca = Math.atan2(cy0 - cy1, cz1 - zf), c0 = bay0 - 0.1, c1 = Math.min(bay1, bay0 + 9.6);
  for (let k = 0; k < 6; k++) { const a = c0 + ((c1 - c0) * k) / 6, b = c0 + ((c1 - c0) * (k + 1)) / 6; g.mat(MAT.CORRUGATED, shade(iron, 0.8 + r() * 0.25)).push(f * (a + b) / 2, (cy0 + cy1) / 2, (zf + cz1) / 2 - 0.35, ca).box(0, 0, 0, b - a + 0.02, 0.07, (cz1 - zf) / Math.cos(ca) + 0.8).pop(); }
  g.mat(MAT.METAL, 0x6b6d69);
  for (const x of [c0 + 0.4, (c0 + c1) / 2, c1 - 0.4]) { bar(g, [f * x, 0.1, Z1 - 0.1], [f * x, cy1 + 0.08, Z1 - 0.1], 0.18); bar(g, [f * x, cy1 - 0.02, cz1 - 0.1], [f * x, cy0 - 0.1, zf - 0.3], 0.1, 0.2); }
  g.mat(MAT.PMETAL, shade(iron, 0.85)); bar(g, [f * (tx1 - 0.6), 12.6, tz1 - 0.1], [f * (tx1 + 0.4), 5.4, (zf + Z1) / 2 + 0.3], 0.38); bar(g, [f * (tx1 + 0.4), 5.5, (zf + Z1) / 2 + 0.3], [f * (tx1 + 0.4), 3.6, (zf + Z1) / 2 + 0.3], 0.3);
  const ux0 = -X0 - hut, uz0 = Math.max(zf - 0.55, Z1 - 2.3), uz1 = Z1 - 0.02, uy = 0.55, um = f * (ux0 - X0) / 2;
  g.mat(MAT.WEATHERBOARD, pick(r, [0xd8d0b8, 0xc4cdbb, 0xcfc3a4])); { const a = f * ux0, b = f * -X0; shell(g, Math.min(a, b), Math.max(a, b), 0.14, 3, uz0, uz1, 0.14); }
  g.mat(MAT.INTERIOR, 0x8a7455); FX(ux0 + 0.14, -X0 - 0.14, 0.14, uy, uz0 + 0.14, uz1 - 0.14); FX(ux0 + 0.2, -X0 - 0.2, 1.25, 1.32, uz1 - 0.7, uz1 - 0.16);
  g.mat(MAT.CORRUGATED, shade(iron, 0.9)).push(um, 3.15, (uz0 + uz1) / 2 + 0.2, 0.12).box(0, 0, 0, hut + 0.35, 0.07, uz1 - uz0 + 0.7).pop();
  pane(g, wins, um, 1.45, uz1, FRONT, 1.5, 0.95, trim); pane(g, wins, f * -X0, 1.45, (uz0 + uz1) / 2, side(EAST), 0.9, 0.95, trim);
  g.mat(MAT.TIMBER, shade(trim, 1.1)); FX(ux0 - 0.05, ux0, 0.4, 2.45, uz1 - 1.25, uz1 - 0.35); g.mat(MAT.CONCRETE, shade(con, 0.8)); FX(ux0 - 0.45, ux0, 0.14, 0.36, uz1 - 1.35, uz1 - 0.25);
  g.mat(MAT.SIGN, 0xe8e4d6); FX(ux0 + 0.35, -X0 - 0.35, 2.6, 2.92, uz1, uz1 + 0.05); g.mat(MAT.SIGN, 0x2d3a34); FX(ux0 + 0.55, -X0 - 0.55, 2.7, 2.82, uz1 + 0.05, uz1 + 0.065);
  return { geo: g, windows: wins };
}

// ------------------------------------------------------------------------------------------------ shearing shed
function barn({ w, d, h }: Size, r: Rand): BuildingModel {
  const g = new Geo(), wins: Win[] = [], X = w / 2, Z0 = -d / 2 + 0.15, Z1 = d / 2 - 0.2, ZM = Z0 + 8.9;    // ZM: line between the shed and the lean-to
  const fl = 1.15, ev = h - 2.85, rz = (Z0 + ZM) / 2, ry = h - 0.32, T = 0.25;
  const iron = pick(r, [0x9c9f99, 0xa49a88, 0x8d9693]), rust = [0x86583f, 0x916650, 0x7a5442], wood = pick(r, [0x7d6a50, 0x857660, 0x6c5a45]), trim = pick(r, [0x7a2f25, 0x4a6152, 0xb8b09a]);
  const sheet = () => { const q = r(); return q < 0.13 ? pick(r, rust) : q < 0.33 ? 0x9a8672 : shade(iron, 0.92 + r() * 0.14); };
  const open = r() < 0.5 ? 1 : -1, rampLen = 5.4, bx0 = X - 9;                                  // open end of the lean-to: loading platform and ramp
  const F = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => bx(g, open * x0, open * x1, y0, y1, z0, z1);

  // stumps, bearers, floor
  g.mat(MAT.TIMBER, shade(wood, 0.75));
  for (let i = 0; i < 8; i++) for (const z of [Z0 + 0.25, rz - 1.6, rz + 1.6, ZM - 0.2]) bar(g, [-X + 0.3 + (i * (w - 0.6)) / 7, -1, z], [-X + 0.3 + (i * (w - 0.6)) / 7, fl - 0.3, z], 0.28);
  for (let i = 0; i < 6; i++) { const x = -X + 0.3 + i * 2.45; bar(g, [open * x, -1, Z1 - 0.15], [open * x, fl - 0.3, Z1 - 0.15], 0.26); }
  for (const z of [Z0 + 0.25, rz - 1.6, rz + 1.6, ZM - 0.2]) g.box(0, fl - 0.24, z, w - 0.1, 0.2, 0.16);
  g.mat(MAT.INTERIOR, 0x8f7c5e).box(0, fl - 0.07, rz, w - 0.05, 0.14, ZM - Z0 - 0.05);
  F(-X, bx0 + 3.4, fl - 0.14, fl, ZM - 0.05, Z1);
  g.mat(MAT.TIMBER, shade(wood, 0.85)); for (const z of [Z0 + 0.06, Z1 - 0.02]) for (let i = 0; i < 9; i++) { const x = -X + 0.4 + i * 1.5; if (z < 0 || x < bx0 + 2) F(x, x + 0.95, 0.12 + r() * 0.1, 0.3 + r() * 0.05, z - 0.03, z + 0.03); }   // odd boards nailed along the subfloor

  // walls, sheet by sheet
  const run = (z0: number, z1: number, a: number, b: number, y1: number) => { const n = Math.max(1, Math.round((b - a) / 2)); for (let i = 0; i < n; i++) { g.mat(MAT.CORRUGATED, sheet()); F(a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n, fl - 0.3, y1, z0, z1); } };
  run(Z0, Z0 + T, -X, X, ev); run(ZM - T, ZM, -X, X, ev + 0.02);
  for (const s of [-1, 1]) {
    g.mat(MAT.CORRUGATED, s * open > 0 ? 0x988570 : shade(iron, 0.95)).profile([[Z0 + T, fl - 0.3], [ZM - T, fl - 0.3], [ZM - T, ev], [rz, ry - 0.08], [Z0 + T, ev]], s * (X - T / 2), T);
    g.mat(MAT.PMETAL, trim); bar(g, [s * (X + 0.33), ev - 0.12, Z0 - 0.3], [s * (X + 0.33), ry + 0.02, rz], 0.06, 0.24); bar(g, [s * (X + 0.33), ry + 0.02, rz], [s * (X + 0.33), ev - 0.12, ZM + 0.3], 0.06, 0.24);
    g.mat(MAT.INTERIOR, 0x2e2822).box(s * X, ry - 1.05, rz, 0.05, 0.7, 0.9); g.mat(MAT.TIMBER, wood); for (let k = 0; k < 4; k++) g.box(s * (X + 0.04), ry - 1.3 + k * 0.17, rz, 0.05, 0.08, 0.95, { rz: s * -0.5 });   // louvre
  }
  // main roof: separate sheets, rust creeping up from the gutters, pale fibreglass skylights
  const ang = Math.atan2(ry - ev, ZM - rz), L = (ZM - rz) / Math.cos(ang) + 0.5, N = 11, sw = (w + 0.7) / N, sky = Math.floor(r() * 3);
  for (const s of [1, -1]) for (let i = 0; i < N; i++) {
    const light = (i + sky + (s > 0 ? 0 : 1)) % 3 === 0 && i > 0 && i < N - 1, cut = light ? 0.3 : 0.45 + r() * 0.4, x = -X - 0.35 + sw * (i + 0.5), c = sheet(), lift = (i % 2) * 0.025;
    g.push(x, ry + 0.02, rz, s * ang);
    g.mat(MAT.CORRUGATED, light ? iron : c).box(0, lift, (s * L * cut) / 2, sw + 0.04, 0.05, L * cut);
    if (light) { g.mat(MAT.CORRUGATED, 0xbcc4ac).box(0, lift + 0.015, s * L * 0.51, sw - 0.02, 0.05, L * 0.42); g.mat(MAT.CORRUGATED, shade(iron, 0.85)).box(0, lift, s * L * 0.86, sw + 0.04, 0.05, L * 0.28); }
    else g.mat(MAT.CORRUGATED, r() < 0.42 ? pick(r, rust) : shade(c, 0.88)).box(0, lift - 0.012, s * L * (cut + 1) / 2, sw + 0.04, 0.05, L * (1 - cut));
    g.pop();
  }
  g.mat(MAT.PMETAL, shade(iron, 0.8)); for (const s of [1, -1]) g.push(0, ry + 0.07, rz, s * ang).box(0, 0, s * 0.17, w + 0.74, 0.04, 0.36).pop();
  bar(g, [-X - 0.35, ev - 0.24, Z0 - 0.42], [X + 0.35, ev - 0.24, Z0 - 0.42], 0.14, 0.12, true);
  g.mat(MAT.PMETAL, 0xb4b8b2); for (const x of [-X * 0.55, 0.4, X * 0.6]) g.cyl(x, ry + 0.12, rz, 0.2, 0.2, 0.24, 'y', 8).sphere(x, ry + 0.33, rz, 0.27, 0.2, 0.27, 8, 4);     // whirlybird vents: the only thing above the ridge

  // lean-to
  const ly0 = ev - 0.12, ly1 = 3.05, la = Math.atan2(ly0 - ly1, Z1 + 0.45 - ZM), LL = Math.hypot(ly0 - ly1, Z1 + 0.45 - ZM) + 0.1, yz = (z: number) => ly0 - (z - ZM) * Math.tan(la);
  for (let i = 0; i < 10; i++) { const x = -X - 0.2 + ((w + 0.4) * (i + 0.5)) / 10; g.mat(MAT.CORRUGATED, i === 3 || i === 7 ? 0xbcc4ac : sheet()).push(x, (ly0 + ly1) / 2, (ZM + Z1 + 0.45) / 2, la).box(0, (i % 2) * 0.02, 0, (w + 0.4) / 10 + 0.04, 0.05, LL).pop(); }
  run(Z1 - T, Z1, -X, bx0, yz(Z1) - 0.05);
  for (const [x, c] of [[-X + T / 2, shade(iron, 0.9)], [bx0 - T / 2, 0x988570]]) g.mat(MAT.CORRUGATED, c).profile([[ZM, fl - 0.3], [Z1 - T, fl - 0.3], [Z1 - T, yz(Z1 - T) - 0.05], [ZM, ly0 - 0.05]], open * x, T);
  g.mat(MAT.TIMBER, wood);
  for (const x of [bx0 + 3.2, bx0 + 6.1, X - 0.15]) { bar(g, [open * x, -0.6, Z1 - 0.15], [open * x, yz(Z1 - 0.15) - 0.12, Z1 - 0.15], 0.17); bar(g, [open * x, yz(Z1) - 0.14, Z1 + 0.2], [open * x, ly0 - 0.16, ZM], 0.08, 0.16); }
  bar(g, [open * bx0, yz(Z1) - 0.1, Z1 - 0.15], [open * X, yz(Z1) - 0.1, Z1 - 0.15], 0.1, 0.18);
  // platform and ramp with battens and rails
  const px = bx0 + 3.4, re = px + rampLen, z0 = ZM + 0.5, z1 = Z1 - 0.55;
  g.mat(MAT.TIMBER, shade(wood, 1.12)); for (let k = 0; k < 6; k++) F(bx0, px, fl, fl + 0.05, ZM + 0.02 + k * ((Z1 - ZM) / 6), ZM - 0.02 + (k + 1) * ((Z1 - ZM) / 6));
  const ram = Math.atan2(fl, rampLen);
  g.push(open * (px + re) / 2, fl / 2 - 0.02, (z0 + z1) / 2, 0, 0, -open * ram).box(0, 0, 0, rampLen / Math.cos(ram), 0.1, z1 - z0);
  g.mat(MAT.TIMBER, shade(wood, 0.8)); for (let k = 0; k < 9; k++) g.box(-rampLen / 2 + 0.35 + k * 0.6, 0.07, 0, 0.07, 0.05, z1 - z0 - 0.1); g.pop();
  g.mat(MAT.TIMBER, wood);
  for (const z of [z0, z1]) { for (const y of [0.55, 1]) bar(g, [open * px, fl + y, z], [open * re, y + 0.05, z], 0.05, 0.14); for (let k = 0; k < 4; k++) { const x = px + 0.05 + (k * (rampLen - 0.2)) / 3; bar(g, [open * x, -0.5, z], [open * x, fl * (1 - (x - px) / rampLen) + 1.1, z], 0.1); } }
  for (const y of [0.55, 1]) bar(g, [open * bx0, fl + y, Z1 - 0.12], [open * px, fl + y, Z1 - 0.12], 0.05, 0.14);

  // doors
  const slide = (x0: number, x1: number, z: number) => { g.mat(MAT.INTERIOR, 0x2e2822); F(x0, x1, fl, fl + 2.2, z, z + 0.03); g.mat(MAT.CORRUGATED, trim); F(x1 - (x1 - x0) * 0.38, x1 + 0.9, fl + 0.05, fl + 2.3, z + 0.06, z + 0.13); g.mat(MAT.METAL, 0x55534c); F(x0 - 0.1, x1 + 1, fl + 2.3, fl + 2.38, z + 0.03, z + 0.18); };
  slide(bx0 + 0.5, bx0 + 2.5, ZM);
  g.mat(MAT.TIMBER, trim); F(-X - 0.05, -X, fl, fl + 2.05, rz + 1.9, rz + 2.85);                    // side door and steps
  g.mat(MAT.TIMBER, wood); for (let k = 0; k < 4; k++) F(-X - 0.28 * (k + 1), -X - 0.28 * k, fl - 0.35 - 0.27 * k, fl - 0.27 * k - 0.27, rz + 1.8, rz + 2.95);
  bar(g, [open * (-X - 1.1), -0.2, rz + 1.75], [open * (-X - 0.02), fl - 0.2, rz + 1.75], 0.06, 0.2); bar(g, [open * (-X - 1.1), -0.2, rz + 3], [open * (-X - 0.02), fl - 0.2, rz + 3], 0.06, 0.2);
  // let-go chutes along the back: shorn sheep slide out under the floor
  for (let i = 0; i < 4; i++) {
    const x = open * (-X + 3.4 + i * 3.1);
    g.mat(MAT.INTERIOR, 0x2a241e).box(x, fl + 0.36, Z0, 0.8, 0.82, 0.05); g.mat(MAT.TIMBER, trim).box(x, fl + 0.84, Z0 - 0.03, 1, 0.12, 0.1);
    g.mat(MAT.TIMBER, shade(wood, 1.05)); bar(g, [x, fl - 0.12, Z0 + 0.05], [x, 0.12, Z0 - 0.95], 0.72, 0.06, true); for (const s of [-1, 1]) bar(g, [x + s * 0.38, fl + 0.06, Z0], [x + s * 0.38, 0.28, Z0 - 0.95], 0.05, 0.3);
  }

  // windows: glass low, some with a timber flap propped open above
  const flap = (x: number, y: number, z: number, yaw: number, ww: number) => { g.push(x, y + 1.02, z, 0, yaw).mat(MAT.TIMBER, trim); bar(g, [0, 0.05, 0.06], [0, -0.42, 0.62], ww + 0.1, 0.05, true); bar(g, [ww / 2, -1, 0.06], [ww / 2, -0.36, 0.55], 0.04); g.pop(); };
  const sill = fl + 1;
  const W = (x: number, z: number, yaw: number, ww = 1.3, flp = r() < 0.6) => { pane(g, wins, x, sill, z, yaw, ww, 0.92, trim); if (flp) flap(x, sill + 0.02, z, yaw, ww); };
  for (let i = 0; i < 4; i++) W(open * (-X + 4.95 + i * 3.1), Z0, BACK, 1.1);
  for (const x of [-X + 2, -X + 6.4, bx0 - 2.1]) pane(g, wins, open * x, sill - 0.2, Z1, FRONT, 1.5, 0.92, trim);
  pane(g, wins, open * (bx0 + 5.6), sill, ZM, FRONT, 1.3, 0.92, trim);
  for (const s of [-1, 1]) { W(s * X, rz - 2.3, s > 0 ? EAST : WEST, 1.3); if (s === open) W(s * X, rz + 1.6, s > 0 ? EAST : WEST, 1.3); }

  // inside: trusses, catching pens, wool table, overhead gear
  g.mat(MAT.INTERIOR, 0x7c6748);
  for (let i = 1; i < 6; i++) { const x = -X + (w * i) / 6; bar(g, [x, ev, Z0 + T], [x, ev, ZM - T], 0.1, 0.18); bar(g, [x, ev, rz], [x, ry - 0.15, rz], 0.1); bar(g, [x, ev, rz - 2], [x, (ev + ry) / 2 + 0.1, rz - 2.1], 0.08); bar(g, [x, ev, rz + 2], [x, (ev + ry) / 2 + 0.1, rz + 2.1], 0.08); for (const z of [rz - 1.6, rz + 1.6]) bar(g, [x, fl, z], [x, ev, z], 0.14); }
  F(-X + 2, X - 7, fl, fl + 1.15, rz - 1.65, rz - 1.57); for (let i = 0; i < 4; i++) F(-X + 3 + i * 3.1, -X + 3.08 + i * 3.1, fl, fl + 1.15, Z0 + T, rz - 1.6);
  F(X - 7, X - 6.88, fl, ev, Z0 + T, rz + 0.8); g.box(open * -2, fl + 0.85, rz + 1, 2.6, 0.08, 1.5); g.box(open * -2, fl + 0.42, rz + 1, 0.12, 0.8, 1.2);
  g.mat(MAT.METAL, 0x5a5a55); bar(g, [open * (-X + 1), ev - 0.35, rz - 1.4], [open * (X - 7), ev - 0.35, rz - 1.4], 0.06);
  // wool bales waiting for a truck
  const bales: [number, number, number][] = [[bx0 + 0.75, 0, Z1 - 0.8], [bx0 + 1.75, 0, Z1 - 0.75], [bx0 + 1.25, 1, Z1 - 0.8]], nb = 1 + Math.floor(r() * 3);
  for (const [x, l, z] of bales.slice(0, nb)) { g.mat(MAT.RENDER, 0xcdc4a8).box(open * x, fl + 0.5 + l * 0.9, z, 0.86, 0.88, 0.86, { bevel: 0.09, ry: r() * 0.2 }); g.mat(MAT.SIGN, 0x2b2b2b).box(open * x, fl + 0.55 + l * 0.9, z + 0.46, 0.34, 0.2, 0.02); }
  return { geo: g, windows: wins };
}

// ------------------------------------------------------------------------------------------------ water tank
function tank({ w, h }: Size, r: Rand): BuildingModel {
  const g = new Geo(), wins: Win[] = [], timber = r() < 0.5, k = w / 8, R = 3.05 * k, py = h - 4.75, ty0 = py + 0.42, ty1 = h - 0.95;
  const iron = pick(r, [0xa3a59d, 0xb0a894, 0x8c9a94]), rust = pick(r, [0x8a4b2c, 0x97603c]), wood = 0x77654c, steel = pick(r, [0x7d8580, 0x8b5a40, 0x6f7a70]);
  const hb = 3.55 * k, ht = 2.7 * k, at = (y: number) => hb + (ht - hb) * (y / py), sq: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  g.mat(MAT.CONCRETE, 0xa8a294).box(0, -0.44, 0, w, 1.12, w);
  for (const [x, z] of sq) g.box(x * hb, 0.3, z * hb, 0.8, 0.5, 0.8, { taper: [0.75, 0.75] });
  // stand
  const leg = (y0: number, y1: number, x: number, z: number, t: number) => bar(g, [x * at(y0), y0, z * at(y0)], [x * at(y1), y1, z * at(y1)], t);
  g.mat(timber ? MAT.TIMBER : MAT.PMETAL, timber ? wood : steel);
  for (const [x, z] of sq) leg(0.4, py, x, z, timber ? 0.34 : 0.24);
  const tiers = [0.75, py * 0.53, py - 0.15];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = sq[i], [bx1, bz] = sq[(i + 1) % 4], P = (s: [number, number], y: number): V => [s[0] * at(y), y, s[1] * at(y)];
    for (const y of tiers.slice(1)) bar(g, P([ax, az], y), P([bx1, bz], y), timber ? 0.14 : 0.12, timber ? 0.24 : 0.16);
    for (let t = 0; t < 2; t++) { bar(g, P([ax, az], tiers[t]), P([bx1, bz], tiers[t + 1]), timber ? 0.09 : 0.055, timber ? 0.18 : 0.055); bar(g, P([bx1, bz], tiers[t]), P([ax, az], tiers[t + 1]), timber ? 0.09 : 0.055, timber ? 0.18 : 0.055); }
    if (timber) { const m: V = [(ax + bx1) / 2 * hb, 0.1, (az + bz) / 2 * hb]; bar(g, m, [(ax + bx1) / 2 * ht, py, (az + bz) / 2 * ht], 0.26); }
  }
  // platform: bearers, joists, boards with gaps showing at the edges
  const pw = R + 0.72 * k;
  g.mat(timber ? MAT.TIMBER : MAT.PMETAL, timber ? shade(wood, 0.85) : steel); for (const z of [-ht, 0, ht]) g.box(0, py + 0.03, z, pw * 2, 0.26, 0.2);
  g.mat(MAT.TIMBER, wood); for (let i = 0; i < 13; i++) { g.color(shade(wood, 0.85 + r() * 0.35)); const x = -pw + ((i + 0.5) * pw * 2) / 13, l = pw * 2 + r() * 0.3; g.box(x, py + 0.24, 0, (pw * 2) / 13 - 0.04, 0.16, l); }
  g.mat(MAT.PMETAL, 0x8a8d88);
  for (let i = 0; i < 4; i++) { const [ax, az] = sq[i], [cx, cz] = sq[(i + 1) % 4], q = pw - 0.08; for (const y of [0.55, 1.05]) bar(g, [ax * q, py + 0.3 + y, az * q], [cx * q, py + 0.3 + y, cz * q], 0.05); for (const t of [0, 1 / 3, 2 / 3]) { const x = (ax + (cx - ax) * t) * q, z = (az + (cz - az) * t) * q; bar(g, [x, py + 0.3, z], [x, py + 1.35, z], 0.05); } wins.push([(ax + cx) / 2 * q, py + 1.1, (az + cz) / 2 * q, Math.atan2(ax + cx, az + cz)]); }
  for (const s of [-1, 1]) wins.push([s * 1.6, 0.9, s * hb, s > 0 ? FRONT : BACK]);
  // tank: three strakes of rolled iron, hoops at the laps, rust where the water sits
  const S = 24, sh = (ty1 - ty0) / 3;
  for (let i = 0; i < 3; i++) {
    const y0 = ty0 + i * sh, rr = R - i * 0.03;
    g.mat(MAT.CORRUGATED, i === 0 ? shade(iron, 0.86) : shade(iron, 0.95 + r() * 0.12)); tube(g, 0, 0, rr, rr, y0, y0 + sh, S, false, true);
    g.mat(MAT.PMETAL, i === 0 ? rust : shade(iron, 0.72)); tube(g, 0, 0, rr + 0.05, rr + 0.05, y0 + (i ? -0.04 : 0), y0 + 0.08, S); if (i) for (let s = 0; s < S; s++) { const a = (s / S) * PI * 2, b = ((s + 1) / S) * PI * 2; g.quad(on(0, 0, rr, a, y0 + 0.08), on(0, 0, rr + 0.05, a, y0 + 0.08), on(0, 0, rr + 0.05, b, y0 + 0.08), on(0, 0, rr, b, y0 + 0.08)); }
  }
  g.mat(MAT.CORRUGATED, rust); for (let i = 0; i < 11; i++) {   // weeping seams at the bottom, thin runs from the roof
    const a = r() * PI * 2, q = i < 6, l = q ? 0.35 + r() * 0.5 : 0.7 + r() * 1.3, p = r() * 6, wob = (t: number) => l * Math.sin(t * PI) * (0.75 + 0.25 * Math.sin(t * 11 + p));
    if (q) decal(g, 0, 0, R + 0.06, a, a + 0.3 + r() * 0.4, 5, () => ty0 + 0.06, t => ty0 + 0.07 + wob(t)); else decal(g, 0, 0, R + 0.06, a, a + 0.04 + r() * 0.05, 1, t => ty1 - l * (0.85 + 0.15 * t), () => ty1 - 0.05);
  }
  g.mat(MAT.INTERIOR, 0x6f6a5e); tube(g, 0, 0, R - 0.16, R - 0.16, ty0, ty1, 16, true); g.cyl(0, ty0 + 0.05, 0, R - 0.1, R - 0.1, 0.1, 'y', 16);
  const level = 0.14 + r() * 0.3;                                    // a dry year: never half full
  g.mat(MAT.WINDOW, 0x3c5a5c).cyl(0, ty0 + 0.12 + (level * (ty1 - ty0)) / 2, 0, R - 0.17, R - 0.17, level * (ty1 - ty0), 'y', 16);
  g.mat(MAT.CORRUGATED, shade(iron, 0.92)).cyl(0, ty1 + 0.33, 0, R + 0.14, 0.32, 0.66, 'y', S).mat(MAT.PMETAL, shade(iron, 0.7)).cyl(0, ty1 - 0.02, 0, R + 0.16, R + 0.16, 0.1, 'y', S, false).cyl(0, h - 0.18, 0, 0.3, 0.3, 0.22, 'y', 10).cyl(0, h - 0.04, 0, 0.42, 0.1, 0.12, 'y', 10);
  g.push(0.9, ty1 + 0.42, 1.4, 0.22, 0.5).box(0, 0.06, 0, 0.8, 0.1, 0.8).pop();                       // inspection hatch
  // float gauge: white board, black marks, red pointer riding with the float
  g.push(0, 0, 0, 0, 0.42).mat(MAT.SIGN, 0xe6e2d2).box(0, (ty0 + ty1) / 2, R + 0.13, 0.42, ty1 - ty0 - 0.3, 0.05); g.mat(MAT.SIGN, 0x26262a); for (let i = 0; i <= 8; i++) g.box(i % 4 ? 0.1 : 0.04, ty0 + 0.25 + ((ty1 - ty0 - 0.5) * i) / 8, R + 0.165, i % 4 ? 0.14 : 0.28, 0.045, 0.03);
  g.mat(MAT.SIGN, 0xc22f22).box(-0.02, ty0 + 0.25 + (ty1 - ty0 - 0.5) * level, R + 0.2, 0.62, 0.13, 0.05).mat(MAT.METAL, 0x55534c); bar(g, [0, ty0 + 0.25 + (ty1 - ty0 - 0.5) * level, R + 0.18], [0, ty1 + 0.12, R + 0.18], 0.03); g.pop();
  // plumbing: riser, valve, truck standpipe with a canvas sock, stock trough
  g.mat(MAT.PMETAL, 0x5f6b66).cyl(0, py / 2, 0, 0.15, 0.15, py + 0.3, 'y', 8); bar(g, [0, 0.45, 0], [2.6 * k, 0.45, 0], 0.2); bar(g, [2.6 * k, 0.4, 0], [2.6 * k, 3.5, 0], 0.2); bar(g, [2.6 * k, 3.42, 0], [w / 2 + 0.6, 3.42, 0], 0.2, 0.2, true);
  g.mat(MAT.RENDER, 0xb9ad8c).cyl(w / 2 + 0.52, 2.95, 0, 0.17, 0.13, 0.85, 'y', 8); g.mat(MAT.PMETAL, 0xb3392b).cyl(2.6 * k, 1.35, 0.24, 0.24, 0.24, 0.05, 'z', 10); bar(g, [2.6 * k, 1.35, 0], [2.6 * k, 1.35, 0.24], 0.07);
  g.mat(MAT.CONCRETE, 0x9d978a); for (const s of [-1, 1]) g.box(-0.4, 0.42, 2.1 + s * 0.42, 3, 0.6, 0.12).box(-0.4 + s * 1.44, 0.42, 2.1, 0.12, 0.6, 0.74); g.mat(MAT.WINDOW, 0x3f5650).box(-0.4, 0.38, 2.1, 2.78, 0.3, 0.74);
  g.mat(MAT.PMETAL, 0x5f6b66); bar(g, [0, 0.72, 0], [0, 0.72, 2], 0.08);
  ladder(g, -1.2, -hb + 0.45, 0.12, py + 0.35, BACK, false);
  g.mat(MAT.PMETAL, 0x8a8d88); bar(g, [-1.2, 3.2, -hb + 0.3], [-1.2, 3.2, -at(3.2)], 0.06);
  return { geo: g, windows: wins };
}

export const buildings: Record<string, (s: Size, r: Rand) => BuildingModel> = { silo, barn, tank };

// ------------------------------------------------------------------------------------------------ rubble
type RubbleKind = 'brick' | 'timber' | 'concrete' | 'iron';
const MOUND: Record<RubbleKind, number[]> = { brick: [0x8a6452, 0x927466, 0x80604f], timber: [0x7d7060, 0x6a5c4c, 0x8a8072], concrete: [0x99958b, 0x86837b, 0xa8a397], iron: [0x7a6e62, 0x82705f, 0x70675c] };

function mound(kind: RubbleKind, w: number, d: number, r: Rand): Geo {
  const g = new Geo(), LIMIT = 880, nx = Math.max(6, Math.min(11, Math.round(w / 2))), nz = Math.max(5, Math.min(9, Math.round(d / 1.8)));
  const peak = 1.4, px = r() * 6, pz = r() * 6;
  const hgt = (x: number, z: number) => {                           // dome with a broken, off-square edge
    const u = Math.abs(x) / (w / 2), v = Math.abs(z) / (d / 2), e = Math.max(0, 1 - Math.pow(Math.pow(u, 2.6) + Math.pow(v, 2.6), 1 / 1.7));
    return peak * Math.pow(e, 0.95) * (0.78 + 0.22 * Math.sin(x * 0.9 + px) * Math.cos(z * 1.1 + pz));
  };
  const P: V[][] = [];
  for (let i = 0; i <= nx; i++) { P.push([]); for (let j = 0; j <= nz; j++) { const rim = i === 0 || j === 0 || i === nx || j === nz, k = (i === 0 || i === nx) && (j === 0 || j === nz) ? 0.84 : rim ? 0.88 + r() * 0.11 : 0.98, x = (i / nx - 0.5) * w * k + (rim ? 0 : (r() - 0.5) * (w / nx) * 0.6), z = (j / nz - 0.5) * d * k + (rim ? 0 : (r() - 0.5) * (d / nz) * 0.6); P[i].push([x, rim ? -0.25 : Math.max(0.05, hgt(x, z) + (r() - 0.5) * 0.35), z]); } }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const a = P[i][j], b = P[i][j + 1], c = P[i + 1][j + 1], e = P[i + 1][j]; g.mat(MAT.RUBBLE, shade(pick(r, MOUND[kind]), 0.92 + r() * 0.14));
    if (r() < 0.5) g.tri(a, b, c).tri(a, c, e); else g.tri(a, b, e).tri(b, c, e);
  }
  // Debris leans outward from the middle, big pieces first so they survive the triangle limit.
  const spot = (m: number): V => { const a = r() * PI * 2, q = Math.sqrt(r()) * 0.88, x = Math.cos(a) * q * (w / 2 - m) * 1.08, z = Math.sin(a) * q * (d / 2 - m) * 1.08, X = Math.max(m - w / 2, Math.min(w / 2 - m, x)), Z = Math.max(m - d / 2, Math.min(d / 2 - m, z)); return [X, Math.max(0, hgt(X, Z)), Z]; };
  const lay = (m: number, sink: number, tilt: number, fn: () => void) => { const [x, y, z] = spot(m); g.push(x, y + sink, z, (r() - 0.5) * tilt, r() * PI * 2, (r() - 0.5) * tilt); fn(); g.pop(); };
  const slab = (mat: number, c: number, s: number, t: number) => lay(s * 0.55, 0.12, 0.9, () => { g.mat(mat, shade(c, 0.85 + r() * 0.3)).box(0, 0, 0, s * (0.7 + r() * 0.5), t, s * (0.5 + r() * 0.4), { taper: [0.75 + r() * 0.25, 0.7 + r() * 0.3], shear: [(r() - 0.5) * 0.3, 0] }); });
  const beam = (mat: number, c: number, l: number, t: number) => lay(l * 0.42, 0.22, 0.55, () => { g.mat(mat, shade(c, 0.8 + r() * 0.35)).box(0, 0, 0, t, t * (1.2 + r() * 0.8), l * (0.6 + r() * 0.4)); });
  const lump = (mat: number, c: number, s: number) => lay(s * 0.6, 0.06, 2, () => { g.mat(mat, shade(c, 0.8 + r() * 0.4)).box(0, 0, 0, s * (0.7 + r() * 0.6), s * 0.55, s * (0.4 + r() * 0.3)); });
  const sheet = (c: number, s: number) => lay(s * 0.6, 0.2, 0.7, () => {                                // crumpled iron, both faces
    const b = 0.15 + r() * 0.3, q = s * 0.36, pr: [number, number][] = [[-s / 2, -b * r()], [-s / 6, b], [s / 6, b * 0.2 * r()], [s / 2, b * (0.8 + r())]];
    g.mat(MAT.CORRUGATED, shade(c, 0.85 + r() * 0.3));
    for (let i = 0; i < 3; i++) { const [xa, ya] = pr[i], [xb, yb] = pr[i + 1], A: V = [xa, ya, q], B: V = [xb, yb, q], C: V = [xb, yb, -q], D: V = [xa, ya, -q]; g.quad(A, B, C, D); g.quad([xa, ya - 0.02, -q], [xb, yb - 0.02, -q], [xb, yb - 0.02, q], [xa, ya - 0.02, q]); }
  });
  const girder = (c: number, l: number) => lay(l * 0.42, 0.3, 0.5, () => { const L = l * (0.7 + r() * 0.3); g.mat(MAT.METAL, c).box(0, 0.15, 0, 0.24, 0.04, L).box(0, -0.15, 0, 0.24, 0.04, L).box(0, 0, 0, 0.04, 0.28, L); });
  const bars = (l: number) => lay(l * 0.5, 0.25, 0.8, () => { g.mat(MAT.METAL, 0x6a4632); for (let i = 0; i < 3; i++) bar(g, [i * 0.22 - 0.22, 0, 0], [i * 0.3 - 0.3 + (r() - 0.5) * 0.4, 0.25 + r() * 0.4, l * (0.6 + r() * 0.4)], 0.035); });
  const reach = Math.min(w, d), big = Math.max(1.3, Math.min(2.8, reach * 0.24)), long = Math.max(2, Math.min(4.6, reach * 0.42)), scale = Math.max(0.6, Math.min(1, (w * d) / 150));
  const rep = (n: number, need: number, fn: () => void) => { const m = Math.max(1, Math.round(n * scale)); for (let i = 0; i < m && g.tris + need <= LIMIT; i++) fn(); };
  if (kind === 'brick') {
    rep(9, 12, () => slab(MAT.BRICK, pick(r, [0x9a5540, 0xa8654b, 0x87493a]), big, 0.24)); rep(9, 12, () => beam(MAT.TIMBER, 0x7a6248, long, 0.13)); rep(3, 12, () => sheet(0x96655a, big * 0.9));
    rep(3, 12, () => slab(MAT.RENDER, 0xc9c0ac, big * 0.8, 0.1)); rep(60, 12, () => lump(MAT.BRICK, pick(r, [0x9a5540, 0xb07055, 0x7c4636]), 0.32 + r() * r() * 0.6));
  } else if (kind === 'timber') {
    rep(18, 12, () => beam(MAT.TIMBER, pick(r, [0x8a7052, 0x6d5740, 0x9a8a72]), long, 0.14)); rep(9, 12, () => slab(MAT.WEATHERBOARD, pick(r, [0xc9c3ae, 0xb7bfae, 0xd1c5a8]), big, 0.09)); rep(7, 12, () => sheet(pick(r, [0x9a9c96, 0x8a4b2c]), big));
    rep(5, 12, () => beam(MAT.TIMBER, 0x2e2721, long * 0.8, 0.16)); rep(6, 12, () => lump(MAT.BRICK, 0x96553f, 0.6)); rep(40, 12, () => beam(MAT.TIMBER, pick(r, [0xa08a68, 0x7d6a50]), long * 0.4, 0.07));
  } else if (kind === 'concrete') {
    rep(12, 12, () => slab(MAT.CONCRETE, pick(r, [0xaaa69a, 0x9b978d, 0xb6b0a0]), big * 1.15, 0.26)); rep(5, 12, () => beam(MAT.CONCRETE, 0xa29e93, long * 0.8, 0.36)); rep(6, 24, () => bars(1.5)); rep(2, 36, () => girder(0x7b4a33, long));
    rep(4, 12, () => slab(MAT.TILE, 0x8d8a80, big * 0.6, 0.06)); rep(60, 12, () => lump(MAT.CONCRETE, pick(r, [0xa8a498, 0x8d8a80]), 0.4 + r() * r() * 0.9));
  } else {
    rep(15, 12, () => sheet(pick(r, [0x9da29f, 0x8a4b2c, 0xa38468, 0x8d9693]), big * 1.25)); rep(5, 36, () => girder(pick(r, [0x7b4a33, 0x6b6d69]), long)); rep(5, 12, () => slab(MAT.CONCRETE, 0xa29e93, big, 0.16));
    rep(9, 12, () => beam(MAT.TIMBER, 0x77654c, long * 0.8, 0.12)); rep(40, 12, () => lump(pick(r, [MAT.PMETAL, MAT.CONCRETE]), pick(r, [0x8a4b2c, 0x99958b, 0x6f7a70]), 0.35 + r() * r() * 0.6));
  }
  // Keep the whole mound inside the footprint and under 1.8 m.
  let mx = 1, mz = 1, my = 1; for (let i = 0; i < g.pos.length; i += 3) { mx = Math.max(mx, Math.abs(g.pos[i]) / (w / 2)); my = Math.max(my, g.pos[i + 1] / 1.8); mz = Math.max(mz, Math.abs(g.pos[i + 2]) / (d / 2)); }
  for (let i = 0; i < g.pos.length; i += 3) { g.pos[i] /= mx; if (g.pos[i + 1] > 0) g.pos[i + 1] /= my; g.pos[i + 2] /= mz; }
  return g;
}

export const rubble: Record<RubbleKind, (w: number, d: number, r: Rand) => Geo> = {
  brick: (w, d, r) => mound('brick', w, d, r), timber: (w, d, r) => mound('timber', w, d, r), concrete: (w, d, r) => mound('concrete', w, d, r), iron: (w, d, r) => mound('iron', w, d, r),
};
