// Rods from orbit. No warhead and next to no fire: a needle of tungsten at ten times the speed of sound, a white line down the whole sky, and a hole.
// The deep rod, the sixteen of a rail storm, and the seven that go in quietly under a sub-soil strike. The rules live in sim/strikes.ts; nothing here changes a fight.
import * as THREE from 'three';
import { dist } from '../sim/core';
import { HEAVE, PIT } from '../sim/strikes';
import type { Ext } from '../sim/ext';
import type { Strike, World } from '../sim/world';
import type { ViewApi } from '../render/extview';
import type { Emitter } from '../render/fxtypes';
import { SFX_KIT } from './a-sfx';

type Keys = [number, number, number][];
const { Take, boom, glide, ad, dec, LP, HP, BP } = SFX_KIT;
const dirt = (a: number, b: number, k: number): Keys => [[0, a, 0], [0.04, a, k], [0.45, b, k * 0.7], [0.8, b, k * 0.25], [1, b, 0]];
const TUNG: Keys = [[0, 0xffffff, 1], [0.25, 0xffe2a0, 1], [0.6, 0xff8a28, 1], [1, 0x7a1c04, 0]];
const EARTH: Keys = [[0, 0x4a3a26, 1], [0.93, 0x4a3a26, 1], [1, 0x4a3a26, 0]];
export const fx: Record<string, Emitter[]> = {
  // Thrown up fast, then it hangs: weak gravity and thick air make the plume look filmed at a thousand frames a second.
  x_rod_blast: [
    { sprite: 'flash', n: 1, life: [0.09, 0.11], size: [11, 15], speed: [0, 0], dir: 'up', spread: 0, height: 1, color: [[0, 0xf4f8ff, 1], [1, 0xbcd8ff, 0]], glow: 14 },
    { sprite: 'ring', n: 1, life: [0.36, 0.4], size: [2, 58], speed: [0, 0], dir: 'up', spread: 0, floor: true, color: [[0, 0xf2ece0, 0.75], [0.5, 0xe6dcc8, 0.36], [1, 0xe6dcc8, 0]] },
    { sprite: 'puff', n: 34, life: [2.6, 5.6], size: [0.8, 4.6], speed: [30, 96], dir: 'up', spread: 0.06, drag: 1.7, wind: 0.3, grav: 3.4, radius: 1, floor: true, earth: 0.9, color: dirt(0x4e3e2a, 0x8e7a5a, 0.95) },
    { sprite: 'puff', n: 30, life: [1.8, 3.8], size: [0.8, 3.8], speed: [16, 34], dir: 'up', spread: 0.62, drag: 1.3, wind: 0.3, grav: 6, radius: 2.4, floor: true, earth: 0.9, color: dirt(0x5a4830, 0x988464, 0.9) },
    { sprite: 'debris', n: 34, life: [2.4, 5], size: [0.42, 0.42], speed: [16, 52], dir: 'up', spread: 0.36, drag: 0.25, grav: 7, spin: 7, bounce: 0.25, radius: 1.4, floor: true, earth: 1, color: EARTH },
    { sprite: 'spark', n: 46, life: [0.35, 1.3], size: [0.55, 0.16], speed: [24, 92], dir: 'up', spread: 0.8, drag: 1.5, grav: 9.8, color: TUNG, glow: 11 },
    { sprite: 'dust', n: 26, life: [2.4, 5.4], size: [2, 8], speed: [18, 40], dir: 'disc', spread: 0.1, drag: 2.2, wind: 0.5, radius: 3, height: 0.6, floor: true, earth: 0.7, color: dirt(0x9a886a, 0xb4a486, 0.62) },
  ],
  /** the hole afterwards: metal still white at the bottom of it, and one thin thread of smoke */
  x_rod_hole: [
    { sprite: 'flash', n: 1, life: [0.3, 0.4], size: [3.4, 3.8], speed: [0, 0], dir: 'up', spread: 0, height: 0.2, color: [[0, 0xff7a24, 0], [0.4, 0xff7a24, 0.6], [1, 0xc03808, 0]], glow: 3 },
    { sprite: 'puff', n: 0.8, life: [2.4, 4.6], size: [0.4, 2.2], speed: [3, 6], dir: 'up', spread: 0.06, drag: 0.6, wind: 0.5, grav: -1.4, radius: 0.5, color: [[0, 0xd8d4cc, 0], [0.1, 0xd0ccc4, 0.5], [1, 0xb8b4ac, 0]] },
  ],
  /** going in without a word, seconds before the ground moves */
  x_rod_in: [
    { sprite: 'puff', n: 12, life: [1, 2.4], size: [0.6, 2.6], speed: [10, 34], dir: 'up', spread: 0.1, drag: 2, wind: 0.4, grav: 4, radius: 0.6, floor: true, earth: 0.9, color: dirt(0x5a4830, 0x988464, 0.8) },
    { sprite: 'spark', n: 14, life: [0.2, 0.6], size: [0.4, 0.14], speed: [20, 56], dir: 'up', spread: 0.6, drag: 1.4, grav: 9.8, color: TUNG, glow: 9 },
  ],
  /** the floor gone: a skirt of earth rolling out from the rim and a slow brown wall over the whole pit */
  x_pit: [
    { sprite: 'ring', n: 1, life: [1.1, 1.2], size: [30, 170], speed: [0, 0], dir: 'up', spread: 0, floor: true, color: [[0, 0xe6dcc8, 0.6], [0.5, 0xd8ccb4, 0.3], [1, 0xd8ccb4, 0]] },
    { sprite: 'puff', n: 56, life: [5, 13], size: [4, 16], speed: [3, 14], dir: 'up', spread: 0.35, drag: 1, wind: 0.35, grav: 1.2, radius: 48, floor: true, earth: 0.15, boil: 1, color: dirt(0x54442e, 0x8c7858, 0.9) },
    { sprite: 'dust', n: 80, life: [5, 14], size: [5, 18], speed: [20, 46], dir: 'disc', spread: 0.12, drag: 1.2, wind: 0.5, radius: 40, height: 1.6, floor: true, earth: 0.15, color: dirt(0x86745a, 0xaa9a7c, 0.8) },
    { sprite: 'debris', n: 80, life: [2, 4.4], size: [1.3, 1.3], speed: [8, 26], dir: 'up', spread: 0.55, grav: 9.8, spin: 5, bounce: 0.15, radius: 46, floor: true, earth: 0.15, color: EARTH },
    { sprite: 'puff', n: 12, life: [9, 18], size: [9, 22], speed: [2, 9], dir: 'up', spread: 0.3, drag: 0.6, wind: 0.75, grav: -0.5, radius: 36, height: 5, delay: [0.6, 3], floor: true, earth: 0.15, boil: 1, color: dirt(0x685842, 0x9c8c6e, 0.55) },
  ],
};
export const sounds: Record<string, (sr: number, r: () => number) => Float32Array> = {
  /** Faster than its own noise: the crack of the hit, the ground's thud, then the sky tearing from the top down. */
  x_rod_hit: (sr, r) => { const k = new Take(sr, r, 5.5); k.blast(0, 0.0014, 3).noise(0, 0.2, HP, 0.7, glide(6500, 2200, 0.05), ad(0.0006, 0.03, 2.6)).osc(0, 1.6, glide(120, 25, 0.07), ad(0.002, 0.42, 3)).noise(0, 0.9, LP, 0.9, glide(900, 90, 0.1), ad(0.003, 0.2, 2.6)); for (const [f, a] of [[211, 0.3], [347, 0.2], [589, 0.12]]) k.osc(0.004, 1.4, t => f * (1 - 0.05 * t), ad(0.001, 0.3, a)); k.blast(0.19, 0.008, 1.7).noise(0.19, 3.8, LP, 0.8, t => 200 + 2600 * Math.exp(-t / 0.7), ad(0.04, 0.9, 1.5)).noise(0.19, 2, BP, 0.8, glide(3600, 400, 0.7), ad(0.02, 0.45, 0.8)); return k.grit(0.7, 3.4, t => 210 * Math.exp(-t / 1.1), dec(0.9, 0.5), 500, 3200, 0.002, 0.009).space(0.22, 2.4, 1900).out(2, 0.5); },
  x_pit_boom: (sr, r) => boom(sr, r, { len: 9, T: 0.05, crack: 0.25, f0: 46, f1: 17, sub: 3.6, subK: 1.4, body: 1.9, bodyK: 0.7, bright: 900, roil: 1.1, crackle: 0.1, dirt: 1.8, dirtAt: 0.4, stones: 70, echo: [[0.5, 0.3, 300], [1.2, 0.2, 200]], tail: 0.6, rt: 5, drive: 3.4 }),
};

