// Shored up. Engineers inside or beside a cracked building set raking shores against its walls.
// Once the props are in, squads inside take 20 % less damage, and the crew slowly wins back some of the building's strength.
// The timber stays until the building falls, and works for whoever is inside: what you can see is what it does.
import { Geo, MAT, type Model } from '../render/kit';
import type { Ext } from '../sim/ext';
import { GOOD, JOB, tag } from './x-tags';
import type { Building, Unit, World } from '../sim/world';
import { SIZE, cellAt, dist } from '../sim/core';
import { extent } from '../sim/nav';
import type { Batch, ViewApi } from '../render/extview';

/** a building this worn is worth propping */ const WORN = 0.9;
/** seconds of work to set every prop */ const SET = 10;
/** hp a second won back between hits */ const MEND = 9;
/** share of damage that still gets through */ const THROUGH = 0.8;
/** metres from the walls a crew can work */ const REACH = 7;
/** Props hold a wall, they do not lay bricks. Strength comes back only to the top of the stage of ruin the building is in (the game's cover changes at 0.55 and fires start at 0.45), and never past 80 %. */
const cap = (f: number) => (f < 0.45 ? 0.445 : f <= 0.55 ? 0.545 : 0.8);

interface St { /** work done per building, 0..SET */ work: number[]; /** hp a second ago */ last: number[]; /** unit id -> building its crew is working on */ at: Map<number, number>; built: number; mended: number; cover: number; hits: number }
const up = (s: St, b: Building) => !b.dead && b.burn <= 0 && s.work[b.id] >= SET;
const propped = (w: World, u: Unit, s: St) => u.state === 'garrison' && u.bld >= 0 && up(s, w.buildings[u.bld]);

/** Held by u's side: their squad is in it, or it stands empty at a point they own. */
const held = (w: World, b: Building, u: Unit) => (b.occ.length ? w.units.get(b.occ[0])?.team === u.team : w.points.some(p => p.owner === u.team && p.circles.some(c => dist(b.x, b.z, c.x, c.z) < c.r + 11)));
/** The building this crew would work on now, or -1. */
function job(w: World, u: Unit, s: St): number {
  const wants = (b: Building) => !b.dead && b.burn <= 0 && (s.work[b.id] >= SET ? b.hp < b.max * cap(b.hp / b.max) : b.hp < b.max * WORN) && SLOTS[b.kind] !== undefined;
  if (u.state === 'garrison') return u.bld >= 0 && wants(w.buildings[u.bld]) ? u.bld : -1;
  if (u.state !== 'active' || u.emp > 0 || Math.abs(u.speed) > 1 || u.repairing >= 0) return -1;
  let best = -1, bd = REACH;
  for (const b of w.buildings) {
    if (!wants(b)) continue; const [ew, ed] = extent(b), d = Math.max(Math.abs(b.x - u.x) - ew / 2, Math.abs(b.z - u.z) - ed / 2);
    if (d < bd && held(w, b, u)) { bd = d; best = b.id; }
  }
  return best;
}

