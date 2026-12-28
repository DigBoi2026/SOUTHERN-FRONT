// AH-64E Apache. Wheels at y = 0; the mast sits at z = 1.5 so the turning rotors are centred on the origin.
// Real dimensions: 14.6 m main rotor, 15 m fuselage, 5.2 m wing span, 4.95 m to the top of the Longbow dome.
import { Geo, MAT, type Model } from '../render/kit';
import { airman, panel, stores, swashplate } from '../render/airframe';
export const budget = 9300;

type V = [number, number, number];
type Ring = { z: number; p: [number, number][] };

const GREEN = 0x6f6d4e, GREEN_HI = 0x7b785a, GREEN_LO = 0x5b5a41, DARK = 0x2a2b28, STEEL = 0x55564f, GLASS = 0x22343a, WHITE = 0xe6e4d8;
const MAST_Z = 1.5, HEAD_Y = 3.78;

/** Skin a list of cross sections running from low z to high z. Rings are counter-clockwise seen from +Z. */
function loft(g: Geo, rings: Ring[], smooth = false, caps = true): void {
  const n = rings[0].p.length;
  const at = (r: Ring, i: number): V => { const q = r.p[(i + n) % n]; return [q[0], q[1], r.z]; };
  const nrm = (j: number, i: number): V | undefined => {
    if (!smooth) return undefined;
    const r = rings[j], a = at(r, i - 1), b = at(r, i + 1), c = at(rings[Math.max(0, j - 1)], i), d = at(rings[Math.min(rings.length - 1, j + 1)], i);
    const t = [b[0] - a[0], b[1] - a[1]], u = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    const v: V = [t[1] * u[2], -t[0] * u[2], t[0] * u[1] - t[1] * u[0]], l = Math.hypot(...v) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
    const a = at(rings[j], i), b = at(rings[j], i + 1), c = at(rings[j + 1], i + 1), d = at(rings[j + 1], i);
    const na = nrm(j, i), nb = nrm(j, i + 1), nc = nrm(j + 1, i + 1), nd = nrm(j + 1, i);
    g.tri(a, b, c, na, nb, nc).tri(a, c, d, na, nc, nd);
  }
  if (!caps) return;
  const lo = rings[0], hi = rings[rings.length - 1];
  for (let i = 1; i < n - 1; i++) { g.tri(at(hi, 0), at(hi, i), at(hi, i + 1)); g.tri(at(lo, 0), at(lo, i + 1), at(lo, i)); }
}
/** Slab-sided section with chamfered corners: bottom and top heights, half widths at bottom and top. */
const slab = (z: number, y0: number, y1: number, wb: number, wt: number, c = 0.12, cx = 0): Ring =>
  ({ z, p: [[cx + wb - c, y0], [cx + wb, y0 + c], [cx + wt, y1 - c], [cx + wt - c, y1], [cx - wt + c, y1], [cx - wt, y1 - c], [cx - wb, y0 + c], [cx - wb + c, y0]] });
/** Rounded section (superellipse). */
const oval = (z: number, cx: number, cy: number, rx: number, ry: number, n = 12, e = 0.75): Ring => {
  const p: [number, number][] = [], f = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; p.push([cx + f(Math.cos(a)) * rx, cy + f(Math.sin(a)) * ry]); }
  return { z, p };
};
/** Lens-shaped aerofoil section. le and te are positions along the local chord axis, y the height, t the thickness. */
const foil = (z: number, le: number, te: number, y: number, t: number): Ring => {
  const at = (k: number) => le + (te - le) * k, p: [number, number][] = [[le, y], [at(0.22), y + t / 2], [at(0.6), y + t * 0.38], [te, y + 0.006], [te, y - 0.006], [at(0.6), y - t * 0.28], [at(0.22), y - t / 2]];
  return { z, p: le > te ? p : p.reverse() };
};
/** Square bar between two points. */
function bar(g: Geo, a: V, b: V, w: number, h = w): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(dy / L), Math.atan2(dx, dz)).box(0, 0, 0, w, h, L).pop();
}
/** Round tube between two points, ends open (they are always buried in something). */
function rod(g: Geo, a: V, b: V, r: number, seg = 6): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(dy / L), Math.atan2(dx, dz)).cyl(0, 0, 0, r, r, L, 'z', seg, false).pop();
}
/** Surface markings: one flat panel lying on the skin, facing +X (mark) or +Z (face). Half the honesty of a box, a sixth of the triangles. */
function mark(g: Geo, x: number, y: number, z: number, h: number, d: number): Geo { return g.quad([x, y - h / 2, z + d / 2], [x, y - h / 2, z - d / 2], [x, y + h / 2, z - d / 2], [x, y + h / 2, z + d / 2]); }
function face(g: Geo, x: number, y: number, z: number, w: number, h: number): Geo { return g.quad([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]); }
/** Flat disc facing +Z. */
function disc(g: Geo, x: number, y: number, z: number, r: number, seg = 6): void {
  for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.28319, b = ((i + 1) / seg) * 6.28319; g.tri([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z]); }
}

