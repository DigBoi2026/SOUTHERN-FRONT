// Building surface shader: masonry, cladding, roofing, glass, and the way they break.
// GLSL ES 3.00 functions only. Every pattern is laid out in real metres from the building-local position, so courses run
// true across separate pieces of wall and turn corners at the same height. Patterns are box filtered by the pixel footprint.

import { Vector4 } from 'three';
/** Holes kept per building, and what each building hands to the shader: uHits local x y z and radius. uBd struck side x z, how one-sided 0..1, charring 0..1. uBe half width, half depth, 1 when known. */
const HITS = 6;
export const wounds = () => ({ uHits: { value: Array.from({ length: HITS }, () => new Vector4(0, 0, 0, 0)) }, uBd: { value: new Vector4(0, 0, 0, 0) }, uBe: { value: new Vector4(1, 1, 0, 0) } });

// Brick module: 230 x 76 mm brick with a 10 mm joint, stretcher bond. bd_solid breaks walls on this same module.
const NOISE = `
struct BdSurf { vec3 albedo; float rough; float metal; vec3 emissive; float height; };
const vec2 BD_BRICK = vec2(0.24, 0.086);
const vec2 BD_BOFF = vec2(0.0713, 0.0007);
const vec3 BD_CELL = vec3(4.2, 3.4, 4.2);
uniform vec4 uHits[6]; uniform vec4 uBd; uniform vec4 uBe;
float bd_h1(float n){ n = fract(n * 0.1031); n *= n + 33.33; n *= n + n; return fract(n); }
float bd_h2(vec2 p){ vec3 q = fract(vec3(p.x, p.y, p.x) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float bd_h3(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float bd_n2(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bd_h2(i), bd_h2(i + vec2(1.0, 0.0)), f.x), mix(bd_h2(i + vec2(0.0, 1.0)), bd_h2(i + vec2(1.0, 1.0)), f.x), f.y);
}
float bd_n3(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(bd_h3(i), bd_h3(i + vec3(1.0, 0.0, 0.0)), f.x), mix(bd_h3(i + vec3(0.0, 1.0, 0.0)), bd_h3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y);
  float b = mix(mix(bd_h3(i + vec3(0.0, 0.0, 1.0)), bd_h3(i + vec3(1.0, 0.0, 1.0)), f.x), mix(bd_h3(i + vec3(0.0, 1.0, 1.0)), bd_h3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y);
  return mix(a, b, f.z);
}
float bd_fbm(vec2 p){ return bd_n2(p) * 0.55 + bd_n2(p * 2.13 + 7.7) * 0.29 + bd_n2(p * 4.41 + 3.1) * 0.16; }
/** Share of a pixel of width f (in periods) covered by the band [0,w) of every unit period. Averages out cleanly with distance. */
float bd_stripe(float x, float w, float f){
  f = max(f, 0.002); float a = x - 0.5 * f, b = x + 0.5 * f;
  return clamp(((floor(b) - floor(a)) * w + min(fract(b), w) - min(fract(a), w)) / f, 0.0, 1.0);
}
/** 1 while a feature of the given size is resolved, 0 once it is smaller than a pixel. */
float bd_fade(float size, vec2 f){ return 1.0 - smoothstep(0.3 * size, 1.1 * size, max(f.x, f.y)); }
/** Rectangle of half size h round the origin, its edge softened by the pixel footprint. */
float bd_box(vec2 p, vec2 h, vec2 f){ vec2 e = max(f, vec2(0.004)), a = 1.0 - smoothstep(h - e, h + e, abs(p)); return a.x * a.y; }
/** One mended or painted-over rectangle in some cells of a grid. x = how much of it covers this spot, y = a random number for it. Gone before it is small enough to flicker. */
vec2 bd_panel(vec2 c, vec2 g, float odds, float k, vec2 f){
  if (max(f.x, f.y) > 0.12 * min(g.x, g.y)) return vec2(0.0);
  vec2 i = floor(c / g), q = (fract(c / g) - 0.5) * g; float r = bd_h2(i + k); if (r > odds) return vec2(0.0);
  vec2 ab = vec2(bd_h1(r * 9170.0 + k), bd_h1(r * 4310.0 + k + 3.0)), h = g * mix(vec2(0.13), vec2(0.34), ab);
  return vec2(bd_box(q - (ab.yx - 0.5) * (g - 2.0 * h) * 0.8, h, f) * bd_fade(min(h.x, h.y) * 1.4, f), bd_h1(r * 7700.0 + 5.0));
}
float bd_lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
/** Centre of the brick that covers p on an upright wall. */
vec3 bd_snap(vec3 p){
  float row = floor((p.y + BD_BOFF.y) / BD_BRICK.y), o = 0.5 * mod(row, 2.0);
  vec2 c = floor((p.xz + BD_BOFF.x) / BD_BRICK.x + o);
  vec2 q = (c + 0.5 - o) * BD_BRICK.x - BD_BOFF.x;
  return vec3(q.x, (row + 0.5) * BD_BRICK.y - BD_BOFF.y, q.y);
}
/** One possible shell hit per cell: centre in metres, w = 0..1 order in which it opens up. */
vec4 bd_hit(vec3 id, float seed){
  vec3 k = id + floor(seed * 977.0) * vec3(1.0, 3.0, 7.0);
  vec3 j = vec3(bd_h3(k + 11.3), bd_h3(k + 47.9), bd_h3(k + 83.1)) - 0.5;
  return vec4((id + 0.5 + j * vec3(0.6, 0.5, 0.6)) * BD_CELL, bd_h3(k + 5.7));
}
`;