// ---- the timber
const H = 2.1, FOOT = 1.45, PINE = 0xd2aa6a, RAW = 0xb98d50, OLD = 0x8a6a42;
/** Two raking shores with a brace between them. The wall is the plane z = 0, the feet stand out along +z. */
function rake(): Geo {
  const g = new Geo(), bar = (x: number, y0: number, z0: number, y1: number, z1: number, t: number) => g.box(x, (y0 + y1) / 2, (z0 + z1) / 2, t, Math.hypot(y1 - y0, z1 - z0), t, { rx: Math.atan2(z1 - z0, y1 - y0), bevel: 0.015 });
  const a = Math.atan2(0.15 - FOOT, H - 0.2 - 0.12);
  for (const x of [-0.72, 0.72]) {
    g.mat(MAT.FLAT, RAW).box(x, H / 2 + 0.02, 0.045, 0.27, H + 0.24, 0.09);                       // wall plate
    g.mat(MAT.FLAT, PINE); bar(x, 0.12, FOOT, H - 0.2, 0.15, 0.17); bar(x, 0.12, FOOT - 0.3, 1.0, 0.15, 0.14);   // long and short raker
    g.mat(MAT.FLAT, OLD).box(x, H - 0.03, 0.17, 0.2, 0.17, 0.17).box(x, 1.14, 0.16, 0.18, 0.14, 0.14);   // cleats over the heads
    g.box(x, -0.03, FOOT - 0.1, 0.36, 0.18, 0.95);                                                 // sole plate, bedded in
    g.mat(MAT.FLAT, RAW).box(x, 0.12, FOOT + 0.17, 0.15, 0.13, 0.2, { rx: 0.3 });                   // folding wedge
  }
  // braces nailed across the outer faces of the long rakers
  g.mat(MAT.FLAT, PINE).push(0, (H - 0.08) / 2, (FOOT + 0.15) / 2, a);
  const L = Math.hypot(H - 0.32, FOOT - 0.15);
  g.box(0, L * 0.33, 0.1, 1.75, 0.13, 0.035).box(0, -L * 0.07, 0.1, Math.hypot(1.55, L * 0.56), 0.12, 0.035, { rz: Math.atan2(L * 0.56, 1.55) }).pop();
  return g;
}
export const budget = 1200;
export const models: Record<string, (r: () => number) => Model> = { x_shoreup_rake: () => ({ parts: [{ name: 'hull', geo: rake() }] }) };

/** Where shores fit on each kind of building: side (0 front, 1 +x, 2 back, 3 -x), place along it from -1 to 1, how far the wall stands in from the footprint, and size.
 *  Measured from the models in all their variants, so the plates meet the wall and mostly keep off doors, tanks and verandas. */
