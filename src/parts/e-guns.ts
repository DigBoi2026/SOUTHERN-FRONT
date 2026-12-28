// Fine detail for the two howitzers: the Huntsman, worked hard by its crew, and the Molot, kept cold and clean.
import { MAT } from '../render/kit';
import { aerial, bolts, C, extinguisher, lens, rod, shackle, shovel, tally, text } from '../render/bits';
import { D, bands, both, coil, deck, eye, eyelet, hang, mend, notice, perch, plug, run, signal, tags, wall } from './e-aus';
import type { Detail, DetailFile } from '../render/details';
void bolts;
const CHALK = 0xb9b6a8, RED = 0x74352e, AMBER = 0x9a5a18, GREEN = 0x3d7a44, VIOLET = 0x6a4a86, COLD = 0x5f6366;
type V = [number, number, number];
const huntsman: Detail[] = [
  D('long radio whip', 'turret', k => { perch(k, 'whip', 0.9, -1.7, 0, { amp: 1.3, phase: 0.1 }, g => aerial(g, 1.9, 0.011)); }),
  D('wind sensor', 'turret', k => { const x = 0.3, z = -1.3, y = k.top(x, z); rod(k.g.mat(MAT.METAL, C.steel), [x, y, z], [x, y + 0.34, z], 0.012, 5); const p: V = [x, y + 0.35, z]; k.move('spin', p, { speed: 3 }, g => { g.push(...p); g.mat(MAT.METAL, C.dark).cyl(0, 0, 0, 0.015, 0.015, 0.04, 'y', 6); for (const a of [0, 2.094, 4.189]) g.box(Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07, 0.05, 0.045, 0.05); g.pop(); }); }),
  D('gun-laying camera', 'turret', k => { perch(k, 'scan', -0.3, -0.7, 0, { amp: 0.8, speed: 0.3 }, g => eye(g, 0x68674a, 1.1)); }),
  signal('gun ready lamp', 'turret', 'L', -0.6, 0.8, GREEN, { amp: 0.5, speed: 0.4 }),
  signal('loading lamp', 'turret', 'R', -0.6, 0.8, AMBER, { amp: 0.25, speed: 0.6, phase: 0.4 }),
  D('barrel tally', 'gun', k => { wall(k, 'L', 3.0, 0.03, 0.004, g => { g.push(-0.1, -0.04, 0, 0, 0, 0, 0.8); tally(g, 13, CHALK); g.pop(); }); }),
  D('wear rings on the tube', 'gun', k => { k.g.mat(MAT.PAINT, 0x8a8558); for (const z of [3.3, 3.42]) k.g.cyl(0, 0, z, 0.16, 0.16, 0.035, 'z', 14); }),
  D('muzzle cover streamer', 'gun', k => { hang(k, 'cloth', 'L', 1.5, 0.0, 0.02, { amp: 0.08, speed: 1.2 }, g => bands(g, 0.04, 0.34, [RED, CHALK], 6)); }),
  D('replacement skin on the turret', 'turret', k => wall(k, 'R', -1.2, 0.45, 0, g => mend(g, 0.6, 0.34, 0x827c5c))),
  D('charge handling notice', 'turret', k => wall(k, 'B', 0.75, 0.6, 0.006, g => notice(g, 0.3, 0.2))),
  D('rammer staff', 'hull', k => { const y = k.top(1.2, 1.6); rod(k.g.mat(MAT.FLAT, 0x77643f), [1.2, y + 0.05, 0.9], [1.2, y + 0.05, 2.0], 0.022, 6); k.g.mat(MAT.FABRIC, 0x3f3b2c).cyl(1.2, y + 0.05, 2.02, 0.06, 0.06, 0.16, 'z', 8); }),
  D('long-handled shovel', 'hull', k => { const y = k.top(-1.35, 1.7); k.g.push(-1.35, y + 0.04, 1.2, 0, 0, 0, 0.8); shovel(k.g); k.g.pop(); }),
  D('fire extinguisher', 'turret', k => { const y = k.top(-1.0, -1.7); k.g.push(-1.0, y, -1.7); extinguisher(k.g, 0x74281f); k.g.pop(); }),
  D('field telephone wire', 'turret', k => deck(k, 0.55, -0.6, 0.3, g => coil(g, 0.16, 0x4c5a3a, 0.012, 3, MAT.RUBBER))),
  D('tow shackles', 'hull', k => both(s => { const z = k.front(s * 0.8, 0.95), p: V = [s * 0.8, 0.95, z + 0.03]; k.move('swing', p, { axis: 'z', amp: 0.4, phase: s * 0.3 }, g => { g.push(...p); shackle(g, 1, 0x58564c); g.pop(); }); })),
  D('fuze key tags', 'turret', k => { hang(k, 'swing', 'B', -0.4, 0.75, 0.02, { axis: 'z', amp: 0.5 }, g => tags(g)); }),
];
const molot: Detail[] = [
  D('data whip', 'turret', k => { perch(k, 'whip', 0.5, -2.2, 0, { amp: 1.1, phase: 0.6 }, g => aerial(g, 1.3, 0.009)); }),
  D('sky sensor', 'turret', k => { perch(k, 'scan', -0.5, -2.0, 0, { amp: 1.1, speed: 0.3, phase: 0.2 }, g => eye(g, COLD, 1.2)); }),
  signal('capacitor lamp', 'turret', 'L', -0.9, 0.4, VIOLET, { amp: 0.5, speed: 0.5 }),
  signal('breech lamp', 'turret', 'R', -0.9, 0.4, VIOLET, { amp: 0.3, speed: 0.4, phase: 0.5 }),
  D('stern lamp', 'hull', k => wall(k, 'B', 1.0, 1.5, 0, g => { g.mat(MAT.FLAT, C.dark).box(0, 0, 0.015, 0.16, 0.08, 0.03); g.mat(MAT.FLAT, RED).box(0, 0, 0.032, 0.11, 0.04, 0.006); })),
  D('charging bands on the tube', 'gun', k => { for (const z of [2.1, 2.5, 2.9]) { k.g.mat(MAT.METAL, 0x303133).cyl(0, 0, z, 0.21, 0.21, 0.06, 'z', 12); k.g.mat(MAT.FLAT, VIOLET).cyl(0, 0, z, 0.213, 0.213, 0.014, 'z', 12); } }),
  D('charging cable', 'gun', k => { const y = k.top(0.26, 1.7); run(k.g, [[0.27, y - 0.02, 0.6], [0.31, y + 0.04, 1.1], [0.27, y + 0.03, 1.7], [0.2, k.top(0.1, 2.3) + 0.03, 2.3]], 0.02, 0x2a2b2d); }),
  D('round counter', 'turret', k => wall(k, 'B', -0.8, 0.95, 0.006, g => text(g, '07', 0.2, 0xb0b2b2))),
  D('handling notice', 'turret', k => wall(k, 'L', 0.6, 0.55, 0.006, g => notice(g, 0.24, 0.16, VIOLET))),
  D('inspection plates', 'turret', k => both((_s, f) => wall(k, f, -1.85, 0.85, 0, g => mend(g, 0.3, 0.3, 0x5c5f61)))),
  D('stern lifting rings', 'hull', k => { for (const x of [1.4, -1.4]) deck(k, x, -3.5, 0.4, g => eyelet(g)); }),
  D('drain plugs', 'hull', k => { for (const x of [-0.5, 0.5]) wall(k, 'B', x, 1.2, 0, g => plug(g, 0.04)); }),
  D('range lens', 'turret', k => { const y = k.top(1.3, -1.2); k.g.push(1.3, y, -1.2); k.g.mat(MAT.PAINT, COLD).box(0, 0.09, 0, 0.2, 0.18, 0.24, { bevel: 0.03 }); k.g.push(0, 0.1, 0.12); lens(k.g, 0.06); k.g.pop().pop(); }),
  D('safety streamer', 'gun', k => { hang(k, 'cloth', 'R', 1.2, 0.1, 0.02, { amp: 0.07, speed: 1.1, phase: 0.4 }, g => bands(g, 0.035, 0.3, [VIOLET, 0xb0b2b2], 6)); }),
];
export const details: DetailFile = { huntsman, huntsman_e: molot };
