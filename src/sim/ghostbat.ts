// Australia's last weapon: three MQ-28 Ghost Bats side by side, flat out across the whole map: up, back, and up again.
// They do not circle. Each one flies a straight lane and picks off the dearest enemies ahead of it. Air defence is the answer to them; smoke, houses and trees are the shelter.
import type { Team } from './core'; import { SIZE, clamp, dist, wrap } from './core'; import type { Strike, Unit, World } from './world';
export interface Bat { id: number; x: number; y: number; z: number; px: number; py: number; pz: number; /** heading, bank and climb */ a: number; b: number; vy: number; team: Team; owner: number; strike: number; slot: number; /** the lane it is flying, which pass it is on, and which way that goes: 1 is north to south */ lane: number; pass: number; dir: 1 | -1; /** missiles left for this pass, and when the next may go */ ammo: number; next: number; /** falling, and how fast */ fall: number; }
export interface Dart { id: number; x: number; y: number; z: number; px: number; py: number; pz: number; tgt: number; /** last place it knew of */ tx: number; ty: number; tz: number; team: Team; owner: number; strike: number; die: number; blind: boolean; }
/** Jets abreast; metres between their lanes; passes; missiles each has for a pass; seconds between shots; metres a second for the jet and its missile; how far ahead and how far to the side it fires; how close it must be to see for itself; how high it flies; how far past the edge it turns; what one missile does; seconds an air defence needs between shots, its odds, and how much further than usual it reaches: they fly high and straight, but they are gone in seconds. */
export const BATS = { n: 3, gap: 250, passes: 3, ammo: 4, rearm: 0.6, speed: 150, dart: 300, reach: 330, side: 165, eyes: 210, high: 48, out: 240, inf: 130, light: 560, heavy: 760, air: 520, struct: 350, /** a vehicle with a radar, then a squad with a tube */ aaGap: [2.2, 5], aaOdds: [0.34, 0.1], aaReach: [1.5, 1.1] };

const up = (u: Unit) => u.state === 'active' || u.state === 'garrison';
const smoky = (w: World, u: Unit) => w.zones.some(s => s.kind === 'smoke' && s.t > w.time && dist(u.x, u.z, s.x, s.z) < s.r * 0.85);
const edge = (v: number) => clamp(v, 1, SIZE - 1);
/** Dearer things first; armour before foot. */
const worth = (u: Unit) => u.def.cost * (u.def.cls === 'inf' ? 0.35 : u.state === 'garrison' ? 0.5 : 1);

/** Where the middle lane runs for a click at x: the outer two always stay on the map. */
export const lanes = (x: number) => { const m = clamp(x, Math.min(SIZE / 2, BATS.gap + 60), Math.max(SIZE / 2, SIZE - BATS.gap - 60)); return Array.from({ length: BATS.n }, (_, i) => m + (i - (BATS.n - 1) / 2) * BATS.gap); };
/** They come in side by side over our own edge. */
export function arrive(w: World, s: Strike) {
  const dir: 1 | -1 = s.team === 0 ? -1 : 1; lanes(s.x).forEach((x, i) => { const z = dir < 0 ? SIZE + 200 + (i === 1 ? 0 : 34) : -200 - (i === 1 ? 0 : 34), y = w.ground(edge(x), edge(z)) + BATS.high; w.bats.push({ id: w.beeId++, x, y, z, px: x, py: y, pz: z, a: dir > 0 ? 0 : Math.PI, b: 0, vy: 0, team: s.team, owner: s.owner, strike: s.id, slot: i, lane: x, pass: 0, dir, ammo: BATS.ammo, next: 0, fall: 0 }); });
  w.moment(`${w.cmds[s.owner]?.name ?? 'Command'} sends in the Ghost Bats`, 5);
}

