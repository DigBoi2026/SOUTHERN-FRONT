// Sky dome shader and the matching scene light. One palette feeds both, so the haze on the ground always meets the haze in the sky.
type V3 = [number, number, number];
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const step01 = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const mul3 = (a: V3, b: V3): V3 => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const flt = (x: number) => { const s = String(Number(x.toFixed(6))); return /[.e]/.test(s) ? s : s + '.0'; };
const g3 = (v: V3) => `vec3(${v.map(flt).join(',')})`;

// Linear colour. STORM, DUST and SMOKE are daylight values: they are multiplied by the skylight level (LIT_*) at dusk and night.
const P = {
  dayZen: [0.040, 0.150, 0.500] as V3, dayMid: [0.140, 0.350, 0.800] as V3, dayHor: [0.620, 0.740, 0.850] as V3,
  duskZen: [0.050, 0.085, 0.230] as V3, duskMid: [0.340, 0.200, 0.270] as V3, duskHor: [0.660, 0.310, 0.180] as V3, duskSun: [2.100, 0.720, 0.130] as V3, duskFog: [0.520, 0.275, 0.215] as V3, duskAway: [0.300, 0.200, 0.290] as V3,
  nightZen: [0.007, 0.013, 0.036] as V3, nightHor: [0.034, 0.055, 0.098] as V3,
  litDusk: [0.700, 0.470, 0.430] as V3, litNight: [0.075, 0.098, 0.150] as V3,
  stormHor: [0.330, 0.385, 0.350] as V3, stormDeck: [0.058, 0.074, 0.090] as V3,
  dustHor: [0.430, 0.165, 0.060] as V3, dustTop: [0.600, 0.245, 0.092] as V3, dustDeep: [0.150, 0.044, 0.016] as V3,
  smokeHor: [0.205, 0.112, 0.056] as V3, smokeTop: [0.036, 0.024, 0.017] as V3,
  smokeExt: [2.500, 3.100, 3.800] as V3,
};

// The real southern sky: 35 degrees south, map north is -Z, east is +X, local sidereal time 15.4 h.
const star = (ra: number, dec: number): V3 => { const D = Math.PI / 180, h = (231 - ra) * D, d = dec * D, l = -35 * D, n = Math.cos(l) * Math.sin(d) - Math.sin(l) * Math.cos(d) * Math.cos(h); return [-Math.cos(d) * Math.sin(h), Math.sin(l) * Math.sin(d) + Math.cos(l) * Math.cos(d) * Math.cos(h), -n]; };
// Acrux, Mimosa, Gacrux, Delta and Epsilon Crucis, then the two Pointers; the last number is brightness.
const CRUX: [number, number, number][] = [[186.65, -63.1, 1], [191.93, -59.69, 0.8], [187.79, -57.11, 0.66], [183.79, -58.75, 0.34], [185.34, -60.4, 0.16], [210.96, -60.37, 0.95], [219.9, -60.83, 1.25]];
const GAL_POLE = star(192.86, 27.13), GAL_CORE = star(266.4, -29);
// Dust fronts come in from the west, slightly south, with the prevailing desert wind.
const FRONT: V3 = [-0.9487, 0, 0.3162];

/**
 * vec3 sk_color(dir, sun, time, dusk, night, storm, dust, smoke): linear HDR sky. `sun` is the moon when night = 1.
 * Ten noise octaves in the worst case: clouds 2 + 2, cloud light 2, dust and smoke billows 3, Milky Way 1.
 */
