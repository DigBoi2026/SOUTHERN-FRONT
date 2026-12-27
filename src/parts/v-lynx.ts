// Meridian Pact light hover family: Lynx Scout (hawkei_e) and Sokol Air Defence (nasams_e).
// One low, wide, dart-shaped hull. The scout carries a gun station and a sensor mast and flies on four canted outrigger fans with a pusher fan at the tail;
// the Sokol has a quad missile launcher on a cut-down rear deck and stands on four heavy repulsor pads at the end of jointed legs.
import { Geo, MAT, type Model } from '../render/kit';

type V = [number, number, number];
type Q = [V, V, V, V];

const GREY = 0x6d6f70, GREY_LT = 0x7a7d7e, GREY_DK = 0x5a5d5f, DARK = 0x26282a, STEEL = 0x3b3d3e, GLASS = 0x1b272d, ORANGE = 0xe0672a, CANVAS = 0x57564a, ARC = 0x7cc4ff, BURN = 0xff9a4a;

const mx = (p: V): V => [-p[0], p[1], p[2]];
const lerp = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Point on a four-cornered face: u runs corner 0 to 1, v runs from that edge up to the opposite one. */
const on = (q: Q, u: number, v: number): V => lerp(lerp(q[0], q[1], u), lerp(q[3], q[2], u), v);
const normal = (a: V, b: V, c: V): V => {
  const x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n: V = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
};
/** Raised plate lying on a face. Corners counter-clockwise seen from outside, thickness h. */
function plate(g: Geo, q: Q, h: number): void {
  const n = normal(q[0], q[1], q[2]), up = (p: V): V => [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h], t = q.map(up) as Q;
  g.quad(t[0], t[1], t[2], t[3]);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(q[i], q[j], t[j], t[i]); }
}
const sub = (q: Q, u0: number, u1: number, v0: number, v1: number): Q => [on(q, u0, v0), on(q, u1, v0), on(q, u1, v1), on(q, u0, v1)];
/** Framed armoured window sitting on a face. */
function pane(g: Geo, q: Q, u0: number, u1: number, v0: number, v1: number, frame = 0.045): void {
  const lu = Math.hypot(...[0, 1, 2].map(i => q[1][i] - q[0][i])), lv = Math.hypot(...[0, 1, 2].map(i => q[3][i] - q[0][i])), fu = frame / lu, fv = frame / lv;
  g.mat(MAT.PAINT, GREY_DK); plate(g, sub(q, u0 - fu, u1 + fu, v0 - fv, v1 + fv), 0.022);
  g.mat(MAT.GLASS, GLASS); plate(g, sub(q, u0, u1, v0, v1), 0.034);
  g.mat(MAT.PAINT, GREY);
}
/** Pact recognition mark: an open chevron pointing along +v on a face. */
function chevron(g: Geo, q: Q, h = 0.012): void {
  g.mat(MAT.FLAT, ORANGE);
  plate(g, [on(q, 0, 0), on(q, 0.5, 0.58), on(q, 0.5, 1), on(q, 0, 0.42)], h);
  plate(g, [on(q, 0.5, 0.58), on(q, 1, 0), on(q, 1, 0.42), on(q, 0.5, 1)], h);
  g.mat(MAT.PAINT, GREY);
}
function whip(g: Geo, x: number, y: number, z: number, len: number, back = 0.08, side = 0): void {
  g.push(x, y, z, -back, 0, side).mat(MAT.METAL, STEEL).cyl(0, 0.05, 0, 0.042, 0.034, 0.1, 'y', 6).mat(MAT.RUBBER, DARK).cyl(0, 0.15, 0, 0.024, 0.018, 0.12, 'y', 5)
    .cyl(0, 0.2 + len / 2, 0, 0.013, 0.006, len, 'y', 4, false).pop();
}
/** Ring turned about local Y from a closed outline of [radius, height] points, listed inner bottom, outer bottom, outer top, inner top. */
function lathe(g: Geo, loop: [number, number][], seg: number): void {
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2;
    for (let k = 0; k < loop.length; k++) {
      const [r0, y0] = loop[k], [r1, y1] = loop[(k + 1) % loop.length];
      g.quad([Math.sin(a) * r0, y0, Math.cos(a) * r0], [Math.sin(b) * r0, y0, Math.cos(b) * r0], [Math.sin(b) * r1, y1, Math.cos(b) * r1], [Math.sin(a) * r1, y1, Math.cos(a) * r1]);
    }
  }
}
/** Square bar between two points. */
function bar(g: Geo, a: V, b: V, w: number, h = w): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
  g.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, h, L, { ry: Math.atan2(dx, dz), rx: -Math.asin(dy / L) });
}
/** Ducted fan blowing down local -Y. */
function fan(g: Geo, R: number, h: number, blades: number): void {
  const seg = 18, q = R * 0.87;
  g.mat(MAT.PAINT, GREY); lathe(g, [[q, -h * 0.5], [R * 0.95, -h * 0.5], [R, -h * 0.1], [R, h * 0.28], [R * 0.95, h * 0.5], [q, h * 0.42]], seg);
  g.mat(MAT.PAINT, GREY_DK); lathe(g, [[R * 0.98, -h * 0.02], [R * 1.035, -h * 0.02], [R * 1.035, h * 0.16], [R * 0.98, h * 0.16]], seg);
  g.mat(MAT.FLAT, 0x101214).cyl(0, -h * 0.2, 0, q, q, 0.02, 'y', seg);
  g.mat(MAT.LIGHT, ARC); lathe(g, [[q * 0.88, -h * 0.17], [q, -h * 0.17], [q, -h * 0.08], [q * 0.88, -h * 0.08]], seg);
  g.cyl(0, -h * 0.46, 0, q * 0.8, q * 0.98, 0.04, 'y', seg);
  g.mat(MAT.METAL, 0x777b7f); for (let i = 0; i < blades; i++) { const a = (i / blades) * Math.PI * 2; g.box(Math.sin(a) * q * 0.56, h * 0.12, Math.cos(a) * q * 0.56, q * 0.3, 0.018, q * 0.8, { ry: a, rz: 0.36 }); }
  g.mat(MAT.PAINT, GREY_DK).cyl(0, h * 0.16, 0, q * 0.25, q * 0.14, h * 0.4, 'y', 10);
}
/** Scout lift gear, +X side: fans held off the hull on a pair of swept arms and canted outward. */
function outrigger(g: Geo, z: number, R: number): void {
  const x = 1.22 + R * 0.87, y = 0.82, s = Math.sign(z);
  g.mat(MAT.PAINT, GREY_DK).box(1.16, 0.9, z, 0.22, 0.34, 0.86, { bevel: 0.05 });
  g.mat(MAT.METAL, STEEL); for (const q of [-0.3, 0.3]) bar(g, [1.2, 1.0, z + q * 1.2], [x - R * 0.72, y + 0.06, z + q * 1.35], 0.1, 0.08);
  g.mat(MAT.RUBBER, DARK); bar(g, [1.2, 1.06, z - s * 0.1], [x - R * 0.9, y + 0.2, z - s * 0.06], 0.045);
  g.push(x, y, z, 0, 0, -0.2); fan(g, R, 0.36, 5);
  g.mat(MAT.FLAT, ORANGE).box(R * 1.03, 0.03, 0, 0.03, 0.1, 0.26);
  g.mat(MAT.METAL, 0x8d9092).box(0, 0.183, R * 0.91, 0.3, 0.012, 0.03).box(0, 0.183, -R * 0.91, 0.3, 0.012, 0.03);
  g.pop();
}
/** Sokol lift gear, +X side: a jointed leg pressing a heavy eight-sided repulsor pad towards the ground. */
function repulsor(g: Geo, z: number, R: number): void {
  const x = 1.2 + R * 0.78;
  g.push(x, 0, z, 0, Math.PI / 8);
  g.mat(MAT.FLAT, 0x17181a); lathe(g, [[R * 0.5, 0.33], [R * 0.86, 0.33], [R * 0.92, 0.4], [R * 0.5, 0.4]], 8);
  g.mat(MAT.LIGHT, ARC).cyl(0, 0.35, 0, R * 0.5, R * 0.5, 0.03, 'y', 8); lathe(g, [[R * 0.6, 0.395], [R * 0.965, 0.395], [R * 0.965, 0.45], [R * 0.6, 0.45]], 8);
  g.mat(MAT.PAINT, GREY_DK); lathe(g, [[R * 0.3, 0.45], [R * 1.02, 0.45], [R * 1.05, 0.55], [R * 0.9, 0.6], [R * 0.3, 0.6]], 8);
  g.mat(MAT.PAINT, GREY); lathe(g, [[R * 0.2, 0.6], [R * 0.84, 0.6], [R * 0.58, 0.69], [R * 0.2, 0.69]], 8);
  g.mat(MAT.LIGHT, ARC); lathe(g, [[R * 0.28, 0.685], [R * 0.44, 0.685], [R * 0.42, 0.71], [R * 0.3, 0.71]], 8);
  g.mat(MAT.METAL, STEEL).cyl(0, 0.72, 0, R * 0.26, R * 0.2, 0.12, 'y', 8);
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; g.box(Math.sin(a) * R * 0.88, 0.605, Math.cos(a) * R * 0.88, 0.05, 0.03, 0.05, { ry: a }); }
  g.pop();
  // leg: root casting, forearm, two rams and a feed hose
  g.mat(MAT.PAINT, GREY_DK).box(1.2, 1.0, z, 0.26, 0.36, 0.62, { bevel: 0.05 });
  g.mat(MAT.PAINT, GREY_LT); bar(g, [1.24, 1.08, z], [x + 0.02, 0.82, z], 0.22, 0.13);
  g.mat(MAT.METAL, STEEL).cyl(x, 0.82, z, 0.09, 0.09, 0.3, 'z', 8);
  for (const q of [-0.2, 0.2]) { g.mat(MAT.METAL, 0x9a9ea0); bar(g, [1.28, 0.92, z + q], [x - R * 0.2, 0.7, z + q], 0.05); }
  g.mat(MAT.RUBBER, DARK); bar(g, [1.3, 1.12, z - 0.17], [x, 0.92, z - 0.13], 0.045);
  g.mat(MAT.FLAT, ORANGE).box(x + R * 0.985, 0.5, z, 0.03, 0.06, 0.2);
}

