// Firebreaks. Engineers left standing in dry paddock cut a ring of bare earth around themselves, one stretch at a time,
// and beat out grass fire that comes within reach. A full ring takes about a minute: warning is what saves them,
// and a fire lit close by still gets in among the squad about half the time.
import { CELL, N, cellOf, dist } from '../sim/core';
import type { Unit, World } from '../sim/world';
import type { Ext } from '../sim/ext';
import { JOB, tag } from './x-tags';

const SETTLE = 5, REACH = 10, SHARE = 10, GRASS_SECS = 5, TREE_SECS = 8, BEAT = 2;
/** Two cells out, corners left off: fire only spreads to the four cells beside it, so this ring has no gaps. */
const RING: [number, number][] = [[0, -2], [1, -2], [2, -1], [2, 0], [2, 1], [1, 2], [0, 2], [-1, 2], [-2, 1], [-2, 0], [-2, -1], [-1, -2]];

interface Break { cx: number; cz: number; /** cell being cleared, -1 none */ c: number; work: number; done: boolean; cut: number }
interface Job { k: 'cut' | 'beat' | 'held'; c: number; b: number }
interface St { still: Map<number, { x: number; z: number; t: number }>; jobs: Map<number, Job>; breaks: Break[]; /** cleared cells in order */ cut: number[]; mask: Uint8Array; secs: number; beaten: number; held: number }

const mid = (c: number) => (c + 0.5) * CELL;
/** Something left here that would carry a fire. */
const burns = (w: World, c: number) => w.fuel[c] > 0 && w.fire[c] <= 0 && !w.burnt[c] && w.nav.bld[c] < 0;
const cells = (b: { cx: number; cz: number }) => { const L: number[] = []; for (const [dx, dz] of RING) { const x = b.cx + dx, z = b.cz + dz; if (x >= 0 && z >= 0 && x < N && z < N) L.push(z * N + x); } return L; };

/** The next stretch: nearest the closest fire if one is about, otherwise the side the wind comes from. */
function pick(w: World, b: Break): number {
  let fx = -w.wind[0], fz = -w.wind[1], near = 80;
  for (const c of w.burning) { const dx = mid(c % N) - mid(b.cx), dz = mid((c / N) | 0) - mid(b.cz), d = Math.hypot(dx, dz); if (d < near) { near = d; fx = dx; fz = dz; } }
  let best = -1, top = -Infinity;
  for (const c of cells(b)) if (burns(w, c)) { const v = ((c % N) - b.cx) * fx + (((c / N) | 0) - b.cz) * fz; if (v > top) { top = v; best = c; } }
  return best;
}

function work(w: World, u: Unit, s: St) {
  if (u.def.id !== 'engineer' || u.state !== 'active') { s.still.delete(u.id); return; }
  let a = s.still.get(u.id);
  if (!a || dist(a.x, a.z, u.x, u.z) > 6) { a = { x: u.x, z: u.z, t: w.time }; s.still.set(u.id, a); }
  if (u.sup > 0.5) return; // heads down
  const pace = w.time - u.firedT < 3 || w.time - u.hitT < 3 || u.repairing >= 0 || Math.abs(u.speed) > 1 ? 0.5 : 1; // half the squad is busy with something else
  // Grass within reach comes first. Burning trees are beyond a beater and a wet sack.
  let hot = -1, near = REACH;
  for (const c of w.burning) if (w.treeD[c] <= 0 && w.fire[c] > 0.05) { const d = dist(mid(c % N), mid((c / N) | 0), u.x, u.z); if (d < near) { near = d; hot = c; } }
  if (hot >= 0) { w.fire[hot] -= BEAT * pace; if (w.fire[hot] <= 0.05) { w.fire[hot] = 0.01; s.beaten++; } s.jobs.set(u.id, { k: 'beat', c: hot, b: -1 }); return; } // the world marks it burnt on its next pass
  if (w.time - a.t < SETTLE ) return;
  let i = s.breaks.findIndex(b => dist(mid(b.cx), mid(b.cz), u.x, u.z) < SHARE);
  if (i < 0) {
    if (w.map.env.dry * (1 - w.rain) * w.rules.fire < 0.2) return; // too damp to carry a fire
    const b: Break = { cx: cellOf(u.x), cz: cellOf(u.z), c: -1, work: 0, done: false, cut: 0 };
    let n = 0; for (const c of cells(b)) if (burns(w, c)) n++;
    if (n < 4) return;
    i = s.breaks.push(b) - 1;
  }
  const b = s.breaks[i];
  if (!b.done && (b.c < 0 || !burns(w, b.c))) { b.c = pick(w, b); b.work = 0; if (b.c < 0) b.done = true; }
  if (b.done) { if (b.cut) s.jobs.set(u.id, { k: 'held', c: -1, b: i }); return; }
  s.secs++; s.jobs.set(u.id, { k: 'cut', c: b.c, b: i });
  if ((b.work += pace) >= (w.treeD[b.c] > 0 ? TREE_SECS : GRASS_SECS)) { w.fuel[b.c] = 0; s.mask[b.c] = 1; s.cut.push(b.c); b.cut++; b.c = -1; }
}

