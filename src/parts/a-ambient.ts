// Synthesised ambient and engine loops.
// Everything is written into a ring: events that run past the end carry on at the start, and filters are warmed up on
// the tail of the buffer before their first output sample. The loop therefore has no seam at all, not even the level dip
// that a crossfade leaves in noise. `finish` then turns the ring so that it starts on a quiet, flat sample.
export type LoopId = 'birds_day' | 'night_crickets' | 'wind' | 'rain' | 'thunder_roll' | 'fire' | 'engine_diesel' | 'engine_turbine' | 'engine_hover' | 'tracks' | 'rotor' | 'distant_battle' | 'dust_wind' | 'siren_far' | 'generator' | 'geiger';
type R = () => number;
type Buf = Float32Array;
type Curve = Float32Array;
type Mode = 'lp' | 'hp' | 'bp';

const TAU = Math.PI * 2, PEAK = 0.6;
const ring = (sr: number, sec: number): Buf => new Float32Array(Math.round(sr * sec));
const span = (r: R, a: number, b: number) => a + (b - a) * r();
const smooth = (x: number) => { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * (3 - 2 * t); };

function white(n: number, r: R): Buf { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = r() * 2 - 1; return o; }

/** Add `src` into `out`, optionally shaped by a curve. */
function mix(out: Buf, src: Buf, gain: number, env?: Curve): Buf { for (let i = 0; i < out.length; i++) out[i] += src[i] * gain * (env ? env[i] : 1); return out; }

/** State-variable filter on a ring. Cutoff may be a curve; q is the resonance (0.7 is flat). */
function filt(x: Buf, sr: number, mode: Mode, fc: number | Curve, q = 0.7): Buf {
  const n = x.length, o = new Float32Array(n), warm = Math.min(n, sr | 0), k = 1 / q, top = sr * 0.45;
  let s1 = 0, s2 = 0, g = 0, a1 = 0, a2 = 0, a3 = 0;
  const tune = (f: number) => { g = Math.tan(Math.PI * Math.min(top, f) / sr); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; };
  if (typeof fc === 'number') tune(fc);
  for (let j = -warm; j < n; j++) {
    const i = j < 0 ? j + n : j;
    if (typeof fc !== 'number' && (j === -warm || (i & 15) === 0)) tune(fc[i]);
    const v3 = x[i] - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
    s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
    if (j >= 0) o[i] = mode === 'lp' ? v2 : mode === 'bp' ? k * v1 : x[i] - k * v1 - v2;
  }
  return o;
}

/** Slow random curve that meets itself at the loop point, scaled to exactly lo..hi. `waves` is the fastest wobble per loop. */
function drift(n: number, r: R, waves: number, lo: number, hi: number, shape = 1): Curve {
  const m = 512, c = new Float32Array(m), o = new Float32Array(n);
  for (let w = 1; w <= waves; w++) { const a = span(r, 0.4, 1) / Math.sqrt(w), p = r() * TAU; for (let i = 0; i < m; i++) c[i] += a * Math.sin(TAU * w * i / m + p); }
  let mn = Infinity, mx = -Infinity;
  for (const v of c) { if (v < mn) mn = v; if (v > mx) mx = v; }
  for (let i = 0; i < n; i++) { const p = i / n * m, j = p | 0, f = p - j, v = (c[j] * (1 - f) + c[(j + 1) % m] * f - mn) / (mx - mn); o[i] = lo + (hi - lo) * Math.pow(v, shape); }
  return o;
}

/** Struck resonance: a decaying sine starting at time t. */
function ping(out: Buf, sr: number, t: number, f: number, decay: number, amp: number) {
  if (f > sr * 0.45) return;
  const n = out.length, len = Math.min(n, (decay * 7 * sr) | 0), w = TAU * f / sr, d = Math.exp(-1 / (decay * sr)), c = 2 * d * Math.cos(w), e = d * d;
  let i = (Math.round(t * sr) % n + n) % n, y1 = 0, y2 = -amp * Math.sin(w) / d;
  for (let k = 0; k < len; k++) { const y = c * y1 - e * y2; out[i] += k < 24 ? y * k / 24 : y; y2 = y1; y1 = y; if (++i === n) i = 0; }
}

/** Burst of white noise with a soft attack and an exponential tail. */
function puff(out: Buf, sr: number, r: R, t: number, attack: number, decay: number, amp: number) {
  const n = out.length, len = Math.min(n, ((attack + decay * 6) * sr) | 0), d = Math.exp(-1 / (decay * sr)), at = Math.max(1, attack * sr);
  let i = (Math.round(t * sr) % n + n) % n, e = amp;
  for (let k = 0; k < len; k++) { let g: number; if (k < at) g = amp * k / at; else { g = e; e *= d; } out[i] += g * (r() * 2 - 1); if (++i === n) i = 0; }
}

