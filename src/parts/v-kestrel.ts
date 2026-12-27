// Kestrel Gunship: the Meridian Pact's tilt-fan attack aircraft.
// Drawn from the bird: a hooked beak, two hooded eyes under a hard brow, dark "tear" stripes down the cheeks,
// hunched shoulders, forward-swept wings that clutch two big ducted fans, claw feet and a splayed twin-fin tail over a vectoring jet.
import { Geo, MAT, type Model } from '../render/kit';
import { airman, panel } from '../render/airframe';
export const budget = 8500;

type V = [number, number, number];
const GREY = 0x6d6f70, GREY_D = 0x5b5d5f, GREY_L = 0x7b7d7c, STEEL = 0x3b3d3f, DARK = 0x1b1c1e, ORANGE = 0xe0672a, TEAR = 0x2b2d30, SOOT = 0x2a2826, GLOW = 0xff8a3c, CORE = 0xffd9a0;

/** One cross-section of the fuselage: half widths and heights of an eight-sided ring. */
interface Sec { z: number; wt: number; yt: number; wm: number; yu: number; yl: number; wb: number; yb: number }
const sec = (z: number, wt: number, yt: number, wm: number, yu: number, yl: number, wb: number, yb: number): Sec => ({ z, wt, yt, wm, yu, yl, wb, yb });
const ring = (s: Sec): V[] => [[s.wb, s.yb, s.z], [s.wm, s.yl, s.z], [s.wm, s.yu, s.z], [s.wt, s.yt, s.z], [-s.wt, s.yt, s.z], [-s.wm, s.yu, s.z], [-s.wm, s.yl, s.z], [-s.wb, s.yb, s.z]];

/** Convex polygon, wound to face away from ctr. */
function face(g: Geo, p: V[], ctr: V): void {
  const [a, b, c] = p;
  const n: V = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
  const m: V = [0, 0, 0]; for (const q of p) for (let i = 0; i < 3; i++) m[i] += q[i] / p.length;
  const q = n[0] * (m[0] - ctr[0]) + n[1] * (m[1] - ctr[1]) + n[2] * (m[2] - ctr[2]) < 0 ? [...p].reverse() : p;
  for (let i = 1; i < q.length - 1; i++) g.tri(q[0], q[i], q[i + 1]);
}
const middle = (...l: V[][]): V => { const f = l.flat(), m: V = [0, 0, 0]; for (const q of f) for (let i = 0; i < 3; i++) m[i] += q[i] / f.length; return m; };
/** Solid between two polygons with the same number of corners. */
function solid(g: Geo, a: V[], b: V[]): void {
  const c = middle(a, b); face(g, a, c); face(g, b, c);
  for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; face(g, [a[i], a[j], b[j], b[i]], c); }
}
/** Flat-faceted skin through a row of sections, front to back, with both ends closed. */
function loft(g: Geo, ss: Sec[]): void {
  for (let i = 0; i < ss.length - 1; i++) {
    const a = ring(ss[i]), b = ring(ss[i + 1]), c = middle(a, b);
    for (let k = 0; k < 8; k++) { const j = (k + 1) % 8; face(g, [a[k], a[j], b[j], b[k]], c); }
  }
  const f = ring(ss[0]), e = ring(ss[ss.length - 1]); face(g, f, middle(f, ring(ss[1]))); face(g, e, middle(e, ring(ss[ss.length - 2])));
}
/** Square bar between two points: canopy frames, struts, braces. */
function bar(g: Geo, a: V, b: V, w: number, h = w): void {
  const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(d[1] / L), Math.atan2(d[0], d[2])).box(0, 0, 0, w, h, L).pop();
}

