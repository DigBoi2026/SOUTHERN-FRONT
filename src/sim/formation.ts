import { SIZE, clamp, dist, wrap } from './core';
import type { Nav } from './nav';
import type { Order, Unit } from './world';
/** Who stands where: heavy armour in front, then other fighting vehicles, squads behind them, guns and support at the back. */
const line = (u: Unit) => (u.def.arty || u.def.repair && u.def.cls !== 'inf' || u.def.resupply || u.def.id === 'nasams' ? 3 : u.def.cls === 'inf' ? 2 : u.def.cls === 'heavy' ? 0 : 1);
/** Metres between neighbours as usual, and the tightest and widest a player can ask for, as a share of that. Hulls never touch however tight. */
export const GAP = 13, GAP_MIN = 0.45, GAP_MAX = 3;
const step = (g: number, a: number, b: number) => (g < 1 ? Math.min(GAP, Math.max(GAP * g, a + b + 1.7)) : GAP * g);
/** Where each unit of a group ends up. Used by the simulation and by the outlines drawn at the cursor, so both always agree. Nobody is sent into a wall or on top of somebody else, and paths within a row do not cross. */
export function layout(nav: Nav, us: Unit[], o: Pick<Order, 'x' | 'z' | 'face' | 'road' | 'gap'>, /** sort left and right as seen along this heading instead */ along?: number): { u: Unit; x: number; z: number; /** metres right of the middle of the group */ ox: number }[] {
  const n = us.length; if (!n) return []; if (n === 1) return [{ u: us[0], x: o.x, z: o.z, ox: 0 }];
  let cx = 0, cz = 0; for (const u of us) { cx += u.x; cz += u.z; } cx /= n; cz /= n;
  const ang = o.face ?? Math.atan2(o.x - cx, o.z - cz), cols = Math.min(n, n > 6 ? 4 : 3), fx = Math.sin(ang), fz = Math.cos(ang), rx = fz, rz = -fx, sx = along === undefined ? rx : Math.cos(along), sz = along === undefined ? rz : -Math.sin(along), side = (u: Unit) => (u.x - cx) * sx + (u.z - cz) * sz;
  const L = [...us].sort((a, b) => line(a) - line(b) || side(a) - side(b) || a.id - b.id), out: { u: Unit; x: number; z: number; ox: number }[] = [];
  const g = clamp(o.gap || 1, GAP_MIN, GAP_MAX), big = Math.max(...us.map(u => u.def.radius)), deep = step(g, big, big);
  if (o.road) return L.map((u, i) => ({ u, ox: 0, x: clamp(o.x - fx * i * deep, 6, SIZE - 6), z: clamp(o.z - fz * i * deep, 6, SIZE - 6) }));
  for (let r = 0; r * cols < n; r++) {
    const row = L.slice(r * cols, (r + 1) * cols).sort((a, b) => side(a) - side(b) || a.id - b.id);
    const at = [0]; for (let c = 1; c < row.length; c++) at.push(at[c - 1] + step(g, row[c - 1].def.radius, row[c].def.radius));
    row.forEach((u, c) => {
      const ox = at[c] - at[row.length - 1] / 2, oz = -r * deep, X = clamp(o.x + rx * ox + fx * oz, 6, SIZE - 6), Z = clamp(o.z + rz * ox + fz * oz, 6, SIZE - 6), k = u.def.cls === 'inf' ? 0 : 1; let x = X, z = Z;
      if (u.def.cls !== 'air') { const ok = (a: number, b: number) => nav.passable(k, a, b) && !out.some(q => q.u.def.cls !== 'air' && dist(q.x, q.z, a, b) < q.u.def.radius + u.def.radius + 1.5); find: if (!ok(x, z)) for (const R of [5, 9, 13, 18, 24]) for (let i = 0; i < 12; i++) { const a = ang + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.524, px = clamp(X + Math.sin(a) * R, 6, SIZE - 6), pz = clamp(Z + Math.cos(a) * R, 6, SIZE - 6); if (ok(px, pz)) { x = px; z = pz; break find; } } }
      out.push({ u, x, z, ox });
    });
  }
  return out;
}
/** Most points a drawn route may have. */
export const ROUTE_MAX = 9;
/** A drawn route, unit by unit: each keeps its own lane beside the line, squeezed in where the ground is tight, and ends in the group's usual shape facing along the last stretch (or back along it when reversing). Used by the simulation and by the preview. */
export function routeLayout(nav: Nav, us: Unit[], o: Pick<Order, 'route' | 'road' | 'rev'>): { u: Unit; face: number; pts: [number, number][] }[] {
  const R = o.route!, n = R.length, head = (i: number) => Math.atan2(R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1]), back = o.rev ? Math.PI : 0, face = wrap(head(n - 2) + back), kind = (u: Unit) => (u.def.cls === 'inf' ? 0 : 1), E = us.every(u => u.def.cls === 'air') ? R[n - 1] : nav.nearest(us.some(u => kind(u) && u.def.cls !== 'air') ? 1 : 0, R[n - 1][0], R[n - 1][1]) ?? R[n - 1];
  return layout(nav, us, { x: E[0], z: E[1], face, road: o.road }, head(0) + back).map(q => {
    const k = kind(q.u), air = q.u.def.cls === 'air', pts: [number, number][] = [];
    for (let i = 0; i < n - 1; i++) {
      const b = head(i), a = i ? head(i - 1) : b, t = wrap(b - a), h = (Math.abs(t) > 2.4 ? a : a + t / 2) + back, mid = air ? R[i] : nav.nearest(k, R[i][0], R[i][1]) ?? R[i]; let p: [number, number] = mid;
      for (const f of [1, 0.6, 0.3]) { const x = clamp(mid[0] + Math.cos(h) * q.ox * f, 6, SIZE - 6), z = clamp(mid[1] - Math.sin(h) * q.ox * f, 6, SIZE - 6); if (air || nav.clear(k, mid[0], mid[1], x, z)) { p = [x, z]; break; } } pts.push(p);
    }
    let e: [number, number] = [q.x, q.z]; if (!air) e = nav.nearest(k, q.x, q.z) ?? e; pts.push(e); return { u: q.u, face, pts };
  });
}
