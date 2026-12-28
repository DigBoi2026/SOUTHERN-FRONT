// Good view: a squad in a tall building puts a lookout on the roof. It sees further, and guns firing at ground it can see land closer to the aim point.
import { Geo, MAT, type Model } from '../render/kit';
import { KINDS, type BuildingKind } from '../sim/maps';
import { cellAt, clamp, dist, wrap } from '../sim/core';
import type { Building, Shell, Strike, Unit, World } from '../sim/world';
import type { Ext } from '../sim/ext';
import { GOOD, alone, clear, first, tag, watch } from './x-tags';
import type { Batch, ViewApi } from '../render/extview';

/** how much further a rooftop squad sees */ const SIGHT = 1.22;
/** corrected shells land at this share of their usual distance from the aim point: about a third more rounds near the middle */ const PULL = 0.87;
/** below this share of its strength the roof is no place to stand */ const ROOF = 0.4;
const TALL: Partial<Record<BuildingKind, true>> = { flats: true, office: true, hall: true, silo: true, pub: true, church: true, brewery: true, stadium: true };
/** Missions that aim at a spot. Smoke and suppression are meant to spread, so they are left alone. */
const AIMED: Record<string, true> = { standard: true, concentrated: true, rolling: true, phos: true, arty: true, heavyarty: true };

interface Watch { strike: number; u: number; x: number; z: number; x2: number; z2: number; line: boolean; r: number; team: 0 | 1; end: number }
interface St { watch: Watch[]; shells: [number, number]; secs: [number, number]; far: number; metres: number }

const tall = (w: World, u: Unit): Building | null => { if (u.state !== 'garrison' || u.bld < 0) return null; const b = w.buildings[u.bld]; return b && !b.dead && TALL[b.kind] ? b : null; };
const post = (w: World, u: Unit): Building | null => { const b = tall(w, u); return b && b.hp >= b.max * ROOF ? b : null; };

/** The first friendly rooftop squad that can see this ground, or undefined. */
function eyes(w: World, team: 0 | 1, x: number, z: number): Unit | undefined {
  const m = w.sightMul() * SIGHT, y = w.ground(x, z) + 1.5, bb = w.nav.bld[cellAt(x, z)];
  for (const u of w.list) if (u.team === team && u.state === 'garrison' && post(w, u) && dist(u.x, u.z, x, z) <= u.def.sight * m && w.ray(u.x, w.eye(u), u.z, x, y, z, u.bld, bb)) return u;
  return undefined;
}
/** Closest spot to the shell on the line (or point) the mission was aimed at. */
function aim(q: Strike, s: Shell): [number, number] { const dx = q.x2 - q.x, dz = q.z2 - q.z, L = dx * dx + dz * dz; if (L < 1) return [q.x, q.z]; const t = clamp(((s.x - q.x) * dx + (s.z - q.z) * dz) / L, 0, 1); return [q.x + dx * t, q.z + dz * t]; }
function correct(st: St, q: Strike, s: Shell) { const [ax, az] = aim(q, s), x = ax + (s.x - ax) * PULL, z = az + (s.z - az) * PULL; st.metres += dist(s.x, s.z, x, z); s.x = x; s.z = z; st.shells[s.team]++; }
/** Remember who is watching this mission, so the player can be shown. */
function note(w: World, st: St, q: Strike, u: Unit | undefined) {
  const i = st.watch.findIndex(k => k.strike === q.id); if (!u) { if (i >= 0) st.watch.splice(i, 1); return; }
  if (i >= 0) { st.watch[i].u = u.id; return; }
  st.watch.push({ strike: q.id, u: u.id, x: q.x, z: q.z, x2: q.x2, z2: q.z2, line: q.line, r: q.r * PULL, team: q.team, end: q.t + 6 }); w.radio('x_rooftop_eyes', q.owner, q.team, undefined, 150);
}

