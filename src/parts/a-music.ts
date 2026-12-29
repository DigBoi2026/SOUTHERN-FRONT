/**
 * The score. Seven cues made of low drones, drums, and a few plucked notes that die away.
 *
 * House rule, asked for by the player more than once: nothing here may go "wee woo". No vibrato, no tremolo on a held note,
 * no glides, no high lead or whistle, no two notes rocking back and forth, no filter sweeping over a tone. Held notes sit
 * still and stay below middle C; movement comes from the drums, the harmony and the weather.
 *
 * Everything is in D minor at 72 bpm (battle is felt at 144), and every looping cue sits on the same eight-bar road,
 * Dm / Bb / Gm / A, over a D that never quite leaves, so any two can be crossfaded.
 * The whole mix is written into a circular buffer, tails and reverb included, so loops have no seam to hide.
 */
export interface Track { seconds: number; render: (sr: number, r: () => number) => [Float32Array, Float32Array] }

const BEAT = 60 / 72, BAR = 4, TAU = Math.PI * 2, TS = 2048, TM = TS - 1;
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
const smooth = (x: number) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);

const SINE = new Float32Array(TS); for (let i = 0; i < TS; i++) SINE[i] = Math.sin(TAU * i / TS);

/** Resonances of a wooden box, and of a bell: [Hz, gain, width in octaves]. */
type Body = [number, number, number][];
const WOOD: Body = [[230, 1, 0.45], [470, 0.9, 0.4], [1050, 0.55, 0.5], [2500, 0.5, 0.55]];
const BELL: Body = [[420, 1, 0.7], [1150, 0.8, 0.6]];

interface BowOpts { att?: number; rel?: number; pan?: number; width?: number; players?: number; bright?: number; send?: number; peak?: number; brass?: boolean; air?: number }
interface KeyOpts { pan?: number; send?: number; dark?: number; reverse?: number }

