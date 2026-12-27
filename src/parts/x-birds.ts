// Cockatoos and galahs lift out of the big gums when something moves, fires or lands close below, wheel, and settle in another tree.
// Pure scenery: it touches no unit and no rule. Each side has its own birds, disturbed only by what that side already knows about,
// so a flock can never give away an enemy the player has not seen (and never stays quiet in a way that hints at one either).
// Birds in the canopy are not drawn. If the battle ruins the country, the flocks leave and the sky goes quiet.
import { Geo, MAT } from '../render/kit';
import { DT, clamp, dist, lerp, smooth, type Rng } from '../sim/core';
import type { Ext } from '../sim/ext';
import type { Unit, World } from '../sim/world';
import type { Batch, ViewApi } from '../render/extview';

type Why = 'move' | 'fire' | 'blast';
interface Flock { tree: number; galah: boolean; n: number; /** sits tight until */ ready: number; ups: number; away: boolean }
interface Flight { id: number; flock: number; galah: boolean; n: number; t0: number; d: number; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; a: number; turn: number; leaving: boolean }
/** what one side sees: 0 Australia, 1 the Pact, 2 a spectator who sees everything */
interface Side { flocks: Flock[]; flights: Flight[]; next: number; ids: number }
interface St { sides: Side[]; tall: number[]; ups: Record<Why, number>; settled: number; left: number }

const GAP = 70, REST = 60, FLOCKS = 6, MAX = 48, CROWN = [12, 9, 5.5];
const DRY = new Set(['ironcountry', 'redcentre', 'harvest']);   // galah country; the wetter maps are mostly cockatoos

// ---------- the battle side: where the flocks are ----------
const crown = (w: World, i: number) => { const t = w.map.trees[i]; return w.ground(t.x, t.z) + CROWN[t.k] * t.s; };

function setup(w: World): St {
  const tall: number[] = []; w.map.trees.forEach((t, i) => { if (t.k < 2 && t.s > 0.8 && t.x > 24 && t.z > 24 && t.x < 616 && t.z < 616) tall.push(i); });
  return { sides: [0, 1, 2].map(() => ({ flocks: [], flights: [], next: 25, ids: 0 })), tall, ups: { move: 0, fire: 0, blast: 0 }, settled: 0, left: 0 };
}
/** The first perches, the same for every side. Half of them near the places people fight over. */
function perch(w: World, s: St, r: Rng) {
  const got: Flock[] = [];
  for (let n = 0; n < 160 && got.length < FLOCKS && s.tall.length; n++) {
    const i = r.pick(s.tall), t = w.map.trees[i], near = w.points.some(p => p.circles.some(c => dist(c.x, c.z, t.x, t.z) < 75));
    if ((got.length < 3 && !near && n < 90) || got.some(f => dist(w.map.trees[f.tree].x, w.map.trees[f.tree].z, t.x, t.z) < 60)) continue;
    const galah = r.chance(DRY.has(w.map.id) ? 0.75 : 0.25); got.push({ tree: i, galah, n: galah ? 12 + r.int(8) : 9 + r.int(7), ready: 0, ups: 0, away: false });
  }
  for (const q of s.sides) q.flocks = got.map(f => ({ ...f }));
}
const known = (w: World, k: number, u: Unit) => k === 2 || u.team === k || u.seenT > w.time;
const there = (u: Unit) => u.state === 'active' || u.state === 'garrison' || u.state === 'disabled';

/** A living gum well away from the fright and from anything this side knows is about. */
function refuge(w: World, s: St, k: number, me: Flock, x: number, z: number, r: Rng): number {
  const a = w.map.trees[me.tree];
  for (let n = 0; n < 14; n++) {
    const i = r.pick(s.tall), t = w.map.trees[i], d = dist(a.x, a.z, t.x, t.z); if (!w.treeAlive[i] || d < 65 || d > 190 || dist(x, z, t.x, t.z) < 65) continue;
    if (s.sides[k].flocks.some(f => f !== me && !f.away && dist(w.map.trees[f.tree].x, w.map.trees[f.tree].z, t.x, t.z) < 40)) continue;
    if (w.list.some(u => there(u) && known(w, k, u) && dist(u.x, u.z, t.x, t.z) < 35)) continue;
    return i;
  }
  return -1;
}
function lift(w: World, s: St, k: number, fi: number, x: number, z: number, why: Why, r: Rng) {
  const q = s.sides[k], f = q.flocks[fi], t = w.map.trees[f.tree]; f.ups++; q.next = w.time + GAP; s.ups[why]++;
  const to = f.ups > 3 || w.ruin > 0.6 ? -1 : refuge(w, s, k, f, x, z, r), h = Math.atan2(t.z - z, t.x - x), e = to < 0 ? undefined : w.map.trees[to];
  const x1 = e ? e.x : t.x + Math.cos(h) * 260, z1 = e ? e.z : t.z + Math.sin(h) * 260, y0 = crown(w, f.tree), d = 11 + dist(t.x, t.z, x1, z1) / 14;
  q.flights.push({ id: ++q.ids, flock: fi, galah: f.galah, n: f.n, t0: w.time, d, x0: t.x, y0, z0: t.z, x1, y1: e ? crown(w, to) : y0 + 30, z1, a: r.range(0, 6.28), turn: r.chance(0.5) ? 1 : -1, leaving: !e });
  f.ready = w.time + d + REST; if (e) f.tree = to; else { f.away = true; s.left++; }
}

