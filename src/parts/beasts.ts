// The dogs of war. Two Australian dingoes (part animal, part shed project) and the two Meridian Pact hounds (all machine).
//   dingo      ginger, scruffy, wrapped in explosives and gaffer tape, with a kitchen alarm clock on top
//   gundingo   half coat, half steel frame, carrying a .50 calibre gun longer than itself
//   dingo_e    burster hound: ribs around a live core
//   gundingo_e Fenrir: horse-sized, hunched, a laser cannon between its shoulder blades
// All four share one skeleton so one gallop animates them: legs swing about X at the shoulder or hip, shins about X at the elbow or hock.
import * as THREE from 'three';
import { Geo, MAT, type Model, type Part, type Rand } from '../render/kit';

export const budget = 2600;

type V = [number, number, number];
type Tint = number | ((x: number, y: number, ring: number) => number);
const { FLAT, METAL, LIGHT, PAINT, RUBBER, FABRIC } = MAT;

const GINGER = 0xc98440, GINGER_D = 0x9c5c28, CREAM = 0xf1e4cb, STEEL = 0x8b9094, STEEL_D = 0x565b5f, DARK = 0x26282b, TAPE = 0xb4b8b8, WEB = 0x4f4c34;
const GUNMETAL = 0x3b3f45, PLATE = 0x50555c, PIT = 0x1c1e21, ORANGE = 0xe0672a, HOT = 0xff4a1a;

// ---------------------------------------------------------------- shapes

interface Ring { c: V; a: number; b: number }
interface LoftOpt { seg?: number; phase?: number; cap0?: boolean; cap1?: boolean; flat?: boolean }
const C = new THREE.Color();

/** Skin a tube through elliptical rings. a = half-width along X, b = half-size across it. The tint may depend on where round the ring a vertex sits (x, y in -1..1). */
function loft(g: Geo, mat: number, tint: Tint, rings: Ring[], o: LoftOpt = {}) {
  const seg = o.seg ?? 6, ph = o.phase ?? 0, n = rings.length, base = typeof tint === 'number' ? tint : tint(0, 0, 0);
  const P = rings.map((q, i) => {
    const p0 = rings[Math.max(0, i - 1)].c, p1 = rings[Math.min(n - 1, i + 1)].c, t = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).normalize();
    const u = new THREE.Vector3(1, 0, 0).addScaledVector(t, -t.x); if (u.lengthSq() < 0.05) u.set(0, 1, 0).addScaledVector(t, -t.y);
    u.normalize(); const v = new THREE.Vector3().crossVectors(t, u);
    return Array.from({ length: seg }, (_, k) => { const th = ph + (k / seg) * Math.PI * 2; return new THREE.Vector3(...q.c).addScaledVector(u, Math.cos(th) * q.a).addScaledVector(v, Math.sin(th) * q.b); });
  });
  const N = P.map(r => r.map(() => new THREE.Vector3())), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let j = 0; j < n - 1; j++) for (let k = 0; k < seg; k++) {
    const m = (k + 1) % seg; e1.subVectors(P[j + 1][m], P[j][k]); e2.subVectors(P[j + 1][k], P[j][m]); e1.cross(e2);
    for (const q of [N[j][k], N[j][m], N[j + 1][k], N[j + 1][m]]) q.add(e1);
  }
  const A = (v: THREE.Vector3): V => [v.x, v.y, v.z], nn = (j: number, k: number): V | undefined => o.flat || N[j][k].lengthSq() < 1e-14 ? undefined : A(N[j][k].clone().normalize());
  const put = (j: number, k: number, vert: number) => { if (typeof tint === 'number') return; const th = ph + (k / seg) * Math.PI * 2; C.setHex(tint(Math.cos(th), Math.sin(th), j)); g.col[vert * 3] = C.r; g.col[vert * 3 + 1] = C.g; g.col[vert * 3 + 2] = C.b; };
  g.mat(mat, base);
  for (let j = 0; j < n - 1; j++) for (let k = 0; k < seg; k++) {
    const m = (k + 1) % seg, q: [number, number][] = [[j, k], [j, m], [j + 1, m], [j + 1, k]];
    for (const ix of [[0, 1, 2], [0, 2, 3]]) {
      const [x, y, z] = ix.map(i => q[i]), from = g.pos.length / 3;
      g.tri(A(P[x[0]][x[1]]), A(P[y[0]][y[1]]), A(P[z[0]][z[1]]), nn(x[0], x[1]), nn(y[0], y[1]), nn(z[0], z[1]));
      if (g.pos.length / 3 > from) [x, y, z].forEach(([a, b], i) => put(a, b, from + i));
    }
  }
  const cap = (j: number, front: boolean) => { for (let k = 1; k < seg - 1; k++) { const from = g.pos.length / 3; if (front) g.tri(A(P[j][0]), A(P[j][k]), A(P[j][k + 1])); else g.tri(A(P[j][0]), A(P[j][k + 1]), A(P[j][k])); for (let i = from; i < g.pos.length / 3; i++) put(j, 0, i); } };
  if (o.cap0) cap(0, false); if (o.cap1) cap(n - 1, true);
}
const Q = Math.SQRT1_2 * 2;
/** Square bar between two points, w across X and d across the other way. */
const bar = (g: Geo, a: V, b: V, w: number, d: number, w1 = w, d1 = d, caps = true) => loft(g, matOf(g), hexOf(g), [{ c: a, a: w / Q, b: d / Q }, { c: b, a: w1 / Q, b: d1 / Q }], { seg: 4, phase: Math.PI / 4, flat: true, cap0: caps, cap1: caps });
/** Round rod or cable through points. */
const rod = (g: Geo, pts: V[], r: number, seg = 4, caps = false) => loft(g, matOf(g), hexOf(g), pts.map(c => ({ c, a: r, b: r })), { seg, cap0: caps, cap1: caps });
// the brush: loft sets the surface itself, so bar and rod remember what was asked for
const brush = new WeakMap<Geo, [number, number]>();
const use = (g: Geo, m: number, hex: number) => { brush.set(g, [m, hex]); return g.mat(m, hex); };
const matOf = (g: Geo) => brush.get(g)![0], hexOf = (g: Geo) => brush.get(g)![1];

