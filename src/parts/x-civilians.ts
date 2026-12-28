// Civilians. Through the first half of a skirmish families run from the towns between the armies, on foot and in old cars, and make for the east and west edges of the map.
// A footy match is still going on the oval when the war arrives. The players keep at it until troops or shells come close, then they run for it too.
// They are scenery with a will of their own: nothing can select, target, block or hurt them, and nothing they do reaches a unit, a rule or the main random stream.
// Nobody is ever shown hurt. When something lands close they throw themselves flat, get up again and run; they always step out of the way of a vehicle.
// They are frightened only by what moves, fires or bursts, never by a unit sitting still, so they do not point out an ambush.
import * as THREE from 'three';
import { Geo } from '../render/kit';
import { HEAD, LIGHT, shaderMat } from '../render/shaders';
import type { Emitter } from '../render/fxtypes';
import { CELL, DT, N, Rng, SIZE, cellAt, cellOf, clamp, dist, lerp, smooth, wrap } from '../sim/core';
import { S, type MapData } from '../sim/maps';
import type { Ext } from '../sim/ext';
import type { Building, Unit, World } from '../sim/world';
import type { ViewApi } from '../render/extview';

const PEOPLE = 110, CARS = 10, DOGS = 14;
/** seconds: last departures, when everybody should have made it, when any straggler fades from the scene */
const LAST = 450, HOME = 560, GONE = 575;
/** families that come out almost together at the start; the footy stops by itself at this time, seconds */
const RUSH = 16, SIREN = 75;
const CALM = 4.6, JOG = 4.8, RUN = 5.6, SPRINT = 7, DRIVE = 13, FLOOR_IT = 18;
/** what somebody has with them, added together */
const HAS = { PACK: 1, CASE: 2, CHILD: 4, HAT: 8, LONG: 16, KIT: 32, BALL: 64 } as const;
const enum K { ADULT, KID, DOG, CAR }

/** One person, dog or car. */
interface Body {
  id: number; g: number; k: K; x: number; z: number; px: number; pz: number; rot: number; prot: number; v: number; /** stride or wheel angle, radians */ ph: number; pph: number;
  /** steps out of the door at */ t0: number; /** place in the group: metres left of and ahead of whoever they follow */ ox: number; oz: number; /** follows this body closely (a hand held), or -1 */ pal: number; /** where fright has thrown them, metres */ sx: number; sz: number;
  /** keeps low until, lies flat from and until */ duck: number; dive: number; rise: number; /** how low and how flat right now, 0..1 */ c: number; d: number; /** 0..1 there to be seen */ a: number; leaving: boolean;
  size: number; has: number; look: number; /** a player's place on the field */ mx: number; mz: number; /** 0 not a player, 1 and 2 the teams, 3 the umpire */ side: number;
}
interface Party {
  id: number; car: boolean; x: number; z: number; /** heading */ hx: number; hz: number; v: number; /** 0 west, 1 east */ side: number; /** metres they keep to one side of the shortest way */ lane: number; ax: number; az: number;
  /** waits here until */ hold: number; /** out of everybody's sight since, and well clear of the towns */ lost: number; fear: number; /** away from what frightened them */ fx: number; fz: number; ducked: number; flip: number; /** moving vehicles close by, by unit id */ near: number[]; left: boolean; /** still playing footy */ play: boolean;
}
interface St {
  on: boolean; parties: Party[]; all: Body[]; ids: number; /** buildings people may come out of */ homes: number[]; used: number[]; walks: number; drives: number; nextWalk: number; nextCar: number; maxWalks: number; maxCars: number;
  /** recent blasts: x, z, time */ hot: number[]; told: [boolean, boolean]; /** the match on the oval is still going */ footy: boolean;
  n: { people: number; cars: number; dogs: number; peak: number; peakCars: number; frights: number; dives: number; players: number; siren: number; turned: number; away: number; slipped: number; faded: number; fadedInView: number; last: number; seen: [number, number] };
}

// ---------------------------------------------------------------- the way out: metres-of-effort to each edge, for walkers and for cars, worked out once per map
const INF = 0x3fffffff;
interface Ways { /** walk west, walk east, drive west, drive east */ d: Int32Array[]; car: Uint8Array }
const WAYS = new WeakMap<MapData, Ways>();
function spread(mult: Uint8Array, col: number): Int32Array {
  const n0 = N; // read once: it is looked up a few million times below
  const d = new Int32Array(n0 * n0).fill(INF), RING = 8191, head = new Int32Array(RING + 1).fill(-1); let next = new Int32Array(n0 * n0 * 3), cell = new Int32Array(n0 * n0 * 3), n = 0, live = 0;
  const push = (c: number, v: number) => { if (n >= next.length) { const a = new Int32Array(n * 2), b = new Int32Array(n * 2); a.set(next); b.set(cell); next = a; cell = b; } d[c] = v; cell[n] = c; next[n] = head[v & RING]; head[v & RING] = n++; live++; };
  for (let z = 2; z < n0 - 2; z++) if (mult[z * n0 + col]) push(z * n0 + col, 0);
  for (let v = 0; live > 0; v++) {
    let e = head[v & RING]; head[v & RING] = -1;
    for (; e >= 0; e = next[e]) {
      live--; const c = cell[e]; if (d[c] !== v) continue; const x = c % n0, z = (c / n0) | 0; if (x < 2 || z < 2 || x > n0 - 3 || z > n0 - 3) continue;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue; const q = c + dz * n0 + dx, m = mult[q]; if (!m || (dx && dz && (!mult[c + dx] || !mult[c + dz * n0]))) continue;
        const w = v + (((m + mult[c]) * (dx && dz ? 17 : 12)) >> 3); if (w < d[q]) push(q, w);
      }
    }
  }
  return d;
}
/** Effort of crossing each cell in tenths, 0 where there is no way through. */
function ways(w: World): Ways {
  const got = WAYS.get(w.map); if (got) return got; const { map } = w, N = map.n, foot = new Uint8Array(N * N), car = new Uint8Array(N * N);
  for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) {
    const i = z * N + x, s = map.surf[i], t = map.treeD[i], h = z * (N + 1) + x, tilt = Math.max(Math.abs(map.h[h] - map.h[h + N + 2]), Math.abs(map.h[h + 1] - map.h[h + N + 1])) / 5.7, hard = s === S.ASPHALT || s === S.CONCRETE; if (w.nav.bld[i] >= 0) continue;
    const wall = w.nav.bld[i + 1] >= 0 || w.nav.bld[i - 1] >= 0 || w.nav.bld[i + N] >= 0 || w.nav.bld[i - N] >= 0, f = w.nav.fence[i];
    foot[i] = clamp((hard ? 7 : s === S.DIRT ? 8 : s === S.WATER ? 60 : s === S.CROP ? 12 : 10) + t * 4 + (f > 2 ? 25 : f > 0 ? 6 : 0) + (wall ? 2 : 0) + tilt * 14, 6, 120);
    if (s === S.WATER || t > 0.6) continue; car[i] = clamp((s === S.ASPHALT ? 6 : hard ? 8 : s === S.DIRT ? 9 : s === S.LAWN ? 45 : 55) + t * 60 + (f > 0 ? 130 : 0) + (wall ? 8 : 0) + tilt * 40, 6, 250);
  }
  // drive round what is already standing on the road
  for (const p of map.props) if (/ute|car|truck|wagon|container/.test(p.k)) for (const [a, b] of [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) car[cellAt(p.x + a, p.z + b)] = 0;
  const q: Ways = { d: [spread(foot, 2), spread(foot, N - 3), spread(car, 2), spread(car, N - 3)], car }; WAYS.set(map, q); return q;
}
const out: [number, number] = [0, 0];
/** Where the shortest way leads, `steps` cells on. Falls back to straight at the edge. */
function ahead(d: Int32Array, side: number, x: number, z: number, steps: number) {
  let c = cellAt(x, z); for (let i = 0; i < steps; i++) { let b = c; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const q = c + dz * N + dx; if (q >= 0 && q < d.length && d[q] < d[b]) b = q; } if (b === c) break; c = b; }
  if (c === cellAt(x, z)) { out[0] = side ? SIZE : 0; out[1] = z; } else { out[0] = ((c % N) + 0.5) * CELL; out[1] = (((c / N) | 0) + 0.5) * CELL; }
}

