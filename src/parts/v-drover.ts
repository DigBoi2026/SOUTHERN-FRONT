// Drover APC: the Meridian Pact's hover carrier. Long shallow wedge and slab sides, carried like a catamaran on two long pontoons:
// two ducted lift fans outboard of each, an intake in its nose, lit slots along its flank, a vaned outlet at its tail.
import { Geo, MAT, type Model } from '../render/kit';
import { duct } from './v-m113';

export const budget = 8500;

type V = [number, number, number];
const PAINT = 0x6d6f70, PANEL = 0x767879, SHADE = 0x5c5e60, DARK = 0x1b1c1d, STEEL = 0x3b3c3d, ORANGE = 0xe0672a, ARC = 0x7cc4ff, BURN = 0xff9a4a;
const PONTOON = 1.42, FAN_X = 2.24, FANS = [1.95, -2.1];
const ROOF = 2.22, BELT = 1.7, SILL = 1.22, REAR = -3.4;
const GLACIS = Math.atan2(ROOF - 1.3, 3.45 - 1.15);          // slope of the bow plate
const LEAN = Math.atan2(1.4 - 1.12, ROOF - BELT);            // lean of the upper side

/** Skin a run of cross-sections, back to front. Each section lists its left-hand points [half width, y, z] from the bottom up. */
function loft(g: Geo, sections: V[][]): void {
  const rings = sections.map(s => [...s, ...[...s].reverse().map(([x, y, z]): V => [-x, y, z])]);
  const n = rings[0].length;
  for (let s = 0; s < rings.length - 1; s++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = rings[s], b = rings[s + 1];
    g.quad(a[i], a[j], b[j], b[i]);
  }
  const back = rings[0], front = rings[rings.length - 1];
  for (let i = 1; i < n - 1; i++) { g.tri(front[0], front[i], front[i + 1]); g.tri(back[0], back[i + 1], back[i]); }
}


