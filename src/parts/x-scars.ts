// What the ground remembers. Every shell hole, burst, burnt patch, broken fence, flattened crop and fallen building is written down on the sim side,
// so replays, skipped time and the look-around after the battle show the same ground. Nothing here touches a fight: no rule, no tag, no sound.
// The ground textures (render/land.ts) carry every scar at any distance. The nearest ones also get real edges, depth and loose earth here, in two draw calls.
import * as THREE from 'three';
import { CELL, SIZE, clamp, dist } from '../sim/core';
import { S, segDist, type MapData } from '../sim/maps';
import type { Ext } from '../sim/ext';
import type { Ev, World } from '../sim/world';
import type { ViewApi } from '../render/extview';
import { HEAD, LIGHT, shaderMat } from '../render/shaders';
import { Land, ray, spotSeed } from '../render/land';
import { TERRAIN_NOISE } from './s-terrain';
import { struck } from './x-impact';

/** 0 hole in soft ground, 1 in sealed road, 2 in concrete, 3 ash and oil under a wreck, 4 dust and rubble round a fallen building, 5 torn roots of a felled tree */
type Kind = 0 | 1 | 2 | 3 | 4 | 5;
/** numbers per scar: x z radius seed | kind depth sand flatten */
const F = 8, MAX = 4096;
interface St {
  d: Float32Array; /** scars ever made; the ring keeps the last MAX */ n: number; tally: number[];
  /** holes punched in buildings: id, then building-local x y z and radius */ hits: number[]; /** where bricks already lie under a hole, one heap to three metres */ heaps: number[]; char: Float32Array;
  /** crop flattened and ground churned: x, z, 0 crop or 1 churn */ worn: number[]; pass: Uint8Array; crop: Uint8Array;
  fences: { x: number; z: number }[]; broken: Uint8Array; panel: number[][]; at: Map<number, [number, number]>; trees: { i: number; how: 'fall' | 'burn' | 'gone'; ang: number }[]; sealed: Uint8Array; burnt: number;
}
const g2 = (x: number, z: number) => clamp(z >> 1, 0, SIZE / 2 - 1) * (SIZE / 2) + clamp(x >> 1, 0, SIZE / 2 - 1);
/** Sealed road, two metres to a cell. */
function sealed(m: MapData): Uint8Array { const W = SIZE / 2, g = new Uint8Array(W * W); for (const r of m.roads) if (r.kind === 'asphalt') for (let k = 1; k < r.pts.length; k++) { const a = r.pts[k - 1], b = r.pts[k], q = r.w / 2; for (let z = Math.max(0, Math.floor((Math.min(a[1], b[1]) - q) / 2)); z < Math.min(W, (Math.max(a[1], b[1]) + q) / 2); z++) for (let x = Math.max(0, Math.floor((Math.min(a[0], b[0]) - q) / 2)); x < Math.min(W, (Math.max(a[0], b[0]) + q) / 2); x++) if (segDist(x * 2 + 1, z * 2 + 1, a, b) < q) g[z * W + x] = 1; } return g; }
const surf = (w: World, x: number, z: number) => w.map.surf[clamp(z >> 2, 0, w.map.n - 1) * w.map.n + clamp(x >> 2, 0, w.map.n - 1)];
const kindAt = (w: World, s: St, x: number, z: number): Kind => { const q = surf(w, x, z); return s.sealed[g2(x, z)] || (q === S.ASPHALT && !w.map.roads.length) ? 1 : q === S.CONCRETE ? 2 : 0; };
function scar(s: St, x: number, z: number, r: number, k: Kind, deep: number, sand = 0, flat = 1) { const o = (s.n++ % MAX) * F, d = s.d; d[o] = x; d[o + 1] = z; d[o + 2] = r; d[o + 3] = spotSeed(x, z); d[o + 4] = k; d[o + 5] = deep; d[o + 6] = sand; d[o + 7] = flat; s.tally[k]++; }

