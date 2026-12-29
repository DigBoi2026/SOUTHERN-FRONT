// Under tow. When a recovery vehicle works on a knocked-out one, it runs a cable out, lights its beacon and drags the casualty a few metres back towards
// its own base while the crew work. Only positions change: the engine's own repair clock is never touched, so a recovery takes exactly as long as before.
//   tow    truck was sent to the job: it lines up, takes the strain and drives back with the casualty following on the cable
//   winch  truck was parked and just happened to be in reach: it stays where the player put it and winds the casualty in
//   hold   nowhere safe to pull towards: cable on, beacon on, nobody moves
import { Geo, MAT } from '../render/kit';
import type { Emitter } from '../render/fxtypes';
import type { ViewApi } from '../render/extview';
import type { Ext } from '../sim/ext';
import { JOB, tag } from './x-tags';
import type { Unit, World } from '../sim/world';
import { DT, cellAt, clamp, dist, lerp, smooth, wrap } from '../sim/core';

const HOOK = 0.9, PULL = 2, WIND = 1.5, MOST = 9;   // seconds to hook up, m/s on tow, m/s on the winch, most metres one wreck is moved
interface Link { n: number; r: number; c: number; t0: number; mode: 'tow' | 'winch' | 'hold'; /** cable length between centres */ len: number; /** way the truck drives, radians */ dir: number; /** which end of the truck the cable is on, and of the casualty: 1 nose, -1 tail */ rEnd: 1 | -1; cEnd: 1 | -1; moving: boolean }
interface St { links: Link[]; /** metres each wreck has been pulled since it was knocked out */ pulled: Map<number, number>; n: number; tows: number; winches: number; holds: number; metres: number; back: number; done: number; blocked: number }

const isTruck = (u: Unit) => !!u.def.repair && u.def.cls !== 'inf' && u.def.cls !== 'air' && !u.def.fort;
const free = (w: World, u: Unit) => u.state === 'active' && u.emp <= 0 && !u.path && !u.script;

/** Can a hull with its centre at x, z go this way? Looks at the ground under its leading edge, not just its middle. */
function clear(w: World, u: Unit, x: number, z: number, dir: number, other: number): boolean {
  const sx = Math.sin(dir), sz = Math.cos(dir), a = u.def.radius * 0.85 + 0.4, lx = x + sx * a, lz = z + sz * a;
  if (!w.nav.passable(1, x, z)) return false;
  for (const k of [-1.7, 0, 1.7]) { const px = lx + sz * k, pz = lz - sx * k; if (!w.nav.passable(1, px, pz) || w.fire[cellAt(px, pz)] > 0) return false; }
  for (const q of w.zones) if ((q.kind === 'mines' && q.team !== u.team) || q.kind === 'rad') if (dist(q.x, q.z, x, z) < q.r + 2) return false;
  for (const o of w.list) if (o !== u && o.id !== other && (o.state === 'disabled' || (o.def.fort && o.state === 'active')) && dist(o.x, o.z, x + sx * 1.5, z + sz * 1.5) < (o.def.radius + u.def.radius) * 0.9 && dist(o.x, o.z, x + sx * 1.5, z + sz * 1.5) < dist(o.x, o.z, x, z)) return false;
  return true;
}
/** Decide how to pull, once, at hook-up. */
function plan(w: World, r: Unit, c: Unit, l: Link) {
  if (c.script) return; const b = w.map.bases[c.team], home = Math.atan2(b.x - c.x, b.z - c.z), at = Math.atan2(r.x - c.x, r.z - c.z), d = dist(r.x, r.z, c.x, c.z), near = (r.def.radius + c.def.radius) * 0.95;
  if (dist(b.x, b.z, c.x, c.z) < 25) return;
  if (r.orders[0]?.k === 'repair' && Math.cos(wrap(at - home)) > 0.05) for (const o of [0, 0.4, -0.4, 0.8, -0.8, 1.15, -1.15]) {
    const dir = wrap(home + o); if (Math.cos(wrap(at - dir)) < 0.15) continue; let good = true;
    for (let s = 0; s <= 6 && good; s += 2) good = clear(w, r, r.x + Math.sin(dir) * s, r.z + Math.cos(dir) * s, dir, c.id);
    if (!good) continue; l.mode = 'tow'; l.dir = dir; l.rEnd = Math.abs(wrap(dir + Math.PI - r.rot)) < Math.PI / 2 ? 1 : -1; l.len = clamp(d, near + 0.9, 12.4); return;
  }
  if (Math.cos(wrap(at - home)) > 0.15 && d > near + 2) { l.mode = 'winch'; l.len = d; }
}
function step(w: World, s: St, l: Link, r: Unit, c: Unit) {
  l.moving = false; if (l.mode === 'hold') return; const t = w.time - l.t0, got = s.pulled.get(c.id) ?? 0; let drive = false;
  if (got >= MOST) return;
  if (l.mode === 'tow') {
    const da = wrap((l.rEnd > 0 ? l.dir + Math.PI : l.dir) - r.rot), k = 0.9 * DT; r.rot = wrap(r.rot + clamp(da, -k, k));
    if (t < HOOK || Math.abs(da) > 0.3) return;
    if (!clear(w, r, r.x, r.z, l.dir, c.id)) { l.mode = 'hold'; s.blocked++; return; }
    drive = true;
  } else { if (t < HOOK) return; l.len = Math.max((r.def.radius + c.def.radius) * 0.95 + 1.2, l.len - WIND * DT); }
  const d = dist(r.x, r.z, c.x, c.z), m = Math.min(d - l.len, PULL * 1.3 * DT);
  if (m > 0.001) {
    const a = Math.atan2(r.x - c.x, r.z - c.z), sx = Math.sin(a), sz = Math.cos(a); if (!clear(w, c, c.x, c.z, a, r.id) || !w.nav.passable(1, c.x + sx * m, c.z + sz * m)) { l.mode = 'hold'; s.blocked++; return; }
    const cell = cellAt(c.x + sx * 3, c.z + sz * 3); if (w.treesIn[cell].length) w.fellCell(cell, 'fall', a, c.x + sx * 3, c.z + sz * 3);
    const b = w.map.bases[c.team], was = dist(b.x, b.z, c.x, c.z); c.x += sx * m; c.z += sz * m; c.y = w.ground(c.x, c.z);
    c.rot = wrap(c.rot + wrap((l.cEnd > 0 ? a : a + Math.PI) - c.rot) * Math.min(1, m / c.def.radius));   // the towed end swings into line first
    s.pulled.set(c.id, got + m); s.metres += m; s.back += was - dist(b.x, b.z, c.x, c.z); l.moving = true;
  }
  // Hand the engine a speed: it brakes a parked vehicle by a fixed step before moving it, so add that step back and the truck rolls at PULL.
  if (drive && d < l.len + 1) { const acc = (r.def.cls === 'heavy' ? 6.5 : 9) * DT; r.speed = l.rEnd > 0 ? -(PULL + acc) : PULL + acc * 1.8; }
}