export const ext: Ext<St> = {
  id: 'firebreak', name: 'Firebreaks', blurb: 'Engineers standing in dry grass clear a firebreak and beat out small fires.',
  state: () => ({ still: new Map(), jobs: new Map(), breaks: [], cut: [], mask: new Uint8Array(N * N), secs: 0, beaten: 0, held: 0 }),
  sim: {
    second(w, s) { s.jobs.clear(); for (const u of w.list) if (u.def.id === 'engineer') work(w, u, s); },
    on(w, e, s) { if (e.t !== 'burnt') return; const x = e.c % N; if ((x > 0 && s.mask[e.c - 1]) || (x < N - 1 && s.mask[e.c + 1]) || s.mask[e.c - N] || s.mask[e.c + N]) s.held++; },
  },
  view: {
    init(v) { v.mem.n = 0; v.mem.wait = []; },
    frame(v, w, s, dt) {
      const wait: number[] = v.mem.wait; while (v.mem.n < s.cut.length) wait.push(s.cut[v.mem.n++]);
      // Bare earth goes down once the player can see the place, so a fresh strip never gives a hidden squad away.
      if (wait.length && v.every('earth', 0.25, dt)) for (let i = wait.length - 1; i >= 0; i--) { const x = mid(wait[i] % N), z = mid((wait[i] / N) | 0); if (v.seeGround(x, z)) { v.splat(x, z, 3.3, 0, 1); wait.splice(i, 1); } }
      if (s.jobs.size && v.every('dirt', 0.9, dt)) for (const [id, j] of s.jobs) {
        if (j.c < 0) continue; const u = w.units.get(id); if (!u || !v.see(u)) continue;
        const x = mid(j.c % N) + (Math.random() - 0.5) * 3, z = mid((j.c / N) | 0) + (Math.random() - 0.5) * 3, y = v.ground(x, z);
        if (v.far(x, y, z) < 160) v.fx('dust_wheel', x, y + 0.1, z, 0.7);
      }
    },
  },
  hud: {
    tag: tag('firebreak', JOB, (w, u, s) => { const j = s.jobs.get(u.id); return !j ? '' : j.k === 'cut' ? 'Cutting break' : j.k === 'beat' ? 'Beating out fire' : 'Firebreak cut'; }),
    tip: (w, u, s) => { const j = s.jobs.get(u.id); if (!j || j.k !== 'cut') return ''; const b = s.breaks[j.b]; let left = 0; for (const c of cells(b)) if (burns(w, c)) left++; return `Firebreak ${Math.round((b.cut / Math.max(1, b.cut + left)) * 100)}% cut`; },
  },
  probe: (w, s) => ({ breaksStarted: s.breaks.length, breaksFinished: s.breaks.filter(b => b.done).length, stretchesCut: s.cut.length, secondsCutting: s.secs, grassFiresBeaten: s.beaten, burnsStoppedAtABreak: s.held }),
};