export const SKY_GLSL: string = `
float sk_sq(float x){ return x*x; }
float sk_h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float sk_h3(vec3 p){ p=fract(p*0.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 sk_h33(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float sk_n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.0-15.0)+10.0); return mix(mix(sk_h2(i),sk_h2(i+vec2(1.0,0.0)),f.x),mix(sk_h2(i+vec2(0.0,1.0)),sk_h2(i+vec2(1.0,1.0)),f.x),f.y); }
float sk_n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); vec2 e=vec2(0.0,1.0); return mix(mix(mix(sk_h3(i),sk_h3(i+e.yxx),f.x),mix(sk_h3(i+e.xyx),sk_h3(i+e.yyx),f.x),f.y),mix(mix(sk_h3(i+e.xxy),sk_h3(i+e.yxy),f.x),mix(sk_h3(i+e.xyy),sk_h3(i+e.yyy),f.x),f.y),f.z); }
float sk_low(vec2 p){ return sk_n2(p)*0.6+sk_n2(mat2(1.62,1.21,-1.21,1.62)*p+17.3)*0.4; }
float sk_high(vec2 p){ return sk_n2(mat2(3.1,2.6,-2.6,3.1)*p+41.7)*0.62+sk_n2(mat2(5.2,-6.4,6.4,5.2)*p+9.1)*0.38; }
float sk_billow(vec3 p){ const mat3 m=mat3(0.0,1.68,1.26,-1.68,0.76,-1.01,-1.26,-1.01,1.34); float s=0.0,a=0.56,k=0.05; for(int i=0;i<3;i++){ float n=abs(sk_n3(p)*2.0-1.0); s+=a*sqrt(n*n+k); p=m*p+vec3(5.2,1.3,8.7); a*=0.5; k*=0.25; } return clamp(s*1.38,0.0,1.0); }
float sk_star(vec3 d,vec3 s,float r){ float q=length(d-s)/r; return exp(-q*q)+0.05*exp(-q*0.8); }
vec3 sk_stars(vec3 dir,float time){
  vec3 c=vec3(0.0); vec3 id=floor(dir*62.0); vec3 r=sk_h33(id);
  float gl=dot(dir,${g3(GAL_POLE)}); float core=0.5+0.5*dot(dir,${g3(GAL_CORE)}); float n=sk_n3(dir*7.0);
  float band=exp(-sk_sq(gl*(4.6-2.0*core*core))); float rift=exp(-sk_sq((gl+(n-0.5)*0.16)*13.0))*smoothstep(0.25,0.9,core);
  float keep=0.16+0.30*band;
  if(r.x<keep){ vec3 s=normalize(id+0.2+0.6*sk_h33(id+57.0)); float m=pow(r.y,7.0); float tw=1.0-0.28*(0.5+0.5*sin(time*(3.0+r.z*5.0)+r.z*60.0))*(1.0-dir.y); vec3 tint=mix(vec3(1.0,0.78,0.58),vec3(0.70,0.84,1.0),r.z); c+=tint*sk_star(dir,s,0.0011+0.0007*m)*(0.10+1.7*m)*tw; }
  c+=mix(vec3(0.030,0.036,0.054),vec3(0.082,0.066,0.054),core*core)*band*(0.35+0.65*core*core)*(0.56+1.2*n)*(1.0-0.80*rift);
${CRUX.map(([ra, de, b], i) => `  c+=${g3(i === 2 ? [1, 0.66, 0.42] : i === 6 ? [1, 0.9, 0.74] : [0.78, 0.88, 1])}*sk_star(dir,${g3(star(ra, de))},${flt(0.0016 + 0.0009 * b)})*${flt(2.6 * b)};`).join('\n')}
  return c;
}
vec3 sk_color(vec3 dir,vec3 sun,float time,float dusk,float night,float storm,float dust,float smoke){
  dusk=clamp(dusk,0.0,1.0); storm=clamp(storm,0.0,1.0); dust=clamp(dust,0.0,1.0); smoke=clamp(smoke,0.0,1.0);
  // While the sun is still setting, the first half of "night" only means the street lamps are on.
  float nt=mix(clamp(night,0.0,1.0),smoothstep(0.45,1.0,night),dusk);
  float y=max(dir.y,0.0), mu=dot(dir,sun), mp=max(mu,0.0); vec2 hd=dir.xz/max(length(dir.xz),0.0001); vec2 hs=sun.xz/max(length(sun.xz),0.0001); float az=clamp(0.5+0.5*dot(hd,hs),0.0001,1.0);
  vec3 lit=mix(mix(vec3(1.0),${g3(P.litDusk)},dusk),${g3(P.litNight)},nt);
  float hz=exp(-y*6.5), lo=exp(-y*2.4);

  // Clear air.
  vec3 day=mix(mix(${g3(P.dayZen)},${g3(P.dayMid)},lo),${g3(P.dayHor)},hz)*(0.94+0.06*mu*mu);
  vec3 dh=mix(${g3(P.duskAway)},mix(${g3(P.duskHor)},${g3(P.duskSun)},pow(az,5.0)),smoothstep(0.05,0.75,az));
  vec3 dk=mix(mix(${g3(P.duskZen)},${g3(P.duskMid)},lo*lo*(0.55+0.45*az)),dh,exp(-y*mix(7.5,4.6,az)));
  dk=mix(dk,vec3(0.40,0.21,0.27),(1.0-az)*0.55*exp(-sk_sq((y-0.17)*9.0)));
  vec3 nc=mix(${g3(P.nightZen)},${g3(P.nightHor)},exp(-y*4.2));
  vec3 hor=mix(mix(${g3(P.dayHor)},dh,dusk),${g3(P.nightHor)},nt);
  vec3 c=mix(mix(day,dk,dusk),nc,nt);
  vec3 sunc=mix(mix(vec3(1.0,0.90,0.74),vec3(1.0,0.36,0.075),dusk),vec3(0.62,0.78,1.0),nt);
  float glow=0.10*pow(mp,6.0)+0.30*pow(mp,48.0)+0.9*pow(mp,420.0); glow*=mix(mix(1.0,2.1,dusk),0.16,nt);
  float veil=(1.0-storm*0.9)*(1.0-dust*0.75)*(1.0-smoke*0.8);
  c+=sunc*glow*veil;

  // Sun, or the moon, as a separate layer: cloud, dust and smoke each take their share of it below.
  float sr=mix(mix(0.0115,0.0165,dusk),0.0195,nt)+0.004*max(smoke,dust)*(1.0-nt); vec3 sd=dir-sun; float sl=length(sd)/sr; float disc=mu>0.0?1.0-smoothstep(0.90,1.0,sl):0.0; vec3 dc=vec3(0.0);
  if(disc>0.0){ vec3 dayd=mix(vec3(60.0,55.0,45.0),vec3(46.0,15.0,2.6),dusk)*(0.72+0.28*sqrt(max(1.0-sl*sl,0.0)));
    vec3 e1=normalize(vec3(sun.z,0.0001,-sun.x)); vec3 e2=cross(sun,e1); vec2 q=vec2(dot(sd,e1),dot(sd,e2))/sr; vec3 mn=vec3(q,sqrt(max(1.0-dot(q,q),0.0)));
    float maria=smoothstep(-0.2,0.9,sin(q.x*3.1+1.2+sin(q.y*2.7))*cos(q.y*3.7-0.6+q.x*1.4)); float ph=smoothstep(-0.08,0.35,dot(mn,vec3(0.72,0.28,0.63)));
    dc=mix(dayd,vec3(2.9,2.95,2.8)*(1.0-0.42*maria)*(0.02+0.98*ph),nt); }
  if(nt>0.01&&dir.y>0.0){ float up=smoothstep(0.02,0.30,dir.y)*smoothstep(0.25,1.0,nt)*(1.0-smoothstep(0.90,1.0,mu)*0.85); if(sl>1.0) c+=sk_stars(dir,time)*up; }

  // Clouds on a curved ceiling, thickening from fair-weather cumulus into a solid storm deck.
  float cv=0.0;
  if(dir.y>0.004){
    float k=1.0/(dir.y+0.11+0.05*storm); vec2 p=dir.xz*k*mix(1.80,1.05,storm)+vec2(0.0105,0.0042)*time*(1.0+storm)+3.7;
    float a=sk_low(p), b=sk_high(p+vec2(time*0.004,0.0)); float n=a+(b-0.5)*mix(0.36,0.26,storm)-0.13*pow(mp,24.0)*(1.0-storm)*(1.0-0.6*nt)-0.10*smoke*(1.0-storm);
    float th=mix(mix(0.565,0.50,dusk),0.02,smoothstep(0.0,0.92,storm)); cv=smoothstep(th,th+mix(0.145,0.24,storm),n);
    float s=a-sk_low(p+hs*mix(0.20,0.34,dusk)); float relief=clamp(0.52+s*2.3+(b-0.5)*0.55-cv*0.20,0.0,1.0);
    vec3 cl=mix(mix(vec3(1.50,1.44,1.32),mix(vec3(0.62,0.30,0.30),vec3(1.85,0.66,0.20),pow(az,1.5)),dusk),vec3(0.105,0.135,0.205),nt);
    vec3 cd=mix(mix(vec3(0.43,0.50,0.61),mix(vec3(0.17,0.13,0.21),vec3(0.27,0.14,0.17),az),dusk),vec3(0.017,0.024,0.043),nt);
    vec3 cc=mix(cd,cl,relief*relief*(3.0-2.0*relief));
    cc+=sunc*(1.0-cv)*(pow(mp,5.0)*0.55+pow(mp,60.0)*1.6)*mix(1.0,0.14,nt)*(1.0-storm);
    vec3 dks=${g3(P.stormDeck)}*(0.45+1.65*smoothstep(0.30,0.78,a)*(0.35+1.2*b))+vec3(0.012,0.022,0.015)*lo; dks+=${g3(P.stormHor)}*0.60*lo*lo*lo*(0.20+0.80*relief);
    cc=mix(cc,dks*lit*mix(1.0,1.15,nt),smoothstep(0.0,0.8,storm));
    c=mix(c,vec3(0.13,0.165,0.18)*lit,storm*(1.9-0.9*storm));
    float far=smoothstep(0.004,mix(0.17,0.10,storm),dir.y); c=mix(c,cc,cv*far*mix(0.94,0.985,storm)); cv*=far;
  }
  // Pale slot under the storm deck, with rain shafts hanging in it.
  float sh=storm*exp(-y*13.0); vec3 slot=${g3(P.stormHor)}*lit; float shaft=smoothstep(0.15,0.95,0.5+0.27*sin(hd.x*5.3+hd.y*3.1+1.0)+0.23*sin(hd.x*11.7-hd.y*9.2+time*0.01)); slot*=1.02-0.42*shaft*smoothstep(0.0,0.05,y); c=mix(c,slot,sh*0.95);
  hor=mix(hor,${g3(P.stormHor)}*lit,storm*(2.0-storm));
  dc*=pow(max(1.0-cv,0.0),3.0)*(1.0-smoothstep(0.35,0.9,storm));

  float bl=0.5; if(dust+smoke>0.003){ vec3 q=vec3(dir.x,dir.y*1.5,dir.z)*3.4; q-=vec3(${flt(-FRONT[0])},0.35,${flt(-FRONT[2])})*time*0.022; bl=sk_billow(q); }

  // The dust front: a wall that climbs out of the west and then rolls over the top of you.
  if(dust>0.001){
    float a=max(dot(hd,vec2(${flt(FRONT[0])},${flt(FRONT[2])})),0.0); float el=dir.y/max(length(dir.xz),0.02); float rise=0.62*dust/max(1.02-dust,0.02); float crest=rise*(0.10+0.90*a)*(0.70+0.75*bl);
    float w=0.018+0.05*crest; float wall=(1.0-smoothstep(crest-w,crest+w,el))*smoothstep(0.0,0.07,dust);
    float fill=smoothstep(0.50,1.0,dust); float cover=1.0-(1.0-wall*0.985)*(1.0-fill)*(1.0-0.75*dust*hz);
    float hgt=clamp(el/max(crest,0.02),0.0,1.0); float face=0.62+0.38*clamp(dot(sun,vec3(${flt(-FRONT[0])},0.45,${flt(-FRONT[2])})),0.0,1.0);
    float puff=smoothstep(0.12,0.78,bl); vec3 dw=mix(${g3(P.dustDeep)},${g3(P.dustTop)},puff*(0.30+0.70*hgt*hgt))*face; dw+=${g3(P.dustTop)}*0.75*smoothstep(0.80,1.0,hgt)*puff*(0.4+0.6*az);
    vec3 inside=mix(mix(${g3(P.dustDeep)}*1.5,${g3(P.dustTop)}*0.62,0.25+0.75*puff),${g3(P.dustHor)},exp(-y*3.0)); inside+=vec3(0.50,0.20,0.055)*(pow(mp,5.0)*0.5+pow(mp,40.0)*0.7);
    dw=mix(mix(dw,${g3(P.dustHor)},exp(-max(el,0.0)*9.0)*0.8),inside,fill)*lit;
    c=mix(c,dw,cover); hor=mix(hor,${g3(P.dustHor)}*lit,smoothstep(0.0,0.35,dust)); dc*=mix(vec3(1.0),vec3(0.050,0.020,0.0048),fill)*(1.0-wall*(1.0-fill)*0.995);
  }

  // Battle smoke: absorbs blue first, so the sky browns, then blackens, and the sun shrinks to a red coin.
  if(smoke>0.001){
    float path=(0.60+1.5*exp(-y*3.2))*(0.82+0.62*bl); vec3 T=exp(-${g3(P.smokeExt)}*smoke*(0.35+0.65*smoke)*path*(1.25+0.75*smoke));
    vec3 sc=mix(${g3(P.smokeTop)}*(0.40+1.6*bl),${g3(P.smokeHor)},exp(-y*4.2)); sc+=vec3(0.20,0.055,0.012)*(pow(mp,4.0)*0.12+pow(mp,40.0)*0.65)*(1.0-storm*0.8)*(1.0-0.8*nt);
    sc*=lit*mix(1.0,1.5,nt); c=c*T+sc*(1.0-T); hor=mix(hor,sc,1.0-exp(-9.0*smoke*(0.35+0.65*smoke)));
    vec3 coin=exp(-vec3(3.4,8.6,11.0)*smoke*(0.4+0.6*smoke)*(0.85+0.30*bl)); dc*=mix(coin,sqrt(coin),nt);
  }
  c=c*(1.0-0.8*disc*smoke*(1.0-storm)*(1.0-cv)*(1.0-nt))+dc*disc;
  c=mix(c,hor*(1.0+0.35*max(dir.y,-1.0)),smoothstep(0.015,-0.03,dir.y));
  return clamp(c,vec3(0.0),vec3(60.0));
}
`;

