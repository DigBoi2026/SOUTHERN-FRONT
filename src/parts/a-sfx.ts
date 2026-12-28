// Synthesised sound effects. Everything is layered like a foley session: the shock, the body, the dirt that lands
// afterwards, and the ground it happened on. Weapon ids are one simulation 'shot' event (about half a second of fire),
// so rifle is a ragged section, mg four or so heavy rounds and autocannon a pair.
// The two sides must never be confused. Australian rounds are gas and steel: a crack, a gap, a thump, the action, and one
// flat slap back off the hills, with no pitch to them. Pact pulses are electrical: ring modulated, phasing, always falling.
export type SfxId =
  | 'rail_whip' | 'swarm_open' | 'swarm_buzz' | 'swarm_flat' | 'swarm_pop' | 'lock_on' | 'rail_charge' | 'rail_tank' | 'rail_burst' | 'rail_needle' | 'gatling' | 'beam_hold' | 'plasma' | 'plasma_big' | 'plasma_hit'
  | 'rifle_3030' | 'bark' | 'hound' | 'orbit_charge' | 'orbit_beam' | 'railgun' | 'laser' | 'laser_heavy' | 'still_echo' | 'still_far' | 'rifle' | 'mg' | 'autocannon' | 'tank_gun' | 'arty_fire' | 'missile' | 'sam' | 'rocket' | 'bomb_whistle' | 'shell_whistle'
  | 'explosion_small' | 'explosion_shell' | 'explosion_arty' | 'explosion_bomb' | 'explosion_far' | 'nuke_boom' | 'nuke_wind'
  | 'collapse' | 'glass' | 'ricochet' | 'metal_hit' | 'chute_open' | 'land_thud' | 'jet_pass' | 'gau8' | 'smoke_pop' | 'flare' | 'emp'
  | 'repair' | 'capture' | 'lost_point' | 'alarm' | 'ui_click' | 'ui_hover' | 'ui_deny' | 'ui_open' | 'radio_on' | 'radio_off'
  | 'snap' | 'dirt_hit' | 'pistol' | 'laser_hit' | 'order_ack' | 'ping' | 'points' | 'tree_crack' | 'nuke_siren';

type Curve = (t: number) => number;
const TAU = Math.PI * 2, CTL = 32;
const LP = 0, BP = 1, HP = 2;
const SINE = 0, SAW = 1, HORN = 2;
/** Exponential decay with time constant k. */
const dec = (k: number, g = 1): Curve => t => g * Math.exp(-t / k);
/** Linear attack a, then exponential decay k. */
const ad = (a: number, k: number, g = 1): Curve => t => t < a ? g * t / a : g * Math.exp(-(t - a) / k);
/** Glide from a to b with time constant k. */
const glide = (a: number, b: number, k: number): Curve => t => b + (a - b) * Math.exp(-t / k);
const flat = (v: number): Curve => () => v;
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clip = (x: number) => x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x);
/** Mean of the horn wave, removed so it carries no DC. */
const HDC = (() => { let m = 0; for (let i = 0; i < 512; i++) m += clip(Math.sin(TAU * i / 512) * 2.2 + 0.5) / 512; return m; })();

/** One recording session: a mono buffer that layers are added to. Times are in seconds. */
class Take {
  o: Float32Array; private s: number;
  constructor(readonly sr: number, readonly r: () => number, len: number) { this.o = new Float32Array(Math.round(len * sr)); this.s = (r() * 0x7ffffffe | 0) + 1; }
  /** Uniform between a and b. */
  u(a: number, b: number) { return a + (b - a) * this.r(); }
  /** Filtered noise with moving cutoff f(t) and level a(t). */
  noise(t0: number, d: number, mode: number, q: number, f: Curve, a: Curve): this {
    const { o, sr } = this, i0 = Math.max(0, Math.round(t0 * sr)), n = Math.min(o.length - i0, Math.round(d * sr)), k = 1 / q; let s = this.s, z1 = 0, z2 = 0, amp = a(0);
    for (let i = 0; i < n; i += CTL) {
      const t = i / sr, m = Math.min(CTL, n - i), g = Math.tan(Math.PI * Math.min(0.46, Math.max(8, f(t)) / sr)), a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2, t1 = (i + m) / sr, next = a(t1) * Math.min(1, Math.max(0, (d - t1) / 0.012)), step = (next - amp) / m;
      for (let j = i0 + i, e = j + m; j < e; j++) {
        s ^= s << 13; s ^= s >>> 17; s ^= s << 5; const x = s * 4.656612873e-10, v3 = x - z2, v1 = a1 * z1 + a2 * v3, v2 = z2 + a2 * z1 + a3 * v3; z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
        o[j] += amp * (mode === LP ? v2 : mode === BP ? k * v1 : x - k * v1 - v2); amp += step;
      }
    }
    this.s = s || 1; return this;
  }
  /** Oscillator with moving pitch f(t) and level a(t). */
  osc(t0: number, d: number, f: Curve, a: Curve, shape = SINE, ph = 0): this {
    const { o, sr } = this, i0 = Math.max(0, Math.round(t0 * sr)), n = Math.min(o.length - i0, Math.round(d * sr)); let amp = a(0), p = ph, w = f(0) / sr;
    for (let i = 0; i < n; i += CTL) {
      const m = Math.min(CTL, n - i), t1 = (i + m) / sr, next = a(t1) * Math.min(1, Math.max(0, (d - t1) / 0.012)), da = (next - amp) / m, dw = (f(t1) / sr - w) / m;
      for (let j = i0 + i, e = j + m; j < e; j++) {
        let y: number;
        if (shape === SAW) { y = 2 * p - 1; if (p < w) { const x = p / w; y -= x + x - x * x - 1; } else if (p > 1 - w) { const x = (p - 1) / w; y -= x * x + x + x + 1; } }
        else { y = Math.sin(TAU * p); if (shape === HORN) y = clip(y * 2.2 + 0.5) - HDC; }
        o[j] += amp * y; amp += da; w += dw; p += w; if (p >= 1) p -= 1;
      }
    }
    return this;
  }
  /** Ring modulation: a hard-edged tone f(t) multiplied by a second one at ratio m, which leaves only the clashing sums and differences. The metal in a Pact weapon. */
  ringmod(t0: number, d: number, f: Curve, m: number, a: Curve, edge = 2.4): this {
    const { o, sr } = this, i0 = Math.max(0, Math.round(t0 * sr)), n = Math.min(o.length - i0, Math.round(d * sr)); let amp = a(0), p = 0, q = 0.25, w = f(0) / sr;
    for (let i = 0; i < n; i += CTL) {
      const c = Math.min(CTL, n - i), t1 = (i + c) / sr, next = a(t1) * Math.min(1, Math.max(0, (d - t1) / 0.012)), da = (next - amp) / c, dw = (f(t1) / sr - w) / c;
      for (let j = i0 + i, e = j + c; j < e; j++) { o[j] += amp * clip(Math.sin(TAU * p) * edge) * Math.sin(TAU * q); amp += da; w += dw; p += w; q += w * m; if (p >= 1) p -= 1; if (q >= 1) q -= 1; }
    }
    return this;
  }
  /** Phasing: everything so far against a copy of itself a moment later, the moment moving. by(t) is in seconds. */
  sweep(by: Curve, mix: number): this {
    const { o, sr } = this, src = o.slice(); for (let i = 0; i < o.length; i++) { const x = i - by(i / sr) * sr, j = Math.floor(x); if (j >= 0) o[i] += mix * (src[j] + (src[j + 1] - src[j]) * (x - j)); } return this;
  }
  /** Friedlander blast wave: instant overpressure, then the suck behind it. T is the positive phase. */
  blast(t0: number, T: number, g: number, b = 1.1): this {
    const { o, sr } = this, i0 = Math.round(t0 * sr), n = Math.min(o.length - i0, Math.ceil(T * 8 * sr)), dt = 1 / (T * sr);
    for (let i = 0; i < n; i++) { const x = i * dt; o[i0 + i] += g * (1 - x) * Math.exp(-b * x) * (1 - x / 8); } return this;
  }
  /** Struck object: damped modes [Hz, level, decay s]. */
  ring(t0: number, modes: readonly (readonly [number, number, number])[], g: number, tune = 1): this {
    for (const [f, l, k] of modes) this.ping(t0, f * tune, l * g, k); return this;
  }
  private ping(t0: number, f: number, g: number, k: number) {
    const { o, sr } = this; if (f > sr * 0.46) return; const i0 = Math.round(t0 * sr), n = Math.min(o.length - i0, Math.ceil(k * 7 * sr)), w = TAU * f / sr, R = Math.exp(-1 / (k * sr)), c = 2 * R * Math.cos(w), r2 = R * R; let y1 = 0, y2 = -g * Math.sin(w) / r2;
    for (let i = Math.max(0, -i0); i < n; i++) { const y = c * y1 - r2 * y2; y2 = y1; y1 = y; o[i0 + i] += y; }
  }
  /** Scattered small impacts: rate(t) per second, each a random damped mode between f0 and f1. */
  grit(t0: number, d: number, rate: Curve, a: Curve, f0: number, f1: number, k0: number, k1: number): this {
    let t = 0; const lf = Math.log(f1 / f0);
    for (;;) { t += -Math.log(1 - this.r() * 0.999) / Math.max(0.5, rate(t)); if (t >= d) return this; const v = this.r(), f = f0 * Math.exp(lf * this.r()); this.ping(t0 + t, f, a(t) * (0.2 + 0.8 * v * v), k0 + (k1 - k0) * this.r()); }
  }
  /** Crackle: tiny shock fronts, the tearing texture of very loud gas. */
  crackle(t0: number, d: number, rate: Curve, a: Curve, T = 0.0004): this {
    let t = 0; for (;;) { t += -Math.log(1 - this.r() * 0.999) / Math.max(0.5, rate(t)); if (t >= d) return this; const v = this.r(); this.blast(t0 + t, T * (0.6 + this.r() * 1.8), a(t) * (0.15 + v * v * v)); }
  }
  /** Discrete reflections off walls and hillsides, each duller than the last: [delay s, level, cutoff Hz]. */
  echo(taps: readonly (readonly [number, number, number])[]): this {
    const { o, sr } = this, src = o.slice();
    for (const [dl, g, fc] of taps) { const D = Math.round(dl * sr), c = 1 - Math.exp(-TAU * fc / sr); let a = 0, b = 0; for (let i = D; i < o.length; i++) { a += c * (src[i - D] - a); b += c * (a - b); o[i] += g * b; } }
    return this;
  }
  /** Open-country tail: four damped delay lines. rt is the time to fall 60 dB. */
  space(mix: number, rt: number, damp: number, size = 1): this {
    const { o, sr } = this, len = [0.0431, 0.0593, 0.0737, 0.0971].map(x => Math.max(8, Math.round(x * size * sr))), L0 = len[0], L1 = len[1], L2 = len[2], L3 = len[3], b0 = new Float32Array(L0), b1 = new Float32Array(L1), b2 = new Float32Array(L2), b3 = new Float32Array(L3), G = (l: number) => Math.pow(0.001, l / sr / rt), g0 = G(L0), g1 = G(L1), g2 = G(L2), g3 = G(L3), c = 1 - Math.exp(-TAU * damp / sr);
    let p0 = 0, p1 = 0, p2 = 0, p3 = 0, l0 = 0, l1 = 0, l2 = 0, l3 = 0;
    for (let i = 0; i < o.length; i++) {
      const x = o[i]; l0 += c * (b0[p0] - l0); l1 += c * (b1[p1] - l1); l2 += c * (b2[p2] - l2); l3 += c * (b3[p3] - l3);
      const y0 = l0 * g0, y1 = l1 * g1, y2 = l2 * g2, y3 = l3 * g3, h = (y0 + y1 + y2 + y3) * 0.5; b0[p0] = x + y0 - h; b1[p1] = x + y1 - h; b2[p2] = x + y2 - h; b3[p3] = x + y3 - h;
      if (++p0 === L0) p0 = 0; if (++p1 === L1) p1 = 0; if (++p2 === L2) p2 = 0; if (++p3 === L3) p3 = 0; o[i] = x + mix * (y0 - y1 + y2 - y3);
    }
    return this;
  }
  /** Master: remove DC, saturate, level to a 0.9 peak and land both ends on zero. punch drops everything after the first 15 ms by that share, so the shock stands clear of the body. */
  out(drive = 1, fade = 0.03, cut = 18, punch = 0): Float32Array {
    const { o, sr } = this, n = o.length, R = 1 - TAU * cut / sr; let x1 = 0, y = 0, pk = 1e-9;
    for (let i = 0; i < n; i++) { const x = o[i]; y = x - x1 + R * y; x1 = x; o[i] = y; const m = y < 0 ? -y : y; if (m > pk) pk = m; }
    const k = drive / pk, fi = Math.max(4, Math.round(sr * 0.0002)), fo = Math.min(n >> 1, Math.round(fade * sr)); let p2 = 1e-9;
    for (let i = 0; i < n; i++) { let v = clip(o[i] * k); if (i < fi) v *= i / fi; const q = n - 1 - i; if (q < fo) { const z = q / fo; v *= z * z * (3 - 2 * z); } o[i] = v; const m = v < 0 ? -v : v; if (m > p2) p2 = m; }
    if (punch > 0) { const h = Math.round(sr * 0.015), c = Math.exp(-1 / (sr * 0.03)); let e = punch; p2 = 1e-9; for (let i = 0; i < n; i++) { if (i > h) e *= c; const v = o[i] *= 1 - punch + e, m = v < 0 ? -v : v; if (m > p2) p2 = m; } }
    const g = 0.9 / p2; for (let i = 0; i < n; i++) o[i] *= g;
    return o;
  }
}

