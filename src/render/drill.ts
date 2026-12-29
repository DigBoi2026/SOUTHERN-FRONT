// What a squad does with itself, read from the state of its unit: who carries what, moving in bounds, opening out on bare ground, getting low
// under fire, kneeling to shoot, loading, looking about. It only decides where each man is drawn and how he holds himself; infantry.ts moves the
// body. Everyone stays within a few metres of the unit's true position, so a click on a man is a click on his squad.
import { TRENCH, trenchOf } from '../sim/trench';
import { clamp, dist, smooth, wrap } from '../sim/core';
import type { Unit, World } from '../sim/world';
import type { Pose } from './extview';
import { Infantry, type Ask, type Body, type Fallen, type Hurt, type Stance } from './infantry';

/** Where the i-th of n stands along a trench, in metres from its middle, and how far down. */
const post = (i: number, n: number) => (i - (n - 1) / 2) * Math.min(1.45, 8 / n), DEEP = 0.28;
export interface Man { late?: number; yaw?: number; x: number; z: number; y: number; rot: number; v: number; ox: number; oz: number; kneel: number; pose?: Pose; /** speed, and the place in line he was heading for */ vx?: number; vz?: number; tx?: number; tz?: number; body?: Body; /** when he last fired */ shot?: number }
interface Squad { x: number; z: number; vx: number; vz: number; fx: number; fz: number; /** how much they are moving in bounds */ bk: number; ph: number; main: number; any: number; cd: number; fired: number; hit: number; hurt: number; alarm: number; /** whose turn it is to fire the big weapon */ turn: number; n: number; /** its first man is on the lookout post */ roof?: boolean }
/** seconds a struck dog slides before its legs find the ground again */
const SKID = 0.6;
const R0 = 3;   // metres each way that a bound may take a man from his place

/** Model carried by man i. Losses come off the end, so the man with the big weapon goes last. */
export function kit(u: Unit, i: number): string {
  const id = u.def.id, e = u.team ? '_e' : ''; if (id === 'at') return (u.team ? i > 0 : i % 3 !== 0) ? id + '_b' + e : id + e; if (id === 'manpad') return i % 2 ? id + '_b' + e : id + e; if (id === 'recon' && !u.team && i) return 'recon_b'; return id + e;
}
export const KITS = ['at_b', 'manpad_b', 'recon_b'];

export class Drill {
  rigs = new Infantry(); private sq = new WeakMap<Unit, Squad>(); time = 0; far: (x: number, y: number, z: number) => number = () => 0; blob: (x: number, y: number, z: number, yaw: number, w: number, l: number, k: number) => void = () => {};
  private ask: Ask = { stance: 'stand', yaw: 0, aim: 0, calm: true, low: false, ready: false, shot: 99, burst: 99, load: 0, look: 0, up: 0, gun: 0 };

