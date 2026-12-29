// Rails with whirls ("Tasks"), painted by exact rays: nothing is left to chance, so there is no grain at any size.
// Places in points of the picture, y grows upwards from its top edge. The numbers of a size (#define) come from cizer.ts, or from docs/widget-denemeleri/kure-6/girdap/isin for the phone.
const float PI=3.14159265;
#define sat(x) clamp(x,0.,1.)
float rr(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float bant(float x,float a,float b,float e){return smoothstep(a-e,a+e,x)*(1.-smoothstep(b-e,b+e,x));}
// Light and colour are kept apart: what is painted is how much of the colour a dot throws back (KK = 1) and what it shines by itself (KK = 0), and YER = whose colour it is:
// the place in the picture where the liquid of the notebook is looked at (cizer.ts)
// ALT = how much of the light that rises from the foot of the lane it catches
vec3 KK=vec3(1.);vec2 YER=vec2(0.);float ALT=0.;
// the photo studio: a big window high on the left, a tall lamp on the right, a dark room between them, a floor in the colour of the liquid
float pencere(vec3 d,vec3 a,vec2 h,float e){a=normalize(a);float t=dot(d,a);if(t<=.05)return 0.;vec3 v=normalize(cross(vec3(0,1,0),a)),w=cross(a,v);vec2 q=vec2(dot(d,v),dot(d,w))/t;return bant(q.x,-h.x,h.x,e)*bant(q.y,-h.y,h.y,e);}
vec3 studyo(vec3 d){float y=d.y;vec3 c=mix(vec3(.012,.012,.030),vec3(.10,.11,.20),smoothstep(-.1,1.,y));
 c+=(vec3(.055,.055,.10)+KK*.62)*bant(y,-.86,-.16,.16)*(.55+.45*d.z);c+=vec3(.95,.93,1.)*bant(y,.36,.90,.05)*1.15;c+=vec3(.55,.54,.70)*bant(y,-.99,-.93,.02);
 c+=vec3(1.)*1.3*pencere(d,vec3(-.62,.62,.62),vec2(.30,.34),.03);c+=vec3(.9,.9,1.)*.8*pencere(d,vec3(.85,.05,.50),vec2(.10,.9),.03);return c;}
vec3 ton(vec3 c){c=max(c,0.);float m=max(c.r,max(c.g,c.b));float k=m<.7?m:.7+.3*(1.-exp(-(m-.7)/.3));c*=k/max(m,1e-4);c=mix(c,vec3(k),sat((m-1.6)*.30));return c;}
vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));}
