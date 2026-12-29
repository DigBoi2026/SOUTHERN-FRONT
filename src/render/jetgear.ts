// Lift gear of the Pact's jet-borne ground vehicles, the Volk tank and the Kolos IFV: four swivelling jet nozzles, one at each corner, where every
// other Pact vehicle has fans. The bells are parts of their own, so that they can swing; src/parts/x-jethover.ts swings them and draws what comes out.
import { Geo, MAT, type Model } from './kit';

type V3 = [number, number, number];
/** Where the four swivels sit on the left (+X) side, front then rear, the size of a bell's mouth, how far below the swivel it is, and the fixed tail pipes. */
export interface JetGear { front: V3; rear: V3; r: number; drop: number; pipes: V3[]; /** bore of a tail pipe */ pipe: number }
export const JETGEAR: Record<string, JetGear> = {
  abrams_e: { front: [2.36, 1.0, 2.5], rear: [2.36, 1.0, -2.9], r: 0.4, drop: 0.66, pipes: [], pipe: 0 },
  redback_e: { front: [2.34, 0.98, 2.42], rear: [2.34, 0.98, -3.02], r: 0.37, drop: 0.64, pipes: [[1.6, 1.62, -4.12], [-1.6, 1.62, -4.12]], pipe: 0.34 },
};
export const JET_PARTS = ['jetFL', 'jetFR', 'jetRL', 'jetRR'] as const;

/** Fans of everything else that hovers, on the left side: x, z. The dust comes from under these. */
export const FANS: Record<string, [number, number][]> = {
  m1a1_e: [[2.47, 2.55], [2.47, -2.95]], boxer_e: [[1.71, 2], [1.71, -2]], hawkei_e: [[1.59, 1.68], [1.67, -1.66]], nasams_e: [[1.61, 1.7], [1.67, -1.72]], bushmaster_e: [[2.24, 1.95], [2.24, -2.1]], huntsman_e: [[2.76, 2.1], [2.76, -2.35]],
  as10_e: [[2.2, 2.95], [2.2, -0.15], [2.2, -3.2]], aegis_e: [[2.56, 2.3], [2.56, -2.5]], m113_e: [[1.8, 1.62], [1.6, -2.4]], utegun_e: [[1.2, 1.55], [1.2, -1.55]], uteaa_e: [[1.49, -0.2]], hercules_e: [[2.27, 3.02], [2.27, -3.05]],
};