interface Shape { roofBack: number; tailTop: V; doorBack: number; }

function chassis(r: () => number, sam: boolean): Geo {
  const g = new Geo();
  const s: Shape = sam ? { roofBack: -0.42, tailTop: [0.84, 1.44, -0.72], doorBack: -0.72 } : { roofBack: -1.58, tailTop: [0.86, 1.46, -2.44], doorBack: -2.0 };
  const N0: V = [0.7, 1.08, 2.76], N1: V = [1.21, 1.16, 2.42], B1: V = [1.22, 1.22, 0.95], B2: V = [1.22, 1.22, s.doorBack], B3: V = [1.14, 1.22, sam ? s.doorBack : -2.56];
  const W0: V = [0.98, 1.42, 1.04], R0: V = [0.74, 1.88, 0.22], R1: V = [0.74, 1.88, s.roofBack], T = s.tailTop;

  // belly: closed pan over a shallow rubber plenum with a lit hem
  g.mat(MAT.METAL, 0x2c2e2f).box(0, 0.81, 0, 0.95, 0.68, 4.8, { taper: [1.6, 0.92] });
  g.mat(MAT.RUBBER, 0x232426).box(0, 0.46, -0.05, 1.56, 0.24, 3.7, { taper: [1.12, 1.05], bevel: 0.04 }).mat(MAT.LIGHT, ARC).box(0, 0.35, -0.05, 1.62, 0.035, 3.5).mat(MAT.FLAT, 0x1c1e20).box(0, 0.345, -0.05, 1.48, 0.035, 3.34);
  for (const z of [-1.1, 0, 1.1]) g.mat(MAT.LIGHT, ARC).box(0, 0.335, z, 0.7, 0.03, 0.5);
  g.mirror(() => {
    g.mat(MAT.FLAT, 0x34363a); for (let i = 0; i < 7; i++) g.box(0.835, 0.47, -1.7 + i * 0.55, 0.04, 0.2, 0.05);
    if (sam) { repulsor(g, 1.7, 0.48); repulsor(g, -1.72, 0.57); } else { outrigger(g, 1.68, 0.43); outrigger(g, -1.66, 0.52); }
  });

  // lower body: unbroken flanks, the sills tuck in to shed blast
  g.mat(MAT.PAINT, GREY);
  g.profile([[-2.56, 1.22], [-2.6, 0.84], [-2.4, 0.66], [-2.0, 0.56], [1.95, 0.56], [2.3, 0.7], [2.42, 0.72], [2.42, 1.1], [0.95, 1.21]], 0, 2.44, { inset: (_z, y) => y < 0.6 ? 0.2 : y < 0.75 ? 0.08 : 0 });
  g.mirror(() => {
    // armoured step and sill boxes
    g.mat(MAT.METAL, STEEL).box(1.17, 0.52, 0, 0.24, 0.05, 1.5).box(1.12, 0.6, 0.55, 0.06, 0.14, 0.06).box(1.12, 0.6, -0.55, 0.06, 0.14, 0.06);
  });

  // nose
  const L0: V = [0.66, 0.66, 2.7], L1: V = [1.13, 0.72, 2.42], U: V = [0.6, 0.46, 2.3];
  g.mat(MAT.PAINT, GREY);
  g.quad(mx(L0), L0, N0, mx(N0)).quad(mx(U), U, L0, mx(L0));
  g.quad(mx(N0), N0, W0, mx(W0));
  g.mirror(() => { g.quad(L0, L1, N1, N0).tri(U, L1, L0).tri(N0, N1, W0).tri(N1, B1, W0); });
  // greenhouse
  g.quad(mx(W0), W0, R0, mx(R0)).quad(mx(R0), R0, R1, mx(R1)).quad(mx(R1), R1, T, mx(T));
  g.mirror(() => { g.quad(B1, B2, R1, R0).tri(W0, B1, R0).tri(B2, B3, T).tri(B2, T, R1); });
  if (!sam) g.quad(B3, mx(B3), mx(T), T);

  // windscreen: two flat panes, visor lip and wipers
  const ws: Q = [mx(W0), W0, R0, mx(R0)];
  pane(g, ws, 0.1, 0.465, 0.32, 0.8); pane(g, ws, 0.535, 0.9, 0.32, 0.8);
  g.mat(MAT.PAINT, GREY_DK).box(0, 1.905, 0.27, 1.5, 0.035, 0.2, { rx: 0.12 });
  g.mirror(() => { g.mat(MAT.RUBBER, DARK).push(0.42, 1.52, 0.955, -0.51, 0, 0.5).box(0, 0.16, 0.0, 0.022, 0.34, 0.022).pop(); });

  // bonnet: raised centre plate, louvres, chevron facing the sky so it reads from above
  const bn: Q = [mx(N0), N0, W0, mx(W0)];
  g.mat(MAT.PAINT, GREY_LT); plate(g, sub(bn, 0.16, 0.84, 0.1, 0.92), 0.035);
  for (const [a, b] of [[0.21, 0.36], [0.64, 0.79]] as const) for (let i = 0; i < 5; i++) { g.mat(MAT.METAL, DARK); const v = 0.52 + i * 0.066, q = sub(bn, a, b, v, v + 0.036); plate(g, q, 0.052); }
  chevron(g, sub(bn, 0.36, 0.64, 0.18, 0.5).map(p => [p[0], p[1] + 0.036, p[2] + 0.006]) as Q);
  // face: slotted grille, slit lamps, blackout lamps, winch bumper
  const fr: Q = [mx(L0), L0, N0, mx(N0)];
  g.mat(MAT.METAL, DARK); plate(g, sub(fr, 0.17, 0.83, 0.3, 0.88), 0.012);
  g.mat(MAT.PAINT, GREY_LT); for (let i = 0; i < 3; i++) plate(g, sub(fr, 0.17, 0.83, 0.36 + i * 0.18, 0.45 + i * 0.18), 0.045);
  g.mirror(() => {
    const ch: Q = [L0, L1, N1, N0];
    g.mat(MAT.METAL, DARK); plate(g, sub(ch, 0.1, 0.92, 0.5, 0.86), 0.02);
    g.mat(MAT.LIGHT, 0xfff0cf); plate(g, sub(ch, 0.16, 0.62, 0.62, 0.75), 0.032);
    g.mat(MAT.LIGHT, 0xd8781c); plate(g, sub(ch, 0.7, 0.86, 0.62, 0.75), 0.032);
    g.mat(MAT.METAL, STEEL).box(0.5, 0.62, 2.79, 0.07, 0.16, 0.2).mat(MAT.FLAT, 0x8c3a22).box(0.5, 0.58, 2.9, 0.045, 0.09, 0.08);
  });
  g.mat(MAT.PAINT, GREY_DK).box(0, 0.67, 2.79, 1.75, 0.17, 0.17, { bevel: 0.04 }).mat(MAT.METAL, DARK).box(0, 0.67, 2.88, 0.42, 0.1, 0.03).cyl(0, 0.67, 2.91, 0.035, 0.035, 0.3, 'x', 6);

  // sides: doors, slit windows, mirrors, handles
  g.mirror(() => {
    const sd: Q = [B1, B2, R1, R0], len = 0.95 - s.doorBack;
    const at = (z: number) => (0.95 - z) / len;
    const doors: [number, number][] = sam ? [[0.62, -0.42]] : [[0.66, -0.22], [-0.3, -1.14]];
    for (const [z0, z1] of doors) {
      g.mat(MAT.PAINT, GREY_LT);
      plate(g, [[1.22, 0.76, z0], [1.22, 0.76, z1], [1.22, 1.215, z1], [1.22, 1.215, z0]], 0.03);
      g.mat(MAT.METAL, DARK).box(1.265, 1.12, z1 + 0.14, 0.03, 0.045, 0.17).box(1.255, 0.86, z0 - 0.02, 0.05, 0.1, 0.06).box(1.255, 1.1, z0 - 0.02, 0.05, 0.1, 0.06);
      pane(g, sd, at(z0 - 0.13), at(z1 + 0.13), 0.38, 0.72);
      g.mat(MAT.METAL, STEEL); plate(g, sub(sd, at((z0 + z1) / 2) - 0.03, at((z0 + z1) / 2) + 0.03, 0.1, 0.17), 0.05);
    }
    // quarter light in the corner facet
    const m: V = [(W0[0] + B1[0] + R0[0]) / 3, (W0[1] + B1[1] + R0[1]) / 3, (W0[2] + B1[2] + R0[2]) / 3];
    const n = normal(W0, B1, R0), k = (p: V): V => { const q = lerp(m, p, 0.42); return [q[0] + n[0] * 0.015, q[1] + n[1] * 0.015, q[2] + n[2] * 0.015]; };
    g.mat(MAT.GLASS, GLASS).tri(k(W0), k(B1), k(R0));
    // mirrors
    g.mat(MAT.METAL, STEEL).box(1.25, 1.42, 1.02, 0.26, 0.03, 0.03, { rz: 0.35 }).mat(MAT.PAINT, GREY_DK).box(1.39, 1.5, 1.02, 0.17, 0.27, 0.07, { bevel: 0.02 }).mat(MAT.GLASS, 0x5c6a70).box(1.39, 1.5, 0.982, 0.13, 0.22, 0.01);
    // wire cutter up the windscreen edge
    g.mat(MAT.METAL, STEEL).box(0.93, 1.6, 1.16, 0.03, 0.42, 0.05, { rx: -0.35 });
    // body-side recognition chevron on the rear quarter, behind the doors
    chevron(g, [[1.222, 0.8, -0.84], [1.222, 1.12, -0.84], [1.222, 1.12, -0.52], [1.222, 0.8, -0.52]], sam ? 0.014 : 0.045);
    // smoke dischargers fanned on the front corners
    for (let i = 0; i < 3; i++) g.push(1.08, 1.3, 1.5 - i * 0.17, 0.75, 0.35 + i * 0.28).mat(MAT.METAL, DARK).cyl(0, 0.1, 0, 0.045, 0.045, 0.22, 'y', 7).pop();
    g.mat(MAT.PAINT, GREY_DK).box(1.08, 1.26, 1.33, 0.12, 0.09, 0.52);
    // tail lamps
    g.mat(MAT.METAL, DARK).box(0.98, 1.0, -2.595, 0.3, 0.15, 0.04).mat(MAT.LIGHT, 0xc3241a).box(1.03, 1.0, -2.62, 0.16, 0.07, 0.02).mat(MAT.LIGHT, 0xd8781c).box(0.9, 1.0, -2.62, 0.07, 0.07, 0.02);
    g.mat(MAT.METAL, STEEL).box(0.55, 0.72, -2.62, 0.06, 0.12, 0.14);
    // attitude jets in the tail
    g.mat(MAT.METAL, 0x35312d).box(0.86, 0.78, -2.7, 0.36, 0.17, 0.12, { bevel: 0.03 }).mat(MAT.LIGHT, BURN).box(0.86, 0.78, -2.765, 0.28, 0.09, 0.02).mat(MAT.METAL, STEEL); for (const x of [0.79, 0.93]) g.box(x, 0.78, -2.78, 0.02, 0.12, 0.05);
  });
  g.mat(MAT.PAINT, GREY_DK).box(0, 0.78, -2.62, 1.9, 0.15, 0.13, { bevel: 0.03 });
  // tow cable looped under the left door sill
  g.mat(MAT.METAL, 0x4b4a46).cyl(1.245, 0.71, 0, 0.018, 0.018, 1.5, 'z', 5);

  // roof edge clearance lamps and a GPS puck
  g.mirror(() => { g.mat(MAT.LIGHT, 0xd8781c).box(0.62, 1.935, 0.27, 0.1, 0.03, 0.05); });
  g.mat(MAT.RUBBER, 0x303234).cyl(0.52, 1.91, 0.02, 0.07, 0.055, 0.06, 'y', 8);

  if (sam) samDeck(g, r); else scoutRear(g, r, [mx(R1), R1, T, mx(T)]);
  return g;
}

