// Stock in the paddocks. Mobs of sheep, cattle and kangaroos graze on country maps for the first minute or so, lift their heads
// at the first close noise, and run for the nearest open boundary. They never come back and nothing ever happens to them.
// Pure scenery: no effect on any unit, so there is nothing to tag. The simulation only decides where mobs stand and when they go;
// where each animal is follows from that and the clock.
import { Geo, MAT, type Model } from '../render/kit';
import type { Batch, ViewApi } from '../render/extview';
import { CELL, N, Rng, SIZE, cellAt, clamp, dist, fbm, smooth, wrap } from '../sim/core';
import { S } from '../sim/maps';
import type { World } from '../sim/world';
import type { Ext } from '../sim/ext';

type Kind = 'merino' | 'angus' | 'hereford' | 'friesian' | 'brahman' | 'redcattle' | 'roo' | 'redroo';
interface Lane { dx: number; dz: number; len: number }
interface Beast { ox: number; oz: number; rot: number; ph: number; k: number; lag: number; size: number }
interface Mob { kind: Kind; x: number; z: number; lanes: Lane[]; herd: Beast[]; /** when they bolted, -1 while grazing */ t0: number; lane: number; /** true if a noise did it, false if somebody simply came too close */ heard: boolean; gone: number }
interface St { mobs: Mob[]; left: number; /** first gunfire anywhere */ loud: number; /** blasts close enough to have mattered: should stay at 0 */ close: number }

/** Two sorts at most on any map. Towns, the city and the holiday coast are left out on purpose. */
const COUNTRY: Record<string, { a: Kind; b: Kind; dry?: boolean }> = {
  harvest: { a: 'merino', b: 'roo' }, southbound: { a: 'merino', b: 'angus' }, thecrossing: { a: 'friesian', b: 'roo' }, highcountry: { a: 'hereford', b: 'roo' },
  monsoon: { a: 'brahman', b: 'brahman' }, redcentre: { a: 'redcattle', b: 'redroo', dry: true }, ironcountry: { a: 'redcattle', b: 'redroo', dry: true },
};
const isRoo = (k: Kind) => k === 'roo' || k === 'redroo', isSheep = (k: Kind) => k === 'merino';
const paceOf = (k: Kind) => (isRoo(k) ? 12.5 : isSheep(k) ? 8.5 : 9.5);
const FARM = ['barn', 'silo', 'tank', 'shed'], OUT = 60, WALKOFF = 13;

