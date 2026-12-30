// Synthesised sound effects. Everything is layered like a foley session: the shock, the body, the dirt that lands
// afterwards, and the ground it happened on. Weapon ids are one simulation 'shot' event (about half a second of fire),
// so rifle is a ragged section, mg four or so heavy rounds and autocannon a pair.
// The two sides must never be confused. Australian rounds are gas and steel: a crack, a gap, a thump, the action, and one
// flat slap back off the hills. Pact rails are mass: crack and blow land in the same instant, with no gap and no action
// after them, and what follows is the air tearing shut behind the slug. Electrics are a hint of dry spitting, never a tone.
// The aim is a documentary, not an arcade: weight between 150 and 500 Hz where small speakers still have some, dark tails,
// and nothing that slides, rings, whistles, plinks or beeps.
export type SfxId =
  | 'rail_whip' | 'swarm_open' | 'swarm_buzz' | 'swarm_flat' | 'swarm_pop' | 'lock_on' | 'rail_charge' | 'rail_tank' | 'rail_burst' | 'rail_needle' | 'gatling' | 'beam_hold' | 'plasma' | 'plasma_big' | 'plasma_hit'
  | 'rifle_3030' | 'bark' | 'hound' | 'orbit_charge' | 'orbit_beam' | 'railgun' | 'laser' | 'laser_heavy' | 'still_echo' | 'still_far' | 'rifle' | 'mg' | 'autocannon' | 'tank_gun' | 'arty_fire' | 'missile' | 'sam' | 'rocket' | 'bomb_whistle' | 'shell_whistle'
  | 'explosion_small' | 'explosion_shell' | 'explosion_arty' | 'explosion_bomb' | 'explosion_far' | 'nuke_boom' | 'nuke_wind'
  | 'collapse' | 'glass' | 'ricochet' | 'metal_hit' | 'chute_open' | 'land_thud' | 'jet_pass' | 'gau8' | 'smoke_pop' | 'flare' | 'emp'
  | 'count_thud' | 'repair' | 'capture' | 'lost_point' | 'alarm' | 'ui_click' | 'ui_hover' | 'ui_deny' | 'ui_open' | 'radio_on' | 'radio_off'
  | 'snap' | 'dirt_hit' | 'pistol' | 'laser_hit' | 'order_ack' | 'ping' | 'points' | 'tree_crack';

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
/** Shock front, ground heave, the fireball turning over, then the soil and stones coming back down. */
function boom(sr: number, r: () => number, p: Boom): Float32Array {
  const k = new Take(sr, r, p.len), v = k.u(0.9, 1.1), roll = rag(k, p.len, k.u(7, 11), 0.35), w = rag(k, p.len, 44, 0.35), big = Math.sqrt(p.T / 0.003);
  crack(k, 0, p.crack * 0.55, 1.6 * big); k.blast(0, p.T * v, p.crack).blast(p.T * k.u(2, 3.4), p.T * 0.7, p.crack * k.u(0.25, 0.5));
  mass(k, 0, p.bodyK * 6, glide(Math.min(p.bright * 0.35, 900) * v, 190, p.bodyK * 0.6), ad(0.002, p.bodyK, p.body)); k.noise(0, p.bodyK * 5, LP, 0.7, glide(p.bright, 200, p.bodyK * 0.4), ad(0.002, p.bodyK * 0.8, p.body * 1.2));
  k.osc(0.001, p.subK * 6, glide(p.f0 * v, p.f1 * v, p.subK * 0.45), ad(0.004, p.subK, p.sub));
  k.noise(0.03, p.len - 0.03, LP, 0.8, glide(420, 75, p.subK), t => p.roil * 5 * Math.min(1, t / 0.08) * Math.exp(-t / (p.len * 0.24)) * roll(t)); mass(k, 0.03, p.len * 0.7, glide(480, 200, p.subK * 1.5), t => p.roil * 0.9 * Math.min(1, t / 0.06) * Math.exp(-t / (p.len * 0.16)) * w(t));
  k.crackle(0.015, p.bodyK * 4, dec(p.bodyK * 1.4, 170), dec(p.bodyK * 1.3, p.crackle), 0.0008); k.echo(p.echo).space(p.tail, p.rt, 950, 1.35);
  if (p.dirt > 0) {
    const d = p.len - p.dirtAt - 0.05, hump = (t: number) => smooth(0, d * 0.22, t) * Math.exp(-t / (d * 0.32));
    mass(k, p.dirtAt, d, glide(1000, 480, d * 0.4), t => p.dirt * 0.22 * hump(t) * w(t), 0.5);
    k.grit(p.dirtAt, d, t => 10 + 120 * hump(t), t => p.dirt * 0.4 * (0.2 + hump(t)), 230, 1400, 0.001, 0.004); k.grit(p.dirtAt + d * 0.12, d * 0.8, t => p.stones * (0.3 + hump(t)), t => p.dirt * (0.3 + 0.7 * hump(t)), 95, 330, 0.005, 0.014);
  }
  return k.out(p.drive, p.len * 0.16, 18, 0.35);
}

interface Shot { /** level of the supersonic crack */ crack: number; /** muzzle blast, positive phase */ T: number; /** raw middle: level, centre Hz, decay */ body: number; f: number; k: number; /** thump: level, Hz, how long after the crack */ push: number; low: number; gap: number }
/** One round as it is heard downrange: the crack of the bullet, dry gas in the middle, and only then the thump of the gun. */
function round(k: Take, t: number, g: number, p: Shot) {
  const v = k.u(0.9, 1.1), b = t + p.gap * k.u(0.88, 1.12); crack(k, t, p.crack * g * 1.35, 0.8); k.blast(t + 0.0014, p.T * v, 0.7 * g); mass(k, t + 0.001, p.k * 6, glide(p.f * 1.6 * v, p.f * 0.75 * v, p.k), dec(p.k, p.body * g * 0.75));
  k.blast(b, p.T * 1.9, 0.5 * p.push * g); slam(k, b, p.push * g * 0.85, p.low, 0.017 + p.T * 3);
}
/** The bolt or lever: two dull steel knocks and the slide between them. */
function action(k: Take, t: number, d: number, g: number, tune = 1) {
  for (const [x, l, f] of [[t, 0.8, 1.06], [t + d, 1, 0.86]] as const) k.noise(x, 0.02, BP, 0.7, flat(1700 * tune), dec(0.003, g * 1.7 * l)).ring(x, [[290, 0.8, 0.007], [470, 0.7, 0.006], [810, 0.4, 0.004]], g * l * 0.8, f * tune); k.noise(t + 0.006, d, BP, 0.8, flat(1500 * tune), x => 0.2 * g * smooth(0, d * 0.6, x));
}

/** Rocket motor: a hard ragged roar that opens on ignition and dulls as it leaves. */
function motor(k: Take, t: number, d: number, g: number, f0: number, f1: number, away: number) {
  const w = rag(k, d, 52, 0.45), env = (x: number) => g * w(x) * Math.min(1, x / 0.012) / (1 + Math.pow(x / away, 1.7)); mass(k, t, d, glide(f0, f1, away * 1.2), x => 0.75 * env(x), 0.5); mass(k, t, d, glide(f0 * 0.3, f1 * 0.6, away * 1.4), x => 0.8 * env(x)); k.crackle(t, d, flat(100), x => env(x) * 0.6, 0.0007);
}

/** A dull click with a body: rubber over a hard switch. */
function tick(k: Take, t: number, f: number, g: number, body = 0.4) { mass(k, t, 0.02, flat(f * 1.8), dec(0.0028, g * 0.7)); k.ring(t, [[f, 0.5, 0.004], [f * 1.63, 0.3, 0.003], [f * 0.3, body, 0.009]], g); }

/** One gout of plasma: the thump that throws it, then flame roaring and thinning as it leaves. */
function gout(k: Take, t: number, g: number, v: number, away: number) { k.blast(t, 0.0026, 1.1 * g); slam(k, t, 1.1 * g, 54 * v, 0.07); tear(k, t + 0.004, away * 6, 1.1 * g, 950 * v, 260 * v, away); k.noise(t, away * 6, LP, 0.8, flat(170), ad(0.014, away, 1.3 * g)).crackle(t + 0.01, away * 4, dec(away, 130), dec(away, 0.4 * g), 0.0006); }