function fuselage(h: Geo): void {
  h.mat(MAT.PAINT, GREEN);
  // cockpit tub, centre section and the taper into the boom
  loft(h, [
    slab(-3.3, 1.52, 2.3, 0.33, 0.27, 0.1), slab(-2.5, 1.25, 2.45, 0.5, 0.42), slab(-1.4, 0.98, 2.52, 0.62, 0.56), slab(0.4, 0.9, 2.55, 0.66, 0.62), slab(2.35, 0.9, 2.46, 0.66, 0.64),
    slab(3.45, 0.92, 2.27, 0.64, 0.63), slab(4.8, 0.98, 2.09, 0.6, 0.58), slab(5.55, 1.1, 1.99, 0.5, 0.46), slab(6.02, 1.24, 1.88, 0.36, 0.34, 0.1),
  ]);
  // tail boom and drive-shaft tunnel along its spine
  loft(h, [slab(-7.75, 1.62, 2.12, 0.13, 0.12, 0.05), slab(-6.6, 1.56, 2.18, 0.21, 0.18, 0.07), slab(-3.3, 1.52, 2.3, 0.33, 0.27, 0.1)]);
  h.color(GREEN_HI); loft(h, [slab(-6.75, 2.14, 2.27, 0.09, 0.07, 0.03), slab(-3.2, 2.26, 2.42, 0.13, 0.1, 0.04), slab(-2.2, 2.4, 2.56, 0.16, 0.12, 0.04)], false, false);
  // transmission deck: from behind the pilot, around the mast and down to the boom
  h.color(GREEN); loft(h, [slab(-2.6, 2.32, 2.5, 0.26, 0.16, 0.06), slab(-1.3, 2.4, 2.86, 0.46, 0.3), slab(0.5, 2.4, 3.06, 0.56, 0.4), slab(1.7, 2.4, 3.16, 0.6, 0.42), slab(2.32, 2.4, 3.16, 0.62, 0.42)], false, false);
  h.color(GREEN_LO); loft(h, [slab(0.85, 3.0, 3.18, 0.3, 0.2, 0.05), slab(1.5, 3.05, 3.34, 0.34, 0.24, 0.06), slab(2.1, 3.1, 3.24, 0.28, 0.2, 0.05)]);
  h.mirror(() => {
    // extended avionics bays: the cheeks that tell an E from an A at a glance
    h.mat(MAT.PAINT, GREEN);
    loft(h, [slab(0.9, 1.12, 1.6, 0.12, 0.08, 0.04, 0.6), slab(1.55, 1.02, 1.74, 0.31, 0.29, 0.08, 0.7), slab(4.3, 1.04, 1.76, 0.31, 0.29, 0.08, 0.7), slab(5.0, 1.12, 1.74, 0.22, 0.2, 0.07, 0.62), slab(5.5, 1.22, 1.66, 0.1, 0.08, 0.04, 0.46)]);
    // access doors, their latches, and the non-slip walkway on top of the bay
    for (const z of [1.95, 2.72, 3.5, 4.12]) mark(h.mat(MAT.FLAT, 0x3c3b2c), 1.012, 1.38, z, 0.52, 0.02);
    mark(h, 1.004, 1.645, 3.03, 0.018, 2.2); mark(h, 1.016, 1.13, 3.03, 0.018, 2.2);
    for (const z of [2.15, 2.5, 2.92, 3.3, 3.68, 3.96]) mark(h.mat(MAT.METAL, 0x8b8a7c), 1.016, 1.585, z, 0.05, 0.03);
    h.mat(MAT.FLAT, 0x34352c).box(0.78, 1.762, 2.95, 0.3, 0.012, 2.5);
    // louvred cooling vent and formation light on the bay
    for (let i = 0; i < 4; i++) mark(h.mat(MAT.METAL, 0x24251f), 1.014, 1.24 + i * 0.07, 1.74, 0.035, 0.24);
    // kick-in steps and grab handles up to the cockpit
    mark(h.mat(MAT.FLAT, 0x24241e), 0.658, 1.95, 2.95, 0.09, 0.2); mark(h, 0.631, 1.88, 4.15, 0.09, 0.2);
    h.mat(MAT.METAL, STEEL); bar(h, [0.67, 2.16, 3.55], [0.67, 2.14, 3.95], 0.025);
    // boom panel joints and rows of fasteners
    for (const [z, x, y0, y1] of [[-3.32, 0.33, 1.62, 2.2], [-4.4, 0.294, 1.63, 2.17], [-5.5, 0.254, 1.64, 2.13], [-6.58, 0.21, 1.65, 2.1]] as const) {
      h.mat(MAT.FLAT, 0x3f3e2e); bar(h, [x - 0.002, y0, z], [x * 0.84 + 0.002, y1, z], 0.022, 0.016);
      h.mat(MAT.METAL, 0x9a9883);
      for (let i = 0; i < 6; i++) for (const s of [-0.055, 0.055]) { const k = (i + 0.5) / 6, y = y0 + (y1 - y0) * k, px = x * (1 - 0.16 * k) + 0.006 - s * 0.036; h.quad([px, y - 0.011, z + s + 0.011], [px, y - 0.011, z + s - 0.011], [px, y + 0.011, z + s - 0.011], [px, y + 0.011, z + s + 0.011]); }
    }
  });
  // belly: skid plate ahead of the ammunition bay, beacon, doppler panel and lower wire cutter
  h.mat(MAT.PAINT, GREEN_LO).box(0, 0.9, 0.9, 0.86, 0.07, 1.9).box(0, 1.27, -2.3, 0.5, 0.05, 0.7, { rx: 0.31 });
  h.mat(MAT.LIGHT, 0xd8382c).sphere(0, 0.93, -0.45, 0.07, 0.07, 0.07, 6, 4);
  h.mat(MAT.METAL, STEEL).profile([[3.35, 0.93], [3.05, 0.93], [3.42, 0.58], [3.5, 0.6]], 0, 0.035);
}