/** Metres a second on the way down, slowed enough to be seen; how long the torn air shows; and how the path leans. */
const FALL = 1500, SCAR = 1.9, HIGH = 760, LEAN = new THREE.Vector3(0.09, 1, 0.13).normalize(), UP = new THREE.Vector3(0, 1, 0);
interface Fall { x: number; z: number; t: number; big: number; seen: boolean; hit: boolean; root: THREE.Group; tip: THREE.Mesh; core: THREE.Mesh; skin: THREE.Mesh }
const glow = (c: number, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
function fall(v: ViewApi, x: number, z: number, t: number, big: number): Fall {
  const geo: THREE.CylinderGeometry = (v.mem.geo ??= new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0)), nose: THREE.CylinderGeometry = (v.mem.nose ??= new THREE.CylinderGeometry(1, 0.05, 1, 10, 1, true).translate(0, 0.5, 0));
  const root = new THREE.Group(), tip = new THREE.Mesh(nose, glow(0xfff0d0, 9)), core = new THREE.Mesh(geo, glow(0xe8f2ff, 5)), skin = new THREE.Mesh(geo, glow(0xff9a50, 1.3)); for (const m of [tip, core, skin]) { m.frustumCulled = false; root.add(m); } root.position.set(x, v.ground(x, z), z); root.quaternion.setFromUnitVectors(UP, LEAN); v.root.add(root); return { x, z, t, big, seen: false, hit: false, root, tip, core, skin };
}
const drop = (v: ViewApi, f: Fall) => { v.root.remove(f.root); for (const m of [f.tip, f.core, f.skin]) (m.material as THREE.Material).dispose(); };
/** Where the seven go in under a sub-soil strike: one in the middle and six round it, a beat apart. */
const seven = (s: Strike, i: number): [number, number, number] => { const a = s.id + i * 1.047, r = i ? 34 : 0; return [s.x + Math.cos(a) * r, s.z + Math.sin(a) * r, s.t + i * 0.07]; };

