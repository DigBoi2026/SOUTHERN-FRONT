// Monsoon, second pass. Tarrawin: a cane town that measures its life in metres of water. Farm dams, flood boards, boats that live on trailers.
import { CELL, N, SIZE, cellAt, dist, smooth, type Rng } from '../sim/core';
import { extent, heightAt } from '../sim/nav';
import { S, type BuildingSpec, type MapData } from '../sim/maps';
import { Geo, MAT, type Model, type Rand } from '../render/kit';

type P = [number, number];

export function dress(m: MapData, r: Rng): void {
  const both = (f: (x: number, z: number) => void, x: number, z: number) => { f(x, z); f(SIZE - x, SIZE - z); };
  const surf = (x: number, z: number) => m.surf[cellAt(x, z)];
  const sealed: number[] = [S.ASPHALT, S.WATER, S.BALLAST];

  // ---------------------------------------------------------------- a farm dam behind each drop paddock: earth pushed up in a ring, wet in the middle
  const DAM: P = [206, 26];
  const dam = (cx: number, cz: number) => {
    const base = heightAt(m.h, cx, cz), was = m.h.slice();
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const d = dist(i * CELL, j * CELL, cx, cz); if (d > 21) continue;
      const k = j * (N + 1) + i, want = d < 13 ? base - 0.9 + 2.6 * smooth(8, 13, d) : base + 1.7, h = d < 13 ? want : was[k] + (want - was[k]) * smooth(21, 14, d);
      m.h[k] = was[k] + Math.max(-2.4, Math.min(2.4, h - was[k]));
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL, d = dist(x, z, cx, cz), q = j * N + i; if (d < 9) m.surf[q] = S.WATER; else if (d < 14 && m.surf[q] === S.GRASS) m.surf[q] = S.DIRT; }
  };
  both(dam, DAM[0], DAM[1]);

  // ---------------------------------------------------------------- placing things: never in a wall, on the bitumen, in a capture circle or inside something else
  const free = (x: number, z: number, rad: number) => {
    if (x < 3 || z < 3 || x > SIZE - 3 || z > SIZE - 3 || sealed.includes(surf(x, z))) return false;
    for (const b of m.buildings) { const [w, d] = extent(b); if (Math.abs(x - b.x) < w / 2 + rad && Math.abs(z - b.z) < d / 2 + rad) return false; }
    for (const p of m.points) for (const c of p.circles) if (dist(x, z, c.x, c.z) < c.r + rad) return false;
    for (const p of m.props) if (dist(x, z, p.x, p.z) < rad + 1.2) return false;
    for (const t of m.trees) if (dist(x, z, t.x, t.z) < rad) return false;
    return true;
  };
  /** Put it at x, z, or as close as it fits within `slack` metres. */
  const put = (k: string, x: number, z: number, a: number, rad = 1.2, slack = 0): boolean => {
    for (let d = 0; d <= slack; d += 1) for (let i = 0; i < (d ? 12 : 1); i++) { const q = i / 12 * Math.PI * 2, px = x + Math.sin(q) * d, pz = z + Math.cos(q) * d; if (free(px, pz, rad)) { m.props.push({ k, x: px, z: pz, r: a, s: 1 }); return true; } }
    return false;
  };
  const fixed = (k: string, x: number, z: number, a: number) => { m.props.push({ k, x, z, r: a, s: 1 }); };

  // the outlet pipe through each dam wall, and drains under the headlands
  both((x, z) => { const s = z < SIZE / 2 ? 1 : -1; put('monsoon_culvert', x, z + s * 17.5, s > 0 ? 0 : Math.PI, 1.5, 2); }, DAM[0], DAM[1]);
  for (const [x, z, a] of [[216, 214, 1.57], [190, 330, 0], [327, 260, 1.57], [120, 208, 1.57]]) both((px, pz) => { put('monsoon_culvert', px, pz, px === x ? a : a + Math.PI, 1.4, 5); }, x, z);

  // ---------------------------------------------------------------- places where something heavy left the road, went through the wire and kept going
  const breach = (x: number, z: number, x1: number, z1: number, x2: number, z2: number) => {
    const i = m.fences.findIndex(f => { if (f.k !== 'wire') return false; const L = dist(f.x0, f.z0, f.x1, f.z1), t = ((x - f.x0) * (f.x1 - f.x0) + (z - f.z0) * (f.z1 - f.z0)) / (L * L); return t > 0.1 && t < 0.9 && dist(x, z, f.x0 + (f.x1 - f.x0) * t, f.z0 + (f.z1 - f.z0) * t) < 1; });
    if (i < 0) return;
    const f = m.fences[i], L = dist(f.x0, f.z0, f.x1, f.z1), ux = (f.x1 - f.x0) / L, uz = (f.z1 - f.z0) / L;
    m.fences.splice(i, 1, { ...f, x1: x - ux * 4, z1: z - uz * 4 }, { ...f, x0: x + ux * 4, z0: z + uz * 4 });
    fixed('monsoon_gap', x, z, Math.atan2(-uz, ux));
    const n = Math.ceil(dist(x1, z1, x2, z2)); for (let k = 0; k <= n; k++) { const q = cellAt(x1 + (x2 - x1) * k / n, z1 + (z2 - z1) * k / n); if (m.surf[q] === S.CROP || m.surf[q] === S.GRASS) m.surf[q] = S.DIRT; }
  };
  for (const [x, z, x1, z1, x2, z2] of [[122, 150, 102, 150, 141, 150], [434, 150, 437, 150, 406, 146], [366, 86, 366, 74, 373, 122]]) { breach(x, z, x1, z1, x2, z2); breach(SIZE - x, SIZE - z, SIZE - x1, SIZE - z1, SIZE - x2, SIZE - z2); }

  // ---------------------------------------------------------------- the cane loco at the head of each rake, stopped where the driver got down
  for (const road of m.roads.filter(q => q.kind === 'rail').slice(0, 2)) {
    let left = 61; for (let i = 1; i < road.pts.length; i++) { const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i], L = dist(ax, az, bx, bz); if (left > L) { left -= L; continue; } fixed('monsoon_loco', ax + (bx - ax) * left / L, az + (bz - az) * left / L, Math.atan2(bx - ax, bz - az)); break; }
  }

  // ---------------------------------------------------------------- town
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (dist((i + 0.5) * CELL, (j + 0.5) * CELL, 192, 306) < 8 && m.surf[j * N + i] === S.GRASS) m.surf[j * N + i] = S.LAWN;
  put('monsoon_memorial', 192, 305, 0, 2.6, 4);
  put('monsoon_boot', 222, 333, Math.PI, 3, 6);
  put('monsoon_milkbar', 116.2, 306, -Math.PI / 2, 0.6);
  for (const [x, z, a] of [[14, 334, -Math.PI / 2], [626, 306, Math.PI / 2], [310, 12, Math.PI], [330, 628, 0]]) put('monsoon_townsign', x, z, a, 2.2, 5);
  for (const [k, x, z] of [['monsoon_blade', 116, 329], ['monsoon_blade', 100, 311], ['monsoon_blade2', 312, 329], ['monsoon_blade2', 328, 311], ['monsoon_blade3', 199, 329], ['monsoon_blade3', 441, 311]] as [string, number, number][]) put(k, x, z, 0, 0.5, 3);
  // flood boards at both ends of the bridges, read from the driver's seat
  for (const [x, z, a] of [[327, 208, 0], [308, 160, Math.PI], [313, 432, Math.PI], [332, 480, 0], [115, 212, 0], [101, 428, Math.PI], [525, 428, Math.PI], [539, 212, 0]]) put('monsoon_gauge', x, z, a, 0.7, 5);
  // sandbags and pallets where people were getting ready for the creek, not the war
  for (const [x, z, a] of [[170, 309, 0], [166, 331, 0], [144, 310, 0], [82, 311, 1.57]]) { put('sandbags', x, z, a, 0.9, 2); put('pallet', x + 3.4, z, a + 0.3, 0.8, 2); }

  // ---------------------------------------------------------------- yards: a boat down the side, bananas out the back, a board out the front
  const homes = m.buildings.filter(b => b.kind === 'house' || b.kind === 'house2');
  const yard = (k: string, b: BuildingSpec, right: number, fwd: number, a: number, rad: number, slack: number) => { const q = b.rot * Math.PI / 2, c = Math.cos(q), s = Math.sin(q); return put(k, b.x + c * right + s * fwd, b.z - s * right + c * fwd, q + a, rad, slack); };
  let boats = 0, boards = 0, clumps = 0;
  homes.forEach((b, i) => {
    if (i % 4 === 1 && boats < 11 && yard('monsoon_tinny', b, -(b.w / 2 + 2.6), r.range(-1, 2), r.range(-0.12, 0.12), 1.3, 2)) boats++;
    if (i % 7 === 3 && boards < 6 && yard('monsoon_forsale', b, 6, b.d / 2 + 2, 0, 0.5, 2)) boards++;
    if (i % 3 !== 0 && clumps < 26 && yard('monsoon_banana', b, r.chance(0.5) ? 5 : -5, -(b.d / 2 + 4), r.range(0, 6.28), 1.5, 2)) clumps++;
  });
  // a small banana block in each back corner; it is as thick as it looks, so it counts as scrub on both sides
  const block = (cx: number, cz: number) => { for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) { const x = cx + (k - 1.5) * 4, z = cz + (row - 1) * 8; if (put('monsoon_banana', x, z, r.range(0, 6.28), 1.4)) { const q = cellAt(x, z); m.treeD[q] = Math.max(m.treeD[q], 0.3); } } };
  both(block, 68, 34);
}