const SOLID = `
/** Height of the standing wall corner over this spot once the rest is down, 0 where nothing is left. The struck side keeps the least. */
float bd_corner(vec3 lp, float h, float so){
  vec2 sg = vec2(lp.x < 0.0 ? -1.0 : 1.0, lp.z < 0.0 ? -1.0 : 1.0), g = abs(sg * uBe.xy - lp.xz);
  float r = bd_h2(sg * 3.0 + so + 11.0), hit = max(dot(sg, uBd.xy) * 0.7, 0.0) * uBd.z; r -= hit * 0.55; if (r < 0.34) return 0.0;
  float along = max(g.x, g.y), run = 1.4 + 3.2 * bd_h2(sg * 5.0 + so); if (min(g.x, g.y) > 0.9) return 0.0;
  float rag = (bd_n3(lp * vec3(1.3, 0.0, 1.3) + so) - 0.5) * 1.5;
  return max(0.0, h * (0.22 + 0.42 * r) * (1.0 - along / run) + 0.7 + rag) * step(along, run);
}
/** Below zero where the building is gone, small and positive beside a broken edge, 1.0 where it is sound. */
float bd_solid(vec3 lp, float h, float seed, float damage, float cut){
  bool falling = cut <= h + 3.0;
  bool hurt = uHits[0].w > 0.0; float side = uBe.z > 0.5 ? dot(lp.xz / uBe.xy, uBd.xy) : 0.0, sag = smoothstep(0.55, 0.92, damage) * uBd.z * uBe.z;
  if (damage <= 0.35 && !falling && !hurt) return 1.0;
  bool low = lp.y < 0.22;                              // the footing survives everything but the cut
  if (low && !falling) return 1.0;
  float d = 1.0, sd = 1.0, so = floor(seed * 977.0);
  vec3 bk = bd_snap(lp), sp = mix(lp, bk, 0.7);        // break mostly on brick joints
  float tooth = (bd_h3(floor(bk * vec3(25.0, 23.3, 25.0) + 0.5)) - 0.5) * 0.16;
  if (falling) {
    float e = cut + (bd_n3(vec3(lp.x * 0.42, so, lp.z * 0.42)) - 0.5) * 2.0 + (bd_n3(vec3(lp.x * 1.7, so + 9.0, lp.z * 1.7)) - 0.5) * 0.8;
    if (uBe.z > 0.5) e = max(e, bd_corner(lp, h, so));
    d = min(d, e - lp.y); sd = min(sd, e + tooth - sp.y);
    if (sd < 0.0) return -1.0;
  }
  if (sag > 0.0 && !low) {                               // the struck side comes down first, in a ragged slope
    float e = h + 3.0 - sag * smoothstep(0.05, 1.05, side) * (h * 0.85 + 3.0) + (bd_n3(vec3(lp.x * 0.55, so + 3.0, lp.z * 0.55)) - 0.5) * 2.4 * sag + (bd_n3(vec3(lp.x * 2.1, so + 5.0, lp.z * 2.1)) - 0.5) * 0.7 * sag;
    d = min(d, (e - lp.y) * 0.8); sd = min(sd, e + tooth - sp.y); if (sd < 0.0) return -1.0;
  }
  if (hurt && !low) {                                    // holes where shells really struck
    float rag = (bd_n3(lp * 1.6 + so) - 0.5) * 0.7 + (bd_n3(lp * 5.1 + so) - 0.5) * 0.28;
    for (int i = 0; i < 6; i++) { vec4 c = uHits[i]; if (c.w <= 0.0) break; float r = c.w * (1.0 + rag * 0.75); d = min(d, length(lp - c.xyz) - r); sd = min(sd, length(sp - c.xyz) - r + tooth); }
    if (sd < 0.0) return -1.0;
  }
  if (hurt) damage = 0.35 + (damage - 0.35) * 0.55;       // then fewer holes by chance
  if (damage > 0.35 && !low) {
    float t = (damage - 0.35) / 0.65, up = clamp(lp.y / max(h, 1.0), 0.0, 1.0);
    float rag = (bd_n3(lp * 1.45 + so) - 0.5) * 0.62 + (bd_n3(lp * 4.7 + so) - 0.5) * 0.26;
    vec3 b = floor(lp / BD_CELL - 0.5);
    for (int i = 0; i < 8; i++) {
      vec3 id = b + vec3(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1));
      vec4 c = bd_hit(id, seed);
      float th = 0.02 + c.w * (1.5 - 0.85 * clamp(c.y / max(h, 1.0), 0.0, 1.0));
      if (t < th) continue;
      float r = mix(0.85, 1.25 + 0.75 * bd_h1(c.w * 911.0 + so), smoothstep(th, th + 0.3, t));
      d = min(d, length(lp - c.xyz) - r + rag);
      sd = min(sd, length(sp - c.xyz) - r + rag + tooth);
    }
    if (sd < 0.0) return -1.0;
  }
  return clamp(min(d, sd + 0.06), 0.012, 1.0);
}
`;

