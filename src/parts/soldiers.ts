// The infantry. Australians and militia at 1.8 m, and the Meridian Pact at 2.1 m inside heavy powered frames.
// Each is built from lofted limbs (cheap, organic outline) plus a few boxes of kit chosen for silhouette:
//   at      fat Javelin tube and command unit on the shoulder       at_b      his carrier: carbine, spare round slung across the back
//   manpad  long thin missile tube with its aerial panel            manpad_b  the spotter: field glasses up, spare tubes standing over his head
//   recon   long suppressed rifle on a bipod, under a ghillie cape  recon_b   his observer: cape, radio, carbine
//   rifle = section rifleman, engineer = tools, militia = slouch hat and a .30-30. `_e` is the Pact figure.
// Legs are three pieces: legL/legR (thigh), shinL/shinR (pivot on the knee) and footL/footR (pivot on the ankle). Knee and ankle are domed so they can fold.
// -X is the soldier's right. Both shoulder pivots share the same height and depth, so pitching both arms about X keeps the left hand on the weapon.
// src/render/infantry.ts moves all of it.
// soldier-poses.ts lifts the weapon out of armR: the arm must stay the last thing added to that part.
import * as THREE from 'three';
import { Geo, MAT, type Model, type Part } from '../render/kit';

export const budget = 2700;

type V = [number, number, number];
type Rand = () => number;
type Kind = 'rifle' | 'at' | 'at_b' | 'manpad' | 'manpad_b' | 'engineer' | 'recon' | 'recon_b' | 'crew';
const tube = (k: Kind) => k === 'at' || k === 'manpad', ghillie = (k: Kind) => k === 'recon' || k === 'recon_b';

const HIP = 0.95, SHOULDER = 1.415, NECK = 1.49, SX = 0.185, LEAN = 0.028, HX = 0.088;
const { FABRIC, FLAT, METAL, GLASS } = MAT;

interface Look {
  camo: number[]; web: number; webDark: number; helmet: number[]; boot: number; dust: number; glove: number; gun: number; gunDark: number; /** surface of the clothing; FABRIC gets the team pattern, FLAT keeps its own colour */ cloth?: number;
}
// Australians: sun-bleached greens and browns, tan furniture on the rifle, red dirt on the boots.
const AUS: Look = { camo: [0x83805c, 0x626a45, 0x9c9470, 0x6c573c], web: 0x6f6a4a, webDark: 0x514d36, helmet: [0x7d7a56, 0x626a45, 0x8f8863, 0x6c573c], boot: 0x6a4f35, dust: 0x86603f, glove: 0x4f4a38, gun: 0x7b7352, gunDark: 0x23231f };
// Militia: whatever was on the hook by the back door. Pale moleskins, red flannel, a lifetime of dust.
const FARM: Look = { camo: [0xa8946c, 0x9c885f, 0xb09c76, 0x94805a], web: 0x6b4a2c, webDark: 0x4a3320, helmet: [0x9a8258, 0x8f774e, 0xa48c62, 0x927a52], boot: 0x5a3a22, dust: 0x8a6a48, glove: 0x4f4a38, gun: 0x7a4a26, gunDark: 0x2a2a2c, cloth: MAT.FLAT };
// Meridian Pact: grey urban trousers and sleeves; the rest of the suit has its own palette below.
const PACT: Look = { camo: [0x6e7070, 0x505254, 0x868683, 0x5c5a55], web: 0x4a4a3a, webDark: 0x2a2a26, helmet: [0x7e664a, 0x725b42, 0x8a7154, 0x65503a], boot: 0x2b2926, dust: 0x5f5140, glove: 0x23221f, gun: 0x45443f, gunDark: 0x201f1d };
const ORANGE = 0xe0672a, ARC = 0xff8a3c;
const SKIN = [0xc58e6c, 0xd0a07e, 0xa9744f, 0x7a4e34, 0x5b3826];

const C = new THREE.Color();
/** Overwrite the colour of a vertex already in the buffer. */
const setCol = (g: Geo, vert: number, hex: number, k = 1) => { C.setHex(hex); g.col[vert * 3] = C.r * k; g.col[vert * 3 + 1] = C.g * k; g.col[vert * 3 + 2] = C.b * k; };

interface Ring { c: V; a: number; b: number; /** surface of the span that starts here: a colour, or a palette for camouflage */ col?: number | number[]; mat?: number; /** raises the front (+Z) of the ring and drops the back */ tilt?: number; }
interface LoftOpt { seg?: number; phase?: number; /** below 1 squares the section off */ sq?: number; cap0?: boolean; cap1?: boolean; flat?: boolean; seed?: number; /** palette = [ground, stripe, crossing]: checked cloth, one colour per facet */ check?: boolean; }

/** Skin a tube through elliptical rings. a is the half-width along X, b the half-size across it. */
function loft(g: Geo, rings: Ring[], o: LoftOpt = {}) {
  const seg = o.seg ?? 6, ph = o.phase ?? 0, sq = o.sq ?? 1, n = rings.length, pw = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), sq);
  const P: THREE.Vector3[][] = rings.map((q, i) => {
    const p0 = rings[Math.max(0, i - 1)].c, p1 = rings[Math.min(n - 1, i + 1)].c, t = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).normalize();
    const u = new THREE.Vector3(1, 0, 0).addScaledVector(t, -t.x);
    if (u.lengthSq() < 0.02) u.set(0, 1, 0).addScaledVector(t, -t.y);
    u.normalize(); const v = new THREE.Vector3().crossVectors(t, u);
    return Array.from({ length: seg }, (_, k) => {
      const th = ph + (k / seg) * Math.PI * 2, p = new THREE.Vector3(...q.c).addScaledVector(u, pw(Math.cos(th)) * q.a).addScaledVector(v, pw(Math.sin(th)) * q.b);
      if (q.tilt) p.y += (q.tilt * (p.z - q.c[2])) / Math.max(q.b, 1e-4);
      return p;
    });
  });
  const N = P.map(r => r.map(() => new THREE.Vector3())), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let j = 0; j < n - 1; j++) for (let k = 0; k < seg; k++) {
    const k1 = (k + 1) % seg; e1.subVectors(P[j + 1][k1], P[j][k]); e2.subVectors(P[j + 1][k], P[j][k1]); e1.cross(e2);
    for (const q of [N[j][k], N[j][k1], N[j + 1][k], N[j + 1][k1]]) q.add(e1);
  }
  const A = (v: THREE.Vector3): V => [v.x, v.y, v.z], nn = (j: number, k: number): V | undefined => { if (o.flat) return undefined; const v = N[j][k]; return v.lengthSq() < 1e-14 ? undefined : A(v.clone().normalize()); };
  for (let j = 0; j < n - 1; j++) {
    const col = rings[j].col ?? 0x888888, base = Array.isArray(col) ? col[0] : col; g.mat(rings[j].mat ?? FABRIC, base);
    for (let k = 0; k < seg; k++) {
      if (o.check && Array.isArray(col)) g.color(col[(j % 2) + (k % 2)]);
      const k1 = (k + 1) % seg, quad: [number, number][] = [[j, k], [j, k1], [j + 1, k1], [j + 1, k]];
      for (const ix of [[0, 1, 2], [0, 2, 3]]) {
        const [x, y, z] = ix.map(i => quad[i]), from = g.pos.length / 3;
        g.tri(A(P[x[0]][x[1]]), A(P[y[0]][y[1]]), A(P[z[0]][z[1]]), nn(x[0], x[1]), nn(y[0], y[1]), nn(z[0], z[1]));
        if (Array.isArray(col) && !o.check && g.pos.length / 3 > from) [x, y, z].forEach(([a, b], i) => setCol(g, from + i, patch(col, a, b, o.seed ?? 0)));
      }
    }
  }
  const cap = (j: number, dir: number) => {
    const col = rings[Math.min(j, n - 2)].col ?? 0x888888; g.mat(rings[Math.min(j, n - 2)].mat ?? FABRIC, Array.isArray(col) ? col[0] : col);
    for (let k = 1; k < seg - 1; k++) dir > 0 ? g.tri(A(P[j][0]), A(P[j][k]), A(P[j][k + 1])) : g.tri(A(P[j][0]), A(P[j][k + 1]), A(P[j][k]));
  };
  if (o.cap0) cap(0, -1); if (o.cap1) cap(n - 1, 1);
}
/** Blotches: a stable pick from the palette for a ring vertex. */
const patch = (p: number[], a: number, b: number, seed: number) => { const h = Math.sin(a * 12.9898 + b * 78.233 + seed * 37.719) * 43758.5453; const f = h - Math.floor(h); return p[f < 0.36 ? 0 : f < 0.62 ? 1 : f < 0.84 ? 2 : 3 % p.length]; };

