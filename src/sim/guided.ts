// Fire that moves after it has been called: the Pact's orbital lance, steered by whoever called it, and a gunship's missile salvo, which follows the unit it was fired at. Also the Pact's drop pods and repair swarm.
// The one who called it says where it should go (`steer`); how fast it can get there is settled here. Computer commanders steer by the same rules.
import { DT, SIZE, cellAt, clamp, dist, type Team } from './core';
import { FEARSOME, STRIKE_DMG } from './units';
import { S } from './maps';
import type { Shell, Strike, Unit, World } from './world';

/** The lance: seconds it burns, metres a second it can be dragged, half its width, and what a tenth of a second under it costs. Slower than anything that is already moving away. */
export const LANCE = { secs: 7, speed: 9, r: 8, dmg: 105, gap: 0.1, /** round 25: it goes for the strongest enemy in sight this close to where it is pointed, and lets go of one that gets this far away */ seek: 38, keep: 52, /** metres a second it is laid on in the last second before it burns, so that it opens on that one */ swing: 45 };
/** The salvo: missiles, seconds between them, seconds in the air, how fast they follow, how far out, how far from the unit clicked they look for others, blast radius and weight. */
export const SALVO = { n: 8, gap: 0.36, fly: 2.6, speed: 55, reach: 185, near: 75, r: 9, dmg: 430 };
/** The way out: how much faster a gunship leaves, and for how long after its last missile. */
export const DASH = { k: 1.3, secs: 6 };
/** Pods: how many come down, how far apart, the blast under each, and how long the squads stay. */
export const PODS = { r: 8, dmg: 1250, stay: 100, squads: ['at', 'at'] };
export const steerable = (w: World, s: Strike) => !!s.g && (s.kind === 'skylance' ? w.time < s.t + LANCE.secs : w.shells.some(q => q.strike === s.id));

/** Who each missile is for: the unit clicked first, then round everything else in sight near it, dearest first. What is left over goes back to the unit clicked. */
export function share(w: World, u: Unit, t: Unit): Unit[] {
  const L = [t, ...enemies(w, u.team, t.x, t.z, SALVO.near).filter(e => e !== t && !e.def.fort && !e.def.crew && dist(e.x, e.z, u.x, u.z) < SALVO.reach).sort((a, b) => b.def.cost - a.def.cost || a.id - b.id).slice(0, SALVO.n / 2 - 1)];
  return Array.from({ length: SALVO.n }, (_, k) => L[k < Math.floor(SALVO.n / L.length) * L.length ? k % L.length : 0]);
}
export function salvo(w: World, u: Unit, t: Unit) {
  const { x, z } = t;
  const id = w.addStrike('rocketrun', 'Missile salvo', u.team, u.owner, x, z, x, z, 11, SALVO.fly, u.id), s = w.strikes.find(q => q.id === id)!; s.g = { x, z, ax: x, az: z, tgt: t.id };
  share(w, u, t).forEach((e, k) => w.shells.push({ x: e.x, z: e.z, gx: e.x, gz: e.z, tgt: e.id, t: w.time + SALVO.fly + k * SALVO.gap, dmg: SALVO.dmg * FEARSOME.dmg, r: SALVO.r, kind: 'guided', owner: u.owner, team: u.team, warned: false, fx: u.x, fz: u.z, strike: id }));
  u.dash = w.time + SALVO.n * SALVO.gap + DASH.secs;
}
export const beam = (s: Strike) => { s.g = { x: s.x, z: s.z, ax: s.x, az: s.z }; };
/** Only the lance answers to the mouse. */
export function steer(w: World, c: number, x: number, z: number): boolean { let ok = false; for (const s of w.strikes) if (s.owner === c && s.g && s.kind === 'skylance' && steerable(w, s)) { s.g.ax = clamp(x, 4, SIZE - 4); s.g.az = clamp(z, 4, SIZE - 4); ok = true; } return ok; }

