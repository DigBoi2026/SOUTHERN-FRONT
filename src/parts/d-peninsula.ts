// The Peninsula, second pass. The town in the last week of the holidays: beach boxes, moorings, a full camping
// ground, bins out for Tuesday, a memorial facing the water. Few kinds of object, repeated where they would really be.
// This map is mirrored about the main street (z -> 640 - z), so ground and cover here are mirrored the same way.
import { N, SIZE, cellAt, dist, smooth, type Rng } from '../sim/core';
import { S, type MapData } from '../sim/maps';
import { extent } from '../sim/nav';
import { Geo, MAT, type Model } from '../render/kit';

// ------------------------------------------------------------------------------------------------ models
const WHITE = 0xeceae2, GALV = 0x9aa0a0, STEEL = 0x5b5f60, DARK = 0x26282a, TIMBER = 0x85735c, GRANITE = 0xb4aca0, RED = 0xc23a2c, YELLOW = 0xe9b824, NAVY = 0x23384f;
const one = (geo: Geo): Model => ({ parts: [{ name: 'hull', geo }] });

/** Block capitals five rows high, one row of bits per line; three wide, except the two letters that need more. */
const FONT: Record<string, number[]> = {
  A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [7, 4, 4, 4, 7], E: [7, 4, 6, 4, 7], F: [7, 4, 6, 4, 4], I: [7, 2, 2, 2, 7], K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7],
  M: [17, 27, 21, 17, 17], N: [9, 13, 11, 9, 9], O: [7, 5, 5, 5, 7], R: [6, 5, 6, 5, 5], S: [7, 4, 7, 1, 7], T: [7, 2, 2, 2, 2], Y: [5, 5, 2, 2, 2], ' ': [0, 0, 0, 0, 0],
};
/** Centred text facing +Z. px = size of one block in metres. */
function text(g: Geo, s: string, cx: number, cy: number, z: number, px: number) {
  const wide = (ch: string) => ch === 'M' ? 5 : ch === 'N' ? 4 : 3, total = [...s].reduce((n, ch) => n + wide(ch) + 1, -1), y0 = cy + 2.5 * px;
  let x = cx - total * px / 2;
  for (const ch of s) {
    const w = wide(ch), on = (bits: number, c: number) => c < w && (bits >> (w - 1 - c)) & 1;
    FONT[ch].forEach((bits, row) => {
      for (let c = 0; c < w; c++) {
        if (!on(bits, c)) continue;
        let e = c + 1; while (on(bits, e)) e++;
        const l = x + c * px, q = x + e * px, t = y0 - row * px, b = t - px;
        g.quad([l, b, z], [q, b, z], [q, t, z], [l, t, z]); c = e;
      }
    });
    x += (w + 1) * px;
  }
}
/** The same lettering front and back. */
const twoSided = (g: Geo, f: () => void) => { f(); g.push(0, 0, 0, 0, Math.PI); f(); g.pop(); };

/** Beach box: 2.4 m wide, doors to the water, up on stumps because the sand moves. */
function box(g: Geo, wall: number, trim: number, stripe: boolean) {
  g.mat(MAT.FLAT, TIMBER); for (const x of [-1, 1]) for (const z of [-1.3, 0, 1.3]) g.box(x, 0, z, 0.16, 1.1, 0.16);
  g.box(0, 0.56, 0.35, 2.5, 0.1, 3.9);                                                       // floor runs out as a small deck
  g.box(0, 0.26, 2.45, 1.1, 0.08, 0.3).box(0, -0.06, 2.75, 1.1, 0.08, 0.3);                                                       // steps down to the sand
  g.mat(MAT.WEATHERBOARD, wall).push(0, 0, 0, 0, Math.PI / 2).profile([[-1.2, 0.6], [1.2, 0.6], [1.2, 2.5], [0, 3.15], [-1.2, 2.5]], 0, 3).pop();
  if (stripe) { g.mat(MAT.FLAT, trim); for (const x of [-1.02, 1.02]) g.box(x, 1.55, 1.505, 0.3, 1.86, 0.02); }
  g.mat(MAT.FLAT, trim).box(-0.36, 1.5, 1.52, 0.68, 1.75, 0.05).box(0.36, 1.5, 1.52, 0.68, 1.75, 0.05);
  g.mat(MAT.FLAT, DARK).box(0, 1.5, 1.56, 0.12, 0.05, 0.03);                                 // hasp and padlock
  g.mat(MAT.CORRUGATED, 0xc9ccc8); for (const s of [-1, 1]) g.box(s * 0.66, 2.86, 0.05, 1.5, 0.06, 3.4, { rz: -s * 0.496 });
}
/** Three neighbours who did not agree on a colour. */
const boxes = (list: [number, number, boolean][]) => (): Model => {
  const g = new Geo();
  list.forEach(([w, t, s], i) => { g.push((i - 1) * 3.5, 0, [0.15, -0.2, 0.05][i], 0, [0.02, -0.025, 0][i]); box(g, w, t, s); g.pop(); });
  return one(g);
};

