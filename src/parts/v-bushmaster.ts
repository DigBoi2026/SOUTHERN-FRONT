// Bushmaster Protected Mobility Vehicle: 7.18 m long, 2.48 m wide, 2.65 m to the roof.
// Tall slab-sided monocoque on a V hull, short sloping bonnet, two flat windscreen panes, one rear door.
import { Geo, MAT, type Model } from '../render/kit';

export const budget = 7000;

type P2 = [number, number];
type V3 = [number, number, number];

const PAINT = 0x6f6d4e, PAINT_LT = 0x7a7857, PAINT_DK = 0x5b5a41, SEAM = 0x4c4b37;
const STEEL = 0x34342f, BLACK = 0x1c1d1c, GLASS = 0x1d2a2c, CANVAS = 0x66603f;

// Key stations (metres)
const HW = 1.24;                    // half width at the belt line
const BELT = 1.58, SILL = 1.8, EAVE = 2.58, ROOF = 2.65;
const LEAN = 0.19;                  // walls lean in this much from belt to eave
const wallX = (y: number) => HW - Math.max(0, (y - BELT) / (EAVE - BELT)) * LEAN;
const WALL_ANG = Math.atan(LEAN / (EAVE - BELT));
const SCREEN_Z = 2.06, SCREEN_TOP_Z = 1.66, TAIL_Z = -3.42;
const SCREEN_ANG = Math.atan((SCREEN_Z - SCREEN_TOP_Z) / (EAVE - SILL));
const AXLE_F = 2.34, AXLE_R = -1.56, WR = 0.6;

/** Convex outline in x,y swept along z. The end positions may depend on height, which gives raked ends. */
function sweep(g: Geo, pts: P2[], z0: number | ((y: number) => number), z1: number | ((y: number) => number)) {
  const a = typeof z0 === 'number' ? () => z0 : z0, b = typeof z1 === 'number' ? () => z1 : z1;
  let area = 0;
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; });
  const o = area < 0 ? [...pts].reverse() : pts;
  const B = (p: P2): V3 => [p[0], p[1], a(p[1])], F = (p: P2): V3 => [p[0], p[1], b(p[1])];
  for (let i = 0; i < o.length; i++) {
    const p = o[i], q = o[(i + 1) % o.length];
    g.quad(B(p), B(q), F(q), F(p));
    if (i > 0 && i < o.length - 1) { g.tri(F(o[0]), F(p), F(q)); g.tri(B(o[0]), B(q), B(p)); }
  }
}
const sym = (half: P2[]): P2[] => [...half, ...[...half].reverse().map(([x, y]): P2 => [-x, y])];

/** Thin round bar between two points, used for weld seams, rails, hoses and cables. */
function rod(g: Geo, a: V3, b: V3, r: number, seg = 5) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(dy / L), Math.atan2(dx, dz)).cyl(0, 0, 0, r, r, L, 'z', seg, false).pop();
}

