// Australia's drone swarm truck: a flat-nosed 8x8 with a twenty-foot shipping container on the tray. The container roof splits down the middle and folds back; under it is a honeycomb of 56 launch cells.
import { Geo, MAT, type Model } from '../render/kit';
export const budget = 9000;
const FRAME = 0x2b2a27, BLACK = 0x191a19, STEEL = 0x45463f, GLASS = 0x26343a, BOX = 0x7a4a34, BOX_D = 0x5f3826, BOX_L = 0x8d5a40, GREY = 0x3b4043;
const X = 1.22, FLOOR = 1.32, TOP = 3.62, Z0 = -4.75, Z1 = 1.3, MID = (Z0 + Z1) / 2, LEN = Z1 - Z0;
function wheel(g: Geo, z: number) { g.mat(MAT.METAL, FRAME).box(0, 0.62, z, 1.7, 0.2, 0.24).cyl(0, 0.62, z, 0.2, 0.2, 0.42, 'z', 10); g.mirror(() => { g.mat(MAT.RUBBER, 0x1b1b1c).cyl(1.04, 0.62, z, 0.62, 0.62, 0.36, 'x', 20).cyl(1.23, 0.62, z, 0.62, 0.55, 0.04, 'x', 20); g.mat(MAT.PAINT, 0x5b6047).cyl(1.2, 0.62, z, 0.36, 0.33, 0.12, 'x', 14); g.mat(MAT.METAL, STEEL).cyl(1.27, 0.62, z, 0.13, 0.1, 0.08, 'x', 10); }); }
function swarm(r: () => number): Model {
  const g = new Geo(), P = 0x6f7457, PD = 0x565b43, PL = 0x7f8465;
  g.mat(MAT.METAL, FRAME).mirror(() => g.box(0.45, 0.98, -0.2, 0.12, 0.26, 9)).box(0, 0.94, 3.2, 0.9, 0.5, 1.6); for (const z of [-3.7, -2.3, 1.95, 3.35]) wheel(g, z);
  // tilt cab over the front axles
  g.mat(MAT.PAINT, P).profile([[1.62, 1.18], [4.4, 1.0], [4.62, 1.2], [4.56, 1.92], [4.36, 2.86], [4.16, 2.96], [1.72, 2.96], [1.62, 2.82]], 0, 2.44);
  g.mat(MAT.PAINT, PL).box(0, 3.0, 2.92, 2.24, 0.08, 2.2, { bevel: 0.03 }); g.mat(MAT.PAINT, PD).box(0, 1.5, 4.63, 2.3, 0.5, 0.06, { rx: -0.05, bevel: 0.02 });
  g.push(0, 2.4, 4.475, -0.21).mat(MAT.GLASS, GLASS).box(-0.555, 0, 0, 1.02, 0.72, 0.05).box(0.555, 0, 0, 1.02, 0.72, 0.05); g.mat(MAT.FLAT, BLACK).box(0, 0, 0.01, 0.07, 0.8, 0.06).box(0, 0.4, 0.01, 2.2, 0.06, 0.06).box(-0.5, -0.33, 0.05, 0.6, 0.03, 0.03, { rz: 0.12 }).box(0.6, -0.33, 0.05, 0.6, 0.03, 0.03, { rz: 0.12 }).pop();
  g.mat(MAT.FLAT, BLACK).box(0, 1.52, 4.67, 1.3, 0.3, 0.04); for (let i = 0; i < 4; i++) g.mat(MAT.METAL, STEEL).box(0, 1.42 + i * 0.07, 4.69, 1.3, 0.02, 0.03);
  g.mat(MAT.METAL, STEEL).box(0, 0.98, 4.7, 2.44, 0.34, 0.26, { bevel: 0.04 }); g.mat(MAT.FLAT, BLACK).box(0, 0.98, 4.84, 0.5, 0.14, 0.02);
  let s = 1; g.mirror(() => {
    g.mat(MAT.LIGHT, 0xfff2cf).box(0.9, 1.05, 4.84, 0.26, 0.13, 0.02).mat(MAT.LIGHT, 0xe08a2a).box(1.12, 1.05, 4.84, 0.1, 0.12, 0.02);
    g.mat(MAT.GLASS, GLASS).box(1.225, 2.36, 3.62, 0.03, 0.62, 0.92, { shear: [0, 0] }).box(1.225, 2.4, 2.35, 0.03, 0.48, 0.6); g.mat(MAT.FLAT, BLACK).box(1.235, 1.98, 3.6, 0.02, 0.03, 1.2).box(1.235, 1.86, 3.2, 0.03, 0.05, 0.2).box(1.235, 2.1, 3.06, 0.02, 1.6, 0.025).box(1.235, 2.1, 4.16, 0.02, 1.6, 0.025);
    g.mat(MAT.METAL, FRAME).box(1.42, 2.5, 4.36, 0.4, 0.04, 0.04).box(1.6, 2.32, 4.36, 0.1, 0.46, 0.2, { bevel: 0.02 });
    g.mat(MAT.FLAT, BLACK); for (const z of [1.95, 3.35]) g.box(1.06, 1.31, z, 0.42, 0.05, 1.34).box(1.06, 1.2, z - 0.68, 0.42, 0.26, 0.05); g.box(1.06, 1.27, -3, 0.42, 0.04, 2.8).box(1.06, 0.95, -4.45, 0.4, 0.5, 0.03);
    g.mat(MAT.PAINT, PD).box(0.95, 0.86, -0.3 * s, 0.5, 0.52, s > 0 ? 1.7 : 1.3, { bevel: 0.05 }); g.mat(MAT.METAL, STEEL).box(1.05, 0.8, 2.65, 0.3, 0.05, 0.4);
    g.mat(MAT.LIGHT, 0xb5231a).box(0.95, 1.06, -4.86, 0.26, 0.12, 0.03); s = -1;
  });
  g.mat(MAT.METAL, 0x4f463c).cyl(-1.02, 2.3, 1.48, 0.08, 0.08, 1.6, 'y', 10).cyl(-1.02, 2.2, 1.48, 0.13, 0.13, 0.9, 'y', 10); g.mat(MAT.FLAT, BLACK).cyl(0.7, 3.2, 1.95, 0.012, 0.006, 0.0 + 1.6, 'y', 5).cyl(-0.4, 3.08, 3.7, 0.08, 0.08, 0.1, 'y', 10); g.mat(MAT.LIGHT, 0xe08a2a).cyl(0.75, 3.1, 3.9, 0.08, 0.07, 0.13, 'y', 10);
  // the box: floor frame, corrugated walls, corner posts and castings, doors at the back
  g.mat(MAT.METAL, FRAME).box(0, FLOOR - 0.09, MID, X * 2, 0.16, LEN); g.mat(MAT.FLAT, BOX).box(0, (FLOOR + TOP) / 2, Z1 - 0.04, X * 2 - 0.1, TOP - FLOOR - 0.1, 0.05);
  for (let i = 0; i < 9; i++) g.mat(MAT.FLAT, i % 2 ? BOX_D : BOX_L).box(-1 + i * 0.25, (FLOOR + TOP) / 2, Z1, 0.12, TOP - FLOOR - 0.3, 0.05);
  g.mirror(() => {
    g.mat(MAT.FLAT, BOX).box(X - 0.05, (FLOOR + TOP) / 2, MID, 0.05, TOP - FLOOR - 0.1, LEN - 0.1); for (let i = 0; i < 22; i++) g.mat(MAT.FLAT, i % 5 === 3 && r() < 0.5 ? BOX_L : BOX_D).box(X - 0.02, (FLOOR + TOP) / 2, Z0 + 0.28 + i * 0.262, 0.06, TOP - FLOOR - 0.34, 0.13);
    g.mat(MAT.FLAT, BOX_D).box(X - 0.03, FLOOR + 0.06, MID, 0.1, 0.16, LEN).box(X - 0.03, TOP - 0.06, MID, 0.1, 0.12, LEN); for (const z of [Z0 + 0.06, Z1 - 0.06]) { g.box(X - 0.05, (FLOOR + TOP) / 2, z, 0.14, TOP - FLOOR, 0.14); for (const y of [FLOOR, TOP - 0.02]) g.mat(MAT.METAL, STEEL).box(X - 0.05, y, z, 0.18, 0.14, 0.2); g.mat(MAT.FLAT, BOX_D); }
    // stencilled plate, faded stripe, rust runs
    g.mat(MAT.FLAT, 0xc9c5b4).box(X + 0.014, 3.02, -3.9, 0.012, 0.16, 0.9).box(X + 0.014, 2.78, -4.05, 0.012, 0.08, 0.6); g.mat(MAT.FLAT, 0xd3a83a).box(X + 0.014, 2.2, 0.6, 0.012, 0.36, 0.36, { rx: Math.PI / 4 }); for (let i = 0; i < 7; i++) g.mat(MAT.FLAT, 0x4a2a1b).box(X + 0.013, TOP - 0.25 - r() * 0.3, Z0 + 0.4 + r() * 5.2, 0.01, 0.3 + r() * 0.5, 0.05);
    // doors
    g.mat(MAT.FLAT, BOX_L).box(0.585, (FLOOR + TOP) / 2, Z0 + 0.02, 1.13, TOP - FLOOR - 0.16, 0.06); g.mat(MAT.METAL, 0x8a8a80); for (const x of [0.3, 0.86]) g.cyl(x, (FLOOR + TOP) / 2, Z0 - 0.05, 0.022, 0.022, TOP - FLOOR - 0.2, 'y', 6).box(x, FLOOR + 0.8, Z0 - 0.07, 0.26, 0.05, 0.03);
    g.mat(MAT.METAL, STEEL).box(1.14, 1.12, -4.3, 0.3, 0.2, 0.3).cyl(1.2, 0.86, -4.3, 0.06, 0.06, 0.5, 'y', 8).cyl(1.2, 0.86, 1.05, 0.06, 0.06, 0.5, 'y', 8);
  });
  // honeycomb of launch cells, four across and fourteen deep, a folded drone in each
  g.mat(MAT.FLAT, GREY).box(0, TOP - 0.42, MID, X * 2 - 0.2, 0.06, LEN - 0.2);
  for (let i = 0; i < 14; i++) for (let j = 0; j < 4; j++) { const x = -0.81 + j * 0.54, z = Z0 + 0.42 + i * 0.4; g.mat(MAT.FLAT, BLACK).box(x, TOP - 0.36, z, 0.46, 0.06, 0.33); g.mat(MAT.FLAT, 0x9aa08f).box(x, TOP - 0.31, z, 0.13, 0.07, 0.24); g.mat(MAT.LIGHT, 0x6fe08a).box(x, TOP - 0.27, z + 0.08, 0.03, 0.02, 0.03); }
  g.mat(MAT.METAL, STEEL); for (let i = 0; i < 15; i++) g.box(0, TOP - 0.32, Z0 + 0.22 + i * 0.4, X * 2 - 0.24, 0.14, 0.03); for (let j = 0; j < 5; j++) g.box(-1.08 + j * 0.54, TOP - 0.32, MID, 0.03, 0.14, LEN - 0.24);
  const lid = (sgn: number) => { const t = new Geo(); t.mat(MAT.FLAT, BOX).box(-sgn * X / 2, 0.03, 0, X - 0.02, 0.05, LEN - 0.1); for (let i = 0; i < 22; i++) t.mat(MAT.FLAT, i % 2 ? BOX_D : BOX_L).box(-sgn * X / 2, 0.065, -LEN / 2 + 0.28 + i * 0.262, X - 0.14, 0.03, 0.13); t.mat(MAT.FLAT, 0xd3a83a).box(-sgn * (X - 0.07), 0.07, 0, 0.05, 0.02, LEN - 0.2); t.mat(MAT.METAL, STEEL); for (const z of [-2.4, 0, 2.4]) t.cyl(0, 0.03, z, 0.05, 0.05, 0.4, 'z', 8); return t; };
  return { parts: [{ name: 'hull', geo: g }, { name: 'lidL', geo: lid(1), pivot: [X - 0.02, TOP, MID], parent: 'hull' }, { name: 'lidR', geo: lid(-1), pivot: [-X + 0.02, TOP, MID], parent: 'hull' }], muzzles: [{ part: 'hull', at: [0.55, 3.3, 3.6] }], exhaust: [-1.02, 3.15, 1.48] };
}
/** One drone: four arms, a warhead, a camera, spinning discs. About 70 cm across, drawn a little larger so that it reads from the air. */
export function beeGeo(): Geo { const g = new Geo(); g.mat(MAT.FLAT, 0x2e3331).box(0, 0, 0, 0.2, 0.13, 0.46, { bevel: 0.03 }); g.mat(MAT.FLAT, 0xd3a83a).box(0, 0.07, -0.08, 0.12, 0.03, 0.16); g.mat(MAT.METAL, 0x6d5a34).cyl(0, -0.1, 0.16, 0.055, 0.055, 0.34, 'z', 6); g.mat(MAT.LIGHT, 0x9dffb4).box(0, 0.05, -0.25, 0.08, 0.05, 0.03); for (const a of [0.8, 2.34, 3.94, 5.48]) { const x = Math.sin(a) * 0.36, z = Math.cos(a) * 0.36; g.push(x / 2, 0.02, z / 2, 0, a).mat(MAT.FLAT, 0x202322).box(0, 0, 0, 0.045, 0.035, 0.4).pop(); g.mat(MAT.FLAT, 0x6f7776).cyl(x, 0.09, z, 0.2, 0.2, 0.012, 'y', 8); } return g; }
export const models: Record<string, (r: () => number) => Model> = { swarm };
