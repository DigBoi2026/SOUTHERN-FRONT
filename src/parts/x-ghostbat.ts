// What the Ghost Bat wing looks and sounds like. The rules live in sim/ghostbat.ts; nothing here changes a fight.
import { DT, SIZE as WORLD, clamp, lerp, wrap } from '../sim/core';
import { BATS, type Bat } from '../sim/ghostbat';
import type { Ext } from '../sim/ext';
import type { World } from '../sim/world';
import type { Batch, ViewApi } from '../render/extview';
import type { Emitter } from '../render/fxtypes';
import { Geo, MAT } from '../render/kit';
import { models as AIR } from './aircraft';
import { SFX_KIT } from './a-sfx';

const MAX = 24, SIZE = 1.7 /* over true size, so they read from the usual height at this speed */, NOZZLE = -5.9 * SIZE, TIP = 3.9 * SIZE, TIPZ = -2.2 * SIZE, WING = 1.9 * SIZE;
type Keys = [number, number, number][]; type V3 = [number, number, number];
const pale = (k: number): Keys => [[0, 0xf4f2ec, k * 0.5], [0.05, 0xf4f2ec, k], [0.5, 0xe6e4dc, k * 0.5], [1, 0xdcdad2, 0]];
export const fx: Record<string, Emitter[]> = {
  /** burner flame. Each puff lives a few hundredths of a second, so at this speed they make one tapering tongue ten metres long */
  x_bat_burn: [{ sprite: 'fire', n: 1, life: [0.05, 0.075], size: [0.9, 0.42], speed: [0, 1], dir: 'fwd', spread: 0.05, color: [[0, 0xfff4e0, 1], [0.3, 0xffc070, 0.95], [0.7, 0xff8030, 0.7], [1, 0xc04818, 0]], glow: 7 }],
  /** thin brown-grey exhaust that hangs in the lane, so you can see where they went */
  x_bat_wake: [{ sprite: 'puff', n: 1, life: [1.4, 2.6], size: [1.3, 3.2], speed: [0, 1], dir: 'fwd', spread: 0.3, drag: 1.2, wind: 0.4, color: [[0, 0x8c867c, 0.06], [0.08, 0x8c867c, 0.17], [0.5, 0x9a958c, 0.09], [1, 0xa6a198, 0]] }],
  x_bat_vapour: [{ sprite: 'puff', n: 1, life: [0.7, 0.95], size: [0.62, 1.05], speed: [0, 0.2], dir: 'fwd', spread: 0.2, drag: 1, wind: 0.2, color: pale(0.34) }],
  /** what the noise and the wash lift off dry ground under them: two low sheets, left and right of the lane */
  x_bat_dust: [{ sprite: 'dust', n: 3, life: [1.6, 3.4], size: [2.6, 8.5], speed: [5, 22], dir: 'side', spread: 0.3, drag: 1.7, wind: 0.5, radius: 5, height: 0.8, floor: true, earth: 0.5, color: [[0, 0xa89a80, 0], [0.12, 0xa89a80, 0.3], [0.5, 0xb6aa92, 0.17], [1, 0xb6aa92, 0]] }],
  x_dart_smoke: [{ sprite: 'puff', n: 1, life: [1.5, 3], size: [0.75, 2.3], speed: [0, 1.2], dir: 'fwd', spread: 0.3, drag: 1.4, wind: 0.5, color: [[0, 0xffd9a8, 0.8], [0.03, 0xf4f2ec, 0.8], [0.45, 0xe4e2da, 0.42], [1, 0xd8d6ce, 0]] }],
  x_dart_burn: [{ sprite: 'fire', n: 1, life: [0.05, 0.1], size: [1.1, 0.5], speed: [0, 1], dir: 'fwd', spread: 0.1, color: [[0, 0xffffff, 1], [0.5, 0xffc878, 1], [1, 0xff7a20, 0]], glow: 11 }],
  x_bat_fall: [{ sprite: 'fire', n: 1, life: [0.3, 0.8], size: [1.2, 3], speed: [1, 4], dir: 'hemi', spread: 1, drag: 1.2, color: [[0, 0xfff0c8, 1], [0.35, 0xff9a30, 0.95], [1, 0x481408, 0]], glow: 6, soot: 1 }, { sprite: 'puff', n: 1, life: [2.6, 5.5], size: [1.6, 5.4], speed: [0.5, 2.4], dir: 'hemi', spread: 1, drag: 1, wind: 0.7, grav: -0.4, color: [[0, 0x1c1a18, 0], [0.05, 0x1c1a18, 0.85], [0.5, 0x3c3833, 0.55], [1, 0x5a554e, 0]] }],
};
const rocket = () => { const g = new Geo(); g.mat(MAT.FLAT, 0xdcdcd4).cyl(0, 0, 0, 0.12, 0.12, 2.6, 'z', 8).cyl(0, 0, 1.5, 0.12, 0.02, 0.45, 'z', 8).mat(MAT.FLAT, 0x6c7276); for (const r of [0.785, -0.785]) g.push(0, 0, -1.05, 0, 0, r).box(0, 0, 0, 0.9, 0.04, 0.42).pop(); return g.mat(MAT.LIGHT, 0xffc070).cyl(0, 0, -1.34, 0.1, 0.1, 0.06, 'z', 8); };

