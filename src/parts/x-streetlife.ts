// Street life. Paper on brick, sandwich boards, bins, bikes, chalk, parked-car clutter, street name blades and a few tired screens.
// Scenery only: nothing here blocks, hides or slows anything. Where each piece stands is worked out from the map; the shapes are in p-streetlife.ts.
// Pieces go when a blast, a falling building or a vehicle goes over them, and only once the player can see the place. Screens die with the power.
import { Geo, MAT } from '../render/kit';
import { Rng, cellAt, clamp, dist } from '../sim/core';
import { S, segDist } from '../sim/maps';
import type { Ext } from '../sim/ext';
import type { World } from '../sim/world';
import type { Batch, ViewApi } from '../render/extview';
import { models } from './p-streetlife';
import { tenants } from './b-shops';
import { text } from './d-bigeast';

interface Item { k: string; x: number; y: number; z: number; ry: number; rx: number; rz: number; /** building it belongs to, or -1 */ b: number; /** can be driven over */ low: boolean }
interface Blade { x: number; z: number; ry: number; name: string }
interface St { items: Item[]; blades: Blade[] }
const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const MOST = 480;

function survey(w: World): St {
  const m = w.map, items: Item[] = [], blades: Blade[] = [], T = Math.PI / 2, solid = (x: number, z: number) => w.solidH[cellAt(x, z)] > 0;
  /** Clear of walls, trees, props, fences and everything already put down. */
  const free = (x: number, z: number, r: number, road = false) => {
    for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { const c = cellAt(x + a, z + b); if (w.solidH[c] > 0 || m.surf[c] === S.WATER || (!road && m.surf[c] === S.ASPHALT)) return false; }
    for (const p of m.props) if (dist(p.x, p.z, x, z) < r + (p.k === 'car' || p.k === 'ute' ? 2.2 : 1)) return false;
    for (const t of m.trees) if (dist(t.x, t.z, x, z) < r + 0.7) return false;
    for (const f of m.fences) if (segDist(x, z, [f.x0, f.z0], [f.x1, f.z1]) < r + 0.2) return false;
    return items.every(i => dist(i.x, i.z, x, z) > r + 0.6);
  };
  const put = (k: string, x: number, z: number, ry: number, b = -1, y = w.ground(x, z) + 0.02, flat = false) => {
    if (items.length >= MOST) return; const c = Math.cos(ry), s = Math.sin(ry), e = 0.7;
    const rx = flat ? -Math.atan2(w.ground(x + s * e, z + c * e) - w.ground(x - s * e, z - c * e), 2 * e) : 0, rz = flat ? Math.atan2(w.ground(x + c * e, z - s * e) - w.ground(x - c * e, z + s * e), 2 * e) : 0; items.push({ k, x, y, z, ry, rx, rz, b, low: y - w.ground(x, z) < 0.6 });
  };
  const seat = (b: World['buildings'][number]) => { const t = b.rot & 1, W = (t ? b.d : b.w) / 2, D = (t ? b.w : b.d) / 2, c = w.ground(b.x, b.z); return Math.max(Math.min(c, ...[[-W, -D], [W, -D], [-W, D], [W, D]].map(q => w.ground(b.x + q[0], b.z + q[1]))), c - 0.8) + 0.02; };
  const homes = w.buildings.filter(b => /^(house2?|shop|flats|hall|pub)$/.test(b.kind));

  // ---- shops, pubs' neighbours and servos
  let turn = 0;
  for (const b of w.buildings) {
    const a = b.rot * T, C = Math.cos(a), Z = Math.sin(a), at = (x: number, z: number): [number, number] => [b.x + x * C + z * Z, b.z - x * Z + z * C], h = (n: number) => hash(b.id + 1, n), y = seat(b), v = b.seed % 5;
    if (b.kind === 'shop') {
      const r = new Rng(v * 7919 + b.kind.length * 31 + 5), W = b.w / 2, D = b.d / 2, n = turn++;
      for (const s of [-1, 1]) for (const [i, z] of [4.6, -1.4].entries()) if (h(3 + i + s) < 0.8) { const q = at(s * (W + 1.6), z); if (solid(...q)) continue; put(['x_streetlife_footy', 'x_streetlife_dog', 'x_streetlife_band', 'x_streetlife_notice'][(n + i * 2 + (s > 0 ? 1 : 0)) % 4], ...at(s * (W + 0.03), z), a + s * T, b.id, y + 1.4); }
      const F = ['bike', 'litter', 'news', 'crates', 'bench', 'pies', 'planter', 'mail', 'trivia', 'library'], B = ['crates', 'trolley', 'bins', 'cones'];
      for (const [i, x] of [-4.5, 4.5].entries()) if (h(10 + i) < 0.72) { const q = at(x, D + 0.55); if (!solid(...at(x, D + 1.6))) put('x_streetlife_' + F[(n * 3 + i * 5) % F.length], q[0], q[1], a, b.id, y + 0.02); }
      if (h(14) < 0.5) { const q = at(h(15) < 0.5 ? -W - 0.4 : W + 0.4, D + 1.15); if (free(q[0], q[1], 0.3, true)) put('x_streetlife_' + ['park', 'bollards', 'park'][n % 3], q[0], q[1], a, b.id); }
      if (h(16) < 0.75) { const q = at((h(17) - 0.5) * 6, -D - 1.9); if (free(q[0], q[1], 0.7)) put('x_streetlife_' + B[n % 4], q[0], q[1], a + Math.PI + (h(18) - 0.5), b.id); }
      if (h(19) < 0.4) { const q = at((h(20) - 0.5) * 5, D + 0.85); put('x_streetlife_' + (h(21) < 0.5 ? 'patch' : 'chalk'), q[0], q[1], h(21) < 0.5 ? a : a + T, b.id, undefined, true); }
      if (n % 6 === 4) put('x_streetlife_lease', ...at(0, D + 0.12), a, b.id, y + 3.2);
      for (const t of tenants(b.w, () => r.next())) { if (t.logo === 'bottle') put('x_streetlife_led', ...at(t.x, D + 0.12), a, b.id, y + 2.68); if (t.logo === 'cross') put('x_streetlife_cross', ...at(t.x + t.w / 2 - 0.25, D), a, b.id, y + 4.25); }
    } else if (b.kind === 'servo') { const r = new Rng(v * 7919 + b.kind.length * 31 + 5); r.next(); const f = r.next() < 0.5 ? -1 : 1; put('x_streetlife_price', ...at(f * 7.95, 5.1), a, b.id, y + b.h + 1 - 1.95); }
    else if (b.kind === 'hall' || b.kind === 'station') { const q = at(-b.w / 2 + 2, b.d / 2 + 3); if (free(q[0], q[1], 1)) put('x_streetlife_board', q[0], q[1], a, b.id); }
    else if (b.kind === 'house' || b.kind === 'house2') {
      const q0 = h(30), D = b.d / 2, go = (k: string, x: number, z: number, r: number, t = 0, flat = false) => { const q = at(x, z); if (free(q[0], q[1], r)) put('x_streetlife_' + k, q[0], q[1], a + t, b.id, undefined, flat); };
      if (q0 < 0.2) go('bins', -3.6, D + 5, 0.7, (h(31) - 0.5) * 0.5); else if (q0 < 0.28) go('sale', 5.2, D + 4.6, 0.7, 0.1); else if (q0 < 0.33) go('cricket', -2, D + 3.2, 0.5, h(32)); else if (q0 < 0.38) go('library', 4.4, D + 5.3, 0.4); else if (q0 < 0.43) go('chalk', -5, D + 3, 0.8, 0, true);
    }
  }

  // ---- along the town's sealed roads
  const roads = m.roads.filter(r => r.kind === 'asphalt'), stops: [number, number][] = [], signs: [number, number][] = [], hub = m.points[Math.min(2, m.points.length - 1)]?.circles[0] ?? { x: m.n / 2, z: m.n / 2 };
  roads.forEach((r, j) => {
    let run = 9; for (let p = 1; p < r.pts.length; p++) {
      const [ax, az] = r.pts[p - 1], [bx, bz] = r.pts[p], L = dist(ax, az, bx, bz), dx = (bx - ax) / (L || 1), dz = (bz - az) / (L || 1);
      for (; run < L; run += 23) {
        const x = ax + dx * run, z = az + dz * run, n = Math.round(x * 3 + z * 7), q = hash(j + 1, n), s = hash(n, j + 2) < 0.5 ? 1 : -1, o = (g: number): [number, number] => [x + dz * s * (r.w / 2 + g), z - dx * s * (r.w / 2 + g)], ry = Math.atan2(-dz * s, dx * s);   // faces the road
        const c = o(1.7);
        if (r.w >= 11 && signs.length < 2 && dist(x, z, hub.x, hub.z) > 110 && dist(x, z, hub.x, hub.z) < 420 && signs.every(e => dist(e[0], e[1], x, z) > 300) && free(...o(2.4), 1.6)) { signs.push([x, z]); put('x_streetlife_vms', ...o(2.4), ry + s * 1.1); continue; }
        if (!homes.some(e => Math.abs(e.x - x) < 32 && Math.abs(e.z - z) < 32)) continue;
        if (stops.length < 4 && stops.every(e => dist(e[0], e[1], x, z) > 170) && q < 0.5 && free(...o(1.9), 3) && !m.points.some(e => e.circles.some(k => dist(k.x, k.z, x, z) < k.r + 8))) { stops.push([x, z]); put('x_streetlife_bus', ...o(1.1), ry); continue; }
        if (q < 0.3) { if (roads.every((e, i) => i === j || e.pts.every((f, k) => !k || segDist(x, z, e.pts[k - 1], f) > e.w / 2 + 5))) put('x_streetlife_drain', ...o(-0.3), ry, -1, undefined, true); }
        else if (q < 0.45 && free(...c, 0.5)) put('x_streetlife_hydrant', ...c, ry);
        else if (q < 0.55 && free(...c, 0.6)) put('x_streetlife_pit', ...c, ry, -1, undefined, true);
        else if (q < 0.62 && free(...c, 0.6)) put('x_streetlife_pillar', ...c, ry);
        else if (q < 0.7 && free(...c, 1.4)) put('x_streetlife_patch', ...c, ry, -1, undefined, true);
      } run -= L;
    }
  });
  // ---- things left on and over parked cars
  m.props.forEach((p, i) => { if (p.k === 'bigeast_scoreboard') put('x_streetlife_clock', p.x, p.z, p.r, -1, w.ground(p.x, p.z) + 7.05); if (p.k !== 'car') return; const q = hash(i, 77), k = q < 0.09 ? 'cover' : q < 0.24 ? 'load' : q < 0.4 ? 'plates' : ''; if (k) put('x_streetlife_' + k, p.x, p.z, p.r, -1, w.ground(p.x, p.z) + 0.01); });
  // ---- name blades: each named street, at its two crossings nearest the name on the map
  for (const l of (m.places ?? []).filter(e => e.k === 'street')) {
    let on = -1, near = 40; roads.forEach((r, j) => { for (let p = 1; p < r.pts.length; p++) { const d = segDist(l.x, l.z, r.pts[p - 1], r.pts[p]); if (d < near) { near = d; on = j; } } }); if (on < 0) continue; const R = roads[on], X: { x: number; z: number; ry: number; d: number }[] = [];
    for (let p = 1; p < R.pts.length; p++) { const [ax, az] = R.pts[p - 1], [bx, bz] = R.pts[p], L = dist(ax, az, bx, bz) || 1, dx = (bx - ax) / L, dz = (bz - az) / L;
      roads.forEach((r, j) => { if (j === on) return; for (const e of [r.pts[0], r.pts[r.pts.length - 1]]) if (segDist(e[0], e[1], [ax, az], [bx, bz]) < R.w / 2 + 2) { const t = clamp((e[0] - ax) * dx + (e[1] - az) * dz, 0, L); for (const s of [1, -1]) for (const u of [1, -1]) { const x = ax + dx * (t + u * (r.w / 2 + 1.6)) + dz * s * (R.w / 2 + 1.4), z = az + dz * (t + u * (r.w / 2 + 1.6)) - dx * s * (R.w / 2 + 1.4); if (free(x, z, 0.3)) X.push({ x, z, ry: Math.atan2(-dz, dx), d: dist(x, z, l.x, l.z) }); } } }); }
    X.sort((p, q) => p.d - q.d); const got: typeof X = []; for (const q of X) if (got.length < 2 && got.every(e => dist(e.x, e.z, q.x, q.z) > 60)) got.push(q); for (const q of got) blades.push({ x: q.x, z: q.z, ry: q.ry, name: l.name.toUpperCase() });
  }
  return { items, blades };
}

