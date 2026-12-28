// Vegetation: gums, windbreak cypress, saltbush, grass and stumps, plus the leaf spray every foliage card samples.
// The shape of each tree (trunk, limbs, where the foliage sits) comes from a fixed seed, so `gum1_burnt` is the same
// tree as `gum1` with the leaves gone and the swap during a bushfire does not jump. r() only varies leaves and tints.
import { Geo, MAT, type Model } from '../render/kit';

export const budget = 900;

type V = [number, number, number];
type R = () => number;
const TAU = Math.PI * 2;
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mixV = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Small fixed-seed generator for the parts of a tree that must not change between calls. */
const seeded = (s: number): R => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---------- colour ----------
const channel = (h: number, i: number) => (h >> (16 - i * 8)) & 255;
const blend = (a: number, b: number, t: number): number => { let o = 0; for (let i = 0; i < 3; i++) o = (o << 8) | Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * clamp01(t)); return o; };
const shade = (h: number, k: number): number => { let o = 0; for (let i = 0; i < 3; i++) o = (o << 8) | Math.min(255, Math.round(channel(h, i) * k)); return o; };
const lin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
/** One triangle with a colour per corner: patchy bark and shaded leaf clumps without a bark texture. */
function triC(g: Geo, p: [V, V, V], n: [V, V, V], c: [number, number, number], u?: [[number, number], [number, number], [number, number]]) {
  const at = g.col.length; g.tri(p[0], p[1], p[2], n[0], n[1], n[2], u?.[0], u?.[1], u?.[2]);
  if (g.col.length > at) for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) g.col[at + k * 3 + i] = lin(channel(c[k], i));
}

// ---------- wood ----------
interface Limb { pts: V[]; rad: number[]; seg: number; /** 0 trunk, 1 limb, 2 branch */ order: number; }
type BarkFn = (y: number, a: number, order: number, rnd: number) => number;

/** Swept tube through the points, closed to a point or a small cap at the far end. */
function tube(g: Geo, l: Limb, bark: BarkFn, rnd: R, flare = 0) {
  const n = l.pts.length, rings: { p: V; n: V; c: number }[][] = [];
  let side: V = Math.abs(sub(l.pts[1], l.pts[0])[1]) > 0.2 ? [1, 0, 0] : [0, 1, 0];
  for (let i = 0; i < n; i++) {
    const d = norm(sub(l.pts[Math.min(n - 1, i + 1)], l.pts[Math.max(0, i - 1)])), b = norm(cross(d, side)); side = norm(cross(b, d));
    const ring: { p: V; n: V; c: number }[] = [];
    for (let s = 0; s < l.seg; s++) {
      const a = (s / l.seg) * TAU, o = norm(add([side[0] * Math.cos(a), side[1] * Math.cos(a), side[2] * Math.cos(a)], b, Math.sin(a)));
      const lobe = flare && i < 2 ? 1 + flare * Math.max(-0.15, Math.sin(a * 3 + 0.6) * 0.5 + Math.sin(a * 2 + 2) * 0.25) * (i ? 0.45 : 1) : 1, p = add(l.pts[i], o, l.rad[i] * lobe);
      ring.push({ p, n: o, c: bark(p[1], a, l.order, rnd()) });
    }
    rings.push(ring);
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < l.seg; s++) {
    const t = (s + 1) % l.seg, a = rings[i][s], b = rings[i][t], c = rings[i + 1][t], d = rings[i + 1][s];
    triC(g, [a.p, b.p, c.p], [a.n, b.n, c.n], [a.c, b.c, c.c]);
    if (l.rad[i + 1] > 0.001) triC(g, [a.p, c.p, d.p], [a.n, c.n, d.n], [a.c, c.c, d.c]);
  }
}

/** A limb that leaves `from` heading az/el and bends towards `lift` (up is positive) with the elbows gums grow. */
function limb(from: V, az: number, el: number, len: number, r0: number, r1: number, order: number, seg: number, steps: number, lift: number, q: R): Limb {
  const pts: V[] = [from], rad = [r0]; let p = from, e = el, a = az;
  for (let i = 1; i <= steps; i++) {
    const L = (len / steps) * (0.85 + q() * 0.3); p = add(p, [Math.sin(a) * Math.cos(e) * L, Math.sin(e) * L, Math.cos(a) * Math.cos(e) * L]); pts.push(p); rad.push(r0 + (r1 - r0) * (i / steps));
    e += lift / steps + (q() - 0.5) * 0.35; a += (q() - 0.5) * 0.7;
  }
  return { pts, rad, seg, order };
}
const along = (l: Limb, t: number): { p: V; r: number } => { const f = clamp01(t) * (l.pts.length - 1), i = Math.min(l.pts.length - 2, Math.floor(f)); return { p: mixV(l.pts[i], l.pts[i + 1], f - i), r: l.rad[i] + (l.rad[i + 1] - l.rad[i]) * (f - i) }; };

// ---------- foliage ----------
interface Clump { c: V; r: number; h: number; n: number; }
interface Leafage { crown: V; hue: number[]; dark: number; tip: number; size: number; }

/** One leaf card. `top` is the middle of the edge the twig hangs from, `down` runs to the leaf tips. */
function card(g: Geo, top: V, down: V, across: V, w: number, len: number, crown: V, ctr: V, colTop: number, colTip: number, flip: boolean) {
  const a = add(top, across, -w / 2), b = add(top, across, w / 2), c = add(b, down, len), d = add(a, down, len), u0 = flip ? 1 : 0, u1 = 1 - u0;
  const nn = (p: V): V => norm(add(add(norm(sub(p, crown)), norm(sub(p, ctr)), 0.7), [0, 1, 0], 0.35));
  const na = nn(a), nb = nn(b), nc = nn(c), nd = nn(d);
  triC(g, [a, d, c], [na, nd, nc], [colTop, colTip, colTip], [[u0, 1], [u0, 0], [u1, 0]]); triC(g, [a, c, b], [na, nc, nb], [colTop, colTip, colTop], [[u0, 1], [u1, 0], [u1, 1]]);
}

