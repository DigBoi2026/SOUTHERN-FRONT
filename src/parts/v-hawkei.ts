// Hawkei PMV-L and its NASAMS launcher variant. One rolling chassis and cab, two jobs on the back.
import { Geo, MAT, type Model } from '../render/kit';

export const budget = 6000;

type V = [number, number, number];
type Quad = [V, V, V, V];

const GREEN = 0x6f6d4e, DARK = 0x5d5c42, PALE = 0x7a7857;
const SEAL = 0x23241f, STEEL = 0x3b3b36, BLACK = 0x1c1c1b, GLASS = 0x26343a, WHITE = 0xd8d8cc, CANVAS = 0x67613f;

// ---- running gear layout ----
const FRONT = 1.9, REAR = -1.72, TYRE = 0.51, TRACK = 0.97;
const DECK = 1.14, TAIL = -2.72;

/** Point on a quad at u (first edge) and v (up), lifted h metres off the surface. */
function on(q: Quad, u: number, v: number, h: number): V {
  const [a, b, c, d] = q;
  const e = (i: 0 | 1 | 2) => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v;
  const p: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s: V = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const n: V = [p[1] * s[2] - p[2] * s[1], p[2] * s[0] - p[0] * s[2], p[0] * s[1] - p[1] * s[0]], l = Math.hypot(...n);
  return [e(0) + (n[0] / l) * h, e(1) + (n[1] / l) * h, e(2) + (n[2] / l) * h];
}
/** Raised plate lying on a quad. Outline in quad space, counter-clockwise seen from outside. */
function plate(g: Geo, q: Quad, pts: [number, number][], h: number, from = 0): void {
  const top = pts.map(p => on(q, p[0], p[1], h)), low = pts.map(p => on(q, p[0], p[1], from));
  for (let i = 1; i < top.length - 1; i++) g.tri(top[0], top[i], top[i + 1]);
  for (let i = 0; i < top.length; i++) { const j = (i + 1) % top.length; g.quad(low[i], low[j], top[j], top[i]); }
}
const rect = (u0: number, v0: number, u1: number, v1: number): [number, number][] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

/** Armoured window: dark seal with a glass block standing proud of it. */
function pane(g: Geo, q: Quad, pts: [number, number][], h: number): void {
  let cu = 0, cv = 0; for (const p of pts) { cu += p[0] / pts.length; cv += p[1] / pts.length; }
  g.mat(MAT.FLAT, SEAL); plate(g, q, pts, h);
  g.mat(MAT.GLASS, GLASS); plate(g, q, pts.map(([u, v]) => [cu + (u - cu) * 0.86, cv + (v - cv) * 0.84]), h + 0.012, h);
}

// Which of the seven strokes each call sign digit uses: top, upper-left, upper-right, middle, lower-left, lower-right, bottom.
const STROKES: Record<string, string> = { '1': '0010010', '2': '1011101', '3': '1011011', '4': '0111010', '5': '1101011' };
/** White call sign plate facing +Z in local space, 0.36 x 0.2 m. */
function callSign(g: Geo, text: string): void {
  g.mat(MAT.FLAT, WHITE).box(0, 0, 0.006, 0.36, 0.2, 0.012).mat(MAT.FLAT, BLACK);
  [...text].forEach((ch, i) => {
    const x = -(text.length - 1) * 0.055 + i * 0.11, S = STROKES[ch];
    const bar = (k: number, dx: number, dy: number, w: number, h: number) => {
      if (S[k] !== '1') return;
      const a = x + dx, z = 0.016;
      g.quad([a - w / 2, dy - h / 2, z], [a + w / 2, dy - h / 2, z], [a + w / 2, dy + h / 2, z], [a - w / 2, dy + h / 2, z]);
    };
    bar(0, 0, 0.06, 0.07, 0.018); bar(1, -0.026, 0.03, 0.018, 0.07); bar(2, 0.026, 0.03, 0.018, 0.07); bar(3, 0, 0, 0.07, 0.018);
    bar(4, -0.026, -0.03, 0.018, 0.07); bar(5, 0.026, -0.03, 0.018, 0.07); bar(6, 0, -0.06, 0.07, 0.018);
  });
}