function scoutRear(g: Geo, r: () => number, slopeIn: Q): void {
  // engine louvres on the fastback (corners reversed so the face looks up and back)
  const sl: Q = [slopeIn[2], slopeIn[3], slopeIn[0], slopeIn[1]];
  g.mat(MAT.PAINT, GREY_LT); plate(g, sub(sl, 0.12, 0.88, 0.1, 0.9), 0.03);
  g.mat(MAT.METAL, DARK); for (let i = 0; i < 6; i++) plate(g, sub(sl, 0.18, 0.82, 0.17 + i * 0.115, 0.23 + i * 0.115), 0.05);
  // roof hatch, mast collar
  g.mat(MAT.PAINT, GREY_LT).box(0.4, 1.9, -0.98, 0.5, 0.05, 0.42, { bevel: 0.02 }).mat(MAT.METAL, DARK).box(0.4, 1.94, -0.84, 0.16, 0.03, 0.04);
  g.mat(MAT.METAL, STEEL).cyl(-0.12, 1.98, -1.3, 0.17, 0.13, 0.24, 'y', 10).mat(MAT.PAINT, GREY_DK).box(-0.12, 1.91, -1.3, 0.44, 0.07, 0.44, { bevel: 0.02 });
  g.mirror(() => { g.mat(MAT.PAINT, GREY_DK).box(1.02, 1.32, -2.26, 0.2, 0.2, 0.42, { bevel: 0.03, taper: [0.8, 0.95] }); });
  // pusher fan with rudder vanes, jerrycans and a bedroll on the tail
  g.push(-0.14, 1.2, -2.68, -Math.PI / 2); fan(g, 0.42, 0.26, 7); g.pop();
  g.mat(MAT.PAINT, GREY_DK); for (const x of [-0.17, 0, 0.17]) g.box(-0.14 + x, 1.2, -2.84, 0.022, x ? 0.64 : 0.74, 0.12, { ry: 0.12 });
  g.mat(MAT.METAL, STEEL).box(-0.14, 1.2, -2.82, 0.76, 0.03, 0.03);
  for (const x of [0.52, 0.74]) g.mat(MAT.PAINT, r() < 0.5 ? GREY_DK : 0x64665a).box(x, 1.14, -2.7, 0.17, 0.44, 0.22, { bevel: 0.03 }).mat(MAT.METAL, DARK).box(x, 1.39, -2.7, 0.05, 0.05, 0.16);
  g.mat(MAT.METAL, STEEL).box(0.63, 1.1, -2.825, 0.46, 0.03, 0.015).box(0.63, 0.93, -2.72, 0.48, 0.04, 0.26);
  g.mat(MAT.FABRIC, CANVAS).cyl(-0.8, 1.3, -2.66, 0.11, 0.11, 0.24 + r() * 0.06, 'x', 8);
  // ears: long HF whips at the tail, VHF by the hatch, a jammer stub each side of the roof
  whip(g, 1.02, 1.42, -2.3, 2.2, 0.1, -0.05); whip(g, -1.02, 1.42, -2.3, 2.2, 0.1, 0.05);
  whip(g, 0.62, 1.88, -1.42, 1.25, 0.06, -0.03); whip(g, -1.13, 1.2, 1.12, 1.35, 0.12, 0.04);
  g.mirror(() => { g.mat(MAT.RUBBER, 0x303234).cyl(0.62, 2.0, -0.62, 0.045, 0.035, 0.24, 'y', 7); });
  // side exhaust shroud
  g.mat(MAT.METAL, 0x35312d).cyl(-1.16, 1.36, -1.86, 0.06, 0.06, 0.5, 'z', 8).mat(MAT.METAL, DARK).cyl(-1.16, 1.36, -2.115, 0.045, 0.045, 0.02, 'z', 8);
}