// ---------- drawing ----------
const WHITE = 0xf3f1e8, LEMON = 0xf0e2a0, CREST = 0xe9c62c, GREY = 0x93979d, PALE = 0xb9bcc0, PINK = 0xd8607a, ROSE = 0xe9aeb8, DARK = 0x33312f;
/** Flat panel with a different colour on its underside. */
function panel(g: Geo, p: [number, number][], y: number, top: number, under: number) {
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[0]; let b = p[i], c = p[i + 1]; if ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) < 0) [b, c] = [c, b];
    g.mat(MAT.FLAT, top).tri([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]]); g.mat(MAT.FLAT, under).tri([a[0], y - 0.012, a[1]], [c[0], y - 0.012, c[1]], [b[0], y - 0.012, b[1]]);
  }
}
function body(galah: boolean) {
  const g = new Geo(), c = galah ? PINK : WHITE;
  g.mat(MAT.FLAT, c).sphere(0, 0, 0, 0.08, 0.08, 0.2, 6, 4).mat(MAT.FLAT, galah ? PINK : WHITE).sphere(0, 0.035, 0.2, 0.062, 0.062, 0.075, 6, 4);
  g.mat(MAT.FLAT, galah ? PALE : DARK).box(0, 0.015, 0.285, 0.03, 0.05, 0.05, { rx: 0.5 });
  if (galah) g.mat(MAT.FLAT, ROSE).box(0, 0.095, 0.185, 0.06, 0.03, 0.09); else g.mat(MAT.FLAT, CREST).box(0, 0.13, 0.15, 0.025, 0.12, 0.06, { rx: -0.75, taper: [0.5, 0.4] });
  panel(g, [[-0.05, -0.14], [0.05, -0.14], [0.1, -0.36], [0, -0.39], [-0.1, -0.36]], 0.02, galah ? PALE : WHITE, galah ? GREY : LEMON); return g;
}
/** One wing, hinged at the body. m = 1 is the left (+X), -1 the right. Broad and rounded, as parrots of this size have. */
function wing(galah: boolean, m: number) {
  const g = new Geo(), P = (a: [number, number][]) => a.map(q => [q[0] * m, q[1]] as [number, number]);
  panel(g, P([[0.04, 0.12], [0.26, 0.15], [0.26, -0.14], [0.04, -0.13]]), 0.03, galah ? PALE : WHITE, galah ? PINK : LEMON);
  panel(g, P([[0.26, 0.15], [0.42, 0.09], [0.53, -0.03], [0.5, -0.11], [0.38, -0.16], [0.26, -0.14]]), 0.03, galah ? GREY : WHITE, galah ? GREY : LEMON); return g;
}
const hash = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
type P3 = [number, number, number];
/** Where bird i of a flight is, t seconds after it lifted: out of the crown, round the tree, away, and down. */
function where(v: ViewApi, f: Flight, i: number, t: number, o: P3): number {
  const h = hash(i, f.id), h2 = hash(i, f.id + 7), h3 = hash(i, f.id + 13), late = h * 1.1, u = clamp((t - late) / (f.d - late - h2 * 1.6), 0, 1);
  const out = 1 - (1 - Math.min(1, u / 0.27)) ** 2, down = f.leaving ? 1 : 1 - smooth(0.68, 1, u), go = f.leaving ? smooth(0.2, 1.4, u) / smooth(0.2, 1.4, 1) : smooth(0.24, 0.98, u);
  const ang = f.a + f.turn * (u * 8 + (h2 - 0.5) * 1.1), rad = (19 + (h3 - 0.5) * 10) * out * (f.leaving ? 1 - 0.75 * smooth(0.5, 1, u) : down);
  o[0] = lerp(f.x0, f.x1, go) + Math.cos(ang) * rad + (h2 - 0.5) * 5 + Math.sin(t * 1.7 + h * 6) * out * down; o[2] = lerp(f.z0, f.z1, go) + Math.sin(ang) * rad + (h3 - 0.5) * 5;
  const y = lerp(f.y0, f.y1, go) + out * down * (11 + h * 8 + Math.sin(t * 1.3 + h3 * 6)) + (h - 0.5) * 2.5; o[1] = Math.max(y, v.ground(o[0], o[2]) + 4); return u;
}
const A: P3 = [0, 0, 0], B: P3 = [0, 0, 0];
const mine = (s: St, team: number) => s.sides[team < 0 ? 2 : team];

