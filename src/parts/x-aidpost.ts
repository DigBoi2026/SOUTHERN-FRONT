// Aid posts. A standing school, hall or pavilion near a point your side holds takes in the hurt: squads inside its ring and out of the fight slowly regain strength.
// The rule is the picture: board out and lamp lit means open, and the ring drawn on the ground is exactly the reach. Lost with the building or the point.
import { Geo, MAT, type Model } from '../render/kit';
import { Rng, dist } from '../sim/core';
import type { Building, Unit, World } from '../sim/world';
import type { Batch } from '../render/extview';
import type { Ext } from '../sim/ext';
import { JOB, tag } from './x-tags';

/** Furthest a building may stand from the edge of a capture circle, metres. */ const NEAR = 70;
/** Share of full strength given back each second. Supply crates give 0.022, engineers about 0.02 to a light vehicle. */ const RATE = 0.008;
/** Seconds without firing or being hit before a squad counts as out of the fight. Walking about the yard is fine: computer commanders shuffle their squads constantly. */ const REST = 5;
const KIND = ['school', 'hall', 'pavilion', 'stadium'];

interface Post { team: number; b: number }
interface St { posts: Post[]; until: Map<number, number>; told: number[]; opened: number; lost: number; secs: number; full: number; men: [number, number]; strength: number }

const reach = (b: Building) => Math.max(b.w, b.d) / 2 + 24;
const hurt = (u: Unit) => u.def.cls === 'inf' && u.hp < u.def.hp * 0.995 && (u.state === 'active' || u.state === 'garrison') && !u.script;
const open = (w: World, q: Post) => q.b >= 0 && !w.buildings[q.b].dead && w.buildings[q.b].burn <= 0;
/** The open post this unit is standing at, or -1. */
const at = (w: World, u: Unit, s: St) => { for (let i = 0; i < s.posts.length; i++) { const q = s.posts[i]; if (q.team === u.team && open(w, q)) { const b = w.buildings[q.b]; if (dist(b.x, b.z, u.x, u.z) < reach(b)) return i; } } return -1; };
/** Seconds of quiet still needed. */
const wait = (w: World, u: Unit) => Math.max(0, REST - (w.time - Math.max(u.firedT, u.hitT)));

/** One building per point, the nearest, leaning towards the holder's own side of it. */
function choose(w: World, p: number, team: number, s: St): number {
  const P = w.points[p], base = w.map.bases[team], c0 = P.circles[0], home = dist(c0.x, c0.z, base.x, base.z); let best = -1, bs = 1e9;
  for (const b of w.buildings) {
    if (b.dead || !KIND.includes(b.kind) || s.posts.some((q, i) => i !== p && q.b === b.id)) continue;
    let d = 1e9; for (const c of P.circles) d = Math.min(d, dist(b.x, b.z, c.x, c.z) - c.r); if (d > NEAR) continue;
    const k = d + 0.4 * (dist(b.x, b.z, base.x, base.z) - home); if (k < bs) { bs = k; best = b.id; }
  }
  return best;
}

