// Recovery vehicles: the M88A2 Hercules and the Meridian Pact's fictional Recovery Tractor, a hovercraft lifted by four big corner fans.
import { Geo, MAT, type Model } from '../render/kit';
import { bolts, duct, outline, planPlate, skirt } from './v-m113';

export const budget = 8500;

type V = [number, number, number];
const AU = 0x6f6d4e, AU_DK = 0x5f5e44, AU_LT = 0x7a7856, PACT = 0x6d6f70, PACT_DK = 0x5b5d5f, PACT_LT = 0x7a7c7d;
const STEEL = 0x4b4a45, DARK = 0x26262a, ORANGE = 0xe0672a, WHITE = 0xd9d8cf, AMBER = 0xffa31a, HEAD = 0xfff1cf, TAIL = 0xb01a12;

/** Everything drawn in fn has +Z running from a towards b, origin at the midpoint. fn gets the length. */
function along(g: Geo, a: V, b: V, fn: (len: number) => void) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
  g.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.asin(dy / len), Math.atan2(dx, dz), 0);
  fn(len); g.pop();
}
const rod = (g: Geo, a: V, b: V, r: number, seg = 6, caps = false, r1 = r) => along(g, a, b, l => g.cyl(0, 0, 0, r, r1, l, 'z', seg, caps));
const beam = (g: Geo, a: V, b: V, w: number, h: number, bevel = 0) => along(g, a, b, l => g.box(0, 0, 0, w, h, l, { bevel }));
/** Wire rope or hose through a list of points. */
const rope = (g: Geo, pts: V[], r = 0.022, seg = 4) => { for (let i = 1; i < pts.length; i++) rod(g, pts[i - 1], pts[i], r, seg); };
/** Both tracks, minus the wheel faces hidden against the hull tub. */
function runningGear(g: Geo, x: number, back: number, front: number, top: number, width: number, wheels: number, r: number, hub: number) {
  for (const s of [-1, 1]) {
    const t = new Geo().track(s * x, back, front, top, width, wheels, r, hub), k = new Geo();
    for (let i = 0; i < t.mats.length; i += 3) {
      if (t.mats[i] !== MAT.TRACK && t.nor[i * 3] * s < -0.9 && t.nor[i * 3 + 3] * s < -0.9) continue;
      k.pos.push(...t.pos.slice(i * 3, i * 3 + 9)); k.nor.push(...t.nor.slice(i * 3, i * 3 + 9)); k.col.push(...t.col.slice(i * 3, i * 3 + 9));
      k.uvs.push(...t.uvs.slice(i * 2, i * 2 + 6)); k.mats.push(...t.mats.slice(i, i + 3));
    }
    g.add(k);
  }
}
/** Bow shackle hanging in the local XY plane, pin at the top. */
function shackle(g: Geo, x: number, y: number, z: number, s: number, ry = 0) {
  g.push(x, y, z, 0, ry, 0);
  rope(g, [[-s, 0, 0], [-s * 1.15, -s * 1.3, 0], [0, -s * 2.3, 0], [s * 1.15, -s * 1.3, 0], [s, 0, 0]], s * 0.3, 4);
  g.cyl(0, 0, 0, s * 0.34, s * 0.34, s * 2.9, 'x', 5); g.pop();
}
/** Coil of wire rope lying flat. */
function coil(g: Geo, x: number, y: number, z: number, r: number) {
  const q: V[] = []; for (let i = 0; i <= 8; i++) q.push([x + Math.sin(i * 0.7854) * r, y, z + Math.cos(i * 0.7854) * r]);
  rope(g, q, 0.045);
}
/** Lifting hook under a sheave block, top at the origin. Real shape: block, shank, open J. */
function hookBlock(g: Geo, x: number, y: number, z: number, s: number) {
  g.push(x, y, z, 0, 0, 0, s);
  g.mat(MAT.FLAT, 0xb8892a).box(0, -0.2, 0, 0.2, 0.36, 0.34, { taper: [1, 0.7] });
  g.mat(MAT.METAL, STEEL).cyl(0, -0.2, 0, 0.11, 0.11, 0.26, 'x', 8).cyl(0, -0.44, 0, 0.05, 0.05, 0.14, 'y', 6);
  rope(g, [[0, -0.5, 0], [0, -0.6, -0.12], [0, -0.74, -0.13], [0, -0.84, 0], [0, -0.76, 0.14], [0, -0.63, 0.17]], 0.045, 5);
  g.pop();
}
/** Seven-segment style stencil, facing +Z, u to the right as you read it. */
const SEG: Record<string, string> = { '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '0': 'abcdef' };
function digits(g: Geo, txt: string, h: number) {
  const w = h * 0.5, t = h * 0.16, step = w + h * 0.28;
  [...txt].forEach((ch, i) => {
    const x = (i - (txt.length - 1) / 2) * step;
    const bar = (cx: number, cy: number, bw: number, bh: number) => g.quad([x + cx - bw / 2, cy - bh / 2, 0], [x + cx + bw / 2, cy - bh / 2, 0], [x + cx + bw / 2, cy + bh / 2, 0], [x + cx - bw / 2, cy + bh / 2, 0]);
    for (const s of SEG[ch] ?? '') {
      if (s === 'a') bar(0, h / 2 - t / 2, w, t); else if (s === 'g') bar(0, 0, w, t); else if (s === 'd') bar(0, -h / 2 + t / 2, w, t);
      else bar((s === 'b' || s === 'c' ? 1 : -1) * (w / 2 - t / 2), (s === 'b' || s === 'f' ? 1 : -1) * h / 4, t, h / 2);
    }
  });
}
/** White call sign plate, facing +Z before rotation. */
function plate(g: Geo, x: number, y: number, z: number, ry: number, txt: string, h = 0.24, rx = 0) {
  g.push(x, y, z, rx, ry, 0).mat(MAT.FLAT, WHITE).box(0, 0, 0, h * 0.95 * txt.length, h * 1.45, 0.02).mat(MAT.FLAT, 0x1c1c1c);
  g.push(0, 0, 0.014); digits(g, txt, h); g.pop().pop();
}
/** Pact chevron pointing forward along local X, facing +Z before rotation. */
function chevron(g: Geo, x: number, y: number, z: number, rx: number, ry: number, s: number, dir = 1) {
  g.push(x, y, z, rx, ry, 0).mat(MAT.FLAT, ORANGE);
  for (const k of [-1, 1]) g.box(0, k * s * 0.27, 0, s * 0.95, s * 0.25, 0.02, { rz: -k * dir * 0.75 });
  g.pop();
}
/** Amber recovery beacon in a wire guard. */
function beacon(g: Geo, x: number, y: number, z: number) {
  g.mat(MAT.METAL, DARK).cyl(x, y + 0.03, z, 0.1, 0.1, 0.06, 'y', 8).mat(MAT.LIGHT, AMBER).cyl(x, y + 0.15, z, 0.075, 0.055, 0.18, 'y', 8);
}
function headlamp(g: Geo, x: number, y: number, z: number, r = 0.09) {
  g.mat(MAT.METAL, DARK).cyl(x, y, z, r * 0.8, r * 1.15, 0.14, 'z', 8).mat(MAT.LIGHT, HEAD).cyl(x, y, z + 0.075, r, r, 0.02, 'z', 8);
}
/** Bank of smoke dischargers, tubes elevated and fanned outward. */
function smoke(g: Geo, x: number, y: number, z: number, n: number, yaw: number) {
  g.push(x, y, z, 0, yaw, 0).mat(MAT.METAL, 0x34352e).box(0, -0.06, -0.04, n * 0.13, 0.08, 0.14);
  for (let i = 0; i < n; i++) g.push((i - (n - 1) / 2) * 0.125, 0.04, 0.05, -0.75, (i - (n - 1) / 2) * 0.16).cyl(0, 0, 0, 0.05, 0.05, 0.26, 'z', 6).pop();
  g.pop();
}
/** Periscope block facing local +Z. */
const scope = (g: Geo, x: number, y: number, z: number, ry: number, col: number) => {
  g.push(x, y, z, 0, ry, 0).mat(MAT.PAINT, col).box(0, 0, 0, 0.24, 0.13, 0.16, { taper: [0.9, 0.7] }).mat(MAT.GLASS, 0x1c2a30).box(0, 0, 0.077, 0.18, 0.07, 0.04).pop();
};
/** Louvred grille lying flat: dark well with raised slats. */
function grille(g: Geo, x: number, y: number, z: number, w: number, d: number, n: number, col: number) {
  g.mat(MAT.METAL, 0x1d1d1d).box(x, y, z, w, 0.03, d).mat(MAT.PAINT, col);
  for (let i = 0; i < n; i++) g.box(x, y + 0.03, z - d / 2 + (d * (i + 0.5)) / n, w, 0.03, (d / n) * 0.55, { rx: 0.35 });
}
/** Heavy machine gun; origin at the trunnion, barrel along +Z. Returns muzzle z. */
function fifty(g: Geo, len: number, shroud: number, can: number) {
  g.mat(MAT.METAL, 0x2f2f2d).box(0, 0, 0.05, 0.12, 0.16, 0.66).cyl(0, 0.015, 0.38 + shroud / 2, 0.045, 0.045, shroud, 'z', 8);
  g.cyl(0, 0.015, 0.38 + len / 2, 0.023, 0.02, len, 'z', 7).cyl(0, 0.015, 0.38 + len, 0.034, 0.034, 0.1, 'z', 7);
  g.box(0, 0.1, 0.1, 0.05, 0.05, 0.3).box(0, -0.02, -0.34, 0.2, 0.04, 0.05).box(0.08, 0, -0.4, 0.03, 0.12, 0.1).box(-0.08, 0, -0.4, 0.03, 0.12, 0.1);
  g.mat(MAT.PAINT, can).box(0.19, -0.02, 0.1, 0.2, 0.22, 0.3);
  return 0.43 + len;
}

// ---------------------------------------------------------------------------------------- M88A2
function hercules(): Model {
  const g = new Geo();
  // tub between the tracks, and running gear
  g.mat(MAT.PAINT, AU_DK).profile([[-3.95, 1.0], [-3.55, 0.46], [3.1, 0.46], [3.62, 0.95], [3.62, 1.5], [-3.95, 1.5]], 0, 2.2);
  runningGear(g, 1.47, -4.0, 3.72, 1.24, 0.71, 6, 0.33, 0x55543f);

  // superstructure: tall slab-sided cab carried right forward, slight tumblehome above the shoulder line
  const lean = (_z: number, y: number) => y > 2.0 ? (y - 2.0) * 0.2 : 0;
  g.mat(MAT.PAINT, AU).profile([[-0.95, 1.3], [3.62, 1.3], [3.7, 1.62], [3.56, 2.14], [3.22, 2.74], [-0.8, 2.74], [-0.95, 2.6]], 0, 3.44, { inset: lean });
  // engine deck, well below the cab roof
  g.mat(MAT.PAINT, AU).profile([[-4.06, 1.3], [-0.9, 1.3], [-0.9, 1.78], [-3.7, 1.7], [-4.06, 1.5]], 0, 3.44);
  // armoured skirts in bolted panels with a scalloped lower edge
  g.mirror(() => {
    const zs = [-3.9, -2.62, -1.34, -0.06, 1.22, 2.5, 3.5];
    for (let i = 0; i < 6; i++) {
      const c = (zs[i] + zs[i + 1]) / 2, w = zs[i + 1] - zs[i] - 0.035;
      g.mat(MAT.PAINT, i % 2 ? AU_LT : AU).box(1.86, 1.14, c, 0.06, 0.5, w);
      g.mat(MAT.METAL, STEEL).box(1.9, 1.3, c, 0.03, 0.06, w * 0.6);
    }
    // side doors, hinges, vision block, grab rail
    g.mat(MAT.PAINT, AU_LT).box(1.725, 1.86, 1.15, 0.05, 0.86, 0.86);
    g.mat(MAT.METAL, STEEL).box(1.77, 2.1, 0.76, 0.05, 0.12, 0.07).box(1.77, 1.6, 0.76, 0.05, 0.12, 0.07).box(1.77, 1.85, 1.46, 0.05, 0.05, 0.18);
    g.push(1.7, 2.28, 2.42, 0, Math.PI / 2, 0.0); g.mat(MAT.PAINT, AU_LT).box(0, 0, 0, 0.5, 0.26, 0.09).mat(MAT.GLASS, 0x1c2a30).box(0, 0, 0.04, 0.38, 0.15, 0.04).pop();
    // sponson lockers down the flank of the engine deck
    for (const [z, l] of [[-1.55, 1.1], [-2.72, 1.1]] as const) {
      g.mat(MAT.PAINT, AU_DK).box(1.42, 1.94, z, 0.56, 0.42, l);
      g.mat(MAT.METAL, STEEL).box(1.71, 2.02, z, 0.03, 0.07, l * 0.55);
    }
  });

  // glacis: windscreens under armoured visors, lamps, smoke, winch throat
  const face = Math.atan2(0.34, 0.6);   // lean of the upper front plate
  g.push(0, 2.45, 3.4, -face, 0, 0);
  for (const x of [-0.98, 0, 0.98]) {
    g.mat(MAT.PAINT, AU_LT).box(x, 0, 0.0, 0.74, 0.4, 0.09).mat(MAT.GLASS, 0x1b2930).box(x, -0.02, 0.035, 0.58, 0.24, 0.04);
    g.mat(MAT.PAINT, AU).box(x, 0.2, 0.1, 0.74, 0.04, 0.18);
  }
  g.pop();
  g.mirror(() => {
    for (const x of [1.15, 1.4]) headlamp(g, x, 1.78, 3.7);
    g.mat(MAT.METAL, 0x33342c); rope(g, [[0.98, 1.62, 3.6], [0.98, 1.95, 3.82], [1.58, 1.95, 3.82], [1.58, 1.62, 3.6]], 0.02);
    smoke(g, 1.38, 2.12, 3.6, 4, 0.35);
  });
  g.mat(MAT.PAINT, AU_DK).box(0, 1.58, 3.66, 1.1, 0.42, 0.2).mat(MAT.METAL, 0x191919).box(0, 1.56, 3.74, 0.72, 0.22, 0.1);
  g.mat(MAT.METAL, 0x66645c).cyl(0, 1.66, 3.8, 0.045, 0.045, 0.7, 'x', 6).cyl(0, 1.45, 3.8, 0.045, 0.045, 0.7, 'x', 6);
  plate(g, -0.74, 1.96, 3.625, 0, '81', 0.2, -0.263);

  // spade / dozer blade: curved mouldboard, ribs, cutting edge, push arms and lift rams
  g.mat(MAT.PAINT, AU).profile([[3.9, 0.3], [4.0, 0.3], [3.92, 0.62], [3.96, 0.95], [4.12, 1.26], [4.02, 1.28], [3.82, 0.98], [3.78, 0.62]], 0, 3.56);
  g.mat(MAT.METAL, 0x77746a).box(0, 0.28, 3.98, 3.56, 0.16, 0.07, { rx: 0.25 });
  g.mat(MAT.PAINT, AU_DK); for (const x of [-1.72, -0.6, 0.6, 1.72]) g.profile([[4.03, 0.36], [3.965, 0.65], [4.005, 0.93], [4.14, 1.22], [3.95, 1.1], [3.88, 0.6]], x, 0.07);
  g.mirror(() => {
    g.mat(MAT.PAINT, AU_DK); beam(g, [0.92, 0.62, 2.7], [0.92, 0.62, 3.86], 0.16, 0.22);
    g.mat(MAT.METAL, 0x8b8a84); rod(g, [0.62, 1.2, 3.45], [0.62, 0.92, 3.86], 0.05, 7);
    g.mat(MAT.METAL, STEEL); shackle(g, 1.2, 0.98, 4.1, 0.09);
  });

  // roof furniture
  const R = 2.74;
  g.mirror(() => {
    g.mat(MAT.PAINT, AU_LT).cyl(0.78, R + 0.04, 2.1, 0.31, 0.29, 0.08, 'y', 10);
    g.mat(MAT.METAL, STEEL).box(0.78, R + 0.1, 1.82, 0.24, 0.06, 0.08).box(0.78, R + 0.1, 2.12, 0.16, 0.04, 0.04);
    scope(g, 0.6, R + 0.06, 2.55, -0.2, AU); scope(g, 0.98, R + 0.06, 2.52, 0.4, AU);
  });
  g.mat(MAT.PAINT, AU_LT).box(0, R + 0.03, -0.1, 0.84, 0.06, 0.62).mat(MAT.METAL, STEEL).box(0, R + 0.08, -0.32, 0.5, 0.05, 0.05);
  beacon(g, 0.62, R, 0.75);
  g.mat(MAT.PAINT, AU_DK).cyl(-0.62, R + 0.07, 0.3, 0.13, 0.1, 0.14, 'y', 8);

  // A-frame boom folded back along the roof, apex over the engine deck
  const root = (s: number): V => [s * 1.42, R + 0.2, 2.42], tip = (s: number): V => [s * 0.2, 2.94, -3.45];
  for (const s of [-1, 1]) {
    g.mat(MAT.PAINT, AU_DK).profile([[2.1, R - 0.06], [2.76, R - 0.06], [2.54, R + 0.36], [2.3, R + 0.36]], s * 1.29, 0.06).profile([[2.1, R - 0.2], [2.76, R - 0.2], [2.54, R + 0.36], [2.3, R + 0.36]], s * 1.55, 0.06);
    g.mat(MAT.METAL, 0x7c7a70).cyl(s * 1.42, R + 0.2, 2.42, 0.08, 0.08, 0.42, 'x', 8);
    g.mat(MAT.PAINT, AU_LT); beam(g, root(s), tip(s), 0.17, 0.2, 0.025);
    // boom raising ram lying alongside
    g.mat(MAT.PAINT, AU_DK); rod(g, [s * 1.38, R + 0.08, -0.45], [s * 1.36, R + 0.1, 0.75], 0.065, 8, true); g.mat(MAT.METAL, 0xa3a29b); rod(g, [s * 1.36, R + 0.1, 0.75], [s * 1.36, R + 0.14, 1.7], 0.035, 6);
  }
  const at = (t: number, s: number): V => { const a = root(s), b = tip(s); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  g.mat(MAT.PAINT, AU_LT); beam(g, at(0.62, -1), at(0.62, 1), 0.12, 0.13); beam(g, at(0.82, -1), at(0.82, 1), 0.1, 0.12);
  // head with sheaves, hoist line back to the cab, hook slung under
  g.mat(MAT.PAINT, AU_DK).profile([[-3.3, 2.78], [-3.3, 3.12], [-3.72, 3.16], [-3.86, 3.02], [-3.86, 2.86], [-3.7, 2.76]], -0.27, 0.07).profile([[-3.3, 2.78], [-3.3, 3.12], [-3.72, 3.16], [-3.86, 3.02], [-3.86, 2.86], [-3.7, 2.76]], 0.27, 0.07);
  g.mat(MAT.METAL, 0x6d6b62); for (const x of [-0.12, 0.12]) g.cyl(x, 2.96, -3.62, 0.19, 0.19, 0.12, 'x', 10);
  g.mat(MAT.METAL, 0x1f1f1f); for (const x of [-0.13, 0.13]) rope(g, [[x, 3.14, -3.6], [x, 3.0, -1.5], [x, 2.72, -1.12]], 0.02);
  hookBlock(g, 0, 2.86, -3.62, 0.95);
  // rear wall of the cab: hoist winch housing, access hatch, climbing rungs
  g.mat(MAT.PAINT, AU_DK).box(0, 2.5, -1.02, 0.62, 0.34, 0.24).mat(MAT.METAL, 0x37352f).cyl(0, 2.62, -1.1, 0.13, 0.13, 0.5, 'x', 8);
  g.mat(MAT.PAINT, AU_LT).box(-0.75, 2.2, -0.96, 0.56, 0.66, 0.05).mat(MAT.METAL, STEEL).box(-0.55, 2.2, -1.0, 0.05, 0.16, 0.05); for (let i = 0; i < 4; i++) g.box(0.78, 1.95 + i * 0.2, -1.0, 0.4, 0.035, 0.05);
  // travel rest
  g.mirror(() => { g.mat(MAT.PAINT, AU_DK); beam(g, [0.62, 1.68, -2.75], [0.36, 2.86, -2.75], 0.09, 0.09); });
  g.mat(MAT.PAINT, AU_DK).box(0, 2.84, -2.75, 0.9, 0.07, 0.14);

  // engine deck: grilles, coiled tow rope, spare wheel, shackles, and somebody's esky
  grille(g, 0.48, 1.755, -1.75, 0.82, 1.1, 6, AU_LT); grille(g, -0.48, 1.755, -1.75, 0.82, 1.1, 6, AU_LT);
  g.mat(MAT.RUBBER, 0x1a1a1c).cyl(0.72, 1.84, -3.2, 0.33, 0.33, 0.24, 'y', 12).mat(MAT.PAINT, AU_DK).cyl(0.72, 1.9, -3.2, 0.2, 0.17, 0.17, 'y', 10);
  g.mat(MAT.METAL, 0x35332d); coil(g, -0.72, 1.77, -3.12, 0.36);
  g.mat(MAT.FLAT, 0x9e2f26).box(1.42, 2.29, -1.28, 0.4, 0.28, 0.58).mat(MAT.FLAT, WHITE).box(1.42, 2.46, -1.28, 0.43, 0.07, 0.61);
  g.mat(MAT.FABRIC, 0x5d5a42).cyl(1.42, 2.29, -2.35, 0.15, 0.15, 1.1, 'z', 8).mat(MAT.FABRIC, 0x4c4d3b).cyl(-1.42, 2.29, -1.5, 0.16, 0.16, 0.9, 'z', 8);
  g.mat(MAT.PAINT, 0x5b5a3e); for (const z of [-2.35, -2.56, -2.77]) g.box(-1.42, 2.36, z, 0.36, 0.44, 0.16);

  // tow bars: one folded A-bar along each flank, plus wire rope looped on hooks
  g.mirror(() => {
    g.mat(MAT.FLAT, 0x8f8b7c); rod(g, [1.8, 1.52, -3.3], [1.8, 1.52, 0.52], 0.05, 7, true); rod(g, [1.8, 1.64, -3.3], [1.8, 1.54, 0.5], 0.04, 6);
    g.mat(MAT.METAL, STEEL).cyl(1.8, 1.53, 0.58, 0.11, 0.11, 0.08, 'x', 9).cyl(1.8, 1.58, -3.36, 0.12, 0.12, 0.08, 'x', 9);
    for (const z of [-2.6, -0.4]) g.box(1.78, 1.56, z, 0.13, 0.26, 0.06);
    // wire rope in a flat coil on a peg
    g.mat(MAT.METAL, 0x2b2a26); const q: V[] = []; for (let i = 0; i <= 9; i++) { const y = 2.12 + Math.cos(i * 0.698) * 0.27; q.push([1.77 - Math.max(0, y - 2) * 0.2, y, 0.02 + Math.sin(i * 0.698) * 0.27]); } rope(g, q, 0.04); g.box(1.72, 2.34, 0.02, 0.14, 0.06, 0.06);
  });

  // stern: louvred doors, pintle, tow eyes with shackles, lamps, hazard boards
  g.mat(MAT.PAINT, AU_DK).box(0, 1.2, -3.98, 2.1, 0.58, 0.1);
  g.mirror(() => { g.mat(MAT.METAL, 0x1b1b1b).box(0.5, 1.22, -4.02, 0.86, 0.42, 0.05).mat(MAT.PAINT, AU_LT); for (let i = 0; i < 5; i++) g.box(0.5, 1.06 + i * 0.085, -4.06, 0.86, 0.035, 0.05, { rx: -0.4 }); });
  g.mat(MAT.METAL, STEEL).box(0, 0.76, -3.86, 0.3, 0.26, 0.2).cyl(0, 0.76, -4.0, 0.07, 0.07, 0.2, 'z', 8).box(0, 0.83, -4.1, 0.09, 0.16, 0.1);
  g.mirror(() => {
    g.mat(MAT.METAL, STEEL).box(0.78, 0.8, -3.84, 0.1, 0.24, 0.24); shackle(g, 0.78, 0.8, -3.96, 0.08, Math.PI / 2);
    g.mat(MAT.LIGHT, TAIL).box(1.56, 1.43, -4.08, 0.16, 0.09, 0.04).mat(MAT.LIGHT, AMBER).box(1.38, 1.43, -4.08, 0.1, 0.07, 0.04);
    g.mat(MAT.FABRIC, 0x232323).box(1.5, 0.98, -4.02, 0.62, 0.44, 0.03);
  });
  beacon(g, -1.42, 2.15, -3.12);
  // call sign on the cab flanks, antennas
  plate(g, 1.732, 1.95, 2.2, Math.PI / 2, '81', 0.3); plate(g, -1.732, 1.95, 2.2, -Math.PI / 2, '81', 0.3);
  for (const x of [-1.12, 1.12]) { g.mat(MAT.METAL, DARK).cyl(x, R + 0.09, -0.52, 0.055, 0.04, 0.18, 'y', 7); rod(g, [x, R + 0.18, -0.52], [x * 1.03, R + 1.75, -0.78], 0.014, 4, false, 0.006); }

  // commander's cupola and .50 cal
  const t = new Geo().mat(MAT.PAINT, AU_LT).cyl(0, 0.09, 0, 0.44, 0.4, 0.18, 'y', 12);
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) * Math.PI / 3; scope(t, Math.sin(a) * 0.35, 0.2, Math.cos(a) * 0.35, a, AU); }
  t.mat(MAT.PAINT, AU_DK).cyl(0, 0.21, -0.06, 0.25, 0.23, 0.06, 'y', 10).mat(MAT.METAL, STEEL).box(0, 0.26, -0.06, 0.18, 0.05, 0.04);
  t.mat(MAT.METAL, 0x3a3a35); for (const x of [-0.1, 0.1]) t.box(x, 0.3, 0.38, 0.04, 0.32, 0.14); t.box(0, 0.16, 0.38, 0.28, 0.08, 0.2);
  const gun = new Geo(); const mz = fifty(gun, 1.05, 0.3, 0x5c5b3f);
  return {
    parts: [{ name: 'hull', geo: g }, { name: 'turret', geo: t, pivot: [0, R, 1.35] }, { name: 'gun', geo: gun, pivot: [0, 0.42, 0.38], parent: 'turret' }],
    muzzles: [{ part: 'gun', at: [0, 0.015, mz] }], exhaust: [0, 1.35, -4.1],
  };
}