/** Ragged level: a random walk between lo and 1, `rate` steps a second. Torn air and fire are never even, and never in rhythm. */
function rag(k: Take, d: number, rate: number, lo: number): Curve {
  const n = Math.ceil(d * rate) + 2, v = Array.from({ length: n }, () => lo + (1 - lo) * Math.pow(k.r(), 1.4)); return t => { const x = Math.max(0, t * rate), i = Math.min(n - 2, x | 0); return v[i] + (v[i + 1] - v[i]) * Math.min(1, x - i); };
}
/** A band of noise held at an even loudness however low it sits: plain filtered noise all but vanishes down where the weight is. */
function mass(k: Take, t: number, d: number, f: Curve, a: Curve, q = 0.7) { k.noise(t, d, BP, q, f, x => 62 * a(x) * Math.sqrt(q / Math.max(40, f(x)))); }
/** Supersonic crack as a field microphone takes it: pressure, suction, the copy off the ground, and dry air. w is how big the thing was. */
function crack(k: Take, t: number, g: number, w = 1) {
  const v = k.u(0.85, 1.18) * w; k.blast(t, 0.00022 * v, 1.5 * g).blast(t + 0.0008 * v, 0.00034 * v, -0.95 * g).blast(t + k.u(0.0026, 0.0055) * w, 0.0003 * v, 0.55 * g);
  k.noise(t, 0.05, BP, 0.6, flat(2500 / Math.sqrt(w)), dec(0.0035 * w, 1.5 * g)); mass(k, t + 0.001, 0.1 * w, glide(1500, 520, 0.012 * w), dec(0.012 * w, 0.5 * g));
}
/** The blow under it: ground, chest and dirt. f is the bottom note in Hz, kk how long it leans on you. */
function slam(k: Take, t: number, g: number, f: number, kk: number) {
  const v = k.u(0.92, 1.08); k.osc(t, kk * 6, glide(f * 1.6 * v, f * v, kk * 0.25), ad(0.002, kk, 0.8 * g)); mass(k, t, kk * 6, glide(f * 6.5 * v, f * 3 * v, kk * 0.7), ad(0.0015, kk * 0.8, 1.1 * g));
}
/** Air shutting behind something fast: ragged, broad and darkening. */
function tear(k: Take, t: number, d: number, g: number, f0: number, f1: number, away: number) { const w = rag(k, d, 46, 0.25); mass(k, t, d, glide(f0, f1, away), x => g * w(x) * Math.min(1, x / 0.01) * Math.exp(-x / away), 0.55); }
/** Thick plate struck: crowded low modes that die at once, each a little out from take to take, so it is a clank and never a note. */
const SLAB = [[121, 0.8, 0.022], [187, 1, 0.02], [268, 0.9, 0.017], [397, 0.7, 0.014], [571, 0.5, 0.011], [843, 0.3, 0.008], [1230, 0.16, 0.005]] as const;
function clank(k: Take, t: number, g: number, tune = 1, long = 1) {
  k.blast(t, 0.0011, 0.8 * g).noise(t, 0.05, BP, 0.6, flat(1700), dec(0.004, 1.3 * g)); mass(k, t, 0.12 * long, glide(900 * tune, 330 * tune, 0.012), dec(0.018 * long, 0.8 * g)); for (const [f, l, d] of SLAB) k.ring(t, [[f * k.u(0.92, 1.09), l, d * long]], 0.3 * g, tune);
}
/** Interface sounds sit well under the battle, so they leave here already quiet. */
const hushed = (o: Float32Array, g: number) => { for (let i = 0; i < o.length; i++) o[i] *= g; return o; };

/** Parts other sound files may use. far: a heavy gun or burst heard from a long way off, the slam first and then `paths` returns off the country. */
export const SFX_KIT = { Take, boom, rag, mass, crack, slam, tear, clank, glide, ad, dec, flat, smooth, LP, HP, BP, SAW, far(sr: number, r: () => number, p: { len: number; f0: number; f1: number; k: number; bright: number; paths: number; roll: number }): Float32Array {
  const k = new Take(sr, r, p.len), v = k.u(0.92, 1.08), a = k.u(2, 3.4), c = k.u(0, 6); let t = 0, g = 1;
  for (let i = 0; i <= p.paths; i++) { k.noise(t, 1.4, LP, 0.9, glide(p.bright * v * (1 - i * 0.12), 120, p.k), ad(0.008 + i * 0.008, p.k * 1.1, g * 2.8)).osc(t, 1.5, glide(p.f0 * v, p.f1 * v, p.k * 0.8), ad(0.008 + i * 0.006, p.k * 1.5, g * 1.3)); t += k.u(0.13, 0.42); g *= k.u(0.42, 0.6); }
  k.noise(0.04, p.len - 0.05, LP, 1, glide(300, 85, 0.6), x => 0.9 * p.roll * smooth(0, 0.16, x) * Math.exp(-x / (p.len * 0.24)) * (0.72 + 0.28 * Math.sin(x * a * TAU + c))).noise(0.02, p.len * 0.6, BP, 0.7, glide(700, 330, 0.5), ad(0.03, p.len * 0.12, 0.7));
  return k.echo([[0.5, 0.26, 320], [1.1, 0.16, 230]]).space(0.34, 2.6, 700, 1.7).out(1.9, p.len * 0.3);
} };

