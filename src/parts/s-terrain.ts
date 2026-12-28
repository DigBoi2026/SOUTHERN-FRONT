// Terrain surface: nine ground types, three overlays, one small set of shared noise lookups.
// Every pattern knows the size of the pixel it lands on, so detail resolves to its own average colour instead of shimmering.

/** The shared noise on its own, for other ground shaders (craters, scorch) that must match the terrain. */
export const TERRAIN_NOISE: string = /* glsl */ `
vec4 tr_hash4(vec2 p) {
  vec4 q = fract(p.xyxy * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  q += dot(q, q.wzxy + 33.33);
  return fract((q.xxyz + q.yzzw) * q.zywx);
}
// Four unrelated smooth noises from one lookup. Triangular lattice: three hashes, and no square grid to notice.
vec4 tr_noise(vec2 p) {
  vec2 i = floor(p + (p.x + p.y) * 0.366025404);
  vec2 d0 = p - i + (i.x + i.y) * 0.211324865;
  vec2 o = d0.x > d0.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec2 d1 = d0 - o + 0.211324865;
  vec2 d2 = d0 - 0.577350269;
  vec3 w = max(0.5 - vec3(dot(d0, d0), dot(d1, d1), dot(d2, d2)), vec3(0.0));
  w = w * w;
  return (tr_hash4(i) * w.x + tr_hash4(i + o) * w.y + tr_hash4(i + 1.0) * w.z) / (w.x + w.y + w.z);
}
// Pebbles, plates and crazing: x = distance to the cell border, y = random per cell. Costs about two lookups.
vec2 tr_cell(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  float d1 = 9.0;
  float d2 = 9.0;
  float id = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec4 h = tr_hash4(i + g);
      vec2 r = g + 0.03 + 0.94 * h.xy - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = h.z; } else if (d < d2) { d2 = d; }
    }
  }
  return vec2(sqrt(d2) - sqrt(d1), id);
}
vec2 tr_rot(vec2 p, float c, float s) { return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
// 1 while a pattern of this frequency (cycles per metre) is resolved by the pixel, 0 once it is not.
float tr_seen(float px, float freq) { return 1.0 - smoothstep(0.22, 0.75, px * freq); }
`;
/** Wind over open ground, shared by the ground, the grass, the native plants and the trees so that one gust moves all of them together.
 * Needs `uniform sampler2D uCloud; uniform vec2 uWind; uniform float uTime;` declared before it. gu_gust: 0 still .. 1 in the middle of a gust.
 * Two gust fields take turns, each drifting downwind for its own 18 seconds, so the pattern never tears when the wind goes round. */
