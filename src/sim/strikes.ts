// The big supports of round 14: fuel-air bomb, deep rod, flying bomb, naval guns, low pass, bushfire, and the Pact's last weapon, the sub-soil strike.
// Each one is a strike with a few scheduled rounds. This file says what is aimed where, what can be shot down on the way in, and what happens on the ground.
import { CELL, N, SIZE, cellOf, clamp, dist, idx, lerp, type Team } from './core';
import { KINDS } from './maps';
import { STRIKE_DMG, SUPPORT, type SupportId } from './units';
import type { Shell, Strike, Unit, World } from './world'; import { drop } from './ghostbat'; import { stagger } from './stagger';

/** The rounds these supports use. The renderer draws them itself and must not treat them as ordinary shells. */
export const OWN: ReadonlySet<string> = new Set(['fuel', 'deep', 'pin', 'cessna', 'sea', 'pass', 'napalm', 'guided']);
/** Seconds the fuel hangs in the air before it lights; seconds from the sub-soil rods going in to the ground letting go; how long a pilotless plane is in sight; how a ship's guns fire: salvos, guns in each, seconds between salvos, metres between the shells of one, and what a shell does. */
export const MIST = 2.4, HEAVE = 3, FLIGHT = 10, NAVAL = { salvos: 10, guns: 3, gap: 2.9, wide: 24, dmg: 980, blast: 18 };
/** The low pass: seconds along the line, half its width, and how long a squad in the open shoots badly after it, and one indoors. */
export const PASS = { secs: 0.9, half: 24, shaken: 8, inside: 3 };
/** The pulse: how far it reaches, seconds enemy machines stay dead, seconds our own do, and seconds the enemy cannot call support. */
export const PULSE = { r: 230, foe: 32, own: 6, mute: 45 };
/** Burning napalm: how much faster it spreads, seconds it keeps that up, and what standing in it costs a second. */
export const WILD = { fast: 3.6, secs: 75, inf: 58, other: 30, cap: 720 };
/** What a sub-soil strike leaves: how wide from the middle to the lip, and how deep, in metres. */
export const PIT = { r: 52, deep: 9 };
const D = STRIKE_DMG;

const ours = (u: Unit, T: Team) => u.team === T;
const up = (u: Unit) => u.state === 'active' || u.state === 'garrison';
/** Enemy air defences that could reach a thing flying over this place. */
export const guards = (w: World, T: Team, x: number, z: number) => w.list.filter(u => !ours(u, T) && up(u) && u.emp <= 0 && !u.holdFire && u.def.weapons.some(q => q.kind === 'sam' && dist(u.x, u.z, x, z) < q.range * 0.8));

/** Which way a strike comes in from: its own side of the map. */
export const inbound = (T: Team) => (T === 0 ? Math.PI : 0);

