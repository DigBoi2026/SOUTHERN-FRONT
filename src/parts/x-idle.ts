// Stand easy. A squad left still and out of trouble sits down: packs off, a small stove going, one of them always up and looking out.
// It changes nothing in the fight. Contact ends it at once: they are on their feet and the stove is left lying where it was kicked.
// The squad only reacts to what it could know (being shot at, a blast close by, an enemy its own side can see), so nobody can read hidden units from it.
import { Geo, MAT, type Model } from '../render/kit';
import { CELL, N, clamp, dist, wrap } from '../sim/core';
import type { Ext } from '../sim/ext';
import type { Unit, World } from '../sim/world';
import type { Emitter } from '../render/fxtypes';
import type { Batch, Pose, ViewApi } from '../render/extview';

const SAFE = 14, HALT = 5, BOIL = 5, POUR = 20, SHIFT = 38, NEAR = 95, BLAST = 65, LEFT = 12;   // seconds and metres
interface Rest { /** last time there was trouble */ q: number; /** last time they were on the move or had a job */ mv: number; /** sat down at, or -1 */ sat: number; /** last disturbed by contact at, and from where */ broke: number; ax: number; az: number }
interface St { r: Map<number, Rest>; rests: number; brews: number; scrambles: number; secs: number }

const burning = (w: World, u: Unit) => { const cx = Math.floor(u.x / CELL), cz = Math.floor(u.z / CELL); for (let a = -3; a <= 3; a += 1) for (let b = -3; b <= 3; b += 1) { const x = cx + a, z = cz + b; if (x >= 0 && z >= 0 && x < N && z < N && w.fire[z * N + x] > 0) return true; } return false; };
/** Doing a job. A move order with nowhere left to walk is only standing about. */
const busy = (u: Unit) => u.state !== 'active' || Math.abs(u.speed) > 0.2 || (u.orders.length > 0 && u.orders[0].k !== 'move' && u.orders[0].k !== 'assault') || !!u.path || u.force !== null || u.repairing >= 0 || u.emp > 0;
/** The nearest enemy this squad's side can see close by, if any. */
function threat(w: World, u: Unit): Unit | undefined { let best: Unit | undefined, bd = NEAR; for (const e of w.list) { if (e.team === u.team || e.state === 'dead' || e.state === 'embarked' || e.seenT <= w.time) continue; const d = dist(u.x, u.z, e.x, e.z); if (d < bd) { bd = d; best = e; } } return best; }
function stop(w: World, s: St, q: Rest, contact: boolean, x = 0, z = 0) { if (q.sat >= 0) { if (w.time - q.sat > BOIL) s.brews++; if (contact) { s.scrambles++; q.broke = w.time; q.ax = x; q.az = z; } } q.sat = -1; q.mv = w.time; if (contact) q.q = w.time; }

// ---- small things, drawn a touch over life size so they read from the usual camera height
const pack = (dark: boolean) => { const c = dark ? 0x3b3f42 : 0x6d6b48, d = dark ? 0x26292c : 0x4c4a33; return new Geo()
  .mat(MAT.FABRIC, c).box(0, 0.25, 0, 0.36, 0.48, 0.25, { bevel: 0.05, taper: [0.86, 0.8], rx: -0.16 }).color(d).box(0, 0.47, -0.05, 0.36, 0.1, 0.27, { bevel: 0.04, rx: -0.2 })
  .box(-0.21, 0.19, 0, 0.09, 0.24, 0.18, { bevel: 0.03 }).box(0.21, 0.19, 0, 0.09, 0.24, 0.18, { bevel: 0.03 }).box(0, 0.17, 0.15, 0.25, 0.2, 0.09, { bevel: 0.03 })
  .color(dark ? 0x55524b : 0x8d8560).cyl(0, 0.08, 0.2, 0.075, 0.075, 0.44, 'x', 8); };
const stove = () => new Geo().mat(MAT.METAL, 0x6b6a62).cyl(0, 0.05, 0, 0.13, 0.1, 0.1, 'y', 8).mat(MAT.LIGHT, 0x5a78d0).cyl(0, 0.115, 0, 0.055, 0.03, 0.04, 'y', 6)
  .mat(MAT.METAL, 0x34322e).cyl(0, 0.24, 0, 0.1, 0.105, 0.2, 'y', 10).color(0xa8a59a).cyl(0, 0.345, 0, 0.11, 0.11, 0.015, 'y', 10).color(0x34322e).box(0.19, 0.27, 0, 0.18, 0.02, 0.03);