/** All the name blades as one shape in map space, so nine street names cost one draw call. Rebuilt when one is knocked down. */
function posts(v: ViewApi, L: Blade[]): Geo {
  const g = new Geo(); for (const b of L) { const y = v.ground(b.x, b.z), n = b.name.length * 0.12 + 0.24; g.push(b.x, y, b.z, 0, b.ry).mat(MAT.METAL, 0x9aa0a0).cyl(0, 1.35, 0, 0.035, 0.035, 3.0, 'y', 7); g.mat(MAT.FLAT, 0xd3d1c6).box(n / 2 + 0.05, 2.72, 0, n, 0.24, 0.03);
    for (const s of [0, Math.PI]) { g.push(n / 2 + 0.05, 2.72, 0, 0, s); text(g, b.name, 0, 0.075, 0.018, 0.03, 0x24304a); g.pop(); } g.pop(); } return g;
}
/** What each blast flattens, a little under what it does to the game's own street props. */
const REACH: Record<string, number> = { small: 3, shell: 6, arty: 12, bomb: 24, vehicle: 7, air: 7, nuke: 260, mine: 6, fuel: 30, deep: 60, rod: 8 };
const PAGES: Record<string, [string[], number]> = { x_streetlife_led: [['x_streetlife_led0', 'x_streetlife_led2', 'x_streetlife_led1'], 7], x_streetlife_cross: [['x_streetlife_cross0', 'x_streetlife_cross1'], 6], x_streetlife_vms: [['x_streetlife_vms0', 'x_streetlife_vms1'], 8], x_streetlife_clock: [['x_streetlife_clock0', 'x_streetlife_clock1'], 9], x_streetlife_price: [['x_streetlife_price0', 'x_streetlife_price1', 'x_streetlife_price2'], 0] };
interface Mem { by: Map<string, number[]>; sets: { k: string; b: Batch; L: number[] }[]; gone: Uint8Array; /** hit, but not where the player can see yet */ due: number[]; dueB: Blade[]; blades: Blade[]; mesh: any; at: [number, number, number]; dirty: boolean }

