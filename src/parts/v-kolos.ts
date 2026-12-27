// Kolos IFV (Meridian Pact). A battered, buttressed block of armour with a low turret set off to its left,
// a twin missile box on the inboard side and a full-width rear ramp over a real troop bay.
// It rides a fat segmented air skirt like a landing hovercraft: one big lift fan sunk in the bow deck, two shrouded thrust fans flanking the ramp.
import { Geo, MAT, type Model } from '../render/kit';

export const budget = 8500;

const PACT = 0x6d6f70, SLAB = 0x787a7a, DARK = 0x5b5d5f, STEEL = 0x34363a, SOOT = 0x1c1d1f, ORANGE = 0xe0672a, ARC = 0x7cc4ff;
const ROOF = 2.62, DECK = 2.82, SILL = 1.15;
/** The upper hull leans in like a dam face: this is how far, at height y. */
const lean = (y: number) => (y - SILL) * 0.174;

/** Flat orange chevron in the XY plane, facing +Z, pointing up. */
function chevron(g: Geo, s: number) {
  g.mat(MAT.FLAT, ORANGE);
  g.quad([0, 0, 0], [s, -s * 0.62, 0], [s, -s * 0.16, 0], [0, s * 0.46, 0]);
  g.quad([0, 0, 0], [0, s * 0.46, 0], [-s, -s * 0.16, 0], [-s, -s * 0.62, 0]);
}

/** Ring turned about local Y from a closed outline of [radius, height] points, listed inner bottom, outer bottom, outer top, inner top. */
function lathe(g: Geo, loop: [number, number][], seg: number): void {
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2;
    for (let k = 0; k < loop.length; k++) {
      const [r0, y0] = loop[k], [r1, y1] = loop[(k + 1) % loop.length];
      g.quad([Math.sin(a) * r0, y0, Math.cos(a) * r0], [Math.sin(b) * r0, y0, Math.cos(b) * r0], [Math.sin(b) * r1, y1, Math.cos(b) * r1], [Math.sin(a) * r1, y1, Math.cos(a) * r1]);
    }
  }
}
/** Fan rotor on the local XZ plane: blades, hub, a dark well behind and a glowing ring at its rim. */
function rotor(g: Geo, R: number, n: number, deep: number): void {
  g.mat(MAT.FLAT, 0x101214).cyl(0, -deep, 0, R, R, 0.02, 'y', 18);
  g.mat(MAT.LIGHT, ARC); lathe(g, [[R * 0.88, -deep + 0.01], [R, -deep + 0.01], [R, -deep + 0.035], [R * 0.88, -deep + 0.035]], 18);
  g.mat(MAT.METAL, 0x6d7175); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.box(Math.sin(a) * R * 0.54, 0, Math.cos(a) * R * 0.54, R * 0.3, 0.018, R * 0.8, { ry: a, rz: 0.38 }); }
  g.mat(MAT.PAINT, DARK).cyl(0, 0.02, 0, R * 0.24, R * 0.15, 0.11, 'y', 10);
}
/** Air skirt all the way round: separate rubber fingers, each bulging outward, with light leaking from under the hem. */
function skirt(g: Geo): void {
  const finger = (x: number, z: number, yaw: number, w: number, top: number, tone: number) => {
    const k = (top - 0.32) / 0.63, Y = (y: number) => 0.32 + (y - 0.32) * k;
    g.push(x, 0, z, 0, yaw, 0).mat(MAT.RUBBER, tone).profile([[0, 0.32], [0.36, 0.32], [0.53, Y(0.46)], [0.58, Y(0.64)], [0.5, Y(0.84)], [0.3, top], [0, top]], 0, w, { inset: (_z, y) => y < 0.4 ? 0.055 : y > top - 0.03 ? 0.03 : 0 }).pop();
  };
  const tone = (i: number) => (i % 3 === 0 ? 0x2b2c2e : i % 3 === 1 ? 0x242527 : 0x303133), n = 12, L = 6.4 / n;
  g.mirror(() => {
    for (let i = 0; i < n; i++) finger(1.4, -3.2 + (i + 0.5) * L, Math.PI / 2, L - 0.035, 0.95, tone(i));
    for (const a of [Math.PI / 6, Math.PI / 3]) { finger(1.4, 3.18, a, 0.33, 0.95, tone(a > 1 ? 1 : 0)); finger(1.4, -3.12, Math.PI - a, 0.33, 0.93, tone(a > 1 ? 0 : 2)); }
    // clamp rail and its bolts, hem light
    g.mat(MAT.METAL, STEEL).box(1.93, 0.8, 0, 0.05, 0.05, 6.5); for (let i = 0; i < n; i++) g.box(1.985, 0.63, -3.2 + i * L, 0.02, 0.24, 0.03);
    g.mat(MAT.LIGHT, ARC).box(1.77, 0.325, 0, 0.09, 0.05, 6.3);
    finger(1.16, -3.12, Math.PI, 0.46, 0.68, tone(1));
  });
  for (let i = 0; i < 5; i++) finger(-1.12 + i * 0.56, 3.18, 0, 0.525, 0.95, tone(i));
  for (let i = 0; i < 4; i++) finger(-0.7 + i * 0.467, -3.12, Math.PI, 0.435, 0.68, tone(i + 1));
  g.mat(MAT.LIGHT, ARC).box(0, 0.325, 3.55, 2.7, 0.05, 0.09).box(0, 0.325, -3.49, 2.7, 0.05, 0.09);
  // underside: closed plenum with a row of repulsor plates
  g.mat(MAT.FLAT, SOOT).box(0, 0.42, 0, 2.9, 0.1, 6.4); for (const z of [-2, 0, 2]) g.mat(MAT.LIGHT, ARC).cyl(0, 0.36, z, 0.6, 0.6, 0.03, 'y', 14);
}

