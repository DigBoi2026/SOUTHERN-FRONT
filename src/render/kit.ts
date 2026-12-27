// Geometry kit shared by every model in the game.
// Axes: +Z is forward, +Y is up, units are metres. Looking forward, -X is the right-hand side.
import * as THREE from 'three';

/** Surface ids. The game's shaders decide how each one looks (camo, brick courses, corrugation, glass...). */
export const MAT = {
  // vehicles, soldiers and props
  PAINT: 0,     // team camouflage is applied over the vertex colour
  RUBBER: 1, METAL: 2, GLASS: 3, LIGHT: 4 /* emissive */, FABRIC: 5, FLAT: 6 /* plain vertex colour, no camo */, TRACK: 7 /* scrolls when moving */,
  // buildings (uv is in metres, so patterns come out at real scale)
  BRICK: 10, WEATHERBOARD: 11, CORRUGATED: 12, TILE: 13, CONCRETE: 14, WINDOW: 15 /* lit at night, breaks */, TIMBER: 16, RENDER: 17, BLUESTONE: 18, INTERIOR: 19, PMETAL: 20 /* painted metal */, SIGN: 21 /* flat bright colour */, RUBBLE: 22,
  // vegetation
  BARK: 30, LEAF: 31,
} as const;

export interface BoxOpt { rx?: number; ry?: number; rz?: number; /** chamfer in metres */ bevel?: number; /** top face scale in x and z, e.g. [0.8, 0.9] */ taper?: [number, number]; /** shift of the top face in x and z */ shear?: [number, number]; }
type V = [number, number, number];

export class Geo {
  pos: number[] = []; nor: number[] = []; uvs: number[] = []; col: number[] = []; mats: number[] = [];
  private m = new THREE.Matrix4(); private stack: THREE.Matrix4[] = [];
  private c = new THREE.Color(1, 1, 1); private mt = 0;
  private _v = new THREE.Vector3(); private _n = new THREE.Vector3();

