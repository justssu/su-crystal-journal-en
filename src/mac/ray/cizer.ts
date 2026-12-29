// The living part of the rails (Isler.tsx): five whirls of balls, and over the words the marbles of glass. They wear the liquid of the notebook (src/su19/zemin.ts), the very
// picture that flows through the glass of the other tools at the same moment (owner, 28 Dec): each ball takes the colour of the liquid at its place.
// Each marble turns by itself while it waits. When its task is done it rolls over the words (every letter is pressed flat under it), goes round the hole,
// deep in it and small, and out to the right; undone, the same way back. Everything hangs on one number, how far it is on its way, so it can turn round anywhere.
import { suYeri } from '../../su19/engine';
import { ZEMIN_FS, aracSaat, zeminAn } from '../../su19/zemin';
import ortak from './ortak.glsl?raw';
import tunel from './zemin.glsl?raw';
import krom from './krom.glsl?raw';
import cam from './bilye.glsl?raw';

export type Sira = { id: string; bitti: boolean } | null;
/** the picture in points: 338 x 354, lanes 50 apart; the marble waits at 43 and ends at 295, the hole is at 249.6 */
const W = 338, H = 354, N = 5, SOL = 43, SAG = 295, DELIK = 249.6, R = 17, SURE = 2.2, SOZ = 69;
const OLCU = '#version 300 es\nprecision highp float;precision highp int;\n' + ['NS_ 5', 'ORTA vec2(169.,-175.)', 'YARI vec2(161.,169.)', 'KOS 36.', 'KR 6.7', 'RY0 75.', 'ARA 50.', 'RR 6.', 'KAP vec4(148.,-42.,123.,16.)', 'TOP vec3(297.,-42.,14.5)', 'HX 249.6', 'SC 1.'].map((x) => `#define ${x}\n`).join('');
/** The colours and the light of the glass tools (glsl.ts, BLOK: derin, cSiv, cLev), taken over number by number, so the balls wear the very tones the question and the day wear at the same moment.
 *  sivi = the liquid at a place of the picture as the glass shows it, isik = the same as pure light, lin = from the colour of the screen to light */
const SIVI = `uniform sampler2D uSivi;uniform vec4 uKon;uniform float uT;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 lin(vec3 c){c=clamp(c,0.,1.);return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 derin(vec2 p){vec3 c=texture(uSivi,uKon.xy+vec2(p.x,-p.y)*uKon.zw).rgb;return c*c;}
vec3 sivi(vec2 p){vec3 c=derin(p);float g=dot(c,vec3(.3,.59,.11)),t=.27+.20*g;c=mix(vec3(g),c,1.12);if(g>t){c*=t/g;float y=clamp((min(c.r,c.g)-c.b)/max(t,.02),0.,1.);c*=vec3(1.+.16*y,1.-.17*y,1.+.25*y);}return max(c,0.);}
vec3 isik(vec2 p){vec3 l=derin(p)+.02;l/=max(max(l.r,max(l.g,l.b)),.05);return clamp(mix(vec3(dot(l,vec3(.3,.59,.11))),l,1.25),0.,1.);}
`;
/** room round the picture for the light the tool throws on the desktop */
const PAY = 34;

// ── the way of a marble: [x, y, size, how far it has rolled] from where it waits, evenly spaced ──
const YOL = (() => {
  const h = DELIK - SOL, son = SAG - SOL, P: [number, number, number][] = Array.from({ length: 60 }, (_, i) => [(i * (h - 26)) / 60, 0, 1]);
  for (let i = 0; i <= 240; i++) {
    const u = i / 240, a = Math.PI - u * 5 * Math.PI, s = Math.sin(Math.PI * u), b = 1 - 0.5 * Math.max(0, s) ** 0.8;
    P.push([h + (26 - 9 * s) * Math.cos(a), Math.max(0, b < 0.95 ? 18.3 - 19.21 * b : (18.3 - 17 * b) * 0.6) * Math.sin(a), b * (1 + 0.13 * s * Math.sin(a))]);
  }
  for (let i = 1; i <= 20; i++) P.push([h + 26 + ((son - h - 26) * i) / 20, 0, 1]);
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return (t: number): [number, number, number, number] => {
    const L = (t - (Math.sin(2 * Math.PI * t) / (2 * Math.PI)) * 0.45) * S[S.length - 1]; let a = 0, b = S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= L) a = m; else b = m; }
    const f = Math.min(1, Math.max(0, (L - S[a]) / Math.max(S[b] - S[a], 1e-6))); return [...[0, 1, 2].map((k) => P[a][k] + (P[b][k] - P[a][k]) * f), L] as [number, number, number, number];
  };
})();
/** a letter under the marble: d = how far the marble is past it, in its own radii */
const ezik = (d: number) => { if (d < -1 || d > 3.6) return 1; if (d < -0.2) { const u = (d + 1) / 0.8; return 1 - 0.84 * u * u * (3 - 2 * u); } if (d < 0.9) return 0.16; const t = (d - 0.9) / 2.7; return 1 - 0.84 * Math.cos(4.7 * t) * (1 - t) ** 1.5; };