const up = (u: Unit) => u.state === 'active' || u.state === 'garrison';
/** How strong a thing is: what it cost, and how much of it is left. */
const strength = (u: Unit) => u.def.cost * (0.5 + 0.5 * u.hp / u.def.hp);
const enemies = (w: World, T: Team, x: number, z: number, r: number) => w.list.filter(e => e.team !== T && (e.state === 'active' || e.state === 'garrison') && e.def.cls !== 'air' && dist(e.x, e.z, x, z) < r && w.spotted(e, T));
export function stepGuided(w: World) {
  for (const s of w.strikes) {
    const g = s.g; if (!g || !steerable(w, s)) continue; const L = s.kind === 'skylance', u = w.units.get(s.unit);
    if (!L) { const t = w.units.get(g.tgt ?? -1); if (t && t.state !== 'dead' && t.state !== 'embarked' && w.spotted(t, s.team)) { g.ax = t.x; g.az = t.z; } } /* out of sight: on to where it was last seen */
    let ax = g.ax, az = g.az;
    if (L) { /* the strongest first, and on to the next once that is dealt with. The mouse says where to look; a computer commander looks round the beam itself */
      if (!w.cmds[s.owner]?.human && w.time >= s.t) { ax = g.x; az = g.z; } let t = w.units.get(g.tgt ?? -1); if (t && !(up(t) && w.spotted(t, s.team) && dist(t.x, t.z, ax, az) < LANCE.keep)) t = undefined;
      if (!t && w.tick % 4 === s.id % 4) t = enemies(w, s.team, ax, az, LANCE.seek).sort((a, b) => strength(b) - strength(a) || dist(a.x, a.z, ax, az) - dist(b.x, b.z, ax, az) || a.id - b.id)[0];
      g.tgt = t?.id; if (t) { ax = t.x; az = t.z; }
    } if (!L && u) { const d = dist(u.x, u.z, ax, az); if (d > SALVO.reach) { ax = u.x + (ax - u.x) * SALVO.reach / d; az = u.z + (az - u.z) * SALVO.reach / d; } }
    if (!L || w.time >= s.t - 1) { const d = dist(g.x, g.z, ax, az), m = (L ? (w.time < s.t ? LANCE.swing : LANCE.speed) : SALVO.speed) * DT; if (d > m) { g.x += ((ax - g.x) / d) * m; g.z += ((az - g.z) / d) * m; } else { g.x = ax; g.z = az; } s.x = s.x2 = g.x; s.z = s.z2 = g.z; }
    if (L) { if (w.time >= s.t && w.tick % Math.round(LANCE.gap / DT) === 0) w.explode(g.x, g.z, LANCE.r, LANCE.dmg * STRIKE_DMG, s.owner, s.team, 'small', s.id); if (w.time >= s.t && w.tick % 16 === 0) { const c = cellAt(g.x, g.z); if (w.map.surf[c] !== S.WATER && w.nav.bld[c] < 0) { w.fuel[c] = Math.max(w.fuel[c], 14); w.burnt[c] = 0; w.ignite(c); } } /* it leaves small fires where it has been */ continue; }
    const ok = !!u && up(u) && u.emp <= 0;
    for (let i = w.shells.length - 1; i >= 0; i--) { const q = w.shells[i]; if (q.strike !== s.id) continue; const left = q.t - w.time; if (left > SALVO.fly) { if (!ok) w.shells.splice(i, 1); else { q.fx = u!.x; q.fz = u!.z; } } if (left <= 0.25 || q.gx === undefined) continue; /* each follows its own; out of sight, on to where that was last seen */
      const e = w.units.get(q.tgt ?? -1); let bx = q.gx, bz = q.gz!; if (e && e.state !== 'dead' && e.state !== 'embarked' && w.spotted(e, s.team)) { bx = e.x; bz = e.z; } if (u) { const d = dist(u.x, u.z, bx, bz); if (d > SALVO.reach && left > SALVO.fly) { bx = u.x + ((bx - u.x) * SALVO.reach) / d; bz = u.z + ((bz - u.z) * SALVO.reach) / d; } }
      const d = dist(q.gx, q.gz!, bx, bz), m = SALVO.speed * DT, f = d > m ? m / d : 1; q.gx += (bx - q.gx) * f; q.gz! += (bz - q.gz!) * f; const k = (q.t * 7) % 6.283; q.x = q.gx + Math.sin(k) * 1.4; q.z = q.gz! + Math.cos(k) * 1.4; }
  }
}
export function landGuided(w: World, s: Shell): boolean { if (s.kind !== 'guided') return false; w.explode(s.x, s.z, s.r, s.dmg, s.owner, s.team, 'shell', s.strike, false, w.strikes.find(q => q.id === s.strike)?.unit ?? -1); return true; }
/** Where each pod of a drop comes down. Told by the strike alone, so the picture and the rules agree. */
export const podAt = (s: { id: number; x: number; z: number }, i: number): [number, number] => { const a = s.id * 1.7 + i * Math.PI; return [clamp(s.x + Math.sin(a) * 9, 8, SIZE - 8), clamp(s.z + Math.cos(a) * 9, 8, SIZE - 8)]; };
/** The walking tank comes down in one great pod, crushes what is under it and gets up. */
export const GOLEM = { r: 9, dmg: 1500 };
export function golem(w: World, s: Strike) { w.explode(s.x, s.z, GOLEM.r, GOLEM.dmg * STRIKE_DMG, s.owner, s.team, 'shell', s.id); w.crater(s.x, s.z, 5, 1); const p = w.nav.nearest(1, s.x, s.z, 24); if (p) { const u = w.spawn('walker', s.team, s.owner, p[0], p[1], { free: true }); u.post = false; } }
/** The pods hit: whatever is under them is crushed, and the squads are out before the dust is. */
export function pods(w: World, s: Strike) {
  PODS.squads.forEach((id, i) => { const [x, z] = podAt(s, i); w.explode(x, z, PODS.r, PODS.dmg * STRIKE_DMG, s.owner, s.team, 'shell', s.id); const p = w.nav.nearest(0, x, z, 14); if (p) { const u = w.spawn(id, s.team, s.owner, p[0], p[1], { free: true, life: w.time + PODS.stay }); u.post = false; } });
}
