// usage: npx vite-node scripts/check-model.ts <part-slug>     -> checks every model the part exports and writes PNG contact sheets to out/<slug>/
import { mkdirSync, writeFileSync } from 'node:fs';
import { flatten, png, rand, sheet } from './lib';
import { Geo } from '../src/render/kit';
const slug = process.argv[2]; const mod: any = await import(`../src/parts/${slug}.ts`); mkdirSync(`out/${slug}`, { recursive: true });
let bad = 0;
const report = (name: string, g: Geo, budget: number, extra = '') => {
  const nan = g.pos.some(v => !Number.isFinite(v)) || g.nor.some(v => !Number.isFinite(v)) || g.uvs.some(v => !Number.isFinite(v));
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; g.pos.forEach((v, i) => { mn[i % 3] = Math.min(mn[i % 3], v); mx[i % 3] = Math.max(mx[i % 3], v); });
  const f = (a: number[]) => a.map(v => v.toFixed(2)).join(', '); const err = [nan && 'NaN in geometry', g.tris > budget && `over budget (${budget})`, g.tris === 0 && 'empty'].filter(Boolean); if (err.length) bad++;
  const s = sheet(g); writeFileSync(`out/${slug}/${name}.png`, png(s.w, s.h, s.rgb));
  console.log(`${err.length ? 'FAIL' : 'ok  '} ${name}: ${g.tris} tris, min [${f(mn)}] max [${f(mx)}] ${extra} ${err.join('; ')} -> out/${slug}/${name}.png`);
};
for (const [k, fn] of Object.entries(mod.models ?? {})) { const m = (fn as any)(rand(7)); report(k, flatten(m), mod.budget ?? 6000, `parts: ${m.parts.map((p: any) => p.name).join(' ')}`); for (const z of m.muzzles ?? []) if (!m.parts.some((p: any) => p.name === z.part)) { bad++; console.log(`FAIL ${k}: muzzle on unknown part ${z.part}`); } }
for (const [k, fn] of Object.entries(mod.buildings ?? {})) for (const s of [1, 2, 3]) { const { KINDS } = await import('../src/sim/allmaps'); const i = (KINDS as any)[k]; const m = (fn as any)({ w: i.w, d: i.d, h: i.h }, rand(s * 97)); report(`${k}-${s}`, m.geo, 5000, `windows: ${m.windows.length} (footprint ${i.w} x ${i.d}, height ${i.h})`); if (i.cap && m.windows.length < 4) { bad++; console.log('FAIL needs at least 4 windows'); } }
process.exit(bad ? 1 : 0);