function cockpit(h: Geo, glass: Geo): void {
  // Flat armoured panes: gunner low in front, pilot half a metre higher behind him.
  const S: [number, number, number, number, number][] = [[5.52, 1.97, 2.02, 0.41, 0.33], [4.78, 2.05, 2.7, 0.55, 0.4], [3.82, 2.18, 2.8, 0.59, 0.42], [3.42, 2.24, 3.2, 0.6, 0.42], [2.3, 2.42, 3.27, 0.61, 0.43]];
  const ring = (s: (typeof S)[number]): Ring => ({ z: s[0], p: [[s[3], s[1]], [s[4], s[2]], [-s[4], s[2]], [-s[3], s[1]]] });
  loft(glass.mat(MAT.GLASS, GLASS), S.slice().reverse().map(ring), false, false);
  // inside, seen through the panes: dark deck, bulkheads, displays, and two crew looking the way they work
  h.mat(MAT.FLAT, 0x16181a).box(0, 2.13, 4.62, 0.94, 0.05, 1.5, { rx: 0.13 }).box(0, 2.36, 2.92, 1.12, 0.05, 1.2, { rx: 0.1 }).box(0, 2.83, 2.33, 0.86, 0.82, 0.05).box(0, 2.44, 3.5, 1.0, 0.36, 0.06);
  panel(h, 2.2, 5.02, 0.62); panel(h, 2.62, 3.44, 0.66);
  airman(h, 0, 2.55, 4.2, 0.35, 'us', 0.12); airman(h, 0, 2.99, 2.74, -0.22, 'us', 0.1);
  h.mat(MAT.PAINT, GREEN);
  h.mirror(() => {
    for (let i = 0; i < S.length; i++) {
      const a = S[i]; h.color(GREEN);
      if (i > 0) bar(h, [a[3], a[1], a[0]], [a[4], a[2], a[0]], 0.055, 0.075);                      // posts
      if (i < S.length - 1) { const b = S[i + 1]; bar(h, [a[4], a[2], a[0]], [b[4], b[2], b[0]], 0.06, 0.055); bar(h, [a[3], a[1] + 0.02, a[0]], [b[3], b[1] + 0.02, b[0]], 0.07, 0.09); }   // roof rails and sills
    }
    // door edges, split off-centre as on the real canopy
    bar(h, [0.572, 2.13, 4.2], [0.413, 2.76, 4.2], 0.035, 0.04); bar(h, [0.606, 2.33, 2.86], [0.426, 3.235, 2.86], 0.035, 0.04);
    // hinges and mirrors
    h.mat(MAT.METAL, STEEL).box(0.43, 2.8, 4.45, 0.05, 0.04, 0.12).box(0.44, 3.27, 3.15, 0.05, 0.04, 0.12);
    h.mat(MAT.PAINT, GREEN_LO).box(0.52, 2.63, 4.86, 0.16, 0.11, 0.05).mat(MAT.GLASS, 0x9fb0b0).box(0.52, 2.63, 4.832, 0.12, 0.075, 0.01);
  });
  h.mat(MAT.PAINT, GREEN);
  for (const s of S.slice(1)) h.box(0, s[2], s[0], s[4] * 2, 0.055, 0.07);
  h.box(0, 2.0, 5.52, 0.76, 0.07, 0.08);
  h.box(0, 3.26, 2.42, 0.8, 0.05, 0.34);                                                            // painted roof strip aft of the pilot
  bar(h, [0, 2.03, 5.5], [0, 2.71, 4.79], 0.035, 0.03);                                            // wiper post, windscreen
  h.mat(MAT.METAL, DARK); bar(h, [0.06, 2.06, 5.51], [0.2, 2.45, 5.1], 0.018); bar(h, [0.06, 2.84, 3.83], [0.2, 3.12, 3.52], 0.018);
  h.mat(MAT.METAL, STEEL).profile([[3.3, 3.2], [2.86, 3.24], [3.0, 3.52], [3.1, 3.54]], 0, 0.03);     // upper wire cutter
}

