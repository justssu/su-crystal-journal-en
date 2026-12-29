// Su19 shaders. One program draws every glass / chrome / paint-filled shape (instanced quads), one draws brush strokes, one the ground.
// Ported from docs/tasarim/kaynak/engine.html (glass, chrome, marble) and paint.js (bristle paint) and made to run live.
export const K = { panel: 0, row: 1, boya: 2, cam: 3, krom: 4, nav: 5, frame: 6, drop: 7, tube: 8, tubeV: 9, sphere: 10, marble: 11, medal: 12, field: 13, halo: 14, page: 15, spine: 16, screw: 17, ring: 18, clasp: 19, toggle: 20, glint: 21, dock: 22, leaf: 23, write: 24, board: 25, blok: 26, mercek: 27, sicra: 28 } as const;

const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm2(vec2 p){float s=0.,a=.5;for(int i=0;i<2;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.42;}return s;}
vec3 ramp(float row,float x){return texture(uRamp,vec2(x,(row+.5)/118.)).rgb;}
`;
// light that lives inside the page glass: slow northern light + rainbow water light. Both follow the screen, not the page.
const LIGHT = `
uniform vec2 uVp;uniform float uT;uniform float uAur;uniform sampler2D uCau;uniform float uDark;
vec3 aurora(vec2 sp){return vec3(1.);}
vec4 caustic(vec2 sp){float s=uVp.x<760.?1100.:2300.;vec2 q=sp/s;vec4 a=texture(uCau,q-vec2(uT*.0085,uT*.0062)),b=texture(uCau,q*1.35+vec2(uT*.0061,-uT*.0048)+.37);return a*.62+b*.38;}
uniform sampler2D uPage;uniform vec4 uImg;uniform vec2 uPa,uPb;uniform float uPm;
// a place of the page as a place in her picture; past the rim of the screen the picture is mirrored
vec2 yer(vec2 z){return (1.-abs(1.-mod(z/uVp,2.)))*uImg.xy+uImg.zw;}
vec3 pageAt(vec2 sp){vec3 a=texture(uPage,yer(sp+uPa)).rgb;return uPm>.001?mix(a,texture(uPage,yer(sp+uPb)).rgb,uPm):a;}
// her picture keeps its own colours: no coloured light is laid over it (it was the rainbow)
vec3 lit(vec3 c,vec2 sp){return c;}
`;
const STUDIO = `
vec3 studio(vec3 r){float u=-r.y,x=r.x;vec3 gnd=vec3(.76,.76,.80),sk=vec3(.93,.93,.955),hz=vec3(.33,.32,.40),box=vec3(1.18);
 if(uDark>.5){gnd=vec3(.42,.42,.50);sk=vec3(.70,.71,.80);hz=vec3(.10,.10,.16);}
 vec3 c=mix(gnd,sk,smoothstep(-.25,.35,u));c=mix(c,hz,exp(-pow((u+.27+.10*x)/.13,2.))*.78);c=mix(c,hz*1.3,exp(-pow((u-.86)/.13,2.))*.42);
 float b1=smoothstep(.16,.26,u+.12*x)*smoothstep(.74,.62,u+.12*x)*smoothstep(-.95,-.8,x)*smoothstep(.62,.42,x);
 float b2=smoothstep(-.72,-.62,u)*smoothstep(-.34,-.44,u)*smoothstep(-.55,-.35,x);
 c=mix(c,box,b1*.95);c=mix(c,box*.94,b2*.7);return c;}