/** A burst against a building leaves a hole where it struck, see struck in x-impact, and what came out of the wall lies at its foot. */
function strike(w: World, s: St, e: Extract<Ev, { t: 'boom' }>) {
  const L = struck(w, e); for (const p of L) {
    s.hits.push(p.b, p.x, p.y, p.z, p.r); if (p.roof || p.r < 0.8) continue; const x = p.wx + p.nx * 1.5, z = p.wz + p.nz * 1.5, k = Math.round(x / 3) * 1000 + Math.round(z / 3); if (s.heaps.includes(k)) continue;
    s.heaps.push(k); scar(s, x, z, Math.min(2.6, 0.9 + p.r * 0.7), 4, 0); s.tally[4]--; /* the tally counts fallen buildings */
  }
  return L.length > 0;
}
/** Fence panels a round or a blast blew down, for good. */
function fell(w: World, s: St, e: Extract<Ev, { t: 'boom' }>) {
  const r = e.from ? (e.size === 'air' ? 0 : 3.4) : e.r >= 5 && e.size !== 'nuke' ? Math.min(12, e.r * 0.5) : 0; if (!r || w.ground(e.x, e.z) < e.y - 6) return;
  const done = (f: number) => { const q = s.fences[f]; if (!s.broken[f] && dist(q.x, q.z, e.x, e.z) < r) s.broken[f] = 1; };
  for (let a = (e.z - r) >> 5; a <= (e.z + r) >> 5; a++) for (let b = (e.x - r) >> 5; b <= (e.x + r) >> 5; b++) if (a >= 0 && b >= 0 && a < 64 && b < 64) for (const f of s.panel[(a << 6) + b] ?? []) done(f);
}
/** Vehicles flatten crops, cut up soft ground and go through fences. */
function drive(w: World, s: St) {
  for (const u of w.list) {
    if ((w.tick + u.id) % 4 || (u.def.cls !== 'heavy' && u.def.cls !== 'light') || u.state !== 'active') continue; const p = s.at.get(u.id); if (!p) { s.at.set(u.id, [u.x, u.z]); continue; } const mv = dist(p[0], p[1], u.x, u.z); if (mv < 0.8) continue;
    if (mv < 12) {
      for (const f of s.panel[(clamp(u.z >> 5, 0, 63) << 6) + clamp(u.x >> 5, 0, 63)] ?? []) if (!s.broken[f]) { const q = s.fences[f]; if (dist(q.x, q.z, u.x, u.z) < u.def.radius * 0.45 + 1.1) s.broken[f] = 1; }
      const c = g2(u.x, u.z), q = surf(w, u.x, u.z); if (q === S.CROP && !s.crop[c]) { s.crop[c] = 1; s.worn.push(u.x, u.z, 0); } if (!s.sealed[c] && q !== S.ASPHALT && q !== S.CONCRETE && s.pass[c] < 250) { const n = ++s.pass[c]; if (n === 7 || n === 18 || n === 40) s.worn.push(u.x, u.z, 1); }
    } p[0] = u.x; p[1] = u.z;
  }
}

// ---------------------------------------------------------------- drawing
const RAY = `float sc_ray(float a,float s){ float n=5.0+floor(s*4.0); return smoothstep(0.5,0.92,0.5+0.3*sin(a*n+s*6.2832)+0.2*sin(a*(2.0*n+1.0)+s*17.0)+0.15*sin(a*(3.0*n+2.0)+s*41.0)); }`;
const GROUND = `uniform sampler2D uHeight; uniform vec2 uMap;
float H(ivec2 c){ return texelFetch(uHeight,c,0).x; }
float land(vec2 p){ vec2 q=clamp(p/4.0,vec2(0.0),vec2(uMap.y-0.001)),f=fract(q); ivec2 c=ivec2(q); float b=H(c+ivec2(1,0)),d=H(c+ivec2(0,1)); if(f.x+f.y<1.0){ float a=H(c); return a+f.x*(b-a)+f.y*(d-a); } float e=H(c+ivec2(1,1)); return e+(1.0-f.x)*(d-e)+(1.0-f.y)*(b-e); }
float soft(vec2 p){ vec2 q=clamp(p/4.0,vec2(0.0),vec2(uMap.y)); return texture2D(uHeight,(q+0.5)/(uMap.y+1.0)).x; }`;
// position.x: turn 0..1. position.y: distance from the middle, in radii.
const DVERT = `
attribute vec4 iA,iB; varying vec3 vWp,vN; varying vec2 vQ; varying vec4 vI,vK; ${GROUND}
void main(){ float a=position.x*6.2831853; vec2 dir=vec2(sin(a),cos(a)); float rho=position.y; vec2 p=iA.xy+dir*rho*iA.z; float k=iB.x;
 float rim=k<2.5?exp(-pow((rho-1.06)/0.2,2.0))*(k<0.5?0.15:0.09)*iB.y*(0.75+0.25*sin(a*3.0+iA.w*31.0)):0.0;
 vWp=vec3(p.x,land(p)+0.04+rim*iA.z,p.y); vN=normalize(vec3(soft(p-vec2(2.0,0.0))-soft(p+vec2(2.0,0.0)),4.0,soft(p-vec2(0.0,2.0))-soft(p+vec2(0.0,2.0)))); vQ=dir*rho; vI=iA; vK=iB;
 vec4 v=viewMatrix*vec4(vWp,1.0); v.xyz*=1.0-min(0.25,0.3/max(length(v.xyz),0.01)); /* towards the eye: same place on screen, clear of small bumps */
 gl_Position=p.x<0.5||p.y<0.5||p.x>uMap.x-0.5||p.y>uMap.x-0.5?vec4(2.0,2.0,2.0,1.0):projectionMatrix*v; }`;