export interface SkyLight { sun: [number, number, number]; sunI: number; amb: [number, number, number]; ground: [number, number, number]; ambI: number; fog: [number, number, number]; fogDensity: number; exposure: number }

/** Scene light for the same mood values. At night `sunY` is the height of the moon and `sun` its colour. */
export function skyLight(sunY: number, dusk: number, night: number, storm: number, dust: number, smoke: number): SkyLight {
  dusk = clamp01(dusk); storm = clamp01(storm); dust = clamp01(dust); smoke = clamp01(smoke);
  const nt = mix(clamp01(night), step01(0.45, 1, night), dusk), up = step01(-0.06, 0.1, sunY), low = 1 - step01(0.05, 0.6, sunY);
  const smokeK = 1 - Math.exp(-3.6 * smoke * (0.35 + 0.65 * smoke)), dustK = step01(0, 0.35, dust), dustIn = step01(0.35, 1, dust);
  const lit = mix3(mix3([1, 1, 1], P.litDusk, dusk), P.litNight, nt);

  let sun = mix3(mix3(mix3([1, 0.95, 0.86], [1, 0.78, 0.52], low * 0.8), [1, 0.56, 0.25], dusk), [0.6, 0.76, 1], nt);
  sun = mix3(sun, mul3(sun, [0.92, 0.97, 1]), storm); sun = mix3(sun, mul3(sun, [1, 0.62, 0.34]), dustIn); sun = mix3(sun, mul3(sun, mix3([1, 0.46, 0.22], [1, 0.8, 0.65], nt)), smokeK);
  const sunI = mix(mix(3.2, 2.7, dusk), 0.7, nt) * mix(up, Math.max(up, 0.4), nt) * (1 - 0.74 * storm) * (1 - 0.84 * dustIn) * (1 - 0.74 * smokeK);

  let amb = mix3(mix3([0.56, 0.72, 1], [0.66, 0.56, 0.74], dusk), [0.46, 0.64, 1], nt), ground = mix3(mix3([0.44, 0.38, 0.29], [0.42, 0.29, 0.22], dusk), [0.2, 0.25, 0.34], nt);
  amb = mix3(amb, mix3([0.7, 0.8, 0.86], [0.5, 0.66, 0.9], nt), storm * 0.8); amb = mix3(amb, mix3([1, 0.6, 0.35], [0.8, 0.62, 0.52], nt), dustK * 0.9); amb = mix3(amb, mix3([0.95, 0.7, 0.5], [0.76, 0.68, 0.68], nt), smokeK * 0.85);
  ground = mix3(ground, mix3([0.3, 0.31, 0.29], [0.2, 0.25, 0.32], nt), storm * 0.7); ground = mix3(ground, mix3([0.62, 0.32, 0.17], [0.38, 0.26, 0.2], nt), dustK * 0.8); ground = mix3(ground, mix3([0.42, 0.27, 0.17], [0.3, 0.24, 0.22], nt), smokeK * 0.8);
  const ambI = mix(mix(0.9, 0.78, dusk), 0.5, nt) * (1 - mix(0.3, 0.06, nt) * storm) * (1 - mix(0.18, 0, nt) * dustIn) * (1 - mix(0.36, 0.08, nt) * smokeK);

  // Same order and weights as `hor` in the shader.
  let fog = mix3(mix3(P.dayHor, P.duskFog, dusk), P.nightHor, nt); fog = mix3(fog, mul3(P.stormHor, lit), storm * (2 - storm)); fog = mix3(fog, mul3(P.dustHor, lit), dustK); fog = mix3(fog, mul3(P.smokeHor, lit).map(x => x * mix(1, 1.5, nt)) as V3, 1 - Math.exp(-9 * smoke * (0.35 + 0.65 * smoke)));
  const extra = (1 - storm * 0.18) * (1 - dust * 0.916) * (1 - smoke * 0.25), base = mix(mix(0.0005, 0.0006, dusk), 0.0006, nt);
  const fogDensity = Math.min(0.0065, base + (1 - extra) * 0.006);
  const exposure = Math.min(1.75, mix(mix(1, 1.08, dusk), 1.35, nt) * (1 + mix(0.2, 0.08, nt) * storm) * (1 + 0.14 * dustIn) * (1 + mix(0.34, 0.12, nt) * smokeK));
  return { sun, sunI, amb, ground, ambI, fog, fogDensity, exposure };
}
