// The wider war, seen and heard from here. Gun flashes glow behind the northern skyline and the sound arrives when it should:
// the front starts about nine kilometres off, so the first rumble is some 26 seconds behind its flash. By the end it is nearer 16.
// Nothing here touches the battle. Everything is drawn behind the hills, never on the map, and there is never a sharp crack.
import * as THREE from 'three';
import type { Ext } from '../sim/ext';
import { SIZE, clamp, lerp, smooth, type Rng } from '../sim/core';
import type { World } from '../sim/world';

/** a = bearing in radians, 0 is map north (-z), positive to the east */
interface Flash { t: number; a: number; k: number }
interface Volley { a: number; k: number; /** when the sound gets here */ due: number; f: Flash[] }
interface St { guns: { a: number; km: number }[]; next: number; v: Volley[]; volleys: number; flashes: number; rumbles: number; first: number; last: number }

const SOUND = 0.343; // km/s
const PAN_LAG = 1.6; // the mixer adds this much delay to any sound this far away
const MAXF = 6, RISE = 0.07, FADE = 0.42, LIFE = 2.2;
/** 0 at the start of the match, 1 at the end */
const grow = (w: World) => smooth(0, 1, clamp(w.time / (Math.max(8, w.rules.minutes) * 60), 0, 1));

function volley(w: World, s: St, r: Rng) {
  const g = grow(w), b = s.guns[r.int(s.guns.length)], km = lerp(9, 5.5, g) + b.km, n = Math.min(MAXF, 1 + r.int(2) + Math.round(g * 3)), f: Flash[] = [];
  // At least half a second between flashes: slow enough to be easy on the eyes, and to read as guns a long way off.
  let t = w.time; for (let i = 0; i < n; i++) { f.push({ t, a: b.a + r.range(-0.05, 0.05), k: r.range(0.6, 1) }); t += r.range(0.5, 1.1); }
  s.v.push({ a: b.a, k: lerp(0.5, 1, g), due: w.time + km / SOUND, f }); s.volleys++; s.flashes += n; s.last = km / SOUND; if (!s.first) s.first = s.last;
  s.next = w.time + lerp(58, 26, g) * r.range(0.75, 1.3);
}

const VERT = 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0); gl_Position=p.xyww; }';
// uF: bearing, brightness. Each flash is a low, soft dome of light with its source out of sight; uG is the steady light of what is burning there.
const FRAG = `varying vec3 vD; uniform vec2 uF[${MAXF}]; uniform float uG;
void main(){ vec3 d=normalize(vD); float a=atan(d.x,-d.z), e=max(asin(clamp(d.y,-1.0,1.0)),0.0), s=0.0;
  for(int i=0;i<${MAXF};i++){ float q=(a-uF[i].x)/0.12; s+=uF[i].y*exp(-q*q); }
  float g=uG*exp(-a*a/0.22);
  gl_FragColor=vec4(vec3(1.0,0.70,0.42)*s*exp(-e*e/0.0058)+vec3(1.0,0.38,0.14)*g*exp(-e*e/0.0030),1.0); }`;

