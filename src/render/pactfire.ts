// What Pact vehicles and aircraft fire. Every weapon has a shape of its own: a tank's charged rail shot, short bursts of rail slugs, a spinning laser, a beam that
// holds on its target and burns, and bolts of burning gas. Drawing only: what is hit, and when, was settled by the rules before any of this.
import { RIPPLE, type Aim } from './jets';
import * as THREE from 'three';
import { clamp } from '../sim/core';
import type { Unit, World } from '../sim/world';
import type { PactFx, Weapon } from '../sim/units';
import type { Beams } from './beams';

type V3 = THREE.Vector3; type Dir = [number, number, number];
export interface FireHost {
  world(): World; beams(): Beams; /** a solid railgun dart; returns its flight time */ slug(a: THREE.Vector3, b: THREE.Vector3, big?: boolean): number; fx(id: string, x: number, y: number, z: number, s?: number, dir?: Dir, k?: number): void; light(x: number, y: number, z: number, r: number, c: Dir, d: number): void;
  see(u: Unit): boolean; seen(x: number, z: number): boolean; /** where this weapon's shots leave from; still: always the same barrel */ muzzle(u: Unit, w: number, still: boolean): V3; /** back and front of the main gun's rails */ rails(u: Unit): [V3, V3] | null; kick(u: Unit, k: number): void; /** the volley of the rules that this unit has just let go, while it is in the air */ volley(u: Unit): Aim; /** draws one missile of a ripple */ dart(u: Unit, a: V3, aim: Aim, T: number, i: number): void; far(p: V3): number;
}
interface Shot { u: number; w: number; tgt: number; tx: number; ty: number; tz: number; hit: boolean }
interface Held { /** the jump jet's laser: thicker, white at the heart */ big: boolean; s: Shot; t: number; until: number; at: V3; from: V3 | null; ox: number; oz: number; tick: number }
/** Colours: rails are cold blue-white, the gatling laser deep red, a held beam green-white, plasma white-hot going to orange as it cools. */
const ARC = 0x86c4ff, ARC_DEEP = 0x5a7cff, STEEL = 0xa8d2ff, RUBY = 0xff0c28, RUBY_HOT = 0xff2418, BEAM = 0x3dffa2, GAS = 0xff8a3c, GAS_HOT = 0xffd9b0;
/** Rounds drawn for one shot of the rules, and the share of its reload they fill. */
const BURST: Partial<Record<PactFx, [n: number, fill: number]>> = { repeater: [4, 0.5], needle: [6, 0.8], gatling: [17, 0.94], plasma: [3, 0.62], whip: [3, 0.72] };
/** When each slug of a squad's shot goes, in seconds. The sound uses the same times. */
export const whips = (reload: number): number[] => (reload > 2.5 ? [0, 0.11] : [0, 1, 2].map(i => (i / 3) * Math.min(1.1, reload * 0.72)));
const PLASMA_SPEED = 150;
const J = (k: number) => (Math.random() - 0.5) * k;

export class PactFire {
  private late: { t: number; f: () => void }[] = []; private held = new Map<string, Held>(); private charge = new Map<number, { t: number; d: number; tick: number }>(); private hot = new Map<number, number>(); private now = 0;
  constructor(private h: FireHost) {}
  clear() { this.late = []; this.held.clear(); this.charge.clear(); this.hot.clear(); }
  /** How fast a unit's gatling barrels turn just now, 0 to 1. */
  spin(id: number): number { const t = this.hot.get(id); return t === undefined ? 0 : clamp(1 - (this.now - t) / 1.6, 0, 1); }
  charging(e: { u: number; d: number }) { this.charge.set(e.u, { t: 0, d: e.d, tick: 0 }); }

