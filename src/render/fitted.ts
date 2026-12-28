import { Geo, MAT, type Model } from './kit'; import { TOP, type KitKind } from '../sim/levels'; import { WALKER } from '../sim/sides'; import { GAT } from '../parts/v-walker'; import { GUNNER_AT, gunnerGeo, legsGeo, lidAt, lidGeo, PACTGUN_MUZZLE, pactGunnerGeo, pactRoofgunGeo, ROOFGUN_MUZZLE, roofgunGeo } from './gunner';
/** Where each vehicle carries its top-level weapon: part, x, z, size. Height comes from the model itself, so it always sits on the roof. Pact vehicles are listed only where they differ. */
const AT: Record<string, [part: string, x: number, z: number, s?: number]> = {
  abrams: ['turret', -0.4, -1.85], abrams_e: ['turret', -0.2, -1.2], m1a1: ['turret', -0.4, -1.75], m1a1_e: ['turret', 0, -0.9], redback: ['turret', 0.75, -0.9], redback_e: ['hull', -1, -1.6], boxer: ['hull', 0, 1.2], boxer_e: ['hull', 0, -2.2],
  bushmaster: ['hull', -0.4, -0.62], bushmaster_e: ['hull', 0, -1.6], hawkei: ['hull', -0.56, 0.5, 0.68], hawkei_e: ['hull', 0, 0.75, 0.85], m113: ['hull', 0.3, -2.2], m113_e: ['hull', 0.5, -1.7], ute: ['hull', 0, 0.2, 0.75], ute_e: ['hull', 0, -1.4, 0.75], utegun: ['hull', 0, 0.2, 0.8], utegun_e: ['hull', 0, 1.3, 0.75],
  aegis_e: ['hull', 0.35, 1.6, 0.75], uteaa: ['hull', 0, 1.7, 0.85], uteaa_e: ['hull', 0, 1.6, 0.8], huntsman: ['turret', -0.55, -1.55], huntsman_e: ['turret', 0.8, -0.6], as10: ['hull', -0.72, 0.3], as10_e: ['hull', 0.7, 0.4], nasams: ['hull', -0.46, 0.25, 0.75], nasams_e: ['hull', 0, 0.6, 0.85], hercules: ['hull', -0.9, -0.6], swarm: ['hull', -0.55, 2.4],
};
/** Australian vehicles with a man in a roof hatch: part, hatch centre x, z, hole radius, height of a raised collar where the gun has to clear a neighbour. Each lines up with a hatch the model already has. */
const HATCH: Record<string, [part: string, x: number, z: number, r: number, lift?: number]> = {
  abrams: ['turret', 0.6, -0.42, 0.31], m1a1: ['turret', 0.6, -0.42, 0.31], boxer: ['turret', -0.44, -0.52, 0.31], redback: ['turret', -0.57, -0.86, 0.29], huntsman: ['turret', 0.8, -0.25, 0.32], m113: ['turret', 0.04, -0.16, 0.3],
  bushmaster: ['hull', 0.44, -2.62, 0.31], hawkei: ['hull', 0.42, -0.74, 0.28, 0.27], hercules: ['hull', 0.78, 2.1, 0.3], as10: ['hull', 0.72, 0.35, 0.33], nasams: ['hull', 0.36, 0.3, 0.29], swarm: ['hull', 0.55, 3.0, 0.31],
  // the Pact's: abrams on the turret roof, boxer at the commander's hatch, nasams on the cab, hercules on the casemate
  abrams_e: ['turret', -0.42, -0.45, 0.31], boxer_e: ['turret', -0.48, -0.6, 0.3], nasams_e: ['hull', 0.42, 0.0, 0.3], hercules_e: ['hull', 0.18, -0.2, 0.31],
};
/** Guns the models already carry at those hatches, taken off so that there is only one: x0, x1, y0, y1, z0, z1. */
const STRIP: Record<string, number[][]> = { abrams: [[0.45, 0.75, 0.84, 1.3, -0.35, 1.2, 2], [0.65, 0.84, 1, 1.2, -0.12, 0.15]], as10: [[0.2, 1.3, 3.335, 4, 0.36, 2.4]] }; STRIP.m1a1 = STRIP.abrams;
const POD: Record<string, [x: number, y: number, z: number, wing: number]> = { apache: [2.85, 1.25, 1.2, 0.5], apache_e: [3.57, 1.7, -0.5, 0.4], blackhawk: [2.5, 1.3, 0.6, 1.5], blackhawk_e: [3.2, 2.1, 1, 1.6], tiger: [2.5, 1.49, 0.3, 0.3], tiger_e: [2.9, 1.64, -0.25, 0.3], littlebird: [1.85, 0.54, 0.18, 0.4], littlebird_e: [1.0, 1.21, -0.6, 0.3] };
/** Highest surface of a part over a point. */
function top(g: Geo, x: number, z: number): number {
  let hi = -Infinity; const p = g.pos; for (let i = 0; i < p.length; i += 9) { const ax = p[i], az = p[i + 2], bx = p[i + 3], bz = p[i + 5], cx = p[i + 6], cz = p[i + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 0.02) continue; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u < 0 || v < 0 || u + v > 1) continue; hi = Math.max(hi, u * p[i + 1] + v * p[i + 4] + (1 - u - v) * p[i + 7]); } return hi;
}
/** Drops every triangle that lies wholly inside a box (x0, x1, y0, y1, z0, z1, and a surface id if only that one goes). */
function strip(g: Geo, b: number[]): void {
  const keep: number[] = []; for (let t = 0; t < g.mats.length; t += 3) { let all = b[6] === undefined || g.mats[t] === b[6]; for (let i = t * 3; all && i < t * 3 + 9; i++) { const a = (i % 3) * 2; all = g.pos[i] >= b[a] && g.pos[i] <= b[a + 1]; } if (!all) keep.push(t); }
  const pick = (v: number[], n: number) => { const o: number[] = []; for (const t of keep) for (let i = t * n; i < (t + 3) * n; i++) o.push(v[i]); return o; }; g.pos = pick(g.pos, 3); g.nor = pick(g.nor, 3); g.uvs = pick(g.uvs, 2); g.col = pick(g.col, 3); g.mats = pick(g.mats, 1);
}
/** Muzzle of each vehicle's `roofgun`, in that part's own space. Filled as models are fitted. */
export const roof: Record<string, [number, number, number] | undefined> = {};
/** Adds the gunner's hatch: `roofgun` (ring and .50 cal, turns about Y), `gunner` (the man, on the gun) and `lid` (shut at 0, open at -1.9 about X). */
function crewHatch(key: string, m: Model): void {
  if (key === 'ute') { m.parts.push({ name: 'gunlegs', geo: legsGeo(), pivot: [0, 0.98, -0.9], parent: 'turret' }, { name: 'gunner', geo: gunnerGeo(), pivot: [0, 1.01, -0.91], parent: 'turret' }); return; }
  const at = HATCH[key], e = key.endsWith('_e'); if (!at) return; const [part, x, z, r, lift = 0] = at, p = m.parts.find(q => q.name === part); if (!p) return; for (const b of STRIP[key] ?? []) strip(p.geo, b);
  const hs = Array.from({ length: 12 }, (_, i) => top(p.geo, x + Math.sin(i * 0.5236) * r * 0.7, z + Math.cos(i * 0.5236) * r * 0.7)).filter(Number.isFinite).sort((a, b) => a - b); if (!hs.length) return; const y = hs[hs.length >> 1] + 0.012 + lift, l = lidAt(r);
  m.parts.push({ name: 'roofgun', geo: e ? pactRoofgunGeo(r, lift) : roofgunGeo(r, lift), pivot: [x, y, z], parent: part }, { name: 'gunner', geo: e ? pactGunnerGeo() : gunnerGeo(), pivot: GUNNER_AT, parent: 'roofgun' }, { name: 'lid', geo: lidGeo(r), pivot: [x + l[0], y + l[1], z + l[2]], parent: part }); roof[key] = e ? PACTGUN_MUZZLE : ROOFGUN_MUZZLE;
}
function weapon(k: KitKind): { geo: Geo; muz: [number, number, number] } {
  const g = new Geo(), body = 0x6a6a4c, dark = 0x26282a; g.mat(MAT.METAL, 0x3a3c3a).cyl(0, 0.07, 0, 0.36, 0.3, 0.14, 'y', 12); g.mat(MAT.PAINT, body).box(0, 0.3, -0.02, 0.26, 0.36, 0.34, { bevel: 0.03 });
  if (k === 'mg') { g.box(0, 0.56, -0.05, 0.3, 0.24, 0.72, { bevel: 0.03 }).box(0.32, 0.5, -0.02, 0.26, 0.34, 0.42, { bevel: 0.03 }).box(-0.3, 0.56, 0.12, 0.22, 0.28, 0.32, { bevel: 0.03 }); g.mat(MAT.GLASS, 0x223038).box(-0.3, 0.57, 0.285, 0.14, 0.15, 0.02); g.mat(MAT.METAL, dark).cyl(0, 0.58, 0.95, 0.045, 0.045, 1.4, 'z', 8).cyl(0, 0.58, 0.5, 0.075, 0.075, 0.5, 'z', 8).cyl(0, 0.58, 1.66, 0.07, 0.07, 0.16, 'z', 8); g.mat(MAT.PAINT, body).box(0.3, 0.74, 0.34, 0.5, 0.5, 0.04).box(-0.3, 0.84, 0.34, 0.5, 0.3, 0.04); return { geo: g, muz: [0, 0.58, 1.76] }; }
  if (k === 'gl') { g.box(0, 0.58, -0.05, 0.36, 0.3, 0.66, { bevel: 0.03 }).box(0.4, 0.52, -0.05, 0.36, 0.4, 0.46, { bevel: 0.03 }).box(-0.33, 0.6, 0.1, 0.22, 0.28, 0.3, { bevel: 0.03 }); g.mat(MAT.GLASS, 0x223038).box(-0.33, 0.61, 0.255, 0.14, 0.15, 0.02); g.mat(MAT.METAL, dark).cyl(0, 0.6, 0.56, 0.085, 0.085, 0.62, 'z', 10).cyl(0, 0.6, 0.9, 0.115, 0.115, 0.12, 'z', 10); return { geo: g, muz: [0, 0.6, 0.98] }; }
  g.box(0, 0.56, 0, 0.24, 0.26, 0.4, { bevel: 0.03 }); g.mat(MAT.GLASS, 0x223038).box(0, 0.58, 0.205, 0.14, 0.14, 0.02); for (const x of [-0.32, 0.32]) { g.mat(MAT.PAINT, body).cyl(x, 0.64, 0, 0.135, 0.135, 1.5, 'z', 10); g.mat(MAT.METAL, dark).cyl(x, 0.64, 0.78, 0.16, 0.16, 0.12, 'z', 10).cyl(x, 0.64, -0.78, 0.16, 0.16, 0.12, 'z', 10); } return { geo: g, muz: [0.32, 0.64, 0.86] };
}
/** Six barrels round a hub, seen end on along Z from z = 0, for a gatling laser. Spun about Z by the view. */
function barrels(len: number, r: number, b: number): Geo {
  const g = new Geo(); g.mat(MAT.METAL, 0x34383c); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.cyl(Math.cos(a) * r, Math.sin(a) * r, len / 2, b, b, len, 'z', 7); }
  g.mat(MAT.METAL, 0x5b6066); for (const q of [0.06, 0.5, 0.93]) g.cyl(0, 0, len * q, r + b * 1.5, r + b * 1.5, 0.07, 'z', 12); g.mat(MAT.LIGHT, 0xff3040).cyl(0, 0, len * 0.42, r * 0.42, r * 0.42, len * 0.8, 'z', 8); return g;
}
/** Muzzle of the gatling laser a Pact vehicle carries from the start, in its `gat` part's own space. */
export const gat: Record<string, [number, number, number] | undefined> = {};
/** Tanks get a small turret of their own for it; the carrier and the flak robot have it on the gun they already aim. */
function gatling(key: string, m: Model): void {
  const own: Record<string, [x: number, z: number]> = { abrams_e: [0.42, -0.62], m1a1_e: [0.42, -0.55] }, q = own[key], t = m.parts.find(p => p.name === 'turret'); if (q && t) {
    const y = top(t.geo, q[0], q[1]); if (!Number.isFinite(y)) return; const g = new Geo(); g.mat(MAT.METAL, 0x3a3c3a).cyl(0, 0.06, 0, 0.32, 0.27, 0.12, 'y', 12).mat(MAT.PAINT, 0x596064).box(0, 0.24, -0.02, 0.2, 0.28, 0.3, { bevel: 0.03 }).box(0, 0.47, -0.08, 0.36, 0.3, 0.62, { bevel: 0.05 }).box(0.27, 0.45, -0.06, 0.18, 0.24, 0.4, { bevel: 0.03 }).mat(MAT.GLASS, 0x5a2320).box(-0.24, 0.5, 0.2, 0.13, 0.13, 0.05);
    m.parts.push({ name: 'gat', geo: g, pivot: [q[0], y - 0.02, q[1]], parent: 'turret' }, { name: 'spinG', geo: barrels(1.25, 0.11, 0.034), pivot: [0, 0.47, 0.22], parent: 'gat' }); gat[key] = [0, 0.47, 1.5];
  }
  if (key === 'bushmaster_e') m.parts.push({ name: 'spinG', geo: barrels(1.2, 0.13, 0.04), pivot: [0, 0.02, 0.5], parent: 'gun' });
  if (key === 'uteaa_e') for (const [n, x] of [['spinG', 0.6], ['spinH', -0.6]] as const) m.parts.push({ name: n, geo: barrels(1.15, 0.11, 0.032), pivot: [x, 0.139, 0.584], parent: 'gun' });
}
/** A Pact top-level weapon: gatling laser, twin-rail repeater, or a pair of rail lances. */
function pactWeapon(k: KitKind): { geo: Geo; muz: [number, number, number]; spin?: Geo } {
  const g = new Geo(), body = 0x596064, pale = 0x8d959a, dark = 0x26282a, arc = 0x9fd4ff; g.mat(MAT.METAL, 0x3a3c3a).cyl(0, 0.07, 0, 0.36, 0.3, 0.14, 'y', 12).mat(MAT.PAINT, body).box(0, 0.3, -0.02, 0.26, 0.36, 0.34, { bevel: 0.03 });
  if (k === 'mg') { g.box(0, 0.58, -0.1, 0.42, 0.36, 0.72, { bevel: 0.06 }).box(0.32, 0.54, -0.05, 0.22, 0.3, 0.46, { bevel: 0.03 }).mat(MAT.GLASS, 0x5a2320).box(-0.29, 0.62, 0.22, 0.15, 0.15, 0.06); return { geo: g, muz: [0, 0.58, 1.66], spin: barrels(1.4, 0.13, 0.04) }; }
  const L = k === 'gl' ? 1.3 : 1.9, X = k === 'gl' ? [0] : [-0.3, 0.3]; g.box(0, 0.58, -0.15, 0.34, 0.3, 0.6, { bevel: 0.04 }).mat(MAT.GLASS, 0x223038).box(-0.24, 0.64, 0.14, 0.14, 0.14, 0.05);
  for (const x of X) { g.mat(MAT.METAL, 0x5b6066); for (const s of [1, -1]) g.box(x, 0.6 + s * 0.075, L / 2 - 0.1, 0.1, 0.05, L); g.mat(MAT.LIGHT, arc).box(x, 0.6, L / 2 - 0.15, 0.04, 0.045, L - 0.25); for (let i = 0; i < 4; i++) g.mat(MAT.PAINT, i % 2 ? body : pale).box(x, 0.6, 0.12 + (i * (L - 0.5)) / 3, 0.19, 0.25, 0.12, { bevel: 0.02 }); g.mat(MAT.METAL, dark).box(x, 0.6, -0.3, 0.2, 0.24, 0.34, { bevel: 0.02 }); }
  return { geo: g, muz: [X[X.length - 1], 0.6, L] };
}
function pods(x: number, wing: number, e: boolean): Geo { const g = new Geo(), body = e ? 0x4d5458 : 0x52543c; g.mirror(() => { g.mat(MAT.PAINT, body).box(x - wing / 2, 0.24, -0.1, wing + 0.2, 0.1, 0.6, { bevel: 0.03 }).cyl(x, 0, 0, 0.27, 0.27, 1.7, 'z', 12); g.mat(MAT.METAL, 0x1c1e20).cyl(x, 0, 0.87, 0.23, 0.2, 0.06, 'z', 12).cyl(x, 0, -0.88, 0.2, 0.12, 0.1, 'z', 12); }); return g; }
/** Furthest out a part reaches on +X between two heights and two depths. */
function side(g: Geo, y0: number, y1: number, z0: number, z1: number): number { let x = 0; const p = g.pos; for (let i = 0; i < p.length; i += 3) if (p[i + 1] >= y0 && p[i + 1] <= y1 && p[i + 2] >= z0 && p[i + 2] <= z1) x = Math.max(x, p[i]); return x; }
function box(g: Geo) { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], p = g.pos; for (let i = 0; i < p.length; i++) { const a = i % 3; b[a] = Math.min(b[a], p[i]); b[a + 3] = Math.max(b[a + 3], p[i]); } return b; }
/** Jets whose belly hangs well clear of the ground: their armour goes by the body, not by the height above the wheels they no longer show. */
const RAISED = new Set(['tiger_e', 'littlebird_e']);
/** What the first two levels bolt on: side armour blocks, then a slat cage round the stern and turret. Hidden until earned. */
function extras(m: Model, e: boolean, air: boolean, low = 0) {
  const hull = m.parts[0], B = box(hull.geo), L = B[5] - B[2], H = B[4], a = new Geo(), c = new Geo(), body = e ? 0x7f868a : 0x8a8258, steel = e ? 0x9aa2a8 : 0xa79f86, band = e ? 0xe0672a : 0xd9c25a, zm = (B[2] + B[5]) / 2;
  if (air) { // door armour and belly plate, then stub tanks
    const y = low + (H - low) * 0.42, x = side(hull.geo, y - 0.4, y + 0.4, zm, zm + L * 0.3) + 0.05; a.mirror(() => { a.mat(MAT.PAINT, body).box(x, y, zm + L * 0.14, 0.12, 0.9, L * 0.2, { bevel: 0.03 }).mat(MAT.FLAT, band).box(x + 0.065, y + 0.28, zm + L * 0.14, 0.02, 0.14, L * 0.17); });
    c.mirror(() => { c.mat(MAT.PAINT, body).cyl(x + 0.45, y - 0.35, zm + L * 0.1, 0.26, 0.26, L * 0.2, 'z', 10).cyl(x + 0.45, y - 0.35, zm + L * 0.23, 0.26, 0.06, L * 0.06, 'z', 10).mat(MAT.METAL, 0x3a3c3e).box(x + 0.2, y - 0.2, zm + L * 0.1, 0.5, 0.08, 0.4).mat(MAT.FLAT, band).cyl(x + 0.45, y - 0.35, zm + L * 0.15, 0.27, 0.27, 0.16, 'z', 10); });
  } else {
    const y = H * 0.62, n = Math.max(3, Math.round((L * 0.62) / 0.85)), st = (L * 0.62) / n; a.mirror(() => { for (let i = 0; i < n; i++) { const z = zm + L * 0.31 - st * (i + 0.5), x = side(hull.geo, y - H * 0.2, y + H * 0.2, z - st, z + st) + 0.09; a.mat(MAT.PAINT, body).box(x, y, z, 0.2, H * 0.36, st - 0.1, { bevel: 0.04 }); a.mat(MAT.FLAT, band).box(x + 0.105, y + H * 0.1, z, 0.02, 0.07, st * 0.55); } });
    const fence = (g: Geo, x: number, z0: number, z1: number, y0: number, y1: number) => { const k = 5; g.mat(MAT.METAL, steel); g.mirror(() => { for (let i = 0; i < k; i++) g.box(x, y0 + ((y1 - y0) * i) / (k - 1), (z0 + z1) / 2, 0.06, 0.05, z1 - z0); for (const z of [z0, (z0 + z1) / 2, z1]) g.box(x, (y0 + y1) / 2, z, 0.07, y1 - y0 + 0.06, 0.07); }); for (let i = 0; i < k; i++) g.box(0, y0 + ((y1 - y0) * i) / (k - 1), z0, x * 2, 0.05, 0.06); for (const q of [-0.5, 0, 0.5]) g.box(x * q, (y0 + y1) / 2, z0, 0.07, y1 - y0 + 0.06, 0.07); };
    fence(c, side(hull.geo, H * 0.3, H, B[2], zm - L * 0.1) + 0.26, B[2] - 0.3, B[2] + L * 0.24, H * 0.42, H * 1.02);
    const t = m.parts.find(p => p.name === 'turret'); if (t) { const T = box(t.geo), q = new Geo(), h = T[4] - T[1]; fence(q, Math.max(T[3], -T[0]) + 0.28, T[2] - 0.28, T[2] + (T[5] - T[2]) * 0.55, T[1] + h * 0.15, T[1] + h * 0.72); m.parts.push({ name: 'up3', geo: q, pivot: [0, 0, 0], parent: 'turret' }); }
  }
  m.parts.push({ name: 'up1', geo: a, pivot: [0, 0, 0], parent: hull.name }, { name: 'up2', geo: c, pivot: [0, 0, 0], parent: hull.name });
}
/** Adds the top-level weapon to a vehicle's model as a part called "kit". It stays hidden until the vehicle earns it. Returns its muzzle, in the kit's own space. */
export function addKit(key: string, m: Model): [number, number, number] | undefined {
  const e = key.endsWith('_e'), id = key.replace(/_e$/, ''), k = TOP[id]; if (id === WALKER) { gat[key] = GAT; return; } /* it comes with both arms full and has no crew, no hull sides and no roof */ if (!k) return; extras(m, e, !!POD[key], RAISED.has(key) ? box(m.parts[0].geo)[1] : 0); crewHatch(key, m); gatling(key, m); if (POD[key]) { const [x, y, z, wing] = POD[key]; m.parts.push({ name: 'kit', geo: pods(x, wing, e), pivot: [0, y, z], parent: 'hull' }); return [x, 0, 0.95]; }
  const at = AT[key] ?? AT[id]; if (!at) return; const [part, x, z, s0 = 1] = at, s = s0 * 1.25, p = m.parts.find(q => q.name === part) ?? m.parts[0], h = top(p.geo, x, z), g = e ? pactWeapon(k.kind) : weapon(k.kind), out = new Geo(); if (!Number.isFinite(h)) return;
  out.push(0, 0, 0, 0, 0, 0, s); out.add(g.geo); out.pop(); m.parts.push({ name: 'kit', geo: out, pivot: [x, h - 0.02, z], parent: p.name }); if ('spin' in g && g.spin) { const c = new Geo(); c.push(0, 0, 0, 0, 0, 0, s); c.add(g.spin as Geo); c.pop(); m.parts.push({ name: 'spinK', geo: c, pivot: [0, 0.58 * s, 0.26 * s], parent: 'kit' }); } return g.muz.map(v => v * s) as [number, number, number];
}