// ======================================================================== models
const GALV = 0xa9afb0, CONC = 0x9c988c, TIMBER = 0x7a6248;
const one = (g: Geo): Model => ({ parts: [{ name: 'body', geo: g }] });
const FONT: Record<string, string> = { A: '75755', B: '65656', C: '74447', D: '65556', E: '74647', F: '74644', G: '74557', H: '55755', I: '72227', K: '55655', L: '44447', M: '57755', N: '65555', O: '75557', P: '75744', R: '75655', S: '74717', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', 0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 7: '71111', 9: '75717', '.': '00002', ' ': '00000' };
/** Block capitals on a face at z, centred on x, reading left to right for someone standing at +Z. px = size of one dot. */
function text(g: Geo, s: string, x: number, y: number, z: number, px: number, color: number) {
  g.mat(MAT.SIGN, color); let u = x - (s.length * 4 - 1) * px / 2;
  for (const ch of s) {
    const f = FONT[ch] ?? FONT[' '];
    for (let row = 0; row < 5; row++) { const bits = +f[row]; for (let c = 0; c < 3;) { if (!(bits & (4 >> c))) { c++; continue; } let e = c; while (e < 3 && bits & (4 >> e)) e++; const x0 = u + c * px, x1 = u + e * px, y1 = y + (2.5 - row) * px, y0 = y1 - px; g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]); c = e; } }
    u += 4 * px;
  }
}

