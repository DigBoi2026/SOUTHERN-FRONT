// Blood. The rules know nothing of it: when a man is hit or killed the view says where (BLOOD, wound() in view.ts), and this draws it on the ground, where
// it spreads, darkens and stays. The effects at the end are the spray and the mist. A switch in the settings turns all of it off.
import * as THREE from 'three';
import type { Ext } from '../sim/ext';
import type { ViewApi } from '../render/extview';
import type { Emitter } from '../render/fxtypes';
import { BLOOD } from '../render/infantry';
import { LAND, PRESS } from './x-wheelmarks';

const MAX = 2600, SIDE = 6;   // stains kept, and squares along each edge of one so that it follows the ground
const VERT = `attribute vec4 iF; attribute vec4 iT; uniform float uNow; varying vec2 vU; varying vec4 vT; varying float vAge; ${LAND}
void main(){ vU=position.xy*1.25; vT=iT; vAge=uNow-iT.x; float s=iF.w; vec2 d=vec2(sin(iF.z),cos(iF.z)),l=vec2(d.y,-d.x),p=iF.xy+(l*position.x+d*position.y)*s*1.25; vec4 v=viewMatrix*vec4(p.x,land(p)+0.06,p.y,1.0); v.xyz*=1.0-min(0.3,0.36/max(length(v.xyz),0.01)); gl_Position=projectionMatrix*v; }`;
const FRAG = `varying vec2 vU; varying vec4 vT; varying float vAge;
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
/* round drops thrown about, one to a cell; dens falls away from the middle */
float drops(vec2 p,float n,float dens,vec2 st){ vec2 q=p*n,c=floor(q); float o=0.0; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=c+vec2(x,y); float r=h2(g+vT.z*17.0); vec2 a=(g+0.25+0.5*vec2(h2(g+3.1),h2(g+7.7)))-q; a*=st; float R=0.12+0.3*r*r; o=max(o,(1.0-smoothstep(R*0.7,R,length(a)))*step(h2(g+11.3),dens)); } return o; }
void main(){ vec2 p=vU; float sd=vT.z*40.0,r=length(p),k=0.0,thick=0.0;
 if(vT.y<0.5){ float g=mix(0.22,1.0,1.0-exp(-vAge/max(vT.w,0.1)*2.2)),n=vn(p*2.3+sd)*0.5+vn(p*5.0+sd)*0.22; float e=r/g+n-0.36; k=1.0-smoothstep(0.86,0.93,e); thick=1.0-smoothstep(0.2,0.95,e); }
 else if(vT.y<1.5){ float n=vn(p*3.0+sd),a=atan(p.y,p.x); float ray=pow(vn(vec2(a*3.2+sd,sd)),2.0)*0.75; k=1.0-smoothstep(0.24,0.3,r-ray*0.62+n*0.2); k=max(k,drops(p+sd,5.0,1.25-r*1.15,vec2(1.0))); k=max(k,0.9*drops(p+sd*2.0,11.0,0.95-r*0.8,vec2(1.0))); k*=1.0-smoothstep(1.0,1.2,r); thick=k*0.6; }
 else if(vT.y<2.5){ float y=(p.y+1.1)/2.2,w=0.16+0.62*y; float x=abs(p.x)/w; k=(1.0-smoothstep(0.7,1.05,x))*drops(p+sd,5.5,(1.15-y*0.75)*(1.0-0.35*x),vec2(1.0,0.42)); k=max(k,(1.0-smoothstep(0.8,1.1,x))*drops(p+sd*3.0,12.0,0.85-y*0.45,vec2(1.0,0.5))); k=max(k,1.0-smoothstep(0.1,0.17,length(vec2(p.x,(p.y+0.72)*0.45))+vn(p*6.0+sd)*0.09)); k*=smoothstep(0.0,0.06,y)*(1.0-smoothstep(0.92,1.0,y)); thick=k*0.5; }
 else { k=1.0-smoothstep(0.42,0.5,r+vn(p*4.0+sd)*0.25); k=max(k,drops(p+sd,6.0,0.55-r*0.4,vec2(1.0))*step(r,1.1)); thick=k*0.6; }
 if(k<0.01) discard; float dry=clamp(vAge/240.0,0.0,1.0); vec3 c=mix(vec3(0.62,0.075,0.06),vec3(0.3,0.022,0.02),thick); c=mix(c,vec3(0.36,0.16,0.11),dry*0.65); gl_FragColor=vec4(mix(vec3(1.0),c,k*(0.95-0.2*dry)),1.0); }`;
