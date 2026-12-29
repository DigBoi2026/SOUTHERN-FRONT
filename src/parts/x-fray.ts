// The untidy side of a battle. Now and then a missile loses its mind, corkscrews into the sky and goes off hitting nothing; tanks strike sparks from
// the bitumen when they bottom out, brake or slew; rounds whine off roads and walls. Late in a match worn-out buildings give up and come down.
// Strays, sparks and ricochets are only drawn. The buildings are real, so they are picked by the rules: empty, nobody near, never one a point leans on.
import type { Ext } from '../sim/ext';
import type { Unit, World } from '../sim/world';
import { cellAt, clamp, dist, type Rng } from '../sim/core';
import { S } from '../sim/maps';
import { hovers, WALKER } from '../sim/sides';
import type { Emitter } from '../render/fxtypes';
import type { ViewApi } from '../render/extview';

/** seconds into a match when buildings start to go, and when it is at its worst */
const LATE = 480, WORST = 960;
/** kinds that decide a point, or that set off something of their own */
const KEEP = new Set(['brewery', 'chippy', 'stadium', 'gym', 'bendingo', 'commonwelf', 'bigsnag', 'club', 'servo', 'substation', 'tank', 'copse']);
interface Stray { id: number; x: number; z: number; /** heading */ a: number; t0: number; /** seconds it lasts */ life: number; /** turns a second and how wide */ w: number; r: number; team: number }
interface St { ids: number; strays: Stray[]; /** no stray before */ calm: number; /** where shots were last fired: x, z, time */ hot: number[]; next: number; /** buildings on the way down: id, when, blows left */ going: { b: number; t: number; n: number }[]; n: { strays: number; struck: number; fell: number } }

const HOT: Emitter['color'] = [[0, 0xfffaf0, 1], [0.35, 0xffd890, 0.95], [1, 0xd0500c, 0]];
export const fx: Record<string, Emitter[]> = {
  // steel on bitumen: a low fan thrown back along the road, with a few that skip and roll
  x_fray_scrape: [
    { sprite: 'spark', n: 9, life: [0.2, 0.6], size: [0.34, 0.12], speed: [7, 22], dir: 'fwd', spread: 0.32, drag: 1.3, grav: 9.8, bounce: 0.5, radius: 0.25, color: HOT, glow: 9 },
    { sprite: 'ember', n: 2, life: [0.5, 1.1], size: [0.12, 0.05], speed: [3, 9], dir: 'fwd', spread: 0.5, drag: 0.8, grav: 9.8, bounce: 0.5, color: HOT, glow: 6 },
    { sprite: 'puff', n: 0.6, life: [0.5, 1.2], size: [0.3, 1.2], speed: [1, 3], dir: 'fwd', spread: 0.4, drag: 2, wind: 0.6, color: [[0, 0x77716a, 0.3], [1, 0x8a857e, 0]] },
  ],
  // a round off something hard: a prick of light and a pinch of sparks. The round itself is drawn going on.
  x_fray_rico: [
    { sprite: 'flash', n: 1, life: [0.04, 0.06], size: [0.7, 1], speed: [0, 0], dir: 'up', spread: 0, color: HOT, glow: 11 },
    { sprite: 'spark', n: 6, life: [0.15, 0.45], size: [0.26, 0.1], speed: [9, 28], dir: 'fwd', spread: 0.35, drag: 1.5, grav: 9.8, bounce: 0.4, color: HOT, glow: 8 },
  ],
  x_fray_motor: [
    { sprite: 'flash', n: 1, life: [0.05, 0.08], size: [1.5, 1], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xfff4dc, 1], [1, 0xff9a40, 0]], glow: 16 },
    { sprite: 'spark', n: 1.5, life: [0.3, 0.8], size: [0.3, 0.1], speed: [4, 14], dir: 'fwd', spread: 0.5, drag: 1, grav: 9.8, color: HOT, glow: 7 },
  ],
};

/** Where a stray is after t seconds: up in a widening, tightening corkscrew, leaning the way it was fired. */
const P: [number, number, number] = [0, 0, 0];
function path(s: Stray, t: number) {
  const u = t / s.life, on = 34 * t * (1 - 0.45 * u), wob = s.r * u * u, q = s.w * t * (1 + u * 0.8) * 6.2832, up = 7 * t + 13 * t * u + Math.sin(q * 0.5) * wob * 0.35, X = Math.sin(s.a), Z = Math.cos(s.a);
  P[0] = s.x + X * on + Z * Math.cos(q) * wob + X * Math.sin(q) * wob; P[1] = 3 + up; P[2] = s.z + Z * on - X * Math.cos(q) * wob + Z * Math.sin(q) * wob;
}
const clear = (w: World, x: number, z: number, m: number) => !w.list.some(u => (u.state === 'active' || u.state === 'disabled' || u.state === 'garrison') && dist(u.x, u.z, x, z) < m);
/** An empty building with nobody by it, near the fighting if there is one, and one already knocked about before a sound one. */
function choose(w: World, s: St, r: Rng) {
  let best = -1, bs = 0; for (let i = 0; i < 40; i++) {
    const b = w.buildings[r.int(w.buildings.length)]; if (b.dead || b.occ.length || KEEP.has(b.kind) || s.going.some(g => g.b === b.id)) continue;
    let near = 1e9; for (let k = 0; k < s.hot.length; k += 3) near = Math.min(near, dist(s.hot[k], s.hot[k + 1], b.x, b.z)); for (const p of w.points) for (const c of p.circles) near = Math.min(near, dist(c.x, c.z, b.x, b.z) + 40);
    if (near > 330 || !clear(w, b.x, b.z, 24 + (b.w + b.d) / 2)) continue; const v = 1.2 - near / 330 + (1 - b.hp / b.max) * 1.6; if (v > bs) { bs = v; best = b.id; }
  } return best;
}

