// What a big hit does besides damage. A tank round, a railgun slug, a heavy missile or the edge of a bomb rattles the crew it lands on: for a second and
// a half they drive slower and shoot worse. It never adds up, a new hit only starts the clock again, and it takes no health.
// The same rounds punch through walls. `struck` works out where, on the side they came from; x-scars keeps the holes and the building shader cuts them.
// The rest is drawing: plate and dust off the hull, bricks out of the wall, a short light, so a hit can be read from the usual camera.
import type { Ext } from '../sim/ext';
import type { Emitter } from '../render/fxtypes';
import type { Building, Ev, Unit, World } from '../sim/world';
import type { Weapon } from '../sim/units';
import type { ViewApi } from '../render/extview';
import { clamp, dist } from '../sim/core';
import { spotSeed } from '../render/land';
import { SFX_KIT } from './a-sfx';

/** Seconds a crew stays rattled, and what is left of their speed and aim meanwhile. */
export const RATTLE = { secs: 1.5, speed: 0.65, aim: 0.7, /** least damage on paper, before armour and range, that counts as a big hit */ from: 200, /** metres past the edge of a bomb's blast */ near: 8 };
type Boom = Extract<Ev, { t: 'boom' }>;
interface St { /** vehicle id: rattled until */ till: Map<number, number>; hits: number; near: number; punched: number }

const vehicle = (u: Unit | undefined): u is Unit => !!u && (u.def.cls === 'heavy' || u.def.cls === 'light');
const big = (w: Weapon, u?: Unit) => (w.kind === 'shell' || w.kind === 'missile') && w.dmg * (u ? w.vs[u.def.cls] : 1) >= RATTLE.from;
/** bombs, cruise missiles, rods and the other great blasts. Shells of an ordinary barrage do not count. */
const GREAT = new Set(['bomb', 'fuel', 'deep', 'nuke']);
const shaken = (w: World, u: Unit, s: St) => (s.till.get(u.id) ?? -1) > w.time;

// ---------------------------------------------------------------- walls
/** One hole: building, its own x y z and radius for the shader, then the same spot in the world and the way the wall faces there. */
export interface Punch { b: number; x: number; y: number; z: number; r: number; wx: number; wy: number; wz: number; nx: number; nz: number; /** came down through the roof */ roof: boolean }
const known = new WeakMap<Boom, Punch[]>();
/** Which buildings a burst opened and where. A round flying in opens the wall it met first, or the roof when it came from above; a blast opens the nearest face. */
export function struck(w: World, e: Boom): Punch[] {
  const had = known.get(e); if (had) return had; const L: Punch[] = []; known.set(e, L); const i = e.from;
  const R = i ? (big(i.w) ? 1.2 : 0.5) : { small: 0.35, shell: 0.95, arty: 1.7, bomb: 3.1, vehicle: 1, air: 0, mine: 0.6, nuke: 0, fuel: 1.6, deep: 0, rod: 0.9 }[e.size]; if (!R || e.size === 'air') return L;
  for (const b of w.buildings) {
    if (b.dead) continue; const dx = e.x - b.x, dz = e.z - b.z, far = Math.max(b.w, b.d) / 2 + e.r; if (Math.abs(dx) > far || Math.abs(dz) > far) continue;
    const a = b.rot * Math.PI / 2, c = Math.cos(a), n = Math.sin(a), x = dx * c - dz * n, z = dx * n + dz * c, hw = b.w / 2, hd = b.d / 2, reach = Math.max(1.2, e.r * 0.42), gap = Math.hypot(Math.max(0, Math.abs(x) - hw), Math.max(0, Math.abs(z) - hd)); if (gap > reach) continue;
    const q = spotSeed(e.x + b.id, e.z), base = w.ground(b.x, b.z), inside = gap === 0 && Math.abs(x) < hw - 1.2 && Math.abs(z) < hd - 1.2, blast = e.size === 'arty' || e.size === 'bomb'; let X = clamp(x, -hw, hw), Z = clamp(z, -hd, hd), Y = clamp(e.y - base, 0.9 + q * 0.8, b.h * 0.8), roof = false, met = false;
    if (i) { // back along its path to where it met the building
      const sx = (i.x - b.x) * c - (i.z - b.z) * n, sz = (i.x - b.x) * n + (i.z - b.z) * c, vx = x - sx, vz = z - sz; let t0 = 0, t1 = 1, ax = -1;
      for (const [s, v, h, k] of [[sx, vx, hw, 0], [sz, vz, hd, 1]] as const) { if (Math.abs(v) < 1e-6) { if (Math.abs(s) > h) t1 = -1; continue; } const p = (-h - s) / v, o = (h - s) / v, lo = Math.min(p, o), hi = Math.max(p, o); if (lo > t0) { t0 = lo; ax = k; } t1 = Math.min(t1, hi); }
      if (ax >= 0 && t0 <= t1) {
        const up = i.y + (e.y - i.y) * t0 - base; met = true; if (up > b.h * 1.05) { if (inside) { roof = true; Y = b.h * (0.74 + 0.18 * q); } else met = false; }
        else { const j = (spotSeed(w.tick * 3.7 + b.id, e.x) - 0.5) * 2.6, k = (spotSeed(e.z, w.tick * 1.9 + b.id) - 0.5) * 1.2; X = sx + vx * t0; Z = sz + vz * t0; if (ax) X = clamp(X + j, -hw + 0.6, hw - 0.6); else Z = clamp(Z + j, -hd + 0.6, hd - 0.6); Y = clamp(up + k, 0.9 + q * 0.8, b.h * 0.8); }
      }
    }
    if (!met) { if (inside && blast) { Y = b.h * (0.72 + 0.2 * q); roof = true; } else if (gap === 0) { if (hw - Math.abs(x) < hd - Math.abs(z)) X = Math.sign(x || 1) * hw; else Z = Math.sign(z || 1) * hd; } if (blast) Y = Math.max(Y, b.h * (0.25 + 0.4 * q)); }
    const side = hw - Math.abs(X) < hd - Math.abs(Z), fx = roof ? 0 : side ? Math.sign(X || 1) : 0, fz = roof ? 0 : side ? 0 : Math.sign(Z || 1);
    L.push({ b: b.id, x: X, y: Y, z: Z, r: R * (0.8 + 0.4 * q) * (met ? 1 : 1 - 0.5 * gap / reach), wx: b.x + X * c + Z * n, wy: base + Y, wz: b.z - X * n + Z * c, nx: fx * c + fz * n, nz: fz * c - fx * n, roof });
  }
  return L;
}
const TIN = new Set<Building['kind']>(['shed', 'silo', 'barn', 'tank', 'substation']);