const mug = () => new Geo().mat(MAT.METAL, 0xb5b1a4).cyl(0, 0.065, 0, 0.05, 0.058, 0.13, 'y', 8, false).mat(MAT.FLAT, 0x3a2414).cyl(0, 0.1, 0, 0.053, 0.053, 0.01, 'y', 8).mat(MAT.METAL, 0xb5b1a4).box(0.075, 0.07, 0, 0.035, 0.07, 0.018);
export const budget = 700;
const one = (geo: Geo): Model => ({ parts: [{ name: 'hull', geo }] });
export const models: Record<string, () => Model> = { x_idle_pack: () => one(pack(false)), x_idle_pack_e: () => one(pack(true)), x_idle_stove: () => one(stove()), x_idle_mug: () => one(mug()) };
export const fx: Record<string, Emitter[]> = { x_idle_steam: [{ sprite: 'puff', n: 1, life: [1.5, 2.6], size: [0.07, 0.5], speed: [0.5, 0.9], dir: 'up', spread: 0.12, drag: 0.5, wind: 0.35, grav: -0.12, color: [[0, 0xf2f1ec, 0], [0.15, 0xf2f1ec, 0.3], [0.6, 0xe9e8e3, 0.13], [1, 0xe9e8e3, 0]] }] };

// ---- drawing memory, one per squad at rest. `s` is how much of a thing is out, 0..1
interface Spot { x: number; z: number; ry: number; ok: boolean; s: number; set: Pose; lx: number; lz: number }
interface Camp { sat: number; men: Spot[]; sx: number; sz: number; stove: number; mugs: number; team: number; end: number; kicked: boolean; yield: boolean }
const hash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
const ease = (v: number, to: number, dt: number, sec: number) => (v < to ? Math.min(to, v + dt / sec) : Math.max(to, v - dt / sec));

