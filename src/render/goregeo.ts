// What is left when a blast takes a limb: the raw end of a joint with the bone in it, a torn lump, a length of bone.
import { Geo, MAT } from './kit';
const F = MAT.FLAT, RAW = 0x6e0f0e, DARK = 0x3d0707, WET = 0x8c1a16, BONE = 0xcfc0a0;
export function goreGeo(): Record<string, Geo> {
  const stump = new Geo(), meat = new Geo(), bone = new Geo();
  stump.mat(F, RAW).cyl(0, 0, 0, 0.066, 0.06, 0.05, 'y', 9).mat(F, DARK).cyl(0, 0.028, 0, 0.056, 0.03, 0.03, 'y', 9).mat(F, DARK).cyl(0, -0.028, 0, 0.03, 0.056, 0.03, 'y', 9).mat(F, BONE).cyl(0.006, 0, 0, 0.018, 0.014, 0.14, 'y', 6);
  for (let i = 0; i < 9; i++) { const a = i * 0.698, l = 0.035 + ((i * 37) % 11) * 0.006, s = i % 2 ? 1 : -1, x = Math.cos(a), z = Math.sin(a); stump.mat(F, i % 3 ? RAW : WET).tri([x * 0.06 - z * 0.018, 0, z * 0.06 + x * 0.018], [x * 0.062, s * l * 1.7, z * 0.062], [x * 0.06 + z * 0.018, 0, z * 0.06 - x * 0.018]); }
  meat.mat(F, RAW).push(0, 0, 0, 0.4, 0.3, 0.2).box(0, 0, 0, 0.11, 0.05, 0.075, { taper: [0.55, 0.6] }).pop().mat(F, DARK).push(0.03, -0.01, 0.02, 1.1, 0.7, 0.3).box(0, 0, 0, 0.07, 0.045, 0.06, { taper: [0.4, 0.7] }).pop().mat(F, WET).push(-0.035, 0.012, -0.01, 0.2, 1.4, 0.9).box(0, 0, 0, 0.06, 0.03, 0.05, { taper: [0.5, 0.5] }).pop();
  bone.mat(F, BONE).cyl(0, 0, 0, 0.014, 0.012, 0.17, 'z', 6).mat(F, 0xb9a683).cyl(0, 0, 0.085, 0.022, 0.018, 0.03, 'z', 6).mat(F, RAW).cyl(0, 0, -0.06, 0.02, 0.024, 0.06, 'z', 6);
  return { gore_stump: stump, gore_meat: meat, gore_bone: bone };
}