  private squadOf(u: Unit, x: number, z: number, t: number): Squad { let q = this.sq.get(u); if (!q) this.sq.set(u, (q = { x, z, vx: 0, vz: 0, fx: 1, fz: 1, bk: 0, ph: (u.id * 0.37) % 1, main: -99, any: -99, cd: u.cd[0] ?? 0, fired: u.firedT, hit: u.hitT, hurt: 0, alarm: -99, turn: 0, n: 0 })); void t; return q; }
  /** Notices shots and blows since the last frame. */
  private notice(w: World, u: Unit, q: Squad, men: Man[]) {
    const main = u.def.weapons[0], c = u.cd[0] ?? 0; if (main && c > q.cd + main.reload * 0.4) { q.main = w.time; const g = this.gunners(u, men.length); if (g.length) { const i = g[q.turn++ % g.length]; if (men[i]) men[i].shot = w.time; } else men.forEach((m, i) => (m.shot = w.time + i * 0.09)); } q.cd = c;
    if (u.firedT > q.fired) { q.fired = u.firedT; q.any = w.time; q.alarm = w.time; } if (u.sup > 0.12) q.alarm = w.time;
    if (u.hitT > q.hit) { q.hit = u.hitT; q.alarm = w.time; if (w.time - q.hurt > 0.45 && men.length) { q.hurt = w.time; const m = men[Math.floor(Math.random() * men.length)], e = u.lastAttacker >= 0 ? w.units.get(u.lastAttacker) : undefined; if (m.body) { const a = e ? wrap(Math.atan2(e.x - m.x, e.z - m.z) - m.body.yaw) : 0; this.rigs.hit(m.body, Math.cos(a) || 1, Math.sin(a) + (Math.random() - 0.5)); if (this.rigs.gory) { const d = e ? Math.hypot(e.x - m.x, e.z - m.z) || 1 : 1, gx = e ? (m.x - e.x) / d : 0, gz = e ? (m.z - e.z) / d : 0; this.rigs.gore('hit', m.x, m.y + m.body.p[0] * 1.25, m.z, gx, 0.35, gz, 1); } if (m.vx) { m.vx *= 0.35; m.vz! *= 0.35; } } } }
  }
  private gunners(u: Unit, n: number): number[] { const id = u.def.id; if (this.sq.get(u)?.roof && u.state === 'garrison' && (id === 'at' || id === 'manpad' || id === 'recon')) return [0]; /* whoever is on the roof has the launcher */ return id === 'at' ? (u.team || n < 4 ? [0] : [0, 3]) : id === 'manpad' ? (u.team || n < 3 ? [0] : [0, 2]) : id === 'recon' ? [0] : []; }
  /** The man, and the end of his weapon, that weapon i of the unit fires from. */
  muzzle(u: Unit, men: Man[], i: number, out: { set(x: number, y: number, z: number): unknown }, mz: number): boolean {
    const q = this.sq.get(u), g = this.gunners(u, men.length); let k: number; if (g.length && i === 0) k = g[(q?.turn ?? 0) % g.length]; else if (g.length && men.length > g.length) { const o = men.map((_, j) => j).filter(j => !g.includes(j)); k = o[mz % o.length]; } else k = mz % men.length;
    // the shot is drawn before the squad is told of it: the gunner whose turn it is fires now
    const b = men[k]?.body; if (!b || this.rigs.time - b.mt > 0.25) return false; out.set(b.muz[0], b.muz[1], b.muz[2]); return true;
  }

  private draw(u: Unit, m: Man, i: number, a: Ask, dt: number) {
    const key = kit(u, i), R = this.rigs; if (!m.body || m.body.rig.key !== key) { const was = m.body; m.body = R.body(key, i * 0.13, m.x, m.y, m.z, m.rot); if (was) { m.body.yaw = was.yaw; m.body.p = was.p; m.body.feet = was.feet; } }
    const far = this.far(m.x, m.y, m.z); if (far < 110 && a.stance !== 'hang') { const flat = 1 - clamp((m.body.p[0] - 0.15) / 0.6, 0, 1); this.blob(m.x, m.y, m.z, m.body.yaw, 1 + flat * 0.15, 1 + flat * 0.8, 0.42 * (1 - clamp((far - 75) / 35, 0, 1))); }
    R.man(m.body, m.x, m.y, m.z, a, dt, far);
  }
  private reset(): Ask { const a = this.ask; a.stance = 'stand'; a.aim = 0; a.calm = true; a.low = a.ready = false; a.shot = a.burst = 99; a.load = 0; a.look = a.up = 0; a.gun = 0; a.dive = false; a.spin = 0; a.skid = 0; return a; }
  private shots(w: World, u: Unit, q: Squad, m: Man, a: Ask) { const id = u.def.id, big = id === 'at' || id === 'manpad' || id === 'recon' || id === 'militia', L = u.def.weapons[0]; a.shot = m.shot === undefined ? 99 : w.time - m.shot; if (a.shot < 0) a.shot = 99; a.load = big && L ? Math.min(L.reload * 0.92, 6.4) : 0; a.burst = id === 'recon' ? 99 : big && w.time - q.main < 1.2 ? 99 : w.time - q.any; if (u.team && !u.def.beast) a.load = Math.min(a.load, 3.5); }

