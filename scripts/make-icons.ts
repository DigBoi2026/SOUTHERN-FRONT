// usage: npx vite-node scripts/make-icons.ts     -> src/parts/v-icons.ts and out/icons.png
// Draws the icon of every vehicle and aircraft from its own 3D model, so an icon always looks like the thing it stands for and the two sides differ.
// Each is a three-tone stencil on the same 32 x 32 grid as the drawn icons: sunlit top, side, shadow, with a cut between turret, gun and hull.
// Run it again after changing a model.
import { writeFileSync } from 'node:fs';
import { MODELS } from '../src/parts';
import { UNITS } from '../src/sim/units';
import '../src/exts';
import { addKit } from '../src/render/fitted';
import type { Model } from '../src/render/kit';
import { flatten, png, rand } from './lib';

const U = 12, N = 32 * U, FACE: Record<string, number> = {};
const YAW = 0.62, PITCH = 0.3, LIGHT = [-0.35, 0.82, 0.45];   // seen from the front quarter, nose to the right
const group = (n: string) => (/rotor|^rot|blade|prop|fan/i.test(n) ? 4 : /gun|gat|barrel|kit/i.test(n) ? 3 : /turret|mount|mast|launch|pod|rack|dish|radar/i.test(n) ? 2 : 1);
type P2 = [number, number];
function icon(key: string): string | null {
  const fn = MODELS[key]; if (!fn) return null; const m: Model = fn(rand(7)), names: string[] = [];
  m.parts = m.parts.filter(p => !/kit|up\d|flash|lamp|stow|net/i.test(p.name)); 
  // aerials would shrink the vehicle to a toy, and full-size rotors would hide the airframe
  for (const p of m.parts) { const G = p.geo; if (group(p.name) === 4 && !key.endsWith('_e')) { let r = 0; for (let i = 0; i < G.pos.length; i += 3) r = Math.max(r, Math.hypot(G.pos[i], G.pos[i + 2])); if (r > 2.5) for (let i = 0; i < G.pos.length; i++) if (i % 3 !== 1) G.pos[i] *= 0.62; } for (let t = 0; t < G.pos.length; t += 9) { const e = [0, 1, 2].map(j => Math.max(G.pos[t + j], G.pos[t + 3 + j], G.pos[t + 6 + j]) - Math.min(G.pos[t + j], G.pos[t + 3 + j], G.pos[t + 6 + j])); if (e[1] > 0.55 && e[0] < 0.17 && e[2] < 0.17) for (let j = 0; j < 9; j++) G.pos[t + j] = G.pos[t + (j % 3)]; } }
  const g = flatten(m), nt = g.tris, part = new Uint8Array(nt); let q = 0; for (const p of m.parts) { names.push(p.name); const k = group(p.name); for (let i = 0; i < p.geo.tris; i++) part[q++] = k; }
  const cy = Math.cos(YAW), sy = Math.sin(YAW), cp = Math.cos(PITCH), sp = Math.sin(PITCH);
  // model +Z goes right and a little towards us
  const view = (x: number, y: number, z: number) => { const X = z * cy - x * sy, D = z * sy + x * cy; return [X, y * cp - D * sp, D * cp + y * sp]; };
  const V = new Float32Array(nt * 9); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let i = 0; i < nt * 3; i++) { const v = view(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]); V.set(v, i * 3); a0 = Math.min(a0, v[0]); a1 = Math.max(a1, v[0]); b0 = Math.min(b0, v[1]); b1 = Math.max(b1, v[1]); }
  const s = Math.min((30 * U) / (a1 - a0), (26 * U) / (b1 - b0)), ox = N / 2 - ((a0 + a1) / 2) * s, base = b1 * s - b0 * s, oy = N / 2 + base / 2 + b0 * s + U;
  const z = new Float32Array(N * N).fill(-1e9), tone = new Uint8Array(N * N), who = new Uint8Array(N * N), thin = new Uint8Array(N * N);
  for (let t = 0; t < nt; t++) {
    const o = t * 9, x0 = V[o] * s + ox, y0 = oy - V[o + 1] * s, x1 = V[o + 3] * s + ox, y1 = oy - V[o + 4] * s, x2 = V[o + 6] * s + ox, y2 = oy - V[o + 7] * s, A = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    const e1 = [0, 1, 2].map(j => g.pos[o + 3 + j] - g.pos[o + j]), e2 = [0, 1, 2].map(j => g.pos[o + 6 + j] - g.pos[o + j]); let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const L = Math.hypot(...n) || 1; n = n.map(v => v / L); const d = view(n[0], n[1], n[2]); if (d[2] < 0) n = n.map(v => -v); const vn = view(n[0], n[1], n[2]);
    const lum = (g.col[o] * 0.3 + g.col[o + 1] * 0.6 + g.col[o + 2] * 0.1), lit = vn[0] * LIGHT[0] + vn[1] * LIGHT[1] + vn[2] * LIGHT[2], T = lum < 0.022 ? 1 : lit > 0.62 ? 3 : lit > 0.16 ? 2 : 1;
    if (Math.abs(A) < 1e-6) continue; const xa = Math.max(0, Math.floor(Math.min(x0, x1, x2))), xb = Math.min(N - 1, Math.ceil(Math.max(x0, x1, x2))), ya = Math.max(0, Math.floor(Math.min(y0, y1, y2))), yb = Math.min(N - 1, Math.ceil(Math.max(y0, y1, y2)));
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const px = x + 0.5, py = y + 0.5, u = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / A, v = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / A, w = 1 - u - v; if (u < -0.02 || v < -0.02 || w < -0.02) continue; const D = u * V[o + 2] + v * V[o + 5] + w * V[o + 8], i = y * N + x; if (part[t] >= 3) thin[i] = part[t]; if (D <= z[i]) continue; z[i] = D; tone[i] = T; who[i] = part[t]; }
  }
  // fatten guns and rotor blades so they are still there at 19 pixels, and everything else by a hair
  const grow = (test: (i: number) => boolean, r: number, put: (i: number, j: number) => void) => { const src: number[] = []; for (let i = 0; i < N * N; i++) if (test(i)) src.push(i); for (const j of src) { const y = (j / N) | 0, x = j % N; for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { if (u * u + v * v > r * r) continue; const X = x + u, Y = y + v; if (X >= 0 && Y >= 0 && X < N && Y < N) put(Y * N + X, j); } } };
  const t0 = tone.slice(), w0 = who.slice(); grow(i => t0[i] > 0, 3, (i, j) => { if (!t0[i] && !tone[i]) { tone[i] = t0[j]; who[i] = w0[j]; } });
  const fat = new Uint8Array(N * N); grow(i => thin[i] > 0 && (w0[i] === thin[i]), 6, (i, j) => { fat[i] = Math.max(fat[i], thin[j]); }); for (let i = 0; i < N * N; i++) if (fat[i] && who[i] !== fat[i]) { who[i] = fat[i]; tone[i] = 3; } else if (fat[i] && who[i] === fat[i]) tone[i] = 3;
  // smooth the tones: what most of the neighbours are
  const R = 5; for (let pass = 0; pass < 3; pass++) { const c = tone.slice(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!c[i]) continue; const h = [0, 0, 0, 0]; for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const X = x + u, Y = y + v; if (X >= 0 && Y >= 0 && X < N && Y < N && who[Y * N + X] === who[i]) h[c[Y * N + X]]++; } h[0] = 0; tone[i] = h.indexOf(Math.max(...h)); } }
  // the stencil cut between groups, taken out of whatever is further back
  const cut = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!who[i]) continue; for (let v = -5; v <= 5; v++) for (let u = -5; u <= 5; u++) { const X = x + u, Y = y + v; if (u * u + v * v > 25 || X < 0 || Y < 0 || X >= N || Y >= N) continue; if (who[Y * N + X] > who[i]) cut[i] = 1; } }
  const layer = (lv: number) => { const b = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) b[i] = tone[i] >= lv && !cut[i] ? 1 : 0; return trace(clean(b, 110)); };
  const [l1, l2, l3] = [1, 2, 3].map(layer); FACE[key] = l1.length + l2.length + l3.length;
  return `<g fill="currentColor" fill-rule="evenodd"><path opacity=".42" d="${l1}"/><path opacity=".5" d="${l2}"/><path d="${l3}"/></g>`;
}
/** Drops specks and fills pinholes smaller than n pixels. */
function clean(b: Uint8Array, n: number): Uint8Array {
  const seen = new Uint8Array(N * N); for (let s = 0; s < N * N; s++) { if (seen[s]) continue; const v = b[s], st = [s], all = [s]; seen[s] = 1; while (st.length) { const i = st.pop()!, x = i % N; for (const j of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (j >= 0 && j < N * N && !seen[j] && b[j] === v) { seen[j] = 1; st.push(j); all.push(j); } } if (all.length < n) for (const i of all) b[i] = 1 - v; } return b;
}
/** Outline of a mask as simplified path data. */
function trace(b: Uint8Array): string {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] === 1, next = new Map<number, number[]>(), K = N + 1, add = (x0: number, y0: number, x1: number, y1: number) => { const k = y0 * K + x0, l = next.get(k); if (l) l.push(y1 * K + x1); else next.set(k, [y1 * K + x1]); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (at(x, y)) { if (!at(x, y - 1)) add(x, y, x + 1, y); if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1); if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1); if (!at(x - 1, y)) add(x, y + 1, x, y); }
  let d = ''; for (const s of [...next.keys()]) while (next.get(s)?.length) { const loop: P2[] = []; let k = s; do { loop.push([k % K, (k / K) | 0]); const l = next.get(k)!; k = l.pop()!; } while (k !== s && next.get(k)?.length); if (loop.length < 8) continue; const far = loop.reduce((a, p, i) => (Math.hypot(p[0] - loop[0][0], p[1] - loop[0][1]) > Math.hypot(loop[a][0] - loop[0][0], loop[a][1] - loop[0][1]) ? i : a), 0), p = [...slim(loop.slice(0, far + 1)).slice(0, -1), ...slim([...loop.slice(far), loop[0]]).slice(0, -1)]; if (p.length < 3) continue; const f = (v: number) => String(Math.round((v / U) * 10) / 10); d += 'M' + p.map(q => `${f(q[0])} ${f(q[1])}`).join('L') + 'Z'; }
  return d;
}
function slim(p: P2[]): P2[] { const [a, b] = [p[0], p[p.length - 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let k = 0, m = 0; for (let i = 1; i < p.length - 1; i++) { const e = Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L; if (e > m) { m = e; k = i; } } return m < 2.1 ? [a, b] : [...slim(p.slice(0, k + 1)).slice(0, -1), ...slim(p.slice(k))]; }

const out: string[] = [], keys: string[] = []; for (const [id, d] of Object.entries(UNITS)) if (d.cls === 'light' || d.cls === 'heavy' || d.cls === 'air') for (const key of [id, id + '_e']) { const s = icon(key); if (s) { out.push(`  ${key}: '${s}',`); keys.push(key); } }
writeFileSync('src/parts/v-icons.ts', `// Made by scripts/make-icons.ts from the 3D models. Do not edit by hand: change the model or the script and run it again.\nexport const VEHICLES: Record<string, string> = {\n${out.join('\n')}\n};\n`);
writeFileSync('out/icons.html', `<body style="background:#23281f;color:#e8dcb8;font:11px sans-serif;margin:12px">${out.map((o, i) => { const s = (n: number) => `<svg viewBox="0 0 32 32" width="${n}" height="${n}">${o.slice(o.indexOf("'") + 1, -2)}</svg>`; return `<div style="display:inline-block;width:150px;${keys[i].endsWith('_e') ? 'color:#ff7a3a' : ''}">${s(80)}${s(34)}${s(20)}<br>${keys[i]}</div>`; }).join('')}`);
console.log(keys.length, 'icons,', Math.round(out.join('').length / 1024), 'KB', JSON.stringify(FACE)); void png; void addKit;