export const ext: Ext<St> = {
  id: 'streetlife', name: 'Street life', blurb: 'Posters, sandwich boards, bikes, bins and small screens around the town. Looks only.',
  state: survey,
  view: {
    init(v, w, s) {
      const by = new Map<string, number[]>(); s.items.forEach((e, i) => (by.get(e.k) ?? by.set(e.k, []).get(e.k)!).push(i)); const sets: Mem['sets'] = [];
      for (const [k, L] of by) for (const q of [k, ...(PAGES[k]?.[0] ?? [])]) { if (!models[q]) continue; const b = v.batch(models[q]().parts[0].geo, L.length); b.mesh.visible = false; v.root.add(b.mesh); sets.push({ k: q, b, L }); }
      const M: Mem = { by, sets, gone: new Uint8Array(s.items.length), due: [], dueB: [], blades: [...s.blades], mesh: null, at: [1e9, 0, 0], dirty: true }; if (M.blades.length) { M.mesh = v.mesh(posts(v, M.blades), 2, 0.4); v.root.add(M.mesh); } v.mem.m = M;
    },
    frame(v, w, s, dt) {
      const M: Mem = v.mem.m, p = v.cam.position, hit = (i: number) => { if (!M.gone[i]) { M.gone[i] = 1; M.dirty = true; } };
      if (v.every('due', 0.3, dt)) {
        if (M.due.length) M.due = M.due.filter(i => { if (!v.seeGround(s.items[i].x, s.items[i].z)) return true; hit(i); return false; });
        if (M.dueB.length) { const go = M.dueB.filter(b => v.seeGround(b.x, b.z)); if (go.length && M.mesh) { M.dueB = M.dueB.filter(b => !go.includes(b)); M.blades = M.blades.filter(b => !go.includes(b)); M.mesh.geometry.dispose(); if (M.blades.length) M.mesh.geometry = posts(v, M.blades).toBuffer(); else { v.root.remove(M.mesh); M.mesh = null; } } }
        for (const u of w.list) if (u.state === 'active' && u.def.cls !== 'inf' && u.def.cls !== 'air' && (u.x !== u.px || u.z !== u.pz) && v.see(u)) for (let i = 0; i < s.items.length; i++) { const e = s.items[i]; if (e.low && !M.gone[i] && !/cover|load|plates|drain|pit|patch|chalk/.test(e.k) && Math.abs(e.x - u.x) < 2 && Math.abs(e.z - u.z) < 2) hit(i); }   // driven over
      }
      if (M.dirty || Math.hypot(p.x - M.at[0], p.y - M.at[1], p.z - M.at[2]) > 12) {
        M.dirty = false; M.at = [p.x, p.y, p.z]; const R = v.quality === 'low' ? 90 : v.quality === 'medium' ? 130 : 175;
        for (const q of M.sets) { let n = 0; for (const i of q.L) { const e = s.items[i]; if (M.gone[i] || v.far(e.x, e.y, e.z) > R) continue; q.b.set(n++, e.x, e.y, e.z, e.ry, 1, e.rx, e.rz, 2, 0, hash(i, 5)); } if (n || q.b.mesh.count) q.b.commit(n); }
      }
      const step = clamp(Math.floor((w.time / (w.rules.minutes * 60)) * 3), 0, 2);
      for (const q of M.sets) { let on = q.b.mesh.count > 0; for (const k in PAGES) { const [L, sec] = PAGES[k], i = L.indexOf(q.k); if (i >= 0) on &&= w.powered && i === (sec ? Math.floor(v.time / sec) % L.length : step); } q.b.mesh.visible = on; }
    },
    event(v, w, e, s) {
      const M: Mem = v.mem.m; if (e.t !== 'boom' && e.t !== 'collapse') return; const b = e.t === 'collapse' ? w.buildings[e.b] : undefined, x = b ? b.x : (e as any).x, z = b ? b.z : (e as any).z, r = b ? 0 : REACH[(e as any).size] ?? 5, W = b ? (b.rot & 1 ? b.d : b.w) / 2 + 3 : 0, D = b ? (b.rot & 1 ? b.w : b.d) / 2 + 3 : 0;
      const in_ = (a: number, c: number) => (b ? Math.abs(a - x) < W && Math.abs(c - z) < D : dist(a, c, x, z) < r); s.items.forEach((i, n) => { if (!M.gone[n] && (in_(i.x, i.z) || (b && i.b === b.id && i.low === false)) && !M.due.includes(n)) M.due.push(n); }); for (const q of M.blades) if (in_(q.x, q.z) && !M.dueB.includes(q)) M.dueB.push(q);
    },
  },
  probe: (w, s) => { const n = (k: RegExp) => s.items.filter(i => k.test(i.k)).length; return { pieces: s.items.length, posters: n(/footy|dog|band|notice/), screens: n(/led|cross|price|vms|clock/), cars: n(/cover|load|plates/), blades: s.blades.length, busStops: n(/bus/), homes: n(/bins|sale|cricket|library|chalk/), kinds: new Set(s.items.map(i => i.k)).size }; },
};
