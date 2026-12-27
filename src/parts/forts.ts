// Field fortifications: MG, anti-tank and anti-air positions for both sides, plus a sandbag wall and a steel hedgehog.
// The weapon yaws through a full circle, so everything within SWEEP of the centre stays below the gun line or behind it.
import { Geo, MAT, type Model, type Rand } from '../render/kit';

export const budget = 4000;

type V = [number, number, number];
type Kind = 'mg' | 'at' | 'aa';

const AU = 0x6f6d4e, PACT = 0x6d6f70, ORANGE = 0xe0672a;
const STEEL = 0x35362f, STEEL_E = 0x3b3e41, TIMBER = 0x7d6141, IRON = 0x84877f, RUST = 0x8a5a3c;
const BAGS = [0xab9670, 0xa38d66, 0xb39f7a, 0x9a8560, 0xa99a78];
const GUN_Y = 1.46;

const pick = <T,>(a: readonly T[], r: Rand): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
const jit = (r: Rand, n: number) => (r() - 0.5) * 2 * n;

/** Triangle whose winding is fixed up to agree with its normals. */
function ntri(g: Geo, a: V, b: V, c: V, na: V, nb: V, nc: V) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const s = n[0] * (na[0] + nb[0] + nc[0]) + n[1] * (na[1] + nb[1] + nc[1]) + n[2] * (na[2] + nb[2] + nc[2]);
  if (s < 0) g.tri(a, c, b, na, nc, nb); else g.tri(a, b, c, na, nb, nc);
}

/** Round bar between two points. */
function limb(g: Geo, a: V, b: V, r0: number, r1: number, seg = 5, caps = false) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
  g.push(a[0], a[1], a[2], -Math.asin(dy / L), Math.atan2(dx, dz)).cyl(0, 0, L / 2, r0, r1, L, 'z', seg, caps).pop();
}

/** Filled sandbag lying along X, base at y = 0. 26 triangles, softened with smooth normals. */
function bag(g: Geo, l: number, h: number, d: number) {
  const X = l / 2, Z = d / 2, ring: V[] = [], rn: V[] = [], top: V[] = [], bot: V[] = [], tn: V[] = [], bn: V[] = [];
  const s: [number, number][] = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  s.forEach(([sx, sz], i) => {
    const side: V = [sx * X * 0.76, h * 0.46, sz * Z], end: V = [sx * X, h * 0.42, sz * Z * 0.5];
    const ns: V = [sx * 0.25, 0.1, sz * 0.96], ne: V = [sx * 0.93, 0.05, sz * 0.35];
    if (i % 2 === 0) { ring.push(side, end); rn.push(ns, ne); } else { ring.push(end, side); rn.push(ne, ns); }
    top.push([sx * X * 0.72, h * 1.02, sz * Z * 0.5]); tn.push([sx * 0.25, 0.9, sz * 0.36]);
    bot.push([sx * X * 0.8, 0, sz * Z * 0.72]); bn.push([sx * 0.5, -0.55, sz * 0.6]);
  });
  for (let i = 0; i < 4; i++) {
    const a = i * 2, b = a + 1, c = (a + 2) % 8, j = (i + 1) % 4;
    ntri(g, ring[a], ring[b], top[i], rn[a], rn[b], tn[i]); ntri(g, ring[a], ring[b], bot[i], rn[a], rn[b], bn[i]);
    ntri(g, ring[b], ring[c], top[j], rn[b], rn[c], tn[j]); ntri(g, ring[b], top[j], top[i], rn[b], tn[j], tn[i]);
    ntri(g, ring[b], ring[c], bot[j], rn[b], rn[c], bn[j]); ntri(g, ring[b], bot[j], bot[i], rn[b], bn[j], bn[i]);
  }
  ntri(g, top[0], top[1], top[2], tn[0], tn[1], tn[2]); ntri(g, top[0], top[2], top[3], tn[0], tn[2], tn[3]);
}

function bagAt(g: Geo, r: Rand, x: number, y: number, z: number, ry: number, l = 0.7, h = 0.215, d = 0.42) {
  g.mat(MAT.FABRIC, pick(BAGS, r)).push(x, y, z, 0, ry + jit(r, 0.06), jit(r, 0.025));
  bag(g, l * (1 + jit(r, 0.05)), h * 1.07, d * (1 + jit(r, 0.06))); g.pop();
}

/** Low spoil bank that seats the position on uneven ground. radius(i) gives the outer edge at angle a from +Z. */
function berm(g: Geo, r: Rand, radius: (a: number) => number, color: number, floor: number) {
  const n = 18, o: V[] = [], m: V[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, R = radius(a) * (1 + jit(r, 0.03)), s = Math.sin(a), c = Math.cos(a), open = Math.abs(a - Math.PI) < 0.75;
    o.push([s * R, -0.3, c * R]); m.push([s * (R - 0.42), open ? 0.03 : 0.13 + r() * 0.06, c * (R - 0.42)]);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n; g.mat(MAT.RUBBLE, color).quad(o[i], o[j], m[j], m[i]);
    g.mat(MAT.RUBBLE, floor).tri([0, 0.03, 0], [m[i][0], 0.03, m[i][2]], [m[j][0], 0.03, m[j][2]]);
  }
}