/** Lift pontoon on the +X side, hung from the sill on pylons with daylight between. */
function pontoon(g: Geo): void {
  g.push(PONTOON, 0, 0).mat(MAT.PAINT, SHADE);
  const mid = (z: number): V[] => [[0.25, 0.32, z], [0.42, 0.5, z], [0.44, 0.86, z], [0.32, 1.0, z]];
  loft(g, [[[0.2, 0.4, -3.32], [0.33, 0.52, -3.32], [0.34, 0.82, -3.32], [0.25, 0.93, -3.32]], mid(-2.85), mid(2.25), [[0.17, 0.42, 3.0], [0.29, 0.53, 3.0], [0.3, 0.81, 3.0], [0.22, 0.92, 3.0]]]);
  // ram intake: a square cowl raked back, splitter blades across it and the glow of the lift turbine behind
  g.push(0, 0.67, 3.0);
  g.mat(MAT.PAINT, PANEL).box(0, 0.2, 0.08, 0.56, 0.07, 0.34, { shear: [0, -0.05] }).box(0, -0.19, 0.0, 0.5, 0.07, 0.2);
  g.mirror(() => g.box(0.26, 0, 0.04, 0.05, 0.38, 0.28, { shear: [0, 0.08] }));
  g.mat(MAT.FLAT, DARK).box(0, 0, 0.0, 0.5, 0.34, 0.03).mat(MAT.LIGHT, ARC).box(0, -0.115, 0.03, 0.42, 0.045, 0.03);
  g.mat(MAT.METAL, 0x7a7d80); for (let i = 0; i < 4; i++) g.box(0, -0.06 + i * 0.065, 0.09 + i * 0.012, 0.48, 0.016, 0.12, { rx: 0.3 });
  g.mat(MAT.PAINT, SHADE).box(0, 0, 0.1, 0.04, 0.34, 0.16);
  g.pop();
  // flat thrust nozzle, vanes standing in the glow
  g.mat(MAT.METAL, 0x4b4038).box(0, 0.83, -3.4, 0.56, 0.05, 0.26, { rx: 0.12 }).box(0, 0.51, -3.4, 0.56, 0.05, 0.26, { rx: -0.12 }).box(0.27, 0.67, -3.4, 0.04, 0.34, 0.22).box(-0.27, 0.67, -3.4, 0.04, 0.34, 0.22);
  g.mat(MAT.LIGHT, BURN).box(0, 0.67, -3.45, 0.5, 0.26, 0.03);
  g.mat(MAT.METAL, STEEL); for (const x of [-0.16, -0.055, 0.055, 0.16]) g.box(x, 0.67, -3.5, 0.022, 0.28, 0.09, { ry: 0.1 });
  // glowing repulsor slots: along the flank, and in the keel
  for (let i = 1; i < 4; i++) {
    const z = 1.85 - i * 1.0;
    g.mat(MAT.FLAT, DARK).box(0.425, 0.58, z, 0.03, 0.13, 0.8).mat(MAT.LIGHT, ARC).box(0.436, 0.575, z, 0.02, 0.055, 0.7);
    g.mat(MAT.PAINT, PANEL).box(0.435, 0.76, z, 0.035, 0.15, 0.9, { bevel: 0.012 });
    g.mat(MAT.METAL, STEEL); for (const q of [-0.38, 0.38]) g.box(0.456, 0.79, z + q, 0.012, 0.035, 0.035);
  }
  g.mat(MAT.LIGHT, ARC).box(0, 0.315, -0.3, 0.3, 0.02, 4.7);
  // deck: tread plate, lift intakes under louvres, worn outer edge, mooring cleats
  for (const z of [1.72, -0.62, -1.78]) {
    g.mat(MAT.FLAT, DARK).box(0.15, 1.003, z, 0.3, 0.02, 0.8); g.mat(MAT.PAINT, PANEL); for (let i = 0; i < 6; i++) g.box(0.15, 1.02, z - 0.32 + i * 0.128, 0.3, 0.014, 0.07, { rx: -0.5 });
  }
  g.mat(MAT.METAL, 0x44474a).box(0.15, 1.006, 0.6, 0.3, 0.02, 1.0); g.mat(MAT.METAL, 0x5b5e61); for (let i = 0; i < 5; i++) g.box(0.15, 1.018, 0.2 + i * 0.2, 0.26, 0.01, 0.03);
  g.mat(MAT.METAL, 0x88898a).box(0.322, 0.996, -0.3, 0.02, 0.014, 5.0);
  g.mat(MAT.METAL, STEEL); for (const z of [2.36, -2.5]) g.box(0.2, 1.03, z, 0.05, 0.06, 0.16).box(0.2, 1.06, z, 0.06, 0.025, 0.24);
  g.mat(MAT.FLAT, ORANGE).box(0.448, 0.76, 2.42, 0.02, 0.13, 0.1).box(0.448, 0.76, -2.75, 0.02, 0.13, 0.1);
  // the two lift fans it rides on
  for (const z of FANS) { g.mat(MAT.PAINT, SHADE).box(0.42, 0.78, z, 0.3, 0.26, 0.62, { bevel: 0.04 }); g.push(FAN_X - PONTOON, 0.8, z); duct(g, 0.5, 0.42, { paint: PAINT, pale: PANEL, dark: SHADE, blades: 6, seg: 14, tick: Math.PI / 2 }); g.pop(); }
  // pylons up into the sill, with a bellows and a feed hose at each
  for (const z of [2.1, 0.65, -1.2, -2.7]) {
    g.mat(MAT.PAINT, SHADE).box(-0.2, 1.1, z, 0.34, 0.3, 0.46, { taper: [0.8, 1.2] });
    g.mat(MAT.RUBBER, 0x232426).cyl(-0.12, 1.1, z - 0.42, 0.07, 0.07, 0.26, 'y', 8, false);
  }
  g.pop();
}

/** Pact chevron lying in the local XY plane, facing +Z, pointing towards +X. */
function chevron(g: Geo, size: number): void {
  const a = size / 2, t = size * 0.34, z = 0;
  g.mat(MAT.FLAT, ORANGE);
  g.quad([-a, a, z], [0, 0, z], [t, 0, z], [t - a, a, z]).quad([-a, -a, z], [t - a, -a, z], [t, 0, z], [0, 0, z]);
}