/** Free-form voice: `fn` gets seconds since the start and progress 0..1. */
function voice(out: Buf, sr: number, t: number, dur: number, fn: (t: number, u: number) => number) {
  const n = out.length, len = Math.min(n, (dur * sr) | 0); let i = (Math.round(t * sr) % n + n) % n;
  for (let k = 0; k < len; k++) { out[i] += fn(k / sr, k / len); if (++i === n) i = 0; }
}

/** Open-air distance: the dry sound plus a sparse scatter of darker reflections that die away over `sec`. */
function air(x: Buf, sr: number, r: R, dry: number, wet: number, sec: number, dark: number, taps = 36): Buf {
  const n = x.length, o = new Float32Array(n), l = filt(x, sr, 'lp', dark);
  for (let i = 0; i < n; i++) o[i] = x[i] * dry;
  for (let k = 0; k < taps; k++) {
    const t = 0.018 + sec * Math.pow((k + r()) / taps, 1.35), g = wet * Math.exp(-3.4 * t / sec) * (r() < 0.5 ? -1 : 1) / Math.sqrt(taps) * 2;
    let j = (n - Math.round(t * sr) % n) % n;
    for (let i = 0; i < n; i++) { o[i] += l[j] * g; if (++j === n) j = 0; }
  }
  return o;
}

/** Steady tone that completes a whole number of cycles per loop, with a phase wobble (in radians) from a curve. */
function tone(out: Buf, sr: number, f: number, amp: number, wob?: Curve, depth = 0, env?: Curve) {
  if (f > sr * 0.45) return;
  const n = out.length, w = TAU * Math.round(f * n / sr) / n;
  for (let i = 0; i < n; i++) out[i] += amp * (env ? env[i] : 1) * Math.sin(w * i + (wob ? wob[i] * depth : 0));
}

/** Remove rumble below hearing, tame stray peaks, set the level, and turn the ring to its calmest sample. */
function finish(x: Buf, sr: number, tame = 0, floor = 28): Buf {
  const n = x.length, top = (b: Buf) => { let m = 1e-9; for (const v of b) { const a = Math.abs(v); if (a > m) m = a; } return m; };
  let h = filt(x, sr, 'hp', floor);
  // Squashing a lopsided wave shifts its centre, so the second pass takes that offset out again.
  if (tame > 0) { const k = tame / top(h); for (let i = 0; i < n; i++) h[i] = Math.tanh(h[i] * k); h = filt(h, sr, 'hp', floor * 0.6); }
  const pk = top(h);
  let best = 0, score = Infinity;
  for (let i = 0; i < n; i++) { const a = h[(i + n - 2) % n], b = h[(i + n - 1) % n], c = h[i], d = h[(i + 1) % n], s = Math.abs(c) + 5 * Math.abs(c - b) + 0.3 * (Math.abs(b - a) + Math.abs(d - c)); if (s < score) { score = s; best = i; } }
  const o = new Float32Array(n), g = PEAK / pk;
  for (let i = 0; i < n; i++) o[i] = h[(i + best) % n] * g;
  return o;
}

// ---------------------------------------------------------------- birds

