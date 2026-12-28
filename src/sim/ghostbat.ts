// Australia's last weapon: a wing of MQ-28 Ghost Bats. Twelve uncrewed jets come in from the south, hold the sky over one part of the front for a while,
// and each one goes for the dearest enemy it can see that nobody else has claimed. Air defence is the answer to them; smoke, houses and trees are the shelter.
import type { Team } from './core'; import { SIZE, clamp, dist, wrap } from './core'; import type { Strike, Unit, World } from './world';
export interface Bat { id: number; x: number; y: number; z: number; px: number; py: number; pz: number; /** heading and bank */ a: number; b: number; team: Team; owner: number; strike: number; slot: number; /** missiles left, when the next may go, and when it has to head home */ ammo: number; next: number; home: number; tgt: number; /** falling, and how fast */ fall: number; }
export interface Dart { id: number; x: number; y: number; z: number; px: number; py: number; pz: number; tgt: number; /** last place it knew of */ tx: number; ty: number; tz: number; team: Team; owner: number; strike: number; die: number; blind: boolean; }
/** Jets in the wing; seconds on station; missiles each; seconds between shots; metres a second for the jet and its missile; how far out it fires and how close it must be to see for itself; how high it flies; what one missile does; seconds an air defence needs between shots, its odds, and how much further than usual it reaches: they fly high and straight. */
export const BATS = { n: 12, stay: 40, ammo: 3, rearm: 9, speed: 62, dart: 95, reach: 150, eyes: 60, high: 46, inf: 130, light: 430, heavy: 520, air: 480, struct: 350, /** a vehicle with a radar, then a squad with a tube */ aaGap: [2.4, 6], aaOdds: [0.7, 0.3], aaReach: [1.35, 1] };

const up = (u: Unit) => u.state === 'active' || u.state === 'garrison';
const smoky = (w: World, u: Unit) => w.zones.some(s => s.kind === 'smoke' && s.t > w.time && dist(u.x, u.z, s.x, s.z) < s.r * 0.85);
const edge = (v: number) => clamp(v, 1, SIZE - 1);
/** Dearer things first; armour before foot. */
const worth = (u: Unit) => u.def.cost * (u.def.cls === 'inf' ? 0.35 : u.state === 'garrison' ? 0.5 : 1);

/** They arrive together, three flights of four, low over our own side. */
export function arrive(w: World, s: Strike) {
  const S = s.team === 0 ? 1 : -1; for (let i = 0; i < BATS.n; i++) { const f = i % 4, k = (i / 4) | 0, x = s.x + (f - 1.5) * 26 + (k - 1) * 70, z = s.z + S * (s.r + 150 + k * 40 + Math.abs(f - 1.5) * 14), y = w.ground(edge(x), edge(z)) + BATS.high + k * 7; w.bats.push({ id: w.beeId++, x, y, z, px: x, py: y, pz: z, a: S > 0 ? Math.PI : 0, b: 0, team: s.team, owner: s.owner, strike: s.id, slot: i, ammo: BATS.ammo, next: w.time + 3 + i * 0.35, home: w.time + BATS.stay + 3 + i * 0.2, tgt: -1, fall: 0 }); }
  w.moment(`${w.cmds[s.owner]?.name ?? 'Command'} sends in the Ghost Bats`, 5);
}