const SKINS = `
/** x = charring round a hit, y = soot licking up from it. Starts well before the hole opens. */
vec2 bd_scorch(vec3 p, float seed, float damage){
  vec2 o = vec2(0.0); vec3 b = floor((p - vec3(0.0, 0.6, 0.0)) / BD_CELL - 0.5);
  float wob = bd_n3(p * vec3(1.9, 0.8, 1.9)) - 0.5;
  for (int i = 0; i < 8; i++) {
    vec4 c = bd_hit(b + vec3(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1)), seed);
    float on = smoothstep(c.w * 0.75 + 0.06, c.w * 0.75 + 0.26, damage); if (on <= 0.0) continue;
    vec3 q = p - c.xyz; float hd = length(q.xz) + wob * 0.9, w = 0.75 + max(q.y, 0.0) * 0.26;
    o.x = max(o.x, on * (1.0 - smoothstep(0.6, 1.85, length(q) + wob * 0.8)));
    o.y = max(o.y, on * (1.0 - smoothstep(w * 0.35, w * 1.35, hd)) * smoothstep(-0.5, 0.5, q.y) * (1.0 - smoothstep(0.8, 3.1, q.y)));
  }
  for (int i = 0; i < 6; i++) {                          // the same round every real hit
    vec4 c = uHits[i]; if (c.w <= 0.0) break; vec3 q = p + vec3(0.0, 0.6, 0.0) - c.xyz; q.y -= 0.6; float hd = length(q.xz) + wob * 0.9, w = c.w * 0.75 + max(q.y, 0.0) * 0.28, burnt = 0.55 + 0.45 * uBd.w;
    o.x = max(o.x, burnt * (1.0 - smoothstep(c.w * 0.8, c.w * 1.9 + 0.5, length(q) + wob * 0.8)));
    o.y = max(o.y, burnt * (1.0 - smoothstep(w * 0.4, w * 1.4, hd)) * smoothstep(-0.4, 0.5, q.y) * (1.0 - smoothstep(c.w, c.w * 1.5 + 3.4 * uBd.w + 0.6, q.y)));
  }
  return o;
}
/** Soot above door and window heads, one bay in every few, on each storey. */
float bd_heads(vec2 c, float seed, float damage){
  float s = 0.0, bay = floor(c.x / 2.7), x = c.x / 2.7 - bay - 0.5;
  for (int i = 0; i < 2; i++) {
    float fl = floor((c.y - 2.0) / 3.0) - float(i); if (fl < 0.0) break;
    float r = bd_h2(vec2(bay + seed * 531.0, fl * 7.0 + 3.0)), on = smoothstep(r + 0.12, r + 0.34, damage * 1.05);
    float y = c.y - 2.05 - fl * 3.0, n = bd_n2(vec2(c.x * 2.3, c.y * 0.9 + r * 40.0)) - 0.5;
    s = max(s, on * (1.0 - smoothstep(0.16, 0.42, abs(x + (r - 0.5) * 0.2) + n * 0.16 - y * 0.03)) * smoothstep(-0.12, 0.55, y + n * 0.5) * (1.0 - smoothstep(0.5, 2.6, y + n)));
  }
  return s;
}
float bd_facet(vec2 p){                                  // unsmoothed noise: its contours run in straight, kinked lines
  vec2 i = floor(p), f = fract(p);
  return mix(mix(bd_h2(i), bd_h2(i + vec2(1.0, 0.0)), f.x), mix(bd_h2(i + vec2(0.0, 1.0)), bd_h2(i + vec2(1.0, 1.0)), f.x), f.y);
}
float bd_crackf(vec2 c){ return bd_facet(c * vec2(0.9, 0.7)) * 0.72 + bd_facet(c * 3.7 + 19.0) * 0.2 + bd_facet(c * 11.0 + 5.0) * 0.08; }
/** Hairline crack: a noise contour of even width, kept to patches and thinning out at its ends. */
float bd_crack(vec2 c, float amt, vec2 f, float seed){
  float k = smoothstep(0.60 - amt * 0.42, 0.82 - amt * 0.40, bd_n2(c * 0.41 + seed * 17.0)); if (k <= 0.0) return 0.0;
  c += seed * 61.0; float n = bd_crackf(c), px = max(f.x, f.y), w = 0.0015 + 0.0055 * k * amt;
  vec2 g = vec2(bd_crackf(c + vec2(0.01, 0.0)) - n, bd_crackf(c + vec2(0.0, 0.01)) - n) * 100.0;
  float d = abs(n - 0.5) / max(length(g), 0.12);
  return (1.0 - smoothstep(w, w + max(px, 0.002), d)) * k * min(1.0, (w * 2.0 + 0.003) / max(px, 0.001));
}
/** Stretcher-bond brickwork. wall = 1 on upright faces, where weep holes and the damp course go. */
BdSurf bd_brick(vec3 col, vec2 c, vec2 f, float seed, float damage, float wall){
  vec2 q = c + BD_BOFF; float v = q.y / BD_BRICK.y, row = floor(v), x = q.x / BD_BRICK.x + 0.5 * mod(row, 2.0), cl = floor(x);
  vec2 fb = f / BD_BRICK;
  float bed = bd_stripe(v + 0.058, 0.116, fb.y), perp = bd_stripe(x + 0.021, 0.0417, fb.x), m = 1.0 - (1.0 - bed) * (1.0 - perp);
  float r = bd_h2(vec2(cl, row) + floor(seed * 401.0)), r2 = bd_h2(vec2(row, cl) + 71.0), near = bd_fade(0.17, f), fine = bd_fade(0.012, f);
  float blend = floor(seed * 7.0) / 6.0;                                             // some houses are even, some are a mixed run
  vec3 br = col * (1.0 + (r - 0.5) * mix(0.34, 0.72, blend) * near);
  br = mix(br, col * vec3(0.46, 0.44, 0.52), step(0.93 - blend * 0.08, r2) * 0.75 * near);     // over-burnt headers
  br = mix(br, col * vec3(1.35, 1.12, 0.92), step(r2, 0.12) * 0.55 * near);
  float pit = bd_n2(c * 95.0); br *= 1.0 + (pit - 0.5) * 0.42 * fine + (bd_n2(c * vec2(21.0, 44.0)) - 0.5) * 0.22 * bd_fade(0.03, f);
  float patchy = smoothstep(0.6, 0.72, bd_n2(c * 0.33 + seed * 23.0));                // repointed areas
  vec3 mo = mix(vec3(0.40, 0.36, 0.29), vec3(0.31, 0.30, 0.285), step(0.5, bd_h1(seed * 733.0 + 2.0)));
  mo = mix(mo, mo * 1.32, patchy) * (0.9 + 0.2 * bd_n2(c * 60.0) * fine);
  float hm = 1.0 - (1.0 - bd_stripe(v + 0.058, 0.116, fb.y + 0.07)) * (1.0 - bd_stripe(x + 0.021, 0.0417, fb.x + 0.025));
  float hgt = (1.0 - hm) * 0.007 + (r - 0.5) * 0.0025 * near * (1.0 - hm) + pit * 0.0012 * fine * (1.0 - hm);
  if (wall > 0.5) {
    if (row == 3.0) mo = mix(mo, vec3(0.035), bed * 0.85 * near);         // damp-proof course
    if (row == 4.0 && mod(cl, 5.0) < 0.5) { float wp = perp * near * step(0.12, fract(v)); mo = mix(mo, vec3(0.012), wp); hgt -= wp * 0.006; }
    float salt = smoothstep(0.62, 0.85, bd_fbm(c * vec2(0.8, 1.3) + seed * 91.0)) * (1.0 - smoothstep(0.4, 2.2, c.y)); br = mix(br, vec3(0.42, 0.40, 0.37), salt * 0.45);
    vec2 bc = (vec2(cl - 0.5 * mod(row, 2.0), row) + 0.5) * BD_BRICK;                  // whole bricks only, so a mend has a toothed edge
    vec2 mend = bd_panel(bc, vec2(3.3, 1.9), 0.13, floor(seed * 613.0) + 5.0, fb * 0.02);
    br = mix(br, br * (mend.y < 0.5 ? vec3(1.24, 1.06, 0.96) : vec3(0.70, 0.74, 0.82)), mend.x * 0.6 * bd_fade(0.8, f)); mo = mix(mo, mo * 1.18, mend.x * bd_fade(0.8, f));
    br = mix(br, vec3(0.36, 0.33, 0.28), step(abs(r2 - 0.505), 0.005) * 0.6 * near);   // the odd salvaged cream brick
    float wet = smoothstep(0.4, 0.9, bd_h1(seed * 881.0 + 9.0)), tl = 0.32 + 0.55 * bd_n2(vec2(c.x * 0.8 + seed * 57.0, 3.0));   // rising damp and the crust it leaves
    br *= 1.0 - 0.26 * wet * (1.0 - smoothstep(tl - 0.16, tl + 0.04, c.y));
    float crust = (1.0 - smoothstep(0.02, 0.11 + f.y, abs(c.y - tl - 0.03))) * smoothstep(0.35, 0.7, bd_n2(c * vec2(5.0, 9.0) + 31.0)) * bd_fade(0.3, f); br = mix(br, vec3(0.44, 0.42, 0.39), crust * wet * 0.5);
    mo = mix(mo, vec3(0.085, 0.105, 0.045), 0.55 * wet * (1.0 - smoothstep(0.05, 0.45, c.y)) * near);     // moss in the lowest joints
  }
  vec3 a = mix(br, mo, m);
  if (damage > 0.02) {                                                              // cracks climb the joints like a staircase
    vec2 bc = (vec2(cl - 0.5 * mod(row, 2.0), row) + 0.5) * BD_BRICK;
    float n = bd_n2(bc * vec2(0.75, 0.55) + seed * 77.0) * 0.8 + bd_n2(bc * 2.6 + 5.0) * 0.2, wd = 0.008 + damage * 0.018;
    float ck = (1.0 - smoothstep(wd * 0.8, wd, abs(n - 0.5))) * m * bd_fade(0.05, f) * smoothstep(0.05, 0.3, damage);
    a = mix(a, vec3(0.012), ck * 0.95); hgt -= ck * 0.012;
    float gone = step(1.0 - damage * 0.13, bd_h2(vec2(cl, row) + 191.0)) * (1.0 - m) * near;    // spalled faces
    a = mix(a, col * vec3(1.25, 0.95, 0.8) * (0.55 + 0.6 * bd_n2(c * 38.0)), gone * 0.8); hgt -= gone * 0.009;
  }
  return BdSurf(a, mix(0.86, 0.95, m), 0.0, vec3(0.0), hgt);
}
`;