/** One syllable: length, gap after, then three pitches for each side of the syrinx (0 = that side is silent), and a throaty tremble. */
type Syl = [dur: number, gap: number, a0: number, a1: number, a2: number, b0: number, b1: number, b2: number, trem?: number];
const CAROL_A: Syl[] = [
  [0.10, 0.030, 1180, 1420, 1390, 0, 0, 0],
  [0.36, 0.018, 1560, 1240, 980, 905, 790, 735],
  [0.17, 0.012, 930, 1330, 1160, 660, 720, 700],
  [0.25, 0.016, 1790, 1540, 1080, 1040, 900, 800],
  [0.13, 0.010, 860, 1190, 960, 0, 0, 0],
  [0.13, 0.010, 1010, 1380, 1090, 690, 760, 700],
  [0.14, 0.012, 880, 1230, 930, 640, 690, 650],
  [0.30, 0.020, 1260, 1610, 1340, 820, 1010, 880, 0.35],
  [0.62, 0.000, 1380, 1130, 840, 1010, 790, 630, 0.5],
];
const CAROL_B: Syl[] = [
  [0.22, 0.020, 1120, 1360, 1290, 840, 860, 790],
  [0.15, 0.012, 1640, 1290, 1020, 0, 0, 0],
  [0.15, 0.012, 980, 1310, 1050, 720, 780, 730],
  [0.15, 0.012, 1590, 1240, 990, 760, 720, 690],
  [0.44, 0.016, 1210, 1480, 1170, 900, 1080, 830, 0.4],
  [0.52, 0.000, 1050, 1290, 890, 700, 840, 610, 0.3],
];
function magpie(out: Buf, sr: number, t: number, song: Syl[], pitch: number, amp: number, r: R) {
  const bend = (u: number, a: number, b: number, c: number) => u < 0.45 ? a * Math.pow(b / a, smooth(u / 0.45)) : b * Math.pow(c / b, smooth((u - 0.45) / 0.55));
  for (const [dur, gap, a0, a1, a2, b0, b1, b2, trem = 0.12] of song) {
    let pa = 0, pb = r() * TAU; const k = pitch * span(r, 0.985, 1.015), rate = span(r, 24, 31), breath = span(r, 0.010, 0.022);
    voice(out, sr, t, dur, (s, u) => {
      const shake = Math.sin(TAU * rate * s), e = smooth(u * dur / 0.022) * smooth((1 - u) * dur / 0.05) * (0.72 + 0.28 * Math.sin(Math.PI * Math.min(1, u * 1.25)));
      pa += TAU * k * bend(u, a0, a1, a2) * (1 + 0.006 * shake) / sr;
      let y = Math.sin(pa) + 0.13 * Math.sin(2 * pa + 0.4) + 0.045 * Math.sin(3 * pa);
      if (b0) { pb += TAU * k * bend(u, b0, b1, b2) * (1 - 0.007 * shake) / sr; const b = Math.sin(pb) + 0.2 * Math.sin(2 * pb) + 0.05 * Math.sin(3 * pb); y = 0.62 * y + 0.58 * b + 0.16 * y * b; }
      return amp * e * (y * (1 - trem * (0.5 + 0.5 * shake)) + breath * (r() * 2 - 1));
    });
    t += dur + gap;
  }
}
/** Laughing kookaburra: a low chuckle that climbs into the full laugh and runs down again. */
function kookaburra(out: Buf, sr: number, t: number, amp: number, r: R) {
  const N = 23;
  for (let i = 0; i < N; i++) {
    const p = i / (N - 1), swell = Math.pow(Math.sin(Math.PI * Math.min(1, 0.09 + p * 0.95)), 0.8), haa = p > 0.34 && p < 0.8, f = 430 + 430 * swell + (haa && i % 2 ? 110 : 0), dur = haa ? 0.115 : 0.078;
    let ph = 0; const j = span(r, 0.97, 1.03);
    voice(out, sr, t, dur, (s, u) => {
      ph += TAU * f * j * (haa ? 0.82 + 0.36 * Math.sin(Math.PI * Math.min(1, u * 1.15)) : 1.12 - 0.3 * u) / sr;
      const y = Math.sin(ph) + 0.62 * Math.sin(2 * ph + 0.5) + 0.42 * Math.sin(3 * ph + 1.1) + 0.2 * Math.sin(4 * ph) + 0.1 * Math.sin(5 * ph);
      return amp * swell * smooth(u * 7) * smooth((1 - u) * 3) * y * (1 + 0.35 * Math.sin(TAU * 62 * s)) * 0.5;
    });
    t += (haa ? 0.158 : 0.118) * span(r, 0.96, 1.04);
  }
}
/** Red wattlebird: a hoarse, coughing "yac-a-yac". */
function wattlebird(out: Buf, sr: number, t: number, amp: number, r: R) {
  for (const [at, dur, f] of [[0, 0.105, 1500], [0.15, 0.05, 1180], [0.225, 0.125, 1620]]) {
    let ph = 0, h = 0;
    voice(out, sr, t + at, dur, (s, u) => {
      ph += TAU * f * (0.86 + 0.24 * Math.sin(Math.PI * Math.pow(u, 0.7))) / sr; h += 0.5 * ((r() * 2 - 1) - h);
      return amp * smooth(u * 9) * Math.pow(1 - u, 0.7) * (0.55 + 0.45 * Math.sin(TAU * 118 * s)) * (Math.sin(ph + 1.5 * h) + 0.55 * Math.sin(2 * ph) + 0.25 * Math.sin(3 * ph) + 0.7 * h);
    });
  }
}

// ---------------------------------------------------------------- loops