interface Pose { pact: boolean; pose: 'grips' | 'glass' | 'carry' | 'radio'; load?: 'box' | 'tube'; kneel?: boolean; }
/** One crew member facing +Z in local space, about 280 triangles. */
function soldier(g: Geo, r: Rand, x: number, z: number, yaw: number, o: Pose) {
  const cloth = o.pact ? 0x62656a : 0x77734f, kit = o.pact ? 0x43474c : 0x57563c, skin = pick([0xc49a78, 0xb98a66, 0x8f6547, 0xcaa182], r), dy = o.kneel ? -0.42 : 0;
  g.push(x, 0.04, z, 0, yaw);
  for (const s of [-1, 1]) {
    const hip: V = [s * 0.1, 0.92 + dy, 0];
    const knee: V = o.kneel ? (s > 0 ? [0.13, 0.5, 0.36] : [-0.12, 0.09, 0.08]) : [s * 0.13, 0.48, s * 0.05 + 0.03];
    const foot: V = o.kneel ? (s > 0 ? [0.13, 0.08, 0.34] : [-0.12, 0.08, -0.36]) : [s * 0.15, 0.08, s * 0.09 - 0.02];
    g.mat(MAT.PAINT, cloth); limb(g, hip, knee, 0.105, 0.085); limb(g, knee, foot, 0.08, 0.065);
    g.mat(MAT.FLAT, 0x3a3126).box(foot[0], 0.05, foot[2] + 0.05, 0.11, 0.12, 0.27);
  }
  g.push(0, 0.9 + dy, 0, o.pose === 'glass' ? 0.02 : 0.1);
  g.mat(MAT.PAINT, cloth).box(0, 0.27, 0, 0.33, 0.56, 0.21, { taper: [1.2, 1.05] });
  g.mat(MAT.PAINT, kit).box(0, 0.31, 0.01, 0.35, 0.36, 0.3, o.pact ? { taper: [1.18, 0.7] } : { taper: [0.94, 0.85] });
  g.box(0, 0.08, 0.02, 0.38, 0.1, 0.3);
  if (o.pose === 'radio') g.box(0, 0.36, -0.24, 0.27, 0.38, 0.17).mat(MAT.METAL, 0x22231f).cyl(0.1, 0.95, -0.26, 0.008, 0.005, 0.9, 'y', 3, false);
  // arms: shoulder, elbow, hand
  const H: Record<Pose['pose'], [V, V]> = {
    grips: [[0.27, 0.27, 0.12], [0.11, 0.33, 0.4]], glass: [[0.31, 0.42, 0.2], [0.07, 0.71, 0.21]],
    carry: [[0.28, 0.2, 0.06], [0.17, 0.2, 0.32]], radio: [[0.28, 0.24, 0.1], [0.12, 0.42, 0.28]],
  };
  const [el, ha] = H[o.pose];
  for (const s of [-1, 1]) {
    const lone = o.pose === 'radio' && s > 0, e: V = lone ? [0.33, 0.42, 0.14] : [el[0] * s, el[1], el[2]], h: V = lone ? [0.14, 0.68, 0.06] : [ha[0] * s, ha[1], ha[2]];
    g.mat(MAT.PAINT, cloth); limb(g, [s * 0.21, 0.5, 0], e, 0.075, 0.058); limb(g, e, h, 0.056, 0.042);
    g.mat(MAT.FLAT, 0x4a4334).box(h[0], h[1], h[2], 0.075, 0.075, 0.085);
  }
  if (o.pose === 'glass') g.mat(MAT.FLAT, 0x1f201d).box(0, 0.73, 0.25, 0.16, 0.06, 0.14);
  if (o.load === 'box') g.mat(MAT.PAINT, kit).box(0, 0.24, 0.36, 0.3, 0.22, 0.17).mat(MAT.FLAT, 0xc9a63a).box(0, 0.26, 0.447, 0.16, 0.05, 0.01);
  // head, helmet
  g.mat(MAT.FLAT, skin).cyl(0, 0.59, 0.01, 0.06, 0.055, 0.12, 'y', 5, false).sphere(0, 0.71, 0.015, 0.088, 0.115, 0.1, 6, 4);
  g.mat(MAT.PAINT, o.pact ? 0x55595e : 0x6d6a48);
  if (o.pact) g.box(0, 0.78, -0.01, 0.25, 0.17, 0.29, { taper: [0.62, 0.66] }).mat(MAT.GLASS, 0x2a2d30).box(0, 0.715, 0.1, 0.17, 0.055, 0.04);
  else g.sphere(0, 0.755, -0.01, 0.128, 0.115, 0.145, 7, 4).mat(MAT.FLAT, 0x2a2b27).box(0, 0.795, 0.137, 0.05, 0.05, 0.05);
  g.pop();
  if (o.load === 'tube') { g.mat(MAT.PAINT, kit).push(0, 1.14 + dy, 0.34, 0, 0, 0.12).cyl(0, 0, 0, 0.085, 0.085, 1.0, 'x', 8).mat(MAT.FLAT, 0x24241f).cyl(-0.47, 0, 0, 0.105, 0.105, 0.09, 'x', 8).cyl(0.47, 0, 0, 0.105, 0.105, 0.09, 'x', 8).pop(); }
  g.pop();
}