// ---- models. Origin on the ground, front towards +Z.
const RED = 0xb8231d, WHITE = 0xf2f0e8, POST = 0x8a7355;
/** A 3.6 x 1.8 m board on two posts, lettered on both faces. */
const board = () => {
  const g = new Geo(); g.mat(MAT.FLAT, POST); for (const x of [-1.5, 1.5]) g.box(x, 0.9, 0, 0.12, 3.2, 0.1);
  g.push(0, 2.1, 0).mat(MAT.FLAT, WHITE).box(0, 0, 0, 3.6, 1.8, 0.14).mat(MAT.FLAT, RED);
  for (const y of [0, Math.PI]) {
    g.push(0, 0, 0, 0, y).push(0, 0, 0.08); const h = 1.2, t = 0.26, z = 0.03;
    for (const k of [-1, 1]) g.box(-1.02 + k * 0.38, 0, 0, t, h, z, { shear: [-k * 0.3, 0] }); g.box(-1.02, -0.22, 0, 0.6, 0.2, z * 0.8);   // A
    g.box(0, 0, 0, t, h, z);                                                                                                       // I
    g.box(0.6, 0, 0, t, h, z); for (const k of [-1, 1]) g.box(0.86, k * (h / 2 - 0.11), 0, 0.5, 0.22, z * 0.9); g.box(1.2, 0, 0, t, h - 0.24, z);   // D
    g.pop().pop();
  }
  return g.pop();
};
/** A canvas porch over the way in: the lit doorway is a separate shape, so it can go dark. */
const porch = () => {
  const g = new Geo(), c = 0x9a9376, W = 1.35, L = 1.9;
  g.mat(MAT.FLAT, c); for (const k of [-1, 1]) g.box(k * W, 1.05, L / 2, 0.08, 2.5, L);
  g.box(0, 2.32, L / 2, 2.95, 0.1, L + 0.35, { rx: 0.1 });
  for (const k of [-1, 1]) g.box(k * 0.97, 1.05, L - 0.1, 0.76, 2.5, 0.07); g.box(0, 2.18, L - 0.1, 1.3, 0.3, 0.07);
  g.mat(MAT.FLAT, POST); for (const k of [-1, 1]) g.box(k * W, 1.1, L, 0.1, 2.5, 0.1);
  return g.mat(MAT.FLAT, 0x3a3630).quad([-0.6, 0.05, L - 0.5], [0.6, 0.05, L - 0.5], [0.6, 2.05, L - 0.5], [-0.6, 2.05, L - 0.5]);
};
const glow = () => new Geo().mat(MAT.LIGHT, 0xffd79a).quad([-0.6, 0.05, 1.46], [0.6, 0.05, 1.46], [0.6, 2.05, 1.46], [-0.6, 2.05, 1.46]).box(0, 2.16, 1.9, 0.2, 0.14, 0.12);
const one = (geo: Geo): Model => ({ parts: [{ name: 'hull', geo }] });
export const budget = 500;
export const models: Record<string, (r: () => number) => Model> = { x_aidpost_board: () => one(board()), x_aidpost_porch: () => one(porch().add(glow())) };

/** Where the porch goes along and out from the front wall, clear of each building's own steps and verandah. Follows the building artists' own random draws, so it meets their entrance. */
function entrance(b: Building): [number, number] {
  if (b.kind === 'stadium') return [6, b.d / 2 - 0.6]; if (b.kind === 'hall') return [0, b.d / 2 + 0.95]; const r = new Rng((b.seed % 5) * 7919 + b.kind.length * 31 + 5);
  if (b.kind === 'pavilion') return [r.next() < 0.5 ? -1.87 : 1.87, b.d / 2 + 0.95];
  for (let i = 0; i < 4; i++) r.next(); const e = 1 + Math.floor(r.next() * 3); return [-b.w / 2 + 0.3 + (e * (b.w - 6.2)) / 4 + 2.8, b.d / 2 + 1.2];
}