// ---------------------------------------------------------------- the lookout post: planks, a canvas wind break, two people, a scope and a pale pennon
const CLOTH = 0x7a7458, SKIN = 0xa9795a;
/** Stands still on the roof. y = 0 is the planking; the legs run down through the tiles. */
const stand = () => {
  const g = new Geo(); for (let i = 0; i < 5; i++) g.mat(MAT.FLAT, [0x8d7753, 0x7d6a4b, 0x95805c, 0x84704e, 0x8a7550][i]).box(0, 0.05 - (i % 2) * 0.015, -0.96 + i * 0.48, 2.8, 0.09, 0.44);
  g.mat(MAT.FLAT, 0x6b5a40); for (const x of [-1.3, 1.3]) for (const z of [-1.1, 1.1]) g.box(x, -0.3, z, 0.1, 2.7, 0.1);
  g.mat(MAT.PAINT, CLOTH).box(0, 0.58, 1.14, 2.56, 0.72, 0.04, { rz: 0.012 }).box(0, 0.6, -1.14, 2.56, 0.76, 0.04, { rz: -0.015 }).box(1.34, 0.58, 0, 0.04, 0.74, 2.16).box(-1.34, 0.6, 0, 0.04, 0.74, 2.16);
  g.mat(MAT.FABRIC, 0x4c4a38).box(-0.95, 0.32, -0.8, 0.42, 0.46, 0.3, { bevel: 0.06 }).mat(MAT.METAL, 0x3a3d38).box(0.95, 0.24, -0.82, 0.4, 0.3, 0.26).cyl(-1.3, 2.2, -1.1, 0.035, 0.02, 2.3, 'y', 5);
  return g;
};
/** One person facing +Z. lean tips them towards what they are looking at. */
const person = (g: Geo, x: number, z: number, lean: number, armsTo: [number, number, number]) => {
  g.push(x, 0.1, z); g.mat(MAT.FABRIC, 0x5d5a45); for (const s of [-1, 1]) { g.box(s * 0.11, 0.42, s * 0.05, 0.16, 0.84, 0.19, { taper: [1.1, 1.1] }); g.mat(MAT.FABRIC, 0x3b3226).box(s * 0.11, 0.05, s * 0.05 + 0.05, 0.14, 0.12, 0.3).mat(MAT.FABRIC, 0x5d5a45); }
  g.push(0, 0.84, 0, lean); g.mat(MAT.PAINT, CLOTH).box(0, 0.29, 0, 0.36, 0.58, 0.24, { taper: [1.2, 1], bevel: 0.05 }).mat(MAT.FLAT, SKIN).sphere(0, 0.72, 0.03, 0.1, 0.13, 0.115, 8, 6).mat(MAT.PAINT, CLOTH).sphere(0, 0.79, 0, 0.15, 0.115, 0.17, 8, 5).cyl(0, 0.77, 0.01, 0.2, 0.17, 0.025, 'y', 10);
  for (const s of [-1, 1]) { const a: [number, number, number] = [s * 0.23, 0.5, 0], b = armsTo, dx = b[0] + s * 0.07 - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); g.push(a[0], a[1], a[2], Math.asin(clamp(-dy / L, -1, 1)), Math.atan2(dx, dz)); g.mat(MAT.PAINT, CLOTH).cyl(0, 0, L * 0.45, 0.065, 0.05, L * 0.9, 'z', 6).mat(MAT.FLAT, SKIN).box(0, 0, L * 0.94, 0.08, 0.09, 0.1); g.pop(); }
  g.pop(); g.pop();
};
/** Turns to face whatever is being watched. */
const watchers = () => {
  const g = new Geo(); person(g, 0.42, -0.42, 0.22, [0, 0.5, 0.42]); person(g, -0.5, -0.12, 0.05, [0, 0.36, 0.34]);
  g.mat(MAT.FLAT, 0xd9d2ba).box(-0.5, 1.33, 0.27, 0.26, 0.02, 0.34, { rx: -0.35 });   // the notebook
  g.mat(MAT.METAL, 0x2e302c); for (let i = 0; i < 3; i++) { const a = i * 2.094; g.push(0.42, 1.42, 0.38, 0.27, a); g.cyl(0, -0.68, 0, 0.018, 0.024, 1.36, 'y', 4).pop(); }
  g.push(0.42, 1.52, 0.38, 0.05); g.mat(MAT.PAINT, CLOTH).cyl(0, 0, 0.08, 0.055, 0.085, 0.62, 'z', 9).mat(MAT.GLASS, 0x26343a).cyl(0, 0, 0.4, 0.07, 0.07, 0.02, 'z', 9).mat(MAT.RUBBER, 0x1c1c1a).cyl(0, 0.03, -0.27, 0.035, 0.03, 0.12, 'z', 7).pop();
  return g;
};
/** Flies along +X from the mast. Pale cloth: neither side's colour. */
const pennon = () => new Geo().mat(MAT.FLAT, 0xefe6c4).box(0.36, 0, 0, 0.72, 0.62, 0.025, { rz: -0.03 }).mat(MAT.FLAT, 0x2c3b4a).box(0.86, -0.03, 0.01, 0.3, 0.52, 0.025, { rz: -0.05, ry: 0.07 }).mat(MAT.FLAT, 0xefe6c4).box(1.2, -0.06, -0.01, 0.4, 0.42, 0.025, { rz: -0.08, ry: -0.08 });
export const budget = 1600;
export const models: Record<string, (r: () => number) => Model> = { x_rooftop_post: () => ({ parts: [{ name: 'stand', geo: stand() }, { name: 'watchers', geo: watchers() }, { name: 'pennon', geo: pennon(), pivot: [-1.3, 3, -1.1] }] }) };