type Face = 'l' | 'r' | 't' | 'b' | 'f' | 'k';
/** Box without the faces nobody sees (2 triangles each). l = +X, r = -X, t/b = top/bottom, f/k = front/back. tx, tz scale the top. */
function bx(g: Geo, x: number, y: number, z: number, w: number, h: number, d: number, skip = '', o: { tx?: number; tz?: number; rx?: number; ry?: number; rz?: number } = {}) {
  const X = w / 2, Y = h / 2, Z = d / 2, U = X * (o.tx ?? 1), W = Z * (o.tz ?? 1), has = (f: Face) => !skip.includes(f);
  g.push(x, y, z, o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
  if (has('l')) g.quad([X, -Y, Z], [X, -Y, -Z], [U, Y, -W], [U, Y, W]);
  if (has('r')) g.quad([-X, -Y, -Z], [-X, -Y, Z], [-U, Y, W], [-U, Y, -W]);
  if (has('t')) g.quad([-U, Y, W], [U, Y, W], [U, Y, -W], [-U, Y, -W]);
  if (has('b')) g.quad([-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [-X, -Y, Z]);
  if (has('f')) g.quad([-X, -Y, Z], [X, -Y, Z], [U, Y, W], [-U, Y, W]);
  if (has('k')) g.quad([X, -Y, -Z], [-X, -Y, -Z], [-U, Y, -W], [U, Y, -W]);
  g.pop();
}
/** Thin straight rod between two points. */
const rod = (g: Geo, m: number, col: number, a: V, b: V, r0: number, r1 = r0, seg = 3, cap1 = false) => loft(g, [{ c: a, a: r0, b: r0, col, mat: m }, { c: b, a: r1, b: r1 }], { seg, cap1 });

/** Elbow position for a hand target, bent towards pole. */
function elbow(t: V, pole: V, l1 = 0.285, l2 = 0.33): V {
  const T = new THREE.Vector3(...t), d = Math.min(T.length(), l1 + l2 - 0.004), dir = T.clone().normalize(), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const p = new THREE.Vector3(...pole).addScaledVector(dir, -new THREE.Vector3(...pole).dot(dir)).normalize(), e = dir.multiplyScalar(a).addScaledVector(p, h);
  return [e.x, e.y, e.z];
}
/** A gloved or bare hand closed round something: palm, four knuckled fingers, thumb. */
function fist(g: Geo, h: V, ry: number, rx: number, col: number, mat: number) {
  const dk = new THREE.Color(col).multiplyScalar(0.8).getHex(); g.push(h[0], h[1], h[2], rx, ry, 0); g.mat(mat, col); bx(g, 0, -0.01, -0.004, 0.056, 0.078, 0.088, '', { tx: 0.86, tz: 0.9 });
  for (let i = 0; i < 4; i++) { g.mat(mat, i % 2 ? dk : col); bx(g, 0.002, 0.026 - i * 0.022, 0.04 - i * 0.003, 0.074 - i * 0.004, 0.019, 0.036, 'k', { tx: 0.94, tz: 0.85 }); }
  g.mat(mat, dk); bx(g, -0.012, 0.044, 0.012, 0.026, 0.024, 0.062, 'b', { rx: -0.35, tx: 0.8 }); g.pop();
}
function arm(g: Geo, L: Look, hand: V, pole: V, seed: number, o: { skin: number; rolled?: boolean; gloves?: boolean; yaw?: number; pitch?: number }) {
  const e = elbow(hand, pole), at = (k: number): V => [e[0] + (hand[0] - e[0]) * k, e[1] + (hand[1] - e[1]) * k, e[2] + (hand[2] - e[2]) * k], up = (k: number, y = 0): V => [e[0] * k, e[1] * k + y, e[2] * k];
  const fore = o.rolled ? o.skin : L.camo, cloth = L.cloth ?? FABRIC, fm = o.rolled ? FLAT : cloth, cuff = L.camo.map(c => new THREE.Color(c).multiplyScalar(0.84).getHex());
  // shoulder, upper arm with its folds above the elbow, a rolled or buttoned cuff, forearm that tapers to the wrist
  loft(g, [
    { c: [0, 0.058, -0.004], a: 0.028, b: 0.032, col: L.camo, mat: cloth }, { c: up(0.08, 0.018), a: 0.062, b: 0.066, col: L.camo, mat: cloth }, { c: up(0.24), a: 0.069, b: 0.07, col: L.camo, mat: cloth }, { c: up(0.52), a: 0.06, b: 0.062, col: L.camo, mat: cloth },
    { c: up(0.74), a: 0.053, b: 0.054, col: cuff, mat: cloth }, { c: up(0.82), a: 0.061, b: 0.06, col: o.rolled ? cuff : L.camo, mat: cloth }, { c: up(0.97), a: o.rolled ? 0.059 : 0.055, b: o.rolled ? 0.058 : 0.055, col: fore, mat: fm },
    { c: at(0.06), a: 0.046, b: 0.047, col: fore, mat: fm }, { c: at(0.27), a: 0.049, b: 0.05, col: fore, mat: fm }, { c: at(0.62), a: 0.039, b: 0.041, col: o.rolled ? fore : cuff, mat: fm }, { c: at(0.86), a: 0.031, b: 0.034 },
  ], { seg: 8, seed, cap0: true });
  fist(g, hand, o.yaw ?? 0, o.pitch ?? 0, o.gloves ? L.glove : o.skin, o.gloves ? FABRIC : FLAT);
}
/** Triangles arm() adds: soldier-poses.ts takes them off the end of armR to get at the weapon. */
export const ARM_TRIS = (() => { const g = new Geo(); arm(g, AUS, [0.1, -0.09, 0.4], [-0.75, -1, -0.1], 1, { skin: SKIN[0], rolled: true, gloves: true }); return g.tris; })();

/** Leg hanging from the hip, in three pieces. side: +1 left, -1 right. fwd plants the foot ahead or behind so nobody stands to attention. */
function leg(L: Look, side: number, fwd: number, seed: number, pad: boolean): Limb {
  const s = side, mat = L.cloth ?? FABRIC, tint = L.camo.map(c => new THREE.Color(c).lerp(new THREE.Color(L.dust), 0.3).getHex());
  const kx = s * 0.025, kz = 0.045 + fwd * 0.6, ax = s * 0.055, az = fwd - 0.015, thigh = new Geo(), shin = new Geo().push(-kx, 0.45, -kz), foot = new Geo(), o = { seg: 6, seed, phase: Math.PI / 6 };
  const dark = L.camo.map(c => new THREE.Color(c).multiplyScalar(0.8).getHex());
  loft(thigh, [
    { c: [0, 0.035, 0], a: 0.088, b: 0.1, col: L.camo, mat }, { c: [s * 0.006, -0.07, 0.004 + fwd * 0.08], a: 0.092, b: 0.104, col: L.camo, mat }, { c: [s * 0.013, -0.19, 0.012 + fwd * 0.22], a: 0.085, b: 0.095, col: L.camo, mat }, { c: [s * 0.019, -0.31, 0.028 + fwd * 0.4], a: 0.073, b: 0.08, col: dark, mat },
    { c: [s * 0.022, -0.37, 0.036 + fwd * 0.49], a: 0.072, b: 0.076, col: L.camo, mat }, { c: [kx, -0.45, kz], a: 0.061, b: 0.066, col: L.camo, mat }, { c: [kx, -0.495, kz], a: 0.04, b: 0.044 },
  ], { ...o, seg: 8, phase: Math.PI / 8, cap1: true });
  // the pocket on the outside of the thigh, packed out, with its flap
  thigh.mat(mat, L.camo[1]); bx(thigh, s * 0.092, -0.235, 0.014 + fwd * 0.28, 0.036, 0.15, 0.115, s > 0 ? 'r' : 'l', { tx: 0.8, tz: 0.92 }); thigh.mat(mat, dark[1]); bx(thigh, s * 0.096, -0.172, 0.014 + fwd * 0.26, 0.036, 0.038, 0.122, s > 0 ? 'r' : 'l');
  loft(shin, [
    { c: [kx, -0.405, kz], a: 0.04, b: 0.044, col: L.camo, mat }, { c: [kx, -0.45, kz], a: 0.061, b: 0.066, col: L.camo, mat }, { c: [s * 0.03, -0.52, fwd * 0.72 + 0.012], a: 0.057, b: 0.063, col: L.camo, mat }, { c: [s * 0.036, -0.62, fwd * 0.76 - 0.016], a: 0.064, b: 0.073, col: tint, mat }, { c: [s * 0.046, -0.7, fwd * 0.88 - 0.016], a: 0.062, b: 0.068, col: tint, mat }, { c: [s * 0.05, -0.745, fwd * 0.94 - 0.014], a: 0.065, b: 0.07, col: dark, mat },
    { c: [s * 0.051, -0.762, fwd * 0.95 - 0.014], a: 0.051, b: 0.056, col: L.boot, mat }, { c: [ax, -0.875, az + 0.005], a: 0.046, b: 0.056 },
  ], { ...o, seg: 8, phase: Math.PI / 8, cap0: true });
  // boot: heel to toe, toes turned out a little, laced, with a sole that shows
  const dusty = new THREE.Color(L.boot).lerp(new THREE.Color(L.dust), 0.6).getHex(), sole = new THREE.Color(L.boot).multiplyScalar(0.42).getHex(); foot.push(0, -0.075, 0, 0, s * 0.2, 0);
  loft(foot, [{ c: [0, 0.03, -0.012], a: 0.046, b: 0.052, col: L.boot, mat }, { c: [0, 0.08, -0.012], a: 0.045, b: 0.051, col: L.boot, mat }, { c: [0, 0.13, -0.008], a: 0.05, b: 0.056 }], { seg: 8, phase: Math.PI / 8 });
  loft(foot, [{ c: [0, 0.056, -0.088], a: 0.04, b: 0.044, col: L.boot, mat }, { c: [0, 0.064, -0.02], a: 0.047, b: 0.055, col: L.boot, mat }, { c: [0, 0.06, 0.05], a: 0.05, b: 0.05, col: dusty, mat }, { c: [0, 0.047, 0.13], a: 0.049, b: 0.036, col: dusty, mat }, { c: [0, 0.038, 0.185], a: 0.034, b: 0.024 }], { seg: 6, phase: Math.PI / 6, sq: 0.6, cap0: true, cap1: true });
  foot.mat(FLAT, sole); bx(foot, 0, 0.012, 0.075, 0.098, 0.024, 0.2, '', { tz: 0.96 }); bx(foot, 0, 0.015, -0.068, 0.086, 0.03, 0.07, '');
  foot.mat(FLAT, 0x3a3226); for (let i = 0; i < 3; i++) bx(foot, 0, 0.1 + i * 0.014 - i * i * 0.001, 0.058 - i * 0.017, 0.05, 0.007, 0.012, 'kb');
  foot.pop();
  if (pad) { shin.mat(FABRIC, L.webDark); bx(shin, kx, -0.472, kz + 0.055, 0.1, 0.13, 0.055, 'k', { tx: 0.85, tz: 0.7 }); shin.mat(FLAT, 0x3b3a30); bx(shin, kx, -0.468, kz + 0.078, 0.07, 0.075, 0.03, 'k', { tx: 0.75, tz: 0.6 }); shin.mat(FABRIC, L.webDark); bx(shin, kx, -0.51, kz * 0.6 + 0.002, 0.128, 0.018, 0.138, 'tb'); }
  return { thigh, shin, foot, knee: [kx, -0.45, kz], ankle: [ax - kx, -0.425, az - kz] };
}
/** Geometry of one leg, with the knee relative to the hip and the ankle relative to the knee. */
interface Limb { thigh: Geo; shin: Geo; foot: Geo; knee: V; ankle: V }
/** The six leg parts for one figure. */
const legParts = (l: ReturnType<typeof leg>, r: ReturnType<typeof leg>, hx: number, hip: number): Part[] => [
  { name: 'legL', geo: l.thigh, pivot: [hx, hip, 0] }, { name: 'legR', geo: r.thigh, pivot: [-hx, hip, 0] },
  { name: 'shinL', geo: l.shin, pivot: l.knee, parent: 'legL' }, { name: 'shinR', geo: r.shin, pivot: r.knee, parent: 'legR' },
  { name: 'footL', geo: l.foot, pivot: l.ankle, parent: 'shinL' }, { name: 'footR', geo: r.foot, pivot: r.ankle, parent: 'shinR' },
];

function torso(L: Look, k: Kind): Geo {
  const g = new Geo(), light = ghillie(k) || k === 'manpad_b';
  // shirt, belt and armour carrier are one continuous skin so the waist reads as a waist
  const mid = light ? L.camo : L.web, crease = L.camo.map(c => new THREE.Color(c).multiplyScalar(0.82).getHex());
  loft(g, [
    { c: [0, -0.1, 0], a: 0.105, b: 0.085, col: L.camo }, { c: [0, -0.04, 0], a: 0.15, b: 0.112, col: L.camo }, { c: [0, 0.03, 0], a: 0.165, b: 0.12, col: L.webDark }, { c: [0, 0.075, 0.002], a: 0.163, b: 0.118, col: crease }, { c: [0, 0.11, 0.004], a: 0.166, b: 0.122, col: L.camo },
    { c: [0, 0.16, 0.012], a: 0.163, b: 0.119, col: mid }, { c: [0, 0.27, 0.022], a: 0.178, b: 0.131, col: mid }, { c: [0, 0.375, 0.03], a: 0.187, b: 0.138, col: mid }, { c: [0, 0.45, 0.026], a: 0.18, b: 0.12, col: L.camo },
    { c: [0, 0.51, 0.018], a: 0.146, b: 0.09, col: L.camo }, { c: [0, 0.545, 0.026], a: 0.088, b: 0.076, col: crease }, { c: [0, 0.59, 0.034], a: 0.076, b: 0.076, col: crease }, { c: [0, 0.572, 0.034], a: 0.058, b: 0.06 },
  ], { seg: 12, phase: Math.PI / 12, sq: 0.85, seed: 3 });
  // straps over the shoulders, pouches round the belt, a water bottle, a grenade, a radio with its cable
  g.mat(FABRIC, L.web); for (const q of [1, -1]) { bx(g, q * 0.105, 0.505, 0.02, 0.055, 0.03, 0.17, 'b', { rz: -q * 0.42 }); bx(g, q * 0.108, 0.435, 0.128, 0.05, 0.11, 0.024, 'kb', { rx: -0.42 }); }
  g.mat(FABRIC, L.webDark); bx(g, 0.172, 0.02, 0.025, 0.05, 0.11, 0.09, 'r', { tx: 0.86 }); bx(g, -0.165, 0.045, 0.06, 0.05, 0.075, 0.07, 'l', { tx: 0.86 }); bx(g, 0.09, 0.0, -0.13, 0.11, 0.115, 0.06, 'f', { tz: 0.8 }); bx(g, 0, 0.045, 0.122, 0.05, 0.036, 0.016, 'k');
  loft(g, [{ c: [-0.115, -0.045, -0.12], a: 0.04, b: 0.032, col: L.camo[1] }, { c: [-0.118, 0.055, -0.125], a: 0.044, b: 0.035, col: L.camo[1] }, { c: [-0.118, 0.07, -0.125], a: 0.02, b: 0.02, col: 0x23231f, mat: FLAT }, { c: [-0.118, 0.092, -0.125], a: 0.02, b: 0.02 }], { seg: 7, cap0: true, cap1: true });
  if (!light) { loft(g, [{ c: [-0.142, 0.285, 0.12], a: 0.018, b: 0.018, col: 0x4c5236, mat: FLAT }, { c: [-0.142, 0.315, 0.122], a: 0.024, b: 0.024, col: 0x4c5236, mat: FLAT }, { c: [-0.142, 0.345, 0.122], a: 0.017, b: 0.017, col: 0x8a8676, mat: METAL }, { c: [-0.142, 0.366, 0.122], a: 0.01, b: 0.01 }], { seg: 6, cap1: true });
    g.mat(FABRIC, L.webDark); bx(g, 0.142, 0.33, 0.112, 0.055, 0.11, 0.045, 'k'); g.mat(FLAT, 0x20211d); bx(g, 0.142, 0.4, 0.112, 0.042, 0.035, 0.034, 'kb'); rod(g, FLAT, 0x20211d, [0.155, 0.41, 0.105], [0.165, 0.56, 0.06], 0.006, 0.004);
    for (const q of [1, -1]) { g.mat(FABRIC, L.web); bx(g, q * 0.178, 0.245, 0.02, 0.034, 0.17, 0.17, q > 0 ? 'r' : 'l', { tx: 0.8 }); } }
  // name and flag tabs: a hint of colour at close quarters
  g.mat(FLAT, 0x2e3a5e); bx(g, 0.05, 0.43, 0.151, 0.055, 0.03, 0.01, 'k', { rx: -0.35 });
  // front plate and magazine pouches: uneven, because somebody packed them
  g.mat(FABRIC, L.web); bx(g, 0, 0.35, 0.153, 0.25, 0.2, 0.06, 'kb', { tx: 0.74, tz: 0.7 });
  g.mat(FABRIC, L.webDark);
  if (light) { bx(g, 0.075, 0.2, 0.155, 0.09, 0.12, 0.05, 'k'); bx(g, -0.07, 0.17, 0.152, 0.12, 0.09, 0.06, 'k'); }
  else { bx(g, 0.088, 0.185, 0.166, 0.076, 0.135, 0.062, 'k', { tz: 0.8 }); bx(g, 0, 0.178, 0.172, 0.076, 0.135, 0.062, 'k', { tz: 0.8 }); bx(g, -0.088, 0.185, 0.166, 0.076, 0.135, 0.062, 'k', { tz: 0.8 }); }
  return g;
}

function pack(g: Geo, L: Look, k: Kind) {
  const c0 = L.camo[1], c1 = L.camo[3];
  if (k === 'rifle') {
    g.mat(FABRIC, c0); bx(g, 0, 0.31, -0.205, 0.27, 0.36, 0.17, 'f', { tx: 0.84, tz: 0.75 });
    g.mat(FABRIC, L.web); bx(g, 0, 0.23, -0.31, 0.19, 0.17, 0.06, 'f', { tz: 0.7 });
    // rolled hoochie on top, and his brew mug, which has come further than he has
    rod(g, FABRIC, L.camo[2], [-0.17, 0.515, -0.19], [0.17, 0.515, -0.19], 0.055, 0.055, 5, true);
    loft(g, [{ c: [0.165, 0.13, -0.225], a: 0.04, b: 0.04, col: 0xc9c4b0, mat: FLAT }, { c: [0.165, 0.215, -0.225], a: 0.042, b: 0.042 }], { seg: 5, cap0: true });
  } else if (k === 'at') { // nothing behind the tube but a flat pack: the back blast needs the room
    g.mat(FABRIC, c0); bx(g, 0, 0.23, -0.185, 0.27, 0.32, 0.13, 'f', { tx: 0.85, tz: 0.8 }); g.mat(FABRIC, L.web); bx(g, 0, 0.17, -0.265, 0.19, 0.14, 0.05, 'f', { tz: 0.7 });
  } else if (k === 'at_b') { // a spare round across the back, as wide as he is
    g.mat(FABRIC, c0); bx(g, 0, 0.27, -0.185, 0.25, 0.3, 0.13, 'f', { tx: 0.85, tz: 0.8 });
    const a: V = [0.4, 0.63, -0.33], b: V = [-0.4, 0.03, -0.33], at = (t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2]];
    loft(g, [{ c: at(0), a: 0.112, b: 0.112, col: 0x24241f, mat: FLAT }, { c: at(0.1), a: 0.112, b: 0.112, col: 0x24241f, mat: FLAT }, { c: at(0.115), a: 0.074, b: 0.074, col: TUBE, mat: METAL }, { c: at(0.5), a: 0.074, b: 0.074, col: 0xb89a3a, mat: FLAT }, { c: at(0.535), a: 0.074, b: 0.074, col: TUBE, mat: METAL }, { c: at(0.885), a: 0.074, b: 0.074, col: 0x24241f, mat: FLAT }, { c: at(0.9), a: 0.112, b: 0.112, col: 0x24241f, mat: FLAT }, { c: at(1), a: 0.112, b: 0.112 }], { seg: 7, cap0: true, cap1: true });
  } else if (k === 'manpad' || k === 'manpad_b') { // spare missiles stand up over the shoulder like organ pipes
    g.mat(FABRIC, c0); bx(g, 0, 0.27, -0.185, 0.27, 0.34, 0.14, 'f', { tx: 0.85, tz: 0.8 });
    const n = k === 'manpad' ? 1 : 3; for (let i = 0; i < n; i++) { const x = n > 1 ? -0.13 + i * 0.13 : 0.13, y1 = n > 1 ? 1.0 + (i === 1 ? 0.07 : 0) : 0.92; slim(g, [x, -0.12, -0.3], [x * 1.25, y1, -0.33]); }
    g.mat(FABRIC, L.webDark); bx(g, n > 1 ? 0 : 0.13, 0.36, -0.315, n > 1 ? 0.42 : 0.13, 0.05, 0.12, 'f');
  } else if (k === 'engineer') { // a frame of tools; the shovel and the cutters stand clear of the helmet
    g.mat(FABRIC, c1); bx(g, 0, 0.27, -0.22, 0.35, 0.42, 0.2, 'f', { tx: 0.92, tz: 0.85 });
    g.mat(FABRIC, L.webDark); bx(g, 0, 0.17, -0.345, 0.27, 0.17, 0.07, 'f');
    rod(g, FLAT, 0x94703f, [0.205, -0.04, -0.27], [0.215, 0.7, -0.27], 0.016);
    g.mat(METAL, 0x5d5f58); bx(g, 0.217, 0.79, -0.27, 0.15, 0.21, 0.02, '', { tx: 0.62, rz: -0.02 });
    for (const s of [0, 1]) rod(g, FLAT, 0xa83a26, [-0.1 - s * 0.03, 0.46, -0.24], [-0.09 - s * 0.075, 0.66, -0.25], 0.014);
  } else if (k === 'recon') { cape(g, L, 5);
  } else { // radio and a whip aerial that bends as if he had just moved
    if (k === 'recon_b') cape(g, L, 11);
    g.mat(FABRIC, c0); bx(g, 0.02, 0.32, -0.185, 0.22, 0.29, 0.13, 'f', { tx: 0.9, tz: 0.85 });
    g.mat(METAL, L.gunDark); bx(g, 0.06, 0.49, -0.185, 0.1, 0.06, 0.08, 'b');
    loft(g, [{ c: [0.085, 0.5, -0.19], a: 0.011, b: 0.011, col: 0x1c1c1a, mat: METAL }, { c: [0.1, 0.95, -0.225], a: 0.008, b: 0.008 }, { c: [0.135, 1.33, -0.32], a: 0.005, b: 0.005 }], { seg: 3 });
  }
}

const TUBE = 0x5c6338, STRAW = [0x9a8a55, 0x6f7040, 0x55592f, 0xb09c66, 0x7a6238];
/** A slim missile in its launch tube, from tail to nose. */
function slim(g: Geo, a: V, b: V, r = 0.046, body = 0x6f7348) {
  const at = (t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  loft(g, [{ c: at(0), a: r * 1.25, b: r * 1.25, col: 0x23231f, mat: FLAT }, { c: at(0.06), a: r * 1.25, b: r * 1.25, col: body, mat: METAL }, { c: at(0.065), a: r, b: r, col: body, mat: METAL }, { c: at(0.72), a: r, b: r, col: 0xc8a23c, mat: FLAT }, { c: at(0.75), a: r, b: r, col: body, mat: METAL }, { c: at(0.93), a: r, b: r, col: 0x23231f, mat: FLAT }, { c: at(0.935), a: r * 1.3, b: r * 1.3, col: 0x23231f, mat: FLAT }, { c: at(1), a: r * 1.3, b: r * 1.3 }], { seg: 6, cap0: true, cap1: true });
}
/** Ragged strips of hessian hung in a ring: h0 = height, n strips, falling outward. Single triangles: the material draws both sides. */
function rags(g: Geo, n: number, a0: number, a1: number, at: (a: number) => V, len: number, seed: number, w = 0.05, pal = STRAW) {
  const h = (i: number, j: number) => { const v = Math.sin((i + 1) * 12.9898 + j * 78.233 + seed * 37.7) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < n; i++) {
    const a = a0 + ((i + h(i, 1) * 0.7) / n) * (a1 - a0), p = at(a), l = len * (0.6 + h(i, 2) * 0.8), ox = Math.sin(a), oz = Math.cos(a), q: V = [p[0] + ox * (0.03 + 0.05 * h(i, 3)), p[1] - l, p[2] + oz * (0.03 + 0.05 * h(i, 3))], W = w * (0.7 + h(i, 4) * 0.7);
    const A: V = [p[0] + oz * W, p[1], p[2] - ox * W], B: V = [p[0] - oz * W, p[1], p[2] + ox * W], N: V = [ox * 0.8, 0.5, oz * 0.8];
    g.mat(FLAT, pal[Math.floor(h(i, 5) * pal.length)]).tri(B, q, A, N, N, N);
  }
}
/** Ghillie cape over the shoulders and down the back, open in front so the arms are free. */
function cape(g: Geo, L: Look, seed: number) {
  const pal = [0x6f7040, 0x8a7d4c, 0x55592f, 0x75603a];
  loft(g, [{ c: [0, -0.02, -0.16], a: 0.27, b: 0.1, col: pal, mat: FLAT }, { c: [0, 0.2, -0.15], a: 0.25, b: 0.12, col: pal, mat: FLAT }, { c: [0, 0.42, -0.075], a: 0.262, b: 0.15, col: pal, mat: FLAT }, { c: [0, 0.545, -0.01], a: 0.2, b: 0.13, col: pal, mat: FLAT }, { c: [0, 0.6, 0.02], a: 0.09, b: 0.09 }], { seg: 9, seed });
  const back = (y: number, a: number, b: number, z: number) => (t: number): V => [Math.sin(t) * a, y, z + Math.cos(t) * b], P = Math.PI;
  rags(g, 14, P * 0.42, P * 1.58, back(0.01, 0.26, 0.11, -0.15), 0.24, seed); rags(g, 13, P * 0.4, P * 1.6, back(0.26, 0.262, 0.14, -0.13), 0.22, seed + 1); rags(g, 15, P * 0.3, P * 1.7, back(0.46, 0.255, 0.155, -0.05), 0.2, seed + 2);
  void L;
}
function head(L: Look, k: Kind, skin: number, r: Rand): Geo {
  const g = new Geo(), dark = new THREE.Color(skin).multiplyScalar(0.12).getHex(), shade = new THREE.Color(skin).multiplyScalar(0.72).getHex(), beard = k === 'engineer' || ghillie(k), hair = [0x2b211a, 0x4a3323, 0x6b4e33, 0x74432a][Math.floor(r() * 4)];
  // a few degrees of tilt onto the stock: he is looking at something
  g.push(0, 0, 0, 0.06, -0.05, tube(k) ? 0.07 : 0.05);
  const jaw = beard ? hair : new THREE.Color(skin).multiplyScalar(0.9).getHex(), lip = new THREE.Color(skin).lerp(new THREE.Color(0x7a3a30), 0.45).getHex(), brow = new THREE.Color(hair).multiplyScalar(0.8).getHex();
  loft(g, [{ c: [0, -0.02, -0.02], a: 0.054, b: 0.056, col: shade, mat: FLAT }, { c: [0, 0.052, -0.012], a: 0.05, b: 0.054, col: shade, mat: FLAT }, { c: [0, 0.036, 0.034], a: 0.042, b: 0.062, col: jaw, mat: FLAT }, { c: [0, 0.056, 0.03], a: 0.058, b: 0.076, col: jaw, mat: FLAT }, { c: [0, 0.092, 0.02], a: 0.071, b: 0.089, col: beard ? hair : skin, mat: FLAT }, { c: [0, 0.112, 0.018], a: 0.0745, b: 0.0915, col: skin, mat: FLAT }, { c: [0, 0.145, 0.012], a: 0.078, b: 0.094, col: skin, mat: FLAT }, { c: [0, 0.172, 0.012], a: 0.08, b: 0.098, col: skin, mat: FLAT }, { c: [0, 0.215, 0.006], a: 0.078, b: 0.1 }], { seg: 10, phase: Math.PI / 10 });
  g.mat(FLAT, lip); bx(g, 0, 0.081, 0.103, 0.036, 0.009, 0.012, 'k'); g.mat(FLAT, brow); for (const q of [1, -1]) bx(g, q * 0.031, 0.1755, 0.102, 0.034, 0.008, 0.014, 'k', { rz: -q * 0.12 });
  for (const q of [1, -1]) { g.mat(FLAT, shade); bx(g, q * 0.081, 0.128, 0.0, 0.016, 0.05, 0.032, q > 0 ? 'r' : 'l', { tz: 1.2 }); g.mat(FLAT, skin); bx(g, q * 0.05, 0.118, 0.083, 0.03, 0.022, 0.026, 'k', { ry: q * 0.5, tx: 0.7, tz: 0.6 }); }
  g.mat(FLAT, skin).tri([-0.015, 0.118, 0.1], [0.015, 0.118, 0.1], [0, 0.122, 0.127]).tri([0.015, 0.118, 0.1], [0, 0.172, 0.096], [0, 0.122, 0.127]).tri([-0.015, 0.118, 0.1], [0, 0.122, 0.127], [0, 0.172, 0.096]);
  if (k === 'at') { g.mat(GLASS, 0x3d3a30); bx(g, 0, 0.158, 0.088, 0.142, 0.036, 0.036, 'k', { tz: 0.9 }); }  // ballistic glasses
  else { g.mat(FLAT, dark); for (const s of [1, -1]) g.quad([s * 0.031 - 0.014, 0.151, 0.1015], [s * 0.031 + 0.014, 0.151, 0.1015], [s * 0.031 + 0.014, 0.168, 0.1005], [s * 0.031 - 0.014, 0.168, 0.1005]); }
  if (ghillie(k)) {
    // hessian hood, frayed all round and hanging down the neck
    const pal = [0x6f7040, 0x8a7d4c, 0x55592f, 0x75603a];
    loft(g, [{ c: [0, -0.035, -0.035], a: 0.135, b: 0.115, col: pal, mat: FLAT }, { c: [0, 0.08, -0.05], a: 0.118, b: 0.105, col: pal, mat: FLAT }, { c: [0, 0.19, -0.012], a: 0.138, b: 0.162, col: pal, mat: FLAT, tilt: 0.022 }, { c: [0, 0.262, -0.01], a: 0.122, b: 0.142, col: pal, mat: FLAT }, { c: [0, 0.322, -0.02], a: 0.06, b: 0.07 }], { seg: 8, seed: 4, cap1: true });
    const ring = (y: number, a: number, b: number) => (t: number): V => [Math.sin(t) * a, y, -0.014 + Math.cos(t) * b], P = Math.PI;
    rags(g, 13, P * 0.3, P * 1.7, ring(0.2, 0.135, 0.158), 0.17, 3, 0.036); rags(g, 10, 0, P * 2, ring(0.3, 0.085, 0.1), 0.13, 7, 0.036); rags(g, 5, -P * 0.28, P * 0.28, ring(0.215, 0.132, 0.155), 0.045, 9, 0.03);
    g.mat(FLAT, STRAW[1]);
  } else if (k === 'crew') {
    // scrim-covered bush hat over the helmet: wide soft brim, sagging at the back
    loft(g, [{ c: [0, 0.185, -0.004], a: 0.08, b: 0.09, col: L.webDark }, { c: [0, 0.172, -0.004], a: 0.212, b: 0.222, col: L.helmet, tilt: 0.018 }, { c: [0, 0.205, -0.004], a: 0.128, b: 0.146, col: L.webDark, tilt: 0.01 }, { c: [0, 0.232, -0.004], a: 0.124, b: 0.142, col: L.helmet }, { c: [0, 0.3, -0.006], a: 0.082, b: 0.096 }], { seg: 8, seed: 4, cap1: true });
    g.mat(FABRIC, L.camo[2]); bx(g, 0, 0.022, -0.008, 0.17, 0.06, 0.16, 'b', { tx: 0.76, tz: 0.78 });  // sweat scarf
  } else {
    loft(g, [{ c: [0, 0.2, 0.0], a: 0.075, b: 0.09, col: L.webDark, tilt: 0.022 }, { c: [0, 0.163, 0.0], a: 0.128, b: 0.148, col: L.webDark, tilt: 0.034 }, { c: [0, 0.174, 0.0], a: 0.131, b: 0.151, col: L.helmet, tilt: 0.032 }, { c: [0, 0.21, -0.001], a: 0.13, b: 0.15, col: L.helmet, tilt: 0.014 }, { c: [0, 0.245, -0.002], a: 0.121, b: 0.141, col: L.helmet, tilt: 0.004 }, { c: [0, 0.28, -0.004], a: 0.1, b: 0.118, col: L.helmet }, { c: [0, 0.304, -0.006], a: 0.066, b: 0.08, col: L.helmet }, { c: [0, 0.315, -0.006], a: 0.026, b: 0.032 }], { seg: 12, phase: Math.PI / 12, seed: 4 + r() * 3, cap1: true });
    // rails, a battery box on the back, a strobe on top, and the strap down to the chin
    g.mat(FLAT, 0x2f3029); for (const q of [1, -1]) { bx(g, q * 0.13, 0.196, 0.004, 0.012, 0.022, 0.12, q > 0 ? 'r' : 'l'); rod(g, FLAT, 0x34342b, [q * 0.092, 0.165, 0.045], [q * 0.046, 0.036, 0.082], 0.006, 0.006); rod(g, FLAT, 0x34342b, [q * 0.095, 0.16, -0.04], [q * 0.07, 0.075, 0.035], 0.006, 0.006); }
    g.mat(FABRIC, L.webDark); bx(g, 0, 0.212, -0.152, 0.075, 0.05, 0.034, 'f', { tx: 0.85 }); g.mat(FLAT, 0x3b3c34); bx(g, 0.03, 0.312, -0.03, 0.026, 0.016, 0.04, 'b'); g.mat(FABRIC, L.web); bx(g, 0, 0.236, 0.139, 0.052, 0.018, 0.02, 'k', { rx: -0.3 });
    g.mat(FLAT, 0x2c2c27); bx(g, 0.108, 0.125, 0.0, 0.05, 0.085, 0.07, 'r', { tz: 0.75 }); bx(g, -0.108, 0.125, 0.0, 0.05, 0.085, 0.07, 'l', { tz: 0.75 }); // headset
    if (k === 'engineer') { g.mat(GLASS, 0x38362c); bx(g, 0, 0.252, 0.128, 0.17, 0.05, 0.05, 'k', { tz: 0.6 }); } // goggles pushed up
    else if (k === 'rifle') { g.mat(METAL, 0x2c2c27); bx(g, 0, 0.255, 0.142, 0.045, 0.05, 0.04, 'k', { tz: 0.6 }); }
  }
  g.pop(); return g;
}

/** Weapons, authored around the bore: z = 0 is the butt. Returns muzzle z. */
function ef88(g: Geo, L: Look): number {
  g.mat(METAL, L.gun).profile([[0, -0.115], [0, 0.012], [0.12, 0.034], [0.47, 0.034], [0.5, -0.03], [0.3, -0.05], [0.16, -0.075]], 0, 0.052);
  g.mat(METAL, L.gunDark); bx(g, 0, -0.145, 0.165, 0.032, 0.17, 0.075, 't', { rx: 0.16 }); bx(g, 0, -0.1, 0.285, 0.036, 0.11, 0.05, 't', { rx: 0.22 });
  bx(g, 0, 0.082, 0.25, 0.046, 0.062, 0.13, 'b', { tz: 0.8 }); bx(g, 0, 0.045, 0.3, 0.022, 0.022, 0.36, 'b');
  // sight glass, folding fore-grip, charging handle, and a sling that hangs
  g.mat(GLASS, 0x6a3d2a); bx(g, 0, 0.084, 0.319, 0.034, 0.042, 0.006, 'k'); g.mat(METAL, L.gunDark); bx(g, 0, -0.085, 0.43, 0.026, 0.085, 0.032, 't', { rx: 0.1 }); bx(g, 0.032, 0.02, 0.36, 0.02, 0.014, 0.03, 'r'); bx(g, 0, 0.06, 0.45, 0.012, 0.022, 0.012, 'b');
  rod(g, FABRIC, L.webDark, [0.028, -0.04, 0.03], [0.036, -0.17, 0.24], 0.007, 0.007); rod(g, FABRIC, L.webDark, [0.036, -0.17, 0.24], [0.026, -0.02, 0.46], 0.007, 0.007);
  rod(g, METAL, L.gunDark, [0, 0, 0.49], [0, 0, 0.76], 0.014, 0.014, 5); rod(g, METAL, L.gunDark, [0, 0, 0.74], [0, 0, 0.82], 0.022, 0.02, 4, true);
  return 0.82;
}
function carbine(g: Geo, L: Look, pact: boolean): number {
  g.mat(METAL, pact ? L.gun : L.gunDark).profile([[0, -0.1], [0, 0.012], [0.16, 0.02], [0.34, 0.03], [0.34, -0.055], [0.17, -0.045], [0.1, -0.045]], 0, 0.045);
  g.mat(METAL, L.gun); bx(g, 0, 0, 0.42, 0.055, 0.062, 0.2, 'k');
  g.mat(METAL, L.gunDark); bx(g, 0, -0.14, 0.31, 0.03, pact ? 0.22 : 0.18, 0.06, 't', { rx: pact ? -0.3 : -0.14 }); bx(g, 0, -0.1, 0.2, 0.034, 0.1, 0.045, 't', { rx: 0.25 });
  bx(g, 0, 0.066, 0.26, 0.042, 0.055, 0.09, 'b', { tz: 0.8 });
  if (pact) { g.mat(MAT.LIGHT, ARC); bx(g, 0, 0.012, 0.42, 0.06, 0.014, 0.13, 'fk'); }   // charge strip
  rod(g, METAL, L.gunDark, [0, 0, 0.51], [0, 0, 0.67], 0.017, 0.015, 4, true);
  return 0.67;
}
/** Long suppressed rifle, scope as long as a forearm, bipod down. The Pact's is a railgun taller than a man. */
function longRifle(g: Geo, L: Look, pact: boolean): number {
  if (pact) {
    g.mat(METAL, 0x3a3b3c).profile([[-0.02, -0.12], [-0.02, 0.03], [0.32, 0.05], [0.62, 0.05], [0.62, -0.06], [0.3, -0.075], [0.12, -0.05]], 0, 0.075);
    g.mat(FLAT, OLIVE[0]); bx(g, 0, -0.105, 0.44, 0.1, 0.11, 0.26); g.mat(MAT.LIGHT, ARC); bx(g, 0, -0.1, 0.44, 0.106, 0.02, 0.2, 'fktb');   // capacitor under the breech
    g.mat(METAL, L.gunDark); bx(g, 0, -0.12, 0.215, 0.034, 0.12, 0.05, 't', { rx: 0.25 });
    for (const q of [1, -1]) { g.mat(METAL, STEEL2); bx(g, 0, q * 0.038, 1.09, 0.05, 0.034, 0.98, 'k'); }   // the two rails, with daylight between them
    for (let i = 0; i < 4; i++) { g.mat(METAL, i % 2 ? IRON : 0x54554f); bx(g, 0, 0, 0.7 + i * 0.235, 0.082, 0.115, 0.055, ''); }
    g.mat(MAT.LIGHT, ARC); bx(g, 0, 0, 0.8, 0.014, 0.026, 0.3, 'fk');
    g.mat(METAL, L.gunDark); bx(g, 0, 0, 1.6, 0.075, 0.1, 0.07);
    rod(g, METAL, BLACK, [0, 0.125, 0.12], [0, 0.125, 0.56], 0.036, 0.048, 6, true); g.mat(METAL, IRON); bx(g, 0, 0.075, 0.33, 0.03, 0.06, 0.16, 'tb');
    for (const q of [1, -1]) rod(g, METAL, STEEL, [q * 0.03, -0.03, 0.96], [q * 0.12, -0.25, 1.02], 0.012, 0.012, 3, true);
    return 1.64;
  }
  g.mat(FLAT, 0x7d6b45).profile([[0, -0.12], [0, 0.014], [0.14, 0.02], [0.3, 0.018], [0.66, 0.012], [0.66, -0.035], [0.3, -0.05], [0.2, -0.055], [0.13, -0.05]], 0, 0.05);
  g.mat(METAL, L.gunDark); bx(g, 0, 0.018, 0.4, 0.034, 0.036, 0.3, 'b'); bx(g, 0, -0.095, 0.37, 0.03, 0.1, 0.085, 't');
  rod(g, METAL, L.gunDark, [0, 0.092, 0.13], [0, 0.092, 0.3], 0.026, 0.022, 6); rod(g, METAL, L.gunDark, [0, 0.092, 0.3], [0, 0.092, 0.52], 0.022, 0.04, 6, true); g.mat(METAL, L.gunDark); bx(g, 0, 0.055, 0.33, 0.02, 0.04, 0.16, 'tb');
  rod(g, METAL, L.gunDark, [0, 0, 0.64], [0, 0, 1.06], 0.015, 0.013, 5); rod(g, FABRIC, L.camo[3], [0, 0, 1.04], [0, 0, 1.34], 0.028, 0.028, 6, true);
  for (const q of [1, -1]) rod(g, METAL, L.gunDark, [q * 0.015, -0.03, 0.62], [q * 0.1, -0.245, 0.68], 0.009, 0.009, 3, true);
  // a strip of scrim tied round the fore-end
  g.mat(FLAT, STRAW[0]); bx(g, 0, -0.01, 0.56, 0.062, 0.06, 0.05); g.mat(FLAT, STRAW[2]).tri([-0.03, -0.03, 0.59], [0.01, -0.15, 0.58], [0.03, -0.03, 0.59]);
  return 1.34;
}
/** Anti-tank: a log of a tube with big square-shouldered end caps, and the command unit clipped to its side. */
function launcher(g: Geo, L: Look, pact: boolean): number {
  if (pact) { // square-section tube, flared block at the back
    g.mat(METAL, 0x5d5a44); bx(g, 0, 0, 0.1, 0.165, 0.165, 1.0, 'fk');
    g.mat(METAL, L.webDark); bx(g, 0, 0, -0.44, 0.235, 0.235, 0.15, ''); bx(g, 0, 0, 0.6, 0.215, 0.215, 0.08, '');
    g.mat(FLAT, ORANGE); bx(g, 0, 0, 0.45, 0.171, 0.171, 0.04, 'fk');
    return 0.65;
  }
  const d = 0x24241f, q = { seg: 8, phase: Math.PI / 8 };
  loft(g, [{ c: [0, 0, -0.56], a: 0.118, b: 0.118, col: d, mat: FLAT }, { c: [0, 0, -0.45], a: 0.118, b: 0.118, col: d, mat: FLAT }, { c: [0, 0, -0.43], a: 0.077, b: 0.077, col: TUBE, mat: METAL }, { c: [0, 0, 0.02], a: 0.077, b: 0.077, col: 0xb89a3a, mat: FLAT }, { c: [0, 0, 0.05], a: 0.077, b: 0.077, col: TUBE, mat: METAL }, { c: [0, 0, 0.55], a: 0.077, b: 0.077, col: d, mat: FLAT }, { c: [0, 0, 0.57], a: 0.118, b: 0.118, col: d, mat: FLAT }, { c: [0, 0, 0.69], a: 0.118, b: 0.118 }], { ...q, cap0: true, cap1: true });
  return 0.69;
}
/** Anti-air: a long thin tube, grip and battery underneath, and the aerial panel folded out beside it. */
function stinger(g: Geo, L: Look, pact: boolean): number {
  slim(g, [0, 0, -0.62], [0, 0, 0.98], pact ? 0.05 : 0.047, pact ? 0x5d5a44 : 0x6f7348);
  g.mat(METAL, L.gunDark); bx(g, 0, -0.085, 0.36, 0.05, 0.09, 0.34, 't', { tz: 0.9 }); bx(g, 0, -0.17, 0.3, 0.036, 0.12, 0.05, 't', { rx: 0.2 });
  rod(g, METAL, pact ? RUST : 0x8d8a76, [0, -0.1, 0.47], [0, -0.215, 0.5], 0.034, 0.034, 6, true);   // coolant and battery
  g.mat(METAL, pact ? STEEL : 0x55584a); bx(g, -0.125, 0.055, 0.56, 0.17, 0.2, 0.018); g.mat(METAL, L.gunDark); for (const y of [0, 0.055, 0.11]) bx(g, -0.125, y, 0.572, 0.15, 0.012, 0.012, 'k');
  g.mat(METAL, L.gunDark); bx(g, 0.05, 0.075, 0.33, 0.018, 0.075, 0.24, 'b'); if (pact) { g.mat(MAT.LIGHT, ARC); bx(g, 0.062, 0.085, 0.33, 0.01, 0.03, 0.1, 'r'); }
  return 1.0;
}
/** Field glasses, big ones, held to the eyes. */
function glasses(g: Geo) { for (const q of [1, -1]) { rod(g, METAL, 0x2a2c26, [q * 0.036, 0, 0], [q * 0.042, 0, 0.17], 0.024, 0.038, 6, true); g.mat(GLASS, 0x3a4c52); bx(g, q * 0.042, 0, 0.172, 0.045, 0.045, 0.008, 'k'); } g.mat(METAL, 0x2a2c26); bx(g, 0, 0.005, 0.07, 0.06, 0.03, 0.07); }

/** Lever-action .30-30: straight stock, blued receiver, tube magazine under the barrel. */
function leverGun(g: Geo, L: Look): number {
  g.mat(FLAT, L.gun).profile([[0, -0.125], [0, -0.01], [0.23, 0.0], [0.33, 0.0], [0.33, -0.045], [0.24, -0.05]], 0, 0.036);
  g.mat(METAL, 0x3c3d40); bx(g, 0, -0.008, 0.4, 0.036, 0.075, 0.17); bx(g, 0, 0.04, 0.325, 0.014, 0.035, 0.022, 'b', { rx: -0.4 });
  // the lever loop, hanging open enough to see
  g.mat(METAL, L.gunDark); bx(g, 0, -0.085, 0.24, 0.016, 0.014, 0.14, '', { rx: -0.12 }); bx(g, 0, -0.066, 0.315, 0.016, 0.055, 0.014, 'tb'); bx(g, 0, -0.066, 0.172, 0.016, 0.04, 0.014, 'tb');
  g.mat(FLAT, L.gun); bx(g, 0, -0.014, 0.58, 0.04, 0.05, 0.2, 'k', { tx: 0.8 });
  rod(g, METAL, L.gunDark, [0, 0.01, 0.48], [0, 0.01, 1.0], 0.014, 0.012, 5, true); rod(g, METAL, 0x3c3d40, [0, -0.02, 0.67], [0, -0.02, 0.95], 0.01, 0.01, 4, true);
  g.mat(METAL, L.gunDark); bx(g, 0, 0.03, 0.97, 0.006, 0.02, 0.02, 'b'); bx(g, 0, 0.026, 0.52, 0.02, 0.014, 0.014, 'b');
  return 1.0;
}

/** A service pistol, held out in both hands. */
function pistol(g: Geo, L: Look, pact: boolean): number { g.mat(METAL, L.gunDark); bx(g, 0, 0, 0.4, 0.036, 0.045, 0.21, 'k'); bx(g, 0, -0.075, 0.325, 0.034, 0.12, 0.05, 't', { rx: 0.2 }); if (pact) { g.mat(MAT.LIGHT, ARC); bx(g, 0, 0.012, 0.39, 0.04, 0.01, 0.09, 'fk'); } return 0.51; }
function build(k: Kind, r: Rand): Model {
  const L = AUS, skin = SKIN[Math.floor(r() * SKIN.length)], hull = torso(L, k); hull.push(0, 0, 0.034, 0.03); pack(hull, L, k); hull.pop();
  const armR = new Geo(), armL = new Geo(), rolled = k === 'engineer', gloves = tube(k) || ghillie(k);
  let muzzle: V, hr: V, hl: V;   // hands in shoulder-height space with x = 0 on the body's centre line
  if (k === 'at') {
    const x = -0.235, y = 0.145; armR.push(x + SX, y, 0); const z = launcher(armR, L, false); armR.pop(); muzzle = [x + SX, y, z];
    armR.mat(METAL, 0x4d5138); bx(armR, -0.07 + SX, 0.125, 0.33, 0.2, 0.19, 0.2, '', { tx: 0.92 }); armR.mat(FLAT, 0x1d1e1b); bx(armR, -0.045 + SX, 0.15, 0.215, 0.07, 0.07, 0.05, 'f');   // command unit, its eyepiece in front of the right eye
    armR.mat(METAL, 0x24241f); bx(armR, -0.07 + SX, 0.13, 0.45, 0.16, 0.13, 0.05, 'k'); armR.mat(GLASS, 0x6d4a2a); bx(armR, -0.095 + SX, 0.135, 0.478, 0.075, 0.075, 0.012, 'k'); armR.mat(GLASS, 0x2b3a40); bx(armR, -0.02 + SX, 0.135, 0.478, 0.04, 0.045, 0.012, 'k');
    hr = [-0.175, 0.0, 0.3]; hl = [0.045, 0.01, 0.32];
  } else if (k === 'manpad') {
    const x = -0.2, y = 0.13; armR.push(x + SX, y, 0); const z = stinger(armR, L, false); armR.pop(); muzzle = [x + SX, y, z];
    hr = [-0.2, -0.03, 0.31]; hl = [-0.185, 0.045, 0.56];
  } else if (k === 'manpad_b') {
    armR.push(SX, 0.228, 0.14); glasses(armR); armR.pop(); muzzle = [SX, 0.05, 0.6]; hr = [-0.075, 0.2, 0.2]; hl = [0.075, 0.2, 0.2];
    hull.push(0.02, 0.27, 0.2, 0.25, Math.PI / 2, 0); hull.push(0, 0, -0.36, 0.55, 0, 0); carbine(hull, L, false); hull.pop().pop();   // his carbine hangs across his chest
  } else {
    const x = -0.085, y = k === 'recon' ? 0.012 : 0.02, z0 = 0.115; armR.push(x + SX, y, z0);
    const z = k === 'rifle' ? ef88(armR, L) : k === 'recon' ? longRifle(armR, L, false) : k === 'crew' ? pistol(armR, L, false) : carbine(armR, L, false); armR.pop(); muzzle = [x + SX, y, z0 + z];
    const grip = k === 'rifle' ? 0.285 : k === 'crew' ? 0.325 : k === 'recon' ? 0.2 : 0.205, fore = k === 'rifle' ? 0.4 : k === 'crew' ? 0.33 : 0.41;
    hr = [x, y - 0.09, z0 + grip]; hl = [x + 0.006, y - 0.06, z0 + fore];
  }
  arm(armR, L, [hr[0] + SX, hr[1], hr[2]], tube(k) ? [-0.55, -1, 0.1] : [-0.75, -1, -0.1], 1, { skin, rolled, gloves, yaw: 0.25, pitch: 0.15 });
  arm(armL, L, [hl[0] - SX, hl[1], hl[2]], [0.45, -1, 0], 6, { skin, rolled, gloves, yaw: -0.5 });
  const pads = !ghillie(k) /* the launcher man wears one, on the knee he kneels on */, fwd = ghillie(k) ? 0.07 : 0.09;
  return { parts: [
    { name: 'hull', geo: hull, pivot: [0, HIP, 0] }, { name: 'head', geo: head(L, k, skin, r), pivot: [0, NECK, 0.042] },
    { name: 'armL', geo: armL, pivot: [SX, SHOULDER, LEAN] }, { name: 'armR', geo: armR, pivot: [-SX, SHOULDER, LEAN] },
    ...legParts(leg(L, 1, fwd, 2, pads && !tube(k)), leg(L, -1, -fwd, 7, pads), HX, HIP),
  ], muzzles: [{ part: 'armR', at: muzzle }] };
}

// ---------------------------------------------------------------- militia

const FLANNEL = [0x9a4030, 0x6e2a24, 0x33211f], BRASS = 0xc09a48;
/** A farmer with a rifle: flannel shirt, sleeves rolled, bandolier, slouch hat pinned up on the left. */
function militia(r: Rand): Model {
  const L = FARM, skin = SKIN[Math.floor(r() * 3)], shade = new THREE.Color(skin).multiplyScalar(0.7).getHex(), hull = new Geo(), hd = new Geo(), armR = new Geo(), armL = new Geo();
  loft(hull, [
    { c: [0, -0.1, 0], a: 0.108, b: 0.09, col: L.camo, mat: FLAT }, { c: [0, 0.03, 0], a: 0.16, b: 0.12, col: L.webDark, mat: FLAT }, { c: [0, 0.075, 0.002], a: 0.168, b: 0.13, col: FLANNEL, mat: FLAT },
    { c: [0, 0.14, 0.008], a: 0.168, b: 0.128, col: FLANNEL, mat: FLAT }, { c: [0, 0.22, 0.014], a: 0.17, b: 0.122, col: FLANNEL, mat: FLAT }, { c: [0, 0.3, 0.022], a: 0.178, b: 0.124, col: FLANNEL, mat: FLAT }, { c: [0, 0.39, 0.026], a: 0.18, b: 0.122, col: FLANNEL, mat: FLAT },
    { c: [0, 0.505, 0.018], a: 0.142, b: 0.086, col: FLANNEL, mat: FLAT }, { c: [0, 0.555, 0.03], a: 0.07, b: 0.072 },
  ], { seg: 12, phase: Math.PI / 12, sq: 0.9, check: true });
  for (const s of [1, -1]) { hull.mat(FLAT, FLANNEL[0]); bx(hull, s * 0.045, 0.535, 0.098, 0.07, 0.05, 0.02, 'k', { rz: s * 0.5, rx: -0.5 }); }   // collar
  hull.mat(FLAT, 0xd8cfba); bx(hull, 0, 0.525, 0.092, 0.05, 0.05, 0.02, 'k', { rx: -0.4 });   // singlet
  // cartridges round the belt and across the chest
  const band = (pts: V[], w: number) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], m: V = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    frame(hull, a, b, [m[0], 0, m[2]], () => { hull.mat(FLAT, L.web); bx(hull, 0, 0, 0, w, l + 0.01, 0.016, 'ktb'); hull.mat(METAL, BRASS); for (const t of [-0.25, 0.25]) bx(hull, 0, l * t, 0.014, w * 1.05, l * 0.26, 0.018, 'k'); }); } };
  band([[0.125, 0.5, 0.07], [0.095, 0.42, 0.132], [0.04, 0.32, 0.147], [-0.03, 0.22, 0.14], [-0.1, 0.12, 0.122], [-0.155, 0.05, 0.07]], 0.05);
  band([[0.125, 0.5, 0.075], [0.12, 0.515, -0.03], [0.06, 0.4, -0.105], [-0.05, 0.2, -0.122], [-0.13, 0.08, -0.098], [-0.17, 0.045, 0.0]], 0.05);
  hull.mat(METAL, BRASS); bx(hull, 0, 0.05, 0.125, 0.055, 0.045, 0.02, 'k'); hull.mat(METAL, BRASS); for (let i = 0; i < 4; i++) bx(hull, 0.06 + i * 0.022, 0.052, 0.121 - i * 0.007, 0.012, 0.05, 0.02, 'k');
  // canvas dilly bag on the left hip, with his lunch in it
  hull.mat(FLAT, 0x7f7a5a); bx(hull, 0.185, 0.0, -0.07, 0.08, 0.17, 0.19, '', { tz: 0.9 }); hull.mat(FLAT, 0x6a6548); bx(hull, 0.192, 0.055, -0.07, 0.082, 0.07, 0.195, 'b');

  hd.push(0, 0, 0, 0.06, -0.05, 0.05); const F = FLAT, beard = new THREE.Color(skin).lerp(new THREE.Color([0x5a4636, 0x3a2a1e, 0x6b4a2e][Math.floor(r() * 3)]), 0.32).getHex();
  loft(hd, [{ c: [0, -0.02, -0.02], a: 0.054, b: 0.056, col: shade, mat: F }, { c: [0, 0.052, -0.012], a: 0.05, b: 0.054, col: shade, mat: F }, { c: [0, 0.038, 0.034], a: 0.044, b: 0.066, col: beard, mat: F }, { c: [0, 0.06, 0.03], a: 0.06, b: 0.079, col: beard, mat: F }, { c: [0, 0.1, 0.018], a: 0.074, b: 0.091, col: skin, mat: F }, { c: [0, 0.15, 0.012], a: 0.079, b: 0.094, col: skin, mat: F }, { c: [0, 0.205, 0.004], a: 0.076, b: 0.096 }], { seg: 10, phase: Math.PI / 10 });
  for (const q of [1, -1]) { hd.mat(F, shade); bx(hd, q * 0.081, 0.128, 0, 0.016, 0.052, 0.034, q > 0 ? 'r' : 'l', { tz: 1.2 }); hd.mat(F, 0x4a3324); bx(hd, q * 0.031, 0.1755, 0.1, 0.034, 0.009, 0.014, 'k', { rz: -q * 0.12 }); }
  hd.mat(F, skin).tri([-0.015, 0.118, 0.1], [0.015, 0.118, 0.1], [0, 0.122, 0.127]).tri([0.015, 0.118, 0.1], [0, 0.172, 0.096], [0, 0.122, 0.127]).tri([-0.015, 0.118, 0.1], [0, 0.122, 0.127], [0, 0.172, 0.096]);
  hd.mat(F, 0x201812); for (const s of [1, -1]) hd.quad([s * 0.031 - 0.014, 0.151, 0.1015], [s * 0.031 + 0.014, 0.151, 0.1015], [s * 0.031 + 0.014, 0.168, 0.1005], [s * 0.031 - 0.014, 0.168, 0.1005]);
  // brim: both sides skinned; on the left (+X) it folds up against the crown
  const n = 16, y0 = 0.188, inn = (i: number): V => { const a = (i / n) * Math.PI * 2; return [Math.sin(a) * 0.09, y0, Math.cos(a) * 0.106 - 0.004]; };
  const out = (i: number): V => { const a = (i / n) * Math.PI * 2, u = THREE.MathUtils.smoothstep(Math.sin(a), 0.45, 0.85), droop = 0.022 * Math.abs(Math.cos(a)); return [Math.sin(a) * (0.215 - 0.1 * u), y0 - droop + 0.128 * u, Math.cos(a) * (0.225 - 0.03 * u) - 0.004]; };
  for (let i = 0; i < n; i++) { const a = inn(i), b = out(i), c = out(i + 1), d = inn(i + 1), dn = (v: V): V => [v[0], v[1] - 0.008, v[2]]; hd.mat(F, L.helmet[i % 4]).quad(a, b, c, d); hd.mat(F, 0x7a6340).quad(dn(a), dn(d), dn(c), dn(b)); hd.mat(F, 0x7a6340).quad(b, dn(b), dn(c), c); }
  loft(hd, [{ c: [0, y0 - 0.004, -0.004], a: 0.093, b: 0.109, col: 0x4a3a26, mat: F }, { c: [0, 0.222, -0.004], a: 0.092, b: 0.108, col: L.helmet, mat: F }, { c: [0, 0.3, -0.002], a: 0.078, b: 0.1, col: L.helmet, mat: F }, { c: [0, 0.282, -0.002], a: 0.03, b: 0.075 }], { seg: 10, seed: 3, cap1: true });
  hd.pop();

  const x = -0.085, y = 0.02, z0 = 0.105; armR.push(x + SX, y, z0); const z = leverGun(armR, L); armR.pop();
  const sleeves: Look = { ...L, camo: [0x9a4030, 0x7a3028, 0x8c3a2c, 0x5a2620] };
  arm(armR, sleeves, [x + SX, y - 0.062, z0 + 0.25], [-0.75, -1, -0.1], 1, { skin, rolled: true, yaw: 0.25, pitch: 0.15 });
  arm(armL, sleeves, [x + 0.006 - SX, y - 0.05, z0 + 0.42], [0.45, -1, 0], 6, { skin, rolled: true, yaw: -0.5 });
  return { parts: [
    { name: 'hull', geo: hull, pivot: [0, HIP, 0] }, { name: 'head', geo: hd, pivot: [0, NECK, 0.042] },
    { name: 'armL', geo: armL, pivot: [SX, SHOULDER, LEAN] }, { name: 'armR', geo: armR, pivot: [-SX, SHOULDER, LEAN] },
    ...legParts(leg(L, 1, 0.09, 2, false), leg(L, -1, -0.09, 7, false), HX, HIP),
  ], muzzles: [{ part: 'armR', at: [x + SX, y + 0.01, z0 + z] }] };
}