/** Aluminium dinghy on a single-axle trailer, outboard tilted up, drawbar forward. */
function tinny(r: Rand): Model {
  const g = new Geo();
  g.mat(MAT.METAL, GALV).box(0, 0.42, 2.35, 0.08, 0.08, 1.7).box(0, 0.42, 0.9, 0.06, 0.06, 1.4); g.mirror(() => { g.box(0.42, 0.42, -0.1, 0.07, 0.08, 3.4).box(0.21, 0.42, 1.55, 0.5, 0.07, 0.07); });
  g.box(0, 0.36, -0.3, 1.5, 0.07, 0.07).box(0, 0.3, 2.9, 0.06, 0.5, 0.06).box(0, 0.75, 2.45, 0.07, 0.7, 0.07); g.mirror(() => { g.wheel(0.86, 0.29, -0.3, 0.29, 0.17, 0xc8c8c0); g.mat(MAT.METAL, 0x55595a).box(0.86, 0.64, -0.3, 0.24, 0.03, 0.78); });
  // hull: open shell, floor, sides raked in to a bow
  const st: [number, number, number][] = [[-1.9, 0.72, 0.52], [0.3, 0.76, 0.52], [1.5, 0.52, 0.6], [2.25, 0.06, 0.86]], top = 1.12, al = 0xb9c0c0;
  g.mat(MAT.METAL, al); for (let i = 0; i < 3; i++) { const [z0, w0, b0] = st[i], [z1, w1, b1] = st[i + 1], t0 = top + i * 0.03, t1 = top + (i + 1) * 0.03 + (i === 2 ? 0.08 : 0); g.mirror(() => { const A: [number, number, number] = [w0 * 0.74, b0, z0], B: [number, number, number] = [w1 * 0.74, b1, z1], C: [number, number, number] = [w1, t1, z1], D: [number, number, number] = [w0, t0, z0]; g.quad(A, B, C, D).quad(D, C, B, A).quad([0, b0 - 0.06, z0], [0, b1 - 0.06, z1], B, A).quad(A, B, [0, b1, z1], [0, b0, z0]); g.box((w0 + w1) / 2, (t0 + t1) / 2, (z0 + z1) / 2, 0.05, 0.05, Math.hypot(z1 - z0, w1 - w0), { ry: Math.atan2(w1 - w0, z1 - z0) }); }); }
  g.box(0, 0.8, -1.88, 1.08, 0.62, 0.05, { taper: [1.32, 1] }); g.mat(MAT.FLAT, 0x8f9695).box(0, 0.9, -1.35, 1.24, 0.05, 0.32).box(0, 0.9, 0.2, 1.3, 0.05, 0.3);
  g.push(0, 1.12, -2.05, 0.5); g.mat(MAT.FLAT, [0x1c1f22, 0xe4e4de, 0x24384f][(r() * 3) | 0]).box(0, 0.22, -0.1, 0.32, 0.4, 0.46, { bevel: 0.06 }); g.mat(MAT.FLAT, 0x2a2d30).box(0, -0.32, -0.1, 0.14, 0.75, 0.2).box(0, -0.68, -0.1, 0.05, 0.16, 0.42); g.pop();
  g.mat(MAT.FLAT, 0xc4472c).box(0.3, 0.72, -1.2, 0.3, 0.26, 0.4); g.mat(MAT.FLAT, 0x2f6a8c).box(-0.1, 0.76, 0.75, 0.46, 0.24, 0.34); return one(g);
}