function kolosHull(r: () => number): Geo {
  const g = new Geo();
  // --- monolith ---
  g.mat(MAT.PAINT, DARK).profile([[-3.6, 0.5], [2.7, 0.45], [3.62, 1.02], [3.62, 1.2], [-2.2, 1.2], [-2.2, 0.75], [-3.6, 0.75]], 0, 2.4);
  g.mat(MAT.PAINT, PACT).profile([[-2.2, SILL], [3.55, SILL], [3.72, 1.5], [2.62, ROOF], [-2.2, ROOF]], 0, 3.5, { inset: (_z, y) => lean(y) });
  g.profile([[-3.65, ROOF - 0.08], [-3.65, DECK], [-1.35, DECK], [-1.0, ROOF], [-2.2, ROOF], [-2.2, ROOF - 0.08]], 0, 3.5, { inset: (_z, y) => lean(y) });
  g.mirror(() => {
    // thick walls either side of the troop bay
    g.mat(MAT.PAINT, PACT).box(1.35, (SILL + ROOF) / 2, -2.925, 0.8, ROOF - SILL, 1.45, { taper: [1 - lean(ROOF) / 0.8, 1], shear: [-lean(ROOF) / 2, 0] });
    g.box(1.075, 0.95, -2.9, 0.25, 0.42, 1.4);
    // applique slabs: separate castings with real gaps between them
    const cuts = [3.05, 1.9, 0.72, -0.46, -1.64, -3.4];
    for (let i = 0; i < cuts.length - 1; i++) {
      const L = cuts[i] - cuts[i + 1] - 0.05, z = (cuts[i] + cuts[i + 1]) / 2;
      g.mat(MAT.PAINT, i % 2 ? SLAB : 0x737576).box(1.85, 1.45, z, 0.2, 1.24, L, { bevel: 0.045 });
      g.mat(MAT.METAL, STEEL);
      for (const s of [-1, 1]) g.box(1.96, 1.9, z + s * (L / 2 - 0.14), 0.04, 0.08, 0.08);
      g.mat(MAT.METAL, 0x8a8b89).box(1.952, 0.85, z, 0.012, 0.022, L - 0.12);   // edge worn to bare metal
    }
    // buttress ribs over the slabs carry the lean of the hull to the ground
    g.mat(MAT.PAINT, DARK);
    for (const z of [1.9, 0.72, -0.46, -1.64]) g.box(1.7, 2.28, z, 0.32, 0.46, 0.13, { taper: [0.3, 1], shear: [-0.13, 0] });
    // slab-nosed fender over the bow of the skirt
    g.mat(MAT.PAINT, PACT).box(1.5, 1.2, 3.52, 0.56, 0.1, 0.4, { rx: 0.35 });
    // armoured lamp housing standing on the glacis
    g.push(1.3, 1.72, 3.44);
    g.mat(MAT.PAINT, DARK).box(0, 0.02, -0.08, 0.46, 0.32, 0.36);
    g.mat(MAT.FLAT, SOOT).box(0, 0.0, 0.105, 0.38, 0.2, 0.02);
    g.mat(MAT.LIGHT, 0xfff0cf).cyl(-0.09, 0, 0.125, 0.075, 0.07, 0.03, 'z', 10); g.mat(MAT.LIGHT, 0xffa84a).box(0.11, 0, 0.12, 0.09, 0.12, 0.02);
    g.pop();
    // tow eyes and shackles
    g.mat(MAT.METAL, STEEL).box(0.82, 0.92, 3.6, 0.1, 0.26, 0.24).cyl(0.82, 0.9, 3.74, 0.07, 0.07, 0.2, 'x', 8);
    // shrouded thrust fans flanking the ramp, blowing aft, with rudder vanes
    g.push(1.6, 1.62, -3.86, -Math.PI / 2, 0, 0);
    g.mat(MAT.PAINT, SLAB); lathe(g, [[0.45, -0.2], [0.53, -0.2], [0.55, 0.0], [0.51, 0.2], [0.45, 0.2]], 18);
    g.mat(MAT.PAINT, DARK); lathe(g, [[0.5, -0.06], [0.568, -0.06], [0.568, 0.02], [0.5, 0.02]], 18);
    rotor(g, 0.45, 7, 0.12);
    g.pop();
    g.mat(MAT.PAINT, DARK); for (const x of [-0.24, 0, 0.24]) g.box(1.6 + x, 1.62, -4.03, 0.025, x ? 0.76 : 0.9, 0.12, { ry: 0.12 });
    g.mat(MAT.METAL, STEEL).box(1.6, 1.62, -4.0, 0.92, 0.035, 0.03);
    g.mat(MAT.PAINT, DARK).box(1.4, 1.62, -3.68, 0.6, 0.5, 0.12).box(1.4, 1.1, -3.72, 0.5, 0.16, 0.24, { bevel: 0.03 });
    g.mat(MAT.FLAT, ORANGE).box(1.6, 2.175, -3.86, 0.3, 0.02, 0.16);
    // tail lamps
    g.mat(MAT.LIGHT, 0xc0281c).box(1.46, 2.36, -3.68, 0.18, 0.09, 0.05); g.mat(MAT.LIGHT, 0xffa84a).box(1.27, 2.36, -3.68, 0.1, 0.09, 0.05);
    // roof lifting eyes
    g.mat(MAT.METAL, STEEL).box(1.3, DECK + 0.02, -3.45, 0.05, 0.06, 0.14).box(1.32, ROOF + 0.05, 2.2, 0.05, 0.12, 0.14);
    // troop roof hatches with hinges and handles
    g.mat(MAT.PAINT, SLAB).box(0.5, DECK + 0.02, -2.6, 0.86, 0.04, 1.5);
    g.mat(MAT.METAL, STEEL).box(0.24, DECK + 0.055, -2.6, 0.05, 0.03, 0.3); for (const z of [-3.1, -2.1]) g.box(0.95, DECK + 0.02, z, 0.12, 0.07, 0.16);
    // side vision blocks for the section
    for (const z of [-2.05, -2.95]) { g.mat(MAT.PAINT, DARK).box(1.49, 2.43, z, 0.12, 0.17, 0.34, { rz: 0.17 }); g.mat(MAT.GLASS, 0x25343a).box(1.56, 2.43, z, 0.02, 0.09, 0.25, { rz: 0.17 }); }
    // bay benches
    g.mat(MAT.FABRIC, 0x4d4a3c).box(0.76, 1.16, -2.9, 0.38, 0.08, 1.3).box(0.92, 1.6, -2.9, 0.06, 0.5, 1.3);
  });
  skirt(g);
  // --- troop bay shell, dark so the open ramp reads as a doorway ---
  g.mat(MAT.FLAT, 0x232526).box(0, 1.66, -2.215, 1.92, 1.8, 0.03).box(0, 0.765, -2.9, 1.9, 0.03, 1.38);
  g.mat(MAT.LIGHT, 0xb4462e).box(0, ROOF - 0.11, -2.6, 0.3, 0.04, 0.12);

  // --- glacis ---
  const tilt = Math.atan2(ROOF - 1.5, 1.1);
  g.push(0, (1.5 + ROOF) / 2, 3.17, tilt, 0, 0);   // local y = out of the plate, z = down the slope
  g.mat(MAT.PAINT, SLAB).box(0, 0.05, 0.12, 1.96, 0.12, 0.96, { bevel: 0.035 });
  g.mat(MAT.PAINT, DARK); for (let i = 0; i < 6; i++) g.box(-0.72 + i * 0.29, 0.14, 0.38, 0.26, 0.07, 0.3, { bevel: 0.02 });   // reactive tiles
  g.mat(MAT.METAL, STEEL).box(0.005, 0.185, 0.38, 1.82, 0.03, 0.05);
  // engine inspection plate, on the right
  g.mat(MAT.PAINT, PACT).box(-0.42, 0.125, -0.1, 0.86, 0.05, 0.42);
  g.mat(MAT.PAINT, DARK).box(0, 0.08, -0.56, 2.55, 0.2, 0.06, { rx: -0.25 });
  g.push(0.45, 0.115, -0.1, -Math.PI / 2, 0, 0); chevron(g, 0.27); g.pop();
  g.pop();
  // bow beam: one solid ram across the nose
  g.mat(MAT.PAINT, DARK).box(0, 1.27, 3.72, 2.3, 0.32, 0.28, { bevel: 0.06 });
  g.mat(MAT.FLAT, 0xd8d8d0).box(-0.72, 1.27, 3.868, 0.5, 0.13, 0.015);
  g.mat(MAT.FLAT, SOOT); for (let i = 0; i < 4; i++) g.box(-0.88 + i * 0.105, 1.27, 3.878, i === 1 ? 0.025 : 0.06, 0.08, 0.01);

  // --- roof: driver left, lift fan right ---
  g.mat(MAT.PAINT, SLAB).box(0.85, ROOF + 0.04, 2.02, 0.74, 0.09, 0.62);
  g.mat(MAT.METAL, STEEL).box(0.85, ROOF + 0.1, 1.86, 0.28, 0.04, 0.05);
  for (const [x, a] of [[0.58, 0.5], [0.85, 0], [1.12, -0.5]]) { g.push(x, ROOF + 0.08, 2.4, 0, -a, 0); g.mat(MAT.PAINT, DARK).box(0, 0, 0, 0.22, 0.13, 0.13); g.mat(MAT.GLASS, 0x25343a).box(0, 0.01, 0.07, 0.17, 0.075, 0.01); g.pop(); }
  g.mat(MAT.PAINT, DARK).box(-0.72, ROOF + 0.015, 1.76, 1.3, 0.05, 1.3, { bevel: 0.02 });
  g.push(-0.72, ROOF + 0.07, 1.76);
  g.mat(MAT.PAINT, SLAB); lathe(g, [[0.53, -0.04], [0.63, -0.04], [0.61, 0.05], [0.55, 0.07]], 18);
  rotor(g, 0.53, 9, 0.025);
  g.mat(MAT.METAL, STEEL).box(0, 0.075, 0, 1.12, 0.018, 0.03).box(0, 0.075, 0, 0.03, 0.018, 1.12);   // guard
  g.pop();
  g.mat(MAT.METAL, STEEL); for (const x of [-1.3, -0.14]) for (const z of [1.18, 2.34]) g.box(x, ROOF + 0.05, z, 0.05, 0.03, 0.05);
  // exhaust: a cast box on the right flank
  g.mat(MAT.PAINT, DARK).box(-1.66, 2.32, 1.32, 0.38, 0.32, 0.86, { bevel: 0.04 });
  g.mat(MAT.FLAT, SOOT).box(-1.855, 2.32, 1.32, 0.015, 0.2, 0.72);
  g.mat(MAT.METAL, 0x4b4038); for (let i = 0; i < 5; i++) g.box(-1.86, 2.32, 1.04 + i * 0.14, 0.03, 0.22, 0.035);
  // commander's fixed hatch beside the turret, low enough for the missile box to pass over
  g.mat(MAT.PAINT, SLAB).cyl(-1.12, ROOF + 0.035, 0.1, 0.3, 0.28, 0.08, 'y', 12); g.mat(MAT.METAL, STEEL).box(-1.12, ROOF + 0.09, 0.1, 0.24, 0.03, 0.05);
  // turret ring collar
  g.mat(MAT.PAINT, DARK).cyl(0.5, ROOF + 0.03, 0.3, 0.86, 0.82, 0.08, 'y', 20);

  // --- flank stowage: rolled spare skirt right, tow cable and tools left ---
  g.mat(MAT.RUBBER, 0x2b2c2e).cyl(-1.7, 2.22, -2.5, 0.13, 0.12, 1.55, 'z', 9);
  g.mat(MAT.METAL, STEEL); for (const z of [-3.0, -2.0]) g.box(-1.7, 2.22, z, 0.3, 0.29, 0.05);
  const cable: [number, number][] = [[1.6, 2.27], [0.95, 2.19], [0.1, 2.27], [-0.8, 2.19], [-1.45, 2.27]];
  for (let i = 0; i < cable.length - 1; i++) {
    const [za, ya] = cable[i], [zb, yb] = cable[i + 1];
    g.push(1.85, (ya + yb) / 2, (za + zb) / 2, Math.atan2(yb - ya, za - zb), 0, 0).cyl(0, 0, 0, 0.028, 0.028, Math.hypot(za - zb, ya - yb), 'z', 6, false).pop();
  }
  for (const c of [cable[0], cable[4]]) g.box(1.82, c[1], c[0], 0.12, 0.12, 0.16);
  g.mat(MAT.TIMBER, 0x7a6243).cyl(1.64, 2.2, -2.6, 0.022, 0.022, 1.1, 'z', 6); g.mat(MAT.METAL, STEEL).box(1.64, 2.2, -3.2, 0.05, 0.22, 0.26);
  // bedding strapped to the left of the bow deck, clear of the arc of the gun
  g.mat(MAT.FABRIC, 0x5c5a48).cyl(1.62, 2.24, 1.32, 0.09, 0.09, 0.7 + r() * 0.08, 'z', 9);
  // side chevrons, on the second and last slabs
  for (const s of [1, -1]) for (const z of [1.31, -2.52]) { g.push(s * 1.957, 1.42, z, 0, s * Math.PI / 2, 0); chevron(g, 0.36); g.pop(); }
  return g;
}

