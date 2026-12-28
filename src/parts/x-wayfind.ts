// Finding the way: the route a selected unit will really take and when it gets there, how long a move to the cursor would take, arrows at the screen edge for things that matter, and place names on the ground.
// Drawing only. `routeOf` and `clock` are also used by the full map (src/ui/bigmap.ts).
import { SIZE, cellAt, clamp, dist, smooth } from '../sim/core';
import { brief } from '../sim/maps';
import type { Ext } from '../sim/ext';
import type { OrderKind, Unit, World } from '../sim/world';
import type { HudApi } from '../ui/exttypes';

export interface Route { /** corners still ahead, the unit itself not included */ pts: [number, number][]; /** how many of pts belong to the order being carried out now */ now: number; /** seconds from the first corner to the last */ rest: number; k: OrderKind; }
/** Metres a second this unit makes at a place, by the same rules the battle uses, leaving out things that come and go (sprints, suppression, bogging). */
export function pace(w: World, u: Unit, x: number, z: number, dx = 0, dz = 0, cap = Infinity, rev = false): number {
  const d = u.def, v = Math.max(0.1, d.speed); if (d.cls === 'air') return v; const inf = d.cls === 'inf', c = w.nav.cost[w.navKind(u)][cellAt(x, z)] || 1;
  let k = inf ? (c > 1.5 ? 0.55 : 1) : w.big && c < 0.7 ? 1.6 : clamp(1 / Math.max(0.8, c), 0.35, 1.2); if (dx || dz) k *= clamp(1 - (w.ground(clamp(x + dx * 3, 0, SIZE), clamp(z + dz * 3, 0, SIZE)) - w.ground(x, z)) * 0.16, 0.5, 1.12);
  return Math.min(v * k * (rev ? 0.45 : 1), cap);
}
function legTime(w: World, u: Unit, a: [number, number], b: [number, number], cap: number, rev: boolean): number {
  const L = dist(a[0], a[1], b[0], b[1]); if (L < 0.5) return 0; if (u.def.cls === 'air') return L / Math.max(0.1, u.def.speed); const n = Math.min(48, Math.max(1, Math.ceil(L / 14))), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; let t = 0;
  for (let i = 0; i < n; i++) { const q = (i + 0.5) / n; t += L / n / pace(w, u, a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, dx, dz, cap, rev); } return t;
}
/** Seconds lost to picking up speed, and to each bend, because a vehicle slows to turn. */
const START = 1.5, BEND = 0.25;
const kept = new WeakMap<Unit, { tick: number; path: unknown; o: unknown; n: number; pi: number; r: Route | null }>();
/** Where a unit is going: the rest of its path, then its queued orders in straight lines. Null when it is going nowhere. Worked out again about twice a second. */
export function routeOf(w: World, u: Unit): Route | null {
  const q = kept.get(u); if (q && q.path === u.path && q.o === u.orders[0] && q.n === u.orders.length && q.pi === u.pi && Math.abs(w.tick - q.tick) < 12) return q.r;
  let r: Route | null = null; const o = u.orders[0]; if (o && (u.state === 'active' || u.state === 'garrison') && u.def.speed > 0) {
    const pts: [number, number][] = u.path ? u.path.slice(u.pi) : [], now = pts.length; let rest = 0; for (let i = 1; i < pts.length; i++) rest += legTime(w, u, pts[i - 1], pts[i], o.pace ?? Infinity, !!o.rev) + (u.def.cls === 'inf' ? 0 : BEND);
    for (let i = 1; i < u.orders.length && i < 9; i++) { const p = u.orders[i], b: [number, number] = [p.x, p.z], a = pts[pts.length - 1] ?? [u.x, u.z]; if (pts.length) rest += legTime(w, u, a, b, p.pace ?? Infinity, !!p.rev) * (u.def.cls === 'air' ? 1 : 1.15); pts.push(b); }
    if (pts.length) r = { pts, now, rest, k: o.k };
  }
  kept.set(u, { tick: w.tick, path: u.path, o, n: u.orders.length, pi: u.pi, r }); return r;
}
/** Seconds until the unit reaches the end of its route. */
export function etaOf(w: World, u: Unit, r: Route): number { const o = u.orders[0], a = Math.abs(u.speed) < 1 ? START : 0; return a + r.rest + legTime(w, u, [u.x, u.z], r.pts[0], o?.pace ?? Infinity, !!o?.rev); }
export const clock = (t: number) => { const s = Math.max(0, Math.round(t)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const metres = (d: number) => (d < 995 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1)} km`);
/** A quick guess for a move that has not been ordered: straight-line distance, longer for the bends, quicker for the roads a vehicle would find. */
export function guess(w: World, L: Unit[], x: number, z: number): number {
  let slow = Infinity, mixed = false; for (const u of L) if (u.def.cls !== 'air') { if (slow < Infinity && u.def.speed !== slow) mixed = true; slow = Math.min(slow, u.def.speed); } let t = 0;
  for (const u of L) { const d = dist(u.x, u.z, x, z), c = u.def.cls; const v = c === 'air' ? u.def.speed : c === 'inf' ? (mixed ? slow : u.def.speed) / 1.1 : Math.min(mixed ? slow : Infinity, u.def.speed * (w.big ? (d > 160 ? 1.35 : 1.08) : 1.02)) / (d > 160 ? 1.17 : 1.08); t = Math.max(t, d / Math.max(0.1, v) + (c === 'inf' || c === 'air' ? 0 : START)); } return t;
}
const goers = (w: World, sel: ReadonlySet<number>) => { const L: Unit[] = []; for (const id of sel) { const u = w.units.get(id); if (u && (u.state === 'active' || u.state === 'garrison') && u.def.speed > 0) L.push(u); } return L; };
/** Routes worth drawing: units travelling side by side to the same place share one line. */
function shown(w: World, sel: ReadonlySet<number>): { u: Unit; r: Route }[] {
  const out: { u: Unit; r: Route }[] = []; for (const u of goers(w, sel)) { if (out.length >= 6) break; const r = routeOf(w, u); if (!r) continue; const e = r.pts[r.pts.length - 1];
    if (dist(u.x, u.z, e[0], e[1]) < 6 && r.pts.length < 2) continue; if (out.some(q => { const f = q.r.pts[q.r.pts.length - 1]; return (q.u.def.cls === 'air') === (u.def.cls === 'air') && dist(q.u.x, q.u.z, u.x, u.z) < 45 && dist(e[0], e[1], f[0], f[1]) < 30; })) continue; out.push({ u, r }); } return out;
}
type C4 = [number, number, number, number];
const GOLD: C4 = [1.38, 1.09, 0.45, 0.8], RED: C4 = [1.19, 0.22, 0.05, 0.85], LINES = 44;
/** Ground in the middle of the view and which way the camera looks, noted by the view hook for the HUD hook. */
const eye = { x: 0, z: 0, fx: 0, fz: -1, ok: false };
interface Edge { x: number; z: number; text: string; col: string; pri: number; }
/** What the player should know about that is off the screen, most pressing first. */
function edges(h: HudApi, w: World): Edge[] {
  const T = h.team as 0 | 1, L: Edge[] = [], off = (x: number, z: number) => { const p = h.project(x, w.ground(x, z) + 2, z); return !(p.ok && p.x > 8 && p.x < h.W - 8 && p.y > 64 && p.y < h.H - 40); }, far = (x: number, z: number) => dist(eye.x, eye.z, x, z);
  const hit: { x: number; z: number; n: number }[] = []; for (const u of w.list) { if (u.owner !== h.me || u.state === 'dead' || u.state === 'embarked' || u.def.fort || w.time - u.hitT > 4 || w.time < u.hitT || !off(u.x, u.z)) continue; const g = hit.find(q => dist(q.x, q.z, u.x, u.z) < 90); if (g) g.n++; else hit.push({ x: u.x, z: u.z, n: 1 }); }
  for (const q of hit.sort((a, b) => b.n - a.n).slice(0, 2)) L.push({ x: q.x, z: q.z, text: 'Under fire', col: '#ff9a70', pri: 0 });
  const mid = (p: World['points'][0]) => { let x = 0, z = 0; for (const c of p.circles) { x += c.x / p.circles.length; z += c.z / p.circles.length; } return { x, z }; }, P = w.points.map(p => ({ p, ...mid(p) }));
  const hot = P.filter(q => (q.p.contested || q.p.prog > 0) && off(q.x, q.z)).sort((a, b) => far(a.x, a.z) - far(b.x, b.z)); for (const q of hot.slice(0, 3)) L.push({ x: q.x, z: q.z, text: brief(q.p.name), col: '#ffd987', pri: 1 });
  if (!hot.length) { let W = P; if (w.mission) { const ids = w.mission.goals.filter((_, i) => { const g = w.goals[i]; return g?.shown && !g.done && !g.failed; }); const some = ids.map(g => g.point).filter((n): n is 0 | 1 | 2 => n !== undefined); W = some.length ? P.filter(q => some.includes(q.p.id as 0)) : ids.some(g => g.kind === 'captureAll') ? P.filter(q => q.p.owner !== T) : []; } else W = P.filter(q => q.p.owner !== T); W = [...W].sort((a, b) => far(a.x, a.z) - far(b.x, b.z)); const q = W[0]; if (q && off(q.x, q.z)) L.push({ x: q.x, z: q.z, text: brief(q.p.name), col: q.p.owner < 0 ? '#e9e2d0' : q.p.owner === T ? h.us : h.them, pri: 2 }); }
  const b = w.map.bases[T]; if (!h.sel.size && h.camDist < 110 && far(b.x, b.z) > (w.big ? 500 : 220) && off(b.x, b.z)) L.push({ x: b.x, z: b.z, text: 'Base', col: h.us, pri: 3 });
  return L.sort((a, b) => a.pri - b.pri).slice(0, 5);
}
function arrows(h: HudApi, w: World, m: Record<string, any>) {
  if (!eye.ok || h.team < 0 || h.me < 0) return; if (!m.edge || h.now - m.edgeT > 0.25 || h.now < m.edgeT) { m.edge = edges(h, w); m.edgeT = h.now; }
  // The room left between the top bar, the minimap, the cards and the side panel when it is open.
  const c = h.c, open = h.top.x < h.W / 2 - 10, x0 = 30, x1 = open ? h.W - 454 : h.W - 30, y0 = 168, y1 = Math.max(y0 + 60, h.H - 268), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, put: { x: number; y: number; w: number }[] = [];
  for (const e of m.edge as Edge[]) {
    const dx = e.x - eye.x, dz = e.z - eye.z, d = Math.hypot(dx, dz) || 1, r = (-dx * eye.fz + dz * eye.fx) / d, f = (dx * eye.fx + dz * eye.fz) / d, sx = r, sy = -f * 0.85, k = Math.min((x1 - x0) / 2 / Math.max(1e-3, Math.abs(sx)), (y1 - y0) / 2 / Math.max(1e-3, Math.abs(sy)));
    let x = cx + sx * k, y = cy + sy * k; const t = `${e.text}  ${metres(d)}`; c.font = '600 14px "Saira Condensed"'; const tw = c.measureText(t).width, side = Math.abs(x - x0) < 1 ? 1 : Math.abs(x - x1) < 1 ? -1 : 0;
    const box = () => ({ x: side ? x + side * (14 + tw / 2) : clamp(x, x0 + tw / 2, x1 - tw / 2), y: side ? y : y < cy ? y + 20 : y - 20, w: tw }), clash = () => { const b = box(); return put.some(q => Math.abs(q.x - b.x) < (q.w + b.w) / 2 + 26 && Math.abs(q.y - b.y) < 26); };
    for (let i = 1; i < 9 && clash(); i++) { const s = (i % 2 ? 1 : -1) * i; if (side) y = clamp(y + s * 27, y0, y1); else x = clamp(x + s * 40, x0, x1); } if (clash()) continue;
    const b = box(), a = Math.atan2(sy, sx), pulse = e.pri === 0 ? 0.72 + 0.28 * Math.sin(h.now * 6) : 0.92; put.push(b); c.globalAlpha = pulse; c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(9, 0); c.lineTo(-5, -7); c.lineTo(-2, 0); c.lineTo(-5, 7); c.closePath(); c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = 'rgba(10,11,8,.8)'; c.stroke(); c.fillStyle = e.col; c.fill(); c.restore(); c.textAlign = 'center'; c.textBaseline = 'middle'; h.text(t, b.x, b.y, e.col, 14); c.globalAlpha = 1;
  }
}
/** Names of streets and places lie on the ground at middle heights, a few at a time. Points already carry their own sign. */
function names(h: HudApi, w: World, m: Record<string, any>) {
  const P = w.map.places; if (!P?.length || !eye.ok) return 0; const a = smooth(60, 85, h.camDist) * smooth(260, 225, h.camDist) * 0.62; if (a < 0.03) return 0;
  if (!m.dir) m.dir = P.map(p => { if (w.points.some(q => q.circles.some(c => dist(c.x, c.z, p.x, p.z) < 45))) return null; let b = 40, d: [number, number] = [1, 0]; if (p.k === 'street') for (const r of w.map.roads) for (let i = 1; i < r.pts.length; i++) { const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], L = dist(ax, az, bx, bz) || 1, t = clamp(((p.x - ax) * (bx - ax) + (p.z - az) * (bz - az)) / (L * L), 0, 1), q = dist(ax + (bx - ax) * t, az + (bz - az) * t, p.x, p.z); if (q < b) { b = q; d = [(bx - ax) / L, (bz - az) / L]; } } return d; });
  if (!m.near || h.now - m.nearT > 0.3 || h.now < m.nearT) { m.nearT = h.now; const R = h.camDist * 1.5 + 60; m.near = P.map((p, i) => ({ p, i, d: dist(p.x, p.z, eye.x, eye.z) })).filter(q => q.d < R && m.dir[q.i]).sort((x, y) => x.d - y.d).slice(0, 9); }
  const c = h.c, put: { x: number; y: number; w: number }[] = []; let n = 0; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  for (const q of m.near as { p: NonNullable<World['map']['places']>[0]; i: number; d: number }[]) {
    if (n >= 6) break; const { p } = q, o = h.project(p.x, w.ground(clamp(p.x, 0, SIZE), clamp(p.z, 0, SIZE)) + 0.5, p.z); if (!o.ok || o.y < 90 || o.y > h.H - 150 || o.x < 40 || o.x > h.W - 40 || (o.x > h.W - 330 && o.y < 160)) continue; const big = p.k !== 'street', t = big ? p.name.toUpperCase() : p.name; c.font = `600 ${big ? 17 : 14}px "Saira Condensed"`; const tw = c.measureText(t).width; if (put.some(b => Math.abs(b.x - o.x) < (b.w + tw) / 2 + 8 && Math.abs(b.y - o.y) < 24)) continue;
    let an = 0; if (p.k === 'street') { const d = m.dir[q.i], e = h.project(p.x + d[0] * 8, w.ground(clamp(p.x + d[0] * 8, 0, SIZE), clamp(p.z + d[1] * 8, 0, SIZE)) + 0.5, p.z + d[1] * 8); if (Math.hypot(e.x - o.x, e.y - o.y) > 1) { an = Math.atan2(e.y - o.y, e.x - o.x); if (an > Math.PI / 2) an -= Math.PI; else if (an <= -Math.PI / 2) an += Math.PI; if (Math.abs(an) > 1.15) an = 0; } }
    put.push({ x: o.x, y: o.y, w: tw }); n++; c.globalAlpha = a; c.save(); c.translate(o.x, o.y); c.rotate(an); c.lineWidth = 3; c.strokeStyle = 'rgba(12,13,10,.6)'; c.strokeText(t, 0, 0); c.fillStyle = p.k === 'water' ? '#b9d3dc' : '#e9e2d0'; c.fillText(t, 0, 0); c.restore(); c.globalAlpha = 1;
  } return n;
}
export const ext: Ext<Record<string, never>> = {
  id: 'wayfind', name: 'Wayfinding', blurb: 'Routes, arrival times, place names and arrows to what matters off screen.',
  state: () => ({}),
  view: {
    frame(v, w) {
      const p = v.cam.position, e = v.cam.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10], L = Math.hypot(fx, fz), gy = v.ground(p.x, p.z), t = fy < -0.03 ? Math.min(1200, Math.max(0, p.y - gy) / -fy) : 1200; if (L > 1e-3) { eye.fx = fx / L; eye.fz = fz / L; } eye.x = p.x + fx * t; eye.z = p.z + fz * t; eye.ok = Number.isFinite(eye.x + eye.z);
      if (!v.sel.size) return; let n = 0; const sc = clamp(t / 130, 0.35, 2.6) * 0.26;
      for (const { u, r } of shown(w, v.sel)) {
        const c = r.k === 'attack' || r.k === 'assault' ? RED : GOLD, [ux, , uz] = v.pos(u); let a: [number, number] = [ux, uz], skip = 0; for (let i = 0; i < r.pts.length && n < LINES; i++) { const b = r.pts[i], d = dist(a[0], a[1], b[0], b[1]), q = r.pts[i + 1]; if (d < 1) continue; if (q && i + 1 < r.now && d < 60 && skip < 4) { const h = Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / (dist(a[0], a[1], q[0], q[1]) || 1); if (h < 1.2) { skip++; continue; } } skip = 0; v.line(a[0], a[1], b[0], b[1], sc, c, i < r.now ? 0 : 4); n++; a = b; }
        const z = r.pts[r.pts.length - 1]; v.ring(z[0], z[1], 2.4 + sc * 4, sc * 1.6, c); n++;
      }
    },
  },
  hud: {
    draw(h, w) {
      if (h.mapOpen) return; const c = h.c, m = h.mem; c.textAlign = 'center'; c.textBaseline = 'middle'; m.n = names(h, w, m);
      if (h.sel.size && h.me >= 0) {
        for (const { u, r } of shown(w, h.sel)) { if (!r.now) continue; const e = r.pts[r.pts.length - 1], p = h.project(e[0], w.ground(clamp(e[0], 0, SIZE), clamp(e[1], 0, SIZE)) + 1, e[1]); if (p.ok && p.y > 70 && p.y < h.H - 30) h.text(clock(etaOf(w, u, r)), p.x, p.y - 17, '#f0d890', 16); }
        if (h.cursor && (h.mode === null || h.mode === 'assault' || h.mode === 'reverse' || h.mode === 'road')) { const q = h.cursor; if (!m.gT || h.now - m.gT > 0.2 || h.now < m.gT) { m.gT = h.now; const L = goers(w, h.sel).filter(u => u.owner === h.me); m.g = L.length ? guess(w, L, q.x, q.z) : 0; m.gd = L.length ? Math.min(...L.map(u => dist(u.x, u.z, q.x, q.z))) : 0; } if (m.gd > 40) { const p = h.project(q.x, w.ground(q.x, q.z), q.z); if (p.ok && p.y > 80) { c.textAlign = 'left'; c.globalAlpha = 0.85; h.text(`about ${clock(Math.round(m.g / 5) * 5)}`, Math.min(p.x + 18, h.W - 80), p.y - 12, '#e9e2d0', 14); c.globalAlpha = 1; c.textAlign = 'center'; } } } else m.gT = 0;
      }
      arrows(h, w, m);
    },
  },
  probe: w => ({ places: w.map.places?.length ?? 0, points: w.points.length, moving: w.list.filter(u => routeOf(w, u)).length }),
};
