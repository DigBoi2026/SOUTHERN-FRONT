// Drives what running.ts and scrap.ts draw, and the men at the guns: wheels and tracks at the speed the vehicle really covers the ground, dirt thrown out behind,
// parts knocked off as it is hit, the rest of them when it blows up. Drawing only: it reads the battle and never changes it.
import * as THREE from 'three';
import type { Unit, World } from '../sim/world';
import type { Emitter } from './fxtypes';
import type { Sway } from './motion';
import { gearOf, type Gait, type Piece } from './running';
import { hovers } from '../sim/sides';
import { blows, reel, stood, type Frame } from './jolt';
import { Scrap, type ScrapHost } from './scrap';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Dust off the back of a track or a driven wheel. Coloured like the ground they come from. */
export const ROOST: Record<string, Emitter[]> = {
  v_roost: [
    { sprite: 'dust', n: 1.1, life: [0.7, 1.5], size: [0.35, 1.4], speed: [1.5, 4], dir: 'fwd', spread: 0.35, drag: 2.4, wind: 0.5, grav: -0.1, radius: 0.2, earth: 0.5, color: [[0, 0xa98f6c, 0], [0.05, 0xa98f6c, 0.55], [1, 0xc0aa88, 0]] },
  ],
};
interface Body { u: Unit; key: string; grp?: THREE.Group; parts: Record<string, THREE.Object3D>; sway: Sway; obj: THREE.Vector4; recoil: number; pop: number }
interface Rec { x: number; z: number; rot: number; t: number; hp: number; dirt: number; fan: number; man: Man; /** the last blow the gunner ducked for */ blow?: number }
/** One gunner: how far he is ducked, when he may come up again, and the kick still in his shoulders. */
interface Man { duck: number; until: number; hit: number; kick: number; shot: number; scan: number }
interface Host extends ScrapHost { world(): World; time(): number }
interface PartInfo { name: string; pivot: THREE.Vector3 }
const M = new THREE.Matrix4(), T = new THREE.Matrix4(), V = new THREE.Vector3(), D = new THREE.Vector3(), O = new THREE.Vector3();
const free = (key: string, lost: number, hull = false): Piece[] => (gearOf(key)?.pieces ?? []).filter(p => !((lost >> p.id) & 1) && !(hull && p.wheel));