/** Convex solid through rings that share a point count, wound outwards by itself. */
function solid(g: Geo, rings: V[][]) {
  const all = rings.flat(), c = all.reduce<V>((s, p) => [s[0] + p[0] / all.length, s[1] + p[1] / all.length, s[2] + p[2] / all.length], [0, 0, 0]);
  const tri = (a: V, b: V, d: V) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const s = (u[1] * v[2] - u[2] * v[1]) * (a[0] - c[0]) + (u[2] * v[0] - u[0] * v[2]) * (a[1] - c[1]) + (u[0] * v[1] - u[1] * v[0]) * (a[2] - c[2]);
    if (s < 0) g.tri(a, d, b); else g.tri(a, b, d);
  };
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < rings[k].length; i++) { const j = (i + 1) % rings[k].length, a = rings[k][i], b = rings[k][j], d = rings[k + 1][j], e = rings[k + 1][i]; tri(a, b, d); tri(a, d, e); }
  for (const r of [rings[0], rings[rings.length - 1]]) for (let i = 1; i < r.length - 1; i++) tri(r[0], r[i], r[i + 1]);
}
/** Armour plate seen from the side: outline of [z, y] points at x0, drawn in towards its middle at x1. */
function plate(g: Geo, pts: [number, number][], x0: number, x1: number, k = 0.72) {
  const mz = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  solid(g, [pts.map(([z, y]): V => [x0, y, z]), pts.map(([z, y]): V => [x1, my + (y - my) * k, mz + (z - mz) * k])]);
}
/** Spike with an open base. */
function spike(g: Geo, base: V, tip: V, w: number, d = w) {
  const t = new THREE.Vector3(tip[0] - base[0], tip[1] - base[1], tip[2] - base[2]).normalize(), u = new THREE.Vector3(1, 0, 0).addScaledVector(t, -t.x); if (u.lengthSq() < 0.05) u.set(0, 0, 1).addScaledVector(t, -t.z);
  u.normalize(); const v = new THREE.Vector3().crossVectors(t, u), p = (a: number, b: number): V => [base[0] + u.x * a + v.x * b, base[1] + u.y * a + v.y * b, base[2] + u.z * a + v.z * b];
  const q = [p(w, 0), p(0, d), p(-w, 0), p(0, -d)]; for (let i = 0; i < 4; i++) g.tri(q[i], q[(i + 1) % 4], tip);
}
/** The same piece for the other side of the animal. */
function flip(s: Geo): Geo {
  const g = new Geo(), n = s.mats.length;
  for (let i = 0; i < n; i++) { const j = i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i; g.pos.push(-s.pos[j * 3], s.pos[j * 3 + 1], s.pos[j * 3 + 2]); g.nor.push(-s.nor[j * 3], s.nor[j * 3 + 1], s.nor[j * 3 + 2]); g.col.push(s.col[j * 3], s.col[j * 3 + 1], s.col[j * 3 + 2]); g.uvs.push(s.uvs[j * 2], s.uvs[j * 2 + 1]); g.mats.push(s.mats[j]); }
  return g;
}

// ---------------------------------------------------------------- legs

type Leg = [Geo, Geo];   // upper (origin at shoulder or hip) and shin (origin at elbow or hock)
/** Coat: dark along the back, ginger flanks, cream underneath. */
const coat = (_x: number, y: number) => (y > 0.75 ? GINGER_D : y < -0.72 ? CREAM : GINGER);

/** Living leg at +X. path runs from the pivot to the shin's own pivot; drop is the height of that pivot above the ground. */
function furLeg(up: Ring[], shin: V, drop: number, s = 1): Leg {
  const g = new Geo(), h = new Geo();
  loft(g, FLAT, (_x, _y, j) => (j === 0 ? GINGER_D : GINGER), up, { seg: 7, cap0: true, cap1: true });
  loft(h, FLAT, (_x, _y, j) => (j < 1 ? GINGER : CREAM), [{ c: [0, 0.035, 0], a: 0.032 * s, b: 0.036 * s }, { c: [0, -drop * 0.4, 0.004], a: 0.026 * s, b: 0.029 * s }, { c: [0, -drop + 0.04 * s, 0.014], a: 0.025 * s, b: 0.027 * s }], { seg: 6, cap0: true });
  loft(h, FLAT, CREAM, [{ c: [0, -drop + 0.032 * s, -0.025 * s], a: 0.03 * s, b: 0.032 * s }, { c: [0, -drop + 0.03 * s, 0.045 * s], a: 0.04 * s, b: 0.03 * s }, { c: [0, -drop + 0.02 * s, 0.09 * s], a: 0.026 * s, b: 0.02 * s }], { seg: 6, cap0: true, cap1: true });
  void shin; return [g, h];
}

interface Mech { w: number; d: number; frame: number; plate: number; plateMat: number; accent?: number; claw: number; clawHex: number; pad?: number; hydraulics?: boolean }
/** Machine leg at +X. up = pivot, (stifle,) shin pivot; low = from the shin pivot to the ankle, relative to it. ground = depth of the floor under the shin pivot. */
function mechLeg(up: V[], low: V[], ground: number, o: Mech): Leg {
  const g = new Geo(), h = new Geo(), J = o.d * 0.62;
  for (let i = 0; i < up.length - 1; i++) {
    const a = up[i], b = up[i + 1], k = 1 - i * 0.22; use(g, METAL, o.frame); bar(g, a, b, o.w * k, o.d * k, o.w * 0.72 * k, o.d * 0.66 * k, false);
    use(g, METAL, STEEL_D).cyl(a[0], a[1], a[2], J * k, J * k, o.w * 1.5, 'x', 8);
    // armour on the outer face, following the bone
    const dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dy, dz), ty = dy / L, tz = dz / L, P = (t: number, s: number): [number, number] => [a[2] + dz * t + ty * s * o.d * k, a[1] + dy * t - tz * s * o.d * k];
    use(g, o.plateMat, o.plate); plate(g, i ? [P(0.12, 0.6), P(0.12, -0.6), P(0.85, -0.42), P(0.85, 0.42)] : [P(-0.22, 0.45), P(-0.18, -0.75), P(0.35, -0.85), P(0.86, -0.4), P(0.86, 0.35), P(0.25, 0.8)], a[0] + o.w * 0.4 * k, a[0] + o.w * 1.05 * k);
    if (o.accent !== undefined && !i) { use(g, FLAT, o.accent); plate(g, [P(0.12, 0.42), P(0.12, -0.42), P(0.24, -0.42), P(0.24, 0.42)], a[0] + o.w * 0.9, a[0] + o.w * 1.12, 0.95); }
    if (o.hydraulics !== false) { const p = P(0.1, 0.9), q = P(0.95, 0.55); use(g, METAL, 0xc4c8ca); rod(g, [[a[0] - o.w * 0.25, p[1], p[0]], [b[0] - o.w * 0.25, q[1], q[0]]], o.d * 0.11, 4); }
  }
  const end = low[low.length - 1]; use(h, METAL, STEEL_D).cyl(0, 0, 0, J * 0.72, J * 0.72, o.w * 1.35, 'x', 8);
  const pts: V[] = [[0, 0, 0], ...low]; use(h, METAL, o.frame); for (let i = 0; i < pts.length - 1; i++) bar(h, pts[i], pts[i + 1], o.w * 0.66, o.d * 0.6, o.w * 0.5, o.d * 0.42, false);
  { const a = pts[0], b = pts[1]; use(h, o.plateMat, o.plate); const f = o.d * 0.36; bar(h, [0, a[1] + (b[1] - a[1]) * 0.16, a[2] + (b[2] - a[2]) * 0.16 + f], [0, a[1] + (b[1] - a[1]) * 0.86, a[2] + (b[2] - a[2]) * 0.86 + f * 0.8], o.w * 0.95, o.d * 0.24, o.w * 0.55, o.d * 0.16); }
  // foot: a pad and three claws (or a rubber boot)
  const y = -ground, c = o.claw; use(h, METAL, STEEL_D).cyl(end[0], end[1], end[2], o.d * 0.34, o.d * 0.34, o.w * 0.9, 'x', 6);
  if (o.pad !== undefined) { use(h, RUBBER, o.pad).box(0, y + c * 0.22, end[2] + c * 0.2, o.w * 1.35, c * 0.44, c * 1.1, { taper: [0.75, 0.6], shear: [0, -c * 0.12] }); }
  else {
    use(h, METAL, o.frame); bar(h, [0, end[1], end[2]], [0, y + c * 0.16, end[2] + c * 0.2], o.w * 0.8, o.d * 0.45, o.w * 1.3, c * 0.3);
    use(h, METAL, o.clawHex); for (const s of [-1, 0, 1]) { const x = s * o.w * 0.55; loft(h, METAL, o.clawHex, [{ c: [x, y + c * 0.18, end[2] + c * 0.15], a: c * 0.12, b: c * 0.16 }, { c: [x * 1.7, y + c * 0.24, end[2] + c * (s ? 0.62 : 0.74)], a: c * 0.1, b: c * 0.13 }, { c: [x * 2.0, y + 0.004, end[2] + c * (s ? 1.0 : 1.15)], a: 0.003, b: 0.003 }], { seg: 4, flat: true }); }
    spike(h, [0, y + c * 0.3, end[2]], [0, y + 0.004, end[2] - c * 0.62], c * 0.12);
  }
  return [g, h];
}