// ---------------------------------------------------------------- where they stand
/** A straight run to one edge with nothing solid, wet or fenced across it. */
function laneOf(w: World, x: number, z: number, dx: number, dz: number): Lane | null {
  const len = dx > 0 ? SIZE - x : dx < 0 ? x : dz > 0 ? SIZE - z : z; if (len > 160) return null;
  for (let d = 0; d < len - 1; d += CELL) for (let o = -8; o <= 8; o += CELL) { const c = cellAt(x + dx * d + dz * o, z + dz * d + dx * o); if (w.solidH[c] > 0 || w.map.surf[c] === S.WATER || w.treeD[c] > 0.6) return null; }
  const ex = x + dx * len, ez = z + dz * len, x0 = Math.min(x, ex) - 9 * Math.abs(dz), x1 = Math.max(x, ex) + 9 * Math.abs(dz), z0 = Math.min(z, ez) - 9 * Math.abs(dx), z1 = Math.max(z, ez) + 9 * Math.abs(dx);
  for (const f of w.map.fences) if (Math.max(f.x0, f.x1) > x0 && Math.min(f.x0, f.x1) < x1 && Math.max(f.z0, f.z1) > z0 && Math.min(f.z0, f.z1) < z1) return null;
  return { dx, dz, len };
}
function place(w: World): Mob[] {
  const c = COUNTRY[w.map.id], mobs: Mob[] = []; if (!c) return mobs;
  const r = new Rng((w.seed ^ 0x570c4) >>> 0), ok = c.dry ? [S.GRASS, S.SAND] as number[] : [S.GRASS] as number[];
  const paddock = (x: number, z: number) => {
    for (let ox = -12; ox <= 12; ox += CELL) for (let oz = -12; oz <= 12; oz += CELL) { const i = cellAt(x + ox, z + oz); if (!ok.includes(w.map.surf[i]) || w.solidH[i] > 0 || w.treeD[i] > 0.6) return false; }
    for (const b of w.buildings) if (dist(b.x, b.z, x, z) < (FARM.includes(b.kind) ? 32 : 62)) return false;
    for (const p of w.points) for (const q of p.circles) if (dist(q.x, q.z, x, z) < q.r + 50) return false;
    return Math.abs(w.ground(x + 8, z) - w.ground(x - 8, z)) < 4 && Math.abs(w.ground(x, z + 8) - w.ground(x, z - 8)) < 4;
  };
  for (let m = 0; m < 4; m++) {   // two mobs in each half, one of each sort, near enough to a base to be seen from it
    const top = m % 2, b = w.map.bases[top]; let best: Mob | null = null, bs = 1e9; const kind = m < 2 ? c.a : c.b;
    for (let n = 0; n < 600; n++) {
      const x = r.range(22, SIZE - 22), z = top ? r.range(22, SIZE / 2) : r.range(SIZE / 2, SIZE - 22), far = dist(x, z, b.x, b.z);
      if (far < b.r + 55 || far > bs || mobs.some(q => dist(q.x, q.z, x, z) < 90) || !paddock(x, z)) continue;
      const lanes = [laneOf(w, x, z, 1, 0), laneOf(w, x, z, -1, 0), laneOf(w, x, z, 0, 1), laneOf(w, x, z, 0, -1)].filter((l): l is Lane => !!l && dist(x + l.dx * l.len, z + l.dz * l.len, b.x, b.z) > b.r * 0.6);
      if (lanes.length) { bs = far + r.range(0, 70); best = { kind, x, z, lanes, herd: [], t0: -1, lane: 0, heard: false, gone: -1 }; }
    }
    if (!best) continue;
    const count = isRoo(kind) ? 7 : isSheep(kind) ? 18 : 10, gap = isSheep(kind) ? 1.7 : 2.9, face = r.range(-3, 3);
    for (let i = 0, tries = 0; i < count && tries < 300; tries++) { const a = r.range(0, 6.283), d = Math.sqrt(r.next()) * 11, ox = Math.sin(a) * d, oz = Math.cos(a) * d; if (best.herd.some(q => dist(q.ox, q.oz, ox, oz) < gap)) continue; best.herd.push({ ox, oz, rot: wrap(face + r.range(-1, 1)), ph: r.next() * 40, k: r.range(0.94, 1.06), lag: r.range(0.5, 1.7), size: r.range(0.92, 1.08) }); i++; }
    mobs.push(best);
  }
  return mobs;
}
/** metres run, seconds after bolting */
const ran = (m: Mob, b: Beast, t: number) => { const q = t - b.lag; return q <= 0 ? 0 : paceOf(m.kind) * b.k * (q - (1 - Math.exp(-1.6 * q)) / 1.6); };
const runTime = (m: Mob) => (m.lanes[m.lane].len + OUT + 14) / (paceOf(m.kind) * 0.94) + 2.4;

function bolt(w: World, m: Mob, x: number, z: number, heard: boolean) {
  if (m.t0 >= 0) return; m.t0 = w.time; m.heard = heard; let bs = -1e9; const d = Math.max(1, dist(x, z, m.x, m.z));
  m.lanes.forEach((l, i) => { const v = (l.dx * (m.x - x) + l.dz * (m.z - z)) / d - l.len / 150; if (v > bs) { bs = v; m.lane = i; } });
}
function noise(w: World, s: St, x: number, z: number, r: number) { for (const m of s.mobs) if (m.t0 < 0 && dist(x, z, m.x, m.z) < r) bolt(w, m, x, z, true); }