// ---------- voices ----------
/** n overlapping calls. Each is a buzzing, wavering tone; `rough` tears it into a screech. */
function calls(sr: number, rnd: () => number, len: number, n: number, dur: number, f0: number, rise: number, rough: number): Float32Array {
  const o = new Float32Array(Math.round(len * sr));
  for (let c = 0; c < n; c++) {
    const t0 = c === 0 ? 0.02 : 0.05 + (len - dur * 1.4 - 0.1) * Math.pow(rnd(), 1.2), d = dur * (0.75 + rnd() * 0.5), f = f0 * (0.85 + rnd() * 0.3), g = c === 0 ? 1 : 0.35 + rnd() * 0.45, m = Math.round(d * sr), i0 = Math.round(t0 * sr), wob = 55 + rnd() * 35; let ph = 0, nz = 0;
    for (let i = 0; i < m && i0 + i < o.length; i++) {
      const u = i / m, t = i / sr; nz += (rnd() * 2 - 1 - nz) * 0.18; ph += (6.2832 * f * (1 + rise * Math.sin(u * 2.6) + rough * (nz * 0.9 + 0.12 * Math.sin(6.2832 * wob * t)))) / sr;
      const e = Math.min(1, u / 0.08) * Math.min(1, (1 - u) / 0.3), am = 1 - rough * 0.5 * (0.5 + 0.5 * Math.sin(6.2832 * wob * t));
      o[i0 + i] += g * e * am * (Math.sin(ph) + 0.6 * Math.sin(ph * 2) + 0.35 * Math.sin(ph * 3) + rough * nz * 0.8);
    }
  }
  let z = 0; for (let i = 0; i < o.length; i++) { const t = i / sr, beat = Math.max(0, Math.sin(6.2832 * 7 * t + Math.sin(t * 9))); z += (rnd() * 2 - 1 - z) * 0.25; o[i] += z * beat * 0.5 * Math.min(1, t / 0.05) * Math.exp(-t / 0.7); }   // wings leaving the leaves
  let p = 0; for (const x of o) p = Math.max(p, Math.abs(x)); const tail = 0.12 * sr; for (let i = 0; i < o.length; i++) o[i] *= (0.7 / p) * Math.min(1, (o.length - 1 - i) / tail); return o;
}
export const sounds: Record<string, (sr: number, rnd: () => number) => Float32Array> = {
  x_birds_cockatoo: (sr, r) => calls(sr, r, 2.6, 6, 0.5, 1150, 0.35, 0.55),
  x_birds_galah: (sr, r) => calls(sr, r, 2.2, 13, 0.13, 1500, 0.5, 0.16),
};

