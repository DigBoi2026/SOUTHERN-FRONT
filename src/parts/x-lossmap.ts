// After the battle: one map of where every vehicle, aircraft and squad was lost, on both sides.
// It only watches. Nothing here touches the fight, and nothing is shown until it is over.
import type { Ext } from '../sim/ext';
import type { Unit, World } from '../sim/world';
import { SIZE, dist } from '../sim/core';
import { brief } from '../sim/maps';

/** k: 0 squad, 1 vehicle, 2 aircraft. t is when it was knocked out, not when the wreck finally burnt. */
interface Loss { id: number; t: number; x: number; z: number; team: 0 | 1; k: 0 | 1 | 2 }
interface St { L: Loss[]; recovered: number }

let K = 1;
const PX = 420, /** the worst of it: losses within this many metres and seconds of each other */ NEAR = 40, SPAN = 60, /** opacity for the first, middle and last third */ SHADE = [0.38, 0.68, 1];
const f1 = (v: number) => v.toFixed(1), clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const esc = (t: string) => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const kind = (u: Unit): 0 | 1 | 2 => (u.def.cls === 'inf' ? 0 : u.def.cls === 'air' ? 2 : 1);
/** Dot, square, triangle, larger for what is dearer to lose. A full match loses 400 to 550 units, so a squad has to be a small mark. */
const shape = (k: number, x: number, y: number) => k === 0 ? `M${f1(x - 1.9)} ${f1(y)}a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0-3.8 0z` : k === 1 ? `M${f1(x - 2.4)} ${f1(y - 2.4)}h4.8v4.8h-4.8z` : `M${f1(x)} ${f1(y - 4.6)}l4.2 7.4h-8.4z`;
const SIZE_OF = [2.4, 3.1, 4.4];
const colour = (ours: boolean) => (ours ? 'var(--us,#7fb59a)' : 'var(--them,#e0672a)');
/** ours are solid, theirs are hollow, so the sides read apart without colour */
const paint = (ours: boolean) => (ours ? `fill:${colour(true)};stroke:${colour(true)};stroke-width:.6` : `fill:#1b1e15;stroke:${colour(false)};stroke-width:1.3`);

/** The tightest knot of losses: the largest number that fell close together inside a minute. */
function worst(L: Loss[]): Loss[] {
  let best: Loss[] = [], spread = Infinity;
  for (const a of L) { const q = L.filter(b => b.t >= a.t && b.t <= a.t + SPAN && dist(a.x, a.z, b.x, b.z) <= NEAR); if (q.length < best.length) continue; const s = Math.max(...q.map(b => b.t)) - a.t; if (q.length > best.length || s < spread) { best = q; spread = s; } }
  return best;
}
const mean = (L: Loss[]) => ({ x: L.reduce((s, l) => s + l.x, 0) / Math.max(1, L.length), z: L.reduce((s, l) => s + l.z, 0) / Math.max(1, L.length) });
const nearest = (w: World, x: number, z: number) => { let p = w.points[0], d = Infinity, cx = 0, cz = 0; for (const q of w.points) for (const c of q.circles) { const e = dist(x, z, c.x, c.z); if (e < d) { d = e; p = q; cx = c.x; cz = c.z; } } return { p, d, cx, cz }; };
const called = (n: string) => (/ (Street|Hill)$/.test(n) ? n : `the ${n.replace(/^The /, '')}`);
function place(w: World, team: number, x: number, z: number): string {
  const B = w.map.bases, b = B.findIndex((q, i) => { if (w.mission) return dist(q.x, q.z, x, z) < q.r; const [z0, z1] = w.dropZone(i as 0 | 1); return z >= z0 && z <= z1; }); if (b >= 0) return `in ${b === team ? 'our' : 'their'} landing zone`;
  if (!w.points.length) return 'out in the open'; const n = nearest(w, x, z), name = called(brief(n.p.name)); if (n.d < 32) return `at ${name}`;
  const way = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][(Math.round(Math.atan2(z - n.cz, x - n.cx) / (Math.PI / 4)) + 8) % 8];
  return `${Math.round(n.d / 10) * 10} m ${way} of ${name}`;
}
function words(w: World, L: Loss[], team: number): string {
  if (!L.length) return 'Neither side lost a vehicle, an aircraft or a squad.';
  const W = worst(L); if (W.length < 3) return 'The losses were scattered. No one place or minute was much worse than the rest.';
  const us = W.filter(l => l.team === team).length, them = W.length - us, t0 = Math.min(...W.map(l => l.t)), sec = Math.max(1, Math.round(Math.max(...W.map(l => l.t)) - t0)), c = mean(W);
  const who = !them ? `${us} of ours` : !us ? `${them} of theirs` : `${us} of ours and ${them} of theirs`;
  let out = `The worst of it was ${place(w, team, c.x, c.z)} at ${clock(t0)}, where ${who} were lost ${sec > 45 ? 'inside a minute' : sec < 2 ? 'at once' : `in ${sec} seconds`}.`;
  let top = w.points[0], n = 0; for (const p of w.points) { const k = L.filter(l => p.circles.some(q => dist(l.x, l.z, q.x, q.z) < 60)).length; if (k > n) { n = k; top = p; } }
  if (L.length >= 10 && n >= L.length * 0.25) out += ` Over the whole battle, ${n} of the ${L.length} losses fell in or around ${called(top.name)}.`;
  return out;
}

