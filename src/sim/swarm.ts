// The drone swarm: what comes out of the container truck. Each drone is a light machine with seconds of battery. It flies its own way out, dives on the first enemy it comes across, or runs flat and falls.
import type { Team } from './core'; import { SIZE, clamp, dist } from './core'; import type { Unit, World } from './world';
export interface Bee { id: number; x: number; y: number; z: number; px: number; py: number; pz: number; /** heading */ a: number; team: Team; owner: number; by: number; /** when the battery goes */ die: number; tgt: number; /** where it came from */ ox: number; oz: number; /** falling at this speed once it is flat */ fall: number; /** sent at somebody: looks at nothing else until it is this close */ out?: boolean; }
export interface Hive { u: number; left: number; next: number; a: number; /** the enemy it was sent at, and how many go straight for it */ tgt: number; first: number; }
/** One press lets them all go. Drones in one load, more for each level the truck has; seconds the roof takes to open; seconds between drones; seconds of battery; how far one sees; how many go for the same target, more for a carrier and more again for a tank; how far out they circle; and what one does to each kind of target. */
export const SWARM = { n: 96, perLevel: 8, open: 1.6, gap: 0.05, battery: 20, see: 74, /** metres to a target they are sent straight at */ send: 230, crowd: 10, leash: 115, speed: 17, dive: 25, inf: 68, light: 92, heavy: 66, air: 70, struct: 28 };
export const bees = (rank: number) => SWARM.n + SWARM.perLevel * rank;
/** How long the truck stands still for one launch. */
export const LAUNCH = SWARM.open + (SWARM.n + 18) * SWARM.gap + 1;

const smoky = (w: World, u: Unit) => w.zones.some(s => s.kind === 'smoke' && dist(u.x, u.z, s.x, s.z) < s.r * 0.85);
const crowd = (t: Unit) => SWARM.crowd * (t.def.cls === 'heavy' ? 2.6 : t.def.cls === 'light' ? 1.6 : 1);
export function launch(w: World, u: Unit, t?: Unit) { w.hives.push({ u: u.id, left: bees(u.rank), next: w.time + SWARM.open, a: w.rng.range(0, 6.283), tgt: t?.id ?? -1, first: t ? crowd(t) : 0 }); }
export function stepSwarm(w: World, dt: number) {
  for (let i = w.hives.length - 1; i >= 0; i--) {
    const h = w.hives[i], u = w.units.get(h.u); if (!u || u.state !== 'active' || h.left <= 0) { if (u && u.state === 'active') u.life = w.time + 6; /* empty: it closes up and goes home, and its place is free */ w.hives.splice(i, 1); continue; } // a truck lost with drones aboard loses them too
    while (h.left > 0 && w.time >= h.next) { h.left--; h.next += SWARM.gap; h.a += 2.399963; const T = w.units.get(h.tgt), go = T && (T.state === 'active' || T.state === 'garrison') ? T : undefined, k = w.rng.range(-3.4, 1.2), x = u.x + Math.sin(u.rot) * k, z = u.z + Math.cos(u.rot) * k, y = u.y + 3.4; w.bees.push({ id: w.beeId++, x, y, z, px: x, py: y, pz: z, a: (go ? Math.atan2(go.x - x, go.z - z) + (h.left % 9 - 4) * 0.16 : h.a) + w.rng.range(-0.15, 0.15), team: u.team, owner: u.owner, by: u.id, die: w.time + SWARM.battery + w.rng.range(-2.5, 2), tgt: go && h.first-- > 0 ? go.id : -1, ox: go?.x ?? u.x, oz: go?.z ?? u.z, out: !!go, fall: 0 }); }
  }
  if (!w.bees.length) return; const on = new Map<number, number>(); for (const b of w.bees) if (b.tgt >= 0 && !b.fall) on.set(b.tgt, (on.get(b.tgt) ?? 0) + 1);
  for (let i = w.bees.length - 1; i >= 0; i--) {
    const b = w.bees[i], g = w.ground(clamp(b.x, 0, SIZE), clamp(b.z, 0, SIZE)); b.px = b.x; b.py = b.y; b.pz = b.z;
    if (b.fall || w.time > b.die) { b.fall += 11 * dt; b.y -= b.fall * dt; b.x += Math.sin(b.a) * 4 * dt; b.z += Math.cos(b.a) * 4 * dt; if (b.y <= g + 0.1) { w.bees.splice(i, 1); w.note({ t: 'bee', x: b.x, y: g, z: b.z, hit: -1 }); } continue; }
    let t = b.tgt >= 0 ? w.units.get(b.tgt) : undefined; if (t && ((t.state !== 'active' && t.state !== 'garrison') || smoky(w, t))) { t = undefined; b.tgt = -1; }
    if (b.out && dist(b.x, b.z, b.ox, b.oz) < 45) b.out = false;
    if (!t && !b.out && (w.tick + b.id) % 5 === 0) { let bd = SWARM.see; for (const q of w.list) { if (q.team === b.team || (q.state !== 'active' && q.state !== 'garrison') || (on.get(q.id) ?? 0) >= crowd(q)) continue; const d = dist(q.x, q.z, b.x, b.z); if (d < bd && !smoky(w, q)) { bd = d; t = q; } } if (t) { b.tgt = t.id; on.set(t.id, (on.get(t.id) ?? 0) + 1); } }
    if (t) {
      const ty = t.y + (t.def.cls === 'air' ? 0.5 : 1.2), dx = t.x - b.x, dz = t.z - b.z, dy = ty - b.y, L = Math.hypot(dx, dy, dz) || 1, s = Math.min(L, SWARM.dive * dt); b.x += (dx / L) * s; b.z += (dz / L) * s; b.y += (dy / L) * s; b.a = Math.atan2(dx, dz);
      if (L < 1.6 + t.def.radius * 0.5) { w.bees.splice(i, 1); const c = t.def.cls; w.note({ t: 'bee', x: b.x, y: b.y, z: b.z, hit: t.id }); w.hurt(t, SWARM[c] * (t.state === 'garrison' ? 0.4 : t.cover === 'trees' ? 0.75 : 1), b.owner, b.by, false, 'drone swarm'); } continue;
    }
    const away = dist(b.x, b.z, b.ox, b.oz); if (away > SWARM.leash) b.a += (b.id % 2 ? 1 : -1) * 1.9 * dt; // far enough: swing round and search the ring
    b.a += (Math.sin(w.time * 1.3 + b.id * 1.7) * 0.5) * dt; const n = Math.sin(b.a), c = Math.cos(b.a), nx = b.x + n * SWARM.speed * dt, nz = b.z + c * SWARM.speed * dt; if (nx < 4 || nz < 4 || nx > SIZE - 4 || nz > SIZE - 4) b.a += Math.PI; else { b.x = nx; b.z = nz; } b.y += clamp(g + 9 + (b.id % 7) * 1.1 - b.y, -7 * dt, 7 * dt);
  }
}