class Score {
  readonly n: number; readonly L: Float32Array; readonly R: Float32Array; private sl: Float32Array; private sr2: Float32Array;
  private a: Float32Array; private b: Float32Array; private tables = new Map<string, Float32Array>();
  constructor(readonly sr: number, readonly r: () => number, bars: number) {
    this.n = Math.round(bars * BAR * BEAT * sr); const n = this.n;
    this.L = new Float32Array(n); this.R = new Float32Array(n); this.sl = new Float32Array(n); this.sr2 = new Float32Array(n);
    this.a = new Float32Array(Math.ceil(sr * 32)); this.b = new Float32Array(Math.ceil(sr * 32));
  }
  /** Mix the first `len` samples of the scratch pair in at `sec`, wrapping round the loop, and clear them. */
  private put(sec: number, len: number, gl: number, gr: number, send: number) {
    const { n, L, R, sl, sr2, a, b } = this; let j = Math.round(sec * this.sr) % n; if (j < 0) j += n;
    for (let i = 0; i < len; i++) { const x = a[i] * gl, y = b[i] * gr; L[j] += x; R[j] += y; sl[j] += x * send; sr2[j] += y * send; if (++j === n) j = 0; }
    a.fill(0, 0, len); b.fill(0, 0, len);
  }
  /** One cycle of a bowed or blown note, harmonics cut well below Nyquist. */
  private table(f: number, cut: number, brass: boolean): Float32Array {
    const key = `${f.toFixed(2)}|${cut}|${brass}`, had = this.tables.get(key); if (had) return had;
    const t = new Float32Array(TS + 1), top = Math.min(brass ? 48 : 72, Math.floor(Math.min(this.sr * 0.42, 9000) / f)), body = brass ? BELL : WOOD; let e = 0;
    for (let k = 1; k <= top; k++) {
      const fk = f * k; let res = 0.4; for (const [c, g, w] of body) { const o = Math.log2(fk / c) / w; res += g * Math.exp(-o * o); }
      const amp = res * (brass ? k ** -0.75 : 1 / k) / (1 + (fk / cut) ** (brass ? 3 : 2.4)); if (amp < 1e-4) continue;
      const ph = brass ? 0 : Math.floor(k * k * 0.37 * TS); e += amp * amp;
      for (let i = 0; i < TS; i++) t[i] += amp * SINE[(i * k + ph) & TM];
    }
    const g = 0.5 / Math.sqrt(e || 1); for (let i = 0; i < TS; i++) t[i] *= g; t[TS] = t[0]; this.tables.set(key, t); return t;
  }
  /** Bowed strings, or low brass: a few players on exactly one pitch, opening up as they get louder. Spread them by so much as a few cents and the note beats several times a second, which is heard as a wobble. The grain comes from the hair on the string (`air`) instead. */
  bow(beat: number, midi: number, beats: number, vel: number, o: BowOpts = {}) {
    const { sr, r, a, b } = this, brass = !!o.brass, f = hz(midi), hold = beats * BEAT, att = Math.min(o.att ?? 1.1, hold * 0.9), rel = o.rel ?? 1.5;
    const len = Math.min(a.length, Math.floor((hold + rel) * sr)), players = o.players ?? 4, width = o.width ?? 0.5, pk = o.peak ?? 0.6;
    const br = o.bright ?? 0.4, lo = this.table(f, brass ? 420 : 750, brass), hi = this.table(f, brass ? 2300 : 3800, brass), K = 32;
    for (let p = 0; p < players; p++) {
      const spread = players > 1 ? p / (players - 1) * 2 - 1 : 0, gl = Math.sqrt(0.5 - spread * width * 0.5), gr = Math.sqrt(0.5 + spread * width * 0.5);
      const late = r() * 0.05 * Math.min(1, att * 3);
      let ph = r() * TS, amp0 = 0, br0 = 0;
      for (let i = 0; i < len; i += K) {
        const t = i / sr - late, t1 = t + K / sr, up = smooth(t1 / att), down = 1 - smooth((t1 - hold) / rel), arc = 0.72 + 0.28 * Math.sin(Math.PI * clamp(t1 / (hold * pk * 2), 0, 1));
        let amp1 = up * down * arc; if (i + K >= len) amp1 = 0;
        const br1 = br * (brass ? amp1 * amp1 * 1.15 : 0.55 + 0.45 * amp1);
        const inc = f * TS / sr, da = (amp1 - amp0) / K, db = (br1 - br0) / K, end = Math.min(len, i + K);
        for (let j = i; j < end; j++) {
          const q = ph | 0, w = ph - q, x = lo[q] + (lo[q + 1] - lo[q]) * w, y = hi[q] + (hi[q + 1] - hi[q]) * w, s = (x + (y - x) * br0) * amp0;
          a[j] += s * gl; b[j] += s * gr; amp0 += da; br0 += db; ph += inc; if (ph >= TS) ph -= TS;
        }
        amp0 = amp1; br0 = br1;
      }
    }
    const hair = o.air ?? 0.09; if (hair) { let l1 = 0, l2 = 0; const c = 1 - Math.exp(-TAU * 2600 / sr), c2 = 1 - Math.exp(-TAU * 700 / sr); for (let i = 0; i < len; i++) { const t = i / sr, e = smooth(t / att) * (1 - smooth((t - hold) / rel)) * hair; l1 += ((r() * 2 - 1) - l1) * c; l2 += (l1 - l2) * c2; const s = (l1 - l2) * e; a[i] += s; b[i] += s; } }
    const g = vel / Math.sqrt(players), pan = o.pan ?? 0; this.put(beat * BEAT, len, g * Math.sqrt(1 - pan) * 1.2, g * Math.sqrt(1 + pan) * 1.2, o.send ?? 0.35);
  }
  /** Felt piano, pedal down: soft hammers, stretched partials, two strings a hair apart for each ear. */
  key(beat: number, midi: number, vel: number, o: KeyOpts = {}) {
    const { sr, r, a, b } = this, f = hz(midi), B = 0.00035 * 2 ** ((midi - 60) / 20), dark = o.dark ?? 1; let max = 0;
    for (let k = 1; k <= 14; k++) {
      const fk = f * k * Math.sqrt(1 + B * k * k); if (fk > sr * 0.42 || fk > 6500) break;
      const amp = k ** -1.15 / (1 + (80 / fk) ** 2) * Math.exp(-fk * dark / (700 + 1500 * vel)) * (0.25 + Math.abs(Math.sin(Math.PI * k / 7.6))); if (amp < 0.0012) continue;
      const slow = 2.6 * (147 / fk) ** 0.42, quick = slow * 0.24;
      for (let c = 0; c < 2; c++) {
        const out = c ? b : a, w = TAU * fk * (1 + (c ? 1 : -1) * (0.00016 + r() * 0.00016)) / sr, cw = Math.cos(w), sw = Math.sin(w), m1 = Math.exp(-1 / (quick * sr)), m2 = Math.exp(-1 / (slow * sr)), p0 = r() * 0.6;
        let x = Math.cos(p0), y = Math.sin(p0), e1 = amp * 0.68, e2 = amp * 0.32; const len = Math.min(out.length, Math.ceil(sr * slow * Math.log(e2 / 0.00025 + 1.01))); if (len > max) max = len;
        for (let i = 0; i < len; i++) { out[i] += y * (e1 + e2); const q = x * cw - y * sw; y = x * sw + y * cw; x = q; e1 *= m1; e2 *= m2; }
      }
    }
    const at = Math.floor(sr * 0.007), fade = Math.floor(sr * 0.25); let l = 0, l2 = 0; const c = 1 - Math.exp(-TAU * 260 / sr);
    for (let i = 0; i < at; i++) { const e = smooth(i / at); a[i] *= e; b[i] *= e; }
    for (let i = 0, m = Math.floor(sr * 0.09); i < m; i++) { l += (r() * 2 - 1 - l) * c; l2 += (l - l2) * c; const s = l2 * 1.5 * smooth(i / at) * Math.exp(-i / sr / 0.018) * (1 - i / m); a[i] += s; b[i] += s; }
    for (let i = 0; i < fade; i++) { const e = i / fade, j = max - 1 - i; a[j] *= e; b[j] *= e; }
    let start = Math.max(0, beat * BEAT + (r() - 0.5) * 0.014);
    if (o.reverse) { // the note breathes in: the tail played backwards, stopping dead on the beat
      const m = Math.min(max, Math.floor(o.reverse * BEAT * sr)), cut = Math.floor(sr * 0.05);
      for (const q of [a, b]) { for (let i = 0; i < m >> 1; i++) { const t = q[i]; q[i] = q[m - 1 - i]; q[m - 1 - i] = t; } q.fill(0, m, max); for (let i = 0; i < m; i++) q[i] *= smooth(i / (m * 0.5)) * Math.min(1, (m - 1 - i) / cut); }
      max = m; start = beat * BEAT - m / sr;
    }
    const pan = o.pan ?? clamp((midi - 60) / 60, -0.4, 0.4); this.put(start, max, vel * Math.sqrt(1 - pan), vel * Math.sqrt(1 + pan), o.send ?? 0.3);
  }
  /** Taiko. `size` 1 is the big one at the back; 1.6 and up are the hand drums. */
  taiko(beat: number, vel: number, size = 1, pan = 0, send = 0.32) {
    const { sr, r, a, b } = this, f = 58 * size * (1 + (r() - 0.5) * 0.02), dec = 0.42 / Math.sqrt(size), len = Math.floor(sr * dec * 5), c = 1 - Math.exp(-TAU * (500 + 1500 * vel) / sr); let p1 = 0, p2 = 0, p3 = 0, l = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr, w = TAU * f * (1 + 0.75 * Math.exp(-t / 0.028)) / sr, e = Math.min(1, t / 0.0015) * (1 - smooth((i / len - 0.8) * 5)); p1 += w; p2 += w * 1.59; p3 += w * 2.3; l += (r() * 2 - 1 - l) * c;
      const s = Math.sin(p1) * Math.exp(-t / dec) + 0.42 * Math.sin(p2) * Math.exp(-t / (dec * 0.4)) + 0.22 * Math.sin(p3) * Math.exp(-t / (dec * 0.22)) + l * (0.7 * vel + 0.25) * Math.exp(-t / 0.022);
      const v = s * e * 1.3; a[i] = b[i] = v / (1 + Math.abs(v) * 0.45);
    }
    this.put(Math.max(0, beat * BEAT + (r() - 0.5) * 0.01), len, vel * Math.sqrt(1 - pan), vel * Math.sqrt(1 + pan), send);
  }
  /** Field snare, heard from across a paddock. */
  snare(beat: number, vel: number, pan = 0.18, send = 0.45) {
    const { sr, r, a, b } = this, dec = 0.045 + 0.06 * vel, len = Math.floor(sr * dec * 7), c1 = 1 - Math.exp(-TAU * 5200 / sr), c2 = 1 - Math.exp(-TAU * 1100 / sr), w1 = TAU * 188 / sr, w2 = TAU * 291 / sr; let l1 = 0, l2 = 0;
    for (let i = 0; i < len; i++) { const t = i / sr, e = Math.min(1, t / 0.001) * (1 - i / len); l1 += (r() * 2 - 1 - l1) * c1; l2 += (l1 - l2) * c2; a[i] = b[i] = e * ((l1 - l2) * 1.1 * Math.exp(-t / dec) + 0.4 * Math.sin(i * w1) * Math.exp(-t / 0.05) + 0.22 * Math.sin(i * w2) * Math.exp(-t / 0.03)); }
    this.put(Math.max(0, beat * BEAT + (r() - 0.5) * 0.008), len, vel * Math.sqrt(1 - pan), vel * Math.sqrt(1 + pan), send);
  }
  roll(beat: number, beats: number, v0: number, v1: number) { const k = Math.round(beats * 16); for (let i = 0; i < k; i++) this.snare(beat + (i + (this.r() - 0.5) * 0.2) * beats / k, (v0 + (v1 - v0) * (i / k) ** 1.6) * (i & 1 ? 0.8 : 1)); }
  /** Wind over nothing much. Overlapping gusts, a different one in each ear. */
  wind(beat: number, beats: number, vel: number, hzMid: number) {
    const { sr, r, a, b } = this, len = Math.min(a.length, Math.floor(beats * BEAT * sr)), q = 0.55;
    for (const out of [a, b]) { let lp = 0, bp = 0, F = 0; const w = 0.12 + r() * 0.13, p = r() * TAU; for (let i = 0; i < len; i++) { if (!(i & 63)) F = 2 * Math.sin(Math.PI * hzMid * (1 + 0.1 * Math.sin(TAU * w * i / sr + p)) / sr); lp += F * bp; const hp = r() * 2 - 1 - lp - q * bp; bp += F * hp; const e = Math.sin(Math.PI * i / len); out[i] = bp * e * e; } }
    this.put(beat * BEAT, len, vel, vel, 0.1);
  }
  /** Reverb (twelve-line feedback network, run in once before the loop so its tail wraps), a little air on top, rumble filter, soft ceiling. */
  finish(wet: number, t60: number, drive: number): [Float32Array, Float32Array] {
    const { n, sr, L, R, sl, sr2 } = this, ms = [29.3, 33.1, 37.9, 41.7, 45.1, 49.9, 54.7, 59.3, 63.1, 68.9, 73.7, 79.3], N = ms.length, D = Float64Array.from(ms, m => m * sr / 1000), size = 1 << Math.ceil(Math.log2(D[N - 1] * 1.05 + 2)), mask = size - 1, K = 32;
    const mem = new Float32Array(size * N), G = Float64Array.from(ms, m => 10 ** (-3 * m / 1000 / t60)), lp = new Float64Array(N), now = new Float64Array(N), step = new Float64Array(N), damp = Math.exp(-TAU * 2600 / sr), pre = Math.floor(sr * 0.034), hp = 1 - Math.exp(-TAU * 26 / sr);
    const aps = [5.3, 8.9, 13.1].map(m => ({ d: Math.round(m * sr / 1000), l: new Float32Array(Math.round(m * sr / 1000)), r: new Float32Array(Math.round(m * sr / 1000)), i: 0 }));
    // The lines breathe by a tenth of a millisecond (more is heard as a wobble) so that no held note finds a pitch the room likes. A whole number of breaths per loop.
    const at = (k: number, i: number) => D[k] + 0.0001 * sr * Math.sin(TAU * ((19 + k * 3) * i / n + k / N));
    const sh = 1 - Math.exp(-TAU * 2200 / sr); let s1 = 0, s2 = 0, h1 = 0, h2 = 0, w = 0, peak = 0; const outL = new Float32Array(n), outR = new Float32Array(n), warm = Math.min(n, Math.floor(sr * (t60 * 1.6 + 1))); for (let k = 0; k < N; k++) now[k] = at(k, -warm);
    for (let i = -warm, c = 0; i < n; i++, c = (c + 1) % K) {
      if (!c) for (let k = 0; k < N; k++) step[k] = (at(k, i + K) - now[k]) / K;
      const idx = i < 0 ? i + n : i; let j = idx - pre; if (j < 0) j += n; let xl = sl[j], xr = sr2[j];
      for (const p of aps) { const dl = p.l[p.i], dr = p.r[p.i], vl = xl + dl * 0.6, vr = xr + dr * 0.6; p.l[p.i] = vl; p.r[p.i] = vr; xl = dl - vl * 0.6; xr = dr - vr * 0.6; if (++p.i === p.d) p.i = 0; }
      let sum = 0, wl = 0, wr = 0;
      for (let k = 0; k < N; k++) { const d = now[k], q = d | 0, f = d - q, o = k * size, u = mem[o + ((w - q) & mask)], v = (u + (mem[o + ((w - q - 1) & mask)] - u) * f) * G[k]; now[k] = d + step[k]; const y = lp[k] = v + (lp[k] - v) * damp; sum += y; const sg = k & 2 ? -y : y; if (k & 1) wr += sg; else wl += sg; } sum *= 2 / N;
      for (let k = 0; k < N; k++) mem[k * size + w] = lp[k] - sum + (k & 1 ? xr : xl) * 0.5; w = (w + 1) & mask;
      let l = L[idx] + wet * wl, rr = R[idx] + wet * wr; s1 += (l - s1) * sh; s2 += (rr - s2) * sh; l += (l - s1) * 0.7; rr += (rr - s2) * 0.7; h1 += (l - h1) * hp; h2 += (rr - h2) * hp;
      if (i >= 0) { const p = outL[i] = l - h1, q = outR[i] = rr - h2, m = Math.max(Math.abs(p), Math.abs(q)); if (m > peak) peak = m; }
    }
    const k = drive / (peak || 1), top = 0.7 / Math.tanh(drive); for (let i = 0; i < n; i++) { outL[i] = Math.tanh(outL[i] * k) * top; outR[i] = Math.tanh(outR[i] * k) * top; } return [outL, outR];
  }
}