type Slot = [number, number, number, number];
const B = 1.45, S = 1;
const SLOTS: Record<string, Slot[] | undefined> = {
  house: [[2, -0.273, -0.03, S], [1, -0.391, -0.03, S], [3, -0.391, -0.03, S], [2, 0.487, -0.07, S]],
  house2: [[1, -0.507, -0.07, B], [2, 0.617, -0.03, B], [3, -0.507, -0.07, B], [2, -0.583, -0.03, B]],
  shop: [[1, -0.613, 0, B], [3, 0.502, 0, B], [3, -0.613, 0, B], [1, 0.502, 0, B]],
  stadium: [[2, -0.75, 0.6, S], [1, -0.72, 0.6, S], [2, 0.75, 0.6, S], [3, -0.72, 0.6, S], [2, 0, 0.6, S]],
  club: [[2, -0.43, 0.3, S], [2, 0.43, 0.3, S], [1, 0, 0.3, S], [3, 0, 0.3, S]],
  gym: [[2, -0.6, 0.4, B], [1, 0.27, 0.4, S], [2, 0.2, 0.4, B], [3, 0.27, 0.4, S], [2, 0.4, 0.4, S]],
  brewery: [[2, -0.89, 0.8, B], [3, 0.42, 0.4, B], [2, -0.53, 0.8, B], [3, -0.35, 0.4, B], [2, -0.16, 0.8, B]],
  chippy: [[2, -0.63, 0.6, S], [3, -0.37, 0.6, S], [2, -0.33, 0.6, B], [2, 0.07, 0.6, S]],
  pub: [[1, -0.758, -0.08, B], [2, -0.099, -0.08, B], [3, 0.242, -0.03, B], [2, 0.801, -0.07, B], [1, 0.242, -0.03, B], [3, -0.758, -0.08, B], [2, -0.729, -0.07, B]],
  shed: [[2, 0.155, 0, B], [1, -0.432, 0, B], [2, -0.584, 0, B], [3, -0.432, 0, B], [2, 0.732, 0, B]],
  servo: [[2, 0.001, 0, B], [1, -0.498, -0.03, B], [3, -0.498, -0.03, B], [2, -0.799, -0.03, B], [2, 0.568, -0.06, B]],
  school: [[2, -0.684, -0.08, B], [1, -0.548, -0.08, B], [0, 0.408, 2.33, S], [3, -0.198, -0.1, B], [2, 0.485, -0.08, B], [0, -0.618, 2.33, S], [1, 0.352, -0.1, B]],
  station: [[2, -0.279, -0.05, B], [1, -0.472, -0.08, B], [2, 0.661, -0.05, B], [3, -0.472, -0.08, B], [2, -0.659, -0.05, B]],
  pavilion: [[2, -0.328, 0.17, S], [1, -0.722, 0.3, S], [2, 0.306, 0.2, S], [3, -0.722, 0.3, S], [2, 0.772, 0.13, S]],
  church: [[1, -0.508, 0.52, B], [3, 0.174, 0.45, B], [2, -0.18, -0.03, B], [1, 0.174, 0.45, B], [3, -0.508, 0.52, B]],
  flats: [[1, -0.238, -0.05, B], [3, 0.522, -0.09, B], [2, -0.646, -0.05, B], [1, 0.482, -0.05, B], [3, -0.318, -0.05, B], [2, 0.307, -0.05, B]],
  office: [[3, -0.332, -0.12, B], [1, 0.006, 0.47, S], [2, -0.845, 0.5, S], [3, 0.806, 0.5, S], [1, -0.828, 0.5, S], [2, -0.005, 0.44, S], [1, 0.672, 0.47, S], [2, 0.775, 0.5, S]],
  hall: [[1, -0.399, 0, B], [2, 0.224, 0, B], [3, 0.201, -0.12, B], [0, -0.742, -0.03, S], [2, -0.353, 0, B], [1, 0.801, 0, B], [0, 0.758, -0.03, S], [3, -0.399, 0, B]],
  barn: [[2, -0.695, 0.15, S], [1, -0.392, 0, S], [0, 0.041, 0.17, S], [3, 0.254, -0.05, S], [2, 0.695, 0.15, S], [1, 0.254, -0.05, S], [3, -0.392, 0, S]],
  silo: [[1, -0.389, 0.19, S], [2, -0.742, 0, S], [3, -0.522, 0, S], [2, 0.781, 0.2, S]],
};
/** the short shearing shed has its doors elsewhere */
const SHORT_BARN: Slot[] = [[2, -0.853, 0.02, S], [1, -0.282, 0, S], [3, 0.427, -0.05, S], [2, 0.771, 0.02, S], [1, 0.427, -0.05, S], [3, -0.282, 0, S]];
/** the silos differ too much between variants to share one list */
const SILO: Record<number, Slot[]> = { 1: [[1, -0.256, 0.17, S], [2, -0.742, 0, S], [3, -0.522, 0, S], [2, 0.158, 0.18, S], [2, 0.735, 0.19, S]], 2: [[1, -0.522, 0, S], [2, -0.742, 0.19, S], [3, -0.256, 0.17, S], [2, -0.165, 0.19, S], [2, 0.735, 0, S]] };

interface Prop { x: number; y: number; z: number; ry: number; s: number; fx: number; fz: number; seen: boolean }
function place(v: ViewApi, b: Building): Prop[] {
  const out: Prop[] = [], th = (b.rot * Math.PI) / 2, c = Math.cos(th), n = Math.sin(th), list = (b.kind === 'silo' && SILO[b.seed % 5]) || (b.kind === 'barn' && b.w < 20 && SHORT_BARN) || SLOTS[b.kind] || [];
  for (const [side, f, inset, s] of list) {
    const nx = [0, 1, 0, -1][side], nz = [1, 0, -1, 0][side], half = (side % 2 ? b.w : b.d) / 2 - inset, along = f * (side % 2 ? b.d : b.w) / 2;
    const lx = nx * half + (side % 2 ? 0 : along), lz = nz * half + (side % 2 ? along : 0), dx = nx * c + nz * n, dz = -nx * n + nz * c;
    const x = b.x + lx * c + lz * n, z = b.z - lx * n + lz * c, fx = x + dx * FOOT * s, fz = z + dz * FOOT * s;
    if (fx < 2 || fz < 2 || fx > SIZE - 2 || fz > SIZE - 2) continue; const on = v.w.nav.bld[cellAt(x + dx * 2.6 * s, z + dz * 2.6 * s)]; if (on >= 0 && on !== b.id) continue;   // no room between neighbours
    out.push({ x, y: v.ground(fx, fz), z, ry: Math.atan2(dx, dz), s, fx, fz, seen: false });
  }
  return out;
}

