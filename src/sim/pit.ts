// The big holes: sub-soil strike, flying bomb, warhead. One bowl of turned earth with a raised, uneven lip and no step anywhere,
// and nothing left standing on ground that went down. Small shell holes stay in World.crater.
import { CELL, N, clamp, dist, noise2 } from './core';
import { extent } from './nav';
import type { Building, Strike, World } from './world';
import type { Team } from './core';

export interface Pit { x: number; z: number; r: number }
export interface By { owner: number; team: Team; st?: Strike; why?: string }
/** From this radius a hole is dug here. How far it reaches, in radii; how high the lip stands, as a share of the depth; how far the ground may drop under a wall before the building goes with it, in metres. */
export const BIG = 10, REACH = 1.5, LIP = 0.2, HOLDS = 0.35;

/** nearest corner of the height grid */
const at = (x: number, z: number) => Math.round(clamp(z / CELL, 0, N)) * (N + 1) + Math.round(clamp(x / CELL, 0, N));
/** Places to look at under a building: every vertex of the ground under it, its corners and its middle. */
export function under(b: Pick<Building, 'x' | 'z' | 'w' | 'd' | 'rot'>): [number, number][] {
  const [w, d] = extent(b), nx = Math.max(2, Math.ceil(w / CELL)), nz = Math.max(2, Math.ceil(d / CELL)), out: [number, number][] = [];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) out.push([b.x + (i / nx - 0.5) * w, b.z + (j / nz - 0.5) * d]);
  return out;
}

export function dig(w: World, x: number, z: number, r: number, depth: number, by?: By) {
  const h = w.h, was = w.map.h, R = r * REACH, sd = noise2(x * 0.31, z * 0.31) * 40;
  // a second one in the same place finds loose earth, and goes less deep
  const D = depth * clamp(1 - Math.max(0, (was[at(x, z)] - h[at(x, z)]) / (depth * 1.6)), 0.25, 1);
  const near = w.buildings.filter(b => !b.dead && dist(b.x, b.z, x, z) < R + Math.hypot(b.w, b.d) / 2), old = near.map(b => under(b).map(q => w.ground(q[0], q[1])));
  for (let i = Math.max(0, Math.floor((z - R) / CELL)); i <= Math.min(N, Math.ceil((z + R) / CELL)); i++) for (let j = Math.max(0, Math.floor((x - R) / CELL)); j <= Math.min(N, Math.ceil((x + R) / CELL)); j++) {
    const dx = j * CELL - x, dz = i * CELL - z, L = Math.hypot(dx, dz); if (L >= R) continue; const ux = L ? dx / L : 0, uz = L ? dz / L : 0;
    // the edge wanders in and out by a tenth, and the lip is higher on some sides than on others
    const e = noise2(ux * 1.7 + sd, uz * 1.7 + sd) - 0.5, d = (L / r) * (1 - 0.2 * e * Math.min(1, L / r)), fade = clamp((REACH - L / r) / 0.25, 0, 1);
    const bowl = d < 1 ? -D * (1 - d * d) ** 1.5 : 0, lip = D * LIP * (0.7 + 0.6 * noise2(ux * 2.6 + sd + 9, uz * 2.6 + sd)) * Math.exp(-(((d - 1.04) / 0.17) ** 2));
    const churn = D * 0.16 * (noise2(j * 0.42 + sd, i * 0.42) - 0.5) * clamp((1.25 - d) / 0.35, 0, 1);
    h[i * (N + 1) + j] += (bowl + lip + churn) * fade;
  }
  w.pits.push({ x, z, r }); w.note({ t: 'crater', x, z, r });
  for (const u of w.list) if (u.def.cls !== 'air' && u.state !== 'drop' && u.state !== 'embarked' && dist(u.x, u.z, x, z) < R) u.y = w.ground(u.x, u.z);
  near.forEach((b, i) => { if (!b.dead && under(b).some((q, k) => old[i][k] - w.ground(q[0], q[1]) > HOLDS)) w.hurtBuilding(b, b.max * 1.2, by?.owner ?? -1, by?.team ?? 0, by?.st, by?.why ?? 'explosion'); });
}
/** Has the ground gone from under this building in one of the big holes? */
export const swallowed = (w: World, b: Building) => w.pits.some(p => dist(p.x, p.z, b.x, b.z) < p.r * REACH + Math.hypot(b.w, b.d) / 2) && under(b).some(([x, z]) => w.map.h[at(x, z)] - w.h[at(x, z)] > HOLDS);