// ---------------------------------------------------------------------------------------- Recovery Tractor
function tractor(): Model {
  const g = new Geo();
  g.mat(MAT.PAINT, PACT_DK).profile([[-3.7, 0.95], [-3.3, 0.5], [3.0, 0.5], [3.7, 0.98], [3.4, 1.4], [-3.7, 1.4]], 0, 2.2);
  // long wedge bow running into a flat working deck; full width only amidships, so the corner fans can nest against bow and stern
  const crease = (z: number, y: number) => z > 3.8 ? 0.3 : y > 1.6 ? 0.1 : 0;
  g.mat(MAT.PAINT, PACT).profile([[2.05, 1.12], [3.55, 1.12], [3.95, 1.2], [2.05, 1.666]], 0, 2.96, { inset: crease }).profile([[-3.92, 1.22], [-2.05, 1.12], [-2.05, 1.74], [-3.7, 1.74], [-3.92, 1.55]], 0, 2.96, { inset: crease });
  g.profile([[-2.1, 1.12], [2.1, 1.12], [2.1, 1.654], [1.75, 1.74], [-2.1, 1.74]], 0, 3.5, { inset: (_z, y) => y > 1.6 ? 0.14 : 0 });
  // cushion: deck plate and rubber skirt following the waisted plan
  const plan = outline([[0.95, 3.5], [1.38, 3.1], [1.38, 2.35], [1.68, 2.0], [1.68, -2.0], [1.38, -2.35], [1.38, -3.4], [1.05, -3.72]]);
  g.mat(MAT.PAINT, PACT_DK); planPlate(g, plan, 1.02, 1.13); skirt(g, plan, 1.03, 0.32, { len: 0.5 });
  g.mirror(() => {
    // faceted side armour with a sawtooth lower edge
    for (let i = 0; i < 3; i++) {
      const z0 = -1.98 + i * 1.33, z1 = z0 + 1.3;
      g.mat(MAT.PAINT, i % 2 ? PACT_LT : PACT).profile([[z0, 1.32], [z1, 1.32], [z1, 0.94], [z1 - 0.3, 0.76], [z0 + 0.12, 0.76], [z0, 0.86]], 1.82, 0.07); bolts(g, [1.86, 1.24, z0 + 0.12], [1.86, 1.24, z1 - 0.12], 4);
    }
    // corner fans on braced outriggers, set high enough to clear side armour
    for (const z of [3.02, -3.05]) {
      const x = 2.27, y = 1.74, s = Math.sign(z);
      g.push(x, y, z); duct(g, 0.84, 0.46, { paint: PACT, pale: PACT_LT, dark: PACT_DK, blades: 8, seg: 18, tick: Math.PI / 2 }); g.pop();
      g.mat(MAT.PAINT, PACT_DK); beam(g, [1.36, 1.3, z - 0.42], [1.86, 1.48, z - 0.3], 0.2, 0.2, 0.03); beam(g, [1.36, 1.3, z + 0.42], [1.86, 1.48, z + 0.3], 0.2, 0.2, 0.03);
      g.mat(MAT.PAINT, PACT_LT).box(1.5, 1.62, z, 0.18, 0.34, 0.66, { bevel: 0.04 }).mat(MAT.METAL, 0xa9abac); rod(g, [1.4, 1.2, z - s * 0.1], [2.1, 1.5, z - s * 0.1], 0.045, 6);
      g.mat(MAT.METAL, 0x2b2a26); rope(g, [[1.4, 1.42, z - s * 0.6], [1.62, 1.36, z - s * 0.7], [1.78, 1.52, z - s * 0.62]], 0.028, 5);
    }
  });
  // bow: tow hooks, fairlead, lamps, splash board
  g.mat(MAT.PAINT, PACT_LT).box(0, 1.52, 2.78, 2.9, 0.16, 0.05, { rx: -0.25 });
  g.mirror(() => {
    g.mat(MAT.METAL, STEEL).box(0.85, 0.92, 3.68, 0.12, 0.24, 0.26); shackle(g, 0.85, 0.93, 3.84, 0.085, Math.PI / 2);
    g.mat(MAT.PAINT, PACT_DK).box(1.2, 1.44, 3.2, 0.44, 0.26, 0.22, { bevel: 0.03 }); headlamp(g, 1.29, 1.46, 3.32, 0.075); headlamp(g, 1.1, 1.46, 3.32, 0.06);
  });

  // armoured crew casemate, offset to the left: all flat facets
  g.push(0.6, 1.72, 0.55);
  g.mat(MAT.PAINT, PACT).profile([[-1.55, 0], [1.75, 0], [1.05, 0.66], [0.42, 1.06], [-1.25, 1.06], [-1.55, 0.7]], 0, 2.02, { inset: (_z, y) => y > 0.7 ? 0.24 : y > 0.1 ? 0.06 : 0 });
  g.push(0, 0.35, 1.42, -0.815, 0, 0);
  for (const x of [-0.5, 0.42]) g.mat(MAT.PAINT, PACT_LT).box(x, 0.02, 0.02, 0.74, 0.34, 0.09, { bevel: 0.02 }).mat(MAT.GLASS, 0x1b2930).box(x, 0.02, 0.055, 0.56, 0.17, 0.04);
  g.pop();
  for (const s of [-1, 1]) {
    g.push(s * 0.985, 0.42, -0.2, 0, s * Math.PI / 2, 0).mat(MAT.PAINT, PACT_LT).box(0, -0.02, 0, 0.72, 0.62, 0.06, { bevel: 0.02 }).mat(MAT.GLASS, 0x1b2930).box(0, 0.16, 0.025, 0.34, 0.12, 0.03).mat(MAT.METAL, STEEL).box(0.24, -0.1, 0.05, 0.16, 0.05, 0.05).pop();
  }
  g.mat(MAT.PAINT, PACT_LT).box(-0.42, 1.09, -0.75, 0.52, 0.06, 0.52, { bevel: 0.015 });
  scope(g, -0.42, 1.12, 0.2, 0, PACT); scope(g, 0.42, 1.12, 0.2, 0, PACT);
  beacon(g, 0.5, 1.06, -1.05);
  smoke(g, 0.72, 0.78, 0.8, 4, 0.5); smoke(g, -0.72, 0.78, 0.8, 4, -0.5);
  g.mat(MAT.METAL, DARK).cyl(0.62, 1.12, -0.7, 0.05, 0.035, 0.16, 'y', 7); rod(g, [0.62, 1.2, -0.7], [0.66, 2.5, -1.0], 0.014, 4, false, 0.006);
  // slab armour bolted on the outer cheek, vents on the back wall
  g.mat(MAT.PAINT, PACT_LT).box(1.0, 0.36, 0.72, 0.07, 0.5, 0.86, { taper: [1, 0.55], shear: [-0.03, -0.2] }).mat(MAT.METAL, 0x1d1d1d).box(0, 0.36, -1.56, 1.1, 0.42, 0.04).mat(MAT.PAINT, PACT_LT); for (let i = 0; i < 4; i++) g.box(0, 0.2 + i * 0.11, -1.59, 1.1, 0.04, 0.05, { rx: -0.4 });
  g.pop();
  chevron(g, 1.645, 1.99, 1.18, 0, Math.PI / 2, 0.36, -1);

  // glacis: chevron, driver's hatch with scopes, bolted applique
  g.push(0, 1.612, 2.33, -1.33, 0, -Math.PI / 2); chevron(g, 0, 0, 0, 0, 0, 0.62); g.pop();
  g.push(-0.95, 1.52, 2.7, 0.241, 0, 0).mat(MAT.PAINT, PACT_LT).box(0, 0.04, 0, 0.62, 0.07, 0.56, { bevel: 0.02 }); scope(g, -0.15, 0.1, 0.34, 0, PACT); scope(g, 0.15, 0.1, 0.34, 0, PACT); g.pop();
  g.push(0.95, 1.52, 2.7, 0.241, 0, 0).mat(MAT.PAINT, PACT_LT).box(0, 0.03, 0, 0.9, 0.05, 0.7, { bevel: 0.015 }).pop();

  // slewing crane on the right-hand side: ring, post, luffing boom stowed over the stern
  const cx = -1.12, cz = 0.95;
  g.mat(MAT.METAL, STEEL).cyl(cx, 1.78, cz, 0.46, 0.46, 0.12, 'y', 16);
  g.mat(MAT.PAINT, PACT_DK).cyl(cx, 1.92, cz, 0.42, 0.36, 0.2, 'y', 12).box(cx, 2.42, cz, 0.5, 0.92, 0.56, { bevel: 0.05, taper: [0.85, 0.8] });
  const head: V = [cx, 2.88, cz + 0.08], elbow: V = [cx, 3.2, -1.95], tip: V = [cx, 3.45, -4.1];
  g.mat(MAT.PAINT, PACT_DK); for (const s of [-1, 1]) g.profile([[cz - 0.24, 2.6], [cz + 0.28, 2.6], [cz + 0.24, 3.06], [cz - 0.08, 3.06]], cx + s * 0.23, 0.07);
  g.mat(MAT.METAL, 0x7c7e80).cyl(head[0], head[1], head[2], 0.09, 0.09, 0.6, 'x', 8);
  g.mat(MAT.PAINT, PACT_LT); beam(g, head, elbow, 0.36, 0.42, 0.05);
  g.mat(MAT.PAINT, PACT); beam(g, [cx, 3.09, -1.0], [cx, 3.39, -3.55], 0.27, 0.31, 0.035);
  g.mat(MAT.PAINT, PACT_LT); beam(g, [cx, 3.36, -3.3], tip, 0.19, 0.22, 0.02);
  g.mat(MAT.FLAT, ORANGE); beam(g, [cx, 3.19, -1.9], [cx, 3.205, -2.02], 0.39, 0.45); beam(g, [cx, 3.385, -3.5], [cx, 3.397, -3.6], 0.3, 0.34);
  // luffing ram, counterweight winch, hoist rope, head sheaves
  g.mat(MAT.PAINT, PACT_DK); rod(g, [cx, 2.08, cz - 0.42], [cx, 2.55, -0.28], 0.095, 9, true); g.mat(MAT.METAL, 0xa9abac); rod(g, [cx, 2.55, -0.28], [cx, 2.92, -0.93], 0.055, 8);
  g.mat(MAT.PAINT, PACT_DK).box(cx, 2.55, cz + 0.42, 0.62, 0.52, 0.36, { bevel: 0.05 }).mat(MAT.METAL, 0x37352f).cyl(cx, 2.98, cz + 0.42, 0.17, 0.17, 0.42, 'x', 10).mat(MAT.METAL, STEEL).cyl(cx - 0.23, 2.98, cz + 0.42, 0.23, 0.23, 0.05, 'x', 10).cyl(cx + 0.23, 2.98, cz + 0.42, 0.23, 0.23, 0.05, 'x', 10);
  g.mat(MAT.PAINT, PACT_DK).box(cx - 0.13, 3.46, -4.16, 0.05, 0.34, 0.34).box(cx + 0.13, 3.46, -4.16, 0.05, 0.34, 0.34).mat(MAT.METAL, 0x6d6b62).cyl(cx, 3.5, -4.2, 0.16, 0.16, 0.16, 'x', 10);
  g.mat(MAT.METAL, 0x1f1f1f); rope(g, [[cx, 3.14, cz + 0.4], [cx, 3.45, -1.8], [cx, 3.66, -4.18], [cx, 3.5, -4.36], [cx, 2.92, -4.36]], 0.022);
  hookBlock(g, cx, 3.0, -4.36, 0.9);

  // working deck: recovered powerpack in a cradle, winch, tool lockers
  g.push(0.62, 1.74, -2.02);
  g.mat(MAT.METAL, 0x35363a); for (const z of [-0.5, 0.5]) g.box(0, 0.06, z, 1.4, 0.12, 0.12);
  g.mat(MAT.FLAT, 0x57646a).box(0, 0.36, 0, 0.66, 0.46, 1.12, { bevel: 0.05 });
  g.mat(MAT.METAL, 0x3e4042); for (const s of [-1, 1]) { g.box(s * 0.33, 0.6, 0, 0.3, 0.24, 1.0, { rz: s * -0.6 }); rod(g, [s * 0.5, 0.76, -0.45], [s * 0.5, 0.76, 0.5], 0.055, 6, true); }
  g.mat(MAT.METAL, 0x6d6c66).cyl(0, 0.38, 0.62, 0.24, 0.2, 0.16, 'z', 10).cyl(0, 0.38, -0.64, 0.16, 0.16, 0.2, 'z', 8);
  g.mat(MAT.FLAT, 0xb5742a); for (const s of [-1, 1]) rope(g, [[s * 0.62, 0.1, -0.5], [s * 0.42, 0.72, -0.3], [s * 0.42, 0.74, 0.3], [s * 0.62, 0.1, 0.5]], 0.025);
  g.pop();
  g.mat(MAT.PAINT, PACT_DK).box(-1.2, 1.94, -1.75, 0.68, 0.4, 1.5, { bevel: 0.04 }).box(-1.0, 1.9, -3.1, 0.6, 0.32, 0.85, { bevel: 0.04 });
  g.mat(MAT.METAL, STEEL); for (const z of [-2.2, -1.3]) g.box(-1.55, 1.98, z, 0.03, 0.09, 0.08);
  grille(g, 0.05, 1.755, -3.2, 1.5, 0.62, 5, PACT_LT);
  g.mat(MAT.FABRIC, 0x4a4d4e).cyl(1.12, 1.88, -3.2, 0.15, 0.15, 0.8, 'z', 8);
  // tow bars in clips on the left flank, wire rope on the right
  g.mat(MAT.FLAT, 0x8a8b88); rod(g, [1.83, 1.42, -1.98], [1.83, 1.42, 1.7], 0.05, 7, true); rod(g, [1.83, 1.55, -1.98], [1.83, 1.44, 1.7], 0.04, 6);
  g.mat(MAT.METAL, STEEL).cyl(1.83, 1.43, 1.78, 0.11, 0.11, 0.08, 'x', 9); for (const z of [-1.6, -0.2, 1.2]) g.box(1.8, 1.47, z, 0.14, 0.24, 0.06);
  g.mat(MAT.METAL, 0x2b2a26); rope(g, [[-1.8, 1.5, 1.95], [-1.83, 1.4, 1.1], [-1.83, 1.44, 0], [-1.83, 1.4, -1.0], [-1.79, 1.5, -1.95]], 0.032, 5);
  g.mat(MAT.METAL, STEEL); for (const z of [1.85, 0, -1.85]) g.box(-1.79, 1.45, z, 0.1, 0.12, 0.07);
  chevron(g, -1.872, 1.03, 1.35, 0, -Math.PI / 2, 0.24, 1); chevron(g, 1.872, 1.03, 1.35, 0, Math.PI / 2, 0.24, -1);

  // stern anchor spade, folded up, with ripper teeth
  g.mat(MAT.PAINT, PACT_LT).profile([[-4.02, 0.6], [-4.1, 0.6], [-4.2, 1.0], [-4.1, 1.52], [-4.0, 1.52], [-4.08, 1.0]], 0, 2.7);
  g.mat(MAT.METAL, 0x77746a); for (let i = 0; i < 6; i++) g.box(-1.15 + i * 0.46, 1.6, -4.05, 0.2, 0.26, 0.07, { taper: [0.45, 0.6] });
  g.mirror(() => { g.mat(MAT.PAINT, PACT_DK); beam(g, [0.8, 0.72, -3.4], [0.8, 0.8, -4.12], 0.16, 0.2); g.mat(MAT.LIGHT, TAIL).box(1.36, 1.46, -3.94, 0.18, 0.08, 0.04).mat(MAT.LIGHT, AMBER).box(1.36, 1.34, -3.94, 0.18, 0.06, 0.04); });
  g.push(0, 1.27, -4.165, 0.19, Math.PI, Math.PI / 2); chevron(g, 0, 0, 0, 0, 0, 0.4); g.pop();
  // crane stabiliser jack, spare fan blades, rope and cans
  g.mat(MAT.PAINT, PACT_DK).box(-1.66, 1.62, 1.75, 0.3, 0.3, 0.24, { bevel: 0.03 }).cyl(-1.78, 1.72, 1.75, 0.1, 0.1, 0.62, 'y', 10).mat(MAT.METAL, 0xa9abac).cyl(-1.78, 1.37, 1.75, 0.06, 0.06, 0.12, 'y', 8).mat(MAT.METAL, STEEL).cyl(-1.78, 1.3, 1.75, 0.11, 0.09, 0.05, 'y', 8);
  g.push(0.95, 1.52, 2.7, 0.241, 0, 0).mat(MAT.METAL, 0x6f7376); for (let i = 0; i < 5; i++) g.box(-0.32 + i * 0.16, 0.1, 0, 0.12, 0.025, 0.6, { rz: 0.35 }); g.pop();
  g.mat(MAT.METAL, 0x2b2a26); coil(g, -0.47, 1.79, -1.5, 0.3); coil(g, -0.47, 1.86, -1.5, 0.27);
  g.mat(MAT.PAINT, PACT_DK); for (const z of [-1.35, -1.14]) g.box(1.42, 1.97, z - 0.05, 0.36, 0.46, 0.17, { bevel: 0.03 });
  // exhaust box on the left rear flank
  g.mat(MAT.METAL, 0x34322f).box(1.4, 1.64, -3.84, 0.34, 0.2, 0.3).mat(MAT.METAL, 0x141414).box(1.4, 1.64, -3.995, 0.26, 0.12, 0.02);

  // low remote weapon station
  const t = new Geo().mat(MAT.PAINT, PACT_DK).cyl(0, 0.06, 0, 0.36, 0.32, 0.12, 'y', 8).box(0, 0.22, -0.05, 0.3, 0.24, 0.42, { taper: [0.8, 0.7] });
  t.mat(MAT.PAINT, PACT).box(-0.24, 0.34, 0, 0.1, 0.34, 0.5, { bevel: 0.03 }).box(0.36, 0.34, 0, 0.1, 0.34, 0.5, { bevel: 0.03 });
  t.mat(MAT.PAINT, PACT_DK).box(-0.4, 0.42, 0.06, 0.22, 0.24, 0.3, { bevel: 0.03 }).mat(MAT.GLASS, 0x1b2930).box(-0.4, 0.43, 0.21, 0.14, 0.12, 0.03);
  const gun = new Geo(); const mz = fifty(gun, 0.95, 0.5, PACT_DK);
  return {
    parts: [{ name: 'hull', geo: g }, { name: 'turret', geo: t, pivot: [0.95, 2.78, 0.25] }, { name: 'gun', geo: gun, pivot: [0, 0.38, 0.1], parent: 'turret' }],
    muzzles: [{ part: 'gun', at: [0, 0.015, mz] }], exhaust: [1.45, 1.52, -4.05],
  };
}

export const models: Record<string, (r: () => number) => Model> = { hercules, hercules_e: tractor };