const GLASS = `
/** cn = position from the pane centre, id = one random number per pane. */
BdSurf bd_glass(vec3 vcol, vec2 cn, float id, vec3 lp, vec2 f, float damage, float night, float time){
  float a = bd_h1(id * 917.0 + 1.0), b = bd_h1(id * 617.0 + 2.0), k = bd_h1(id * 389.0 + 3.0), sty = bd_h1(id * 241.0 + 4.0);
  // by day: dark glass holding a band of sky, blinds part way down behind some of it
  float sky = smoothstep(-0.9, 1.1, cn.y + (bd_n2(vec2(lp.x + lp.z, lp.y) * 0.8 + id * 30.0) - 0.5) * 0.9);
  vec3 tint = mix(vec3(1.0), vcol / max(bd_lum(vcol), 0.02), 0.35);
  vec3 al = mix(vec3(0.012, 0.016, 0.019), vec3(0.055, 0.085, 0.115), sky) * tint;
  float sheet = (1.0 - smoothstep(0.05, 0.08, abs(fract((cn.x + cn.y * 0.45) * 0.42 + a) - 0.5))); al += vec3(0.02, 0.026, 0.032) * sheet;
  float drop = mix(-0.5, 0.75, bd_h1(id * 151.0 + 5.0)), cloth = step(0.5, sty) * smoothstep(-f.y, f.y, cn.y - drop - 0.004);
  float slat = mix(0.5, abs(fract(cn.y / 0.05) - 0.5) * 2.0, bd_fade(0.03, f));
  vec3 fab = mix(vec3(0.30, 0.285, 0.25), vec3(0.20, 0.23, 0.25), step(0.8, sty));
  float hung = step(0.93, sty); fab = mix(fab, mix(vec3(0.27, 0.13, 0.10), vec3(0.12, 0.20, 0.24), k), hung);    // a bedsheet or beach towel for a curtain
  al = mix(al, fab * (0.42 + 0.3 * mix(slat, 0.5 + 0.5 * sin(cn.x * 34.0) * bd_fade(0.18, f), hung)), cloth * 0.8);
  float px = max(max(f.x, f.y), 0.002), note = bd_h1(id * 733.0 + 9.0);
  if (note < 0.10) { float tp = abs(abs(cn.x) * 0.72 - abs(cn.y)) * 0.81; al = mix(al, vec3(0.30, 0.275, 0.21), (1.0 - smoothstep(0.02, 0.022 + px, tp)) * min(1.0, 0.02 / px) * 0.7); }          // masking tape, against the blast
  else if (note > 0.93) { vec2 q = cn - vec2((k - 0.5) * 0.4, -0.12); float pg = bd_box(q, vec2(0.105, 0.148), f) * bd_fade(0.2, f); al = mix(al, mix(vec3(0.40, 0.39, 0.35), vec3(0.35, 0.16, 0.08), bd_box(q - vec2(0.0, 0.02), vec2(0.05, 0.045), f)), pg * 0.85); }     // a child's drawing stuck inside
  BdSurf s = BdSurf(al, 0.07, 0.0, vec3(0.0), 0.0);
  // broken: star-shaped holes on a loose grid so shopfronts fail pane by pane, with splinters left round the edge
  float t = clamp((damage - 0.06 - b * 0.5) / 0.32, 0.0, 1.0), hole = 0.0;
  if (damage > 0.06) {
    vec2 g = cn / 1.25 + 0.5, gi = floor(g), gc = fract(g) - 0.5;
    float hr = bd_h2(gi + id * 71.0); vec2 q = (gc - (vec2(hr, bd_h1(hr * 91.0)) - 0.5) * 0.3) * 1.25;
    float r = length(q), an = atan(q.y, q.x + 1e-5) / 6.2831853 + 0.5, sec = an * 11.0, i0 = floor(sec), fr = fract(sec);
    float h0 = bd_h1(i0 + hr * 57.0), h1 = bd_h1(mod(i0 + 1.0, 11.0) + hr * 57.0);
    float tip = mix(h0, h1, fr) - 0.55 * (1.0 - abs(fr * 2.0 - 1.0)) * bd_h1(i0 * 3.0 + hr * 19.0);
    float R = t * (0.58 + 0.42 * tip) * (0.72 + 0.38 * t);
    float e = max(max(f.x, f.y), 0.002);
    hole = (1.0 - smoothstep(-e, e, r - R)) * step(0.02, t);
    float star = smoothstep(0.0, 0.05, clamp((damage - 0.03 - b * 0.5) / 0.32, 0.0, 1.0));
    float ray = (1.0 - smoothstep(0.0, 0.004 + e, min(fr, 1.0 - fr) * r * 0.571)) * (1.0 - smoothstep(0.35, 0.75, r)) + (1.0 - smoothstep(0.0, 0.004 + e, abs(r - 0.26 - 0.05 * h0))) * 0.6;
    float edge = (1.0 - smoothstep(0.0, 0.03 + e, abs(r - R))) * step(0.02, t);
    s.albedo = mix(s.albedo, vec3(0.34, 0.39, 0.40), clamp(ray * 0.55 + edge * 0.7, 0.0, 1.0) * star * min(1.0, 0.012 / e));
    s.albedo = mix(s.albedo, vec3(0.09, 0.08, 0.07), damage * 0.45 * bd_n2(cn * 3.0 + id * 9.0));       // dust on what is left
    s.rough = mix(s.rough, 0.5, damage * 0.6);
    s.albedo = mix(s.albedo, vec3(0.006, 0.0055, 0.005) * (1.0 + 2.0 * cloth), hole); s.rough = mix(s.rough, 1.0, hole); s.height -= hole * 0.02 * bd_fade(0.05, f);
  }
  if (night > 0.001) {
    float on = smoothstep(a * 1.2, a * 1.2 + 0.08, night) * step(a, 0.45);               // a is uniform, so 45% of panes light, in turn
    on *= step(damage, 0.25 + 0.4 * bd_h1(id * 97.0 + 6.0));
    vec3 warm = mix(vec3(1.0, 0.46, 0.13), vec3(1.0, 0.70, 0.36), k);
    float room = 0.5 + 0.5 * smoothstep(-0.9, 0.7, cn.y - abs(cn.x - (k - 0.5) * 0.8) * 0.35);
    vec3 em = warm * room * mix(0.6, 1.3, bd_h1(id * 53.0 + 7.0)) * mix(1.0, 0.5 + 0.25 * slat, cloth);
    if (a < 0.06) {                                                                     // somebody left the television on
      float tk = time * 2.7 + id * 60.0, i = floor(tk), fl = mix(bd_h1(i), bd_h1(i + 1.0), smoothstep(0.75, 1.0, fract(tk)));
      em = mix(vec3(0.16, 0.32, 0.85), vec3(0.42, 0.62, 0.95), bd_h1(i + 31.0)) * (0.35 + 0.95 * fl) * (0.92 + 0.08 * sin(time * 47.0)) * (1.0 - smoothstep(0.1, 1.3, length(cn + vec2(0.0, 0.35))));
    }
    s.emissive = em * on * (1.0 - hole * 0.8); s.albedo *= 1.0 - 0.6 * on;
  }
  return s;
}
`;