/** Assemble the common skeleton. */
interface Rig { hull: Geo; head: Geo; headAt: V; tail: Geo; tailAt: V; fl: Leg; fr: Leg; bl: Leg; br: Leg; f: V; fs: V; b: V; bs: V }
function rig(o: Rig): Part[] {
  const m = (v: V): V => [-v[0], v[1], v[2]];
  return [
    { name: 'hull', geo: o.hull }, { name: 'head', geo: o.head, pivot: o.headAt, parent: 'hull' }, { name: 'tail', geo: o.tail, pivot: o.tailAt, parent: 'hull' },
    { name: 'legFL', geo: o.fl[0], pivot: o.f, parent: 'hull' }, { name: 'legFR', geo: o.fr[0], pivot: m(o.f), parent: 'hull' }, { name: 'legBL', geo: o.bl[0], pivot: o.b, parent: 'hull' }, { name: 'legBR', geo: o.br[0], pivot: m(o.b), parent: 'hull' },
    { name: 'shinFL', geo: o.fl[1], pivot: o.fs, parent: 'legFL' }, { name: 'shinFR', geo: o.fr[1], pivot: m(o.fs), parent: 'legFR' }, { name: 'shinBL', geo: o.bl[1], pivot: o.bs, parent: 'legBL' }, { name: 'shinBR', geo: o.br[1], pivot: m(o.bs), parent: 'legBR' },
  ];
}
const flipLeg = (l: Leg): Leg => [flip(l[0]), flip(l[1])];

// ---------------------------------------------------------------- the dingo's head and tail

/** Neck, skull, pricked ears. level 1 has a bolted eye and jaw; level 2 has a steel half-skull and both eyes lit. */
function dingoHead(level: 1 | 2): Geo {
  const g = new Geo();
  loft(g, FLAT, (_x, y, j) => (y < -0.55 ? CREAM : y > 0.8 ? GINGER_D : j === 1 && y < 0 ? 0xdba566 : GINGER), [{ c: [0, -0.07, -0.07], a: 0.1, b: 0.13 }, { c: [0, 0.05, 0.03], a: 0.092, b: 0.112 }, { c: [0, 0.16, 0.1], a: 0.078, b: 0.088 }, { c: [0, 0.23, 0.13], a: 0.05, b: 0.06 }], { seg: 8, cap0: true, cap1: true });
  // skull into a fine muzzle: cream cheeks and lips
  loft(g, FLAT, (_x, y, j) => (j >= 4 ? (y > 0.5 ? 0xb06a30 : CREAM) : y < -0.3 ? CREAM : y > 0.8 ? 0xb56c2d : GINGER),
    [{ c: [0, 0.225, 0.04], a: 0.04, b: 0.045 }, { c: [0, 0.24, 0.08], a: 0.096, b: 0.08 }, { c: [0, 0.24, 0.165], a: 0.102, b: 0.08 }, { c: [0, 0.22, 0.23], a: 0.066, b: 0.06 }, { c: [0, 0.207, 0.29], a: 0.05, b: 0.046 }, { c: [0, 0.2, 0.37], a: 0.038, b: 0.037 }], { seg: 8, cap0: true, cap1: true });
  use(g, FLAT, 0x17130f).box(0, 0.222, 0.373, 0.048, 0.036, 0.034, { taper: [1, 0.7] });
  // jaw hanging open, tongue out: he is having a lovely time
  if (level === 1) { use(g, FLAT, CREAM); bar(g, [0, 0.175, 0.2], [0, 0.135, 0.345], 0.07, 0.028, 0.04, 0.02); } else { use(g, METAL, STEEL); bar(g, [0, 0.175, 0.18], [0, 0.13, 0.36], 0.085, 0.035, 0.05, 0.026); }
  use(g, FLAT, 0xd9697a); bar(g, [0.008, 0.16, 0.26], [0.016, 0.135, 0.37], 0.034, 0.01, 0.034, 0.01); if (level === 1) bar(g, [0.016, 0.135, 0.37], [0.024, 0.07, 0.385], 0.034, 0.01, 0.022, 0.008);
  use(g, FLAT, 0xfaf6ea); g.mirror(() => { spike(g, [0.02, 0.18, 0.365], [0.021, 0.145, 0.37], 0.008); spike(g, [0.018, 0.145, 0.335], [0.018, 0.175, 0.34], 0.007); });
  // big upright ears, one with a bite out of its set
  const ear = (s: number, tilt: number) => {
    const b: V[] = [[s * 0.02, 0.295, 0.09], [s * 0.1, 0.265, 0.07], [s * 0.058, 0.28, 0.145]], t: V = [s * (0.082 + tilt), 0.43 - tilt * 0.5, 0.1]; use(g, FLAT, GINGER);
    solid(g, [b, b.map((p): V => [t[0] + (p[0] - t[0]) * 0.06, t[1], t[2] + (p[2] - t[2]) * 0.06])]);
    use(g, FLAT, 0xe8b9a0); const f = (i: number, k: number): V => { const m: V = [(b[0][0] + b[1][0] + b[2][0]) / 3, 0.285, 0.105], q: V = [m[0] + (b[i][0] - m[0]) * 0.8, m[1] + 0.02, m[2] + (b[i][2] - m[2]) * 0.8]; return [q[0] + (t[0] - q[0]) * k, q[1] + (t[1] - q[1]) * k, q[2] + (t[2] - q[2]) * k + 0.014]; };
    if (s > 0) g.tri(f(2, 0), f(1, 0), f(1, 0.8)).tri(f(2, 0), f(1, 0.8), f(0, 0)); else g.tri(f(2, 0), f(1, 0.8), f(1, 0)).tri(f(2, 0), f(0, 0), f(1, 0.8));
  };
  ear(1, level === 1 ? 0.03 : 0); ear(-1, 0);
  // his own eye
  if (level === 1) use(g, FLAT, 0x1d140c).box(0.066, 0.264, 0.216, 0.034, 0.028, 0.028, { ry: 0.6 });
  const lens = (s: number) => { g.push(s * 0.066, 0.272, 0.21, -0.1, s * 0.5, 0); use(g, METAL, STEEL_D).cyl(0, 0, 0.01, 0.042, 0.038, 0.05, 'z', 7); use(g, LIGHT, HOT).cyl(0, 0, 0.04, 0.031, 0.024, 0.018, 'z', 7); g.pop(); };
  lens(-1); if (level === 2) lens(1);
  use(g, METAL, STEEL);
  if (level === 1) { plate(g, [[0.05, 0.27], [0.06, 0.2], [0.2, 0.19], [0.21, 0.25], [0.14, 0.3]], -0.08, -0.108, 0.85); use(g, METAL, STEEL_D); bar(g, [-0.07, 0.18, 0.13], [-0.034, 0.145, 0.33], 0.018, 0.028); }
  else {
    solid(g, [[[0.05, 0.315, 0.06], [-0.05, 0.315, 0.06], [-0.05, 0.3, 0.2], [0.05, 0.3, 0.2]], [[0.03, 0.335, 0.07], [-0.03, 0.335, 0.07], [-0.03, 0.315, 0.2], [0.03, 0.315, 0.2]]]); bar(g, [0, 0.305, 0.2], [0, 0.245, 0.34], 0.05, 0.02, 0.03, 0.014);
    g.mirror(() => plate(g, [[0.03, 0.26], [0.05, 0.19], [0.19, 0.18], [0.2, 0.235]], 0.08, 0.108, 0.85)); use(g, METAL, DARK); g.mirror(() => rod(g, [[0.09, 0.2, 0.06], [0.12, 0.08, -0.02], [0.08, -0.05, -0.12]], 0.013, 4));
  }
  return g;
}
/** Bushy tail carried in a sickle, pale at the tip. */
function dingoTail(s: number): Geo {
  const g = new Geo();
  loft(g, FLAT, (_x, y, j) => (j >= 4 ? CREAM : y > 0.4 ? GINGER_D : GINGER), [{ c: [0, 0.01, 0.05], a: 0.032, b: 0.034 }, { c: [0, 0.035, -0.06], a: 0.036, b: 0.038 }, { c: [0.012, 0.11, -0.15], a: 0.05, b: 0.055 }, { c: [0.02, 0.21, -0.18], a: 0.052, b: 0.058 }, { c: [0.03, 0.3, -0.155], a: 0.038, b: 0.042 }, { c: [0.035, 0.375, -0.105], a: 0.006, b: 0.006 }].map(q => ({ c: q.c.map(v => v * s) as V, a: q.a * s, b: q.b * s })), { seg: 7, cap0: true });
  return g;
}
/** Tufts of coat standing off the skin. */
function tufts(g: Geo, at: [V, V][], w: number) { for (const [b, t] of at) { use(g, FLAT, GINGER_D); spike(g, b, t, w, w * 0.6); } }

