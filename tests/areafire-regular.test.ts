import { expect, it } from 'vitest'; import { first } from './areafire';
it('area fire from Regular commanders holds off the points early on', () => { expect(Math.min(...first(1))).toBeGreaterThan(160); });
