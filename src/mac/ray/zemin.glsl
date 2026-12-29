// one lane: a tunnel lined with rings of balls that shrink into a deep hole. Lit arms and deep arms in turn make the whirl; one thread of chrome runs down with it.
#define KOYU .24
const float EX=1.62,N=26.,ST=2.*PI/N,SR=.114,FO=620.,A0=150.;
float ak(float k){return A0*pow(1.+.0600*k,-2.22);}
vec3 tepe(float k,float i,float yn){float a=ak(k),t=yn*(i+k*.5)*ST;return vec3(EX*cos(t),sin(t),-FO/a);}
bool kromlu(float k,float i){float m=mod(i,13.);return m<.5&&ak(k)<78.;}
float sph(vec3 o,vec3 d,vec3 c,float r){vec3 q=o-c;float b=dot(q,d),h=b*b-dot(q,q)+r*r;return h<0.?1e9:-b-sqrt(h);}
float ortu(vec3 p,vec3 n,vec3 c,float r){vec3 q=c-p;float l=length(q),nl=dot(n,q/l),h=l/r;float k=max(0.,nl)/(h*h);return min(k,1.);}
float golge(vec3 o,vec3 d,vec3 c,float r,float k){vec3 q=o-c;float b=dot(q,d),cc=dot(q,q)-r*r,h=b*b-cc;float dd=sqrt(max(0.,r*r-h))-r,t=-b-sqrt(max(h,0.));return t<0.?1.:smoothstep(0.,1.,sat(.5+.5*k*dd/max(t,.02)));}
vec3 zemin(vec2 p,int l,float yl,float dt,float db){
 vec2 q=(p-vec2(HX,yl))/SC;float yn=l%2==0?1.:-1.;vec3 d=normalize(vec3(q,-FO));vec3 kk;
 float a=length(q*vec2(1./EX,1.)),th=atan(q.y*1.,q.x/EX);float T=1e8,kb=0.,ib=0.;
 for(float k=0.;k<72.;k++){float A=ak(k);if(abs(a-A)>A*SR*1.35)continue;float i0=floor(yn*th/ST-k*.5+.5);for(float j=-1.;j<=1.;j++){vec3 c=tepe(k,i0+j,yn);float t=sph(vec3(0),d,c,SR);if(t<T){T=t;kb=k;ib=i0+j;}}}
 float sis=pow(a/(a+9.),1.6)*1.15;
 vec3 L=normalize(vec3(-.30,.80,.52)),c;vec3 P,n;bool top_=T<1e7;
 if(top_){P=d*T;n=normalize(P-tepe(kb,ib,yn));}
 else{kb=floor((pow(A0/max(a,1.),1./2.22)-1.)/.0600+.5);ib=floor(yn*th/ST-kb*.5+.5);P=vec3(q/max(a,.01)*1.10,-FO/max(a,.01)*1.03);n=normalize(vec3(-P.x/EX/EX,-P.y,.9));}
 // the picture of the liquid is drawn into the whirl: the deeper a ball lies, the further its colour has turned round the hole
 bool gol=mod(ib,2.)>.5;{float don=yn*1.9*pow(sat(1.-a/115.),1.6),e=max(a,16.)/max(a,.5);vec2 s=q*e;s=mat2(cos(don),sin(don),-sin(don),cos(don))*s;YER=vec2(HX,yl)+s*SC;}kk=KK;
#ifdef YALIN
 if(!top_)kk*=.4;return kk;
#endif
 float ao=1.,go=1.;vec3 r=reflect(d,n);float Tr=1e8;vec3 nr=vec3(0);bool krr=false;float ar=1.;
 for(float k=kb-2.;k<=kb+2.;k++){if(k<0.)continue;for(float j=-3.;j<=3.;j++){float i=ib+floor((kb-k)*.5+.25)+j;if(top_&&k==kb&&i==ib)continue;vec3 e=tepe(k,i,yn);ao*=1.-.80*ortu(P,n,e,SR);go=min(go,golge(P,L,e,SR,1.6));
   if(top_){float t=sph(P,r,e,SR);if(t>0.&&t<Tr){Tr=t;nr=normalize(P+r*t-e);krr=kromlu(k,i);}}}}
 float ka=mix(.14,1.,smoothstep(-1.,10.,dt))*mix(.50,1.,smoothstep(-1.,6.,db));
 if(top_){float ci=sat(-dot(n,d)),fr=.04+.96*pow(1.-ci,5.);float df=smoothstep(-.18,.72,dot(n,L));df*=mix(.20,1.,go);
  float dol=sat(.5+.5*dot(n,normalize(vec3(.6,-.6,.4))));
  vec3 yan;if(Tr<1e7&&kromlu(kb,ib)){float dd=sat(dot(nr,L)*.62+.38);yan=(krr?vec3(.5):kk)*(.10+.75*dd*dd);}else yan=kromlu(kb,ib)?studyo(r):(vec3(.06,.06,.10)+vec3(.55,.55,.7)*smoothstep(.1,.9,r.y))*.7+kk*.35;
  if(kromlu(kb,ib))c=yan*vec3(.96,.95,1.)*mix(.5,1.,ao);
  else{float kb_=gol?KOYU:1.;c=kk*(mix(.055,1.36,df)*kb_+dol*dol*.24*kb_+.05*ci)*mix(.08,1.,ao)+yan*fr*1.1+vec3(1.)*pencere(r,vec3(-.62,.62,.62),vec2(.24,.30),.05)*.85*mix(.35,1.,sat(a/60.))+vec3(1.)*pow(sat(dot(r,normalize(vec3(.62,-.45,.64)))),40.)*.10;}
  c*=sis;
 }else c=kk*.05*ao*sis*(a<4.?0.:1.);
 if(top_)ALT=(.12+.88*pow(sat(.30-.95*n.y+.25*n.z),1.5))*mix(.25,1.,ao)*min(sis,1.)*(1.-smoothstep(8.,3.5,a))*(kromlu(kb,ib)?.35:1.)*(gol?.62:1.);
 c*=ka;c*=1.-smoothstep(8.,3.5,a)*.95;
 return c;}