// ---------------------------------------------------------------- Pact powered frames
// A person inside a heavy worn steel frame: quilted olive carrier with tan webbing, gas mask, hoses, clamps, rusty batteries. True size, 2.1 m.
// Everything here is written in metres above the ground with x = 0 on the centre line; part() moves it onto its pivot.

const XHIP = 1.06, XSH = 1.7, XSX = 0.3, XNECK = 1.785, XHX = 0.135, XUP = 0.36, XFORE = 0.42;
const STEEL = 0x787771, STEEL2 = 0x918f87, IRON = 0x4a4945, BLACK = 0x201f1e, RUST = 0x68462f, OLIVE = [0x565a3a, 0x484c30, 0x626642, 0x504e32], TAN = [0x98794f, 0x8a6c47, 0xa4855b], LEATHER = 0x55402d, MASK = 0x60624a;
const part = (p: V) => new Geo().push(-p[0], -p[1], -p[2]);
const add3 = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mid = (a: V, b: V, k = 0.5): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** Local frame between two points: +Y runs from a to b, +Z faces `out`. fn gets the length. */
function frame(g: Geo, a: V, b: V, out: V, fn: (len: number) => void) {
  const y = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = y.length(); y.divideScalar(len);
  const z = new THREE.Vector3(...out); z.addScaledVector(y, -z.dot(y)).normalize(); const x = new THREE.Vector3().crossVectors(y, z);
  const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z), 'YXZ'), c = mid(a, b);
  g.push(c[0], c[1], c[2], e.x, e.y, e.z); fn(len); g.pop();
}
/** Steel collar round a limb at p, limb running along dir. */
function clamp(g: Geo, p: V, dir: V, a: number, b: number, h: number, col = STEEL, seg = 6) {
  const l = Math.hypot(...dir), d: V = [dir[0] / l, dir[1] / l, dir[2] / l];
  loft(g, [{ c: add3(p, d, -h / 2), a, b, col, mat: METAL }, { c: add3(p, d, h / 2), a, b }], { seg, phase: Math.PI / seg, cap0: true, cap1: true, flat: true });
}
/** Hose through points. rib > 0 makes it corrugated: fat pale rings between thin dark ones. */
function hose(g: Geo, pts: V[], r: number, n: number, rib = 0, col = BLACK, seg = 5) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  loft(g, Array.from({ length: n + 1 }, (_, i) => { const p = c.getPoint(i / n), k = rib && i % 2 ? r - rib : r; return { c: [p.x, p.y, p.z] as V, a: k, b: k, col: rib ? (i % 2 ? 0x45433f : 0x8d8b84) : col, mat: rib ? FLAT : METAL }; }), { seg, flat: rib > 0 });
}
/** Dirt, wear and rust: shades vertices by where they are, so stains run across neighbouring plates. y0 = height of the pivot, for mud near the ground. */
function grime(g: Geo, y0: number) {
  const h = (x: number, y: number, z: number) => { const v = Math.sin(Math.round(x * 90) * 12.9898 + Math.round(y * 90) * 78.233 + Math.round(z * 90) * 37.719) * 43758.5453; return v - Math.floor(v); }, rust = new THREE.Color(0x6b3f24), mud = new THREE.Color(0x5e4a34);
  for (let i = 0; i < g.mats.length; i++) {
    const m = g.mats[i]; if (m === MAT.LIGHT || m === GLASS || (g.col[i * 3] > 0.6 && g.col[i * 3 + 2] < 0.05)) continue;
    const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2], a = h(x, y, z), b = h(z + 3, x, y), k = 0.72 + 0.46 * a, r = m === METAL && b > 0.83 ? 0.5 : 0, d = 0.55 * (1 - THREE.MathUtils.smoothstep(y + y0, 0.02, 0.5));
    [rust, mud].forEach((c, j) => { const q = j ? d : r; g.col[i * 3] += (c.r - g.col[i * 3]) * q; g.col[i * 3 + 1] += (c.g - g.col[i * 3 + 1]) * q; g.col[i * 3 + 2] += (c.b - g.col[i * 3 + 2]) * q; });
    for (let q = 0; q < 3; q++) g.col[i * 3 + q] *= k;
  }
}