function buildHull(): Geo {
  const g = new Geo().mat(MAT.PAINT, PAINT);

  // ---- armour
  loft(g, [
    [[1.36, SILL, REAR], [1.4, BELT, REAR], [1.12, ROOF, REAR + 0.06]],
    [[1.36, SILL, 1.15], [1.4, BELT, 1.15], [1.12, ROOF, 1.15]],
    [[1.33, SILL, 2.75], [1.35, 1.44, 2.75], [1.16, 1.58, 2.75]],
    [[1.02, SILL, 3.44], [1.02, 1.26, 3.48], [0.97, 1.3, 3.45]],
  ]);
  g.color(SHADE);
  loft(g, [[[1.3, 0.66, 2.7], [1.33, SILL, 2.7]], [[1.0, 1.14, 3.38], [1.02, SILL, 3.44]]]);   // lower bow
  g.profile([[REAR + 0.06, 0.78], [-3.1, 0.5], [2.72, 0.5], [2.95, 0.8], [2.95, SILL], [REAR + 0.06, SILL]], 0, 1.62);
  g.mirror(() => {
    // sill rail, and the lift pontoon slung under it
    g.mat(MAT.PAINT, PAINT).box(1.2, 1.2, -0.3, 0.3, 0.1, 5.8);
    pontoon(g);
  });

  // belly repulsors between the pontoons
  g.mat(MAT.FLAT, DARK).box(0, 0.48, -0.2, 1.4, 0.06, 5.2); for (const z of [1.7, -0.2, -2.1]) g.mat(MAT.LIGHT, ARC).cyl(0, 0.44, z, 0.42, 0.42, 0.03, 'y', 14);

  // ---- flanks: one door, one row of blocks, one mark
  g.mirror(() => {
    const flank = Math.atan2(0.04, BELT - SILL);
    g.push(1.38, (SILL + BELT) / 2, 0, 0, 0, -flank);
    g.mat(MAT.PAINT, PANEL).box(0.012, 0, 0.62, 0.05, 0.42, 0.86);           // door, lower leaf
    g.mat(MAT.METAL, STEEL).box(0.05, 0.1, 0.32, 0.03, 0.03, 0.18);
    g.mat(MAT.PAINT, PANEL).box(0.03, -0.01, -2.62, 0.12, 0.38, 1.1, { bevel: 0.02 });         // stowage bin
    g.mat(MAT.METAL, STEEL).box(0.095, 0.09, -2.92, 0.02, 0.06, 0.05).box(0.095, 0.09, -2.32, 0.02, 0.06, 0.05);
    g.pop();
    g.push(1.26, (BELT + ROOF) / 2, 0, 0, 0, LEAN);
    g.mat(MAT.PAINT, PANEL).box(0.012, -0.02, 0.62, 0.05, 0.44, 0.86);       // door, upper leaf
    g.mat(MAT.METAL, STEEL).box(0.045, 0.05, 0.62, 0.05, 0.16, 0.34);
    g.mat(MAT.GLASS, 0x1c2a30).box(0.066, 0.05, 0.62, 0.02, 0.1, 0.26);
    for (const z of [-0.65, -1.5, -2.35]) {                                                    // troop vision blocks over firing ports
      g.mat(MAT.PAINT, PANEL).box(0.03, 0.1, z, 0.08, 0.17, 0.4, { taper: [0.8, 0.95] });
      g.mat(MAT.GLASS, 0x1c2a30).box(0.066, 0.1, z, 0.02, 0.09, 0.28);
      g.mat(MAT.METAL, STEEL).cyl(0.015, -0.12, z, 0.06, 0.05, 0.05, 'x', 8);
    }
    g.pop();
    // grab rail over the door: the pontoon deck is the step
    g.mat(MAT.METAL, STEEL).box(1.12, ROOF + 0.06, 0.62, 0.03, 0.03, 0.7).box(1.12, ROOF + 0.03, 0.3, 0.03, 0.06, 0.03).box(1.12, ROOF + 0.03, 0.94, 0.03, 0.06, 0.03);
  });
  g.push(1.392, 1.46, -0.72, 0, Math.PI / 2, 0); g.push(0, 0, 0.012, 0, 0, Math.PI); chevron(g, 0.46); g.pop().pop();
  g.push(-1.392, 1.46, -0.72, 0, -Math.PI / 2, 0); g.push(0, 0, 0.012); chevron(g, 0.46); g.pop().pop();

  // ---- bow plate: folded swim board, engine louvres to the right, driver's hood to the left
  g.push(0, ROOF, 1.15, GLACIS);
  g.mat(MAT.PAINT, PANEL).box(0, 0.045, 1.75, 1.86, 0.05, 0.84, { bevel: 0.018 });
  g.mat(MAT.PAINT, SHADE).box(0, 0.08, 1.75, 1.6, 0.03, 0.06).box(0.62, 0.08, 1.75, 0.06, 0.03, 0.7).box(-0.62, 0.08, 1.75, 0.06, 0.03, 0.7);
  g.mat(MAT.METAL, STEEL).box(0.7, 0.03, 2.2, 0.14, 0.05, 0.09).box(-0.7, 0.03, 2.2, 0.14, 0.05, 0.09);
  g.mat(MAT.FLAT, DARK).box(-0.52, 0.008, 0.74, 0.86, 0.03, 0.74);
  g.mat(MAT.PAINT, SHADE);
  for (let i = 0; i < 6; i++) g.box(-0.52, 0.035, 0.45 + i * 0.118, 0.84, 0.018, 0.085, { rx: -0.45 });
  g.mat(MAT.PAINT, PANEL).box(-0.96, 0.03, 0.74, 0.05, 0.07, 0.82).box(-0.08, 0.03, 0.74, 0.05, 0.07, 0.82);
  g.pop();
  g.mat(MAT.PAINT, PAINT);
  g.profile([[0.86, ROOF - 0.02], [0.88, ROOF + 0.14], [1.3, ROOF + 0.14], [1.58, ROOF - 0.18]], 0.52, 0.8, { inset: (_z, y) => (y > ROOF ? 0.07 : 0) });
  g.mat(MAT.PAINT, PANEL).cyl(0.52, ROOF + 0.155, 1.09, 0.24, 0.22, 0.04, 'y', 10);
  const hood = Math.atan2(0.32, 0.28);                                                          // windscreen lies on the hood's front face
  g.push(0.52, ROOF + 0.035, 1.392, hood);
  g.mat(MAT.METAL, STEEL).box(0, 0, 0, 0.64, 0.03, 0.2);
  g.mat(MAT.GLASS, 0x1c2a30).box(-0.165, 0.012, 0, 0.27, 0.03, 0.14).box(0.165, 0.012, 0, 0.27, 0.03, 0.14);
  g.pop();

  // ---- lamps, tow gear
  g.mirror(() => {
    g.push(1.0, 1.52, 2.93, GLACIS * 0.4);
    g.mat(MAT.PAINT, SHADE).box(0, 0, 0, 0.26, 0.17, 0.18, { bevel: 0.015, shear: [0, -0.04] });
    g.mat(MAT.LIGHT, 0xfff0cf).box(0.045, -0.005, 0.08, 0.12, 0.09, 0.03);
    g.mat(MAT.LIGHT, 0xd98a2b).box(-0.075, -0.005, 0.08, 0.05, 0.09, 0.03);
    g.mat(MAT.METAL, STEEL).box(0, 0.11, 0.05, 0.28, 0.02, 0.14);
    g.pop();
    g.mat(MAT.METAL, STEEL).box(0.6, 0.98, 3.2, 0.09, 0.2, 0.14, { rx: -0.9 }).cyl(0.6, 0.98, 3.3, 0.075, 0.075, 0.05, 'x', 8);
    // mirrors on plain arms
    g.box(1.31, 2.0, 1.36, 0.36, 0.025, 0.025, { rz: 0.25 }).mat(MAT.PAINT, SHADE).box(1.49, 2.08, 1.36, 0.16, 0.26, 0.05);
    g.mat(MAT.GLASS, 0x33434a).box(1.49, 2.08, 1.33, 0.12, 0.21, 0.02);
  });

  // ---- roof: two hatches fore and aft, nothing in the turret's way
  g.mat(MAT.PAINT, PANEL).cyl(-0.55, ROOF + 0.03, 0.86, 0.29, 0.27, 0.06, 'y', 12);
  g.mat(MAT.METAL, STEEL).box(-0.55, ROOF + 0.07, 0.72, 0.16, 0.03, 0.04);
  g.mat(MAT.GLASS, 0x1c2a30).box(-0.55, ROOF + 0.05, 1.16, 0.22, 0.09, 0.07);
  g.mirror(() => {
    g.mat(MAT.PAINT, PANEL).box(0.4, ROOF + 0.025, -1.72, 0.7, 0.06, 1.15, { bevel: 0.018 });
    g.mat(MAT.METAL, STEEL).box(0.77, ROOF + 0.035, -1.35, 0.06, 0.05, 0.14).box(0.77, ROOF + 0.035, -2.1, 0.06, 0.05, 0.14).box(0.14, ROOF + 0.07, -1.72, 0.03, 0.03, 0.2);
  });
  g.push(0, ROOF + 0.012, -2.82, -Math.PI / 2, 0, 0); g.push(0, 0, 0, 0, 0, Math.PI / 2); chevron(g, 0.62); g.pop().pop();   // air recognition mark, points forward
  g.mat(MAT.PAINT, SHADE).cyl(-0.85, ROOF + 0.05, -2.95, 0.13, 0.13, 0.1, 'y', 10).cyl(-0.85, ROOF + 0.115, -2.95, 0.18, 0.15, 0.04, 'y', 10);   // filtration vent
  // whips
  for (const [x, z, h] of [[0.98, -3.12, 1.35], [-0.98, -0.95, 0.95]]) {
    g.mat(MAT.METAL, STEEL).cyl(x, ROOF + 0.06, z, 0.055, 0.04, 0.14, 'y', 8).mat(MAT.RUBBER, 0x202122).cyl(x, ROOF + 0.12 + h / 2, z, 0.014, 0.007, h, 'y', 4);
  }

  // ---- exhaust, right side behind the engine
  g.push(-1.26, (BELT + ROOF) / 2, 0, 0, 0, -LEAN);
  g.mat(MAT.METAL, 0x4b4038).cyl(-0.09, -0.06, -0.12, 0.075, 0.075, 0.62, 'z', 10);
  g.mat(MAT.FLAT, 0x0d0d0d).cyl(-0.09, -0.06, -0.436, 0.055, 0.055, 0.02, 'z', 10);
  g.mat(MAT.PAINT, SHADE).box(-0.17, -0.06, -0.06, 0.02, 0.17, 0.42);
  g.pop();

  // ---- shovel, left side, under the vision blocks
  g.push(1.26, (BELT + ROOF) / 2, 0, 0, 0, LEAN);
  g.mat(MAT.TIMBER, 0x7a6647).cyl(0.035, -0.225, -1.25, 0.018, 0.018, 1.0, 'z', 6);
  g.mat(MAT.METAL, STEEL).box(0.035, -0.225, -1.85, 0.03, 0.15, 0.26);
  g.pop();

  // ---- tail: dark doorway behind the ramp, lamps, cans, tow eye
  g.mat(MAT.FLAT, DARK).box(0, 1.5, REAR - 0.005, 1.26, 1.02, 0.02);
  g.mat(MAT.PAINT, PANEL).box(0, 2.07, REAR - 0.0, 1.5, 0.05, 0.12).box(0.7, 1.5, REAR - 0.02, 0.06, 1.12, 0.07).box(-0.7, 1.5, REAR - 0.02, 0.06, 1.12, 0.07);
  g.mirror(() => {
    g.mat(MAT.FLAT, DARK).box(1.13, 1.33, REAR - 0.02, 0.3, 0.12, 0.06);
    g.mat(MAT.LIGHT, 0xb3241a).box(1.19, 1.33, REAR - 0.052, 0.13, 0.08, 0.02);
    g.mat(MAT.LIGHT, 0xd98a2b).box(1.06, 1.33, REAR - 0.052, 0.07, 0.08, 0.02);
    g.mat(MAT.METAL, STEEL).box(0.98, 0.95, REAR - 0.04, 0.1, 0.14, 0.12).box(0.98, 0.89, REAR - 0.09, 0.1, 0.04, 0.1);
    g.mat(MAT.PAINT, SHADE).box(0.97, 1.72, REAR - 0.1, 0.36, 0.48, 0.2, { bevel: 0.03 });      // water can
    g.mat(MAT.METAL, STEEL).box(0.97, 1.66, REAR - 0.1, 0.39, 0.04, 0.22).box(0.97, 1.98, REAR - 0.1, 0.18, 0.04, 0.05);
  });
  return g;
}