/** Camouflage net: a sagging sheet of scrim with gaps, modelled on both sides, with a ragged hem. */
function net(g: Geo, r: Rand, x0: number, x1: number, z0: number, z1: number, h: (x: number, z: number) => number, cols: number[], poles: V[], poleMat: () => void, nx: number, nz: number) {
  const P: V[][] = [], N: V[][] = [];
  for (let i = 0; i <= nx; i++) { P.push([]); for (let k = 0; k <= nz; k++) { const e = i === 0 || i === nx || k === 0 || k === nz, x = x0 + ((x1 - x0) * i) / nx + jit(r, e ? 0.09 : 0.05), z = z0 + ((z1 - z0) * k) / nz + jit(r, e ? 0.09 : 0.05); P[i].push([x, h(x, z) + jit(r, 0.035), z]); } }
  for (let i = 0; i <= nx; i++) { N.push([]); for (let k = 0; k <= nz; k++) { const [x, , z] = P[i][k], dx = h(x + 0.05, z) - h(x - 0.05, z), dz = h(x, z + 0.05) - h(x, z - 0.05), l = Math.hypot(dx, 0.1, dz); N[i].push([-dx / l, 0.1 / l, -dz / l]); } }
  const inv = (v: V): V => [-v[0], -v[1], -v[2]], face = (a: V, b: V, c: V, na: V, nb: V, nc: V) => { ntri(g, a, b, c, na, nb, nc); ntri(g, a, b, c, inv(na), inv(nb), inv(nc)); };
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const q = r(); g.mat(MAT.FABRIC, pick(cols, r)); if (q < 0.2) continue;
    const a = P[i][k], b = P[i + 1][k], c = P[i + 1][k + 1], d = P[i][k + 1], A = N[i][k], B = N[i + 1][k], C = N[i + 1][k + 1], D = N[i][k + 1];
    if (q < 0.5) { if (q < 0.35) face(a, b, c, A, B, C); else face(b, c, d, B, C, D); continue; }
    face(a, b, c, A, B, C); face(a, c, d, A, C, D);
  }
  for (const [x, , z] of poles) {
    const y = h(x, z); poleMat(); limb(g, [x * 1.02, 0, z * 1.02], [x, y + 0.1, z], 0.04, 0.035, 5, true);
  }
}

function ammoBox(g: Geo, x: number, y: number, z: number, ry: number, w: number, h: number, d: number, col: number, stripe: number) {
  g.push(x, y + h / 2, z, 0, ry).mat(MAT.PAINT, col).box(0, 0, 0, w, h, d).mat(MAT.PAINT, col - 0x101010).box(0, h * 0.42, 0, w + 0.03, h * 0.16, d + 0.03).mat(MAT.FLAT, stripe).box(0, -h * 0.08, 0, w * 0.5, h * 0.2, d + 0.012).pop();
}