// ---- the material -------------------------------------------------------------------------------------------------

/** The road: four chords, two bars each, low to high, nothing above the A below middle C. */
const ROAD = [[38, 45, 50], [34, 41, 53], [31, 38, 50], [33, 40, 52]];
const ROOT = [38, 34, 31, 33];

const pads = (s: Score, from: number, road: number[][], vel: number, o: BowOpts = {}) => road.forEach((ch, c) => ch.forEach((m, i) => s.bow(from + c * 8 - 0.5, m, 8.3, vel * (i === 0 ? 1.05 : i === ch.length - 1 ? 0.5 : 0.8), { att: 1.8, rel: 2, pan: (i / (ch.length - 1) - 0.5) * 0.7, players: 3, bright: 0.18, send: 0.4, ...o })));
const air = (s: Score, beats: number, vel: number, mid: number, once = false) => { for (let b = 0; b < beats; b += 8) s.wind(b, Math.min(18, once ? beats + 8 - b : 18), vel * (0.7 + s.r() * 0.6), mid * (0.8 + s.r() * 0.5)); };

const cue = (bars: number, wet: number, t60: number, drive: number, write: (s: Score) => void, once = false): Track => ({ seconds: bars * BAR * BEAT, render: (sr, r) => { const s = new Score(sr, r, bars); write(s); const out = s.finish(wet, t60, drive); if (once) for (const ch of out) for (let i = 0, m = Math.floor(sr * 2.5); i < m; i++) ch[ch.length - 1 - i] *= smooth(i / m); return out; } });