const VEST: [number, number, number][] = [[1.13, 0.215, 0.17], [1.21, 0.244, 0.198], [1.34, 0.262, 0.21], [1.47, 0.29, 0.228], [1.57, 0.304, 0.23], [1.665, 0.292, 0.205], [1.75, 0.225, 0.145], [1.8, 0.12, 0.11]];
const VSQ = 0.72;
/** Point on the carrier's surface at height y and angle th (0 = left, 90 degrees = front), lifted by o. */
function onVest(y: number, th: number, o: number): V {
  let i = 0; while (i < VEST.length - 2 && VEST[i + 1][0] < y) i++; const p = VEST[i], q = VEST[i + 1], k = (y - p[0]) / (q[0] - p[0]), a = p[1] + (q[1] - p[1]) * k + o, b = p[2] + (q[2] - p[2]) * k + o, pw = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), VSQ);
  return [pw(Math.cos(th)) * a, y, pw(Math.sin(th)) * b];
}

function exoTorso(k: Kind): Geo {
  const g = part([0, XHIP, 0]), D = Math.PI / 180;
  loft(g, [{ c: [0, 0.9, 0], a: 0.1, b: 0.1, col: PACT.camo }, { c: [0, 0.99, 0], a: 0.2, b: 0.155, col: PACT.camo }, { c: [0, 1.13, 0], a: 0.2, b: 0.16 }], { seg: 8, phase: Math.PI / 8, sq: 0.8, seed: 5 });
  loft(g, VEST.map(([y, a, b]) => ({ c: [0, y, 0] as V, a, b, col: OLIVE, mat: FLAT })), { seg: 10, phase: Math.PI / 10, sq: VSQ, seed: 9, flat: true });
  // rows of webbing, stitched into loops
  [1.215, 1.285, 1.4, 1.475, 1.55, 1.625].forEach((y, j) => { const w = j > 1 ? 60 : 54, n = 5; for (let i = 0; i < n; i++) { const t0 = (90 - w + (2 * w * i) / n + 0.7) * D, t1 = (90 - w + (2 * w * (i + 1)) / n - 0.7) * D, h = 0.024; g.mat(FLAT, TAN[(i * 2 + j) % 3]).quad(onVest(y - h, t1, 0.014), onVest(y - h, t0, 0.014), onVest(y + h, t0, 0.014), onVest(y + h, t1, 0.014)); } });
  for (const s of [1, -1]) { g.mat(FLAT, TAN[1]); bx(g, s * 0.15, 1.765, 0.02, 0.07, 0.03, 0.24, 'b', { rz: -s * 0.45, tz: 0.9 }); }   // shoulder straps
  // belt: leather and plate, a big buckle, and boxes all the way round
  loft(g, [{ c: [0, 1.055, 0], a: 0.222, b: 0.182, col: LEATHER, mat: FLAT }, { c: [0, 1.145, 0], a: 0.226, b: 0.186 }], { seg: 10, phase: Math.PI / 10, sq: VSQ, cap1: true, flat: true });
  g.mat(METAL, STEEL2); bx(g, -0.02, 1.1, 0.19, 0.12, 0.085, 0.03, 'k'); g.mat(METAL, IRON); bx(g, -0.02, 1.1, 0.207, 0.07, 0.045, 0.01, 'k');
  g.mat(FLAT, RUST); bx(g, 0.125, 1.1, 0.18, 0.1, 0.1, 0.06, 'k', { ry: 0.25 }); g.mat(METAL, STEEL); bx(g, -0.145, 1.1, 0.175, 0.09, 0.085, 0.06, 'k', { ry: -0.3 });
  // scarf
  loft(g, [{ c: [0, 1.755, 0.012], a: 0.13, b: 0.125, col: BLACK, mat: FLAT }, { c: [0, 1.8, 0.018], a: 0.142, b: 0.14, col: 0x2b2a29, mat: FLAT }, { c: [0, 1.845, 0.012], a: 0.1, b: 0.1 }], { seg: 8, seed: 3, flat: true });
  // the frame: spine, yoke and the two arms that rise behind the shoulders
  g.mat(METAL, IRON); bx(g, 0, 1.44, -0.235, 0.36, 0.56, 0.08, 'f', { tx: 0.9 });
  g.mat(METAL, STEEL); bx(g, 0, 1.73, -0.215, 0.46, 0.07, 0.08, ''); bx(g, 0, 1.12, -0.21, 0.34, 0.08, 0.08, 'f');
  for (const s of [1, -1]) frame(g, [s * 0.1, 1.72, -0.24], [s * 0.34, 1.86, -0.17], [0, 0, 1], l => { g.mat(METAL, STEEL2); bx(g, 0, 0, 0, 0.055, l, 0.055, 'b'); });
  // batteries, rusty, with a charge light
  const big = k === 'engineer' || k === 'rifle';
  for (const s of [1, -1]) { g.mat(FLAT, RUST); bx(g, s * 0.1, big ? 1.46 : 1.38, -0.335, 0.165, big ? 0.4 : 0.3, 0.14, 'f', { tz: 0.9 }); g.mat(METAL, STEEL); bx(g, s * 0.1, 1.45, -0.34, 0.178, 0.035, 0.16, 'f'); g.mat(MAT.LIGHT, ARC); bx(g, s * 0.1, 1.36, -0.408, 0.05, 0.02, 0.012, 'f'); }
  if (k === 'rifle') { g.mat(FLAT, ORANGE); bx(g, 0, 1.672, -0.345, 0.22, 0.024, 0.045, 'bf'); }
  if (k === 'at' || k === 'at_b') for (const s of k === 'at' ? [1] : [0, 1]) frame(g, [0.2 - s * 0.16, 1.04 + s * 0.02, -0.46], [0.08 - s * 0.16 + 0.12, 1.86, -0.4], [0, 0, -1], l => { g.mat(FLAT, s ? OLIVE[0] : OLIVE[2]); bx(g, 0, 0, 0, 0.14, l, 0.14); g.mat(FLAT, ORANGE); bx(g, 0, l * 0.4, 0, 0.146, 0.04, 0.146, 'tb'); });   // spare rounds
  if (k === 'manpad' || k === 'manpad_b') { const n = k === 'manpad' ? 2 : 4; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.125; slim(g, [x, 1.02, -0.47], [x * 1.5, 2.3 + (i % 2) * 0.08, -0.45], 0.05, i % 2 ? 0x5d5a44 : 0x6a6a52); } g.mat(METAL, STEEL); bx(g, 0, 1.5, -0.47, n * 0.13 + 0.04, 0.05, 0.14, 'f'); bx(g, 0, 1.2, -0.47, n * 0.13 + 0.04, 0.05, 0.14, 'f'); }
  if (k === 'engineer') {
    rod(g, METAL, STEEL2, [0.27, 1.02, -0.32], [0.28, 2.0, -0.33], 0.02, 0.02, 3);   // mine detector
    loft(g, [{ c: [0.28, 2.06, -0.35], a: 0.15, b: 0.15, col: IRON, mat: METAL }, { c: [0.28, 2.06, -0.31], a: 0.15, b: 0.15 }], { seg: 6, cap0: true, cap1: true, flat: true });
    for (const s of [0, 1]) loft(g, [{ c: [-0.12 + s * 0.13, 1.68, -0.34], a: 0.055, b: 0.055, col: s ? ORANGE : OLIVE[2], mat: FLAT }, { c: [-0.12 + s * 0.13, 1.88, -0.34], a: 0.055, b: 0.055, col: STEEL, mat: METAL }, { c: [-0.12 + s * 0.13, 1.93, -0.34], a: 0.02, b: 0.02 }], { seg: 5, cap1: true });   // gas bottles for the cutter
    g.mat(FLAT, TAN[1]); bx(g, 0, 1.17, -0.37, 0.4, 0.2, 0.2, 'f');
  }
  if (k === 'recon') { // a torn scrim thrown over the frame
    const P = Math.PI; for (const [y, a, b, z, n, l] of [[1.78, 0.33, 0.2, -0.1, 11, 0.42], [1.55, 0.36, 0.24, -0.16, 11, 0.45], [1.3, 0.34, 0.26, -0.16, 9, 0.42]] as const) rags(g, n, P * 0.45, P * 1.55, t => [Math.sin(t) * a, y, z + Math.cos(t) * b], l, y * 9, 0.075, [0x55585a, 0x3e4143, 0x6b6c68, 0x4b4740]);
    g.mat(FLAT, OLIVE[1]); bx(g, 0.04, 1.62, -0.33, 0.26, 0.17, 0.13, 'f', { tx: 0.9 }); g.mat(FLAT, ORANGE); bx(g, -0.02, 1.712, -0.33, 0.1, 0.014, 0.08, 'b');
    loft(g, [{ c: [0.13, 1.7, -0.34], a: 0.014, b: 0.014, col: BLACK, mat: METAL }, { c: [0.15, 2.2, -0.38], a: 0.01, b: 0.01, col: BLACK, mat: METAL }, { c: [0.19, 2.62, -0.48], a: 0.006, b: 0.006 }], { seg: 3 });
  }
  grime(g, XHIP); return g;
}