const DFRAG = `
uniform sampler2D uSc; varying vec3 vWp,vN; varying vec2 vQ; varying vec4 vI,vK; ${HEAD} ${LIGHT} ${TERRAIN_NOISE} ${RAY}
/* depth of the hole at q (in radii), positive down: steep broken sides, flat floor */
float hole(vec2 q,float wob){ float d=length(q)*(1.0+wob); return vK.y*0.34*(1.0-smoothstep(0.38,1.0,d)); }
float wobble(vec2 q){ float a=atan(q.x,q.y),s=vI.w*40.0; return 0.07*sin(a*3.0+s)+0.05*sin(a*7.0+s*2.3)+0.03*sin(a*13.0+s*3.1); }
void main(){
 float k=vK.x,r=vI.z,s=vI.w; vec2 q=vQ; vec3 ray=normalize(vWp-uCam); float vd=length(uCam-vWp),px=max(vd*0.0011,0.002); float wob=wobble(q);
 float depth=0.0,edge0=length(q)*(1.0+wob);
 if(k<2.5&&edge0<1.02){ vec2 st=ray.xz/max(-ray.y,0.22); float maxD=vK.y*0.34,dt=maxD/10.0,t=0.0; vec2 p=q; for(int i=0;i<10;i++){ if(t>=hole(p,wob)) break; t+=dt; p+=st*dt; } float lo=max(t-dt,0.0),hi=t; for(int i=0;i<6;i++){ float mid=(lo+hi)*0.5; if(mid>=hole(q+st*mid,wob)) hi=mid; else lo=mid; } q+=st*hi; depth=hi; }
 float d=length(q),D=d*(1.0+wob),a=atan(q.x,q.y); vec2 wp=vI.xy+q*r; vec4 n1=tr_noise(wp*0.9+s*17.0),n2=tr_noise(wp*4.3+s*5.0); vec2 clod=tr_cell(wp*2.2+(n1.xz-0.5)*1.5+(n2.xz-0.5)*0.4); float fine=tr_seen(px,4.3),cl=tr_seen(px,2.6);
 float rays=sc_ray(a,s),alpha=0.0,rough=0.95,ht=0.0,ao=1.0; vec3 al;
 vec3 top=mix(vec3(0.150,0.108,0.066),vec3(0.330,0.170,0.085),uDesert); top=mix(top,vec3(0.42,0.36,0.26),vK.z); vec3 sub=top*mix(vec3(1.28,1.16,1.02),vec3(1.1),uDesert); vec3 damp=top*vec3(0.27,0.25,0.25);
 if(k<2.5||k>4.5){
  float in1=1.0-smoothstep(0.97,1.03,D),floorK=1.0-smoothstep(0.42,0.80,D+0.12*(n1.y-0.5)); al=mix(top,sub,smoothstep(0.5,1.0,D)*0.8+0.2*n1.x); float some=smoothstep(0.60,0.68,clod.y)*cl,lum=some*smoothstep(0.03,0.32,clod.x); al*=mix(1.0,0.80+0.40*n2.y,fine)*(0.86+0.28*n1.w); al*=1.0+0.30*lum-0.05*some*(1.0-smoothstep(0.0,0.20,clod.x)); /* a few lumps in fine crumbled soil */
  float strat=smoothstep(0.62,0.70,D+0.05*(n1.y-0.5))*(1.0-smoothstep(0.90,0.98,D)); al=mix(al,al*(0.8+0.35*sin(depth*r*16.0+n1.z*3.0)),strat*0.5*fine);
  al=mix(al,damp,floorK*0.9); rough=mix(0.95,0.55,floorK*(0.4+0.6*uDamp+0.4*uWet));
  float ash=smoothstep(0.70,0.35,D)*0.3+(0.25+0.75*rays)*smoothstep(2.6,1.1,d)*smoothstep(1.0,1.2,d)*0.7; al=mix(al,vec3(0.018,0.017,0.016)*(1.0+n2.x),clamp(ash*(0.6+0.8*n1.w),0.0,0.9));
  float out1=smoothstep(2.95,1.05,d)*(0.18+0.82*rays); float grain=mix(n1.x,n2.y*0.55+n1.x*0.45,fine); float spread=smoothstep(0.62-out1*0.72,0.80-out1*0.62,grain); alpha=d<1.2?mix(1.0,spread,smoothstep(1.02+0.14*n1.y,1.2,d)):spread*smoothstep(2.95,2.3,d);
  ht=(lum*0.05+(n2.x*0.016+n1.y*0.05)*fine)*min(r*0.35,1.0);
  if(k>0.5&&k<2.5){ /* sealed surfaces: slabs snapped along straight lines, a pale bed under them, cracks running out */
   vec2 sl=tr_cell(wp*(k<1.5?0.85:0.6)+s*3.0); float brk=D+(sl.y-0.5)*0.34; float skin=smoothstep(0.98,1.0,brk); vec3 face=k<1.5?vec3(0.045,0.045,0.047):vec3(0.30,0.29,0.27); face*=0.8+0.4*sl.y+0.25*(n2.x-0.5);
   float bed=smoothstep(0.80,0.84,brk)*(1.0-skin); al=mix(al,vec3(0.165,0.150,0.130)*(0.7+0.6*clod.y),bed*0.8);
   float sect=a*(k<1.5?1.6:1.9)+s*20.0+0.5*(n1.x-0.5)*d,cw=(k<1.5?0.030:0.020)+px/r; float rad=abs(fract(sect)-0.5)/1.7*d; float ring=abs(fract(d*1.35+0.35*n1.y+s)-0.5)/1.35; float reach=smoothstep(2.6-0.8*n1.z,1.2,d); float crack=max(1.0-smoothstep(cw*0.4,cw,rad),(1.0-smoothstep(cw*0.4,cw,ring))*step(0.45,n1.w)*step(d,1.9))*reach;
   crack=max(crack,(1.0-smoothstep(0.02,0.05,sl.x))*(1.0-smoothstep(1.1,1.7,d))); float slab=skin*(1.0-smoothstep(1.35,1.6,brk)); al=mix(al,face,slab); al=mix(al,vec3(0.012),crack*skin); float grit=step(0.80-0.22*smoothstep(2.6,1.0,d),clod.y)*smoothstep(0.10,0.2,clod.x)*cl; al=mix(al,vec3(0.13,0.12,0.11),grit*skin*(1.0-slab)*0.8);
   alpha=mix(1.0,max(max(slab,crack),max(grit,rays*0.45*smoothstep(0.35,0.6,grain))*smoothstep(2.9,1.6,d)),skin); ht=mix(ht,sl.y*0.06-crack*0.05,skin); rough=mix(rough,0.85,skin);
  }
  if(k>4.5) alpha*=0.85*smoothstep(1.9,0.9,d);
  if(d>1.1) alpha*=1.0-smoothstep(0.03,0.13,texture2D(uSc,wp/uMap.x).w); /* earth thrown into an older hole does not hang over it */
  ao=1.0-0.55*clamp(depth/0.34,0.0,1.0)*in1;
 } else if(k<3.5){ /* where something burnt out: fine pale ash inside a black ring, rust, oil that never dries */
  float e=d+(n1.x-0.5)*0.7; float ash=smoothstep(0.85,0.35,e)*smoothstep(0.35,0.65,n1.y*0.6+n2.x*0.4),oil=smoothstep(0.55,0.62,n1.z+0.25*(1.0-d)); al=vec3(0.020,0.018,0.017)*(0.7+0.8*n2.y); al=mix(al,vec3(0.25,0.24,0.225),ash*0.55); al=mix(al,vec3(0.17,0.065,0.025),smoothstep(0.66,0.78,n1.w)*0.6*smoothstep(1.2,0.5,e)); al=mix(al,vec3(0.006,0.006,0.007),oil*smoothstep(1.5,0.7,e)*0.8); rough=mix(0.95,0.22,oil*smoothstep(1.5,0.7,e)*(1.0-ash)); alpha=smoothstep(1.75,0.65,e)*0.9; ht=n2.x*0.02*fine;
 } else { /* dust and grit thrown out by a falling building */
  float e=d+(n1.x-0.5)*0.6; al=vec3(0.36,0.335,0.29)*(0.8+0.35*n1.y); float grit=step(0.74,clod.y)*smoothstep(0.08,0.2,clod.x)*cl; al=mix(al,mix(vec3(0.24,0.10,0.06),vec3(0.3,0.29,0.27),step(0.9,clod.y)),grit*0.8); alpha=clamp(smoothstep(1.7,0.75,e)*(0.45+0.5*n1.z)+grit*smoothstep(1.9,1.0,e)*0.8,0.0,0.95); ht=grit*0.05*fine+n2.x*0.02; al*=1.0-0.4*uWet;
 }
 if(alpha<0.01) discard; alpha*=1.0-smoothstep(2.75,3.0,length(vQ));
 vec3 n=normalize(vN); if(k<2.5&&D<1.25){ float h=0.04; vec2 gr=vec2(hole(q+vec2(h,0.0),wob)-hole(q-vec2(h,0.0),wob),hole(q+vec2(0.0,h),wob)-hole(q-vec2(0.0,h),wob))/(2.0*h); float lip=smoothstep(0.96,1.06,D)*(1.0-smoothstep(1.06,1.25,D)); n=normalize(n+vec3(gr.x,0.0,gr.y)*0.95+vec3(q.x,0.0,q.y)/max(d,0.01)*lip*0.35); }
 vec3 bn=g_bump(vWp,n,ht*(1.0-smoothstep(50.0,170.0,vd))); 
 float lit=1.0; if(k<2.5&&depth>0.004&&uSun.y>0.02){ vec2 sd=uSun.xz/max(uSun.y,0.12); float rise=depth/5.0; for(int i=1;i<5;i++){ float up=rise*float(i); vec2 p=q+sd*up; lit=min(lit,1.0-clamp((depth-up-hole(p,wob))*7.0,0.0,1.0)); } }
 vec3 col=g_shade(al*mix(1.0,0.62,uWet),bn,vWp,mix(rough,min(rough,0.45),uWet*0.7),0.0,vec3(0.0),ao); if(lit<1.0) col=mix(g_shade(al*0.36,vec3(0.0,1.0,0.0),vWp,1.0,0.0,vec3(0.0),ao),col,lit);
 gl_FragColor=vec4(col,alpha); }`;