function samDeck(g: Geo, r: () => number): void {
  g.mat(MAT.PAINT, GREY).box(0, 1.31, -1.63, 2.34, 0.2, 1.84, { taper: [0.93, 0.98] });
  g.mat(MAT.METAL, 0x46494a).box(0, 1.415, -1.63, 1.95, 0.02, 1.66);
  for (let i = 0; i < 6; i++) g.mat(MAT.METAL, 0x54575a).box(0, 1.428, -0.94 - i * 0.27, 1.9, 0.012, 0.04);
  // cab rear bulkhead: vents and window
  g.mat(MAT.PAINT, GREY_DK).box(0, 1.66, -0.62, 0.9, 0.24, 0.1, { rx: 0.6 }).mat(MAT.METAL, DARK); for (let i = 0; i < 4; i++) g.box(-0.3 + i * 0.2, 1.68, -0.68, 0.12, 0.17, 0.05, { rx: 0.6 });
  g.mirror(() => {
    // tie-down lugs over the legs
    for (const z of [-0.86, -2.44]) g.mat(MAT.PAINT, GREY_DK).box(1.16, 1.3, z, 0.2, 0.2, 0.2, { bevel: 0.03 }).mat(MAT.METAL, STEEL).box(1.27, 1.3, z, 0.03, 0.09, 0.09);
    // low lockers
    g.mat(MAT.PAINT, GREY_LT).box(1.02, 1.49, -1.64, 0.24, 0.16, 1.1, { bevel: 0.03 }).mat(MAT.METAL, DARK); for (const z of [-1.34, -1.94]) g.box(1.148, 1.49, z, 0.02, 0.05, 0.12);
    // tail rail with a hazard stripe
    g.mat(MAT.FLAT, ORANGE).box(0.62, 1.33, -2.565, 0.5, 0.06, 0.02);
  });
  // power unit on the tail, cable reel, datalink ears
  g.mat(MAT.PAINT, GREY_LT).box(-0.28, 1.14, -2.72, 0.86, 0.42, 0.3, { bevel: 0.04 }).mat(MAT.METAL, DARK); for (let i = 0; i < 4; i++) g.box(-0.28, 1.02 + i * 0.075, -2.875, 0.62, 0.035, 0.015);
  g.mat(MAT.METAL, STEEL).cyl(0.52, 1.14, -2.72, 0.2, 0.2, 0.03, 'x', 10).cyl(0.82, 1.14, -2.72, 0.2, 0.2, 0.03, 'x', 10).mat(MAT.RUBBER, r() < 0.5 ? DARK : 0x2f2a22).cyl(0.67, 1.14, -2.72, 0.15, 0.15, 0.28, 'x', 10);
  // three-element datalink and long whips, kept outboard of the launcher's swing
  whip(g, -1.13, 1.2, 1.12, 1.9, 0.1, 0.05); whip(g, 1.13, 1.2, 1.12, 1.9, 0.1, -0.05); whip(g, 1.06, 1.4, -2.48, 1.7, 0.34, -0.4);
  g.mat(MAT.RUBBER, 0x303234); for (const x of [-0.5, -0.32, -0.14]) g.cyl(x, 1.94, -0.02, 0.035, 0.025, 0.14, 'y', 6);
  g.mat(MAT.METAL, 0x35312d).cyl(-1.2, 0.98, -0.86, 0.055, 0.055, 0.3, 'z', 7);
}

