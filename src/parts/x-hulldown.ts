// Cover from the ground, shown to the player. The rule itself is in the battle code (World.hullDown, u.shelter): this file adds the words, the preview at the cursor and a note when ground turned a shot away.
// Drawing only. The crest and fold rule lives in x-skyline.ts; its words are given here, so a unit never carries two of them.
import { CELL, SIZE, cellAt, clamp } from '../sim/core';
import type { Unit, World } from '../sim/world';
import type { Ext } from '../sim/ext';
import { BAD, GOOD, clear, tag } from './x-tags';
import { crest } from './x-skyline';

type C4 = [number, number, number, number];
/** seconds the ground under a unit has to stay the same before its word changes */
const SETTLE = 0.9;
/** Vehicle-seconds near an enemy, by side: open, hull-down, out of sight. Shots that missed a hull-down vehicle, by the side that was shot at. */
interface St { near: number[][]; saved: [number, number] }

const ground = (u: Unit) => u.state === 'active' && u.def.cls !== 'air' && !u.def.fort && u.def.cls !== 'struct' && u.def.speed > 0;
const word = (w: World, u: Unit): string => { if (!ground(u)) return ''; const c = u.cover; if (u.shelter && c !== 'building') return u.shelter === 1 ? 'Hull-down' : 'Out of sight'; return crest(w, u) > 0 ? 'Exposed on the crest' : (u.high ?? 0) > 0.5 ? 'High ground' : ''; };
const held = new WeakMap<Unit, { now: string; next: string; t: number }>();
/** The word for a unit, held steady while it crosses small bumps. */
export function steady(w: World, u: Unit): string {
  const k = word(w, u), q = held.get(u); if (!q) { held.set(u, { now: '', next: k, t: w.time }); return ''; }
  if (k !== q.next || w.time < q.t) { q.next = k; q.t = w.time; } if (q.now !== q.next && w.time - q.t >= SETTLE) q.now = q.next; return q.now;
}

interface Spot { cell: number; inf: boolean; t: number; rose: (0 | 1 | 2)[]; here: 0 | 1 | 2; x: number; z: number }
const spots = new WeakMap<World, Spot>();
/** Cover around the 4 m square under the cursor. Worked out when the cursor enters it, then twice a second for the threat, because enemies move. */
function spot(w: World, team: 0 | 1, x: number, z: number, inf: boolean): Spot {
  const cell = cellAt(x, z), old = spots.get(w), same = old && old.cell === cell && old.inf === inf; if (same && w.time - old.t < 0.5 && w.time >= old.t) return old;
  const cx = (Math.floor(x / CELL) + 0.5) * CELL, cz = (Math.floor(z / CELL) + 0.5) * CELL, [dx, dz] = w.threatDir(team, cx, cz), s: Spot = { cell, inf, t: w.time, rose: same ? old.rose : w.rose(cx, cz, inf), here: w.shelterFrom(cx, cz, dx, dz, inf), x: cx, z: cz }; spots.set(w, s); return s;
}
/** The preview, or null when there is nothing to place: it needs own ground units selected and an ordinary or assault move at the cursor. */
function preview(w: World, team: number, me: number, sel: ReadonlySet<number>, mode: string | null, x: number, z: number): Spot | null {
  if (team < 0 || me < 0 || !sel.size || (mode !== null && mode !== 'assault') || !(x > 4 && z > 4 && x < SIZE - 4 && z < SIZE - 4) || w.nav.bld[cellAt(x, z)] >= 0) return null;
  let any = false, inf = true; for (const id of sel) { const u = w.units.get(id); if (!u || u.owner !== me || u.def.cls === 'air' || u.def.speed <= 0 || (u.state !== 'active' && u.state !== 'garrison')) continue; any = true; if (u.def.cls !== 'inf') inf = false; }
  return any ? spot(w, team as 0 | 1, x, z, inf) : null;
}
/** The one note on the field at a time: where a shot of ours went high over a hull-down vehicle. The view hears the shot, the HUD draws the word. */
const note = { w: null as World | null, x: 0, y: 0, z: 0, t: -99, last: -99, open: false };