// Loose pieces: one lump, repeated round each scar by the vertex shader. aP = which lump. Kinds: clods, asphalt slabs, concrete, scrap, building debris, splinters.
const CVERT = `
attribute vec4 iA,iB; attribute float aP; varying vec3 vWp,vN,vC; varying float vR; uniform float uPass; ${GROUND}
float h1(float n){ n=fract(n*0.1031); n*=n+33.33; n*=n+n; return fract(n); }
void main(){ float k=iB.x,sd=iA.w*4096.0+aP*17.0; float a=h1(sd+1.0)*6.2831853,q=h1(sd+2.0),b=h1(sd+3.0),c=h1(sd+4.0),t=h1(sd+5.0); float R=iA.z;
 float ds=k>3.5&&k<4.5?0.78+0.75*q*q:k>2.5&&k<3.5?0.6+0.9*q:0.98+1.5*q*q; vec2 at=iA.xy+vec2(sin(a),cos(a))*ds*R; float sz=(0.10+0.24*b*b*b)*clamp(R*0.42,0.55,2.3)*(1.15-0.3*q); vec3 sc=vec3(1.0,0.72,0.85); vec3 col=mix(vec3(0.105,0.075,0.046),vec3(0.26,0.13,0.065),iB.w>1.5?1.0:0.0);
 col=mix(col,vec3(0.36,0.31,0.22),iB.z); if(k>4.5){ sc=vec3(0.3,0.25,3.6); col=vec3(0.30,0.21,0.12); sz*=0.75; } else if(k>3.5){ sz=0.20+0.26*b*b; if(t<0.22){ sc=vec3(2.6,0.10,1.7); col=mix(vec3(0.20,0.075,0.035),vec3(0.31,0.31,0.30),step(0.5,c)); sz*=1.35; } else if(t<0.5){ sc=vec3(0.35,0.3,5.2); col=mix(vec3(0.17,0.12,0.075),vec3(0.02),step(0.6,c)); } else col=c<0.55?vec3(0.25,0.095,0.055):vec3(0.29,0.28,0.26); }
 else if(k>2.5){ sc=vec3(1.7,0.16,1.0); col=mix(vec3(0.035),vec3(0.17,0.065,0.028),c); sz*=0.8; } else if(k>1.5){ if(t<0.6){ sc=vec3(1.3,0.45,1.0); col=vec3(0.29,0.28,0.26); sz*=1.35; } } else if(k>0.5){ if(t<0.65){ sc=vec3(1.6,0.32,1.25); col=vec3(0.05,0.05,0.052); sz*=1.45; } }
 float yw=c*6.2831853,tl=(t-0.5)*0.9; mat3 ry=mat3(cos(yw),0.0,-sin(yw),0.0,1.0,0.0,sin(yw),0.0,cos(yw)),rx=mat3(1.0,0.0,0.0,0.0,cos(tl),sin(tl),0.0,-sin(tl),cos(tl)),m=ry*rx; vec3 p=position*(0.8+0.4*h1(sd+position.x*7.0+position.z*3.0))*sc*sz; p=m*p;
 vN=normalize(m*(normal/sc)); vC=col*(0.75+0.5*b); vR=h1(sd+6.0); vWp=vec3(at.x+p.x,land(at)+sz*sc.y*0.35+p.y,at.y+p.z); gl_Position=at.x<1.0||at.y<1.0||at.x>uMap.x-1.0||at.y>uMap.x-1.0?vec4(2.0,2.0,2.0,1.0):projectionMatrix*viewMatrix*vec4(vWp,1.0); }`;