function nose(h: Geo): void {
  // TADS: the big split drum. PNVS: the small ball above it.
  h.mat(MAT.PAINT, GREEN_LO).cyl(0, 1.3, 6.08, 0.22, 0.27, 0.2, 'y', 12).box(0, 1.6, 6.08, 0.4, 0.62, 0.24, { bevel: 0.05 });
  h.mat(MAT.PAINT, GREEN).cyl(0, 1.5, 6.28, 0.21, 0.21, 0.2, 'x', 12);
  h.mirror(() => {
    h.mat(MAT.PAINT, GREEN); h.push(0.27, 1.48, 6.29); loft(h, [slab(-0.24, -0.2, 0.2, 0.17, 0.17, 0.07), slab(0.12, -0.27, 0.27, 0.18, 0.18, 0.08), slab(0.29, -0.23, 0.23, 0.165, 0.165, 0.07)]); h.pop();
    h.mat(MAT.METAL, STEEL).cyl(0.46, 1.48, 6.28, 0.13, 0.1, 0.05, 'x', 10);
  });
  // night side (aircraft right, -X): one large window. Day side: small stacked windows.
  h.mat(MAT.METAL, DARK); face(h, -0.27, 1.48, 6.59, 0.27, 0.37); face(h, 0.27, 1.48, 6.59, 0.27, 0.37);
  face(h.mat(MAT.GLASS, 0x8a5a3c), -0.27, 1.48, 6.605, 0.21, 0.3);
  face(h.mat(MAT.GLASS, 0x2f5560), 0.27, 1.57, 6.605, 0.2, 0.13); face(h.mat(MAT.GLASS, 0x8a5a3c), 0.22, 1.39, 6.605, 0.1, 0.12); face(h.mat(MAT.GLASS, 0x3a2f4e), 0.34, 1.39, 6.605, 0.08, 0.12);
  h.mat(MAT.PAINT, GREEN_LO).cyl(0, 1.93, 6.12, 0.15, 0.13, 0.1, 'y', 10);
  h.mat(MAT.PAINT, GREEN).cyl(0, 2.07, 6.14, 0.145, 0.145, 0.3, 'x', 12).box(0, 2.07, 6.22, 0.22, 0.2, 0.18);
  face(h.mat(MAT.GLASS, 0x8a5a3c), 0, 2.07, 6.322, 0.16, 0.14);
  // pitot-style air data probes and radar-warning blisters on the shoulders
  h.mirror(() => { h.mat(MAT.PAINT, GREEN_LO).sphere(0.42, 1.76, 5.78, 0.075, 0.075, 0.1, 8, 5); h.mat(MAT.LIGHT, 0xfff2cc).cyl(0.46, 1.32, 5.62, 0.05, 0.055, 0.05, 'z', 8); });
}

function engines(h: Geo): void {
  h.mirror(() => {
    // nacelle, with the intake lip and plug
    h.mat(MAT.PAINT, GREEN);
    loft(h, [oval(-1.15, 1.02, 2.46, 0.37, 0.36), oval(-0.5, 1.02, 2.48, 0.43, 0.42), oval(0.85, 1.0, 2.5, 0.43, 0.42), oval(1.25, 0.99, 2.5, 0.36, 0.36)], true, false);
    h.box(0.66, 2.44, 0.1, 0.3, 0.5, 2.0);                                                          // engine-to-deck fairing
    h.mat(MAT.METAL, STEEL).cyl(0.99, 2.5, 1.27, 0.33, 0.27, 0.07, 'z', 12, false); h.mat(MAT.FLAT, 0x111210); disc(h, 0.99, 2.5, 1.31, 0.25, 12);
    h.mat(MAT.PAINT, GREEN_LO).sphere(0.99, 2.5, 1.32, 0.13, 0.13, 0.17, 8, 5);
    // cowl joints and latches
    mark(h.mat(MAT.FLAT, 0x3c3b2c), 1.452, 2.49, 0.15, 0.018, 1.3);
    for (const z of [-0.55, 0.05, 0.75]) mark(h.mat(MAT.METAL, 0x8b8a7c), 1.456, 2.44, z, 0.07, 0.03);
    h.mat(MAT.METAL, 0x24251f); for (let i = 0; i < 4; i++) mark(h, 1.45, 2.58, 0.5 - i * 0.08, 0.1, 0.035);
    // "black hole" suppressor: a deep box, flared outboard, three slots looking aft
    h.push(1.08, 2.45, -1.1, 0.06, 0.16); h.mat(MAT.PAINT, GREEN_LO);
    loft(h, [slab(-1.0, -0.33, 0.33, 0.36, 0.33, 0.07), slab(-0.25, -0.4, 0.4, 0.4, 0.38, 0.1), slab(0.2, -0.36, 0.36, 0.36, 0.34, 0.12)]);
    for (const x of [-0.21, 0, 0.21]) { h.mat(MAT.METAL, 0x3b332b).box(x, 0, -1.03, 0.17, 0.52, 0.1); h.mat(MAT.FLAT, 0x0d0d0d); h.push(x, 0, -1.09, 0, Math.PI); face(h, 0, 0, 0, 0.115, 0.45).pop(); }
    h.pop();
  });
  // generator and hydraulic bay vents on the deck
  h.mat(MAT.METAL, 0x24251f); for (let i = 0; i < 5; i++) h.box(0, 3.055 - i * 0.022, 0.25 - i * 0.17, 0.36, 0.03, 0.08);
}

