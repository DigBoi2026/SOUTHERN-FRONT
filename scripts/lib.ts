import { deflateSync, crc32 } from 'node:zlib';
import { Geo, type Model } from '../src/render/kit';
import { Rng } from '../src/sim/core';
export const rand = (s: number) => { const r = new Rng(s); return () => r.next(); };
export function flatten(m: Model): Geo {
  const out = new Geo(), by = new Map(m.parts.map(p => [p.name, p]));
  for (const p of m.parts) {
    let x = 0, y = 0, z = 0, q: typeof p | undefined = p, n = 0;
    while (q && n++ < 10) { const v = q.pivot ?? [0, 0, 0]; x += v[0]; y += v[1]; z += v[2]; if (q.parent && !by.has(q.parent)) throw new Error(`part ${q.name}: unknown parent ${q.parent}`); q = q.parent ? by.get(q.parent) : undefined; }
    out.push(x, y, z).add(p.geo).pop();
  }
  return out;
}
export function png(w: number, h: number, rgb: Uint8Array): Buffer {
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  const ch = (t: string, d: Buffer) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(8 + b.length); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(crc32(b) >>> 0, 4 + b.length); return o; };
  const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', hd), ch('IDAT', deflateSync(raw)), ch('IEND', Buffer.alloc(0))]);
}
/** Software-rendered contact sheet: three-quarter front, three-quarter rear, side, front, top. */
export function sheet(g: Geo, W = 560, H = 380): { w: number; h: number; rgb: Uint8Array } {
  const views = [[0.65, 0.42], [Math.PI + 0.65, 0.42], [Math.PI / 2, 0.02], [0, 0.02], [0.0001, 1.55], [-0.65, 0.8]], cols = 3, rows = 2, rgb = new Uint8Array(W * cols * H * rows * 3).fill(150);
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < g.pos.length; i++) { mn[i % 3] = Math.min(mn[i % 3], g.pos[i]); mx[i % 3] = Math.max(mx[i % 3], g.pos[i]); }
  const c = mn.map((v, i) => (v + mx[i]) / 2);
  views.forEach(([yaw, pitch], vi) => {
    const ox = (vi % cols) * W, oy = Math.floor(vi / cols) * H, zb = new Float32Array(W * H).fill(-1e9), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const pr = (x: number, y: number, z: number) => { x -= c[0]; y -= c[1]; z -= c[2]; const X = x * cy - z * sy, Z = x * sy + z * cy; return [X, y * cp - Z * sp, y * sp + Z * cp]; };
    let ex = 1e-6, ey = 1e-6; for (let i = 0; i < g.pos.length; i += 3) { const p = pr(g.pos[i], g.pos[i + 1], g.pos[i + 2]); ex = Math.max(ex, Math.abs(p[0])); ey = Math.max(ey, Math.abs(p[1])); }
    const s = Math.min(W / 2.15 / ex, H / 2.15 / ey);
    for (let i = 0; i < g.pos.length; i += 9) {
      const p = [0, 3, 6].map(k => { const q = pr(g.pos[i + k], g.pos[i + k + 1], g.pos[i + k + 2]); return [W / 2 + q[0] * s, H / 2 - q[1] * s, q[2]]; });
      const ar = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]); if (ar >= -1e-9) continue;  // back-face culled, as in the game
      const x0 = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0]))), y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const w0 = ((p[1][0] - x) * (p[2][1] - y) - (p[1][1] - y) * (p[2][0] - x)) / ar, w1 = ((p[2][0] - x) * (p[0][1] - y) - (p[2][1] - y) * (p[0][0] - x)) / ar, w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue; const z = w0 * p[0][2] + w1 * p[1][2] + w2 * p[2][2], o = y * W + x; if (z <= zb[o]) continue; zb[o] = z;
        const nx = g.nor[i] * w0 + g.nor[i + 3] * w1 + g.nor[i + 6] * w2, ny = g.nor[i + 1] * w0 + g.nor[i + 4] * w1 + g.nor[i + 7] * w2, nz = g.nor[i + 2] * w0 + g.nor[i + 5] * w1 + g.nor[i + 8] * w2;
        const l = 0.38 + 0.25 * ny + 0.62 * Math.max(0, nx * 0.5 + ny * 0.62 + nz * 0.6), q = ((oy + y) * W * cols + ox + x) * 3;
        for (let k = 0; k < 3; k++) rgb[q + k] = Math.min(255, Math.pow(Math.max(0, g.col[i + k] * l * 1.25), 1 / 2.2) * 255);
      }
    }
  });
  return { w: W * cols, h: H * rows, rgb };
}