/** A tuft of sprays draped over the end of a branch: flat on top, hanging at the rim, open underneath. */
function drape(g: Geo, k: Clump, f: Leafage, r: R) {
  const a0 = r() * TAU, hue = f.hue[Math.floor(r() * f.hue.length) % f.hue.length];
  for (let i = 0; i < k.n; i++) {
    const t = (i + 0.2 + r() * 0.6) / k.n, th = 0.2 + Math.pow(t, 0.75) * 1.5, az = a0 + i * 2.39996 + (r() - 0.5) * 0.8, rr = k.r * (0.6 + r() * 0.55);
    const at: V = [k.c[0] + Math.sin(az) * Math.sin(th) * rr, k.c[1] + Math.cos(th) * k.h + (r() - 0.5) * k.h * 0.35, k.c[2] + Math.cos(az) * Math.sin(th) * rr];
    // sprays do not radiate neatly from the middle: each one hangs its own way
    const hz = az + (r() - 0.5) * 2, out: V = [Math.sin(hz), 0, Math.cos(hz)], down = norm([out[0] * Math.cos(th) * 0.95, -Math.sin(th) - 0.36, out[2] * Math.cos(th) * 0.95]);
    const tang = norm(cross(down, [out[0], 0.35, out[2]])), across = norm(add(tang, cross(down, tang), (r() - 0.5) * (0.4 + t * 0.7)));
    const s = f.size * (0.78 + r() * 0.5), lit = 0.8 + 0.26 * Math.cos(th) + (r() - 0.5) * 0.18;
    const base = shade(hue, lit), odd = r() < 0.12, tip = blend(base, odd ? f.tip : f.dark, odd ? 0.45 : 0.2 + 0.3 * t);
    card(g, add(at, down, -s * 0.38), down, across, s * (0.95 + r() * 0.2), s * 1.08, f.crown, [k.c[0], k.c[1] - k.h, k.c[2]], base, tip, r() < 0.5);
  }
}

// ---------- the trees ----------
interface Tree { limbs: Limb[]; clumps: Clump[]; bark: BarkFn; leaf: Leafage; flare: number; /** limbs that died long ago: bare silver wood */ dead?: Limb[]; /** a hole where a limb came away: place, way it faces, size */ hollows?: [V, number, number][]; /** clumps of mistletoe hanging in the crown */ mistletoe?: V[]; /** strips of shed bark caught in a fork: place, length */ ribbons?: [V, number][]; }

/** Mottled smooth bark: cream with salmon and olive-grey patches where last year's bark has let go. */
const spotted: BarkFn = (y, _a, o, q) => { const c = q < 0.42 ? 0xcfc4ad : q < 0.62 ? 0xbca58c : q < 0.82 ? 0x9c9a88 : 0x857d6e; return y < 0.5 ? blend(c, 0x6e6152, 0.7) : o === 2 ? blend(c, 0xb5a48c, 0.5) : c; };
/** River red gum: rough grey-brown stocking at the butt, streaked cream and grey above. */
const redgum: BarkFn = (y, a, o, q) => { const up = q < 0.45 ? 0xb9ad98 : q < 0.7 ? 0xa08d78 : 0x8a8478, lo = q < 0.5 ? 0x5d4c3e : 0x74614f; return blend(lo, up, (y - 1.2 - Math.sin(a * 2) * 0.7) / 2.4 + (o ? 0.2 : 0)); };
const sapling: BarkFn = (y, _a, _o, q) => blend(0x6f5a47, q < 0.5 ? 0xb8ab94 : 0x9b8d78, (y - 0.4) / 1.6);
const pencil: BarkFn = (_y, _a, _o, q) => (q < 0.5 ? 0x5e5044 : 0x74655a);
/** Charcoal, with ash grey on the high side and a little scorched rust where the bark split. */
const charred: BarkFn = (y, _a, o, q) => { const c = q < 0.55 ? 0x1b1816 : q < 0.8 ? 0x292422 : q < 0.92 ? 0x3d3733 : 0x54301c; return blend(c, 0x4a4541, clamp01((y - 6) / 12) * (o === 2 ? 0.7 : 0.45)); };

/** Silver-grey wood of a limb that died years ago. */
const silver: BarkFn = (_y, _a, _o, q) => (q < 0.5 ? 0x9c958a : q < 0.8 ? 0x857e73 : 0xaea79a);
const MISTLETOE = [0x8c8650, 0x99804c, 0x7e8250];
/** A bare forked spar on the side of a tree. */
function deadLimb(t: Tree, from: V, az: number, el: number, len: number, r: number, q: R) {
  const l = limb(from, az, el, len, r, r * 0.3, 1, 5, 3, 0.25, q), m = along(l, 0.6); (t.dead ??= []).push(l, limb(m.p, az + 0.9, el + 0.35, len * 0.4, m.r * 0.8, 0.008, 2, 3, 2, 0.2, q));
}
/** Hollow: a dark hole inside a swollen lip of healed bark. */
function hollow(g: Geo, [p, az, size]: [V, number, number], burnt: boolean) {
  const o: V = [Math.sin(az), 0, Math.cos(az)], s: V = [o[2], 0, -o[0]], at = (a: number, k: number, out: number): V => { const e = add(add(p, s, Math.cos(a) * size * k), o, out); return [e[0], e[1] + Math.sin(a) * size * 1.5 * k, e[2]]; }, n = 6, lip = burnt ? 0x2c2623 : 0x8f7f6b, dark = 0x15110e;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, A = at(a, 1, 0.05), B = at(b, 1, 0.05), C = at(a, 1.5, -0.05), D = at(b, 1.5, -0.05); triC(g, [add(p, o, 0.03), A, B], [o, o, o], [dark, dark, dark]); triC(g, [C, D, B], [o, o, o], [lip, lip, dark]); triC(g, [C, B, A], [o, o, o], [lip, dark, dark]); }
}

function forkOut(t: Tree, parent: Limb, at: number, az: number, el: number, len: number, r: number, lift: number, q: R, cl: { r: number; h: number; n: number }, twigs = 2) {
  const s = along(parent, at), l = limb(s.p, az, el, len, Math.min(r, s.r * 0.95), r * 0.42, 1, 5, 3, lift, q); t.limbs.push(l);
  for (let i = 0; i < twigs; i++) {
    const w = along(l, i === 0 ? 1 : 0.62 - i * 0.08), tl = len * (0.26 + q() * 0.16), b = limb(w.p, az + (i % 2 ? 1 : -1) * (0.5 + q() * 0.7), 0.35 + q() * 0.55, tl, w.r * 0.85, 0.015, 2, 3, 2, 0.1, q); t.limbs.push(b);
    const e = b.pts[2], k = 0.85 + q() * 0.35; t.clumps.push({ c: [e[0], e[1] - cl.h * 0.35, e[2]], r: cl.r * k, h: cl.h * k, n: cl.n });
  }
}