export const SFX: Record<SfxId, (sr: number, r: () => number) => Float32Array> = {
  // a slug the weight of a man's fist: crack and blow in one, then the air tearing shut, with one dry spit off the rails
  railgun: (sr, r) => {
    const k = new Take(sr, r, 2.4); crack(k, 0, 1.5, 1.9); k.blast(0.001, 0.0042, 1.5); slam(k, 0.001, 1.5, 62, 0.11); tear(k, 0.01, 1.6, 0.9, 1500, 230, 0.26);
    k.crackle(0.012, 0.09, flat(260), dec(0.03, 0.3), 0.0002); clank(k, 0.03, 0.22, 0.7, 1.6);
    return k.echo([[0.16, 0.26, 900], [0.38, 0.19, 520], [0.77, 0.12, 320]]).space(0.28, 1.9, 1000, 1.4).out(1.7, 0.6, 24, 0.3);
  },
  // a squad's railgun: a stock whip, dry and mean. A breath of the lash, then the tip breaks the sound barrier and it is over
  rail_whip: (sr, r) => {
    const k = new Take(sr, r, 0.6), v = k.u(0.92, 1.08), C = k.u(0.014, 0.019);
    k.noise(0, C, BP, 0.7, flat(2300 * v), t => 0.5 * Math.pow(t / C, 3)).blast(C, 0.0002 * v, 3).blast(C + 0.0007, 0.0003, -1.7).noise(C, 0.012, HP, 0.7, flat(3300 * v), dec(0.0019, 4.4)).noise(C, 0.05, BP, 0.7, flat(2500 * v), dec(0.0055, 2.6)).blast(C + k.u(0.004, 0.007), 0.00024, 1.2);
    mass(k, C, 0.09, glide(900 * v, 380, 0.01), dec(0.011, 0.95)); return k.echo([[0.082, 0.17, 1500], [0.2, 0.09, 800]]).space(0.05, 0.22, 1700, 0.8).out(1.9, 0.12, 80);
  },
  // the container: latches, hydraulics, the roof halves landing back
  swarm_open: (sr, r) => { const k = new Take(sr, r, 2.2), g = (x: number) => smooth(0, 0.1, x) * (1 - smooth(0.95, 1.1, x)), w = rag(k, 1.2, 30, 0.5); clank(k, 0.02, 0.8, 1.3); clank(k, 0.12, 0.7, 1.15); mass(k, 0.18, 1.1, flat(230), x => 0.3 * g(x) * w(x)); k.noise(0.18, 1.1, BP, 0.8, flat(950), x => 0.16 * g(x) * w(x)); slam(k, 1.32, 0.9, 64, 0.08); clank(k, 1.32, 0.9, 0.62, 2); return k.space(0.14, 0.7, 1400, 1.1).out(1.3, 0.1); },
  // dozens of blades beating the air low down, none in step with the next, swelling as they climb out and thinning as they spread
  swarm_buzz: (sr, r) => { const k = new Take(sr, r, 5), g = (t: number) => smooth(0, 0.7, t) * (1 - smooth(2.6, 4.7, t)); for (let i = 0; i < 9; i++) { const f = k.u(13, 24), p = k.u(0, 6), w = k.u(1.5, 4), a = k.u(0.3, 0.6), c = k.u(170, 360); k.noise(i * 0.12, 4.9 - i * 0.12, BP, 0.8, flat(c), t => a * g(t) * Math.pow(0.5 + 0.5 * Math.sin(TAU * f * t + p + 0.8 * Math.sin(t * w)), 2)); } const w = rag(k, 5, 60, 0.4); k.noise(0, 4.9, LP, 0.8, flat(170), t => 1.1 * g(t)).noise(0, 4.9, BP, 0.6, flat(620), t => 0.22 * g(t) * w(t)); return k.out(1.3, 0.4, 40); },
  // a flat battery: the blades slow to a flutter and it hits the dirt
  swarm_flat: (sr, r) => { const k = new Take(sr, r, 0.9), f = k.u(20, 27); k.noise(0, 0.62, BP, 0.8, flat(240), t => 1.1 * (1 - smooth(0.35, 0.6, t)) * Math.pow(0.5 + 0.5 * Math.sin(TAU * f * (t - 0.6 * t * t)), 2)); slam(k, 0.62, 0.5, 82, 0.02); return k.grit(0.62, 0.14, flat(70), dec(0.05, 0.2), 260, 1100, 0.002, 0.006).out(0.9, 0.05, 50); },
  swarm_pop: (sr, r) => { const k = new Take(sr, r, 0.9); crack(k, 0.001, 0.8, 1.6); k.blast(0.002, 0.0018, 1.2); slam(k, 0.002, 1.1, 84, 0.036); tear(k, 0.01, 0.4, 0.45, 1300, 340, 0.06); return k.echo([[0.1, 0.2, 900], [0.25, 0.1, 500]]).space(0.12, 0.5, 1100, 1).out(1.6, 0.1, 40); },
  // the operator's trigger, a relay, and a breath of dead air. No tone
  lock_on: (sr, r) => { const k = new Take(sr, r, 0.45); tick(k, 0.001, 420, 1, 1); mass(k, 0.001, 0.08, flat(260), dec(0.012, 0.8)); k.noise(0.06, 0.2, BP, 0.8, flat(1100), t => 0.35 * smooth(0, 0.01, t) * (1 - smooth(0.1, 0.18, t))); tick(k, 0.24, 360, 0.8, 1); return hushed(k.out(1.4, 0.05), 0.75); },
  // a tank's banks filling: contactors slamming in closer and closer over a load that leans on the hull. It gets heavier, never higher
  rail_charge: (sr, r) => {
    const D = 1.1, k = new Take(sr, r, D + 0.12), up = (t: number) => Math.min(1, t / D), e = (g: number, p: number): Curve => t => g * Math.pow(up(t), p) * (t > D ? Math.exp(-(t - D) / 0.012) : 1), w = rag(k, D + 0.2, 55, 0.3), lean = e(0.75, 1.3), hot = e(0.4, 2.2);
    k.noise(0, D + 0.1, LP, 0.8, flat(130), e(2.6, 1)); mass(k, 0, D + 0.1, flat(260), t => lean(t) * w(t)); k.noise(0, D + 0.1, BP, 0.6, flat(900), t => hot(t) * w(t)).crackle(0.4, D - 0.4, t => 20 + 160 * Math.pow(up(t + 0.4), 3), t => 0.35 * Math.pow(up(t + 0.4), 2), 0.0004);
    let t = 0.02, gap = 0.17; while (t < D - 0.02) { const g = 0.35 + 0.65 * t / D; clank(k, t, 0.42 * g, k.u(0.75, 0.95), 0.7); t += gap; gap = Math.max(0.045, gap * 0.86); }
    return k.space(0.08, 0.3, 1500, 0.7).out(1.4, 0.02);
  },
  // the shot itself: one flat, brutal crack the size of a street with the mass arriving inside it, then the sky tearing shut down the line it took
  rail_tank: (sr, r) => {
    const k = new Take(sr, r, 3); crack(k, 0, 1.9, 2.4); k.blast(0.001, 0.0065, 2).blast(0.016, 0.009, 0.7); slam(k, 0.001, 2.2, 47, 0.19); mass(k, 0.002, 0.7, glide(620, 210, 0.08), ad(0.002, 0.1, 1.6)); tear(k, 0.012, 2.2, 1.1, 1700, 190, 0.34);
    k.crackle(0.02, 0.14, flat(240), dec(0.05, 0.35), 0.00022); clank(k, 0.045, 0.3, 0.55, 2.2);
    return k.echo([[0.18, 0.32, 800], [0.43, 0.24, 460], [0.9, 0.15, 280]]).space(0.32, 2.4, 850, 1.6).out(1.8, 0.7, 20, 0.3);
  },
  // four slugs from the repeater: each a flat, dry blow with a plate knocked under it
  rail_burst: (sr, r) => {
    const k = new Take(sr, r, 1.5); for (let i = 0; i < 4; i++) { const t = i * 0.15 + k.u(0, 0.006), g = i ? k.u(0.76, 0.95) : 1; crack(k, t, 1.25 * g, 1.3); k.blast(t + 0.0005, 0.0018, 1.1 * g); slam(k, t, 0.95 * g, 76, 0.028); tear(k, t + 0.006, 0.3, 0.4 * g, 1500, 380, 0.045); clank(k, t + 0.07, 0.1 * g, 0.9, 0.7); }
    return k.crackle(0.46, 0.08, flat(180), dec(0.03, 0.18), 0.0002).echo([[0.14, 0.22, 1000], [0.33, 0.14, 560]]).space(0.16, 0.9, 1100, 1.2).out(1.7, 0.3);
  },
  // the same idea a tenth the size: quick, dry, dull stitching
  rail_needle: (sr, r) => {
    const k = new Take(sr, r, 1.15); for (let i = 0; i < 6; i++) { const t = i * 0.133 + k.u(0, 0.009), g = i ? k.u(0.65, 0.95) : 1; crack(k, t, 1.1 * g, 0.75); slam(k, t, 0.5 * g, 112, 0.011); mass(k, t, 0.06, glide(1000, 480, 0.012), dec(0.01, 0.5 * g)); }
    return k.echo([[0.1, 0.18, 1200], [0.24, 0.1, 650]]).space(0.09, 0.4, 1300).out(1.5, 0.2, 40);
  },
  // a heavy barrel cluster grinding round, eighteen blows a second chopped through it. No two alike, so it stays a machine and never a note
  gatling: (sr, r) => {
    const k = new Take(sr, r, 1.45), mot: Curve = t => smooth(0, 0.08, t) * (t < 0.95 ? 1 : Math.exp(-(t - 0.95) / 0.16)), w = rag(k, 1.45, 70, 0.35); mass(k, 0, 1.4, flat(190), t => 0.5 * mot(t) * w(t)); k.noise(0, 1.4, BP, 0.6, flat(700), t => 0.35 * mot(t) * w(t));
    for (let i = 0; i < 18; i++) { const t = i * 0.0535 + k.u(0, 0.007), g = k.u(0.6, 1); k.blast(t, 0.0003, 1.1 * g).blast(t + 0.0008, 0.0013, 0.7 * g).noise(t, 0.03, BP, 0.7, flat(2000), dec(0.0035, 1.2 * g)).osc(t, 0.06, glide(120, 78, 0.01), ad(0.001, 0.014, 0.6 * g)); mass(k, t, 0.06, glide(800, 340, 0.01), dec(0.011, 0.9 * g)); }
    return k.echo([[0.12, 0.17, 850], [0.29, 0.1, 480]]).space(0.13, 0.5, 1000).out(1.7, 0.25);
  },
  // a beam held on: a blowtorch the size of a truck. Low ragged burning, the pressure of it uneven, spitting. Nothing in it holds a pitch. Fades in and out so that one runs into the next
  beam_hold: (sr, r) => {
    const D = 1.55, k = new Take(sr, r, D), e: Curve = t => smooth(0, 0.2, t) * (1 - smooth(D - 0.42, D - 0.02, t)), w = rag(k, D, 24, 0.45), w2 = rag(k, D, 85, 0.3);
    k.noise(0, D, LP, 0.7, flat(110), t => 2.6 * e(t) * w(t)); mass(k, 0, D, flat(210), t => 0.8 * e(t) * w(t)); mass(k, 0, D, flat(480), t => 0.42 * e(t) * w2(t)); k.noise(0, D, BP, 0.5, flat(1300), t => 0.3 * e(t) * w2(t)).crackle(0.05, D - 0.3, flat(150), t => 0.4 * e(t + 0.05), 0.0006); return k.space(0.08, 0.4, 1100, 1).out(1.4, 0.05);
  },
  // three gouts of burning gas: a thud of pressure, a breath of flame going away
  plasma: (sr, r) => {
    const k = new Take(sr, r, 1.7), v = k.u(0.94, 1.06); for (let i = 0; i < 3; i++) gout(k, i * 0.25 + k.u(0, 0.014), i ? k.u(0.75, 0.95) : 1, v, 0.14); return k.echo([[0.13, 0.2, 700], [0.31, 0.13, 420]]).space(0.2, 1, 850, 1.2).out(1.7, 0.35);
  },
  plasma_big: (sr, r) => { const k = new Take(sr, r, 2.2); k.blast(0, 0.005, 1.2); gout(k, 0, 1.2, k.u(0.72, 0.8), 0.32); return k.echo([[0.17, 0.25, 640], [0.4, 0.16, 380]]).space(0.24, 1.5, 800, 1.3).out(1.8, 0.5); },
  // burning gas landing on something cold: a wet slap, then what it touched cooking
  plasma_hit: (sr, r) => {
    const k = new Take(sr, r, 1.5), w = rag(k, 1.5, 50, 0.3); k.blast(0, 0.003, 1.1); slam(k, 0, 1.2, 66, 0.06); mass(k, 0.02, 1.4, glide(1500, 600, 0.3), t => 0.34 * smooth(0, 0.03, t) * Math.exp(-t / 0.3) * w(t), 0.5);
    return k.crackle(0.02, 1.1, dec(0.35, 130), dec(0.3, 0.4), 0.0005).space(0.14, 0.7, 1100).out(1.5, 0.3);
  },
  // three old rifles fired as one: a single flat boom, the hill answering, then the levers worked in the quiet after it
  rifle_3030: (sr, r) => {
    const k = new Take(sr, r, 1.7), p: Shot = { crack: 0.8, T: 0.0026, body: 1.5, f: 430, k: 0.034, push: 1.4, low: 76, gap: 0.024 }; round(k, 0, 1, p); round(k, k.u(0.012, 0.022), 0.6, { ...p, f: 540 }); round(k, k.u(0.034, 0.06), 0.45, { ...p, f: 380 });
    k.echo([[0.21, 0.36, 800], [0.43, 0.2, 480]]).space(0.12, 1, 950, 1.4); action(k, k.u(0.62, 0.7), k.u(0.17, 0.22), 0.13, 0.85); action(k, k.u(0.74, 0.8), 0.2, 0.06, 1); return k.out(2, 0.3, 36);
  },
  bark: (sr, r) => { // a big dog, from the chest
    const k = new Take(sr, r, 0.85), v = k.u(0.85, 1.12), n = r() < 0.5 ? 2 : 3; for (let i = 0; i < n; i++) { const t = i * k.u(0.19, 0.25), g = k.u(0.7, 1), q = v * k.u(0.94, 1.05); k.osc(t, 0.14, glide(400 * q, 270 * q, 0.045), ad(0.01, 0.034, 0.5 * g), SAW); mass(k, t, 0.15, flat(620 * q), ad(0.008, 0.035, 0.9 * g), 1); mass(k, t, 0.12, flat(230 * q), ad(0.006, 0.03, 0.5 * g)); }
    return k.echo([[0.1, 0.15, 1000]]).space(0.14, 0.45, 1100).out(1.4, 0.12);
  },
  // servo snarl: a low tearing growl with metal in its throat
  hound: (sr, r) => {
    const k = new Take(sr, r, 1.5), v = k.u(0.85, 1.05), w = rag(k, 1.3, 38, 0.25); k.osc(0, 1.2, t => (58 + 5 * Math.sin(t * 143)) * v, ad(0.12, 0.45, 0.55), SAW); mass(k, 0, 1.2, flat(330 * v), t => 1.1 * w(t) * ad(0.13, 0.42)(t)); k.noise(0, 1.2, BP, 0.7, flat(900), t => 0.6 * w(t) * ad(0.14, 0.4)(t));
    return k.echo([[0.12, 0.2, 800], [0.29, 0.12, 500]]).space(0.2, 0.9, 900).out(1.7, 0.3);
  },
  // something overhead gathering itself: pressure and dirt building with no note to follow
  orbit_charge: (sr, r) => {
    const k = new Take(sr, r, 2.6), u = (t: number) => Math.min(1, t / 2.4), w = rag(k, 2.6, 18, 0.45); k.noise(0, 2.45, LP, 0.8, flat(90), t => 3.4 * Math.pow(u(t), 1.4)); mass(k, 0, 2.45, flat(230), t => 0.8 * Math.pow(u(t), 2) * w(t)); mass(k, 0, 2.45, flat(700), t => 0.4 * Math.pow(u(t), 3) * w(t)); k.crackle(0.8, 1.6, t => 10 + 110 * u(t), t => 0.4 * u(t) * u(t), 0.0008);
    return k.space(0.2, 1, 1000, 1.3).out(1.4, 0.1);
  },
  orbit_beam: (sr, r) => {
    const k = new Take(sr, r, 6.4), e: Curve = t => t < 0.05 ? t / 0.05 : t < 4.6 ? 1 : Math.exp(-(t - 4.6) / 0.35), w = rag(k, 6, 16, 0.5), w2 = rag(k, 6, 60, 0.35); crack(k, 0, 1.4, 2.4); k.blast(0, 0.008, 1.6); slam(k, 0, 1.8, 42, 0.3);
    k.noise(0, 5.8, LP, 0.8, flat(100), t => 3 * e(t) * w(t)); mass(k, 0, 5.8, flat(240), t => 0.95 * e(t) * w(t)); mass(k, 0, 5.8, flat(760), t => 0.45 * e(t) * w2(t)); k.crackle(0.02, 5, t => 150 * e(t), t => 0.5 * e(t), 0.0007);
    return k.echo([[0.21, 0.2, 600], [0.55, 0.13, 380]]).space(0.28, 1.8, 800, 1.3).out(1.8, 0.8, 26);
  },
  // three rounds from a Pact squad weapon: hard, close, all of one piece. The blow is in the crack, and a rag of torn air follows the last
  laser: (sr, r) => {
    const k = new Take(sr, r, 0.85), gap = k.u(0.125, 0.145); for (let i = 0; i < 3; i++) { const t = i * gap + (i ? k.u(-0.004, 0.004) : 0), g = i ? k.u(0.75, 0.95) : 1; crack(k, t, 1.1 * g, 0.95); slam(k, t, 0.75 * g, 104, 0.015); mass(k, t, 0.09, glide(1100, 420, 0.014), dec(0.016, 0.75 * g)); }
    tear(k, 2 * gap + 0.008, 0.4, 0.35, 1300, 420, 0.07); k.crackle(2 * gap + 0.01, 0.05, flat(200), dec(0.02, 0.2), 0.00018); return k.echo([[0.09, 0.2, 1100], [0.21, 0.13, 600]]).space(0.13, 0.5, 1100).out(1.6, 0.15);
  },
  // two rounds from the heavy one: each a push in the chest with the air ripped away after it
  laser_heavy: (sr, r) => {
    const k = new Take(sr, r, 1.5); for (const t of [0, k.u(0.25, 0.275)]) { const g = t ? 0.9 : 1; crack(k, t, 1.4 * g, 1.6); k.blast(t + 0.0005, 0.003, 1.2 * g); slam(k, t, 1.3 * g, 63, 0.06); tear(k, t + 0.008, 0.7, 0.65 * g, 1300, 260, 0.12); } k.crackle(0.28, 0.08, flat(220), dec(0.03, 0.25), 0.0002);
    return k.echo([[0.12, 0.2, 800], [0.28, 0.16, 440]]).space(0.22, 1, 850, 1.2).out(1.7, 0.35);
  },
  // a round going into armour: plate, spall, paint cooking off
  laser_hit: (sr, r) => {
    const k = new Take(sr, r, 0.95), w = rag(k, 0.95, 55, 0.3); clank(k, 0, 1, k.u(0.85, 1.25)); mass(k, 0.01, 0.8, glide(1400, 700, 0.2), t => 0.2 * Math.exp(-t / 0.18) * w(t), 0.5);
    return k.grit(0.02, 0.4, dec(0.12, 90), dec(0.12, 0.22), 320, 1500, 0.001, 0.004).space(0.09, 0.4, 1200, 0.9).out(1.4, 0.25);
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
    const k = new Take(sr, r, 0.95), p: Shot = { crack: 1.8, T: 0.0009, body: 1.2, f: 1150, k: 0.013, push: 0.55, low: 110, gap: 0.028 }, n = r() < 0.5 ? 3 : 4; let t = 0;
    for (let i = 0; i < n; i++) { round(k, t, i ? k.u(0.55, 0.95) : 1, { ...p, f: k.u(950, 1400) }); action(k, t + 0.044, 0.024, 0.07, 1.1); t += i === 1 ? k.u(0.13, 0.18) : k.u(0.08, 0.104); } // two men, not quite together
    return k.echo([[0.17, 0.2, 1200], [0.36, 0.1, 650]]).space(0.07, 0.4, 1300, 1.1).out(1.5, 0.2, 50);
  },
  // a crew's nine-millimetre: a flat dry pop with little under it, and the slide
  pistol: (sr, r) => {
    const k = new Take(sr, r, 0.8), n = 1 + (r() * 2.99 | 0); let t = 0; for (let i = 0; i < n; i++) { round(k, t, i ? k.u(0.75, 0.95) : 1, { crack: 0.5, T: 0.0011, body: 1.4, f: 760, k: 0.011, push: 0.5, low: 132, gap: 0.004 }); action(k, t + 0.036, 0.03, 0.08, 1.2); t += k.u(0.17, 0.24); }
    return k.echo([[0.12, 0.12, 1000]]).space(0.06, 0.3, 1300).out(1.3, 0.15, 60);
  },
  // incoming, the near miss: the shock wave of a round going past your head and the air slapping shut behind it, sometimes a second
  snap: (sr, r) => {
    const k = new Take(sr, r, 0.55), n = r() < 0.4 ? 2 : 1; for (let i = 0; i < n; i++) { const t = i * k.u(0.085, 0.12), g = i ? 0.7 : 1; crack(k, t, 1.2 * g, k.u(0.7, 1)); tear(k, t + 0.002, 0.22, 0.4 * g, 1900, 620, 0.035); mass(k, t, 0.06, flat(420), dec(0.01, 0.45 * g)); }
    return k.echo([[0.13, 0.17, 1300]]).space(0.06, 0.3, 1400).out(1.3, 0.12, 80);
  },
  // incoming, into the ground: a short blunt thud and the clods coming down after it
  dirt_hit: (sr, r) => {
    const k = new Take(sr, r, 0.75), n = 2 + (r() * 1.99 | 0); let t = 0; for (let i = 0; i < n; i++) { const g = i ? k.u(0.5, 0.95) : 1; k.blast(t, 0.0013, 0.8 * g); slam(k, t, 1 * g, k.u(74, 100), 0.018); mass(k, t + 0.004, 0.25, glide(1100, 480, 0.05), ad(0.01, 0.036, 0.35 * g)); k.grit(t + 0.02, 0.3, dec(0.12, 130), dec(0.1, 0.2 * g), 240, 1300, 0.001, 0.004); t += k.u(0.07, 0.13); }
    return k.space(0.05, 0.25, 900).out(1.5, 0.18, 40);
  },
  // the .50: slow enough to count, each round a separate blow, belt and bolt working between them
  mg: (sr, r) => {
    const k = new Take(sr, r, 1.15), gap = k.u(0.118, 0.13), n = r() < 0.5 ? 4 : 5;
    for (let i = 0; i < n; i++) { const t = i * gap + (i ? k.u(-0.006, 0.006) : 0); round(k, t, i ? k.u(0.75, 0.96) : 1, { crack: 0.9, T: 0.002, body: 1.4, f: k.u(500, 620), k: 0.019, push: 1.35, low: 82, gap: 0.021 }); action(k, t + 0.056, 0.032, 0.1, 0.75); }
    return k.echo([[0.19, 0.22, 850], [0.41, 0.12, 480]]).space(0.08, 0.5, 1000, 1.2).out(1.6, 0.22, 40);
  },
  autocannon: (sr, r) => {
    const k = new Take(sr, r, 1.25), t1 = k.u(0.205, 0.228);
    for (const [t, g] of [[0, 1], [t1, k.u(0.86, 0.96)]]) { round(k, t, g, { crack: 1.1, T: 0.0036, body: 1.5, f: k.u(350, 430), k: 0.034, push: 1.8, low: 63, gap: 0.016 }); k.crackle(t + 0.004, 0.1, dec(0.05, 200), dec(0.035, 0.3 * g)); clank(k, t + 0.09, 0.2 * g, 0.7, 1); }
    return k.echo([[0.2, 0.26, 720], [0.44, 0.15, 420]]).space(0.12, 0.8, 900, 1.3).out(1.7, 0.25, 34);
  },
  tank_gun: (sr, r) => {
    const k = new Take(sr, r, 3), v = k.u(0.92, 1.08); crack(k, 0, 1.1, 2.6); k.blast(0, 0.0055 * v, 2.2).blast(k.u(0.011, 0.016), 0.009, 1); slam(k, 0.001, 2.2, 44 * v, 0.21); mass(k, 0.001, 0.8, glide(560 * v, 190, 0.09), ad(0.002, 0.11, 2));
    k.crackle(0.01, 0.3, dec(0.09, 220), dec(0.08, 0.5), 0.0007); tear(k, 0.03, 2.2, 0.5, 620, 190, 0.4); k.noise(0.04, 2.8, LP, 0.8, glide(300, 70, 0.4), t => 1.2 * smooth(0, 0.1, t) * Math.exp(-t / 0.62));
    k.echo([[k.u(0.15, 0.19), 0.28, 700], [k.u(0.35, 0.42), 0.21, 420], [0.73, 0.14, 280], [1.26, 0.09, 200]]).space(0.3, 2.4, 800, 1.5);
    clank(k, k.u(0.42, 0.46), 0.1, 0.62, 1.6); clank(k, k.u(0.5, 0.56), 0.06, 0.8, 1.4); // breech, then the case hitting the basket
    return k.out(1.8, 0.7, 20, 0.3);
  },
  arty_fire: (sr, r) => {
    const k = new Take(sr, r, 4), v = k.u(0.92, 1.08); crack(k, 0, 0.7, 3); k.blast(0, 0.011 * v, 2); slam(k, 0.001, 2.2, 37 * v, 0.32); mass(k, 0.002, 1.2, glide(420 * v, 160, 0.12), ad(0.003, 0.17, 1.9));
    k.crackle(0.012, 0.35, dec(0.11, 160), dec(0.1, 0.4), 0.0009); tear(k, 0.05, 3, 0.5, 440, 150, 0.6); k.noise(0.06, 3.8, LP, 0.8, glide(260, 62, 0.6), t => 1.4 * smooth(0, 0.14, t) * Math.exp(-t / 0.85));
    k.echo([[0.24, 0.3, 480], [0.56, 0.22, 320], [1.04, 0.16, 220], [1.7, 0.1, 170]]).space(0.34, 3.2, 650, 1.7);
    clank(k, k.u(0.6, 0.68), 0.05, 0.55, 1.8); return k.out(1.7, 1, 20, 0.3);
  },
  missile: (sr, r) => {
    const k = new Take(sr, r, 2), t = k.u(0.1, 0.13); k.blast(0, 0.003, 1.5); slam(k, 0, 1.2, 66, 0.045);
    motor(k, t, 2 - t, 1.1, 1100, 330, 0.42); k.blast(t, 0.002, 0.9); return k.echo([[0.15, 0.18, 700]]).space(0.2, 1.1, 1000, 1.2).out(1.5, 0.5);
  },
  sam: (sr, r) => {
    const k = new Take(sr, r, 2.8); k.blast(0, 0.0055, 1.6); slam(k, 0, 1.7, 46, 0.14); motor(k, 0.05, 2.75, 1.25, 1300, 270, 0.6);
    return k.echo([[0.21, 0.2, 560], [0.47, 0.13, 340]]).space(0.24, 1.7, 850, 1.3).out(1.6, 0.8);
  },
  rocket: (sr, r) => {
    const k = new Take(sr, r, 2.6); for (let i = 0; i < 7; i++) { const t = i * 0.17 + (i ? k.u(-0.03, 0.03) : 0), g = k.u(0.7, 1); k.blast(t, 0.0026, g); slam(k, t, 0.9 * g, 62, 0.04); motor(k, t, 1, g * 0.75, k.u(950, 1350), 300, 0.17); }
    return k.echo([[0.19, 0.2, 620], [0.43, 0.13, 380]]).space(0.22, 1.4, 900, 1.3).out(1.6, 0.7);
  },
  bomb_whistle: (sr, r) => { // a heavy thing shoving air out of its way: a rush that thickens as it comes. No whistle.
    const k = new Take(sr, r, 2), a = (t: number) => 0.04 + 0.96 * Math.pow(t / 1.95, 2.4), w = rag(k, 2, 34, 0.45);
    k.noise(0, 2, LP, 0.8, flat(150), t => a(t) * 3); mass(k, 0, 2, flat(330), t => a(t) * w(t)); mass(k, 0, 2, flat(800), t => a(t) * 0.45 * w(t), 0.5); return k.crackle(0.5, 1.45, t => 20 + 90 * t, t => 0.35 * a(t + 0.5), 0.0007).space(0.14, 0.8, 1200).out(1.4, 0.035);
  },
  shell_whistle: (sr, r) => { // canvas tearing a long way up, then a goods train
    const k = new Take(sr, r, 1.42), a = (t: number) => 0.03 + 0.97 * Math.pow(t / 1.38, 3), w = rag(k, 1.42, 27, 0.35);
    mass(k, 0, 1.42, flat(820), t => a(t) * 0.7 * w(t), 0.5); mass(k, 0, 1.42, flat(300), t => a(t) * 1.1 * w(t)); k.noise(0, 1.42, LP, 0.8, flat(150), t => Math.pow(t / 1.4, 4) * 3.4).crackle(0.3, 1.1, t => 30 + 130 * t, t => a(t + 0.3) * 0.5, 0.0006); return k.out(1.5, 0.03);
  },
  explosion_small: (sr, r) => boom(sr, r, { len: 1.8, T: 0.003, crack: 1.9, f0: 120, f1: 56, sub: 1, subK: 0.09, body: 1.3, bodyK: 0.07, bright: 2600, roil: 0.2, crackle: 0.5, dirt: 0.4, dirtAt: 0.14, stones: 10, echo: [[0.1, 0.2, 900], [0.23, 0.15, 560], [0.46, 0.09, 360]], tail: 0.24, rt: 1.3, drive: 1.6 }),
  explosion_shell: (sr, r) => boom(sr, r, { len: 3.3, T: 0.0056, crack: 2.2, f0: 92, f1: 40, sub: 1.3, subK: 0.2, body: 1.5, bodyK: 0.12, bright: 2400, roil: 0.34, crackle: 0.6, dirt: 0.45, dirtAt: 0.3, stones: 12, echo: [[0.16, 0.24, 720], [0.37, 0.17, 420], [0.7, 0.1, 280]], tail: 0.3, rt: 2.2, drive: 1.8 }),
  // a howitzer round landing: a dry crack, then a hard, deep blow that punches and stops, clods coming down for three seconds, and the weight of it rolling away over the hills
  explosion_arty: (sr, r) => boom(sr, r, { len: 6.2, T: 0.0095, crack: 2.7, f0: 78, f1: 29, sub: 1.9, subK: 0.38, body: 2.1, bodyK: 0.19, bright: 2000, roil: 0.6, crackle: 0.7, dirt: 0.8, dirtAt: 0.5, stones: 26, echo: [[0.18, 0.32, 560], [0.45, 0.26, 340], [0.98, 0.19, 220], [1.7, 0.12, 170]], tail: 0.4, rt: 3.8, drive: 2.3 }),
  explosion_bomb: (sr, r) => boom(sr, r, { len: 6.8, T: 0.013, crack: 2.5, f0: 64, f1: 27, sub: 1.9, subK: 0.5, body: 1.9, bodyK: 0.26, bright: 1900, roil: 0.7, crackle: 0.7, dirt: 0.65, dirtAt: 1.1, stones: 18, echo: [[0.25, 0.3, 500], [0.64, 0.24, 310], [1.3, 0.16, 200]], tail: 0.38, rt: 4, drive: 2.2 }),
  explosion_far: (sr, r) => { // the crack has died on the way; what arrives is the ground and several paths of air
    const k = new Take(sr, r, 3.6), v = k.u(0.88, 1.12), w = rag(k, 3.6, 9, 0.55); let t = 0;
    for (const g of [1, 0.55, 0.42, 0.28, 0.2]) { mass(k, t, 1.4, glide(330 * v, 170, 0.16), ad(0.016, 0.16, g * 1.3)); k.osc(t, 1.4, glide(66 * v, 38, 0.12), ad(0.016, 0.2, g * 0.9)); t += k.u(0.1, 0.36); }
    k.noise(0.05, 3.5, LP, 0.8, glide(260, 80, 0.7), t => 2.2 * smooth(0, 0.2, t) * Math.exp(-t / 0.85) * w(t)); return k.echo([[0.44, 0.3, 300], [1.05, 0.2, 220]]).space(0.35, 2.8, 520, 1.7).out(1.5, 1.1);
  },
  nuke_boom: (sr, r) => {
    const k = new Take(sr, r, 8), w = rag(k, 8, 4, 0.45), w2 = rag(k, 8, 13, 0.5);
    k.blast(0, 0.034, 2.8).blast(0.21, 0.05, 1.6); crack(k, 0, 0.9, 4); // front, then the ground reflection
    mass(k, 0, 3, glide(480, 150, 0.3), ad(0.004, 0.5, 2.2)); mass(k, 0.2, 3, glide(360, 130, 0.4), ad(0.01, 0.6, 1.5)); k.osc(0, 7, glide(52, 26, 0.7), ad(0.008, 1.7, 2)).osc(0, 5, glide(92, 47, 0.6), ad(0.008, 1, 0.8));
    k.noise(0.1, 7.9, LP, 0.9, glide(420, 62, 1.5), t => 5.5 * smooth(0, 0.5, t) * Math.exp(-t / 2.1) * w(t)); mass(k, 0.1, 7.9, glide(420, 150, 1.8), t => 0.9 * smooth(0, 0.4, t) * Math.exp(-t / 1.7) * w2(t)); k.crackle(0.03, 3, t => 130 * Math.exp(-t / 1.1) + 5, dec(0.9, 0.7), 0.0014);
    return k.echo([[0.53, 0.3, 320], [1.31, 0.24, 210], [2.45, 0.17, 150]]).space(0.4, 6, 560, 2.1).out(1.9, 2.6, 12, 0.3);
  },
  nuke_wind: (sr, r) => { // the outflow hits, stalls, and is drawn back towards the burst
    const k = new Take(sr, r, 6), g = (t: number) => smooth(0, 0.35, t) * Math.exp(-Math.max(0, t - 0.5) / 1.15) + 0.62 * smooth(2.5, 3.6, t) * (1 - smooth(4, 5.95, t)), w = rag(k, 6, 8, 0.6), w2 = rag(k, 6, 38, 0.4);
    k.noise(0, 6, LP, 0.8, t => 130 + 200 * g(t), t => g(t) * w(t) * 3.4); mass(k, 0, 6, flat(360), t => g(t) * w(t)); mass(k, 0, 6, flat(850), t => g(t) * w2(t) * 0.45, 0.5);
    k.grit(0.15, 5.6, t => 70 * g(t) + 1, t => 0.22 * g(t), 260, 1500, 0.001, 0.004).grit(0.3, 5, t => 9 * g(t), t => 0.5 * g(t), 110, 380, 0.006, 0.018); return k.space(0.2, 1.7, 950, 1.5).out(1.5, 0.7);
  },
  collapse: (sr, r) => {
    const k = new Take(sr, r, 4.4), fall = (t: number) => smooth(0.1, 0.8, t) * (t < 1.5 ? 1 : Math.exp(-(t - 1.5) / 0.55)), w = rag(k, 4.4, 26, 0.4);
    k.blast(0, 0.0022, 1); mass(k, 0, 0.2, glide(900, 380, 0.03), dec(0.04, 1)); k.crackle(0.03, 0.7, flat(38), dec(0.5, 0.8), 0.0011); // the frame letting go
    for (const [t, g] of [[0.42, 0.75], [0.71, 0.9], [0.93, 1], [1.24, 1.15], [1.52, 0.95], [1.86, 0.6], [2.3, 0.35]]) { const x = t + k.u(-0.07, 0.07), q = g * k.u(0.8, 1.15); k.blast(x, 0.004, q * 0.7); slam(k, x, q * 1.1, k.u(44, 62), 0.09); k.grit(x + 0.01, 0.2, dec(0.09, 150), dec(0.09, q * 0.3), 170, 900, 0.002, 0.008); }
    k.noise(0.1, 4.2, LP, 0.8, glide(400, 110, 1.6), t => 2.6 * fall(t) * w(t)); mass(k, 0.3, 4, glide(900, 420, 1.4), t => 0.32 * smooth(0, 0.9, t) * Math.exp(-Math.max(0, t - 1) / 0.8) * w(t), 0.5);
    k.grit(0.35, 3.8, t => 120 * fall(t) + 5 * Math.exp(-t / 2.5), t => 0.1 + 0.36 * fall(t), 190, 1300, 0.002, 0.008); return k.echo([[0.16, 0.18, 620], [0.39, 0.12, 380]]).space(0.24, 1.7, 850, 1.3).out(1.7, 0.7);
  },
  glass: (sr, r) => { // a window going in: the frame, then a sheet of dull shards sliding down behind it
    const k = new Take(sr, r, 1.3); k.blast(0, 0.0012, 1); mass(k, 0, 0.16, flat(300), dec(0.022, 1)); k.noise(0, 0.2, BP, 0.6, flat(1700), dec(0.026, 1.1));
    for (let i = 0; i < 48; i++) { const u = r(), t = i < 20 ? 0.18 * u : 0.16 + 0.85 * u * u, g = (0.2 + 0.8 * r() * r()) * (i < 20 ? 0.7 : 0.55 * Math.exp(-t / 0.45)); k.noise(t, 0.09, BP, 0.9, flat(1300 + 2300 * r()), dec(0.004 + 0.012 * r(), g)); }
    return k.space(0.1, 0.45, 1700, 0.9).out(1.3, 0.25);
  },
  ricochet: (sr, r) => { // a dull smack on plate and the bent round going off as torn air. Nothing sings
    const k = new Take(sr, r, 0.8), g = k.u(0.7, 1); clank(k, 0, 1, k.u(1, 1.5), 0.8); tear(k, 0.006, 0.55, 0.42 * g, k.u(1300, 1900), 560, k.u(0.05, 0.1));
    return k.grit(0.02, 0.22, flat(50), dec(0.07, 0.2), 300, 1500, 0.001, 0.003).echo([[0.16, 0.14, 1100]]).space(0.08, 0.4, 1200).out(1.4, 0.2, 60);
  },
  metal_hit: (sr, r) => { // a sledge on armour, and the spall
    const k = new Take(sr, r, 0.8), n = r() < 0.5 ? 1 : 2; let t = 0; for (let i = 0; i < n; i++) { const g = i ? k.u(0.45, 0.75) : 1; clank(k, t, 1.1 * g, k.u(0.65, 1.1), k.u(1.1, 1.9)); slam(k, t, 0.55 * g, 84, 0.022); t += k.u(0.08, 0.15); }
    return k.grit(0.015, 0.22, flat(70), dec(0.06, 0.2), 340, 1700, 0.001, 0.004).echo([[0.15, 0.12, 900]]).space(0.07, 0.4, 1100).out(1.5, 0.2, 40);
  },
  chute_open: (sr, r) => {
    const k = new Take(sr, r, 1.7), w = k.u(15, 18), n = rag(k, 1.7, 45, 0.5), flap = (t: number) => 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(TAU * (w * t - 2.4 * t * t)), 2.5); // canvas running out, the snatch, then a settling canopy
    k.noise(0, 0.36, BP, 0.6, flat(1300), t => 0.55 * smooth(0, 0.3, t) * n(t)); k.blast(0.34, 0.003, 0.8); slam(k, 0.34, 1.3, 54, 0.07); mass(k, 0.38, 1.3, glide(720, 360, 0.5), t => 0.8 * flap(t) * n(t) * Math.exp(-t / 0.36)); k.noise(0.38, 1.3, LP, 0.8, flat(200), t => 1.3 * flap(t) * Math.exp(-t / 0.3)); return k.space(0.12, 0.7, 1300).out(1.3, 0.35);
  },
  /** A track roller dropped on hard ground a long way off: felt more than heard, and nothing in it rings. Five of these lead up to a battle. */
  count_thud: (sr, r) => { const k = new Take(sr, r, 0.9); slam(k, 0, 2.1, 46, 0.09); k.noise(0, 0.5, LP, 0.8, glide(420, 90, 0.12), ad(0.004, 0.09, 1.1)); mass(k, 0.01, 0.7, glide(260, 120, 0.2), ad(0.02, 0.1, 0.2), 0.4); return k.space(0.22, 0.7, 500, 1.2).out(1.3, 0.3); },
  land_thud: (sr, r) => {
    const k = new Take(sr, r, 1.2), v = k.u(0.9, 1.1); k.blast(0, 0.006, 1.1); slam(k, 0, 1.9, 42 * v, 0.1); clank(k, 0.012, 0.35, 0.65, 1.8); slam(k, 0.17, 0.7, 50 * v, 0.05); clank(k, 0.18, 0.25, 0.8, 1.5); // rebound on the springs
    mass(k, 0.03, 1, glide(900, 420, 0.3), ad(0.05, 0.17, 0.25), 0.5); return k.grit(0.02, 0.8, dec(0.2, 120), dec(0.17, 0.26), 240, 1300, 0.001, 0.005).space(0.14, 0.8, 900, 1.1).out(1.5, 0.3);
  },
  gau8: (sr, r) => { // sixty-two rounds a second: canvas the size of a paddock being torn, heard after the ground has already gone up. The rate holds; only the weight comes and goes
    const k = new Take(sr, r, 3.4), T = 1.8, env = (t: number) => smooth(0, 0.05, t) * (1 - smooth(T - 0.05, T + 0.12, t)), w = rag(k, 2.2, 90, 0.35), w2 = rag(k, 2.2, 23, 0.6);
    for (let t = 0; t < T; t += 0.0161 + k.u(-0.0017, 0.0017)) k.blast(t, 0.0021, 0.75 * w2(t) * env(t + 0.02) * k.u(0.7, 1)); k.osc(0, 2.1, flat(62), t => 0.4 * env(t) * w2(t)); mass(k, 0, 2.1, flat(300), t => 1.1 * env(t) * w(t)); mass(k, 0, 2.1, flat(850), t => 0.6 * env(t) * w(t)); k.noise(0, 2.1, LP, 0.8, flat(170), t => 1.6 * env(t)).noise(T, 1.5, LP, 0.8, glide(520, 150, 0.4), ad(0.03, 0.42, 1));
    return k.echo([[0.21, 0.26, 700], [0.52, 0.18, 420]]).space(0.24, 1.9, 900, 1.4).out(1.6, 0.5);
  },
  jet_pass: (sr, r) => { // nearest at 2.1 s: a wall of torn air that arrives, breaks over you and drags its thunder off after it
    const k = new Take(sr, r, 4), v = k.u(0.94, 1.06), at = 2.1, c = 0.3, near = (t: number) => 1 / Math.sqrt(1 + Math.pow((t - at) / c, 2)), front = (t: number) => near(t) * (1 - 0.85 * smooth(at - 0.1, at + 0.35, t)) * smooth(0, 0.5, t), rear = (t: number) => (t < at ? Math.pow(near(t), 1.5) : Math.pow(near(t - 0.1), 0.78)) * smooth(0, 0.6, t) * (1 - smooth(3.1, 4, t)), w = rag(k, 4, 30, 0.5), w2 = rag(k, 4, 80, 0.45);
    k.noise(0, 4, BP, 0.6, flat(1400 * v), t => front(t) * 0.8 * w2(t)); mass(k, 0, 4, t => t < at ? 640 : 640 - 260 * smooth(at, at + 0.8, t), t => rear(t) * 0.7 * w2(t), 0.5); mass(k, 0, 4, flat(250), t => rear(t) * 1.3 * w(t) * (t > at ? 1 : 0.6)); k.noise(0, 4, LP, 0.8, flat(120), t => rear(t) * 3 * w(t));
    k.crackle(1.7, 2.1, t => 20 + 170 * smooth(0.3, 0.6, t), t => 0.8 * smooth(0, 0.3, t) * rear(t + 1.7), 0.0009); return k.echo([[0.27, 0.16, 620], [0.61, 0.12, 380]]).space(0.18, 1.8, 950, 1.4).out(1.7, 0.5);
  },
  smoke_pop: (sr, r) => {
    const k = new Take(sr, r, 1.5), w = rag(k, 1.4, 32, 0.6); for (const [t, g] of [[0, 1], [k.u(0.07, 0.09), 0.75], [k.u(0.15, 0.18), 0.85]]) { k.blast(t, 0.002, g); slam(k, t, 0.9 * g, 92, 0.024); } // three hollow tubes
    k.noise(0.12, 1.38, BP, 0.6, flat(1500), t => 0.34 * smooth(0, 0.1, t) * Math.exp(-t / 0.5) * w(t)); return k.echo([[0.1, 0.16, 800]]).space(0.14, 0.7, 1200).out(1.4, 0.4);
  },
  flare: (sr, r) => {
    const k = new Take(sr, r, 2), w = rag(k, 2, 40, 0.45); for (let i = 0; i < 6; i++) { const t = i * 0.125 + (i ? k.u(-0.02, 0.02) : 0), g = k.u(0.7, 1); k.blast(t, 0.0016, g); slam(k, t, 0.75 * g, 88, 0.02); }
    k.noise(0.03, 1.8, BP, 0.6, flat(1500), t => 0.3 * smooth(0, 0.3, t) * Math.exp(-t / 0.6) * w(t)); return k.crackle(0.05, 1.7, dec(0.8, 70), dec(0.6, 0.25), 0.0004).echo([[0.13, 0.16, 850]]).space(0.16, 0.8, 1200).out(1.4, 0.5);
  },
  emp: (sr, r) => { // a flat crack high up, the whole grid leaning on its breakers, the breakers going one after another, then nothing
    const k = new Take(sr, r, 2.8), hum = (t: number) => smooth(0, 0.05, t) * (0.6 + 0.4 * smooth(0.1, 0.7, t)) * (t < 0.75 ? 1 : Math.exp(-(t - 0.75) / 0.2)), w = rag(k, 2.2, 60, 0.25); crack(k, 0, 1.3, 2.4); k.blast(0, 0.004, 1.5); slam(k, 0, 1.6, 40, 0.2);
    k.noise(0.03, 2, LP, 0.8, flat(120), t => 2.2 * hum(t)); mass(k, 0.03, 2, flat(320), t => 0.7 * hum(t) * w(t)); k.crackle(0.02, 1.2, t => 90 * Math.exp(-t / 0.5), dec(0.45, 0.5), 0.0003);
    for (const [t, g] of [[0.75, 1], [0.92, 0.6], [1.28, 0.75], [1.71, 0.4]]) { const x = t + k.u(-0.03, 0.03); k.blast(x, 0.002, g * 0.8); slam(k, x, 0.9 * g, 58, 0.04); clank(k, x, 0.4 * g, 0.7, 1.6); } return k.echo([[0.24, 0.16, 520]]).space(0.24, 1.8, 900, 1.4).out(1.5, 0.6);
  },
  repair: (sr, r) => { // a big ratchet, slowly, two blows, tool down
    const k = new Take(sr, r, 1.5); for (let i = 0; i < 4; i++) clank(k, 0.02 + i * 0.13 + k.u(0, 0.02), 0.28, k.u(1.3, 1.5), 0.6); for (const [t, g] of [[0.6, 0.9], [0.83, 1]]) { clank(k, t, g, 0.85, 1.7); slam(k, t, 0.35 * g, 90, 0.02); } clank(k, 1.12, 0.25, 0.7, 1.2); clank(k, 1.17, 0.12, 0.8, 1);
    return hushed(k.space(0.1, 0.5, 1200, 0.9).out(1.2, 0.2), 0.7);
  },
  capture: (sr, r) => { // no fanfare: a hatch thrown back, boots, and somebody keying the set
    const k = new Take(sr, r, 1.6); k.blast(0, 0.003, 0.7); slam(k, 0, 1.1, 48, 0.08); clank(k, 0.004, 0.5, 0.6, 2); for (const [t, g] of [[0.32, 0.5], [0.56, 0.4], [0.79, 0.32]]) { slam(k, t + k.u(0, 0.02), 0.7 * g, 74, 0.02); k.grit(t, 0.1, flat(60), dec(0.03, 0.12 * g), 300, 1200, 0.001, 0.003); }
    tick(k, 1.02, 420, 0.3, 1); k.noise(1.03, 0.2, BP, 0.8, flat(1100), t => 0.16 * smooth(0, 0.01, t) * (1 - smooth(0.12, 0.18, t))); return hushed(k.space(0.18, 1, 850, 1).out(1.5, 0.3), 0.6);
  },
  lost_point: (sr, r) => { // something big coming down a long way off, and what falls after it
    const k = new Take(sr, r, 2.6), w = rag(k, 2.6, 16, 0.5); k.blast(0.01, 0.01, 0.5); slam(k, 0, 1.4, 38, 0.28); k.noise(0, 2.2, LP, 0.8, glide(420, 90, 0.2), ad(0.012, 0.42, 2.2)); mass(k, 0.12, 2, glide(420, 210, 0.4), t => 0.6 * smooth(0, 0.2, t) * Math.exp(-t / 0.45) * w(t)); k.grit(0.35, 1.5, dec(0.5, 45), dec(0.5, 0.16), 170, 800, 0.002, 0.007);
    return hushed(k.echo([[0.31, 0.26, 380], [0.78, 0.16, 260]]).space(0.3, 2.2, 600, 1.4).out(1.5, 0.5), 0.75);
  },
  alarm: (sr, r) => { // three knocks on a steel plate: a warning you feel, with no note in it
    const k = new Take(sr, r, 1.2); for (const t of [0, 0.25, 0.51]) { k.blast(t, 0.003, 0.7); slam(k, t, 1, 54, 0.045); clank(k, t, 0.35, 0.65, 1.6); } return hushed(k.space(0.14, 0.6, 1000, 0.9).out(1.4, 0.15), 0.75);
  },
  ui_click: (sr, r) => { const k = new Take(sr, r, 0.12); mass(k, 0.0005, 0.04, flat(430 * k.u(0.9, 1.1)), dec(0.005, 0.7)); k.osc(0.0005, 0.08, flat(118), dec(0.01, 0.4)); mass(k, 0.032, 0.04, flat(330), dec(0.007, 0.3)); return hushed(k.out(1.2, 0.03), 0.45); }, // a stiff rubber-booted switch
  ui_hover: (sr, r) => { const k = new Take(sr, r, 0.05); k.noise(0.0005, 0.03, LP, 0.8, flat(330), dec(0.006, 1)); return hushed(k.out(1, 0.015), 0.2); },
  ui_deny: (sr, r) => { const k = new Take(sr, r, 0.3); for (const [t, g] of [[0.0005, 1], [0.1, 0.55]]) { mass(k, t, 0.08, flat(290), dec(0.014, 0.9 * g)); k.osc(t, 0.12, flat(74), dec(0.026, 0.7 * g)); } return hushed(k.out(1.4, 0.05), 0.55); }, // a dead switch, pushed and let go
  ui_open: (sr, r) => { const k = new Take(sr, r, 0.34), w = rag(k, 0.3, 90, 0.3); mass(k, 0, 0.16, flat(700), t => 0.4 * Math.sin(Math.PI * Math.min(1, t / 0.15)) * w(t), 0.5); mass(k, 0.15, 0.08, flat(360), dec(0.01, 0.8)); k.osc(0.15, 0.12, flat(96), dec(0.02, 0.5)); return hushed(k.out(1.3, 0.05), 0.45); }, // a canvas flap and a clasp
  radio_on: (sr, r) => { // press-to-talk switch, then dead air
    const k = new Take(sr, r, 0.2); tick(k, 0.0005, 430, 1, 1); k.noise(0.022, 0.17, BP, 0.8, flat(1250), t => 0.55 * smooth(0, 0.008, t) * (0.3 + 0.7 * Math.exp(-t / 0.05))); return hushed(k.out(1.4, 0.06), 0.6);
  },
  radio_off: (sr, r) => {
    const k = new Take(sr, r, 0.27); k.noise(0, 0.17, BP, 0.8, flat(1100), t => 0.5 * smooth(0, 0.02, t) * (1 - smooth(0.13, 0.158, t))); tick(k, 0.185, 400, 1, 1); return hushed(k.out(1.4, 0.05), 0.55);
  },
  order_ack: (sr, r) => { // the handset keyed twice: an acknowledgement nobody has to speak
    const k = new Take(sr, r, 0.3); for (const [t, d, g] of [[0.001, 0.05, 1], [0.13, 0.07, 0.8]]) { tick(k, t, 400 * k.u(0.94, 1.06), g, 1); mass(k, t, 0.05, flat(260), dec(0.009, 0.6 * g)); k.noise(t + 0.008, d, BP, 0.8, flat(1050), x => 0.28 * g * smooth(0, 0.006, x) * (1 - smooth(d - 0.03, d - 0.002, x))); } return hushed(k.out(1.3, 0.05), 0.5);
  },
  ping: (sr, r) => { // two knuckles on the map board
    const k = new Take(sr, r, 0.4); for (const [t, g] of [[0.001, 1], [0.14, 0.7]]) { mass(k, t, 0.08, flat(310), dec(0.011, 1 * g)); k.osc(t, 0.12, flat(104), dec(0.02, 0.6 * g)); } return hushed(k.space(0.06, 0.2, 900, 0.7).out(1.3, 0.06), 0.55);
  },
  points: (sr, r) => { // a pencil stroke on paper
    const k = new Take(sr, r, 0.2), w = rag(k, 0.2, 160, 0.3); k.noise(0, 0.12, BP, 0.6, flat(1300), t => 0.8 * Math.sin(Math.PI * Math.min(1, t / 0.11)) * w(t)); return hushed(k.out(1.1, 0.04), 0.25);
  },
  tree_crack: (sr, r) => {
    const k = new Take(sr, r, 2.6), w = rag(k, 2, 40, 0.4), snap = (t: number, g: number) => { k.blast(t, k.u(0.0008, 0.0016), 1.1 * g); mass(k, t, 0.1, glide(k.u(900, 1400), 380, 0.012), dec(0.013, g * 1.1)); k.ring(t, [[k.u(220, 300), 0.5, 0.012], [k.u(480, 640), 0.4, 0.008]], g * 0.5); }; // hardwood, so it goes in splits
    snap(0, 1); for (const [t, g] of [[0.13, 0.4], [0.3, 0.5], [0.42, 0.35], [0.54, 0.6], [0.61, 0.5], [0.67, 0.85]]) snap(t + k.u(-0.04, 0.04), g); k.crackle(0.02, 0.85, t => 20 + 90 * t, t => 0.14 + 0.3 * t, 0.0009);
    k.noise(0.6, 1.9, BP, 0.5, flat(1300), t => 0.7 * Math.pow(smooth(0, 0.72, t), 2) * (t < 0.75 ? 1 : Math.exp(-(t - 0.75) / 0.24)) * w(t)); slam(k, 1.34, 1.5, 48, 0.09); slam(k, 1.52, 0.5, 56, 0.05); k.grit(1.32, 0.9, dec(0.25, 120), dec(0.25, 0.25), 260, 1500, 0.001, 0.005);
    return k.echo([[0.14, 0.16, 800]]).space(0.16, 1, 1100, 1.1).out(1.5, 0.4);
  },
};

