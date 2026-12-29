// What she sees while the journal listens: a ball of liquid glass that holds her voice. Every sound she makes swings the three threads of light
// inside it, pushes its skin, and leaves as a ring of clear glass that runs outward; between her words sparks fall into the ball.
import { sekiz } from './palet';
const VS = `#version 300 es
in vec2 q;void main(){gl_Position=vec4(q,0.,1.);}`;
const FS = `#version 300 es
precision highp float;out vec4 o;uniform vec2 uS;uniform float uT,uF,uE;uniform float uL[48];uniform vec3 uP[8];
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return .6*n2(p)+.28*n2(p*2.1+7.)+.12*n2(p*4.3+3.);}
vec3 pal(float t){t=fract(t)*8.;float i=floor(t);return mix(uP[int(i)],uP[int(mod(i+1.,8.))],smoothstep(0.,1.,t-i));}
float L(float x){x=clamp(x,0.,46.);int i=int(x);return mix(uL[i],uL[i+1],x-float(i));}
vec3 oda(vec3 r){float u=-r.y;vec3 c=mix(vec3(.10,.09,.16),vec3(.62,.62,.74),smoothstep(-.4,.7,u));c=mix(c,vec3(1.35),smoothstep(.30,.42,u+.15*r.x)*smoothstep(.86,.72,u+.15*r.x)*smoothstep(-.95,-.7,r.x)*smoothstep(.35,.1,r.x));return c+vec3(.8)*exp(-pow((u+.62)/.10,2.))*smoothstep(-.1,.5,r.x);}
void main(){vec2 p=(gl_FragCoord.xy*2.-uS)/min(uS.x,uS.y);p.y=-p.y;float l0=uL[0],l1=.5*(uL[1]+uL[3]),r=length(p),a=atan(p.y,p.x);vec2 g=p/max(r,1e-3);
 float ac=smoothstep(0.,1.,uE),k=.25+1.6*l1;
 float R=(.375+.045*l1)*(.55+.45*ac)*(1.+.012*sin(uT*1.1))+k*.016*(sin(a*3.+uT*2.1)+.7*sin(a*5.-uT*2.9)+.5*sin(a*2.-uT*1.3));
 vec3 c=vec3(0.);float al=0.,px=3./min(uS.x,uS.y);
 // her voice leaves as rings of glass
 if(r>R){float d=r-R,h=L(d*62.),son=smoothstep(1.,.62,r),w=d*70.-uT*7.,s=sin(w),cs=cos(w);float rim=pow(max(s,0.),14.);vec3 n=normalize(vec3(g*cs*.9,1.));float sp=pow(max(dot(n,normalize(vec3(-.5,-.62,.75))),0.),26.);
  vec3 q=pal(a*.159+d*.9-uT*.05);float x=h*son*smoothstep(0.,.05,d);c+=(q*rim*1.15+vec3(1.)*(rim*rim*.45+sp*.55*step(0.,s)))*x*1.25;c+=q*.10*x;al=clamp(x*(rim*.5+.10),0.,1.);
  c+=pal(a*.159+uT*.03)*exp(-d*13.)*(.20+.75*l1)*ac;
  // sparks fall into the ball
  for(int i=0;i<26;i++){float f=float(i),v=fract(f*.618+uT*(.10+.05*hash(vec2(f,2.)))+l1*.02),R0=mix(1.02,R,v*v),A=f*2.399+uT*.12+v*2.2;vec2 z=(p-vec2(cos(A),sin(A))*R0);float m=length(z),b=exp(-m*m*9000.)+.16*exp(-m*42.)*.6;c+=mix(pal(f*.13),vec3(1.),.45)*b*smoothstep(0.,.15,v)*smoothstep(1.,.9,v)*(.35+1.3*l1);}
 }
 float in_=smoothstep(px,-px,r-R);
 if(in_>0.){vec2 z=p/R;float zz=sqrt(max(1.-dot(z,z),0.));vec3 n=vec3(z,zz);vec2 q=z*(.55+.45*(1.-zz)*1.4);
  // living colour deep in the glass
  float t=uT*.16;vec2 w=vec2(fb(q*1.6+vec2(t,-t*.7)),fb(q*1.6+vec2(5.2-t,1.3+t)));float f=fb(q*1.3+2.1*w+l1*.5);vec3 b=pal(f*1.35+.2*w.x+uT*.02)*(.10+.75*pow(smoothstep(.25,.85,fb(q*1.9+1.6*w-t)),1.6)+.35*l1);
  // three threads: the sound itself, newest in the middle, running to both sides
  float x=q.x*1.18,hx=L(abs(x)*30.),en=smoothstep(1.,.35,abs(x));vec3 iplik=vec3(0.);
  for(int i=0;i<3;i++){float f=float(i),y=en*(hx*.62+.02)*(sin(x*(9.+f*3.5)-uT*(6.5+f*1.7)+f*2.1)*.62+sin(x*(17.-f*2.)+uT*(4.+f)+f)*.38)*(1.-f*.16),e=abs(q.y*1.12-y);iplik+=mix(pal(.12+f*.31+uT*.03),vec3(1.),.62*exp(-e*90.))*(1.05*exp(-e*70.)+.24*exp(-e*13.))*en*(.45+1.2*hx+.25*(1.-uF));}
  b+=iplik;b*=1.-.35*pow(1.-zz,2.);
  // the ball: thick clear glass with a chrome-bright rim
  float F=pow(1.-zz,3.);b=mix(b,oda(reflect(vec3(0.,0.,-1.),n))*mix(vec3(1.),pal(a*.159+uT*.04),.35),clamp(.05+F*.95,0.,.92));
  vec2 h=mat2(.84,.54,-.54,.84)*(z-vec2(-.40,-.52));b+=vec3(1.)*.85*smoothstep(1.,.25,length(h/vec2(.30,.115)));b+=vec3(1.)*.35*smoothstep(1.,.3,length((z-vec2(-.68,-.20))/vec2(.05,.09)));
  b+=pal(uT*.03+.4)*1.1*smoothstep(.62,.97,dot(z,normalize(vec2(.5,.85))))*(1.-smoothstep(.90,1.,length(z)));
  b+=vec3(1.)*.5*exp(-pow((length(z)-.965)/.016,2.))*(.35+.65*max(dot(g,normalize(vec2(-.45,-.8))),0.));
  c=mix(c,b,in_);al=max(al,in_);}
 c*=ac;al*=ac;c=c/(1.+max(max(c.r,c.g),c.b)*.12);o=vec4(c,clamp(max(al,max(c.r,max(c.g,c.b))),0.,1.));}`;