/** Ring of quads turned about local Y between two [radius, height] points. out: 1 faces outward, -1 inward. */
export function band(g: Geo, a: [number, number], b: [number, number], seg: number, out: 1 | -1, paint?: (i: number) => void) {
  for (let i = 0; i < seg; i++) {
    paint?.(i); const p = (q: [number, number], k: number): V3 => { const t = (k / seg) * Math.PI * 2; return [Math.sin(t) * q[0], q[1], Math.cos(t) * q[0]]; };
    if (out > 0) g.quad(p(a, i), p(a, i + 1), p(b, i + 1), p(b, i)); else g.quad(p(a, i + 1), p(a, i), p(b, i), p(b, i + 1));
  }
}
/** The bell. Origin on the swivel, blowing along -Y. Points are listed from the mouth up, so that outside faces look out. */
export function bell(J: JetGear): Geo {
  const g = new Geo(), R = J.r, M = -J.drop, S = 14;
  g.mat(MAT.METAL, 0x5a5d60).cyl(0, 0, 0, R * 0.98, R * 0.98, R * 1.3, 'x', S);                                     // the drum it turns on
  band(g, [R * 1.12, M + 0.2], [R * 1.2, -0.06], S, 1, i => g.mat(MAT.PAINT, i % 2 ? 0x606365 : 0x6f7274)); band(g, [R * 1.2, -0.06], [R * 0.8, 0.12], S, 1);
  band(g, [R, M], [R * 1.12, M + 0.2], S, 1, i => g.mat(MAT.METAL, i % 2 ? 0x8a6a48 : 0x4c4a5c));                   // petals, blued and bronzed by the heat
  band(g, [R * 0.9, M], [R * 0.78, M + 0.26], S, -1, () => g.mat(MAT.METAL, 0x2a211c)); band(g, [R * 0.9, M + 0.001], [R, M + 0.001], S, -1, () => g.mat(MAT.METAL, 0xa88a62));
  g.mat(MAT.LIGHT, 0xb9b4ff).cyl(0, M + 0.28, 0, R * 0.8, R * 0.8, 0.03, 'y', S);                                   // white-violet fire in the throat
  g.mat(MAT.METAL, 0x9a9c9c); for (const z of [-0.55, 0.55]) g.box(R * 1.08, M * 0.45, z * R, 0.05, J.drop * 0.62, 0.05);  // rams
  g.mat(MAT.FLAT, 0xe0672a).cyl(R * 0.68, 0, 0, R * 0.3, R * 0.3, 0.03, 'x', 8); return g;
}
/** What holds a bell on the +X side: a stub wing with a cowl over the drum and an intake in the front of it. from: x of the hull side. */
export function shoulder(g: Geo, at: V3, J: JetGear, from: number, c: { paint: number; pale: number; dark: number }) {
  const [x, y, z] = at, R = J.r, w = x - from; g.mat(MAT.PAINT, c.dark).box(from + w * 0.36, y + 0.06, z, w * 0.72 + 0.1, 0.34, R * 1.9, { bevel: 0.05 });
  g.mat(MAT.PAINT, c.paint).box(from + w * 0.55, y + R + 0.02, z, w * 1.1 + R * 0.9, 0.12, R * 2.5, { bevel: 0.04, taper: [0.94, 0.8] });                       // cowl
  g.mat(MAT.PAINT, c.pale).box(from + w * 0.55, y + R + 0.1, z, w * 0.8, 0.05, R * 1.3, { bevel: 0.015 });
  g.mat(MAT.PAINT, c.paint).box(from + w * 0.45, y + 0.12, z + R * 1.32, w * 0.9, 0.42, 0.3, { bevel: 0.03 }).mat(MAT.FLAT, 0x0e0f11).box(from + w * 0.45, y + 0.13, z + R * 1.32 + 0.152, w * 0.72, 0.28, 0.012);
  g.mat(MAT.METAL, 0x777b7f); for (const d of [-0.07, 0.07]) g.box(from + w * 0.45, y + 0.13 + d, z + R * 1.32 + 0.16, w * 0.72, 0.025, 0.03);              // splitter plates
  g.mat(MAT.FLAT, 0xe0672a).box(x + w * 0.1 + R * 0.45 - 0.015, y + R + 0.02, z, 0.03, 0.07, R * 1.4);
}
/** The four bells as parts of a model. */
export const bells = (key: string): Model['parts'] => { const J = JETGEAR[key], one = bell(J), other = new Geo(); // mirrored for the other side
  for (let i = 0; i < one.mats.length; i += 3) for (const k of [i, i + 2, i + 1]) { other.pos.push(-one.pos[k * 3], one.pos[k * 3 + 1], one.pos[k * 3 + 2]); other.nor.push(-one.nor[k * 3], one.nor[k * 3 + 1], one.nor[k * 3 + 2]); other.uvs.push(one.uvs[k * 2], one.uvs[k * 2 + 1]); other.col.push(one.col[k * 3], one.col[k * 3 + 1], one.col[k * 3 + 2]); other.mats.push(one.mats[k]); }
  return [J.front, J.rear].flatMap((p, i) => [{ name: JET_PARTS[i * 2], geo: one, pivot: p, parent: 'hull' }, { name: JET_PARTS[i * 2 + 1], geo: other, pivot: [-p[0], p[1], p[2]] as V3, parent: 'hull' }]); };