// ---- sound
const { Take, glide, smooth, LP, HP, BP } = SFX_KIT;
/** Seconds into the recording at which the jet is nearest. */
const PEAK = 2.5;
export const sounds = {
  /** One jet flat out at fifty metres: a thin howl running at you, everything at once as it goes over, then the tearing roar it was outrunning, falling in pitch. */
  x_bat_pass: (sr: number, r: () => number) => {
    const k = new Take(sr, r, 6), c = 0.42, dop = (t: number) => { const x = (t - PEAK) / c; return 1 / (1 + 0.44 * x / Math.sqrt(1 + x * x)); }, near = (t: number) => 1 / Math.sqrt(1 + ((t - PEAK) / c) ** 2), ends = (t: number) => smooth(0, 0.9, t) * (1 - smooth(4.6, 5.9, t));
    const front = (t: number) => near(t) ** 1.25 * (1 - 0.88 * smooth(PEAK - 0.05, PEAK + 0.4, t)) * ends(t), rear = (t: number) => (t < PEAK ? near(t) ** 1.7 : Math.max(near(t) ** 1.1, 0.6 * Math.exp(-(t - PEAK) / 1.1))) * ends(t);
    for (const [f, g] of [[1480, 0.2], [2230, 0.13], [3370, 0.07]]) k.osc(0, 6, t => f * dop(t), t => front(t) * g).noise(0, 6, BP, 20, t => f * dop(t), t => front(t) * g * 9);
    k.noise(0, 6, BP, 0.8, t => 1250 * dop(t) ** 1.6, t => rear(t) * 2).noise(0, 6, LP, 1, t => 300 * dop(t) ** 1.5, t => rear(t) * 3.6 * (t > PEAK ? 1 : 0.6)).noise(0, 6, HP, 0.7, () => 3400, t => near(t) ** 2.2 * ends(t) * 0.55);
    k.crackle(PEAK - 0.15, 3.2, t => 90 + 420 * smooth(0.1, 0.4, t) * Math.exp(-t / 1.4), t => 0.95 * smooth(0, 0.25, t) * rear(t + PEAK - 0.15), 0.0007).osc(PEAK - 0.2, 3, glide(72, 40, 0.8), t => 0.9 * smooth(0, 0.3, t) * rear(t + PEAK - 0.2));
    return k.echo([[0.31, 0.15, 700], [0.74, 0.11, 420]]).space(0.18, 1.8, 1300, 1.4).out(1.9, 0.6);
  },
};