function kolosRamp(): Geo {
  // hinge on the origin; closed, the ramp stands straight up behind the hull
  const g = new Geo().mat(MAT.PAINT, SLAB).box(0, 0.93, -0.08, 2.02, 1.82, 0.16, { bevel: 0.04 });
  g.mat(MAT.PAINT, DARK).box(-0.3, 0.92, -0.18, 0.78, 1.42, 0.06);      // escape door
  g.mat(MAT.METAL, STEEL).box(0.03, 0.82, -0.23, 0.05, 0.26, 0.05).box(-0.72, 1.36, -0.2, 0.09, 0.16, 0.08).box(-0.72, 0.44, -0.2, 0.09, 0.16, 0.08);
  g.mat(MAT.GLASS, 0x25343a).box(-0.3, 1.4, -0.215, 0.3, 0.09, 0.02);
  g.mat(MAT.PAINT, PACT).box(0.55, 0.4, -0.2, 0.62, 0.5, 0.1);
  g.mat(MAT.METAL, STEEL); for (const x of [-0.8, 0, 0.8]) g.cyl(x, 0, -0.06, 0.07, 0.07, 0.3, 'x', 8);
  // tread bars on the inside face, seen when it drops
  g.mat(MAT.FLAT, 0x35373a); for (let i = 0; i < 7; i++) g.box(0, 0.25 + i * 0.21, 0.01, 1.6, 0.04, 0.025);
  g.push(0.57, 1.2, -0.165, 0, Math.PI, 0); chevron(g, 0.24); g.pop();
  return g;
}