  /** On the end of a parachute. */
  chute(u: Unit, m: Man, i: number, dt: number) { const a = this.reset(); a.stance = 'hang'; a.yaw = m.rot; a.calm = false; this.draw(u, m, i, a, dt); }
  /** Running for a door or a ramp, or waiting his turn. */
  dash(u: Unit, m: Man, i: number, run: boolean, dt: number) { const a = this.reset(); a.yaw = m.rot; a.calm = false; a.low = run && i % 2 === 0; a.stance = run ? 'stand' : 'crouch'; this.draw(u, m, i, a, dt); }
  /** At a window. */
  window(w: World, u: Unit, men: Man[], i: number, t: Unit | undefined, dt: number, roof = false) {
    const m = men[i], q = this.squadOf(u, u.x, u.z, w.time), a = this.reset(); if (i === 0) { q.roof = roof; this.notice(w, u, q, men); } a.yaw = m.rot; a.calm = !t; a.stance = roof ? (t || w.time - q.main < 2 ? 'aim' : 'stand') : t || i % 2 ? 'lean' : 'stand'; if (u.sup > 0.5 && (i + Math.floor(w.time * 0.7)) % 3) a.stance = 'crouch'; if (t) a.aim = elevation(m, t); this.shots(w, u, q, m, a); if (u.sup > 0.5) a.calm = false; if (u.stag && u.stag.until > w.time) { a.stance = 'crouch'; a.calm = false; } this.draw(u, m, i, a, dt);
  }