/** Spotted / lemon gum: a pale pole, clean for half its height, with a high broken crown.
 * Shape 1 lost its top and carries on from two side limbs round a hollow; shape 2 leans away under a one-sided crown with mistletoe in it. */
function tall(v = 0): Tree {
  if (v) return tallAlt(v);
  const q = seeded(41), t: Tree = { limbs: [], clumps: [], bark: spotted, flare: 0.5, leaf: { crown: [0.2, 9.6, 0], hue: [0x9ba088, 0xa5a68a, 0x929c88], dark: 0x646d5c, tip: 0xb8977a, size: 1.6 } };
  const k: Limb = { pts: [[0, -0.5, 0], [0, 0.5, 0], [0.06, 2.6, 0.03], [-0.06, 5.2, 0.12], [0.1, 7.7, 0.06], [0.38, 10, -0.1], [0.3, 12.2, -0.32], [0.62, 14.2, -0.2]], rad: [0.56, 0.4, 0.345, 0.315, 0.28, 0.215, 0.13, 0.05], seg: 7, order: 0 }; t.limbs.push(k);
  const c = { r: 1.3, h: 0.7, n: 9 };
  forkOut(t, k, 4.05 / 7, 2.3, 0.5, 4.9, 0.14, 0.45, q, c, 3);
  forkOut(t, k, 4.6 / 7, 5.3, 0.6, 5, 0.16, 0.4, q, c, 3);
  forkOut(t, k, 5.1 / 7, 0.6, 0.55, 4.3, 0.12, 0.4, q, c, 3);
  forkOut(t, k, 5.6 / 7, 3.8, 0.65, 3.8, 0.1, 0.35, q, c);
  forkOut(t, k, 6.2 / 7, 1.7, 0.6, 2.9, 0.075, 0.3, q, c);
  t.clumps.push({ c: [0.6, 14.4, -0.2], r: 1.3, h: 0.9, n: 11 });
  // a dead stub, because every old gum keeps one
  t.limbs.push({ pts: [[0, 6.3, 0.1], [-0.55, 6.75, 0.5], [-0.75, 7.25, 0.62]], rad: [0.085, 0.06, 0.03], seg: 4, order: 1 });
  return t;
}

function tallAlt(v: number): Tree {
  const q = seeded(v === 1 ? 52 : 67), base = tall(), t: Tree = { ...base, limbs: [], clumps: [], leaf: { ...base.leaf, crown: v === 1 ? [0, 9.4, 0] : [1.4, 9.8, 0.3], hue: v === 1 ? [0xa1a184, 0x9a9c80, 0xaaa786] : [0x929f8c, 0x9ba48c, 0x8c998c] } }, c = { r: 1.35, h: 0.72, n: 9 };
  if (v === 1) {
    const k: Limb = { pts: [[0, -0.5, 0], [0, 0.5, 0], [-0.1, 2.6, 0.05], [0.08, 5, -0.08], [0, 7.2, 0.1], [0.1, 8.8, 0.12]], rad: [0.6, 0.44, 0.38, 0.34, 0.29, 0.2], seg: 7, order: 0 };
    const a: Limb = { pts: [[0, 6.9, 0.1], [1, 8.6, 0.5], [1.3, 10.7, 0.5], [1.9, 12.6, 0.7]], rad: [0.21, 0.17, 0.11, 0.04], seg: 6, order: 1 }, b: Limb = { pts: [[0, 6.3, 0.1], [-0.9, 7.8, -0.5], [-1.2, 9.6, -0.6], [-1.6, 11.3, -1.1]], rad: [0.19, 0.15, 0.1, 0.04], seg: 6, order: 1 };
    t.limbs.push(k, a, b); forkOut(t, a, 0.55, 0.3, 0.45, 2.9, 0.09, 0.3, q, c); forkOut(t, a, 0.78, 2.3, 0.5, 2.6, 0.08, 0.3, q, c); forkOut(t, b, 0.5, 5.4, 0.45, 3, 0.09, 0.3, q, c); forkOut(t, b, 0.75, 3.6, 0.5, 2.5, 0.08, 0.3, q, c);
    t.clumps.push({ c: [1.9, 12.8, 0.7], r: 1.35, h: 0.9, n: 11 }, { c: [-1.6, 11.5, -1.1], r: 1.3, h: 0.9, n: 11 });
    t.dead = [{ pts: [[0.1, 8.7, 0.12], [0.18, 10, 0.05], [0.02, 11.2, -0.1]], rad: [0.19, 0.12, 0.03], seg: 5, order: 1 }]; t.hollows = [[[0.1, 7.7, 0.36], 0.1, 0.13]]; t.ribbons = [[[0.3, 7.3, 0.3], 1.8], [[-0.35, 6.9, -0.05], 1.3]];
  } else {
    const k: Limb = { pts: [[0, -0.5, 0], [0.02, 0.5, 0], [0.3, 2.7, 0.06], [0.52, 5.3, 0.02], [0.95, 7.9, 0.2], [1.05, 10.2, 0.05], [1.5, 12.3, 0.2], [1.6, 13.8, 0.35]], rad: [0.54, 0.39, 0.33, 0.3, 0.26, 0.19, 0.11, 0.04], seg: 7, order: 0 }; t.limbs.push(k);
    forkOut(t, k, 0.52, 1.5, 0.5, 4.6, 0.15, 0.45, q, c, 3); forkOut(t, k, 0.64, 0.3, 0.55, 4.2, 0.13, 0.4, q, c, 3); forkOut(t, k, 0.72, 2.7, 0.6, 3.9, 0.12, 0.35, q, c); forkOut(t, k, 0.82, 4.9, 0.8, 2.6, 0.08, 0.3, q, c); forkOut(t, k, 0.88, 1.2, 0.6, 2.8, 0.07, 0.3, q, c);
    t.clumps.push({ c: [1.6, 14, 0.35], r: 1.3, h: 0.9, n: 11 }); deadLimb(t, [0.48, 4.9, 0.02], 4.6, 0.55, 1.9, 0.1, q); const e = t.limbs[1].pts; t.mistletoe = [e[2]]; t.ribbons = [[[0.95, 7.7, 0.4], 2]];
  }
  return t;
}