// ---------------------------------------------------------------- particles
const HOT: Emitter['color'] = [[0, 0xfff6e0, 1], [0.35, 0xffc060, 0.95], [1, 0xc8480c, 0]], fade = (a: number, b: number, k: number): Emitter['color'] => [[0, a, k * 0.4], [0.05, a, k], [0.4, b, k * 0.62], [0.75, b, k * 0.22], [1, b, 0]], chip = (c: number): Emitter['color'] => [[0, c, 1], [0.85, c, 1], [1, c, 0]];
export const fx: Record<string, Emitter[]> = {
  /** plate and paint thrown back off the armour, white hot at first */
  x_spall: [
    { sprite: 'flash', n: 1, life: [0.09, 0.13], size: [4.6, 6.2], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffffff, 1], [0.35, 0xffe0a8, 0.8], [1, 0xff8a30, 0]], glow: 15 },
    { sprite: 'spark', n: 20, life: [0.25, 0.8], size: [0.8, 0.3], speed: [14, 44], dir: 'fwd', spread: 0.5, drag: 1.2, grav: 9.8, bounce: 0.4, color: HOT, glow: 10 },
    { sprite: 'ember', n: 9, life: [0.6, 1.5], size: [0.24, 0.08], speed: [7, 20], dir: 'fwd', spread: 0.55, drag: 0.5, grav: 9.8, bounce: 0.35, color: HOT, glow: 7 },
    { sprite: 'debris', n: 9, life: [1.4, 2.6], size: [0.26, 0.26], speed: [6, 17], dir: 'fwd', spread: 0.6, grav: 9.8, spin: 10, bounce: 0.35, color: chip(0x2a2823) },
    { sprite: 'puff', n: 5, life: [1.2, 2.6], size: [0.9, 3.6], speed: [4, 12], dir: 'fwd', spread: 0.45, drag: 2.6, wind: 0.6, grav: -0.5, color: fade(0x2b2824, 0x5d574e, 0.7) },
  ],
  /** every bit of dust the hull was carrying, let go at once */
  x_hull_dust: [{ sprite: 'dust', n: 12, life: [1.1, 2.6], size: [1.4, 4.6], speed: [4, 10], dir: 'hemi', spread: 1, drag: 3, wind: 0.6, grav: 0.4, radius: 2, earth: 0.3, color: fade(0xc8b48c, 0xd2c29e, 0.95) }],
  /** the ground jumping round the tracks */
  x_ground_slap: [
    { sprite: 'dust', n: 20, life: [1.2, 2.9], size: [1.4, 5], speed: [10, 21], dir: 'disc', spread: 0.18, drag: 3, wind: 0.5, grav: -0.05, radius: 2.6, height: 0.5, floor: true, earth: 0.35, color: fade(0xc2aa78, 0xd0be96, 1) },
    { sprite: 'ring', n: 1, life: [0.28, 0.34], size: [1.5, 9], speed: [0, 0], dir: 'up', spread: 0, floor: true, color: [[0, 0xdccfae, 0.4], [0.5, 0xdccfae, 0.2], [1, 0xdccfae, 0]] },
  ],
  /** dust still being shaken loose while the crew gets its bearings */
  x_shed_dust: [{ sprite: 'dust', n: 1.4, life: [0.5, 1.1], size: [0.4, 1.4], speed: [0.5, 1.8], dir: 'hemi', spread: 1, drag: 2, wind: 0.6, grav: 1, radius: 1.8, earth: 0.7, color: fade(0xb09a72, 0xbfac86, 0.45) }],
  /** a wall coming out at whoever fired: bricks on long arcs, then the dust from inside rolling after them */
  x_wall_brick: [
    { sprite: 'debris', n: 20, life: [2.2, 3.6], size: [0.34, 0.34], speed: [5, 17], dir: 'fwd', spread: 0.5, grav: 9.8, spin: 9, bounce: 0.28, radius: 0.5, color: chip(0x8a543c) },
    { sprite: 'debris', n: 7, life: [2.4, 3.8], size: [0.62, 0.62], speed: [3, 10], dir: 'fwd', spread: 0.45, grav: 9.8, spin: 6, bounce: 0.2, radius: 0.5, color: chip(0x9a9082) },
    { sprite: 'puff', n: 12, life: [1.6, 3.8], size: [1.4, 5.6], speed: [6, 20], dir: 'fwd', spread: 0.4, drag: 2.4, wind: 0.5, grav: 0.2, radius: 0.5, color: fade(0xb29c82, 0xc4b69c, 1) },
    { sprite: 'dust', n: 6, life: [3, 6.5], size: [1.6, 5.6], speed: [1.5, 5], dir: 'fwd', spread: 0.7, drag: 1.7, wind: 0.6, grav: 0.1, delay: [0.1, 0.5], radius: 0.8, color: fade(0xa8967c, 0xb8aa92, 0.6) },
  ],
  x_wall_tin: [
    { sprite: 'debris', n: 14, life: [1.8, 3], size: [0.5, 0.5], speed: [6, 18], dir: 'fwd', spread: 0.5, grav: 9.8, drag: 0.5, spin: 13, bounce: 0.35, radius: 0.5, color: chip(0x8c8f8c) },
    { sprite: 'spark', n: 12, life: [0.2, 0.6], size: [0.5, 0.2], speed: [10, 30], dir: 'fwd', spread: 0.5, drag: 1.3, grav: 9.8, bounce: 0.4, color: HOT, glow: 8 },
    { sprite: 'puff', n: 8, life: [1.2, 3], size: [1, 4], speed: [4, 14], dir: 'fwd', spread: 0.45, drag: 2.4, wind: 0.6, radius: 0.5, color: fade(0x7a7164, 0xa09788, 0.72) },
  ],
};

