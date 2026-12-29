// Armour shedding. Heavy vehicles wear six bolt-on pieces (recovery vehicles four). They come off as the hull takes damage,
// from the side that was hit, and lie where they fell. Repairs do not put them back, so a battered tank stays a battered tank.
// Looks and sound only: this never changes a fight, which is why there is no tag.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { Geo, MAT } from '../render/kit';
import { clamp } from '../sim/core';
import type { Rng } from '../sim/core';
import type { Unit, World } from '../sim/world';
import type { Ext } from '../sim/ext';
import type { Batch, ViewApi } from '../render/extview';

/** Where the pieces sit, measured off each hull: half width at the skirts, then the front plate (z, y of its surface, downward slope in radians). */
interface Fit { w: number; z?: number; y?: number; a?: number }
const FIT: Record<string, Fit> = {
  abrams: { w: 1.83, z: 2.95, y: 1.33, a: 0.14 }, abrams_e: { w: 1.92, z: 2.95, y: 1.32, a: 0.22 },
  m1a1: { w: 1.83, z: 2.95, y: 1.33, a: 0.14 }, m1a1_e: { w: 1.87, z: 2.95, y: 1.32, a: 0.22 },
  redback: { w: 1.85, z: 2.9, y: 1.63, a: 0.35 }, redback_e: { w: 1.96, z: 3.3, y: 2.08, a: 0.78 },
  hercules: { w: 1.91 }, hercules_e: { w: 1.87 },
};
const fit = (u: Unit): Fit | undefined => FIT[u.def.id + (u.team ? '_e' : '')];
const TH = 0.18, LEN = 1.5, TALL = 0.82, CAP = 220, FLY = 0.65;
/** Pieces 0 to 3 are side slabs (right front, right middle, left front, left middle), 4 and 5 the blocks on the front plate. */
const count = (f: Fit) => (f.z === undefined ? 4 : 6);
const sideOf = (i: number) => (i < 4 ? (i < 2 ? -1 : 1) : i === 4 ? -1 : 1);
const place = (f: Fit, i: number): [number, number, number] => i < 4 ? [sideOf(i) * (f.w + 0.05 + TH / 2), 1.06, i % 2 ? 0.25 : 1.95] : [sideOf(i) * 0.5, f.y! + 0.13, f.z!];

/** One piece on the ground: where it came off, where it rests. */
interface Piece { n: number; u: number; i: number; team: 0 | 1; t: number; x0: number; y0: number; z0: number; r0: number; x: number; z: number; r: number; flip: boolean; last: boolean }
interface St { on: Map<number, number>; down: Piece[]; n: number; hulls: number; bare: number; late: number }

function shed(w: World, s: St, r: Rng, u: Unit, f: Fit, last: boolean) {
  const mask = s.on.get(u.id)!, by = w.units.get(u.lastAttacker), c = Math.cos(u.rot), q = Math.sin(u.rot);
  let hx = 0, hz = 0; if (by) { const dx = by.x - u.x, dz = by.z - u.z, l = Math.hypot(dx, dz) || 1; hx = (dx * c - dz * q) / l; hz = (dx * q + dz * c) / l; }
  let pick = -1, best = -9; for (let i = 0; i < count(f); i++) if (mask & (1 << i)) { const v = (i < 4 ? sideOf(i) * hx + (i % 2 ? -0.15 : 0.15) * hz : hz) + r.next() * 0.3; if (v > best) { best = v; pick = i; } }
  if (pick < 0) return;
  const [px, py, pz] = place(f, pick), out = last ? 1.2 + r.next() * 3.4 : 0.8 + r.next() * 1.1, slide = (r.next() - 0.5) * (last ? 3 : 1.4);
  const lx = pick < 4 ? px + sideOf(pick) * out : px + slide, lz = pick < 4 ? pz + slide : Math.max(pz, 4.2) + 0.5 + out;
  if (mask === (1 << count(f)) - 1) s.hulls++;
  const left = mask & ~(1 << pick); s.on.set(u.id, left); if (!left) s.bare++; if (last) s.late++;
  s.down.push({ n: s.n++, u: u.id, i: pick, team: u.team, t: w.time, x0: u.x + px * c + pz * q, y0: u.y + py, z0: u.z - px * q + pz * c, r0: u.rot, x: clamp(u.x + lx * c + lz * q, 1, 639), z: clamp(u.z - lx * q + lz * c, 1, 639), r: u.rot + (r.next() - 0.5) * 1.8, flip: r.next() < 0.5, last });
  if (s.down.length > CAP) s.down.shift();
}
/** How many pieces should be gone at this health. */
const due = (u: Unit, n: number) => Math.min(n, Math.floor((1 - u.hp / u.def.hp) * (n + 1) + 1e-6));
const worn = (mask: number, n: number) => { let k = 0; for (let i = 0; i < n; i++) if (mask & (1 << i)) k++; return n - k; };