// ---- smooth motion between the twenty steps a second of the rules
interface Fly { tick: number; /** heading, bank and climb at the last step and the one before */ a0: number; a1: number; b0: number; b1: number; v0: number; v1: number; x: number; y: number; z: number; a: number; b: number }
interface Shot { /** when it left, which jet, which wing, and how long it takes to settle on its own path */ t0: number; bat: number; side: number; ease: number; lit: boolean; fx: number; fy: number; fz: number; tx: number; ty: number; tz: number; seen: number }
interface Lay { x: number; y: number; z: number; left: number }
interface Mem { b: Batch; r: Batch; fly: Map<number, Fly>; shot: Map<number, Shot>; lay: Map<string, Lay>; frame: number }
const mem = (v: ViewApi) => v.mem as unknown as Mem;
/** Where the camera is, for the sound of a pass. Drawing writes it, sound reads it. */
const eye = { x: 0, y: 100, z: 0 };
const ease = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
/** One puff every `gap` metres of the path since the last frame, so a trail is the same line at 20 frames a second and at 144. */
function trail(v: ViewApi, key: string, id: string, x: number, y: number, z: number, gap: number, size: number, dir: V3) {
  const L = mem(v).lay, q = L.get(key); if (!q) { L.set(key, { x, y, z, left: 0 }); return; }
  const dx = x - q.x, dy = y - q.y, dz = z - q.z, D = Math.hypot(dx, dy, dz); if (D < 0.01) return; if (D < 120) { let d = gap - q.left; for (; d <= D; d += gap) v.fx(id, q.x + dx * d / D, q.y + dy * d / D, q.z + dz * d / D, size, dir); q.left = D - (d - gap); } else q.left = 0;
  q.x = x; q.y = y; q.z = z;
}
/** The shadow racing along the ground, where the sun puts it. Drawn as a soft mark as well as by the light, because under cloud there would be none and the jet would seem to float. */
function shade(v: ViewApi, w: World, x: number, y: number, z: number, s: number, c: number, C: number) {
  const e = w.map.env; if (e.time === 'night') return; const t = Math.min(2.2, 1 / Math.tan(Math.max(0.2, e.sunEl))); let h = y - v.ground(x, z), X = x, Z = z; for (let i = 0; i < 2; i++) { X = x - Math.sin(e.sunAz) * t * h; Z = z - Math.cos(e.sunAz) * t * h; h = y - v.ground(X, Z); }
  if (X < 8 || Z < 8 || X > WORLD - 8 || Z > WORLD - 8) return; if (!v.host.marksOk) return; const W = TIP * C;
  // soft-edged marks (kind 2), which darken by a third of the last figure
  const soft = (ax: number, az: number, bx: number, bz: number, half: number, n: number) => v.host.marks.push({ a: [ax, az, bx, bz], l: [half, 0, 0, 2], c: [0.01, 0.012, 0.015, n] });
  soft(X + s * 9, Z + c * 9, X - s * 9, Z - c * 9, 2.3, 2.3); for (const e of [-1, 1]) soft(X + c * W * e - s * 4, Z - s * W * e - c * 4, X + s * 2, Z + c * 2, 2.6, 1.8);
}
function fly(w: World, b: Bat, M: Map<number, Fly>, k: number): Fly {
  const vy = (b.y - b.py) / DT; let q = M.get(b.id); if (!q) M.set(b.id, (q = { tick: w.tick, a0: b.a, a1: b.a, b0: b.b, b1: b.b, v0: vy, v1: vy, x: 0, y: 0, z: 0, a: 0, b: 0 }));
  if (q.tick !== w.tick) { const f = 1 - 1 / Math.max(1, w.tick - q.tick); q.a0 = q.a1 + wrap(b.a - q.a1) * f; q.b0 = lerp(q.b1, b.b, f); q.v0 = lerp(q.v1, vy, f); q.a1 = b.a; q.b1 = b.b; q.v1 = vy; q.tick = w.tick; }
  q.x = lerp(b.px, b.x, k); q.y = lerp(b.py, b.y, k); q.z = lerp(b.pz, b.z, k); q.a = q.a0 + wrap(q.a1 - q.a0) * k; q.b = lerp(q.b0, q.b1, k); return q;
}