/** Granite pillar on three steps, chain posts, two wreaths. */
function memorial(): Model {
  const g = new Geo(), st = 0xb5b0a4;
  g.mat(MAT.CONCRETE, 0xa8a498).box(0, 0.1, 0, 4.6, 0.5, 4.6).box(0, 0.45, 0, 3.4, 0.24, 3.4).box(0, 0.69, 0, 2.4, 0.24, 2.4);
  g.mat(MAT.RENDER, st).box(0, 1.55, 0, 1.5, 1.5, 1.5, { bevel: 0.05 }).box(0, 2.38, 0, 1.72, 0.18, 1.72, { bevel: 0.04 }).box(0, 4.05, 0, 0.95, 3.2, 0.95, { taper: [0.72, 0.72] }).box(0, 5.84, 0, 0.68, 0.38, 0.68, { taper: [0.05, 0.05] });
  g.mat(MAT.FLAT, 0x3b3a36).box(0, 1.6, 0.76, 1.12, 0.92, 0.03); text(g, 'LEST WE', 0, 1.86, 0.782, 0.034, 0xd9c48a); text(g, 'FORGET', 0, 1.62, 0.782, 0.034, 0xd9c48a); for (let i = 0; i < 4; i++) g.mat(MAT.FLAT, 0xa89a70).box(0, 1.42 - i * 0.07, 0.779, 0.8, 0.02, 0.006);
  for (const [x, c] of [[-0.55, 0x9c2f2a], [0.5, 0x3f6138]]) { for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.mat(MAT.FLAT, i % 3 ? 0x3f6138 : c).box(x + Math.cos(a) * 0.23, 1.06 + Math.sin(a) * 0.21, 0.95 - Math.sin(a) * 0.07, 0.15, 0.13, 0.08); } }
  for (let i = 0; i < 4; i++) { g.push(0, 0, 0, 0, i * Math.PI / 2); g.mat(MAT.FLAT, 0xe2dfd4).box(2.9, 0.45, 2.9, 0.16, 0.95, 0.16, { taper: [0.6, 0.6] }); if (i) { g.mat(MAT.METAL, 0x3a3b3c); for (let k = 0; k < 8; k++) { const t = (k + 0.5) / 8 * 2 - 1; g.box(t * 2.85, 0.52 + t * t * 0.28, 2.9, 0.74, 0.035, 0.035, { rz: Math.atan(t * 0.196) }); } } g.pop(); }
  return one(g);
}