/** Australian position: sandbag horseshoe, lined with salvaged iron held up by timber posts. */
function digger(r: Rand, kind: Kind): Geo {
  const g = new Geo(), R = 2.13, end = 2.2;
  berm(g, r, () => 2.62, 0x8a6b4a, 0x7c6146);
  // sandbags: five courses, stepped at the open ends, with a lowered firing notch at the front
  for (let c = 0; c < 5; c++) {
    const e = end - c * 0.13, n = 13 - (c > 2 ? 1 : 0), st = (e * 2) / n;
    for (let i = 0; i < n; i++) {
      const a = -e + st * (i + 0.5) + (c % 2 ? st * 0.22 : -st * 0.22), rr = R - c * 0.025 + jit(r, 0.02);
      if (a < -1.8 + c * 0.05) continue;
      if (c === 4 && (Math.abs(a) < 0.52 || r() < 0.12)) continue;
      bagAt(g, r, Math.sin(a) * rr, 0.06 + c * 0.2, Math.cos(a) * rr, a, st * rr * 1.04);
    }
  }
  // revetment
  const np = 8;
  for (let i = 0; i < np; i++) {
    const a = -1.86 + ((end + 1.76) * (i + 0.5)) / np, h = (i === np - 1 ? 0.6 : 0.98) + jit(r, 0.05), old = r() < 0.35;
    g.push(Math.sin(a) * 1.88, 0, Math.cos(a) * 1.88, 0, a, jit(r, 0.02));
    if (i === 2) { g.mat(MAT.TIMBER, 0x8b7350); for (let k = 0; k < 4; k++) g.box(jit(r, 0.02), 0.15 + k * 0.245, 0, 0.98, 0.225, 0.045); }
    else g.mat(MAT.CORRUGATED, old ? RUST : IRON).box(0, h / 2, 0, 0.98, h, 0.03);
    g.pop();
    const b = -1.86 + ((end + 1.76) * i) / np; g.mat(MAT.TIMBER, TIMBER).push(Math.sin(b) * 1.82, 0, Math.cos(b) * 1.82, 0, b).box(0, 0.55, 0, 0.1, 1.1 + jit(r, 0.05), 0.1).pop();
  }
  // a road sign that was going spare
  g.push(Math.sin(1.28) * 1.83, 0.52, Math.cos(1.28) * 1.83, 0, 1.28, Math.PI / 4).mat(MAT.FLAT, 0x20211e).box(0, 0, -0.012, 0.5, 0.5, 0.012).mat(MAT.FLAT, 0xd9a21f).box(0, 0, -0.022, 0.45, 0.45, 0.012).pop();
  // ammunition shelter: sleepers, a bent sheet of iron and bags to hold it down
  g.push(-1.35, 0, -1.72, 0, 0.62);
  g.mat(MAT.TIMBER, TIMBER); for (const s of [-1, 1]) g.box(s * 0.62, 0.42, 0.3, 0.13, 0.84, 0.13).box(s * 0.62, 0.36, -0.34, 0.13, 0.72, 0.13);
  g.box(0, 0.86, 0.3, 1.5, 0.12, 0.14).mat(MAT.CORRUGATED, RUST).box(0, 0.38, -0.42, 1.36, 0.76, 0.03);
  g.push(0, 0.87, 0, -0.14); const w = 8, W = 1.56;
  for (let i = 0; i < w; i++) {
    const xa = -W / 2 + (W * i) / w, xb = xa + W / w, ya = i % 2 ? 0.05 : 0, yb = i % 2 ? 0 : 0.05; g.mat(MAT.PMETAL, i > 5 ? RUST : IRON);
    g.quad([xa, ya + 0.03, 0.5], [xb, yb + 0.03, 0.5], [xb, yb + 0.03, -0.55], [xa, ya + 0.03, -0.55]).quad([xa, ya, -0.55], [xb, yb, -0.55], [xb, yb, 0.5], [xa, ya, 0.5]);
  }
  bagAt(g, r, -0.35, 0.07, -0.32, 0.05); bagAt(g, r, 0.4, 0.07, -0.3, -0.05); g.pop();
  ammoBox(g, -0.25, 0.04, 0.05, 0.05, 0.62, 0.3, 0.4, 0x6a6a45, 0xc9a63a); ammoBox(g, -0.2, 0.34, 0.03, -0.08, 0.56, 0.26, 0.36, 0x73704c, 0xc9a63a); ammoBox(g, 0.4, 0.04, 0.08, 0.2, 0.4, 0.36, 0.34, 0x63623f, 0xe8e4d6);
  g.pop();
  // esky with a white lid, within reach
  g.push(1.5, 0, -1.72, 0, -0.5).mat(MAT.FLAT, 0x2f5f8f).box(0, 0.19, 0, 0.5, 0.32, 0.32).mat(MAT.FLAT, 0xe6e4da).box(0, 0.38, 0, 0.53, 0.08, 0.35).pop();
  // duckboards at the entrance
  g.mat(MAT.TIMBER, 0x8a7350); for (let i = 0; i < 4; i++) g.box(0.15 + jit(r, 0.03), 0.06, -1.25 - i * 0.27, 1.1, 0.05, 0.19, { ry: jit(r, 0.05) });
  const greens = [0x5f6540, 0x6f6f45, 0x535a38, 0x857a50];
  const wood = () => { g.mat(MAT.TIMBER, 0x6d5439); };
  const sag = (x: number, z: number, x0: number, x1: number, z0: number, z1: number) => { const u = (x - x0) / (x1 - x0), v = (z - z0) / (z1 - z0); return 0.24 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * (0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, Math.max(0, v)))); };
  if (kind === 'aa') net(g, r, -2.5, 2.5, -2.75, -1.35, (x, z) => 2.3 + (z + 1.35) * 0.5 - sag(x, z, -2.2, 2.2, -2.5, -1.4) - Math.max(0, Math.abs(x) - 1.75) * 0.9, greens, [[-1.75, 0, -1.42], [1.75, 0, -1.42], [-0.45, 0, -2.45], [1.65, 0, -2.45]], wood, 13, 6);
  else net(g, r, -2.6, 2.6, -2.7, 0.1, (x, z) => 2.42 + z * 0.12 - sag(x, z, -1.9, 1.9, -2.3, 0) - Math.max(0, Math.abs(x) - 1.85) * 1.15 - Math.max(0, -z - 2.1) * 1.2, greens, [[-1.8, 0, -0.1], [1.8, 0, -0.1], [-0.45, 0, -2.3], [1.75, 0, -2.05]], wood, 13, 8);
  crew(g, r, kind, false);
  mount(g, false);
  // white call sign plate on the left wing, facing out
  g.push(Math.sin(0.62) * 2.4, 0.62, Math.cos(0.62) * 2.4, -0.08, 0.62).mat(MAT.FLAT, 0xe4e1d3).box(0, 0, -0.02, 0.42, 0.26, 0.04).mat(MAT.FLAT, 0x22231f); const bars = kind === 'mg' ? 1 : kind === 'at' ? 2 : 3; for (let i = 0; i < bars; i++) g.box((i - (bars - 1) / 2) * 0.1, 0, 0.004, 0.045, 0.17, 0.012); g.pop();
  return g;
}

function crew(g: Geo, r: Rand, kind: Kind, pact: boolean) {
  if (kind === 'mg') { soldier(g, r, 0, -1.48, 0, { pact, pose: 'grips' }); soldier(g, r, 1.42, -0.35, 0.5, { pact, pose: 'carry', load: 'box' }); }
  else if (kind === 'at') { soldier(g, r, 0.62, -1.42, -0.05, { pact, pose: 'glass' }); soldier(g, r, -1.42, -0.2, 0.55, { pact, pose: 'carry', load: 'tube', kneel: true }); }
  else { soldier(g, r, 1.38, 0.35, 0.35, { pact, pose: 'glass' }); soldier(g, r, 0.45, -1.62, 0, { pact, pose: 'radio' }); }
}

/** Static tripod under the traversing head. */
function mount(g: Geo, pact: boolean) {
  g.mat(MAT.METAL, pact ? STEEL_E : STEEL);
  if (pact) g.cyl(0, 0.1, 0, 0.5, 0.42, 0.16, 'y', 6).cyl(0, 0.6, 0, 0.2, 0.13, 0.9, 'y', 6, false);
  else { g.cyl(0, 0.78, 0, 0.08, 0.08, 0.56, 'y', 8, false); for (const a of [0, 2.1, -2.1]) { limb(g, [0, 0.85, 0], [Math.sin(a) * 0.72, 0.06, Math.cos(a) * 0.72], 0.045, 0.035); g.box(Math.sin(a) * 0.72, 0.06, Math.cos(a) * 0.72, 0.17, 0.05, 0.17); } }
}