// ---------------------------------------------------------------- the animals
// Origins: body at the hips' height, head at the base of the neck, leg at the hip. Nose towards +Z.
interface Shape { hip: number; neck: [number, number]; legs: [number, number][]; down: number; body: Geo; head: Geo; leg: Geo }
const F = MAT.FLAT;
function sheep(): Shape {
  const wool = 0xb9ad93, face = 0xd8ccb6;
  return { hip: 0.52, neck: [0.32, 0.46], legs: [[0.15, 0.34], [0.15, -0.36]], down: 1.3,
    body: new Geo().mat(F, wool).sphere(0, 0.24, 0, 0.31, 0.34, 0.62, 9, 6).sphere(0, 0.2, -0.42, 0.25, 0.28, 0.26, 7, 5).box(0, 0.16, -0.68, 0.09, 0.26, 0.08),
    head: new Geo().mat(F, wool).sphere(0, 0.04, 0.12, 0.17, 0.19, 0.27, 7, 5).mat(F, face).box(0, 0.12, 0.45, 0.16, 0.2, 0.32, { rx: 0.35, bevel: 0.03 }).mat(F, 0x6a5a50).box(0, 0.055, 0.6, 0.1, 0.08, 0.05).mat(F, face).box(0.15, 0.2, 0.36, 0.16, 0.05, 0.08).box(-0.15, 0.2, 0.36, 0.16, 0.05, 0.08),
    leg: new Geo().mat(F, face).cyl(0, -0.25, 0, 0.032, 0.05, 0.54, 'y', 5).mat(F, 0x2c2722).box(0, -0.49, 0.015, 0.075, 0.06, 0.1) };
}
function cow(k: Kind): Shape {
  const coat = { angus: 0x1d1a18, hereford: 0x7a3620, friesian: 0xd9d5ca, brahman: 0xb4ada0, redcattle: 0x6a2c1a }[k as 'angus'] ?? 0x5a3a28, white = 0xdcd6c8, face = k === 'hereford' ? white : k === 'friesian' ? 0x1e1b19 : coat;
  const body = new Geo().mat(F, coat).box(0, 0.32, 0, 0.62, 0.72, 1.62, { bevel: 0.16 }).box(0, 0.36, -0.58, 0.58, 0.62, 0.5, { bevel: 0.14 }).box(0, 0.24, 0.6, 0.5, 0.74, 0.46, { bevel: 0.14 }).box(0, 0.22, -0.84, 0.06, 0.8, 0.06).mat(F, 0x2a211c).box(0, -0.24, -0.84, 0.11, 0.2, 0.1);
  if (k === 'friesian') { body.mat(F, 0x1e1b19).box(0, 0.4, 0.5, 0.645, 0.6, 0.52, { bevel: 0.15 }).box(0.03, 0.44, -0.38, 0.62, 0.52, 0.46, { bevel: 0.14 }); }
  if (k === 'brahman') body.mat(F, 0x958d80).sphere(0, 0.67, 0.48, 0.15, 0.24, 0.27, 7, 5).box(0, -0.04, 0.72, 0.08, 0.34, 0.34);
  if (k === 'hereford') body.mat(F, white).box(0, -0.02, 0.62, 0.4, 0.3, 0.46, { bevel: 0.08 });
  const head = new Geo().mat(F, coat).box(0, 0.02, 0.24, 0.3, 0.42, 0.66, { bevel: 0.08, rx: -0.12 }).mat(F, face).box(0, 0.12, 0.72, 0.26, 0.3, 0.5, { rx: 0.4, bevel: 0.05 }).mat(F, k === 'angus' ? 0x2b2624 : 0x8d7468).box(0, 0.02, 0.96, 0.2, 0.17, 0.08, { rx: 0.4 }).mat(F, k === 'friesian' ? 0x1e1b19 : coat);
  const droop = k === 'brahman' ? 0.7 : 0.1; head.box(0.24, 0.24 - droop * 0.12, 0.56, 0.26, 0.09, 0.13, { rz: -droop }).box(-0.24, 0.24 - droop * 0.12, 0.56, 0.26, 0.09, 0.13, { rz: droop });
  return { hip: 0.76, neck: [0.46, 0.72], legs: [[0.21, 0.56], [0.21, -0.6]], down: 1.35, body, head, leg: new Geo().mat(F, k === 'hereford' ? white : coat).cyl(0, -0.34, 0, 0.055, 0.1, 0.72, 'y', 6).mat(F, 0x231e1a).box(0, -0.72, 0.02, 0.13, 0.08, 0.16) };
}
function roo(k: Kind): Shape {
  const coat = k === 'redroo' ? 0x8c4c2c : 0x6f665b, pale = k === 'redroo' ? 0xb99a7e : 0x9c9284, dark = 0x3a332d;
  const body = new Geo().mat(F, coat).push(0, 0.12, 0.02, 0.5).sphere(0, 0, 0, 0.23, 0.38, 0.25, 8, 6).sphere(0, 0.38, 0, 0.15, 0.3, 0.16, 7, 5).pop().mat(F, pale).push(0, 0.2, 0.13, 0.5).sphere(0, 0, 0, 0.14, 0.34, 0.17, 6, 5).pop().mat(F, coat);
  body.push(0, -0.03, -0.12, -0.5).cyl(0, 0, -0.48, 0.035, 0.11, 0.96, 'z', 6).pop();
  for (const x of [0.13, -0.13]) body.mat(F, coat).push(x, 0.36, 0.29, 0.1).box(0, -0.14, 0, 0.055, 0.3, 0.06).mat(F, dark).box(0, -0.31, 0.02, 0.06, 0.08, 0.07).pop();
  const head = new Geo().mat(F, coat).box(0, 0.1, 0.04, 0.12, 0.26, 0.13, { rx: 0.35 }).box(0, 0.24, 0.17, 0.13, 0.15, 0.3, { rx: 0.25, taper: [0.8, 0.8], bevel: 0.03 }).mat(F, dark).box(0, 0.205, 0.31, 0.08, 0.07, 0.05).mat(F, coat).box(0.07, 0.42, 0.05, 0.055, 0.22, 0.04, { rz: -0.25 }).box(-0.07, 0.42, 0.05, 0.055, 0.22, 0.04, { rz: 0.25 });
  return { hip: 0.62, neck: [0.6, 0.36], legs: [[0.19, -0.02]], down: 0.9, body, head, leg: new Geo().mat(F, coat).sphere(0, -0.08, 0.04, 0.09, 0.25, 0.19, 7, 5).push(0, -0.38, -0.04, 0.35).box(0, 0, 0, 0.07, 0.38, 0.08).pop().mat(F, dark).box(0, -0.59, 0.1, 0.08, 0.06, 0.44) };
}
const shapeOf = (k: Kind) => (isSheep(k) ? sheep() : isRoo(k) ? roo(k) : cow(k));
const model = (k: Kind) => (): Model => { const q = shapeOf(k); return { parts: [{ name: 'hull', geo: q.body, pivot: [0, q.hip, 0] }, { name: 'head', geo: q.head, pivot: [0, q.hip + q.neck[0], q.neck[1]] }, ...q.legs.flatMap(([x, z], i) => [x, -x].map((X, j) => ({ name: `leg${i}${j}`, geo: q.leg, pivot: [X, q.hip, z] as [number, number, number] })))] }; };
export const budget = 900;
export const models: Record<string, () => Model> = { x_stock_merino: model('merino'), x_stock_friesian: model('friesian'), x_stock_brahman: model('brahman'), x_stock_hereford: model('hereford'), x_stock_roo: model('roo') };