// ---- the cues -----------------------------------------------------------------------------------------------------

const menu = cue(16, 0.45, 3.2, 1.1, s => {
  // Low strings, open country, and a piano that only marks where the ground is.
  air(s, 64, 0.05, 420); pads(s, 0, ROAD, 0.105); pads(s, 32, ROAD, 0.115, { bright: 0.24 });
  for (const [b, m, v] of [[0, 38, 0.36], [8, 34, 0.32], [16, 31, 0.34], [24, 33, 0.32], [28, 45, 0.2], [32, 38, 0.38], [40, 34, 0.32], [48, 31, 0.36], [56, 33, 0.34], [60, 45, 0.2]]) s.key(b, m, v, { dark: 1.7 });
  for (const b of [32, 48]) { s.taiko(b, 0.2, 1, 0, 0.5); s.taiko(b + 0.62, 0.12, 1, 0, 0.5); }
  s.bow(47, 43, 8.5, 0.12, { brass: true, players: 3, att: 3, rel: 2.5, bright: 0.3, send: 0.6 }); s.bow(47, 38, 8.5, 0.1, { brass: true, players: 3, att: 3.2, rel: 2.5, bright: 0.3, send: 0.6, pan: 0.2 });
});

const calm = cue(16, 0.5, 3, 1.05, s => {
  // Mostly weather: wind, two low strings, a soft drum a long way off, and now and then one low string struck and left to die.
  air(s, 64, 0.085, 400); for (let c = 0; c < 8; c++) { const root = ROOT[c % 4]; s.bow(c * 8 - 0.5, root + 12 > 45 ? root : root + 12, 8.4, 0.075, { att: 2.4, rel: 2.4, players: 3, bright: 0.1, send: 0.4, pan: -0.2 }); }
  s.bow(-1, 38, 34, 0.06, { att: 4, rel: 4, players: 3, bright: 0.08, send: 0.4 }); s.bow(31, 38, 34, 0.06, { att: 4, rel: 4, players: 3, bright: 0.08, send: 0.4 });
  for (const [b, m, v] of [[4, 38, 0.3], [20, 43, 0.22], [36, 38, 0.28], [54, 45, 0.2]]) s.key(b, m, v, { dark: 1.8 });
  for (const [b, v] of [[12, 0.15], [28, 0.2], [44, 0.15], [60, 0.2]]) { s.taiko(b, v, 0.9, -0.1, 0.6); s.taiko(b + 0.62, v * 0.6, 0.9, -0.1, 0.6); }
});