function tyre(g: Geo, x: number, z: number): void {
  const w = 0.34, s = Math.sign(x);
  g.mat(MAT.RUBBER, 0x1b1b1c).cyl(x, TYRE, z, TYRE - 0.025, TYRE - 0.025, w - 0.08, 'x', 18, false);
  g.cyl(x + w / 2 - 0.02, TYRE, z, TYRE - 0.025, TYRE - 0.1, 0.04, 'x', 18).cyl(x - w / 2 + 0.02, TYRE, z, TYRE - 0.1, TYRE - 0.025, 0.04, 'x', 18);
  // Staggered shoulder lugs. The lowest pair sits flat on the ground.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.push(x, TYRE, z, a).box(i % 2 ? 0.075 : -0.075, -TYRE + 0.0175, 0, 0.17, 0.035, 0.1).pop();
  }
  g.mat(MAT.PAINT, DARK).cyl(x + s * (w / 2 + 0.002), TYRE, z, 0.29, 0.29, 0.02, 'x', 14);
  g.mat(MAT.METAL, STEEL).cyl(x + s * (w / 2 + 0.03), TYRE, z, 0.12, 0.12, 0.06, 'x', 8);
}

/** Angular guard over a wheel at z, extruded from xIn to xOut. */
function guard(g: Geo, z: number, xIn: number, xOut: number, front: number, back: number, topF: number, topB: number, lowF: number, lowB: number): void {
  g.profile([[front, lowF], [front, topF - 0.12], [front - 0.14, topF], [back, topB], [back, lowB],
    [z - 0.66, lowB], [z - 0.42, 1.1], [z + 0.42, 1.1], [z + 0.64, lowF]], (xIn + xOut) / 2, xOut - xIn);
}