const BODY: Sec[] = [
  sec(6.05, .10, 1.68, .16, 1.5, 1.2, .08, 1.02),     // the hook
  sec(5.75, .27, 1.97, .40, 1.72, 1.36, .22, 1.2),
  sec(5.05, .52, 2.22, .80, 1.86, 1.45, .46, 1.18),
  sec(4.2, .80, 2.36, 1.12, 2.0, 1.48, .66, 1.1),
  sec(2.3, .98, 2.5, 1.36, 2.14, 1.5, .84, 1.04),
  sec(-0.6, .98, 2.6, 1.36, 2.2, 1.5, .84, 1.04),
  sec(-2.4, .84, 2.8, 1.12, 2.44, 1.62, .66, 1.26),
  sec(-4.2, .56, 2.84, .84, 2.6, 1.9, .5, 1.62),
  sec(-5.5, .42, 2.78, .62, 2.62, 2.06, .4, 1.86),
];
/** Half width of the flank at z. */
const flank = (z: number): number => { for (let i = 1; i < BODY.length; i++) { const a = BODY[i - 1], b = BODY[i]; if (z >= b.z) return a.wm + (b.wm - a.wm) * (a.z - z) / (a.z - b.z); } return BODY[BODY.length - 1].wm; };
/** Thin plate lying on both flanks. Points are [z, y]. */
const onFlank = (g: Geo, pts: [number, number][], out = 0.012): void => { g.mirror(() => face(g, pts.map(([z, y]): V => [flank(z) + out, y, z]), [0, 2, 0])); };