/** A lofted open hull along Z: length, beam and depth in metres, keel at y = 0. */
function hull(g: Geo, L: number, B: number, D: number, outside: number, inside: number) {
  const st: [number, number, number][] = [[-0.5, 0.86, 0], [-0.1, 1, 0], [0.25, 0.8, 0.02], [0.42, 0.42, 0.1], [0.5, 0.03, 0.24]];
  type V = [number, number, number];
  const P = (i: number, s: number): V[] => { const [t, w, r] = st[i]; return [[0, r * D, t * L], [s * w * B * 0.34, r * D + D * 0.12, t * L], [s * w * B * 0.5, D * (1 + r * 0.8), t * L * 1.03]]; };
  for (let i = 0; i < st.length - 1; i++) for (const s of [-1, 1]) { const a = P(i, s), b = P(i + 1, s); for (let k = 0; k < 2; k++) {
    g.mat(MAT.FLAT, outside); s > 0 ? g.quad(a[k], a[k + 1], b[k + 1], b[k]) : g.quad(a[k], b[k], b[k + 1], a[k + 1]);
    g.mat(MAT.FLAT, inside); s > 0 ? g.quad(a[k], b[k], b[k + 1], a[k + 1]) : g.quad(a[k], a[k + 1], b[k + 1], b[k]);
  } }
  const a = P(0, -1), b = P(0, 1); g.mat(MAT.FLAT, outside);
  g.quad(a[0], a[1], b[1], b[0]).quad(a[1], a[2], b[2], b[1]).quad(b[0], b[1], a[1], a[0]).quad(b[1], b[2], a[2], a[1]);
}
/** Aluminium dinghy pulled up above the tide line. */
function tinny(): Model {
  const g = new Geo();
  g.push(0, 0.05, 0, 0, 0, 0.12); hull(g, 3.8, 1.55, 0.62, 0xaab1b2, 0x8b9293);
  g.mat(MAT.METAL, GALV).box(0, 0.42, -0.5, 1.3, 0.04, 0.28).box(0, 0.42, 0.65, 1.1, 0.04, 0.28);
  g.mat(MAT.FLAT, DARK).box(0, 0.88, -2.02, 0.3, 0.38, 0.36, { bevel: 0.05 }).box(0, 0.42, -2.04, 0.1, 0.7, 0.12);   // outboard
  g.mat(MAT.FLAT, RED).box(0.3, 0.32, -1.1, 0.34, 0.26, 0.24).pop();                         // fuel tote
  return one(g);
}
/** Small keelboat on a mooring, sail under its cover. The hull sits through the water, so it is drawn from the waterline up. */
function yacht(): Model {
  const g = new Geo();
  g.push(0, -0.35, 0); hull(g, 7.4, 2.4, 1.15, WHITE, WHITE); g.pop();
  g.mat(MAT.FLAT, 0xd8d2c0).box(0, 0.74, -0.35, 1.9, 0.05, 6.2, { taper: [0.98, 0.98] }).box(0, 0.76, 2.85, 0.75, 0.05, 1);
  g.mat(MAT.FLAT, WHITE).box(0, 1.02, 0.5, 1.35, 0.52, 2.6, { taper: [0.8, 0.8] });
  g.mat(MAT.FLAT, DARK); g.mirror(() => g.box(0.63, 1.04, 0.5, 0.05, 0.16, 1.5, { rz: 0.25 }));
  g.mat(MAT.METAL, 0xc4c8c8).cyl(0, 5, 0.7, 0.06, 0.045, 8.4, 'y', 6).box(0, 6.2, 0.7, 1.5, 0.05, 0.06);
  g.mat(MAT.FABRIC, NAVY).cyl(0, 1.85, -1.1, 0.14, 0.17, 3.3, 'z', 6);
  g.mat(MAT.METAL, STEEL).box(0, 5, 2.15, 0.025, 8.7, 0.025, { rx: -0.33 }).box(0, 5, -1.25, 0.025, 9, 0.025, { rx: 0.42 });   // stays
  g.mat(MAT.FLAT, 0xe8772e).sphere(0.5, 0.1, 4.7, 0.3, 0.3, 0.3, 8, 5);                          // mooring buoy
  return one(g);
}
/** Patrol tower with the flags planted either side. */
function patrol(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, WHITE); for (const x of [-0.9, 0.9]) for (const z of [-0.9, 0.9]) g.box(x, 1.2, z, 0.12, 2.6, 0.12, { rz: x * 0.05 });
  g.box(0, 2.5, 0, 2.2, 0.12, 2.2);
  g.mat(MAT.FLAT, YELLOW).box(0, 3, -1, 2.1, 0.95, 0.08).box(-1, 3, 0, 0.08, 0.95, 2.1).box(1, 3, 0, 0.08, 0.95, 2.1).box(0, 2.85, 1.03, 2.1, 0.6, 0.06);
  g.mat(MAT.FLAT, WHITE); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x, 3.65, z, 0.07, 2.2, 0.07);
  g.mat(MAT.FLAT, RED).box(0, 4.78, 0, 2.7, 0.1, 2.7);
  g.mat(MAT.FLAT, TIMBER); for (const x of [-0.28, 0.28]) g.box(x, 1.2, -1.35, 0.07, 2.7, 0.09, { rx: 0.22 }); for (let i = 0; i < 6; i++) g.box(0, 0.35 + i * 0.4, -1.55 + i * 0.09, 0.56, 0.05, 0.08);
  for (const s of [-1, 1]) {                                                              // red over yellow
    g.mat(MAT.FLAT, WHITE).cyl(s * 9, 1.5, 1, 0.03, 0.03, 3.2, 'y', 5);
    g.mat(MAT.FABRIC, RED).box(s * 9 + 0.46, 2.82, 1, 0.9, 0.36, 0.025).mat(MAT.FABRIC, YELLOW).box(s * 9 + 0.46, 2.46, 1, 0.9, 0.36, 0.025);
  }
  return one(g);
}
/** Granite obelisk on three steps, names on bronze, wreaths from the last service, two bare flagpoles. */
function memorial(): Model {
  const g = new Geo();
  g.push(0, 0.2, 0).mat(MAT.CONCRETE, 0xc9c3b6).box(0, -0.25, 0, 9, 0.7, 9);                                    // deep edge, the block slopes
  g.mat(MAT.CONCRETE, GRANITE).box(0, 0.2, 0, 4.4, 0.3, 4.4).box(0, 0.48, 0, 3.4, 0.28, 3.4).box(0, 0.76, 0, 2.5, 0.28, 2.5);
  g.box(0, 1.65, 0, 1.6, 1.5, 1.6, { taper: [0.92, 0.92], bevel: 0.04 }).box(0, 2.48, 0, 1.75, 0.18, 1.75);
  g.box(0, 5, 0, 1.1, 4.9, 1.1, { taper: [0.66, 0.66] }).box(0, 7.68, 0, 0.72, 0.48, 0.72, { taper: [0.03, 0.03] });
  for (let i = 0; i < 4; i++) {
    g.push(0, 0, 0, 0, i * Math.PI / 2).mat(MAT.METAL, 0x6a5236).box(0, 1.68, 0.79, 1.05, 0.9, 0.05, { rx: -0.04 });
    g.mat(MAT.FLAT, 0xc9a765); for (let k = 0; k < 6; k++) g.box(0, 1.98 - k * 0.12, 0.822 - k * -0.005, k ? 0.78 - (k % 3) * 0.1 : 0.46, 0.035, 0.012);
    g.pop();
  }
  const wreath = (x: number, z: number) => { for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; g.mat(MAT.FLAT, k % 3 ? 0x3f5a35 : RED).box(x + Math.cos(a) * 0.26, 1.24 + Math.sin(a) * 0.25, z - Math.sin(a) * 0.09, 0.17, 0.15, 0.08, { rz: a }); } };
  wreath(-0.42, 1.02); wreath(0.42, 1.02);
  for (const s of [-1, 1]) {
    g.mat(MAT.METAL, WHITE).cyl(s * 3.6, 4, -3.4, 0.06, 0.035, 8, 'y', 7).sphere(s * 3.6, 8.05, -3.4, 0.09, 0.09, 0.09, 6, 4);
    g.mat(MAT.CONCRETE, 0xb9b3a6).box(s * 3.5, 0.3, 1.2, 0.45, 0.5, 2).mat(MAT.FLAT, TIMBER).box(s * 3.5, 0.6, 1.2, 0.5, 0.08, 2.1);   // seats
  }
  g.pop(); return one(g);
}
/** Golf pin. */
function pin(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, WHITE).cyl(0, 1.25, 0, 0.025, 0.02, 2.5, 'y', 5).mat(MAT.FLAT, DARK).cyl(0, 0.03, 0, 0.1, 0.1, 0.02, 'y', 8);
  g.mat(MAT.FABRIC, RED).box(0.36, 2.26, 0, 0.7, 0.44, 0.025, { taper: [1, 1], rz: -0.05 });
  return one(g);
}
/** Two-seat golf cart with a bag on the back. */
function buggy(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, WHITE).box(0, 0.42, 0, 1.15, 0.22, 2.3, { bevel: 0.05 }).box(0, 0.7, 0.92, 1.1, 0.42, 0.5, { taper: [0.92, 0.6], bevel: 0.05 }).box(0, 0.64, -0.55, 1.1, 0.3, 0.75);
  g.mat(MAT.FABRIC, 0xb9a688).box(0, 0.84, -0.4, 1, 0.12, 0.55).box(0, 1.1, -0.7, 1, 0.42, 0.1, { rx: -0.15 });
  g.mat(MAT.METAL, STEEL); for (const x of [-0.5, 0.5]) for (const z of [-0.85, 0.72]) g.box(x, 1.32, z, 0.04, 1.2, 0.04);
  g.box(-0.25, 0.98, 0.52, 0.32, 0.32, 0.03, { rx: -0.7 });
  g.mat(MAT.FLAT, WHITE).box(0, 1.94, -0.06, 1.25, 0.07, 1.9, { bevel: 0.03 });
  for (const x of [-0.52, 0.52]) for (const z of [-0.75, 0.78]) g.wheel(x, 0.23, z, 0.23, 0.18, 0xd0d0ca);
  g.mat(MAT.FABRIC, 0x2f5a46).cyl(0.22, 0.98, -1.08, 0.13, 0.15, 0.9, 'y', 7); g.mat(MAT.METAL, GALV); for (let i = 0; i < 3; i++) g.box(0.15 + i * 0.07, 1.5, -1.08, 0.02, 0.24, 0.06);
  return one(g);
}
/** Town entry sign, the kind the council re-lays every ten years. */
function entry(): Model {
  const g = new Geo();
  g.mat(MAT.BLUESTONE, 0x77736c).box(0, 0.35, 0, 6, 0.7, 0.8);
  g.mat(MAT.FLAT, TIMBER); for (const x of [-2.6, 2.6]) g.box(x, 1.5, -0.05, 0.24, 2.6, 0.24);
  g.mat(MAT.SIGN, NAVY).box(0, 1.7, 0, 5.4, 1.5, 0.12);
  g.mat(MAT.SIGN, 0x6fa3b0).box(0, 1.08, 0.065, 5.4, 0.12, 0.02).mat(MAT.SIGN, 0xe0c188).box(0, 1, 0.065, 5.4, 0.06, 0.02);
  g.mat(MAT.SIGN, WHITE); text(g, 'TEA TREE BAY', 0, 1.88, 0.068, 0.1); text(g, 'TAKE IT EASY', 0, 1.38, 0.068, 0.05);
  return one(g);
}
/** Agent's board on a front lawn. */
function forsale(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, WHITE); for (const x of [-0.85, 0.85]) g.box(x, 1.05, 0, 0.08, 2.1, 0.08);
  g.mat(MAT.SIGN, WHITE).box(0, 1.45, 0, 1.8, 1.25, 0.05);
  twoSided(g, () => { g.mat(MAT.SIGN, RED).quad([-0.9, 1.6, 0.03], [0.9, 1.6, 0.03], [0.9, 2.07, 0.03], [-0.9, 2.07, 0.03]); g.mat(MAT.SIGN, WHITE); text(g, 'FOR SALE', 0, 1.84, 0.034, 0.05); g.mat(MAT.SIGN, 0x8fa3a8).quad([-0.8, 0.92, 0.03], [0.05, 0.92, 0.03], [0.05, 1.5, 0.03], [-0.8, 1.5, 0.03]); g.mat(MAT.SIGN, 0x6b6e70); for (let i = 0; i < 4; i++) g.quad([0.18, 1.38 - i * 0.13, 0.03], [0.8 - (i % 2) * 0.2, 1.38 - i * 0.13, 0.03], [0.8 - (i % 2) * 0.2, 1.43 - i * 0.13, 0.03], [0.18, 1.43 - i * 0.13, 0.03]); });
  return one(g);
}
/** Street blade. Only ever placed on the main street, so the name is always right. */
function blade(): Model {
  const g = new Geo();
  g.mat(MAT.METAL, GALV).cyl(0, 1.45, 0, 0.035, 0.035, 2.9, 'y', 6);
  g.mat(MAT.SIGN, WHITE).box(0.62, 2.72, 0, 1.2, 0.26, 0.03);
  g.push(0.62, 2.72, 0).mat(MAT.SIGN, DARK); twoSided(g, () => text(g, 'MAIN ST', 0, 0, 0.018, 0.034)); g.pop();
  return one(g);
}
/** Canvas dome with a fly and a pair of chairs. */
function tent(r: () => number): Model {
  const g = new Geo(), c = r() < 0.5 ? 0x5f7f86 : 0x6d7f52;
  g.mat(MAT.FABRIC, c).push(0, 0, 0, 0, Math.PI / 2).profile([[-1.6, 0], [1.6, 0], [1.25, 1.2], [0.6, 1.75], [-0.6, 1.75], [-1.25, 1.2]], 0, 3).pop();
  g.mat(MAT.FABRIC, 0xd5cdb6).box(0, 1.98, 2.3, 3, 0.05, 2, { rx: 0.06 }).mat(MAT.FABRIC, 0x2e3230).box(0, 0.8, 1.51, 1, 1.5, 0.02);
  g.mat(MAT.METAL, GALV); for (const x of [-1.42, 1.42]) g.box(x, 0.96, 3.2, 0.04, 1.95, 0.04);
  for (const x of [-0.75, 0.7]) { g.mat(MAT.FABRIC, NAVY).box(x, 0.42, 3, 0.5, 0.05, 0.45).box(x, 0.72, 2.8, 0.5, 0.55, 0.05, { rx: -0.2 }); g.mat(MAT.METAL, STEEL); for (const s of [-0.23, 0.23]) g.box(x + s, 0.21, 3, 0.03, 0.42, 0.4); }
  g.mat(MAT.FLAT, 0x3b6ea5).box(1.7, 0.2, 2.2, 0.6, 0.38, 0.38).mat(MAT.FLAT, WHITE).box(1.7, 0.42, 2.2, 0.62, 0.06, 0.4);           // esky
  return one(g);
}
/** Milk bar frontage added to the side wall of the corner shop: awning, ice freezer, paper rack, a table. The wall is at z = 0. */
function milkbar(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, 0x2f6f7a).box(0, 2.95, 1.05, 7.6, 0.1, 2.2, { rx: 0.1 });
  for (let i = 0; i < 9; i++) g.mat(MAT.FLAT, i % 2 ? WHITE : 0x2f6f7a).box(-3.36 + i * 0.84, 2.68, 2.13, 0.84, 0.34, 0.04);
  g.mat(MAT.METAL, WHITE); for (const x of [-3.6, 3.6]) g.box(x, 1.35, 2.05, 0.07, 2.7, 0.07);
  g.mat(MAT.SIGN, WHITE).box(0, 3.85, 0.12, 6, 1.1, 0.12); g.mat(MAT.SIGN, RED); text(g, 'MILK BAR', 0, 3.85, 0.19, 0.16);
  g.mat(MAT.FLAT, 0xdfe6e6).box(-2.6, 0.95, 0.5, 1.5, 1.8, 0.8, { bevel: 0.04 }).mat(MAT.SIGN, 0x2f7fb0).box(-2.6, 1.62, 0.91, 1.4, 0.34, 0.02); g.mat(MAT.SIGN, WHITE); text(g, 'ICE', -2.6, 1.62, 0.925, 0.05);
  g.mat(MAT.METAL, STEEL).box(-1.1, 0.5, 0.35, 0.8, 0.95, 0.4).mat(MAT.FLAT, WHITE).box(-1.1, 0.62, 0.57, 0.62, 0.5, 0.03);
  g.mat(MAT.FLAT, TIMBER).box(2.2, 0.72, 1.1, 1.6, 0.06, 0.75).box(2.2, 0.42, 1.75, 1.6, 0.05, 0.28).box(2.2, 0.42, 0.45, 1.6, 0.05, 0.28); for (const x of [1.6, 2.8]) g.box(x, 0.36, 1.1, 0.08, 0.7, 1.2, { taper: [1, 0.5] });
  g.mat(MAT.SIGN, YELLOW); for (const s of [-1, 1]) g.box(0.6, 0.5, 2.6 + s * 0.17, 0.6, 1, 0.03, { rx: -s * 0.3 });                // A-frame on the footpath
  return one(g);
}