// ---------------------------------------------------------------- moving about
const shut = (w: World, car: boolean, x: number, z: number) => { const c = cellAt(x, z); return w.nav.cost[car ? 1 : 0][c] <= 0 || w.fire[c] > 0; };
function clearLine(w: World, car: boolean, ax: number, az: number, bx: number, bz: number) { const n = Math.ceil(dist(ax, az, bx, bz) / 2.5); for (let i = 1; i <= n; i++) if (shut(w, car, lerp(ax, bx, i / n), lerp(az, bz, i / n))) return false; return true; }
/** Takes a step, sliding along whatever is in the way. False when there was no going on. Whoever stands somewhere impossible may always walk out of it. */
function step(w: World, o: { x: number; z: number }, dx: number, dz: number): boolean {
  const free = shut(w, false, o.x, o.z), ok = (x: number, z: number) => free || !shut(w, false, x, z);
  if (ok(o.x + dx, o.z + dz)) { o.x += dx; o.z += dz; } else if (Math.abs(dx) > 0.01 && ok(o.x + dx, o.z)) o.x += dx; else if (Math.abs(dz) > 0.01 && ok(o.x, o.z + dz)) o.z += dz; else return false;
  o.x = clamp(o.x, 1, SIZE - 1); o.z = clamp(o.z, 6, SIZE - 6); return true;
}
const rest = (side: number, x: number) => (side ? SIZE - x : x);
/** Metres still to go that way, by the way they would really take. */
const togo = (w: World, car: boolean, side: number, x: number, z: number) => { const d = ways(w).d[(car ? 2 : 0) + side][cellAt(x, z)]; return Math.max(rest(side, x), d < INF ? d / (car ? 5 : 6.3) : 0); };
/** Could they still be out in time that way, at this speed? */
const makes = (w: World, car: boolean, side: number, x: number, z: number, v: number) => togo(w, car, side, x, z) / v < HOME - 6 - w.time;
const flow = (w: World, p: Party) => ways(w).d[(p.car ? 2 : 0) + p.side];
const there = (u: Unit) => u.state === 'active' || u.state === 'disabled';

// ---------------------------------------------------------------- setting out
const KIN = new Set(['house', 'house2', 'flats', 'shop', 'pub', 'church', 'school', 'chippy']);
function setup(w: World): St {
  const on = !w.mission && !w.rules.sandbox, homes: number[] = [], big = SIZE > 1000;
  if (on) { ways(w); for (const b of w.buildings) if (KIN.has(b.kind) && w.map.bases.every(q => dist(q.x, q.z, b.x, b.z) > q.r + SIZE * 0.05)) homes.push(b.id); }
  return { on: on && homes.length > 0, parties: [], all: [], ids: 0, homes, used: [], walks: 0, drives: 0, nextWalk: 5, nextCar: 14, maxWalks: big ? 72 : 12, maxCars: big ? 22 : 5, hot: [], told: [false, false], footy: false,
    n: { people: 0, cars: 0, dogs: 0, peak: 0, peakCars: 0, frights: 0, dives: 0, players: 0, siren: 0, turned: 0, away: 0, slipped: 0, faded: 0, fadedInView: 0, last: 0, seen: [0, 0] } };
}
/** A house to leave from. The first few are beside the points each side starts with, where a player will see them go; later ones are mostly in the towns. */
function home(w: World, s: St, r: Rng, car: boolean): { b: Building; side: number } | null {
  const early = !car && s.walks < 4 ? w.points.filter(p => p.owner === s.walks % 2) : [], v = car ? DRIVE * 0.85 : JOG * 0.9;
  for (let n = 0; n < 40; n++) {
    const id = r.pick(s.homes), b = w.buildings[id]; if (s.used.includes(id) || b.dead || b.burn > 0 || b.occ.length) continue;
    const close = (P: World['points'], m: number) => P.some(p => p.circles.some(c => dist(c.x, c.z, b.x, b.z) < m)); if (early.length && n < 32 ? !close(early, 130) : n < 28 && !close(w.points, s.walks < RUSH ? 170 : SIZE * 0.15)) continue;
    if (s.parties.some(p => p.car === car && dist(p.x, p.z, b.x, b.z) < 45) || w.list.some(u => there(u) && dist(u.x, u.z, b.x, b.z) < 30)) continue;
    if (car && n < 25 && (w.visibleCell(0, b.x, b.z) || w.visibleCell(1, b.x, b.z))) continue;   // cars are already rolling when anybody sees them
    let side = r.chance(smooth(0.3, 0.7, b.x / SIZE)) ? 1 : 0; const heat = (q: number) => { let k = 0; for (let i = 0; i < s.hot.length; i += 3) if (w.time - s.hot[i + 2] < 60 && dist(s.hot[i], s.hot[i + 1], b.x, b.z) < SIZE * 0.2 && (s.hot[i] > b.x) === (q === 1)) k++; return k; };
    if (heat(side) > heat(1 - side) && makes(w, car, 1 - side, b.x, b.z, v)) side = 1 - side; if (!makes(w, car, side, b.x, b.z, v)) side = 1 - side; if (!makes(w, car, side, b.x, b.z, v)) continue;
    return { b, side };
  }
  return null;
}
function party(s: St, car: boolean, x: number, z: number, side: number, lane: number, hold: number): Party { const p: Party = { id: ++s.ids, car, x, z, hx: side ? 1 : -1, hz: 0, v: 0, side, lane, ax: x, az: z, hold, lost: 1e9, fear: 0, fx: 0, fz: 0, ducked: -99, flip: -99, near: [], left: false, play: false }; s.parties.push(p); return p; }
function body(s: St, g: Party, k: K, x: number, z: number, t0: number, o: Partial<Body>): Body { const rot = Math.atan2(g.hx, g.hz), b: Body = { id: ++s.ids, g: g.id, k, x, z, px: x, pz: z, rot, prot: rot, v: 0, ph: 0, pph: 0, t0, ox: 0, oz: 0, pal: -1, sx: 0, sz: 0, duck: -1, dive: -1, rise: -1, c: 0, d: 0, a: 0, leaving: false, size: 1, has: 0, look: 0, mx: x, mz: z, side: 0, ...o }; s.all.push(b); return b; }