/** Height of the land, including the country drawn past the edge of the map. */
function land(v: ViewApi, w: World, x: number, z: number): number {
  const out = Math.max(Math.abs(x - SIZE / 2), Math.abs(z - SIZE / 2)) - SIZE / 2, h = v.ground(x, z); if (out <= 0) return h;
  const amp = w.map.id === 'highcountry' ? 260 : w.map.env.time === 'desert' ? 60 : 70, f = smooth(0, 900, out);
  return h * (1 - f) + (fbm(x * 0.0016 + 7, z * 0.0016 + 3, 4) - 0.42) * amp * f * (1 + out / 1500) + (fbm(x * 0.02, z * 0.02, 3) - 0.5) * 5 * smooth(0, 60, out);
}
interface Herd { q: Shape; body: Batch; head: Batch; leg: Batch; n: number }
function drawMob(v: ViewApi, w: World, m: Mob, h: Herd, time: number, t0: number) {
  const L = m.lanes[m.lane], run = Math.atan2(L.dx, L.dz), hop = isRoo(m.kind), big = 1.2, near = [] as { x: number; z: number }[], since = t0 < 0 ? -1 : time - t0;
  if (since >= 0) for (const u of w.list) if (u.state === 'active' && u.lift < 1 && v.see(u) && dist(u.x, u.z, m.x + L.dx * since * 8, m.z + L.dz * since * 8) < 45) near.push(u);
  const n0 = h.n;
  for (const b of m.herd) {
    // grazing: a step or two, a long pause, now and then a look around
    const gt = (since < 0 ? time : t0) / WALKOFF + b.ph, st = Math.floor(gt) - Math.floor(b.ph) + smooth(0.8, 1, gt % 1), stepping = since < 0 && gt % 1 > 0.8;
    const d = since < 0 ? 0 : ran(m, b, since), go = since < 0 ? 0 : smooth(b.lag, b.lag + 0.7, since), alert = since < 0 ? 0 : smooth(0, 0.35, since), end = L.len + OUT; if (d >= end) continue;
    const gx = m.x + b.ox + Math.sin(b.rot) * st * 0.5, gz = m.z + b.oz + Math.cos(b.rot) * st * 0.5, side = ((gx - m.x) * L.dz + (gz - m.z) * L.dx) * -0.3 * smooth(0, 40, d) + Math.sin(d * 0.09 + b.ph) * 1.1 * go;
    let x = gx + L.dx * d + Math.abs(L.dz) * side, z = gz + L.dz * d + Math.abs(L.dx) * side;
    for (const u of near) { const a = Math.max(0.1, dist(u.x, u.z, x, z)); if (a < 6.5) { x += ((x - u.x) / a) * (6.5 - a); z += ((z - u.z) / a) * (6.5 - a); } }
    const s = b.size * big * clamp((end - d) / 10, 0.02, 1), rot = b.rot + wrap(run + Math.sin(d * 0.09 + b.ph) * 0.08 - b.rot) * go, look = smooth(0.86, 0.95, Math.sin(time * 0.31 + b.ph * 5));
    const gait = hop ? ((d / 5.6 + b.ph) % 1) * 6.283 : d * (isSheep(m.kind) ? 2.6 : 1.9) + b.ph, lift = go * (hop ? Math.max(0, Math.sin(gait)) * 0.85 : Math.abs(Math.sin(gait)) * 0.13);
    const graze = (1 - alert) * (1 - look), pitch = hop ? 0.95 * graze * (1 - go) + 0.62 * go + go * Math.cos(gait) * 0.16 : go * Math.sin(gait) * 0.09, nod = h.q.down * graze + (hop ? -0.4 * go : go * (0.12 + Math.sin(gait + 0.8) * 0.1));
    const y = land(v, w, x, z) + lift, cy = Math.cos(rot), sy = Math.sin(rot), cp = Math.cos(pitch), sp = Math.sin(pitch), i = h.n++;
    h.body.set(i, x, y + h.q.hip * s, z, rot, s, pitch, 0, 2, 0, b.size % 1);
    const [ny, nz] = h.q.neck, hy = ny * cp - nz * sp, hz = ny * sp + nz * cp; h.head.set(i, x + sy * hz * s, y + (h.q.hip + hy) * s, z + cy * hz * s, rot, s, pitch + nod, 0, 2, 0, b.size % 1);
    h.q.legs.forEach(([lx, lz], j) => { for (const k of [1, -1]) { const sw = hop ? go * (Math.sin(gait) * 0.75 + 0.1) : go * Math.sin(gait + j * 2.6 + (k > 0 ? 0 : 0.5)) * 0.75 + (stepping ? Math.sin(time * 5 + j * 1.6 + (k > 0 ? 0 : 3.14)) * 0.22 : 0), X = lx * k; h.leg.set(i * h.q.legs.length * 2 + j * 2 + (k > 0 ? 0 : 1), x + (cy * X + sy * lz) * s, y + h.q.hip * s, z + (-sy * X + cy * lz) * s, rot, s, sw, 0, 2, 0, b.size % 1); } });
  }
  return h.n > n0;
}
/** Which way the player may be shown this mob: its true state, still grazing as far as they know, or not at all. */
function known(v: ViewApi, w: World, s: St, m: Mob, i: number): 'true' | 'grazing' | 'none' {
  if (m.t0 < 0 || m.heard) return m.gone >= 0 ? 'none' : 'true';
  // Something came close before a shot was fired. Unless we can see that ground, stock leaving would give an unseen unit away.
  const L = m.lanes[m.lane], d = Math.min(L.len, Math.max(0, w.time - m.t0 - 1) * paceOf(m.kind)), key = 'k' + i;
  if (!v.mem[key] && (v.seeGround(m.x, m.z) || v.seeGround(m.x + L.dx * d, m.z + L.dz * d))) v.mem[key] = true;
  if (v.mem[key]) return m.gone >= 0 ? 'none' : 'true';
  return s.loud < 0 ? 'grazing' : 'none';
}