export const ext: Ext<{ down: number; fired: number; wings: number }> = {
  id: 'ghostbat', name: 'Ghost Bat wing', blurb: 'Draws and sounds Australia\'s last weapon, the Ghost Bat wing.',
  state: () => ({ down: 0, fired: 0, wings: 0 }),
  sim: { on(w, e, s) { if (e.t === 'dart') s.fired++; else if (e.t === 'batshot' && e.hit) s.down++; else if (e.t === 'strike' && w.strikes.find(q => q.id === e.s)?.kind === 'ghostbat') s.wings++; } },
  view: {
    init(v) {
      const g = new Geo(); for (const p of AIR.ghostbat(() => 0.5).parts) g.add(p.geo); const m = mem(v); m.b = v.batch(g, MAX, true); m.r = v.batch(rocket(), 48, true); m.fly = new Map(); m.shot = new Map(); m.lay = new Map(); m.frame = 0;
      for (const b of [m.b, m.r]) { b.commit(0); b.mesh.visible = false; v.root.add(b.mesh); }
    },
    frame(v, w, _s, dt) {
      const p = v.cam.position; eye.x = p.x; eye.y = p.y; eye.z = p.z; const m = mem(v), k = v.host.al, now = w.time - (1 - k) * DT, low = v.quality === 'low', thin = low ? 2 : 1; m.b.mesh.visible = w.bats.length > 0; m.r.mesh.visible = w.darts.length > 0;
      if (!w.bats.length && !w.darts.length && !m.shot.size) { if (m.lay.size) { m.lay.clear(); m.fly.clear(); } return; } m.frame++; const fall = v.every('fall', 0.05, dt), glow = v.every('glow', 0.05, dt); let n = 0;
      for (const b of w.bats) {
        if (n >= MAX) break; const q = fly(w, b, m.fly, k), { x, y, z } = q, s = Math.sin(q.a), c = Math.cos(q.a), pitch = -Math.atan2(lerp(q.v0, q.v1, k), BATS.speed) * 0.9, C = Math.cos(q.b), S = Math.sin(q.b), id = b.id; m.b.set(n++, x, y, z, q.a, SIZE, pitch, -q.b, 0, b.fall ? 0.8 : 0.05, (b.slot * 0.37) % 1);
        if (b.fall) { trail(v, 'e' + id, 'x_bat_wake', x, y, z, 3, 1.4, [-s, 0, -c]); if (fall) v.fx('x_bat_fall', x, y, z, 1); continue; }
        const back: V3 = [-s, 0, -c], ey = y - Math.sin(pitch) * NOZZLE + 0.08, ex = x + s * NOZZLE, ez = z + c * NOZZLE;
        trail(v, 'h' + id, 'x_bat_burn', ex, ey, ez, 0.7 * thin, 1, back); trail(v, 'e' + id, 'x_bat_wake', ex - s * 8, ey, ez - c * 8, 1.3 * thin, 1, back);
        if (!low) for (const e of [-1, 1]) trail(v, (e < 0 ? 'l' : 'r') + id, 'x_bat_vapour', x + c * TIP * C * e + s * TIPZ, y - S * TIP * e, z - s * TIP * C * e + c * TIPZ, 0.75, 0.8 + Math.abs(S) * 0.9, back);
        shade(v, w, x, y, z, s, c, C);
        const far = v.far(x, y, z); if (far < 150) v.shake(0.22 * (1 - far / 150));
        if (x > 0 && z > 0 && x < WORLD && z < WORLD && w.rain < 0.3) { const gy = v.ground(x, z); if (y - gy < 80 && v.seeGround(x, z)) trail(v, 'd' + id, 'x_bat_dust', ex, gy + 0.3, ez, 5 * thin, 1, back); }
      }
      m.b.commit(n); n = 0;
      for (const d of w.darts) {
        if (n >= 48) break; const dx = d.x - d.px, dy = d.y - d.py, dz = d.z - d.pz, X = lerp(d.px, d.x, k), Y = lerp(d.py, d.y, k), Z = lerp(d.pz, d.z, k); let q = m.shot.get(d.id);
        if (!q) { let bat = -1, bd = 60; for (const b of w.bats) { const r = Math.hypot(b.x - d.x, b.z - d.z); if (b.strike === d.strike && r < bd) { bd = r; bat = b.id; } } const L = Math.hypot(d.tx - d.x, d.ty - d.y, d.tz - d.z); m.shot.set(d.id, (q = { t0: now, bat, side: d.id % 2 ? 1 : -1, ease: Math.min(0.5, 0.6 * L / BATS.dart), lit: false, fx: 0, fy: 0, fz: 0, tx: 0, ty: 0, tz: 0, seen: 0 })); }
        q.seen = m.frame; q.tx = d.tx; q.ty = d.ty; q.tz = d.tz; const age = Math.max(0, now - q.t0), j = m.fly.get(q.bat), e = j ? ease(age / q.ease) : 1; let L = Math.hypot(dx, dy, dz), ux = 0, uy = 0, uz = 1;
        if (L > 0.01) { ux = dx / L; uy = dy / L; uz = dz / L; } else { L = Math.hypot(d.tx - d.x, d.ty - d.y, d.tz - d.z) || 1; ux = (d.tx - d.x) / L; uy = (d.ty - d.y) / L; uz = (d.tz - d.z) / L; }
        let x = X, y = Y, z = Z; if (j && e < 1) { const s = Math.sin(j.a), c = Math.cos(j.a), C = Math.cos(j.b); x = lerp(j.x + c * WING * C * q.side, X, e); y = lerp(j.y - 0.8 - Math.sin(j.b) * WING * q.side - 7 * age * age - 3 * age, Y, e); z = lerp(j.z - s * WING * C * q.side, Z, e); ux = lerp(s, ux, e); uy *= e; uz = lerp(c, uz, e); L = Math.hypot(ux, uy, uz) || 1; ux /= L; uy /= L; uz /= L; }
        m.r.set(n++, x, y, z, Math.atan2(ux, uz), 1.35, -Math.asin(clamp(uy, -1, 1)), 0, 2, 0); q.fx = -ux; q.fy = -uy; q.fz = -uz; const bx = x - ux * 2, by = y - uy * 2, bz = z - uz * 2;
        if (!q.lit) { if (age < Math.min(0.1, q.ease * 0.4)) continue; q.lit = true; v.fx('missile_launch', bx, by, bz, 0.5, [q.fx, q.fy, q.fz]); } // it drops clear of the wing before the motor lights
        trail(v, 'm' + d.id, 'x_dart_smoke', bx, by, bz, 1.5 * thin, 1, [q.fx, q.fy, q.fz]); trail(v, 'n' + d.id, 'x_dart_burn', bx, by, bz, 1.5, 1, [q.fx, q.fy, q.fz]); if (glow) v.light(x, y, z, 22, [5, 3, 1.2], 0.05);
      }
      m.r.commit(n); for (const [id, q] of m.shot) if (q.seen !== m.frame) { if (q.lit) trail(v, 'm' + id, 'x_dart_smoke', q.tx, q.ty, q.tz, 1.5 * thin, 1, [q.fx, q.fy, q.fz]); m.shot.delete(id); m.lay.delete('m' + id); m.lay.delete('n' + id); } // the trail runs right up to what it hit
    },
    event(v, w: World, e) {
      if (e.t === 'batshot') { const u = w.units.get(e.u); if (u) { const y0 = u.y + 3, L = Math.hypot(e.x - u.x, e.y - y0, e.z - u.z) || 1, D: V3 = [(e.x - u.x) / L, (e.y - y0) / L, (e.z - u.z) / L], over = e.hit ? 1 : 1.12; if (v.see(u)) v.fx('missile_launch', u.x, y0, u.z, 1, D); const m = Math.min(110, L / 2); for (let i = 0; i <= m; i++) { const f = i / m * over; v.fx('x_dart_smoke', u.x + D[0] * L * f, y0 + D[1] * L * f, u.z + D[2] * L * f, 0.9, D); } } if (e.hit) { v.fx('x_air_kill', e.x, e.y, e.z, 1.2); v.light(e.x, e.y, e.z, 70, [18, 10, 4], 0.35); } }
    },
  },
  sound: {
    event(a, w, e) {
      if (e.t === 'dart') a.play('missile', 0.75, { x: e.x, y: e.y, z: e.z, ref: 120, gap: 0.05 });
      else if (e.t === 'batshot') { const u = w.units.get(e.u); if (u) a.play('sam', 0.8, { x: u.x, z: u.z, ref: 120, gap: 0.05 }); if (e.hit) a.play('explosion_shell', 0.9, { x: e.x, y: e.y, z: e.z, ref: 130 }); }
    },
    /** Each jet is heard once a pass, timed so the loudest moment arrives as it goes by wherever the camera is now. */
    frame(a, w) {
      const done = (a.mem.pass ??= new Map<number, number>()) as Map<number, number>; if (!w.bats.length) { done.clear(); return; }
      for (const b of w.bats) {
        if (b.fall || done.get(b.id) === b.pass || Math.cos(b.a) * b.dir < 0.8) continue; const s = Math.sin(b.a), c = Math.cos(b.a), ahead = (eye.x - b.x) * s + (eye.z - b.z) * c, x = b.x + s * ahead, z = b.z + c * ahead, d = Math.hypot(x - eye.x, b.y - eye.y, z - eye.z);
        const wait = ahead / BATS.speed - PEAK - Math.min(1.6, d / 340); if (wait > 0.27) continue; done.set(b.id, b.pass); if (wait < -1.5) continue; // called in from behind the camera: it never comes past
        a.play('x_bat_pass', 1, { x, y: b.y, z, ref: 210, delay: Math.max(0, wait), steady: true } as Parameters<typeof a.play>[2]);
      }
    },
  },
  probe: (_w, s) => ({ wings: s.wings, missiles: s.fired, shotDown: s.down }),
};