/** Where the planking goes on each kind of roof, measured from the building models: x, y, z in the building's own metres. */
const SPOT: Partial<Record<BuildingKind, [number, number, number]>> = { flats: [0, 12.2, 0], office: [0, 20.88, -1], hall: [0, 21.3, 5.5] /* top of the clock tower, around the flagpole */, silo: [-11, 23.9, -1.2], pub: [0, 9.88, 0], church: [0, 9.88, -1], brewery: [2.8, 18.75, 0] /* the malt tower's ridge */, stadium: [0, 10.3, -4.6] /* over the arms, where the tin is stiffest */ };
const SCALE = 1.2, MAX = 48;
/** World position of a post, following how the game seats and turns its buildings. */
function place(w: World, b: Building): [number, number, number, number] {
  const k = KINDS[b.kind], v = b.seed % 5; let [x, y, z] = SPOT[b.kind]!; if (b.kind === 'silo' && v === 2) x = -x; /* this one has its lift tower at the other end */ if (b.kind === 'flats' && v === 4) { y = 11.45; z = -2.8; } /* flat roof, clear of the stair head */
  x *= b.w / k.w; y *= b.h / k.h; z *= b.d / k.d; const [ew, ed] = b.rot % 2 ? [b.d, b.w] : [b.w, b.d], mid = w.ground(b.x, b.z); let lo = mid; for (const sx of [-1, 1]) for (const sz of [-1, 1]) lo = Math.min(lo, w.ground(b.x + (sx * ew) / 2, b.z + (sz * ed) / 2));
  const a = (b.rot * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); return [b.x + x * c + z * s, Math.max(lo, mid - 0.8) + 0.02 + y, b.z - x * s + z * c, a];
}

export const radio = { x_rooftop_eyes: { who: 'unit', pri: 1, own: true, calm: ['We can see that from the roof. We\'ll talk your rounds in.', 'Good view from up here. We\'ll call the corrections.', 'We can see your target from the roof. Go ahead.'], hard: ['Roof here. We can see it. Keep firing.', 'We see your target. Calling corrections.', 'Still on the roof. We have your target.'] } };