`;
// bristle paint: colour of a loaded brush at (u along, v across -1..1), hw = half width in px
const PAINT = `
// smooth, poured paint: broad folds only, never bristles or fibres (owner: no hairs, ever)
float br(float v,float u,float hw,float s){s*=7.3;return .62*n2(vec2(v*1.25+s,u*.0052+s))+.38*n2(vec2(v*2.3+s*2.,u*.0095+s));}
`;

export const QUAD_VS = `#version 300 es
in vec2 q;in vec4 aBox,aP,aClip,aQ,aT,aM;uniform vec2 uView;
flat out vec4 B,P,C,Q,Tt,Mm;out vec2 pv;
float mar(int k){return k==0||k==5||k==22||k==6?34.:k==15?64.:k==14?26.:k==24?34.:k==25?64.:k==26?60.:k==17||k==18||k==7?16.:k==1||k==13?12.:k==21?0.:k==28?64.:22.;}
void main(){B=aBox;P=aP;C=aClip;Q=aQ;Tt=aT;Mm=aM;float m=mar(int(aP.y+.5));
 vec2 a=max(aBox.xy-m,aClip.xy),b=min(aBox.xy+aBox.zw+m,aClip.zw);if(b.x<=a.x||b.y<=a.y){gl_Position=vec4(2.,2.,0.,1.);pv=vec2(0.);return;}
 pv=mix(a,b,q);vec2 z=pv/uView*2.-1.;gl_Position=vec4(z.x,-z.y,0.,1.);}`;

/** One text, three programs: PAGE (boxes, buttons, fields), BOOK (cover, leaves, wires, phone bar), BLOK (the traced glass of the desktop tools). In one program every
 *  dot of the page paid for the parts it never uses, above all the ray tracing of the tools. */
export const quadFS = (tur: 'PAGE' | 'BOOK' | 'BLOK') => `#version 300 es
#define ${tur}
precision highp float;precision highp int;
flat in vec4 B,P,C,Q,Tt,Mm;in vec2 pv;out vec4 o;uniform vec2 uKay;uniform float uEn;vec2 p; // p = the place on the leaf, from the dot itself: carried over from the corners of a very large quad it was not exact enough
uniform sampler2D uRamp,uSharp;uniform vec2 uEg;uniform float uSay;uniform vec2 uOff;uniform float uS;uniform vec2 uCen;
${NOISE}${LIGHT}${STUDIO}${PAINT}
float EGR=0.; // how far the edge turns within one dot of the screen (radians): rrN sets it on round corners, rings set it by hand
float rr(vec2 q,vec2 h,float r){q=abs(q)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec2 rrN(vec2 q,vec2 h,float r){vec2 s=sign(q),d=abs(q)-h+r;bool ko=d.x>0.&&d.y>0.;EGR=ko?min(1./(max(length(d),1.)*uS),.5):0.;vec2 g=ko?normalize(d):(d.x>d.y?vec2(1.,0.):vec2(0.,1.));return g*s;}
void over(vec4 c){o=c+o*(1.-c.a);}void put(vec3 c,float a){a=clamp(a,0.,1.);over(vec4(c*a,a));}void add(vec3 c){o.rgb+=c;}
float aa(float d){return clamp(.5-d*uS,0.,1.);}
vec3 L0(){return normalize(vec3(-.42,-.62,.66));}
vec3 chrome(vec3 n,vec3 tint){vec3 r=reflect(vec3(0,0,-1),n);vec3 c=studio(r)*tint;float f=pow(1.-n.z,4.);c=mix(c,mix(vec3(1.02,1.,1.03),tint,.35),f*.35);c+=pow(max(dot(n,normalize(vec3(-.38,-.60,.72))),0.),120.)*.85;return c;}
// the light in a glass edge: every box wears one voice of one Prizma world, two or three near colours (rows 36-71), and its own way of moving, and rests in clear crystal here and there
vec3 bow(vec2 sp,float k){vec2 d=(sp-B.xy-B.zw*.5-uOff)/max(B.zw*.5,vec2(1.));float id=floor(fract(Q.x*3.7+.13)*36.),kn=floor(P.y+.5),st=fract(Q.x*9.41+.2),a=atan(d.y,d.x)/6.28318,dir=fract(Q.x*17.3)<.5?1.:-1.,big=clamp(max(B.z,B.w)/420.,.4,1.),x,y;if(kn==18.||kn==17.)id=32.+mod(id,3.);
 if(st<.34){x=abs(fract(a+dir*uT*.03)*2.-1.)*.46+uT*.011;y=abs(fract(a*1.-uT*.02+.3)*2.-1.)*.4-uT*.009;} // runs round the edge
 else if(st<.68){x=(d.x*.20+d.y*.15)*big+dir*uT*.026;y=(d.x*.15-d.y*.22)*big-uT*.016;} // a slanting sheet of light passes over
 else{x=length(d)*.3*big+.14*sin(uT*.33+a*6.28318)+uT*.014*dir;y=a+.16*sin(uT*.24+Q.x*6.);} // breathes out from the middle
 float m=smoothstep(.50,.72,n2(d*1.15+vec2(uT*.055,Q.x*23.))),q=smoothstep(.22,.62,n2(d*1.6+vec2(Q.x*31.,uT*-.07)));
 vec3 cc=mix(ramp(36.+id,x),ramp(36.+id,y+.5),m);float g=dot(cc,vec3(.3,.59,.11));cc=mix(vec3(g),cc,1.12);return mix(vec3(1.),cc,k*(.80+.20*q))*1.10+.05;}
// one chrome tube laid along an edge: x = 0 outer side … 1 inner side
// A thin tube mirrors the whole room within one or two dots. Looked at in one point only, a dot falls on a lamp or on the dark horizon by chance, and where the
// line bends that made rows of black specks. So every dot takes the mean of all it covers: w = the thickness of the tube (css px).
vec3 tube(float x,float w,vec2 g,vec3 tint){float dx=1./(max(w,.3)*uS),de=EGR;int n=int(clamp(ceil(max(dx*42.,de*26.)),1.,14.));vec3 t=vec3(0.);
 float a=clamp(x-dx*.5,0.,1.),b=clamp(x+dx*.5,0.,1.);if(b-a<dx*.5){if(a<=0.)b=min(dx*.5,1.);else a=max(1.-dx*.5,0.);}
 for(int i=0;i<n;i++){float f=(float(i)+.5)/float(n),s=cos(3.14159*mix(a,b,f))*.97,e=(fract(float(i)*.618+.5)-.5)*de;t+=min(chrome(vec3((g+vec2(-g.y,g.x)*e)*s,sqrt(max(1.-s*s,.001))),tint),vec3(1.25));}return t/float(n);}
// the same for a ball or a cap: n = its face, a and b = how the face turns from one dot to the next
vec3 kromAlan(vec3 n,vec3 a,vec3 b,vec3 tint){vec3 t=vec3(0.);for(int i=0;i<9;i++){vec2 f=(vec2(float(i%3),float(i/3))-1.)/3.;vec3 m=n+a*f.x+b*f.y;m.z=max(m.z,.02);t+=min(chrome(normalize(m),tint),vec3(1.25));}return t/9.;}
// the nearest place on a half ellipse standing on its ends (ab = half width, height): how far inside of it (+) or outside, its cosine, the distance, its sine
vec4 yay(vec2 w,vec2 ab){vec2 q=vec2(w.x,-w.y);float t=clamp(atan(q.y*ab.x,q.x*ab.y),0.,3.14159);if(q.y<0.)t=q.x>0.?0.:3.14159;for(int i=0;i<4;i++){vec2 c=vec2(cos(t),sin(t)),P=ab*c,T=ab*vec2(-c.y,c.x),K=-P;t=clamp(t+dot(q-P,T)/max(dot(T,T)-dot(q-P,K),dot(T,T)*.3),0.,3.14159);}
 vec2 c=vec2(cos(t),sin(t)),P=ab*c,N=normalize(c/ab);return vec4(-dot(q-P,N),c.x,length(q-P),c.y);}
vec3 top(vec2 z,float R,vec3 tint){float px=1./(R*uS);vec3 t=vec3(0.);for(int i=0;i<9;i++){vec2 m=z+(vec2(float(i%3),float(i/3))-1.)/3.*px;m/=max(length(m),1.);t+=min(chrome(vec3(m,sqrt(max(1.-dot(m,m),.001))),tint),vec3(1.25));}return t/9.;}
void shadow(vec2 c,vec2 h,float r,float dy,float bl,float a){float d=rr(p-c-vec2(0.,dy),h,r);float s=d>0.?exp(-pow(d/bl,1.25)*1.9):1.;put(uDark>.5?vec3(0.):vec3(.20,.17,.30),s*a);}
// On plain black clear glass has nothing to bend (owner, 24 Dec: nothing of the glass could be seen; streaks of light behind it only looked messy).
// So the light comes from the thing itself: a painting of the whole palette lies under the leaves (zemin.ts: uZem, kept as square roots so that its
// dark places stay smooth), and every leaf and pane shows and bends it.
uniform sampler2D uZem;uniform float uKis,uSade; // uSade: nothing but black lies behind, so the liquid is all there is to see (no need to ask her picture at every dot)
float kara(vec3 b){return uSade>.5?1.:1.-smoothstep(.015,.07,dot(b,vec3(.34)));} // 1 = plain black lies behind, 0 = a picture (Mac tools)
vec3 derin(vec2 z){vec3 c=texture(uZem,z/uVp).rgb;return c*c;}
vec3 gece(vec3 c,vec3 b,vec2 sp){float k=kara(b);if(k<.01)return c;vec3 l=derin(sp+uPa);if(uPm>.001)l=mix(l,derin(sp+uPb),uPm);return c+(l+(fract(52.983*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.)*k;}
// her picture as the page shows it: sharp enough for the glass above to bend real shapes (no ruled lines: owner)
vec3 view0(vec2 sp,float w){if(uSade>.5)return gece(vec3(0.),vec3(0.),sp);vec3 b=pageAt(sp);vec3 s=texture(uSharp,yer(sp+uPa)).rgb;if(uPm>.001)s=mix(s,texture(uSharp,yer(sp+uPb)).rgb,uPm);if(uDark>.5)return gece(mix(b,s*.42,.30+.35*w),b,sp);vec3 c=mix(b,mix(s,vec3(1.),.12),.80+.17*w);return clamp(mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.38)*1.05,0.,1.2);}
// ── THE ANSWER OF THE GLASS (dokun.ts): whatever is pressed gives way under the finger and springs back; from there a ring runs through the glass and bends
// what lies under it, the colour of its voice pours in, and light runs round the chrome both ways until it meets itself on the other side.
// Tt = where it was touched (from the middle), how deep it is pressed (springs past 0), seconds since it was let go (-1 still held, -2 untouched); Mm.w = how strongly
uniform vec4 uDal[8];uniform int uDn;
float halkaR(float t){return 330.*(1.-exp(-t*1.9));}
vec2 bk(vec2 z){vec2 s=vec2(0.);if(Tt.w>-1.5){vec2 e=p-B.xy-B.zw*.5-Tt.xy;float l=length(e),r0=clamp(min(B.z,B.w)*.62,16.,64.);s-=e*.75*Tt.z*Mm.w*exp(-l*l/(2.*r0*r0));
  if(Tt.w>=0.){float x=(l-halkaR(Tt.w))/(9.+16.*Tt.w);s+=e/max(l,1.)*x*exp(-x*x)*30.*Mm.w*exp(-Tt.w*2.4);}}
 for(int i=0;i<uDn;i++){vec4 w=uDal[i];vec2 e=z-w.xy;float l=length(e),x=(l-w.z)/(24.+w.z*.14);s+=e/max(l,1.)*x*exp(-x*x)*w.w;}return s;}
vec3 view(vec2 sp,float w){return view0(Tt.w>-1.5||uDn>0?sp+bk(sp):sp,w);}
// always a little of it, and wholly in slow clearings that wander, as if the glass were wiped there
vec3 clearing(vec2 sp){if(uSade>.5)return view(sp,0.);float ar=uVp.x/uVp.y,w=0.;
 for(int i=0;i<3;i++){float f=float(i);vec2 c=vec2(.5+.44*sin(uT*.047+f*2.2),.5+.40*cos(uT*.039+f*1.9+.6));vec2 e=(sp/uVp-c)*vec2(ar,1.)/(.30+.10*sin(uT*.06+f));w+=exp(-dot(e,e)*1.6)*(.55+.45*sin(uT*.09+f*2.4));}
 return view(sp,clamp(w,0.,1.));}
// where words stand the picture keeps its colours but not its darkness, so dark ink reads on every wallpaper (owner: the words could not be read)
// by night it is the other way round: a pane under light words is smoked glass, it takes light away and leaves the colour
vec3 okur(vec3 c,float a){if(uDark>.5){float g=dot(c,vec3(.3,.59,.11)),t=.20+.14*g;if(uKis<.5||g<=t)return c;vec3 m=c*t/g;float y=clamp((min(m.r,m.g)-m.b)/max(m.g,.02),0.,1.);m*=vec3(1.+.16*y,1.-.17*y,1.+.25*y);return mix(c,m,a);} // yellow under smoke is amber, never olive
 float g=dot(c,vec3(.3,.59,.11)),t=.70+.24*g;if(g>=t)return c;vec3 m=mix(vec3(g),c,.72)*(t/max(g,.06));m=min(m,vec3(1.));m+=(1.-m)*clamp((t-dot(m,vec3(.3,.59,.11)))/max(1.-dot(m,vec3(.3,.59,.11)),.05),0.,1.);return mix(c,m,a);}
// how a thick pane moves what lies under it: larger in the middle, squeezed at the edge, a slow swell inside the glass
// It may move the picture, but never so steeply that it shows the same place twice: that folded the liquid into upright stripes (owner, 24 Dec: "çizgi çizgi")
vec2 lens(vec2 q,vec2 h,float d,vec2 g,vec2 sp,float edge,float big){
 if(uSade>.5){float e=1.-clamp(-d/min(edge,h.y*.42),0.,1.);return -q*big*.30-g*e*e*edge*.55;} // liquid behind: neighbouring boxes stay windows on one and the same stream
 float e=1.-clamp(-d/edge,0.,1.);vec2 z=sp*.0034+Q.x*9.;vec2 sw=vec2(n2(z+uT*.04),n2(z+17.-uT*.035))-.5;
 return -clamp(q,-300.,300.)*big-g*pow(e,1.8)*edge*2.4+sw*edge*2.;}
// The polished edge of a thick slab of clear glass, seen by night (owner: every box has to be really real glass).
// Near the rim the glass is steep: it shows colours from far inside, squeezed; just inside the rim it goes dark where no light finds its way out,
// a sharp line of lamp light runs along the upper edge, and all the light that fell in gathers at the foot.
void kenar(vec2 q,vec2 h,float r,float bev,vec2 sp){float R=min(max(r,bev*1.7),min(h.x,h.y)),d=rr(q,h,R);if(d>1.||-d>bev+3.)return;vec2 g=rrN(q,h,R);float sl=1.-clamp(-d/bev,0.,1.),yan=dot(g,vec2(.42,.907)),k=pow(sl,1.6),px=1./bev;
 vec3 c=view(sp-g*k*(50.+7.*bev),.75);float l=dot(c,vec3(.3,.59,.11));c=mix(c,okur(c,1.),.62-.30*max(yan,0.))*mix(1.,1.16,sl);
 c*=1.-.55*smoothstep(.55,1.,sl)*(1.-.6*max(yan,0.));c*=1.-.30*smoothstep(.05,.45,sl)*max(-yan,0.);
 c+=(c*.8+.05*l)*exp(-pow((sl-.52)/.20,2.))*pow(max(yan,0.),2.)*1.05; // light gathered at the foot
 float ust=pow(max(dot(g,vec2(-.50,-.866)),0.),2.);c+=vec3(1.,.985,.96)*(.70*exp(-pow((sl-.74)/(1.*px),2.))*ust+.13*exp(-pow((sl-.36)/(2.*px),2.))*ust); // the lamp, and its paler second image from the lower face
 c+=.34*exp(-pow((sl-.80)/(1.*px),2.))*pow(max(yan,0.),3.);put(c,aa(d)*smoothstep(0.,2.2*px,sl));
 put(yan<0.?vec3(1.):vec3(0.,0.,.03),(yan<0.?.15*-yan:.16*yan)*exp(-pow((sl-1.4*px)/(1.2*px),2.)));} // where the slope meets the flat face there is an edge
// body of a thick clear glass: bends the page behind it near its edge
void glass(float d,vec2 g,float bev,float ht,float lift,vec2 sp){if(-d>=bev){if(lift>0.)put(uDark>.5?vec3(.05,.05,.09):vec3(1.,.995,.985),lift);return;}float u=clamp(-d/bev,0.,1.),sl=1.-u;float k=pow(sl,1.6)*.93;vec3 n=vec3(g*k,sqrt(max(1.-k*k,.001)));
 vec3 rd=refract(vec3(0,0,-1),n,1./1.48);vec2 of=rd.xy/max(-rd.z,.25)*ht*1.6;vec3 c=okur(view(sp-of*2.3,.75),uDark>.5?uKis*(.72+.28*u):.88*u*u);
 float side=dot(g,normalize(vec2(.45,.8))),band=sl*sl*(1.-sl)*5.2;
 c+=.34*band*max(side,0.)*.55;c*=1.-.20*band*max(-side,0.);c*=mix(vec3(1.),vec3(.78,.84,.92),pow(sl,2.4)*.5);
 if(uDark>.5)c+=okur(view(sp+g*90.,.6),uKis)*mix(2.6,1.5,uKis)*pow(sl,1.3)*(1.-sl*.5)*(.25+.75*max(side,0.)); // light that entered above leaves through the lower edge
 float F=.03+.97*pow(1.-n.z,uDark>.5?1.7:3.2);vec3 od=studio(reflect(vec3(0,0,-1),n));if(uDark>.5)od*=mix(vec3(1.),bow(sp,1.),.45);c=mix(c,od,clamp(F,0.,1.)*.62);c+=pow(max(dot(n,L0()),0.),90.)*.9;
 float a=smoothstep(0.,.42,sl);put(c,a);if(lift>0.)put(uDark>.5?vec3(.05,.05,.09):vec3(1.,.995,.985),lift*(1.-a*.7));}
vec3 inkPaint(float u,float v,float hw,float row,float row2,float seed,float wet){float w=v+.10*(n2(vec2(u*.006+seed,v*1.5))-.5)*(1.-v*v);w+=.05*sin(uT*.5+u*.012+seed);
 float h=br(w,u,hw,seed),e=.7/hw,dh=(br(w+e,u,hw,seed)-br(w-e,u,hw,seed))/(2.*e)/hw;float t=clamp(.5+.47*w+(h-.5)*.34+.07*sin(u*.0045+seed*3.),.02,.98);
 vec3 c=mix(ramp(row,t),ramp(row2,t),smoothstep(.25,.75,n2(vec2(u*.008+seed,2.))));
 vec3 nn=normalize(vec3(0.,sign(v)*pow(abs(v),4.)*.75-dh*2.1,1.)),Ld=normalize(vec3(-.45,-.72,.75));c*=mix(1.,clamp(dot(nn,Ld)/.75,.35,1.5),.55);
 vec3 H=normalize(Ld+vec3(0,0,1));float th=H.x+(h-.5)*.35+.2*sin(u*.006+seed*5.);c+=pow(max(1.-th*th,0.),26.)*(.10+.30*smoothstep(.45,.72,h))*mix(vec3(1.),c,.35)*wet;c*=.90+.20*smoothstep(.25,.75,h);return c;}
// living paint inside a glass ball
vec3 ball(vec2 q0,float seed,float turn,vec3 tint,float useT){float r0=length(q0),z=sqrt(max(1.-r0*r0,0.));vec2 q=q0*(.62+.38*(1.-z));float ph=uT*.42;
 float A=2.6*(1.-r0*.8)+seed+turn+uT*.05;q=mat2(cos(A),-sin(A),sin(A),cos(A))*q;
 vec2 w=q*1.35+vec2(cos(ph),sin(ph))*.12+seed;w+=.85*vec2(fbm2(w*1.25+3.+ph*.12),fbm2(w*1.25+11.-ph*.09));w+=.09*vec2(sin(ph+w.y*4.),cos(ph+w.x*4.));
 #define FF(z) (fbm2((z)*1.35+vec2(seed*2.,1.)))
 float f=FF(w),e2=.012;vec2 df=vec2(FF(w+vec2(e2,0.))-f,FF(w+vec2(0.,e2))-f)/e2;float st=n2(vec2(f*70.,dot(w,vec2(.9,.4))*1.6)),s4=n2(vec2(f*26.+4.,dot(w,vec2(.5,-.8))));
 float t=fract(f*1.75+seed*.37+uT*.016);vec3 c=useT>.5?mix(tint*mix(.62,1.12,s4),mix(tint,vec3(1.),.45),smoothstep(.35,.9,fract(t*3.))):ramp(108.+floor(fract(seed*3.71+.23)*10.),t);
 c*=.88+.20*smoothstep(.2,.8,s4);vec3 pn=normalize(vec3(-df*.55+q*.4,1.));c+=pow(max(dot(pn,normalize(vec3(-.4,-.6,.8))),0.),26.)*.42;
 c*=1.-.42*pow(r0,5.);c+=vec3(1.,.97,.9)*.34*smoothstep(.55,1.,dot(q0,vec2(.5,.8)))*(1.-smoothstep(.8,1.,r0));
 vec3 n=vec3(q0,z);float F=pow(1.-z,3.);c=mix(c,studio(reflect(vec3(0,0,-1),n)),clamp(F*.8,0.,.85));
 vec2 h1=q0-vec2(-.34,-.46);h1=mat2(.8,.6,-.6,.8)*h1;c=mix(c,vec3(1.),.82*smoothstep(1.,.35,length(h1/vec2(.34,.15))));
 c+=.30*smoothstep(.06,0.,abs(r0-.86))*smoothstep(.2,.9,dot(normalize(q0+1e-3),normalize(vec2(.5,.8))));return c;}
float tear(vec2 q,float r1,float r2,float h){q.x=abs(q.x);float b=(r1-r2)/h,a=sqrt(1.-b*b),k=dot(q,vec2(-b,a));if(k<0.)return length(q)-r1;if(k>a*h)return length(q-vec2(0.,h))-r2;return dot(q,vec2(a,b))-r1;}
float seg(vec2 q,vec2 a,vec2 b){vec2 z=b-a,w=q-a;return length(w-z*clamp(dot(w,z)/dot(z,z),0.,1.));}
// crystal frame of thickness w: coloured chrome tube, then a thin pale inner line
void frameC(float d,vec2 g,float w,vec2 sp,float col,float hot){
 float x=-d/(w*.74);vec3 T=bow(sp,col);vec2 yr=p-B.xy-B.zw*.5; // place on the box: measured along the edge it raced through every value within a corner, and left specks
 float st=n2(vec2(yr.x*.012-uT*.35,yr.y*.012+x*3.));T*=.90+.26*st;
 if(d<.7&&x<1.06){vec3 c=tube(clamp(x,0.,1.),w*.74,g,T);c=mix(c,vec3(1.),.62*smoothstep(.75,.95,n2(vec2(yr.x*.008-uT*.22,yr.y*.008+x*5.)))*smoothstep(0.,.5,x)*smoothstep(1.,.5,x));
  // white fire travelling round the edge
  vec2 q=sp-(B.xy+B.zw*.5+uOff);float a=atan(q.y/B.w,q.x/B.z);float f=pow(.5+.5*cos(a-uT*.55+Q.x*6.28),38.)+.7*pow(.5+.5*cos(a+uT*.38+Q.x*9.+2.),60.);c+=f*hot*vec3(1.,.98,.95);
  put(c,aa(d)*aa(-(d+w*.74)-.2));}
 float d2=d+w*.87;float t2=w*.13;if(abs(d2)<t2+1.)put(tube(clamp(.5-d2/(2.*t2),0.,1.),2.*t2,g,mix(vec3(1.02),T,.25)),aa(abs(d2)-t2));}
#ifdef BLOK
// ── a block of clear glass, followed ray by ray: a slab with fully rounded edges and a dark plate cast into it (see k==26) ──
vec2 gH,gSp;float gR,gB,gT,gIc,gTo;
float cGa(float x,float m,float s){x=(x-m)/s;return exp(-x*x);}
float cFr(float c){return .04+.96*pow(1.-clamp(c,0.,1.),5.);}
float cSl(vec3 p,float b,float z0,float z1,float e){vec2 q=vec2(rr(p.xy,gH+b,max(gR+b,1.))+e,abs(p.z-(z0+z1)*.5)-(z1-z0)*.5+e);return length(max(q,0.))+min(max(q.x,q.y),0.)-e;}
vec3 cSn(vec3 p,float b,float z0,float z1,float e){float zm=(z0+z1)*.5;vec2 q=vec2(rr(p.xy,gH+b,max(gR+b,1.))+e,abs(p.z-zm)-(z1-z0)*.5+e),m=max(q,0.);vec2 g=rrN(p.xy,gH+b,max(gR+b,1.));float l=length(m),sz=p.z<zm?-1.:1.;return l>1e-4?vec3(g*m.x,sz*m.y)/l:q.x>q.y?vec3(g,0.):vec3(0.,0.,sz);}
float cD(vec3 p){return cSl(p,0.,-gT,0.,gB);}vec3 cN(vec3 p){return cSn(p,0.,-gT,0.,gB);}
float iD(vec3 p){return cSl(p,-gIc,-gT+gB*.3,-gB*.42,gB*.22);}vec3 iN(vec3 p){return cSn(p,-gIc,-gT+gB*.3,-gB*.42,gB*.22);}
// the room above the desktop: a window with a bar in it at the upper right, a long lamp at the left, two thin tubes that draw the crisp lines of the edges
float cOda(vec3 o,vec3 d){float gk=.10+.40*smoothstep(-.1,.9,d.z)+.95*cGa(d.z,.12,.10)*(.6-.4*d.y)+.85*smoothstep(-.45,-.95,d.z);if(d.z<.02)return gk;
 float m=clamp(gB/15.,.3,1.),t=(150.*m-o.z)/d.z,x=o.x+d.x*t-gH.x,y=o.y+d.y*t+gH.y,e=2.+t*.012,yb=y-2.*gH.y;
 float a=smoothstep(-190.*m,-20.*m,x)*smoothstep(230.*m+e,230.*m-e,x)*smoothstep(-58.*m+e,-58.*m-e,y)*smoothstep(-520.*m-e,-520.*m+e,y);
 float l=smoothstep(-2.*gH.x-330.*m,-2.*gH.x-320.*m,x)*smoothstep(-2.*gH.x-120.*m,-2.*gH.x-130.*m,x)*smoothstep(-60.*m,-40.*m,y)*smoothstep(260.*m,240.*m,y);
 float b1=smoothstep(-84.*m-e,-84.*m,y)*smoothstep(-62.*m+e,-62.*m,y),b2=smoothstep(92.*m-e,92.*m,yb)*smoothstep(124.*m+e,124.*m,yb);
 return gk+a*(26.+18.*clamp((x+95.*m)/(200.*m),0.,1.))+l*9.+b1*17.+b2*16.*(.45+.55*smoothstep(1.1,.1,abs(o.x+d.x*t)/gH.x));}
vec4 cZem(vec2 q){if(uSay>.5)return vec4(vec3(.06,.055,.085),.25*smoothstep(-.4,1.,q.y/gH.y));vec2 z=yer(gSp+q);vec3 c=textureLod(uSharp,z,0.).rgb;float dg=rr(q-vec2(-9.,13.)*gB/15.,gH-3.,gR),M=.9*smoothstep(11.,-7.,dg)*smoothstep(-.9,.9,q.y/gH.y)*(.6+.6*n2(vec2((q.x*.8+q.y)*.055+gTo,1.5)));
 return vec4(c*1.12*(1.-.26*smoothstep(13.,-6.,rr(q-vec2(-3.,6.),gH-2.,gR)))*(1.-.5*min(M,1.)),M);}
// the plate shows the liquid of the journal, smoked so that light words stand on it; the light at its foot, hottest along the very edge, rises like dusk
vec3 cSiv(vec2 q){vec3 c=derin(gSp+q);float g=dot(c,vec3(.3,.59,.11)),t=.27+.20*g;c=mix(vec3(g),c,1.12);if(g>t){c*=t/g;float y=clamp((min(c.r,c.g)-c.b)/max(t,.02),0.,1.);c*=vec3(1.+.16*y,1.-.17*y,1.+.25*y);}return max(c,0.)*(gB<4.?.62:gB<6.?.85:1.);}
vec4 cLev(vec3 p,vec3 n,vec3 d){float di=-rr(p.xy,gH-gIc,max(gR-gIc,1.)),uz=max(gH.y-gIc-p.y,0.),or=p.x/gH.x,on=clamp(n.z,0.,1.),yan=1.-on,dal=.80+.40*n2(vec2(p.x*.035+gTo*1.4+uT*.08,3.)),yy=p.y/gH.y;
 vec2 ka=(vec2(abs(p.x),p.y)-vec2(gH.x-gIc-gR*.10,gH.y-gIc))/max(gR*1.25,gB*1.6);float ko=exp(-dot(ka,ka))*(p.x<0.?.75:.62);
 float L=.80*exp(-uz/min(gH.y*.30,46.))*dal+1.3*exp(-uz/3.2)+ko+.025+.22*exp(-di/5.)*smoothstep(-.7,1.,yy),as=max(n.y,0.);
 L=mix(L,.10+1.9*as+.34*abs(n.x)*smoothstep(-.5,.9,yy)+.05*abs(or),yan);
 float c=cOda(p,reflect(d,n))*cFr(-dot(d,n))*.45+.004;c+=(.95*exp(-uz/1.5)+.30*exp(-uz/5.))*on*(.45+.55*dal*smoothstep(1.05,.2,abs(or)))+.42*as*yan;
 c+=cGa(on,.72,.16)*(.10+.30*max(-n.y,0.)+.22*max(n.x,0.));return vec4(vec3(c)+cSiv(p.xy)*(on>.5?1.:.8),L*.30);}
// the flat middle: one bend, straight onto the plate
void camDuz(vec2 q,vec3 z,out vec3 c,out float L){vec3 n=vec3(0.,0.,1.),d=refract(z,n,1./1.5);float f=cFr(-z.z);vec4 l=cLev(vec3(q,0.)+d*(gB*.42/-d.z),n,d);c=vec3(cOda(vec3(q,0.),reflect(z,n))*f)+l.rgb*(1.-f);L=l.a*(1.-f);}
void camIz(vec2 q,vec3 z,out vec3 c,out float L,out float a){c=vec3(0.);L=0.;a=1.;vec3 p=vec3(q,0.)-z*4.,d=z;float t=0.;bool vur=false;
 for(int i=0;i<26;i++){vec3 w=p+d*t;float s=cD(w);if(s<.04){vur=true;break;}t+=s;if(w.z<-gT-1.)break;}
 if(!vur){a=0.;return;}
 p+=d*t;vec3 n=cN(p);float f0=cFr(-dot(d,n)),g=1.-f0,yol=0.;c+=cOda(p,reflect(d,n))*f0;d=refract(d,n,1./1.5);p-=n*.08;if(uSay>.5)a=.80;
 for(int k=0;k<5;k++){float u=.05;bool lev=false;for(int i=0;i<40;i++){vec3 w=p+d*u;float s1=-cD(w),s2=iD(w);if(s2<.02){lev=true;break;}if(s1<.02)break;u+=max(min(s1,s2),.02);}
  p+=d*u;yol+=u;float em=exp(-yol*.010);if(lev){vec4 l=cLev(p,iN(p),d);c+=l.rgb*g*em;L+=l.a*g*em;if(k==0&&uSay>.5)a=.93;return;}
  n=cN(p);float co=dot(d,n);vec3 r=refract(d,-n,1.5);if(dot(r,r)>.1){float f=cFr(1.-(1.-co)*1.25),gg=g*(1.-f)*em;if(r.z<-.03){float s=min((p.z+gT+1.5)/-r.z,90.);vec4 y=cZem(p.xy+r.xy*s);c+=y.rgb*gg;L+=y.a*gg*.9;}else c+=cOda(p,r)*gg;g*=f;if(g<.03)return;}
  d=reflect(d,n);p-=n*.08;}
 c+=.12*g;L+=.2*g;}
#endif
void main(){p=vec2(gl_FragCoord.x+uKay.x,uKay.y-gl_FragCoord.y)/uS;o=vec4(0.);int k=int(P.y+.5);vec2 h=B.zw*.5,c=B.xy+h,q=p-c,sp=p+uOff;float r=min(P.x,min(h.x,h.y));float seed=Q.x,v=P.w,row=P.z;
 float d=rr(q,h,r);vec2 g=rrN(q,h,r);
 if(k==0||k==5||k==22){ // glass panel · menu box · phone bar
  float w=k==0?(uVp.x<760.?7.5:9.5):k==5?6.4:6.;float out_=1.-aa(d);if(k==22&&d<.6)put(lit(pageAt(sp),sp),aa(d));
  if(d>-1.){shadow(c,h-3.,r,k==0?9.:4.,k==0?22.:11.,(k==0?.36:.26)*out_);
   if(d>0.)put(bow(sp,1.),out_*(uDark>.5?.15:.26)*exp(-d*.17));
   if(uDark>.5&&k==0&&d>0.){float a=max(dot(g,vec2(.25,.968)),0.);vec3 z=view(sp-g*40.,.6);add(z*z*.62*a*a*exp(-pow((d-9.)/7.,2.)));}} // colour melting out of the edge
  if(k!=22){float dk=k==0?5.:3.5,dz=rr(q-vec2(0.,clamp(q.y-h.y+r,0.,dk)),h,r);if(dz<.6&&d>-1.){float t=clamp(d/dk,0.,1.);vec3 T=bow(sp,.8);put(T*mix(.50,.16,t)+vec3(.55)*exp(-pow((t-.84)/.13,2.)),aa(dz));}} // the thickness of the pane, seen from the front
  if(d<.6&&v<.5){vec3 f=okur(view(sp+lens(q,h,d,g,sp,46.,.20),.62),(uDark>.5?.82:.92)*(uDark>.5?1.:smoothstep(k==0?2.:-2.,k==0?58.:12.,-d-w)));if(uDark>.5){float y=clamp((q.y+h.y)/min(B.w,190.),0.,1.);f=f*mix(mix(1.75,1.05,y),1.,uKis*smoothstep(.04,.16,dot(f,vec3(.3,.59,.11))))+vec3(.050,.050,.062)*(1.-y)*(1.-y);if(k==0){vec3 s=mix(vec3(dot(f,vec3(.3,.59,.11))),f,1.22);f=max(s,0.)*(1.+.34*exp(-length((q+h)/vec2(300.,150.))*1.4)+.24*pow(clamp((q.y+h.y)/B.w,0.,1.),3.));}}put(f,aa(d+w));} // a pane gathers more light than the page it lies on
  if(v>.5&&d<.6){ // a sheet or window lies over written words: nothing of them may show through, but it stays glass: deep smoke, with the liquid flowing in it (owner)
   vec3 z=view(sp+lens(q,h,d,g,sp,46.,.12),.5);float l=dot(z,vec3(.3,.59,.11));if(uDark>.5){z=mix(vec3(l),z,1.2)*(.105+.065*l)/max(l,.06);z*=1.+.45*exp(-length((q+h)/vec2(320.,170.))*1.3);}else z=mix(z,vec3(1.,.995,.985),.80);put(max(z,0.),aa(d+w));}
  if(d<-70.&&v<.5){put(uDark>.5?vec3(.05,.05,.09):vec3(1.,.995,.985),(k==0?(uDark>.5?.08:.13):uDark>.5?.05:.12)+v);}
  else if(d<.6){float di=d+w*.97;if(di<.6){if(uDark>.5){if(v<.5)put(vec3(.05,.05,.09),((k==0?.08:.05)+v)*aa(di));kenar(q,h-w*.97,r-w*.97,k==0?(uVp.x<760.?10.:13.):9.,sp);}else glass(di,g,v>.5?3.:k==0?24.:15.,v>.5?2.:k==0?22.:12.,v>.5?0.:(k==0?.13:.12)+v,sp);}
   if(di<0.){float top=exp(-(h.y+q.y-w)*.11)*max(-g.y,.0);put(vec3(.16,.12,.26),.13*top*aa(di));}
   if(d>-w-1.5)frameC(d,g,w,sp,uDark>.5?.70:.94,k==0?.55:.4);}
#ifdef PAGE
 }else if(k==1||k==13){ // a row in its own box · a field to write in
  float w=k==1?3.4:2.2;float ou=1.-aa(d);if(k==1&&d>-1.)shadow(c,h-1.,r,3.,7.,.24*ou);
  if(d<.6){float di=d+w*.9;if(di<.6){put(okur(view(sp+lens(q,h,d,g,sp,24.,.18),.35),.94*(uDark>.5?1.:smoothstep(1.,9.,-di))),aa(di));put(uDark>.5?vec3(.16,.14,.20):vec3(1.,.995,.985),(uDark>.5?mix(k==1?.46:.36,k==1?.20:.24,kara(pageAt(sp))):(k==1?.22:.18))*aa(di));float bv=min(11.,h.y*.55);if(uDark>.5)kenar(q,h-w*.9,r-w*.9,k==1?7.:5.,sp);else glass(di,g,bv,9.,0.,sp);
    float y=q.y+h.y;put(vec3(.14,.12,.24),.15*exp(-(y-w)*.30)*aa(di)*smoothstep(0.,4.,-di));}
   if(d>-w-1.)put(tube(clamp(-d/w,0.,1.),w,g,mix(vec3(1.),bow(sp,1.),k==1?.86:.80)),aa(d)*aa(-(d+w)));
   if(row>.5&&k==1){float hw=3.6,y0=min(10.,B.w*.24),L=B.w-2.*y0;vec2 z=p-vec2(B.x+10.,B.y+y0);float e=seg(z,vec2(0.,hw),vec2(0.,L-hw))-hw;if(e<1.){put(vec3(.1,.08,.2),.28*aa(seg(z-vec2(.8,1.6),vec2(0.,hw),vec2(0.,L-hw))-hw));put(inkPaint(z.y*2.2-uT*9.,clamp(z.x/hw,-1.,1.),hw*2.4,row,row,seed,1.)*1.02,aa(e));put(vec3(1.),.45*aa(seg(z-vec2(-1.3,0.),vec2(0.,hw+1.),vec2(0.,L*.55))-.9));}}}
 }else if(k==2||k==3||k==4){ // buttons: full of paint · clear glass · polished chrome
  float hov=v,w=k==2?4.4:k==3?3.:max(4.,min(B.w,46.)*.165);float ou=1.-aa(d);if(d>-1.){shadow(c,h-1.,r,k==3?3.:5.,k==3?8.:11.,(k==3?.26:.40)*ou);if(d>0.&&k==2)put(row>71.?bow(sp,1.):ramp(max(row-16.,0.),.4),ou*(.20+.25*hov)*exp(-d*.16));}
  if(d<.6){float di=d+w*.92,y=(q.y+h.y)/B.w;
   if(di<.6){if(k==2){float hw=h.y*1.15;vec2 it=Tt.w>-1.5?bk(sp)*vec2(2.6,1.):vec2(0.);vec3 c0=inkPaint(p.x+it.x-uT*26.+seed*50.,clamp((q.y+it.y+3.*sin(p.x*.02+uT*.7+seed))/hw,-1.,1.),hw,row,row,seed,.55);float sl=clamp(1.+di/(h.y*.42),0.,1.);c0*=1.-.28*pow(sl,3.);c0+=vec3(1.,.9,.85)*.16*hov;put(c0,aa(di));
      float gl=rr(q-vec2(0.,-h.y*.42),vec2(h.x-h.y*.55,h.y*.30),h.y*.30);put(vec3(1.),aa(gl)*mix(.52,.02,clamp((q.y+h.y*.75)/(h.y*.62),0.,1.)));
      float s2=smoothstep(.55,1.,dot(g,vec2(.35,.94)))*sl*sl;add(vec3(1.,.95,.9)*s2*.22*aa(di));}
    else{vec3 a=k==3?mix(view(sp+lens(q,h,d,g,sp,20.,.2),.6),vec3(1.),mix(.62,.80,smoothstep(0.,.5,y))):mix(vec3(.885,.88,.885),vec3(1.),smoothstep(0.,.42,y));if(k==4)a=mix(a,vec3(.955,.94,.93),smoothstep(.6,1.,y));if(k==4&&uDark>.5){vec2 z=q/h.y;a=mix(vec3(1.02),vec3(.60,.59,.68),smoothstep(-.55,.75,z.y*.9+.18*z.x+.10*sin(z.x*2.2)));a+=.32*smoothstep(.62,.95,z.y)*smoothstep(.9,.2,abs(z.x));a*=mix(vec3(1.),bow(sp,1.),.10);}if(uDark>.5&&k==3)a=mix(mix(vec3(.30,.27,.33),vec3(.13,.12,.16),y),mix(vec3(.20,.18,.23),vec3(.07,.065,.09),y)+okur(view(sp+lens(q,h,d,g,sp,20.,.2),.6),.9)*.8,kara(pageAt(sp)));a=mix(a,a*aurora(sp),.55);a=mix(a,vec3(1.),hov*.4);put(a,.97*aa(di));float sl=clamp(1.+di/(h.y*.55),0.,1.);put(vec3(.2,.18,.3),.16*sl*sl*max(-g.y,0.)*aa(di));put(vec3(1.),.55*sl*sl*max(g.y,0.)*aa(di));}}
   vec3 T=mix(vec3(1.),bow(sp,1.),k==2?.85:k==3?.94:.90);if(d>-w-1.)put(tube(clamp(-d/w,0.,1.),w,g,T),aa(d)*aa(-(d+w)));
   if(k==4){float t2=.9,d2=d+w;if(abs(d2)<2.)put(tube(clamp(.5-d2/(2.*t2),0.,1.),2.*t2,g,vec3(1.)),aa(abs(d2)-t2)*.8);}}
 }else if(k==6){ // chrome frame round a picture (v = thickness); row > 0 fills it with night for the painted months
  float w=v;float ou=1.-aa(d);if(d>-1.)shadow(c,h-2.,r,7.,14.,.42*ou);if(d<.6){if(row>.5)put(row>1.5?vec3(.985,.97,.94):vec3(.043,.039,.07),aa(d+w));float x=clamp(-d/w,0.,1.);if(d>-w-1.){vec3 T=mix(vec3(1.),bow(sp,1.),.92);put(tube(x,w,g,T),aa(d)*aa(-(d+w)));}}
 }else if(k==7){ // water drop: clear while it waits, fills with colour when the task is done
  float s=min(B.z,B.w)/44.;vec2 z=(q-vec2(0.,3.6*s))/s;z.y=-z.y;float e=tear(z,11.6,.9,17.)*s;vec2 zz=vec2(1.3,0.);float ex=tear(z+zz,11.6,.9,17.)-tear(z-zz,11.6,.9,17.),ey=tear(z+zz.yx,11.6,.9,17.)-tear(z-zz.yx,11.6,.9,17.);vec2 gg=normalize(vec2(ex,-ey)+1e-5);
  float sh=tear(z+vec2(-1.,3.4),11.6,.9,17.);put(mix(vec3(.18,.15,.30),ramp(row,.2)*.5,v),.34*(1.-aa(e))*exp(-pow(max(sh,0.)/6.5,1.3)*1.9));
  if(e<.7){float R=11.*s,u=clamp(-e/R,0.,1.),sl=1.-u,kk=pow(sl,1.5)*.96;vec3 n=vec3(gg*kk,sqrt(1.-kk*kk));vec2 of=-gg*kk*kk*10.*s;vec3 a=mix(lit(pageAt(sp+of),sp+of),vec3(1.),.42);a=mix(a,a*mix(vec3(.80,.90,1.),vec3(1.),smoothstep(-14.,10.,-z.y)),.8);
   a+=bow(sp+gg*30.,1.)*.10*sl;float lv=mix(-15.,21.,v)+1.1*sin(z.x*.42+uT*2.2)*smoothstep(0.,.1,v)*smoothstep(1.,.85,v);float fill=smoothstep(.6,-.6,z.y-lv)*step(.001,v);
   vec3 pc=mix(ramp(row,.12+.5*n2(z*.13+vec2(uT*.13,seed))),ramp(row,.05),.35);pc=mix(pc,pc*pc,.35);pc*=.86+.4*smoothstep(.3,1.,dot(z,vec2(.02,-.05))+.3);a=mix(a,pc,fill*.93);a+=fill*(1.-smoothstep(0.,1.6,abs(z.y-lv)))*.35;
   float F=.04+.96*pow(1.-n.z,3.);a=mix(a,studio(reflect(vec3(0,0,-1),n)),clamp(F,0.,1.)*.55);a+=pow(max(dot(n,L0()),0.),50.)*.95;a+=.42*sl*sl*max(dot(gg,vec2(.4,.85)),0.)*(1.-sl)*3.;
   float hl=length((z-vec2(-3.9,3.4))/vec2(1.9,4.4));a=mix(a,vec3(1.),.75*smoothstep(1.,.3,hl));put(a,aa(e));
   if(v>.55){float m=smoothstep(.55,1.,v);vec2 A=vec2(-4.8,-1.4),Bb=vec2(-1.2,-5.2),D=vec2(5.6,3.0);float ck=min(seg(z,A,mix(A,Bb,min(1.,m*2.))),m>.5?seg(z,Bb,mix(Bb,D,m*2.-1.)):1e3)-1.5;put(vec3(1.),aa(ck*s));}}
 }else if(k==8||k==9){ // glass tube that fills with paint; chrome stoppers at its ends
  bool V=k==9;vec2 z=V?vec2(q.y,q.x):q,H=V?h.yx:h;float R=H.y,e=rr(z,H,R);vec2 gg=rrN(z,H,R);vec2 gs=V?gg.yx:gg;put(vec3(.2,.17,.3),.26*exp(-pow(max(rr(z-(V?vec2(3.,0.):vec2(0.,3.)),H-1.,R),0.)/6.,1.25)*1.9)*(1.-aa(e)));
  if(e<.6){float t=z.y/R,nz=sqrt(max(1.-t*t,.001));vec3 n=V?vec3(t*.96,0.,nz):vec3(0.,t*.96,nz);put(uDark>.5?vec3(.2,.2,.28):vec3(1.),.30*aa(e));vec2 of=vec2(n.xy)*-9.*abs(t);vec3 b=lit(pageAt(sp+of),sp+of);put(mix(b,studio(reflect(vec3(0,0,-1),n)),.10+.6*pow(1.-nz,2.)),(.35+.5*pow(abs(t),3.))*aa(e));
   float L=2.*H.x-2.*R,x=z.x+H.x-R;float hw=R*.80;if(v>.002){float en=max(L*v,hw*.4);float wob=1.2*sin(x*.05+uT*.9+seed);float pe=seg(vec2(x,z.y+wob*.35),vec2(-hw*.2,0.),vec2(en-hw*.2,0.))-hw*(.93+.06*sin(x*.07+seed));if(pe<1.){put(vec3(.1,.08,.2),.25*aa(pe-1.5));vec3 pc=inkPaint(x*1.2-uT*15.+seed*40.,clamp(z.y/hw,-1.,1.),hw*1.7,mix(row,Q.z>.5?Q.z:row,step(.5,x/max(en,1.))),row,seed,1.);if(Q.z>.5)pc=mix(inkPaint(x*1.2-uT*15.+seed*40.,clamp(z.y/hw,-1.,1.),hw*1.7,row,row,seed,1.),inkPaint(x*1.2-uT*15.+seed*40.,clamp(z.y/hw,-1.,1.),hw*1.7,Q.z,Q.z,seed,1.),smoothstep(.2,.8,x/max(en,1.)));put(pc,aa(pe));}}
   put(vec3(1.),.62*smoothstep(.16,.0,abs(t+.52))*smoothstep(0.,R,x+R*.5)*smoothstep(0.,R,L-x+R*.5));put(vec3(1.),.35*smoothstep(.10,0.,abs(t-.72)));
   put(tube(clamp(-e/1.3,0.,1.),1.3,gs,mix(vec3(1.),bow(sp,1.),.85)),aa(e)*aa(-(e+1.3))*.8);}
  for(int i=0;i<2;i++){float sx=i==0?-1.:1.;vec2 zc=z-vec2(sx*(H.x-R*.55),0.);vec2 HH=vec2(R*1.22,R*1.2);float e2=rr(zc,HH,R*.95);if(e2<8.){put(vec3(.15,.12,.25),.30*exp(-pow(max(rr(zc-(V?vec2(2.5,0.):vec2(0.,2.5)),HH,R),0.)/5.,1.2)*2.)*(1.-aa(e2)));if(e2<.6){vec2 g2=rrN(zc,HH,R*.95);if(V)g2=g2.yx;float sl=clamp(1.+e2/(R*.9),0.,1.);vec3 n=vec3(g2*sl*.97,sqrt(1.-sl*sl*.94));float px=1./(R*uS);vec3 cc=kromAlan(n,vec3(g2*px,-sl*px),vec3(vec2(-g2.y,g2.x)*EGR,0.),mix(vec3(1.),bow(sp,1.),.80));float sl2=rr(zc,vec2(R*.62,R*.16),R*.16);cc=mix(cc,vec3(.36,.36,.44),.55*aa(sl2));cc=mix(cc,vec3(1.),.6*aa(abs(rr(zc-vec2(0.,.8),vec2(R*.62,R*.16),R*.16))-.35));put(cc,aa(e2));}}}
 }else if(k==10||k==11){ // paint living in a glass ball (Q.w = how far it was turned)
  float R=h.x,ri=k==10?R*.90:R;float l=length(q);if(k==10){put(vec3(.18,.14,.28),.42*exp(-pow(max(length(q-vec2(0.,8.))-R+1.,0.)/14.,1.25)*1.9)*(1.-aa(l-R)));}
  vec3 tint=ramp(row,.12);if(row>.5)tint=mix(tint,tint*tint,.35);vec2 z=q/ri;if(l<ri+1.){vec3 bc=ball(z*.985,seed,Q.w+(Tt.w>-1.5?1.1*max(Tt.z,0.)+(Tt.w>0.?7.*Tt.w*exp(-Tt.w*2.6):0.):0.),tint,row>71.5||row<35.5&&row>.5?1.:0.);if(k==11)bc*=mix(1.,.52,smoothstep(.25,.75,dot(bc,vec3(.3,.59,.11)))*smoothstep(1.,.3,l/ri));put(bc,aa(l-ri));}
  if(k==10&&l>ri-1.5){float w=R-ri;EGR=min(1./(l*uS),.5);put(tube(clamp((R-l)/w,0.,1.),w,normalize(q),mix(vec3(1.),bow(sp,1.),.88)),aa(l-R)*aa(-(l-ri)+.3));}
 }else if(k==12){ // round chrome frame (profile picture, icon wells)
  float R=h.x,w=v,l=length(q);if(Q.z>.5){int f=int(Q.z+.5);float t=q.y/R*.5+.5;vec3 A=f==1?vec3(.05,.17,.45):f==2?vec3(.72,.90,.97):f==3?vec3(1.,.95,.82):f==4?vec3(.06,.04,.13):f==5?vec3(.85,.96,.89):f==6?vec3(.95,.97,.98):vec3(.97,.92,.84),C2=f==1?vec3(.46,.88,.88):f==2?vec3(.20,.52,.86):f==3?vec3(1.,.77,.50):f==4?vec3(.20,.11,.33):f==5?vec3(.50,.84,.70):f==6?vec3(.78,.88,.93):vec3(.90,.80,.64);put(mix(A,C2,t),aa(l-R+w*.5));}put(vec3(.18,.14,.28),.42*exp(-pow(max(length(q-vec2(0.,4.))-R+1.,0.)/9.,1.25)*1.9)*(1.-aa(l-R)));EGR=min(1./(l*uS),.5);if(l<R+1.&&l>R-w-1.)put(tube(clamp((R-l)/w,0.,1.),w,normalize(q),mix(vec3(1.),bow(sp,1.),.90)),aa(l-R)*aa(-(l-R+w)));
 }else if(k==14){ // light circling the page you are on
  float w=5.6;float a=atan(q.y,q.x)/6.28318;vec3 cc=ramp(36.+floor(fract(Q.x*3.7+.13)*36.),a-uT*.2);if(d>0.){vec3 gl=bow(sp,1.);put(gl,(uDark>.5?.42:.62)*(1.+.2*sin(uT*2.))*exp(-pow(d/7.,1.15)));}
  if(d<.6){float x=clamp(-d/w,0.,1.);float s=cos(3.14159*x);cc*=.86+.30*sqrt(1.-s*s)-.12*max(g.y*s,0.);cc+=.35*pow(max(0.,-s*g.y),6.);put(cc,aa(d)*aa(-(d+w)));}
#endif
#ifdef BOOK
 }else if(k==15){ // one side of the open notebook (row: 0 = left, 1 = right): a pile of clear leaves, each a little further out than the one above it; the top one curls at its corner
  float sd=row<.5?-1.:1.,F=uVp.x<760.?21.:29.; /* its foot is F*1.42 wide and high: su19.css (.cb-scroll) ends the page above it */float gx=sd>0.?p.x-B.x:B.x+B.z-p.x; // way from the binding
  #define LR(z) ((z).x*sd>0.?r:8.)
  float bd=rr(q-vec2(sd*8.,9.),h,r);bool ic0=bd<-60.&&dot(B.xy+B.zw-p,vec2(1.))>190.;if(bd>-34.)put(vec3(.01,.005,.03),.55*(bd>0.?exp(-bd*.12):1.));
  vec3 kn=ic0?vec3(1.):mix(vec3(1.),bow(sp,1.),.72);
  if(!ic0)for(int i=6;i>=1;i--){float fi=float(i);vec2 z=q-vec2(sd*fi*2.45,fi*2.30);float e=rr(z,h,LR(z));if(e<.6&&(e>-5.||dot(B.xy+B.zw-p,vec2(.7071))<F*1.1)){vec2 gg=rrN(z,h,LR(z));float yan=max(dot(gg,normalize(vec2(sd*.6,.8))),0.);
    vec3 lf=view(sp+gg*(14.+fi*6.),.8)*(uDark>.5?.55:1.);if(uDark<.5)lf=mix(lf,vec3(1.),.30);lf*=.55+.075*fi; // the cut edge of a leaf gathers the light
    lf+=kn*(uDark>.5?.62:.40)*smoothstep(1.5,.2,abs(e+.9))*(.25+.75*yan);lf*=1.-.55*smoothstep(-1.9,-2.7,e)*step(-5.,e);put(lf,aa(e));}}
  float e=rr(q,h,LR(q));vec2 gg=rrN(q,h,LR(q));float u=dot(B.xy+B.zw-p,vec2(.7071));bool cu=row>.5;float cut=cu?F-u:-1e3; // where the corner is lifted away
  float eb=max(e,cut);if(eb<.6){vec2 of=uSade>.5?vec2(0.):(vec2(n2(sp*.0028+uT*.025),n2(sp*.0028+31.-uT*.025))-.5)*80.;of.x-=sd*exp(-gx/46.)*(uSade>.5?30.:64.);
   vec3 b=clearing(sp+of);float ic=uDark>.5?.75:.42;b*=1.-ic*exp(-gx/26.);b+=(uDark>.5?.30*b:vec3(.20))*exp(-pow((gx-72.)/44.,2.)); // the leaf swells, then dives into the binding
   if(cu)b*=1.-.42*exp(-max(u-F*2.,0.)/11.)*step(e,-1.);
   put(b,aa(eb));if(e>-24.)glass(e,gg,uDark>.5?9.:13.,15.,0.,sp);if(e>-2.6&&cut<0.)put(tube(clamp(-e/2.,0.,1.),2.,gg,kn),aa(e)*aa(-(e+2.)));}
  if(cu&&u>F-1.&&u<F*2.+2.){vec2 m=p+vec2(.7071)*2.*(u-F);float em=rr(m-c,h,LR(m-c));if(em<.6){float t=clamp((u-F)/F,0.,1.);vec3 cc=uDark>.5?view(sp+vec2(-40.)*t,.9)*1.6+.05:mix(view(sp+vec2(-40.)*t,.9),vec3(1.),.42);cc*=mix(.70,1.12,smoothstep(0.,.42,t))*mix(1.,.80,smoothstep(.55,1.,t));cc+=.55*exp(-pow((t-.36)/.13,2.))*kn;put(cc,aa(em)*aa(F-u));put(kn,.8*aa(abs(em+.8)-.5));}}
#endif
 }else if(k==16){ // nothing but the shadow between the two boards: the wires hold them together
  put(vec3(0.),.0);
 }else if(k==17){ // little chrome bead that holds the frame
  float R=h.x,l=length(q);put(vec3(.1,.08,.18),.45*exp(-pow(max(length(q-vec2(0.,3.))-R,0.)/5.,1.2)*2.)*(1.-aa(l-R)));if(l<R+1.){vec2 z=q/R;put(top(z,R,mix(vec3(1.),bow(sp,1.),.88)),aa(l-R));}
 }else if(k==18){ // binding wire: a pair of bright chrome loops through two punched holes (Q.z > .5: the loop goes round the edge of a folded notebook)
  float s=B.z/60.,H=22.5*s,R=2.75*s,A=9.5*s,o2=4.6*s;vec2 z=q-vec2(0.,3.*s);bool kat=Q.z>.5;
  for(int i=0;i<2;i++){if(kat&&i==0)continue;vec2 w=z-vec2(i==0?-H:H,0.);float l=rr(w,vec2(4.6*s,9.6*s),4.4*s);put(vec3(.0),.90*aa(l));vec2 n=normalize(w+1e-4);put(mix(vec3(1.),bow(sp,1.),.5),(.25+.75*max(n.y,0.))*.8*aa(abs(l)-.55));}
  for(int i=0;i<2;i++){vec2 w=z-vec2(0.,i==0?-o2:o2);vec4 Y=yay(w,vec2(H,A));float cl=Y.y,f=Y.x,e=Y.z-R,shd=yay(w-vec2(0.,7.*s),vec2(H,A)).z-R;put(vec3(0.,0.,.02),.42*exp(-pow(max(shd,0.)/(3.4*s),1.3)*1.8)*aa(-e));
   if(e<.7){float t=clamp(f/R,-.985,.985);vec2 nn=vec2(-cl*A,Y.w*H);nn/=max(length(nn),1e-4);vec3 n=normalize(vec3(nn*t+vec2(cl*.45,0.),sqrt(1.-t*t)));float px=1./(R*uS);vec3 cc=vec3(0.),wt=mix(vec3(1.),bow(sp,1.),.42);for(int j=0;j<5;j++){float tt=clamp(t+(float(j)-2.)*.2*px,-.985,.985);cc+=min(chrome(normalize(vec3(nn*tt+vec2(cl*.45,0.),sqrt(1.-tt*tt))),wt),vec3(1.25))*.2;}cc=mix(cc,vec3(1.18),.70*smoothstep(.34+px*.5,.0,abs(t+.36))*(1.-.6*cl*cl));cc*=1.-.55*smoothstep(.80,1.,abs(cl));put(cc,aa(e));}}
 }else if(k==19){ // clasp with a drop of colour in it
  shadow(c,h,r,6.,12.,.42*(1.-aa(d)));if(d<.6){float w=6.;float di=d+w;put(uDark>.5?vec3(.2):vec3(.80,.92,.80),.0);if(di<.6)glass(di,g,8.,8.,.30,sp);if(d>-w-1.)put(tube(clamp(-d/w,0.,1.),w,g,mix(vec3(1.),bow(sp,1.),.88)),aa(d)*aa(-(d+w)));}
  float R=8.6;vec2 z=q;float l=length(z);if(l<R+1.)put(ball(z/R*.985,seed,0.,vec3(1.),0.),aa(l-R));
#ifdef PAGE
 }else if(k==20){ // switch: a glass groove, paint flows in when it is on, chrome ball rides over it
  float w=2.6;shadow(c,h,r,3.,7.,.24*(1.-aa(d)));if(d<.6){float di=d+w*.9;put(uDark>.5?vec3(.2):vec3(.90,.91,.95),.75*aa(di));if(v>.01){vec3 pc=inkPaint(p.x-uT*18.,q.y/h.y,h.y*1.2,row,row,seed,1.);put(pc,v*aa(di));}put(vec3(.1,.08,.2),.26*exp(-(q.y+h.y)*.32)*aa(di));put(tube(clamp(-d/w,0.,1.),w,g,mix(vec3(1.),bow(sp,1.),.88)),aa(d)*aa(-(d+w)));}
  float R=h.y-4.;vec2 z=q-vec2(mix(-h.x+h.y,h.x-h.y,v),0.);z*=mix(vec2(1.),vec2(.72,1.16),4.*v*(1.-v));float l=length(z);put(vec3(.1,.08,.2),.4*exp(-max(length(z-vec2(0.,2.5))-R,0.)*.5)*aa(d)*(1.-aa(l-R)));if(l<R+1.){vec2 y=z/R;float m=sqrt(max(1.-dot(y,y),.001));put(mix(top(y,R,mix(vec3(1.),bow(sp,1.),.6)),vec3(1.),.25*m),aa(l-R));}
#endif
 }else if(k==21){ // star glint
  float R=h.x,l=length(q)/R;float ph=fract(uT*Q.y+seed);float am=smoothstep(.0,.14,ph)*smoothstep(.40,.18,ph);float a=ph*.9;vec2 z=mat2(cos(a),-sin(a),sin(a),cos(a))*q/R;z/=max(.35+.65*am,.01);
  float s=exp(-l*l*22.)+ .9*exp(-abs(z.x)*34.)*smoothstep(1.,0.,abs(z.y))+.9*exp(-abs(z.y)*34.)*smoothstep(1.,0.,abs(z.x));s*=am*smoothstep(1.,.6,l);vec3 cc=mix(vec3(1.),bow(sp,1.),.35*l);o=vec4(cc*s,s*.55);
 }
#ifdef PAGE
 if(k==24){ // the Write button: living marble under a crystal dome, two worlds melting into the next ones, sparks inside, a comet round its rim
  float hov=v,w=max(4.4,h.y*.13),ou=1.-aa(d);float n0=floor(uT*.09+Q.x*36.),tt=smoothstep(.55,1.,fract(uT*.09+Q.x*36.)),A=mod(n0*7.,36.),A2=mod(n0*7.+7.,36.);
  if(d>-1.){shadow(c,h-1.,r,6.,13.,.46*ou);if(d>0.){float an=atan(q.y/h.y,q.x/h.x)/6.28318;put(mix(ramp(36.+A,an-uT*.05),ramp(36.+A2,an-uT*.05),tt),ou*(.50+.18*sin(uT*1.5)+.2*hov)*exp(-pow(d/10.,1.1)));}}
  if(d<.6){float di=d+w*.92;vec2 z=q/h.y;if(di<.6){if(Tt.w>-1.5){vec2 e=z-Tt.xy/h.y;float an=(1.5*Tt.z+(Tt.w>0.?9.*Tt.w*exp(-Tt.w*2.2):0.))*exp(-dot(e,e)*.45),ca=cos(an),sa=sin(an);z=Tt.xy/h.y+mat2(ca,-sa,sa,ca)*e;}vec2 y=z*.55+vec2(uT*.075,seed*9.);y+=.95*vec2(fbm2(y*1.5+uT*.06),fbm2(y*1.5+9.-uT*.05));float f=fbm2(y*1.4),t=fract(f*1.9+z.x*.07+uT*.025);
    vec3 a1=mix(ramp(72.+A,t),ramp(72.+A2,t),tt),a2=mix(ramp(36.+A,t+.4),ramp(36.+A2,t+.4),tt);float vn=pow(1.-abs(fract(f*4.6-uT*.03)*2.-1.),7.);vec3 c0=a1*(.86+.34*fbm2(y*5.))+a2*vn*.42;
    float sl=clamp(1.+di/(h.y*.5),0.,1.);c0*=1.-.30*pow(sl,3.);c0+=a2*.55*sl*sl*max(dot(g,vec2(.3,.95)),0.);
    for(int i=0;i<6;i++){float e=float(i)+seed*5.;vec2 sc=vec2((fract(e*.618+uT*.012)*2.-1.)*(h.x/h.y-.35),sin(uT*.23+e*2.4)*.55);vec2 zz=(z-sc)*7.;float tw=pow(.5+.5*sin(uT*1.7+e*2.9),6.);c0+=tw*(exp(-dot(zz,zz)*5.)+.6*exp(-abs(zz.x)*16.)*exp(-zz.y*zz.y*1.2)+.6*exp(-abs(zz.y)*16.)*exp(-zz.x*zz.x*1.2));}
    put(c0*(1.+.16*hov),aa(di));float gl=rr(q-vec2(0.,-h.y*.50),vec2(h.x-h.y*.62,h.y*.20),h.y*.20);put(vec3(1.),aa(gl)*mix(.46,.0,clamp((q.y+h.y*.72)/(h.y*.44),0.,1.)));}
   if(d>-w-1.){float an=atan(q.y/h.y,q.x/h.x);vec3 T=mix(vec3(1.),bow(sp,1.),.92);vec3 cc=tube(clamp(-d/w,0.,1.),w,g,T);float cm=pow(.5+.5*cos(an-uT*1.1),26.)+.6*pow(.5+.5*cos(an-uT*1.1+3.14159),26.);put(cc+cm*vec3(1.,.97,.9)*.9,aa(d)*aa(-(d+w)));}}}
#endif
#ifdef BOOK
 if(k==25){ // a board of the cover: a thick plate of coloured glass. Clear in the middle, its colour gathers at the edges, as in every cut glass; chrome shoes on its outer corners
  float sd=row<.5?-1.:1.,dr=10.;
  #define KR(z) ((z).x*sd>0.?r:9.)
  float d0=rr(q,h,KR(q)),dw=rr(q-vec2(0.,clamp(q.y-h.y+r,0.,dr)),h,KR(q));vec2 gk=rrN(q,h,KR(q));vec3 T=ramp(71.,(q.x/h.x*.10+q.y/h.y*.26)+uT*.012),K1=mix(vec3(1.),bow(sp,1.),.5);
  if(dw>0.)put(T,.34*exp(-dw*.10)*(uDark>.5?1.:.5)); // its colour falls on what lies under it
  if(dw<.6&&d0>-1.){float t=clamp((q.y-h.y+r*.0)/dr,0.,1.);float ty=clamp(d0/dr,0.,1.);vec3 w=T*mix(.85,.22,ty)+K1*(.75*exp(-pow((ty-.86)/.10,2.))+.35*exp(-pow((ty-.12)/.10,2.)));put(w,aa(dw));} // the thickness, seen from the front
  if(d0<.6&&(d0>-72.||dot(B.xy+B.zw-p,vec2(1.))<260.)){float x=-d0;vec3 cc=view(sp+lens(q,h,d0,gk,sp,54.,.12),.85);if(uDark>.5)cc=cc*.55+T*(.05+.62*exp(-x*.11)+.20*exp(-pow((x-13.)/2.2,2.)));else cc=mix(cc*(T*1.25+.10),T,.40);
    cc+=K1*.55*smoothstep(1.6,.2,abs(d0+7.5))*(.3+.7*max(dot(gk,vec2(-.45,-.8)),0.));put(cc,aa(d0));
    if(d0>-5.)put(tube(clamp(-d0/4.,0.,1.),4.,gk,K1),aa(d0)*aa(-(d0+4.)));
    vec2 kz=vec2(h.x-sd*q.x,h.y-abs(q.y));float cs=uVp.x<760.?30.:46.;float ce=length(kz-vec2(cs*1.18))-cs*.78;float ks=max(max(kz.x,kz.y)-cs,-ce); // a metal shoe with a hollow inner side
    if(ks<.6){float bv=clamp(-ks/5.,0.,1.);vec3 n=normalize(vec3(gk*.95*smoothstep(-13.,0.,d0)*(d0>-13.?1.:0.)-vec2(sd,sign(q.y))*.55*(1.-bv)*step(ks,0.),1.));vec3 m=chrome(n,K1);vec2 ci=kz-vec2(cs*.36);float cr=length(ci)-cs*.105;m*=1.-.5*exp(-max(cr,0.)*.7);if(cr<.6){vec2 y=vec2(-sd,-sign(q.y))*ci/(cs*.105);m=mix(m,top(y*.93,cs*.105,K1),aa(cr));}put(m,aa(d0)*aa(ks));}}}
#endif
#ifdef BLOK
 if(k==26){ // the glass of the desktop tools, the same block of glass as in the phone's widgets (ios/App/Widget/Cam.swift: camCiz). v = how thick it feels. Never a black shadow.
  float D=v,mh=min(h.x,h.y);gH=h;gR=r;gB=clamp(mh*.24,3.,D*.68);gT=gB*2.05;gIc=gB*.92;gSp=sp-q;gTo=Q.x*5.;vec3 gz=normalize(vec3(-uEg.x*.16,-.26-uEg.y*.10,-1.));
  // two near colours of its voice, one flowing into the other from the lower left to the right; they drift slowly
  float id=36.+floor(fract(Q.x*3.7+.13)*36.),x0=fract(Q.x*7.3)+uT*.006;vec3 T=mix(ramp(id,x0),ramp(id,x0+.17),smoothstep(-.75,.75,q.x/h.x-.25*q.y/h.y+.25*sin(uT*.21+Q.x*9.)));T=max(mix(vec3(dot(T,vec3(.3,.59,.11))),T,1.35),0.);T/=max(max(T.r,max(T.g,T.b)),.2);{float dy=1.-min(T.r,min(T.g,T.b));T=max(1.-(1.-T)*clamp(.70/max(dy,.05),1.,4.),0.);}
  {vec3 l=derin(sp)+.02;l/=max(max(l.r,max(l.g,l.b)),.05);l=max(mix(vec3(dot(l,vec3(.3,.59,.11))),l,1.25),0.);T=mix(T,l,.78);} // the light at its foot is the light of the liquid in it
  if(d>-1.){ // the light on the desktop: thrown to the lower left, with the bright strands glass gathers
   vec2 at=vec2(-.42,.62)*D;float dg=rr(q-at,h-D*.12,r),st=(q.x*.8+q.y)*.055+gTo+uT*.05,L=1.05*smoothstep(D*.5,-D*.30,dg)*(.86+.22*n2(vec2(st*.35,1.5)))*(.55+.45*clamp(.5-q.x/(2.*h.x),0.,1.))*smoothstep(-.9,.9,q.y/h.y);
   vec3 I=T*(1.-exp(-L*1.2));o.rgb+=I*(1.-o.a);o.a=max(o.a,max(I.r,max(I.g,I.b))*.62);}
  float lip=gT*.30+2.;if(d<lip){
   if(d<-gIc-gB*.5){float L=0.;vec3 c;float f0=0.;camDuz(q,gz,c,L);put(c+T*(1.-exp(-L*1.5)),uSay<.5?1.:.93);}
   else{int N=9; // the lamps are drawn as lines finer than a dot: fewer rays left them dotted
    vec4 S=vec4(0.);for(int i=0;i<N;i++){vec2 of=vec2((float(i)+.5)/9.-.5,fract(float(i)*.618+.31)-.5);vec3 c;float L,a;camIz(q+of/uS,gz,c,L,a);float m=max(max(c.r,max(c.g,c.b)),1e-4);c*=(m<.7?m:1.-.3*exp(-(m-.7)/.3))/m;S+=vec4((c+T*(1.-exp(-L*1.5)))*a,a);}
    S/=float(N);S.rgb=min(S.rgb,vec3(S.a));over(S);}
  }
 }
#endif
 if(k==27&&Tt.w>-1.5){ // a bare word or day that was touched: for a moment a lens of glass rises under it
  float a=clamp(max(max(Tt.z,0.),Tt.w<0.?0.:exp(-Tt.w*3.4)),0.,1.);if(d<.6){vec3 f=okur(view(sp-q*.16*a,.7)*1.25+.03,.8);put(f,aa(d)*a*.85);put(tube(clamp(-d/2.2,0.,1.),2.2,g,mix(vec3(1.),bow(sp,1.),.9)),aa(d)*aa(-(d+2.2))*a);}}
 if(k==28){ // the drop bursts: a crown of small glass beads in its colour, thrown up and falling, and a ring
  float t=Tt.w,R0=min(h.x,h.y);vec3 A=ramp(row,.12),Z=ramp(row,.55);float l=length(q),rr0=R0*(.5+3.4*(1.-exp(-t*3.6)));put(mix(A,vec3(1.),.45),.75*exp(-pow((l-rr0)/(2.+5.*t),2.))*exp(-t*4.2));
  for(int i=0;i<13;i++){float f=float(i),a1=hash(vec2(f,seed*37.)),a2=hash(vec2(f+9.,seed*53.)),an=-1.5708+(f/12.-.5)*4.6+(a1-.5)*.4,sp0=(95.+95.*a2)*(.75+.25*sin(an*-1.));vec2 c0=vec2(cos(an),sin(an))*sp0*t*(1.-.32*t)+vec2(0.,190.*t*t);float br0=(2.1+3.3*a1)*(1.-smoothstep(.45,1.05,t));vec2 e=(q-c0)/max(br0,.3);float le=length(e);
   if(br0>.3&&le<1.4){vec3 cc=mix(A,Z,smoothstep(-.8,.9,e.y+e.x*.3));cc+=.55*smoothstep(.9,.2,length(e-vec2(.22,.42)))*.5;cc=mix(cc,vec3(1.),.9*smoothstep(.42,.12,length(e+vec2(.34,.38))));put(cc,aa((le-1.)*br0));}}}
 else if(Tt.w>-1.5&&k!=15&&k!=25&&k!=18&&k!=16&&k!=21){float G=Mm.w,tm=Tt.w,pr=max(Tt.z,0.),l=length(q-Tt.xy),ic=aa(d+1.),mh=min(B.z,B.w);vec2 e=(q-Tt.xy)/max(l,1.);bool yu=k==0||k==26;
  vec3 cc=ramp(36.+floor(fract(Q.x*3.7+.13)*36.),.12+l/520.+uT*.02);{float g1=dot(cc,vec3(.3,.59,.11));cc=max(mix(vec3(g1),cc,1.5),0.);if(uDark>.5)cc*=min(1.,.62/max(g1,.1));}
  float r0=clamp(mh*.75,20.,70.);put(cc,ic*G*(yu?.22:.55)*pr*exp(-l*l/(r0*r0))); // the light gathers under the finger
  if(tm>=0.){float mx=length(h)+length(Tt.xy),u=1.-pow(1.-clamp(tm/(yu?.95:.62),0.,1.),2.6),Rf=mx*u*1.08+6.*smoothstep(8.,60.,l)*sin(atan(e.y,e.x)*5.+tm*9.);float dol=smoothstep(Rf+2.,Rf-mx*.30-8.,l)*exp(-tm*2.9);put(cc,ic*G*(yu?.10:.52)*dol); // its colour pours in from there
   float x=(l-halkaR(tm))/(7.+12.*tm),eg=x*exp(-x*x)*2.3*exp(-tm*2.5)*G,yn=dot(e,vec2(.5,.8));put(eg*yn>0.?vec3(1.):vec3(.02,.0,.06),ic*abs(eg*yn)*(uDark>.5?.42:.55)); // the ring that runs through the glass
   if(k==4||k==12)put(vec3(1.),ic*.75*G*exp(-pow((q.x+q.y*.6+h.x*1.6-tm*h.x*7.)/(h.x*.30),2.)));} // a gleam over the chrome
  if(tm>=0.&&k!=7&&k!=11&&k!=17){ // light runs round the rim both ways and meets itself
   #define CEV(z) (abs((z).x)-h.x>abs((z).y)-h.y?((z).x>0.?2.*h.x+(z).y+h.y:4.*h.x+2.*h.y+h.y-(z).y):((z).y<0.?(z).x+h.x:2.*h.x+2.*h.y+h.x-(z).x))
   float cv=4.*(h.x+h.y),ds=abs(CEV(q)-CEV(Tt.xy));ds=min(ds,cv-ds);float su0=clamp(tm/(yu?1.05:.72),0.,1.),fr=cv*.5*(1.-pow(1.-su0,1.8)),ln=clamp(cv*.045,9.,60.),y=ds-fr;float is=(y>0.?exp(-y*y/(ln*ln*.12)):exp(y/(ln*2.2)))*(1.-smoothstep(.55,1.15,tm)*.9)*(1.-smoothstep(1.1,1.5,tm));is+=1.5*exp(-pow((cv*.5-ds)/ln,2.))*exp(-pow((su0-1.)/.12,2.))*(1.-smoothstep(.72,1.35,tm));
   float bw=k==0?9.5:k==1||k==13?4.5:5.5;is*=G;add((vec3(.62)+cc*.8)*is*aa(d)*smoothstep(bw+2.5,bw*.45,-d));if(d>0.)put(mix(cc,vec3(1.),.35),.62*is*exp(-d*.20)*(1.-aa(d)));}}
 if(Mm.z>=0.){float l=length(p-Mm.xy),b=Mm.z;l+=3.*smoothstep(8.,50.,l)*sin(atan(p.y-Mm.y,p.x-Mm.x)*4.+uT*3.);o*=smoothstep(b+1.5,b-1.5,l);if(d<0.)o.rgb+=o.a*.26*exp(-pow((l-b+4.)/5.,2.));} // a new material pours over the old one
 if(uEn>0.&&d>.6)o*=smoothstep(0.,9.,p.x)*smoothstep(0.,9.,uEn-p.x); // the light and the shadow round a box melt before the edge of a scrolling leaf
 o*=Q.y>0.&&k!=21?Q.y:1.;o.rgb=max(o.rgb,0.);o.a=clamp(o.a,0.,1.);}`;

export const STROKE_VS = `#version 300 es
in vec2 p;in vec4 a;uniform vec2 uView;uniform vec4 uX;uniform vec4 uTr;uniform float uT,uSeed,uW;out vec2 uv;out float hw;out float an;
void main(){float s=uX.z;float w=a.z*s;vec2 q=p*s;vec2 nv=vec2(-sin(a.w),cos(a.w)),nr=nv*a.y;float U=a.x*s/max(uW,2.); /* one rhythm per stroke: with the local width it grew thorns */
 // every stroke lives: a slow swell runs along it, and it breathes as wet paint does
 q+=nv*w*(.17*sin(U*.55-uT*1.25+uSeed*2.)+.09*sin(U*.23+uT*.8+uSeed))+nr*w*.07*sin(U*.8-uT*1.9+uSeed*4.);
 vec2 c=uTr.zw;q=c+mat2(uTr.y,-uTr.x,uTr.x,uTr.y)*(q-c);q+=uX.xy;
 uv=vec2(a.x*s,a.y);hw=w;an=a.w+atan(-uTr.x,uTr.y);vec2 z=q/uView*2.-1.;gl_Position=vec4(z.x,-z.y,0.,1.);}`;
export const STROKE_FS = `#version 300 es
precision highp float;in vec2 uv;in float hw;in float an;out vec4 o;
uniform sampler2D uRamp;uniform float uT,uL,uSeed,uFray,uDry,uSat,uTail,uHead,uOp,uFold,uRag,uM,uCut;uniform float uRow[6];uniform int uNr;
${NOISE}${PAINT}
vec3 pal(float t,float x){float f=clamp(x,0.,1.)*float(uNr-1);int i=int(floor(f));int j=min(i+1,uNr-1);return mix(ramp(uRow[i],t),ramp(uRow[j],t),smoothstep(0.,1.,fract(f)));}
vec3 st(float u,float x){vec3 c=mix(vec3(.62,.64,.70),vec3(.93,.95,.98),smoothstep(-.35,.45,u));c=mix(c,vec3(.26,.26,.36),exp(-pow((u+.12+.08*x)/.14,2.))*.8);c=mix(c,vec3(.3,.3,.4),exp(-pow((u-.9)/.12,2.))*.5);return mix(c,vec3(1.22),smoothstep(.18,.28,u)*smoothstep(.72,.6,u));}
void main(){float v=uv.y,ru=uv.x;
 float L=uL*uCut; // no cast shadow: at tight bends it grew black hairs round the paint (owner: never again)
 if(ru>L+hw)discard;
 float u=ru-uT*22.;
 float w=v+.10*(n2(vec2(u*.006+uSeed,v*1.5))-.5)*(1.-v*v)+.045*sin(uT*.6+ru*.02+uSeed)*(1.-v*v);
 float h=br(w,u,hw,uSeed),e=.7/hw,dh=(br(w+e,u,hw,uSeed)-br(w-e,u,hw,uSeed))/(2.*e)/hw;
 float t=.5+.47*w+(h-.5)*.34+.07*sin(u*.0045+uSeed*3.);vec3 c=pal(clamp(t,.02,.98),ru/uL);
 float cp=hw*1.05,wb=(n2(vec2(v*1.6+uSeed*3.,uSeed))-.5)*hw*.12;float e0=uHead>0.?max(0.,(cp-ru+wb)/cp):0.,e1=uTail>0.?max(0.,(cp-(L-ru)+wb)/cp):0.;float ec=max(e0,e1)*(e1>e0?1.:-1.);float rr=sqrt(v*v+ec*ec);
 vec2 T=vec2(cos(an),sin(an)),N=vec2(-T.y,T.x);float bulge=sign(v)*pow(abs(v),4.)*.75;vec3 nn=normalize(vec3(N*(bulge-dh*2.1)+T*sign(ec)*pow(min(abs(ec),1.),3.)*.8,1.));vec3 Ld=normalize(vec3(-.45,-.72,.75));
 if(uM<.5){c*=mix(1.,clamp(dot(nn,Ld)/.75,.35,1.5),.55);vec3 H=normalize(Ld+vec3(0,0,1));float th=dot(vec3(T,0.),H)+(h-.5)*.35+.25*sin(u*.006+uSeed*5.+an*1.5)*uFold;float sp=pow(max(1.-th*th,0.),26.);
  c+=sp*(.10+.30*smoothstep(.45,.72,h))*mix(vec3(1.),c,.35);c*=.90+.20*smoothstep(.25,.75,h);c*=1.-uFold*.26*smoothstep(.1,.95,sin(ru*.011+an*2.+uSeed)*.5+.5)*smoothstep(-.6,.9,v*sin(an+1.));c+=pow(max(dot(nn,H),0.),90.)*.16;
  c+=.20*exp(-pow((fract(ru/uL*.5-uT*.09+uSeed*.31)-.5)*9.,2.))*smoothstep(.35,.7,h); // a gleam runs along the wet paint
 }else{float k=clamp(v,-.995,.995);vec3 tn=normalize(vec3(N*(k*.98-dh*.35),sqrt(1.-k*k)));vec3 r=reflect(vec3(0,0,-1),tn);c=mix(c,c*c*1.15,.25);c=c*st(-r.y,r.x)*1.12+pow(max(dot(tn,normalize(vec3(-.38,-.6,.72))),0.),60.)*.8;}
 float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,uSat);
 float ed=(1.-abs(v))*hw,sd=v>0.?3.:9.;float fr=min(uFray,.32)*hw*.18*n2(vec2(u*.014,sd+uSeed));float a=smoothstep(0.,1.3,ed-fr);
 if(uRag>0.){float bw=n2(vec2(v*1.4+uSeed*3.,2.));a*=smoothstep(0.,2.,(L-ru)-bw*uRag+uRag*.12);a*=smoothstep(0.,2.,ru-bw*2.+.2);}else a*=smoothstep(0.,1.6,(1.-rr)*hw+.4);
 a*=uOp;o=vec4(clamp(c,0.,1.)*a,a);}`;

export const TRI_VS = `#version 300 es
in vec2 q;void main(){gl_Position=vec4(q,0.,1.);}`;
/** the ground: the owner's picture, sharp round the notebook */
export const GROUND_FS = `#version 300 es
precision highp float;out vec4 o;uniform sampler2D uBg;uniform vec2 uVp;uniform vec4 uImg;uniform float uS,uH,uX;
void main(){vec2 sp=vec2(gl_FragCoord.x+uX,uH-gl_FragCoord.y)/uS;o=vec4(texture(uBg,sp/uVp*uImg.xy+uImg.zw).rgb,1.);}`;
export const BLUR_FS = `#version 300 es
precision highp float;out vec4 o;uniform sampler2D uBg;uniform vec2 uSize,uStep;uniform float uLod,uWash,uSat;
void main(){vec2 uv=gl_FragCoord.xy/uSize;vec3 s=vec3(0.);float n=0.;for(int i=-12;i<=12;i++){float w=exp(-float(i*i)/50.);s+=textureLod(uBg,uv+uStep*float(i),uLod).rgb*w;n+=w;}s/=n;s=mix(s,vec3(1.,.988,.969),uWash);float g=dot(s,vec3(.3,.59,.11));s=clamp(mix(vec3(g),s,uSat),0.,1.);o=vec4(s,1.);}`;
/** her picture made crisp once, when it arrives: a phone shows it larger than it is. Never beyond the colours next to it, so no pale rims */
export const CRISP_FS = `#version 300 es
precision highp float;out vec4 o;uniform sampler2D uBg;uniform vec2 uSize;
void main(){vec2 uv=gl_FragCoord.xy/uSize,e=1.15/uSize;vec3 c=textureLod(uBg,uv,0.).rgb,a=textureLod(uBg,uv+vec2(e.x,0.),0.).rgb,b=textureLod(uBg,uv-vec2(e.x,0.),0.).rgb,d=textureLod(uBg,uv+vec2(0.,e.y),0.).rgb,f=textureLod(uBg,uv-vec2(0.,e.y),0.).rgb;
vec3 lo=min(c,min(min(a,b),min(d,f))),hi=max(c,max(max(a,b),max(d,f)));o=vec4(clamp(c+(c-(a+b+d+f)*.25)*1.5,max(lo-.03,0.),min(hi+.03,1.)),1.);}`;
/** rainbow water light, drawn once into a tile */
export const CAUSTIC_FS = `#version 300 es
precision highp float;out vec4 o;uniform vec2 uSize;
float ca(vec2 uv){vec2 p=mod(uv*6.28318,6.28318)-250.;vec2 i=p;float c=1.;for(int n=0;n<5;n++){float t=23.7*(1.-3.5/float(n+1));i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));c+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005)));}c/=5.;c=1.17-pow(c,1.4);return pow(abs(c),8.);}
void main(){vec2 uv=gl_FragCoord.xy/uSize;vec2 d=vec2(.0075,.0045);float r=ca(uv-d*1.6),y=ca(uv-d*.7),g=ca(uv),b=ca(uv+d*.9),v=ca(uv+d*1.7);
vec3 c=r*vec3(1.,.22,.10)+y*vec3(1.,.72,.05)+g*vec3(.1,.85,.45)+b*vec3(.05,.55,1.)+v*vec3(.42,.2,1.);float m=max(c.r,max(c.g,c.b)),n=min(c.r,min(c.g,c.b));vec3 h=(c-n*.92)/max(m-n*.92,1e-3);float a=clamp((m-n*.55)*.62,0.,.85);o=vec4(h*a,a);}`;

/** the big words (yazi.ts): cut from mother-of-pearl, lit by the same lamp as everything else */
export const YAZI_VS = `#version 300 es
in vec2 q;uniform vec2 uView;uniform vec4 uKutu;out vec2 uv;out vec2 p;void main(){vec2 a=(q+1.)*.5;uv=a;p=a*uKutu.zw;vec2 z=(uKutu.xy+p)/uView*2.-1.;gl_Position=vec4(z.x,-z.y,0.,1.);}`;
export const YAZI_FS = `#version 300 es
precision highp float;in vec2 uv;in vec2 p;out vec4 o;uniform sampler2D uHar,uRamp;uniform vec4 uKutu,uDok;uniform vec2 uView;uniform float uPay,uDerin,uT,uDark,uSes,uG;
vec3 ramp(float row,float x){return texture(uRamp,vec2(x,(row+.5)/118.)).rgb;}
void over(vec4 c){o=c+o*(1.-c.a);}void put(vec3 c,float a){a=clamp(a,0.,1.);over(vec4(c*a,a));}
void main(){o=vec4(0.);if(uv.x>1.||uv.y>1.)discard;vec2 px=1./uKutu.zw,h=uKutu.zw*.5,q=p-h;vec4 m=texture(uHar,uv);float a=m.r,d=m.g*uDerin;
 vec2 b=h-uPay;float sis=m.a*(2.-m.a)*1.05;sis+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)*.02*step(.01,sis);{float x=uKutu.x+p.x;sis*=smoothstep(0.,16.,x)*smoothstep(0.,16.,uView.x-x);} // it melts before the edge of the leaf, or it is cut there like with a knife
 if(uDark>.5)put(vec3(.03,.012,.06),.40*sis);else put(vec3(1.,.995,.99),.40*sis); // smoked glass under them, wide and without an edge
 float g1=texture(uHar,uv-vec2(1.6,2.6)*px).b,g2=texture(uHar,uv-vec2(.2,.6)*px).b;if(uDark>.5){put(vec3(.02,.0,.05),.62*g1);put(vec3(.03,.0,.06),.80*smoothstep(.0,.55,g2));}else{put(vec3(.12,.08,.22),.34*g1);}
 if(a<.004)return;
 float e=.75;vec2 gd=vec2(texture(uHar,uv+vec2(e,0.)*px).g-texture(uHar,uv-vec2(e,0.)*px).g,texture(uHar,uv+vec2(0.,e)*px).g-texture(uHar,uv-vec2(0.,e)*px).g)*uDerin/(2.*e);float gl=length(gd);vec2 g=gd/max(gl,.001)*min(gl,1.);
 float x=p.x/uKutu.w,id=36.+uSes;vec3 A=ramp(id,x*.10+uT*.006),B=ramp(id+1.,x*.10+.35+uT*.006);
 float bas=0.,hal=0.;if(uDok.w>-1.5){vec2 z=q-uDok.xy;float l=length(z);bas=max(uDok.z,0.)*exp(-l*l/2600.);if(uDok.w>=0.){float R=520.*(1.-exp(-uDok.w*1.7)),y=(l-R)/(16.+20.*uDok.w);hal=exp(-y*y)*exp(-uDok.w*1.7);}}
 float yol=fract(uT*.045)*2.6-.8,isk=exp(-pow((x*uKutu.w/uKutu.z+.18*q.y/h.y-yol)/.10,2.)); // now and then a wide light passes over
 // a solid face of mother-of-pearl, calm enough to read at once; only its fine rim is metal: lit above, in the colour of the palette below
 float y=clamp(q.y/b.y*.5+.5,0.,1.),kn=1.-smoothstep(.35,1.75,d),li=dot(-g,normalize(vec2(.50,.86)));vec3 Al=A/max(max(A.r,max(A.g,A.b)),.2),Bl=B/max(max(B.r,max(B.g,B.b)),.2),c;
 if(uDark>.5){c=mix(vec3(1.,.992,.98),mix(vec3(1.),mix(Al,Bl,smoothstep(.2,.8,x)),.34),smoothstep(.30,1.,y));c=mix(c,vec3(1.05),kn*max(-li,0.));c=mix(c,mix(Al,Bl,x)*.60,.78*kn*max(li,0.));}
 else{vec3 D=mix(A,B,smoothstep(.2,.8,x));D*=.30/max(dot(D,vec3(.3,.59,.11)),.12);c=mix(vec3(.10,.055,.17),min(D,vec3(.62))*.62,.30+.40*y);c=mix(c,vec3(.62,.56,.74),.75*kn*max(-li,0.));}
 c+=(mix(A,vec3(1.),.6))*(isk*(uDark>.5?.10:.22)+hal*.75+bas*.5);
 put(clamp(c,0.,1.15),a);o*=uG;}`;