interface Boom { len: number; T: number; crack: number; f0: number; f1: number; sub: number; subK: number; body: number; bodyK: number; bright: number; roil: number; crackle: number; dirt: number; dirtAt: number; stones: number; echo: [number, number, number][]; tail: number; rt: number; drive: number }
/** Shock front, fireball, ground heave, crackling gas, then the soil and stones coming back down. */
function boom(sr: number, r: () => number, p: Boom): Float32Array {
  const k = new Take(sr, r, p.len), v = k.u(0.93, 1.07), a = k.u(2, 4), b = k.u(5, 9), c = k.u(0, 6);
  k.blast(0, p.T, p.crack).blast(p.T * k.u(2.2, 3), p.T * 0.6, p.crack * 0.4);
  k.noise(0, 0.05, HP, 0.7, flat(2400), dec(0.007, p.crack * 0.7));
  k.noise(0, p.bodyK * 6, LP, 0.8, glide(p.bright, 170, p.bodyK * 0.5), ad(0.003, p.bodyK, p.body * 2.2));
  k.noise(0.004, p.bodyK * 5, BP, 0.8, glide(p.bright * 0.35, 260, p.bodyK), ad(0.006, p.bodyK * 0.7, p.body * 1.5));
  k.osc(0.001, p.subK * 6, glide(p.f0 * v, p.f1 * v, p.subK * 0.45), ad(0.004, p.subK, p.sub));
  k.osc(0.001, p.subK * 3, glide(p.f0 * 2.02 * v, p.f1 * 2.3 * v, p.subK * 0.3), ad(0.003, p.subK * 0.4, p.sub * 0.4));
  k.noise(0.03, p.len - 0.03, LP, 1, glide(420, 75, p.subK), t => p.roil * 5 * Math.min(1, t / 0.08) * Math.exp(-t / (p.len * 0.24)) * (0.65 + 0.35 * Math.sin(t * a * TAU + c) * Math.sin(t * b * TAU)));
  k.crackle(0.015, p.bodyK * 5, t => 420 * Math.exp(-t / (p.bodyK * 1.6)) + 12, dec(p.bodyK * 1.5, p.crackle));
  k.echo(p.echo).space(p.tail, p.rt, 1500, 1.25);
  if (p.dirt > 0) {
    const d = p.len - p.dirtAt - 0.05, hump = (t: number) => smooth(0, d * 0.22, t) * Math.exp(-t / (d * 0.32));
    k.noise(p.dirtAt, d, BP, 0.6, glide(2600, 1100, d * 0.4), t => p.dirt * 0.34 * hump(t));
    k.grit(p.dirtAt, d, t => 20 + 260 * hump(t), t => p.dirt * 0.55 * (0.25 + hump(t)), 350, 3200, 0.002, 0.009);
    k.grit(p.dirtAt + d * 0.12, d * 0.8, t => p.stones * (0.3 + hump(t)), t => p.dirt * (0.35 + 0.8 * hump(t)), 120, 520, 0.008, 0.024);
  }
  return k.out(p.drive, p.len * 0.16, 18, 0.4);
}

interface Shot { /** level of the supersonic crack */ crack: number; /** muzzle blast, positive phase */ T: number; /** raw middle: level, centre Hz, decay */ body: number; f: number; k: number; /** thump: level, Hz, how long after the crack */ push: number; low: number; gap: number }
/** One round as it is heard downrange: the crack of the bullet, dry gas in the middle, and only then the thump of the gun. */
function round(k: Take, t: number, g: number, p: Shot) {
  const v = k.u(0.92, 1.08), b = t + p.gap * k.u(0.9, 1.1); k.blast(t, 0.00017 * v, p.crack * g * 1.25).blast(t + 0.0007, 0.0003 * v, -p.crack * g * 0.6).blast(t + 0.0014, p.T * v, 0.7 * g);
  k.noise(t, 0.03, HP, 0.7, flat(3400), dec(0.0028, p.crack * g * 1.1)).noise(t + 0.001, p.k * 6, BP, 0.9, glide(p.f * 1.9 * v, p.f * 0.8 * v, p.k), dec(p.k, p.body * g * 1.7)).crackle(t + 0.001, p.k * 3, dec(p.k, 900), dec(p.k, p.body * g * 0.45), 0.00025);
  k.blast(b, p.T * 1.8, 0.45 * p.push * g).noise(b, 0.12, LP, 0.8, glide(p.low * 7, p.low * 2.4, 0.012), dec(0.018, p.push * g * 1.5)).osc(b, 0.14, glide(p.low * 1.7 * v, p.low * v, 0.012), ad(0.0015, 0.02, g * p.push * 0.75));
}
/** The bolt or lever: two steel clacks and the slide between them. */
function action(k: Take, t: number, d: number, g: number, tune = 1) {
  for (const [x, l, f] of [[t, 0.8, 1.06], [t + d, 1, 0.86]] as const) k.noise(x, 0.02, BP, 0.9, flat(2900 * tune), dec(0.0028, g * 1.6 * l)).ring(x, SPANNER, 0.22 * g * l, f * tune).ring(x, [[410, 0.7, 0.008], [760, 0.6, 0.006]], g * l * 0.8, tune); k.noise(t + 0.006, d, BP, 1.6, flat(3300 * tune), x => 0.22 * g * smooth(0, d * 0.6, x));
}

const PLATE = [[312, 0.5, 0.16], [547, 0.8, 0.2], [871, 1, 0.17], [1290, 0.75, 0.13], [1873, 0.6, 0.1], [2611, 0.5, 0.07], [3740, 0.4, 0.045], [5230, 0.25, 0.03]] as const;
const SPANNER = [[1480, 0.6, 0.05], [2310, 1, 0.09], [3920, 0.7, 0.07], [5870, 0.45, 0.045], [7900, 0.25, 0.03]] as const;

/** Rocket motor: a hard roar that opens on ignition and dulls as it leaves. */
function motor(k: Take, t: number, d: number, g: number, f0: number, f1: number, away: number, seed: number) {
  const env = (x: number) => g * Math.min(1, x / 0.012) / (1 + Math.pow(x / away, 1.7)), wob = (x: number) => 1 + 0.12 * Math.sin(x * 61 + seed) + 0.1 * Math.sin(x * 37.3);
  k.noise(t, d, BP, 0.7, glide(f0, f1, away * 1.2), x => env(x) * wob(x) * 1.5).noise(t, d, LP, 0.9, glide(f0 * 0.28, f1 * 0.35, away * 1.4), x => env(x) * 1.8);
  k.noise(t, d, HP, 0.7, flat(4200), x => env(x) * 0.18 * Math.exp(-x / (away * 0.7))).crackle(t, d, flat(230), x => env(x) * 0.8, 0.0005);
}

/** Warm brass-like note for team cues. */
function horn(k: Take, t: number, d: number, f: number, g: number) {
  for (const [m, l, c] of [[1, 1, 0], [2, 0.5, 0.012], [3, 0.3, 0.022], [4, 0.14, 0.035], [5, 0.06, 0.045]]) { const a = 0.025 + c; for (const x of [0.9988, 1.0012]) k.osc(t, d, y => f * m * x * (1 + 0.012 * Math.exp(-y / 0.03)), y => g * l * 0.5 * smooth(0, a, y) * Math.exp(-y / (d * 0.55 / (1 + m * 0.12))), SINE, k.r()); }
}

/** A click with a body: two hard surfaces touching. */
function tick(k: Take, t: number, f: number, g: number, body = 0.4) {
  k.noise(t, 0.012, HP, 0.7, flat(3000), dec(0.0011, g * 0.5)).ring(t, [[f, 0.7, 0.004], [f * 1.63, 0.5, 0.003], [f * 2.71, 0.3, 0.002], [f * 0.21, body, 0.009]], g);
}

/** One gout of plasma: the thump that throws it, then flame roaring and thinning as it leaves. */
function gout(k: Take, t: number, g: number, v: number, away: number) {
  k.blast(t, 0.0022, 1.1 * g).osc(t, 0.35, glide(150 * v, 48 * v, 0.045), ad(0.004, 0.08, 1.3 * g)).noise(t, away * 6, BP, 0.8, glide(2100 * v, 340 * v, away), ad(0.014, away, 2.1 * g)).noise(t, away * 6, LP, 0.9, glide(620 * v, 120, away), ad(0.012, away * 0.9, 1.9 * g)).ringmod(t, 0.3, glide(520 * v, 90, 0.06), 1.19, ad(0.004, 0.06, 0.35 * g), 2).crackle(t + 0.01, away * 4, dec(away, 420), dec(away, 0.7 * g), 0.0005);
}

/** Parts other sound files may use. far: a heavy gun or burst heard from a long way off, the slam first and then `paths` returns off the country. */
export const SFX_KIT = { Take, boom, glide, ad, dec, flat, smooth, LP, HP, BP, SAW, far(sr: number, r: () => number, p: { len: number; f0: number; f1: number; k: number; bright: number; paths: number; roll: number }): Float32Array {
  const k = new Take(sr, r, p.len), v = k.u(0.92, 1.08), a = k.u(2, 3.4), c = k.u(0, 6); let t = 0, g = 1;
  for (let i = 0; i <= p.paths; i++) { k.noise(t, 1.4, LP, 0.9, glide(p.bright * v * (1 - i * 0.12), 120, p.k), ad(0.008 + i * 0.008, p.k * 1.1, g * 2.8)).osc(t, 1.5, glide(p.f0 * v, p.f1 * v, p.k * 0.8), ad(0.008 + i * 0.006, p.k * 1.5, g * 1.3)); t += k.u(0.13, 0.42); g *= k.u(0.42, 0.6); }
  k.noise(0.04, p.len - 0.05, LP, 1, glide(300, 85, 0.6), x => 0.9 * p.roll * smooth(0, 0.16, x) * Math.exp(-x / (p.len * 0.24)) * (0.72 + 0.28 * Math.sin(x * a * TAU + c))).noise(0.02, p.len * 0.6, BP, 0.7, glide(700, 330, 0.5), ad(0.03, p.len * 0.12, 0.7));
  return k.echo([[0.5, 0.26, 320], [1.1, 0.16, 230]]).space(0.34, 2.6, 700, 1.7).out(1.9, p.len * 0.3);
} };