export const ext: Ext<St> = {
  id: 'idle', name: 'Stand easy', blurb: 'Squads left alone for a while sit down and brew up, with one on watch.',
  state: () => ({ r: new Map(), rests: 0, brews: 0, scrambles: 0, secs: 0 }),
  sim: {
    tick(w, s) {
      for (const u of w.list) {
        if (u.def.cls !== 'inf' || (w.tick + u.id) % 5) continue;
        let q = s.r.get(u.id); if (u.state === 'dead') { if (q) { stop(w, s, q, true, u.x, u.z); s.r.delete(u.id); } continue; }
        if (!q) s.r.set(u.id, (q = { q: -99, mv: w.time, sat: -1, broke: -99, ax: 0, az: 0 }));
        const last = Math.max(u.firedT, u.hitT);
        if (q.sat >= 0 ? last > q.sat || u.sup > 0.05 : u.sup > 0.05) { const a = u.lastAttacker >= 0 ? w.units.get(u.lastAttacker) : undefined, known = a && a.seenT > w.time ? a : undefined, f = known ?? threat(w, u); stop(w, s, q, true, f ? f.x : u.x + Math.sin(u.rot) * 50, f ? f.z : u.z + Math.cos(u.rot) * 50); continue; }
        if (busy(u)) { stop(w, s, q, false); continue; }
        if (q.sat < 0 && (w.time - Math.max(q.q, last) < SAFE || w.time - q.mv < HALT)) continue;
        const e = threat(w, u); if (e) { stop(w, s, q, true, e.x, e.z); continue; }
        if ((q.sat < 0 || (w.tick + u.id) % 20 === 0) && burning(w, u)) { stop(w, s, q, false); continue; }
        if (q.sat < 0) { q.sat = w.time; s.rests++; } else s.secs += 0.25;
      }
    },
    on(w, e, s) { if (e.t !== 'boom') return; for (const u of w.list) { const q = s.r.get(u.id); if (q && u.state === 'active' && dist(u.x, u.z, e.x, e.z) < BLAST + e.r) stop(w, s, q, true, e.x, e.z); } },
  },
  view: {
    init(v) { const m = v.mem; m.camps = new Map<number, Camp>(); m.packs = [v.batch(pack(false), 90, true), v.batch(pack(true), 90, true)]; m.stoves = v.batch(stove(), 40, true); m.mugs = v.batch(mug(), 160, true); for (const b of [...m.packs, m.stoves, m.mugs] as Batch[]) { b.mesh.count = 0; v.root.add(b.mesh); } },
    frame(v, w, s, dt) {
      const camps: Map<number, Camp> = v.mem.camps, packs: Batch[] = v.mem.packs, np = [0, 0]; let ns = 0, nm = 0;
      for (const [id, q] of s.r) if (q.sat >= 0 && !camps.has(id)) { const u = w.units.get(id)!, vis = v.visual(id); if (!vis || !v.see(u) || vis.men.some(m => m.pose)) continue; camps.set(id, { sat: q.sat, men: [], sx: 0, sz: 0, stove: 0, mugs: 0, team: u.team, end: -1, kicked: false, yield: false }); }
      for (const [id, c] of camps) {
        const u = w.units.get(id), q = s.r.get(id), vis = u && u.state !== 'dead' ? v.visual(id) : undefined, see = !!u && v.see(u);
        if (c.end < 0 && (!q || q.sat !== c.sat)) { c.end = w.time; c.kicked = see && c.stove > 0.5 && (!q || q.broke >= c.sat); }
        // an enemy squad slipping out of sight takes its whole camp with it
        if (c.end < 0 && !see) { release(c, vis?.men); camps.delete(id); continue; }
        const men = vis?.men ?? [], gone = c.end >= 0 ? w.time - c.end : -1;
        if (gone < 0) rest(v, u!, c, men, w.time - c.sat, dt); else scramble(c, men, gone, q && q.broke >= c.sat ? q : undefined);
        const t = w.time - c.sat, away = gone > (c.kicked ? LEFT : 0.3);
        c.stove = ease(c.stove, away || (gone < 0 && t < 3) || c.men.length < 3 ? 0 : 1, dt, 0.4); if (c.stove > 0 && !c.men[0]?.ok) c.stove = 0; c.mugs = ease(c.mugs, away || (gone < 0 && t < POUR) ? 0 : c.stove, dt, 0.4);
        for (let i = 0; i < c.men.length; i++) { const p = c.men[i]; p.s = ease(p.s, p.ok && (gone < 0 ? t > 0.4 + i * 0.6 : gone < 0.15 + i * 0.14) ? 1 : 0, dt, 0.25); }
        if (gone > LEFT + 1 || (gone > 2.5 && !c.kicked)) { release(c, men); camps.delete(id); continue; }
        if (!c.men.length || !(see || (gone >= 0 && v.seeGround(c.men[0].x, c.men[0].z)))) continue;
        const far = v.far(c.men[0].x, v.ground(c.men[0].x, c.men[0].z), c.men[0].z); if (far > 280) continue;
        const at = (p: Spot, side: number, fwd: number): [number, number] => [p.x + Math.cos(p.ry) * side + Math.sin(p.ry) * fwd, p.z - Math.sin(p.ry) * side + Math.cos(p.ry) * fwd];
        c.men.forEach((p, i) => {
          if (p.s > 0.01) { const [x, z] = at(p, -0.52, -0.38); packs[c.team].set(np[c.team]++, x, v.ground(x, z), z, p.ry + 2.6 + hash(id, i) * 1.1, p.s, 0, 0, 2); }
          if (c.mugs > 0.01 && far < 130 && p.ok) { const [x, z] = at(p, 0.4, 0.22), k = c.kicked && gone > 0.2 + i * 0.1 && hash(i, id) > 0.35; v.mem.mugs.set(nm++, x, v.ground(x, z) + (k ? 0.05 : 0), z, hash(id, i + 9) * 6, c.mugs, 0, k ? 1.5 : 0); }
        });
        if (c.stove > 0.01) {
          const y = v.ground(c.sx, c.sz), k = c.kicked && gone > 0.35 ? Math.min(1, (gone - 0.35) * 4) : 0; v.mem.stoves.set(ns++, c.sx + k * 0.3, y + k * 0.1, c.sz, c.men[0].ry, c.stove * 1.15, 0, k * 1.5);
          if (gone < 0 && t > BOIL && (t - BOIL) % 70 < 42 && far < 170 && v.every('steam' + id, 0.32, dt)) v.fx('x_idle_steam', c.sx, y + 0.42, c.sz, 1);
          if (c.kicked && gone > 0.35 && gone - dt <= 0.35 && far < 170) v.fx('x_idle_steam', c.sx + 0.3, y + 0.1, c.sz, 1.6, undefined, 5);
        }
      }
      packs[0].commit(np[0]); packs[1].commit(np[1]); v.mem.stoves.commit(ns); v.mem.mugs.commit(nm);
    },
  },
  hud: { tip: (w, u, s) => { const q = s.r.get(u.id); return q && q.sat >= 0 ? (w.time - q.sat > BOIL ? 'Brew on, one on watch' : 'Standing easy') : ''; } },
  probe: (_, s) => ({ rests: s.rests, brews: s.brews, scrambles: s.scrambles, squadSecondsAtRest: Math.round(s.secs) }),
};