/** starts the picture on a canvas; `ses` gives how loud she is now (0 … 1), `faz` 0 = getting ready, 1 = listening, 2 = writing */
export function kure(cv: HTMLCanvasElement, ses: () => number, faz: () => number): () => void {
  const g = cv.getContext('webgl2', { premultipliedAlpha: true, antialias: false }); if (!g) return () => undefined;
  const P = g.createProgram()!; for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]] as const) { const x = g.createShader(t)!; g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(x)); g.attachShader(P, x); }
  g.bindAttribLocation(P, 0, 'q'); g.linkProgram(P); g.useProgram(P); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  const u = (n: string) => g.getUniformLocation(P, n), U = { S: u('uS'), T: u('uT'), F: u('uF'), E: u('uE'), L: u('uL'), P: u('uP') }, iz = new Float32Array(48), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, last = 0, t = Math.random() * 40, soft = 0, e = 0, acc = 0;
  const draw = (at: number) => {
    raf = requestAnimationFrame(draw); const dt = Math.min(0.06, (at - last) / 1000 || 0.016); last = at; const f = faz(), v = f === 1 ? ses() : f === 0 ? 0.05 : 0.1 + 0.08 * Math.sin(at / 170);
    soft += (v - soft) * (v > soft ? 0.5 : 0.14); e = Math.min(1, e + dt / 0.55); if (!still) t += dt * (f === 2 ? 1.9 : 1); acc += dt; while (acc > 1 / 60) { acc -= 1 / 60; iz.copyWithin(1, 0); iz[0] = soft; }
    const k = Math.min(2, devicePixelRatio || 1), W = Math.round(cv.offsetWidth * k), H = Math.round(cv.offsetHeight * k); if (W < 2) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    g.viewport(0, 0, W, H); g.uniform2f(U.S, W, H); g.uniform1f(U.T, t); g.uniform1f(U.F, f === 0 ? 0 : 1); g.uniform1f(U.E, e * (2 - e)); g.uniform1fv(U.L, iz); g.uniform3fv(U.P, sekiz()); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLES, 0, 3);
  };
  raf = requestAnimationFrame(draw); return () => { cancelAnimationFrame(raf); g.getExtension('WEBGL_lose_context')?.loseContext(); };
}