/** Everything both vehicles share: chassis, bonnet, cab and the bare tray. */
function chassis(sign: string): Geo {
  const g = new Geo();

  // Underbody: frame, V-shaped blast hull, axles.
  g.mat(MAT.METAL, 0x2d2d2a).box(0, 0.76, -0.05, 1.0, 0.3, 5.1);
  g.mat(MAT.PAINT, DARK).profile([[-1.0, 0.86], [1.12, 0.86], [1.0, 0.7], [0.8, 0.46], [-0.85, 0.46], [-1.0, 0.7]], 0, 2.0, { inset: (_z, y) => y < 0.6 ? 0.72 : y < 0.8 ? 0.12 : 0 });
  for (const z of [FRONT, REAR]) {
    g.mat(MAT.METAL, 0x2d2d2a).cyl(0, TYRE, z, 0.07, 0.07, 1.7, 'x', 6).box(0, TYRE, z, 0.42, 0.3, 0.36, { bevel: 0.07 });
    g.mirror(() => g.mat(MAT.METAL, STEEL).cyl(0.64, 0.78, z + 0.12, 0.07, 0.07, 0.5, 'y', 6));
    g.mirror(() => tyre(g, TRACK, z));
  }

  // Cab: a faceted armoured box, widest at the belt line.
  const F: V = [0.96, 1.46, 1.3], B1: V = [1.14, 1.36, 0.98], B2: V = [1.14, 1.36, -1.12], R1: V = [0.82, 2.16, 0.6], R2: V = [0.86, 2.2, -1.06];
  const L1: V = [1.0, 0.72, 1.12], L2: V = [1.0, 0.72, -1.02], neg = (p: V): V => [-p[0], p[1], p[2]];
  const upper: Quad = [B1, B2, R2, R1], lower: Quad = [L1, L2, B2, B1], screen: Quad = [neg(F), F, R1, neg(R1)];
  const back: Quad = [B2, neg(B2), neg(R2), R2], roof: Quad = [neg(R1), R1, R2, neg(R2)];
  g.mat(MAT.PAINT, GREEN).quad(...screen).quad(...back).quad(...roof).quad(L2, neg(L2), neg(B2), B2).quad(neg(L1), L1, F, neg(F));
  g.mirror(() => {
    g.mat(MAT.PAINT, GREEN).quad(...upper).quad(...lower).tri(F, B1, R1).tri(L1, B1, F);
    // Four doors: raised slabs, so the gaps between them read as shut lines.
    g.mat(MAT.PAINT, PALE);
    plate(g, upper, [[0.035, 0], [0.495, 0], [0.495, 0.93], [0.045, 0.93]], 0.035); plate(g, upper, [[0.515, 0], [0.955, 0], [0.955, 0.93], [0.515, 0.93]], 0.035);
    g.mat(MAT.PAINT, GREEN);
    plate(g, lower, [[0.06, 0.08], [0.495, 0.08], [0.495, 1], [0.035, 1]], 0.035); plate(g, lower, [[0.515, 0.08], [0.88, 0.08], [0.955, 0.4], [0.955, 1], [0.515, 1]], 0.035);
    pane(g, upper, [[0.1, 0.17], [0.44, 0.17], [0.44, 0.82], [0.13, 0.82]], 0.05); pane(g, upper, [[0.57, 0.17], [0.88, 0.17], [0.88, 0.82], [0.57, 0.82]], 0.05);
    // Handles, hinges, side step.
    g.mat(MAT.FLAT, BLACK); plate(g, lower, rect(0.4, 0.8, 0.47, 0.86), 0.06, 0.035); plate(g, lower, rect(0.86, 0.8, 0.93, 0.86), 0.06, 0.035);
    g.mat(MAT.PAINT, DARK); for (const u of [0.045, 0.505]) for (const v of [0.3, 0.72]) plate(g, lower, rect(u, v, u + 0.022, v + 0.12), 0.06);
    g.mat(MAT.METAL, STEEL).box(1.06, 0.5, 0.03, 0.2, 0.045, 1.62).box(0.98, 0.6, 0.7, 0.05, 0.22, 0.06).box(0.98, 0.6, -0.65, 0.05, 0.22, 0.06);
  });
  // Split windscreen, wipers parked along the bottom.
  pane(g, screen, [[0.07, 0.14], [0.48, 0.14], [0.48, 0.88], [0.07, 0.88]], 0.03); pane(g, screen, [[0.52, 0.14], [0.93, 0.14], [0.93, 0.88], [0.52, 0.88]], 0.03);
  g.mat(MAT.FLAT, BLACK); plate(g, screen, [[0.12, 0.16], [0.36, 0.22], [0.36, 0.25], [0.12, 0.19]], 0.06, 0.04); plate(g, screen, [[0.57, 0.16], [0.81, 0.22], [0.81, 0.25], [0.57, 0.19]], 0.06, 0.04);
  // Brow over the glass and a rear cab window.
  g.mat(MAT.PAINT, DARK).box(0, 2.18, 0.56, 1.6, 0.06, 0.2, { bevel: 0.02 });
  pane(g, back, rect(0.33, 0.3, 0.67, 0.78), 0.025);

  // Bonnet: short, sloping, creased down both edges.
  const inset = (z: number, y: number) => y > 1.1 ? 0.1 + Math.max(0, z - 1.2) * 0.05 : 0;
  g.mat(MAT.PAINT, GREEN).profile([[1.0, 0.72], [2.55, 0.72], [2.72, 0.86], [2.6, 1.22], [2.4, 1.33], [1.28, 1.5], [1.0, 1.5]], 0, 1.62, { inset });
  const lid: Quad = [[-0.58, 1.33, 2.4], [0.58, 1.33, 2.4], [0.62, 1.5, 1.28], [-0.62, 1.5, 1.28]];
  g.mat(MAT.PAINT, PALE); plate(g, lid, [[0.04, 0.04], [0.96, 0.04], [1, 0.9], [0, 0.9]], 0.035);
  g.mat(MAT.FLAT, SEAL); for (const u of [0.16, 0.6]) plate(g, lid, rect(u, 0.5, u + 0.24, 0.76), 0.045, 0.035);
  g.mat(MAT.PAINT, PALE); for (const u of [0.16, 0.6]) for (const v of [0.56, 0.68]) plate(g, lid, rect(u, v, u + 0.24, v + 0.03), 0.06, 0.045);

  // Nose: dark grille with slats, lamps in the corners, bull-nosed bumper, winch and recovery eyes.
  const nose: Quad = [[-0.72, 0.86, 2.72], [0.72, 0.86, 2.72], [0.7, 1.22, 2.6], [-0.7, 1.22, 2.6]];
  g.mat(MAT.FLAT, BLACK); plate(g, nose, rect(0.17, 0.12, 0.83, 0.9), 0.012);
  g.mat(MAT.PAINT, DARK); for (let i = 0; i < 4; i++) plate(g, nose, rect(0.17, 0.2 + i * 0.18, 0.83, 0.28 + i * 0.18), 0.035, 0.012);
  plate(g, nose, rect(0.48, 0.12, 0.52, 0.9), 0.04, 0.012);
  g.mat(MAT.PAINT, DARK).box(0, 0.7, 2.74, 1.9, 0.26, 0.3, { bevel: 0.045 });
  g.mat(MAT.FLAT, BLACK).box(0, 0.71, 2.89, 0.5, 0.1, 0.02);
  g.mirror(() => {
    // Front guard with its own lamp cluster.
    g.mat(MAT.PAINT, GREEN); guard(g, FRONT, 0.68, 1.17, 2.64, 1.18, 1.27, 1.4, 0.8, 0.72);
    g.mat(MAT.FLAT, BLACK).box(0.92, 0.99, 2.645, 0.4, 0.2, 0.03).mat(MAT.LIGHT, 0xfff2cf).cyl(0.84, 0.99, 2.665, 0.075, 0.075, 0.03, 'z', 10).mat(MAT.LIGHT, 0xe08a2a).box(1.03, 0.99, 2.665, 0.1, 0.1, 0.02);
    g.mat(MAT.METAL, STEEL).box(0.36, 0.7, 2.9, 0.07, 0.16, 0.1, { bevel: 0.02 });
    // Mirrors on stand-off arms.
    g.mat(MAT.FLAT, BLACK).box(1.2, 1.62, 1.04, 0.24, 0.03, 0.03, { rz: 0.25 }).box(1.32, 1.71, 1.03, 0.17, 0.32, 0.07, { bevel: 0.02 }).mat(MAT.GLASS, 0x8a979b).box(1.32, 1.71, 0.99, 0.13, 0.26, 0.01);
    // Rear guard, tray edge and tail lamps.
    g.mat(MAT.PAINT, GREEN); guard(g, REAR, 0.66, 1.15, -0.98, TAIL, DECK + 0.08, DECK + 0.08, 0.78, 0.82);
    g.mat(MAT.FLAT, BLACK).box(1.0, 1.0, TAIL - 0.015, 0.24, 0.17, 0.03).mat(MAT.LIGHT, 0xb5231a).box(0.95, 1.0, TAIL - 0.035, 0.1, 0.11, 0.02).mat(MAT.LIGHT, 0xd9832b).box(1.06, 1.0, TAIL - 0.035, 0.07, 0.11, 0.02);
    g.mat(MAT.RUBBER, 0x1d1d1d).box(0.97, 0.66, TAIL + 0.1, 0.36, 0.4, 0.03);
    g.mat(MAT.METAL, STEEL).box(0.42, 0.68, TAIL - 0.13, 0.07, 0.14, 0.14, { bevel: 0.02 });
  });
  // Tray deck, tail beam, pintle hook.
  g.mat(MAT.PAINT, DARK).box(0, DECK - 0.15, (TAIL - 1.1) / 2, 1.5, 0.3, -1.1 - TAIL).box(0, 0.74, TAIL - 0.04, 1.5, 0.22, 0.16, { bevel: 0.04 });
  g.mat(MAT.METAL, STEEL).box(0, 0.74, TAIL - 0.15, 0.16, 0.16, 0.1).cyl(0, 0.74, TAIL - 0.16, 0.035, 0.035, 0.24, 'x', 6);
  // Exhaust exits low, behind the right rear door.
  g.mat(MAT.METAL, 0x40382f).cyl(-1.02, 0.62, -0.86, 0.055, 0.055, 0.3, 'x', 8);

  // Call sign: right side of the bumper and the tail beam.
  g.push(0, 1.0, TAIL - 0.002, 0, Math.PI); callSign(g, sign); g.pop();
  g.push(-0.64, 0.7, 2.89, 0, 0, 0, 0.8); callSign(g, sign); g.pop();
  return g;
}