/** River red gum: short massive bole that forks low into elbowed limbs under a wide, layered crown.
 * Shape 1 is stag-headed, its middle limb long dead and a hollow in the bole; shape 2 is a pair of low arms with mistletoe. */
function spreading(v = 0): Tree {
  if (v) return spreadingAlt(v);
  const q = seeded(77), t: Tree = { limbs: [], clumps: [], bark: redgum, flare: 0.55, leaf: { crown: [0, 5.6, 0], hue: [0x8e957e, 0x999b80, 0x85917f], dark: 0x566050, tip: 0xa88b6c, size: 1.95 } };
  const k: Limb = { pts: [[0, -0.5, 0], [0, 0.45, 0], [0.05, 1.6, 0.04], [0.08, 2.5, 0.02], [0.05, 3.3, 0], [0, 4, 0]], rad: [1, 0.78, 0.67, 0.6, 0.4, 0], seg: 8, order: 0 };
  const a: Limb = { pts: [[0.05, 2.2, 0], [1.1, 4.2, 0.5], [1.7, 6.1, 0.6], [3, 7.8, 1.2], [3.5, 9.6, 1.1]], rad: [0.5, 0.4, 0.3, 0.2, 0.09], seg: 6, order: 1 };
  const b: Limb = { pts: [[0.05, 2.1, 0], [-1, 4.1, -0.6], [-1.3, 5.9, -1.5], [-2.7, 7.4, -1.9], [-3, 9, -2.5]], rad: [0.5, 0.38, 0.29, 0.19, 0.08], seg: 6, order: 1 };
  const c: Limb = { pts: [[0.1, 2.5, 0], [0, 5, 0.25], [-0.6, 7.2, 0.9], [-0.3, 9.4, 0.9], [-0.7, 11.2, 1.2]], rad: [0.46, 0.35, 0.27, 0.17, 0.07], seg: 6, order: 1 };
  t.limbs.push(k, a, b, c); const f = { r: 1.65, h: 0.8, n: 10 };
  forkOut(t, a, 0.45, 2.5, 0.25, 4.7, 0.18, 0.3, q, f); forkOut(t, a, 0.72, 0.9, 0.3, 3.4, 0.13, 0.2, q, f);
  forkOut(t, b, 0.42, 5.6, 0.25, 4.9, 0.18, 0.25, q, f); forkOut(t, b, 0.7, 3.5, 0.35, 3.5, 0.13, 0.2, q, f);
  forkOut(t, c, 0.5, 6.2, 0.4, 4.5, 0.16, 0.2, q, f); forkOut(t, c, 0.74, 3.2, 0.45, 3.8, 0.12, 0.2, q, f);
  for (const [l, r] of [[a, 1.7], [b, 1.6], [c, 1.8]] as [Limb, number][]) { const e = l.pts[4]; t.clumps.push({ c: [e[0], e[1] + 0.2, e[2]], r, h: 1, n: 11 }); }
  return t;
}

function spreadingAlt(v: number): Tree {
  const q = seeded(v === 1 ? 88 : 93), base = spreading(), t: Tree = { ...base, limbs: [], clumps: [], leaf: { ...base.leaf, hue: v === 1 ? [0x96987a, 0xa09e80, 0x8c927a] : [0x84937f, 0x8d9a80, 0x7f8d80] } }, f = { r: 1.65, h: 0.8, n: 10 };
  const k: Limb = { pts: [[0, -0.5, 0], [0, 0.45, 0], [v === 1 ? -0.1 : 0.12, 1.5, 0.04], [0, 2.4, 0.02], [0, 3.1, 0], [0, 3.7, 0]], rad: [1.05, 0.82, 0.7, 0.62, 0.42, 0], seg: 8, order: 0 };
  if (v === 1) {
    const a: Limb = { pts: [[0.05, 2.1, 0], [1.2, 3.9, 0.7], [2, 5.7, 0.8], [3.1, 7.1, 1.6], [3.7, 8.7, 1.5]], rad: [0.5, 0.4, 0.29, 0.19, 0.08], seg: 6, order: 1 }, b: Limb = { pts: [[-0.05, 2, 0], [-1.1, 4, 0.3], [-1.5, 6, 0.2], [-2.8, 7.8, 0.6], [-2.9, 9.6, 0.3]], rad: [0.5, 0.39, 0.29, 0.19, 0.08], seg: 6, order: 1 };
    t.limbs.push(k, a, b); forkOut(t, a, 0.45, 2.7, 0.25, 4.4, 0.18, 0.3, q, f); forkOut(t, a, 0.72, 0.5, 0.3, 3.6, 0.13, 0.2, q, f); forkOut(t, b, 0.45, 5.9, 0.25, 4.5, 0.18, 0.25, q, f); forkOut(t, b, 0.72, 3.9, 0.35, 3.8, 0.13, 0.2, q, f);
    t.dead = [{ pts: [[0, 2.5, -0.05], [-0.1, 5, -0.7], [0.4, 7.2, -1.1], [0.1, 9.3, -1.9], [0.5, 10.9, -2]], rad: [0.42, 0.31, 0.22, 0.12, 0.02], seg: 5, order: 1 }]; deadLimb(t, [0.4, 7.2, -1.1], 1.9, 0.6, 2.4, 0.12, q); deadLimb(t, [-0.05, 5.4, -0.75], 4.4, 0.5, 2.2, 0.12, q); t.hollows = [[[-0.03, 1.75, 0.68], 0, 0.17]];
    for (const l of [a, b]) { const e = l.pts[4]; t.clumps.push({ c: [e[0], e[1] + 0.2, e[2]], r: 1.75, h: 1, n: 11 }); }
  } else {
    const a: Limb = { pts: [[0.05, 1.9, 0], [1.5, 3.5, 0.2], [2.7, 4.9, 0.7], [4, 6.2, 0.6], [4.6, 7.9, 0.9]], rad: [0.52, 0.42, 0.31, 0.2, 0.08], seg: 6, order: 1 }, b: Limb = { pts: [[-0.05, 2.2, 0], [-0.8, 4.3, -0.3], [-0.7, 6.5, -0.9], [-1.6, 8.4, -0.9], [-1.5, 10.3, -1.4]], rad: [0.52, 0.41, 0.3, 0.19, 0.08], seg: 6, order: 1 };
    t.limbs.push(k, a, b); forkOut(t, a, 0.42, 3, 0.35, 3.9, 0.17, 0.3, q, f); forkOut(t, a, 0.68, 0.3, 0.35, 3.6, 0.13, 0.2, q, f); forkOut(t, b, 0.4, 5.1, 0.25, 4.8, 0.18, 0.25, q, f); forkOut(t, b, 0.62, 0.9, 0.35, 3.6, 0.14, 0.2, q, f); forkOut(t, b, 0.8, 3.2, 0.4, 3.2, 0.1, 0.2, q, f);
    for (const l of [a, b]) { const e = l.pts[4]; t.clumps.push({ c: [e[0], e[1] + 0.2, e[2]], r: 1.75, h: 1, n: 11 }); } t.mistletoe = [t.limbs[3].pts[2], t.limbs[9].pts[2]]; deadLimb(t, [-0.1, 3, 0], 2.2, 0.35, 2, 0.12, q);
  }
  return t;
}