  shot(s: Shot, wp: Weapon) {
    const u = this.h.world().units.get(s.u); if (!u) return; const vis = this.h.see(u); if (!vis && !this.h.seen(s.tx, s.tz)) return; const kind = wp.fx!;
    if (kind === 'beam') { this.hold(s, wp); return; } if (kind === 'gatling') this.hot.set(u.id, this.now); if (kind === 'tank') this.charge.delete(u.id);
    if (kind === 'whip') { whips(wp.reload).forEach((t, i) => this.after(t, () => this.round(s, wp, i))); return; }
    if (kind === 'ripple') { const aim = this.h.volley(u), T = Math.hypot(s.tx - u.x, s.ty - u.y, s.tz - u.z) / wp.speed; for (let i = 0; i < RIPPLE.n; i++) this.after(i * RIPPLE.gap, () => { const a = u.state === 'dead' ? null : this.start(s, new THREE.Vector3(aim.x, aim.y, aim.z)); if (a) this.h.dart(u, a, aim, T, i); }); return; }
    const b = BURST[kind], one = kind === 'plasma' && wp.speed > 0; if (!b || one) { this.round(s, wp, 0); return; }
    const thin = this.h.far(new THREE.Vector3(s.tx, s.ty, s.tz)) > 420 ? 0.5 : 1, n = Math.max(1, Math.round(b[0] * thin)), T = Math.min(1.1, wp.reload * b[1]); for (let i = 0; i < n; i++) this.after((i / n) * T, () => this.round(s, wp, i));
  }
  private after(t: number, f: () => void) { if (t <= 0) f(); else if (this.late.length < 1600) this.late.push({ t, f }); }

