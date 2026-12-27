// Rotor wash that knows what it is blowing on. Drawing only: no rule, no tag, no sound, nothing in the battle changes.
// The game already puffs plain dust under every low helicopter (rotor_wash). This adds an outward-running ring whose every
// puff is chosen by the ground under it: dust, chaff, spray, or leaves. Faint at the 24 m cruise, hard when one comes in to land.
import type { Emitter } from '../render/fxtypes';
import type { ViewApi } from '../render/extview';
import type { Ext } from '../sim/ext';
import type { Unit, World } from '../sim/world';
import { S } from '../sim/maps';
import { SIZE, N, cellAt, clamp } from '../sim/core';

/** seconds of flight over each kind of ground (counted for the checker only), and seconds spent landing */
interface St { ground: number; water: number; trees: number; low: number }

type Keys = Emitter['color'];
const haze = (from: number, to: number, a: number): Keys => [[0, from, a * 0.3], [0.1, from, a], [0.45, to, a * 0.6], [1, to, 0]];
const chip = (c: number): Keys => [[0, c, 1], [0.8, c, 1], [1, c, 0]];
/** a puff that hugs the ground and runs outward, away from the helicopter */
const skirt = (n: number, c: Keys, big = 3.4): Emitter => ({ sprite: 'dust', n, life: [0.8, 1.6], size: [0.9, big], speed: [9, 15], dir: 'fwd', spread: 0.14, drag: 1.9, wind: 0.4, grav: -0.15, height: 0.7, color: c });
const bits = (n: number, size: number, c: number): Emitter => ({ sprite: 'debris', n, life: [0.8, 1.7], size: [size, size], speed: [7, 13], dir: 'fwd', spread: 0.35, drag: 1.5, wind: 0.5, grav: 3.5, spin: 9, radius: 1, height: 0.5, color: chip(c) });
export const fx: Record<string, Emitter[]> = {
  x_rotorwash_dust: [skirt(1, haze(0xa88a56, 0xbca67a, 0.6))],
  x_rotorwash_red: [skirt(1, haze(0x9a5a34, 0xb57a50, 0.6))],
  x_rotorwash_chaff: [skirt(0.5, haze(0xb39a62, 0xc4b080, 0.45), 2.8), bits(1.6, 0.13, 0xc9ae66)],
  x_rotorwash_grit: [skirt(0.6, haze(0x9a958a, 0xaaa59a, 0.28), 2.6)],
  x_rotorwash_spray: [skirt(1.3, haze(0xd2dcde, 0xc0ccd0, 0.55), 2.8)],
  // Rings run out over the surface. They sit just above it, or the soft edge of the particles would hide them.
  x_rotorwash_ripple: [{ sprite: 'ring', n: 1, life: [1.1, 1.5], size: [1.5, 7], speed: [0, 0], dir: 'up', spread: 0, height: 0.4, color: [[0, 0xdce6e8, 0], [0.15, 0xdce6e8, 0.5], [0.5, 0xd0dcde, 0.26], [1, 0xd0dcde, 0]] }],
  // Torn from the crown, thrown out, then they flutter: drag wins over weight.
  x_rotorwash_leaf: [
    { sprite: 'debris', n: 2, life: [1.4, 2.6], size: [0.17, 0.17], speed: [5, 10], dir: 'fwd', spread: 0.5, drag: 1.5, wind: 0.6, grav: 3.2, spin: 7, radius: 1.8, height: 4.5, color: chip(0x6c7a4a) },
    { sprite: 'debris', n: 0.7, life: [1.4, 2.6], size: [0.15, 0.15], speed: [4, 9], dir: 'fwd', spread: 0.5, drag: 1.5, wind: 0.6, grav: 3.2, spin: 8, radius: 1.8, height: 3.5, color: chip(0xa07a4c) },
  ],
};

const PULSE = 0.22, REACH = 260;
const flying = (u: Unit) => u.def.cls === 'air' && u.state === 'active';
const inside = (x: number, z: number) => x > 0 && z > 0 && x < SIZE && z < SIZE;
const wet = (w: World, x: number, z: number) => inside(x, z) && w.map.surf[cellAt(x, z)] === S.WATER;
/** 0 at the usual flying height, 1 with the wheels nearly down */
const lowness = (h: number) => clamp((22 - h) / 17, 0, 1);