export const ext: Ext<St> = {
  id: 'birds', name: 'Cockatoos and galahs', blurb: 'Flocks burst from the gums when something moves or fires close below.',
  state: setup,
  sim: {
    second(w, s, r) {
      if (!s.sides[0].flocks.length && s.tall.length && w.time < 5) perch(w, s, r);
      const dark = w.map.env.time === 'night', wet = 1 - 0.35 * w.rain;
      for (let k = 0; k < 3; k++) {
        const q = s.sides[k]; if (q.flights.length && w.time > q.flights[0].t0 + q.flights[0].d) { if (!q.flights[0].leaving) s.settled++; q.flights.shift(); }
        if (w.time < q.next) continue;
        for (let i = 0; i < q.flocks.length; i++) {
          const f = q.flocks[i]; if (f.away || w.time < f.ready) continue;
          if (!w.treeAlive[f.tree]) { const n = refuge(w, s, k, f, -999, -999, r); if (n < 0) f.away = true; else { f.tree = n; f.ready = w.time + REST; } continue; }   // the tree went without them in it
          if (dark) continue; const t = w.map.trees[f.tree]; let hit = false;   // asleep: at night only a blast shifts them
          for (const u of w.list) {
            if (!there(u) || Math.abs(u.x - t.x) > 24 || Math.abs(u.z - t.z) > 24 || !known(w, k, u)) continue;
            const d = dist(u.x, u.z, t.x, t.z), air = u.def.cls === 'air'; if (air && u.y - w.ground(u.x, u.z) > 32) continue;
            const fire = w.time - u.firedT < 1.2; if (d > (fire ? 23 : u.def.cls === 'inf' ? 7 : air ? 16 : 12) * wet || (!fire && Math.abs(u.speed) < 1.2)) continue;
            lift(w, s, k, i, u.x, u.z, fire ? 'fire' : 'move', r); hit = true; break;
          }
          if (hit) break;
        }
      }
    },
    on(w, e, s, r) {
      if (e.t !== 'boom') return;
      if (e.size === 'nuke') { for (const q of s.sides) { for (const f of q.flocks) f.away = true; q.flights.length = 0; } return; }   // they had already gone
      const R = e.r + 26;
      for (let k = 0; k < 3; k++) {
        const q = s.sides[k]; if (w.time < q.next || (k < 2 && !w.visibleCell(k as 0 | 1, e.x, e.z))) continue;
        const i = q.flocks.findIndex(f => !f.away && w.time >= f.ready && w.treeAlive[f.tree] > 0 && dist(w.map.trees[f.tree].x, w.map.trees[f.tree].z, e.x, e.z) < R); if (i >= 0) lift(w, s, k, i, e.x, e.z, 'blast', r);
      }
    },
  },
  view: {
    init(v) { v.mem.b = [false, true].map(g => [body(g), wing(g, 1), wing(g, -1)].map(q => { const b = v.batch(q, MAX, true); b.commit(0); b.mesh.visible = false; v.root.add(b.mesh); return b; })); },
    frame(v, w, s) {
      const q = mine(s, v.team), now = w.time + (v.host.al - 1) * DT, n = [0, 0];
      for (const f of q.flights) {
        const t = now - f.t0, g = f.galah ? 1 : 0, [bo, le, ri] = v.mem.b[g] as Batch[]; if (t < 0) continue;
        for (let i = 0; i < f.n && n[g] < MAX; i++) {
          const u = where(v, f, i, t, A); if (u <= 0 || u >= 1) continue; where(v, f, i, t + 0.1, B);
          const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], hs = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), rx = -0.6 * Math.atan2(dy, hs + 0.2), h = hash(i, 3);
          const wheel = smooth(0.08, 0.25, u) * (1 - smooth(0.6, 0.85, u)), bank = f.turn * 0.6 * wheel, glide = wheel * smooth(0.3, 0.9, Math.sin(t * 1.1 + h * 6.3)), flap = 0.16 + 0.78 * (1 - glide * 0.85) * Math.sin(t * (f.galah ? 27 : 22) * (0.92 + h * 0.16) + h * 40);
          const size = 1.4 * (0.92 + h * 0.16) * (f.leaving ? 1 - smooth(0.88, 1, u) : 1), j = n[g]++;   // a touch over life size so a flock reads from the usual camera height
          bo.set(j, A[0], A[1], A[2], ry, size, rx, bank); le.set(j, A[0], A[1], A[2], ry, size, rx, bank + flap); ri.set(j, A[0], A[1], A[2], ry, size, rx, bank - flap);
        }
      }
      for (let g = 0; g < 2; g++) for (const b of v.mem.b[g] as Batch[]) { if (n[g] || b.mesh.visible) b.commit(n[g]); b.mesh.visible = n[g] > 0; }
    },
  },
  sound: {
    frame(a, w, s) {
      if ((a.mem.t ?? -1) > w.time) a.mem.t = -1;   // a new battle
      for (const f of mine(s, a.team).flights) { if (f.t0 <= (a.mem.t ?? -1)) continue; a.mem.t = f.t0; if (w.time - f.t0 < 1.5 && a.far(f.x0, f.z0) < 260) a.play(f.galah ? 'x_birds_galah' : 'x_birds_cockatoo', 0.5, { x: f.x0, y: f.y0, z: f.z0, ref: 32, rate: 0.94 + Math.random() * 0.12 }); }
    },
  },
  probe: (w, s) => ({ ausFlights: s.sides[0].ids, pactFlights: s.sides[1].ids, spectatorFlights: s.sides[2].ids, fromMoving: s.ups.move, fromFiring: s.ups.fire, fromBlasts: s.ups.blast, resettled: s.settled, leftForGood: s.left }),
};