/** Whip antenna on a sprung base. */
function whip(g: Geo, x: number, y: number, z: number, len: number, lean = -0.1): void {
  g.push(x, y, z, lean).mat(MAT.FLAT, BLACK).cyl(0, 0.07, 0, 0.04, 0.03, 0.14, 'y', 6).cyl(0, 0.14 + len / 2, 0, 0.012, 0.006, len, 'y', 4, false).pop();
}
/** Bank of smoke grenade tubes, splayed outward on the left; mirror for the right. */
function smoke(g: Geo, x: number, y: number, z: number): void {
  g.push(x, y, z, -0.6, 0.55).mat(MAT.PAINT, DARK).box(0, 0, -0.02, 0.34, 0.1, 0.06);
  for (let i = 0; i < 3; i++) g.mat(MAT.METAL, STEEL).cyl((i - 1) * 0.11, 0, 0.09, 0.042, 0.042, 0.2, 'z', 7);
  g.pop();
}

function hawkei(): Model {
  const g = chassis('42');
  // Roof: ring for the weapon station, one hatch, smoke, antenna.
  g.mat(MAT.PAINT, DARK).cyl(0, 2.21, -0.12, 0.42, 0.4, 0.08, 'y', 16);
  g.mat(MAT.PAINT, PALE).box(0.36, 2.215, -0.8, 0.52, 0.05, 0.42, { bevel: 0.02 });
  g.mat(MAT.FLAT, BLACK).box(0.36, 2.25, -0.68, 0.16, 0.025, 0.03);
  g.mirror(() => smoke(g, 0.7, 2.27, 0.4));

  // Tray: low drop sides, spare wheel, one tarped load and two jerry cans. Nothing loose.
  g.mirror(() => {
    g.mat(MAT.PAINT, GREEN).box(1.1, DECK + 0.23, -1.93, 0.05, 0.34, 1.54);
    g.mat(MAT.PAINT, PALE); for (const z of [-1.45, -1.93, -2.41]) g.box(1.135, DECK + 0.23, z, 0.03, 0.3, 0.07);
  });
  g.mat(MAT.PAINT, GREEN).box(0, DECK + 0.17, TAIL + 0.03, 2.2, 0.34, 0.05).mat(MAT.PAINT, PALE).box(0, DECK + 0.17, TAIL, 1.2, 0.2, 0.03);
  g.push(-0.45, 1.68, -1.33, 0, Math.PI / 2).mat(MAT.RUBBER, 0x1b1b1c).cyl(0, 0, 0, 0.49, 0.49, 0.22, 'x', 16).cyl(0.13, 0, 0, 0.49, 0.42, 0.04, 'x', 16).mat(MAT.PAINT, DARK).cyl(0.14, 0, 0, 0.28, 0.28, 0.04, 'x', 12).mat(MAT.METAL, STEEL).cyl(0.17, 0, 0, 0.09, 0.09, 0.05, 'x', 8).pop();
  g.mat(MAT.FABRIC, CANVAS).box(-0.28, DECK + 0.24, -2.14, 1.3, 0.48, 0.92, { bevel: 0.08, taper: [0.92, 0.9] });
  g.mat(MAT.FLAT, SEAL); for (const z of [-1.94, -2.36]) g.box(-0.28, DECK + 0.25, z, 1.32, 0.49, 0.035, { taper: [0.94, 1] });
  g.mat(MAT.PAINT, PALE); for (const z of [-2.03, -2.42]) g.box(0.82, DECK + 0.24, z, 0.18, 0.46, 0.34, { bevel: 0.03 });
  g.mat(MAT.METAL, STEEL); for (const z of [-2.03, -2.42]) g.box(0.82, DECK + 0.49, z, 0.04, 0.04, 0.2);

  // Whip lives on the tray corner, outside the gun's sweep.
  whip(g, -1.0, DECK + 0.34, -2.62, 2.1);

  // Mast sleeve runs down through the deck, so the inner tube stays captive at full height.
  const mx = 0.5, mz = -1.42;
  g.mat(MAT.PAINT, DARK).cyl(mx, 1.56, mz, 0.095, 0.095, 0.9, 'y', 10, false).cyl(mx, 1.99, mz, 0.12, 0.12, 0.07, 'y', 10).box(mx, 1.18, mz, 0.34, 0.08, 0.34, { bevel: 0.02 }).box(mx, 1.8, -1.2, 0.12, 0.08, 0.3);
  const mast = new Geo().mat(MAT.METAL, 0x86877f).cyl(0, 1.32, 0, 0.065, 0.065, 1.56, 'y', 10);
  mast.mat(MAT.PAINT, DARK).box(0, 2.1, 0, 0.26, 0.1, 0.24, { bevel: 0.02 });
  mast.mat(MAT.PAINT, GREEN).box(0, 2.31, 0, 0.44, 0.34, 0.26, { bevel: 0.05 });
  mast.mat(MAT.FLAT, BLACK).box(0, 2.31, 0.135, 0.36, 0.24, 0.02).mat(MAT.GLASS, 0x35566b).cyl(0.085, 2.32, 0.155, 0.075, 0.075, 0.03, 'z', 10).mat(MAT.GLASS, 0x5b3a2c).cyl(-0.09, 2.34, 0.155, 0.05, 0.05, 0.03, 'z', 8);
  mast.mat(MAT.FLAT, 0x8f907f).box(0, 2.31, -0.14, 0.38, 0.28, 0.03);

  // Remote weapon station: gun on the right of the yoke, sight on the left, ammunition behind.
  const turret = new Geo().mat(MAT.PAINT, DARK).cyl(0, 0.05, 0, 0.32, 0.3, 0.1, 'y', 14);
  turret.mat(MAT.PAINT, GREEN).box(0, 0.18, -0.04, 0.42, 0.18, 0.46, { bevel: 0.03 });
  turret.mirror(() => turret.box(0.19, 0.4, -0.02, 0.06, 0.38, 0.32, { taper: [1, 0.62] }));
  turret.mat(MAT.PAINT, PALE).box(-0.36, 0.37, -0.08, 0.24, 0.3, 0.5, { bevel: 0.03 }).mat(MAT.METAL, STEEL).box(-0.17, 0.5, -0.06, 0.2, 0.05, 0.16);
  const gun = new Geo().mat(MAT.METAL, STEEL).box(0, 0, -0.06, 0.15, 0.17, 0.72, { bevel: 0.02 }).box(0, 0.095, -0.12, 0.11, 0.03, 0.4);
  gun.cyl(0, 0.01, 0.52, 0.05, 0.05, 0.46, 'z', 8).cyl(0, 0.01, 0.98, 0.027, 0.024, 0.7, 'z', 8).cyl(0, 0.01, 1.36, 0.044, 0.044, 0.12, 'z', 8);
  gun.cyl(0, 0, 0, 0.05, 0.05, 0.56, 'x', 8);
  gun.mat(MAT.PAINT, GREEN).box(0.37, 0.03, 0.02, 0.24, 0.26, 0.36, { bevel: 0.03 }).mat(MAT.FLAT, BLACK).box(0.37, 0.03, 0.205, 0.19, 0.2, 0.02).mat(MAT.GLASS, 0x35566b).cyl(0.41, 0.05, 0.225, 0.055, 0.055, 0.03, 'z', 10).cyl(0.32, -0.01, 0.225, 0.03, 0.03, 0.03, 'z', 8);

  return {
    parts: [{ name: 'hull', geo: g }, { name: 'turret', geo: turret, pivot: [0, 2.25, -0.12] }, { name: 'gun', geo: gun, pivot: [0, 0.46, 0.04], parent: 'turret' }, { name: 'mast', geo: mast, pivot: [mx, 0, mz] }],
    muzzles: [{ part: 'gun', at: [0, 0.01, 1.43] }], exhaust: [-1.2, 0.62, -0.86],
  };
}

