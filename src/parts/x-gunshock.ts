// The weight of heavy weapons. A tank or gun rocks back on its suspension when it fires and jolts when it is hit; a hit that goes in throws a white spray
// out of the plate, one that does not skips off as a streak; missiles light the ground they fly over; the big guns are heard from far away.
// It also tells the particle system what a burst goes off on (soil, road, brick, water, armour) and where units stand, so smoke thins over them.
// Drawing and sound only: whether a round went in is read from the health it took, never decided here.
import type { Ext } from '../sim/ext';
import type { Unit, World } from '../sim/world';
import { cellAt, clamp, dist } from '../sim/core';
import { S } from '../sim/maps';
import { AIR } from '../render/particles';
import { ON, type Emitter } from '../render/fxtypes';
import type { ViewApi } from '../render/extview';
import { SFX_KIT } from './a-sfx';

interface Rock { a: number; v: number; /** the way it was pushed, level */ dx: number; dz: number; /** extra slide of the barrel, metres */ gun: number }
interface St { shots: number; guns: number; through: number; skipped: number }
interface Hit { x: number; y: number; z: number; tgt: number; dx: number; dz: number; t: number }
const HOT: Emitter['color'] = [[0, 0xfffaf0, 1], [0.35, 0xffd890, 0.95], [1, 0xd0500c, 0]];
/** share of full health above which a hit counts as having gone in */ const IN = 0.13;