type M3 = number[];
/** turned further by the angle w round its own length */
const don = (q: M3, x: number, y: number, z: number): M3 => {
  const w = Math.hypot(x, y, z); if (w < 1e-6) return q; x /= w; y /= w; z /= w; const c = Math.cos(w), s = Math.sin(w), t = 1 - c;
  const r = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c], o: M3 = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(r[i * 3] * q[j] + r[i * 3 + 1] * q[3 + j] + r[i * 3 + 2] * q[6 + j]); return o;
};

function tuval(kap: HTMLElement, koptu: () => void) {
  const c = document.createElement('canvas'); kap.append(c); const g = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!g) { c.remove(); return null; }
  let kapali = false; c.addEventListener('webglcontextlost', () => { if (!kapali) koptu(); });
  const program = (v: string, f: string) => { const p = g.createProgram()!; for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]] as const) { const x = g.createShader(t)!; g.shaderSource(x, s); g.compileShader(x); if (import.meta.env.DEV && !g.getShaderParameter(x, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(x)); g.attachShader(p, x); } g.linkProgram(p); return p; };
  // the liquid of this moment, one small picture for the whole window
  const S = program(TAM, ZEMIN_FS), u = (n: string) => g.getUniformLocation(S, n), n = 144, su = g.createTexture(), sf = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, su); g.texImage2D(g.TEXTURE_2D, 0, g.RGB10_A2, n, n, 0, g.RGBA, g.UNSIGNED_INT_2_10_10_10_REV, null);
  for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
  g.bindFramebuffer(g.FRAMEBUFFER, sf); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, su, 0); g.bindFramebuffer(g.FRAMEBUFFER, null);
  const sivi = () => { const z = zeminAn(), { yer, R } = suYeri(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, null); g.bindFramebuffer(g.FRAMEBUFFER, sf); g.viewport(0, 0, n, n); g.disable(g.BLEND); g.useProgram(S); g.uniform2f(u('uSize'), n, n); g.uniform2fv(u('uR'), R); g.uniform4fv(u('uYer'), yer); g.uniform1f(u('uT'), aracSaat()); g.uniform1f(u('uF'), z.f); g.uniform1f(u('uKomp'), 0); g.uniform1i(u('uDn'), 0); g.uniform3fv(u('uA'), z.A); g.uniform3fv(u('uB'), z.B); g.uniform2f(u('uNo'), z.no[0], z.no[1]); g.drawArrays(g.TRIANGLES, 0, 3); g.bindFramebuffer(g.FRAMEBUFFER, null); };
  /** the liquid for a program: where the picture lies in the window */
  const kon = (P: WebGLProgram) => { const r = kap.getBoundingClientRect(); g.uniform1f(g.getUniformLocation(P, 'uT'), aracSaat()); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, su); g.uniform1i(g.getUniformLocation(P, 'uSivi'), 0); g.uniform4f(g.getUniformLocation(P, 'uKon'), r.x / innerWidth, r.y / innerHeight, r.width / W / innerWidth, r.height / H / innerHeight); };
  return { c, g, program, sivi, kon, kapat: () => { kapali = true; g.getExtension('WEBGL_lose_context')?.loseContext(); c.remove(); } };
}
const TAM = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}`;

/** the whirls, the rods and the frame. Their shape never changes, so it is worked out once, finely and by exact rays: for each dot how much colour it throws back, how much it shines
 *  by itself, and which place of the liquid it shows. Then every moment is one light pass: the flowing colours are laid on it */
function zeminKur(kap: HTMLElement, koptu: () => void) {
  const t = tuval(kap, koptu); if (!t) return null; const { c, g } = t; g.getExtension('EXT_color_buffer_float'); const GEC = 12;
  const P = t.program(TAM, OLCU + 'layout(location=0) out vec4 A;layout(location=1) out vec4 B;uniform float K;uniform int F;\n' + ortak + tunel + krom + `void main(){A=vec4(0);B=vec4(0);for(int k=0;k<4;k++){int i=F*4+k+1;vec2 j=vec2(fract(float(i)*.7548776662),fract(float(i)*.5698402910)),p=(vec2(gl_FragCoord.x,gl_FragCoord.y-${H}.*K)+(j-.5)*1.25)/K;
   YER=p;KK=vec3(0);vec4 s=resim(p);KK=vec3(1);ALT=0.;vec4 r=resim(p);A+=vec4(sqrt(max(r.g-s.g,0.)),sqrt(max(s.rgb,0.)))*r.a;B+=vec4(YER/${H}.,ALT,1.)*r.a;}A*=.25/${GEC}.;B*=.25/${GEC}.;}`);
  const Q = t.program(TAM, OLCU + 'uniform sampler2D A,B;uniform float K;uniform int PY;out vec4 O;\n' + SIVI + ortak + `