export const SFX: Record<SfxId, (sr: number, r: () => number) => Float32Array> = {
  // a hard electric crack, rails ringing under the load, the air tearing behind the slug, and the banks winding down
  railgun: (sr, r) => {
    const k = new Take(sr, r, 2.4), v = k.u(0.95, 1.05);
    k.ringmod(0.002, 0.9, glide(1500 * v, 210, 0.05), 1.414, dec(0.11, 0.9), 4).ringmod(0.1, 1.5, glide(330 * v, 92, 0.5), 2.76, ad(0.05, 0.34, 0.2)).sweep(t => 0.0006 + 0.003 * t, 0.5);
    k.blast(0, 0.0025, 2).noise(0, 0.09, HP, 0.7, flat(3200), dec(0.014, 1.9)).noise(0, 0.5, BP, 1.1, glide(5200, 420, 0.07), dec(0.09, 2)).osc(0.001, 0.9, glide(150 * v, 44 * v, 0.06), ad(0.002, 0.13, 1.5));
    k.ring(0.002, PLATE, 0.22, 0.72 * v).crackle(0.01, 0.5, dec(0.12, 700), dec(0.11, 0.8)).noise(0.03, 1.9, LP, 0.9, glide(420, 90, 0.35), ad(0.05, 0.4, 0.8));
    return k.echo([[0.15, 0.24, 1100], [0.36, 0.18, 640], [0.74, 0.11, 380]]).space(0.3, 1.8, 1400, 1.3).out(2.6, 0.6, 18, 0.35);
  },
  // a squad's railgun: a stock whip. The lash hisses in, rising, then the tip goes through the sound barrier: a crack with almost nothing under it
  rail_whip: (sr, r) => {
    const k = new Take(sr, r, 0.7), v = k.u(0.93, 1.08), C = k.u(0.026, 0.034);
    k.noise(0, C, BP, 2.6, t => 1100 * v * Math.pow(5.5, t / C), t => 0.75 * Math.pow(t / C, 2.2));
    k.blast(C, 0.00022, 3).noise(C, 0.01, HP, 0.7, flat(4600 * v), dec(0.0018, 3.4)).noise(C, 0.05, BP, 1.3, glide(6200 * v, 1900 * v, 0.007), dec(0.0075, 2.4)).blast(C + k.u(0.005, 0.008), 0.00018, 1.3).noise(C + 0.006, 0.02, HP, 0.8, flat(3600), dec(0.003, 1.1));
    k.ringmod(C + 0.001, 0.09, glide(5200 * v, 1500, 0.012), 1.414, dec(0.011, 0.3), 3).osc(C, 0.05, glide(420 * v, 190, 0.008), dec(0.009, 0.45));
    return k.echo([[0.075, 0.2, 2300], [0.19, 0.12, 1300]]).space(0.09, 0.3, 2600, 0.8).out(2.4, 0.12, 90);
  },
  // the container: latches, hydraulics, the roof halves landing back
  swarm_open: (sr, r) => { const k = new Take(sr, r, 2.2); for (const t of [0.02, 0.11]) k.blast(t, 0.0012, 0.7).ring(t, [[310, 0.5, 0.09], [742, 0.35, 0.06], [1630, 0.2, 0.03]], 0.5); k.noise(0.18, 1.1, BP, 1.4, t => 700 + 500 * t, x => 0.16 * smooth(0, 0.1, x) * (1 - smooth(0.95, 1.1, x))).osc(0.18, 1.1, t => 92 + 34 * t, x => 0.2 * smooth(0, 0.1, x) * (1 - smooth(0.95, 1.1, x)), SAW); k.blast(1.32, 0.004, 0.8).ring(1.32, [[118, 0.8, 0.22], [263, 0.6, 0.16], [517, 0.3, 0.1]], 0.7); return k.space(0.16, 0.6, 2200, 1).out(1.4, 0.1); },
  // dozens of blades beating the air low down, none in step with the next, swelling as they climb out and thinning as they spread
  swarm_buzz: (sr, r) => { const k = new Take(sr, r, 5), g = (t: number) => smooth(0, 0.7, t) * (1 - smooth(2.6, 4.7, t)); for (let i = 0; i < 9; i++) { const f = k.u(13, 24), p = k.u(0, 6), w = k.u(1.5, 4), a = k.u(0.3, 0.6), c = k.u(190, 420); k.noise(i * 0.12, 4.9 - i * 0.12, BP, 1.1, flat(c), t => a * g(t) * Math.pow(0.5 + 0.5 * Math.sin(TAU * f * t + p + 0.8 * Math.sin(t * w)), 2)); } for (let i = 0; i < 4; i++) { const f = k.u(58, 92), p = k.u(0, 6); k.osc(0, 4.9, t => f * (1 + 0.05 * Math.sin(t * 2.3 + p)), t => 0.09 * g(t), SAW); } k.noise(0, 4.9, LP, 0.8, flat(170), t => 1.1 * g(t)).noise(0, 4.9, BP, 0.7, flat(1100), t => 0.1 * g(t)); return k.out(1.3, 0.4, 40); },
  // a flat battery: the blades slow to a flutter and it hits the dirt
  swarm_flat: (sr, r) => { const k = new Take(sr, r, 0.9), f = k.u(20, 27); k.noise(0, 0.62, BP, 1, glide(420, 160, 0.3), t => 1.1 * (1 - smooth(0.35, 0.6, t)) * Math.pow(0.5 + 0.5 * Math.sin(TAU * f * (t - 0.6 * t * t)), 2)).blast(0.62, 0.002, 0.6).osc(0.62, 0.1, glide(130, 70, 0.02), dec(0.025, 0.5)).grit(0.62, 0.14, flat(90), dec(0.05, 0.3), 400, 2400, 0.004, 0.02); return k.out(0.9, 0.05, 50); },
  swarm_pop: (sr, r) => { const k = new Take(sr, r, 0.8), v = k.u(0.9, 1.12); k.blast(0.002, 0.0011, 2.2).noise(0.002, 0.12, LP, 0.8, glide(5200 * v, 500, 0.03), dec(0.03, 1.4)).osc(0.002, 0.16, glide(210 * v, 70, 0.03), dec(0.045, 0.7)).crackle(0.02, 0.2, flat(110), dec(0.06, 0.4)); return k.echo([[0.09, 0.18, 1500]]).space(0.1, 0.4, 2000, 0.9).out(1.8, 0.1, 60); },
  // a Shrike has something in its sights: three seconds of short tones closing up, the last held
  lock_on: (sr, r) => { // no tone: the operator's trigger, a relay, and the set breaking squelch
    const k = new Take(sr, r, 0.6); tick(k, 0.001, 900, 1, 0.8); k.osc(0.001, 0.1, glide(170, 90, 0.02), dec(0.018, 0.6)).noise(0.06, 0.4, BP, 1.1, glide(2200, 1300, 0.08), t => 0.7 * smooth(0, 0.004, t) * (1 - smooth(0.2, 0.24, t))).crackle(0.06, 0.24, flat(220), flat(0.4), 0.0002); tick(k, 0.31, 1100, 0.7, 0.6); return k.out(1.9, 0.05);
  },
  // a tank's capacitors filling: contactors slamming in faster and faster over a load that leans on the whole hull, then the breaker
  rail_charge: (sr, r) => {
    const D = 1.1, k = new Take(sr, r, D + 0.12), v = k.u(0.97, 1.03), up = (t: number) => Math.min(1, t / D), e = (g: number, p: number): Curve => t => g * Math.pow(up(t), p) * (t > D ? Math.exp(-(t - D) / 0.012) : 1);
    k.osc(0, D + 0.1, t => (52 + 46 * up(t)) * v, e(0.75, 0.6), SAW).osc(0, D + 0.1, t => (52.9 + 47.4 * up(t)) * v, e(0.75, 0.6), SAW);
    k.osc(0, D + 0.1, t => (104 + 70 * up(t)) * v, e(0.34, 1), HORN).ringmod(0.1, D, t => (70 + 80 * up(t)) * v, 1.414, t => 0.3 * Math.pow(up(t + 0.1), 2), 3).noise(0, D + 0.1, LP, 0.9, t => 160 + 420 * Math.pow(up(t), 2), e(1.2, 1.2));
    k.noise(0.1, D, BP, 0.9, t => 380 + 900 * Math.pow(up(t + 0.1), 2), t => 0.7 * Math.pow(up(t + 0.1), 2.4) * (0.6 + 0.4 * Math.sin(TAU * (9 * t + 9 * t * t)))).crackle(0.35, D - 0.35, t => 30 + 300 * Math.pow(up(t + 0.35), 3), t => 0.6 * Math.pow(up(t + 0.35), 2), 0.0004);
    let t = 0.02, gap = 0.15; while (t < D - 0.02) { const g = 0.35 + 0.65 * t / D; tick(k, t, 900 + 1500 * t / D, 0.55 * g, 0.7); k.osc(t, 0.05, glide(150, 84, 0.01), dec(0.014, 0.5 * g)); t += gap; gap = Math.max(0.03, gap * 0.86); }
    return k.space(0.1, 0.35, 2600, 0.7).out(1.5, 0.02);
  },
  // the shot itself: a crack like a whip the size of a street, a slam under it, air closing behind the slug, arcs spitting off the rails as they cool
  rail_tank: (sr, r) => {
    const k = new Take(sr, r, 3), v = k.u(0.96, 1.04);
    k.ringmod(0.001, 0.5, glide(2600 * v, 150, 0.035), 1.414, dec(0.06, 1), 4).ringmod(0.06, 1.8, glide(250 * v, 58, 0.6), 2.76, ad(0.05, 0.42, 0.26)).sweep(t => 0.0005 + 0.0035 * t, 0.5);
    k.blast(0, 0.0009, 2.6).blast(0.003, 0.006, 1.7).noise(0, 0.05, HP, 0.7, flat(3600), dec(0.008, 2.6)).noise(0, 0.7, BP, 1, glide(6400, 300, 0.06), dec(0.1, 2.3)).osc(0.001, 1.1, glide(128 * v, 31 * v, 0.07), ad(0.003, 0.2, 2.1)).noise(0.004, 0.6, LP, 0.8, glide(900, 110, 0.06), ad(0.003, 0.12, 2.4));
    k.ring(0.002, PLATE, 0.24, 0.6 * v).noise(0.05, 2.2, BP, 0.8, glide(1500, 220, 0.5), ad(0.05, 0.36, 0.8)).crackle(0.12, 1.3, dec(0.35, 260), dec(0.35, 0.85), 0.0002).osc(0.12, 1.5, glide(880 * v, 130 * v, 0.42), ad(0.06, 0.32, 0.13));
    return k.echo([[0.17, 0.3, 1000], [0.41, 0.22, 560], [0.86, 0.13, 340]]).space(0.32, 2.2, 1200, 1.5).out(3, 0.7, 18, 0.35);
  },
  // four slugs from the repeater: each a flat snap with a hard metal knock in it
  rail_burst: (sr, r) => {
    const k = new Take(sr, r, 1.5), v = k.u(0.95, 1.05); for (let i = 0; i < 4; i++) { const t = i * 0.15 + k.u(0, 0.004), g = i ? k.u(0.82, 0.95) : 1; k.ringmod(t, 0.12, glide(2100 * v, 260, 0.014), 1.414, dec(0.024, 0.6 * g), 4).blast(t, 0.0007, 1.7 * g).noise(t, 0.03, HP, 0.7, flat(3000), dec(0.005, 1.5 * g)).noise(t, 0.2, BP, 1.1, glide(3800, 420, 0.025), dec(0.036, 1.7 * g)).osc(t, 0.16, glide(190 * v, 62 * v, 0.02), ad(0.0015, 0.036, 1.2 * g)).ring(t + 0.001, PLATE, 0.1 * g, 1.1 * v); tick(k, t + 0.075, 1700, 0.2, 0.6); }
    return k.crackle(0.6, 0.3, dec(0.09, 300), dec(0.1, 0.35), 0.0002).echo([[0.13, 0.22, 1300], [0.31, 0.14, 700]]).space(0.18, 0.8, 1500).out(2.3, 0.3);
  },
  // the same idea a tenth the size: a quick dry stitching
  rail_needle: (sr, r) => {
    const k = new Take(sr, r, 1.15), v = k.u(0.92, 1.08); for (let i = 0; i < 6; i++) { const t = i * 0.133 + k.u(0, 0.006), g = i ? k.u(0.7, 0.95) : 1; k.ringmod(t, 0.06, glide(3900 * v, 700, 0.008), 1.414, dec(0.011, 0.45 * g), 3).blast(t, 0.0003, 1.3 * g).noise(t, 0.02, HP, 0.8, flat(3800), dec(0.003, 1.2 * g)).noise(t, 0.08, BP, 1.3, glide(4200, 1100, 0.012), dec(0.014, 1.2 * g)).osc(t, 0.07, glide(330 * v, 120 * v, 0.01), ad(0.001, 0.014, 0.6 * g)); }
    return k.echo([[0.09, 0.18, 1700], [0.22, 0.1, 900]]).space(0.12, 0.4, 1900).out(1.8, 0.2, 40);
  },
  // spinning laser: a heavy barrel cluster grinding round with eighteen pulses a second chopped through it, so close together they make one torn note
  gatling: (sr, r) => {
    const k = new Take(sr, r, 1.45), v = k.u(0.98, 1.02), on: Curve = t => smooth(0, 0.05, t) * (t < 0.95 ? 1 : Math.exp(-(t - 0.95) / 0.1)), mot: Curve = t => smooth(0, 0.08, t) * (t < 0.95 ? 1 : Math.exp(-(t - 0.95) / 0.16)), f = (t: number) => t < 0.95 ? 1 : 0.6 + 0.4 * Math.exp(-(t - 0.95) / 0.3);
    k.osc(0, 1.4, t => 93 * v * f(t), t => 0.22 * mot(t), HORN).noise(0, 1.4, BP, 0.9, t => 420 * f(t), t => 0.7 * mot(t) * (0.65 + 0.35 * Math.sin(t * 173))).noise(0, 1.4, LP, 0.9, flat(190), t => 0.7 * mot(t));
    for (let i = 0; i < 18; i++) { const t = i * 0.0535, g = k.u(0.82, 1); k.ringmod(t, 0.06, glide(1900 * v, 190, 0.014), 1.5, dec(0.02, 1.05 * g), 4).blast(t, 0.0004, 0.8 * g).noise(t, 0.03, BP, 1.4, glide(4300, 900, 0.01), dec(0.009, 1 * g)).osc(t, 0.05, glide(170, 80, 0.012), ad(0.001, 0.016, 0.75 * g)); }
    k.osc(0, 1.2, flat(56 * v), t => 0.45 * on(t), SAW); return k.sweep(t => 0.0009 + 0.0006 * Math.sin(t * 31), 0.45).echo([[0.11, 0.16, 1200]]).space(0.14, 0.45, 1500).out(2, 0.25);
  },
  // a beam held on: a transformer under full load, a furnace breath through it and the air frying. Fades in and out so that one runs into the next
  beam_hold: (sr, r) => {
    const D = 1.55, k = new Take(sr, r, D), e = (g: number, w = 0, q = 0): Curve => t => g * smooth(0, 0.2, t) * (1 - smooth(D - 0.42, D - 0.02, t)) * (1 + w * Math.sin(t * q));
    k.osc(0, D, flat(50), e(0.5), SAW).osc(0, D, flat(75.3), e(0.3), SAW).osc(0, D, flat(50), e(0.6)).noise(0, D, BP, 0.8, t => 620 + 90 * Math.sin(t * 11), e(0.9, 0.35, 88));
    k.noise(0, D, BP, 0.8, t => 2100 + 400 * Math.sin(t * 23), e(0.4, 0.3, 67)).noise(0, D, LP, 0.8, flat(260), e(0.8)).crackle(0.05, D - 0.3, e(330), e(0.5), 0.00016); return k.space(0.1, 0.4, 2400, 0.8).out(1.5, 0.05);
  },
  // three gouts of burning gas: a thud of pressure, a breath of flame going away
  plasma: (sr, r) => {
    const k = new Take(sr, r, 1.7), v = k.u(0.94, 1.06); for (let i = 0; i < 3; i++) gout(k, i * 0.25 + k.u(0, 0.01), i ? k.u(0.8, 0.95) : 1, v, 0.16); return k.echo([[0.12, 0.2, 900], [0.3, 0.13, 500]]).space(0.2, 0.9, 1100, 1.1).out(2.1, 0.35);
  },
  plasma_big: (sr, r) => { const k = new Take(sr, r, 2.2), v = k.u(0.72, 0.8); gout(k, 0, 1.2, v, 0.34); k.blast(0, 0.004, 1.2).crackle(0.02, 1, dec(0.3, 240), dec(0.3, 0.6)); return k.echo([[0.16, 0.24, 800], [0.38, 0.15, 450]]).space(0.24, 1.3, 1000, 1.2).out(2.3, 0.5); },
  // gas splashing on something cold: a slap, then everything it touched hissing
  plasma_hit: (sr, r) => {
    const k = new Take(sr, r, 1.5), v = k.u(0.9, 1.1), a = k.u(17, 25); k.blast(0, 0.003, 1.1).noise(0, 0.4, LP, 0.8, glide(1900 * v, 150, 0.05), ad(0.004, 0.08, 2.4)).osc(0, 0.4, glide(130 * v, 46, 0.05), ad(0.003, 0.09, 1.1));
    k.noise(0.01, 1.4, HP, 0.7, glide(2600, 4600, 0.4), t => 0.6 * smooth(0, 0.03, t) * Math.exp(-t / 0.3) * (0.7 + 0.3 * Math.sin(t * a * TAU))).crackle(0.02, 1.2, dec(0.35, 380), dec(0.3, 0.8), 0.0003); return k.space(0.16, 0.6, 1800).out(1.8, 0.3);
  },
  // three old rifles fired as one: a single boom, the hill answering, then the levers worked in the quiet after it
  rifle_3030: (sr, r) => {
    const k = new Take(sr, r, 1.7), p: Shot = { crack: 0.9, T: 0.0026, body: 1.5, f: 560, k: 0.034, push: 1.5, low: 84, gap: 0.024 }; round(k, 0, 1, p); k.noise(0.001, 0.4, LP, 0.8, glide(3200, 240, 0.03), dec(0.055, 2.2)); round(k, k.u(0.012, 0.02), 0.6, { ...p, f: 690 }); round(k, k.u(0.034, 0.055), 0.45, { ...p, f: 500 });
    k.echo([[0.21, 0.36, 1100], [0.43, 0.2, 700]]).space(0.12, 0.9, 1300, 1.3); action(k, k.u(0.62, 0.7), k.u(0.17, 0.22), 0.13, 0.9); action(k, k.u(0.74, 0.8), 0.2, 0.06, 1.05); return k.out(3.6, 0.3, 40);
  },
  bark: (sr, r) => {
    const k = new Take(sr, r, 0.85), v = k.u(0.88, 1.15), n = r() < 0.5 ? 2 : 3; for (let i = 0; i < n; i++) { const t = i * k.u(0.19, 0.24), g = k.u(0.7, 1); k.osc(t, 0.14, glide(690 * v, 330 * v, 0.045), ad(0.012, 0.04, 0.9 * g), SAW).osc(t, 0.13, glide(1420 * v, 760 * v, 0.04), ad(0.01, 0.03, 0.35 * g)).noise(t, 0.13, BP, 2.4, glide(1700 * v, 800, 0.05), ad(0.008, 0.035, 1.3 * g)); }
    return k.echo([[0.09, 0.14, 1500]]).space(0.16, 0.4, 1700).out(1.4, 0.12);
  },
  // servo snarl: a low tearing growl with metal in its throat
  hound: (sr, r) => {
    const k = new Take(sr, r, 1.5), v = k.u(0.85, 1.05); k.osc(0, 1.2, t => (58 + 26 * Math.sin(t * 5.2) + 9 * Math.sin(t * 143)) * v, ad(0.12, 0.45, 0.8), SAW).osc(0.02, 1.1, t => (131 + 50 * Math.sin(t * 5.2)) * v, ad(0.16, 0.36, 0.4), SAW).noise(0, 1.2, BP, 3, t => 520 + 340 * Math.sin(t * 5.2 + 0.4), ad(0.14, 0.4, 1.2)).crackle(0.05, 0.9, dec(0.5, 160), dec(0.4, 0.5));
    return k.echo([[0.12, 0.2, 900], [0.29, 0.12, 600]]).space(0.24, 0.9, 1100).out(2, 0.3);
  },
  orbit_charge: (sr, r) => {
    const k = new Take(sr, r, 2.6); k.osc(0, 2.4, t => 38 + 62 * Math.pow(t / 2.4, 2), t => 0.6 * Math.pow(t / 2.4, 1.2), SAW).osc(0, 2.4, t => 38.7 + 64 * Math.pow(t / 2.4, 2), t => 0.5 * Math.pow(t / 2.4, 1.4), SAW).noise(0, 2.4, BP, 0.7, t => 260 + 1300 * Math.pow(t / 2.4, 2), t => 1.3 * Math.pow(t / 2.4, 2) * (0.6 + 0.4 * Math.sin(TAU * (5 * t + 3 * t * t)))).noise(0, 2.4, LP, 0.8, flat(150), t => 1.4 * Math.pow(t / 2.4, 1.5));
    return k.space(0.2, 0.8, 2200).out(1.4, 0.1);
  },
  orbit_beam: (sr, r) => {
    const k = new Take(sr, r, 6.4), e: Curve = t => t < 0.05 ? t / 0.05 : t < 4.6 ? 1 : Math.exp(-(t - 4.6) / 0.35); k.blast(0, 0.004, 1.6).osc(0, 5.8, t => 49 + 3 * Math.sin(t * 9), t => 1.1 * e(t), SAW).osc(0, 5.8, t => 98.7 + 2 * Math.sin(t * 13), t => 0.5 * e(t), SAW).osc(0, 5.6, t => 1240 + 60 * Math.sin(t * 31), t => 0.09 * e(t)).noise(0, 5.8, BP, 0.8, t => 900 + 380 * Math.sin(t * 7), t => 1.2 * e(t)).noise(0, 5.8, LP, 0.8, flat(170), t => 1.7 * e(t)).crackle(0.02, 5, t => 420 * e(t), t => 0.7 * e(t));
    return k.echo([[0.21, 0.2, 700], [0.55, 0.13, 420]]).space(0.3, 1.6, 1000).out(2.4, 0.8);
  },
  // three pulses of a Pact squad weapon: a hard electrical edge, a clashing metal body that always falls, and a dark hum left hanging
  laser: (sr, r) => {
    const k = new Take(sr, r, 0.85), gap = k.u(0.128, 0.142), v = k.u(0.93, 1.07);
    for (let i = 0; i < 3; i++) { const t = i * gap, g = i ? k.u(0.8, 0.95) : 1, w = v * k.u(0.97, 1.03); k.ringmod(t, 0.2, glide(3300 * w, 210 * w, 0.034), 1.414, dec(0.042, 1.3 * g), 3).ringmod(t, 0.16, glide(1100 * w, 120 * w, 0.034), 0.51, dec(0.05, 0.9 * g)); }
    const e = 2 * gap; k.osc(e, 0.5, glide(172 * v, 88 * v, 0.12), ad(0.02, 0.12, 0.28), SAW).osc(e, 0.5, glide(174.5 * v, 90 * v, 0.12), ad(0.02, 0.12, 0.28), SAW); k.sweep(t => 0.0011 + 0.0009 * Math.sin(t * 19), 0.7);
    for (let i = 0; i < 3; i++) { const t = i * gap, g = i ? 0.88 : 1; k.blast(t, 0.0005, 0.9 * g).noise(t, 0.03, HP, 0.8, flat(3000), dec(0.0035, 1.1 * g)).osc(t, 0.14, glide(260 * v, 74, 0.02), ad(0.001, 0.03, 0.6 * g)); }
    return k.echo([[0.07, 0.16, 1500], [0.16, 0.12, 700]]).space(0.18, 0.5, 1300).out(1.9, 0.15);
  },
  // two plasma pulses. Each lands as a push in the chest, tears downwards and leaves a purple growl behind it
  laser_heavy: (sr, r) => {
    const k = new Take(sr, r, 1.5), v = k.u(0.94, 1.06), at = [0, k.u(0.25, 0.27)];
    for (const t of at) { const g = t ? 0.9 : 1; k.ringmod(t, 0.42, glide(2700 * v, 100 * v, 0.055), 1.414, dec(0.09, 1.5 * g), 4).ringmod(t, 0.36, glide(720 * v, 66 * v, 0.06), 0.53, dec(0.1, 1.1 * g), 3).noise(t, 0.3, BP, 2, glide(3600, 260, 0.045), dec(0.06, 1.1 * g)); }
    for (const f of [71, 72.6, 107.5]) k.osc(at[1], 1, glide(f * 1.9 * v, f * v, 0.13), ad(0.03, 0.22, 0.32), SAW); k.sweep(t => 0.0016 + 0.0013 * Math.sin(t * 13), 0.75);
    for (const t of at) { const g = t ? 0.9 : 1; k.blast(t, 0.0012, 1.5 * g).noise(t, 0.04, HP, 0.8, flat(2600), dec(0.006, 1.7 * g)).osc(t, 0.3, glide(210 * v, 55, 0.03), ad(0.003, 0.065, 1.05 * g)).crackle(t + 0.004, 0.2, dec(0.07, 520), dec(0.06, 0.55 * g)); }
    return k.echo([[0.09, 0.18, 1100], [0.23, 0.16, 520]]).space(0.24, 0.9, 900, 1.1).out(2.2, 0.35);
  },
  // a pulse going into armour: a spit of sparks, plating ticking as it heats, the paint frying off
  laser_hit: (sr, r) => {
    const k = new Take(sr, r, 0.95), v = k.u(0.88, 1.12), a = k.u(23, 31); k.ringmod(0, 0.2, glide(1900 * v, 240, 0.025), 1.414, dec(0.035, 0.8)).sweep(t => 0.0007 + 0.004 * t, 0.6);
    k.blast(0, 0.0007, 1).noise(0, 0.04, HP, 0.7, flat(3000), dec(0.005, 1.3)).osc(0, 0.15, glide(190, 80, 0.02), dec(0.03, 0.6)).ring(0, PLATE, 0.1, 1.25 * v);
    k.noise(0.006, 0.9, HP, 0.8, glide(5200, 3000, 0.3), t => 0.42 * Math.exp(-t / 0.2) * (0.6 + 0.4 * Math.sin(t * a * TAU) * Math.sin(t * 71))).crackle(0.004, 0.85, dec(0.3, 520), dec(0.22, 0.95), 0.00016).grit(0.05, 0.6, dec(0.25, 60), dec(0.22, 0.3), 2400, 7000, 0.002, 0.009);
    return k.space(0.12, 0.4, 3200, 0.8).out(1.6, 0.25);
  },
  // what comes back off the hills after a shot in the quiet: no crack of its own, three soft returns and a long breath of air
  still_echo: (sr, r) => {
    const k = new Take(sr, r, 3.2); for (const [t, g, f] of [[0.06, 1, 1100], [k.u(0.3, 0.4), 0.6, 800], [k.u(0.72, 0.9), 0.34, 560]]) k.noise(t, 0.7, LP, 0.8, glide(f, f * 0.4, 0.25), ad(0.018, 0.13, g));
    k.noise(0.1, 3, BP, 0.6, glide(520, 180, 0.9), ad(0.16, 0.85, 0.22)); return k.out(1.1, 0.7, 70);
  },
  // one rifle a long way off: the flat crack first, then its own echo
  still_far: (sr, r) => {
    const k = new Take(sr, r, 2.4); k.noise(0, 0.09, BP, 0.9, glide(2100, 800, 0.02), ad(0.0015, 0.016, 1)); k.noise(0.05, 0.5, LP, 0.8, glide(700, 220, 0.12), ad(0.006, 0.09, 0.75));
    k.noise(k.u(0.4, 0.55), 0.8, LP, 0.8, glide(520, 180, 0.2), ad(0.03, 0.2, 0.3)); k.noise(0.1, 2.2, BP, 0.6, glide(400, 160, 0.7), ad(0.1, 0.55, 0.12)); return k.out(1.1, 0.5, 80);
  },
  rifle: (sr, r) => {
    const k = new Take(sr, r, 0.95), p: Shot = { crack: 1.15, T: 0.0008, body: 1.35, f: 1500, k: 0.013, push: 0.75, low: 128, gap: 0.03 }, n = r() < 0.5 ? 3 : 4; let t = 0;
    for (let i = 0; i < n; i++) { round(k, t, i ? k.u(0.6, 0.95) : 1, { ...p, f: k.u(1250, 1700) }); action(k, t + 0.044, 0.024, 0.07, 1.15); t += i === 1 ? k.u(0.13, 0.17) : k.u(0.082, 0.1); } // two men, not quite together
    return k.echo([[0.17, 0.2, 1700], [0.36, 0.1, 900]]).space(0.07, 0.35, 2000).out(1.9, 0.2, 60);
  },
  // a crew's nine-millimetre: a flat dry pop with nothing under it, the slide, a shell case on the road
  pistol: (sr, r) => {
    const k = new Take(sr, r, 0.8), n = 1 + (r() * 2.99 | 0); let t = 0; for (let i = 0; i < n; i++) { round(k, t, i ? k.u(0.75, 0.95) : 1, { crack: 0.55, T: 0.00075, body: 1.6, f: 1150, k: 0.0095, push: 0.28, low: 190, gap: 0.004 }); action(k, t + 0.036, 0.03, 0.09, 1.4); t += k.u(0.17, 0.24); }
    k.ring(k.u(0.42, 0.5), [[4300, 0.6, 0.02], [6900, 0.5, 0.014]], 0.05); return k.echo([[0.12, 0.1, 1500]]).space(0.06, 0.25, 2200).out(1.5, 0.15, 70);
  },
  // incoming, the near miss: the shock wave of a round going past your head, the air closing behind it, sometimes a second
  snap: (sr, r) => {
    const k = new Take(sr, r, 0.55), n = r() < 0.4 ? 2 : 1; for (let i = 0; i < n; i++) { const t = i * k.u(0.085, 0.12), g = i ? 0.7 : 1, v = k.u(0.85, 1.2); k.blast(t, 0.00016, 1.7 * g).blast(t + 0.0006, 0.00016, 1.2 * g).noise(t, 0.02, HP, 0.8, flat(4200), dec(0.0022, 1.5 * g)).noise(t + 0.002, 0.24, BP, 5, glide(5200 * v, 1300 * v, 0.045), ad(0.006, 0.04, 1.1 * g)).noise(t + 0.002, 0.2, HP, 0.7, flat(3800), dec(0.03, 0.2 * g)); }
    return k.echo([[0.13, 0.16, 2200]]).space(0.06, 0.25, 2600).out(1.4, 0.12, 120);
  },
  // incoming, into the ground: a short blunt thud and the clods coming down after it
  dirt_hit: (sr, r) => {
    const k = new Take(sr, r, 0.75), n = 2 + (r() * 1.99 | 0); let t = 0; for (let i = 0; i < n; i++) { const g = i ? k.u(0.5, 0.95) : 1, v = k.u(0.85, 1.2); k.blast(t, 0.0011, 0.8 * g).noise(t, 0.12, LP, 0.8, glide(1900 * v, 260, 0.014), dec(0.02, 2.2 * g)).osc(t, 0.12, glide(190 * v, 92 * v, 0.014), ad(0.001, 0.02, 0.7 * g)).noise(t + 0.004, 0.2, BP, 0.7, glide(2600, 1300, 0.05), ad(0.012, 0.035, 0.42 * g)).grit(t + 0.02, 0.32, dec(0.12, 260), dec(0.1, 0.32 * g), 500, 3400, 0.0015, 0.006); t += k.u(0.07, 0.12); }
    return k.space(0.05, 0.2, 1500).out(1.7, 0.18, 45);
  },
  // the .50: slow enough to count, each round a separate blow, belt and bolt working between them
  mg: (sr, r) => {
    const k = new Take(sr, r, 1.15), gap = k.u(0.118, 0.128), n = r() < 0.5 ? 4 : 5;
    for (let i = 0; i < n; i++) { const t = i * gap + (i ? k.u(-0.004, 0.004) : 0); round(k, t, i ? k.u(0.82, 0.96) : 1, { crack: 0.95, T: 0.0019, body: 1.5, f: 720, k: 0.019, push: 1.35, low: 94, gap: 0.021 }); action(k, t + 0.056, 0.032, 0.1, 0.8); }
    return k.echo([[0.19, 0.22, 1200], [0.41, 0.12, 700]]).space(0.08, 0.45, 1500).out(2.1, 0.22, 45);
  },
  autocannon: (sr, r) => {
    const k = new Take(sr, r, 1.25), t1 = k.u(0.21, 0.225);
    for (const [t, g] of [[0, 1], [t1, 0.94]]) { round(k, t, g, { crack: 1, T: 0.0036, body: 1.35, f: 470, k: 0.034, push: 1.7, low: 72, gap: 0.017 }); k.ring(t + 0.002, [[196, 0.5, 0.05], [333, 0.4, 0.035]], 0.6 * g).crackle(t + 0.004, 0.1, dec(0.05, 480), dec(0.035, 0.5 * g)); action(k, t + 0.088, 0.045, 0.13, 0.62); }
    return k.echo([[0.2, 0.26, 1000], [0.44, 0.15, 600]]).space(0.12, 0.7, 1300, 1.2).out(2.4, 0.25, 40);
  },
  tank_gun: (sr, r) => {
    const k = new Take(sr, r, 3), v = k.u(0.95, 1.05);
    k.blast(0, 0.0055, 2).blast(0.013, 0.009, 1).noise(0, 0.06, HP, 0.7, flat(2200), dec(0.008, 1.5));
    k.noise(0, 0.6, LP, 0.8, glide(5200, 220, 0.045), dec(0.1, 2.7)).osc(0.001, 1.3, glide(118 * v, 33 * v, 0.07), ad(0.003, 0.24, 2)).osc(0.001, 0.4, glide(290 * v, 95, 0.04), dec(0.06, 0.7));
    k.crackle(0.01, 0.4, dec(0.12, 520), dec(0.1, 0.9)).noise(0.02, 2.6, BP, 0.8, glide(860, 190, 0.4), ad(0.03, 0.42, 0.6)).noise(0.04, 2.8, LP, 1, glide(340, 70, 0.4), t => 1.1 * smooth(0, 0.1, t) * Math.exp(-t / 0.62));
    k.echo([[0.17, 0.26, 900], [0.38, 0.2, 520], [0.71, 0.14, 340], [1.24, 0.09, 240]]).space(0.32, 2.2, 1200, 1.4);
    k.ring(0.43, PLATE, 0.05, 0.62).ring(0.49, PLATE, 0.035, 0.75); // breech, then the case hitting the basket
    return k.out(3, 0.7, 18, 0.35);
  },
  arty_fire: (sr, r) => {
    const k = new Take(sr, r, 4), v = k.u(0.95, 1.05);
    k.blast(0, 0.011, 1.9).noise(0, 0.05, HP, 0.7, flat(1800), dec(0.008, 0.7)).noise(0, 0.9, LP, 0.8, glide(3000, 150, 0.07), dec(0.17, 2.8));
    k.osc(0.001, 2, glide(96 * v, 29 * v, 0.11), ad(0.004, 0.36, 2)).osc(0.001, 0.6, glide(215 * v, 74, 0.06), dec(0.09, 0.6)).ring(0.004, [[143, 0.4, 0.16], [231, 0.22, 0.12], [388, 0.12, 0.08]], 1, v);
    k.crackle(0.012, 0.45, dec(0.13, 360), dec(0.12, 0.6), 0.0007).noise(0.05, 3.6, BP, 0.7, glide(620, 150, 0.6), ad(0.05, 0.62, 0.62)).noise(0.06, 3.8, LP, 1, glide(280, 62, 0.6), t => 1.3 * smooth(0, 0.14, t) * Math.exp(-t / 0.85));
    k.echo([[0.23, 0.3, 620], [0.55, 0.22, 400], [1.02, 0.16, 260], [1.7, 0.1, 190]]).space(0.36, 3, 950, 1.6);
    return k.ring(0.62, PLATE, 0.03, 0.55).out(2.9, 1, 18, 0.35);
  },
  missile: (sr, r) => {
    const k = new Take(sr, r, 2), t = k.u(0.1, 0.13); k.blast(0, 0.0028, 1.5).noise(0, 0.2, BP, 0.8, glide(1300, 380, 0.03), dec(0.035, 1.6)).osc(0, 0.25, glide(190, 70, 0.03), dec(0.05, 1));
    motor(k, t, 2 - t, 1.1, 2600, 620, 0.42, k.u(0, 6)); k.blast(t, 0.0016, 0.9); return k.echo([[0.15, 0.18, 900]]).space(0.2, 1, 1600).out(1.7, 0.5);
  },
  sam: (sr, r) => {
    const k = new Take(sr, r, 2.8); k.blast(0, 0.005, 1.6).noise(0, 0.4, LP, 0.8, glide(4200, 260, 0.05), dec(0.09, 2)).osc(0, 0.6, glide(120, 42, 0.07), dec(0.16, 1.4));
    motor(k, 0.05, 2.75, 1.25, 3400, 480, 0.6, k.u(0, 6)); k.osc(0.05, 1.6, glide(1500, 520, 0.6), ad(0.1, 0.4, 0.06), SAW);
    return k.echo([[0.21, 0.2, 700], [0.47, 0.13, 420]]).space(0.24, 1.5, 1300, 1.2).out(2, 0.8);
  },
  rocket: (sr, r) => {
    const k = new Take(sr, r, 2.6); for (let i = 0; i < 7; i++) { const t = i * 0.17 + (i ? k.u(-0.02, 0.02) : 0), g = k.u(0.8, 1); k.blast(t, 0.0022, g).osc(t, 0.2, glide(170, 62, 0.03), dec(0.05, g * 0.8)); motor(k, t, 1.1, g * 0.75, k.u(2300, 3300), 520, 0.17, i * 2.1); }
    return k.echo([[0.19, 0.2, 800], [0.43, 0.13, 480]]).space(0.24, 1.3, 1400, 1.2).out(2, 0.7);
  },
  bomb_whistle: (sr, r) => {
    const k = new Take(sr, r, 2), f = (t: number) => 1750 - 1050 * Math.pow(t / 2, 1.6), a = (t: number) => 0.05 + 0.95 * Math.pow(t / 1.95, 2.2), ph = k.u(0, 6), w = (t: number) => 1 + 0.006 * Math.sin(t * 43 + ph);
    k.noise(0, 2, BP, 26, t => f(t) * w(t), t => a(t) * 5).osc(0, 2, t => f(t) * w(t), t => a(t) * 0.3).osc(0, 2, t => f(t) * 1.494, t => a(t) * 0.07).noise(0, 2, BP, 0.7, t => 500 + 500 * t, t => a(t) * a(t) * 0.5);
    return k.space(0.15, 0.7, 2500).out(1.2, 0.035);
  },
  shell_whistle: (sr, r) => {
    const k = new Take(sr, r, 1.42), f = (t: number) => 2100 * Math.pow(0.3, Math.pow(t / 1.4, 2.4)), a = (t: number) => 0.03 + 0.97 * Math.pow(t / 1.38, 3), w = k.u(23, 29); // tearing canvas, then a goods train
    k.noise(0, 1.42, BP, 9, f, t => a(t) * 2.4).noise(0, 1.42, BP, 1, t => f(t) * 0.42, t => a(t) * 1.5 * (1 + 0.35 * Math.sin(t * w * TAU))).osc(0, 1.42, f, t => a(t) * 0.16);
    k.noise(0, 1.42, LP, 1, flat(190), t => Math.pow(t / 1.4, 5) * 3).crackle(0.2, 1.2, t => 60 + 300 * t, t => a(t) * 0.7);
    return k.out(1.7, 0.03);
  },
  explosion_small: (sr, r) => boom(sr, r, { len: 1.7, T: 0.0028, crack: 1.7, f0: 170, f1: 58, sub: 1.2, subK: 0.1, body: 1.05, bodyK: 0.062, bright: 6500, roil: 0.18, crackle: 0.8, dirt: 0.55, dirtAt: 0.14, stones: 14, echo: [[0.09, 0.2, 1300], [0.21, 0.15, 800], [0.44, 0.09, 500]], tail: 0.24, rt: 1.2, drive: 2.3 }),
  explosion_shell: (sr, r) => boom(sr, r, { len: 3.3, T: 0.0052, crack: 1.9, f0: 125, f1: 40, sub: 1.6, subK: 0.22, body: 1.2, bodyK: 0.12, bright: 6000, roil: 0.32, crackle: 0.95, dirt: 0.6, dirtAt: 0.3, stones: 16, echo: [[0.15, 0.24, 1000], [0.36, 0.17, 560], [0.68, 0.1, 380]], tail: 0.3, rt: 2.1, drive: 2.8 }),
  // a howitzer round landing: a dry crack, then a hard, deep, overdriven thump that punches and stops, clods and stones raining for three seconds, and the blow rolling away over the hills
  explosion_arty: (sr, r) => boom(sr, r, { len: 6.2, T: 0.0095, crack: 2.3, f0: 124, f1: 29, sub: 2.5, subK: 0.42, body: 1.75, bodyK: 0.2, bright: 4300, roil: 0.6, crackle: 1.2, dirt: 1.3, dirtAt: 0.5, stones: 46, echo: [[0.17, 0.32, 760], [0.44, 0.26, 430], [0.96, 0.19, 270], [1.7, 0.12, 190]], tail: 0.4, rt: 3.8, drive: 4.4 }),
  explosion_bomb: (sr, r) => boom(sr, r, { len: 6.8, T: 0.013, crack: 1.9, f0: 88, f1: 27, sub: 2.1, subK: 0.55, body: 1.4, bodyK: 0.27, bright: 5000, roil: 0.66, crackle: 1.15, dirt: 0.95, dirtAt: 1.1, stones: 26, echo: [[0.24, 0.3, 650], [0.62, 0.24, 380], [1.27, 0.16, 240]], tail: 0.38, rt: 4, drive: 3.6 }),
  explosion_far: (sr, r) => { // the crack has died on the way; what arrives is the ground and several paths of air
    const k = new Take(sr, r, 3.6), v = k.u(0.92, 1.08); let t = 0;
    for (const g of [1, 0.55, 0.42, 0.28, 0.2]) { k.noise(t, 1.6, LP, 0.9, glide(520 * v, 110, 0.16), ad(0.014, 0.17, g * 3)).osc(t, 1.4, glide(82 * v, 36, 0.12), ad(0.014, 0.22, g * 1.2)); t += k.u(0.1, 0.34); }
    k.noise(0.01, 2.4, BP, 0.7, glide(820, 330, 0.4), ad(0.02, 0.34, 1.5)); k.noise(0.05, 3.5, LP, 1, glide(260, 80, 0.7), t => 1.9 * smooth(0, 0.2, t) * Math.exp(-t / 0.85) * (0.7 + 0.3 * Math.sin(t * 17))).crackle(0.01, 0.6, dec(0.2, 90), dec(0.2, 0.35), 0.0022);
    return k.echo([[0.44, 0.3, 300], [1.05, 0.2, 220]]).space(0.35, 2.8, 600, 1.7).out(2, 1.1);
  },
  nuke_boom: (sr, r) => {
    const k = new Take(sr, r, 8), p = k.u(0, 6);
    k.blast(0, 0.034, 2.6).blast(0.21, 0.05, 1.5).noise(0, 0.09, HP, 0.7, flat(1500), dec(0.014, 1.1)); // front, then the ground reflection
    k.noise(0, 3, LP, 0.8, glide(4200, 130, 0.17), ad(0.004, 0.5, 2.8)).noise(0.2, 3, LP, 0.8, glide(1900, 110, 0.3), ad(0.01, 0.6, 1.8));
    k.osc(0, 7, glide(62, 24, 0.7), ad(0.008, 1.7, 2.3)).osc(0, 6, glide(124, 47, 0.6), ad(0.008, 1.1, 1.1)).osc(0.2, 4, glide(150, 71, 0.7), ad(0.02, 0.8, 0.45));
    k.noise(0.1, 7.9, LP, 1.1, glide(520, 62, 1.5), t => 5.5 * smooth(0, 0.5, t) * Math.exp(-t / 2.1) * (0.62 + 0.38 * Math.sin(t * 7.1 + p) * Math.sin(t * 3.3 + 1)));
    k.noise(0.1, 7.9, BP, 0.7, glide(700, 170, 1.8), t => 0.9 * smooth(0, 0.4, t) * Math.exp(-t / 1.7) * (0.7 + 0.3 * Math.sin(t * 11 + p)));
    k.crackle(0.03, 4, t => 380 * Math.exp(-t / 1.1) + 8, dec(0.9, 1.1), 0.0011);
    return k.echo([[0.53, 0.3, 380], [1.31, 0.24, 240], [2.45, 0.17, 170]]).space(0.4, 6, 700, 2.1).out(2.8, 2.6, 12, 0.36);
  },
  nuke_wind: (sr, r) => { // the outflow hits, stalls, and is drawn back towards the burst
    const k = new Take(sr, r, 6), p = k.u(0, 6), g = (t: number) => smooth(0, 0.35, t) * Math.exp(-Math.max(0, t - 0.5) / 1.15) + 0.62 * smooth(2.5, 3.6, t) * (1 - smooth(4, 5.95, t)), gust = (t: number) => g(t) * (0.8 + 0.2 * Math.sin(t * 9.3 + p) * Math.sin(t * 5.1)), pit = (t: number) => 0.5 + 0.8 * g(t);
    k.noise(0, 6, LP, 0.8, t => 130 + 330 * g(t), t => gust(t) * 3).noise(0, 6, BP, 0.7, t => 900 * pit(t), t => gust(t) * 1.5).noise(0, 6, HP, 0.7, flat(3800), t => g(t) * g(t) * 0.28);
    k.noise(0, 6, BP, 14, t => 440 * pit(t) * (1 + 0.05 * Math.sin(t * 6 + p)), t => gust(t) * 2.4).noise(0, 6, BP, 18, t => 730 * pit(t) * (1 + 0.06 * Math.sin(t * 4.3)), t => gust(t) * 1.5);
    k.grit(0.15, 5.6, t => 130 * g(t) + 2, t => 0.4 * g(t), 500, 4200, 0.002, 0.01).grit(0.3, 5, t => 9 * g(t), t => 0.7 * g(t), 140, 700, 0.01, 0.05);
    return k.space(0.2, 1.6, 1500, 1.4).out(1.8, 0.7);
  },
  collapse: (sr, r) => {
    const k = new Take(sr, r, 4.4), fall = (t: number) => smooth(0.1, 0.8, t) * (t < 1.5 ? 1 : Math.exp(-(t - 1.5) / 0.55));
    k.blast(0, 0.002, 1).noise(0, 0.2, BP, 0.9, glide(1700, 500, 0.03), dec(0.04, 1.4)).crackle(0.03, 0.7, flat(48), dec(0.5, 0.9), 0.0009); // the frame letting go
    k.osc(0.05, 0.9, t => 74 + 26 * Math.sin(t * 5) + 18 * t, t => 0.16 * smooth(0, 0.3, t) * (1 - smooth(0.6, 0.88, t)), SAW);
    for (const [t, g] of [[0.42, 0.75], [0.71, 0.9], [0.93, 1], [1.24, 1.15], [1.52, 0.95], [1.86, 0.6], [2.3, 0.35]]) { const x = t + k.u(-0.05, 0.05), f = k.u(58, 84); k.blast(x, 0.004, g * 0.6).osc(x, 0.6, glide(f * 1.8, f * 0.62, 0.04), ad(0.003, 0.12, g * 1.3)).noise(x, 0.4, LP, 0.9, glide(1900, 220, 0.04), dec(0.075, g * 1.7)).grit(x + 0.01, 0.22, dec(0.09, 320), dec(0.09, g * 0.5), 260, 1900, 0.004, 0.018); }
    k.noise(0.1, 4.2, LP, 1, glide(420, 110, 1.6), t => 2.3 * fall(t)).noise(0.3, 4, BP, 0.6, glide(1900, 750, 1.4), t => 0.5 * smooth(0, 0.9, t) * Math.exp(-Math.max(0, t - 1) / 0.8));
    k.grit(0.35, 3.8, t => 260 * fall(t) + 7 * Math.exp(-t / 2.5), t => 0.13 + 0.55 * fall(t), 280, 2600, 0.003, 0.02).grit(0.6, 1.6, flat(26), t => 0.16 * fall(t), 3200, 8800, 0.01, 0.05);
    return k.echo([[0.16, 0.18, 800], [0.39, 0.12, 460]]).space(0.24, 1.6, 1200, 1.2).out(2.4, 0.7);
  },
  glass: (sr, r) => {
    const k = new Take(sr, r, 1.3); k.noise(0, 0.06, HP, 0.7, flat(2200), dec(0.009, 1.3)).blast(0, 0.0008, 0.9).ring(0, [[620, 0.4, 0.02], [1840, 0.6, 0.03], [3170, 0.7, 0.05], [4630, 0.6, 0.06]], 0.7, k.u(0.93, 1.07));
    k.grit(0.004, 0.25, dec(0.07, 650), dec(0.07, 0.55), 2300, 9500, 0.004, 0.03).grit(0.22, 1, t => 190 * Math.exp(-t / 0.28) + 8, dec(0.4, 0.5), 2700, 9800, 0.012, 0.06);
    return k.space(0.12, 0.4, 5000, 0.7).out(1.4, 0.25);
  },
  ricochet: (sr, r) => {
    const k = new Take(sr, r, 0.8), f = k.u(2300, 3500), w = k.u(44, 66), bend = k.u(0.34, 0.5), g = (t: number) => f * (bend + (1 - bend) * Math.exp(-t / 0.2)) * (1 + 0.03 * Math.sin(t * w * TAU)), a = (t: number) => Math.min(1, t / 0.008) * Math.exp(-t / 0.12) * (0.5 + 0.5 * Math.sin(t * w * TAU)); // a hard smack on plate, then the bent round tumbling away: mostly torn air, very little note
    k.blast(0, 0.0005, 1.5).noise(0, 0.05, BP, 0.8, flat(3600), dec(0.005, 1.9)).ring(0, SPANNER, 0.24, k.u(0.8, 1.1)).ring(0, PLATE, 0.16, 1.2).osc(0.004, 0.7, g, t => a(t) * 0.2).noise(0.004, 0.75, BP, 9, g, t => a(t) * 2.1).noise(0.004, 0.5, BP, 1.2, t => g(t) * 1.5, t => a(t) * 0.35);
    return k.grit(0.02, 0.25, flat(80), dec(0.07, 0.3), 900, 4500, 0.0015, 0.005).echo([[0.16, 0.14, 2000]]).space(0.08, 0.35, 2600).out(1.5, 0.2, 60);
  },
  metal_hit: (sr, r) => {
    const k = new Take(sr, r, 0.8), n = r() < 0.5 ? 1 : 2; let t = 0; for (let i = 0; i < n; i++) { const v = k.u(0.85, 1.15), g = i ? 0.7 : 1; k.blast(t, 0.0009, 1.6 * g).noise(t, 0.05, BP, 0.7, flat(2500), dec(0.0055, 2 * g)).ring(t, PLATE.map(([f, l, d]) => [f, l, d * 0.5] as const), 0.42 * g, v).ring(t + 0.0004, PLATE.map(([f, l, d]) => [f, l, d * 0.35] as const), 0.24 * g, v * 1.017).osc(t, 0.2, glide(210, 98, 0.02), dec(0.028, 0.8 * g)); t += k.u(0.09, 0.14); }
    return k.grit(0.015, 0.22, flat(110), dec(0.06, 0.26), 1500, 6500, 0.002, 0.008).echo([[0.15, 0.12, 1500]]).space(0.07, 0.35, 2400).out(1.8, 0.2, 50);
  },
  chute_open: (sr, r) => {
    const k = new Take(sr, r, 1.7), w = k.u(15, 18), flap = (t: number) => 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(TAU * (w * t - 2.4 * t * t)), 2.5); // silk running out, the snatch, then a settling canopy
    k.noise(0, 0.36, BP, 1, t => 900 + 3800 * t, t => 0.7 * smooth(0, 0.3, t) * (0.7 + 0.3 * Math.sin(t * 190))).noise(0.34, 0.3, LP, 0.9, glide(1700, 190, 0.05), ad(0.004, 0.07, 3.2)).osc(0.34, 0.4, glide(125, 52, 0.04), ad(0.004, 0.08, 1.3)).blast(0.34, 0.0028, 0.8);
    k.noise(0.38, 1.3, BP, 0.8, glide(1100, 480, 0.5), t => 1.5 * flap(t) * Math.exp(-t / 0.36)).noise(0.38, 1.3, HP, 0.7, flat(3000), t => 0.24 * flap(t + 0.01) * Math.exp(-t / 0.3)).noise(0.38, 1.3, LP, 1, flat(210), t => 1.3 * flap(t) * Math.exp(-t / 0.3));
    k.osc(0.36, 0.3, t => 460 + 60 * Math.sin(t * 80), t => 0.05 * Math.exp(-t / 0.07), SAW); return k.space(0.12, 0.6, 2200).out(1.4, 0.35);
  },
  land_thud: (sr, r) => {
    const k = new Take(sr, r, 1.2), v = k.u(0.92, 1.08); k.blast(0, 0.006, 1).osc(0, 0.6, glide(118 * v, 41 * v, 0.045), ad(0.003, 0.11, 1.8)).noise(0, 0.4, LP, 0.9, glide(1500, 160, 0.03), dec(0.06, 2.4)).ring(0.012, PLATE, 0.07, 0.7 * v);
    k.osc(0.17, 0.3, glide(88 * v, 46 * v, 0.03), ad(0.004, 0.055, 0.6)).ring(0.18, PLATE, 0.05, 0.93 * v).noise(0.17, 0.2, LP, 0.9, glide(900, 200, 0.03), dec(0.035, 0.8)); // rebound on the springs
    k.grit(0.02, 0.9, dec(0.2, 240), dec(0.17, 0.42), 420, 3000, 0.002, 0.008).noise(0.03, 1, BP, 0.6, glide(1700, 800, 0.3), ad(0.05, 0.17, 0.34)); return k.space(0.14, 0.7, 1300).out(2, 0.3);
  },
  gau8: (sr, r) => { // sixty-five rounds a second: a tearing drone, heard after the ground has already gone up
    const k = new Take(sr, r, 3.4), T = 1.8, f = (t: number) => 65 * (0.72 + 0.28 * smooth(0, 0.18, t)) * (1 - 0.05 * t), env = (t: number) => smooth(0, 0.05, t) * (1 - smooth(T - 0.05, T + 0.12, t)), beat = (t: number) => 0.45 + 0.55 * Math.pow(Math.abs(Math.sin(Math.PI * 62 * t)), 0.7);
    k.osc(0, 2.1, f, t => 1.1 * env(t), SAW).osc(0, 2.1, t => f(t) * 2.01, t => 0.6 * env(t), SAW).osc(0, 2.1, t => f(t) * 0.5, t => 0.35 * env(t));
    k.noise(0, 2.1, BP, 0.8, t => 900 - 140 * t, t => 3 * env(t) * beat(t)).noise(0, 2.1, LP, 0.9, flat(260), t => 1.6 * env(t)).crackle(0.01, 1.85, flat(700), t => 0.9 * env(t), 0.0003).noise(0, 2.1, HP, 0.7, flat(2600), t => 0.7 * env(t) * beat(t)).noise(T, 1.5, LP, 0.9, glide(700, 180, 0.4), ad(0.03, 0.42, 0.9));
    return k.echo([[0.21, 0.26, 900], [0.52, 0.18, 520]]).space(0.24, 1.7, 1300, 1.3).out(2.4, 0.5);
  },
  jet_pass: (sr, r) => { // nearest at 2.1 s
    const k = new Take(sr, r, 4), v = k.u(0.96, 1.04), at = 2.1, c = 0.3, dop = (t: number) => { const x = (t - at) / c; return 1 / (1 + 0.42 * x / Math.sqrt(1 + x * x)); }, near = (t: number) => 1 / Math.sqrt(1 + Math.pow((t - at) / c, 2)), front = (t: number) => near(t) * (1 - 0.85 * smooth(at - 0.1, at + 0.35, t)) * smooth(0, 0.5, t), rear = (t: number) => (t < at ? Math.pow(near(t), 1.5) : Math.pow(near(t - 0.1), 0.78)) * smooth(0, 0.6, t) * (1 - smooth(3.1, 4, t));
    for (const [f, g] of [[2350, 0.2], [3120, 0.12], [1180, 0.1]]) k.osc(0, 4, t => f * v * dop(t), t => front(t) * g).noise(0, 4, BP, 24, t => f * v * dop(t), t => front(t) * g * 9);
    k.noise(0, 4, BP, 0.8, t => 1500 * Math.pow(dop(t), 1.6), t => rear(t) * 1.7).noise(0, 4, LP, 1, t => 330 * Math.pow(dop(t), 1.5), t => rear(t) * 3.4 * (t > at ? 1 : 0.6)).noise(0, 4, HP, 0.7, flat(3600), t => Math.pow(near(t), 1.6) * 0.5);
    k.crackle(1.7, 2.1, t => 60 + 380 * smooth(0.3, 0.6, t), t => 0.95 * smooth(0, 0.3, t) * rear(t + 1.7), 0.0006).osc(1.9, 2, glide(74, 48, 0.6), t => 0.75 * smooth(0, 0.35, t) * rear(t + 1.9));
    return k.echo([[0.27, 0.16, 800], [0.61, 0.12, 460]]).space(0.18, 1.6, 1400, 1.3).out(2, 0.5);
  },
  smoke_pop: (sr, r) => {
    const k = new Take(sr, r, 1.5); for (const [t, g] of [[0, 1], [k.u(0.07, 0.09), 0.75], [k.u(0.15, 0.18), 0.85]]) k.blast(t, 0.0016, g).osc(t, 0.16, glide(430, 150, 0.018), ad(0.001, 0.026, g * 1.2)).noise(t, 0.12, BP, 1.2, glide(1500, 420, 0.02), dec(0.02, g * 1.2)); // three hollow tubes
    k.noise(0.12, 1.38, BP, 0.8, glide(4800, 2300, 0.5), t => 0.62 * smooth(0, 0.1, t) * Math.exp(-t / 0.5) * (0.85 + 0.15 * Math.sin(t * 83))).crackle(0.15, 1.1, flat(70), dec(0.4, 0.25), 0.0002);
    return k.echo([[0.1, 0.16, 1200]]).space(0.14, 0.6, 2200).out(1.5, 0.4);
  },
  flare: (sr, r) => {
    const k = new Take(sr, r, 2); for (let i = 0; i < 6; i++) { const t = i * 0.125 + (i ? k.u(-0.012, 0.012) : 0), g = k.u(0.8, 1); k.blast(t, 0.0011, g).osc(t, 0.12, glide(310, 120, 0.015), dec(0.022, g)).noise(t, 0.1, BP, 0.9, glide(2600, 900, 0.02), dec(0.014, g * 1.2)).noise(t + 0.02, 1.2, BP, 0.8, glide(5600, 2600, 0.4), ad(0.05, 0.3, 0.2 * g)); }
    return k.crackle(0.05, 1.7, dec(0.8, 210), dec(0.6, 0.35), 0.00022).echo([[0.13, 0.16, 1300]]).space(0.16, 0.7, 2200).out(1.5, 0.5);
  },
  emp: (sr, r) => { // a flat crack high up, the 50 Hz grid straining, breakers falling out, then nothing
    const k = new Take(sr, r, 2.8), sag = (t: number) => 100 * (1 + 0.05 * Math.sin(t * 31)) * (t < 0.75 ? 1 : Math.max(0.2, 1 - (t - 0.75) * 0.75)), hum = (t: number) => smooth(0, 0.05, t) * (0.6 + 0.4 * smooth(0.1, 0.7, t)) * (t < 0.75 ? 1 : Math.exp(-(t - 0.75) / 0.33)) * (0.85 + 0.15 * Math.sin(t * 57));
    k.blast(0, 0.0012, 1.8).noise(0, 0.12, HP, 0.7, flat(2600), dec(0.014, 1.5)).osc(0, 1, glide(96, 38, 0.09), ad(0.003, 0.2, 1.5)).noise(0, 0.9, LP, 0.9, glide(2400, 160, 0.06), dec(0.13, 1.4));
    k.osc(0.03, 2, sag, t => 0.5 * hum(t), HORN).osc(0.03, 2, t => sag(t) * 3.01, t => 0.2 * hum(t), SAW).noise(0.03, 1.6, BP, 5, t => sag(t) * 23, t => 0.8 * hum(t)).crackle(0.02, 1.4, t => 260 * Math.exp(-t / 0.5), dec(0.45, 1), 0.00016);
    for (const [t, g] of [[0.75, 1], [0.92, 0.6], [1.28, 0.75], [1.71, 0.4]]) { const x = t + k.u(-0.03, 0.03); k.blast(x, 0.0016, g * 0.8).osc(x, 0.2, glide(150, 66, 0.02), dec(0.04, g)).ring(x, PLATE, 0.09 * g, 0.8); }
    return k.echo([[0.24, 0.16, 700]]).space(0.24, 1.7, 1400, 1.3).out(1.8, 0.6);
  },
  repair: (sr, r) => {
    const k = new Take(sr, r, 1.5), v = k.u(0.96, 1.04); for (let i = 0; i < 4; i++) tick(k, 0.02 + i * 0.12, 980 * v, 0.5 + 0.03 * i, 0.5); // a big ratchet, slowly, two taps, tool down. Eight quick high clicks ran together into a whirr
    k.ring(0.55, SPANNER, 0.5, v).ring(0.55, PLATE, 0.16, 1.1).ring(0.74, SPANNER, 0.6, v * 1.02).ring(0.74, PLATE, 0.2, 1.1); for (const t of [0.55, 0.74]) k.noise(t, 0.03, BP, 0.8, flat(2600), dec(0.004, 0.9)).osc(t, 0.12, glide(240, 130, 0.02), dec(0.025, 0.5));
    k.ring(1.02, SPANNER, 0.2, v * 0.86).ring(1.075, SPANNER, 0.12, v * 0.9).ring(1.11, SPANNER, 0.07, v * 0.88); return k.space(0.12, 0.45, 3000, 0.7).out(1.3, 0.2);
  },
  capture: (sr, r) => { // no fanfare: a hatch thrown back, boots, and somebody keying the set
    const k = new Take(sr, r, 1.8), v = k.u(0.95, 1.05); k.blast(0, 0.003, 0.8).osc(0, 0.6, glide(120 * v, 44, 0.05), ad(0.003, 0.13, 1.5)).noise(0, 0.3, LP, 0.8, glide(1600, 220, 0.03), dec(0.05, 1.6)).ring(0.004, PLATE, 0.22, 0.6 * v);
    for (const [t, g] of [[0.3, 0.5], [0.52, 0.42], [0.73, 0.34]]) k.noise(t, 0.1, LP, 0.8, glide(700, 160, 0.02), dec(0.025, 1.5 * g)).grit(t, 0.12, flat(120), dec(0.03, 0.22 * g), 900, 3800, 0.001, 0.004);
    tick(k, 0.98, 1300, 0.45, 0.6); k.noise(1, 0.3, BP, 1.1, glide(2400, 1500, 0.05), t => 0.6 * smooth(0, 0.004, t) * (1 - smooth(0.2, 0.25, t))); return k.space(0.2, 0.9, 1300, 0.9).out(2, 0.3);
  },
  lost_point: (sr, r) => { // something big coming down a long way off, and what falls after it
    const k = new Take(sr, r, 2.6); k.blast(0.01, 0.012, 0.6).osc(0, 1.6, glide(74, 27, 0.12), ad(0.008, 0.4, 1.9)).noise(0, 2.2, LP, 0.9, glide(520, 90, 0.2), ad(0.012, 0.42, 2.6)).noise(0.15, 1.9, BP, 0.7, glide(900, 260, 0.4), t => 0.5 * smooth(0, 0.2, t) * Math.exp(-t / 0.45)).grit(0.35, 1.5, dec(0.5, 90), dec(0.5, 0.22), 300, 1900, 0.003, 0.012);
    return k.echo([[0.31, 0.26, 420], [0.78, 0.16, 280]]).space(0.3, 2.2, 700, 1.4).out(2.1, 0.5);
  },
  alarm: (sr, r) => { // a hand-cranked klaxon: a diaphragm rasping, not an electronic tone
    const k = new Take(sr, r, 1.5), f = (t: number) => 92 + 74 * smooth(0, 0.3, t) - 80 * smooth(0.75, 1.3, t), a = (t: number) => smooth(0, 0.08, t) * (1 - smooth(0.9, 1.35, t)); k.osc(0, 1.4, f, t => 0.7 * a(t), HORN).osc(0, 1.4, t => f(t) * 1.013, t => 0.45 * a(t), SAW).noise(0, 1.4, BP, 2.2, t => f(t) * 9, t => 1.5 * a(t) * (0.45 + 0.55 * Math.sin(t * 6.283 * 41) ** 2)).crackle(0, 1.2, t => 2 * f(t), t => 0.4 * a(t), 0.0004);
    return k.space(0.16, 0.6, 1600, 0.8).out(2, 0.15);
  },
  ui_click: (sr, r) => { const k = new Take(sr, r, 0.12); k.noise(0.0005, 0.03, BP, 0.8, flat(900 * k.u(0.94, 1.06)), dec(0.004, 1.3)).osc(0.0005, 0.08, glide(190, 105, 0.012), dec(0.012, 0.9)).noise(0.03, 0.03, BP, 0.8, flat(620), dec(0.006, 0.5)); return k.out(1.7, 0.03); }, // a stiff rubber-booted switch
  ui_hover: (sr, r) => { const k = new Take(sr, r, 0.05); k.noise(0.0005, 0.03, LP, 0.8, flat(500), dec(0.006, 1)); return k.out(1, 0.015); },
  ui_deny: (sr, r) => { const k = new Take(sr, r, 0.3); k.noise(0.0005, 0.05, LP, 0.9, flat(520), dec(0.012, 2)).osc(0.0005, 0.16, glide(112, 62, 0.02), dec(0.032, 1.1)).noise(0.09, 0.14, BP, 1.2, flat(1500), t => 0.35 * smooth(0, 0.004, t) * (1 - smooth(0.08, 0.1, t))).crackle(0.09, 0.1, flat(200), flat(0.3), 0.0002); return k.out(1.9, 0.05); }, // a dead switch and a scrap of static
  ui_open: (sr, r) => { const k = new Take(sr, r, 0.34); k.noise(0, 0.16, BP, 0.7, t => 700 + 2600 * t, t => 0.7 * Math.sin(Math.PI * Math.min(1, t / 0.15)) * (0.6 + 0.4 * Math.sin(t * 310))).noise(0.15, 0.05, BP, 0.8, flat(800), dec(0.008, 1.6)).osc(0.15, 0.12, glide(160, 84, 0.015), dec(0.022, 1)); return k.out(1.7, 0.05); }, // a canvas flap and a clasp
  radio_on: (sr, r) => { // press-to-talk switch, then the squelch opening
    const k = new Take(sr, r, 0.2); tick(k, 0.0005, 1500, 0.9, 0.5); k.noise(0.022, 0.17, BP, 1.1, glide(2600, 1700, 0.04), t => 1.5 * smooth(0, 0.004, t) * (0.25 + 0.75 * Math.exp(-t / 0.035))).noise(0.022, 0.17, BP, 4, flat(820), dec(0.05, 0.8)); return k.out(1.8, 0.06);
  },
  radio_off: (sr, r) => {
    const k = new Take(sr, r, 0.27); k.noise(0, 0.17, BP, 1.1, flat(1900), t => 1.4 * smooth(0, 0.01, t) * (1 - smooth(0.145, 0.158, t))).noise(0, 0.17, BP, 5, flat(1050), t => 0.8 * (1 - smooth(0.14, 0.155, t))).crackle(0, 0.15, flat(160), flat(0.6), 0.0002); tick(k, 0.185, 1300, 1, 0.6); return k.out(1.8, 0.05);
  },
  order_ack: (sr, r) => { // the handset keyed twice: an acknowledgement nobody has to speak
    const k = new Take(sr, r, 0.34); for (const [t, d] of [[0.001, 0.055], [0.12, 0.09]]) { tick(k, t, 1000, 0.6, 0.6); k.noise(t + 0.008, d, BP, 1.1, flat(1700 * k.u(0.94, 1.06)), x => 0.9 * smooth(0, 0.003, x) * (1 - smooth(d - 0.012, d - 0.002, x))).noise(t + 0.008, d, BP, 3, flat(640), flat(0.35)); } return k.out(1.9, 0.05);
  },
  ping: (sr, r) => { // a burst of squelch and a knuckle on the map board
    const k = new Take(sr, r, 0.5); k.noise(0, 0.2, BP, 1.1, glide(2300, 1400, 0.05), t => 0.9 * smooth(0, 0.003, t) * (1 - smooth(0.12, 0.15, t))).crackle(0, 0.15, flat(240), flat(0.4), 0.0002); for (const [t, g] of [[0.2, 1], [0.31, 0.75]]) k.noise(t, 0.05, BP, 0.9, flat(480), dec(0.009, 1.8 * g)).osc(t, 0.12, glide(150, 98, 0.02), dec(0.022, 1.1 * g)); return k.out(1.9, 0.06);
  },
  points: (sr, r) => { // a pencil stroke on paper
    const k = new Take(sr, r, 0.2); k.noise(0, 0.12, BP, 0.9, t => 2300 + 1500 * t, t => 0.8 * Math.sin(Math.PI * Math.min(1, t / 0.11)) * (0.6 + 0.4 * Math.sin(t * 520))); return k.out(1.2, 0.04);
  },
  tree_crack: (sr, r) => {
    const k = new Take(sr, r, 2.6), snap = (t: number, g: number) => { k.blast(t, k.u(0.0006, 0.0013), g).noise(t, 0.08, BP, 1.3, glide(2400, 900, 0.01), dec(0.011, g * 1.5)).ring(t, [[k.u(300, 380), 0.6, 0.018], [k.u(700, 900), 0.6, 0.012], [k.u(1500, 1900), 0.4, 0.008]], g * 0.7); }; // hardwood, so it goes in splits
    snap(0, 1); for (const [t, g] of [[0.13, 0.4], [0.3, 0.5], [0.42, 0.35], [0.54, 0.6], [0.61, 0.5], [0.67, 0.85]]) snap(t + k.u(-0.03, 0.03), g); k.crackle(0.02, 0.85, t => 30 + 170 * t, t => 0.16 + 0.35 * t, 0.0006);
    k.osc(0.1, 0.75, t => 105 + 45 * t + 9 * Math.sin(t * 33), t => 0.13 * smooth(0, 0.3, t) * (1 - smooth(0.55, 0.74, t)), SAW).noise(0.6, 1.9, BP, 0.7, t => 2300 + 1500 * smooth(0, 0.7, t), t => 0.85 * Math.pow(smooth(0, 0.72, t), 2) * (t < 0.75 ? 1 : Math.exp(-(t - 0.75) / 0.24)) * (0.8 + 0.2 * Math.sin(t * 71)));
    k.osc(1.34, 0.6, glide(105, 44, 0.05), ad(0.004, 0.11, 1.4)).noise(1.34, 0.5, LP, 0.9, glide(1500, 200, 0.04), dec(0.07, 1.9)).osc(1.52, 0.3, glide(92, 52, 0.04), ad(0.004, 0.06, 0.5)).grit(1.32, 1, dec(0.25, 260), dec(0.25, 0.45), 700, 4200, 0.002, 0.012);
    return k.echo([[0.14, 0.16, 1100]]).space(0.16, 0.9, 1900).out(1.8, 0.4);
  },
  nuke_siren: (sr, r) => { // one motor, two rotors a minor third apart, heard with its own echo off the town
    const k = new Take(sr, r, 6), s = (t: number) => t < 3.7 ? 1 - Math.exp(-t / 0.75) : (1 - Math.exp(-3.7 / 0.75)) * Math.exp(-(t - 3.7) / 1.5), a = (t: number) => smooth(0.1, 0.75, s(t)) * (1 - 0.6 * smooth(4.6, 6, t)), v = k.u(0.99, 1.01), ph = k.u(0, 6), w = (t: number) => 1 + 0.0025 * Math.sin(t * 21 + ph);
    for (const [f, g] of [[466, 1], [559.2, 0.85]]) k.osc(0, 6, t => f * v * s(t) * w(t) + 20, t => a(t) * 0.5 * g, HORN).osc(0, 6, t => f * v * s(t) * w(t) + 20, t => a(t) * 0.22 * g * s(t), SAW, 0.3);
    k.noise(0, 6, BP, 1, t => 300 + 1300 * s(t), t => a(t) * 0.16).noise(0, 6, LP, 1, flat(160), t => 0.3 * a(t)); const o = k.o, c = 1 - Math.exp(-TAU * 2300 / sr); let z = 0; for (let i = 0; i < o.length; i++) { z += c * (o[i] - z); o[i] = z; }
    return k.echo([[0.31, 0.32, 1300], [0.74, 0.2, 800]]).space(0.26, 2.2, 1500, 1.5).out(1.25, 0.9);
  },
};

