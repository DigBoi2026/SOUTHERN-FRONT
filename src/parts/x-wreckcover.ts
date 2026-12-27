// Wrecks as cover, and wrecks out of the way.
// Infantry close behind a knocked-out or burnt-out vehicle take less direct fire from its far side: 25 % less behind a heavy hull, 20 % behind a light one.
// A heavy vehicle that drives into a light wreck slews it aside and is slowed while it does.
import type { Ext } from '../sim/ext';
import { GOOD, JOB, tag } from './x-tags';
import type { Unit, World } from '../sim/world';
import { SIZE, clamp, dist } from '../sim/core';

/** One hull on the ground. x-wrecks draws them for the whole battle, so this list outlives w.list. The cap is far above what one battle leaves. */
interface Wreck { id: number; x: number; z: number; rot: number; r: number; heavy: boolean; /** stops fire: a ground vehicle on the ground, not an aircraft, a fort or something hit under its parachute */ hull: boolean; dead: boolean; /** scripted units are never pushed */ fixed: boolean; /** last time it was pushed */ t: number }
interface St {
  wrecks: Wreck[];
  /** squads whose wreck just stood between them and a shot: time and wreck */ shelter: Map<number, { t: number; k: Wreck }>;
  /** vehicles pushing a wreck: until when, and which wreck */ shove: Map<number, { t: number; k: Wreck }>;
  shots: number; stopped: number; shoves: number; metres: number; slowed: number;
}
const KEEP = 240, REACH = 5, SLOW = 0.55, HOLD = 0.4;
const cut = (k: Wreck) => (k.heavy ? 0.25 : 0.2);

/** The wreck standing between a squad and a shooter, close to the squad. Aircraft shoot over the top. */
function shield(w: World, u: Unit, by: Unit | undefined, s: St): Wreck | null {
  if (!by || u.def.cls !== 'inf' || u.state !== 'active' || by.def.cls === 'air') return null;
  const dx = by.x - u.x, dz = by.z - u.z, d = Math.hypot(dx, dz); if (d < 6) return null;
  let best: Wreck | null = null;
  for (const k of s.wrecks) {
    if (!k.hull) continue; const kx = k.x - u.x, kz = k.z - u.z, R = k.r + REACH; if (Math.abs(kx) > R || Math.abs(kz) > R) continue;
    const along = (kx * dx + kz * dz) / d, off = Math.abs(kx * dz - kz * dx) / d;
    if (along < 1.5 || along > R || off > k.r * 0.9 || d < along + k.r) continue;
    if (!best || (k.heavy && !best.heavy)) best = k;
  }
  return best;
}
/** Whoever this squad has to worry about right now. */
const threat = (w: World, u: Unit) => { const a = w.time - u.hitT < 6 && u.lastAttacker >= 0 ? w.units.get(u.lastAttacker) : undefined; if (a && a.state !== 'dead') return a; const t = u.tgt[0] ?? u.tgt[1]; return t == null ? undefined : w.units.get(t); };
/** Reach of a hull from its centre in a given direction: about as long as its radius each way, and 0.42 of that wide. */
const reach = (r: number, rot: number, dir: number) => Math.hypot(r * Math.cos(dir - rot), r * 0.42 * Math.sin(dir - rot));

