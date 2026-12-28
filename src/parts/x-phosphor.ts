// The guns' burning round: a white burst with streamers trailing smoke, then embers glowing in the cloud for as long as it burns. The rules are in sim/world.ts.
import type { Ext } from '../sim/ext'; import type { Emitter } from '../render/fxtypes';
const burst = (hot: number, tail: number): Emitter[] => [
  { sprite: 'flash', n: 1, life: [0.12, 0.18], size: [9, 13], speed: [0, 0], dir: 'up', spread: 0, color: [[0, 0xffffff, 1], [1, hot, 0]], glow: 14 },
  { sprite: 'spark', n: 34, life: [0.9, 2.1], size: [0.9, 0.3], speed: [12, 30], dir: 'hemi', spread: 0.8, grav: 9.8, bounce: 0.2, color: [[0, 0xffffff, 1], [0.5, hot, 1], [1, tail, 0]], glow: 12 },
  { sprite: 'puff', n: 16, life: [3, 6.5], size: [1.6, 6.5], speed: [9, 24], dir: 'hemi', spread: 0.7, grav: 1.4, drag: 1.9, wind: 0.8, color: [[0, 0xffffff, 0.9], [0.3, 0xf2efe6, 0.75], [1, 0xd8d4c8, 0]] },
];
/** Burning lumps thrown clear of the cloud, each drawing a bright thread. */
const ember = (hot: number, tail: number): Emitter[] => [{ sprite: 'spark', n: 7, life: [0.7, 1.6], size: [1, 0.35], speed: [6, 13], dir: 'up', spread: 0.75, grav: 9, bounce: 0.2, color: [[0, 0xffffff, 1], [0.35, hot, 1], [1, tail, 0]], glow: 14 }];
/** The glow coming through the smoke, drawn above it so the cloud reads as burning and not as a screen. */
const glow = (hot: number, a: number): Emitter[] => [{ sprite: 'flash', n: 1, life: [0.5, 0.9], size: [7, 11], speed: [0, 0.6], dir: 'up', spread: 0.2, color: [[0, hot, 0], [0.35, hot, a], [1, hot, 0]], glow: 3 }];
export const fx: Record<string, Emitter[]> = { x_phos_burst: burst(0xffe9a8, 0xc07020), x_phos_ember: ember(0xffe9a8, 0xc07020), x_inc_burst: burst(0xffa040, 0xa02808), x_inc_ember: ember(0xff9030, 0xa02808), x_phos_glow: glow(0xffdc90, 0.5), x_inc_glow: glow(0xff6a1c, 0.75) };
export const ext: Ext<{ clouds: number }> = {
  id: 'phosphor', name: 'Burning rounds', blurb: 'White phosphorus and incendiary shells from the guns.',
  state: () => ({ clouds: 0 }),
  sim: { on(w, e, s) { if (e.t === 'zone' && w.zones.some(z => z.id === e.z && z.kind === 'smoke' && z.r === 12)) s.clouds++; } },
  view: {
    init(v) { v.mem.lit = new Set<number>(); },
    frame(v, w, _s, dt) {
      const lit: Set<number> = v.mem.lit; for (const z of w.zones) {
        if (z.burn === undefined) continue; const mine = v.team < 0 || z.team === v.team; if (!mine && !v.seeGround(z.x, z.z)) continue; const y = w.ground(z.x, z.z), k = z.team === 1 ? 'x_inc_' : 'x_phos_';
        if (!lit.has(z.id)) { lit.add(z.id); v.fx(k + 'burst', z.x, y + 2, z.z, 1); v.light(z.x, y + 5, z.z, 70, z.team ? [18, 9, 3] : [18, 16, 11], 0.35); v.splat(z.x, z.z, 7, 0.6, 0.4); }
        if (v.every('ph' + z.id, 0.09, dt)) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * z.r * 0.8; v.fx(k + 'ember', z.x + Math.cos(a) * r, y + 2.5, z.z + Math.sin(a) * r, 1); }
        if (v.every('pg' + z.id, 0.16, dt)) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * z.r * 0.7; v.fx(k + 'glow', z.x + Math.cos(a) * r, y + 4.5, z.z + Math.sin(a) * r, 1); }
        v.light(z.x, y + 6, z.z, 45, z.team === 1 ? [7, 2.6, 0.7] : [6, 4.8, 2.8], dt * 1.5);
      }
      if (lit.size > 200) lit.clear();
    },
  },
  probe: (_w, s) => ({ burningClouds: s.clouds }),
};