/** Pact position: an arrowhead of precast barriers with steel fins, facing +Z. */
function bastion(r: Rand, kind: Kind): Geo {
  const g = new Geo();
  const pts: [number, number][] = [[-1.5, -2.1], [-2.22, -0.55], [-1.7, 1.5], [0, 2.55], [1.7, 1.5], [2.22, -0.55], [1.5, -2.1]];
  berm(g, r, a => 2.6 + 0.3 * Math.max(0, Math.cos(a)) ** 6, 0x7d6a54, 0x6f6455);
  for (let i = 0; i < 6; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax), front = i === 2 || i === 3;
    g.push((ax + bx) / 2, 0, (az + bz) / 2, 0, ry);
    g.mat(MAT.CONCRETE, pick([0x8f8e88, 0x86867f, 0x999790], r)).profile([[-0.24, -0.2], [0.42, -0.2], [0.42, 0.14], [0.2, 0.42], [0.1, 0.98], [-0.14, 0.98], [-0.2, 0.42], [-0.24, 0.3]], 0, L + 0.02);
    // bolted steel strake, leaning outward; cut lower at the prow so the gun clears it
    const h = front ? 0.24 : 0.46;
    g.mat(MAT.PAINT, PACT).push(0, 0.94, 0, 0.2).profile([[-0.03, 0], [0.05, 0], [0.05, h], [-0.03, h]], 0, L * 0.94, { inset: (_z, y) => (y > h * 0.9 ? L * 0.1 : 0) }).pop();
    g.mat(MAT.METAL, STEEL_E); for (const s of [-1, 1]) g.box(s * L * 0.3, 0.9, 0.13, 0.14, 0.2, 0.08);
    if (front) { // orange chevron, pointing at the prow
      const d = i === 2 ? 1 : -1; g.push(-d * 0.1, 0.68, 0.172, -0.176).mat(MAT.FLAT, ORANGE);
      for (const s of [-1, 1]) g.box(0, s * 0.115, 0, 0.4, 0.11, 0.02, { rz: -s * d * 0.6 }); g.pop();
    } else if (i === 1 || i === 4) g.mat(MAT.CONCRETE, 0x5d5c57).box(0, 0.62, 0.15, L * 0.5, 0.16, 0.05, { rx: -0.17 });
    g.pop();
  }
  // buttress fins at the joints
  pts.forEach(([x, z], i) => {
    const prow = i === 3, top = prow ? 1.18 : i === 0 || i === 6 ? 1.5 : 1.72, a = Math.atan2(x, z);
    g.push(x, 0, z, 0, a).mat(MAT.PAINT, i % 2 ? 0x62656a : PACT).profile([[-0.22, -0.1], [0.62, -0.1], [0.5, 0.25], [0.26, 0.8], [0.34, top], [0.12, top], [-0.2, 0.95]], 0, 0.24, { inset: (_z, y) => (y > 1.1 ? 0.05 : 0) });
    g.pop();
  });
  // steel floor plate, ammunition crates in a rack behind the left shoulder
  g.mat(MAT.METAL, 0x4a4d50).box(0, 0.05, -0.55, 2.3, 0.05, 3.1, { taper: [0.98, 0.98] });
  g.push(-1.42, 0, -1.25, 0, 0.45).mat(MAT.METAL, STEEL_E); for (const s of [-1, 1]) g.box(s * 0.44, 0.52, 0, 0.06, 1.04, 0.44); g.box(0, 0.98, 0, 1.0, 0.05, 0.48);
  ammoBox(g, 0, 0.08, 0.02, 0, 0.74, 0.34, 0.4, 0x5d6164, ORANGE); ammoBox(g, 0, 0.44, 0, 0.04, 0.7, 0.3, 0.38, 0x6a6d6e, ORANGE); g.pop();
  ammoBox(g, 1.35, 0.06, -1.55, -0.45, 0.5, 0.4, 0.42, 0x5d6164, 0xd7d4c8);
  // field generator with a cable to the mount
  g.push(1.62, 0, 0.75, 0, 0.25).mat(MAT.PAINT, 0x5a5d60).box(0, 0.27, -0.02, 0.36, 0.42, 0.5).mat(MAT.FLAT, 0x1c1d1e).box(0, 0.3, -0.28, 0.24, 0.2, 0.02).mat(MAT.METAL, 0x2b2c2d).cyl(0.08, 0.58, 0.12, 0.03, 0.03, 0.22, 'y', 5).pop();
  g.mat(MAT.RUBBER, 0x1b1c1d); limb(g, [1.5, 0.1, 0.6], [0.4, 0.1, 0.1], 0.025, 0.025, 4);
  // taut, faceted net on raked steel posts
  const greys = [0x565a58, 0x66685f, 0x4b4f50, 0x73716a], post = () => { g.mat(MAT.METAL, STEEL_E); };
  if (kind === 'aa') net(g, r, -2.35, 2.35, -2.9, -1.35, (x, z) => 2.45 + (z + 1.35) * 0.5 - Math.abs(x) * 0.36, greys, [[-1.75, 0, -1.42], [1.75, 0, -1.42], [0, 0, -2.6]], post, 18, 8);
  else net(g, r, -2.45, 2.45, -2.75, 0.05, (x, z) => 2.72 - Math.abs(x) * 0.33 - Math.max(0, -z - 1.2) * 0.4 + z * 0.06, greys, [[-1.85, 0, -0.1], [1.85, 0, -0.1], [-1.7, 0, -2.25], [1.7, 0, -2.25]], post, 18, 11);
  crew(g, r, kind, true);
  mount(g, true);
  return g;
}