/** The town's big thing: a gumboot as tall as the wettest year on record. */
function boot(): Model {
  const g = new Geo(), O = 0xd9a526;
  g.mat(MAT.CONCRETE, CONC).box(0, 0.15, 0.7, 5, 0.7, 6.4, { bevel: 0.06 });
  g.mat(MAT.FLAT, 0x33312c).cyl(0, 0.68, -0.55, 1.5, 1.5, 0.4, 'y', 18).push(0, 0.68, 1.6).box(0, 0, 0, 2.5, 0.4, 2.6, { bevel: 0.15 }).pop().sphere(0, 0.68, 2.6, 1.35, 0.2, 1.05, 16, 4);
  g.mat(MAT.FLAT, O).sphere(0, 1.05, 2.3, 1.24, 1.15, 1.25, 16, 8).sphere(0, 1.5, 1.1, 1.24, 1.35, 1.7, 16, 8).cyl(0, 1.9, -0.5, 1.36, 1.2, 2.3, 'y', 18, false).cyl(0, 5.1, -0.55, 1.2, 1.5, 4.2, 'y', 18, false);
  g.mat(MAT.FLAT, 0x33312c).cyl(0, 7.2, -0.55, 1.56, 1.56, 0.34, 'y', 18, false).cyl(0, 7.3, -0.55, 1.5, 1.5, 0.03, 'y', 18);
  g.mat(MAT.FLAT, 0xf1eee4); for (let i = 0; i < 7; i++) { const y = 2.6 + i * 0.65, w = i % 2 ? 0.45 : 0.8; g.box(0, y, 0.67 + (y - 3) * 0.072 - 0.18, w, 0.07, 0.4); }
  g.mat(MAT.TIMBER, TIMBER); g.mirror(() => { g.box(1.5, 1.1, 3.75, 0.1, 1.3, 0.1); }); g.mat(MAT.FLAT, 0x23503f).box(0, 1.35, 3.8, 3.4, 0.95, 0.06); text(g, 'WETTEST YEAR', 0, 1.6, 3.835, 0.06, 0xf4f1e6); text(g, '7.4 METRES', 0, 1.14, 3.835, 0.06, 0xf0cf5a);
  return one(g);
}

/** Ice chest, chairs and a sandwich board: what a milk bar puts on the footpath. Front is +Z. */
function milkbar(): Model {
  const g = new Geo();
  g.mat(MAT.PMETAL, 0xe9ecec).box(-1.7, 0.85, -0.05, 1.5, 1.6, 0.7, { bevel: 0.04 }); g.mat(MAT.SIGN, 0x2c6fae).box(-1.7, 1.42, 0.31, 1.36, 0.36, 0.02); text(g, 'ICE', -1.7, 1.42, 0.325, 0.05, 0xffffff); g.mat(MAT.GLASS, 0x9db6c0).box(-1.7, 0.75, 0.31, 1.24, 0.8, 0.02);
  for (const x of [0, 1.15]) { g.mat(MAT.FLAT, x ? 0x2f6a4c : 0xb8432f); g.box(x, 0.44, 0, 0.44, 0.04, 0.42).box(x, 0.72, -0.2, 0.44, 0.5, 0.04); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(x + a * 0.19, 0.21, b * 0.18, 0.04, 0.44, 0.04); }
  for (let i = 0; i < 3; i++) g.mat(MAT.FLAT, [0x2d5e9c, 0xb8432f, 0x2d5e9c][i]).box(0.58, 0.15 + i * 0.29, -0.05, 0.34, 0.27, 0.34);
  g.push(2.2, 0, 0.1, -0.18); g.mat(MAT.TIMBER, TIMBER).box(0, 0.55, 0, 0.72, 1.12, 0.04); g.mat(MAT.FLAT, 0xf3ecd2).box(0, 0.6, 0.025, 0.62, 0.92, 0.01); text(g, 'MILK', 0, 0.88, 0.034, 0.034, 0xa3301f); text(g, 'BAR', 0, 0.66, 0.034, 0.034, 0xa3301f); text(g, 'OPEN', 0, 0.36, 0.034, 0.03, 0x234a6b); g.pop();
  return one(g);
}