// the light at the foot, as in the glass: hottest along the very edge, rising like dusk; uz = how far above it
float ayak(float uz,float x,float yuk,float ince){return .80*exp(-uz/yuk)*(.80+.40*n2(vec2(x*.035+uT*.08,3.)))+1.3*exp(-uz/ince);}
void main(){ivec2 i=ivec2(gl_FragCoord.xy)-PY,n=textureSize(A,0);vec2 p=vec2(gl_FragCoord.x-float(PY),gl_FragCoord.y-float(PY)-${H}.*K)/K,q=p-ORTA;O=vec4(0);
 if(i.x>=0&&i.y>=0&&i.x<n.x&&i.y<n.y){vec4 b=texelFetch(B,i,0);if(b.a>.004){vec4 a=texelFetch(A,i,0)/b.a;a*=a;b.xyz/=b.a;vec2 y=b.xy*${H}.;
  vec3 s=sivi(y);s*=min(1.62,.97/max(max(s.r,max(s.g,s.b)),.05));float son=RY0+ARA*float(NS_),sr=clamp(-p.y-RY0,0.,ARA*float(NS_)-.01),ls=ARA-RR-mod(sr,ARA);
  float L=ayak(max(p.y+son-RR,0.),p.x,34.,3.2)+.62*ayak(max(ls,0.),p.x,9.,2.)+.05;if(-p.y<RY0)L=0.;vec3 T=lin(isik(p));
  bool ray=-p.y>RY0&&ls>0.&&mod(sr,ARA)>RR;float yz=ray?pow(a.x,.80)*1.75:a.x*1.35;
  vec3 c=lin(s)*yz+T*(1.-exp(-L*1.5))*b.z*2.1+a.yzw;
  // the bright line of glass at the very foot, and its glow on the last rail and the frame
  {float d=-rr(q,YARI-2.*KR,KOS-2.*KR),ucu=smoothstep(26.,2.,q.y+YARI.y-2.*KR)*smoothstep(1.04,.73,abs(q.x)/YARI.x);float iz=d>0.?exp(-d/1.8)*1.3+.55*exp(-d/7.):1.3*exp(d/.8)+.10*exp(d/4.);c+=mix(T,vec3(1.),.60*exp(-abs(d)/2.))*iz*ucu;}
  O=vec4(srgb(ton(c)),1.)*b.a;}}
 if(O.a<1.){vec2 z=vec2(q.x,-q.y),at=vec2(-.42,.62)*19.7;float dg=rr(z-at,YARI-2.4,KOS),st=(z.x*.8+z.y)*.061+1.7+uT*.05,L=1.05*smoothstep(9.8,-5.9,dg)*(.86+.22*n2(vec2(st*.35,1.5)))*(.55+.45*clamp(.5-z.x/(2.*YARI.x),0.,1.))*smoothstep(-.9,.9,z.y/YARI.y);
  vec3 I=isik(p)*(1.-exp(-L*1.2));O.rgb+=I*(1.-O.a);O.a=max(O.a,max(I.r,max(I.g,I.b))*.62);}}`);
  Object.assign(c.style, { position: 'absolute', left: `${(-PAY / W) * 100}%`, top: `${(-PAY / H) * 100}%`, width: `${(1 + (2 * PAY) / W) * 100}%`, height: `${(1 + (2 * PAY) / H) * 100}%` });
  const T = [0, 1].map(() => g.createTexture()), fb = g.createFramebuffer(); let w = 0, k = 1, i = 0;
  const ciz = () => {
    const yk = (kap.clientWidth || 378) * Math.min(3, devicePixelRatio || 1) / W, en = Math.round(W * yk), boy = Math.round(H * yk), py = Math.round(PAY * yk);
    if (en !== w) {
      w = en; c.width = en + 2 * py; c.height = boy + 2 * py; k = yk; i = 0; g.bindFramebuffer(g.FRAMEBUFFER, fb);
      T.forEach((x, n) => { g.bindTexture(g.TEXTURE_2D, x); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, en, boy, 0, g.RGBA, g.HALF_FLOAT, null); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0 + n, g.TEXTURE_2D, x, 0); });
      g.drawBuffers([g.COLOR_ATTACHMENT0, g.COLOR_ATTACHMENT1]); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    }
    if (i < GEC) { // the shape, two passes in a frame; it is shown when it is whole
      g.bindFramebuffer(g.FRAMEBUFFER, fb); g.viewport(0, 0, en, boy); g.useProgram(P); g.uniform1f(g.getUniformLocation(P, 'K'), k); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE);
      for (const son = i + 2; i < son; i++) { g.uniform1i(g.getUniformLocation(P, 'F'), i); g.drawArrays(g.TRIANGLES, 0, 3); } g.disable(g.BLEND); g.bindFramebuffer(g.FRAMEBUFFER, null); if (i < GEC) return false;
    }
    t.sivi(); g.viewport(0, 0, c.width, c.height); g.useProgram(Q); t.kon(Q); g.uniform1f(g.getUniformLocation(Q, 'K'), k); g.uniform1i(g.getUniformLocation(Q, 'PY'), py); T.forEach((x, n) => { g.activeTexture(g.TEXTURE1 + n); g.bindTexture(g.TEXTURE_2D, x); g.uniform1i(g.getUniformLocation(Q, 'AB'[n]), 1 + n); }); g.drawArrays(g.TRIANGLES, 0, 3); return true;
  };
  return { ciz, kapat: t.kapat };
}

type Bilye = { id: string; t: number; hedef: number; q: M3; x: number; y: number; yol: number; al: number; bas: number };
/** alt = the box under the words, ust = the one over them; koptu is told when the graphics chip has let go of the pictures */
export function rayKur(alt: HTMLElement, ust: HTMLElement, koptu: () => void) {
  const zemin = zeminKur(alt, koptu), t = tuval(ust, koptu), az = matchMedia('(prefers-reduced-motion: reduce)'); let L: (Bilye | null)[] = Array(N).fill(null), dur = document.hidden, kare = 0, once = 0, son = 0, w = 0;
  const kok = ust.parentElement!, sirada = (i: number) => kok.querySelectorAll<HTMLElement>('.ray-s')[i];
  const P = t?.program(`#version 300 es
