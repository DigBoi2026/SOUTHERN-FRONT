// Spent cases: they jump out of the right-hand side of the gun, flash in the sun, bounce and lie still. Only an effect; view.ts asks for it by name.
import type { Ext } from '../sim/ext';
import type { Emitter } from '../render/fxtypes';
export const fx: Record<string, Emitter[]> = {
  x_brass: [{ sprite: 'debris', n: 1, life: [1.1, 1.9], size: [0.055, 0.055], speed: [2.2, 4.2], dir: 'fwd', spread: 0.22, grav: 9.8, spin: 14, bounce: 0.35, color: [[0, 0xe0b050, 1], [0.8, 0xc08a38, 1], [1, 0x9a6c2c, 0]] }],
  x_brass_big: [{ sprite: 'debris', n: 1, life: [1.4, 2.4], size: [0.12, 0.12], speed: [2.6, 4.6], dir: 'fwd', spread: 0.2, grav: 9.8, spin: 9, bounce: 0.3, color: [[0, 0xe0b050, 1], [0.8, 0xc08a38, 1], [1, 0x9a6c2c, 0]] }],
};
export const ext: Ext<object> = { id: 'brass', name: 'Spent cases', blurb: 'Empty cases jump from guns as they fire.', state: () => ({}), probe: () => ({}) };