function push(w: World, u: Unit, k: Wreck, s: St) {
  const g = u.speed < 0 ? -1 : 1, hx = Math.sin(u.rot) * g, hz = Math.cos(u.rot) * g, dx = k.x - u.x, dz = k.z - u.z, along = dx * hx + dz * hz; if (along < 0.5) return;
  const lat = dx * hz - dz * hx, dir = Math.atan2(dx, dz), across = Math.atan2(hz, -hx); if (Math.abs(lat) > u.def.radius * 0.42 + reach(k.r, k.rot, across) + 0.4) return;
  // The engine holds vehicles a full radius away from a knocked-out hull and slides them round it. On a collision course, take that nudge back so steel meets steel.
  let d = Math.hypot(dx, dz); const keep = (u.def.radius + k.r) * 0.95;
  if (!k.dead && d < keep + 0.02) { const p = Math.max(0, Math.min(0.22, (keep - d) * 0.5)), nx = dx / d, nz = dz / d, x = u.x + (nx * 2 - nz * 0.3) * p, z = u.z + (nz * 2 + nx * 0.3) * p; if (w.nav.passable(1, x, z)) { u.x = x; u.z = z; u.y = w.ground(x, z); d = dist(x, z, k.x, k.z); } }
  const R = reach(u.def.radius, u.rot, dir) + reach(k.r, k.rot, dir); if (d > R) return;
  // Off to whichever side it already lies, sliding forward a little; straight ahead when that side is blocked.
  const side = lat > 0.05 || (lat > -0.05 && k.id % 2 === 0) ? 1 : -1, step = Math.min(0.32, R - d + 0.08);
  for (const [a, b, turn] of [[0.8, 0.6, side], [0.15, 1, side], [-0.8, 0.6, -side]] as const) {
    const x = clamp(k.x + (hz * side * a + hx * b) * step, 6, SIZE - 6), z = clamp(k.z + (-hx * side * a + hz * b) * step, 6, SIZE - 6); if (!w.nav.passable(1, x, z)) continue;
    if (w.time - k.t > 3) s.shoves++; s.metres += dist(x, z, k.x, k.z); k.x = x; k.z = z; k.rot += turn * 0.025; k.t = w.time;
    if (!k.dead) { const q = w.units.get(k.id); if (q) { q.x = x; q.z = z; q.y = w.ground(x, z); q.rot = k.rot; } }
    s.shove.set(u.id, { t: w.time + HOLD, k }); return;
  }
}

/** A burnt-out hull is still steel: a vehicle that runs into one is held off it and slides round the side it was already on. Heavy vehicles shove light hulls instead (push).
 *  With no room to slide either way it may squeeze over, so a wreck in a lane never shuts the lane. Squads are left alone: they shelter against it. */
function block(w: World, u: Unit, k: Wreck) {
  const dx = u.x - k.x, dz = u.z - k.z, r = (u.def.radius + k.r) * 0.8; if (Math.abs(dx) > r || Math.abs(dz) > r) return; const d = Math.hypot(dx, dz) || 0.01; if (d >= r) return;
  const g = u.speed < 0 ? -1 : 1, hx = Math.sin(u.rot) * g, hz = Math.cos(u.rot) * g; if (dx * hx + dz * hz > 0) return; // already leaving
  const nx = dx / d, nz = dz / d, lat = hx * nz - hz * nx, side = lat > 0.02 || (lat > -0.02 && k.id % 2 === 0) ? 1 : -1, out = Math.min(0.6, r - d), go = Math.abs(u.speed) * 0.035;
  for (const s of [side, -side]) { const x = clamp(u.x + nx * out + nz * s * go, 3, SIZE - 3), z = clamp(u.z + nz * out - nx * s * go, 3, SIZE - 3); if (!w.nav.passable(1, x, z)) continue; u.x = x; u.z = z; u.y = w.ground(x, z); return; }
}

const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