/** Town entry board on three hardwood posts, on a stone footing. */
function townsign(): Model {
  const g = new Geo();
  g.mat(MAT.BLUESTONE, 0x8a8578).box(0, 0.2, 0, 5.2, 0.6, 0.9, { bevel: 0.05 }); g.mat(MAT.BARK, TIMBER); for (const x of [-2.35, 2.35]) g.cyl(x, 1.55, 0, 0.17, 0.15, 3.1, 'y', 8);
  g.mat(MAT.TIMBER, 0x6b5238).box(0, 1.75, 0, 4.6, 1.7, 0.1); g.mat(MAT.FLAT, 0x214b3c).box(0, 1.75, 0.03, 4.4, 1.5, 0.08); g.mat(MAT.FLAT, 0xe8c04a).box(0, 1.27, 0.075, 4, 0.03, 0.01);
  text(g, 'TARRAWIN', 0, 1.98, 0.078, 0.115, 0xf4f1e6); text(g, 'CANE COUNTRY POP. 1140', 0, 1.13, 0.078, 0.04, 0xe8c04a); return one(g);
}

/** A mass concrete headwall with two pipes and wing walls. Water leaves toward +Z. */
function culvert(): Model {
  const g = new Geo();
  g.mat(MAT.CONCRETE, CONC).box(0, 0.35, -0.2, 3, 1.5, 0.42, { bevel: 0.04 }).box(0, -0.12, 0.65, 2.7, 0.3, 1.5); g.mirror(() => { g.box(1.72, 0.12, 0.4, 0.26, 1.05, 1.5, { ry: 0.42 }); });
  for (const x of [-0.65, 0.65]) { g.mat(MAT.CONCRETE, 0x87847a); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.box(x + Math.cos(a) * 0.48, 0.5 + Math.sin(a) * 0.48, 0.05, 0.1, 0.27, 0.14, { rz: a }); } g.mat(MAT.FLAT, 0x14161a).cyl(x, 0.5, 0.015, 0.45, 0.45, 0.02, 'z', 12); g.mat(MAT.FLAT, 0x5d6a62).box(x, 0.06, 0.6, 0.5, 0.03, 1.2); }
  return one(g);
}

function forsale(): Model {
  const g = new Geo(); g.mat(MAT.TIMBER, 0xd8d3c4); g.mirror(() => { g.box(0.62, 0.9, 0, 0.07, 1.9, 0.07); });
  g.mat(MAT.FLAT, 0xf4f2ea).box(0, 1.25, 0.03, 1.4, 1.1, 0.03); g.mat(MAT.SIGN, 0xb5281e).box(0, 1.57, 0.048, 1.36, 0.4, 0.008); text(g, 'FOR SALE', 0, 1.57, 0.054, 0.04, 0xffffff); text(g, 'HIGH SET', 0, 1.18, 0.05, 0.03, 0x26405c); text(g, 'NEVER WET', 0, 0.93, 0.05, 0.03, 0x26405c); return one(g);
}