function family(w: World, s: St, r: Rng): boolean {
  const q = home(w, s, r, false); if (!q) return false; const { b, side } = q, a = (b.rot * Math.PI) / 2, fx = Math.sin(a), fz = Math.cos(a), ok = w.nav.nearest(0, b.x + fx * (b.d / 2 + 5), b.z + fz * (b.d / 2 + 5), 5); if (!ok) return false;
  s.used.push(b.id); s.walks++; const dx = b.x + fx * (b.d / 2 + 0.6), dz = b.z + fz * (b.d / 2 + 0.6), n = 2 + r.int(3), grown = n === 2 ? (r.chance(0.6) ? 2 : 1) : r.chance(0.75) ? 2 : 1, T = w.time;
  const g = party(s, false, ok[0], ok[1], side, r.range(-7, 7), T + 1.2 + n * 0.6); let first = -1; s.n.people += n;
  for (let i = 0; i < n; i++) {
    const kid = i >= grown, look = r.int(1 << 20), long = r.chance(0.5), held = kid && i === grown;
    const has = kid ? (r.chance(0.35) ? HAS.PACK : 0) | (long ? HAS.LONG : 0) : (long ? HAS.LONG : r.chance(0.35) ? HAS.HAT : 0) | (i === 1 && r.chance(0.35) ? HAS.CHILD : r.chance(0.4) ? HAS.PACK : 0) | (i === 0 && r.chance(0.4) ? HAS.CASE : 0);
    const m = body(s, g, kid ? K.KID : K.ADULT, dx + r.range(-0.4, 0.4), dz + r.range(-0.4, 0.4), T + i * 0.6 + r.range(0, 0.3), { size: kid ? r.range(0.58, 0.8) : (long ? 0.95 : 1) * r.range(0.95, 1.04), has, look, pal: held ? first : -1, ox: held ? 0.72 : i === 0 ? 0 : i % 2 ? r.range(-2, -1.3) : r.range(1, 1.6), oz: held ? -0.1 : i === 0 ? 0 : r.range(-1.7, 0.2) });
    if (i === 0) first = m.id;
  }
  if (r.chance(0.32) && s.all.filter(m => m.k === K.DOG).length < DOGS) { body(s, g, K.DOG, dx, dz, T + n * 0.6, { ox: r.pick([-2.6, 2.4]), oz: r.range(0.5, 2.4), look: r.int(1 << 20), size: r.range(0.8, 1.1) }); s.n.dogs++; }
  return true;
}
function drive(w: World, s: St, r: Rng): boolean {
  const q = home(w, s, r, true); if (!q) return false; const { car, d } = ways(w), cx = cellOf(q.b.x), cz = cellOf(q.b.z); let best = -1, bd = 9;
  for (let z = -8; z <= 8; z++) for (let x = -8; x <= 8; x++) { const X = cx + x, Z = cz + z, c = Z * N + X, k = Math.hypot(x, z); if (X > 2 && Z > 2 && X < N - 3 && Z < N - 3 && k < bd && car[c] > 0 && car[c] < 12 && d[2 + q.side][c] < INF) { bd = k; best = c; } }
  if (best < 0) return false; const x = ((best % N) + 0.5) * CELL, z = (((best / N) | 0) + 0.5) * CELL; if (s.all.some(m => dist(m.x, m.z, x, z) < (m.k === K.CAR ? 30 : 9))) return false;
  s.used.push(q.b.id); s.drives++; s.n.cars++; const g = party(s, true, x, z, q.side, 0, w.time + 1); ahead(d[2 + q.side], q.side, x, z, 3); const l = dist(out[0], out[1], x, z) || 1; g.hx = (out[0] - x) / l; g.hz = (out[1] - z) / l;
  body(s, g, K.CAR, x, z, w.time, { look: r.int(1 << 20), has: r.chance(0.45) ? 1 : 0 }); return true;
}

/** Two sides of eleven and an umpire, spread over the oval with the match under way. */
function kickoff(w: World, s: St, r: Rng) {
  const o = w.map.oval; if (!o) return; s.footy = true; const side = o.x < SIZE / 2 ? 0 : 1;
  for (let k = 0; k < 4; k++) {
    const team = 1 + (k % 2), g = party(s, false, o.x + (k < 2 ? -1 : 1) * o.rx * 0.3, o.z + (k % 2 ? 1 : -1) * o.rz * 0.25, side, r.range(-14, 14), 0); g.play = true;
    for (let i = 0; i < (k < 2 ? 6 : 5) + (k === 3 ? 1 : 0); i++) {
      const ump = k === 3 && i === 5, a = r.range(0, 6.28), q = Math.sqrt(r.next()) * 0.8, x = o.x + Math.cos(a) * q * o.rx, z = o.z + Math.sin(a) * q * o.rz, ok = w.nav.nearest(0, x, z, 6) ?? [o.x, o.z]; s.n.people++; if (!ump) s.n.players++;
      body(s, g, K.ADULT, ok[0], ok[1], 0, { ox: r.range(-6, 6), oz: r.range(-7, 4), size: r.range(1, 1.08), has: (r.chance(0.2) ? HAS.LONG : 0) | (ump ? 0 : HAS.KIT) | (k === 0 && i === 0 ? HAS.BALL : 0), look: r.int(1 << 20), side: ump ? 3 : team });
    }
  }
}
/** The match is over: everybody off. */
function siren(w: World, s: St, r: Rng) { s.footy = false; s.n.siren = Math.round(w.time); for (const g of s.parties) if (g.play) { g.play = false; g.hold = Math.max(g.hold, w.time + r.range(0.2, 1.6)); } }

// ---------------------------------------------------------------- fright
/** Something at x, z. k: how bad, 0..1. low: they duck as they go. */
function scare(w: World, s: St, g: Party, x: number, z: number, k: number, low: boolean, r: Rng) {
  const l = dist(g.x, g.z, x, z) || 1, ax = (g.x - x) / l, az = (g.z - z) / l, keep = g.fear * 0.5, X = g.fx * keep + ax, Z = g.fz * keep + az, m = Math.hypot(X, Z) || 1; g.fx = X / m; g.fz = Z / m; const fresh = g.fear < 0.3; g.fear = Math.max(g.fear, k); if (fresh) s.n.frights++;
  if (low && w.time - g.ducked > 9) { g.ducked = w.time; if (!g.car) { g.hold = Math.max(g.hold, w.time + 0.9); for (const b of s.all) if (b.g === g.id && b.k !== K.CAR) { b.duck = w.time + r.range(0.6, 1.3); if (b.pal < 0) { const a = r.range(0, 6.28), q = r.range(1, 4.5); b.sx = Math.cos(a) * q; b.sz = Math.sin(a) * q; } } } }
  // the way out leads straight back to it: try the other edge, if there is time
  if (k > 0.6 && w.time - g.flip > 30 && g.hx * ax + g.hz * az < -0.5 && makes(w, g.car, 1 - g.side, g.x, g.z, g.car ? DRIVE : JOG)) { g.flip = w.time; g.side = 1 - g.side; s.n.turned++; }
}
function dive(w: World, s: St, g: Party, x: number, z: number, r: Rng) {
  if (g.car) return; let any = false; for (const b of s.all) if (b.g === g.id && b.rise < w.time + 0.4) { b.dive = w.time + r.range(0, 0.18); b.rise = w.time + r.range(1.7, 3); any = true; if (b.pal < 0) { const a = Math.atan2(b.z - z, b.x - x) + r.range(-0.6, 0.6), q = r.range(2, 5); b.sx = Math.cos(a) * q; b.sz = Math.sin(a) * q; } }
  if (any) { s.n.dives++; g.hold = Math.max(g.hold, w.time + 1.9); g.ducked = w.time; }
}
/** Twice a second for each party: who is driving or shooting close by, what is about to land here, what is burning ahead. */
function look(w: World, s: St, g: Party, r: Rng) {
  g.near.length = 0; const reach = g.car ? 80 : 45;
  for (const u of w.list) {
    const dx = u.x - g.x, dz = u.z - g.z; if (dx > reach || dx < -reach || dz > reach || dz < -reach || !there(u)) continue; const air = u.def.cls === 'air', moving = Math.abs(u.speed) > 1; if (!air && u.def.cls !== 'inf' && g.near.length < 14) g.near.push(u.id);
    if (moving ? Math.hypot(dx, dz) < (u.def.cls === 'inf' ? 22 : 40) : w.time - u.firedT < 1) scare(w, s, g, u.x, u.z, u.def.cls === 'inf' ? 0.35 : 0.55, false, r);
  }
  for (const q of w.strikes) { const t = q.t - w.time; if (q.done || t > 3 || t < -8) continue; const X = clamp(g.x, Math.min(q.x, q.x2), Math.max(q.x, q.x2)), Z = clamp(g.z, Math.min(q.z, q.z2), Math.max(q.z, q.z2)); if (dist(X, Z, g.x, g.z) < q.r + 30) scare(w, s, g, X + 0.1, Z, 1, false, r); }
  const X = g.x + g.hx * 14, Z = g.z + g.hz * 14; if (w.fire[cellAt(X, Z)] > 0) scare(w, s, g, X, Z, 0.5, false, r);
}