// ---------------------------------------------------------------- dingo

function dingo(r: Rand): Model {
  const g = new Geo();
  const body: Ring[] = [{ c: [0, 0.625, -0.45], a: 0.05, b: 0.06 }, { c: [0, 0.605, -0.4], a: 0.094, b: 0.11 }, { c: [0, 0.6, -0.27], a: 0.108, b: 0.122 }, { c: [0, 0.615, -0.1], a: 0.094, b: 0.098 }, { c: [0, 0.59, 0.07], a: 0.115, b: 0.14 }, { c: [0, 0.58, 0.24], a: 0.122, b: 0.168 }, { c: [0, 0.61, 0.36], a: 0.092, b: 0.13 }, { c: [0, 0.64, 0.43], a: 0.05, b: 0.07 }];
  loft(g, FLAT, (x, y, j) => (j >= 6 && y < 0.2 ? CREAM : coat(x, y)), body, { seg: 10, cap0: true, cap1: true });
  tufts(g, [[[0, 0.735, 0.27], [0, 0.8, 0.2]], [[0.03, 0.73, 0.2], [0.045, 0.785, 0.12]], [[-0.03, 0.725, 0.33], [-0.05, 0.785, 0.27]], [[0, 0.7, -0.34], [0.01, 0.75, -0.42]], [[0.05, 0.47, 0.34], [0.05, 0.4, 0.37]], [[-0.04, 0.46, 0.3], [-0.05, 0.385, 0.32]]], 0.024);
  // webbing hoops
  const hoop = (z: number, y: number, a: number, b: number, w: number, hex: number) => loft(g, FABRIC, hex, [{ c: [0, y, z - w / 2], a: a * 0.94, b: b * 0.94 }, { c: [0, y, z - w / 2], a, b }, { c: [0, y, z + w / 2], a, b }, { c: [0, y, z + w / 2], a: a * 0.94, b: b * 0.94 }].map((q, i) => ({ ...q, c: [0, y, q.c[2] + (i === 0 ? -0.001 : i === 3 ? 0.001 : 0)] as V })), { seg: 10, flat: true });
  // sticks round both flanks, not two of them quite straight
  const N = 4; for (const s of [1, -1]) for (let i = 0; i < N; i++) {
    const a = 0.72 - i * 0.52, x = s * Math.cos(a) * 0.142, y = 0.605 + Math.sin(a) * 0.152, z = -0.03 + (r() - 0.5) * 0.05;
    g.push(x, y, z, (r() - 0.5) * 0.1, (r() - 0.5) * 0.1, 0); use(g, FLAT, i % 2 ? 0xd2321f : 0xb92818).cyl(0, 0, 0, 0.036, 0.036, 0.27, 'z', 7); use(g, FLAT, 0xe9d9ae).cyl(0, 0, 0.137, 0.022, 0.022, 0.012, 'z', 5); g.pop();
    use(g, FLAT, i % 2 ? 0x1f1f1f : 0xf2c321); if (i < 3) rod(g, [[x, y, z + 0.135], [x * 0.95, y + 0.05, z + 0.185], [x * 0.35, 0.785, 0.07]], 0.0065, 3);
  }
  hoop(-0.09, 0.605, 0.186, 0.196, 0.04, WEB); hoop(0.05, 0.605, 0.188, 0.2, 0.045, TAPE);
  // putty blocks on the back, taped, and the kitchen alarm clock that runs the show
  g.push(0, 0.775, -0.03, 0.04, 0.12, 0); use(g, FLAT, 0xe2d3a4).box(0.055, 0.03, 0, 0.1, 0.07, 0.2).box(-0.055, 0.025, 0.01, 0.1, 0.07, 0.2, { ry: -0.08 }); use(g, FLAT, TAPE).box(0, 0.028, -0.055, 0.225, 0.08, 0.035); g.pop();
  g.push(0.01, 0.888, 0.02, -0.25, -0.12, 0.08); use(g, FLAT, 0x2f9aa0).cyl(0, 0, 0, 0.072, 0.072, 0.05, 'z', 10); use(g, FLAT, 0xfbf7e8).cyl(0, 0, 0.026, 0.06, 0.06, 0.008, 'z', 10); use(g, FLAT, 0x151515).box(0.012, 0.012, 0.033, 0.04, 0.01, 0.006, { rz: 0.8 }).box(-0.008, 0.012, 0.033, 0.03, 0.01, 0.006, { rz: 2.4 });
  use(g, METAL, 0xd8b04a).sphere(0.045, 0.08, 0, 0.028, 0.022, 0.028, 6, 3).sphere(-0.045, 0.08, 0, 0.028, 0.022, 0.028, 6, 3); g.pop();
  use(g, METAL, DARK); rod(g, [[-0.02, 0.8, -0.13], [-0.03, 0.93, -0.15]], 0.009, 4); use(g, LIGHT, 0xff2a16).sphere(-0.03, 0.955, -0.15, 0.03, 0.034, 0.03, 7, 4);
  // steel spine over the hips, screwed on
  use(g, METAL, STEEL); for (let i = 0; i < 3; i++) g.box(0, 0.722 - i * 0.004, -0.2 - i * 0.075, 0.075, 0.04, 0.055, { taper: [0.6, 0.8] });
  // front right and back left are out of the shed; the others he was born with
  const pipe: Mech = { w: 0.05, d: 0.085, frame: 0x9aa0a4, plate: 0xb9bdbf, plateMat: METAL, claw: 0.09, clawHex: STEEL, pad: 0x1b1b1c };
  const f: V = [0.095, 0.56, 0.24], fs: V = [0.012, -0.2, -0.03], b: V = [0.08, 0.6, -0.3], bs: V = [0.014, -0.36, -0.12];
  const fl = furLeg([{ c: [0, 0.08, 0.0], a: 0.035, b: 0.06 }, { c: [0.012, -0.03, 0.005], a: 0.05, b: 0.075 }, { c: [0.014, -0.13, -0.018], a: 0.04, b: 0.05 }, { c: [0.012, -0.225, -0.03], a: 0.031, b: 0.036 }], fs, 0.36);
  const br = flipLeg(furLeg([{ c: [0, 0.07, 0], a: 0.04, b: 0.085 }, { c: [0.018, -0.05, 0.03], a: 0.056, b: 0.1 }, { c: [0.02, -0.16, 0.045], a: 0.044, b: 0.066 }, { c: [0.016, -0.26, -0.035], a: 0.03, b: 0.04 }, { c: [0.014, -0.375, -0.125], a: 0.024, b: 0.03 }], bs, 0.24));
  const fr = flipLeg(mechLeg([[0.005, 0, 0], fs], [[0, -0.3, 0.015]], 0.36, pipe));
  const bl = mechLeg([[0.005, 0, 0], [0.014, -0.17, 0.055], bs], [[0, -0.18, 0.02]], 0.24, pipe);
  return { parts: rig({ hull: g, head: dingoHead(1), headAt: [0, 0.665, 0.36], tail: dingoTail(1), tailAt: [0, 0.655, -0.42], fl, fr, bl, br, f, fs, b, bs }) };
}