type Man = { x: number; y: number; z: number; rot: number; pose?: Pose };
/** Give every man back to the game, unless some other feature has already posed him. */
function release(c: Camp, men: Man[] = []) { men.forEach((m, i) => { const p = c.men[i]; if (p && p.set && m.pose === p.set) m.pose = ''; if (p) p.set = ''; }); }
function hold(c: Camp, p: Spot, m: Man, pose: Pose) { if (m.pose && m.pose !== p.set) { c.yield = true; return; } m.pose = pose; p.set = pose; }
function rest(v: ViewApi, u: Unit, c: Camp, men: Man[], t: number, dt: number) {
  if (c.yield) return; const n = men.length; if (!n) return; c.men.length = Math.min(c.men.length, n);
  // the front six of a halted squad already stand in a loose ring; its middle is just ahead of the squad's own position
  const [ux, , uz, ur] = v.pos(u), k = u.cover === 'trees' ? 1.35 : 1, f = (n < 5 ? 1.5 : 0.5) * k, cx = ux + Math.sin(ur) * f, cz = uz + Math.cos(ur) * f;
  const shift = Math.floor(t / SHIFT), watch = n < 2 ? 0 : n - 1 - (shift % (n - 1));
  for (let i = 0; i < n && !c.yield; i++) {
    const m = men[i], p = (c.men[i] ??= { x: m.x, z: m.z, ry: 0, ok: false, s: 0, set: '', lx: 1e9, lz: 1e9 }), still = Math.hypot(m.x - p.lx, m.z - p.lz) < 0.02; p.lx = m.x; p.lz = m.z;
    const inw = Math.atan2(cx - m.x, cz - m.z); if (!p.ok) { if (!still) continue; p.ok = true; p.x = m.x; p.z = m.z; p.ry = inw + (hash(u.id, i) - 0.5) * 0.8; if (i === 0) { c.sx = m.x + Math.sin(p.ry) * 0.95 + Math.cos(p.ry) * 0.3; c.sz = m.z + Math.cos(p.ry) * 0.95 - Math.sin(p.ry) * 0.3; } }
    // they go down one after another, through a knee; the relief stands up before the old watch sits
    const on = i === watch, was = shift > 0 && i === n - 1 - ((shift - 1) % (n - 1)) && n > 1, st = t - shift * SHIFT, down = shift === 0 ? t - 0.4 - i * 0.6 : was ? st - 3 : 9;
    const pose: Pose = on ? ((shift + u.id) % 2 && st > 6 ? 'kneel' : '') : down < 0 ? '' : down < 0.45 ? 'kneel' : 'sit', slow = on || pose !== 'sit';
    const base = slow ? inw + Math.PI : p.ry, sway = slow ? Math.sin(t * 0.23 + u.id) * 0.7 : Math.sin(t * 0.31 + i * 2.1) * 0.07;
    // the game turns a halted man towards his place in line each frame; start him that much the other way so he ends up facing where we want
    const face = ur + (i % 2 ? 0.5 : -0.5) * (i / 5), off = clamp(wrap(face - base) - sway, -2.8, 2.8); if (still && !(u.tgt[0] ?? u.tgt[1])) m.rot = face - off - Math.sign(off) * 7 * dt;
    hold(c, p, m, pose);
  }
}
function scramble(c: Camp, men: Man[], gone: number, q?: Rest) {
  if (c.yield) return; if (!q || gone > 4.5) { release(c, men); return; }
  men.forEach((m, i) => { const p = c.men[i]; if (!p || c.yield) return; if (Math.hypot(m.x - p.lx, m.z - p.lz) > 0.05) { if (p.set && m.pose === p.set) m.pose = ''; p.set = ''; p.lx = 1e9; return; } if (gone < 0.1 + i * 0.13) return; hold(c, p, m, i % 3 ? 'kneel' : 'aim'); m.rot = Math.atan2(q.ax - m.x, q.az - m.z); });
}