// ---- drawing
const BEACONS: Record<string, [number, number, number][]> = { hercules0: [[0.62, 2.9, 0.75], [-1.42, 2.31, -3.12]], hercules1: [[1.1, 2.93, -0.5]] };
const SEG = 0.3, SEGS = 260;
/** Hull ends in the model's own space. */
function ends(v: ViewApi, u: Unit): { f: number; b: number; h: number } {
  const e = v.mem.ends as Record<string, { f: number; b: number; h: number }>, k = u.def.id + u.team; if (e[k]) return e[k];
  const R = u.def.radius, g = (v.visual(u.id)?.parts.hull as { geometry?: { boundingBox: { min: { z: number }; max: { z: number; y: number } } | null } } | undefined)?.geometry?.boundingBox;
  return (e[k] = g ? { f: Math.min(g.max.z, R), b: Math.max(g.min.z, -R), h: g.max.y } : { f: R * 0.88, b: -R * 0.88, h: 2.6 });
}
/** A point on a drawn vehicle, tilt of the ground included. */
function onHull(v: ViewApi, u: Unit, x: number, y: number, z: number) { const g = v.visual(u.id)?.group, p = new v.THREE.Vector3(x, y, z); if (g) return p.applyQuaternion(g.quaternion).add(g.position); const [a, b, c, r] = v.pos(u); return p.applyAxisAngle(new v.THREE.Vector3(0, 1, 0), r).add(new v.THREE.Vector3(a, b, c)); }