export const ext: Ext<St> = {
  id: 'hulldown', name: 'Hull-down', blurb: 'Shows where the ground covers a vehicle, before you send it there.',
  state: () => ({ near: [[0, 0, 0], [0, 0, 0]], saved: [0, 0] }),
  sim: {
    second(w, s) { for (const u of w.list) if (ground(u) && u.def.cls !== 'inf' && (w.time - u.firedT < 14 || w.time - u.hitT < 8)) s.near[u.team][u.shelter]++; },
    on(w, e, s) { if (e.t !== 'shot' || e.hit) return; const t = w.units.get(e.tgt), u = w.units.get(e.u); if (t && u && ground(t) && t.shelter === 1 && t.def.cls !== 'inf' && u.def.cls !== 'air') s.saved[t.team]++; },
  },
  view: {
    init(v, w) { v.mem.me = w.cmds.find(c => c.human && c.team === v.team)?.id ?? -1; note.w = w; note.t = note.last = -99; note.open = false; },
    event(v, w, e) {
      if (e.t !== 'shot' || e.hit || v.mem.me < 0 || (w.time - note.last < 8 && w.time >= note.last)) return; const u = w.units.get(e.u), t = w.units.get(e.tgt);
      if (!u || !t || u.owner !== v.mem.me || u.def.cls === 'air' || !ground(t) || t.def.cls === 'inf' || !v.see(t) || !w.hullDown(u, t)) return; note.x = t.x; note.z = t.z; note.y = t.y + 6; note.t = note.last = w.time;
    },
    frame(v, w) {
      if (note.open || !v.cursor) return; const s = preview(w, v.team, v.mem.me, v.sel, v.mode, v.cursor[0], v.cursor[1]); if (!s) return; const far = v.far(s.x, v.ground(s.x, s.z), s.z); if (far > 420) return;
      // Sixteen short strokes in a ring: full length where you would be out of sight, half where only the turret shows, none in the open. The ring grows a little with distance so it can still be read.
      const R = clamp(far * 0.045, 4.5, 11), W = R * 0.028, full = R * 0.165; for (let i = 0; i < 16; i++) { const k = s.rose[i]; if (!k) continue; const a = (i * Math.PI) / 8, dx = Math.sin(a), dz = Math.cos(a), L = k === 2 ? full : full * 0.5, x = s.x + dx * R, z = s.z + dz * R, c: C4 = k === 2 ? [0.72, 0.95, 0.66, 0.62] : [1.05, 0.98, 0.66, 0.6]; v.line(x - dz * L, z + dx * L, x + dz * L, z - dx * L, W, c); }
    },
  },
  hud: {
    draw(h, w) {
      note.open = h.mapOpen; if (h.mapOpen) return; const c = h.c;
      if (h.cursor && h.camDist < 420) { const s = preview(w, h.team, h.me, h.sel, h.mode, h.cursor.x, h.cursor.z); if (s?.here) { const p = h.project(h.cursor.x, w.ground(h.cursor.x, h.cursor.z), h.cursor.z); if (p.ok && p.y > 100) { c.textAlign = 'left'; c.textBaseline = 'middle'; c.globalAlpha = 0.9; h.text(s.here === 1 ? 'Hull-down here' : 'Out of sight here', Math.min(p.x + 18, h.W - 120), p.y - 29, s.here === 1 ? '#ece2b4' : '#c4dcb4', 14); c.globalAlpha = 1; c.textAlign = 'center'; } } }
      const age = w.time - note.t; if (note.w === w && age >= 0 && age < 1.8) { const p = h.project(note.x, note.y + age * 1.2, note.z); if (p.ok && clear(h, p.x, p.y)) { c.textAlign = 'center'; c.globalAlpha = clamp((1.8 - age) * 2, 0, 1) * 0.9; h.text('Hull-down', p.x, p.y, '#e9e2d0', 14); c.globalAlpha = 1; } }
    },
    tag: tag('hulldown', t => (t === 'Exposed on the crest' ? BAD : GOOD), (w, u) => steady(w, u)),
    tip: (w, u) => { if (!ground(u) || u.cover === 'building') return ''; const fold = crest(w, u) < 0 ? ', and harder to notice until it fires' : ''; return u.shelter === 1 ? (u.def.cls === 'inf' ? 'Hull-down: a third of shots that would hit go over' : 'Hull-down: hit half as often') + fold : u.shelter === 2 ? 'Out of sight behind the ground' + fold : (u.high ?? 0) > 0.5 ? 'High ground: sees and shoots further, and hits more often downhill' : ''; },
  },
  probe: (w, s) => ({ hullDownSeconds: s.near[0][1] + s.near[1][1], outOfSightSeconds: s.near[0][2] + s.near[1][2], openSeconds: s.near[0][0] + s.near[1][0], missedUs: s.saved[0], missedThem: s.saved[1], units: w.list.length }),
};