export const GUST_GLSL: string = /* glsl */ `
float gu_gust(vec2 p) {
  float v = length(uWind);
  vec2 d = uWind / max(v, 0.0001);
  vec2 across = vec2(-d.y, d.x) * 16.0;
  float sum = 0.0;
  // Some country is more sheltered than other country, which also hides that the cloud picture repeats.
  float lee = (texture2D(uCloud, p * 0.0009 + 0.13).x - 0.5) * 0.16;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float c = uTime / 18.0 + 0.5 * fi;
    float k = fract(c);
    float n = floor(c);
    vec2 q = p - d * (k - 0.5) * 150.0;
    vec2 o = vec2(fract(n * 0.618 + 0.37 * fi), fract(n * 0.414 + 0.71 * fi));
    float g = 0.5 * (texture2D(uCloud, (q + across) * 0.0034 + o).x + texture2D(uCloud, (q - across) * 0.0034 + o).x);
    sum += (1.0 - abs(2.0 * k - 1.0)) * smoothstep(0.50, 0.67, g + lee);
  }
  return sum * smoothstep(0.02, 0.20, v);
}
// Where each kind of native grass has taken hold. x: below 0.44 wallaby grass, above 0.60 kangaroo grass. y: how tall and lush.
vec2 gu_patch(vec2 p) {
  float b = texture2D(uCloud, p * 0.0009 + 0.57).x;
  return vec2(texture2D(uCloud, p * 0.0047 + 0.31 + b * 0.8).x, texture2D(uCloud, p * 0.0121 + 0.77 - b * 1.3).x);
}
`;
export const TERRAIN_GLSL: string = TERRAIN_NOISE + '\nuniform vec2 uWind;\n' + GUST_GLSL + /* glsl */ `
struct TrSurf { vec3 albedo; float rough; float height; };
struct TrMix { vec3 col; float rough; float height; float sum; };
// Alternating bands, one pair per unit of u. fw = pixel width in u.
float tr_bands(float u, float fw) {
  float t = abs(fract(u) - 0.5) * 2.0;
  float k = max(0.05, fw);
  return mix(0.5, smoothstep(0.5 - k, 0.5 + k, t), 1.0 - smoothstep(0.35, 1.0, fw));
}
// Thin line of half width hw at every whole u. Keeps its average darkness when thinner than a pixel.
float tr_line(float u, float hw, float fw) {
  float d = abs(fract(u - 0.5) - 0.5);
  float w = max(fw, 0.0001);
  float c = clamp((hw - d) / w + 0.5, 0.0, 1.0) * min(1.0, 2.0 * hw / w);
  return mix(c, min(1.0, 2.0 * hw), smoothstep(0.35, 0.9, fw));
}
// Long gentle windward face, short lee face.
float tr_ripple(float u) {
  float t = fract(u);
  return smoothstep(0.0, 0.72, t) * (1.0 - smoothstep(0.72, 1.0, t));
}
// Height-aware and order-independent: the layer standing proud wins where weights are close.
void tr_lay(inout TrMix m, float w, vec3 col, float rough, float height, float stand, float sharp) {
  float k = w * exp2(w * 3.0 + clamp(stand, 0.0, 1.0) * sharp);
  m.col += col * k;
  m.rough += rough * k;
  m.height += height * k;
  m.sum += k;
}

TrSurf tr_surface(vec3 wp, vec3 n, vec4 a, vec4 b, vec4 c, float viewDist, float dryness) {
  vec2 p = wp.xz;
  vec2 dx = dFdx(p);
  vec2 dy = dFdy(p);
  float lx = length(dx);
  float ly = length(dy);
  // Pixel size on the ground, leaning towards the long side at grazing angles.
  float px = max(mix(min(lx, ly), max(lx, ly), 0.4), viewDist * 0.0004);
  vec2 foot = abs(dx) + abs(dy);

  // Shared noise, coarse to fine, each octave turned so no grid lines up with another.
  vec4 n0 = tr_noise(tr_rot(p, 0.8, 0.6) * 0.0083 + 17.3);
  vec4 n1 = tr_noise(tr_rot(p, 0.28, 0.96) * 0.037 + n0.xy * 1.3 + 5.1);
  vec4 n2 = tr_noise(tr_rot(p, 0.96, -0.28) * 0.19 + n1.zw * 1.1 + 31.7);
  vec4 n3 = vec4(0.5);
  vec4 n4 = vec4(0.5);
  vec4 n5 = vec4(0.5);
  float s3 = tr_seen(px, 0.9);
  float s4 = tr_seen(px, 4.3) * (1.0 - smoothstep(260.0, 420.0, viewDist));
  float s5 = tr_seen(px, 19.0) * (1.0 - smoothstep(70.0, 130.0, viewDist));
  if (s3 > 0.0) { n3 = mix(vec4(0.5), tr_noise(tr_rot(p, 0.6, 0.8) * 0.9 + n2.xy * 0.8), s3); }
  if (s4 > 0.0) { n4 = mix(vec4(0.5), tr_noise(tr_rot(p, 0.936, 0.352) * 4.3 + n3.zw * 0.6), s4); }
  if (s5 > 0.0) { n5 = mix(vec4(0.5), tr_noise(tr_rot(p, 0.352, -0.936) * 19.0), s5); }

  float wGrass = a.x;
  float wDirt = a.y;
  float total = dot(a, vec4(1.0)) + dot(b, vec4(1.0)) + c.x;
  wGrass += max(0.0, 0.05 - total);
  // Steep banks shed their grass and show the earth.
  float steep = (1.0 - smoothstep(0.74, 0.90, n.y + (n2.z - 0.5) * 0.12)) * wGrass * 0.8;
  wGrass -= steep;
  wDirt += steep;
  float inv = 1.0 / max(total, 0.05);
  float red = clamp(b.z * inv * 1.6, 0.0, 1.0);
  float sharp = mix(2.5, 6.5, s3);

  TrMix m = TrMix(vec3(0.0), 0.0, 0.0, 0.0);

  // Bare earth is wanted by several layers, so mix it once.
  float grit = n4.x * 0.6 + n5.x * 0.4;
  vec3 earth = mix(vec3(0.200, 0.125, 0.066), vec3(0.345, 0.238, 0.138), clamp(n1.x * 0.6 + n2.x * 0.55 - 0.08, 0.0, 1.0));
  earth = mix(earth, mix(vec3(0.225, 0.070, 0.030), vec3(0.400, 0.150, 0.068), n2.x), red);

  // Blades and stalks: one stretched noise, shared by grass and wheat.
  float blade = 0.5;
  float sb = tr_seen(px, 13.0);
  if (sb > 0.0 && wGrass + b.y + c.x > 0.004) {
    blade = mix(0.5, tr_noise(vec2(p.x * 14.0 + n3.x * 5.0, p.y * 4.8 + n3.y * 3.0)).x, sb);
  }

  // A gust lays the blades over and shows their pale undersides: soft light bands that roll downwind.
  vec3 sway = vec3(1.0);
  if (wGrass + b.y > 0.004) { sway = vec3(0.975, 0.977, 0.982) + gu_gust(p) * vec3(0.135, 0.125, 0.090); }

  if (wGrass > 0.004) {
    // North faces (towards -z) cook first.
    float dry = dryness + (n0.x - 0.5) * 0.62 + (n1.x - 0.5) * 0.52 + (n2.x - 0.5) * 0.26 - n.z * 0.35;
    dry = smoothstep(0.08, 0.92, dry);
    vec3 green = mix(vec3(0.070, 0.098, 0.030), vec3(0.165, 0.178, 0.058), n1.y * 0.6 + n2.y * 0.4);
    vec3 gold = mix(vec3(0.270, 0.180, 0.070), vec3(0.470, 0.340, 0.148), clamp(n1.z * 0.7 + n2.y * 0.6 - 0.15, 0.0, 1.0));
    vec3 col = mix(green, gold, dry);
    // Kangaroo grass runs russet through the dry; capeweed yellows the green.
    col = mix(col, vec3(0.255, 0.130, 0.062), smoothstep(0.50, 0.72, n0.z * 0.45 + n2.z * 0.55) * dry * 0.60);
    col = mix(col, vec3(0.330, 0.265, 0.030), smoothstep(0.56, 0.74, n1.w * 0.55 + n2.w * 0.3 + n3.y * 0.15) * (1.0 - dry) * 0.40);
    float tuft = smoothstep(0.22, 0.80, n3.x * 0.46 + n4.x * 0.38 + n2.x * 0.16);
    // Violet-grey in the hollows between tussocks, never plain black.
    col *= mix(vec3(0.66, 0.67, 0.80), vec3(1.18, 1.16, 1.06), tuft);
    col *= 0.74 + 0.36 * blade + 0.16 * n5.y;
    // The same drifts of kangaroo and wallaby grass that the blades grow in, so near and far agree.
    vec2 kinds = gu_patch(p);
    col = mix(col, col * vec3(1.12, 0.86, 0.72), smoothstep(0.57, 0.68, kinds.x) * 0.55);
    col = mix(col, vec3(0.395, 0.335, 0.200), (1.0 - smoothstep(0.36, 0.46, kinds.x)) * dry * 0.22);
    // Lush and thin patches, then dead stalks catching the light close up.
    col *= mix(vec3(1.07, 1.02, 0.92), vec3(0.92, 0.97, 0.94), smoothstep(0.38, 0.66, kinds.y));
    col = mix(col, vec3(0.480, 0.415, 0.290), smoothstep(0.70, 0.86, n5.w * 0.7 + n3.z * 0.3) * dry * 0.30);
    col *= sway;
    float bare = smoothstep(0.57, 0.70, n2.w * 0.60 + n3.w * 0.28 + n4.w * 0.12) * (0.25 + 0.55 * dry);
    col = mix(col, earth * (0.80 + 0.35 * grit), bare);
    float h = mix(0.018 + 0.058 * tuft + 0.012 * blade, 0.012 + 0.014 * grit, bare);
    tr_lay(m, wGrass, col, 0.93, h, 0.25 + 0.55 * tuft * (1.0 - bare) + 0.2 * blade, sharp);
  }

  if (wDirt > 0.004) {
    float stone = smoothstep(0.66, 0.80, n4.y * 0.75 + n5.y * 0.25);
    vec3 col = earth * (0.78 + 0.26 * n3.y + 0.24 * grit);
    // Pale bulldust lies in the low places.
    col = mix(col, mix(vec3(0.430, 0.325, 0.215), vec3(0.460, 0.200, 0.105), red), (1.0 - smoothstep(0.30, 0.55, n3.x * 0.5 + n2.y * 0.5)) * 0.45);
    col = mix(col, mix(vec3(0.310, 0.250, 0.180), vec3(0.120, 0.055, 0.040), red), stone * 0.75);
    float h = 0.010 + 0.022 * n3.x + 0.016 * n4.x + 0.004 * n5.x + 0.012 * stone;
    tr_lay(m, wDirt, col, 0.95, h, 0.15 + 0.45 * n3.x + 0.4 * stone, sharp);
  }

  if (a.z > 0.004) {
    // Old chip seal bleaches warm grey; patches go down near black.
    vec3 col = mix(vec3(0.088, 0.083, 0.078), vec3(0.172, 0.160, 0.142), clamp(n1.w * 0.6 + n2.x * 0.5 - 0.05, 0.0, 1.0));
    vec2 q = p / vec2(5.3, 7.9);
    q.x += tr_hash4(vec2(floor(q.y), 7.0)).x;
    vec4 r = tr_hash4(floor(q) + 91.0);
    vec2 e = (abs(fract(q) - 0.5) - vec2(0.20, 0.10) - 0.28 * r.yz) * vec2(5.3, 7.9);
    float box = max(e.x, e.y) + (n4.x - 0.5) * 0.10;
    float soft = max(0.03, px);
    float have = step(0.89, r.x);
    float patchIn = (1.0 - smoothstep(-soft, soft, box)) * have;
    float seal = (1.0 - smoothstep(0.03, 0.07 + soft, abs(box))) * have * tr_seen(px, 1.6);
    col = mix(col, mix(vec3(0.040, 0.040, 0.043), vec3(0.095, 0.092, 0.090), r.w), patchIn * 0.85);
    // Wandering cracks follow the contour lines of the noise. Older ones have been filled with bitumen.
    float worn = smoothstep(0.38, 0.62, n1.x) * (1.0 - patchIn);
    float w1 = 0.006 + px * 0.22;
    float r1 = abs(n2.y - 0.5 + (n3.y - 0.5) * 0.30 + (n4.y - 0.5) * 0.07);
    float crack = (1.0 - smoothstep(w1 * 0.4, w1, r1)) * min(1.0, 0.016 / w1) * worn;
    float w2 = 0.011 + px * 0.22;
    float r2 = abs(n2.w - 0.5 + (n3.w - 0.5) * 0.24);
    float tar = (1.0 - smoothstep(w2 * 0.7, w2, r2)) * min(1.0, 0.020 / w2) * (1.0 - patchIn) * smoothstep(0.50, 0.60, n1.z);
    // Crocodile cracking where the base has failed.
    float croc = smoothstep(0.68, 0.82, n2.z) * worn * tr_seen(px, 3.4);
    float plate = 0.5;
    if (croc > 0.01) {
      vec2 cl = tr_cell(p * 3.4 + n4.zw * 0.35);
      crack = max(crack, (1.0 - smoothstep(0.03, 0.09 + px * 2.0, cl.x)) * croc);
      plate = cl.y;
    }
    col *= 0.80 + 0.40 * n5.x + (plate - 0.5) * 0.18 * croc;
    col = mix(col, vec3(0.200, 0.180, 0.155), smoothstep(0.80, 0.92, n5.y) * 0.5);
    col = mix(col, vec3(0.032, 0.032, 0.036), max(tar, seal) * 0.80);
    col = mix(col, vec3(0.028, 0.024, 0.020), crack * 0.85);
    float h = 0.040 + 0.004 * n5.x + 0.010 * patchIn + 0.005 * max(tar, seal) - 0.024 * crack;
    tr_lay(m, a.z, col, mix(0.86, 0.60, max(max(tar, seal), patchIn * 0.4)), h, 0.62 - 0.5 * crack + (n3.x - 0.5) * 0.3, sharp);
  }

  if (a.w > 0.004) {
    vec2 q = p / 4.0;
    vec4 r = tr_hash4(floor(q) + 13.0);
    vec3 col = mix(vec3(0.270, 0.262, 0.240), vec3(0.430, 0.412, 0.372), clamp(r.x * 0.45 + n1.y * 0.35 + n2.y * 0.25, 0.0, 1.0));
    float joint = max(tr_line(q.x, 0.004, foot.x * 0.25), tr_line(q.y, 0.004, foot.y * 0.25));
    float w1 = 0.005 + px * 0.22;
    float r1 = abs(n2.z - 0.5 + (n3.y - 0.5) * 0.34 + (n4.y - 0.5) * 0.06);
    float crack = (1.0 - smoothstep(w1 * 0.4, w1, r1)) * min(1.0, 0.012 / w1) * step(0.62, r.y);
    // Oil, rust and weather.
    col *= mix(vec3(0.66, 0.64, 0.62), vec3(1.0), smoothstep(0.12, 0.50, n2.x * 0.55 + n3.x * 0.45));
    col = mix(col, col * vec3(1.05, 0.82, 0.62), smoothstep(0.62, 0.78, n2.w * 0.7 + n3.w * 0.3) * 0.45);
    col *= 0.90 + 0.14 * n4.x + 0.08 * n5.x;
    col = mix(col, vec3(0.060, 0.054, 0.044), max(joint * 0.75, crack * 0.70));
    col = mix(col, vec3(0.085, 0.105, 0.036), joint * smoothstep(0.52, 0.66, n3.z) * 0.80);
    float h = 0.045 + 0.010 * r.z + 0.003 * n4.x + 0.0015 * n5.x - 0.014 * max(joint, crack);
    tr_lay(m, a.w, col, 0.80, h, 0.68 - 0.5 * max(joint, crack) + (n3.x - 0.5) * 0.25, sharp);
  }

  if (b.x > 0.004) {
    // Pale crust at the top of the bank, dark slick mud at the waterline.
    float t = smoothstep(0.08, 0.55, b.x + (n3.x - 0.5) * 0.16);
    vec3 col = mix(vec3(0.255, 0.185, 0.108), vec3(0.062, 0.047, 0.029), t);
    col *= 0.78 + 0.30 * n3.y + 0.16 * grit;
    float crust = (1.0 - t) * smoothstep(0.35, 0.60, n2.y + dryness * 0.25) * tr_seen(px, 4.6);
    float gap = 0.0;
    if (crust > 0.01) {
      vec2 cl = tr_cell(p * 4.6 + n3.zw * 0.8);
      gap = (1.0 - smoothstep(0.03, 0.15, cl.x)) * crust;
      col *= 1.0 + (cl.y - 0.5) * 0.22 * crust;
    }
    col = mix(col, vec3(0.045, 0.034, 0.022), gap * 0.8);
    float pebble = smoothstep(0.62, 0.76, n4.y * 0.75 + n5.y * 0.25);
    col = mix(col, mix(vec3(0.225, 0.205, 0.172), vec3(0.110, 0.108, 0.100), t), pebble * 0.7);
    float reed = smoothstep(0.50, 0.66, n3.z * 0.6 + n2.w * 0.4) * (1.0 - t);
    col = mix(col, mix(vec3(0.075, 0.105, 0.030), vec3(0.205, 0.180, 0.070), dryness), reed * 0.7);
    float h = 0.012 + 0.022 * n3.x * (1.0 - t) + 0.012 * n4.x + 0.016 * pebble + 0.04 * reed * n4.z - 0.018 * gap;
    tr_lay(m, b.x, col, mix(0.94, 0.42, t), h, 0.20 + 0.3 * n3.x + 0.4 * pebble, sharp);
  }

  if (b.y > 0.004) {
    // Drill rows bow a little with the lie of the land; tractor wheels leave a pair of lines every 12 m.
    float x = p.x + (n1.x - 0.5) * 3.2 + (n3.x - 0.5) * 0.12;
    float fw = foot.x + foot.y * 0.10;
    float rows = 0.5 + 0.5 * cos(x * 20.944) * (1.0 - smoothstep(0.35, 0.90, fw * 3.3333));
    float ears = clamp(rows * 0.62 + blade * 0.50 - 0.06, 0.0, 1.0);
    float swathe = tr_bands(x / 12.0, fw / 12.0);
    float tram = max(tr_line(x / 12.0 + 0.075, 0.020, fw / 12.0), tr_line(x / 12.0 - 0.075, 0.020, fw / 12.0));
    vec3 col = mix(vec3(0.395, 0.250, 0.078), vec3(0.610, 0.440, 0.178), clamp(n1.y * 0.45 + n2.x * 0.45 + n0.w * 0.25 - 0.08, 0.0, 1.0));
    // Low wet ground ripens last; wind has laid some of it over.
    col = mix(col, vec3(0.300, 0.265, 0.085), smoothstep(0.58, 0.78, n0.y * 0.5 + n1.w * 0.5) * 0.55 * (1.2 - dryness * 0.6));
    float laid = smoothstep(0.48, 0.80, n1.z * 0.55 + n2.z * 0.35 + n3.z * 0.10);
    col = mix(col, col * vec3(1.16, 1.12, 1.04), laid);
    col *= 0.955 + 0.09 * swathe;
    float shade = mix(ears, 0.45 + 0.35 * blade, laid * 0.7);
    col *= mix(vec3(0.50, 0.46, 0.50), vec3(1.26, 1.25, 1.20), shade) * (0.92 + 0.16 * n5.x);
    col = mix(col, earth * 0.82, tram * 0.72);
    col *= mix(sway, vec3(1.0), tram);
    float h = mix(0.030 + 0.080 * shade, 0.012 + 0.010 * grit, tram);
    tr_lay(m, b.y, col, 0.90, h, 0.35 + 0.6 * shade * (1.0 - tram), sharp);
  }

  if (b.z > 0.004) {
    // Wind ripples: a hand span apart close up, with broad swales that still read from the air.
    vec2 dir = vec2(0.927, 0.375);
    float along = dot(p, dir) + (n2.x - 0.5) * 2.6 + (n3.x - 0.5) * 0.45;
    float fw = (abs(dot(dx, dir)) + abs(dot(dy, dir))) * 1.35;
    float open = smoothstep(0.30, 0.55, n1.y + (n2.y - 0.5) * 0.4);
    float fine = mix(0.42, tr_ripple(along / 0.42), 1.0 - smoothstep(0.10, 0.36, fw / 0.42));
    float broad = mix(0.42, tr_ripple((along + n1.x * 9.0) / 6.8), 1.0 - smoothstep(0.15, 0.55, fw / 6.8));
    float macro = clamp(n0.x * 0.55 + n1.z * 0.50 + n2.w * 0.2 - 0.12, 0.0, 1.0);
    vec3 col = mix(vec3(0.300, 0.072, 0.024), vec3(0.500, 0.172, 0.066), macro);
    col *= mix(1.0, 0.72 + 0.60 * fine, open) * (0.86 + 0.32 * broad) * (0.90 + 0.12 * n4.x + 0.08 * n5.x);
    // Ironstone gibber gathers where the sand is thin.
    float gib = (1.0 - open) * smoothstep(0.48, 0.66, n4.y * 0.6 + n5.y * 0.25 + n3.w * 0.15);
    gib = mix((1.0 - open) * 0.32, gib, s4);
    col = mix(col, mix(vec3(0.085, 0.030, 0.024), vec3(0.200, 0.080, 0.050), n4.z), gib * 0.85);
    // Spinifex, straw over grey-green.
    float hum = smoothstep(0.57, 0.76, n3.z * 0.62 + n4.w * 0.38) * smoothstep(0.42, 0.62, n1.w * 0.7 + n0.z * 0.3);
    col = mix(col, mix(vec3(0.120, 0.130, 0.060), vec3(0.370, 0.300, 0.135), n4.x), hum * 0.85);
    float h = 0.012 + open * 0.024 * fine + 0.040 * broad + 0.003 * n5.x + 0.016 * gib + hum * (0.035 + 0.03 * n4.x);
    tr_lay(m, b.z, col, mix(0.92, 0.80, gib), h, 0.25 + 0.4 * fine * open + 0.5 * hum, sharp);
  }

  if (b.w > 0.004) {
    vec3 col = mix(vec3(0.175, 0.150, 0.128), vec3(0.265, 0.238, 0.205), n2.x * 0.5 + n1.y * 0.5);
    float near = tr_seen(px, 24.0);
    float bump = 0.6;
    if (near > 0.0) {
      vec2 cl = tr_cell(p * 11.0);
      bump = mix(0.6, smoothstep(0.02, 0.42, cl.x), near);
      vec3 stoneCol = mix(vec3(0.150, 0.140, 0.132), vec3(0.290, 0.255, 0.215), cl.y);
      col = mix(col, stoneCol, 0.72 * near);
    }
    col *= mix(0.48, 1.12, bump) * (0.90 + 0.2 * n5.x);
    // Brake dust and rust.
    col = mix(col, col * vec3(1.15, 0.72, 0.48), smoothstep(0.40, 0.66, n2.y * 0.6 + n3.y * 0.4) * 0.6);
    tr_lay(m, b.w, col, 0.88, 0.030 + 0.045 * bump, 0.45 + 0.5 * bump, sharp);
  }

  if (c.x > 0.004) {
    // The oval is watered while everything around it goes to straw.
    float sx = tr_bands(p.x / 9.0 + (n3.x - 0.5) * 0.02, foot.x / 9.0);
    vec3 col = mix(vec3(0.060, 0.128, 0.026), vec3(0.150, 0.182, 0.052), clamp(dryness * 0.55 + (n1.x - 0.5) * 0.55 + (n2.x - 0.5) * 0.3, 0.0, 1.0));
    col *= mix(vec3(0.80, 0.84, 0.84), vec3(1.20, 1.17, 1.10), sx);
    col *= 0.76 + 0.20 * blade + 0.14 * n4.x + 0.14 * n5.y;
    float worn = smoothstep(0.62, 0.92, n2.w * 0.70 + n3.w * 0.30) * (0.20 + 0.50 * dryness);
    col = mix(col, mix(vec3(0.300, 0.235, 0.100), earth, smoothstep(0.55, 0.75, n4.w)), worn);
    float h = 0.016 + 0.010 * blade + 0.008 * n4.x + 0.005 * n3.x - 0.008 * worn;
    tr_lay(m, c.x, col, mix(0.90, 0.80, sx), h, 0.30 + 0.35 * blade + 0.2 * n4.x, sharp);
  }

  float k = 1.0 / max(m.sum, 0.00001);
  TrSurf s;
  s.albedo = m.col * k;
  s.rough = m.rough * k;
  s.height = m.height * k;
  float hard = clamp((a.z + a.w) * inv, 0.0, 1.0);

  // Fire: a singed fringe, then char, then pale ash lying in the hollows.
  if (c.y > 0.004) {
    float fuel = mix(1.0, 0.62, clamp(hard + b.z * inv + b.w * inv, 0.0, 1.0));
    float t = c.y * 1.55 - (n3.x * 0.45 + n2.y * 0.30 + n4.x * 0.25) * 0.75;
    float singe = smoothstep(-0.12, 0.18, t) * fuel;
    float burn = smoothstep(0.08, 0.42, t) * fuel;
    vec3 col = mix(vec3(0.011, 0.010, 0.011), vec3(0.042, 0.036, 0.033), n4.y * 0.6 + n5.x * 0.4);
    float ash = smoothstep(0.42, 0.82, n2.z * 0.35 + n3.z * 0.30 + n4.z * 0.35);
    col = mix(col, vec3(0.210, 0.202, 0.200), ash * 0.50);
    s.albedo = mix(s.albedo, s.albedo * vec3(0.62, 0.42, 0.30), singe * 0.85);
    s.albedo = mix(s.albedo, col, burn * 0.94);
    s.rough = mix(s.rough, 0.96, burn);
    s.height = mix(s.height, s.height * 0.45 + 0.008 * n4.x, burn * (1.0 - hard));
  }

  // Shell-torn ground: wet subsoil thrown up in clods, lighter clay on the broken faces.
  if (c.z > 0.004) {
    float clod = n2.y * 0.25 + n3.y * 0.33 + n4.y * 0.30 + n5.y * 0.12;
    float t = smoothstep(0.02, 0.34, c.z * 1.25 - (1.0 - clod) * 0.42);
    vec3 col = mix(mix(vec3(0.058, 0.041, 0.027), vec3(0.200, 0.140, 0.086), smoothstep(0.20, 0.80, clod)), mix(vec3(0.105, 0.030, 0.016), vec3(0.300, 0.092, 0.040), smoothstep(0.20, 0.80, clod)), red);
    col = mix(col, mix(vec3(0.370, 0.295, 0.195), vec3(0.440, 0.215, 0.125), red), smoothstep(0.58, 0.82, n4.w * 0.6 + n3.w * 0.4) * 0.50);
    col = mix(col, vec3(0.115, 0.112, 0.108) * (0.6 + 0.8 * n4.x), hard * smoothstep(0.50, 0.62, n4.z) * 0.8);
    s.albedo = mix(s.albedo, mix(col, col * 0.42, c.y * 0.6), t);
    s.rough = mix(s.rough, 0.88, t);
    s.height = mix(s.height, 0.010 + 0.105 * clod, t);
  }

  // Rain: a dark sheen, then puddles that fill the low spots of flat ground and lie level.
  if (c.w > 0.004) {
    float soak = mix(0.45, 0.85, max(max(hard, c.z), clamp((a.y + b.x) * inv, 0.0, 1.0)));
    float low = 1.0 - (n2.x * 0.55 + n3.x * 0.30 + s.height * 2.0);
    float pool = smoothstep(0.55, 0.68, low * (0.55 + 0.55 * c.w)) * smoothstep(0.970, 0.992, n.y) * smoothstep(0.25, 0.70, c.w) * smoothstep(0.50, 0.80, soak);
    s.rough = mix(s.rough, s.rough * 0.58, c.w * soak);
    s.albedo = mix(s.albedo, s.albedo * vec3(0.42, 0.43, 0.46), pool);
    s.rough = mix(s.rough, 0.07, pool);
    s.height = mix(s.height, 0.022, pool);
  }

  s.albedo = clamp(s.albedo, vec3(0.004), vec3(0.85));
  s.rough = clamp(s.rough, 0.05, 1.0);
  s.height = clamp(s.height, 0.0, 0.15);
  return s;
}
`;

export const TERRAIN_NOTES: string = 'WebGL2 fragment stage only (uses dFdx/dFdy on wp.xz to size detail to the pixel, so call tr_surface outside any branch). Cost: 6 to 7 noise lookups on ordinary ground up close, 4 from high altitude; worst case under 14 where crazed asphalt, ballast and creek bed meet. Albedo is linear; keep height in metres when deriving the bump. North is -z (north slopes dry first). Dirt, mud and spoil turn Pilbara red wherever the red sand weight is present, so give desert dirt a little b.z. The mown stripes run along z, 4.5 m each; wheat rows run along z, 0.3 m apart with wheel tracks every 12 m. Wetness changes sheen and lays puddles on flat hard ground, dirt and mud; the engine does the overall darkening. Creek bed is drawn as a bank below weight 0.45, where the engine water takes over.';
