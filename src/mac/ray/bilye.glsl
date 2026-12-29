// a glass marble with one twisted ribbon in it, alive: DON turns the ribbon, the light on the glass stays where the window is.
// c = the place in the marble (1 = its edge), renk(u) = the liquid along the lane round the marble; the answer is ready to be laid over what is there
float serit(vec3 q,out float e,out float w){float u=q.x/.61,t=u*1.75+.95;q.yz=mat2(cos(t),-sin(t),sin(t),cos(t))*q.yz;float z=max(1.-u*u,0.);w=.43*pow(z,.65)+.004;e=q.y/w;float ka=.010+.060*sqrt(max(1.-e*e,0.))*z;
 return max(max(abs(q.z)-ka,abs(q.y)-w),(abs(u)-1.)*.61)*.42;}
vec4 misket(vec2 c,mat3 DON){float l=length(c);
 if(l>1.){float g=length(c-vec2(.05,-.10));return vec4(0,0,0,.85*smoothstep(1.17,.97,g));}
 vec3 kk=renk(.5),n=vec3(c,sqrt(1.-l*l)),d=refract(vec3(0,0,-1),n,1./1.5);float fr=.04+.96*pow(1.-n.z,5.),T=-2.*dot(n,d);
 // seen through the glass: the room upside down, dark above, a pool of light below
 vec3 d2=refract(d,-(n+d*T),1.5);float y=dot(d2,d2)<.01?-1.:d2.y;vec3 g=mix(kk*.025+vec3(.010,.010,.020),kk*.14+vec3(.030,.031,.055),smoothstep(-.35,.45,y));g+=(kk*.80+vec3(.20,.20,.24))*pow(smoothstep(.05,.95,y),2.2);
 float hv=smoothstep(.70,1.,l);g*=mix(1.,.10,hv*hv);
 g+=(kk*.7+.45)*smoothstep(.83,.93,l)*smoothstep(.995,.95,l)*sat(dot(c/max(l,.01),normalize(vec2(.35,-1.)))*1.6-.5);
 // the ribbon
 vec3 o=DON*n,e3=DON*d;float t=.02,e,w;for(int i=0;i<90;i++){vec3 q=o+e3*t;float h=serit(q,e,w);if(h<.0012){vec2 z=vec2(.002,0);float a,b;vec3 m=normalize(vec3(serit(q+z.xyy,a,b)-serit(q-z.xyy,a,b),serit(q+z.yxy,a,b)-serit(q-z.yxy,a,b),serit(q+z.yyx,a,b)-serit(q-z.yyx,a,b)))*DON;
   vec3 r=renk(.5+q.x*.8),ic=mix(vec3(1.,.99,.97),r*1.05+.01,bant(abs(e),.34,.80,.02));ic*=(.62+.38*dot(m,normalize(vec3(-.3,.5,.8))))*mix(.62,1.,sat((n+d*t).z*.5+.6));g=mix(g,ic,smoothstep(1.,.86,l));break;}
  t+=max(h,.0014);if(t>T)break;}
 // the window on top
 vec3 rf=reflect(vec3(0,0,-1),n),a=normalize(vec3(-.60,.86,.34)),v=normalize(cross(vec3(0,1,0),a));float tt=max(dot(rf,a),.02);vec2 q=vec2(dot(rf,v),dot(rf,cross(a,v)))/tt;
 float k=(1.-smoothstep(-.03,.03,rr(q,vec2(.52,.40),.16)))*mix(.55,1.,smoothstep(-.4,.4,q.y))*smoothstep(.15,.30,dot(rf,a))*.98;
 k=max(k,.8*(1.-smoothstep(.045,.075,length(c-vec2(.50,-.52)))));k=max(k,fr*.8*smoothstep(-.2,.9,c.y)*smoothstep(1.,.97,l));
 return vec4(mix(srgb(ton(g)),vec3(1),k),1.);}