// ---------------------------------------------------------------- every tick
function lead(w: World, s: St, g: Party, r: Rng) {
  const T = w.time, k = w.tick + g.id; if (k % 10 === 0) look(w, s, g, r); g.fear = Math.max(0, g.fear - DT / 8);
  if (k % 4 === 0) { const d = flow(w, g); let n = g.car ? 4 : 5; for (; n > 1; n -= 2) { ahead(d, g.side, g.x, g.z, n); if (clearLine(w, g.car, g.x, g.z, out[0], out[1])) break; } if (n <= 1) ahead(d, g.side, g.x, g.z, 1); g.ax = out[0]; g.az = out[1]; if (!g.car && n > 1) { const l = dist(g.ax, g.az, g.x, g.z) || 1, ox = (-(g.az - g.z) / l) * g.lane, oz = ((g.ax - g.x) / l) * g.lane; if (clearLine(w, false, g.x, g.z, g.ax + ox, g.az + oz)) { g.ax += ox; g.az += oz; } } }
  let dx = g.ax - g.x, dz = g.az - g.z, l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  if (g.car || g.play) return;
  if (g.fear > 0.15) { const f = g.fear * 1.3, back = dx * g.fx + dz * g.fz; if (back < -0.6) { const q = -dz * g.fx + dx * g.fz >= 0 ? 1 : -1, ox = dx; dx += -dz * q * 0.9; dz += ox * q * 0.9; } dx += g.fx * f; dz += g.fz * f; l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
  g.hx += (dx - g.hx) * 0.25; g.hz += (dz - g.hz) * 0.25; l = Math.hypot(g.hx, g.hz) || 1; g.hx /= l; g.hz /= l;
  const calm = clamp((togo(w, false, g.side, g.x, g.z) * 1.06) / Math.max(5, HOME - 8 - T), CALM, RUN), want = T < g.hold ? 0 : lerp(calm, Math.max(calm, RUN), smooth(0.1, 0.5, g.fear)); g.v += clamp(want - g.v, -8 * DT, 3 * DT);
  if (g.v > 0.05 && !step(w, g, g.hx * g.v * DT, g.hz * g.v * DT)) { ahead(flow(w, g), g.side, g.x, g.z, 1); const a = out[0] - g.x, b = out[1] - g.z, q = Math.hypot(a, b) || 1; step(w, g, (a / q) * g.v * DT, (b / q) * g.v * DT); }
}
function wheel(w: World, s: St, g: Party, b: Body) {
  const T = w.time; let want = T < g.hold ? 0 : g.fear > 0.3 ? FLOOR_IT : DRIVE; const X = Math.sin(b.rot), Z = Math.cos(b.rot), err = wrap(Math.atan2(g.ax - b.x, g.az - b.z) - b.rot); want *= 1 - 0.72 * smooth(0.25, 1.1, Math.abs(err)); if (w.map.surf[cellAt(b.x, b.z)] !== S.ASPHALT) want *= 0.72;
  for (const o of s.all) { if (o === b || o.a <= 0) continue; const dx = o.x - b.x, dz = o.z - b.z, on = dx * X + dz * Z; if (on < 0 || on > 20) continue; const off = Math.abs(dx * Z - dz * X); if (o.k === K.CAR) { if (off < 2.6 && (on < 7 || o.id < b.id)) want = Math.min(want, on < 8 ? 0.8 : Math.max(2, o.v * 0.9)); } else if (off < 2.4) want = Math.min(want, on < 6 ? 0.4 : 4); }
  // pulls over for an army vehicle, and is never where one is about to be
  let over = 0; for (const id of g.near) { const u = w.units.get(id); if (!u || !there(u)) continue; const dx = u.x - b.x, dz = u.z - b.z, on = dx * X + dz * Z, off = dx * Z - dz * X, room = u.def.radius + 2.1; if (on < -room - 1 || on > 60 || Math.abs(off) > room) continue; over += off > 0 ? -1 : 1; if (on > 0) want = Math.min(want, 6); }
  b.v += clamp(want - b.v, -11 * DT, 4.5 * DT); if (!over) b.rot += clamp(err, -1, 1) * clamp(b.v / 5, 0.25, 1) * 2.4 * DT; const aside = clamp(over, -1, 1) * 6 * DT, nx = b.x + Math.sin(b.rot) * b.v * DT + Z * aside, nz = b.z + Math.cos(b.rot) * b.v * DT - X * aside;
  if (!shut(w, true, nx, nz) || shut(w, true, b.x, b.z)) { b.x = nx; b.z = nz; } else { ahead(flow(w, g), g.side, b.x, b.z, 1); const l = dist(out[0], out[1], b.x, b.z) || 1; b.v = Math.min(b.v, 3); b.rot += clamp(wrap(Math.atan2(out[0] - b.x, out[1] - b.z) - b.rot), -4 * DT, 4 * DT); b.x += ((out[0] - b.x) / l) * 2 * DT; b.z += ((out[1] - b.z) / l) * 2 * DT; }
  // the last word: squarely out of the path of anything about to run into it, and round anything parked
  for (const id of g.near) { const u = w.units.get(id); if (!u || !there(u)) continue; const still = Math.abs(u.speed) < 1, q = still || u.speed > 0 ? 1 : -1, h = still ? b.rot + Math.PI : u.rot, U = Math.sin(h) * q, V = Math.cos(h) * q, dx = b.x - u.x, dz = b.z - u.z, on = dx * U + dz * V, off = dx * V - dz * U, room = u.def.radius + 1.6; if (on < -room || on > room + 14 || Math.abs(off) > room) continue; const m = (off >= 0 ? 1 : -1) * Math.min(0.5, room - Math.abs(off)), X2 = b.x + V * m, Z2 = b.z - U * m; if (w.nav.bld[cellAt(X2, Z2)] < 0) { b.x = X2; b.z = Z2; } }
  b.x = clamp(b.x, 1, SIZE - 1); b.z = clamp(b.z, 6, SIZE - 6); b.ph += (b.v * DT) / 0.33; g.x = b.x; g.z = b.z; g.v = b.v; g.hx = Math.sin(b.rot); g.hz = Math.cos(b.rot);
}
function walk(w: World, g: Party, b: Body, who: Body[], cars: Body[]) {
  const T = w.time; let flat = T >= b.dive && T < b.rise, vx = 0, vz = 0;
  // never under anybody's wheels: out of the way of a vehicle, sideways, even off the ground
  let sx = 0, sz = 0; const dodge = (x: number, z: number, rot: number, v: number, r: number) => {
    const dx = b.x - x, dz = b.z - z; if (dx > 16 || dx < -16 || dz > 16 || dz < -16) return; const X = Math.sin(rot), Z = Math.cos(rot), on = (dx * X + dz * Z) * (v < 0 ? -1 : 1), off = dx * Z - dz * X; if (on < -r - 1 || on > r + 2 + Math.abs(v) * 0.9 || Math.abs(off) > r + 1.3) return; const q = off >= 0 ? 1 : -1; sx += Z * q; sz -= X * q; if (Math.abs(v) > 0.5) flat = false;
  };
  for (const c of cars) if (c.a > 0.2) dodge(c.x, c.z, c.rot, c.v, 1.3); for (const id of g.near) { const u = w.units.get(id); if (u && there(u)) dodge(u.x, u.z, u.rot, u.speed, u.def.radius); }
  if (sx || sz) { const l = Math.hypot(sx, sz) || 1; vx = (sx / l) * SPRINT; vz = (sz / l) * SPRINT; }
  else if (!flat && g.play) {   // up and down the field after the ball, each from their own place
    const o = w.map.oval!, bx = o.x + Math.cos(T * 0.19 + 1) * o.rx * 0.6, bz = o.z + Math.sin(T * 0.31) * o.rz * 0.6, f = b.has & HAS.BALL ? 1 : 0.45, dx = lerp(b.mx, bx, f) - b.x, dz = lerp(b.mz, bz, f) - b.z, l = Math.hypot(dx, dz);
    if (l > 1.5) { const m = Math.min(6, l * 0.7) / l; vx = dx * m; vz = dz * m; }
  } else if (!flat) {
    const pal = b.pal < 0 ? undefined : who.find(q => q.id === b.pal), open = 1 + g.fear * 1.4; let tx: number, tz: number;
    if (pal) { const X = Math.sin(pal.rot), Z = Math.cos(pal.rot); tx = pal.x + Z * b.ox + X * b.oz; tz = pal.z - X * b.ox + Z * b.oz; } else { const f = smooth(0, 0.5, g.fear); tx = g.x + (g.hz * b.ox + g.hx * b.oz) * open + b.sx * f; tz = g.z + (-g.hx * b.ox + g.hz * b.oz) * open + b.sz * f; }
    const dx = tx - b.x, dz = tz - b.z, l = Math.hypot(dx, dz); if (l > 0.35 || g.v > 0.3) { vx = g.hx * g.v + dx * 1.3; vz = g.hz * g.v + dz * 1.3; const m = Math.hypot(vx, vz), top = T < b.duck ? 1.6 : Math.min(SPRINT, g.v + 1.8); if (m > top) { vx *= top / m; vz *= top / m; } }
  }
  const x = b.x, z = b.z; if (vx || vz) { if (!step(w, b, vx * DT, vz * DT)) { ahead(flow(w, g), g.side, b.x, b.z, 1); const l = dist(out[0], out[1], b.x, b.z) || 1, m = 2.5 * DT; step(w, b, ((out[0] - b.x) / l) * m, ((out[1] - b.z) / l) * m); } }
  for (const id of g.near) { const u = w.units.get(id); if (!u || !there(u)) continue; const d = dist(u.x, u.z, b.x, b.z), R = u.def.radius + 0.6; if (d < R) { const q = d || 1; b.x += ((b.x - u.x) / q) * Math.min(0.6, R - d); b.z += ((b.z - u.z) / q) * Math.min(0.6, R - d); } }
  const mx = b.x - x, mz = b.z - z, v = Math.hypot(mx, mz) / DT; b.v += (v - b.v) * 0.3; if (v > 0.5) b.rot += clamp(wrap(Math.atan2(mx, mz) - b.rot), -9 * DT, 9 * DT);
  b.ph += (b.v * DT * 6.2832) / ((b.k === K.DOG ? 1.25 : 1.15 + 0.32 * b.v) * (0.4 + 0.6 * b.size));
  b.d += clamp((flat ? 1 : 0) - b.d, -2.4 * DT, 5 * DT); b.c += clamp((T < b.duck && !flat ? 1 : 0) - b.c, -3 * DT, 6 * DT);
}

// ---------------------------------------------------------------- shapes. The material number carries which limb a face belongs to (times 16) and what it is made of.
type M = (limb: number, what: number) => Geo;
const shape = (f: (g: Geo, m: M) => void): THREE.InstancedBufferGeometry | THREE.BufferGeometry => { const g = new Geo(); f(g, (l, q) => g.mat(l * 16 + q)); const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3)); b.setAttribute('mat', new THREE.Float32BufferAttribute(g.mats, 1)); return b; };
/** 1.72 m tall. Limbs: 0 trunk, 1 2 thighs, 3 4 shins, 5 6 upper arms, 7 8 forearms (left, right), 9 pack, 10 child on the hip, 11 suitcase, 12 hat, 13 long hair, 14 head. Stuff: 0 skin 1 top 2 trousers 3 hair 4 shoes 5 bag 6 hat 7 the small one's jumper 8 footy shorts 9 hoops on a guernsey 10 the ball. */
const person = () => shape((g, m) => {
  m(0, 2).box(0, 0.94, 0, 0.31, 0.2, 0.2); m(0, 1).box(0, 1.23, 0, 0.32, 0.44, 0.2, { taper: [1.2, 1.05] }); m(0, 0).box(0, 1.47, 0, 0.1, 0.08, 0.1);
  m(14, 0).sphere(0, 1.6, 0.01, 0.1, 0.13, 0.112, 6, 4); m(14, 3).sphere(0, 1.65, -0.022, 0.114, 0.105, 0.118, 6, 4); m(13, 3).box(0, 1.52, -0.1, 0.19, 0.27, 0.08, { taper: [1.1, 1.2] }); m(12, 6).cyl(0, 1.7, 0, 0.21, 0.2, 0.025, 'y', 8).cyl(0, 1.75, 0, 0.125, 0.105, 0.1, 'y', 8);
  for (const s of [1, -1]) { const r = s < 0 ? 1 : 0; m(1 + r, 2).box(s * 0.088, 0.7, 0, 0.12, 0.48, 0.14, { taper: [1.2, 1.15] }); m(3 + r, 2).box(s * 0.088, 0.28, 0, 0.1, 0.42, 0.11, { taper: [1.15, 1.2] }); m(3 + r, 4).box(s * 0.088, 0.045, 0.045, 0.1, 0.09, 0.26); m(5 + r, 1).box(s * 0.225, 1.29, 0, 0.09, 0.32, 0.1); m(7 + r, 0).box(s * 0.225, 1, 0, 0.07, 0.3, 0.075); }
  m(0, 9).box(0, 1.31, 0, 0.385, 0.1, 0.225).box(0, 1.12, 0, 0.36, 0.08, 0.22); for (const s of [1, -1]) m(s < 0 ? 2 : 1, 8).box(s * 0.09, 0.83, 0, 0.165, 0.24, 0.19); m(7, 10).sphere(0.225, 0.86, 0.07, 0.09, 0.09, 0.14, 6, 4);
  m(9, 5).box(0, 1.24, -0.19, 0.29, 0.42, 0.18, { taper: [0.85, 0.75] }); m(11, 5).box(-0.235, 0.63, 0, 0.13, 0.36, 0.5);
  m(10, 7).box(0.1, 1.24, 0.19, 0.2, 0.32, 0.17); m(10, 2).box(0.19, 1.02, 0.17, 0.08, 0.24, 0.1).box(0.02, 1.02, 0.19, 0.08, 0.24, 0.1); m(10, 0).sphere(0.1, 1.5, 0.17, 0.085, 0.1, 0.09, 6, 4); m(10, 3).sphere(0.1, 1.54, 0.185, 0.094, 0.08, 0.094, 6, 4);
});
/** A kelpie, more or less. Limbs: 0 trunk, 1 near fore and off hind, 2 the other two, 3 tail. */
const dog = () => shape((g, m) => {
  m(0, 0).box(0, 0.47, 0, 0.19, 0.21, 0.62, { taper: [0.8, 0.95] }).box(0, 0.6, 0.35, 0.12, 0.2, 0.16, { rx: 0.5 }).box(0, 0.7, 0.45, 0.14, 0.13, 0.17); m(0, 1).box(0, 0.67, 0.57, 0.075, 0.07, 0.13).box(0.055, 0.8, 0.4, 0.045, 0.1, 0.03).box(-0.055, 0.8, 0.4, 0.045, 0.1, 0.03);
  for (const s of [1, -1]) for (const z of [0.24, -0.25]) m(s * z > 0 ? 1 : 2, z > 0 ? 1 : 0).box(s * 0.07, 0.2, z, 0.055, 0.42, 0.07); m(3, 0).box(0, 0.5, -0.45, 0.05, 0.05, 0.32);
});
/** An old station wagon and an old ute on one chassis. Sets: 0 both, 1 wagon, 2 ute, 3 mattress on the roof, 4 tarp and cases on the roof, 5 what is in the tray, 6 front wheels, 7 rear wheels. Stuff: 0 paint 1 black 2 glass 3 metal 4 ticking 5 tarp 6 cardboard 7 tail lamp 8 headlamp 9 leather. */
const car = () => shape((g, m) => {
  m(0, 0).box(0, 0.62, 0, 1.76, 0.42, 4.66, { bevel: 0.07 }).box(0, 0.87, 1.55, 1.64, 0.13, 1.5, { taper: [0.94, 0.94] }); m(0, 1).box(0, 0.4, 0, 1.6, 0.14, 4.2).box(0, 0.64, 2.32, 1.1, 0.16, 0.06); m(0, 3).box(0, 0.47, 2.34, 1.74, 0.11, 0.12).box(0, 0.47, -2.34, 1.74, 0.11, 0.12); for (const s of [1, -1]) { m(0, 8).box(s * 0.68, 0.68, 2.32, 0.24, 0.15, 0.07); m(0, 7).box(s * 0.74, 0.7, -2.31, 0.18, 0.2, 0.07); }
  m(1, 2).profile([[1.0, 0.82], [0.42, 1.38], [-2.08, 1.38], [-2.28, 0.82]], 0, 1.54); m(1, 0).box(0, 1.41, -0.83, 1.5, 0.07, 2.56); for (const z of [-0.36, -1.35, -2.13]) m(1, 0).box(0, 1.1, z, 1.57, 0.58, 0.09);
  m(2, 2).profile([[1.0, 0.82], [0.4, 1.43], [-0.6, 1.43], [-0.68, 0.82]], 0, 1.52); m(2, 0).box(0, 1.46, -0.1, 1.48, 0.07, 1.06).box(0, 1.1, -0.64, 1.56, 0.64, 0.1); for (const s of [1, -1]) m(2, 0).box(s * 0.84, 0.99, -1.52, 0.06, 0.34, 1.62); m(2, 0).box(0, 0.99, -2.31, 1.7, 0.34, 0.06); m(2, 1).box(0, 0.85, -1.5, 1.6, 0.04, 1.6);
  for (const z of [0.1, -1.7]) m(1, 1).box(0, 1.48, z, 1.4, 0.06, 0.05); m(3, 4).box(0, 1.62, -0.78, 1.38, 0.21, 1.98, { bevel: 0.05 }); m(3, 1).box(0, 1.625, -0.2, 1.41, 0.23, 0.05).box(0, 1.625, -1.35, 1.41, 0.23, 0.05); m(3, 9).box(-0.2, 1.81, -0.85, 0.75, 0.18, 0.5);
  m(4, 5).box(0.1, 1.68, -1.25, 1.2, 0.34, 1.05, { bevel: 0.08, taper: [0.8, 0.85] }); m(4, 9).box(0.25, 1.62, -0.2, 0.8, 0.22, 0.55); m(4, 6).box(-0.42, 1.65, -0.22, 0.42, 0.28, 0.45);
  m(5, 4).box(0.12, 1.22, -1.45, 1.3, 0.2, 1.5, { rx: 0.16, bevel: 0.04 }); m(5, 6).box(-0.52, 1.06, -1.95, 0.45, 0.4, 0.45).box(0.5, 1.04, -2, 0.4, 0.34, 0.4); m(5, 9).box(-0.3, 1.44, -1.05, 0.62, 0.2, 0.45); m(5, 5).box(0.35, 1.42, -1.0, 0.5, 0.25, 0.5, { bevel: 0.06 });
  for (const [k, z] of [[6, 1.42], [7, -1.4]]) for (const s of [1, -1]) { m(k, 1).cyl(s * 0.79, 0.33, z, 0.33, 0.33, 0.2, 'x', 10); m(k, 3).cyl(s * 0.8, 0.33, z, 0.19, 0.19, 0.2, 'x', 5); }
});