uniform vec4 M;out vec2 c;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;c=q*20./17.;vec2 p=M.xy+q*20.*M.z;gl_Position=vec4(p.x/${W / 2}.-1.,1.+p.y/${H / 2}.,0,1);}`, OLCU + 'in vec2 c;out vec4 O;uniform vec4 M;uniform float K,A;uniform mat3 D;\n' + SIVI + ortak + '// the liquid along the lane, as bright as glass makes it\nvec3 renk(float u){return lin(isik(M.xy+vec2((u-.5)*150.,sin(u*9.)*14.)))*.95;}\n' + cam + `
void main(){vec4 t=vec4(0);for(int k=0;k<6;k++){vec2 j=vec2(fract(float(k+1)*.7548776662),fract(float(k+1)*.5698402910));vec4 v=misket(c+(j-.5)*1.25/(K*17.*M.z),D);t+=vec4(v.rgb*M.w*v.a,v.a);}O=t/6.*A;}`);
  if (t) t.g.blendFunc(t.g.ONE, t.g.ONE_MINUS_SRC_ALPHA);
  const U = (n: string) => t!.g.getUniformLocation(P!, n);

  /** the words of a lane while its marble is on the way: a letter is pressed flat as it comes, springs up again and is crossed out behind it (undone: the other way round) */
  const sozler = (i: number, b: Bilye, yon: number) => {
    const k = kok.clientWidth / 322, on = SOL + b.yol - SOZ;
    sirada(i)?.querySelectorAll<HTMLElement>('.ray-h').forEach((e) => {
      const d = on - (e.offsetLeft + e.offsetWidth / 2) / k, f = b.t === b.hedef ? 1 : ezik((yon * d) / R);
      e.style.transform = f === 1 ? '' : `scale(${(1 + (1 - Math.min(1, f)) * 0.16).toFixed(3)}, ${f.toFixed(3)})`; e.toggleAttribute('data-c', d > 0);
    });
  };
  const ciz = (an: number) => {
    kare = 0; if (dur || !t || !P) return; const yolda = L.some((b) => b && b.t !== b.hedef);
    if (!yolda && an - once < 30) return iste(); once = an; const dt = Math.min(0.05, Math.max(0.001, (an - (son || an - 16)) / 1000)); son = an;
    const hazir = zemin?.ciz(); if (hazir === false) return iste(); t.sivi();
    const { c, g } = t, k = (c.clientWidth || 378) * Math.min(3, devicePixelRatio || 1) / W; if (Math.round(W * k) !== w) { w = c.width = Math.round(W * k); c.height = Math.round(H * k); }
    g.viewport(0, 0, c.width, c.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.useProgram(P); g.enable(g.BLEND); g.uniform1f(U('K'), k); t.kon(P);
    L.forEach((b, i) => {
      if (!b) return; b.al = Math.min(1, b.al + dt * 4); const yon = Math.sign(b.hedef - b.t);
      if (yon) { b.t = az.matches ? b.hedef : yon > 0 ? Math.min(1, b.t + dt / SURE) : Math.max(0, b.t - dt / SURE); }
      const [x, y, s, yol] = YOL(b.t), dx = x - b.x, dy = y - b.y; b.x = x; b.y = y; b.yol = yol;
      // it rolls on the wall behind it; while it waits it turns slowly by itself
      if (yon) b.q = don(b.q, dy / (R * s), dx / (R * s), 0); else if (!az.matches) b.q = don(b.q, 0.10 * dt, 0.62 * dt, 0.16 * dt);
      if (yon) sozler(i, b, yon);
      b.bas += ((sirada(i)?.querySelector('.ray-top:active') ? 0.92 : 1) - b.bas) * Math.min(1, dt * 18);
      const boy = s * b.bas * (0.7 + 0.3 * b.al), isik = Math.min(1, 1 - (1 - s) * 0.9) * (1 - 0.14 * Math.max(0, (b.t - 0.8) / 0.2));
      g.uniform4f(U('M'), SOL + x, -(100 + 50 * i + y), boy, isik); g.uniform1f(U('A'), b.al); g.uniformMatrix3fv(U('D'), false, b.q); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    });
    iste();
  };
  const iste = () => { if (!kare && !dur) kare = requestAnimationFrame(ciz); };
  const uyu = (v: boolean) => { if (v === dur) return; dur = v; son = 0; if (v) { cancelAnimationFrame(kare); kare = 0; } else iste(); }; const gorun = () => uyu(document.hidden); document.addEventListener('visibilitychange', gorun);
  return {
    /** what stands in the lanes now */
    sirala(l: Sira[]) {
      L = l.map((s, i) => { if (!s) return null; const h = s.bitti ? 1 : 0, b = L[i]; if (b?.id === s.id) { b.hedef = h; if (b.t !== h) sozler(i, b, Math.sign(h - b.t)); return b; } const [x, y, , yol] = YOL(h); return { id: s.id, t: h, hedef: h, x, y, yol, al: 0, bas: 1, q: don(don([1, 0, 0, 0, 1, 0, 0, 0, 1], 0, 0.4, 0), 0, 0, 0.6 + i * 1.15) }; }); iste();
    },
    uyu,
    kapat() { uyu(true); document.removeEventListener('visibilitychange', gorun); zemin?.kapat(); t?.kapat(); },
  };
}
