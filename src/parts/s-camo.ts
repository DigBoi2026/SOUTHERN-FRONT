// Vehicle, soldier and prop surfaces: team camouflage, dust, battle damage, tracks, glass and lamps.
//
// The brief here is the opposite of real camouflage. A pattern exists to break up a silhouette; a player needs that
// silhouette whole. So the pattern is at full strength only when the camera is close enough to enjoy it. With distance it
// collapses to one mean colour per team, and the two means sit far apart in hue AND in lightness (warm sand against cold
// slate), which also holds up for red-green colour-blind players and against green, straw or red ground.
// Green is never trusted to carry identity: the olive leans to khaki and is always the minority of what the eye averages.
//
// Colours are written as sRGB hex and baked to linear literals.

const lin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const C = (hex: number) => `vec3(${[hex >> 16 & 255, hex >> 8 & 255, hex & 255].map(v => lin(v).toFixed(5)).join(',')})`;

export const VEHICLE_GLSL: string = /* glsl */`
struct VhSurf { vec3 albedo; float rough; float metal; vec3 emissive; float height; };

float vh_hash1(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec3 vh_hash3(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }

/* Value noise, 0..1, smooth. */
float vh_noise(vec3 p){
  vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); vec2 e=vec2(0.0,1.0);
  return mix(mix(mix(vh_hash1(i),vh_hash1(i+e.yxx),f.x),mix(vh_hash1(i+e.xyx),vh_hash1(i+e.yyx),f.x),f.y),
             mix(mix(vh_hash1(i+e.xxy),vh_hash1(i+e.yxy),f.x),mix(vh_hash1(i+e.xyy),vh_hash1(i+e.yyy),f.x),f.y),f.z);
}
/* Two octaves on rotated axes, so blobs do not line up with the hull. */
float vh_fbm(vec3 p){
  p=vec3(0.80*p.x-0.60*p.z,p.y,0.60*p.x+0.80*p.z);
  return vh_noise(p)*0.68+vh_noise(vec3(p.y*0.7+p.z*0.7,p.x,p.z*0.7-p.y*0.7)*2.13+17.3)*0.32;
}
float vh_lum(vec3 c){ return dot(c,vec3(0.2126,0.7152,0.0722)); }
/* Antialiased threshold: soft is the painted edge, aa the pixel footprint in noise units. */
float vh_edge(float t,float x,float soft,float aa){ float w=soft+aa; return smoothstep(t-w,t+w,x); }
float vh_tri(float x){ return abs(fract(x)-0.5)*2.0; }

/* Australia. q is in pattern cells, px the pixel footprint in the same units. Weights: x olive (base), y tan, z brown. */
vec3 vh_aus(vec3 q,float px,float desert){
  vec3 olive=mix(${C(0x66603f)},${C(0xb07f4c)},desert);
  vec3 tan_=mix(${C(0xb09a6c)},${C(0xd3ae78)},desert);
  vec3 brown=mix(${C(0x4f3e2b)},${C(0x74482c)},desert);
  vec3 w=q+0.55*(vec3(vh_noise(q*0.8+3.1),vh_noise(q*0.8+41.7),vh_noise(q*0.8+77.2))-0.5);
  float a=vh_fbm(w*vec3(1.0,1.45,0.85)),b=vh_fbm(w*vec3(0.9,1.5,1.0)+vec3(31.4,7.7,58.2));
  vec3 c=mix(olive,tan_,vh_edge(0.515,a,0.022,px));
  return mix(c,brown,vh_edge(0.575,b,0.022,px));
}
/* What the pattern averages to, with a push toward sand so the team reads warm and light far away. */
vec3 vh_ausMean(float desert){ return mix(${C(0x8d7a4e)},${C(0xcbab7c)},desert); }

/* Meridian Pact: straight-edged shards (a jittered cell pattern cut by the surface) crossed by broken near-black bands. */
vec3 vh_pact(vec3 q,float px,float desert){
  vec3 light=mix(${C(0x9aa1a7)},${C(0xa9aeb1)},desert),mid=${C(0x6c757d)},slate=${C(0x48515a)},dark=${C(0x1d2024)};
  /* A shear stretches the cells into long diagonal splinters. */
  vec3 s=vec3(q.x+q.y*0.55,q.y*1.25-q.z*0.45,q.z*0.62+q.x*0.35);
  vec3 i=floor(s-0.5); float d1=9.0,d2=9.0,h1=0.0,h2=0.0;
  for(int k=0;k<8;k++){
    vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1); vec3 c=i+o; vec3 h=vh_hash3(c+5.0); vec3 d=c+0.2+0.6*h-s;
    float m=dot(d,d),t=fract(h.x*7.0+h.y*3.0+h.z*11.0);
    if(m<d1){ d2=d1; h2=h1; d1=m; h1=t; } else if(m<d2){ d2=m; h2=t; }
  }
  vec3 c1=h1<0.36?light:(h1<0.74?mid:slate),c2=h2<0.36?light:(h2<0.74?mid:slate);
  vec3 c=mix(mix(c1,c2,0.5),c1,smoothstep(0.0,0.012+px*1.6,d2-d1));
  /* Dark bands: a sawtooth line folded on itself; every band is cut into lengths. */
  float along=dot(q,vec3(0.42,0.30,0.55)),v=dot(q,vec3(0.50,-0.74,0.44))*0.72+0.34*vh_tri(along)+0.10*vh_tri(along*2.7+0.3);
  float id=floor(v),f=abs(fract(v)-0.5),wd=0.09+0.10*vh_hash1(vec3(id,floor(along*0.8+id*0.37),3.0));
  return mix(c,dark,1.0-vh_edge(wd,f,0.004,px));
}
vec3 vh_pactMean(float desert){ return mix(${C(0x566069)},${C(0x5a656f)},desert); }

/* Team pattern over the modeller's vertex colour. cell = metres per pattern cell. */
vec3 vh_camo(vec3 vcol,vec3 lp,float cell,float seed,float team,float desert,float viewDist,float nearD,float farD){
  float isP=step(0.5,team); vec3 mean=isP>0.5?vh_pactMean(desert):vh_ausMean(desert);
  float fade=smoothstep(nearD,farD,viewDist); vec3 c=mean;
  if(fade<0.995){
    vec3 q=lp/cell+vec3(seed*61.0,seed*23.0,seed*97.0)+vec3(7.0); float px=viewDist*0.0009/cell;
    c=mix(isP>0.5?vh_pact(q,px,desert):vh_aus(q,px,desert),mean,fade);
  }
  /* Paint colour from the model only shades the pattern: darker hatches and lighter plates survive, hue belongs to the team. */
  float k=clamp(vh_lum(vcol)/mix(0.148,0.158,isP),0.12,2.4); k=mix(1.0,k,0.8);
  return min(c*k,vec3(0.72));
}

/* Fresh dust colour: red on desert maps, pale straw-grey elsewhere. */
vec3 vh_dustCol(float desert){ return mix(${C(0x93825f)},${C(0xa0623a)},desert); }

VhSurf vh_surface(int mat,vec3 vcol,vec2 uv,vec3 lp,vec3 ln,float seed,float team,float desert,float dirt,float damage,float scroll,float night,float viewDist){
  VhSurf s; s.albedo=vcol; s.rough=0.7; s.metal=0.0; s.emissive=vec3(0.0); s.height=0.0;
  desert=clamp(desert,0.0,1.0); dirt=clamp(dirt,0.0,1.0); damage=clamp(damage,0.0,1.0); night=clamp(night,0.0,1.0); ln=normalize(ln+vec3(0.0,1e-5,0.0));
  vec3 sp=lp+seed*vec3(19.0,7.0,13.0);
  float detail=1.0-smoothstep(18.0,55.0,viewDist);          /* centimetre-scale marks */
  float broad=vh_fbm(sp*0.95+11.0);                          /* metre-scale weathering, scorch and dust all share it */
  float fine=detail>0.0?mix(0.5,vh_noise(sp*9.0),detail):0.5;
  float grit=detail>0.0?mix(0.5,vh_noise(sp*41.0),1.0-smoothstep(6.0,22.0,viewDist)):0.5;
  dirt*=team>0.5?0.22:1.0;                                   /* the Pact keeps its kit clean, and its tanks ride above the dust */
  float up=max(ln.y,0.0),dustCap=0.55,scorchCap=1.0;

  if(mat==0){                                                /* PAINT */
    s.albedo=vh_camo(vcol,lp,1.05,seed,team,desert,viewDist,45.0,135.0);
    s.albedo*=0.93+0.14*broad; s.albedo*=0.97+0.06*grit; s.rough=0.70+0.12*(broad-0.5)+0.10*(grit-0.5);
    /* Rain streaks: narrow in plan, long in height, only on upright faces. */
    if(detail>0.0){ float st=vh_noise(vec3(sp.x*13.0,sp.y*0.9,sp.z*13.0)); s.albedo*=1.0-0.20*detail*(1.0-abs(ln.y))*smoothstep(0.60,0.85,st); }
    /* Chips gather in patches; each has a dark primer rim and a bright middle. */
    if(detail>0.0){
      float w=vh_noise(sp*17.0)*0.62+vh_noise(sp*39.0)*0.38+0.50*(broad-0.62)+0.04*damage;
      float rim=smoothstep(0.735,0.755,w)*detail,core=smoothstep(0.765,0.79,w)*detail;
      s.albedo=mix(s.albedo,${C(0x3b2e25)},rim*0.8); s.albedo=mix(s.albedo,${C(0x8b8a86)},core*0.8);
      s.rough=mix(s.rough,0.42,core); s.metal=core*0.55; s.height-=0.0008*rim;
      s.height+=0.0006*(grit-0.5)*smoothstep(0.6,0.9,ln.y);  /* anti-slip grit on decks */
    }
    /* Our vehicles are old. Paint gone chalky, rust eating out from sills, seams and flat decks where water sits, and running down from it. The Pact's are new. */
    if(team<0.5){
      float worn=0.75+0.5*fract(seed*7.31); float lum=dot(s.albedo,vec3(0.3,0.59,0.11)); s.albedo=mix(s.albedo,vec3(lum)*vec3(1.16,1.12,1.02),0.20*worn*(0.4+0.6*up+0.4*broad));
      float eat=vh_fbm(sp*2.3+47.0)+0.26*(vh_noise(sp*7.5)-0.5)+0.20*(vh_noise(sp*23.0)-0.5)*detail+0.10*(1.0-smoothstep(0.5,1.7,lp.y))+0.02*up;
      float lim=0.745-0.05*worn; float rim=smoothstep(lim-0.06,lim,eat),rust=smoothstep(lim,lim+0.05,eat);
      float run=(1.0-abs(ln.y))*smoothstep(0.58,0.86,vh_noise(vec3(sp.x*7.0,sp.y*0.55,sp.z*7.0)))*smoothstep(0.44,0.62,broad)*0.55;
      vec3 rc=mix(${C(0x3d231a)},${C(0x8c4f2d)},clamp(0.15+0.9*vh_noise(sp*4.3+5.0)+0.3*(grit-0.5),0.0,1.0));
      s.albedo=mix(s.albedo,s.albedo*vec3(0.86,0.70,0.56),max(rim,run)*0.75); s.albedo=mix(s.albedo,${C(0x744a30)},run*0.55); s.albedo=mix(s.albedo,rc,rust*0.9);
      s.rough=mix(s.rough,0.95,rust); s.metal*=1.0-rust; s.height-=0.0014*rust*detail;
    }
  } else if(mat==1){                                         /* RUBBER: tyres turn with the ground, boots and pads do not move */
    s.rough=0.88; s.albedo=vcol*(0.85+0.3*fine);
    float wall=smoothstep(0.75,0.95,abs(ln.x)); float t=1.0-smoothstep(25.0,60.0,viewDist);
    if(t>0.0&&scroll!=0.0){ float lug=smoothstep(0.30,0.46,vh_tri((uv.x-scroll)*5.2+abs(vh_tri(uv.y*2.6)-0.5)*0.9)); s.height+=0.012*lug*t*(1.0-wall); s.albedo*=mix(1.0,0.62+0.5*lug,t*(1.0-wall)); }
    dustCap=0.72; scorchCap=0.7;
  } else if(mat==2){                                         /* METAL */
    s.albedo=vcol*(0.88+0.24*fine); s.metal=0.55; s.rough=0.46+0.16*(broad-0.5)+0.12*(grit-0.5); dustCap=0.34;
    if(team<0.5){ float r=smoothstep(0.50,0.68,broad+0.18*(fine-0.5)); s.albedo=mix(s.albedo,${C(0x6b412a)}*(0.6+0.8*fine),r*0.6); s.metal*=1.0-r*0.8; s.rough=mix(s.rough,0.92,r); }
  } else if(mat==3){                                         /* GLASS */
    s.albedo=min(vcol*0.22,vec3(0.030,0.036,0.042))+vec3(0.004,0.006,0.008); s.rough=0.06+0.05*broad; dustCap=0.26;
  } else if(mat==4){                                         /* LIGHT: a lens by day, a lamp by night, dead once the wiring burns */
    float live=1.0-smoothstep(0.55,0.75,damage); vec3 hue=vcol/max(max(vcol.r,max(vcol.g,vcol.b)),0.05);
    s.albedo=vcol*0.6; s.rough=0.18; s.emissive=mix(vcol,hue,0.35)*(0.55+6.5*night)*live; dustCap=0.10;
  } else if(mat==5){                                         /* FABRIC: the same families at the scale of a sleeve */
    s.albedo=vh_camo(vcol,lp,0.15,seed,team,desert,viewDist,14.0,48.0); s.rough=0.94;
    if(detail>0.0){
      float weave=vh_noise(sp*vec3(260.0,190.0,260.0)); float n=1.0-smoothstep(2.0,9.0,viewDist);
      float fold=vh_noise(sp*vec3(11.0,17.0,11.0)); s.albedo*=mix(1.0,0.82+0.36*fold,detail*0.7)*mix(1.0,0.9+0.2*weave,n); s.height+=0.006*fold*detail;
    }
    dustCap=0.38; scorchCap=0.75;
  } else if(mat==7){                                         /* TRACK: links along uv.y; the lower run stays put on the ground */
    float t=1.0-smoothstep(28.0,85.0,viewDist),y=(uv.y+scroll)/0.165,f=fract(y),x=uv.x/0.30;
    float gap=smoothstep(0.03,0.09,f)*(1.0-smoothstep(0.91,0.97,f)); float bar=smoothstep(0.30,0.38,f)*(1.0-smoothstep(0.62,0.70,f));
    float side=smoothstep(0.05,0.13,fract(x))*(1.0-smoothstep(0.87,0.95,fract(x)));
    float h=gap*(0.35+0.65*bar*side); float wear=bar*side*(0.6+0.4*fine);
    s.albedo=mix(vcol*0.95,mix(vcol*0.30,vcol*1.15,h)+${C(0x77726a)}*wear*0.55,t); s.metal=mix(0.25,0.60*wear,t); s.rough=mix(0.72,0.80-0.34*wear,t); s.height+=0.022*h*t;
    /* Soil packs into the recesses and is scraped off the bars. */
    s.albedo=mix(s.albedo,vh_dustCol(desert)*0.55,dirt*0.55*mix(0.45,1.0-h,t)*smoothstep(0.25,0.65,broad+0.15)); dustCap=0.30; scorchCap=0.75;
  } else {                                                   /* FLAT and anything unknown: the colour the modeller chose */
    s.albedo=vcol*(0.95+0.10*fine); s.rough=0.66; dustCap=0.24; scorchCap=0.8;
  }

  /* Dust: thrown up from the wheels, settled on what faces the sky. Capped, because dust paints both teams the same colour. */
  float low=1.0-smoothstep(0.15,1.45,lp.y+0.55*(broad-0.5)); low=low*low*(1.0-0.35*up);
  float settled=smoothstep(0.55,0.95,ln.y)*smoothstep(0.30,0.75,broad)*0.42;
  float dust=clamp((low+settled)*(0.75+0.5*fine)*dirt*1.35,0.0,1.0); dust=min(dust,dustCap+0.10*(broad-0.5));
  dust*=1.0-0.35*smoothstep(70.0,150.0,viewDist);
  s.albedo=mix(s.albedo,vh_dustCol(desert)*(0.85+0.3*broad),dust); s.rough=mix(s.rough,0.96,dust); s.metal*=1.0-dust;

  if(damage>0.001){
    /* Hits: soot spreads from a few seats and grows with damage. Heat burns paint off in the middle of the worst ones. */
    float heat=vh_fbm(sp*1.35+vec3(83.0,29.0,51.0))+0.10*(fine-0.5);
    float limit=mix(0.74,0.31,smoothstep(0.0,0.95,damage)); float soot=smoothstep(limit,limit+0.13,heat)*scorchCap*smoothstep(0.02,0.20,damage)*(1.0-0.30*smoothstep(70.0,150.0,viewDist));
    if(mat==4) soot*=0.5;
    s.albedo=mix(s.albedo,s.albedo*0.10+vec3(0.005),soot*0.94); s.rough=mix(s.rough,0.93,soot); s.metal*=1.0-soot;
    float bare=0.0;
    if(mat==0||mat==2||mat==6){
      float m=heat+0.26*(vh_noise(sp*6.3+7.0)-0.5)+0.20*(vh_noise(sp*23.0)-0.5)*detail; bare=smoothstep(limit+0.275,limit+0.300,m)*smoothstep(0.15,0.45,damage);
      vec3 steel=mix(${C(0x6c665c)},${C(0x4f3a2b)},smoothstep(0.35,0.75,fine*0.5+broad*0.5));
      s.albedo=mix(s.albedo,steel*(0.7+0.6*fine),bare*0.85); s.metal=mix(s.metal,0.5,bare); s.rough=mix(s.rough,0.52,bare); s.height-=0.0015*bare*detail;
    }
    if(mat==3){ float cr=vh_tri(dot(sp,vec3(5.1,3.7,4.3))+1.4*vh_noise(sp*5.0)); s.albedo+=vec3(0.16)*smoothstep(0.93,0.99,cr)*detail*smoothstep(0.25,0.6,damage); s.rough=mix(s.rough,0.55,soot); }

    /* Burnt out. A vehicle that is only knocked out arrives at 0.9 and keeps its colours, so engineers can see whose it is. */
    float burnt=smoothstep(0.91,1.0,damage);
    if(burnt>0.0&&mat!=5){
      float rust=smoothstep(0.36,0.84,vh_fbm(sp*vec3(1.7,1.1,1.7)+41.0)+0.16*(fine-0.5)+0.05*up);
      float ash=smoothstep(0.50,0.95,ln.y)*smoothstep(0.48,0.70,broad);
      vec3 rc=mix(${C(0x35221a)},${C(0x6e4429)},clamp(fine*1.3-0.15,0.0,1.0));
      vec3 w=mix(${C(0x17161a)}*(0.7+0.6*fine),rc,rust*((mat==1||mat==3)?0.12:0.72)); w=mix(w,${C(0x6d6963)},ash*0.42);
      w+=s.albedo*0.06; s.albedo=mix(s.albedo,w,burnt); s.metal*=1.0-burnt; s.rough=mix(s.rough,0.95,burnt); s.height+=0.002*(fine-0.5)*burnt*detail; s.emissive*=1.0-burnt;
    } else if(burnt>0.0){ s.albedo=mix(s.albedo,s.albedo*0.22+vec3(0.008),burnt); }
  }
  s.albedo=clamp(s.albedo,vec3(0.003),vec3(0.9)); s.rough=clamp(s.rough,0.05,1.0); s.metal=clamp(s.metal,0.0,1.0);
  return s;
}
`;