// ---------------------------------------------------------------- gundingo

/** The fifty: jacket, long barrel, box of rounds on the left, belt feeding across. Origin on the mount. */
function fifty(): Geo {
  const g = new Geo(), Y = 0.3;
  use(g, METAL, STEEL_D).cyl(0, 0.02, 0, 0.12, 0.1, 0.07, 'y', 8); use(g, METAL, DARK); bar(g, [0, 0.03, 0], [0, 0.17, 0], 0.1, 0.12); use(g, PAINT, 0x6b7048); g.mirror(() => plate(g, [[-0.12, 0.13], [0.16, 0.13], [0.12, 0.34], [-0.05, 0.34]], 0.095, 0.12, 0.9));
  use(g, METAL, 0x33363a).box(0, Y, -0.1, 0.165, 0.2, 0.72).box(0, Y + 0.115, 0.02, 0.15, 0.04, 0.34, { taper: [0.8, 0.9] }).box(0, Y, -0.48, 0.18, 0.21, 0.05); use(g, METAL, STEEL_D); g.mirror(() => bar(g, [0.05, Y - 0.06, -0.5], [0.05, Y + 0.05, -0.6], 0.03, 0.035)); g.box(0, Y + 0.05, -0.6, 0.15, 0.03, 0.03);
  use(g, METAL, 0x44484c).cyl(0, Y, 0.42, 0.062, 0.058, 0.36, 'z', 8); use(g, FLAT, 0x111214); for (const s of [1, -1]) g.box(s * 0.055, Y + 0.02, 0.41, 0.02, 0.03, 0.26);
  use(g, METAL, 0x2b2d30).cyl(0, Y, 0.93, 0.036, 0.03, 0.74, 'z', 8, false).cyl(0, Y, 1.35, 0.05, 0.046, 0.15, 'z', 8); use(g, METAL, STEEL); rod(g, [[0, Y + 0.07, 0.24], [0, Y + 0.1, 0.55]], 0.012, 4); g.box(0, Y + 0.075, 1.2, 0.014, 0.06, 0.03);
  // ammunition box and a proper sagging belt
  use(g, PAINT, 0x5f6640).box(0.26, 0.17, -0.06, 0.2, 0.28, 0.4); use(g, METAL, DARK).box(0.26, 0.315, -0.17, 0.21, 0.02, 0.19).box(0.14, 0.1, -0.06, 0.12, 0.06, 0.16); use(g, FLAT, 0xe8c22a).box(0.362, 0.19, -0.06, 0.006, 0.06, 0.26);
  for (let i = 0; i < 8; i++) { const t = i / 7, x = 0.275 - t * 0.2, y = 0.31 + Math.sin(t * 2.6) * 0.115, z = 0.0; use(g, METAL, 0xd9a53a).cyl(x, y, z, 0.018, 0.018, 0.13, 'z', 5); use(g, METAL, 0xb5622c); spike(g, [x, y, z + 0.064], [x, y, z + 0.125], 0.016); }
  // spotlight, because he works nights
  use(g, METAL, DARK).cyl(-0.14, Y + 0.09, 0.2, 0.04, 0.055, 0.09, 'z', 6); use(g, LIGHT, 0xfff0c4).cyl(-0.14, Y + 0.09, 0.25, 0.046, 0.046, 0.012, 'z', 6);
  return g;
}

function gundingo(_r: Rand): Model {
  const g = new Geo();
  // front half still dingo
  loft(g, FLAT, (x, y, j) => (j >= 3 && y < 0.2 ? CREAM : coat(x, y)), [{ c: [0, 0.8, 0.0], a: 0.13, b: 0.15 }, { c: [0, 0.79, 0.14], a: 0.165, b: 0.2 }, { c: [0, 0.78, 0.32], a: 0.17, b: 0.215 }, { c: [0, 0.82, 0.46], a: 0.125, b: 0.17 }, { c: [0, 0.86, 0.55], a: 0.07, b: 0.09 }], { seg: 10, cap0: true, cap1: true });
  tufts(g, [[[0.09, 0.9, 0.04], [0.12, 0.93, -0.09]], [[-0.09, 0.9, 0.04], [-0.12, 0.93, -0.09]], [[0.13, 0.8, 0.03], [0.16, 0.79, -0.1]], [[-0.13, 0.8, 0.03], [-0.16, 0.79, -0.1]], [[0.11, 0.69, 0.04], [0.13, 0.66, -0.07]], [[-0.11, 0.69, 0.04], [-0.13, 0.66, -0.07]], [[0, 0.98, 0.42], [0, 1.06, 0.32]], [[0.05, 0.62, 0.42], [0.05, 0.53, 0.46]], [[-0.05, 0.6, 0.38], [-0.05, 0.52, 0.41]]], 0.036);
  // back half is frame: spine, hoops, power pack, pelvis
  use(g, METAL, STEEL_D); rod(g, [[0, 0.9, 0.05], [0, 0.915, -0.25], [0, 0.86, -0.58]], 0.045, 6, true);
  use(g, METAL, STEEL); for (let i = 0; i < 5; i++) g.box(0, 0.945 - Math.max(0, i - 2) * 0.016, -0.08 - i * 0.105, 0.1, 0.07, 0.065, { taper: [0.5, 0.8] });
  use(g, METAL, 0xa4aaad); for (const z of [-0.08, -0.19, -0.3]) g.mirror(() => { bar(g, [0.03, 0.92, z], [0.145, 0.83, z], 0.028, 0.034, 0.028, 0.034, false); bar(g, [0.145, 0.84, z], [0.12, 0.67, z + 0.02], 0.026, 0.034, 0.026, 0.034, false); });
  use(g, PAINT, 0x6b7048).box(0, 0.76, -0.17, 0.2, 0.2, 0.32); use(g, FLAT, 0xe8c22a).box(0, 0.76, -0.17, 0.208, 0.05, 0.2); use(g, LIGHT, 0x58e07a); g.mirror(() => g.box(0.105, 0.82, -0.08, 0.01, 0.03, 0.05));
  use(g, PAINT, 0x6b7048).box(0, 0.82, -0.52, 0.2, 0.2, 0.24, { taper: [0.75, 0.8] }); use(g, RUBBER, 0x1b1b1c); g.mirror(() => rod(g, [[0.07, 0.72, 0.02], [0.1, 0.66, -0.15], [0.09, 0.7, -0.36], [0.07, 0.78, -0.45]], 0.018, 5));
  // gun mount: a plate over the withers strapped down
  use(g, METAL, STEEL_D).box(0, 1.0, -0.02, 0.26, 0.035, 0.36); g.mirror(() => { bar(g, [0.11, 1.0, 0.12], [0.16, 0.86, 0.14], 0.03, 0.05); bar(g, [0.11, 1.0, -0.16], [0.07, 0.9, -0.2], 0.03, 0.05); });
  loft(g, FABRIC, WEB, [{ c: [0, 0.79, 0.12], a: 0.172, b: 0.21 }, { c: [0, 0.79, 0.175], a: 0.182, b: 0.222 }], { seg: 10 });
  const servo: Mech = { w: 0.075, d: 0.13, frame: STEEL, plate: 0x6b7048, plateMat: PAINT, claw: 0.13, clawHex: 0xb9bdbf };
  const f: V = [0.135, 0.75, 0.32], fs: V = [0.015, -0.29, -0.05], b: V = [0.125, 0.82, -0.52], bs: V = [0.015, -0.49, -0.13];
  const fl = mechLeg([[0.01, 0, 0], fs], [[0, -0.39, 0.02]], 0.46, servo), bl = mechLeg([[0.01, 0, 0], [0.015, -0.24, 0.1], bs], [[0, -0.25, 0.03]], 0.33, servo);
  // shoulder still wears its coat
  const sh = fl[0]; loft(sh, FLAT, (_x, _y, j) => (j === 0 ? GINGER_D : GINGER), [{ c: [0, 0.12, 0], a: 0.04, b: 0.08 }, { c: [0.03, 0.0, 0.005], a: 0.08, b: 0.115 }, { c: [0.03, -0.12, -0.015], a: 0.062, b: 0.08 }], { seg: 7, cap0: true, cap1: true });
  const h = new Geo(); h.push(0, 0, 0, 0.3, 0, 0, 1.22).add(dingoHead(2)).pop();
  return { parts: [...rig({ hull: g, head: h, headAt: [0, 0.83, 0.47], tail: dingoTail(1.25), tailAt: [0, 0.86, -0.6], fl, fr: flipLeg(fl), bl, br: flipLeg(bl), f, fs, b, bs }), { name: 'gun', geo: fifty(), pivot: [0, 1.02, -0.04], parent: 'hull' }], muzzles: [{ part: 'gun', at: [0, 0.3, 1.43] }] };
}