  /** A squad in the open: x, z, rot are the unit's smoothed place. */
  squad(w: World, u: Unit, men: Man[], x: number, z: number, rot: number, dt: number, see: boolean, t: Unit | undefined, out: (m: Man) => boolean) {
    const q = this.squadOf(u, x, z, w.time), n = men.length, beast = !!u.def.beast; this.notice(w, u, q, men); const id = u.def.id;
    if (dt > 0) { const k = Math.min(1, dt * 8), jump = dist(x, z, q.x, q.z) > 6; q.vx += ((jump ? 0 : (x - q.x) / dt) - q.vx) * k; q.vz += ((jump ? 0 : (z - q.z) / dt) - q.vz) * k; } q.x = x; q.z = z;
    const us = Math.hypot(q.vx, q.vz), going = us > 0.8, since = w.time - q.alarm, trouble = since < 9 || (!!t && since < 30), firing = w.time - u.firedT < 1.2, air = !!t && t.def.cls === 'air' && t.y - u.y > 8, cover = u.cover !== 'open' || u.shelter === 1, still = w.time - u.stillT;
    // the shape of the squad: a loose file on the march, a wide line when there is trouble on bare ground, close in among walls
    const wide = beast ? 1 : u.cover === 'street' ? 0.85 : u.cover === 'trees' ? 1.35 : trouble ? 1.75 : going ? 0.8 : 1, deep = beast ? 1 : u.cover === 'trees' ? 1.35 : trouble ? 0.95 : going ? 1.3 : 1, e = Math.min(1, dt * 0.9); q.fx += (wide - q.fx) * e; q.fz += (deep - q.fz) * e;
    // moving in bounds: one half runs ahead while the other is down on a knee watching, then they change over
    const bound = !beast && going && trouble && n > 1 && us < 9; q.bk += clamp((bound ? 1 : 0) - q.bk, -dt * 1.4, dt * 0.9); const vr = Math.max(8, us * 1.4), h = clamp(1 - us / vr, 0.12, 0.7), T = (2 * R0) / Math.max(0.6, us * h); if (going) q.ph = (q.ph + dt / T) % 1;
    const c = Math.cos(rot), s = Math.sin(rot), hx = us > 0.5 ? q.vx / us : s, hz = us > 0.5 ? q.vz / us : c, top = Math.max(u.def.speed * 1.5, 7, q.bk > 0.1 ? vr * 1.08 : 0);
    // a blow: every man runs outward and away from it, throws himself flat, some of them rolling, and they close up again once they are on their feet
    const g = u.stag, age = g?.k === 'dive' && w.time < g.until + 2.6 ? w.time - g.t : -1, ax0 = age >= 0 && g!.x !== undefined ? x - g!.x : 0, az0 = age >= 0 && g!.z !== undefined ? z - g!.z : 0, al0 = Math.hypot(ax0, az0) || 1;
    const tr = beast ? undefined : trenchOf(w, u), sunk = tr ? DEEP * Math.min(1, (w.time - tr.t0) / TRENCH.secs) * (tr.soft ? 1 : 0.15) : 0;
    for (let i = 0; i < n; i++) {
      const m = men[i]; if (out(m)) continue; let fx = 0, fz = 0, flat = -1;
      if (age >= 0) { const wx = m.ox * c + m.oz * s + (ax0 / al0) * 1.3 + 0.01, wz = -m.ox * s + m.oz * c + (az0 / al0) * 1.3, wl = Math.hypot(wx, wz), k = (2.1 + ((i * 37) % 5) * 0.35) * smooth(0, 0.6, age) * (1 - smooth(g!.until - g!.t + 0.3, g!.until - g!.t + 2.5, age)); fx = (wx / wl) * k; fz = (wz / wl) * k; const at = 0.5 + ((i * 3) % 4) * 0.13; if (age > at && age < g!.until - g!.t + (i % 4) * 0.17) flat = age - at; } let lead = 0, hold = false; if (q.bk > 0.01) { const p = (q.ph + (i % 2) * 0.5 + (i >> 1) * 0.035) % 1; hold = p < h; lead = (hold ? R0 - (2 * R0 * p) / h : -R0 + (2 * R0 * (p - h)) / (1 - h)) * q.bk; hold &&= q.bk > 0.75; }
      const ox = tr ? post(i, n) : m.ox * q.fx, oz = tr ? 0.1 : m.oz * q.fz, C = tr ? Math.cos(tr.rot) : c, Q = tr ? Math.sin(tr.rot) : s, tx = (tr ? tr.x : x) + ox * C + oz * Q + (tr ? 0 : hx * lead + fx), tz = (tr ? tr.z : z) - ox * Q + oz * C + (tr ? 0 : hz * lead + fz), ex = tx - m.x, ez = tz - m.z, d = Math.hypot(ex, ez);
      if (d > 30) { m.x = tx; m.z = tz; m.vx = m.vz = 0; m.tx = tx; m.tz = tz; } else if (dt > 0) {
        // follow the place in line at its own speed, and close the gap; nobody shuffles over a few centimetres
        const px = m.tx === undefined ? 0 : (tx - m.tx) / dt, pz = m.tz === undefined ? 0 : (tz - m.tz) / dt, ps = Math.hypot(px, pz), slow = ps < 0.7 && d < (Math.hypot(m.vx ?? 0, m.vz ?? 0) < 0.3 ? 0.5 : 0.12); let wx = slow ? 0 : (ps > 30 ? 0 : px) + ex * 2.6, wz = slow ? 0 : (ps > 30 ? 0 : pz) + ez * 2.6; const l = Math.hypot(wx, wz), mx = age >= 0 && age < 1.2 ? Math.max(top, 8.5) : hold ? Math.min(top, 5) : top; if (l > mx) { wx *= mx / l; wz *= mx / l; } if (hold && d < 1.1 && ps < 1.6) wx = wz = 0;
        const ax = wx - (m.vx ?? 0), az = wz - (m.vz ?? 0), al = Math.hypot(ax, az), lim = (beast ? 38 : 17) * dt, k = al > lim ? lim / al : 1; m.vx = (m.vx ?? 0) + ax * k; m.vz = (m.vz ?? 0) + az * k; m.x += m.vx * dt; m.z += m.vz * dt; m.tx = tx; m.tz = tz;
      }
      const sp = Math.hypot(m.vx ?? 0, m.vz ?? 0); m.v += (sp - m.v) * Math.min(1, dt * 10); m.y = w.ground(m.x, m.z) - (tr && d < 0.8 ? sunk : 0);
      const run = m.v > 0.9, at = t ? Math.atan2(t.x - m.x, t.z - m.z) : 0; let face = t && (firing || m.v < 1) ? at : m.v > 0.8 ? Math.atan2(m.vx!, m.vz!) : hold ? Math.atan2(hx, hz) + (i % 2 ? 0.45 : -0.45) : rot + (m.ox > 0 ? 0.5 : -0.5) * (i / 5);
      const a = this.reset(); if (beast) { if (m.v > 1.2) face = Math.atan2(m.vx!, m.vz!); const g = t ? clamp(wrap(at - m.rot), -2.4, 2.4) : 0; m.yaw = (m.yaw ?? 0) + clamp(g - (m.yaw ?? 0), -6 * dt, 6 * dt); a.gun = m.yaw; if (age >= 0 && age < SKID) { /* off its feet for a moment: it slides the way it was knocked, facing as it did, claws ploughing */ a.skid = 1 - age / SKID; face = m.rot; const b = m.body; if (b && b.hurt !== u.stag!.t) { b.hurt = u.stag!.t; const h = u.stag!.x === undefined ? b.yaw + u.stag!.side * 1.2 : Math.atan2(u.stag!.x - m.x, u.stag!.z! - m.z), q = wrap(h - b.yaw); this.rigs.hit(b, Math.cos(q) * 1.15, Math.sin(q) * 2.6); } } }
      // a man running does not turn round to shoot: he looks, and keeps going
      if (!beast && t && firing && m.v > 2.5) { face = Math.atan2(m.vx!, m.vz!); a.look = clamp(wrap(at - m.rot), -1, 1); }
      m.rot += clamp(wrap(face - m.rot), -7 * dt, 7 * dt); a.yaw = m.rot; this.shots(w, u, q, m, a); if (run) m.pose = '';
      if (t) a.aim = elevation(m, t); a.calm = since > 6 && !t; a.ready = trouble; a.low = run && !beast && (u.sup > 0.18 || w.time - u.hitT < 3); if (!beast) a.stance = run ? 'stand' : this.stance(u, i, n, m, { t, air, firing, trouble, cover, since, hit: w.time - u.hitT, still, hold }, a, id);
      if (flat >= 0 && !beast) { a.stance = 'prone'; a.dive = true; a.calm = false; if (i % 2 && flat > 0.22 && flat < 0.8) a.spin = smooth(0.22, 0.8, flat) * 6.283 * (m.ox > 0 ? 1 : -1); }
      m.kneel = a.stance === 'kneel' || a.stance === 'crouch' ? 1 : a.stance === 'prone' ? 2.4 : 0; if (see) this.draw(u, m, i, a, dt);
    }
  }
  private stance(u: Unit, i: number, n: number, m: Man, s: { t?: Unit; air: boolean; firing: boolean; trouble: boolean; cover: boolean; since: number; hit: number; still: number; hold: boolean }, a: Ask, id: string): Stance {
    const second = kit(u, i).includes('_b'); if (m.pose) return m.pose as Stance;
    if (u.sup > 0.5 && s.hit < 7) return 'prone'; if (s.hold) return i % 3 === 2 ? 'crouch' : 'kneel';
    if (id === 'manpad') { // the gunner stands up to the sky; his spotter finds it for him
      const up = s.t && s.air ? clamp(elevation(m, s.t), 0.15, 1.1) : 0; if (second) { if (s.t && !s.air && s.trouble) return 'kneel'; if (s.t) { a.up = up; return i > 1 ? 'kneel' : 'stand'; } if (u.sup < 0.2) { const k = Math.sin(this.time * 0.23 + u.id + i * 2); a.calm = false; a.up = 0.42 + 0.14 * Math.sin(this.time * 0.41 + i); a.look = k * 0.85; } return s.trouble ? 'kneel' : 'stand'; }
      if (s.t && s.air) return u.sup > 0.3 ? 'kneel' : 'aim'; return s.trouble ? 'kneel' : 'stand'; }
    if (id === 'recon') { if (u.team) return s.t || s.trouble ? (u.sup > 0.3 ? 'prone' : 'kneel') : s.still > 2.5 ? 'kneel' : 'stand'; if (s.t || s.trouble || s.still > 2) return i === 0 || u.sup > 0.25 ? 'prone' : 'kneel'; return 'crouch'; }
    if (u.sup > 0.22 || s.hit < 4) return s.cover && i % 3 === 1 && !s.firing ? 'crouch' : i % 4 === 3 && !s.cover ? 'prone' : 'kneel';
    if (id === 'at' && !second && s.t) return 'kneel';
    if (s.t || s.firing) return (s.cover ? i % 4 !== 1 : i % 2 === 0) ? 'kneel' : 'aim'; void n;
    if (s.trouble) return s.cover ? (i % 2 ? 'crouch' : 'kneel') : i % 3 === 1 ? 'aim' : 'kneel'; return 'stand';
  }
  fall(m: Man | undefined, key: string, x: number, y: number, z: number, yaw: number, hurt?: Hurt): Fallen { const b = m?.body ?? this.rigs.body(key, Math.random(), x, y, z, yaw); return this.rigs.fall(b, Math.random() < 0.5 ? 1 : -1, Math.random(), hurt); }
}
const elevation = (m: Man, t: Unit) => Math.atan2(t.y + (t.def.cls === 'air' ? 1 : 1.3) - (m.y + 1.45), Math.max(4, dist(t.x, t.z, m.x, m.z)));
