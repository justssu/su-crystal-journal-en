// The castle window: the owner's own drawing (public/crystal/pencere.webp) stands in front, untouched; behind it old wavy panes and her artwork.
// What is added round her drawing is only depth and light: a thickness behind it, its shadow on the picture, sparks that wander over crystal
// and chrome, and light in the palette of the moment. One shared WebGL context paints every window (journal and desktop tools).
import { adlar, cizerAc, type Cizer } from './isci';
import { acildi, perdeVar } from './perde';
import { sekiz } from './palet';
import type { Sira } from './uclu';

const VS = `#version 300 es
in vec2 q;void main(){gl_Position=vec4(q,0.,1.);}`;
const FS = `#version 300 es
precision highp float;out vec4 o;
uniform sampler2D uA,uB,uC;uniform vec2 uS;uniform float uK,uT,uMix,uArt,uSeed,uDim;uniform vec2 uAs;uniform vec3 uP[8];
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return .62*n2(p)+.28*n2(p*2.03+7.3)+.10*n2(p*4.1+3.1);}
vec3 pal(float t){t=fract(t)*8.;float i=floor(t);return mix(uP[int(i)],uP[int(mod(i+1.,8.))],smoothstep(0.,1.,t-i));}
// everything is measured in widths of her drawing: x -.5 … .5, y 0 … 1.5
const float SP=.526,YB=1.43;
float ell(vec2 z,vec2 r){float a=length(z/r),b=length(z/(r*r));return a*(a-1.)/max(b,1e-3);}
float kemer(vec2 z,float a,float b,float yb){return z.y>SP?max(abs(z.x)-a,z.y-yb):ell(vec2(z.x,z.y-SP),vec2(a,b));}
vec4 cer(vec2 z,float lod){vec2 e=min(vec2(.5-abs(z.x),.75-abs(z.y-.75)),vec2(.05))/.05;return textureLod(uC,vec2(z.x+.5,z.y/1.5),lod)*(lod>3.5?clamp(e.x+.6,0.,1.)*clamp(e.y+.6,0.,1.):step(-.002,min(e.x,e.y)));}
vec3 liquid(vec2 p){vec2 q=p*1.7+uSeed*7.3;float t=uT*.075;vec2 w=vec2(fb(q*1.1+vec2(t,.3*t)),fb(q*1.1+vec2(5.2,1.3-t)));vec2 z=vec2(fb(q+2.9*w+vec2(1.7,9.2+t*.6)),fb(q+2.9*w+vec2(8.3-t*.5,2.8)));
 float f=fb(q*.9+2.7*z+t*.3);return pal(f*1.55+.22*w.x+uT*.012)*(.72+.5*z.y);}
const vec4 I=vec4(-.39,.24,.78,1.20); // the opening
vec2 cov(vec2 p,float a){vec2 z=(p-I.xy)/I.zw-.5;float b=I.z/I.w;z*=a>b?vec2(b/a,1.):vec2(1.,a/b);z*=.94+.03*sin(uT*.11);z+=vec2(sin(uT*.07),cos(uT*.09))*.012;return clamp(z+.5,.002,.998);}
vec3 art(vec2 p,float lod){if(uArt<.5)return liquid(p);
 vec2 m=I.xy+I.zw*vec2(.5+.35*sin(uSeed*9.),.5+.3*cos(uSeed*7.)),dl=p-m;float R=1.7,r=uMix*R,l=length(dl)+.10*(n2(p*9.+uT*.4)-.5),ring=exp(-pow((l-r)/.075,2.))*step(.001,uMix)*step(uMix,.999);
 p+=normalize(dl+.001)*ring*.07*sin((l-r)*52.);vec3 a=textureLod(uA,cov(p,uAs.x),lod).rgb,b=textureLod(uB,cov(p,uAs.y),lod).rgb;
 return mix(b,a,uMix>=.999?1.:smoothstep(r+.01,r-.06,l))*(1.+.5*ring);}
float yildiz(vec2 z,vec2 c,float s,float f){float a=pow(max(sin(uT*.55+f*2.4),0.),9.);vec2 d=(z-c)/s;float l=length(d);return a*(exp(-l*l*30.)+.75*exp(-abs(d.x)*30.)*smoothstep(1.,0.,abs(d.y))+.75*exp(-abs(d.y)*30.)*smoothstep(1.,0.,abs(d.x))+.18*exp(-l*l*5.));}
void main(){vec2 p=vec2(gl_FragCoord.x,uS.y*uK-gl_FragCoord.y)/uK;float W=min(uS.x,uS.y/1.5)*.955;vec2 z=(p-vec2(uS.x*.5,(uS.y-W*1.5)*.45))/W;float px=1./(W*uK);
 float lodP=log2(max(1024.*px,1.));vec4 c=vec4(0.);
 // the shadow the whole window throws on the page
 float sh=max(cer(z-vec2(.012,.022),5.).a,smoothstep(.03,-.03,kemer(z-vec2(.012,.022),.382,.279,YB)));c=vec4(0.,0.,0.,.42*sh);
 float d=kemer(z,.382,.279,YB);
 if(d<.004){ // the panes: four pieces of old glass, thick at their edges
  float di=kemer(z,.330,.232,1.37),bx=abs(z.x)-.011,by=abs(z.y-.841)-.009,dp=max(di,-min(bx,by));
  vec2 g=dp==di?normalize(z.y>SP?(abs(z.x)-.330>z.y-1.37?vec2(sign(z.x),0.):vec2(0.,1.)):vec2(z.x,(z.y-SP)*2.)+1e-4):bx<by?vec2(-sign(z.x),0.):vec2(0.,-sign(z.y-.841));
  float bv=.036,sl=1.-clamp(-dp/bv,0.,1.);vec2 wv=vec2(n2(z*7.+uT*.10),n2(z*7.+19.-uT*.08))-.5;vec2 of=-g*pow(sl,1.6)*bv*1.9+wv*.030;
  vec3 a=art(z+of,0.)*(1.-uDim);float up=dot(g,normalize(vec2(-.45,-.85)));a*=1.-.40*pow(sl,1.4)*max(-up,0.)*step(.01,sl);a+=mix(vec3(1.),pal(z.y*.5+uT*.02),.55)*(.42*pow(sl,2.2)*max(up,0.)+.5*smoothstep(.0045,.0008,abs(dp+.0045))*(.3+.7*max(up,0.)));
  float x=fract((z.x*.86+z.y*.5)*.8-uT*.028+wv.x*.1);a+=vec3(1.)*(.11*smoothstep(.10,.13,x)*smoothstep(.33,.30,x)+.08*smoothstep(.36,.375,x)*smoothstep(.42,.405,x))*(1.-uDim*.6);
  // her frame stands in front of the glass: it throws a soft shadow on the picture, nearer and farther
  a*=1.-.50*cer(z-vec2(.016,.024),4.).a;a*=1.-.34*cer(z-vec2(.007,.011),2.2).a;a*=mix(.62,1.,smoothstep(0.,.13,-di));
  float al=smoothstep(.004,-.002,d);c=vec4(a,1.)*al+c*(1.-al);}
 // the thickness of the frame: the same outline a little deeper, in dark metal of the palette
 vec3 dk=pal(z.y*.45+.1+uT*.012);for(int i=4;i>=1;i--){float f=float(i);vec2 e=vec2(.0021,.0030)*f;float a=smoothstep(.12,.7,cer(z-e,lodP).a);vec3 m=dk*mix(.62,.20,f/4.)+.10*(1.-f/4.);c=vec4(m,1.)*a+c*(1.-a);}
 // her drawing itself, with light moving over it
 vec4 k=cer(z,lodP);float a=smoothstep(.05,.62,k.a);
 if(a>.002){vec3 t=k.rgb/max(k.a,.02);vec3 w=vec3(.3,.59,.11);float e=2.2/1024.;float lx=dot(cer(z+vec2(e,0.),lodP+1.).rgb-cer(z-vec2(e,0.),lodP+1.).rgb,w),ly=dot(cer(z+vec2(0.,e),lodP+1.).rgb-cer(z-vec2(0.,e),lodP+1.).rgb,w),L=dot(t,w);
  float ex=cer(z+vec2(.012,0.),3.).a-cer(z-vec2(.012,0.),3.).a,ey=cer(z+vec2(0.,.012),3.).a-cer(z-vec2(0.,.012),3.).a; // broad roundness from its outline
  vec3 n=normalize(vec3(-vec2(lx,ly)*1.6-vec2(ex,ey)*1.3,1.));
  vec3 P1=pal(z.y*.42+z.x*.25-uT*.03),P2=pal(z.y*.42-z.x*.35+.5-uT*.022);
  t*=mix(vec3(1.),P1*1.25+.30,.50);                                    // it stands in the light of the palette
  t*=.86+.30*dot(n,normalize(vec3(-.5,-.75,.8)));
  vec3 l1=normalize(vec3(cos(uT*.42)*.9,sin(uT*.42)*.7-.25,.75)),l2=normalize(vec3(-cos(uT*.31+1.)*.9,.6*sin(uT*.31),.7));
  t+=mix(vec3(1.),P2,.35)*pow(max(dot(n,normalize(l1+vec3(0.,0.,1.))),0.),42.)*.55*smoothstep(.25,.8,L);
  t+=P2*pow(max(dot(n,normalize(l2+vec3(0.,0.,1.))),0.),18.)*.42*smoothstep(.15,.7,L);
  float b=fract((z.x*.9+z.y*.55)*.62-uT*.062);t+=mix(vec3(1.),P1,.4)*exp(-pow((b-.5)/.030,2.))*.75*smoothstep(.35,.9,L); // a gleam passes over it
  float rim=clamp((cer(z,0.).a-cer(z+vec2(.010,.012),3.2).a)*1.4,0.,1.);t+=P2*rim*.75;                                 // light of the palette on its rim
  vec2 id=floor(z*95.);float tw=hash(id);vec2 q=fract(z*95.)-.5;t+=vec3(1.)*step(.80,tw)*pow(max(sin(uT*1.6+tw*90.),0.),14.)*exp(-dot(q,q)*22.)*smoothstep(.45,.85,L)*1.4; // dust of sparks in the crystal
  c=vec4(clamp(t,0.,1.)*a,a)+c*(1.-a);}
 // stars on her crystal balls and drops, one after another
 float s=yildiz(z,vec2(-.025,.150),.16,0.)+yildiz(z,vec2(-.430,.385),.12,1.)+yildiz(z,vec2(.392,.385),.12,2.)+yildiz(z,vec2(-.385,1.275),.14,3.)+yildiz(z,vec2(.350,1.275),.14,4.)+yildiz(z,vec2(-.02,1.375),.12,5.)+yildiz(z,vec2(-.008,.340),.10,6.)+yildiz(z,vec2(0.,.838),.13,7.);
 c.rgb+=mix(vec3(1.),pal(z.y*.4+uT*.02),.25)*s;c.a=max(c.a,min(s,1.));
 o=vec4(clamp(c.rgb,0.,1.),clamp(c.a,0.,1.));o.rgb=min(o.rgb,o.a);
}`;