// ---------------------------------------------------------------- Pact hounds

/** Cross-section of a skull at depth z: flat-topped, brow wider than the jaw line. */
const sec = (z: number, y0: number, y1: number, wt: number, wm: number, wb: number): V[] => [[wt, y1, z], [wm, y0 + (y1 - y0) * 0.45, z], [wb, y0, z], [-wb, y0, z], [-wm, y0 + (y1 - y0) * 0.45, z], [-wt, y1, z]];
/** A row of uneven teeth down both sides. */
function teeth(g: Geo, n: number, z0: number, z1: number, y0: number, y1: number, x0: number, x1: number, len: number) {
  for (let i = 0; i < n; i++) { const t = i / (n - 1), z = z0 + (z1 - z0) * t, y = y0 + (y1 - y0) * t, x = x0 + (x1 - x0) * t, L = len * (i % 2 ? 0.7 : 1) * (0.8 + 0.4 * t); g.mirror(() => spike(g, [x, y, z], [x * 0.96, y + L, z + 0.01], Math.abs(len) * 0.2, Math.abs(len) * 0.3)); }
}

function burster(_r: Rand): Model {
  const g = new Geo();
  // the core and its cage
  use(g, LIGHT, 0xff6a1e).sphere(0, 0.875, 0.21, 0.13, 0.145, 0.23, 9, 6); use(g, METAL, PIT).cyl(0, 0.88, -0.03, 0.11, 0.13, 0.08, 'z', 8);
  use(g, METAL, STEEL_D); rod(g, [[0, 1.08, 0.5], [0, 1.11, 0.2], [0, 1.05, -0.2], [0, 0.98, -0.6]], 0.05, 6, true); bar(g, [0, 0.67, 0.44], [0, 0.7, -0.02], 0.07, 0.035, 0.05, 0.03);
  use(g, METAL, PLATE); for (let i = 0; i < 5; i++) { const z = 0.42 - i * 0.115, w = [0.15, 0.19, 0.2, 0.185, 0.15][i]; g.mirror(() => { bar(g, [0.03, 1.1, z], [w, 0.98, z - 0.02], 0.03, 0.04, 0.03, 0.045, false); bar(g, [w, 1.0, z - 0.02], [w * 0.92, 0.8, z], 0.028, 0.045, 0.026, 0.035, false); bar(g, [w * 0.92, 0.82, z], [0.03, 0.685, z + 0.02], 0.026, 0.035, 0.02, 0.025, false); }); }
  // waist: pistons, then hips
  use(g, METAL, 0x9a9fa3); g.mirror(() => rod(g, [[0.09, 0.86, -0.03], [0.09, 0.9, -0.42]], 0.02, 5)); use(g, METAL, PIT); rod(g, [[0, 0.88, -0.05], [0, 0.92, -0.45]], 0.055, 6);
  use(g, METAL, GUNMETAL); solid(g, [sec(-0.38, 0.84, 1.03, 0.05, 0.1, 0.06), sec(-0.5, 0.8, 1.06, 0.07, 0.14, 0.08), sec(-0.68, 0.86, 1.0, 0.04, 0.08, 0.04)]);
  // back plates like shingles, a spike on each; light leaks between them
  for (let i = 0; i < 6; i++) {
    const z = 0.44 - i * 0.185, y = [1.13, 1.165, 1.155, 1.12, 1.085, 1.045][i], w = [0.12, 0.15, 0.14, 0.11, 0.11, 0.08][i], k = [0.14, 0.2, 0.19, 0.16, 0.13, 0.1][i];
    use(g, METAL, i % 2 ? GUNMETAL : PLATE); solid(g, [[[w, y - 0.055, z + 0.08], [0, y + 0.0, z + 0.09], [-w, y - 0.055, z + 0.08], [-w * 0.8, y - 0.045, z - 0.08], [0, y + 0.03, z - 0.1], [w * 0.8, y - 0.045, z - 0.08]], [[w * 0.8, y - 0.03, z + 0.07], [0, y + 0.03, z + 0.07], [-w * 0.8, y - 0.03, z + 0.07], [-w * 0.6, y - 0.02, z - 0.07], [0, y + 0.055, z - 0.09], [w * 0.6, y - 0.02, z - 0.07]]]);
    use(g, METAL, PIT); spike(g, [0, y + 0.02, z + 0.0], [0, y + k, z - 0.13], 0.022, 0.05); if (i < 5) use(g, LIGHT, HOT).box(0, y - 0.0, z - 0.1, w * 1.1, 0.03, 0.022);
  }
  // charges slung along the flanks
  g.mirror(() => { use(g, FLAT, ORANGE).cyl(0.15, 0.98, -0.3, 0.045, 0.045, 0.2, 'z', 7); use(g, METAL, PIT).cyl(0.15, 0.98, -0.3, 0.05, 0.05, 0.04, 'z', 7, false); });

  const h = new Geo(); use(h, METAL, STEEL_D); rod(h, [[0, -0.02, -0.06], [0, 0.05, 0.09], [0, 0.09, 0.22]], 0.06, 6, true); use(h, METAL, PIT); h.mirror(() => rod(h, [[0.07, -0.08, -0.04], [0.075, 0.0, 0.12], [0.05, 0.05, 0.22]], 0.016, 4));
  use(h, METAL, PLATE); solid(h, [sec(0.12, 0.07, 0.19, 0.045, 0.085, 0.06), sec(0.24, 0.045, 0.215, 0.075, 0.125, 0.085), sec(0.42, 0.045, 0.165, 0.05, 0.088, 0.06), sec(0.66, 0.035, 0.085, 0.018, 0.035, 0.025)]);
  // slit of sensors wrapped round the brow
  use(h, LIGHT, HOT); h.mirror(() => { bar(h, [0.128, 0.13, 0.25], [0.086, 0.112, 0.43], 0.022, 0.03, 0.02, 0.022); }); use(h, METAL, GUNMETAL); h.mirror(() => { plate(h, [[0.2, 0.16], [0.46, 0.13], [0.42, 0.17], [0.22, 0.215]], 0.06, 0.13, 0.9); });
  bar(h, [0, 0.215, 0.18], [0, 0.1, 0.62], 0.05, 0.03, 0.02, 0.02); h.mirror(() => { spike(h, [0.075, 0.18, 0.2], [0.13, 0.33, -0.04], 0.026, 0.06); spike(h, [0.1, 0.1, 0.19], [0.18, 0.14, 0.0], 0.02, 0.045); });
  // lower jaw dropped open, every tooth a different length
  use(h, METAL, GUNMETAL); solid(h, [sec(0.2, -0.03, 0.04, 0.085, 0.08, 0.05), sec(0.4, -0.085, -0.045, 0.06, 0.055, 0.035), sec(0.6, -0.11, -0.08, 0.026, 0.025, 0.015)]); use(h, LIGHT, 0xc22a0c).box(0, 0.0, 0.3, 0.07, 0.03, 0.14, { rx: 0.2 });
  use(h, METAL, 0xc9cdd0); teeth(h, 5, 0.36, 0.63, 0.048, 0.04, 0.062, 0.024, -0.062); teeth(h, 4, 0.36, 0.57, -0.04, -0.082, 0.056, 0.024, 0.055);

  const t = new Geo(); let p: V = [0, 0, 0.04]; const run: V[] = [[0, 0.0, -0.12], [0, 0.05, -0.26], [0, 0.14, -0.38], [0, 0.26, -0.46]]; run.forEach((q, i) => { use(t, METAL, i % 2 ? PLATE : GUNMETAL); bar(t, p, q, 0.06 - i * 0.01, 0.06 - i * 0.01, 0.045 - i * 0.009, 0.045 - i * 0.009); p = q; }); use(t, METAL, 0xc9cdd0); spike(t, p, [0, 0.46, -0.46], 0.016, 0.04);

  const bone: Mech = { w: 0.08, d: 0.13, frame: STEEL_D, plate: GUNMETAL, plateMat: METAL, accent: ORANGE, claw: 0.15, clawHex: 0xb4b9bd };
  const f: V = [0.17, 0.95, 0.34], fs: V = [0.02, -0.38, -0.12], b: V = [0.13, 0.94, -0.52], bs: V = [0.03, -0.54, -0.17];
  const fl = mechLeg([[0.01, 0, 0], fs], [[0, -0.3, 0.09], [0, -0.48, 0.1]], 0.57, bone), bl = mechLeg([[0.01, 0, 0], [0.03, -0.27, 0.16], bs], [[0, -0.32, 0.08]], 0.4, bone);
  return { parts: rig({ hull: g, head: h, headAt: [0, 1.06, 0.5], tail: t, tailAt: [0, 0.98, -0.64], fl, fr: flipLeg(fl), bl, br: flipLeg(bl), f, fs, b, bs }) };
}

