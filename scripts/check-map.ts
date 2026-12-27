// usage: npx vite-node scripts/check-map.ts <part-slug | builtin id>   -> validates and writes a top-down PNG to out/<slug>/map.png
import { mkdirSync, writeFileSync } from 'node:fs';
import { png } from './lib'; import { validateMap, extent } from '../src/sim/nav'; import { MAPS, S, segDist, type MapData } from '../src/sim/allmaps'; import { N, SIZE, cellAt } from '../src/sim/core'; import { heightAt } from '../src/sim/nav';
const slug = process.argv[2]; const m: MapData = MAPS[slug] ? MAPS[slug].make() : (await import(`../src/parts/${slug}.ts`)).make();
const W = 960, k = SIZE / W, rgb = new Uint8Array(W * W * 3), C: Record<number, number[]> = { [S.GRASS]: [104, 118, 62], [S.DIRT]: [150, 118, 82], [S.ASPHALT]: [72, 72, 76], [S.CONCRETE]: [150, 148, 140], [S.WATER]: [60, 96, 120], [S.CROP]: [206, 178, 92], [S.SAND]: [184, 104, 62], [S.BALLAST]: [110, 98, 90], [S.LAWN]: [84, 142, 66] };
const put = (x: number, y: number, c: number[]) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < W && y < W) for (let i = 0; i < 3; i++) rgb[(y * W + x) * 3 + i] = c[i]; };
for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const X = x * k, Z = y * k, l = 1 + (heightAt(m.h, X, Z) - heightAt(m.h, X + 4, Z + 4)) * 0.22; put(x, y, C[m.surf[cellAt(X, Z)]].map(v => Math.max(0, Math.min(255, v * l)))); }
for (const t of m.trees) for (let a = 0; a < 40; a++) { const r = 2.4 * t.s * Math.sqrt(a / 40), q = a * 2.4; put((t.x + Math.cos(q) * r) / k, (t.z + Math.sin(q) * r) / k, t.k === 3 ? [30, 60, 40] : [58, 84, 48]); }
for (const b of m.buildings) { const [w, d] = extent(b); for (let z = -d / 2; z < d / 2; z += k) for (let x = -w / 2; x < w / 2; x += k) put((b.x + x) / k, (b.z + z) / k, Math.abs(x) > w / 2 - 1 || Math.abs(z) > d / 2 - 1 ? [60, 30, 24] : [176, 92, 70]); }
for (const p of m.props) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) put(p.x / k + i, p.z / k + j, [230, 230, 235]);
const ring = (x: number, z: number, r: number, c: number[]) => { for (let a = 0; a < 1500; a++) for (let q = 0; q < 2; q++) put((x + Math.cos(a / 238) * r) / k + q, (z + Math.sin(a / 238) * r) / k + q, c); };
m.points.forEach(p => p.circles.forEach(c => ring(c.x, c.z, c.r, [255, 240, 120]))); ring(m.bases[0].x, m.bases[0].z, m.bases[0].r, [110, 220, 170]); ring(m.bases[1].x, m.bases[1].z, m.bases[1].r, [255, 110, 70]);
mkdirSync(`out/${slug}`, { recursive: true }); writeFileSync(`out/${slug}/map.png`, png(W, W, rgb));
const e = validateMap(m); console.log(`${m.name}: ${m.buildings.length} buildings, ${m.trees.length} trees, ${m.props.length} props, ${m.roads.length} roads -> out/${slug}/map.png`); for (const x of e) console.log('FAIL', x); if (!e.length) console.log('ok'); process.exit(e.length ? 1 : 0);
