// How things carry their weight: vehicles that rock on their springs, hovercraft that swing on their cushion, soldiers and dogs that breathe,
// look about and run with their knees. Only drawing: nothing here is seen by the rules.
import type { Unit } from '../sim/world';

/** A damped spring for each of pitch and roll, in radians. */
export interface Sway { p: number; r: number; vp: number; vr: number; sp: number; acc: number; rot: number; kick: number; lift: number }
export const sway = (): Sway => ({ p: 0, r: 0, vp: 0, vr: 0, sp: 0, acc: 0, rot: NaN, kick: 0, lift: 0 });
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Moves the springs on by dt. recoil is the gun's kick now, aim its heading against the hull. */
export function rock(s: Sway, u: Unit, rot: number, recoil: number, aim: number, hover: boolean, time: number, dt: number) {
  if (dt <= 0) return; dt = Math.min(dt, 0.05); const heavy = u.def.cls === 'heavy', on = u.state === 'active'; if (Number.isNaN(s.rot)) { s.rot = rot; s.sp = u.speed; }
  const a = (u.speed - s.sp) / dt, turn = wrap(rot - s.rot) / dt; s.sp += (u.speed - s.sp) * Math.min(1, dt * 7); s.rot = rot; s.acc += (clamp(a * 0.14, -9, 9) - s.acc) * Math.min(1, dt * 9);
  if (recoil > s.kick + 0.25) { const k = (heavy ? 0.55 : 0.8) * recoil * (u.def.arty ? 1.5 : 1); s.vp -= Math.cos(aim) * k; s.vr += Math.sin(aim) * k * 1.25; } s.kick = recoil;
  const v = Math.min(1, Math.abs(u.speed) / 9), n = u.id * 1.7, bump = on && !hover ? v * (Math.sin(time * 7.3 + n) * 0.5 + Math.sin(time * 11.9 + n * 2) * 0.35 + Math.sin(time * 17.3 + n) * 0.2) : 0, side = on && !hover ? v * (Math.sin(time * 6.1 + n * 3) * 0.6 + Math.sin(time * 13.7 + n) * 0.4) : 0;
  // springs squat when a wheeled or tracked vehicle pulls away and dip when it brakes; a hovercraft drops its nose to go and lifts it to stop
  const lean = hover ? 0.021 : heavy ? -0.0085 : -0.013, tp = clamp(s.acc * lean, -0.13, 0.13) + bump * (heavy ? 0.008 : 0.016) + (hover && on ? Math.sin(time * 1.15 + n) * 0.014 + v * 0.035 : 0), tr = clamp(turn * u.speed * (hover ? -0.012 : heavy ? 0.0045 : 0.008), -0.2, 0.2) + side * (heavy ? 0.007 : 0.014) + (hover && on ? Math.sin(time * 0.9 + n * 2) * 0.018 : 0);
  const K = hover ? 26 : heavy ? 85 : 120, D = hover ? 5.2 : heavy ? 6.5 : 7; s.vp += ((tp - s.p) * K - s.vp * D) * dt; s.vr += ((tr - s.r) * K - s.vr * D) * dt; s.p += s.vp * dt; s.r += s.vr * dt;
  s.lift = on && !hover ? -Math.abs(s.p) * 0.35 : 0;
}