function buildHull(r: () => number, glass: Geo): Geo {
  const g = new Geo().mat(MAT.PAINT, GREY);
  loft(g, BODY);
  g.mat(MAT.FLAT, TEAR);                                                                    // dark horn of the beak
  loft(g, [sec(6.18, .05, 1.52, .08, 1.38, 1.1, .03, .97), sec(6.09, .11, 1.68, .17, 1.51, 1.18, .08, 1.0), sec(5.86, .235, 1.9, .355, 1.67, 1.3, .19, 1.13)]);

  // --- head: glazing, then the armoured frame over it ---
  // The two "eyes": low at the centre post, high at the temple, so the machine glares.
  const N: V = [0, 2.34, 4.72], T: V = [0, 3.16, 3.42], RB: V = [0, 3.3, 1.7];
  const cb: V = [.86, 2.3, 4.12], ct: V = [.70, 3.24, 2.98], sb: V = [1.08, 2.42, 1.7], st: V = [.74, 3.3, 1.7];
  g.mirror(() => {
    const c: V = [0, 2.5, 2.6];
    glass.mat(MAT.GLASS, 0x1d2b31); for (const f of [[N, cb, ct, T], [cb, sb, st, ct]]) { face(glass, f, c); face(glass, f.map(([x, y, z]): V => [-x, y, z]), c); }
    g.mat(MAT.PAINT, GREY_D); face(g, [T, ct, st, RB], c);
    bar(g, cb, ct, .09, .11); bar(g, cb, sb, .09, .1); bar(g, ct, st, .1, .09); bar(g, N, cb, .1, .1);
    bar(g, [1.0, 2.37, 2.86], [.735, 3.26, 2.42], .08, .1);                                // door post
    // brow plate: overhangs the windscreen
    g.mat(MAT.PAINT, GREY_L);
    solid(g, [[0, 2.95, 4.12], [.92, 3.31, 3.2], [.92, 3.34, 1.75], [0, 3.36, 1.75]], [[0, 3.1, 3.98], [.8, 3.44, 3.1], [.76, 3.44, 1.75], [0, 3.5, 1.75]]);
    // armoured sill below the side glass
    g.mat(MAT.PAINT, GREY_D); solid(g, [[1.02, 2.24, 4.05], [1.36, 2.1, 2.3], [1.36, 2.12, 1.6], [1.0, 2.24, 1.6]], [[.95, 2.36, 4.0], [1.17, 2.44, 2.3], [1.17, 2.46, 1.6], [.95, 2.46, 1.6]]);
    // wiper
    g.mat(MAT.METAL, DARK); bar(g, [.2, 2.44, 4.68], [.52, 2.85, 3.98], .025);
  });
  g.mat(MAT.PAINT, GREY_D); bar(g, N, [0, 3.06, 3.58], .13, .12);
  // cabin behind the eyes: two crew side by side, lit from below by their displays
  g.mat(MAT.FLAT, 0x121416).box(0, 2.44, 2.9, 1.66, .05, 2.5, { rx: .06 }).box(0, 2.88, 1.72, 1.5, .86, .05); panel(g, 2.52, 3.78, 1.3, 0xff8a3c);
  airman(g, .4, 2.9, 2.9, .12, 'pact', .12); airman(g, -.4, 2.9, 2.9, -.3, 'pact', .12);

  // cheek stripes: the kestrel's tear mark, and the orange chevron across the beak
  g.mat(MAT.FLAT, TEAR);
  onFlank(g, [[4.18, 2.0], [3.55, 2.05], [3.1, 1.49], [3.62, 1.485]]);
  g.mirror(() => face(g, [[1.13, 2.01, 4.18], [.815, 2.375, 4.18], [.86, 2.41, 3.62], [1.205, 2.06, 3.55]], [0, 2, 3.9]));
  g.mat(MAT.FLAT, ORANGE);
  g.mirror(() => {                                                                          // follows the top facet of the nose
    const y = (z: number): number => 2.22 + (5.05 - z) / .85 * .14 + .014;
    face(g, [[0, y(4.98), 4.98], [0, y(4.76), 4.76], [.5, y(4.3), 4.3], [.5, y(4.52), 4.52]], [0, 1.8, 4.6]);
  });
  // sensor windows low in the beak, either side
  g.mirror(() => {
    g.push(.36, 1.6, 5.72, 0, .62).mat(MAT.PAINT, GREY_D).box(.05, 0, 0, .36, .3, .3, { bevel: .04 }).mat(MAT.GLASS, 0x3a1d14).box(.05, 0, .16, .24, .18, .02).pop();
    g.mat(MAT.LIGHT, 0xfff0cf).cyl(.5, 1.33, 5.2, .075, .075, .1, 'z', 8);
    g.mat(MAT.METAL, STEEL); bar(g, [.26, 1.86, 5.82], [.3, 1.9, 6.75], .025);             // pitot probes
  });
  // chin ring that carries the gun
  g.mat(MAT.METAL, STEEL).cyl(0, 1.07, 4.0, .4, .5, .16, 'y', 14);

  // --- shoulders: dorsal hump and the two lift engines ---
  g.mat(MAT.PAINT, GREY);
  loft(g, [sec(1.8, .5, 3.46, .74, 3.3, 2.6, .8, 2.4), sec(.7, .46, 3.68, .78, 3.4, 2.6, .8, 2.4), sec(-1.2, .4, 3.66, .74, 3.4, 2.6, .8, 2.4), sec(-3.0, .24, 3.36, .5, 3.1, 2.7, .6, 2.6), sec(-5.2, .08, 2.98, .2, 2.88, 2.72, .24, 2.66)]);
  g.mirror(() => {
    g.push(1.12, 2.98, -.45, 0, .05).mat(MAT.PAINT, GREY_D);
    loft(g, [sec(1.75, .3, .36, .42, .2, -.22, .3, -.38), sec(1.2, .38, .46, .54, .26, -.28, .38, -.46), sec(-1.3, .36, .44, .5, .24, -.26, .36, -.44), sec(-2.7, .2, .2, .3, .1, -.2, .2, -.3)]);
    g.mat(MAT.METAL, DARK).box(0, 0, 1.76, .62, .52, .04, { bevel: .015 });                // intake mouth
    g.mat(MAT.PAINT, GREY_L).box(0, .34, 1.85, .84, .08, .3).box(.4, 0, 1.85, .07, .64, .26).box(-.4, 0, 1.85, .07, .64, .26).box(0, -.33, 1.85, .84, .08, .24);
    g.mat(MAT.METAL, STEEL); for (const y of [-.16, 0, .16]) g.box(0, y, 1.8, .6, .03, .05);
    g.mat(MAT.METAL, SOOT).box(0, -.04, -2.72, .5, .38, .3, { bevel: .04 }).mat(MAT.LIGHT, GLOW).box(0, -.04, -2.88, .36, .2, .02);   // hot slot
    g.pop();
    g.mat(MAT.METAL, DARK); for (let i = 0; i < 4; i++) g.box(.6, 3.54, .5 - i * .3, .2, .025, .16, { rz: -.75 });   // cooling louvres
  });
  // overlapping back plates, like a wasp's abdomen
  for (let i = 0; i < 5; i++) {
    const z = -1.0 - i * .86, top = (q: number): number => q > -1.2 ? 3.67 : q > -3 ? 3.66 + (q + 1.2) * .167 : 3.36 + (q + 3) * .173, w = .4 - i * .058;
    const plate = (h: number): V[] => [[-w, top(z - .1) + h, z - .1], [0, top(z + .22) + h, z + .22], [w, top(z - .1) + h, z - .1], [w * .75, top(z - .6) + h, z - .6], [-w * .75, top(z - .6) + h, z - .6]];
    g.mat(MAT.PAINT, i % 2 ? GREY_L : TEAR); solid(g, plate(.05), plate(-.12));
  }
  // strakes running from the intakes to the temples: mandibles from above
  g.mirror(() => { g.mat(MAT.PAINT, GREY_D); solid(g, [[1.3, 2.62, .6], [2.0, 2.62, .9], [1.75, 2.6, 2.3], [1.42, 2.56, 3.5], [1.15, 2.6, 2.2]], [[1.3, 2.5, .6], [2.0, 2.56, .9], [1.75, 2.54, 2.3], [1.42, 2.52, 3.5], [1.15, 2.44, 2.2]]); });

  // --- forward-swept wings, drooped like a mantling hawk, ending in the tilt bearings ---
  g.mirror(() => {
    const sect = (x: number, y: number, zf: number, zb: number, t: number): V[] => { const L = zf - zb; return [[x, y, zf], [x, y + t, zf - L * .3], [x, y + t * .5, zb], [x, y - t * .5, zb], [x, y - t * .8, zf - L * .3]]; };
    g.mat(MAT.PAINT, GREY); solid(g, sect(1.3, 3.0, .3, -3.1, .24), sect(2.95, FAN[1], 1.62, -.12, .19));
    g.mat(MAT.PAINT, GREY_D); solid(g, sect(1.45, 3.0, .75, -.6, .32), sect(2.5, FAN[1] + .06, 1.5, .1, .24));   // armoured spar
    g.mat(MAT.FLAT, ORANGE); face(g, [[1.75, 3.2, -1.75], [2.75, 2.93, -.3], [2.75, 2.93, -.62], [1.75, 3.17, -2.07]], [2, 2, -1]);
    g.mat(MAT.METAL, STEEL).cyl(2.95, FAN[1], FAN[2], .34, .3, .24, 'x', 12);                // tilt bearing
    // inner pylon: rail gun, two long bare rails out of an armoured breech
    g.mat(MAT.PAINT, GREY_D).box(1.95, 2.45, .05, .14, .75, 1.1, { taper: [1, 1.1] });
    g.mat(MAT.PAINT, GREY_L).box(1.95, 1.88, -.05, .48, .5, 2.0, { bevel: .1 });
    g.mat(MAT.PAINT, GREY_D).box(1.95, 1.88, -1.15, .34, .36, .34, { bevel: .06 }).box(1.95, 1.88, 1.05, .38, .4, .3, { bevel: .06 });
    g.mat(MAT.METAL, STEEL).box(1.95, 2.02, 2.2, .24, .1, 2.3).box(1.95, 1.74, 2.2, .24, .1, 2.3);
    for (let i = 0; i < 4; i++) g.box(1.95, 1.88, 1.4 + i * .6, .32, .46, .12, { bevel: .03 });
    g.mat(MAT.LIGHT, GLOW).box(1.95, 1.88, 2.15, .1, .12, 2.1);                               // charge line between the rails
    for (let i = 0; i < 4; i++) g.box(2.195, 1.9, .45 - i * .28, .015, .16, .1);              // capacitor lamps
    // outer pylon: four missiles in a box
    g.mat(MAT.PAINT, GREY_D).box(2.55, 2.4, -.35, .12, .6, .8);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const x = 2.43 + i * .25, y = 2.04 - j * .25, z = -.74 - j * .1;
      g.mat(MAT.PAINT, j ? GREY : GREY_L).box(x, y, z, .235, .235, 1.6).mat(MAT.FLAT, 0x121314).box(x, y, z + .805, .165, .165, .02).box(x, y, z - .805, .165, .165, .02);
    }
    g.mat(MAT.FLAT, ORANGE).box(2.555, 1.915, -.2, .51, .51, .05);                             // live-round band
  });

  // --- claw feet: one under the chin, two on armoured thighs ---
  const claw = (x: number, z: number, k: number): void => {                                   // sole on the ground, three toes forward, one spur
    g.mat(MAT.METAL, STEEL).box(x, .11, z, .24 * k, .2, .34 * k, { taper: [.7, .7] });
    for (const a of [-.5, 0, .5]) g.push(x, 0, z, 0, a).box(0, .06, .38 * k, .11 * k, .12, .5 * k, { taper: [.6, .8] }).pop();
    g.box(x, .06, z - .3 * k, .1 * k, .12, .34 * k, { taper: [.6, .8] });
  };
  g.mat(MAT.METAL, STEEL); bar(g, [0, 1.1, 2.0], [0, .16, 2.25], .17); claw(0, 2.25, 1);
  g.mat(MAT.PAINT, GREY); solid(g, [[-.2, 1.0, 1.75], [.2, 1.0, 1.75], [.17, 1.0, 2.3], [-.17, 1.0, 2.3]], [[-.12, .42, 2.05], [.12, .42, 2.05], [.1, .42, 2.36], [-.1, .42, 2.36]]);
  g.mat(MAT.PAINT, GREY_D).box(0, 1.0, 2.05, .4, .2, .9, { bevel: .05 });
  g.mirror(() => {
    g.mat(MAT.PAINT, GREY_D); solid(g, [[1.0, 1.7, -.9], [1.0, 1.7, -2.2], [1.36, 1.62, -2.0], [1.36, 1.62, -1.1]], [[.9, 1.02, -.8], [.8, 1.12, -2.5], [1.44, 1.06, -2.2], [1.44, 1.04, -1.0]]);
    g.mat(MAT.PAINT, GREY); solid(g, [[1.2, 1.2, -1.1], [1.2, 1.2, -1.8], [1.42, 1.2, -1.8], [1.42, 1.2, -1.1]], [[1.42, .2, -2.0], [1.42, .16, -2.22], [1.58, .16, -2.22], [1.58, .2, -2.0]]);
    g.mat(MAT.METAL, 0x8a8c8c); bar(g, [1.3, 1.1, -2.15], [1.5, .3, -2.25], .07);
    claw(1.5, -2.1, 1);
  });

  // --- tail: splayed twin fins over the vectoring nozzle ---
  g.mirror(() => {
    g.push(.5, 2.62, 0, 0, 0, -.72);
    const fin = (x: number, k: number): V[] => [[x, 0, -3.0 - k], [x, .5, -3.9 - k], [x, 2.15, -5.55 - k], [x, 2.15, -6.5 + k], [x, .5, -5.7 + k], [x, 0, -5.3 + k]];
    const A = fin(-.07, 0), B = fin(.07, .04);
    g.mat(MAT.PAINT, GREY); solid(g, [A[1], A[2], A[3], A[4]], [B[1], B[2], B[3], B[4]]); solid(g, [A[0], A[1], A[4], A[5]], [B[0], B[1], B[4], B[5]]);
    g.mat(MAT.FLAT, ORANGE);                                                                 // chevron on both faces
    for (const x of [-.082, .082]) { const cv = (y: number, z: number): V => [x, y, z], c: V = [0, 1.3, -5.3]; face(g, [cv(1.75, -5.95), cv(1.3, -5.0), cv(1.3, -5.32), cv(1.75, -6.24)], c); face(g, [cv(.85, -5.35), cv(1.3, -5.0), cv(1.3, -5.32), cv(.85, -5.67)], c); }
    g.mat(MAT.LIGHT, 0xff4a30).box(0, 2.18, -6.1, .08, .07, .2);
    g.pop();
    g.mat(MAT.PAINT, GREY_D); solid(g, [[.5, 2.0, -4.2], [.62, 2.0, -4.2], [.62, 2.0, -5.3], [.5, 2.0, -5.3]], [[.95, 1.35, -5.1], [1.0, 1.35, -5.1], [1.0, 1.35, -5.75], [.95, 1.35, -5.75]]);   // ventral fins
  });
  g.push(0, 2.34, -5.45, -.12);                                                              // drooped nozzle: ring, petals, fire
  g.mat(MAT.METAL, STEEL).cyl(0, 0, -.1, .5, .56, .3, 'z', 14).mat(MAT.LIGHT, GLOW).cyl(0, 0, -.42, .4, .4, .04, 'z', 14).mat(MAT.LIGHT, CORE).cyl(0, 0, -.52, .2, .24, .2, 'z', 10);
  for (let i = 0; i < 10; i++) g.push(0, 0, -.25, 0, 0, i / 10 * Math.PI * 2).mat(MAT.METAL, i % 2 ? SOOT : 0x4b4844).box(0, .47, -.36, .31, .05, .78, { rx: .1 }).pop();
  g.pop();

  // --- surface: chevrons, doors, seams, aerials, dispensers ---
  g.mat(MAT.FLAT, ORANGE);
  for (const [y0, y1] of [[2.56, 2.33], [2.1, 2.33]] as const) onFlank(g, [[-3.6, y0], [-3.95, y0], [-3.55, y1], [-3.2, y1]]);
  g.mat(MAT.METAL, 0x303234);
  onFlank(g, [[2.5, 2.1], [2.46, 2.1], [2.46, 1.54], [2.5, 1.54]]); onFlank(g, [[1.52, 2.1], [1.48, 2.1], [1.48, 1.54], [1.52, 1.54]]); onFlank(g, [[2.5, 1.58], [1.5, 1.58], [1.5, 1.54], [2.5, 1.54]]);
  g.mirror(() => {
    g.box(1.375, 1.86, 1.68, .03, .05, .16);
    g.mat(MAT.PAINT, GREY_D).box(1.36, 1.42, 1.98, .16, .05, .5);                            // boarding step
    g.mat(MAT.PAINT, GREY_L).box(.99, 2.22, -2.75, .16, .42, .62, { bevel: .03, ry: -.2 });   // flare dispenser
    g.mat(MAT.FLAT, DARK); for (let i = 0; i < 6; i++) g.box(1.085, 2.33 - (i % 2) * .2, -2.56 - Math.floor(i / 2) * .18, .03, .13, .12, { ry: -.2 });
    g.mat(MAT.PAINT, GREY_L).box(1.2, 2.44, 3.6 - 2.4, .16, .16, .2, { bevel: .04 }).mat(MAT.GLASS, 0x20272b).cyl(1.29, 2.44, 1.2, .055, .05, .04, 'x', 8);   // warning receivers
    g.mat(MAT.PAINT, GREY_D).box(.42, 1.06, -.2, .5, .05, 1.1, { bevel: .015 });               // belly doors
  });
  g.push(0, 1.72, -4.45, -.12).box(0, -.16, 0, .035, .34, .26, { taper: [1, 1.4] }).pop();
  g.mat(MAT.LIGHT, 0xff4a30).cyl(0, 1.02, -.9, .07, .05, .06, 'y', 8);
  // patched panels: every airframe has flown before
  for (let i = 0; i < 5; i++) { const z = -4 * r() + 1.1, y = 1.72 + r() * .2, w = .22 + r() * .25, h = .12 + r() * .1; g.mat(MAT.PAINT, r() > .5 ? GREY_L : GREY_D); onFlank(g, [[z, y + h], [z - w, y + h], [z - w, y], [z, y]], .008); }
  return g;
}

