// Fire that moves after it has been called: the Pact's orbital lance, steered by whoever called it, and a gunship's missile salvo, which follows the unit it was fired at. Also the Pact's drop pods and repair swarm.
// The one who called it says where it should go (`steer`); how fast it can get there is settled here. Computer commanders steer by the same rules.
import { DT, SIZE, cellAt, clamp, dist, type Team } from './core';
import { FEARSOME, STRIKE_DMG } from './units';
import { S } from './maps';
import type { Shell, Strike, Unit, World } from './world';

/** The lance: seconds it burns, metres a second it can be dragged, half its width, and what a tenth of a second under it costs. Slower than anything that is already moving away. */
export const LANCE = { secs: 7, speed: 9, r: 8, dmg: 105, gap: 0.1 };
/** The salvo: missiles, seconds between them, seconds in the air, how fast they follow, how far out, blast radius and weight. */
export const SALVO = { n: 6, gap: 0.55, fly: 2.6, speed: 55, reach: 185, r: 9, dmg: 555 };
/** Pods: how many come down, how far apart, the blast under each, and how long the squads stay. */
export const PODS = { r: 8, dmg: 1250, stay: 100, squads: ['at', 'at'] };
export const steerable = (w: World, s: Strike) => !!s.g && (s.kind === 'skylance' ? w.time < s.t + LANCE.secs : w.shells.some(q => q.strike === s.id));

export function salvo(w: World, u: Unit, t: Unit) {
  const { x, z } = t;
  const id = w.addStrike('rocketrun', 'Missile salvo', u.team, u.owner, x, z, x, z, 11, SALVO.fly, u.id), s = w.strikes.find(q => q.id === id)!; s.g = { x, z, ax: x, az: z, tgt: t.id };
  for (let k = 0; k < SALVO.n; k++) w.shells.push({ x, z, t: w.time + SALVO.fly + k * SALVO.gap, dmg: SALVO.dmg * FEARSOME.dmg, r: SALVO.r, kind: 'guided', owner: u.owner, team: u.team, warned: false, fx: u.x, fz: u.z, strike: id });
}
export const beam = (s: Strike) => { s.g = { x: s.x, z: s.z, ax: s.x, az: s.z }; };
/** Only the lance answers to the mouse. */
export function steer(w: World, c: number, x: number, z: number): boolean { let ok = false; for (const s of w.strikes) if (s.owner === c && s.g && s.kind === 'skylance' && steerable(w, s)) { s.g.ax = clamp(x, 4, SIZE - 4); s.g.az = clamp(z, 4, SIZE - 4); ok = true; } return ok; }

const enemies = (w: World, T: Team, x: number, z: number, r: number) => w.list.filter(e => e.team !== T && (e.state === 'active' || e.state === 'garrison') && e.def.cls !== 'air' && dist(e.x, e.z, x, z) < r && w.spotted(e, T));
export function stepGuided(w: World) {
  for (const s of w.strikes) {
    const g = s.g; if (!g || !steerable(w, s)) continue; const L = s.kind === 'skylance', u = w.units.get(s.unit);
    if (!L) { const t = w.units.get(g.tgt ?? -1); if (t && t.state !== 'dead' && t.state !== 'embarked' && w.spotted(t, s.team)) { g.ax = t.x; g.az = t.z; } } /* out of sight: on to where it was last seen */
    else if (!w.cmds[s.owner]?.human && w.tick % 8 === s.id % 8) { const e = enemies(w, s.team, g.x, g.z, 40).sort((a, b) => b.def.cost / (12 + dist(b.x, b.z, g.x, g.z)) - a.def.cost / (12 + dist(a.x, a.z, g.x, g.z)))[0]; if (e) { g.ax = e.x; g.az = e.z; } }
    let ax = g.ax, az = g.az; if (!L && u) { const d = dist(u.x, u.z, ax, az); if (d > SALVO.reach) { ax = u.x + (ax - u.x) * SALVO.reach / d; az = u.z + (az - u.z) * SALVO.reach / d; } }
    if (!L || w.time >= s.t - 1) { const d = dist(g.x, g.z, ax, az), m = (L ? LANCE.speed : SALVO.speed) * DT; if (d > m) { g.x += ((ax - g.x) / d) * m; g.z += ((az - g.z) / d) * m; } else { g.x = ax; g.z = az; } s.x = s.x2 = g.x; s.z = s.z2 = g.z; }
    if (L) { if (w.time >= s.t && w.tick % Math.round(LANCE.gap / DT) === 0) w.explode(g.x, g.z, LANCE.r, LANCE.dmg * STRIKE_DMG, s.owner, s.team, 'small', s.id); if (w.time >= s.t && w.tick % 16 === 0) { const c = cellAt(g.x, g.z); if (w.map.surf[c] !== S.WATER && w.nav.bld[c] < 0) { w.fuel[c] = Math.max(w.fuel[c], 14); w.burnt[c] = 0; w.ignite(c); } } /* it leaves small fires where it has been */ continue; }
    const up = !!u && (u.state === 'active' || u.state === 'garrison') && u.emp <= 0;
    for (let i = w.shells.length - 1; i >= 0; i--) { const q = w.shells[i]; if (q.strike !== s.id) continue; const left = q.t - w.time; if (left > SALVO.fly) { if (!up) w.shells.splice(i, 1); else { q.fx = u!.x; q.fz = u!.z; } } if (left > 0.25) { const k = i * 2.4; q.x = g.x + Math.sin(k) * 1.6; q.z = g.z + Math.cos(k) * 1.6; } }
  }
}
export function landGuided(w: World, s: Shell): boolean { if (s.kind !== 'guided') return false; w.explode(s.x, s.z, s.r, s.dmg, s.owner, s.team, 'shell', s.strike, false, w.strikes.find(q => q.id === s.strike)?.unit ?? -1); return true; }
/** Where each pod of a drop comes down. Told by the strike alone, so the picture and the rules agree. */
export const podAt = (s: { id: number; x: number; z: number }, i: number): [number, number] => { const a = s.id * 1.7 + i * Math.PI; return [clamp(s.x + Math.sin(a) * 9, 8, SIZE - 8), clamp(s.z + Math.cos(a) * 9, 8, SIZE - 8)]; };
/** The pods hit: whatever is under them is crushed, and the squads are out before the dust is. */
export function pods(w: World, s: Strike) {
  PODS.squads.forEach((id, i) => { const [x, z] = podAt(s, i); w.explode(x, z, PODS.r, PODS.dmg * STRIKE_DMG, s.owner, s.team, 'shell', s.id); const p = w.nav.nearest(0, x, z, 14); if (p) { const u = w.spawn(id, s.team, s.owner, p[0], p[1], { free: true, life: w.time + PODS.stay }); u.post = false; } });
}