/** Working clank: a shackle pin, then the chain running out and coming tight. */
const chain = (sr: number, rnd: () => number) => {
  const n = Math.round(sr * 0.9), o = new Float32Array(n), hit = (t: number, g: number, f: number, k: number) => { let lp = 0; const i0 = Math.round(t * sr); for (let i = i0; i < n; i++) { const q = (i - i0) / sr, e = Math.exp(-q / k); if (e < 0.002) break; o[i] += g * e * (Math.sin(6.283 * f * q) * 0.35 + Math.sin(6.283 * f * 1.47 * q) * 0.25 + (lp += (rnd() * 2 - 1 - lp) * 0.25) * 1.5 * Math.exp(-q / 0.012)); } };
  hit(0.01, 0.6, 260, 0.018); let t = 0.14; while (t < 0.56) { hit(t, 0.12 + rnd() * 0.16, 380 + rnd() * 520, 0.005 + rnd() * 0.006); t += 0.022 + rnd() * 0.03; } hit(0.6, 0.9, 150, 0.03);
  let p = 0; for (const x of o) p = Math.max(p, Math.abs(x)); for (let i = 0; i < n; i++) o[i] *= (0.7 / p) * Math.min(1, i / 40, (n - 1 - i) / 800); return o;
};
export const sounds = { x_tow_chain: chain };
/** One turn of the beacon catching the eye. */
export const fx: Record<string, Emitter[]> = { x_tow_flash: [{ sprite: 'flash', n: 1, life: [0.12, 0.16], size: [0.75, 0.45], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffb032, 0.9], [1, 0xff8a10, 0]], glow: 7 }] };

