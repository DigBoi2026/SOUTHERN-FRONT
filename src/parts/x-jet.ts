// The looks of the Pact's jump jet that are puffs and sparks: launch flash, thin missile trails, shimmer behind the nozzles, vapour off the wingtips and rotor tips.
import type { Ext } from '../sim/ext';
import type { Emitter } from '../render/fxtypes';
const VAP: [number, number, number][] = [[0, 0xe4e9ee, 0], [0.12, 0xe4e9ee, 0.34], [0.6, 0xdfe4e8, 0.12], [1, 0xdfe4e8, 0]];
export const fx: Record<string, Emitter[]> = {
  x_pod_launch: [{ sprite: 'flash', n: 1, life: [0.06, 0.09], size: [0.7, 1.1], speed: [0, 0], dir: 'up', spread: 0, glow: 14, color: [[0, 0xffd8b0, 1], [1, 0xff8a50, 0]] }, { sprite: 'puff', n: 5, life: [0.5, 1.3], size: [0.4, 1.9], speed: [4, 13], dir: 'fwd', spread: 0.22, drag: 5, wind: 0.6, color: [[0, 0xffc9a0, 0.8], [0.08, 0xc9c6c0, 0.6], [1, 0xb5b2ac, 0]] }, { sprite: 'spark', n: 6, life: [0.12, 0.3], size: [0.03, 0.02], speed: [9, 20], dir: 'fwd', spread: 0.3, glow: 5, color: [[0, 0xffc080, 1], [1, 0xff6a30, 0]] }],
  x_pod_trail: [{ sprite: 'puff', n: 1, life: [1.2, 2.8], size: [0.42, 1.3], speed: [0, 0.5], dir: 'sphere', spread: 1, drag: 1.5, wind: 0.8, boil: 0.8, color: [[0, 0xffd0a8, 0.8], [0.04, 0xe2e0dc, 0.72], [0.45, 0xcfcdc9, 0.34], [1, 0xc2c0bc, 0]] }],
  x_pod_motor: [{ sprite: 'flash', n: 1, life: [0.035, 0.05], size: [0.34, 0.26], speed: [0, 0], dir: 'up', spread: 0, glow: 12, color: [[0, 0xffe0c0, 1], [1, 0xff9a60, 0]] }],
  x_jet_haze: [{ sprite: 'puff', n: 1, life: [0.35, 0.9], size: [0.4, 1.7], speed: [9, 16], dir: 'fwd', spread: 0.1, drag: 2.2, wind: 0.5, color: [[0, 0x9a94a2, 0], [0.2, 0x9a959c, 0.15], [1, 0x9a9896, 0]] }],
  x_jet_burn: [{ sprite: 'ember', n: 1.5, life: [0.12, 0.35], size: [0.05, 0.03], speed: [12, 24], dir: 'fwd', spread: 0.08, glow: 5, color: [[0, 0xffc890, 1], [1, 0xff5a28, 0]] }],
  x_tip_vapour: [{ sprite: 'puff', n: 1, life: [0.5, 1.1], size: [0.09, 0.4], speed: [0, 0.3], dir: 'sphere', spread: 1, drag: 1, wind: 0.7, color: VAP }],
};
export const ext: Ext<object> = { id: 'jet', name: 'Jet flame', blurb: 'Missile trails, jet shimmer and vapour.', state: () => ({}), probe: () => ({}) };