/** Big run-flat military tyre with a chunky shoulder, dished steel rim and hub. Outer face is +X. */
function tyre(g: Geo, lugs: boolean) {
  const N = 16, prof: P2[] = [[-0.19, 0.36], [-0.2, 0.5], [-0.15, WR - 0.022], [0.15, WR - 0.022], [0.2, 0.5], [0.19, 0.36]];
  const at = (x: number, r: number, i: number): V3 => { const t = (i / N) * Math.PI * 2; return [x, Math.cos(t) * r, Math.sin(t) * r]; };
  g.mat(MAT.RUBBER, 0x1b1b1c);
  for (let k = 0; k < prof.length - 1; k++) {
    const [x0, r0] = prof[k], [x1, r1] = prof[k + 1], L = Math.hypot(x1 - x0, r1 - r0);
    for (let i = 0; i < N; i++) {
      const n = (j: number) => at(-(r1 - r0) / L, (x1 - x0) / L, j);
      g.tri(at(x0, r0, i), at(x1, r1, i + 1), at(x1, r1, i), n(i), n(i + 1), n(i)).tri(at(x0, r0, i), at(x0, r0, i + 1), at(x1, r1, i + 1), n(i), n(i + 1), n(i + 1));
    }
  }
  if (lugs) {
    // Chevron bars standing just proud of the carcass. Top and two long flanks only.
    g.color(0x242425);
    for (const s of [-1, 1]) for (let i = 0; i < N; i++) {
      g.push(0, 0, 0, ((i + (s > 0 ? 0.5 : 0)) / N) * Math.PI * 2);
      const y = WR - 0.007, y0 = WR - 0.09, xi = 0.015 * s, xo = 0.185 * s, sk = 0.045, h = 0.038;
      const a: V3 = [xi, y, sk - h], b: V3 = [xi, y, sk + h], c: V3 = [xo, y - 0.025, h - sk], d: V3 = [xo, y - 0.025, -h - sk];
      const dn = (p: V3): V3 => [p[0], y0, p[2]];
      const q = (p: V3, u: V3, v: V3, w: V3) => (s > 0 ? g.quad(p, u, v, w) : g.quad(w, v, u, p));
      q(a, b, c, d); q(b, dn(b), dn(c), c); q(d, dn(d), dn(a), a);
      g.pop();
    }
  }
  // rim: painted, dished, with hub reduction housing and nuts
  g.mat(MAT.METAL, 0x55543f);
  const ring: P2[] = [[0.185, 0.41], [0.2, 0.33], [0.09, 0.29], [0.11, 0.17]];
  for (let k = 0; k < ring.length - 1; k++) {
    const [x0, r0] = ring[k], [x1, r1] = ring[k + 1];
    for (let i = 0; i < N; i += 2) g.quad(at(x0, r0, i), at(x0, r0, i + 2), at(x1, r1, i + 2), at(x1, r1, i));
  }
  g.color(0x3f3f36).cyl(0.13, 0, 0, 0.18, 0.15, 0.12, 'x', 8).cyl(0.2, 0, 0, 0.08, 0.065, 0.08, 'x', 6);
  g.color(0x8a8878);
  for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; const y = Math.cos(t) * 0.23, z = Math.sin(t) * 0.23, e = 0.021; g.quad([0.106, y - e, z], [0.106, y, z - e], [0.106, y + e, z], [0.106, y, z + e]); }
  g.mat(MAT.METAL, 0x2b2b28).cyl(-0.14, 0, 0, 0.36, 0.36, 0.04, 'x', 8);
}

/** Armoured window lying in the current local plane (x right, y up, z out): raised frame then glass. */
function pane(g: Geo, pts: P2[], frame = 0.055, proud = 0.045) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const w = Math.max(...pts.map(p => Math.abs(p[0] - cx))), h = Math.max(...pts.map(p => Math.abs(p[1] - cy)));
  const inn = pts.map(([x, y]): P2 => [cx + (x - cx) * (1 - frame / w), cy + (y - cy) * (1 - frame / h)]);
  g.mat(MAT.PAINT, PAINT_DK); sweep(g, pts, -0.02, proud);
  g.mat(MAT.GLASS, GLASS); sweep(g, inn, 0, proud + 0.008);
}

