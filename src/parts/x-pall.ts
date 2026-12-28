// The country burning down. From about the seventh minute smoke stands on the horizon and over whatever has been knocked flat, a thin veil drifts across the field,
// and the light goes brown; by the thirteenth minute of a hard battle the sky belongs to it. Drawing only: nobody sees less far in the rules because of it,
// and the smoke system thins every puff that comes between the camera and a unit.
import { SIZE, clamp, dist } from '../sim/core';
import type { Ext } from '../sim/ext';
import type { World } from '../sim/world';
import type { Emitter } from '../render/fxtypes';
import type { ViewApi } from '../render/extview';

type Keys = [number, number, number][];
const col = (a: number, b: number, c: number, k: number, rise = 0.06): Keys => [[0, a, 0], [rise, a, k], [0.3, b, k * 0.85], [0.7, c, k * 0.45], [1, c, 0]];
export const fx: Record<string, Emitter[]> = {
  // the ids start with x_distant because the renderer lets those be drawn over country the player cannot see: they give nothing away
  x_distant_pall: [{ sprite: 'puff', n: 1, life: [38, 62], size: [16, 74], speed: [5, 8], dir: 'up', spread: 0.08, drag: 0.35, wind: 0.42, grav: -1.8, radius: 5, boil: 0.35, spin: 0.08, color: col(0x1d1916, 0x37312b, 0x5c5349, 0.62) }],
  x_distant_veil: [{ sprite: 'dust', n: 1, life: [16, 28], size: [26, 58], speed: [0.4, 1.6], dir: 'disc', spread: 0.3, drag: 0.5, wind: 0.4, boil: 0.2, spin: 0.05, color: [[0, 0x6a5c4c, 0], [0.3, 0x6a5c4c, 0.12], [0.7, 0x75685a, 0.1], [1, 0x75685a, 0]] }],
  x_smoulder: [{ sprite: 'puff', n: 1, life: [16, 28], size: [1.4, 11], speed: [1.8, 3.4], dir: 'up', spread: 0.18, drag: 0.5, wind: 0.5, grav: -1.9, radius: 2.4, height: 0.4, boil: 0.5, spin: 0.12, color: col(0x231f1b, 0x413b35, 0x6e665c, 0.5) }],
};
/** 0 until the seventh minute, 1 by the fourteenth, and slower to come where little has been destroyed. */
export function late(w: World): number { const t = clamp((w.time - 400) / 400, 0, 1); return t <= 0 ? 0 : t * (0.45 + 0.55 * clamp(w.ruin * 1.7 + w.burning.length / 350, 0, 1)); }
interface Site { x: number; z: number; t: number; k: number }
interface Mem { sites: Site[]; near: Site[]; due: Map<Site, number>; dead: Set<number>; step: number }
const note = (m: Mem, x: number, z: number, t: number, k: number) => { const q = m.sites.find(s => dist(s.x, s.z, x, z) < 24); if (q) { q.t = t; q.k = Math.max(q.k, k); return; } m.sites.push({ x, z, t, k }); if (m.sites.length > 60) m.sites.shift(); };

export const ext: Ext<{ peak: number }> = {
  id: 'pall', name: 'Smoke over the field', blurb: 'Late in a battle smoke stands on the horizon and drifts across the ground.',
  state: () => ({ peak: 0 }),
  sim: { second(w, s) { s.peak = Math.max(s.peak, late(w)); } },
  view: {
    init(v) { v.mem.m = { sites: [], near: [], due: new Map(), dead: new Set(), step: 0 } as Mem; },
    /** what has been hit hard enough to go on smoking, noted only where the player saw it happen */
    event(v, w, e) { if (e.t === 'boom' && ['bomb', 'fuel', 'deep', 'vehicle', 'rod', 'nuke'].includes(e.size) && v.seeGround(e.x, e.z)) note(v.mem.m, e.x, e.z, w.time, e.size === 'vehicle' ? 0.7 : 1.2); },
    frame(v, w, _s, dt) {
      if (dt <= 0) return; const m = v.mem.m as Mem, L = late(w), low = v.quality === 'low' ? 2 : v.quality === 'medium' ? 1.4 : 1;
      if (v.every('look', 1, dt)) { for (const b of w.buildings) if (b.dead && !m.dead.has(b.id) && v.seeGround(b.x, b.z)) { m.dead.add(b.id); note(m, b.x, b.z, w.time, 1.3); } const d = (s: Site) => v.far(s.x, 0, s.z); m.near = [...m.sites].sort((a, b) => d(a) - d(b)).slice(0, 16); }
      if (L <= 0.02) return; const H = Math.round(3 + 9 * L);
      if (v.every('far', 4.4 / H * low, dt)) { const i = m.step++ % H, a = i * 2.399 + w.seed % 6, R = SIZE * 0.5 * (1.12 + (i * 0.37) % 0.55), s = 0.8 + 0.6 * ((i * 0.61) % 1) + L * 0.5; v.fx('x_distant_pall', SIZE / 2 + Math.cos(a) * R, 6, SIZE / 2 + Math.sin(a) * R, s, undefined, 1.7); } // view.fx sends 0.6 of a far effect
      for (const s of m.near) { if (v.time < (m.due.get(s) ?? 0)) continue; const old = clamp((w.time - s.t) / 420, 0, 1), far = v.far(s.x, 0, s.z); m.due.set(s, v.time + (1.5 + old * 1.6) * low * (0.8 + Math.random() * 0.4) * (far > 600 ? 1.7 : 1)); v.fx('x_smoulder', s.x, v.ground(s.x, s.z), s.z, s.k * (0.7 + 0.5 * L) * (far > 600 ? 1.5 : 1), undefined, far > 300 ? 1.7 : 1); } if (m.due.size > 200) m.due.clear();
      // the veil keeps off the lens: never nearer than ninety metres, and low enough to lie behind what stands in front of it
      if (v.every('veil', 0.75 / L * low, dt)) { const e = v.cam.matrixWorld.elements, fx0 = -e[8], fz0 = -e[10], l = Math.hypot(fx0, fz0) || 1, p = v.cam.position, d = 110 + Math.random() * 520, q = (Math.random() - 0.5) * (120 + d * 0.9), x = p.x + fx0 / l * d - fz0 / l * q, z = p.z + fz0 / l * d + fx0 / l * q; v.fx('x_distant_veil', x, v.ground(x, z) + 9 + Math.random() * 22, z, 0.7 + d / 900, undefined, d > 300 ? 1.7 : 1); }
    },
    sky(k, w) { const L = late(w); if (L <= 0) return; k.smoke = Math.max(k.smoke, L * 0.42); k.exposure *= 1 - 0.05 * L; },
  },
  probe: (_w, s) => ({ thickest: +s.peak.toFixed(2) }),
};
