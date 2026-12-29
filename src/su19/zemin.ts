// What lies under the leaves of the notebook when plain black is behind it: molten glass in the palette's OWN colours (owner, 24 Dec: not one colour, not
// darkened ones, soft as a gradient, under the glass; and it must really FLOW, a drifting gradient was not enough).
// Three things make it: a small velocity field carries the colours along, folds and swirls them (AKIS_FS, remembered from picture to picture); that stream
// swells and sinks like thick glass, so light bends through it and gathers under its crests (ZEMIN_FS); a finger pushes it aside and a click sends a wave.
import { PALETLER, PRIZMA, rgb } from './prizma';
import { an } from './palet';

type V = number[];
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** OKLab: colours mixed there keep their strength and do not turn grey */
const lab = (c: V): V => {
  const [r, g, b] = c.map((v) => lin(v / 255)), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const aci = (c: V) => ((Math.atan2(c[2], c[1]) * 180) / Math.PI + 360) % 360, renkli = (c: V) => Math.hypot(c[1], c[2]), fark = (a: V, b: V) => Math.abs(((aci(a) - aci(b) + 540) % 360) - 180);
/** six folds, each running from one colour of the picture into the next: up to twelve of them on the page (owner: more colours of every palette), all exact
 *  colours of the picture. Row: 6 where a fold begins, 6 where it ends, 6 lighter ones for the crest, 6 deeper ones for the depth, then where each fold lies (0 … 1) */
const katlar: V[][] = PRIZMA.map(([, on, zem], no) => {
  const hepsi = [...on.split(' '), ...zem.split(' ')].map((h) => lab(rgb(h))), sec: V[] = [];
  for (const [ton, isik] of [[20, 0.2], [11, 0.12], [6, 0.07]]) for (const c of [PALETLER[no].ses[0][0], ...PALETLER[no].canli].map(lab).concat(hepsi)) if (c[0] > 0.4 && (c[0] < 0.84 || renkli(c) > 0.1) && sec.length < 12 && (c[0] < 0.78 || sec.filter((s) => s[0] >= 0.78).length < 3) && sec.every((s) => (renkli(c) > 0.05 && renkli(s) > 0.05 && fark(s, c) > ton) || Math.abs(s[0] - c[0]) > isik)) sec.push(c);
  const sira = [...sec], n = sec.length; sec.sort((a, b) => aci(a) - aci(b));
  const i0 = sec.indexOf(sira[0]) - 5 + 5 * n, s = Array.from({ length: 12 }, (_, i) => sec[(i0 + i) % n]), A = s.filter((_, i) => i % 2 === 0), B = s.filter((_, i) => i % 2 === 1); // the leader lies across the middle of the page
  const yakin = (c: V, L: V[]) => [...L].sort((a, b) => fark(a, c) - fark(b, c))[0];
  const acik = A.map((c) => yakin(c, hepsi.filter((d) => d[0] > c[0] + 0.05 && renkli(d) > 0.02 && fark(d, c) < 62)) ?? c);
  const koyu = B.map((c) => yakin(c, hepsi.filter((d) => d[0] < c[0] - 0.1 && d[0] > Math.max(0.2, c[0] - 0.36) && renkli(d) > 0.05 && fark(d, c) < (c[0] > 0.7 ? 46 : 80))) ?? c);
  const pay = A.map((c, i) => 1 + (c === sira[0] || B[i] === sira[0] ? 0.4 : 0) - (c[0] > 0.8 && B[i][0] > 0.8 ? 0.3 : 0)), tum = pay.reduce((x, y) => x + y, 0); let at = 0; const yer = pay.map((v) => { const y = at / tum; at += v; return y; });
  return [...A, ...B, ...acik, ...koyu, yer.slice(0, 3), yer.slice(3)];
});

const ORTAK = `
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 gr(vec2 i){float a=6.28318*hs(i+.5);return vec2(cos(a),sin(a));}
float gn(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(dot(gr(i),f),dot(gr(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(gr(i+vec2(0,1)),f-vec2(0,1)),dot(gr(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y);}
`;
/** the stream: xy = how far the colour that is here now has been carried, zw = the push of a finger, dying away. One small picture, made from the one before */
export const AKIS_FS = `#version 300 es
precision highp float;out vec4 o;uniform sampler2D uSu;uniform vec2 uSize,uR;uniform float uT,uDt;uniform vec4 uIt[4];
${ORTAK}
float psi(vec2 p){return gn(p*.85+vec2(uT*.040,-uT*.023))*.42;}
void main(){vec2 u=gl_FragCoord.xy/uSize,p=(u-.5)*2.*uR;float e=.02;
 vec2 v=vec2(psi(p+vec2(0.,e))-psi(p-vec2(0.,e)),psi(p-vec2(e,0.))-psi(p+vec2(e,0.)))/(2.*e)*.36;
 vec4 h=texture(uSu,u);v+=h.zw;vec2 b=u-v*uDt/(2.*uR);vec4 s=texture(uSu,b);vec2 t=1.6/uSize;
 vec4 k=(texture(uSu,b+vec2(t.x,0.))+texture(uSu,b-vec2(t.x,0.))+texture(uSu,b+vec2(0.,t.y))+texture(uSu,b-vec2(0.,t.y)))*.25;s=mix(s,k,min(1.,uDt*7.)); // thick, not runny: no fine threads
 s.xy=(s.xy-v*uDt)*exp(-uDt/3.2);s.zw*=exp(-uDt*1.15);
 for(int i=0;i<4;i++){vec2 d=p-uIt[i].xy;s.zw+=uIt[i].zw*exp(-dot(d,d)/.030);}
 float n=length(s.zw);s.zw*=min(1.,1.1/max(n,1e-4));o=s;}`;
export const ZEMIN_FS = `#version 300 es
precision highp float;out vec4 o;uniform vec2 uSize,uR;uniform vec4 uYer;uniform float uT,uF,uKomp;uniform vec3 uA[24],uB[24];uniform vec2 uNo;uniform sampler2D uSu;uniform vec4 uDal[8];uniform int uDn;
${ORTAK}
// linear light, so glass and lamps add up as they do in a room
vec3 isik(vec3 c){float l=c.x+.3963377774*c.y+.2158037573*c.z,m=c.x-.1055613458*c.y-.0638541728*c.z,s=c.x-.0894841775*c.y-1.291485548*c.z;l*=l*l;m*=m*m;s*=s*s;
 return max(vec3(4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s),0.);}
vec3 ekran(vec3 r){r=mix(r,1.-exp(-r),smoothstep(.55,1.6,max(r.r,max(r.g,r.b))));return mix(12.92*r,1.055*pow(max(r,1e-5),vec3(1./2.4))-.055,step(.0031308,r));}
vec3 kar(vec3 a,vec3 b,float t){vec3 c=mix(a,b,t);float k=length(c.yz);c.yz*=mix(1.,mix(length(a.yz),length(b.yz),t)/max(k,.03),.6);return c;}
// the desktop tools keep no stream of their own: theirs is worked out from the clock, so all of them are windows on one and the same picture
vec2 su(vec2 p){if(uKomp<.5)return vec2(gn(p*.9+vec2(uT*.05,-uT*.031)),gn(p*.9+vec2(17.-uT*.037,uT*.043)))*.75;return texture(uSu,p/(2.*uR)+.5).xy;}
// the skin of the stream: broad swells that ride on it, and the waves a touch sends out
float dal(vec2 p){float h=0.;for(int i=0;i<uDn;i++){vec4 w=uDal[i];float r=length(p-w.xy),R=w.z*(.36-.026*w.z),s=.13+w.z*.05,x=(r-R)/s;h+=w.w*exp(-w.z*.80)*smoothstep(0.,.22,w.z)*exp(-x*x)*cos(x*1.5)*.42-w.w*.30*exp(-w.z*4.)*smoothstep(0.,.08,w.z)*exp(-r*r/.014);}return h;}
float yuk(vec2 p){vec2 l=p+su(p)*.35;float a=gn(l*1.15+vec2(uT*.040,uT*.024)+3.);return .5+.5*sin(a*3.4+uT*.20)+dal(p);}
// where the colours of the picture lie: each has its own pool, and all twelve travel through the page without end. c = the colour, a = its light, k = its depth
void renk(vec2 q,vec3 C[24],float n,float J,out vec3 c,out vec3 a,out vec3 k){vec2 T=uR*2.12;bool ya=uR.x>uR.y;vec4 s=vec4(0.);float kr=0.;a=vec3(0.);k=vec3(0.);
 for(int i=0;i<12;i++){int g=i/3,r=i%3;if((g&1)==1)r=2-r;float f=float(i);vec2 z=vec2((float(g)+.5)/4.,(float(r)+.5)/3.);if(!ya)z=z.yx;
  z+=(vec2(hs(vec2(n,f)),hs(vec2(f,n+3.)))-.5)*.13+.04*vec2(sin(uT*.09+f*2.4),cos(uT*.075+f*1.7))+uT*vec2(.0125,.0085);
  vec2 d=(fract(q/T-z+.5)-.5)*T;int m=i/2;vec3 e=(i&1)==0?C[m]:C[6+m];float w=exp(-dot(d,d)*J);s+=vec4(e,1.)*w;kr+=length(e.yz)*w;a+=C[12+m]*w;k+=C[18+m]*w;}
 c=s.xyz/s.w;kr/=s.w;a/=s.w;k/=s.w;float l=length(c.yz);c.yz*=mix(1.,kr/max(l,.02),.75);} // two colours meet without turning grey
vec3 cam(vec2 q,vec3 C[24],float n,float J,float h,float f){vec3 c,a,k;renk(q,C,n,J,c,a,k);c=kar(c,k,.80*smoothstep(.55,.0,h));c=kar(c,a,.20*smoothstep(.62,1.08,h)+f);return isik(c);}
void main(){vec2 u=gl_FragCoord.xy/uSize;
 vec2 p=(uYer.xy+u*uYer.zw-.5)*2.*uR;float e=.022,h=yuk(p),x1=yuk(p+vec2(e,0.)),x0=yuk(p-vec2(e,0.)),y1=yuk(p+vec2(0.,e)),y0=yuk(p-vec2(0.,e));
 vec2 g=vec2(x1-x0,y1-y0)/(2.*e);float l=(x1+x0+y1+y0-4.*h)/(e*e);
 vec3 N=normalize(vec3(-g*.30,1.)),L=normalize(vec3(-.50,-.62,.72)),H=normalize(L+vec3(0.,0.,1.));
 vec2 jx=vec2(.05,0.)+(su(p+vec2(.025,0.))-su(p-vec2(.025,0.)))*.62,jy=vec2(0.,.05)+(su(p+vec2(0.,.025))-su(p-vec2(0.,.025)))*.62;float J=max(length(jx),length(jy))/.05;J=(uKomp<.5?9.:10.)/(1.+max(J-1.,0.)*max(J-1.,0.)*3.); // where the stream is drawn thin its colours melt together: never a bundle of threads
 vec2 q=p+su(p)*.62-g*.060*(.6+.5*h); // thick glass: its colours are seen through the swelling, larger under a crest and squeezed at its foot
 float gl=pow(max(dot(N,H),0.),9.),f=.16*gl;
 float w=uF>0.?smoothstep(0.,1.,uF*1.7-.7*clamp(h,0.,1.)):0.;vec3 c=vec3(0.);if(w<1.)c+=cam(q,uA,uNo.x,J,h,f)*(1.-w);if(w>0.)c+=cam(q,uB,uNo.y,J,h,f)*w; // the next palette rises out of the hollows
 float dif=dot(N,L)/L.z;c*=mix(1.,clamp(dif,.35,1.6),.50); // it turns to the lamp and away from it
 c*=1.+.30*tanh(-l*.010); // light gathers under a crest, as it does under every lens
 float T=pow(max(dot(N,normalize(vec3(.55,.60,.58))),0.),3.);c*=1.+.30*T*smoothstep(.2,.9,h); // and leaves on the far side
 c+=mix(c/max(max(c.r,max(c.g,c.b)),.15),vec3(1.),.35)*gl*.07;
 float Y=dot(c,vec3(.2126,.7152,.0722));c*=Y>.24?(.24+(Y-.24)*.45)/Y:1.; // a yellow or a mint page stays deep enough for white words
 o=vec4(sqrt(clamp(ekran(c),0.,1.)),1.);}`;
const duz = katlar.map((k) => new Float32Array(k.slice(0, 24).flat()));
/** the clock of the desktop tools: the time of day itself, so all of them are at every moment windows on one and the same flowing picture */
export const aracSaat = (t = Date.now()) => (t / 1000) % 43200;
/** what the painting needs to know of this moment */
export function zeminAn(t?: number) { const { a, b, f } = an(t); return { A: duz[a], B: duz[b], no: [a + 1, b + 1] as [number, number], f }; }
/** the 24 colours of one palette (for the picture the phone widgets carry with them) */
export const zeminOf = (i: number) => duz[i];