export const ext: Ext<St> = {
  id: 'shoreup', name: 'Shored up', blurb: 'Engineers prop up damaged buildings with timber. Squads inside are better protected.',
  state: w => ({ work: w.buildings.map(() => 0), last: w.buildings.map(b => b.hp), at: new Map(), built: 0, mended: 0, cover: 0, hits: 0 }),
  sim: {
    second(w, s) {
      s.at.clear(); const busy = new Set<number>();
      for (const u of w.list) {
        if (u.state === 'garrison' && propped(w, u, s)) { s.cover++; if (w.time - u.hitT < 1) s.hits++; }
        if (u.def.id !== 'engineer' || (u.state !== 'active' && u.state !== 'garrison')) continue;
        const i = job(w, u, s); if (i < 0) continue; s.at.set(u.id, i); if (busy.has(i)) continue; busy.add(i);   // one crew's worth of work per building
        const b = w.buildings[i];
        if (s.work[i] < SET) { s.work[i]++; if (s.work[i] >= SET) { s.built++; w.award(u.owner, 8, 'repairs', b.x, b.z, 'Building shored up'); } }
        else if (b.hp >= s.last[i]) { const g = Math.min(MEND, b.max * cap(b.hp / b.max) - b.hp); if (g > 0) { b.hp += g; s.mended += g; } }
      }
      for (const b of w.buildings) s.last[b.id] = b.hp;
    },
    damage: (w, u, _by, _area, s) => (propped(w, u, s) ? THROUGH : 1),
  },
  view: {
    init(v) { const b = v.batch(rake(), 240); v.mem.b = b; v.mem.props = new Map<number, Prop[]>(); v.mem.char = new Set<number>(); v.root.add(b.mesh); },
    frame(v, w, s, dt) {
      if (!v.every('timber', 0.25, dt)) return; const bt = v.mem.b as Batch, props = v.mem.props as Map<number, Prop[]>, char = v.mem.char as Set<number>; let n = 0, key = 0;
      for (const b of w.buildings) {
        const k = s.work[b.id]; if (k <= 0 || b.dead) continue; let L = props.get(b.id); if (!L) props.set(b.id, (L = place(v, b)));
        if (b.burn > 0) char.add(b.id); const show = Math.ceil((L.length * k) / SET);
        // props go up one by one, and only where the player has had eyes on them
        for (let i = 0; i < show; i++) { const p = L[i]; if (!p.seen) p.seen = v.seeGround(p.fx, p.fz); if (!p.seen) continue; bt.set(n++, p.x, p.y, p.z, p.ry, p.s, 0, 0, 2, char.has(b.id) ? 0.7 : 0.05); key += (b.id + 1) * (i + 3) + (char.has(b.id) ? 0.5 : 0); }
      }
      if (key !== v.mem.key) { v.mem.key = key; bt.commit(n); }
    },
  },
  hud: {
    tag: tag('shoreup', t => (t === 'Shored up' ? GOOD : JOB), (w, u, s) => { if (propped(w, u, s)) return 'Shored up'; const i = s.at.get(u.id); return i === undefined ? '' : s.work[i] < SET ? `Shoring up, ${Math.round((s.work[i] / SET) * 100)}%` : 'Mending walls'; }),
    tip: (w, u, s) => (propped(w, u, s) ? 'Walls propped: 20% less damage in here' : ''),
  },
  probe: (_w, s) => ({ buildingsShored: s.built, hpMended: Math.round(s.mended), squadSecondsInside: s.cover, ofThoseUnderFire: s.hits }),
};