export function call(w: World, id: SupportId, T: Team, c: number, sid: number, t: number, x: number, z: number, x2: number, z2: number): boolean {
  const st = w.strikes.find(s => s.id === sid)!, r = SUPPORT[id].radius, put = (kind: Shell['kind'], px: number, pz: number, at: number, dmg: number, br: number) => w.shells.push({ x: px, z: pz, t: at, dmg: dmg * D, r: br, kind, owner: c, team: T, warned: false, fx: x, fz: z, strike: sid });
  if (id === 'fuelair') put('fuel', x, z, t, 1900, r);
  else if (id === 'buster') put('pin', x, z, t, 4000, r);
  else if (id === 'subsoil') { put('deep', x, z, t + HEAVE, 5200, r); w.moment(`${w.cmds[c]?.name ?? 'Command'} calls the sub-soil strike`, 5); }
  else if (id === 'cessna') put('cessna', x, z, t, 1750, r);
  else if (id === 'lowpass') put('pass', x, z, t + PASS.secs * 0.5, 0, r);
  else if (id === 'bushfire') { const n = 9; for (let i = 0; i < n; i++) put('napalm', lerp(x, x2, i / (n - 1)) + w.rng.range(-3, 3), lerp(z, z2, i / (n - 1)) + w.rng.range(-3, 3), t + i * 0.12, 190, 10); }
  else if (id === 'seastrike') {
    st.pts = []; for (let i = 0; i < NAVAL.salvos; i++) { // each salvo falls in a ragged line across the direction it was fired from; where, not even the gunners know
      const a = w.rng.range(0, 6.283), q = r * 0.92 * Math.sqrt(w.rng.next()), cx = x + Math.cos(a) * q, cz = z + Math.sin(a) * q, at = t + i * NAVAL.gap + w.rng.range(-0.5, 0.5) * (i ? 1 : 0);
      for (let k = 0; k < NAVAL.guns; k++) { let ox = cx + (k - (NAVAL.guns - 1) / 2) * NAVAL.wide + w.rng.range(-8, 8) - x, oz = cz + w.rng.range(-16, 16) - z; const od = Math.hypot(ox, oz), lim = r - 2; if (od > lim) { ox *= lim / od; oz *= lim / od; } /* none outside the ring the player was shown */ const px = clamp(x + ox, 6, SIZE - 6), pz = clamp(z + oz, 6, SIZE - 6), T1 = at + k * 0.22 + w.rng.range(0, 0.12); st.pts.push({ x: px, z: pz, t: T1, u: -1 }); put('sea', px, pz, T1, NAVAL.dmg, NAVAL.blast); } }
  } else return false;
  return true;
}

/** Once a tick: whatever the other side manages to shoot down. */
export function stepStrikes(w: World) {
  for (const s of w.shells) {
    if (s.kind !== 'cessna') continue; const left = s.t - w.time, st = w.strikes.find(q => q.id === s.strike); if (!st) continue;
    if (s.tried || left > 2.6) continue; s.tried = true;
    const g = guards(w, s.team, s.x, s.z), odds = Math.min(0.8, g.length * 0.38); if (!g.length || !w.rng.chance(odds)) continue;
    const a = inbound(s.team), back = 95; g[0].firedT = w.time; w.note({ t: 'downed', s: s.strike, x: s.x - Math.sin(a) * back, z: s.z - Math.cos(a) * back, kind: s.kind }); st.downed = (st.downed ?? 0) + 1;
    { s.x = clamp(s.x - Math.sin(a) * back, 6, SIZE - 6); s.z = clamp(s.z - Math.cos(a) * back, 6, SIZE - 6); s.dmg *= 0.6; s.t = w.time + 0.7; st.x = s.x; st.z = s.z; }
  }
}

/** A round of this file arrives. */
export function land(w: World, s: Shell): boolean {
  if (!OWN.has(s.kind)) return false; const T = s.team, st = w.strikes.find(q => q.id === s.strike);
  if (s.kind === 'fuel') { // the pressure gets into buildings, trenches and folds of ground alike
    for (const u of [...w.list]) if (u.state === 'garrison') { const d = dist(u.x, u.z, s.x, s.z); if (d < s.r) w.strikeHurt(u, s.dmg * 0.5 * (1 - (d / s.r) * 0.6), s.owner, s.strike, 'fuel-air bomb'); }
    w.explode(s.x, s.z, s.r, s.dmg, s.owner, T, 'fuel', s.strike);
  } else if (s.kind === 'deep') { w.explode(s.x, s.z, s.r, s.dmg, s.owner, T, 'deep', s.strike); w.crater(s.x, s.z, PIT.r, PIT.deep, { owner: s.owner, team: T, st, why: 'underground blast' }); for (const b of w.buildings) if (!b.dead && dist(b.x, b.z, s.x, s.z) < s.r * 0.9) w.hurtBuilding(b, b.max * 1.2, s.owner, T, st, 'underground blast'); }
  else if (s.kind === 'pin') { w.explode(s.x, s.z, s.r, s.dmg, s.owner, T, 'rod', s.strike); for (const b of w.buildings) if (!b.dead && dist(b.x, b.z, s.x, s.z) < s.r * 0.9) w.hurtBuilding(b, b.max * 1.2, s.owner, T, st, 'orbital strike'); }
  else if (s.kind === 'cessna') { w.explode(s.x, s.z, s.r, s.dmg, s.owner, T, 'bomb', s.strike); w.crater(s.x, s.z, 13, 3.2, { owner: s.owner, team: T, st, why: 'air strike' }); } // half a tonne of plastic, flat on the ground: the hole is wider than the plane was
  else if (s.kind === 'sea') { w.explode(s.x, s.z, s.r, s.dmg, s.owner, T, 'arty', s.strike); w.crater(s.x, s.z, 7.5, 2.1); }
  else if (s.kind === 'napalm') napalm(w, s);
  else if (s.kind === 'pass' && st) pass(w, st);
  return true;
}