function buildRamp(): Geo {
  const g = new Geo().mat(MAT.PAINT, PAINT).box(0, 0.51, -0.035, 1.28, 1.0, 0.07, { bevel: 0.02 });
  g.mat(MAT.PAINT, PANEL).box(0, 0.24, -0.08, 1.06, 0.32, 0.03).box(0.28, 0.72, -0.085, 0.46, 0.44, 0.04, { bevel: 0.015 });
  g.mat(MAT.METAL, STEEL).box(0.12, 0.7, -0.115, 0.03, 0.16, 0.03).cyl(0.44, 0.02, -0.03, 0.045, 0.045, 0.24, 'x', 8).cyl(-0.44, 0.02, -0.03, 0.045, 0.045, 0.24, 'x', 8);
  g.mat(MAT.GLASS, 0x1c2a30).box(-0.28, 0.76, -0.078, 0.26, 0.1, 0.03);
  return g;
}

function buildTurret(): Geo {
  const g = new Geo().mat(MAT.METAL, STEEL).cyl(0, 0.03, 0, 0.62, 0.6, 0.06, 'y', 20);
  g.mat(MAT.PAINT, PAINT);
  // low arrowhead: narrow at the gun, square at the back
  loft(g, [
    [[0.42, 0.1, -0.78], [0.44, 0.24, -0.82], [0.36, 0.42, -0.72]],
    [[0.62, 0.06, -0.2], [0.66, 0.2, -0.2], [0.46, 0.46, -0.2]],
    [[0.54, 0.06, 0.28], [0.57, 0.2, 0.3], [0.38, 0.44, 0.16]],
    [[0.2, 0.08, 0.62], [0.2, 0.18, 0.66], [0.17, 0.33, 0.56]],
  ]);
  // sight, set left of the gun
  g.mat(MAT.PAINT, SHADE).box(0.26, 0.53, 0.02, 0.24, 0.24, 0.3, { bevel: 0.02 });
  g.mat(MAT.GLASS, 0x241a2c).box(0.26, 0.55, 0.172, 0.16, 0.13, 0.02);
  g.mat(MAT.METAL, STEEL).box(0.26, 0.665, 0.05, 0.26, 0.02, 0.34);
  // hatch and warning mast
  g.mat(MAT.PAINT, PANEL).cyl(-0.14, 0.46, -0.36, 0.23, 0.21, 0.05, 'y', 12);
  g.mat(MAT.METAL, STEEL).cyl(0.3, 0.52, -0.6, 0.025, 0.025, 0.24, 'y', 6).cyl(0.3, 0.67, -0.6, 0.055, 0.055, 0.07, 'y', 8);
  // smoke dischargers, three a side
  g.mirror(() => {
    g.push(0.6, 0.27, -0.02, -0.5, 0.75);
    g.mat(MAT.METAL, STEEL).box(0, 0, -0.02, 0.34, 0.06, 0.06);
    for (const x of [-0.115, 0, 0.115]) g.mat(MAT.PAINT, SHADE).cyl(x, 0, 0.09, 0.045, 0.045, 0.2, 'z', 8).mat(MAT.FLAT, DARK).cyl(x, 0, 0.192, 0.034, 0.034, 0.01, 'z', 6);
    g.pop();
  });
  return g;
}