const VARY = 'varying vec3 vWp,vN,vC; varying float vF;';
const VTOP = `attribute float mat; attribute vec4 iA,iB,iC,iD; ${VARY}
vec3 rx(vec3 v,float a){ float c=cos(a),s=sin(a); return vec3(v.x,v.y*c+v.z*s,v.z*c-v.y*s); }
float has(float f,float k){ return step(0.5,mod(floor(f/k+0.001),2.0)); }`;
const VEND = `mat4 mm=modelMatrix*instanceMatrix; vec4 wp=mm*vec4(p,1.0); vWp=wp.xyz; vN=normalize(mat3(mm)*n); vF=iB.x; gl_Position=projectionMatrix*viewMatrix*wp; }`;
/* iA: stride, how hard they run, how low, how flat. iB: shown, what they have, size of the head, a number of their own. iC: top, skin. iD: trousers, hair. A positive angle swings a hanging limb forward. */
const PERSON_VS = `${VTOP}
void main(){ vec3 p=position,n=normal; float L=floor(mat/16.0+0.001),R=floor(mat-L*16.0+0.5),g=iA.y,c=iA.z,d=iA.w,F=iB.y; float sg=mod(L,2.0)>0.5?1.0:-1.0,s=sin(iA.x)*sg,k=cos(iA.x)*sg,K=has(F,32.0); bool gone=(L==9.0&&has(F,1.0)<0.5)||(L==11.0&&has(F,2.0)<0.5)||(L==10.0&&has(F,4.0)<0.5)||(L==12.0&&has(F,8.0)<0.5)||(L==13.0&&has(F,16.0)<0.5)||((R==8.0||R==9.0)&&K<0.5)||(R==10.0&&has(F,64.0)<0.5);
 if(L>0.5&&L<4.5){ vec3 H=vec3(p.x,0.92,0.0),Q=vec3(p.x,0.48,0.0); if(L>2.5){ float a=-(g*(0.2+1.2*max(0.0,k))+c*2.2); p=Q+rx(p-Q,a); n=rx(n,a); } float a=g*0.8*s+c*1.55; p=H+rx(p-H,a); n=rx(n,a); }
 else { if((L>4.5&&L<8.5)||L==11.0){ if(L==11.0) sg=-1.0,s=-sin(iA.x); vec3 H=vec3(p.x,1.42,0.0),Q=vec3(p.x,1.14,0.0); float a=-g*0.85*s+c*1.9+d*2.6,e=0.2+g*1.1+c*0.9-d*0.2; if(sg>0.0&&has(F,4.0)>0.5){ a=0.5; e=1.5; } if(sg<0.0&&has(F,2.0)>0.5){ a=a*0.3; e=0.08; } if(L>6.5){ p=Q+rx(p-Q,e); n=rx(n,e); } p=H+rx(p-H,a); n=rx(n,a); }
  if(L>11.5) p=vec3(0.0,1.45,0.0)+(p-vec3(0.0,1.45,0.0))*iB.z;
  vec3 H=vec3(0.0,0.92,0.0); float a=-(g*0.22+c*0.6); p=H+rx(p-H,a); n=rx(n,a); }
 if(gone) p=vec3(0.0,0.92,0.0);
 p.y+=g*0.055*abs(cos(iA.x))-c*0.52; p=rx(p,-1.5708*d); n=rx(n,-1.5708*d); p.y+=0.14*d; p.z-=0.85*d;
 vec3 hair=iD.w<0.5?mix(vec3(0.42,0.27,0.11),vec3(0.13,0.06,0.03),iD.w*2.0):mix(vec3(0.03,0.022,0.018),vec3(0.42,0.41,0.39),smoothstep(0.8,0.95,iD.w)); float q=iB.w;
 vec3 skin=mix(vec3(0.62,0.37,0.26),vec3(0.16,0.075,0.045),iC.w); vC=R<0.5||(K>0.5&&((R==1.0&&L>4.5&&L<6.5)||(R==2.0&&L>0.5&&L<2.5)))?skin:R==8.0||R==9.0?iD.rgb:R==10.0?vec3(0.42,0.05,0.02):K>0.5&&R==2.0&&L>2.5?iC.rgb:R<1.5?iC.rgb:R<2.5?iD.rgb:R<3.5?hair:R<4.5?vec3(0.09,0.08,0.075):R<5.5?(q<0.33?vec3(0.03,0.06,0.16):q<0.66?vec3(0.33,0.05,0.04):vec3(0.2,0.12,0.055)):R<6.5?vec3(0.5,0.38,0.2):(q<0.5?vec3(0.62,0.42,0.08):vec3(0.1,0.36,0.42));
 ${VEND}`;