export const budget = 1500;
export const models: Record<string, (r: () => number) => Model> = {
  peninsula_boxes1: boxes([[0xb8493c, WHITE, false], [WHITE, 0x35706a, true], [0x4f86a3, 0xf0d77c, false]]),
  peninsula_boxes2: boxes([[0xe3c15a, 0x2f5f86, false], [0x6f9a86, WHITE, false], [WHITE, 0xb8493c, true]]),
  peninsula_tinny: tinny, peninsula_yacht: yacht, peninsula_patrol: patrol, peninsula_memorial: memorial, peninsula_pin: pin, peninsula_buggy: buggy,
  peninsula_entry: entry, peninsula_forsale: forsale, peninsula_blade: blade, peninsula_tent: tent, peninsula_milkbar: milkbar,
};

// ------------------------------------------------------------------------------------------------ dressing
const C = SIZE / 2, WEST = -Math.PI / 2, EAST = Math.PI / 2;
/** Waterline, as in the map's own maker. */
const shore = (z: number) => { const a = Math.abs(z - C) / C; return 84 - 70 * smooth(0.48, 1.02, a) + Math.sin(a * 19) * 2.6 + Math.sin(z / 13) * 0.9; };

export function dress(m: MapData, r: Rng): void {
  const surf = (x: number, z: number) => m.surf[cellAt(x, z)];
  const inHouse = (x: number, z: number, pad: number) => m.buildings.some(b => { const [w, d] = extent(b); return Math.abs(x - b.x) < w / 2 + pad && Math.abs(z - b.z) < d / 2 + pad; });
  const inCircle = (x: number, z: number, pad: number) => m.points.some(p => p.circles.some(c => dist(x, z, c.x, c.z) < c.r + pad));
  /** Put something down only where a person could have: off the road, clear of walls, trunks and other things. */
  const put = (k: string, x: number, z: number, a: number, pad = 1.5): boolean => {
    const s = surf(x, z);
    if (m.props.length >= 260) return false;                                                  // the engine's limit for one map
    if (s === S.ASPHALT || inHouse(x, z, pad * 0.6) || m.trees.some(t => dist(t.x, t.z, x, z) < pad) || m.props.some(p => dist(p.x, p.z, x, z) < pad)) return false;
    m.props.push({ k, x, z, r: a, s: 1 }); return true;
  };
  const both = (f: (z: (v: number) => number) => void) => { f(v => v); f(v => SIZE - v); };
  /** Repaint grass only, on both sides alike. */
  const wear = (s: number, test: (x: number, z: number) => boolean) => { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) * SIZE / N, z = (j + 0.5) * SIZE / N; if (m.surf[j * N + i] === S.GRASS && test(x, Math.min(z, SIZE - z))) m.surf[j * N + i] = s; } };
  /** A clipped or wind-bent bush on both sides: the same cover for each team. */
  const bush = (x: number, z: number, s: number) => {
    const ok = (q: number) => { const g = surf(x, q); return (g === S.GRASS || g === S.DIRT) && !inHouse(x, q, 1.5) && !inCircle(x, q, 2); };
    if (!ok(z) || !ok(SIZE - z)) return;
    for (const q of [z, SIZE - z]) { m.trees.push({ x, z: q, k: 4, s, r: r.range(0, 6.28) }); const c = cellAt(x, q); m.treeD[c] = Math.min(1, m.treeD[c] + 0.3); }
  };

  // ---- ground: sandy tracks through the dune, a lane through the camping ground, the short cut into the vineyard
  wear(S.SAND, (x, z) => { const d = x - shore(z); return z > 130 && z < 280 && z % 46 < 7 && d > 18 && d < 62; });
  wear(S.DIRT, (x, z) => { const d = x - shore(z); return z > 100 && z < 182 && d > 45.5 && d < 50; });
  wear(S.DIRT, (x, z) => (Math.abs(x - 622) < 2.1 && z > 62 && z < 110) || (x > 610 && x < 624 && Math.abs(z - 62) < 2.1));
  // Somebody stopped using the gate: the end fence is down where the track goes through.
  m.fences = m.fences.flatMap(f => f.k === 'wire' && f.x0 === 616 && f.x1 === 616 ? [f.z0 < C ? { ...f, z1: 57 } : { ...f, z1: SIZE - 57 }, f.z0 < C ? { ...f, z0: 67 } : { ...f, z0: SIZE - 67 }] : [f]);

  // ---- hedges between camp sites, gorse beside the bunkers
  for (let i = 0; i < 6; i++) { const z = 113.5 + i * 11; for (let k = 0; k < 3; k++) bush(shore(z) + 51.5 + k * 1.9, z, 0.85); }
  for (const [x, z] of [[508, 136], [474, 232], [514, 268], [610, 202], [478, 192], [598, 130]]) for (let k = 0; k < 5; k++) bush(x + r.range(-3.5, 3.5), z + r.range(-3.5, 3.5), r.range(0.8, 1.1));

  both(f => {
    // ---- beach boxes, shoulder to shoulder at the back of the sand, with gaps where the tracks come out
    [152, 163.5, 175, 197, 208.5, 220].forEach((z, i) => put(`peninsula_boxes${1 + (i + (f(0) ? 1 : 0)) % 2}`, shore(z) + 16.5, f(z), Math.atan2(-1, (shore(z + 4) - shore(z - 4)) / 8 * (f(0) ? -1 : 1)), 2.4));   // square to the water
    // ---- boats: tinnies above the tide line, yachts swung to the same breeze
    for (const [z, d] of [[186, 8], [190.5, 9.4], [235, 8.6]]) put('peninsula_tinny', shore(z) + d, f(z + r.range(-1, 1)), EAST + r.range(-0.5, 0.5));
    for (const [x, z] of [[46, 268], [30, 246], [54, 228], [34, 206], [50, 184]]) m.props.push({ k: 'peninsula_yacht', x: x + r.range(-4, 4), z: f(z + r.range(-4, 4)), r: WEST + r.range(-0.12, 0.12), s: 1 });
    put('peninsula_patrol', shore(249) + 11, f(249), WEST);

    // ---- camping ground: tents on the dune side of the lane
    for (let i = 0; i < 5; i++) { const z = 108 + i * 15; for (const o of [0, 3, -3, 6]) if (put('peninsula_tent', shore(z + o) + 42.5, f(z + o), EAST + r.range(-0.2, 0.2), 1.7)) break; }

    // ---- golf: a pin in every green, a cart by the first hole and one at the clubhouse
    for (const [x, z] of [[530, 138], [612, 188], [494, 252], [605, 292]]) put('peninsula_pin', x + 2, f(z + 1), WEST, 0.5);
    for (const [x, z, a] of [[522, 146, 0.8], [480, 286, EAST]]) put('peninsula_buggy', x, f(z), a);

    // ---- street names on the main street corners
    for (const x of [237, 324, 425]) put('peninsula_blade', x, f(C - 8.4), 0, 0.6);
    put('peninsula_entry', 340, f(117), f(0) === 0 ? Math.PI : 0, 2);
  });

  // ---- one of each, on the corners you see from the pier
  put('peninsula_memorial', 169, 301, WEST, 0.5);
  put('peninsula_milkbar', 178.4, 337, WEST, 0);

  // ---- yards: picket fronts, a board on the lawn, a boat beside the house
  let boards = 0, boats = 0;
  m.buildings.forEach((b, i) => {
    if (b.kind !== 'house' && b.kind !== 'house2') return;
    const a = b.rot * EAST, fx = Math.sin(a), fz = Math.cos(a), at = (side: number, front: number): [number, number] => [b.x + fz * side + fx * front, b.z - fx * side + fz * front];
    if (i % 3 === 0) {                                                                       // open at the driveway end
      const [x0, z0] = at(-1.2, b.d / 2 + 5), [x1, z1] = at(b.w / 2 + 1, b.d / 2 + 5), [x2, z2] = at(b.w / 2 + 1, b.d / 2 - 1);
      if (surf(x0, z0) !== S.ASPHALT && surf(x1, z1) !== S.ASPHALT && !inHouse(x1, z1, 0.5) && !inHouse(x2, z2, 0.2)) m.fences.push({ k: 'picket', x0, z0, x1, z1 }, { k: 'picket', x0: x1, z0: z1, x1: x2, z1: z2 });
    } else if (i % 9 === 2 && boards < 4) { const [x, z] = at(0.5, b.d / 2 + 4.2); if (put('peninsula_forsale', x, z, a, 1.2)) boards++; }
    else if (i % 6 === 1 && boats < 4) { const [x, z] = at(b.w / 2 + 1.9, 0); if (put('peninsula_tinny', x, z, a, 1.4)) boats++; }
  });
  // ---- bin night on the north side street: kerbside until the prop limit runs out
  for (const b of m.buildings) if ((b.kind === 'house' || b.kind === 'house2') && Math.abs(Math.abs(b.z - 232) - 15.5) < 3) put('bin', b.x + 6.5, 232 + Math.sign(b.z - 232) * 6.6, b.z > 232 ? Math.PI : 0, 1);
}