function kolosTurret(): Geo {
  const g = new Geo();
  const side: [number, number][] = [[-0.75, 0.07], [-1.08, 0.15], [-1.15, 0.3], [-1.0, 0.56], [0.3, 0.58], [1.12, 0.3], [1.02, 0.14], [0.75, 0.07]];
  g.mat(MAT.PAINT, PACT).profile(side, 0, 1.44, { inset: (z, y) => (y > 0.5 ? 0.2 : y < 0.1 ? 0.12 : 0) + (z > 0.9 ? 0.16 : 0) });
  // cheek slabs either side of the gun slot
  g.mat(MAT.PAINT, SLAB); for (const s of [-1, 1]) g.box(s * 0.46, 0.3, 0.82, 0.4, 0.34, 0.62, { bevel: 0.05, ry: s * 0.16 });
  g.box(0.72, 0.31, -0.3, 0.12, 0.32, 1.2, { bevel: 0.03 });
  // bustle bin
  g.mat(MAT.PAINT, DARK).box(0.05, 0.34, -1.24, 1.12, 0.32, 0.3, { bevel: 0.04 });
  // gunner's sight, in an armoured hood on the outboard side
  g.mat(MAT.PAINT, DARK).box(0.42, 0.66, 0.2, 0.36, 0.26, 0.46); g.mat(MAT.GLASS, 0x3a2f4a).box(0.42, 0.68, 0.435, 0.25, 0.14, 0.02);
  // panoramic sight, the only tall thing on it
  g.mat(MAT.METAL, STEEL).cyl(-0.1, 0.64, -0.55, 0.16, 0.13, 0.14, 'y', 12);
  g.mat(MAT.PAINT, SLAB).box(-0.1, 0.84, -0.55, 0.3, 0.28, 0.32, { bevel: 0.04 }); g.mat(MAT.GLASS, 0x25343a).box(-0.1, 0.86, -0.385, 0.2, 0.15, 0.02);
  // hatch
  g.mat(MAT.PAINT, SLAB).cyl(0.3, 0.6, -0.5, 0.25, 0.23, 0.07, 'y', 12);
  // twin missile box, inboard, nose lifted a few degrees and standing proud of the roofline
  g.mat(MAT.PAINT, DARK).box(-0.76, 0.42, -0.1, 0.2, 0.22, 0.5);
  g.push(-1.02, 0.56, -0.05, -0.07, 0, 0);
  g.mat(MAT.PAINT, SLAB).box(0, 0, 0, 0.58, 0.42, 1.42, { bevel: 0.04 });
  g.mat(MAT.PAINT, DARK).box(0, 0, 0.42, 0.62, 0.46, 0.08).box(0, 0, -0.42, 0.62, 0.46, 0.08);
  for (const x of [-0.14, 0.14]) {
    g.mat(MAT.METAL, STEEL).cyl(x, 0, 0.72, 0.125, 0.125, 0.05, 'z', 12); g.mat(MAT.FLAT, SOOT).cyl(x, 0, 0.75, 0.1, 0.1, 0.012, 'z', 12);
    g.mat(MAT.FLAT, SOOT).cyl(x, 0, -0.715, 0.11, 0.11, 0.02, 'z', 10);
  }
  g.push(0, 0.213, 0, -Math.PI / 2, 0, 0); chevron(g, 0.2); g.pop();
  g.pop();
  // smoke dischargers, four outboard
  g.mat(MAT.METAL, STEEL);
  for (let i = 0; i < 4; i++) g.push(0.82, 0.42, -0.62 + i * 0.17, -0.5, 0.75, 0).cyl(0, 0, 0.08, 0.045, 0.05, 0.24, 'z', 8).pop();
  g.box(0.79, 0.34, -0.36, 0.06, 0.1, 0.7);
  // antennas and wind mast
  g.cyl(0.5, 1.35, -1.2, 0.014, 0.006, 1.7, 'y', 5).cyl(0.5, 0.55, -1.2, 0.04, 0.03, 0.14, 'y', 8);
  g.cyl(-0.42, 1.1, -1.2, 0.014, 0.006, 1.2, 'y', 5).cyl(-0.42, 0.55, -1.2, 0.04, 0.03, 0.14, 'y', 8);
  return g;
}