export const LOOPS: Record<LoopId, (sr: number, r: () => number) => Float32Array> = {
  // Morning in the paddock: one magpie close by, another answering across the fence, a kookaburra well off.
  birds_day(sr, r) {
    const near = ring(sr, 10), far = ring(sr, 10), n = near.length;
    magpie(near, sr, 0.3, CAROL_A, 1, 0.5, r);
    magpie(near, sr, 8.05, CAROL_B.slice(3), 0.97, 0.3, r);
    magpie(far, sr, 2.15, CAROL_B, 1.1, 0.42, r);
    kookaburra(far, sr, 4.35, 0.36, r);
    wattlebird(near, sr, 3.95, 0.085, r); wattlebird(near, sr, 4.5, 0.07, r); wattlebird(far, sr, 7.6, 0.17, r);
    const out = air(near, sr, r, 1, 0.24, 0.5, 2600, 22);
    mix(out, air(filt(far, sr, 'lp', 2600), sr, r, 0.5, 0.34, 1.0, 1700, 26), 1);
    mix(out, filt(white(n, r), sr, 'bp', 420, 0.5), 0.012, drift(n, r, 4, 0.4, 1));
    mix(out, filt(white(n, r), sr, 'bp', 5200, 1.2), 0.006, drift(n, r, 6, 0.3, 1));
    return finish(out, sr, 0.8, 90);
  },
  // Three kinds of cricket at their own steady rates, and a boobook that calls a few times and then listens.
  night_crickets(sr, r) {
    const out = ring(sr, 10), n = out.length, T = n / sr, owl = ring(sr, 10);
    const chirper = (f: number, chirps: number, pulses: number, gap: number, len: number, amp: number) => {
      const ph = r(), swell = drift(n, r, 3, 0.55, 1);
      for (let c = 0; c < chirps; c++) {
        const t = (c + ph) * T / chirps + span(r, -0.012, 0.012), a = amp * swell[Math.min(n - 1, (c / chirps * n) | 0)];
        for (let p = 0; p < pulses; p++) { const fp = f * (1 - 0.006 * p), g = a * (0.6 + 0.4 * (p + 1) / pulses); voice(out, sr, t + p * gap, len, (s, u) => g * Math.sin(Math.PI * u) ** 2 * (Math.sin(TAU * fp * s) + 0.07 * Math.sin(TAU * 2 * fp * s))); }
      }
    };
    chirper(3920, 19, 4, 0.030, 0.021, 0.20); chirper(4310, 23, 3, 0.027, 0.019, 0.12); chirper(3610, 14, 5, 0.034, 0.023, 0.09); chirper(4680, 27, 3, 0.024, 0.017, 0.05);
    // Continuous trill of tree crickets behind them.
    const am = new Float32Array(n), w1 = TAU * 410 / n, slow = drift(n, r, 3, 0.4, 1);
    for (let i = 0; i < n; i++) am[i] = slow[i] * Math.pow(0.5 + 0.5 * Math.sin(w1 * i), 1.5);
    tone(out, sr, 2870, 0.020, drift(n, r, 5, 0, 1), 9, am); tone(out, sr, 2935, 0.012, drift(n, r, 5, 0, 1), 9, slow);
    mix(out, filt(white(n, r), sr, 'bp', 6400, 2), 0.02, slow);
    for (const [t, a] of [[1.1, 0.85], [3.45, 1], [5.85, 0.92]]) {
      // "boo-book": the second note is lower and clipped short.
      for (const [at, dur, f0, f1, g] of [[0, 0.30, 730, 765, 1], [0.43, 0.23, 640, 575, 0.85]]) {
        let ph = 0; voice(owl, sr, t + at, dur, (s, u) => { ph += TAU * (f0 + (f1 - f0) * smooth(u) + 5 * Math.sin(TAU * 11 * s)) / sr; return a * g * smooth(u * dur / 0.045) * smooth((1 - u) * dur / 0.07) * (Math.sin(ph) + 0.1 * Math.sin(2 * ph) + 0.03 * Math.sin(3 * ph) + 0.012 * (r() * 2 - 1)); });
      }
    }
    mix(out, air(owl, sr, r, 0.7, 0.42, 1.2, 1300), 0.19);
    mix(out, filt(white(n, r), sr, 'bp', 260, 0.5), 0.02, drift(n, r, 3, 0.3, 1));
    return finish(out, sr, 0.7, 60);
  },
  // Open-country wind with leaves turning over in the gusts.
  wind(sr, r) {
    const out = ring(sr, 10), n = out.length, gust = drift(n, r, 6, 0.22, 1, 1.4), src = white(n, r), cut = new Float32Array(n), howl = new Float32Array(n);
    for (let i = 0; i < n; i++) { cut[i] = 170 + 520 * gust[i]; howl[i] = 430 + 330 * gust[i]; }
    mix(out, filt(filt(src, sr, 'lp', cut, 0.6), sr, 'lp', 900), 1, gust);
    mix(out, filt(white(n, r), sr, 'bp', howl, 7), 0.55, gust);
    const leaf = new Float32Array(n), fl = drift(n, r, 40, 0.35, 1); for (let i = 0; i < n; i++) leaf[i] = gust[i] * gust[i] * fl[i];
    mix(out, filt(white(n, r), sr, 'bp', 3400, 0.6), 0.16, leaf);
    return finish(out, sr, 1.1, 45);
  },
  // Steady rain on dirt and leaves, with fatter drops hitting a tin roof somewhere to the side.
  rain(sr, r) {
    const out = ring(sr, 8), n = out.length, T = n / sr, body = drift(n, r, 5, 0.82, 1);
    mix(out, filt(filt(white(n, r), sr, 'hp', 1100), sr, 'lp', 7200), 0.17, body);
    mix(out, filt(white(n, r), sr, 'bp', 520, 0.5), 0.13, body);
    for (let i = 0; i < 3600; i++) { const a = Math.pow(r(), 3); ping(out, sr, r() * T, span(r, 1500, 7500), span(r, 0.0007, 0.0026), 0.05 + 0.26 * a); }
    for (let i = 0; i < 150; i++) { const t = r() * T, a = 0.03 + 0.11 * r() * r(), f = span(r, 340, 620); ping(out, sr, t, f, 0.010, a * 0.7); ping(out, sr, t, f * 2.67, 0.010, a * 0.8); ping(out, sr, t, f * 4.3, 0.005, a * 0.6); }
    return finish(out, sr, 1.5, 80);
  },
  // One long roll: a tearing onset, several heavy lumps, a slow mutter, then quiet before it comes round again.
  thunder_roll(sr, r) {
    const src = ring(sr, 10), n = src.length, crack = ring(sr, 10), cut = new Float32Array(n), out = new Float32Array(n), len = 7.6, t0 = 0.5;
    const lumps: [number, number, number, number][] = [[0, 0.04, 0.45, 0.9]];
    let t = 0.3; while (t < 5.2) { lumps.push([t, span(r, 0.05, 0.22), span(r, 0.3, 0.75), span(r, 0.45, 1) * Math.exp(-t / 3.2)]); t += span(r, 0.22, 0.75); }
    for (const [at, a, d, g] of lumps) puff(src, sr, r, t0 + at, a, d, g);
    for (let i = 0; i < 34; i++) { const at = Math.pow(r(), 1.8) * 0.9; puff(crack, sr, r, t0 + at, 0.002, span(r, 0.008, 0.035), (1 - at) * span(r, 0.2, 0.7)); }
    for (let i = 0; i < n; i++) { const s = i / sr - t0; cut[i] = s < 0 ? 110 : 90 + 460 * Math.exp(-s / 1.7); }
    const low = filt(filt(src, sr, 'lp', cut, 0.8), sr, 'lp', 1100);
    mix(out, low, 1); mix(out, filt(src, sr, 'bp', 190, 0.8), 0.3); mix(out, filt(crack, sr, 'bp', 780, 0.6), 0.32);
    const w = air(out, sr, r, 1, 0.45, 1.3, 260, 28);
    for (let i = 0; i < n; i++) { const s = i / sr - t0; w[i] *= s < 0 ? 0 : 1 - smooth((s - len + 2.2) / 2.2); }
    return finish(w, sr, 1.6, 26);
  },
  // Grass and timber alight: a breathing roar, busy small crackle in flurries, and the odd branch letting go.
  fire(sr, r) {
    const out = ring(sr, 9), n = out.length, T = n / sr, roar = drift(n, r, 22, 0.35, 1), busy = drift(n, r, 9, 0.05, 1, 1.6), snap = ring(sr, 9), pop = ring(sr, 9);
    mix(out, filt(white(n, r), sr, 'lp', 260, 0.8), 0.6, roar);
    mix(out, filt(white(n, r), sr, 'bp', 800, 0.5), 0.10, roar);
    mix(out, filt(white(n, r), sr, 'hp', 3200), 0.022, busy);
    for (let i = 0; i < 1100; i++) { const t = r() * T; if (r() > busy[(t * sr) | 0]) continue; const a = Math.pow(r(), 4); puff(snap, sr, r, t, 0.0003, span(r, 0.0006, 0.003), 0.10 + 0.9 * a); }
    for (let i = 0; i < 13; i++) { const t = r() * T, a = span(r, 0.35, 0.8); puff(pop, sr, r, t, 0.0004, 0.007, a); ping(out, sr, t, span(r, 420, 950), 0.007, a * 0.2); if (r() < 0.6) for (let k = 0; k < 6; k++) puff(snap, sr, r, t + span(r, 0.02, 0.22), 0.0003, 0.0015, a * r()); }
    mix(out, filt(snap, sr, 'hp', 1400), 0.6); mix(out, filt(pop, sr, 'bp', 1500, 0.7), 0.8);
    return finish(out, sr, 1.5, 40);
  },
  // Six-cylinder turbo diesel at a working 1300 rpm. Each cylinder has its own slightly wrong timing and weight.
  engine_diesel(sr, r) {
    const out = ring(sr, 6), n = out.length, T = n / sr, cycles = 65, cyl = Array.from({ length: 6 }, () => ({ a: span(r, 0.8, 1.1), d: span(r, -0.0005, 0.0005), k: span(r, 0.6, 1.2) })), hunt = drift(n, r, 3, -0.004, 0.004), knock = ring(sr, 6);
    for (let c = 0; c < cycles; c++) for (let p = 0; p < 6; p++) {
      const y = cyl[p], b = (c + p / 6) * T / cycles, t = b + y.d + hunt[Math.min(n - 1, (b * sr) | 0)] + span(r, -0.0011, 0.0011), a = y.a * span(r, 0.75, 1.15);
      ping(out, sr, t, 74, 0.012, a * 0.26); ping(out, sr, t + 0.0008, 158, 0.009, a * 0.50); ping(out, sr, t + 0.0012, 290, 0.006, a * 0.3); ping(out, sr, t + 0.0014, 540, 0.0035, a * 0.16);
      puff(knock, sr, r, t + 0.002, 0.0004, 0.0028, y.k * span(r, 0.7, 1.2)); ping(knock, sr, t + 0.002, 1750 + 90 * p, 0.0022, y.k * 0.5);
    }
    mix(out, filt(knock, sr, 'bp', 1900, 0.8), 0.42);
    mix(out, filt(white(n, r), sr, 'bp', 480, 0.5), 0.14); mix(out, filt(white(n, r), sr, 'bp', 2300, 0.8), 0.04);
    mix(out, filt(white(n, r), sr, 'lp', 170), 0.4); // the weight of the block instead of a turbo whistle
    return finish(out, sr, 1.0, 38);
  },
  // A tank's gas turbine from outside: a deep furnace roar through the louvres, the exhaust fluttering, and the final drive grinding under it. No whine: nothing here holds a note above the bass.
  engine_turbine(sr, r) {
    const out = ring(sr, 7), n = out.length, T = n / sr, breathe = drift(n, r, 6, 0.7, 1), flut = new Float32Array(n), slow = drift(n, r, 9, -1, 1), dirt = ring(sr, 7), w = TAU * 77 / n;
    for (let i = 0; i < n; i++) flut[i] = breathe[i] * (0.72 + 0.28 * Math.sin(w * i + 2.6 * slow[i]));
    mix(out, filt(white(n, r), sr, 'lp', 150, 0.8), 0.95, breathe); mix(out, filt(white(n, r), sr, 'bp', 265, 0.55), 0.62, flut); mix(out, filt(filt(white(n, r), sr, 'bp', 620, 0.4), sr, 'lp', 1500), 0.2, flut);
    for (let k = 0; k < 147; k++) { const t = k * T / 147 + span(r, -0.007, 0.007), a = span(r, 0.35, 1) * breathe[Math.min(n - 1, (k / 147 * n) | 0)]; ping(out, sr, t, span(r, 84, 128), 0.012, a * 0.16); puff(dirt, sr, r, t, 0.004, 0.012, a); } // gear teeth taking the load, never evenly
    mix(out, filt(dirt, sr, 'bp', 390, 0.7), 0.3); return finish(out, sr, 1.5, 34);
  },
  // Riding on air: fans buried deep in ducts, a pressurised roar that surges against the skirt, and the air tearing out along the ground.
  engine_hover(sr, r) {
    const out = ring(sr, 8), n = out.length, surge = drift(n, r, 14, 0.5, 1), rush = drift(n, r, 26, 0.45, 1, 1.3), flap = new Float32Array(n), slow = drift(n, r, 10, -1, 1), w = TAU * 104 / n;
    for (let i = 0; i < n; i++) flap[i] = surge[i] * (0.62 + 0.38 * Math.pow(0.5 + 0.5 * Math.sin(w * i + 3 * slow[i]), 1.5));
    mix(out, filt(white(n, r), sr, 'lp', 120, 0.9), 1.05, surge); mix(out, filt(white(n, r), sr, 'bp', 210, 0.6), 0.75, flap); mix(out, filt(white(n, r), sr, 'bp', 480, 0.5), 0.26, surge);
    mix(out, filt(filt(white(n, r), sr, 'bp', 1300, 0.4), sr, 'lp', 2600), 0.1, rush); return finish(out, sr, 1.4, 32);
  },
  // Steel track over sprocket and road wheels, loaded with dirt, with a dry groan from a dry pin now and then.
  tracks(sr, r) {
    const out = ring(sr, 6), n = out.length, T = n / sr, links = 96, dirt = ring(sr, 6), slack = drift(n, r, 7, 0.45, 1);
    const plate = Array.from({ length: 8 }, () => span(r, 0.86, 1.16));
    for (const [side, g] of [[0, 1], [0.37, 0.7]]) for (let k = 0; k < links; k++) {
      const t = (k + side) * T / links + span(r, -0.003, 0.003), f = plate[(k + (side ? 3 : 0)) % 8], a = g * slack[Math.min(n - 1, (k / links * n) | 0)] * span(r, 0.55, 1.1);
      ping(out, sr, t, 215 * f, 0.022, a * 0.42); ping(out, sr, t, 610 * f, 0.016, a * 0.30); ping(out, sr, t + 0.001, 1130 * f, 0.012, a * 0.20); ping(out, sr, t + 0.001, 1870 * f, 0.009, a * 0.13); ping(out, sr, t + 0.002, 3020 * f, 0.006, a * 0.08);
      puff(dirt, sr, r, t, 0.006, 0.018, a * 0.9);
      if (r() < 0.3) ping(out, sr, t + span(r, 0.018, 0.035), 1480 * f, 0.010, a * 0.14);
    }
    mix(out, filt(dirt, sr, 'bp', 720, 0.6), 0.26); mix(out, filt(white(n, r), sr, 'lp', 150), 0.55, slack); mix(out, filt(white(n, r), sr, 'bp', 1500, 0.5), 0.035, slack);
    for (const [at, dur, f, a] of [[1.1, 0.4, 410, 0.034], [4.2, 0.5, 365, 0.03]]) {
      let ph = 0; const jit = span(r, 0, 1); voice(out, sr, at + jit * 0.3, dur, (s, u) => { ph += TAU * f * (0.95 + 0.09 * Math.sin(Math.PI * u) + 0.012 * Math.sin(TAU * 16 * s)) / sr; return a * Math.sin(Math.PI * u) * (0.55 + 0.45 * Math.sin(TAU * 32 * s)) * (Math.sin(ph) + 0.5 * Math.sin(2 * ph + 1) + 0.28 * Math.sin(3 * ph)); });
    }
    return finish(out, sr, 1.3, 38);
  },
  // Four-bladed military helicopter, about 260 rpm: the slap you feel in the window glass, and the wash under it. No tail buzz and no turbine note.
  rotor(sr, r) {
    const out = ring(sr, 6), n = out.length, T = n / sr, beats = 104, slap = ring(sr, 6), wash = new Float32Array(n), sweep = drift(n, r, 3, 0.68, 1), blade = [1, 0.88, 0.95, 0.83], j = drift(n, r, 4, -1, 1);
    for (let k = 0; k < beats; k++) {
      const t = k * T / beats, a = blade[k % 4] * sweep[(k / beats * n) | 0] * span(r, 0.95, 1.05);
      ping(out, sr, t, 54, 0.016, a * 0.34); ping(out, sr, t + 0.002, 98, 0.012, a * 0.52); ping(out, sr, t + 0.003, 205, 0.009, a * 0.62); ping(out, sr, t + 0.003, 410, 0.007, a * 0.62);
      puff(slap, sr, r, t + 0.001, 0.004, 0.011, a);
    }
    mix(out, filt(slap, sr, 'bp', 680, 0.6), 1.15);
    for (let i = 0; i < n; i++) { const p = i / n * beats; wash[i] = sweep[i] * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.cos(TAU * (p - 0.22)), 2)); }
    mix(out, filt(white(n, r), sr, 'bp', 1250, 0.5), 0.12, wash); mix(out, filt(white(n, r), sr, 'lp', 300), 0.12, wash);
    tone(out, sr, 79.5, 0.05, j, 0.6); mix(out, filt(white(n, r), sr, 'bp', 170, 0.7), 0.16, wash);
    return finish(out, sr, 1.2, 34);
  },
  // Guns over the horizon. No two gaps alike, nothing sharp left in it by the time it arrives.
  distant_battle(sr, r) {
    const src = ring(sr, 10), n = src.length, T = n / sr, gun = ring(sr, 10);
    let t = span(r, 0, 0.5);
    while (t < T - 0.3) {
      const big = r() < 0.38, a = big ? span(r, 0.65, 1) : span(r, 0.2, 0.5); puff(src, sr, r, t, big ? 0.06 : 0.035, big ? span(r, 0.28, 0.6) : span(r, 0.09, 0.2), a); ping(src, sr, t, span(r, 48, 78), big ? 0.12 : 0.06, a * 0.3);
      // Batteries fire in ragged groups, so now and then follow up quickly.
      if (r() < 0.3) { const m = 2 + (r() * 3 | 0); for (let k = 1; k <= m; k++) puff(src, sr, r, t + k * span(r, 0.17, 0.26), 0.035, span(r, 0.1, 0.18), a * span(r, 0.4, 0.75)); }
      t += 0.3 + 1.5 * Math.pow(r(), 1.4);
    }
    for (const at of [span(r, 1, 2.5), span(r, 5.5, 7.5)]) { const m = 6 + (r() * 6 | 0), a = span(r, 0.5, 0.9); for (let k = 0; k < m; k++) puff(gun, sr, r, at + k * 0.098 + span(r, 0, 0.006), 0.004, 0.022, a); }
    const out = filt(filt(src, sr, 'lp', 260, 0.7), sr, 'lp', 600); mix(out, filt(src, sr, 'bp', 210, 0.8), 0.6); mix(out, filt(gun, sr, 'bp', 430, 0.9), 0.17);
    const w = air(out, sr, r, 0.7, 0.75, 1.7, 230, 40);
    mix(w, filt(white(n, r), sr, 'lp', 95), 0.10, drift(n, r, 5, 0.4, 1));
    return finish(w, sr, 1.5, 30);
  },
  // Dust storm: a dry roar, grit ticking past, and a hollow note where the wind finds a gap.
  dust_wind(sr, r) {
    const out = ring(sr, 9), n = out.length, T = n / sr, gust = drift(n, r, 9, 0.4, 1, 1.2), cut = new Float32Array(n), moan = new Float32Array(n), grit = new Float32Array(n), fl = drift(n, r, 60, 0.3, 1), ticks = ring(sr, 9);
    for (let i = 0; i < n; i++) { cut[i] = 420 + 1100 * gust[i]; moan[i] = 300 + 260 * gust[i]; grit[i] = gust[i] * gust[i] * fl[i]; }
    mix(out, filt(filt(white(n, r), sr, 'hp', 90), sr, 'lp', cut, 0.6), 0.5, gust);
    mix(out, filt(white(n, r), sr, 'bp', moan, 11), 0.75, gust); mix(out, filt(white(n, r), sr, 'bp', 5200, 0.7), 0.26, grit);
    for (let i = 0; i < 1500; i++) { const t = r() * T; if (r() < grit[(t * sr) | 0]) ping(ticks, sr, t, span(r, 3000, 8500), span(r, 0.0006, 0.0016), 0.05 + 0.3 * Math.pow(r(), 3)); }
    mix(out, ticks, 1);
    return finish(out, sr, 1.2, 55);
  },
  // An ambulance several suburbs away, and a second one further still. Streets smear it; the wind takes bits of it.
  siren_far(sr, r) {
    const src = ring(sr, 10), n = src.length;
    const wail = (sweeps: number, lo: number, hi: number, amp: number, off: number) => {
      const f = new Float32Array(n), env = drift(n, r, 5, 0.3, 1); let sum = 0;
      for (let i = 0; i < n; i++) { const p = (i / n * sweeps + off) % 1, u = p < 0.42 ? smooth(p / 0.42) : 1 - smooth((p - 0.42) / 0.58); f[i] = lo * Math.pow(hi / lo, u); sum += f[i] / sr; }
      const k = Math.round(sum) / sum; let ph = 0;
      for (let i = 0; i < n; i++) { ph += TAU * f[i] * k / sr; src[i] += amp * env[i] * (Math.sin(ph) + 0.4 * Math.sin(2 * ph) + 0.32 * Math.sin(3 * ph) + 0.12 * Math.sin(5 * ph)); }
    };
    wail(2, 560, 1290, 0.5, r()); wail(3, 610, 1380, 0.15, r());
    const out = air(filt(src, sr, 'lp', 700, 0.6), sr, r, 0.3, 0.7, 1.5, 600, 44);
    mix(out, filt(white(n, r), sr, 'bp', 240, 0.5), 0.05, drift(n, r, 4, 0.4, 1));
    return finish(out, sr, 0.6, 80);
  },
  // Small petrol generator holding 3000 rpm for 50 Hz mains: 25 bangs a second through a cheap muffler.
  generator(sr, r) {
    const out = ring(sr, 5), n = out.length, T = n / sr, fires = 125, tin = ring(sr, 5), load = drift(n, r, 4, 0.88, 1), lag = drift(n, r, 3, -0.0009, 0.0009);
    for (let k = 0; k < fires; k++) {
      const at = k * T / fires, i = (at * sr) | 0, t = at + lag[i], a = load[i] * span(r, 0.88, 1.08);
      ping(out, sr, t, 104, 0.011, a * 0.42); ping(out, sr, t + 0.001, 236, 0.009, a * 0.5); ping(out, sr, t + 0.0015, 470, 0.006, a * 0.42); ping(out, sr, t + T / fires / 2, 236, 0.005, a * 0.14);
      puff(tin, sr, r, t + 0.001, 0.0008, 0.0055, a); puff(tin, sr, r, t + T / fires / 2, 0.0008, 0.003, a * 0.4); ping(tin, sr, t + 0.004, 1620, 0.004, a * span(r, 0.05, 0.22));
    }
    mix(out, filt(tin, sr, 'bp', 1150, 0.7), 0.65); mix(out, filt(white(n, r), sr, 'bp', 1900, 0.6), 0.045, load);
    tone(out, sr, 100, 0.06, undefined, 0, load); tone(out, sr, 200, 0.012, undefined, 0, load);
    return finish(out, sr, 1.0, 42);
  },
  // Survey meter in a bad place. Decay has no rhythm, so the clicks must not either.
  geiger(sr, r) {
    const out = ring(sr, 8), n = out.length, T = n / sr, rate = drift(n, r, 5, 8, 34, 1.5);
    let t = 0;
    while (t < T) {
      t += -Math.log(1 - r() * 0.9999) / 34; if (t >= T) break; if (r() * 34 > rate[(t * sr) | 0]) continue;
      const a = span(r, 0.82, 1); ping(out, sr, t, 2450, 0.0011, a); ping(out, sr, t, 4100, 0.0007, a * 0.6); ping(out, sr, t, 940, 0.0018, a * 0.3);
    }
    mix(out, filt(white(n, r), sr, 'bp', 2400, 0.8), 0.004);
    return finish(out, sr, 1.1, 150);
  },
};
