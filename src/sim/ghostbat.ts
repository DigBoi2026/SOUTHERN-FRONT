// Australia's last weapon: three MQ-28 Ghost Bats in one tight wing. They come in fast from our own edge, drop to the ground in front of the place that was clicked,
// let everything go in under two seconds, and are gone over the far side. One pass, no second look. Air defence is the answer to them; smoke, houses and trees are the shelter.
import type { Team } from './core'; import { SIZE, clamp, dist } from './core'; import type { Strike, Unit, World } from './world';
export interface Bat { id: number; x: number; y: number; z: number; px: number; py: number; pz: number; /** heading, bank and climb */ a: number; b: number; vy: number; team: Team; owner: number; strike: number; slot: number; /** the line it is flying, and which way that goes: 1 is north to south */ lane: number; pass: number; dir: 1 | -1; /** the spot the wing was sent to */ tx: number; tz: number; /** missiles left, and when the next may go */ ammo: number; next: number; /** falling, and how fast */ fall: number; }
export interface Dart { id: number; x: number; y: number; z: number; px: number; py: number; pz: number; tgt: number; /** last place it knew of */ tx: number; ty: number; tz: number; team: Team; owner: number; strike: number; die: number; blind: boolean; }
/** Jets in the wing; metres between them, and how far the outer two hang back; missiles each; seconds between shots; metres a second for the jet and its missile; how far ahead it fires; how far from the mark it looks for targets; how close it must be to see for itself; how high it comes in, how low it goes, and how high it leaves; how far short of the mark the dive starts and is over; how far past the edge it is gone; what one missile does; seconds an air defence needs between shots, its odds, and how much further than usual it reaches: they are only there for a moment, but they are low. */
export const BATS = { n: 3, gap: 34, back: 26, ammo: 6, rearm: 0.24, speed: 270, dart: 430, reach: 430, near: 200, eyes: 260, high: 130, low: 17, off: 190, dive: 700, flat: 330, out: 240, inf: 130, light: 560, heavy: 760, air: 520, struct: 350, /** a vehicle with a radar, then a squad with a tube */ aaGap: [1.6, 4], aaOdds: [0.42, 0.14], aaReach: [1.7, 1.2] };
/** The circle they hunt in. */
export const WING = BATS.near;

const up = (u: Unit) => u.state === 'active' || u.state === 'garrison';
const smoky = (w: World, u: Unit) => w.zones.some(s => s.kind === 'smoke' && s.t > w.time && dist(u.x, u.z, s.x, s.z) < s.r * 0.85);
const edge = (v: number) => clamp(v, 1, SIZE - 1);
/** Dearer things first; armour before foot. */
const worth = (u: Unit) => u.def.cost * (u.def.cls === 'inf' ? 0.35 : u.state === 'garrison' ? 0.5 : 1);

/** Height over the ground it wants, by how far it still has to go to the mark: high, a hard dive, flat along the ground, and up and out. */
export function height(left: number): number {
  const s = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); }; return left > 0 ? BATS.low + (BATS.high - BATS.low) * s((left - BATS.flat) / (BATS.dive - BATS.flat)) : BATS.low + (BATS.off - BATS.low) * s((-left - 40) / 620);
}
/** They come in together over our own edge, the leader a little ahead. */
export function arrive(w: World, s: Strike) {
  const dir: 1 | -1 = s.team === 0 ? -1 : 1; for (let i = 0; i < BATS.n; i++) { const side = i - (BATS.n - 1) / 2, x = clamp(s.x, BATS.gap + 10, SIZE - BATS.gap - 10) + side * BATS.gap, z = (dir < 0 ? SIZE + 200 : -200) - dir * Math.abs(side) * BATS.back, y = w.ground(edge(x), edge(z)) + BATS.high; w.bats.push({ id: w.beeId++, x, y, z, px: x, py: y, pz: z, a: dir > 0 ? 0 : Math.PI, b: 0, vy: 0, team: s.team, owner: s.owner, strike: s.id, slot: i, lane: x, pass: 0, dir, tx: s.x, tz: s.z, ammo: BATS.ammo, next: 0, fall: 0 }); }
  w.moment(`${w.cmds[s.owner]?.name ?? 'Command'} sends in the Ghost Bats`, 5); w.radio('bats_in', s.owner, s.team, undefined, 1);
}