function wings(h: Geo): void {
  h.mirror(() => {
    // local z runs outboard along +X, local x runs aft
    h.push(0, 0, 0, 0, Math.PI / 2).mat(MAT.PAINT, GREEN);
    loft(h, [foil(0.5, -1.28, 0.32, 1.84, 0.3), foil(2.46, -1.0, 0.16, 1.88, 0.18)]); h.pop();
    h.box(2.5, 1.88, 0.42, 0.13, 0.15, 1.2, { taper: [0.6, 0.86] });                                       // tip fairing
    h.mat(MAT.FLAT, 0x3c3b2c).box(1.5, 1.93, -0.02, 1.6, 0.014, 0.02);                  // flap line
    // pylons
    for (const x of [1.52, 2.24]) { h.mat(MAT.PAINT, GREEN_LO).profile([[0.95, 1.8], [-0.1, 1.8], [-0.25, 1.62], [0.0, 1.53], [0.85, 1.53], [1.05, 1.64]], x, 0.13); h.mat(MAT.METAL, STEEL).box(x, 1.51, 0.42, 0.07, 0.07, 0.85); }
    // M299 launcher and four Hellfires (the missiles are a part of their own, airframe.ts)
    h.mat(MAT.METAL, 0x4b4c43).box(1.52, 1.44, 0.36, 0.3, 0.1, 1.2).box(1.52, 1.2, 0.36, 0.07, 0.42, 1.15);
    for (const y of [1.38, 1.03]) h.box(1.52, y, 0.36, 0.42, 0.05, 1.3);
    // M261 nineteen-tube rocket pod
    h.mat(MAT.PAINT, GREEN).cyl(2.24, 1.26, 0.42, 0.205, 0.205, 1.55, 'z', 14, false).cyl(2.24, 1.26, -0.42, 0.15, 0.205, 0.13, 'z', 14, false);
    h.mat(MAT.METAL, 0x77786c).cyl(2.24, 1.26, 1.2, 0.21, 0.195, 0.05, 'z', 14); h.mat(MAT.FLAT, 0x3c3b2c).cyl(2.24, 1.26, 0.4, 0.209, 0.209, 0.02, 'z', 14, false);
    const tube = (x: number, y: number, k: number) => { h.mat(MAT.FLAT, 0x10110f); disc(h, 2.24 + x, 1.26 + y, 1.23, 0.037, 5); if (k % 5 !== 0) { h.mat(MAT.FLAT, 0x5c614c); disc(h, 2.24 + x, 1.26 + y, 1.236, 0.022, 4); } };
    tube(0, 0, 1); for (let i = 0; i < 6; i++) tube(Math.cos(i * 1.0472) * 0.082, Math.sin(i * 1.0472) * 0.082, i + 1);
    for (let i = 0; i < 12; i++) tube(Math.cos(i * 0.5236 + 0.26) * 0.158, Math.sin(i * 0.5236 + 0.26) * 0.158, i);
    h.mat(MAT.METAL, 0x24251f); h.push(2.24, 1.26, -0.49, 0, Math.PI); disc(h, 0, 0, 0, 0.151, 14); h.pop();
  });
  // navigation lights: red to port (+X), green to starboard
  h.mat(MAT.LIGHT, 0xe23a2c).box(2.57, 1.89, 0.8, 0.05, 0.06, 0.16); h.mat(MAT.LIGHT, 0x35c46a).box(-2.57, 1.89, 0.8, 0.05, 0.06, 0.16);
}

/** Wear, stencils and aerials: what thirty years of dust and maintenance leaves behind. */
function age(h: Geo): void {
  h.mirror(() => {
    h.mat(MAT.FLAT, 0x34352c).box(1.55, 1.985, 0.12, 1.3, 0.012, 0.5).mat(MAT.FLAT, 0xb9b59c).box(1.55, 1.99, 0.39, 1.3, 0.01, 0.025);   // wing walkway and its line
    h.mat(MAT.FLAT, 0x38362b); for (const [z, y, a, b] of [[-2.75, 2.12, 0.34, 0.16], [-3.45, 2.02, 0.42, 0.12], [-4.75, 1.99, 0.5, 0.07]] as const) { const x = z < -3.3 ? 0.3 + (z + 3.3) * 0.036 + 0.012 : 0.47 + (z + 2.5) * 0.16 + 0.02; h.quad([x, y - b, z + a], [x - 0.03, y - b, z - a], [x - 0.05, y + b, z - a], [x - 0.02, y + b, z + a]); }   // soot aft of the suppressors
    h.mat(MAT.FLAT, 0xc2a23c); mark(h, 1.017, 1.5, 4.3, 0.07, 0.16); h.mat(MAT.FLAT, 0xa33a2c); mark(h, 1.017, 1.28, 2.32, 0.09, 0.09); h.mat(MAT.FLAT, 0xd4d1c0); mark(h, 1.017, 1.44, 2.33, 0.03, 0.2); mark(h, 1.017, 1.39, 3.1, 0.03, 0.26);   // rescue arrow, warning diamond, data plates
    h.mat(MAT.METAL, 0x9a9883); for (let i = 0; i < 9; i++) mark(h, 0.668, 2.3, -1.0 + i * 0.22, 0.02, 0.02);
    h.mat(MAT.FLAT, 0x5a5340); mark(h, 1.018, 1.09, 2.9, 0.07, 2.5);                                          // red dust along the bottom of the bay
    h.mat(MAT.PAINT, GREEN_LO).box(0.34, 2.36, -1.75, 0.16, 0.12, 0.3, { bevel: 0.03 }).mat(MAT.METAL, DARK); rod(h, [0.12, 1.0, -1.2], [0.2, 0.62, -1.75], 0.013, 4);
  });
  h.mat(MAT.PAINT, GREEN_LO).profile([[0.2, 0.9], [-0.1, 0.9], [-0.16, 0.66], [0.0, 0.66]], 0, 0.04).cyl(0, 3.1, 0.1, 0.14, 0.11, 0.1, 'y', 10);
}