/** Two crossed name blades, readable from both sides. The one along X names the east-west road. */
const blade = (ew: string, ns: string) => (): Model => {
  const g = new Geo(); g.mat(MAT.METAL, GALV).cyl(0, 1.4, 0, 0.035, 0.035, 2.9, 'y', 7);
  const arm = (y: number, s: string) => { g.mat(MAT.FLAT, 0x1f5a41).box(0.75, y, 0, 1.4, 0.2, 0.03); text(g, s, 0.75, y, 0.018, 0.027, 0xffffff); g.push(0.75, y, 0, 0, Math.PI); text(g, s, 0, 0, 0.018, 0.027, 0xffffff); g.pop(); };
  arm(2.68, ew); g.push(0, 0, 0, 0, Math.PI / 2); arm(2.44, ns); g.pop(); return one(g);
};

/** Three banana plants off one root, one with a bagged bunch. */
function banana(r: Rand): Model {
  const g = new Geo();
  for (let p = 0; p < 3; p++) {
    const a = p * 2.1 + r(), x = Math.sin(a) * 0.75, z = Math.cos(a) * 0.75, h = 1.7 + r() * 0.9; g.mat(MAT.FLAT, 0x7d8448).cyl(x, h / 2, z, 0.13, 0.08, h, 'y', 6, false);
    for (let i = 0; i < 7; i++) {
      const q = i / 7 * 6.283 + r() * 0.5, L = 1.5 + r() * 0.5, up = 0.55 + r() * 0.35, c = [0x5f8f3a, 0x6f9c40, 0x547f36][i % 3]; g.push(x, h - 0.05, z, 0, q);
      const pt: P[] = [[0, 0], [L * 0.35, up], [L * 0.7, up * 0.85], [L, up * 0.1]], w = [0.04, 0.25, 0.24, 0.03];
      for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { const A: [number, number, number] = [0, pt[k][1], pt[k][0]], B: [number, number, number] = [0, pt[k + 1][1], pt[k + 1][0]], C: [number, number, number] = [s * w[k + 1], pt[k + 1][1] - 0.09, pt[k + 1][0]], D: [number, number, number] = [s * w[k], pt[k][1] - 0.07, pt[k][0]]; g.mat(MAT.FLAT, c).quad(A, B, C, D).quad(D, C, B, A); }
      g.pop();
    }
    if (p === 0) { g.mat(MAT.FLAT, 0x3f78b8).cyl(x + 0.28, h - 0.45, z + 0.1, 0.2, 0.15, 0.75, 'y', 8); }
  }
  return one(g);
}

/** Flood depth board and its yellow warning. Someone has painted in the big one. */
function gauge(): Model {
  const g = new Geo();
  g.mat(MAT.FLAT, 0xf2f0e8).box(0, 1.1, 0, 0.26, 2.4, 0.06); for (let i = 0; i < 10; i++) g.mat(MAT.FLAT, 0x1c1d1f).box(i % 2 ? 0.07 : -0.07, 0.2 + i * 0.2, 0.034, 0.12, 0.1, 0.006); for (let i = 1; i < 3; i++) text(g, String(i), 0, i * 0.95 + 0.1, 0.04, 0.03, 0xb5281e);
  g.mat(MAT.FLAT, 0xb5281e).box(0, 2.18, 0.036, 0.34, 0.05, 0.02);
  g.mat(MAT.METAL, GALV).cyl(1.1, 1.05, 0, 0.035, 0.035, 2.5, 'y', 6); g.mat(MAT.SIGN, 0xf0c022).box(1.1, 1.95, 0.04, 1.1, 0.8, 0.03); text(g, 'ROAD', 1.1, 2.18, 0.06, 0.036, 0x17181a); text(g, 'FLOODS', 1.1, 1.93, 0.06, 0.036, 0x17181a); text(g, 'TURN BACK', 1.1, 1.7, 0.06, 0.026, 0x17181a); return one(g);
}