export type Kare = { src: string; tex: WebGLTexture; a: number };
type Cam = { a?: Kare | null; b?: Kare | null; mix: number; w: number; h: number; k: number; t: number; dim: number; seed: number };
let gl: WebGL2RenderingContext | null = null, ci: Cizer | null = null, yok = false, U: Record<string, WebGLUniformLocation | null> = {}, bos: WebGLTexture | null = null, cerceve: WebGLTexture | null = null, GW = 0, GH = 0;
const kareler = new Map<string, Kare>();
/** in line with the pictures of the window that are still under way (isci.ts) */
export const camSira: Sira = { sonra: (f) => (ci ? ci.sonra(f) : f()), enSon: (f) => (ci ? ci.enSon(f) : f()) };
export const camSon = () => ci?.tasi([]);
function init() {
  if (gl) return gl; if (yok) return null; kareler.clear(); cerceve = null; GW = GH = 0; ci = cizerAc({ premultipliedAlpha: true, antialias: false }, () => { ci = null; gl = null; }); if (!ci) { yok = true; return null; } gl = ci.gl; const g = gl, P = g.createProgram()!;
  for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]] as const) { const x = g.createShader(t)!; g.shaderSource(x, s); g.compileShader(x); g.attachShader(P, x); }
  g.bindAttribLocation(P, 0, 'q'); g.linkProgram(P); ci.bak(P); g.useProgram(P); U = {}; for (const n of adlar(VS, FS)) U[n] = g.getUniformLocation(P, n);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  bos = g.createTexture(); g.bindTexture(g.TEXTURE_2D, bos); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0])); void cerceveYukle(); return gl;
}
const doku = (g: WebGL2RenderingContext, c: TexImageSource, premul: boolean) => { const t = g.createTexture()!; g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premul); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return t; };
async function cerceveYukle() { const im = new Image(); im.src = document.documentElement.classList.contains('arac') ? '/crystal/pencere.webp' : `${import.meta.env.BASE_URL}crystal/pencere.webp`; try { await im.decode(); } catch { return; } if (gl) cerceve = doku(gl, im, true); }
/** her picture as light behind the glass (kept: the last eight) */
export async function kareOf(src: string): Promise<Kare | null> {
  const old = kareler.get(src); if (old && gl) return old; const im = new Image(); im.crossOrigin = 'anonymous'; im.src = src; try { await im.decode(); } catch { return null; } await acildi; const g = init(); if (!g) return null; // the notebook first
  const s = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * s)); c.height = Math.max(1, Math.round(im.naturalHeight * s)); c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
  const n = { src, tex: doku(g, c, false), a: c.width / c.height }; kareler.set(src, n); if (kareler.size > 8) { const [k, v] = kareler.entries().next().value as [string, Kare]; kareler.delete(k); g.deleteTexture(v.tex); } return n;
}
/** paints the window on `to`; it lies there when `camSira` has come to it */
export function camCiz(to: CanvasRenderingContext2D, c: Cam): boolean {
  const g = perdeVar() ? null : init(); if (!g || !ci || !cerceve) return false; const W = Math.round(c.w * c.k), H = Math.round(c.h * c.k); if (W < 2 || H < 2) return false; if (GW !== W || GH !== H) { GW = W; GH = H; ci.boy(W, H); } ci.sonra(() => { const v = to.canvas; if (v.width !== W || v.height !== H) { v.width = W; v.height = H; } });
  g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); const a = c.a ?? null, b = c.b ?? a;
  [a?.tex ?? bos, b?.tex ?? bos, cerceve].forEach((t, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(U[['uA', 'uB', 'uC'][i]], i); }); g.activeTexture(g.TEXTURE0);
  g.uniform2f(U.uS, c.w, c.h); g.uniform2f(U.uAs, a?.a ?? 1, b?.a ?? 1);
  const f: [string, number][] = [['uK', c.k], ['uT', c.t], ['uMix', c.mix], ['uArt', a ? 1 : 0], ['uSeed', c.seed], ['uDim', c.dim]]; for (const [n, v] of f) g.uniform1f(U[n], v);
  g.uniform3fv(U.uP, sekiz()); g.drawArrays(g.TRIANGLES, 0, 3);
  ci.tasi([[to, 0, 0, W, H, 0, 0]]); return true;
}
let dur = false; export const camDur = (v: boolean) => { dur = v; }; export const camDurdu = () => dur;