const CFRAG = `varying vec3 vWp,vN,vC; varying float vR; ${HEAD} ${LIGHT} void main(){ if(uPass>0.5){ gl_FragColor=vec4(1.0); return; } gl_FragColor=vec4(g_shade(vC*(1.0-0.38*uWet),normalize(vN),vWp,mix(0.93,0.4,uWet*0.7),0.0,vec3(0.0),0.85),1.0); }`;

const NEAR = { low: 90, medium: 220, high: 420, ultra: 800 }, LUMPS = { low: 40, medium: 110, high: 240, ultra: 480 }, PER = 18;
interface Mem { dec: THREE.Mesh; lump: THREE.Mesh; a: THREE.InstancedInterleavedBuffer; b: THREE.InstancedInterleavedBuffer; seen: number; x: number; z: number; t: number; hit: number; worn: number; fence: Uint8Array; ok: Uint8Array; char: Float32Array; pick: number[]; key: Float32Array; /** the player has seen this scar */ known: Uint8Array; /** last scar serial looked at, and those made before this view opened: their paint is still owed */ upTo: number; old: number; /** marks made out of sight, held back until the player looks: x, z, 0 crop, 1 churn, 2 + cell burnt */ held: number[]; left: number[] }
function build(v: ViewApi): Mem {
  const q = v.quality, seg = q === 'low' ? 14 : 22, rings = [0, 0.55, 0.88, 1.06, 1.26, 1.9, 3], P: number[] = [], I: number[] = []; for (const r of rings) for (let i = 0; i <= seg; i++) P.push(i / seg, r, 0); for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * (seg + 1) + i, b = a + seg + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const inst = (g: THREE.InstancedBufferGeometry, n: number) => { const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(n * F), F, 1); buf.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(buf, 4, 4)); g.instanceCount = 0; return buf; };
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const a = inst(g, NEAR[q]);
  const dec = new THREE.Mesh(g, shaderMat(DVERT, DFRAG, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide })); dec.renderOrder = 0.5; dec.layers.set(1); /* not in the shadow pass */
  // one lump: a squashed eight-sided stone, flat faces
  const V = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0.15, 0.9, 0.1], [-0.1, -0.7, 0.1]], T = [[0, 4, 1], [1, 4, 2], [2, 4, 3], [3, 4, 0], [1, 5, 0], [2, 5, 1], [3, 5, 2], [0, 5, 3]], LP: number[] = [], LN: number[] = [], LI: number[] = []; for (let k = 0; k < PER; k++) for (const t of T) { const [A, B, C] = t.map(i => new THREE.Vector3(...(V[i] as [number, number, number]))), n = B.clone().sub(A).cross(C.clone().sub(A)).normalize(); if (n.dot(A.clone().add(B).add(C)) < 0) n.negate(); for (const p of [A, B, C]) { LP.push(p.x, p.y, p.z); LN.push(n.x, n.y, n.z); LI.push(k); } }
  const lg = new THREE.InstancedBufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(LP, 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(LN, 3)); lg.setAttribute('aP', new THREE.Float32BufferAttribute(LI, 1)); const b = inst(lg, LUMPS[q]);
  const lump = new THREE.Mesh(lg, shaderMat(CVERT, CFRAG, {}, { side: THREE.DoubleSide })); for (const m of [dec, lump]) { m.frustumCulled = false; m.userData.own = true; v.root.add(m); }
  return { dec, lump, a, b, seen: -1, x: 1e9, z: 0, t: -9, hit: 0, worn: 0, fence: new Uint8Array(0), ok: new Uint8Array(0), char: new Float32Array(0), pick: [], key: new Float32Array(MAX), known: new Uint8Array(MAX), upTo: 0, old: 0, held: [], left: [] };
}
/** Fill both batches with the scars that matter most from here: near ones first, big ones carry further. */
function choose(v: ViewApi, s: St, m: Mem) {
  const cam = v.cam.position, n = Math.min(s.n, MAX), d = s.d, K = m.key, L = m.pick, na = NEAR[v.quality], nb = LUMPS[v.quality]; L.length = 0;
  for (let i = 0; i < n; i++) { if (!m.known[i] || d[i * F + 2] > 20) continue; /* the largest are ground paint and height alone */ const o = i * F, x = d[o] - cam.x, z = d[o + 1] - cam.z, r = d[o + 2], q = Math.sqrt(x * x + z * z + cam.y * cam.y); if (q > 60 + r * 130 || (d[o + 4] === 4 && v.w.pits.some(p => dist(p.x, p.z, d[o], d[o + 1]) < p.r * 1.1))) continue; /* the dust of a fallen house is turned under where the ground itself went */ K[i] = q / (2 + r); L.push(i); }
  L.sort((p, q) => K[p] - K[q]); const c = Math.min(L.length, na), A = m.a.array as Float32Array, B = m.b.array as Float32Array; const near = L.slice(0, c).sort((p, q) => p - q); /* oldest first, so a fresh hole lies over an old one */
  near.forEach((i, j) => { for (let k = 0; k < F; k++) A[j * F + k] = d[i * F + k]; }); let e = 0; for (let j = 0; j < L.length && e < nb; j++) { const o = L[j] * F; if (d[o + 2] < 0.8) continue; for (let k = 0; k < F; k++) B[e * F + k] = d[o + k]; e++; }
  for (const [buf, k] of [[m.a, c], [m.b, e]] as const) if (k) { buf.clearUpdateRanges(); buf.addUpdateRange(0, k * F); buf.needsUpdate = true; } (m.dec.geometry as THREE.InstancedBufferGeometry).instanceCount = c; (m.lump.geometry as THREE.InstancedBufferGeometry).instanceCount = e; m.dec.visible = c > 0; m.lump.visible = e > 0;
}
/** Put one mark made before this view opened back into the ground paint. */
function repaint(s: St, L: Land, i: number) { const o = i * F, x = s.d[o], z = s.d[o + 1], r = s.d[o + 2], k = s.d[o + 4]; if (r > 30) { L.splat(x, z, 130, 1.4, 0.5); L.crater(x, z, r, false); } else if (k < 3) { if (r > 1.6) { L.splat(x, z, r * 1.4, 0.75, 0.2); L.crater(x, z, r, false); } else L.splat(x, z, 3.5, 0.75, 0.2); } else if (k === 3) L.splat(x, z, 3.5, 0.75, 0.2); }
/** Lay one held mark on the ground. */
const lay = (L: Land, x: number, z: number, k: number) => { if (k > 1) L.burn(k - 2); else if (k) L.splat(x, z, 2, 0, 0.3); else L.flatten(x, z, 1.9); };
/** Marks made out of sight show once the player looks at the place, like everything else the view holds back. True when a new scar came to light. */
function look(v: ViewApi, w: World, s: St, m: Mem, L: Land | null, first = false): boolean {
  const E = first && v.team >= 0 ? w.explored[v.team as 0 | 1] : null, sees = (x: number, z: number) => v.seeGround(x, z) || (!!E && !!E[clamp(z >> 2, 0, w.map.n - 1) * w.map.n + clamp(x >> 2, 0, w.map.n - 1)]); let fresh = false;
  for (let n = m.upTo; n < s.n; n++) m.known[n % MAX] = 0; m.upTo = s.n; const lo = Math.max(0, s.n - MAX);
  for (let n = lo; n < s.n; n++) { const i = n % MAX; if (m.known[i] || !sees(s.d[i * F], s.d[i * F + 1])) continue; m.known[i] = 1; fresh = true; if (n < m.old && L) repaint(s, L, i); }
  if (m.held.length && L) { const H = m.held, q = m.left; q.length = 0; let some = first ? 1e9 : 50; for (let i = 0; i < H.length; i += 3) if (some > 0 && sees(H[i], H[i + 1]) && some--) lay(L, H[i], H[i + 1], H[i + 2]); else q.push(H[i], H[i + 1], H[i + 2]); m.left = H; m.held = q; } return fresh;
}
/** A view opened on a battle already fought: put every mark back. */
function relive(v: ViewApi, w: World, s: St, m: Mem, L: Land) {
  m.old = s.n; m.held = [...s.worn]; m.worn = s.worn.length; look(v, w, s, m, L, true);
  for (const b of w.buildings) if (b.dead) L.missed.push({ t: 'collapse', b: b.id } as Ev); for (const t of s.trees) L.missed.push({ t: 'tree', i: t.i, how: t.how, ang: t.ang } as Ev);
}
/** How many of the scars on record a view of the given quality can draw in full, and how many live on in the ground paint alone. */
export const scarCount = (s: St) => ({ kept: Math.min(s.n, MAX), lost: Math.max(0, s.n - MAX), tally: s.tally, holes: s.hits.length / 5, worn: s.worn.length / 3, fences: s.broken.reduce((a, b) => a + b, 0), trees: s.trees.length });
export const scarList = (s: St) => s.d; export { ray };