const mine = (team: number, t: 0 | 1) => team < 0 || team === t;
export const ext: Ext<St> = {
  id: 'rooftop', name: 'Good view', blurb: 'Squads in tall buildings see further and help friendly guns land closer.',
  state: () => ({ watch: [], shells: [0, 0], secs: [0, 0], far: 0, metres: 0 }),
  sim: {
    sight: (w, u) => (u.state === 'garrison' && post(w, u) ? SIGHT : 1),
    on(w, e, s) {
      if (e.t === 'strike') { const q = w.strikes.find(k => k.id === e.s); if (!q || !AIMED[q.kind]) return; const u = eyes(w, q.team, (q.x + q.x2) / 2, (q.z + q.z2) / 2); if (!u) return; note(w, s, q, u); if (q.unit < 0) for (const h of w.shells) if (h.strike === q.id) correct(s, q, h); }
      else if (e.t === 'gunfire') { // the round has just left the barrel: it is the newest one belonging to this gun
        for (let i = w.shells.length - 1; i >= 0; i--) { const h = w.shells[i], q = w.strikes.find(k => k.id === h.strike); if (!q || q.unit !== e.u) continue; if (!AIMED[q.kind]) return; const [ax, az] = aim(q, h), u = eyes(w, q.team, ax, az); note(w, s, q, u); if (u) correct(s, q, h); return; }
      }
    },
    second(w, s) {
      for (let i = s.watch.length - 1; i >= 0; i--) if (s.watch[i].end < w.time) s.watch.splice(i, 1);
      const m = w.sightMul(); for (const u of w.list) if (u.state === 'garrison' && post(w, u)) { s.secs[u.team]++; const R = u.def.sight * m; for (const b of w.list) if (b.team !== u.team && b.state === 'active' && b.def.cls !== 'air' && b.cover !== 'building' && b.cover !== 'trees' && b.seenT > w.time && w.time - b.firedT > 3) { const d = dist(u.x, u.z, b.x, b.z); if (d > R && d <= R * SIGHT && w.los(u, b)) s.far++; } }
    },
  },
  view: {
    init(v) { const m = v.mem; m.stand = v.batch(stand(), MAX); m.men = v.batch(watchers(), MAX, true); m.flag = v.batch(pennon(), MAX, true); m.at = {}; m.yaw = {}; for (const k of ['stand', 'men', 'flag']) { m[k].mesh.visible = false; v.root.add(m[k].mesh); } },
    frame(v: ViewApi, w, s, dt) {
      const m = v.mem, A = m.stand as Batch, B = m.men as Batch, C = m.flag as Batch; let n = 0; const wind = Math.atan2(-w.wind[1], w.wind[0]), foe = (t: 0 | 1) => w.map.bases[1 - t];
      for (const u of w.list) {
        if (n >= MAX) break; if (u.state !== 'garrison' || !mine(v.team, u.team)) continue; const b = post(w, u); if (!b || b.occ[0] !== u.id) continue;   // one post per roof
        const [x, y, z, a] = (m.at[b.id] ??= place(w, b)) as [number, number, number, number], k = s.watch.find(q => b.occ.includes(q.u)), t = u.tgt[0] ?? u.tgt[1], g = t !== null && t !== undefined ? w.units.get(t) : undefined, f = foe(u.team);
        const want = k ? Math.atan2((k.x + k.x2) / 2 - x, (k.z + k.z2) / 2 - z) : g && v.see(g) ? Math.atan2(g.x - x, g.z - z) : Math.atan2(f.x - x, f.z - z) + Math.sin(v.time * 0.16 + b.id) * 0.9, was = m.yaw[b.id] ?? want, turn = wrap(want - was), yaw = (m.yaw[b.id] = was + clamp(turn, -dt * 1.2, dt * 1.2));
        const hurt = 1 - b.hp / b.max, c = Math.cos(a), q = Math.sin(a), mx = -1.3 * SCALE, mz = -1.1 * SCALE; A.set(n, x, y, z, a, SCALE, 0, 0, u.team, hurt * 0.5); B.set(n, x, y, z, yaw, SCALE, 0, 0, u.team, 0);
        C.set(n, x + mx * c + mz * q, y + 3 * SCALE, z - mx * q + mz * c, wind + Math.sin(v.time * 2.3 + b.id) * 0.16, SCALE, 0, Math.sin(v.time * 3.1 + b.id * 2) * 0.07, 2, hurt * 0.5); n++;
      }
      for (const q of [A, B, C]) { q.mesh.visible = n > 0; q.commit(n); }
      for (const k of s.watch) if (mine(v.team, k.team)) { const c: [number, number, number, number] = [0.95, 0.88, 0.62, 0.8]; if (k.line) v.line(k.x, k.z, k.x2, k.z2, 0.35, c, 5); else v.ring(k.x, k.z, k.r, 0.6, c, 5); }
    },
  },
  hud: {
    draw(h, w, s) { watch(h); if (h.team < 0 || h.camDist > 260) return; for (const k of s.watch) if (k.team === h.team) { const q = w.strikes.find(t => t.id === k.strike), u = w.units.get(k.u); if (!alone(h, k.u) && !(q && alone(h, q.unit)) && !(u && (u.owner === h.me || q?.owner === h.me) && first(w, 'watched', u))) continue; const x = (k.x + k.x2) / 2, z = (k.z + k.z2) / 2, p = h.project(x, w.ground(x, z) + 1, z); if (p.ok && clear(h, p.x, p.y + 16)) h.text('Watched from a roof', p.x, p.y + 16, '#f0e4b4', 14); } },
    tag: tag('rooftop', GOOD, (w, u, s) => (!post(w, u) ? '' : s.watch.some(k => k.u === u.id) ? 'Good view, guiding guns' : 'Good view')),
    tip: (w, u, s) => { if (post(w, u)) return 'Lookout on the roof: sees further, helps our guns land closer'; if (tall(w, u)) return 'The roof is too badly hit to keep a lookout on'; return u.def.arty && s.watch.some(k => w.strikes.some(q => q.id === k.strike && q.unit === u.id)) ? 'A squad on a roof is correcting its fire' : ''; },
  },
  debrief: (w, team, me, s) => (s.shells[team] ? [{ title: 'From the rooftops', lines: [`Lookouts on high roofs corrected ${s.shells[team]} of our shells. Theirs corrected ${s.shells[1 - team]}.`], place: 'side' }] : []),
  probe: (w, s) => ({ rooftopSeconds: s.secs[0] + s.secs[1], shellsCorrected: s.shells[0] + s.shells[1], metresCloserPerShell: +(s.metres / Math.max(1, s.shells[0] + s.shells[1])).toFixed(2), sightingsBeyondNormalRange: s.far }),
};