function buildGun(): Geo {
  const g = new Geo().mat(MAT.PAINT, GREY_D);
  g.box(0, .02, -.08, .34, .3, .95, { bevel: .06, taper: [.8, .9] });
  g.mirror(() => g.box(.25, .06, 0, .09, .36, .42, { bevel: .03, taper: [1, .7] }));
  g.mat(MAT.METAL, STEEL).cyl(0, -.02, .62, .12, .085, .5, 'z', 10).cyl(0, -.02, 1.45, .052, .046, 1.4, 'z', 8);
  g.cyl(0, -.02, 2.24, .085, .085, .26, 'z', 8).mat(MAT.FLAT, 0x0b0b0c).cyl(0, -.02, 2.375, .04, .04, .012, 'z', 8);
  g.mat(MAT.METAL, 0x55564f); for (let i = 0; i < 3; i++) g.cyl(0, -.02, .98 + i * .1, .075, .075, .035, 'z', 8);
  for (let i = 0; i < 5; i++) g.box(.24 + .03 * i, .0 + .03 * i, -.3 - .02 * i, .1, .12, .1, { rz: .4 });                                            // feed chute
  return g;
}

/** Ring turned round Y from a closed outline of [radius, y]; paint(i) picks the surface of edge i and segment j. */
function turned(g: Geo, pts: [number, number][], seg: number, paint: (i: number, j: number) => void): void {
  for (let i = 0; i < pts.length; i++) {
    const [r0, y0] = pts[i], [r1, y1] = pts[(i + 1) % pts.length], l = Math.hypot(r1 - r0, y1 - y0), nr = (y1 - y0) / l, ny = -(r1 - r0) / l;   // outline runs up the outside
    for (let j = 0; j < seg; j++) {
      const a = j / seg * Math.PI * 2, b = (j + 1) / seg * Math.PI * 2, P = (t: number, r: number, y: number): V => [Math.sin(t) * r, y, Math.cos(t) * r], na = P(a, nr, ny), nb = P(b, nr, ny);
      paint(i, j); g.tri(P(a, r0, y0), P(b, r0, y0), P(b, r1, y1), na, nb, nb).tri(P(a, r0, y0), P(b, r1, y1), P(a, r1, y1), na, nb, na);
    }
  }
}
/** The same part for the other side of the aircraft. */
function flip(a: Geo): Geo {
  const g = new Geo();
  for (let i = 0; i < a.mats.length; i += 3) for (const k of [i, i + 2, i + 1]) {
    g.pos.push(-a.pos[k * 3], a.pos[k * 3 + 1], a.pos[k * 3 + 2]); g.nor.push(-a.nor[k * 3], a.nor[k * 3 + 1], a.nor[k * 3 + 2]); g.uvs.push(a.uvs[k * 2], a.uvs[k * 2 + 1]);
    g.col.push(a.col[k * 3], a.col[k * 3 + 1], a.col[k * 3 + 2]); g.mats.push(a.mats[k]);
  }
  return g;
}