// ---- shapes: +X faces outward, metres. Bare steel behind, so a plate lying on its face reads differently from one on its back.
/** the hull greens the camouflage is laid over */ const OLIVE = 0x6f6d4e;
const slab = () => { const g = new Geo().mat(MAT.METAL, 0x3b332c).box(-TH / 2 + 0.03, 0, 0, 0.06, TALL, LEN); g.mat(MAT.PAINT, OLIVE); for (const z of [-0.5, 0, 0.5]) g.box(0.03, 0, z, TH - 0.06, TALL - 0.04, 0.46, { bevel: 0.035 }); return g; };
const block = () => new Geo().mat(MAT.METAL, 0x3b332c).box(0, -0.1, 0, 0.86, 0.05, 0.72).mat(MAT.PAINT, OLIVE).box(-0.215, 0.02, 0, 0.4, 0.2, 0.68, { bevel: 0.04 }).box(0.215, 0.02, 0, 0.4, 0.2, 0.68, { bevel: 0.04 });

const M = new Matrix4(), L = new Matrix4(), Q = new Quaternion(), P = new Vector3(), ONE = new Vector3(1, 1, 1), UP = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0);
interface Rest { y: number; rx: number; rz: number; t: number }
/** Lie flat on the slope under the piece. */
function rest(v: ViewApi, p: Piece): Rest {
  const c = Math.cos(p.r), q = Math.sin(p.r), e = 0.6, h = (a: number, b: number) => v.ground(p.x + a * c + b * q, p.z - a * q + b * c), tilt = ((p.n * 0.618) % 1 - 0.5) * 0.16;
  const roll = Math.atan((h(e, 0) - h(-e, 0)) / (2 * e)), rx = -Math.atan((h(0, e) - h(0, -e)) / (2 * e)) + tilt;
  return { y: v.ground(p.x, p.z) + (p.i < 4 ? 0.08 : 0.1), rx, rz: roll + (p.i < 4 ? (p.flip ? -1 : 1) * Math.PI / 2 : p.flip ? Math.PI : 0), t: v.time };
}

/** A thick plate dropped on hard ground: dull, heavy, one bounce. */
export const sounds: Record<string, (sr: number, rnd: () => number) => Float32Array> = {
  x_era_clang: (sr, rnd) => {
    const n = Math.floor(sr * 1.1), d = new Float32Array(n), v = 0.94 + rnd() * 0.12;
    for (const [at, amp] of [[0, 1], [0.24, 0.42], [0.36, 0.16]]) {
      let lp = 0; const a = Math.floor(at * sr), ph = [0, 1, 2, 3, 4].map(() => rnd() * 6.283);
      for (let i = a; i < n; i++) {
        const t = (i - a) / sr; let q = 0; if (t > 0.5) break;
        [[93, 0.9, 0.05], [171, 1, 0.034], [263, 0.8, 0.026], [418, 0.5, 0.018], [702, 0.25, 0.01]].forEach(([f, g, k], j) => { q += g * Math.sin(6.283 * f * v * t + ph[j]) * Math.exp(-t / k); });
        q += (lp += (rnd() * 2 - 1 - lp) * 0.22) * 4 * Math.exp(-t / 0.022) + 1.1 * Math.sin(6.283 * 78 * t) * Math.exp(-t / 0.05);
        d[i] += q * amp * Math.min(1, t / 0.0008);
      }
    }
    let pk = 0; for (const q of d) pk = Math.max(pk, Math.abs(q));
    const tail = Math.floor(sr * 0.12); for (let i = 0; i < n; i++) d[i] *= (0.8 / pk) * Math.min(1, (n - 1 - i) / tail);
    return d;
  },
};