/** heavy vehicles that ride on steel */ const steel = (u: Unit) => u.def.cls === 'heavy' && !hovers(u.def) && u.def.id !== WALKER;
interface Ride { v: number; rot: number; dip: number; /** sparks until */ on: number; side: number }

export const ext: Ext<St> = {
  id: 'fray', name: 'Strays and sparks', blurb: 'Stray missiles, ricochets, sparks off the road, and worn-out buildings falling late on.',
  state: () => ({ ids: 0, strays: [], calm: 45, hot: [], next: LATE, going: [], n: { strays: 0, struck: 0, fell: 0 } }),
  sim: {
    on(w, e, s, r) {
      if (e.t !== 'shot') return; const u = w.units.get(e.u); if (!u) return; const k = u.def.weapons[e.w]?.kind;
      if (w.tick % 5 === 0) { s.hot.push(u.x, u.z, w.time); if (s.hot.length > 36) s.hot.splice(0, 3); }
      if (w.time < s.calm || w.mission || (k !== 'missile' && k !== 'sam' && !r.chance(0.01))) return; if (!r.chance(0.3)) return;
      // it leaves from near the fighting, not from the unit itself, so it gives nobody away
      s.calm = w.time + r.range(22, 60); s.n.strays++; const c = r.range(0, 6.28), m = r.range(15, 45);
      s.strays.push({ id: ++s.ids, x: u.x + Math.cos(c) * m, z: u.z + Math.sin(c) * m, a: Math.atan2(e.tx - u.x, e.tz - u.z) + r.range(-0.9, 0.9), t0: w.time, life: r.range(3.2, 5.4), w: r.range(0.5, 1) * (r.chance(0.5) ? 1 : -1), r: r.range(14, 34), team: u.team });
    },
    second(w, s, r) {
      while (s.strays.length && w.time - s.strays[0].t0 > 8) s.strays.shift(); while (s.hot.length && w.time - s.hot[2] > 40) s.hot.splice(0, 3); if (w.mission || w.rules.sandbox) return;
      if (w.time > s.next) { const b = choose(w, s, r), k = clamp((w.time - LATE) / (WORST - LATE), 0, 1); s.next = w.time + (b < 0 ? 5 : r.range(26, 44) * (1 - 0.6 * k)); if (b >= 0) s.going.push({ b, t: w.time, n: 1 + r.int(2) }); }
      for (const g of s.going) {
        if (w.time < g.t) continue; const b = w.buildings[g.b]; if (b.dead) { g.n = -1; continue; }
        if (b.occ.length || !clear(w, b.x, b.z, 16 + (b.w + b.d) / 2)) { g.t = w.time + 4; continue; }   // somebody has come up to it since: it holds
        if (g.n > 0) { g.n--; s.n.struck++; w.hurtBuilding(b, Math.max(b.max * 0.2, (b.hp - b.max * 0.12) / (g.n + 1)), -1, 0, undefined, 'collapse'); w.ev({ t: 'boom', x: b.x + r.range(-0.3, 0.3) * b.w, y: w.ground(b.x, b.z) + b.h * r.range(0.5, 0.9), z: b.z + r.range(-0.3, 0.3) * b.d, size: 'shell', r: 5 }); g.t = w.time + (g.n ? r.range(2, 4) : r.range(6, 14)); }
        else { s.n.fell++; w.hurtBuilding(b, b.max * 1.5, -1, 0, undefined, 'collapse'); g.n = -1; }
      }
      s.going = s.going.filter(g => g.n >= 0);
    },
  },
  view: {
    init(v) { v.mem.ride = new Map<number, Ride>(); v.mem.fly = new Map<number, number>(); },
    frame(v: ViewApi, w, s, dt) {
      const T = w.time - 0.05 * (1 - v.host.al), fly = v.mem.fly as Map<number, number>;
      for (const m of s.strays) {
        const from = fly.get(m.id) ?? 0; if (from < 0) continue; const now = Math.min(m.life, T - m.t0), g = v.ground(m.x, m.z); let t = from;
        for (let i = 0; i < 24 && t < now; i++) { t = Math.min(now, t + 0.028); path(m, t); const [x, y, z] = P; if (y < 60 && !v.seeGround(x, z)) continue; v.fx('missile_trail', x, g + y, z, 1.25); if (t >= now - 0.03) { path(m, Math.max(0, t - 0.05)); const dx = P[0] - x, dy = P[1] - y, dz = P[2] - z, l = Math.hypot(dx, dy, dz) || 1; v.fx('x_fray_motor', x, g + y, z, 1, [dx / l, dy / l, dz / l]); } }
        fly.set(m.id, t);
        if (now >= m.life) { path(m, m.life); fly.set(m.id, -1); v.fx('explosion_air', P[0], g + P[1], P[2], 1.3); v.light(P[0], g + P[1], P[2], 90, [9, 5, 2], 0.35); }
      }
      if (dt <= 0) return; const R = v.mem.ride as Map<number, Ride>;
      for (const u of w.list) {
        const st = steel(u), hv = !st && hovers(u.def); if ((!st && !hv) || u.state !== 'active' || Math.abs(u.speed) < 2.5) continue; const [x, y, z, rot] = v.pos(u); if (v.far(x, y, z) > 260 || !v.see(u)) continue; const f = w.map.surf[cellAt(x, z)];
        const q = R.get(u.id) ?? { v: u.speed, rot, dip: 0, on: 0, side: 1 }; R.set(u.id, q); const turn = Math.abs(rot - q.rot) / dt, brake = Math.abs(u.speed - q.v) / dt; q.rot = rot; q.v = u.speed; if (f !== S.ASPHALT && f !== S.CONCRETE) { q.on = 0; continue; }
        const X = Math.sin(rot), Z = Math.cos(rot), L = u.def.radius * 0.8, dip = (v.ground(x + X * L, z + Z * L) + v.ground(x - X * L, z - Z * L)) / 2 - v.ground(x, z);   // a hollow under the hull, or a crest to ground on
        const p = hv ? 0.1 + clamp(Math.abs(dip) * 3, 0, 1) : 0.16 + clamp(Math.abs(dip) * 4, 0, 1.2) + clamp(turn * 0.8, 0, 0.8) + clamp(brake * 0.06, 0, 0.5); if (v.time > q.on && Math.random() < p * dt) { q.on = v.time + 0.15 + Math.random() * (hv ? 0.3 : 0.55); q.side = Math.random() < 0.5 ? -1 : 1; v.mem.scr = [x, z]; }
        if (v.time < q.on && v.every('s' + u.id, 0.035, dt)) { const b = u.speed < 0 ? 1 : -1, o = hv ? 0.3 : u.def.radius * 0.5, a = Math.random() * L - L * 0.6, sx = x + Z * o * q.side + X * a, sz = z - X * o * q.side + Z * a; v.fx('x_fray_scrape', sx, v.ground(sx, sz) + 0.12, sz, 1, [X * b * 0.95 + Z * q.side * 0.2, 0.22, Z * b * 0.95 - X * q.side * 0.2], 0.8); if (Math.random() < 0.3) v.light(sx, v.ground(sx, sz) + 0.6, sz, 7, [3, 1.7, 0.6], 0.08); }
      }
    },
  },
  sound: {
    event(a, w, e) {   // the whine of a miss off something hard; hits on armour have their own
      if (e.t !== 'shot' || e.hit || Math.random() > 0.3) return; const u = w.units.get(e.u), k = u?.def.weapons[e.w]?.kind; if (!u || (k !== 'bullet' && k !== 'auto') || a.far(e.tx, e.tz) > 160 || (a.team >= 0 && !w.visibleCell(a.team as 0 | 1, e.tx, e.tz))) return; const c = cellAt(e.tx, e.tz), f = w.map.surf[c];
      if (f === S.ASPHALT || f === S.CONCRETE || w.nav.bld[c] >= 0) a.play('ricochet', 0.4, { x: e.tx, y: e.ty, z: e.tz, ref: 32, gap: 0.12, delay: 0.05 + Math.random() * 0.3, rate: 0.85 + Math.random() * 0.4 });
    },
    frame(a, w, s) {
      const done = (a.mem.done ??= new Set<number>()) as Set<number>, up = (a.mem.up ??= new Set<number>()) as Set<number>;
      for (const m of s.strays) { const t = w.time - m.t0; if (!up.has(m.id)) { up.add(m.id); if (a.far(m.x, m.z) < 500) a.play('missile', 0.5, { x: m.x, y: w.ground(m.x, m.z) + 30, z: m.z, ref: 70, rate: 1.15 }); } if (t >= m.life - 0.1 && !done.has(m.id)) { done.add(m.id); path(m, m.life); a.play('explosion_small', 0.8, { x: P[0], y: w.ground(m.x, m.z) + P[1], z: P[2], ref: 120, rate: 0.9 }); } }
    },
  },
  probe: (w, s) => ({ minutes: Math.round(w.time / 60), strays: s.n.strays, struck: s.n.struck, fell: s.n.fell, ruins: w.buildings.filter(b => b.dead).length, of: w.buildings.length }),
};