interface Mem { mesh: THREE.Mesh; f: THREE.InstancedBufferAttribute; t: THREE.InstancedBufferAttribute; n: number; now: { value: number } }
function build(v: ViewApi): Mem {
  const g = new THREE.InstancedBufferGeometry(), P: number[] = [], I: number[] = [], q = SIDE + 1; for (let y = 0; y < q; y++) for (let x = 0; x < q; x++) P.push((x / SIDE) * 2 - 1, (y / SIDE) * 2 - 1, 0); for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const a = y * q + x; I.push(a, a + 1, a + q, a + 1, a + q + 1, a + q); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const f = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), t = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); f.setUsage(THREE.DynamicDrawUsage); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iF', f); g.setAttribute('iT', t); g.instanceCount = 0;
  const H = (v.host.mat as THREE.ShaderMaterial).uniforms, now = { value: 0 };
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uHeight: H.uHeight, uMap: H.uMap, uNow: now }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.userData.own = true; mesh.layers.set(1); v.root.add(mesh); BLOOD.length = 0; return { mesh, f, t, n: 0, now };
}
const DROP: [number, number, number][] = [[0, 0x7a0a08, 1], [1, 0x4a0505, 1]], MIST: [number, number, number][] = [[0, 0x8a1512, 0.75], [0.35, 0x7a1210, 0.4], [1, 0x641010, 0]];
export const fx: Record<string, Emitter[]> = {
  x_gore_hit: [{ sprite: 'puff', n: 3, life: [0.25, 0.55], size: [0.1, 0.42], speed: [0.8, 3], dir: 'fwd', spread: 0.4, drag: 4, color: MIST }, { sprite: 'debris', n: 9, life: [0.35, 0.8], size: [0.035, 0.03], speed: [1.5, 5], dir: 'fwd', spread: 0.4, grav: 9.8, bounce: 0, color: DROP }],
  x_gore_kill: [{ sprite: 'puff', n: 6, life: [0.35, 0.9], size: [0.16, 0.75], speed: [1, 4.5], dir: 'fwd', spread: 0.42, drag: 4, grav: 1, color: MIST }, { sprite: 'debris', n: 26, life: [0.5, 1.2], size: [0.045, 0.035], speed: [2, 7.5], dir: 'fwd', spread: 0.4, grav: 9.8, bounce: 0, color: DROP }],
  x_gore_burst: [{ sprite: 'puff', n: 14, life: [0.5, 1.7], size: [0.4, 1.9], speed: [1.5, 7], dir: 'hemi', spread: 1, drag: 3.6, grav: 1.4, wind: 0.4, radius: 0.3, color: MIST }, { sprite: 'debris', n: 70, life: [0.7, 1.7], size: [0.06, 0.04], speed: [3, 11], dir: 'hemi', spread: 1, grav: 9.8, bounce: 0, radius: 0.3, color: DROP }, { sprite: 'debris', n: 14, life: [1, 2.2], size: [0.12, 0.1], speed: [3, 9], dir: 'hemi', spread: 0.9, grav: 9.8, bounce: 0.15, spin: 9, color: [[0, 0x6a0c0a, 1], [1, 0x3c0606, 1]] }],
  x_gore_drip: [{ sprite: 'debris', n: 2, life: [0.4, 0.9], size: [0.04, 0.03], speed: [0.2, 1], dir: 'sphere', spread: 1, grav: 9.8, bounce: 0, color: DROP }],
  x_gore_spurt: [{ sprite: 'debris', n: 13, life: [0.35, 0.8], size: [0.045, 0.03], speed: [2.4, 4.6], dir: 'fwd', spread: 0.16, grav: 9.8, bounce: 0, color: DROP }, { sprite: 'puff', n: 1, life: [0.2, 0.4], size: [0.08, 0.26], speed: [1, 2], dir: 'fwd', spread: 0.2, drag: 3, color: MIST }],
  x_gore_land: [{ sprite: 'debris', n: 9, life: [0.25, 0.55], size: [0.04, 0.03], speed: [1, 3], dir: 'hemi', spread: 1, grav: 9.8, bounce: 0, color: DROP }],
};
export const ext: Ext<object> = {
  id: 'gore', name: 'Blood', blurb: 'Wounds bleed, and the ground keeps the stains.', state: () => ({}), probe: () => ({}),
  view: { init(v) { v.mem.m = build(v); }, frame(v, w) {
    const m = v.mem.m as Mem, B = BLOOD; m.now.value = w.time; if (!B.length) return; for (let i = 0; i < B.length; i += 6) { const k = m.n++ % MAX, s = B[i + 3]; m.f.setXYZW(k, B[i], B[i + 1], B[i + 2], s); m.t.setXYZW(k, w.time, B[i + 4], Math.random(), B[i + 5]); m.f.addUpdateRange(k * 4, 4); m.t.addUpdateRange(k * 4, 4); if (B[i + 4] === 0) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) PRESS.push(B[i] + x * 0.8, B[i + 1] + z * 0.8, 200); }
    B.length = 0; m.f.needsUpdate = m.t.needsUpdate = true; (m.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.min(MAX, m.n);
  } },
};