/** The last stage on anything that fires or goes off. Weight added between 130 and 480 Hz, the bottom that only eats headroom held back, the harsh band from 2.5 to 6 kHz pulled down, dirt in the overload, and a top that closes as the sound dies, so tails go dark. */
const weigh = (o: Float32Array, sr: number, drive: number, dust: number, top: number, body = 0.7, sub = 0.45): Float32Array => {
  const n = o.length, c = (f: number) => 1 - Math.exp(-TAU * f / sr), up = 1 - Math.exp(-1 / (sr * 0.0005)), dn = 1 - Math.exp(-1 / (sr * 0.06)), a1 = c(48), a2 = c(130), a3 = c(480), h1 = c(2500), h2 = c(6000), cd = c(900), cT = c(top), cD = c(Math.min(1100, top * 0.3)), R = 1 - TAU * 20 / sr; let e = 0, l1 = 0, l2 = 0, l3 = 0, p1 = 0, p2 = 0, d = 0, z = 0, x1 = 0, y = 0, s = 0x2f6e2b1, pk = 1e-9;
  for (let i = 0; i < n; i++) { const x = o[i], m = x < 0 ? -x : x; e += (m > e ? up : dn) * (m - e); l1 += a1 * (x - l1); l2 += a2 * (x - l2); l3 += a3 * (x - l3); p1 += h1 * (x - p1); p2 += h2 * (x - p2); s ^= s << 13; s ^= s >>> 17; s ^= s << 5; d += cd * (s * 4.656612873e-10 - d); const v = clip((x - sub * l1 + body * (l3 - l2) - 0.45 * (p2 - p1) + e * dust * 3 * d) * drive + 0.1 * e), w = e * 1.7; z += (cD + (cT - cD) * (w > 1 ? 1 : w)) * (v - z); y = z - x1 + R * y; x1 = z; const q = n - 1 - i, k = q < 64 ? y * (q / 64) : y; o[i] = k; const u = k < 0 ? -k : k; if (u > pk) pk = u; }
  const g = 0.9 / pk; for (let i = 0; i < n; i++) o[i] *= g; return o;
};
/** [drive, dirt, where the top starts to go in Hz, low-mid weight, share of the deepest bass held back]. */
const GRIT: Partial<Record<SfxId, [number, number, number, number?, number?]>> = {
  rifle: [1.3, 0.1, 10000], rifle_3030: [1.3, 0.12, 4800], pistol: [1.2, 0.1, 6500], mg: [1.4, 0.14, 5800], autocannon: [1.4, 0.16, 4200], tank_gun: [1.35, 0.16, 4200, 1, 0.6], arty_fire: [1.3, 0.14, 3600, 1, 0.6], missile: [1.3, 0.14, 3600], sam: [1.3, 0.14, 3600], rocket: [1.3, 0.14, 3400], gau8: [1.3, 0.12, 3600, 1],
  explosion_small: [1.3, 0.16, 4200, 0.9, 0.6], explosion_shell: [1.35, 0.16, 3900, 1, 0.6], explosion_arty: [1.4, 0.16, 3600, 1, 0.6], explosion_bomb: [1.4, 0.16, 3300, 1, 0.55], explosion_far: [1.1, 0.06, 1500, 0.8], collapse: [1.25, 0.12, 3200], metal_hit: [1.2, 0.12, 3400], ricochet: [1.2, 0.12, 3600], land_thud: [1.2, 0.12, 3000], jet_pass: [1.2, 0.1, 3400], tree_crack: [1.2, 0.1, 3600],
  rail_whip: [1.35, 0.06, 12000, 0.3], rail_tank: [1.4, 0.16, 5200, 1, 0.6], rail_burst: [1.4, 0.12, 5200], rail_needle: [1.3, 0.08, 6000], railgun: [1.4, 0.14, 5200, 0.9, 0.6], gatling: [1.3, 0.12, 4200], laser: [1.3, 0.12, 5000], laser_heavy: [1.35, 0.14, 4600, 0.9], laser_hit: [1.2, 0.12, 3400], plasma: [1.25, 0.14, 3400], plasma_big: [1.25, 0.14, 3000], plasma_hit: [1.2, 0.14, 3000],
};
for (const [id, q] of Object.entries(GRIT) as [SfxId, [number, number, number, number?, number?]][]) { const was = SFX[id]; SFX[id] = (sr, r) => weigh(was(sr, r), sr, ...q); }