const tension = cue(16, 0.4, 2.6, 1.9, s => {
  air(s, 64, 0.04, 340);
  for (let bar = 0; bar < 16; bar++) {
    const b = bar * 4, c = (bar >> 2) % 4, root = ROOT[c] < 34 ? ROOT[c] + 12 : ROOT[c], up = bar >= 8 ? 1.15 : 1;
    // Low strings, off the string, one note to a bar and never loud. The hole before the turn is as important as the notes.
    for (let i = 0; i < 8; i++) if (!(bar % 8 === 7 && i > 5)) s.bow(b + i / 2, root, 0.22, (i === 0 ? 0.3 : i % 3 === 0 ? 0.23 : 0.16) * up, { att: 0.02, rel: 0.16, players: 3, bright: 0.5, air: 0.3, pan: -0.25, send: 0.3 });
    s.taiko(b, 0.34, 1, -0.1); s.taiko(b + 0.5, 0.17, 1, -0.1); if (bar >= 8 && bar % 8 !== 7) for (let i = 0; i < 4; i++) s.taiko(b + i + 0.75, 0.1, 2.2, 0.4); if (bar % 4 === 3) { s.taiko(b + 3, 0.2, 1.7, 0.35); s.taiko(b + 3.5, 0.26, 1.7, 0.35); }
  }
  for (let c = 0; c < 8; c++) s.bow(c * 8 - 0.4, ROOT[c >> 1], 8.2, 0.16 + c * 0.006, { att: 1.2, rel: 1.4, players: 3, bright: 0.26, send: 0.3 });
  for (const b of [8, 24, 40, 56]) s.key(b, ROOT[b >> 4], 0.42, { dark: 1.3 });
  for (const b of [40, 56]) s.bow(b, ROOT[b >> 4] + 7, 7, 0.16, { brass: true, players: 3, att: 2.2, rel: 1.4, bright: 0.4, pan: 0.2, send: 0.6 });
  s.roll(28, 4, 0.01, 0.11); s.roll(59, 3, 0.01, 0.16);
});