const DOG_VS = `${VTOP}
void main(){ vec3 p=position,n=normal; float L=floor(mat/16.0+0.001),R=floor(mat-L*16.0+0.5),g=iA.y; if(L>0.5&&L<2.5){ vec3 H=vec3(p.x,0.42,p.z>0.0?0.24:-0.25); float a=g*0.85*sin(iA.x+(L>1.5?3.1416:0.0)); p=H+rx(p-H,a); n=rx(n,a); } else if(L>2.5){ vec3 H=vec3(0.0,0.5,-0.3); p=H+rx(p-H,-0.45+0.8*iA.z+0.12*sin(iA.x)); }
 p.y+=g*0.05*abs(sin(iA.x))-0.2*max(iA.z,iA.w)*step(L,0.5); vC=R<0.5?iC.rgb:iD.rgb; ${VEND}`;
/* iA: wheel angle, sway, 1 for a ute, load. */
const CAR_VS = `${VTOP}
void main(){ vec3 p=position,n=normal; float L=floor(mat/16.0+0.001),R=floor(mat-L*16.0+0.5),U=iA.z,O=iA.w; bool gone=(L==1.0&&U>0.5)||(L==2.0&&U<0.5)||(L==3.0&&(U>0.5||O>0.55))||(L==4.0&&(U>0.5||O<0.55))||(L==5.0&&U<0.5);
 if(L>5.5){ vec3 H=vec3(p.x,0.33,L<6.5?1.42:-1.4); p=H+rx(p-H,-iA.x); n=rx(n,-iA.x); } else { p.y+=0.022*iA.y-0.05; p.x+=0.012*iA.y*p.y; }
 if(gone) p=vec3(0.0,0.6,0.0);
 vC=R<0.5?iC.rgb:R<1.5?vec3(0.016):R<2.5?vec3(0.025,0.04,0.046):R<3.5?vec3(0.3):R<4.5?vec3(0.68,0.64,0.54):R<5.5?vec3(0.03,0.13,0.32):R<6.5?vec3(0.38,0.25,0.13):R<7.5?vec3(0.32,0.02,0.015):R<8.5?vec3(0.66,0.66,0.6):vec3(0.2,0.09,0.04);
 ${VEND}`;