/** Narrow-gauge cane loco, 5.6 m, cab at the back. */
function loco(): Model {
  const g = new Geo(), Y = 0xd8a62a;
  g.mat(MAT.FLAT, 0x2b2c2e).box(0, 0.62, 0, 1.8, 0.35, 5.6, { bevel: 0.04 }); for (const z of [-1.5, 0, 1.5]) g.mirror(() => { g.wheel(0.42, 0.42, z, 0.4, 0.12, 0x3b3d3f); });
  g.mat(MAT.FLAT, Y).box(0, 1.35, 1.05, 1.35, 1.12, 3.2, { bevel: 0.1 }).box(0, 1.35, -1.65, 1.85, 1.12, 1.9, { bevel: 0.04 }); g.mat(MAT.GLASS, 0x32424a).box(0, 2.25, -1.65, 1.72, 0.7, 1.78);
  g.mat(MAT.FLAT, Y); for (const x of [-0.86, 0.86]) for (const z of [-2.54, -1.65, -0.76]) g.box(x, 2.25, z, 0.1, 0.72, 0.1); g.mat(MAT.FLAT, 0xece8dc).box(0, 2.68, -1.65, 2.05, 0.12, 2.2, { bevel: 0.05 });
  g.mat(MAT.FLAT, 0x3a3b3c); g.mirror(() => { for (let i = 0; i < 5; i++) g.box(0.685, 1.4, 0.1 + i * 0.46, 0.02, 0.7, 0.26); }); for (let i = 0; i < 5; i++) g.box(0, 1.0 + i * 0.16, 2.66, 0.95, 0.07, 0.03);
  g.mat(MAT.METAL, 0x4b4b4a).cyl(0.35, 2.15, 1.4, 0.07, 0.07, 0.6, 'y', 8); g.mat(MAT.FLAT, 0x9c2f2a).box(0, 0.62, 2.86, 1.9, 0.3, 0.12).box(0, 0.62, -2.86, 1.9, 0.3, 0.12); g.mat(MAT.FLAT, 0xe9e6d8); g.mirror(() => { g.cyl(0.5, 1.75, 2.66, 0.12, 0.12, 0.08, 'z', 10); }); return one(g);
}

/** Eight metres of wire fence that a vehicle has been through. Runs along X. */
function gap(r: Rand): Model {
  const g = new Geo();
  g.mat(MAT.TIMBER, 0x8a8172).push(-3.7, 0, 0, 0.5, 0, 0.35).box(0, 0.55, 0, 0.12, 1.25, 0.12).pop().push(3.6, 0, 0.2, 0.7, 0, -0.45).box(0, 0.5, 0, 0.12, 1.2, 0.12).pop().push(-0.8, 0.12, 1.5, 0, 0.6).box(0, 0, 0, 1.35, 0.12, 0.12).pop().push(1, 0.12, 0, 0, -0.2).cyl(0, 0.05, 0, 0.07, 0.05, 0.25, 'y', 5).pop();
  g.mat(MAT.METAL, 0x8c8f8e); for (const s of [-1, 1]) for (let w = 0; w < 3; w++) { let x = s * 3.7, y = 0.9 - w * 0.25, z = 0.35; for (let i = 0; i < 5; i++) { const nx = x - s * (0.45 + r() * 0.2), ny = Math.max(0.06, y - 0.28), nz = z + 0.35 + r() * 0.2, L = Math.hypot(nx - x, nz - z); g.push((x + nx) / 2, (y + ny) / 2, (z + nz) / 2, 0, Math.atan2(-(nz - z), nx - x), Math.atan2(ny - y, L)).box(0, 0, 0, Math.hypot(L, ny - y), 0.022, 0.022).pop(); x = nx; y = ny; z = nz; } }
  return one(g);
}

export const budget = 3000;
export const models: Record<string, (r: Rand) => Model> = {
  monsoon_tinny: tinny, monsoon_memorial: memorial, monsoon_boot: boot, monsoon_milkbar: milkbar, monsoon_townsign: townsign, monsoon_culvert: culvert, monsoon_forsale: forsale,
  monsoon_blade: blade('LEVEE RD', 'MILL ST'), monsoon_blade2: blade('LEVEE RD', 'HIGHWAY'), monsoon_blade3: blade('LEVEE RD', 'CANE LANE'), monsoon_banana: banana, monsoon_gauge: gauge, monsoon_loco: loco, monsoon_gap: gap,
};