function buildHull(r: () => number): Geo {
  const g = new Geo().mat(MAT.PAINT, PAINT);

  // --- monocoque -------------------------------------------------------
  // V hull: the plates that make it a Bushmaster
  g.color(PAINT_DK);
  sweep(g, sym([[0.26, 0.55], [0.79, 1.06], [0.79, 1.4]]), y => TAIL_Z + 0.3 - (y - 0.55) * 0.3, y => 2.45 + (y - 0.55) * 0.95);
  g.color(PAINT);
  sweep(g, sym([[HW, 1.33], [HW, BELT], [wallX(SILL), SILL]]), TAIL_Z, SCREEN_Z);
  const rake = (y: number) => SCREEN_Z - ((y - SILL) / (EAVE - SILL)) * (SCREEN_Z - SCREEN_TOP_Z);
  sweep(g, sym([[wallX(SILL), SILL], [wallX(EAVE), EAVE]]), y => TAIL_Z + (y - SILL) * 0.09, rake);
  g.color(PAINT_LT);
  sweep(g, sym([[wallX(EAVE), EAVE], [wallX(EAVE) - 0.12, ROOF]]), y => TAIL_Z + 0.07 + (y - EAVE) * 1.2, y => SCREEN_TOP_Z - (y - EAVE) * 1.6);

  // --- bonnet, guards and nose -----------------------------------------
  g.color(PAINT);
  const nose = (z: number) => Math.max(0, (z - 2.06) / 1.32) * 0.1;
  g.profile([[1.95, 0.95], [1.95, 1.8], [2.06, 1.84], [3.12, 1.6], [3.33, 1.47], [3.38, 0.92], [3.0, 0.85]], 0, 1.62, { inset: nose });
  g.color(PAINT_LT).push(0, 1.84, 2.06, 0.2226);              // raised centre panel, hinges and engine louvres on the bonnet slope
  g.box(0, 0.012, 0.56, 1.16, 0.05, 0.92);
  g.mat(MAT.METAL, STEEL);
  for (const x of [-0.3, 0.3]) for (let i = 0; i < 4; i++) g.box(x, 0.045, 0.36 + i * 0.1, 0.38, 0.022, 0.045);
  g.box(-0.5, 0.045, 0.97, 0.06, 0.04, 0.1).box(0.5, 0.045, 0.97, 0.06, 0.04, 0.1).pop();
  g.mat(MAT.PAINT, PAINT);
  g.mirror(() => {
    // flat-topped guard outboard of the bonnet, chamfered at the front corner
    g.profile([[1.98, 1.33], [1.98, 1.58], [2.95, 1.46], [3.2, 1.32], [3.2, 1.0], [3.13, 1.0], [2.98, 1.3]], 0.985, 0.5, { inset: z => Math.max(0, z - 2.95) * 0.16 });
  });
  // grille
  g.mat(MAT.METAL, BLACK).box(0, 1.2, 3.352, 1.12, 0.46, 0.06, { rx: -0.09 });
  g.mat(MAT.PAINT, PAINT_LT);
  for (let i = 0; i < 6; i++) g.box(0, 1.02 + i * 0.073, 3.405 - i * 0.0065, 1.14, 0.026, 0.05, { rx: 0.35 });
  for (const x of [-0.58, 0, 0.58]) g.box(x, 1.2, 3.4, 0.05, 0.5, 0.055, { rx: -0.09 });

  // bumper, bull bar, recovery points and lamps
  g.mat(MAT.PAINT, PAINT_DK).box(0, 0.8, 3.44, 2.1, 0.27, 0.24, { bevel: 0.04 });
  g.mirror(() => {
    g.mat(MAT.PAINT, PAINT_DK).box(1.1, 0.83, 3.31, 0.26, 0.24, 0.24, { ry: 0.5 });
    g.mat(MAT.METAL, STEEL).box(0.52, 1.14, 3.52, 0.055, 0.5, 0.07);
    g.box(0.36, 0.66, 3.52, 0.07, 0.17, 0.12);
    g.mat(MAT.FLAT, 0x8a2b20).cyl(0.36, 0.63, 3.545, 0.045, 0.045, 0.1, 'x', 6);
    g.mat(MAT.PAINT, PAINT).box(0.98, 0.98, 3.22, 0.48, 0.16, 0.24);   // valance closing the guard to the bumper
    // lamp cluster in the guard face
    g.mat(MAT.METAL, BLACK).box(0.98, 1.17, 3.2, 0.4, 0.23, 0.07);
    g.mat(MAT.LIGHT, 0xfff2d2).cyl(0.91, 1.17, 3.245, 0.083, 0.075, 0.05, 'z', 10);
    g.mat(MAT.LIGHT, 0xf0932a).box(1.09, 1.2, 3.24, 0.09, 0.09, 0.03);
    g.mat(MAT.LIGHT, 0xd8d4c4).box(1.09, 1.11, 3.24, 0.09, 0.05, 0.03);
    // wire cutter post and mirror arms
    g.mat(MAT.METAL, STEEL); rod(g, [0.62, 1.72, 2.62], [0.62, 2.5, 2.3], 0.022); rod(g, [0.62, 2.5, 2.3], [0.62, 2.62, 1.72], 0.016);
    rod(g, [1.16, 1.86, 1.98], [1.37, 1.98, 2.2], 0.018); rod(g, [1.09, 2.42, 1.74], [1.37, 2.36, 2.2], 0.018);
    g.mat(MAT.PAINT, PAINT_DK).box(1.38, 2.17, 2.21, 0.2, 0.42, 0.07, { ry: -0.12 });
    g.mat(MAT.GLASS, 0x9fb0b4).box(1.38, 2.17, 2.17, 0.16, 0.36, 0.02, { ry: -0.12 });
  });
  g.mat(MAT.METAL, STEEL); rod(g, [-0.72, 1.38, 3.53], [0.72, 1.38, 3.53], 0.034, 6); rod(g, [-0.72, 1.12, 3.545], [0.72, 1.12, 3.545], 0.026, 6);
  g.mirror(() => rod(g, [0.72, 1.38, 3.53], [0.84, 0.92, 3.5], 0.034, 6));

  // --- windscreen: two big flat panes ----------------------------------
  g.push(0, SILL, SCREEN_Z, -SCREEN_ANG);
  const sh = (EAVE - SILL) / Math.cos(SCREEN_ANG);
  g.mirror(() => pane(g, [[0.035, 0.05], [1.1, 0.05], [0.985, sh - 0.06], [0.035, sh - 0.06]], 0.062, 0.05));
  g.mat(MAT.METAL, BLACK);
  for (const x of [0.62, -0.42]) { rod(g, [x, 0.05, 0.085], [x - 0.3, 0.52, 0.075], 0.011, 4); }
  g.pop();
  g.mat(MAT.PAINT, PAINT_DK).box(0, 2.6, 1.7, 2.02, 0.055, 0.16, { rx: 0.12 });   // sun brow

  // --- side walls ------------------------------------------------------
  // Local plane on each wall: x runs along the vehicle, y up the wall, z outwards.
  g.mirror(() => {
    g.push(HW, BELT, 0, 0, 0, WALL_ANG).push(0, 0, 0, 0, Math.PI / 2);
    // after the quarter turn local x = -z, so forward is negative
    pane(g, [[-1.86, 0.27], [-0.72, 0.27], [-0.72, 0.88], [-1.52, 0.88]], 0.06);                 // cab window with the raked leading edge
    for (const z of [-0.12, -1.24, -2.36]) pane(g, [[-z - 0.3, 0.36], [-z + 0.3, 0.36], [-z + 0.3, 0.84], [-z - 0.3, 0.84]], 0.06);
    g.mat(MAT.PAINT, SEAM);
    for (const z of [0.4, -0.68, -1.8]) g.box(-z, 0.5, 0.004, 0.022, 1.0, 0.018);                 // weld seams between the wall plates
    g.mat(MAT.METAL, STEEL);
    for (const z of [-0.12, -1.24, -2.36]) g.cyl(-z, 0.24, 0.02, 0.06, 0.05, 0.05, 'z', 6);        // firing ports
    g.mat(MAT.PAINT, PAINT_DK).box(0.72, 0.945, 0.03, 5.1, 0.03, 0.06);                           // rain gutter
    g.pop().pop();
    g.mat(MAT.PAINT, SEAM).box(HW, BELT, -0.7, 0.022, 0.022, 5.4);                                // belt line fold
    // wheel arch liners: folded plate, sits proud of the wall
    for (const az of [AXLE_F, AXLE_R]) {
      g.mat(MAT.PAINT, PAINT_DK);
      const lp: P2[] = [[-0.78, 0.86], [-0.76, 1.08], [-0.52, 1.35], [0.52, 1.35], [0.76, 1.08], [0.78, 0.86]];
      for (let i = 0; i < lp.length - 1; i++) {
        const [z0, y0] = lp[i], [z1, y1] = lp[i + 1], L = Math.hypot(z1 - z0, y1 - y0);
        g.box(1.03, (y0 + y1) / 2, az + (z0 + z1) / 2, 0.5, 0.035, L + 0.02, { rx: -Math.atan2(y1 - y0, z1 - z0) });
      }
      g.mat(MAT.RUBBER, 0x1d1d1c);
      g.box(1.02, 0.72, az - 0.8, 0.4, 0.34, 0.025);                                             // mud flap
    }
  });

  // --- side bins between the axles, and behind the rear axle ------------
  // Authored on the left (+X); the second pass of mirror() is the right-hand side.
  const bin = (z0: number, z1: number, low: number, lids: number) => {
    g.mat(MAT.PAINT, PAINT);
    sweep(g, [[0.6, 1.34], [HW - 0.015, 1.34], [HW - 0.015, low + 0.2], [HW - 0.2, low], [0.6, low]], z0, z1);
    const w = (z1 - z0) / lids;
    for (let i = 0; i < lids; i++) {
      const z = z0 + w * (i + 0.5);
      g.mat(MAT.PAINT, PAINT_LT).box(HW - 0.005, (1.3 + low + 0.24) / 2, z, 0.03, 1.06 - low, w - 0.07);
      g.mat(MAT.METAL, STEEL).box(HW + 0.012, 1.18, z - w * 0.28, 0.02, 0.06, 0.09).box(HW + 0.012, 1.18, z + w * 0.28, 0.02, 0.06, 0.09);
    }
  };
  g.mirror(() => {
    bin(TAIL_Z + 0.02, AXLE_R - 0.82, 0.82, 1);
    g.mat(MAT.PAINT, PAINT_DK).box(1.0, 1.35, 0.38, 0.44, 0.04, 2.3);   // sill ties the bins to the monocoque
  });
  // Right side: three lockers. Left side: one locker, then the spare wheel.
  let side = 0;
  g.mirror(() => { if (side++ === 0) bin(-0.74, 0.22, 0.68, 1); else bin(-0.74, 1.5, 0.68, 3); });
  // Spare is hung high on the wall so the side view still counts two axles, not three.
  g.mat(MAT.PAINT, PAINT_DK).box(0.92, 1.05, 0.9, 0.3, 0.6, 1.1);
  g.mat(MAT.METAL, STEEL).box(1.2, 0.6, 0.9, 0.42, 0.045, 0.5).box(1.01, 0.72, 0.9, 0.06, 0.22, 0.5);
  g.push(1.215, 1.17, 0.9, 0.3, 0, 0, 0.93); tyre(g, false); g.pop();
  g.mat(MAT.METAL, STEEL); rod(g, [1.42, 1.17, 0.36], [1.42, 1.17, 1.44], 0.024, 4); rod(g, [1.42, 1.17, 0.36], [1.2, 1.17, 0.3], 0.024, 4); rod(g, [1.42, 1.17, 1.44], [1.2, 1.17, 1.5], 0.024, 4);

  // --- running gear ----------------------------------------------------
  for (const z of [AXLE_F, AXLE_R]) {
    g.mirror(() => {
      g.push(1.035, WR, z, 0.1); tyre(g, true); g.pop();
      g.mat(MAT.METAL, 0x2a2a27); rod(g, [0.3, 0.68, z], [0.9, WR, z], 0.055, 6);
      rod(g, [0.32, 0.55, z - 0.25], [0.86, 0.42, z], 0.04); rod(g, [0.32, 0.55, z + 0.25], [0.86, 0.42, z], 0.04);
      g.mat(MAT.FLAT, 0x3b3a2c).cyl(0.74, 0.92, z + 0.17, 0.07, 0.07, 0.5, 'y', 7);
    });
    g.mat(MAT.METAL, 0x2f2f2b).box(0, 0.62, z, 0.62, 0.3, 0.42, { taper: [0.8, 0.8] });
  }

  // --- intake and exhaust up the right-hand side -----------------------
  g.mat(MAT.METAL, 0x2c2a27).cyl(-1.17, 1.98, 0.56, 0.06, 0.06, 0.98, 'y', 7);
  g.color(0x4a3f35).cyl(-1.17, 1.92, 0.56, 0.085, 0.085, 0.62, 'y', 8);
  g.color(0x2c2a27).push(-1.17, 2.5, 0.53, -0.5).cyl(0, 0.05, 0, 0.055, 0.06, 0.18, 'y', 8).pop();

  // --- roof ------------------------------------------------------------
  // commander's ring under the weapon station, two pairs of troop hatches, air conditioner
  g.mat(MAT.PAINT, PAINT_DK).cyl(0, ROOF + 0.025, 0.72, 0.52, 0.5, 0.07, 'y', 16);
  for (const z of [-0.62, -2.62]) g.mirror(() => {
    g.mat(MAT.PAINT, PAINT_DK).box(0.44, ROOF + 0.02, z, 0.66, 0.05, 0.84);
    g.mat(MAT.PAINT, PAINT_LT).box(0.44, ROOF + 0.06, z, 0.58, 0.05, 0.76);
    g.mat(MAT.METAL, STEEL).box(0.44, ROOF + 0.1, z + 0.22, 0.2, 0.025, 0.03).box(0.8, ROOF + 0.05, z - 0.22, 0.06, 0.05, 0.1).box(0.8, ROOF + 0.05, z + 0.22, 0.06, 0.05, 0.1);
  });
  g.mat(MAT.PAINT, PAINT).box(-0.36, ROOF + 0.11, -1.62, 0.92, 0.22, 0.82, { bevel: 0.035 });
  g.mat(MAT.METAL, BLACK);
  for (const x of [-0.58, -0.14]) g.cyl(x, ROOF + 0.225, -1.62, 0.17, 0.17, 0.02, 'y', 10);
  // stowage: rack rail, rolled swags, jerry cans, and the crew esky
  g.mat(MAT.METAL, STEEL);
  rod(g, [0.18, 2.8, -1.2], [0.18, 2.8, -2.05], 0.014, 4); rod(g, [0.92, 2.8, -1.2], [0.92, 2.8, -2.05], 0.014, 4); rod(g, [0.18, 2.8, -1.2], [0.92, 2.8, -1.2], 0.014, 4); rod(g, [0.18, 2.8, -2.05], [0.92, 2.8, -2.05], 0.014, 4);
  for (const [x, z] of [[0.18, -1.2], [0.92, -1.2], [0.18, -2.05], [0.92, -2.05]] as P2[]) g.box(x, 2.72, z, 0.025, 0.17, 0.025);
  for (let i = 0; i < 2; i++) {
    const z = -1.35 - i * 0.24;
    g.mat(MAT.FABRIC, i ? CANVAS : 0x57593c).cyl(0.55, 2.76, z, 0.11, 0.11, 0.6 + r() * 0.08, 'x', 8);
    g.mat(MAT.FABRIC, 0x2f2d22).cyl(0.38, 2.76, z, 0.115, 0.115, 0.03, 'x', 6).cyl(0.72, 2.76, z, 0.115, 0.115, 0.03, 'x', 6);
  }
  g.mat(MAT.FLAT, 0x55694f).box(0.55, 2.75, -1.87, 0.5, 0.2, 0.28).mat(MAT.FLAT, 0xc9c6b8).box(0.55, 2.875, -1.87, 0.53, 0.05, 0.31);
  // smoke dischargers on the front roof corners
  g.mirror(() => {
    g.mat(MAT.METAL, STEEL).box(0.86, ROOF + 0.05, 1.25, 0.2, 0.08, 0.3);
    for (let i = 0; i < 4; i++) g.push(0.84 + (i % 2) * 0.1, ROOF + 0.13, 1.18 + (i >> 1) * 0.16, 0.85, 0.35).cyl(0, 0.03, 0, 0.038, 0.04, 0.2, 'y', 6).pop();
    // lifting eyes, whip antenna bases
    g.mat(MAT.METAL, STEEL).box(0.98, ROOF - 0.01, 0.2, 0.05, 0.1, 0.12).box(0.98, ROOF - 0.01, -3.05, 0.05, 0.1, 0.12);
    g.cyl(0.88, ROOF + 0.06, -3.2, 0.05, 0.035, 0.16, 'y', 6);
  });
  g.mat(MAT.METAL, BLACK); rod(g, [0.88, 2.76, -3.2], [0.9, 4.15, -3.44], 0.011, 4); rod(g, [-0.88, 2.76, -3.2], [-0.9, 3.75, -3.36], 0.011, 4);
  g.mat(MAT.METAL, 0x3d3d35).cyl(-0.72, ROOF + 0.07, 0.12, 0.07, 0.07, 0.14, 'y', 8).mat(MAT.FLAT, 0xbdbba8).sphere(-0.72, ROOF + 0.14, 0.12, 0.068, 0.05, 0.068, 6, 3);

  // --- tail: one big door, steps, jerry cans, lamps ---------------------
  const tz = TAIL_Z;
  g.push(0, 0, tz, 0, Math.PI);
  g.mat(MAT.PAINT, SEAM).box(0, 1.76, 0, 1.12, 1.5, 0.03);
  g.mat(MAT.PAINT, PAINT_LT).box(0, 1.76, 0.03, 1.02, 1.42, 0.09, { bevel: 0.03 });
  g.push(0, 2.13, 0.07); pane(g, [[-0.24, -0.17], [0.24, -0.17], [0.24, 0.17], [-0.24, 0.17]], 0.05, 0.035); g.pop();
  g.mat(MAT.METAL, STEEL);
  for (const y of [1.25, 1.8, 2.3]) g.box(0.545, y, 0.07, 0.13, 0.12, 0.09);
  g.box(-0.36, 1.66, 0.09, 0.05, 0.26, 0.06).cyl(-0.36, 1.53, 0.1, 0.05, 0.05, 0.05, 'z', 6);
  rod(g, [-0.67, 1.35, 0.09], [-0.67, 2.2, 0.09], 0.016, 4);
  g.box(0, 0.92, 0.09, 0.96, 0.04, 0.16).box(0, 0.6, 0.09, 0.8, 0.04, 0.16).box(-0.44, 0.76, 0.05, 0.04, 0.36, 0.06).box(0.44, 0.76, 0.05, 0.04, 0.36, 0.06);
  g.mirror(() => {
    g.mat(MAT.METAL, STEEL).box(0.64, 0.82, 0.08, 0.08, 0.18, 0.16);
    g.mat(MAT.METAL, BLACK).box(1.06, 1.42, 0.025, 0.2, 0.34, 0.06);
    g.mat(MAT.LIGHT, 0xc0251c).box(1.06, 1.5, 0.06, 0.13, 0.12, 0.02);
    g.mat(MAT.LIGHT, 0xe88a22).box(1.06, 1.35, 0.06, 0.13, 0.08, 0.02);
    g.mat(MAT.PAINT, PAINT_DK).box(0.86, 1.72, 0.08, 0.36, 0.03, 0.16);
    g.mat(MAT.PAINT, CANVAS).box(0.86, 1.96, 0.085, 0.32, 0.44, 0.14);
    g.mat(MAT.METAL, STEEL).box(0.86, 2.2, 0.085, 0.16, 0.035, 0.04).box(0.86, 1.96, 0.16, 0.36, 0.03, 0.015);
  });
  g.pop();

  // --- markings: white call sign plates, painted by stencil. 31C ---------
  const glyph: Record<string, P2[]> = { '3': [[0, 4], [1, 4], [1, 3], [0, 2], [1, 2], [1, 1], [0, 0], [1, 0]], '1': [[0.5, 0], [0.5, 1], [0.5, 2], [0.5, 3], [0.5, 4]], C: [[0, 0], [1, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 4]] };
  const plate = () => {
    g.mat(MAT.FLAT, 0xd6d3c6).box(0, 0, 0, 0.44, 0.22, 0.012).mat(MAT.FLAT, 0x20211e);
    [...'31C'].forEach((ch, i) => { for (const [u, v] of glyph[ch]) g.push(-0.175 + i * 0.13, -0.066 + v * 0.032, 0.007).quad([u * 0.045, 0, 0], [u * 0.045 + 0.046, 0, 0], [u * 0.045 + 0.046, 0.034, 0], [u * 0.045, 0.034, 0]).pop(); });
  };
  g.push(HW + 0.012, 1.46, -0.28, 0, Math.PI / 2); plate(); g.pop();
  g.push(-HW - 0.012, 1.46, 0.3, 0, -Math.PI / 2); plate(); g.pop();
  g.push(-0.62, 0.8, 3.568, 0, 0, 0, 0.8); plate(); g.pop();

  // tow cable looped along the right-hand belt
  g.mat(MAT.METAL, 0x3a3833);
  const cable: V3[] = [[-1.27, 1.62, -0.8], [-1.27, 1.55, -1.3], [-1.27, 1.52, -1.9], [-1.27, 1.55, -2.5], [-1.27, 1.63, -3.0]];
  for (let i = 0; i < cable.length - 1; i++) rod(g, cable[i], cable[i + 1], 0.02, 5);
  return g;
}