/** The ground over a sub-soil strike. It shivers, swells no higher than a man on a fence, then goes down instead of up. */
const RISE = 4.5;
function quake(v: ViewApi, w: World, s: Strike, dt: number) {
  const left = s.t + HEAVE - w.time; if (left > HEAVE || left <= 0) return; /* at nought the pit is already dug: one more dip here would stay in the drawn ground for good */ if (!(s.team === v.team || v.team < 0 || v.seeGround(s.x, s.z))) return; const k = 1 - left / HEAVE, R = s.r * 1.02, y = v.ground(s.x, s.z), up = k < 0.86 ? (k / 0.86) ** 1.7 * (1 + 0.05 * Math.sin(v.time * 38) * k) : 1 - ((k - 0.86) / 0.14) ** 1.5 * 2.2;
  v.host.heave(s.x, s.z, R, RISE * up); v.shake((0.06 + 0.4 * k * k) * Math.max(0, 1 - v.far(s.x, y, s.z) / 520)); const lift = (d: number) => RISE * up * (1 - d ** 3) ** 1.5;
  for (const u of w.list) { if (u.def.cls === 'air' || u.state === 'garrison') continue; const d = dist(u.x, u.z, s.x, s.z) / R; if (d >= 1) continue; const g = v.visual(u.id)?.group; if (g && v.see(u)) g.position.y += lift(d); }
  v.mem.ck = (v.mem.ck ?? 0) + dt * (10 + 90 * k); while (v.mem.ck > 1) { v.mem.ck--; const rim = Math.random() < 0.55, a = Math.random() * 6.283, n = Math.floor(Math.random() * 9) * 0.698 + s.id, r = (rim ? 0.94 + Math.random() * 0.1 : Math.random() * 0.85) * s.r * (rim ? 1 : Math.min(1, k * 1.5)), b = rim ? a : n + Math.sin(r * 0.2 + n) * 0.14, X = s.x + Math.cos(b) * r, Z = s.z + Math.sin(b) * r; v.fx('x_deep_crack', X, v.ground(X, Z) + 2 + Math.max(0, lift(Math.min(1, r / R))), Z, 0.6 + k * 0.7); }
}

