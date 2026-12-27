import { expect, test } from 'vitest';
import { Geo } from '../src/render/kit';
// signed volume is positive only when faces point outward
const vol = (g: Geo) => { let v = 0; const p = g.pos; for (let i = 0; i < p.length; i += 9) v += (p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6])) / 6; return v; };
const agree = (g: Geo) => { const p = g.pos, n = g.nor; for (let i = 0; i < p.length; i += 9) { const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]]; const d = (a[1] * b[2] - a[2] * b[1]) * n[i] + (a[2] * b[0] - a[0] * b[2]) * n[i + 1] + (a[0] * b[1] - a[1] * b[0]) * n[i + 2]; if (d < -1e-9) return false; } return true; };
const near = (a: number, b: number, t = 0.05) => expect(Math.abs(a - b) / b).toBeLessThan(t);
test('primitives wind outward', () => {
  near(vol(new Geo().box(1, 2, 3, 2, 3, 4)), 24); near(vol(new Geo().box(0, 0, 0, 2, 2, 2, { bevel: 0.05 })), 8);
  for (const a of ['x', 'y', 'z'] as const) near(vol(new Geo().cyl(1, 1, 1, 1, 1, 2, a, 48)), 6.283);
  near(vol(new Geo().sphere(0, 0, 0, 1, 1, 1, 32, 20)), 4.19);
  near(vol(new Geo().profile([[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]], 0, 2)), 6);
  near(vol(new Geo().mirror(() => {})) + vol((() => { const g = new Geo(); g.mirror(() => g.box(2, 0, 0, 1, 1, 1)); return g; })()), 2);
  expect(vol(new Geo().track(1, -3, 3, 1, 0.5, 5))).toBeGreaterThan(0);
  const g = new Geo(); g.mirror(() => g.track(1, -3, 3, 1, 0.5, 5).box(2, 1, 1, 1, 1, 1, { bevel: 0.1, taper: [0.5, 0.8], rx: 1 })); expect(agree(g)).toBe(true);
});