/** The last stage on anything that fires or goes off. An overloaded microphone, hot air tearing behind the crack, the weight below it, and distance taking the glassy top off. Same length and same peak as before. */
const rough = (o: Float32Array, sr: number, drive: number, dust: number, top: number): Float32Array => {
  let e = 0, lo = 0, z = 0, y1 = 0, s = 0x2f6e2b1, pk = 1e-9; const up = 1 - Math.exp(-1 / (sr * 0.001)), dn = 1 - Math.exp(-1 / (sr * 0.05)), cl = 1 - Math.exp(-TAU * 170 / sr), ct = 1 - Math.exp(-TAU * top / sr), n = o.length, R = 1 - TAU * 20 / sr;
  for (let i = 0; i < n; i++) { const x = o[i], m = x < 0 ? -x : x; e += (m > e ? up : dn) * (m - e); lo += cl * (x - lo); s ^= s << 13; s ^= s >>> 17; s ^= s << 5; const v = clip((x + 0.55 * lo + e * dust * s * 4.656612873e-10) * drive + 0.12 * e); z += ct * (v - z); const d = 0.75 * z + 0.25 * v; o[i] = d; }
  let x1 = 0; for (let i = 0; i < n; i++) { const x = o[i]; y1 = x - x1 + R * y1; x1 = x; const q = n - 1 - i; o[i] = q < 64 ? y1 * (q / 64) : y1; const m = Math.abs(o[i]); if (m > pk) pk = m; } const g = 0.9 / pk; for (let i = 0; i < n; i++) o[i] *= g; return o;
};
/** [drive, torn air, where the top starts to go in Hz]. The Pact's rails keep their whip crack, so they get only a little. */
const GRIT: Partial<Record<SfxId, [number, number, number]>> = {
  rifle: [1.7, 0.3, 6500], rifle_3030: [1.7, 0.3, 6500], pistol: [1.5, 0.25, 7000], mg: [1.9, 0.32, 5600], autocannon: [2, 0.34, 5000], tank_gun: [2, 0.3, 4600], arty_fire: [1.9, 0.28, 4000], missile: [1.8, 0.34, 5200], sam: [1.8, 0.34, 5200], rocket: [1.9, 0.36, 4800], gau8: [1.6, 0.25, 5500],
  explosion_small: [1.8, 0.32, 5000], explosion_shell: [1.9, 0.32, 4600], explosion_arty: [1.9, 0.3, 4200], explosion_bomb: [1.9, 0.3, 3900], collapse: [1.5, 0.2, 5000], metal_hit: [1.7, 0.28, 5200], ricochet: [1.4, 0.3, 6000], land_thud: [1.5, 0.2, 4500],
  rail_tank: [1.35, 0.16, 7500], rail_burst: [1.35, 0.18, 7500], railgun: [1.3, 0.14, 8000], laser_hit: [1.5, 0.3, 5500], plasma_hit: [1.5, 0.3, 5000], plasma: [1.4, 0.24, 5500], plasma_big: [1.4, 0.24, 5000], laser: [1.4, 0.24, 6000], laser_heavy: [1.4, 0.24, 5500],
};
for (const [id, q] of Object.entries(GRIT) as [SfxId, [number, number, number]][]) { const was = SFX[id]; SFX[id] = (sr, r) => rough(was(sr, r), sr, ...q); }