export function stepBats(w: World, dt: number) {
  darts(w, dt); if (!w.bats.length) { if (w.batAA.size) w.batAA.clear(); return; }
  defend(w); const on = new Map<number, number>(); for (const d of w.darts) on.set(d.tgt, (on.get(d.tgt) ?? 0) + 1); const V = BATS.speed;
  for (let i = w.bats.length - 1; i >= 0; i--) {
    const b = w.bats[i], g = w.ground(edge(b.x), edge(b.z)); b.px = b.x; b.py = b.y; b.pz = b.z;
    if (b.fall) { b.fall += 13 * dt; b.y -= b.fall * dt; b.b += 2.6 * dt; b.x += Math.sin(b.a) * V * 0.7 * dt; b.z += Math.cos(b.a) * V * 0.7 * dt; if (b.y <= g + 0.5) { w.bats.splice(i, 1); w.note({ t: 'boom', x: b.x, y: g, z: b.z, size: 'vehicle', r: 6 }); } continue; }
    if (!w.strikes.some(q => q.id === b.strike)) { w.bats.splice(i, 1); continue; }
    const past = b.dir > 0 ? b.z - SIZE : -b.z; if (past > BATS.out) { if (++b.pass >= BATS.passes) { w.bats.splice(i, 1); continue; } b.dir = b.dir > 0 ? -1 : 1; b.ammo = BATS.ammo; b.lane = edge(b.lane + (b.pass === 1 ? 1 : -1) * BATS.gap * 0.5); /* the way back covers the ground between the lanes */ }
    // straight down the lane, easing onto it from the turn
    const base = b.dir > 0 ? 0 : Math.PI, want = base + clamp((b.lane - b.x) / 260, -0.6, 0.6) * b.dir, turn = clamp(wrap(want - b.a) * 2.4, -1.05, 1.05); b.a = wrap(b.a + turn * dt); b.b += (clamp(turn * 1.15, -1.2, 1.2) - b.b) * Math.min(1, dt * 4); b.x += Math.sin(b.a) * V * dt; b.z += Math.cos(b.a) * V * dt;
    let hi = -1e9; for (const m of [0, 70, 140, 220]) hi = Math.max(hi, w.ground(edge(b.x + Math.sin(b.a) * m), edge(b.z + Math.cos(b.a) * m))); b.vy += (clamp((hi + BATS.high - b.y) * 0.9, -22, 26) - b.vy) * Math.min(1, dt * 2.2); b.y += b.vy * dt;
    const was = b.pz * b.dir, now = b.z * b.dir, from = b.dir > 0 ? 0 : -SIZE; if (was < from && now >= from) w.note({ t: 'flyby', x: b.x, z: b.z, d: b.dir });
    if (b.ammo <= 0 || w.time < b.next || b.z < -60 || b.z > SIZE + 60 || Math.abs(wrap(base - b.a)) > 0.5) continue;
    let t: Unit | undefined, best = 0; for (const u of w.list) { if (u.team === b.team || !fair(w, b, u)) continue; const v = worth(u) / (1 + (on.get(u.id) ?? 0) * 1.6); if (v > best) { best = v; t = u; } } if (!t) continue;
    b.ammo--; b.next = w.time + BATS.rearm * w.rng.range(0.9, 1.3); on.set(t.id, (on.get(t.id) ?? 0) + 1); w.darts.push({ id: w.beeId++, x: b.x, y: b.y - 1, z: b.z, px: b.x, py: b.y - 1, pz: b.z, tgt: t.id, tx: t.x, ty: t.y + 1, tz: t.z, team: b.team, owner: b.owner, strike: b.strike, die: w.time + 6, blind: false }); w.note({ t: 'dart', x: b.x, y: b.y - 1, z: b.z, tx: t.x, tz: t.z });
  }
}
/** Something a jet can fire at: ahead of it, not far to the side, seen by somebody, and not under smoke. */
function fair(w: World, b: Bat, u: Unit) { if (!up(u) || u.def.fort) return false; const ahead = (u.z - b.z) * b.dir; if (ahead < 40 || ahead > BATS.reach || Math.abs(u.x - b.x) > BATS.side) return false; return (w.spotted(u, b.team) || (u.state === 'active' && u.cover === 'open' && dist(u.x, u.z, b.x, b.z) < BATS.eyes)) && !smoky(w, u); }

/** Every working enemy air defence in range takes one shot at a time. */
function defend(w: World) {
  if (w.tick % 10) return; for (const u of w.list) {
    if (!up(u) || u.emp > 0 || u.holdFire || (w.batAA.get(u.id) ?? 0) > w.time) continue; const q = u.def.weapons.find(k => k.kind === 'sam'); if (!q) continue; const foot = u.def.cls === 'inf' ? 1 : 0; let t: Bat | undefined, bd = q.range * BATS.aaReach[foot]; for (const b of w.bats) { if (b.team === u.team || b.fall) continue; const d = dist(b.x, b.z, u.x, u.z); if (d < bd) { bd = d; t = b; } } if (!t) continue;
    if (!w.batAA.has(u.id)) { w.batAA.set(u.id, w.time + w.rng.range(0.4, 1.3)); continue; } // it has to find them first
    w.batAA.set(u.id, w.time + BATS.aaGap[foot] * w.rng.range(0.85, 1.2)); u.firedT = w.time; const hit = w.rng.chance(BATS.aaOdds[foot]); w.note({ t: 'batshot', u: u.id, x: t.x, y: t.y, z: t.z, hit }); if (!hit) continue; t.fall = 1; const st = w.strikes.find(k => k.id === t!.strike); if (st) st.downed = (st.downed ?? 0) + 1; w.award(u.owner, 30, null, t.x, t.z, 'Ghost Bat shot down');
  }
}
/** Missiles follow what they were fired at. Smoke between fire and impact makes them go for the last place they knew. */
function darts(w: World, dt: number) {
  for (let i = w.darts.length - 1; i >= 0; i--) {
    const d = w.darts[i], u = w.units.get(d.tgt); d.px = d.x; d.py = d.y; d.pz = d.z; if (!d.blind && u && u.state !== 'dead') { if (smoky(w, u)) d.blind = true; else { d.tx = u.x; d.ty = u.y + 1; d.tz = u.z; } } else d.blind = true;
    const dx = d.tx - d.x, dy = d.ty - d.y, dz = d.tz - d.z, L = Math.hypot(dx, dy, dz) || 1, s = BATS.dart * dt; if (L > s && w.time < d.die) { d.x += dx / L * s; d.y += dy / L * s; d.z += dz / L * s; continue; }
    w.darts.splice(i, 1); w.note({ t: 'boom', x: d.tx, y: d.ty, z: d.tz, size: u?.def.cls === 'air' && !d.blind ? 'air' : 'shell', r: 5 }); if (d.blind || !u || !up(u) && u.state !== 'disabled') { w.crater(d.tx, d.tz, 1.8, 0.5); continue; }
    w.strikeHurt(u, BATS[u.def.cls] * (u.state === 'garrison' ? 0.4 : u.cover === 'trees' ? 0.7 : 1), d.owner, d.strike, 'Ghost Bat');
  }
}
/** What is still up, for one strike. */
export const flying = (w: World, strike: number) => w.bats.some(b => b.strike === strike) || w.darts.some(d => d.strike === strike);
/** The Pact's pulse reaches the sky too. */
export function drop(w: World, T: Team, x: number, z: number, r: number) { for (const b of w.bats) if (b.team !== T && !b.fall && dist(b.x, b.z, x, z) < r) { b.fall = 1; const s = w.strikes.find(q => q.id === b.strike); if (s) s.downed = (s.downed ?? 0) + 1; } }
