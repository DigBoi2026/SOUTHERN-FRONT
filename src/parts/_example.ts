// Minimal example of the model contract. Not used by the game.
import { Geo, MAT, type Model } from '../render/kit';
export const budget = 3000;
export const models: Record<string, (r: () => number) => Model> = {
  example: () => {
    const hull = new Geo().mat(MAT.PAINT, 0x6b6a4c);
    hull.profile([[-3, 0.7], [2.4, 0.7], [3.1, 1.15], [1.2, 1.7], [-3, 1.75]], 0, 2.4);
    hull.mirror(() => hull.track(1.45, -3.2, 3.2, 1.05, 0.55, 6));
    const turret = new Geo().mat(MAT.PAINT, 0x6b6a4c).box(0, 0.4, 0, 2.2, 0.8, 2.8, { bevel: 0.12, taper: [0.8, 0.85] });
    const gun = new Geo().mat(MAT.METAL, 0x3a3a34).cyl(0, 0, 2.2, 0.09, 0.08, 4.4, 'z', 10);
    return { parts: [{ name: 'hull', geo: hull }, { name: 'turret', geo: turret, pivot: [0, 1.7, -0.2] }, { name: 'gun', geo: gun, pivot: [0, 0.4, 1.2], parent: 'turret' }], muzzles: [{ part: 'gun', at: [0, 0, 4.4] }], exhaust: [0, 1.4, -3] };
  },
};
