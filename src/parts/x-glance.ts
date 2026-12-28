// A round that a main battle tank's plate throws off: it leaves as a bright streak, the hull rings, and a word says so. The rule is in sim/world.ts.
import type { Ext } from '../sim/ext';
import type { Emitter } from '../render/fxtypes';
import { SFX_KIT } from './a-sfx';

const hot = (a: number, b: number): Emitter['color'] => [[0, 0xffffff, 1], [0.4, a, 1], [1, b, 0]];
const away = (a: number, b: number): Emitter[] => [
  { sprite: 'spark', n: 1, life: [0.55, 0.75], size: [2.6, 1.1], speed: [120, 150], dir: 'fwd', spread: 0.03, grav: 9.8, color: hot(a, b), glow: 26 },
  { sprite: 'spark', n: 3, life: [0.3, 0.6], size: [1.1, 0.3], speed: [55, 90], dir: 'fwd', spread: 0.13, grav: 9.8, drag: 0.4, bounce: 0.4, color: hot(a, b), glow: 14 },
  { sprite: 'spark', n: 22, life: [0.2, 0.6], size: [0.6, 0.2], speed: [16, 46], dir: 'fwd', spread: 0.38, drag: 1.4, grav: 9.8, bounce: 0.4, color: hot(a, b), glow: 9 },
  { sprite: 'flash', n: 1, life: [0.07, 0.1], size: [3.4, 5], speed: [0, 0], dir: 'up', spread: 0, color: hot(a, b), glow: 14 },
];
export const fx: Record<string, Emitter[]> = { x_glance: away(0xffc060, 0xd0500c), x_glance_rail: away(0xb8c0ff, 0x5a48e0) };
const { Take, glide, ad, HP, BP } = SFX_KIT;
export const sounds = {
  /** a sledgehammer on a thick plate, then the bent round tearing away through the air */
  x_glance: (sr: number, r: () => number) => { const k = new Take(sr, r, 1.7), v = k.u(0.94, 1.08); k.noise(0, 0.08, HP, 0.8, () => 3000, ad(0.001, 0.016, 1.2)); for (const [f, a, d] of [[187, 0.9, 0.13], [341, 0.6, 0.09], [613, 0.4, 0.06], [1130, 0.2, 0.03]]) k.osc(0, 1.5, () => f * v, ad(0.001, d, a)); return k.osc(0.03, 1.1, glide(2900 * v, 720 * v, 0.42), ad(0.02, 0.2, 0.05)).noise(0.03, 0.9, BP, 4, t => (2900 - 2200 * Math.min(1, t / 0.8)) * v, ad(0.02, 0.25, 0.7)).space(0.2, 1.1, 3200).out(2.1, 0.2); },
};
export const ext: Ext<{ n: [number, number]; at: Map<number, number> }> = {
  id: 'glance', name: 'Glancing hits', blurb: 'Tank rounds and missiles sometimes fly off a main battle tank.',
  state: () => ({ n: [0, 0], at: new Map() }),
  sim: { on(w, e, s) { if (e.t === 'glance') { const u = w.units.get(e.u); if (u) { s.n[u.team]++; s.at.set(u.id, w.time); } } } },
  view: { event(v, w, e) {
    if (e.t !== 'glance') return; const u = w.units.get(e.u); if (!u || !v.see(u)) return; const s = Math.random() < 0.5 ? 1 : -1, a = Math.atan2(-e.dx, -e.dz) + s * (0.9 + Math.random() * 0.7), up = 0.3 + Math.random() * 0.45, l = Math.hypot(1, up);
    v.fx(e.rail ? 'x_glance_rail' : 'x_glance', e.x, e.y, e.z, 1, [Math.sin(a) / l, up / l, Math.cos(a) / l]); v.light(e.x, e.y + 1, e.z, 30, e.rail ? [7, 7, 15] : [15, 10, 4], 0.14);
  } },
  sound: { event(a, w, e) { if (e.t !== 'glance' || a.far(e.x, e.z) > 420) return; const u = w.units.get(e.u); a.play('x_glance', u?.owner === a.me ? 1 : 0.75, { x: e.x, y: e.y, z: e.z, ref: 75, gap: 0.1 }); } },
  hud: { draw(h, w, s) {
    const L: { u: number; t: number }[] = (h.mem.l ??= []), at: Map<number, number> = (h.mem.at ??= new Map());
    for (const u of w.list) { if (!s.at.has(u.id)) continue; const n = s.at.get(u.id) ?? -99; if (n > (at.get(u.id) ?? -99)) { at.set(u.id, n); if (w.time - n < 0.5) L.push({ u: u.id, t: h.now }); } }
    h.mem.l = L.filter(q => h.now - q.t < 1.1); if (h.mapOpen || h.camDist > 190) return;
    for (const q of h.mem.l as typeof L) { const u = w.units.get(q.u); if (!u || (u.team !== h.team && h.team >= 0 && u.seenT < w.time)) continue; const p = h.project(u.x, u.y + 5 + (h.now - q.t) * 3, u.z); if (p.ok) h.text('Glanced off', p.x, p.y, u.team === h.team ? h.us : h.them, 15); }
  } },
  probe: (_w, s) => ({ offAbrams: s.n[0], offVolk: s.n[1] }),
};