export const fx: Record<string, Emitter[]> = {
  // Pact energy weapons, hover fans, and a unit going up a level
  x_rail_muz: [
    { sprite: 'flash', n: 1, life: [0.08, 0.12], size: [2.6, 3.6], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffffff, 1], [0.3, 0xbfe0ff, 0.95], [1, 0x3a58ff, 0]], glow: 18 },
    { sprite: 'spark', n: 18, life: [0.12, 0.4], size: [0.36, 0.14], speed: [14, 46], dir: 'fwd', spread: 0.3, drag: 2, color: [[0, 0xffffff, 1], [0.3, 0xbfe0ff, 0.95], [1, 0x3a58ff, 0]], glow: 10 },
    { sprite: 'puff', n: 5, life: [0.9, 2], size: [0.5, 2.6], speed: [3, 11], dir: 'fwd', spread: 0.35, drag: 2.6, wind: 0.6, color: [[0, 0xc8d4de, 0.4], [0.5, 0xaab2b8, 0.2], [1, 0x9aa0a4, 0]] },
  ],
  x_rail_hit: [
    { sprite: 'flash', n: 1, life: [0.08, 0.12], size: [2.4, 3.2], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffffff, 1], [0.3, 0xbfe0ff, 0.95], [1, 0x3a58ff, 0]], glow: 16 },
    { sprite: 'spark', n: 26, life: [0.2, 0.8], size: [0.44, 0.18], speed: [12, 48], dir: 'fwd', spread: 0.5, drag: 1.4, grav: 9.8, bounce: 0.4, color: [[0, 0xffffff, 1], [0.3, 0xbfe0ff, 0.95], [1, 0x3a58ff, 0]], glow: 10 },
  ],
  x_las_muz: [{ sprite: 'flash', n: 1, life: [0.05, 0.07], size: [0.6, 0.8], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffe6ff, 1], [0.35, 0xe05cff, 0.95], [1, 0x6a1cd0, 0]], glow: 9 }],
  x_las_hit: [
    { sprite: 'flash', n: 1, life: [0.05, 0.08], size: [0.9, 1.2], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffe6ff, 1], [0.35, 0xe05cff, 0.95], [1, 0x6a1cd0, 0]], glow: 9 },
    { sprite: 'spark', n: 5, life: [0.15, 0.45], size: [0.24, 0.1], speed: [6, 20], dir: 'fwd', spread: 0.5, drag: 1.4, grav: 9.8, color: [[0, 0xffe6ff, 1], [0.35, 0xe05cff, 0.95], [1, 0x6a1cd0, 0]], glow: 7 },
  ],
  // rail repeater and needle gun: a blue prick of light at the muzzle, chips of bright metal at the other end
  x_rep_muz: [{ sprite: 'flash', n: 1, life: [0.04, 0.07], size: [0.8, 1.2], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffffff, 1], [0.35, 0xbfe0ff, 0.9], [1, 0x3a58ff, 0]], glow: 11 }, { sprite: 'spark', n: 3, life: [0.08, 0.18], size: [0.2, 0.08], speed: [10, 26], dir: 'fwd', spread: 0.25, drag: 2, color: [[0, 0xffffff, 1], [0.4, 0xbfe0ff, 0.9], [1, 0x3a58ff, 0]], glow: 8 }],
  x_rep_hit: [
    { sprite: 'flash', n: 1, life: [0.05, 0.08], size: [0.9, 1.3], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffffff, 1], [0.35, 0xd8ecff, 0.9], [1, 0x5a7cff, 0]], glow: 11 },
    { sprite: 'spark', n: 7, life: [0.18, 0.55], size: [0.28, 0.12], speed: [9, 30], dir: 'fwd', spread: 0.5, drag: 1.4, grav: 9.8, bounce: 0.4, color: [[0, 0xffffff, 1], [0.4, 0xffe2b0, 0.95], [1, 0xc05a18, 0]], glow: 8 },
    { sprite: 'dust', n: 1.5, life: [0.6, 1.3], size: [0.3, 1.5], speed: [2, 6], dir: 'fwd', spread: 0.4, drag: 2.4, wind: 0.5, earth: 0.7, color: [[0, 0x9a8c74, 0.4], [1, 0xa89c88, 0]] },
  ],
  x_charge: [{ sprite: 'flash', n: 1, life: [0.05, 0.09], size: [0.6, 1], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffffff, 0.9], [0.4, 0x9cccff, 0.7], [1, 0x3a58ff, 0]], glow: 7 }, { sprite: 'spark', n: 3, life: [0.1, 0.28], size: [0.13, 0.05], speed: [2, 7], dir: 'up', spread: 1, drag: 2, color: [[0, 0xffffff, 1], [0.4, 0xa8d2ff, 0.9], [1, 0x3a58ff, 0]], glow: 7 }],
  x_gat_muz: [{ sprite: 'flash', n: 1, life: [0.04, 0.06], size: [0.55, 0.8], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffe0d8, 1], [0.35, 0xff3a34, 0.95], [1, 0xa00818, 0]], glow: 8 }],
  x_gat_hit: [
    { sprite: 'flash', n: 1, life: [0.05, 0.08], size: [0.6, 0.9], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffe6dc, 1], [0.35, 0xff4030, 0.95], [1, 0xa00818, 0]], glow: 9 },
    { sprite: 'spark', n: 3, life: [0.15, 0.5], size: [0.2, 0.08], speed: [6, 20], dir: 'fwd', spread: 0.55, drag: 1.4, grav: 9.8, bounce: 0.3, color: [[0, 0xffe6dc, 1], [0.4, 0xff6a38, 0.95], [1, 0xa01810, 0]], glow: 7 },
    { sprite: 'puff', n: 0.5, life: [0.6, 1.4], size: [0.2, 1.1], speed: [0.8, 2], dir: 'up', spread: 0.3, drag: 1.4, wind: 0.6, grav: -0.8, color: [[0, 0x6a645e, 0.35], [1, 0x8a847c, 0]] },
  ],
  // a held beam: a white-hot spot that spits molten metal and boils off thin smoke
  x_burn: [
    { sprite: 'flash', n: 1, life: [0.08, 0.12], size: [0.8, 1.2], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffffff, 1], [0.4, 0xc8ffd8, 0.8], [1, 0x2a9a60, 0]], glow: 9 },
    { sprite: 'ember', n: 3, life: [0.3, 0.9], size: [0.17, 0.06], speed: [4, 13], dir: 'fwd', spread: 0.6, drag: 0.9, grav: 9.8, bounce: 0.3, color: [[0, 0xfff4d8, 1], [0.4, 0xffb050, 0.95], [1, 0xb03808, 0]], glow: 8 },
    { sprite: 'puff', n: 0.8, life: [0.9, 2.2], size: [0.25, 1.8], speed: [1, 2.6], dir: 'up', spread: 0.25, drag: 1, wind: 0.7, grav: -1.2, color: [[0, 0x4c4844, 0.4], [0.4, 0x6e6962, 0.24], [1, 0x8a857e, 0]] },
  ],
  // plasma: white-hot gas that goes yellow, then orange, then to thin brown smoke as it cools
  x_gas_muz: [{ sprite: 'flash', n: 1, life: [0.07, 0.11], size: [1.4, 2], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffffff, 1], [0.35, 0xffd8a0, 0.9], [1, 0xd04a10, 0]], glow: 11 }, { sprite: 'puff', n: 3, life: [0.25, 0.6], size: [0.3, 1.1], speed: [5, 14], dir: 'fwd', spread: 0.3, drag: 3.2, color: [[0, 0xffe2b8, 0.6], [0.35, 0xff8a3c, 0.35], [1, 0x5c4a40, 0]], glow: 2.4 }],
  x_gas_trail: [
    { sprite: 'puff', n: 2, life: [0.16, 0.4], size: [0.45, 1.05], speed: [1, 4], dir: 'fwd', spread: 0.6, drag: 3, radius: 0.18, color: [[0, 0xfff0d8, 0.75], [0.3, 0xffa04c, 0.5], [1, 0x9a3410, 0]], glow: 4.5 },
    { sprite: 'puff', n: 0.7, life: [0.7, 1.5], size: [0.35, 1.5], speed: [0.4, 1.4], dir: 'up', spread: 0.6, drag: 1.6, wind: 0.7, grav: -0.7, color: [[0, 0x6e625a, 0], [0.2, 0x6e625a, 0.22], [1, 0x8c847c, 0]] },
  ],
  x_gas_hit: [
    { sprite: 'flash', n: 1, life: [0.09, 0.14], size: [2.4, 3.4], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffffff, 1], [0.35, 0xffd49a, 0.9], [1, 0xd04a10, 0]], glow: 13 },
    { sprite: 'puff', n: 7, life: [0.3, 0.75], size: [0.6, 2.3], speed: [4, 11], dir: 'up', spread: 0.95, drag: 3.4, color: [[0, 0xfff0d8, 0.8], [0.3, 0xff9a48, 0.6], [0.7, 0xb0461a, 0.3], [1, 0x3c302a, 0]], glow: 4 },
    { sprite: 'ember', n: 9, life: [0.4, 1.2], size: [0.22, 0.07], speed: [5, 16], dir: 'up', spread: 0.8, drag: 1.2, grav: 9.8, bounce: 0.3, color: [[0, 0xfff4d8, 1], [0.4, 0xffb050, 0.95], [1, 0xb03808, 0]], glow: 8 },
    { sprite: 'puff', n: 3, life: [1.4, 3], size: [0.7, 3], speed: [1, 3], dir: 'up', spread: 0.4, drag: 1.1, wind: 0.8, grav: -1.1, color: [[0, 0x3e3833, 0], [0.12, 0x3e3833, 0.45], [0.5, 0x625c55, 0.25], [1, 0x827c74, 0]] },
  ],
  // a hurt engine: thin grey smoke, before anything burns
  x_haze: [{ sprite: 'puff', n: 0.9, life: [2.5, 5], size: [0.4, 2.8], speed: [1.2, 2.6], dir: 'up', spread: 0.25, drag: 0.8, wind: 0.5, grav: -1.6, radius: 0.4, color: [[0, 0x8f8b85, 0], [0.08, 0x8f8b85, 0.42], [0.5, 0x9d9992, 0.22], [1, 0xaaa69f, 0]] }],
  x_hover: [{ sprite: 'dust', n: 2, life: [0.6, 1.2], size: [0.7, 1.9], speed: [4, 9], dir: 'disc', spread: 0.3, drag: 2.2, wind: 0.5, radius: 1.8, floor: true, earth: 0.8, color: [[0, 0x9a8668, 0], [0.2, 0x9a8668, 0.2], [1, 0xb0a084, 0]] }],
  x_level: [
    { sprite: 'ring', n: 1, life: [0.7, 0.7], size: [1, 9], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xfff6d8, 1], [0.5, 0xffd060, 0.9], [1, 0xc08018, 0]], glow: 5 },
    { sprite: 'ember', n: 26, life: [0.6, 1.3], size: [0.22, 0.05], speed: [3, 8], dir: 'up', spread: 0.25, radius: 2.4, drag: 1.2, color: [[0, 0xfff6d8, 1], [0.5, 0xffd060, 0.9], [1, 0xc08018, 0]], glow: 9 },
  ],
  // through the plate: a white crack and a hard cone of sparks back the way it came
  x_gun_pen: [
    { sprite: 'flash', n: 1, life: [0.07, 0.1], size: [2.4, 3], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffffff, 1], [0.4, 0xffe6b8, 0.7], [1, 0xff9040, 0]], glow: 16 },
    { sprite: 'spark', n: 26, life: [0.2, 0.75], size: [0.5, 0.22], speed: [12, 46], dir: 'fwd', spread: 0.42, drag: 1.3, grav: 9.8, bounce: 0.45, color: HOT, glow: 11 },
    { sprite: 'puff', n: 4, life: [1.4, 3], size: [0.35, 1.9], speed: [2, 7], dir: 'fwd', spread: 0.4, drag: 2.4, wind: 0.7, grav: -0.8, color: [[0, 0x35302b, 0.7], [0.4, 0x5a554e, 0.35], [1, 0x6c675f, 0]] },
  ],
  // turned aside: a short grinding shower along the plate and the round going on, tumbling, somewhere else
  x_gun_skip: [
    { sprite: 'flash', n: 1, life: [0.04, 0.06], size: [1, 1.3], speed: [0, 0], dir: 'up', spread: 0, color: HOT, glow: 12 },
    { sprite: 'spark', n: 1, life: [0.5, 0.75], size: [0.5, 0.34], speed: [95, 130], dir: 'fwd', spread: 0.06, drag: 0.5, grav: 9.8, bounce: 0.5, color: [[0, 0xfff2d8, 1], [0.6, 0xffb060, 0.9], [1, 0xc84a10, 0]], glow: 12 },
    { sprite: 'spark', n: 11, life: [0.14, 0.42], size: [0.34, 0.16], speed: [16, 44], dir: 'fwd', spread: 0.24, drag: 1.6, grav: 9.8, bounce: 0.4, color: HOT, glow: 9 },
  ],
};
export const sounds = {
  // across country the crack has gone: a flat slam, then the hills handing it on
  x_gun_far: (sr: number, r: () => number) => SFX_KIT.far(sr, r, { len: 3.2, f0: 95, f1: 40, k: 0.13, bright: 760, paths: 3, roll: 1.3 }),
  x_arty_far: (sr: number, r: () => number) => SFX_KIT.far(sr, r, { len: 4.4, f0: 78, f1: 31, k: 0.24, bright: 480, paths: 4, roll: 2 }),
};