function map(w: World, L: Loss[], team: number): string {
  K = PX / (w.map.n * 4); const end = Math.max(1, w.endT || w.time), M = L.map(l => ({ l, x: l.x * K, y: l.z * K, x0: l.x * K, y0: l.z * K }));
  // Ease overlapping marks apart so a crowded spot looks crowded. None moves more than about 15 m on the ground.
  for (let it = 0; it < 24; it++) {
    for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) { const a = M[i], b = M[j], want = SIZE_OF[a.l.k] + SIZE_OF[b.l.k]; let dx = b.x - a.x, dy = b.y - a.y; if (Math.abs(dx) >= want || Math.abs(dy) >= want) continue; let d = Math.hypot(dx, dy); if (d >= want) continue; if (d < 0.05) { const g = (i * 7 + j) * 2.4; dx = Math.cos(g); dy = Math.sin(g); d = 1; } const m = (want - d) / 2 / d; dx *= m; dy *= m; a.x -= dx; a.y -= dy; b.x += dx; b.y += dy; }
    for (const m of M) { const dx = m.x - m.x0, dy = m.y - m.y0, q = Math.min(1, 10 / Math.max(0.01, Math.hypot(dx, dy))); m.x = Math.min(PX - 6, Math.max(6, m.x0 + dx * q)); m.y = Math.min(PX - 6, Math.max(6, m.y0 + dy * q)); }
  }
  const line = (p: [number, number][]) => 'M' + p.map(q => `${f1(q[0] * K)} ${f1(q[1] * K)}`).join('L');
  const roads = w.map.roads.map(r => `<path d="${line(r.pts)}" style="fill:none;stroke:#e9e2d0;stroke-linejoin:round;stroke-opacity:${r.kind === 'asphalt' ? 0.17 : 0.11};stroke-width:${r.kind === 'rail' ? 1.5 : f1(Math.max(2, r.w * K))}${r.kind === 'rail' ? ';stroke-dasharray:4 3' : ''}"/>`).join('');
  const rings = w.points.map(p => p.circles.map(c => `<circle cx="${f1(c.x * K)}" cy="${f1(c.z * K)}" r="${f1(c.r * K)}"/>`).join('')).join('');
  const text = (x: number, y: number, t: string, css: string, a = 'middle') => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${a}" style="font-size:13px;font-weight:600;paint-order:stroke;stroke:#1b1e15;stroke-width:3px;stroke-linejoin:round;${css}">${esc(t)}</text>`;
  const W = worst(L), hot = W.length >= 3, c = mean(W); let R = 0; for (const m of M) if (hot && W.includes(m.l)) R = Math.max(R, Math.hypot(m.x - c.x * K, m.y - c.z * K)); R += 9; const hx = c.x * K, hy = c.z * K, low = hy + R + 20 > PX - 24;
  const names = w.points.map(p => { const xs = p.circles.map(q => q.x * K), t = brief(p.name).replace(/^The /, ''), half = t.length * 3.2 + 4, x = Math.min(PX - half, Math.max(half, (Math.min(...xs) + Math.max(...xs)) / 2)); let y = Math.min(...p.circles.map(q => (q.z - q.r) * K)) - 7; if (hot && Math.abs(x - hx) < half + R && Math.abs(y - 4 - hy) < R + 9) y = Math.min(y, hy - R - 11); return text(x, Math.max(28, y), t, 'fill:#bdb6a1'); }).join('');
  let marks = ''; for (let g = 0; g < 3; g++) for (const T of [1 - team, team]) { const q = M.filter(m => m.l.team === T && Math.min(2, Math.floor((m.l.t / end) * 3)) === g); if (q.length) marks += `<path d="${q.map(m => shape(m.l.k, m.x, m.y)).join('')}" style="${paint(T === team)};opacity:${SHADE[g]}"/>`; }
  const ring = hot ? `<g style="fill:none;stroke:#f2bd5b;stroke-width:2"><circle cx="${f1(hx)}" cy="${f1(hy)}" r="${f1(R)}"/><path d="M${f1(hx - R - 6)} ${f1(hy)}h6M${f1(hx + R)} ${f1(hy)}h6M${f1(hx)} ${f1(hy - R - 6)}v6M${f1(hx)} ${f1(hy + R)}v6"/></g>` + text(Math.min(PX - 54, Math.max(54, hx)), low ? hy - R - 10 : hy + R + 19, `Worst minute, ${clock(Math.min(...W.map(l => l.t)))}`, 'fill:#f2bd5b;font-weight:700') : '';
  const base = (b: number) => text(w.map.bases[b].x * K, w.map.bases[b].z < SIZE / 2 ? 15 : PX - 7, b === team ? 'Our landing zone' : 'Their landing zone', `fill:${colour(b === team)}`);
  const us = L.filter(l => l.team === team).length;
  return `<svg viewBox="0 0 ${PX} ${PX}" role="img" aria-label="Map of losses. We lost ${us}, they lost ${L.length - us}." style="flex:0 1 ${PX}px;width:100%;max-width:${PX}px;min-width:0;height:auto;aspect-ratio:1;background:#1b1e15;border:1px solid rgba(233,226,208,.25)">${roads}<g style="fill:none;stroke:#e9e2d0;stroke-opacity:.42;stroke-dasharray:3 3">${rings}</g>${marks}${names}${base(0)}${base(1)}${ring}<path d="M10 ${PX - 9}v-5M10 ${PX - 11}h${f1(100 * K)}M${f1(10 + 100 * K)} ${PX - 9}v-5" style="fill:none;stroke:#bdb6a1"/>${text(10, PX - 19, '100 m', 'fill:#bdb6a1', 'start')}</svg>`;
}
function legend(w: World, L: Loss[], team: number): string {
  const end = Math.max(1, w.endT || w.time), n = (T: number, k: number) => L.filter(l => l.team === T && l.k === k).length, icon = (k: number, ours: boolean, o = 1) => `<svg viewBox="0 0 12 12" width="18" height="18" aria-hidden="true" style="vertical-align:-.12em"><path d="${shape(k, 6, 6.5)}" style="${paint(ours)};opacity:${o}"/></svg>`;
  const cell = 'style="padding:.2em 1em .2em 0;text-align:left"', row = (k: number, t: string) => `<tr><th scope="row" ${cell}>${t}</th>${[team, 1 - team].map(T => `<td ${cell}>${icon(k, T === team)} ${n(T, k)}</td>`).join('')}</tr>`;
  const third = (g: number, t: string) => `<div>${icon(1, true, SHADE[g])} ${icon(1, false, SHADE[g])}&ensp;${t}</div>`;
  return `<div style="flex:1 1 13em"><table style="border-collapse:collapse;font-variant-numeric:tabular-nums"><thead><tr><th scope="col" ${cell}>Lost</th><th scope="col" ${cell}>Ours</th><th scope="col" ${cell}>Theirs</th></tr></thead><tbody>${row(0, 'Squads')}${row(1, 'Vehicles')}${row(2, 'Aircraft')}</tbody></table><div style="margin-top:.9em">${third(0, `Before ${clock(end / 3)}`)}${third(1, `${clock(end / 3)} to ${clock((end * 2) / 3)}`)}${third(2, `After ${clock((end * 2) / 3)}`)}</div></div>`;
}