export function stepBats(w: World, dt: number) {
  darts(w, dt); if (!w.bats.length) { if (w.batAA.size) w.batAA.clear(); return; }
  defend(w); const on = new Map<number, number>(); for (const d of w.darts) on.set(d.tgt, (on.get(d.tgt) ?? 0) + 1); const V = BATS.speed;
  for (let i = w.bats.length - 1; i >= 0; i--) {
    const b = w.bats[i], g = w.ground(edge(b.x), edge(b.z)); b.px = b.x; b.py = b.y; b.pz = b.z;
    if (b.fall) { b.fall += 13 * dt; b.y -= b.fall * dt; b.b += 2.6 * dt; b.x += Math.sin(b.a) * V * 0.7 * dt; b.z += Math.cos(b.a) * V * 0.7 * dt; if (b.y <= g + 0.5) { w.bats.splice(i, 1); w.note({ t: 'boom', x: b.x, y: g, z: b.z, size: 'vehicle', r: 6 }); } continue; }
    if (!w.strikes.some(q => q.id === b.strike) || (b.dir > 0 ? b.z - SIZE : -b.z) > BATS.out) { w.bats.splice(i, 1); continue; }
    b.z += b.dir * V * dt; const left = (b.tz - b.z) * b.dir; let hi = -1e9; for (const m of [0, 40, 80, 130, 190]) hi = Math.max(hi, w.ground(edge(b.x), edge(b.z + b.dir * m)));
    b.vy += (clamp((hi + height(left) - b.y) * 5, -120, 130) - b.vy) * Math.min(1, dt * 7); b.y = Math.max(b.y + b.vy * dt, g + 9); /* the outer two lean out as they pull up */ const lean = left < -60 && left > -700 ? (b.slot - (BATS.n - 1) / 2) * 0.75 : 0; b.b += (lean - b.b) * Math.min(1, dt * 3);
    const was = (b.tz - b.pz) * b.dir; if (was >= 0 && left < 0) w.note({ t: 'flyby', x: b.x, z: b.z, d: b.dir }); if (was >= -520 && left < -520 && !w.bats.some(q => q !== b && !q.fall && q.strike === b.strike && (q.tz - q.z) * q.dir > left)) w.radio('bats_out', b.owner, b.team, undefined, 1);
    if (b.ammo <= 0 || w.time < b.next || left < -30 || left > BATS.reach + BATS.near || b.y - g > 75) continue;
    let t: Unit | undefined, best = 0; for (const u of w.list) { if (u.team === b.team || !fair(w, b, u)) continue; const v = worth(u) / (1 + (on.get(u.id) ?? 0) * 1.6); if (v > best) { best = v; t = u; } } if (!t) continue;
    b.ammo--; b.next = w.time + BATS.rearm * w.rng.range(0.85, 1.25); on.set(t.id, (on.get(t.id) ?? 0) + 1); w.darts.push({ id: w.beeId++, x: b.x, y: b.y - 1, z: b.z, px: b.x, py: b.y - 1, pz: b.z, tgt: t.id, tx: t.x, ty: t.y + 1, tz: t.z, team: b.team, owner: b.owner, strike: b.strike, die: w.time + 4, blind: false }); w.note({ t: 'dart', x: b.x, y: b.y - 1, z: b.z, tx: t.x, tz: t.z });
  }
}
/** Something a jet can fire at: ahead of it, near the mark, seen by somebody, and not under smoke. */
function fair(w: World, b: Bat, u: Unit) { if (!up(u) || u.def.fort || dist(u.x, u.z, b.tx, b.tz) > BATS.near) return false; const ahead = (u.z - b.z) * b.dir; if (ahead < 25 || ahead > BATS.reach) return false; return (w.spotted(u, b.team) || (u.state === 'active' && u.cover === 'open' && dist(u.x, u.z, b.x, b.z) < BATS.eyes)) && !smoky(w, u); }