function gunStation(): { turret: Geo; gun: Geo } {
  const t = new Geo().mat(MAT.METAL, STEEL).cyl(0, 0.04, 0, 0.44, 0.42, 0.08, 'y', 16);
  t.mat(MAT.PAINT, GREY_DK).box(0, 0.16, -0.04, 0.62, 0.18, 0.7, { bevel: 0.03, taper: [0.8, 0.8] });
  t.mirror(() => { t.mat(MAT.PAINT, GREY); t.profile([[-0.34, 0.2], [0.34, 0.2], [0.5, 0.34], [0.12, 0.62], [-0.34, 0.56]], 0.25, 0.09); });
  // sight head on the right, ammunition bin on the left
  t.mat(MAT.PAINT, GREY_LT).box(-0.44, 0.42, 0.06, 0.26, 0.3, 0.4, { bevel: 0.03 }).mat(MAT.GLASS, 0x31424a).box(-0.49, 0.46, 0.265, 0.1, 0.12, 0.02).mat(MAT.GLASS, 0x5a2320).box(-0.375, 0.46, 0.265, 0.06, 0.08, 0.02).mat(MAT.PAINT, GREY_DK).box(-0.44, 0.585, 0.12, 0.28, 0.025, 0.42);
  t.mat(MAT.PAINT, GREY).box(0.45, 0.38, -0.06, 0.26, 0.32, 0.5, { bevel: 0.04 }).mat(MAT.METAL, DARK).box(0.45, 0.55, -0.06, 0.18, 0.02, 0.36);
  t.mat(MAT.RUBBER, DARK).cyl(0.3, 0.72, -0.26, 0.012, 0.006, 0.42, 'y', 4);
  const g = new Geo().mat(MAT.METAL, 0x303234).box(0, 0, -0.06, 0.15, 0.18, 0.72, { bevel: 0.02 }).box(0.15, 0.02, 0.02, 0.2, 0.08, 0.16);
  g.cyl(0, 0.01, 0.55, 0.055, 0.05, 0.55, 'z', 8).cyl(0, 0.01, 1.05, 0.032, 0.028, 0.7, 'z', 8).box(0, 0.01, 1.42, 0.085, 0.085, 0.16, { bevel: 0.015 }).mat(MAT.METAL, 0x101112).cyl(0, 0.01, 1.505, 0.02, 0.02, 0.012, 'z', 6);
  return { turret: t, gun: g };
}