  /** Where a shot starts. When the shooter is out of sight only the last stretch of it is drawn. */
  private start(s: Shot, b: V3, still = false): V3 | null {
    const u = this.h.world().units.get(s.u); if (!u) return null; if (this.h.see(u) && u.state !== 'dead') return this.h.muzzle(u, s.w, still); if (!this.h.seen(b.x, b.z)) return null;
    const a = new THREE.Vector3(u.x, u.y + 2, u.z).sub(b), L = a.length() || 1; return a.multiplyScalar(Math.min(38, L) / L).add(b);
  }
  private round(s: Shot, wp: Weapon, i: number) {
    const w = this.h.world(), u = w.units.get(s.u); if (!u || (i && u.state === 'dead')) return; const t = w.units.get(s.tgt); if (t && t.state !== 'dead') { s.tx = t.x; s.tz = t.z; if (t.def.cls === 'air') s.ty = t.y; }
    const kind = wp.fx!, r = s.hit ? 1.3 : 6.5, b = new THREE.Vector3(s.tx + J(r), s.ty + J(r * 0.6), s.tz + J(r)), a = this.start(s, b); if (!a) return; const d = b.clone().sub(a), L = d.length() || 1; d.divideScalar(L); const f: Dir = [d.x, d.y, d.z], back: Dir = [-d.x, 0.45, -d.z], B = this.h.beams(), vis = this.h.see(u);
    switch (kind) {
      case 'tank': this.lance(a, b, d, L); if (vis) { this.h.fx('x_rail_muz', a.x, a.y, a.z, 1.6, f); this.h.light(a.x, a.y, a.z, 52, [6.5, 10, 18], 0.26); this.h.kick(u, 1); } this.h.fx('x_rail_hit', b.x, b.y, b.z, 1.65, back); this.h.light(b.x, b.y, b.z, 40, [5.5, 9, 15], 0.3); break;
      // a thin hard line with beads of light strung along it, gone from the shooter's end first
      case 'lance': B.add(a, b, STEEL, 0.1, 0.45); for (let k = 1; k < 7; k++) { const p = a.clone().addScaledVector(d, L * k / 7); B.add(p, p.clone().addScaledVector(d, 2.4), ARC, 0.24, 0.22 + k * 0.07, 0.8); } if (vis) { this.h.fx('x_rail_muz', a.x, a.y, a.z, 0.6, f); this.h.light(a.x, a.y, a.z, 20, [3, 5, 8], 0.14); } this.h.fx('x_rail_hit', b.x, b.y, b.z, 0.75, back); break;
      // two parallel threads straight up into the sky
      case 'sky': { const o = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(0.28); for (const k of [1, -1]) B.add(a.clone().addScaledVector(o, k), b.clone().addScaledVector(o, k), STEEL, 0.09, 0.6); B.add(a, b, ARC_DEEP, 0.5, 0.2, 0.4); if (vis) { this.h.fx('x_rail_muz', a.x, a.y, a.z, 0.9, f); this.h.light(a.x, a.y, a.z, 26, [3, 5, 9], 0.18); } this.h.fx('x_rail_hit', b.x, b.y, b.z, 0.9, back); break; }
      // a finned steel bolt as long as an arm, its tail glowing from the rails
      case 'repeater': { const T = this.h.slug(a, b, true); if (vis) { this.h.fx('x_rep_muz', a.x, a.y, a.z, 1, f); if (i % 2 === 0) this.h.light(a.x, a.y, a.z, 14, [2.4, 3.8, 6], 0.07); this.h.kick(u, 0.42); } this.after(T, () => this.h.fx('x_rep_hit', b.x, b.y, b.z, 1, back)); break; }
      case 'needle': { const T = this.h.slug(a, b); if (vis) this.h.fx('x_rep_muz', a.x, a.y, a.z, 0.5, f); this.after(T, () => this.h.fx('x_rep_hit', b.x, b.y, b.z, 0.5, back)); break; }
      // a squad's railgun: a finned steel dart, its tail still glowing blue from the rails
      case 'whip': { const T = this.h.slug(a, b); if (vis) { this.h.fx('x_rep_muz', a.x, a.y, a.z, 0.6, f); if (i === 0) this.h.light(a.x, a.y, a.z, 9, [1.8, 2.8, 4.6], 0.06); } this.after(T, () => this.h.fx('x_rep_hit', b.x, b.y, b.z, 0.55, back)); break; }
      // each barrel fires as it comes round, so the red lines twist about each other like a rope
      case 'gatling': { const q = this.now * 34 + i * 1.047, x = new THREE.Vector3(-d.z, 0, d.x).normalize(), y = new THREE.Vector3().crossVectors(d, x), o = x.multiplyScalar(Math.cos(q) * 0.2).addScaledVector(y, Math.sin(q) * 0.2), p = a.clone().add(o); this.hot.set(u.id, this.now); const e = b.clone().addScaledVector(o, 2.6); B.add(p, e, RUBY, 0.05, 0.13, 0.9, 0.06); B.fly(p, e, RUBY_HOT, 0.075, 900, 14, 0.9, 0.12); if (vis && i % 3 === 0) { this.h.fx('x_gat_muz', a.x, a.y, a.z, 1, f); this.h.light(a.x, a.y, a.z, 11, [5, 0.7, 0.6], 0.07); } if (i % 2 === 0) this.h.fx('x_gat_hit', b.x, b.y, b.z, 1, back); break; }
      case 'plasma': this.gas(a, b, d, L, wp.speed > 0 ? 1 : 0.62, vis); break;
    }
  }
  /** The tank gun. A line as thick as an arm, a corkscrew of split air wound round it, and the glow hanging there after it has gone. */
  private lance(a: V3, b: V3, d: V3, L: number) {
    const B = this.h.beams(); B.add(a, b, ARC, 0.2, 0.26, 1, 0.6); B.add(a, b, ARC_DEEP, 0.12, 1.2, 0.9, 0.12); B.add(a, b, ARC_DEEP, 0.8, 0.22, 0.4, 0);
    const x = new THREE.Vector3(-d.z, 0, d.x).normalize(), y = new THREE.Vector3().crossVectors(d, x), n = Math.min(80, Math.round(L / 1.2)), at = (i: number) => { const q = i * 0.85, r = 0.45 + 0.4 * Math.min(1, i / 10); return a.clone().addScaledVector(d, (L * i) / n).addScaledVector(x, Math.cos(q) * r).addScaledVector(y, Math.sin(q) * r); }; let p = at(0); for (let i = 1; i <= n; i++) { const q = at(i); B.add(p, q, ARC, 0.05, 0.6 + 0.6 * (i / n) + J(0.15), 0.9, 0.2); p = q; }
  }
  /** Burning gas: a bright knot, slow enough to follow, shedding flame and then smoke, and splashes where it lands. */
  private gas(a: V3, b: V3, d: V3, L: number, k: number, vis: boolean) {
    const B = this.h.beams(), T = B.fly(a, b, GAS_HOT, 0.34 * k, PLASMA_SPEED, 2.6 * k, 1, 0.5), n = Math.min(14, Math.max(3, Math.round(L / 11))), f: Dir = [d.x, d.y, d.z]; B.fly(a, b, GAS, 0.75 * k, PLASMA_SPEED, 5.5 * k, 0.6, 0.1);
    if (vis) { this.h.fx('x_gas_muz', a.x, a.y, a.z, k, f); this.h.light(a.x, a.y, a.z, 20 * k, [7, 3.6, 1.5], 0.14); }
    for (let i = 1; i < n; i++) { const p = a.clone().addScaledVector(d, (L * i) / n); this.after((T * i) / n, () => { this.h.fx('x_gas_trail', p.x, p.y, p.z, k, f); if (i % 3 === 0) this.h.light(p.x, p.y, p.z, 13 * k, [4.5, 2.1, 0.8], 0.1); }); }
    this.after(T, () => { this.h.fx('x_gas_hit', b.x, b.y, b.z, k * 1.15, [0, 1, 0]); this.h.light(b.x, b.y + 0.5, b.z, 26 * k, [8, 3.8, 1.4], 0.35); });
  }
  /** A Shrike's dart: one hard streak straight down out of the sky. */
  dart(a: V3, b: V3) { const B = this.h.beams(), d = b.clone().sub(a).normalize(); B.fly(a, b, STEEL, 0.22, 600, 22, 1, 0.6); B.add(a, b, ARC_DEEP, 0.07, 0.7, 0.7, 0.2); this.h.fx('x_rail_muz', a.x, a.y, a.z, 0.6, [d.x, d.y, d.z]); this.after(a.distanceTo(b) / 600, () => { this.h.fx('x_rail_hit', b.x, b.y, b.z, 1.2, [0, 1, 0]); this.h.fx('explosion_small', b.x, b.y, b.z, 1.1); this.h.light(b.x, b.y + 1, b.z, 30, [5, 6.5, 10], 0.25); }); }
  /** The Shrike run: one pass of its cutting beam over a spot on the line. */
  sweep(a: V3, b: V3) { const B = this.h.beams(); B.add(a, b, BEAM, 0.26, 0.16, 1); B.add(a, b, BEAM, 1.1, 0.2, 0.35, 0.2); this.h.fx('x_burn', b.x, b.y, b.z, 2.6, [0, 1, 0]); this.h.light(b.x, b.y + 2, b.z, 34, [3, 9, 5], 0.2); this.h.light(a.x, a.y, a.z, 14, [1, 4, 2.2], 0.08); }
  bolt(a: V3, b: V3) { const d = b.clone().sub(a), L = d.length() || 1; this.gas(a, b, d.divideScalar(L), L, 0.62, true); }

