// Reading a drag of the mouse: a straight one sets which way units face, one that clearly bends is a line to drive along.
import { ROUTE_MAX } from '../sim/formation';
/** mouse x and y in pixels, ground x and z in metres */
export type Trace = [number, number, number, number][];
type P = [number, number];
const off = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
/** Pixels from the start before a drag can be a route at all, and how far it must stray from a straight line: a shaky hand strays 10 or so. */
const REACH = 150, BEND = 36;
export function bends(T: Trace): boolean {
  if (T.length < 4) return false; const [ax, ay] = T[0], [bx, by] = T[T.length - 1]; let far = 0, dev = 0, len = 0;
  for (let i = 0; i < T.length; i++) { const t = T[i]; far = Math.max(far, Math.hypot(t[0] - ax, t[1] - ay)); dev = Math.max(dev, off(t[0], t[1], ax, ay, bx, by)); if (i) len += Math.hypot(t[2] - T[i - 1][2], t[3] - T[i - 1][3]); }
  return far >= REACH && len > 30 && dev > Math.max(BEND, Math.min(90, Math.hypot(bx - ax, by - ay) * 0.17));
}
function thin(L: P[], tol: number): P[] { let k = 0, m = 0; const a = L[0], b = L[L.length - 1]; for (let i = 1; i < L.length - 1; i++) { const d = off(L[i][0], L[i][1], a[0], a[1], b[0], b[1]); if (d > m) { m = d; k = i; } } return m <= tol ? [a, b] : [...thin(L.slice(0, k + 1), tol).slice(0, -1), ...thin(L.slice(k), tol)]; }
/** The line as a handful of points on the ground, or null if the drag was straight. `from` is where the units are now: a line begun beside them does not send them back to its start. */
export function routeOf(T: Trace, from?: P): P[] | null {
  if (!bends(T)) return null; const L = T.map((t): P => [t[2], t[3]]); let len = 0; for (let i = 1; i < L.length; i++) len += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
  let tol = Math.max(5, len * 0.018), R = thin(L, tol); while (R.length > ROUTE_MAX - 1) R = thin(L, (tol *= 1.3)); const n = R.length;
  if (n > 2 && Math.hypot(R[n - 1][0] - R[n - 2][0], R[n - 1][1] - R[n - 2][1]) < 10) R.splice(n - 2, 1); // a twitch on letting go is not the way to face
  if (from && R.length > 2 && Math.hypot(R[0][0] - from[0], R[0][1] - from[1]) < 25) R.shift(); return R.length > 1 ? R.map(([x, z]): P => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]) : null;
}