function sensorMast(): Geo {
  // the tube runs down inside the hull, so a 1.5 m raise never shows its foot
  const m = new Geo().mat(MAT.METAL, 0x85898b).cyl(0, -0.4, 0, 0.075, 0.07, 1.96, 'y', 10).mat(MAT.RUBBER, DARK).cyl(0.085, -0.4, 0, 0.016, 0.016, 1.9, 'y', 4);
  m.mat(MAT.METAL, STEEL).cyl(0, 0.58, 0, 0.12, 0.15, 0.1, 'y', 8);
  // optics block
  m.mat(MAT.PAINT, GREY_LT).box(0, 0.81, 0, 0.62, 0.36, 0.44, { bevel: 0.05, taper: [0.88, 0.86] }).mat(MAT.PAINT, GREY_DK).box(0, 1.0, 0.06, 0.6, 0.03, 0.5);
  m.mat(MAT.METAL, DARK).cyl(-0.15, 0.82, 0.21, 0.125, 0.125, 0.08, 'z', 10).cyl(0.14, 0.87, 0.21, 0.075, 0.075, 0.08, 'z', 8).cyl(0.14, 0.72, 0.21, 0.05, 0.05, 0.08, 'z', 7);
  m.mat(MAT.GLASS, 0x3c5a66).cyl(-0.15, 0.82, 0.252, 0.1, 0.1, 0.01, 'z', 10).cyl(0.14, 0.87, 0.252, 0.055, 0.055, 0.01, 'z', 8).mat(MAT.GLASS, 0x6b2622).cyl(0.14, 0.72, 0.252, 0.035, 0.035, 0.01, 'z', 7);
  // ground radar panels facing out each side
  m.mirror(() => { m.push(0.4, 0.83, -0.02, 0, 0.85, 0).mat(MAT.METAL, STEEL).box(0, 0, -0.05, 0.08, 0.1, 0.12).mat(MAT.PAINT, GREY).box(0.03, 0, 0.03, 0.34, 0.46, 0.06, { bevel: 0.02 }).mat(MAT.FLAT, 0x484c4e).box(0.03, 0, 0.066, 0.27, 0.38, 0.012).pop(); });
  // direction-finding crown: four dipoles on a cross, a whip in the middle
  m.mat(MAT.METAL, STEEL).cyl(0, 1.12, 0, 0.045, 0.035, 0.24, 'y', 8).box(0, 1.23, 0, 0.92, 0.035, 0.035, { ry: Math.PI / 4 }).box(0, 1.23, 0, 0.92, 0.035, 0.035, { ry: -Math.PI / 4 });
  for (const x of [-0.32, 0.32]) for (const z of [-0.32, 0.32]) m.mat(MAT.RUBBER, 0x303234).cyl(x, 1.23, z, 0.024, 0.024, 0.44, 'y', 6);
  m.mat(MAT.RUBBER, DARK).cyl(0, 1.6, 0, 0.018, 0.008, 0.74, 'y', 5);
  return m;
}