function weapon(kind: Kind, pact: boolean): { turret: Geo; gun: Geo; at: V[] } {
  const t = new Geo(), g = new Geo(), paint = pact ? PACT : AU, st = pact ? STEEL_E : STEEL, at: V[] = [];
  // traversing head: turret origin is the top of the mount, gun origin the trunnion 0.38 above it
  t.mat(MAT.METAL, st).cyl(0, 0.05, 0, 0.17, 0.14, 0.12, 'y', 8);
  if (kind === 'mg') {
    t.mat(MAT.PAINT, paint); for (const s of [-1, 1]) t.box(s * (pact ? 0.17 : 0.12), 0.24, 0, 0.045, 0.36, 0.2);
    if (pact) { // wedge shield, twin barrels
      t.mirror(() => t.box(0.36, 0.44, 0.3, 0.42, 0.76, 0.035, { ry: 0.42, rx: -0.14, taper: [0.66, 1] }));
      t.box(0, 0.17, 0.33, 0.5, 0.16, 0.05).mat(MAT.METAL, st); for (const s of [-1, 1]) t.box(s * 0.22, 0.26, 0.17, 0.05, 0.05, 0.3);
      t.mat(MAT.FLAT, ORANGE).box(0.36, 0.58, 0.33, 0.14, 0.07, 0.03, { ry: 0.42, rx: -0.14 });
      g.mat(MAT.METAL, st).box(0, 0, -0.06, 0.24, 0.17, 0.7, { taper: [0.8, 0.94] }).box(0, 0.12, 0.0, 0.1, 0.08, 0.24);
      for (const s of [-1, 1]) { g.cyl(s * 0.065, 0, 0.56, 0.042, 0.042, 0.56, 'z', 6, false).cyl(s * 0.065, 0, 0.98, 0.021, 0.021, 0.42, 'z', 6, false).cyl(s * 0.065, 0, 1.15, 0.035, 0.035, 0.13, 'z', 6); at.push([s * 0.065, 0, 1.23]); }
      g.mat(MAT.PAINT, 0x5a5d60).box(-0.27, -0.06, -0.05, 0.22, 0.3, 0.36).mat(MAT.METAL, st).box(0, -0.02, -0.47, 0.2, 0.04, 0.14);
    } else { // .50 calibre with a flat field-made shield
      t.mirror(() => t.box(0.34, 0.4, 0.26, 0.44, 0.66, 0.025, { ry: 0.14, rx: -0.1, taper: [0.82, 1] }));
      t.box(0, 0.13, 0.29, 0.3, 0.2, 0.025).box(0, 0.7, 0.24, 0.28, 0.1, 0.025);
      g.mat(MAT.METAL, st).box(0, 0, -0.1, 0.13, 0.17, 0.66).box(0, 0.095, -0.06, 0.1, 0.03, 0.4).cyl(0, 0.01, 0.42, 0.045, 0.045, 0.4, 'z', 8, false).cyl(0, 0.01, 0.84, 0.024, 0.021, 0.62, 'z', 8, false).cyl(0, 0.01, 1.17, 0.036, 0.036, 0.12, 'z', 8);
      g.box(0, 0.15, 0.1, 0.03, 0.09, 0.03); for (const s of [-1, 1]) g.box(s * 0.06, 0.02, -0.5, 0.03, 0.15, 0.03); g.box(0, 0.02, -0.45, 0.16, 0.03, 0.08);
      g.mat(MAT.PAINT, 0x64633f).box(0.22, -0.07, 0.0, 0.18, 0.24, 0.32).mat(MAT.FLAT, 0xb8923a).box(0.1, 0.055, 0.0, 0.13, 0.03, 0.1, { rz: -0.2 }); at.push([0, 0.01, 1.24]);
    }
  } else if (kind === 'at') {
    t.mat(MAT.PAINT, paint); for (const s of [-1, 1]) t.box(s * 0.19, 0.24, 0, 0.05, 0.36, 0.26);
    if (pact) { // two stacked square launch boxes
      for (const s of [-1, 1]) {
        g.mat(MAT.PAINT, PACT).box(s * 0.2, 0.12, 0.08, 0.32, 0.36, 1.5, { bevel: 0.05 }).mat(MAT.PAINT, 0x5a5d60).box(s * 0.2, 0.12, 0.5, 0.36, 0.4, 0.08).box(s * 0.2, 0.12, -0.4, 0.36, 0.4, 0.08);
        g.mat(MAT.FLAT, 0x1d1e1f).box(s * 0.2, 0.12, 0.835, 0.22, 0.25, 0.01).box(s * 0.2, 0.12, -0.675, 0.22, 0.25, 0.01); at.push([s * 0.2, 0.12, 0.88]);
      }
      g.mat(MAT.PAINT, 0x5a5d60).box(0, 0.42, 0.1, 0.24, 0.22, 0.36, { taper: [0.7, 0.8] }).mat(MAT.GLASS, 0x27323a).box(0, 0.41, 0.275, 0.13, 0.1, 0.02).mat(MAT.FLAT, ORANGE).box(-0.363, 0.12, 0.1, 0.01, 0.12, 0.26);
    } else { // long wire-guided tube with the sight on the gunner's side
      g.mat(MAT.PAINT, AU).cyl(0, 0.1, 0.06, 0.125, 0.125, 1.75, 'z', 12, false).mat(MAT.PAINT, 0x5a593d).cyl(0, 0.1, 0.94, 0.155, 0.165, 0.16, 'z', 12).cyl(0, 0.1, -0.8, 0.165, 0.15, 0.2, 'z', 12).cyl(0, 0.1, 0.15, 0.143, 0.143, 0.09, 'z', 12);
      g.mat(MAT.FLAT, 0x1b1b18).cyl(0, 0.1, 1.022, 0.12, 0.12, 0.012, 'z', 12).cyl(0, 0.1, -0.902, 0.12, 0.12, 0.012, 'z', 12).mat(MAT.FLAT, 0xc9a63a).cyl(0, 0.1, 0.62, 0.128, 0.128, 0.05, 'z', 12, false);
      g.mat(MAT.PAINT, 0x626040).box(0.31, 0.13, -0.08, 0.26, 0.32, 0.46, { bevel: 0.03 }).mat(MAT.GLASS, 0x27323a).cyl(0.31, 0.18, 0.17, 0.085, 0.085, 0.06, 'z', 8).mat(MAT.RUBBER, 0x1b1b19).cyl(0.31, 0.17, -0.35, 0.045, 0.06, 0.1, 'z', 6);
      g.mat(MAT.METAL, STEEL).box(0.31, -0.1, -0.2, 0.03, 0.18, 0.04); at.push([0, 0.1, 1.05]);
    }
  } else {
    if (pact) { // two three-round angular pods either side of a sensor head
      t.mat(MAT.PAINT, 0x5a5d60).box(0, 0.22, -0.04, 0.3, 0.36, 0.36, { taper: [0.8, 0.8] }).box(0, 0.62, -0.18, 0.2, 0.5, 0.16);
      t.mat(MAT.PAINT, PACT).box(0, 0.98, -0.12, 0.44, 0.26, 0.3, { taper: [0.7, 0.7] }).mat(MAT.GLASS, 0x27323a).box(0, 0.96, 0.032, 0.22, 0.12, 0.03, { rx: -0.16 });
      g.mat(MAT.METAL, st).cyl(0, 0, 0, 0.07, 0.07, 0.6, 'x', 8, false);
      for (const s of [-1, 1]) {
        g.mat(MAT.PAINT, PACT).box(s * 0.44, 0.08, 0.05, 0.3, 0.72, 1.35, { shear: [s * 0.14, 0] }).mat(MAT.PAINT, 0x5a5d60).box(s * 0.44, 0.08, 0.36, 0.34, 0.76, 0.08, { shear: [s * 0.14, 0] });
        for (let k = 0; k < 3; k++) { const y = -0.14 + k * 0.22, x = s * (0.51 + (k - 1) * 0.043); g.mat(MAT.FLAT, 0x1d1e1f).cyl(x, y, 0.735, 0.085, 0.085, 0.02, 'z', 8); }
        g.mat(MAT.FLAT, ORANGE).push(s * 0.665, 0.08, -0.25, 0, 0, -s * 0.19).box(0, 0, 0, 0.012, 0.13, 0.26).pop();
      }
      at.push([-0.51, 0.08, 0.78], [0.51, 0.08, 0.78]);
    } else { // four tubes in two pairs, with a seeker ball between them
      t.mat(MAT.PAINT, AU).box(0, 0.2, -0.05, 0.26, 0.34, 0.3, { taper: [0.75, 0.8] }); t.mirror(() => t.box(0.15, 0.34, 0, 0.05, 0.3, 0.22));
      g.mat(MAT.METAL, st).cyl(0, 0, 0, 0.06, 0.06, 0.62, 'x', 8, false);
      for (const s of [-1, 1]) {
        g.mat(MAT.PAINT, 0x5f5e40).box(s * 0.33, 0.08, -0.25, 0.1, 0.42, 0.12).box(s * 0.33, 0.08, 0.3, 0.1, 0.42, 0.1);
        for (const y of [-0.05, 0.22]) {
          g.mat(MAT.PAINT, AU).cyl(s * 0.42, y, 0.08, 0.095, 0.095, 1.45, 'z', 8, false).mat(MAT.PAINT, 0x5a593d).cyl(s * 0.42, y, 0.76, 0.12, 0.12, 0.12, 'z', 8).cyl(s * 0.42, y, -0.62, 0.12, 0.12, 0.14, 'z', 8);
          g.mat(MAT.FLAT, 0xd8d5c6).cyl(s * 0.42, y, 0.823, 0.085, 0.085, 0.01, 'z', 8); at.push([s * 0.42, y, 0.84]);
        }
      }
      g.mat(MAT.PAINT, 0x626040).box(0, 0.22, 0.02, 0.28, 0.26, 0.36, { bevel: 0.03 }).mat(MAT.GLASS, 0x27323a).cyl(0, 0.24, 0.22, 0.09, 0.08, 0.06, 'z', 8);
    }
  }
  return { turret: t, gun: g, at };
}