export const ext: Ext<{ rods: number; pits: number }> = {
  id: 'rods', name: 'Rods from orbit', blurb: 'Tungsten from orbit: the deep rod, the rail storm and the sub-soil strike.',
  state: () => ({ rods: 0, pits: 0 }),
  sim: { on(_w, e, s) { if (e.t !== 'boom') return; if (e.size === 'rod') s.rods++; else if (e.size === 'deep') s.pits++; } },
  view: {
    init(v) { v.mem.falls = new Map(); v.mem.holes = []; },
    frame(v, w, _s, dt) {
      const F: Map<string, Fall> = v.mem.falls, add = (key: string, x: number, z: number, t: number, big: number, team: number) => { if (w.time > t - HIGH / FALL && w.time < t && !F.has(key)) { const f = fall(v, x, z, t, big); f.seen = team === v.team || v.team < 0 || v.seeGround(x, z); F.set(key, f); } };
      for (const q of w.shells) { if (q.kind !== 'pin' && !(q.kind === 'rocket' && q.team === 1 && q.r > 8)) continue; add(`${q.strike}:${Math.round(q.t * 1000)}`, q.x, q.z, q.t, q.kind === 'pin' ? 1.7 : 1, q.team); }
      for (const s of w.strikes) if (s.kind === 'subsoil') { if (w.time < s.t + 1) for (let i = 0; i < 7; i++) { const [x, z, t] = seven(s, i); add(`${s.id}s${i}`, x, z, t, 0.8, s.team); } quake(v, w, s, dt); }
      for (const [k, f] of F) {
        const t = w.time - f.t; if (t > SCAR || t < -2) { drop(v, f); F.delete(k); continue; } f.root.visible = f.seen; const d = Math.max(0, -t) * FALL, L = Math.max(1, HIGH - d), old = Math.max(0, t) / SCAR, fade = (1 - old) ** 2;
        f.tip.visible = t < 0.03; f.tip.position.y = d; f.tip.scale.set(1.5 * f.big, 26 * f.big, 1.5 * f.big);
        f.core.position.y = f.skin.position.y = d; f.core.scale.set(0.34 * f.big * (1 - old * 0.6), L, 0.34 * f.big * (1 - old * 0.6)); f.skin.scale.set((1 + old * 0.7) * f.big, L, (1 + old * 0.7) * f.big); (f.core.material as THREE.MeshBasicMaterial).opacity = t < 0 ? 0.9 : fade ** 3; (f.skin.material as THREE.MeshBasicMaterial).opacity = t < 0 ? 0.3 : 0.16 * fade;
        if (t >= 0 && !f.hit) { f.hit = true; if (f.seen) { const y = v.ground(f.x, f.z); if (f.big < 1) { v.fx('x_rod_in', f.x, y, f.z, 1); v.light(f.x, y + 2, f.z, 26, [8, 10, 14], 0.1); } else { v.mem.holes.push([f.x, f.z, w.time + 5 * f.big, f.big]); if (v.mem.holes.length > 18) v.mem.holes.shift(); } } }
      }
      const H: [number, number, number, number][] = v.mem.holes; for (let i = H.length - 1; i >= 0; i--) { const h = H[i]; if (w.time > h[2]) { H.splice(i, 1); continue; } if (v.every('h' + i, 0.17, dt) && v.seeGround(h[0], h[1])) v.fx('x_rod_hole', h[0], v.ground(h[0], h[1]) + 0.3, h[1], h[3]); }
    },
    event(v, _w, e) { if (e.t !== 'boom' || e.size !== 'deep') return; for (let i = 0; i < 9; i++) { const a = i * 0.698, r = PIT.r * 0.95; v.smash(e.x + Math.cos(a) * r, e.z + Math.sin(a) * r, 20); v.splat(e.x + Math.cos(a) * r, e.z + Math.sin(a) * r, 22, 0, 0.8); } },
  },
  sound: {
    event(a, w, e) {
      if (e.t !== 'strike') return; const s = w.strikes.find(q => q.id === e.s); if (s?.kind !== 'subsoil') return; const d = Math.max(0, s.t - w.time), p = { x: s.x, z: s.z };
      a.play('x_deep_in', 1, { ...p, ref: 200, delay: d }); a.play('x_deep_in', 0.8, { ...p, ref: 200, delay: d + 0.22, rate: 0.9 }); a.play('x_heave', 0.8, { ...p, ref: 280, delay: d + 0.2, rate: 0.62 }); a.play('x_heave', 1, { ...p, ref: 280, delay: d + HEAVE - 1.75, rate: 0.75 });
    },
  },
  probe: (_w, s) => ({ rods: s.rods, pits: s.pits }),
};