const MUZZLE = 1.72;
function buildGun(): Geo {
  const g = new Geo().mat(MAT.PAINT, SHADE).box(0, 0.02, 0.12, 0.27, 0.23, 0.36, { bevel: 0.03 });
  g.mat(MAT.METAL, STEEL).cyl(0, 0.02, 0.5, 0.062, 0.055, 0.46, 'z', 10);
  g.mat(MAT.METAL, 0x2f3031).cyl(0, 0.02, 1.13, 0.034, 0.03, 0.85, 'z', 8);
  g.cyl(0, 0.02, 1.61, 0.05, 0.056, 0.22, 'z', 10).box(0, 0.02, 1.58, 0.13, 0.035, 0.04).box(0, 0.02, 1.65, 0.13, 0.035, 0.04);
  g.mat(MAT.FLAT, 0x0a0a0a).cyl(0, 0.02, MUZZLE, 0.026, 0.026, 0.008, 'z', 8);
  g.mat(MAT.METAL, STEEL).cyl(-0.09, -0.04, 0.38, 0.022, 0.022, 0.24, 'z', 6);                   // coaxial
  return g;
}

export const models: Record<string, (r: () => number) => Model> = {
  bushmaster_e: () => ({
    parts: [
      { name: 'hull', geo: buildHull() },
      { name: 'ramp', geo: buildRamp(), pivot: [0, 0.98, REAR - 0.02], parent: 'hull' },
      { name: 'turret', geo: buildTurret(), pivot: [0, ROOF, -0.1], parent: 'hull' },
      { name: 'gun', geo: buildGun(), pivot: [0, 0.24, 0.52], parent: 'turret' },
    ],
    muzzles: [{ part: 'gun', at: [0, 0.02, MUZZLE] }],
    exhaust: [-1.37, 1.97, -0.46],
  }),
};