export const ext: Ext<St> = {
  id: 'lossmap', name: 'Loss map', blurb: 'After the battle, a map of where and when both sides lost units.',
  state: () => ({ L: [], recovered: 0 }),
  sim: {
    on(w, e, s) {
      if (e.t === 'recovered') { const i = s.L.findIndex(l => l.id === e.u); if (i >= 0) { s.L.splice(i, 1); s.recovered++; } return; } // back in the fight, so not lost
      if (e.t !== 'died') return; const u = w.units.get(e.u); if (!u || u.def.fort || s.L.some(l => l.id === u.id)) return; // a wreck that later burns is still one loss
      s.L.push({ id: u.id, t: w.time, x: u.x, z: u.z, team: u.team, k: kind(u) });
    },
  },
  debrief: (w, team, _me, s) => [{ title: 'Where they were lost', lines: [words(w, s.L, team)], html: s.L.length ? `<div style="display:flex;flex-wrap:wrap;gap:1em 1.8em;align-items:flex-start;margin-top:.6em">${map(w, s.L, team)}${legend(w, s.L, team)}</div>` : '', place: 'end' }],
  probe: (w, s) => { const W = worst(s.L); return { losses: s.L.length, onScoreboard: w.cmds.reduce((n, c) => n + c.s.losses, 0), ours: s.L.filter(l => l.team === 0).length, squads: s.L.filter(l => l.k === 0).length, vehicles: s.L.filter(l => l.k === 1).length, aircraft: s.L.filter(l => l.k === 2).length, recovered: s.recovered, worstKnot: W.length }; },
};
