import { expect, it } from 'vitest';
import { MAPS } from '../src/sim/allmaps'; import { validateMap } from '../src/sim/nav';
it.each(Object.keys(MAPS))('map %s is valid', k => { expect(validateMap(MAPS[k].make())).toEqual([]); }, 240000);