function exoHead(k: Kind): Geo {
  const g = part([0, 0, 0]); g.push(0, 0, 0, 0.05, 0, tube(k) ? 0.06 : 0.02, 0.92);
  // rubber face of the mask, then the parts that make it a mask: two lenses, a snout, a filter each side
  loft(g, [{ c: [0, 0.0, 0.0], a: 0.07, b: 0.075, col: BLACK, mat: FLAT }, { c: [0, 0.06, 0.02], a: 0.09, b: 0.105, col: MASK, mat: FLAT }, { c: [0, 0.13, 0.016], a: 0.108, b: 0.126, col: MASK, mat: FLAT }, { c: [0, 0.23, 0.0], a: 0.112, b: 0.128 }], { seg: 8, phase: Math.PI / 8 });
  for (const s of [1, -1]) {
    loft(g, [{ c: [s * 0.053, 0.155, 0.1], a: 0.044, b: 0.044, col: IRON, mat: METAL }, { c: [s * 0.057, 0.156, 0.153], a: 0.041, b: 0.041 }], { seg: 8, flat: true });
    loft(g, [{ c: [s * 0.057, 0.156, 0.15], a: 0.041, b: 0.041, col: 0x9a9a8a, mat: METAL }, { c: [s * 0.0575, 0.156, 0.156], a: 0.031, b: 0.031, col: 0x4a5a5c, mat: GLASS }], { seg: 8 });
    g.mat(GLASS, 0x56686a); for (let i = 1; i < 7; i++) { const q = (j: number): V => [s * 0.0575 + Math.cos(j * Math.PI / 4) * 0.031, 0.156 + Math.sin(j * Math.PI / 4) * 0.031, 0.156]; g.tri(q(0), q(i), q(i + 1)); }
    loft(g, [{ c: [s * 0.06, 0.058, 0.11], a: 0.04, b: 0.04, col: 0x8f8a72, mat: FLAT }, { c: [s * 0.135, 0.034, 0.168], a: 0.046, b: 0.046 }], { seg: 6, cap1: true, flat: true });
  }
  loft(g, [{ c: [0, 0.085, 0.1], a: 0.05, b: 0.05, col: MASK, mat: FLAT }, { c: [0, 0.07, 0.165], a: 0.036, b: 0.036, col: IRON, mat: METAL }, { c: [0, 0.066, 0.185], a: 0.03, b: 0.03 }], { seg: 6, cap1: true, flat: true });
  // helmet: rounded, tan-brown, bolted, with tubes over the crown
  const H = PACT.helmet;
  loft(g, [{ c: [0, 0.15, -0.012], a: 0.135, b: 0.15, col: H, mat: FLAT, tilt: 0.05 }, { c: [0, 0.225, -0.004], a: 0.145, b: 0.166, col: H, mat: FLAT, tilt: 0.012 }, { c: [0, 0.29, -0.006], a: 0.118, b: 0.138, col: H, mat: FLAT }, { c: [0, 0.334, -0.01], a: 0.052, b: 0.064 }], { seg: 10, phase: Math.PI / 10, seed: 2, cap1: true });
  g.mat(METAL, STEEL); for (const s of [1, -1]) { bx(g, s * 0.148, 0.185, -0.005, 0.03, 0.09, 0.09, s > 0 ? 'r' : 'l'); bx(g, s * 0.075, 0.235, 0.146, 0.022, 0.022, 0.02, 'k'); }
  for (const s of [1, -1]) hose(g, [[s * 0.05, 0.285, 0.11], [s * 0.056, 0.345, 0.045], [s * 0.056, 0.345, -0.06], [s * 0.05, 0.25, -0.17]], 0.014, 4, 0, IRON, 3);
  if (k === 'recon') { g.mat(METAL, IRON); bx(g, -0.057, 0.27, 0.16, 0.06, 0.06, 0.09); g.mat(MAT.LIGHT, ARC); bx(g, -0.057, 0.27, 0.207, 0.04, 0.04, 0.006, 'k'); }   // rangefinder on the brow
  if (k === 'engineer') { g.mat(METAL, IRON); bx(g, 0, 0.29, 0.13, 0.19, 0.03, 0.12, 'k', { rx: 0.35 }); }   // welding visor, up
  g.pop(); grime(g, XNECK); return g;
}