const battle = cue(16, 0.32, 2.1, 1.5, s => {
  // Felt at 144. Taiko in threes and twos, and the low strings sawing at one note under them.
  const big = [1, 0, 0, 0.55, 0, 0, 0.75, 0, 0.9, 0, 0.45, 0, 0, 0.6, 0, 0.5], hand = [0, 0.4, 0.5, 0, 0.4, 0.55, 0, 0.45, 0, 0.45, 0, 0.5, 0.6, 0, 0.5, 0.35], sn = [0, 0, 0.12, 0, 0.62, 0, 0.14, 0.12, 0, 0.12, 0.15, 0, 0.66, 0, 0.2, 0.24];
  for (let bar = 0; bar < 16; bar++) {
    const b = bar * 4, c = (bar >> 1) % 4, last = bar % 8 === 7, full = bar >= 8, breath = bar === 7 || bar === 15 ? 12 : 16, thin = bar < 2, root = ROOT[c] < 34 ? ROOT[c] + 12 : ROOT[c];
    for (let i = 0; i < 16; i++) {
      const t = b + i / 4; if (i >= breath) continue;
      if (big[i]) s.taiko(t, big[i] * 0.54, 1.08, i % 6 ? 0.12 : -0.08, 0.28); if (hand[i] && !thin) s.taiko(t, hand[i] * (full ? 0.36 : 0.28), 2.1 + (i % 3) * 0.22, i & 1 ? 0.5 : -0.5, 0.3); if (sn[i] && bar >= 4 && !(bar === 8)) s.snare(t, sn[i] * (full ? 0.62 : 0.5));
      s.bow(t, root, 0.1, (i % 4 === 0 ? 0.3 : i % 2 ? 0.14 : 0.2) * (full ? 1.1 : 1), { att: 0.01, rel: 0.11, players: 3, bright: 0.65, air: 0.4, pan: i & 1 ? -0.3 : 0.1, width: 0.4, send: 0.2 });
    }
    if (last) { s.roll(b + 3, 1, 0.05, 0.3); s.taiko(b + 3.5, 0.5, 1.6, -0.4); s.taiko(b + 3.75, 0.6, 1.6, 0.4); }
  }
  // Trombones lean on the root and the open fifth; the second time through they lean harder.
  for (let c = 0; c < 8; c++) { const v = c < 4 ? 0.12 : 0.17; s.bow(c * 8, ROOT[c % 4], 7.8, v, { brass: true, players: 3, att: 1.4, rel: 0.8, bright: 0.6, send: 0.4 }); if (c % 2) s.bow(c * 8, ROOT[c % 4] + 7, 7.8, v * 0.8, { brass: true, players: 3, att: 1.8, rel: 0.8, bright: 0.5, send: 0.45, pan: 0.25 }); }
});