/** Left tilt fan, thrusting straight down. Origin on the tilt axis at the middle of the duct; -X is inboard. */
function buildFan(): Geo {
  const g = new Geo(), seg = 24;
  turned(g, [[1.6, -.5], [1.75, -.12], [1.75, .22], [1.66, .42], [1.52, .4], [1.44, .22], [1.44, -.3], [1.5, -.5]], seg, (i, j) => {
    const nose = j < 3 || j > 20;
    if (i === 2) g.mat(nose ? MAT.FLAT : MAT.PAINT, nose ? ORANGE : GREY_L); else if (i === 3) g.mat(MAT.PAINT, GREY_L);
    else if (i === 6) g.mat(MAT.LIGHT, GLOW); else if (i > 3) g.mat(MAT.METAL, DARK); else g.mat(MAT.PAINT, i ? GREY : GREY_D);
  });
  // engine core hung on four vanes under the blades
  g.mat(MAT.METAL, STEEL).cyl(0, -.2, 0, .3, .36, .44, 'y', 12).mat(MAT.METAL, SOOT).cyl(0, -.52, 0, .24, .3, .2, 'y', 12, false).mat(MAT.LIGHT, CORE).cyl(0, -.56, 0, .2, .25, .1, 'y', 10);
  for (let i = 0; i < 4; i++) g.push(0, 0, 0, 0, Math.PI / 4 + i * Math.PI / 2).mat(MAT.PAINT, GREY_D).box(.89, -.24, 0, 1.12, .26, .09).pop();
  // armoured shoulder on the outside, with a swept claw winglet
  g.mat(MAT.PAINT, GREY_D).box(-1.72, 0, 0, .34, .5, 1.0, { bevel: .1 });
  g.mat(MAT.PAINT, GREY_D); solid(g, [[1.62, .26, .95], [1.62, -.3, .95], [1.62, -.3, -.95], [1.62, .26, -.95]], [[1.98, .12, .5], [1.98, -.18, .5], [1.98, -.18, -.85], [1.98, .12, -.85]]);
  g.mat(MAT.PAINT, GREY); solid(g, [[1.9, .06, .35], [1.9, -.08, .35], [1.9, -.08, -.8], [1.9, .06, -.8]], [[2.5, -.12, -.95], [2.5, -.16, -.95], [2.5, -.16, -1.5], [2.5, -.12, -1.5]]);
  g.mat(MAT.LIGHT, 0xff4a30).box(1.99, 0, .2, .03, .08, .3);
  return g;
}