function gear(h: Geo): void {
  h.mirror(() => {
    // trailing-arm main gear
    h.mat(MAT.PAINT, GREEN_LO).cyl(0.66, 1.08, 3.52, 0.12, 0.12, 0.42, 'x', 8);
    bar(h, [0.72, 1.08, 3.52], [0.84, 0.36, 2.76], 0.12, 0.16);
    h.mat(MAT.METAL, 0x9a9b92); rod(h, [0.8, 0.5, 2.78], [0.76, 1.12, 2.55], 0.045, 8); h.mat(MAT.PAINT, GREEN_LO); rod(h, [0.785, 0.74, 2.69], [0.75, 1.2, 2.52], 0.075, 8);
    h.mat(MAT.METAL, STEEL).cyl(0.9, 0.33, 2.74, 0.055, 0.055, 0.24, 'x', 8); h.wheel(1.03, 0.33, 2.74, 0.33, 0.21, 0x8d8c7d);
    h.mat(MAT.FLAT, 0x18181a); rod(h, [0.88, 0.45, 2.82], [0.79, 1.05, 3.38], 0.014, 4);              // brake line
    h.mat(MAT.PAINT, GREEN_LO).box(0.98, 0.9, 3.45, 0.26, 0.03, 0.18);                              // boarding step
    h.mat(MAT.METAL, STEEL); bar(h, [0.92, 0.9, 3.45], [0.84, 1.1, 3.45], 0.03);
  });
  // tail wheel on its own trailing leg
  h.mat(MAT.PAINT, GREEN_LO); bar(h, [0, 1.62, -6.95], [0, 0.42, -7.55], 0.1, 0.14); h.mat(MAT.METAL, 0x9a9b92); rod(h, [0, 0.62, -7.42], [0, 1.6, -7.55], 0.045, 8);
  h.mat(MAT.PAINT, GREEN_LO); h.mirror(() => bar(h, [0.1, 0.46, -7.52], [0.1, 0.2, -7.68], 0.025, 0.08)); h.box(0, 0.45, -7.53, 0.24, 0.06, 0.1); h.wheel(0, 0.2, -7.68, 0.2, 0.13, 0x8d8c7d);
}

/** All-moving tailplane, about its own hinge. */
const STAB: V = [0, 1.64, -7.8];
function stabilator(): Geo {
  const h = new Geo().push(-STAB[0], -STAB[1], -STAB[2]); h.mirror(() => {
    h.push(0, 0, 0, 0, Math.PI / 2).mat(MAT.PAINT, GREEN); loft(h, [foil(0.0, 7.35, 8.42, 1.64, 0.13), foil(1.62, 7.5, 8.42, 1.64, 0.08), foil(1.7, 7.62, 8.36, 1.64, 0.05)]); h.pop();
    h.mat(MAT.FLAT, 0x3c3b2c).box(0.85, 1.682, -7.93, 1.4, 0.012, 0.018, { rz: -0.012 });
  }); return h.pop();
}
function tail(h: Geo): void {
  // Fin. Local z runs up, local y runs aft. Swept, with a cambered trailing edge.
  const fin = (y: number, le: number, te: number, t: number): Ring => { const m = le + (te - le) * 0.3; return { z: y, p: [[0, le], [t * 0.36, le + 0.07], [t / 2, m], [0.012, te], [-0.012, te], [-t / 2, m], [-t * 0.36, le + 0.07]] }; };
  h.push(0, 0, 0, -Math.PI / 2).mat(MAT.PAINT, GREEN);
  loft(h, [fin(1.6, 6.5, 7.95, 0.27), fin(2.1, 6.42, 8.02, 0.29), fin(3.35, 7.2, 8.3, 0.2), fin(3.62, 7.42, 8.34, 0.14)]); h.pop();
  h.mat(MAT.PAINT, GREEN_HI); bar(h, [0, 2.2, -6.5], [0, 3.22, -7.13], 0.13, 0.12);                   // drive shaft up the leading edge
  h.mat(MAT.PAINT, GREEN_LO).sphere(0, 2.18, -6.5, 0.15, 0.15, 0.22, 8, 6);                           // intermediate gearbox
  h.cyl(0.13, 3.2, -7.62, 0.2, 0.13, 0.28, 'x', 10).mat(MAT.METAL, STEEL).cyl(0.3, 3.2, -7.62, 0.06, 0.06, 0.2, 'x', 8);   // tail rotor gearbox, port side
  h.mat(MAT.PAINT, GREEN_LO).box(0, 1.68, -7.75, 0.24, 0.24, 0.6, { bevel: 0.04 });
  h.mat(MAT.LIGHT, 0xf2ead2).sphere(0, 3.6, -8.32, 0.05, 0.05, 0.07, 6, 4); h.mat(MAT.LIGHT, 0xd8382c).sphere(0, 3.7, -7.8, 0.055, 0.075, 0.055, 6, 4);
  h.mirror(() => {
    // rear radar-warning receivers, and flare dispensers low on the boom
    h.mat(MAT.PAINT, GREEN_LO).cyl(0.13, 3.42, -8.2, 0.055, 0.075, 0.18, 'z', 8);
    h.push(0.27, 1.86, -5.0, 0, 0.036, 0.13).mat(MAT.PAINT, GREEN_LO).box(0, 0, 0, 0.13, 0.27, 0.36);
    mark(h.mat(MAT.FLAT, 0x9b9a8a), 0.069, 0, 0, 0.22, 0.3); h.mat(MAT.FLAT, 0x2a2a24); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) h.quad([0.078, -0.095 + j * 0.068, -0.075 + i * 0.07], [0.078, -0.095 + j * 0.068, -0.13 + i * 0.07], [0.078, -0.04 + j * 0.068, -0.13 + i * 0.07], [0.078, -0.04 + j * 0.068, -0.075 + i * 0.07]);
    h.pop();
    // missile-warning eyes aft of the engines
    h.mat(MAT.PAINT, GREEN_LO).box(0.4, 2.22, -2.75, 0.16, 0.16, 0.2, { ry: 0.5 }); h.mat(MAT.GLASS, 0x3a2f4e).cyl(0.45, 2.22, -2.85, 0.05, 0.05, 0.12, 'z', 8);
  });
  // call sign plate, "15" in stencil strokes, reading left to right on both sides
  for (const s of [1, -1]) {
    h.push(s * 0.29, 1.93, -3.85, 0, s * (Math.PI / 2 - 0.036), 0).push(0, 0, 0, -0.105);
    h.mat(MAT.FLAT, WHITE).box(0, 0, 0, 0.52, 0.32, 0.018); h.mat(MAT.FLAT, 0x20211c);
    face(h, -0.12, 0, 0.016, 0.045, 0.23); face(h, -0.155, 0.085, 0.016, 0.03, 0.035);
    for (const [x, y, w, t] of [[0.09, 0.096, 0.16, 0.038], [0.09, 0.0, 0.16, 0.038], [0.09, -0.096, 0.16, 0.038], [0.029, 0.048, 0.038, 0.12], [0.151, -0.048, 0.038, 0.12]] as const) face(h, x, y, 0.016, w, t);
    h.pop().pop();
  }
  // aerials: whip, blades and the satcom puck
  h.mat(MAT.METAL, DARK); rod(h, [0, 2.33, -4.9], [0, 2.95, -5.35], 0.014, 4);
  h.mat(MAT.PAINT, GREEN_LO).profile([[-3.5, 2.38], [-3.85, 2.36], [-3.95, 2.7], [-3.8, 2.7]], 0, 0.035).profile([[-3.7, 1.54], [-4.1, 1.55], [-4.12, 1.25], [-3.95, 1.25]], 0, 0.035).cyl(0, 2.37, -5.9, 0.13, 0.1, 0.09, 'y', 10);
}