/** What is under a burst: a vehicle beside it and well clear of the ground means armour, then a standing building, then the ground itself. */
function surface(w: World, x: number, y: number, z: number): number {
  const g = w.ground(x, z); if (y > g + 0.9) for (const u of w.list) if (u.state !== 'dead' && u.state !== 'embarked' && u.def.cls !== 'inf' && Math.abs(u.x - x) < 6 && Math.abs(u.z - z) < 6 && y < u.y + 5) return ON.METAL;
  const c = cellAt(x, z), b = w.nav.bld[c]; if (b >= 0 && w.buildings[b] && !w.buildings[b].dead) return ON.BRICK; const s = w.map.surf[c]; if (s === S.WATER) return ON.WATER; if (s === S.ASPHALT || s === S.CONCRETE || s === S.BALLAST) return ON.HARD;
  AIR.earth[ON.SOIL] = s === S.SAND ? 0xa88c5c : s === S.DIRT ? 0x87603a : s === S.CROP ? 0x76592f : 0x6e5434; return ON.SOIL;
}
function push(v: ViewApi, id: number, dx: number, dz: number, k: number, gun = 0) { const m = v.mem.rock as Map<number, Rock>, l = Math.hypot(dx, dz) || 1; let q = m.get(id); if (!q) m.set(id, q = { a: 0, v: 0, dx: 0, dz: 0, gun: 0 }); q.dx = dx / l; q.dz = dz / l; q.v += k; q.gun = Math.max(q.gun, gun); }
const heavy = (u: Unit) => u.def.cls !== 'inf' && u.def.cls !== 'air' && u.def.cls !== 'struct';
/** The jolt fits the machine: a light carrier moves more than a tank. */
const give = (u: Unit) => (u.def.cls === 'heavy' ? 1 : 1.7);