// ---------------------------------------------------------------- the noises they make
/** A buzzy voice through three throat resonances. */
function voice(sr: number, rnd: () => number, len: number, pitch: (q: number) => number, env: (q: number) => number, form: [number, number, number][], breath: number): Float32Array {
  const n = Math.floor(sr * len), o = new Float32Array(n); let ph = 0; const st = form.map(() => [0, 0]); let pk = 0;
  for (let i = 0; i < n; i++) { const q = i / n; ph = (ph + pitch(q) / sr) % 1; const src = Math.pow(1 - ph, 3) - 0.25 + (rnd() - 0.5) * breath; let y = 0; form.forEach(([f, bw, g], j) => { const R = Math.exp((-Math.PI * bw) / sr), a = 2 * R * Math.cos((6.283 * f) / sr), t = src * (1 - R) + a * st[j][0] - R * R * st[j][1]; st[j][1] = st[j][0]; st[j][0] = t; y += t * g; }); o[i] = y * env(q); pk = Math.max(pk, Math.abs(o[i])); }
  for (let i = 0; i < n; i++) o[i] *= 0.6 / Math.max(1e-6, pk); return o;
}
const swell = (a: number, b: number) => (q: number) => smooth(0, a, q) * (1 - smooth(b, 0.98, q));
export const sounds: Record<string, (sr: number, rnd: () => number) => Float32Array> = {
  x_stock_bleat: (sr, r) => voice(sr, r, 0.85, q => 305 + 40 * Math.sin(q * 2.6) + 16 * Math.sin(q * 46), q => swell(0.08, 0.6)(q) * (0.72 + 0.28 * Math.sin(q * 46)), [[720, 110, 1], [1500, 160, 0.6], [2700, 260, 0.25]], 0.25),
  x_stock_low: (sr, r) => voice(sr, r, 1.7, q => 92 + 62 * smooth(0.05, 0.4, q) - 34 * smooth(0.65, 1, q), swell(0.18, 0.55), [[260, 70, 1], [620, 110, 0.55], [1150, 200, 0.12]], 0.12),
  x_stock_hooves: (sr, r) => { const n = Math.floor(sr * 2.6), o = new Float32Array(n); for (let k = 0; k < 90; k++) { const at = Math.floor(r() * n * 0.88), g = 0.3 + r() * 0.7, f = 55 + r() * 50, len = Math.floor(sr * 0.09); let lp = 0; for (let i = 0; i < len && at + i < n; i++) { const t = i / sr; lp += ((r() - 0.5) - lp) * 0.12; o[at + i] += g * (Math.sin(6.283 * f * t) * 0.7 + lp * 2.2) * Math.min(1, t * 400) * Math.exp(-t * 42); } } let pk = 0; for (let i = 0; i < n; i++) { o[i] *= swell(0.15, 0.4)(i / n); pk = Math.max(pk, Math.abs(o[i])); } for (let i = 0; i < n; i++) o[i] *= 0.6 / Math.max(1e-6, pk); return o; },
};