export const ext: Ext<St> = {
  id: 'scars', name: 'Lasting damage', blurb: 'Shell holes, burnt ground, broken fences and flattened crops stay all battle.',
  state: w => { const fences: St['fences'] = [], panel: number[][] = []; for (const f of w.map.fences) { const L = dist(f.x0, f.z0, f.x1, f.z1), n = Math.max(1, Math.round(L / (f.k === 'wire' ? 4 : 2.4))); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = f.x0 + (f.x1 - f.x0) * t, z = f.z0 + (f.z1 - f.z0) * t, id = fences.push({ x, z }) - 1; for (let a = (z - 5) >> 5; a <= (z + 5) >> 5; a++) for (let b = (x - 5) >> 5; b <= (x + 5) >> 5; b++) if (a >= 0 && b >= 0 && a < 64 && b < 64) (panel[(a << 6) + b] ??= []).push(id); } }
    return { d: new Float32Array(MAX * F), n: 0, tally: [0, 0, 0, 0, 0, 0], hits: [], heaps: [], char: new Float32Array(w.buildings.length), worn: [], pass: new Uint8Array((SIZE / 2) ** 2), crop: new Uint8Array((SIZE / 2) ** 2), fences, broken: new Uint8Array(fences.length), panel, at: new Map(), trees: [], sealed: sealed(w.map), burnt: 0 }; },
  sim: {
    tick(w, s) { drive(w, s); },
    second(w, s) { for (const b of w.buildings) if (b.burn > 0 && s.char[b.id] < 1) s.char[b.id] = Math.min(1, s.char[b.id] + (b.dead ? 0.05 : 0.025)); },
    on(w, e, s) {
      if (e.t === 'boom') {
        fell(w, s, e); const inBld = strike(w, s, e); if (inBld || e.size === 'air' || e.size === 'nuke' || e.size === 'bomb' || e.size === 'arty' || e.y - w.ground(e.x, e.z) > 2) return;
        if (e.size === 'vehicle') { scar(s, e.x, e.z, 3.2 + spotSeed(e.x, e.z), 3, 0); return; } if (e.size === 'small') return; // rockets and cannon are too light to leave a hole
        scar(s, e.x, e.z, e.size === 'mine' ? 1.5 : 0.85 + 0.45 * spotSeed(e.z, e.x), kindAt(w, s, e.x, e.z), 0.75, surf(w, e.x, e.z) === S.SAND ? 1 : 0, w.map.env.time === 'desert' ? 2 : 1);
      } else if (e.t === 'crater') scar(s, e.x, e.z, e.r, kindAt(w, s, e.x, e.z), e.r > 20 ? 0.35 : 1, surf(w, e.x, e.z) === S.SAND ? 1 : 0, w.map.env.time === 'desert' ? 2 : 1);
      else if (e.t === 'collapse') { const b = w.buildings[e.b]; scar(s, b.x, b.z, (b.w + b.d) * 0.36, 4, 0); }
      else if (e.t === 'tree') { s.trees.push({ i: e.i, how: e.how, ang: e.ang }); if (e.how !== 'burn') { const t = w.map.trees[e.i]; scar(s, t.x, t.z, 1.15, 5, 0.3); } }
      else if (e.t === 'burnt') s.burnt++;
    },
  },
  view: {
    init(v, w, s) { const m = v.mem.m = build(v); m.fence = new Uint8Array(s.broken.length); m.ok = new Uint8Array(w.buildings.length); m.char = new Float32Array(w.buildings.length); if (Land.cur && w.time > 0.5) relive(v, w, s, m, Land.cur); },
    event(v, w, e) { if (e.t === 'burnt') { const n = w.map.n; (v.mem.m as Mem).held.push((e.c % n) * CELL + 2, Math.floor(e.c / n) * CELL + 2, 2 + e.c); } },
    frame(v, w, s) {
      const m = v.mem.m as Mem, L = Land.cur, c = v.cam.position;
      for (let k = 0; k < 40 && m.hit < s.hits.length; k++, m.hit += 5) L?.wound(s.hits[m.hit], s.hits[m.hit + 1], s.hits[m.hit + 2], s.hits[m.hit + 3], s.hits[m.hit + 4]);
      for (; m.worn < s.worn.length; m.worn += 3) m.held.push(s.worn[m.worn], s.worn[m.worn + 1], s.worn[m.worn + 2]);
      if (v.time - m.t < 0.25 && v.time >= m.t) return; m.t = v.time; if (look(v, w, s, m, L)) m.seen = -1;
      for (let i = 0, k = 0; i < s.broken.length && k < 6; i++) if (s.broken[i] && !m.fence[i]) { m.fence[i] = 1; k++; v.smash(s.fences[i].x, s.fences[i].z, 1.3); v.smash(s.fences[i].x, s.fences[i].z, 1.3); }
      for (let i = 0; i < s.char.length; i++) if (s.char[i] !== m.char[i]) { m.char[i] = s.char[i]; L?.char(i, s.char[i]); }
      if (s.n !== m.seen || dist(c.x, c.z, m.x, m.z) > 6 + c.y * 0.06) { m.seen = s.n; m.x = c.x; m.z = c.z; choose(v, s, m); }
    },
  },
  probe: (_w, s) => { const c = scarCount(s); return { scars: s.n, stillThere: c.kept, holesInSoil: s.tally[0], inRoad: s.tally[1], inConcrete: s.tally[2], burntOut: s.tally[3], buildingsDown: s.tally[4], trees: c.trees, holesInBuildings: c.holes, burntCells: s.burnt, fencePanels: c.fences, wornPatches: c.worn }; },
};