function pass(w: World, s: Strike) {
  const dx = s.x2 - s.x, dz = s.z2 - s.z, L = Math.hypot(dx, dz) || 1, off = (x: number, z: number) => { const k = clamp(((x - s.x) * dx + (z - s.z) * dz) / (L * L), 0, 1); return dist(x, z, s.x + dx * k, s.z + dz * k); };
  let n = 0; for (const u of w.list) { if (!up(u) || off(u.x, u.z) > PASS.half) continue; const foe = u.team !== s.team; if (!foe && w.rules.friendlyFire <= 0) continue; if (u.def.cls === 'inf') { const k = clamp(((u.x - s.x) * dx + (u.z - s.z) * dz) / (L * L), 0, 1); stagger(w, u, s.x + dx * k, s.z + dz * k); u.sup = 1; u.shaken = Math.max(u.shaken ?? 0, w.time + (u.state === 'garrison' ? PASS.inside : PASS.shaken) * (foe ? 1 : 0.5)); if (foe) { n++; (s.hurtIds ??= []).push(u.id); s.hit++; } } else if (u.def.cls === 'air') { u.sup = Math.min(1, u.sup + 0.6); stagger(w, u); } else if (u.def.cls === 'light') stagger(w, u); }
  for (const b of w.buildings) if (!b.dead && off(b.x, b.z) < PASS.half + 16) w.note({ t: 'bhit', b: b.id }); if (n) w.award(s.owner, n * 5, null, s.x, s.z, 'Squads scattered');
}

function napalm(w: World, s: Shell) {
  w.explode(s.x, s.z, s.r, s.dmg, s.owner, s.team, 'small', s.strike);
  for (let cz = cellOf(s.z - s.r); cz <= cellOf(s.z + s.r); cz++) for (let cx = cellOf(s.x - s.r); cx <= cellOf(s.x + s.r); cx++) { if (cx < 0 || cz < 0 || cx >= N || cz >= N) continue; const c = idx(cx, cz); if (dist((cx + 0.5) * CELL, (cz + 0.5) * CELL, s.x, s.z) > s.r || w.nav.bld[c] >= 0) continue; w.fuel[c] = Math.max(w.fuel[c], 16); w.burnt[c] = 0; w.wild.set(c, { until: w.time + WILD.secs, owner: s.owner, team: s.team, strike: s.strike }); w.ignite(c, true); }
  for (const b of w.buildings) if (!b.dead && dist(b.x, b.z, s.x, s.z) < s.r + 7 && KINDS[b.kind].fuel > 0) b.burn = Math.max(b.burn, 45);
}