export const ext: Ext<St> = {
  id: 'stock', name: 'Stock in the paddocks', blurb: 'Sheep, cattle and roos graze early on country maps, then clear out at the first noise.',
  state: w => { const mobs = place(w); return { mobs, left: mobs.length, loud: -1, close: 0 }; },
  sim: {
    second(w, s) {
      if (!s.left) return;
      for (const m of s.mobs) {
        if (m.gone >= 0) continue;
        if (m.t0 >= 0) { if (w.time - m.t0 > runTime(m)) { m.gone = w.time; s.left--; } continue; }
        for (const u of w.list) if (u.state !== 'dead' && u.state !== 'embarked' && u.state !== 'drop' && dist(u.x, u.z, m.x, m.z) < (u.def.cls === 'inf' ? 42 : 65)) { bolt(w, m, u.x, u.z, false); break; }
      }
    },
    on(w, e, s) {
      if (!s.left) return;
      if (e.t === 'shot' || e.t === 'gunfire') { if (s.loud < 0) s.loud = w.time; const u = w.units.get(e.u); if (u) noise(w, s, u.x, u.z, 190); if (e.t === 'shot') noise(w, s, e.tx, e.tz, 130); }
      else if (e.t === 'boom') {
        if (s.loud < 0) s.loud = w.time; noise(w, s, e.x, e.z, 340);
        // Should not happen, but nobody is to see it if it does.
        for (const m of s.mobs) if (m.gone < 0) { const L = m.lanes[m.lane], d = m.t0 < 0 ? 0 : ran(m, m.herd[0], w.time - m.t0); if (dist(e.x, e.z, m.x + L.dx * d, m.z + L.dz * d) < e.r + 16) { m.gone = w.time; s.left--; s.close++; } }
      } else if (e.t === 'ignite') noise(w, s, ((e.c % N) + 0.5) * CELL, (Math.floor(e.c / N) + 0.5) * CELL, 120);
    },
  },
  view: {
    init(v, w, s) {
      const H: Partial<Record<Kind, Herd>> = (v.mem.h = {});
      for (const m of s.mobs) if (!H[m.kind]) { const q = shapeOf(m.kind), n = s.mobs.filter(o => o.kind === m.kind).reduce((a, o) => a + o.herd.length, 0); const h: Herd = (H[m.kind] = { q, body: v.batch(q.body, n, true), head: v.batch(q.head, n, true), leg: v.batch(q.leg, n * q.legs.length * 2, true), n: 0 }); v.root.add(h.body.mesh, h.head.mesh, h.leg.mesh); }
    },
    frame(v, w, s, dt) {
      if (v.mem.done) return; const H = Object.values(v.mem.h) as Herd[], time = Math.max(0, w.time + (v.host.al - 1) * 0.05); let any = false;
      for (const h of H) h.n = 0;
      s.mobs.forEach((m, i) => {
        const k = known(v, w, s, m, i); if (k === 'none') return; any = true; drawMob(v, w, m, v.mem.h[m.kind], time, k === 'true' ? m.t0 : -1);
        if (k === 'true' && m.t0 >= 0 && time - m.t0 > 1.2 && v.every('d' + i, 0.45, dt)) { const L = m.lanes[m.lane], b = m.herd[Math.floor(Math.random() * m.herd.length)], d = ran(m, b, time - m.t0); if (d > 2 && d < L.len) { const x = m.x + b.ox * 0.7 + L.dx * d, z = m.z + b.oz * 0.7 + L.dz * d; v.fx('dust_wheel', x, v.ground(x, z) + 0.1, z, 0.6); } }
      });
      for (const h of H) { const on = h.n > 0; h.body.mesh.visible = h.head.mesh.visible = h.leg.mesh.visible = on; if (on) { h.body.commit(h.n); h.head.commit(h.n); h.leg.commit(h.n * h.q.legs.length * 2); } }
      if (!any && !s.left) v.mem.done = true;
    },
  },
  sound: {
    frame(a, w, s, dt) {
      if (!s.left) return; a.mem.next = (a.mem.next ?? 4) - dt;
      s.mobs.forEach((m, i) => {
        const far = a.far(m.x, m.z); if (far > 130) return;
        if (m.t0 < 0) { if (a.mem.next <= 0 && !isRoo(m.kind) && s.loud < 0) { a.mem.next = 9 + Math.random() * 9; a.play(isSheep(m.kind) ? 'x_stock_bleat' : 'x_stock_low', 0.3, { x: m.x, z: m.z, ref: 22, rate: 0.92 + Math.random() * 0.16 }); } return; }
        if (!a.mem['h' + i] && w.time - m.t0 > 0.7) { a.mem['h' + i] = true; if (w.time - m.t0 < 2.5 && (m.heard || a.team < 0 || w.visibleCell(a.team as 0 | 1, m.x, m.z))) a.play('x_stock_hooves', 0.4, { x: m.x, z: m.z, ref: 25, rate: isRoo(m.kind) ? 0.85 : 1 }); }
      });
    },
  },
  probe: (w, s) => { const t = s.mobs.filter(m => m.t0 >= 0).map(m => m.t0); return { mobs: s.mobs.length, animals: s.mobs.reduce((a, m) => a + m.herd.length, 0), firstBoltSec: t.length ? Math.round(Math.min(...t)) : 0, lastBoltSec: t.length ? Math.round(Math.max(...t)) : 0, fledNoise: s.mobs.filter(m => m.heard).length, gone: s.mobs.filter(m => m.gone >= 0).length, blastsTooClose: s.close }; },
};