function launcher(): { turret: Geo; gun: Geo; tubes: V[] } {
  const t = new Geo().mat(MAT.METAL, STEEL).cyl(0, 0.05, 0, 0.6, 0.58, 0.1, 'y', 18);
  t.mat(MAT.PAINT, GREY).box(0, 0.21, -0.04, 1.3, 0.24, 0.96, { bevel: 0.05, taper: [0.95, 0.8] });
  t.mirror(() => {
    t.mat(MAT.PAINT, GREY).profile([[-0.62, 0.2], [0.34, 0.2], [0.2, 0.62], [-0.12, 1.3], [-0.42, 1.3], [-0.58, 1.0]], 0.62, 0.13);
    t.mat(MAT.METAL, STEEL).cyl(0.7, 1.14, -0.28, 0.13, 0.13, 0.06, 'x', 10).mat(MAT.PAINT, GREY_DK).box(0.695, 0.6, -0.12, 0.03, 0.4, 0.3);
    // elevation ram
    t.push(0.42, 0.28, 0.34, 0.12).mat(MAT.METAL, 0x9a9ea0).cyl(0, 0.24, 0, 0.032, 0.032, 0.5, 'y', 7).mat(MAT.METAL, STEEL).cyl(0, 0.1, 0, 0.055, 0.055, 0.26, 'y', 7).pop();
  });
  // tracker: flat radar face to the left, thermal ball to the right
  t.mat(MAT.METAL, STEEL).box(0.76, 0.86, 0.02, 0.2, 0.07, 0.1).push(0.98, 0.9, 0.08, -0.14).mat(MAT.PAINT, GREY_LT).box(0, 0, 0, 0.38, 0.62, 0.14, { bevel: 0.045 }).mat(MAT.FLAT, 0x3f4446).box(0, 0, 0.075, 0.29, 0.52, 0.012).pop();
  t.mat(MAT.METAL, STEEL).box(-0.78, 0.86, 0, 0.22, 0.07, 0.1).mat(MAT.PAINT, GREY_LT).box(-0.94, 0.86, 0.02, 0.22, 0.3, 0.32, { bevel: 0.05 }).mat(MAT.GLASS, 0x3c5a66).cyl(-0.94, 0.89, 0.185, 0.065, 0.065, 0.02, 'z', 9).mat(MAT.GLASS, 0x6b2622).box(-0.94, 0.77, 0.185, 0.07, 0.04, 0.02);
  // IFF bar and link mast on the yoke
  t.mat(MAT.RUBBER, 0x303234).cyl(-0.62, 1.52, -0.3, 0.022, 0.012, 0.46, 'y', 5).cyl(0.62, 1.52, -0.3, 0.022, 0.012, 0.46, 'y', 5);

  const g = new Geo(), s = 0.45, a = 0.24, z0 = -0.84, z1 = 1.98, L = z1 - z0, zc = (z0 + z1) / 2, tubes: V[] = [];
  g.mat(MAT.METAL, DARK).box(0, 0, zc, 0.3, 0.3, L - 0.2);
  for (const y of [a, -a]) for (const x of [-a, a]) {
    g.mat(MAT.PAINT, GREY_LT).box(x, y, zc, s, s, L, { bevel: 0.035 });
    // recessed-look muzzle cover: dark rim, pale frangible lid pressed with a cross
    g.mat(MAT.METAL, DARK).box(x, y, z1 + 0.005, s - 0.05, s - 0.05, 0.03).mat(MAT.FLAT, 0xb3b1a6).box(x, y, z1 + 0.022, s - 0.12, s - 0.12, 0.03).mat(MAT.FLAT, 0x8d8b82).box(x, y, z1 + 0.036, s - 0.13, 0.025, 0.016).box(x, y, z1 + 0.036, 0.025, s - 0.13, 0.016);
    g.mat(MAT.METAL, STEEL).box(x, y, z0 - 0.02, s - 0.08, s - 0.08, 0.05).cyl(x, y, z0 - 0.06, 0.12, 0.14, 0.06, 'z', 8);
    tubes.push([x, y, z1 + 0.06]);
  }
  // strapping frames, trunnion, spine
  for (const z of [-0.62, 0.0, 0.92, 1.76]) g.mat(MAT.PAINT, GREY_DK).box(0, 0.476, z, 0.98, 0.035, 0.1).box(0, -0.476, z, 0.98, 0.035, 0.1).box(0.476, 0, z, 0.035, 0.98, 0.1).box(-0.476, 0, z, 0.035, 0.98, 0.1);
  g.mat(MAT.METAL, STEEL).cyl(0, 0, 0, 0.09, 0.09, 1.14, 'x', 8).box(0, 0.5, 0.5, 0.08, 0.05, 1.9);
  g.mirror(() => {
    chevron(g, [[0.468, 0.09, 1.2], [0.468, 0.39, 1.2], [0.468, 0.39, 1.52], [0.468, 0.09, 1.52]]);
    g.mat(MAT.FLAT, 0xb3b1a6).box(0.467, 0.3, 0.45, 0.008, 0.035, 0.5).box(0.467, 0.23, 0.55, 0.008, 0.035, 0.3).mat(MAT.RUBBER, DARK).cyl(0.485, -0.06, 0.45, 0.018, 0.018, 1.7, 'z', 4);
  });
  return { turret: t, gun: g, tubes };
}

export const budget = 8500;
export const models: Record<string, (r: () => number) => Model> = {
  hawkei_e: r => {
    const { turret, gun } = gunStation();
    return {
      parts: [
        { name: 'hull', geo: chassis(r, false) },
        { name: 'turret', geo: turret, pivot: [0, 1.88, -0.3] },
        { name: 'gun', geo: gun, pivot: [0, 0.44, 0.1], parent: 'turret' },
        { name: 'mast', geo: sensorMast(), pivot: [-0.12, 1.88, -1.3] },
      ],
      muzzles: [{ part: 'gun', at: [0, 0.01, 1.53] }], exhaust: [-1.16, 1.36, -2.15],
    };
  },
  nasams_e: r => {
    const { turret, gun, tubes } = launcher();
    return {
      parts: [
        { name: 'hull', geo: chassis(r, true) },
        { name: 'turret', geo: turret, pivot: [0, 1.42, -1.58] },
        { name: 'gun', geo: gun, pivot: [0, 1.14, -0.28], parent: 'turret' },
      ],
      muzzles: tubes.map(at => ({ part: 'gun', at })), exhaust: [-1.2, 0.98, -1.05],
    };
  },
};