/** Heavy laser: a finned slab with a split emitter. Origin on the mount. */
function lance(): Geo {
  const g = new Geo(), Y = 0.3;
  use(g, METAL, PIT).cyl(0, 0.03, 0, 0.19, 0.15, 0.1, 'y', 10); use(g, METAL, STEEL_D); bar(g, [0, 0.05, 0], [0, 0.2, 0], 0.14, 0.2); use(g, METAL, GUNMETAL); g.mirror(() => plate(g, [[-0.24, 0.1], [0.14, 0.1], [0.3, 0.38], [-0.12, 0.42]], 0.12, 0.17, 0.82));
  use(g, METAL, PLATE); solid(g, [sec(-0.62, Y - 0.08, Y + 0.1, 0.06, 0.1, 0.07), sec(-0.45, Y - 0.13, Y + 0.15, 0.08, 0.15, 0.1), sec(0.2, Y - 0.12, Y + 0.14, 0.07, 0.13, 0.09), sec(0.46, Y - 0.08, Y + 0.08, 0.05, 0.085, 0.06)]);
  use(g, METAL, PIT); for (let i = 0; i < 5; i++) g.box(0, Y + 0.16, -0.42 + i * 0.12, 0.16, 0.09, 0.035, { taper: [0.6, 0.8] }); use(g, LIGHT, HOT); g.mirror(() => g.box(0.138, Y + 0.0, -0.12, 0.02, 0.035, 0.5));
  // emitter: two rails either side of a hot rod
  use(g, METAL, GUNMETAL); bar(g, [0, Y + 0.085, 0.4], [0, Y + 0.065, 1.32], 0.11, 0.055, 0.07, 0.035); bar(g, [0, Y - 0.085, 0.4], [0, Y - 0.065, 1.32], 0.11, 0.055, 0.07, 0.035); use(g, LIGHT, 0xff6a2a); rod(g, [[0, Y, 0.4], [0, Y, 1.24]], 0.03, 6, true);
  use(g, METAL, STEEL); for (const z of [0.6, 0.86, 1.12]) g.mirror(() => g.box(0.055, Y, z, 0.022, 0.2, 0.05)); use(g, FLAT, ORANGE).box(0, Y + 0.115, 0.52, 0.09, 0.012, 0.12);
  return g;
}

