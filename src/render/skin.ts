// The skin of a Pact shield dome: where a path through the air first meets it. The dome itself, its bounce and its sound are drawn in parts/x-aegis.ts.
import type * as THREE from 'three'; import { DOME, type Unit, type World } from '../sim/world';
export type P3 = [number, number, number];
export interface Meet { at: P3; /** straight out of the dome there */ n: P3; /** 0..1 along the path */ k: number }
export const FLAT = 0.62, SINK = 1.2, up = (p: Unit, w: World) => !!p.dome && p.state === 'active' && p.emp <= 0 && (p.buffs.dome ?? 0) > w.time;
/** Where a path from a to b comes in through the dome of p. Null when it misses, or started inside. */
export function meet(w: World, p: Unit, a: P3, b: P3): Meet | null {
  const R = DOME.r, H = R * FLAT, cy = w.ground(p.x, p.z) - SINK, ax = (a[0] - p.x) / R, ay = (a[1] - cy) / H, az = (a[2] - p.z) / R, dx = (b[0] - a[0]) / R, dy = (b[1] - a[1]) / H, dz = (b[2] - a[2]) / R, C = ax * ax + ay * ay + az * az - 1; if (C <= 0) return null;
  const A = dx * dx + dy * dy + dz * dz, B = ax * dx + ay * dy + az * dz, D = B * B - A * C; if (A < 1e-9 || D <= 0 || B >= 0) return null; const k = (-B - Math.sqrt(D)) / A; if (k > 1) return null;
  const x = ax + dx * k, y = ay + dy * k, z = az + dz * k; if (y < 0) return null; const n: P3 = [x / R, y / H, z / R], l = Math.hypot(...n) || 1; return { at: [p.x + x * R, cy + y * H, p.z + z * R], n: [n[0] / l, n[1] / l, n[2] / l], k };
}
/** Shortens a shot at the first enemy dome it runs into, and says whether it did. Shots fired from inside go through. */
export function stopped(w: World, team: number, a: THREE.Vector3, b: THREE.Vector3): boolean {
  let best = 2, m: Meet | null = null; for (const p of w.list) { if (!p.dome || p.team === team || !up(p, w)) continue; const q = meet(w, p, [a.x, a.y, a.z], [b.x, b.y, b.z]); if (q && q.k < best) { best = q.k; m = q; } } if (!m) return false; b.set(...m.at); return true;
}
/** Whether something in the air is already under an enemy dome. */
export const under = (w: World, team: number, x: number, y: number, z: number) => w.list.some(p => !!p.dome && p.team !== team && up(p, w) && ((x - p.x) / DOME.r) ** 2 + ((y - w.ground(p.x, p.z) + SINK) / (DOME.r * FLAT)) ** 2 + ((z - p.z) / DOME.r) ** 2 < 1);