export const ext: Ext<St> = {
  id: 'wreckcover', name: 'Wrecks as cover', blurb: 'Squads shelter behind wrecks. Heavy vehicles shove light wrecks aside.',
  state: () => ({ wrecks: [], shelter: new Map(), shove: new Map(), shots: 0, stopped: 0, shoves: 0, metres: 0, slowed: 0 }),
  sim: {
    tick(w, s) {
      if (!s.wrecks.length) return;
      for (const u of w.list) if (u.def.cls === 'heavy' && u.state === 'active' && Math.abs(u.speed) > 1) for (const k of s.wrecks) if (k.hull && !k.heavy && !k.fixed && Math.abs(k.x - u.x) < 9 && Math.abs(k.z - u.z) < 9) push(w, u, k, s);
      for (const u of w.list) if ((u.def.cls === 'heavy' || u.def.cls === 'light') && u.state === 'active' && !u.script && Math.abs(u.speed) > 1) for (const k of s.wrecks) if (k.dead && k.hull && (k.heavy || k.fixed || u.def.cls !== 'heavy') && Math.abs(k.x - u.x) < 9 && Math.abs(k.z - u.z) < 9) block(w, u, k);
      for (const [id, q] of s.shove) if (q.t < w.time) s.shove.delete(id); else s.slowed++;
    },
    second(w, s) { for (const [id, q] of s.shelter) if (w.time - q.t > 4) s.shelter.delete(id); },
    on(w, e, s) {
      if (e.t === 'shot') { const u = w.units.get(e.tgt); if (!u || u.def.cls !== 'inf' || u.state !== 'active') return; const k = shield(w, u, w.units.get(e.u), s); s.shots++; if (k) { if (e.hit) s.stopped++; s.shelter.set(u.id, { t: w.time, k }); } return; }
      if (e.t === 'recovered') { s.wrecks = s.wrecks.filter(k => k.id !== e.u); return; }
      if (e.t !== 'died' || e.how === 'men') return; const u = w.units.get(e.u); if (!u) return; const old = s.wrecks.find(k => k.id === u.id); if (old) { old.dead = u.state === 'dead'; if (old.dead) { s.wrecks.splice(s.wrecks.indexOf(old), 1); s.wrecks.push(old); } return; }
      s.wrecks.push({ id: u.id, x: u.x, z: u.z, rot: u.rot, r: u.def.radius, heavy: u.def.cls === 'heavy', hull: (u.def.cls === 'heavy' || u.def.cls === 'light') && u.y - w.ground(u.x, u.z) < 1.5, dead: u.state === 'dead', fixed: !!u.script, t: -99 }); if (s.wrecks.length > KEEP) { const i = s.wrecks.findIndex(k => k.dead); if (i >= 0) s.wrecks.splice(i, 1); }
    },
    damage(w, u, by, area, s) { if (area || !by || u.def.cls !== 'inf') return 1; const k = shield(w, u, by, s); return k ? 1 - cut(k) : 1; },
    speed(w, u, s) { const q = s.shove.get(u.id); return q && q.t >= w.time ? SLOW : 1; },
  },
  view: {
    init(v) { v.mem.obj = new Map(); v.mem.hit = new Map(); },
    event(v, w, e, s) {
      // Burnt-out models belong to the renderer and never move again, so remember each one and slide it ourselves.
      if (e.t === 'died' && e.how === 'boom') { const k = s.wrecks.find(q => q.id === e.u), g = v.visual(e.u)?.group; if (k?.hull && g) v.mem.obj.set(k.id, { g, rot: k.rot, x: k.x, z: k.z, seen: true }); return; }
      // A shot at a sheltered squad strikes sparks off the near side of the hull: this is what the cover looks like.
      if (e.t !== 'shot') return; const q = s.shelter.get(e.tgt); if (!q || w.time - q.t > 0.3) return; const u = w.units.get(e.tgt), by = w.units.get(e.u); if (!u || !by || !v.see(u) || v.far(u.x, u.y, u.z) > 260 || v.time - (v.mem.hit.get(q.k.id) ?? -9) < 0.3) return; v.mem.hit.set(q.k.id, v.time);
      const a = Math.atan2(by.x - q.k.x, by.z - q.k.z), n = reach(q.k.r, q.k.rot, a) * 0.95, j = (Math.random() - 0.5) * 1.6, x = q.k.x + Math.sin(a) * n + Math.cos(a) * j, z = q.k.z + Math.cos(a) * n - Math.sin(a) * j; v.fx('hit_metal', x, v.ground(x, z) + 0.8 + Math.random() * 1.1, z, 1, [Math.sin(a) * 0.9, 0.43, Math.cos(a) * 0.9]);
    },
    frame(v, w, s, dt) {
      for (const k of s.wrecks) {
        const o = v.mem.obj.get(k.id); if (!o || (Math.abs(o.x - k.x) < 0.01 && Math.abs(o.z - k.z) < 0.01 && o.rot === k.rot)) continue;
        // A wreck pushed out of sight stays where it was last seen: a moved one would give the tank away.
        if (!v.seeGround(k.x, k.z) && !v.seeGround(o.x, o.z)) { o.seen = false; continue; }
        const f = o.seen ? 1 - Math.exp(-dt * 14) : 1, turn = (k.rot - o.rot) * f; o.seen = true; const x = o.x + (k.x - o.x) * f, z = o.z + (k.z - o.z) * f; o.g.position.y += v.ground(x, z) - v.ground(o.x, o.z); o.g.position.x += x - o.x; o.g.position.z += z - o.z; o.g.quaternion.premultiply(new v.THREE.Quaternion().setFromAxisAngle(new v.THREE.Vector3(0, 1, 0), turn)); o.g.userData.moved = true; /* x-wrecks draws it from here on */ o.x = x; o.z = z; o.rot = Math.abs(k.rot - o.rot - turn) < 0.001 ? k.rot : o.rot + turn;
      }
      for (const o of v.mem.obj.keys()) if (!s.wrecks.some(k => k.id === o)) v.mem.obj.delete(o);
      // Dragged steel: dust and a scar in the ground while it is moving.
      for (const [id, q] of s.shove) { const u = w.units.get(id); if (!u || !v.see(u) || v.far(q.k.x, u.y, q.k.z) > 260) continue; if (v.every('d' + id, 0.16, dt)) { v.fx('dust_wheel', q.k.x, v.ground(q.k.x, q.k.z) + 0.3, q.k.z, 1.1); v.splat(q.k.x, q.k.z, 1.6, 0, 0.16); } if (v.every('s' + id, 0.3, dt)) { const x = (u.x + q.k.x) / 2, z = (u.z + q.k.z) / 2; v.fx('hit_metal', x, v.ground(x, z) + 0.7, z, 0.7, [0, 1, 0]); } }
      // A short bar on the ground between the squad and the hull while the hull is taking fire for them.
      for (const [id, q] of s.shelter) { const u = w.units.get(id), left = 1 - (w.time - q.t) / 2.5; if (left <= 0 || !u || u.state !== 'active' || !v.see(u)) continue; const [x, , z] = v.pos(u), d = dist(x, z, q.k.x, q.k.z); if (d > q.k.r + REACH + 1 || d < 1) continue; const nx = (q.k.x - x) / d, nz = (q.k.z - z) / d, a = Math.max(0.8, d - q.k.r * 0.7), h = q.k.r * 0.75; v.line(x + nx * a - nz * h, z + nz * a + nx * h, x + nx * a + nz * h, z + nz * a - nx * h, 0.16, [0.94, 0.87, 0.6, 0.85 * Math.min(1, left * 2)]); }
    },
  },
  sound: {
    /** one scrape for each wreck shoved, never closer together than two seconds */
    frame(a, w, s) { a.mem.t ??= new Map(); for (const [id, q] of s.shove) { const u = w.units.get(id); if (!u || (a.team >= 0 && u.team !== a.team && u.seenT <= w.time) || a.far(q.k.x, q.k.z) > 180 || w.time - (a.mem.t.get(q.k.id) ?? -99) < 6 || w.time - (a.mem.last ?? -99) < 2) continue; a.mem.t.set(q.k.id, w.time); a.mem.last = w.time; a.play('metal_hit', 0.55, { x: q.k.x, z: q.k.z, y: u.y + 1, rate: 0.6, ref: 25 }); } },
  },
  hud: {
    tag: tag('wreckcover', t => (t === 'Behind wreck' ? GOOD : JOB), (w, u, s) => { if (s.shove.has(u.id)) return 'Shoving wreck'; return u.def.cls === 'inf' && s.wrecks.length && shield(w, u, threat(w, u), s) ? 'Behind wreck' : ''; }),
    tip(w, u, s) { if (u.def.cls !== 'inf' || u.state !== 'active') return ''; let b: Wreck | null = null, bd = 99; for (const k of s.wrecks) { const d = dist(k.x, k.z, u.x, u.z); if (k.hull && d > 1.5 && d < k.r + REACH && d < bd) { b = k; bd = d; } } return b ? `Wreck to the ${POINTS[Math.round((Math.atan2(b.x - u.x, u.z - b.z) / Math.PI) * 4 + 8) % 8]}: ${cut(b) * 100}% less direct fire from there` : ''; },
  },
  probe: (w, s) => ({ wrecks: s.wrecks.filter(k => k.hull).length, shotsAtInfantry: s.shots, hitsSoftened: s.stopped, wrecksShoved: s.shoves, metresShoved: Math.round(s.metres), secondsSlowed: Math.round(s.slowed / 20) }),
};