/** Small search radar on a post, so an anti-air position can be told from the others at a glance. */
function radar(g: Geo, pact: boolean) {
  const x = -1.98, z = -1.0;
  g.mat(MAT.METAL, pact ? STEEL_E : STEEL); limb(g, [x, 0, z], [x, 2.45, z], 0.06, 0.045, 6);
  g.push(x, 2.6, z, -0.12, -0.35);
  if (pact) g.mat(MAT.PAINT, PACT).box(0, 0.1, 0, 0.62, 0.62, 0.12, { rz: Math.PI / 4 }).mat(MAT.FLAT, 0x2c2f32).box(0, 0.1, 0.065, 0.5, 0.5, 0.02, { rz: Math.PI / 4 });
  else g.mat(MAT.PAINT, AU).box(0, 0.08, 0, 1.0, 0.36, 0.1, { bevel: 0.03 }).mat(MAT.FLAT, 0xc8c4b0).box(0, 0.08, 0.055, 0.86, 0.24, 0.015).mat(MAT.METAL, STEEL).box(0, -0.12, -0.05, 0.16, 0.16, 0.18);
  g.pop();
}

function fort(kind: Kind, pact: boolean): (r: Rand) => Model {
  return r => {
    const hull = pact ? bastion(r, kind) : digger(r, kind); if (kind === 'aa') radar(hull, pact);
    const w = weapon(kind, pact), base = GUN_Y - 0.4;
    return {
      parts: [{ name: 'hull', geo: hull }, { name: 'turret', geo: w.turret, pivot: [0, base, 0], parent: 'hull' }, { name: 'gun', geo: w.gun, pivot: [0, 0.4, 0], parent: 'turret' }],
      muzzles: w.at.map(at => ({ part: 'gun', at })),
    };
  };
}