export function stepBats(w: World, dt: number) {
  darts(w, dt); if (!w.bats.length) { if (w.batAA.size) w.batAA.clear(); return; }
  defend(w); const on = new Map<number, number>(); for (const b of w.bats) if (b.tgt >= 0 && !b.fall) on.set(b.tgt, (on.get(b.tgt) ?? 0) + 1); for (const d of w.darts) on.set(d.tgt, (on.get(d.tgt) ?? 0) + 1);
  for (let i = w.bats.length - 1; i >= 0; i--) {
    const b = w.bats[i], st = w.strikes.find(q => q.id === b.strike), g = w.ground(edge(b.x), edge(b.z)); b.px = b.x; b.py = b.y; b.pz = b.z;
    if (b.fall) { b.fall += 13 * dt; b.y -= b.fall * dt; b.b += 2.6 * dt; b.x += Math.sin(b.a) * BATS.speed * 0.8 * dt; b.z += Math.cos(b.a) * BATS.speed * 0.8 * dt; if (b.y <= g + 0.5) { w.bats.splice(i, 1); w.note({ t: 'boom', x: b.x, y: g, z: b.z, size: 'vehicle', r: 6 }); } continue; }
    if (!st) { w.bats.splice(i, 1); continue; }
    let want: number, t: Unit | undefined; const done = w.time > b.home || b.ammo <= 0;
    if (done) { const S = b.team === 0 ? 1 : -1; want = S > 0 ? 0 : Math.PI; if (dist(b.x, b.z, st.x, st.z) > st.r + 320 || b.z < -40 || b.z > SIZE + 40) { w.bats.splice(i, 1); continue; } }
    else {
      t = b.tgt >= 0 ? w.units.get(b.tgt) : undefined; if (t && !fair(w, b, t, st, 40)) { t = undefined; b.tgt = -1; }
      if (!t && w.time > b.next - 2.5 && (w.tick + b.id) % 5 === 0) { let best = 0; for (const u of w.list) { if (u.team === b.team || !fair(w, b, u, st, 0)) continue; const v = worth(u) / (1 + (on.get(u.id) ?? 0) * 1.6) - dist(u.x, u.z, b.x, b.z) * 0.12; if (v > best) { best = v; t = u; } } if (t) { b.tgt = t.id; on.set(t.id, (on.get(t.id) ?? 0) + 1); } }
      if (t) want = Math.atan2(t.x - b.x, t.z - b.z);
      else { const dir = b.slot % 2 ? 1 : -1, r = st.r * (0.45 + (b.slot % 4) * 0.13), a = Math.atan2(b.x - st.x, b.z - st.z), d = dist(b.x, b.z, st.x, st.z); want = a + dir * (Math.PI / 2 + clamp((d - r) / 60, -1, 1) * 0.9); }
      if (t && w.time >= b.next) { const d = dist(t.x, t.z, b.x, b.z); if (d < BATS.reach && Math.abs(wrap(want - b.a)) < 0.45) { b.ammo--; b.next = w.time + BATS.rearm * w.rng.range(0.85, 1.15); b.tgt = -1; w.darts.push({ id: w.beeId++, x: b.x, y: b.y - 1, z: b.z, px: b.x, py: b.y - 1, pz: b.z, tgt: t.id, tx: t.x, ty: t.y + 1, tz: t.z, team: b.team, owner: b.owner, strike: b.strike, die: w.time + 6, blind: false }); w.note({ t: 'dart', x: b.x, y: b.y - 1, z: b.z, tx: t.x, tz: t.z }); } }
    }
    const turn = clamp(wrap(want - b.a) * 2.2, -1.25, 1.25); b.a += turn * dt; b.b += (clamp(turn * 0.95, -1.1, 1.1) - b.b) * Math.min(1, dt * 3.5); b.x += Math.sin(b.a) * BATS.speed * dt; b.z += Math.cos(b.a) * BATS.speed * dt; b.y += clamp(g + BATS.high + (b.slot % 3) * 6 - b.y, -14 * dt, 14 * dt);
  }
}
function fair(w: World, b: Bat, u: Unit, st: Strike, slack: number) { return up(u) && !u.def.fort && dist(u.x, u.z, st.x, st.z) < st.r + slack && (w.spotted(u, b.team) || (u.state === 'active' && u.cover === 'open' && dist(u.x, u.z, b.x, b.z) < BATS.eyes)) && !smoky(w, u); }

/** Every working enemy air defence in range takes one shot at a time. */
function defend(w: World) {
  if (w.tick % 10) return; for (const u of w.list) {
    if (!up(u) || u.emp > 0 || u.holdFire || (w.batAA.get(u.id) ?? 0) > w.time) continue; const q = u.def.weapons.find(k => k.kind === 'sam'); if (!q) continue; const foot = u.def.cls === 'inf' ? 1 : 0; let t: Bat | undefined, bd = q.range * BATS.aaReach[foot]; for (const b of w.bats) { if (b.team === u.team || b.fall) continue; const d = dist(b.x, b.z, u.x, u.z); if (d < bd) { bd = d; t = b; } } if (!t) continue;
    if (!w.batAA.has(u.id)) { w.batAA.set(u.id, w.time + w.rng.range(0.8, 2)); continue; } // it has to find them first
    w.batAA.set(u.id, w.time + BATS.aaGap[foot] * w.rng.range(0.85, 1.2)); u.firedT = w.time; const hit = w.rng.chance(BATS.aaOdds[foot]); w.note({ t: 'batshot', u: u.id, x: t.x, y: t.y, z: t.z, hit }); if (!hit) continue; t.fall = 1; const st = w.strikes.find(k => k.id === t!.strike); if (st) st.downed = (st.downed ?? 0) + 1; w.award(u.owner, 12, null, t.x, t.z, 'Ghost Bat shot down');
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