function mast(h: Geo): void {
  // The radar is on a standpipe through the hollow mast, so it belongs to the hull and never turns with the blades.
  h.mat(MAT.METAL, STEEL).cyl(0, 3.38, MAST_Z, 0.2, 0.15, 0.3, 'y', 12).cyl(0, 3.9, MAST_Z, 0.09, 0.09, 0.9, 'y', 8, false);
  h.mat(MAT.PAINT, GREEN_LO).cyl(0, 4.33, MAST_Z, 0.2, 0.36, 0.12, 'y', 14);
  h.mat(MAT.PAINT, GREEN_HI); const prof: [number, number][] = [[0.42, 4.38], [0.66, 4.45], [0.71, 4.58], [0.66, 4.74], [0.47, 4.88], [0.2, 4.945], [0, 4.95]];
  for (let j = 0; j < prof.length - 1; j++) { const [r0, y0] = prof[j], [r1, y1] = prof[j + 1]; h.cyl(0, (y0 + y1) / 2, MAST_Z, r0, r1, y1 - y0, 'y', 16, j === 0); }
  h.mat(MAT.FLAT, 0x3c3b2c).cyl(0, 4.52, MAST_Z, 0.702, 0.713, 0.018, 'y', 16, false);
  h.mat(MAT.PAINT, GREEN_LO).box(0, 4.36, MAST_Z - 0.42, 0.22, 0.13, 0.26);           // radio-frequency interferometer
}

function chainGun(): Geo {
  // M230, authored around its trunnion under the gunner's feet.
  const g = new Geo().mat(MAT.METAL, 0x3d3e39);
  g.cyl(0, 0, 0, 0.07, 0.07, 0.42, 'x', 8).box(0, -0.12, -0.05, 0.17, 0.2, 0.86, { bevel: 0.03 }).box(0, -0.1, -0.56, 0.12, 0.14, 0.2);
  g.mat(MAT.METAL, 0x2b2c29).cyl(0.1, -0.09, -0.18, 0.055, 0.055, 0.42, 'z', 8);                         // drive motor
  g.mat(MAT.METAL, 0x55564f).box(-0.14, -0.05, -0.1, 0.13, 0.1, 0.26);                 // feeder
  g.mat(MAT.METAL, 0x32332f).cyl(0, -0.12, 0.55, 0.06, 0.05, 0.36, 'z', 8).cyl(0, -0.12, 1.12, 0.033, 0.028, 0.82, 'z', 8).cyl(0, -0.12, 1.58, 0.045, 0.045, 0.16, 'z', 8);
  g.mat(MAT.FLAT, 0x0c0c0c); disc(g, 0, -0.12, 1.665, 0.022);
  g.mat(MAT.METAL, 0x55564f); g.mirror(() => rod(g, [0.075, -0.1, 0.36], [0.05, -0.12, 0.82], 0.016, 5)); g.box(0, -0.12, 0.8, 0.14, 0.05, 0.05);   // recoil cradle
  return g;
}