function kolosGun(): Geo {
  const g = new Geo();
  g.mat(MAT.PAINT, DARK).box(0, 0, 0.18, 0.4, 0.34, 0.56, { bevel: 0.05 });
  g.mat(MAT.PAINT, SLAB).box(0, 0, 0.72, 0.24, 0.24, 0.6, { bevel: 0.05, taper: [0.9, 1] });
  g.mat(MAT.METAL, STEEL).cyl(0, 0, 1.3, 0.085, 0.07, 0.6, 'z', 12).cyl(0, 0, 2.1, 0.056, 0.05, 1.2, 'z', 12);
  g.cyl(0, 0, 2.82, 0.085, 0.085, 0.3, 'z', 12).cyl(0, 0, 2.62, 0.05, 0.085, 0.1, 'z', 12, false);
  g.mat(MAT.FLAT, SOOT).box(0, 0, 2.78, 0.176, 0.05, 0.06).box(0, 0, 2.88, 0.176, 0.05, 0.06).cyl(0, 0, 2.972, 0.045, 0.045, 0.01, 'z', 10);
  g.mat(MAT.METAL, STEEL).cyl(-0.15, 0.03, 0.62, 0.025, 0.022, 0.6, 'z', 7);   // coaxial MG
  return g;
}

export const models: Record<string, (r: () => number) => Model> = {
  redback_e: r => ({
    parts: [
      { name: 'hull', geo: kolosHull(r) },
      { name: 'ramp', geo: kolosRamp(), pivot: [0, 0.72, -3.66], parent: 'hull' },
      { name: 'turret', geo: kolosTurret(), pivot: [0.5, ROOF, 0.3], parent: 'hull' },
      { name: 'gun', geo: kolosGun(), pivot: [0, 0.36, 0.95], parent: 'turret' },
    ],
    muzzles: [{ part: 'gun', at: [0, 0, 2.98] }, { part: 'turret', at: [-1.16, 0.62, 0.75] }, { part: 'turret', at: [-0.88, 0.62, 0.75] }],
    exhaust: [-1.9, 2.32, 1.32],
  }),
};