export const ext: Ext<St> = {
  id: 'tow', name: 'Under tow', blurb: 'Recovery vehicles hook up and drag knocked-out vehicles back while they work.',
  state: () => ({ links: [], pulled: new Map(), n: 0, tows: 0, winches: 0, holds: 0, metres: 0, back: 0, done: 0, blocked: 0 }),
  sim: {
    tick(w, s) {
      if (w.tick % 5 === 0) for (const r of w.list) {
        if (r.repairing < 0 || !isTruck(r) || !free(w, r) || s.links.some(l => l.r === r.id || l.c === r.repairing)) continue;
        const c = w.units.get(r.repairing); if (!c || c.state !== 'disabled') continue;
        const at = Math.atan2(c.x - r.x, c.z - r.z), l: Link = { n: s.n++, r: r.id, c: c.id, t0: w.time, mode: 'hold', len: dist(r.x, r.z, c.x, c.z), dir: 0, rEnd: Math.abs(wrap(at - r.rot)) < Math.PI / 2 ? 1 : -1, cEnd: Math.abs(wrap(at + Math.PI - c.rot)) < Math.PI / 2 ? 1 : -1, moving: false };
        plan(w, r, c, l); if (l.mode === 'tow') s.tows++; else if (l.mode === 'winch') s.winches++; else s.holds++; s.links.push(l);
      }
      for (let i = s.links.length - 1; i >= 0; i--) {   // the cable comes off the moment the job ends, the truck is ordered away, or either is lost
        const l = s.links[i], r = w.units.get(l.r), c = w.units.get(l.c);
        if (!r || !c || c.state !== 'disabled' || r.state !== 'active' || r.emp > 0 || r.path || r.repairing !== c.id || dist(r.x, r.z, c.x, c.z) > 17) { s.links.splice(i, 1); continue; }
        step(w, s, l, r, c);
      }
    },
    on(w, e, s) { if (e.t === 'recovered') { if (s.pulled.has(e.u)) s.done++; s.pulled.delete(e.u); } else if (e.t === 'died') s.pulled.delete(e.u); },
  },
  view: {
    init(v) {
      v.mem.ends = {}; v.mem.turn = {};
      v.mem.rope = v.batch(new Geo().mat(MAT.METAL, 0xb4b0a2).cyl(0, 0, 0, 0.055, 0.055, SEG + 0.05, 'z', 5, false), SEGS, true);
      v.mem.damp = v.batch(new Geo().mat(MAT.FLAT, 0xd8e23c).box(0, 0.02, 0, 0.5, 0.14, 0.75, { taper: [0.6, 1] }).mat(MAT.FLAT, 0xe8e8e0).box(0, 0.095, 0, 0.32, 0.02, 0.12), 12, true);
      v.mem.lens = v.batch(new Geo().mat(MAT.LIGHT, 0xffa31a).box(0, 0, 0.09, 0.16, 0.2, 0.1), 24, true);
      for (const b of ['rope', 'damp', 'lens']) { v.mem[b].commit(0); v.root.add(v.mem[b].mesh); }
    },
    frame(v, w, s, dt) {
      const { rope, damp, lens } = v.mem; let nr = 0, nd = 0, nl = 0, lit = 0;
      for (const l of s.links) {
        const r = w.units.get(l.r), c = w.units.get(l.c); if (!r || !c || !v.see(r)) continue; const [x, y, z] = v.pos(r), far = v.far(x, y, z); if (far > 420) continue;
        // beacon: turns once every 0.8 s; the flash fires as the beam sweeps past the camera
        const E = ends(v, r), a = (v.time * 7.8 + l.n) % (Math.PI * 2), toCam = Math.atan2(v.cam.position.x - x, v.cam.position.z - z), ph = wrap(a - toCam), was = v.mem.turn[l.n] ?? ph; v.mem.turn[l.n] = ph;
        const pass = was < 0 && ph >= 0 && ph - was < 3, top = BEACONS[r.def.id + r.team] ?? [[0, E.h + 0.1, 0] as [number, number, number]];
        for (const b of top) { const p = onHull(v, r, ...b); lens.set(nl++, p.x, p.y, p.z, a); if (pass) v.fx('x_tow_flash', p.x, p.y, p.z, clamp(far / 70, 0.6, 2)); }
        if (lit < 2 && far < 170 && v.every('sweep' + l.n, 0.07, dt)) { lit++; v.light(x + Math.sin(a) * 3.5, y + 2.6, z + Math.cos(a) * 3.5, 9, [3.2, 1.7, 0.25], 0.14); }
        if (!v.see(c)) continue;
        // cable: walked out to the casualty, clipped to both tow eyes, then pulled straight
        const C = ends(v, c), t = w.time - l.t0, out = smooth(0, HOOK * 0.8, t), sag = lerp(0.55, 0.06, smooth(HOOK * 0.8, HOOK + 0.4, t));
        const m88 = r.def.id === 'hercules' && r.team === 0, A = onHull(v, r, 0, l.rEnd > 0 ? (m88 ? 1.5 : 0.95) : 0.8, l.rEnd > 0 ? E.f - (m88 ? 0.3 : 0) : E.b - 0.1);
        const cz = l.cEnd > 0 ? C.f : C.b, e1 = onHull(v, c, 0.75, 0.8, cz), e2 = onHull(v, c, -0.75, 0.8, cz), mid = e1.clone().add(e2).multiplyScalar(0.5), gap = Math.max(0.1, mid.distanceTo(A)), K = mid.clone().lerp(A, Math.min(0.45, 1.2 / gap)), end = A.clone().lerp(K, out);
        const run = (p: typeof A, q: typeof A, drop: number) => { const L = p.distanceTo(q), n = Math.ceil(L / SEG); let px = p.x, py = p.y, pz = p.z; for (let i = 1; i <= n && nr < SEGS; i++) { const k = i / n, qx = lerp(p.x, q.x, k), qz = lerp(p.z, q.z, k), qy = Math.max(v.ground(qx, qz) + 0.08, lerp(p.y, q.y, k) - drop * 4 * k * (1 - k)), dx = qx - px, dy = qy - py, dz = qz - pz, h = Math.hypot(dx, dy, dz) || 1; rope.set(nr++, (px + qx) / 2, (py + qy) / 2, (pz + qz) / 2, Math.atan2(dx, dz), 1, -Math.asin(clamp(dy / h, -1, 1))); px = qx; py = qy; pz = qz; } };
        run(A, end, sag); if (out < 1) continue; run(K, e1, 0); run(K, e2, 0);
        // the bright blanket a crew hangs over a cable under load
        damp.set(nd++, (A.x + K.x) / 2, (A.y + K.y) / 2 - sag, (A.z + K.z) / 2, Math.atan2(K.x - A.x, K.z - A.z), 1, -Math.atan2(K.y - A.y, Math.hypot(K.x - A.x, K.z - A.z)));
        if (l.moving && v.every('drag' + l.n, 0.5, dt)) v.splat(c.x, c.z, 1.5, 0, 0.14);
      }
      rope.commit(nr); damp.commit(nd); lens.commit(nl);
    },
  },
  sound: { frame(a, w, s) { for (const l of s.links) { if (l.n <= (a.mem.last ?? -1)) continue; a.mem.last = l.n; const r = w.units.get(l.r); if (r && (a.team < 0 || w.spotted(r, a.team as 0 | 1)) && a.far(r.x, r.z) < 150) a.play('x_tow_chain', 0.45, { x: r.x, z: r.z, ref: 16, gap: 1 }); } } },
  hud: {
    tag: tag('tow', JOB, (w, u, s) => { for (const l of s.links) { const still = l.mode === 'hold' && !s.pulled.has(l.c); if (l.c === u.id) return still ? 'Hooked up' : 'Under tow'; if (l.r === u.id) return still ? 'Hooked up' : 'Towing'; } return ''; }),
    tip(w, u, s) { return s.links.some(l => l.c === u.id) ? `On the hook, ${Math.min(99, Math.round(u.recover * 100))}% of the way to running again` : ''; },
  },
  probe: (w, s) => ({ hookups: s.n, tows: s.tows, winches: s.winches, holds: s.holds, metres: Math.round(s.metres), metresTowardsBase: Math.round(s.back), recoveredAfterPull: s.done, stoppedByObstacle: s.blocked }),
};