export const radio = {
  x_aidpost_open: { who: 'hq', pri: 0, own: false,
    calm: ['Aid post is open near {point}. Send the hurt ones there.', 'There\'s an aid post running near {point} now. Rest people beside it.', 'Medics have set up near {point}. Look for the white board.'],
    hard: ['Aid post\'s open near {point}. Bring them in.', 'Medics are up near {point}. Get your hurt off the line.', 'Light\'s on at the aid post near {point}. Send who you can.'] },
  x_aidpost_gone: { who: 'hq', pri: 1, own: false,
    calm: ['We\'ve lost the aid post near {point}.', 'The aid post near {point} is gone. Send nobody back there.', 'Aid post near {point} is out of action.'],
    hard: ['Aid post near {point} is gone.', 'Nothing left of the aid post near {point}.', 'No aid post near {point} any more. Keep them with you.'] },
};
/** One small sound, heard only from close by: a flyscreen door swinging to behind the first squad in. */
export const sounds: Record<string, (sr: number, rnd: () => number) => Float32Array> = {
  x_aidpost_door: (sr, rnd) => {
    const n = Math.floor(sr * 0.75), o = new Float32Array(n), knocks: [number, number][] = [[0.3, 1], [0.41, 0.4], [0.48, 0.16]]; let lp = 0, pk = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr; lp += (rnd() * 2 - 1 - lp) * 0.22; let v = 0;
      if (t < 0.3) v += Math.sin(6.2832 * (410 * t + 260 * t * t)) * 0.05 * Math.sin((t / 0.3) * Math.PI) * (0.6 + 0.4 * Math.sin(t * 190));
      for (const [a, k] of knocks) { const q = t - a; if (q > 0) v += k * Math.min(1, q * 900) * (lp * 1.3 * Math.exp(-q / 0.018) + Math.sin(6.2832 * 165 * q) * 0.5 * Math.exp(-q / 0.035)); }
      o[i] = v * Math.min(1, (n - 1 - i) / (sr * 0.05)); pk = Math.max(pk, Math.abs(o[i]));
    }
    for (let i = 0; i < n; i++) o[i] *= 0.6 / Math.max(pk, 1e-6); return o;
  },
};

const say = (w: World, id: string, team: number, p: number) => { const c = w.cmds.find(q => q.team === team); if (c) w.radio(id, c.id, c.team, { point: w.points[p].name }, 90, w.points[p].circles[0].x, w.points[p].circles[0].z); };