/** The puff that belongs to this patch of ground, or '' for nothing. */
function kind(w: World, c: number): string {
  const s = w.map.surf[c]; if (s === S.WATER) return 'x_rotorwash_spray'; if (w.rain > 0.4) return ''; // wet ground does not blow
  if (s === S.CROP) return 'x_rotorwash_chaff'; if (s === S.ASPHALT || s === S.CONCRETE || s === S.LAWN || (s === S.GRASS && w.map.env.dry < 0.45)) return 'x_rotorwash_grit'; // green grass holds its soil
  return w.map.env.time === 'desert' ? 'x_rotorwash_red' : 'x_rotorwash_dust';
}

function wash(v: ViewApi, w: World, u: Unit) {
  const [px, py, pz] = v.pos(u), h = py - v.ground(px, pz); if (h > 26 || v.far(px, py, pz) > REACH) return;
  const low = lowness(h), pace = clamp(Math.abs(u.speed) / u.def.speed, 0, 1);
  // Air takes a moment to reach the ground, so the footprint trails a moving helicopter.
  const lag = pace * u.def.speed * 0.3 * (1 - low), x = px - Math.sin(u.rot) * lag, z = pz - Math.cos(u.rot) * lag;
  // Passing over: a puff or two. Hovering: a broken ring. Landing: a closed one.
  const n = (1.5 + 1.5 * (1 - pace) + 4 * low) * (v.quality === 'low' ? 0.5 : 1), R = 8 - 3 * low, a0 = Math.random() * Math.PI * 2, roof = v.mem.roof as Map<number, number>;
  const count = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
  for (let i = 0; i < count; i++) {
    const a = a0 + ((i + Math.random() * 0.5) / count) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), r = R * (0.8 + Math.random() * 0.4), qx = x + dx * r, qz = z + dz * r; if (!inside(qx, qz)) continue;
    const c = cellAt(qx, qz), b = roof.get(c); if (b !== undefined && !w.buildings[b].dead) continue; // the roof takes it
    const y = v.ground(qx, qz), out: [number, number, number] = [dx, 0.1, dz];
    if (w.treesIn[c].length) v.fx('x_rotorwash_leaf', qx, y, qz, 1, out, 0.6 + 0.8 * low);
    const k = kind(w, c); if (k) v.fx(k, qx, y, qz, 0.85 + 0.35 * low, out, 0.6 + 0.6 * low);
  }
  // Ripples only where a whole ring fits on the water, so they never lie across a bank.
  if (wet(w, x, z) && v.every('rip' + u.id, 0.42 - 0.12 * low, PULSE)) { let fit = 0; for (const r of [3, 5, 8]) { let ok = true; for (let i = 0; i < 8 && ok; i++) ok = wet(w, x + Math.sin(i * 0.785) * r, z + Math.cos(i * 0.785) * r); if (!ok) break; fit = r; } if (fit) v.fx('x_rotorwash_ripple', x, v.ground(x, z), z, fit / 9); }
}

export const ext: Ext<St> = {
  id: 'rotorwash', name: 'Rotor wash', blurb: 'Low helicopters blow dust, chaff, spray and leaves off what is below.',
  state: () => ({ ground: 0, water: 0, trees: 0, low: 0 }),
  sim: {
    second(w, s) { for (const u of w.list) if (flying(u) && inside(u.x, u.z)) { const c = cellAt(u.x, u.z), h = u.y - w.ground(u.x, u.z); if (h > 26) continue; if (w.map.surf[c] === S.WATER) s.water++; else s.ground++; if (w.treesIn[c].length) s.trees++; if (lowness(h) > 0.5) s.low++; } },
  },
  view: {
    init(v, w) { const roof = new Map<number, number>(); for (const b of w.buildings) for (const c of b.cells) if (c >= 0 && c < N * N) roof.set(c, b.id); v.mem.roof = roof; v.mem.down = new Set<number>(); },
    frame(v, w, _s, dt) {
      const down = v.mem.down as Set<number>;
      for (const u of w.list) {
        if (!flying(u) || !v.see(u)) continue;
        if (v.every('w' + u.id, PULSE, dt)) wash(v, w, u);
        // Each landing leaves one faint swept patch where the grass was scoured off.
        if (u.lift < 0.5) down.delete(u.id); else if (u.lift > 0.95 && !down.has(u.id) && inside(u.x, u.z)) { down.add(u.id); const q = w.map.surf[cellAt(u.x, u.z)]; if (q !== S.WATER && q !== S.ASPHALT && q !== S.CONCRETE) v.splat(u.x, u.z, 6, 0, 0.18); }
      }
    },
  },
  probe: (_w, s) => ({ secondsOverLand: s.ground, secondsOverWater: s.water, secondsOverTrees: s.trees, secondsLanding: s.low }),
};
