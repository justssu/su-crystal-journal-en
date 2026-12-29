// polished chrome: the frame, the twisted rods and the head
// a calmer studio for the rods and the frame: one white band, one grey, one violet, soft into each other; the sides see tall lamps
vec3 ray_(vec3 d){float y=d.y;vec3 c=mix(vec3(.020,.020,.045),vec3(.16,.16,.28),smoothstep(-.2,1.,y));c+=vec3(.97,.96,1.)*bant(y,.30,.93,.10);c+=(vec3(.08,.08,.13)+KK*.75)*bant(y,-.92,-.25,.20);return c;}
vec3 kasa(vec3 d){float x=abs(d.x),y=d.y;vec3 c=mix(vec3(.012,.012,.030),vec3(.20,.20,.32),smoothstep(.1,1.,y));c+=vec3(1.,.99,1.02)*bant(y,.34,.95,.05);c+=mix(vec3(.13,.13,.19)+KK*.85,vec3(.03,.03,.06)+KK*.12,smoothstep(-.95,-.25,y))*bant(y,-.965,-.20,.03);c+=vec3(.9,.9,1.)*(1.-smoothstep(-.985,-.965,y));float yan=smoothstep(.30,.75,x)*smoothstep(.75,.45,abs(y));c=mix(c,vec3(.015,.015,.035)+vec3(.95,.94,1.)*bant(x,.55,.93,.05)+(vec3(.05,.05,.08)+KK*.35)*bant(x,-.1,.42,.10),yan);return c;}
vec3 cubuk(vec2 p,int i,float R){float v=(p.y+RY0+ARA*float(i))/R,f=asin(clamp(v,-1.,1.)),s=i%2==0?1.:-1.,x=p.x;
 float a=f*s+x*.060,w=a/(PI*.5),k=floor(w),e=w-k-.5;bool kr=mod(k,2.)<.5;
 vec3 n=vec3(0,sin(f),cos(f)),ef=vec3(0,cos(f),-sin(f));float dl=.62*sin(e*PI)*abs(sin(e*PI));n=normalize(n+dl*(vec3(.34,0,0)+s*ef*.94));
 vec3 r=reflect(vec3(0,0,-1),n);vec3 c=ray_(r);
 // the lanes' colours in the metal
 vec3 alt=i<NS_?KK:vec3(.02),ust=i>0?KK:vec3(.02);vec3 yk=alt*bant(r.y,-.95,-.25,.20)*sat(.6-r.z)+ust*bant(r.y,.15,.95,.2)*sat(-r.z*1.3);
 c=kr?c*.98+yk*.55:vec3(.003,.003,.008)+c*c*.075+yk*.06;
 c*=mix(.10,1.,smoothstep(.5,.40,abs(e)));c*=mix(.35,1.,sqrt(sat(1.-v*v*.92)));return c;}
vec2 egim(vec2 m,vec2 b,float r){float e=.01;return normalize(vec2(rr(m+vec2(e,0),b,r)-rr(m-vec2(e,0),b,r),rr(m+vec2(0,e),b,r)-rr(m-vec2(0,e),b,r)));}
// a tube of chrome along a rounded edge: t = across it, -1 … 1
vec3 boru(vec2 g,float t,float en){float f=asin(clamp(t,-1.,1.))*en;return kasa(reflect(vec3(0,0,-1),vec3(g*sin(f),cos(f))));}
vec4 resim(vec2 p){vec2 m=p-ORTA;float sd=rr(m,YARI,KOS);if(sd>0.)return vec4(0);
 if(sd>-2.*KR){float t=(sd+KR)/KR;return vec4(boru(egim(m,YARI,KOS),t,.98)*mix(.45,1.,sqrt(sat(1.-t*t*.95))),1.);}
 float ic=-sd-2.*KR,son=RY0+ARA*float(NS_);
 for(int i=0;i<=NS_;i++)if(abs(p.y+RY0+ARA*float(i))<RR)return vec4(cubuk(p,i,RR)*mix(.35,1.,smoothstep(0.,5.,ic)),1.);
 if(p.y<-son)return vec4(.004,.004,.012,1.);
 if(p.y>-RY0){vec2 q=p-KAP.xy;float h=KAP.w-2.4,kd=rr(q,vec2(KAP.z-2.4,h),h);// the head wears the liquid too: lit glass, and the tray in it one step deeper so that white words stand out
  vec3 c=vec3(.007,.006,.018)+KK*(.64+.016*(p.y-KAP.y));
#ifdef TOP
  vec2 z=(p-TOP.xy)/TOP.z;float l=length(z);if(l<1.){vec3 n=vec3(z,sqrt(1.-l*l));return vec4(mix(studyo(reflect(vec3(0,0,-1),n)),vec3(.62,.62,.74),.30*n.z*n.z)*mix(.5,1.,n.z),1.);}c*=mix(.45,1.,smoothstep(1.,1.5,l));
#endif
  if(abs(kd)<2.4){float t=kd/2.4;return vec4(boru(egim(q,vec2(KAP.z-2.4,h),h),t,1.)*mix(.5,1.,sqrt(1.-t*t)),1.);}
  if(kd<0.)c=(vec3(.006,.006,.016)+KK*mix(.46,.15,smoothstep(-KAP.w,KAP.w*.8,q.y)))*mix(.5,1.,smoothstep(0.,-6.,kd));else c*=mix(.5,1.,smoothstep(2.,8.,kd));
  return vec4(c*mix(.5,1.,smoothstep(0.,7.,ic))*mix(.5,1.,smoothstep(RR,RR+7.,p.y+RY0)),1.);}
 int l=int(clamp(floor((-p.y-RY0)/ARA),0.,float(NS_-1)));float y0=-(RY0+ARA*float(l));
 return vec4(zemin(p,l,y0-ARA*.5,y0-RR-p.y,p.y-y0+ARA-RR)*mix(.35,1.,smoothstep(0.,7.,ic)),1.);}