/** Arm in the frame, authored round the shoulder pivot. s = +1 left. */
function exoArm(g: Geo, s: number, hand: V, pole: V, seed: number) {
  const e = elbow(hand, pole, XUP, XFORE), up: V = e, fo: V = [hand[0] - e[0], hand[1] - e[1], hand[2] - e[2]], out: V = [s, 0.25, -0.1], w = mid(e, hand, 0.8);
  // corrugated hose: from the yoke behind the shoulder, over, and down to the elbow
  hose(g, [[-s * 0.05, 0.13, -0.2], [s * 0.05, 0.215, -0.17], [s * 0.165, 0.14, -0.1], add3(mid([0, 0, 0], up, 0.45), [s * 0.17, 0.02, -0.03]), add3(e, [s * 0.1, 0.03, -0.03])], 0.05, 15, 0.016, BLACK, 4);
  g.mat(FLAT, IRON); frame(g, [0, 0, 0], up, out, l => { g.mat(FLAT, 0x5e5d56); bx(g, 0, -l * 0.42, 0.055, 0.2, 0.17, 0.12, 'k', { tx: 0.85, tz: 0.8 }); g.mat(METAL, STEEL2); bx(g, 0, l * 0.12, 0.09, 0.05, l * 0.62, 0.035, 'k'); });
  g.mat(FLAT, ORANGE); bx(g, s * 0.06, 0.118, 0.0, 0.06, 0.022, 0.12, 'b', { rz: -s * 0.3 });
  clamp(g, mid([0, 0, 0], up, 0.55), up, 0.1, 0.1, 0.05); clamp(g, e, add3(up, fo, 1), 0.09, 0.09, 0.075, IRON);
  frame(g, e, hand, add3(out, [0, 0.8, 0]), l => { g.mat(FLAT, 0x68675e); bx(g, 0, 0.0, 0.07, 0.13, l * 0.46, 0.045, 'k', { tx: 0.8 }); g.mat(METAL, STEEL2); for (const q of [1, -1]) bx(g, q * 0.082, 0.02, 0.01, 0.022, l * 0.66, 0.035, 'tb'); });
  clamp(g, w, fo, 0.074, 0.074, 0.045);
  hose(g, [add3(e, [s * 0.09, 0, 0]), add3(mid(e, hand, 0.4), [s * 0.13, -0.05, 0]), add3(w, [s * 0.06, -0.02, 0])], 0.013, 4, 0, BLACK, 3);
  loft(g, [{ c: [0, 0.085, 0], a: 0.05, b: 0.055, col: PACT.camo }, { c: mid([0, 0, 0], up, 0.1), a: 0.1, b: 0.1, col: PACT.camo }, { c: e, a: 0.072, b: 0.072, col: PACT.camo }, { c: mid(e, hand, 0.35), a: 0.068, b: 0.068, col: PACT.camo }, { c: mid(e, hand, 0.88), a: 0.046, b: 0.048 }], { seg: 5, seed, cap0: true });
  g.mat(FLAT, PACT.glove); bx(g, hand[0], hand[1], hand[2], 0.1, 0.12, 0.125, '', { tx: 0.8, tz: 0.85, ry: -s * 0.3 });
}