/** Young gum: whippy double leader, foliage carried most of the way down.
 * Shape 1 is three stems from one old root; shape 2 is drawn up thin, bare below, with last year's dead twigs still on. */
function young(v = 0): Tree {
  if (v) return youngAlt(v);
  const q = seeded(19), t: Tree = { limbs: [], clumps: [], bark: sapling, flare: 0.25, leaf: { crown: [0, 4.4, 0], hue: [0x9ca58f, 0x93a393, 0xa6a88c], dark: 0x68745f, tip: 0xbc8f74, size: 1.25 } };
  const k: Limb = { pts: [[0, -0.4, 0], [0, 0.3, 0], [0.1, 2, 0.05], [0.02, 3.9, -0.1], [0.28, 6, -0.12], [0.18, 7.9, 0.05]], rad: [0.23, 0.16, 0.13, 0.1, 0.065, 0.02], seg: 6, order: 0 }; t.limbs.push(k);
  const c = { r: 0.95, h: 0.62, n: 10 };
  forkOut(t, k, 0.42, 1, 0.75, 2.5, 0.06, 0.4, q, c); forkOut(t, k, 0.52, 3.9, 0.85, 2.7, 0.065, 0.3, q, c); forkOut(t, k, 0.63, 5.6, 0.8, 2.1, 0.05, 0.3, q, c);
  forkOut(t, k, 0.72, 2.4, 0.8, 1.9, 0.045, 0.3, q, c); forkOut(t, k, 0.84, 0.2, 0.9, 1.2, 0.03, 0.2, q, c, 1);
  t.clumps.push({ c: [0.2, 7.9, 0], r: 1, h: 0.85, n: 13 });
  return t;
}

function youngAlt(v: number): Tree {
  const q = seeded(v === 1 ? 23 : 29), base = young(), t: Tree = { ...base, limbs: [], clumps: [], leaf: { ...base.leaf, hue: v === 1 ? [0x98a08a, 0xa3a68c, 0x9da58e] : [0x94a08f, 0x98a48f, 0x9ba28b] } }, c = { r: 0.95, h: 0.62, n: 10 };
  if (v === 1) {
    for (const [az, H, lean] of [[0.4, 7.2, 0.17], [2.6, 6.2, 0.24], [4.6, 5.2, 0.27]]) { const x = Math.sin(az), z = Math.cos(az), at = (h: number, w: number): V => [x * (0.12 + h * lean * w), h, z * (0.12 + h * lean * w)], s: Limb = { pts: [[x * 0.1, -0.4, z * 0.1], [x * 0.12, 0.3, z * 0.12], at(H * 0.33, 1.1), at(H * 0.68, 0.9), at(H, 0.85)], rad: [0.17, 0.12, 0.095, 0.06, 0.015], seg: 5, order: 0 }; t.limbs.push(s); forkOut(t, s, 0.6, az + 0.7, 0.75, 1.9, 0.05, 0.3, q, c, 1); forkOut(t, s, 0.78, az - 0.9, 0.8, 1.7, 0.04, 0.3, q, c, 1); t.clumps.push({ c: at(H, 0.85), r: 0.95, h: 0.75, n: 11 }); }
  } else {
    const k: Limb = { pts: [[0, -0.4, 0], [0, 0.3, 0], [-0.08, 2.2, 0.05], [0.1, 4.4, 0.02], [-0.02, 6.6, 0.12], [0.2, 8.5, 0.06]], rad: [0.2, 0.14, 0.115, 0.09, 0.06, 0.018], seg: 6, order: 0 }; t.limbs.push(k);
    forkOut(t, k, 0.66, 1.4, 0.85, 2.1, 0.05, 0.3, q, c); forkOut(t, k, 0.74, 3.7, 0.9, 1.9, 0.045, 0.3, q, c); forkOut(t, k, 0.82, 5.7, 0.9, 1.6, 0.04, 0.3, q, c); t.clumps.push({ c: [0.2, 8.5, 0], r: 1, h: 0.85, n: 13 }); for (const [y, az] of [[2.4, 0.8], [3.2, 3.1], [3.9, 5]]) deadLimb(t, [0, y, 0.04], az, 0.35, 0.9, 0.03, q);
  }
  return t;
}