const FRAG = (rough: number) => `${VARY} ${HEAD} ${LIGHT} void main(){ if(vF<0.99&&g_ign(gl_FragCoord.xy)>=vF) discard; if(uPass>0.5){ gl_FragColor=vec4(1.0); return; } g_vk=0.0; gl_FragColor=vec4(g_shade(vC,normalize(vN),vWp,mix(${rough.toFixed(2)},0.35,uWet*0.5),0.0,vec3(0.0),0.95),1.0); }`;

// ---------------------------------------------------------------- drawing
let MATS: THREE.ShaderMaterial[] | undefined;
const lin = (L: number[]) => L.map(h => new THREE.Color().setHex(h));
const TOPS = lin([0xd8d2c4, 0xb8433a, 0x3f6d9e, 0xd9a53a, 0x5d8a5a, 0xe3e6e8, 0x7a4f7d, 0xd9774a, 0x3a4552, 0x8fb3c4, 0xc98a9a, 0x9a8f6a]), LEGS = lin([0x35455f, 0x23262e, 0x8a7a5c, 0x4d6076, 0x5a4a3c, 0x6d6f70]), COATS = lin([0x7a4a24, 0x24211f, 0xb98a50, 0x8d8f92, 0xd8cfc0]), PAINT = lin([0xe4e1d6, 0x9b2f28, 0x35557a, 0xc6a86a, 0x4e6a52, 0xa9adb0, 0x7a5636, 0x86a3a8]);
/** guernsey and the colour of its hoops and shorts: bottle green and white, maroon and gold, and the umpire */
const KIT = [lin([0x14503a, 0xe8e6dc]), lin([0x5e1626, 0xe0a92c]), lin([0xd9e05a, 0x1c1f24])];
const pick = <T,>(L: T[], n: number, k: number) => L[Math.floor(n / k) % L.length];
/** Many moving copies of one shape, four vectors of our own for each. */
class Crowd {
  mesh: THREE.InstancedMesh; at: THREE.InstancedBufferAttribute[]; n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, public max: number) {
    this.at = ['iA', 'iB', 'iC', 'iD'].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); return a; });
    this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.userData.own = true; this.mesh.count = 0; this.mesh.visible = false;
  }
  done() { const m = this.mesh; m.visible = this.n > 0; m.count = this.n; if (this.n) { m.instanceMatrix.needsUpdate = true; for (const a of this.at) a.needsUpdate = true; } this.n = 0; }
}
const M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), EU = new THREE.Euler(), PO = new THREE.Vector3(), SC = new THREE.Vector3();

/** One soft puff every few metres behind a car on a dry track. */
export const fx: Record<string, Emitter[]> = { x_civilians_dust: [{ sprite: 'dust', n: 1, life: [2.2, 4], size: [0.8, 2.8], speed: [0.6, 1.6], dir: 'fwd', spread: 0.35, drag: 1.1, wind: 0.55, grav: -0.12, spin: 0.25, radius: 0.5, height: 0.5, color: [[0, 0xa98a58, 0.1], [0.12, 0xa98a58, 0.42], [0.45, 0xc4ad7e, 0.3], [1, 0xc4ad7e, 0]] }] };
export const radio = { x_civilians_out: { who: 'hq', pri: 1, own: false, calm: ['Civilians on the road. Watch your fire.', 'Families are leaving the towns. Watch your fire.'], hard: ['Civilians on the road. Watch your fire.'] } };