/** Remote weapon station: ring, offset pedestal, yoke, ammunition bin and sight. */
function buildTurret(): Geo {
  const g = new Geo().mat(MAT.METAL, 0x3b3b35).cyl(0, 0.05, 0, 0.36, 0.34, 0.1, 'y', 16);
  g.mat(MAT.PAINT, PAINT_DK).box(0, 0.17, -0.04, 0.5, 0.16, 0.58, { bevel: 0.03, taper: [0.9, 0.85] });
  g.mat(MAT.PAINT, PAINT).box(-0.21, 0.42, 0, 0.08, 0.42, 0.36, { taper: [1, 0.7] }).box(0.21, 0.42, 0, 0.08, 0.42, 0.36, { taper: [1, 0.7] });
  g.mat(MAT.PAINT, PAINT_LT).box(0.41, 0.44, -0.04, 0.3, 0.3, 0.46);
  g.mat(MAT.METAL, STEEL).box(0.41, 0.6, -0.04, 0.24, 0.025, 0.3).cyl(-0.27, 0.5, 0, 0.09, 0.09, 0.06, 'x', 10);
  g.mat(MAT.METAL, BLACK); rod(g, [-0.12, 0.2, -0.3], [-0.3, 0.36, -0.2], 0.02, 4);
  return g;
}
function buildGun(): Geo {
  const g = new Geo().mat(MAT.METAL, 0x2b2c2a);
  g.box(0, 0.02, 0.02, 0.15, 0.17, 0.78).box(0, 0.12, -0.06, 0.12, 0.05, 0.42);
  g.box(0, -0.09, 0.1, 0.28, 0.05, 0.4);                                           // cradle between the yoke arms
  g.cyl(0, 0.03, 0.66, 0.05, 0.045, 0.52, 'z', 8).cyl(0, 0.03, 1.1, 0.026, 0.024, 0.9, 'z', 8).cyl(0, 0.03, 1.54, 0.04, 0.034, 0.14, 'z', 8);
  g.color(0x4b4a3c).box(0.12, 0.02, -0.04, 0.12, 0.09, 0.14);                       // feed chute from the bin
  // day and thermal sight slung outboard on the right, elevates with the gun
  g.mat(MAT.PAINT, PAINT_DK).box(-0.41, 0.05, 0.06, 0.24, 0.27, 0.4, { bevel: 0.03 }).box(-0.41, 0.2, 0.12, 0.27, 0.03, 0.44);
  g.mat(MAT.METAL, 0x2b2c2a).cyl(-0.27, 0, 0, 0.05, 0.05, 0.14, 'x', 8);
  g.mat(MAT.GLASS, 0x27383c).cyl(-0.41, 0.1, 0.262, 0.065, 0.065, 0.02, 'z', 10).cyl(-0.45, -0.02, 0.262, 0.035, 0.035, 0.02, 'z', 8);
  return g;
}

export const models: Record<string, (r: () => number) => Model> = {
  bushmaster: r => ({
    parts: [
      { name: 'hull', geo: buildHull(r) },
      { name: 'turret', geo: buildTurret(), pivot: [0, ROOF + 0.06, 0.72] },
      { name: 'gun', geo: buildGun(), pivot: [0, 0.52, 0], parent: 'turret' },
    ],
    muzzles: [{ part: 'gun', at: [0, 0.03, 1.61] }],
    exhaust: [-1.17, 2.62, 0.48],
  }),
};