const one = (hull: Geo): Model => ({ parts: [{ name: 'hull', geo: hull }] });
function build(t: Tree, r: R, burnt = false): Model {
  const g = new Geo().mat(MAT.BARK), q = seeded(5);
  for (const l of t.limbs) tube(g, l, burnt ? charred : t.bark, q, l.order ? 0 : t.flare);
  // with the leaves gone the fine wood shows: thin curled twigs off every limb
  if (burnt) for (const l of t.limbs) if (l.order) for (const at of l.order === 1 ? [0.45, 0.68, 0.88] : [0.55]) { const s = along(l, at), e = sub(l.pts[l.pts.length - 1], l.pts[0]); tube(g, limb(s.p, Math.atan2(e[0], e[2]) + (q() < 0.5 ? -1 : 1) * (0.6 + q() * 0.8), 0.5 + q() * 0.5, 0.6 + q() * 0.8, Math.min(0.035, s.r * 0.6), 0, 2, 3, 2, 0.5, q), charred, q); }
  for (const l of t.dead ?? []) tube(g, l, burnt ? charred : silver, q); for (const h of t.hollows ?? []) hollow(g, h, burnt);
  if (!burnt) {
    for (const [p, L] of t.ribbons ?? []) for (let i = 0; i < 3; i++) { const a = q() * TAU, w = 0.05 + q() * 0.04, x = p[0] + Math.sin(a) * 0.12, z = p[2] + Math.cos(a) * 0.12, l = L * (0.6 + q() * 0.4), n: V = [Math.sin(a), 0.2, Math.cos(a)], e: V = [x + Math.sin(a) * 0.25, p[1] - l, z + Math.cos(a) * 0.25], c = q() < 0.5 ? 0x8a6a4e : 0x6f5644; triC(g, [[x - w, p[1], z], e, [x + w, p[1], z]], [n, n, n], [c, shade(c, 1.25), c]); }
    g.mat(MAT.LEAF); for (const k of t.clumps) drape(g, k, t.leaf, r); for (const m of t.mistletoe ?? []) drape(g, { c: [m[0], m[1] - 0.55, m[2]], r: 0.5, h: 0.75, n: 9 }, { crown: m, hue: MISTLETOE, dark: 0x55502f, tip: 0xa8623c, size: 0.95 }, r);
  }
  return one(g);
}

// ---------- cypress ----------
const cyR = (y: number) => { const t = clamp01((y - 0.35) / 10.4); return 2.15 * Math.pow(1 - t, 0.62) * (0.72 + 0.28 * clamp01(t * 6)); };
function cypress(r: R): Model {
  const g = new Geo().mat(MAT.BARK), q = seeded(8);
  tube(g, { pts: [[0, -0.4, 0], [0, 1.2, 0]], rad: [0.42, 0.28], seg: 6, order: 0 }, pencil, q);
  // a dark solid heart, so light never shows through a hedge of these
  const ys = [0.15, 1.6, 3.4, 5.4, 7.4, 9.1, 10.3], heart: Limb = { pts: ys.map((y): V => [0, y, 0]), rad: ys.map((y, i) => (i === ys.length - 1 ? 0 : cyR(y) * (0.7 + q() * 0.1))), seg: 8, order: 0 };
  tube(g, heart, (y, _a, _o, z) => shade(blend(0x1c241b, 0x2e3a2a, y / 11), 0.85 + z * 0.3), q);
  g.mat(MAT.LEAF); const N = 240;
  for (let i = 0; i < N; i++) {
    // rows of upswept sprays, tips breaking the outline
    const t = (i + r() * 0.8) / N, y = 0.05 + 9.5 * Math.pow(t, 1.12), az = i * 2.39996 + (r() - 0.5) * 0.4, out: V = [Math.sin(az), 0, Math.cos(az)], R0 = cyR(y) * (0.72 + r() * 0.2), s = (1.4 - 0.55 * (y / 11)) * (0.85 + r() * 0.35);
    const at: V = [out[0] * R0, y, out[2] * R0], up = norm([out[0] * 0.55 + (r() - 0.5) * 0.4, 1, out[2] * 0.55 + (r() - 0.5) * 0.4]), across = norm(add(norm(cross([0, 1, 0], out)), out, (r() - 0.5) * 0.9));
    const c = shade(blend(0x4e5d49, 0x687257, r()), 0.8 + 0.25 * (y / 11)); card(g, at, up, across, s, s * 1.15, [0, y - 1.6, 0], [0, y - 0.6, 0], shade(c, 0.6), c, r() < 0.5);
  }
  for (const a of [0.3, 1.35, 2.4]) card(g, [0, 9.75, 0], [Math.sin(a) * 0.06, 1, Math.cos(a) * 0.06], [Math.cos(a), 0, -Math.sin(a)], 0.95, 1.5, [0, 8, 0], [0, 9, 0], 0x46543f, 0x687257, false);
  return one(g);
}
function cypressBurnt(): Model {
  const g = new Geo().mat(MAT.BARK), q = seeded(8);
  tube(g, { pts: [[0, -0.4, 0], [0.05, 1.2, 0], [-0.05, 4.5, 0.08], [0.08, 8, 0], [0, 10.6, 0.05]], rad: [0.42, 0.3, 0.2, 0.1, 0.02], seg: 7, order: 0 }, charred, q);
  for (let i = 0; i < 30; i++) { const y = 0.9 + 8.7 * Math.pow(i / 30, 0.95), L = cyR(y) * (0.65 + q() * 0.6); tube(g, limb([0, y, 0], i * 2.39996, 0.35 + q() * 0.3, L, 0.075 - y * 0.005, 0.012, 2, 3, 2, 0.6, q), charred, q); }
  return one(g);
}

// ---------- low things ----------
function scrub(r: R, burnt: boolean): Model {
  const g = new Geo().mat(MAT.BARK), q = seeded(63), tops: V[] = [];
  for (let i = 0; i < 9; i++) { const az = i * 2.39996, l = limb([Math.sin(az) * 0.16, -0.15, Math.cos(az) * 0.16], az + (q() - 0.5) * 0.5, 0.65 + q() * 0.6, 1.25 + q() * 0.6, 0.05, 0.014, 2, 4, 3, 0.35, q); tube(g, l, burnt ? charred : (_y, _a, _o, z) => (z < 0.5 ? 0x7a6a58 : 0x94836c), q); tops.push(l.pts[3], l.pts[2]); if (burnt) tube(g, limb(l.pts[2], az + 1 + q(), 0.7, 0.5, 0.022, 0.006, 2, 3, 2, 0.2, q), charred, q); }
  if (burnt) return one(g);
  g.mat(MAT.LEAF);
  // stiff upright sprays standing off a mound, silver-grey the way saltbush is
  const N = 120, hues = [0xaab0ac, 0xb6b8a8, 0x9ba7a4];
  for (let i = 0; i < N; i++) {
    const t = (i + r()) / N, th = 0.1 + Math.pow(t, 0.6) * 1.45, az = i * 2.39996 + (r() - 0.5) * 0.5, lump = 0.82 + 0.2 * Math.sin(az * 3 + 1) + 0.12 * Math.sin(az * 5 + th * 4), out: V = [Math.sin(az), 0, Math.cos(az)], k = 0.7 + r() * 0.3;
    const at: V = [out[0] * Math.sin(th) * 1.12 * lump * k, 0.1 + Math.cos(th) * 1.25 * lump * k, out[2] * Math.sin(th) * 1.12 * lump * k];
    const up = norm([out[0] * (0.25 + th * 0.55) + (r() - 0.5) * 0.7, 0.75, out[2] * (0.25 + th * 0.55) + (r() - 0.5) * 0.7]), across = norm(add(norm(cross([0, 1, 0], out)), out, (r() - 0.5) * 1.4)), s = 0.56 + r() * 0.26;
    const c = shade(hues[Math.floor(r() * 3) % 3], 0.78 + 0.24 * Math.cos(th) + (r() - 0.5) * 0.2); card(g, at, up, across, s, s * 1.1, [0, -0.2, 0], [0, 0.1, 0], shade(c, 0.66), c, r() < 0.5);
  }
  return one(g);
}

/** Solid blades (the ground cover shader has no leaf texture): eight straight ones and two stalks, each a thin stem with a seed head.
 * uv is not a texture place here: x is the number of the blade, y how far (m) the corner lies to the side of the blade's middle line. Blade n always points
 * n * 2.39996 radians round, so the grass shader can turn this one tuft into tussock, kangaroo grass, wallaby grass or dead stalks. */
function tuft(r: R): Model {
  const g = new Geo().mat(MAT.BARK), up: V = [0, 1, 0];
  for (let i = 0; i < 10; i++) {
    const az = i * 2.39996, o: V = [Math.sin(az), 0, Math.cos(az)], s: V = [o[2], 0, -o[0]], stalk = i >= 8, w = 0.021 + r() * 0.01, b = add([0, 0, 0], o, 0.02 + r() * 0.08), h = stalk ? 0.46 + r() * 0.06 : 0.36 + (i % 3) * 0.08 + r() * 0.08, lean = stalk ? 0.2 + r() * 0.06 : 0.07 + (i % 4) * 0.05 + r() * 0.05;
    const n = norm(add(o, up, 1.4)), lo = 0x8c7a48, hi = r() < 0.4 ? 0xcdb67c : 0xb9a468, tip = add(add(b, o, lean), up, h);
    if (!stalk) { triC(g, [add(b, s, -w), add(b, s, w), tip], [n, n, n], [lo, lo, hi], [[i, -w], [i, w], [i, 0]]); continue; }
    const neck = add(add(b, o, lean * 0.4), up, h * 0.94), mid = mixV(neck, tip, 0.45), m0 = add(mid, s, -0.022), m1 = add(mid, s, 0.022);
    triC(g, [add(b, s, -0.007), add(b, s, 0.007), neck], [n, n, n], [lo, lo, hi], [[i, -0.007], [i, 0.007], [i, 0]]); triC(g, [neck, m1, tip], [n, n, n], [hi, hi, hi], [[i, 0], [i, 0.022], [i, 0]]); triC(g, [neck, tip, m0], [n, n, n], [hi, hi, hi], [[i, 0], [i, 0], [i, -0.022]]);
  }
  return one(g);
}

function stump(): Model {
  const g = new Geo().mat(MAT.BARK), q = seeded(12), S = 12, up: V = [0, 1, 0];
  const bark: BarkFn = (y, _a, _o, z) => blend(z < 0.5 ? 0x4f4034 : 0x6b5949, 0x8f8070, y * 0.6);
  // rings from below ground to the sawn face; the back is higher where the hinge tore
  const ys = [-0.35, 0.02, 0.22, 0.62], rs = [0.78, 0.62, 0.49, 0.44], rings = ys.map((y, i) => Array.from({ length: S }, (_, s) => {
    const a = (s / S) * TAU, k = rs[i] * (1 + (3 - i) * 0.05 * Math.sin(a * 4 + 0.7) + (q() - 0.5) * 0.05), x = Math.cos(a) * k, z = -Math.sin(a) * k;
    return { p: [x, i === 3 ? y + (x < -0.15 ? 0.13 : 0) + (q() - 0.5) * 0.02 : y, z] as V, n: norm([Math.cos(a), i < 3 ? 0.35 : 0.05, -Math.sin(a)]), c: bark(y, 0, 0, q()) };
  }));
  for (let i = 0; i < 3; i++) for (let s = 0; s < S; s++) { const e = (s + 1) % S, a = rings[i][s], b = rings[i][e], c = rings[i + 1][e], d = rings[i + 1][s]; triC(g, [a.p, b.p, c.p], [a.n, b.n, c.n], [a.c, b.c, c.c]); triC(g, [a.p, c.p, d.p], [a.n, c.n, d.n], [a.c, c.c, d.c]); }
  for (let s = 0; s < S; s++) {
    // greyed sapwood round a dark red heart
    const a = rings[3][s].p, b = rings[3][(s + 1) % S].p, ia: V = [a[0] * 0.8, a[1] + 0.004, a[2] * 0.8], ib: V = [b[0] * 0.8, b[1] + 0.004, b[2] * 0.8], sap = 0xa8927a, heart = 0x6e4a3a, mid: V = [0.02, 0.63, 0];
    triC(g, [a, b, ib], [up, up, up], [sap, sap, sap]); triC(g, [a, ib, ia], [up, up, up], [sap, sap, sap]); triC(g, [mid, ia, ib], [up, up, up], [shade(heart, 0.65), heart, heart]);
  }
  for (const a of [0.5, 2.2, 3.6, 5.1]) tube(g, { pts: [[Math.sin(a) * 0.36, 0.2, Math.cos(a) * 0.36], [Math.sin(a) * 0.72, 0.03, Math.cos(a) * 0.72], [Math.sin(a + 0.15) * 1.1, -0.12, Math.cos(a + 0.15) * 1.1]], rad: [0.15, 0.11, 0.03], seg: 5, order: 1 }, bark, q);
  return one(g);
}

export const models: Record<string, (r: () => number) => Model> = {
  gum0: r => build(tall(), r), gum1: r => build(spreading(), r), gum2: r => build(young(), r),
  gum0_burnt: r => build(tall(), r, true), gum1_burnt: r => build(spreading(), r, true), gum2_burnt: r => build(young(), r, true),
  // two other shapes of each gum, picked by tree number when the map is drawn; each has its own burnt twin
  gum0b: r => build(tall(1), r), gum0c: r => build(tall(2), r), gum1b: r => build(spreading(1), r), gum1c: r => build(spreading(2), r), gum2b: r => build(young(1), r), gum2c: r => build(young(2), r),
  gum0b_burnt: r => build(tall(1), r, true), gum0c_burnt: r => build(tall(2), r, true), gum1b_burnt: r => build(spreading(1), r, true), gum1c_burnt: r => build(spreading(2), r, true), gum2b_burnt: r => build(young(1), r, true), gum2c_burnt: r => build(young(2), r, true),
  cypress, cypress_burnt: cypressBurnt,
  scrub: r => scrub(r, false), scrub_burnt: r => scrub(r, true),
  grass_tuft: tuft, stump,
};

// ---------- leaf spray texture ----------
/** A hanging spray of sickle-shaped gum leaves. The twig enters at the middle of the top edge, leaves hang to the bottom. */
export function paintLeaves(ctx: CanvasRenderingContext2D, size: number): void {
  const q = seeded(2035), S = size; ctx.clearRect(0, 0, S, S);
  // An almost invisible wash of leaf colour: far below the alpha cut, but it stops distant mip levels blending to black.
  ctx.fillStyle = 'rgba(122,134,98,0.04)'; ctx.fillRect(0, 0, S, S);
  type P = [number, number]; const rgb = (h: number) => `rgb(${channel(h, 0)},${channel(h, 1)},${channel(h, 2)})`;
  const bez = (a: P, b: P, c: P, t: number): P => { const u = 1 - t; return [a[0] * u * u + 2 * b[0] * u * t + c[0] * t * t, a[1] * u * u + 2 * b[1] * u * t + c[1] * t * t]; };
  /** Tapered curved ribbon from a to c. */
  const ribbon = (a: P, b: P, c: P, w0: number, w1: number, col: number) => {
    const L: P[] = [], Rr: P[] = []; for (let i = 0; i <= 8; i++) { const t = i / 8, p = bez(a, b, c, t), n = bez(a, b, c, Math.min(1, t + 0.02)), m = bez(a, b, c, Math.max(0, t - 0.02)), dx = n[0] - m[0], dy = n[1] - m[1], l = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2; L.push([p[0] - (dy / l) * w, p[1] + (dx / l) * w]); Rr.push([p[0] + (dy / l) * w, p[1] - (dx / l) * w]); }
    ctx.fillStyle = rgb(col); ctx.beginPath(); [...L, ...Rr.reverse()].forEach((p, i) => (i ? ctx.lineTo(p[0] * S, p[1] * S) : ctx.moveTo(p[0] * S, p[1] * S))); ctx.closePath(); ctx.fill();
  };
  /** Sickle leaf: both edges bow the same way, one more than the other, down to a long drawn-out point. */
  const leaf = (x: number, y: number, ang: number, len: number, wid: number, bow: number, col: number) => {
    const dx = Math.sin(ang), dy = Math.cos(ang), at = (t: number, o: number): P => [(x + dx * len * t + dy * o) * S, (y + dy * len * t - dx * o) * S];
    const half = (o: number, c: number) => { ctx.fillStyle = rgb(c); ctx.beginPath(); ctx.moveTo(...at(0, 0)); ctx.bezierCurveTo(...at(0.22, bow * 0.7 + o), ...at(0.62, bow + o * 0.8), ...at(1, 0)); ctx.bezierCurveTo(...at(0.62, bow), ...at(0.22, bow * 0.7), ...at(0, 0)); ctx.closePath(); ctx.fill(); };
    half(wid, shade(col, 1.1)); half(-wid, shade(col, 0.86));
    const m = (t: number): P => { const p = at(t, bow * 2.55 * t * (1 - t)); return [p[0] / S, p[1] / S]; }; ribbon(m(0.02), [m(0.5)[0] * 2 - (m(0.02)[0] + m(0.95)[0]) / 2, m(0.5)[1] * 2 - (m(0.02)[1] + m(0.95)[1]) / 2], m(0.95), 0.0042, 0.001, shade(col, 1.28));
  };
  const stem: [P, P, P] = [[0.5, 0], [0.42, 0.32], [0.55, 0.74]], twigs: [P, P, P][] = [];
  for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, t = 0.03 + i * 0.112, a = bez(...stem, t), reach = 0.42 - 0.1 * t - q() * 0.06; twigs.push([a, [a[0] + s * reach * 0.6, a[1] - 0.05 + q() * 0.05], [a[0] + s * reach, Math.min(0.8, a[1] + 0.1 + q() * 0.12)]]); }
  twigs.push(stem);
  const cols = [0x868d74, 0x90967c, 0x7e8876, 0x9aa084, 0x949572, 0x88928a], all: { x: number; y: number; a: number; l: number; w: number; b: number; c: number }[] = [];
  for (let i = 0; i < 400; i++) {
    const tw = twigs[i % twigs.length], p = bez(...tw, 0.12 + 0.88 * Math.pow(q(), 0.8)), a = (p[0] - 0.5) * 1.1 + (q() - 0.5) * 1.25, l = 0.17 + q() * 0.11, tx = p[0] + Math.sin(a) * l, ty = p[1] + Math.cos(a) * l;
    if (tx < 0.035 || tx > 0.965 || ty > 0.985 || p[1] < 0.02) continue;
    const odd = q(), c = odd < 0.02 ? 0x98745a : odd < 0.07 ? 0xaea274 : cols[Math.floor(q() * cols.length)];
    all.push({ x: p[0], y: p[1], a, l, w: 0.0175 + q() * 0.008, b: (q() < 0.5 ? -1 : 1) * (0.012 + q() * 0.02), c });
  }
  // back leaves in shadow first, then the twigs, then the lit ones
  all.forEach((f, i) => { if (i < all.length * 0.45) leaf(f.x, f.y, f.a, f.l, f.w, f.b, shade(f.c, 0.72)); });
  for (const t of twigs) ribbon(...t, t === stem ? 0.014 : 0.008, 0.003, t === stem ? 0x7a5a42 : 0x8a6a4c);
  all.forEach((f, i) => { if (i >= all.length * 0.45) leaf(f.x, f.y, f.a, f.l, f.w, f.b, shade(f.c, 0.95 + 0.2 * (i / all.length))); });
}