const dread = cue(16, 0.5, 3.6, 1.6, s => {
  // For the last minutes, and for afterwards. Nothing here is in a hurry.
  air(s, 64, 0.07, 230); for (let c = 0; c < 4; c++) { const b = c * 16 - 1; s.bow(b, 26, 17, 0.2, { att: 4, rel: 4, players: 3, bright: 0.3, send: 0.3 }); s.bow(b, 38, 17, 0.17, { att: 5, rel: 4, players: 4, bright: 0.18, send: 0.4 }); if (c & 1) s.bow(b + 5, 44, 10, 0.08, { att: 4, rel: 3.5, players: 3, bright: 0.12, pan: 0.35, send: 0.5 }); }
  for (let bar = 0; bar < 16; bar++) if (bar % 8 !== 7) { s.taiko(bar * 4, 0.4, 0.8, 0, 0.5); s.taiko(bar * 4 + 0.62, 0.24, 0.8, 0, 0.5); }
  for (const b of [16, 32, 48, 64]) { s.key(b, 38, 0.4, { reverse: 5, send: 0.5, dark: 1.6 }); s.key(b, 26, 0.55, { send: 0.5, dark: 0.9 }); s.key(b, 38, 0.36, { send: 0.5, dark: 1.4 }); }
});

const victory = cue(12, 0.45, 3, 1.3, s => {
  // Still here. The harmony opens onto F and C, low and warm, and it stops before anyone can cheer.
  const road = [[38, 45, 50], [34, 46, 53], [41, 48, 53, 57], [36, 48, 55], [34, 46, 53, 58]], at = [0, 8, 16, 24, 32];
  air(s, 40, 0.04, 480, true); road.forEach((ch, c) => ch.forEach((m, i) => s.bow(Math.max(0, at[c] - 0.3), m, 8.2, (0.11 + c * 0.018 - (c === 4 ? 0.02 : 0)) * (i ? 0.8 : 1.1), { att: 1.6, rel: 1.8, pan: (i / (ch.length - 1) - 0.5) * 0.7, bright: 0.24 + c * 0.03, send: 0.4 })));
  for (const [b, m, v] of [[0, 38, 0.34], [8, 34, 0.32], [16, 41, 0.38], [24, 36, 0.38], [32, 34, 0.34]]) s.key(b, m, v, { dark: 1.4 });
  s.taiko(16, 0.26, 1); s.taiko(24, 0.34, 1); s.taiko(32, 0.2, 1); s.bow(16, 41, 7.6, 0.12, { brass: true, players: 3, att: 1.6, rel: 1.2, bright: 0.4, send: 0.6, pan: 0.2 }); s.bow(24, 48, 7.6, 0.13, { brass: true, players: 3, att: 1.6, rel: 1.2, bright: 0.4, send: 0.6, pan: 0.2 });
  for (const [m, v] of [[38, 0.13], [45, 0.1], [54, 0.05]]) s.bow(39.5, m, 3, v, { att: 1.2, rel: 2.6, bright: 0.2, send: 0.4 }); s.key(40, 38, 0.34, { dark: 1.3 });
}, true);