/** A strip of sky facing north, 1.1 rad either side and from just under the horizon to 20 degrees up. */
function strip() {
  const p: number[] = [], ix: number[] = [], n = 24; for (let i = 0; i <= n; i++) { const a = -1.1 + (2.2 * i) / n; for (const e of [-0.08, 0.35]) p.push(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); if (i < n) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}
/** What the air leaves of the light: rain and dust hide the north, smoke dulls it. */
const clear = (w: World) => (1 - 0.75 * clamp(w.rain, 0, 1)) * (1 - 0.92 * clamp(w.dust, 0, 1)) * (1 - 0.4 * clamp(w.smokeK, 0, 1));

export const sounds: Record<string, (sr: number, rnd: () => number) => Float32Array> = {
  // Kilometres of air take the crack and most of the body. What is left swells, rolls and dies over several seconds.
  x_distantfront_rumble(sr, rnd) {
    const len = 7, n = Math.round(sr * len), o = new Float32Array(n), rolls: [number, number, number][] = []; let t = 0.15;
    for (let i = 0; i < 6; i++) { rolls.push([t, 0.55 + 0.45 * rnd(), 0.6 + 0.5 * rnd()]); t += 0.35 + 0.6 * rnd(); }
    const c1 = 1 - Math.exp((-2 * Math.PI * 190) / sr), c2 = 1 - Math.exp((-2 * Math.PI * 32) / sr); let a = 0, b = 0, c = 0, dc = 0, env = 0, peak = 0;
    for (let i = 0; i < n; i++) {
      if (i % 64 === 0) { const x = i / sr; env = 0; for (const [t0, g, k] of rolls) if (x > t0) { const q = x - t0; env += g * (1 - Math.exp(-q / 0.16)) * Math.exp(-q / k); } }
      a += (rnd() * 2 - 1 - a) * c1; b += (a - b) * c1; c += (b - c) * c1; dc += (c - dc) * c2; const x = i / sr;
      o[i] = (c - dc) * env * Math.min(1, x / 0.2, (len - x) / 1.2); peak = Math.max(peak, Math.abs(o[i]));
    }
    for (let i = 0; i < n; i++) o[i] *= 0.7 / (peak || 1); return o;
  },
};

export const ext: Ext<St> = {
  id: 'distantfront', name: 'The front to the north', blurb: 'Gun flashes beyond the northern skyline, and the rumble that follows much later.',
  state: () => ({ guns: [], next: 20, v: [], volleys: 0, flashes: 0, rumbles: 0, first: 0, last: 0 }),
  sim: {
    second(w, s, r) {
      // The same few gun lines all match, so the flashes keep coming from the same places.
      if (!s.guns.length) for (let i = 0; i < 5; i++) s.guns.push({ a: -0.5 + i * 0.25 + r.range(-0.07, 0.07), km: r.range(-0.4, 0.4) });
      if (s.v.length && w.time > s.v[0].due + 3) { s.v.shift(); s.rumbles++; }
      if (w.time >= s.next) volley(w, s, r);
    },
  },
  view: {
    init(v) {
      const u = { uF: { value: Array.from({ length: MAXF }, () => new THREE.Vector2()) }, uG: { value: 0 } };
      const m = new THREE.Mesh(strip(), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      m.frustumCulled = false; m.layers.set(1); /* no shadow pass */ m.renderOrder = -5; m.visible = false; v.mem.m = m; v.mem.u = u; v.root.add(m);
    },
    frame(v, w, s) {
      const e = w.map.env.time, dark = e === 'night' ? 1 : e === 'dusk' ? 0.5 : 0, air = clear(w), F = v.mem.u.uF.value as THREE.Vector2[];
      const top = (e === 'night' ? 0.09 : e === 'dusk' ? 0.2 : 0.11) * air; let n = 0;
      for (const q of s.v) for (const f of q.f) { const t = w.time - f.t; if (t < 0 || t > LIFE || n >= MAXF) continue; F[n++].set(f.a, top * q.k * f.k * Math.min(1, t / RISE) * Math.exp(-Math.max(0, t - RISE) / FADE)); }
      for (let i = n; i < MAXF; i++) F[i].set(0, 0);
      const glow = 0.03 * dark * grow(w) * air; v.mem.u.uG.value = glow; v.mem.m.visible = n > 0 || glow > 0.001;
    },
  },
  sound: {
    frame(a, w, s) {
      const was: number = a.mem.t ?? w.time; a.mem.t = w.time; if (w.time <= was || w.time - was > 3) return; // a jump in a replay plays nothing
      for (const q of s.v) { const t = q.due - PAN_LAG; if (t > was && t <= w.time) a.play('x_distantfront_rumble', 0.34 * q.k * (1 - 0.6 * clamp(w.rain, 0, 1)), { x: SIZE / 2 + Math.sin(q.a) * 4000, y: 0, z: SIZE / 2 - Math.cos(q.a) * 4000, ref: 20000, rate: 0.95, gap: 5 }); }
    },
  },
  probe: (_, s) => ({ volleys: s.volleys, flashes: s.flashes, rumbles: s.rumbles, firstDelaySec: Math.round(s.first), lastDelaySec: Math.round(s.last) }),
};
