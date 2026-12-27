import { PART } from '../src/parts';
// Renders every sound, loop and music track and reports level problems.
let bad = 0; const chk = (n: string, d: ArrayLike<number>, s: number, ms: number) => { let p = 0, e = 0, nan = 0; for (let i = 0; i < d.length; i++) { const v = d[i]; if (!Number.isFinite(v)) nan++; p = Math.max(p, Math.abs(v)); e += v * v; } const rms = Math.sqrt(e / d.length); const f = nan || p > 1.001 || p < 0.03; if (f) bad++; console.log(f ? 'BAD ' : 'ok  ', n.padEnd(20), s.toFixed(1) + 's', 'peak', p.toFixed(2), 'rms', rms.toFixed(3), 'render', ms + 'ms'); };
const rnd = Math.random; for (const [k, f] of Object.entries<any>(PART['a-sfx'].SFX)) { const t = Date.now(), d = f(32000, rnd); chk(k, d, d.length / 32000, Date.now() - t); }
for (const [k, f] of Object.entries<any>(PART['a-ambient'].LOOPS)) { const t = Date.now(), d = f(32000, rnd); chk('loop ' + k, d, d.length / 32000, Date.now() - t); }
for (const [k, f] of Object.entries<any>(PART['a-music'].MUSIC)) { const t = Date.now(); const [L] = f.render(22050, rnd); chk('music ' + k, L, f.seconds, Date.now() - t); } console.log('bad', bad);