export const ext: Ext<St> = {
  id: 'civilians', name: 'Civilians', blurb: 'In the first half families run from the towns, and a footy match breaks up in a hurry.',
  state: setup,
  sim: {
    tick(w, s, r) {
      if (!s.on) return; const T = w.time; if (w.tick <= 1 && !s.n.people) kickoff(w, s, r);
      if (T >= s.nextWalk && T < LAST && s.walks < s.maxWalks) { let n = 0; for (const b of s.all) if (b.k === K.ADULT || b.k === K.KID) n++; const ok = n <= PEOPLE - 4 && family(w, s, r), busy = s.hot.length > 0 && T - s.hot[s.hot.length - 1] < 30; s.nextWalk = T + (ok ? (s.walks < RUSH ? r.range(1.6, 3.4) : busy ? r.range(3, 7) : r.range(5, 9)) : 2) * (SIZE > 1000 ? 1 : 1.8); }
      if (T >= s.nextCar && T < LAST && s.drives < s.maxCars) { let n = 0; for (const b of s.all) if (b.k === K.CAR) n++; s.nextCar = T + (n < CARS && drive(w, s, r) ? r.range(9, 21) * (SIZE > 1000 ? 1 : 2.5) : 3); }
      if (!s.all.length) { if (T > LAST || (s.walks >= s.maxWalks && s.drives >= s.maxCars)) { s.on = false; s.parties.length = 0; } return; }
      const cars: Body[] = [], by = new Map<number, Body[]>(); let people = 0; for (const b of s.all) { const L = by.get(b.g); if (L) L.push(b); else by.set(b.g, [b]); b.px = b.x; b.pz = b.z; b.prot = b.rot; b.pph = b.ph; if (b.k === K.CAR) cars.push(b); else if (b.k !== K.DOG) people++; } s.n.peak = Math.max(s.n.peak, people); s.n.peakCars = Math.max(s.n.peakCars, cars.length);
      if (s.footy && s.parties.some(g => g.play && g.fear > 0.3)) siren(w, s, r);
      let ended = false; for (const g of s.parties) {
        const who = by.get(g.id); if (!who) { g.left = true; continue; } lead(w, s, g, r); for (const b of who) {
          if (T < b.t0) continue; if (g.car) wheel(w, s, g, b); else walk(w, g, b, who, cars);
          if (!b.leaving) { if (b.x < 9 || b.x > SIZE - 9) { b.leaving = true; s.n.away++; } else if (g.lost < T - 20) { b.leaving = true; s.n.slipped++; } else if (T > HOME) { const seen = w.visibleCell(0, b.x, b.z) || w.visibleCell(1, b.x, b.z); if (T > GONE || !seen) { b.leaving = true; s.n.faded++; if (seen) s.n.fadedInView++; } } }
          b.a = clamp(b.a + (b.leaving ? -DT / 0.9 : DT / 0.5), 0, 1); if (b.leaving && b.a <= 0) ended = true;
        }
      }
      if (ended) { s.all = s.all.filter(b => !b.leaving || b.a > 0); s.n.last = T; } if (w.tick % 20 === 0) s.parties = s.parties.filter(g => !g.left);
    },
    second(w, s) {
      if (!s.on || !s.all.length) return;
      if (s.footy) { const o = w.map.oval!; if (w.time > SIREN || w.list.some(u => there(u) && dist(u.x, u.z, o.x, o.z) < 170)) siren(w, s, new Rng(w.tick + 11)); }
      // walkers a long way from any town whom neither side has seen for a while have got clear: that leaves room for others where people are looking
      for (const g of s.parties) { const seen = w.visibleCell(0, g.x, g.z) || w.visibleCell(1, g.x, g.z); if (g.car || g.play || seen || SIZE < 1000 || rest(g.side, g.x) > SIZE * 0.19 || w.points.some(p => p.circles.some(c => dist(c.x, c.z, g.x, g.z) < 230))) g.lost = 1e9; else if (g.lost > w.time) g.lost = w.time; }
      for (const t of [0, 1] as const) { let n = 0; for (const b of s.all) if (b.a > 0.5 && w.visibleCell(t, b.x, b.z)) n++; if (n > s.n.seen[t]) s.n.seen[t] = n; if (n >= 2 && !s.told[t] && w.time < 200) { s.told[t] = true; const c = w.cmds.find(q => q.team === t && q.human) ?? w.cmds.find(q => q.team === t); if (c) w.radio('x_civilians_out', c.id, t, undefined, 10); } }
    },
    on(w, e, s, r) {
      if (!s.on) return;
      if (e.t === 'boom') {
        if (e.size === 'nuke') { for (const b of s.all) if (!b.leaving) { b.leaving = true; s.n.away++; } return; }   // they had already got clear
        const big = e.size !== 'small'; if (big) { s.hot.push(e.x, e.z, w.time); if (s.hot.length > 30) s.hot.splice(0, 3); }
        for (const g of s.parties) { const d = dist(g.x, g.z, e.x, e.z); if (d < (big ? 75 : 45) + e.r * 3) { scare(w, s, g, e.x, e.z, big ? 1 : 0.7, true, r); if (d < e.r + (big ? 24 : 10)) dive(w, s, g, e.x, e.z, r); } }
      } else if (e.t === 'shot') { const u = w.units.get(e.u); if (u) for (const g of s.parties) if (w.time - g.ducked > 3 && (dist(u.x, u.z, g.x, g.z) < 60 || dist(e.tx, e.tz, g.x, g.z) < 26)) { const near = dist(u.x, u.z, g.x, g.z) < dist(e.tx, e.tz, g.x, g.z); scare(w, s, g, near ? u.x : e.tx, near ? u.z : e.tz, 0.8, true, r); } }
    },
  },
  view: {
    init(v) {
      MATS ??= [shaderMat(PERSON_VS, FRAG(0.9)), shaderMat(DOG_VS, FRAG(0.85)), shaderMat(CAR_VS, FRAG(0.5))];
      v.mem.c = [new Crowd(person(), MATS[0], PEOPLE), new Crowd(dog(), MATS[1], DOGS), new Crowd(car(), MATS[2], CARS)]; for (const c of v.mem.c as Crowd[]) v.root.add(c.mesh); v.mem.see = new Map<number, number>(); v.mem.at = new Map<number, [number, number]>();
    },
    frame(v: ViewApi, w, s, dt) {
      const C = v.mem.c as Crowd[], see = v.mem.see as Map<number, number>, at = v.mem.at as Map<number, [number, number]>, al = v.host.al;
      if (s.all.length) for (const b of s.all) {
        if (w.time < b.t0) continue; const k = clamp((see.get(b.id) ?? 0) + (v.seeGround(b.x, b.z) ? dt : -dt) * 4, 0, 1); see.set(b.id, k); const shown = k * b.a; if (shown <= 0.01) continue;
        const c = C[b.k === K.CAR ? 2 : b.k === K.DOG ? 1 : 0], i = c.n; if (i >= c.max) continue; const x = lerp(b.px, b.x, al), z = lerp(b.pz, b.z, al), y = v.ground(x, z); if (v.far(x, y, z) > 900) continue; c.n++;
        const rot = b.prot + wrap(b.rot - b.prot) * al, ph = lerp(b.pph, b.ph, al) % 6283.185, L = b.look, [A, B, P, Q] = c.at; let pitch = 0, roll = 0, size = b.size * 1.12;   // a touch over life size, to read from the usual height
        if (b.k === K.CAR) {
          const X = Math.sin(rot), Z = Math.cos(rot), f = v.ground(x + X * 1.4, z + Z * 1.4), q = v.ground(x - X * 1.4, z - Z * 1.4), l = v.ground(x + Z * 0.8, z - X * 0.8), r = v.ground(x - Z * 0.8, z + X * 0.8); pitch = -Math.atan2(f - q, 2.8); roll = Math.atan2(l - r, 1.6); size = 1.04;
          const paint = pick(PAINT, L, 7); A.setXYZW(i, ph, Math.sin(ph * 1.7) * Math.min(1, b.v / 8), b.has & 1, (L % 100) / 100); B.setXYZW(i, shown, 0, 1, 0); P.setXYZW(i, paint.r, paint.g, paint.b, 0);
          const was = at.get(b.id); if (!was) at.set(b.id, [x, z]); else if (b.v > 4 && dist(x, z, was[0], was[1]) > 4.5) { was[0] = x; was[1] = z; const g = w.map.surf[cellAt(x, z)]; if (w.rain < 0.05 && g !== S.ASPHALT && g !== S.CONCRETE && g !== S.WATER && v.far(x, y, z) < 420) v.fx('x_civilians_dust', x - X * 2.3, y + 0.4, z - Z * 2.3, 1, [-X * 0.8, 0.6, -Z * 0.8]); }
        } else if (b.k === K.DOG) { const q = pick(COATS, L, 7), e = pick(COATS, L, 97); A.setXYZW(i, ph, clamp(b.v / 3.5, 0, 1), b.c, b.d); B.setXYZW(i, shown, 0, 1, 0); P.setXYZW(i, q.r, q.g, q.b, 0); Q.setXYZW(i, e.r, e.g, e.b, 0); }
        else { const kit = b.side ? KIT[b.side - 1] : null, q = kit ? kit[0] : pick(TOPS, L, 7), e = kit ? kit[1] : pick(LEGS, L, 97), n = (L >> 11) % 100; A.setXYZW(i, ph, clamp(b.v / 4.2, 0, 1.1) * (1 - b.d) * (1 - 0.6 * b.c), b.c * (1 - b.d), b.d); B.setXYZW(i, shown, b.has, b.k === K.KID ? 1.32 : 1.06, (L % 89) / 89); P.setXYZW(i, q.r, q.g, q.b, n < 70 ? n / 300 : 0.3 + (n - 70) / 45); Q.setXYZW(i, e.r, e.g, e.b, b.k === K.KID ? ((L >> 5) % 75) / 100 : ((L >> 5) % 100) / 100); }
        M4.compose(PO.set(x, y + 0.02, z), QT.setFromEuler(EU.set(pitch, rot, roll, 'YXZ')), SC.set(size, size, size)); c.mesh.setMatrixAt(i, M4);
      }
      for (const c of C) c.done();
    },
  },
  sound: {
    // a family's dog, now and then, when they are frightened close to the camera
    frame(a, w, s, dt) { if (!s.all.length) return; for (const b of s.all) if (b.k === K.DOG && b.a > 0.5 && b.v > 3.5 && Math.random() < dt * 0.25 && a.far(b.x, b.z) < 130 && (a.team < 0 || w.visibleCell(a.team as 0 | 1, b.x, b.z))) a.play('bark', 0.3, { x: b.x, y: w.ground(b.x, b.z) + 0.6, z: b.z, ref: 18, rate: 1.1 + Math.random() * 0.25, gap: 2 }); },
  },
  probe: (_, s) => ({ families: s.walks, people: s.n.people, players: s.n.players, siren: s.n.siren, dogs: s.n.dogs, cars: s.n.cars, mostPeople: s.n.peak, mostCars: s.n.peakCars, frights: s.n.frights, dives: s.n.dives, turnedBack: s.n.turned, reachedEdge: s.n.away, slippedAway: s.n.slipped, faded: s.n.faded, fadedInView: s.n.fadedInView, lastGone: Math.round(s.n.last), still: s.all.length, mostSeenByUs: s.n.seen[0], mostSeenByThem: s.n.seen[1] }),
};
