// usage: npx vite-node scripts/check-details.ts <e-slug>   -> lists every fine detail in src/parts/<e-slug>.ts, checks it sits on the model, writes before/after sheets to out/<e-slug>/
import { mkdirSync, writeFileSync } from 'node:fs';
import { flatten, png, rand, sheet } from './lib';
import { addKit } from '../src/render/fitted'; import { outfit } from '../src/render/running'; import { addDetails } from '../src/render/details'; import { MODELS } from '../src/parts';
const slug = process.argv[2], mod: any = await import(`../src/parts/${slug}.ts`); mkdirSync(`out/${slug}`, { recursive: true }); let bad = 0, total = 0;
for (const [key, list] of Object.entries<any>(mod.details)) {
  const make = () => { const m = MODELS[key]?.(rand(7)); if (m) { addKit(key, m); outfit(key, m); m.parts = m.parts.filter((p: any) => p.name !== 'kit' && p.parent !== 'kit'); } return m; }; const m = make(); if (!m) { bad++; console.log(`FAIL ${key}: no such model`); continue; }
  const before = flatten(m).tris, names = new Set<string>(), box = (g: any) => { const a = [9e9, 9e9, 9e9, -9e9, -9e9, -9e9]; g.pos.forEach((v: number, i: number) => { a[i % 3] = Math.min(a[i % 3], v); a[3 + i % 3] = Math.max(a[3 + i % 3], v); }); return a; }, b0 = box(flatten(m));
  const got = addDetails(m, list), g = flatten(m), b1 = box(g), err: string[] = []; if (g.pos.some(v => !Number.isFinite(v))) err.push('NaN in geometry');
  for (const d of got) { if (names.has(d.n)) err.push(`"${d.n}" twice`); names.add(d.n); if (d.err) err.push(`"${d.n}" (${d.on}): ${d.err}`); else if (!d.tris) err.push(`"${d.n}" draws nothing`); if (d.missed) console.log(`     note ${key} "${d.n}": ${d.missed} probe(s) missed the surface`); }
  const add = g.tris - before; if (add > 2600) err.push(`${add} extra triangles (limit 2600)`); for (const i of [0, 2]) if (b1[i] < b0[i] - 0.3 || b1[i + 3] > b0[i + 3] + 0.3) err.push(`sticks out along ${'xyz'[i]}: ${b0[i].toFixed(2)}..${b0[i + 3].toFixed(2)} became ${b1[i].toFixed(2)}..${b1[i + 3].toFixed(2)}`); if (b1[1] < Math.min(0, b0[1]) - 0.02) err.push('goes below the ground');
  if (err.length) bad++; total += names.size; const s = sheet(g, 760, 520); writeFileSync(`out/${slug}/${key}.png`, png(s.w, s.h, s.rgb)); console.log(`${err.length ? 'FAIL' : 'ok  '} ${key}: ${names.size} details, +${add} tris (${before} before), moving ${m.parts.filter((p: any) => p.name.startsWith('mv_')).reduce((a: number, p: any) => a + p.geo.tris, 0)} tris ${err.join('; ')}`);
}
console.log(`total ${total} details, bad ${bad}`); process.exit(bad ? 1 : 0);