// ---------------------------------------------------------------- sound
const { Take, glide, ad, LP, BP } = SFX_KIT;
export const sounds = {
  /** a sledge on a steel door, and the hull ringing after it */
  x_slab: (sr: number, r: () => number) => { const k = new Take(sr, r, 1.5), v = k.u(0.9, 1.1); return k.blast(0, 0.004, 2).noise(0, 0.3, LP, 0.9, glide(3200, 240, 0.04), ad(0.001, 0.05, 2.4)).osc(0, 0.7, glide(118, 48, 0.07), ad(0.002, 0.13, 2.2)).ring(0.002, [[212, 0.6, 0.2], [347, 0.5, 0.26], [563, 0.34, 0.2], [911, 0.2, 0.13], [1490, 0.12, 0.08]], 0.9, v).grit(0.05, 0.8, t => 110 * Math.exp(-t / 0.25), t => 0.35 * Math.exp(-t / 0.3), 900, 5200, 0.003, 0.016).space(0.1, 0.6, 2400).out(1.5, 0.15); },
  /** masonry punched in, then coming down in ones and twos */
  x_bricks: (sr: number, r: () => number) => new Take(sr, r, 2.4).blast(0, 0.005, 1.4).noise(0, 0.5, LP, 0.8, glide(1900, 180, 0.07), ad(0.002, 0.1, 2.4)).osc(0, 0.6, glide(92, 40, 0.08), ad(0.003, 0.12, 1.3)).noise(0.03, 1.4, BP, 0.7, glide(1300, 500, 0.4), ad(0.05, 0.3, 0.5)).grit(0.08, 2.1, t => 150 * Math.exp(-t / 0.5) + 6, t => 1.1 * Math.exp(-t / 0.85), 260, 2300, 0.003, 0.014).space(0.12, 0.7, 1900).out(1.4, 0.3),
};

// ---------------------------------------------------------------- drawing
const norm = (x: number, y: number, z: number): [number, number, number] => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
function onHull(v: ViewApi, e: Boom, u: Unit) {
  const i = e.from!, [x, y, z] = v.pos(u), d = norm(i.x - x, 0, i.z - z), k = big(i.w, u) ? 1 : 0.55, r = u.def.radius * 0.6, hx = x + d[0] * r, hy = y + 1.5, hz = z + d[2] * r;
  v.fx('x_spall', hx, hy, hz, k, norm(d[0], 0.5, d[2]), k); if (k < 1) return;
  v.fx('x_hull_dust', x, y + 1.7, z); v.fx('x_ground_slap', x, y + 0.2, z, u.def.cls === 'heavy' ? 1.15 : 0.95); v.light(hx, hy + 1.4, hz, 32, [13, 8.4, 4], 0.16);
}
/** How shaken, 1 down to 0, or 0 for anybody the player may not see. */
const left = (w: World, u: Unit, s: St) => (u.state === 'active' ? clamp(((s.till.get(u.id) ?? -1) - w.time) / RATTLE.secs, 0, 1) : 0);

export const ext: Ext<St> = {
  id: 'impact', name: 'Weight of a hit', blurb: 'Big hits rattle the crew for a moment. Tank rounds and missiles punch holes in walls.',
  state: () => ({ till: new Map(), hits: 0, near: 0, punched: 0 }),
  sim: {
    second(w, s) { for (const [id, t] of s.till) if (t <= w.time) s.till.delete(id); },
    on(w, e, s) {
      if (e.t !== 'boom') return; const i = e.from; if (i || GREAT.has(e.size) || e.size === 'arty') s.punched += struck(w, e).length;
      if (i) { const u = w.units.get(i.u); if (vehicle(u) && u.state === 'active' && big(i.w, u)) { s.till.set(u.id, w.time + RATTLE.secs); s.hits++; } return; }
      if (GREAT.has(e.size)) for (const u of w.list) if (vehicle(u) && u.state === 'active' && dist(u.x, u.z, e.x, e.z) < e.r + RATTLE.near) { s.till.set(u.id, w.time + RATTLE.secs); s.near++; }
    },
    speed: (w, u, s) => (shaken(w, u, s) ? RATTLE.speed : 1),
    accuracy: (w, u, _t, s) => (shaken(w, u, s) ? RATTLE.aim : 1),
  },
  view: {
    event(v, w, e) {
      if (e.t !== 'boom') return; const i = e.from, d = v.far(e.x, e.y, e.z); if (d > 900) return;
      if (i) { const u = w.units.get(i.u); if (vehicle(u) && v.see(u)) onHull(v, e, u); if (big(i.w) && e.size !== 'air') v.smash(e.x, e.z, 3.6); }
      else if (GREAT.has(e.size) && e.size !== 'nuke') { let n = 0; for (const u of w.list) if (n < 6 && vehicle(u) && u.state === 'active' && v.see(u) && dist(u.x, u.z, e.x, e.z) < e.r + RATTLE.near) { n++; v.fx('x_hull_dust', u.x, u.y + 1.7, u.z); v.fx('x_ground_slap', u.x, u.y + 0.2, u.z, 0.8); } }
      let n = 0; for (const p of struck(w, e)) { if (n > 2) break; if (!v.seeGround(p.wx + p.nx * 3, p.wz + p.nz * 3)) continue; n++; const k = clamp(p.r / 1.2, 0.4, 1.7), b = w.buildings[p.b]; v.fx(TIN.has(b.kind) ? 'x_wall_tin' : 'x_wall_brick', p.wx + p.nx * 0.5, p.wy, p.wz + p.nz * 0.5, k > 1 ? 1 + (k - 1) * 0.4 : k, p.roof ? [0, 1, 0] : norm(p.nx, 0.38, p.nz), Math.min(1.3, k)); if (i && k > 0.6) { v.light(p.wx + p.nx * 1.5, p.wy + 0.5, p.wz + p.nz * 1.5, 24, [9, 5.4, 2.4], 0.16); if (d < 170) v.shake(0.1 * (1 - d / 170)); } }
    },
    frame(v, w, s, dt) {
      if (!s.till.size) return;
      for (const id of s.till.keys()) {
        const u = w.units.get(id); if (!u || !v.see(u)) continue; const k = left(w, u, s); if (k <= 0) continue; const g = v.visual(id); if (!g?.group?.visible) continue; const [x, y, z] = v.pos(u);
        if (v.every('sd' + id, 0.12, dt)) v.fx('x_shed_dust', x, y + 1.6, z, 1, undefined, 0.5 + k);
        const t = v.time * 31 + id; if (g.parts.turret) g.parts.turret.rotation.y += Math.sin(t) * 0.045 * k; if (g.parts.gun) g.parts.gun.rotation.x += 0.5 * k * dt + Math.sin(t * 1.31) * 0.02 * k; // the gun nods and hunts: the layer has lost the target
      }
    },
  },
  sound: {
    event(a, w, e) {
      if (e.t !== 'boom' || !e.from || !big(e.from.w)) return; const far = a.far(e.x, e.z); if (far > 340) return; const u = w.units.get(e.from.u), at = { x: e.x, y: e.y, z: e.z };
      if (vehicle(u)) a.play('x_slab', u.team === a.team ? 0.9 : 0.62, { ...at, ref: 55, gap: 0.08 }); else if (struck(w, e).length) a.play('x_bricks', 0.8, { ...at, ref: 55, gap: 0.12, delay: 0.03 });
    },
  },
  hud: {
    /** Two pairs of shaking brackets round a rattled vehicle, amber, gone as the crew recovers. */
    draw(h, w, s) {
      if (h.mapOpen || h.camDist > 300 || !s.till.size) return; const c = h.c;
      for (const id of s.till.keys()) {
        const u = w.units.get(id); if (!u || (h.team >= 0 && u.team !== h.team && u.seenT <= w.time)) continue; const k = left(w, u, s); if (k <= 0) continue; const p = h.project(u.x, u.y + 1.6, u.z), q = h.project(u.x, u.y + 1.6 + u.def.radius, u.z); if (!p.ok) continue;
        const r = Math.min(64, Math.max(15, Math.abs(q.y - p.y) * 1.25)), j = Math.sin(h.now * 55 + id) * 2.6 * k; c.save(); c.lineCap = 'round';
        for (const [col, wd] of [['rgba(20,14,6,', 4.4], ['rgba(255,190,84,', 2.2]] as const) { c.lineWidth = wd; c.strokeStyle = `${col}${Math.min(1, k * 1.8).toFixed(2)})`; for (const m of [-1, 1]) for (const [o, a] of [[0, 0.5], [6, 0.38]]) { const mid = m > 0 ? 0 : Math.PI; c.beginPath(); c.arc(p.x + j, p.y, r + o, mid - a, mid + a); c.stroke(); } }
        c.restore();
      }
    },
    tag: (w, u, s) => (left(w, u, s) > 0 ? 'Crew rattled' : ''),
    tip: (w, u, s) => (left(w, u, s) > 0 ? `Crew rattled by a big hit: ${Math.round((1 - RATTLE.speed) * 100)}% slower, ${Math.round((1 - RATTLE.aim) * 100)}% less accurate for a moment` : ''),
  },
  probe: (_w, s) => ({ crewsRattled: s.hits, byNearMiss: s.near, wallsPunched: s.punched }),
};