export const ext: Ext<St> = {
  id: 'era', name: 'Armour shedding', blurb: 'Tanks lose plates as they take damage. For looks only.',
  state: () => ({ on: new Map(), down: [], n: 0, hulls: 0, bare: 0, late: 0 }),
  sim: {
    tick(w, s, r) {
      for (const u of w.list) {
        if ((w.tick + u.id) % 4 || u.def.cls !== 'heavy' || u.state === 'dead') continue; const f = fit(u); if (!f) continue; const n = count(f), m = s.on.get(u.id);
        if (m === undefined) { s.on.set(u.id, ((1 << n) - 1) & ~((1 << due(u, n)) - 1)); continue; } // a vehicle that arrives damaged has already lost some
        if (m && due(u, n) > worn(m, n)) shed(w, s, r, u, f, false); // one at a time, a fifth of a second apart
      }
    },
    on(w, e, s, r) { if (e.t !== 'died' || e.how !== 'boom') return; const u = w.units.get(e.u), f = u && fit(u); if (!u || !f) return; while (s.on.get(u.id)) shed(w, s, r, u, f, true); s.on.delete(u.id); },
  },
  view: {
    init(v) { const b = [v.batch(slab(), CAP + 160, true), v.batch(block(), CAP + 80, true)]; v.mem.b = b; v.mem.seen = new Set<number>(); v.mem.rest = new Map<number, Rest>(); v.mem.n = 0; for (const q of b) v.root.add(q.mesh); },
    frame(v, w, s) {
      const b = v.mem.b as Batch[], seen = v.mem.seen as Set<number>, lie = v.mem.rest as Map<number, Rest>, k = [0, 0];
      for (const [id, mask] of s.on) {
        if (!mask) continue; const u = w.units.get(id); if (!u || u.state === 'dead' || u.state === 'embarked') continue; const vis = v.visual(id), g = vis?.group, f = fit(u); if (!vis || !g || !f || !g.visible || vis.shown < 0.35) continue;
        const dm = u.state === 'disabled' ? 0.9 : Math.max(0, 1 - u.hp / u.def.hp) * 0.72; M.compose(g.position, g.quaternion, ONE);
        for (let i = 0; i < count(f); i++) if (mask & (1 << i)) {
          const a = i < 4 ? 0 : 1, [x, y, z] = place(f, i); if (k[a] >= b[a].max) continue;
          if (a) Q.setFromAxisAngle(RIGHT, f.a!); else Q.setFromAxisAngle(UP, sideOf(i) < 0 ? Math.PI : 0);
          L.compose(P.set(x, y, z), Q, ONE).premultiply(M); b[a].set(k[a], 0, 0, 0, 0, 1, 0, 0, u.team, dm, (id * 0.377) % 1); b[a].mesh.setMatrixAt(k[a]++, L);
        }
      }
      for (const p of s.down) {
        const age = w.time - p.t, a = p.i < 4 ? 0 : 1;
        if (!seen.has(p.n)) { const u = w.units.get(p.u); if (!(age < FLY && u && v.see(u)) && !v.seeGround(p.x, p.z)) continue; seen.add(p.n); if (age < 0.3 && !p.last && v.far(p.x0, p.y0, p.z0) < 160) v.fx('hit_metal', p.x0, p.y0, p.z0, 0.8); }
        let q = lie.get(p.n); if (!q || v.time - q.t > 2 || v.time < q.t) { q = rest(v, p); lie.set(p.n, q); }
        if (k[a] >= b[a].max) continue; const t = clamp(age / FLY, 0, 1), o = 1 - t, yaw = p.r0 + (a === 0 && p.i < 2 ? Math.PI : 0);
        b[a].set(k[a]++, p.x0 + (p.x - p.x0) * t, p.y0 * o + q.y * t + 4 * (p.last ? 2.2 : 0.5) * t * o, p.z0 + (p.z - p.z0) * t, yaw + (p.r - yaw) * t, 1, q.rx * t + (p.last ? 6.283 * o : 0), q.rz * t, p.team, p.last ? 0.85 : 0.4, (p.u * 0.377) % 1);
      }
      if (lie.size > CAP * 2) { const old = s.down[0].n; for (const n of lie.keys()) if (n < old) lie.delete(n); for (const n of seen) if (n < old) seen.delete(n); }
      b[0].commit(k[0]); b[1].commit(k[1]);
    },
  },
  sound: {
    frame(a, w, s) {
      let n = a.mem.n ?? 0; if (n > s.n) n = 0; let done = false;
      for (let i = s.down.length - 1; i >= 0 && s.down[i].n >= n; i--) {
        const p = s.down[i]; if (done || p.last || w.time - p.t > 1 || a.far(p.x, p.z) > 170) continue; const u = w.units.get(p.u); // the last ones go under the explosion
        if (a.team >= 0 && p.team !== a.team && !(u && u.seenT > w.time) && !w.visibleCell(a.team as 0 | 1, p.x, p.z)) continue;
        a.play('x_era_clang', 0.5, { x: p.x, z: p.z, ref: 24, rate: 0.9 + Math.random() * 0.2, delay: Math.max(0, FLY - (w.time - p.t)), gap: 0.4 }); done = true;
      }
      a.mem.n = s.n;
    },
  },
  probe: (_w, s) => ({ piecesShed: s.n, whileFighting: s.n - s.late, onDestruction: s.late, vehiclesThatShed: s.hulls, strippedBare: s.bare, lyingNow: s.down.length }),
};