/** AMRAAM-shaped missile along +Z, tail at the origin. */
function missile(g: Geo): void {
  g.mat(MAT.FLAT, 0xb7bab4).cyl(0, 0, 1.5, 0.09, 0.09, 3.0, 'z', 10).cyl(0, 0, 3.14, 0.09, 0.062, 0.28, 'z', 10, false).cyl(0, 0, 3.37, 0.062, 0, 0.18, 'z', 10, false);
  g.mat(MAT.FLAT, 0xc9a43a).cyl(0, 0, 2.5, 0.0925, 0.0925, 0.05, 'z', 10, false).mat(MAT.FLAT, 0x7a4a32).cyl(0, 0, 1.0, 0.0925, 0.0925, 0.05, 'z', 10, false);
  g.mat(MAT.FLAT, BLACK).cyl(0, 0, -0.005, 0.06, 0.06, 0.02, 'z', 8);
  for (let i = 0; i < 4; i++) {
    g.push(0, 0, 0, 0, 0, Math.PI / 4 + (i * Math.PI) / 2).mat(MAT.FLAT, 0x9da09b);
    g.box(0.15, 0, 0.17, 0.16, 0.014, 0.26).box(0.15, 0, 1.62, 0.14, 0.014, 0.3).pop();
  }
}

function nasams(): Model {
  const g = chassis('53');
  // Roof: crew hatch, satcom puck, smoke, two stub aerials short enough for the missiles to slew over.
  g.mat(MAT.PAINT, PALE).cyl(-0.34, 2.21, -0.3, 0.3, 0.28, 0.07, 'y', 14).mat(MAT.FLAT, BLACK).box(-0.34, 2.26, -0.18, 0.16, 0.025, 0.03);
  g.mat(MAT.FLAT, 0xb5b6a8).cyl(0.42, 2.25, -0.25, 0.17, 0.13, 0.13, 'y', 12);
  g.mirror(() => smoke(g, 0.7, 2.27, 0.4));
  whip(g, -0.74, 2.19, 0.0, 0.5); whip(g, 0.74, 2.19, 0.0, 0.5);

  // Tray: launcher base, electronics cabinets on the edges, stabiliser legs stowed clear of the ground.
  const pz = -2.0;
  g.mat(MAT.PAINT, DARK).cyl(0, DECK + 0.05, pz, 0.58, 0.54, 0.12, 'y', 18);
  g.mirror(() => {
    g.mat(MAT.PAINT, GREEN).box(0.93, DECK + 0.2, -1.62, 0.4, 0.28, 0.8, { bevel: 0.03 });
    g.mat(MAT.PAINT, PALE).box(1.135, DECK + 0.2, -1.62, 0.02, 0.2, 0.66).mat(MAT.FLAT, BLACK).box(1.15, DECK + 0.26, -1.62, 0.02, 0.03, 0.14);
    g.mat(MAT.PAINT, DARK).box(0.76, 0.96, TAIL - 0.09, 0.15, 0.5, 0.15, { bevel: 0.02 }).mat(MAT.METAL, 0x86877f).cyl(0.76, 0.62, TAIL - 0.09, 0.045, 0.045, 0.2, 'y', 8).mat(MAT.METAL, STEEL).box(0.76, 0.5, TAIL - 0.09, 0.26, 0.04, 0.22);
  });
  g.mat(MAT.FLAT, SEAL).cyl(-0.68, DECK + 0.04, -2.3, 0.03, 0.03, 0.5, 'z', 6);

  // Launcher: slewing base with two upright cheeks.
  const turret = new Geo().mat(MAT.PAINT, GREEN).cyl(0, 0.07, 0, 0.5, 0.48, 0.14, 'y', 18);
  turret.mat(MAT.PAINT, DARK).box(0, 0.24, 0, 0.8, 0.22, 0.7, { bevel: 0.05 });
  turret.mat(MAT.PAINT, GREEN).mirror(() => turret.profile([[-0.34, 0.2], [0.34, 0.2], [0.17, 0.98], [-0.13, 0.98]], 0.37, 0.09));
  turret.mat(MAT.PAINT, PALE).box(0, 0.42, -0.3, 0.52, 0.24, 0.2, { bevel: 0.03 });

  // Cradle rests at 24 degrees nose up. The tail is kept short so it slews past the cab.
  const tilt = -0.42, tail = -0.8, gun = new Geo();
  gun.mat(MAT.METAL, STEEL).cyl(0, 0, 0, 0.09, 0.09, 0.92, 'x', 10);
  gun.push(0, 0, 0, tilt).mat(MAT.PAINT, DARK).box(0, 0.02, 0.72, 0.3, 0.14, 2.7, { bevel: 0.03 });
  for (const z of [-0.45, 0.55, 1.75]) {
    gun.mat(MAT.PAINT, GREEN).box(0, 0.02, z, 1.12, 0.1, 0.16).box(0, 0.36, z, 0.1, 0.62, 0.14).box(0, 0.64, z, 1.12, 0.08, 0.14);
  }
  const rows = [0.02, 0.64], muzzles: { part: string; at: V }[] = [];
  for (const y of rows) for (const x of [0.42, -0.42]) {
    gun.mat(MAT.PAINT, PALE).box(x, y + 0.1, 0.72, 0.1, 0.09, 2.9).mat(MAT.METAL, STEEL).box(x, y + 0.16, 0.05, 0.07, 0.05, 0.16).box(x, y + 0.16, 1.6, 0.07, 0.05, 0.16);
    gun.push(x, y + 0.27, tail); missile(gun); gun.pop();
    const my = y + 0.27, mz = tail + 3.46, c = Math.cos(tilt), s = Math.sin(tilt);
    muzzles.push({ part: 'gun', at: [x, my * c - mz * s, my * s + mz * c] });
  }
  gun.pop();

  return {
    parts: [{ name: 'hull', geo: g }, { name: 'turret', geo: turret, pivot: [0, DECK + 0.11, pz] }, { name: 'gun', geo: gun, pivot: [0, 0.88, 0], parent: 'turret' }],
    muzzles, exhaust: [-1.2, 0.62, -0.86],
  };
}

export const models: Record<string, (r: () => number) => Model> = { hawkei, nasams };