const defeat = cue(12, 0.45, 3.2, 1.1, s => {
  // Low strings going down a step at a time, and the piano left holding the floor after everyone has gone.
  air(s, 40, 0.07, 400, true); for (const [b, l, ch] of [[0, 8, [38, 45, 53]], [8, 8, [34, 46, 53]], [16, 8, [31, 43, 50]], [24, 8, [33, 45, 52]]] as [number, number, number[]][]) ch.forEach((m, i) => s.bow(Math.max(0, b - 0.4), m, l + 0.3, 0.12 * (i ? 0.7 : 1), { att: 1.8, rel: 2.2, bright: 0.15, pan: (i / 3 - 0.4) * 0.7, send: 0.45 }));
  for (const [b, m, v] of [[0, 38, 0.36], [8, 34, 0.32], [16, 31, 0.32], [24, 33, 0.32], [36, 45, 0.3]]) s.key(b, m, v, { dark: 1.5, send: 0.5 }); s.taiko(0, 0.2, 0.9, 0, 0.5); s.taiko(16, 0.16, 0.9, 0, 0.5);
  s.bow(31.5, 38, 6, 0.09, { att: 2, rel: 3, bright: 0.12, send: 0.5 });
}, true);

export const MUSIC: Record<'menu' | 'calm' | 'tension' | 'battle' | 'dread' | 'victory' | 'defeat', Track> = { menu, calm, tension, battle, dread, victory, defeat };