/** Every working enemy air defence in range takes one shot at a time. */
function defend(w: World) {
  if (w.tick % 10) return; for (const u of w.list) {
    if (!up(u) || u.emp > 0 || u.holdFire || (w.batAA.get(u.id) ?? 0) > w.time) continue; const q = u.def.weapons.find(k => k.kind === 'sam'); if (!q) continue; const foot = u.def.cls === 'inf' ? 1 : 0; let t: Bat | undefined, bd = q.range * BATS.aaReach[foot]; for (const b of w.bats) { if (b.team === u.team || b.fall) continue; const d = dist(b.x, b.z, u.x, u.z); if (d < bd) { bd = d; t = b; } } if (!t) continue;
    if (!w.batAA.has(u.id)) { w.batAA.set(u.id, w.time + w.rng.range(0.4, 1.3)); continue; } // it has to find them first
    w.batAA.set(u.id, w.time + BATS.aaGap[foot] * w.rng.range(0.85, 1.2)); u.firedT = w.time; const hit = w.rng.chance(BATS.aaOdds[foot]); w.note({ t: 'batshot', u: u.id, x: t.x, y: t.y, z: t.z, hit }); if (!hit) continue; t.fall = 1; const st = w.strikes.find(k => k.id === t!.strike); if (st) st.downed = (st.downed ?? 0) + 1; w.radio('bats_lost', t.owner, t.team, undefined, 8); w.award(u.owner, 30, null, t.x, t.z, 'Ghost Bat shot down');
  }
}
/** Missiles follow what they were fired at. Smoke between fire and impact makes them go for the last place they knew. */
function darts(w: World, dt: number) {
  for (let i = w.darts.length - 1; i >= 0; i--) {
    const d = w.darts[i], u = w.units.get(d.tgt); d.px = d.x; d.py = d.y; d.pz = d.z; if (!d.blind && u && u.state !== 'dead') { if (smoky(w, u)) d.blind = true; else { d.tx = u.x; d.ty = u.y + 1; d.tz = u.z; } } else d.blind = true;
    const dx = d.tx - d.x, dy = d.ty - d.y, dz = d.tz - d.z, L = Math.hypot(dx, dy, dz) || 1, s = BATS.dart * dt; if (L > s && w.time < d.die) { d.x += dx / L * s; d.y += dy / L * s; d.z += dz / L * s; continue; }
    w.darts.splice(i, 1); w.note({ t: 'boom', x: d.tx, y: d.ty, z: d.tz, size: u?.def.cls === 'air' && !d.blind ? 'air' : 'shell', r: 5 }); if (d.blind || !u || !up(u) && u.state !== 'disabled') { w.crater(d.tx, d.tz, 1.8, 0.5); continue; }
    w.strikeHurt(u, BATS[u.def.cls] * (u.state === 'garrison' ? 0.4 : u.cover === 'trees' ? 0.7 : 1), d.owner, d.strike, 'Ghost Bat'); if (!up(u)) w.radio('bats_kill', d.owner, d.team, undefined, 3.5);
  }
}
/** What is still up, for one strike. */
export const flying = (w: World, strike: number) => w.bats.some(b => b.strike === strike) || w.darts.some(d => d.strike === strike);
/** The Pact's pulse reaches the sky too. */
export function drop(w: World, T: Team, x: number, z: number, r: number) { for (const b of w.bats) if (b.team !== T && !b.fall && dist(b.x, b.z, x, z) < r) { b.fall = 1; const s = w.strikes.find(q => q.id === b.strike); if (s) s.downed = (s.downed ?? 0) + 1; } }