  private hold(s: Shot, wp: Weapon) {
    const k = s.u + ':' + s.w, was = this.held.get(k), big = wp.name === 'Heavy laser', last = big ? wp.reload * 1.9 + 0.2 /* its ticks come slower under fire, and the beam must not blink */ : Math.min(2.4, wp.reload * 1.12 + 0.12); const miss = s.hit ? 0 : big ? 1.5 : 3.6, q = Math.random() * 6.28;
    if (was && was.s.tgt === s.tgt) { was.until = this.now + last; was.s = s; was.ox = Math.cos(q) * miss; was.oz = Math.sin(q) * miss; return; }
    this.held.set(k, { big, s, t: 0, until: this.now + last, at: new THREE.Vector3(s.tx, s.ty, s.tz), from: null, ox: Math.cos(q) * miss, oz: Math.sin(q) * miss, tick: 0 });
  }
  step(dt: number) {
    this.now += dt; if (this.late.length) { const go = this.late.filter(q => (q.t -= dt) <= 0); if (go.length) { this.late = this.late.filter(q => q.t > 0); for (const q of go) q.f(); } }
    const w = this.h.world(), B = this.h.beams();
    for (const [k, q] of this.held) {
      const u = w.units.get(q.s.u), t = w.units.get(q.s.tgt); if (!u || u.state === 'dead' || this.now > q.until) { this.held.delete(k); continue; } if (!t || t.state === 'dead') q.until = Math.min(q.until, this.now + 0.25); else { q.s.tx = t.x; q.s.tz = t.z; if (t.def.cls === 'air') q.s.ty = t.y; }
      q.t += dt; const e = 1 - Math.exp(-dt * 11), n = this.now; q.at.x += (q.s.tx + q.ox + Math.sin(n * 2.7 + q.s.u) * 0.45 - q.at.x) * e; q.at.z += (q.s.tz + q.oz + Math.cos(n * 2.1 + q.s.u) * 0.45 - q.at.z) * e; q.at.y += (q.s.ty + Math.sin(n * 3.3) * 0.25 - q.at.y) * e;
      const a = this.start(q.s, q.at, true); if (!a) continue; const vis = this.h.see(u), up = Math.min(1, q.t / 0.14) * clamp((q.until - n) / 0.16, 0, 1), sh = 0.9 + 0.1 * Math.sin(n * 61) + J(0.08); if (up <= 0) continue;
      // steady and thin, with the air shimmering round it; dust drifting through shows as glints
      if (q.big) { B.hold(a, q.at, 0xf4fff8, 0.11 * up * sh, up); B.hold(a, q.at, BEAM, 0.27 * up * sh, 0.95 * up); B.hold(a, q.at, BEAM, 1.05 * up, 0.24 * up); } else { B.hold(a, q.at, BEAM, 0.085 * up * sh, up); B.hold(a, q.at, BEAM, 0.42 * up, 0.16 * up); } const d = q.at.clone().sub(a), L = d.length() || 1; d.divideScalar(L); if (dt > 0 && Math.random() < 0.5) { const p = a.clone().addScaledVector(d, Math.random() * L); B.add(p, p.clone().addScaledVector(d, 0.5), 0xe0fff0, 0.13, 0.1, 0.8); }
      if (dt > 0 && (q.tick -= dt) <= 0) { q.tick = 0.07; const f: Dir = [-d.x * 0.6, 0.7, -d.z * 0.6], K = q.big ? 2 : 1; this.h.fx('x_burn', q.at.x, q.at.y, q.at.z, q.big ? 1.9 : 1, f); this.h.light(q.at.x, q.at.y + 0.4, q.at.z, 13 * K, [2.6 * K, 5.5 * K, 3 * K], 0.12); if (vis) this.h.light(a.x, a.y, a.z, 7 * K, [0.8 * K, 3 * K, 1.7 * K], 0.1); }
    }
    for (const [id, c] of this.charge) {
      c.t += dt; const u = w.units.get(id); if (!u || u.state === 'dead' || c.t > c.d + 0.4) { this.charge.delete(id); continue; } if (!this.h.see(u)) continue; const r = this.h.rails(u); if (!r) continue; const k = Math.min(1, c.t / c.d), [a, b] = r;
      // light climbs the rails from breech to muzzle, faster and brighter, and shivers when it is full
      const head = Math.min(1, k * 1.15), p = a.clone().lerp(b, head), n = 0.85 + J(0.3) * k; B.hold(a, p, ARC, (0.05 + 0.2 * k * k) * n, 0.35 + 0.65 * k); if (k > 0.35) B.hold(a, b, ARC_DEEP, 0.55 * k * n, 0.3 * k);
      if (dt > 0 && (c.tick -= dt) <= 0) { c.tick = 0.1 - 0.06 * k; this.h.fx('x_charge', p.x, p.y, p.z, 0.5 + 0.8 * k, [0, 1, 0]); this.h.light(p.x, p.y, p.z, 8 + 16 * k, [1.2 + 2 * k, 2 + 3.5 * k, 3.5 + 6 * k], 0.12); }
    }
    for (const [id, t] of this.hot) if (this.now - t > 2) this.hot.delete(id);
  }
}