export const ext: Ext<St> = {
  id: 'aidpost', name: 'Aid posts', blurb: 'Hurt squads slowly recover at a school, hall or grandstand near a point you hold.',
  state: () => ({ posts: [], until: new Map(), told: [], opened: 0, lost: 0, secs: 0, full: 0, men: [0, 0], strength: 0 }),
  sim: {
    second(w, s) {
      w.points.forEach((p, i) => {
        const q = (s.posts[i] ??= { team: -1, b: -1 });
        if (q.team !== p.owner) {
          q.team = p.owner; q.b = -1; if (p.owner < 0) return; q.b = choose(w, i, p.owner, s); if (q.b < 0) return;
          s.opened++; const k = i * 2 + p.owner; if (!s.told.includes(k)) { s.told.push(k); say(w, 'x_aidpost_open', p.owner, i); }
        } else if (q.b >= 0 && w.buildings[q.b].dead) { q.b = -1; s.lost++; say(w, 'x_aidpost_gone', q.team, i); }
      });
      if (s.posts.every(q => q.b < 0)) return;
      for (const u of w.list) {
        if (!hurt(u) || wait(w, u) > 0 || at(w, u, s) < 0) continue;
        const g = Math.min(u.def.hp - u.hp, u.def.hp * RATE); u.hp += g; s.until.set(u.id, w.time + 1.2); s.secs++; s.strength += g; s.men[u.team] += (g / u.def.hp) * (u.def.squad ?? 6); if (u.hp >= u.def.hp * 0.995) s.full++;
      }
    },
  },
  view: {
    init(v, w) { const n = Math.max(1, w.points.length), m = v.mem; m.board = v.batch(board(), n); m.porch = v.batch(porch(), n); m.glow = v.batch(glow(), n); for (const b of [m.board, m.porch, m.glow] as Batch[]) { b.commit(0); v.root.add(b.mesh); } m.key = ''; },
    frame(v, w, s) {
      const m = v.mem; let key = ''; for (const q of s.posts) key += q.b + (open(w, q) ? '+' : '-');
      if (key !== m.key) {
        m.key = key; let n = 0, k = 0;
        for (const q of s.posts) {
          if (q.b < 0 || w.buildings[q.b].dead) continue; const b = w.buildings[q.b], ry = (b.rot * Math.PI) / 2, sn = Math.sin(ry), cs = Math.cos(ry), [ex, ez] = entrance(b);
          const put = (t: Batch, i: number, x: number, z: number, yaw: number) => { const X = b.x + x * cs + z * sn, Z = b.z - x * sn + z * cs; t.set(i, X, v.ground(X, Z), Z, ry + yaw); };
          put(m.porch, n, ex, ez, 0); const e = ex > 0 ? -1 : 1; put(m.board, n, e * (b.w / 2 - 0.5), b.d / 2 + 3.2, e * 0.6); n++;   // on the corner away from the door, turned out so it reads from the side too
          if (open(w, q)) put(m.glow, k++, ex, ez, 0);
        }
        m.board.commit(n); m.porch.commit(n); m.glow.commit(k);
      }
      // the reach, only while somebody hurt is close enough to care
      for (const q of s.posts) if (open(w, q) && (v.team < 0 || q.team === v.team)) { const b = w.buildings[q.b], R = reach(b); if (w.list.some(u => u.team === q.team && hurt(u) && u.hp < u.def.hp * 0.95 && dist(u.x, u.z, b.x, b.z) < R + 14)) v.ring(b.x, b.z, R, 0.45, [1.25, 1.2, 1.05, 0.5], 4); }
    },
  },
  sound: {
    frame(a, w, s) {
      const was: boolean[] = (a.mem.was ??= []), now = s.posts.map(() => false); for (const u of w.list) if ((s.until.get(u.id) ?? -1) > w.time && u.state !== 'dead' && (a.team < 0 || u.team === a.team)) { const i = at(w, u, s); if (i >= 0) now[i] = true; }
      now.forEach((on, i) => { const q = s.posts[i]; if (on && !was[i] && q.b >= 0) { const b = w.buildings[q.b]; if (a.far(b.x, b.z) < 70) a.play('x_aidpost_door', 0.35, { x: b.x, y: w.ground(b.x, b.z) + 1.5, z: b.z, ref: 10, gap: 20 }); } was[i] = on; });
    },
  },
  hud: {
    /** With a hurt squad selected, name the post it could reach. */
    draw(h, w, s) {
      if (h.camDist > 220) return;
      for (const q of s.posts) if (q.team === h.team && open(w, q)) { const b = w.buildings[q.b]; let near = false; for (const id of h.sel) { const u = w.units.get(id); if (u && u.team === h.team && hurt(u) && u.hp < u.def.hp * 0.95 && dist(u.x, u.z, b.x, b.z) < 110) { near = true; break; } } if (!near) continue; const p = h.project(b.x, w.ground(b.x, b.z) + b.h + 2, b.z); if (p.ok) h.text('Aid post', p.x, p.y, h.us, 13); }
    },
    tag: tag('aidpost', JOB, (w, u, s) => {
      if (!hurt(u) || at(w, u, s) < 0) return ''; const t = wait(w, u); return t > REST - 1 ? '' : t > 0 ? `Aid post in ${Math.ceil(t)} s` : 'Aid post';
    }),
    tip: (w, u, s) => (hurt(u) && at(w, u, s) >= 0 ? 'Aid post: recovers slowly inside the ring while out of the fight' : ''),
  },
  debrief(w, team, _me, s) { const n = Math.round(s.men[team]); return n < 1 ? [] : [{ title: 'Aid posts', lines: [n === 1 ? 'One soldier was patched up at an aid post and went back to their squad.' : `${n} soldiers were patched up at our aid posts and went back to their squads.`], place: 'side' }]; },
  probe: (_w, s) => ({ opened: s.opened, lostWithBuilding: s.lost, squadSecondsTreated: s.secs, squadsBackToFull: s.full, strengthReturned: Math.round(s.strength), soldiers: Math.round(s.men[0] + s.men[1]) }),
};