export class Rolling {
  private recs = new WeakMap<object, Rec>(); scrap: Scrap;
  constructor(private h: Host) { this.scrap = new Scrap(h); }
  clear() { this.scrap.clear(); }
  private rec(v: Body): Rec { let r = this.recs.get(v); if (!r) this.recs.set(v, (r = { x: v.u.x, z: v.u.z, rot: v.u.rot, t: this.h.time(), hp: v.u.hp, dirt: 0, fan: 0, man: { duck: 0, until: 0, hit: -99, kick: 0, shot: -99, scan: Math.random() * 9 } })); return r; }
  /** Every frame for each vehicle in view, after the hull has been placed and rocked. */
  unit(v: Body, x: number, z: number, rot: number, see: boolean, dt: number) {
    const u = v.u, r = this.rec(v), now = this.h.time(), fresh = now - r.t < 0.5, run = v.parts.run as THREE.Mesh | undefined, R = run?.userData.gait as Gait | undefined, far = this.h.cam.position.distanceTo(v.grp!.position); r.t = now;
    if (R && dt > 0) {
      const G = gearOf(v.key)!, sr = Math.sin(rot), cr = Math.cos(rot); let go = (x - r.x) * sr + (z - r.z) * cr, turn = wrap(rot - r.rot); if (!fresh || Math.abs(go) > 4) go = turn = 0; const sp = go / dt, X = G.back[0];
      R.roll.x += go - turn * X; R.roll.y += go + turn * X; R.rock.w += go; const st = clamp(Math.atan2((turn / dt) * G.base, Math.max(2.5, Math.abs(sp)) * (sp < -0.3 ? -1 : 1)), -0.42, 0.42); R.roll.z += (st - R.roll.z) * Math.min(1, dt * 6); R.roll.w += (0.055 * Math.min(1, Math.abs(sp) / 7) - R.roll.w) * Math.min(1, dt * 5);
      R.rock.x = v.sway.p; R.rock.y = v.sway.r; R.rock.z = v.sway.lift; const f = run!.userData.off as { t: number; m: number; side: number; z: number } | undefined; if (f && now - f.t < 0.25) R.off.set(f.m, f.side, f.z, 0); else if (R.off.x && u.state !== 'disabled') R.off.set(0, 0, 0, 0);
      if (G.fans) { r.fan += ((u.state === 'active' ? 21 + Math.min(9, Math.abs(sp)) : 0) - r.fan) * Math.min(1, dt * (u.state === 'active' ? 1.6 : 0.8)); R.fan = (R.fan + r.fan * dt) % 6283.18; }
      const want = R.near && far < 125 ? R.near : R.far; if (run!.geometry !== want) run!.geometry = want;
      if (see && !G.fans && far < 135 && Math.abs(sp) + Math.abs(turn / dt) * X > 2.2 && (r.dirt -= dt) < 0) { r.dirt = far < 70 ? 0.07 : 0.13; const b = sp < -0.5 ? -1 : 1, k = Math.min(1.5, 0.35 + Math.abs(sp) / 9) * (G.tracked ? 1.25 : 0.8), up = 0.42, l = Math.hypot(1, up); for (const s of [1, -1]) { const lx = X * s, lz = (G.back[1] - 0.35) * b; const px = x + lx * cr + lz * sr, pz = z - lx * sr + lz * cr, py = this.h.ground(px, pz) + 0.16; this.h.fx('v_roost', px, py, pz, 1, k, [(-sr * b) / l, up / l, (-cr * b) / l]);
        for (let q = Math.random() * 0.8 + k * (G.tracked ? 1.5 : 0.8); q > 1; q--) { const e = (1.2 + Math.random() * 0.42 * Math.abs(sp)) * b, d = (Math.random() - 0.5) * 1.6; this.scrap.clods.add(px + (Math.random() - 0.5) * 0.5 * cr, py + 0.05, pz - (Math.random() - 0.5) * 0.5 * sr, -sr * e + cr * d, 1.6 + Math.random() * 2.6, -cr * e - sr * d, 0.035 + Math.random() * Math.random() * 0.1); } } }
    }
    r.x = x; r.z = z; r.rot = rot;
    const lost = r.hp - u.hp; if (lost !== 0) { r.hp = u.hp; if (lost > 0 && u.def.cls !== 'air' && u.def.cls !== 'struct') this.hit(v, r, lost / u.def.hp, see && fresh && far < 260); else if (R && u.hp > u.def.hp * 0.97) R.lost = 0; }
    this.reel(v, r, rot, R);
  }
  /** A heavy blow: jolt.ts says how far over it is, this puts it there. It tips over whatever is still on the ground, so the far side stays down and the near side lifts,
   *  and the wheels on that side hang to the end of their springs. The walker keeps its feet where they are: stride.ts moves its body instead. */
  private reel(v: Body, r: Rec, rot: number, R: Gait | undefined) {
    const g = v.grp!, u = v.u, leg = !!v.parts.thighL, G = gearOf(v.key), f: Frame = leg ? 'leg' : hovers(u.def) ? 'hover' : G?.tracked ? 'track' : 'tyre', q = u.state === 'drop' ? null : reel(this.h.world(), u, f, this.h.time()); g.userData.jolt = leg ? q : null; if (!q) { g.userData.reels = false; return; }
    const L = blows(u), n = L[L.length - 1].n; if (n !== r.blow) { r.blow = n; r.man.hit = this.h.time(); } if (v.parts.turret) v.parts.turret.rotation.y += q.tur; if (leg) return;
    stood(g); const sn = Math.sin(rot), cs = Math.cos(rot), air = f === 'hover', X = G?.back[0] || u.def.radius * 0.36, Z = Math.abs(G?.back[1] || u.def.radius * 0.6), up = air ? q.y : (Math.abs(q.p) * Z + Math.abs(q.r) * X) * 0.86;
    g.position.x += q.x * cs + q.z * sn; g.position.z += -q.x * sn + q.z * cs; g.position.y += up; g.rotateY(q.yaw); g.rotateX(q.p); g.rotateZ(q.r); if (R && !air) { R.rock.x = v.sway.p + q.p; R.rock.y = v.sway.r + q.r; R.rock.z = v.sway.lift + up; }
  }
  /** Which way the last shot came from, level, in the world. Pointing from the vehicle to the shooter. */
  private from(u: Unit): THREE.Vector3 { const a = this.h.world().units.get(u.lastAttacker); return a ? D.set(a.x - u.x, 0, a.z - u.z).normalize() : D.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(); }
  private hit(v: Body, r: Rec, part: number, show: boolean) {
    const u = v.u, d = this.from(u).clone(), s = Math.sin(u.rot), c = Math.cos(u.rot), lx = d.x * c - d.z * s, lz = d.x * s + d.z * c, R = v.parts.run?.userData.gait as Gait | undefined;
    if (part > 0.045) { const k = Math.min(1, part * 4) * (u.def.cls === 'heavy' ? 0.85 : 1.25); v.sway.vp -= lz * k; v.sway.vr += lx * k * 1.25; r.man.hit = this.h.time(); }
    else if (part > 0.006 && this.h.time() - r.man.hit > 3.2) r.man.hit = this.h.time();
    if (!R) return; const all = gearOf(v.key)!.pieces.filter(p => !p.wheel).length, gone = all - free(v.key, R.lost, true).length, due = Math.floor((1 - u.hp / u.def.hp) * 0.8 * all + 0.15);
    for (let n = gone; n < due && n < gone + 3; n++) { let best: Piece | undefined, b = -9; for (const p of free(v.key, R.lost, true)) { const q = p.at.x * lx * 1.6 + p.at.z * lz + Math.random() * 1.2; if (q > b) { b = q; best = p; } } if (best) this.off(v, R, best, show, 1); }
    if (show && part > 0.05) this.scrap.shards(1 + Math.min(4, (part * 14) | 0), u.x + d.x * 1.4, v.grp!.position.y + 1.4, u.z + d.z * 1.4, 3.6, u.team, d);
  }
  private off(v: Body, R: Gait, p: Piece, show: boolean, k: number) {
    R.lost |= 1 << p.id; if (!show || !v.grp) return; v.grp.updateWorldMatrix(true, false); M.multiplyMatrices(v.grp.matrixWorld, T.makeTranslation(p.at.x, p.at.y, p.at.z)); O.set(p.at.x * 0.9, 0, p.at.z * 0.3).normalize().transformDirection(v.grp.matrixWorld);
    const u = v.u, a = k * (1.6 + Math.random() * 1.8), sp = u.speed * 0.6; V.set(O.x * a + Math.sin(u.rot) * sp, k * (2.4 + Math.random() * 2.2), O.z * a + Math.cos(u.rot) * sp); this.scrap.piece(p, M, V, v.obj);
  }
  /** It has blown up: everything still loose goes, thrown wheels and fan ducts with it, and torn plate. */
  died(v: Body) {
    const u = v.u; if (u.def.cls === 'inf' || u.def.cls === 'struct' || !v.grp) return; const R = v.parts.run?.userData.gait as Gait | undefined, show = v.grp.visible && this.h.seen(u.x, u.z);
    if (R) for (const p of free(v.key, R.lost)) this.off(v, R, p, show, p.wheel ? 1.75 : 1.5); if (show) this.scrap.shards(u.def.cls === 'heavy' ? 14 : 9, u.x, v.grp.position.y + 1.5, u.z, 6.5, u.team); for (const k of ['gunner', 'gunlegs']) if (v.parts[k]) v.parts[k].visible = false;
  }
  /** Only what holds the nose up: the front lift plates and whatever else is loose ahead of the middle. */
  nose(v: Body) { const R = v.parts.run?.userData.gait as Gait | undefined, show = !!v.grp?.visible; if (R) for (const p of free(v.key, R.lost)) if (p.at.z > 0.6) this.off(v, R, p, show, 1.9); for (const k of ['gunner', 'gunlegs']) if (v.parts[k]) v.parts[k].visible = false; }
  step(dt: number) { this.scrap.step(dt); }