/** Hub and grips stay; the blades are a part of their own so they can blur, and snap off. */
function mainRotor(b: Geo): Geo {
  const g = new Geo().mat(MAT.METAL, 0x5f6058).cyl(0, 0, 0, 0.3, 0.3, 0.13, 'y', 12).cyl(0, 0.12, 0, 0.24, 0.15, 0.13, 'y', 12).cyl(0, -0.2, 0, 0.13, 0.15, 0.28, 'y', 10);
                                // swashplate
  for (let i = 0; i < 4; i++) {
    g.push(0, 0, 0, 0, Math.PI / 4 + (i * Math.PI) / 2);
    g.mat(MAT.METAL, 0x55564f).box(0, 0, 0.55, 0.2, 0.13, 0.66, { taper: [0.7, 1] }).box(0, 0, 0.98, 0.3, 0.1, 0.3, { taper: [0.8, 0.9] });
    g.mat(MAT.RUBBER, 0x1c1c1d); for (const s of [-1, 1]) g.cyl(s * 0.17, 0.02, 0.72, 0.045, 0.045, 0.36, 'z', 6);   // paired lead-lag dampers
    g.mat(MAT.METAL, 0x8b8c82).cyl(0, 0, 1.0, 0.045, 0.045, 0.2, 'y', 8); rod(g, [0.24, -0.26, 0.16], [0.24, -0.02, 0.42], 0.022, 5); g.box(0.17, -0.02, 0.42, 0.18, 0.04, 0.07);   // blade bolt, pitch link and horn
    // counter-clockwise from above, so the leading edge is +X; a little static droop, swept tapered tip
    b.push(0, 0, 0, 0, Math.PI / 4 + (i * Math.PI) / 2).mat(MAT.RUBBER, 0x2e302b); loft(b, [foil(1.06, 0.1, -0.16, 0.0, 0.07), foil(1.5, 0.14, -0.39, -0.005, 0.065), foil(6.75, 0.14, -0.39, -0.14, 0.045)], false, false);
    b.mat(MAT.RUBBER, 0x4a4c43); loft(b, [foil(6.75, 0.14, -0.39, -0.14, 0.045), foil(7.12, 0.0, -0.4, -0.155, 0.035), foil(7.31, -0.18, -0.42, -0.162, 0.02)]); b.pop();
    g.pop();
  }
  return g;
}

function tailRotor(): Geo {
  // Two teetering pairs crossed at 55 degrees, not 90: that is what gives an Apache its sound.
  const g = new Geo().mat(MAT.METAL, 0x5f6058).cyl(0, 0, 0, 0.12, 0.12, 0.2, 'x', 10).cyl(0.13, 0, 0, 0.07, 0.04, 0.08, 'x', 8);
  const D = Math.PI / 180;
  for (const [a, x] of [[62.5, -0.05], [242.5, -0.05], [117.5, 0.05], [297.5, 0.05]]) {
    g.push(x, 0, 0, a * D).mat(MAT.METAL, 0x44453f).box(0, 0, 0.2, 0.05, 0.12, 0.34);
    // local y is the chord, local x the thickness
    const r = (z: number, c: number, t: number): Ring => ({ z, p: [[0, -c * 0.4], [t / 2, -c * 0.15], [0.004, c * 0.6], [-0.004, c * 0.6], [-t / 2, -c * 0.15]] });
    g.mat(MAT.FLAT, 0x2e302b); loft(g, [r(0.3, 0.2, 0.05), r(0.42, 0.26, 0.045), r(1.24, 0.26, 0.035)]);
    g.mat(MAT.FLAT, 0xc9c6b4); loft(g, [r(1.24, 0.26, 0.036), r(1.4, 0.26, 0.032)]); g.pop();            // pale tips: a ground crew's friend
  }
  return g;
}

export const models: Record<string, (r: () => number) => Model> = {
  apache: () => {
    const hull = new Geo(), glass = new Geo(), blades = new Geo(), hub = mainRotor(blades);
    fuselage(hull); cockpit(hull, glass); nose(hull); engines(hull); wings(hull); gear(hull); tail(hull); mast(hull); age(hull);
    // fixed yoke that carries the chain gun
    hull.mat(MAT.PAINT, GREEN_LO).cyl(0, 0.97, 4.72, 0.24, 0.28, 0.12, 'y', 12).mirror(() => hull.box(0.2, 0.86, 4.72, 0.05, 0.26, 0.2));
    return {
      parts: [
        { name: 'hull', geo: hull },
        { name: 'gun', geo: chainGun(), pivot: [0, 0.82, 4.72], parent: 'hull' },
        { name: 'rotor', geo: hub, pivot: [0, HEAD_Y, MAST_Z], parent: 'hull' }, { name: 'stab', geo: stabilator(), pivot: STAB, parent: 'hull' }, { name: 'swash', geo: swashplate(0.31, 0.3), pivot: [0, HEAD_Y - 0.27, MAST_Z], parent: 'hull' },
        { name: 'blades', geo: blades, parent: 'rotor' },
        { name: 'glass', geo: glass, parent: 'hull' },
        { name: 'stores', geo: stores('apache'), parent: 'hull' },
        { name: 'tailrotor', geo: tailRotor(), pivot: [0.42, 3.2, -7.62], parent: 'hull' },
      ],
      // chain gun first, then the Hellfire rails and rocket pods, port and starboard
      muzzles: [{ part: 'gun', at: [0, -0.12, 1.68] }, { part: 'hull', at: [1.52, 1.1, 1.25] }, { part: 'hull', at: [-1.52, 1.1, 1.25] }, { part: 'hull', at: [2.24, 1.26, 1.3] }, { part: 'hull', at: [-2.24, 1.26, 1.3] }],
      exhaust: [0, 2.45, -2.2],
    };
  },
};