/** Four metres of straight wall along X. Ends are square so segments butt together. */
function wall(r: Rand): Model {
  const g = new Geo(), n = 6, l = 4 / n;
  g.mat(MAT.RUBBLE, 0x8a6b4a).profile([[-0.8, -0.25], [0.8, -0.25], [0.68, 0], [0.48, 0.06], [-0.48, 0.06], [-0.68, 0]], 0, 4);
  const row = (y: number, z: number, half: boolean) => {
    if (!half) for (let i = 0; i < n; i++) bagAt(g, r, -2 + l * (i + 0.5), y, z, 0, l * 1.1);
    else { for (let i = 1; i < n; i++) bagAt(g, r, -2 + l * i, y, z, 0, l * 1.1); for (const s of [-1, 1]) bagAt(g, r, s * (2 - l * 0.25), y, z, 0, l * 0.52); }
  };
  for (let c = 0; c < 5; c++) { const y = 0.04 + c * 0.2; if (c < 3) { row(y, 0.23 - c * 0.02, c % 2 === 1); row(y, -0.23 + c * 0.02, c % 2 === 0); } else row(y, jit(r, 0.02), c % 2 === 1); }
  // star pickets and a salvaged plank bracing the back
  g.mat(MAT.METAL, 0x4a3f33); for (const x of [-1.3, 0.05, 1.35]) g.box(x, 0.62, -0.5, 0.045, 1.3, 0.045, { rx: 0.1 }).mat(MAT.FLAT, 0xd8d5c6).box(x, 1.24, -0.437, 0.05, 0.08, 0.05, { rx: 0.1 }).mat(MAT.METAL, 0x4a3f33);
  g.mat(MAT.TIMBER, 0x8b7350).box(0.05, 0.78, -0.43, 3.3, 0.2, 0.05, { rx: 0.1, rz: 0.015 });
  return { parts: [{ name: 'hull', geo: g }] };
}

/** Three I-beams at right angles, standing on their ends, joined by gusset plates. */
function hedgehog(r: Rand): Model {
  const g = new Geo(), L = 1.95, tilt = Math.atan(Math.SQRT2);
  const beam = (rx: number, ry: number, off: V) => {
    const c = pick([0x6e5546, 0x765a47, 0x66544a], r);
    g.push(off[0], off[1], off[2], rx, ry).mat(MAT.METAL, c).box(0, 0, 0, 0.035, 0.17, L); for (const s of [-1, 1]) g.box(0, s * 0.095, 0, 0.19, 0.032, L);
    g.mat(MAT.METAL, 0x9a6844); for (const s of [-1, 1]) { const z = s * (L / 2 + 0.006); g.box(0, 0, z, 0.036, 0.17, 0.014).box(0, 0.095, z, 0.191, 0.033, 0.014).box(0, -0.095, z, 0.191, 0.033, 0.014); } // fresh torch cuts
    g.mat(MAT.FLAT, 0xd6d2c4); for (const s of [-1, 1]) g.box(0, s * 0.114, L * 0.4, 0.192, 0.008, 0.16);
    g.pop();
  };
  // body diagonal upright, so all three beams meet the ground at the same angle
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.3; beam(-(Math.PI / 2 - tilt), a, [Math.cos(a) * 0.085, 0, -Math.sin(a) * 0.085]); }
  g.mat(MAT.METAL, 0x5a4a40);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.3 + Math.PI / 3; g.push(0, 0, 0, 0, a).box(0, 0.17, 0.17, 0.32, 0.3, 0.03, { rx: -0.95 }).box(0, -0.17, -0.17, 0.32, 0.3, 0.03, { rx: -0.95 }).pop(); }
  let mn = Infinity; for (let i = 1; i < g.pos.length; i += 3) mn = Math.min(mn, g.pos[i]);
  return { parts: [{ name: 'hull', geo: new Geo().push(0, -mn, 0).add(g).pop() }] };
}

export const models: Record<string, (r: Rand) => Model> = {
  fort_mg: fort('mg', false), fort_at: fort('at', false), fort_aa: fort('aa', false),
  fort_mg_e: fort('mg', true), fort_at_e: fort('at', true), fort_aa_e: fort('aa', true),
  sandbags: wall, hedgehog,
};