const SURFACE = `
BdSurf bd_surface(int mat, vec3 vcol, vec2 uv, vec3 lp, vec3 ln, float seed, float damage, float night, float time, float viewDist){
  // a flat map of the face in metres: c.x along it, c.y up it (up the slope on a roof)
  vec3 dx = dFdx(lp), dy = dFdy(lp); vec2 ux = dFdx(uv), uy = dFdy(uv);
  float bend = length(dFdx(ln)) + length(dFdy(ln));
  vec3 n = ln / max(length(ln), 1e-5), tg = vec3(1.0, 0.0, 0.0), bt = vec3(0.0, 0.0, 1.0);
  float hz = length(n.xz); bool flatFace = hz < 0.03, wallFace = abs(n.y) < 0.35;
  if (!flatFace) {
    tg = vec3(n.z, 0.0, -n.x) / hz; if (abs(tg.x) > abs(tg.z) ? tg.x < 0.0 : tg.z < 0.0) tg = -tg;
    bt = cross(n, tg); if (bt.y < 0.0) bt = -bt;
  }
  vec2 c = vec2(dot(lp, tg), dot(lp, bt)), cx = vec2(dot(dx, tg), dot(dx, bt)), cy = vec2(dot(dy, tg), dot(dy, bt));
  vec2 f = abs(cx) + abs(cy);
  if (bend > 2e-4 && !flatFace) { c = uv; f = abs(ux) + abs(uy); cx = ux; cy = uy; }       // drums, tanks, columns: the kit's own wrap
  f = max(f, vec2(0.0005 + viewDist * 0.00035));
  float wall = wallFace ? 1.0 : 0.0, sh = floor(seed * 977.0);
  float big = bd_fbm(c * 0.45 + sh), fineK = bd_fade(0.02, f), midK = bd_fade(0.12, f);
  vec3 col = vcol;
  if (mat == 10 || mat == 11 || mat == 14 || mat == 17) { float t = bd_h1(sh + 21.0) - 0.5, u = bd_h1(sh + 22.0) - 0.5; col *= (1.0 + t * 0.17) * vec3(1.0 + u * 0.08, 1.0, 1.0 - u * 0.09); }      // no two houses in a street took the same paint
  else if (mat == 12 || mat == 13) { float t = bd_h1(sh + 23.0) - 0.5, u = bd_h1(sh + 24.0); col = mix(col, vec3(bd_lum(col)) * 1.08, u * 0.24) * (1.0 + t * 0.20); }                               // roofs fade at their own rate
  else if (mat == 16 || mat == 20) col *= 1.0 + (bd_h1(sh + 25.0) - 0.5) * 0.14;
  vec3 al = col; float rough = 0.85, metal = 0.0, hgt = 0.0; vec3 emi = vec3(0.0);
  float grime = 1.0, sootK = 1.0, chipK = 1.0;

  if (mat == 15) {
    // Which pane is this? Where the kit's uv is centred on the pane, position minus uv is the same all over it.
    float su = (ux.x * cx.x + uy.x * cy.x) < 0.0 ? -1.0 : 1.0; vec2 ctr = c - vec2(uv.x * su, uv.y), cn = vec2(uv.x * su, uv.y);
    if (dot(ctr, ctr) < 0.0004) { vec2 g = vec2(1.9, 2.8), gi = floor(c / g); ctr = (gi + 0.5) * g; cn = c - ctr; }
    float side = floor(dot(lp, n) * 0.5 + 0.263) + dot(floor(n * 2.0 + 0.5), vec3(3.0, 11.0, 29.0));
    float id = bd_h3(vec3(floor(ctr * 8.0 + 0.37), side) + sh);
    BdSurf g = bd_glass(vcol, cn, id, lp, f, max(damage, uBd.w * 0.9), night, time);
    if (uBd.w > 0.0) { g.albedo = mix(g.albedo, vec3(0.008), 0.8 * uBd.w); g.emissive *= 1.0 - uBd.w; }
    if (damage > 0.02) { vec2 so = bd_scorch(lp, seed, damage); g.albedo *= 1.0 - 0.7 * max(so.x, so.y); g.rough = mix(g.rough, 0.9, max(so.x, so.y) * 0.8); }
    return g;
  }
  if (mat == 10) {
    BdSurf b = bd_brick(col, c, f, seed, damage, wall); al = b.albedo; rough = b.rough; hgt = b.height; chipK = 0.0;
  } else if (mat == 11) {                                                             // 180 mm lapped boards, shadow under each lip
    float v = c.y / 0.18, row = floor(v), r = bd_h2(vec2(row, sh)), fv = f.y / 0.18, lip = bd_stripe(v + 0.085, 0.085, fv);
    float joint = bd_stripe(c.x / 4.2 + r, 0.0011, f.x / 4.2) * midK;
    al = col * (1.0 + (r - 0.5) * 0.12 * midK);
    float bid = bd_h2(vec2(floor(c.x / 4.2 + r) + 17.0, row + sh)); al = mix(al, bid > 0.985 ? vec3(0.33, 0.25, 0.21) : col * 1.13, step(0.955, bid) * 0.7 * midK * wall);      // a board replaced: primed pink, or painted from a newer tin
    float low = wall * (1.0 - smoothstep(0.3, 1.5, lp.y)), tired = bd_h1(sh + 31.0) * 0.035 + low * 0.05;
    float grain = bd_n2(vec2(c.x * 3.0, c.y * 85.0) + row * 13.0); al *= 1.0 + (grain - 0.5) * 0.13 * fineK;
    float peel = smoothstep(0.80 - tired - damage * 0.34, 0.85 - tired - damage * 0.28, bd_n2(vec2(c.x * 2.1, c.y * 7.0) + sh) * 0.6 + bd_n2(vec2(c.x * 9.0, c.y * 26.0)) * 0.4) * midK;
    al = mix(al, vec3(0.20, 0.175, 0.145) * (0.7 + 0.6 * grain), peel);
    vec2 nq = vec2((fract(c.x / 0.6) - 0.5) * 0.6, (fract(v) - 0.30) * 0.18); float nk = step(0.55, bd_h2(vec2(floor(c.x / 0.6), row + 90.0))) * bd_fade(0.03, f) * wall;      // nails weeping rust
    al = mix(al, vec3(0.21, 0.085, 0.035), nk * (1.0 - smoothstep(0.004, 0.012, abs(nq.x))) * smoothstep(-0.055, -0.005, nq.y) * (1.0 - smoothstep(0.003, 0.008, nq.y)) * 0.55);
    al *= (1.0 - 0.72 * lip) * (1.0 - 0.8 * joint) * (0.93 + 0.1 * mix(0.5, fract(v), midK));
    hgt = (1.0 - fract(v)) * 0.014 * (1.0 - bd_stripe(v + 0.085, 0.085, fv + 0.05)) * midK - joint * 0.004 - peel * 0.0007 + grain * 0.0006 * fineK; rough = mix(0.62, 0.9, peel);
  } else if (mat == 12) {                                                             // 76 mm corrugations, sheets lapped, screws on the battens
    float x = c.x / 0.076, ribK = bd_fade(0.055, f), w = cos(x * 6.2831853);
    float sheetN = floor(c.x / 0.762), r = bd_h2(vec2(sheetN, sh + 3.0)), lap = bd_stripe(c.x / 0.762 + 0.004, 0.008, f.x / 0.762);
    al = col * (1.0 + (r - 0.5) * 0.14) * (1.0 + 0.20 * w * ribK);
    float zinc = 1.0 - smoothstep(0.06, 0.2, max(max(col.r, col.g), col.b) - min(min(col.r, col.g), col.b));
    float spang = bd_n2(c * 42.0 + sheetN * 7.0); al *= 1.0 + (spang - 0.5) * 0.2 * zinc * fineK;
    vec2 sc = vec2(fract(x / 3.0) - 0.5, (fract(c.y / 0.9) - 0.5) * 0.9) * vec2(0.228, 1.0);
    float scr = (1.0 - smoothstep(0.006, 0.010, length(sc))) * fineK;
    float age = bd_h1(sh + 4.0), rn = bd_fbm(vec2(c.x * 1.6, c.y * 0.55) + sh) + 0.10 * bd_stripe(c.y / 3.6, 0.10, f.y / 3.6 + 0.12);
    float rust = smoothstep(0.80 - age * 0.18 - damage * 0.16, 0.92 - age * 0.12 - damage * 0.12, rn + (bd_n2(c * 17.0) - 0.5) * 0.16);
    al = mix(al, mix(vec3(0.17, 0.055, 0.02), vec3(0.27, 0.115, 0.045), bd_n2(c * 6.0)), rust * 0.9);
    float odd = bd_h2(vec2(sheetN + 5.0, sh + 41.0)); al = mix(al, odd > 0.985 ? vec3(0.42, 0.43, 0.43) * (1.0 + 0.2 * w * ribK) : al * (odd > 0.965 ? 0.76 : 1.2), step(0.945, odd) * 0.6 * bd_fade(0.6, f));    // one sheet from another job
    vec2 pt = bd_panel(c, vec2(4.6, 3.4), 0.09, sh + 43.0, f); al = mix(al, vec3(0.36, 0.365, 0.36) * (0.86 + 0.28 * pt.y) * (1.0 + 0.2 * w * ribK), pt.x * 0.45);                                              // a patch screwed over a leak
    float dr = bd_h2(vec2(floor(x / 3.0), floor(c.y / 0.9) + sh)), run = 0.10 + 0.24 * dr;                                                                                                                                         // rust running down from the screws
    al = mix(al, vec3(0.20, 0.075, 0.03), step(0.5 - 0.3 * age, dr) * (1.0 - smoothstep(0.004, 0.013, abs(sc.x))) * smoothstep(-run, -0.01, sc.y) * (1.0 - smoothstep(0.0, 0.006, sc.y)) * bd_fade(0.035, f) * (0.25 + 0.4 * age));
    al *= (1.0 - 0.55 * lap) * (1.0 - 0.6 * scr);
    metal = mix(0.28, 0.6, zinc) * (1.0 - rust); rough = mix(0.44, 0.9, rust); hgt = (w * 0.0075 + scr * 0.004) * ribK + lap * 0.002 * ribK;
    if (damage > 0.1) hgt += (bd_n2(c * 1.7 + sh) - 0.5) * 0.10 * smoothstep(0.1, 0.8, damage);           // buckled sheets
    chipK = 0.35;
  } else if (mat == 13) {                                                             // 300 x 340 mm roll tiles
    vec2 q = c / vec2(0.30, 0.34); float row = floor(q.y), cl = floor(q.x), r = bd_h2(vec2(cl, row) + sh), tk = bd_fade(0.24, f);
    float lip = bd_stripe(q.y + 0.08, 0.08, f.y / 0.34), wv = cos(q.x * 12.5663706), jt = bd_stripe(q.x + 0.018, 0.036, f.x / 0.30);
    float ribK = bd_fade(0.11, f);
    al = col * (1.0 + (r - 0.5) * 0.36 * tk) * (1.0 + 0.27 * wv * ribK); al = mix(al, col * vec3(0.6, 0.58, 0.6), step(0.94, r) * 0.6 * tk);
    vec2 nt = bd_panel((vec2(cl, row) + 0.5) * vec2(0.30, 0.34), vec2(3.0, 2.8), 0.16, sh + 47.0, vec2(0.0)); al = mix(al, col * (nt.y < 0.6 ? vec3(1.34, 1.24, 1.16) : vec3(0.74, 0.76, 0.8)), nt.x * 0.55 * bd_fade(0.9, f));   // tiles replaced after a hailstorm, never quite the colour
    float moss = smoothstep(0.52, 0.72, bd_n2(c * 0.7 + sh + 9.0)) * smoothstep(0.35, 0.95, 1.0 - fract(q.y)) * smoothstep(0.4, 0.7, bd_n2(c * 11.0 + 3.0)) * step(0.45, bd_h1(sh + 48.0)); al = mix(al, vec3(0.075, 0.095, 0.04), moss * 0.45 * midK);   // moss under the laps
    float lich = smoothstep(0.60, 0.78, bd_fbm(c * 1.3 + sh)) * smoothstep(0.35, 0.65, bd_n2(c * 19.0)); al = mix(al, vec3(0.20, 0.20, 0.15), lich * 0.5 * midK);
    al *= (1.0 - 0.52 * lip) * (1.0 - 0.45 * jt) * (1.0 + (bd_n2(c * 70.0) - 0.5) * 0.18 * fineK);
    hgt = ((1.0 - fract(q.y)) * 0.022 * (1.0 - bd_stripe(q.y + 0.10, 0.10, f.y / 0.34 + 0.05)) + (r - 0.5) * 0.004) * tk + wv * 0.012 * ribK - jt * 0.004 * ribK;
    if (damage > 0.08) { float slip = step(1.0 - damage * 0.34 * smoothstep(0.35, 0.8, bd_n2(c * 0.55 + sh)), bd_h2(vec2(row, cl) + sh + 9.0)) * tk; al = mix(al, vec3(0.03, 0.024, 0.018), slip * 0.9 * (1.0 - lip)); hgt -= slip * 0.03; }   // slipped tiles, sarking behind
    rough = 0.78; chipK = 0.3;
  } else if (mat == 14) {                                                             // off-form concrete
    vec2 pn = vec2(2.4, 1.2), q = c / pn; float seam = (1.0 - (1.0 - bd_stripe(q.x + 0.0018, 0.0036, f.x / pn.x)) * (1.0 - bd_stripe(q.y + 0.0036, 0.0072, f.y / pn.y))) * wall;
    float pr = bd_h2(floor(q) + sh); al = col * (0.86 + 0.3 * big) * (1.0 + (pr - 0.5) * 0.12 * wall);
    vec2 th = abs(abs(fract(q) - 0.5) - vec2(0.25, 0.25)) * pn; float tie = (1.0 - smoothstep(0.014, 0.014 + max(f.x, 0.004), length(th))) * wall * midK;
    float bug = smoothstep(0.87, 0.93, bd_n2(c * 48.0)) * fineK, ag = bd_n2(c * 80.0);
    al *= (1.0 - 0.4 * seam) * (1.0 - 0.6 * tie) * (1.0 - 0.45 * bug) * (1.0 + (ag - 0.5) * 0.16 * fineK); 
    vec2 wq = vec2(abs(abs(fract(q.x) - 0.5) - 0.25) * pn.x, (0.5 - fract(q.y * 2.0)) * 0.6); float weep = step(0.72, bd_h2(floor(q * 2.0) + sh + 51.0)) * step(0.0, wq.y) * (1.0 - smoothstep(0.004, 0.022, wq.x)) * (1.0 - smoothstep(0.04, 0.27, wq.y)) * bd_fade(0.05, f) * wall; al = mix(al, vec3(0.24, 0.12, 0.06), weep * 0.4);   // ties rusting inside
    vec2 bf = bd_panel(vec2(c.x + sh, c.y - 0.1), vec2(5.6, 2.3), 0.17, sh + 53.0, f); al = mix(al, vec3(bd_lum(col)) * mix(vec3(1.18, 1.16, 1.1), vec3(0.80, 0.83, 0.85), step(0.5, bf.y)), bf.x * wall * step(c.y, 2.4) * 0.55);   // tags rolled over in whatever grey the council had
    hgt = -seam * 0.004 * midK - tie * 0.008 - bug * 0.002 + ag * 0.0008 * fineK; rough = 0.9;
  } else if (mat == 16) {                                                             // 140 mm boards, centred on the piece so posts stay whole
    vec2 fu = max(abs(ux) + abs(uy), vec2(0.0005 + viewDist * 0.00035)); float x = uv.x / 0.14 + 0.5, bd = floor(x), r = bd_h2(vec2(bd, sh + 1.0));
    float gap = bd_stripe(x + 0.02, 0.04, fu.x / 0.14) * mix(1.0, smoothstep(0.06, 0.09, abs(uv.y)), wall), g0 = bd_n2(vec2(uv.x * 38.0 + r * 50.0 + bd_n2(uv * vec2(3.0, 1.1)) * 3.0, uv.y * 1.7)), g1 = bd_n2(vec2(uv.x * 160.0, uv.y * 6.0));
    float gk = bd_fade(0.03, fu); al = col * (1.0 + (r - 0.5) * 0.24 * bd_fade(0.14, fu)) * (1.0 + (g0 - 0.5) * 0.5 * gk + (g1 - 0.5) * 0.22 * bd_fade(0.008, fu)) * (1.0 - 0.7 * gap);
    al = mix(al, vec3(bd_lum(al)) * vec3(1.12, 1.07, 1.0), 0.22 + 0.3 * big); hgt = -gap * 0.005 * bd_fade(0.05, fu) + g0 * 0.0012 * gk; rough = 0.82; chipK = 0.4;
  } else if (mat == 17) {                                                             // trowelled render over brick
    float tw = bd_n2(c * vec2(5.0, 7.0) + sh), gr = bd_n2(c * 130.0); al = col * (0.92 + 0.16 * big) * (1.0 + (tw - 0.5) * 0.08 * midK + (gr - 0.5) * 0.12 * bd_fade(0.01, f));

    vec2 pr = bd_panel(vec2(c.x + sh, c.y), vec2(3.7, 2.6), 0.15, sh + 57.0, f); al = mix(al, col * (pr.y < 0.5 ? vec3(1.10, 1.09, 1.07) : vec3(0.86, 0.87, 0.90)), pr.x * wall * 0.6);   // filled and never painted to match
    if (max(f.x, f.y) < 0.02) al *= 1.0 - 0.38 * bd_crack(c + 7.0, 0.10, f, seed) * wall;             // hairlines
    hgt = tw * 0.004 * midK + gr * 0.0008 * bd_fade(0.01, f); rough = 0.9;
  } else if (mat == 18) {                                                             // coursed bluestone, random lengths, rock faced
    float v = c.y / 0.29, row = floor(v), r0 = bd_h2(vec2(row, sh + 2.0)), len = mix(0.42, 0.74, r0), x = c.x / len + r0 * 9.0, cl = floor(x), sp = 0.32 + 0.36 * bd_h2(vec2(cl, row + 40.0)), fx = fract(x);
    float second = step(sp, fx), r = bd_h2(vec2(cl * 2.0 + second, row) + sh);
    float j = max(bd_stripe(x + 0.012, 0.024, f.x / len), step(0.42, r0) * (1.0 - smoothstep(0.006, 0.006 + max(f.x, 0.003), abs(fx - sp) * len))); float jb = bd_stripe(v + 0.024, 0.048, f.y / 0.29);
    float m = 1.0 - (1.0 - j) * (1.0 - jb), sk = bd_fade(0.22, f), rk = bd_fbm(c * 8.5 + r * 37.0), ves = smoothstep(0.80, 0.88, bd_n2(c * 75.0)) * fineK;
    vec3 st = col * (1.0 + (r - 0.5) * 0.52 * sk) * mix(vec3(1.0), vec3(0.97, 1.0, 1.04), r) * (1.0 + (rk - 0.5) * 0.45 * midK) * (1.0 - 0.45 * ves);
    al = mix(st, vec3(0.30, 0.285, 0.25), m * 0.8); float pill = min(min(fract(v), 1.0 - fract(v)) * 0.29, 0.045) / 0.045;
    hgt = (pill * 0.012 + rk * 0.022) * (1.0 - m) * midK - ves * 0.002; rough = 0.86;
  } else if (mat == 19) {                                                             // what the wall was hiding
    if (n.y > 0.6) { float x = c.x / 0.11, r = bd_h2(vec2(floor(x), floor(c.y / 1.9 + bd_h1(floor(x)) * 5.0)) + sh), gap = bd_stripe(x, 0.03, f.x / 0.11); al = mix(col, col * vec3(0.92, 0.66, 0.42), 0.6) * (1.0 + (r - 0.5) * 0.3 * bd_fade(0.11, f)) * (1.0 - 0.55 * gap); rough = 0.55; }
    else if (n.y > -0.6) { float pap = step(0.55, bd_h2(vec2(sh, floor(lp.y / 2.9)))), st = bd_stripe(c.x / 0.16, 0.5, f.x / 0.16); al = col * mix(vec3(1.0), mix(vec3(0.86, 0.95, 0.88), vec3(1.0, 0.9, 0.78), st), pap); al *= 0.93 + 0.12 * big; }
    al *= 1.0 - 0.6 * smoothstep(0.25, 0.9, damage) * (0.5 + big); sootK = 1.15; chipK = 0.5; grime = 0.0;
  } else if (mat == 20) {                                                             // painted steel
    float r = bd_n2(c * 6.0 + sh) * 0.65 + bd_n2(c * 31.0) * 0.35, ch = smoothstep(0.88 - damage * 0.34, 0.91 - damage * 0.32, r) * midK;
    al = col * (0.95 + 0.1 * big); al = mix(al, vec3(bd_lum(al)) * 1.15, 0.26 * smoothstep(0.4, 0.75, big) * bd_h1(sh + 61.0)); /* paint gone chalky in the sun */ al = mix(al, mix(vec3(0.16, 0.052, 0.02), vec3(0.24, 0.22, 0.20), step(0.6, bd_n2(c * 13.0))), ch); metal = mix(0.22, 0.35, ch); rough = mix(0.40, 0.8, ch); hgt = -ch * 0.0008; chipK = 0.2; grime = 0.6;
  } else if (mat == 21) {                                                             // signs glow a little after dark
    al = col * (0.97 + 0.06 * big); rough = 0.45; emi = col * night * 0.35 * step(damage, 0.3 + 0.4 * bd_h1(sh + 8.0)); chipK = 0.35; grime = 0.4; sootK = 0.8;
  } else if (mat == 22) {                                                             // broken brick, concrete and dust
    vec3 p = lp * vec3(6.4, 8.2, 6.4) * (bd_n3(lp * 1.9 + 60.0) > 0.52 ? 2.1 : 1.0), g = floor(p - 0.5), best = g; float d1 = 9.0, d2 = 9.0, k = bd_fade(0.12, f);
    for (int i = 0; i < 8; i++) {                                                       // lumps with flat-ish faces: nearest two of eight scattered points
      vec3 q = g + vec3(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1)); float h = bd_h3(q + sh);
      vec3 o = abs(p - q - 0.5 - (vec3(h, bd_h1(h * 631.0), bd_h1(h * 277.0)) - 0.5) * 0.95); float e = max(max(o.x, o.y), o.z) * 0.6 + (o.x + o.y + o.z) * 0.3 - h * 0.18;
      if (e < d1) { d2 = d1; d1 = e; best = q; } else if (e < d2) d2 = e;
    }
    float r = bd_h1(bd_h3(best + sh) * 457.0), ed = 1.0 - smoothstep(0.0, 0.16, d2 - d1);
    vec3 pc = r < 0.40 ? vec3(0.24, 0.085, 0.05) : r < 0.62 ? vec3(0.27, 0.26, 0.24) : r < 0.70 ? vec3(0.19, 0.12, 0.065) : col;
    pc *= 0.72 + 0.6 * bd_h1(r * 877.0); al = mix(col * 0.9, mix(col, pc, 0.68), k) * (1.0 - 0.5 * ed * k); al *= 1.0 + (bd_n3(lp * 34.0) - 0.5) * 0.35 * fineK;
    al = mix(al, vec3(0.31, 0.285, 0.245), clamp(n.y, 0.0, 1.0) * 0.45 * smoothstep(0.35, 0.65, bd_n3(lp * 2.2 + 3.0))); hgt = ((1.0 - ed) * 0.02 + r * 0.02) * k; rough = 0.95; chipK = 0.0; grime = 0.0; sootK = 0.4;
  }

  // weather: rain streaks, splash-back at the foot of the wall
  if (grime > 0.0) {
    float st = bd_n2(vec2(c.x * 4.7 + sh, c.y * 0.32)) * 0.6 + bd_n2(vec2(c.x * 15.0, c.y * 0.6 + sh)) * 0.4;
    al *= 1.0 - grime * (0.17 * smoothstep(0.45, 0.85, st) * wall + 0.12 * smoothstep(0.5, 0.8, big));
    float foot = wall * (1.0 - smoothstep(0.0, 0.35 + 0.5 * bd_n2(vec2(c.x * 1.9, sh)), lp.y)); al = mix(al, al * 0.55 + vec3(0.05, 0.034, 0.018), foot * 0.6 * grime);
  }

  // war
  if (damage > 0.02 || uBd.w > 0.02) {
    vec2 so = bd_scorch(lp, seed, damage); float bare = 0.0;
    if (mat == 17 || (mat == 14 && damage > 0.3)) {                                    // blown render shows the brick, blown concrete its aggregate
      float e = bd_fbm(c * 1.05 + sh * 1.7) + (bd_n2(c * 9.0) - 0.5) * 0.10 + so.x * 0.22, lim = 0.86 - 0.36 * damage;
      float ed = max(max(f.x, f.y) * 1.2, 0.006), ch = smoothstep(lim, lim + ed, e), rim = ch * (1.0 - smoothstep(lim, lim + 0.035 + ed, e)); bare = ch;
      if (ch > 0.0) {
        if (mat == 17) { BdSurf b = bd_brick(mix(vec3(0.27, 0.095, 0.055), vec3(0.34, 0.20, 0.12), bd_h1(sh + 6.0)), c, f, seed, damage, 0.0); al = mix(al, b.albedo, ch); hgt = mix(hgt + 0.016, b.height, ch); }
        else { float ag = bd_n2(c * 34.0); al = mix(al, al * (0.55 + 0.75 * mix(0.5, ag, fineK)), ch); hgt = mix(hgt + 0.012, ag * 0.008 * fineK, ch); }
        al *= 1.0 - 0.45 * rim;
      }
    }
    if (mat == 14 || mat == 17 || mat == 18 || mat == 19) { float ck = bd_crack(c, damage, f, seed) * (1.0 - bare * 0.85); al = mix(al, vec3(0.012), ck * 0.9); hgt -= ck * 0.004; }
    if (chipK > 0.0 || mat == 10) {                                                    // shrapnel and small-arms pocks
      vec2 g = c / 0.42, gi = floor(g); float r = bd_h2(gi + sh + 60.0), r2 = bd_h1(r * 713.0), pr = step(1.0 - damage * (0.25 + 0.55 * so.x), r);
      float R = mix(0.016, 0.055, r2 * r2), dd = length(fract(g) - 0.5 - (vec2(r2, bd_h1(r2 * 317.0)) - 0.5) * 0.6) * 0.42 + (bd_n2(c * 55.0) - 0.5) * 0.02, w = max(max(f.x, f.y), 0.004);
      float pk = pr * bd_fade(0.07, f), pit = pk * (1.0 - smoothstep(R - w, R + w, dd)); bool tin = mat == 12 || mat == 20;
      al = mix(al, tin ? vec3(0.015) : mix(al, vec3(0.42, 0.39, 0.34), 0.35) * 0.8, pit * 0.85); hgt -= pit * 0.010;
      al *= 1.0 - 0.3 * pk * (1.0 - smoothstep(R, R * 2.6, dd)) * (1.0 - pit);
    }
    float dust = damage * 0.30 * smoothstep(0.35, 0.8, bd_fbm(c * 0.8 + sh * 0.3)) * (0.6 + 0.4 * clamp(n.y, 0.0, 1.0)); al = mix(al, vec3(0.30, 0.275, 0.235), dust);
    float hd = wallFace ? bd_heads(c, seed, max(damage, uBd.w * 1.25)) : 0.0, lk = 0.72 + 0.56 * bd_n2(vec2(c.x * 7.0, c.y * 1.6 + sh));
    float soot = clamp(max(max(so.x * 0.86, so.y * 0.9), hd * 0.92) * lk * sootK, 0.0, 0.95);
    float gut = uBd.w * (mat == 19 ? 0.92 : (wallFace ? 0.38 : 0.62) * smoothstep(0.25, 0.75, big + 0.25 * clamp(lp.y / 6.0, 0.0, 1.0))); soot = max(soot, gut * mix(0.7, 1.0, lk - 0.4)); soot = clamp(soot, 0.0, 0.95);  // burnt right through
    al = mix(al, al * 0.12 + vec3(0.006, 0.0055, 0.005), soot); rough = mix(rough, 0.97, soot); metal *= 1.0 - soot; emi *= 1.0 - soot;
  }
  return BdSurf(clamp(al, vec3(0.0), vec3(0.95)), clamp(rough, 0.05, 1.0), metal, emi, hgt);
}
`;

export const BUILDING_GLSL: string = NOISE + SOLID + SKINS + GLASS + SURFACE;