export const ext: Ext<St> = {
  id: 'gunshock', name: 'Weight of fire', blurb: 'Heavy guns rock the vehicle that fires them. Hits show whether they went in.',
  state: () => ({ shots: 0, guns: 0, through: 0, skipped: 0 }),
  sim: { on(w, e, s) { if (e.t === 'shot') { const k = w.units.get(e.u)?.def.weapons[e.w].kind; if (k === 'shell' || k === 'missile') s.shots++; } else if (e.t === 'gunfire') s.guns++; else if (e.t === 'boom' && (e.size === 'shell' || e.size === 'small')) { const u = near(w, e.x, e.z); if (u) { if (w.time - u.hitT < 0.1) s.through++; else s.skipped++; } } } },
  view: {
    init(v, w) { v.mem.rock = new Map(); v.mem.hp = new Map(); v.mem.hits = []; v.mem.later = []; v.mem.aim = new Map(); AIR.units.length = 0; AIR.surface = (x, y, z) => surface(w, x, y, z); },
    event(v, w, e) {
      const m = v.mem;
      if (e.t === 'shot') {
        const u = w.units.get(e.u); if (!u) return; const k = u.def.weapons[e.w].kind; if (k !== 'shell' && k !== 'missile' && k !== 'sam' && k !== 'auto') return; const dx = e.tx - u.x, dz = e.tz - u.z, l = Math.hypot(dx, dz) || 1; if (k === 'shell' || k === 'missile') { m.aim.set(e.tgt, [dx / l, dz / l]); if (m.aim.size > 300) m.aim.clear(); }
        if (!heavy(u) || !v.see(u)) return; push(v, u.id, dx, dz, k === 'shell' ? 0.42 * give(u) : k === 'auto' ? 0.035 : 0.09, k === 'shell' ? 0.35 : 0); if (k === 'shell' && !u.def.pact) { v.light(u.x + dx / l * 7, u.y + 1.4, u.z + dz / l * 7, 26, [5, 2.9, 1.2], 0.22); const d = v.far(u.x, u.y, u.z); if (d < 150) v.shake(0.09 * (1 - d / 150)); }
      } else if (e.t === 'gunfire') { const u = w.units.get(e.u); if (!u || !v.see(u)) return; const r = u.rot + u.trot; push(v, u.id, Math.sin(r), Math.cos(r), 0.5, 0.6); const d = v.far(u.x, u.y, u.z); if (d < 260) v.shake(0.16 * (1 - d / 260)); }
      else if (e.t === 'boom') {
        if (e.size === 'shell' || e.size === 'small') { const u = near(w, e.x, e.z); if (u && v.see(u)) { const a = m.aim.get(u.id) ?? [Math.sin(u.rot + 2), Math.cos(u.rot + 2)]; m.hits.push({ x: e.x, y: Math.max(e.y, u.y + 1.2), z: e.z, tgt: u.id, dx: a[0], dz: a[1], t: v.time } as Hit); } }
        else if (e.size !== 'nuke') { const R = { arty: 16, bomb: 40, vehicle: 12, mine: 6, air: 0 }[e.size as 'arty'] ?? 0; for (const u of w.list) if (heavy(u) && u.state !== 'dead') { const d = dist(u.x, u.z, e.x, e.z); if (d < R && v.see(u)) push(v, u.id, e.x - u.x, e.z - u.z, 0.5 * give(u) * (1 - d / R)); } }
        // the fire goes on lighting the place after the flash has gone; a vehicle flares again as its ammunition goes
        if (e.size === 'vehicle') m.later.push([v.time + 0.18, e.x, e.y + 3, e.z, 30, 5, 0.7], [v.time + 0.85, e.x, e.y + 4, e.z, 24, 5, 0.3], [v.time + 2, e.x, e.y + 4, e.z, 22, 4, 0.3]); else if (e.size === 'bomb') m.later.push([v.time + 0.2, e.x, e.y + 8, e.z, 80, 11, 0.9]); else if (e.size === 'arty') m.later.push([v.time + 0.12, e.x, e.y + 3, e.z, 30, 4, 0.3]); if (m.later.length > 24) m.later.splice(0, m.later.length - 24);
      }
    },
    frame(v, w, _s, dt) {
      const m = v.mem, hp = m.hp as Map<number, number>;
      for (const h of m.hits as Hit[]) { const u = w.units.get(h.tgt); if (!u) continue; const was = hp.get(u.id) ?? u.def.hp, lost = (was - Math.max(0, u.hp)) / u.def.hp, through = lost > IN || u.state === 'dead'; if (heavy(u)) push(v, u.id, -h.dx, -h.dz, (through ? 0.4 : 0.2) * give(u)); if (through) { v.fx('x_gun_pen', h.x - h.dx * 1.2, h.y, h.z - h.dz * 1.2, 1, norm(-h.dx, 0.35, -h.dz)); v.light(h.x, h.y + 1, h.z, 16, [9, 7, 4.5], 0.12); } else { const s = Math.random() < 0.5 ? 1 : -1, a = 0.35 + Math.random() * 0.5, c = Math.cos(a), q = Math.sin(a) * s; v.fx('x_gun_skip', h.x, h.y + 0.3, h.z, 1, norm(h.dx * c - h.dz * q, 0.25 + Math.random() * 0.4, h.dz * c + h.dx * q)); } } m.hits.length = 0;
      if (v.every('hp', 0.1, dt)) { hp.clear(); AIR.units.length = 0; for (const u of w.list) { if (u.state === 'dead' || u.state === 'embarked') continue; if (heavy(u)) hp.set(u.id, u.hp); if (AIR.units.length < 180 && v.see(u) && v.far(u.x, u.y, u.z) < 420) AIR.units.push(u.x, u.y + 1.2, u.z); } }
      for (let i = m.later.length - 1; i >= 0; i--) { const L = m.later[i]; if (v.time < L[0]) continue; m.later.splice(i, 1); if (v.far(L[1], L[2], L[3]) < 600) v.light(L[1], L[2], L[3], L[4], [L[5], L[5] * 0.5, L[5] * 0.16], L[6]); }
      if (v.every('motor', 0.09, dt)) { let n = 0; for (const p of w.projs) if (p.w.kind !== 'shell' && n < 2 && v.far(p.x, p.y, p.z) < 260) { n++; v.light(p.x, p.y + 0.5, p.z, 13, [3.4, 2, 0.9], 0.13); } }
      // a stiff spring with a heavy damper: one nod, a small answer, still again inside a second
      const R = m.rock as Map<number, Rock>, K = m.axis ?? (m.axis = new v.THREE.Vector3()), n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; for (const [id, q] of R) {
        for (let i = 0; i < n; i++) { q.v += (-85 * q.a - 7.5 * q.v) * h; q.a += q.v * h; } q.a = clamp(q.a, -0.09, 0.09); q.gun *= Math.exp(-dt * 6); if (Math.abs(q.a) + Math.abs(q.v) * 0.1 + q.gun < 0.002) { R.delete(id); continue; }
        const vis = v.visual(id), g = vis?.group; if (!g || !g.visible) continue; const T = vis!.parts.turret; if (vis!.parts.thighL && T) { /* on legs: the feet hold and the body rocks at the waist */ const o = m.turn ?? (m.turn = new v.THREE.Quaternion()); K.set(-q.dz, 0, q.dx).applyQuaternion(T.parent!.getWorldQuaternion(o).invert()); T.quaternion.premultiply(o.setFromAxisAngle(K, q.a * 1.4)); if (q.gun > 0.01 && vis!.parts.gun) vis!.parts.gun.position.z -= q.gun; continue; } g.rotateOnWorldAxis(K.set(-q.dz, 0, q.dx), q.a); g.position.x -= q.dx * q.a * 2.2; g.position.z -= q.dz * q.a * 2.2; if (q.gun > 0.01 && vis!.parts.gun) vis!.parts.gun.position.z -= q.gun; }
    },
  },
  sound: { event(a, w, e) {
    if (e.t === 'shot') { const u = w.units.get(e.u); if (u && u.def.weapons[e.w].kind === 'shell' && a.far(u.x, u.z) > 180) a.play('x_gun_far', 0.75, { x: u.x, y: u.y, z: u.z, ref: 210, gap: 0.15 }); }
    else if (e.t === 'gunfire') { const u = w.units.get(e.u); if (u && a.far(u.x, u.z) > 200) a.play('x_arty_far', 0.8, { x: u.x, y: u.y, z: u.z, ref: 260, gap: 0.2 }); }
  } },
  probe: (_w, s) => ({ heavyShots: s.shots, gunRounds: s.guns, hitsOnArmour: s.through + s.skipped }),
};
/** the vehicle a direct hit landed on, if it landed on one */
function near(w: World, x: number, z: number): Unit | undefined { let b: Unit | undefined, bd = 4.5; for (const u of w.list) if (heavy(u) && u.state !== 'dead' && u.state !== 'embarked') { const d = dist(u.x, u.z, x, z); if (d < bd) { bd = d; b = u; } } return b; }
function norm(x: number, y: number, z: number): [number, number, number] { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }
