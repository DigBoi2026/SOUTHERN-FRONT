// A soldier sat on the ground, resting: one knee up, forearm hung over it, weapon upright beside him. Every other stance is solved live by
// src/render/infantry.ts from the standing figure; this one needs bent elbows, so it is skinned once here.
// Head, torso, pack and weapon are the very same geometry as src/parts/soldiers.ts, moved into place, so face, kit and colours cannot
// drift apart. Only the limbs are skinned again here, shoulder to fist and hip to boot, because a rigid leg cannot kneel.
// Each pose is a skeleton written in metres on the ground: where the hips are, how the back is bent, where the feet and the weapon go.
// Elbows and knees are solved from that. -X is the soldier's right; rotations are [pitch, yaw, roll], pitch forward positive.
import * as THREE from 'three';
import { Geo, MAT, type Model } from '../render/kit';
import { Rng } from '../sim/core';
import { models as STANDING } from './soldiers';

export const budget = 1200;

type V = [number, number, number];
type Kind = 'rifle' | 'at' | 'at_b' | 'manpad' | 'engineer' | 'recon' | 'recon_b';
const KINDS: Kind[] = ['rifle', 'at', 'at_b', 'manpad', 'engineer', 'recon', 'recon_b'];
const { FABRIC, FLAT } = MAT;

// the same numbers as the standing figure
const HIP = 0.95, SHOULDER = 1.415, NECK = 1.49, SX = 0.185, LEAN = 0.028, HX = 0.088, THIGH = 0.452, SHIN = 0.428, UPPER = 0.285, FORE = 0.33, ANKLE = 0.075;
const ARM_TRIS = 52;   // the arm is the last thing soldiers.ts adds to armR; everything before it is the weapon
const SKIN = [0xc58e6c, 0xd0a07e, 0xa9744f, 0x7a4e34, 0x5b3826];
interface Look { camo: number[]; webDark: number; boot: number; dust: number; glove: number; }
const AUS: Look = { camo: [0x83805c, 0x626a45, 0x9c9470, 0x6c573c], webDark: 0x514d36, boot: 0x6a4f35, dust: 0x86603f, glove: 0x4f4a38 };

const mix = (a: number, b: number, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();
const vec = (v: V) => new THREE.Vector3(...v), arr = (v: THREE.Vector3): V => [v.x, v.y, v.z];
const lerp3 = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** Point p of something standing at `at` and turned by `rot`. */
const put = (at: V, rot: V, p: V): V => arr(vec(p).applyEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ')).add(vec(at)));

interface Ring { c: V; a: number; b: number; col?: number | number[]; mat?: number; }
const C = new THREE.Color();
const patch = (p: number[], a: number, b: number, seed: number) => { const h = Math.sin(a * 12.9898 + b * 78.233 + seed * 37.719) * 43758.5453, f = h - Math.floor(h); return p[f < 0.36 ? 0 : f < 0.62 ? 1 : f < 0.84 ? 2 : 3 % p.length]; };
/** Skin a tube through elliptical rings. The frame is carried along the limb, so a folded knee does not twist. */
function loft(g: Geo, rings: Ring[], o: { seg?: number; phase?: number; sq?: number; cap0?: boolean; cap1?: boolean; seed?: number } = {}) {
  const seg = o.seg ?? 6, ph = o.phase ?? 0, sq = o.sq ?? 1, n = rings.length, pw = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), sq);
  const u = new THREE.Vector3(1, 0, 0);
  const P = rings.map((q, i) => {
    const d0 = i ? vec(q.c).sub(vec(rings[i - 1].c)).normalize() : new THREE.Vector3(), d1 = i < n - 1 ? vec(rings[i + 1].c).sub(vec(q.c)).normalize() : new THREE.Vector3(), t = d0.add(d1).normalize();
    u.addScaledVector(t, -u.dot(t)); if (u.lengthSq() < 0.02) u.set(0, 1, 0).addScaledVector(t, -t.y); u.normalize();
    const v = new THREE.Vector3().crossVectors(t, u);
    return Array.from({ length: seg }, (_, k) => { const th = ph + (k / seg) * Math.PI * 2; return vec(q.c).addScaledVector(u, pw(Math.cos(th)) * q.a).addScaledVector(v, pw(Math.sin(th)) * q.b); });
  });
  const N = P.map(r => r.map(() => new THREE.Vector3())), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let j = 0; j < n - 1; j++) for (let k = 0; k < seg; k++) { const k1 = (k + 1) % seg; e1.subVectors(P[j + 1][k1], P[j][k]); e2.subVectors(P[j + 1][k], P[j][k1]); e1.cross(e2); for (const q of [N[j][k], N[j][k1], N[j + 1][k], N[j + 1][k1]]) q.add(e1); }
  for (const r of N) for (const q of r) q.normalize();
  for (let j = 0; j < n - 1; j++) {
    const col = rings[j].col ?? 0x888888; g.mat(rings[j].mat ?? FABRIC, Array.isArray(col) ? col[0] : col);
    for (let k = 0; k < seg; k++) {
      const k1 = (k + 1) % seg, quad: [number, number][] = [[j, k], [j, k1], [j + 1, k1], [j + 1, k]];
      for (const ix of [[0, 1, 2], [0, 2, 3]]) {
        const q = ix.map(i => quad[i]), from = g.pos.length / 3, [p0, p1, p2] = q.map(([a, b]) => arr(P[a][b])), [n0, n1, n2] = q.map(([a, b]) => arr(N[a][b]));
        g.tri(p0, p1, p2, n0, n1, n2);
        if (Array.isArray(col) && g.pos.length / 3 > from) q.forEach(([a, b], i) => { C.setHex(patch(col, a, b, o.seed ?? 0)); g.col.splice((from + i) * 3, 3, C.r, C.g, C.b); });
      }
    }
  }
  const cap = (j: number, dir: number) => {
    const q = rings[Math.min(j, n - 2)], col = q.col ?? 0x888888; g.mat(q.mat ?? FABRIC, Array.isArray(col) ? col[0] : col);
    for (let k = 1; k < seg - 1; k++) dir > 0 ? g.tri(arr(P[j][0]), arr(P[j][k]), arr(P[j][k + 1])) : g.tri(arr(P[j][0]), arr(P[j][k + 1]), arr(P[j][k]));
  };
  if (o.cap0) cap(0, -1); if (o.cap1) cap(n - 1, 1);
}

/** The middle joint of a two-bone limb from a to b, bent towards pole and never below `floor`. */
function joint(a: V, b: V, l1: number, l2: number, pole: V, floor: number): V {
  const T = vec(b).sub(vec(a)), d = Math.min(T.length(), l1 + l2 - 0.004), dir = T.normalize(), k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  const p = vec(pole); p.addScaledVector(dir, -p.dot(dir)).normalize();
  const e = arr(vec(a).addScaledVector(dir, k).addScaledVector(p, h)); e[1] = Math.max(e[1], floor); return e;
}

function arm(g: Geo, L: Look, s: V, hand: V, pole: V, fist: V, seed: number, o: { skin: number; rolled: boolean; gloves: boolean }) {
  const e = joint(s, hand, UPPER, FORE, pole, 0.056), fore = o.rolled ? o.skin : L.camo, r = o.rolled ? 0.056 : 0.052, m = lerp3(s, e, 0.14);
  loft(g, [
    { c: [s[0], s[1] + 0.045, s[2]], a: 0.036, b: 0.04, col: L.camo }, { c: [m[0], m[1], m[2]], a: 0.068, b: 0.07, col: L.camo },
    { c: e, a: r, b: r, col: fore, mat: o.rolled ? FLAT : FABRIC }, { c: lerp3(e, hand, 0.84), a: 0.034, b: 0.036 },
  ], { seed, cap0: true });
  g.mat(o.gloves ? FABRIC : FLAT, o.gloves ? L.glove : o.skin).push(...hand, ...fist).box(0, 0, 0, 0.066, 0.092, 0.094, { taper: [0.8, 0.85] }).pop();
}

interface Foot { /** ankle */ at: V; pole: V; /** which way the boot points */ rot: V; }
function leg(g: Geo, L: Look, hip: V, f: Foot, seed: number, pad: boolean) {
  const k = joint(hip, f.at, THIGH, SHIN, f.pole, 0.07), tint = L.camo.map(c => mix(c, L.dust, 0.3)), up = lerp3(hip, k, -0.06);
  loft(g, [
    { c: up, a: 0.088, b: 0.1, col: L.camo }, { c: lerp3(hip, k, 0.4), a: 0.086, b: 0.094, col: L.camo }, { c: lerp3(hip, k, 0.86), a: 0.066, b: 0.07, col: L.camo },
    { c: k, a: 0.061, b: 0.066, col: L.camo }, { c: lerp3(k, f.at, 0.16), a: 0.06, b: 0.064, col: L.camo }, { c: lerp3(k, f.at, 0.42), a: 0.064, b: 0.07, col: tint },
    { c: lerp3(k, f.at, 0.78), a: 0.052, b: 0.055, col: L.boot }, { c: f.at, a: 0.047, b: 0.056 },
  ], { seed, phase: Math.PI / 6 });
  g.push(...f.at, ...f.rot).push(0, -ANKLE, 0);
  loft(g, [{ c: [0, 0.052, -0.085], a: 0.043, b: 0.052, col: L.boot }, { c: [0, 0.058, 0.03], a: 0.05, b: 0.058, col: mix(L.boot, L.dust, 0.6) }, { c: [0, 0.034, 0.185], a: 0.036, b: 0.034 }], { seg: 4, phase: Math.PI / 4, sq: 0.35, cap0: true, cap1: true });
  g.pop().pop();
  if (!pad) return;
  // the pad sits on the outside of the bend, square to the shin
  const out = vec(k).multiplyScalar(2).sub(vec(hip)).sub(vec(f.at)); const sh = vec(f.at).sub(vec(k)).normalize(); out.addScaledVector(sh, -out.dot(sh)); if (out.lengthSq() < 1e-4) out.set(0, 0, 1); out.normalize();
  const c = arr(vec(k).addScaledVector(out, 0.05)); c[1] = Math.max(c[1], 0.075);
  g.mat(FABRIC, L.webDark).push(...c, -Math.asin(out.y), Math.atan2(out.x, out.z), 0).box(0, 0, 0, 0.1, 0.13, 0.04, { taper: [0.85, 0.7] }).pop();
}

interface Pose { hips: V; back: V; head: V; /** left foot, right foot */ L: Foot; R: Foot; /** butt end of the bore, and its rotation */ gun: V; gunRot: V; poleL: V; poleR: V; /** where the right fist goes along the weapon, and the left in the world */ handR: V; freeL: { at: V; rot: V }; }
const pose = (tube: boolean, long: boolean): Pose => ({
  hips: [0, 0.145, -0.22], back: [0.2, 0.06, 0.03], head: [0.3, 0.3, -0.04],
  L: { at: [0.17, 0.075, 0.2], pole: [0.12, 1, 0.3], rot: [0, 0.2, 0] }, R: { at: [-0.27, 0.11, 0.57], pole: [-0.35, 1, 0], rot: [-0.95, -0.4, 0] },
  gun: tube ? [-0.41, 0.62, 0.06] : [-0.03, 0.012, 0.27], gunRot: tube ? [-Math.PI / 2 + 0.02, 0, 0] : [-Math.PI / 2 - 0.1, 0, 0], handR: tube ? [0.09, 0.02, 0.0] : [-0.01, 0.0, long ? 0.5 : 0.43],
  poleL: [1, -0.2, -0.3], poleR: [-0.8, -1, -0.2], freeL: { at: [0.09, 0.5, 0.25], rot: [0.9, -0.5, 0] },
});

function build(k: Kind): Model {
  // seeded by the standing figure's own key, as the game does, so sitting down does not give somebody a new face
  const rng = new Rng([...k].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)); let first = -1;
  const src = STANDING[k](() => { const v = rng.next(); if (first < 0) first = v; return v; }), part = (n: string) => src.parts.find(p => p.name === n)!.geo;
  const L = AUS, tube = k === 'at' || k === 'manpad', long = k === 'recon', cape = long || k === 'recon_b', o = { skin: SKIN[Math.floor(first * SKIN.length)], rolled: k === 'engineer', gloves: tube || cape };
  const p = pose(tube, long), g = new Geo(), body = (x: number, y: number, z: number) => put(p.hips, p.back, [x, y - HIP, z]);
  g.push(...p.hips, ...p.back).add(part('hull')).pop();
  g.push(...body(0, NECK, 0.042), ...p.head).add(part('head')).pop();
  // the weapon: armR without its arm, measured from the butt end of the bore
  const all = part('armR'), w = new Geo(), n = all.tris - ARM_TRIS, bore: V = k === 'at' ? [SX - 0.235, 0.145, 0] : k === 'manpad' ? [SX - 0.2, 0.13, 0] : [SX - 0.085, long ? 0.012 : 0.02, 0.115];
  w.pos = all.pos.slice(0, n * 9); w.nor = all.nor.slice(0, n * 9); w.col = all.col.slice(0, n * 9); w.uvs = all.uvs.slice(0, n * 6); w.mats = all.mats.slice(0, n * 3);
  g.push(...p.gun, ...p.gunRot).push(-bore[0], -bore[1], -bore[2]).add(w).pop().pop();
  arm(g, L, body(-SX, SHOULDER, LEAN), put(p.gun, p.gunRot, p.handR), p.poleR, p.gunRot, 1, o); arm(g, L, body(SX, SHOULDER, LEAN), p.freeL.at, p.poleL, p.freeL.rot, 6, o);
  leg(g, L, body(HX, HIP, 0), p.L, 2, !cape && !tube); leg(g, L, body(-HX, HIP, 0), p.R, 7, !cape);
  return { parts: [{ name: 'hull', geo: g, pivot: [0, 0, 0] }] };
}

export const models: Record<string, () => Model> = Object.fromEntries(KINDS.map(k => [`${k}_sit`, () => build(k)]));