function fenrir(_r: Rand): Model {
  const g = new Geo(), H = -0.2;   // hips ride this much lower than the withers would like: a hyena's stoop
  // deep chest, hunched withers, wasp waist
  use(g, METAL, GUNMETAL); solid(g, [sec(-0.2, 1.14, 1.52, 0.13, 0.2, 0.11), sec(0.12, 0.96, 1.72, 0.2, 0.33, 0.15), sec(0.52, 0.94, 1.7, 0.19, 0.32, 0.14), sec(0.86, 1.06, 1.42, 0.1, 0.18, 0.09)]);
  use(g, LIGHT, HOT); g.mirror(() => { for (let i = 0; i < 4; i++) bar(g, [0.262 + (i % 3 ? 0.012 : 0), 1.1, -0.02 + i * 0.13], [0.318 + (i % 3 ? 0.014 : -0.012), 1.29, -0.05 + i * 0.13], 0.04, 0.035); });
  use(g, METAL, PIT); rod(g, [[0, 1.36, 0], [0, 1.28, -0.4], [0, 1.34 + H, -0.75]], 0.12, 7); use(g, METAL, 0x9a9fa3); g.mirror(() => rod(g, [[0.14, 1.14, -0.05], [0.12, 1.22 + H, -0.66]], 0.03, 5)); use(g, METAL, GUNMETAL); solid(g, [sec(-0.55, 1.18 + H, 1.52 + H, 0.09, 0.16, 0.09), sec(-0.76, 1.1 + H, 1.55 + H, 0.12, 0.23, 0.12), sec(-1.02, 1.2 + H, 1.42 + H, 0.05, 0.11, 0.06)]);
  // spine: a mane of blades, tallest over the withers but clear of the gun
  const S: [number, number, number, number][] = [[0.8, 1.5, 0.19, 0.24], [0.6, 1.71, 0.24, 0.27], [-0.3, 1.5, 0.17, 0.3], [-0.48, 1.42, 0.17, 0.3], [-0.66, 1.38, 0.17, 0.28], [-0.86, 1.31, 0.13, 0.22]];
  for (const [z, y, w, k] of S) { use(g, METAL, PLATE); solid(g, [[[w, y - 0.08, z + 0.1], [0, y, z + 0.11], [-w, y - 0.08, z + 0.1], [-w * 0.8, y - 0.06, z - 0.1], [0, y + 0.03, z - 0.12], [w * 0.8, y - 0.06, z - 0.1]], [[w * 0.8, y - 0.04, z + 0.08], [0, y + 0.04, z + 0.08], [-w * 0.8, y - 0.04, z + 0.08], [-w * 0.6, y - 0.02, z - 0.08], [0, y + 0.07, z - 0.1], [w * 0.6, y - 0.02, z - 0.08]]]); use(g, METAL, 0xa9aeb2); spike(g, [0, y + 0.03, z], [0, y + k, z - 0.22], 0.03, 0.08); g.mirror(() => spike(g, [w * 0.6, y - 0.02, z], [w * 1.3, y + k * 0.6, z - 0.2], 0.022, 0.055)); }
  use(g, METAL, STEEL_D).box(0, 1.73, 0.12, 0.38, 0.08, 0.5, { taper: [0.8, 0.85] });
  // exhausts raked back off the shoulders, still glowing
  g.mirror(() => { use(g, METAL, STEEL_D); rod(g, [[0.22, 1.42, -0.02], [0.3, 1.56, -0.18], [0.34, 1.78, -0.34]], 0.058, 6); g.push(0.342, 1.795, -0.352, -0.63, 0, 0); use(g, LIGHT, 0xff5a1c).cyl(0, 0, 0, 0.05, 0.05, 0.02, 'y', 6); g.pop(); });
  // blades swept off the hips
  use(g, METAL, 0xa9aeb2); g.mirror(() => { solid(g, [[[0.18, 1.42 + H, -0.62], [0.22, 1.3 + H, -0.86], [0.17, 1.37 + H, -0.86]], [[0.4, 1.62 + H, -1.2], [0.402, 1.615 + H, -1.21], [0.395, 1.615 + H, -1.21]]]); });

  const h = new Geo(); use(h, METAL, PIT); rod(h, [[0, 0.06, -0.14], [0, 0.0, 0.1], [0, -0.04, 0.3]], 0.12, 7, true); use(h, METAL, PLATE); for (let i = 0; i < 2; i++) h.box(0, 0.13 - i * 0.045, 0.0 + i * 0.15, 0.2, 0.06, 0.13, { taper: [0.6, 0.8], rx: 0.2 });
  use(h, METAL, STEEL_D); h.mirror(() => rod(h, [[0.13, -0.08, -0.06], [0.14, -0.1, 0.16], [0.09, -0.08, 0.32]], 0.028, 4));
  // skull
  use(h, METAL, GUNMETAL); solid(h, [sec(0.18, -0.09, 0.09, 0.07, 0.14, 0.09), sec(0.34, -0.12, 0.15, 0.12, 0.2, 0.13), sec(0.58, -0.12, 0.07, 0.08, 0.135, 0.09), sec(0.92, -0.14, -0.045, 0.035, 0.062, 0.045)]);
  use(h, METAL, PLATE); bar(h, [0, 0.15, 0.26], [0, -0.02, 0.88], 0.1, 0.05, 0.045, 0.035); h.mirror(() => { plate(h, [[0.28, 0.07], [0.6, 0.015], [0.56, 0.06], [0.34, 0.155]], 0.09, 0.225, 0.88); plate(h, [[0.2, -0.02], [0.22, -0.16], [0.42, -0.19], [0.46, -0.08]], 0.13, 0.2, 0.75); });
  // three eyes a side, the first one large
  use(h, LIGHT, HOT); h.mirror(() => { h.sphere(0.168, 0.035, 0.47, 0.056, 0.042, 0.062, 6, 4).sphere(0.13, 0.012, 0.6, 0.038, 0.03, 0.042, 5, 3).sphere(0.098, -0.012, 0.7, 0.027, 0.023, 0.032, 5, 3); });
  use(h, METAL, 0xa9aeb2); h.mirror(() => { spike(h, [0.12, 0.1, 0.28], [0.2, 0.36, -0.06], 0.04, 0.09); spike(h, [0.17, 0.0, 0.26], [0.32, 0.08, -0.04], 0.03, 0.07); });
  // trap jaw
  use(h, METAL, PLATE); solid(h, [sec(0.26, -0.27, -0.13, 0.13, 0.125, 0.08), sec(0.56, -0.34, -0.26, 0.095, 0.09, 0.055), sec(0.86, -0.37, -0.31, 0.045, 0.042, 0.025)]); use(h, LIGHT, 0xc22a0c).box(0, -0.2, 0.44, 0.12, 0.05, 0.2, { rx: 0.2 });
  use(h, METAL, 0xd3d7da); teeth(h, 5, 0.5, 0.89, -0.12, -0.13, 0.105, 0.045, -0.1); teeth(h, 4, 0.5, 0.82, -0.255, -0.32, 0.09, 0.042, 0.09); use(h, FLAT, ORANGE).box(0, 0.125, 0.42, 0.05, 0.03, 0.12, { rx: 0.27 });

  const t = new Geo(); let p: V = [0, 0, 0.06]; const run: V[] = [[0, 0.02, -0.18], [0, -0.04, -0.38], [0, -0.05, -0.58], [0, 0.03, -0.76]]; run.forEach((q, i) => { use(t, METAL, i % 2 ? PLATE : GUNMETAL); bar(t, p, q, 0.1 - i * 0.016, 0.1 - i * 0.016, 0.075 - i * 0.014, 0.075 - i * 0.014); use(t, METAL, 0xa9aeb2); spike(t, q, [0, q[1] + 0.12, q[2] - 0.08], 0.014, 0.03); p = q; }); use(t, METAL, 0xd3d7da); spike(t, p, [0, 0.2, -1.02], 0.02, 0.07);

  const limb: Mech = { w: 0.15, d: 0.25, frame: STEEL_D, plate: PLATE, plateMat: METAL, accent: ORANGE, claw: 0.29, clawHex: 0xc2c7ca };
  const f: V = [0.33, 1.38, 0.46], fs: V = [0.05, -0.58, -0.2], b: V = [0.22, 1.32 + H, -0.76], bs: V = [0.05, -0.64, -0.24];
  const fl = mechLeg([[0.015, 0, 0], fs], [[0, -0.42, 0.14], [0, -0.65, 0.16]], 0.8, limb), bl = mechLeg([[0.015, 0, 0], [0.05, -0.31, 0.25], bs], [[0, -0.36, 0.1]], 0.48, limb);
  // shoulder blades that mean it
  use(fl[0], METAL, 0xa9aeb2); spike(fl[0], [0.12, 0.05, -0.02], [0.24, 0.36, -0.3], 0.045, 0.1);
  const hd = new Geo(); hd.push(0, 0, 0, 0.14, 0, 0, 1.12).add(h).pop(); const gun = new Geo(); gun.push(0, 0, 0, 0, 0, 0, 1.15).add(lance()).pop();
  return { parts: [...rig({ hull: g, head: hd, headAt: [0, 1.33, 0.76], tail: t, tailAt: [0, 1.32 + H, -0.96], fl, fr: flipLeg(fl), bl, br: flipLeg(bl), f, fs, b, bs }), { name: 'gun', geo: gun, pivot: [0, 1.76, 0.12], parent: 'hull' }], muzzles: [{ part: 'gun', at: [0, 0.345, 1.54] }], exhaust: [0.34, 1.8, -0.36] };
}

export const models: Record<string, (r: () => number) => Model> = { dingo, gundingo, dingo_e: burster, gundingo_e: fenrir };