/** Once a second: the fire that napalm started runs. It jumps breaks downwind, and its smoke hides whoever is behind it. */
export function runFire(w: World) {
  if (!w.wild.size) return; const wet = 1 - w.rain, ws = Math.hypot(w.wind[0], w.wind[1]) || 1, nx = w.wind[0] / ws, nz = w.wind[1] / ws, lit = [...w.wild].filter(([c]) => w.fire[c] > 0);
  for (const [c, o] of lit) {
    if (w.time > o.until) continue; const x = c % N, z = (c / N) | 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const d = idx(X, Z), al = (dx * nx + dz * nz) / Math.hypot(dx, dz); if (w.nav.bld[d] >= 0) { const b = w.buildings[w.nav.bld[d]]; if (!b.dead && KINDS[b.kind].fuel > 0 && w.rng.chance(0.05 * wet)) b.burn = Math.max(b.burn, 40); continue; } if (w.fuel[d] > 0 && w.fire[d] <= 0 && !w.burnt[d] && w.rng.chance(clamp((0.09 + 0.13 * Math.max(0, al) * Math.min(3, ws)) * WILD.fast * 0.5 * wet, 0, 0.75))) spread(w, d, o); }
    if (w.rng.chance(0.05 * wet)) { const q = w.rng.range(2.5, 6), X = Math.round(x + nx * q + w.rng.range(-1.5, 1.5)), Z = Math.round(z + nz * q + w.rng.range(-1.5, 1.5)); if (X >= 0 && Z >= 0 && X < N && Z < N) spread(w, idx(X, Z), o); }
  }
  if (lit.length && w.tick % 40 < 20) { const [c, o] = lit[w.rng.int(lit.length)]; if (!w.zones.some(q => q.kind === 'smoke' && dist(q.x, q.z, (c % N) * CELL, ((c / N) | 0) * CELL) < 14)) w.zone('smoke', ((c % N) + 0.5) * CELL + nx * 8, (((c / N) | 0) + 0.5) * CELL + nz * 8, 15, 9, o.team, o.owner); }
  for (const [c, o] of w.wild) if (w.time > o.until + 40 || (w.fire[c] <= 0 && w.burnt[c])) w.wild.delete(c);
}
function spread(w: World, c: number, o: { until: number; owner: number; team: Team; strike: number }) { if (w.fuel[c] <= 0 || w.burnt[c] || w.fire[c] > 0 || w.nav.bld[c] >= 0) return; w.wild.set(c, o); w.ignite(c, true); }

/** The Pact's last weapon. Nothing is blown up: engines stop, aircraft fall, drones drop, and the other side's radios go quiet. */
export function pulse(w: World, s: Strike) {
  const T = s.team, R = s.r; w.zone('emp', s.x, s.z, R, 1.5, T, s.owner); let n = 0;
  for (const u of [...w.list]) { if (u.state === 'dead' || u.def.cls === 'inf' && !u.def.beast && !u.def.pact || dist(u.x, u.z, s.x, s.z) > R) continue; const foe = u.team !== T; if (u.def.cls === 'inf') { if (foe) { u.sup = 1; u.shaken = w.time + 5; stagger(w, u); } continue; } if (foe) n++; if (foe && u.def.cls === 'air' && u.lift < 0.5 && !w.mission) { w.strikeHurt(u, 99999, s.owner, s.id, 'electromagnetic pulse'); continue; } if (foe) (s.hurtIds ??= []).includes(u.id) || (s.hurtIds!.push(u.id), s.hit++); u.emp = Math.max(u.emp, w.mission ? (foe ? 16 : 8) : foe ? PULSE.foe : PULSE.own); }
  if (!w.mission) { for (const z of w.zones) if (z.kind === 'drone' && z.team !== T && dist(z.x, z.z, s.x, s.z) < R + z.r) z.t = Math.min(z.t, w.time + 0.2); for (const b of w.bees) if (b.team !== T && dist(b.x, b.z, s.x, s.z) < R) b.die = Math.min(b.die, w.time); drop(w, T, s.x, s.z, R); for (const c of w.cmds) if (c.team !== T) for (const id of Object.keys(SUPPORT) as SupportId[]) c.supCd[id] = Math.max(c.supCd[id] ?? 0, PULSE.mute); if (w.powered) { w.powered = false; w.note({ t: 'power', on: false }); } w.moment('A pulse goes off high over the front. Everything electric stops.', 6); }
  w.award(s.owner, n * 12, null, s.x, s.z, 'Pulse'); w.note({ t: 'boom', x: s.x, y: w.ground(s.x, s.z) + 40, z: s.z, size: 'air', r: 10 });
}