  /** Set the surface and (optionally) colour for everything added next. Colour is sRGB hex. */
  mat(m: number, color?: number): this { this.mt = m; if (color !== undefined) this.c.setHex(color); return this; }
  color(hex: number): this { this.c.setHex(hex); return this; }
  /** Local transform for everything until pop(). Rotation in radians, order YXZ. */
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1): this {
    this.stack.push(this.m.clone());
    this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s)));
    return this;
  }
  pop(): this { this.m = this.stack.pop()!; return this; }
  /** Run fn twice, the second time mirrored left/right. */
  mirror(fn: () => void): this {
    fn(); this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().makeScale(-1, 1, 1)); fn(); return this.pop();
  }
  /** One triangle. Counter-clockwise seen from outside. Normals optional (flat if omitted). */
  tri(a: V, b: V, c: V, na?: V, nb?: V, nc?: V, ua?: [number, number], ub?: [number, number], uc?: [number, number]): this {
    const flip = this.m.determinant() < 0;
    if (flip) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; [ub, uc] = [uc, ub]; }
    const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], bx = c[0] - a[0], by = c[1] - a[1], bz = c[2] - a[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) return this;
    nx /= l; ny /= l; nz /= l; if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    const fn: V = [nx, ny, nz];
    const nm = new THREE.Matrix3().getNormalMatrix(this.m);
    const uv = (p: V): [number, number] => Math.abs(ny) > 0.75 ? [p[0], p[2]] : Math.abs(nx) > Math.abs(nz) ? [p[2], p[1]] : [p[0], p[1]];
    for (const [p, n, u] of [[a, na, ua], [b, nb, ub], [c, nc, uc]] as [V, V | undefined, [number, number] | undefined][]) {
      this._v.set(p[0], p[1], p[2]).applyMatrix4(this.m); this.pos.push(this._v.x, this._v.y, this._v.z);
      const q = n ?? fn; this._n.set(q[0], q[1], q[2]).applyMatrix3(nm).normalize(); this.nor.push(this._n.x, this._n.y, this._n.z);
      const t = u ?? uv(p); this.uvs.push(t[0], t[1]); this.col.push(this.c.r, this.c.g, this.c.b); this.mats.push(this.mt);
    }
    return this;
  }
  quad(a: V, b: V, c: V, d: V): this { return this.tri(a, b, c).tri(a, c, d); }
  /** Convex face with automatic outward winding relative to centre. */
  private face(pts: V[], ctr: V) {
    const [a, b, c] = pts; const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    let mx = 0, my = 0, mz = 0; for (const p of pts) { mx += p[0]; my += p[1]; mz += p[2]; }
    const s = n[0] * (mx / pts.length - ctr[0]) + n[1] * (my / pts.length - ctr[1]) + n[2] * (mz / pts.length - ctr[2]);
    const q = s < 0 ? [...pts].reverse() : pts;
    for (let i = 1; i < q.length - 1; i++) this.tri(q[0], q[i], q[i + 1]);
  }
  /** Box centred at x,y,z. w = X size, h = Y size, d = Z size. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, o: BoxOpt = {}): this {
    this.push(x, y, z, o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
    const b = Math.min(o.bevel ?? 0, w / 2.01, h / 2.01, d / 2.01), tp = o.taper ?? [1, 1], sh = o.shear ?? [0, 0];
    const P = (sx: number, sy: number, sz: number, ix: number, iy: number, iz: number): V => {
      const k = (sy * (h / 2 - iy)) / h + 0.5;   // 0 bottom .. 1 top
      return [sx * (w / 2 - ix) * (1 + (tp[0] - 1) * k) + sh[0] * k, sy * (h / 2 - iy), sz * (d / 2 - iz) * (1 + (tp[1] - 1) * k) + sh[1] * k];
    };
    const C: V = [sh[0] / 2, 0, sh[1] / 2], S = [-1, 1];
    for (const s of S) {
      this.face([P(s, -1, -1, 0, b, b), P(s, 1, -1, 0, b, b), P(s, 1, 1, 0, b, b), P(s, -1, 1, 0, b, b)], C);
      this.face([P(-1, s, -1, b, 0, b), P(1, s, -1, b, 0, b), P(1, s, 1, b, 0, b), P(-1, s, 1, b, 0, b)], C);
      this.face([P(-1, -1, s, b, b, 0), P(1, -1, s, b, b, 0), P(1, 1, s, b, b, 0), P(-1, 1, s, b, b, 0)], C);
    }
    if (b > 0) for (const s of S) for (const t of S) {
      this.face([P(s, t, -1, 0, b, b), P(s, t, 1, 0, b, b), P(s, t, 1, b, 0, b), P(s, t, -1, b, 0, b)], C);
      this.face([P(s, -1, t, 0, b, b), P(s, 1, t, 0, b, b), P(s, 1, t, b, b, 0), P(s, -1, t, b, b, 0)], C);
      this.face([P(-1, s, t, b, 0, b), P(1, s, t, b, 0, b), P(1, s, t, b, b, 0), P(-1, s, t, b, b, 0)], C);
      for (const u of S) this.face([P(s, t, u, 0, b, b), P(s, t, u, b, 0, b), P(s, t, u, b, b, 0)], C);
    }
    return this.pop();
  }
  /** Tapered cylinder centred at x,y,z along an axis. r0 = radius at the negative end, r1 = at the positive end. */
  cyl(x: number, y: number, z: number, r0: number, r1: number, len: number, axis: 'x' | 'y' | 'z' = 'y', seg = 12, caps = true): this {
    this.push(x, y, z);
    const M = (a: number, r: number, t: number): V => { const c = Math.cos(a) * r, s = Math.sin(a) * r; return axis === 'y' ? [s, t, c] : axis === 'x' ? [t, c, s] : [c, s, t]; };
    const sl = (r0 - r1) / len, h = len / 2;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2, na = M(a, 1, sl), nb = M(b, 1, sl);
      const u0 = (i / seg) * 6.283 * r0, u1 = ((i + 1) / seg) * 6.283 * r0;
      this.tri(M(a, r0, -h), M(b, r0, -h), M(b, r1, h), na, nb, nb, [u0, 0], [u1, 0], [u1, len]).tri(M(a, r0, -h), M(b, r1, h), M(a, r1, h), na, nb, na, [u0, 0], [u1, len], [u0, len]);
      if (caps) { if (r1 > 0) this.tri(M(0, 0, h), M(a, r1, h), M(b, r1, h)); if (r0 > 0) this.tri(M(0, 0, -h), M(b, r0, -h), M(a, r0, -h)); }
    }
    return this.pop();
  }
  /** Ellipsoid. */
  sphere(x: number, y: number, z: number, rx: number, ry = rx, rz = rx, seg = 10, rings = 6): this {
    this.push(x, y, z);
    const p = (i: number, j: number): V => { const t = (j / rings) * Math.PI, a = (i / seg) * Math.PI * 2; return [Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a)]; };
    const s = (v: V): V => [v[0] * rx, v[1] * ry, v[2] * rz], n = (v: V): V => { const q: V = [v[0] / rx, v[1] / ry, v[2] / rz], l = Math.hypot(...q); return [q[0] / l, q[1] / l, q[2] / l]; };
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = p(i, j), b = p(i, j + 1), c = p(i + 1, j + 1), d = p(i + 1, j);
      this.tri(s(a), s(b), s(c), n(a), n(b), n(c)); this.tri(s(a), s(c), s(d), n(a), n(c), n(d));
    }
    return this.pop();
  }
  /** Side profile extruded across the vehicle's width. profile = [z, y] points around the outline (any winding, may be concave). Best tool for hulls and gable roofs. x = centre, w = width. topW scales the width of points above y = wy. */
  profile(pts: [number, number][], x: number, w: number, o: { inset?: (z: number, y: number) => number } = {}): this {
    const sh = pts.map(p => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.area(sh) < 0) sh.reverse();
    const W = (p: THREE.Vector2) => w / 2 - (o.inset ? o.inset(p.x, p.y) : 0);
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(sh, [])) {
      const A = sh[a], B = sh[b], C = sh[c];
      this.tri([x - W(A), A.y, A.x], [x - W(B), B.y, B.x], [x - W(C), C.y, C.x]);
      this.tri([x + W(A), A.y, A.x], [x + W(C), C.y, C.x], [x + W(B), B.y, B.x]);
    }
    for (let i = 0; i < sh.length; i++) { const A = sh[i], B = sh[(i + 1) % sh.length]; this.quad([x - W(A), A.y, A.x], [x + W(A), A.y, A.x], [x + W(B), B.y, B.x], [x - W(B), B.y, B.x]); }
    return this;
  }
  /** Road wheel lying along X. */
  wheel(x: number, y: number, z: number, r: number, w: number, hub = 0x4a4a42): this {
    const k = this.mt, c = this.c.clone();
    this.mat(MAT.RUBBER, 0x17171a).cyl(x, y, z, r, r, w, 'x', 16).mat(MAT.METAL, hub).cyl(x, y, z, r * 0.58, r * 0.58, w + 0.06, 'x', 12).cyl(x, y, z, r * 0.2, r * 0.2, w + 0.14, 'x', 8);
    this.mt = k; this.c = c; return this;
  }
  /** Tracked running gear for one side: loop of track, road wheels, sprocket and idler. */
  track(x: number, zBack: number, zFront: number, yTop: number, width: number, wheels: number, r = 0.36, hub = 0x4a4a42): this {
    const k = this.mt, c = this.c.clone(), n = 0.08, zb = zBack + yTop * 0.45, zf = zFront - yTop * 0.45;
    this.mat(MAT.TRACK, 0x26241f);
    const lp: [number, number][] = [[zb, 0], [zf, 0], [zFront - 0.05, yTop * 0.52], [zFront - 0.18, yTop * 0.88], [zFront - 0.5, yTop], [zBack + 0.5, yTop], [zBack + 0.18, yTop * 0.88], [zBack + 0.05, yTop * 0.52]];
    let run = 0;
    for (let i = 0; i < lp.length; i++) {
      const a = lp[i], b = lp[(i + 1) % lp.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L;   // outward
      const ia: [number, number] = [a[0] - nx * n, a[1] - ny * n], ib: [number, number] = [b[0] - nx * n, b[1] - ny * n], x0 = x - width / 2, x1 = x + width / 2;
      this.tri([x0, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]], undefined, undefined, undefined, [0, run], [width, run + L], [0, run + L]).tri([x0, a[1], a[0]], [x1, a[1], a[0]], [x1, b[1], b[0]], undefined, undefined, undefined, [0, run], [width, run], [width, run + L]);
      this.quad([x0, ib[1], ib[0]], [x1, ib[1], ib[0]], [x1, ia[1], ia[0]], [x0, ia[1], ia[0]]);
      this.quad([x1, ia[1], ia[0]], [x1, ib[1], ib[0]], [x1, b[1], b[0]], [x1, a[1], a[0]]); this.quad([x0, ib[1], ib[0]], [x0, ia[1], ia[0]], [x0, a[1], a[0]], [x0, b[1], b[0]]);
      run += L;
    }
    for (let i = 0; i < wheels; i++) this.wheel(x, r + n, zb + 0.1 + ((zf - zb - 0.2) * i) / (wheels - 1), r, width * 0.8, hub);
    this.wheel(x, yTop * 0.6, zFront - 0.42, Math.min(r * 0.85, yTop * 0.36), width * 0.7, hub).wheel(x, yTop * 0.6, zBack + 0.42, Math.min(r * 0.85, yTop * 0.36), width * 0.7, hub);
    this.mt = k; this.c = c; return this;
  }
  /** Copy another Geo in at the current transform. */
  add(g: Geo): this {
    const nm = new THREE.Matrix3().getNormalMatrix(this.m);
    for (let i = 0; i < g.pos.length; i += 3) {
      this._v.set(g.pos[i], g.pos[i + 1], g.pos[i + 2]).applyMatrix4(this.m); this.pos.push(this._v.x, this._v.y, this._v.z);
      this._n.set(g.nor[i], g.nor[i + 1], g.nor[i + 2]).applyMatrix3(nm).normalize(); this.nor.push(this._n.x, this._n.y, this._n.z);
    }
    this.uvs.push(...g.uvs); this.col.push(...g.col); this.mats.push(...g.mats); return this;
  }
  get tris() { return this.pos.length / 9; }
  toBuffer(): THREE.BufferGeometry {
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    b.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2)); b.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    b.setAttribute('mat', new THREE.Float32BufferAttribute(this.mats, 1)); b.computeBoundingSphere(); b.computeBoundingBox(); return b;
  }
}

/** One rigid piece of a model. pivot is where it sits (relative to its parent's pivot); its geometry is authored around its own origin. */
export interface Part {
  name: string;                // see CONTRACTS.md for the names the game animates
  geo: Geo;
  pivot?: V;
  parent?: string;
}
export interface Model { parts: Part[]; /** muzzle position in the space of the part it belongs to */ muzzles?: { part: string; at: V }[]; /** exhaust position in hull space */ exhaust?: V; }
export interface BuildingModel { geo: Geo; /** where garrisoned soldiers appear: x, y, z and the yaw they face */ windows: [number, number, number, number][]; }
/** Seeded 0..1 random numbers. Never use Math.random in a model. */
export type Rand = () => number;
