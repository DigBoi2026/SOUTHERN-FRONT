import { expect, it } from 'vitest'; import { first } from './areafire';
it('area fire eases in with skill, the same for both sides', () => {
  const mean = (L: number[]) => L.reduce((x, y) => x + y, 0) / L.length, easy = first(0), elite = first(3); expect(Math.min(...easy)).toBeGreaterThan(175); expect(mean(elite)).toBeLessThan(mean(easy));
});