function exoLeg(s: number, fwd: number, seed: number): Limb {
  const hip: V = [s * XHX, XHIP, 0], K: V = [s * 0.158, 0.6, 0.035 + fwd * 0.5], A: V = [s * 0.18, 0.17, fwd - 0.02], g = part(hip), h = part(K), J: V = [A[0], 0.12, A[2]], f = part(J), C = PACT.camo;
  const at = (k: number): V => mid(hip, K, k), sh = (k: number): V => mid(K, A, k), td: V = [K[0] - hip[0], K[1] - hip[1], K[2]], sd: V = [A[0] - K[0], A[1] - K[1], A[2] - K[2]], cut = { seg: 6, phase: Math.PI / 6, seed };
  loft(g, [{ c: [s * 0.12, 1.1, 0], a: 0.115, b: 0.145, col: C }, { c: at(0.3), a: 0.128, b: 0.145, col: C }, { c: at(0.7), a: 0.108, b: 0.12, col: C }, { c: K, a: 0.085, b: 0.092, col: C }, { c: [K[0], K[1] - 0.06, K[2]], a: 0.055, b: 0.06 }], { ...cut, cap1: true });
  frame(g, K, hip, [0, 0, 1], l => {
    g.mat(FLAT, 0x57584a); bx(g, 0, l * 0.18, 0.135, 0.19, 0.2, 0.05, 'k', { tx: 0.9, tz: 0.6 });   // thigh plate
    g.mat(METAL, STEEL); bx(g, 0.05, -l * 0.14, 0.145, 0.05, 0.075, 0.05, 'k'); bx(g, -0.05, -l * 0.14, 0.145, 0.05, 0.075, 0.05, 'k');
    g.mat(METAL, STEEL2); bx(g, s * 0.15, -l * 0.02, 0.0, 0.035, l * 0.92, 0.07, s > 0 ? 'r' : 'l');   // outer strut
    g.mat(FLAT, RUST); bx(g, s * 0.2, l * 0.2, 0.0, 0.075, 0.21, 0.15, s > 0 ? 'r' : 'l', { tz: 0.9 }); g.mat(METAL, STEEL); bx(g, s * 0.204, l * 0.2, 0, 0.08, 0.03, 0.156, s > 0 ? 'r' : 'l');
  });
  clamp(g, at(0.64), td, 0.137, 0.15, 0.06);
  hose(g, [add3(at(0.4), [s * 0.2, 0, 0.03]), add3(at(0.62), [s * 0.25, 0, 0.05]), add3(at(0.86), [s * 0.2, 0, 0.03]), add3(K, [s * 0.11, 0.0, 0.0])], 0.014, 4, 0, BLACK, 3);

  loft(h, [{ c: [K[0], K[1] + 0.06, K[2]], a: 0.055, b: 0.06, col: C }, { c: K, a: 0.085, b: 0.092, col: C }, { c: sh(0.38), a: 0.09, b: 0.102, col: C }, { c: sh(0.68), a: 0.08, b: 0.09, col: PACT.boot, mat: FLAT }, { c: [A[0], 0.12, A[2]], a: 0.08, b: 0.095 }], { ...cut, cap0: true });
  loft(h, [{ c: [K[0], K[1], K[2]], a: 0.062, b: 0.062, col: IRON, mat: METAL }, { c: [K[0] + s * 0.125, K[1], K[2]], a: 0.062, b: 0.062 }], { seg: 7, flat: true, cap1: true });   // knee motor
  frame(h, A, K, [0, 0, 1], l => {
    h.mat(FLAT, OLIVE[0]); bx(h, 0, l * 0.5 + 0.03, 0.095, 0.145, 0.12, 0.06, 'kb', { tx: 0.75, tz: 0.45 }); bx(h, 0, l * 0.5 - 0.085, 0.095, 0.145, 0.11, 0.06, 'kt'); h.mat(FLAT, TAN[0]); for (const y of [0.005, -0.07]) bx(h, 0, l * 0.5 + y, 0.1, 0.155, 0.024, 0.062, 'kb');   // knee pad
    h.mat(FLAT, 0x605f57); bx(h, 0, -0.015, 0.1, 0.13, 0.17, 0.04, 'k', { tx: 1.15 });   // shin plate
    h.mat(METAL, STEEL2); bx(h, s * 0.118, -0.01, 0, 0.035, l * 0.9, 0.065, s > 0 ? 'r' : 'l');
  });
  clamp(h, sh(0.34), sd, 0.118, 0.125, 0.055); clamp(h, sh(0.8), sd, 0.108, 0.118, 0.055);
  hose(h, [add3(K, [s * 0.12, -0.02, 0.02]), add3(sh(0.3), [s * 0.2, 0, 0.03]), add3(sh(0.6), [s * 0.2, 0, 0.02]), add3(sh(0.82), [s * 0.1, 0, 0])], 0.014, 4, 0, BLACK, 3);
  // boot on its steel plate
  f.push(A[0], 0, A[2], 0, s * 0.18, 0);
  f.mat(METAL, IRON); bx(f, 0, 0.02, 0.055, 0.21, 0.04, 0.42, 'b', { tx: 0.92, tz: 0.95 });
  loft(f, [{ c: [0, 0.1, -0.12], a: 0.075, b: 0.075, col: PACT.boot, mat: FLAT }, { c: [0, 0.11, 0.06], a: 0.085, b: 0.085, col: PACT.boot, mat: FLAT }, { c: [0, 0.075, 0.23], a: 0.066, b: 0.045 }], { seg: 6, phase: 0, sq: 0.7, cap0: true, cap1: true });
  f.mat(METAL, STEEL); bx(f, 0, 0.1, 0.17, 0.165, 0.09, 0.11, 'kb', { tx: 0.75, tz: 0.6 });
  f.pop();
  grime(g, XHIP); grime(h, K[1]); grime(f, J[1]); return { thigh: g, shin: h, foot: f, knee: [K[0] - hip[0], K[1] - hip[1], K[2]], ankle: [J[0] - K[0], J[1] - K[1], J[2] - K[2]] };
}