  /** The gunner: stands at his gun watching the ground, swings it on to the target, takes the recoil in his shoulders, drops below the rim when the vehicle is hit and comes up again.
   *  mount is the part that carries him; turn says whether this swings it (a ring mount) or something else already does. */
  gunner(v: Body, L: PartInfo[], x: number, z: number, rot: number, dt: number) {
    const u = v.u, w = this.h.world(), P = v.parts, m = this.rec(v).man, now = this.h.time(), id = u.tgt.find(t => t != null), t = id != null ? w.units.get(id) : undefined, piv = (n: string) => L.find(q => q.name === n)!.pivot, fired = w.time - u.firedT, ring = P.roofgun, legs = P.gunlegs;
    const up = u.state === 'active' && u.sup < 0.7 && u.emp <= 0; v.pop = clamp(v.pop + (up ? dt * 2.2 : -dt * 1.9), 0, 1);
    if (now - m.hit < 0.2 && now > m.until) m.until = now + 1.1 + Math.random() * 0.7; const down = now < m.until || (legs && !up); m.duck += ((down ? 1 : 0) - m.duck) * Math.min(1, dt * (down ? 13 : 3.2)); m.scan += dt;
    if (ring) { const base = rot + (ring.parent === P.turret && P.turret ? P.turret.rotation.y : 0), want = t && v.pop > 0.3 ? clamp(wrap(Math.atan2(t.x - x, t.z - z) - base), -2.2, 2.2) : Math.sin(m.scan * 0.23 + u.id) * 0.55 + Math.sin(m.scan * 0.11) * 0.4, sp = t ? 3.4 : 0.5; ring.rotation.y += clamp(wrap(want - ring.rotation.y), -dt * sp, dt * sp); }
    if (P.lid) P.lid.rotation.x = -1.9 * Math.min(1, v.pop / 0.4); const g = P.gunner; if (!g) return; const k = v.pop, e = k < 0.35 ? 0 : (k - 0.35) / 0.65, h = legs ? 1 : e * e * (3 - 2 * e), p = piv('gunner');
    // recoil: the main gun rocks him, his own gun shakes him
    const shake = fired < 1.2 && t && m.duck < 0.3 ? Math.max(0, Math.sin(fired * 55)) : 0; m.kick += (Math.max(v.recoil, 0) - m.kick) * Math.min(1, dt * 14); const br = m.kick, look = t ? 0 : Math.sin(now * 0.7 + u.id) * 0.35 * h, sink = legs ? 0.36 : 0.52;
    g.visible = h > 0.02; g.position.set(p.x, p.y - (1 - h) * 1.05 - m.duck * sink - br * 0.05 + Math.sin(now * 2 + u.id) * 0.01, p.z - shake * 0.022 - br * 0.07 + m.duck * (legs ? 0.1 : -0.04)); g.rotation.set(m.duck * 0.42 + br * 0.24 - shake * 0.025 + (t ? 0.04 : 0), look * (1 - m.duck), Math.sin(now * 0.9 + u.id) * 0.012 + v.sway.r * -0.8);
    if (legs) { const q = piv('gunlegs'); legs.position.set(q.x, q.y, q.z); legs.scale.y = 1 - (m.duck * sink) / 0.98; }
  }
}