/** Fan blades, spinning about Y. */
function buildBlades(b: Geo): Geo {
  const g = new Geo().mat(MAT.METAL, STEEL).cyl(0, 0, 0, .3, .28, .12, 'y', 12).mat(MAT.FLAT, ORANGE).cyl(0, .15, 0, .28, .06, .2, 'y', 12);
  const s = (x: number, c: number, p: number, sw: number): V[] => { const C = Math.cos(p) * c, S = Math.sin(p) * c; return [[x, S, C + sw], [x, .025, sw], [x, -S, -C + sw], [x, -.025, sw]]; };
  for (let i = 0; i < 7; i++) { b.push(0, 0, 0, 0, i / 7 * Math.PI * 2).mat(MAT.RUBBER, 0x242628); solid(b, s(.24, .16, .6, 0), s(.85, .22, .4, .04)); solid(b, s(.85, .22, .4, .04), s(1.38, .2, .26, -.08)); b.pop(); }
  return g;
}

/** Tilt axis of the left fan in hull space. */
const FAN: V = [4.9, 2.74, .8];

export const models: Record<string, (r: () => number) => Model> = {
  apache_e: r => { const fan = buildFan(), van = new Geo(), rot = buildBlades(van), glass = new Geo(); return {
    parts: [
      { name: 'hull', geo: buildHull(r, glass) },
      { name: 'gun', geo: buildGun(), pivot: [0, .8, 4.0], parent: 'hull' },
      { name: 'fanL', geo: fan, pivot: FAN, parent: 'hull' },
      { name: 'fanR', geo: flip(fan), pivot: [-FAN[0], FAN[1], FAN[2]], parent: 'hull' },
      { name: 'rotL', geo: rot, pivot: [0, .14, 0], parent: 'fanL' },
      { name: 'rotR', geo: flip(rot), pivot: [0, .14, 0], parent: 'fanR' },
      { name: 'vanL', geo: van, parent: 'rotL' }, { name: 'vanR', geo: flip(van), parent: 'rotR' }, { name: 'glass', geo: glass, parent: 'hull' },
    ],
    muzzles: [{ part: 'gun', at: [0, -.02, 2.4] }, { part: 'hull', at: [1.95, 1.88, 3.4] }, { part: 'hull', at: [-1.95, 1.88, 3.4] }, { part: 'hull', at: [2.55, 1.92, .15] }, { part: 'hull', at: [-2.55, 1.92, .15] }],
    exhaust: [0, 2.25, -6.4],
  }; },
};