function buildExo(k: Kind): Model {
  const L = PACT, armR = new Geo(), armL = new Geo(); let muzzle: V, hr: V, hl: V, S: number, x: number, y: number, z0: number, z: number;   // hands relative to shoulder height, x from the centre line
  if (k === 'at') {
    S = 1.2; x = -0.29; y = 0.21; z0 = 0.02; armR.push(x + XSX, y, z0, 0, 0, 0, S); z = launcher(armR, L, true) * S; armR.pop();
    armR.mat(METAL, L.gunDark); bx(armR, x + XSX + 0.14, y + 0.01, 0.3, 0.13, 0.13, 0.18); armR.mat(MAT.LIGHT, ARC); bx(armR, x + XSX + 0.15, y + 0.015, 0.395, 0.06, 0.05, 0.02, 'k');
    hr = [-0.25, 0.06, 0.36]; hl = [-0.05, 0.05, 0.42];
  } else if (k === 'manpad') {
    S = 1.15; x = -0.27; y = 0.2; z0 = 0.05; armR.push(x + XSX, y, z0, 0, 0, 0, S); z = stinger(armR, L, true) * S; armR.pop(); hr = [x, y - 0.18, z0 + 0.32 * S]; hl = [x + 0.02, y - 0.1, z0 + 0.58 * S];
  } else {
    const long = k === 'recon'; S = long ? 1.2 : 1.3; x = -0.13; y = long ? -0.02 : -0.17; z0 = long ? 0.17 : 0.2;
    armR.push(x + XSX, y, z0, 0, 0, 0, S); z = (long ? longRifle(armR, L, true) : k === 'crew' ? pistol(armR, L, true) : carbine(armR, L, true)) * S; armR.pop();
    hr = [x, y - 0.1, z0 + 0.2 * S]; hl = [x + 0.01, y - 0.07, z0 + 0.33 * S];
  }
  muzzle = [x + XSX, y, z0 + z];
  exoArm(armR, -1, [hr[0] + XSX, hr[1], hr[2]], k === 'at' ? [-0.7, -1, 0] : [-0.9, -0.8, -0.2], 1);
  exoArm(armL, 1, [hl[0] - XSX, hl[1], hl[2]], [0.8, -1, -0.1], 6);
  grime(armR, XSH); grime(armL, XSH);
  return { parts: [
    { name: 'hull', geo: exoTorso(k), pivot: [0, XHIP, 0] }, { name: 'head', geo: exoHead(k), pivot: [0, XNECK, 0.03] },
    { name: 'armL', geo: armL, pivot: [XSX, XSH, 0] }, { name: 'armR', geo: armR, pivot: [-XSX, XSH, 0] },
    ...legParts(exoLeg(1, 0.09, 2), exoLeg(-1, -0.09, 7), XHX, XHIP),
  ], muzzles: [{ part: 'armR', at: muzzle }] };
}

export const models: Record<string, (r: Rand) => Model> = {
  rifle: r => build('rifle', r), at: r => build('at', r), engineer: r => build('engineer', r), recon: r => build('recon', r), crew: r => build('crew', r), militia,
  at_b: r => build('at_b', r), manpad: r => build('manpad', r), manpad_b: r => build('manpad_b', r), recon_b: r => build('recon_b', r), manpad_e: () => buildExo('manpad'), at_b_e: () => buildExo('at_b'), manpad_b_e: () => buildExo('manpad_b'),
  rifle_e: () => buildExo('rifle'), at_e: () => buildExo('at'), engineer_e: () => buildExo('engineer'), recon_e: () => buildExo('recon'), crew_e: () => buildExo('crew'), militia_e: () => buildExo('recon'),
};