/** Angles of one figure's parts: [x, y, z] rotations, by part name, and the whole body's bob. Written into a shared object, so read it at once. */
export type Bones = Record<string, [number, number, number]>;
const B: Bones = {}, set = (k: string, x: number, y = 0, z = 0) => { const q = (B[k] ??= [0, 0, 0]); q[0] = x; q[1] = y; q[2] = z; };
export interface Gait { run: number; ph: number; kneel: number; fall: number; seed: number; time: number; /** seconds since the last shot */ shot: number; heavy: boolean }
/** Two legs. Returns how far the body rises and falls. */
export function walker(g: Gait): { b: Bones; y: number; lean: number; roll: number } {
  const { run, ph, kneel: k, fall: f, heavy: h } = g, s = Math.sin(ph * 2), c = Math.cos(ph * 2), t = g.time + g.seed * 47, still = (1 - run) * (1 - f), br = Math.sin(t * (h ? 1.5 : 1.9)) * still, w = h ? 0.62 : 0.78;
  // the knee folds as the leg comes forward and straightens to land
  const kl = Math.max(0, -c) * run * (h ? 0.95 : 1.25), kr = Math.max(0, c) * run * (h ? 0.95 : 1.25); set('legL', s * w * run - k * 1.35 + f * 0.2 - kl * 0.25); set('legR', -s * w * run + k * 0.35 - f * 0.25 - kr * 0.25); set('shinL', kl + k * 1.35 + f * 0.3 + run * 0.1); set('shinR', kr + k * 1.3 + f * 0.5 + run * 0.1);
  const jolt = g.shot < 1.1 && !f ? Math.max(0, Math.sin(g.shot * 40)) * (h ? 0.03 : 0.05) : 0, look = still * (Math.sin(t * 0.37) * 0.35 + Math.sin(t * 0.83 + 2) * 0.22) * (g.shot < 2.5 ? 0.15 : 1);
  set('head', f * 0.3 + br * 0.02 - jolt * 0.4, look, 0); set('armL', f * 0.9 + br * 0.022 - jolt - s * run * 0.09, 0, s * run * 0.05); set('armR', br * 0.022 - jolt - s * run * 0.09, 0, s * run * 0.05); set('hull', br * 0.012, -s * run * (h ? 0.05 : 0.08), 0);
  return { b: B, y: (Math.abs(c) - 0.55) * run * (h ? 0.1 : 0.075) + br * 0.007, lean: run * (h ? 0.1 : 0.15) - jolt * 0.5, roll: s * run * (h ? 0.055 : 0.03) };
}
/** Four legs: a trot when slow, a gallop when fast; panting, sniffing and looking about when still. */
export function runner(g: Gait & { yaw: number; machine: boolean }): { b: Bones; y: number; lean: number; roll: number } {
  const { run, ph, fall: f, machine: m } = g, t = g.time + g.seed * 31, a = ph * 1.5, still = (1 - Math.min(1, run * 2)) * (1 - f), G = Math.max(0, run - 0.45) / 0.55, br = Math.sin(t * (m ? 1.3 : 5.5)) * still;
  const leg = (k: string, trot: number, gal: number, back: boolean) => { const p = a + trot * (1 - G) + gal * G, s = Math.sin(p), c = Math.cos(p); set('leg' + k, s * (0.42 + 0.48 * G) * run + (back ? 1 : -1) * f * 0.7, 0, 0); const fold = Math.max(0, -c) * run * (0.7 + 0.5 * G) + f * 0.6; set('shin' + k, back ? -fold : fold); };
  leg('FL', 0, 0, false); leg('FR', Math.PI, 0.5, false); leg('BL', Math.PI, Math.PI, true); leg('BR', 0, Math.PI + 0.5, true);
  const sniff = still * Math.max(0, Math.sin(t * 0.31) - 0.45) * (g.shot < 5 ? 0 : 1), look = still * (Math.sin(t * 0.53) * 0.5 + Math.sin(t * 1.21 + 1) * 0.2), spine = Math.sin(a + 0.4) * 0.13 * G, kick = g.shot < 1.1 ? Math.max(0, Math.sin(g.shot * 40)) * 0.035 : 0;
  set('hull', 0); set('head', sniff * 0.9 - spine * 1.3 + run * 0.1 + br * 0.02, look * (1 - sniff), look * 0.15); set('tail', m ? -run * 0.25 + Math.sin(t * 1.7) * 0.08 : -run * 0.5 + br * 0.05, Math.sin(t * (m ? 1.1 : 7)) * (m ? 0.2 : 0.45) * (0.35 + still * 0.65), 0); set('gun', -kick, g.yaw, 0);
  return { b: B, y: (Math.max(0, Math.sin(a)) * 0.16 - 0.03) * G + Math.abs(Math.sin(a)) * 0.03 * run * (1 - G) + br * 0.008, lean: spine - kick * 0.6, roll: Math.sin(a) * 0.025 * run };
}
